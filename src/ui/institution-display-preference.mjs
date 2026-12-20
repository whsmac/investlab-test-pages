// Explicit display preference only; never write source values, accounts or monitoring configuration.
const key=ticker=>{if(!['NDX','SPX'].includes(ticker))throw Error('지수 오류');return 'investlab.phase2.institution-display.v1.'+ticker;};
function valid(groups){return Array.isArray(groups)&&groups.length<=1000&&new Set(groups).size===groups.length&&groups.every(g=>typeof g==='string'&&g.trim()===g&&g.length>0&&g.length<=160);}
export function loadInstitutionDisplayPreference(storage,ticker){
 try{const raw=storage.getItem(key(ticker));if(raw===null)return {groups:null,status:'none'};if(raw.length>200000)return {groups:null,status:'invalid'};const groups=JSON.parse(raw);return valid(groups)?{groups,status:'saved'}:{groups:null,status:'invalid'};}catch{return {groups:null,status:'unavailable'};}
}
export function saveInstitutionDisplayPreference(storage,ticker,groups){try{if(!valid(groups))return false;storage.setItem(key(ticker),JSON.stringify(groups));return true;}catch{return false;}}
export function clearInstitutionDisplayPreference(storage,ticker){try{storage.removeItem(key(ticker));return true;}catch{return false;}}
