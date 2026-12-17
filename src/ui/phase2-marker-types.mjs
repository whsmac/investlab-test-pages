import {EVENT_MARKER_STYLES} from '../analysis/phase2-display-range.mjs';
// Controls only for actual supported marker families. No storage or research condition changes.
export function mountMarkerTypes(root,families,hidden,onChange){
 const types=[...new Set(families)].filter(f=>f!=='mixed'&&Object.hasOwn(EVENT_MARKER_STYLES,f));if(!types.length)return;
 const d=document.createElement('fieldset');d.dataset.markerTypeControls='';d.style.cssText='min-width:0;max-width:100%;box-sizing:border-box;margin:8px 0;padding:8px';const summary=document.createElement('legend');summary.textContent='그래프 이벤트 유형 선택';d.append(summary);
 const note=document.createElement('div');note.textContent='기호만 변경 · 가격·연구목록·선택 사건 유지';d.append(note);
 const fields=document.createElement('div');fields.style.cssText='display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center';d.append(fields);
 const inputs=[];for(const family of types){const style=EVENT_MARKER_STYLES[family],label=document.createElement('label'),input=document.createElement('input');label.style.cssText='display:inline-flex;align-items:center;gap:4px;white-space:normal;min-height:44px;max-width:100%';input.type='checkbox';input.checked=!hidden.has(family);input.dataset.markerType=family;label.append(input,document.createTextNode(style.symbol+' '+style.label));fields.append(label);inputs.push(input);input.onchange=()=>{if(input.checked)hidden.delete(family);else hidden.add(family);onChange();};}
 for(const [name,checked] of [['모두 표시',true],['모두 숨기기',false]]){const button=document.createElement('button');button.type='button';button.textContent=name;button.onclick=()=>{for(const input of inputs){input.checked=checked;if(checked)hidden.delete(input.dataset.markerType);else hidden.add(input.dataset.markerType);}onChange();};fields.append(button);}
 root.append(d);return d;
}
