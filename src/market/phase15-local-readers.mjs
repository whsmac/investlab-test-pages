import {createApCloseReader} from './phase15-ap-close-local-report.mjs';
import {createMemoryPriorReader} from './phase15-memory-prior-local-report.mjs';
import {createCtaAdditionalReader} from './phase15-cta-additional-local-report.mjs';
import {createCitiMemoryReader} from './phase15-citi-memory-local-report.mjs';
import {createGpuPoetMonthlyReader} from './phase15-gpu-poet-monthly-local-report.mjs';
import {createFactSetGrowthPriorReader} from './phase15-factset-growth-prior-local-report.mjs';
import {createFactSetQuarterlyLocalReader} from './phase15-factset-quarterly-local-report.mjs';
import {createMemorySameProductReader} from './phase15-memory-same-product-local-report.mjs';
import {createDjiaLocalReader} from './phase15-djia-local-history.mjs';
import {createGiwLocalReader} from './phase15-giw-local-history.mjs';
import {createServerDdr5Reader} from './phase15-server-ddr5-contract-local-report.mjs';
import {createGpuPublicReader} from './phase15-gpu-public-reports.mjs';
import {createHyBoundaryReader} from './phase15-hy-boundary-local-report.mjs';
// Shared real reader wiring for browser and offline readiness; no data collection.
import {createNqYahooReader} from './phase15-nq-yahoo-local-history.mjs';
import {createSoxPublicPeReader} from './phase15-sox-public-pe-reference.mjs';
import {createNqAnnualReader} from './phase15-nq-annual-local-history.mjs';
import {createMusePublicReferenceReader} from './phase15-muse-public-reference.mjs';
import {createCtaMonthlyPriorReader} from './phase15-cta-monthly-local-report.mjs';
import {createCtaPriorReader} from './phase15-cta-prior-editions-local-report.mjs';
import {createSsdPostquarterReader} from './phase15-ssd-postquarter-local-report.mjs';
import {createHbmVendorReader} from './phase15-hbm-vendor-per-gb-local-report.mjs';
import {createHbmSkuReader} from './phase15-hbm-sku-local-report.mjs';
import {createHbmRangeReader} from './phase15-hbm-range-local-report.mjs';
import {createNdxMemberLocalReader} from './phase15-ndx-member-local-history.mjs';
import {createNqSentimentReader} from './phase15-nq-sentiment-local-history.mjs';
import {createGpuOfferLocalReader} from './phase15-gpu-offer-local-history.mjs';
import {createFactSetAnnualLocalReader} from './phase15-factset-annual-local-report.mjs';
import {createFedPeLocalReader} from './phase15-fed-pe-local-history.mjs';
import {createBtcEtfHistoryReader} from './phase15-btc-etf-local-history.mjs';
import {createFredLocalReader} from './phase15-fred-local-history.mjs';
import {createNasdaqLocalReader} from './phase15-nasdaq-local-history.mjs';
import {createLocalVixReader} from './phase15-vix-local-files.mjs';

