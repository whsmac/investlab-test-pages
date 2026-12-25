// Development research on the two already approved, preserved official Table 1 releases.
// Recorded now, not original contemporaneous market forecasts. Research context only.
import assert from 'node:assert/strict';
import {emptyNotebook,appendNotebook,changeNotebookEventSource,reviewNotebook} from '../src/analysis/phase2-event-notebook.mjs';
import {reviewLinkedOfficialSep,sepEventReviewNote,canRecordSepEventReview} from '../src/analysis/phase2-event-sep-followup.mjs';
import {officialSepTable1,SEP_METRICS} from '../src/analysis/phase2-official-sep-table1.mjs';
import {buildEventRevisionArchive,planEventRevisionAppend} from '../src/analysis/phase2-event-revision-archive.mjs';
import {revisionInsertRows} from '../src/sync/event-revision-archive-store.mjs';
export const SEP_EVENT_STUDY_ARCHIVE='official-sep-event-followup-20260916';
export async function buildSepEventStudy(recordedAt){
 const opts={consent:true,asOf:recordedAt},event={id:'SEP-NDX-2026-09-16',ticker:'NDX',date:'2026-09-16'},researchId='sep-table1-event-study-20260916';
 const baseTime='2026-09-16T18:00:00Z';
 const initial=officialSepTable1(baseTime)[0];
 const baselineClaim='연준 참가자 전망 표 1. 2027년 중앙값 '+initial.targets.filter(x=>x.target==='2027').map(x=>SEP_METRICS[x.metric]+' '+x.median.toFixed(1)+'%').join(', ')+'. 발표문 명시 시각; 최초 실제 게시시각 미확인.';
 let packet=appendNotebook(emptyNotebook(),{researchId,version:1,action:'create',recordedAt,event,title:'2026-09-16 SEP 발표 사건 · 공개 원문 후속 연구',reason:'현재 작성하는 사후 연구. NDX 연구 문맥일 뿐 실제 주가 변동 및 당시 연구기록 주장 없음.',evidence:[{id:'sep-table1-september',domainId:'R02',sourceUrl:'https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20260916.htm',sourceVersion:'SEP-20260916',publishedAt:baseTime,availableAt:null,claim:baselineClaim,stance:'context',claimType:'fact-claim',officialRelease:true}],relatedId:null},opts);
 packet=changeNotebookEventSource(packet,{researchId,event,sourceId:'FRB/fomcprojtabl20260916',version:1,operation:'link',recordedAt},opts);
 const linked=reviewNotebook(packet,opts).records[0];
 const first=reviewLinkedOfficialSep(linked,{consent:true,asOf:baseTime});
 assert.equal(first.status,'baseline-only');
 const prior=await buildEventRevisionArchive(packet,opts);
 const review=reviewLinkedOfficialSep(linked,opts);
 assert.equal(review.status,'reanalysed');assert.ok(canRecordSepEventReview(linked,review));
 packet=appendNotebook(packet,{researchId,version:3,action:'annotate',recordedAt,event:null,title:null,reason:'공식 SEP 추가 발표본의 자동 사후 분석을 별도 판본으로 보존',evidence:[],relatedId:null,noteRef:{kind:'analysis-opinion',domainId:'R02',text:sepEventReviewNote(review)}},opts);
 const next=await buildEventRevisionArchive(packet,opts),plan=await planEventRevisionAppend(prior,packet,{...opts,checkpoint:prior.checkpoint});
 assert.equal(plan.additions.length,1);assert.equal(canRecordSepEventReview(reviewNotebook(packet,opts).records[0],review),false);
 return {packet,priorCheckpoint:prior.checkpoint,checkpoint:next.checkpoint,rows:revisionInsertRows(next.rows,'owner-placeholder',SEP_EVENT_STUDY_ARCHIVE),counts:review.counts,reviewNote:sepEventReviewNote(review)};
}
if(process.argv[1]?.endsWith('build-sep-event-followup-editions.mjs')){
 assert.ok(process.argv[2],'Explicit actual development record time required');
 console.log(JSON.stringify(await buildSepEventStudy(process.argv[2])));
}
