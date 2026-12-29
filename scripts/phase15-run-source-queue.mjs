// Combine the current run's sanitized diagnostic with the fixed source worklist.
// No new network calls or formal observations; never match by host alone.
import {preparePublicSourceQueue,attachSourceQueueAudit} from '../src/market/phase15-public-source-queue.mjs';
import {parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
export function prepareRunSourceQueue({trackerAudit,publicHistory=null,completedAt=trackerAudit?.completedAt}={}){
 if(trackerAudit?.format!=='P15_TRACKER_INTAKE_AUDIT_1'||trackerAudit.completedAt!==completedAt)throw Error('invalid-source-queue-audit');
 const parsed=parseIntakeAuditPreview(trackerAudit,Date.parse(completedAt));
 const base=preparePublicSourceQueue({knownAt:completedAt,publicHistory});
 return attachSourceQueueAudit(base,parsed);
}
