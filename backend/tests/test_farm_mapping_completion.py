"""Digital farm map: owner scoping, safe picture ingest, grid layout and backups."""
from io import BytesIO
from PIL import Image
from fastapi.testclient import TestClient
from app.main import app
from app.db import get_engine


def new_farm(client):
    r = client.post('/api/farms',json={'name':'Trang trại bản đồ số','region':'Vĩnh Long'})
    assert r.status_code==201,r.text
    return r.json()['id']


def test_grid_creation_and_stable_layout(public_demo_client):
    c=public_demo_client
    farm=new_farm(c)
    created=c.post(f'/api/farms/{farm}/map/generate',json={'rows':4,'columns':5,'prefix':'L','unit_type':'cage'})
    assert created.status_code==201,created.text
    assert len(created.json()['unit_ids'])==20
    units=c.get(f'/api/farms/{farm}/units').json()
    assert len(units)==20 and all(u['unit_type']=='cage' for u in units)
    mapping=c.get(f'/api/farms/{farm}/map').json()
    assert len(mapping['units'])==20 and len({(u['x'],u['y']) for u in mapping['units']})==20
    first=created.json()['unit_ids'][0]
    edited=c.put(f'/api/farms/{farm}/map/units/{first}',json={'x':255,'y':320,'width':200,'height':100,'shape':'rectangle'})
    assert edited.status_code==200,edited.text
    assert next(u for u in c.get(f'/api/farms/{farm}/map').json()['units'] if u['unit_id']==first)['x']==255
    assert len(c.get(f'/api/farms/{farm}/units').json())==20
    assert c.post(f'/api/farms/{farm}/map/generate',json={'rows':4,'columns':5,'prefix':'L','unit_type':'cage'}).status_code==409
    # Explicit re-arrange changes geometry but not the farming units.
    assert c.post(f'/api/farms/{farm}/map/arrange',json={'columns':4}).status_code==200
    assert len(c.get(f'/api/farms/{farm}/units').json())==20


def test_grid_rejects_excessive_and_invalid(public_demo_client):
    c=public_demo_client;farm=new_farm(c)
    for data in [dict(rows=25,columns=25,prefix='A',unit_type='tank'),dict(rows=0,columns=2,prefix='A',unit_type='tank'),dict(rows=2,columns=2,prefix='../',unit_type='tank')]:
        assert c.post(f'/api/farms/{farm}/map/generate',json=data).status_code==422
    assert c.get(f'/api/farms/{farm}/units').json()==[]


def test_location_and_map_validation(public_demo_client):
    c=public_demo_client;farm=new_farm(c)
    r=c.put(f'/api/farms/{farm}/map/location',json={'latitude':10.25,'longitude':105.55,'accuracy_m':15,'source':'device_gps'})
    assert r.status_code==200,r.text
    assert r.json()['location']['source']=='device_gps'
    assert c.get(f'/api/farms/{farm}/map').json()['location']['latitude']==10.25
    for payload in [dict(latitude=200,longitude=105,source='manual'),dict(latitude=10,longitude=105,source='unknown')]:
        assert c.put(f'/api/farms/{farm}/map/location',json=payload).status_code==422


def _sample_jpeg():
    im=Image.new('RGB',(400,300),(55,121,142))
    output=BytesIO();im.save(output,format='JPEG');return output.getvalue()


def test_safe_image_ingest_private_and_persistent(public_demo_client):
    c=public_demo_client;farm=new_farm(c)
    binary=_sample_jpeg()
    res=c.post(f'/api/farms/{farm}/map/image',files={'image':('real-farm.jpg',binary,'image/jpeg')})
    assert res.status_code==201,res.text
    assert res.json()['gps_suggestion'] is None
    assert res.json()['image']['width']==400
    loaded=c.get(f'/api/farms/{farm}/map/image')
    assert loaded.status_code==200 and loaded.headers['content-type'].startswith('image/jpeg')
    assert 'no-store' in loaded.headers['cache-control']
    assert Image.open(BytesIO(loaded.content)).size==(400,300)
    assert c.put(f'/api/farms/{farm}/map/background',json={'opacity':0.3,'scale':1.5,'rotation':15}).status_code==200
    assert c.get(f'/api/farms/{farm}/map').json()['background']['rotation']==15
    assert c.delete(f'/api/farms/{farm}/map/image').status_code==204
    assert c.get(f'/api/farms/{farm}/map/image').status_code==404
    assert c.get(f'/api/farms/{farm}/map').json()['background']['scale']==1.5


