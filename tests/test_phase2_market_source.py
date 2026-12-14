import io
import sys
import unittest
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import phase2_market_source as m

THROUGH = '2020-03-31'


def h10_fixture(missing=None, bad_status=False, bad_metadata=False):
    root = ET.Element(m.MSG+'MessageGroup')
    header = ET.SubElement(root, m.MSG+'Header')
    for k, v in [('ID','H10'),('Test','false'),('Prepared','2020-03-20T15:31:26')]:
        ET.SubElement(header, m.MSG+k).text = v
    ET.SubElement(header, m.MSG+'Sender', id='FRB')
    dataset = ET.SubElement(root, m.FRB+'DataSet', id='H10')
    for code, (i, fx, desc, unit) in m.FX.items():
        if code == missing:
            continue
        s = ET.SubElement(dataset, m.H10+'Series', SERIES_NAME=code, FX=fx, FREQ='9',
                          UNIT='Number', UNIT_MULT='1000' if bad_metadata else '1', CURRENCY='NA')
        ET.SubElement(s, m.COMMON+'AnnotationText').text = desc
        ET.SubElement(s, m.FRB+'Obs', TIME_PERIOD='2020-01-02', OBS_STATUS='A', OBS_VALUE='100')
        ET.SubElement(s, m.FRB+'Obs', TIME_PERIOD='2020-01-03',
                      OBS_STATUS='A' if bad_status else 'ND', OBS_VALUE='-9999')
    b = io.BytesIO()
    with zipfile.ZipFile(b,'w') as z:
        z.writestr('H10_data.xml', ET.tostring(root))
    return b.getvalue()


class MarketSourceTests(unittest.TestCase):
    def test_cboe_pre2000_and_flagged_record(self):
        raw = b'DATE,OPEN,HIGH,LOW,CLOSE\n12/31/1999,10,11,9,10\n01/03/2000,10,12,9,11\n01/04/2000,19,12,9,11\n'
        r = m.parse_cboe(raw,'VIX',THROUGH)
        self.assertEqual((r['rows'],r['excludedBefore2000'],r['flagged']),(2,1,1))
        self.assertEqual(r['packet'][1]['qualityFlags'],['ohlc-inconsistent'])
        self.assertEqual(r['packet'][1]['value'],11)
        self.assertFalse(r['packet'][1]['modelEligible'])
        self.assertEqual(m.parse_cboe(raw,'VXN',THROUGH)['indicatorId'],'I11')

    def test_cboe_rejects_duplicate_future_bad_values(self):
        header=b'DATE,OPEN,HIGH,LOW,CLOSE\n'
        for data in [b'01/03/2000,10,11,9,10\n01/03/2000,10,11,9,10\n',
                     b'04/01/2020,10,11,9,10\n',
                     b'01/03/2000,10,11,9,-1\n']:
            with self.subTest(data=data), self.assertRaises(ValueError):
                m.parse_cboe(header+data,'VIX',THROUGH)

    def test_ebp_negative_value_not_probability(self):
        raw=b'date,gz_spread,ebp,est_prob\n2020-02-01,1.2,-0.5,0.2\n2020-03-01,1.4,0.3,0.9\n'
        r=m.parse_ebp(raw,THROUGH)
        self.assertEqual(r['packet'][0]['value'],-0.5)
        self.assertEqual(r['packet'][0]['sourcePeriod'],'2020-02-01')
        self.assertEqual(r['packet'][0]['observationDate'],'2020-02-29')
        for x in r['packet']:
            self.assertIsNone(x['availableAt'])
            self.assertIsNone(x['publishedAt'])
            self.assertFalse(x['firstAvailableVerified'])
            self.assertFalse(x['rightsVerified'])
            self.assertFalse(x['modelEligible'])
        with self.assertRaises(ValueError):
            m.parse_ebp(raw.replace(b'0.9',b'1.9'),THROUGH)

    def test_h10_keeps_currencies_separate_and_nd_missing(self):
        r=m.parse_h10(h10_fixture(),THROUGH)
        self.assertEqual(len(r),4)
        self.assertEqual(len({x['sourceId'] for x in r}),4)
        self.assertEqual([x['indicatorId'] for x in r],['I28','I29','I29','I29'])
        self.assertEqual([x['unit'] for x in r],['index','USD/EUR','JPY/USD','KRW/USD'])
        for x in r:
            self.assertEqual(x['missing'],1)
            self.assertIsNone(x['packet'][1]['value'])
            self.assertIsNone(x['packet'][0]['availableAt'])
            self.assertEqual(x['packagePrepared'],'2020-03-20T15:31:26')
            self.assertFalse(x['vintageVerified'])

    def test_h10_rejects_wrong_schema_missing_series_and_unknown_status(self):
        for raw in [h10_fixture(missing='RXI_N.B.KO'), h10_fixture(bad_status=True), h10_fixture(bad_metadata=True)]:
            with self.assertRaises(ValueError):
                m.parse_h10(raw,THROUGH)

    def test_h10_rejects_entity_declarations(self):
        b=io.BytesIO()
        with zipfile.ZipFile(b,'w') as z:
            z.writestr('H10_data.xml',b'<!DOCTYPE a [<!ENTITY e "bad">]><a>&e;</a>')
        with self.assertRaises(ValueError):
            m.parse_h10(b.getvalue(),THROUGH)


if __name__ == '__main__':
    unittest.main()
