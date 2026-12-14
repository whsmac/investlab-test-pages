// Ordered report selection: stable IDs, explicit actions, no automatic inclusion.
const req=(v,m)=>{if(!v)throw Error(m);};
const stances=['support','counter','uncertain'];
export function editReportSelection(selection,allowed,action){
 req(selection instanceof Map&&allowed instanceof Set&&selection.size<=50&&[...selection].every(([id,s])=>allowed.has(id)&&stances.includes(s)),'선택 자료 규격 오류');
 req(action&&allowed.has(action.id),'보고서 기간에 포함된 후보만 선택 가능');
 const {id,type,stance}=action,next=new Map(selection);
 if(type==='include'){req(stances.includes(stance)&& (next.has(id)||next.size<50),'선택 한도 또는 근거 분류 오류');next.set(id,stance);}
 else if(type==='exclude')next.delete(id);
 else if(type==='stance'){req(next.has(id)&&stances.includes(stance),'선택 자료와 근거 분류 확인');next.set(id,stance);}
 else if(type==='up'||type==='down'){
  req(next.has(id),'선택 자료 확인');const entries=[...next],i=entries.findIndex(x=>x[0]===id),j=i+(type==='up'?-1:1);
  if(j>=0&&j<entries.length){[entries[i],entries[j]]=[entries[j],entries[i]];return new Map(entries);}
 }else throw Error('선택 작업 오류');
 return next;
}
