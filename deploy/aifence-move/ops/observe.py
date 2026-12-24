import datetime
import pathlib
import time

import health

def stamp():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")

def snapshot():
    result=health.run(["docker","inspect","-f","{{.Id}} {{.State.StartedAt}} {{.State.Running}}",*health.agents])
    lines=result.splitlines()
    return tuple(lines) if len(lines)==8 and all(l.endswith(" true") for l in lines) else ()

initial=None
since=0
while True:
    current=snapshot()
    code=health.probe("https://"+health.domain+"/health")
    ok=current and code=="200" and not pathlib.Path("ALERT").exists() and pathlib.Path("warm.result").read_text().strip()=="OK"
    if not ok or current!=initial:
        if since: print(stamp(),"interval interrupted",code,flush=True)
        initial=current if ok else None
        since=time.monotonic() if ok else 0
        if since: print(stamp(),"healthy interval started",flush=True)
    if since and time.monotonic()-since>=900:
        print(stamp(),"15 min; 8 unchanged, public health continuously sampled HTTP 200",flush=True)
        break
    time.sleep(30)
