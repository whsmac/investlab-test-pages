"""Local Cboe/Fed original schema audit. No rights, release vintage or model-use attestation."""
import argparse
import csv
import datetime as dt
import hashlib
import io
import json
import math
import re
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from phase2_direct_csv import need, number, observation, START

FRB = '{http://www.federalreserve.gov/structure/compact/common}'
H10 = '{http://www.federalreserve.gov/structure/compact/H10_H10}'
MSG = '{http://www.SDMX.org/resources/SDMXML/schemas/v1_0/message}'
COMMON = '{http://www.SDMX.org/resources/SDMXML/schemas/v1_0/common}'
FX = {
    'JRXWTFB_N.B': ('I28', 'BRD', 'Nominal Broad Dollar Index', 'index'),
    'RXI$US_N.B.EU': ('I29', 'EUR', 'EMU Members Euro (USD per EUR)', 'USD/EUR'),
    'RXI_N.B.JA': ('I29', 'JPY', 'Japan Yen', 'JPY/USD'),
    'RXI_N.B.KO': ('I29', 'KRW', 'South Korea Won', 'KRW/USD'),
}


def csv_rows(raw, header):
    need(len(raw) <= 4_000_000, 'CSV size limit')
    rows = list(csv.reader(io.StringIO(raw.decode('utf-8-sig'), newline=''), strict=True))
    need(2 <= len(rows) <= 30001 and rows[0] == header, 'CSV header/row limit')
    need(all(len(r) == len(header) for r in rows), 'ragged CSV')
    return rows[1:]


def packet(raw, indicator, provider, code, unit, entries, through, prepared=None):
    digest = hashlib.sha256(raw).hexdigest()
    previous = ''
    kept = []
    excluded = 0
    for day, label, value, flags in entries:
        need(previous < day <= through, 'duplicate, unordered or future date')
        previous = day
        if day < START:
            excluded += 1
            continue
        kept.append(dict(seriesId=indicator, sourceId=provider+':'+code,
                         sourceSeries=code, observationDate=day, sourcePeriod=label,
                         value=value, unit=unit, multiplier=1, qualityFlags=flags,
                         versionId=digest, evidenceRef='sha256:'+digest,
                         publishedAt=None, availableAt=None, firstAvailableVerified=False,
                         rightsVerified=False, modelEligible=False))
    need(kept, 'no in-scope observations')
    return dict(indicatorId=indicator, sourceId=provider+':'+code, sourceSeries=code,
                unit=unit, sha256=digest, packagePrepared=prepared, first=kept[0]['observationDate'],
                last=kept[-1]['observationDate'], rows=len(kept), excludedBefore2000=excluded,
                missing=sum(r['value'] is None for r in kept),
                flagged=sum(bool(r['qualityFlags']) for r in kept),
                rightsVerified=False, vintageVerified=False, modelEligible=False, packet=kept)


def parse_cboe(raw, ticker, through):
    need(ticker in ('VIX', 'VXN'), 'unsupported index')
    entries = []
    for label, *nums in csv_rows(raw, ['DATE', 'OPEN', 'HIGH', 'LOW', 'CLOSE']):
        day = observation(label, 'day', True)
        o, h, l, c = map(number, nums)
        need(all(v is not None and v > 0 for v in (o, h, l, c)), 'invalid OHLC')
        flags = [] if l <= min(o, c) <= max(o, c) <= h else ['ohlc-inconsistent']
        # Keep the source close, with row quarantine flag; never repair OHLC by guessing.
        entries.append((day, label, c, flags))
    return packet(raw, 'I10' if ticker == 'VIX' else 'I11', 'Cboe', ticker, 'index points', entries, through)


def parse_ebp(raw, through):
    entries = []
    for label, gz, ebp, prob in csv_rows(raw, ['date', 'gz_spread', 'ebp', 'est_prob']):
        day = observation(label, 'day')
        need(day.endswith('-01'), 'EBP month label')
        spread, value, p = map(number, (gz, ebp, prob))
        need(p is None or 0 <= p <= 1, 'invalid source probability')
        # EBP, not GZ spread or the source model probability. Month-end is a period label.
        entries.append((observation(day[:7], 'month'), label, value, []))
    return packet(raw, 'I15', 'Federal-Reserve', 'EBP', 'percentage points', entries, through)


def parse_h10(raw, through):
    need(len(raw) <= 8_000_000, 'H10 ZIP limit')
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        need(z.namelist().count('H10_data.xml') == 1, 'H10 data member missing or duplicated')
        info = z.getinfo('H10_data.xml')
        need(info.file_size <= 35_000_000, 'H10 XML limit')
        xml = z.read(info)
    need(not re.search(br'<!\s*(DOCTYPE|ENTITY)', xml, re.I), 'XML declarations prohibited')
    root = ET.fromstring(xml)
    header = root.find(MSG+'Header')
    need(header is not None and header.findtext(MSG+'ID') == 'H10' and header.findtext(MSG+'Test') == 'false', 'H10 header mismatch')
    sender = header.find(MSG+'Sender')
    need(sender is not None and sender.get('id') == 'FRB', 'H10 sender mismatch')
    prepared = header.findtext(MSG+'Prepared')
    need(prepared is not None and dt.datetime.fromisoformat(prepared).date().isoformat() <= through, 'package timestamp invalid')
    dataset = root.find(FRB+'DataSet')
    need(dataset is not None and dataset.get('id') == 'H10', 'dataset mismatch')
    results = {}
    for series in dataset.findall(H10+'Series'):
        code = series.get('SERIES_NAME')
        if code not in FX:
            continue
        need(code not in results, 'duplicate H10 series')
        indicator, fx, desc, unit = FX[code]
        need(series.get('FX') == fx and series.get('FREQ') == '9' and series.get('UNIT') == 'Number' and series.get('UNIT_MULT') == '1' and series.get('CURRENCY') == 'NA', 'H10 definition mismatch')
        descriptions = [n.text for n in series.iter(COMMON+'AnnotationText')]
        need(desc in descriptions, 'H10 description mismatch')
        entries = []
        for obs in series.findall(FRB+'Obs'):
            label = obs.get('TIME_PERIOD', '')
            day = observation(label, 'day')
            status = obs.get('OBS_STATUS')
            value = number(obs.get('OBS_VALUE', ''))
            if status == 'ND':
                need(value == -9999, 'unexpected H10 missing code')
                value = None
            else:
                need(status == 'A' and value is not None and value > 0, 'unknown H10 status/value')
            entries.append((day, label, value, []))
        results[code] = packet(raw, indicator, 'Federal-Reserve:H10', code, unit, entries, through, prepared)
    need(set(results) == set(FX), 'H10 selected series missing')
    return [results[k] for k in FX]


def audit(root, through):
    through = observation(through, 'day')
    need(through >= START, 'invalid cutoff')
    return [parse_cboe((root/'VIX_History.csv').read_bytes(), 'VIX', through),
            parse_cboe((root/'VXN_History.csv').read_bytes(), 'VXN', through),
            parse_ebp((root/'ebp_csv.csv').read_bytes(), through),
            *parse_h10((root/'FRB_H10.zip').read_bytes(), through)]


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('root', type=Path)
    p.add_argument('--through', required=True)
    a = p.parse_args()
    print(json.dumps([{k:v for k,v in r.items() if k != 'packet'} for r in audit(a.root, a.through)], ensure_ascii=False, indent=2))
