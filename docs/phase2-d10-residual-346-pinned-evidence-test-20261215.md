# D10 residual 346 — preserve pinned local evidence test

CI 49513609385 job 152434463231 and retry 49513874267 job 152435334430 both failed residual 234 (22 of 23 matching blobs) because the 344 browser assertions modified the exact structural-risk test pinned by checkpoint 300. Restore original test blob 6c0228412682d0daa59cfa4067572ebe13e9fb26 byte-for-byte, put new 344 assertions in a dedicated test file, and include both in explicit CI. Do not rewrite historical checkpoint or lower verification thresholds. The five prior requirements remain conditional. Candidate pending exact CI.
