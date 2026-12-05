"""Scalable farm records and schedule persistence/authorization regression tests."""
from fastapi.testclient import TestClient
from app.main import app


def farm_and_cycle(client):
    farm = client.post('/api/farms', json={'name':'Trại 50 ao','region':'Đồng Tháp'})
    assert farm.status_code == 201, farm.text
    farm_id=farm.json()['id']
    created=[]
    for i in range(20):
        unit = client.post(f'/api/farms/{farm_id}/tanks',json={'name':f'Bể số {i+1}','unit_type':'tank','culture_system_id':'mudfree_tank','area_m2':12})
        assert unit.status_code==201,unit.text
        created.append(unit.json()['id'])
    cycle=client.post(f'/api/units/{created[0]}/cycles',json={'species_id':'monopterus_albus','start_date':'2026-11-01','stocked_count':300,'stocked_avg_weight_g':18})
    assert cycle.status_code==201,cycle.text
    return farm_id,created,cycle.json()['id']


def test_20_units_exist_without_limit_and_layout_stays_separate(public_demo_client):
    fid, unit_ids, _=farm_and_cycle(public_demo_client)
    rows=public_demo_client.get(f'/api/farms/{fid}/units').json()
    assert len(rows)==20 and set(u['id'] for u in rows)==set(unit_ids)
    assert public_demo_client.get(f'/api/farms/{fid}/scene-layout').json()==[]
    pos=public_demo_client.post(f'/api/units/{unit_ids[-1]}/scene-position',json={'x_percent':35,'y_percent':49})
    assert pos.status_code==200
    assert public_demo_client.get(f'/api/farms/{fid}/scene-layout').json()[0]['unit_id']==unit_ids[-1]


def test_feeding_schedule_crud_not_a_feeding_record(public_demo_client):
    _,_,cid=farm_and_cycle(public_demo_client)
    created=public_demo_client.post(f'/api/cycles/{cid}/feeding-schedules',json={'feeding_time':'07:30','feed_name':'Thức ăn viên','planned_amount_kg':2.5})
    assert created.status_code==201,created.text
    assert public_demo_client.get(f'/api/cycles/{cid}/feeding-schedules').json()[0]['feeding_time']=='07:30'
    assert public_demo_client.get(f'/api/cycles/{cid}/feeding-records').json()==[]
    duplicate=public_demo_client.post(f'/api/cycles/{cid}/feeding-schedules',json={'feeding_time':'07:30','feed_name':'Khác'})
    assert duplicate.status_code==409
    removed=public_demo_client.delete(f'/api/cycles/{cid}/feeding-schedules/{created.json()["id"]}')
    assert removed.status_code==204
    assert public_demo_client.get(f'/api/cycles/{cid}/feeding-schedules').json()==[]


def test_feeding_schedule_validates_times_numbers_and_ownership(public_demo_client):
    _,_,cid=farm_and_cycle(public_demo_client)
    for t in ('25:61','8:00','-1:20'):
        assert public_demo_client.post(f'/api/cycles/{cid}/feeding-schedules',json={'feeding_time':t,'feed_name':'A'}).status_code==422
    assert public_demo_client.post(f'/api/cycles/{cid}/feeding-schedules',json={'feeding_time':'08:00','feed_name':'A','planned_amount_kg':-1}).status_code==422
    with TestClient(app,base_url='https://testserver') as other:
        login=other.post('/api/auth/demo-session',headers={'origin':'http://testserver'})
        assert login.status_code==200
        other.headers.update({'X-AQUAVERSE-CSRF':login.json()['csrf_token']})
        assert other.get(f'/api/cycles/{cid}/feeding-schedules').status_code==404
        assert other.post(f'/api/cycles/{cid}/feeding-schedules',json={'feeding_time':'08:00','feed_name':'A'}).status_code==404
