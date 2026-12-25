// 23-178: derived reanalysis of a specifically linked, preserved official publication.
// An event's original notebook and source remain unchanged; no forecast/model action.
import {officialSepTable1,SEP_METRICS} from './phase2-official-sep-table1.mjs';
import {currentEventSource} from './notebook-event-sources.mjs';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const empty=status=>({status,rows:[],snapshots:[],modelEligible:false,marketCausalityVerified:false,firstAvailableVerified:false});
const key=x=>x.metric+'|'+x.target;
export function reviewLinkedOfficialSep(record,{consent=false,asOf}={}){
 if(consent!==true)return empty('consent-required');
 const source=record&&currentEventSource(record);
 if(!source)return empty('no-linked-source');
 const releases=officialSepTable1(asOf);
 const baselineIndex=releases.findIndex(r=>source.sourceId==='FRB/fomcprojtabl'+r.releaseDate.replaceAll('-','')&&
  source.sourceUrl===r.sourceUrl&&source.date===r.releaseDate&&source.date===record.event.date&&
  source.publishedAt===r.publisherReleaseAt&&source.researchId===record.id&&source.candidateId===record.event.id&&source.ticker===record.event.ticker);
 if(baselineIndex<0)return empty('no-approved-linked-source');
 const eligible=releases.slice(baselineIndex);
 const first=eligible[0],latest=eligible.at(-1),byKey=new Map(latest.targets.map(x=>[key(x),x]));
 const rows=first.targets.map(x=>{
  const y=byKey.get(key(x));
  if(!y)throw Error('동일 지표·목표기간 원문 확인 필요');
  const before={median:x.median,central:x.central,range:x.range},after={median:y.median,central:y.central,range:y.range};
  const delta=x.median===null||y.median===null?null:Math.round((y.median-x.median)*10)/10;
  return {metric:x.metric,target:x.target,before,after,delta,
   direction:delta===null?'unavailable':delta>0?'up':delta<0?'down':'same',
   centralChanged:!same(x.central,y.central),rangeChanged:!same(x.range,y.range)};
 });
 const counts={up:0,down:0,same:0,unavailable:0,centralChanged:0,rangeChanged:0};
 for(const row of rows){counts[row.direction]++;if(row.centralChanged)counts.centralChanged++;if(row.rangeChanged)counts.rangeChanged++;}
 const snapshots=eligible.map(r=>({date:r.releaseDate,statedAt:r.publisherReleaseAt,sourceUrl:r.sourceUrl,pdfSha256:r.pdfSha256}));
 return {...empty(eligible.length>1?'reanalysed':'baseline-only'),researchId:record.id,event:{...record.event},rows,counts,snapshots,
  basis:'publisher-release-time-not-observed',analysisType:'retrospective-structured-source-comparison',sourceVerified:true};
}
const format=v=>v===null?'미제공':v.toFixed(1)+'%';
export function sepEventReviewNote(review){
 if(review?.status!=='reanalysed'||review.snapshots.length<2)throw Error('새 보존 발표본 없음');
 const first=review.snapshots[0],last=review.snapshots.at(-1),n=review.counts;
 const focus=review.rows.filter(x=>x.target==='2027').map(x=>SEP_METRICS[x.metric]+' '+format(x.before.median)+'→'+format(x.after.median)).join(' / ');
 return 'SEP 자동 사후 재분석 '+first.date+'→'+last.date+' | 동일 지표·목표기간 중앙값 상승 '+n.up+', 하락 '+n.down+', 동일 '+n.same+', 미제공 '+n.unavailable+'; 중앙경향 변경 '+n.centralChanged+', 범위 변경 '+n.rangeChanged+'. 2027년: '+focus+'. 출처(표1): '+first.sourceUrl+' ; '+last.sourceUrl+' . 발표문 명시 시각 기준 현재 재구성; 최초 가용 실측·시장반응·인과·실제 결과·투자모델 미검증.';
}
export function canRecordSepEventReview(record,review){
 if(review?.status!=='reanalysed'||review.researchId!==record?.id||!same(review.event,record.event))return false;
 const text=sepEventReviewNote(review);
 return !record.versions.some(v=>v.noteRef?.kind==='analysis-opinion'&&v.noteRef.text===text);
}
