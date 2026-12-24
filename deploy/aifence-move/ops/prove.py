"""One controlled recovery at a time. Run manually after restore acceptance."""
import datetime
import os
from pathlib import Path
import signal
import subprocess
import time

import health

def report(label, *details):
    print(datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"), label, *details, flush=True)

def checked(cmd):
    return subprocess.check_output(cmd, text=True, timeout=45).strip()

def verify_health():
    # If the scheduled worker has the lock, let it do the repair.
    subprocess.run(["./health.sh"], timeout=180, check=False)

agent = "airlock-agent-" + health.apps["google-trends"].split(":")[0]
assert health.keeper_pid() and not Path("ALERT").exists()
assert checked(["docker", "inspect", "-f", "{{.State.Running}}",agent]) == "true"
start = time.monotonic()
report("test-stop",agent)
checked(["docker","stop","--time","5",agent])
report("observed",checked(["docker","inspect","-f","{{.State.Status}}",agent]))
verify_health()
while checked(["docker","inspect","-f","{{.State.Running}}",agent]) != "true" and time.monotonic()-start < 215:
    time.sleep(3)
elapsed=time.monotonic()-start
code=health.probe("https://google-trends."+health.domain+"/")
assert elapsed < 240 and code=="401" and checked(["docker","inspect","-f","{{.State.Running}}",agent])=="true"
report("restored-agent",round(elapsed,1),"s HTTP",code)
assert not Path("ALERT").exists()
old=health.keeper_pid()
assert old
fd=os.pidfd_open(old)
try:
    cmdline=Path(f"/proc/{old}/cmdline").read_bytes().split(b"\0")
    cwd=Path(f"/proc/{old}/cwd").resolve()
    assert any((cwd/os.fsdecode(part)).resolve()==health.root/"keep-baserow.py" for part in cmdline if part)
    assert old==health.keeper_pid()
    report("test-keeper-stop",old)
    signal.pidfd_send_signal(fd, signal.SIGTERM)
finally:
    os.close(fd)
for _ in range(25):
    if health.keeper_pid()!=old: break
    time.sleep(0.2)
verify_health()
for _ in range(40):
    new=health.keeper_pid()
    if new and new!=old: break
    time.sleep(3)
assert new and new!=old
report("restored-keeper",new)
assert not Path("ALERT").exists()

def snapshot():
    names=sorted(health.agents)
    lines=checked(["docker","inspect","-f","{{.State.Running}} {{.Id}} {{.State.StartedAt}}",*names]).splitlines()
    assert len(lines)==8 and all(s.startswith("true ") for s in lines)
    return lines

initial=snapshot()
report("idle-observation-start",len(initial))
for minute in range(15):
    time.sleep(30)
    time.sleep(30)
    assert snapshot()==initial
    if minute in (4,9,14):report("same 8 containers, same start times",minute+1,"min")
report("observation-complete")
