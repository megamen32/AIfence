import hashlib
import importlib.util
from pathlib import Path
import re
import subprocess

ops=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('s3',ops/'s3-read.py')
s3=importlib.util.module_from_spec(spec)
spec.loader.exec_module(s3)
key=(ops/'object-key').read_text().strip()
body=(ops/'scraper-snapshot.verified').read_bytes()
digest=hashlib.sha256(body).hexdigest()
assert key=='file-contents/sha256/'+digest and len(body)==5371
q="select encode(c.sha256,'hex'),c.size,c.s3_key from file_entries e join file_contents c on c.id=e.content_id join file_entries p on p.id=e.parent_id where e.name='snapshot.json' and p.name='scraper'"
db=subprocess.check_output(['docker','exec','-i','aifence-move-postgres-1','sh','-c','psql -XAt -U "$POSTGRES_USER" -d airlock'],input=q,text=True,timeout=30).strip()
assert db==f'{digest}|5371|{key}'
path='/airlock/'+key
# The write precondition applies on the object server, including concurrent recovery.
result=s3.check('PUT',path,body,{'if-none-match':'*','content-type':'application/json'})
if result and result[0] not in (200,201,204,409,412):raise SystemExit("conditional write rejected")
read=s3.check('GET',path)
if read and read[0]==200 and hashlib.sha256(read[1]).hexdigest()==digest:
    print('restored original 5371 bytes; SHA256 matches DB',flush=True)
else: raise SystemExit('GET readback pending')
