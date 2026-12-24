import concurrent.futures
import re
import subprocess
import sys
from pathlib import Path
from bs4 import BeautifulSoup
from urllib.parse import urlencode

tmp=Path(sys.argv[1])
domain='move.aifence.bezrabotnyi.com'
def page(slug,path='/',data=None):
    cmd=['curl','-sS','--max-time','90','--resolve','*:443:192.168.2.100','-b',str(tmp/'cookies'),'-H','@'+str(tmp/'header')]
    if data is not None: cmd+=['--data',urlencode(data,doseq=True)]
    response=subprocess.run(cmd+['-w','\n%{http_code}','https://'+slug+'.'+domain+path],capture_output=True)
    body,_,status=response.stdout.rpartition(b'\n')
    if response.returncode or status != b'200': raise ValueError(f'curl={response.returncode} HTTP={status.decode()}')
    return BeautifulSoup(body,'html.parser')
def run(slug):
    path={'web-scraper':'/?source=softmap','product-manager':'/?mode=demo&tab=hypothesis','baserow':'/all-workspaces','competitor-research':'/?'+urlencode(dict(submitted='1',company='AIfence',market='ИБ',offer='Аудит',goal='Сравнить позиционирование',competitors='Kaspersky')),'metrika-analyst':'/?from=2026-10-05&to=2026-10-11&current_from=2026-10-26&current_to=2026-11-01','market-watch':'/?q=Kaspersky'}.get(slug,'/')
    doc=page(slug,path)
    if slug in ['google-trends','wordstat']:
        form=doc.select_one('form')
        data=[]
        for e in form.select('input[name],select[name]'):
            if e.get('type') in ('checkbox','radio') and not e.has_attr('checked'): continue
            option=e.select_one('option[selected]') or e.select_one('option')
            val=option.get('value',option.get_text(strip=True)) if option else e.get('value','')
            data.append((e['name'],val))
        if slug=='wordstat': data=[pair for pair in data if pair[0]!='phrase']+[('phrase','антивирус для бизнеса')]
        if slug=='google-trends': data=[pair for pair in data if pair[0]!='terms']+[('terms','Astra Linux'),('terms','Kaspersky Endpoint Security')]
        doc=page(slug,form.get('action','/query'),data)
    for x in doc(['style','script']): x.decompose()
    words=' '.join(doc.stripped_strings)
    return slug+' | '+words[:850]+' [...] '+words[-1350:]
def safe(slug):
    try: return run(slug)
    except Exception as e: return slug+' | ERROR '+str(e)
with concurrent.futures.ThreadPoolExecutor(3) as pool:
    for s in pool.map(safe,[line.split()[0] for line in Path('apps.tsv').read_text().splitlines()]): print(s,flush=True)
