"""V2.2 browser acceptance for descriptive analytics and financial stress (macOS).

Creates synthetic demo records in the local SQLite DB; does NOT clean them up.
This file is NOT an evidence of passing browser tests until RUN_BROWSER_QA.command is executed.
"""
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

URL = os.getenv('AQUAVERSE_TEST_URL', 'http://127.0.0.1:8000').rstrip('/')
if URL not in ('http://127.0.0.1:8000', 'http://localhost:8000'):
    raise SystemExit('Refusing to write synthetic QA records outside localhost port 8000')
OUT = Path(__file__).resolve().parents[2] / 'docs' / 'qa' / 'model_v22'
OUT.mkdir(parents=True, exist_ok=True)
NAME = 'QA_V22_' + uuid4().hex[:8]
checks = []
js_errors = []


def run_check(name, callback):
    try:
        callback()
        checks.append({'name': name, 'result': 'PASS'})
        print('PASS', name)
    except Exception as exc:
        checks.append({'name': name, 'result': 'FAIL', 'detail': str(exc)[:1000]})
        print('FAIL', name, str(exc)[:200])


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    page.on('pageerror', lambda e: js_errors.append(str(e)))
    page.goto(URL, wait_until='domcontentloaded', timeout=30000)
    expect(page.locator('h1').first).to_have_text('AquaFarm', timeout=25000)

    def create_cycle():
        page.locator('#farm-name').fill(NAME)
        page.get_by_role('button', name='Tạo trang trại', exact=True).click()
        expect(page.locator('#farm-selector')).to_contain_text(NAME, timeout=20000)
        page.get_by_text('Bể thí điểm lươn không bùn', exact=True).click()
        page.locator('#tank-name').fill('Bể lươn QA V22')
        page.locator('#tank-area').fill('12')
        page.get_by_role('button', name='Tạo bể thí điểm').click()
        expect(page.locator('#tank-selector')).to_contain_text('Bể lươn QA V22', timeout=20000)
        page.locator('#cycle-date').fill('2026-01-01')
        page.locator('#cycle-count').fill('100')
        page.locator('#cycle-weight').fill('10')
        page.get_by_role('button', name='Tạo hồ sơ', exact=True).click()
        expect(page.locator('#journal-cycle')).not_to_be_empty(timeout=20000)
        expect(page.get_by_role('heading', name='Dữ liệu vụ nuôi đã ghi nhận')).to_be_visible(timeout=20000)

    def write_feed():
        journal = page.locator('form.journal-form')
        journal.locator('[name=recorded_on]').fill('2026-01-03')
        journal.locator('[name=feed_name]').fill('Thức ăn thử')
        journal.locator('[name=amount_kg]').fill('1.2')
        journal.get_by_role('button', name='Lưu nhật ký').click()
        expect(page.locator('.observation-metrics').first).to_contain_text('1,2 kg', timeout=20000)

    def write_growth():
        page.get_by_role('tab', name='Tăng trưởng').click()
        journal = page.locator('form.journal-form')
        journal.locator('[name=recorded_on]').fill('2026-01-03')
        journal.locator('[name=sample_count]').fill('20')
        journal.locator('[name=avg_weight_g]').fill('15')
        journal.get_by_role('button', name='Lưu nhật ký').click()
        expect(page.locator('.observation-metrics')).to_contain_text('15 g/con', timeout=20000)
        journal.locator('[name=recorded_on]').fill('2026-01-10')
        journal.locator('[name=sample_count]').fill('20')
        journal.locator('[name=avg_weight_g]').fill('22')
        journal.get_by_role('button', name='Lưu nhật ký').click()
        expect(page.locator('.observation-metrics')).to_contain_text('1 g/con/ngày', timeout=20000)

    def compare_sensitivity():
        page.locator('.nav-link').filter(has_text='AquaDecision').first.click()
        expect(page.get_by_role('heading', name='Dữ liệu vụ nuôi đã ghi nhận')).to_be_visible(timeout=20000)
        page.get_by_role('button', name='Tính phương án và độ nhạy').click()
        expect(page.get_by_role('heading', name='Điều gì làm kết quả kinh tế biến động?')).to_be_visible(timeout=20000)
        expect(page.locator('.sensitivity-factor')).to_have_count(4)
        expect(page.locator('.sensitivity-panel')).to_contain_text('Giá bán')
        expect(page.locator('.sensitivity-panel')).to_contain_text('FCR giả định')

    run_check('Create eel production cycle through React and FastAPI', create_cycle)
    if checks[-1]['result'] == 'PASS':
        run_check('FarmJournal -> observed feed total', write_feed)
        run_check('Growth sample observations -> descriptive rate', write_growth)
        run_check('AquaDecision -> independent financial sensitivity', compare_sensitivity)
        run_check('No uncaught JavaScript exceptions', lambda: (_ for _ in ()).throw(AssertionError(js_errors)) if js_errors else None)
        page.screenshot(path=str(OUT / 'model_desktop.png'), full_page=True)
    browser.close()

report = {
    'utc': datetime.now(timezone.utc).isoformat(),
    'synthetic_farm': NAME,
    'passed': sum(x['result'] == 'PASS' for x in checks),
    'failed': sum(x['result'] == 'FAIL' for x in checks),
    'checks': checks,
    'limitation': 'Only synthetic local Chromium coverage. Does not validate biological prediction or Safari.',
}
(OUT / 'results.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
print('MODEL V2.2 QA:', report['passed'], 'passed,', report['failed'], 'failed')
raise SystemExit(bool(report['failed']))
