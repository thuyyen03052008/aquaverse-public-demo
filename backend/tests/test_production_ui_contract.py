"""Release candidate contract checks for the new Google AI Studio connected frontend."""
from app.sim_game_engine import GameTimelineIn

INPUT = {
    'species_id':'monopterus_albus','stocked_count':300,'duration_days':30,
    'reference_duration_days':90,
    'assumptions':{
        'starting_avg_weight_g':15,'harvest_avg_weight_g':220,
        'survival_percent':86,'fcr_assumed':1.45,
        'feed_price_vnd_per_kg':38000,'seed_price_vnd_per_animal':4500,
        'other_cost_vnd':3200000,'quality_cost_vnd':600000,
        'selling_price_vnd_per_kg':145000,
    },
    'price_events':[{'day':15,'change_percent':15}],
    'feed_actions':[{'day':20,'extra_feed_kg':2.5}],
}


def test_ui_game_timeline_saving_reloading_and_metadata(public_demo_client):
    c=public_demo_client
    first=c.post('/api/simulation/game/timeline',json=INPUT)
    assert first.status_code==200,first.text
    output=first.json()
    assert len(output['days'])==31
    assert output['days'][20]['cumulative_feed_kg']>output['days'][19]['cumulative_feed_kg']
    saved=c.post('/api/simulation/game/scenarios',json={'title':'Kịch bản kiểm thử bản UI','scenario':INPUT})
    assert saved.status_code==201,saved.text
    sid=saved.json()['id']
    index=c.get('/api/simulation/game/scenarios').json()
    entry=next(r for r in index if r['id']==sid)
    # Frontend comparison must not invent unknown assumptions or fire 100 requests.
    assert entry['scenario']['stocked_count']==INPUT['stocked_count']
    assert entry['scenario']['feed_actions']==INPUT['feed_actions']
    assert entry['scenario']['price_events']==INPUT['price_events']
    assert entry['scenario']['reference_duration_days']==INPUT['reference_duration_days']
    assert entry['final']==output['days'][-1]
    full=c.get(f'/api/simulation/game/scenarios/{sid}').json()
    assert full['result']['days']==output['days']
    # Save a game trial must not create actual feeding journal entries.
    assert c.get('/api/farms').json()==[]


def test_unsupported_game_inputs_are_rejected(public_demo_client):
    c=public_demo_client
    for extra in [
        {'feed_actions':[{'day':31,'extra_feed_kg':2}]},
        {'price_events':[{'day':14,'change_percent':600}]},
        {'stocked_count':-1},
    ]:
        payload={**INPUT,**extra}
        assert c.post('/api/simulation/game/timeline',json=payload).status_code==422


def test_session_and_tenant_guards_for_game_scenarios(public_demo_client):
    c=public_demo_client
    saved=c.post('/api/simulation/game/scenarios',json={'title':'Private test scenario','scenario':INPUT})
    assert saved.status_code==201
    sid=saved.json()['id']
    from fastapi.testclient import TestClient
    from app.main import app
    with TestClient(app,base_url='https://testserver') as other:
        auth=other.post('/api/auth/demo-session',headers={'origin':'http://testserver'})
        assert auth.status_code==200
        assert other.get(f'/api/simulation/game/scenarios/{sid}').status_code==404
        assert not any(item['id']==sid for item in other.get('/api/simulation/game/scenarios').json())
