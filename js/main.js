import { babai, gaussReduce } from './math.js';
import { SECTIONS, TABNAMES, applyHash, go } from './router.js';
import { initClock } from './tabs/clock.js';
import { initCode } from './tabs/code.js';
import { initDH } from './tabs/dh.js';
import { initECC } from './tabs/ecc.js';
import { initHash } from './tabs/hash.js';
import {
  EX,
  LAT,
  LB,
  LH,
  LS,
  initLattice,
  setLatMode,
} from './tabs/lattice.js';
import { initRSA } from './tabs/rsa.js';
import { initSummary } from './tabs/summary.js';
import { $, h, initPip, mountRoleLegends } from './ui.js';
import { initWelcome } from './welcome.js';

export function boot(){  const nav=$('.tabs');
  [['clock','0 · Clock arithmetic'],['dh','1 · Diffie\u2013Hellman'],['rsa','2 · RSA'],['ecc','3 · Elliptic curves'],['lattice','4 · Lattices'],['hash','5 · Hash-based'],['code','6 · Code-based'],['summary','7 · Summary']].forEach(([k,l])=>nav.append(h('button',{'data-tab':k,onclick:()=>go(k)},l)));
  const main=$('main');
  TABNAMES.forEach(n=>{const s=h('section',{class:'tab',id:'tab-'+n});main.append(s);SECTIONS[n]=s;});
  initClock(SECTIONS.clock);initDH(SECTIONS.dh);initRSA(SECTIONS.rsa);initECC(SECTIONS.ecc);initLattice(SECTIONS.lattice);initHash(SECTIONS.hash);initCode(SECTIONS.code);initSummary(SECTIONS.summary);
  initPip();
  window.addEventListener('hashchange',applyHash);
  applyHash();
  const resizeAll=()=>{const on=document.querySelector('.tab.on');if(!on)return;const r=SECTIONS[on.id.slice(4)];r&&r._resize&&r._resize();};
  window.addEventListener('orientationchange',()=>setTimeout(resizeAll,250));
  window.addEventListener('resize',()=>resizeAll());
  if(window.visualViewport)visualViewport.addEventListener('resize',()=>resizeAll());
  window.LV={go,setLatMode,LS,LB,EX,LH,LAT,gaussReduce,babai,clock:SECTIONS.clock,summary:SECTIONS.summary,dh:SECTIONS.dh,rsa:SECTIONS.rsa,ecc:SECTIONS.ecc,hash:SECTIONS.hash,code:SECTIONS.code};
  initWelcome();
  mountRoleLegends();
}
boot();
