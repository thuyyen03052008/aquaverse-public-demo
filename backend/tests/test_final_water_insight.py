"""Additional independent checks for FINAL analytics, auth and external-data handling."""
from datetime import date, timedelta
from unittest.mock import patch

import pytest
from fastapi import HTTPException
from sqlalchemy.orm import sessionmaker

from app.db import get_engine
from app.models import Farm, FarmingUnit, ProductionCycle, WaterQualityRecord
from app.water_intelligence import water_report, SOURCE_REGISTRY
from app.insight_routes import parse_power_payload


def seeded_cycle(client):
    f = client.post('/api/farms', json={'name':'Trại nuôi kiểm thử', 'region':'An Giang'})
    assert f.status_code == 201, f.text
    u = client.post(f"/api/farms/{f.json()['id']}/tanks", json={
        'name':'Bể thử','unit_type':'tank','culture_system_id':'mudfree_tank','area_m2':12})
    assert u.status_code == 201, u.text
    c = client.post(f"/api/tanks/{u.json()['id']}/cycles", json={
        'start_date': '2026-11-01','stocked_count':300,'stocked_avg_weight_g':15,'species_id':'monopterus_albus'})
    assert c.status_code == 201,c.text
    return c.json()['id']


def test_no_data_is_not_safe(public_demo_client):
    cid=seeded_cycle(public_demo_client)
    response=public_demo_client.get(f'/api/cycles/{cid}/water-insights')
    assert response.status_code==200
    data=response.json()
    assert data['record_count']==0
    assert data['metrics'][0]['latest'] is None
    assert 'Không' not in data['mode']
    assert data['references'][0]['url'].startswith('https://www.fao.org/')


def test_nonnumeric_and_invalid_ph_rejected(public_demo_client):
    cid=seeded_cycle(public_demo_client)
    bad=public_demo_client.post(f'/api/cycles/{cid}/water-records', json={'recorded_on':'2026-11-20','ph':99})
    assert bad.status_code==422
    assert public_demo_client.get(f'/api/cycles/{cid}/water-insights').json()['record_count']==0


def test_robust_anomaly_not_biological_hazard(public_demo_client):
    cid=seeded_cycle(public_demo_client)
    for i, ph in enumerate([7.01,7.04,7.02,7.06,7.03,10.7]):
        row=public_demo_client.post(f'/api/cycles/{cid}/water-records',json={
            'recorded_on':(date.today()-timedelta(days=8-i)).isoformat(),'ph':ph})
        assert row.status_code==201,row.text
    metrics=public_demo_client.get(f'/api/cycles/{cid}/water-insights').json()
    candidate=next(x for x in metrics['metrics'] if x['key']=='ph')
    assert len(candidate['statistical_outliers'])>=1
    assert metrics['mode']=='descriptive_record_analysis'
    assert all('an toàn' not in x for x in [str(candidate['statistical_outliers'])])


def test_no_cross_owner_data_leak(public_demo_client):
    cid=seeded_cycle(public_demo_client)
    # Existing cycle belongs to another visitor: an untrusted ID must not bypass ownership.
    from fastapi.testclient import TestClient
    from app.main import app
    with TestClient(app,base_url='https://testserver') as c:
        session=c.post('/api/auth/demo-session',headers={'origin':'http://testserver'})
        assert session.status_code==200
        assert c.get(f'/api/cycles/{cid}/water-insights').status_code==404


def test_ammonia_distinction_notes(public_demo_client):
    cid=seeded_cycle(public_demo_client)
    r=public_demo_client.post(f'/api/cycles/{cid}/water-records',json={
        'recorded_on':date.today().isoformat(),'ammonia_mg_l':.1,'ammonia_type':'TAN'})
    assert r.status_code==201
    body=public_demo_client.get(f'/api/cycles/{cid}/water-insights').json()
    assert body['record_count']==1
    assert body['origin']=='farmer_entered_unverified'


def test_source_registry_is_real_url():
    assert len(SOURCE_REGISTRY)>=2
    assert all(x['url'].startswith('https://www.fao.org/') for x in SOURCE_REGISTRY)


def test_nasa_future_date_rejected_without_network(public_demo_client):
    future=date.today()+timedelta(days=2)
    r=public_demo_client.get('/api/insight/history',params={
        'latitude':10.0452,'longitude':105.7469,'start':str(future),'end':str(future)})
    assert r.status_code==422


def test_nasa_invalid_coordinates(public_demo_client):
    r=public_demo_client.get('/api/insight/history',params={
        'latitude':12345,'longitude':105,'start':'2025-01-01','end':'2025-01-02'})
    assert r.status_code==422


def test_nasa_source_disclosure(public_demo_client):
    data=public_demo_client.get('/api/insight/sources').json()
    assert data['market_data']=='not_connected'
    assert data['sources'][0]['url'].startswith('https://power.larc.nasa.gov/')


def test_nasa_parser_filters_missing_values():
    payload={'properties':{'parameter':{'T2M':{'20261101':27.1,'20261102':-999.0},
                                       'PRECTOTCORR':{'20261101':2.1,'20261102':0.0}}}}
    parsed=parse_power_payload(payload,10.,105.,date(2026,11,1),date(2026,11,2))
    assert parsed['is_live'] is False and parsed['is_pond_measurement'] is False
    assert parsed['rows'][0]['air_temperature_c']==27.1
    assert parsed['rows'][1]['air_temperature_c'] is None
    assert parsed['rows'][1]['precipitation_mm_day']==0


def test_nasa_parser_invalid_payload_is_502():
    with pytest.raises(HTTPException) as err:
        parse_power_payload({'message':'failure'},10,105,date(2026,11,1),date(2026,11,2))
    assert err.value.status_code==502


def test_external_network_failure_fails_closed(public_demo_client):
    import httpx
    with patch('app.insight_routes.httpx.Client') as client:
        client.return_value.__enter__.return_value.get.side_effect=httpx.ConnectError('offline')
        r=public_demo_client.get('/api/insight/history',params={
            'latitude':10.0,'longitude':105.0,'start':'2026-11-01','end':'2026-11-03'})
        assert r.status_code==503
        assert 'offline' in r.json()['detail'].lower()


def test_nasa_parser_happy_path_api(public_demo_client):
    from unittest.mock import MagicMock
    data={'properties':{'parameter':{'T2M':{'20261101':29.1}, 'PRECTOTCORR':{'20261101':4.2}}}}
    with patch('app.insight_routes.httpx.Client') as client:
        response=MagicMock();response.json.return_value=data
        client.return_value.__enter__.return_value.get.return_value=response
        r=public_demo_client.get('/api/insight/history',params={
            'latitude':10.0,'longitude':105.0,'start':'2026-11-01','end':'2026-11-01'})
    assert r.status_code==200,r.text
    assert r.json()['rows'][0]['air_temperature_c']==29.1
    assert r.json()['is_forecast'] is False
