// Derived metadata only, from the three reviewed repository JSON documents; no runtime fetch or numeric observations.
export const BLS_LOCAL_METADATA = {
  "releaseSamples": {
    "format": "INVESTLAB_MACRO_RELEASE_SAMPLES_V1",
    "historyComplete": false,
    "firstAvailableVerified": false,
    "records": [
      {
        "id": "employment-2024-08",
        "kind": "employment",
        "publishedAt": "2024-09-06T08:30:00-04:00",
        "referencePeriod": "2024-08",
        "sourceUrl": "https://www.bls.gov/news.release/archives/empsit_09062024.htm",
        "action": null,
        "changeBp": null,
        "effectiveDate": null,
        "effectiveDateSource": null
      }
    ]
  },
  "alfredEvidence": {
    "format": "INVESTLAB_ALFRED_SOURCE_RELEASE_EVIDENCE_V1",
    "releases": [
      {
        "indicatorId": "I18",
        "seriesId": "UNRATE",
        "observationMonth": "2020-02",
        "sourceUrl": "https://www.bls.gov/news.release/archives/empsit_03062020.htm",
        "releaseId": "USDL-20-0379",
        "embargoUntil": "2020-03-06T08:30:00-05:00",
        "archiveReissuedDate": "2020-09-23",
        "officialRateReportedUnchanged": true,
        "firstAvailableAt": null,
        "originalBytesVerified": false,
        "matchedVintageVerified": false,
        "firstAvailableVerified": false
      },
      {
        "indicatorId": "I18",
        "seriesId": "UNRATE",
        "observationMonth": "2020-03",
        "sourceUrl": "https://www.bls.gov/news.release/archives/empsit_04032020.htm",
        "releaseId": "USDL-20-0521",
        "embargoUntil": "2020-04-03T08:30:00-04:00",
        "archiveReissuedDate": "2020-09-23",
        "officialRateReportedUnchanged": true,
        "firstAvailableAt": null,
        "originalBytesVerified": false,
        "matchedVintageVerified": false,
        "firstAvailableVerified": false
      }
    ],
    "gates": {
      "actualTimelineEligible": false
    }
  },
  "laborSources": {
    "format": "INVESTLAB_LABOR_PRICE_PRODUCTIVITY_SOURCE_REVIEW_V1",
    "sources": [
      {
        "id": "UNEMP",
        "publisher": "BLS",
        "series": "LNS14000000",
        "frequency": "monthly",
        "definition": "Seasonally adjusted unemployment rate",
        "candidateCoreId": "I18",
        "source": "https://www.bls.gov/bls/errata/cps-seasonally-adjusted-labor-force-and-unemployment-data-corrected-on-january-10-2024.htm",
        "status": "series_definition_reviewed"
      }
    ],
    "knownCorrection": {
      "source": "https://www.bls.gov/bls/errata/cps-seasonally-adjusted-labor-force-and-unemployment-data-corrected-on-january-10-2024.htm",
      "dateLabel": "2024-01-10",
      "affectedSeries": "LNS14000000",
      "note": "official correction list includes series; specific observations and first-availability not reconstructed"
    }
  }
};
