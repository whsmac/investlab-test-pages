export function downloadPrivateMarketReference(packet){
 const url=URL.createObjectURL(new Blob([JSON.stringify(packet)],{type:'application/json'})),a=document.createElement('a');
 a.href=url;a.download='INVESTLAB-private-market-'+packet.module+'-'+packet.snapshot.ticker+(packet.module==='10'?'-'+packet.snapshot.months+'m':'')+'.json';
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
