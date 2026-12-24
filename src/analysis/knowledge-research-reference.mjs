import {parseSharedCompose,forecastContextReference,forecastComposeText,forecastReopenLink,researchContextReference,researchComposeText} from './shared-compose-context.mjs';

const sourcePages=Object.freeze({'08':'market-research-overview.html','09':'pattern-research.html','10':'long-risk-research.html','14':'institution-outlook.html'});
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
 return {module:x.module,ticker:x.ticker,reference,description,href:exactHref||sourcePages[x.module],exact:!!exactHref};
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
