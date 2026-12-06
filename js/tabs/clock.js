import { hwCk, hwCkSteps, hwIsPrime } from '../hand-data.js';
import {
  ckAffine,
  ckEuclid,
  ckImage,
  ckMultiples,
  ckSqMul,
  ckUnits,
  dhDlog,
  dhPowers,
  dhRepMul,
  gcd,
  modinv,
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
  hopStyle,
  h,
  labAnim,
  labSlowUI,
  mkBtn,
  mkSeg,
  mkSlider,
  mkTable,
  mkTextInput,
  recapCard,
  showOnly,
  text,
} from '../ui.js';

/* ================= TAB 0: Clock arithmetic (modular arithmetic), the foundation for everything after it ================= */
export function initClock(root){
  const C={sec:'#f87171',pub:'#4ade80',sig:'#fbbf24',ver:'#5aa9ff',box:'#131b2d',txt:'#e7ecf6',mut:'#9aa7c2',eve:'#fb923c',vio:'#a78bfa',dim:'#3a4764',alice:'#5aa9ff',bob:'#ff7ac6'};
  const S={view:'lesson',
    h12:5,cx:100,cn:12,
    n3:12,a3:9,b3:7,sub3:false,hop3:7,
    n4:20,m4:3,
    g5:3,k5:10,
    e6:13,
    n7:7,a7:3,
    n8:26,a8:11,
    n9:12,m9:4,
    n10:12,
    g11:5,t11:8,
    pn:12,pa:5,pb:7,op:'\u00D7',
    labN:26,la:11,lb:4,labText:'Hello, World',
    lab:{mode:'idle',idx:-1,timer:null,next:null,R:null}};
  let hopTimer=null;
  const stage=h('div',{class:'stage'});
  const cvA=h('div',{class:'cv'}),cvB=h('div',{class:'cv'}),cvH=h('div',{class:'cv'});cvB.style.display='none';cvH.style.display='none';
  stage.append(cvA,cvB,cvH);
  const panel=h('aside',{class:'panel'});root.append(stage,panel);
  const viewSeg=mkSeg(panel,[['lesson','Lesson'],['play','Playground'],['lab','Lab'],['hand','By hand']],'lesson',v=>setView(v));
  const boxL=div(''),boxP=div(''),boxB=div(''),boxH=div('');panel.append(boxL,boxP,boxB,boxH);
  const eq=s=>`<div class="eq">${s}</div>`;
  const ttl=(ctx,s,sub)=>{text(ctx,s,18,22,C.txt,15,'left','600 15px system-ui');if(sub)text(ctx,sub,18,42,C.mut,12.5,'left');};
  const only=list=>{showOnly([cvA,cvB,cvH],list);setTimeout(()=>{A.resize();B.resize();},0);};
  const redrawAll=()=>{A.redraw();B.redraw();board.redraw();};

  /* ---------- drawing ---------- */
  function face(p,ctx,o){ // a clock with n marks. o:{n,title,sub,mark:{v:color},hops:[[from,to,color,width]],twelve,hand}
    const n=o.n,W=p.w,H=p.hh,phone=W<560,top=o.sub?(phone?44:54):o.title?(phone?30:34):8,cx=W/2,cy=top+(H-top)/2,R=Math.max(phone?72:44,Math.min(W*(phone?0.46:0.44)-8,(H-top)/2-(phone?8:18)));
    const ang=v=>v/n*Math.PI*2-Math.PI/2,pos=(v,r)=>[cx+Math.cos(ang(v))*(r||R),cy+Math.sin(ang(v))*(r||R)];
    if(o.title)ttl(ctx,o.title,o.sub);
    ctx.strokeStyle='#2a3652';ctx.lineWidth=2;ctx.beginPath();ctx.arc(cx,cy,R,0,6.2832);ctx.stroke();
    const big=n<=30,rad=big?Math.max(phone?12:9,Math.min(phone?20:16,R*6.28/n*0.36)):Math.max(2.4,Math.min(5,R*6.28/n*0.42));
    const hops=o.hops||[];
    hops.forEach(([a,b],i)=>{const x=pos(a),y=pos(b);if(x[0]===y[0]&&x[1]===y[1])return;const st=hopStyle(i+1,hops.length,C.pub);
      arrow(ctx,x[0],x[1],y[0],y[1],st.color,st.width,big?9:6);
      if(st.showLabel&&hops.length<=10){const mx=(x[0]+y[0])/2,my=(x[1]+y[1])/2;
        text(ctx,st.label,cx+(mx-cx)*0.55,cy+(my-cy)*0.55,i+1===hops.length?C.pub:'#d5e4fb',12,'center','700 12px ui-monospace,monospace');}});
    for(let v=0;v<n;v++){const [x,y]=pos(v),m=o.mark&&o.mark[v],land=o.hand!=null&&v===o.hand;
      if(big){dot(ctx,x,y,land?rad+4:rad,m?m+'33':C.box,land?C.pub:(m||'#7d8eaf'));text(ctx,String(o.twelve&&v===0?12:v),x,y,land?C.pub:(m||C.txt),land?Math.min(16,rad):Math.min(13,rad*0.9),'center',land?'700 15px system-ui':undefined);}
      else dot(ctx,x,y,(m?rad+1.5:rad)+(land?2:0),m||C.dim);}
    if(!big)[0,Math.round(n/4),Math.round(n/2),Math.round(3*n/4)].forEach(v=>{const l=pos(v,R+14);text(ctx,String(v),l[0],l[1],C.mut,11,'center');});
    if(o.hand!=null){const hp=pos(o.hand,R-rad-6);arrow(ctx,cx,cy,hp[0],hp[1],C.pub,4,12);dot(ctx,cx,cy,5,'#fff');}
    return {cx,cy,R,pos,top};
  }
  function star(p,ctx,n,m,o){ // times-table star: a chord from i to (i*m) mod n
    o=o||{};const W=p.w,H=p.hh,top=54,cx=W/2,cy=top+(H-top)/2,R=Math.max(40,Math.min(W*0.5-24,(H-top)/2-18));
    const pos=v=>[cx+Math.cos(v/n*6.2832-1.5708)*R,cy+Math.sin(v/n*6.2832-1.5708)*R];
    ttl(ctx,o.title||`Times table of ${m} on a clock of ${n}`,o.sub||'a line from each spot i to (i \u00D7 '+m+') mod '+n);
    const img=new Set(ckImage(n,m));ctx.lineWidth=n>40?1:1.4;
    for(let i=0;i<n;i++){const j=(i*m)%n;if(j===i)continue;const a=pos(i),b=pos(j);ctx.strokeStyle=`hsla(${Math.round(i/n*360)},70%,62%,${n>40?.55:.75})`;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();}
    const rad=n<=30?7:2.6;for(let v=0;v<n;v++){const [x,y]=pos(v);dot(ctx,x,y,rad,img.has(v)?C.pub:C.dim);if(n<=24)text(ctx,String(v),x+(x-cx)*0.09,y+(y-cy)*0.09,C.mut,10.5,'center');}
    return {img,cx,cy,R};
  }
  const gcd2=(a,b)=>gcd(a,b);

  /* ---------- shared calculators ---------- */
  const remText=(x,n)=>{const q=Math.floor(x/n);return `${x} \u00F7 ${n} = ${(x/n).toFixed(3)}\u2026 \u2192 whole part q = ${q} \u2192 q \u00D7 b = ${q} \u00D7 ${n} = ${q*n} \u2192 r = ${x} \u2212 ${q*n} = <b>${x-q*n}</b>`;};
  const bigPow=(g,k)=>BigInt(g)**BigInt(k);

  /* ---------- lesson ---------- */
  const steps=[
  {title:'A clock wraps around',
   text:()=>{const t=9,h=S.h12,r=(t+h)%12;return `<p>Look at a 12-hour clock. It is 9 o'clock. What time is it <b>${h}</b> hours later? Adding gives ${t+h}, but a clock has no ${t+h}. After 12 it <b>wraps around</b> and starts again.</p>${eq(`${t} + ${h} = ${t+h}  \u2192  on the clock: <b>${r===0?12:r} o'clock</b>`)}
   <p>This "wrap around and keep where you land" is called <b>clock arithmetic</b> (the grown-up name is <b>modular arithmetic</b>). It looks like a childish idea, but all of public-key cryptography is built on it. This tab teaches it once, with a plain calculator. The other tabs link back here.</p>`;},
   why:'Every number in RSA, Diffie\u2013Hellman and elliptic curves lives on a clock like this one.',
   tryIt:'drag the slider to add hours and watch the hand wrap around the dial.',
   ctl(el){const a=div('');el.append(a);mkSlider(a,{label:'hours later',min:0,max:50,value:S.h12,oninput:v=>{S.h12=v;lesson.refresh();A.redraw();}});},
   enter(){only([cvA]);},
   quiz:{q:'It is 9 o\u2019clock. What time is it 5 hours later?',opts:['2 o\u2019clock','14 o\u2019clock','4 o\u2019clock'],ans:0,good:'9 + 5 = 14, and 14 \u2212 12 = 2. The clock wraps after 12.',hint:'Take away 12 when you pass it.'},
   more:'Computers do this all the time: a car odometer rolls over to 000000 after 999999. That is clock arithmetic with a clock of 1,000,000 marks.',
   draw(p,ctx){const t=9,r=(t+S.h12)%12;const hops=[];for(let k=0;k<Math.min(S.h12,24);k++)hops.push([(t+k)%12,(t+k+1)%12,'rgba(110,168,254,.55)',2]);
     const f=face(p,ctx,{n:12,twelve:true,title:'A 12-hour clock',sub:`9 o'clock + ${S.h12} hours`,hops,mark:{[t%12]:C.sig,[r]:C.pub},hand:r});
     text(ctx,`${r===0?12:r} o'clock`,f.cx,f.cy+f.R*0.45,C.pub,18,'center','700 18px system-ui');}},
  {title:'\u201Cmod\u201D is the remainder (calculator)',
   text:()=>{const x=S.cx,n=S.cn;return `<p>On a clock with <b>${n}</b> marks, <b>${x} mod ${n}</b> means: go ${x} steps and keep where you land. It is the <b>remainder</b> after dividing ${x} by ${n}. Here is how to get it on a <b>basic calculator</b>:</p>
   <ol><li>Divide: ${x} \u00F7 ${n} = ${(x/n).toFixed(3)}\u2026</li><li>Keep only the <b>whole part</b>: q = ${Math.floor(x/n)} (ignore the decimals).</li><li>Multiply it back: q \u00D7 ${n} = ${Math.floor(x/n)*n}.</li><li>Subtract: ${x} \u2212 ${Math.floor(x/n)*n} = <b>${x%n}</b>.</li></ol>${eq(`${x} mod ${n} = ${x%n}`)}
   <p>Written as a rule: <b>a = q \u00D7 b + r</b>. Here a = ${x}, b = ${n}, q = ${Math.floor(x/n)}, r = ${x%n}. The remainder r is always smaller than b.</p>`;},
   tryIt:'drag both sliders and follow the four calculator steps.',
   ctl(el){const a=div(''),b=div('');el.append(a,b);mkSlider(a,{label:'the number a',min:0,max:200,value:S.cx,oninput:v=>{S.cx=v;lesson.refresh();A.redraw();}});mkSlider(b,{label:'clock size b',min:2,max:24,value:S.cn,oninput:v=>{S.cn=v;lesson.refresh();A.redraw();}});},
   enter(){only([cvA]);},
   quiz:{q:'What is 30 mod 12?',opts:['2','6','8'],ans:1,good:'30 \u00F7 12 = 2.5, q = 2, 2 \u00D7 12 = 24, 30 \u2212 24 = 6.',hint:'Divide, keep the whole part, multiply back, subtract.'},
   more:'Negative numbers wrap too: \u22123 mod 12 = 9, because \u22123 + 12 = 9. Just add the clock size until you are between 0 and the clock size minus 1.',
   draw(p,ctx){drawClockMod(p,ctx,S.cx,S.cn,'Clock arithmetic: a mod b');}},
  {title:'Adding and subtracting on a clock',
   text:()=>{const n=S.n3,a=S.a3,b=S.b3,s=S.sub3,r=s?((a-b)%n+n)%n:(a+b)%n;return `<p>Adding is <b>hopping forward</b>, subtracting is <b>hopping back</b>. On a clock of <b>${n}</b>, start at <b>${a}</b> and make <b>${b}</b> single hops ${s?'backwards':'forwards'}:</p>
   ${eq(`${a} ${s?'\u2212':'+'} ${b} = ${s?a-b:a+b}  \u2192  mod ${n}  \u2192  <b>${r}</b>`)}<p>${s&&a-b<0?`The plain answer ${a-b} is negative, so add ${n}: ${a-b} + ${n} = ${r}. `:''}The calculator way: do the ${s?'subtraction':'addition'} first, then take the remainder after dividing by ${n}. Adding and subtracting always land back on the clock, so both are easy to undo.</p>`;},
   tryIt:'change the clock size or hops, then press \u201CPlay the hops\u201D.',
   ctl(el){const a=div(''),b=div(''),c=div('');el.append(a,b,c);
     const fitS=()=>{S.a3=Math.min(S.a3,S.n3-1);sa.set(S.a3);sa.setRange(0,S.n3-1);};
     mkSlider(a,{label:'clock size',min:3,max:24,value:S.n3,oninput:v=>{S.n3=v;fitS();S.hop3=S.b3;lesson.refresh();A.redraw();}});
     const sa=mkSlider(b,{label:'start at',min:0,max:S.n3-1,value:S.a3,oninput:v=>{S.a3=v;S.hop3=S.b3;lesson.refresh();A.redraw();}});
     mkSlider(c,{label:'number of hops',min:0,max:30,value:S.b3,oninput:v=>{S.b3=v;S.hop3=v;lesson.refresh();A.redraw();}});
     const r=div('');el.append(r);mkSeg(r,[['+','Add'],['\u2212','Subtract']],S.sub3?'\u2212':'+',v=>{S.sub3=v==='\u2212';S.hop3=S.b3;lesson.refresh();A.redraw();});
     mkBtn(r,'\u25B6 Play the hops',()=>{clearInterval(hopTimer);S.hop3=0;A.redraw();hopTimer=setInterval(()=>{S.hop3++;A.redraw();if(S.hop3>=S.b3)clearInterval(hopTimer);},330);},'pri');},
   enter(){only([cvA]);},
   quiz:{q:'On a clock of 12, what is 3 \u2212 5?',opts:['\u22122','10','2'],ans:1,good:'3 \u2212 5 = \u22122, add 12 and you get 10.',hint:'A clock has no negative spots: add 12.'},
   more:'Mathematicians say \u201Ca \u2261 b (mod n)\u201D (congruent) when a and b land on the same spot. 14 \u2261 2 (mod 12).',
   draw(p,ctx){const n=S.n3,a=S.a3,b=S.b3,s=S.sub3,hops=[],k=Math.min(S.hop3,b);let cur=a;for(let i=0;i<k;i++){const nx=s?((cur-1)%n+n)%n:(cur+1)%n;hops.push([cur,nx,s?'rgba(248,113,113,.8)':'rgba(110,168,254,.8)',2.4]);cur=nx;}
     face(p,ctx,{n,title:`${a} ${s?'\u2212':'+'} ${b} on a clock of ${n}`,sub:k<b?`hop ${k} of ${b}`:`lands on ${cur}`,hops,mark:{[a]:C.sig,[cur]:C.pub},hand:cur});}},
  {title:'Multiplying: hops of a fixed size, and times-table stars',
   text:()=>{const n=S.n4,m=S.m4,mu=ckMultiples(m,n).slice(0,8).map(o=>o.v);const img=ckImage(n,m);return `<p><b>${m} \u00D7 k</b> on a clock of <b>${n}</b> means: make k hops of size ${m}. The first few landing spots: <b>${mu.join(', ')}</b>\u2026</p>
   <p>The picture draws a line from every spot <b>i</b> to <b>(i \u00D7 ${m}) mod ${n}</b>. Multiplication on a clock makes beautiful <b>stars</b>, and the star shows a pattern: times ${m} reaches <b>${img.length} of the ${n} spots</b> (green dots).</p>
   <p>Calculator way: multiply as usual, then take the remainder: e.g. ${m} \u00D7 ${n-1} = ${m*(n-1)}, and ${remText(m*(n-1),n)}.</p>`;},
   tryIt:'slide the multiplier and watch the star change shape.',
   ctl(el){const a=div(''),b=div('');el.append(a,b);const fitS=()=>{S.m4=Math.max(2,Math.min(S.m4,S.n4-1));sm.set(S.m4);sm.setRange(2,S.n4-1);};
     mkSlider(a,{label:'clock size',min:5,max:60,value:S.n4,oninput:v=>{S.n4=v;fitS();lesson.refresh();A.redraw();}});
     const sm=mkSlider(b,{label:'multiplier',min:2,max:S.n4-1,value:S.m4,oninput:v=>{S.m4=v;lesson.refresh();A.redraw();}});},
   enter(){only([cvA]);},
   quiz:{q:'On a clock of 12, what is 5 \u00D7 7?',opts:['35','11','3'],ans:1,good:'5 \u00D7 7 = 35, 35 \u00F7 12 = 2.9\u2026, q = 2, 2 \u00D7 12 = 24, 35 \u2212 24 = 11.',hint:'Multiply first, then take the remainder.'},
   more:'Try clock size 10 and multiplier 2, 3, 5 and 7. Some multipliers make a full star, others only a few spots. Step 9 explains why.',
   draw(p,ctx){star(p,ctx,S.n4,S.m4);}},
  {title:'Powers: multiply, then wrap, every time',
   text:()=>{const g=S.g5,k=S.k5,p=23,seq=dhRepMul(g,k,p),raw=bigPow(g,k).toString();return `<p>A <b>power</b> is repeated multiplication: ${g}<sup>${k}</sup> = ${g} \u00D7 ${g} \u00D7 \u2026 (${k} times). On a clock of <b>${p}</b>, do <b>one hop at a time and wrap after every multiplication</b>:</p>
   ${eq(seq.map(r=>`${r.prev} \u00D7 ${g} = ${r.raw} \u2192 <b>${r.res}</b>`).join('<br>'))}
   <p>The answer is <b>${g}<sup>${k}</sup> mod ${p} = ${seq[seq.length-1].res}</b>. Without wrapping, ${g}<sup>${k}</sup> is <b>${raw.length>14?raw.slice(0,6)+'\u2026 ('+raw.length+' digits)':Number(raw).toLocaleString('en-US')}</b>${raw.length>10?', more digits than a basic calculator can show':''}. By wrapping early, no number here ever gets bigger than ${p*g}. <b>Wrapping early gives the same answer</b> and the calculator never overflows. Real cryptography does this with 600-digit numbers.</p>`;},
   tryIt:'change the base and the number of hops. Watch the true power explode while the clock stays small.',
   ctl(el){const a=div(''),b=div('');el.append(a,b);mkSlider(a,{label:'base g',min:2,max:9,value:S.g5,oninput:v=>{S.g5=v;lesson.refresh();A.redraw();}});mkSlider(b,{label:'hops (exponent)',min:1,max:20,value:S.k5,oninput:v=>{S.k5=v;lesson.refresh();A.redraw();}});},
   enter(){only([cvA]);},
   quiz:{q:'Why do we wrap after EVERY multiplication instead of at the end?',opts:['It changes the answer','The numbers stay small and the answer is the same','Because calculators cannot multiply'],ans:1,good:'Right. Wrapping early never changes the final remainder, it just keeps the numbers small.',hint:'Think about what happens to a number with 600 digits.'},
   more:'Why is it allowed? Because (x \u00D7 y) mod n = ((x mod n) \u00D7 (y mod n)) mod n. Wrapping a factor first never changes where the product lands.',
   draw(p,ctx){const g=S.g5,k=S.k5,p23=23,sq=dhRepMul(g,k,p23),hops=[],mark={1:C.sig};let cur=1;sq.forEach(r=>{hops.push([cur,r.res,'rgba(110,168,254,.6)',1.8]);mark[r.res]=C.ver;cur=r.res;});mark[cur]=C.pub;
     face(p,ctx,{n:p23,title:`${g}^k mod 23: ${k} hops`,sub:`lands on ${cur}`,hops,mark});}},
  {title:'Square and multiply: a careful shortcut',
   text:()=>{const e=S.e6,g=3,n=23,sm=ckSqMul(g,e,n),bits=e.toString(2);return `<p>Waiting ${e} hops is slow, and real exponents have hundreds of digits. The shortcut: write the exponent in <b>binary</b> (halve it again and again: ${(()=>{const r=[];let m=e;while(m>0){r.push(m%2);m=Math.floor(m/2);}return r.map((b,i)=>`${i?'':''}${b}`).join(' ');})()} are the remainders, read from the bottom up: <b>${bits}</b>).</p>
   <p>Then <b>square</b> again and again (each row squares the row above, then wraps) and <b>multiply together</b> the squares where the bit is 1. For ${g}<sup>${e}</sup> mod ${n} that is <b>${sm.rows.length} rows</b> instead of ${e} hops, and the answer is <b>${sm.result}</b>.</p>${eq(sm.rows.map(r=>`row ${r.i}: bit ${r.bit}, square ${r.sq}${r.bit?`, running product ${r.run}`:' (unchanged)'}`).join('<br>'))}`;},
   tryIt:'drag the exponent: the number of rows grows very slowly.',
   ctl(el){const a=div('');el.append(a);mkSlider(a,{label:'exponent e',min:2,max:60,value:S.e6,oninput:v=>{S.e6=v;lesson.refresh();A.redraw();}});},
   enter(){only([cvA]);},
   quiz:{q:'Roughly how many squaring rows does an exponent with 2048 binary digits need?',opts:['About 2048','About 2 million','Billions and billions'],ans:0,good:'One row per binary digit, so about 2048. Doing 2^2048 single hops would never finish.',hint:'One row per bit.'},
   more:'The By-hand tab lets you fill in this table with a calculator. It is exactly the loop that your browser runs for every HTTPS handshake.',
   draw(p,ctx){const e=S.e6,sm=ckSqMul(3,e,23),W=p.w,H=p.hh;ttl(ctx,`3^${e} mod 23 by square and multiply`,'each row squares the one above (then wraps)');
     const cols=[W*0.12,W*0.3,W*0.55,W*0.82],y0=84,rh=Math.min(34,(H-170)/Math.max(6,sm.rows.length));
     ['row','bit','square','running product'].forEach((t,i)=>text(ctx,t,cols[i],y0-16,C.mut,12,'center'));
     sm.rows.forEach((r,i)=>{const y=y0+i*rh+rh/2;[String(r.i),String(r.bit),String(r.sq),String(r.run)].forEach((t,j)=>text(ctx,t,cols[j],y,j===3&&i===sm.rows.length-1?C.pub:(j===1&&r.bit?C.sig:C.txt),14,'center'));});
     const by=H-60,mx=Math.max(e,1),bw=W-80;text(ctx,`hop by hop: ${e}`,30,by-14,C.mut,12,'left');ctx.fillStyle='#3b6fd0';ctx.fillRect(30,by-6,bw*Math.min(1,e/mx),10);
     text(ctx,`square and multiply: ${sm.rows.length} rows`,30,by+22,C.mut,12,'left');ctx.fillStyle='#2f9e5f';ctx.fillRect(30,by+30,Math.max(3,bw*sm.rows.length/mx),10);}},
  {title:'Dividing is weird: the inverse (finding it by trying)',
   text:()=>{const n=S.n7,a=S.a7,mu=ckMultiples(a,n),hit=mu.find(o=>o.v===1);return `<p>On a normal calculator, dividing by ${a} is the same as multiplying by 1/${a}, the number that gives 1. On a clock we ask the same: <b>what number t makes ${a} \u00D7 t land on 1</b>, on a clock of ${n}? That t is called the <b>inverse</b> of ${a}. Find it by trying t = 1, 2, 3\u2026:</p>
   ${eq(mu.slice(0,Math.min(n-1,12)).map(o=>`${a} \u00D7 ${o.k} = ${a*o.k} \u2192 ${o.v}`+(o.v===1?'  \u2190 <b>1!</b>':'')).join('<br>'))}
   <p>${hit?`<b>Found: the inverse of ${a} is ${hit.k}</b>. Check: ${a} \u00D7 ${hit.k} = ${a*hit.k}, and ${remText(a*hit.k,n)}.`:`<b>No number works.</b> The products never land on 1 (see the next steps for why).`}</p>`;},
   tryIt:'pick a clock size and a number, and see whether any multiple lands on 1.',
   ctl(el){const a=div(''),b=div('');el.append(a,b);const fitS=()=>{S.a7=Math.max(2,Math.min(S.a7,S.n7-1));sa.set(S.a7);sa.setRange(2,S.n7-1);};
     mkSlider(a,{label:'clock size',min:5,max:30,value:S.n7,oninput:v=>{S.n7=v;fitS();lesson.refresh();A.redraw();}});
     const sa=mkSlider(b,{label:'number a',min:2,max:S.n7-1,value:S.a7,oninput:v=>{S.a7=v;lesson.refresh();A.redraw();}});},
   enter(){only([cvA]);},
   quiz:{q:'On a clock of 7, what is the inverse of 3?',opts:['2','5','4'],ans:1,good:'3 \u00D7 5 = 15, and 15 mod 7 = 1. So 5 is the inverse of 3.',hint:'Try 3 \u00D7 1, 3 \u00D7 2, 3 \u00D7 3\u2026 until the remainder is 1.'},
   more:'Why it matters: unlocking a message is "divide by the key", and on a clock dividing means multiplying by the inverse.',
   draw(p,ctx){const n=S.n7,a=S.a7,mu=ckMultiples(a,n),hit=mu.find(o=>o.v===1),mark={},hops=[];let cur=0;mu.forEach(o=>{if(o.k<=Math.min(n,20))hops.push([cur,o.v,'rgba(110,168,254,.35)',1.4]);cur=o.v;mark[o.v]=C.ver;});mark[1]=hit?C.pub:C.sec;
     face(p,ctx,{n,title:`Hops of size ${a} on a clock of ${n}`,sub:hit?`${a} \u00D7 ${hit.k} lands on 1: the inverse is ${hit.k}`:`nothing lands on 1: no inverse`,hops,mark});}},
  {title:'Finding the inverse with Euclid\u2019s table',
   text:()=>{const n=S.n8,a=S.a8,E=ckEuclid(n,a),first=E.rows[0];return `<p>Trying works for small clocks. For big numbers use <b>Euclid\u2019s table</b>, which needs only divide, multiply and subtract. Every row says <b>a = q \u00D7 b + r</b>: <b>q</b> is the whole part of a \u00F7 b, <b>r</b> = a \u2212 q \u00D7 b. Next row: a \u2190 b, b \u2190 r. Stop at r = 0. The last non-zero r is the <b>gcd</b>.</p>
   <p>First row for a = ${n}, b = ${a}: ${n} \u00F7 ${a} = ${(n/a).toFixed(3)}\u2026, q = ${first.q}, q \u00D7 b = ${first.q*a}, r = ${n} \u2212 ${first.q*a} = ${first.r}.</p>
   <p>The extra columns <b>s</b> and <b>t</b> are the bookkeeping that turns the gcd into the inverse. Every r equals <b>s \u00D7 ${n} + t \u00D7 ${a}</b>. New row: s = (s two rows up) \u2212 q \u00D7 (s one row up), and t the same way. ${E.gcd===1?`When r reaches <b>1</b>, that row\u2019s <b>t</b> (${E.t}${E.t<0?', add '+n+' to get '+E.inv:''}) is the inverse: <b>${a}<sup>\u22121</sup> = ${E.inv}</b>. <b>Check row:</b> ${a} \u00D7 ${E.inv} = ${a*E.inv} = ${(a*E.inv-1)/n} \u00D7 ${n} + 1.`:`Here the gcd is <b>${E.gcd}</b>, not 1, so there is <b>no inverse</b>.`}</p>`;},
   tryIt:'change the clock size and the number. Follow row 1 on a calculator.',
   ctl(el){const a=div(''),b=div('');el.append(a,b);const fitS=()=>{S.a8=Math.max(2,Math.min(S.a8,S.n8-1));sa.set(S.a8);sa.setRange(2,S.n8-1);};
     mkSlider(a,{label:'clock size',min:5,max:60,value:S.n8,oninput:v=>{S.n8=v;fitS();lesson.refresh();A.redraw();}});
     const sa=mkSlider(b,{label:'number a',min:2,max:S.n8-1,value:S.a8,oninput:v=>{S.a8=v;lesson.refresh();A.redraw();}});},
   enter(){only([cvA]);},
   quiz:{q:'In Euclid\u2019s table, what is the gcd?',opts:['The first r','The last non-zero r','The biggest q'],ans:1,good:'Right. The row after it has r = 0, so the number just above is the gcd.',hint:'You stop when r reaches 0.'},
   more:'Euclid wrote this recipe about 2,300 years ago. It is still the fastest way to find an inverse. Adding s and t is the "extended" version.',
   draw(p,ctx){const n=S.n8,a=S.a8,E=ckEuclid(n,a),W=p.w,H=p.hh;ttl(ctx,`Euclid\u2019s table: a = ${n}, b = ${a}`,'a = q \u00D7 b + r;  s \u00D7 '+n+' + t \u00D7 '+a+' = r');
     const heads=['a','b','q','r','s','t'],xs=heads.map((_,i)=>W*(0.1+i*0.16)),y0=82,rh=Math.min(34,(H-150)/(E.rows.length+2));
     heads.forEach((t,i)=>text(ctx,t,xs[i],y0-18,C.vio,15,'center','700 15px system-ui'));
     const line=(i,vals,col)=>vals.forEach((v,j)=>text(ctx,String(v),xs[j],y0+i*rh+rh/2,col,14,'center'));
     line(0,['\u2014','\u2014','\u2014',n,1,0],C.mut);line(1,['\u2014','\u2014','\u2014',a,0,1],C.mut);
     E.rows.forEach((r,i)=>line(i+2,[r.a,r.b,r.q,r.r,r.s,r.t],r.r===0?C.mut:(r.r===E.gcd?C.pub:C.txt)));
     const yb=y0+(E.rows.length+2)*rh+14;
     text(ctx,E.gcd===1?`gcd = 1, so ${a}\u207B\u00B9 = ${E.inv} (mod ${n})`:`gcd = ${E.gcd}: no inverse`,W/2,yb,E.gcd===1?C.pub:C.sec,16,'center','700 16px system-ui');
     if(E.gcd===1)text(ctx,`check: ${a} \u00D7 ${E.inv} = ${a*E.inv} = ${(a*E.inv-1)/n} \u00D7 ${n} + 1`,W/2,yb+24,C.mut,13,'center');}},
  {title:'Why some numbers have no inverse',
   text:()=>{const n=S.n9,m=S.m9,img=ckImage(n,m),g=gcd(n,m);return `<p>Multiplying by <b>${m}</b> on a clock of <b>${n}</b> reaches only <b>${img.length} of the ${n} spots</b>: ${img.length<=14?img.join(', '):img.slice(0,14).join(', ')+'\u2026'}. ${img.length<n?`The star has holes. Spot 1 is ${img.includes(1)?'reached':'<b>missed</b>'}, so ${img.includes(1)?'':'there is no inverse: '}`:'Every spot is hit, so '}${g===1?'the multiplication can be undone.':`the multiplication <b>cannot</b> be undone: different starting spots collide on the same landing spot.`}</p>
   <p>The reason is the <b>gcd</b>: gcd(${m}, ${n}) = <b>${g}</b>. ${g===1?'It is 1, so every spot is reached and an inverse exists.':`Because ${m} and ${n} share the factor ${g}, every product is a multiple of ${g}, so only ${img.length} spots can be reached.`}</p>`;},
   tryIt:'try multiplier 4 on a clock of 12, then multiplier 5.',
   ctl(el){const a=div(''),b=div('');el.append(a,b);const fitS=()=>{S.m9=Math.max(2,Math.min(S.m9,S.n9-1));sm.set(S.m9);sm.setRange(2,S.n9-1);};
     mkSlider(a,{label:'clock size',min:5,max:36,value:S.n9,oninput:v=>{S.n9=v;fitS();lesson.refresh();A.redraw();}});
     const sm=mkSlider(b,{label:'multiplier',min:2,max:S.n9-1,value:S.m9,oninput:v=>{S.m9=v;lesson.refresh();A.redraw();}});},
   enter(){only([cvA]);},
   quiz:{q:'On a clock of 12, multiplying by 4 lands only on 0, 4 and 8. Does 4 have an inverse?',opts:['Yes','No, gcd(4, 12) = 4, not 1','Only on Tuesdays'],ans:1,good:'Right. No product can land on 1, so there is nothing to undo the multiplication.',hint:'Can any multiple of 4 land on 1?'},
   more:'Two numbers with gcd 1 are called coprime. An inverse exists exactly when the number and the clock size are coprime.',
   draw(p,ctx){star(p,ctx,S.n9,S.m9,{sub:`green dots = spots reached; gcd(${S.m9}, ${S.n9}) = ${gcd(S.m9,S.n9)}`});}},
  {title:'Primes make every number invertible',
   text:()=>{const n=S.n10,u=ckUnits(n),pr=hwIsPrime(n);return `<p>Clock size <b>${n}</b>. Green spots have an inverse (gcd with ${n} is 1): <b>${u.length}</b> of the ${n-1} non-zero spots. Red spots do not.</p>
   <p>${pr?`<b>${n} is prime</b>, so every non-zero number is green: you can divide by anything except 0.`:`${n} is <b>not</b> prime, so numbers sharing a factor with ${n} are red.`} A clock with a <b>prime</b> number of marks behaves like ordinary fractions: it is called a <b>field</b>. That is why Diffie\u2013Hellman and elliptic curves use a prime clock, and why RSA uses a product of two primes (a few spots are red on purpose).</p>`;},
   tryIt:'slide through the clock sizes and look for the all-green ones.',
   ctl(el){const a=div('');el.append(a);mkSlider(a,{label:'clock size',min:3,max:40,value:S.n10,oninput:v=>{S.n10=v;lesson.refresh();A.redraw();}});},
   enter(){only([cvA]);},
   quiz:{q:'Which clock size makes EVERY non-zero number invertible?',opts:['12','15','13'],ans:2,good:'13 is prime, so nothing shares a factor with it.',hint:'Look for the prime.'},
   more:'The count of green spots has a name: Euler\u2019s totient \u03C6(n). For a prime n it is n \u2212 1, for n = p \u00D7 q it is (p \u2212 1)(q \u2212 1). RSA uses exactly that.',
   draw(p,ctx){const n=S.n10,u=new Set(ckUnits(n)),mark={};for(let v=1;v<n;v++)mark[v]=u.has(v)?C.pub:C.sec;mark[0]=C.mut;
     face(p,ctx,{n,title:`Clock of ${n}: who has an inverse?`,sub:`${u.size} green of ${n-1}${hwIsPrime(n)?'  (prime: all green)':''}`,mark});}},
  {title:'Preview: powers scatter, going backward is hard',
   text:()=>{const g=S.g11,t=S.t11,p=23,r=dhDlog(g,t,p),ps=dhPowers(g,p,22);return `<p>Back to powers. On the clock of 23 the powers of <b>${g}</b> do not climb smoothly: they <b>scatter</b>. The dot plot shows k on the bottom and ${g}<sup>k</sup> mod 23 up the side. Compare with the plain multiples ${g} \u00D7 k (faint line), which follow a clear pattern.</p>
   <p><b>Forward is easy:</b> give me k and I get ${g}<sup>k</sup> mod 23 in a few calculator steps. <b>Backward is a guessing game:</b> which k gives <b>${t}</b>? ${r.k!=null?`Count hops: ${ps.slice(0,r.k).join(', ')}\u2026 found at <b>k = ${r.k}</b> after ${r.tries} tries.`:`${g} never lands on ${t}.`}</p>
   <p>For a clock of 23, trying is easy. For a clock with 600 digits, the forward direction still takes a moment, but the backward direction takes longer than the age of the universe. This is the <b>one-way door</b>. The next tab uses it to let two strangers agree on a secret in public.</p>`;},
   tryIt:'change the base and the target. How many tries does the backward direction take?',
   ctl(el){const a=div(''),b=div(''),r=div('');el.append(a,b,r);mkSlider(a,{label:'base g',min:2,max:21,value:S.g11,oninput:v=>{S.g11=v;lesson.refresh();A.redraw();}});mkSlider(b,{label:'target (what I land on)',min:1,max:22,value:S.t11,oninput:v=>{S.t11=v;lesson.refresh();A.redraw();}});},
   enter(){only([cvA]);},
   quiz:{q:'Which direction is easy on a big clock?',opts:['Given k, find g^k mod p','Given g^k mod p, find k','Both are equally easy'],ans:0,good:'Right. The forward direction is easy, the backward one (the discrete logarithm) is not.',hint:'Think about hopping versus counting the hops back.'},
   more:'The backward problem is called the discrete logarithm. Its hardness is what protects Diffie\u2013Hellman (next tab). A big quantum computer would break it, which is why the later tabs exist.',
   draw(p,ctx){const g=S.g11,t=S.t11,pm=23,W=p.w,H=p.hh,L=44,R=20,T=64,B=H-46,px=k=>L+(k-1)/21*(W-L-R),py=v=>B-(v/22)*(B-T);
     ttl(ctx,`Powers of ${g} on a clock of 23`,`dots: ${g}^k mod 23.   faint: ${g}\u00D7k mod 23`);
     ctx.strokeStyle='#2a3652';ctx.lineWidth=1;ctx.strokeRect(L,T,W-L-R,B-T);
     ctx.strokeStyle='rgba(154,167,194,.35)';ctx.beginPath();for(let k=1;k<=22;k++){const v=(g*k)%pm;if(k===1)ctx.moveTo(px(k),py(v));else ctx.lineTo(px(k),py(v));}ctx.stroke();
     const ps=dhPowers(g,pm,22);ps.forEach((v,i)=>{const hit=v===t;dot(ctx,px(i+1),py(v),hit?7:4.2,hit?C.pub:C.ver);});
     ctx.strokeStyle='rgba(74,222,128,.5)';ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(L,py(t));ctx.lineTo(W-R,py(t));ctx.stroke();ctx.setLineDash([]);
     text(ctx,'k \u2192',W/2,H-22,C.mut,12,'center');text(ctx,`target ${t}`,W-R-4,py(t)-9,C.pub,12,'right');}},
  {title:'What you learned',
   text:`<p><b>Clock arithmetic</b> is the stage everything else is played on: add and multiply, then wrap with a remainder. Powers are easy to compute (square and multiply, wrapping early). Division means an <b>inverse</b>, found with Euclid\u2019s table, and it exists only when the gcd is 1. A <b>prime</b> clock has an inverse for every non-zero number. Going <b>backward</b> from a power is the hard direction.</p>
   <p>Next: use the clock to agree on a secret in public (Diffie\u2013Hellman). Or lock and unlock a message in the Lab.</p>`,
   after:recapCard(['<b>mod</b> is the remainder: divide, keep the whole part, multiply back, subtract.','<b>Powers:</b> multiply then wrap, every step; or square and multiply.','<b>Inverse:</b> the number that gives 1. Euclid\u2019s table finds it; gcd must be 1.','<b>Primes</b> make every non-zero number invertible.','<b>One-way door:</b> powers forward are easy, the discrete logarithm backward is hard.'])+doorCard('dh'),
   ctl(el){const r=div('');el.append(r);mkBtn(r,'Open the Playground',()=>setView('play'));mkBtn(r,'Open the Lab: lock a message',()=>setView('lab'),'pri');mkBtn(r,'By hand, calculator only',()=>setView('hand'));
     const r2=div('');el.append(r2);mkBtn(r2,'Next tab: Diffie\u2013Hellman \u2192',()=>go('dh'));},
   enter(){only([cvA]);},
   draw(p,ctx){const g=5,pm=23,sq=dhPowers(g,pm,22),hops=[];let cur=1;sq.forEach(v=>{hops.push([cur,v,'rgba(110,168,254,.4)',1.4]);cur=v;});
     face(p,ctx,{n:pm,title:'The clock of 23',sub:'powers of 5 visit every spot, in a scattered order',hops,mark:{1:C.sig}});}}
  ];
  const lesson=new Lesson(boxL,steps,{key:'clock',big:'A clock wraps. Adding, multiplying and powers all just wrap around, and a number can be "divided by" only if it shares no factor with the clock size.',onGo:()=>{clearInterval(hopTimer);setTimeout(()=>{A.resize();B.resize();},0);}});
  const afterEl=div('');boxL.insertBefore(afterEl,lesson.nav);
  const oldRefresh=lesson.refresh.bind(lesson);
  lesson.refresh=function(){oldRefresh();const s=this.cur();const a=typeof s.after==='function'?s.after():s.after;afterEl.innerHTML=a||'';};

  /* ---------- canvases ---------- */
  const A=new Plot(cvA,(p,ctx)=>{if(S.view==='play')drawPlayA(p,ctx);else if(S.view==='lab')drawLabA(p,ctx);else{const s=lesson.cur();s.draw&&s.draw(p,ctx);}},{pan:false,zoom:false});
  const B=new Plot(cvB,(p,ctx)=>drawPlayB(p,ctx),{pan:false,zoom:false});

  /* ---------- playground ---------- */
  const nBox=div(''),aBox=div(''),bBox=div(''),opBox=div(''),playOut=div('res');
  const fitP=()=>{S.pa=Math.min(S.pa,S.pn-1);sPa.set(S.pa);sPa.setRange(0,S.pn-1);};
  const pChanged=()=>{fitP();playInfo();A.redraw();B.redraw();};
  const sPn=mkSlider(nBox,{label:'clock size n',min:2,max:60,value:S.pn,oninput:v=>{S.pn=v;pChanged();}});
  const sPa=mkSlider(aBox,{label:'number a',min:0,max:S.pn-1,value:S.pa,oninput:v=>{S.pa=v;pChanged();}});
  const sPb=mkSlider(bBox,{label:'number b (hops / exponent)',min:0,max:30,value:S.pb,oninput:v=>{S.pb=v;pChanged();}});
  mkSeg(opBox,[['+','a + b'],['\u2212','a \u2212 b'],['\u00D7','a \u00D7 b'],['^','a ^ b'],['inv','inverse of a']],S.op,v=>{S.op=v;playInfo();A.redraw();B.redraw();});
  function pgCalc(){const n=S.pn,a=S.pa,b=S.pb,op=S.op;
    if(op==='+')return {res:(a+b)%n,txt:`${a} + ${b} = ${a+b}, ${remText(a+b,n)}`,hops:Array.from({length:Math.min(b,60)},(_,k)=>[(a+k)%n,(a+k+1)%n])};
    if(op==='\u2212')return {res:((a-b)%n+n)%n,txt:`${a} \u2212 ${b} = ${a-b}${a-b<0?`, add ${n}: ${((a-b)%n+n)%n}`:''}`,hops:Array.from({length:Math.min(b,60)},(_,k)=>[((a-k)%n+n)%n,((a-k-1)%n+n)%n])};
    if(op==='\u00D7'){const h=[];let c=0;for(let k=1;k<=Math.min(b,60);k++){const nx=(c+a)%n;h.push([c,nx]);c=nx;}return {res:(a*b)%n,txt:`${a} \u00D7 ${b} = ${a*b}, ${remText(a*b,n)}`,hops:h};}
    if(op==='^'){const h=[];let c=1%n;for(let k=1;k<=Math.min(b,60);k++){const nx=(c*a)%n;h.push([c,nx]);c=nx;}const sm=b>0?ckSqMul(a,b,n):null;return {res:b===0?1%n:sm.result,txt:`${a}^${b} mod ${n}: multiply by ${a} and wrap, ${b} times. Shortcut: ${sm?sm.rows.length:0} squaring rows instead of ${b} hops.`,hops:h};}
    const E=ckEuclid(n,a%n===0?n:a);return {res:E.inv,inv:true,E,txt:E.inv!=null?`Euclid\u2019s table: gcd = 1, t = ${E.t} \u2192 inverse = ${E.inv}. Check: ${a} \u00D7 ${E.inv} = ${a*E.inv} \u2192 mod ${n} = ${(a*E.inv)%n}.`:`gcd(${a}, ${n}) = ${E.gcd}, not 1, so ${a} has no inverse on this clock.`,hops:[]};}
  function drawPlayA(p,ctx){const n=S.pn,a=S.pa,b=S.pb,c=pgCalc(),mark={};
    if(S.op==='inv'){ckMultiples(a,n).forEach(o=>{mark[o.v]=C.ver;});mark[1]=c.res!=null?C.pub:C.sec;
      face(p,ctx,{n,title:`Spots reached by ${a} \u00D7 k on a clock of ${n}`,sub:c.res!=null?`the inverse of ${a} is ${c.res}`:`spot 1 is never reached: no inverse`,mark});return;}
    const start=S.op==='^'?1%n:(S.op==='\u00D7'?0:a);mark[start]=C.sig;mark[c.res]=C.pub;
    face(p,ctx,{n,title:`${S.op==='^'?a+'^'+b:S.op==='\u00D7'?a+' \u00D7 '+b:a+' '+S.op+' '+b} on a clock of ${n}`,sub:`lands on ${c.res}`,hops:c.hops.map(h=>[h[0],h[1],'rgba(110,168,254,.65)',2]),mark,hand:c.res});}
  function drawPlayB(p,ctx){star(p,ctx,S.pn,Math.max(2,S.pa)%S.pn||2);}
  function playInfo(){const n=S.pn,a=S.pa,c=pgCalc();const g=gcd(a,n);
    playOut.innerHTML=`<div class="kv"><span>result</span><span>${c.res==null?'\u2014':c.res}</span><span>gcd(a, n)</span><span>${n>0?gcd(a,n):'\u2014'}</span><span>inverse of a</span><span>${modinv(a,n)==null?'none':modinv(a,n)}</span></div><p class="dim">${c.txt}</p>`+(modinv(a,n)==null&&a>1?`<div class="card warn"><b class="t">No inverse</b>gcd(${a}, ${n}) = ${g}. Try a number with gcd 1, or a prime clock size.</div>`:'');}
  function fillPlay(){boxP.innerHTML='';fitP();
    boxP.append(div('',`<h2>Playground</h2><p>Pick a clock size and two numbers, choose an operation, and watch the hops. The star on the right shows the times table of <b>a</b>. <span class="dim">New here? The Lesson explains each part first.</span></p>`),opBox,nBox,aBox,bBox,playOut);playInfo();}

  /* ---------- lab: a tiny cipher on a clock (toy!) ---------- */
  let labTxt,labTbl,labLet,labEu,labMsg,labNext,labNote,laSl,lbSl;
  const lab={reset(){clearInterval(S.lab.timer);Object.assign(S.lab,{mode:'idle',idx:-1,timer:null,next:null,R:null});if(labNext)labNext.style.display='none';renderLab();A.redraw();}};
  const fitLab=()=>{S.la=Math.max(1,Math.min(S.la,S.labN-1));S.lb=Math.max(0,Math.min(S.lb,S.labN-1));if(laSl){laSl.set(S.la);laSl.setRange(1,S.labN-1);lbSl.set(S.lb);lbSl.setRange(0,S.labN-1);}};
  function labRun(){const msg=labTxt.get();if(!msg)return;const R=ckAffine(msg,S.labN,S.la,S.lb);R.msg=msg;R.n=S.labN;R.a=S.la;R.b=S.lb;R.E=ckEuclid(S.labN,S.la);S.lab.R=R;S.lab.mode='run';S.lab.idx=-1;
    labAnim(S.lab,7,i=>{S.lab.idx=i;renderLab();A.redraw();},560,()=>renderLab(),labNext);}
  const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
  function renderLab(){if(!labTbl)return;const L=S.lab;labTbl.clear();labLet.clear();labEu.clear();labEu.el.style.display='none';
    const inv=modinv(S.la,S.labN);
    labNote.innerHTML=inv!=null?`<div class="eq">inverse of a = <b>${inv}</b> <span class="dim">(not on the sliders: a \u00D7 ${inv} lands on 1)</span></div>`:`<div class="eq"><span class="no">gcd(a, n) = ${gcd(S.la,S.labN)}: no inverse, this key cannot be unlocked</span></div>`;
    if(L.mode==='idle'||!L.R){labMsg.innerHTML='<span class="dim">Type a message, then press \u201CLock and unlock\u201D.</span>';return;}
    const R=L.R,i=L.idx,ok=R.inv!=null;
    const lines=[['public','Agree on the clock and the key',`n = ${R.n}, y = (${R.a} \u00D7 x + ${R.b}) mod ${R.n}`],
      ['Alice',`turns each ${R.n===26?'letter':'symbol'} into a number x`,R.rows.filter(r=>r.x!=null).slice(0,8).map(r=>r.x).join(' ')+' \u2026'],
      ['Alice','locks: y = (a \u00D7 x + b) mod n',R.rows.filter(r=>r.y!=null).slice(0,8).map(r=>r.y).join(' ')+' \u2026'],
      ['wire','sends the locked symbols',esc(R.text)],
      ['Bob','finds the inverse of a with Euclid\u2019s table',ok?`inverse = <b>${R.inv}</b> (table below)`:`gcd = ${R.E.gcd}: <span class="no">no inverse</span>`],
      ['Bob','unlocks: x = inverse \u00D7 (y \u2212 b) mod n',ok?'every number maps back':'cannot unlock'],
      ['Bob','turns the numbers back into symbols',ok?`reads \u201C${esc(R.plain)}\u201D`:'garbage: several letters collide']];
    lines.forEach((r,k)=>{if(k<=i)labTbl.add([r[0],r[1],r[2]],k===i&&L.mode==='run'?'hl':'');});
    if(i>=1)R.rows.forEach(r=>{if(r.x==null){labLet.add([esc(r.ch===' '?'\u2423':r.ch),'\u2014','\u2014','\u2014','\u2014','\u2014','\u2014','\u2014',esc(r.ch===' '?'\u2423':r.ch)]);return;}
      labLet.add([esc(r.ch),r.x,i>=2?r.raw:'?',i>=2?r.y:'?',i>=3?esc(r.yc):'?',i>=5&&ok?r.m1:'?',i>=5&&ok?r.m2:'?',i>=6&&ok?r.back:'?',i>=6&&ok?esc(r.bc):'?']);});
    if(i>=4){labEu.el.style.display='';R.E.rows.forEach(r=>labEu.add([r.a,r.b,r.q,r.r,r.s,r.t]));}
    labMsg.innerHTML=i>=6?(ok?`<span class="ok">Done: Bob read \u201C${esc(R.plain)}\u201D. Eve saw only ${esc(R.text)}.</span>`:'<span class="no">The key has no inverse, so the message cannot be recovered. Pick a multiplier with gcd 1.</span>'):`Step ${i+1} of 7 \u2026`;}
  function drawLabA(p,ctx){const n=S.labN,a=S.la;const f=star(p,ctx,n,a,{title:`Lock key: times ${a} (plus ${S.lb}) on a clock of ${n}`,sub:gcd(a,n)===1?'a full star: every spot is reached, so it can be undone':`gcd = ${gcd(a,n)}: holes in the star, collisions`});
    if(gcd(a,n)!==1)text(ctx,'cannot be unlocked',p.w/2,p.hh-16,C.sec,14,'center','700 14px system-ui');}
  function fillLab(){boxB.innerHTML='';fitLab();
    boxB.append(div('',`<h2>Lab: lock a message with a clock</h2><p>Turn each letter into a number, <b>multiply by a key and add a shift on a clock</b>, then unlock it by multiplying by the <b>inverse</b>. <span class="dim">A toy cipher from before computers. Not real security.</span></p>`));
    const sg=div('');boxB.append(sg);mkSeg(sg,[[26,'26 letters (A\u2013Z)'],[97,'97 symbols (printable ASCII)']],S.labN,v=>{S.labN=v;if(v===97&&S.la===11)S.la=11;fitLab();lab.reset();fillNote();});
    const la=div(''),lb=div('');boxB.append(la,lb);
    laSl=mkSlider(la,{label:'multiplier a',min:1,max:S.labN-1,value:S.la,oninput:v=>{S.la=v;lab.reset();}});
    lbSl=mkSlider(lb,{label:'shift b',min:0,max:S.labN-1,value:S.lb,oninput:v=>{S.lb=v;lab.reset();}});
    labNote=div('');boxB.append(labNote);
    labTxt=mkTextInput(boxB,S.labText,v=>{S.labText=v;});
    const r=div('');boxB.append(r);mkBtn(r,'\u25B6 Lock and unlock',()=>labRun(),'pri');mkBtn(r,'Pick a valid multiplier',()=>{while(gcd(S.la,S.labN)!==1)S.la=S.la%(S.labN-1)+1;fitLab();lab.reset();});
    labNext=labSlowUI(boxB,()=>S.lab);labMsg=div('res');boxB.append(labMsg);labTbl=mkTable(['who','what','numbers']);boxB.append(labTbl.el);
    boxB.append(h('h3',{},'Symbol by symbol'));labLet=mkTable(['symbol','x','a\u00D7x+b','y','locked','y\u2212b','inv\u00D7','x back','symbol']);boxB.append(labLet.el);
    boxB.append(h('h3',{},'Bob\u2019s Euclid table (inverse of a)'));labEu=mkTable(['a','b','q','r','s','t']);boxB.append(labEu.el);
    boxB.append(div('card warn',`<b class="t">Toy, not real security</b>Only a few hundred keys exist (${ckUnits(26).length} multipliers \u00D7 26 shifts = ${ckUnits(26).length*26}), and the pattern of letters leaks through. Anyone can try every key. The <b>Diffie\u2013Hellman</b> tab shows how two strangers can agree on a key in public.`));
    const nx=div('');boxB.append(nx);mkBtn(nx,'Next tab: Diffie\u2013Hellman \u2192',()=>go('dh'),'pri');
    renderLab();function fillNote(){renderLab();}}

  /* ---------- by hand ---------- */
  const board=new Plot(cvH,(p,ctx)=>drawCkHand(p,ctx),{pan:false,zoom:false});
  const hand=new HandSheet(boxH,{key:'ck',big:'Everything here needs only a basic calculator: multiply, divide, subtract. Wrap around after every step and the numbers stay small.',gen:hwCk,build:hwCkSteps,
    numsHtml:Pp=>`clock <b>${Pp.cn}</b> &nbsp; power <b>${Pp.g}^${Pp.e} mod ${Pp.m}</b> &nbsp; inverse of <b>${Pp.a}</b> mod 26`,onGo:()=>board.redraw(),onChange:()=>board.redraw()});
  function drawCkHand(p,ctx){const Pp=hand.P,cur=hand.lesson.i,W=p.w,H=p.hh,narrow=W<480;
    ctx.fillStyle='#0b101c';ctx.fillRect(0,0,W,H);
    text(ctx,'Your worksheet board',narrow?12:18,20,C.txt,narrow?13:15,'left');text(ctx,'The clock for the step you are on.',narrow?12:18,38,C.mut,narrow?11:12.5,'left');
    const sub={x:0,y:34},q=Object.assign({},p,{hh:H-30});ctx.save();ctx.translate(0,30);
    if(cur===0){const mark={};Pp.xs.forEach((v,i)=>{if(hand.isDone(0)||hand.fieldKnown(0,'rr'+i))mark[v%Pp.cn]=C.pub;});face(q,ctx,{n:Pp.cn,title:`Clock of ${Pp.cn}`,sub:'where the remainders land',mark});}
    else if(cur<=2){const sq=dhRepMul(Pp.g,Pp.e,Pp.m),hops=[],mark={1:C.sig};let c=1;const done=hand.isDone(1)||hand.isDone(2);sq.forEach((r,i)=>{if(done||hand.fieldKnown(1,'pr'+(i+1))||i===0){hops.push([c,r.res,'rgba(110,168,254,.6)',1.8]);mark[r.res]=C.ver;}c=r.res;});if(done)mark[Pp.pow]=C.pub;face(q,ctx,{n:Pp.m,title:`${Pp.g}^k mod ${Pp.m}`,sub:'your hops so far',hops,mark});}
    else if(cur===3){const img=new Set(ckImage(Pp.mb,Pp.bad)),mark={};img.forEach(v=>mark[v]=C.ver);face(q,ctx,{n:Pp.mb,title:`Times ${Pp.bad} on a clock of ${Pp.mb}`,sub:`reaches ${img.size} of ${Pp.mb} spots (1 is ${img.has(1)?'reached':'missed'})`,mark});}
    else{const u=new Set(ckUnits(26)),mark={};for(let v=1;v<26;v++)mark[v]=u.has(v)?C.pub:C.sec;mark[Pp.a]=C.sig;if(hand.isDone(4)||hand.isDone(5))mark[Pp.inv]=C.vio;face(q,ctx,{n:26,title:'Clock of 26',sub:`green = has an inverse; ${Pp.a} (yellow) and its inverse ${Pp.inv} (violet)`,mark});}
    ctx.restore();}
  function setView(v){S.view=v;viewSeg.set(v);clearInterval(hopTimer);
    clearInterval(S.lab.timer);S.lab.timer=null;S.lab.next=null;if(labNext)labNext.style.display='none';
    boxL.style.display=v==='lesson'?'':'none';boxP.style.display=v==='play'?'':'none';boxB.style.display=v==='lab'?'':'none';boxH.style.display=v==='hand'?'':'none';
    if(v==='lesson')lesson.go(lesson.i);
    if(v==='play'){fillPlay();only([cvA,cvB]);}
    if(v==='lab'){fillLab();only([cvA]);}
    if(v==='hand'){showOnly([cvA,cvB,cvH],[cvH]);hand.enter();setTimeout(()=>board.resize(),20);}
    redrawAll();}
  setView('lesson');
  root._setView=setView;root._lesson=lesson;root._hand=hand;root._state=S;
  root._resize=()=>{A.resize();B.resize();board.resize();};
  root._ckLab={run:labRun,get state(){return S.lab;},setText:t=>{S.labText=t;if(labTxt)labTxt.inp.value=t;},set(a,b,n){S.labN=n||S.labN;S.la=a;S.lb=b;fitLab();}};
}

