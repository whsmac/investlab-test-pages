import io,unittest,zipfile
from datetime import date,datetime,timezone
from scripts.long_risk_h41_xml import parse_xml,parse_zip,collect,SOURCE,URL
def xml(series="RESPPMA_N.WW",mult="1000000",extra="",observations=None):
    obs=observations or '<f:Obs TIME_PERIOD="2002-12-18" OBS_VALUE="900000"/><f:Obs TIME_PERIOD="2002-12-25" OBS_VALUE="910000"/>'
    return ('<root xmlns:k="urn:series" xmlns:f="urn:obs"><k:Series SERIES_NAME="OTHER" UNIT_MULT="1"><f:Obs TIME_PERIOD="junk"/></k:Series>'
            f'<k:Series SERIES_NAME="{series}" UNIT_MULT="{mult}" UNIT_MEASURE="XDC">{obs}</k:Series>{extra}</root>').encode()
def archive(raw,name="H41_data.xml"):
    f=io.BytesIO()
    with zipfile.ZipFile(f,"w") as z:z.writestr(name,raw)
    f.seek(0);return f
class H41XML(unittest.TestCase):
    def test_select_exact_and_zip(self):
        self.assertTrue(parse_zip(archive(xml()),date(2002,12,26))["full_history_candidate"])
    def test_wrong_series_unit(self):
        for raw in (xml(series="RESPPA_N.WW"),xml(mult="1000")):
            with self.assertRaises(ValueError):parse_xml(io.BytesIO(raw),date(2002,12,26))
    def test_duplicate(self):
        with self.assertRaises(ValueError):parse_xml(io.BytesIO(xml(extra='<k:Series SERIES_NAME="RESPPMA_N.WW" UNIT_MULT="1000000"/>')),date(2002,12,26))
    def test_dtd(self):
        with self.assertRaises(ValueError):parse_xml(io.BytesIO(b'<!DOCTYPE root [<!ENTITY x "1">]><root/>'),date(2002,12,26))
    def test_wrong_member(self):
        with self.assertRaises(ValueError):parse_zip(archive(xml(),"wrong.xml"),date(2002,12,26))
    def test_missing_observation(self):
        raw=xml(observations='<f:Obs TIME_PERIOD="2002-12-18" OBS_STATUS="M"/><f:Obs TIME_PERIOD="2002-12-25" OBS_VALUE="1"/>')
        self.assertFalse(parse_xml(io.BytesIO(raw),date(2002,12,26))["full_history_candidate"])
    def test_gate(self):
        p={"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{}}
        def fail(d):raise AssertionError("blocked")
        self.assertEqual(collect(p,fail,datetime(2002,12,26,tzinfo=timezone.utc))["status"],"policy_blocked")
