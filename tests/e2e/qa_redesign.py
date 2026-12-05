"""AQUAVERSE redesign: real desktop/mobile browser acceptance on isolated localhost only.

Creates a uniquely named synthetic farm in the local SQLite demo DB.
Do not run against a production service or a database containing actual farmer records.
"""
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

URL=os.environ.get('AQUAVERSE_TEST_URL','http://127.0.0.1:8000').rstrip('/')
if URL not in {'http://127.0.0.1:8000','http://localhost:8000', 'http://127.0.0.1:8001', 'http://localhost:8001'}:
    raise SystemExit('Safety: browser QA is restricted to localhost:8000/8001')
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'docs'/'qa'/'redesign'
OUT.mkdir(parents=True,exist_ok=True)
results=[]
errors=[]
farm_name='[GIẢ LẬP] QA_2D_'+uuid4().hex[:6]

def check(label,fn):
    try:
        fn()
        results.append({'test':label,'result':'PASS'})
        print('PASS',label,flush=True)
    except Exception as exc:
        results.append({'test':label,'result':'FAIL','detail':str(exc)[:1000]})
        print('FAIL',label,str(exc)[:200],flush=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    desktop=browser.new_page(viewport={'width':1440,'height':900},device_scale_factor=1)
    desktop.on('pageerror',lambda e:errors.append(str(e)))

    def landing():
        desktop.goto(URL+'/',wait_until='domcontentloaded',timeout=30000)
        expect(desktop.locator('.av-hero h1')).to_contain_text('thế giới',timeout=20000)
        expect(desktop.locator('.av-feature-card')).to_have_count(4)
        expect(desktop.locator('.av-hero-eel')).to_be_visible()
        desktop.screenshot(path=str(OUT/'01_landing_desktop.png'),full_page=True)
    check('Animated landing page and 4 features',landing)

    def farm():
        desktop.goto(URL+'/farm',wait_until='domcontentloaded',timeout=30000)
        expect(desktop.locator('.av-farm-toolbar')).to_be_visible(timeout=30000)
        desktop.locator('.av-farm-toolbar').get_by_role('button',name='+ Tạo trang trại').click()
        dialog=desktop.get_by_role('dialog',name='Tạo trang trại')
        dialog.locator('input[name=name]').fill(farm_name)
        dialog.locator('input[name=region]').fill('QA synthetic only')
        dialog.get_by_role('button',name='Lưu vào trang trại').click()
        expect(desktop.locator('.av-farm-toolbar select')).to_contain_text(farm_name,timeout=15000)
        desktop.locator('.av-farm-toolbar').get_by_role('button',name='+ Thêm ao / bể').click()
        dialog=desktop.get_by_role('dialog',name='Tạo ao bể')
        dialog.locator('input[name=name]').fill('Bể lươn QA')
        dialog.locator('input[name=area]').fill('12')
        dialog.get_by_role('button',name='Lưu vào trang trại').click()
        expect(desktop.locator('.av-pond')).to_have_count(1,timeout=15000)
        desktop.locator('.av-pond').click()
        expect(desktop.locator('.av-farm-detail h2')).to_contain_text('Bể lươn QA')
        desktop.screenshot(path=str(OUT/'02_farm_2d.png'),full_page=True)
    check('Create farm and clickable persistent pond',farm)

    def cycle_and_feed():
        desktop.get_by_role('button',name='+ Bắt đầu vụ nuôi').click()
        dialog=desktop.get_by_role('dialog',name='Tạo vụ nuôi')
        dialog.locator('input[name=count]').fill('250')
        dialog.locator('input[name=weight]').fill('20')
        dialog.get_by_role('button',name='Lưu vào trang trại').click()
        expect(desktop.locator('.av-quick-feed')).to_be_visible(timeout=15000)
        desktop.locator('input[aria-label="Lượng thức ăn kg"]').fill('2.5')
        desktop.locator('.av-quick-feed button').click()
        expect(desktop.locator('.av-alert.good').filter(has_text='Đã ghi thức ăn')).to_be_visible(timeout=15000)
        expect(desktop.locator('.av-detail-stats')).to_contain_text('2,5 kg',timeout=15000)
        desktop.screenshot(path=str(OUT/'03_pond_detail.png'),full_page=True)
    check('Create production cycle and save feeding journal',cycle_and_feed)

    def reload_safe():
        desktop.goto(URL+'/farm',wait_until='domcontentloaded')
        expect(desktop.locator('.av-farm-detail h2')).to_contain_text('Bể lươn QA',timeout=30000)
        expect(desktop.locator('.av-detail-stats')).to_contain_text('2,5 kg',timeout=15000)
    check('Farm and journal persist after page reload',reload_safe)

    def profile():
        desktop.locator('.av-nav').get_by_role('button',name='Hồ sơ').click()
        expect(desktop.locator('.av-passport-card')).to_be_visible(timeout=15000)
        expect(desktop.locator('.av-passport-details')).to_contain_text('250 con')
        expect(desktop.locator('.av-timeline-scroll')).to_contain_text('Cho ăn')
        download=desktop.evaluate("""async()=>{let r=await fetch('/api/cycles/'+document.querySelector('.av-profile-actions select').value+'/passport.pdf',{credentials:'include'});let b=await r.arrayBuffer();return {status:r.status,type:r.headers.get('content-type'),start:String.fromCharCode(...new Uint8Array(b.slice(0,5)))};}""")
        assert download['status']==200 and download['start']=='%PDF-' and 'pdf' in download['type'], download
        desktop.screenshot(path=str(OUT/'04_passport.png'),full_page=True)
    check('Aquatic stock passport and actual PDF export',profile)

    def sim():
        desktop.locator('.av-nav').get_by_role('button',name='Mô phỏng').click()
        expect(desktop.locator('.av-aquatic-scene')).to_be_visible(timeout=15000)
        expect(desktop.locator('.aqgame-species button')).to_have_count(3)
        desktop.get_by_role('button',name='▶ Chạy vụ nuôi thử').click()
        expect(desktop.locator('.aqgame-readings')).to_be_visible(timeout=15000)
        desktop.get_by_role('button',name='Ⅱ Tạm dừng').click()
        slider=desktop.get_by_role('slider',name='Ngày mô phỏng')
        slider.focus()
        slider.press('Home')
        for _ in range(30): slider.press('ArrowRight')
        expect(desktop.locator('.aqgame-readings')).to_contain_text('kg',timeout=15000)
        desktop.get_by_role('button',name='Giả lập giá thức ăn tăng 15% từ ngày kế tiếp').click()
        expect(desktop.locator('.aqgame-event-log')).to_contain_text('ngày 31',timeout=15000)
        desktop.get_by_role('button',name='+ Cho ăn bổ sung 2 kg trong ngày kế tiếp (mô phỏng)').click()
        expect(desktop.locator('.aqgame-event-log').first).to_contain_text('+2 kg',timeout=15000)
        slider.press('End')
        desktop.locator('input[aria-label="Tên kịch bản"]').fill('QA mô phỏng 90 ngày')
        desktop.get_by_role('button',name='Lưu kịch bản').click()
        expect(desktop.locator('.aqgame-notice')).to_contain_text('Đã lưu kịch bản',timeout=15000)
        desktop.screenshot(path=str(OUT/'05_simulator.png'),full_page=True)
    check('Animated simulation with API calculation',sim)

    def chat():
        desktop.locator('.av-nav').get_by_role('button',name='AI Mentor').click()
        expect(desktop.locator('.av-mentor-welcome')).to_be_visible(timeout=15000)
        desktop.locator('#mentor-input').fill('Thức ăn nào đã được nghiên cứu cho lươn giai đoạn ương?')
        desktop.get_by_role('button',name='Gửi câu hỏi →').click()
        expect(desktop.locator('.mentor-bubble.assistant')).to_be_visible(timeout=30000)
        desktop.screenshot(path=str(OUT/'06_mentor.png'),full_page=True)
    check('AquaMentor evidence response',chat)

    mobile=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
    mobile.on('pageerror',lambda e:errors.append(str(e)))
    def mobile_test():
        mobile.goto(URL+'/',wait_until='domcontentloaded')
        expect(mobile.locator('.av-mobile-nav button')).to_have_count(5)
        expect(mobile.locator('.av-hero h1')).to_be_visible()
        assert mobile.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 2'),'Horizontal overflow at 390px'
        mobile.screenshot(path=str(OUT/'07_landing_mobile.png'),full_page=True)
        mobile.goto(URL+'/farm',wait_until='domcontentloaded')
        expect(mobile.locator('.av-farm-scene')).to_be_visible(timeout=30000)
        assert mobile.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 2'),'Farm horizontal overflow at 390px'
        mobile.screenshot(path=str(OUT/'08_farm_mobile.png'),full_page=True)
    check('Mobile navigation, responsive farm and no horizontal overflow',mobile_test)
    check('No uncaught JavaScript exceptions',lambda: (_ for _ in ()).throw(AssertionError(errors)) if errors else None)
    browser.close()

report={'timestamp_utc':datetime.now(timezone.utc).isoformat(),
        'scope':'LOCAL 127.0.0.1:8000 only, synthetic farm, Chromium desktop and mobile emulation',
        'synthetic_farm_created':farm_name,
        'checks':results,'passed':sum(r['result']=='PASS' for r in results),
        'failed':sum(r['result']=='FAIL' for r in results),
        'caveat':'Not evidence of physical macOS/Safari verification; synthetic QA farm persists in demo database.'}
(OUT/'results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print('RESULT',report['passed'],'PASS /',report['failed'],'FAIL, saved to',OUT)
raise SystemExit(1 if report['failed'] else 0)
