#!/usr/bin/env python3
"""Archive images, verify registry bytes, and retire only stand-owned version tags."""
import argparse
import datetime
import fcntl
import hashlib
import json
import re
import subprocess
import urllib.error
import urllib.request
from pathlib import Path

ops = Path(__file__).resolve().parent
accept = 'application/vnd.docker.distribution.manifest.v2+json'
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def docker(*args):
    return subprocess.check_output(['docker', '--context', 'default', *args], text=True).strip()


def fields(kind, keys, names):
    if not names:
        return []
    template = '\t'.join('{{' + key + '}}' for key in keys)
    return [row.split('\t') for row in docker(kind, 'inspect', '-f', template, *names).splitlines()]


def request(path, data=None):
    req = urllib.request.Request('http://' + address + '/v2/' + path, data=data,
                                 method='PUT' if data is not None else 'GET',
                                 headers={'Accept': accept, 'Content-Type': accept})
    return opener.open(req, timeout=25)


def manifest(repo, tag):
    try:
        with request(repo + '/manifests/' + tag) as resp:
            body = resp.read()
            digest = 'sha256:' + hashlib.sha256(body).hexdigest()
            if digest != resp.headers['Docker-Content-Digest']:
                raise ValueError('incorrect manifest digest')
            return body, digest, json.loads(body)['config']['digest']
    except urllib.error.HTTPError as error:
        if error.code == 404:
            return None
        raise


def location(ref):
    name, sep, tag = ref.rpartition(':')
    if not sep or '/' in tag or '@' in ref or not tag:
        raise ValueError('explicit version tag required: ' + ref)
    # A colon in an upstream host:port cannot appear inside a registry repository.
    return 'history/' + name.replace(':', '_'), tag


def verify(ref, iid):
    repo, tag = location(ref)
    with request(repo + '/tags/list') as resp:
        if tag not in json.load(resp)['tags']:
            raise ValueError('registry tag missing')
    item = manifest(repo, tag)
    remote = address + '/' + repo
    local = json.loads(docker('image', 'inspect', '-f', '{{json .RepoDigests}}', iid)) or []
    if not item or item[2] != iid or remote + '@' + item[1] not in local:
        raise ValueError('local and registry digests differ: ' + ref)
    return item[1]


def preserve(repo, item):
    body, digest, iid = item
    version = 'id-' + iid.split(':')[1]
    existing = manifest(repo, version)
    if existing is None:
        with request(repo + '/manifests/' + version, body):
            pass
        existing = manifest(repo, version)
    if existing is None or existing[1] != digest:
        raise ValueError('immutable history mismatch')


def publish(ref, iid):
    repo, tag = location(ref)
    remote = address + '/' + repo + ':' + tag
    existing = manifest(repo, tag)
    if existing:
        preserve(repo, existing)
        if existing[2] == iid:
            try:
                return verify(ref, iid)
            except ValueError:
                pass
    docker('tag', iid, remote)
    docker('push', remote)
    digest = verify(ref, iid)
    preserve(repo, manifest(repo, tag))
    print('verified', ref, iid, digest, flush=True)
    return digest


def containers():
    names = docker('ps', '-aq').split()
    return fields('container', ['.Name', '.Config.Image', '.Image'], names)


def stand(ref):
    name = ref.rpartition(':')[0]
    agents = {line.split()[1].split(':')[0] for line in (ops/'apps.tsv').read_text().splitlines()}
    return name in agents or name in {
        'aifence-agent-base', 'aifence-agent-builder', 'aifence-js-executor', 'aifence-airlock',
        'aifence-frontend', 'aifence-metrika-metrika-mcp', 'aifence-redmine-mcp',
    }


def retire(ref, deployed):
    if not stand(ref) or ref.rpartition(':')[0] != deployed.rpartition(':')[0] or ref == deployed:
        raise ValueError('expected two different version tags in one stand repository')
    iid = docker('image', 'inspect', '-f', '{{.Id}}', ref)
    active = docker('image', 'inspect', '-f', '{{.Id}}', deployed)
    if not any(n.startswith(('/airlock-agent-', '/aifence-move-')) and img == active
               for n, _, img in containers()):
        raise ValueError('current deployment image not found')
    verify(ref, iid)
    if iid in {img for _, _, img in containers()}:
        print('kept referenced', ref)
        return
    if docker('image', 'inspect', '-f', '{{.Id}}', ref) != iid:
        raise ValueError('local tag changed')
    docker('image', 'rm', '--no-prune', ref)
    # Remove our upload alias too if it still points to the same unused image.
    repo, tag = location(ref)
    alias = address + '/' + repo + ':' + tag
    if iid not in {img for _, _, img in containers()} and docker('image','inspect','-f','{{.Id}}',alias) == iid:
        docker('image','rm','--no-prune',alias)


def reconcile():
    rows = containers()
    jobs = {}
    for name, ref, iid in rows:
        if name.startswith(('/aifence-move-', '/airlock-agent-')) and ':' in ref:
            jobs[ref] = iid
    used = {img for _, _, img in rows}
    archive = Path('/srv/storage/backups/aifence-move/20261129T182846Z/inventory.tsv')
    for line in archive.read_text().splitlines():
        ref, iid = line.split()
        if ref not in jobs:
            jobs[ref] = iid
    rows = docker('image', 'ls', '--no-trunc', '--format', '{{.Repository}}:{{.Tag}} {{.ID}}').splitlines()
    cutoff = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=1)
    ids = {line.split()[1] for line in rows}
    dates = dict(fields('image', ['.Id', '.Created'], sorted(ids)))
    candidates = []
    for line in rows:
        ref, iid = line.split()
        if ref.startswith((address+'/', 'aifence-move-backup/')) or ref in jobs:
            continue
        age = datetime.datetime.fromisoformat(dates[iid].replace('Z', '+00:00'))
        if stand(ref) or (iid not in used and age < cutoff):
            if '<none>' in ref:
                ref = 'untagged:id-' + iid[7:]
            jobs[ref] = iid
            if iid not in used:
                candidates.append(ref + ' ' + iid)
    pending = ops/'registry-candidates.tmp'
    pending.write_text('\n'.join(candidates) + '\n')
    pending.replace(ops/'registry-candidates.txt')
    errors = []
    for ref, iid in jobs.items():
        try:
            publish(ref, iid)
        except Exception as exc:
            print('failed', ref, str(exc), flush=True)
            errors.append(ref)
    if errors:
        raise SystemExit('incomplete: ' + ', '.join(errors))
    print('reconciled', len(jobs), 'tags;', len(candidates), 'unused candidates', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('mode', choices=['sync', 'publish', 'deployed'])
    parser.add_argument('refs', nargs='*')
    args = parser.parse_args()
    address = (ops/'registry-address').read_text().strip()
    if not re.fullmatch(r'127\.0\.0\.[12]:[0-9]+', address):
        raise ValueError('loopback registry required')
    with (ops/'registry-history.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if args.mode == 'sync':
            reconcile()
        else:
            current = args.refs[0]
            publish(current, docker('image','inspect','-f','{{.Id}}',current))
            if args.mode == 'deployed' and len(args.refs) == 2:
                retire(args.refs[1], current)
