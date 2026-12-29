import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844})
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.goto(os.getenv('URL','http://localhost:5173'))
 p.wait_for_selector('#field circle',timeout=4000)
 p.click('#play')
 p.mouse.move(160,400)
 p.mouse.down()
 p.mouse.move(160,320)
 p.mouse.up()
 p.wait_for_selector('g[transform="rotate(-90)"]',timeout=2000)
 p.keyboard.press('Space')
 assert p.inner_text('#hint')=='Paused'
 p.keyboard.press('r')
 p.click('#settings')
 p.select_option('#Mode','Maze')
 p.select_option('[id="Phone preview"]','Off')
 p.click('#apply')
 p.reload()
 p.wait_for_selector('#play svg')
 assert not p.is_visible('#arena')
 p.click('#settings')
 assert p.input_value('#Mode')=='Maze'
 assert not errors,errors
 print('Simulation passed')
 p.select_option('[id="Phone preview"]','On')
 p.select_option('#Mode','Classic')
 p.click('#apply')
 p.evaluate("Object.defineProperty(navigator,'bluetooth',{value:undefined,configurable:true})")
 p.click('#connect')
 assert 'HTTPS' in p.inner_text('#hint')
 p.evaluate("""() => {
 window.sent=[]
 const device=new EventTarget()
 const channel={properties:{writeWithoutResponse:true},writeValueWithoutResponse:async data=>sent.push([...data])}
 device.name="Wall@3"
 device.gatt={connect:async()=>{},disconnect:()=>{},getPrimaryService:async()=>({getCharacteristic:async()=>channel})}
 window.wall=device
 Object.defineProperty(navigator,'bluetooth',{value:{requestDevice:async()=>device}})
 }""")
 p.click('#connect')
 assert p.evaluate('sent.length')==0
 p.click('#play')
 p.wait_for_function('sent.length>0')
 p.click('#connect')
 p.wait_for_function("document.querySelector('#connect').textContent==='Connect'")
 assert p.evaluate('sent.at(-1)')==[1,1,171,2,84,3]
 p.click('#connect')
 p.click('#play')
 p.evaluate("wall.dispatchEvent(new Event('gattserverdisconnected'))")
 assert 'lost' in p.inner_text('#hint')
 p.evaluate("void (navigator.bluetooth.requestDevice=async()=>{throw Error('offline')})")
 p.click('#connect')
 assert 'Check Bluetooth' in p.inner_text('#hint')
 print('Mock Bluetooth passed')
 if os.getenv('URL'):
  p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
  p.context.set_offline(True)
  p.reload()
  p.wait_for_selector('#field circle',timeout=4000)
  print('Offline passed')
 for w,h in [(320,568),(412,915),(1280,800)]:
  p.set_viewport_size({'width':w,'height':h})
  assert p.evaluate('document.documentElement.scrollHeight<=innerHeight')
 assert not errors,errors
