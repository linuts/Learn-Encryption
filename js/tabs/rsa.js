import { hwRsa, hwRsaSteps } from '../hand-data.js';
import {
  countCoprime,
  gcd,
  log10GNFS,
  log10Shor,
  log10TrialAttempts,
  modpowBig,
  rsaKeys,
  rsaLabDecrypt,
  rsaLabEncrypt,
  sieve,
  trialAttemptsForSmallestFactor,
} from '../math.js';
import { go } from '../router.js';
import {
  HandSheet,
  Lesson,
  Plot,
  arrow,
  div,
  doorCard,
  dot,
  drawClockMod,
  fmtCompact,
  h,
  humanTime,
  labAnim,
  labSlowUI,
  mkBtn,
  mkChk,
  mkSeg,
  mkSlider,
  mkTable,
  mkTextInput,
  narrowUI,
  poly,
  recapCard,
  regSlider,
  sci,
  showOnly,
  sup,
  syncSliders,
  text,
  textWrap,
} from '../ui.js';

/* ================= TAB 2: RSA (lesson + playground + lab) ================= */
export function initRSA(root){
  const primes=sieve(5000).filter(p=>p>=5);
  const idx=v=>primes.findIndex(p=>p>=v);
  const LESSON_MAX=idx(97);
  const S={ip:idx(23),iq:idx(29),eSel:null,m:42,view:'lesson',B:2048,rate:null,zoom:false,speedI:2,lock:false,cl:{x:17,n:12},
    hunt:{d:2,tries:0,running:false,found:null,last:[]},lab:{enc:null,dec:null,mode:'idle',idx:-1,timer:null}};
  const SPEEDS=[1,5,25,100,500,2500,12500,100000,1000000];
  const K=()=>rsaKeys(primes[S.ip],primes[S.iq],S.eSel);
  const P=()=>primes[S.ip],Q=()=>primes[S.iq];
  const fmtN=n=>Number(n).toLocaleString('en-US');

  const stage=h('div',{class:'stage'});
  const cvMain=h('div',{class:'cv'}),cvSearch=h('div',{class:'cv'}),cvChart=h('div',{class:'cv'}),cvH=h('div',{class:'cv'});cvH.style.display='none';
  stage.append(cvMain,cvSearch,cvChart,cvH);
  const panel=h('aside',{class:'panel'});root.append(stage,panel);
  const viewSeg=mkSeg(panel,[['lesson','Lesson'],['play','Playground'],['lab','Lab'],['hand','By hand']],'lesson',v=>setView(v));
  const boxL=div(''),boxP=div(''),boxB=div(''),boxH=div('');panel.append(boxL,boxP,boxB,boxH);

  /* ---------- movable controls ---------- */
  const pqBox=div('');
  const fixPair=(which)=>{if(S.ip===S.iq){if(which==='p'){S.iq=S.iq<primes.length-1?S.iq+1:S.iq-1;}else{S.ip=S.ip<primes.length-1?S.ip+1:S.ip-1;}}};
  const sp=regSlider(mkSlider(pqBox,{label:'prime <b>p</b>',min:0,max:primes.length-1,value:S.ip,fmt:i=>primes[i],oninput:i=>{S.ip=i;fixPair('p');changed();}}),()=>S.ip);
  const sq=regSlider(mkSlider(pqBox,{label:'prime <b>q</b>',min:0,max:primes.length-1,value:S.iq,fmt:i=>primes[i],oninput:i=>{S.iq=i;fixPair('q');changed();}}),()=>S.iq);
  const setPQMax=m=>{sp.setRange(0,m);sq.setRange(0,m);};
  const eBox=div('');
  const se=mkSlider(eBox,{label:'public <b>e</b>',min:0,max:11,value:0,fmt:i=>{const ev=K().validE;return ev[Math.min(i,ev.length-1)];},oninput:i=>{const ev=K().validE;S.eSel=ev[Math.min(i,ev.length-1)];changed(true);}});
  const msgBox=div('');
  const sm=mkSlider(msgBox,{label:'message <b>m</b>',min:2,max:100,value:S.m,fmt:v=>v,oninput:v=>{S.m=v;lesson.refresh();playInfo();main.redraw();}});
  const huntCtl=div(''),chartCtl=div('');
  const huntOut=div('res');
  const bStart=mkBtn(null,'▶ Start the hunt',()=>{if(S.hunt.found!=null&&!S.hunt.running)resetHunt();S.hunt.running=!S.hunt.running;bStart.textContent=S.hunt.running?'⏸ Pause':'▶ Resume';if(S.hunt.running)loop();},'pri');
  const hb=div('');hb.append(bStart,mkBtn(null,'↺ Reset',()=>resetHunt()));huntCtl.append(hb);
  const ss=mkSlider(huntCtl,{label:'speed',min:0,max:SPEEDS.length-1,value:S.speedI,fmt:i=>(narrowUI()?fmtCompact(SPEEDS[i]):fmtN(SPEEDS[i]))+'/frame',oninput:i=>{S.speedI=i;}});
  huntCtl.append(huntOut);
  const sb=mkSlider(chartCtl,{label:'pretend N has',min:16,max:4096,step:16,value:S.B,fmt:v=>v+(narrowUI()?' b':' bits'),oninput:v=>{S.B=v;lesson.refresh();playInfo();chart.redraw();}});
  const scaleBox=div('kv');chartCtl.append(scaleBox);
  mkChk(chartCtl,'Zoom in on the clever algorithms (hide trial division)',false,v=>{S.zoom=v;chart.redraw();});

  function changed(keepE){
    if(!keepE){const ev=K().validE;if(!ev.includes(S.eSel))S.eSel=null;}
    const k=K();S.eSel=k.e;se.setRange(0,Math.min(11,k.validE.length-1));se.set(k.validE.indexOf(k.e));se.refresh();
    sm.setRange(2,Math.max(3,Math.min(k.N-2,100000)));if(S.m>k.N-2)S.m=k.N-2;sm.set(S.m);
    resetHunt(true);syncSliders();lab.reset();
    lesson.refresh();playInfo();main.redraw();search.redraw();chart.redraw();
  }

  /* ---------- hunt ---------- */
  function resetHunt(quiet){S.hunt={d:2,tries:0,running:false,found:null,last:[]};bStart.textContent='▶ Start the hunt';updHunt();search.redraw();if(!quiet)lesson.refresh();}
  function updHunt(){
    const H=S.hunt,N=K().N;
    huntOut.innerHTML=H.found!=null?`<span class="ok">Found it! ${H.found} divides ${fmtN(N)} evenly, after ${fmtN(H.tries)} attempts.</span><br>So N = ${H.found} × ${fmtN(N/H.found)}. Now the secret primes are known.`:H.tries?`attempts so far: ${fmtN(H.tries)} · now testing ${H.d}`:'<span class="dim">Press the button and watch the search.</span>';
  }
  function loop(){
    const H=S.hunt;if(!H.running)return;
    const N=K().N,n=SPEEDS[S.speedI];
    for(let i=0;i<n&&H.found==null;i++){
      const r=N%H.d;H.tries++;
      if(n<=25){H.last.push(`${fmtN(N)} ÷ ${H.d}: remainder ${r}${r===0?'  → divides evenly!':''}`);if(H.last.length>7)H.last.shift();}
      if(r===0){H.found=H.d;break;}
      H.d+=(H.d===2?1:2);
    }
    if(H.found!=null){H.running=false;bStart.textContent='▶ Hunt again';}
    updHunt();search.redraw();lesson.refresh();
    if(H.running)requestAnimationFrame(loop);
  }
  function measure(){
    let t0=performance.now(),n=0,d=3,sink=0;const N=1000000007*7;
    while(performance.now()-t0<80){for(let i=0;i<20000;i++){sink+=N%d;d+=2;if(d>1e6)d=3;}n+=20000;}
    S.rate=n/((performance.now()-t0)/1000);return sink;
  }

  /* ---------- explanatory numbers ---------- */
  function bigPow(b,e){ // returns {str,digits,exact}
    const digits=Math.floor(e*Math.log10(b))+1;
    if(digits<=36)return {str:(BigInt(b)**BigInt(e)).toString(),digits,exact:true};
    return {str:null,digits,exact:false};
  }
  function chartText(){
    const lt=log10TrialAttempts(S.B),lg=log10GNFS(S.B),digs=Math.ceil(S.B*Math.log10(2));
    let t=`<div class="kv"><span>N would have</span><span>${digs} digits (${S.B} bits)</span><span>trial division</span><span>≈ ${sci(lt)} attempts</span>`;
    if(S.rate)t+=`<span>at your browser's speed</span><span>${humanTime(lt-Math.log10(S.rate))}</span>`;
    t+=`<span>GNFS (clever)</span><span>≈ 2<sup>${(lg/Math.log10(2)).toFixed(0)}</sup> steps</span></div>`;return t;
  }
  function playInfo(){
    const k=K();
    scaleBox.innerHTML=chartText().replace(/^<div class="kv">|<\/div>$/g,'');
    if(S.view!=='play')return;
    const c=modpowBig(S.m,k.e,k.N),back=modpowBig(c,k.d,k.N);
    playKeys.innerHTML=`<span>public key</span><span>(N = ${fmtN(k.N)}, e = ${k.e})</span><span>private key</span><span>d = ${fmtN(k.d)}</span><span>m → c</span><span>${S.m} → ${c}</span><span>c → m</span><span class="${back===BigInt(S.m)?'ok':'no'}">${c} → ${back}</span>`;
  }
  const playKeys=div('kv');

  /* ================= lesson ================= */
  const eq=s=>`<div class="eq">${s}</div>`;
  const steps=[
  {title:'What is RSA trying to do?',
   text:`<p class="callback">Remember the <a href="#dh-lesson-5">Diffie\u2013Hellman tab</a>? Two strangers swapped mixtures and ended with a shared secret. <b>RSA is a different trick</b>: instead of agreeing on a secret, you hand out a <b>public padlock</b> that anyone can close.</p><p>You want to send a secret message over the internet. Anyone could be listening.</p>
   <p><b>RSA</b> works like a <b>padlock</b>. You hand out thousands of open padlocks. Anyone can snap one shut on a message. But only <b>you</b> own the key that opens it.</p>
   <p>In RSA the open padlock is called the <b>public key</b>. The key that opens it is the <b>private key</b>.</p>`,
   tryIt:'press “Lock the message” and then “Unlock with the private key”.',
   ctl(el){const r=div('');el.append(r);mkBtn(r,'🔒 Lock the message (public key)',()=>{S.lock=true;main.redraw();},'pri');mkBtn(r,'🔑 Unlock with the private key',()=>{S.lock=false;main.redraw();});},
   after:`<div class="card analogy"><b class="t">The big question</b>How can a padlock be public, yet impossible to open without the key? The next steps show the maths trick. It uses ordinary numbers.</div>`,
   enter(){showOnly([cvMain,cvSearch,cvChart],[cvMain]);},
   draw(p,ctx){
     const w=p.w,hh=p.hh,y=hh*0.45;
     const box=(x,label,sub,col)=>{poly(ctx,[[x-80,y-38],[x+80,y-38],[x+80,y+38],[x-80,y+38]],'#131b2d',col,2);text(ctx,label,x,y,col,24,'center','700 24px ui-monospace,Menlo,monospace');text(ctx,sub,x,y+64,'#9aa7c2',13,'center');};
     box(w*0.15,'HELLO','your message','#e7ecf6');
     box(w*0.85,S.lock?'q9#x2':'HELLO',S.lock?'scrambled: unreadable':'readable again',S.lock?'#f87171':'#4ade80');
     // padlock
     const cx=w*0.5,by=y-14;
     poly(ctx,[[cx-34,by],[cx+34,by],[cx+34,by+58],[cx-34,by+58]],S.lock?'#fbbf24':'#6b7a99','#0b101c',2);
     ctx.strokeStyle=S.lock?'#fbbf24':'#9aa7c2';ctx.lineWidth=9;ctx.beginPath();
     if(S.lock)ctx.arc(cx,by,22,Math.PI,0);else ctx.arc(cx+20,by-14,22,Math.PI,0.15);
     ctx.stroke();dot(ctx,cx,by+26,6,'#0b101c');
     text(ctx,S.lock?'closed padlock':'open padlock (public key)',cx,y-80,S.lock?'#fbbf24':'#9aa7c2',15,'center');
     text(ctx,'anyone can close it',cx,by+86,'#9aa7c2',13,'center');
     arrow(ctx,w*0.15+90,y,cx-52,y,'#5d6b8c',3,10);arrow(ctx,cx+52,y,w*0.85-90,y,'#5d6b8c',3,10);
     // key
     const kx=w*0.5,ky=hh*0.78;
     dot(ctx,kx-30,ky,13,null,'#4ade80');ctx.strokeStyle='#4ade80';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(kx-17,ky);ctx.lineTo(kx+34,ky);ctx.moveTo(kx+22,ky);ctx.lineTo(kx+22,ky+10);ctx.moveTo(kx+34,ky);ctx.lineTo(kx+34,ky+10);ctx.stroke();
     text(ctx,'private key — only you have it',kx,ky+34,'#4ade80',14,'center');
   }},
  {title:'Step 1: pick two prime numbers',
   why:'Every number breaks into primes in exactly one way. RSA hides its secret in that unique breakdown.',
   text:()=>`<p>A <b>prime number</b> can only be split into equal rows in one boring way: a single row. For example 7 dots make one row of 7, never 2 rows of 3.5.</p>
   <p>Pick two primes. Call them <b>p</b> and <b>q</b>. You keep them <b>secret</b>.</p>
   ${eq(`<span class="a">p = ${P()}</span>    <span class="b">q = ${Q()}</span>`)}`,
   tryIt:'move the p and q sliders. They only stop on primes.',
   ctl(el){setPQMax(LESSON_MAX);if(S.ip>LESSON_MAX)S.ip=LESSON_MAX;if(S.iq>LESSON_MAX)S.iq=LESSON_MAX-1;fixPair('p');syncSliders();el.append(pqBox);},
   enter(){showOnly([cvMain,cvSearch,cvChart],[cvMain]);},
   draw(p,ctx){
     const row=(pr,y,col,lab)=>{text(ctx,lab+' = '+pr,30,y-34,col,22,'left','700 22px ui-monospace,Menlo,monospace');
       const per=Math.max(10,Math.floor((p.w-60)/18)),n=pr;for(let i=0;i<n;i++)dot(ctx,40+(i%per)*18,y+Math.floor(i/per)*18,6,col);};
     row(P(),p.hh*0.22,'#5aa9ff','p');row(Q(),p.hh*0.55,'#ff7ac6','q');
     text(ctx,'Each prime is a pile of dots that cannot be arranged in equal rows (except one long row).',30,p.hh-26,'#9aa7c2',13);
   }},
  {title:'Step 2: multiply them to get N',
   text:()=>`<p>Multiply the two primes. The answer is called <b>N</b>.</p>
   ${eq(`<span class="a">${P()}</span> × <span class="b">${Q()}</span> = <span class="g">${fmtN(P()*Q())}</span>`)}
   <p>Look at the picture: a rectangle of dots, <b>p</b> wide and <b>q</b> tall. The total number of dots is <b>N</b>.</p>
   <p>You will <b>publish N</b> to the world. Keep p and q secret.</p>`,
   tryIt:'change p or q. See the rectangle change. Multiplying is instant.',
   ctl(el){setPQMax(LESSON_MAX);el.append(pqBox);},
   enter(){showOnly([cvMain,cvSearch,cvChart],[cvMain]);},
   draw(p,ctx){
     const pp=P(),qq=Q(),cell=Math.max(2,Math.min(22,(p.w-160)/pp,(p.hh-160)/qq)),x0=(p.w-cell*pp)/2,y0=90;
     if(cell>=5)for(let i=0;i<pp;i++)for(let j=0;j<qq;j++)dot(ctx,x0+i*cell+cell/2,y0+j*cell+cell/2,Math.max(1.6,cell*0.28),'#9ccbff');
     else{ctx.fillStyle='#35507f';ctx.fillRect(x0,y0,cell*pp,cell*qq);}
     ctx.strokeStyle='#5aa9ff';ctx.lineWidth=1.5;ctx.strokeRect(x0,y0,cell*pp,cell*qq);
     text(ctx,'p = '+pp,x0+cell*pp/2,y0-14,'#5aa9ff',16,'center','700 16px system-ui');
     text(ctx,'q = '+qq,x0-12,y0+cell*qq/2,'#ff7ac6',16,'right','700 16px system-ui');
     text(ctx,`N = ${fmtN(pp*qq)} dots in total`,p.w/2,y0+cell*qq+34,'#4ade80',22,'center','700 22px ui-monospace,Menlo,monospace');
   }},
  {title:'Step 3: going backwards is hard',
   why:'This is the whole security of RSA. If someone could split N quickly, they could rebuild your private key.',
   quiz:{q:'The primes have 300 digits each. Which job is hard for a computer?',opts:['Multiplying them to get N','Splitting N back into the two primes','Both are equally hard'],ans:1,good:'Multiplying takes a blink. Splitting is the part nobody can do fast. That gap is the lock.',hint:'Think about what you just watched the hunt do.'},
   text:()=>`<p>Here is the trick. Everyone sees <b>N = ${fmtN(K().N)}</b>. Can they find <b>p</b> and <b>q</b>?</p>
   <p>Breaking a number into primes is called <b>factoring</b>. The only simple method is to try dividing by 2, 3, 5, 7, 9, 11 … until one divides <b>evenly</b> (remainder 0).</p>
   <p>Each division is one <b>attempt</b>. Press start.</p>`,
   tryIt:'start the hunt. Raise the speed if it is slow. Notice how many attempts it needs.',
   ctl(el){setPQMax(LESSON_MAX);el.append(pqBox,huntCtl);updHunt();},
   enter(){showOnly([cvMain,cvSearch,cvChart],[cvSearch]);search.resize();},
   after:()=>S.hunt.found!=null?`<div class="card good"><b class="t">Easy this time</b>${fmtN(S.hunt.tries)} attempts. A computer does that in a blink. The next step shows what happens when the primes are huge.</div>`:'',
   more:`The hunt stops at the <i>smaller</i> prime, so the work is at most about √N divisions. A 12-digit N needs up to about a million attempts. That is the hint for the next step.`},
  {title:'Step 4: why big primes make it impossible',
   text:()=>{const lt=log10TrialAttempts(S.B),digs=Math.ceil(S.B*Math.log10(2));
     return `<p>Trial division needs about √N attempts. So <b>each extra digit in N makes the hunt about √10 ≈ ${Math.sqrt(10).toFixed(1)} times longer</b>. Every 2 extra digits: 10 times longer.</p>
     <p>Real RSA uses an N with about <b>617 digits</b> (2048 bits). Pretending N has <b>${digs} digits</b>:</p>
     ${chartText()}
     <p>The red line on the chart climbs very fast. (The scale on the left counts zeros.)</p>`;},
   tryIt:'drag “pretend N has” to 2048 bits. Watch the red line and the number of attempts.',
   ctl(el){el.append(chartCtl);playInfo();},
   enter(){showOnly([cvMain,cvSearch,cvChart],[cvChart]);chart.resize();},
   after:`<div class="card warn"><b class="t">Honest note</b>Real attackers are smarter than trial division. The best known method on normal computers is the <b>General Number Field Sieve (GNFS)</b> (amber line). It is much faster than trial division, but still far too slow for 2048-bit keys. The amber curve is a textbook formula, so it only shows the <i>shape</i>.<br><br><b>Quantum catch:</b> a big quantum computer could run <b>Shor's algorithm</b>, which factors fast (green line). RSA would be broken. That is why we later move to lattices.</div>`,
   more:`The green “Shor” line is roughly bits³ steps with constants left out. No publicly known quantum computer can do this for real key sizes today. The danger is later: messages recorded now could be opened then (“harvest now, decrypt later”).`},
  {title:'Detour: clock arithmetic (“mod”)',
   text:()=>`<p>The padlock maths uses the <b>clock arithmetic</b> taught on the <a href="#clock-lesson-1">Clock tab</a> (a quick refresher): On a 12-hour clock, 15 o'clock is 3 o'clock. We write <b>15 mod 12 = 3</b>. “mod” means: <b>go around the clock and keep where you land</b>.</p>
   ${eq(`${S.cl.x} mod ${S.cl.n} = <span class="g">${S.cl.x%S.cl.n}</span>`)}
   <p>Another way to say it: the <b>remainder</b> after dividing ${S.cl.x} by ${S.cl.n}.</p>`,
   tryIt:'drag both sliders. Watch the hand wrap around the clock.',
   ctl(el){mkSlider(el,{label:'the number',min:0,max:60,value:S.cl.x,oninput:v=>{S.cl.x=v;lesson.refresh();main.redraw();}});
     mkSlider(el,{label:'clock size',min:2,max:24,value:S.cl.n,oninput:v=>{S.cl.n=v;lesson.refresh();main.redraw();}});},
   enter(){showOnly([cvMain,cvSearch,cvChart],[cvMain]);},
   after:`<div class="card analogy"><b class="t">Why it matters</b>RSA uses a clock with <b>N</b> marks. Powers of numbers wrap around so wildly that the result looks random. That is what hides the message.</div>`,
   draw(p,ctx){drawClockMod(p,ctx,S.cl.x,S.cl.n,'Clock arithmetic');}},
  {title:'Step 5: a secret helper number, φ',
   text:()=>{const k=K();return `<p>Now the owner of p and q computes a helper number. It is called <b>φ</b> (say “phi”).</p>
   <p>φ counts how many numbers from 1 to N have <b>no common factor</b> with N. The picture shows them in <span style="color:var(--good)">green</span>. The grey ones share a factor (they are multiples of p or q).</p>
   ${eq(`φ = (p − 1) × (q − 1) = ${P()-1} × ${Q()-1} = <span class="g">${fmtN(k.phi)}</span>`)}
   <p>Only someone who knows <b>p and q</b> can write this shortcut. Everyone else would have to factor N first.</p>`;},
   tryIt:'change p or q. The green count always equals (p−1)(q−1).',
   ctl(el){setPQMax(LESSON_MAX);el.append(pqBox);},
   enter(){showOnly([cvMain,cvSearch,cvChart],[cvMain]);},
   more:()=>`We checked by brute force (gcd of every number with N): ${fmtN(countCoprime(K().N))} numbers are coprime to N, matching (p−1)(q−1) = ${fmtN(K().phi)}. This φ is Euler's totient function.`,
   draw(p,ctx){
     const N=K().N,pp=P(),qq=Q();
     const cell=Math.max(3,Math.floor(Math.sqrt((p.w-40)*(p.hh-120)/N))),cols=Math.floor((p.w-40)/cell);
     let green=0;
     for(let i=1;i<=N;i++){const g=gcd(i,N)===1;if(g)green++;ctx.fillStyle=g?'#2f9e5f':'#2a3652';const x=20+((i-1)%cols)*cell,y=60+Math.floor((i-1)/cols)*cell;ctx.fillRect(x,y,cell-1,cell-1);}
     text(ctx,`Numbers 1 … ${fmtN(N)}.  Green = no common factor with N: ${fmtN(green)} of them.`,20,28,'#e7ecf6',15,'left','600 15px system-ui');
     text(ctx,`grey = multiples of ${pp} or ${qq}`,20,44,'#9aa7c2',12.5);
   }},
  {title:'Step 6: choose e — half of the public key',
   text:()=>{const k=K();const bad=[];for(let c=3;c<40&&bad.length<1;c+=2)if(!k.validE.includes(c)&&gcd(c,k.phi)>1)bad.push(c);
     return `<p>Pick a small number <b>e</b> (the “encrypting number”). The rule: e and φ must share <b>no common factor</b> (their greatest common divisor is 1).</p>
     ${eq(`gcd(e, φ) = gcd(${k.e}, ${fmtN(k.phi)}) = <span class="g">1</span> ✓`)}
     ${bad.length?`<p class="dim">For example e = ${bad[0]} would NOT work here. gcd(${bad[0]}, ${fmtN(k.phi)}) = ${gcd(bad[0],k.phi)}.</p>`:''}
     <p>Your <b>public key</b> is the pair <b>(N, e)</b>. Publish it everywhere:</p>
     ${eq(`public key = (N, e) = (<span class="g">${fmtN(k.N)}</span>, <span class="g">${k.e}</span>)`)}`;},
   tryIt:'drag e. The slider only stops on numbers that are allowed.',
   ctl(el){el.append(eBox);},
   enter(){showOnly([cvMain,cvSearch,cvChart],[cvMain]);},
   draw(p,ctx){
     const k=K();text(ctx,'The public key (N, e) — safe to share with everyone',20,28,'#e7ecf6',15,'left','600 15px system-ui');
     const cx=p.w/2,cy=p.hh*0.38;poly(ctx,[[cx-190,cy-70],[cx+190,cy-70],[cx+190,cy+70],[cx-190,cy+70]],'#131b2d','#4ade80',2.5);
     text(ctx,'PUBLIC KEY',cx,cy-46,'#4ade80',13,'center','700 13px system-ui');
     text(ctx,`N = ${fmtN(k.N)}`,cx,cy-8,'#e7ecf6',26,'center','700 26px ui-monospace,Menlo,monospace');
     text(ctx,`e = ${k.e}`,cx,cy+34,'#e7ecf6',26,'center','700 26px ui-monospace,Menlo,monospace');
     text(ctx,'allowed values of e for this φ:',20,p.hh*0.66,'#9aa7c2',13);
     k.validE.slice(0,24).forEach((v,i)=>{const x=20+(i%12)*58,y=p.hh*0.66+30+Math.floor(i/12)*34;poly(ctx,[[x,y-13],[x+50,y-13],[x+50,y+13],[x,y+13]],v===k.e?'#2f9e5f':'#17213a',v===k.e?'#4ade80':'#2a3652',1.5);text(ctx,String(v),x+25,y,'#e7ecf6',14,'center');});
   }},
  {title:'Step 7: the private key d',
   text:()=>{const k=K(),prod=k.e*k.d,qt=Math.floor(prod/k.phi);return `<p>The private key is a number <b>d</b>. It is the partner of e. The rule uses clock arithmetic on a clock with <b>φ</b> marks:</p>
   ${eq(`e × d  mod  φ  =  1`)}
   ${eq(`${k.e} × ${fmtN(k.d)} = ${fmtN(prod)}<br>${fmtN(prod)} = ${qt} × ${fmtN(k.phi)} + <span class="g">1</span>  ✓`)}
   <p>Computing d is easy <b>if you know φ</b> (so, if you know p and q). Without φ you cannot get d.</p>
   ${eq(`private key = d = <span class="g">${fmtN(k.d)}</span>   (keep secret!)`)}`;},
   tryIt:'go back one step, change e, come back. d changes so that the remainder is always 1.',
   enter(){showOnly([cvMain,cvSearch,cvChart],[cvMain]);},
   more:`d is found with the “extended Euclidean algorithm”: a fast way to find the number that, multiplied by e, leaves remainder 1 on the φ-clock. It only needs e and φ.`,
   draw(p,ctx){
     const k=K();const cx=p.w/2;
     const card=(y,title,lines,col)=>{poly(ctx,[[cx-210,y],[cx+210,y],[cx+210,y+120],[cx-210,y+120]],'#131b2d',col,2.5);text(ctx,title,cx,y+22,col,13,'center','700 13px system-ui');lines.forEach((l,i)=>text(ctx,l,cx,y+56+i*34,'#e7ecf6',24,'center','700 24px ui-monospace,Menlo,monospace'));};
     card(p.hh*0.1,'PUBLIC KEY  (everyone sees this)',[`N = ${fmtN(k.N)}`,`e = ${k.e}`],'#4ade80');
     card(p.hh*0.5,'PRIVATE KEY  (only you)',[`d = ${fmtN(k.d)}`,`needs φ = ${fmtN(k.phi)}`],'#f87171');
     text(ctx,`check: ${k.e} × ${fmtN(k.d)} leaves remainder ${(k.e*k.d)%k.phi} on a clock of ${fmtN(k.phi)}`,cx,p.hh*0.5+150,'#9aa7c2',14,'center');
   }},
  {title:'Step 8: lock a number (encrypt)',
   text:()=>{const k=K(),pw=bigPow(S.m,k.e),c=modpowBig(S.m,k.e,k.N);return `<p>Turn your message into a number <b>m</b> (smaller than N). To <b>encrypt</b>, raise it to the power e, then keep only the remainder after dividing by N:</p>
   ${eq(`c = m<sup>e</sup> mod N`)}
   ${eq(`m = <span class="a">${S.m}</span><br>${S.m}<sup>${k.e}</sup> = ${pw.exact?fmtN(pw.str):`a number with ${pw.digits} digits`}<br>… mod ${fmtN(k.N)} = <span class="g">${c}</span>`)}
   <p>The scrambled number <b>c</b> is the <b>ciphertext</b>. Anyone can compute it, using only the public key.</p>`;},
   tryIt:'drag m. The ciphertext c jumps around with no pattern.',
   ctl(el){el.append(msgBox);},
   enter(){showOnly([cvMain,cvSearch,cvChart],[cvMain]);},
   draw(p,ctx){const k=K(),c=modpowBig(S.m,k.e,k.N);flowDraw(p,ctx,[['message m',String(S.m),'#5aa9ff'],[`m^${k.e} mod ${fmtN(k.N)}`,'public key (N, e)','#fbbf24'],['ciphertext c',String(c),'#f87171']]);}},
  {title:'Step 9: unlock it (decrypt)',
   quiz:{q:'An eavesdropper sees N, e and the ciphertext c. What are they missing?',opts:['The private number d (which needs p and q)','The length of the message','Nothing: they can decrypt it'],ans:0,good:'Right. d comes from \u03C6, and \u03C6 comes from p and q. Without factoring N they are stuck.',hint:'Look at the last three lines of this step.'},
   text:()=>{const k=K(),c=modpowBig(S.m,k.e,k.N),back=modpowBig(c,k.d,k.N),digs=Math.floor(k.d*Math.log10(Number(c)||2))+1;return `<p>To <b>decrypt</b>, use the private key d. Same recipe, different power:</p>
   ${eq(`m = c<sup>d</sup> mod N`)}
   ${eq(`c = <span class="a">${c}</span><br>${c}<sup>${fmtN(k.d)}</sup> has about ${fmtN(digs)} digits (we never write it out)<br>… mod ${fmtN(k.N)} = <span class="g">${back}</span>`)}
   <p>${back===BigInt(S.m)?`<span class="ok">The original message ${S.m} is back!</span>`:'Something is off.'} It works because of the φ-clock rule from step 7.</p>
   <p>Someone who only knows (N, e) would need d. To get d they need φ. To get φ they need p and q. That means <b>factoring N</b>.</p>`;},
   tryIt:'change m on the previous step, then return here. Decryption always returns your number.',
   enter(){showOnly([cvMain,cvSearch,cvChart],[cvMain]);},
   more:`The computer does this power quickly by repeated squaring while reducing mod N after every step, so the numbers never get big. That is “modular exponentiation”.`,
   draw(p,ctx){const k=K(),c=modpowBig(S.m,k.e,k.N),back=modpowBig(c,k.d,k.N);flowDraw(p,ctx,[['ciphertext c',String(c),'#f87171'],[`c^d mod ${fmtN(k.N)}`,'private key d','#4ade80'],['message m',String(back),'#5aa9ff']]);}},
  {title:'Summary: why this works — and its weak spot',
   text:`<p><b>The trapdoor:</b> knowing p and q lets you compute d, which unlocks the message. Everyone else would have to factor N.</p>
   <p><b>The weak spot:</b> Shor's algorithm on a large quantum computer factors quickly. So RSA (and elliptic curves, next) will need replacing. Lattices are a leading candidate.</p>
   <p>Now play with the numbers yourself, or try the <b>Lab</b> to encrypt a real word.</p>`,
   after:recapCard(['<b>Easy:</b> multiply p \u00D7 q to make N, and lock a message with the public key (N, e).','<b>Hard:</b> get p and q back from N when they have hundreds of digits.','<b>Catch:</b> a big quantum computer running Shor\u2019s algorithm would make this \u201Chard\u201D easy.'])+doorCard('rsa'),
   ctl(el){const r=div('');el.append(r);mkBtn(r,'Open the Playground',()=>setView('play'),'');mkBtn(r,'Open the Lab: encrypt a word →',()=>setView('lab'),'pri');
     const r2=div('');el.append(r2);mkBtn(r2,'Next tab: Elliptic curves →',()=>go('ecc'),'');},
   enter(){showOnly([cvMain,cvSearch,cvChart],[cvMain]);},
   draw(p,ctx){flowDraw(p,ctx,[['p, q (secret)',`${P()}, ${Q()}`,'#ff7ac6'],['N = p·q (public)',fmtN(P()*Q()),'#4ade80'],['factor N? hard…','(until Shor)','#f87171']]);}}
  ];
  function flowDraw(p,ctx,items){
    const n=items.length,w=p.w,y=p.hh*0.42,bw=Math.min(210,(w-80)/n-30);
    items.forEach((it,i)=>{const x=w*(i+0.5)/n;poly(ctx,[[x-bw/2,y-60],[x+bw/2,y-60],[x+bw/2,y+60],[x-bw/2,y+60]],'#131b2d',it[2],2.5);
      text(ctx,it[0],x,y-36,it[2],13,'center','700 13px system-ui');
      const big=it[1].length>10?16:it[1].length>7?22:30;text(ctx,it[1],x,y+8,'#e7ecf6',big,'center','700 '+big+'px ui-monospace,Menlo,monospace');
      if(i<n-1)arrow(ctx,x+bw/2+4,y,w*(i+1.5)/n-bw/2-6,y,'#5d6b8c',3,10);});
  }

  const lesson=new Lesson(boxL,steps,{key:'rsa',big:'Multiplying two primes is instant. Un-multiplying a huge number is practically impossible. RSA turns that one-way door into a lock.',onGo:()=>{setTimeout(()=>{main.resize();search.resize();chart.resize();},0);}});
  // "after" blocks
  const afterEl=div('');boxL.insertBefore(afterEl,lesson.nav);
  const oldRefresh=lesson.refresh.bind(lesson);
  lesson.refresh=function(){oldRefresh();const s=this.cur();const a=typeof s.after==='function'?s.after():s.after;afterEl.innerHTML=a||'';};

  /* ================= playground ================= */
  function fillPlay(){
    boxP.innerHTML='';setPQMax(primes.length-1);
    boxP.append(div('',`<h2>Playground</h2><p>Everything from the lesson in one place. Change anything and watch the numbers. <span class="dim">New here? The Lesson explains each part first.</span></p>`),pqBox,playKeys);
    boxP.append(h('h3',{},'Message'),msgBox,h('h3',{},'Try the factor hunt'),huntCtl,h('h3',{},'How the hunt explodes'),chartCtl);
    playInfo();
  }

  /* ================= lab ================= */
  const lab={reset(){clearInterval(S.lab.timer);S.lab={enc:null,dec:null,mode:'idle',idx:-1,timer:null,next:null};if(labNext)labNext.style.display='none';renderLab();main.redraw();}};
  let labTxt,labTbl,labMsg,labBtnE,labBtnD,labNote,labNext;
  function fillLab(){
    boxB.innerHTML='';
    setPQMax(primes.length-1);
    boxB.append(div('',`<h2>Lab: encrypt your own word</h2>
    <p>This uses the <b>p and q you picked</b>. We turn each letter into its ASCII number, lock it with the public key, then unlock it with the private key.</p>`),pqBox);
    labNote=div('');boxB.append(labNote);
    labTxt=mkTextInput(boxB,S.labText||'hello',v=>{S.labText=v;lab.reset();});
    const r=div('');boxB.append(r);
    labBtnE=mkBtn(r,'🔒 Encrypt',()=>labEncrypt(),'pri');labBtnD=mkBtn(r,'🔑 Decrypt',()=>labDecrypt(),'go');
    labNext=labSlowUI(boxB,()=>S.lab);labMsg=div('res');boxB.append(labMsg);labTbl=mkTable(['letter','number m','cipher c = m<sup>e</sup> mod N']);boxB.append(labTbl.el);
    boxB.append(div('card warn',`<b class="t">Why this “textbook” RSA is not secure</b>Every letter is locked on its own. So the <b>same letter always gives the same cipher number</b> (try “aaaa”). Anyone can count repeats and guess letters, like cracking a simple code. Real RSA adds random padding (OAEP) and only protects a short secret key, not a whole message.`));
    S.labText=S.labText||'hello';renderLab();
  }
  function labCheck(){const k=K();const ok=k.N>255;labNote.innerHTML=ok?`<div class="eq">public key (N, e) = (<span class="g">${fmtN(k.N)}</span>, <span class="g">${k.e}</span>) · private d = <span class="g">${fmtN(k.d)}</span></div>`:`<div class="card bad"><b class="t">N is too small</b>N = ${k.N}. Letters have numbers up to 255, so N must be bigger than 255. Move p or q up.</div>`;labBtnE.disabled=!ok||!labTxt.get();return ok;}
  function stepAnim(n,done){S.lab.idx=-1;labAnim(S.lab,n,i=>{S.lab.idx=i;renderLab();main.redraw();},420,()=>{renderLab();done&&done();},labNext);}
  function labEncrypt(){if(!labCheck())return;const str=labTxt.get();if(!str)return;S.lab.enc=rsaLabEncrypt(str,K());S.lab.dec=null;S.lab.mode='enc';stepAnim(str.length,()=>{renderLab();});}
  function labDecrypt(){if(!S.lab.enc){labMsg.innerHTML='<span class="no">Encrypt something first.</span>';return;}S.lab.dec=rsaLabDecrypt(S.lab.enc,K());S.lab.mode='dec';stepAnim(S.lab.enc.length,()=>{renderLab();});}
  function renderLab(){
    if(!labTbl)return;const L=S.lab;labCheck();
    labTbl.clear();
    const heads=L.mode==='dec'?['cipher c','c<sup>d</sup> mod N = m','letter']:['letter','number m','cipher c = m<sup>e</sup> mod N'];
    labTbl.tbl.rows[0].innerHTML=heads.map(x=>`<th>${x}</th>`).join('');
    if(L.mode==='idle'||!L.enc){labMsg.innerHTML='<span class="dim">Type a word, then press Encrypt.</span>';return;}
    const k=K();const upto=L.idx;
    L.enc.forEach((it,i)=>{if(i>upto)return;
      if(L.mode==='dec'){const d=L.dec[i];labTbl.add([it.c,`${it.c}<sup>${fmtN(k.d)}</sup> mod ${fmtN(k.N)} = ${d.m}`,`<b>${d.ch}</b>`],i===upto?'hl':'');}
      else labTbl.add([`<b>${it.ch===' '?'␣':it.ch}</b>`,it.m,`${it.m}<sup>${k.e}</sup> mod ${fmtN(k.N)} = <b>${it.c}</b>`],i===upto?'hl':'');});
    const finished=upto>=L.enc.length-1&&!L.timer;
    if(L.mode==='enc')labMsg.innerHTML=finished?`<b>Ciphertext:</b> <span class="mono">${L.enc.map(x=>x.c).join(' ')}</span>${dupNote(L.enc)}`:`Locking letter ${Math.min(upto+2,L.enc.length)} of ${L.enc.length} …`;
    else labMsg.innerHTML=finished?`<span class="ok">Recovered: “${L.dec.map(x=>x.ch).join('')}”</span> ${L.dec.map(x=>x.ch).join('')===L.enc.map(x=>x.ch).join('')?'— identical to the original.':''}`:`Unlocking letter ${Math.min(upto+2,L.enc.length)} of ${L.enc.length} …`;
  }
  function dupNote(enc){const seen={};let rep='';for(const it of enc){seen[it.ch]=(seen[it.ch]||0)+1;}for(const ch in seen)if(seen[ch]>1){const c=enc.find(x=>x.ch===ch).c;rep+=`<br>Notice: the letter “${ch}” appears ${seen[ch]}× and always becomes <b>${c}</b>. That repeat is a weakness.`;}return rep;}
  function drawLab(p,ctx){
    const L=S.lab,k=K();text(ctx,'Lab — per-letter textbook RSA',20,26,'#e7ecf6',15,'left','600 15px system-ui');
    text(ctx,`N = ${fmtN(k.N)}   e = ${k.e}   d = ${fmtN(k.d)}`,20,48,'#9aa7c2',13,'left','13px ui-monospace,Menlo,monospace');
    if(!L.enc){text(ctx,'Type a word and press Encrypt. Each letter becomes a number, then a scrambled number.',p.w/2,p.hh/2,'#9aa7c2',15,'center');return;}
    const n=L.enc.length,bw=Math.min(64,(p.w-40)/n-6),x0=(p.w-n*(bw+6))/2,y0=90;
    const col={};let ci=0;const pal=['#6ea8fe','#f472b6','#fbbf24','#34d399','#a78bfa','#fb923c','#22d3ee','#f87171'];
    L.enc.forEach((it,i)=>{if(!(it.ch in col))col[it.ch]=pal[ci++%pal.length];
      const x=x0+i*(bw+6),shown=i<=L.idx,cur=i===L.idx;
      poly(ctx,[[x,y0],[x+bw,y0],[x+bw,y0+150],[x,y0+150]],cur?'#233358':'#131b2d',shown?col[it.ch]:'#2a3652',cur?3:1.5);
      text(ctx,it.ch===' '?'␣':it.ch,x+bw/2,y0+24,shown?col[it.ch]:'#5d6b8c',22,'center','700 22px ui-monospace,Menlo,monospace');
      text(ctx,String(it.m),x+bw/2,y0+62,shown?'#e7ecf6':'#3a4764',15,'center','15px ui-monospace,Menlo,monospace');
      if(L.mode==='dec'){const d=L.dec[i];text(ctx,String(it.c),x+bw/2,y0+95,shown?'#fbbf24':'#3a4764',14,'center','14px ui-monospace,Menlo,monospace');text(ctx,shown?d.ch:'?',x+bw/2,y0+128,shown?'#4ade80':'#3a4764',22,'center','700 22px ui-monospace,Menlo,monospace');}
      else{text(ctx,shown?'↓':'',x+bw/2,y0+88,'#9aa7c2',16,'center');text(ctx,shown?String(it.c):'?',x+bw/2,y0+122,shown?col[it.ch]:'#3a4764',15,'center','700 15px ui-monospace,Menlo,monospace');}});
    text(ctx,'letter',x0-6,y0+24,'#5d6b8c',12,'right');text(ctx,'ASCII number',x0-6,y0+62,'#5d6b8c',12,'right');text(ctx,L.mode==='dec'?'cipher / letter':'cipher',x0-6,y0+110,'#5d6b8c',12,'right');
    if(L.idx>=0&&L.idx<n){const it=L.enc[L.idx];
      const y=y0+230;
      if(L.mode==='dec'){const d=L.dec[L.idx];flowMini(p,ctx,y,[[`cipher c`,String(it.c),'#f87171'],[`c^${fmtN(k.d)} mod ${fmtN(k.N)}`,'private d','#4ade80'],['number m',String(d.m),'#5aa9ff'],['letter',d.ch,'#4ade80']]);}
      else flowMini(p,ctx,y,[['letter',it.ch,'#e7ecf6'],['ASCII number m',String(it.m),'#5aa9ff'],[`m^${k.e} mod ${fmtN(k.N)}`,'public e, N','#fbbf24'],['cipher c',String(it.c),'#f87171']]);}
    text(ctx,'Same colour = same letter = same cipher number. That is the textbook-RSA weakness.',20,p.hh-22,'#9aa7c2',13);
  }
  function flowMini(p,ctx,y,items){const n=items.length,w=p.w,bw=Math.min(170,(w-60)/n-26);
    items.forEach((it,i)=>{const x=w*(i+0.5)/n;poly(ctx,[[x-bw/2,y],[x+bw/2,y],[x+bw/2,y+86],[x-bw/2,y+86]],'#131b2d',it[2],2.5);text(ctx,it[0],x,y+20,it[2],12,'center','700 12px system-ui');text(ctx,it[1],x,y+56,'#e7ecf6',it[1].length>8?17:26,'center','700 26px ui-monospace,Menlo,monospace');if(i<n-1)arrow(ctx,x+bw/2+4,y+43,w*(i+1.5)/n-bw/2-6,y+43,'#5d6b8c',2.5,9);});}

  /* ================= canvases ================= */
  const main=new Plot(cvMain,(p,ctx)=>{if(S.view==='lab')drawLab(p,ctx);else{const s=lesson.cur();s.draw&&s.draw(p,ctx);}},{pan:false,zoom:false});
  const search=new Plot(cvSearch,(p,ctx)=>{
    const W=p.w,Hh=p.hh,k=K(),N=k.N,H=S.hunt;
    const maxW=W-28;
    const y1=18+textWrap(ctx,`Hunting for a factor of N = ${fmtN(N)}`,18,18,'#e7ecf6',15,'left','600 15px system-ui',maxW);
    const y2=y1+4+textWrap(ctx,'Each square is a block of divisors to try (2, 3, 5, 7, 9, 11 …). Blue = already tried.',18,y1+4,'#9aa7c2',12.5,'left',null,maxW);
    const M=Math.max(1,Math.floor((Math.sqrt(N)+1)/2));
    const gx=18,gy=Math.max(64,y2+8),gw=W-36,gh=Math.max(60,Hh-gy-150);
    const cell=Math.max(8,Math.min(44,Math.sqrt(gw*gh/Math.min(M,1200)))),cols=Math.max(1,Math.floor(gw/cell)),rows=Math.max(1,Math.floor(gh/cell));
    const cells=Math.min(M,cols*rows),per=M/cells,done=H.tries/per,small=Math.min(P(),Q());
    const fcell=Math.min(cells-1,Math.floor((trialAttemptsForSmallestFactor(small)-1)/per));
    for(let i=0;i<cells;i++){const cx=gx+(i%cols)*cell,cy=gy+Math.floor(i/cols)*cell;
      ctx.fillStyle=i<done?((H.found!=null&&i===fcell)?'#4ade80':'#3b6fd0'):'#17213a';ctx.fillRect(cx+1,cy+1,cell-2,cell-2);
      if(H.found!=null&&i===fcell){ctx.strokeStyle='#4ade80';ctx.lineWidth=2;ctx.strokeRect(cx,cy,cell,cell);}}
    const ty=gy+Math.ceil(cells/cols)*cell+22;
    textWrap(ctx,`At most ${fmtN(M)} divisors to try. The smaller prime hides at attempt #${fmtN(trialAttemptsForSmallestFactor(small))}.`,18,ty,'#9aa7c2',12.5,'left',null,maxW);
    H.last.forEach((s,i)=>text(ctx,s,18,ty+24+i*17,i===H.last.length-1?(H.found!=null?'#4ade80':'#e7ecf6'):'#6e7b98',13,'left','13px ui-monospace,Menlo,monospace'));
    if(!H.last.length&&H.tries)text(ctx,`(too fast to list) testing ${H.d}`,18,ty+24,'#e7ecf6',13);
  },{pan:false,zoom:false});
  const chart=new Plot(cvChart,(p,ctx)=>{
    const W=p.w,Hh=p.hh,L=W<400?48:64,R=16,narrow=W<520,Bm=narrow?52:44,X1=4096;
    const titleH=textWrap(ctx,narrow?'Work needed to factor N  (left scale: number of zeros)':'Work needed to factor N — the left scale counts zeros (10¹⁰⁰ = a 1 followed by 100 zeros)',18,16,'#e7ecf6',13.5,'left','600 13.5px system-ui',W-28);
    const T=Math.max(narrow?48:34,16+titleH+4);
    const ymax=S.zoom?Math.ceil(log10GNFS(4096)*1.15/5)*5:650;
    const px=b=>L+b/X1*(W-L-R),py=v=>Hh-Bm-v/ymax*(Hh-T-Bm);
    const ystep=S.zoom?10:100;ctx.lineWidth=1;
    for(let v=0;v<=ymax;v+=ystep){ctx.strokeStyle='#1d2740';ctx.beginPath();ctx.moveTo(L,py(v));ctx.lineTo(W-R,py(v));ctx.stroke();text(ctx,'10'+sup(v),L-8,py(v),'#9aa7c2',12,'right');}
    for(const b of [512,1024,1536,2048,2560,3072,3584,4096]){ctx.strokeStyle='#1d2740';ctx.beginPath();ctx.moveTo(px(b),T);ctx.lineTo(px(b),Hh-Bm);ctx.stroke();text(ctx,b+'',px(b),Hh-Bm+14,'#9aa7c2',12,'center');}
    textWrap(ctx,narrow?'N in bits  (RSA-2048 = 2048 bits)':'size of N in bits  (RSA-2048 = 2048 bits ≈ 617 digits)',(L+W-R)/2,Hh-14,'#9aa7c2',12,'center',null,W-24);
    for(const [v,lab] of [[26.6,narrow?'≈10²⁷: age of the universe at 10⁹ tries/s':'≈10²⁷: 10⁹ attempts a second for the age of the universe'],[80,narrow?'≈10⁸⁰: atoms in the observable universe':'≈10⁸⁰: about the number of atoms in the observable universe']]){if(v>ymax)continue;ctx.strokeStyle='#5b3b3b';ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(L,py(v));ctx.lineTo(W-R,py(v));ctx.stroke();ctx.setLineDash([]);textWrap(ctx,lab,L+8,py(v)-9,'#b58b8b',11.5,'left',null,W-L-R-12);}
    const curve=(fn,color)=>{ctx.strokeStyle=color;ctx.lineWidth=2.6;ctx.beginPath();let first=true;for(let b=16;b<=4096;b+=16){const v=fn(b);if(v>ymax)break;first?ctx.moveTo(px(b),py(v)):ctx.lineTo(px(b),py(v));first=false;}ctx.stroke();};
    if(!S.zoom)curve(log10TrialAttempts,'#f87171');curve(log10GNFS,'#fbbf24');curve(log10Shor,'#4ade80');
    const bx=px(S.B);ctx.strokeStyle='#6ea8fe';ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(bx,T);ctx.lineTo(bx,Hh-Bm);ctx.stroke();ctx.setLineDash([]);
    const mark=(v,col)=>{if(v<=ymax)dot(ctx,bx,py(v),5,col,'#0b101c');};
    if(!S.zoom)mark(log10TrialAttempts(S.B),'#f87171');mark(log10GNFS(S.B),'#fbbf24');mark(log10Shor(S.B),'#4ade80');
    [['#f87171',narrow?'trial division':'trial division (try every divisor)'],['#fbbf24',narrow?'GNFS (best classical)':'GNFS, best normal-computer method (shape)'],['#4ade80',narrow?'Shor (quantum)':'Shor, on a quantum computer (shape)']].forEach(([c,s],i)=>{if(S.zoom&&i===0)return;ctx.fillStyle=c;ctx.fillRect(L+14,T+8+i*18,14,4);text(ctx,s,L+36,T+10+i*18,'#e7ecf6',12);});
  },{pan:false,zoom:false});

  /* ---------- By hand: worksheet + board ---------- */
  const handBoard=new Plot(cvH,(p,ctx)=>drawRsaHand(p,ctx),{pan:false,zoom:false});
  const hand=new HandSheet(boxH,{key:'rsa',big:'Every number in RSA is small enough for paper here. You do the arithmetic, the page checks it.',gen:hwRsa,build:hwRsaSteps,
    getPref:()=>({p:P(),q:Q(),m:S.m}),canUsePref:pf=>{const r=hwRsa(1,pf);return r.p===pf.p&&r.q===pf.q;},
    numsHtml:Pp=>`p = <b>${Pp.p}</b> &nbsp; q = <b>${Pp.q}</b> &nbsp; message m = <b>${Pp.m}</b>`,onGo:()=>handBoard.redraw(),onChange:()=>handBoard.redraw()});
  function drawRsaHand(p,ctx){
    const Pp=hand.P,cur=hand.lesson.i,W=p.w,H=p.hh,narrow=W<480;
    ctx.fillStyle='#0b101c';ctx.fillRect(0,0,W,H);
    text(ctx,'Your worksheet board',narrow?12:18,20,'#e7ecf6',narrow?13:15,'left');
    text(ctx,'Numbers appear here as you work them out.',narrow?12:18,38,'#9aa7c2',narrow?11:12.5,'left');
    const known=k=>hand.isDone(k)||cur>k;
    const gx=narrow?8:20,cw=Math.min(190,(W-(narrow?20:60))/2-gx/2),ch=narrow?60:54,x0=Math.max(narrow?8:16,(W-2*cw-gx)/2),y0=narrow?52:72,ls=narrow?10.5:12,ts=narrow?9:10.5;
    const chip=(label,val,tag,col,row,c,hl,isKnown)=>{
      const x=x0+c*(cw+gx),y=y0+row*(ch+12);
      ctx.fillStyle=hl?'#233358':'#131a2a';ctx.fillRect(x,y,cw,ch);
      ctx.strokeStyle=hl?'#6ea8fe':(isKnown?col:'#2a3652');ctx.lineWidth=hl?2.5:1.5;ctx.setLineDash(isKnown||hl?[]:[5,4]);ctx.strokeRect(x+.5,y+.5,cw-1,ch-1);ctx.setLineDash([]);
      text(ctx,label,x+8,y+15,'#9aa7c2',ls,'left');text(ctx,tag,x+cw-8,y+15,col,ts,'right','700 '+ts+'px system-ui');
      text(ctx,isKnown?String(val):'?',x+8,y+38,isKnown?'#e7ecf6':'#4a5878',narrow?18:22,'left','ui-monospace,monospace');};
    const E_='#f87171',B_='#6ea8fe';
    chip('prime p',Pp.p,'PRIVATE',E_,0,0,false,true);chip('prime q',Pp.q,'PRIVATE',E_,0,1,false,true);
    chip('N = p \u00D7 q',Pp.N,'PUBLIC',B_,1,0,cur===0,known(0));chip(narrow?'\u03C6 = (p\u22121)(q\u22121)':'\u03C6 = (p\u22121)(q\u22121)',Pp.phi,'PRIVATE',E_,1,1,cur===1,known(1));
    chip(narrow?'e  (gcd = 1)':'e (gcd(e, \u03C6) = 1)',Pp.e,'PUBLIC',B_,2,0,cur===2,known(2));chip(narrow?'d  (e\u00B7d \u2261 1)':'d (e\u00B7d mod \u03C6 = 1)',Pp.d,'PRIVATE',E_,2,1,cur===3,known(3));
    chip('message m',Pp.m,'ORIGINAL','#4ade80',3,0,cur===6,true);chip(narrow?'c = m^e mod N':'locked c = m^e mod N',Pp.c,'SENT','#fbbf24',3,1,cur===4||cur===5,known(4));
    if(cur===4||cur===5){
      const enc=cur===4,tr=enc?Pp.enc:Pp.dec,pre=enc?'e':'d',base=enc?Pp.m:Pp.c,y=y0+4*(ch+12)+6;
      text(ctx,`${base}^(2^i) mod ${Pp.N}`+(narrow?'':'  (repeated squaring)'),x0,y,'#e7ecf6',narrow?12:13,'left');
      const bw=Math.min(74,(W-2*x0)/tr.rows.length-6);
      tr.rows.forEach((r,i)=>{const x=x0+i*(bw+6),yy=y+14;const kn=i===0||hand.fieldKnown(cur,pre+'s'+i);
        ctx.fillStyle='#131a2a';ctx.fillRect(x,yy,bw,40);ctx.strokeStyle=kn?(r.bit?'#4ade80':'#6ea8fe'):'#2a3652';ctx.lineWidth=1.5;ctx.setLineDash(kn?[]:[4,3]);ctx.strokeRect(x+.5,yy+.5,bw-1,39);ctx.setLineDash([]);
        text(ctx,kn?String(r.sq):'?',x+bw/2,yy+14,kn?'#e7ecf6':'#4a5878',16,'center','ui-monospace,monospace');
        text(ctx,'bit '+r.bit,x+bw/2,yy+31,r.bit?'#4ade80':'#9aa7c2',11,'center');});
      if(narrow){text(ctx,'green boxes (bit 1) are multiplied together,',x0,y+68,'#9aa7c2',11,'left');text(ctx,'reducing mod '+Pp.N+' each time',x0,y+82,'#9aa7c2',11,'left');}
      else text(ctx,'green boxes (bit 1) are multiplied together, reducing mod '+Pp.N+' each time',x0,y+68,'#9aa7c2',12,'left');
    }
    if(cur===6&&hand.isDone(6))text(ctx,`\u2714 ${Pp.m} locked into ${Pp.c} and unlocked back to ${Pp.m}`,W/2,H-24,'#4ade80',narrow?13:15,'center');
  }
  function setView(v){
    S.view=v;viewSeg.set(v);
    boxL.style.display=v==='lesson'?'':'none';boxP.style.display=v==='play'?'':'none';boxB.style.display=v==='lab'?'':'none';boxH.style.display=v==='hand'?'':'none';cvH.style.display='none';
    if(v==='lesson'){lesson.go(lesson.i);}
    if(v==='play'){fillPlay();showOnly([cvMain,cvSearch,cvChart],[cvSearch,cvChart]);setTimeout(()=>{search.resize();chart.resize();},20);}
    if(v==='lab'){fillLab();showOnly([cvMain,cvSearch,cvChart],[cvMain]);setTimeout(()=>main.resize(),20);}
    if(v==='hand'){showOnly([cvMain,cvSearch,cvChart],[]);cvH.style.display='';hand.enter();setTimeout(()=>handBoard.resize(),20);}
    syncSliders();main.redraw();
  }
  changed();setView('lesson');
  root._setView=setView;root._lesson=lesson;root._hand=hand;
  root._resize=()=>{main.resize();search.resize();chart.resize();};
  root._state=S;root._rsaLab={enc:labEncrypt,dec:labDecrypt,get state(){return S.lab;},setText:t=>{S.labText=t;if(labTxt){labTxt.inp.value=t;}},K};
  setTimeout(()=>{measure();playInfo();lesson.refresh();},50);
}

