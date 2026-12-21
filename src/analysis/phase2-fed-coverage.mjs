// Aggregate coverage only. No values, publication dates or live database access.
import {fedSeriesLabel} from './phase2-private-source-snapshot.mjs'
const coverage={
  "H41/H41/RESPPMA_N.WW": {
    "first": "2002-12-18",
    "last": "2026-12-09",
    "count": 1252,
    "missing": 0
  },
  "H41/H41/RESPPALDP_N.WW": {
    "first": "2002-12-18",
    "last": "2026-12-09",
    "count": 1252,
    "missing": 0
  },
  "H8/H8/B1058NCBA": {
    "first": "2000-01-05",
    "last": "2026-12-02",
    "count": 1405,
    "missing": 0
  },
  "H8/H8/B1001NCBA": {
    "first": "2000-01-05",
    "last": "2026-12-02",
    "count": 1405,
    "missing": 0
  },
  "H8/H8/B1001NCBCQG": {
    "first": "2000Q1",
    "last": "2026Q3",
    "count": 107,
    "missing": 0
  },
  "G17/IP_MARKET_GROUPS/IP.B50001.S": {
    "first": "2000-01",
    "last": "2026-10",
    "count": 322,
    "missing": 0
  },
  "H10/H10/RXI_N.B.KO": {
    "first": "2000-01-03",
    "last": "2026-12-04",
    "count": 7025,
    "missing": 275
  },
  "H41/H41/RESH4R_N.WW": {
    "first": "2002-12-18",
    "last": "2026-12-09",
    "count": 1252,
    "missing": 0
  },
  "H41/H41/RESPPLLDT_N.WW": {
    "first": "2002-12-18",
    "last": "2026-12-09",
    "count": 1252,
    "missing": 0
  },
  "H10/H10/JRXWTFB_N.B": {
    "first": "2006-01-02",
    "last": "2026-12-04",
    "count": 5460,
    "missing": 215
  },
  "H10/H10/RXI$US_N.B.EU": {
    "first": "2000-01-03",
    "last": "2026-12-04",
    "count": 7025,
    "missing": 275
  },
  "H10/H10/RXI_N.B.JA": {
    "first": "2000-01-03",
    "last": "2026-12-04",
    "count": 7025,
    "missing": 275
  }
}
export function fedCoverageReview(){
 const series=Object.entries(coverage).map(([id,row])=>({id,label:fedSeriesLabel(id),...row}))
 const rows=series.reduce((sum,x)=>sum+x.count,0)
 const missing=series.reduce((sum,x)=>sum+x.missing,0)
 return {series,rows,missing,available:rows-missing,asOf:'2026-12-21',modelEligible:false}
}

