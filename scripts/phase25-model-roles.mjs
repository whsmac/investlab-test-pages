// Offline only. Do not save raw prices, personal notes, or simulated issues.
import {publishedSnapshot} from './phase25-tracker-audit.mjs';
import {forecast,researchIds,models,horizons} from '../src/analysis/phase25-market-forecast.mjs';
import {periodLabel} from '../src/analysis/forecast-periods.mjs';
import {modelRoles,inputEvidence} from '../src/phase25/model-roles.mjs';
const {indices,items}=await publishedSnapshot(process.argv[2],new Date(),new Map());
const csv=row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',');
console.log('\ufeff'+csv(['기준일','지수','모델','기간','ID','지표','역할','사유','근거','분류','직접 입력 관측 구간·출처·구분']));
for(const [symbol,rows] of indices)for(const id of researchIds)for(const h of horizons){
 const result=id==='institution'?null:forecast(rows,id,items,false,h);
 const roles=modelRoles(symbol,id,result);
 const evidence=inputEvidence(symbol,result,items);
 for(const r of roles)if(r.role==='직접 입력'&&(!evidence.has(r.id)||evidence.get(r.id).includes('undefined')))throw Error(id+' '+r.id+' 출처 누락');
 if(roles.length!==47||new Set(roles.map(v=>v.id)).size!==47)throw Error('지표 누락 또는 중복');
 for(const r of roles)console.log(csv([rows.at(-1).date,symbol,models[id],periodLabel(h),r.id,r.label,r.role,r.reason,
  '1.5 저장본 · 모델 산식 및 입력 판정',result?.estimates.length?'전망 추정':'산출 보류',evidence.get(r.id)??'']));
}
