// Fixed, non-data navigation within the existing long-term research page.
const expandable={'#portfolioPaths':'#portfolioPaths > details','#quarterlyDiscussion':'#quarterlyDiscussion'};
function openTarget(hash){
 const selector=expandable[hash];
 if(typeof selector!=='string')return;
 const el=document.querySelector(selector);if(el)el.open=true;
}
const nav=document.getElementById('longCoreNav');
for(const link of nav.querySelectorAll('a[href^="#"]'))link.addEventListener('click',()=>openTarget(link.getAttribute('href')));
function reveal(){const hash=window.location.hash;openTarget(hash);if(Object.hasOwn(expandable,hash))document.getElementById(hash.slice(1))?.scrollIntoView({block:'start'});}
window.addEventListener('hashchange',reveal);reveal();
