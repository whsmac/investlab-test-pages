import {nativeHistoryLinks} from '../market/phase15-native-history-links.mjs';
export function renderNativeHistoryLinks(id,view){
 const links=nativeHistoryLinks(id,view);if(!links.length)return null;
 const el=(t,txt)=>{const n=document.createElement(t);if(txt)n.textContent=txt;return n;};
 const block=el('div');block.className='phase15-native-source';
 const heading=el('p','원천에서 장기 이력 직접 보기 · InvestLab 내부 그래프/수집 미연결');heading.className='muted';block.append(heading);
 for(const row of links){
  const a=el('a',row.label);a.href=row.url;a.target='_blank';a.rel='noopener noreferrer';
  const p=el('p');p.append(a,el('span',' · '+row.detail));block.append(p);
 }
 return block;
}
