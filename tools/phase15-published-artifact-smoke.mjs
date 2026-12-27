// Developer-only offline render probe. Use the four already published Phase 1 JSON
// files from an authorized existing Pages artifact. No external requests or writes.
// Existing production readers do their ordinary parsing once per route.
// Output includes only display/coverage evidence, never market observation values.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {Node,descendants,by,cls} from '../tests/helpers/phase15-dom-fixture.mjs';
import {PENDING_OFFICIAL_IDS} from '../src/market/phase15-collection-policy.mjs';
import {PERIODS} from '../src/market/phase15-registry.mjs';
const rootDir=process.argv[2];if(!rootDir)throw Error('기존 Pages 산출물의 data 파일 디렉터리 필요');
const expected=['data/market-trends-public-review.json','data/market-index-benchmarks.json','data/portfolio-public-history.json','data/recent-usdkrw-history.json'];
const sample='docs/phase2/fomc-source-samples-20261215.json',origin='https://whsmac.github.io/investlab-test-pages/';
const inputs=new Map(expected.map(p=>[p,resolve(rootDir,p)]));
inputs.set(sample,new URL('../'+sample,import.meta.url));
const html=readFileSync(new URL('../market-trends.html',import.meta.url),'utf8'),root=new Node('body');
for(const m of html.matchAll(/id="([^"]+)"/g)){const n=new Node('fixture-container');n.id=m[1];root.append(n);}
const events={},document={hidden:false,addEventListener:(k,f)=>events[k]=f,body:root,createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t),getElementById:id=>by(root,n=>n.id===id)};
const listeners={},window={addEventListener:(k,f)=>listeners[k]=f,localStorage:{getItem:()=>null}};
const calls=new Map();
const fetcher=async(url,opts)=>{
 assert.equal(typeof url,'string');assert.ok(url.startsWith(origin));assert.equal(opts?.credentials,'omit');assert.equal(opts?.redirect,'error');assert.ok(!opts?.method||opts.method==='GET');
 const p=url.slice(origin.length);assert.ok(inputs.has(p),'비허용 경로');calls.set(p,(calls.get(p)||0)+1);
 assert.equal(calls.get(p),1,'중복 조회');return {ok:true,headers:{get:()=> 'application/json'},json:async()=>JSON.parse(readFileSync(inputs.get(p),'utf8'))};
};
const globals={document,window,location:{href:origin+'market-trends.html'},fetch:fetcher};
for(const [k,v] of Object.entries(globals))Object.defineProperty(globalThis,k,{value:v,writable:true,configurable:true});
await import('../src/ui/phase15-market-trends.mjs');
assert.equal(calls.size,0);listeners.pageshow();
for(let i=0;i<100&&!document.getElementById('marketStatus').textContent.includes('읽기 상태와 수집 기록 별도');i++)await new Promise(r=>setImmediate(r));
assert.equal(calls.size,5);assert.ok(document.getElementById('marketStatus').textContent.includes('읽기 상태와 수집 기록 별도'),'렌더링 미완료');
const ids=['sp500','nasdaq100','us10y','wti','usdkrw','gold','fed_target_range'];
const records=new Map(ids.map(id=>[id,{id,periods:[]}]));
const card=id=>document.getElementById('indicator-'+id);
const tag=(n,k)=>n.children.find(c=>c.tag===k);
for(const period of PERIODS){
 by(document.getElementById('indicatorPeriod'),n=>n.textContent===period.label).onclick();
 for(const id of ids){
  const c=card(id),r=records.get(id),latest=by(c,n=>cls(n,'latest')),change=by(c,n=>cls(n,'phase15-change')),status=tag(c,'p')?.textContent||'';
  const detail=by(c,n=>n.dataset.detailKey==='main');
  assert.ok(latest&&change&&detail,'필수 UI 누락 '+id);
  const date=status.match(/기준일 (\d{4}-\d{2}-\d{2})/)?.[1]??null;
  const link=tag(c,'a');
  r.readStatus=status.split(' · ')[0];r.asOf=date;r.displayed=latest.textContent!=='—';r.sourceUrl=link?.href||null;
  r.periods.push({period:period.id,changeDisplayed:!change.textContent.endsWith('—'),chartDisplayed:!!by(detail,n=>n.tag==='svg'),baseline:c.textContent.match(/비교 기준 (\d{4}-\d{2}-\d{2})/)?.[1]??null});
 }
}
const indicatorCount=descendants(root).filter(n=>n.dataset.indicatorId).length,sectionCount=descendants(root).filter(n=>n.dataset.sectionId).length,statusCount=document.getElementById('phase15Updates').children.length;
assert.equal(indicatorCount,48);assert.equal(sectionCount,11);assert.equal(statusCount,60);
assert.equal(PENDING_OFFICIAL_IDS.filter(id=>card(id).textContent.includes('추가 수집 보류')).length,PENDING_OFFICIAL_IDS.length);
assert.equal(by(card('vix'),n=>cls(n,'latest')).textContent,'—');assert.equal(by(card('m2'),n=>cls(n,'latest')).textContent,'—');
assert.ok([...calls.values()].every(n=>n===1));
const marketSummary=document.getElementById('market_summary');
const summaryDate=marketSummary.textContent.match(/공통 관측일 (\d{4}-\d{2}-\d{2}) · 직전 (\d{4}-\d{2}-\d{2})/);
const sectorRows=descendants(document.getElementById('sectorComparison')).filter(n=>cls(n,'phase15-sector-compare-row')).length;
const result={checkedAt:new Date().toISOString(),inputReads:Object.fromEntries(calls),indicatorCount,sectionCount,statusCount,officialHolds:PENDING_OFFICIAL_IDS.length,sectorRows,
 partialMarketSummary:summaryDate?{current:summaryDate[1],baseline:summaryDate[2]}:null,records:[...records.values()],
 validationScope:'기존 게시판의 정상 읽기·합성 DOM 화면 연결, 실제 브라우저/RLS/원천 재검증/트래커 수용 아님'};
process.stdout.write(JSON.stringify(result,null,2)+'\n');
