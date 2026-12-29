// B320, 1.5 commit 41e89acc. Review metadata only, never market values.
import {trackerSourceGap,trackerSourceGapLabel} from '../market/phase15-tracker-source-gap-register.mjs';

export const reviewedAt='2026-12-29T16:28:02.348Z';
export function sourceGap(id,now=Date.now()){
 if(!(Number(now)>=Date.parse(reviewedAt)))return null;
 const gap=trackerSourceGap(id);
 return gap?{...gap,label:trackerSourceGapLabel(id)}:null;
}
