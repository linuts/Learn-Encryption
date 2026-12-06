import { LS, setLatMode } from './tabs/lattice.js';
import { $, isPhoneLayout, resetPip, store } from './ui.js';

/* ================= app shell ================= */
export const TABNAMES=['clock','dh','rsa','ecc','lattice','hash','code','summary'];
export const LEGACY_TABS=['rsa','ecc','lattice','hash','code'];   // order before the Diffie–Hellman tab existed (old saved indexes map through this)
export function tabFromStore(){const v=store.get('tab');if(typeof v==='string'&&TABNAMES.includes(v))return v;if(Number.isInteger(v)&&LEGACY_TABS[v])return LEGACY_TABS[v];return 'clock';}
export const SECTIONS={};
export function go(name){
  if(!TABNAMES.includes(name))name='clock';
  store.set('tab',name);
  TABNAMES.forEach(n=>{SECTIONS[n].classList.toggle('on',n===name);{const tb=$(`.tabs button[data-tab=${n}]`);tb.classList.toggle('on',n===name);tb.setAttribute('aria-pressed',String(n===name));if(n===name)tb.setAttribute('aria-current','page');else tb.removeAttribute('aria-current');}});
  {const bt=$(`.tabs button[data-tab=${name}]`),tb=bt&&bt.parentElement;if(tb&&tb.scrollWidth>tb.clientWidth)tb.scrollLeft=Math.max(0,bt.offsetLeft-tb.offsetLeft-(tb.clientWidth-bt.offsetWidth)/2);}
  resetPip();
  if(typeof isPhoneLayout==='function'&&isPhoneLayout())window.scrollTo(0,0);
  const r=SECTIONS[name];r._resize&&setTimeout(()=>r._resize(),0);
  if(location.hash.slice(1).split('-')[0]!==name)history.replaceState(null,'','#'+name);
}
export function applyHash(){
  const parts=location.hash.slice(1).split('-');const tab=TABNAMES.includes(parts[0])?parts[0]:(location.hash.length>1?'clock':tabFromStore());
  go(tab);
  
  // routes: #dh #dh-lab #dh-hand #dh-lesson-4 #hash-lab #code-hand #rsa-lesson-5 #rsa-play #rsa-lab #rsa-hand #ecc-lesson-3 #ecc-lab #lattice-lesson-9 #lattice-play #lattice-lab
  const view=parts[1],n=+parts[2]||1;
  if(tab==='lattice'){if(view==='play'||view==='lab'||view==='hand')setLatMode(view);else{setLatMode('lesson');if(view==='lesson')LS.lesson.go(n-1);}}
  else{const r=SECTIONS[tab];if(r._setView){const v=(view==='lesson'||view==='play'||view==='lab'||view==='hand')?view:'lesson';r._setView(v);if(v==='lesson'&&r._lesson&&parts[2])r._lesson.go(n-1);}}
}
