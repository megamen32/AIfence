"""Install the demo picker hints only on the known frontend entry point."""
import hashlib, subprocess
from pathlib import Path
ops=Path(__file__).resolve().parent
container='aifence-move-frontend-1'
def inside(*args):
    return subprocess.check_output(['docker','exec',container,*args])
original=(ops/'jury-index.before.html').read_bytes()
if hashlib.sha256(original).hexdigest()!='79c2a1b91a901c634cf0f72490575f126e9b324d905007a42ef9262a3945d93f':
    raise SystemExit('unexpected baseline')
asset=ops/'jury-card-help.js'
name='jury-card-help-'+hashlib.sha256(asset.read_bytes()).hexdigest()[:12]+'.js'
tag=f'<script defer src="/assets/{name}"></script>\n'.encode()
target=original.replace(b'</body>',tag+b'</body>')
live=inside('cat','/srv/index.html')
if live not in (original,target) or original.count(b'</body>')!=1:
    raise SystemExit('frontend changed; inspect before installation')
def put(path,dest):
    subprocess.run(['docker','cp',str(path),container+':'+dest+'.jury-new'],check=True)
    inside('chmod','644',dest+'.jury-new')
    inside('mv',dest+'.jury-new',dest)
put(asset,'/srv/assets/'+name)
out=ops/'jury-index.after.html'
out.write_bytes(target)
put(out,'/srv/index.html')
assert inside('cat','/srv/index.html')==target and inside('cat','/srv/assets/'+name)==asset.read_bytes()
print('installed',name)
