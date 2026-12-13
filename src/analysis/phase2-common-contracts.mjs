// Phase 2 common contracts, requirements 05,18,20,22,23,24,27.
// Pure helpers only. Availability must come from verified source vintage metadata.
// A passing gate is necessary, not sufficient, for model use.
export function researchPeriodLabel(sessions) {
  const labels = {5:"1주",10:"2주",20:"1개월",60:"3개월",120:"6개월",240:"1년"};
  return Number.isInteger(sessions) && Object.hasOwn(labels,sessions) ? labels[sessions] : null;
}

export function normalizeResearchIndex(symbol) {
  if (typeof symbol !== "string") return null;
  const key=symbol.trim().toUpperCase();
  if (["NDX","^NDX","NASDAQ100","NASDAQ 100","나스닥100","나스닥 100"].includes(key)) return "NDX";
  if (["SPX","^GSPC","S&P500","S&P 500"].includes(key)) return "SPX";
  return null;
}

export function parseResearchInstant(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
  const d=value.slice(0,10), h=Number(value.slice(11,13)), m=Number(value.slice(14,16)), s=Number(value.slice(17,19));
  const midnight=Date.parse(d+"T00:00:00Z");
  if (!Number.isFinite(midnight) || new Date(midnight).toISOString().slice(0,10)!==d || h>23 || m>59 || s>59) return null;
  const t=Date.parse(value);
  return Number.isFinite(t)?t:null;
}

export function researchAvailability(record, asOf) {
  const cutoff=parseResearchInstant(asOf);
  if(cutoff===null)return {eligible:false,reason:"invalid-cutoff"};
  const available=parseResearchInstant(record?.availableAt);
  if(available===null)return {eligible:false,reason:"unknown-availability"};
  if(available>cutoff)return {eligible:false,reason:"future-availability"};
  if(record?.publishedAt!=null){
    const published=parseResearchInstant(record.publishedAt);
    if(published===null || published>available)return {eligible:false,reason:"invalid-publication"};
  }
  return {eligible:true,reason:"available"};
}
