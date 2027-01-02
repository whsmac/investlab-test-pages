// Compare dated reports only. Do not map intraday snapshots onto another session.
import {readFileSync} from 'node:fs';
import {CNN_BENZINGA_HISTORY} from '../src/market/phase15-use-followup.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
const cutoff='2026-12-29';
const url='https://api.github.com/repos/whit3rabbit/fear-greed-data/git/blobs/3aebd0610186d9fcb79e92cf5430a8fdf64958ae';
const values=new Map();
for(const line of readFileSync(process.argv[2],'utf8').trim().split(/\r?\n/).slice(1)){
 const [day,value]=line.split(',');
 if(day>cutoff)continue;
 if(!validDay(day)||!value.trim()||!(+value>=0&&+value<=100))throw Error('CNN 관측값 확인');
 const v=Number(value);
 values.set(day,values.has(day)&&values.get(day)!==v?null:v);
}
const emit=row=>console.log(row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(','));
emit(['관측일','보도일','Benzinga 보도','보도 출처','CNN 재게시','재게시 출처','구분','정수 대조']);
for(const p of CNN_BENZINGA_HISTORY.points){
 if(p.published>cutoff||p.date>cutoff)continue;
 const v=values.get(p.date);
 emit([p.date,p.published,p.value,p.url,v??'',url,'보고·재게시 시각 미확인 · 참고 전용',
  v==null?'대조 보류':Math.round(v)===p.value?'일치':'불일치']);
}
