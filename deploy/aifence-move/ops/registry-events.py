#!/usr/bin/env python3
"""Archive stand image tag and container start events. Replay after a restart."""
import importlib.util
import json
import subprocess
import time
from pathlib import Path

ops = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('history', ops/'registry-history.py')
history = importlib.util.module_from_spec(spec)
spec.loader.exec_module(history)
cursor = ops/'registry-event-time'
since = cursor.read_text().strip() if cursor.exists() else str(int(time.time()) - 60)
cmd = ['docker','--context','default','events','--since',since,'--format','{{json .}}',
       '--filter','type=image','--filter','type=container','--filter','event=tag','--filter','event=start']
with subprocess.Popen(cmd, stdout=subprocess.PIPE, text=True) as process:
    try:
        for line in process.stdout:
            e = json.loads(line)
            actor = e['Actor']
            attrs = actor.get('Attributes') or {}
            ref = None
            if e['Type'] == 'image' and e['Action'] == 'tag' and attrs.get('name') and history.stand(attrs['name']):
                ref = attrs['name']
            if e['Type'] == 'container' and e['Action'] == 'start' and attrs.get('name','').startswith(('airlock-agent-', 'aifence-move-')):
                ref = attrs.get('image')
            if not ref or ':' not in ref or '@' in ref:
                continue
            subprocess.run([str(ops/'registry-history.py'), 'publish', ref], check=True)
            stamp = str(e['timeNano'] + 1).zfill(10)
            nxt = cursor.with_suffix('.tmp')
            nxt.write_text(stamp[:-9] + '.' + stamp[-9:])
            nxt.replace(cursor)
    finally:
        process.terminate()
