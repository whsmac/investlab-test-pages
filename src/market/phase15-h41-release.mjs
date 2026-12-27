// H.4.1 selected official release cells, normalized locally (no new network route).
// Table 1 Wednesday levels (not weekly averages); Table 5 consolidated Wednesday
// column supplies total assets and corroborates all three balance measures.
const fields1=Object.freeze({'U.S. Treasury securities':'fed_treasuries','Reserve balances with Federal Reserve Banks':'bank_reserves','U.S. Treasury, General Account':'tga'});
const fields5=Object.freeze({'Total assets':'fed_assets','U.S. Treasury securities':'fed_treasuries','Other deposits held by depository institutions':'bank_reserves','U.S. Treasury, General Account':'tga'});
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const day=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const fail=()=>{throw Error('H.4.1 official release selected-cell shape/date/series mismatch');};
const positiveInt=s=>typeof s==='string'&&/^[1-9]\d*$/.test(s)&&Number.isSafeInteger(Number(s));
export function h41SelectedRows(snapshot){
 if(!exact(snapshot,['releaseDate','sourceUrl','observationDate','table1','table5'])||!day(snapshot.releaseDate)||!day(snapshot.observationDate)||snapshot.sourceUrl!=='https://www.federalreserve.gov/releases/h41/'+snapshot.releaseDate.replaceAll('-','')+'/'||new Date(snapshot.observationDate+'T00:00:00Z').getUTCDay()!==3||Date.parse(snapshot.releaseDate)-Date.parse(snapshot.observationDate)<=0||Date.parse(snapshot.releaseDate)-Date.parse(snapshot.observationDate)>7*86400000)fail();
 const checkTable=(t,labels)=>{
  if(!exact(t,['unit','column','date','rows'])||t.unit!=='Millions of dollars'||t.column!=='Wednesday'||t.date!==snapshot.observationDate||!Array.isArray(t.rows)||t.rows.length!==Object.keys(labels).length)fail();
  const pairs=new Map();for(const r of t.rows){if(!Array.isArray(r)||r.length!==2||!Object.hasOwn(labels,r[0])||pairs.has(labels[r[0]])||!positiveInt(r[1]))fail();pairs.set(labels[r[0]],r[1]);}return pairs;
 };
 const one=checkTable(snapshot.table1,fields1),five=checkTable(snapshot.table5,fields5);
 for(const [id,v] of one)if(v!==five.get(id))fail();
 if([...one.values()].some(x=>Number(x)>Number(five.get('fed_assets'))))fail();
 return Object.fromEntries(['fed_assets','fed_treasuries','bank_reserves','tga'].map(id=>[id,[[snapshot.observationDate,five.get(id)]]]));
}
