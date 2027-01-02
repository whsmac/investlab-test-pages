"""Normalize the archived NY Fed reposts locally. Do not export amounts to git."""
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

root = Path(sys.argv[1])
groups = defaultdict(list)
with (root / 'repo_operations_raw.csv').open() as stream:
    for row in csv.DictReader(stream):
        if row['operationType'] == 'Repo':
            groups[row['operationDate']].append(row)
nov = json.loads((root / 'nov.json').read_text())
groups['2026-11-27'] = nov['operations_2026_11_27']
checks = defaultdict(list)
for row in json.loads((root / 'srf_ops.json').read_text()):
    if row['term'] == 'Overnight':
        checks[row['operationDate']].append(row['totalAmtAccepted'])
output = []
for day, rows in sorted(groups.items()):
    amounts = {}
    for row in rows:
        if (row['operationDate'] != day or row['settlementDate'] != day or
                row['auctionStatus'] != 'Results' or row['term'] != 'Overnight' or
                row['operationType'] != 'Repo' or row['closeTime'] in amounts):
            raise ValueError(day)
        exercise = 'Small Value Exercise' in (row['note'] or '')
        if exercise != (row['closeTime'] not in ('08:30', '13:45')):
            raise ValueError(day)
        amounts[row['closeTime']] = int(row['totalAmtAccepted'])
    if day != '2026-11-27' and sorted(amounts.values()) != sorted(checks[day]):
        raise ValueError(day)
    output.append(dict(date=day, amounts=amounts))
(root / 'rounds.json').write_text(json.dumps(output, indent=1))
