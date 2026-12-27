"""Parse only the two selected item rows of the official ECOS original CSV."""
import csv, hashlib, io, json, re, sys
from datetime import date
from pathlib import Path

def ordinal(m):
    assert re.fullmatch(r'\d{4}-(0[1-9]|1[0-2])',m)
    return int(m[:4])*12+int(m[5:])

def parse(path, first, last, release):
    assert 0<=ordinal(last)-ordinal(first)<=36 and ordinal(release[:7])-ordinal(last)==1 and date.fromisoformat(release)>date.fromisoformat(last+'-01')
    raw=Path(path).read_bytes()
    rows=list(csv.reader(io.StringIO(raw.decode('utf-8-sig'))))
    assert len(rows)==3 and rows[0][:5]==['통계표','계정코드','단위','가중치','변환']
    months=[]
    for x in rows[0][5:]:
        m=re.fullmatch(r'(\d{4})/(0[1-9]|1[0-2])( p\))?',x)
        assert m
        months.append((m[1]+'-'+m[2],'provisional' if m[3] else 'final'))
    assert len(months)==ordinal(last)-ordinal(first)+1 and all(ordinal(m)==ordinal(first)+i for i,(m,_) in enumerate(months))
    assert months[-1]==(last,'provisional') and all(p=='final' for _,p in months[:-1])
    out={}
    for r in rows[1:]:
        assert len(r)==len(rows[0]) and r[0]=='4.1.1.3. 생산자물가지수(품목별)' and r[2]=='2020=100' and r[4]=='원자료'
        assert re.fullmatch(r'\d+(\.\d+)?',r[3]) and float(r[3])>0
        id={'DRAM':'dram_price','플래시메모리':'nand_price'}[r[1].strip()]
        assert id not in out
        assert all(re.fullmatch(r'\d+(\.\d{1,2})?',x) and float(x)>0 for x in r[5:])
        out[id]=[[m,x,p] for (m,p),x in zip(months,r[5:])]
    assert len(out)==2
    return {'rowsById':out,'sourceSha256':hashlib.sha256(raw).hexdigest(),'releaseId':release}

if __name__=='__main__':
    print(json.dumps(parse(*sys.argv[1:]),separators=(',',':')))
