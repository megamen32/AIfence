from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch
import contextlib, importlib.util, io, os, re, subprocess, sys

unit="server100-container-retention.service"
live=subprocess.check_output(["systemctl","show",unit,"-p","Environment","--value"],text=True)
hours=re.search(r"(?:^| )CONTAINER_SWEEP_MIN_AGE_HOURS=(\d+)",live)[1]
os.environ["CONTAINER_SWEEP_MIN_AGE_HOURS"]=hours
path=Path("/home/roomhacker/ServersAdministartion/ops/disk-cleanup/container-retention-sweep.py")
spec=importlib.util.spec_from_file_location("sweep",path)
s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s)
now=datetime(2026,11,30,0,0,0,800000,tzinfo=timezone.utc)
cases={"59-days":timedelta(days=59),"just-under":timedelta(days=60,microseconds=-500000),"60-days":timedelta(days=60),"61-days":timedelta(days=61)}
rows=[{"Names":k,"ID":k,"State":"exited"} for k in cases]
def detail(k):
    stamp=(now-cases[k]).isoformat(timespec="microseconds").replace("+00:00","000Z")
    return {"State":{"Status":"exited","FinishedAt":stamp}}
buf=io.StringIO()
with patch.object(s,"containers",return_value=rows),patch.object(s,"inspect",side_effect=detail),patch.object(s.time,"time",return_value=now.timestamp()),patch.object(sys,"argv",["sweep","preview"]),contextlib.redirect_stdout(buf):
    assert s.main()==0
candidates=set(re.findall(r"^  REMOVE (\S+)",buf.getvalue(),re.M))
print("effective hours",hours,"preview candidates",sorted(candidates))
raise SystemExit(candidates!={"60-days","61-days"})
