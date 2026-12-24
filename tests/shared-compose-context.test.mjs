import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {SHARED_MODULES,PUBLIC_INDEX_SELECTORS,sharedComposeLink,parseSharedCompose,forecastComposeLink,forecastComposeText,forecastContextReference,forecastReopenLink,eventComposeLink,eventComposeText,eventContextReference,parseEventReopen,eventReopenLink,normalizeResearchCompose,researchComposeLink,researchComposeText,researchContextReference,institutionPublicationSince} from '../src/analysis/shared-compose-context.mjs';
const pages=[["01","my-portfolio.html"],["02","investment-performance.html"],["03","virtual-trade-simulator.html"],["04","investment-strategy-tracker.html"],["05","company-investment-analysis.html"],["06","market-trends.html"],["07","pilot-ledger.html"],["08","market-research-overview.html"],["09","pattern-research.html","symbol"],["10","long-risk-research.html","lsTicker"],["11","market-inflection-research.html","ticker"],["12","model-review.html","fvTicker"],["14","institution-outlook.html","institutionTicker"]];
test('all 14 module identities roundtrip; only public selectors transmit NDX/SPX',()=>{assert.equal(Object.keys(SHARED_MODULES).length,14);for(const m of Object.keys(SHARED_MODULES)){const u=sharedComposeLink(m,'SPX');assert.deepEqual(parseSharedCompose(u.slice(u.indexOf('#'))),{module:m,ticker:Object.hasOwn(PUBLIC_INDEX_SELECTORS,m)?'SPX':''});}assert.equal(sharedComposeLink('09','TSLA'),'knowledge-center.html#compose=09');});
test('unknown, private, duplicate, arbitrary fields fail closed',()=>{for(const h of ['#compose=00','#compose=99','#compose=01&ticker=NDX','#compose=09&ticker=TSLA','#compose=09&body=secret','#compose=09&compose=10','#compose=09&ticker=','#compose=09&ticker=NDX&account=secret','#compose=09&%62ody=secret','#module=pattern&topic=market'])assert.equal(parseSharedCompose(h),null,h);assert.throws(()=>sharedComposeLink('__proto__'));});
test('static module links are fixed and no private selectors wired',()=>{for(const [m,p,s] of pages){const h=readFileSync(new URL('../'+p,import.meta.url),'utf8');const a=h.match(/<a id="commonResearchEntry"[^>]*>/g);assert.equal(a?.length,1,p);assert.ok(a[0].includes('href="knowledge-center.html#compose='+m+'"'));assert.match(a[0],/rel="noopener noreferrer"/);assert.equal(a[0].includes('data-shared-public-module'),!!s);if(s)assert.equal(PUBLIC_INDEX_SELECTORS[m],s);}});

test('24-28 explicit forecast coordinates roundtrip with optional date and event, privacy allowlist',()=>{const x={ticker:'NDX',mode:'declared-issued',base:'2024-01-02',target:'2024-01-12',from:'2024-01-02',to:'2024-01-12',version:'first',models:['B','A'],date:'2024-01-05',event:'DD-2024-01-05'};const link=forecastComposeLink(x),hash=link.slice(link.indexOf('#'));assert.deepEqual(parseSharedCompose(hash),{module:'12',ticker:'NDX',forecast:{...x,models:['A','B']}});assert.match(forecastComposeText(x),/선택 모델 기술적 분석 \(A\), 거시경제 결합 \(B\)/);for(const y of [{...x,models:['private-id']},{...x,account:'secret'},{...x,event:'DD-2024-01-99'},{...x,date:'2024-01-13'},{...x,from:'2024-01-01'}])assert.equal(forecastComposeLink(y),null);assert.equal(parseSharedCompose(hash+'&inputHash=secret'),null);assert.equal(parseSharedCompose(hash.replace('compose=12','compose=01')),null);assert.ok(forecastComposeLink({...x,models:[],date:'',event:''}));});

test('336 exact canonical reference only, no arbitrary or multiple return links',()=>{const x={ticker:'NDX',mode:'declared-issued',base:'2024-01-02',target:'2024-01-12',from:'2024-01-03',to:'2024-01-12',version:'first',models:['A'],date:'2024-01-05',event:''};const ref=forecastContextReference(x);assert.equal(forecastReopenLink('합성 의견\n'+ref),'model-review.html'+ref.slice('조회 조건 참조: '.length));for(const body of [ref+'\n'+ref,ref+'&account=secret','조회 조건 참조: https://example.com',ref.replace('models=A','models=Z')])assert.equal(forecastReopenLink(body),null);});

