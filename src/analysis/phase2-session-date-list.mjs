// Manual one-column trading-day list adapter. No source acquisition or persistence.
import {readLocalSessionPacket,SESSION_PACKET_FORMAT,MAX_SESSION_FILE_BYTES} from './phase2-forecast-local-sessions.mjs';
const req=(x,m)=>{if(!x)throw Error(m);};
export function parseLocalSessionDateList(text){
 req(typeof text==='string'&&text.length>0&&new TextEncoder().encode(text).length<=MAX_SESSION_FILE_BYTES,'거래일 목록 최대 512KB');
 const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 if(['date','날짜','거래일'].includes(lines[0]?.toLowerCase()))lines.shift();
 req(lines.length>0&&lines.length<=12000,'날짜 목록 1~12,000개 필요');
 const seen=new Set(),dates=[];
 for(const [i,raw] of lines.entries()){
  // ISO only, no ambiguous locale dates, multiple columns, inferred weekdays, or silent deletion.
  req(/^\d{4}-\d{2}-\d{2}$/.test(raw)&&Number.isFinite(Date.parse(raw))&&new Date(raw).toISOString().slice(0,10)===raw&&raw>='2000-01-01'&&raw<='2099-12-31','날짜 목록 '+(i+1)+'번째 항목 형식 확인 (YYYY-MM-DD 단일 열)');
  req(!seen.has(raw),'거래일 목록 중복: '+raw);
  seen.add(raw);dates.push(raw);
 }
 return dates.sort();
}
export function buildLocalSessionDeclaration({exchange,sourceRef,capturedKst,from,through,dateList,complete=false},{consent=false,asOf}={}){
 req(consent===true&&complete===true,'자료 이용조건 및 전체 기간 거래일 목록 확인');
 req(typeof capturedKst==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(capturedKst),'확보 일시 (한국시간) 확인');
 const packet={format:SESSION_PACKET_FORMAT,exchange,sourceRef:typeof sourceRef==='string'?sourceRef.trim():sourceRef,capturedAt:capturedKst+':00+09:00',coverage:'complete-declared',from,through,sessions:parseLocalSessionDateList(dateList)};
 return readLocalSessionPacket(packet,{consent,asOf});
}
