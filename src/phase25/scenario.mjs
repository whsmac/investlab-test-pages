import {byId} from '../market/phase15-registry.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Separate research assumptions. A forecast publication has no observation
// date. The year-end flow assumption affects only the first projected session.
export function scenarioGroups(report,reviewed,now){
 if(report.reviewed!==reviewed||reviewed!=='2026-12-29'||
    !(Date.parse(report.availableAt)<=now.getTime())||report.rows.length!==4)return null;
 const flows=[],chips=[];
 for(const id of ['pension_buying','institutional_buying','dram_price','nand_price']){
  const r=report.rows.find(v=>v.id===id);
  if(!r||!validDay(r.publishedOn)||r.publishedOn>reviewed||r.asOf!==null)return null;
  const {label,group}=byId.get(id),flow=group==='flows';
  if(flow){
   if(r.sourceId!==id||r.kind!=='추정/전망'||r.unit!=='USD 십억'||!Number.isFinite(r.value)||!r.value||
      r.target!==(id==='pension_buying'?'2026-12 월말까지':'2026년 말'))return null;
  }else if(r.sourceId!=='contracts_table'||r.kind!=='전망'||r.unit!=='% QoQ'||r.target!=='2027-Q1'||
    !Array.isArray(r.range)||r.range.length!==2||!r.range.every(Number.isFinite)||
    r.range[0]>r.range[1]||!(r.range[0]*r.range[1]>0))return null;
  const fields=flow?[r.value]:r.range;
  (flow?flows:chips).push({id,label,group,scenario:true,currentOnly:true,estimated:true,
   date:r.publishedOn,previousDate:null,source:r.source,url:r.url,fields,unit:r.unit,
   sign:Math.sign(fields[0]),description:r.target+' · '+r.metric+' · '+r.population+' · '+r.note});
 }
 return [chips,flows];
}

// A cumulative estimate already above the preceding full-year total supports
// a one-sided scenario. A lower partial total cannot show a full-year decline.
export function retailScenario(report,reviewed,now){
 const r=report.retail;
 if(reviewed!==report.reviewed||reviewed!=='2026-12-29'||!(Date.parse(report.availableAt)<=now.getTime())||
    r?.id!=='retail_buying'||r.kind!=='추정'||r.asOf!==null||r.publishedOn!=='2026-12-23'||
    r.target!=='CY2026 기사 시점까지'||r.unit!=='USD 십억'||r.priorYear!==2025||
    !Number.isFinite(r.value)||!Number.isFinite(r.prior)||!(r.value>r.prior&&r.prior>0))return null;
 const {label,group}=byId.get(r.id);
 return {id:r.id,label,group,scenario:true,reportEstimate:true,currentOnly:true,estimated:true,
  date:r.publishedOn,previousDate:null,source:r.source,url:r.url,fields:[r.prior,r.value],unit:r.unit,
  fieldLabels:['2025 연간','2026 보도 시점 누적'],sign:1,
  description:'개인 순매수 추정 · 2025 연간 '+r.prior+' → 2026 보도 시점 누적 '+r.value+' '+r.unit+
   ' · 정확한 누적 종료일·표본 미공개 · 일별 순매수와 구분'};
}

// The annual comparison is context only. Use the month-on-month sign once.
export function marginSignal(r,reviewed,now){
 if(r.id!=='margin_debt'||r.source!=='FINRA Margin Statistics'||r.kind!=='보고'||r.unit!=='USD 백만'||
    r.url!=='https://www.finra.org/rules-guidance/key-topics/margin-accounts/margin-statistics'||
    r.checkedOn!==reviewed||r.publishedOn!==null||!(Date.parse(r.availableAt)<=now.getTime())||
    !Array.isArray(r.rows)||r.rows.length!==3||!r.rows.every((row,i)=>Array.isArray(row)&&
      row[0]===['2026-11','2026-10','2025-11'][i]&&Number.isSafeInteger(row[1])&&row[1]>0))return null;
 const [[date,last],[previousDate,prior],[,annual]]=r.rows;
 const {label,group}=byId.get(r.id);
 const change=(last/prior-1)*100;
 return {id:r.id,label,group,source:r.source,url:r.url,date,previousDate,
  estimated:false,currentOnly:true,fields:[change],unit:'%',sign:Math.sign(last-prior),
  description:'FINRA 월말 고객 차변잔고 전월 대비 '+change.toFixed(2)+'% · 전년 동월 대비 '+((last/annual-1)*100).toFixed(2)+
   '%는 참고 · 공식 게시일 미확인 · 조회 '+r.checkedOn};
}

// B235 was present on this branch by this time. The official publication
// time is unknown. Only the existing reviewed 13-month table is eligible.
export const marginHistoryAt='2026-12-29T14:40:57.000Z';
export function marginContinuity(reference,edition,signal,now){
 if(!signal||!(Date.parse(marginHistoryAt)<=now.getTime())||
    !['id','url','source','checkedOn','unit','kind','definition','publishedOn'].every(k=>reference[k]===edition[k])||
    reference.batch!=='B235'||!Array.isArray(reference.rows)||reference.rows.length!==13)return null;
 const rows=reference.rows;
 if(rows.some((r,i)=>!Array.isArray(r)||r.length!==2||!Number.isSafeInteger(r[1])||r[1]<=0||
    r[0]!==new Date(Date.UTC(2026,10-i,1)).toISOString().slice(0,7))||
    ![0,1,12].every((i,k)=>rows[i][1]===edition.rows[k][1]))return null;
 // Exclude the latest change from its own supporting sample.
 let aligned=0,total=0;
 for(let i=1;i<12;i++){
  const change=rows[i][1]-rows[i+1][1];
  total+=Math.abs(change);
  if(change*signal.sign>0)aligned+=Math.abs(change);
 }
 const strength=total?aligned/total:0;
 return {...signal,strength,sign:strength?signal.sign:0,
  description:signal.description+' · '+rows[12][0]+' ~ '+rows[1][0]+' 이전 11개 월간 절대변동 합 중 최근과 같은 방향의 비중 '+(strength*100).toFixed(2)+'% 반영'};
}
