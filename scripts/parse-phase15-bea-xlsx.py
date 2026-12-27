"""Private BEA Table 2.8.4 monthly source parser. Stdlib only, no network.
Usage: python parse-phase15-bea-xlsx.py section2.xlsx YYYY-MM YYYY-MM YYYY-MM-DD
Only two approved rows and bounded month window are emitted.
"""
import datetime as dt
import hashlib
import json
import re
import sys
from decimal import Decimal
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile
from io import BytesIO

def parse(path, first, last, published):
    raw = Path(path).read_bytes()
    if len(raw) > 35*1024*1024:
        raise ValueError('file size')
    a, b = [dt.date.fromisoformat(d+'-01') for d in (first,last)]
    pub = dt.date.fromisoformat(published)
    if a>b or (b.year-a.year)*12+b.month-a.month>59 or b>=pub.replace(day=1):
        raise ValueError('month range')
    with ZipFile(BytesIO(raw)) as z:
        def read(name, limit=25*1024*1024):
            if z.getinfo(name).file_size>limit: raise ValueError('entry size')
            return ET.fromstring(z.read(name))
        strings=[''.join(t.text or '' for t in e.findall('.//{*}t')) for e in read('xl/sharedStrings.xml').findall('{*}si')]
        sheet=[s for s in read('xl/workbook.xml').findall('.//{*}sheet') if s.get('name')=='T20804-M']
        if len(sheet)!=1: raise ValueError('table')
        rid=sheet[0].get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id')
        target=[e.get('Target') for e in read('xl/_rels/workbook.xml.rels') if e.get('Id')==rid]
        if len(target)!=1 or not re.fullmatch(r'/?(?:xl/)?worksheets/sheet[0-9]+\.xml',target[0]): raise ValueError('sheet path')
        name=target[0].lstrip('/')
        if not name.startswith('xl/'): name='xl/'+name
        cells={}
        for row in read(name).findall('.//{*}row'):
            number=int(row.get('r'))
            if number not in (1,2,4,5,8,9,34): continue
            for c in row.findall('{*}c'):
                v=c.findtext('{*}v')
                if v is None: continue
                if c.find('{*}f') is not None: raise ValueError('formula')
                if c.get('t')=='s': v=strings[int(v)]
                elif c.get('t') not in (None,'n'): raise ValueError('cell type')
                cells[c.get('r')]=v
        if cells.get('A1')!='Table 2.8.4. Price Indexes for Personal Consumption Expenditures by Major Type of Product, Monthly' or cells.get('A2')!='[Index numbers, 2017=100; seasonally adjusted]' or cells.get('A4')!='Bureau of Economic Analysis' or cells.get('A5')!=f'Data published {pub.strftime("%B")} {pub.day}, {pub.year}':
            raise ValueError('definition/edition changed')
        if (cells.get('A9'),cells.get('B9','').strip(),cells.get('C9'))!=('1','Personal consumption expenditures (PCE)','DPCERG') or (cells.get('A34'),cells.get('B34','').strip(),cells.get('C34'))!=('25','PCE excluding food and energy\\4\\','DPCCRG'):
            raise ValueError('series definition changed')
        dates={}
        for k,v in cells.items():
            if re.fullmatch(r'[A-Z]+8',k) and re.fullmatch(r'\d{4}M(?:0[1-9]|1[0-2])',v):
                d=v.replace('M','-')
                if d in dates: raise ValueError('duplicate month')
                dates[d]=k[:-1]
        req=[]
        cursor=a
        while cursor<=b:
            req.append(cursor.strftime('%Y-%m'))
            cursor=dt.date(cursor.year+(cursor.month==12),cursor.month%12+1,1)
        if max(dates)!=last or any(m not in dates for m in req): raise ValueError('missing/latest month')
        result={}
        for id,n in [('pce_headline',9),('pce_core',34)]:
            res=[]
            for m in req:
                value=cells.get(dates[m]+str(n),'')
                if not re.fullmatch(r'\d+(?:\.\d+)?',value) or Decimal(value)<=0: raise ValueError('missing/invalid level')
                res.append([m,value])
            result[id]=res
        return {'sourcePublishedOn':published,'sourceSha256':hashlib.sha256(raw).hexdigest(),'sourceHashKind':'original-response-bytes','rows':result}
if __name__=='__main__':
    try:
        print(json.dumps(parse(*sys.argv[1:]),separators=(',',':')))
    except Exception:
        sys.exit('BEA source blocked: inspect private file definition and publication metadata')
