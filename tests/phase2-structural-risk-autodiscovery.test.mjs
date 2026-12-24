import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {discoverStructuralRisk} from '../src/analysis/phase2-structural-risk-discovery.mjs';
import {eventPeriodStart} from '../src/analysis/phase2-event-discovery.mjs';

// Minimal element adapter for the actual panel module. No network, browser,
// storage, or registered research entry. Chromium regression remains separate.
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.textContent='';this.disabled=false;this.open=false;this.events={};}
 append(x){this.children.push(x);}
 replaceChildren(){this.children=[];this.textContent='';}
 addEventListener(name,f){this.events[name]=f;}
 toggle(open){this.open=open;this.events.toggle?.();}
}
const descendants=(node,tag)=>node.children.flatMap(c=>[...(c.tag===tag?[c]:[]),...descendants(c,tag)]);
async function setup(){
 const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,new Element(id));return elements.get(id);};
 globalThis.document={getElementById:get,createElement:t=>new Element(t)};
 get('structRiskIndex').value='both';get('structRiskMonths').value='36';
 const {setStructuralRiskData}=await import('../src/ui/phase2-structural-risk-panel.mjs?'+Math.random());
 let calls=0,opened=0;
 const supply=data=>setStructuralRiskData(data,s=>{calls++;return s.rows;},()=>{opened++;});
 const displayed=()=>descendants(get('structRiskOutput'),'tr').slice(1).map(r=>r.children.map(c=>c.children[0]?.textContent??c.textContent));
 const allDisplayed=()=>{const out=[...displayed()];while(!get('structRiskNext').disabled){get('structRiskNext').onclick();out.push(...displayed());}return out;};
 const filter=(id,v)=>{get(id).value=v;get(id).onchange();};
 return {get,supply,displayed,allDisplayed,filter,calls:()=>calls,opened:()=>opened};
}
const series=rows=>({status:'ok',first:rows[0].date,last:rows.at(-1).date,rows});
const prices=Array.from({length:300},(_,i)=>({date:new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),close:i<250?100:80-(i-250)*0.1}));
const makePacket=rows=>({series:{NDX:series(rows),SPX:{status:'unavailable'}}});
const expected=(packet,tickers,months)=>tickers.flatMap(ticker=>{const s=packet.series[ticker];if(s?.status!=='ok')return [];return discoverStructuralRisk(s.rows,{ticker,from:[eventPeriodStart(s.last,months),'2000-01-01'].sort().at(-1),to:s.last}).candidates;}).sort((a,b)=>b.qualificationDate.localeCompare(a.qualificationDate)||a.id.localeCompare(b.id));
const mapped=x=>x.map(c=>[c.qualificationDate,c.firstObservationDate,c.ticker==='NDX'?'나스닥100':'S&P500',c.families.map(f=>({'price-shock':'가격 급락','trend-structure':'이평 추세 약화','peak-rebound':'고점·반등'})[f]).join(' · '),String(c.memberCount)]);
test('auto discovery runs once on opening, current filter changes and source replacement; clear does not restart it',async()=>{
 const ui=await setup(),p=makePacket(prices);ui.supply(p);
 assert.equal(ui.calls(),0);assert.match(ui.get('structRiskStatus').textContent,/자동 발굴 대기/);
 ui.get('structRiskStudy').toggle(true);assert.equal(ui.calls(),1);
 assert.match(ui.get('structRiskStatus').textContent,/자동 발굴.*S&P500 자료 미확보.*실제 경보 아님/);
 assert.deepEqual(ui.allDisplayed(),mapped(expected(p,['NDX','SPX'],36)));assert.ok(ui.displayed().length);
 ui.get('structRiskStudy').toggle(false);ui.get('structRiskStudy').toggle(true);assert.equal(ui.calls(),1);
 ui.filter('structRiskIndex','SPX');assert.equal(ui.displayed().length,0);
 ui.filter('structRiskIndex','NDX');assert.equal(ui.calls(),2);
 ui.filter('structRiskMonths','12');assert.equal(ui.calls(),3);
 ui.get('structRiskClear').onclick();ui.get('structRiskStudy').toggle(false);ui.get('structRiskStudy').toggle(true);assert.equal(ui.calls(),3);assert.equal(ui.displayed().length,0);
 const flat=makePacket(prices.map(r=>({...r,close:100})));ui.supply(flat);assert.equal(ui.calls(),4);assert.equal(ui.displayed().length,0);assert.match(ui.get('structRiskStatus').textContent,/후보 없음/);
 ui.get('structRiskRun').onclick();assert.match(ui.get('structRiskStatus').textContent,/직접 조회/);
 ui.supply(null);assert.equal(ui.get('structRiskRun').disabled,true);assert.equal(ui.displayed().length,0);assert.equal(ui.opened(),0);
 delete globalThis.document;
});
test('existing phase-1 published data: actual auto-discovered rows through all pages and changed period/index', {skip:!process.env.INVESTLAB_EXISTING_HISTORY},async()=>{
 const p=JSON.parse(await readFile(process.env.INVESTLAB_EXISTING_HISTORY,'utf8'));
 const ui=await setup();ui.supply(p);assert.equal(ui.calls(),0);ui.get('structRiskStudy').toggle(true);
 const reports=[];
 for(const [ticker,months] of [['both',36],['NDX',12],['SPX',12]]){
  if(ticker!=='both'){ui.filter('structRiskIndex',ticker);ui.filter('structRiskMonths',String(months));}
  const tickers=ticker==='both'?['NDX','SPX']:[ticker];
  const candidates=expected(p,tickers,months);assert.ok(candidates.length>0);
  assert.deepEqual(ui.allDisplayed(),mapped(candidates));
  assert.match(ui.get('structRiskStatus').textContent,/자동 발굴.*실제 경보 아님/);
  for(const c of candidates){assert.ok(c.firstObservationDate<=c.qualificationDate);assert.ok(c.families.length>=2);assert.equal(c.modelEligible,false);assert.equal(c.operationalAlert,false);}
  reports.push({ticker,months,rows:candidates.length,ndx:candidates.filter(c=>c.ticker==='NDX').length,spx:candidates.filter(c=>c.ticker==='SPX').length});
 }
 assert.equal(ui.opened(),0);ui.supply(null);assert.equal(ui.displayed().length,0);delete globalThis.document;
 // At each actual qualification date, remove all later prices and compare
 // candidate identity and membership; calculate each available return directly.
 const cutoffReport=[],signature=({follow,...rest})=>rest;
 for(const ticker of ['NDX','SPX']){
  const s=p.series[ticker],from=eventPeriodStart(s.last,36);
  const candidates=discoverStructuralRisk(s.rows,{ticker,from,to:s.last}).candidates;
  let prefixPass=0,followPass=0;
  for(const c of candidates){
   const i=s.rows.findIndex(r=>r.date===c.qualificationDate);
   const prior=discoverStructuralRisk(s.rows.slice(0,i+1),{ticker,from,to:c.qualificationDate}).candidates.find(v=>v.id===c.id);
   assert.ok(prior);assert.deepEqual(signature(prior),signature(c));prefixPass++;
   for(const f of c.follow.filter(v=>v.status==='observed')){
    const end=s.rows[i+f.sessions];assert.equal(end.date,f.date);
    assert.ok(Math.abs((end.close/s.rows[i].close-1)*100-f.returnPct)<1e-8);followPass++;
   }
  }
  cutoffReport.push({ticker,candidates:candidates.length,prefixPass,followPass});
 }
 console.log('Existing phase-1 reuse, panel output matched engine rows:',JSON.stringify(reports),JSON.stringify(cutoffReport));
});
