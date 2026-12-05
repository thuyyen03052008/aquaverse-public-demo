"""Request-to-database smoke test of a synthetic AquaFarm -> AquaSim/AI -> Passport journey.

Uses the pytest fixture's isolated SQLite database, never a user's real farm.
"""
from datetime import date, timedelta
from io import BytesIO

from PIL import Image
from pypdf import PdfReader


def test_synthetic_farm_to_passport_does_not_mix_modelled_and_real_data(public_demo_client):
    client = public_demo_client
    today = date.today()
    start = today - timedelta(days=15)
    feeding_day = today - timedelta(days=3)

    farm = client.post('/api/farms', json={'name':'[TEST] Trại lươn tích hợp', 'region':'Vĩnh Long'})
    assert farm.status_code == 201, farm.text
    farm_id = farm.json()['id']
    grid = client.post(f'/api/farms/{farm_id}/map/generate',json={
        'rows':1,'columns':2,'prefix':'INT','unit_type':'tank','culture_system_id':'mudfree_tank'})
    assert grid.status_code == 201,grid.text
    tank_id=grid.json()['unit_ids'][1]

    loc=client.put(f'/api/farms/{farm_id}/map/location',json={
        'latitude':10.25,'longitude':105.55,'source':'manual'})
    assert loc.status_code==200,loc.text
    geo=client.put(f'/api/farms/{farm_id}/map/units/{tank_id}',json={
        'x':505,'y':330,'width':160,'height':105,'shape':'rectangle'})
    assert geo.status_code==200,geo.text
    image=Image.new('RGB',(320,220),(76,130,137))
    out=BytesIO(); image.save(out,'JPEG')
    upload=client.post(f'/api/farms/{farm_id}/map/image',files={
        'image':('test.jpg',out.getvalue(),'image/jpeg')})
    assert upload.status_code==201,upload.text

    cycle=client.post(f'/api/units/{tank_id}/cycles',json={
        'species_id':'monopterus_albus','start_date':str(start),
        'stocked_count':300,'stocked_avg_weight_g':20})
    assert cycle.status_code==201,cycle.text
    cycle_id=cycle.json()['id']
    feeding=client.post(f'/api/cycles/{cycle_id}/feeding-records',json={
        'recorded_on':str(feeding_day),'feed_name':'Thức ăn giả lập','amount_kg':3.25})
    assert feeding.status_code==201,feeding.text
    water=client.post(f'/api/cycles/{cycle_id}/water-records',json={
        'recorded_on':str(feeding_day),'ph':7.0,'temperature_c':28.0,'dissolved_oxygen_mg_l':4.8})
    assert water.status_code==201,water.text

    persisted=client.get(f'/api/farms/{farm_id}/map')
    assert persisted.status_code==200
    assert persisted.json()['location']['latitude']==10.25
    assert any(p['unit_id']==tank_id and p['x']==505 for p in persisted.json()['units'])
    assert client.get(f'/api/farms/{farm_id}/map/image').status_code==200

    before=client.get(f'/api/cycles/{cycle_id}/summary').json()
    preview=client.post('/api/simulation/preview',json={
        'species_id':'monopterus_albus','stocked_count':300,
        'assumptions':{'starting_avg_weight_g':20,'harvest_avg_weight_g':150,
            'survival_percent':90,'fcr_assumed':1.5,'feed_price_vnd_per_kg':25000,
            'seed_price_vnd_per_animal':3000,'other_cost_vnd':500000,
            'quality_cost_vnd':0,'selling_price_vnd_per_kg':90000}})
    assert preview.status_code==200,preview.text
    assert preview.json()['status']=='assumptions_only'
    assert client.get(f'/api/cycles/{cycle_id}/summary').json()==before

    answer=client.post('/api/mentor/ask',json={
        'question':'Tôi đã ghi bao nhiêu thức ăn cho bể lươn?',
        'species_id':'monopterus_albus','cycle_id':cycle_id})
    assert answer.status_code==200,answer.text
    assert answer.json()['farm_snapshot']['feed']['total_kg']==3.25

    passport=client.get(f'/api/cycles/{cycle_id}/passport')
    assert passport.status_code==200,passport.text
    body=passport.json()
    assert body['unit']['name']=='INT002'
    assert body['totals']['recorded_feed_kg']==3.25
    assert body['totals']['latest_ph']==7.0
    pdf=client.get(f'/api/cycles/{cycle_id}/passport.pdf')
    assert pdf.status_code==200,pdf.text[:200] if pdf.status_code != 200 else ''
    text=' '.join(p.extract_text() or '' for p in PdfReader(BytesIO(pdf.content)).pages)
    assert 'INT002' in text
    assert 'HỒ SƠ VỤ NUÔI' in text