test('23-124 explicit event context permits only index and real calendar date',()=>{const x={ticker:'SPX',date:'2024-02-29'},link=eventComposeLink(x);assert.equal(link,'knowledge-center.html#compose=11&ticker=SPX&date=2024-02-29');assert.deepEqual(parseSharedCompose(link.slice(link.indexOf('#'))),{module:'11',ticker:'SPX',event:x});assert.match(eventComposeText(x),/2024-02-29/);for(const input of [{...x,date:'2024-02-30'},{...x,date:'1999-12-31'},{...x,ticker:'TSLA'},{...x,eventId:'private'}])assert.equal(eventComposeLink(input),null);for(const h of ['#compose=11&date=2024-02-29','#compose=11&ticker=SPX&date=2024-02-29&eventId=private','#compose=11&ticker=SPX&date=2024-02-29&date=2024-02-28','#compose=09&ticker=SPX&date=2024-02-29'])assert.equal(parseSharedCompose(h),null,h);});

test('702 declared event return is canonical, bounded and ticker matched, never an authenticated event ID',()=>{const x={ticker:'SPX',date:'2024-02-29'},ref=eventContextReference(x),hash=ref.slice('이벤트 조회 조건 참조: '.length);assert.deepEqual(parseEventReopen(hash),x);assert.equal(eventReopenLink('합성 의견\n'+ref,'SPX'),'market-inflection-research.html'+hash);assert.equal(eventReopenLink(ref,'NDX'),null);for(const body of [ref+'\n'+ref,ref+'&eventId=private',ref.replace('ticker=SPX&date=2024-02-29','date=2024-02-29&ticker=SPX'),ref.replace('2024-02-29','2024-02-30'),'이벤트 조회 조건 참조: https://example.com',ref+'\n'+'a'.repeat(30000)])assert.equal(eventReopenLink(body,'SPX'),null,body.slice(0,100));});

test('836 three completed public coordinate kinds exactly roundtrip; private data and mismatches rejected',()=>{
 const xs={'08':{ticker:'NDX',base:'2024-03-29',from:'2024-03-01',observations:20,horizon:63,models:['C','A']},'09':{ticker:'SPX',base:'2024-03-29',from:'2024-03-01',window:20,horizon:60},'10':{ticker:'NDX',base:'2024-01-31',target:'2024-04-30',months:3}};
 for(const [m,x] of Object.entries(xs)){const link=researchComposeLink(m,x),hash=link.slice(link.indexOf('#'));assert.deepEqual(parseSharedCompose(hash),{module:m,ticker:x.ticker,research:normalizeResearchCompose(m,x)});assert.ok(researchContextReference(m,x).endsWith(hash));for(const extra of ['body','account','cash','price','source','caseId']){assert.equal(researchComposeLink(m,{...x,[extra]:'secret'}),null);assert.equal(parseSharedCompose(hash+'&'+extra+'=secret'),null);}assert.equal(parseSharedCompose(hash+'&ticker=NDX'),null);}
 assert.match(researchComposeText('08',xs['08']),/63관측일.*기존 연구 프로필.*기술적 분석.*파동 분석 결합/);assert.match(researchComposeText('09',xs['09']),/3개월 \(60관측일\)/);assert.match(researchComposeText('10',xs['10']),/달력 기준.*거래일 미확인/);for(const [m,x] of [['08',{...xs['08'],models:['E']}],['08',{...xs['08'],observations:99}],['09',{...xs['09'],ticker:'TSLA'}],['09',{...xs['09'],horizon:63}],['10',{...xs['10'],target:'2024-05-01'}]])assert.equal(researchComposeLink(m,x),null);
 assert.equal(parseSharedCompose('#compose=09&research=pattern&ticker=SPX&base=2024-03-29&from=2024-03-01&window=020&horizon=60'),null);
});

