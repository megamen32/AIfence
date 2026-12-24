from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
import subprocess
import tempfile
import time

ops=Path(__file__).resolve().parents[1]

class Fixture(BaseHTTPRequestHandler):
    def do_GET(self):
        complete=self.path.startswith('/chat')
        self.send_response(200)
        self.send_header('Content-Length','1' if complete else '2')
        self.end_headers()
        self.wfile.write(b'x')
        self.wfile.flush()
        if not complete:time.sleep(1.2)
    def log_message(self,*args):pass

server=ThreadingHTTPServer(('127.0.0.1',0),Fixture)
Thread(target=server.serve_forever,daemon=True).start()
try:
    with tempfile.TemporaryDirectory(dir=ops) as tmp:
        for name in ('header','cookies'):Path(tmp,name).touch()
        shell=r"""
source <(sed -n '/^warm() {/,/^}/p' "$source_script")
domain=fixture.invalid
curl_route=()
docker() { if [[ $3 == *State.Running* ]]; then echo true; else echo running; fi; }
curl() {
    local url=${!#} path=/
    [[ $url != *'/chat?'* ]] || path=/chat
    command curl "${@:1:$#-1}" --max-time 0.4 "$fixture$path"
}
warm fixture abc:tag
"""
        result=subprocess.run(['bash','-c',shell],env=dict(os.environ,tmp=tmp,source_script=str(ops/'warm.sh'),fixture=f'http://127.0.0.1:{server.server_port}'),timeout=5)
        print('partial body: warm exit',result.returncode,Path(tmp,'fixture.http').read_text().strip())
        raise SystemExit(0 if result.returncode!=0 else 1)
finally:
    server.shutdown()
