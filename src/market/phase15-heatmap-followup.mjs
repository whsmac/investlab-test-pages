// Disclosed sector allocations are not the dated SEC individual holdings.
import {MARKET_SECTORS} from './market-trends-model.mjs';
import {periodView,validDay} from './phase15-model.mjs';
import {SEC_NPORT_FILINGS} from './phase15-sec-nport-data.mjs';
import {reportedWatchClose} from './phase15-watchlist-quotes.mjs';
const funds={
 SPY:{date:'2026-12-29',source:'State Street · 펀드 섹터 비중',url:'https://www.ssga.com/us/en/individual/etfs/state-street-spdr-sp-500-etf-trust-spy',rows:[['XLK',35.13],['XLF',12.34],['XLV',10.34],['XLY',9.75],['XLC',9.46],['XLI',8.41],['XLP',5.13],['XLE',3.68],['XLU',2.14],['XLRE',1.93],['XLB',1.69]]},
 DIA:{date:'2026-12-28',source:'State Street · 펀드 섹터 비중',url:'https://www.ssga.com/us/en/intermediary/etfs/state-street-spdr-dow-jones-industrial-average-etf-trust-dia',rows:[['XLF',26.72],['XLK',17.89],['XLV',14.45],['XLI',13.80],['XLY',10.92],['XLC',5.01],['XLP',4.65],['XLB',4.06],['XLE',2.51]]},
 QQQ:{date:'2026-11-30',source:'Invesco · 펀드 자체 섹터 분류',url:'https://www.invesco.com/qqq-etf/en/about.html',rows:[['기술',61.72],['경기소비재',18.31],['통신',6.13],['헬스케어',5.16],['산업재',3.42],['필수소비재',2.17],['소재',1.44],['유틸리티',1.19],['에너지',.47]]},
 SOXX:{date:'2026-12-28',source:'iShares · 펀드 업종 구성',url:'https://www.ishares.com/us/products/239705/SOXX',rows:[['반도체',83.77],['반도체 장비',16.14],['현금·파생',.09]]}
};
const sectorNames=new Map(MARKET_SECTORS.map(s=>[s.ticker,s.name==='임의소비재'?'경기소비재':s.name]));
export function sectorSnapshot(id,trends,period,priceDate,baseline){
 const fund=funds[id];if(!fund)return null;
 const rows=fund.rows.map(([code,weight])=>{
  const sourceRows=trends?.series?.get(code);
  const view=Array.isArray(sourceRows)&&!trends.stale?.has(code)?periodView({kind:'price',cadence:'일간'},sourceRows.map(r=>({date:r.date,value:r.close})),period):null;
  const change=view?.change&&view.latest?.date===priceDate&&view.baseline===baseline?view.change.value:null;
  return {name:sectorNames.get(code)||code,code,weight,change:Number.isFinite(change)?change:null};
 });
 const missing=Math.round((100-rows.reduce((s,r)=>s+r.weight,0))*100)/100;
 if(missing>.03)rows.push({name:'기타·미분류',code:null,weight:missing,change:null});
 return {...fund,rows,priceDate,baseline,proxy:rows.some(r=>r.change!==null)};
}
// Exact SEC identifiers, independently reviewed source documents. No name-based joins.
const sec='https://www.sec.gov/Archives/edgar/data/';
const links=[
 ['CUSIP:007903107','AMD','927972/000139834424010969/primary_doc.xml'],
 ['CUSIP:595112103','MU','1415995/000094040026051902/primary_doc.xml'],
 ['CUSIP:458140100','INTC','766285/000114554920023591/primary_doc.xml'],
 ['CUSIP:038222105','AMAT','919160/000139834424004897/primary_doc.xml'],
 ['CUSIP:573874104','MRVL','1291334/000094040026006886/xslFormNPORT-P_X01/primary_doc.xml'],
 ['CUSIP:874039100','TSM','100334/000119312525335026/primary_doc.xml'],
 ['ISIN:NL0009538784','NXPI','1503123/000094040026041144/xslFormNPORT-P_X01/primary_doc.xml']
];
const identities=new Map(links.map(([id,ticker,path])=>[id,{ticker,mappingSourceUrl:sec+path,mappingKind:id.startsWith('ISIN:')?'isin':'cusip'}]));
// Annual-report rows have no security ID. Require the exact filing and all row fields.
const sourceUrl=p=>p.startsWith('https://')?p:sec+p;
const spyRows=[
 [66,'Advanced Micro Devices, Inc. (a)',20195045,12354520729,'AMD','2488/000000248826000021/R1.htm'],
 [100,'Applied Materials, Inc.',9819548,5021520456,'AMAT','6951/000162828026078645/amat-20261025.htm'],
 [358,'Intel Corp. (a)',61478030,7391503547,'INTC','50863/000005086326000011/intc-20251227.htm'],
 [424,'Marvell Technology, Inc.',10844747,2865290605,'MRVL','1835632/000183563226000011/mrvl-20260131.htm'],
 [437,'Micron Technology, Inc.',13973547,14883364645,'MU','723125/000072312526000037/a202610karscopy.pdf#page=2'],
 [481,'NXP Semiconductors NV',3120136,741125904,'NXPI','1413447/000141344726000008/nxpi-20251231.htm'],
 [80,'Alphabet, Inc. Class C',58808808,20038513238,'GOOG','1652044/000165204426000084/goog-20260930.htm'],
 [122,'Berkshire Hathaway, Inc. Class B (a)',23042322,11473924240,'BRK.B','1067983/000119312526083899/brka-20251231.htm'],
 [426,'Mastercard, Inc. Class A',10004086,5516953306,'MA','1141391/000114139126000013/ma-20251231.htm'],
 [183,'Cisco Systems, Inc.',48750933,5247062919,'CSCO','858877/000085887726000132/csco-20260725.htm'],
 [640,'Visa, Inc. Class A',21084127,7576159355,'V','1403161/000140316126000134/v-20260930.htm'],
 [63,'AbbVie, Inc.',21857356,5717665756,'ABBV','1551152/000155115226000008/abbv-20251231.htm'],
 [431,'Merck & Co., Inc.',30514312,4434034677,'MRK','310158/000031015826000248/mrk-20260930.htm'],
 [189,'Coca-Cola Co.',47891903,4122535010,'KO','21344/000162828026067844/ko-20261002.htm'],
 [340,'Home Depot, Inc.',12339853,3510564780,'HD','354950/000162828026019436/hd-20260201.htm'],
 [405,'Lam Research Corp.',15481663,5085881112,'LRCX','707549/000070754926000037/lrcx-20260628.htm'],
 [510,'Procter & Gamble Co.',28747935,4176499997,'PG','80424/000008042426000103/pg-20260630.htm'],
 [627,'UnitedHealth Group, Inc.',11101435,4075114760,'UNH','731766/000073176626000266/unh-20260930.htm'],
 [494,'Palo Alto Networks, Inc. (a)',10083512,4006280153,'PANW','1327567/000132756726000023/panw-20260731.htm'],
 [503,'Philip Morris International, Inc.',19275800,3678208156,'PM','1413329/000162828026066976/pm-20260930.htm'],
 [465,'Netflix, Inc. (a)',51497478,3583194519,'NFLX','1065280/000106528026000034/R1.htm'],
 [222,'Crowdstrike Holdings, Inc. Class A (a)',12593119,3334028255,'CRWD','1535527/000153552726000038/R1.htm'],
 [329,'Goldman Sachs Group, Inc.',3602247,3243319109,'GS','886982/000119312526310408/d102046d8k.htm'],
 [589,'Texas Instruments, Inc.',11299304,3164822057,'TXN','97476/000009747626000152/txn-20260630.htm'],
 [400,'KLA Corp.',16165046,3151052417,'KLAC','319201/000031920126000027/klac-20260630.htm'],
 [555,'Sandisk Corp. (a)',1806053,3142333554,'SNDK','2023554/000162828026068601/sndk-20261002.htm'],
 [317,'GE Vernova, Inc.',3293565,3130500597,'GEV','1996810/000199681026000163/gev-20260930.htm'],
 [552,'RTX Corp.',16675088,3095730087,'RTX','101829/000010182926000031/rtx-20260930.htm'],
 [592,'Thermo Fisher Scientific, Inc.',4572555,3086703253,'TMO','97745/000009774526000179/tmo-20260926.htm'],
 [652,'Wells Fargo & Co.',37396411,2993582701,'WFC','72971/000007297126000302/wfc-20260630.htm'],
 [487,'Oracle Corp.',21383199,2935913223,'ORCL','1341439/000119312526389274/orcl-20260831.htm'],
 [92,'Amgen, Inc.',6689710,2819779662,'AMGN','318154/000031815426000155/R1.htm'],
 [459,'Morgan Stanley',14760561,2776166313,'MS','895421/000089542126000212/ms-20260630.htm'],
 [184,'Citigroup, Inc.',20742409,2685727117,'C','831001/000110465926136290/R1.htm'],
 [106,'Arista Networks, Inc. (a)',12951670,2636830495,'ANET','1596532/000159653226000174/anet-20260804.htm'],
 [557,'Seagate Technology Holdings PLC',2804178,2586405537,'STX','1137789/000113778926000207/stx-20260908.htm'],
 [93,'Amphenol Corp. Class A',30490317,2570333723,'APH','820313/000110465926119421/aph-20261028x8k.htm'],
 [361,'International Business Machines Corp.',11656679,2563653412,'IBM','51143/000005114326000078/ibm-20260630.htm'],
 [519,'QUALCOMM, Inc.',13214299,2431959588,'QCOM','804328/000080432826000128/qcom-20260927.htm'],
 [94,'Analog Devices, Inc.',6022353,2389127659,'ADI','6281/000000628126000089/adi-20261031.htm'],
 [635,'Verizon Communications, Inc.',51372029,2356434970,'VZ','732712/000073271226000052/R1.htm'],
 [554,'Salesforce, Inc.',10134776,2326640526,'CRM','1108524/000110852426000260/crm-20261031.htm'],
 [325,'Gilead Sciences, Inc.',15331144,2285107013,'GILD','882095/000088209526000031/gild-20260630.htm'],
 [646,'Walt Disney Co.',21348522,2239459958,'DIS','1744489/000174448926000066/dis-20261003.htm'],
 [500,'PepsiCo, Inc.',16875484,2138461332,'PEP','77476/000007747626000019/pep-20260416.htm'],
 [232,'Deere & Co.',3103641,2084250114,'DE','315189/000110465926138268/de-20261101x10k.htm'],
 [250,'Eaton Corp. PLC',4810576,2067152613,'ETN','1551182/000114036126038523/ef20083229_8k.htm'],
 [653,'Welltower, Inc. REIT',8917720,2053215853,'WELL','766704/000076670426000046/well-20260930.htm'],
 [655,'Western Digital Corp.',4460486,2027112468,'WDC','106040/000162828026066933/wdc-20261002.htm'],
 [428,"McDonald's Corp.",8748963,2020485515,'MCD','63908/000006390826000083/mcd-20260930.htm'],
 [501,'Pfizer, Inc.',70581611,2012987546,'PFE','78003/000007800326000095/pfe-20260628.htm'],
 [86,'American Express Co.',6516724,1981735768,'AXP','4962/000000496226000409/axp-20260930.htm'],
 [172,'Charles Schwab Corp.',20097625,1964341867,'SCHW','316709/000031670926000031/schw-20260630.htm'],
 [60,"3M Co.",6371221,1045835927,"MMM","66740/000006674026000311/mmm-20260930.htm"],
 [62,"Abbott Laboratories",21408918,2115843366,"ABT","1800/000162828026010185/abt-20251231.htm"],
 [109,"AT&T, Inc.",84718976,2067143014,"T","732717/000073271726000297/t-20260630.htm"],
 [126,"BlackRock, Inc.",1781772,1885631490,"BLK","2012383/000119312526337177/blk-20260630.htm"],
 [144,"Boeing Co. (a)",9778986,1819380345,"BA","12927/000162828026067508/ba-20260930.htm"],
 [196,"ConocoPhillips",14863213,1860131107,"COP","1163165/000116316526000009/cop-20251231.htm"],
 [227,"Danaher Corp.",7741206,1715064189,"DHR","313616/000031361626000062/dhr-20251231.htm"],
 [233,"Dell Technologies, Inc. Class C",3740306,2012097613,"DELL","1571996/000157199626000008/dell-20260130.htm"],
 [342,"Honeywell International, Inc.",3930821,829167382,"HON","773840/000077384026000124/hon-20260630.htm"],
 [365,"Intuitive Surgical, Inc. (a)",4370746,1777276446,"ISRG","1035267/000103526726000071/R1.htm"],
 [470,"NIKE, Inc. Class B",14883199,526865245,"NKE","320187/000032018726000088/nke-20260531.htm"],
 [559,"ServiceNow, Inc. (a)",12791599,1714202182,"NOW","1373715/000137371526000096/now-20260930.htm"],
 [593,"TJX Cos., Inc.",13667478,1808344014,"TJX","109198/000010919826000008/tjx-20260131.htm"],
 [600,"Travelers Cos., Inc.",2576833,918666733,"TRV","86312/000008631226000065/trv-20251231.htm"],
 [606,"Uber Technologies, Inc. (a)",25271651,1731360810,"UBER","1543151/000155278126000148/e26089_uber-ars.pdf#page=3"],
 [609,"Union Pacific Corp.",7355708,2001708818,"UNP","100885/000010088526000037/unp-20251231.htm"],
 [436,'Microchip Technology, Inc.',6715144,522236749,'MCHP','https://ir.microchip.com/company-info/faq'],
 [442,'Monolithic Power Systems, Inc.',609052,820527035,'MPWR','1616668/000089418926036041/primary_doc.xml'],
 [485,'ON Semiconductor Corp. (a)',4816714,370260805,'ON','https://www.filingexplorer.com/cusips/682189105'],
 [587,'Teradyne, Inc.',1940874,778115795,'TER','https://www.filingexplorer.com/cusips/880770102'],
 [636,"Vertex Pharmaceuticals, Inc. (a)",3135537,1639290099,"VRTX","1383496/000094040026037829/xslFormNPORT-P_X01/primary_doc.xml"],
 [145,"Booking Holdings, Inc.",9287011,1512946962,"BKNG","1503123/000094040026028747/primary_doc.xml"],
 [308,"Fortinet, Inc. (a)",7625211,1363082718,"FTNT","831114/000119312526320125/primary_doc.xml"],
 [570,"Starbucks Corp.",14111205,1325888822,"SBUX","912036/000094040026025222/primary_doc.xml"],
 [112,"Automatic Data Processing, Inc.",4915464,1268484640,"ADP","1100663/000094040026051606/primary_doc.xml"],
 [65,"Adobe, Inc. (a)",4912057,1178598957,"ADBE","315754/000031575426000452/primary_doc.xml"],
 [229,"Datadog, Inc. Class A (a)",4143896,1134805920,"DDOG","1616668/000089418926036044/primary_doc.xml"],
 [154,"Cadence Design Systems, Inc. (a)",3407136,1124985200,"CDNS","https://www.filingexplorer.com/cusips/127387108"],
 [595,"T-Mobile U.S., Inc.",5972204,973947028,"TMUS","1616668/000089418926036078/primary_doc.xml"],
 [147,"Bristol-Myers Squibb Co.",25286034,1577848522,"BMY","https://investors.bms.com/iframes/stock-information/default.aspx"],
 [202,"Corning, Inc.",9804872,1507597119,"GLW","1383496/000094040026051903/primary_doc.xml"],
 [466,"Newmont Corp.",13024198,1502210997,"NEM","https://www.newmont.com/investors/stock-information/"],
 [496,"Parker-Hannifin Corp.",1561334,1491729730,"PH","76334/000007633426000073/R1.htm"],
 [511,"Progressive Corp.",7192994,1491179586,"PGR","80661/000008066126000086/pgr-20251231.htm"],
 [553,"S&P Global, Inc.",3736837,1474070091,"SPGI","https://investor.spglobal.com/stock-dividends/stock-quote/default.aspx"],
 [156,"Capital One Financial Corp.",7582937,1464037647,"COF","https://investor.capitalone.com/stock-information/stock-quote-chart"],
 [177,"Chubb Ltd.",4339174,1411316343,"CB","https://investors.chubb.com/stock-info/"],
 [81,"Altria Group, Inc.",20672652,1392096386,"MO","1350487/000094040026041999/primary_doc.xml"],
 [64,"Accenture PLC Class A",7563243,1386871869,"ACN","1467373/000130817926000466/acn015596-arsa.pdf#page=46"],
 [629,"Valero Energy Corp.",3561988,1380662169,"VLO","1035002/000162828026011499/vlo-20251231.htm"],
 [420,"Marathon Petroleum Corp.",3470565,1372330812,"MPC","891944/000119312526512966/primary_doc.xml"],
 [430,"Medtronic PLC",15820582,1365158021,"MDT","https://investorrelations.medtronic.com/historical-price-lookup"],
 [226,"CVS Health Corp.",15823749,1355937052,"CVS","64803/000006480326000108/cvs-20260930.htm"],
 [412,"Lockheed Martin Corp.",2513690,1280096632,"LMT","https://stockanalysis.com/stocks/lmt/history/"],
 [421,"Marriott International, Inc. Class A",2641237,939408764,"MAR","1424958/000119312526512656/primary_doc.xml"],
 [199,"Constellation Energy Corp.",4076453,1035500591,"CEG","912036/000094040026051931/primary_doc.xml"],
 [101,"AppLovin Corp. Class A (a)",3352693,973722628,"APP","1318342/000119312526236369/primary_doc.xml"],
 [417,"Lumentum Holdings, Inc. (a)",1096038,1064537868,"LITE","1350487/000094040026041999/primary_doc.xml"],
 [224,"CSX Corp.",22887161,1064481858,"CSX","1616668/000089418926036054/primary_doc.xml"],
 [578,"Synopsys, Inc. (a)",2369313,1030508996,"SNPS","1616668/000089418926036076/primary_doc.xml"],
 [443,"Monster Beverage Corp. (a)",17706811,736957474,"MNST","865752/000110465926123503/mnst-20260930x10q.htm"],
 [182,"Cintas Corp.",4258048,830574843,"CTAS","1424958/000119312526512591/primary_doc.xml"],
 [414,"Lowe's Cos., Inc.",6934685,1277993099,"LOW","60667/000006066726000130/R1.htm"],
 [504,"Phillips 66 Co.",4931454,1259049521,"PSX","1534701/000153470126000037/R1.htm"],
 [313,"Freeport-McMoRan, Inc.",17744978,1242148460,"FCX","831259/000083125926000051/fcx-20260930.htm"],
 [265,"Equinix, Inc. REIT",1222425,1236580681,"EQIX","1101239/000110123926000180/eqix-20260930.htm"],
 [429,"McKesson Corp.",1440411,1229837316,"MCK","927653/000092765326000281/mck-20260930.htm"],
 [598,"Trane Technologies PLC",2718393,1228659268,"TT","1466258/000162828026068122/tt-20260930.htm"],
 [119,"Bank of New York Mellon Corp.",8384425,1212639388,"BNY","1390777/000139077726000086/R1.htm"],
 [520,"Quanta Services, Inc.",1857705,1193594040,"PWR","1050915/000105091526000041/pwr-20260930.htm"],
 [574,"Stryker Corp.",4318841,1189365623,"SYK","310764/000031076426000061/syk-20260930.htm"],
 [567,"Southern Co.",14232924,1179767070,"SO","3153/000009212226000069/so-20260930.htm"],
 [187,"CME Group, Inc.",4443212,1164032680,"CME","1156375/000115637526000068/cme-20260930.htm"],
 [637,"Vertiv Holdings Co. Class A",4763496,1149479220,"VRT","1674101/000162828026067893/R1.htm"],
 [345,"Howmet Aerospace, Inc.",4926826,1114349505,"HWM","4281/000000428126000036/hwm-20260930.htm"],
 [194,"Comcast Corp. Class A",43720242,951352466,"CMCSA","1329377/000094040026021486/primary_doc.xml"],
 [541,"Regeneron Pharmaceuticals, Inc.",1211263,918464395,"REGN","1616668/000089418926036014/primary_doc.xml"],
 [364,"Intuit, Inc.",3379249,931692742,"INTU","315754/000031575426000452/primary_doc.xml"],
 [243,"DoorDash, Inc. Class A (a)",4655053,854434978,"DASH","4405/000119312526027709/primary_doc.xml"],
 [550,"Ross Stores, Inc.",3961699,924660547,"ROST","1616668/000089418926036029/primary_doc.xml"],
 [441,"Mondelez International, Inc. Class A",15766042,911592548,"MDLZ","1424958/000119312526512656/primary_doc.xml"],
 [488,"O'Reilly Automotive, Inc. (a)",10009204,854886114,"ORLY","315754/000031575426000429/primary_doc.xml"],
 [71,"Airbnb, Inc. Class A (a)",5185144,832993384,"ABNB","100334/000119312526505675/primary_doc.xml"],
 [85,"American Electric Power Co., Inc.",6750526,800882405,"AEP","1515671/000094040026051924/primary_doc.xml"],
 [490,"PACCAR, Inc.",6528961,716945207,"PCAR","1848758/000089418926030661/primary_doc.xml"],
 [282,"Fastenal Co.",14242060,705409232,"FAST","1616668/000089418926036074/primary_doc.xml"],
 [116,"Baker Hughes Co.",12310630,675853587,"BKR","1517936/000094040026050906/primary_doc.xml"],
 [237,"Diamondback Energy, Inc.",2529054,464865416,"FANG","801444/000089418926033686/primary_doc.xml"],
 [341,"Honeywell Aerospace, Inc. (a)",3930821,609159330,"HONA","773840/000077384026000084/hon-20260625.htm"],
 [498,"PayPal Holdings, Inc.",10554185,554411338,"PYPL","1424958/000119312526512743/primary_doc.xml"],
 [664,"Xcel Energy, Inc.",7745531,545905025,"XEL","899148/000094040026046556/primary_doc.xml"],
 [111,"Autodesk, Inc. (a)",2619367,547447703,"ADSK","1616668/000089418926036082/primary_doc.xml"],
 [273,"Exelon Corp.",12771850,515982740,"EXC","1683471/000119312526476322/primary_doc.xml"],
 [115,"Axon Enterprise, Inc. (a)",1005153,424697246,"AXON","911415/000094040026052143/primary_doc.xml"],
 [127,"Blackstone, Inc.",9287208,1041003145,"BX","1393818/000119312526443854/d377521d8k.htm"],
 [129,"Bloom Energy Corp. Class A (a)",3643880,1009281882,"BE","1664703/000162828026050247/be-20260630.htm"],
 [201,"Copart, Inc. (a)",10370892,282917934,"CPRT","1558372/000089418926021652/primary_doc.xml"],
 [236,"Dexcom, Inc. (a)",4650974,401332546,"DXCM","1710607/000119312526024663/primary_doc.xml"],
 [257,"Elevance Health, Inc.",2679142,1041703992,"ELV","1156039/000115603926000006/elv-20260128.htm"],
 [260,"Emerson Electric Co.",6890444,1068707864,"EMR","32604/000003260426000042/R1.htm"],
 [316,"GE HealthCare Technologies, Inc.",5588387,365312858,"GEHC","933691/000119312526368357/primary_doc.xml"],
 [320,"General Dynamics Corp.",3149120,1044972490,"GD","40533/000004053326000038/R1.htm"],
 [338,"Hewlett Packard Enterprise Co.",16357707,1045093900,"HPE","1645590/000164559026000078/R1.htm"],
 [352,"IDEXX Laboratories, Inc. (a)",979029,511239154,"IDXX","1503123/000094040026041775/primary_doc.xml"],
 [360,"Intercontinental Exchange, Inc. (b)",6945394,1055908250,"ICE","1571949/000119312526502195/R1.htm"],
 [390,"Johnson Controls International PLC",7483350,1112399977,"JCI","833444/000083344426000098/jci-20260925.htm"],
 [483,"Old Dominion Freight Line, Inc.",2309110,401415682,"ODFL","30126/000119312526234226/primary_doc.xml"],
 [497,"Paychex, Inc.",3947168,388796048,"PAYX","1848758/000089418926030661/primary_doc.xml"],
 [506,"PNC Financial Services Group, Inc.",4936276,1097136704,"PNC","713676/000162828026065936/pnc-20261015.htm"],
 [546,"Robinhood Markets, Inc. Class A (a)",9792476,1101653550,"HOOD","1783879/000178387926000167/hood-20260930.htm"],
 [549,"Roper Technologies, Inc.",1223531,427513967,"ROP","916053/000139834419021235/primary_doc.xml"],
 [581,"Take-Two Interactive Software, Inc. (a)",2174915,451294862,"TTWO","1039001/000094040026049354/primary_doc.xml"],
 [605,"U.S. Bancorp",19277131,1113447087,"USB","36104/000003610426000044/usb-20260630.htm"],
 [658,"Williams Cos., Inc.",15147474,1029573808,"WMB","99250/000010726326000036/wmb-20260930.htm"],
 [661,"Workday, Inc. Class A (a)",2478895,472130342,"WDAY","933691/000119312526244943/primary_doc.xml"],

 // 12/29 missing-only public close facts; SEC issuer share class pinned to exact original SPY annual row.
 [422,"Marsh & McLennan Cos., Inc.",5904408,1008059578,"MRSH","62709/000006270926000258/mrsh-20260930.htm"],
 [648,"Waste Management, Inc.",4599384,937906385,"WM","823768/000162828026067830/R1.htm"],
 [461,"Motorola Solutions, Inc.",2044437,911757569,"MSI","68505/000006850526000027/msi-20260805.htm"],
 [262,"EOG Resources, Inc.",6489587,894005505,"EOG","821189/000082118926000149/eog-20260630.htm"],
 [563,"SLB Ltd.",18332578,893163200,"SLB","87347/000119312526375358/d106278d8k.htm"],
 [180,"Cigna Group",3269518,888753078,"CI","1739940/000173994026000071/R1.htm"],
 [440,"Moderna, Inc. (a)",4594053,884676786,"MRNA","1682852/000168285226000197/R1.htm"],
 [339,"Hilton Worldwide Holdings, Inc.",2779378,884175729,"HLT","1585689/000158568926000045/hlt-20261020.htm"],
 [584,"Target Corp.",5624820,881353046,"TGT","27419/000002741926000016/tgt-20260131.htm"],
 [225,"Cummins, Inc.",1700610,878484108,"CMI","26172/000002617226000029/cmi-20260630.htm"],
 [625,"United Parcel Service, Inc. Class B",9263960,865624422,"UPS","1090727/000162828026053249/ups-20260630.htm"],
 [473,"Norfolk Southern Corp.",2780052,859036068,"NSC","702165/000162828026049326/nsc-20260630.htm"],
 [253,"Ecolab, Inc.",3115917,855568490,"ECL","31462/000162828026068208/ecl-20260930.htm"],
 [193,"Colgate-Palmolive Co.",9863196,841527883,"CL","21665/000002166526000048/cl-20260930.htm"],
 [444,"Moody's Corp.",1842627,836792200,"MCO","1059556/000162828026066731/mco-20260930.htm"],
 [323,"General Motors Co.",10838024,834527848,"GM","1467858/000119312526432602/d53522dex991.htm"],
 [353,"Illinois Tool Works, Inc.",3206715,825023635,"ITW","49826/000004982626000049/itw-20260630.htm"],
 [551,"Royal Caribbean Cruises Ltd.",3071327,816542996,"RCL","884887/000110465926109755/tm2625963d1_8k.htm"],
 [561,"Simon Property Group, Inc. REIT",4003088,803659947,"SPG","1063761/000110465926123591/spg-20260930x10q.htm"],
 [475,"Northrop Grumman Corp.",1656116,800698964,"NOC","1133421/000113342126000034/noc-20260630.htm"],
 [399,"KKR & Co., Inc.",8577162,783094891,"KKR","1404912/000140491226000034/kkr-20260930.htm"],
 [146,"Boston Scientific Corp. (a)",17894864,781110814,"BSX","885725/000088572526000053/R1.htm"],
 [333,"HCA Healthcare, Inc.",1821400,777264236,"HCA","860730/000119312526437871/hca-20260930.htm"],
 [284,"FedEx Corp.",2723378,776407834,"FDX","1048911/000104891126000105/fdx-20260531.htm"],
 [395,"Keysight Technologies, Inc. (a)",2122720,772754989,"KEYS","1601046/000160104626000036/R1.htm"],
 [626,"United Rentals, Inc.",770100,770700678,"URI","1067701/000106770126000034/R1.htm"],
 [70,"Air Products & Chemicals, Inc.",2763750,768958162,"APD","2969/000000296926000036/apd-20260630.htm"],
 [238,"Digital Realty Trust, Inc. REIT",4349203,763415603,"DLR","1297996/000110465926120710/dlr-20260930x10q.htm"],
 [585,"TE Connectivity PLC",3581685,756022070,"TEL","1385157/000110465926114188/tm2627096d1_8k.htm"],
 [599,"TransDigm Group, Inc. (a)",682498,738872335,"TDG","1260221/000126022126000053/tdg-20260627.htm"],
 [398,"Kinder Morgan, Inc.",24290476,732357851,"KMI","1506307/000150630726000085/R1.htm"],
 [96,"Aon PLC Class A",2619547,725012023,"AON","315293/000119312526187633/aon_plc_2025_ars.pdf#page=9"],
 [107,"Arthur J Gallagher & Co.",3170990,723334529,"AJG","354190/000035419026000103/ajg014803-ars.htm"],
 [195,"Comfort Systems USA, Inc.",435644,720594384,"FIX","1035983/000110465926118159/R1.htm"],
 [583,"Targa Resources Corp.",2653038,717142702,"TRGP","1389170/000119312526449541/trgp-20260930.htm"],
 [166,"Cencora, Inc.",2360766,708819991,"COR","1140859/000110465926117576/tm2627778d1_8k.htm"],
 [91,"AMETEK, Inc.",2843847,704506217,"AME","1037868/000103786826000196/R1.htm"],
 [191,"Coherent Corp. (a)",2426911,698489255,"COHR","820318/000082031826000023/R1.htm"],
 [602,"Truist Financial Corp.",15082088,698300674,"TFC","92230/000009223026000129/R1.htm"],
 [78,"Allstate Corp.",3122163,692683083,"ALL","899051/000089905126000031/all-20251231.htm"],
 [221,"CRH PLC",8213372,680067202,"CRH","849395/000162828026050755/crh-20260630.htm"],
 [98,"Apollo Global Management, Inc.",5845121,678384743,"APO","1858681/000095014226002794/eh260845009_8k.htm"],
 [662,"WW Grainger, Inc.",536096,667846953,"GWW","277135/000027713526000079/R1.htm"],
 [486,"ONEOK, Inc.",7816011,666471258,"OKE","1039684/000103968426000027/oke-20260803.htm"],
 [241,"Dominion Energy, Inc.",10911159,660343343,"D","103682/000119312526200275/d-20260331.htm"],
 [478,"Nucor Corp.",2801004,654734685,"NUE","73309/000119312526454565/R1.htm"],
 [157,"Cardinal Health, Inc.",2870270,638635075,"CAH","721371/000072137126000003/cah-20260113.htm"],
 [524,"Realty Income Corp. REIT",11707140,635697702,"O","726728/000072672826000059/o-20260930.htm"],
 [558,"Sempra",8110506,632295048,"SRE","1032208/000103220826000045/sre-20260630.htm"],
 [235,"Devon Energy Corp.",13577695,625117078,"DVN","1090012/000119312526334340/dvn-20260630.htm"],
 [433,"MetLife, Inc.",6588582,620380881,"MET","1099219/000109921926000013/met-20251231.htm"],
 [68,"Aflac, Inc.",5520654,617098704,"AFL","4977/000162828026011402/afl-20251231.htm"],
 [256,"Edwards Lifesciences Corp. (a)",7144115,616680007,"EW","1099800/000109980026000038/ew-20260723.htm"],
 [179,"Ciena Corp. (a)",1750484,615855281,"CIEN","936395/000162828026022342/cien-20260326.htm"],
 [234,"Delta Air Lines, Inc.",7344437,612966712,"DAL","27904/000002790426000031/dal-20260630.htm"],
 [69,"Agilent Technologies, Inc.",3505833,604090084,"A","1090872/000109087226000062/a-20260826.htm"],
 [121,"Becton Dickinson & Co.",3361117,601639943,"BDX","10795/000114036126047566/R1.htm"],
 [547,"Rockwell Automation, Inc.",1380062,600782390,"ROK","1024478/000102447826000048/rok-20260930.htm"],
 [656,"Westinghouse Air Brake Technologies Corp.",2084533,598636187,"WAB","943452/000162828026007113/wab-20260211.htm"],
 [571,"State Street Corp. (c)",3390392,591928539,"STT","93751/000009375126000397/stt-20260630.htm"],
 [314,"Garmin Ltd.",2052146,588637559,"GRMN","1121788/000119312526188907/grmn-20260429.htm"],
 [516,"Public Storage REIT",2080810,588536300,"PSA","1393311/000162828026067286/psa-20260930.htm"],
 [307,"Ford Motor Co.",48557968,585609094,"F","37996/000003799626000155/R1.htm"],
 [261,"Entergy Corp.",5773660,573093492,"ETR","65984/000119312526211827/d52765d8k.htm"],
 [113,"AutoZone, Inc. (a)",201627,570608443,"AZO","866787/000110465926118791/azo-20260829x10k.htm"],
 [348,"Humana, Inc.",1489337,568286319,"HUM","49071/000004907126000050/hum-20260630.htm"],
 [302,"Fifth Third Bancorp",11217265,567369264,"FITB","35527/000119312526265928/d129179d8k.htm"],
 [159,"Carrier Global Corp.",10198566,559493331,"CARR","1783180/000095014226002161/eh260811584_8k.htm"],
 [160,"Carvana Co. (a)",8887866,555847140,"CVNA","1690820/000169082026000059/cvna-20260814.htm"],
 [403,"L3Harris Technologies, Inc.",2311468,547309393,"LHX","202058/000020205826000087/R1.htm"],
 [382,"IQVIA Holdings, Inc. (a)",2030578,545920895,"IQV","1478242/000119312526173771/d242159d8k.htm"],
 [641,"Vistra Corp.",3903166,540003016,"VST","1692819/000169281926000006/vistra-20251231.htm"],
 [631,"Ventas, Inc. REIT",6346026,539539131,"VTR","740260/000074026026000022/vtr-20260729.htm"],
 [286,"Ferguson Enterprises, Inc.",2393516,532844532,"FERG","2011641/000155278126000433/e26338_ferg-8k.htm"],
 [251,"eBay, Inc.",4954776,525453995,"EBAY","1065088/000106508826000177/ebay-20260630.htm"],
 [630,"Veeva Systems, Inc. Class A (a)",1848707,527713413,"VEEV","1393052/000139305226000022/veev-20260603.htm"],
 [649,"Waters Corp. (a)",1216702,534606692,"WAT","1000697/000119312526455594/d56471d10q.htm"],
 [354,"Illumina, Inc. (a)",1868048,511247377,"ILMN","1110803/000111080326000014/ilmn-20260130.htm"],
 [192,"Coinbase Global, Inc. Class A (a)",2759769,514448539,"COIN","1679788/000167978826000101/coin-20260901.htm"],
 [90,"Ameriprise Financial, Inc.",1089984,536653622,"AMP","820027/000082002726000038/R1.htm"],
 [464,"NetApp, Inc.",2427559,509981595,"NTAP","1002047/000119312526259683/ntap-20260424.htm"],
 [543,"Republic Services, Inc.",2417377,507334911,"RSG","1060391/000106039126000275/rsg-20260630.htm"],
 [463,"Nasdaq, Inc.",5463379,502685502,"NDAQ","1120193/000112019326000017/ndaq-20261022.htm"],
 [306,"Flex Ltd. (a)",4562345,501812327,"FLEX","866374/000119312526495915/d176167d8k.htm"],
 [176,"Chipotle Mexican Grill, Inc. (a)",15609234,498715026,"CMG","1058090/000105809026000027/cmg-20260429.htm"],
 [482,"Occidental Petroleum Corp.",9010355,498452839,"OXY","797468/000162828026053388/oxy-20260630.htm"],
 [462,"MSCI, Inc.",903050,486436913,"MSCI","1408198/000140819826000056/R1.htm"],
 [87,"American International Group, Inc.",6469274,481443371,"AIG","5272/000000527226000076/aig-20260630.htm"],
 [128,"Block, Inc. (a)",6691580,492031877,"XYZ","1512673/000119312526335117/d91486d8k.htm"],
 [513,"Prudential Financial, Inc.",4254880,483269270,"PRU","1137774/000113777426000221/pru-20260930.htm"],
 [359,"Interactive Brokers Group, Inc. Class A",5605832,478850169,"IBKR","1381197/000114036126009035/ny20056593x4_ars.pdf#page=60"],
 [104,"Archer-Daniels-Midland Co.",5979188,474627943,"ADM","7084/000000708426000042/adm-20260630.htm"],
 [197,"Consolidated Edison, Inc.",4573665,467474300,"ED","23632/000104786226000142/ed-20260630.htm"],
 [666,"Yum! Brands, Inc.",3376619,460368234,"YUM","1041061/000104106126000210/R1.htm"],
 [164,"CBRE Group, Inc. Class A (a)",3514920,451561772,"CBRE","1138118/000113811826000024/cbre-20260630.htm"],
 [246,"Dr. Horton, Inc.",3137912,428795675,"DHI","882184/000088218426000096/dhi-20260630.htm"],
 [624,"United Airlines Holdings, Inc. (a)",4026933,446788216,"UAL","100517/000010051726000186/ual-20260930.htm"],
 [579,"Sysco Corp.",5932777,462519295,"SYY","96021/000110465926107510/tm2625144d3_8k.htm"],
 [515,"Public Service Enterprise Group, Inc.",6182231,416311436,"PEG","81033/000119312526443789/peg-20260930.htm"],
 [124,"Biogen, Inc. (a)",1834330,414338460,"BIIB","875045/000087504526000073/biib-20260729.htm"],
 [331,"Hartford Insurance Group, Inc.",3339951,408676404,"HIG","874766/000087476626000062/hig-20260811.htm"],
 [259,"EMCOR Group, Inc.",545370,411476211,"EME","105634/000010563426000112/R1.htm"],
 [544,"ResMed, Inc.",1784453,394542558,"RMD","943819/000094381926000084/rmd-20260630xasfiledaugust.pdf#page=1"],
 [419,"M&T Bank Corp.",1779515,387222464,"MTB","36270/000119312526398138/R1.htm"],
 [383,"Iron Mountain, Inc. REIT",3691010,409517559,"IRM","1020569/000102056926000071/irm-20260630.htm"],
 [396,"Kimberly-Clark Corp.",4118024,401219078,"KMB","55785/000162828026052348/kmb-20260630.htm"],
 [103,"Arch Capital Group Ltd. (a)",4187875,386792135,"ACGL","947484/000094748426000132/acgl-20261026.htm"],
 [158,"Carnival Corp. Ltd.",15759538,386739063,"CCL","815097/000095014226002267/eh260815320_8k.htm"],
 [474,"Northern Trust Corp.",2263837,383403434,"NTRS","73124/000007312426000066/ntrs-20260930.htm"],
 [349,"Huntington Bancshares, Inc.",25146159,383730386,"HBAN","49196/000004919626000090/hban-20260930.htm"],
 [167,"Centene Corp. (a)",6112194,379689491,"CNC","1071739/000107173926000162/cnc-20260729.htm"],
 [263,"EQT Corp.",7759934,376822395,"EQT","33213/000121390026112242/ea0309601-8k425_eqtcorp.htm"],
 [275,"Expedia Group, Inc.",1420230,374031773,"EXPE","1324424/000132442426000053/expe-20260630.htm"],
 [385,"Jabil, Inc.",1296815,372004351,"JBL","898293/000162828026067038/jbl-20260831.htm"],
 [434,"Mettler-Toledo International, Inc. (a)",249481,376953317,"MTD","1037646/000103764626000054/mtd-20260730.htm"],
 [572,"Steel Dynamics, Inc.",1666986,369420767,"STLD","1022671/000110465926118461/stld-20260930x10q.htm"],
 [669,"Zoetis, Inc.",5112747,357023123,"ZTS","1555280/000155528026000050/R1.htm"],
 [223,"Crown Castle, Inc. REIT",5264004,350845867,"CCI","1051470/000105147026000003/cci-20260112.htm"],
 [423,"Martin Marietta Materials, Inc.",745209,357558730,"MLM","916076/000095015726000946/form8-k.htm"],
 [163,"Cboe Global Markets, Inc.",1300301,357959862,"CBOE","1374310/000110465926135249/tm2631253d1_8k.htm"],
 [586,"Teledyne Technologies, Inc. (a)",574970,348897546,"TDY","1094285/000109428526000053/tdy-20260928.htm"],
 [84,"Ameren Corp.",3432522,341124036,"AEE","1002910/000100291026000032/aee-20260930.htm"],
 [346,"HP, Inc.",11353895,355149836,"HPQ","47217/000004721726000057/hpq-20261031.htm"],
 [502,"PG&E Corp.",27321496,334688326,"PCG","75488/000100498026000055/pcg-20260930.htm"],
 [393,"Keurig Dr. Pepper, Inc.",16879781,512132556,"KDP","1418135/000141813526000051/kdp-20260630.htm"]
];
const spyIdentity=(data,t)=>{
 if(data.version!=='0001193125-26-480231'||data.date!=='2026-09-30'||data.sourceUrl!==sec+'884394/000119312526480231/d149828dn30d.htm'||data.weightBasis!=='calculated-nav'||t.securityId!==null)return null;
 const r=spyRows.find(([line,name,shares,value])=>t.line===line&&t.name===name&&t.shares===shares&&t.value===value);
 return r?{ticker:r[4],mappingSourceUrl:sourceUrl(r[5]),mappingKind:'issuer-share-class'}:null;
};
// Reuse validated issuer equity identity for the exact, independently filed DIA row.
const diaRows=[
 [74,'Goldman Sachs Group, Inc.',4606394875,'GS'],[67,'Amgen, Inc.',2399671428,'AMGN'],
 [90,'Visa, Inc. Class A',2129739932,'V'],[89,'UnitedHealth Group, Inc.',2095650911,'UNH'],
 [75,'Home Depot, Inc.',1695182151,'HD'],[77,'International Business Machines Corp.',1327566556,'IBM'],
 [86,'Salesforce, Inc.',1180087769,'CRM'],[85,'Procter & Gamble Co.',831988396,'PG'],
 [81,'Merck & Co., Inc.',769938139,'MRK'],[92,'Walt Disney Co.',571274325,'DIS'],
 [72,'Cisco Systems, Inc.',538163690,'CSCO'],[73,'Coca-Cola Co.',484455458,'KO'],
 [66,'American Express Co.',1643224715,'AXP'],[80,"McDonald's Corp.",1329162870,'MCD'],
 [63,'3M Co.',897746222,'MMM'],[69,'Boeing Co. (a)',883379398,'BA'],
 [76,'Honeywell International, Inc.',1124268284,'HON'],[83,'NIKE, Inc. Class B',199127259,'NKE'],[88,'Travelers Cos., Inc.',2040294872,'TRV']
];
const diaIdentity=(data,t)=>{
 if(data.version!=='0001193125-26-505820'||data.date!=='2026-10-31'||data.sourceUrl!==sec+'1041130/000119312526505820/d81546dn30d.htm'||data.weightBasis!=='calculated-nav'||t.securityId!==null||t.shares!==5149399)return null;
 const row=diaRows.find(([line,name,value])=>t.line===line&&t.name===name&&t.value===value);
 const issuer=row&&spyRows.find(r=>r[4]===row[3]&&r[1]===row[1]);
 return issuer?{ticker:issuer[4],mappingSourceUrl:sourceUrl(issuer[5]),mappingKind:'issuer-share-class'}:null;
};
// CUSIP/share-class cross-check only; no 13F positions or flow data imported.
const identifierEvidence=sec+'1535452/000153545226000007/xslForm13F_X02/AP2ReportQ32026.xml';
const crossIds=new Map([
 ['02079K107','GOOG'],['17275R102','CSCO'],['512807306','LRCX'],
 ['697435105','PANW'],['64110L106','NFLX'],['22788C105','CRWD'],
 ['882508104','TXN'],['80004C200','SNDK'],['482480100','KLAC'],
 ['031162100','AMGN'],['G7997R103','STX'],['747525103','QCOM'],
 ['032654105','ADI'],['375558103','GILD'],['713448108','PEP'],['958102105','WDC']
].map(([id,ticker])=>['CUSIP:'+id,ticker]));
const additionalIds=new Map([
 ['CUSIP:609839105','MPWR',sec+'1616668/000089418926036041/primary_doc.xml'],
 ['CUSIP:880770102','TER','https://www.filingexplorer.com/cusips/880770102'],
 ['CUSIP:04626A103','ALAB',sec+'1616668/000089418926036066/primary_doc.xml'],
 ['CUSIP:595017104','MCHP','https://ir.microchip.com/company-info/faq'],
 ['ISIN:KYG254571055','CRDO','https://stockanalysis.com/stocks/crdo/company/'],
 ['CUSIP:682189105','ON','https://www.filingexplorer.com/cusips/682189105'],
 ['CUSIP:46120E602','ISRG','https://masseycap.com/ticker/100395'],
 ['CUSIP:438516205','HON',sec+'1545440/000091047226020359/primary_doc.xml'],
 ["CUSIP:N07059210","ASML","https://www.sec.gov/Archives/edgar/data/894240/000089424026000041/xslFormNPORT-P_X01/primary_doc.xml"],
 ["ISIN:USN070592100","ASML","https://www.sec.gov/Archives/edgar/data/894240/000089424026000041/xslFormNPORT-P_X01/primary_doc.xml"],
 ["CUSIP:042068205","ARM","https://investors.arm.com/investor-info/faqs"],
 ["CUSIP:29362U104","ENTG","https://www.sec.gov/Archives/edgar/data/933691/000119312526474819/primary_doc.xml"],
 ["CUSIP:55405Y100","MTSI","https://www.sec.gov/Archives/edgar/data/1415995/000094040026024929/primary_doc.xml"],
 ["CUSIP:15675D103","CBRS","https://www.sec.gov/Archives/edgar/data/1424958/000119312526512582/primary_doc.xml"],
 ["CUSIP:00215W100","ASX","https://www.sec.gov/Archives/edgar/data/1989916/000089418926033098/primary_doc.xml"],
 ["CUSIP:910873405","UMC","https://depositaryreceipts.citi.com/adr/guides/pgm_d.aspx?cusip=910873405&pageId=16&subpageID=104&typeDisplay=A"],
 ["CUSIP:861012102","STM","https://www.adrbny.com/directory/dr-details/_jcr_content/root/drDetailsComponent.overview.overview.861012102.html"],
 ["ISIN:IL0010845571","NVMI","https://market.tase.co.il/en/market_data/security/1084557/major_data"],
 ["ISIN:IL0010823792","TSEM","https://www.sec.gov/Archives/edgar/data/1643174/000119312526300741/xslFormNPORT-P_X01/primary_doc.xml"],
 ["CUSIP:92532F100","VRTX","https://www.sec.gov/Archives/edgar/data/1383496/000094040026037829/xslFormNPORT-P_X01/primary_doc.xml"],
 ["CUSIP:09857L108","BKNG","https://www.sec.gov/Archives/edgar/data/1503123/000094040026028747/primary_doc.xml"],
 ["CUSIP:34959E109","FTNT","https://www.sec.gov/Archives/edgar/data/831114/000119312526320125/primary_doc.xml"],
 ["CUSIP:855244109","SBUX","https://www.sec.gov/Archives/edgar/data/912036/000094040026025222/primary_doc.xml"],
 ["CUSIP:053015103","ADP","https://www.sec.gov/Archives/edgar/data/1100663/000094040026051606/primary_doc.xml"],
 ["CUSIP:00724F101","ADBE","https://www.sec.gov/Archives/edgar/data/315754/000031575426000452/primary_doc.xml"],
 ["CUSIP:23804L103","DDOG","https://www.sec.gov/Archives/edgar/data/1616668/000089418926036044/primary_doc.xml"],
 ["CUSIP:127387108","CDNS","https://www.filingexplorer.com/cusips/127387108"],
 ["CUSIP:872590104","TMUS","https://www.sec.gov/Archives/edgar/data/1616668/000089418926036078/primary_doc.xml"],
 ["CUSIP:82509L107","SHOP","https://www.sec.gov/Archives/edgar/data/1579982/000094040026050954/primary_doc.xml"],
 ["CUSIP:84615Q103","SPCX","https://www.sec.gov/Archives/edgar/data/3521/000094040026052150/primary_doc.xml"],
 ["CUSIP:N6596X109","NXPI","https://www.nxp.com/company/about-nxp/investor-relations/investor-faqs%3AINVESTORS-FAQS"],
 ["CUSIP:571903202","MAR","https://www.sec.gov/Archives/edgar/data/1424958/000119312526512656/primary_doc.xml"],
 ["CUSIP:21037T109","CEG","https://www.sec.gov/Archives/edgar/data/912036/000094040026051931/primary_doc.xml"],
 ["CUSIP:03831W108","APP","https://www.sec.gov/Archives/edgar/data/1318342/000119312526236369/primary_doc.xml"],
 ["CUSIP:55024U109","LITE","https://www.sec.gov/Archives/edgar/data/1350487/000094040026041999/primary_doc.xml"],
 ["CUSIP:126408103","CSX","https://www.sec.gov/Archives/edgar/data/1616668/000089418926036054/primary_doc.xml"],
 ["CUSIP:871607107","SNPS","https://www.sec.gov/Archives/edgar/data/1616668/000089418926036076/primary_doc.xml"],
 ["CUSIP:61174X109","MNST","https://www.wienerborse.at/en/stock-global-market/monster-beverage-corp-US61174X1090/historical-data/"],
 ["CUSIP:172908105","CTAS","https://www.sec.gov/Archives/edgar/data/1424958/000119312526512591/primary_doc.xml"],
 ["CUSIP:58733R102","MELI","https://www.sec.gov/Archives/edgar/data/1318342/000119312526510237/primary_doc.xml"],
 ["CUSIP:78392B206","SKHY","https://depositaryreceipts.citi.com/adr/guides/pgm_d.aspx?cusip=78392B206&pageId=15&subpageid=105"],
 ["CUSIP:20030N101","CMCSA","https://www.sec.gov/Archives/edgar/data/1329377/000094040026021486/primary_doc.xml"],
 ["CUSIP:75886F107","REGN","https://www.sec.gov/Archives/edgar/data/1616668/000089418926036014/primary_doc.xml"],
 ["CUSIP:461202103","INTU","https://www.sec.gov/Archives/edgar/data/315754/000031575426000452/primary_doc.xml"],
 ["CUSIP:25809K105","DASH","https://www.sec.gov/Archives/edgar/data/4405/000119312526027709/primary_doc.xml"],
 ["CUSIP:778296103","ROST","https://www.sec.gov/Archives/edgar/data/1616668/000089418926036029/primary_doc.xml"],
 ["CUSIP:609207105","MDLZ","https://www.sec.gov/Archives/edgar/data/1424958/000119312526512656/primary_doc.xml"],
 ["CUSIP:67103H107","ORLY","https://www.sec.gov/Archives/edgar/data/315754/000031575426000429/primary_doc.xml"],
 ["CUSIP:009066101","ABNB","https://www.sec.gov/Archives/edgar/data/100334/000119312526505675/primary_doc.xml"],
 ["CUSIP:025537101","AEP","https://www.sec.gov/Archives/edgar/data/1515671/000094040026051924/primary_doc.xml"],
 ["CUSIP:693718108","PCAR","https://www.sec.gov/Archives/edgar/data/1848758/000089418926030661/primary_doc.xml"],
 ["CUSIP:311900104","FAST","https://www.sec.gov/Archives/edgar/data/1616668/000089418926036074/primary_doc.xml"],
 ["CUSIP:N97284108","NBIS","https://www.sec.gov/Archives/edgar/data/1047112/000119312526475149/primary_doc.xml"],
 ["CUSIP:594972408","MSTR","https://www.sec.gov/Archives/edgar/data/719608/000119312526439062/primary_doc.xml"],
 ["CUSIP:05722G100","BKR","https://www.sec.gov/Archives/edgar/data/1517936/000094040026050906/primary_doc.xml"],
 ["CUSIP:722304102","PDD","https://www.sec.gov/Archives/edgar/data/1424958/000119312526512591/primary_doc.xml"],
 ["CUSIP:25278X109","FANG","https://www.sec.gov/Archives/edgar/data/801444/000089418926033686/primary_doc.xml"],
 ["CUSIP:43849R105","HONA","https://www.sec.gov/Archives/edgar/data/773840/000077384026000084/hon-20260625.htm"],
 ["CUSIP:70450Y103","PYPL","https://www.sec.gov/Archives/edgar/data/1424958/000119312526512743/primary_doc.xml"],
 ["CUSIP:G25839104","CCEP","https://www.sec.gov/Archives/edgar/data/1047112/000119312526366262/primary_doc.xml"],
 ["CUSIP:98389B100","XEL","https://www.sec.gov/Archives/edgar/data/899148/000094040026046556/primary_doc.xml"],
 ["CUSIP:052769106","ADSK","https://www.sec.gov/Archives/edgar/data/1616668/000089418926036082/primary_doc.xml"],
 ["CUSIP:30161N101","EXC","https://www.sec.gov/Archives/edgar/data/1683471/000119312526476322/primary_doc.xml"],
 ["CUSIP:773121108","RKLB","https://www.sec.gov/Archives/edgar/data/1383496/000094040026011353/xslFormNPORT-P_X01/primary_doc.xml"],
 ["CUSIP:49271V100","KDP","https://www.sec.gov/Archives/edgar/data/1848758/000089418926023151/primary_doc.xml"],
 ["CUSIP:45168D104","IDXX","https://www.sec.gov/Archives/edgar/data/1503123/000094040026041775/primary_doc.xml"],
 ["CUSIP:21873S108","CRWV","https://www.sec.gov/Archives/edgar/data/1616668/000089418926036066/primary_doc.xml"],
 ["CUSIP:N3168P101","FER","https://www.sec.gov/Archives/edgar/data/778206/000200032426006012/primary_doc.xml"],
 ["CUSIP:874054109","TTWO","https://www.sec.gov/Archives/edgar/data/1039001/000094040026049354/primary_doc.xml"],
 ["CUSIP:98138H101","WDAY","https://www.sec.gov/Archives/edgar/data/933691/000119312526244943/primary_doc.xml"],
 ["CUSIP:884903881","TRI","https://www.sec.gov/Archives/edgar/data/1616668/000089418926036059/primary_doc.xml"],
 ["CUSIP:679580100","ODFL","https://www.sec.gov/Archives/edgar/data/30126/000119312526234226/primary_doc.xml"],
 ["CUSIP:704326107","PAYX","https://www.sec.gov/Archives/edgar/data/1848758/000089418926030661/primary_doc.xml"],
 ["CUSIP:776696106","ROP","https://www.sec.gov/Archives/edgar/data/916053/000139834419021235/primary_doc.xml"],
 ["CUSIP:05464C101","AXON","https://www.sec.gov/Archives/edgar/data/911415/000094040026052143/primary_doc.xml"],
 ["CUSIP:02043Q107","ALNY","https://www.sec.gov/Archives/edgar/data/67160/000139834419021336/primary_doc.xml"],
 ["CUSIP:252131107","DXCM","https://www.sec.gov/Archives/edgar/data/1710607/000119312526024663/primary_doc.xml"],
 ["CUSIP:36266G107","GEHC","https://www.sec.gov/Archives/edgar/data/933691/000119312526368357/primary_doc.xml"],
 ["CUSIP:217204106","CPRT","https://www.sec.gov/Archives/edgar/data/1558372/000089418926021652/primary_doc.xml"]
].map(([id,ticker,url])=>[id,{ticker,mappingSourceUrl:url,mappingKind:id.startsWith('ISIN:')?'isin':'cusip'}]));
const crossIdentity=(data,t)=>{
 if(data.source!=='SEC EDGAR Form NPORT-P'||t.category!=='equity')return null;
 const f=SEC_NPORT_FILINGS.find(f=>f.accession===data.version&&f.date===data.date&&f.sourceUrl===data.sourceUrl&&f.acceptedAt===data.acceptedAt);
 if(!f?.rows.some(r=>r.line===t.line&&r.securityId===t.securityId&&r.name===t.name&&r.value===t.value&&r.weight===t.weight&&r.category==='equity'))return null;
 const additional=additionalIds.get(t.securityId);
 if(additional){const issuer=spyRows.find(r=>r[4]===additional.ticker);return {...additional,...(issuer?{issuerSourceUrl:sourceUrl(issuer[5])}:{})};}
 const ticker=crossIds.get(t.securityId),issuer=spyRows.find(r=>r[4]===ticker);
 return issuer?{ticker,mappingSourceUrl:identifierEvidence,mappingKind:'cusip',issuerSourceUrl:sourceUrl(issuer[5])}:null;
};
// Small, dated public closing-price sample, independent of the ongoing Yahoo feed.
// Null is missing, never zero or inferred. Use only exact dates of the existing comparison.
const dates=['2026-12-21','2026-12-22','2026-12-23','2026-12-24','2026-12-28','2026-12-29'];
const prices={
 AMD:[504.94,475.64,487.62,481.10,484.13,476.95],
 MU:[800,773.92,771.03,760.19,746.26,712.35],
 INTC:[59.20,56.87,58,57.07,58.44,57.50],
 AMAT:[null,299.95,302.12,297.52,303.99,298.04],
 MRVL:[174.90,161.53,164.58,160.61,161.91,159.62],
 TSM:[null,347.09,349.85,348.11,348.03,342.59],
 NXPI:[272.35,265.04,269.74,267.52,271.95,269.14]
};
// Isolated price facts from cited public reports/issuer IR, not a bulk history feed.
// Existing 12/29 primary/reference observations are reused; do not reacquire them.
const monthStart={
 TSM:[353.34,'https://stockanalysis.com/stocks/tsm/history/'],
 AMD:[424.54,'https://www.59mi.com/story/stock-market-today-nov-27-chip-stocks-rebound-sharply-on-broad-ai-enthusiasm/'],
 MU:[646.95,'https://www.tokenpost.com/news/investing/64964'],
 INTC:[57.40,'https://www.59mi.com/story/stock-market-today-nov-27-chip-stocks-rebound-sharply-on-broad-ai-enthusiasm/'],
 AMAT:[322.04,'https://ttm.financial/m/news/2686212283'],
 MRVL:[140.54,'https://celsmar.com/en/news/2026/11/marvell-technology-jumps-7-34-to-close-at-140-54'],
 NXPI:[253.19,'https://ttm.financial/m/news/2686212021'],
 MA:[666.96,'https://investor.mastercard.com/stock-information/stock-data-and-chart/default.aspx/1000/'],
 V:[429.56,'https://www.marketwatch.com/data-news/visa-inc-cl-a-stock-rises-friday-still-underperforms-market-d282af07-2ae204deeb86'],
 ABBV:[291.88,'https://www.marketwatch.com/data-news/biogen-inc-stock-rises-friday-still-underperforms-market-0e2b9517-8fc9235a3bc9'],
 MRK:[141.32,'https://www.marketwatch.com/data-news/novavax-inc-stock-rises-friday-still-underperforms-market-04e2c4c7-345e85b278f0'],
 HD:[362.15,'https://ebs.publicnow.com/view/774E125A03E5087D4176739AE36E28B1A3B6B847'],
 KO:[97.40,'https://markets.financialcontent.com/stocks/quote/chart?CSSURL=36.htm%5C&Symbol=NY%3AKO'],
 CSCO:[97.04,'https://www.gurufocus.com/news/9228906/cisco-systems-inc-csco-shares-surge-30-what-gf-score-of-94-tells-investors']
};
const addedClose={
 MA:[683.18,'https://investor.mastercard.com/stock-information/stock-data-and-chart/default.aspx/1000/'],
 V:[446.89,'https://investor.visa.com/stock-information/quote-chart/'],
 ABBV:[295.04,'https://finance.yahoo.com/quote/ABBV/?p=abbv'],
 MRK:[138.08,'https://qz.com/quote/mrk'],
 HD:[330.36,'https://finance.yahoo.com/quote/HD/?p=feny'],
 KO:[94.70,'https://investors.coca-colacompany.com/stock-info/historical-data'],
 CSCO:[134.95,'https://www.marketwatch.com/data-news/cisco-systems-inc-stock-outperforms-competitors-on-strong-trading-day-f3cbcf64-67420b56203b']
};
const issuerClose={
 MA:{source:addedClose.MA[1],values:{'2026-11-27':666.96,'2026-12-22':669.88,'2026-12-28':682.01,'2026-12-29':683.18}},
 V:{source:addedClose.V[1],values:{'2026-12-28':447.08,'2026-12-29':446.89}},
 KO:{source:addedClose.KO[1],values:{'2026-12-22':93.28,'2026-12-28':94.86,'2026-12-29':94.70}}
};
// Exact dated quote facts for previously unpriced constituents. Not a new historical feed.
const quoteFacts={
 MPWR:[[1265.02,'https://finance.yahoo.com/quote/MPWR/history/?ltr=1'],[1418.26,'https://www.morningstar.com/stocks/xnas/mpwr/historical-data'],[1444.68,'https://www.morningstar.com/stocks/xnas/mpwr/historical-data'],[1426.06,'https://finance.yahoo.com/quote/MPWR/']],
 TER:[222.96,223.92,228.06,220.31].map(v=>[v,'https://ycharts.com/companies/TER/price']),
 ALAB:[[206.84,'https://quantellect.ai/us/stocks/nasdaq/alab/price-history/2026-11'],...[208.36,208.85,197.75].map(v=>[v,'https://stockanalysis.com/stocks/alab/history/'])],
 MCHP:[[60.37,'https://ca.finance.yahoo.com/quote/MCHP/history/'],...[66.14,68.04,67.37].map(v=>[v,'https://stockanalysis.com/stocks/mchp/history/'])],
 CRDO:[115.57,93.31,93.34,89.53].map(v=>[v,'https://ycharts.com/companies/CRDO/price']),
 ON:[[66.24,'https://ycharts.com/companies/ON/price'],[68.06,'https://chartexchange.com/symbol/nasdaq-on/historical/'],[69.19,'https://onsemi.gcs-web.com/stock-info'],[67.55,'https://onsemi.gcs-web.com/stock-info']],
 GOOG:[[272.44,'https://ballpure.com/stocks/en/daily/2026-11-27'],[286.02,'https://finance.yahoo.com/quote/GOOG/history/'],[285.76,'https://finance.yahoo.com/quote/GOOG/history/'],[281.75,'https://finance.yahoo.com/quote/GOOG/history/']],
 'BRK.B':[[580.79,'https://markets.financialcontent.com/pennwell.dental/quote/detailedquote?Symbol=NY%3ABRK-B'],[584.17,'https://finance.yahoo.com/quote/BRK-B/history/'],[589.19,'https://finance.yahoo.com/quote/BRK-B/history/'],[590.88,'https://finance.yahoo.com/quote/BRK-B/history/']],
 LRCX:[[192.69,'https://khanyousefzai.github.io/halal-market-ledger/reports/2026-11-27.html'],[180.08,'https://finance.yahoo.com/quote/LRCX/history/'],[185.93,'https://finance.yahoo.com/quote/LRCX/history/'],[181.22,'https://finance.yahoo.com/quote/LRCX/history/']],
 PG:[[172.86,'https://ballpure.com/stocks/en/daily/2026-11-27'],[173.94,'https://www.morningstar.com/stocks/xnys/pg/historical-data'],[175.35,'https://ycharts.com/companies/PG/price'],[175.31,'https://www.pginvestor.com/stock-info/stock-quote/default.aspx']],
 UNH:[[351.41,'https://finance.yahoo.com/quote/UNH/latest-news/?fr=sycsrp_catchall'],[344.11,'https://uk.finance.yahoo.com/quote/UNH/history/'],[355.21,'https://uk.finance.yahoo.com/quote/UNH/history/'],[353.85,'https://uk.finance.yahoo.com/quote/UNH/history/']],
 PANW:[[366.76,'https://finance.yahoo.com/quote/PANW/history/'],[492.88,'https://www.morningstar.com/stocks/xnas/panw/historical-data'],[500.11,'https://finance.yahoo.com/quote/PANW/history/'],[507.71,'https://finance.yahoo.com/quote/PANW/history/']],
 PM:[[187.80,'https://stockanalysis.com/stocks/pm/history/'],[182.46,'https://finance.yahoo.com/quote/PM/history/'],[185.70,'https://finance.yahoo.com/quote/PM/history/'],[185.67,'https://ca.finance.yahoo.com/quote/PM/']],
 NFLX:[[60.93,'https://www.zacks.com/stock/news/3036898/netflix-nflx-beats-stock-market-upswing-what-investors-need-to-know'],[63.20,'https://finance.yahoo.com/quote/NFLX/history/'],[64.60,'https://finance.yahoo.com/quote/NFLX/history/'],[63.03,'https://finance.yahoo.com/quote/NFLX/history/']],
 CRWD:[[217.2,'https://www.morningstar.com/stocks/xnas/crwd/historical-data'],[253.46,'https://stockanalysis.com/stocks/crwd/history/?p=daily'],[259.28,'https://stockanalysis.com/stocks/crwd/history/?p=daily'],[263.13,'https://stockanalysis.com/stocks/crwd/history/?p=daily']],
 GS:[[812.87,'https://finance.yahoo.com/quote/GS/history/'],[811.48,'https://stockanalysis.com/stocks/gs/history/'],[817.37,'https://stockanalysis.com/stocks/gs/history/'],[813.62,'https://stockanalysis.com/stocks/gs/history/']],
 TXN:[[281.85,'https://stockanalysis.com/stocks/txn/history/'],[291.86,'https://stockanalysis.com/stocks/txn/history/'],[295.19,'https://stockanalysis.com/stocks/txn/history/'],[292.01,'https://finance.yahoo.com/quote/TXN/']],
 KLAC:[[140.86,'https://stockanalysis.com/stocks/klac/history/?end=2026-11-24&p=custom&start=2026-11-23'],[138.4,'https://ir.kla.com/stock-data/historical-data'],[141.76,'https://ir.kla.com/stock-data/historical-data'],[139.43,'https://stockanalysis.com/stocks/klac/history/']],
 SNDK:[[85.36,'https://finance.yahoo.com/quote/SNDK/history/?fr=sycsrp_catchall'],[86.34,'https://stockanalysis.com/stocks/sndk/history/'],[87.7,'https://stockanalysis.com/stocks/sndk/history/'],[86.52,'https://stockanalysis.com/stocks/sndk/history/']],
 GEV:[[735.31,'https://stockanalysis.com/stocks/gev/history/'],[799.2,'https://stockanalysis.com/stocks/gev/history/'],[816.09,'https://stockanalysis.com/stocks/gev/history/'],[809.29,'https://stockanalysis.com/stocks/gev/history/']],
 RTX:[[198.48,'https://stockanalysis.com/stocks/rtx/history/'],[206.84,'https://stockanalysis.com/stocks/rtx/history/'],[210.25,'https://stockanalysis.com/stocks/rtx/history/'],[208.96,'https://stockanalysis.com/stocks/rtx/history/']],
 TMO:[[683.04,'https://ir.thermofisher.com/investors/stock-information/stock-quote/default.aspx'],[718.05,'https://uk.finance.yahoo.com/quote/TMO/history/'],[727.25,'https://uk.finance.yahoo.com/quote/TMO/history/'],[729.65,'https://finance.yahoo.com/quote/TMO/analysis/?p=TMO']],
 WFC:[[82.28,'https://finance.yahoo.com/quote/WFC/history/'],[78.3,'https://stockanalysis.com/stocks/wfc/history/'],[79.61,'https://stockanalysis.com/stocks/wfc/history/'],[79.33,'https://stockanalysis.com/stocks/wfc/history/']],
 ORCL:[[107.13,'https://finance.yahoo.com/quote/ORCL/history/'],[118.06,'https://finance.yahoo.com/quote/ORCL/history/'],[117.71,'https://finance.yahoo.com/quote/ORCL/history/'],[115.26,'https://stockanalysis.com/stocks/orcl/history/']],
 AMGN:[[474.08,'https://stockanalysis.com/stocks/amgn/history/'],[466.96,'https://stockanalysis.com/stocks/amgn/history/'],[474.83,'https://stockanalysis.com/stocks/amgn/history/'],[476.59,'https://finance.yahoo.com/quote/AMGN/?trk=article-ssr-frontend-pulse_little-text-block']],
 MS:[[170.88,'https://stockanalysis.com/stocks/ms/history/'],[167.29,'https://stockanalysis.com/stocks/ms/history/'],[167.95,'https://stockanalysis.com/stocks/ms/history/'],[166.79,'https://stockanalysis.com/stocks/ms/history/']],
 C:[[115.59,'https://ca.finance.yahoo.com/quote/C/history/'],[110.43,'https://www.stockquote.io/stocks/C/history'],[112.05,'https://www.stockquote.io/stocks/C/history'],[111.68,'https://www.stockquote.io/stocks/C/history']],
 ANET:[[174.73,'https://ycharts.com/companies/ANET/price'],[226.3,'https://stockanalysis.com/stocks/anet/history/'],[234.69,'https://stockanalysis.com/stocks/anet/history/'],[232.72,'https://stockanalysis.com/stocks/anet/history/']],
 STX:[[509.66,'https://finance-nimbus-production.finance.yahoo.com/quote/STX/history/'],[588.95,'https://investors.seagate.com/stock-information/stock-data/default.aspx'],[606.51,'https://investors.seagate.com/stock-information/stock-data/default.aspx'],[602.76,'https://investors.seagate.com/stock-information/stock-data/default.aspx']],
 APH:[[75.14,'https://investors.amphenol.com/stock-information/default.aspx'],[77.5,'https://investors.amphenol.com/stock-information/default.aspx'],[79.0,'https://investors.amphenol.com/stock-information/default.aspx'],[78.38,'https://www.investing.com/equities/amphenol-corp-historical-data']],
 IBM:[[248.08,'https://finance.yahoo.com/quote/IBM/history/'],[280.76,'https://finance.yahoo.com/quote/IBM/history/'],[281.79,'https://finance.yahoo.com/quote/IBM/history/'],[284.51,'https://finance.yahoo.com/quote/IBM/history/']],
 QCOM:[[179.27,'https://finance.yahoo.com/quote/QCOM/history/'],[161.79,'https://finance.yahoo.com/quote/QCOM/history/'],[164.41,'https://finance.yahoo.com/quote/QCOM/history/'],[163.08,'https://investor.qualcomm.com/stock-info/quote/']],
 ADI:[[346,'https://stockanalysis.com/stocks/adi/history/'],[356.59,'https://stockanalysis.com/stocks/adi/history/'],[362.43,'https://stockanalysis.com/stocks/adi/history/'],[358.64,'https://stockanalysis.com/stocks/adi/history/']],
 VZ:[[47.54,'https://stockanalysis.com/stocks/vz/history/'],[50.41,'https://stockanalysis.com/stocks/vz/history/'],[51.33,'https://stockanalysis.com/stocks/vz/history/'],[51.45,'https://stockanalysis.com/stocks/vz/history/']],
 CRM:[[198.21,'https://www.morningstar.com/stocks/xnys/crm/historical-data'],[154.69,'https://finance.yahoo.com/quote/CRM/history/'],[156.03,'https://finance.yahoo.com/quote/CRM/history/'],[156.29,'https://finance.yahoo.com/quote/CRM/history/']],
 GILD:[[177.0,'https://finance-nimbus-production.finance.yahoo.com/quote/GILD/history/'],[161.51,'https://chartexchange.com/symbol/nasdaq-gild/historical'],[165.6,'https://chartexchange.com/symbol/nasdaq-gild/historical'],[165.93,'https://chartexchange.com/symbol/nasdaq-gild/historical']],
 DIS:[[127.24,'https://ycharts.com/companies/DIS/price'],[132.15,'https://ycharts.com/companies/DIS/price'],[135.3,'https://ycharts.com/companies/DIS/price'],[135.5,'https://ycharts.com/companies/DIS/price']],
 PEP:[[144.6,'https://ycharts.com/companies/PEP/price'],[139.21,'https://ycharts.com/companies/PEP/price'],[141.34,'https://ycharts.com/companies/PEP/price'],[141.85,'https://ycharts.com/companies/PEP/price']],
 DE:[[654.24,'https://investor.deere.com/stock/default.aspx'],[630.77,'https://investor.deere.com/stock/default.aspx'],[639.28,'https://investor.deere.com/stock/default.aspx'],[636.11,'https://nz.finance.yahoo.com/quote/DE/history/']],
 ETN:[325.92,329.44,336.07,333.16].map(v=>[v,'https://ycharts.com/companies/ETN/price']),
 WELL:[[249.69,'https://stockanalysis.com/stocks/well/history/'],...[258.65,265.30,263.15].map(v=>[v,'https://chartexchange.com/symbol/nyse-well/historical'])],
 WDC:[[292.11,'https://stockanalysis.com/stocks/wdc/history/'],...[351.50,358.47,350.88].map(v=>[v,'https://chartexchange.com/symbol/nasdaq-wdc/historical'])],
 MCD:[282.62,283.91,287.81,290.14].map(v=>[v,'https://ycharts.com/companies/MCD/price']),
 PFE:[[28.52,'https://ycharts.com/companies/PFE/price'],[26.27,'https://finance.yahoo.com/quote/PFE/history/'],[26.72,'https://finance.yahoo.com/quote/PFE/history/'],[26.67,'https://ycharts.com/companies/PFE/price']],
 AXP:[316.40,300.29,306.86,305.86].map(v=>[v,'https://ycharts.com/companies/AXP/price']),
 SCHW:[[94.52,'https://au.finance.yahoo.com/quote/SCHW/history/'],...[94.75,95.20,94.92].map(v=>[v,'https://stockanalysis.com/stocks/schw/history/'])],
 MMM:[[191.23,"https://ycharts.com/companies/MMM/price"],[184.85,"https://finance.yahoo.com/quote/MMM/history/"],[189.33,"https://finance.yahoo.com/quote/MMM/history/"],[190.66,"https://finance.yahoo.com/quote/MMM/history/"]],
 ABT:[[108.07,"https://ycharts.com/companies/ABT/price"],[105.98,"https://www.stockquote.io/stocks/ABT/history"],[107.52,"https://sg.finance.yahoo.com/quote/ABT/history/"],[106.98,"https://sg.finance.yahoo.com/quote/ABT/history/"]],
 T:[[23.21,"https://ycharts.com/companies/T/price"],[23.95,"https://finance.yahoo.com/quote/T/history/?p=T"],[24.48,"https://www.smartinvestorsdaily.com/stocks/NYSE/T"],[24.41,"https://finance.yahoo.com/quote/T/history/?p=T"]],
 BLK:[[1166.96,"https://ir.blackrock.com/stock-information/stock-quote-and-chart/default.aspx?switchLocale=Y"],[1118.57,"https://ir.blackrock.com/stock-information/stock-quote-and-chart/default.aspx?switchLocale=Y"],[1141.53,"https://ir.blackrock.com/stock-information/stock-quote-and-chart/default.aspx?switchLocale=Y"],[1138.94,"https://ir.blackrock.com/stock-information/stock-quote-and-chart/default.aspx?switchLocale=Y"]],
 BA:[[167.24,"https://ycharts.com/companies/BA/price"],[161.02,"https://ycharts.com/companies/BA/price"],[161.74,"https://ycharts.com/companies/BA/price"],[160.87,"https://ycharts.com/companies/BA/price"]],
 COP:[[136.8,"https://ycharts.com/companies/COP/price"],[135.24,"https://www.morningstar.com/stocks/xnys/cop/historical-data"],[137.63,"https://www.morningstar.com/stocks/xnys/cop/historical-data"],[139.56,"https://finance.yahoo.com/quote/COP/"]],
 DHR:[[228.89,"https://ycharts.com/companies/DHR/price"],[237.43,"https://stockanalysis.com/stocks/dhr/history/"],[239.1,"https://stockanalysis.com/stocks/dhr/history/"],[239.68,"https://stockanalysis.com/stocks/dhr/history/"]],
 DELL:[[316.96,"https://stockanalysis.com/stocks/dell/history/?end=2026-11-24&p=custom&start=2026-11-23"],[348.72,"https://ycharts.com/companies/DELL/price"],[357.63,"https://ycharts.com/companies/DELL/price"],[357.18,"https://ycharts.com/companies/DELL/price"]],
 HON:[[228.48,"https://finance.yahoo.com/quote/HON/history/"],[229.11,"https://stockanalysis.com/stocks/hon/history/"],[234.9,"https://stockanalysis.com/stocks/hon/history/"],[236.18,"https://stockanalysis.com/stocks/hon/history/"]],
 ISRG:[[430.18,"https://ycharts.com/companies/ISRG/price"],[431.72,"https://ycharts.com/companies/ISRG/price"],[436.4,"https://ycharts.com/companies/ISRG/price"],[432.49,"https://ycharts.com/companies/ISRG/price"]],
 NKE:[[37.32,"https://ycharts.com/companies/NKE/price"],[32.62,"https://ycharts.com/companies/NKE/price"],[33.69,"https://ycharts.com/companies/NKE/price"],[33.42,"https://ycharts.com/companies/NKE/price"]],
 NOW:[[92.8,"https://ycharts.com/companies/NOW/price"],[78.9,"https://ycharts.com/companies/NOW/price"],[79.62,"https://ycharts.com/companies/NOW/price"],[80.25,"https://ycharts.com/companies/NOW/price"]],
 TJX:[[143.77,"https://stockanalysis.com/stocks/tjx/history/"],[137.51,"https://chartexchange.com/symbol/nyse-tjx/historical/"],[140.74,"https://chartexchange.com/symbol/nyse-tjx/historical/"],[141.18,"https://chartexchange.com/symbol/nyse-tjx/historical/"]],
 TRV:[[407.29,"https://ycharts.com/companies/TRV/price"],[383.74,"https://stockanalysis.com/stocks/trv/history/"],[386.66,"https://stockanalysis.com/stocks/trv/history/"],[388.22,"https://stockanalysis.com/stocks/trv/history/"]],
 UBER:[[66.63,"https://ycharts.com/companies/UBER/price"],[60.92,"https://ycharts.com/companies/UBER/price"],[60.86,"https://ycharts.com/companies/UBER/price"],[58.86,"https://ycharts.com/companies/UBER/price"]],
 UNP:[[297.89,"https://ca.finance.yahoo.com/quote/UNP/history/"],[284.78,"https://stockanalysis.com/stocks/unp/history/"],[292.92,"https://stockanalysis.com/stocks/unp/history/"],[293.47,"https://stockanalysis.com/stocks/unp/history/"]],
 ASML:[[1325.82,"https://stockanalysis.com/stocks/asml/history/"],[1350,"https://stockanalysis.com/stocks/asml/history/"],[1402.11,"https://stockanalysis.com/stocks/asml/history/"],[1375.28,"https://stockanalysis.com/stocks/asml/history/"]],
 ENTG:[[135.99,"https://stockanalysis.com/stocks/entg/history/"],[144.72,"https://stockanalysis.com/stocks/entg/history/"],[147.53,"https://stockanalysis.com/stocks/entg/history/"],[143.66,"https://stockanalysis.com/stocks/entg/history/"]],
 MTSI:[[209.55,"https://stockanalysis.com/stocks/mtsi/history/"],[255.82,"https://stockanalysis.com/stocks/mtsi/history/"],[239.69,"https://stockanalysis.com/stocks/mtsi/history/"],[230.53,"https://stockanalysis.com/stocks/mtsi/history/"]],
 NVMI:[[306.85,"https://stockanalysis.com/stocks/nvmi/history/"],[287.14,"https://stockanalysis.com/stocks/nvmi/history/"],[291.68,"https://stockanalysis.com/stocks/nvmi/history/"],[287.1,"https://stockanalysis.com/stocks/nvmi/history/"]],
 ADP:[[319.43,"https://stockanalysis.com/stocks/adp/history/"],[312.36,"https://stockanalysis.com/stocks/adp/history/"],[319.25,"https://stockanalysis.com/stocks/adp/history/"],[321.36,"https://stockanalysis.com/stocks/adp/history/"]],
 ARM:[[171.55,"https://ycharts.com/companies/ARM/price"],[187.13,"https://stockanalysis.com/stocks/arm/history/"],[187.12,"https://stockanalysis.com/stocks/arm/history/"],[179.79,"https://stockanalysis.com/stocks/arm/history/"]],
 STM:[[41.01,"https://ycharts.com/companies/STM/price"],[45.31,"https://ycharts.com/companies/STM/price"],[45.38,"https://ycharts.com/companies/STM/price"],[44.78,"https://ycharts.com/companies/STM/price"]],
 TSEM:[[129.89,"https://ycharts.com/companies/TSEM/price"],[133.86,"https://ycharts.com/companies/TSEM/price"],[132.37,"https://ycharts.com/companies/TSEM/price"],[129.47,"https://ycharts.com/companies/TSEM/price"]],
 CBRS:[[94.24,"https://ycharts.com/companies/CBRS/price"],[127.89,"https://ycharts.com/companies/CBRS/price"],[124.55,"https://ycharts.com/companies/CBRS/price"],[118.96,"https://ycharts.com/companies/CBRS/price"]],
 VRTX:[[534.57,"https://finance.yahoo.com/quote/VRTX/history/"],[517.44,"https://stockanalysis.com/stocks/vrtx/history/"],[522.51,"https://stockanalysis.com/stocks/vrtx/history/"],[522.24,"https://stockanalysis.com/stocks/vrtx/history/"]],
 FTNT:[[139.48,"https://stockanalysis.com/stocks/ftnt/history/"],[196.73,"https://stockanalysis.com/stocks/ftnt/history/"],[202.79,"https://stockanalysis.com/stocks/ftnt/history/"],[208.01,"https://stockanalysis.com/stocks/ftnt/history/"]],
 BKNG:[[150.39,"https://ycharts.com/companies/BKNG/price"],[152.83,"https://stockanalysis.com/stocks/bkng/history/"],[151.58,"https://stockanalysis.com/stocks/bkng/history/"],[149.19,"https://stockanalysis.com/stocks/bkng/history/"]],
 SBUX:[[108.8,"https://ycharts.com/companies/SBUX/price"],[104.72,"https://stockanalysis.com/stocks/sbux/history/"],[107.89,"https://stockanalysis.com/stocks/sbux/history/"],[107.82,"https://stockanalysis.com/stocks/sbux/history/"]],
 ADBE:[[234.79,"https://ycharts.com/companies/ADBE/price"],[205.89,"https://stockanalysis.com/stocks/adbe/history/"],[207.25,"https://stockanalysis.com/stocks/adbe/history/"],[205.01,"https://stockanalysis.com/stocks/adbe/history/"]],
 DDOG:[[165.75,"https://stockanalysis.com/stocks/ddog/history/"],[196.45,"https://finance.yahoo.com/quote/DDOG/history/"],[194.53,"https://finance.yahoo.com/quote/DDOG/history/"],[195.04,"https://finance.yahoo.com/quote/DDOG/history/"]],
 CDNS:[[303.91,"https://stockanalysis.com/stocks/cdns/history/"],[277.71,"https://stockanalysis.com/stocks/cdns/history/"],[278.42,"https://stockanalysis.com/stocks/cdns/history/"],[279.02,"https://stockanalysis.com/stocks/cdns/history/"]],
 ASX:[[31.34,"https://stockanalysis.com/stocks/asx/history/"],[31.48,"https://stockanalysis.com/stocks/asx/history/"],[31.09,"https://stockanalysis.com/stocks/asx/history/"],[30.85,"https://stockanalysis.com/stocks/asx/history/"]],
 UMC:[[13.44,"https://stockanalysis.com/stocks/umc/history/"],[12.76,"https://stockanalysis.com/stocks/umc/history/"],[12.63,"https://stockanalysis.com/stocks/umc/history/"],[12.5,"https://stockanalysis.com/stocks/umc/history/"]],
 SHOP:[[141.78,"https://stockanalysis.com/stocks/shop/history/"],[176.01,"https://stockanalysis.com/stocks/shop/history/"],[175.07,"https://stockanalysis.com/stocks/shop/history/"],[177.28,"https://stockanalysis.com/stocks/shop/history/"]],
 TMUS:[[170.19,"https://stockanalysis.com/stocks/tmus/history/"],[169.05,"https://stockanalysis.com/stocks/tmus/history/"],[171.25,"https://stockanalysis.com/stocks/tmus/history/"],[171.6,"https://stockanalysis.com/stocks/tmus/history/"]],
 SPCX:[[133.59,"https://www.morningstar.com/stocks/xnas/spcx/historical-data"],[150.35,"https://finance.yahoo.com/quote/SPCX/history/"],[154.47,"https://finance.yahoo.com/quote/SPCX/history/"],[reportedWatchClose("SPCX",Date.parse("2026-12-30T00:00:00Z")).value,reportedWatchClose("SPCX",Date.parse("2026-12-30T00:00:00Z")).url]],
 BMY:[[61.12,"https://investors.bms.com/iframes/stock-information/default.aspx"],[56.06,"https://investors.bms.com/iframes/stock-information/default.aspx"],[56.93,"https://investors.bms.com/iframes/stock-information/default.aspx"],[56.41,"https://investors.bms.com/iframes/stock-information/default.aspx"]],
 GLW:[[105.08,"https://stockanalysis.com/stocks/glw/history/"],[106.99,"https://stockanalysis.com/stocks/glw/history/"],[107.07,"https://stockanalysis.com/stocks/glw/history/"],[105.91,"https://stockanalysis.com/stocks/glw/history/"]],
 NEM:[[106.87,"https://www.newmont.com/investors/stock-information/"],[106.51,"https://www.newmont.com/investors/stock-information/"],[107.98,"https://www.newmont.com/investors/stock-information/"],[106.37,"https://www.newmont.com/investors/stock-information/"]],
 PH:[[912.36,"https://finance.yahoo.com/quote/PH/history/"],[942.06,"https://finance.yahoo.com/quote/PH/history/?ltr=1"],[958.17,"https://finance.yahoo.com/quote/PH/history/?ltr=1"],[959.06,"https://finance.yahoo.com/quote/PH/history/?ltr=1"]],
 PGR:[[239.14,"https://directors.progressive.com/home/default.aspx"],[227.43,"https://www.morningstar.com/stocks/xnys/pgr/historical-data"],[231.1,"https://www.morningstar.com/stocks/xnys/pgr/historical-data"],[232.33,"https://investor.progressive.com/stock-info/"]],
 SPGI:[[461.24,"https://stockanalysis.com/stocks/spgi/history/"],[466.73,"https://investor.spglobal.com/stock-dividends/stock-quote/default.aspx"],[470.6,"https://investor.spglobal.com/stock-dividends/stock-quote/default.aspx"],[471.05,"https://investor.spglobal.com/stock-dividends/stock-quote/default.aspx"]],
 COF:[[184.93,"https://ycharts.com/companies/COF/price"],[169.88,"https://ca.finance.yahoo.com/quote/COF/history/"],[171.33,"https://ca.finance.yahoo.com/quote/COF/history/"],[169.58,"https://ca.finance.yahoo.com/quote/COF/history/"]],
 CB:[[381.02,"https://stockanalysis.com/stocks/cb/history/"],[359.12,"https://finance.yahoo.com/quote/CB/history/"],[363.79,"https://finance.yahoo.com/quote/CB/history/"],[365.1,"https://www.financecharts.com/stocks/CB"]],
 MO:[[76.89,"https://stockanalysis.com/stocks/mo/history/"],[76.4,"https://investor.altria.com/stock-performance/default.aspx"],[77.56,"https://investor.altria.com/stock-performance/default.aspx"],[77.78,"https://investor.altria.com/stock-performance/default.aspx"]],
 ACN:[[241.84,"https://stockanalysis.com/stocks/acn/history/"],[223.75,"https://stockanalysis.com/stocks/acn/history/"],[227.42,"https://stockanalysis.com/stocks/acn/history/"],[230.71,"https://stockanalysis.com/stocks/acn/history/"]],
 VLO:[[329.39,"https://investorvalero.com/stock-information/"],[365.69,"https://investorvalero.com/stock-information/"],[366.07,"https://investorvalero.com/stock-information/"],[377.71,"https://investorvalero.com/stock-information/"]],
 MPC:[[359.8,"https://ir.marathonpetroleum.com/investor/stock-quote/default.aspx"],[367.24,"https://stockanalysis.com/stocks/mpc/history/"],[365.38,"https://stockanalysis.com/stocks/mpc/history/"],[376.57,"https://stockanalysis.com/stocks/mpc/history/"]],
 MDT:[[95.41,"https://stockanalysis.com/stocks/mdt/history/"],[93.1,"https://stockanalysis.com/stocks/mdt/history/"],[93.56,"https://stockanalysis.com/stocks/mdt/history/"],[93.36,"https://stockanalysis.com/stocks/mdt/history/"]],
 CVS:[[82.61,"https://ycharts.com/companies/CVS/price"],[79.17,"https://ycharts.com/companies/CVS/price"],[79.99,"https://ycharts.com/companies/CVS/price"],[80.39,"https://ycharts.com/companies/CVS/price"]],
 LMT:[[605.88,"https://finance.yahoo.com/quote/LMT/history/"],[614.74,"https://stockanalysis.com/stocks/lmt/history/"],[623.61,"https://stockanalysis.com/stocks/lmt/history/"],[627.32,"https://stockanalysis.com/stocks/lmt/history/"]],
 MAR:[[421.01,"https://finance-nimbus-production.finance.yahoo.com/quote/MAR/history/"],[400.42,"https://stockanalysis.com/stocks/mar/history/"],[406.12,"https://stockanalysis.com/stocks/mar/history/"],[408.67,"https://stockanalysis.com/stocks/mar/history/"]],
 CEG:[[238.1,"https://stockanalysis.com/stocks/ceg/history/"],[279.81,"https://stockanalysis.com/stocks/ceg/history/"],[275.06,"https://stockanalysis.com/stocks/ceg/history/"],[278.82,"https://www.marketwatch.com/data-news/constellation-energy-corp-stock-rises-tuesday-outperforms-market-117ba273-14d188eb38f1"]],
 APP:[[399.21,"https://stockanalysis.com/stocks/app/history/"],[497.6,"https://finance-nimbus-production.finance.yahoo.com/quote/APP/history/"],[499.06,"https://finance-nimbus-production.finance.yahoo.com/quote/APP/history/"],[493.94,"https://finance-nimbus-production.finance.yahoo.com/quote/APP/history/"]],
 LITE:[[514.63,"https://ycharts.com/companies/LITE/price"],[632.87,"https://ycharts.com/companies/LITE/price"],[633.54,"https://ycharts.com/companies/LITE/price"],[626.93,"https://ycharts.com/companies/LITE/price"]],
 CSX:[[51.38,"https://investors.csx.com/stock-information/default.aspx"],[48.46,"https://ycharts.com/companies/CSX/price"],[49.82,"https://raymondjames.websol.barchart.com/?0=news&1_selected=stockQuote&module=stockDetail&region=&symbol=CSX"],[50.13,"https://finance.yahoo.com/quote/CSX/chart/"]],
 SNPS:[[420.07,"https://finance-nimbus-production.finance.yahoo.com/quote/SNPS/history/"],[422.1,"https://investor.synopsys.com/stock-info/default.aspx"],[420.43,"https://investor.synopsys.com/stock-info/default.aspx"],[419.66,"https://investor.synopsys.com/stock-info/default.aspx"]],
 MNST:[[42.59,"https://twelvedata.com/markets/945603/stock/nasdaq/mnst/historical-data"],[44.52,"https://stockanalysis.com/stocks/mnst/history/"],[44.35,"https://stockanalysis.com/stocks/mnst/history/"],[44.31,"https://stockanalysis.com/stocks/mnst/history/"]],
 CTAS:[[228.58,"https://stockanalysis.com/stocks/ctas/history/"],[224.3,"https://stockanalysis.com/stocks/ctas/history/"],[229.5,"https://stockanalysis.com/stocks/ctas/history/"],[231.82,"https://stockanalysis.com/stocks/ctas/history/"]],
 MELI:[[1532.92,"https://www.tipranks.com/stocks/meli/historical-prices"],[1508.9,"https://stockanalysis.com/stocks/meli/history/"],[1515.59,"https://stockanalysis.com/stocks/meli/history/"],[1493.68,"https://stockanalysis.com/stocks/meli/history/"]],
 SKHY:[[119.5,"https://finance.yahoo.com/quote/SKHY/history/?ltr=1"],[125.34,"https://finance-nimbus-production.finance.yahoo.com/quote/SKHY/history/"],[121.48,"https://finance-nimbus-production.finance.yahoo.com/quote/SKHY/history/"],[117.32,"https://finance-nimbus-production.finance.yahoo.com/quote/SKHY/history/"]]
};
// Four verified close observations per missing listing; do not create daily series.
const crossFundCloseFacts={"LOW":[236.46,216.64,219.73,220],"PSX":[242.12,251.31,253.96,261.85],"FCX":[50.77,50.8,51.47,50.77],"EQIX":[984.87,1054.42,1077.65,1072.01],"MCK":[1075.66,1080.21,1098.5,1106.82],"TT":[406.13,392.41,393.79,392.43],"BNY":[149.66,140.63,142.05,141.84],"PWR":[580.6,657.25,669.14,669.21],"SYK":[334.27,291.99,299.24,295.67],"SO":[95.04,92.81,94.43,94.09],"CME":[313.1,317.25,321.86,323.66],"VRT":[178.71,181.71,187.58,183.45],"HWM":[217.41,243.89,249.42,248.17],"CMCSA":[26.08,26.93,27.53,27.51],"REGN":[992.14,1032.19,1040,1048.05],"INTU":[271.94,278.02,279.92,277.85],"DASH":[167.9,174.89,175.22,174.42],"ROST":[224.21,194.58,196.77,197.85],"MDLZ":[67.77,62.66,64.32,64.4],"ORLY":[96.28,88.13,90.63,90.84],"ABNB":[179.16,184.61,182.44,182.12],"AEP":[127.67,124.81,126.9,126.41],"PCAR":[109.97,105.13,107.46,107.91],"FAST":[53.41,51.22,52.52,52.4],"NBIS":[89.46,93.03,93.86,91.11],"MSTR":[81.62,61.51,63.6,62.61],"BKR":[47.47,47.75,48.69,49.14],"PDD":[88.43,89.33,89.34,88.15],"FANG":[182.26,173.05,175.01,176.65],"HONA":[167.6,169.71,174.31,172.93],"PYPL":[59.14,55.62,56.81,56.49],"CCEP":[118.06,115.1,116.6,116.91],"XEL":[81.47,78.93,79.64,79.73],"ADSK":[251.88,220.12,216.89,220.18],"EXC":[46.66,43.62,44.16,44.14],"RKLB":[50.88,56.24,54.21,53.67],"KDP":[35.45,32.81,33.35,33.5],"IDXX":[719.23,724.95,730.1,729.25],"CRWV":[44.15,52.27,57.79,56.46],"FER":[60.25,61.41,62.53,61.87],"TTWO":[230.22,212.19,210.2,208.82],"WDAY":[181.93,165.3,166.35,167.72],"TRI":[111.72,100.67,102.2,102.17],"ODFL":[176.01,169.64,172.61,172.58],"PAYX":[118.13,109.5,113.92,114.23],"ROP":[484.45,452.82,454.75,458.84],"AXON":[363.48,431.99,432,429.63],"ALNY":[162.7,171.62,174,172.14],"DXCM":[85.15,80.34,81.76,82.13],"GEHC":[84.62,78.54,80.4,79.96],"CPRT":[33.2,33.58,33.96,34.09],"USB":[59.29,52.72,53.47,53.32],"JCI":[137.16,140.85,142.03,141.5],"HOOD":[67.92,75.31,73.83,72.07],"PNC":[222.7,200.08,203.13,203.3],"EMR":[162.29,161.89,164.77,164.95],"ICE":[178.49,178.85,182.04,182.3],"HPE":[42.76,48.53,49.92,49.1],"GD":[363.36,378.31,380.61,380.47],"ELV":[393.22,380.95,390.14,394.92],"BX":[121.96,114.26,115.25,115.26],"WMB":[67.13,73.57,74.21,74.47],"BE":[163.02,207.01,214.14,208.51],"WM":[246.49,237.75,242.98,243.42],"MSI":[544.83,566.35,569.8,573.73],"EOG":[148.7,146.38,148.39,150.44],"SLB":[49.62,46.27,47.4,47.66],"CI":[272.12,261.59,265.45,266.4],"MRNA":[228.64,249.31,234.82,251],"HLT":[369.94,351.15,358.35,358.21],"TGT":[171.97,160.64,162.17,161.96],"CMI":[431.16,444.27,453.15,453.63],"UPS":[112.63,113.19,115.39,115.86],"NSC":[327.4,324.24,334.63,334.79],"ECL":[311.67,302.77,306.3,306.71],"CL":[99.76,95.11,95.72,95.8],"MCO":[487.94,481.79,486.1,482.41],"GM":[85.2,89.3,90.83,90.62],"ITW":[284.14,275.78,282.54,281.54],"RCL":[315.35,308.81,302.33,303.38],"SPG":[235.27,221.59,224.09,225.13],"NOC":[561.47,577.4,580.26,582.75],"KKR":[95.78,92.6,93.94,93.26],"BSX":[45.25,45.85,47.04,46.01],"HCA":[500.97,505.84,513.82,512.33],"FDX":[311.6,305.6,315.96,315.19],"KEYS":[278.74,315.08,307.32,302.36],"URI":[1042.35,1104.27,1137,1131.71],"APD":[319.09,293.38,296.69,297.07],"DLR":[167.16,171.11,175.67,171.59],"TEL":[217.82,216.45,221.27,219.37],"TDG":[1175.32,1275.79,1304.19,1302],"KMI":[32.07,33.26,33.76,34.1],"AON":[348.43,323.09,330.26,331.05],"AJG":[292.5,280.72,287.76,288.36],"FIX":[1128.64,1173.11,1186.03,1183.71],"TRGP":[280.55,312.31,315.61,320.14],"COR":[354.34,359.46,365.36,366.76],"AME":[230.35,237.33,242.33,241.57],"COHR":[223.79,248.63,252,248.2],"TFC":[48.5,42.19,42.79,42.79],"ALL":[272.51,259.43,263.74,264.74],"CRH":[98.11,86.36,88.75,88.07],"MRSH":[218.04,209.09,214.74,215.53],"APO":[122.97,115.18,118.01,116.76],"GWW":[1431.87,1411.36,1423.18,1433.09],"OKE":[87.74,92.38,94.57,95.4],"D":[67.94,66.18,67.18,67.07],"NUE":[256.75,269.43,278.66,283.85],"CAH":[282.86,275.4,279.77,282.1],"O":[60.51,58.9,60.1,59.71],"SRE":[79.05,78.73,79.17,78.87],"DVN":[42.84,42.74,43.41,44.12],"MET":[101.07,90.37,92.76,92.88],"AFL":[127.44,115.07,116.89,117.29],"EW":[106,105.79,105.39,105.3],"CIEN":[256.58,271.96,266.31,264.99],"DAL":[84.82,82.29,83.58,83.14],"A":[180.05,184.28,184.84,185.13],"BDX":[219.36,208.52,213.05,214.39],"ROK":[394.25,397.36,404.94,404.16],"WAB":[296.15,285.09,290.06,289.93],"STT":[164.69,156.33,158.75,157.21],"GRMN":[287.46,277.87,286.43,285.73],"PSA":[338.2,323.23,325.63,325.34],"F":[12.33,12.52,12.55,12.52],"ETR":[107.95,104.37,106.5,106.77],"AZO":[3399.21,2967.84,3055.01,3081.88],"HUM":[405.46,422.9,439.91,445.49],"FITB":[52.07,46.58,47.21,47.06],"CARR":[54.55,49.87,50.64,50.53],"CVNA":[70.08,81.02,79.92,79.76],"LHX":[266.09,274.8,273.31,273.84],"IQV":[249.39,271.82,275.4,276.31],"VST":[122.65,148.22,147.99,146.81],"VTR":[88.59,90.68,92.41,92.23],"FERG":[261.91,237.61,243.02,241.8],"EBAY":[113.33,101.13,97.47,98.86],"ILMN":[205.74,232.47,234.18,234.54],"NTAP":[172.67,200.26,200.73,201.59],"NDAQ":[109.14,113.78,114.51,115.51],"FLEX":[69.77,84.53,85.35,87.39],"CMG":[37.32,36.81,36.84,37.26],"OXY":[54.17,52.37,53.06,53.34],"AIG":[82.55,75.87,77.83,77.62],"XYZ":[77.68,74.27,74.79,72.64],"IBKR":[78.23,82,81.82,81.66],"ADM":[67.82,61.63,62.74,62.57],"ED":[120.18,115.81,117.78,117.88],"YUM":[166.97,164.29,165.72,165.91],"CBRE":[139.8,136.43,139.98,139.56],"DHI":[156.8,129.98,131.21,130.48],"UAL":[108.09,105.01,108.1,107.88],"SYY":[83.31,77.24,79.43,79.49],"BIIB":[264.2,298.19,303.62,305.87],"HIG":[139.58,127.93,129.88,129.56],"EME":[634.97,677.48,692.28,688.13],"RMD":[242.92,238.79,241.24,239.62],"MTB":[216.87,189.2,191.84,191.4],"IRM":[104.36,113.2,115.87,114.44],"ACGL":[110.33,102,103.71,103.58],"CCL":[28.15,30.54,29.92,29.85],"NTRS":[169.35,154.72,156.51,156.29],"CNC":[65.78,63.8,64.35,65.18],"EQT":[51.86,48.4,46.99,47.68],"EXPE":[246.62,239.17,233.35,232.53],"JBL":[235.91,298.54,297.9,296.02],"STLD":[222.01,218.85,225.33,229.78],"CBOE":[351.12,371.98,375.5,379.87],"MLM":[542.57,549.43,566.5,566.05],"ZTS":[82.45,82.76,84.33,82.64],"CCI":[84.2,90.37,91.83,90.98],"AEE":[114.85,107.82,109.47,109.28],"HPQ":[32.15,31.78,32.7,32.68],"VEEV":[271.6,273.02,277.66,277.2],"WAT":[460.88,481.6,485.06,485.47],"COIN":[107.04,97.08,98.08,96.4],"AMP":[507.12,476.05,482.46,479.48],"RSG":[253.26,244.94,250.81,251.84],"MSCI":[637.41,642.47,652.29,653.53],"PRU":[122.07,109.26,111.96,112.09],"PEG":[75.28,74.28,75.5,75.42],"KMB":[109.11,101.2,102.89,101.47],"HBAN":[15.04,13.28,13.48,13.44],"MTD":[1680.49,1671.84,1686.86,1687.43],"TDY":[645.51,675.93,666.7,666.83],"PCG":[14.43,14.74,14.98,14.95]};
for(const [ticker,values] of Object.entries(crossFundCloseFacts)){
 if(!quoteFacts[ticker])quoteFacts[ticker]=values.map(v=>[v,'https://stockanalysis.com/stocks/'+ticker.toLowerCase()+'/history/']);
}
const quoteDates=['2026-11-27','2026-12-22','2026-12-28','2026-12-29'];
const wbdSource='https://www.nasdaqtrader.com/TraderNews.aspx?id=ECA2026-710';
function inactiveFilingSecurity(data,t){
 const spy=data.version==='0001193125-26-480231'&&data.date==='2026-09-30'&&data.sourceUrl===sec+'884394/000119312526480231/d149828dn30d.htm'&&data.weightBasis==='calculated-nav'&&t.securityId===null&&t.line===647&&t.name==='Warner Bros Discovery, Inc. (a)'&&t.shares===31063484&&t.value===961414830;
 const f=SEC_NPORT_FILINGS.find(f=>f.accession===data.version&&f.date===data.date&&f.sourceUrl===data.sourceUrl&&f.acceptedAt===data.acceptedAt);
 const nport=t.securityId==='CUSIP:934423104'&&f?.rows.some(r=>r.line===t.line&&r.securityId===t.securityId&&r.name===t.name&&r.value===t.value&&r.weight===t.weight&&r.category==='equity');
 return (spy||nport)&&validDay(data.priceDate)&&data.priceDate>'2026-10-05';
}
export function supplementFilingPrices(data,trends){
 if(data?.compositionScope!=='sec-filing'||data.priceMode!=='latest-common'||!Array.isArray(data.tiles))return data;
 const baseline=data.baseline,current=data.priceDate,priceSources=[...(data.priceSources||[])];
 const sourceCounts=new Map();
 const tiles=data.tiles.map(t=>{
  if(t.category!=='equity'||Number.isFinite(t.change))return t;
  if(inactiveFilingSecurity(data,t))return {...t,priceUnavailableReason:'2026-10-05 거래 종료 · 10/06 합병 완료',priceUnavailableSourceUrl:wbdSource};
  const identity=t.ticker?{ticker:t.ticker}:identities.get(t.securityId)||spyIdentity(data,t)||diaIdentity(data,t)||crossIdentity(data,t);if(!identity)return t;
  const tile={...t,...identity};
  if(!validDay(current)||!validDay(baseline)||baseline< data.date||baseline>=current)return tile;
  const sourceRows=trends?.series?.get(identity.ticker);
  // Existing price feed wins; an incomplete primary series does not silently splice.
  const primary=Array.isArray(sourceRows)&&!trends.stale?.has(identity.ticker);
  const ticker=identity.ticker;
  let a=primary?sourceRows.find(r=>r.date===baseline)?.close:prices[ticker]?.[dates.indexOf(baseline)];
  let b=primary?sourceRows.find(r=>r.date===current)?.close:prices[ticker]?.[dates.indexOf(current)];
  let url=primary?'https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json':'https://stockanalysis.com/stocks/'+ticker.toLowerCase()+'/history/';
  let baselinePriceSourceUrl=null,reportFact=false;
  if(!primary&&current==='2026-12-29'){
   const fact=quoteFacts[ticker]?.[quoteDates.indexOf(baseline)];
   if(fact){
    [a,baselinePriceSourceUrl]=fact;
    [b,url]=quoteFacts[ticker][3];reportFact=true;
   }else if(baseline==='2026-11-27'&&monthStart[ticker]){
    [a,baselinePriceSourceUrl]=monthStart[ticker];
    if(addedClose[ticker])[b,url]=addedClose[ticker];
    reportFact=true;
   }else if(issuerClose[ticker]?.values[baseline]){
    const issuer=issuerClose[ticker];a=issuer.values[baseline];b=issuer.values[current];url=issuer.source;baselinePriceSourceUrl=url;reportFact=true;
   }
  }
  if(!(a>0)||!(b>0))return tile;
  const label=primary?'1단계 Yahoo 종가':reportFact?'공개 종가 보도/IR · 기준가 및 종료가 별도 출처':'Stock Analysis · 기존 공개 종가 참고 표본';
  const group=sourceCounts.get(url)||{count:0,label};group.count++;sourceCounts.set(url,group);
  return {...tile,baselineClose:a,priceClose:b,change:(b/a-1)*100,priceSourceUrl:url,baselinePriceSourceUrl,priceGeneratedOn:primary?trends.generatedOn:null,priceEvidence:reportFact?'보고/공개 종가 비교':null};
 });
 for(const [url,{count,label}] of sourceCounts)priceSources.push({url,count,generatedOn:null,label});
 const known=tiles.filter(t=>Number.isFinite(t.change));
 return {...data,tiles,mappedCount:tiles.filter(t=>t.ticker).length,priceCount:known.length,knownWeight:known.reduce((s,t)=>s+t.weight,0),priceDirections:{up:known.filter(t=>t.change>0).length,down:known.filter(t=>t.change<0).length,flat:known.filter(t=>t.change===0).length,missing:tiles.length-known.length},priceSources,priceSourceUrl:priceSources.length===1?priceSources[0].url:null,supplemented:sourceCounts.size>0};
}
export function sectorMembers(snapshot,code,filing){
 const aliases={'기술':'XLK','경기소비재':'XLY','통신':'XLC','헬스케어':'XLV','산업재':'XLI','필수소비재':'XLP','소재':'XLB','유틸리티':'XLU','에너지':'XLE'};
 const k=aliases[code]||code;
 const base=MARKET_SECTORS.find(s=>s.ticker===k)?.stocks.map(s=>s[0])||[];
 const extras=({XLK:["GLW","ACN","APP","LITE","SNPS",'AMD','MU','INTC','AMAT','MRVL','TSM','NXPI','PLTR','CSCO','LRCX','PANW','CRWD','TXN','KLAC','SNDK','ORCL','ANET','STX','APH','IBM','QCOM','ADI','CRM','WDC','DELL','NOW','MPWR','ALAB','MCHP','CRDO','ON','TER','ASML','ARM','ENTG','MTSI','CBRS','ASX','UMC','STM','NVMI','TSEM','FTNT','ADBE','DDOG','CDNS','SHOP'],XLC:['GOOG','NFLX','VZ','DIS','T','TMUS'],XLF:["PGR","SPGI","COF","CB",'BRK.B','MA','V','GS','WFC','MS','C','AXP','SCHW','BLK','TRV'],XLV:["BMY","MDT","CVS",'ABBV','MRK','UNH','TMO','AMGN','GILD','PFE','ABT','DHR','ISRG','VRTX'],XLP:["MO","MNST",'KO','PG','PM','PEP'],XLY:["MAR","MELI",'HD','MCD','NKE','TJX','BKNG','SBUX'],XLI:["PH","LMT","CSX","CTAS",'GEV','RTX','DE','ETN','MMM','BA','HON','UBER','UNP','ADP','SPCX'],XLE:["VLO","MPC",'COP'],XLB:["NEM"],XLU:["CEG"],XLRE:['WELL'],'반도체':["SKHY",'AMD','MU','INTC','MRVL','TSM','NXPI','NVDA','AVGO','TXN','SNDK','QCOM','ADI','MPWR','ALAB','MCHP','CRDO','ON','ARM','MTSI','CBRS','ASX','UMC','STM','TSEM'],'반도체 장비':['AMAT','LRCX','KLAC','TER','ASML','ENTG','NVMI']})[k]||[];
 const more=({"XLK":["INTU","ADSK","WDAY","HPE","CRWV","ROP","MSI","KEYS","TEL","COHR","CIEN","NTAP","FLEX","JBL","HPQ"],"XLC":["CMCSA","TTWO"],"XLF":["BNY","CME","PYPL","USB","PNC","HOOD","ICE","BX","MRSH","MCO","KKR","AON","AJG","TFC","ALL","APO","MET","AFL","STT","FITB","AMP","NDAQ","MSCI","PRU","AIG","IBKR","HIG","MTB","ACGL","HBAN","NTRS","CBOE","COIN","XYZ"],"XLV":["MCK","SYK","REGN","IDXX","ALNY","DXCM","GEHC","ELV","CI","MRNA","BSX","HCA","COR","CAH","EW","A","BDX","HUM","IQV","WAT","VEEV","ILMN","BIIB","RMD","CNC","MTD","ZTS"],"XLP":["MDLZ","CCEP","KDP","CL","TGT","ADM","SYY","KMB"],"XLY":["LOW","DASH","ROST","ORLY","ABNB","PDD","HLT","GM","RCL","GRMN","F","AZO","CVNA","EBAY","CMG","YUM","DHI","CCL","EXPE"],"XLI":["TT","PWR","VRT","HWM","PCAR","FAST","HONA","RKLB","FER","ODFL","PAYX","AXON","CPRT","GD","JCI","EMR","BE","WM","CMI","UPS","NSC","ITW","NOC","FDX","URI","TDG","FIX","AME","GWW","WAB","ROK","DAL","CARR","LHX","FERG","RSG","UAL","EME","TDY"],"XLE":["PSX","BKR","FANG","WMB","EOG","SLB","KMI","TRGP","OKE","DVN","OXY","EQT"],"XLB":["FCX","ECL","APD","CRH","NUE","STLD","MLM"],"XLU":["SO","AEP","XEL","EXC","D","SRE","ETR","VST","ED","PEG","PCG","AEE"],"XLRE":["EQIX","SPG","DLR","O","PSA","VTR","CBRE","IRM","CCI"]})[k]||[];
 return filing.tiles.filter(t=>[...base,...extras,...more].includes(t.ticker)).sort((a,b)=>b.weight-a.weight);
}
export const INDEX_BREADTH={
 SPY:{date:'2026-12-29',total:499,up:205,down:290,flat:null,source:'ChartRow · S&P 500 가격확인 종목',url:'https://chartrow.com/sp500/market-breadth'},
 QQQ:{date:'2026-12-29',total:100,up:38,down:62,flat:0,source:'Opening Bell · Nasdaq-100 회사 기준',url:'https://aciliszili.com/en/piyasalar/nasdaq-100?sektor=a1&sektorYon=desc&sirala=degisim&yon=desc'}
};
