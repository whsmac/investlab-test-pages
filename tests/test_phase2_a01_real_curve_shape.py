import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_a01_real_curve_shape import compare,parse_curve

HEADER='Date,5 YR,7 YR,10 YR,20 YR,30 YR\n'
def raw(rows):
    return (HEADER+'\n'.join(rows)+'\n').encode()
def src(rows,lo='2024-01-01',hi='2024-12-31',name='synthetic.csv'):
    return (name,raw(rows),lo,hi)
class RealCurve(unittest.TestCase):
    def test_archived_reverse_dates_and_recent_scope(self):
        p,m=parse_curve(raw(['12/31/24,1,2,3,4,5','1/2/24,1,2,3,4,4','12/29/23,0,1,2,3,4']),'2023-01-01','2024-12-31','2024-01-01','2024-12-31')
        self.assertEqual(m['sourceOrder'],'descending');self.assertEqual(m['outOfScopeRows'],1);self.assertEqual(p['2024-12-31'],(100,200,300,400,500));self.assertNotIn('2023-12-29',p)
    def test_complete_changes_missing_gap_and_direction_partition(self):
        a=src(['01/02/2024,1,2,3,4,5','01/03/2024,1.1,2,3.1,4,5','01/04/2024,1,N/A,3,4,5','01/05/2024,2,3,4,5,6','01/12/2024,2,3,4,5,7'])
        j=compare([a],'2024-01-01','2024-12-31')['overall'];self.assertEqual(j['completeFiveTenorRows'],4);self.assertEqual(j['adjacentPairs'],1);self.assertEqual(j['excludedMissingPairs'],2);self.assertEqual(j['excludedGapPairs'],1)
        self.assertEqual(j['jointAdjacentDirection']['level10y_up__slope30minus5_down'],1);self.assertEqual(sum(j['jointAdjacentDirection'].values()),j['adjacentPairs']);self.assertTrue(j['arithmeticIdentity']);self.assertEqual(j['levelsBp']['30yMinus5y']['changeBp'],100)
    def test_overlaps_and_invalid_inputs(self):
        a=src(['01/02/2024,1,2,3,4,5']);b=src(['01/02/2024,1,2,3,4,6'])
        self.assertEqual(compare([a,a],'2024-01-01','2024-12-31')['identicalOverlapRows'],1)
        with self.assertRaisesRegex(ValueError,'conflict'):compare([a,b],'2024-01-01','2024-12-31')
        for lines in [['01/02/2024,1,2,3,4,5','01/02/2024,1,2,3,4,5'],['01/02/2024,1,2,3,4,5','01/04/2024,1,2,3,4,5','01/03/2024,1,2,3,4,5'],['01/02/2024,1.001,2,3,4,5']]:
            with self.assertRaises(ValueError):compare([src(lines)],'2024-01-01','2024-12-31')
    def test_year_partition_and_non_model(self):
        a=src(['12/31/2024,1,2,3,4,5']);b=src(['01/02/2025,1,2,3,4,6'],'2025-01-01','2025-12-31')
        j=compare([a,b],'2024-01-01','2025-12-31');self.assertEqual(j['overall']['adjacentPairs'],1);self.assertEqual(j['byYear']['2024']['adjacentPairs'],0);self.assertEqual(j['byYear']['2025']['adjacentPairs'],0);self.assertIsNone(j['actualIndexReturns']);self.assertFalse(j['modelEligible'])
if __name__=='__main__':unittest.main()
