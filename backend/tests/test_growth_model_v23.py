"""V2.3 chronological forecast safety gates, arithmetic, and authorization tests."""
from datetime import date, timedelta

from fastapi.testclient import TestClient
from app.main import app


def cycle(client):
    f = client.post('/api/farms', json={'name': 'V23 Growth Farm'}).json()
    u = client.post(f"/api/farms/{f['id']}/tanks", json={'name': 'Bể mẫu', 'area_m2': 12}).json()
    c = client.post(f"/api/tanks/{u['id']}/cycles", json={
        'species_id': 'monopterus_albus', 'start_date': '2026-01-01',
        'stocked_count': 100, 'stocked_avg_weight_g': 15,
    })
    assert c.status_code == 201, c.text
    return c.json()['id']


def add(client, cycle_id, when, weight, count=15):
    resp = client.post(f'/api/cycles/{cycle_id}/growth-samples', json={
        'recorded_on': when.isoformat(), 'sample_count': count, 'avg_weight_g': weight,
    })
    assert resp.status_code == 201, resp.text
    return resp.json()


def get(client, cycle_id, horizon=7):
    resp = client.get(f'/api/cycles/{cycle_id}/growth/model?horizon_days={horizon}')
    assert resp.status_code == 200, resp.text
    return resp.json()


def dates():
    return [date.today() - timedelta(days=35-i*7) for i in range(6)]


def test_empty_and_no_future_projection(public_demo_client):
    id = cycle(public_demo_client)
    r = get(public_demo_client, id)
    assert r['status'] == 'insufficient_data'
    assert r['projection'] is None
    assert r['backtest_mae_g'] is None
    assert r['unique_sample_dates'] == 0
    assert r['provenance'] == 'farmer_entered_growth_samples_only'


def test_two_dates_do_not_project(public_demo_client):
    id = cycle(public_demo_client)
    add(public_demo_client, id, date.today()-timedelta(days=7), 30)
    add(public_demo_client, id, date.today(), 38)
    r = get(public_demo_client, id)
    assert r['status'] == 'insufficient_data'
    assert r['projection'] is None
    assert r['fitted_change_g_per_day'] == round(8/7, 4)


def test_exact_linear_six_dates_backtest_and_projection(public_demo_client):
    id = cycle(public_demo_client)
    for i, day in enumerate(dates()):
        add(public_demo_client, id, day, 20 + i*7, 10+i)
    r = get(public_demo_client, id, horizon=7)
    assert r['status'] == 'experimental_projection'
    assert r['unique_sample_dates'] == 6
    assert r['span_days'] == 35
    assert r['fitted_change_g_per_day'] == 1
    assert r['backtest_count'] == 3
    assert r['backtest_mae_g'] == 0
    assert r['persistence_mae_g'] == 7
    assert r['projection']['projected_mean_weight_g'] == 62
    assert r['projection']['date'] == (date.today() + timedelta(days=7)).isoformat()
    assert r['last_sample_date'] == date.today().isoformat()
    assert 'không phải' in r['disclaimer'].lower()


def test_horizon_changes_only_projection_not_fit(public_demo_client):
    id = cycle(public_demo_client)
    for i, day in enumerate(dates()):
        add(public_demo_client, id, day, 20 + i*7)
    short = get(public_demo_client, id, 3)
    long = get(public_demo_client, id, 14)
    assert short['projection']['projected_mean_weight_g'] == 58
    assert long['projection'] is None
    assert any('dài hơn' in flag for flag in long['readiness_flags'])
    assert short['backtest_mae_g'] == long['backtest_mae_g']


def test_duplicate_dates_last_entry_wins_not_weighted_by_count(public_demo_client):
    id = cycle(public_demo_client)
    for i, day in enumerate(dates()):
        add(public_demo_client, id, day, 20 + i*7)
    add(public_demo_client, id, dates()[2], 43, count=900)
    r = get(public_demo_client, id)
    assert r['unique_sample_dates'] == 6
    assert r['total_sample_records'] == 7
    assert r['duplicate_date_records'] == 1
    assert r['observed_points'][2]['avg_weight_g'] == 43
    assert any('trùng' in note for note in r['readiness_flags'])


def test_future_dated_samples_are_excluded(public_demo_client):
    id = cycle(public_demo_client)
    for i, day in enumerate(dates()):
        add(public_demo_client, id, day, 20+i*7)
    add(public_demo_client, id, date.today()+timedelta(days=2), 5000)
    r = get(public_demo_client, id)
    assert r['unique_sample_dates'] == 6
    assert r['future_date_records_excluded'] == 1
    assert r['projection']['projected_mean_weight_g'] == 62


def test_stale_samples_suppress_projection(public_demo_client):
    id = cycle(public_demo_client)
    for i, day in enumerate(dates()):
        add(public_demo_client, id, day-timedelta(days=80), 20+i*7)
    r = get(public_demo_client, id)
    assert r['status'] == 'observed_only'
    assert r['projection'] is None
    assert r['backtest_count'] == 3
    assert any('quá 30 ngày' in s for s in r['readiness_flags'])


def test_negative_slope_suppresses_projection(public_demo_client):
    id = cycle(public_demo_client)
    for i, day in enumerate(dates()):
        add(public_demo_client, id, day, 100 - i*4)
    r = get(public_demo_client, id)
    assert r['status'] == 'observed_only'
    assert r['projection'] is None
    assert r['fitted_change_g_per_day'] < 0


def test_model_no_better_than_persistence_suppresses_projection(public_demo_client):
    id = cycle(public_demo_client)
    weights = [20, 25, 26, 27, 28, 29]
    for day, weight in zip(dates(), weights):
        add(public_demo_client, id, day, weight)
    r = get(public_demo_client, id)
    assert r['backtest_count'] == 3
    assert r['backtest_mae_g'] >= r['persistence_mae_g']
    assert r['projection'] is None
    assert r['status'] == 'observed_only'


def test_endpoint_validation_and_missing_cycle(public_demo_client):
    id = cycle(public_demo_client)
    assert public_demo_client.get(f'/api/cycles/{id}/growth/model?horizon_days=0').status_code == 422
    assert public_demo_client.get(f'/api/cycles/{id}/growth/model?horizon_days=15').status_code == 422
    assert public_demo_client.get(f'/api/cycles/{id}/growth/model?horizon_days=1.2').status_code == 422
    assert public_demo_client.get('/api/cycles/9999999/growth/model').status_code == 404


def test_private_growth_records_require_session_and_owner(public_demo_client):
    id = cycle(public_demo_client)
    with TestClient(app, base_url='https://testserver') as other:
        assert other.get(f'/api/cycles/{id}/growth/model').status_code == 401
        session = other.post('/api/auth/demo-session', headers={'origin': 'http://testserver'})
        assert session.status_code == 200
        assert other.get(f'/api/cycles/{id}/growth/model').status_code == 404


def test_no_db_mutations_from_read_only_model(public_demo_client):
    id = cycle(public_demo_client)
    for i, day in enumerate(dates()):
        add(public_demo_client, id, day, 20+i*7)
    before = public_demo_client.get(f'/api/cycles/{id}/growth-samples').json()
    _ = get(public_demo_client, id)
    after = public_demo_client.get(f'/api/cycles/{id}/growth-samples').json()
    assert before == after
