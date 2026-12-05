"""Regression gates for realistic single-cycle farming and transparent game comparisons."""
from copy import deepcopy
from app.sim_game_engine import GameTimelineIn, run_timeline


def test_extending_trial_uses_same_reference_growth_and_operating_cost():
    base = {
        'species_id': 'monopterus_albus',
        'stocked_count': 1000,
        'duration_days': 90,
        'reference_duration_days': 90,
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
    }
    ninety = run_timeline(GameTimelineIn.model_validate(base))['days']
    longer = deepcopy(base)
    longer['duration_days'] = 120
    one_twenty = run_timeline(GameTimelineIn.model_validate(longer))['days']
    assert ninety == one_twenty[:91], 'Identical day 0–90 assumptions must yield identical states'
    assert one_twenty[-1]['average_weight_g'] > ninety[-1]['average_weight_g']
    assert one_twenty[-1]['cumulative_feed_kg'] > ninety[-1]['cumulative_feed_kg']
    assert one_twenty[-1]['total_cost_vnd'] > ninety[-1]['total_cost_vnd']
    assert one_twenty[-1]['biomass_kg'] > ninety[-1]['biomass_kg']
    assert one_twenty[-1]['population'] < ninety[-1]['population']


def test_price_shock_and_extra_feed_never_change_weight_or_population():
    base = GameTimelineIn.model_validate({
        'species_id': 'monopterus_albus', 'stocked_count': 200,
        'duration_days': 45, 'reference_duration_days': 90,
        'assumptions': {'starting_avg_weight_g': 20, 'harvest_avg_weight_g': 150,
                        'survival_percent': 90, 'fcr_assumed': 1.5,
                        'feed_price_vnd_per_kg': 24000, 'seed_price_vnd_per_animal': 4000,
                        'other_cost_vnd': 90000, 'selling_price_vnd_per_kg': 85000},
    })
    original = run_timeline(base)['days']
    modified = run_timeline(GameTimelineIn.model_validate({**base.model_dump(),
                              'price_events': [{'day': 15, 'change_percent': 15}],
                              'feed_actions': [{'day': 15, 'extra_feed_kg': 2}]}))['days']
    assert original[14] == modified[14]
    assert all(a['average_weight_g'] == b['average_weight_g'] and a['population'] == b['population']
               for a, b in zip(original, modified))
    assert modified[-1]['cumulative_feed_kg'] > original[-1]['cumulative_feed_kg']
    assert modified[-1]['total_cost_vnd'] > original[-1]['total_cost_vnd']


def test_no_parallel_active_cycles_and_reopen_after_completion(public_demo_client):
    c = public_demo_client
    farm = c.post('/api/farms', json={'name': '[TEST] Chu kỳ an toàn'}).json()['id']
    unit = c.post(f'/api/farms/{farm}/tanks', json={'name': 'Bể A01'}).json()['id']
    cycle_data = {'species_id':'monopterus_albus','stocked_count':200,'start_date':'2026-01-01'}
    original = c.post(f'/api/tanks/{unit}/cycles',json=cycle_data)
    assert original.status_code == 201, original.text
    assert c.post(f'/api/tanks/{unit}/cycles',json=cycle_data).status_code == 409
    assert c.post(f'/api/units/{unit}/cycles',json=cycle_data).status_code == 409
    completed = c.post(f'/api/cycles/{original.json()["id"]}/complete',json={'expected_version':original.json()['version']})
    assert completed.status_code == 200, completed.text
    assert c.post(f'/api/units/{unit}/cycles',json=cycle_data).status_code == 201


def test_latest_measured_weight_is_labeled_separately_from_stocking_weight(public_demo_client):
    c = public_demo_client
    farm = c.post('/api/farms', json={'name': '[TEST] Mẫu cân mới nhất'}).json()['id']
    unit = c.post(f'/api/farms/{farm}/tanks', json={'name': 'Bể tăng trưởng'}).json()['id']
    cycle = c.post(f'/api/units/{unit}/cycles',json={'species_id':'monopterus_albus','stocked_count':200,'start_date':'2026-01-01','stocked_avg_weight_g':20}).json()['id']
    for day, weight in [('2026-01-10',23),('2026-01-15',31)]:
        posted = c.post(f'/api/cycles/{cycle}/growth-samples',json={'recorded_on':day,'sample_count':20,'avg_weight_g':weight})
        assert posted.status_code == 201
    row = next(r for r in c.get('/api/simulation/game/farm-cycles').json() if r['cycle_id']==cycle)
    assert row['stocked_avg_weight_g']==20
    assert row['latest_sample_weight_g']==31
    assert row['latest_sample_date']=='2026-01-15'


def test_journal_correction_cannot_be_read_or_written_by_other_farm_owner(public_demo_client):
    from fastapi.testclient import TestClient
    from app.main import app
    c=public_demo_client
    farm=c.post('/api/farms',json={'name':'[TEST] Nhật ký riêng tư'}).json()['id']
    unit=c.post(f'/api/farms/{farm}/tanks',json={'name':'Bể 1'}).json()['id']
    cycle=c.post(f'/api/units/{unit}/cycles',json={'species_id':'monopterus_albus','stocked_count':10,'start_date':'2026-01-01'}).json()['id']
    record=c.post(f'/api/cycles/{cycle}/feeding-records',json={'recorded_on':'2026-02-01','feed_name':'Viên','amount_kg':2}).json()['id']
    payload={'reason':'Sai số cân lần đầu','data':{'recorded_on':'2026-02-01','feed_name':'Viên','amount_kg':1.5,'notes':None}}
    with TestClient(app,base_url='https://testserver') as other:
        auth=other.post('/api/auth/demo-session',headers={'origin':'http://testserver'})
        assert auth.status_code==200
        other.headers.update({'X-AQUAVERSE-CSRF':auth.json()['csrf_token']})
        assert other.get(f'/api/cycles/{cycle}/journal/feeding/{record}/corrections').status_code==404
        assert other.put(f'/api/cycles/{cycle}/journal/feeding/{record}',json=payload).status_code==404
    assert c.get(f'/api/cycles/{cycle}/feeding-records').json()[0]['amount_kg']==2
