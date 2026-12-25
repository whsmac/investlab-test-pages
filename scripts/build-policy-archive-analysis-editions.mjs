// Reuse only the existing, published 2639 research table and its exact research notebook.
// Derive six substantive analysis annotations; no quote/market-data collection, DB or API access.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {appendNotebook,reviewNotebook} from '../src/analysis/phase2-event-notebook.mjs';
import {buildEventRevisionArchive,planEventRevisionAppend} from '../src/analysis/phase2-event-revision-archive.mjs';
import {revisionInsertRows} from '../src/sync/event-revision-archive-store.mjs';
import {APPROVED_EXISTING_RESEARCH_ARCHIVE,EXISTING_RESEARCH_CHECKPOINT} from '../src/analysis/phase2-event-archive-preservation.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const reportPath='../docs/phase2/research/residual-2639-policy-alternatives-20261223.md';
const sourceUrl='https://github.com/whsmac/investlab-test-pages/blob/e2804f3b017adffb9eb596ddefc1c475825f943c/docs/phase2/research/residual-2639-policy-alternatives-20261223.md';
const report=read(reportPath);
const base=JSON.parse(read('../docs/phase2/research/policy-alternatives-notebook-20261223.json'));
// Actual report rows, not inferred new outcomes. The first and last dates are the retained period bounds.
const table=new Map([...report.matchAll(/^\|(\d{4}-\d{2}-\d{2})\|(\d{4}-\d{2}-\d{2})\|(\d{4}-\d{2}-\d{2})\|둘 다 (상승|하락)\|(상승|하락) \/ (상승|하락)\|(상승|하락) \/ (상승|하락)\|$/gm)].map(m=>[m[2],{from:m[1],to:m[3],prior:m[4],NDX:[m[5],m[7]],SPX:[m[6],m[8]]}]));
assert.equal(table.size,3);
export async function createAnalysisEdits(recordedAt){
 const opts={consent:true,asOf:recordedAt},prior=await buildEventRevisionArchive(base,opts);
 assert.deepEqual(prior.checkpoint,EXISTING_RESEARCH_CHECKPOINT);
 let packet=base;
 for(const r of reviewNotebook(base,opts).records){
  const old=table.get(r.event.date);assert.ok(old);const [five,twenty]=old[r.event.ticker];
  assert.equal(r.versions.length,2);
  assert.equal(r.versions[1].evidence.find(e=>e.id==='check-R02-5').stance,five==='하락'?'supports':'contradicts');
  assert.equal(r.versions[1].evidence.find(e=>e.id==='check-R02-20').stance,twenty==='하락'?'supports':'contradicts');
  const conclusion=old.prior==='하락'?'두 가설의 예상 방향이 모두 하락으로 동일해 구분할 수 없음.':five!==twenty?'5·20관측일 방향이 달라 단일 설명을 채택할 수 없음.':'표본에서 인상 후 하락 가설과 기존 상승 추세 지속 가설의 예상 방향이 달랐으며 관측 방향은 하락이었음.';
  const text=[r.event.date+' '+r.event.ticker+' 기존 2639차 사후 분석.', '연구기간 '+old.from+'~'+old.to+', 발표 전 20관측일 누적 방향 '+old.prior+'. 발표일 종가 대비 5관측일 후 '+five+', 20관측일 후 '+twenty+'.',conclusion,'3개 인상 사례의 당시 최초 가용성·통계적 독립성·비인상 대조군·동시 사건 통제 미확인. 인과 및 예측 기여도 판단 보류.', '출처: '+sourceUrl].join(' ');
  packet=appendNotebook(packet,{researchId:r.id,version:3,action:'annotate',recordedAt,event:null,title:null,reason:'기존 연구의 관측 방향·해석 및 제한을 별도 분석 판본으로 보존',evidence:[],relatedId:null,noteRef:{kind:'analysis-opinion',text,domainId:'R02'}},opts);
 }
 const {additions,checkpoint}=await planEventRevisionAppend(prior,packet,{...opts,checkpoint:prior.checkpoint});
 assert.equal(additions.length,6);
 assert.equal(checkpoint.count,18);
 assert.deepEqual(packet.entries.slice(0,12),base.entries);
 const result=await buildEventRevisionArchive(packet,opts);
 return {packet,checkpoint,priorCheckpoint:prior.checkpoint,rows:revisionInsertRows(result.rows,'owner-placeholder',APPROVED_EXISTING_RESEARCH_ARCHIVE),additions:revisionInsertRows(additions,'owner-placeholder',APPROVED_EXISTING_RESEARCH_ARCHIVE)};
}
if(process.argv[1]&&process.argv[1].endsWith('build-policy-archive-analysis-editions.mjs')){
 const timestamp=process.argv[2];assert.ok(timestamp,'Explicit recordedAt required');console.log(JSON.stringify(await createAnalysisEdits(timestamp)));
}
