from pathlib import Path
import hashlib
import sys
p=Path(__file__).resolve().parent
expected=(p/'object-key').read_text().rsplit('/',1)[-1].strip()
prefix=b'{"generated_at":'
tail=b''
hits=0
while chunk:=sys.stdin.buffer.read(4*1024*1024):
    data=tail+chunk
    i=data.find(prefix)
    while i>=0:
        part=data[i:i+5371]
        if len(part)==5371:
            hits+=1
            if hashlib.sha256(part).hexdigest()==expected:
                (p/'scraper-snapshot.verified').write_bytes(part)
                print('exact original 5371 bytes verified')
                sys.exit(0)
        i=data.find(prefix,i+1)
    tail=data[-5370:]
print('archive candidates',hits,'no digest match')
