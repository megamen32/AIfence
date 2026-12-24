import hashlib, re, subprocess, time
from pathlib import Path
from urllib.parse import quote

q="""select c.s3_key,encode(c.sha256,'hex'),c.size,(sha256(convert_to(c.automatic_text,'UTF8'))=c.sha256) from file_entries e join file_contents c on c.id=e.content_id join file_entries p on p.id=e.parent_id where e.name='snapshot.json' and p.name='scraper'"""
row=subprocess.check_output(['docker','exec','-i','aifence-move-postgres-1','sh','-c','psql -XAt -U "$POSTGRES_USER" -d airlock'],input=q,text=True,timeout=30).strip()
key,digest,size,can_recover=row.split('|')
assert re.fullmatch('file-contents/sha256/[a-f0-9]{64}',key)
assert re.fullmatch('[a-f0-9]{64}',digest)
print('object bytes',size,'DB text matches',can_recover,flush=True)
p=Path(__file__).resolve().parent
(p/'object-key').write_text(key)
env=dict(l.strip().split('=',1) for l in (p.parent/'secrets/airlock.env').read_text().splitlines() if l.startswith(('S3_ACCESS_KEY=','S3_SECRET_KEY=')))
auth=env['S3_ACCESS_KEY'].strip('"\'')+':'+env['S3_SECRET_KEY'].strip('"\'')
assert not any(c in auth for c in '\n\r"\\')
ips=subprocess.check_output(['docker','inspect','-f','{{range .NetworkSettings.Networks}}{{.IPAddress}}{{println}}{{end}}','aifence-move-rustfs-1'],text=True).split()
assert len(ips)==1 and re.fullmatch('[0-9.]+',ips[0])
url='http://'+ips[0]+':9000/airlock/'+quote(key)
start=time.monotonic()
r=subprocess.run(['curl','-sS','-H','x-amz-content-sha256:'+hashlib.sha256(b'').hexdigest(),'--max-time','40','--aws-sigv4','aws:amz:us-east-1:s3','-K','-','-w','\n%{http_code}',url],input=('user = "'+auth+'"\n').encode(),capture_output=True)
data,_,status=r.stdout.rpartition(b'\n')
code=re.search(rb'<Code>([A-Za-z]{1,64})</Code>',data)
print('s3 error',code[1].decode() if code else '-',flush=True)
print('RustFS GET',status.decode(),round(time.monotonic()-start,2),'s', 'digest matches',hashlib.sha256(data).hexdigest()==digest,flush=True)
