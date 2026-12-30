import {validDay} from '../market/phase15-model.mjs';

// Only instants with an explicit zone identify a UTC availability day.
export function timestampDay(at){
 if(typeof at!=='string'||!validDay(at.slice(0,10))||
    !/^.{10}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(at))return null;
 const ms=Date.parse(at);
 return Number.isFinite(ms)?new Date(ms).toISOString().slice(0,10):null;
}

// Phase 1.5 keeps BLS footnotes on the observation, unlike the ECOS flag.
export function preliminary(row){
 return !!row.provisional||Array.isArray(row.footnotes)&&row.footnotes.some(f=>f?.code==='P');
}
export function pendingReason(row){
 if(row.state==='revision')return '정정 대조 필요';
 if(row.state==='single')return '단일 원천 확인 대기';
 if(preliminary(row))return '잠정값';
 if(row.forecast)return '전망값';
 return null;
}
