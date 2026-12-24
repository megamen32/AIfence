import hashlib, os, re, subprocess, time
from pathlib import Path
ops=Path(__file__).resolve().parent
key=(ops/'object-key').read_text().strip()
assert re.fullmatch('file-contents/sha256/[0-9a-f]{64}',key)
env=os.environ.copy()
env['NO_PROXY']=env['no_proxy']='*'
values=dict(line.split('=',1) for line in (ops.parent/'secrets/airlock.env').read_text().splitlines() if line.startswith(('S3_ACCESS_KEY=','S3_SECRET_KEY=')))
ip=subprocess.check_output(['docker','inspect','-f','{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}','aifence-move-rustfs-1'],text=True).strip()
assert re.fullmatch(r'[0-9.]+',ip)
for k,v in {'TYPE':'s3','PROVIDER':'Other','REGION':'us-east-1','ENDPOINT':'http://'+ip+':9000','ACCESS_KEY_ID':values['S3_ACCESS_KEY'].strip('"\''),'SECRET_ACCESS_KEY':values['S3_SECRET_KEY'].strip('"\'')}.items():
    env['RCLONE_CONFIG_STAND_'+k]=v
start=time.monotonic()
p=subprocess.run(['rclone','cat','stand:airlock/'+key,'--retries','1','--low-level-retries','1','--timeout','15s','--contimeout','5s'],env=env,capture_output=True,timeout=40)
print('s3 read',p.returncode,'size',len(p.stdout),'sha matches',hashlib.sha256(p.stdout).hexdigest()==key.rsplit('/',1)[1], 'seconds',round(time.monotonic()-start,1),'reason',re.findall(r'(?i)SignatureDoesNotMatch|AccessDenied|NoSuchKey|not found|timeout|StatusCode: \d{3}|connection refused',p.stderr.decode())[:8])
