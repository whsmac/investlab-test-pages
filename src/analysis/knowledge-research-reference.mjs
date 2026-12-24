import {parseSharedCompose,forecastContextReference,forecastComposeText,forecastReopenLink,researchContextReference,researchComposeText,parseEventReopen,eventContextReference,eventComposeText} from './shared-compose-context.mjs';
import {knowledgeKstDay} from './knowledge-drafts.mjs';

const sourcePages=Object.freeze({'08':'market-research-overview.html','09':'pattern-research.html','10':'long-risk-research.html','14':'institution-outlook.html'});
const restorableModules=new Set(['08','09','10','14']);
const forecastPrefix='조회 조건 참조: ',researchPrefix='연구 조회 조건 참조: ';
const referencePrefixes=['조회 조건 참조:','연구 조회 조건 참조:','이벤트 조회 조건 참조:'];
const referenceLines=body=>typeof body==='string'&&body.length<=30000?body.split('\n').filter(l=>referencePrefixes.some(p=>l.trimStart().startsWith(p))):null;

// Public query coordinates only; no note identifier, price, account field or source text.
export function privateQueryOrigin(hash){
 const x=parseSharedCompose(hash);
 if(!x)return null;
 const forecast=x.forecast;
 if(!forecast&&(!x.research||!Object.hasOwn(sourcePages,x.module)))return null;
 const prefix=forecast?forecastPrefix:researchPrefix;
 const reference=forecast?forecastContextReference(forecast):researchContextReference(x.module,x.research);
 if(reference!==prefix+hash)return null;
 const description=forecast?forecastComposeText(forecast):researchComposeText(x.module,x.research);
 const exactHref=forecast?forecastReopenLink(reference):null;
 const restoreControls=restorableModules.has(x.module);
 return {module:x.module,ticker:x.ticker,reference,description,href:exactHref||sourcePages[x.module]+(restoreControls?hash:''),exact:!!exactHref,restoreControls};
}

export function readPrivateQueryReference(body,tickers){
 const lines=referenceLines(body);
 if(lines?.length!==1||!Array.isArray(tickers)||tickers.length!==1)return null;
 const line=lines[0],prefix=[forecastPrefix,researchPrefix].find(p=>line.startsWith(p));
 if(!prefix)return null;
 const origin=privateQueryOrigin(line.slice(prefix.length));
 return origin&&origin.reference===line&&origin.ticker===tickers[0]?origin:null;
}

export function appendPrivateQueryReference(body,origin){
 if(typeof body!=='string'||!body.trim()||!origin)return {body,status:'empty'};
 const lines=referenceLines(body);
 if(!lines)return {body,status:'too-long'};
 if(lines.length)return {body,status:lines.length===1&&lines[0]===origin.reference?'same':'conflict'};
 const next=body+'\n'+origin.reference;
 return next.length<=5000?{body:next,status:'added'}:{body,status:'too-long'};
}

// The same canonical declaration used by private entry and exact lookup; a date
// alone is not an event identity and a general module link is not a query.
export function exactPrivateResearchContext(hash){
 const query=privateQueryOrigin(hash);
 if(query)return {...query,kind:'query'};
 const event=parseEventReopen(hash);
 return event?.number?{module:'11',ticker:event.ticker,reference:eventContextReference(event),description:eventComposeText(event),kind:'event'}:null;
}

// Recover only a single canonical user declaration from a local body. This does
// not certify where the body was written or the underlying evidence.
export function declaredExactPrivateResearchContext(body){
 const lines=referenceLines(body);
 if(lines?.length!==1)return null;
 const line=lines[0],prefix=referencePrefixes.find(p=>line.startsWith(p+' '));
 if(!prefix)return null;
 const x=exactPrivateResearchContext(line.slice(prefix.length+1));
 return x?.reference===line?x:null;
}

// Current saved research, not evidence known on the historical query date.
// Keep every matching version distinct; never substitute the latest revision
// if it changed the declared coordinates. A reply must resolve to that exact
// parent version and cannot carry conflicting explicit coordinates.
export function exactPrivateResearchHistory(records,context,asOf){
 if(!context||!Array.isArray(records))return [];
 const eligible=records.filter(r=>r.visibility==='private_tab'&&r.reviewStatus==='unverified'&&r.modelEligible===false&&knowledgeKstDay(r.createdAt)<=asOf);
 const latest=new Map(),children=new Map(),key=r=>JSON.stringify([r.id,r.version]);
 for(const r of eligible){
  latest.set(r.id,Math.max(r.version,latest.get(r.id)??0));
  if(r.related){const k=key(r.related),list=children.get(k)??[];list.push(r);children.set(k,list);}
 }
 const rightTicker=r=>r.tickers.length===1&&r.tickers[0]===context.ticker;
 const matches=r=>{const lines=referenceLines(r.body);return rightTicker(r)&&lines?.length===1&&lines[0]===context.reference;};
 const matched=eligible.filter(matches).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.version-a.version);
 const annotate=r=>({record:r,latest:r.version===latest.get(r.id),expired:!!(r.expiresDate&&r.expiresDate<asOf)});
 return matched.map(r=>{
  const replies=[],seen=new Set([key(r)]);
  function visit(parent,depth){
   for(const child of children.get(key(parent))??[]){
    const k=key(child);if(seen.has(k))continue;seen.add(k);
    // A separate explicit declaration is searched in its own context, never
    // inferred from the parent; malformed or multiple references fail closed.
    if(!rightTicker(child)||referenceLines(child.body)?.length!==0)continue;
    replies.push({...annotate(child),depth,parentTitle:parent.title,parentVersion:parent.version});visit(child,depth+1);
   }
  }
  visit(r,1);
  return {...annotate(r),replies};
 });
}

// Restoration concerns public controls only; a canonical URL never asserts the
// original source packet, hidden settings, actual data or results are identical.
export function readPublicResearchReturn(module,hash){
 if(!restorableModules.has(module))return null;
 const x=parseSharedCompose(hash),origin=privateQueryOrigin(hash);
 return x?.module===module&&origin?.restoreControls?{context:x.research,description:origin.description}:null;
}
export function publicResearchCoordinatesEqual(module,a,b){
 const x=researchContextReference(module,a),y=researchContextReference(module,b);
 return !!x&&x===y;
}
