import test from 'node:test';
import assert from 'node:assert/strict';
import {readInvestorPacket,compareInvestorQuarters,reviewStatementHoldings} from '../src/analysis/phase2-investor-filings.mjs';
const opt={consent:true,asOf:'2024-12-01T00:00:00Z'};
const meta=(period='2024-03-31',acceptedAt='2024-05-01T00:00:00Z',accession='0000000001-24-000001')=>({cik:'0000000001',accession,period,acceptedAt,sourceIndexUrl:'https://www.sec.gov/Archives/edgar/data/1/'+accession.replaceAll('-','')+'/'+accession+'-index.htm',identityVerified:false,firstAvailableVerified:false,modelEligible:false,limitations:['fixture']});
const row=(quantity='9007199254740993',valueUsd='100')=>({key:['123456789','COM','SH','NONE','SOLE',''],issuer:'Fixture',quantity,valueUsd});
const a=()=>({format:'INVESTLAB_13F_LOCAL_V1',...meta(),form:'13F-HR',valueUnitDeclared:'USD',coverageDeclared:true,holdings:[row()]});
const b=()=>({...a(),...meta('2024-06-30','2024-08-01T00:00:00Z','0000000001-24-000002'),holdings:[row('9007199254740995','150')]});
test('comparison preserves precise share amounts and separates value',()=>{const r=compareInvestorQuarters(b(),a(),opt);assert.equal(r.rows[0].quantityChange,'2');assert.equal(r.rows[0].valueChangeUsd,'50');assert.equal(r.modelEligible,false);});
test('missing position not treated as zero or sale',()=>{const r=compareInvestorQuarters(a(),{...b(),holdings:[]},opt);assert.equal(r.rows[0].status,'no-longer-reported');assert.equal(r.rows[0].quantityChange,null);});
test('comparison blocks amendments, incomplete coverage and future records',()=>{for(const p of [{...b(),form:'13F-HR/A'},{...b(),coverageDeclared:false}])assert.throws(()=>compareInvestorQuarters(a(),p,opt));assert.throws(()=>readInvestorPacket(b(),{...opt,asOf:'2024-07-01T00:00:00Z'}));});
test('reject duplicate, unsafe URL, claimed verification and absent consent',()=>{for(const p of [{...a(),holdings:[row(),row()]},{...a(),sourceIndexUrl:'https://example.org'},{...a(),modelEligible:true}])assert.throws(()=>readInvestorPacket(p,opt));assert.throws(()=>readInvestorPacket(a(),{...opt,consent:false}));});
test('Form 4 preserves codes, does not infer motivation',()=>{const p={format:'INVESTLAB_FORM4_LOCAL_V1',...meta(),form:'4',reportingOwners:[{cik:'2',name:'Fixture owner'}],transactions:[{category:'non-derivative',security:'COM',transactionDate:'2024-03-31',code:'M',acquiredDisposed:'A',shares:'1.5',pricePerShare:null,classification:'other-code',ownership:'D'}],derivativeHoldingsIncluded:false,motivationInferred:false,footnotesReviewed:false};assert.equal(readInvestorPacket(p,opt).transactions[0].shares,'1.5');assert.throws(()=>readInvestorPacket({...p,transactions:[{...p.transactions[0],classification:'purchase-code'}]},opt));});

