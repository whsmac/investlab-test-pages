// Official notice metadata only. Notices are planned exercises, not observed auctions.
// No collection activation or deduction of "regular" from a missing match.
export const EXERCISE_NOTICE_REVIEW=Object.freeze({from:'2023-12-27',through:'2026-12-27',archive:'https://www.newyorkfed.org/markets/rrp_op_policies.html'});
const entry=(notice,operationType,operationDate,settlementDate,maturityDate,closeTime)=>Object.freeze({noticeDate:'20'+notice.slice(0,2)+'-'+notice.slice(2,4)+'-'+notice.slice(4),sourceUrl:'https://www.newyorkfed.org/markets/opolicy/operating_policy_'+notice,operationType,operationDate,settlementDate,maturityDate,closeTime});
export const EXERCISE_NOTICES=Object.freeze([
 entry('240502','Reverse Repo','2024-05-08','2024-05-08','2024-05-09','10:30'),
 entry('240502','Repo','2024-05-09','2024-05-09','2024-05-10','10:15'),
 entry('240919','Repo','2024-09-24','2024-09-24','2024-09-27','10:45'),
 entry('241009','Reverse Repo','2024-10-16','2024-10-16','2024-10-17','11:00'),
 entry('250117','Repo','2025-01-24','2025-01-24','2025-01-27','10:15'),
 entry('250117','Reverse Repo','2025-01-24','2025-01-24','2025-01-27','11:00'),
 entry('250212','Repo','2025-02-26','2025-02-26','2025-02-27','10:15'),
 entry('250212','Reverse Repo','2025-02-27','2025-02-27','2025-02-28','10:30'),
 entry('250220','Repo','2025-03-05','2025-03-05','2025-03-06','08:30'),
 entry('250814','Repo','2025-08-21','2025-08-21','2025-08-26','10:45'),
 entry('251002','Repo','2025-10-08','2025-10-08','2025-10-09','10:30'),
 entry('251031','Repo','2025-11-05','2025-11-05','2025-11-06','10:15'),
 entry('251031','Reverse Repo','2025-11-05','2025-11-05','2025-11-06','11:00'),
 entry('260211','Repo','2026-02-18','2026-02-19','2026-02-20','10:45'),
 entry('260506','Reverse Repo','2026-05-13','2026-05-13','2026-05-14','10:30'),
 entry('260506','Repo','2026-05-27','2026-05-27','2026-05-28','10:30'),
 entry('261013','Repo','2026-10-20','2026-10-21','2026-10-23','10:45')
]);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const time=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export function exerciseNoticePreflight(row){
 const result=(status,notices=[])=>({status,notices,regularVerified:false,collectionAllowed:false});
 if(!row||!['Repo','Reverse Repo'].includes(row.operationType)||!day(row.operationDate)||!day(row.settlementDate)||!day(row.maturityDate)||row.operationDate>row.settlementDate||row.settlementDate>=row.maturityDate||!time(row.closeTime))return result('invalid-metadata');
 const sameDay=EXERCISE_NOTICES.filter(n=>n.operationType===row.operationType&&n.operationDate===row.operationDate);
 const matches=sameDay.filter(n=>n.settlementDate===row.settlementDate&&n.maturityDate===row.maturityDate&&n.closeTime===row.closeTime);
 if(matches.length===1)return result('announced-exercise-candidate',matches);
 if(sameDay.length)return result('ambiguous-exercise-date',sameDay);
 return result('unclassified');
}
