import { hwHash, hwHashSteps } from '../hand-data.js';
import {
  climb,
  hbsKeygen,
  hbsSign,
  hbsVerify,
  lamportBits,
  lamportForge,
  lamportKeygen,
  lamportSign,
  log10Tries,
  msgDigest,
  preimageSearch,
  toyHash,
  toyHex,
  wotsDigits,
  wotsKeygen,
  wotsParams,
  wotsReuseForge,
} from '../math.js';
import { go } from '../router.js';
import { C_VIO } from './lattice.js';
import {
  HandSheet,
  Lesson,
  Plot,
  arrow,
  div,
  doorCard,
  dot,
  h,
  labAnim,
  labSlowUI,
  mkBtn,
  mkChk,
  mkSeg,
  mkSlider,
  mkTable,
  mkTextInput,
  poly,
  recapCard,
  regSlider,
  sci,
  showOnly,
  syncSliders,
  text,
} from '../ui.js';

/* ================= TAB 4: Hash-based signatures (toy SPHINCS+ / SLH-DSA style) ================= */
export const HASH_WS=[2,4,8,16];
export function initHash(root){
  const S={bits:16,wi:1,h:3,msg:'hello',hin:'cat',hprev:null,d:1,anim:-1,timer:null,leaf:2,view:'lesson',
    fg:{on:false,d2:null},lam:{msgs:['yes'],forge:null},climb:-1,
    search:{target:null,tries:0,running:false,found:null},tree:{verify:-1},tamper:{msg:false,sig:false},
    lab:{mode:'idle',idx:-1,timer:null,next:null,counter:0,reuse:false,hist:[],sig:null,ver:null,att:null}};
  const W=()=>HASH_WS[S.wi];
  let _K=null,_Kkey='';
  const KEY=()=>{const k=[W(),S.h,S.bits].join('/');if(k!==_Kkey){_Kkey=k;_K=hbsKeygen('alex',W(),S.h,S.bits);}return _K;};
  const PUB=()=>{const K=KEY();return {root:K.root,w:K.w,h:K.h,bits:K.bits};};
  const demo=()=>wotsKeygen('demo',W(),S.bits,1).chains[0];
  const hx=v=>toyHex(v,S.bits);
  const eq=s=>`<div class="eq">${s}</div>`;

  const stage=h('div',{class:'stage'});
  const cvA=h('div',{class:'cv'}),cvB=h('div',{class:'cv'}),cvH=h('div',{class:'cv'});cvB.style.display='none';cvH.style.display='none';
  stage.append(cvA,cvB,cvH);
  const panel=h('aside',{class:'panel'});root.append(stage,panel);
  const viewSeg=mkSeg(panel,[['lesson','Lesson'],['play','Playground'],['lab','Lab'],['hand','By hand']],'lesson',v=>setView(v));
  const boxL=div(''),boxP=div(''),boxB=div(''),boxH=div('');panel.append(boxL,boxP,boxB,boxH);

  /* ---------- shared controls ---------- */
  const paramsChanged=()=>{S.fg={on:false,d2:null};S.lam.forge=null;S.d=Math.min(S.d,W()-1);S.leaf=Math.min(S.leaf,(1<<S.h)-1);stopSearch(true);lab.reset();lesson.refresh();redrawAll();};
  const bitsBox=div(''),wBox=div(''),hBox=div(''),leafBox=div(''),dBox=div('');
  regSlider(mkSlider(bitsBox,{label:'hash output bits',min:8,max:32,step:4,value:S.bits,fmt:v=>v+' bits',oninput:v=>{S.bits=v;paramsChanged();}}),()=>S.bits);
  regSlider(mkSlider(wBox,{label:'chain length w',min:0,max:3,value:S.wi,fmt:i=>HASH_WS[i]+' links',oninput:i=>{S.wi=i;paramsChanged();}}),()=>S.wi);
  regSlider(mkSlider(hBox,{label:'tree height',min:1,max:4,value:S.h,fmt:v=>v+' ('+(1<<v)+' keys)',oninput:v=>{S.h=v;paramsChanged();}}),()=>S.h);
  const sLeaf=regSlider(mkSlider(leafBox,{label:'one-time key used',min:0,max:7,value:S.leaf,fmt:v=>'#'+v,oninput:v=>{S.leaf=v;S.tree.verify=-1;lesson.refresh();redrawAll();}}),()=>S.leaf);
  const sD=regSlider(mkSlider(dBox,{label:'digit to sign',min:0,max:3,value:S.d,fmt:v=>v,oninput:v=>{S.d=v;S.fg={on:false,d2:null};S.climb=-1;lesson.refresh();redrawAll();}}),()=>S.d);
  const fitSliders=()=>{sD.setRange(0,W()-1);sLeaf.setRange(0,(1<<S.h)-1);syncSliders();};
  const msgBox=div('');const msgIn=mkTextInput(msgBox,S.msg,v=>{S.msg=v||'';S.tree.verify=-1;lab.reset();lesson.refresh();redrawAll();});
  function redrawAll(){A.redraw();B.redraw();board.redraw();}
  function animate(n,ms,done){clearInterval(S.timer);S.anim=0;redrawAll();S.timer=setInterval(()=>{S.anim++;if(S.anim>=n){clearInterval(S.timer);S.timer=null;done&&done();}lesson.refresh();redrawAll();},ms||380);}

  /* ---------- drawing helpers ---------- */
  const COL={sec:'#f87171',pub:'#4ade80',sig:'#fbbf24',ver:'#6ea8fe',dim:'#2a3652',box:'#131b2d',txt:'#e7ecf6',mut:'#9aa7c2',forge:'#fb923c'};
  function bitStrip(ctx,x,y,bits,v,cell,diff){for(let i=0;i<bits;i++){const b=(v>>>(bits-1-i))&1,ch=diff!=null&&(((diff>>>(bits-1-i))&1)!==b);
    ctx.fillStyle=b?'#6ea8fe':'#17213a';ctx.fillRect(x+i*cell,y,cell-2,cell-2);if(ch){ctx.strokeStyle='#fbbf24';ctx.lineWidth=2;ctx.strokeRect(x+i*cell-1,y-1,cell,cell);}}}
  function ladder(p,ctx,cx,top,bot,ch,o){ // ch = chain values (index 0 = secret), o: {sig, climb (index reached by checker), forge, hideBelow}
    const w=ch.length,gap=Math.max(4,Math.min(16,(bot-top)/w*0.3)),bh=Math.max(14,Math.min(44,(bot-top-gap*(w-1))/w)),bw=Math.min(170,Math.max(84,p.w*0.3));
    const tot=w*bh+(w-1)*gap,bot2=bot-Math.max(0,(bot-top-tot)/2),yOf=j=>bot2-(j+1)*bh-j*gap;
    for(let j=0;j<w;j++){const y=yOf(j);let col=COL.dim,fill=COL.box,txt=hx(ch[j]),tc=COL.txt;
      if(j===0){col=COL.sec;}if(j===w-1){col=COL.pub;}
      if(o.hideBelow!=null&&j<o.hideBelow){txt='hidden';tc='#4a5878';fill='#0f1524';}
      if(o.climb!=null&&j>(o.sig==null?-1:o.sig)&&j<=o.climb){col=COL.ver;fill='#16233f';}
      if(o.sig===j){col=COL.sig;fill='#2b2410';}
      if(o.forge!=null&&j===o.forge){col=COL.forge;fill='#2d1426';}
      poly(ctx,[[cx-bw/2,y],[cx+bw/2,y],[cx+bw/2,y+bh],[cx-bw/2,y+bh]],fill,col,o.sig===j||o.forge===j?3:1.8);
      text(ctx,txt,cx,y+bh/2,tc,Math.min(18,bh*0.55),'center','700 16px ui-monospace,Menlo,monospace');
      if(j<w-1){const y2=yOf(j+1)+bh;ctx.strokeStyle='#5d6b8c';arrow(ctx,cx,y-1,cx,y2+2,(o.climb!=null&&j>=(o.sig??-1)&&j<o.climb)?COL.ver:'#5d6b8c',2,7);}
      const lab=j===0?'link 0: secret':j===w-1?`link ${j}: public key`:`link ${j}`;
      text(ctx,lab,cx+bw/2+10,y+bh/2,j===0?COL.sec:j===w-1?COL.pub:COL.mut,12,'left');
      if(o.sig===j)text(ctx,'signature',cx-bw/2-10,y+bh/2,COL.sig,13,'right','700 13px system-ui');
      if(o.forge===j)text(ctx,'forged!',cx-bw/2-10,y+bh/2,COL.forge,13,'right','700 13px system-ui');
    }
    return {yOf,bh,bw};
  }
  function chainsGrid(p,ctx,x0,y0,W0,H0,D,o){ // all chains of a one-time key. D = wotsDigits result. o: {chains, reveal (count of chains signed), climbed (count verified), tops, sigLinks}
    const w=W(),len=D.all.length,len1=D.msgDigits.length,cw=Math.min(54,W0/len),chh=Math.min(30,(H0-34)/w),ox=x0+(W0-cw*len)/2,yb=y0+H0-Math.max(0,(H0-w*chh-34)/2);
    for(let i=0;i<len;i++){const d=D.all[i],x=ox+i*cw,isCs=i>=len1;
      for(let j=0;j<w;j++){const y=yb-34-(j+1)*chh;let fill='#121a2b',st=isCs?'#3b2f55':'#24304b';
        if(j<d){fill='#0e1422';}
        if(o.reveal!=null&&i<o.reveal&&j===d){fill='#6b5212';st=COL.sig;}
        if(o.climbed!=null&&i<o.climbed&&j>d){fill='#1d3563';st=COL.ver;}
        if(j===w-1&&(o.climbed==null||i>=o.climbed)){st=COL.pub;}
        if(j===0&&(o.reveal==null||i>=o.reveal||d>0)){st=j<d?'#5a2a2a':st;}
        ctx.fillStyle=fill;ctx.fillRect(x+2,y+1,cw-4,chh-2);ctx.strokeStyle=st;ctx.lineWidth=1.4;ctx.strokeRect(x+2.5,y+1.5,cw-5,chh-3);
        if(cw>=40&&chh>=18&&o.chains&&((o.reveal!=null&&i<o.reveal&&j===d)||(o.climbed!=null&&i<o.climbed&&j===w-1)))text(ctx,hx(o.chains[i][j]),x+cw/2,y+chh/2,COL.txt,10,'center','10px ui-monospace,monospace');}
      text(ctx,String(d),x+cw/2,yb-22,isCs?C_VIO:COL.sig,13,'center','700 13px ui-monospace,monospace');}
    text(ctx,'message digits',ox,yb-6,COL.sig,11,'left');if(len>len1)text(ctx,'checksum',ox+len1*cw,yb-6,C_VIO,11,'left');
  }
  function drawTree(p,ctx,K,x0,y0,W0,H0,o){ // o: {idx, path:true, verify (levels done), hl, vals:true}
    const L=K.levels,hh=L.length-1,r=Math.max(9,Math.min(22,W0/L[0].length*0.36,(H0-60)/Math.max(1,hh)/2.6)),lev=k=>y0+H0-r-20-(k*(H0-2*r-48)/Math.max(1,hh));
    const pos=(k,i)=>[x0+(i+0.5)*W0/L[k].length,lev(k)];
    const anc=new Set(),sib=new Set();if(o.idx!=null){let i=o.idx;for(let k=0;k<hh;k++){anc.add(k+':'+i);sib.add(k+':'+(i^1));i>>=1;}anc.add(hh+':0');}
    for(let k=0;k<hh;k++)L[k].forEach((v,i)=>{const a=pos(k,i),b=pos(k+1,i>>1);ctx.strokeStyle=anc.has(k+':'+i)&&o.path?'rgba(74,222,128,.8)':'#2a3652';ctx.lineWidth=anc.has(k+':'+i)&&o.path?3:1.5;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();});
    for(let k=0;k<=hh;k++)L[k].forEach((v,i)=>{const [x,y]=pos(k,i),id=k+':'+i;let col='#3a4764',fill='#131b2d';
      if(o.path&&anc.has(id)){col=COL.pub;}if(o.path&&sib.has(id)){col=COL.sig;fill='#2b2410';}
      if(o.verify!=null&&anc.has(id)&&k<=o.verify){fill='#16331f';}
      if(k===hh){col=o.bad?COL.sec:COL.pub;}
      dot(ctx,x,y,r,fill,col);ctx.lineWidth=2;
      if(o.vals!==false&&r>=13)text(ctx,hx(v).slice(0,4),x,y,COL.txt,Math.min(11,r*0.62),'center','10px ui-monospace,monospace');
      if(k===0)text(ctx,'key '+i,x,y+r+11,o.idx===i?COL.pub:COL.mut,10.5,'center');});
    const [rx,ry]=pos(hh,0);text(ctx,'root = public key',rx,ry-r-10,COL.pub,12.5,'center','700 12.5px system-ui');
  }
  const title=(ctx,s,sub)=>{text(ctx,s,18,22,COL.txt,15,'left','600 15px system-ui');if(sub)text(ctx,sub,18,42,COL.mut,12.5,'left');};

  /* ---------- preimage search (lesson 2, playground) ---------- */
  function stopSearch(clear){S.search.running=false;if(clear)S.search={target:null,tries:0,running:false,found:null};}
  function startSearch(){const s=S.search;if(s.found!=null||s.target==null){s.target=toyHash(S.hin,S.bits);s.tries=0;s.found=null;}s.running=true;loopSearch();}
  function loopSearch(){const s=S.search;if(!s.running)return;const r=preimageSearch(s.target,S.bits,4000,s.tries);s.tries=r.tries;if(r.found){s.found=r.found;s.running=false;}
    if(s.tries>3e6&&!s.found){s.running=false;}lesson.refresh();A.redraw();if(s.running)requestAnimationFrame(loopSearch);}

  /* ---------- lesson ---------- */
  const steps=[
  {title:'A fingerprint machine',
   why:'Every hash-based signature is built from one tool: a fingerprint machine for data, called a hash function.',
   text:()=>{const v=toyHash(S.hin,S.bits);return `<p class="callback">Remember the <a href="#dh-lesson-8">Diffie\u2013Hellman tab</a>? An exchange agrees on a secret but cannot prove <b>who</b> is on the other end. <b>Signatures</b> answer that question, and this tab builds them from hashes.</p><p>Imagine a machine that turns <b>any text</b> into a short <b>fingerprint</b>: a fixed number of bits (0s and 1s).</p>
   <ul><li>Same text in \u2192 same fingerprint out, every time.</li><li>Change one letter \u2192 about half the bits flip.</li><li>Going backwards (fingerprint \u2192 text) is practically impossible.</li></ul>
   ${eq(`fingerprint("${S.hin.replace(/</g,'&lt;')}") = <span class="g">${hx(v)}</span>  (${S.bits} bits)`)}`;},
   tryIt:'change one letter of the text. Yellow boxes show the bits that flipped.',
   ctl(el){const t=mkTextInput(el,S.hin,v=>{S.hprev=toyHash(S.hin,S.bits);S.hin=v||'';lesson.refresh();A.redraw();});t.inp.setAttribute('aria-label','text to fingerprint');el.append(bitsBox);},
   enter(){only([cvA]);},
   more:'Our toy machine is the real SHA-256, cut down to the first few bits so you can see them. Real systems keep all 256 bits. Cutting it down makes it weak on purpose, so you can watch attacks succeed.',
   draw(p,ctx){const v=toyHash(S.hin,S.bits),cx=p.w/2,cell=Math.max(6,Math.min(22,(p.w-40)/S.bits));
     title(ctx,'Toy hash = SHA-256 cut down to '+S.bits+' bits');
     const bx=Math.min(220,p.w*0.6);poly(ctx,[[cx-bx/2,p.hh*0.18],[cx+bx/2,p.hh*0.18],[cx+bx/2,p.hh*0.18+46],[cx-bx/2,p.hh*0.18+46]],COL.box,'#5d6b8c',2);
     text(ctx,'"'+S.hin.slice(0,16)+'"',cx,p.hh*0.18+23,COL.txt,18,'center','600 18px ui-monospace,monospace');
     arrow(ctx,cx,p.hh*0.18+52,cx,p.hh*0.36,'#5d6b8c',3,10);
     poly(ctx,[[cx-90,p.hh*0.37],[cx+90,p.hh*0.37],[cx+70,p.hh*0.49],[cx-70,p.hh*0.49]],'#1b2439',C_VIO,2.5);text(ctx,'hash machine',cx,p.hh*0.43,C_VIO,14,'center','700 14px system-ui');
     arrow(ctx,cx,p.hh*0.5,cx,p.hh*0.6,'#5d6b8c',3,10);
     bitStrip(ctx,cx-cell*S.bits/2,p.hh*0.63,S.bits,v,cell,S.hprev);
     text(ctx,'fingerprint: '+hx(v),cx,p.hh*0.63+cell+22,COL.pub,18,'center','700 18px ui-monospace,monospace');
     if(S.hprev!=null){let c=0;for(let i=0;i<S.bits;i++)if(((v^S.hprev)>>>i)&1)c++;text(ctx,`${c} of ${S.bits} bits changed since the last text`,cx,p.hh*0.63+cell+48,COL.sig,13,'center');}}},
  {title:'Easy forward, impossible backward',
   quiz:{q:'A real fingerprint has 256 bits. Roughly how many guesses would undoing it take?',opts:['About 256','About a million','About 10\u2077\u2077, far beyond every computer on Earth'],ans:2,good:'Right. Every extra bit doubles the work. 256 bits means 2\u00B2\u2075\u2076 \u2248 10\u2077\u2077 guesses.',hint:'Each extra bit doubles the number of guesses.'},
   text:()=>{const s=S.search;return `<p>Can someone find <b>a</b> text that gives a fingerprint you choose? The only way is to <b>guess</b> texts until one matches.</p>
   <p>With ${S.bits} bits there are 2<sup>${S.bits}</sup> = ${sci(log10Tries(S.bits))} possible fingerprints. So a guesser needs about that many tries.</p>
   ${s.found?`<p class="ok">Found a match after ${s.tries.toLocaleString('en-US')} guesses: "${s.found}".</p>`:s.tries?`<p>Guesses so far: ${s.tries.toLocaleString('en-US')}${s.running?' \u2026':' (stopped)'}</p>`:''}
   <p>Real fingerprints have <b>256 bits</b>: about ${sci(log10Tries(256))} guesses. That is the <b>one-way door</b> of this tab.</p>`;},
   tryIt:'press “Search backwards” at 8 bits, then at 16 and 24 bits. Feel the doubling.',
   ctl(el){const r=div('');el.append(r);mkBtn(r,'\u25B6 Search backwards',()=>{stopSearch(true);startSearch();},'pri');mkBtn(r,'\u23F8 Stop',()=>{stopSearch();lesson.refresh();});el.append(bitsBox);},
   enter(){only([cvA]);},leave(){stopSearch();},
   draw(p,ctx){const s=S.search,t=toyHash(S.hin,S.bits),L=60,R=20,y0=80,y1=p.hh-70,mx=40;
     title(ctx,'Guessing a text for the fingerprint '+hx(t),'The bar counts guesses. The ticks show how many a real attacker would need.');
     const px=v=>L+(v/mx)*(p.w-L-R);ctx.strokeStyle='#2a3652';ctx.lineWidth=1;
     [8,16,24,32,64,128].forEach((b,k)=>{const lv=log10Tries(b);if(lv>mx)return;const x=px(lv);ctx.beginPath();ctx.moveTo(x,y0);ctx.lineTo(x,y1+(k%2?20:4));ctx.stroke();text(ctx,b+' bits',x,y1+(k%2?30:14),b===S.bits?COL.sig:COL.mut,11.5,'center');});
     text(ctx,'256 bits \u2192 10\u2077\u2077 (far off the scale)',p.w-R,y1+52,COL.mut,11.5,'right');
     const lt=s.tries?Math.log10(s.tries):0;ctx.fillStyle=s.found?'#2f9e5f':'#3b6fd0';ctx.fillRect(L,p.hh*0.42,Math.max(2,px(lt)-L),34);
     text(ctx,`${(s.tries||0).toLocaleString('en-US')} guesses`,L+6,p.hh*0.42-14,COL.txt,14,'left','600 14px system-ui');
     text(ctx,'scale counts zeros: 10\u00B9, 10\u00B2, \u2026',L,y0-10,COL.mut,11.5,'left');
     if(s.found)text(ctx,'match: "'+s.found+'"',L,p.hh*0.42+60,COL.pub,15,'left','700 15px ui-monospace,monospace');}},
  {title:'A chain of fingerprints',
   why:'The chain is a ladder you can only climb up. That one-way ladder is the whole signature.',
   text:()=>{const c=demo();return `<p>Start with a random <b>secret</b> number at the bottom. Put it in the machine. Put the result in again. And again.</p>
   <p>You get a <b>chain</b> (a ladder) of ${W()} links. The <b>top link</b> becomes your <b>public key</b>. Publish it.</p>
   ${eq(`secret ${hx(c[0])} \u2192 \u2026 \u2192 public key <span class="g">${hx(c[W()-1])}</span>`)}
   <p>Anyone can climb up from any link. Nobody can climb down.</p>`;},
   tryIt:'press “Climb” and watch the machine run up the ladder. Change the chain length.',
   ctl(el){const r=div('');el.append(r);mkBtn(r,'\u25B6 Climb the chain',()=>animate(W(),360),'pri');el.append(wBox,bitsBox);},
   enter(){only([cvA]);S.anim=-1;},
   draw(p,ctx){const c=demo();title(ctx,'One hash chain');ladder(p,ctx,p.w*0.42,60,p.hh-24,c,{climb:S.anim<0?null:Math.min(W()-1,S.anim),sig:null});}},
  {title:'To sign: show a middle link',
   why:'A middle link proves you know what is below it, yet it never shows the secret at the bottom.',
   text:()=>{const c=demo();return `<p>To sign a small number (a <b>digit</b> from 0 to ${W()-1}), you reveal <b>link ${S.d}</b> of your chain. That link is the <b>signature</b>.</p>
   ${eq(`digit ${S.d} \u2192 signature = link ${S.d} = <span class="w">${hx(c[S.d])}</span>`)}
   <p>The links below it stay hidden. The secret is never sent.</p>`;},
   tryIt:'move “digit to sign”. The yellow link moves up and down the ladder.',
   ctl(el){fitSliders();el.append(dBox,wBox);},
   enter(){only([cvA]);},
   draw(p,ctx){const c=demo();title(ctx,'Signing digit '+S.d,'grey boxes stay hidden');ladder(p,ctx,p.w*0.45,60,p.hh-24,c,{sig:S.d,hideBelow:S.d});}},
  {title:'To check: climb the rest of the way',
   quiz:{q:'Does the checker ever see the secret at the bottom?',opts:['Yes, it is part of the signature','No. They only climb up from the signature and compare with the public key'],ans:1,good:'Right. Reaching the public key exactly is the proof.',hint:'Look at which boxes stay grey.'},
   text:()=>{const c=demo(),n=W()-1-S.d;return `<p>The checker knows the digit <b>${S.d}</b>, the signature, and your <b>public key</b>. They put the signature in the machine <b>${n}</b> more time${n===1?'':'s'}.</p>
   <p>If they land exactly on the public key, the signature is genuine. ${S.climb>=W()-1?`<span class="ok">Reached ${hx(c[W()-1])} = public key \u2714</span>`:''}</p>`;},
   tryIt:'press “Check it”. Then change the digit and check again.',
   ctl(el){fitSliders();const r=div('');el.append(r);mkBtn(r,'\u2714 Check it',()=>{S.climb=S.d;clearInterval(S.timer);S.timer=setInterval(()=>{S.climb++;if(S.climb>=W()-1){clearInterval(S.timer);S.timer=null;}lesson.refresh();A.redraw();},380);A.redraw();},'pri');el.append(dBox);},
   enter(){only([cvA]);S.climb=-1;},
   draw(p,ctx){const c=demo();title(ctx,'Checking a signature for digit '+S.d);ladder(p,ctx,p.w*0.45,60,p.hh-24,c,{sig:S.d,hideBelow:S.d,climb:S.climb<0?null:S.climb});}},
  {title:'The danger: anyone can climb higher',
   why:'This is why one-time keys need a checksum, and why each key must be used only once.',
   text:()=>{const c=demo(),d2=Math.min(W()-1,S.d+2);return `<p>Climbing up is easy for <b>everybody</b>. An attacker who saw your signature for digit ${S.d} can hash it again and get link ${d2}.</p>
   ${S.fg.on?`<p class="no">That is a valid signature for digit ${d2}, made without the secret: a <b>forgery</b>.</p>`:'<p>Press the button to play the attacker.</p>'}
   <p><b>The fix:</b> also sign a <b>checksum</b> on a second chain that counts the other way. If the attacker pushes the message digit up, the checksum digit must go <b>down</b>, and nobody can climb down.</p>`;},
   tryIt:'press “Attacker climbs”, then look at the checksum ladder on the right.',
   ctl(el){fitSliders();const r=div('');el.append(r);mkBtn(r,'\uD83D\uDD75 Attacker climbs 2 links',()=>{S.fg.on=true;lesson.refresh();A.redraw();},'pri');el.append(dBox);},
   enter(){only([cvA]);S.fg={on:false};},
   more:()=>`The checksum digit is (w \u2212 1) \u2212 digit = ${W()-1} \u2212 ${S.d} = ${W()-1-S.d}. Raise the message digit and the checksum digit falls. Real schemes (WOTS+) sign many digits plus a checksum written in base w, exactly as the next step shows.`,
   draw(p,ctx){const c=demo(),c2=wotsKeygen('demo-cs',W(),S.bits,1).chains[0],d2=Math.min(W()-1,S.d+2),cs=W()-1-S.d;
     title(ctx,'Message chain and checksum chain');
     ladder(p,ctx,p.w*0.27,70,p.hh-24,c,{sig:S.d,hideBelow:S.d,forge:S.fg.on&&d2>S.d?d2:null});
     ladder(p,ctx,p.w*0.73,70,p.hh-24,c2,{sig:cs,hideBelow:cs});
     text(ctx,'message digit '+S.d,p.w*0.27,56,COL.sig,13,'center','700 13px system-ui');text(ctx,'checksum digit '+cs,p.w*0.73,56,C_VIO,13,'center','700 13px system-ui');
     if(S.fg.on&&d2>S.d)text(ctx,`forging digit ${d2} would need checksum ${W()-1-d2}: below ${cs}, impossible`,p.w/2,p.hh-8,COL.forge,12.5,'center');}},
  {title:'Signing a real message: many chains',
   text:()=>{const D=wotsDigits(S.msg,W(),Math.min(S.bits,16));return `<p>A message is longer than one digit. So:</p>
   <ol><li>Fingerprint the message.</li><li>Cut the fingerprint into digits from 0 to ${W()-1}.</li><li>Add the <b>checksum</b> digits.</li><li>Use <b>one chain per digit</b> and reveal the matching link of each.</li></ol>
   ${eq(`fingerprint = ${toyHex(D.digest,Math.min(S.bits,16))}<br>digits: ${D.msgDigits.join(' ')} <span style="color:var(--violet)">| checksum ${D.csDigits.join(' ')}</span>`)}
   <p>That bundle of chains is one <b>one-time key</b>. Its public key is the fingerprint of all the chain tops.</p>`;},
   tryIt:'type a different message. Every yellow link moves. Change the chain length too.',
   ctl(el){el.append(msgBox,wBox,bitsBox);},
   enter(){only([cvA]);},
   more:()=>{const P=wotsParams(W(),Math.min(S.bits,16));return `With w = ${W()} and a ${P.dbits}-bit fingerprint you need ${P.len1} message chains + ${P.len2} checksum chains = ${P.len}. Longer chains mean fewer chains (smaller signatures) but more hashing. Real WOTS+ uses w = 16 and 67 chains of 256-bit values.`;},
   draw(p,ctx){const K=KEY(),D=wotsDigits(S.msg,W(),K.dbits);title(ctx,'One one-time key: '+D.all.length+' chains','yellow = revealed link (the signature) · green = chain top');
     chainsGrid(p,ctx,14,56,p.w-28,p.hh-64,D,{chains:K.keys[0].chains,reveal:D.all.length});}},
  {title:'The simplest one: Lamport\u2019s signature',
   text:()=>`<p>An even simpler one-time signature (1979). For each bit of the message fingerprint you make <b>two secrets</b>: one for 0, one for 1. You publish the fingerprints of all of them.</p>
   <p>To sign, reveal <b>one secret per bit</b>: the one matching the bit. The checker hashes each and compares.</p>
   ${eq(`message "${S.lam.msgs[0]}" \u2192 bits ${lamportBits(S.lam.msgs[0],8).join('')}`)}`,
   tryIt:'look at the grid: each column is one bit. The yellow box is the revealed secret.',
   enter(){only([cvA]);S.lam={msgs:[S.lam.msgs[0]],forge:null};},
   more:'Lamport signatures are huge (two secrets per bit), which is why chains (Winternitz) were invented: one chain covers several bits at once.',
   draw(p,ctx){drawLamport(p,ctx);}},
  {title:'Never sign twice with one key',
   quiz:{q:'You signed two different messages with the same one-time key. What can an attacker do?',opts:['Nothing, both signatures are fine','Mix the revealed secrets to sign a third message','Recover your Merkle root'],ans:1,good:'Right. Each extra signature reveals more secrets, and they can be mixed.',hint:'Look at the columns where both secrets are now yellow.'},
   text:()=>{const f=S.lam.forge;return `<p>Each signature reveals half of the secrets. A <b>second</b> message reveals the other half wherever the bits differ.</p>
   <p>Now an attacker can <b>mix and match</b>: for every column where both secrets are known, they can pick either bit.</p>
   ${S.lam.msgs.length>1?`<p>Signed: "${S.lam.msgs.join('" and "')}".</p>`:''}
   ${f?(f.msg?`<p class="no">Forged a valid signature for "${f.msg}" (found after ${f.tries} tries), without any new secret.</p>`:'<p>No forgeable message found yet. Sign another one.</p>'):''}`;},
   tryIt:'press “Sign a second message”, then “Attacker forges”.',
   ctl(el){const r=div('');el.append(r);mkBtn(r,'\u270D Sign a second message',()=>{if(S.lam.msgs.length<2)S.lam.msgs.push('no');else if(S.lam.msgs.length<3)S.lam.msgs.push('maybe');S.lam.forge=null;lesson.refresh();A.redraw();},'pri');
     mkBtn(r,'\uD83D\uDD75 Attacker forges',()=>{const K=lamportKeygen('alex',8,S.bits);S.lam.forge=lamportForge(K,S.lam.msgs.map(m=>({msg:m,sig:lamportSign(K,m)})),5000);lesson.refresh();A.redraw();});},
   enter(){only([cvA]);S.lam={msgs:['yes'],forge:null};},
   after:`<div class="card warn"><b class="t">The same holds for chains</b>Two signatures with one chain key reveal the lower link of each chain, so an attacker can climb from there. That is why every one-time key is used once, and why a real scheme needs many of them.</div>`,
   draw(p,ctx){drawLamport(p,ctx);}},
  {title:'Many keys, one public key: a Merkle tree',
   why:'You cannot publish thousands of one-time public keys. A tree squeezes them all into one short root.',
   text:()=>`<p>Make <b>${1<<S.h}</b> one-time keys. Their public keys are the <b>leaves</b> at the bottom.</p>
   <p>Fingerprint each pair together, then each pair of those, up to a single value at the top: the <b>root</b>. The root is your one public key.</p>
   ${eq(`${1<<S.h} keys \u2192 root <span class="g">${hx(KEY().root)}</span>`)}`,
   tryIt:'change the tree height. Every extra level doubles the number of one-time keys.',
   ctl(el){el.append(hBox,bitsBox);},
   enter(){only([cvA]);},
   draw(p,ctx){title(ctx,'A Merkle tree of one-time keys');drawTree(p,ctx,KEY(),14,56,p.w-28,p.hh-62,{});}},
  {title:'The authentication path',
   text:()=>`<p>To prove that key <b>#${S.leaf}</b> belongs to your root, send its <b>neighbours</b> on the way up (the yellow nodes): one per level, ${S.h} in total.</p>
   <p>The checker fingerprints upwards (green) and must land on the published root.${S.tree.verify>=S.h?' <span class="ok">Landed on the root \u2714</span>':''}</p>`,
   tryIt:'pick a key, then press “Climb to the root”.',
   ctl(el){fitSliders();const r=div('');el.append(r);mkBtn(r,'\u25B6 Climb to the root',()=>{S.tree.verify=0;clearInterval(S.timer);S.timer=setInterval(()=>{S.tree.verify++;if(S.tree.verify>=S.h){clearInterval(S.timer);S.timer=null;}lesson.refresh();A.redraw();},450);A.redraw();},'pri');el.append(leafBox,hBox);},
   enter(){only([cvA]);S.tree.verify=-1;},
   more:()=>`The path holds ${S.h} values. A tree with a million keys needs only 20. SPHINCS+ stacks several such trees on top of each other (a hypertree).`,
   draw(p,ctx){title(ctx,'Authentication path for key #'+S.leaf,'yellow = sent along · green = recomputed');drawTree(p,ctx,KEY(),14,56,p.w-28,p.hh-62,{idx:S.leaf,path:true,verify:S.tree.verify<0?null:S.tree.verify});}},
  {title:'Putting it together',
   text:()=>{const K=KEY(),Sg=hbsSign(K,S.msg,S.leaf),msgV=S.tamper.msg?tamperStr(S.msg):S.msg,sgV=S.tamper.sig?tamperSig(Sg):Sg,v=hbsVerify(PUB(),msgV,sgV);
     return `<p>A full signature is three things: <b>which key</b> (#${S.leaf}), the <b>chain links</b> of that one-time key, and its <b>authentication path</b>.</p>
     <p>The checker recomputes the chain tops, the leaf, then the path up to the root.</p>
     ${eq(`message "${msgV.replace(/</g,'&lt;')}"<br>recomputed root ${hx(v.root)} vs public ${hx(K.root)}<br>${v.ok?'<span class="g">valid \u2714</span>':'<span class="r">INVALID \u2718</span>'}`)}
     <p>Tick a box to tamper. Any change breaks the match.</p>`;},
   tryIt:'tick “change the message” or “change the signature”.',
   ctl(el){mkChk(el,'Change one letter of the message',S.tamper.msg,v=>{S.tamper.msg=v;lesson.refresh();redrawAll();});mkChk(el,'Change one link of the signature',S.tamper.sig,v=>{S.tamper.sig=v;lesson.refresh();redrawAll();});el.append(msgBox);},
   enter(){only([cvA,cvB]);},leave(){S.tamper={msg:false,sig:false};},
   draw(p,ctx){const K=KEY(),msgV=S.tamper.msg?tamperStr(S.msg):S.msg,D=wotsDigits(msgV,W(),K.dbits);title(ctx,'Chains recomputed by the checker');chainsGrid(p,ctx,14,50,p.w-28,p.hh-56,D,{chains:K.keys[S.leaf].chains,reveal:D.all.length,climbed:D.all.length});}},
  {title:'The real thing: SPHINCS+ (SLH-DSA)',
   text:`<p>You now know the parts. Their names:</p>
   <ul class="gl"><li><b>Hash function</b>: the fingerprint machine (SHA-256 or SHAKE).</li><li><b>Winternitz one-time signature (WOTS+)</b>: the chains with a checksum.</li><li><b>Lamport signature</b>: one secret per bit.</li><li><b>Merkle tree</b> and <b>authentication path</b>: many keys under one root.</li>
   <li><b>SPHINCS+</b>, standardised in 2024 as <b>SLH-DSA</b> (FIPS 205): trees of trees (a hypertree) plus a \u201Cfew-time\u201D signature (FORS). It picks the one-time key from the message itself, so you need not keep a counter.</li></ul>
   <p>Its security rests only on the hash function. A quantum computer only speeds up guessing (Grover\u2019s algorithm), roughly halving the bits, so sizes are chosen with that margin. The price: signatures of about 8 to 50 kilobytes.</p>`,
   enter(){only([cvA]);},
   draw(p,ctx){title(ctx,'Sizes (approximate)');const rows=[['RSA-3072 signature','0.4 KB',0.4,'#6ea8fe'],['ML-DSA (lattice) signature','2.4 KB',2.4,C_VIO],['SLH-DSA small signature','7.9 KB',7.9,COL.pub],['SLH-DSA fast signature','17 KB',17,COL.sig],['SLH-DSA largest','50 KB',50,COL.sec]];
     const L=Math.min(210,p.w*0.45),bw=p.w-L-60;rows.forEach(([n,s,v,c],i)=>{const y=80+i*Math.min(56,(p.hh-110)/5);text(ctx,n,L-10,y,COL.txt,13,'right');ctx.fillStyle=c;ctx.fillRect(L,y-9,Math.max(3,bw*Math.sqrt(v/50)),18);text(ctx,s,L+Math.max(3,bw*Math.sqrt(v/50))+6,y,COL.mut,12,'left');});
     text(ctx,'bar length uses a square-root scale',18,p.hh-14,COL.mut,11.5,'left');}},
  {title:'What you learned',
   text:`<p><b>The trapdoor:</b> there is none! Just a one-way fingerprint machine. You know the bottom of the ladders. Everyone else can only climb up.</p>
   <p>Now play with the parts in the <b>Playground</b>, or sign your own message in the <b>Lab</b>.</p>`,
   after:recapCard(['<b>Easy:</b> climb up a hash chain; check a signature by climbing the rest of the way.','<b>Hard:</b> climb down (undo a fingerprint) or find another text with the same fingerprint.','<b>Rule:</b> each one-time key signs once. A Merkle tree bundles many keys under one root.'])+doorCard('hash'),
   ctl(el){const r=div('');el.append(r);mkBtn(r,'Open the Playground',()=>setView('play'));mkBtn(r,'Open the Lab: sign a message \u2192',()=>setView('lab'),'pri');const r2=div('');el.append(r2);mkBtn(r2,'Next tab: Code-based \u2192',()=>go('code'));},
   enter(){only([cvA]);},
   draw(p,ctx){title(ctx,'Hash-based signature in one picture');drawTree(p,ctx,KEY(),14,56,p.w-28,p.hh-62,{idx:S.leaf,path:true});}}
  ];
  function tamperStr(s){if(!s)return 'x';const c=s.charCodeAt(0);return String.fromCharCode(c===122?121:c+1)+s.slice(1);}
  function tamperSig(Sg){const sig=Sg.sig.slice();sig[0]=(sig[0]^1)>>>0;return Object.assign({},Sg,{sig});}
  function drawLamport(p,ctx){
    const K=lamportKeygen('alex',8,S.bits),cw=Math.min(70,(p.w-60)/8),x0=(p.w-cw*8)/2,y0=86,ch=Math.min(54,(p.hh-200)/2);
    const msgs=S.lam.msgs,rev=[...Array(8)].map(()=>[false,false]);msgs.forEach(m=>lamportBits(m,8).forEach((b,i)=>rev[i][b]=true));
    title(ctx,'Lamport one-time key: 8 bits, 2 secrets each','yellow = revealed secret');
    const fb=S.lam.forge&&S.lam.forge.msg?lamportBits(S.lam.forge.msg,8):null;
    for(let i=0;i<8;i++)for(let b=0;b<2;b++){const x=x0+i*cw,y=y0+b*(ch+10);const r=rev[i][b],f=fb&&fb[i]===b;
      poly(ctx,[[x+3,y],[x+cw-3,y],[x+cw-3,y+ch],[x+3,y+ch]],r?'#2b2410':'#121a2b',f?COL.forge:r?COL.sig:'#2a3652',f?3:1.6);
      text(ctx,r?hx(K.sk[i][b]).slice(0,4):'?',x+cw/2,y+ch/2,r?COL.txt:'#4a5878',Math.min(13,cw*0.22),'center','12px ui-monospace,monospace');
      if(i===0)text(ctx,'bit '+b,x-6,y+ch/2,COL.mut,11.5,'right');}
    for(let i=0;i<8;i++)text(ctx,'#'+(i+1),x0+i*cw+cw/2,y0-12,COL.mut,11,'center');
    msgs.forEach((m,k)=>text(ctx,`"${m}" \u2192 ${lamportBits(m,8).join('')}`,x0,y0+2*ch+44+k*20,COL.sig,13,'left','13px ui-monospace,monospace'));
    if(fb)text(ctx,`forged "${S.lam.forge.msg}" \u2192 ${fb.join('')} (pink)`,x0,y0+2*ch+44+msgs.length*20,COL.forge,13,'left','700 13px ui-monospace,monospace');
  }
  function only(list){showOnly([cvA,cvB,cvH],list);setTimeout(()=>{A.resize();B.resize();},0);}

  const lesson=new Lesson(boxL,steps,{key:'hash',big:'Running a fingerprint machine forward is instant. Running it backwards is practically impossible. Hash signatures turn that one-way door into a signature.',onGo:()=>{setTimeout(()=>{A.resize();B.resize();},0);}});
  const afterEl=div('');boxL.insertBefore(afterEl,lesson.nav);
  const oldRefresh=lesson.refresh.bind(lesson);
  lesson.refresh=function(){oldRefresh();const s=this.cur();const a=typeof s.after==='function'?s.after():s.after;afterEl.innerHTML=a||'';};

  /* ---------- canvases ---------- */
  const A=new Plot(cvA,(p,ctx)=>{if(S.view==='play')drawPlayA(p,ctx);else if(S.view==='lab')drawLabA(p,ctx);else{const s=lesson.cur();s.draw&&s.draw(p,ctx);}},{pan:false,zoom:false});
  const B=new Plot(cvB,(p,ctx)=>{if(S.view==='lab')drawLabB(p,ctx);else drawPlayB(p,ctx);},{pan:false,zoom:false});

  /* ---------- playground ---------- */
  const playOut=div('res');
  function drawPlayA(p,ctx){const K=KEY(),D=wotsDigits(S.msg,W(),K.dbits);title(ctx,`One-time key #${S.leaf}: ${D.all.length} chains of ${W()} links`,'yellow = signature link · blue = checker climbs · green = top');chainsGrid(p,ctx,14,50,p.w-28,p.hh-56,D,{chains:K.keys[S.leaf].chains,reveal:D.all.length,climbed:D.all.length});}
  function drawPlayB(p,ctx){const K=KEY();text(ctx,`Merkle tree: ${1<<S.h} one-time keys, root ${hx(K.root)}`,18,18,COL.txt,13.5,'left','600 13.5px system-ui');drawTree(p,ctx,K,14,30,p.w-28,p.hh-36,{idx:S.leaf,path:true});}
  function playInfo(){const K=KEY(),P=K.P,Sg=hbsSign(K,S.msg,S.leaf),v=hbsVerify(PUB(),S.msg,Sg),sz=P.len+S.h+1;
    playOut.innerHTML=`<div class="kv"><span>public key (root)</span><span>${hx(K.root)}</span><span>chains per key</span><span>${P.len1} + ${P.len2} checksum</span><span>signature size</span><span>${sz} values \u00D7 ${S.bits} bits = ${sz*S.bits} bits</span><span>keys available</span><span>${1<<S.h} signatures</span><span>check</span><span>${v.ok?'<span class="ok">valid \u2714</span>':'<span class="no">invalid</span>'}</span></div>`;}
  const fg2={running:false,tries:0,found:null};
  function digestSearch(){const dbits=Math.min(S.bits,16),target=msgDigest(S.msg,dbits);if(fg2.found||!fg2.running)return;
    for(let i=0;i<3000;i++){const m='note '+fg2.tries;fg2.tries++;if(m!==S.msg&&msgDigest(m,dbits)===target){fg2.found=m;fg2.running=false;break;}}
    if(fg2.tries>2e6)fg2.running=false;fgOut();if(fg2.running)requestAnimationFrame(digestSearch);}
  const fgBox=div('res');
  function fgOut(){const dbits=Math.min(S.bits,16);fgBox.innerHTML=fg2.found?`<span class="no">Found "${fg2.found}" with the same ${dbits}-bit message fingerprint after ${fg2.tries.toLocaleString('en-US')} tries. Your signature is valid for it too!</span> <span class="dim">With 256 bits this would take about 10\u2077\u2077 tries.</span>`:fg2.tries?`tries: ${fg2.tries.toLocaleString('en-US')}${fg2.running?' \u2026':''}`:'<span class="dim">An attacker looks for a different message with the same fingerprint.</span>';}
  function fillPlay(){boxP.innerHTML='';fitSliders();
    boxP.append(div('',`<h2>Playground</h2><p>Build your own hash-based key. Change anything and watch the chains and the tree. <span class="dim">New here? The Lesson explains each part first.</span></p>`),h('h3',{},'Your key'),wBox,hBox,bitsBox,h('h3',{},'Sign'),msgBox,leafBox,playOut,h('h3',{},'Attack: same fingerprint'));
    const r=div('');boxP.append(r);mkBtn(r,'\uD83D\uDD75 Search for a matching message',()=>{fg2.running=true;fg2.tries=0;fg2.found=null;digestSearch();},'pri');mkBtn(r,'\u23F8 Stop',()=>{fg2.running=false;fgOut();});boxP.append(fgBox);fgOut();playInfo();}

  /* ---------- lab ---------- */
  let labTxt,labTbl,labMsg,labNext,labNote;
  const lab={reset(){clearInterval(S.lab.timer);Object.assign(S.lab,{mode:'idle',idx:-1,timer:null,next:null,sig:null,ver:null,att:null});if(labNext)labNext.style.display='none';renderLab();A.redraw();B.redraw();}};
  function labAnimRun(n,done){S.lab.idx=-1;labAnim(S.lab,n,i=>{S.lab.idx=i;renderLab();A.redraw();B.redraw();},380,()=>{renderLab();done&&done();},labNext);}
  function labSign(){const msg=labTxt.get();if(!msg)return;const K=KEY(),n=1<<S.h;
    const idx=S.lab.reuse&&S.lab.hist.length?S.lab.hist[S.lab.hist.length-1].S.idx:(S.lab.counter++)%n;
    const Sg=hbsSign(K,msg,idx);S.lab.sig={msg,S:Sg};S.lab.hist.push({msg,S:Sg});if(S.lab.hist.length>4)S.lab.hist.shift();
    S.lab.ver=null;S.lab.att=null;S.lab.mode='sign';labAnimRun(Sg.digits.length+1);}
  function labVerify(){if(!S.lab.sig){labMsg.innerHTML='<span class="no">Sign something first.</span>';return;}
    const msgV=S.tamper.msg?tamperStr(S.lab.sig.msg):S.lab.sig.msg,sgV=S.tamper.sig?tamperSig(S.lab.sig.S):S.lab.sig.S;
    S.lab.ver={msg:msgV,S:sgV,r:hbsVerify(PUB(),msgV,sgV)};S.lab.mode='ver';labAnimRun(sgV.digits.length+S.h+2);}
  function labAttack(){if(!S.lab.sig){labMsg.innerHTML='<span class="no">Sign something first.</span>';return;}
    const K=KEY(),last=S.lab.sig,same=S.lab.hist.filter(x=>x.S.idx===last.S.idx&&x.msg!==last.msg);
    if(same.length){const f=wotsReuseForge(K,last.msg,same[0].msg,20000);
      if(f.msg){const pick=(i,d)=>{const a=last.S.digits[i]<=same[0].S.digits[i]?last.S:same[0].S;return climb(a.sig[i],d-a.digits[i],K.bits);};
        const sg={idx:last.S.idx,digits:f.digits,sig:f.digits.map((d,i)=>pick(i,d)),path:last.S.path};S.lab.att={kind:'reuse',msg:f.msg,tries:f.tries,ok:hbsVerify(PUB(),f.msg,sg).ok};}
      else S.lab.att={kind:'reuse',msg:null,tries:f.tries};}
    else{const dbits=K.dbits,tg=msgDigest(last.msg,dbits);let t=0,m=null;for(;t<300000;t++){const c='note '+t;if(c!==last.msg&&msgDigest(c,dbits)===tg){m=c;break;}}
      S.lab.att={kind:'collide',msg:m,tries:t+1,ok:m?hbsVerify(PUB(),m,last.S).ok:false,dbits};}
    S.lab.mode='att';renderLab();}
  function fillLab(){boxB.innerHTML='';fitSliders();
    boxB.append(div('',`<h2>Lab: sign your own message</h2><p>This uses your <b>chain length</b>, <b>tree height</b> and <b>hash bits</b>. Sign, then check. Tamper, and watch the check fail.</p>`),wBox,hBox,bitsBox);
    labNote=div('');boxB.append(labNote);
    labTxt=mkTextInput(boxB,S.labText||'hello',v=>{S.labText=v;});
    mkChk(boxB,'Tamper: change one letter of the message before checking',S.tamper.msg,v=>{S.tamper.msg=v;});
    mkChk(boxB,'Tamper: change one link of the signature before checking',S.tamper.sig,v=>{S.tamper.sig=v;});
    mkChk(boxB,'Reuse the same one-time key (dangerous)',S.lab.reuse,v=>{S.lab.reuse=v;});
    const r=div('');boxB.append(r);mkBtn(r,'\u270D Sign',()=>labSign(),'pri');mkBtn(r,'\u2714 Verify',()=>labVerify(),'go');mkBtn(r,'\uD83D\uDD75 Attacker',()=>labAttack());
    labNext=labSlowUI(boxB,()=>S.lab);labMsg=div('res');boxB.append(labMsg);labTbl=mkTable(['chain','digit','revealed link']);boxB.append(labTbl.el);
    boxB.append(div('card warn',`<b class="t">Toy, not real security</b>The fingerprints here have only ${S.bits} bits, so the Attacker button can find a different message with the same fingerprint. Real SLH-DSA uses 256-bit hashes and a stateless hypertree.`));
    S.labText=S.labText||'hello';renderLab();}
  function renderLab(){if(!labTbl)return;const L=S.lab,K=KEY();
    labNote.innerHTML=`<div class="eq">public key (root) = <span class="g">${hx(K.root)}</span> · next one-time key #${L.reuse&&L.hist.length?L.hist[L.hist.length-1].S.idx:L.counter%(1<<S.h)}</div>`;
    labTbl.clear();const heads=L.mode==='ver'?['part','work','value']:['chain','digit','revealed link (signature)'];labTbl.tbl.rows[0].innerHTML=heads.map(x=>`<th>${x}</th>`).join('');
    if(L.mode==='idle'||!L.sig){labMsg.innerHTML='<span class="dim">Type a message, then press Sign.</span>';return;}
    if(L.mode==='att'){const a=L.att;labMsg.innerHTML=a.kind==='reuse'?(a.msg?`<span class="no">Key #${L.sig.S.idx} signed two messages. The attacker mixed the revealed links and signed "${a.msg}" (${a.tries} tries). Check: ${a.ok?'valid \u2714 \u2014 a forgery!':'invalid'}</span>`:`No forgery found in ${a.tries} tries this time. Sign a third message with the same key and try again.`)
      :(a.msg?`<span class="no">With only ${a.dbits}-bit message fingerprints the attacker found "${a.msg}" with the same fingerprint after ${a.tries.toLocaleString('en-US')} tries. Your signature checks as valid for it (${a.ok?'\u2714':'\u2718'}).</span> With 256 bits: about 10\u2077\u2077 tries.`:`No match in ${a.tries.toLocaleString('en-US')} tries.`);return;}
    const Sg=L.sig.S,dg=wotsDigits(L.sig.msg,W(),K.dbits);
    if(L.mode==='sign'){Sg.digits.forEach((d,i)=>{if(i>L.idx)return;labTbl.add([`${i<dg.msgDigits.length?'message':'checksum'} ${i+1}`,d,`link ${d} = <b>${hx(Sg.sig[i])}</b>`],i===L.idx?'hl':'');});
      if(L.idx>=Sg.digits.length)labTbl.add(['auth path',`${S.h} nodes`,Sg.path.map(hx).join(' ')],'hl');
      labMsg.innerHTML=L.idx>=Sg.digits.length?`Signed "${L.sig.msg.replace(/</g,'&lt;')}" with one-time key #${Sg.idx}: ${Sg.digits.length} links + ${S.h}-node path. Now press Verify.`:`Revealing link ${L.idx+1} of ${Sg.digits.length} \u2026`;return;}
    const V0=L.ver,r=V0.r,n=V0.S.digits.length;
    r.digits.forEach((d,i)=>{if(i>L.idx)return;labTbl.add([`chain ${i+1}`,`climb ${W()-1-d} from link ${d}`,`top ${hx(r.tops[i])}`],i===L.idx?'hl':'');});
    if(L.idx>=n)labTbl.add(['leaf','fingerprint of all tops',hx(r.leaf)],L.idx===n?'hl':'');
    for(let k=1;k<=S.h;k++)if(L.idx>=n+k)labTbl.add([`tree level ${k}`,'pair with the path node',hx(r.nodes[k])],L.idx===n+k?'hl':'');
    const done=L.idx>=n+S.h+1;
    labMsg.innerHTML=done?(r.ok?`<span class="ok">Valid \u2714 recomputed root ${hx(r.root)} = public root.</span>`:`<span class="no">INVALID \u2718 recomputed root ${hx(r.root)} \u2260 public root ${hx(K.root)}. ${V0.msg!==L.sig.msg?'The message was changed.':''}${S.tamper.sig?' The signature was changed.':''}</span>`):'Checking \u2026';}
  function drawLabA(p,ctx){const K=KEY(),L=S.lab;if(!L.sig||L.mode==='idle'){title(ctx,'Lab \u2014 sign and verify','Type a message and press Sign.');drawPlayA(p,ctx);return;}
    const msg=L.mode==='ver'?L.ver.msg:L.sig.msg,D=wotsDigits(msg,W(),K.dbits),n=D.all.length;
    title(ctx,(L.mode==='ver'?'Checker climbs each chain':'Signer reveals one link per chain')+` (key #${L.sig.S.idx})`);
    chainsGrid(p,ctx,14,50,p.w-28,p.hh-56,D,{chains:K.keys[L.sig.S.idx].chains,reveal:L.mode==='sign'?Math.min(n,L.idx+1):n,climbed:L.mode==='ver'?Math.min(n,L.idx+1):null});}
  function drawLabB(p,ctx){const K=KEY(),L=S.lab;const idx=L.sig?L.sig.S.idx:0,n=L.ver?L.ver.S.digits.length:0,lv=L.mode==='ver'?L.idx-n:null;
    text(ctx,'Authentication path in the Merkle tree',18,18,COL.txt,13.5,'left','600 13.5px system-ui');
    drawTree(p,ctx,K,14,30,p.w-28,p.hh-36,{idx,path:!!L.sig,verify:lv!=null&&lv>=0?lv:null,bad:L.mode==='ver'&&L.idx>=n+S.h+1&&!L.ver.r.ok});}

  /* ---------- by hand ---------- */
  const board=new Plot(cvH,(p,ctx)=>drawHashHand(p,ctx),{pan:false,zoom:false});
  const hand=new HandSheet(boxH,{key:'hash',big:'Hash signatures need only one tool: a machine you can run forward but not backward. Here you are the machine.',gen:hwHash,build:hwHashSteps,
    numsHtml:Pp=>`secret s = <b>${Pp.s}</b> &nbsp; paper hash h(x) = x\u00B2 + 1 mod 37 &nbsp; leaves ${Pp.L.join(', ')}`,onGo:()=>board.redraw(),onChange:()=>board.redraw()});
  function drawHashHand(p,ctx){const Pp=hand.P,cur=hand.lesson.i,kn=(i,id)=>hand.fieldKnown(i,id)||hand.isDone(i);
    ctx.fillStyle='#0b101c';ctx.fillRect(0,0,p.w,p.hh);title(ctx,'Your worksheet board','numbers appear as you work them out');
    const ch=Pp.ch,vals=[ch[0],kn(0,'c1')?ch[1]:null,kn(0,'c2')?ch[2]:null,kn(0,'c3')?ch[3]:null],cx=p.w*0.25,top=60,bot=p.hh-30,bh=Math.min(44,(bot-top)/4-10);
    vals.forEach((v,j)=>{const y=bot-(j+1)*(bh+10);const sig=cur>=1&&j===Pp.d,fg=cur>=3&&j===Pp.d2&&kn(3,'fg');
      poly(ctx,[[cx-60,y],[cx+60,y],[cx+60,y+bh],[cx-60,y+bh]],sig?'#2b2410':'#131b2d',fg?COL.forge:sig?COL.sig:j===0?COL.sec:j===3?COL.pub:COL.dim,sig||fg?3:1.8);
      text(ctx,v==null?'?':String(v),cx,y+bh/2,v==null?'#4a5878':COL.txt,20,'center','700 20px ui-monospace,monospace');
      text(ctx,j===0?'secret':j===3?'public key':'link '+j,cx+68,y+bh/2,COL.mut,11.5,'left');if(j<3)arrow(ctx,cx,y-1,cx,y-9,'#5d6b8c',2,6);});
    const L=Pp.L,tx=p.w*0.62,tw=p.w*0.34,ly=p.hh-60,my=p.hh*0.52,ry=p.hh*0.28;const pos=[0,1,2,3].map(i=>tx-tw/2+(i+0.5)*tw/4);
    const nd=(x,y,v,col)=>{dot(ctx,x,y,19,'#131b2d',col);text(ctx,v==null?'?':String(v),x,y,v==null?'#4a5878':COL.txt,14,'center','700 14px ui-monospace,monospace');};
    const n01=kn(4,'n01')||kn(5,'p1')?Pp.n01:null,n23=kn(4,'n23')||kn(5,'p1')?Pp.n23:null,rt=kn(4,'root')||kn(5,'p2')?Pp.root:null;
    [[pos[0],pos[1],(pos[0]+pos[1])/2],[pos[2],pos[3],(pos[2]+pos[3])/2]].forEach(([a,b,m])=>{ctx.strokeStyle='#2a3652';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(a,ly);ctx.lineTo(m,my);ctx.lineTo(b,ly);ctx.stroke();ctx.beginPath();ctx.moveTo(m,my);ctx.lineTo(tx,ry);ctx.stroke();});
    const path5=cur>=5;L.forEach((v,i)=>nd(pos[i],ly,v,path5&&i===3?COL.sig:path5&&i===2?COL.pub:'#3a4764'));
    nd((pos[0]+pos[1])/2,my,n01,path5?COL.sig:'#3a4764');nd((pos[2]+pos[3])/2,my,n23,path5?COL.pub:'#3a4764');nd(tx,ry,rt,COL.pub);text(ctx,'root',tx,ry-28,COL.pub,12,'center');text(ctx,'g(a, b) = 3a + b mod 37',tx,p.hh-22,COL.mut,11.5,'center');}

  /* ---------- views ---------- */
  function setView(v){S.view=v;viewSeg.set(v);clearInterval(S.timer);stopSearch();fg2.running=false;
    boxL.style.display=v==='lesson'?'':'none';boxP.style.display=v==='play'?'':'none';boxB.style.display=v==='lab'?'':'none';boxH.style.display=v==='hand'?'':'none';
    if(v==='lesson')lesson.go(lesson.i);
    if(v==='play'){fillPlay();only([cvA,cvB]);}
    if(v==='lab'){fillLab();only([cvA,cvB]);}
    if(v==='hand'){showOnly([cvA,cvB,cvH],[cvH]);hand.enter();setTimeout(()=>board.resize(),20);}
    redrawAll();}
  const _ref=lesson.refresh.bind(lesson);lesson.refresh=function(){_ref();if(S.view==='play')playInfo();};
  setView('lesson');
  root._setView=setView;root._lesson=lesson;root._hand=hand;root._state=S;root._key=KEY;
  root._resize=()=>{A.resize();B.resize();board.resize();};
  root._hashLab={sign:labSign,verify:labVerify,attack:labAttack,get state(){return S.lab;},setText:t=>{S.labText=t;if(labTxt)labTxt.inp.value=t;}};
}