test('837 institution query retains exact UTC cutoff/month window, original target precision and only selected public date',()=>{
 const x={ticker:'SPX',base:'2024-03-31',cutoff:'2024-03-31T23:10:00.000Z',since:'2024-02-29T23:10:00.000Z',months:1,unit:'index_points',mode:'target',target:'2024-12',selectedTarget:'2024-12',published:'2024-03-10T18:00:00-05:00'};
 assert.equal(institutionPublicationSince(x.cutoff,1),x.since);const link=researchComposeLink('14',x),h=link.slice(link.indexOf('#'));assert.ok(h.length<=320);assert.deepEqual(parseSharedCompose(h),{module:'14',ticker:'SPX',research:x});assert.match(researchComposeText('14',x),/2024-12.*선택 발표 목표.*2024-03-10/);assert.equal(researchComposeLink('14',{...x,sourceUrl:'https://example.org'}),null);assert.equal(researchComposeLink('14',{...x,since:'2024-03-01T23:10:00.000Z'}),null);assert.equal(researchComposeLink('14',{...x,published:'2024-02-01T00:00:00Z'}),null);assert.equal(researchComposeLink('14',{...x,mode:'history'}),null);assert.equal(researchComposeLink('14',{...x,selectedTarget:'2025'}),null);assert.equal(researchComposeLink('14',{...x,target:'2024-13'}),null);assert.equal(researchComposeLink('14',{...x,published:''}),null);
 const all={...x,months:0,since:'',target:'',selectedTarget:'',published:'',mode:'history',unit:'qualitative'};assert.deepEqual(parseSharedCompose(researchComposeLink('14',all).split('#').map((s,i)=>i?'#'+s:s)[1]).research,all);
});

test('1115 shared dates match forecast calendar on leap days without importing forecast execution',()=>{
 const source=readFileSync(new URL('../src/analysis/shared-compose-context.mjs',import.meta.url),'utf8');
 assert.match(source,/from '.\/phase2-scenario-calendar\.mjs'/);
 assert.doesNotMatch(source,/phase2-long-scenarios|buildLongScenario/);
 const x={ticker:'SPX',base:'2024-02-29',target:'2025-02-28',months:12};
 assert.deepEqual(normalizeResearchCompose('10',x),x);
 assert.equal(normalizeResearchCompose('10',{...x,target:'2025-03-01'}),null);
 assert.equal(normalizeResearchCompose('10',{...x,months:9}),null);
});

import {eventCandidateComposeLink} from '../src/analysis/shared-compose-context.mjs';
test('numbered public event opinions retain exact same-day candidate and reject opaque or conflicting identifiers',()=>{
 const day='2024-02-29',decline={id:'DD-'+day,date:day,kind:'decline'},surge={id:'UP-'+day,date:day,kind:'surge'};
 const href=eventCandidateComposeLink('SPX',decline),other=eventCandidateComposeLink('SPX',surge);
 assert.notEqual(href,other);
 const x={ticker:'SPX',date:day,number:'EVR/SPX/'+day+'/DD-'+day};
 assert.deepEqual(parseSharedCompose(href.slice(href.indexOf('#'))),{module:'11',ticker:'SPX',event:x});
 assert.deepEqual(parseEventReopen(href.slice(href.indexOf('#'))),x);
 assert.match(eventComposeText(x),/EVR\/SPX/);
 const marker=eventContextReference(x);
 assert.equal(eventReopenLink('의견\n'+marker,'SPX'),'market-inflection-research.html#ticker=SPX&mode=decline&event=DD-2024-02-29&number=EVR%2FSPX%2F2024-02-29%2FDD-2024-02-29');
 assert.match(eventReopenLink(eventContextReference(parseSharedCompose(other.slice(other.indexOf('#'))).event),'SPX'),/mode=surge/);
 for(const bad of [{...x,ticker:'NDX'},{...x,date:'2024-02-28'},{...x,number:'EVR/SPX/'+day+'/private-note-id'},{...x,number:'EVR/SPX/'+day+'/DD-2024-02-28'},{...x,number:''},{...x,private:'x'}])assert.equal(eventComposeLink(bad),null);
 assert.equal(eventCandidateComposeLink('SPX',{...decline,kind:'surge'}),null);
 assert.equal(eventCandidateComposeLink('SPX',{...decline,id:'private-note-id'}),null);
 assert.equal(eventReopenLink(marker+'\n'+eventContextReference(parseSharedCompose(other.slice(other.indexOf('#'))).event),'SPX'),null);
 assert.equal(eventReopenLink(marker,'NDX'),null);
 assert.equal(parseSharedCompose(href.slice(href.indexOf('#'))+'&number=evil'),null);
 assert.equal(parseSharedCompose(href.slice(href.indexOf('#'))+'&body=private'),null);
});

