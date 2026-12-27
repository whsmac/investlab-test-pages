"""Select only Board Z.1 FL153167005.Q from a verified current release archive."""
import csv, hashlib, io, json, re, sys, zipfile
from datetime import date

def quarter(s):
    d=date.fromisoformat(s)
    assert s[5:] in ('03-31','06-30','09-30','12-31')
    return d.year*4+d.month//3-1

def parse(path, first, last, release):
    assert quarter(last)>=quarter(first) and date.fromisoformat(release)>date.fromisoformat(last)
    with zipfile.ZipFile(path) as z:
        for name in ('csv/F4_6_s.csv','data_dictionary/F4_6_s.txt'):
            assert z.namelist().count(name)==1 and z.getinfo(name).file_size<10_000_000
        dictionary=z.read('data_dictionary/F4_6_s.txt').decode('utf-8-sig').splitlines()
        expected='FL153167005.Q\tHouseholds and nonprofit organizations; margin accounts at brokers and dealers; liability\tLine 36\tF4.6.s Other loans and advances\tMillions of dollars; amounts outstanding end of period, not seasonally adjusted'
        assert dictionary.count(expected)==1
        reader=csv.DictReader(io.StringIO(z.read('csv/F4_6_s.csv').decode('utf-8-sig')))
        assert reader.fieldnames.count('date')==reader.fieldnames.count('FL153167005.Q')==1
        rows=[]
        available=[]
        for r in reader:
            if not re.fullmatch(r'\d{4}:Q[1-4]',r['date']): continue
            year,q=r['date'].split(':Q')
            end=year+'-'+('03-31','06-30','09-30','12-31')[int(q)-1]
            raw=r['FL153167005.Q'].strip()
            if raw and raw!='ND': available.append(end)
            if first<=end<=last:
                assert re.fullmatch(r'\d+',raw) and 0<int(raw)<2**53
                rows.append([end,raw])
        assert available and max(available)==last
        assert len(rows)==quarter(last)-quarter(first)+1 and all(quarter(r[0])==quarter(first)+i for i,r in enumerate(rows))
    with open(path,'rb') as f: sha=hashlib.file_digest(f,'sha256').hexdigest()
    return {'rows':rows,'sourceSha256':sha,'releaseId':release}

if __name__=='__main__':
    print(json.dumps(parse(*sys.argv[1:]),separators=(',',':')))
