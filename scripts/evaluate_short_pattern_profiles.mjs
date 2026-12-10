// Explicit local files only; no download, deployment, or model promotion.
import {readFile,writeFile} from 'node:fs/promises';
import {validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
import {reviewShortProfiles} from '../src/analysis/short-pattern-profile-review.mjs';
const [history,plan,output]=process.argv.slice(2);
if(!history||!plan||!output)throw Error('usage: node scripts/evaluate_short_pattern_profiles.mjs history.json plan.json output.json');
const d=validateResearchDataset(JSON.parse(await readFile(history,'utf8')),{maxRows:12000}),p=JSON.parse(await readFile(plan,'utf8'));
if(!['NDX','SPX'].includes(p.ticker)||d.series[p.ticker]?.status!=='ok')throw Error('index history unavailable');
const r=reviewShortProfiles(d.series[p.ticker].rows,p);
await writeFile(output,JSON.stringify({...r,asOf:d.asOf,retrospective:true,notificationsEnabled:false},null,2)+'\n',{flag:'wx'});
