import {RECURRING_RECEIPTS} from '../market/phase15-recurring-receipts.mjs';
import {TRACKER_FACT_RECEIPTS} from '../market/phase15-tracker-fact-receipts.mjs';
import {OFFICIAL_GAP_KEYS} from '../market/phase15-official-gap-keys.mjs';
import {CURATED_REPORT_RECEIPTS} from '../market/phase15-curated-report-receipts.mjs';
import {ACCOUNT_DAY_RECEIPTS} from '../market/phase15-account-receipts.mjs';

// One inventory for the dated ledger join and the direct quote origin check.
// Only the public URL is needed for recognizing a reimported reference.
export const reviewReceipts=Object.freeze([...ACCOUNT_DAY_RECEIPTS,...CURATED_REPORT_RECEIPTS,
 ...RECURRING_RECEIPTS,...OFFICIAL_GAP_KEYS,...TRACKER_FACT_RECEIPTS]);
