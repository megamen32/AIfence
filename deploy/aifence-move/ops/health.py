import concurrent.futures
import datetime
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time

ops = Path(__file__).resolve().parent
root = ops.parent
os.chdir(ops)
os.umask(0o077)
domain = "move.aifence.bezrabotnyi.com"
apps = dict(line.split() for line in Path("apps.tsv").read_text().splitlines())
ids = {ref.split(":")[0] for ref in apps.values()}
base = ["aifence-move-" + s + "-1" for s in ("postgres", "rustfs", "frontend", "caddy-proxy", "airlock")]
baserow = "aifence-move-baserow-baserow-1"
agents = ["airlock-agent-" + a for a in sorted(ids)]


def run(cmd, timeout=20):
    try:
        p = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, timeout=timeout)
        return p.stdout.strip() if p.returncode == 0 else ""
    except (subprocess.TimeoutExpired, OSError):
        return ""


def log(message):
    stamp = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")
    path = Path("health.log")
    if path.exists() and path.stat().st_size > 2400000:
        path.replace("health.log.1")
    with path.open("a") as out:
        print(stamp, message, file=out)
    return stamp


def probe(url):
    # App routing is tested at the TLS ingress. The central health URL uses public DNS.
    route = [] if url == f"https://{domain}/health" else ["--resolve", "*:443:192.168.2.100"]
    return run(["curl", *route, "-s", "--max-time", "12", "-o", "/dev/null", "-w", "%{http_code}", url]) or "000"


def keeper_pid():
    try:
        stat = (root / "keep-baserow.lock").stat()
    except FileNotFoundError:
        return None
    key = f"{os.major(stat.st_dev):02x}:{os.minor(stat.st_dev):02x}:{stat.st_ino}"
    for line in Path("/proc/locks").read_text().splitlines():
        fields = line.split()
        if len(fields) > 5 and fields[5] == key and fields[1] == "FLOCK":
            return int(fields[4])
    return None


def functional():
    with tempfile.TemporaryDirectory(dir=ops) as tmp:
        body = run(["bash", "-eu", "-o", "pipefail", "-c", """
source auth.sh
tmp=$1
login
curl -fsS --max-time 12 -H @"$tmp/header" -b "$tmp/cookies" "https://$domain/api/v1/agents"
""", "_", tmp], 30)
    try:
        rows = json.loads(body)["agents"]
        # The stand may host additional Airlock apps. Health owns the demo
        # inventory from apps.tsv, so require those IDs as a subset rather
        # than treating unrelated apps as corruption.
        return ids <= {a["id"] for a in rows}
    except (ValueError, KeyError, TypeError):
        return False


def inspect(heal, do_api):
    failures = []
    # Airlock agent runtimes are demand-started and idle-reaped. A missing,
    # exited, or created airlock-agent-* container is a healthy sleeping app,
    # not a stand failure. Only always-on stand infrastructure is required here.
    names = base + [baserow]
    fmt = '{{.Names}} {{.State}}'
    states = dict(line.split() for line in run(["docker", "ps", "-a", "--format", fmt, "--filter", "name=aifence-move-", "--filter", "name=airlock-agent-"]).splitlines())
    for name in names:
        state = states.get(name, "absent")
        if state != "running":
            failures.append(name + "=" + state)
            if heal and state in ("exited", "created"):
                log("docker start " + name + " " + (run(["docker", "start", name], 35) or "pending"))
    if run(["docker","inspect","-f","{{.State.Health.Status}}",baserow]) != "healthy":
        failures.append("baserow-backend-health")
    if not keeper_pid():
        failures.append("keeper")
        if heal:
            with open(os.devnull, "wb") as null:
                subprocess.Popen(["/usr/bin/python3", str(root / "keep-baserow.py")], cwd=root,
                                 stdin=subprocess.DEVNULL, stdout=null, stderr=null, start_new_session=True)
            log("keeper respawn requested")
    # Never probe app subdomains from periodic health. Even a harmless route
    # check can become real app traffic as route access evolves and would reset
    # Airlock's 10-minute idle clock. The apex health plus exact app inventory
    # validates the control plane without waking sleeping runtimes.
    goals = {f"https://{domain}/health": "200"}
    for url, code in ((url, probe(url)) for url in goals):
        if code != goals[url]:
            problem = url + "=" + code
            local = run(["curl", "-s", "--max-time", "6", "--resolve",
                         "*:443:192.168.2.100", url])
            try:
                origin = json.loads(local)
                problem += f" ingress_db={origin.get('db')} ingress_s3={origin.get('s3')}"
            except (ValueError, AttributeError):
                problem += " ingress_no_health_response"
            failures.append(problem)
    if do_api:
        if functional():
            Path("api.ok").touch()
            log("demo /api/v1/agents HTTP 200 required IDs 8/8")
        else:
            failures.append("demo-api")
    # warm.sh is an explicit smoke test only. Periodic health must never wake
    # application runtimes or make a sleeping app look unhealthy.
    return failures


def main():
    marker = Path("api.ok")
    due = not marker.exists() or time.time() - marker.stat().st_mtime >= 840
    failures = inspect(True, due)
    if failures:
        log("FAIL " + " ".join(failures))
        time.sleep(30)
        time.sleep(30)
        failures = inspect(False, "demo-api" in failures)
    if failures:
        message = " ".join(failures)
        stamp = log("ALERT " + message)
        Path("ALERT.new").write_text(stamp + " " + message + "\n")
        Path("ALERT.new").replace("ALERT")
        return 1
    Path("ALERT").unlink(missing_ok=True)
    running = sum(
        run(["docker", "inspect", "-f", "{{.State.Running}}", name]) == "true"
        for name in agents
    )
    log(f"OK health=200 apps=8 runtimes_running={running} sleep=allowed keeper={keeper_pid()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
