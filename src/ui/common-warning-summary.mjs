// Never use a destination supplied in notice text.
const destinations=new Map([
 ['08',['시장 종합현황','market-research-overview.html']],
 ['09',['과거 유사패턴','pattern-research.html']],
 ['10',['시장 구조·중장기','long-risk-research.html']],
 ['11',['시장 이벤트','market-inflection-research.html']],
 ['12',['예측성과·자료','model-review.html']],
 ['13',['지식센터','knowledge-center.html']],
 // New 14 and legacy 15 both refer to institutions. Briefings moved to 13.
 ['14',['기관 전망·투자동향','institution-outlook.html']],
 ['15',['기관 전망·투자동향','institution-outlook.html']]
]);
export function appendNoticeLink(parent,notice){
 const destination=destinations.get(notice.module);
 if(!destination)return;
 const link=parent.ownerDocument.createElement('a');
 link.href=destination[1];
 link.target='_blank';
 link.rel='noopener noreferrer';
 link.textContent=destination[0]+' 열기';
 parent.append(link);
}
export function renderWarningSummary(root,view){
 root.replaceChildren();
 root.hidden=!view.warnings.length;
 if(root.hidden)return;
 const add=(parent,tag,text)=>{
  const node=root.ownerDocument.createElement(tag);
  node.textContent=text;
  parent.append(node);
  return node;
 };
 add(root,'h3','활성 중요·경고 '+view.warnings.length+'건');
 add(root,'p','열람하거나 팝업을 닫아도 해소 전까지 표시됩니다.');
 for(const n of view.warnings){
  const detail=add(root,'details','');
  add(detail,'summary',(n.priority==='important'?'중요':'경고')+' · '+n.title);
  add(detail,'p',n.body);
  add(detail,'p','버전 '+n.version+' · '+n.publishedAt);
  appendNoticeLink(detail,n);
 }
}

export function renderGeneralHeadlines(root,view){
 const headlines=view.latest.filter(n=>n.priority==='general'&&n.status==='active');
 root.replaceChildren();
 root.hidden=!headlines.length;
 if(root.hidden)return;
 const doc=root.ownerDocument;
 const heading=doc.createElement('h3');
 heading.textContent='일반 소식';
 const list=doc.createElement('ul');
 for(const n of headlines){
  const item=doc.createElement('li');
  item.textContent=n.title+' ';
  appendNoticeLink(item,n);
  list.append(item);
 }
 root.append(heading,list);
}
