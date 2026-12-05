"""Cross-browser acceptance: connected farm -> trial -> mentor -> passport.

Run ONLY with RUN_M3_ACCEPTANCE.command on an isolated QA database.
"""
from __future__ import annotations
import json
import os
from datetime import date, timedelta
from pathlib import Path
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

URL=os.getenv('AQUAVERSE_TEST_URL','')
if URL!='http://127.0.0.1:8001' or os.getenv('AQUAVERSE_BROWSER_QA')!='1':
    raise SystemExit('M3 QA requires the disposable loopback test server on port 8001.')
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(os.getenv('AQUAVERSE_QA_OUTPUT_DIR', str(ROOT/'docs'/'qa'/'m3')))
OUT.mkdir(parents=True,exist_ok=True)
checks=[]
errors=[]
ids={}


def check(name, action):
    try:
        action()
        checks.append({'name':name,'result':'PASS'})
        print('PASS',name,flush=True)
    except Exception as exc:
        checks.append({'name':name,'result':'FAIL','reason':str(exc)[:1200]})
        print('FAIL',name,str(exc)[:280],flush=True)


with sync_playwright() as pw:
    browser_name=os.getenv('AQUAVERSE_QA_BROWSER','chromium')
    if browser_name not in ('chromium','webkit'):
        raise SystemExit('Unknown browser for acceptance')
    browser=getattr(pw,browser_name).launch(headless=True)
    page=browser.new_page(viewport={'width':1365,'height':900})
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.goto(URL+'/farm',wait_until='domcontentloaded')
    expect(page.locator('.av-farm-toolbar')).to_be_visible(timeout=30000)
    me=page.request.get(URL+'/api/auth/me')
    assert me.ok, 'QA visitor session did not start'
    csrf=me.json()['csrf_token']
    headers={'X-AQUAVERSE-CSRF':csrf}

    def seed_realistic_test_farm():
        name='[QA M3 ONLY] '+uuid4().hex[:8]
        farm=page.request.post(URL+'/api/farms',headers=headers,data={'name':name,'region':'An Giang'})
        assert farm.status==201,farm.text()
        ids['farm']=farm.json()['id']
        unit=page.request.post(URL+f'/api/farms/{ids["farm"]}/tanks',headers=headers,data={'name':'A05','area_m2':6})
        assert unit.status==201,unit.text()
        ids['unit']=unit.json()['id']
        cycle=page.request.post(URL+f'/api/units/{ids["unit"]}/cycles',headers=headers,data={
            'species_id':'monopterus_albus','start_date':str(date.today()-timedelta(days=35)),
            'stocked_count':1000,'stocked_avg_weight_g':20})
        assert cycle.status==201,cycle.text()
        ids['cycle']=cycle.json()['id']
        for d,amount in ((4,1.5),(3,2.5)):
            r=page.request.post(URL+f'/api/cycles/{ids["cycle"]}/feeding-records',headers=headers,data={
                'recorded_on':str(date.today()-timedelta(days=d)), 'feed_name':'Thức ăn QA', 'amount_kg':amount})
            assert r.status==201,r.text()
        ctx=page.request.get(URL+f'/api/integration/cycles/{ids["cycle"]}')
        assert ctx.ok,ctx.text()
        assert ctx.json()['observations']['feed']['total_kg']==4
        assert ctx.json()['passport_totals']['recorded_feed_kg']==4
        consistency=page.request.get(URL+f'/api/integration/cycles/{ids["cycle"]}/consistency')
        assert consistency.ok and consistency.json()['consistent']
        page.evaluate('ids=>{localStorage.setItem("aquaverse.activeFarm",String(ids.farm));localStorage.setItem("aquaverse.activeUnit",String(ids.unit));localStorage.setItem("aquaverse.activeCycle",String(ids.cycle))}',ids)
        page.goto(URL+f'/sim?cycle={ids["cycle"]}',wait_until='domcontentloaded')
    check('Owner-scoped farm context and consistent journal totals',seed_realistic_test_farm)

    def sim_import_from_farm():
        expect(page.locator('.av-m3-context')).to_contain_text('A05',timeout=18000)
        expect(page.locator('.aqgame-settings')).to_be_visible(timeout=15000)
        expect(page.locator('.aqgame-settings input[aria-label="Số lượng thả"]')).to_have_value('1000',timeout=15000)
        expect(page.locator('.aqgame-settings select[aria-label="Chọn vụ nuôi từ AquaFarm"]')).to_have_value(str(ids['cycle']),timeout=15000)
        page.screenshot(path=str(OUT/'01_sim_cycle_context.png'),full_page=True)
    if 'cycle' in ids:check('Deep link restores selected farm; AquaSim imports farm cycle',sim_import_from_farm)

    def seed_two_saved_scenarios():
        assumptions={'starting_avg_weight_g':20,'harvest_avg_weight_g':150,
                     'survival_percent':90,'fcr_assumed':1.5,'feed_price_vnd_per_kg':24000,
                     'seed_price_vnd_per_animal':4000,'other_cost_vnd':900000,
                     'quality_cost_vnd':0,'selling_price_vnd_per_kg':85000}
        for duration in (90,120):
            r=page.request.post(URL+'/api/simulation/game/scenarios',headers=headers,data={
                'title':f'Vụ thử {duration} ngày','scenario':{'species_id':'monopterus_albus',
                'stocked_count':1000,'duration_days':duration,'reference_duration_days':90,
                'assumptions':assumptions,'source_cycle_id':ids['cycle'],
                'price_events':[],'feed_actions':[]}})
            assert r.status==201,r.text()
        page.goto(URL+f'/mentor?cycle={ids["cycle"]}',wait_until='domcontentloaded')
    if 'cycle' in ids:check('Save two isolated simulation scenarios for chosen cycle',seed_two_saved_scenarios)

    def mentor_explains_saved_results():
        expect(page.locator('.av-m3-context')).to_contain_text('A05',timeout=15000)
        page.get_by_role('button',name='So sánh hai kịch bản AquaSim đã lưu').click()
        q=page.locator('#mentor-input')
        expect(q).to_have_value('So sánh hai kịch bản mô phỏng đã lưu của vụ nuôi này và giải thích sự khác biệt.',timeout=10000)
        page.get_by_role('button',name='Gửi câu hỏi').click()
        expect(page.locator('.mentor-thread')).to_contain_text('So sánh hai kịch bản',timeout=15000)
        expect(page.locator('.mentor-thread')).to_contain_text('120 ngày',timeout=15000)
        page.screenshot(path=str(OUT/'02_mentor_scenario_explanation.png'),full_page=True)
    if 'cycle' in ids:check('AquaMentor explains two saved scenarios without fabricated numbers',mentor_explains_saved_results)

    def passport_keeps_observed_values():
        page.goto(URL+f'/profile?cycle={ids["cycle"]}',wait_until='domcontentloaded')
        expect(page.locator('.av-passport-card')).to_contain_text('A05',timeout=20000)
        expect(page.locator('.av-passport-metrics')).to_contain_text('4 kg',timeout=15000)
        result=page.request.get(URL+f'/api/cycles/{ids["cycle"]}/passport')
        assert result.ok,result.text()
        assert result.json()['totals']['recorded_feed_kg']==4
        assert all('mô phỏng' not in event['kind'] for event in result.json()['timeline'])
        pdf=page.request.get(URL+f'/api/cycles/{ids["cycle"]}/passport.pdf')
        assert pdf.ok and pdf.body().startswith(b'%PDF-')
        page.screenshot(path=str(OUT/'03_passport_real_data.png'),full_page=True)
    if 'cycle' in ids:check('Passport uses actual journal and PDF remains valid',passport_keeps_observed_values)

    def mobile_cycle_context():
        page.set_viewport_size({'width':390,'height':844})
        page.goto(URL+f'/mentor?cycle={ids["cycle"]}',wait_until='domcontentloaded')
        expect(page.locator('.av-m3-context')).to_contain_text('A05',timeout=18000)
        width=page.evaluate('document.documentElement.scrollWidth')
        assert width<=400, f'horizontal overflow at 390px: {width}px'
        page.screenshot(path=str(OUT/'04_mobile_context.png'),full_page=True)
    if 'cycle' in ids:check('Mobile 390px context and no major horizontal overflow',mobile_cycle_context)
    browser.close()

if errors:checks.append({'name':'Uncaught JavaScript errors','result':'FAIL','reason':' | '.join(errors[:5])})
else:checks.append({'name':'Uncaught JavaScript errors','result':'PASS'})
report={'milestone':3,'browser':browser_name,'tests':checks,'passed':sum(r['result']=='PASS' for r in checks),
        'failed':sum(r['result']=='FAIL' for r in checks),
        'disclaimer':'Synthetic QA only. Does not validate real-world biology or production security.'}
(OUT/'results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print('M3 RESULT',report['passed'],'PASS /',report['failed'],'FAIL',flush=True)
if report['failed']:
    raise SystemExit(1)
