import test from 'node:test';
import assert from 'node:assert/strict';
import {publicationEventDaySpan as span} from '../src/analysis/phase2-institution-publication-event-axis.mjs';
const t=s=>Date.parse(s);
test('calendar day strip clips to visible UTC interval without inventing event time',()=>{
 const a=t('2024-06-07T12:00:00Z'),b=t('2024-06-09T12:00:00Z');
 assert.deepEqual(span('2024-06-07',a,b),{startFraction:0,endFraction:.25,midFraction:.125});
 assert.deepEqual(span('2024-06-08',a,b),{startFraction:.25,endFraction:.75,midFraction:.5});
 assert.deepEqual(span('2024-06-09',a,b),{startFraction:.75,endFraction:1,midFraction:.875});
 for(const d of ['2024-06-06','2024-06-10','2024-06-31','2024-6-07','2024-06-07T00:00:00Z',''])assert.equal(span(d,a,b),null);
 assert.equal(span('2024-06-08',b,a),null);assert.equal(span('2024-06-08',NaN,b),null);
});
test('single publication instant and midnight boundary remain date-only',()=>{
 const a=t('2024-06-07T23:59:59Z'),b=t('2024-06-08T00:00:00Z');
 assert.deepEqual(span('2024-06-08',b,b),{startFraction:.5,endFraction:.5,midFraction:.5});
 assert.equal(span('2024-06-07',b,b),null);
 assert.deepEqual(span('2024-06-08',a,b),{startFraction:1,endFraction:1,midFraction:1});
});
