#!/usr/bin/env python3
"""Cross-browser live integration smoke on an isolated, disposable loopback demo database.

Not a substitute for manual Safari review, farm-pilot acceptance or security audit.
"""
from __future__ import annotations

import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = os.environ.get('AQUAVERSE_QA_URL', 'http://127.0.0.1:8001')
BROWSER = os.environ.get('AQUAVERSE_QA_BROWSER', 'chromium')
OUT = Path(os.environ.get('AQUAVERSE_QA_OUT', '/tmp/aquaverse_connected_qa'))
OUT.mkdir(parents=True, exist_ok=True)

# Dataset is exclusively synthetic and is passed directly to a disposable QA backend.
TRIAL = {
    'species_id': 'monopterus_albus',
    'stocked_count': 1000,
    'duration_days': 30,
    'reference_duration_days': 90,
    'assumptions': {
        'starting_avg_weight_g': 15,
        'harvest_avg_weight_g': 220,
        'survival_percent': 86,
        'fcr_assumed': 1.45,
        'feed_price_vnd_per_kg': 38000,
        'seed_price_vnd_per_animal': 4500,
        'other_cost_vnd': 3200000,
        'quality_cost_vnd': 600000,
        'selling_price_vnd_per_kg': 145000,
    },
    'price_events': [{'day': 15, 'change_percent': 10}],
    'feed_actions': [{'day': 12, 'extra_feed_kg': 1.5}],
    'source_cycle_id': None,
}


def check(condition, label):
    if not condition:
        raise AssertionError(label)
    print('PASS:', label)


with sync_playwright() as pw:
    engine = getattr(pw, BROWSER)
    browser = engine.launch(headless=True)
    desktop = browser.new_context(viewport={'width': 1440, 'height': 900}, locale='vi-VN')
    page = desktop.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    response = page.goto(BASE, wait_until='domcontentloaded', timeout=30000)
    check(response is not None and response.status == 200, 'Live React app serves HTTP 200')
    check(page.get_by_role('navigation', name='Primary').get_by_role('button', name='Trang trại').count() == 1,
          'Approved Vietnamese navigation renders')
    page.get_by_role('button', name='EN', exact=True).first.click()
    check(page.get_by_role('navigation', name='Primary').get_by_role('button', name='My Farm').count() == 1,
          'English translation updates without reload')
    page.get_by_role('button', name='VI', exact=True).first.click()
    check(page.get_by_role('navigation', name='Primary').get_by_role('button', name='Trang trại').count() == 1,
          'Vietnamese translation restores')

    # Browser-origin demo session: real cookie+CSRF, not a test-only mocked token.
    signed_in = page.evaluate('''async () => {
      const r = await fetch('/api/auth/demo-session', {method:'POST', credentials:'include'});
      const body = await r.json(); return {code:r.status, csrf:body.csrf_token || null, detail:body.detail || null};
    }''')
    check(signed_in['code'] == 200 and bool(signed_in['csrf']),
          f"Cookie + CSRF demo login (HTTP {signed_in['code']}, detail {signed_in.get('detail')})")
    session = page.evaluate('''async () => {
      const r=await fetch('/api/auth/me',{credentials:'include'});
      return {code:r.status, body:await r.json()};
    }''')
    check(session['code'] == 200 and bool(session['body'].get('user')),
          'Authenticated session persists in browser cookies')

    # Real game engine via the same browser-authenticated session.
    played = page.evaluate('''async ({csrf, trial}) => {
      const r=await fetch('/api/simulation/game/timeline', {
        method:'POST', credentials:'include',
        headers:{'Content-Type':'application/json','X-AQUAVERSE-CSRF':csrf},
        body:JSON.stringify(trial)
      }); return {code:r.status, body:await r.json()};
    }''', {'csrf': signed_in['csrf'], 'trial': TRIAL})
    check(played['code'] == 200 and len(played['body'].get('days', [])) == 31,
          f"Authenticated Serious Game timeline returns 31 server days (HTTP {played['code']})")
    check(played['body']['feed_actions'][0]['extra_feed_kg'] == 1.5 and
          played['body']['events'][0]['day'] == 15,
          'Feed action and price event are applied through backend')

    page.reload(wait_until='domcontentloaded')
    page.get_by_role('navigation', name='Primary').get_by_role('button', name='Trang trại').click()
    page.wait_for_timeout(350)
    check('#/farm' in page.url, 'Connected AquaFarm route opens after reload')
    page.get_by_role('navigation', name='Primary').get_by_role('button', name='Nuôi thử').click()
    page.wait_for_timeout(450)
    check('#/simulation' in page.url, 'Connected AquaSim route opens')
    page.get_by_role('navigation', name='Primary').get_by_role('button', name='Trợ lý AI').click()
    page.wait_for_timeout(350)
    check('#/mentor' in page.url, 'Connected AquaMentor route opens')
    page.get_by_role('navigation', name='Primary').get_by_role('button', name='Hồ sơ').click()
    page.wait_for_timeout(350)
    check('#/passport' in page.url, 'Connected Passport route opens')
    check(not errors, f'No uncaught JavaScript exception in tested desktop routes: {errors}')
    page.screenshot(path=str(OUT / f'{BROWSER}_desktop.png'), full_page=False)

    mobile = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True,
                                 has_touch=True, locale='vi-VN')
    mobile_page = mobile.new_page()
    mobile_page.goto(BASE, wait_until='domcontentloaded', timeout=30000)
    check(mobile_page.get_by_role('navigation', name='Mobile navigation').count() == 1,
          'Dedicated mobile navigation appears')
    width = mobile_page.evaluate('document.documentElement.scrollWidth')
    check(width <= 394, f'No critical horizontal overflow on 390px mobile viewport (width {width})')
    mobile_page.screenshot(path=str(OUT / f'{BROWSER}_mobile.png'), full_page=False)
    browser.close()

print(f'PASS: {BROWSER} live connected UI smoke. Evidence: {OUT}')
