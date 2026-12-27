// Only append receipts after exact Supabase JSONB readback. Metadata, never observations or owner ids.
// Receipt fields: same as official-gap key manifest plus recurring:true, retrievedOn, releaseId.
// Keep this list append-only and use expected HEAD for GitHub ref updates.
export const RECURRING_RECEIPTS=Object.freeze([
  {
    "id": "pce_headline",
    "key": "phase15_rec_pce_headline_SA_20261227_e98bb9a68a3a79c6",
    "series": "DPCERG",
    "variant": "SA",
    "count": 48,
    "missing": 0,
    "first": "2022-12",
    "last": "2026-11",
    "sha": "476bda2c461fef48643f218ffc83bb29a8f3f7eee2d1c44f9cf63fb9fd821690",
    "rowsSha": "e98bb9a68a3a79c640b23e7b63436a9a91ff1947379e87567e61120102e11bba",
    "url": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
    "publishedOn": "2026-12-23",
    "collectedAt": "2026-12-27T00:59:45.445Z",
    "hashKind": "original-response-bytes",
    "recurring": true,
    "retrievedOn": "2026-12-27",
    "releaseId": "2026-12-23"
  },
  {
    "id": "pce_core",
    "key": "phase15_rec_pce_core_SA_20261227_96cc9f36fdbc6311",
    "series": "DPCCRG",
    "variant": "SA",
    "count": 48,
    "missing": 0,
    "first": "2022-12",
    "last": "2026-11",
    "sha": "476bda2c461fef48643f218ffc83bb29a8f3f7eee2d1c44f9cf63fb9fd821690",
    "rowsSha": "96cc9f36fdbc63111aabf4055c9c7c928268bfba8df0856778f238a8ad3579c4",
    "url": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
    "publishedOn": "2026-12-23",
    "collectedAt": "2026-12-27T00:59:45.445Z",
    "hashKind": "original-response-bytes",
    "recurring": true,
    "retrievedOn": "2026-12-27",
    "releaseId": "2026-12-23"
  }
]);