def test_image_upload_rejects_malicious_and_too_large(public_demo_client):
    c=public_demo_client;farm=new_farm(c)
    assert c.post(f'/api/farms/{farm}/map/image',files={'image':('x.svg',b'<svg/>','image/svg+xml')}).status_code==415
    assert c.post(f'/api/farms/{farm}/map/image',files={'image':('x.jpg',b'invalid JPEG','image/jpeg')}).status_code==422
    assert c.post(f'/api/farms/{farm}/map/image',files={'image':('x.jpg',b'Z'*(8*1024*1024+1),'image/jpeg')}).status_code==413
    assert c.get(f'/api/farms/{farm}/map/image').status_code==404


def test_map_denies_cross_farm_access(public_demo_client):
    c=public_demo_client;farm=new_farm(c)
    other_farm=new_farm(c)
    unit=c.post(f'/api/farms/{farm}/map/generate',json={'rows':1,'columns':1,'prefix':'G','unit_type':'pond'}).json()['unit_ids'][0]
    assert c.put(f'/api/farms/{other_farm}/map/units/{unit}',json={'x':55,'y':80,'width':180,'height':130,'shape':'circle'}).status_code==404
    with TestClient(app,base_url='https://testserver') as other:
        login=other.post('/api/auth/demo-session',headers={'origin':'http://testserver'})
        assert login.status_code==200
        other.headers.update({'X-AQUAVERSE-CSRF':login.json()['csrf_token']})
        for url in (f'/api/farms/{farm}/map', f'/api/farms/{farm}/map/image'):
            assert other.get(url).status_code==404
        assert other.put(f'/api/farms/{farm}/map/location',json={'latitude':10,'longitude':105,'source':'manual'}).status_code==404
        assert other.post(f'/api/farms/{farm}/map/generate',json={'rows':1,'columns':1,'prefix':'Z','unit_type':'tank'}).status_code==404
        assert other.put(f'/api/farms/{farm}/map/units/{unit}',json={'x':55,'y':80,'width':180,'height':130,'shape':'rectangle'}).status_code==404
    assert c.get(f'/api/farms/{farm}/map').status_code==200


def test_existing_journal_survives_layout_rearrange(public_demo_client):
    c=public_demo_client;farm=new_farm(c)
    ids=c.post(f'/api/farms/{farm}/map/generate',json={'rows':1,'columns':2,'prefix':'K','unit_type':'tank'}).json()['unit_ids']
    cycle=c.post(f'/api/units/{ids[0]}/cycles',json={'species_id':'monopterus_albus','start_date':'2026-01-01','stocked_count':100,'stocked_avg_weight_g':20})
    assert cycle.status_code==201,cycle.text
    cid=cycle.json()['id']
    feed=c.post(f'/api/cycles/{cid}/feeding-records',json={'recorded_on':'2026-02-01','feed_name':'Feed A','amount_kg':2.5})
    assert feed.status_code==201,feed.text
    c.post(f'/api/farms/{farm}/map/arrange',json={'columns':1})
    c.put(f'/api/farms/{farm}/map/units/{ids[0]}',json={'x':400,'y':320,'width':150,'height':100,'shape':'rectangle'})
    assert c.get(f'/api/cycles/{cid}/feeding-records').json()[0]['amount_kg']==2.5
    assert c.get(f'/api/cycles/{cid}/passport').json()['totals']['recorded_feed_kg']==2.5


def test_bulk_species_overview_matches_latest_cycle(public_demo_client):
    c=public_demo_client; farm=new_farm(c)
    ids=c.post(f'/api/farms/{farm}/map/generate',json={'rows':3,'columns':4,'prefix':'S','unit_type':'tank','culture_system_id':'mudfree_tank'}).json()['unit_ids']
    for uid in ids[:5]:
        assert c.post(f'/api/units/{uid}/cycles',json={'species_id':'monopterus_albus','start_date':'2026-01-01','stocked_count':100}).status_code==201
    overview=c.get(f'/api/farms/{farm}/cycle-overview')
    assert overview.status_code==200,overview.text
    assert len(overview.json())==5
    assert {r['unit_id'] for r in overview.json()}==set(ids[:5])
    assert {r['species_id'] for r in overview.json()}=={'monopterus_albus'}