import {privateQueryOrigin,readPrivateQueryReference,appendPrivateQueryReference} from '../src/analysis/knowledge-research-reference.mjs';
test('private research declarations accept only exact five public query coordinate kinds, distinguish same-period conditions and use honest return routes',()=>{
 const forecast={ticker:'NDX',mode:'declared-issued',base:'2024-01-02',target:'2024-01-12',from:'2024-01-02',to:'2024-01-12',version:'first',models:['A'],date:'2024-01-05'};
 const queries=[
  [forecastComposeLink(forecast),'12','model-review.html',true],
  [researchComposeLink('08',{ticker:'NDX',base:'2024-03-29',from:'2024-03-01',observations:20,horizon:63,models:['C','A']}),'08','market-research-overview.html',false],
  [researchComposeLink('09',{ticker:'SPX',base:'2024-03-29',from:'2024-03-01',window:20,horizon:60}),'09','pattern-research.html',false],
  [researchComposeLink('10',{ticker:'NDX',base:'2024-01-31',target:'2024-04-30',months:3}),'10','long-risk-research.html',false],
  [researchComposeLink('14',{ticker:'SPX',base:'2024-03-31',cutoff:'2024-03-31T23:10:00.000Z',since:'2024-02-29T23:10:00.000Z',months:1,unit:'index_points',mode:'target',target:'2024-12',selectedTarget:'2024-12',published:'2024-03-10T18:00:00-05:00'}),'14','institution-outlook.html',false]
 ];
 for(const [link,module,page,exact] of queries){
  const hash=link.slice(link.indexOf('#')),x=privateQueryOrigin(hash);
  assert.equal(x.module,module);assert.equal(x.exact,exact);assert.equal(x.href,page+(exact||['08','09','10','14'].includes(module)?hash:''));assert.equal(x.restoreControls,['08','09','10','14'].includes(module));assert.ok(x.description.includes('독립 검증 전'));
  assert.equal(privateQueryOrigin(hash+'&recordId=secret'),null);assert.equal(privateQueryOrigin(hash+'&ticker=NDX'),null);
  const {body,status}=appendPrivateQueryReference('내 연구',x);assert.equal(status,'added');assert.equal(body,'내 연구\n'+x.reference);
  assert.deepEqual(readPrivateQueryReference(body,[x.ticker]),x);
  assert.equal(readPrivateQueryReference(body,[x.ticker,'SPX']),null);
  assert.equal(readPrivateQueryReference(body,[x.ticker==='NDX'?'SPX':'NDX']),null);
  assert.equal(readPrivateQueryReference(body+'\n'+x.reference,[x.ticker]),null);
  assert.equal(readPrivateQueryReference(body+'\n이벤트 조회 조건 참조: #invalid',[x.ticker]),null);
  assert.equal(appendPrivateQueryReference(body,x).status,'same');
  assert.equal(appendPrivateQueryReference('기존\n조회 조건 참조: #bad',x).status,'conflict');
  assert.equal(appendPrivateQueryReference('  ',x).status,'empty');
  assert.equal(appendPrivateQueryReference('a'.repeat(5000),x).status,'too-long');
 }
 const a=privateQueryOrigin(queries[0][0].split('html')[1]),b=privateQueryOrigin(forecastComposeLink({...forecast,models:['B']}).split('html')[1]);
 assert.notEqual(a.reference,b.reference);assert.equal(appendPrivateQueryReference(a.reference,b).status,'conflict');
 assert.equal(privateQueryOrigin('#compose=12&ticker=NDX'),null);
});

