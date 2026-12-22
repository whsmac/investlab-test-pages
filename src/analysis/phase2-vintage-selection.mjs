import {parseResearchInstant, researchAvailability} from './phase2-common-contracts.mjs';

// D1: numeric observed series only, not future-target forecasts or event records.
// Input adapter must attest provenance independently; flags are not proof or authorization.
// This helper never grants model eligibility or alters source rows.
const text = v => typeof v === 'string' && v.trim() === v && v.length > 0;
const fields = ['seriesId','observationDate','sourceId','versionId','value','publishedAt','availableAt','evidenceRef','firstAvailableVerified'];
const key = parts => JSON.stringify(parts);
const dateOnly = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && parseResearchInstant(d+'T00:00:00Z') !== null;
const compare = (a,b) => a<b?-1:a>b?1:0;

export function selectObservationVintages(records, asOf, {includeHistory=false}={}) {
  const cutoff = parseResearchInstant(asOf);
  if (cutoff === null || !Array.isArray(records)) throw new TypeError('Invalid vintage selection input');
  const groups = new Map(), excluded = {}, selected = [], reviewGroups = [];
  const reject = (reason, count=1) => { if (count) excluded[reason]=(excluded[reason]??0)+count; };
  for (const row of records) {
    if (!row || !['seriesId','sourceId','versionId','evidenceRef'].every(k=>text(row[k])) || !dateOnly(row.observationDate)) { reject('invalid-identity'); continue; }
    if (row.firstAvailableVerified !== true) { reject('unverified-availability'); continue; }
    const gate = researchAvailability(row, asOf);
    if (!gate.eligible) { reject(gate.reason); continue; }
    if (parseResearchInstant(row.publishedAt) === null) { reject('unknown-publication'); continue; }
    if (Date.parse(row.observationDate+'T00:00:00Z') > parseResearchInstant(row.availableAt)) { reject('future-observation'); continue; }
    const g = key([row.seriesId,row.observationDate,row.sourceId]);
    const safe = Object.fromEntries(fields.map(k=>[k,row[k]]));
    safe.value = Number.isFinite(row.value) ? row.value : null;
    const valueKind = row.value === null || row.value === undefined ? 'missing-value' : Number.isFinite(row.value) ? 'numeric' : 'invalid-value';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push({row:safe,valueKind});
  }
  for (const group of groups.values()) {
    const versions = new Map();
    let conflict = false;
    let duplicateCount = 0;
    for (const {row,valueKind} of group) {
      const sig = key([valueKind,row.value,parseResearchInstant(row.publishedAt),parseResearchInstant(row.availableAt),row.evidenceRef]);
      const prev = versions.get(row.versionId);
      if (prev && prev.sig !== sig) conflict = true;
      if (prev && prev.sig === sig) duplicateCount++;
      if (!prev) versions.set(row.versionId,{sig,row,valueKind});
    }
    const {seriesId,sourceId,observationDate}=group[0].row;
    const report=status=>reviewGroups.push({seriesId,sourceId,observationDate,status,inputCount:group.length,duplicateCount});
    if (conflict) { report('conflicting-version'); reject('conflicting-version',group.length); continue; }
    const ordered = [...versions.values()].sort((a,b)=>parseResearchInstant(b.row.availableAt)-parseResearchInstant(a.row.availableAt));
    const latest = ordered[0].row, at = parseResearchInstant(latest.availableAt);
    if (ordered.filter(x=>parseResearchInstant(x.row.availableAt)===at).length>1) { report('ambiguous-latest'); reject('ambiguous-latest',group.length); continue; }
    // Retain date-level failure metadata even when a newer observation is missing.
    if (!Number.isFinite(latest.value)) { report(ordered[0].valueKind); reject('missing-or-invalid-value',group.length); continue; }
    report('numeric');
    if(includeHistory && ordered.length>1){
      // Availability order, not a claim that the earliest supplied row was the official first release.
      const history=ordered.reverse().map(x=>x.row);
      history.sort((a,b)=>parseResearchInstant(a.availableAt)-parseResearchInstant(b.availableAt)||compare(a.versionId,b.versionId));
      selected.push({...latest,history});
    }else selected.push(latest);
    reject('superseded-or-duplicate',group.length-1);
  }
  selected.sort((a,b)=>compare(key([a.seriesId,a.observationDate,a.sourceId]),key([b.seriesId,b.observationDate,b.sourceId])));
  reviewGroups.sort((a,b)=>compare(key([a.seriesId,a.observationDate,a.sourceId]),key([b.seriesId,b.observationDate,b.sourceId])));
  return {asOf, selected, reviewGroups, excluded, inputCount:records.length, modelEligible:false};
}
