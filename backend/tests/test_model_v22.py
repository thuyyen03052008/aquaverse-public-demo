"""V2.2 deterministic model arithmetic, farm observation provenance, and access controls."""
from datetime import date
from decimal import Decimal
import pytest
from pydantic import ValidationError
from app.decision_engine import ScenarioAssumptions, compute_scenario
from app.scenario_sensitivity import compute_sensitivity


@pytest.fixture
def assumptions():
    return ScenarioAssumptions(
        starting_avg_weight_g=10, harvest_avg_weight_g=110,
        survival_percent=80, fcr_assumed=1.5,
        feed_price_vnd_per_kg=20000, seed_price_vnd_per_animal=1000,
        other_cost_vnd=50000, quality_cost_vnd=0,
        selling_price_vnd_per_kg=100000,
    )


def eel_cycle(client):
    f = client.post('/api/farms', json={'name': 'V22 QA Farm'}).json()
    u = client.post(f"/api/farms/{f['id']}/tanks", json={'name': 'Eel tank A', 'area_m2': 15}).json()
    c = client.post(f"/api/tanks/{u['id']}/cycles", json={
        'species_id': 'monopterus_albus', 'start_date': '2026-01-01',
        'stocked_count': 100, 'stocked_avg_weight_g': 10,
    }).json()
    return c['id']


def test_reference_arithmetic_and_sensitivity_direction(assumptions):
    result = compute_scenario(100, assumptions)
    assert result.expected_surviving_animals == 80
    assert result.harvest_biomass_kg == 8.8
    assert result.estimated_feed_kg == 12
    assert result.total_cost_vnd == 390000
    assert result.estimated_balance_vnd == 490000

    stress = compute_sensitivity(100, assumptions, 10)
    assert len(stress.factors) == 4
    selling = next(p for p in stress.factors if p.parameter == 'selling_price_vnd_per_kg')
    feed_price = next(p for p in stress.factors if p.parameter == 'feed_price_vnd_per_kg')
    fcr = next(p for p in stress.factors if p.parameter == 'fcr_assumed')
    assert (selling.lower_delta_vnd, selling.upper_delta_vnd) == (-88000, 88000)
    assert (feed_price.lower_delta_vnd, feed_price.upper_delta_vnd) == (24000, -24000)
    assert (fcr.lower_delta_vnd, fcr.upper_delta_vnd) == (24000, -24000)


def test_survival_clamped_and_edge_zero_feed_price(assumptions):
    p = assumptions.model_copy(update={'survival_percent': 99, 'feed_price_vnd_per_kg': 0})
    stress = compute_sensitivity(100, p, 50)
    survival = next(v for v in stress.factors if v.parameter == 'survival_percent')
    assert survival.upper_assumption == 100
    assert survival.lower_assumption == 49.5
    feed_price = next(v for v in stress.factors if v.parameter == 'feed_price_vnd_per_kg')
    assert feed_price.lower_delta_vnd == 0 == feed_price.upper_delta_vnd


def test_rejects_invalid_assumptions():
    with pytest.raises(ValidationError):
        ScenarioAssumptions(
            starting_avg_weight_g=10, harvest_avg_weight_g=9,
            survival_percent=80, fcr_assumed=1.5,
            feed_price_vnd_per_kg=1, seed_price_vnd_per_animal=1,
            other_cost_vnd=1, selling_price_vnd_per_kg=1,
        )


def test_observations_empty_and_no_false_fcr(public_demo_client):
    cycle_id = eel_cycle(public_demo_client)
    res = public_demo_client.get(f'/api/cycles/{cycle_id}/observations/insights')
    assert res.status_code == 200
    payload = res.json()
    assert payload['total_feed_recorded_kg'] == 0
    assert payload['apparent_fcr'] is None
    assert payload['growth_trend'] is None
    assert len(payload['data_quality_notes']) >= 3
    assert 'không' in payload['interpretation'].lower()