def test_edit_name_type_delete_only_when_unstocked(public_demo_client):
    c=public_demo_client;farm=new_farm(c)
    ids=c.post(f'/api/farms/{farm}/map/generate',json={'rows':1,'columns':2,'prefix':'M','unit_type':'cage'}).json()['unit_ids']
    uid=ids[0]
    changed=c.patch(f'/api/farms/{farm}/map/units/{uid}',json={'name':'Lồng 01','unit_type':'cage','culture_system_id':'record_only_generic'})
    assert changed.status_code==200,changed.text
    assert changed.json()['name']=='Lồng 01'
    duplicate=c.patch(f'/api/farms/{farm}/map/units/{uid}',json={'name':'M002','unit_type':'cage','culture_system_id':'record_only_generic'})
    assert duplicate.status_code==409
    assert c.delete(f'/api/farms/{farm}/map/units/{ids[1]}').status_code==204
    assert len(c.get(f'/api/farms/{farm}/units').json())==1
    assert len(c.get(f'/api/farms/{farm}/map').json()['units'])==1
    # After creating a cycle, only naming changes are permitted.
    cycle=c.post(f'/api/units/{uid}/cycles',json={'species_id':'monopterus_albus','start_date':'2026-01-01','stocked_count':10})
    assert cycle.status_code==201,cycle.text
    assert c.delete(f'/api/farms/{farm}/map/units/{uid}').status_code==409
    assert c.patch(f'/api/farms/{farm}/map/units/{uid}',json={'name':'Bể mới','unit_type':'tank','culture_system_id':'mudfree_tank'}).status_code==409
    assert c.patch(f'/api/farms/{farm}/map/units/{uid}',json={'name':'Lồng nuôi tốt','unit_type':'cage','culture_system_id':'record_only_generic'}).status_code==200
    assert c.get(f'/api/units/{uid}/cycles').json()[0]['id']==cycle.json()['id']


def test_mentor_previous_week_comparison_is_explicitly_record_only(public_demo_client):
    from datetime import datetime, timedelta
    from zoneinfo import ZoneInfo
    c=public_demo_client;fid=new_farm(c)
    uid=c.post(f'/api/farms/{fid}/map/generate',json={'rows':1,'columns':1,'prefix':'B','unit_type':'tank','culture_system_id':'mudfree_tank'}).json()['unit_ids'][0]
    today=datetime.now(ZoneInfo('Asia/Ho_Chi_Minh')).date()
    cycle=c.post(f'/api/units/{uid}/cycles',json={'species_id':'monopterus_albus','start_date':str(today-timedelta(days=25)),'stocked_count':100})
    assert cycle.status_code==201,cycle.text
    cid=cycle.json()['id']
    for ago,amt in [(1,1.5),(2,2.0),(8,4.0)]:
        assert c.post(f'/api/cycles/{cid}/feeding-records',json={'recorded_on':str(today-timedelta(days=ago)),'feed_name':'feed','amount_kg':amt}).status_code==201
    question=c.post('/api/mentor/ask',json={'question':'Bể của tôi tuần này có thay đổi thức ăn không?','species_id':'monopterus_albus','cycle_id':cid})
    assert question.status_code==200,question.text
    payload=question.json()
    snapshot=payload['farm_snapshot']
    assert snapshot['feed']['recent_kg']==3.5
    assert snapshot['feed']['previous_7d_kg']==4.0
    assert snapshot['feed']['recent_recorded_days']==2
    assert 'không đủ để kết luận' in payload['answer']


def test_photo_exif_gps_south_west_direction():
    from app.farm_mapping_routes import _read_photo_gps
    class Exif:
        def get_ifd(self, _):
            return {1:b'S',2:((12,1),(30,1),(0,1)),3:b'W',4:((77,1),(15,1),(0,1))}
    class Photo:
        def getexif(self):
            return Exif()
    geo=_read_photo_gps(Photo())
    assert geo=={'latitude':-12.5,'longitude':-77.25,'source':'photo_exif'}