import {exactPrivateResearchContext,exactPrivateResearchHistory} from '../src/analysis/knowledge-research-reference.mjs';
import {saveDraft,appendPrivateReply} from '../src/analysis/knowledge-drafts.mjs';
test('exact private recall preserves historical versions and exact parent descendants, rejects conflicting conditions and dates alone',()=>{
 const context=link=>exactPrivateResearchContext(link.slice(link.indexOf('#')));
 const f={ticker:'NDX',base:'2024-01-31',target:'2024-04-30',months:3};
 const a=context(researchComposeLink('10',f)),b=context(researchComposeLink('10',{...f,target:'2024-07-31',months:6}));
 const dd=context(eventCandidateComposeLink('NDX',{id:'DD-2024-02-29',date:'2024-02-29',kind:'decline'}));
 const up=context(eventCandidateComposeLink('NDX',{id:'UP-2024-02-29',date:'2024-02-29',kind:'surge'}));
 assert.equal(a.kind,'query');assert.equal(dd.kind,'event');assert.notEqual(dd.reference,up.reference);
 assert.equal(exactPrivateResearchContext('#compose=12&ticker=NDX'),null);
 assert.equal(context(eventComposeLink({ticker:'NDX',date:'2024-02-29'})),null);
 const draft={kind:'research_note',topic:'market',tickers:['NDX'],title:'old',body:'합성\n'+a.reference,sourceUrl:'',author:'',publishedDate:'',observedDate:'',expiresDate:'2024-12-01',evidence:'',counterargument:''};
 const now='2024-12-01T00:00:00.000Z',next='2024-12-02T00:00:00.000Z';
 let rs=saveDraft([],draft,{id:'r1',now});
 const reply=(body,id,parent,at=now)=>{rs=appendPrivateReply(rs,body,{parent,kind:'ai_response',requestId:'req-'+id,id,now:at});};
 reply('answer one','reply1',{id:'r1',version:1});
 reply('nested answer','nested',{id:'reply1',version:1});
 rs=saveDraft(rs,{...draft,title:'new condition',body:b.reference},{id:'r1',revisionOf:'r1',now:next});
 reply('answer two','reply2',{id:'r1',version:2},next);
 reply('explicit other\n'+b.reference+'\n'+b.reference,'conflict',{id:'r1',version:1},next);
 reply('explicit other\n'+b.reference,'other',{id:'r1',version:1},next);
 for(const [id,body,tickers] of [['mixed',a.reference+'\n'+b.reference,['NDX']],['duplicate',a.reference+'\n'+a.reference,['NDX']],['wrong',a.reference,['SPX']],['dd',dd.reference,['NDX']],['up',up.reference,['NDX']]])rs=saveDraft(rs,{...draft,title:id,body,tickers},{id,now:next});
 const found=exactPrivateResearchHistory(rs,a,'2024-12-03');
 assert.deepEqual(found.map(x=>[x.record.id,x.record.version,x.latest,x.expired]),[['r1',1,false,true]]);
 assert.deepEqual(found[0].replies.map(x=>[x.record.id,x.depth,x.parentVersion]),[['reply1',1,1],['nested',2,1]]);
 assert.equal(exactPrivateResearchHistory(rs,a,'2024-12-01')[0].latest,true);
 const other=exactPrivateResearchHistory(rs,b,'2024-12-03');
 assert.deepEqual(other.map(x=>x.record.id).sort(),['other','r1']);
 assert.deepEqual(other.find(x=>x.record.id==='r1').replies.map(x=>x.record.id),['reply2']);
 assert.deepEqual(exactPrivateResearchHistory(rs,dd,'2024-12-03').map(x=>x.record.id),['dd']);
 assert.deepEqual(exactPrivateResearchHistory(rs,up,'2024-12-03').map(x=>x.record.id),['up']);
});

import {readPublicResearchReturn,publicResearchCoordinatesEqual} from '../src/analysis/knowledge-research-reference.mjs';
test('public control return uses exact canonical origin, never mismatched module or injected personal coordinates',()=>{
 const rows=[['08',{ticker:'NDX',base:'2024-01-03',from:'2024-01-01',observations:3,horizon:20,models:['C']}],
 ['09',{ticker:'SPX',base:'2024-01-03',from:'2024-01-01',window:3,horizon:20}],
 ['10',{ticker:'NDX',base:'2024-01-31',target:'2024-04-30',months:3}],
 ['14',{ticker:'SPX',base:'2024-02-01',cutoff:'2024-02-01T12:00:00.000Z',since:'2024-01-01T12:00:00.000Z',months:1,unit:'index_points',mode:'target',target:'2024-06-28',selectedTarget:'2024-06-28',published:'2024-01-01T12:00:00Z'}]];
 for(const [m,x] of rows){
  const hash=researchComposeLink(m,x).split('html')[1];assert.deepEqual(readPublicResearchReturn(m,hash).context,x);
  assert.equal(readPublicResearchReturn(m==='14'?'08':'14',hash),null);assert.equal(readPublicResearchReturn(m,hash+'&cash=5'),null);assert.equal(readPublicResearchReturn(m,hash+'&ticker=NDX'),null);
  assert.equal(publicResearchCoordinatesEqual(m,x,{...x}),true);assert.equal(publicResearchCoordinatesEqual(m,x,{...x,ticker:x.ticker==='NDX'?'SPX':'NDX'}),false);assert.equal(publicResearchCoordinatesEqual(m,x,null),false);
 }
});

