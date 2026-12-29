from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 base='http://localhost:3048'
 def login(name,path):
  t=b.new_page(viewport={'width':390,'height':850})
  t.set_default_timeout(25000)
  t.on('pageerror',lambda e:print(e))
  t.goto(base+path,wait_until='networkidle')
  print(t.url,t.locator('h1').inner_text())
  t.locator('#email').fill(name+'@example.test')
  t.locator('#password').fill('Example123!')
  t.locator('form button').click()
  t.wait_for_url('**/admin' if name=='staff' else '**/dashboard')
  return t
 import uuid
 c=login('d'+uuid.uuid4().hex[:7],'/login')
 c.set_viewport_size({'width':1440,'height':960})
 c.goto(base+'/studio?account=1',wait_until='networkidle')
 c.screenshot(path='/tmp/studioV2.png')
 def post(path,data):return c.request.post(base+'/api/'+path,data=data)
 def state():return c.request.get(base+'/api/studio').json()
 assert state()['credits']['total']==5,state()
 key=str(uuid.uuid4())
 for i in range(2):
  r=post('designer',{'id':key,'prompt':'a plate'})
  assert r.status==200,r.text()
 assert post('designer',{'id':str(uuid.uuid4()),'prompt':'fail'}).status==502
 assert state()['credits']['total']==4
 print('Claude replay, refund passed')
 c.get_by_label('Design request').fill('Design a plate')
 c.get_by_text('Ask Claude',exact=False).click()
 c.get_by_text('Apply plate',exact=False).click()
 c.get_by_text('Save version').click()
 c.get_by_text('Version saved',exact=False).wait_for()
 d=state()['history'][0]['id']
 assert c.request.get(base+'/api/studio?download='+d).status==403
 for w in [320,390,768,1440]:
  c.set_viewport_size({'width':w,'height':900})
  if w<960:
   for tab in ['Assistant','Preview','Settings']:
    c.get_by_role('button',name=tab,exact=True).click()
    assert c.evaluate('document.documentElement.scrollWidth')==w,tab
    if w==390 and tab=='Preview':c.screenshot(path='/tmp/mobV2.png')
 c.locator('input[type=checkbox]').check()
 c.get_by_text('Request engineering review').click()
 c.wait_for_url('**/dashboard?sent=*')
 order=c.request.get(base+'/api/orders').json()[0]
 oid=order['id']
 other=login('other','/login')
 assert other.request.get(base+'/api/studio?download='+d).status==403
 a=login('staff','/admin')
 assert a.request.get(base+'/api/studio?job='+oid).body().startswith(b'# SliceDynamics')
 update={'id':oid,'version':order['updatedAt'],'from':'SUBMITTED','to':'QUOTE_SENT','price':500}
 assert a.request.patch(base+'/api/quotes',data=update).status!=200
 assert a.request.patch(base+'/api/quotes',data={**update,'reviewed':True}).status==200
 print('mobile layout, ownership and admin review passed')
 for design in [None,d]:
  r=post('store',{'design':design})
  assert r.status==200,r.text()
  sale=r.json()['url'].split('/')[-1]
  for i in range(2): assert post('store',{'check':sale}).json()['paid']
 assert state()['credits']['total']==13
 assert c.request.get(base+'/api/studio?download='+d).status==200
 assert other.request.get(base+'/api/studio?download='+d).status==403
 print('store credits and private paid download passed')
 c.goto(base+'/studio?account=1',wait_until='networkidle')
 c.locator('input[type=file]').set_input_files('public/impeller.webp')
 c.get_by_text('Create raised photo relief').click()
 c.get_by_text('Save version').click()
 c.get_by_text('Version saved',exact=False).wait_for()
 assert not state()['history'][0]['unlocked']
 print('photo relief and new version locked passed')
 c.goto(base+'/new-order',wait_until='networkidle')
 c.get_by_text('Try a sample',exact=False).click()
 c.get_by_text('Evaluate with Claude').click()
 c.get_by_label('Intended use').fill('Outdoor sign')
 c.get_by_text('Request advice',exact=False).click()
 c.get_by_text('Test assessment').wait_for()
 print('uploaded model evaluation passed')
 b.close()
