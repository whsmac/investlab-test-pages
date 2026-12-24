import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {posix as path} from 'node:path';
const modules=['market-research-overview.html','pattern-research.html','long-risk-research.html','market-inflection-research.html','model-review.html','knowledge-center.html','institution-outlook.html'];
test('seven research menu destinations and legacy briefing route preserved',async()=>{for(const name of ['index.html',...modules]){const h=await readFile(name,'utf8');for(const dest of modules)assert.ok(h.includes(dest),name+' '+dest);assert.match(h,/14\. 기관 전망·투자동향/);assert.doesNotMatch(h,/>\s*(?:14\. 뉴스 브리핑|15\. 기관 전망·투자동향)\s*</);}
 const legacy=await readFile('news-briefing.html','utf8');assert.match(legacy,/knowledge-center\.html#knowledgeBriefing/);assert.doesNotMatch(legacy,/<script\b/);
 const overview=await readFile(modules[0],'utf8'),knowledge=await readFile(modules[5],'utf8');assert.match(overview,/id="dailyHeadlines"/);assert.match(overview,/knowledge-center\.html#knowledgeBriefing/);for(const id of ['knowledgeBriefing','sharedReportWorkspace','srArchive','srArchiveTransfer'])assert.ok(knowledge.includes('id="'+id+'"'),id);
});

test('home labels match approved investment management and market prediction groups',async()=>{const h=await readFile('index.html','utf8');assert.match(h,/<h2 id="investmentManagementHeading">투자관리<\/h2>/);assert.match(h,/<section class="grid" aria-labelledby="investmentManagementHeading">/);assert.match(h,/<section id="phase2PilotEntry" aria-label="시장예측 바로가기"[^>]*><h2>시장예측<\/h2>/);assert.doesNotMatch(h,/1단계 Pilot의 7개|2단계 Pilot · 투자연구/);});

test('each research nav contains exactly the approved seven ordered routes and one current page',async()=>{
 for(const file of modules){const h=await readFile(file,'utf8');const nav=h.match(/<nav\b[^>]*class="phase2-nav"[\s\S]*?<\/nav>/)?.[0];assert.ok(nav,file);
 const links=[...nav.matchAll(/<a href="([^"]+)"([^>]*)>([^<]+)<\/a>/g)];
 assert.deepEqual(links.map(m=>m[1]),modules);assert.deepEqual(links.filter(m=>m[2].includes('aria-current="page"')).map(m=>m[1]),[file]);
 assert.deepEqual(links.map(m=>m[3].slice(0,3)),['08.','09.','10.','11.','12.','13.','14.']);
 }
});

test('19-1 exact approved research title, purpose and hypothesis distinction',async()=>{for(const name of ['index.html',...modules]){const h=await readFile(name,'utf8');assert.doesNotMatch(h,/단기 유사패턴 연구/);assert.match(h,/09\. 과거 유사패턴 연구/);}const h=await readFile('pattern-research.html','utf8');assert.match(h,/<title>INVESTLAB \| 과거 유사패턴 연구<\/title>/);assert.match(h,/<h1>과거 유사패턴 연구<\/h1>/);assert.ok(h.includes('과거와 현재의 시장 흐름을 비교하고 패턴이 반복되는 원인과 이후 주가 움직임을 연구합니다.'));assert.ok(h.includes('반복 여부와 원인은 검증할 연구가설이며, 미래 주가의 반복을 전제하지 않습니다.'));});

test('01/02 home grouped navigation preserves investment destinations and all seven market routes',async()=>{
 const h=await readFile('index.html','utf8');
 const sidebar=h.match(/<aside class="home-menu" aria-label="통합 메뉴">[\s\S]*?<\/aside>/)?.[0];assert.ok(sidebar);
 assert.deepEqual([...sidebar.matchAll(/<h2 class="home-menu-title">([^<]+)<\/h2>/g)].map(m=>m[1]),['투자관리','시장예측']);
 const pilot=sidebar.match(/<nav class="pilot-nav"[^>]*>[\s\S]*?<\/nav>/)?.[0],market=sidebar.match(/<nav class="home-market-nav"[^>]*>[\s\S]*?<\/nav>/)?.[0];assert.ok(pilot&&market);
 assert.deepEqual([...pilot.matchAll(/<a href="([^"]+)"/g)].map(m=>m[1]),['./index.html','./my-portfolio.html','./investment-performance.html','./virtual-trade-simulator.html','./investment-strategy-tracker.html','./company-investment-analysis.html','./market-trends.html','./pilot-ledger.html','./data-management.html']);
 assert.deepEqual([...market.matchAll(/<a href="([^"]+)"/g)].map(m=>m[1]),modules.map(x=>'./'+x));
 assert.match(h,/<div class="home-content">/);assert.ok(h.includes('id="homeLoginForm"'));
});

test('01/02 seven research pages retain exact investment and market navigation groups',async()=>{
 for(const file of modules){const h=await readFile(file,'utf8');const sidebar=h.match(/<aside class="phase2-menu" aria-label="통합 메뉴">[\s\S]*?<\/aside>/)?.[0];assert.ok(sidebar,file);
 assert.match(sidebar,/<summary>투자관리<\/summary>/);assert.match(sidebar,/<h2 class="phase2-menu-title">시장예측<\/h2>/);
 assert.deepEqual([...sidebar.matchAll(/<a href="([^"]+)"/g)].map(m=>m[1]),['index.html','my-portfolio.html','investment-performance.html','virtual-trade-simulator.html','investment-strategy-tracker.html','company-investment-analysis.html','market-trends.html','pilot-ledger.html','data-management.html',...modules]);
 assert.match(h,/<div class="phase2-content">/);assert.equal((h.match(/aria-current="page"/g)||[]).length,1);
 }
});

test('01/02 investment interior pages expose the market navigation without replacing their existing Pilot menu',async()=>{
 const pages=["my-portfolio.html","investment-performance.html","virtual-trade-simulator.html","investment-strategy-tracker.html","company-investment-analysis.html","market-trends.html","pilot-ledger.html","data-management.html"];
 for(const file of pages){const h=await readFile(file,'utf8');const group=h.match(/<div class="pilot-navigation-groups">[\s\S]*?<\/details><\/div>/)?.[0];assert.ok(group,file);assert.match(group,/<h2 class="pilot-navigation-heading">투자관리<\/h2>/);assert.match(group,/<nav class="pilot-nav" aria-label="투자관리 메뉴">/);assert.match(group,/<details class="pilot-market-navigation"><summary>시장예측<\/summary>/);const market=group.match(/<nav aria-label="시장예측 메뉴">[\s\S]*?<\/nav>/)?.[0];assert.ok(market,file);assert.deepEqual([...market.matchAll(/<a href="([^"]+)"/g)].map(m=>m[1]),modules.map(x=>'./'+x));}
});

test('all eight investment interior navigation groups retain the complete nine Pilot destinations',async()=>{
 const pages=['my-portfolio.html','investment-performance.html','virtual-trade-simulator.html','investment-strategy-tracker.html','company-investment-analysis.html','market-trends.html','pilot-ledger.html','data-management.html'];
 const routes=['./index.html',...pages.map(x=>'./'+x)];
 for(const file of pages){const h=await readFile(file,'utf8');const nav=h.match(/<nav class="pilot-nav" aria-label="투자관리 메뉴">[\s\S]*?<\/nav>/)?.[0];assert.ok(nav,file);assert.deepEqual([...nav.matchAll(/<a href="([^"]+)"/g)].map(m=>m[1]),routes,file);assert.deepEqual([...nav.matchAll(/<a href="([^"]+)"[^>]*aria-current="page"/g)].map(m=>m[1]),['./'+file]);}
});


test('23-87 approved event research title and navigation across all sixteen primary pages',async()=>{
 const pages=['index.html','my-portfolio.html','investment-performance.html','virtual-trade-simulator.html','investment-strategy-tracker.html','company-investment-analysis.html','market-trends.html','pilot-ledger.html','data-management.html',...modules];
 for(const file of pages){const h=await readFile(file,'utf8');const links=[...h.matchAll(/<a\b[^>]*href="(?:\.\/)?market-inflection-research\.html"[^>]*>([^<]*)<\/a>/g)].map(m=>m[1]);assert.ok(links.includes('11. 시장 주요 이벤트 연구'),file);assert.ok(!links.includes('변곡점 연구'),file);}
 const event=await readFile('market-inflection-research.html','utf8');assert.match(event,/<title>INVESTLAB \| 시장 주요 이벤트 연구<\/title>/);assert.match(event,/<h1>시장 주요 이벤트 연구<\/h1>/);
});


test('23-85 four tabs retain single notebook in case detail and results tab navigation',async()=>{const h=await readFile('market-inflection-research.html','utf8');const tabs=[...h.matchAll(/<button\b[^>]*id="evtTab([1-9])"[^>]*>([^<]+)<\/button>/g)];assert.deepEqual(tabs.map(x=>x[1]),['1','2','3','4']);assert.equal(tabs[3][2],'연구성과 및 지식 활용');const p2=h.indexOf('id="evtPanel2"'),p3=h.indexOf('id="evtPanel3"'),p4=h.indexOf('id="evtPanel4"'),nb=h.indexOf('id="nbStudy"');assert.ok(p2<nb&&nb<p3&&p3<p4);assert.equal((h.match(/id="nbStudy"/g)||[]).length,1);assert.ok(h.indexOf('id="nbGoDetail" data-event-tab="2"')>p4);});

test('23-34 approved four core roles remain distinct with later 23-85 fourth-tab title',async()=>{
 const h=await readFile('market-inflection-research.html','utf8');
 const tabs=[...h.matchAll(/<button\b[^>]*id="evtTab([1-4])"[^>]*>([^<]+)<\/button>/g)];
 assert.deepEqual(tabs.map(x=>x[2]),['시장 변곡점 탐색','개별 사건 심층연구','복수 사례 비교연구','연구성과 및 지식 활용']);
 const p=[1,2,3,4].map(n=>h.indexOf('id="evtPanel'+n+'"'));
 assert.ok(p[0]>=0&&p.every((x,i)=>i===0||x>p[i-1]));
 const sections=p.map((start,i)=>h.slice(start,p[i+1]??h.length));
 for(const [i,section] of sections.entries()){
  assert.match(tabs[i][0],new RegExp('aria-controls="evtPanel'+(i+1)+'"'));
  assert.match(section,new RegExp('role="tabpanel" aria-labelledby="evtTab'+(i+1)+'"'));
 }
 for(const [i,ids] of [['0',['eventDiscovery','edChart','edRows']],['1',['edDetail','epStudy','nbStudy']],['2',['mcStudy','svStudy','ptStudy']],['3',['riStudy','nbGoDetail']]]){
  for(const id of ids){assert.ok(sections[Number(i)].includes('id="'+id+'"'),id);assert.equal((h.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);}
 }
 for(const link of ['long-risk-research.html#policyScenarioLink','model-review.html','knowledge-center.html#compose=11'])assert.ok(sections[3].includes('href="'+link+'"'),link);
});

// 23-1/2/66: follow static and literal dynamic local import edges, not a claim of semantic/model validation.
async function localPageDependencies(page){
 const seen=new Set(),edges=new Map(),h=await readFile(page,'utf8'),roots=[...h.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g)].map(m=>m[1]);
 const local=(origin,ref)=>{const p=path.normalize(path.join(path.dirname(origin),ref.split(/[?#]/)[0]));assert.ok(!p.startsWith('../')&&!p.startsWith('/'),p);return p;};
 async function visit(file){if(seen.has(file))return;seen.add(file);const js=await readFile(file,'utf8');const refs=[...js.matchAll(/\b(?:import|export)\s+(?:[\w$*,\s{}]+?\s+from\s+)?['"](\.[^'"\n]+)['"]/g),...js.matchAll(/\bimport\s*\(\s*['"](\.[^'"\n]+)['"]\s*\)/g)];const children=[...new Set(refs.map(m=>local(file,m[1])))];edges.set(file,children);for(const child of children)await visit(child);}
 for(const src of roots){assert.ok(!/^https?:|^\/\//.test(src),page+' remote script');await visit(local(page,src));}return {seen,edges};
}
test('23-1 event module owns its independent retrospective discovery, event detail, comparison and knowledge-reference surface',async()=>{
 const h=await readFile('market-inflection-research.html','utf8'),{seen:deps}=await localPageDependencies('market-inflection-research.html');
 assert.match(h,/과거 사건을 출발점으로 최근 시장 변동과 과거 이벤트의 원인·과정을 연구합니다. 예측·경보 아님\./);
 for(const name of ['src/ui/market-inflection-page.mjs','src/ui/phase2-event-discovery-panel.mjs','src/ui/phase2-event-notebook-panel.mjs','src/analysis/market-inflection-events.mjs','src/analysis/phase2-event-discovery.mjs'])assert.ok(deps.has(name),name);
 for(const id of ['edRows','edDetail','mcStudy','nbStudy','evtPanel4'])assert.ok(h.includes('id="'+id+'"'),id);
});
test('23-2 and 23-66 existing overview, pattern and long-horizon forecast surfaces own their engines; event research does not load duplicate forecast surfaces',async()=>{
 const {seen:event,edges}=await localPageDependencies('market-inflection-research.html');
 const owners=[['market-research-overview.html','src/ui/overview-continuous-panel.mjs','src/analysis/overview-continuous-path.mjs',['src/analysis/shared-report-overview-reference.mjs']],['pattern-research.html','src/ui/index-forward-panel.mjs','src/analysis/index-forward-summary.mjs',[]],['long-risk-research.html','src/ui/phase2-long-scenarios-panel.mjs','src/analysis/phase2-long-scenarios.mjs',['src/analysis/phase2-compound-macro-scenarios.mjs','src/analysis/phase2-forecast-references.mjs']]];
 for(const [page,surface,engine,allowedImporters] of owners){const {seen:deps}=await localPageDependencies(page);assert.ok(deps.has(surface),page+' '+surface);assert.ok(deps.has(engine),page+' '+engine);assert.ok(!event.has(surface),'event duplicates '+surface);assert.deepEqual([...edges].filter(([,children])=>children.includes(engine)).map(([file])=>file).sort(),allowedImporters,'unexpected forecast dependency '+engine);}
 // The only allowed engine dependencies are existing shared references, not duplicate forecast surfaces.
 const report=await readFile('src/analysis/shared-report-overview-reference.mjs','utf8');assert.match(report,/import \{buildOverviewPath,OVERVIEW_PERIODS\} from '\.\/overview-continuous-path\.mjs'/);assert.match(report,/packet\.sample===true/);assert.match(report,/sourceModule:'08',sourceVerified:false,actualForecastCount:0,modelEligible:false/);
 const macro=await readFile('src/analysis/phase2-compound-macro-scenarios.mjs','utf8');assert.match(macro,/import \{LONG_HORIZONS,scenarioTargetDate\} from '\.\/phase2-long-scenarios\.mjs'/);assert.doesNotMatch(macro,/\bbuildLongScenario\b/);assert.match(macro,/probability:null,indexTarget:null,modelEligible:false,alertEligible:false/);
 // Frozen reference review reuses only the existing horizon/scenario constants; not forecast execution.
 const personal=await readFile('src/analysis/private-report-market-reference.mjs','utf8'),indexContract=await readFile('src/analysis/phase2-scenario-index-contract.mjs','utf8');assert.match(personal,/import \{scenarioIndexSnapshot,SCENARIOS\} from '\.\/phase2-scenario-index-contract\.mjs'/);assert.doesNotMatch(personal,/phase2-long-scenarios\.mjs|buildLongScenario|compareCashAllocation/);assert.doesNotMatch(indexContract,/phase2-long-scenarios\.mjs|portfolio|buildLongScenario/);
 const frozen=await readFile('src/analysis/phase2-forecast-references.mjs','utf8');assert.match(frozen,/import \{LONG_HORIZONS,SCENARIOS\} from '\.\/phase2-long-scenarios\.mjs'/);assert.doesNotMatch(frozen,/\bbuildLongScenario\b|\bcompareCashAllocation\b|\bcompareCashStress\b/);assert.match(frozen,/actualForecast:false,modelEligible:false,sharedPublished:false/);
 // Shared retrospective anchor naming is not an independent forecasting model.
 assert.ok(event.has('src/analysis/phase2-forecast-events.mjs'));
 const h=await readFile('market-inflection-research.html','utf8'),tab4=h.slice(h.indexOf('id="evtPanel4"'));
 for(const link of ['long-risk-research.html#policyScenarioLink','model-review.html','knowledge-center.html#compose=11'])assert.ok(tab4.includes('href="'+link+'"'),link);
 assert.match(tab4,/검증된 근거를 기존 전망 모듈에서 검토합니다. 자동 반영·실제 저장·성과 검증은 아직 미연결/);
});


test('797 22-1 and 22-2 approved module title, five actual core routes and distinct research cadence',async()=>{
 const h=await readFile('long-risk-research.html','utf8'),ov=await readFile('market-research-overview.html','utf8'),institution=await readFile('institution-outlook.html','utf8');
 assert.match(h,/<title>INVESTLAB \| 시장 구조·중장기 전망<\/title>/);assert.match(h,/<h1>시장 구조·중장기 전망<\/h1>/);
 const nav=h.match(/<nav id="longCoreNav"[\s\S]*?<\/nav>/)[0];
 const links=[...nav.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map(m=>[m[1],m[2]]);
 assert.deepEqual(links,[['#longScenario','중장기 시장전망'],['#regimeReview','구조적 위험 분석'],['institution-outlook.html#institutionHistory','기관 전망 검증 (14번)'],['#portfolioPaths','포트폴리오 전략 연구'],['#quarterlyDiscussion','공동 투자전략 연구']]);
 for(const [href] of links){const [file,id]=href.split('#'),page=file?institution:h;assert.equal((page.match(new RegExp('id="'+id+'"','g'))??[]).length,1);}
 assert.match(h,/id="longResearchPurpose">시장 종합현황은 매일 현재 시장상태와 종합 전망을 확인하는 화면이고, 이 화면은 주간·월간·분기별 구조적 위험과 중장기 투자전략을 연구하는 화면입니다/);
 assert.match(ov,/id="overviewResearchPurpose">매일 현재 시장상태와 종합 전망을 확인합니다/);
 assert.match(h,/id="longResearchRelatedRoles"[^>]*>09 과거 유사패턴은 시장 흐름과 참여자 행동, 11 시장 주요 이벤트는 금융충격 원인과 선행징후, 14 기관 전망·투자동향은 외부 기관의 전망과 투자 행동 추적/);
 assert.ok(h.includes('src/ui/phase2-long-scenarios-panel.mjs')&&h.includes('src/ui/phase2-portfolio-paths-panel.mjs')&&h.includes('src/ui/phase2-quarterly-plan-panel.mjs')&&institution.includes('src/ui/institution-outlook-page.mjs'));
});

test('26-10 research tools open the integrated knowledge section directly',async()=>{
 for(const path of ['research-ai.html','research-dashboard.html']){
  const page=await readFile(path,'utf8');
  assert.match(page,/href="knowledge-center\.html#knowledgeBriefing"/);
  assert.doesNotMatch(page,/href="news-briefing\.html"/);
 }
});
