import {historyFloor} from './input-depth.mjs';
import {cdxReference} from '../analysis/cdx-reference.mjs';
import {leaderPanel} from './period-leader-panel.mjs';
import {rankBaseline,periodRanks} from './period-rank.mjs';
import {lossText} from './hold-loss.mjs';
import {recoveredText} from './interim-loss.mjs';
import {missedText} from './downside.mjs';
import {cnnReposts,esUpdatesUrl,nqTimingUrl} from './archived-reports.mjs';
import {reboundText} from './issue-trend.mjs';
import {breadthText} from './input-breadth.mjs';
import {archiveWindow} from '../analysis/archive-window.mjs';
import {priorityHistory as history} from '../analysis/priority-history.mjs';
import {warningText,costText} from './floor-study.mjs';
import {depthStudy} from './history-depth.mjs';
import {riskContext} from './risk-context.mjs';
import {balanceLabel,holdComparison,worstLabel} from './direction-balance.mjs';
import {longHistory} from '../analysis/long-history.mjs';
import {minimumComparisons,trackerDefinitions} from './tracker-model.mjs';
import {library} from './library.mjs';
import {publishedOutlooks} from './outlooks.mjs';
import {fixedTargets,targetEvidence,distinctTargets} from './fixed-targets.mjs';
import {modelRoles,inputEvidence} from './model-roles.mjs';
import {study} from '../analysis/forecast-study.mjs';
import {periodLabel} from '../analysis/forecast-periods.mjs';
import {models,basis,forecast,candidates} from '../analysis/phase25-market-forecast.mjs';
import {record,readStoredIssues,issuedBins} from './records.mjs';
import {el,fold,fmt} from './ui.mjs';

// Retrospective coverage only. Live issuance uses the current modelRoles.
const archiveGaps={
 on_rrp:'낙찰액과 잔액 정의 차이',
 srf:'시험 제외 추정 이력의 과거 비교 사례 부족',
 cdx_ig:'계약별 이력은 2016년 4월까지 · 최근 평가기간 시세 부족',
 cdx_hy:'계약별 중간 가격은 2020년 8월까지 · 최근 평가기간 시세 부족',
 retail_buying:'개인 순매수의 동일 기준 추정 이력 부족',
 algo_buying:'알고리즘 순매수의 동일 기준 추정 이력 부족',
 pension_buying:'연기금 순매수의 동일 기준 추정 이력 부족',
 sox_forward_pe:'선행 배수와 원문 산식 미확인',
 sp500_growth_margin:'동일 전망연도 성장률·순이익률 발표 이력 부족',
 nasdaq100_growth_margin:'동일 전망연도·구성의 성장률·순이익률 이력 부족',
 dram_price:'동일 규격·시간대의 연속 호가 비교 사례 부족',
 hbm_price:'동일 규격의 연속 가격 부족',
 gpu_price:'규격·관측일이 일치하는 판매 가격 부족'
};

