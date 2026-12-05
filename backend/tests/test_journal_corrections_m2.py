"""Corrections must be traceable and restricted to their own production cycle."""

def test_edit_feeding_and_reconcile_summary(public_demo_client):
    c=public_demo_client
    f=c.post('/api/farms',json={'name':'Trại M2','region':'Mekong'});assert f.status_code==201,f.text
    farm_id=f.json()['id']
    u=c.post(f'/api/farms/{farm_id}/tanks',json={'name':'A01','unit_type':'tank','culture_system_id':'mudfree_tank','area_m2':10});assert u.status_code==201,u.text
    unit_id=u.json()['id']
    cy=c.post(f'/api/units/{unit_id}/cycles',json={'species_id':'monopterus_albus','start_date':'2026-01-01','stocked_count':1000});assert cy.status_code==201,cy.text
    cid=cy.json()['id']
    one=c.post(f'/api/cycles/{cid}/feeding-records',json={'recorded_on':'2026-02-03','feed_name':'viên','amount_kg':2.5,'notes':None});assert one.status_code==201,one.text
    rid=one.json()['id']
    corrected=c.put(f'/api/cycles/{cid}/journal/feeding/{rid}',json={'reason':'Sửa số cân sau khi kiểm tra', 'data':{'recorded_on':'2026-02-03','feed_name':'viên','amount_kg':1.5,'notes':None}})
    assert corrected.status_code==200,corrected.text
    assert c.get(f'/api/cycles/{cid}/summary').json()['feed_total_kg']==1.5
    history=c.get(f'/api/cycles/{cid}/journal/feeding/{rid}/corrections');assert history.status_code==200
    assert history.json()[0]['before']['amount_kg']==2.5
    assert history.json()[0]['after']['amount_kg']==1.5
    assert c.put(f'/api/cycles/{cid}/journal/feeding/999999',json={'reason':'không thuộc vụ nuôi','data':{'recorded_on':'2026-02-03','feed_name':'viên','amount_kg':1,'notes':None}}).status_code==404
    assert c.put(f'/api/cycles/{cid}/journal/feeding/{rid}',json={'reason':'test sai','data':{'recorded_on':'2026-02-03','feed_name':'viên','amount_kg':-1,'notes':None}}).status_code==422
