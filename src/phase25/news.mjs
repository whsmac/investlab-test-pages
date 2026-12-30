import {HBM_ASP_REFERENCE as asp} from '../market/phase15-hbm-asp-reference.mjs';
import {aspDescription} from './hbm.mjs';
import {closeStory,supplierReports} from '../market/phase15-source-brief.mjs';
import {library} from './library.mjs';

// Keep publisher dates separate from the trading session discussed.
export const publishedNews=[{...closeStory,date:closeStory.publishedKst.slice(0,10)},...supplierReports,
 {source:asp.source,date:asp.publishedOn,kind:asp.kind,url:asp.url,title:'삼성전자 HBM 혼합 평균판매가격 전망',text:aspDescription}]
 .map(r=>({kind:'news',source:r.source,title:r.title,date:r.date,body:r.text,
   classification:r.kind,marketDay:r.marketDay,url:r.url}));
export const briefingItems=(items=library())=>[...publishedNews,...items];
