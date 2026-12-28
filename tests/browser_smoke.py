"""Optional browser smoke suite. Start a local production server first."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path=os.environ.get('BROWSER_EXECUTABLE') or None)
    base_url = os.environ.get('BASE_URL', 'http://localhost:4173/')
    page=browser.new_page(viewport={'width':1440,'height':1000},device_scale_factor=1)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base_url,wait_until='networkidle')
    page.get_by_role('heading',name='Tarangini Packaging Private Limited').wait_for()
    assert page.get_by_text('₹11.25 Cr',exact=True).count() >= 1
    page.get_by_role('button',name='Table',exact=True).click()
    assert page.get_by_text('FY 2020–21',exact=True).count() >= 1
    assert page.get_by_text('₹8,91,000',exact=True).count() >= 1
    page.get_by_role('button',name='Charts',exact=True).click()
    page.get_by_role('button',name='Leadership',exact=True).click()
    assert page.get_by_role('heading',name='Farah Khan joined',exact=True).count()==1
    page.get_by_role('button',name='All events',exact=True).click()
    page.get_by_role('button',name='S1081',exact=True).first.click()
    assert page.get_by_role('dialog').is_visible()
    assert page.get_by_text('Input row 7',exact=True).is_visible()
    assert page.get_by_text('Input row 8',exact=True).is_visible()
    page.get_by_role('button',name='Done',exact=True).click()
    page.get_by_role('button',name='Needs review',exact=True).click()
    assert page.get_by_role('heading',name='Repayment predates registration',exact=True).is_visible()
    page.get_by_role('button',name='View audit',exact=True).click()
    page.get_by_role('textbox',name='Search source records').fill('S1081')
    assert page.get_by_text('2 records',exact=False).is_visible()
    page.locator('input[type=file]').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':b'not json'})
    page.get_by_role('alert').wait_for()
    assert page.get_by_role('heading',name='Tarangini Packaging Private Limited').is_visible()
    page.locator('input[type=file]').set_input_files({'name':'empty.json','mimeType':'application/json','buffer':b'{"company":"Empty company","filings":[]}'})
    page.get_by_role('heading',name='Empty company').wait_for()
    assert page.get_by_text('No filings provided',exact=True).is_visible()
    page.get_by_role('button',name='Sample',exact=True).click()
    page.get_by_role('heading',name='Tarangini Packaging Private Limited').wait_for()
    assert not errors, errors
    mobile=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1)
    mobile.goto(base_url,wait_until='networkidle')
    mobile.get_by_role('heading',name='Tarangini Packaging Private Limited').wait_for()
    dims=mobile.evaluate('({width:document.documentElement.clientWidth, scrollWidth:document.documentElement.scrollWidth})')
    assert dims['scrollWidth']==dims['width'],dims
    mobile.locator('#financials').scroll_into_view_if_needed()
    print('PASS: desktop chart/table, timeline filter, source dialog, quality filter, audit search, invalid upload recovery, empty dataset, reset, 390px responsive width.')
    browser.close()
