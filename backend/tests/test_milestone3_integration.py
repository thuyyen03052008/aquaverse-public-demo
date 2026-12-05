"""Owner-scoped four-module integration using isolated synthetic records."""
from copy import deepcopy
from datetime import date, timedelta
from fastapi.testclient import TestClient
from app.main import app
from app.sim_game_engine import GameTimelineIn

BASE = {
    'species_id': 'monopterus_albus', 'stocked_count': 1000, 'duration_days': 90,
    'reference_duration_days': 90,
    'assumptions': {'starting_avg_weight_g': 20, 'harvest_avg_weight_g':150,
                    'survival_percent':90, 'fcr_assumed':1.5,
                    'feed_price_vnd_per_kg':24000, 'seed_price_vnd_per_animal':4000,
                    'other_cost_vnd':900000, 'quality_cost_vnd':0,
                    'selling_price_vnd_per_kg':85000},
    'price_events':[], 'feed_actions':[], 'source_cycle_id':None,
}


def make_farm(c):
    farm=c.post('/api/farms',json={'name':'[TEST] M3 - Trại tích hợp','region':'Vĩnh Long'})
    assert farm.status_code==201,farm.text
    fid=farm.json()['id']
    unit=c.post(f'/api/farms/{fid}/tanks',json={'name':'A05','area_m2':6})
    assert unit.status_code==201,unit.text
    uid=unit.json()['id']
    cycle=c.post(f'/api/units/{uid}/cycles',json={
        'species_id':'monopterus_albus','start_date':str(date.today()-timedelta(days=25)),
        'stocked_count':1000,'stocked_avg_weight_g':20})
    assert cycle.status_code==201,cycle.text
    return fid,uid,cycle.json()['id']


def test_shared_context_and_cross_module_totals(public_demo_client):
    c=public_demo_client
    fid,uid,cid=make_farm(c)
    today=str(date.today())
    for kg in (1.25,2.75):
        r=c.post(f'/api/cycles/{cid}/feeding-records',json={'recorded_on':today,'feed_name':'[TEST] thức ăn','amount_kg':kg})
        assert r.status_code==201,r.text
    r=c.post(f'/api/cycles/{cid}/expenses',json={'recorded_on':today,'category':'electricity','amount_vnd':75000})
    assert r.status_code==201,r.text
    ctx=c.get(f'/api/integration/cycles/{cid}')
    assert ctx.status_code==200,ctx.text
    data=ctx.json()
    assert data['farm']['id']==fid and data['unit']['id']==uid
    assert data['cycle']['id']==cid
    assert data['observations']['feed']['total_kg']==4
    assert data['passport_totals']['recorded_feed_kg']==4
    assert data['observations']['expenses']['total_vnd']==75000
    consistent=c.get(f'/api/integration/cycles/{cid}/consistency')
    assert consistent.status_code==200 and consistent.json()['consistent'] is True
    overview=c.get(f'/api/integration/farms/{fid}/overview')
    assert overview.status_code==200
    assert overview.json()['recorded_feed_kg']==4
    assert overview.json()['recorded_expenses_vnd']==75000
    resp=c.post('/api/mentor/ask',json={'question':'Tổng lượng thức ăn đã ghi?','species_id':'monopterus_albus','cycle_id':cid})
    assert resp.status_code==200 and resp.json()['farm_snapshot']['feed']['total_kg']==4


def test_saved_simulations_explained_without_modifying_farm(public_demo_client):
    c=public_demo_client
    fid,uid,cid=make_farm(c)
    original=c.get(f'/api/cycles/{cid}/summary').json()
    ids=[]
    for days in (90,120):
        payload=deepcopy(BASE)
        payload['duration_days']=days
        payload['source_cycle_id']=cid
        r=c.post('/api/simulation/game/scenarios',json={'title':f'Thử {days} ngày', 'scenario':payload})
        assert r.status_code==201,r.text
        ids.append(r.json()['id'])
    ctx=c.get(f'/api/integration/cycles/{cid}').json()
    assert set(ctx['scenario_ids'])==set(ids)
    q=c.post('/api/mentor/ask',json={
        'question':'Tại sao hai kịch bản mô phỏng 90 ngày và 120 ngày khác nhau?',
        'species_id':'monopterus_albus','cycle_id':cid})
    assert q.status_code==200,q.text
    answer=q.json()
    assert answer['mode']=='simulation_comparison'
    assert '120 ngày' in answer['answer'] and '90 ngày' in answer['answer']
    assert 'toàn bộ là số liệu mô phỏng' in answer['answer']
    assert len(answer['comparison'])==5
    assert c.get(f'/api/cycles/{cid}/summary').json()==original
    assert c.get(f'/api/integration/cycles/{cid}/consistency').json()['consistent']


