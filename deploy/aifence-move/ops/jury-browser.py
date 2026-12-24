"""Read visible UI and click a visible label in an isolated leased Chrome tab."""
import json, re, sys, time, tomllib, urllib.request
from pathlib import Path
cfg=tomllib.loads((Path.home()/'.codex/config.toml').read_text())['mcp_servers']['gptadmin']
headers={**cfg['http_headers'],'Content-Type':'application/json','Accept':'application/json, text/event-stream'}
def rpc(method,params):
 req=urllib.request.Request(cfg['url'],json.dumps(dict(jsonrpc='2.0',id=1,method=method,params=params)).encode(),headers)
 with urllib.request.urlopen(req,timeout=45) as r:
  if r.headers.get('Mcp-Session-Id'): headers['Mcp-Session-Id']=r.headers['Mcp-Session-Id']
  data=r.read().decode()
  if data.startswith('event:') or data.startswith('data:'): data=next(v[5:] for v in data.splitlines() if v.startswith('data:'))
  return json.loads(data).get('result',{})
rpc('initialize',dict(protocolVersion='2025-03-26',capabilities={},clientInfo=dict(name='jury-ui-check',version='1')))
tools=rpc('tools/list',{})['tools']
name=next(t['name'] for t in tools if t['name']=='exec' or t['name'].endswith('_exec'))
ctx=None
def run(code):
 global ctx
 for attempt in range(2):
  args=dict(code=code,timeout_ms=30000,max_output_bytes=12000)
  if ctx: args['context']=ctx
  out=rpc('tools/call',dict(name=name,arguments=args))
  j=json.loads(out['content'][0]['text'])
  if j.get('status')=='completed': return j['result']
  if j.get('context'):ctx=j['context'];continue
  raise RuntimeError(j.get('error',{}).get('code','browser error'))
 raise ValueError('browser unavailable')
browser='7574b3db-d1a1-4d69-98b7-694748481b7f'
def call(name,args):
 return run("const r=await mcp.call('shell:roomhacker-server-100','mcp_call',"+json.dumps(dict(ref='bezbrowser',name=name,arguments=args))+");return r.structuredContent||r;")
slug=sys.argv[1]
if slug not in ['agents','wordstat','google-trends','baserow','market-watch','product-manager','metrika-analyst','web-scraper','competitor-research']:raise SystemExit('unknown app')
base='https://move.aifence.bezrabotnyi.com/agents' if slug=='agents' else 'https://'+slug+'.move.aifence.bezrabotnyi.com/'+('all-workspaces' if slug=='baserow' else '')
call('browser_status',{})
t=call('browser_tabs',dict(action='create',browserId=browser,url=base))
a=dict(browserId=browser,tabId=t['tab']['tabId'],leaseId=t['lease']['leaseId'])
def ev(expression): return call('browser_evaluate',dict(**a,expression=expression)).get('result',{}).get('value','')
try:
 ev("new Promise(resolve=>{const start=Date.now();const timer=setInterval(()=>{if((document.body?.innerText.trim().length||0)>25||Date.now()-start>12000){clearInterval(timer);resolve(true)}},250)})")
 if len(sys.argv)>2:
  label=sys.argv[2]
  expr="(()=>{let e=[...document.querySelectorAll('button,a,[role=tab],label')].find(e=>e.innerText?.trim()==="+json.dumps(label)+" && e.getBoundingClientRect().width>0);if(!e)return 'label not found';e.click();return 'clicked';})()"
  print(ev(expr),flush=True)
  time.sleep(3)
 print(ev("document.body.innerText.slice(0,2600)"))
 print('Кнопки:',ev("[...document.querySelectorAll('button,a,[role=tab],label')].filter(e=>e.getBoundingClientRect().width>0).map(e=>e.innerText.trim()).filter(Boolean).slice(0,32).join(' | ')"))
finally:
 try: call('browser_tabs',dict(**a,action='close'))
 except RuntimeError: pass
