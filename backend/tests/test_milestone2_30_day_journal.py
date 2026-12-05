"""Synthetic 30-day eel farm acceptance at API level (NOT browser sign-off).

Twenty tanks exist; one tracked stocking cycle receives 30 days of observations.
No real farmer records, recommendations, or biological predictions are used.
"""
from datetime import date, timedelta


def test_30_day_farm_journal_round_trip_and_passport(public_demo_client):
    client = public_demo_client
    farm_response = client.post('/api/farms', json={
        'name': '[TEST] Trại 20 bể lươn', 'region': 'Đồng Tháp — DỮ LIỆU GIẢ LẬP',
    })
    assert farm_response.status_code == 201, farm_response.text
    farm_id = farm_response.json()['id']
    generated = client.post(f'/api/farms/{farm_id}/map/generate', json={
        'rows': 4, 'columns': 5, 'prefix': 'B',
        'unit_type': 'tank', 'culture_system_id': 'mudfree_tank',
    })
    assert generated.status_code == 201, generated.text
    units = generated.json()['unit_ids']
    assert len(units) == 20
    first_unit = units[0]

    cycle = client.post(f'/api/units/{first_unit}/cycles', json={
        'species_id': 'monopterus_albus', 'start_date': '2026-10-01',
        'stocked_count': 600, 'stocked_avg_weight_g': 20,
    })
    assert cycle.status_code == 201, cycle.text
    cycle_id = cycle.json()['id']
    start = date(2026, 10, 1)
    # One verified record each day; do not synthesize 'actual' feed from a schedule.
    for i in range(30):
        day = str(start + timedelta(days=i))
        feeding = client.post(f'/api/cycles/{cycle_id}/feeding-records', json={
            'recorded_on': day, 'feed_name': 'Thức ăn — dữ liệu thử', 'amount_kg': 2.0,
        })
        assert feeding.status_code == 201, feeding.text
        if i % 7 == 0:
            water = client.post(f'/api/cycles/{cycle_id}/water-records', json={
                'recorded_on': day, 'ph': 7.0, 'temperature_c': 28.0,
                'dissolved_oxygen_mg_l': 4.8,
            })
            assert water.status_code == 201, water.text
        if i in (0, 14, 29):
            growth = client.post(f'/api/cycles/{cycle_id}/growth-samples', json={
                'recorded_on': day, 'sample_count': 20,
                'avg_weight_g': 20.0 + (i * 0.25),
            })
            assert growth.status_code == 201, growth.text
    for category, amount in [('seed', 1000000), ('feed', 1200000), ('electricity', 90000)]:
        expense = client.post(f'/api/cycles/{cycle_id}/expenses', json={
            'recorded_on': '2026-10-15', 'category': category, 'amount_vnd': amount,
        })
        assert expense.status_code == 201, expense.text
    care = client.post(f'/api/cycles/{cycle_id}/care-activities', json={
        'recorded_on': '2026-10-20', 'activity_type': 'inspection',
        'notes': 'Kiểm tra bể — ghi chú dữ liệu thử',
    })
    assert care.status_code == 201, care.text

    # Rearranging visual geometry must never alter journal counts or totals.
    assert client.post(f'/api/farms/{farm_id}/map/arrange', json={'columns': 2}).status_code == 200
    summary = client.get(f'/api/cycles/{cycle_id}/summary')
    assert summary.status_code == 200, summary.text
    totals = summary.json()
    assert totals['feeding_entries'] == 30
    assert totals['feed_total_kg'] == 60.0
    assert totals['water_entries'] == 5
    assert totals['growth_samples'] == 3
    assert totals['care_entries'] == 1
    assert totals['expense_entries'] == 3
    assert totals['recorded_expenses_vnd'] == 2290000
    assert len(client.get(f'/api/cycles/{cycle_id}/feeding-records').json()) == 30
    assert len(client.get(f'/api/farms/{farm_id}/map').json()['units']) == 20
    passport = client.get(f'/api/cycles/{cycle_id}/passport')
    assert passport.status_code == 200, passport.text
    assert passport.json()['totals']['recorded_feed_kg'] == 60.0
    assert client.get(f'/api/cycles/{cycle_id}/passport.pdf').status_code == 200
