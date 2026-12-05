"""Independent acceptance tests for the 2D farm, separate simulation and stock passport."""
from datetime import date
from fastapi.testclient import TestClient
from app.main import app


def create_cycle(client):
    farm = client.post('/api/farms', json={'name': 'Trang trại 2D', 'region': 'Bến Tre'})
    assert farm.status_code == 201, farm.text
    f = farm.json()['id']
    unit = client.post(f'/api/farms/{f}/tanks', json={'name':'Bể Lươn A', 'culture_system_id':'mudfree_tank', 'unit_type':'tank','area_m2':12})
    assert unit.status_code == 201, unit.text
    u = unit.json()['id']
    cycle = client.post(f'/api/units/{u}/cycles', json={'species_id':'monopterus_albus','start_date':'2026-11-01','stocked_count':400,'stocked_avg_weight_g':20})
    assert cycle.status_code == 201, cycle.text
    return f,u,cycle.json()['id']


def assumptions():
    return {'starting_avg_weight_g':20,'harvest_avg_weight_g':150,'survival_percent':90,
            'fcr_assumed':1.5,'feed_price_vnd_per_kg':25000,'seed_price_vnd_per_animal':3000,
            'other_cost_vnd':500000,'quality_cost_vnd':0,'selling_price_vnd_per_kg':90000}


def test_scene_empty_before_units(public_demo_client):
    f=public_demo_client.post('/api/farms',json={'name':'Trại mới','region':'Long An'}).json()['id']
    r=public_demo_client.get(f'/api/farms/{f}/scene-layout')
    assert r.status_code == 200 and r.json()==[]


def test_position_saved_and_reload(public_demo_client):
    f,u,_=create_cycle(public_demo_client)
    r=public_demo_client.post(f'/api/units/{u}/scene-position',json={'x_percent':42.5,'y_percent':58.0})
    assert r.status_code == 200, r.text
    assert r.json()['unit_id']==u
    assert public_demo_client.get(f'/api/farms/{f}/scene-layout').json()[0]['x_percent']==42.5
    again=public_demo_client.post(f'/api/units/{u}/scene-position',json={'x_percent':50,'y_percent':60})
    assert again.status_code==200
    assert len(public_demo_client.get(f'/api/farms/{f}/scene-layout').json())==1


def test_position_validation(public_demo_client):
    _,u,_=create_cycle(public_demo_client)
    assert public_demo_client.post(f'/api/units/{u}/scene-position',json={'x_percent':200,'y_percent':40}).status_code==422
    assert public_demo_client.post(f'/api/units/{u}/scene-position',json={'x_percent':'NaN','y_percent':40}).status_code==422


def test_position_cross_owner_private(public_demo_client):
    f,u,_=create_cycle(public_demo_client)
    with TestClient(app,base_url='https://testserver') as other:
        sess=other.post('/api/auth/demo-session',headers={'origin':'http://testserver'})
        other.headers.update({'X-AQUAVERSE-CSRF':sess.json()['csrf_token']})
        assert other.get(f'/api/farms/{f}/scene-layout').status_code==404
        assert other.post(f'/api/units/{u}/scene-position',json={'x_percent':30,'y_percent':60}).status_code==404


def test_statistical_simulation_does_not_mutate_real_farm(public_demo_client):
    _,_,cid=create_cycle(public_demo_client)
    before=public_demo_client.get(f'/api/cycles/{cid}/summary').json()
    payload={'species_id':'monopterus_albus','stocked_count':400,'assumptions':assumptions()}
    result=public_demo_client.post('/api/simulation/preview',json=payload)
    assert result.status_code==200, result.text
    data=result.json()
    assert data['status']=='assumptions_only'
    assert data['result']['harvest_biomass_kg']==54.0
    assert data['result']['estimated_feed_kg']==70.2
    assert public_demo_client.get(f'/api/cycles/{cid}/summary').json()==before


def test_simulation_invalid_species_or_data(public_demo_client):
    payload={'species_id':'not_a_species','stocked_count':400,'assumptions':assumptions()}
    assert public_demo_client.post('/api/simulation/preview',json=payload).status_code==422
    payload['species_id']='monopterus_albus'
    payload['assumptions']['harvest_avg_weight_g']=5
    assert public_demo_client.post('/api/simulation/preview',json=payload).status_code==422


def test_passport_contains_real_journal_and_not_estimated_biomass(public_demo_client):
    f,u,cid=create_cycle(public_demo_client)
    row=public_demo_client.post(f'/api/cycles/{cid}/feeding-records',json={'recorded_on':'2026-11-13','feed_name':'Thức ăn viên','amount_kg':2.5,'notes':None})
    assert row.status_code==201,row.text
    w=public_demo_client.post(f'/api/cycles/{cid}/water-records',json={'recorded_on':'2026-11-14','ph':7.2,'temperature_c':28,'dissolved_oxygen_mg_l':5.2})
    assert w.status_code==201,w.text
    p=public_demo_client.get(f'/api/cycles/{cid}/passport')
    assert p.status_code==200,p.text
    result=p.json()
    assert result['unit']['name']=='Bể Lươn A'
    assert result['record_id']==f'AQV-CYCLE-{cid:06d}'
    assert result['totals']['recorded_feed_kg']==2.5
    assert result['totals']['latest_ph']==7.2
    assert len(result['timeline'])==3
    assert 'giấy chứng nhận' in result['disclaimer']


