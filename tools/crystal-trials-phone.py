"""Controller routes through the lightweight phone entry, with touch-sized views."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
stations=[int(x) for x in os.environ.get('CRYSTAL_PHONE_TRIALS','1,3,5,10,12').split(',')]
url=os.environ.get('CRYSTAL_PHONE_URL','http://127.0.0.1:5173/challenge-playtest.html?touch')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':844,'height':390},is_mobile=True,has_touch=True,device_scale_factor=1,service_workers='block')
 page.route_web_socket('**',lambda s:s.send('{"type":"connected"}'))
 page.set_default_timeout(900000)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 page.goto(url,wait_until='networkidle')
 for station in stations:
  out=Path(os.environ.get('CRYSTAL_PHONE_OUT','/workspace/crystal-trials')) / f'{station:02}';out.mkdir(parents=True,exist_ok=True)
  report={'station':station,'url':url,'errors':errors,'passed':False}
  try:
   page.locator('#challenge-tab').tap()
   choices=page.locator('#challenge-options button')
   names=choices.all_text_contents()
   trial=int(names[station-1].split(' / ')[0]);report['trial']=names[station-1]
   choices.nth(station-1).tap();page.locator('#challenge-play').tap()
   page.wait_for_function('i=>window.__game?.getCurrentLevel().id===`phone-challenge-${i}` && !window.__game.paused',arg=station-1)
   start=page.evaluate('window.__game.frameStats.totalFixedSteps');page.wait_for_function('n=>window.__game.frameStats.totalFixedSteps>n+12',arg=start)
   page.screenshot(path=str(out/'phone-approach-landscape.png'))
   page.evaluate('''async id => (await import('./tools/crystal-trials-browser-runtime.mjs')).installCrystalTrialPilot(id)''',trial)
   page.wait_for_function('window.crystalTrialReport.done')
   report['pilot']=page.evaluate('window.crystalTrialReport')
   assert not report['pilot']['failure'],report['pilot']
   assert report['pilot']['deaths']==report['pilot'].get('expectedDeaths',0)
   page.wait_for_function('window.__game.paused && !document.getElementById("challenge-menu").hidden')
   assert page.locator('#challenge-resume').is_hidden(), 'A finished run offered Resume'
   next_number=names[min(station,len(names)-1)].split(' / ')[0]
   assert page.locator('#challenge-play').inner_text()==f'Play {next_number}'
   if station<len(names): assert page.locator('#challenge-retry').inner_text()==f'Replay {trial}'
   else: assert page.locator('#challenge-retry').is_hidden()
   page.screenshot(path=str(out/'phone-returned-landscape.png'))
   page.set_viewport_size({'width':390,'height':844})
   start=page.evaluate('window.__game.frameStats.frame');page.wait_for_function('n=>window.__game.frameStats.frame>n+6',arg=start)
   page.screenshot(path=str(out/'phone-returned-portrait.png'))
   assert not errors,errors
   report['passed']=True
  except Exception as e:
   report['failure']=str(e)
   try:report['pilotAtFailure']=page.evaluate('window.crystalTrialReport')
   except Exception:pass
  (out/'browser-phone.json').write_text(json.dumps(report,indent=2)+'\n')
  print(json.dumps({'station':station,'passed':report['passed'],'failure':report.get('failure')}),flush=True)
  assert report['passed'],report.get('failure')
  page.set_viewport_size({'width':844,'height':390})
  if not page.evaluate('window.__game.paused'): page.locator('.tc-pause').tap()
  page.wait_for_function('window.__game.paused')
 browser.close()
