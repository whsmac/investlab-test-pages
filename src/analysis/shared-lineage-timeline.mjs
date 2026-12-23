// Read-only timeline of existing synthetic research lineage; no independent evidence inference.
import {eligibleSharedDemoRecords} from './shared-knowledge-lookup.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export function sharedLineageTimeline(records,id,{asOf,kind='all',limit=50,offset=0}={}){
 if(!['all','research','feedback','derived','ai_answer'].includes(kind)||!Number.isInteger(limit)||limit<1||limit>500||!Number.isInteger(offset)||offset<0)throw Error('연구 이력 조회 조건 오류');
 const eligible=eligibleSharedDemoRecords(records,{asOf}),by=new Map(eligible.map(r=>[r.id,r])),selected=by.get(id);
 if(!selected)return {rows:[],matched:0,total:0,rootIds:[],selectedAvailable:false,modelEligible:false};
 const roots=new Map(),ancestors=new Set();
 for(const r of eligible){const set=new Set();if(!r.parent_ids.length)set.add(r.id);else for(const p of r.parent_ids)for(const root of roots.get(p))set.add(root);roots.set(r.id,set);}
 function visit(key){for(const p of by.get(key).parent_ids)if(!ancestors.has(p)){ancestors.add(p);visit(p);}}visit(id);
 const descendants=new Set();for(const r of eligible)if(r.parent_ids.some(p=>p===id||descendants.has(p)))descendants.add(r.id);
 const rootIds=[...roots.get(id)].sort(),same=new Set(rootIds);
 const all=eligible.filter(r=>[...roots.get(r.id)].some(k=>same.has(k))).map(r=>({record:r,relation:r.id===id?'selected':ancestors.has(r.id)?'ancestor':descendants.has(r.id)?'descendant':'shared-root',rootIds:[...roots.get(r.id)].sort()})).sort((a,b)=>instant(a.record.created_at)-instant(b.record.created_at)||a.record.id.localeCompare(b.record.id));
 const matches=all.filter(x=>kind==='all'||x.record.entry_kind===kind);
 return {rows:matches.slice(offset,offset+limit),matched:matches.length,total:all.length,rootIds,selectedAvailable:true,modelEligible:false};
}
