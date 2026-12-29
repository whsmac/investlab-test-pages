import {evidenceLines} from '../market/phase15-public-evidence.mjs';
const el=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x;};
function addLink(node,url,label){
 if(!url||!label||!url.startsWith('https://'))return;
 const a=el('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';node.append(a);
}
export function renderPublicEvidence(id,open=false){
 const rows=evidenceLines(id);if(!rows.length)return null;
 const panel=el('details');panel.className='phase15-reference-history';panel.dataset.detailKey='b229-b230-public';panel.open=open;
 panel.append(el('summary','공개 참고·정의 대조 (기존 관측 별도)'));
 for(const r of rows){const p=el('p',r.title+' · '+r.detail+' ');p.className='muted';addLink(p,r.url,r.source);if(r.additionalUrl){p.append(el('span',' · '));addLink(p,r.additionalUrl,r.additionalSource);}panel.append(p);}
 return panel;
}
