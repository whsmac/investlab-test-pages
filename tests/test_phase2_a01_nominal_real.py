import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_a01_nominal_real import compare
from phase2_treasury_extension import NOMINAL_NEW, REAL

def raw(header, rows):
    return (','.join(header)+'\n'+'\n'.join(','.join(row) for row in rows)+'\n').encode()

def nominal(date,two,ten):
    row=['4.00']*len(NOMINAL_NEW);row[0]=date;row[NOMINAL_NEW.index('2 yr')]=two;row[NOMINAL_NEW.index('10 yr')]=ten;return row

def real(date,ten):
    row=['2.00']*len(REAL);row[0]=date;row[REAL.index('10 yr')]=ten;return row

class NominalReal(unittest.TestCase):
    def test_exact_date_units_gap_and_change_identity(self):
        n=raw(NOMINAL_NEW,[nominal('01/02/2026','3.00','4.00'),nominal('01/05/2026','3.05','4.10'),nominal('01/06/2026','3.05','4.10'),nominal('01/07/2026','3.00','4.00'),nominal('01/14/2026','3.00','4.00')])
        r=raw(REAL,[real('01/02/2026','2.00'),real('01/05/2026','2.15'),real('01/06/2026','N/A'),real('01/07/2026','1.90'),real('01/14/2026','1.95')])
        o=compare(n,r,r,'2026-01-01','2026-01-31')
        self.assertEqual(o['coverage']['commonNumericDates'],4)
        self.assertEqual(o['coverage']['adjacentChangePairs'],1)
        self.assertEqual(o['coverage']['excludedAdjacentPairs'],3)
        self.assertEqual(o['levels']['nominalMinusReal10y']['firstBp'],200)
        self.assertEqual(o['levels']['nominalMinusReal10y']['lastBp'],205)
        self.assertEqual(o['dailyChangeDescription']['sameNonzeroDirection'],1)
        self.assertTrue(o['arithmeticIdentityVerified'])
        self.assertIsNone(o['actualInflationExpectation'])
        self.assertFalse(o['modelEligible'])
    def test_duplicate_mismatch_and_reject_scope_or_precision(self):
        n=raw(NOMINAL_NEW,[nominal('01/02/2026','3.00','4.00')])
        r=raw(REAL,[real('01/02/2026','2.00')])
        dup=raw(REAL,[real('01/02/2026','2.01')])
        o=compare(n,r,dup,'2026-01-01','2026-01-31')
        self.assertEqual(o['duplicateReview']['mismatching10yValues'],1)
        self.assertIsNone(o['dailyChangeDescription']['nominal10yReal10yPearson'])
        self.assertFalse(o['duplicateReview']['renderedTextIdentical'])
        with self.assertRaises(ValueError):compare(n,r,r,'1999-01-01','2026-01-31')
        with self.assertRaises(ValueError):compare(n,raw(REAL,[real('01/02/2026','2.001')]),r,'2026-01-01','2026-01-31')

if __name__=='__main__':unittest.main()
