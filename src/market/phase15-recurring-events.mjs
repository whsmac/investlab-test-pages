// Metadata-only execution evidence; no observations, owner/session ids or raw errors.
// 2026-12-27 direct dated H.4.1 URL returned HTTP 404; current page did not establish 12/23 observation.
export const RECURRING_EVENTS=Object.freeze([
 Object.freeze({group:'h41',checkedOn:'2026-12-27',at:null,status:'failed',reason:'official-release-unconfirmed',releaseId:'2026-12-24',sourceUrl:'https://www.federalreserve.gov/releases/h41/20261224/'}),
 Object.freeze({group:'pce',checkedOn:'2026-12-27',at:'2026-12-27T01:04:58.720Z',status:'success',reason:'official-release-exact-readback',releaseId:'2026-12-23',sourceUrl:'https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx'}),
 Object.freeze({"group":"ppi","itemId":"ppi_core","checkedOn":"2026-12-27","at":"2026-12-27T06:31:50.956Z","status":"success","reason":"official-release-exact-readback","releaseId":"2026-12-15","sourceUrl":"https://api.bls.gov/publicAPI/v1/timeseries/data/"}),
 Object.freeze({"group":"crypto-fng","itemId":"fear_greed","variant":"primary","checkedOn":"2026-12-27","at":"2026-12-27T06:37:18.145Z","status":"success","reason":"official-release-exact-readback","releaseId":"2026-12-27","sourceUrl":"https://api.alternative.me/fng/?limit=1097"}),
  Object.freeze({"group":"nyfed-sofr","itemId":"sofr","variant":"primary","checkedOn":"2026-12-27","at":"2026-12-27T09:37:19.995Z","status":"success","reason":"official-release-exact-readback","releaseId":"2026-12-23","sourceUrl":"https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2023-12-27&endDate=2026-12-27&type=rate"})
]);
