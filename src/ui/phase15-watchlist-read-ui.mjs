import {renderScalarChart} from './phase15-scalar-chart.mjs';
import {WATCH_QUOTE_CHECK_LABELS} from '../market/phase15-watchlist-quotes.mjs';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const num=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:2}):'—';
const button=(label,action)=>{const b=el('button','',label);b.type='button';b.onclick=action;return b;};
export function renderWatchlistRead(root,controller,options={}){
 const view=controller.view(options);root.replaceChildren();
 root.append(el('p','muted','통합원장의 기존 서버 저장 목록만 조회 · 관심종목 편집은 통합원장에서만 · 기존 1단계 종가 우선 · 없는 종목만 기존 공통 시세 경로 보완'),el('p',view.status==='ready'?'muted':'warning',view.message));
 const edit=el('a','muted','통합원장 관심종목 관리');edit.href='./pilot-ledger.html#watchManagement';root.append(edit);
 if(view.status==='inactive'){root.append(button('본인 인증 후 관심종목 불러오기',()=>void controller.open({consent:true})));return;}
 if(view.status==='checking'){root.append(button('조회 취소',()=>controller.clear()));return;}
 if(view.updatedAt)root.append(el('p','muted','원장 저장 시각 '+view.updatedAt+' · '+view.count+'개'));
 const known=view.items.filter(x=>x.latest&&x.source).length,comparable=view.items.filter(x=>x.change&&x.source).length;
 root.append(el('p','muted','기존 종가 확인 '+known+'/'+view.count+' · 선택 기간 비교 '+comparable+'/'+view.count+' · 종목별 가격 기준일·원천 아래 표시'));
 const quotes=view.items.filter(x=>x.quote).length;
 if(quotes||view.quotePending)root.append(el('p','muted','공통 시세 보완 '+quotes+'개'+(view.quotePending?' · 확인 중':'')+' · 종가 이력·기간 수익률과 별도'));
 const list=el('ul','phase15-members');
 for(const x of view.items){
  const li=el('li','phase15-watch-row'),value=el('div');
  value.append(el('strong','',x.ticker));
  if(x.quote){
   const q=x.quote,at=new Date(q.quoteTime).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'});
   value.append(el('div','muted',num(q.value)+' USD · '+q.date+' · '+q.label+' · '+at+' KST · 기간 변화 미확인'));
   const a=el('a','muted',q.source);a.href=q.url;a.target='_blank';a.rel='noopener noreferrer';value.append(a);
  }else if(x.reportedClose){
   const q=x.reportedClose;
   value.append(el('div','muted',num(q.value)+' USD · '+q.date+' · '+q.label+' · 기간 변화 미확인'));
   const a=el('a','muted',q.source);a.href=q.url;a.target='_blank';a.rel='noopener noreferrer';value.append(a);
   if(x.quoteCheck)value.append(el('div','muted',WATCH_QUOTE_CHECK_LABELS[x.quoteCheck]||x.status));
  }else value.append(el('div','muted',(x.latest?num(x.latest.value)+' · '+x.latest.date:'가격 미확인')+' · '+(x.change?num(x.change.value)+' '+x.change.unit:'—')+' · '+(!x.latest&&x.quoteCheck?(WATCH_QUOTE_CHECK_LABELS[x.quoteCheck]||x.status):x.status)));
  if(x.baseline)value.append(el('span','muted','비교 '+x.baseline));
  if(x.source){const link=el('a','muted',x.source.label);link.href=x.source.url;link.target='_blank';link.rel='noopener noreferrer';value.append(link);}
  li.append(value);
  if(x.source&&x.points?.length>=2)li.append(renderScalarChart({id:x.ticker,label:x.ticker,kind:'price',unit:'USD',references:[],cadence:'일간',binding:{source:x.source.label,sourceUrl:x.source.url}},{points:x.points,latest:x.latest,change:x.change,baseline:x.baseline,status:x.status},{interactive:true}));
  else li.append(el('p','muted','선택 기간 비교 가능한 종가 이력 부족'));
  list.append(li);
 }
 root.append(list,button('다시 조회',()=>void controller.open({consent:true})),button('본인 목록 해제',()=>controller.clear()));
}

