#!/usr/bin/env python3
import fcntl
import json
import subprocess
import time
from pathlib import Path

backend = "aifence-move-baserow-baserow-1"
agent = "37aa7358-942e-44c4-acd0-b971e83e0ce9"
lock = Path(__file__).with_suffix(".lock").open("a")
fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)


def docker(*args):
    return subprocess.run(["docker", *args], capture_output=True, text=True, timeout=10)


def reconcile():
    state = docker("inspect", "-f", "{{json .NetworkSettings.Networks}}", backend)
    if state.returncode:
        return
    endpoints = json.loads(state.stdout) or {}
    for prefix in ("airlock", "aifence"):
        name = f"{prefix}-agent-net-{agent}"
        endpoint = endpoints.get(name)
        if endpoint and "baserow" in (endpoint.get("Aliases") or []):
            continue
        if docker("network", "inspect", "-f", "{{.Id}}", name).returncode:
            continue
        if endpoint:
            docker("network", "disconnect", name, backend)
        docker("network", "connect", "--alias", "baserow", name, backend)


while True:
    try:
        reconcile()
    except (subprocess.TimeoutExpired, ValueError):
        pass
    time.sleep(3)
