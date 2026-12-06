import { hwCode, hwCodeSteps } from '../hand-data.js';
import {
  CODES,
  HAM_H,
  binom,
  codeLabDecrypt,
  codeLabEncrypt,
  errorPatterns,
  gf2VecMat,
  hamDecode,
  hamEncode,
  hamSyndrome,
  hamSyndromeBits,
  log10Binom,
  mceAttack,
  mceDecrypt,
  mceEncrypt,
  mceKeygen,
  mulberry32,
  nibbleBits,
  printable,
  randomError,
  weight,
  xorv,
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
  h,
  labAnim,
  labSlowUI,
  mkBtn,
  mkSeg,
  mkSlider,
  mkTable,
  mkTextInput,
  pill,
  recapCard,
  regSlider,
  showOnly,
  sup,
  text,
  textWrap,
} from '../ui.js';

/* ================= TAB 5: Code-based encryption (toy McEliece / HQC style) ================= */
export function initCode(root){
  const S={code:'ham',seed:7,t:1,m:11,flip:0,rflip:5,e:null,dec:0,view:'lesson',att:{running:false,tries:0,total:0,found:[],pat:null},
    lab:{mode:'idle',idx:-1,timer:null,next:null,enc:null,dec:null,att:null},rng:mulberry32(4242)};
  let _K=null,_Kk='';
  const K=()=>{const k=S.code+'/'+S.seed;if(k!==_Kk){_Kk=k;_K=mceKeygen(S.code,S.seed);}return _K;};
  const CODE=()=>CODES[S.code];
  const mBits=()=>nibbleBits(S.m);
  const newNoise=()=>{S.e=randomError(S.rng,CODE().n,Math.min(S.t,CODE().n));S.dec=0;};
  const E=()=>{if(!S.e||S.e.length!==CODE().n||weight(S.e)!==Math.min(S.t,CODE().n))newNoise();return S.e;};
  const eq=s=>`<div class="eq">${s}</div>`;
  const bs=a=>a.join('');
  const COL={d:'#6ea8fe',c:'#a78bfa',on:'#e7ecf6',off:'#17213a',bad:'#f87171',good:'#4ade80',warn:'#fbbf24',mut:'#9aa7c2',txt:'#e7ecf6',box:'#131b2d'};

  const stage=h('div',{class:'stage'});
  const cvA=h('div',{class:'cv'}),cvB=h('div',{class:'cv'}),cvH=h('div',{class:'cv'});cvB.style.display='none';cvH.style.display='none';
  stage.append(cvA,cvB,cvH);
  const panel=h('aside',{class:'panel'});root.append(stage,panel);
  const viewSeg=mkSeg(panel,[['lesson','Lesson'],['play','Playground'],['lab','Lab'],['hand','By hand']],'lesson',v=>setView(v));
  const boxL=div(''),boxP=div(''),boxB=div(''),boxH=div('');panel.append(boxL,boxP,boxB,boxH);

  /* ---------- shared controls ---------- */
  const changed=()=>{S.dec=0;stopAtt();lab.reset();lesson.refresh();redrawAll();if(S.view==='play')playInfo();};
  const mBox=div(''),tBox=div(''),seedBox=div(''),codeBox=div(''),flipBox=div('');
  regSlider(mkSlider(mBox,{label:'message nibble m',min:0,max:15,value:S.m,fmt:v=>bs(nibbleBits(v))+' ('+v+')',oninput:v=>{S.m=v;changed();}}),()=>S.m);
  const sT=regSlider(mkSlider(tBox,{label:'error weight (flips)',min:0,max:5,value:S.t,fmt:v=>v+(v>CODE().t?' \u26A0':''),oninput:v=>{S.t=v;newNoise();changed();}}),()=>S.t);
  regSlider(mkSlider(seedBox,{label:'scramble seed',min:0,max:99,value:S.seed,fmt:v=>v===0?'0 (none)':v,oninput:v=>{S.seed=v;changed();}}),()=>S.seed);
  regSlider(mkSlider(flipBox,{label:'flip position',min:0,max:7,value:S.flip,fmt:v=>v?'#'+v:'none',oninput:v=>{S.flip=v;lesson.refresh();redrawAll();}}),()=>S.flip);
  const codeSeg=mkSeg(codeBox,[['ham','Hamming(7,4)'],['rep','Repeat 3\u00D7'],['ham3','Hamming 3\u00D7']],S.code,v=>{S.code=v;newNoise();changed();});
  const noiseBtn=box=>{const r=div('');box.append(r);mkBtn(r,'\uD83C\uDFB2 New noise',()=>{newNoise();changed();});};
  function redrawAll(){A.redraw();B.redraw();board.redraw();}

  /* ---------- drawing helpers ---------- */
  function strip(ctx,x,y,bits,cell,o){o=o||{};for(let i=0;i<bits.length;i++){const X=x+i*cell,col=o.col?o.col(i):COL.d;
    ctx.fillStyle=bits[i]?col:COL.off;ctx.fillRect(X,y,cell-3,cell-3);
    if(cell>=16)text(ctx,String(bits[i]),X+(cell-3)/2,y+(cell-3)/2,bits[i]?'#08101f':'#4a5878',Math.min(14,cell*0.55),'center','700 13px ui-monospace,monospace');
    if(o.flip&&o.flip[i]){ctx.strokeStyle=o.flipCol||COL.bad;ctx.lineWidth=2.5;ctx.strokeRect(X-1.5,y-1.5,cell,cell);}
    if(o.num)text(ctx,String(i+1),X+(cell-3)/2,y+cell+8,COL.mut,10,'center');}
    if(o.label)text(ctx,o.label,x-8,y+(cell-3)/2,o.labelCol||COL.mut,12.5,'right');}
  const cellFor=(p,n,left)=>Math.max(8,Math.min(30,(p.w-(left||120)-20)/n));
  const title=(ctx,s,sub)=>{text(ctx,s,18,22,COL.txt,15,'left','600 15px system-ui');if(sub)text(ctx,sub,18,42,COL.mut,12.5,'left');};
  function venn(p,ctx,y7,o){ // y7: 7 bits in position order. o: {flip:pos, showSyn}
    const cx=p.w/2,cy=p.hh*0.5+10,R=Math.min(p.w*0.2,p.hh*0.25),dx=R*0.62,dy=R*0.5;
    const C=[[cx-dx,cy-dy*0.6],[cx+dx,cy-dy*0.6],[cx,cy+dy*1.05]];const syn=hamSyndromeBits(y7);
    const names=['group 1 (p1)','group 2 (p2)','group 3 (p3)'];
    C.forEach(([x,y],k)=>{const bad=o.showSyn&&syn[k];ctx.fillStyle=bad?'rgba(248,113,113,.10)':'rgba(74,222,128,.06)';ctx.beginPath();ctx.arc(x,y,R,0,6.2832);ctx.fill();ctx.strokeStyle=bad?COL.bad:o.showSyn?COL.good:'#5d6b8c';ctx.lineWidth=2.5;ctx.stroke();
      const lab=names[k]+(o.showSyn?(bad?': odd \u2718':': even \u2714'):''),fs=p.w<480?11:12.5;ctx.font=fs+'px system-ui';const tw=ctx.measureText(lab).width,lx=Math.max(tw/2+6,Math.min(p.w-tw/2-6,x+(k===0?-R*0.35:k===1?R*0.35:0))),ly=y+(k===2?R+16:-R-10);text(ctx,lab,lx,ly,bad?COL.bad:COL.mut,fs,'center');});
    const P={1:[C[0][0]-R*0.45,C[0][1]-R*0.2],2:[C[1][0]+R*0.45,C[1][1]-R*0.2],4:[C[2][0],C[2][1]+R*0.45],3:[cx,cy-dy*1.25],5:[cx-dx*0.95,cy+dy*0.55],6:[cx+dx*0.95,cy+dy*0.55],7:[cx,cy+dy*0.05]};
    for(let pos=1;pos<=7;pos++){const [x,y]=P[pos],b0=y7[pos-1],b=b0==null?0:b0,isP=[1,2,4].includes(pos),r=Math.max(13,Math.min(20,R*0.2));
      dot(ctx,x,y,r,b?(isP?COL.c:COL.d):'#0f1524',o.flip===pos?COL.warn:isP?COL.c:COL.d);if(o.flip===pos){ctx.strokeStyle=COL.warn;ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,r+4,0,6.2832);ctx.stroke();}
      text(ctx,b0==null?'?':String(b),x,y,b?'#08101f':b0==null?COL.warn:'#9aa7c2',r*0.95,'center','700 16px ui-monospace,monospace');text(ctx,(isP?'p':'d')+'@'+pos,x,y+r+9,COL.mut,10,'center');}
  }
  function matrix(ctx,M,x,y,cell,col,lab){M.forEach((r,i)=>r.forEach((b,j)=>{ctx.fillStyle=b?(col?col(i,j):COL.d):'#141c2e';ctx.fillRect(x+j*cell,y+i*cell,cell-2,cell-2);}));if(lab)text(ctx,lab,x,y-12,COL.txt,13,'left','600 13px system-ui');}
  function codeSpace(p,ctx,y,o){ // 16 codewords around a circle; received word with distances
    const code=CODE(),Kk=o.K,cws=[...Array(16)].map((_,x)=>({x,cw:o.pub?gf2VecMat(nibbleBits(x),Kk.Gpub):code.enc(nibbleBits(x))}));
    const cx=p.w/2,cy=p.hh*0.55,R=Math.min(p.w*0.38,p.hh*0.34),dist=cws.map(c=>weight(xorv(c.cw,y))),best=Math.min(...dist);
    const pos=cws.map((c,i)=>[cx+R*Math.cos(i/16*6.2832-1.5708),cy+R*Math.sin(i/16*6.2832-1.5708)]);
    const near=dist.indexOf(best),tgt=o.true!=null?o.true:near;
    const f=Math.min(0.85,0.25+0.6*(1-best/Math.max(1,code.n/2))),rp=[cx+(pos[near][0]-cx)*f,cy+(pos[near][1]-cy)*f];
    cws.forEach((c,i)=>{const d=dist[i];ctx.strokeStyle=d===best?'rgba(74,222,128,.7)':'rgba(93,107,140,.25)';ctx.lineWidth=d===best?2.5:1;ctx.beginPath();ctx.moveTo(rp[0],rp[1]);ctx.lineTo(pos[i][0],pos[i][1]);ctx.stroke();});
    cws.forEach((c,i)=>{const [x,yy]=pos[i],isT=i===tgt;dot(ctx,x,yy,isT?9:6,isT?'#fff':'#9cb3e0',dist[i]===best?COL.good:null);
      const lx=cx+(R+24)*Math.cos(i/16*6.2832-1.5708),ly=cy+(R+18)*Math.sin(i/16*6.2832-1.5708);text(ctx,bs(nibbleBits(c.x))+' d='+dist[i],lx,ly,dist[i]===best?COL.good:COL.mut,10.5,'center');});
    cross(ctx,rp[0],rp[1],8,COL.bad,3.5);pill(ctx,'received',rp[0],rp[1]-18,COL.bad,12);
    return {best,near,dist};
  }

  /* ---------- attacker search ---------- */
  function stopAtt(){S.att.running=false;}
  function startAtt(){const Kk=K(),y=mceEncrypt(Kk,mBits(),E()).y,n=Kk.n,t=Math.min(S.t,n);
    const pats=[];for(let w=0;w<=t;w++)pats.push(...errorPatterns(n,w));
    const cws=new Map();for(let x=0;x<16;x++)cws.set(gf2VecMat(nibbleBits(x),Kk.Gpub).join(''),x);
    S.att={running:true,tries:0,total:pats.length,found:[],pat:null,pats,cws,y};loopAtt();}
  function loopAtt(){const a=S.att;if(!a.running)return;const per=Math.max(1,Math.ceil(a.total/60));
    for(let k=0;k<per&&a.tries<a.total;k++){const pat=a.pats[a.tries];a.tries++;a.pat=pat;const z=a.y.slice();pat.forEach(q=>z[q]^=1);const key=z.join('');if(a.cws.has(key))a.found.push({m:a.cws.get(key),w:pat.length,at:a.tries});}
    if(a.tries>=a.total)a.running=false;lesson.refresh();A.redraw();if(a.running)setTimeout(loopAtt,30);}
  function drawChart(p,ctx){ // log10 C(n,t): number of noise patterns an attacker must consider
    const L=58,R=18,T=40,Bm=40,X1=7000,ymax=260,px=n=>L+n/X1*(p.w-L-R),py=v=>p.hh-Bm-v/ymax*(p.hh-T-Bm);
    textWrap(ctx,'Noise patterns to try: C(n, t) (left scale counts zeros)',18,16,COL.txt,13.5,'left','600 13.5px system-ui',p.w-28);
    for(let v=0;v<=ymax;v+=50){ctx.strokeStyle='#1d2740';ctx.beginPath();ctx.moveTo(L,py(v));ctx.lineTo(p.w-R,py(v));ctx.stroke();text(ctx,'10'+sup(v),L-6,py(v),COL.mut,11,'right');}
    for(const n of [1000,2000,3000,4000,5000,6000,7000]){text(ctx,String(n),px(n),p.hh-Bm+14,COL.mut,11,'center');}
    text(ctx,'code length n (bits)',(L+p.w-R)/2,p.hh-8,COL.mut,11.5,'center');
    [[16,'#6ea8fe'],[64,COL.warn],[128,COL.bad]].forEach(([t,c],k)=>{ctx.strokeStyle=c;ctx.lineWidth=2.4;ctx.beginPath();let f=true;for(let n=t+1;n<=X1;n+=40){const v=log10Binom(n,t);if(v>ymax)break;f?ctx.moveTo(px(n),py(v)):ctx.lineTo(px(n),py(v));f=false;}ctx.stroke();ctx.fillStyle=c;ctx.fillRect(L+12,T+6+k*17,14,4);text(ctx,'t = '+t+' flips',L+32,T+8+k*17,COL.txt,11.5,'left');});
    const mk=(n,t,lab)=>{const v=log10Binom(n,t);dot(ctx,px(n),py(v),5,'#fff');text(ctx,lab,px(n)-6,py(v)-12,COL.txt,11,'right');};
    mk(3488,64,'McEliece-348864: 10'+sup(Math.round(log10Binom(3488,64))));mk(6960,119,'');text(ctx,'McEliece-6960119',px(6960)-6,py(Math.min(ymax,log10Binom(6960,119)))+16,COL.txt,11,'right');}

  /* ---------- lesson ---------- */
  const steps=[
  {title:'Spare bits protect a message',
   why:'Adding spare bits on purpose lets the receiver repair damage. That idea is called an error-correcting code.',
   text:()=>{const d=mBits(),sent=CODES.rep.enc(d),y=sent.slice();if(S.rflip)y[S.rflip-1]^=1;const r=CODES.rep.dec(y);return `<p class="callback">Remember the <a href="#dh-lesson-9">Diffie\u2013Hellman tab</a>? Its handshake falls to a quantum computer. Code-based <b>KEMs</b> are a post-quantum replacement, built from the idea below.</p><p>Radios, phones and disks all suffer <b>noise</b>: now and then a bit flips (0 \u2194 1).</p>
   <p>The simplest fix: send every bit <b>three times</b>. If one copy flips, the other two outvote it.</p>
   ${eq(`message ${bs(d)} \u2192 sent ${sent.join('').replace(/(...)/g,'$1 ')}<br>received ${y.join('').replace(/(...)/g,'$1 ')}<br>majority vote \u2192 <span class="g">${bs(r.d)}</span> ${bs(r.d)===bs(d)?'\u2714':'\u2718'}`)}`;},
   tryIt:'move “flip bit” to damage one bit. The majority vote repairs it.',
   ctl(el){el.append(mBox);mkSlider(el,{label:'flip bit',min:0,max:12,value:S.rflip,fmt:v=>v?'#'+v:'none',oninput:v=>{S.rflip=v;lesson.refresh();A.redraw();}});},
   enter(){only([cvA]);},
   more:'Three copies triple the length but can fix only one flip per group. Smarter codes need far fewer spare bits, as the next step shows.',
   draw(p,ctx){const d=mBits(),sent=CODES.rep.enc(d),y=sent.slice();if(S.rflip)y[S.rflip-1]^=1;const r=CODES.rep.dec(y),c=cellFor(p,12),x=Math.max(110,(p.w-c*12)/2);
     title(ctx,'Repetition: every bit sent 3 times');const grp=i=>['#6ea8fe','#ff7ac6','#fbbf24','#34d399'][Math.floor(i/3)];
     const big=(yy,bits,lab)=>{bits.forEach((b,i)=>{const X=x+3*i*c;ctx.fillStyle=b?grp(3*i):COL.off;ctx.fillRect(X,yy,3*c-3,c-3);text(ctx,String(b),X+(3*c-3)/2,yy+(c-3)/2,b?'#08101f':'#4a5878',Math.min(15,c*0.6),'center','700 14px ui-monospace,monospace');});text(ctx,lab,x-8,yy+(c-3)/2,COL.mut,12.5,'right');};big(p.hh*0.2,d,'message');
     strip(ctx,x,p.hh*0.38,sent,c,{col:grp,label:'sent'});strip(ctx,x,p.hh*0.56,y,c,{col:grp,label:'received',flip:sent.map((b,i)=>b!==y[i])});
     big(p.hh*0.74,r.d,'majority vote');
     text(ctx,'red box = the flipped bit',x,p.hh*0.56+c+18,COL.bad,12,'left');}},
  {title:'A smarter code: 4 data bits + 3 check bits',
   text:()=>{const c=hamEncode(mBits());return `<p>Richard Hamming (1950) found a code with only <b>3 spare bits</b> for 4 data bits.</p>
   <p>Picture three overlapping circles. The 4 <b style="color:var(--accent)">data bits</b> sit in the overlaps. Each circle also gets one <b style="color:var(--violet)">check bit</b>, chosen so that <b>every circle holds an even number of 1s</b>.</p>
   ${eq(`data ${bs(mBits())} \u2192 codeword ${bs(c)} (positions 1 to 7)`)}`;},
   tryIt:'change the message. Watch the purple check bits keep every circle even.',
   ctl(el){el.append(mBox);},
   enter(){only([cvA]);},
   more:'Positions 1, 2 and 4 hold the check bits; 3, 5, 6, 7 hold the data. That ordering makes the next trick work.',
   draw(p,ctx){title(ctx,'Hamming(7,4): three circles, each with an even number of 1s');venn(p,ctx,hamEncode(mBits()),{showSyn:true});}},
  {title:'Flip one bit: the circles point to it',
   why:'This is the private shortcut. The pattern of odd circles points straight at the damaged bit.',
   text:()=>{const c=hamEncode(mBits()),y=c.slice();if(S.flip)y[S.flip-1]^=1;const syn=hamSyndromeBits(y),odd=syn.map((b,k)=>b?k+1:0).filter(Boolean);return `<p>Now flip one bit. Recheck each circle.</p>
   <p>${S.flip?`Odd circles: <b>${odd.length?odd.map(k=>'group '+k).join(', '):'none'}</b>. The only spot that is inside exactly those circles (and outside the even ones) is position <b>${hamSyndrome(y)}</b>. Flip it back and the message is repaired.`:'No flip yet: all circles are even.'}</p>`;},
   tryIt:'move “flip position” through 1 to 7. Each position lights up a different set of circles.',
   ctl(el){el.append(flipBox,mBox);},
   enter(){only([cvA]);},
   draw(p,ctx){const c=hamEncode(mBits()),y=c.slice();if(S.flip)y[S.flip-1]^=1;title(ctx,S.flip?'One bit flipped (yellow ring)':'No flip');venn(p,ctx,y,{showSyn:true,flip:S.flip||null});}},
  {title:'The check results spell the position',
   text:()=>{const c=hamEncode(mBits()),y=c.slice();if(S.flip)y[S.flip-1]^=1;const s=hamSyndromeBits(y);return `<p>Write the three circle checks as bits: 1 = odd, 0 = even. Read them as a binary number:</p>
   ${eq(`check 1 = ${s[0]}, check 2 = ${s[1]}, check 3 = ${s[2]}<br>position = ${s[0]}\u00B71 + ${s[1]}\u00B72 + ${s[2]}\u00B74 = <span class="g">${hamSyndrome(y)}</span>`)}
   <p>The table on the picture is the <b>parity-check matrix</b>: column k is just k written in binary. The three check bits are called the <b>syndrome</b>.</p>`;},
   tryIt:'move the flip position. The highlighted column always matches the syndrome.',
   ctl(el){el.append(flipBox);},
   enter(){only([cvA]);},
   draw(p,ctx){const c=hamEncode(mBits()),y=c.slice();if(S.flip)y[S.flip-1]^=1;const cell=cellFor(p,7,140),x=Math.max(120,(p.w-cell*7)/2),s=hamSyndrome(y);
     title(ctx,'Parity-check matrix H: column k = k in binary');
     matrix(ctx,HAM_H,x,p.hh*0.22,cell,(i,j)=>j+1===s?COL.warn:COL.c);['check 1','check 2','check 3'].forEach((l,i)=>text(ctx,l,x-8,p.hh*0.22+i*cell+cell/2,COL.mut,12,'right'));
     for(let j=0;j<7;j++)text(ctx,String(j+1),x+j*cell+cell/2-1,p.hh*0.22-10,j+1===s?COL.warn:COL.mut,11,'center');
     strip(ctx,x,p.hh*0.6,y,cell,{label:'received',flip:c.map((b,i)=>b!==y[i]),num:true,col:i=>[0,1,3].includes(i)?COL.c:COL.d});
     text(ctx,`syndrome ${hamSyndromeBits(y).join(' ')} \u2192 position ${s||'none'}`,p.w/2,p.hh*0.6+cell+36,s?COL.warn:COL.good,16,'center','700 16px ui-monospace,monospace');}},
  {title:'Too many flips fool the decoder',
   quiz:{q:'Hamming(7,4) receives a word with 2 flipped bits. What happens?',opts:['It fixes both','It notices and asks again','It confidently “fixes” a third bit and returns wrong data'],ans:2,good:'Right. Two flips look exactly like one different flip. The code\u2019s limit is 1.',hint:'Try error weight 2 a few times.'},
   text:()=>{const r=rates(S.code==='ham'?'ham':'ham',S.t);return `<p>The circles can locate <b>one</b> flip. With two flips the pattern points at an <b>innocent</b> third bit, and the decoder makes things worse.</p>
   ${eq(`flips: ${S.t} \u2192 decoded correctly in ${(r*100).toFixed(0)}% of all ${binom(7,S.t)} flip patterns`)}
   <p>This limit is the code\u2019s <b>correction capacity</b>. Remember it: in the encryption the sender adds exactly that much noise, never more.</p>`;},
   tryIt:'set the error weight to 1, then 2. Press “New noise” and watch the result turn red.',
   ctl(el){el.append(tBox);noiseBtn(el);},
   enter(){if(S.code!=='ham'){S.code='ham';codeSeg.set('ham');}only([cvA]);},
   draw(p,ctx){const c=hamEncode(mBits()),e=E().slice(0,7),y=xorv(c,e),r=hamDecode(y),ok=bs(r.d)===bs(mBits()),cell=cellFor(p,7,140),x=Math.max(120,(p.w-cell*7)/2);
     title(ctx,`${S.t} flip${S.t===1?'':'s'}: decoder ${ok?'succeeds':'FAILS'}`);
     strip(ctx,x,p.hh*0.18,c,cell,{label:'sent',num:true});strip(ctx,x,p.hh*0.36,y,cell,{label:'received',flip:e});
     strip(ctx,x,p.hh*0.54,r.fixed,cell,{label:'decoder fixes',flip:r.fixed.map((b,i)=>b!==y[i]),flipCol:COL.warn});
     text(ctx,`data ${bs(r.d)} ${ok?'= message \u2714':'\u2260 message '+bs(mBits())+' \u2718'}`,p.w/2,p.hh*0.54+cell+30,ok?COL.good:COL.bad,16,'center','700 16px ui-monospace,monospace');
     const bars=[0,1,2,3].map(t=>rates('ham',t));const bw=Math.min(60,(p.w-80)/4);bars.forEach((v,t)=>{const bx=p.w/2-2*bw+t*bw,by=p.hh-30;ctx.fillStyle=t===S.t?(v>0.99?COL.good:COL.bad):'#2a3652';ctx.fillRect(bx+6,by-v*(p.hh*0.18),bw-12,v*(p.hh*0.18));text(ctx,t+' flips',bx+bw/2,by+12,COL.mut,11,'center');text(ctx,(v*100).toFixed(0)+'%',bx+bw/2,by-v*(p.hh*0.18)-9,COL.txt,11,'center');});text(ctx,'share of flip patterns decoded correctly',p.w/2,p.hh-4,COL.mut,11,'center');}},
  {title:'Codewords sit far apart',
   text:()=>`<p>Only <b>16</b> of the 128 possible 7-bit words are codewords (one per message). Any two differ in at least <b>3</b> bits.</p>
   <p>The picture shows all 16 around a circle. The red cross is the received word: <b>near</b> one codeword but <b>not on</b> any. \u201Cd=\u201D counts how many bits differ.</p>
   <p>Decoding = find the <b>nearest codeword</b>. It is the same picture as the lattice tab: a noisy point and the nearest dot.</p>`,
   tryIt:'press “New noise” with 1 flip, then with 2. Watch the nearest codeword change.',
   ctl(el){el.append(tBox,mBox);noiseBtn(el);},
   enter(){if(S.code!=='ham'){S.code='ham';codeSeg.set('ham');}only([cvA]);},
   draw(p,ctx){const c=hamEncode(mBits()),y=xorv(c,E().slice(0,7));title(ctx,'All 16 codewords · white = the one that was sent','distances are bit counts (picture not to scale)');const r=codeSpace(p,ctx,y,{true:S.m});
     text(ctx,r.near===S.m?'nearest = the one that was sent \u2714':'nearest is a DIFFERENT codeword \u2718',p.w/2,p.hh-12,r.near===S.m?COL.good:COL.bad,13,'center');}},
  {title:'Hide the structure: scramble and shuffle',
   why:'The owner keeps the neat code. The world sees a scrambled copy that looks random, so nobody else can use the circle trick.',
   text:()=>`<p>The code is described by a table called the <b>generator</b> G: message bits \u00D7 G = codeword. Its neat pattern is what makes decoding easy.</p>
   <p>The owner disguises it twice:</p><ul><li><b>S</b>: mixes the 4 message bits (a secret 4\u00D74 bit table).</li><li><b>P</b>: shuffles the order of the ${CODE().n} positions.</li></ul>
   <p>The public key is <b>G\u2032 = S\u00B7G\u00B7P</b>. It makes the same kind of codewords, but the pattern is gone.</p>`,
   tryIt:'move the scramble seed. Seed 0 shows the unshuffled table.',
   ctl(el){el.append(seedBox,codeBox);},
   enter(){only([cvA]);},
   more:()=>`Secret S = ${K().S.map(r=>r.join('')).join(' / ')} (rows). Shuffle P sends position j to ${K().perm.map(x=>x+1).join(', ')}. The owner keeps S, P and the neat code; only G\u2032 is published.`,
   draw(p,ctx){const Kk=K(),n=Kk.n,cell=Math.max(6,Math.min(26,(p.w-60)/n)),x=(p.w-cell*n)/2;title(ctx,'Private G (neat) and public G\u2032 (scrambled)');
     matrix(ctx,Kk.G,x,p.hh*0.2,cell,(i,j)=>[0,1,3].includes(S.code==='ham'?j:-1)?COL.c:COL.d,'private G');
     matrix(ctx,Kk.Gpub,x,p.hh*0.2+cell*4+56,cell,()=>COL.warn,'public G\u2032 = S\u00B7G\u00B7P');}},
  {title:'Encrypt: public codeword + deliberate noise',
   text:()=>{const Kk=K(),r=mceEncrypt(Kk,mBits(),E());return `<p>Anyone can encrypt with the public G\u2032:</p>
   <ol><li>Turn the message into a codeword: m \u00D7 G\u2032.</li><li>Flip <b>${S.t}</b> random bit${S.t===1?'':'s'} on purpose (the noise).</li></ol>
   ${eq(`m = ${bs(mBits())}<br>m\u00B7G\u2032 = ${bs(r.cw)}<br>noise  ${bs(r.e)}<br>ciphertext = <span class="w">${bs(r.y)}</span>`)}
   <p>The noise hides the message. Without the neat code, finding which bits flipped is a hard search.</p>`;},
   tryIt:'press “New noise” a few times. The ciphertext changes even for the same message.',
   ctl(el){el.append(mBox,tBox);noiseBtn(el);},
   enter(){only([cvA]);},
   draw(p,ctx){const Kk=K(),r=mceEncrypt(Kk,mBits(),E()),cell=cellFor(p,Kk.n,110),x=Math.max(100,(p.w-cell*Kk.n)/2);title(ctx,'Encryption with the public key');
     strip(ctx,x,p.hh*0.2,mBits(),cell,{label:'m'});strip(ctx,x,p.hh*0.38,r.cw,cell,{label:'m\u00B7G\u2032',col:()=>COL.warn});strip(ctx,x,p.hh*0.56,r.e,cell,{label:'noise',col:()=>COL.bad});strip(ctx,x,p.hh*0.74,r.y,cell,{label:'ciphertext',flip:r.e,col:()=>COL.warn});}},
  {title:'The owner removes the noise',
   text:()=>{const Kk=K(),r=mceEncrypt(Kk,mBits(),E()),d=mceDecrypt(Kk,r.y),ok=bs(d.m)===bs(mBits());let s=`<p>The owner knows S, P and the neat code. Three moves:</p>`;
     if(S.dec<1)s+='<p>Press \u2460.</p>';
     if(S.dec>=1)s+=eq(`\u2460 undo the shuffle: ${bs(d.yPriv)}`);
     if(S.dec>=2)s+=eq(`\u2461 fix the noise with the neat code (${d.dec.info}):<br>${bs(d.dec.fixed)} \u2192 m\u00B7S = ${bs(d.mS)}`);
     if(S.dec>=3)s+=eq(`\u2462 undo the scramble: m = ${bs(d.m)} ${ok?'<span class="g">= the message \u2714</span>':'<span class="r">\u2260 message \u2718</span>'}`);
     if(S.dec>=3&&!ok)s+=`<p class="no">More flips than the code can fix (${S.t} &gt; ${CODE().t}): even the owner fails.</p>`;return s;},
   tryIt:'press the three buttons in order. Then raise the error weight past the limit and repeat.',
   ctl(el){const r=div('');el.append(r);mkBtn(r,'\u2460 Undo shuffle',()=>{S.dec=Math.max(S.dec,1);lesson.refresh();A.redraw();},'pri');mkBtn(r,'\u2461 Fix noise',()=>{if(S.dec>=1)S.dec=Math.max(S.dec,2);lesson.refresh();A.redraw();},'pri');mkBtn(r,'\u2462 Unscramble',()=>{if(S.dec>=2)S.dec=3;lesson.refresh();A.redraw();},'pri');el.append(tBox);noiseBtn(el);},
   enter(){S.dec=0;only([cvA]);},
   draw(p,ctx){const Kk=K(),r=mceEncrypt(Kk,mBits(),E()),d=mceDecrypt(Kk,r.y),cell=cellFor(p,Kk.n,120),x=Math.max(110,(p.w-cell*Kk.n)/2);title(ctx,'Decryption with the private key');
     strip(ctx,x,p.hh*0.16,r.y,cell,{label:'ciphertext',col:()=>COL.warn});
     if(S.dec>=1){const eP=Kk.perm.map(pj=>r.e[pj]);strip(ctx,x,p.hh*0.34,d.yPriv,cell,{label:'unshuffled',flip:eP});}
     if(S.dec>=2){const fl=new Array(Kk.n).fill(0);d.dec.flips.forEach(i=>fl[i]=1);strip(ctx,x,p.hh*0.52,d.dec.fixed,cell,{label:'noise fixed',flip:fl,flipCol:COL.good});strip(ctx,x,p.hh*0.68,d.mS,Math.max(cell,18),{label:'m\u00B7S'});}
     if(S.dec>=3){const ok=bs(d.m)===bs(mBits());strip(ctx,x,p.hh*0.82,d.m,Math.max(cell,18),{label:'m',col:()=>ok?COL.good:COL.bad});}}},
  {title:'The attacker: try every noise pattern',
   quiz:{q:'Why can\u2019t the attacker just use the circle trick?',opts:['The public G\u2032 is scrambled, so the neat structure is hidden','The ciphertext is too long','They can, it just takes a while'],ans:0,good:'Right. Without S and P the code looks random, and decoding a random-looking code means searching.',hint:'Compare the two tables two steps back.'},
   text:()=>{const a=S.att,n=CODE().n,t=Math.min(S.t,n);let tot=0;for(let w=0;w<=t;w++)tot+=binom(n,w);return `<p>The attacker has only G\u2032 and the ciphertext. They guess the noise: flip some positions back and check whether the result is a public codeword.</p>
   ${eq(`toy: ${n} positions, up to ${t} flips \u2192 ${tot.toLocaleString('en-US')} patterns`)}
   ${a.tries?`<p>Tried ${a.tries.toLocaleString('en-US')} of ${a.total.toLocaleString('en-US')}. ${a.found.length?`Hits: ${a.found.map(f=>bs(nibbleBits(f.m))).join(', ')} (first at try ${a.found[0].at}).`:''}</p>`:''}
   <p>Our toy falls in a blink. Real Classic McEliece uses <b>n = 3488</b> positions and <b>64</b> flips: about <b>10${sup(Math.round(log10Binom(3488,64)))}</b> patterns. (Smarter attacks exist, but they still need around 2\u00B9\u00B2\u2078 steps.)</p>`;},
   tryIt:'press “Attacker searches”. Then look at the chart: the count explodes as n grows.',
   ctl(el){const r=div('');el.append(r);mkBtn(r,'\uD83D\uDD75 Attacker searches',()=>{stopAtt();startAtt();},'pri');el.append(tBox,codeBox);},
   enter(){only([cvA,cvB]);S.att={running:false,tries:0,total:0,found:[],pat:null};},leave(){stopAtt();},
   draw(p,ctx){const Kk=K(),a=S.att,cell=cellFor(p,Kk.n,120),x=Math.max(110,(p.w-cell*Kk.n)/2),y=mceEncrypt(Kk,mBits(),E()).y;title(ctx,'Attacker guesses the noise pattern');
     strip(ctx,x,p.hh*0.26,y,cell,{label:'ciphertext',col:()=>COL.warn});
     if(a.pat){const g=new Array(Kk.n).fill(0);a.pat.forEach(q=>g[q]=1);strip(ctx,x,p.hh*0.5,g,cell,{label:'guess #'+a.tries,col:()=>COL.bad});}
     text(ctx,a.tries?`${a.tries.toLocaleString('en-US')} / ${a.total.toLocaleString('en-US')} patterns`:'press the button',p.w/2,p.hh*0.78,COL.txt,15,'center','600 15px system-ui');}},
  {title:'Bigger code, more noise',
   text:()=>{const n=CODE().n,t=CODE().t,ro=rates(S.code,S.t);return `<p>A stronger code can absorb more flips. Pick a code:</p>
   ${eq(`${CODE().name}: ${n} bits, fixes up to <b>${t}</b> flip${t>1?'s':''}<br>with ${S.t} flips the owner decodes ${(ro*100).toFixed(0)}% correctly`)}
   <p>The rule is the same as the lattice noise slider: <b>too little noise</b> and the attacker\u2019s search is small; <b>too much</b> and the owner fails too.</p>`;},
   tryIt:'pick “Hamming 3\u00D7” and push the error weight from 3 to 4.',
   ctl(el){el.append(codeBox,tBox);noiseBtn(el);},
   enter(){only([cvA]);},
   draw(p,ctx){const code=CODE(),n=code.n,bw=Math.min(54,(p.w-80)/6);title(ctx,`${code.name}: owner success vs number of flips`);
     for(let t=0;t<=5;t++){const v=rates(S.code,t),bx=p.w/2-3*bw+t*bw,by=p.hh*0.62,H0=p.hh*0.42;ctx.fillStyle=t<=code.t?COL.good:v>0.5?COL.warn:COL.bad;if(t!==S.t)ctx.globalAlpha=0.45;ctx.fillRect(bx+6,by-v*H0,bw-12,v*H0);ctx.globalAlpha=1;
       text(ctx,(v*100).toFixed(0)+'%',bx+bw/2,by-v*H0-10,COL.txt,11,'center');text(ctx,t+'',bx+bw/2,by+12,t===S.t?COL.warn:COL.mut,12,'center');}
     text(ctx,'number of flips',p.w/2,p.hh*0.62+30,COL.mut,11.5,'center');
     const Kk=K(),r=mceEncrypt(Kk,mBits(),E()),d=mceDecrypt(Kk,r.y),ok=bs(d.m)===bs(mBits()),cell=Math.max(7,Math.min(20,(p.w-130)/n));
     strip(ctx,Math.max(110,(p.w-cell*n)/2),p.hh*0.8,r.y,cell,{label:'ciphertext',flip:r.e,col:()=>COL.warn});text(ctx,ok?'owner reads it \u2714':'owner FAILS \u2718',p.w/2,p.hh*0.8+cell+16,ok?COL.good:COL.bad,13,'center');}},
  {title:'The real thing: McEliece and HQC',
   text:`<p>The names for what you just used:</p>
   <ul class="gl"><li><b>Error-correcting code</b>, <b>codeword</b>, <b>check bits</b>.</li><li><b>Generator matrix</b> G and <b>parity-check matrix</b> H; the check results are the <b>syndrome</b>.</li><li><b>Syndrome decoding</b>: the owner\u2019s shortcut.</li>
   <li>A <b>KEM</b> (key encapsulation) like McEliece or HQC is a post-quantum <b>replacement for the Diffie\u2013Hellman handshake</b>.</li>
   <li><b>McEliece</b> (1978): exactly this scramble-and-shuffle idea, with large Goppa codes. Never broken in 45 years, but the public key is big (about 0.25 to 1 megabyte).</li>
   <li><b>HQC</b>: a newer code-based design with much smaller keys (a few kilobytes), chosen by NIST in 2025 for standardisation. It hides the message differently (with random-looking \u201Cquasi-cyclic\u201D codes), but the core is the same: add noise that only the key holder can remove.</li></ul>
   <p>Real systems use this as a <b>KEM</b>: they send a random key this way, then encrypt the actual message with that key.</p>`,
   enter(){only([cvA]);},
   draw(p,ctx){drawChart(p,ctx);}},
  {title:'What you learned',
   text:`<p><b>The trapdoor:</b> the neat code (and the recipe S, P that disguised it). With it, noise falls away in one pass. Without it, the noise must be guessed.</p>
   <p>Now play in the <b>Playground</b>, or encrypt your own word in the <b>Lab</b>.</p>`,
   after:recapCard(['<b>Easy:</b> multiply by the public table and add a few random flips.','<b>Hard:</b> find which bits flipped when the code looks random.','<b>Limit:</b> never add more flips than the code can fix, or even the owner fails.'])+doorCard('code'),
   ctl(el){const r=div('');el.append(r);mkBtn(r,'Open the Playground',()=>setView('play'));mkBtn(r,'Open the Lab: encrypt a word \u2192',()=>setView('lab'),'pri');const r2=div('');el.append(r2);mkBtn(r2,'Back to the start: RSA',()=>go('rsa'));},
   enter(){only([cvA]);},
   draw(p,ctx){title(ctx,'Code-based encryption in one picture');const c=hamEncode(mBits()),y=c.slice();y[4]^=1;venn(p,ctx,y,{showSyn:true,flip:5});}}
  ];
  const _rc={};function rates(code,t){const k=code+'/'+t;if(_rc[k]!=null)return _rc[k];const C=CODES[code],n=C.n;if(t>n)return 0;
    let ok=0,tot=0;const pats=binom(n,t)<=3000?errorPatterns(n,t):null,rr=mulberry32(99);
    for(let x=0;x<16;x++){const c=C.enc(nibbleBits(x));const list=pats||[...Array(200)].map(()=>{const e=randomError(rr,n,t);return e.map((b,i)=>b?i:-1).filter(i=>i>=0);});
      for(const pat of list){const y=c.slice();pat.forEach(q=>y[q]^=1);if(bs(C.dec(y).d)===bs(nibbleBits(x)))ok++;tot++;}}
    return _rc[k]=ok/tot;}
  function only(list){showOnly([cvA,cvB,cvH],list);setTimeout(()=>{A.resize();B.resize();},0);}
  const lesson=new Lesson(boxL,steps,{key:'code',big:'Adding a few random bit-flips is easy. Removing them is easy only if you know the code\u2019s hidden structure. Without it, you must guess where the flips are.',onGo:()=>{setTimeout(()=>{A.resize();B.resize();},0);}});
  const afterEl=div('');boxL.insertBefore(afterEl,lesson.nav);
  const oldRefresh=lesson.refresh.bind(lesson);
  lesson.refresh=function(){oldRefresh();const s=this.cur();const a=typeof s.after==='function'?s.after():s.after;afterEl.innerHTML=a||'';};

  /* ---------- canvases ---------- */
  const A=new Plot(cvA,(p,ctx)=>{if(S.view==='play')drawPlayA(p,ctx);else if(S.view==='lab')drawLabA(p,ctx);else{const s=lesson.cur();s.draw&&s.draw(p,ctx);}},{pan:false,zoom:false});
  const B=new Plot(cvB,(p,ctx)=>{drawChart(p,ctx);},{pan:false,zoom:false});

  /* ---------- playground ---------- */
  const playOut=div('res');
  function drawPlayA(p,ctx){const Kk=K(),r=mceEncrypt(Kk,mBits(),E()),d=mceDecrypt(Kk,r.y),ok=bs(d.m)===bs(mBits()),n=Kk.n,cell=Math.max(6,Math.min(40,(p.w-130)/n,(p.hh-150)/10.5)),x=Math.max(110,(p.w-cell*n)/2);
    title(ctx,`${CODE().name} · seed ${S.seed} · ${S.t} flip${S.t===1?'':'s'}`);
    matrix(ctx,Kk.Gpub,x,78,cell*0.8,()=>COL.warn,'public G\u2032');const y0=78+4*cell*0.8+30;
    strip(ctx,x,y0,r.cw,cell,{label:'m\u00B7G\u2032',col:()=>COL.warn});strip(ctx,x,y0+cell+12,r.y,cell,{label:'+ noise',flip:r.e,col:()=>COL.warn});
    strip(ctx,x,y0+2*cell+24,d.yPriv,cell,{label:'unshuffled'});const fl=new Array(n).fill(0);d.dec.flips.forEach(i=>fl[i]=1);strip(ctx,x,y0+3*cell+36,d.dec.fixed,cell,{label:'fixed',flip:fl,flipCol:COL.good});
    strip(ctx,x,y0+4*cell+52,d.m,cell,{label:'m back',col:()=>ok?COL.good:COL.bad});}
  function playInfo(){const Kk=K(),r=mceEncrypt(Kk,mBits(),E()),d=mceDecrypt(Kk,r.y),ok=bs(d.m)===bs(mBits());let tot=0;for(let w=0;w<=Math.min(S.t,Kk.n);w++)tot+=binom(Kk.n,w);
    playOut.innerHTML=`<div class="kv"><span>code</span><span>${CODE().name}</span><span>fixes up to</span><span>${CODE().t} flip${CODE().t>1?'s':''}</span><span>ciphertext</span><span class="mono">${bs(r.y)}</span><span>owner gets</span><span>${bs(d.m)} ${ok?'<span class="ok">\u2714</span>':'<span class="no">\u2718 too much noise</span>'}</span><span>attacker patterns</span><span>${tot.toLocaleString('en-US')}</span><span>public key size</span><span>4 \u00D7 ${Kk.n} = ${4*Kk.n} bits</span></div>`;}
  function fillPlay(){boxP.innerHTML='';boxP.append(div('',`<h2>Playground</h2><p>Build a toy code-based key. Change anything and watch the encryption and decryption. <span class="dim">New here? The Lesson explains each part first.</span></p>`),h('h3',{},'Key'),codeBox,seedBox,h('h3',{},'Message and noise'),mBox,tBox);noiseBtn(boxP);boxP.append(playOut);playInfo();}

  /* ---------- lab ---------- */
  let labTxt,labTbl,labMsg,labNext,labNote;
  const lab={reset(){clearInterval(S.lab.timer);Object.assign(S.lab,{mode:'idle',idx:-1,timer:null,next:null,enc:null,dec:null,att:null});if(labNext)labNext.style.display='none';renderLab();A.redraw();}};
  function labAnimRun(n){S.lab.idx=-1;labAnim(S.lab,n,i=>{S.lab.idx=i;renderLab();A.redraw();},380,()=>{renderLab();},labNext);}
  function labEncrypt(){const str=labTxt.get();if(!str)return;S.lab.enc=codeLabEncrypt(str,K(),Math.min(S.t,CODE().n),S.rng);S.lab.dec=null;S.lab.att=null;S.lab.mode='enc';labAnimRun(str.length*2);}
  function labDecrypt(){if(!S.lab.enc){labMsg.innerHTML='<span class="no">Encrypt something first.</span>';return;}S.lab.dec=codeLabDecrypt(S.lab.enc,K());S.lab.mode='dec';labAnimRun(S.lab.enc.length*2);}
  function labAttack(){if(!S.lab.enc){labMsg.innerHTML='<span class="no">Encrypt something first.</span>';return;}const Kk=K();let tries=0,right=0,tot=0;
    S.lab.att=S.lab.enc.map(it=>{const nib=it.nib.map(nb=>{const a=mceAttack(Kk.Gpub,nb.y,Math.min(S.t,Kk.n));tries+=a.tries;tot++;const g=a.found.length?a.found[0].m:null;if(g===nb.x)right++;return {g,tries:a.tries,cand:a.found.length};});const code=(nib[0].g??0)*16+(nib[1].g??0);return {ch:printable(code),nib};});
    S.lab.attSum={tries,right,tot};S.lab.mode='att';renderLab();}
  function fillLab(){boxB.innerHTML='';boxB.append(div('',`<h2>Lab: encrypt your own word</h2><p>Each letter is 8 bits = two 4-bit <b>nibbles</b>. Each nibble is encrypted with <b>your code, seed and error weight</b>, then decrypted with the private key.</p>`),codeBox,seedBox,tBox);
    labNote=div('');boxB.append(labNote);labTxt=mkTextInput(boxB,S.labText||'hello',v=>{S.labText=v;lab.reset();});
    const r=div('');boxB.append(r);mkBtn(r,'\uD83D\uDD12 Encrypt',()=>labEncrypt(),'pri');mkBtn(r,'\uD83D\uDD11 Decrypt',()=>labDecrypt(),'go');mkBtn(r,'\uD83D\uDD75 Attacker',()=>labAttack());
    labNext=labSlowUI(boxB,()=>S.lab);labMsg=div('res');boxB.append(labMsg);labTbl=mkTable(['letter','nibble','ciphertext = m\u00B7G\u2032 + noise']);boxB.append(labTbl.el);
    boxB.append(div('card warn',`<b class="t">Toy, not real security</b>Only 16 possible nibbles and a few dozen bits: the Attacker button breaks it by brute force. Real code-based schemes use thousands of bits and send a random key (a KEM), not letters.`));
    S.labText=S.labText||'hello';renderLab();}
  const bitsHTML=(y,e)=>`<span class="mono">${y.map((b,i)=>e&&e[i]?`<b style="color:var(--bad)">${b}</b>`:b).join('')}</span>`;
  function renderLab(){if(!labTbl)return;const L=S.lab,Kk=K();
    labNote.innerHTML=`<div class="eq">${CODE().name} · fixes ${CODE().t} · noise ${S.t} flip${S.t===1?'':'s'}${S.t>CODE().t?' <span class="r">(more than it can fix!)</span>':''}</div>`;
    labTbl.clear();const heads=L.mode==='dec'?['ciphertext','unshuffle \u2192 fix \u2192 unscramble','nibble']:L.mode==='att'?['letter','attacker guesses','tries']:['letter','nibble m','ciphertext = m\u00B7G\u2032 + noise'];
    labTbl.tbl.rows[0].innerHTML=heads.map(x=>`<th>${x}</th>`).join('');
    if(L.mode==='idle'||!L.enc){labMsg.innerHTML='<span class="dim">Type a word, then press Encrypt.</span>';return;}
    if(L.mode==='att'){L.att.forEach((a,i)=>labTbl.add([`<b>${L.enc[i].ch}</b>`,a.nib.map(n=>n.g==null?'?':bs(nibbleBits(n.g))+(n.cand>1?` (+${n.cand-1} more)`:'')).join(' '),a.nib.map(n=>n.tries).join(' + ')]));
      const s=L.attSum;labMsg.innerHTML=`<span class="no">The attacker read ${s.right} of ${s.tot} nibbles with ${s.tries.toLocaleString('en-US')} guesses in total: "${L.att.map(a=>a.ch).join('')}".</span> Real sizes need about 10${sup(Math.round(log10Binom(3488,64)))} noise patterns per message.`;return;}
    const upto=L.idx;
    L.enc.forEach((it,i)=>it.nib.forEach((nb,k)=>{const j=2*i+k;if(j>upto)return;
      if(L.mode==='dec'){const d=L.dec[i].nib[k];labTbl.add([bitsHTML(nb.y,nb.e),`${bs(d.yPriv)} \u2192 fix ${d.dec.flips.length} \u2192 ${bs(d.mS)} \u2192 <b>${bs(d.m)}</b>`,k===1?`<b>${L.dec[i].ch}</b> ${L.dec[i].ok?'\u2714':'\u2718'}`:''],j===upto?'hl':'');}
      else labTbl.add([k===0?`<b>${it.ch===' '?'\u2423':it.ch}</b>`:'',bs(nb.m),bitsHTML(nb.y,nb.e)],j===upto?'hl':'');}));
    const fin=upto>=L.enc.length*2-1&&!L.timer;
    if(L.mode==='enc')labMsg.innerHTML=fin?`Encrypted ${L.enc.length} letters = ${L.enc.length*2} nibbles. Red bits are the deliberate noise. Now press Decrypt.`:`Encrypting nibble ${upto+1} of ${L.enc.length*2} \u2026`;
    else{const out=L.dec.map(d=>d.ch).join(''),good=L.dec.filter(d=>d.ok).length;labMsg.innerHTML=fin?(good===L.dec.length?`<span class="ok">Recovered: \u201C${out}\u201D \u2014 identical to the original.</span>`:`<span class="no">Recovered \u201C${out}\u201D: ${L.dec.length-good} letter${L.dec.length-good>1?'s':''} wrong. The noise (${S.t}) is more than the code can fix (${CODE().t}).</span>`):`Decrypting nibble ${upto+1} \u2026`;}}
  function drawLabA(p,ctx){const L=S.lab,Kk=K();if(!L.enc||L.mode==='idle'||L.mode==='att'){drawPlayA(p,ctx);return;}
    const j=Math.max(0,L.idx),it=L.enc[Math.floor(j/2)],nb=it.nib[j%2],n=Kk.n,cell=Math.max(7,Math.min(26,(p.w-130)/n)),x=Math.max(110,(p.w-cell*n)/2);
    title(ctx,`Letter \u201C${it.ch}\u201D, ${j%2?'low':'high'} nibble ${bs(nb.m)}`,L.mode==='dec'?'private key: unshuffle, fix, unscramble':'public key: m\u00B7G\u2032 + noise');
    strip(ctx,x,p.hh*0.18,nb.m,Math.max(cell,18),{label:'m'});strip(ctx,x,p.hh*0.32,nb.cw,cell,{label:'m\u00B7G\u2032',col:()=>COL.warn});strip(ctx,x,p.hh*0.46,nb.y,cell,{label:'ciphertext',flip:nb.e,col:()=>COL.warn});
    if(L.mode==='dec'){const d=L.dec[Math.floor(j/2)].nib[j%2],fl=new Array(n).fill(0);d.dec.flips.forEach(i=>fl[i]=1);strip(ctx,x,p.hh*0.6,d.yPriv,cell,{label:'unshuffled'});strip(ctx,x,p.hh*0.72,d.dec.fixed,cell,{label:'fixed',flip:fl,flipCol:COL.good});strip(ctx,x,p.hh*0.85,d.m,Math.max(cell,18),{label:'m back',col:()=>bs(d.m)===bs(nb.m)?COL.good:COL.bad});}}

  /* ---------- by hand ---------- */
  const board=new Plot(cvH,(p,ctx)=>drawCodeHand(p,ctx),{pan:false,zoom:false});
  const hand=new HandSheet(boxH,{key:'code',big:'Error-correcting codes need only counting: is the number of 1s even or odd? Here you are the encoder and the decoder.',gen:hwCode,build:hwCodeSteps,
    numsHtml:Pp=>`data bits d1 d2 d3 d4 = <b>${Pp.d.join(' ')}</b> &nbsp; flipped position = <b>${Pp.k}</b>`,onGo:()=>board.redraw(),onChange:()=>board.redraw()});
  function drawCodeHand(p,ctx){const Pp=hand.P,cur=hand.lesson.i,kn=(i,id)=>hand.fieldKnown(i,id)||hand.isDone(i);ctx.fillStyle='#0b101c';ctx.fillRect(0,0,p.w,p.hh);
    let y7=Pp.c.slice(),flip=null,syn=false;
    if(cur===0){y7=Pp.c.map((b,i)=>[0,1,3].includes(i)?(kn(0,['p1','p2',null,'p3'][i])?b:null):b);}
    else if(cur>=1&&cur<=3){y7=Pp.y.slice();flip=cur>=1?Pp.k:null;syn=cur>=2;}
    else if(cur===4){y7=Pp.c.slice();}
    else{y7=Pp.y2.slice();syn=true;}
    title(ctx,'Your worksheet board',cur===5?'two flips: the odd circles point at an innocent bit':'circles = the three check groups');
    venn(p,ctx,y7,{showSyn:syn,flip:cur>=1&&cur<=3?flip:cur===5?Pp.syn2:null});}

  /* ---------- views ---------- */
  function setView(v){S.view=v;viewSeg.set(v);stopAtt();
    boxL.style.display=v==='lesson'?'':'none';boxP.style.display=v==='play'?'':'none';boxB.style.display=v==='lab'?'':'none';boxH.style.display=v==='hand'?'':'none';
    if(v==='lesson')lesson.go(lesson.i);
    if(v==='play'){fillPlay();only([cvA]);}
    if(v==='lab'){fillLab();only([cvA]);}
    if(v==='hand'){showOnly([cvA,cvB,cvH],[cvH]);hand.enter();setTimeout(()=>board.resize(),20);}
    redrawAll();}
  setView('lesson');
  root._setView=setView;root._lesson=lesson;root._hand=hand;root._state=S;root._key=K;
  root._resize=()=>{A.resize();B.resize();board.resize();};
  root._codeLab={enc:labEncrypt,dec:labDecrypt,att:labAttack,get state(){return S.lab;},setText:t=>{S.labText=t;if(labTxt)labTxt.inp.value=t;}};
}

