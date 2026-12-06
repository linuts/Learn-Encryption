import { $, h, store } from './ui.js';

/* ================= welcome overlay ================= */
export function initWelcome(){
  const about=$('#about-btn');
  const start=h('button',{type:'button',class:'btn pri'},'Start exploring');
  const card=h('div',{class:'welcome-card'},
    h('p',{class:'welcome-kicker'},'An interactive tour'),
    h('h2',{id:'welcome-title'},'From a clock to post-quantum'),
    h('p',{},'This is a visual tour of cryptography for people who learn by watching. You drag a slider and a picture changes. The words stay short on purpose.'),
    h('p',{},'It starts with clock arithmetic: add, multiply, and wrap around. That clock is the stage for the classic public-key ideas. Diffie\u2013Hellman lets two people agree on a secret while everyone listens. RSA builds a padlock by multiplying two primes. Elliptic curves repeat the same hops on a curve.'),
    h('p',{},'A big quantum computer would open those three doors. The later tabs are the ideas people are moving to instead: lattices, hash-based signatures, and code-based encryption. The last tab ties the story together.'),
    h('div',{class:'welcome-modes'},
      h('div',{},h('b',{},'Lesson'),'Short steps, a picture, and a quick check.'),
      h('div',{},h('b',{},'Playground'),'Drag the numbers and watch the picture change.'),
      h('div',{},h('b',{},'Lab'),'Run a tiny exchange, cipher, or signature on a word you type.'),
      h('div',{},h('b',{},'By hand'),'A calculator worksheet, one line at a time.')),
    h('p',{class:'welcome-toy'},'Educational toy, not real encryption. The numbers are tiny on purpose. Do not use them to protect anything.'));
  const actions=h('div',{class:'welcome-actions'},start);
  card.append(actions);
  const root=h('div',{class:'welcome',role:'dialog','aria-modal':'true','aria-labelledby':'welcome-title',hidden:''},card);
  document.body.append(root);
  const parts=()=>['header','main','footer'].map(s=>document.querySelector(s)).filter(Boolean);
  let prev=null;
  function open(){
    if(!root.hasAttribute('hidden'))return;
    prev=document.activeElement;
    root.removeAttribute('hidden');
    document.body.classList.add('welcome-open');
    parts().forEach(el=>{el.inert=true;});
    start.focus();
  }
  function close(){
    if(root.hasAttribute('hidden'))return;
    root.setAttribute('hidden','');
    document.body.classList.remove('welcome-open');
    parts().forEach(el=>{el.inert=false;});
    try{store.set('welcomeSeen',true);}catch(e){}
    const back=prev&&prev.isConnected&&!root.contains(prev)?prev:about;
    if(back&&back.focus)back.focus();
  }
  function trap(e){
    if(root.hasAttribute('hidden'))return;
    if(e.key==='Escape'){e.preventDefault();close();return;}
    if(e.key!=='Tab')return;
    const items=[...root.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(el=>!el.disabled);
    if(!items.length){e.preventDefault();return;}
    const first=items[0],last=items[items.length-1];
    const inside=root.contains(document.activeElement);
    if(e.shiftKey&&(!inside||document.activeElement===first)){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&(!inside||document.activeElement===last)){e.preventDefault();first.focus();}
  }
  start.addEventListener('click',close);
  about.addEventListener('click',open);
  root.addEventListener('click',e=>{if(e.target===root)close();});
  document.addEventListener('keydown',trap);
  if(!store.get('welcomeSeen'))open();
  return {open,close,root};
}

