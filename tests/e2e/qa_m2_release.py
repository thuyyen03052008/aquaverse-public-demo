"""Milestone 2 browser acceptance on an isolated loopback-only test database.

NEVER point this script at a real farmer DB. Intended for RUN_M2_ACCEPTANCE.command.
"""
import json
import os
from datetime import date, timedelta, datetime, timezone
from pathlib import Path
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

URL = os.getenv('AQUAVERSE_TEST_URL', '')
if URL not in ('http://127.0.0.1:8001', 'http://localhost:8001') or os.getenv('AQUAVERSE_BROWSER_QA') != '1':
    raise SystemExit('Use RUN_M2_ACCEPTANCE.command with isolated QA on loopback:8001')
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs' / 'qa' / 'm2'
OUT.mkdir(parents=True,exist_ok=True)
checks=[]
errors=[]
farm_name='[QA M2 - TEST DATA] '+uuid4().hex[:8]

def check(name, func):
    try:
        func()
        checks.append({'test':name,'result':'PASS'})
        print('PASS',name,flush=True)
    except Exception as ex:
        checks.append({'test':name,'result':'FAIL','detail':str(ex)[:800]})
        print('FAIL',name,str(ex)[:220],flush=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    page=browser.new_page(viewport={'width':1440,'height':900})
    page.on('pageerror',lambda error:errors.append(str(error)))
    refs={}

    def setup_layout():
        page.goto(URL+'/farm',wait_until='domcontentloaded')
        expect(page.locator('.av-farm-toolbar')).to_be_visible(timeout=30000)
        page.get_by_role('button',name='+ Tạo trang trại').click()
        dlg=page.get_by_role('dialog',name='Tạo trang trại')
        dlg.locator('input[name="name"]').fill(farm_name)
        dlg.get_by_role('button',name='Lưu vào trang trại').click()
        expect(page.locator('.av-farm-toolbar select')).to_contain_text(farm_name,timeout=15000)
        farm_options=page.locator('.av-farm-toolbar select option')
        farm_id=int(farm_options.filter(has_text=farm_name).get_attribute('value'))
        refs['farm_id']=farm_id
        page.get_by_role('button',name='Thiết lập sơ đồ · Ảnh · GPS').click()
        expect(page.locator('.aq-farm-setup')).to_be_visible()
        form=page.locator('.aq-grid-generator')
        form.locator('select').first.select_option('tank')
        form.locator('select').last.select_option('mudfree_tank')
        page.get_by_role('button',name='+ Tạo 20 khu nuôi mới').click()
        expect(page.locator('.aq-editor-tile')).to_have_count(20,timeout=20000)
        first=page.locator('.aq-editor-tile').first
        first.focus()
        first.press('ArrowRight')
        page.wait_for_timeout(700)
        row=page.request.get(URL+f'/api/farms/{farm_id}/map').json()
        assert len(row['units'])==20, row
        first_id=row['units'][0]['unit_id']
        refs['unit_id']=first_id
        expected_x=next(t['x'] for t in row['units'] if t['unit_id']==first_id)
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('.av-farm-toolbar')).to_be_visible(timeout=25000)
        page.get_by_role('button',name='Thiết lập sơ đồ · Ảnh · GPS').click()
        expect(page.locator('.aq-editor-tile')).to_have_count(20,timeout=20000)
        same=page.request.get(URL+f'/api/farms/{farm_id}/map').json()
        assert next(t['x'] for t in same['units'] if t['unit_id']==first_id)==expected_x
        page.screenshot(path=str(OUT/'01_farm_20_tanks.png'),full_page=True)
    check('Farm UI: create 20 eel tanks, edit location, persist after reload',setup_layout)

    def record_and_correct():
        page.get_by_role('button',name='Đóng thiết lập').click()
        page.locator('.av-pond').first.click()
        expect(page.locator('.av-farm-detail h2')).not_to_be_empty(timeout=10000)
        page.get_by_role('button',name='+ Bắt đầu vụ nuôi').click()
        dlg=page.get_by_role('dialog',name='Tạo vụ nuôi')
        dlg.locator('input[name="count"]').fill('1000')
        dlg.locator('input[name="weight"]').fill('20')
        dlg.get_by_role('button',name='Lưu vào trang trại').click()
        expect(page.locator('.av-quick-feed')).to_be_visible(timeout=16000)
        page.get_by_role('button',name='Mở nhật ký đầy đủ').click()
        expect(page.locator('.journal-section')).to_be_visible()
        page.locator('.journal-form input[name="feed_name"]').fill('Viên - test')
        page.locator('.journal-form input[name="amount_kg"]').fill('2.5')
        page.locator('.journal-form').get_by_role('button',name='Lưu nhật ký').click()
        expect(page.locator('.journal-history')).to_contain_text('2,5 kg',timeout=15000)
        page.locator('.journal-history').get_by_role('button',name='Sửa có lưu lịch sử').first.click()
        form=page.locator('.journal-correction form')
        form.locator('input[name="amount_kg"]').fill('1.5')
        form.locator('input[name="reason"]').fill('Kiểm tra cân và sửa số liệu')
        form.get_by_role('button',name='Lưu hiệu chỉnh').click()
        expect(page.locator('.journal-history')).to_contain_text('1,5 kg',timeout=15000)
        page.locator('.journal-history').get_by_role('button',name='Xem lịch sử sửa').first.click()
        history=page.get_by_label('Lịch sử hiệu chỉnh nhật ký')
        expect(history).to_contain_text('Kiểm tra cân và sửa số liệu',timeout=15000)
        history.get_by_text('Xem dữ liệu trước và sau').click()
        expect(history.locator('.journal-change-list')).to_contain_text('2.5')
        expect(history.locator('.journal-change-list')).to_contain_text('1.5')
        me=page.request.get(URL+'/api/auth/me').json()
        csrf=me['csrf_token']
        unit=refs['unit_id']
        cycles=page.request.get(URL+f'/api/units/{unit}/cycles').json()
        assert cycles, 'Cycle not linked to the first unit; check selected pond'
        cid=cycles[-1]['id'];refs['cycle_id']=cid
        headers={'X-AQUAVERSE-CSRF':csrf}
        # Synthetic backfill: 30 feeding days and a few other categories, isolated QA database only.
        start=date(2026,10,1)
        for i in range(30):
            d=str(start+timedelta(days=i))
            r=page.request.post(URL+f'/api/cycles/{cid}/feeding-records',headers=headers,data={'recorded_on':d,'feed_name':'[GIẢ LẬP] Thức ăn','amount_kg':2})
            assert r.status==201, r.text()
            if i%7==0:
                r=page.request.post(URL+f'/api/cycles/{cid}/water-records',headers=headers,data={'recorded_on':d,'ph':7,'temperature_c':28,'dissolved_oxygen_mg_l':5})
                assert r.status==201,r.text()
            if i in (0,14,29):
                r=page.request.post(URL+f'/api/cycles/{cid}/growth-samples',headers=headers,data={'recorded_on':d,'sample_count':20,'avg_weight_g':20+i/4})
                assert r.status==201,r.text()
        r=page.request.post(URL+f'/api/cycles/{cid}/expenses',headers=headers,data={'recorded_on':'2026-10-15','category':'feed','amount_vnd':500000})
        assert r.status==201,r.text()
        totals=page.request.get(URL+f'/api/cycles/{cid}/summary').json()
        assert totals['feeding_entries']==31, totals
        assert totals['feed_total_kg']==61.5, totals
        assert totals['growth_samples']==3 and totals['water_entries']==5
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('.av-farm-detail')).to_contain_text('61,5 kg',timeout=20000)
        page.screenshot(path=str(OUT/'02_journal_corrected.png'),full_page=True)
    check('AquaFarm: cycle, edit/history, 30-day synthetic journal, persistence',record_and_correct)

    def sim_compare():
        page.locator('.av-nav').get_by_role('button',name='Mô phỏng').click()
        expect(page.locator('.aqgame')).to_be_visible(timeout=20000)
        page.get_by_role('button',name='▶ Chạy vụ nuôi thử').click()
        expect(page.locator('.aqgame-readings strong').first).to_be_visible(timeout=20000)
        page.get_by_role('button',name='Ⅱ Tạm dừng').click()
        slider=page.get_by_role('slider',name='Ngày mô phỏng')
        slider.focus();slider.press('End')
        weight90=page.locator('.aqgame-readings strong').first.inner_text()
        page.locator('input[aria-label="Tên kịch bản"]').fill('QA 90 ngày')
        page.get_by_role('button',name='Lưu kịch bản').click()
        expect(page.locator('.aqgame-notice')).to_contain_text('Đã lưu kịch bản',timeout=15000)
        page.get_by_role('spinbutton',name='Thời gian mô phỏng').fill('120')
        expect(page.get_by_role('spinbutton',name='Mốc tham chiếu tăng trưởng')).to_have_value('90')
        page.get_by_role('button',name='▶ Chạy vụ nuôi thử').click()
        expect(page.locator('.aqgame-readings strong').first).to_be_visible(timeout=15000)
        if page.get_by_role('button',name='Ⅱ Tạm dừng').is_visible():
            page.get_by_role('button',name='Ⅱ Tạm dừng').click()
        slider=page.get_by_role('slider',name='Ngày mô phỏng');slider.focus();slider.press('End')
        weight120=page.locator('.aqgame-readings strong').first.inner_text()
        assert weight90!=weight120,(weight90,weight120)
        page.get_by_role('combobox',name='So sánh kịch bản').select_option(index=1)
        expect(page.get_by_label('Bảng so sánh kịch bản')).to_contain_text('Sinh khối',timeout=10000)
        expect(page.get_by_label('Bảng so sánh kịch bản')).to_contain_text('Thu–chi')
        page.screenshot(path=str(OUT/'03_sim_120_vs_90.png'),full_page=True)
    check('AquaSim: 90 vs 120 days progress, saved and compared scenarios',sim_compare)

    def mobile():
        phone=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
        phone.goto(URL+'/sim',wait_until='domcontentloaded')
        expect(phone.locator('.aqgame-world')).to_be_visible(timeout=25000)
        assert phone.evaluate('document.documentElement.scrollWidth <= window.innerWidth+2'),'Mobile horizontal overflow'
        phone.screenshot(path=str(OUT/'04_sim_mobile.png'),full_page=True)
        phone.close()
    check('AquaSim: mobile 390px, no horizontal overflow',mobile)
    check('No uncaught JavaScript exceptions',lambda: (_ for _ in ()).throw(AssertionError(errors)) if errors else None)
    browser.close()

result={'timestamp_utc':datetime.now(timezone.utc).isoformat(), 'scope':'isolated QA DB on loopback:8001 (Chromium only)',
        'farm_name':farm_name,'tests':checks,'passed':sum(r['result']=='PASS' for r in checks),
        'failed':sum(r['result']=='FAIL' for r in checks),
        'not_verified':['macOS native Safari','real farmer usability','species-calibrated growth models']}
(OUT/'results.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
print('MILESTONE 2 RESULT',result['passed'],'PASS /',result['failed'],'FAIL',flush=True)
raise SystemExit(1 if result['failed'] else 0)
