"""AQUAVERSE local browser acceptance smoke (macOS, Chromium/Playwright).

Run against an already started LOCAL DEMO server, not a public deployment.
Creates ONE clearly named synthetic QA farm in the demo database.
Environment: AQUAVERSE_TEST_URL defaults to http://127.0.0.1:8000.
"""
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from playwright.sync_api import sync_playwright, expect

URL = os.environ.get('AQUAVERSE_TEST_URL', 'http://127.0.0.1:8000').rstrip('/')
if URL not in ('http://127.0.0.1:8000', 'http://localhost:8000'):
    raise SystemExit('Safety: the browser acceptance script is limited to the local demo on port 8000.')
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs' / 'qa' / 'latest'
OUT.mkdir(parents=True, exist_ok=True)
FARM_NAME = f'QA_DEMO_{uuid4().hex[:8]}'
checks = []
page_errors = []

def check(name, fn):
    try:
        fn()
        checks.append({'check':name,'result':'PASS'})
        print(f'PASS  {name}')
    except Exception as exc:
        checks.append({'check':name,'result':'FAIL','detail':str(exc)[:1200]})
        print(f'FAIL  {name}: {str(exc)[:180]}')

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    desktop = browser.new_page(viewport={'width':1440,'height':900},device_scale_factor=1)
    desktop.on('pageerror', lambda err:page_errors.append(str(err)))

    def load_home():
        desktop.goto(URL+'/',wait_until='domcontentloaded',timeout=30000)
        expect(desktop.locator('h1').first).to_have_text('AquaFarm',timeout=25000)
        expect(desktop.locator('.connection.connected')).to_be_visible(timeout=20000)
    check('Page load and local guest authentication',load_home)
    if any(x['result']=='FAIL' for x in checks):
        raise SystemExit('AQUAVERSE page did not load; check backend and browser prerequisites.')
    desktop.screenshot(path=str(OUT/'desktop.png'),full_page=True)

    def create_farm():
        desktop.locator('#farm-name').fill(FARM_NAME)
        desktop.locator('#farm-region').fill('QA synthetic data')
        desktop.get_by_role('button',name='Tạo trang trại',exact=True).click()
        expect(desktop.get_by_role('status').filter(has_text=FARM_NAME)).to_be_visible(timeout=20000)
        expect(desktop.locator('#farm-selector')).to_contain_text(FARM_NAME)
    check('Create synthetic farm via React → FastAPI → SQLite',create_farm)

    def persistence():
        desktop.reload(wait_until='domcontentloaded')
        expect(desktop.locator('#farm-selector')).to_contain_text(FARM_NAME,timeout=20000)
    check('Farm persists after refresh',persistence)

    for title in ('AquaWater','AquaSim','AquaInsight','AquaDecision','AquaMentor','AquaConnect','Tổng quan','AquaFarm'):
        def visit(title=title):
            desktop.locator('.nav-link').filter(has_text=title).first.click()
            if title == 'Tổng quan':
                expect(desktop.locator('h1').first).to_contain_text('Tổng quan')
            else:
                expect(desktop.locator('h1').first).to_contain_text(title)
        check(f'Navigate to {title}',visit)
    check('No uncaught frontend JavaScript errors',lambda: (_ for _ in ()).throw(AssertionError(page_errors)) if page_errors else None)

    mobile = browser.new_page(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
    def mobile_home():
        mobile.goto(URL+'/',wait_until='domcontentloaded',timeout=30000)
        expect(mobile.locator('.nav-link')).to_have_count(9,timeout=20000)
        for item in mobile.locator('.nav-link').all():
            expect(item).to_be_in_viewport(ratio=0.5)
        assert mobile.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), 'Horizontal page overflow'
    check('Mobile navigation and horizontal overflow (390px)',mobile_home)
    mobile.screenshot(path=str(OUT/'mobile.png'),full_page=True)
    browser.close()

result = {
    'timestamp_utc':datetime.now(timezone.utc).isoformat(),
    'scope':'localhost demo; synthetic QA data; desktop Chromium and 390px mobile emulation',
    'checks':checks,
    'passed':sum(x['result']=='PASS' for x in checks),
    'failed':sum(x['result']=='FAIL' for x in checks),
    'synthetic_farm_created':FARM_NAME,
    'note':'Test farm remains in the local demo database and can be ignored; do not use real farmer data.'
}
(OUT/'results.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
print('\nRESULT',result['passed'],'passed /',result['failed'],'failed')
print('Report:',OUT/'results.json')
raise SystemExit(1 if result['failed'] else 0)
