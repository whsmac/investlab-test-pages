export const SAMSUNG_PDF_PARSER_VERSION='20261204-r2';
// Provisional layout profile from observed Samsung printed statement screenshots.
// This parser is review-only until real PDF coordinates are checked by the user.
// Never infer missing cells, omit malformed dated rows or save source data.
const BOUNDS=[.023,.081,.197,.262,.342,.407,.494,.594,.674,.749,.836,.920,.978];
const COLUMNS=[0,1,2,5,8,9];
const compact=s=>String(s??'').replace(/\s+/g,'');
const dateRe=/^\d{4}[-/.]\d{2}[-/.]\d{2}$/;
const numRe=/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/;
const footerRe=/입금액합계|출금액합계|증감\(A-B\)|출력끝|삼성증권\(주\)/;
const markers={0:['거래일자','거래번호'],1:['거래명','종목명'],2:['거래수량','거래단가'],5:['잔고수량'],8:['통화코드','외화거래금액'],9:['외화정산금액','외화예수금액']};
function col(x){for(let i=0;i<BOUNDS.length-1;i++)if(x>=BOUNDS[i]&&x<BOUNDS[i+1])return i;return -1;}
function median(a){const v=[...a].sort((x,y)=>x-y);return v[Math.floor(v.length/2)];}
function lines(items,tolerance){
 const groups=[];
 for(const item of [...items].sort((a,b)=>a.y-b.y||a.x-b.x)){
  let g=groups.at(-1);
  if(!g||Math.abs(g.y-item.y)>tolerance){g={y:item.y,items:[]};groups.push(g);}
  g.items.push(item);
 }
 return groups.map(g=>({y:g.y,text:g.items.sort((a,b)=>a.x-b.x).map(i=>i.text).join(' '),items:g.items}));
}
function pageRows(page){
 const {width,height,items}=page;
 const fail=s=>{throw Error('PDF '+page.page+'페이지: '+s);};
 if(!Number.isFinite(width)||width<=0||!Number.isFinite(height)||height<=0||!Array.isArray(items)||!items.length)fail('페이지 좌표 없음');
 const hs=items.filter(i=>i.height>0&&i.height<width*.05).map(i=>i.height);
 if(!hs.length)fail('글자 높이 확인 불가');
 const h=median(hs),tol=Math.max(.7,Math.min(2.6,h*.28));
 const cells=Array.from({length:12},()=>[]);
 for(const i of items){
  if(![i.x,i.y,i.width,i.height].every(Number.isFinite)||typeof i.text!=='string')fail('좌표 형식 오류');
  const c=col((i.x+i.width/2)/width);
  if(c>=0)cells[c].push(i);
 }
 const groups=cells.map(c=>lines(c,tol));
 const header=groups[0].find(l=>compact(l.text).includes('거래일자'));
 if(!header)fail('거래표 머리글 미인식 · 원본 좌표 검토 필요');
 const headerLines={};
 for(const [k,words] of Object.entries(markers)){
  const around=groups[k].filter(l=>l.y>=header.y-2*h&&l.y<=header.y+3.8*h);
  const t=compact(around.map(l=>l.text).join(''));
  if(!words.every(w=>t.includes(w)))fail('필수 열 머리글 미인식 (열 '+(Number(k)+1)+')');
  headerLines[k]=around.filter(l=>words.some(w=>compact(l.text).includes(w)));
 }
 const headerEnd=Math.max(header.y,...Object.values(headerLines).flat().map(l=>l.y));
 const dates=groups[0].filter(l=>l.y>headerEnd+tol&&dateRe.test(compact(l.text)));
 if(!dates.length)fail('거래일자 행 미인식');
 // Footer is outside the table, may straddle column boundaries.
 const footer=items.filter(i=>i.y>dates.at(-1).y+tol&&(footerRe.test(compact(i.text))||/^\d{1,3}\/\d{1,3}$/.test(compact(i.text))&&i.x/width>.40&&i.x/width<.60)).map(i=>i.y);
 const end=footer.length?Math.min(...footer)-tol:height;
 const starts=dates.map(d=>Math.max(headerEnd+tol,d.y-h*.95));
 // The printed cash/position column has a third heading line:
 // 현금잔액 / 잔고수량 / 펀드평가금액. Only discard the exact known
 // continuation adjacent to its verified heading, never arbitrary pre-row text.
 const positionHeading=headerLines[5].filter(l=>compact(l.text).includes('잔고수량')).at(-1);
 if(positionHeading){
  const continuations=groups[5].filter(l=>l.y>positionHeading.y+tol&&l.y-positionHeading.y<=2.2*h&&l.y<dates[0].y-tol&&/^\/?펀드평가금액\/?$/.test(compact(l.text)));
  if(continuations.length>1)fail('잔고수량 열 머리글 중복');
  if(continuations.length===1)groups[5]=groups[5].filter(l=>l!==continuations[0]);
 }
 // Surface only column and shape, never the unclassified text itself.
 for(const c of COLUMNS){
  const stray=groups[c].filter(l=>l.y>headerEnd+tol&&l.y<starts[0]);
  if(stray.length){
   const kind=stray.some(l=>numRe.test(compact(l.text))||dateRe.test(compact(l.text)))?'숫자/날짜':'문자';
   fail('첫 거래 앞 미분류 표 데이터 (열 '+(c+1)+' · '+kind+' · '+stray.length+'줄)');
  }
 }
 const out=[];
 for(let k=0;k<dates.length;k++){
  const a=starts[k],b=k+1<starts.length?starts[k+1]:end;
  const get=c=>groups[c].filter(l=>l.y>=a&&l.y<b);
  const exact=(c,count,name)=>{
   const g=get(c);
   if(g.length!==count)fail((k+1)+'행 '+name+' 줄 수 불일치 ('+g.length+'/'+count+')');
   // Reject text fragments visibly crossing a neighboring column. Small
   // tolerances allow PDF glyph advance rounding, not multi-column guessing.
   for(const l of g)for(const i of l.items){
    if(i.x/width<BOUNDS[c]-.007||(i.x+i.width)/width>BOUNDS[c+1]+.007)fail((k+1)+'행 '+name+' 열 경계 불일치');
   }
   return g.map(l=>compact(l.text));
  };
  const [day,ref]=exact(0,2,'거래일자/번호');
  if(!dateRe.test(day)||!/^[1-9]\d*$/.test(ref))fail((k+1)+'행 거래일/번호 오류');
  const names=get(1);
  if(names.length<2||names.length>5)fail((k+1)+'행 거래명/종목명 줄 수 불일치');
  for(const l of names)for(const i of l.items)if(i.x/width<BOUNDS[1]-.007||(i.x+i.width)/width>BOUNDS[2]+.007)fail((k+1)+'행 종목명 열 경계 불일치');
  const [qty,price]=exact(2,2,'수량/단가');
  const [_cash,postQty]=exact(5,2,'현금/잔고수량');
  const [currency,gross]=exact(8,2,'통화/외화거래금액');
  const [net,postCash]=exact(9,2,'외화정산/예수금액');
  if(![qty,price,_cash,postQty,gross,net,postCash].every(v=>numRe.test(v))||!['USD','KRW'].includes(currency))fail((k+1)+'행 숫자 또는 통화 오류');
  out.push({'거래일자':day,'거래번호':ref,'거래명':compact(names[0].text),'종목명':names.slice(1).map(l=>l.text).join(' '),'거래수량':qty,'거래단가':price,'잔고수량':postQty,'통화코드':currency,'외화거래금액':gross,'외화정산금액':net,'외화예수금액':postCash,'원본페이지':String(page.page)});
 }
 return out;
}
export function extractSamsungPdfRows(pages){
 if(!Array.isArray(pages)||!pages.length||pages.length>100)throw Error('PDF 페이지 정보 오류');
 const rows=[],keys=new Set(),counts=[];
 for(let i=0;i<pages.length;i++){
  if(pages[i].page!==i+1)throw Error('페이지 순서 오류');
  const extracted=pageRows(pages[i]);counts.push(extracted.length);
  for(const r of extracted){
   const key=r['거래일자'].replace(/[/.]/g,'-')+'|'+r['거래번호'];
   if(keys.has(key))throw Error('PDF 내부 중복 거래일자/번호');
   keys.add(key);rows.push(r);
  }
 }
 if(rows.length>10000)throw Error('최대 거래 수 초과');
 return {rows,counts};
}
