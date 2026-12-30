import {HBM_ASP_REFERENCE as asp} from '../market/phase15-hbm-asp-reference.mjs';
import {aspDescription} from './hbm.mjs';
import {publicReports} from './public-news.mjs';
import {library} from './library.mjs';

// Keep publisher dates separate from the trading session discussed.
export const publishedNews=[...publicReports,
 {source:asp.source,date:asp.publishedOn,kind:asp.kind,url:asp.url,title:'삼성전자 HBM 혼합 평균판매가격 전망',text:aspDescription}]
 .map(r=>({kind:'news',source:r.source,title:r.title,date:r.date,body:r.text,
   observationBasis:r.observationBasis,classification:r.observationBasis?r.kind+' · '+r.observationBasis:r.kind,marketDay:r.marketDay,url:r.url}));
export const briefingItems=(items=library())=>[...publishedNews,...items];
