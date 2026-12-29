// A bounded review-only history for the same published board session.
// An edition is a reported set of rows; no contract price or trade is inferred.
export const MEMORY_SPOT_MAX_PRIOR_REPORTS=8;
export const memorySpotRowsKey=rows=>JSON.stringify(rows);
