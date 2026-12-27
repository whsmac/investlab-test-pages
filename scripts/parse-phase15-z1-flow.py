"""Select only exact Z.1 signed net acquisition series, quarterly SAAR in USD millions."""
import csv, hashlib, io, json, re, sys, zipfile
from datetime import date

SPECS = {
    'retail_buying': ('S1M_t','FA153064105.Q','Households and nonprofit organizations','32','S1M.t Households and nonprofit organizations'),
    'pension_buying': ('S129_t','FA593064105.Q','Pension funds','16','S129.t Private and public pension funds'),
    'institutional_buying': ('S12_t','FA793064105.Q','Domestic financial sectors','24','S12.t Domestic financial sectors'),
}
def ordinal(s):
    d=date.fromisoformat(s)
    assert s[5:] in ('03-31','06-30','09-30','12-31')
    return d.year*4+d.month//3-1

def parse(path, first, last, release):
    assert ordinal(last)>=ordinal(first) and date.fromisoformat(release)>date.fromisoformat(last)
    result={}
    with zipfile.ZipFile(path) as z:
        for id,(table,series,sector,line,title) in SPECS.items():
            paths=('csv/'+table+'.csv','data_dictionary/'+table+'.txt')
            for name in paths:
                assert z.namelist().count(name)==1 and z.getinfo(name).file_size<10_000_000
            expected='\t'.join((series,sector+'; corporate equities; asset','Line '+line,title,'Millions of dollars; transactions at a seasonally adjusted annual rate'))
            assert z.read(paths[1]).decode('utf-8-sig').splitlines().count(expected)==1
            reader=csv.DictReader(io.StringIO(z.read(paths[0]).decode('utf-8-sig')))
            assert reader.fieldnames.count('date')==reader.fieldnames.count(series)==1
            rows=[]; available=[]
            for r in reader:
                if not re.fullmatch(r'\d{4}:Q[1-4]',r['date']): continue
                year,q=r['date'].split(':Q')
                end=year+'-'+('03-31','06-30','09-30','12-31')[int(q)-1]
                raw=r[series].strip()
                if raw and raw!='ND': available.append(end)
                if first<=end<=last:
                    assert re.fullmatch(r'-?\d+',raw) and abs(int(raw))<2**53
                    rows.append([end,raw])
            assert available and max(available)==last
            assert len(rows)==ordinal(last)-ordinal(first)+1 and all(ordinal(r[0])==ordinal(first)+i for i,r in enumerate(rows))
            result[id]=rows
    with open(path,'rb') as f: sha=hashlib.file_digest(f,'sha256').hexdigest()
    return {'items':result,'sourceSha256':sha,'releaseId':release}

if __name__=='__main__':
    print(json.dumps(parse(*sys.argv[1:]),separators=(',',':')))
