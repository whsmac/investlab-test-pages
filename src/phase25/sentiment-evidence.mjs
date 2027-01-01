// Display evidence only. B250 contains one API row, plus a reference to
// the previously committed observation. Its commit time is not a release.
import saved from './reviewed-crypto.mjs';
import {SENTIMENT_PUBLIC} from '../market/phase15-use-followup.mjs';
import {validDay} from '../market/phase15-model.mjs';

export function moodEvidence(point,asOf){
 const series=SENTIMENT_PUBLIC.fear_greed;
 if(!validDay(asOf)||!validDay(point?.date)||point.date>asOf||point.source!==saved.source)return;
 const match=series.points.find(p=>p.date===point.date);
 if(!match||match.value!==point.value||![series.url,match.sourceUrl].includes(point.url))return;
 const api=match.sourceUrl===saved.url;
 const current=point.date===saved.asOf;
 if(api&&(current?point.value!==saved.value||saved.observedAt!==point.date+'T00:00:00.000Z':
    point.date!==saved.priorCommittedThrough||point.value!==saved.priorProviderReported))return;
 const checked=api?saved.checkedOn:series.checkedOn;
 if(!validDay(checked)||checked<point.date)return;
 const basis=api?(current?'API 보고':'기존 보관값'):'공개 화면 대조';
 const timing=checked+(checked>asOf?' 기준일 이후 확인':' 확인');
 const label=basis+' · '+timing;
 const note=[point.date+' UTC 관측',point.value+'점',label,
  api?(current?'1.5 저장 커밋 '+saved.availableAt:'후속 API 응답 행과 별도'):
   'Exchanges.com '+series.crosscheckReadAt+' 조회 · API 수집 아님',
  '최초 발표 시각 미확인','모델 제외'].join(' · ');
 return {label,note,url:api?saved.url:series.crosscheck};
}