def test_observations_derived_exactly_from_records(public_demo_client):
    client = public_demo_client
    cycle_id = eel_cycle(client)
    prefix = f'/api/cycles/{cycle_id}'
    def create(path, data):
        resp = client.post(prefix + path, json=data)
        assert resp.status_code == 201, resp.text
        return resp.json()

    create('/feeding-records', {'recorded_on': '2026-01-03', 'feed_name': 'feed A', 'amount_kg': 1.2})
    create('/feeding-records', {'recorded_on': '2026-01-03', 'feed_name': 'feed B', 'amount_kg': 0.3})
    create('/feeding-records', {'recorded_on': '2026-01-04', 'feed_name': 'feed A', 'amount_kg': 1.0})
    create('/growth-samples', {'recorded_on': '2026-01-03', 'sample_count': 20, 'avg_weight_g': 15})
    create('/growth-samples', {'recorded_on': '2026-01-10', 'sample_count': 19, 'avg_weight_g': 22})
    create('/growth-samples', {'recorded_on': '2026-01-10', 'sample_count': 21, 'avg_weight_g': 23})
    create('/water-records', {'recorded_on': '2026-01-05', 'ph': 7, 'dissolved_oxygen_mg_l': 4.2})
    create('/expenses', {'recorded_on': '2026-01-05', 'category': 'feed', 'amount_vnd': 35000})
    create('/expenses', {'recorded_on': '2026-01-06', 'category': 'feed', 'amount_vnd': 10000})
    create('/expenses', {'recorded_on': '2026-01-06', 'category': 'electricity', 'amount_vnd': 15000})
    data = client.get(prefix + '/observations/insights').json()
    assert data['feed_entry_count'] == 3
    assert data['distinct_feed_days'] == 2
    assert data['total_feed_recorded_kg'] == 2.5
    assert data['feed_last_14_recorded_days'] == [
        {'date': '2026-01-03', 'amount_kg': 1.5},
        {'date': '2026-01-04', 'amount_kg': 1.0},
    ]
    assert data['expense_recorded_vnd'] == 60000
    assert data['feed_cost_ledger_vnd'] == 45000
    assert data['expense_breakdown_vnd'] == {'electricity': 15000, 'feed': 45000}
    assert data['latest_water_record']['ph'] == 7
    assert data['latest_sample_avg_weight_g'] == 23
    trend = data['growth_trend']
    assert trend['days'] == 7
    assert trend['from_avg_weight_g'] == 15
    assert trend['to_avg_weight_g'] == 23
    assert trend['observed_change_g_per_day'] == 1.1429
    assert data['apparent_fcr'] is None
    # Sample count is never used as survival count or harvested biomass.
    assert data['latest_sample_count'] == 21


def test_sensitivity_endpoint_and_validation(public_demo_client, assumptions):
    client = public_demo_client
    cycle_id = eel_cycle(client)
    good = client.post(f'/api/cycles/{cycle_id}/decision/sensitivity', json={
        'assumptions': assumptions.model_dump(), 'shock_percent': 10,
    })
    assert good.status_code == 200, good.text
    assert good.json()['baseline_balance_vnd'] == 490000
    bad = client.post(f'/api/cycles/{cycle_id}/decision/sensitivity', json={
        'assumptions': assumptions.model_dump(), 'shock_percent': 75,
    })
    assert bad.status_code == 422
    assert client.get('/api/cycles/8888888/observations/insights').status_code == 404


def test_observation_access_needs_owned_session(public_demo_client):
    cycle_id = eel_cycle(public_demo_client)
    client = public_demo_client
    # A fresh browser session without the access cookie cannot read private farm measurements.
    from fastapi.testclient import TestClient
    from app.main import app
    with TestClient(app, base_url='https://testserver') as outsider:
        assert outsider.get(f'/api/cycles/{cycle_id}/observations/insights').status_code == 401
