import {validateMarketBenchmarkReport} from "./market-index-validation.mjs";
export async function loadPublishedMarketIndices({fetcher=fetch,origin,path="./data/market-index-benchmarks.json",today=new Date(),includeMetadata=false,acceptClose}={}){
 if(!origin)throw Error("TEST 사이트 주소가 필요합니다.");
 const base=new URL(origin);
 if(base.protocol!=="https:"||base.hostname!=="whsmac.github.io"||
    !base.pathname.startsWith("/investlab-test-pages/"))throw Error("허용되지 않은 TEST 호스트");
 const url=new URL(path,base);
 if(url.origin!==base.origin||url.pathname!=="/investlab-test-pages/data/market-index-benchmarks.json"||
    url.search||url.hash||url.username||url.password)throw Error("허용되지 않은 지수 데이터 경로");
 const response=await fetcher(url.href,{cache:"no-store",credentials:"omit",redirect:"error"});
 if(!response.ok)throw Error(response.status===404?"시장지수 자동수집 파일 미게시":"시장지수 HTTP "+response.status);
 if(!String(response.headers?.get?.("content-type")||"").toLowerCase().includes("json"))throw Error("시장지수 파일은 JSON이어야 합니다.");
 const payload=await response.json(),series=validateMarketBenchmarkReport(payload,{today});
 if(acceptClose&&(!acceptClose(payload)||!payload.observations.every(acceptClose)))throw Error('지수 보고 종가 확인 필요');
 // The original consumer still receives its Map; 1.5 can retain existing report date metadata.
 return includeMetadata?{series,generatedOn:payload.generated_on??null}:series;
}