def test_private_context_and_scenario_ids_not_accessible(public_demo_client):
    c=public_demo_client
    fid,uid,cid=make_farm(c)
    payload={**BASE,'source_cycle_id':cid}
    sid=c.post('/api/simulation/game/scenarios',json={'title':'Riêng tư M3','scenario':payload}).json()['id']
    with TestClient(app,base_url='https://testserver') as other:
        auth=other.post('/api/auth/demo-session',headers={'origin':'http://testserver'})
        assert auth.status_code==200
        other.headers.update({'X-AQUAVERSE-CSRF':auth.json()['csrf_token']})
        assert other.get(f'/api/integration/cycles/{cid}').status_code==404
        assert other.get(f'/api/integration/cycles/{cid}/consistency').status_code==404
        assert other.get(f'/api/integration/farms/{fid}/overview').status_code==404
        # Even with a known scenario identifier, an unrelated user may not access the cycle.
        r=other.post('/api/mentor/ask',json={'question':'So sánh kịch bản mô phỏng',
                   'species_id':'monopterus_albus','cycle_id':cid,'scenario_ids':[sid, sid+1]})
        assert r.status_code==404


def test_scenario_id_cross_cycle_is_denied(public_demo_client):
    c=public_demo_client
    _,_,a=make_farm(c)
    _,_,b=make_farm(c)
    scenario_ids=[]
    for cid in (a,b):
        payload={**BASE,'source_cycle_id':cid}
        saved=c.post('/api/simulation/game/scenarios',json={'title':'M3 thử phân quyền','scenario':payload})
        assert saved.status_code==201,saved.text
        scenario_ids.append(saved.json()['id'])
    r=c.post('/api/mentor/ask',json={'question':'So sánh kịch bản', 'species_id':'monopterus_albus',
                                     'cycle_id':a, 'scenario_ids':scenario_ids})
    assert r.status_code==404


def test_missing_scenarios_not_fabricated(public_demo_client):
    c=public_demo_client
    _,_,cid=make_farm(c)
    r=c.post('/api/mentor/ask',json={'question':'So sánh hai kịch bản mô phỏng của tôi',
                                    'species_id':'monopterus_albus','cycle_id':cid})
    assert r.status_code==200
    assert r.json()['comparison'] is None
    assert 'Chưa có đủ' in r.json()['answer']


def test_owned_cycle_index_replaces_expensive_profile_requests(public_demo_client):
    c=public_demo_client
    farm_id,unit_id,cid=make_farm(c)
    resp=c.get('/api/integration/owned-cycles')
    assert resp.status_code==200
    row=next(x for x in resp.json() if x['cycle']['id']==cid)
    assert row['farm']['id']==farm_id and row['unit']['id']==unit_id
    with TestClient(app,base_url='https://testserver') as other:
        auth=other.post('/api/auth/demo-session',headers={'origin':'http://testserver'})
        assert auth.status_code==200
        assert all(x['cycle']['id']!=cid for x in other.get('/api/integration/owned-cycles').json())



def test_saved_scenario_captures_immutable_source_snapshot(public_demo_client):
    c=public_demo_client
    _,_,cid=make_farm(c)
    day=str(date.today())
    entry=c.post(f'/api/cycles/{cid}/feeding-records',json={'recorded_on':day,'feed_name':'QA', 'amount_kg':2})
    assert entry.status_code==201
    scenario={**BASE,'source_cycle_id':cid}
    saved=c.post('/api/simulation/game/scenarios',json={'title':'Snapshot bất biến','scenario':scenario})
    assert saved.status_code==201,saved.text
    sid=saved.json()['id']
    stored=c.get(f'/api/simulation/game/scenarios/{sid}').json()['scenario']
    assert stored['farm_source_snapshot']['feed']['total_kg']==2
    assert stored['model_version']=='assumption_timeline_v1'
    assert c.post(f'/api/cycles/{cid}/feeding-records',json={'recorded_on':day,'feed_name':'QA', 'amount_kg':3}).status_code==201
    assert c.get(f'/api/integration/cycles/{cid}').json()['observations']['feed']['total_kg']==5
    assert c.get(f'/api/simulation/game/scenarios/{sid}').json()['scenario']['farm_source_snapshot']['feed']['total_kg']==2
