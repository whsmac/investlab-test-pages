import {periodLabel,periods} from '../analysis/forecast-periods.mjs';
import {candidates,horizons,basis,models,minimumCases} from '../analysis/phase25-market-forecast.mjs';

export function selection(target,host,model=document.createElement('select'),after=false,allowAll=false,options=candidates){
 const h=document.createElement('select');
 model.id='algorithm';
 const panel=document.createElement('div');
 panel.className='candidate-controls';
 if(!model.parentNode){
  const label=document.createElement('label');
  label.append('모델 ',model);panel.append(label);
 }
 const label=document.createElement('label');
 label.append(after?'이후 분석기간 ':'전망 기간 ',h);
 const note=document.createElement('span');
 panel.append(label,note);
 host.before(panel);
 if(allowAll)model.add(new Option("모두","all"));
 for(const id of options)model.add(new Option(models[id]+(candidates.includes(id)?'':' · 저장 후보'),id));
 for(const n of horizons)h.add(new Option(periodLabel(n),n));
 h.id='forecastHorizon';
 const saved=sessionStorage.getItem('phase25.candidate');
 model.value=options.includes(saved)?saved:candidates[0];
 if(allowAll&&sessionStorage.getItem('phase25.compareAll')!=='false')model.value='all';
 const days=Number(sessionStorage.getItem('phase25.horizon'));
 h.value=horizons.includes(days)?days:horizons[0];
 function choose(){
  target.model=model.value;target.horizon=Number(h.value);
  if(allowAll)sessionStorage.setItem('phase25.compareAll',String(model.value==='all'));
  if(model.value!=='all')sessionStorage.setItem('phase25.candidate',model.value);
  sessionStorage.setItem('phase25.horizon',h.value);
  note.textContent=model.value==='all'?'상위 후보 비교 · 검증 중':'후보 · 검증 중  |  '+basis[model.value]+' 최소 '+minimumCases[h.value]+'건';
  target.onSelection?.();
 }
 model.onchange=h.onchange=choose;
 target.choose=(id,days)=>{model.value=id;h.value=days;choose();};
 choose();
}

// Use visible labels on touch screens as well as in the period picker.
export function periodHeaders(matrix){
 for(const days of horizons){
  const heading=document.createElement('span');
  const count=document.createElement('small');
  heading.className='term-heading';
  heading.textContent=periods[days];
  count.textContent=days+'거래일';
  heading.append(count);
  matrix.append(heading);
 }
}
export const priorityLabel=id=>(candidates.indexOf(id)+1)+'위 · '+models[id];
