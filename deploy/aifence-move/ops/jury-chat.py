import json,sys,time,subprocess,concurrent.futures,re
from pathlib import Path
tmp=Path(sys.argv[1])
questions={
'market-watch':'В каталоге укажи два предложения для артикула 117-B2Y-000030-23-RU1: источник и цена.',
'metrika-analyst':'Сравни индекс заказов за недели 5 и 26 октября 2026. Укажи оба индекса и изменение в процентах.',
'wordstat':'Узнай частотность формулировки «антивирус для бизнеса» в России по всем устройствам. Укажи ограничение периода.',
'google-trends':'Сравни средний поисковый интерес Astra Linux и Kaspersky Endpoint Security в России за ноябрь 2025 — октябрь 2026, веб-поиск.',
'web-scraper':'Назови последний сохранённый пример товара из снимка SoftMap и его цену.',
'competitor-research':'Составь краткий план сравнения решений AIfence и Kaspersky для корпоративной ИБ. Только план, ничего не публикуй.',
'baserow':'Какие таблицы каталога доступны мне для чтения в демопространстве? Ничего не создавай.',
'product-manager':'Что требует внимания в демоснимке по Kaspersky Endpoint Security? Укажи отклонение и отдели гипотезу от факта.'}
def call(path,data=None):
 cmd=['curl','-fsS','--resolve','*:443:192.168.2.100','--max-time','25','-b',str(tmp/'cookies'),'-H','@'+str(tmp/'header')]
 if data is not None: cmd+=['-H','Content-Type: application/json','--data-binary',json.dumps(data)]
 r=subprocess.run(cmd+['https://move.aifence.bezrabotnyi.com/api/v1/'+path],capture_output=True)
 if r.returncode: raise ValueError(r.stderr.decode()[:100])
 return json.loads(r.stdout)
def check(line):
 slug,ref=line.split(); start=time.monotonic()
 try:
  result=call('agents/'+ref.split(':')[0]+'/prompt',{'message':questions[slug]})
  cid=result.get('conversationId') or result['conversation_id']
  for _ in range(60):
   time.sleep(4)
   chat=call('conversations/'+cid+'/chat')
   active=chat['conversation'].get('inFlightRunId') or chat['conversation'].get('in_flight_run_id')
   if active: continue
   messages=[m for m in chat.get('messages',[]) if m.get('role')=='assistant' or m.get('source')=='error']
   if messages:
    last=messages[-1]; answer=last.get('content','')
    if re.search(r'(?i)(bearer |password|пароль|secret.key|api.key|eyJ[A-Za-z0-9_-]{20,})',answer): answer='[ответ скрыт]'
    print(slug,round(time.monotonic()-start),'s',last.get('source',''),answer[:1400].replace('\n',' '),flush=True);return
  print(slug,'no final reply',flush=True)
 except Exception as e: print(slug,type(e).__name__,str(e)[:150],flush=True)
def recover(line):
 slug,ref=line.split()
 try:
  items=call('agents/'+ref.split(':')[0]+'/conversations').get('conversations',[])
  for item in items[:5]:
   chat=call('conversations/'+item['id']+'/chat')
   rows=chat.get('messages',[])
   if not any(m.get('role')=='user' and questions[slug] in m.get('content','') for m in rows): continue
   last=next((m for m in reversed(rows) if m.get('role')=='assistant' or m.get('source')=='error'),{})
   ans=last.get('content','')
   if re.search(r'(?i)(bearer |password|пароль|secret.key|api.key|eyJ[A-Za-z0-9_-]{20,})',ans): ans='[ответ скрыт]'
   print(slug, 'active='+str(bool(chat['conversation'].get('inFlightRunId') or chat['conversation'].get('in_flight_run_id'))),last.get('source',''),ans[:1500].replace('\n',' '),flush=True);return
  print(slug,'no matching conversation',flush=True)
 except Exception as err: print(slug,'readback',type(err).__name__,str(err)[:140],flush=True)
with concurrent.futures.ThreadPoolExecutor(3) as pool: list(pool.map(recover if '--recover' in sys.argv else check,Path('apps.tsv').read_text().splitlines()))
