import os
from pathlib import Path
import time
pid=2861586
cg=Path('/sys/fs/cgroup'+Path(f'/proc/{pid}/cgroup').read_text().strip().split('::')[1])/'cgroup.procs'
old={}
end=time.monotonic()+900
while time.monotonic()<end:
    current={}
    for host in cg.read_text().split():
        try:
            p=Path('/proc')/host
            comm=(p/'comm').read_text().strip()
            if comm not in ('pg_isready','sh','dash'):continue
            fields=dict(l.split(':',1) for l in (p/'status').read_text().splitlines() if ':' in l)
            row=(fields['NSpid'].split()[-1],comm,fields['PPid'].strip())
            current[host]=row
            if old.get(host)!=row:
                print(time.strftime('%T',time.gmtime()),'ns',row[0],'host',host,comm,'parent',row[2],flush=True)
        except (FileNotFoundError,ProcessLookupError,KeyError):pass
    old=current
    time.sleep(.25)
