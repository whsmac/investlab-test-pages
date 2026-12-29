import {MEMORY_SPOT} from '../market/phase15-memory-spot-reference.mjs';
import {byId} from '../market/phase15-registry.mjs';

// One breadth vote across the same board and session. No wafer, NAND or
// previous session rows. Percent changes are reported, the vote is proposed.
export function spotSignal(r,reviewed){
 if(reviewed!=='2026-12-29'||r?.checkedOn!==reviewed||r.kind!=='보고'||r.board!=='DRAM Spot Price'||
    r.source!=='TrendForce / DRAMeXchange'||r.url!=='https://www.dramexchange.com/'||
    r.asOf!=='2026-12-29T18:10:00+08:00'||!Array.isArray(r.changes)||r.changes.length!==7||
    !r.changes.every(n=>Number.isFinite(n)&&n>=-100))return null;
 const id='dram_price',{label,group}=byId.get(id);
 const up=r.changes.filter(n=>n>0).length,down=r.changes.filter(n=>n<0).length;
 return {id,label,group,currentOnly:true,estimated:false,sign:Math.sign(up-down),
  date:reviewed,previousDate:null,source:r.source,url:r.url,fields:[up,down,7-up-down],
  fieldLabels:['상승','하락','보합'],unit:'종',
  description:'DRAM 현물 호가 18:10 (UTC+8) · 상승 '+up+'종, 하락 '+down+'종, 보합 '+(7-up-down)+'종 · 체결가 및 계약가격 전망 제외'};
}

// Within-report change in YoY growth, not sequential EPS growth or an
// annual forecast. Deliberately retain the missing margin in the evidence.
export function quarterlySignal(r,reviewed){
 if(reviewed!=='2026-12-29'||r?.asOf!==reviewed||r.batch!=='B224'||r.publication!=='2026-10'||
    r.source!=='Nasdaq Global Indexes'||r.series!=='Nasdaq-100 EPS growth YoY estimates'||
    r.sourceUrl!=='https://www.nasdaq.com/docs/global-indexes/biweekly-investment-insights/earnings-show-me-moment#page=1'||
    !Array.isArray(r.observations)||r.observations.length!==2||
    !r.observations.every((o,i)=>o?.period==='2027-Q'+(i+1)&&o.kind==='quarterly-estimate'&&
      o.unit==='percent'&&Number.isFinite(o.value)))return null;
 const id='nasdaq100_growth_margin',{label,group}=byId.get(id);
 const [a,b]=r.observations.map(o=>o.value);
 return {id,label,group,currentOnly:true,scenario:true,estimated:true,partial:true,sign:Math.sign(b-a),
  date:r.publication,previousDate:null,source:r.source,url:r.sourceUrl,fields:[a,b],unit:'%',
  fieldLabels:['2027 Q1 EPS 전년비','2027 Q2 EPS 전년비'],
  description:'부분 활용 · 나스닥100 EPS 전년비 전망 2027년 1분기 '+a+'% → 2분기 '+b+'% · 성장률 변화 '+(b-a)+'%p · 연간 환산 제외 · 순이익률 미확인'};
}

// One reviewed edition only. The board session is older than the review.
// Never pool Flash with Wafer or automatically accept a staged revision.
export function flashSignal(reviewed){
 const {batch,source,url,kind,checkedOn,groups}=MEMORY_SPOT;
 const boards=groups.filter(r=>r.id==='nand_price'&&r.board==='Flash Spot Price');
 if(batch!=='B239'||checkedOn!==reviewed||reviewed!=='2026-12-29'||kind!=='보고'||
    boards.length!==1||boards[0].asOf!=='2026-12-21T14:40:00+08:00')return null;
 const {id,rows}=boards[0];
 if(rows.length!==4||new Set(rows.map(r=>r[0])).size!==4||
   rows.some(([,price,pct])=>!(Number.isFinite(price)&&price>0&&Number.isFinite(pct)&&pct>=-100)))return null;
 const up=rows.filter(r=>r[2]>0).length,down=rows.filter(r=>r[2]<0).length;
 const {label,group}=byId.get(id);
 return {id,label,group,currentOnly:true,estimated:false,sign:Math.sign(up-down),
  date:boards[0].asOf.slice(0,10),previousDate:null,source,url,fields:[up,down,4-up-down],
  fieldLabels:['상승','하락','보합'],unit:'종',
  description:'NAND 칩 현물 호가 14:40 (UTC+8) · 상승 '+up+'종, 하락 '+down+'종, 보합 '+(4-up-down)+'종 · '+checkedOn+' 확인 · 계약가·체결가·웨이퍼 제외'};
}
