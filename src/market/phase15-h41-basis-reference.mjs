// B192: public Federal Reserve H.4.1 release, table 1. A dated reference,
// not a new current-value route, collection receipt, history or acceptance.
export const H41_BASIS_REFERENCE=Object.freeze({
 observation:'2026-12-23',publication:'2026-12-28',checkedOn:'2026-12-29',
 sourceUrl:'https://www.federalreserve.gov/releases/h41/20261228/',
 rows:Object.freeze({
  bank_reserves:Object.freeze({average:2950373,wednesday:3006153,averageWeeklyChange:-45340}),
  tga:Object.freeze({average:900374,wednesday:872525,averageWeeklyChange:50698})
 })
});
export function h41BasisReference(id,asOf){
 const row=H41_BASIS_REFERENCE.rows[id];
 return row&&asOf===H41_BASIS_REFERENCE.observation?{...row,observation:H41_BASIS_REFERENCE.observation,publication:H41_BASIS_REFERENCE.publication,checkedOn:H41_BASIS_REFERENCE.checkedOn,sourceUrl:H41_BASIS_REFERENCE.sourceUrl}:null;
}
