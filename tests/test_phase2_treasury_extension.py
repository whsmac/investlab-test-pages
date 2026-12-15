import csv, io, json, sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_treasury_extension import NOMINAL, NOMINAL_NEW, REAL, review_treasury_candidates, policy_samples_as_of, review_macro_event_windows

def make(header,date,vals):
    row=['']*len(header);row[0]=date
    for k,v in vals.items():row[header.index(k)]=v
    buf=io.StringIO(newline='');csv.writer(buf).writerows([header,row]);return buf.getvalue().encode()

class TreasuryExtensionTests(unittest.TestCase):
    def test_new_and_old_headers_overlap_and_no_value_export(self):
        a=make(NOMINAL,'01/02/2024',{'2 yr':'3.123','10 yr':'4.123'})
        b=make(NOMINAL_NEW,'01/02/2024',{'2 yr':'3.123','10 yr':'4.123'})
        c=make(NOMINAL_NEW,'01/02/2025',{'2 yr':'N/A','10 yr':'4'})
        r=review_treasury_candidates([a,b,c],'nominal','2024-01-01','2025-12-31',local_review_confirmed=True)
        self.assertEqual(r['uniqueRows'],2);self.assertEqual(r['identicalOverlapRows'],1)
        self.assertEqual(r['years']['2025']['missingBySeries'],[1,0]);self.assertNotIn('3.123',json.dumps(r))
        self.assertFalse(r['modelEligible']);self.assertFalse(r['firstAvailableVerified'])
    def test_official_annual_full_month_header(self):
        full=NOMINAL[:2]+['1.5 month']+NOMINAL[2:]
        raw=make(full,'01/02/2026',{'2 yr':'3.47','10 yr':'4.19'})
        r=review_treasury_candidates([raw],'nominal','2026-01-01','2026-12-14',local_review_confirmed=True)
        self.assertEqual(r['uniqueRows'],1)
        self.assertEqual(r['years']['2026']['missingBySeries'],[0,0])
        with self.assertRaises(ValueError):
            review_treasury_candidates([make(NOMINAL[:2]+['1.5 year']+NOMINAL[2:],'01/02/2026',{'2 yr':'3.47','10 yr':'4.19'})],'nominal','2026-01-01','2026-12-14',local_review_confirmed=True)
    def test_fail_conflicts_scope_and_curve_mismatch(self):
        a=make(NOMINAL,'01/02/2024',{'2 yr':'3','10 yr':'4'})
        b=make(NOMINAL_NEW,'01/02/2024',{'2 yr':'2','10 yr':'4'})
        real=make(REAL,'01/02/2024',{'10 yr':'-0.5'})
        def run(files,kind='nominal',end='2024-12-31'):
            return review_treasury_candidates(files,kind,'2024-01-01',end,local_review_confirmed=True)
        for files,kind,end in [([a,b],'nominal','2024-12-31'),([real],'nominal','2024-12-31'),([a],'nominal','2024-01-01')]:
            with self.assertRaises(ValueError):run(files,kind,end)
        self.assertEqual(run([real],'real')['uniqueRows'],1)
        with self.assertRaises(ValueError):review_treasury_candidates([a],'nominal','2024-01-01','2024-12-31')
    def test_official_sample_metadata_as_of_not_effective(self):
        # Public facts are separately documented; only invented records exercise engine behavior.
        packet={'format':'INVESTLAB_FOMC_SOURCE_SAMPLES_V1','historyComplete':False,'firstAvailableIndependentlyVerified':False,'calendarVerified':False,'modelEligible':False,'records':[{'publishedAt':'2024-01-03T14:00:00-05:00','effectiveDate':'2024-01-04','action':'cut','lowerPct':2,'upperPct':2.25,'changeBp':-25,'statementUrl':'https://www.federalreserve.gov/example','effectiveDateSource':'https://www.federalreserve.gov/example2'}]}
        self.assertEqual(policy_samples_as_of(packet,'2024-01-03T13:59:59-05:00')['records'],[])
        r=policy_samples_as_of(packet,'2024-01-03T14:00:00-05:00')
        self.assertFalse(r['records'][0]['effectiveByCutoff']);self.assertFalse(r['historyComplete'])
        self.assertTrue(policy_samples_as_of(packet,'2024-01-04T10:00:00-05:00')['records'][0]['effectiveByCutoff'])
    def test_real_reference_catalog_structure_only(self):
        p=json.loads((Path(__file__).resolve().parents[1]/'docs/phase2/fomc-source-samples-20261215.json').read_text())
        self.assertEqual(len(p['records']),7)
        self.assertFalse(p['historyComplete']);self.assertFalse(p['modelEligible'])
        self.assertEqual(p['records'][-1]['action'],'hold')

    def test_release_window_alignment_respects_close_cutoff_and_overlap(self):
        policy={'format':'INVESTLAB_FOMC_SOURCE_SAMPLES_V1','historyComplete':False,'firstAvailableIndependentlyVerified':False,'calendarVerified':False,'modelEligible':False,'records':[]}
        def event(key,time):
            return {'id':key,'kind':'cpi','publishedAt':time,'referencePeriod':'2024-06','sourceUrl':'https://www.bls.gov/news.release/archives/cpi_test.htm','action':None,'changeBp':None,'effectiveDate':None,'effectiveDateSource':None}
        packet={'format':'INVESTLAB_MACRO_RELEASE_SAMPLES_V1','historyComplete':False,'firstAvailableVerified':False,'modelEligible':False,'records':[event('before','2024-07-02T08:30:00-04:00'),event('during','2024-07-03T12:00:00-04:00'),event('equal','2024-07-03T13:00:00-04:00'),event('after','2024-07-03T14:00:00-04:00'),event('holiday','2024-07-04T12:00:00-04:00'),event('future','2024-07-08T08:30:00-04:00')]}
        c={'start':'2024-07-01','end':'2024-07-08','calendarVerified':False,'sessions':[{'date':d,'openAt':d+'T09:30:00-04:00','closeAt':d+'T'+cl+'-04:00'} for d,cl in [('2024-07-01','16:00:00'),('2024-07-02','16:00:00'),('2024-07-03','13:00:00'),('2024-07-05','16:00:00'),('2024-07-08','16:00:00')]]}
        args=(policy,packet,{'NDX':c,'SPX':c},'2024-07-05T12:00:00-04:00')
        r=review_macro_event_windows(*args,horizons=(1,2),local_review_confirmed=True)
        by={x['id']:x['windows']['NDX'] for x in r['rows']}
        self.assertEqual(by['before']['phase'],'before-open');self.assertEqual(by['before']['priorCloseDate'],'2024-07-01');self.assertEqual(by['before']['horizonDates'],{'1':'2024-07-03','2':None})
        self.assertEqual(by['during']['phase'],'during-session');self.assertEqual(by['equal']['status'],'release-at-close-ambiguous')
        self.assertEqual(by['after']['phase'],'after-close');self.assertEqual(by['holiday']['phase'],'non-session-date')
        self.assertEqual(by['after']['status'],'pending-first-close');self.assertIsNone(by['after']['firstPostReleaseCloseDate'])
        self.assertIn('during',by['before']['overlappingReleaseIds']);self.assertEqual(r['excludedLaterMacroReleases'],1)
        self.assertIsNone(r['actualReturns']);self.assertFalse(r['modelEligible'])
        with self.assertRaises(ValueError):review_macro_event_windows(*args,horizons=(1,2))
        with self.assertRaises(ValueError):review_macro_event_windows(policy,dict(packet,records=[event('x','2024-07-02T08:30:00-04:00')]*2),args[2],args[3],local_review_confirmed=True)
        with self.assertRaises(ValueError):review_macro_event_windows(policy,packet,{'NDX':dict(c,calendarVerified=True),'SPX':c},args[3],local_review_confirmed=True)

    def test_new_macro_release_catalog_structure_only(self):
        p=json.loads((Path(__file__).resolve().parents[1]/'docs/phase2/macro-release-samples-20261215.json').read_text())
        self.assertEqual(len(p['records']),4);self.assertFalse(p['historyComplete']);self.assertFalse(p['modelEligible'])
        self.assertEqual(sorted(x['kind'] for x in p['records']),['cpi','employment','fomc','fomc'])
