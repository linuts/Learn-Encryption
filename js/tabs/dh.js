import { hwDh, hwDhOk, hwDhSteps } from '../hand-data.js';
import {
  dhDlog,
  dhExchange,
  dhIsGen,
  dhKeystream,
  dhMask,
  dhMitm,
  dhOrbit,
  dhOrder,
  dhPow,
  dhPowers,
  dhRoots,
  dhUnmask,
  sieve,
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
  ROLE,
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
  showOnly,
  sup,
  syncSliders,
  text,
  textWrap,
} from '../ui.js';

/* ================= TAB 1: Diffie-Hellman key exchange (toy) ================= */
export const DH_PRIMES=sieve(10100).filter(x=>x>=11);
export function initDH(root){
  const C={sec:'#f87171',pub:ROLE.public.color,sig:'#fbbf24',ver:ROLE.alice.color,dim:'#2a3652',box:'#131b2d',txt:'#e7ecf6',mut:'#9aa7c2',eve:ROLE.eve.color,alice:ROLE.alice.color,bob:ROLE.bob.color,vio:'#a78bfa'};
  const S={view:'lesson',pi:DH_PRIMES.indexOf(23),g:5,a:6,b:15,
    paint:0,cn:12,cx:30,lg:5,lk:3,exA:6,exB:15,ex:0,gp:13,gg:2,mitm:false,
    eve:{k:null,tries:0},labText:'hello',
    lab:{mode:'idle',idx:-1,timer:null,next:null,R:null,att:null}};
  const P=()=>DH_PRIMES[S.pi];
  const stage=h('div',{class:'stage'});
  const cvA=h('div',{class:'cv'}),cvB=h('div',{class:'cv'}),cvH=h('div',{class:'cv'});cvB.style.display='none';cvH.style.display='none';
  stage.append(cvA,cvB,cvH);
  const panel=h('aside',{class:'panel'});root.append(stage,panel);
  const viewSeg=mkSeg(panel,[['lesson','Lesson'],['play','Playground'],['lab','Lab'],['hand','By hand']],'lesson',v=>setView(v));
  const boxL=div(''),boxP=div(''),boxB=div(''),boxH=div('');panel.append(boxL,boxP,boxB,boxH);
  const eq=s=>`<div class="eq">${s}</div>`;
  const title=(ctx,s,sub)=>{text(ctx,s,18,22,C.txt,15,'left','600 15px system-ui');if(sub)text(ctx,sub,18,42,C.mut,12.5,'left');};
  const redrawAll=()=>{A.redraw();B.redraw();board.redraw();};
  function only(list){showOnly([cvA,cvB,cvH],list);setTimeout(()=>{A.resize();B.resize();},0);}

  /* ---------- shared sliders (Playground + Lab + a few lesson steps) ---------- */
  const pBox=div(''),gBox=div(''),aBox=div(''),bBox=div('');
  const fit=()=>{const p=P();S.g=Math.max(2,Math.min(p-2,S.g));S.a=Math.max(2,Math.min(Math.min(p-2,99),S.a));S.b=Math.max(2,Math.min(Math.min(p-2,99),S.b));
    sG.setRange(2,p-2);sA.setRange(2,Math.min(p-2,99));sB.setRange(2,Math.min(p-2,99));syncSliders();};
  const changed=(keepLab)=>{fit();S.eve={k:null,tries:0};if(!keepLab)lab.reset();lesson.refresh();if(S.view==='play')playInfo();redrawAll();};
  const sP=regSlider(mkSlider(pBox,{label:'clock size p (a prime)',min:0,max:DH_PRIMES.length-1,value:S.pi,fmt:i=>DH_PRIMES[i],oninput:i=>{S.pi=i;changed();}}),()=>S.pi);
  const sG=regSlider(mkSlider(gBox,{label:'public base g',min:2,max:21,value:S.g,oninput:v=>{S.g=v;changed();}}),()=>S.g);
  const sA=regSlider(mkSlider(aBox,{label:'Alice\u2019s secret a',min:2,max:21,value:S.a,oninput:v=>{S.a=v;changed();}}),()=>S.a);
  const sB=regSlider(mkSlider(bBox,{label:'Bob\u2019s secret b',min:2,max:21,value:S.b,oninput:v=>{S.b=v;changed();}}),()=>S.b);
  const X=()=>{const p=P(),g=S.g,a=S.a,b=S.b,e=dhExchange(p,g,a,b);return Object.assign({p,g,a,b},e,{ord:dhOrder(g,p),gen:dhIsGen(g,p)});};

  /* ---------- drawing ---------- */
  function drawClock(p,ctx,o){ // numbers 0..n-1 around a clock; o:{n,g,upto,orbit,title,sub}
    const n=o.n,W=p.w,H=p.hh,phone=W<560,top=o.sub?48:28,cx=W/2,cy=top+(H-top)/2,R=Math.max(phone?78:48,Math.min(W*(phone?0.46:0.42)-6,(H-top)/2-(phone?6:16)));
    const ang=v=>v/n*Math.PI*2-Math.PI/2,pos=(v,r)=>[cx+Math.cos(ang(v))*(r||R),cy+Math.sin(ang(v))*(r||R)];
    if(o.title)title(ctx,o.title,o.sub);
    ctx.strokeStyle='#2a3652';ctx.lineWidth=2;ctx.beginPath();ctx.arc(cx,cy,R,0,6.2832);ctx.stroke();
    const small=n>30,rad=small?Math.max(2.2,Math.min(4.5,R*6.28/n*0.42)):Math.max(11,Math.min(18,R*6.28/n*0.38));
    const seq=[1];if(o.g){let x=1;for(let k=1;k<=(o.upto||0);k++){x=(x*o.g)%n;seq.push(x);}}
    const hops=Math.max(0,seq.length-1);
    const orb=o.orbit?new Set(dhOrbit(o.g,n)):null,seen=new Set(seq);
    if(o.g&&o.upto){for(let k=1;k<seq.length;k++){const a=pos(seq[k-1],R),b=pos(seq[k],R);if(a[0]===b[0]&&a[1]===b[1])continue;
      const st=hopStyle(k,hops,C.pub);
      arrow(ctx,a[0],a[1],b[0],b[1],st.color,st.width,small?6:9);
      if(st.showLabel&&hops<=10){const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
        text(ctx,st.label,cx+(mx-cx)*0.58,cy+(my-cy)*0.58,k===hops?C.pub:'#d5e4fb',12,'center','700 12px ui-monospace,monospace');}}}
    for(let v=0;v<n;v++){const [x,y]=pos(v);const vis=seen.has(v)&&o.upto,inO=orb&&orb.has(v),last=o.upto&&v===seq[seq.length-1];
      const rr=last?rad+4:rad;
      if(small){dot(ctx,x,y,rr+(vis?1.5:0),last?C.pub:vis?C.alice:inO?C.pub:'#3a4764');}
      else{dot(ctx,x,y,rr,last?'#0f2a1c':vis?'#16233f':inO?'#143222':C.box,last?C.pub:vis?C.alice:inO?C.pub:'#7d8eaf');
        text(ctx,String(v),x,y,last?C.pub:C.txt,last?Math.min(16,rr*0.95):Math.min(13,rr*0.85),'center',last?'700 15px system-ui':undefined);}}
    if(small&&n>30){[0,Math.round(n/4),Math.round(n/2),Math.round(3*n/4)].forEach(v=>{const l=pos(v,R+16);text(ctx,String(v),l[0],l[1],C.mut,12,'center');});}
    if(o.upto&&seq.length){const land=pos(seq[seq.length-1],R);dot(ctx,land[0],land[1],small?7:rad+5,C.pub,'#08101f');}
    return {cx,cy,R,seq};
  }
  function mixCol(parts){const rgb=[[232,193,58],[229,72,77],[59,130,246]],s=parts[0]+parts[1]+parts[2];if(!s)return '#222';
    const c=[0,1,2].map(k=>Math.round((rgb[0][k]*parts[0]+rgb[1][k]*parts[1]+rgb[2][k]*parts[2])/s));return `rgb(${c})`;}
  function drawPaint(p,ctx,stage){
    const W=p.w,H=p.hh,narrow=W<480,R=Math.min(34,W*0.075),xs=[W*0.17,W*0.5,W*0.83],ys=[H*0.2,H*0.42,H*0.64,H*0.86];
    title(ctx,'Mixing paint: easy to mix, hard to un-mix');
    text(ctx,'Alice',xs[0],56,C.alice,15,'center','700 15px system-ui');text(ctx,'public wire (Eve listens)',xs[1],56,C.eve,narrow?11:13,'center');text(ctx,'Bob',xs[2],56,C.bob,15,'center','700 15px system-ui');
    const blob=(x,y,parts,lab,sub,ring)=>{dot(ctx,x,y,R,mixCol(parts),ring||'#e7ecf6');text(ctx,lab,x,y+R+14,C.txt,12,'center');if(sub)text(ctx,sub,x,y+R+28,C.mut,11,'center');};
    blob(xs[1],ys[0]+10,[1,0,0],'public colour','everyone has it','#e8c13a');
    if(stage>=1){blob(xs[0],ys[1],[0,1,0],'Alice\u2019s secret','never leaves her','#e5484d');blob(xs[2],ys[1],[0,0,1],'Bob\u2019s secret','never leaves him','#3b82f6');}
    if(stage>=2){blob(xs[0],ys[2],[1,1,0],'mix: public + secret','Alice sends this \u2192');blob(xs[2],ys[2],[1,0,1],'mix: public + secret','\u2190 Bob sends this');
      arrow(ctx,xs[0]+R+6,ys[2],xs[1]-4,ys[2],'#5d6b8c',2,8);arrow(ctx,xs[2]-R-6,ys[2]+12,xs[1]+4,ys[2]+12,'#5d6b8c',2,8);}
    if(stage>=3){blob(xs[0],ys[3],[1,1,1],'+ her secret again','final colour',C.pub);blob(xs[2],ys[3],[1,1,1],'+ his secret again','same final colour',C.pub);
      if(stage<4)text(ctx,'=',xs[1],ys[3],C.pub,30,'center','700 30px system-ui');}
    if(stage>=4){blob(xs[1],ys[3],[2,1,1],'Eve mixes what she saw','a different colour',C.eve);text(ctx,'\u2260',(xs[0]+xs[1])/2,ys[3],C.eve,26,'center','700 26px system-ui');text(ctx,'\u2260',(xs[1]+xs[2])/2,ys[3],C.eve,26,'center','700 26px system-ui');}
  }
  function drawExchange(p,ctx,o){ // o:{p,g,a,b,A,B,s,stage(0..6),sB,eveK}
    const k=Math.max(0.62,Math.min(1.35,(p.hh-10)/380,p.w/420));ctx.save();ctx.scale(k,k);const W=p.w/k,H=p.hh/k,narrow=W<480,bw=Math.min(150,W*0.3),bh=narrow?44:50,xa=bw/2+12,xb=W-bw/2-12,xm=W/2,fs=narrow?11.5:13;
    const box=(x,y,w,hh,col,l1,l2,fill)=>{poly(ctx,[[x-w/2,y],[x+w/2,y],[x+w/2,y+hh],[x-w/2,y+hh]],fill||C.box,col,2);text(ctx,l1,x,y+(l2?hh*0.34:hh/2),C.txt,fs,'center','600 '+fs+'px system-ui');if(l2)text(ctx,l2,x,y+hh*0.7,col,fs+1,'center','700 '+(fs+1)+'px ui-monospace,monospace');};
    if(!o.noTitle)title(ctx,'The exchange',`clock size p = ${o.p}, base g = ${o.g}`);
    const y0=64,gap=narrow?58:68;
    text(ctx,'Alice',xa,y0-8,C.alice,14,'center','700 14px system-ui');text(ctx,'Bob',xb,y0-8,C.bob,14,'center','700 14px system-ui');text(ctx,'Eve (listening)',xm,y0-8,C.eve,13,'center','700 13px system-ui');
    if(o.stage>=1){box(xa,y0,bw,bh,C.alice,'secret a',String(o.a));box(xb,y0,bw,bh,C.bob,'secret b',String(o.b));}
    if(o.stage>=2){box(xa,y0+gap,bw,bh,C.alice,`A = ${o.g}^${o.a} mod ${o.p}`,String(o.A));box(xb,y0+gap,bw,bh,C.bob,`B = ${o.g}^${o.b} mod ${o.p}`,String(o.B));arrow(ctx,xa,y0+bh+2,xa,y0+gap-2,'#5d6b8c',2,7);arrow(ctx,xb,y0+bh+2,xb,y0+gap-2,'#5d6b8c',2,7);}
    if(o.stage>=3){const ya=y0+gap+bh/2;arrow(ctx,xa+bw/2+3,ya-8,xm-bw*0.32,ya-8,C.sig,2.5,9);arrow(ctx,xb-bw/2-3,ya+8,xm+bw*0.32,ya+8,C.sig,2.5,9);
      poly(ctx,[[xm-bw*0.32,y0+gap-6],[xm+bw*0.32,y0+gap-6],[xm+bw*0.32,y0+gap+bh+92],[xm-bw*0.32,y0+gap+bh+92]],'#1d1426',C.eve,1.8);
      ['Eve sees only:',`p = ${o.p}`,`g = ${o.g}`,`A = ${o.A}`,`B = ${o.B}`].forEach((t,i)=>text(ctx,t,xm,y0+gap+8+i*(narrow?18:20),i?C.txt:C.eve,narrow?11:12.5,'center',i?'12px ui-monospace,monospace':'700 12px system-ui'));
      text(ctx,'a and b never travel',xm,y0+gap+8+5*(narrow?18:20),C.mut,narrow?10:11,'center');}
    if(o.stage>=4){const y=y0+2*gap+(narrow?56:64);box(xa,y,bw,bh,C.pub,`s = B^a mod p`,String(o.s));box(xb,y,bw,bh,C.pub,`s = A^b mod p`,String(o.sB==null?o.s:o.sB));
      arrow(ctx,xa,y0+gap+bh+2,xa,y-2,'#5d6b8c',2,7);arrow(ctx,xb,y0+gap+bh+2,xb,y-2,'#5d6b8c',2,7);
      if(o.stage>=5){text(ctx,'same number!',xm,y+bh/2-6,C.pub,13,'center','700 13px system-ui');text(ctx,'\u2190 shared secret \u2192',xm,y+bh/2+12,C.mut,11.5,'center');}
      if(o.stage>=6)text(ctx,`Eve would have to find a or b from ${o.A} or ${o.B}: the discrete logarithm.`,xm,y+bh+34,C.eve,narrow?11:12.5,'center');}
    ctx.restore();
  }
  function drawBars(p,ctx,rows,ttl,sub,sqrt){ // rows [name, label, value, colour]
    title(ctx,ttl,sub);const L=Math.min(200,p.w*0.42),bw=p.w-L-70,mx=Math.max(...rows.map(r=>r[2])),top=70,step=Math.min(54,(p.hh-top-20)/rows.length);
    rows.forEach(([n,lab,v,col],i)=>{const y=top+i*step,w=Math.max(3,bw*(sqrt?Math.sqrt(v/mx):v/mx));text(ctx,n,L-10,y,C.txt,12.5,'right');ctx.fillStyle=col;ctx.fillRect(L,y-10,w,20);text(ctx,lab,L+w+6,y,C.mut,12,'left');});
    if(sqrt)text(ctx,'bar length uses a square-root scale',18,p.hh-12,C.mut,11,'left');
  }
  function drawHops(p,ctx){ // log scale: how many hops would Eve need?
    const x=X(),W=p.w,H=p.hh,L=40,R=24,y1=H*0.56,mx=24,px=v=>L+(Math.min(v,mx)/mx)*(W-L-R);
    title(ctx,'Eve counts the hops','bar = hops she needs for YOUR p. Ticks = bigger clocks.');
    ctx.strokeStyle='#2a3652';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(L,y1);ctx.lineTo(W-R,y1);ctx.stroke();
    [[3,'1 thousand'],[6,'1 million'],[9,'1 billion'],[12,'1 trillion'],[18,'10\u00B9\u2078'],[24,'10\u00B2\u2074 \u2192']].forEach(([v,l],k)=>{const xx=px(v);ctx.beginPath();ctx.moveTo(xx,y1-6);ctx.lineTo(xx,y1+(k%2?26:8));ctx.stroke();text(ctx,l,xx,y1+(k%2?38:20),C.mut,11,'center');});
    const tries=S.eve.k!=null?S.eve.tries:x.ord,lv=Math.log10(Math.max(1,tries));
    ctx.fillStyle=S.eve.k!=null?'#2f9e5f':'#3b6fd0';ctx.fillRect(L,y1-52,Math.max(3,px(lv)-L),34);
    text(ctx,S.eve.k!=null?`found after ${S.eve.tries.toLocaleString('en-US')} hops`:`up to ${x.ord.toLocaleString('en-US')} hops for p = ${x.p}`,Math.min(W-R-10,Math.max(L+110,px(lv)+8)),y1-72,S.eve.k!=null?C.pub:C.txt,13,'left','700 13px system-ui');
    text(ctx,'Real clock (2048 bits): about 10\u2076\u00B9\u2076 hops, far off this scale.',W/2,H-24,C.eve,12.5,'center');
  }
  function drawMitm(p,ctx,mitm){
    const W=p.w,H=p.hh,narrow=W<480,xs=[W*0.14,W*0.5,W*0.86],y=H*0.3,fs=narrow?11:12.5;
    const M=dhMitm(23,5,6,15,9);
    title(ctx,mitm?'Mallory sits in the middle':'No attacker: the normal exchange');
    const who=(x,l,c)=>{dot(ctx,x,y,narrow?22:28,C.box,c);text(ctx,l,x,y,c,narrow?12:14,'center','700 13px system-ui');};
    who(xs[0],'Alice',C.alice);who(xs[2],'Bob',C.bob);if(mitm)who(xs[1],'Mallory',C.eve);
    if(!mitm){arrow(ctx,xs[0]+34,y-8,xs[2]-34,y-8,C.sig,2.5,9);arrow(ctx,xs[2]-34,y+10,xs[0]+34,y+10,C.sig,2.5,9);text(ctx,`A = ${M.A}  \u2192`,xs[1],y-24,C.sig,fs,'center');text(ctx,`\u2190  B = ${M.B}`,xs[1],y+30,C.sig,fs,'center');
      text(ctx,`Both get s = ${dhPow(M.B,6,23)}`,xs[1],H*0.58,C.pub,15,'center','700 15px system-ui');text(ctx,'Nobody checked who is on the other end.',xs[1],H*0.58+24,C.mut,fs,'center');}
    else{arrow(ctx,xs[0]+34,y-8,xs[1]-34,y-8,C.sig,2,8);arrow(ctx,xs[1]-34,y+10,xs[0]+34,y+10,C.eve,2,8);arrow(ctx,xs[1]+34,y-8,xs[2]-34,y-8,C.eve,2,8);arrow(ctx,xs[2]-34,y+10,xs[1]+34,y+10,C.sig,2,8);
      text(ctx,`A = ${M.A}`,(xs[0]+xs[1])/2,y-22,C.sig,fs,'center');text(ctx,`E = ${M.E}`,(xs[0]+xs[1])/2,y+28,C.eve,fs,'center');text(ctx,`E = ${M.E}`,(xs[1]+xs[2])/2,y-22,C.eve,fs,'center');text(ctx,`B = ${M.B}`,(xs[1]+xs[2])/2,y+28,C.sig,fs,'center');
      const row=(x,t,c)=>text(ctx,t,x,H*0.56,c,fs+1,'center','700 '+(fs+1)+'px system-ui');
      row(xs[0],`Alice's key ${M.aliceKey}`,C.alice);row(xs[1],`Mallory knows both: ${M.eveWithAlice} and ${M.eveWithBob}`,C.eve);row(xs[2],`Bob's key ${M.bobKey}`,C.bob);
      textWrap(ctx,'Alice and Bob each share a key with Mallory, not with each other. Mallory reads and re-sends everything. The fix: prove who sent A and B, with a signature (see the Hash tab).',W/2,H*0.7,C.mut,fs+0.5,'center','',W*0.86,18);}
  }
  function drawSizes(p,ctx){drawBars(p,ctx,[['X25519 public value','32 bytes',32,C.pub],['RSA-2048 key','256 bytes',256,C.ver],['DH-2048 public value','256 bytes',256,C.sig],['ML-KEM-768 public key','1,184 bytes',1184,C.vio],['ML-KEM-768 ciphertext','1,088 bytes',1088,C.vio],['Classic McEliece key','~261 KB',261120,C.sec]],'Sizes of real public values (approximate)','post-quantum KEMs trade bigger messages for safety against Shor',true);}

  /* ---------- lesson ---------- */
  const lp=23,lg=5;
  const seqText=(g,p,k)=>dhPowers(g,p,k).map((v,i)=>`${g}${sup(i+1)} = ${v}`).join(', ');
  const steps=[
  {title:'The problem: two strangers, everyone listening',
   text:`<p>Alice and Bob have never met. They can only talk through a channel that <b>everyone can hear</b>, including a snoop called <b>Eve</b>. They want to end up with <b>a shared secret</b>: a number only they know. Then they can scramble their messages with it.</p>
   <p>It sounds impossible. If every word is public, how can anything stay secret? In 1976, Whitfield Diffie and Martin Hellman found a way. It is called the <b>Diffie\u2013Hellman key exchange</b>. It is the first idea of public-key cryptography, and every other tab in this tool is a variation on it.</p>
   <p>The trick: an <b>easy-forward, hard-backward</b> puzzle (a one-way door). Next step: the idea with paint.</p>`,
   why:'Whenever your browser shows a padlock, a handshake like this happens first. This tab teaches the original.',
   tryIt:'press \u201CNext\u201D. No maths yet, just pictures.',
   enter(){only([cvA]);},
   quiz:{q:'What do Alice and Bob want at the end?',opts:['To hide the fact that they are talking','A shared secret number that Eve does not know','To send Eve a copy of their secrets'],ans:1,good:'Right. Eve may hear everything they say and still not learn the shared number.',hint:'They want something only the two of them know.'},
   draw(p,ctx){drawExchange(p,ctx,Object.assign(X(),{stage:0}));text(ctx,'Everything they say is overheard.',p.w/2,p.hh*0.5,C.eve,16,'center','600 16px system-ui');text(ctx,'Can they still end up with a shared secret?',p.w/2,p.hh*0.5+28,C.txt,14,'center');}},
  {title:'The idea: mixing paint',
   text:()=>`<p>Picture <b>paint</b> instead of numbers. Mixing is easy. <b>Un-mixing is practically impossible.</b></p><ol>
   <li>Everybody agrees on a public colour (yellow).</li><li>Alice secretly picks a colour (red), Bob picks his (blue).</li>
   <li>Each adds their secret to the public yellow and sends the <b>mixture</b> across. Eve sees both mixtures but cannot separate them.</li>
   <li>Each adds <b>their own secret</b> to the mixture they received. Alice: yellow + blue + red. Bob: yellow + red + blue.</li>
   </ol><p>Same ingredients, so the <b>same final colour</b>, though it never travelled. Eve only has the two mixtures. If she mixes them she gets two yellows, one red and one blue: <b>a different colour</b>.</p>`,
   tryIt:'press \u201CNext picture piece\u201D until the colours match.',
   ctl(el){const r=div('');el.append(r);mkBtn(r,'Next picture piece \u25B8',()=>{S.paint=Math.min(4,S.paint+1);lesson.refresh();A.redraw();},'pri');mkBtn(r,'\u21BA Start over',()=>{S.paint=0;A.redraw();});},
   enter(){only([cvA]);},
   quiz:{q:'Eve has both mixtures. Why can she not make the final colour?',opts:['She is not fast enough','She cannot un-mix them to get the secret colours, and mixing both mixtures gives the wrong amounts','Paint cannot be mixed twice'],ans:1,good:'Right. The final colour needs yellow + red + blue exactly once. Eve\u2019s mix has two yellows.',hint:'Think about how much yellow is in each mixture.'},
   more:'Real Diffie\u2013Hellman replaces \u201Cmixing\u201D with a maths operation that also does not care about the order (g\u1D43)\u1D47 = (g\u1D47)\u1D43, and that is also very hard to undo. Paint is only an analogy: the next steps build the real thing.',
   draw(p,ctx){drawPaint(p,ctx,S.paint);}},
  {title:'Clock arithmetic: counting in circles',
   text:()=>{const n=S.cn,x=S.cx;return `<p>The paint needs a real operation that mixes easily but is hard to undo. We use a <b>clock</b>. On a clock with <b>${n}</b> marks, when you pass the top you start again from 0.</p>
   <p>After <b>${x}</b> steps you land on <b>${x%n}</b>. We write <b>${x} mod ${n} = ${x%n}</b>: <b>mod</b> means \u201Cgo round the clock and keep where you land\u201D. It is the <b>remainder</b> after dividing ${x} by ${n}.</p>
   <p class="callback">New to clock arithmetic? The <a href="#clock-lesson-1">Clock tab</a> teaches it step by step: remainders with a calculator, powers, square and multiply, and inverses. This step has just enough to continue.</p>`;},
   tryIt:'drag the two sliders: add steps, or change the clock size, and watch where the arrow lands.',
   ctl(el){const a=div(''),b=div('');el.append(a,b);mkSlider(a,{label:'steps taken',min:0,max:100,value:S.cx,oninput:v=>{S.cx=v;lesson.refresh();A.redraw();}});mkSlider(b,{label:'clock size',min:5,max:24,value:S.cn,oninput:v=>{S.cn=v;lesson.refresh();A.redraw();}});},
   enter(){only([cvA]);},
   quiz:{q:'On a 12-mark clock, what is 30 mod 12?',opts:['2','6','8'],ans:1,good:'30 = 2 laps of 12 (24) plus 6 more. The remainder is 6.',hint:'Take away whole laps of 12 until less than 12 is left.'},
   more:'With a calculator: 30 \u00F7 12 = 2.5. Keep the whole part, 2. Then 2 \u00D7 12 = 24, and 30 \u2212 24 = 6. That is exactly how the By-hand worksheets get every remainder.',
   draw(p,ctx){drawClockMod(p,ctx,S.cx,S.cn,'Clock arithmetic: x mod n');}},
  {title:'Powers hopping around a clock',
   text:()=>{const k=S.lk,g=S.lg;return `<p>Now the one-way operation. Pick a base <b>g</b> and clock size <b>p = ${lp}</b>. Start at 1 and <b>multiply by g, then wrap around</b>. Each multiplication is one hop:</p>
   ${eq(seqText(g,lp,k))}<p>This is <b>g<sup>k</sup> mod ${lp}</b>. The landing spots look <b>scattered</b> (the <a href="#clock-lesson-5">Clock tab</a> shows why we wrap after every step): there is no simple pattern to tell where hop 17 lands without making the hops. Going forward is easy (multiply, wrap). Going backward (which k gave this landing spot?) looks like a guessing game.</p>`;},
   tryIt:'move the hop counter k. Then change g and see a completely different scatter.',
   ctl(el){const a=div(''),b=div('');el.append(a,b);mkSlider(a,{label:'base g',min:2,max:21,value:S.lg,oninput:v=>{S.lg=v;lesson.refresh();A.redraw();}});mkSlider(b,{label:'hops k',min:1,max:22,value:S.lk,oninput:v=>{S.lk=v;lesson.refresh();A.redraw();}});},
   enter(){only([cvA]);},
   quiz:{q:'With p = 23, what is 5\u00B2 mod 23?',opts:['2','10','25'],ans:0,good:'5 \u00D7 5 = 25, and 25 \u2212 23 = 2. The answer must be below 23.',hint:'Compute 5 \u00D7 5, then wrap around the clock of 23.'},
   more:'Real exponents have hundreds of digits, so nobody makes the hops one by one. The \u201Csquare and multiply\u201D shortcut (in the By-hand tab) reaches g^k in about as many steps as k has digits in binary.',
   draw(p,ctx){drawClock(p,ctx,{n:lp,g:S.lg,upto:S.lk,title:`${S.lg}^k mod ${lp}: hop ${S.lk}`,sub:'blue = places visited, green = where you are'});}},
  {title:'The exchange: g\u1D43 and g\u1D47',
   text:()=>{const x=Object.assign(X(),{p:lp,g:lg,a:S.exA,b:S.exB});const e=dhExchange(lp,lg,S.exA,S.exB);return `<p>The paint story in numbers. Everyone knows <b>p = ${lp}</b> and <b>g = ${lg}</b>.</p><ol>
   <li>Alice picks a secret <b>a = ${S.exA}</b> and sends <b>A = g<sup>a</sup> mod p = ${e.A}</b>.</li><li>Bob picks <b>b = ${S.exB}</b> and sends <b>B = g<sup>b</sup> mod p = ${e.B}</b>.</li>
   <li>Alice computes <b>s = B<sup>a</sup> mod p = ${e.sA}</b>. Bob computes <b>s = A<sup>b</sup> mod p = ${e.sB}</b>.</li></ol>
   <p>They match because both equal g<sup>ab</sup>: (g<sup>b</sup>)<sup>a</sup> = (g<sup>a</sup>)<sup>b</sup>. <b>Eve sees only p, g, A and B.</b> To get s she would need a or b.</p>`;},
   tryIt:'press \u201CNext message\u201D to send A and B, then change a and b: they always match.',
   ctl(el){const r=div('');el.append(r);mkBtn(r,'Next message \u25B8',()=>{S.ex=Math.min(6,S.ex+1);lesson.refresh();A.redraw();},'pri');mkBtn(r,'\u21BA',()=>{S.ex=0;A.redraw();});
     const a=div(''),b=div('');el.append(a,b);mkSlider(a,{label:'Alice\u2019s a',min:2,max:21,value:S.exA,oninput:v=>{S.exA=v;lesson.refresh();A.redraw();}});mkSlider(b,{label:'Bob\u2019s b',min:2,max:21,value:S.exB,oninput:v=>{S.exB=v;lesson.refresh();A.redraw();}});},
   enter(){S.ex=Math.max(S.ex,1);only([cvA]);},
   quiz:{q:'Which numbers can Eve see on the wire?',opts:['p, g, A and B','a and b','Only s'],ans:0,good:'Right. a and b are never sent, and s is computed locally by each side.',hint:'Only the things that are SENT can be overheard.'},
   more:'Why does (g\u1D47)\u1D43 = (g\u1D43)\u1D47? Powers of powers multiply their exponents, and a \u00D7 b = b \u00D7 a. The clock wrapping does not disturb this, because wrapping early or late gives the same remainder.',
   draw(p,ctx){const e=dhExchange(lp,lg,S.exA,S.exB);drawExchange(p,ctx,{p:lp,g:lg,a:S.exA,b:S.exB,A:e.A,B:e.B,s:e.sA,sB:e.sB,stage:S.ex});}},
  {title:'Why Eve is stuck: count the hops backward',
   text:()=>{const x=X(),t=S.eve;return `<p>Eve knows g, p and <b>A = ${x.A}</b>. She wants Alice's secret <b>a</b>: the number of hops that lands on A. This is the <b>discrete logarithm</b> problem. The only general method is to <b>try</b>: hop once, twice, three times \u2026 and stop at A.</p>
   <p>For this clock (p = <b>${x.p}</b>) she needs at most <b>${x.ord.toLocaleString('en-US')}</b> hops. ${t.k!=null?`<b class="ok">She found a match after ${t.tries.toLocaleString('en-US')} hops.</b>`:''}</p>
   <p>Every extra digit of p multiplies the work. A real clock of 2048 bits needs about <b>10<sup>616</sup></b> hops. A computer doing a trillion hops a second would not finish in the age of the universe.</p>`;},
   tryIt:'slide p bigger and press \u201CEve counts the hops\u201D. Below 10,000 she finishes instantly. The real thing is out of reach.',
   ctl(el){el.append(pBox);const r=div('');el.append(r);mkBtn(r,'\uD83D\uDD75 Eve counts the hops',()=>{const x=X(),r2=dhDlog(x.g,x.A,x.p);S.eve={k:r2.k,tries:r2.tries};lesson.refresh();A.redraw();},'pri');
     const n=div('dim','Uses your Playground values for g and a. Open the Playground to change them.');el.append(n);},
   enter(){fit();only([cvA]);},
   quiz:{q:'Why is the clock size p made huge in real life?',opts:['So the numbers look impressive','So counting the hops backward takes impossibly long','So the exchange runs faster'],ans:1,good:'Right. Forward is cheap (square and multiply); backward by counting is astronomically long.',hint:'Think about how many hops Eve must count.'},
   more:'Cleverer attacks than counting exist (baby-step giant-step, index calculus), which is why real p has 2048 bits, not just 200. A big quantum computer running Shor\u2019s algorithm would break it entirely: see the last steps.',
   draw(p,ctx){drawHops(p,ctx);}},
  {title:'Which g works? Generators',
   text:()=>{const p=S.gp,g=S.gg,orb=dhOrbit(g,p),good=dhIsGen(g,p);return `<p>Not every base g is a good choice. With p = <b>${p}</b> and g = <b>${g}</b>, the hops visit only <b>${orb.length}</b> of the ${p-1} possible numbers (1 to ${p-1}) before they repeat.</p>
   ${good?`<p><b class="ok">${g} is a generator for ${p}</b>: it visits every number. Eve has the largest possible haystack.</p>`:`<p><b class="no">${g} is a weak choice for ${p}</b>: only ${orb.length} different values ever appear, so there are fewer secrets to try. Real systems choose g (or p) carefully.</p>`}
   <p>Generators for p = ${p}: ${dhRoots(p).join(', ')}.</p>`;},
   tryIt:'change p and g. Green dots are the numbers g visits.',
   ctl(el){const a=div(''),b=div('');el.append(a,b);mkSeg(a,[[11,'p = 11'],[13,'13'],[17,'17'],[19,'19'],[23,'23']],S.gp,v=>{S.gp=v;S.gg=Math.min(S.gg,v-2);lesson.refresh();A.redraw();});
     mkSlider(b,{label:'base g',min:2,max:21,value:S.gg,oninput:v=>{S.gg=Math.min(v,S.gp-2);lesson.refresh();A.redraw();}});},
   enter(){only([cvA]);},
   quiz:{q:'If g only visits 3 numbers before repeating, what does that mean for Eve?',opts:['Nothing changes','She has only 3 possible secrets to try','The exchange stops working'],ans:1,good:'Right. The whole security rests on the size of the haystack the hops can reach.',hint:'How many different secrets could Alice have?'},
   draw(p,ctx){drawClock(p,ctx,{n:S.gp,g:S.gg,upto:dhOrder(S.gg,S.gp),orbit:true,title:`Numbers visited by ${S.gg}^k mod ${S.gp}`,sub:`order ${dhOrder(S.gg,S.gp)} \u00B7 ${dhIsGen(S.gg,S.gp)?'a generator':'NOT a generator'}`});}},
  {title:'Caution: who are you talking to?',
   text:`<p>Diffie\u2013Hellman protects against someone who only <b>listens</b>. It does not check <b>who</b> is on the other end. A <b>man-in-the-middle</b> (Mallory) can sit on the line, run one exchange with Alice and another with Bob, and relay messages. Both victims think they share a key with each other. They each share one with Mallory.</p>
   <p>The cure is to <b>authenticate</b>: Alice and Bob prove who sent A and B using <b>signatures</b>. The Hash tab shows one way to build them. Real systems (TLS) always sign the exchange.</p>`,
   tryIt:'tick \u201CMallory is in the middle\u201D.',
   ctl(el){mkChk(el,'Mallory is in the middle',S.mitm,v=>{S.mitm=v;A.redraw();});},
   enter(){only([cvA]);},
   quiz:{q:'What fixes the man-in-the-middle problem?',opts:['A bigger prime p','Signatures that prove who sent A and B','Hiding g'],ans:1,good:'Right. A bigger p does not help: Mallory is a participant, not just a listener.',hint:'The problem is identity, not size.'},
   draw(p,ctx){drawMitm(p,ctx,S.mitm);}},
  {title:'The real thing: names and sizes',
   text:`<p>What you built is real, just bigger:</p>
   <ul class="gl"><li><b>Finite-field Diffie\u2013Hellman (DH)</b>: this exact clock, with p of <b>2048 bits or more</b> (RFC 7919 groups).</li><li><b>Elliptic-curve Diffie\u2013Hellman (ECDH, X25519)</b>: the same dance, hopping on a curve instead of a clock. 32-byte values. It protects most of today\u2019s web traffic. See the <b>Elliptic curves</b> tab.</li>
   <li><b>RSA</b> is a different trick: a public padlock anyone can close. See the next tab.</li></ul>
   <p><b>Quantum warning:</b> <b>Shor\u2019s algorithm</b> (on a big quantum computer, none exists yet) would compute discrete logarithms quickly. It breaks DH, ECDH and RSA alike. That is why the other tabs exist: <b>lattice, hash-based and code-based</b> designs are the post-quantum replacements. Lattice and code ideas replace the DH handshake with a <b>KEM</b>; hash-based ones replace signatures.</p>
   <p>This tool is an <b>educational toy</b>, not real security.</p>`,
   enter(){only([cvA]);},
   quiz:{q:'Which is true about X25519?',opts:['It is Diffie\u2013Hellman on an elliptic curve','It is a post-quantum scheme','It is a hash function'],ans:0,good:'Right. X25519 is ECDH on Curve25519. Shor\u2019s algorithm breaks it, so it is not post-quantum.',hint:'The name hints at the curve it uses.'},
   draw(p,ctx){drawSizes(p,ctx);}},
  {title:'What you learned',
   text:`<p><b>The one-way door:</b> hopping forward on a clock (g<sup>a</sup> mod p) is easy. Counting hops backward (the discrete logarithm) is hard. Exchange A and B, add your own secret, and both of you land on the same number.</p>
   <p>Now play in the <b>Playground</b>, run a full exchange and mask a message in the <b>Lab</b>, or work it out with a plain calculator in <b>By hand</b>.</p>`,
   after:recapCard(['<b>Easy:</b> g<sup>a</sup> mod p, one hop at a time or with square and multiply.','<b>Hard:</b> from A, find a (the discrete logarithm).','<b>Careful:</b> it hides the secret from listeners but needs signatures to know who you talk to.'])+doorCard('dh'),
   ctl(el){const r=div('');el.append(r);mkBtn(r,'Open the Playground',()=>setView('play'));mkBtn(r,'Open the Lab: run an exchange \u2192',()=>setView('lab'),'pri');mkBtn(r,'By hand, calculator only',()=>setView('hand'));
     const r2=div('');el.append(r2);mkBtn(r2,'Next tab: RSA \u2192',()=>go('rsa'));},
   enter(){only([cvA]);},
   draw(p,ctx){const e=dhExchange(lp,lg,6,15);drawExchange(p,ctx,{p:lp,g:lg,a:6,b:15,A:e.A,B:e.B,s:e.sA,sB:e.sB,stage:6});}}
  ];
  const lesson=new Lesson(boxL,steps,{key:'dh',big:'Easy forward, hard backward. Two strangers can agree on a secret number in public because the clock is easy to hop forward on and very hard to hop backward on.',onGo:()=>{setTimeout(()=>{A.resize();B.resize();},0);}});
  const afterEl=div('');boxL.insertBefore(afterEl,lesson.nav);
  const oldRefresh=lesson.refresh.bind(lesson);
  lesson.refresh=function(){oldRefresh();const s=this.cur();const a=typeof s.after==='function'?s.after():s.after;afterEl.innerHTML=a||'';};

  /* ---------- canvases ---------- */
  const A=new Plot(cvA,(p,ctx)=>{if(S.view==='play')drawPlayA(p,ctx);else if(S.view==='lab')drawLabA(p,ctx);else{const s=lesson.cur();s.draw&&s.draw(p,ctx);}},{pan:false,zoom:false});
  const B=new Plot(cvB,(p,ctx)=>{if(S.view==='lab')drawLabB(p,ctx);else drawPlayB(p,ctx);},{pan:false,zoom:false});

  /* ---------- playground ---------- */
  const playOut=div('res');
  function drawPlayA(p,ctx){const x=X();if(x.p<=60)drawClock(p,ctx,{n:x.p,g:x.g,upto:x.a,title:`${x.g}^k mod ${x.p}: Alice hops ${x.a} times`,sub:`lands on A = ${x.A}`});
    else{title(ctx,`Clock of ${x.p} numbers`,'too many marks to draw; the numbers are in the panel');text(ctx,`A = ${x.g}^${x.a} mod ${x.p} = ${x.A}`,p.w/2,p.hh*0.45,C.pub,18,'center','700 18px ui-monospace,monospace');text(ctx,`B = ${x.g}^${x.b} mod ${x.p} = ${x.B}`,p.w/2,p.hh*0.45+34,C.sig,18,'center','700 18px ui-monospace,monospace');}}
  function drawPlayB(p,ctx){const x=X();drawExchange(p,ctx,{p:x.p,g:x.g,a:x.a,b:x.b,A:x.A,B:x.B,s:x.sA,sB:x.sB,stage:6});}
  function playInfo(){const x=X();
    const warn=[];if(x.A===1||x.B===1||x.sA===1)warn.push('A, B or s equals 1: the secret leaks. Change a, b or g.');if(!x.gen)warn.push(`g is not a generator: it visits only ${x.ord} of ${x.p-1} numbers, so Eve has fewer secrets to try.`);
    const brute=x.p<=10100?dhDlog(x.g,x.A,x.p):null;
    playOut.innerHTML=`<div class="kv"><span>A (Alice sends)</span><span>${x.A}</span><span>B (Bob sends)</span><span>${x.B}</span><span>Alice\u2019s s = B^a</span><span>${x.sA}</span><span>Bob\u2019s s = A^b</span><span>${x.sB}</span><span>match</span><span>${x.ok?'<span class="ok">same \u2714</span>':'<span class="no">different</span>'}</span><span>g visits</span><span>${x.ord} of ${x.p-1} numbers</span><span>Eve\u2019s hops (brute force)</span><span>${brute&&brute.k!=null?brute.tries.toLocaleString('en-US'):'\u2014'}</span></div>`+(warn.length?`<div class="card warn"><b class="t">Weak setting</b>${warn.join(' ')}</div>`:'');}
  function fillPlay(){boxP.innerHTML='';fit();
    boxP.append(div('',`<h2>Playground</h2><p>Change the clock size, the public base and the two secrets. The exchange always matches. <span class="dim">New here? The Lesson explains each part first.</span></p>`),h('h3',{},'Public'),pBox,gBox,h('h3',{},'Secret'),aBox,bBox,playOut);
    boxP.append(div('card warn',`<b class="t">Toy, not real security</b>These clocks are tiny (at most 4 digits) so that you can see everything. Eve breaks them by counting. Real sizes use 2048 bits or more.`));playInfo();}

  /* ---------- lab ---------- */
  let labTxt,labTbl,labLet,labMsg,labNext,eveBox;
  const lab={reset(){clearInterval(S.lab.timer);Object.assign(S.lab,{mode:'idle',idx:-1,timer:null,next:null,R:null,att:null});if(labNext)labNext.style.display='none';renderLab();A.redraw();B.redraw();}};
  const hex2=n=>n.toString(16).padStart(2,'0');
  function labRun(){const msg=labTxt.get();if(!msg)return;const x=X(),mask=dhMask(msg,x.sA,x.p),un=dhUnmask(mask,x.sB,x.p);
    S.lab.R=Object.assign({},x,{msg,mask,un,ks:dhKeystream(x.sA,x.p,Math.max(msg.length,4))});S.lab.att=null;S.lab.mode='run';S.lab.idx=-1;
    labAnim(S.lab,9,i=>{S.lab.idx=i;renderLab();A.redraw();B.redraw();},520,()=>{renderLab();},labNext);}
  function labEve(){const x=X();const r=dhDlog(x.g,x.A,x.p),sg=r.k!=null?dhPow(x.B,r.k,x.p):null,R=S.lab.R;
    let read=null;if(R&&sg!=null){read=dhUnmask(R.mask,sg,R.p).map(u=>u.ch).join('');}
    S.lab.att={k:r.k,tries:r.tries,s:sg,read,ok:sg===x.sA,haveMsg:!!R&&R.p===x.p&&R.g===x.g};S.lab.mode='att';S.eve={k:r.k,tries:r.tries};renderLab();A.redraw();B.redraw();}
  const stepLines=R=>[['public','Alice and Bob agree on p and g',`p = ${R.p}, g = ${R.g}`],
    ['Alice','picks a secret a, sends A = g^a mod p',`a = ${R.a} (kept secret) \u2192 A = <b>${R.A}</b>`],
    ['Bob','picks a secret b, sends B = g^b mod p',`b = ${R.b} (kept secret) \u2192 B = <b>${R.B}</b>`],
    ['Eve','listens to the wire',`sees p = ${R.p}, g = ${R.g}, A = ${R.A}, B = ${R.B}`],
    ['Alice','s = B^a mod p',`${R.B}^${R.a} mod ${R.p} = <b>${R.sA}</b>`],
    ['Bob','s = A^b mod p',`${R.A}^${R.b} mod ${R.p} = <b>${R.sB}</b>`+(R.ok?' (same \u2714)':' (different)')],
    ['both','toy key: keystream seeded by s',`bytes ${R.ks.slice(0,6).map(hex2).join(' ')} \u2026`],
    ['Alice','masks each letter: letter code XOR key byte',`ciphertext ${R.mask.map(m=>hex2(m.c)).join(' ')}`],
    ['Bob','unmasks with the same key bytes',`reads \u201C${R.un.map(u=>u.ch).join('').replace(/</g,'&lt;')}\u201D`]];
  function renderLab(){if(!labTbl)return;const L=S.lab,x=X();
    labTbl.clear();labLet.clear();
    if(L.mode==='idle'||!L.R){labMsg.innerHTML='<span class="dim">Type a message, then press \u201CRun the exchange\u201D.</span>';eveBox.innerHTML='';return;}
    const R=L.R;
    if(L.mode==='run'||L.mode==='att'){const upto=L.mode==='att'?8:L.idx;stepLines(R).forEach((r,i)=>{if(i<=upto)labTbl.add(r,i===L.idx&&L.mode==='run'?'hl':'');});
      if(upto>=7){R.mask.forEach((m,i)=>labLet.add([m.ch===' '?'\u2423':m.ch.replace(/</g,'&lt;'),m.code,m.ks,m.c,upto>=8?R.un[i].code:'?',upto>=8?R.un[i].ch.replace(/</g,'&lt;'):'?']));}
      labMsg.innerHTML=L.mode==='run'?(L.idx>=8?(R.ok?`<span class="ok">Done: Bob read \u201C${R.un.map(u=>u.ch).join('').replace(/</g,'&lt;')}\u201D. Eve saw only p, g, A, B and the masked bytes.</span>`:'<span class="no">The keys differ (this should not happen).</span>'):`Step ${L.idx+1} of 9 \u2026`):'<span class="dim">The exchange above is finished. Eve\u2019s result is below.</span>';}
    const a=L.att;eveBox.innerHTML=a?`<div class="card warn"><b class="t">Eve\u2019s brute force</b>${a.k==null?'She found nothing (should not happen).':`She hopped ${a.tries.toLocaleString('en-US')} time${a.tries===1?'':'s'} and landed on A = ${x.A}, so she found a secret exponent ${a.k}${a.k!==x.a?` (not Alice\u2019s ${x.a}, but equivalent: it gives the same key)`:' (the same as Alice\u2019s a)'}. Her shared number: B^${a.k} mod ${x.p} = <b>${a.s}</b>, ${a.ok?'<span class="no">the same as Alice\u2019s and Bob\u2019s</span>':'different'}.${a.haveMsg&&a.read!=null?` She reads: \u201C<b>${a.read.replace(/</g,'&lt;')}</b>\u201D.`:' Run the exchange first to give her a message to read.'} <span class="dim">A real 2048-bit clock needs about 10<sup>616</sup> hops.</span>`}</div>`:'';}
  function drawLabA(p,ctx){const L=S.lab,R=L.R;if(!R||L.mode==='idle'){drawPlayB(p,ctx);return;}
    const idx=L.mode==='att'?8:L.idx,stage=idx<0?0:idx<=0?0:idx<=1?1:idx<=2?2:idx<=3?3:idx<=4?4:5;
    drawExchange(p,ctx,{p:R.p,g:R.g,a:R.a,b:R.b,A:R.A,B:R.B,s:R.sA,sB:R.sB,stage:Math.min(6,idx>=7?6:stage)});}
  function drawLabB(p,ctx){const L=S.lab,x=X();if(L.att&&L.att.k!=null&&x.p<=60)drawClock(p,ctx,{n:x.p,g:x.g,upto:L.att.k,title:'Eve hops until she lands on A',sub:`${L.att.tries} hop${L.att.tries===1?'':'s'}`});
    else if(L.att)drawHops(p,ctx);else drawPlayA(p,ctx);}
  function fillLab(){boxB.innerHTML='';fit();
    boxB.append(div('',`<h2>Lab: run an exchange</h2><p>Pick the numbers, run the exchange step by step, mask a message with the shared number, then let Eve try to break it. <span class="dim">Toy masking, not real encryption.</span></p>`),pBox,gBox,aBox,bBox);
    labTxt=mkTextInput(boxB,S.labText,v=>{S.labText=v;});
    const r=div('');boxB.append(r);mkBtn(r,'\u25B6 Run the exchange',()=>labRun(),'pri');mkBtn(r,'\uD83D\uDD75 Eve attacks',()=>labEve());
    labNext=labSlowUI(boxB,()=>S.lab);labMsg=div('res');boxB.append(labMsg);labTbl=mkTable(['who','what','numbers']);boxB.append(labTbl.el);
    boxB.append(h('h3',{},'Letter by letter'));labLet=mkTable(['letter','code','key byte','masked','back','letter']);boxB.append(labLet.el);eveBox=div('');boxB.append(eveBox);
    boxB.append(div('card warn',`<b class="t">Toy, not real security</b>The \u201Ckey\u201D here is a random-looking byte stream seeded by s: it only shows the idea. Real systems feed s into a proper key-derivation function and a vetted cipher. With p this small, Eve finds the secret instantly.`));
    renderLab();}

  /* ---------- by hand ---------- */
  const board=new Plot(cvH,(p,ctx)=>drawDhHand(p,ctx),{pan:false,zoom:false});
  const hand=new HandSheet(boxH,{key:'dh',big:'Everything here needs only a basic calculator: multiply, divide, subtract. Wrap around the clock after every step and the numbers stay small.',gen:hwDh,build:hwDhSteps,
    getPref:()=>({p:P(),g:S.g,a:S.a,b:S.b}),canUsePref:pf=>hwDhOk(pf.p,pf.g,pf.a,pf.b),
    numsHtml:Pp=>`p = <b>${Pp.p}</b> &nbsp; g = <b>${Pp.g}</b> &nbsp; Alice\u2019s a = <b>${Pp.a}</b> &nbsp; Bob\u2019s b = <b>${Pp.b}</b>`,onGo:()=>board.redraw(),onChange:()=>board.redraw()});
  function drawDhHand(p,ctx){const Pp=hand.P,cur=hand.lesson.i,W=p.w,H=p.hh,narrow=W<480;
    ctx.fillStyle='#0b101c';ctx.fillRect(0,0,W,H);
    text(ctx,'Your worksheet board',narrow?12:18,20,C.txt,narrow?13:15,'left');text(ctx,'Numbers appear here as you work them out.',narrow?12:18,38,C.mut,narrow?11:12.5,'left');
    const kn=(i,id)=>hand.isDone(i)||hand.fieldKnown(i,id);
    const sA=kn(4,'sAv')||hand.isDone(4),sB=kn(5,'sBv')||hand.isDone(5);
    const e={p:Pp.p,g:Pp.g,a:Pp.a,b:Pp.b,A:Pp.A,B:Pp.B,s:Pp.s};
    const stage=sA||sB?(sA&&sB?5:4):(hand.isDone(2)?3:hand.isDone(1)?2:1);
    drawExchange(p,ctx,Object.assign(e,{stage:Math.max(1,stage),noTitle:true}));}
  function setView(v){S.view=v;viewSeg.set(v);
    clearInterval(S.lab.timer);S.lab.timer=null;S.lab.next=null;if(labNext)labNext.style.display='none';
    boxL.style.display=v==='lesson'?'':'none';boxP.style.display=v==='play'?'':'none';boxB.style.display=v==='lab'?'':'none';boxH.style.display=v==='hand'?'':'none';
    if(v==='lesson')lesson.go(lesson.i);
    if(v==='play'){fillPlay();only([cvA,cvB]);}
    if(v==='lab'){fillLab();only([cvA,cvB]);}
    if(v==='hand'){showOnly([cvA,cvB,cvH],[cvH]);hand.enter();setTimeout(()=>board.resize(),20);}
    redrawAll();}
  fit();setView('lesson');
  root._setView=setView;root._lesson=lesson;root._hand=hand;root._state=S;
  root._resize=()=>{A.resize();B.resize();board.resize();};
  root._dhLab={run:labRun,eve:labEve,get state(){return S.lab;},setText:t=>{S.labText=t;if(labTxt)labTxt.inp.value=t;}};
}

