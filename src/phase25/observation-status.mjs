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