export function createPhase15LocalReaders({onChange=()=>{},now=()=>new Date(),fetcher}={}){
 const options={onChange,now,...(fetcher?{fetcher}:{})};
const localApCloseReader=createApCloseReader(options);
const localCtaAdditionalReader=createCtaAdditionalReader(options);
const localCitiMemoryReader=createCitiMemoryReader(options);
const localMemoryPriorReader=createMemoryPriorReader(options);
const localMemorySameProductReader=createMemorySameProductReader(options);
const localServerDdr5Reader=createServerDdr5Reader(options);
const localGpuPublicReader=createGpuPublicReader(options);
const localGpuPoetMonthlyReader=createGpuPoetMonthlyReader(options);
const localHyBoundaryReader=createHyBoundaryReader(options);
const localDjiaReader=createDjiaLocalReader(options);
const localGiwReaders=new Map(['nasdaq','sox'].map(id=>[id,createGiwLocalReader(id,options)]));
const localFredReaders=new Map(['dow','sox','hy_spread'].map(id=>[id,createFredLocalReader(id,options)]));
const localNqSentimentReaders=new Map(['cnn_fear_greed','nasdaq100_futures'].map(id=>[id,createNqSentimentReader(id,options)]));
const localGpuOfferReader=createGpuOfferLocalReader(options);
const localSoxPublicPeReader=createSoxPublicPeReader(options);
const localNqYahooReader=createNqYahooReader(options);
const localNqAnnualReader=createNqAnnualReader(options);
const localMusePublicReader=createMusePublicReferenceReader(options);
const localCtaPriorReader=createCtaPriorReader(options);
const localCtaMonthlyPriorReader=createCtaMonthlyPriorReader(options);
const localSsdPostquarterReader=createSsdPostquarterReader(options);
const localHbmVendorReader=createHbmVendorReader(options);
const localHbmSkuReader=createHbmSkuReader(options);
const localHbmRangeReader=createHbmRangeReader(options);
const localNdxMemberReader=createNdxMemberLocalReader(options);
const localFactSetAnnualReader=createFactSetAnnualLocalReader(options);
const localFactSetQuarterlyReader=createFactSetQuarterlyLocalReader(options);
const localFactSetGrowthPriorReader=createFactSetGrowthPriorReader(options);
const localFedPeReader=createFedPeLocalReader(options);
const localBtcEtfReader=createBtcEtfHistoryReader(options);
const localNasdaqReader=createNasdaqLocalReader(options);
const localVixReader=createLocalVixReader(options);
const batchAdapter=(reader,p='1m')=>({open:(...args)=>reader.open(...args),clear:()=>reader.clear(),status:()=>reader.view(p).status});
const giwNextAdapter=reader=>({open:f=>reader.openNext(f,{requireVerified:true}),clear:()=>reader.clearNext(),status:()=>reader.view('1m').newer?.status??'idle'});
const readers={
 ap_close:batchAdapter(localApCloseReader),
 cta_additional:batchAdapter(localCtaAdditionalReader),
 citi_memory:batchAdapter(localCitiMemoryReader),
 memory_prior:batchAdapter(localMemoryPriorReader),
 memory_same_product:batchAdapter(localMemorySameProductReader),
 spdjia:batchAdapter(localDjiaReader),
 giw_nasdaq:batchAdapter(localGiwReaders.get('nasdaq')),giw_sox:batchAdapter(localGiwReaders.get('sox')),
 giw_nasdaq_next:giwNextAdapter(localGiwReaders.get('nasdaq')),giw_sox_next:giwNextAdapter(localGiwReaders.get('sox')),
 ddr5_public:batchAdapter(localServerDdr5Reader),
 gpu_public:batchAdapter(localGpuPublicReader),gpu_poet:batchAdapter(localGpuPoetMonthlyReader),
 hy_boundary:batchAdapter(localHyBoundaryReader),
 nasdaq:batchAdapter(localNasdaqReader),vix:batchAdapter(localVixReader),cnn:batchAdapter(localNqSentimentReaders.get('cnn_fear_greed')),
 dow:batchAdapter(localFredReaders.get('dow')),sox:batchAdapter(localFredReaders.get('sox')),hy_spread:batchAdapter(localFredReaders.get('hy_spread')),
 fed_pe:batchAdapter(localFedPeReader),btc_etf:batchAdapter(localBtcEtfReader),factset:batchAdapter(localFactSetAnnualReader),factset_quarterly:batchAdapter(localFactSetQuarterlyReader),factset_growth_prior:batchAdapter(localFactSetGrowthPriorReader),gpu:batchAdapter(localGpuOfferReader),
 nq_sample:batchAdapter(localNqSentimentReaders.get('nasdaq100_futures')),ndx_member:batchAdapter(localNdxMemberReader),hbm:batchAdapter(localHbmRangeReader),hbm_sku:batchAdapter(localHbmSkuReader),hbm_vendor:batchAdapter(localHbmVendorReader),ssd_postquarter:batchAdapter(localSsdPostquarterReader),cta_prior:batchAdapter(localCtaPriorReader),cta_monthly_prior:batchAdapter(localCtaMonthlyPriorReader),
 muse:batchAdapter(localMusePublicReader,'algo_buying'),nq_annual:batchAdapter(localNqAnnualReader),nq_yahoo:batchAdapter(localNqYahooReader),sox_pe:batchAdapter(localSoxPublicPeReader)
};
 return {readers,localApCloseReader,localCtaAdditionalReader,localCitiMemoryReader,localGpuPoetMonthlyReader,localMemoryPriorReader,localMemorySameProductReader,localDjiaReader,localGiwReaders,localServerDdr5Reader,localGpuPublicReader,localHyBoundaryReader,localFredReaders,localNqSentimentReaders,localGpuOfferReader,localSoxPublicPeReader,localNqYahooReader,localNqAnnualReader,localMusePublicReader,localCtaPriorReader,localCtaMonthlyPriorReader,localSsdPostquarterReader,localHbmVendorReader,localHbmSkuReader,localHbmRangeReader,localNdxMemberReader,localFactSetAnnualReader,localFactSetQuarterlyReader,localFactSetGrowthPriorReader,localFedPeReader,localBtcEtfReader,localNasdaqReader,localVixReader};
}
