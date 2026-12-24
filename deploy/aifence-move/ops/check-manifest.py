import json
from pathlib import Path
import sys

expected = dict(line.split() for line in Path(sys.argv[1]).read_text().splitlines())
tags = {}
for image in json.load(sys.stdin):
    digest = Path(image["Config"]).name.removesuffix(".json")
    for ref in image.get("RepoTags") or []:
        tags[ref] = "sha256:" + digest
if len(expected) != 12 or any(tags.get(ref) != value for ref, value in expected.items()):
    raise SystemExit("archive tags or image IDs differ from inventory")
print("manifest 12/12 tags and image IDs OK")
