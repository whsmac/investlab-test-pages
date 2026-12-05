import {extractSamsungPdfRows,SAMSUNG_PDF_PARSER_VERSION} from './pilot-samsung-pdf-table.mjs?v=20261204-r2';
import {extractSamsungClippedLayout} from './pilot-samsung-clipped-layout.mjs?v=20261205-r3';
export const SAMSUNG_DISPATCH_VERSION='20261206-r4';
export {SAMSUNG_PDF_PARSER_VERSION};
export function extractSamsungStatementPdf(pages){
 const first=pages?.[0];
 const clipped=first?.items?.some(w=>String(w.text).replace(/\s/g,'')==='래일자'&&w.x<66);
 // Never fall back to a different layout after a failed extraction.
 const result=clipped?extractSamsungClippedLayout(pages):extractSamsungPdfRows(pages);
 return {...result,layout:clipped?'CLIPPED_A4':'STANDARD'};
}