export function priorities(host,market,symbol){
 const expanded=new Set([...host.querySelectorAll('details[open]')].map(node=>node.dataset.rank));
 host.replaceChildren();
 function panel(parent,key,title){
  const node=fold(parent,title);
  node.dataset.rank=key;
  node.open=expanded.has(key);
  return node;
 }
 const rows=market.indices.get(symbol),day=rows.at(-1).date;
 if(day<study.asOf)return el(host,'p','지수 기준일 이후의 연구 순위는 표시하지 않습니다.');
 const box=panel(host,'all','전체 모델안 순위 · '+symbol+' 기간별 사후 모의와 실제 기록');
 el(box,'p',study.from+' ~ '+study.asOf+' · 1.5 저장본 · Yahoo Finance 보고 종가 · 추정 오차');
 el(box,'small','두 지수와 네 기간을 같은 비중으로 평가한 검토 순위입니다. 상위 세 후보를 표시하며 실제 발행 성과에 모의 결과를 합산하지 않습니다.');
 leaderPanel(box,symbol,rows,market,archiveGaps);
 const links=new Map();
 const term=panel(box,'term-order',symbol+' · '+periodLabel(market.horizon)+' 모의 순위');
 el(term,'small','선택한 지수와 기간의 점수 순입니다. 현재 산출 가능하고 평가 표본이 있는 후보만 순위를 매깁니다. 동점은 공동 순위이며 화면 08은 종합 상위 세 후보를 유지합니다.');
 const order=periodRanks(symbol,market.horizon);
 const ahead=order.filter(r=>r.rank&&rankBaseline(r)&&r.hits>r.up&&r.error<r.hold);
 el(term,'p','항상 상승보다 방향 적중이 많고 종가 유지보다 오차가 작은 후보 · '+(ahead.map(r=>models[r.id]+' ('+r.n+'건)').join(' · ')||'없음'));
 el(term,'small','각 후보가 산출된 동일 만기에서 대조 · 후보마다 표본이 달라 기본 순위는 유지');
 for(const row of order){
  const item=el(term,'article');
  el(item,'strong',(row.rank?row.rank+'위':'보류')+' · '+models[row.id]);
  if(row.rank)links.set(row.id,el(item,'button',candidates.includes(row.id)?'종합 상위 · 발행 기록으로':'후보 전망 계산·저장으로'));
  if(row.n)el(item,'p',row.points.toFixed(3)+'점 · 방향 적중 '+row.hits+'/'+row.n+'건 · 오차 '+row.error+'% / 종가 유지 '+row.hold+'%');
  if(row.rank&&rankBaseline(row))el(item,'small','항상 상승 '+row.up+'/'+row.n+'건 · '+(row.hits<row.up&&row.error>row.hold?'두 기준 모두 열세':row.hits>row.up&&row.error<row.hold?'두 기준 모두 우세':'일부 동률 또는 기준별 결과 다름'));
  const need=row.id==='consensus'&&historyFloor(market.horizon,rows.length);
  if(need?.short)el(item,'small','현재 종가 이력으로는 최대 '+need.capacity+'건 비교 가능 · 최소 '+need.required+'건까지 '+need.short+'거래일 이상 추가 필요');
  if(!row.rank)el(item,'small',!row.n?'같은 만기 평가 표본 없음':'현재 전망 산출 보류');
  else if(row.n<5)el(item,'small','표본 5건 미만 · 우열 판단 보류');
 }
 if(history.asOf===study.asOf){
  const h=market.horizon;
  const changes=panel(box,'changes','20거래일 전과 순위 비교 · '+symbol+' '+periodLabel(h));
  el(changes,'p',history.previous+' → '+history.asOf+' · 종합 순위와 점수는 두 지수·네 기간 기준');
  el(changes,'small','1.5 저장 자료를 각 기준일까지 잘라 같은 산식으로 사후 추정했습니다. 두 평가 구간은 720거래일 중 700거래일이 겹칩니다. 당시 발행 기록과 별도로 봅니다.');
  const names=ids=>ids.map(key=>trackerDefinitions.find(v=>v.id===key).label).join(', ');
  study.ranking.forEach(({id,score,stats},i)=>{
   const previous=history.ranking.findIndex(v=>v.id===id);
   const item=el(changes,'article');
   el(item,'strong',models[id]+' · '+(previous+1)+'위 → '+(i+1)+'위');
   if(id==='institution')return el(item,'p','고정 만기 목표 부족 · 평가 보류');
   const old=history.periods[symbol][id][h],now=stats[symbol].find(v=>v.h===h);
   el(item,'p','종합 '+history.ranking[previous].score.toFixed(3)+' → '+score.toFixed(3)+'점');
   el(item,'small',periodLabel(h)+' · 표본 '+old.n+' → '+now.n+'건 · 직접 입력 '+old.before+' → '+old.after+'개'+(!now.ready?' · 전망 보류':''));
   el(item,'small','기간 점수 '+old.points.toFixed(3)+' → '+now.points.toFixed(3)+'점 · 직접 입력은 트래커 47개 기준');
   if(now.n){
    const usage=panel(item,'usage-'+id,'모의 '+now.n+'건에 쓰인 지표 '+Object.keys(old.frequency).length+'개');
    el(usage,'small',study.from+' ~ '+study.asOf+' · 1.5 저장 보고값으로 재현한 직접 입력 횟수 · 실제 발행과 별도');
    for(const [key,count] of Object.entries(old.frequency))el(usage,'p',names([key])+' · '+count+'/'+now.n+'건');
   }
   if(old.added.length)el(item,'p','입력 추가 · '+names(old.added));
   if(old.removed.length)el(item,'p','입력 제외 · '+names(old.removed));
  });
 }
 if(archiveWindow.asOf===study.asOf&&archiveWindow.from===study.from){
  const h=market.horizon;
  const {periods,same,depth,long,previous,older,early,pooledStats,coverage,nearest,srfNearest,monthlyUses}=archiveWindow[symbol][h];
  const labels={snapshot:'1.5 기본',archive:'지표 보강',extended:'지표·지수 이력 보강'};
  const section=panel(box,'archive-window','v3 보관 자료 대조 · '+periodLabel(h)+' · 최근 720거래일');
  el(section,'small',study.from+' ~ '+study.asOf+' · 동일 v3 사후 모의 · Yahoo Finance 보고 종가와 보관 지표로 추정 · 실제 발행 및 순위 제외');
  el(section,'p','지표 보강은 같은 지수 구간에서 보관 지표를 사용하고, 이력 보강은 1990년부터 지수 사례를 찾습니다.');
  el(section,'small','M2는 연준 H.6 M2SL의 ALFRED 재게시 보고값(2000년 1월~2026년 6월)을 발표 다음 날부터 적용한 방향 추정입니다. 수정판과 연결하지 않았습니다.');
  if(symbol==='SPX'){
   const note=el(section,'small','기관 수급은 CFTC ES 13874A 자산운용사 순계약의 주간 증감 방향입니다. 2023-07-11~2026-12-08 보고값을 2027-01-02 재게시판과 대조했습니다. PRE 갱신 다음 날부터 적용한 사후 추정이며 최초 공표 시각 미확인으로 실제 발행에서 제외합니다. ');
   const link=el(note,'a','갱신 시각 출처 ↗');
   link.href=esUpdatesUrl;link.target='_blank';link.rel='noopener noreferrer';
  }
  if(symbol==='NDX'){
   const note=el(section,'small','기관 수급은 CFTC NQ 209742 자산운용사 순계약의 주간 증감 방향입니다. 2023-07-11~2026-11-24 보고값에 ES와 나스닥 통합 계약의 공통 갱신 다음 날을 적용한 사후 추정입니다. 통합 계약 수치는 제외했고 NQ 최초 공표 시각 미확인으로 실제 발행에는 쓰지 않습니다. ');
   for(const [label,url] of [['ES 갱신 기록',esUpdatesUrl],['통합 계약 갱신 기록',nqTimingUrl]]){
    const link=el(note,'a',label+' ↗ ');
    link.href=url;link.target='_blank';link.rel='noopener noreferrer';
   }
  }
  const repo=panel(section,'srf-history','스탠딩 레포 · 시험 거래 제외 추정');
  const ops=archiveWindow.srfStats;
  el(repo,'p',ops.from+' ~ '+ops.through+' · '+ops.accepted+'일 · 연속 '+ops.pairs+'쌍');
  el(repo,'small','평가 기준일 '+720/h+'건 중 방향 추정 가능 '+coverage.srf+'건 · 지표 보강 모의 직접 입력 '+(periods[1].frequency.srf??0)+'건');
  if(srfNearest)el(repo,'small','보류 중 최소 기준에 가장 가까운 날 '+srfNearest.asOf+' · 비교 '+srfNearest.comparable+'건 / 필요 '+srfNearest.minimum+'건');
  el(repo,'small','1.5 익일물 낙찰 보고 합계와 거래 기록 대조로 '+ops.reused+'일 보강 · 단일 회차 '+ops.single+'일 · 시험 미분리일과 회차 전환 경계 제외 · 정규 사용액 방향 추정');
  el(repo,'small','뉴욕 연준 익일물 보고액 재게시 · 타 자료 합계 및 횟수 일치 '+ops.verified+'일, 불일치 '+ops.conflict+'일 제외 · 추가 보류 '+ops.incomplete+'일');
  el(repo,'small','2026-08-28 보관판으로 누락 회차 복원 '+ops.restored+'일 · 2026-02-18은 시험 거래 구분 보류');
  if(ops.separateTerm)el(repo,'small','2025-08-21 · 5일물 시험 거래 별도 기록 · 익일물 두 회차 합계 100만 달러가 1.5 보고액과 일치');
  if(ops.zeroBound)el(repo,'small','2026-10-20 · 전체 익일물 보고액과 두 회차 담보별 합계 모두 0달러 · 정규 사용액 0으로 추정');
  el(repo,'small','2025-10-08 · 11-05 · 2026-05-27 시험 거래 제외 · 다음 거래일에만 방향 적용 · 최초 공개판과 정규 거래 분류의 완전성 미확인으로 실제 발행 제외');
  for(const [name,url] of [
   ['1.5 낙찰 합계 원출처','https://www.newyorkfed.org/markets/desk-operations/repo'],
   ['2025년 8월 공지','https://www.newyorkfed.org/markets/opolicy/operating_policy_250814'],
   ['2026년 2월 공지','https://www.newyorkfed.org/markets/opolicy/operating_policy_260211'],
   ['2026년 10월 공지','https://www.newyorkfed.org/markets/opolicy/operating_policy_261013'],
   ['2025년 10월 공지','https://www.newyorkfed.org/markets/opolicy/operating_policy_251002'],
   ['2025년 11월 공지','https://www.newyorkfed.org/markets/opolicy/operating_policy_251031'],
   ['2026년 5월 공지','https://www.newyorkfed.org/markets/opolicy/operating_policy_260506'],
   ['2025년 거래별 자료','https://api.github.com/repos/sleep2117/macro_strategy/git/blobs/b178ceb073571bd5a56d0a916e12c689f71f6972'],
   ['2026년 11월 대조','https://api.github.com/repos/glwxt/8799/git/blobs/22ed65b728b952516e1b3a7632a755c15b60f106'],
   ['두 회차 보관판','https://api.github.com/repos/laubonghaudoi/bubble/git/blobs/bd56a0df252988133220f5eaca8b463822844a34'],
   ['분류 자료','https://api.github.com/repos/laubonghaudoi/bubble/git/blobs/e9b4538bd5812bac71fc64ebf5889620357534b3'],
   ['익일물 대조','https://api.github.com/repos/HRLoveFun/USDFundingFlows/git/blobs/190ce2df1d6225b7cd2a8f386511f12d2d616724']]){
   const link=el(repo,'a',name+' ↗ ');link.href=url;link.target='_blank';link.rel='noopener noreferrer';
  }
  const chips=panel(section,'chip-pairs','DRAM·NAND 현물 호가 대조 · '+periodLabel(h));
  for(const [id,label] of [['dram_price','DDR5 16Gb 4800/5600 · 18:10 일별 및 월별'],['nand_price','512Gb TLC 웨이퍼 · 주간']]){
   const v=archiveWindow.chipStats[id];
   el(chips,'p',label+(v.monthly?' · 일별':'')+' · '+v.from+' ~ '+v.through+' · 보고 '+v.n+'일 · 연속 '+v.pairs+'쌍');
   el(chips,'small','평가 기준일 '+(720/h)+'건 중 방향 추정 가능 '+coverage[id]+'건 · 지표 보강 모의 직접 입력 '+(periods[1].frequency[id]??0)+'건');
  }
  const monthly=archiveWindow.chipStats.dram_price.monthly;
  el(chips,'small','DDR5 월별 보완 · '+monthly.from+' ~ '+monthly.through+' · 연속 '+monthly.pairs+'쌍 · 모의 직접 입력 '+monthlyUses+'건 / 산출 '+periods[1].n+'건');
  el(chips,'small','저장 자료에서 보완 '+monthly.reused+'일 · 저녁 호가와 일치 '+monthly.overlap+'일 · 추가 자료와 일치 '+monthly.confirmed+'일 · 월별 추정에서 충돌 제외 '+monthly.conflicts.join(', '));
  el(chips,'small','일별 비교가 부족할 때만 같은 2G×8 규격의 연속 두 달 관측 중앙값을 비교합니다. 매월 관측 간격 최소 7일 · 다음 한 달 제외 · 최초 발표 시각 미확인으로 실제 발행 제외');
  if(nearest)el(chips,'small','DDR5 보류 중 최소 기준에 가장 가까운 날 '+nearest.asOf+' · 비교 '+nearest.comparable+'건 / 필요 '+nearest.minimum+'건');
  const wafer=archiveWindow.chipStats.nand_price;
  el(chips,'small','NAND · 두 보관본 일치 '+wafer.overlap+'일 · 추가 충돌 '+wafer.conflicts+'일 · 같은 규격의 연속 월요일만 비교 · 최초 발표 시각 미확인으로 사후 모의 전용');
  el(chips,'small','TrendForce·DRAMeXchange 재게시 · DRAM 일별은 두 자료 일치 후 다음 날만, NAND는 월요일 관측 후 목요일부터 다음 화요일까지 방향 추정 · 2026년 11월 16일과 23일 NAND 날짜 충돌 제외');
  for(const [name,path] of [
   ['DRAM 갱신 시각','hw-codekim/dram_price/git/blobs/6377c5421dbee8559e089c7b49f1f8f2aacba730'],
   ['DRAM 호가','karakotaram/memory-spot-tracker/git/blobs/d842a98189ab66429096ccc889fc668fc7d21b54'],
   ['DDR5 12월 대조','ETFMD/d-capitalism/git/blobs/3d68a253fea04597e2054113b677c5bbe695947c'],
   ['DDR5·NAND 보관 이력','bluelagoon1222/Memory-Price-Desk/git/blobs/0791e2b83b5656cd47097f98690253f34e85fa32'],
   ['NAND 호가','karakotaram/memory-spot-tracker/git/blobs/b460bc6326c572ae6eb8ccb58c0963cfd8a62b8f']]){
   const link=el(chips,'a',name+' ↗ ');
   link.href='https://api.github.com/repos/'+path;link.target='_blank';link.rel='noopener noreferrer';
  }
  if(pooledStats.evidence.ndxPE||periods.some(p=>p.frequency.nasdaq100_forward_pe)){
   const note=el(section,'small','나스닥100 선행 P/E · Trendonify 월별 추정치(2005년 1월~2026년 4월) · 최초 발표일 미확인으로 관측월 다음 한 달을 제외한 뒤 한 달간만 방향을 사용했습니다. 사후 모의 전용. ');
   const link=el(note,'a','월별 자료 출처 ↗');
   link.href='https://api.github.com/repos/Haruki-Shibuya/LETF_simulation/git/blobs/93d50f788f9506e3ec8e03283b92a50235c3c8dc';
   link.target='_blank';link.rel='noopener noreferrer';
  }
  if(pooledStats.evidence.spxMonthly||periods.some(p=>p.frequency.sp500_forward_pe)){
   const note=el(section,'small','S&P 500 선행 P/E 추정 · 기준일에 직전 종가를 대조한 연속 금요일 FactSet 판본이 없을 때만 Trendonify 월별 자료(2009년 5월~2026년 4월)를 사용했습니다. 관측월 다음 한 달 제외 · 같은 출처끼리만 비교 · 최초 발표일 미확인 · 실제 발행 제외. ');
   for(const [name,path] of [
    ['InversionRacional · FactSet 주간 재게시','maurosimeonoff/InversionRacional/git/blobs/f8b2d904c016d5f7a9f6f78d0e5df9503e77e8d8'],
    ['Trendonify 월별 재게시','Haruki-Shibuya/LETF_simulation/git/blobs/d0230f5158c109eac8520b5bdd32d9ffc10d6115']]){
    const link=el(note,'a',name+' ↗ ');
    link.href='https://api.github.com/repos/'+path;link.target='_blank';link.rel='noopener noreferrer';
   }
  }
  if(periods.some(p=>p.frequency.cnn_fear_greed)){
   const note=el(section,'small','CNN 주식 공포·탐욕 · 2021-02-01~2026-06-02 재게시 보고값 3종이 일치하는 연속 거래일만 다음 거래일에 방향 추정으로 반영했습니다. 최초 게시 시각 미확인 · 실제 발행 제외. ');
   for(const [name,url] of cnnReposts){
    const link=el(note,'a',name+' ↗ ');
    link.href=url;link.target='_blank';link.rel='noopener noreferrer';
   }
  }
  for(const {id,n,frequency,breadth} of periods){
   const count=Object.keys(frequency).length;
   const title=labels[id]+' · 산출 '+n+'/'+(720/h)+'건';
   if(id==='archive'){
    const rest=trackerDefinitions.filter(d=>!frequency[d.id]);
    const skipped=panel(section,'archive-held','지표 보강 · 직접 입력 제외 '+rest.length+'개 사유');
    for(const d of rest){
     const reason=archiveGaps[d.id];
     const reference=['srf','sp500_growth_margin','dram_price'].includes(d.id);
     el(skipped,'p',d.label+' · '+(reference?'참고':'보류')+' · '+
      (reason??(n?'해당 기간의 산출 표본에서 비교 가능한 관측 쌍 부족':'해당 기간에 산출된 전망 없음')));
    }
   }
   if(!n){el(section,'p',title+' · 비교 자료 부족');continue;}
   const inputs=panel(section,'archive-'+id,title+' · 누적 지표 '+count+'/47개');
   el(inputs,'p',breadthText(breadth));
   el(inputs,'small','각 지표가 직접 쓰인 모의 표본 수 · 같은 날 모두 쓰인 수와 다를 수 있습니다.');
   for(const def of trackerDefinitions)if(frequency[def.id])el(inputs,'p',(def.id==='institutional_buying'?'기관 수급 · '+(symbol==='NDX'?'NQ':'ES')+' 순계약 방향 추정':def.label)+' · '+frequency[def.id]+'/'+n+'건');
  }
  for(const [title,v] of [['같은 지수 구간',same],['지수 이력 확대 전후',depth],['장기 이력 전체 표본',long]]){
   if(!v.n)continue;
   const card=el(section,'article');
   el(card,'strong',title+' · '+v.n+'건');
   for(const r of v.scores)el(card,'p',labels[r.id]+' · 방향 '+r.hits+'/'+v.n+' · 평균 절대 오차율 '+fmt(r.error)+'%');
   const down=v.declines;
   if(down.n){
    el(card,'small','실제 하락 구간 · 종가 유지 오차 '+fmt(down.hold)+'%');
    for(const r of down.scores)el(card,'small',labels[r.id]+' · 하락 적중 '+r.hits+'/'+down.n+' · 오차 '+fmt(r.error)+'%');
   }else el(card,'small','하락 표본이 없어 하락 예측력 판단 보류');
   el(card,'small','항상 상승 '+v.up+'/'+v.n+' · 종가 유지 오차 '+fmt(v.hold)+'%'+(v.n<5?' · 표본 부족으로 우열 판단 보류':''));
  }
  if(pooledStats.n){
   const {n,slots,up,scores,declines,hold}=pooledStats;
   const span=panel(section,'archive-pooled','전체 7,200거래일 · '+periodLabel(h)+' · 산출 '+n+'/'+slots+'건');
   el(span,'small',early.from+' ~ '+study.asOf+' · 최근 구간과 과거 세 구간의 만기가 겹치지 않는 지표·지수 이력 보강 모의 · 별도 평가와 합산 금지');
   el(span,'strong','방향 적중 '+scores[0].hits+'/'+n+'건 · 항상 상승 '+up+'/'+n+'건');
   el(span,'p','평균 절대 오차율 '+fmt(scores[0].error)+'% · 종가 유지 '+fmt(hold)+'%');
   el(span,'p',declines.n?'하락 적중 '+declines.scores[0].hits+'/'+declines.n+'건 · 하락 시 오차 '+fmt(declines.scores[0].error)+'% · 종가 유지 '+fmt(declines.hold)+'%':'하락 표본 없음');
   el(span,'p','하락 예상 '+pooledStats.risk.predictedDown+'/'+n+'건 · '+missedText(pooledStats.risk));
   const {ndxPE,none,minority,max,spxMonthly,spxWeekly,recovered}=pooledStats.evidence;
   el(span,'p',recoveredText(recovered));
   el(span,'small',lossText(pooledStats.evidence.loss));
   const credit=fold(span,'CDX 5년물 · 과거 비교 가능 범위');
   for(const [id,label] of [['cdx_ig','투자등급 · 스프레드'],['cdx_hy','하이일드 · 중간 가격']]){
    const {from,through,n:pairs}=archiveWindow.creditStats[id];
    const {available,used}=pooledStats.evidence.creditUsage[id];
    const ref=cdxReference[id];
    el(credit,'small',label+' · 일반 5년물 재게시 호가 '+ref.from+' ~ '+ref.through+' · '+ref.days+'일 · 계약별 자료와 방향 일치 '+ref.same+'/'+ref.n+'쌍');
    el(credit,'p',label+' · '+from+' ~ '+through+' · 보고 호가 '+pairs+'쌍');
    el(credit,'small','전망 '+n+'건 중 방향 추정 가능 '+available+'건 · 직접 입력 '+used+'건'+
     (!used?' · 유사사례의 비교 자료 부족':''));
   }
   el(credit,'small','일반 5년물은 세부 계약과 교체 시각 미확인 · 방향 대조용 추정 · 별도 입력 제외');
   const citation=el(credit,'a','일반 5년물 재게시 ↗ ');
   citation.href='https://api.github.com/repos/jason-r-becker/financial-transfer-entropy/git/blobs/62d1f477c4f16b694b0bf3f102e95cbd217c0020';
   citation.target='_blank';citation.rel='noopener noreferrer';
   el(credit,'small','같은 계약의 연속 거래일 변화만 다음 거래일에 적용 · 3월·9월 20일 교체 가정 · 최초 공표 시각 미확인 · 사후 모의 전용');
   for(const [name,path] of [
    ['DROP 투자등급','lakshmiDRIP/DROP/tree/HEAD/Daemons/Transforms/CreditCDXMarks'],
    ['Markit 하이일드 재게시','cyftogi/Fixed-Income-Backtesting/tree/HEAD/prices']]){
    const link=el(credit,'a',name+' ↗ ');
    link.href='https://github.com/'+path;link.target='_blank';link.rel='noopener noreferrer';
   }
   el(span,'small','S&P 500 선행 P/E 방향 사용 · 주간 '+spxWeekly+'건 · 월별 '+spxMonthly+'건');
   el(span,'small','나스닥100 선행 P/E 방향을 사용한 모의 전망 '+ndxPE+'/'+n+'건');
   if(declines.n)el(span,'small','실제 하락 '+declines.n+'건 중 과거 하락 사례가 없었던 전망 '+none+'건 · 하락 사례 가중치가 0% 초과 50% 미만인 전망 '+minority+'건 · 최대 비중 '+(100*max).toFixed(1)+'% · 가중 중앙값 산출 기준');
   if(declines.n<5)el(span,'small','하락 표본 5건 미만 · 하락 예측력 판단 보류');
  }
  for(const [key,title,block] of [['archive-before','이전',previous],['archive-older','추가 과거',older],['archive-early','초기',early]]){
   const past=panel(section,key,title+' 2,160거래일 · '+periodLabel(h)+' · '+block.n+'/'+block.slots+'건');
   el(past,'small',block.from+' ~ '+block.through+' · 최근 구간과 만기 수익률 중복 없음 · 같은 지표·지수 이력 보강 기준의 사후 추정');
   for(const [label,v] of [['전체',block],['실제 하락',block.declines]]){
    if(!v.n){el(past,'p',label+' 표본 없음');continue;}
    const score=v.scores[0];
    el(past,'strong',label+' · 방향 적중 '+score.hits+'/'+v.n+'건');
    el(past,'p','평균 절대 오차율 '+fmt(score.error)+'% · 종가 유지 '+fmt(v.hold)+'%');
   }
   if(block.breadth)el(past,'p',breadthText(block.breadth));
   el(past,'small','기존 장기 대조와 평가일이 겹치므로 합산하지 않습니다.');
  }
  const falling=panel(section,'archive-falling','전망 전 20거래일 하락 · '+periodLabel(h));
  el(falling,'small','전망 기준일 종가가 20거래일 전보다 낮은 구간만 골라 이후 만기와 비교한 사후 모의입니다.');
  for(const [name,{regime:r}] of [['추가 과거 2,160거래일',older],['이전 2,160거래일',previous],['최근 720거래일',long]]){
   if(!r.n){el(falling,'p',name+' · 해당 표본 없음');continue;}
   el(falling,'strong',name+' · '+r.n+'건');
   el(falling,'p',reboundText(r.rebound));
   el(falling,'p',r.down?'실제 하락 '+r.down+'건 중 하락 적중 '+r.captured+'건':'실제 하락 없음');
   el(falling,'small','전체 방향 적중 '+r.scores[0].hits+'/'+r.n+' · 오차 '+fmt(r.scores[0].error)+'% · 종가 유지 '+fmt(r.hold)+'%');
  }

  el(section,'small','연준 H.4.1 총자산 · 2011~2013년 1.5 보관판과 ALFRED 재게시판의 금액이 다른 경우 발표일과 주간 방향이 일치한 구간만 방향 추정에 사용했습니다.');
  el(section,'small','각 비교 안에서 만기 구간 중복 제외 · 비교 간 합산 금지 · 최초 발표판 미확인 및 수정치 포함 가능 · 출처와 시차는 v3 장기 대조 참조');
 }
 const common=study.common[symbol].find(row=>row.h===market.horizon);
 const matched=panel(box,'common','상위 3개 공통 표본 · '+periodLabel(common.h)+' · '+common.n+'건');
 el(matched,'small','사후 모의 · 세 후보의 시작일·만기일·보고 종가가 모두 같은 구간만 비교합니다. 전체 평가 표본으로 매긴 순위와 결과가 다를 수 있습니다.');
 if(common.n){
  el(matched,'p','종가 유지 평균 절대백분율오차 '+fmt(common.hold)+'%');
  el(matched,'p','세 후보 모두 종가 유지보다 오차가 큰 구간 '+common.jointLosses+'/'+common.n+'건');
  for(const {id,hits,error,overshoots} of common.scores){
   const gap=error-common.hold;
   el(matched,'p',models[id]+' · 방향 '+hits+'/'+common.n+' ('+fmt(100*hits/common.n)+'%) · 오차 '+fmt(error)+'% · 종가 유지 대비 '+(gap>0?'+':'')+gap.toFixed(3)+'%p');
   el(matched,'small','방향 적중 중 변동폭을 과대 예측해 종가 유지보다 오차가 큰 경우 '+overshoots+'건');
  }
  el(matched,'small','오차 차이가 음수일 때 종가 유지보다 정확합니다.'+(common.n<5?' 표본이 5건 미만이어서 우열 판단을 보류합니다.':''));
 }
 const extended=longHistory[symbol];
 const extra=extended.periods[market.horizon];
 if(day>=extended.asOf&&extra?.n&&extra.scores.every((v,i)=>v.id===candidates[i])){
  const section=panel(box,'extended','장기 이력 대조 · '+periodLabel(extra.h)+' · 공통 '+extra.n+'건');
  el(section,'small',extended.from+' ~ '+extended.asOf+' · 2010년부터의 보고 종가와 1.5 저장본 사용 · 기간별 비중복 사후 모의 · 순위 및 실제 발행 성과에서 제외');
  el(section,'p','항상 상승 예상 시 '+extra.up+'/'+extra.n+' 적중 · 종가 유지 평균 절대 오차율 '+fmt(extra.hold)+'%');
  for(const r of extra.scores)el(section,'p',models[r.id]+' · 방향 '+r.hits+'/'+extra.n+' · 평균 절대 오차율 '+fmt(r.error)+'%');
  if(extra.scores.every(v=>v.hits===extra.up))el(section,'small','세 모델 모두 항상 상승을 예상한 경우와 적중 건수가 같습니다. 방향 예측 우위는 확인되지 않았습니다.');
  const recent=extra.recentStudy;
  if(recent){
   const detail=fold(section,'같은 2010년 이후 이력으로 v3 대조 · 공통 '+recent.validation.n+'건');
   el(detail,'small','PPI·PCE·M2는 수정판 포함 가능 · 최초 발표 수치 기준 성과 미확인');
   el(detail,'small','1990년 이후 대조와 시작일이 달라 선택되는 유사사례가 다릅니다. 표본은 합산하지 않습니다.');
   if(recent.validation.n<5)el(detail,'small','공통 표본 5건 미만 · 우열 판단 보류');
   if(recent.validation.n){
    el(detail,'p','항상 상승 '+recent.up+'건 · 종가 유지 오차 '+fmt(recent.validation.hold)+'%');
    for(const r of recent.validation.scores)el(detail,'p',models[r.id]+' · 방향 '+r.hits+'/'+recent.validation.n+' · 오차 '+fmt(r.error)+'%');
   }
   el(detail,'strong',extended.asOf+' 사후 모의 · '+(recent.ready?'직접 입력 '+recent.inputs.length+'개':'입력 보류'));
   el(detail,'small','유사사례 '+recent.cases+'건 · 최소 '+recent.minimum+'건 · 자료 출처와 시차는 아래 v3 장기 대조와 동일');
   for(const r of [...recent.inputs,...recent.held]){
    const label=trackerDefinitions.find(t=>t.id===r.id).label;
    el(detail,'p',label+' · '+(r.reason?'보류 · '+r.reason:recent.ready?'직접 입력':'보류')+' · 비교 '+r.comparable+'건 · 과거 입력 '+recent.counts[r.id]+'/'+recent.validation.n+'건'+(r.date?' · '+r.previousDate+' → '+r.date:''));
   }
  }
  const link=el(section,'a',symbol+' 과거 종가 재게시 자료 ↗');
  link.href=symbol==='NDX'?'https://github.com/Yizhan-Oliver-Shu/jump-models/blob/d0fa00ce10126791695a259a45c5ddd41fbced80/examples/nasdaq/data/NDX.csv':'https://github.com/akacmazz/sp500-forecasting-audit/blob/004cc567d2668d3d01c6fd1a866c3339c4c57a96/data/gspc.csv';
  link.target='_blank';link.rel='noopener noreferrer';
 }
 if(day>=extended.asOf&&extra?.consensus){
  const {current,validation:v,up,counts}=extra.consensus;
  const section=panel(box,'v3-extended','v3 포함 장기 대조 · '+periodLabel(extra.h)+' · 공통 '+v.n+'건');
  el(section,'small',extra.consensus.from+' ~ '+extended.asOf+' · 공통 표본 제외 '+(extra.consensus.slots-v.n)+'건 · 1990년부터의 지수 종가와 1.5 저장본 · 기간별 비중복 사후 모의 · 실제 발행과 순위에서 제외');
  el(section,'small','PPI·PCE·M2는 수정판 포함 가능 · 최초 발표 수치 기준 성과 미확인');
  if(v.n){
   el(section,'p','항상 상승 '+up+'/'+v.n+' 적중 · 종가 유지 오차율 '+fmt(v.hold)+'%');
   for(const r of v.scores){
    el(section,'p',models[r.id]+' · 방향 '+r.hits+'/'+v.n+' · 평균 절대 오차율 '+fmt(r.error)+'%');
    el(section,'small',holdComparison({...r,n:v.n}));
    el(section,'small',worstLabel(r.worst));
   }
   if(v.scores.every(r=>r.hits===up))el(section,'small','항상 상승 예상과 적중 건수가 같아 방향 우위는 확인되지 않았습니다.');
  }
  const declines=extra.consensus.declines;
  if(declines?.n){
   const detail=fold(section,periodLabel(extra.h)+' 뒤 종가가 하락한 공통 구간 · '+declines.n+'건');
   el(detail,'small','전망 산출 후 실제 하락한 구간만 구분한 사후 모의 · 전체에 포함 · 종가 유지 오차 '+fmt(declines.hold)+'%');
   for(const r of declines.scores){
    const {predictedDown:predicted,upHits}=v.scores.find(s=>s.id===r.id);
    el(detail,'p',models[r.id]+' · 하락 적중 '+r.hits+'/'+declines.n+' · 오차 '+fmt(r.error)+'%');
    el(detail,'small',balanceLabel({up,upHits,down:declines.n,downHits:r.hits}));
    el(detail,'small','전체 '+v.n+'건 중 하락 예상 '+predicted+'건 · 예상과 달리 보합·상승 '+(predicted-r.hits)+'건 · 놓친 하락 '+(declines.n-r.hits)+'건');
   }
   if(declines.n<5)el(detail,'small','하락 표본 5건 미만 · 우열 판단 보류');
  }
  const range=extra.consensus.range;
  if(range){
   const panel=fold(section,'세 모델 전망 범위 · '+periodLabel(extra.h)+' 사후 모의');
   el(panel,'small','v3와 세 후보의 공통 평가일 · 실제 발행 성과에서 제외 · 최저·최고 전망값은 신뢰구간을 의미하지 않습니다.');
   el(panel,'p','만기 종가가 범위 내 '+range.inside+'건 · 하단 미만 '+range.below+'건 · 상단 초과 '+range.above+'건');
   const warning=extra.consensus.warning;
   if(warning){
    el(panel,'strong','만기 전 '+warning.threshold+'% 이탈 · 사후 모의 '+warning.total+'건');
    el(panel,'small','첫 거래일부터 만기 전날까지 첫 이탈만 집계 · 만기 종가가 기준 종가보다 낮으면 하락 · 비교용 기준으로 알림 설정과 별개');
    for(const line of warningText(warning))el(panel,'p',line);
    const confirmed=extra.consensus.confirmedWarning;
    if(confirmed){
     el(panel,'strong','같은 기준을 2거래일 연속 충족한 경우');
     el(panel,'small','두 번째 종가 확인일부터 집계 · 만기 당일 제외');
     for(const line of warningText(confirmed))el(panel,'p',line);
     el(panel,'small',costText(confirmed.cost));
    }
   }
   if(range.down)el(panel,'p','실제로 하락한 '+range.down+'건 중 세 모델이 모두 실제 종가보다 높게 예상한 경우 '+range.downBelow+'건');
  }
  const indexOnly=extra.consensus.indexOnly;
  if(indexOnly?.n){
   const three=fold(section,'세 후보만 비교 · 1년 공통 '+indexOnly.n+'건');
   el(three,'small','v3 보류일도 세 후보 모두 추정값이 있으면 포함 · 위 공통 표본과 중복 · 합산 제외');
   el(three,'p','항상 상승 '+indexOnly.up+'건 · 종가 유지 오차 '+fmt(indexOnly.hold)+'%');
   for(const r of indexOnly.scores)el(three,'p',models[r.id]+' · 방향 '+r.hits+'/'+indexOnly.n+' · 오차 '+fmt(r.error)+'%');
  }
  if(extra.consensus.shifted){
   const shifts=fold(section,periodLabel(extra.h)+' · 평가 시작일별 네 후보 공통 비교');
   el(shifts,'small','시작일별로 같은 만기와 종가를 사용합니다. 서로 겹치는 표본은 합산하지 않으며 실제 발행과 순위에서 제외합니다.');
   for(const r of extra.consensus.shifted){
    const group=fold(shifts,r.from+'부터 · 공통 '+r.n+'건');
    if(!r.n)continue;
    el(group,'small','항상 상승 '+r.up+'건 적중 · 종가 유지 오차 '+fmt(r.hold)+'%');
    for(const score of r.scores)el(group,'p',models[score.id]+' · 방향 '+score.hits+'/'+r.n+' · 평균 절대 오차율 '+fmt(score.error)+'%');
   }
  }
  const use=fold(section,'과거 모의에서 지표별 직접 입력 횟수');
  for(const [id,n] of Object.entries(counts)){
   const label=trackerDefinitions.find(d=>d.id===id).label;
   el(use,'p',label+' · '+n+'/'+v.n+'건');
  }
  el(use,'small','평가 시작일별 최소 비교 건수를 충족한 경우입니다. SOFR는 다음 금리 영업일에 직전 관측값을 사용하며 연준 H.4.1은 발표 다음 날부터 사용합니다. CPI·PPI·PCE·M2는 발표 다음 날부터, 목표금리 변경과 비트코인·가상자산 심리지수는 전날까지, 나스닥100 선물은 직전 거래일까지, FINRA는 별도 시차를 적용하고 나머지는 당일 관측 기준입니다.');
  const info=fold(section,extended.asOf+' v3 사후 재현 · '+(current.ready?'직접 입력 '+current.inputs.length+'개':'보류'));
  el(info,'p','유사사례 '+current.cases+'건 · 지표별 최소 '+current.minimum+'건 · 독립 지표군 '+current.groups+'개');
  el(info,'small','미 재무부 2년물과 뉴욕 연준 SOFR · 1.5 보관 보고값 및 FRED 재게시 자료 · SOFR 발표 시차 반영');
  el(info,'small','나스닥100 선물 · Yahoo NQ=F 두 재게시본의 직전 거래일 종가 방향 추정 · 공식 정산가와 월물 전환 기준 미확인 · 12월 24일 판본 차이 26포인트 감안');
  el(info,'small','미국 현물 BTC ETF · Farside·Bitbo 재게시 순유입 보고값이 일치한 직전 두 거래일의 증감 방향 추정 · 최초 게시 시각 미확인 · 12월 29일 충돌 제외');
  const flow=el(info,'a','2026-12-31 Farside 인용 자료 ↗');
  flow.href='https://bitcoinversus.tech/2026/12/31/us-spot-bitcoin-etf-53-2-million-net-inflow-december-30-2026/';
  flow.target='_blank';flow.rel='noopener noreferrer';
  el(info,'small','12월 29일 보고값은 초기 재게시 +140만 달러, Bitbo 및 후속 인용 −1,270만 달러 · 사후 대조 전용');
  el(info,'small','FINRA 월말 고객 차변잔고 · 1.5 B235와 ndxbots·stock-index-engine 재게시 보고값 · 최초 게시일 미확인으로 다음 달 말 이후 사용 가정 · 2026년 11월은 BitsDay 12월 14일 보도 다음 날부터 · Z.1 제외');
  el(info,'small','PPI 최종수요 및 식품·에너지 제외 대안(잠정·수정값 포함) · BLS WPUFD4·WPUFD49104 보고 지수로 전년동월비 산출 · 1.5 및 ProfitsInflation 재게시 · econvitals 및 BLS 일정 재게시 기준 추정 · 발표일 충돌 3개월 및 별도 발표 취소 1개월 제외');
  el(info,'small','PCE 전체·근원과 M2 · BEA·연준 보고값 및 FRED 재게시 · 월말 기준, 발표 다음 날부터 적용 · 사후 수정 포함 가능 · PCE 발표일 추정 충돌 5개월, M2 값 불일치 34개월 제외');
  el(info,'small','전체·근원 CPI · BLS 비계절조정 보고 지수와 FRED 재게시 · 전년동월비를 계산해 직전 달 상승률과 비교 · 최초 발표판과 다를 수 있음');
  el(info,'small','CNN 공포·탐욕 지수 · 1.5 Benzinga 보도와 whit3rabbit 재게시본의 같은 날짜 142건 중 117건이 정수 반올림 후에도 달라 2026-06-03 이후 입력 보류');
  el(info,'small','ON RRP · 뉴욕 연준 낙찰액과 ALFRED RRPONTSYD 재게시 보고값 748일 일치 · 2026-12-29 기준 · 잔액과 정의가 달라 입력 제외');
  el(info,'small','연준 목표범위 · 1.5 B201과 FRED DFEDTARL·DFEDTARU 재게시 보고값 · 변경 효력일 다음 날부터 상한과 하한 비교');
  el(info,'small','가상자산 공포·탐욕 · Alternative.me 보고값 · 1.5 및 ayusingh-54 재게시 · 전날까지 적용 · 최초 발표 시각 미확인');
  el(info,'small','Coin Metrics, Inc. Community PriceUSD · CC BY-NC 4.0 · 개인 비상업 연구용 · 거래소 종가 대안 · 불일치 관측 제외');
  el(info,'small','연준 H.4.1 수요일 잔액 · 1.5 보관 보고값 및 FRED TREAST 재게시 · ALFRED 발표 이력 및 공개 발표일 자료 대조 · 주평균 제외');
  for(const r of current.inputs){
   const label=trackerDefinitions.find(d=>d.id===r.id).label;
   el(info,'p',label+' · '+r.previousDate+' → '+r.date+(r.published?' · 발표 '+r.published:'')+' · 비교 '+r.comparable+'/'+current.cases+'건');
  }
  for(const r of current.held){
   const label=trackerDefinitions.find(d=>d.id===r.id).label;
   el(info,'p',label+' · 보류 · '+r.reason+(r.date?' · '+r.date+(r.published?' · 발표 '+r.published:'')+' · 비교 '+r.comparable+'건 / 최소 '+current.minimum+'건':''));
  }
  el(info,'small','보고값의 관측일 기준 추정 · NDX·SPX·다우·나스닥 종합·SOX와 VIX, 미국 2년물·10년물, SOFR, WTI, 하이일드 OAS의 재게시 자료를 사용했습니다. SOX는 1.5와 다른 2026-06-30 및 12-23 종가를 포함한 변화량을 제외했습니다. WTI는 CL=F 선물 종가만, 원달러는 연준 H.10만 사용합니다. 최초 공개 시각과 정정 전 판본은 확인되지 않아 발행용 입력과 구분합니다.');
 }
 const method=panel(box,'method','제안 배점과 사후 정보 차단 기준');
 el(method,'p','방향 적중률 30점, 종가 유지 대비 오차 30점, 평가 가능 비율 15점, 기준일 산출 가능 10점, 관측일 제한 10점, 산식 재현 5점입니다. 오차 점수는 30 × max(0, 1 − 모델 오차 ÷ 종가 유지 오차 ÷ 2)입니다. 적중과 오차 점수는 5건 미만이면 표본 수 ÷ 5를 곱합니다.');
 el(method,'p','720거래일을 기간별로 겹치지 않게 평가합니다. 기준일 이후 입력과 현재 비교 구간에 걸치는 사례를 제외합니다. 과거 저장본의 정정 전 판본이나 정확한 게시 시각까지 보장하지는 않습니다. 보류된 구간은 적중률과 평균 절대백분율오차에서 제외합니다.');
 el(method,'p','지표 유사사례에는 구간 양 끝 날짜보다 앞선 7일 이내의 최근 보고값을 씁니다. v3 외 후보는 유사 구간 이후 일별 누적 수익률 중앙값을 사용합니다. 1년은 평가 기회가 최대 3건이라 순위 해석에 주의하세요.');
 let {records}=readStoredIssues(localStorage);
 for(const [i,{id,score,stats}] of study.ranking.entries()){
  const detail=panel(box,id,(i+1)+'위 · '+models[id]+'　'+(id==='institution'?'평가 보류':score.toFixed(2)+'점 · '+(i<3?'검증 중':'후보')));
  el(detail,'p',basis[id]);
  const roles=panel(detail,id+'-inputs','47개 지표 사용 내역 · '+periodLabel(market.horizon));
  function showRoles(){
   if(!roles.open||roles.querySelector('article'))return;
   const result=id==='institution'?null:forecast(rows,id,market.items,false,market.horizon);
   const entries=modelRoles(symbol,id,result);
   const evidence=inputEvidence(symbol,result,market.items);
   el(roles,'small',day+' 기준 · 1.5 저장 자료 · 보고 종가 기반 추정 · 세부 출처는 11에서 확인');
   if(['macro','combined','indicator','brother'].includes(id))el(roles,'small','47개 외 보조 입력 · 금 가격 변화율 · Yahoo Finance 보고'+(result.estimates.length?'':' · 전망 보류'));
   if(id==='macro')el(roles,'small','원달러는 연준 H.10 보고값만 사용 · 최초 공표 시각 미확인');
   if(id==='brother')el(roles,'small','원달러는 연준 H.10 보고값만 사용 · 관측일 기준이며 최초 공표 시각 미확인 · 지수 간 상대 방향은 한 번만 반영');
   if(id==='consensus')el(roles,'small','비중복 사례 '+result.matches+'건 · 지표당 최소 '+minimumComparisons(result.matches)+'건 · 독립 비교 축 2개 이상 필요');
   const studyCase=riskContext[symbol]?.periods[market.horizon];
   if(id==='risk'&&riskContext[symbol]?.asOf===day&&studyCase?.cases===result.matches&&studyCase.from===result.actual[0].date){
    const {positions,root}=riskContext[symbol];
    const report=fold(roles,'기관 수급 · CFTC '+root+' 선물 주간 대조 · 사후 참고');
    el(report,'small','CFTC TFF Futures Only · SignalClaw 2026-03-04 보관 · 자산운용사 매수−매도 계약 수와 1.5 Yahoo Finance 지수 종가의 주간 증감 방향 추정 · 최초 발표 시각 미확인 · 현물 순매수와 구분하며 전망 가중 제외');
    el(report,'small','1월 6일~2월 17일은 동일 출처 두 보관판 일치 · 2월 24일은 단일 보관판 · 동기간 비교로 선행 신호가 아닙니다.');
    const link=el(report,'a','CFTC 연간 보고 원본 ↗');
    link.href='https://www.cftc.gov/files/dea/history/fut_fin_xls_2026.zip';
    link.target='_blank';link.rel='noopener noreferrer';
    for(const v of positions)el(report,'p',v.from+' → '+v.to+' · '+root+' 순포지션 '+['감소','보합','증가'][v.change+1]+' · '+symbol+' '+['하락','보합','상승'][v.index+1]);
    const {june,annual}=riskContext[symbol];
    el(report,'p','2026-01-06 ~ '+annual.through+' · 연속 47주 · '+root+' 순포지션과 '+symbol+' 주간 방향 일치 '+annual.same+'/'+annual.n+'건');
    el(report,'p',annual.through+' · 자산운용사 순포지션 ÷ 미결제약정 '+annual.netPct+'% · 전주 대비 순계약 '+['감소','보합','증가'][annual.last.change+1]);
    el(report,'small','CFTC gpe5-46if 선물 전용 보고 · 2026-11-30 및 '+annual.checked+' 보관 · 보고값 기반 계산 · 이후 주간 공백 및 최초 발표 시각 미확인 · 사후 참고');
    const extraLink=el(report,'a','12월 보관 자료 ↗');
    extraLink.href=annual.extra;extraLink.target='_blank';extraLink.rel='noopener noreferrer';
    const archiveLink=el(report,'a','11월 보관 자료 ↗');
    archiveLink.href=annual.archive;archiveLink.target='_blank';archiveLink.rel='noopener noreferrer';
    el(report,'p',june.date+' · '+root+' 자산운용사 순포지션 ÷ 미결제약정 '+june.netPct+'% · 보고값 기반 계산');
    el(report,'small','CFTC TFF 재게시 6월 27일·7월 3일 보관판 일치 · 최초 보관 후 첫 지수 거래일 '+june.firstSession+' · 이후 보관판으로 중간 주차 대조');
    const source=el(report,'a','6월 보관 자료 ↗');
    source.href='https://github.com/dadismad/la-gazzetta-di-kyiv/blob/74046d3b54b9b650a6f96b900832a5b5fd322fed/data/cftc_financial_positions.json';
    source.target='_blank';source.rel='noopener noreferrer';
    const context=fold(roles,'유사사례의 지표 방향 · 사후 참고');
    el(context,'small','기준일과 각 사례 종료일의 직전 거래일 선물 방향 또는 월별 변화 방향 비교 · PPI·PCE는 전년동월비 변화 · 최초 발표판 미확인 · 전망 가중 제외');
    if(studyCase.signals.srf)el(context,'small',studyCase.signals.srf.notice+' · 역레포 잔액과 정규 SRF 사용액은 확인되지 않아 낙찰액을 참고용으로만 표시합니다.');
    for(const [key,v] of Object.entries(studyCase.signals)){
     const label=trackerDefinitions.find(d=>d.id===key).label;
     el(context,'p',label+' · '+['하락','보합','상승'][v.sign+1]+' · 비교 가능 '+v.linked+'/'+studyCase.cases+'건 · 같은 방향 '+v.matched+'건');
     if(v.url){
      const link=el(context,'a','낙찰 자료 ↗');
      link.href=v.url;link.target='_blank';link.rel='noopener noreferrer';
     }
     el(context,'small',v.previous+' → '+v.date+' · '+v.source+' · 방향 추정');
    }
   }
   if(id==='consensus'&&extended?.asOf===day&&extra?.recentStudy?.ready){
    const simulation=new Set(extra.recentStudy.inputs.map(v=>v.id));
    const additional=entries.filter(v=>v.role!=='직접 입력'&&simulation.has(v.id));
    const audit=fold(roles,'발행용 직접 입력 '+entries.filter(v=>v.role==='직접 입력').length+'개 · 2010년 이후 모의 입력 '+simulation.size+'개');
    el(audit,'small','현재 기준일 산출 내역 · 실제 발행 여부는 저장 기록에서 확인 · 모의 자료는 발행에 사용하지 않습니다.');
    if(result.matches<minimumComparisons(result.matches))el(audit,'p','지표별 최소 비교 건수까지 유사사례가 '+(minimumComparisons(result.matches)-result.matches)+'건 부족합니다. 독립 비교 축도 2개 이상 필요합니다.');
    const depth=depthStudy[symbol],samples=depth?.periods[market.horizon];
    if(depth?.asOf===day&&depth.from===rows[0].date&&samples?.[0].cases===result.matches){
     const first=samples.find(s=>s.restricted);
     const panel=fold(audit,'이력 시작일별 산출 가능 여부 · 사후 모의');
     el(panel,'small',day+' 기준 · 1.5 저장 종가와 보관 지표 보고값으로 재현한 추정 · 최초 발표판 미확인 · 입력 수는 발행 실적에서 제외');
     if(first)el(panel,'p','비교한 구간 중 1개월 직접 입력 범위로 산출 가능한 최단 구간은 '+first.from+'부터 · 사례 '+first.cases+'건 · 입력 '+first.restricted+'개');
     el(panel,'small','지수만 연장한 경우의 입력 수 / 1개월 직접 입력의 과거 이력 연결 / 전체 보관 지표 연결');
     el(panel,'small','BTC ETF · Farside·Bitbo 재게시 보고값 · 2026-12-24와 12-28 순유입의 증감 방향 추정 · 비교 가능 사례 수와 모의 반영 여부');
     for(const s of samples)el(panel,'p',s.from+'부터 · 사례 '+s.cases+'건 · '+s.indexOnly+' / '+(s.restricted??'보류')+' / '+(s.inputs??'보류')+' · ETF '+s.etfPairs+'건 '+(s.etfUsed?'모의 입력':'보류'));
    }
    for(const v of additional)el(audit,'p',v.label+' · 모의 전용 · 발행용 '+v.role+' · '+v.reason);
   }
   for(const role of ['직접 입력','참고','보류']){
    const group=entries.filter(v=>v.role===role);
    const section=el(roles,'article');
    el(section,'strong',role+' '+group.length+'개');
    if(role==='직접 입력'){
     for(const v of group){
      el(section,'p',v.label+' · '+v.reason);
      el(section,'small',evidence.get(v.id));
     }
     if(evidence.has('gold'))el(section,'small','보조 금 · '+evidence.get('gold'));
     continue;
    }
    for(const reason of new Set(group.map(v=>v.reason))){
     el(section,'p',group.filter(v=>v.reason===reason).map(v=>v.label).join(' · '));
     el(section,'small',reason);
    }
   }
  }
  roles.ontoggle=showRoles;
  showRoles();
  if(id==='institution'){
   const targets=[...publishedOutlooks,...library().filter(r=>r.kind==='target')];
   el(detail,'small','개인 보관본 사후 대조 · 공개일 다음 거래일 종가 기준 · 연말 목표와 공개일 미상 제외 · 개인 자료는 공통 순위에 미반영');
   for(const t of targets.filter(t=>t.index===symbol)){
    el(detail,'p',t.source+' · '+(t.published||'공개일 미상')+' · '+t.target+' · '+targetEvidence(t,rows));
   }
   for(const {h} of stats[symbol]){
    const checks=fixedTargets(targets,rows,symbol,h);
    const mean=key=>fmt(checks.reduce((n,r)=>n+r[key],0)/checks.length);
    const box=fold(detail,periodLabel(h)+' · '+(checks.length?'방향 '+checks.filter(r=>r.correct).length+'/'+checks.length+' · 오차 '+mean('error')+'% / 종가 유지 '+mean('hold')+'%':'평가 보류'));
    if(!checks.length)el(box,'p','고정 만기 대조 가능 자료 없음 · 공개일, 목표일, 종가 연속성, 동일 출처 상충 확인');
    if(checks.length){
     const separate=distinctTargets(checks);
     const avg=key=>fmt(separate.reduce((n,r)=>n+r[key],0)/separate.length);
     el(box,'small','비중복 방향 적중 '+separate.filter(r=>r.correct).length+'/'+separate.length+' · 오차 '+avg('error')+'% / 종가 유지 '+avg('hold')+'% · 중복 제외 '+(checks.length-separate.length)+'건');
    }
    for(const r of checks)el(box,'p',r.date+' → '+r.target+' · 기준 종가 '+fmt(r.base)+' · 기관 '+r.sources+'곳 중앙값 추정 '+fmt(r.estimate)+' · Yahoo Finance 보고 종가 '+fmt(r.end));
   }
   continue;
  }
  for(const {h,hits,up,n,error,hold,ready,points} of stats[symbol]){
   const line=el(detail,'article');
   if(h===market.horizon&&links.has(id)){
    links.get(id).onclick=()=>{
     detail.open=true;
     line.tabIndex=-1;
     line.focus({preventScroll:true});
     line.scrollIntoView({block:'center'});
    };
   }
   el(line,'strong',periodLabel(h)+' · '+fmt(points)+'점');
   el(line,'p',n?'방향 '+hits+'/'+n+' ('+fmt(100*hits/n)+'%) · 평균 오차 '+fmt(error)+'% / 종가 유지 '+fmt(hold)+'% · 차이 '+fmt(error-hold)+'%p':'평가 0건 · 과거 기준일의 비교 가능 표본 부족');
   el(line,'small','모의 보류 '+(720/h-n)+'건 · 연구 기준일 '+(ready?'산출 가능':'사례 또는 지표 이력 부족'));
   if(n)el(line,'small','동일 표본에서 항상 상승 예상 시 '+up+'/'+n+' 적중');
   const rolling=(h===240?study.annual:h===120?study.halfYear:null)?.[symbol][id];
   if(rolling)el(line,'p','20거래일 간격 · 구간 중복으로 배점 제외 · '+(rolling.n?
    '방향 '+rolling.hits+'/'+rolling.n+' · 항상 상승 '+rolling.up+'/'+rolling.n+' · 오차 '+fmt(rolling.error)+'% / 종가 유지 '+fmt(rolling.hold)+'%':'표본 부족'));
   const actual=el(line,'p');
   function scoreIssued(){
    const result=issuedBins(records,rows,{symbol,model:models[id],horizon:h,compareHold:true}).find(([k])=>k===h)?.[1];
    actual.textContent=result?'실제 발행 · 방향 '+result.hits+'/'+result.count+' · 오차 '+fmt(result.error/result.count)+'% / 종가 유지 '+fmt(result.holdError/result.count)+'%':'실제 발행 · 만기 평가 없음';
   }
   scoreIssued();
   if(candidates.includes(id)){
    el(line,'button','실제 발행 기록 보기').onclick=()=>{market.choose(id,h);host.previousElementSibling.scrollIntoView();};
   }else{
    const open=el(line,'button','저장한 전망 기록 보기');
    open.hidden=!records.some(r=>r.symbol===symbol&&r.model===models[id]&&r.horizon===h);
    open.onclick=()=>{
     sessionStorage.setItem('phase25.candidate',id);
     sessionStorage.setItem('phase25.horizon',String(h));
     sessionStorage.setItem('phase25.index',symbol);
     location.reload();
    };
    const button=el(line,'button','현재 후보 전망 계산');
    button.onclick=()=>{
     const f=forecast(rows,id,market.items,false,h);
     button.remove();
     if(!f.estimates.length)return el(line,'p',f.coverage?.hold??'전망 보류 · 유사 사례 '+f.matches+'건');
     el(line,'p',day+' 기준 추정 '+fmt(f.estimates.at(-1).close)+' · 사례 '+f.matches+'건');
     const save=el(line,'button','이 기기에 검증용 전망 저장');
     save.onclick=()=>{
      try{
       const status=record(symbol,rows,new Date(),f,market.inputIssues,market.items);
       records=readStoredIssues(localStorage).records;
       const ok=records.some(r=>r.symbol===symbol&&r.date===day&&r.model===models[id]&&r.horizon===h);
       save.textContent=status==='expired'?'발행 기한 경과 · 저장 제외':
        status==='recalculated'?'재계산값 제외 · 최초 전망 보존':ok?'최초 저장분 유지':'저장 보류';
       if(ok)open.hidden=false;
       save.disabled=ok||status==='expired';
       scoreIssued();
      }catch{save.textContent='저장 공간 확인 필요';}
     };
    };
   }
  }
 }
}
