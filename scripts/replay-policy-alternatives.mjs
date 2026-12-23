// Existing history.json on stdin. Counts by default, derived research notebook with --notebook.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const raw=readFileSync(0);
const audit=JSON.parse(readFileSync(new URL('../docs/phase2/recovered-index-evidence-20261215.json',import.meta.url)));
assert.equal(createHash('sha256').update(raw).digest('hex'),audit.archive.historySha256);
const data=JSON.parse(raw);
import {emptyNotebook,reviewNotebook,compareNotebookAlternatives} from '../src/analysis/phase2-event-notebook.mjs';
import {createManualEventCandidate,splitEventRows} from '../src/analysis/phase2-event-discovery.mjs';
const announcements=JSON.parse(readFileSync(new URL('../docs/phase2/fomc-source-samples-20261215.json',import.meta.url))).records;
const sourceUrl='https://github.com/whsmac/investlab-test-pages/blob/e2804f3b017adffb9eb596ddefc1c475825f943c/docs/phase2/research/residual-2639-policy-alternatives-20261223.md';
const packet=emptyNotebook(),recordedAt=new Date().toISOString();
const options={consent:true,asOf:recordedAt};
const counts=[];
for(const ticker of ['NDX','SPX']){
 const segments=splitEventRows(data.series[ticker].rows);
 const summary=[5,20].map(h=>({ticker,h,n:0,down:0,continued:0,disagree:0,policyOnly:0,trendOnly:0}));
 for(const item of announcements.filter(a=>a.action==='hike')){
  const date=item.publishedAt.slice(0,10),rows=segments.find(g=>g.some(x=>x.date===date));
  assert.ok(rows);
  const i=rows.findIndex(r=>r.date===date);
  assert.ok(i>=21&&rows.length>i+20);
  const prior=Math.sign(rows[i-1].close-rows[i-21].close);
  const researchId='policy-'+ticker+'-'+date;
  const {id}=createManualEventCandidate(rows,{ticker,from:rows[i-21].date,date,to:rows[i+20].date});
  const event={id,ticker,date};
  const initial=[],checks=[];
  for(const s of summary){
   const sign=Math.sign(rows[i+s.h].close-rows[i].close);
   s.n++;
   if(sign<0)s.down++;
   if(prior&&sign===prior)s.continued++;
   if(prior>0){
    s.disagree++;
    if(sign<0)s.policyOnly++;
    if(sign>0)s.trendOnly++;
   }
   for(const [domainId,hypothesis,expected] of [['R02','금리 인상 후 하락',-1],['R03','발표 전 20관측일 방향 지속',prior]]){
    const claim=hypothesis+' · 발표일 종가 대비 '+s.h+'관측일 뒤';
    const common={domainId,claim,sourceVersion:'e2804f3',sourceUrl,publishedAt:'2026-12-23T11:06:18Z',availableAt:null};
    const id=domainId+'-'+s.h;
    initial.push({...common,id:'idea-'+id,claimType:'hypothesis',stance:'context'});
    checks.push({...common,id:'check-'+id,claimType:'verification-result',
     stance:!expected||!sign?'context':expected===sign?'supports':'contradicts'});
   }
  }
  initial.push({id:'announcement',domainId:'R02',sourceVersion:'statement',sourceUrl:item.statementUrl,
   publishedAt:item.publishedAt,availableAt:null,claim:'기준금리 인상 발표',claimType:'fact-claim',stance:'context'});
  const common={researchId,recordedAt,relatedId:null};
  packet.entries.push({...common,event,title:ticker+' 인상 발표 대안 검토 '+date,reason:'사후 비교 가설 · 사전 등록 아님',version:1,action:'create',evidence:initial},
   {...common,event:null,title:null,reason:'같은 입력 이력의 방향 대조 · 인과 판단 보류',version:2,action:'append',evidence:checks});
 }
 counts.push(...summary);
}
const {records}=reviewNotebook(JSON.parse(JSON.stringify(packet)),options);
for(const r of records)for(const left of [0,2]){
 const compare=through=>compareNotebookAlternatives(records,r.event,{...options,through,left,right:left+1}).pair;
 const before=compare(1),after=compare(2);
 for(const key of ['left','right']){
  assert.equal(before[key].verification.length,0);
  assert.equal(after[key].verification.length,1);
 }
 assert.equal(after.shared,1);
}
console.log(JSON.stringify(process.argv.includes('--notebook')?packet:counts));
