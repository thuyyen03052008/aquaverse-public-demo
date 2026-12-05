"""New digital-farm mapping browser QA (run on local disposable demo SQLite only).

Creates a synthetic farm. Tests browser UI; does NOT validate Google Maps, GPS device
hardware, real photography/georeferencing or physical Safari.
"""
from __future__ import annotations
import json
import os
from pathlib import Path
from datetime import datetime, timezone
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

URL = os.environ.get('AQUAVERSE_TEST_URL','http://127.0.0.1:8000').rstrip('/')
if URL not in {'http://127.0.0.1:8000', 'http://localhost:8000'}:
    raise SystemExit('Safety: browser QA only accepts localhost:8000')
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'docs'/'qa'/'farm-mapping'
OUT.mkdir(parents=True,exist_ok=True)
FARM = '[GIẢ LẬP] QA_MAP_'+uuid4().hex[:7]
checks=[]
errors=[]

def check(label, fn):
    try:
        fn()
        checks.append({'label':label,'result':'PASS'})
        print('PASS',label,flush=True)
    except Exception as e:
        checks.append({'label':label,'result':'FAIL','error':str(e)[:800]})
        print('FAIL',label,str(e)[:250],flush=True)

with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    desktop=browser.new_page(viewport={'width':1440,'height':900})
    desktop.on('pageerror',lambda e: errors.append(str(e)))
    def create():
        desktop.goto(URL+'/farm',wait_until='domcontentloaded',timeout=30000)
        expect(desktop.locator('.av-farm-toolbar')).to_be_visible(timeout=30000)
        desktop.get_by_role('button',name='+ Tạo trang trại').click()
        dialog=desktop.get_by_role('dialog',name='Tạo trang trại')
        dialog.locator('input[name=name]').fill(FARM)
        dialog.locator('input[name=region]').fill('QA synthetic records')
        dialog.get_by_role('button',name='Lưu vào trang trại').click()
        expect(desktop.locator('.av-farm-toolbar select')).to_contain_text(FARM,timeout=12000)
        desktop.get_by_role('button',name='Thiết lập sơ đồ · Ảnh · GPS').click()
        expect(desktop.locator('.aq-farm-setup')).to_be_visible()
        desktop.screenshot(path=str(OUT/'01_setup.png'),full_page=True)
    check('Open farm setup from real workspace',create)

    def generate_and_drag():
        form=desktop.locator('.aq-grid-generator')
        form.locator('input[type=number]').nth(0).fill('2')
        form.locator('input[type=number]').nth(1).fill('3')
        form.locator('input:not([type=number])').fill('QA')
        desktop.get_by_role('button',name='+ Tạo 6 khu nuôi mới').click()
        expect(desktop.locator('.aq-editor-tile')).to_have_count(6,timeout=18000)
        tile=desktop.locator('.aq-editor-tile').first
        before=tile.evaluate('(e)=>Number.parseFloat(e.style.left)')
        bounds=tile.bounding_box()
        assert bounds
        desktop.mouse.move(bounds['x']+bounds['width']/2,bounds['y']+bounds['height']/2)
        desktop.mouse.down()
        desktop.mouse.move(bounds['x']+bounds['width']/2+40,bounds['y']+bounds['height']/2+10,steps=8)
        desktop.mouse.up()
        after=tile.evaluate('(e)=>Number.parseFloat(e.style.left)')
        assert after!=before, f'Drag did not change x (was {before}, now {after})'
        desktop.screenshot(path=str(OUT/'02_layout.png'),full_page=True)
    check('Generate six cages and drag a map unit',generate_and_drag)

    def search_spatial_stability():
        desktop.get_by_role('button',name='Đóng ×').click()
        search=desktop.get_by_role('searchbox',name='Tìm kiếm ao hoặc bể')
        first=desktop.get_by_role('button',name='Xem QA001')
        expect(first).to_be_visible(timeout=12000)
        before=first.evaluate('(el)=>[el.style.left,el.style.top]')
        search.fill('QA001')
        expect(first).to_be_visible()
        after=first.evaluate('(el)=>[el.style.left,el.style.top]')
        assert before==after, f'Farm unit moved while filtering: {before} -> {after}'
        search.fill('')
        desktop.get_by_role('button',name='Thiết lập sơ đồ · Ảnh · GPS').click()
    check('Farm unit retains geographic layout position when searched',search_spatial_stability)

    def location():
        desktop.get_by_role('button',name='3. Bản đồ & GPS').click()
        expect(desktop.locator('.aq-map-tiles')).to_be_visible()
        latitude=desktop.locator('.aq-grid-fields input[type=number]').first
        longitude=desktop.locator('.aq-grid-fields input[type=number]').nth(1)
        latitude.fill('10.456')
        longitude.fill('105.432')
        desktop.get_by_role('button',name='Dùng tọa độ đã nhập').click()
        desktop.get_by_role('button',name='Lưu vị trí trang trại').click()
        expect(desktop.locator('.aq-farm-setup')).to_contain_text('Vị trí đã lưu',timeout=15000)
        desktop.screenshot(path=str(OUT/'03_location.png'),full_page=True)
    check('Choose and persist manual coordinates',location)

    def uploaded_image():
        from PIL import Image
        image=OUT/'test_reference_photo.jpg'
        Image.new('RGB',(500,300),(95,147,154)).save(image,'JPEG')
        desktop.get_by_role('button',name='2. Ảnh nền tham chiếu').click()
        desktop.locator('.aq-upload-label input[type=file]').set_input_files(str(image))
        expect(desktop.locator('.aq-image-preview img')).to_be_visible(timeout=15000)
        desktop.screenshot(path=str(OUT/'04_image.png'),full_page=True)
    check('Upload and privately display farm reference image',uploaded_image)

    def reload():
        desktop.goto(URL+'/farm',wait_until='domcontentloaded')
        desktop.locator('.av-farm-toolbar select').select_option(label=FARM)
        desktop.get_by_role('button',name='Thiết lập sơ đồ · Ảnh · GPS').click()
        expect(desktop.locator('.aq-editor-tile')).to_have_count(6,timeout=15000)
        desktop.get_by_role('button',name='3. Bản đồ & GPS').click()
        expect(desktop.locator('.aq-farm-setup')).to_contain_text('10.456',timeout=15000)
        desktop.get_by_role('button',name='2. Ảnh nền tham chiếu').click()
        expect(desktop.locator('.aq-image-preview img')).to_be_visible()
    check('Farm map persists across reload',reload)

    mobile=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    mobile.on('pageerror',lambda e:errors.append(str(e)))
    def mobile_responsive():
        mobile.goto(URL+'/farm',wait_until='domcontentloaded')
        expect(mobile.locator('.av-farm-toolbar')).to_be_visible(timeout=25000)
        mobile.locator('.av-farm-toolbar select').select_option(label=FARM)
        mobile.get_by_role('button',name='Thiết lập sơ đồ · Ảnh · GPS').click()
        expect(mobile.locator('.aq-farm-setup')).to_be_visible()
        assert mobile.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 3'), 'Unexpected horizontal overflow'
        mobile.screenshot(path=str(OUT/'05_mobile.png'),full_page=True)
    check('Mobile 390px setup, no horizontal overflow',mobile_responsive)
    check('No JavaScript page exceptions',lambda: (_ for _ in ()).throw(AssertionError(errors)) if errors else None)
    browser.close()

report={'date_utc':datetime.now(timezone.utc).isoformat(),'target':'local AQUAVERSE only',
        'synthetic_farm':FARM,'checks':checks,
        'passed':sum(x['result']=='PASS' for x in checks),'failed':sum(x['result']=='FAIL' for x in checks),
        'warning':'Creates synthetic records in local DB; not run on live farm data. Device GPS and Mac Safari not covered.'}
(OUT/'results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
print('RESULT',report['passed'],'passed /',report['failed'],'failed',flush=True)
raise SystemExit(1 if report['failed'] else 0)
