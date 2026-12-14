import csv
import io
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import phase2_direct_csv as d


def csv_bytes(rows):
    buf = io.StringIO(newline='')
    csv.writer(buf).writerows(rows)
    return buf.getvalue().encode('utf-8')


def fed_rows(profile, data):
    _, _, code, desc, unit, factor, currency, _ = profile
    return [['Series Description', desc], ['Unit:', unit], ['Multiplier:', str(factor)], ['Currency:', currency], ['Unique Identifier: ', code], ['Time Period', code.split('/')[-1]], *data]


class DirectCSVTests(unittest.TestCase):
    def test_month_native_units_and_leap_year(self):
        p = d.PROFILES['I01']
        self.assertEqual(d.parse(csv_bytes(fed_rows(p, [['2000-02', '10.5'], ['2000-03', '']])), p), [('2000-02-29', '2000-02', 10.5), ('2000-03-31', '2000-03', None)])

    def test_exact_identifier_and_metadata(self):
        p = d.PROFILES['I01']
        for i, bad in [(0, 'M2; Not seasonally adjusted'), (1, 'Percent'), (2, '1000000'), (3, 'EUR'), (4, 'H6/H6_M2/M2_N.M'), (5, 'M2_N.M')]:
            r = fed_rows(p, [['2000-01', '10']])
            r[i][1] = bad
            with self.subTest(row=i), self.assertRaises(ValueError):
                d.parse(csv_bytes(r), p)

    def test_transposed_ip(self):
        p = d.PROFILES['I20']
        _, _, code, desc, unit, factor, currency, _ = p
        r = [['Descriptions:', 'Unit:', 'Multiplier:', 'Currency:', 'Unique Identifier:', 'Series Name:', '2000-01', '2000-02'], [desc, unit, str(factor), currency, code, code.split('/')[-1], '99.5', '100']]
        self.assertEqual(d.parse(csv_bytes(r), p)[1], ('2000-02-29', '2000-02', 100))
        r[1][1] = 'Index:_2017_100'
        with self.assertRaises(ValueError):
            d.parse(csv_bytes(r), p)

    def test_nominal_real_distinct_and_negative_allowed(self):
        r = csv_bytes([d.REAL, ['01/02/2003', '1', '2', '-0.5', '', '']])
        self.assertEqual(d.parse(r, d.PROFILES['I09']), [('2003-01-02', '01/02/2003', -0.5)])
        with self.assertRaises(ValueError):
            d.parse(r, d.PROFILES['I08'])

    def test_reject_duplicates_bad_dates_and_numbers(self):
        p = d.PROFILES['I01']
        for data in [[['2000-01', '1'], ['2000-01', '2']], [['2000-02', '1'], ['2000-01', '2']], [['2000-13', '1']], [['2000-01', 'NaN']], [['2000-01', '1e999']]]:
            with self.subTest(data=data), self.assertRaises(ValueError):
                d.parse(csv_bytes(fed_rows(p, data)), p)

    def test_split_file_merge_cutoff_and_unverified_gates(self):
        p = list(d.PROFILES['I03'])
        p[1] = ('a.csv', 'b.csv')
        p = tuple(p)
        with tempfile.TemporaryDirectory() as tmp, patch.object(d, 'PROFILES', {'I03': p}):
            root = Path(tmp)
            (root/'a.csv').write_bytes(csv_bytes(fed_rows(p, [['1999-12-29', '10'], ['2000-01-05', '20']])))
            (root/'b.csv').write_bytes(csv_bytes(fed_rows(p, [['2000-01-05', '20'], ['2000-01-12', '']])))
            report = d.audit(root, '2000-01-12')[0]
            self.assertEqual((report['rows'], report['missing'], report['excludedBefore2000']), (2, 1, 1))
            self.assertEqual(len(report['packet'][0]['versionId'].split('+')), 2)
            self.assertTrue(all(x['publishedAt'] is None and x['availableAt'] is None and x['firstAvailableVerified'] is False and x['rightsVerified'] is False and x['modelEligible'] is False for x in report['packet']))
            with self.assertRaises(ValueError):
                d.audit(root, '2000-01-11')
            (root/'b.csv').write_bytes(csv_bytes(fed_rows(p, [['2000-01-05', '21']])))
            with self.assertRaises(ValueError):
                d.audit(root, '2000-01-12')

# Include additional offline tests in the existing CI discovery target.
from test_phase2_treasury_extension import TreasuryExtensionTests

from test_phase2_credit_archive_inventory import CreditArchiveInventoryTests

from test_phase2_dated_edition_review import DatedEditionReviewTests

from test_phase2_bls_response_review import BLSResponseReviewTests

from test_phase2_sec_archive_review import SECArchiveReviewTests

from test_phase2_institution_evidence_review import InstitutionEvidenceReviewTests

from test_phase2_cftc_tff_review import CFTCTFFReviewTests

from test_phase2_sector_recovery_review import SectorRecoveryTests

if __name__ == '__main__':
    unittest.main()
