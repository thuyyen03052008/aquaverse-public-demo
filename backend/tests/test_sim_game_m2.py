"""Milestone 2 real API and deterministic game-engine regressions."""
from app.sim_game_engine import GameTimelineIn, run_timeline


BASE = {
    'species_id': 'monopterus_albus',
    'stocked_count': 1000,
    'duration_days': 90,
    'assumptions': {
        'starting_avg_weight_g': 20,
        'harvest_avg_weight_g': 150,
        'survival_percent': 90,
        'fcr_assumed': 1.5,
        'feed_price_vnd_per_kg': 24000,
        'seed_price_vnd_per_animal': 4000,
        'other_cost_vnd': 900000,
        'quality_cost_vnd': 0,
        'selling_price_vnd_per_kg': 85000,
    },
    'price_events': [],
    'source_cycle_id': None,
}


def test_progress_and_endpoint(public_demo_client):
    response = public_demo_client.post('/api/simulation/game/timeline', json=BASE)
    assert response.status_code == 200, response.text
    data = response.json()
    days = data['days']
    assert len(days) == 91
    assert days[0]['day'] == 0
    assert days[90]['day'] == 90
    assert days[0]['biomass_kg'] == 20
    assert days[90]['biomass_kg'] == 135
    assert days[0]['cumulative_feed_kg'] == 0
    assert days[15]['cumulative_feed_kg'] > 0
    assert days[90]['cumulative_feed_kg'] > days[15]['cumulative_feed_kg']
    assert days[0]['total_cost_vnd'] == 4_000_000
    assert days[90]['total_cost_vnd'] > days[15]['total_cost_vnd']
    assert days[90]['population'] == 900
    assert data['model_version'] == 'assumption_timeline_v1'


def test_price_shock_affects_cost_but_not_biomass(public_demo_client):
    normal = public_demo_client.post('/api/simulation/game/timeline', json=BASE).json()['days']
    shock_input = {**BASE, 'price_events': [{'day': 31, 'change_percent': 15}]}
    shocked = public_demo_client.post('/api/simulation/game/timeline', json=shock_input).json()['days']
    assert shocked[30] == normal[30]
    assert shocked[31]['cumulative_feed_cost_vnd'] > normal[31]['cumulative_feed_cost_vnd']
    assert shocked[90]['total_cost_vnd'] > normal[90]['total_cost_vnd']
    assert shocked[90]['biomass_kg'] == normal[90]['biomass_kg']
    assert shocked[90]['estimated_revenue_vnd'] == normal[90]['estimated_revenue_vnd']


def test_deterministic_and_validation():
    scenario = GameTimelineIn.model_validate(BASE)
    assert run_timeline(scenario) == run_timeline(scenario)
    from pydantic import ValidationError
    try:
        GameTimelineIn.model_validate({**BASE, 'price_events': [{'day': 91, 'change_percent': 15}]})
    except ValidationError:
        pass
    else:
        raise AssertionError('Event outside duration was accepted')


def test_persistence_reopen_and_separate_from_farm(public_demo_client):
    before = public_demo_client.get('/api/farms').json()
    saved = public_demo_client.post('/api/simulation/game/scenarios', json={
        'title': 'Thử vụ lươn 90 ngày', 'scenario': BASE,
    })
    assert saved.status_code == 201, saved.text
    sid = saved.json()['id']
    assert public_demo_client.get('/api/simulation/game/scenarios').json()[0]['id'] == sid
    recovered = public_demo_client.get(f'/api/simulation/game/scenarios/{sid}')
    assert recovered.status_code == 200
    assert recovered.json()['result']['days'][90]['biomass_kg'] == 135
    assert public_demo_client.get('/api/farms').json() == before


def test_invalid_cycle_not_accepted(public_demo_client):
    payload = {**BASE, 'source_cycle_id': 987654321}
    response = public_demo_client.post('/api/simulation/game/timeline', json=payload)
    assert response.status_code == 404


def test_cross_session_access_is_denied(public_demo_client):
    record = public_demo_client.post('/api/simulation/game/scenarios', json={'title':'Kịch bản riêng', 'scenario':BASE})
    assert record.status_code == 201, record.text
    sid = record.json()['id']
    # A second visitor session does not inherit private game scenarios.
    from fastapi.testclient import TestClient
    from app.main import app
    with TestClient(app, base_url='https://testserver') as other:
        auth = other.post('/api/auth/demo-session', headers={'origin':'http://testserver'})
        assert auth.status_code == 200
        assert other.get(f'/api/simulation/game/scenarios/{sid}').status_code == 404
        assert not any(row['id'] == sid for row in other.get('/api/simulation/game/scenarios').json())


def test_owned_farm_cycles_endpoint(public_demo_client):
    c=public_demo_client
    f=c.post('/api/farms',json={'name':'Trại mô phỏng M2'});assert f.status_code==201
    farm_id=f.json()['id']
    u=c.post(f'/api/farms/{farm_id}/tanks',json={'name':'Bể thí điểm','area_m2':6});assert u.status_code==201,u.text
    cycle=c.post(f"/api/units/{u.json()['id']}/cycles",json={'species_id':'monopterus_albus','stocked_count':250,'stocked_avg_weight_g':20,'start_date':'2026-01-01'});assert cycle.status_code==201,cycle.text
    found=c.get('/api/simulation/game/farm-cycles')
    assert found.status_code==200
    assert any(row['cycle_id']==cycle.json()['id'] and row['unit_name']=='Bể thí điểm' for row in found.json())


def test_additional_feeding_changes_cost_not_growth(public_demo_client):
    client=public_demo_client
    base=client.post('/api/simulation/game/timeline',json=BASE).json()['days']
    with_feed={**BASE,'feed_actions':[{'day':15,'extra_feed_kg':2.0}]}
    affected=client.post('/api/simulation/game/timeline',json=with_feed).json()['days']
    assert affected[14]==base[14]
    assert abs((affected[15]['cumulative_feed_kg']-base[15]['cumulative_feed_kg'])-2)<0.001
    assert affected[15]['total_cost_vnd']-base[15]['total_cost_vnd']==48000
    assert affected[90]['biomass_kg']==base[90]['biomass_kg']
