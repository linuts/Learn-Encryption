import { hwEcc, hwEccSteps } from '../hand-data.js';
import {
  ecAddFp,
  ecAddReal,
  ecMulFp,
  eccLabDecrypt,
  eccLabEncrypt,
  eccPickR,
  fpBestGenerator,
  fpPoints,
  fpSingular,
  mod,
  mulberry32,
} from '../math.js';
import { go } from '../router.js';
import {
  HandSheet,
  Lesson,
  Plot,
  cross,
  div,
  doorCard,
  dot,
  drawClockMod,
  h,
  hitRad,
  labAnim,
  labSlowUI,
  mkBtn,
  mkChk,
  mkSeg,
  mkSlider,
  mkTable,
  mkTextInput,
  pill,
  recapCard,
  regSlider,
  showOnly,
  syncSliders,
  text,
} from '../ui.js';

/* ================= TAB 2: Elliptic curves (lesson + playground + lab) ================= */
export function initECC(root){
  const FP_PRIMES=[11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71,73,79,83,89,97,101,103,107,109,113,127,131,137,139,149,151,157,163,167,173,179,181,191,193,197,199,211,223,227,229,233,239,241,251];
  const S={view:'lesson',a:-2,b:1,op:'none',xP:-1.2,sP:1,xQ:1.5,sQ:-1,k:5,step:5,hops:true,timer:null,cap:'',
    show:{line:true,third:true,flip:true},cl:{x:23,n:7},
    fp:{pi:FP_PRIMES.indexOf(97),a:3,b:2,k:23,gen:null,pts:[],att:{running:false,j:0,found:false,cur:null,timer:null},path:true},
    lab:{enc:null,dec:null,att:null,mode:'idle',stage:-1,timer:null,r:null,rng:mulberry32(31)}};
  const fp=S.fp;const P_=()=>FP_PRIMES[fp.pi];
  const fmtN=n=>Number(n).toLocaleString('en-US');

  const stage=h('div',{class:'stage'});
  const cvR=h('div',{class:'cv'}),cvF=h('div',{class:'cv'}),cvM=h('div',{class:'cv'}),cvH=h('div',{class:'cv'});cvH.style.display='none';
  stage.append(cvR,cvF,cvM,cvH);
  const hintR=h('div',{class:'hint hint-up',html:'drag P and Q · pan · pinch or +/− to zoom'});cvR.append(hintR);
  const panel=h('aside',{class:'panel'});root.append(stage,panel);
  const viewSeg=mkSeg(panel,[['lesson','Lesson'],['play','Playground'],['lab','Lab'],['hand','By hand']],'lesson',v=>setView(v));
  const boxL=div(''),boxP=div(''),boxB=div(''),boxH=div('');panel.append(boxL,boxP,boxB,boxH);

  /* ---------- real curve math ---------- */
  const f=x=>x*x*x+S.a*x+S.b;
  function snapX(x){if(f(x)>=0)return x;for(let d=0.005;d<10;d+=0.005){if(f(x-d)>=0)return x-d;if(f(x+d)>=0)return x+d;}return x;}
  const pt=(x,s)=>[x,s*Math.sqrt(Math.max(0,f(x)))];
  const getP=()=>pt(S.xP,S.sP),getQ=()=>S.op==='double'?getP():pt(S.xQ,S.sQ);
  function multiples(){const P=getP(),M=[P];for(let j=2;j<=S.k;j++){const prev=M[j-2];if(!prev)break;const r=ecAddReal(prev,P,S.a);M.push(r.pt);if(!r.pt)break;}return M;}
  const fmtPt=p=>p?`(${p[0].toFixed(2)}, ${p[1].toFixed(2)})`:'∞';

  /* ---------- movable controls ---------- */
  const abBox=div('');
  const sa=regSlider(mkSlider(abBox,{label:'a',min:-5,max:5,step:0.05,value:S.a,fmt:v=>v.toFixed(2),oninput:v=>{S.a=v;curveChanged();}}),()=>S.a);
  const sb=regSlider(mkSlider(abBox,{label:'b',min:-5,max:5,step:0.05,value:S.b,fmt:v=>v.toFixed(2),oninput:v=>{S.b=v;curveChanged();}}),()=>S.b);
  const singBox=div('res');abBox.append(singBox);
  const ptBox=h('details',{class:'more'},h('summary',{},'Move P and Q with sliders (or just drag them in the picture)')),ptIn=div('');ptBox.append(ptIn);
  const sxP=regSlider(mkSlider(ptIn,{label:'P: left–right',min:-4,max:6,step:0.01,value:S.xP,fmt:v=>v.toFixed(2),oninput:v=>{S.xP=snapX(v);syncSliders();refreshReal();}}),()=>S.xP);
  ptIn.append(mkBtn(null,'flip P up/down',()=>{S.sP=-S.sP;refreshReal();}));
  const qWrap=div('');ptIn.append(qWrap);
  const sxQ=regSlider(mkSlider(qWrap,{label:'Q: left–right',min:-4,max:6,step:0.01,value:S.xQ,fmt:v=>v.toFixed(2),oninput:v=>{S.xQ=snapX(v);syncSliders();refreshReal();}}),()=>S.xQ);
  qWrap.append(mkBtn(null,'flip Q up/down',()=>{S.sQ=-S.sQ;refreshReal();}));
  const kBox=div('');
  const sk=regSlider(mkSlider(kBox,{label:'k (how many times)',min:2,max:14,value:S.k,oninput:v=>{S.k=v;stopAnim();S.step=v;syncSliders();lesson.refresh();refreshReal();}}),()=>S.k);
  const kb=div('');kBox.append(kb);
  mkBtn(kb,'▶ Animate the additions',()=>playAnim(),'pri');mkBtn(kb,'Step ▸',()=>{stopAnim();if(S.step>=S.k)S.step=1;else S.step++;lesson.refresh();refreshReal();});mkBtn(kb,'↺',()=>{stopAnim();S.step=1;lesson.refresh();refreshReal();});
  const counter=div('big');kBox.append(counter);

  function curveChanged(){S.xP=snapX(S.xP);S.xQ=snapX(S.xQ);syncSliders();refreshReal();}
  function stopAnim(){if(S.timer){clearInterval(S.timer);S.timer=null;}}
  function playAnim(){stopAnim();S.step=1;refreshReal();lesson.refresh();S.timer=setInterval(()=>{if(S.step>=S.k){stopAnim();return;}S.step++;refreshReal();lesson.refresh();},900);}
  function refreshReal(){
    const disc=4*S.a**3+27*S.b**2;
    singBox.innerHTML=Math.abs(disc)<0.25?`<span class="no">⚠ This curve is pinched (it has a sharp point or crosses itself). The rules break. Move a or b.</span>`:`<span class="dim">Good curve (${disc<0?'two pieces':'one piece'}).</span>`;
    qWrap.style.display=S.op==='add'||S.op==='none'?'':'none';
    const M=multiples();counter.innerHTML=`${Math.min(S.step,M.length)}·P <small>of ${S.k}</small>`;
    realPlot.redraw();
  }

  /* ---------- finite field ---------- */
  const fpBox=div(''),fpkBox=div(''),attBox=div('');
  const sfp=regSlider(mkSlider(fpBox,{label:'clock size <b>p</b>',min:0,max:FP_PRIMES.length-1,value:fp.pi,fmt:i=>FP_PRIMES[i],oninput:i=>{fp.pi=i;fpChanged();fitFp();}}),()=>fp.pi);
  const sfa=regSlider(mkSlider(fpBox,{label:'curve a',min:0,max:96,value:fp.a,oninput:v=>{fp.a=v;fpChanged();}}),()=>fp.a);
  const sfb=regSlider(mkSlider(fpBox,{label:'curve b',min:0,max:96,value:fp.b,oninput:v=>{fp.b=v;fpChanged();}}),()=>fp.b);
  const fpInfo=div('kv');fpBox.append(fpInfo);
  const sfk=regSlider(mkSlider(fpkBox,{label:'secret <b>k</b>',min:1,max:96,value:fp.k,oninput:v=>{fp.k=v;stopAtt();lab.reset(true);fpRefresh();}}),()=>fp.k);
  const fpKey=div('card');fpkBox.append(fpKey);
  const bAtt=mkBtn(null,'▶ Attacker: try 1·G, 2·G, 3·G …',()=>startAtt(),'pri');
  const attOut=div('res');attBox.append(bAtt,mkBtn(null,'↺',()=>{stopAtt();fpRefresh();}),attOut);
  function fpChanged(){
    const p=P_();sfa.setRange(0,p-1);sfb.setRange(0,p-1);fp.a=Math.min(fp.a,p-1);fp.b=Math.min(fp.b,p-1);
    stopAtt();lab.reset(true);fpRecompute();
  }
  function fpRecompute(){
    const p=P_();
    if(fpSingular(fp.a,fp.b,p)){fp.gen=null;fp.pts=[];}
    else{fp.pts=fpPoints(fp.a,fp.b,p);fp.gen=fpBestGenerator(fp.a,fp.b,p);}
    if(fp.gen){const mx=Math.max(1,fp.gen.order-1);sfk.setRange(1,mx);fp.k=Math.min(fp.k,mx);}
    syncSliders();fpRefresh();
  }
  const fpQ=()=>ecMulFp(fp.k,fp.gen.G,fp.a,P_());
  function fpRefresh(){
    const p=P_();
    if(!fp.gen){fpInfo.innerHTML=`<span>status</span><span class="no">pinched curve — change a or b</span>`;fpKey.innerHTML='';attOut.innerHTML='';fpPlot.redraw();lesson.refresh();return;}
    const g=fp.gen;
    fpInfo.innerHTML=`<span>curve</span><span>y² = x³ + ${fp.a}x + ${fp.b} (mod ${p})</span><span>dots on the curve</span><span>${g.npts} (+ one special point ∞)</span><span>base point G</span><span>(${g.G[0]}, ${g.G[1]}) — repeating it ${g.order} times returns to ∞</span>`;
    const r=fpQ(),Q=r.pt;
    fpKey.innerHTML=`<b class="t">Your key pair</b><b>Private</b> k = ${fp.k}<br><b>Public</b> Q = k·G = <b style="color:var(--good)">${Q?`(${Q[0]}, ${Q[1]})`:'∞'}</b><br><span class="dim">The computer finds kG with “double-and-add” in only ${r.ops.length} steps (${r.ops.join(', ')}). For a 256-bit k it needs a few hundred steps, not 2²⁵⁶.</span>`;
    if(!fp.att.running&&!fp.att.found&&!fp.att.j)attOut.innerHTML=`<span class="dim">The attacker sees G and Q only. They must test 1·G, 2·G, 3·G … until they hit Q.</span>`;
    fpPlot.redraw();lesson.refresh();
  }
  function stopAtt(){const A=fp.att;if(A.timer){clearInterval(A.timer);}fp.att={running:false,j:0,found:false,cur:null,timer:null};attOut.innerHTML='';bAtt.disabled=false;}
  function startAtt(){
    if(!fp.gen)return;stopAtt();const A=fp.att;A.running=true;bAtt.disabled=true;const p=P_(),Q=fpQ().pt;
    A.timer=setInterval(()=>{
      const batch=fp.gen.order>60?3:1;
      for(let i=0;i<batch&&!A.found;i++){A.j++;A.cur=ecMulFp(A.j,fp.gen.G,fp.a,p).pt;if(A.cur&&Q&&A.cur[0]===Q[0]&&A.cur[1]===Q[1])A.found=true;}
      attOut.innerHTML=A.found?`<span class="ok">Found k = ${A.j} after ${A.j} tries.</span> This group has only ${fp.gen.order} elements, so on average about ${Math.round(fp.gen.order/2)} tries. A real curve has about 2²⁵⁶ ≈ 10⁷⁷ elements.`:`tries so far: ${A.j} · testing ${A.j}·G = ${A.cur?`(${A.cur[0]}, ${A.cur[1]})`:'∞'}`;
      if(A.found||A.j>=fp.gen.order){clearInterval(A.timer);A.timer=null;A.running=false;bAtt.disabled=false;}
      fpPlot.redraw();lesson.refresh();
    },110);
  }

  /* ================= lesson ================= */
  const eq=s=>`<div class="eq">${s}</div>`;
  const setShow=(l,t,fl,cap)=>{S.show={line:l,third:t,flip:fl};S.cap=cap||'';};
  const goReal=(op)=>{S.op=op;stopAnim();showOnly([cvR,cvF,cvM],[cvR]);realPlot.resize();refreshReal();};
  const steps=[
  {title:'Why curves? A made-up kind of adding',
   why:'Same one-way-door idea as Diffie\u2013Hellman and RSA, but with much shorter keys. That is why phones and browsers use curves.',
   text:`<p>Remember the <a href="#dh-lesson-5">Diffie\u2013Hellman</a> dance? Two strangers each hop around a <b>clock</b> and swap their landing spots. Elliptic curves are <b>the same dance, but hopping on a curve instead of a clock</b>. It is called <b>ECDH</b>, and today\u2019s <b>X25519</b> is one. RSA hid secrets in <b>multiplying numbers</b>; curves hide them in <b>adding points</b>.</p>
   <p>The picture is a <b>curve</b>. P and Q are two points on it. Normal adding is 2 + 3 = 5. But what would “P + Q” even mean for two dots on a curve?</p>
   <p>Mathematicians <b>invented a rule</b>. It is not normal adding. It uses a ruler. The next three steps show it.</p>`,
   tryIt:'drag the blue dot P and the pink dot Q along the curve.',
   enter(){goReal('none');setShow(false,false,false,'Two points on a curve: P and Q');},
   draw:null},
  {title:'The curve itself',
   text:`<p>The curve has a simple recipe. Every dot (x, y) on it satisfies:</p>
   ${eq('y² = x³ + a·x + b')}
   <p>The numbers <b>a</b> and <b>b</b> choose the shape. Different a and b give different curves.</p>`,
   tryIt:'move a and b. Watch the shape change. Some settings make a sharp point — those are not allowed.',
   ctl(el){el.append(abBox);},
   enter(){goReal('none');setShow(false,false,false,'The curve y² = x³ + ax + b');},
   more:'These curves are called “elliptic” for historical reasons. They are not ellipses. The recipe above is called the Weierstrass form.'},
  {title:'The rule, part 1: draw a line',
   text:`<p>To add P and Q, <b>first draw a straight line through them</b>. Extend it in both directions.</p>
   <p>The amber line in the picture is that line. That's all for now.</p>`,
   tryIt:'move P and Q. See how the line follows them.',
   ctl(el){ptBox.open=false;el.append(ptBox);},
   enter(){goReal('add');setShow(true,false,false,'① line through P and Q');}},
  {title:'The rule, part 2: the third crossing',
   text:`<p>A straight line meets this kind of curve in <b>three</b> places. Two of them are P and Q.</p>
   <p>Find the <b>third crossing</b>. It is the hollow circle in the picture.</p>`,
   tryIt:'move P or Q. The third crossing always exists (unless the line is straight up and down).',
   ctl(el){ptBox.open=false;el.append(ptBox);},
   enter(){goReal('add');setShow(true,true,false,'② the line hits the curve a third time');}},
  {title:'The rule, part 3: flip it over',
   quiz:{q:'Is P + Q found by adding the two points\u2019 coordinates?',opts:['Yes: add the x\u2019s and add the y\u2019s','No: it is the line, third crossing, flip rule'],ans:1,good:'Right. \u201CAdding\u201D here is a made-up rule that uses a line, a third crossing and a flip.',hint:'Compare P, Q and P + Q in the box above.'},
   text:()=>{const r=ecAddReal(getP(),getQ(),S.a);return `<p>Now <b>flip the third crossing over the x-axis</b> (up becomes down, down becomes up).</p>
   <p>The flipped point is the answer. We write it <b>P + Q</b>.</p>
   ${r.pt?eq(`P = ${fmtPt(getP())}<br>Q = ${fmtPt(getQ())}<br>P + Q = <span class="g">${fmtPt(r.pt)}</span>`):eq('The line is vertical, so P + Q = ∞, a special “zero” point.')}`;},
   tryIt:'press “Replay the rule” to watch all three parts, then move P and Q.',
   ctl(el){ptBox.open=false;el.append(ptBox);const r=div('');el.append(r);mkBtn(r,'▶ Replay the rule',()=>replayRule(),'pri');},
   enter(){goReal('add');setShow(true,true,true,'③ flip over the x-axis: that is P + Q');},
   more:'The reason for the flip: it makes the rule behave nicely. Adding in any order gives the same result, and every point has an opposite.'},
  {title:'Adding a point to itself: doubling',
   text:()=>{const r=ecAddReal(getP(),getP(),S.a);return `<p>What is P + P? There is only one point, so we cannot draw a line “through two points”.</p>
   <p>Instead we use the <b>tangent</b>: the line that just touches the curve at P. Then do the same two steps: find the third crossing, flip it.</p>
   ${r.pt?eq(`2P = P + P = <span class="g">${fmtPt(r.pt)}</span>`):''}`;},
   tryIt:'drag P around. The tangent line turns with it.',
   ctl(el){ptBox.open=false;el.append(ptBox);},
   enter(){goReal('double');setShow(true,true,true,'tangent at P → third crossing → flip = 2P');}},
  {title:'Adding again and again: k·P',
   text:()=>{const M=multiples(),j=Math.min(S.step,M.length);return `<p>Keep adding P to the result: P, 2P, 3P, 4P … Each hop uses the same three-part rule.</p>
   <p>We write the result after <b>k</b> additions as <b>k·P</b>. It is “P added k times”.</p>
   <p>Now at <b>${j}·P = ${fmtPt(M[j-1])}</b>${M.length<S.k&&j===M.length?' (the chain hit ∞)':''}.</p>`;},
   tryIt:'press Animate and watch the dot hop. Then change k.',
   ctl(el){ptBox.open=false;el.append(ptBox,kBox);},
   enter(){goReal('mult');S.step=S.k;S.hops=true;setShow(true,true,true,'');},
   more:'Each hop is one chord-and-flip. After the 5th hop the line drawn is from 4P and P, and so on.'},
  {title:'The secret multiplier: private and public keys',
   text:()=>{const M=multiples();return `<p>Here is the idea for secret keys.</p>
   <ul><li>Choose a <b>secret whole number k</b>. This is your <b>private key</b>.</li>
   <li>Compute <b>Q = k·P</b>. This point is your <b>public key</b>.</li></ul>
   ${eq(`P = ${fmtPt(M[0])}<br>k = <span class="a">${S.k}</span>  (secret)<br>k·P = <span class="g">${fmtPt(M[Math.min(S.k,M.length)-1])}</span>  (public)`)}
   <p>Anyone can know P and Q. Nobody learns k. (This is the Diffie\u2013Hellman exchange with curve hops: Alice publishes a\u00B7G, Bob publishes b\u00B7G, and both reach (a\u00D7b)\u00B7G.)</p>`;},
   tryIt:'change k and watch the public point kP move.',
   ctl(el){el.append(kBox);},
   enter(){goReal('mult');S.step=S.k;S.hops=true;setShow(true,true,true,'');}},
  {title:'Why going backwards is hard',
   quiz:{q:'The attacker knows P and k\u00B7P. Can they just \u201Cdivide\u201D k\u00B7P by P to get k?',opts:['Yes, division works on points','No. There is no easy division of points, so they must try 2P, 3P, 4P \u2026'],ans:1,good:'Right. Going forward is quick (hop k times). Going back means trying hop after hop.',hint:'Remember how the end point looked when the hops were hidden.'},
   text:()=>`<p>An attacker sees only P and the public point k·P. They want the secret k: <b>how many hops were taken?</b></p>
   <p>Press the button to hide the hops. Without the hops, the end point looks like a random spot on the curve. The only way to find k is to try 2P, 3P, 4P … and compare.</p>
   <p>This puzzle is called the <b>discrete logarithm problem</b>.</p>`,
   tryIt:'toggle the hops on and off. Can you guess k from the end point alone?',
   ctl(el){el.append(kBox);mkChk(el,'Show the hops (the secret)',S.hops,v=>{S.hops=v;realPlot.redraw();});},
   enter(){goReal('mult');S.step=S.k;S.hops=false;setShow(true,true,true,'what the attacker sees: only P and kP');},
   leave(){S.hops=true;}},
  {title:'Detour: clock numbers (mod p) again',
   why:'Whole numbers on a clock are exact. Computers never round them, so every computer gets the same answer.',
   text:()=>`<p>Real systems do not use smooth curves with decimals. Computers round decimals, and attackers could exploit that.</p>
   <p>Instead they use <b>whole numbers on a clock</b>. You met this on the <a href="#clock-lesson-1">Clock tab</a>: <b>mod</b> means “go around the clock and keep where you land”.</p>
   ${eq(`${S.cl.x} mod ${S.cl.n} = <span class="g">${S.cl.x%S.cl.n}</span>`)}
   <p>For curves the clock has <b>p</b> marks, where p is a prime. Every x and y is a whole number from 0 to p − 1.</p>`,
   tryIt:'drag the sliders and watch the hand wrap around.',
   ctl(el){mkSlider(el,{label:'the number',min:0,max:60,value:S.cl.x,oninput:v=>{S.cl.x=v;lesson.refresh();clockPlot.redraw();}});mkSlider(el,{label:'clock size p',min:2,max:23,value:S.cl.n,oninput:v=>{S.cl.n=v;lesson.refresh();clockPlot.redraw();}});},
   enter(){showOnly([cvR,cvF,cvM],[cvM]);clockPlot.resize();}},
  {title:'The curve on a clock: a scatter of dots',
   text:()=>`<p>Use the same recipe y² = x³ + ax + b, but only allow whole-number x and y, and do all the maths mod p.</p>
   <p>The smooth curve <b>shatters into scattered dots</b>. Each dot is a point of the curve mod p. This one has <b>${fp.gen?fp.gen.npts:'?'} dots</b>.</p>
   <p>The chord-and-flip rule still works — as arithmetic. You just cannot draw it with a ruler any more.</p>`,
   tryIt:'change the clock size p. More dots appear as p grows.',
   ctl(el){el.append(fpBox);sfp.setRange(0,FP_PRIMES.indexOf(127));},
   enter(){S.fpShowPath=false;showOnly([cvR,cvF,cvM],[cvF]);fpPlot.resize();fitFp();fpRecompute();},
   leave(){S.fpShowPath=true;sfp.setRange(0,FP_PRIMES.length-1);}},
  {title:'Pick a base point G, a secret k, a public key',
   text:()=>{const Q=fp.gen?fpQ().pt:null;return `<p>Now the real recipe. Everyone agrees on a starting dot <b>G</b> (the “base point”).</p>
   <ul><li>Your secret: a whole number <b>k</b>.</li><li>Your public key: <b>Q = k·G</b> — hop from G, k times.</li></ul>
   ${fp.gen?eq(`G = (${fp.gen.G[0]}, ${fp.gen.G[1]})<br>k = <span class="a">${fp.k}</span>  (secret)<br>Q = k·G = <span class="g">${Q?`(${Q[0]}, ${Q[1]})`:'∞'}</span>  (public)`):'<p class="no">This curve is pinched. Pick another a or b in the Playground.</p>'}
   <p>The coloured lines show the hops G → 2G → 3G … Look how they jump all over the place. There is no pattern to follow backwards.</p>`;},
   tryIt:'drag k. The final green dot jumps unpredictably.',
   ctl(el){el.append(fpkBox);},
   enter(){S.fpShowPath=true;showOnly([cvR,cvF,cvM],[cvF]);fpPlot.resize();fitFp();fpRecompute();}},
  {title:'The attacker tries every possibility',
   text:()=>`<p>The attacker knows G and your public Q. To find k they test <b>1·G, 2·G, 3·G …</b> until one equals Q.</p>
   <p>Press the button. In this toy the group is tiny, so the attacker wins fast.</p>
   <p>Real curves have a group of about <b>2²⁵⁶</b> elements. That is roughly 10⁷⁷ — impossible to try one by one.</p>`,
   tryIt:'press the red-dot hunt. Count the tries. Then raise the clock size p in the Playground to see it grow.',
   ctl(el){el.append(attBox);},
   enter(){S.fpShowPath=false;showOnly([cvR,cvF,cvM],[cvF]);fpPlot.resize();fitFp();},
   more:'Clever attackers (Pollard’s rho) need only about √(group size) steps, about 2¹²⁸ for a 256-bit curve. Still impossible. That is why 256-bit keys match RSA-3072.'},
  {title:'Summary — and the quantum catch',
   text:`<p>Elliptic-curve keys are small (32 bytes) compared with RSA (256 bytes). That is why phones and browsers love them.</p>
   <p><b>But</b> Shor's algorithm also solves this hidden-multiplier problem on a large quantum computer. Published estimates suggest a 256-bit curve needs even <i>fewer</i> quantum resources than RSA-2048. So we need something new: lattices, next tab.</p>`,
   after:recapCard(['\u201CAdding\u201D points is a made-up rule: line, third crossing, flip.','<b>Easy:</b> hop k times to get Q = k\u00B7G. <b>Hard:</b> from G and Q, recover k.','<b>Catch:</b> Shor\u2019s algorithm breaks this door too, on a big quantum computer.'])+doorCard('ecc'),
   ctl(el){const r=div('');el.append(r);mkBtn(r,'Open the Playground',()=>setView('play'));mkBtn(r,'Open the Lab: encrypt a word →',()=>setView('lab'),'pri');const r2=div('');el.append(r2);mkBtn(r2,'Next tab: Lattices →',()=>go('lattice'));},
   enter(){S.fpShowPath=true;showOnly([cvR,cvF,cvM],[cvF]);fpPlot.resize();fitFp();}}
  ];
  const lesson=new Lesson(boxL,steps,{key:'ecc',big:'Hopping a point k times along a curve is quick. Working out k from where you landed is practically impossible. That one-way door is the lock.',onGo:()=>{setTimeout(()=>{realPlot.resize();fpPlot.resize();clockPlot.resize();},0);}});
  const afterEl=div('');boxL.insertBefore(afterEl,lesson.nav);
  const oldRefresh=lesson.refresh.bind(lesson);
  lesson.refresh=function(){oldRefresh();const s=this.cur();const a=typeof s.after==='function'?s.after():s.after;afterEl.innerHTML=a||'';};
  function replayRule(){
    stopAnim();if(S.rp)S.rp.forEach(clearTimeout);S.show={line:false,third:false,flip:false};S.cap='Let us add P and Q …';realPlot.redraw();
    S.rp=[setTimeout(()=>{S.show={line:true,third:false,flip:false};S.cap='① line through P and Q';realPlot.redraw();},900),
      setTimeout(()=>{S.show={line:true,third:true,flip:false};S.cap='② the third crossing';realPlot.redraw();},2400),
      setTimeout(()=>{S.show={line:true,third:true,flip:true};S.cap='③ flip it: this is P + Q';realPlot.redraw();},3900)];
  }

  /* ================= playground ================= */
  const opSeg=mkSeg(div(''),[['add','P + Q'],['double','2P'],['mult','k · P']],'add',o=>{S.op=o;stopAnim();if(o==='mult')S.step=S.k;setShow(true,true,true,'');playFill();refreshReal();});
  const subSeg=mkSeg(div(''),[['real','Real curve (pictures)'],['fp','Mod p (real crypto setting)']],'real',m=>{S.sub=m;playFill();});
  S.sub='real';
  function playFill(){
    boxP.innerHTML='';
    boxP.append(div('',`<h2>Playground</h2><p>Free play with everything. Pick a view. <span class="dim">New here? The Lesson explains each part first.</span></p>`),subSeg.el);
    if(S.sub==='real'){
      showOnly([cvR,cvF,cvM],[cvR]);setTimeout(()=>realPlot.resize(),10);
      if(S.op==='none')S.op='add';opSeg.set(S.op);setShow(true,true,true,'');S.hops=true;
      ptBox.open=true;boxP.append(h('h3',{},'The curve'),abBox,h('h3',{},'The operation'),opSeg.el,ptBox,kBox);S.fpShowPath=false;
      qWrap.style.display=S.op==='add'?'':'none';kBox.style.display=S.op==='mult'?'':'none';
      const rd=div('card');boxP.append(rd);S.rd=rd;realReadout();
    }else{
      showOnly([cvR,cvF,cvM],[cvF]);setTimeout(()=>{fpPlot.resize();fitFp();},10);S.fpShowPath=true;
      boxP.append(h('h3',{},'The curve mod p'),fpBox,h('h3',{},'Key pair'),fpkBox,h('h3',{},'Attacker'),attBox);fpRecompute();
    }
  }
  function realReadout(){
    if(!S.rd)return;const P=getP();let html='';
    if(S.op==='mult'){const M=multiples(),j=Math.min(S.step,M.length);html=`<b class="t">k·P</b>${M.slice(0,j).map((p,i)=>`${i+1}P = ${fmtPt(p)}`).join('<br>')}`;}
    else{const r=ecAddReal(P,getQ(),S.a);html=r.kind==='vertical'?'The line is vertical, so the result is ∞.':`<b class="t">${S.op==='add'?'P + Q':'2P'}</b>slope = ${r.lam.toFixed(3)}<br>third crossing ${fmtPt(r.third)}<br>flip → <b style="color:var(--good)">${fmtPt(r.pt)}</b>`;}
    S.rd.innerHTML=html;
  }

  /* ================= lab ================= */
  const lab={reset(quiet){clearInterval(S.lab.timer);S.lab={enc:null,dec:null,att:null,mode:'idle',stage:-1,timer:null,next:null,r:null,rng:S.lab.rng};if(labNext)labNext.style.display='none';if(!quiet||S.view==='lab'){renderLab();fpPlot.redraw();}}};
  let labTxt,labTbl,labMsg,labBtnE,labBtnD,labBtnA,labNext;
  function fillLab(){
    boxB.innerHTML='';
    boxB.append(div('',`<h2>Lab: encrypt your own word</h2><p>This uses the <b>curve, clock size p, base point G and secret k</b> you chose. The method is a toy version of “EC-ElGamal / ECIES”.</p>`),fpBox,fpkBox);
    boxB.append(div('card analogy',`<b class="t">The recipe</b>1. <b>You</b> publish Q = k·G.<br>2. The <b>sender</b> picks a random number r and sends <b>R = r·G</b>.<br>3. The sender computes the shared point <b>S = r·Q</b>. Its x-coordinate is a mask.<br>4. Each letter: <b>cipher = (letter number + mask) mod 256</b>.<br>5. <b>You</b> compute S = k·R. Same point! Remove the mask.`));
    S.labText=S.labText||'hello';labTxt=mkTextInput(boxB,S.labText,v=>{S.labText=v;lab.reset();});
    const r=div('');boxB.append(r);
    labBtnE=mkBtn(r,'🔒 Encrypt',()=>labEncrypt(),'pri');labBtnD=mkBtn(r,'🔑 Decrypt',()=>labDecrypt(),'go');labBtnA=mkBtn(r,'😈 Attacker guesses k',()=>labAttack(),'bad');
    labNext=labSlowUI(boxB,()=>S.lab);labMsg=div('');boxB.append(labMsg);labTbl=mkTable(['letter','number m','mask (S.x)','cipher c']);boxB.append(labTbl.el);
    boxB.append(div('card warn',`<b class="t">Toy only</b>Real ECIES makes a fresh mask for every letter using a hash function. Here the mask is the same for the whole message, so repeated letters give repeated ciphers. The small clock p also limits how random the mask is.`));
    renderLab();
  }
  function labGuard(){if(!fp.gen){labMsg.innerHTML='<div class="card bad">This curve is pinched. Change a or b.</div>';return false;}return true;}
  function stageAnim(total,done){S.lab.stage=-1;labAnim(S.lab,total,i=>{S.lab.stage=i;renderLab();fpPlot.redraw();},650,()=>{renderLab();fpPlot.redraw();done&&done();},labNext);}
  function labEncrypt(){
    if(!labGuard())return;const str=labTxt.get();if(!str)return;const p=P_();
    const r=eccPickR(S.lab.rng,fp.gen.G,fp.gen.order,fpQ().pt,fp.a,p);
    const enc=eccLabEncrypt(str,fp.a,p,fp.gen.G,fp.k,r);if(!enc){labMsg.innerHTML='<span class="no">Unlucky r. Try again.</span>';return;}
    S.lab.enc=enc;S.lab.dec=null;S.lab.att=null;S.lab.mode='enc';stageAnim(3+str.length);
  }
  function labDecrypt(){if(!S.lab.enc){labMsg.innerHTML='<span class="no">Encrypt something first.</span>';return;}
    S.lab.dec=eccLabDecrypt(S.lab.enc,fp.a,P_(),fp.k);S.lab.mode='dec';stageAnim(2+S.lab.enc.items.length);}
  function labAttack(){if(!S.lab.enc){labMsg.innerHTML='<span class="no">Encrypt something first.</span>';return;}clearInterval(S.lab.timer);S.lab.timer=null;S.lab.next=null;if(labNext)labNext.style.display='none';
    let kk;do{kk=1+Math.floor(S.lab.rng()*(fp.gen.order-1));}while(kk===fp.k&&fp.gen.order>2);
    S.lab.att={k:kk,res:eccLabDecrypt(S.lab.enc,fp.a,P_(),kk)};S.lab.mode='att';S.lab.stage=S.lab.enc.items.length+2;renderLab();fpPlot.redraw();}
  function renderLab(){
    if(!labTbl)return;const L=S.lab;labTbl.clear();
    const Q=fp.gen?fpQ().pt:null;
    const hd=L.mode==='dec'?['cipher c','− mask','letter']:L.mode==='att'?['cipher c','wrong mask','garbled']:['letter','number m','mask (S.x)','cipher c = (m+mask) mod 256'];
    labTbl.tbl.rows[0].innerHTML=hd.map(x=>`<th>${x}</th>`).join('');
    if(!L.enc){labMsg.innerHTML='<span class="dim">Type a word, then press Encrypt. Public key Q = '+(Q?`(${Q[0]}, ${Q[1]})`:'∞')+'.</span>';return;}
    const E=L.enc,st=L.stage,n=E.items.length;
    let msg='';
    if(L.mode==='att'){const a=L.att;msg=`The attacker does not know k, so they guess k′ = ${a.k} (the real k is ${fp.k}). They compute a wrong point S′ = ${a.res.S?`(${a.res.S[0]}, ${a.res.S[1]})`:'∞'} and a wrong mask.<br><span class="no">They read: “${a.res.items.map(x=>x.ch).join('')}”</span> instead of “${E.items.map(x=>x.ch).join('')}”.`;
      E.items.forEach((it,i)=>labTbl.add([it.c,a.res.items[i].mask,`<b class="bad">${a.res.items[i].ch}</b>`]));}
    else if(L.mode==='dec'){
      msg=st<0?'':st===0?`Receiver gets R = (${E.R[0]}, ${E.R[1]}).`:st===1?`Receiver computes S = k·R = ${L.dec.S?`(${L.dec.S[0]}, ${L.dec.S[1]})`:'∞'} — the same shared point. Mask = ${L.dec.S?L.dec.S[0]:0}.`:'';
      E.items.forEach((it,i)=>{if(i+2<=st){const d=L.dec.items[i];labTbl.add([it.c,`${it.c} − ${d.mask} mod 256 = ${d.m}`,`<b class="good">${d.ch}</b>`],i+2===st?'hl':'');}});
      if(st>=n+1&&!L.timer)msg=`<span class="ok">Recovered: “${L.dec.items.map(x=>x.ch).join('')}”</span>`;
    }else{
      msg=st<0?'':st===0?`Public key Q = k·G = (${E.Q[0]}, ${E.Q[1]}). Sender picks random r = ${E.r}.`:st===1?`Sender sends R = r·G = (${E.R[0]}, ${E.R[1]}) (pink dot).`:st===2?`Sender computes shared point S = r·Q = (${E.S[0]}, ${E.S[1]}) (yellow dot). Mask = S.x = ${E.S[0]}.`:'';
      E.items.forEach((it,i)=>{if(i+3<=st)labTbl.add([`<b>${it.ch===' '?'␣':it.ch}</b>`,it.m,it.mask,`(${it.m} + ${it.mask}) mod 256 = <b>${it.c}</b>`],i+3===st?'hl':'');});
      if(st>=n+2&&!L.timer)msg=`<b>Sent:</b> R = (${E.R[0]}, ${E.R[1]}) and ciphers <span class="mono">${E.items.map(x=>x.c).join(' ')}</span>`;
    }
    labMsg.innerHTML=msg?`<div class="card">${msg}</div>`:'';
  }

  /* ================= canvases ================= */
  function marching(p,ctx){
    const cs=3,nx=Math.ceil(p.w/cs)+1,ny=Math.ceil(p.hh/cs)+1;
    const val=(i,j)=>{const x=p.wx(i*cs),y=p.wy(j*cs);return y*y-x*x*x-S.a*x-S.b;};
    let prev=new Float64Array(nx),cur=new Float64Array(nx);for(let i=0;i<nx;i++)prev[i]=val(i,0);
    ctx.beginPath();
    for(let j=1;j<ny;j++){
      for(let i=0;i<nx;i++)cur[i]=val(i,j);
      for(let i=0;i<nx-1;i++){
        const tl=prev[i],tr=prev[i+1],bl=cur[i],br=cur[i+1],q=[],x0=i*cs,y0=(j-1)*cs;
        if((tl<0)!==(tr<0))q.push([x0+cs*tl/(tl-tr),y0]);if((tr<0)!==(br<0))q.push([x0+cs,y0+cs*tr/(tr-br)]);
        if((bl<0)!==(br<0))q.push([x0+cs*bl/(bl-br),y0+cs]);if((tl<0)!==(bl<0))q.push([x0,y0+cs*tl/(tl-bl)]);
        if(q.length===2){ctx.moveTo(q[0][0],q[0][1]);ctx.lineTo(q[1][0],q[1][1]);}
        else if(q.length===4){ctx.moveTo(q[0][0],q[0][1]);ctx.lineTo(q[1][0],q[1][1]);ctx.moveTo(q[2][0],q[2][1]);ctx.lineTo(q[3][0],q[3][1]);}
      }
      [prev,cur]=[cur,prev];
    }
    ctx.strokeStyle='#6ea8fe';ctx.lineWidth=2.8;ctx.lineJoin='round';ctx.stroke();
  }
  function lineThrough(p,ctx,A,slope,color){const x0=p.wx(-50),x1=p.wx(p.w+50);ctx.strokeStyle=color;ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(p.X(x0),p.Y(A[1]+slope*(x0-A[0])));ctx.lineTo(p.X(x1),p.Y(A[1]+slope*(x1-A[0])));ctx.stroke();}
  function vline(p,ctx,x,color){ctx.strokeStyle=color;ctx.lineWidth=2;ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(p.X(x),0);ctx.lineTo(p.X(x),p.hh);ctx.stroke();ctx.setLineDash([]);}
  function drawReal(p,ctx){
    const step=p.scale>90?0.5:p.scale>35?1:p.scale>15?2:5;ctx.lineWidth=1;
    for(let x=Math.ceil(p.wx(0)/step)*step;x<=p.wx(p.w);x+=step){ctx.strokeStyle=Math.abs(x)<1e-9?'#3a4a6d':'#17213a';ctx.beginPath();ctx.moveTo(p.X(x),0);ctx.lineTo(p.X(x),p.hh);ctx.stroke();if(Math.abs(x)>1e-9)text(ctx,+x.toFixed(1)+'',p.X(x),Math.min(p.hh-8,Math.max(10,p.Y(0)+12)),'#5d6b8c',11,'center');}
    for(let y=Math.ceil(p.wy(p.hh)/step)*step;y<=p.wy(0);y+=step){ctx.strokeStyle=Math.abs(y)<1e-9?'#3a4a6d':'#17213a';ctx.beginPath();ctx.moveTo(0,p.Y(y));ctx.lineTo(p.w,p.Y(y));ctx.stroke();if(Math.abs(y)>1e-9)text(ctx,+y.toFixed(1)+'',Math.min(p.w-14,Math.max(14,p.X(0)-10)),p.Y(y),'#5d6b8c',11,'right');}
    marching(p,ctx);
    text(ctx,`y² = x³ ${S.a<0?'−':'+'} ${Math.abs(S.a).toFixed(2)}x ${S.b<0?'−':'+'} ${Math.abs(S.b).toFixed(2)}`,16,24,'#e7ecf6',15,'left','600 15px ui-monospace,Menlo,monospace');
    const P=getP();
    const lab=(q,s,col,dx,dy)=>{if(q)pill(ctx,s,p.X(q[0])+(dx||14),p.Y(q[1])+(dy||-14),col,13);};
    const sh=S.show;
    if(S.op==='add'||S.op==='double'){
      const Q=getQ(),r=ecAddReal(P,Q,S.a);
      if(r.kind==='vertical'){if(sh.line)vline(p,ctx,P[0],'#fbbf24');if(sh.flip)pill(ctx,'P + Q = ∞  (vertical line)',p.w/2,p.hh-60,'#4ade80',14);}
      else{
        if(sh.line)lineThrough(p,ctx,P,r.lam,'#fbbf24');
        if(sh.third){dot(ctx,p.X(r.third[0]),p.Y(r.third[1]),8,'#0b101c','#fbbf24');lab(r.third,'third crossing','#fbbf24',-56,22);}
        if(sh.flip){vline(p,ctx,r.pt[0],'#4ade80');dot(ctx,p.X(r.pt[0]),p.Y(r.pt[1]),8,'#4ade80');lab(r.pt,S.op==='add'?'P + Q':'2P','#4ade80',18,18);}
      }
      if(S.op==='add'){dot(ctx,p.X(Q[0]),p.Y(Q[1]),8,'#ff7ac6');lab(Q,'Q','#ff7ac6');}
      dot(ctx,p.X(P[0]),p.Y(P[1]),8,'#5aa9ff');lab(P,'P','#5aa9ff');
    }else if(S.op==='none'){
      const Q=pt(S.xQ,S.sQ);dot(ctx,p.X(Q[0]),p.Y(Q[1]),8,'#ff7ac6');lab(Q,'Q','#ff7ac6');dot(ctx,p.X(P[0]),p.Y(P[1]),8,'#5aa9ff');lab(P,'P','#5aa9ff');
    }else{
      const M=multiples(),j=Math.min(S.step,M.length);
      if(S.hops&&j>=2){const A=M[j-2],r=ecAddReal(A,P,S.a);if(r.kind!=='vertical'){lineThrough(p,ctx,A,r.lam,'#fbbf24');vline(p,ctx,r.pt[0],'#4ade80');dot(ctx,p.X(r.third[0]),p.Y(r.third[1]),6,'#0b101c','#fbbf24');}else vline(p,ctx,A[0],'#fbbf24');}
      for(let i=0;i<j;i++){const q=M[i];if(!q)continue;const last=i===j-1;
        if(!S.hops&&i!==0&&!last)continue;
        dot(ctx,p.X(q[0]),p.Y(q[1]),last?9:6,i===0?'#5aa9ff':(last?'#4ade80':'#c4b5fd'));
        lab(q,i===0?'P':(!S.hops?'k·P = ?':(last&&S.step>=S.k?(i+1)+'P = public key':(i+1)+'P')),i===0?'#5aa9ff':(last?'#4ade80':'#c4b5fd'),12,-12);}
      if(S.hops)text(ctx,`hop ${j} of ${S.k}`,p.w/2,p.hh-30,'#e7ecf6',15,'center','700 15px system-ui');
      if(M.length<S.k&&j===M.length)pill(ctx,'reached ∞ — the chain closed up',p.w/2,p.hh-60,'#f87171',13);
    }
    if(S.cap&&S.view==='lesson')pill(ctx,S.cap,p.w/2,p.hh-24,'#e7ecf6',14);
  }
  const realPlot=new Plot(cvR,(p,ctx)=>{drawReal(p,ctx);realReadout();},{minS:12,maxS:300});
  realPlot.view(1,0,70);
  let dragging=null;
  realPlot.hooks.down=(px,py)=>{if(S.op==='mult')return false;const c=[['P',getP()]];if(S.op==='add'||S.op==='none')c.push(['Q',S.op==='none'?pt(S.xQ,S.sQ):getQ()]);for(const [n,q] of c)if(Math.hypot(realPlot.X(q[0])-px,realPlot.Y(q[1])-py)<hitRad()){dragging=n;return true;}return false;};
  realPlot.hooks.move=(px,py,x,y)=>{if(!dragging)return;const nx=snapX(x),sg=y>=0?1:-1;if(dragging==='P'){S.xP=nx;S.sP=sg;}else{S.xQ=nx;S.sQ=sg;}syncSliders();refreshReal();lesson.refresh();};
  realPlot.hooks.up=()=>{dragging=null;};

  function drawFp(p,ctx){
    const P=P_();const x0=p.X(-0.5),x1=p.X(P-0.5),y0=p.Y(-0.5),y1=p.Y(P-0.5);
    ctx.fillStyle='#0f1626';ctx.fillRect(x0,y1,x1-x0,y0-y1);
    const gs=P>60?10:P>30?5:1;ctx.strokeStyle='#17213a';ctx.lineWidth=1;
    for(let i=0;i<P;i+=gs){ctx.beginPath();ctx.moveTo(p.X(i),y0);ctx.lineTo(p.X(i),y1);ctx.stroke();ctx.beginPath();ctx.moveTo(x0,p.Y(i));ctx.lineTo(x1,p.Y(i));ctx.stroke();text(ctx,i+'',p.X(i),y0+12,'#5d6b8c',11,'center');text(ctx,i+'',x0-8,p.Y(i),'#5d6b8c',11,'right');}
    ctx.strokeStyle='#3a4a6d';ctx.strokeRect(x0,y1,x1-x0,y0-y1);
    text(ctx,`y² = x³ + ${fp.a}x + ${fp.b}  (mod ${P}) — every dot is a point of the curve`,16,24,'#e7ecf6',14,'left','600 14px ui-monospace,Menlo,monospace');
    if(!fp.gen){text(ctx,'pinched curve — choose other a, b',p.w/2,p.hh/2,'#f87171',16,'center');return;}
    const r=Math.max(2,Math.min(6,p.scale*0.32));
    for(const q of fp.pts)dot(ctx,p.X(q[0]),p.Y(q[1]),r,'#3b4f7a');
    const G=fp.gen.G,k=fp.k,A=fp.att,showPath=S.fpShowPath&&S.view!=='lab'&&k<=60;
    const Q=fpQ().pt;
    if(showPath){const seq=[G];for(let j=2;j<=k;j++)seq.push(ecAddFp(seq[j-2],G,fp.a,P));ctx.lineWidth=1.3;
      for(let j=1;j<seq.length;j++){const a=seq[j-1],b=seq[j];if(!a||!b)continue;ctx.strokeStyle=`hsla(${200+j*140/k},80%,65%,.4)`;ctx.beginPath();ctx.moveTo(p.X(a[0]),p.Y(a[1]));ctx.lineTo(p.X(b[0]),p.Y(b[1]));ctx.stroke();}
      seq.forEach((q,j)=>{if(!q)return;dot(ctx,p.X(q[0]),p.Y(q[1]),r+1,`hsl(${200+j*140/k},80%,65%)`);if(k<=24&&p.scale>7)text(ctx,(j+1)+'',p.X(q[0])+r+4,p.Y(q[1])-r-3,'#c9d3ea',10.5);});}
    dot(ctx,p.X(G[0]),p.Y(G[1]),r+3,'#5aa9ff','#fff');pill(ctx,'G (base point)',p.X(G[0])+44,p.Y(G[1])-14,'#5aa9ff',12);
    if(Q){dot(ctx,p.X(Q[0]),p.Y(Q[1]),r+4,'#4ade80','#fff');pill(ctx,S.view==='lab'?'Q = k·G (public key)':`${k}·G = public key`,p.X(Q[0])+60,p.Y(Q[1])-16,'#4ade80',12);}
    if(A.cur){dot(ctx,p.X(A.cur[0]),p.Y(A.cur[1]),r+7,null,A.found?'#4ade80':'#f87171');pill(ctx,`attacker: ${A.j}·G`,p.X(A.cur[0]),p.Y(A.cur[1])+22,A.found?'#4ade80':'#f87171',11.5);}
    const L=S.lab;
    if(S.view==='lab'&&L.enc){const st=L.mode==='enc'?L.stage:99;
      if(L.mode!=='idle'){if(st>=1||L.mode!=='enc'){dot(ctx,p.X(L.enc.R[0]),p.Y(L.enc.R[1]),r+4,'#f472b6','#fff');pill(ctx,'R = r·G (sent)',p.X(L.enc.R[0])+50,p.Y(L.enc.R[1])+16,'#f472b6',12);}
        if(st>=2||L.mode!=='enc'){dot(ctx,p.X(L.enc.S[0]),p.Y(L.enc.S[1]),r+4,'#facc15','#fff');pill(ctx,'S = r·Q = k·R (shared secret)',p.X(L.enc.S[0])+80,p.Y(L.enc.S[1])-16,'#facc15',12);}}
      if(L.mode==='att'&&L.att.res.S){dot(ctx,p.X(L.att.res.S[0]),p.Y(L.att.res.S[1]),r+4,null,'#f87171');pill(ctx,"attacker's wrong S′",p.X(L.att.res.S[0]),p.Y(L.att.res.S[1])+22,'#f87171',12);}
    }
  }
  const fpPlot=new Plot(cvF,drawFp,{minS:2,maxS:80});
  function fitFp(){const P=P_();fpPlot.fit(-3,P+2,-3,P+2,50);}
  const clockPlot=new Plot(cvM,(p,ctx)=>drawClockMod(p,ctx,S.cl.x,S.cl.n,'Clock arithmetic: “mod p”'),{pan:false,zoom:false});
  const realDraw=realPlot;

  /* ---------- By hand: worksheet + small scatter plot ---------- */
  const handPlot=new Plot(cvH,(p,ctx)=>drawEccHand(p,ctx),{minS:6,maxS:90});
  const hand=new HandSheet(boxH,{key:'ecc',big:'On a curve mod 17 you can add points with pencil and paper. You do each slope, each new point; the page checks and shows the point on the plot.',gen:hwEcc,build:hwEccSteps,
    getPref:()=>({p:P_(),a:fp.a,b:fp.b}),canUsePref:pf=>{const r=hwEcc(1,pf);return r.p===pf.p&&r.a===mod(pf.a,pf.p)&&r.b===mod(pf.b,pf.p);},
    numsHtml:Pp=>`curve y\u00B2 = x\u00B3 + ${Pp.a}x + ${Pp.b} (mod ${Pp.p}) &nbsp; G = <b>(${Pp.G[0]}, ${Pp.G[1]})</b> &nbsp; order ${Pp.n}<br>P = (${Pp.P[0]}, ${Pp.P[1]}) &nbsp; Q = (${Pp.Q[0]}, ${Pp.Q[1]}) &nbsp; D = (${Pp.D[0]}, ${Pp.D[1]})`,
    onGo:()=>{fitHand();handPlot.redraw();},onChange:()=>handPlot.redraw()});
  function fitHand(){const p_=hand.P.p;handPlot.fit(-1.2,p_+0.2,-1.2,p_+0.2,34);}
  function drawEccHand(p,ctx){
    const Pp=hand.P,cur=hand.lesson.i,pr=Pp.p;
    ctx.fillStyle='#0b101c';ctx.fillRect(0,0,p.w,p.hh);
    ctx.strokeStyle='#1d2740';ctx.lineWidth=1;
    for(let i=0;i<pr;i++){ctx.beginPath();ctx.moveTo(p.X(i),p.Y(-0.5));ctx.lineTo(p.X(i),p.Y(pr-0.5));ctx.stroke();ctx.beginPath();ctx.moveTo(p.X(-0.5),p.Y(i));ctx.lineTo(p.X(pr-0.5),p.Y(i));ctx.stroke();text(ctx,String(i),p.X(i),p.Y(-0.9),'#6f7d9c',11,'center');text(ctx,String(i),p.X(-0.95),p.Y(i),'#6f7d9c',11,'right');}
    text(ctx,'the curve y\u00B2 = x\u00B3 + '+Pp.a+'x + '+Pp.b+'  (mod '+pr+'): every dot is a point on the curve',12,16,'#e7ecf6',13,'left');
    for(const q of fpPoints(Pp.a,Pp.b,pr))dot(ctx,p.X(q[0]),p.Y(q[1]),4.5,'#3b5b9d');
    const lab=(q,s,col,off)=>{if(!q)return;dot(ctx,p.X(q[0]),p.Y(q[1]),7,col,'#fff');pill(ctx,s,p.X(q[0])+14+(off||0),p.Y(q[1])-12,col,12);};
    const link=(a,b,col)=>{if(!a||!b)return;ctx.strokeStyle=col;ctx.setLineDash([5,4]);ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(p.X(a[0]),p.Y(a[1]));ctx.lineTo(p.X(b[0]),p.Y(b[1]));ctx.stroke();ctx.setLineDash([]);};
    const kn=(i,id)=>hand.fieldKnown(i,id);
    const step=cur;
    if(step===0){const cands=Pp.offOnFirst?[['B',Pp.Boff,1],['A',Pp.Aon,0]]:[['A',Pp.Aon,0],['B',Pp.Boff,1]];
      cands.forEach(([nm,q],k)=>{const on=nm==='A';const known=kn(0,'on'+k);if(on)lab(q,nm+(known?' (on the curve)':''),known?'#4ade80':'#fbbf24');else{cross(ctx,p.X(q[0]),p.Y(q[1]),8,known?'#f87171':'#fbbf24',3);pill(ctx,nm+(known?' (NOT on the curve)':''),p.X(q[0])+16,p.Y(q[1])-12,known?'#f87171':'#fbbf24',12);}});}
    else if(step>=1&&step<=3){lab(Pp.P,'P','#6ea8fe');lab(Pp.Q,'Q','#ff7ac6');
      if(hand.isDone(2)||step===3&&hand.fieldKnown(2,'x3')&&hand.fieldKnown(2,'y3')){link(Pp.P,Pp.R,'#6ea8fe');link(Pp.Q,Pp.R,'#ff7ac6');lab(Pp.R,'P + Q','#4ade80');}}
    else if(step===4){lab(Pp.D,'D','#6ea8fe');if(hand.isDone(4)||(kn(4,'dx3')&&kn(4,'dy3'))){link(Pp.D,Pp.D2,'#4ade80');lab(Pp.D2,'2D','#4ade80');}}
    else if(step===5){lab(Pp.G,'G','#6ea8fe');for(let j=2;j<=Pp.K;j++)if(kn(5,'tx'+j)&&kn(5,'ty'+j)){link(Pp.mult[j-1],Pp.mult[j],'#4a5878');lab(Pp.mult[j],j+'G','#4ade80',(j%2?0:-30));}}
    else if(step===6){lab(Pp.G,'G','#6ea8fe');const ka=Pp.ka,kb=Pp.kb;
      if(kn(6,'Ax')&&kn(6,'Ay'))lab(Pp.mult[ka],'A = '+ka+'G','#6ea8fe',-10);if(kn(6,'Bx')&&kn(6,'By'))lab(Pp.mult[kb],'B = '+kb+'G','#ff7ac6',-10);
      if(kn(6,'Sx')&&kn(6,'Sy'))lab(Pp.mult[ka*kb],'S = '+(ka*kb)+'G (shared)','#fbbf24',10);}
  }
  function setView(v){
    S.view=v;viewSeg.set(v);stopAnim();
    boxL.style.display=v==='lesson'?'':'none';boxP.style.display=v==='play'?'':'none';boxB.style.display=v==='lab'?'':'none';boxH.style.display=v==='hand'?'':'none';cvH.style.display='none';
    if(v==='lesson'){S.fpShowPath=false;lesson.go(lesson.i);}
    if(v==='play'){playFill();}
    if(v==='lab'){setPlayLab();}
    if(v==='hand'){showOnly([cvR,cvF,cvM],[]);cvH.style.display='';hand.enter();setTimeout(()=>{handPlot.resize();fitHand();handPlot.redraw();},20);}
    syncSliders();
  }
  function setPlayLab(){S.fpShowPath=false;fillLab();showOnly([cvR,cvF,cvM],[cvF]);setTimeout(()=>{fpPlot.resize();fitFp();},20);fpRecompute();}
  fpRecompute();setView('lesson');
  root._setView=setView;root._lesson=lesson;root._hand=hand;root._state=S;root._realPlot=realPlot;
  root._resize=()=>{realPlot.resize();fpPlot.resize();clockPlot.resize();};
  root._eccLab={enc:labEncrypt,dec:labDecrypt,att:labAttack,get state(){return S.lab;},fp,setText:t=>{S.labText=t;if(labTxt)labTxt.inp.value=t;},setK:k=>{fp.k=k;syncSliders();lab.reset(true);fpRefresh();}};
}