import {manualEventComposePeriod} from '../src/analysis/shared-compose-context.mjs';
test('manual event context keeps its complete declared interval, separates same-day notes, and rejects conflicting references',()=>{
 const ticker='NDX',from='2024-02-26',date='2024-02-29',to='2024-03-04';
 const make=(end=to)=>({ticker,kind:'manual-event',from,date,to:end,id:'MANUAL-'+ticker+'-'+from+'-'+date+'-'+end});
 const link=eventCandidateComposeLink(ticker,make()),other=eventCandidateComposeLink(ticker,make('2024-03-05'));
 assert.ok(link);assert.ok(other);assert.notEqual(link,other);
 const hash=link.slice(link.indexOf('#')),x=parseEventReopen(hash);
 assert.deepEqual(manualEventComposePeriod(x),{from,date,to});
 assert.match(eventComposeText(x),/사용자 지정 관측 구간 2024-02-26 ~ 2024-03-04/);
 const a=exactPrivateResearchContext(hash),b=exactPrivateResearchContext(other.slice(other.indexOf('#')));
 assert.equal(a.kind,'event');assert.notEqual(a.reference,b.reference);
 assert.equal(eventReopenLink(a.reference,ticker),'market-inflection-research.html'+hash);
 for(const bad of [{...make(),ticker:'SPX'},{...make(),from:'2024-02-27'},{...make(),to:date},{...make(),id:make().id.replace('2024-02-26','2024-02-30')},make('2024-02-28')])assert.equal(eventCandidateComposeLink(ticker,bad),null);
 for(const body of [a.reference+'\n'+b.reference,' '+a.reference,a.reference+'\n  연구 조회 조건 참조: #bad',a.reference+'\n조회 조건 참조: #bad'])assert.equal(eventReopenLink(body,ticker),null);
 assert.equal(manualEventComposePeriod({ticker,date}),null);
 const draft={kind:'research_note',topic:'market',tickers:[ticker],title:'synthetic',body:a.reference,sourceUrl:'',author:'',publishedDate:'',observedDate:'',expiresDate:'',evidence:'',counterargument:''};
 let rs=[];for(const [id,body,tickers] of [['a',a.reference,[ticker]],['b',b.reference,[ticker]],['mixed',a.reference,['NDX','SPX']],['conflict',a.reference+'\n'+b.reference,[ticker]]])rs=saveDraft(rs,{...draft,body,tickers},{id,now:'2024-12-01T00:00:00.000Z'});
 assert.deepEqual(exactPrivateResearchHistory(rs,a,'2024-12-02').map(x=>x.record.id),['a']);
 assert.deepEqual(exactPrivateResearchHistory(rs,b,'2024-12-02').map(x=>x.record.id),['b']);
});

import {declaredExactPrivateResearchContext} from '../src/analysis/knowledge-research-reference.mjs';
import {saveQuickDraft} from '../src/analysis/knowledge-drafts.mjs';
import {exportBackup,restoreBackup} from '../src/analysis/knowledge-backup.mjs';
test('compact draft recovers exactly one canonical declared coordinate, including numbered manual events, after backup',()=>{
 const publicQuery=researchContextReference('10',{ticker:'NDX',base:'2024-01-31',target:'2024-04-30',months:3});
 const e={ticker:'SPX',kind:'manual-event',from:'2024-02-26',date:'2024-02-29',to:'2024-03-04',id:'MANUAL-SPX-2024-02-26-2024-02-29-2024-03-04'};
 const event=eventContextReference(parseEventReopen(eventCandidateComposeLink(e.ticker,e).split('html')[1]));
 for(const reference of [publicQuery,event]){
  const body='합성 연구\n'+reference,ctx=declaredExactPrivateResearchContext(body);
  assert.ok(ctx);assert.equal(ctx.reference,reference);
  const note=saveQuickDraft([],body,{id:'fixture-local',now:'2024-04-01T00:00:00.000Z',topic:'market',tickers:[ctx.ticker]});
  const restored=restoreBackup(exportBackup(note,{consent:true}),[],{consent:true});
  assert.equal(exactPrivateResearchHistory(restored,ctx,'2024-04-02').length,1);
  assert.deepEqual(restored[0].tickers,[ctx.ticker]);assert.equal(restored[0].modelEligible,false);
 }
 for(const body of [publicQuery+'\n'+event,publicQuery+'\n'+publicQuery,' '+publicQuery,'PDF | '+publicQuery,'이벤트 조회 조건 참조: #compose=11&ticker=NDX&date=2024-02-29',publicQuery+'&private=secret'])assert.equal(declaredExactPrivateResearchContext(body),null);
});
