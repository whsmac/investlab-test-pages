import {publicWatchClosePoints} from '../market/phase15-heatmap-followup.mjs';
import {renderScalarChart} from './phase15-scalar-chart.mjs';
import {WATCH_QUOTE_CHECK_LABELS} from '../market/phase15-watchlist-quotes.mjs';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const num=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:2}):'—';
const button=(label,action)=>{const b=el('button','',label);b.type='button';b.onclick=action;return b;};
export function renderWatchlistRead(root,controller,options={}){
 const view=controller.view(options);root.replaceChildren();
 if(view.status!=='ready')root.append(el('p','muted',view.message));
 const edit=el('a','muted','통합원장 관심종목 관리');edit.href='./pilot-ledger.html#watchManagement';const admin=el('details','tracker-details');admin.append(el('summary','','관심종목 관리 및 갱신 상태'),edit);root.append(admin);
 if(view.status==='inactive'){root.append(button('본인 인증 후 관심종목 불러오기',()=>void controller.open({consent:true})));return;}
 if(view.status==='checking'){root.append(button('조회 취소',()=>controller.clear()));return;}
 if(view.updatedAt)admin.append(el('p','muted','원장 저장 시각 '+view.updatedAt+' · '+view.count+'개'));
 const known=view.items.filter(x=>x.latest&&x.source).length,comparable=view.items.filter(x=>x.change&&x.source).length;
 if(known!==view.count||comparable!==view.count)admin.append(el('small','muted','종가 '+known+'/'+view.count+' · 기간 비교 '+comparable+'/'+view.count));
 const quotes=view.items.filter(x=>x.quote).length;
 if(quotes||view.quotePending)admin.append(el('p','muted','공통 시세 보완 '+quotes+'개'+(view.quotePending?' · 확인 중':'')+' · 종가 이력·기간 수익률과 별도'));
 const list=el('ul','phase15-members');
 for(const x of view.items){
  const li=el('li','phase15-watch-row'),value=el('div','tracker-watch-head'),detail=el('details','tracker-details');detail.append(el('summary','','가격·출처 상세'));
  value.append(el('strong','',x.ticker));
  if(x.quote){
   const q=x.quote,at=new Date(q.quoteTime).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'});
   value.append(el('strong','tracker-watch-price',num(q.value)+' USD'),el('small','muted',q.date+' · '+q.label));detail.append(el('p','muted',at+' KST · 최신 체결, 종가와 별도'));
   const a=el('a','muted',q.source);a.href=q.url;a.target='_blank';a.rel='noopener noreferrer';detail.append(a);
  }else if(x.reportedClose){
   const q=x.reportedClose;
   value.append(el('strong','tracker-watch-price',num(q.value)+' USD'),el('small','muted',q.date+' · '+q.label));
   const a=el('a','muted',q.source);a.href=q.url;a.target='_blank';a.rel='noopener noreferrer';detail.append(a);
   if(x.quoteCheck)detail.append(el('div','muted',WATCH_QUOTE_CHECK_LABELS[x.quoteCheck]||x.status));
  }else{
   const change=x.change||x.listingChange;
   value.append(el('strong','tracker-watch-price',x.latest?num(x.latest.value)+' USD':'가격 미확인'),el('span',change?.value>0?'positive':change?.value<0?'negative':'muted',change?(x.listingChange?'상장 후 ':'')+(change.value>0?'+':'')+num(change.value)+' '+change.unit:'기간 등락 미확인'),el('small','muted',x.latest?.date||x.status));
   if(x.listingDate)detail.append(el('p','muted','상장일 '+x.listingDate+' · 선택 기간 전체 수익률 아님'));
  }
  if(x.baseline)detail.append(el('span','muted','비교 '+x.baseline));
  if(x.source?.checkedAt)detail.append(el('p','muted','정규장 종가 · 공개 이력 확인 '+x.source.checkedAt));
  if(x.source?.publishedAt)detail.append(el('p','muted','기존 자동수집 파일 게시 '+new Date(x.source.publishedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})+' KST'));
  if(x.source?.stale)detail.append(el('p','muted','최신 종가 지연 · 마지막 확인 거래일 기준'));
  if(x.source){const link=el('a','muted',x.source.label);link.href=x.source.url;link.target='_blank';link.rel='noopener noreferrer';detail.append(link);}
  li.append(value);
  if(x.source&&x.points?.some((p,i)=>i>0&&!p.breakBefore))li.append(renderScalarChart({id:x.ticker,label:x.ticker,kind:'price',unit:'USD',references:[],cadence:'일간',binding:{source:x.source.label,sourceUrl:x.source.url}},{points:x.points,latest:x.latest,change:x.change,baseline:x.baseline,status:x.status},{interactive:true}));
  else {
   // Reuse the heatmap's verified sparse close observations, never the after-hours quote.
   const points=publicWatchClosePoints(x.ticker);
   if(points.length>=2){
    li.append(el('p','muted','일별 종가 이력 부족'));
    detail.append(el('p','muted','공개 종가 '+points.length+'점 · 선택 기간 수익률 아님'));
    for(const p of points){const a=el('a','muted',p.date+' · '+num(p.value)+' USD · 보고');a.href=p.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';detail.append(a);}
   }else li.append(el('p','muted','비교 가능한 종가 이력 부족'));
  }
  li.append(detail);
  list.append(li);
 }
 admin.append(button('다시 조회',()=>typeof options.onRefresh==='function'?options.onRefresh():void controller.open({consent:true})),button('본인 목록 해제',()=>controller.clear()));root.prepend(list);
}

