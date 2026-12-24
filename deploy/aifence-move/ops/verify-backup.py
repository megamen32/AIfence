"""Verify the exact tag set and confirm the cloud object independently of FUSE."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import time

archive_dir=Path(sys.argv[1])
ops=Path(__file__).resolve().parent
log=ops/"backup.log"
producer=Path("/proc")/sys.argv[2]
def producer_identity():
    try:
        return (producer/"stat").read_text().split(") ", 1)[1].split()[19]
    except (OSError, IndexError):
        return None
original=producer_identity()
while "YADISK " not in log.read_text():
    if not original or producer_identity()!=original:
        if "YADISK " not in log.read_text():
            raise SystemExit("backup worker exited before publishing both copies")
        break
    time.sleep(30)
archive=archive_dir/"images.tar.zst"
manifest=subprocess.check_output(["tar","--zstd","-xOf",str(archive),"manifest.json"])
wanted=set((archive_dir/"images.txt").read_text().splitlines())
got={tag for item in json.loads(manifest) for tag in item.get("RepoTags",[]) or []}
assert len(wanted)==12 and wanted <= got
sha=(archive_dir/"SHA256SUMS").read_text().split()[0]
md5=hashlib.md5()
with archive.open("rb") as data:
    while chunk:=data.read(4*1024*1024):
        md5.update(chunk)
remote="yadisk:aifence-move/"+archive_dir.name+"/images.tar.zst"
for attempt in range(40):
    try:
        result=subprocess.run(["rclone","lsjson","--stat","--hash",remote],capture_output=True,timeout=45)
    except subprocess.TimeoutExpired:
        time.sleep(30)
        continue
    if result.returncode==0:
        entry=json.loads(result.stdout)
        hashes={k.lower():v.lower() for k,v in entry.get("Hashes",{}).items()}
        if entry["Size"]==archive.stat().st_size and (
                hashes.get("md5")==md5.hexdigest() or hashes.get("sha256")==sha):
            print("Yandex remote hash OK; HDD zstd/tar OK; 12/12 tags;",archive.stat().st_size,"bytes; SHA256",sha,flush=True)
            break
    time.sleep(30)
else:
    raise RuntimeError("Remote hash missing or mismatched")
