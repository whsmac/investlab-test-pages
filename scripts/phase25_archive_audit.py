"""Compare a local Pages ZIP or TAR with a pinned 1.5 commit and six saved JSONs.

Read-only. Never infer the identity of a later deployment from an older archive.
"""
import argparse
import hashlib
import json
import re
import subprocess
import tarfile
import zipfile
from contextlib import ExitStack
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ('market-index-benchmarks', 'market-trends-public-review', 'portfolio-etf-quotes',
        'portfolio-public-history', 'recent-usdkrw-history', 'yahoo-public-review')
MODULES = ('src/market/phase15-use-followup.mjs', 'src/market/phase15-public-gap-followup.mjs')
MARKER = 'phase15-release.json'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def archive_files(path, wanted):
    # Read only named files, never extract paths or follow links from the archive.
    found = {}
    with ExitStack() as stack:
        stream = stack.enter_context(path.open('rb'))
        if zipfile.is_zipfile(path):
            package = stack.enter_context(zipfile.ZipFile(stream))
            candidates = [f for f in package.infolist() if f.filename == 'artifact.tar']
            if len(candidates) != 1 or candidates[0].file_size > 256 * 1024**2:
                raise ValueError('artifact.tar missing, duplicate or too large')
            stream = stack.enter_context(package.open(candidates[0]))
        archive = stack.enter_context(tarfile.open(fileobj=stream, mode='r|'))
        for entry in archive:
            name = entry.name.removeprefix('./')
            if name not in wanted:
                continue
            if name in found or not entry.isfile() or not 0 < entry.size <= 32 * 1024**2:
                raise ValueError(f'Invalid or duplicate archive entry: {name}')
            found[name] = archive.extractfile(entry).read()
    if wanted - found.keys():
        raise ValueError(f'Missing archive entries: {sorted(wanted - found.keys())}')
    return found


def audit(path, revision, data, expected_digest=None):
    # The Actions digest covers the downloaded ZIP, not its inner TAR.
    with path.open('rb') as stream:
        sha = hashlib.sha256()
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            sha.update(chunk)
    archive_digest = 'sha256:' + sha.hexdigest()
    if expected_digest is not None and archive_digest != expected_digest:
        raise ValueError('Archive SHA-256 mismatch')
    if not re.fullmatch('[0-9a-f]{7,40}', revision):
        raise ValueError('Expected a Git commit ID')
    pin = subprocess.check_output(['git', 'rev-parse', '--verify', revision+'^{commit}'],
                                  cwd=ROOT, text=True).strip()
    expected = {f'data/{name}.json': (data / (name+'.json')).read_bytes() for name in DATA}
    for name in MODULES:
        raw = subprocess.check_output(['git', 'show', pin+':'+name], cwd=ROOT)
        # The Pages workflow versions relative Phase 1.5 module imports.
        expected[name] = re.sub(rb"""((?:\bfrom\s*|\bimport\s*\(?\s*)['"]\./phase15-[\w-]+\.mjs)(['"])""",
                                lambda m: m[1]+b'?v='+pin.encode()+m[2], raw)
    files = archive_files(path, set(expected) | {MARKER})
    marker = json.loads(files[MARKER])
    if marker != {'commit': pin, 'entry': 'market-trends.html'}:
        raise ValueError(f'Unexpected release marker, expected {pin}')
    results = {name: {'archive': digest(files[name]), 'expected': digest(content),
                      'equal': files[name] == content} for name, content in expected.items()}
    return {'commit': pin, 'archiveDigest': archive_digest, 'digestChecked': expected_digest is not None,
            'files': results, 'equal': all(item['equal'] for item in results.values())}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    parser.add_argument('commit')
    parser.add_argument('data', type=Path)
    parser.add_argument('--digest', help='GitHub Actions sha256:... for the original ZIP')
    args = parser.parse_args()
    result = audit(args.archive, args.commit, args.data, args.digest)
    print(json.dumps(result, indent=2))
    raise SystemExit(0 if result['equal'] else 1)