const statement58={id:'s58',groupId:'g58',institution:'Synthetic research',ticker:'SPX',publishedAt:'2024-03-29T12:00:00Z',target:'2024-06-30',precision:'day',scenario:'base',unit:'return_pct',value:-5,baseDate:'2024-03-28',baseValue:5000,sourceUrl:'https://example.org/synthetic',sourceTitle:'Synthetic test only'};
const link58={statementId:'s58',groupId:'g58',institution:'Synthetic research',cik:'0000000001',researchUnit:'Synthetic research unit',managementUnit:'Synthetic management unit',relation:'affiliated-entity',investmentPurpose:null,reference:'Synthetic declared relationship only'};
const linked58=(s=statement58,l=link58)=>({format:'INVESTLAB_STATEMENT_HOLDINGS_LOCAL_V1',link:l,outlook:{format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[s]}});
test('58 declared statement and reported quantity comparison never infers actual trades',()=>{
 const old=a(),current=b(),k=(cusip,option='NONE')=>[cusip,'COM','SH',option,'SOLE',''];
 old.holdings.push({...row('10','20'),key:k('123456780')},{...row('20','30'),key:k('123456781')},{...row('3','4'),key:k('123456782')},{...row('4','6'),key:k('123456783','Put')});
 current.holdings.push({...row('9','40'),key:k('123456780')},{...row('20','99'),key:k('123456781')},{...row('7','8'),key:k('123456784')},{...row('5','9'),key:k('123456783','Put')});
 const r=reviewStatementHoldings(current,old,linked58(),opt);
 assert.deepEqual(r.counts,{increased:1,decreased:1,unchanged:1,newlyReported:1,noLongerReported:1,otherInstrument:1});
 assert.equal(r.statement.value,-5);assert.equal(r.statement.baseValue,5000);
 assert.equal(r.comparison.rows.find(x=>x.key[0]==='123456781').quantityChange,'0');
 assert.equal(r.comparison.rows.find(x=>x.key[0]==='123456781').valueChangeUsd,'69');
 assert.equal(r.comparison.rows.find(x=>x.key[0]==='123456782').quantityChange,null);
 assert.equal(r.link.investmentPurpose,null);assert.equal(r.agreementScore,null);
 for(const k of ['entityLinkVerified','sourceVerified','actualTradeVerified','portfolioCoverageVerified','modelEligible','riskScoreEligible','tradeInference'])assert.equal(r[k],false);
});
test('58 excludes unrelated entity, missing statement, late forecast, wrong target and private fields',()=>{
 for(const p of [linked58(statement58,{...link58,cik:'0000000002'}),linked58(statement58,{...link58,groupId:'different'}),linked58(statement58,{...link58,institution:'different'}),linked58(statement58,{...link58,statementId:'missing'}),linked58({...statement58,publishedAt:'2024-03-31T12:00:00Z'}),linked58({...statement58,target:'2024-07-01'}),linked58(statement58,{...link58,account:'private'})])assert.throws(()=>reviewStatementHoldings(a(),b(),p,opt));
 assert.throws(()=>reviewStatementHoldings(a(),b(),linked58(),{...opt,consent:false}));
 assert.throws(()=>reviewStatementHoldings(a(),{...b(),form:'13F-HR/A'},linked58(),opt));
 assert.throws(()=>reviewStatementHoldings(a(),b(),linked58(),{...opt,asOf:'2024-07-01T00:00:00Z'}));
});
test('58 retains month precision and qualitative statement without fabricated numeric score',()=>{
 const r=reviewStatementHoldings(a(),b(),linked58({...statement58,precision:'month',target:'2024-06',unit:'qualitative',value:'Synthetic cautious view',baseDate:null,baseValue:null}),opt);
 assert.equal(r.statement.target,'2024-06');assert.equal(r.statement.precision,'month');assert.equal(r.agreementScore,null);
});

test('exact SEC index .html and .htm accepted, altered path still rejected',()=>{const q=b();q.sourceIndexUrl+='l';assert.equal(readInvestorPacket(q,opt).sourceIndexUrl,q.sourceIndexUrl);assert.equal(compareInvestorQuarters(a(),q,opt).modelEligible,false);for(const url of [q.sourceIndexUrl+'?x=1',q.sourceIndexUrl.replace('/data/1/','/data/2/'),q.sourceIndexUrl.replace('-index.html','-index.htmll')])assert.throws(()=>readInvestorPacket({...q,sourceIndexUrl:url},opt));});
