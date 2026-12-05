"""V2.3 browser QA. Run ONLY against the user's local isolated demo.

Creates one clearly labeled synthetic farm with six synthetic samples, keeps it for review.
Do not claim PASS until executed on a running React build + FastAPI + Chromium.
"""
from datetime import datetime, timezone
import json
import os
from pathlib import Path
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs' / 'qa' / 'model_v23'
OUT.mkdir(parents=True, exist_ok=True)
URL = os.environ.get('AQUAVERSE_TEST_URL', 'http://127.0.0.1:8000').rstrip('/')
if URL not in ('http://127.0.0.1:8000', 'http://localhost:8000'):
    raise SystemExit('Only private localhost:8000 is permitted for this test')
NAME = f'QA_V23_GROWTH_{uuid4().hex[:8]}'
checks: list[dict] = []
errors: list[str] = []


def check(name, fn):
    try:
        fn()
        checks.append({'name': name, 'status': 'PASS'})
        print('PASS', name)
    except Exception as err:
        checks.append({'name': name, 'status': 'FAIL', 'detail': str(err)[:1000]})
        print('FAIL', name, str(err)[:180])


with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True)
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    page.on('pageerror', lambda error: errors.append(str(error)))
    fixture = None

    def home():
        page.goto(URL, wait_until='domcontentloaded', timeout=30000)
        expect(page.locator('h1').first).to_contain_text('AquaFarm', timeout=30000)
        expect(page.locator('.connection.connected')).to_be_visible(timeout=30000)
    check('React + FastAPI home and demo auth', home)

    if checks[-1]['status'] == 'PASS':
        def create_fixture():
            result = page.evaluate('''async (farmName) => {
              const meResponse = await fetch('/api/auth/me', {credentials:'include'});
              if(!meResponse.ok) throw new Error('Could not open guest session');
              const me = await meResponse.json();
              async function post(path, body) {
                const response = await fetch(path, {method:'POST', credentials:'include',
                   headers: {'Content-Type':'application/json','X-AQUAVERSE-CSRF':me.csrf_token},
                   body:JSON.stringify(body)});
                if (!response.ok) throw new Error(path + ': ' + response.status + ' ' + (await response.text()));
                return response.json();
              }
              const farm = await post('/api/farms', {name:farmName,region:'Synthetic QA only'});
              const tank = await post('/api/farms/'+farm.id+'/tanks', {name:'QA V23 tank',area_m2:12});
              const cycle = await post('/api/tanks/'+tank.id+'/cycles',
                {species_id:'monopterus_albus',start_date:'2026-01-01',stocked_count:100,stocked_avg_weight_g:15});
              const days=[];
              const utcDay = Date.UTC(new Date().getUTCFullYear(),new Date().getUTCMonth(),new Date().getUTCDate());
              for(let i=0;i<6;i++) {
                const day = new Date(utcDay + (i*7-35)*86400000).toISOString().slice(0,10);
                days.push(day);
                await post('/api/cycles/'+cycle.id+'/growth-samples',
                  {recorded_on:day,sample_count:15,avg_weight_g:20+i*7,notes:'SYNTHETIC QA - not biological evidence'});
              }
              return {farmId:farm.id,tankId:tank.id,cycleId:cycle.id,days};
            }''', NAME)
            if not result or len(result['days']) != 6:
                raise AssertionError('Incomplete synthetic fixture')
            return result

        try:
            fixture = create_fixture()
            checks.append({'name': 'Create isolated six-sample API fixture', 'status': 'PASS'})
            print('PASS Create isolated six-sample API fixture')
        except Exception as err:
            checks.append({'name': 'Create isolated six-sample API fixture', 'status': 'FAIL', 'detail': str(err)[:1000]})
            print('FAIL create fixture', err)

    if fixture:
        def view_model():
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('#farm-selector')).to_be_visible(timeout=30000)
            page.locator('#farm-selector').select_option(str(fixture['farmId']))
            expect(page.locator('#tank-selector option')).to_have_count(1, timeout=30000)
            expect(page.locator('#journal-cycle option')).to_have_count(1, timeout=30000)
            growth = page.locator('.growth-panel')
            expect(growth).to_be_visible(timeout=30000)
            expect(growth).to_contain_text('Xu hướng tăng trưởng từ cân mẫu')
            expect(growth).to_contain_text('Ngoại suy có điều kiện:')
            expect(growth).to_contain_text('62 g/con')
            expect(growth.locator('svg')).to_be_visible()
        check('Farm → cycle → V2.3 model React rendering', view_model)

        if checks[-1]['status'] == 'PASS':
            def horizon_suppression():
                panel = page.locator('.growth-panel')
                panel.locator('select').select_option('14')
                expect(panel).to_contain_text('Chưa hiển thị giá trị tương lai.', timeout=15000)
                expect(panel).to_contain_text('Khoảng ngoại suy dài hơn')
                panel.locator('select').select_option('7')
                expect(panel).to_contain_text('Ngoại suy có điều kiện:', timeout=15000)
            check('14-day horizon properly suppressed then 7-day restored', horizon_suppression)

            def backtest_details():
                page.locator('.growth-details').first.locator('summary').click()
                expect(page.locator('.growth-table-scroll tbody tr')).to_have_count(3, timeout=15000)
                expect(page.locator('.growth-panel')).to_contain_text('3 lần hồi kiểm')
            check('Rolling backtest table and metrics', backtest_details)
            page.screenshot(path=str(OUT / 'desktop.png'), full_page=True)

        def mobile_view():
            page.set_viewport_size({'width':390,'height':844})
            panel = page.locator('.growth-panel')
            expect(panel).to_be_visible(timeout=15000)
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth+1'), 'Horizontal overflow at 390px'
            page.screenshot(path=str(OUT / 'mobile.png'), full_page=True)
        check('Mobile 390px layout', mobile_view)

        check('No uncaught JS errors', lambda: (_ for _ in ()).throw(AssertionError(errors)) if errors else None)
    browser.close()

report = {
    'timestamp_utc': datetime.now(timezone.utc).isoformat(),
    'scope': 'localhost only, synthetic dates/weights, Chromium; no biological validation',
    'created_farm': NAME, 'fixture': fixture,
    'passed': sum(c['status']=='PASS' for c in checks),
    'failed': sum(c['status']=='FAIL' for c in checks),
    'checks': checks,
}
(OUT / 'results.json').write_text(json.dumps(report, ensure_ascii=False, indent=2),encoding='utf-8')
print('V2.3 GROWTH BROWSER QA:', report['passed'],'PASS,',report['failed'],'FAIL')
raise SystemExit(bool(report['failed']))
