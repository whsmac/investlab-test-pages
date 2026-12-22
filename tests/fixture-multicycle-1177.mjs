const day=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),roles=['growth','defensive','leveraged','cash'];
function packet(){
 const sessions=[0,1,2,3,4,10,11,12,13,14].map(i=>({date:day(i),closeAt:day(i)+'T20:00:00Z'}));
 const levels=[100,80,60,90,100,100,110,120,130,140];
 return {format:'INVESTLAB_MULTICYCLE_ALLOCATION_LOCAL_V1',classification:'synthetic',plan:{currency:'USD',lockedAt:'2023-12-01T00:00:00Z',calendarId:'fixture',cycles:[{id:'a',kind:'contraction',startDate:day(0),endDate:day(4)},{id:'b',kind:'expansion',startDate:day(10),endDate:day(14)}],assets:{growth:600,defensive:100,leveraged:100},cash:200,reserveFloor:100,buyAsset:'growth',costBps:0,fixedCashPct:20,riskCashPct:{low:10,neutral:20,high:50},dipThresholds:[15,30],mixWeights:{growth:40,defensive:30,leveraged:10,cash:20},rebalanceEvery:5},series:Object.fromEntries(roles.map(k=>[k,{id:k,providerId:'fixture',currency:'USD',basis:k==='cash'?'single-session-cash-return':'total-return-level'}])),sessions,observations:sessions.flatMap((s,i)=>roles.map(k=>({date:s.date,role:k,seriesId:k,value:k==='cash'?0:k==='growth'?levels[i]:100,availableAt:s.closeAt,sourceRef:'fixture'}))),risk:sessions.map(s=>({date:s.date,state:'high',availableAt:s.closeAt,sourceRef:'fixture'}))}
}
export {day,roles,packet};
