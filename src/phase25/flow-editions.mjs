import {validDay} from '../market/phase15-model.mjs';
import {PENSION_MID_REVISION,PENSION_REVISION_REFERENCE} from '../market/phase15-use-followup.mjs';

// Publication of an amount and confirmation of its model date are separate events.
export function modelDateReceipt(report,asOf){
 const date=report.modelAsOf??report.date;
 const published=report.published??report.date;
 const proof=report.modelDateSource;
 if(![date,published,proof?.published,asOf].every(validDay)||date>published||
    proof.published<date||published>asOf||proof.published>asOf||
    !proof.source||!proof.url?.startsWith('https://'))return;
 return {date,...proof};
}

export function pensionEditions(asOf){
 if(!validDay(asOf))return;
 const mid=PENSION_MID_REVISION,b=mid.alternate;
 const revised=PENSION_REVISION_REFERENCE.published<=asOf;
 const a=revised?PENSION_REVISION_REFERENCE:mid;
 const proof=revised?undefined:modelDateReceipt(mid,asOf);
 if((!revised&&!proof)||a.target!==b.target||a.url===b.url||
    ![a,b].every(p=>validDay(p.date)&&validDay(p.published)&&validDay(p.target)&&
     p.date<=p.published&&p.published<=asOf&&p.date<=p.target&&
     Number.isFinite(p.value)&&p.url?.startsWith('https://')))return;
 return {a,b,proof};
}
