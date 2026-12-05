"""Final module browser QA, execute on user's Mac after full React build.

Writes synthetic QA farm to the isolated local demo DB, never deletes it.
Cannot be counted PASS unless script was actually executed.
"""
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

URL=os.environ.get('AQUAVERSE_TEST_URL','http://127.0.0.1:8000').rstrip('/')
if URL not in {'http://127.0.0.1:8000','http://localhost:8000'}:
    raise SystemExit('Safety: local browser tests cannot target remote servers.')
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'docs'/'qa'/'final'
OUT.mkdir(parents=True,exist_ok=True)
results=[]
name='QA_FINAL_'+uuid4().hex[:8]

def check(label,fn):
    try:
        fn()
        results.append({'test':label,'status':'PASS'})
        print('PASS',label)
    except Exception as exc:
        results.append({'test':label,'status':'FAIL','error':str(exc)[:800]})
        print('FAIL',label,str(exc)[:160])

with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    page=browser.new_page(viewport={'width':1440,'height':900})
    js_errors=[]
    page.on('pageerror',lambda err:js_errors.append(str(err)))
    fixture={}
    def bootstrap():
        page.goto(URL,wait_until='domcontentloaded')
        expect(page.locator('.connection.connected')).to_be_visible(timeout=30000)
    check('React + backend session',bootstrap)
    if results[-1]['status']=='PASS':
        def create_fixture():
            nonlocal_dummy=None
            response=page.evaluate('''async (name) => {
              const sess=await fetch('/api/auth/me',{credentials:'include'});
              if(!sess.ok)throw Error('No session');
              const s=await sess.json();
              async function post(path,body){const r=await fetch(path,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json','X-AQUAVERSE-CSRF':s.csrf_token},body:JSON.stringify(body)});if(!r.ok)throw Error(path+': '+r.status+' '+(await r.text()));return await r.json();}
              const f=await post('/api/farms',{name,region:'SYNTHETIC QA ONLY'});
              const t=await post('/api/farms/'+f.id+'/tanks',{name:'QA bể lươn',area_m2:10});
              const c=await post('/api/tanks/'+t.id+'/cycles',{start_date:'2026-10-01',stocked_count:100,stocked_avg_weight_g:18});
              await post('/api/cycles/'+c.id+'/water-records',{recorded_on:new Date().toISOString().slice(0,10),ph:7.1,temperature_c:27.4,dissolved_oxygen_mg_l:5.4});
              return {farm:f.id,tank:t.id,cycle:c.id};
            }''',name)
            fixture.update(response)
            assert fixture['cycle']>0
        check('Create linked synthetic farm and measurement',create_fixture)
    if fixture:
        def choose():
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('#farm-selector')).to_be_visible(timeout=30000)
            page.locator('#farm-selector').select_option(str(fixture['farm']))
            expect(page.locator('#tank-selector option')).to_have_count(1,timeout=15000)
            expect(page.locator('#journal-cycle option')).to_have_count(1,timeout=15000)
        check('Reselect persisted records',choose)
        def water():
            page.get_by_role('button',name='AquaWater',exact=True).click()
            expect(page.locator('h2').first).to_contain_text('môi trường nước',timeout=15000)
            expect(page.locator('.aq-statline')).to_contain_text('1 lần ghi nhận',timeout=15000)
            expect(page.locator('.aq-tile-number').first).not_to_be_empty()
            page.screenshot(path=str(OUT/'water_desktop.png'),full_page=True)
        check('AquaWater loads real SQLite measurement',water)
        def sim():
            page.get_by_role('button',name='AquaSim',exact=True).click()
            expect(page.locator('.aq-tank')).to_be_visible(timeout=15000)
            slider=page.locator('input[type=range]')
            slider.fill('70')
            expect(page.locator('.aq-slider')).to_contain_text('70%',timeout=10000)
            page.screenshot(path=str(OUT/'sim_desktop.png'),full_page=True)
        check('AquaSim reacts to interactive control',sim)
        def insight():
            page.get_by_role('button',name='AquaInsight',exact=True).click()
            expect(page.get_by_text('NASA POWER',exact=False).first).to_be_visible(timeout=15000)
            expect(page.locator('input[type=date]')).to_have_count(2)
        check('AquaInsight honest historical form and source',insight)
        def mobile():
            page.set_viewport_size({'width':390,'height':844})
            expect(page.locator('.nav-link')).to_have_count(9)
            for item in page.locator('.nav-link').all():
                expect(item).to_be_in_viewport(ratio=.5)
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 2'), 'overflow 390px'
            page.screenshot(path=str(OUT/'mobile.png'),full_page=True)
        check('Mobile navigation all nine modules',mobile)
    check('No uncaught client errors',lambda: (_ for _ in ()).throw(AssertionError(js_errors)) if js_errors else None)
    browser.close()

report={'timestamp_utc':datetime.now(timezone.utc).isoformat(),
        'scope':'localhost only; React browser; synthetic fixture',
        'synthetic_farm':name,'tests':results,
        'passed':sum(r['status']=='PASS' for r in results),
        'failed':sum(r['status']=='FAIL' for r in results)}
(OUT/'results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(report['passed'],'PASS',report['failed'],'FAIL, results in',OUT)
raise SystemExit(1 if report['failed'] else 0)
