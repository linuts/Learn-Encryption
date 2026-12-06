import { go } from '../router.js';
import {
  Lesson,
  Plot,
  arrow,
  div,
  doorCard,
  h,
  mkBtn,
  mkSeg,
  poly,
  recapCard,
  text,
  textWrap,
} from '../ui.js';

/* ================= TAB 7: Summary, what we learned (wrap-up) ================= */
export function initSummary(root){
  const C={sec:'#f87171',pub:'#4ade80',sig:'#fbbf24',ver:'#6ea8fe',box:'#131b2d',txt:'#e7ecf6',mut:'#9aa7c2',eve:'#fb923c',vio:'#a78bfa',dim:'#3a4764'};
  const S={view:'lesson',sz:'kem',gi:0,score:0,order:[0,1,2,3,4,5],ans:[],done:false};
  const stage=h('div',{class:'stage'});const cvA=h('div',{class:'cv'});stage.append(cvA);
  const panel=h('aside',{class:'panel'});root.append(stage,panel);
  const viewSeg=mkSeg(panel,[['lesson','Lesson'],['play','Match the door']],'lesson',v=>setView(v));
  const boxL=div(''),boxP=div('');panel.append(boxL,boxP);
  const ttl=(ctx,s,sub)=>{text(ctx,s,18,22,C.txt,15,'left','600 15px system-ui');if(sub)text(ctx,sub,18,42,C.mut,12.5,'left');};
  const box=(ctx,x,y,w,hh,col,fill)=>{poly(ctx,[[x,y],[x+w,y],[x+w,y+hh],[x,y+hh]],fill||C.box,col,2);};

  /* ---------- facts (checked against NIST FIPS 203/204/205, NIST IR 8545 and the Cloudflare blog, Dec 2026) ---------- */
  const FAM=[ // name, door, tab, broken by Shor?
    {id:'clock',name:'Clock arithmetic',tab:'clock',easy:'powers, products',hard:'undo a power',col:C.ver,node:'the stage'},
    {id:'dh',name:'Diffie\u2013Hellman',tab:'dh',easy:'g^a mod p',hard:'find a',col:C.sec,node:'shared secret'},
    {id:'rsa',name:'RSA',tab:'rsa',easy:'p \u00D7 q',hard:'factor N',col:C.sec,node:'public padlock'},
    {id:'ecc',name:'Elliptic curves',tab:'ecc',easy:'k\u00B7P',hard:'find k',col:C.sec,node:'DH on a curve'},
    {id:'lattice',name:'Lattices',tab:'lattice',easy:'add noise',hard:'nearest dot',col:C.pub,node:'post-quantum KEM'},
    {id:'code',name:'Code-based',tab:'code',easy:'flip a few bits',hard:'which bits?',col:C.pub,node:'post-quantum KEM'},
    {id:'hash',name:'Hash-based',tab:'hash',easy:'climb a chain',hard:'climb back',col:C.pub,node:'post-quantum signatures'}];
  const fam=id=>FAM.find(f=>f.id===id);

  function drawJourney(p,ctx){
    const W=p.w,H=p.hh,narrow=W<480,bw=Math.min(narrow?112:150,W*0.3),bh=narrow?52:58,fs=narrow?10.5:12;
    ttl(ctx,'The journey',narrow?'tap a button below to jump':'every node: the one-way door (easy forward, hard backward)');
    const ys=[H*0.15,H*0.3,H*0.46,H*0.64,H*0.84].map(v=>Math.max(56,v));
    const node=(f,cx,cy)=>{const x=cx-bw/2,y=cy-bh/2;box(ctx,x,y,bw,bh,f.col);text(ctx,f.name,cx,y+13,C.txt,fs+1,'center','700 '+(fs+1)+'px system-ui');
      text(ctx,'\u2192 easy: '+f.easy,cx,y+29,C.pub,fs-0.5,'center');text(ctx,'\u2190 hard: '+f.hard,cx,y+43,C.sec,fs-0.5,'center');return {cx,cy,x,y};};
    const ln=(a,b)=>arrow(ctx,a.cx,a.cy+bh/2+1,b.cx,b.cy-bh/2-2,'#5d6b8c',2,8);
    const nClock=node(fam('clock'),W/2,ys[0]),nDh=node(fam('dh'),W/2,ys[1]);
    const nRsa=node(fam('rsa'),W*0.27,ys[2]),nEcc=node(fam('ecc'),W*0.73,ys[2]);
    ln(nClock,nDh);ln(nDh,nRsa);ln(nDh,nEcc);
    const sw=Math.min(W-30,330),sx=W/2-sw/2,sy=ys[3]-22;
    box(ctx,sx,sy,sw,44,C.sec,'#2a1620');text(ctx,'Shor\u2019s algorithm',W/2,sy+15,C.sec,fs+2,'center','700 '+(fs+2)+'px system-ui');text(ctx,'a big quantum computer opens the three red doors',W/2,sy+32,C.mut,fs,'center');
    arrow(ctx,nRsa.cx,nRsa.cy+bh/2+1,W*0.4,sy-1,'#5d6b8c',2,8);arrow(ctx,nEcc.cx,nEcc.cy+bh/2+1,W*0.6,sy-1,'#5d6b8c',2,8);
    const xs=[W*0.2,W*0.5,W*0.8],nodes=[fam('lattice'),fam('code'),fam('hash')].map((f,i)=>node(f,xs[i],ys[4]));
    nodes.forEach(n=>arrow(ctx,W/2,sy+45,n.cx,n.cy-bh/2-2,C.pub,2,8));
    text(ctx,'new handshake (KEM)',W*0.35,ys[4]-bh/2-14,C.pub,fs-1,'center');text(ctx,'signatures',W*0.8,ys[4]-bh/2-14,C.pub,fs-1,'center');
  }
  const LEV={broken:['broken (Shor)',0.07,C.sec],weak:['weakened a little',0.8,C.sig],safe:['believed safe',1,C.pub]};
  const ROWS=[['DH / ECDH (X25519)','broken','strong'],['RSA (2048)','broken','strong'],['Elliptic-curve signatures','broken','strong'],
    ['ML-KEM (lattice, FIPS 203)','safe','strong'],['ML-DSA (lattice, FIPS 204)','safe','strong'],['HQC / Classic McEliece (code)','safe','strong'],['SLH-DSA (hash, FIPS 205)','weak','strong']];
  function drawSecurity(p,ctx){
    const W=p.w,H=p.hh,narrow=W<480,L=narrow?W*0.34:W*0.3,R=14,top=64,rh=Math.min(54,(H-top-44)/ROWS.length),fs=narrow?10.5:12;
    ttl(ctx,'How each family fares',narrow?'blue: today. Coloured: against a quantum computer':'blue bar: against today\u2019s computers.  coloured bar: against a big quantum computer');
    ROWS.forEach(([n,q],i)=>{const y=top+i*rh,bw=W-L-R;text(ctx,n,L-8,y+rh*0.38,C.txt,fs,'right');
      ctx.fillStyle='#3b6fd0';ctx.fillRect(L,y+rh*0.1,bw,rh*0.28);text(ctx,'no known practical attack',L+6,y+rh*0.24,'#dbeafe',fs-1.5,'left');
      const lv=LEV[q];ctx.fillStyle=lv[2];ctx.fillRect(L,y+rh*0.46,Math.max(4,bw*lv[1]),rh*0.28);text(ctx,lv[0],L+Math.max(4,bw*lv[1])+6>W-R-80?L+8:L+Math.max(4,bw*lv[1])+6,y+rh*0.6,lv[1]>0.5?'#06210f':C.mut,fs-1.5,'left');});
    text(ctx,'\u201Cbelieved safe\u201D means nobody has found a quick attack yet. It is not a proof.',W/2,H-22,C.mut,fs,'center');
  }
  const SZ={kem:{title:'Key exchange: sizes in bytes (log scale)',rows:[['X25519',32,32],['DH-2048',256,256],['RSA-2048',256,256],['ML-KEM-768',1184,1088],['HQC-128',2249,4497],['Classic McEliece',261120,96]],h1:'public key',h2:'ciphertext / reply'},
    sig:{title:'Signatures: sizes in bytes (log scale)',rows:[['Ed25519',32,64],['RSA-2048',256,256],['ML-DSA-65',1952,3309],['SLH-DSA-128s',32,7856]],h1:'public key',h2:'signature'}};
  function drawSizes(p,ctx){const W=p.w,H=p.hh,narrow=W<480,Z=SZ[S.sz],L=narrow?W*0.3:W*0.26,R=70,top=78,rh=Math.min(56,(H-top-60)/Z.rows.length),fs=narrow?10.5:12;
    ttl(ctx,Z.title,'blue: '+Z.h1+'.  violet: '+Z.h2);
    const lx=v=>L+(Math.log10(v)-1)/(6-1)*(W-L-R);
    [10,100,1000,10000,100000,1000000].forEach(v=>{const x=lx(v);ctx.strokeStyle='#243049';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,top-8);ctx.lineTo(x,top+rh*Z.rows.length);ctx.stroke();text(ctx,v>=1000?(v/1000)+'K':String(v),x,top+rh*Z.rows.length+12,C.mut,10.5,'center');});
    Z.rows.forEach(([n,a,b],i)=>{const y=top+i*rh,pq=/ML|HQC|McEliece|SLH/.test(n);text(ctx,n,L-8,y+rh*0.4,pq?C.pub:C.txt,fs,'right','600 '+fs+'px system-ui');
      ctx.fillStyle=pq?'#3b9a6a':'#3b6fd0';ctx.fillRect(L,y+rh*0.1,Math.max(2,lx(a)-L),rh*0.3);text(ctx,a.toLocaleString('en-US'),lx(a)+5,y+rh*0.25,C.mut,fs-1.5,'left');
      ctx.fillStyle='#7c5cd6';ctx.fillRect(L,y+rh*0.5,Math.max(2,lx(b)-L),rh*0.3);text(ctx,b.toLocaleString('en-US'),lx(b)+5,y+rh*0.65,C.mut,fs-1.5,'left');});
    text(ctx,'green names are post-quantum designs: bigger, but believed safe',W/2,H-18,C.mut,fs-0.5,'center');}
  function drawHarvest(p,ctx){const W=p.w,H=p.hh,narrow=W<480,fs=narrow?11:13,bw=Math.min(150,W*0.28),y=H*0.3,bh=64,xs=[W*0.18,W*0.5,W*0.82];
    ttl(ctx,'Harvest now, decrypt later','why the key exchange is upgraded first');
    [['Today','someone records your encrypted traffic',C.ver],['Years pass','the recording sits in storage',C.mut],['Q-day','a big quantum computer opens the old key exchange',C.sec]].forEach(([t,s,c],i)=>{box(ctx,xs[i]-bw/2,y,bw,bh,c);text(ctx,t,xs[i],y+16,C.txt,fs+1,'center','700 '+(fs+1)+'px system-ui');textWrap(ctx,s,xs[i],y+34,C.mut,fs-1.5,'center','',bw-12,13);});
    arrow(ctx,xs[0]+bw/2+3,y+bh/2,xs[1]-bw/2-3,y+bh/2,'#5d6b8c',2,8);arrow(ctx,xs[1]+bw/2+3,y+bh/2,xs[2]-bw/2-3,y+bh/2,'#5d6b8c',2,8);
    const hy=H*0.62,hw=Math.min(W-30,360);box(ctx,W/2-hw/2,hy,hw,70,C.pub,'#0f2a1c');
    text(ctx,'Hybrid handshake today',W/2,hy+16,C.pub,fs+1,'center','700 '+(fs+1)+'px system-ui');text(ctx,'X25519 (curve DH)  +  ML-KEM-768 (lattice)',W/2,hy+37,C.txt,fs,'center');text(ctx,'break one and the other still protects you',W/2,hy+56,C.mut,fs-1,'center');}
  const TOY=[['Clock','a few digits','hundreds of digits'],['Diffie\u2013Hellman','p under 10,100','p of 2048 bits or more'],['RSA','N under a few hundred','N of 2048 bits or more'],['Elliptic curves','a curve over a tiny clock','curves over 255-bit clocks (X25519)'],['Lattices','2 dimensions','hundreds (ML-KEM-768: 768 numbers)'],['Hash-based','toy hash, few bits','standard hashes, 128 bits or more'],['Code-based','tiny codes, 4\u20138 bits','thousands of bits (Classic McEliece, HQC)']];
  function drawToy(p,ctx){const W=p.w,H=p.hh,narrow=W<480,fs=narrow?10:12,top=70,rh=Math.min(52,(H-top-12)/TOY.length),c1=W*0.03+8,c2=narrow?W*0.3:W*0.28,c3=narrow?W*0.64:W*0.62;
    ttl(ctx,'Toy size vs real size','what the tabs shrank so that you could see everything');
    text(ctx,'tab',c1,top-10,C.mut,fs,'left');text(ctx,'in this tool',c2,top-10,C.sig,fs,'left');text(ctx,'in real systems',c3,top-10,C.pub,fs,'left');
    TOY.forEach(([a,b,c],i)=>{const y=top+i*rh+rh/2;if(i%2===0){ctx.fillStyle='rgba(255,255,255,.03)';ctx.fillRect(8,y-rh/2,W-16,rh);}text(ctx,a,c1,y,C.txt,fs+0.5,'left','600 '+(fs+0.5)+'px system-ui');
      textWrap(ctx,b,c2,y-(narrow?6:0),C.sig,fs,'left','',c3-c2-8,13);textWrap(ctx,c,c3,y-(narrow?6:0),C.pub,fs,'left','',W-c3-10,13);});}
  function drawLessons(p,ctx){const W=p.w,H=p.hh,narrow=W<480,fs=narrow?12:14;ttl(ctx,'Six one-liners to keep');
    const L=['1. Wrap-around arithmetic is the stage.','2. Easy forward, hard backward: the one-way door.','3. A shared secret in public needs a one-way door.','4. Shor opens the DH, RSA and curve doors.','5. Lattices and codes swap in new doors.','6. Hash trees give signatures from hashes alone.'];
    L.forEach((t,i)=>text(ctx,t,W*0.06,70+i*Math.min(48,(H-90)/6),i===3?C.sec:i>=4?C.pub:C.txt,fs,'left','600 '+fs+'px system-ui'));}
  function drawBlank(p,ctx){drawJourney(p,ctx);}

  /* ---------- lesson ---------- */
  const jumpBtns=el=>{const r=div('');el.append(h('div',{class:'dim'},'Jump to a tab:'),r);FAM.forEach(f=>mkBtn(r,f.name,()=>go(f.tab)));};
  const steps=[
  {title:'The journey: from a clock to post-quantum',
   text:`<p>You have walked a long road. It started with a <b>clock</b>: add, multiply and wrap around. <b>Diffie\u2013Hellman</b> used it to agree on a secret in public. <b>RSA</b> built a public padlock from factoring. <b>Elliptic curves</b> repeated the Diffie\u2013Hellman dance on a curve.</p>
   <p>All three rest on a <b>one-way door</b>: easy forward, hard backward. A big quantum computer running <b>Shor\u2019s algorithm</b> (none exists yet) opens those three doors. So the world is moving to new doors: <b>lattices and codes</b> for the handshake, <b>hashes</b> for signatures.</p>`,
   why:'Each tab is one stop on this map. The red doors are the ones Shor opens, the green ones are the replacements.',
   tryIt:'use the buttons to jump to any tab and come back.',ctl:jumpBtns,
   quiz:{q:'Which three doors does Shor\u2019s algorithm open?',opts:['Lattice, code and hash','Diffie\u2013Hellman, RSA and elliptic curves','Clock, hash and code'],ans:1,good:'Right. Those three rest on discrete logarithms or factoring, which Shor solves quickly.',hint:'Look at the red boxes on the map.'},
   more:'Shor\u2019s algorithm needs a large, error-corrected quantum computer. None exists today, but recorded data can wait (see step 4).',
   draw:drawJourney},
  {title:'Who survives a quantum computer?',
   text:`<p>Against today\u2019s computers, all of these are fine at real sizes (the blue bars). Against a big quantum computer the story splits:</p>
   <ul class="gl"><li><b>Broken:</b> Diffie\u2013Hellman, RSA and elliptic-curve schemes. Shor\u2019s algorithm solves their hard problem in reasonable time.</li>
   <li><b>Believed safe:</b> lattice (<b>ML-KEM</b>, <b>ML-DSA</b>) and code-based (<b>HQC</b>, Classic McEliece) designs. No quick quantum attack is known.</li>
   <li><b>Weakened a little:</b> hash-based <b>SLH-DSA</b>. Grover\u2019s search only speeds up brute force, roughly halving the bits, which the standard sizes already cover.</li></ul>
   <p>NIST published <b>FIPS 203 (ML-KEM)</b>, <b>FIPS 204 (ML-DSA)</b> and <b>FIPS 205 (SLH-DSA)</b> in August 2024, and selected <b>HQC</b> in March 2025 as a backup to ML-KEM.</p>`,
   why:'\u201CBelieved safe\u201D is a bet, not a proof. That is why NIST also picked a backup built on different maths (codes).',
   quiz:{q:'What does \u201Cbelieved safe\u201D mean for a post-quantum scheme?',opts:['It has been proven impossible to break','Experts have searched hard and found no quick attack, but there is no proof','It is unbreakable by anyone'],ans:1,good:'Right. Some candidates fell to ordinary computers in 2022, for example SIKE and Rainbow.',hint:'Think of how the maths has been tested.'},
   more:`Sources (checked Dec 2026): NIST FIPS 203, 204 and 205 (published 13 Aug 2024); NIST news, 11 Mar 2025: HQC selected as a backup to ML-KEM, draft standard expected about a year later and a final one in 2027; NIST IR 8545 (fourth-round status report). Classic McEliece was studied in round four but is not being standardized by NIST. In 2022 SIKE (Castryck\u2013Decru, about an hour on one core) and the Rainbow signature (Beullens, about 53 hours on a laptop) were broken with ordinary computers.`,
   draw:drawSecurity},
  {title:'The price: bigger keys and messages',
   text:()=>S.sz==='kem'?`<p>Safety from quantum computers costs bytes. A curve public value (<b>X25519</b>) is <b>32 bytes</b>. <b>ML-KEM-768</b> uses <b>1,184 bytes</b> for the public key and <b>1,088</b> for the ciphertext. <b>HQC-128</b> is bigger still (2,249 and 4,497 bytes). <b>Classic McEliece</b> has a tiny reply (96 bytes) but a public key of about <b>261 KB</b>.</p><p>The chart uses a <b>log scale</b>: every gridline is 10 times more.</p>`:`<p>Signatures grow too. <b>Ed25519</b> signs with 64 bytes. <b>ML-DSA-65</b> needs <b>3,309 bytes</b> (public key 1,952). <b>SLH-DSA-128s</b> has a tiny 32-byte public key but a <b>7,856-byte</b> signature: it uses only hashes, so it is the most conservative bet.</p><p>The chart uses a <b>log scale</b>: every gridline is 10 times more.</p>`,
   why:'Bigger messages are the main cost of post-quantum cryptography today, much more than speed.',
   tryIt:'switch between key exchange and signatures.',
   ctl(el){mkSeg(el,[['kem','Key exchange'],['sig','Signatures']],S.sz,v=>{S.sz=v;lesson.refresh();A.redraw();});},
   quiz:{q:'What is the main price of the post-quantum designs?',opts:['They are much slower to type','Larger keys, ciphertexts or signatures','They need a quantum computer'],ans:1,good:'Right. Sizes go from tens of bytes to kilobytes.',hint:'Look at the bars.'},
   more:'Sizes from NIST FIPS 203 (ML-KEM-768: 1,184 / 1,088 bytes), FIPS 204 (ML-DSA-65: 1,952-byte key, 3,309-byte signature) and FIPS 205 (SLH-DSA-128s: 32-byte key, 7,856-byte signature); HQC-128 from NIST IR 8545 (2,249-byte key, 4,497-byte ciphertext). X25519 (32 bytes), Ed25519 (32-byte key, 64-byte signature), RSA-2048 (256 bytes) and Classic McEliece (261,120-byte key, 96-byte ciphertext) are the usual published sizes.',
   draw:drawSizes},
  {title:'Harvest now, decrypt later, and the hybrid',
   text:`<p>Why hurry if no big quantum computer exists? Because an attacker can <b>record encrypted traffic today</b> and open it years later. This is called <b>harvest now, decrypt later</b>. Secrets that must stay secret for many years need a quantum-safe key exchange <b>now</b>.</p>
   <p>The practical answer is a <b>hybrid</b>: run the old exchange and the new one together and combine the results. Browsers and servers already do this with <b>X25519 + ML-KEM-768</b> (called <b>X25519MLKEM768</b>). If ML-KEM ever failed, X25519 still protects you against today\u2019s attackers. If a quantum computer arrived, ML-KEM still protects you.</p>`,
   why:'The hybrid is the careful path: it can only be as weak as the stronger of its two halves.',
   quiz:{q:'Why use a hybrid of X25519 and ML-KEM?',opts:['It is shorter than either alone','If one half is broken, the other still protects you','It makes Shor\u2019s algorithm easier'],ans:1,good:'Right. The attacker has to break both.',hint:'Think of two locks on one door.'},
   more:'Sources: Cloudflare, \u201CState of the post-quantum Internet in 2025\u201D (28 Oct 2025): X25519MLKEM768 is enabled by default in current browsers and TLS stacks (Chrome 131 and later) and by the last week of October 2025 a majority of human-initiated traffic to Cloudflare used post-quantum key agreement. The hybrid public share is 32 + 1,184 = 1,216 bytes, about 1.2 KB.',
   draw:drawHarvest},
  {title:'What each toy left out',
   text:`<p>Every tab is an <b>educational toy</b>. Honest caveats:</p>
   <ul class="gl"><li><b>Tiny sizes:</b> real systems use numbers hundreds or thousands of times bigger, so brute force is hopeless.</li>
   <li><b>No identity:</b> Diffie\u2013Hellman alone cannot tell who is on the other end. Real handshakes add signatures.</li>
   <li><b>Textbook RSA:</b> real RSA adds random padding (OAEP, PSS). Without it, plain RSA leaks.</li>
   <li><b>Side channels:</b> real code must take the same time whatever the secret, or timing leaks it.</li>
   <li><b>Simplified post-quantum maths:</b> the lattice tab uses 2 dimensions and a picture, real ML-KEM uses structured modules and carefully chosen noise. The hash and code tabs use tiny stand-ins.</li>
   <li><b>Toy masking:</b> the Lab ciphers show the idea, but real systems feed the key into vetted ciphers such as AES.</li></ul>
   <p><b>Never use this tool to protect real data.</b></p>`,
   why:'Understanding the idea is the goal. Building the real thing safely takes years of expert review.',
   quiz:{q:'Is it safe to protect real secrets with the numbers from these tabs?',opts:['Yes, if you use big sliders','No, they are toys: tiny sizes and missing safety features','Only for text messages'],ans:1,good:'Right. Use vetted libraries and standard parameter sets.',hint:'Look at the badge at the top.'},
   draw:drawToy},
  {title:'Six lessons to keep, and a quick check',
   text:`<ol><li><b>Clock arithmetic</b> (wrap around) is the stage for everything.</li><li>A <b>one-way door</b>: easy forward, hard backward.</li><li>A <b>shared secret in public</b> needs a one-way door (Diffie\u2013Hellman).</li><li><b>Shor\u2019s algorithm</b> opens the Diffie\u2013Hellman, RSA and elliptic-curve doors.</li><li><b>Lattices and codes</b> give new doors for the handshake; <b>hashes</b> give signatures.</li><li>The price is <b>size</b>, and the safety is a <b>well-tested bet</b>, not a proof.</li></ol>
   <p>Test yourself with the <b>Match the door</b> game.</p>`,
   after:recapCard(['<b>Easy forward, hard backward</b> is the idea behind every tab.','<b>Quantum:</b> Shor breaks the three classical doors; Grover only trims the others.','<b>Today:</b> hybrid X25519 + ML-KEM in browsers; signatures migrate more slowly.','<b>Toys:</b> real systems are far larger and carefully engineered.'])+doorCard(''),
   ctl(el){const r=div('');el.append(r);mkBtn(r,'Play: match the door',()=>setView('play'),'pri');mkBtn(r,'Back to the Clock tab',()=>go('clock'));},
   draw:drawLessons}
  ];
  const lesson=new Lesson(boxL,steps,{key:'summary',big:'Every tab is the same story: a door that is easy to walk through and hard to walk back. Quantum computers open three of the doors, so we moved to new ones.',onGo:()=>setTimeout(()=>A.resize(),0)});
  const afterEl=div('');boxL.insertBefore(afterEl,lesson.nav);
  const oldRefresh=lesson.refresh.bind(lesson);
  lesson.refresh=function(){oldRefresh();const s=this.cur();const a=typeof s.after==='function'?s.after():s.after;afterEl.innerHTML=a||'';};
  const A=new Plot(cvA,(p,ctx)=>{if(S.view==='play')drawGame(p,ctx);else{const s=lesson.cur();s.draw&&s.draw(p,ctx);}},{pan:false,zoom:false});

  /* ---------- game: match the hard problem to the tab ---------- */
  const Q=[['Given g^a mod p, find a.','dh'],['Given N = p \u00D7 q, find p and q.','rsa'],['Given P and Q = k\u00B7P on a curve, find k.','ecc'],['Given a dot with a little noise, find the nearest grid dot (with messy arrows).','lattice'],['Given a scrambled word with a few flipped bits, find which bits flipped.','code'],['Given the top of a hash chain, climb back down the chain.','hash']];
  const gameBox=div('');
  function drawGame(p,ctx){const W=p.w,H=p.hh;ttl(ctx,'Match the door',`${Math.min(S.gi+(S.done?0:1),Q.length)} of ${Q.length}  \u00B7  score ${S.score}`);drawJourneyLite(p,ctx);}
  function drawJourneyLite(p,ctx){const W=p.w,H=p.hh,narrow=W<480,fs=narrow?11:13,cur=S.done?-1:S.order[S.gi],cx=W/2,cy=H*0.5,R=Math.min(W*0.36,H*0.3);
    FAM.filter(f=>f.id!=='clock').forEach((f,i,arr)=>{const a=i/arr.length*6.2832-1.5708,x=cx+Math.cos(a)*R,y=cy+Math.sin(a)*R,hot=Q[cur]&&Q[cur][1]===f.id,ans=S.ans[S.gi]&&S.ans[S.gi].pick===f.id;
      const bw=narrow?86:104,bh=34;box(ctx,x-bw/2,y-bh/2,bw,bh,hot&&S.ans[S.gi]?C.pub:ans?C.sec:f.col,hot&&S.ans[S.gi]?'#0f2a1c':C.box);text(ctx,f.name,x,y,C.txt,fs-1,'center','600 '+(fs-1)+'px system-ui');});
    text(ctx,S.done?`Final score: ${S.score} of ${Q.length}`:'Which door is the hard backward step of?',cx,cy-6,S.done?C.pub:C.txt,narrow?14:16,'center','700 15px system-ui');
    if(S.done)text(ctx,S.score===Q.length?'Perfect. You know all six doors.':'Press \u201CPlay again\u201D to try for six.',cx,cy+18,C.mut,fs,'center');}
  function fillGame(){boxP.innerHTML='';boxP.append(div('',`<h2>Match the door</h2><p>Each puzzle is the <b>hard backward step</b> of one family. Pick the family it belongs to.</p>`),gameBox);renderGame();}
  function renderGame(){gameBox.innerHTML='';
    if(S.done){gameBox.append(div('card recap',`<b class="t">Done: ${S.score} of ${Q.length}</b>${S.score===Q.length?'You matched every door.':'Review the tabs you missed and try again.'}`));const r=div('');gameBox.append(r);mkBtn(r,'\u21BA Play again',()=>{startGame();},'pri');return;}
    const q=Q[S.order[S.gi]],a=S.ans[S.gi];
    gameBox.append(div('eq',`<b>${S.gi+1}.</b> ${q[0]}`));const r=div('');gameBox.append(r);
    FAM.filter(f=>f.id!=='clock').forEach(f=>{const b=mkBtn(r,f.name,()=>{if(S.ans[S.gi])return;const ok=f.id===q[1];if(ok)S.score++;S.ans[S.gi]={pick:f.id,ok};renderGame();A.redraw();});if(a){b.disabled=true;if(f.id===q[1])b.classList.add('pri');}});
    if(a){gameBox.append(div('res',a.ok?`<span class="ok">Correct.</span> ${doorLine(q[1])}`:`<span class="no">Not quite.</span> That is the door of <b>${fam(q[1]).name}</b>. ${doorLine(q[1])}`));
      const n=div('');gameBox.append(n);mkBtn(n,S.gi>=Q.length-1?'See my score':'Next puzzle \u25B8',()=>{if(S.gi>=Q.length-1)S.done=true;else S.gi++;renderGame();A.redraw();},'pri');mkBtn(n,'Open that tab',()=>go(fam(q[1]).tab));}}
  const doorLine=id=>{const f=fam(id);return `Easy: ${f.easy}. Hard: ${f.hard}.`;};
  function startGame(){const o=[0,1,2,3,4,5];for(let i=o.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[o[i],o[j]]=[o[j],o[i]];}S.order=o;S.gi=0;S.score=0;S.ans=[];S.done=false;renderGame();A.redraw();}

  function setView(v){if(v==='lab'||v==='hand')v='play';S.view=v;viewSeg.set(v);
    boxL.style.display=v==='lesson'?'':'none';boxP.style.display=v==='play'?'':'none';
    if(v==='lesson')lesson.go(lesson.i);
    if(v==='play'){fillGame();}
    setTimeout(()=>A.resize(),0);A.redraw();}
  startGame();setView('lesson');
  root._setView=setView;root._lesson=lesson;root._state=S;root._Q=Q;root._fam=fam;root._resize=()=>A.resize();
}

