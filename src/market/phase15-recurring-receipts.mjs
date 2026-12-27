// Only append receipts after exact Supabase JSONB readback. Metadata, never observations or owner ids.
// Receipt fields: same as official-gap key manifest plus recurring:true, retrievedOn, releaseId.
// Keep this list append-only and use expected HEAD for GitHub ref updates.
export const RECURRING_RECEIPTS=Object.freeze([]);
