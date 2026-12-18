import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root=path.resolve('.'),origin='https://research.invalid';
const targets={
  "market-research-overview.html": [
    "overviewPeriod",
    "loadPrices",
    "orRun",
    "orClear",
    "moRun",
    "moClear",
    "oeKind",
    "oeClear"
  ],
  "pattern-research.html": [
    "symbol",
    "window",
    "horizon",
    "caseCount",
    "windowStart",
    "windowEnd",
    "applyWindow",
    "prevWindow",
    "nextWindow",
    "latestWindow",
    "threshold",
    "lookback",
    "method",
    "maProfile",
    "partLength",
    "analyze",
    "indexPairPeriod",
    "openCasePopup",
    "comparePattern",
    "reviewFrozenPath",
    "revealOutcome"
  ],
  "long-risk-research.html": [
    "rgTicker",
    "rgMethod",
    "rgClear",
    "lsTicker",
    "lsHorizon",
    "lsDate",
    "lsLevel",
    "lsRun",
    "lsClear",
    "lhClear"
  ],
  "market-inflection-research.html": [
    "ticker",
    "mode",
    "load",
    "edCsvTicker",
    "edCsvSource",
    "edIndex",
    "edScopeMonths",
    "edChartMonths",
    "edListMonths",
    "edKind",
    "edDirection",
    "edWindow",
    "edThreshold",
    "edMA",
    "edCustomFrom",
    "edCustomTo",
    "edManualEventTicker",
    "edManualEventFrom",
    "edManualEventDate",
    "edManualEventTo",
    "edManualEventOpen",
    "edThresholdNDX",
    "edThresholdSPX",
    "edStructureProfile",
    "edSequenceWindow",
    "edFailureWindow",
    "edCompoundWindow",
    "edCompoundAll",
    "edCompoundNone",
    "edRun",
    "edCheckpointSave",
    "edCandidateRefsSave",
    "edCandidateRefsQuery",
    "edPrev",
    "edNext",
    "edHistoricalPrev",
    "edHistoricalNext"
  ],
  "model-review.html": [
    "fvTicker",
    "fvMode",
    "fvBase",
    "fvTarget",
    "fvVersion",
    "fvFrom",
    "fvTo",
    "fvDate",
    "fvClear",
    "fiScenario",
    "fiAge",
    "fcGroup",
    "fcFrom",
    "fcTo",
    "feKind",
    "feDays",
    "feSelected"
  ],
  "knowledge-center.html": [
    "skStart",
    "skBody",
    "skNew",
    "skPreview",
    "skPublish",
    "skQuery",
    "skReadingFilter",
    "skFilterTopic",
    "skFilterTicker",
    "skFilterModule",
    "skFilterDate",
    "skFilterEnd",
    "skSort"
  ],
  "institution-outlook.html": [
    "institutionTab",
    "institutionTicker",
    "institutionUnit",
    "institutionTarget",
    "institutionPublicationMonths",
    "institutionGraphMode",
    "itAll",
    "itNone",
    "iaKind",
    "iaSearch",
    "pfMode",
    "pfAsOf",
    "fedMode",
    "fedAsOf"
  ]
};
test('819 actual seven research pages: scoped primary mobile controls 17px / 48px',async()=>{
 const browser=await chromium.launch();try{for(const width of [320,390]){
  const c=await browser.newContext({viewport:{width,height:850},hasTouch:true,serviceWorkers:'block'});
  try{
   await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
   const p=await c.newPage(),errors=[],problems=[];p.on('pageerror',e=>errors.push(e.message));
   for(const [file,ids] of Object.entries(targets)){
    await p.goto(origin+'/'+file);
    const metrics=await p.evaluate(ids=>ids.map(id=>{const el=document.getElementById(id);if(!el)return {id,missing:true};const s=getComputedStyle(el),rect=el.getBoundingClientRect();return {id,font:parseFloat(s.fontSize),minHeight:parseFloat(s.minHeight),h:rect.height,w:rect.width,visible:rect.width>0&&rect.height>0&&s.display!=='none'&&s.visibility!=='hidden',isButton:el.tagName==='BUTTON',inside:!!el.closest('.phase2-content')};}),ids);
    for(const v of metrics){
     if(v.missing||!v.inside||!(v.font>=17)||!(v.minHeight>=48)||(v.visible&&(!(v.h>=47.9)||(v.isButton&&!(v.w>=43.9)))))problems.push({file,width,...v});
    }
    assert.ok(metrics.some(v=>v.visible),file+' no rendered primary control');
    if(file==='knowledge-center.html'){const draft=metrics.find(v=>v.id==='skBody');if(!(draft.font>=18&&draft.minHeight>=132))problems.push({file,width,...draft,reason:'compose textarea'});const quick=await p.locator('#quickDraftBody').evaluate(e=>({font:parseFloat(getComputedStyle(e).fontSize),minHeight:parseFloat(getComputedStyle(e).minHeight)}));if(!(quick.font>=18&&quick.minHeight>=132))problems.push({file,width,...quick,reason:'existing quick private draft'});}
    if(file==='market-inflection-research.html'){
     const label=p.locator('#eventDiscovery .ed-controls label').first();assert.equal(await label.evaluate(e=>parseFloat(getComputedStyle(e).fontSize)),17);
     assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
    }
   }
   assert.deepEqual(errors,[]);assert.deepEqual(problems,[]);
  }finally{await c.close();}
 }}finally{await browser.close();}
});
