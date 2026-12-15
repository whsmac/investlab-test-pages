import datetime as dt
import io
import csv
import unittest
from phase2_a01_liquidity_reproduce import monthly, growth, compare, review, credit_profile, joint_liquidity
from phase2_direct_csv import PROFILES

def fixture(profile, observations):
    _,_,code,desc,unit,mult,currency,_=profile
    rows=[['Series Description',desc],['Unit:',unit],['Multiplier:',str(mult)],['Currency:',currency],
          ['Unique Identifier:',code],['Time Period',code.split('/')[-1]],*observations]
    out=io.StringIO();csv.writer(out).writerows(rows);return out.getvalue().encode()
class TestReproduce(unittest.TestCase):
    def test_cutoff_and_prior_year(self):
        p=PROFILES['I01']
        raw=fixture(p,[['1999-12','50'],['2000-01','100'],*[[f'2000-{m:02d}',str(100+m)] for m in range(2,13)],['2001-01','120']])
        rows=monthly(raw,p,'2001-01-31')
        self.assertNotIn('1999-12',rows)
        self.assertEqual(list(growth(rows)),['2001-01'])
        self.assertAlmostEqual(growth(rows)['2001-01'],20)
        with self.assertRaises(ValueError): monthly(raw,p,'2000-12-31')
    def test_weekly_and_metadata_guards(self):
        p=credit_profile('B1001NCBA')
        raw=fixture(p,[['2000-01-05','100'],['2000-01-12','101'],['2000-01-19','102']])
        self.assertEqual(monthly(raw,p,'2000-01-31')['2000-01'],('2000-01-19',102))
        for observations in [[['2000-01-05','100'],['2000-01-19','102']],[['2000-01-06','100']],[['2000-01-05','0']],[['2000-01-05','']]]:
            with self.assertRaises(ValueError):monthly(fixture(p,observations),p,'2000-01-31')
        with self.assertRaises(ValueError):monthly(raw,credit_profile('B1020NCBA'),'2000-01-31')
    def test_pairing_and_denominators(self):
        months=[f'{2000+i//12}-{1+i%12:02d}' for i in range(60)]
        a={m:(m+'-01',100+i+i*i*.03) for i,m in enumerate(months)}
        b={m:(m+'-05',200+i*2+i*i*.06) for i,m in enumerate(months)}
        r=compare(a,b)
        self.assertEqual(r['full']['n'],48);self.assertEqual(r['recent']['n'],36)
        self.assertEqual(r['full']['directionCounts'],[48,0,0,0,0])
        self.assertAlmostEqual(r['full']['pearson'],1)
        self.assertEqual(r['latest']['otherLagDate'],'2003-12-05')
        with self.assertRaises(ValueError):compare(dict(list(a.items())[:12]),b)
        with self.assertRaises(ValueError):review(None,'2026-12-15')
    def test_joint_window_and_slowdown(self):
        months=[f'{2000+i//12}-{1+i%12:02d}' for i in range(60)]
        positive={m:(m+'-01',100+i) for i,m in enumerate(months)}
        negative={m:(m+'-01',1000-i) for i,m in enumerate(months)}
        data={'M2':positive,'FED_ASSETS':negative,'B1001NCBA':negative}
        r=joint_liquidity(data)
        self.assertEqual(r['full']['negativeCountHistogram'],[0,0,48,0])
        self.assertEqual(r['recent']['negativeCountHistogram'],[0,0,36,0])
        self.assertEqual(r['recent']['episodes'],[{'first':'2002-01','last':'2004-12','months':36,'touchesWindowStart':True,'touchesWindowEnd':True}])
        self.assertEqual(r['recent']['allThreeGrowthRatesSlowed'],35)
        self.assertEqual(r['recent']['changePairs'],35)
        self.assertIsNone(r['riskScore'])
        self.assertFalse(r['modelEligible'])
        gap=dict(negative);del gap['2003-02']
        with self.assertRaises(ValueError):joint_liquidity({**data,'FED_ASSETS':gap})
if __name__=='__main__':unittest.main()
