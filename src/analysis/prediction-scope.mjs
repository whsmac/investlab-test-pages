// Prediction scope only; never use to restrict holdings, prices, ledger, or old archives.
export const PRIMARY_PREDICTION_TICKERS=Object.freeze(['NDX','SPX']);
export const SECONDARY_PREDICTION_TICKERS=Object.freeze(['TSLA','QLD','USD']);
export const PREDICTION_TICKERS=Object.freeze([...PRIMARY_PREDICTION_TICKERS,...SECONDARY_PREDICTION_TICKERS]);
export const isPredictionTicker=t=>PREDICTION_TICKERS.includes(t);
export const isPrimaryPredictionTicker=t=>PRIMARY_PREDICTION_TICKERS.includes(t);
