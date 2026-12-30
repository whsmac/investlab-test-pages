// Phase 1.5 aa2085e · only the static close helper is needed by the offline ETF join.
export function reportedWatchClose(ticker,now=Date.now()){
 if(ticker!=='SPCX'||now<Date.parse('2026-12-29T21:00:00Z'))return null;
 return {value:154.50,date:'2026-12-29',quoteTime:Date.parse('2026-12-29T21:00:00Z'),
  label:'공개 정규장 종가(12/30 확인) · 최신 시세 확인 전 참고',source:'Yahoo Finance · 보고',url:'https://finance.yahoo.com/quote/SPCX/'};
}
