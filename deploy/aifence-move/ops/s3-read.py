from datetime import datetime, timezone
import hashlib
import hmac
import http.client
from pathlib import Path
import re
import subprocess
import time
from xml.etree import ElementTree

ops=Path(__file__).resolve().parent
ip=subprocess.check_output(["docker","inspect","-f","{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}","aifence-move-rustfs-1"],text=True).strip()
assert re.fullmatch(r'[0-9.]+',ip)
host=f"{ip}:9000"
keys=dict(l.split('=',1) for l in (ops.parent/'secrets/airlock.env').read_text().splitlines() if l.startswith(('S3_ACCESS_KEY=','S3_SECRET_KEY=')))
access,secret=(keys[n].strip('"\'') for n in ('S3_ACCESS_KEY','S3_SECRET_KEY'))
def check(method,path,body=b"", extra=None):
    now=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    day=now[:8]
    digest=hashlib.sha256(body).hexdigest()
    headers={'host':host,'x-amz-content-sha256':digest,'x-amz-date':now}
    headers.update(extra or {})
    headers=dict(sorted(headers.items()))
    signed=';'.join(headers)
    canonical='\n'.join([method,path,'',''.join(k+':'+v+'\n' for k,v in headers.items()),signed,digest])
    scope=f'{day}/us-east-1/s3/aws4_request'
    to_sign='\n'.join(['AWS4-HMAC-SHA256',now,scope,hashlib.sha256(canonical.encode()).hexdigest()])
    key=('AWS4'+secret).encode()
    for x in [day,'us-east-1','s3','aws4_request']: key=hmac.digest(key,x.encode(),'sha256')
    sig=hmac.new(key,to_sign.encode(),'sha256').hexdigest()
    headers['authorization']=f'AWS4-HMAC-SHA256 Credential={access}/{scope}, SignedHeaders={signed}, Signature={sig}'
    start=time.monotonic()
    c=http.client.HTTPConnection(ip,9000,timeout=95)
    try:
        c.request(method,path,body=body if method=="PUT" else None,headers=headers);r=c.getresponse();data=r.read(10000)
        code=''
        if r.status>=400 and data:
            try: code=ElementTree.fromstring(data).findtext('Code') or ''
            except ElementTree.ParseError: pass
        print(method, r.status, len(data),round(time.monotonic()-start,2),code if re.fullmatch('[A-Za-z]+',code) else '',flush=True)
        return r.status,data
    except OSError as e: print(method,type(e).__name__,round(time.monotonic()-start,2),flush=True)
    finally:c.close()
if __name__=='__main__':
    key=(ops/'object-key').read_text().strip();assert re.fullmatch('file-contents/sha256/[a-f0-9]{64}',key)
    check('HEAD','/airlock')
    check('GET','/airlock/'+key)
