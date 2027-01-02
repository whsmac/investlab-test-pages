"""Local reposts only. Keep prices and per-date source evidence outside git."""
import csv
import json
import sys
from datetime import datetime
from pathlib import Path
import openpyxl

root = Path(sys.argv[1])
spot = 'https://api.github.com/repos/hw-codekim/dram_price/git/blobs/6377c5421dbee8559e089c7b49f1f8f2aacba730'
repo = 'https://api.github.com/repos/karakotaram/memory-spot-tracker/git/blobs/'
links = {'dram': repo+'d842a98189ab66429096ccc889fc668fc7d21b54',
         'nand': repo+'b460bc6326c572ae6eb8ccb58c0963cfd8a62b8f'}
cutoff = '2026-12-29'
sku = 'DDR5 16Gb (2Gx8) 4800/5600'
evening = {}
for saved, product, value, _, updated in openpyxl.load_workbook(
        root/'spot.xlsx', read_only=True, data_only=True).active.values:
    if product != sku or saved > cutoff:
        continue
    time = datetime.strptime(updated.strip(), '%b.%d %Y %H:%M')
    day = time.date().isoformat()
    if saved != day or time.strftime('%H:%M') != '18:10':
        continue
    if day in evening and evening[day] != value:
        raise ValueError(day)
    evening[day] = value

result = {'asOf': cutoff, 'checked':'2027-01-02','source':'TrendForce / DRAMeXchange 재게시 보고 · 최초 게시 시각 미확인',
          'urls':dict(links, evening=spot),'dram':[], 'nand':[]}
for name, product in [('dram',sku),('nand','512Gb TLC')]:
    for r in csv.DictReader((root/(name+'.csv')).open()):
        day = r['date']
        if day > cutoff or r['product'] != product or r['source'] != 'trendforce' or r['category'] != name:
            continue
        value = float(r['session_avg'])
        if not 0 < float(r['daily_low']) <= value <= float(r['daily_high']):
            raise ValueError(day)
        if name == 'dram' and evening.get(day) != value:
            continue
        if name == 'nand' and day in ('2026-11-16','2026-11-23'):
            continue
        result[name].append([day,value])
    print(name,len(result[name]),result[name][:1],result[name][-1:])
(root/'matched.json').write_text(json.dumps(result,ensure_ascii=False,indent=1))
