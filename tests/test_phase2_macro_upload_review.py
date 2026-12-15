import csv,io,json,unittest
from scripts.phase2_macro_upload_review import review,treasury,NOMINAL,REAL
def make(header,rows):
    buf=io.StringIO(newline='');csv.writer(buf).writerows([header,*rows]);return buf.getvalue().encode()
def fixtures():
    h=NOMINAL[:2]+['1.5 Month']+NOMINAL[3:]
    n=make(h,[['12/08/2026']+['4.00']*(len(h)-1),['12/09/2026']+['4.10']*(len(h)-1)])
    r=make(REAL,[['12/08/2026']+['2.00']*(len(REAL)-1),['12/09/2026']+['2.20']*(len(REAL)-1)])
    b=json.dumps({'status':'REQUEST_SUCCEEDED','message':[],'Results':{'series':[{'seriesID':'LNS14000000','data':[{'year':'2026','period':'M11','value':'4.2'},{'year':'2025','period':'M10','value':'-','footnotes':[{'code':'9'}]}]}]}}).encode()
    return n,r,b
class TestMacroUpload(unittest.TestCase):
    def test_positive_and_no_promotion(self):
        n,r,b=fixtures();x=review(n,r,b,consent=True)
        self.assertEqual((x['pairedYieldDates'],x['nominalOverlapDates'],x['nominalExtensionDates']),(2,1,1))
        self.assertEqual(x['unemploymentMissingMonths'],['2025-10'])
        self.assertEqual(x['descriptive']['inflationCompensationProxy']['change'],'-0.10')
        self.assertEqual(x['unemploymentNumericMonths'],1)
        self.assertIsNone(x['predictiveStudyResults']);self.assertFalse(x['modelEligible'])
    def test_bad_input(self):
        n,r,b=fixtures()
        for args in [(n,r,b),(n,n,b),(n,r,b.replace(b'LNS14000000',b'LNS11300000'))]:
            with self.assertRaises(ValueError):review(*args,consent=args[1]!=r or args[2]!=b)
        with self.assertRaises(ValueError):treasury(n+n.splitlines(keepends=True)[-1],'nominal')
        with self.assertRaises(ValueError):treasury(n.replace(b'12/09/2026',b'12/15/2026'),'nominal')
if __name__=='__main__':unittest.main()
