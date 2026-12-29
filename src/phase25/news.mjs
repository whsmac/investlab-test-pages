import {closeStory,supplierReports} from '../market/phase15-source-brief.mjs';
import {library} from './library.mjs';

// Keep publisher dates separate from the trading session discussed.
export const publishedNews=[{...closeStory,date:closeStory.publishedKst.slice(0,10)},...supplierReports]
 .map(r=>({kind:'news',source:r.source,title:r.title,date:r.date,body:r.text,
   classification:r.kind,marketDay:r.marketDay,url:r.url}));
export const briefingItems=()=>[...publishedNews,...library()];
