from pathlib import Path
import hashlib, json, subprocess
inventory=Path('/srv/storage/backups/aifence-move/20261129T182846Z/inventory.tsv')
images=[s.split()[0] for s in inventory.read_text().splitlines()]
data=subprocess.check_output(['docker','image','inspect','-f','{{json .RootFS.Layers}}',*images],text=True)
sizes={}
for line in data.splitlines():
    parent=''
    for diff in json.loads(line):
        chain=diff if not parent else 'sha256:'+hashlib.sha256((parent+' '+diff).encode()).hexdigest()
        if diff not in sizes:
            path=Path('/var/lib/docker/image/overlay2/layerdb/sha256',chain.split(':')[1],'size')
            sizes[diff]=int(path.read_text())
        parent=chain
print('unique layers',len(sizes),'total bytes',sum(sizes.values()))
staging=Path('/var/lib/docker/tmp/docker-export-35527210/blobs/sha256')
if staging.is_dir():
    blobs={p.name:p.stat().st_size for p in staging.iterdir() if p.is_file()}
    print('staged bytes',sum(blobs.values()),'complete known layers',sum(blobs.get(k[7:],-1)>=v for k,v in sizes.items()))