def test_passport_pdf_is_valid_and_includes_vietnamese(public_demo_client):
    _,_,cid=create_cycle(public_demo_client)
    response=public_demo_client.get(f'/api/cycles/{cid}/passport.pdf')
    assert response.status_code==200,response.text[:150] if response.status_code!=200 else ''
    assert response.headers['content-type'].startswith('application/pdf')
    assert response.content[:5]==b'%PDF-'
    from pypdf import PdfReader
    import io
    reader=PdfReader(io.BytesIO(response.content))
    extracted=' '.join((p.extract_text() or '') for p in reader.pages)
    assert 'Bể Lươn A' in extracted
    assert 'HỒ SƠ VỤ NUÔI' in extracted


def test_passport_cross_owner_private(public_demo_client):
    _,_,cid=create_cycle(public_demo_client)
    with TestClient(app,base_url='https://testserver') as other:
        session=other.post('/api/auth/demo-session',headers={'origin':'http://testserver'})
        assert session.status_code==200
        assert other.get(f'/api/cycles/{cid}/passport').status_code==404
        assert other.get(f'/api/cycles/{cid}/passport.pdf').status_code==404


def test_anonymous_must_authenticate_for_new_routes(public_demo_client):
    with TestClient(app,base_url='https://testserver') as other:
        assert other.post('/api/simulation/preview',json={'species_id':'monopterus_albus','stocked_count':10,'assumptions':assumptions()}).status_code==401
        assert other.get('/api/cycles/1/passport.pdf').status_code==401
        assert other.get('/api/farms/1/scene-layout').status_code==401


def test_passport_harvest_saved_and_in_timeline(public_demo_client):
    _,_,cid=create_cycle(public_demo_client)
    r=public_demo_client.post(f'/api/cycles/{cid}/passport-harvest',json={
        'recorded_on':'2026-11-20','quantity_kg':126.5,'notes':'Thu hoạch thử nghiệm'})
    assert r.status_code==201,r.text
    data=public_demo_client.get(f'/api/cycles/{cid}/passport').json()
    assert any(v['kind']=='harvest' and '126.5' in v['description'] for v in data['timeline'])
    assert r.json()['source_kind']=='farmer_entered_unverified'


def test_harvest_before_stocking_and_future_rejected(public_demo_client):
    _,_,cid=create_cycle(public_demo_client)
    a=public_demo_client.post(f'/api/cycles/{cid}/passport-harvest',json={
        'recorded_on':'2026-10-20','quantity_kg':10,'notes':''})
    b=public_demo_client.post(f'/api/cycles/{cid}/passport-harvest',json={
        'recorded_on':'2090-10-20','quantity_kg':10,'notes':''})
    assert a.status_code==422 and b.status_code==422


def test_harvest_cross_owner_rejected(public_demo_client):
    _,_,cid=create_cycle(public_demo_client)
    with TestClient(app,base_url='https://testserver') as other:
        session=other.post('/api/auth/demo-session',headers={'origin':'http://testserver'})
        other.headers.update({'X-AQUAVERSE-CSRF':session.json()['csrf_token']})
        assert other.post(f'/api/cycles/{cid}/passport-harvest',json={'recorded_on':'2026-11-14','quantity_kg':10}).status_code==404


def test_saved_mentor_conversation_and_message(public_demo_client):
    _,_,cid=create_cycle(public_demo_client)
    conv=public_demo_client.post('/api/mentor/conversations',json={'title':'Hỏi về bể lươn', 'cycle_id':cid})
    assert conv.status_code==201,conv.text
    conv_id=conv.json()['id']
    r=public_demo_client.post(f'/api/mentor/conversations/{conv_id}/messages',json={'role':'user','content':'Hôm nay lươn thế nào?','reply':None})
    assert r.status_code==201,r.text
    s=public_demo_client.post(f'/api/mentor/conversations/{conv_id}/messages',json={'role':'assistant','content':'Chưa có đủ dữ liệu.','reply':{'mode':'evidence_only','evidence':[]}})
    assert s.status_code==201,s.text
    rows=public_demo_client.get(f'/api/mentor/conversations/{conv_id}/messages').json()
    assert len(rows)==2 and rows[0]['role']=='user' and rows[1]['reply']['mode']=='evidence_only'
    assert len(public_demo_client.get('/api/mentor/conversations').json())==1


def test_saved_mentor_conversation_delete(public_demo_client):
    cid=public_demo_client.post('/api/mentor/conversations',json={'title':'Câu hỏi demo'}).json()['id']
    assert public_demo_client.delete(f'/api/mentor/conversations/{cid}').status_code==204
    assert public_demo_client.get(f'/api/mentor/conversations/{cid}/messages').status_code==404


def test_mentor_history_cross_owner_rejected(public_demo_client):
    _,_,cid=create_cycle(public_demo_client)
    created=public_demo_client.post('/api/mentor/conversations',json={'title':'Lịch sử riêng','cycle_id':cid}).json()['id']
    with TestClient(app,base_url='https://testserver') as other:
        sess=other.post('/api/auth/demo-session',headers={'origin':'http://testserver'})
        other.headers.update({'X-AQUAVERSE-CSRF':sess.json()['csrf_token']})
        assert other.get(f'/api/mentor/conversations/{created}/messages').status_code==404
        assert other.post(f'/api/mentor/conversations/{created}/messages',json={'role':'user','content':'bad'}).status_code==404
        assert other.delete(f'/api/mentor/conversations/{created}').status_code==404
        assert other.post('/api/mentor/conversations',json={'title':'Foreign cycle','cycle_id':cid}).status_code==404
