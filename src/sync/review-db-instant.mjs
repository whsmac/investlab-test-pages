// PostgreSQL JSON timestamptz can contain six fractional digits; UI precision is milliseconds.
// Reject malformed dates and preserve the original server value separately where needed.
import {parseResearchInstant as instant} from '../analysis/phase2-common-contracts.mjs';
export function reviewDbInstant(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(value))throw Error('서버 시각 형식 오류');
 const s=value.replace(/(\.\d{3})\d+(?=Z|[+-])/, '$1'),ms=instant(s);if(ms===null)throw Error('서버 시각 오류');return new Date(ms).toISOString();
}
