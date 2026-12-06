import { hwLat, hwLatSteps } from '../hand-data.js';
import {
  UNI_LEVELS,
  V,
  applyU,
  babai,
  basisStats,
  combo,
  coordsReal,
  gaussReduce,
  gramSchmidt,
  latLabAttack,
  latLabDecrypt,
  latLabEncrypt,
  lweDecrypt,
  lweEncrypt,
  lweKeygen,
  mat2Det,
  mat2InvUni,
  mat2Mul,
  mod,
  mulberry32,
  nearestLattice,
  randInDisc,
  randomUnimodular,
  safeRadius,
} from '../math.js';
import {
  HandSheet,
  Lesson,
  Plot,
  arrow,
  cross,
  div,
  doorCard,
  dot,
  f2,
  h,
  hitRad,
  labAnim,
  labSlowUI,
  matHTML,
  mkBtn,
  mkChk,
  mkSeg,
  mkSlider,
  mkTable,
  mkTextInput,
  pill,
  poly,
  recapCard,
  sci,
  sup,
  text,
} from '../ui.js';

/* ================= TAB 3: Lattices — shared renderer ================= */
export const C_B1='#5aa9ff',C_B2='#ff7ac6',C_GOOD='#4ade80',C_BAD='#f87171',C_WARN='#fbbf24',C_VIO='#a78bfa';
export let _redCache={key:'',R:null};
export function reducedOf(B){
  const key=B.flat().join(',');if(_redCache.key===key)return _redCache.R;
  const r=gaussReduce(B[0],B[1]);_redCache={key,R:[r.b1,r.b2]};return _redCache.R;
}
export function viewCorners(p){return [[p.wx(0),p.wy(0)],[p.wx(p.w),p.wy(0)],[p.wx(0),p.wy(p.hh)],[p.wx(p.w),p.wy(p.hh)]];}
export function coordRange(B,corners){
  const cs=corners.map(c=>coordsReal(B,c));
  return [Math.floor(Math.min(...cs.map(c=>c[0]))),Math.ceil(Math.max(...cs.map(c=>c[0]))),Math.floor(Math.min(...cs.map(c=>c[1]))),Math.ceil(Math.max(...cs.map(c=>c[1])))];
}
/* draws lattice points (computed from a *reduced* basis so enumeration is cheap even for awful bases), grid lines, parallelogram, arrows */
export function drawLatticeBase(p,ctx,o){
  const B=o.B,st=basisStats(B);
  const corners=viewCorners(p);
  // faint axes
  ctx.strokeStyle='#18233a';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,p.Y(0));ctx.lineTo(p.w,p.Y(0));ctx.moveTo(p.X(0),0);ctx.lineTo(p.X(0),p.hh);ctx.stroke();
  if(st.det<1e-3){text(ctx,'basis vectors are (almost) parallel — they no longer span a 2D lattice',p.w/2,p.hh/2,C_BAD,15,'center');}
  else{
    // grid lines along each basis direction
    if(o.grid!==false){
      const [i0,i1,j0,j1]=coordRange(B,corners);
      const L=(p.w+p.hh)*3/p.scale;
      ctx.lineWidth=1;
      const fam=(a0,a1,pt,dir,col)=>{
        const n=a1-a0+1,stride=Math.max(1,Math.ceil(n/180));
        ctx.strokeStyle=col;ctx.beginPath();
        const dl=Math.hypot(dir[0],dir[1]);
        for(let a=a0;a<=a1;a+=stride){
          const P0=[pt[0]*a,pt[1]*a],ux=dir[0]/dl*L,uy=dir[1]/dl*L;
          ctx.moveTo(p.X(P0[0]-ux),p.Y(P0[1]-uy));ctx.lineTo(p.X(P0[0]+ux),p.Y(P0[1]+uy));
        }
        ctx.stroke();return stride;
      };
      fam(i0,i1,B[0],B[1],'rgba(90,169,255,.16)');   // lines i = const (parallel to b2)
      fam(j0,j1,B[1],B[0],'rgba(255,122,198,.16)');  // lines j = const (parallel to b1)
    }
    // parallelogram
    if(o.par!==false){
      const pts=[[0,0],B[0],V.add(B[0],B[1]),B[1]].map(q=>[p.X(q[0]),p.Y(q[1])]);
      poly(ctx,pts,o.parFill||'rgba(110,168,254,.16)',o.parStroke||'rgba(110,168,254,.75)',1.5);
    }
    // dots
    if(o.dots!==false){
      const R=reducedOf(B),spacing=Math.sqrt(st.det)*p.scale;
      if(spacing<4.5){text(ctx,'lattice too dense to draw as dots at this zoom — zoom in',p.w/2,p.hh-22,'#9aa7c2',12.5,'center');}
      else{
        const [i0,i1,j0,j1]=coordRange(R,corners);
        let cnt=0;const r=Math.max(2,Math.min(4.2,spacing*0.09));
        ctx.fillStyle=o.dotColor||'#dbe6ff';
        for(let i=i0;i<=i1&&cnt<60000;i++)for(let j=j0;j<=j1;j++){
          const x=i*R[0][0]+j*R[1][0],y=i*R[0][1]+j*R[1][1],X=p.X(x),Y=p.Y(y);
          if(X<-6||X>p.w+6||Y<-6||Y>p.hh+6)continue;cnt++;
          ctx.beginPath();ctx.arc(X,Y,r,0,6.2832);ctx.fill();
        }
      }
    }
  }
  dot(ctx,p.X(0),p.Y(0),4.5,'#fff');
  if(o.arrows!==false){
    const names=o.names||['b\u2081','b\u2082'],cols=o.cols||[C_B1,C_B2];
    for(let i=0;i<2;i++){
      const v=B[i];arrow(ctx,p.X(0),p.Y(0),p.X(v[0]),p.Y(v[1]),cols[i],3,11);
      const lx=Math.max(24,Math.min(p.w-24,p.X(v[0])+(v[0]>=0?14:-14))),ly=Math.max(18,Math.min(p.hh-18,p.Y(v[1])-12));
      pill(ctx,names[i],lx,ly,cols[i],14);
    }
  }
}
export function drawGhost(p,ctx,G,names){
  const pts=[[0,0],G[0],V.add(G[0],G[1]),G[1]].map(q=>[p.X(q[0]),p.Y(q[1])]);
  poly(ctx,pts,'rgba(74,222,128,.07)','rgba(74,222,128,.8)',1.6,[6,5]);
  for(let i=0;i<2;i++){ctx.setLineDash([7,5]);arrow(ctx,p.X(0),p.Y(0),p.X(G[i][0]),p.Y(G[i][1]),C_GOOD,2.2,9);ctx.setLineDash([]);pill(ctx,(names||['g\u2081','g\u2082'])[i],p.X(G[i][0])+14,p.Y(G[i][1])+14,C_GOOD,12);}
}
export function drawGS(p,ctx,B){
  const g=gramSchmidt(B);const foot=V.mul(g.mu,B[0]);
  ctx.setLineDash([3,4]);ctx.strokeStyle='rgba(167,139,250,.9)';ctx.lineWidth=1.6;
  ctx.beginPath();ctx.moveTo(p.X(B[1][0]),p.Y(B[1][1]));ctx.lineTo(p.X(foot[0]),p.Y(foot[1]));ctx.stroke();ctx.setLineDash([]);
  dot(ctx,p.X(foot[0]),p.Y(foot[1]),4,C_VIO);
  arrow(ctx,p.X(0),p.Y(0),p.X(g.b2s[0]),p.Y(g.b2s[1]),C_VIO,3,11);
  pill(ctx,`b\u2082* = b\u2082 \u2212 ${g.mu.toFixed(2)}\u00B7b\u2081`,Math.max(60,Math.min(p.w-60,p.X(g.b2s[0])+20)),Math.max(16,Math.min(p.hh-16,p.Y(g.b2s[1])+16)),C_VIO,12);
}

/* step-by-step reduction with tweening; owner supplies state accessors */
export class Reducer{
  constructor(o){this.o=o;this.res=null;this.i=0;this.cur=null;this.tw=null;this.playing=false;this.doneLogged=false;this.timer=null;}
  prepare(){const B=this.o.getB();this.B0=B.map(r=>r.slice());this.U0=this.o.getU().map(r=>r.slice());this.res=gaussReduce(B[0],B[1]);this.i=0;this.cur=null;this.doneLogged=false;this.o.log('',null,true);}
  reset(){this.stop();this.res=null;this.cur=null;this.tw=null;this.i=0;this.doneLogged=false;}
  stop(){this.playing=false;clearTimeout(this.timer);this.tw=null;this.cur=null;}
  busy(){return !!this.tw;}
  next(){
    if(this.tw)return true;
    if(!this.res)this.prepare();
    const steps=this.res.steps;
    if(this.i>=steps.length){
      if(!this.doneLogged){this.doneLogged=true;
        const st=basisStats(this.o.getB());
        this.o.log(steps.length?`Done after ${steps.length} step${steps.length>1?'s':''}: no more shortening is possible. |b\u2081| = ${st.l1.toFixed(2)}, |b\u2082| = ${st.l2.toFixed(2)}, orthogonality defect = ${st.defect.toFixed(2)}.`:'Already reduced \u2014 nothing to do.','done');
        this.o.onDone&&this.o.onDone();}
      return false;
    }
    const from=this.i===0?this.B0:steps[this.i-1].B,s=steps[this.i];
    this.o.log(`${this.i+1}. ${s.text}`);
    const t0=performance.now(),D=this.o.dur||550,self=this;
    this.tw=true;
    const tick=()=>{
      if(!self.tw)return;
      let t=(performance.now()-t0)/D;
      if(t>=1){
        self.cur=null;self.tw=null;self.o.apply(mat2Mul(s.T,self.U0));self.o.redraw();
        if(self.playing)self.timer=setTimeout(()=>{if(self.playing&&!self.next())self.playing=false;self.o.state&&self.o.state();},300);
        else self.o.state&&self.o.state();
        return;
      }
      t=t*t*(3-2*t);
      self.cur=[[from[0][0]+(s.B[0][0]-from[0][0])*t,from[0][1]+(s.B[0][1]-from[0][1])*t],[from[1][0]+(s.B[1][0]-from[1][0])*t,from[1][1]+(s.B[1][1]-from[1][1])*t]];
      self.o.redraw();requestAnimationFrame(tick);
    };
    this.i++;requestAnimationFrame(tick);return true;
  }
  play(){this.playing=true;if(!this.next())this.playing=false;}
}
export function mkLog(parent){
  const el=h('div',{class:'log'});parent.append(el);
  return (msg,cls,clear)=>{if(clear)el.innerHTML='';if(msg){const d=h('div',{class:cls||''},msg);el.append(d);el.scrollTop=el.scrollHeight;}};
}

/* ================= TAB 3 shell ================= */
export let LAT=null;
export function initLattice(root){
  const stage=h('div',{class:'stage'});
  const cvL=h('div',{class:'cv'}),cvC=h('div',{class:'cv'});cvC.style.display='none';
  stage.append(cvL,cvC);
  const hud=h('div',{class:'hud'});hud.style.display='none';cvL.append(hud);
  const hint=h('div',{class:'hint',html:'pan the background \u00B7 pinch or +/− to zoom'});cvL.append(hint);
  const legend=h('div',{class:'legend'});legend.style.display='none';cvL.append(legend);
  const panel=h('aside',{class:'panel'});root.append(stage,panel);
  LAT={root,stage,cvL,cvC,hud,hint,legend,panel,mode:'lesson',plot:null,clock:null};
  LAT.plot=new Plot(cvL,(p,ctx)=>{LAT.mode==='play'?EX.draw(p,ctx):LAT.mode==='lab'?LB.draw(p,ctx):LAT.mode==='hand'?LH.draw(p,ctx):LS.draw(p,ctx);},{minS:4,maxS:600});
  LAT.clock=new Plot(cvC,(p,ctx)=>{LS.drawClock&&LS.drawClock(p,ctx);},{pan:false,zoom:false});
  LAT.seg=mkSeg(panel,[['lesson','Lesson'],['play','Playground'],['lab','Lab'],['hand','By hand']],'lesson',m=>setLatMode(m));
  LAT.box1=div('');LAT.box2=div('');LAT.box3=div('');LAT.box4=div('');panel.append(LAT.box1,LAT.box2,LAT.box3,LAT.box4);
  exploreInit(LAT.box2);lessonInit(LAT.box1);labInit(LAT.box3);handInit(LAT.box4);
  setLatMode('lesson');
  root._resize=()=>{LAT.plot.resize();LAT.clock.resize();};
}
export function setLatMode(m){
  if(LAT.mode==='play'&&m!=='play')EX.leave();
  LAT.mode=m;LAT.seg.set(m);
  LAT.box1.style.display=m==='lesson'?'':'none';LAT.box2.style.display=m==='play'?'':'none';LAT.box3.style.display=m==='lab'?'':'none';LAT.box4.style.display=m==='hand'?'':'none';
  LAT.hud.style.display='none';LAT.legend.style.display='none';
  LAT.cvL.style.display='';LAT.cvC.style.display='none';LAT.hint.style.display='';LAT.plot.hooks={};
  if(m==='play')EX.enter();else if(m==='lab')LB.enter();else if(m==='hand')LH.enter();else LS.enter();
}

/* ================= Free explore mode ================= */
export const EX={G:[[1.9,0.35],[-0.45,1.7]],U:[[1,0],[0,1]],B:null,opts:{grid:true,par:true,ghost:false,gs:false},red:null,rng:mulberry32(7),
  enter(){LAT.hud.style.display='';LAT.hint.style.display='';LAT.plot.hooks={};if(!EX._viewed){LAT.plot.view(0,0,52);EX._viewed=true;}else{LAT.plot.view(EX.vw.cx,EX.vw.cy,EX.vw.s);}EX.sync();},
  leave(){EX.vw={cx:LAT.plot.cx,cy:LAT.plot.cy,s:LAT.plot.scale};},
  draw(p,ctx){
    const B=(EX.red&&EX.red.cur)||EX.B;
    drawLatticeBase(p,ctx,{B,grid:EX.opts.grid,par:EX.opts.par});
    if(EX.opts.ghost)drawGhost(p,ctx,EX.G);
    if(EX.opts.gs)drawGS(p,ctx,B);
  }};
export function exploreInit(box){
  EX.B=applyU(EX.U,EX.G);EX.vw={cx:0,cy:0,s:52};
  box.append(div('',`<h2>Playground</h2><h3 style="border:0;margin-top:4px;padding:0">What you're looking at</h3>
  <p>The dots are a <b>lattice</b>: every point you can reach as <b>i·b₁ + j·b₂</b> with <em>whole-number</em> i and j. The two arrows <b style="color:var(--b1)">b₁</b>, <b style="color:var(--b2)">b₂</b> are a <b>basis</b>. The shaded parallelogram is one "tile" — its area never changes for a given lattice.</p>`));

  box.append(h('h3',{},'A · Draw a basis directly'));
  const sl={};
  const polar=B=>[V.norm(B[0]),Math.atan2(B[0][1],B[0][0])*180/Math.PI,V.norm(B[1]),Math.atan2(B[1][1],B[1][0])*180/Math.PI];
  let srcSlider=false;
  const fromSliders=()=>{
    const a1=sl.a1.get()*Math.PI/180,a2=sl.a2.get()*Math.PI/180,l1=sl.l1.get(),l2=sl.l2.get();
    srcSlider=true;exSetB([[l1*Math.cos(a1),l1*Math.sin(a1)],[l2*Math.cos(a2),l2*Math.sin(a2)]]);srcSlider=false;
  };
  const P0=polar(EX.B);
  sl.l1=mkSlider(box,{label:'<span style="color:var(--b1)">b₁</span> length',min:0.2,max:40,step:0.05,value:P0[0],fmt:v=>v.toFixed(2),oninput:fromSliders});
  sl.a1=mkSlider(box,{label:'<span style="color:var(--b1)">b₁</span> angle',min:-180,max:180,step:1,value:P0[1],fmt:v=>Math.round(v)+'°',oninput:fromSliders});
  sl.l2=mkSlider(box,{label:'<span style="color:var(--b2)">b₂</span> length',min:0.2,max:40,step:0.05,value:P0[2],fmt:v=>v.toFixed(2),oninput:fromSliders});
  sl.a2=mkSlider(box,{label:'<span style="color:var(--b2)">b₂</span> angle',min:-180,max:180,step:1,value:P0[3],fmt:v=>Math.round(v)+'°',oninput:fromSliders});
  box.append(div('dim','<small>These sliders define a <b>new lattice</b> each time (the dots change). Try making b₁ and b₂ nearly parallel — the tile gets long and thin, a "bad" basis.</small>'));

  box.append(h('h3',{},'B · Same lattice, different basis'));
  box.append(div('',`<p>Here the dots <b>never move</b>. We re-pick the basis using whole-number recipes, e.g. "b₂ ← b₂ + k·b₁". Any such change with determinant ±1 (a <b>unimodular</b> matrix <b>U</b>) generates exactly the same dots.</p>`));
  const skK=mkSlider(box,{label:'skew: b₂ += k·b₁',min:-8,max:8,step:1,value:0,fmt:v=>(v>0?'+':'')+v,oninput:()=>applySkew()});
  const skJ=mkSlider(box,{label:'then: b₁ += j·b₂',min:-8,max:8,step:1,value:0,fmt:v=>(v>0?'+':'')+v,oninput:()=>applySkew()});
  const applySkew=()=>{const k=skK.get(),j=skJ.get();exSetU([[1+j*k,j],[k,1]]);};
  const rowE=div('');box.append(rowE);
  const elem=(lab,E)=>mkBtn(rowE,lab,()=>{exSetU(mat2Mul(E,EX.U));skK.set(0);skJ.set(0);});
  elem('b₂ += b₁',[[1,0],[1,1]]);elem('b₂ −= b₁',[[1,0],[-1,1]]);elem('b₁ += b₂',[[1,1],[0,1]]);elem('b₁ −= b₂',[[1,-1],[0,1]]);elem('swap b₁↔b₂',[[0,1],[1,0]]);
  const rowS=div('');box.append(rowS);
  mkBtn(rowS,'🎲 Random unimodular scramble',()=>{
    let U=null;
    for(let t=0;t<80;t++){const c=randomUnimodular(EX.rng,9,7),B=applyU(c,EX.G),s=basisStats(B);if(s.defect>=4&&Math.max(s.l1,s.l2)<=16){U=c;break;}U=U||c;}
    exSetU(U);skK.set(0);skJ.set(0);},'pri');
  mkBtn(rowS,'↺ Back to the tidy (good) basis',()=>{exSetU([[1,0],[0,1]]);skK.set(0);skJ.set(0);});
  mkBtn(rowS,'⤢ Fit view',()=>fitBasis());
  const uBox=div('card');box.append(uBox);

  box.append(h('h3',{},'C · Reduce: Lagrange/Gauss (2D "LLL")'));
  box.append(div('',`<p>Is there a way back from a messy (bad) basis to a tidy (good) one? In 2D yes: repeatedly <b>subtract the best whole-number multiple of the shorter vector from the longer one</b> (and swap if needed) until nothing gets shorter. This is Lagrange–Gauss reduction, the 2D case of the famous <b>LLL</b> algorithm.</p>`));
  const rb=div('');box.append(rb);
  const logf=mkLog(box);
  const bRun=mkBtn(rb,'▶ Reduce (animated)',()=>{if(EX.red.busy()){return;}EX.red.play();},'go');
  mkBtn(rb,'Step ▸',()=>{EX.red.playing=false;EX.red.next();});
  mkBtn(rb,'■ Stop',()=>{EX.red.stop();EX.red.reset();exSync();});
  EX.red=new Reducer({getB:()=>EX.B,getU:()=>EX.U,apply:U=>{EX.U=U;EX.B=applyU(U,EX.G);exSyncSliders();LAT.plot.redraw();updHUD();},log:logf,redraw:()=>{LAT.plot.redraw();updHUD();},state:()=>{exSync();}});

  box.append(h('h3',{},'D · Overlays'));
  mkChk(box,'Show the tidy (good) basis as a green "ghost" (the secret short vectors)',false,v=>{EX.opts.ghost=v;LAT.plot.redraw();});
  mkChk(box,'Show Gram–Schmidt: b₂* = the part of b₂ perpendicular to b₁',false,v=>{EX.opts.gs=v;LAT.plot.redraw();});
  mkChk(box,'Grid lines along b₁ and b₂',true,v=>{EX.opts.grid=v;LAT.plot.redraw();});
  mkChk(box,'Shaded tile (fundamental parallelogram)',true,v=>{EX.opts.par=v;LAT.plot.redraw();});
  box.append(div('card analogy',`<b class="t">Why this matters</b>Remember RSA: <i>N</i> is public, the factors are secret. Here: a <b>messy (bad) basis</b> is public, a <b>tidy (good) basis</b> of the same lattice is secret. Going good → bad is easy (scramble with U). Going bad → good is what Gauss/LLL does — easily in 2 dimensions, but hopeless in hundreds.`));
  mkBtn(box,'Back to the lesson',()=>setLatMode('lesson'));mkBtn(box,'Open the Lab →',()=>setLatMode('lab'),'pri');

  /* ---- state helpers ---- */
  function exSetU(U){if(EX.red)EX.red.reset();EX.U=U;EX.B=applyU(U,EX.G);exSync();}
  window.exSetU=exSetU;
  function exSetB(B){
    if(EX.red)EX.red.reset();
    const st=basisStats(B);
    if(st.det<1e-4){EX.G=B;EX.U=[[1,0],[0,1]];EX.B=B;}
    else{
      const r=gaussReduce(B[0],B[1]);EX.G=[r.b1,r.b2];
      EX.U=mat2InvUni([[Math.round(r.T[0][0]),Math.round(r.T[0][1])],[Math.round(r.T[1][0]),Math.round(r.T[1][1])]]);
      EX.B=B;skK.set(0);skJ.set(0);
    }
    exSync(true);
  }
  function fitBasis(){
    const B=EX.B,pts=[[0,0],B[0],B[1],V.add(B[0],B[1])];
    LAT.plot.fit(Math.min(...pts.map(q=>q[0])),Math.max(...pts.map(q=>q[0])),Math.min(...pts.map(q=>q[1])),Math.max(...pts.map(q=>q[1])),60);
  }
  window.exFit=fitBasis;
  function exSyncSliders(){
    if(srcSlider)return;const P=polar(EX.B);
    sl.l1.set(Math.min(40,P[0]));sl.a1.set(P[1]);sl.l2.set(Math.min(40,P[2]));sl.a2.set(P[3]);
  }
  function exSync(fromSl){
    exSyncSliders();
    const B=EX.B,U=EX.U,G=EX.G;
    const ok=Math.abs(Math.abs(mat2Det(U))-1)<1e-9;
    const same=ok&&(U[0][0]!==1||U[0][1]!==0||U[1][0]!==0||U[1][1]!==1);
    uBox.innerHTML=`<b class="t">Bookkeeping</b>Tidy (good) basis of this lattice: <span class="mono">g₁=(${f2(G[0][0])}, ${f2(G[0][1])}) g₂=(${f2(G[1][0])}, ${f2(G[1][1])})</span><br>
    <span class="mono">[b₁; b₂] = U · [g₁; g₂]</span> with U = ${matHTML(U)} &nbsp;<span class="dim">det U = ${mat2Det(U)}</span><br>
    <span class="${same?'ok':'dim'}">${same?'✓ det U = ±1, so these dots are exactly the same as with the tidy basis.':'The current basis is the reduced, tidy (good) one.'}</span>`;
    updHUD();LAT.plot.redraw();
  }
  window.exSync=exSync;EX.sync=exSync;
  function updHUD(){
    const B=(EX.red&&EX.red.cur)||EX.B,s=basisStats(B);
    const cls=s.defect<1.2?'good':s.defect<2.2?'ok':'bad',lab=s.defect<1.2?'GOOD (tidy) basis':s.defect<2.2?'so-so basis':'BAD (messy) basis';
    const sh=s.l1<=s.l2?B[0]:B[1],lg=s.l1<=s.l2?B[1]:B[0],red=s.det>1e-9&&Math.abs(V.dot(sh,lg))/V.dot(sh,sh)<=0.5+1e-9;
    LAT.hud.innerHTML=`<div class="row"><span>|b₁|</span><span>${s.l1.toFixed(2)}</span></div><div class="row"><span>|b₂|</span><span>${s.l2.toFixed(2)}</span></div><div class="row"><span>angle(b₁,b₂)</span><span>${s.angle.toFixed(1)}°</span></div><div class="row"><span>area = det (invariant)</span><span>${s.det.toFixed(3)}</span></div><div class="row"><span>orthogonality defect</span><span>${isFinite(s.defect)?s.defect.toFixed(2):'∞'}</span></div><div class="row"><span>Hadamard ratio</span><span>${s.hadamard.toFixed(3)}</span></div><div class="row"><span>Gauss-reduced?</span><span>${red?'yes':'no'}</span></div><div style="margin-top:6px"><span class="pill ${cls}">${lab}</span></div><div class="dim" style="font:11px var(--sans);margin-top:6px;max-width:260px">defect = |b₁||b₂| / area (1 = perfectly square tile; large = long thin tile). Hadamard = 1/√defect.</div>`;
  }
}

/* ================= Lattice lesson: shared state + helpers + steps 1-10 ================= */
export const C_PUB=['#f87171','#fb923c'];
export const C_TIDY=['#4ade80','#86efac'];
export const LS={
  theta:90,G:null,U:UNI_LEVELS[5].map(r=>r.slice()),keyLevel:5,level:2,ij:[3,2],t:null,guess:null,reveal:false,cb:'tidy',
  m:[1,-1],walk:'one',r:0.7,e:null,eu:null,res:{},rng:mulberry32(2026),lesson:null,steps:[],
  build:{n:0,done:false,timer:null,list:[]},Bred:null,Ured:null,red:null,
  lwe:{q:97,n:2,m:8,B:2,bit:1,key:null,ct:null,show:false,rng:mulberry32(97)},
  qa:{w:35,s:29,r:2,e:[0.9,-1.3],show:null},
  mkG(){const a=this.theta*Math.PI/180;this.G=[[2,0],[2*Math.cos(a),2*Math.sin(a)]];},
  PUB(){return applyU(this.U,this.G);},
  MORPH(){return applyU(UNI_LEVELS[this.level],this.G);},
  enter(){LS.lesson&&LS.lesson.go(LS.lesson.i);},
  draw(p,ctx){const s=LS.lesson&&LS.lesson.cur();s&&s.draw&&s.draw(p,ctx);typeof hoverLabel==='function'&&hoverLabel(p,ctx,s);},
  drawClock(p,ctx){const s=LS.lesson&&LS.lesson.cur();s&&s.drawClock&&s.drawClock(p,ctx);},
  redraw(){LAT.plot.redraw();LAT.clock&&LAT.clock.redraw();},
  newTarget(){const r=LS.rng;LS.t=combo(LS.G,[r()*3-1.2,r()*3-1.2]);LS.guess=null;LS.reveal=false;},
  newError(){LS.eu=randInDisc(LS.rng,1);LS.e=[LS.eu[0]*LS.r,LS.eu[1]*LS.r];LS.res={};},
  v(){return combo(LS.PUB(),LS.m);},
  c(){const v=LS.v();return [v[0]+LS.e[0],v[1]+LS.e[1]];},
  randomKey(){for(let t=0;t<300;t++){const c=randomUnimodular(LS.rng,8,7),B=applyU(c,LS.G),s=basisStats(B);if(s.defect>=5&&Math.max(s.l1,s.l2)<=22){LS.U=c;LS.keyLevel=-1;return;}}}
};
LS.mkG();

/* ---- helpers ---- */
export function setLegend(items){
  if(!items){LAT.legend.style.display='none';return;}
  LAT.legend.style.display='';LAT.legend.innerHTML=items.map(([c,s])=>`<div><i style="background:${c}"></i>${s}</div>`).join('');
}
export function drawCell(p,ctx,B,centre,fill,stroke,dash){
  const a=B[0],b=B[1];
  poly(ctx,[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([i,j])=>[p.X(centre[0]+i*a[0]+j*b[0]),p.Y(centre[1]+i*a[1]+j*b[1])]),fill,stroke,2.2,dash);
}
export function ring(p,ctx,q,r,col,dash){ctx.strokeStyle=col;ctx.lineWidth=2.4;ctx.setLineDash(dash||[]);ctx.beginPath();ctx.arc(p.X(q[0]),p.Y(q[1]),r,0,6.2832);ctx.stroke();ctx.setLineDash([]);}
export function fmtv(q){return `(${q[0].toFixed(1)}, ${q[1].toFixed(1)})`;}
export function mkBars(parent){
  const el=div('');parent.append(el);
  return vals=>{el.innerHTML=vals.map(([lab,fr,col])=>`<div style="font:12.5px var(--mono)">${lab}: <b>${(fr*100).toFixed(0)}%</b></div><div class="bar"><div style="width:${fr*100}%;background:${col}"></div></div>`).join('');};
}
export function offscreenPointer(p,ctx,q,label){
  const X=p.X(q[0]),Y=p.Y(q[1]);if(X>=0&&X<=p.w&&Y>=0&&Y<=p.hh)return;
  const cx=p.w/2,cy=p.hh/2,dx=X-cx,dy=Y-cy,L=Math.hypot(dx,dy),k=Math.min((p.w/2-30)/Math.abs(dx||1e-9),(p.hh/2-30)/Math.abs(dy||1e-9));
  const x=cx+dx*k,y=cy+dy*k;arrow(ctx,x-dx/L*24,y-dy/L*24,x,y,'#9aa7c2',2.5,9);pill(ctx,label,x-dx/L*60,y-dy/L*50,'#9aa7c2',11.5);
}
export function recenter(v){LAT.plot.cx=v[0];LAT.plot.cy=v[1];LAT.plot.redraw();}
export function fitView(Bs,pad){ // view that contains 0, b1, b2, b1+b2 for all given bases
  const xs=[0],ys=[0];for(const B of Bs)for(const q of [B[0],B[1],V.add(B[0],B[1])]){xs.push(q[0]);ys.push(q[1]);}
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),w=LAT.plot.w||800,hh=LAT.plot.hh||600;
  return {cx:(x0+x1)/2,cy:(y0+y1)/2,s:Math.max(8,Math.min(60,Math.min((w-(pad||150))/(x1-x0+0.01),(hh-(pad||150))/(y1-y0+0.01))))};
}
export function hudTwo(){
  const sg=basisStats(LS.G),sp=basisStats(LS.PUB());
  const row=(a,b,c)=>`<div class="row"><span>${a}</span><span>${b}</span><span>${c}</span></div>`;
  LAT.hud.style.display='';
  LAT.hud.innerHTML=`<div class="row" style="color:var(--muted)"><span></span><span style="color:var(--good)">tidy</span><span style="color:var(--bad)">messy</span></div>`+row('arrow 1 length',sg.l1.toFixed(1),sp.l1.toFixed(1))+row('arrow 2 length',sg.l2.toFixed(1),sp.l2.toFixed(1))+row('tile area',sg.det.toFixed(1),sp.det.toFixed(1));
}
export function mcSnap(B,n){ // fraction of random targets for which rounding with basis B finds the truly nearest dot
  const rng=mulberry32(99);let ok=0;
  for(let k=0;k<n;k++){const t=combo(LS.G,[rng(),rng()]);const nn=nearestLattice(LS.G,t);const b=babai(B,t);if(V.norm(V.sub(b.pt,t))<=nn.dist+1e-9)ok++;}
  return ok/n;
}
export function lsGo(clock,hooks,view){
  LAT.cvL.style.display=clock?'none':'';LAT.cvC.style.display=clock?'':'none';
  LAT.hud.style.display='none';setLegend(null);LAT.hint.style.display=clock?'none':'';hooks=Object.assign({},hooks||{});LS.hov=null;
  if(!hooks.hover)hooks.hover=(px,py,x,y)=>{LS.hov=[x,y];LAT.plot.redraw();};
  const d0=hooks.down;hooks.down=(px,py,x,y,e)=>{LS.hov=[x,y];const r=d0?d0(px,py,x,y,e):false;if(!r)LAT.plot.redraw();return r;};
  LAT.plot.hooks=hooks;
  if(view){const v=typeof view==='function'?view():view;LAT.plot.view(v.cx,v.cy,v.s);}
  setTimeout(()=>{clock?LAT.clock.resize():LAT.plot.resize();},0);
}
export const eqs=s=>`<div class="eq">${s}</div>`;
export const NAME12=['arrow 1','arrow 2'],COL12=['#5aa9ff','#ff7ac6'];
export const MESSY_NAMES=['messy arrow 1','messy arrow 2'],TIDY_NAMES=['tidy arrow 1','tidy arrow 2'];
export function drawMorph(p,ctx,B,opts){
  drawLatticeBase(p,ctx,{B,grid:false,cols:opts.cols||C_PUB,names:opts.names||MESSY_NAMES,parFill:opts.parFill||'rgba(251,146,60,.14)',parStroke:opts.parStroke||'rgba(251,146,60,.85)'});
  if(opts.ghost!==false)drawGhost(p,ctx,LS.G,TIDY_NAMES);
}

export function buildList(){const L=[];for(let j=-3;j<=3;j++)for(let i=-4;i<=4;i++)L.push([i,j]);L.sort((a,b)=>Math.abs(a[1])-Math.abs(b[1])||a[1]-b[1]||Math.abs(a[0])-Math.abs(b[0])||a[0]-b[0]);return L;}
export function startBuild(){
  clearInterval(LS.build.timer);LS.build={n:0,done:false,list:buildList(),timer:null};
  LS.build.timer=setInterval(()=>{const B=LS.build;B.n++;if(B.n>=B.list.length){B.done=true;clearInterval(B.timer);B.timer=null;}LAT.plot.redraw();if(LS.lesson&&LS.lesson.i===0)LS.lesson.refresh();},75);
}

export function lessonInit(box){
  LS.newTarget();LS.newError();
  const S=LS.steps;
  /* 1 */ S.push({title:'Imagine a grid of dots',
    hb:()=>({B:LS.G,n:['a','b']}),
    text:()=>`<p class="callback">Remember the <a href="#dh-lesson-9">Diffie\u2013Hellman tab</a>? Diffie\u2013Hellman, RSA and elliptic curves all fall to a big quantum computer. This tab builds a <b>post-quantum replacement for that handshake</b>, starting from a picture.</p><p>Imagine two arrows drawn from one spot.</p>
    <p>Walk along the <b style="color:var(--b1)">blue arrow</b> some whole number of steps. Then walk along the <b style="color:var(--b2)">pink arrow</b> some whole number of steps. Mark where you land.</p>
    <p>Do that for every pair of whole numbers. You get an endless <b>grid of dots</b>.</p>
    <p><b>That grid of dots is called a lattice.</b> Every dot is a whole-number recipe: hover or tap a dot to see it, like <b>2a + 1b</b> (a = blue arrow, b = pink arrow).</p>`,
    tryIt:'press “Build the grid” and watch the dots appear, one walk at a time.',
    ctl(el){const r=div('');el.append(r);mkBtn(r,'▶ Build the grid',()=>startBuild(),'pri');},
    enter(){lsGo(false,{},{cx:0,cy:0,s:52});startBuild();},
    leave(){clearInterval(LS.build.timer);LS.build.done=true;},
    draw(p,ctx){
      const B=LS.G,Bd=LS.build;
      if(Bd.done){drawLatticeBase(p,ctx,{B,grid:false,par:false,cols:COL12,names:NAME12});return;}
      ctx.strokeStyle='#18233a';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,p.Y(0));ctx.lineTo(p.w,p.Y(0));ctx.moveTo(p.X(0),0);ctx.lineTo(p.X(0),p.hh);ctx.stroke();
      for(let k=0;k<Bd.n&&k<Bd.list.length;k++){const q=combo(B,Bd.list[k]);dot(ctx,p.X(q[0]),p.Y(q[1]),5,'#dbe6ff');}
      const cur=Bd.list[Math.max(0,Math.min(Bd.n-1,Bd.list.length-1))]||[0,0];
      const a=combo(B,[cur[0],0]),q=combo(B,cur);
      if(cur[0]!==0)arrow(ctx,p.X(0),p.Y(0),p.X(a[0]),p.Y(a[1]),'#9ccbff',4,11);
      if(cur[1]!==0)arrow(ctx,p.X(a[0]),p.Y(a[1]),p.X(q[0]),p.Y(q[1]),'#ffb3dd',4,11);
      dot(ctx,p.X(q[0]),p.Y(q[1]),9,null,'#fff');
      for(let i=0;i<2;i++){const v=B[i];arrow(ctx,p.X(0),p.Y(0),p.X(v[0]),p.Y(v[1]),COL12[i],3,11);pill(ctx,NAME12[i],p.X(v[0])+(i?-10:34),p.Y(v[1])+(i?-16:-4),COL12[i],14);}
      dot(ctx,p.X(0),p.Y(0),5,'#fff');
      pill(ctx,`${cur[0]} step${Math.abs(cur[0])===1?'':'s'} of arrow 1, ${cur[1]} of arrow 2`,p.w/2,p.hh-26,'#e7ecf6',14);
    }});
  /* 2 */ S.push({title:'Reaching any dot',
    hb:()=>({B:LS.G,n:['a','b']}),
    text:()=>`<p>Every dot is reached by a recipe of two whole numbers: <b>(i, j)</b>.</p>
    <p>Take <b>i</b> steps along the blue arrow. Then take <b>j</b> steps along the pink arrow. A negative number means walk backwards.</p>
    ${eqs(`(i, j) = (${LS.ij[0]}, ${LS.ij[1]})  →  dot at ${fmtv(combo(LS.G,LS.ij))}`)}`,
    tryIt:'move i and j, or click any dot. Watch the walk.',
    ctl(el){const si=mkSlider(el,{label:'i (blue steps)',min:-4,max:4,value:LS.ij[0],oninput:v=>{LS.ij[0]=v;LS.lesson.refresh();LS.redraw();}});
      const sj=mkSlider(el,{label:'j (pink steps)',min:-3,max:3,value:LS.ij[1],oninput:v=>{LS.ij[1]=v;LS.lesson.refresh();LS.redraw();}});LS._s2=[si,sj];},
    enter(){lsGo(false,{down(px,py,x,y){const z=coordsReal(LS.G,[x,y]);LS.ij=[Math.max(-4,Math.min(4,Math.round(z[0]))),Math.max(-3,Math.min(3,Math.round(z[1])))];LS._s2&&(LS._s2[0].set(LS.ij[0]),LS._s2[1].set(LS.ij[1]));LS.lesson.refresh();LS.redraw();return false;}},{cx:0.5,cy:0,s:52});},
    draw(p,ctx){
      drawLatticeBase(p,ctx,{B:LS.G,grid:false,par:false,cols:COL12,names:NAME12});
      const a=combo(LS.G,[LS.ij[0],0]),q=combo(LS.G,LS.ij);
      if(LS.ij[0]!==0)arrow(ctx,p.X(0),p.Y(0),p.X(a[0]),p.Y(a[1]),'#9ccbff',5,12);
      if(LS.ij[1]!==0)arrow(ctx,p.X(a[0]),p.Y(a[1]),p.X(q[0]),p.Y(q[1]),'#ffb3dd',5,12);
      dot(ctx,p.X(q[0]),p.Y(q[1]),10,null,'#fff');
    }});
  /* 3 */ S.push({title:'A different pair of arrows, same dots',
    text:()=>`<p>The grid does not remember which arrows made it. <b>Other arrows can build the very same dots.</b></p>
    <p>A pair of arrows that builds the grid has a name: a <b>basis</b>.</p>
    <p>Slide the slider. The <span style="color:#fb923c"><b>orange</b></span> arrows change. The dots <b>do not move at all</b>. The old arrows stay as a green dashed ghost.</p>`,
    tryIt:'drag the slider from 0 to 2. Watch the dots stay put.',
    ctl(el){const s=mkSlider(el,{label:'change the arrows',min:0,max:2,value:Math.min(LS.level,2),fmt:v=>['original','changed once','changed twice'][v],oninput:v=>{LS.level=v;LS.lesson.refresh();LS.redraw();}});if(LS.level>2){LS.level=2;s.set(2);}},
    more:()=>`The new arrows come from the old ones by whole-number mixing. For example “new arrow 2 = old arrow 2 + old arrow 1”. Because you can mix back, both pairs reach exactly the same dots. The mixing recipe is a grid of whole numbers called a matrix; ours is ${matHTML(UNI_LEVELS[LS.level])}.`,
    enter(){if(LS.level>2)LS.level=2;lsGo(false,{},()=>fitView([applyU(UNI_LEVELS[2],LS.G),LS.G],170));},
    draw(p,ctx){drawMorph(p,ctx,LS.MORPH(),{names:['new arrow 1','new arrow 2']});}});
  /* 4 */ S.push({title:'Both pairs reach every dot',
    text:()=>{const Ui=mat2InvUni(UNI_LEVELS[LS.level]),m=[LS.ij[0]*Ui[0][0]+LS.ij[1]*Ui[1][0],LS.ij[0]*Ui[0][1]+LS.ij[1]*Ui[1][1]];
      return `<p>Pick a dot. Both pairs of arrows can walk to it. They just use different recipes.</p>
      ${eqs(`<span class="g">green pair:</span> ${LS.ij[0]} and ${LS.ij[1]} steps<br><span class="w">orange pair:</span> ${m[0]} and ${m[1]} steps`)}
      <p>Different walks, same dot.</p>`;},
    tryIt:'click different dots. Change the orange arrows with the slider. Both walks always end at your dot.',
    ctl(el){mkSlider(el,{label:'change the arrows',min:1,max:4,value:Math.max(1,Math.min(LS.level,4)),fmt:v=>'level '+v,oninput:v=>{LS.level=v;LS.lesson.refresh();LS.redraw();}});if(LS.level<1||LS.level>4){LS.level=Math.max(1,Math.min(LS.level,4));}},
    enter(){LS.level=Math.max(1,Math.min(LS.level,4));lsGo(false,{down(px,py,x,y){const z=coordsReal(LS.G,[x,y]);LS.ij=[Math.max(-3,Math.min(3,Math.round(z[0]))),Math.max(-3,Math.min(3,Math.round(z[1])))];LS.lesson.refresh();LS.redraw();return false;}},()=>fitView([applyU(UNI_LEVELS[4],LS.G),LS.G],160));},
    draw(p,ctx){
      const B=LS.MORPH(),Ui=mat2InvUni(UNI_LEVELS[LS.level]),m=[LS.ij[0]*Ui[0][0]+LS.ij[1]*Ui[1][0],LS.ij[0]*Ui[0][1]+LS.ij[1]*Ui[1][1]];
      drawLatticeBase(p,ctx,{B,grid:false,par:false,arrows:false});
      const q=combo(LS.G,LS.ij);
      const a=combo(LS.G,[LS.ij[0],0]);arrow(ctx,p.X(0),p.Y(0),p.X(a[0]),p.Y(a[1]),'#4ade80',4,11);arrow(ctx,p.X(a[0]),p.Y(a[1]),p.X(q[0]),p.Y(q[1]),'#86efac',4,11);
      const b=combo(B,[m[0],0]);ctx.setLineDash([8,5]);arrow(ctx,p.X(0),p.Y(0),p.X(b[0]),p.Y(b[1]),'#fb923c',3.5,11);arrow(ctx,p.X(b[0]),p.Y(b[1]),p.X(q[0]),p.Y(q[1]),'#fbbf24',3.5,11);ctx.setLineDash([]);
      dot(ctx,p.X(q[0]),p.Y(q[1]),10,null,'#fff');dot(ctx,p.X(0),p.Y(0),5,'#fff');
      setLegend([['#4ade80','green pair: walk'],['#fb923c','orange pair: walk']]);
    }});
  /* 5 */ S.push({title:'Making the arrows long and messy',
    text:()=>`<p>We can keep changing the arrows. They get <b>longer</b> and <b>lean closer together</b>. The grid is still exactly the same.</p>
    <p>The shaded box between the arrows is a <b>tile</b>. Every tile covers the same area. A tidy pair gives a neat square tile. A messy pair gives a long thin sliver.</p>
    <p>Call a long, leaning pair <b>messy arrows</b>.</p>`,
    tryIt:'push the slider to the far right. Look at the tile.',
    ctl(el){mkSlider(el,{label:'how messy',min:0,max:6,value:LS.level,fmt:v=>['tidy','a little','more','messy','messier','very messy','extreme'][v],oninput:v=>{LS.level=v;LS.lesson.refresh();LS.redraw();}});},
    more:()=>{const s=basisStats(LS.MORPH());return `Tile area is ${s.det.toFixed(1)} for every level (the “determinant”). Arrow lengths: ${s.l1.toFixed(1)} and ${s.l2.toFixed(1)}. The tile's “squareness” (orthogonality defect) is ${s.defect.toFixed(1)}; 1 means perfect square.`;},
    enter(){lsGo(false,{},()=>fitView([applyU(UNI_LEVELS[6],LS.G),LS.G],170));},
    draw(p,ctx){drawMorph(p,ctx,LS.MORPH(),{names:['arrow 1','arrow 2']});}});
  /* 6 */ S.push({title:'The big idea: tidy and messy',
    why:'This is the one-way door of lattice cryptography: messy arrows are easy to publish and hard to use.',
    text:`<p>Here is the trick behind lattice secrets.</p>
    <ul><li><b style="color:var(--bad)">Messy arrows</b> = your <b>public key</b>. Anyone may see them. They are awkward to use.</li>
    <li><b style="color:var(--good)">Tidy arrows</b> = your <b>private key</b>. Only you keep them. They make hard jobs easy.</li></ul>
    <p>Both build the <b>same dots</b>. Making messy arrows from tidy ones is easy. Going from messy back to tidy is hard (we will see why).</p>`,
    ctl(el){},
    after:`<div class="card analogy"><b class="t">Like Diffie\u2013Hellman, RSA and elliptic curves</b>RSA: public N, secret primes. Elliptic curve: public point, secret multiplier. Lattice: public messy arrows, secret tidy arrows.</div>`,
    enter(){lsGo(false,{},()=>fitView([LS.PUB(),LS.G],170));hudTwo();},
    draw(p,ctx){drawLatticeBase(p,ctx,{B:LS.PUB(),grid:false,parFill:'rgba(248,113,113,.12)',parStroke:'rgba(248,113,113,.85)',cols:C_PUB,names:['public (messy) 1','public (messy) 2']});drawGhost(p,ctx,LS.G,['private (tidy) 1','private (tidy) 2']);}});
  /* 7 */ S.push({title:'A puzzle: which dot is closest?',
    why:'This exact job, find the nearest dot, is what an attacker must do to read a message. It is easy here only because we are in 2D.',
    text:()=>`<p>Here is a point that is <b>not on a dot</b>. It is the red cross.</p>
    <p>Which dot is <b>closest</b> to it?</p>
    <p>In 2D your eye does it at once. Click the dot you think is closest, then reveal the answer.</p>`,
    tryIt:'click a dot to guess. Drag the red cross. Then tick “Reveal”.',
    ctl(el){const r=div('');el.append(r);mkBtn(r,'🎲 New point',()=>{LS.newTarget();LS.lesson.refresh();LS.redraw();recenter(LS.t);},'pri');
      mkChk(el,'Reveal the closest dot',LS.reveal,v=>{LS.reveal=v;LS.lesson.refresh();LS.redraw();});
      const out=div('res');el.append(out);LS._s7=out;},
    enter(){LS.newTarget();lsGo(false,{
      down(px,py,x,y){if(Math.hypot(LAT.plot.X(LS.t[0])-px,LAT.plot.Y(LS.t[1])-py)<hitRad()){LS._drag=true;return true;}
        const z=coordsReal(LS.G,[x,y]);let best=null,bd=1e9;for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){const q=combo(LS.G,[Math.round(z[0])+di,Math.round(z[1])+dj]);const d=Math.hypot(q[0]-x,q[1]-y);if(d<bd){bd=d;best=q;}}
        LS.guess=best;LS.lesson.refresh();LS.redraw();return false;},
      move(px,py,x,y){if(LS._drag){LS.t=[x,y];LS.lesson.refresh();LS.redraw();}},up(){LS._drag=false;}},()=>({cx:LS.t[0],cy:LS.t[1],s:52}));},
    after:()=>{const n=nearestLattice(LS.G,LS.t);let s='<span class="dim">Click a dot to guess.</span>';if(LS.guess){const ok=V.norm(V.sub(LS.guess,n.pt))<1e-6;s=LS.reveal?(ok?'<span class="ok">Your guess is right ✓</span>':'<span class="no">Not the closest. The green one is.</span>'):'Guess saved. Tick “Reveal”.';}
      return `<div class="res">${s}</div>`+(LS.reveal?`<div class="card"><b class="t">The idea</b>The circle around the cross touches the closest dot and contains no other dot. In 2D this is trivial. With hundreds of directions it becomes extremely hard — that is the secret ingredient of lattice cryptography.</div>`:'');},
    draw(p,ctx){
      drawLatticeBase(p,ctx,{B:LS.G,grid:false,par:false,arrows:false});const n=nearestLattice(LS.G,LS.t);
      if(LS.reveal){ctx.fillStyle='rgba(74,222,128,.07)';ctx.beginPath();ctx.arc(p.X(LS.t[0]),p.Y(LS.t[1]),n.dist*p.scale,0,6.2832);ctx.fill();ring(p,ctx,LS.t,n.dist*p.scale,'rgba(74,222,128,.9)',[6,5]);
        ctx.strokeStyle='#4ade80';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.X(LS.t[0]),p.Y(LS.t[1]));ctx.lineTo(p.X(n.pt[0]),p.Y(n.pt[1]));ctx.stroke();dot(ctx,p.X(n.pt[0]),p.Y(n.pt[1]),9,null,'#4ade80');pill(ctx,'closest',p.X(n.pt[0])+4,p.Y(n.pt[1])+24,'#4ade80',12);}
      if(LS.guess){dot(ctx,p.X(LS.guess[0]),p.Y(LS.guess[1]),12,null,'#fbbf24');pill(ctx,'your guess',p.X(LS.guess[0]),p.Y(LS.guess[1])-24,'#fbbf24',12);}
      cross(ctx,p.X(LS.t[0]),p.Y(LS.t[1]),8,'#f87171',3.5);
    }});
  /* 8 */ S.push({title:'Snapping with tidy arrows',
    text:()=>{const b=babai(LS.G,LS.t);return `<p>Here is an easy way to find the closest dot using the <b>tidy arrows</b>.</p>
    <p><b>1.</b> Count how far the cross is, in steps of each arrow. The answer is not a whole number.</p>
    <p><b>2.</b> <b>Round</b> each count to the nearest whole number.</p>
    <p><b>3.</b> The dot with those whole numbers is the answer. This is called <b>snapping</b>.</p>
    ${eqs(`arrow 1: ${b.x[0].toFixed(2)} steps → <span class="g">${b.z[0]}</span><br>arrow 2: ${b.x[1].toFixed(2)} steps → <span class="g">${b.z[1]}</span>`)}
    <p>The green box is the <b>tidy tile</b> around that dot. Every point inside it snaps to this dot.</p>`;},
    tryIt:'press “New point” a few times. The tidy snap is always right.',
    ctl(el){const r=div('');el.append(r);mkBtn(r,'🎲 New point',()=>{LS.newTarget();LS.lesson.refresh();recenter(LS.t);LS.redraw();},'pri');},
    enter(){lsGo(false,{},()=>({cx:LS.t[0],cy:LS.t[1],s:52}));},
    draw(p,ctx){
      drawLatticeBase(p,ctx,{B:LS.G,grid:false,par:false,arrows:false});const b=babai(LS.G,LS.t),n=nearestLattice(LS.G,LS.t),ok=V.norm(V.sub(b.pt,LS.t))<=n.dist+1e-9;
      drawCell(p,ctx,LS.G,b.pt,'rgba(74,222,128,.15)','#4ade80');
      dot(ctx,p.X(b.pt[0]),p.Y(b.pt[1]),9,ok?'#4ade80':'#f87171');pill(ctx,'snapped here',p.X(b.pt[0]),p.Y(b.pt[1])-24,'#4ade80',12);
      cross(ctx,p.X(LS.t[0]),p.Y(LS.t[1]),8,'#fff',3);setLegend([['#4ade80','tidy tile around the snapped dot']]);
    }});
  /* 9 */ S.push({title:'Snapping with messy arrows',
    quiz:{q:'Same point, same dots. Which arrows will find the right dot more often?',opts:['The tidy arrows','The messy arrows','Both the same'],ans:0,good:'Yes. Look at the bars under the picture: tidy is right every time, messy often lands on a wrong dot.',hint:'Press \u201CNew point\u201D with each pair and watch the tile.'},
    text:()=>`<p>Now do the very same recipe with the <b>messy arrows</b>. Count steps, round, take that dot.</p>
    <p>The messy arrows give a long thin tile, tilted across the grid. A point inside the sliver can be far from the sliver's own dot. So you <b>often land on the wrong dot</b>.</p>
    <p>Switch between the two to compare.</p>`,
    tryIt:'switch to messy arrows and press “New point” several times. Watch the red tile and the bars.',
    ctl(el){mkSeg(el,[['tidy','Tidy arrows'],['messy','Messy arrows']],LS.cb,v=>{LS.cb=v;LS.lesson.refresh();LS.redraw();});
      const r=div('');el.append(r);mkBtn(r,'🎲 New point',()=>{LS.newTarget();LS.lesson.refresh();recenter(LS.t);LS.redraw();},'pri');
      const bars=mkBars(el);LS._bars9=bars;if(!LS._mc)LS._mc=[mcSnap(LS.G,500),mcSnap(LS.PUB(),500)];bars([['tidy arrows: right dot',LS._mc[0],'var(--good)'],['messy arrows: right dot',LS._mc[1],'var(--bad)']]);},
    after:()=>{const B=LS.cb==='tidy'?LS.G:LS.PUB(),b=babai(B,LS.t),n=nearestLattice(LS.G,LS.t),ok=V.norm(V.sub(b.pt,LS.t))<=n.dist+1e-9;
      return `<div class="card ${ok?'good':'bad'}"><b class="t">This point, ${LS.cb} arrows</b>${ok?'Landed on the closest dot ✓':'Landed on a <b>wrong</b> dot ✗ (the white ring is the true closest)'}</div><p class="dim">The bars show the result over 500 random points.</p>`;},
    enter(){LS._mc=[mcSnap(LS.G,500),mcSnap(LS.PUB(),500)];lsGo(false,{},()=>({cx:LS.t[0],cy:LS.t[1],s:30}));},
    draw(p,ctx){
      const B=LS.cb==='tidy'?LS.G:LS.PUB();drawLatticeBase(p,ctx,{B:LS.G,grid:false,par:false,arrows:false});
      const b=babai(B,LS.t),n=nearestLattice(LS.G,LS.t),ok=V.norm(V.sub(b.pt,LS.t))<=n.dist+1e-9,col=ok?'#4ade80':'#f87171';
      drawCell(p,ctx,B,b.pt,ok?'rgba(74,222,128,.14)':'rgba(248,113,113,.14)',col);
      ctx.setLineDash([5,4]);ctx.strokeStyle=col;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.X(LS.t[0]),p.Y(LS.t[1]));ctx.lineTo(p.X(b.pt[0]),p.Y(b.pt[1]));ctx.stroke();ctx.setLineDash([]);
      if(!ok){dot(ctx,p.X(n.pt[0]),p.Y(n.pt[1]),9,null,'#fff');pill(ctx,'true closest',p.X(n.pt[0]),p.Y(n.pt[1])+22,'#fff',12);}
      dot(ctx,p.X(b.pt[0]),p.Y(b.pt[1]),8,col);pill(ctx,ok?'snapped (right)':'snapped (WRONG)',p.X(b.pt[0]),p.Y(b.pt[1])-22,col,12);
      cross(ctx,p.X(LS.t[0]),p.Y(LS.t[1]),8,'#fff',3);setLegend([[col,'tile of the '+LS.cb+' arrows']]);
    }});
  /* 10 */ S.push({title:'Our toy key pair',
    text:()=>`<p>Now we make a (toy!) secret-key system.</p>
    <ul><li><b style="color:var(--good)">Private key</b>: the tidy arrows, plus the scrambling recipe that made the messy ones.</li>
    <li><b style="color:var(--bad)">Public key</b>: the two messy arrows. Publish them.</li></ul>
    <p>Public arrow 1 ends at <b>${fmtv(LS.PUB()[0])}</b>. Public arrow 2 ends at <b>${fmtv(LS.PUB()[1])}</b>.</p>`,
    tryIt:'press “New key pair”. A different messy pair appears for the same dots.',
    ctl(el){const r=div('');el.append(r);mkBtn(r,'🎲 New key pair',()=>{LS.randomKey();LS._mc=null;LS.res={};LS.newError();LS.lesson.refresh();hudTwo();LAT.plot.view(...(()=>{const v=fitView([LS.PUB(),LS.G],170);return [v.cx,v.cy,v.s];})());},'pri');},
    more:()=>`Private key: tidy arrows ${matHTML(LS.G,f2)} and the scrambling matrix U = ${matHTML(LS.U)} (determinant ±1). Public key: B = U × tidy = ${matHTML(LS.PUB(),f2)}. Real systems use whole-number vectors with hundreds of entries.`,
    enter(){lsGo(false,{},()=>fitView([LS.PUB(),LS.G],170));hudTwo();},
    draw(p,ctx){drawLatticeBase(p,ctx,{B:LS.PUB(),grid:false,parFill:'rgba(248,113,113,.12)',parStroke:'rgba(248,113,113,.85)',cols:C_PUB,names:['public 1','public 2']});drawGhost(p,ctx,LS.G,['private 1','private 2']);}});
  S.push(...lessonStepsB());
  LS.lesson=new Lesson(box,S,{key:'lattice',big:'Adding a little noise to a dot is easy. Finding the nearest dot is easy only if you hold the tidy arrows. Without them it is practically impossible in many dimensions.'});
  const afterEl=div('');box.insertBefore(afterEl,LS.lesson.nav);
  const oldRefresh=LS.lesson.refresh.bind(LS.lesson);
  LS.lesson.refresh=function(){oldRefresh();const s=this.cur();const a=typeof s.after==='function'?s.after():s.after;afterEl.innerHTML=a||'';};
}

/* ================= Lattice lesson: steps 11-20 ================= */
export function fitAround(v,B,pad){
  const xs=[],ys=[];for(const sx of [-.5,.5])for(const sy of [-.5,.5]){const q=[v[0]+sx*B[0][0]+sy*B[1][0],v[1]+sx*B[0][1]+sy*B[1][1]];xs.push(q[0]);ys.push(q[1]);}
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),w=LAT.plot.w||800,hh=LAT.plot.hh||600;
  return {cx:(x0+x1)/2,cy:(y0+y1)/2,s:Math.max(10,Math.min(52,Math.min((w-(pad||170))/(x1-x0+.01),(hh-(pad||170))/(y1-y0+.01))))};
}
export function view11(){
  const B=LS.PUB(),a=combo(B,[LS.m[0],0]),v=LS.walk==='one'?a:LS.v(),xs=[0,a[0],v[0]],ys=[0,a[1],v[1]],w=LAT.plot.w||800,hh=LAT.plot.hh||600;
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  return {cx:(x0+x1)/2,cy:(y0+y1)/2,s:Math.max(24,Math.min(46,Math.min((w-260)/(x1-x0+4),(hh-260)/(y1-y0+4))))};
}
export function noiseStats(n,r,rng){ // over n random nudges of size r around the secret dot: how often each way of snapping gets the right dot
  let a=0,b=0;const Bp=LS.PUB(),v=combo(Bp,LS.m);
  for(let k=0;k<n;k++){const e=randInDisc(rng,r),c=[v[0]+e[0],v[1]+e[1]];
    if(V.norm(V.sub(babai(LS.G,c).pt,v))<1e-6)a++;if(V.norm(V.sub(babai(Bp,c).pt,v))<1e-6)b++;}
  return {tidy:a/n,messy:b/n};
}
export function lweRun(){
  const L=LS.lwe;if(!L.key)L.key=lweKeygen(L.rng,L.q,1,L.m,L.B);
  L.ct=lweEncrypt(L.rng,L.key,L.bit);const dd=lweDecrypt(L.key,L.ct);L.d=dd.d;L.out=dd.bit;
  L.noise=L.ct.subset.reduce((acc,i)=>acc+L.key.e[i],0);
}
export function lweNewKey(){LS.lwe.key=lweKeygen(LS.lwe.rng,LS.lwe.q,1,LS.lwe.m,LS.lwe.B);lweRun();}

/* ---- shared: whole-number recipe labels, hover/tap labels, distance lines, attacker helpers ---- */
export function zLabel(z,n){const [a,b]=z;if(!a&&!b)return '0 (the start dot)';let o='';
  if(a)o=(a===1?'':a===-1?'\u2212':String(a).replace('-','\u2212'))+n[0];
  if(b){o+=o?(b>0?' + ':' \u2212 '):(b<0?'\u2212':'');o+=(Math.abs(b)===1?'':Math.abs(b))+n[1];}return o;}
export function hoverLabel(p,ctx,s){if(!s||!s.hb||!LS.hov)return;const o=s.hb(),nn=nearestLattice(LS.G,LS.hov),X=p.X(nn.pt[0]),Y=p.Y(nn.pt[1]);
  if(Math.hypot(X-p.X(LS.hov[0]),Y-p.Y(LS.hov[1]))>18)return;const x=coordsReal(o.B,nn.pt),z=[Math.round(x[0]),Math.round(x[1])];
  ctx.strokeStyle='#e7ecf6';ctx.lineWidth=2;ctx.beginPath();ctx.arc(X,Y,11,0,6.2832);ctx.stroke();
  pill(ctx,'= '+zLabel(z,o.n),Math.max(80,Math.min(p.w-80,X)),Math.max(16,Y-26),'#e7ecf6',13);}
export function distLine(p,ctx,a,b,col){const d=V.norm(V.sub(a,b));if(d<1e-6)return;ctx.setLineDash([4,4]);ctx.strokeStyle=col;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.X(a[0]),p.Y(a[1]));ctx.lineTo(p.X(b[0]),p.Y(b[1]));ctx.stroke();ctx.setLineDash([]);
  pill(ctx,d.toFixed(2),p.X((a[0]+b[0])/2)+12,p.Y((a[1]+b[1])/2)-12,col,11.5);}
export function fitPts(pts,pad){const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),w=LAT.plot.w||800,hh=LAT.plot.hh||600;
  return {cx:(x0+x1)/2,cy:(y0+y1)/2,s:Math.max(8,Math.min(70,Math.min((w-(pad||170))/(x1-x0+0.01),(hh-(pad||170))/(y1-y0+0.01))))};}
export function bruteRadius(){return Math.max(3.1,Math.min(4.5,V.norm(LS.e)*2+1.6));}
export function atkViewObj(){const m=LS.atk||'babai',c=LS.c(),Bp=LS.PUB();
  if(m==='brute'){const R=bruteRadius(),w=LAT.plot.w||800,hh=LAT.plot.hh||600;return {cx:c[0],cy:c[1],s:Math.max(10,Math.min(70,(Math.min(w,hh)-90)/(2*R+1)))};}
  if(m==='reduce')return fitView([Bp,LS.G],170);
  const b=babai(Bp,c),pts=[LS.v(),c];for(const sx of [-.5,.5])for(const sy of [-.5,.5])pts.push([b.pt[0]+sx*Bp[0][0]+sy*Bp[1][0],b.pt[1]+sx*Bp[0][1]+sy*Bp[1][1]]);return fitPts(pts,120);}
export function atkView(){const o=atkViewObj();LAT.plot.view(o.cx,o.cy,o.s);}
export function startBrute(){if(LS.atk!=='brute'){LS.atk='brute';}clearInterval(LS.res.bf&&LS.res.bf.tm);const c=LS.c(),Rr=bruteRadius(),Bp=LS.PUB(),G=LS.G,z0=babai(G,c).z,list=[];
  for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){const pt=combo(G,[z0[0]+i,z0[1]+j]),d=V.norm(V.sub(pt,c));if(d<=Rr){const x=coordsReal(Bp,pt);list.push({pt,d,z:[Math.round(x[0]),Math.round(x[1])]});}}
  list.sort((A,B)=>B.pt[1]-A.pt[1]||A.pt[0]-B.pt[0]);
  const F={list,k:0,best:null,bestIsV:false};LS.res.bf=F;
  const tick=()=>{if(F.k>=list.length){clearInterval(F.tm);return;}const q=list[F.k];q.k=F.k;F.k++;if(!F.best||q.d<F.best.d)F.best=q;
    if(F.k>=list.length){clearInterval(F.tm);F.bestIsV=V.norm(V.sub(F.best.pt,LS.v()))<1e-6;}LS.lesson.refresh();LAT.plot.redraw();};
  F.tm=setInterval(tick,240);tick();}
export function lessonStepsB(){
  const S=[];
  /* 11 */ S.push({title:'Hide a message in a dot',
    hb:()=>({B:LS.PUB(),n:['a','b']}),
    text:()=>`<p>Now we use the arrows to <b>hide a message</b>.</p>
    <p>Your message is a secret dot. You pick it with two whole numbers, <b>m1</b> and <b>m2</b>.</p>
    ${LS.walk==='one'?`<p>First, only <b style="color:var(--bad)">messy arrow 1</b>. Take <b>m1</b> steps along it. You land on the dot ${fmtv(combo(LS.PUB(),[LS.m[0],0]))}.</p><p>Switch to “Both arrows” to add m2 steps along the other arrow.</p>`:`<p>Take m1 steps along <b style="color:var(--bad)">messy arrow 1</b>, then m2 steps along <b style="color:#fb923c">messy arrow 2</b>.</p>
    ${eqs(`message (m1, m2) = (${LS.m[0]}, ${LS.m[1]})<br>secret dot = ${fmtv(LS.v())}`)}
    <p>Every dot is such a whole-number recipe. <b>Hover or tap any dot</b>: a label like <b>2a \u2212 1b</b> means 2 steps of messy arrow 1 (a) and 1 step back along messy arrow 2 (b).</p>
    <p>(A real system turns letters into such numbers. The Lab does that.)</p>`}`,
    tryIt:'start with “Arrow 1 only”, change m1, then switch to “Both arrows” and change m2.',
    ctl(el){
      mkSeg(el,[['one','Arrow 1 only'],['both','Both arrows']],LS.walk,v=>{LS.walk=v;LS.lesson.refresh();const w=view11();LAT.plot.view(w.cx,w.cy,w.s);});
      mkSlider(el,{label:'m1',min:-2,max:2,value:LS.m[0],oninput:v=>{LS.m[0]=v;LS.res={};LS.lesson.refresh();const w=view11();LAT.plot.view(w.cx,w.cy,w.s);}});
      mkSlider(el,{label:'m2',min:-2,max:2,value:LS.m[1],oninput:v=>{LS.m[1]=v;LS.res={};LS.lesson.refresh();const w=view11();LAT.plot.view(w.cx,w.cy,w.s);}});},
    enter(){lsGo(false,{},()=>view11());},
    draw(p,ctx){
      const B=LS.PUB(),v=LS.v(),a=combo(B,[LS.m[0],0]);drawLatticeBase(p,ctx,{B,grid:false,par:false,arrows:false});
      const one=LS.walk==='one';
      for(let i=0;i<(one?1:2);i++){const t=B[i];arrow(ctx,p.X(0),p.Y(0),p.X(t[0]),p.Y(t[1]),C_PUB[i],2.6,10);pill(ctx,MESSY_NAMES[i],p.X(t[0])+(i?-70:60),p.Y(t[1])+(i?-26:30),C_PUB[i],13);}
      if(LS.m[0])arrow(ctx,p.X(0),p.Y(0),p.X(a[0]),p.Y(a[1]),'#fca5a5',4.5,12);
      if(one){dot(ctx,p.X(a[0]),p.Y(a[1]),9,'#fff');pill(ctx,`${LS.m[0]} step${Math.abs(LS.m[0])===1?'':'s'} of arrow 1`,p.X(a[0])-10,p.Y(a[1])-26,'#fff',12);return;}
      if(LS.m[1])arrow(ctx,p.X(a[0]),p.Y(a[1]),p.X(v[0]),p.Y(v[1]),'#fdba74',4.5,12);
      dot(ctx,p.X(v[0]),p.Y(v[1]),10,'#fff');pill(ctx,'secret dot',p.X(v[0]),p.Y(v[1])-24,'#fff',13);
    }});
  /* 12 */ S.push({title:'Add a little noise',
    why:'The noise is what makes a lattice message secret. Without it, anyone could read the dot straight off the grid.',
    hb:()=>({B:LS.PUB(),n:['a','b']}),
    text:()=>{const nn=nearestLattice(LS.G,LS.c()),onV=V.norm(V.sub(nn.pt,LS.v()))<1e-6;return `<p>A dot is easy to find from the public arrows. So we <b>add noise</b>: a small random nudge.</p>
    <p>The <b>white dot</b> is the hidden point (your message). The <b style="color:var(--warn)">yellow arrow</b> is the noise. Where it ends is the target <b style="color:var(--bad)">c</b>, the <b>ciphertext</b>: <b>near</b> a dot, but <b>not on</b> one.</p>
    ${eqs(`hidden point ${fmtv(LS.v())}<br>+ noise ${fmtv(LS.e)} (length ${V.norm(LS.e).toFixed(2)})<br>= c ${fmtv(LS.c())}<br>nearest dot is ${nn.dist.toFixed(2)} away${onV?' (the hidden point)':' <span class="r">(a different dot!)</span>'}`)}
    <p>The dashed circle shows how big the noise can be.</p>`;},
    tryIt:'press “New nudge” a few times. Then make the noise bigger. Hover or tap a dot to see its recipe.',
    ctl(el){mkSlider(el,{label:'noise size',min:0,max:3,step:0.05,value:LS.r,fmt:v=>(+v).toFixed(2),oninput:v=>{LS.r=v;LS.e=[LS.eu[0]*v,LS.eu[1]*v];LS.res={};LS.lesson.refresh();LAT.plot.redraw();}});
      const r=div('');el.append(r);mkBtn(r,'🎲 New nudge',()=>{LS.newError();LS.lesson.refresh();LAT.plot.redraw();},'pri');},
    more:()=>`The nudge is a random point inside a circle of radius ${LS.r.toFixed(2)}. The tidy tile can absorb nudges up to a “safe radius” of ${safeRadius(LS.G).toFixed(2)}.`,
    enter(){lsGo(false,{},()=>({cx:LS.v()[0],cy:LS.v()[1],s:Math.min(120,Math.max(60,(Math.min(LAT.plot.w||800,LAT.plot.hh||600)-120)/(2*Math.max(LS.r,0.5)+3)))}));},
    draw(p,ctx){
      const B=LS.PUB(),v=LS.v(),c=LS.c(),nn=nearestLattice(LS.G,c);drawLatticeBase(p,ctx,{B,grid:false,par:false,arrows:false});
      ctx.fillStyle='rgba(248,113,113,.07)';ctx.beginPath();ctx.arc(p.X(v[0]),p.Y(v[1]),LS.r*p.scale,0,6.2832);ctx.fill();ring(p,ctx,v,LS.r*p.scale,'rgba(248,113,113,.7)',[6,5]);
      dot(ctx,p.X(v[0]),p.Y(v[1]),9,'#fff');pill(ctx,'hidden point',p.X(v[0])-(LS.e[0]>=0?50:-50),p.Y(v[1])+(LS.e[1]<0?-30:30),'#fff',13);
      if(V.norm(LS.e)>1e-6)arrow(ctx,p.X(v[0]),p.Y(v[1]),p.X(c[0]),p.Y(c[1]),'#fbbf24',3,10);
      if(V.norm(V.sub(nn.pt,v))>1e-6){ctx.setLineDash([4,4]);ctx.strokeStyle='rgba(248,113,113,.9)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.X(c[0]),p.Y(c[1]));ctx.lineTo(p.X(nn.pt[0]),p.Y(nn.pt[1]));ctx.stroke();ctx.setLineDash([]);dot(ctx,p.X(nn.pt[0]),p.Y(nn.pt[1]),8,null,'#f87171');pill(ctx,'nearest dot: '+nn.dist.toFixed(2),p.X(nn.pt[0]),p.Y(nn.pt[1])+26,'#f87171',12);}
      cross(ctx,p.X(c[0]),p.Y(c[1]),8,'#f87171',3.5);pill(ctx,'c',p.X(c[0])+(LS.e[0]>=0?16:-16),p.Y(c[1])+(LS.e[1]>=0?-16:16),'#f87171',13);
      setLegend([['#fff','hidden point (the message)'],['#fbbf24',`noise arrow, length ${V.norm(LS.e).toFixed(2)}`],['#f87171','c = target: near a dot, not on one']]);
    }});
  /* 13 */ S.push({title:'The owner reads it',
    hb:()=>({B:LS.G,n:['t\u2081','t\u2082']}),
    text:()=>{const b=babai(LS.G,LS.c()),Ui=mat2InvUni(LS.U),m=[b.z[0]*Ui[0][0]+b.z[1]*Ui[1][0],b.z[0]*Ui[0][1]+b.z[1]*Ui[1][1]],ok=V.norm(V.sub(b.pt,LS.v()))<1e-6,ph=LS.res.ph||0;
      const hl=(x,z)=>`<span class="w">${x.toFixed(2)}</span> \u2192 <b class="g">${z}</b>`;
      let s=`<p>The owner has the <b style="color:var(--good)">tidy arrows</b> t\u2081 and t\u2082. They <b>snap</b> c to a dot in four moves. Press \u2460 to watch.</p><ol class="phs">`;
      s+=`<li class="${ph>=1?'on':''}"><b>Measure</b> c in tidy steps: ${ph>=1?`c = ${b.x[0].toFixed(2)}\u00B7t\u2081 + ${b.x[1].toFixed(2)}\u00B7t\u2082 (yellow dashed path).`:'\u2026'}</li>`;
      s+=`<li class="${ph>=2?'on':''}"><b>Round</b> each to a whole number: ${ph>=2?`${hl(b.x[0],b.z[0])}, ${hl(b.x[1],b.z[1])}`:'\u2026'}</li>`;
      s+=`<li class="${ph>=3?'on':''}"><b>Walk</b> ${ph>=3?`${b.z[0]} step${Math.abs(b.z[0])===1?'':'s'} along t\u2081, then ${b.z[1]} along t\u2082 (green arrows).`:'along the tidy arrows \u2026'}</li>`;
      s+=`<li class="${ph>=4?'on':''}"><b>Check</b>: ${ph>=4?(ok?`landed on ${fmtv(b.pt)}. <span class="ok">Matches the hidden point \u2714</span> c sits inside this dot\u2019s green tidy tile.`:`landed on ${fmtv(b.pt)}. <span class="no">Not the hidden point \u2718</span> The noise pushed c out of the hidden point\u2019s tile.`):'\u2026'}</li></ol>`;
      if(ph>=5)s+=`<p>Last, undo the scrambling. The owner knows the recipe that turned tidy arrows into messy ones. That turns the dot back into <b>(m1, m2) = (${m[0]}, ${m[1]})</b>. ${m[0]===LS.m[0]&&m[1]===LS.m[1]?'The message is back \u2714':'It does not match your message \u2718'}</p>`;
      return s;},
    tryIt:'press \u2460 and watch the four moves. Then press \u2461, make a new nudge and repeat.',
    ctl(el){const r=div('');el.append(r);
      const run=()=>{clearTimeout(LS.res.tm);const b=babai(LS.G,LS.c()),n=Math.abs(b.z[0])+Math.abs(b.z[1]);
        const tick=()=>{const R=LS.res;if(R.ph<3){R.ph++;R.wk=0;LS.lesson.refresh();LAT.plot.redraw();R.tm=setTimeout(tick,R.ph===3?400:1100);return;}
          if(R.ph===3&&R.wk<n){R.wk++;LAT.plot.redraw();R.tm=setTimeout(tick,380);return;}
          if(R.ph===3){R.ph=4;LS.lesson.refresh();LAT.plot.redraw();}};
        LS.res={ph:0,wk:0};tick();};
      mkBtn(r,'\u2460 Snap with tidy arrows',run,'pri');
      mkBtn(r,'Step \u25B8',()=>{clearTimeout(LS.res.tm);const R=LS.res;R.ph=Math.min(4,(R.ph||0)+1);if(R.ph>=3)R.wk=99;LS.lesson.refresh();LAT.plot.redraw();});
      mkBtn(r,'\u2461 Undo the scrambling',()=>{clearTimeout(LS.res.tm);LS.res.ph=5;LS.res.wk=99;LS.lesson.refresh();LAT.plot.redraw();},'pri');
      mkBtn(r,'🎲 New nudge',()=>{clearTimeout(LS.res.tm);LS.newError();LS.lesson.refresh();LAT.plot.redraw();});},
    enter(){clearTimeout(LS.res.tm);LS.res={};lsGo(false,{},()=>fitPts([[0,0],LS.v(),LS.c(),...LS.G],230));},
    leave(){clearTimeout(LS.res.tm);},
    draw(p,ctx){
      const G=LS.G,v=LS.v(),c=LS.c(),R=LS.res,ph=R.ph||0,b=babai(G,c),ok=V.norm(V.sub(b.pt,v))<1e-6;
      drawLatticeBase(p,ctx,{B:G,grid:ph>=1,par:false,arrows:false});
      if(ph>=4)drawCell(p,ctx,G,b.pt,ok?'rgba(74,222,128,.16)':'rgba(248,113,113,.14)',ok?'#4ade80':'#f87171');
      for(let i=0;i<2;i++){arrow(ctx,p.X(0),p.Y(0),p.X(G[i][0]),p.Y(G[i][1]),C_TIDY[i],3,11);pill(ctx,'t'+(i?'\u2082':'\u2081'),p.X(G[i][0])+(i?-16:18),p.Y(G[i][1])+(i?-14:16),C_TIDY[i],13);}
      if(ph>=1&&ph<4){const a=V.mul(b.x[0],G[0]);ctx.setLineDash([7,5]);arrow(ctx,p.X(0),p.Y(0),p.X(a[0]),p.Y(a[1]),'#fbbf24',2.4,9);arrow(ctx,p.X(a[0]),p.Y(a[1]),p.X(c[0]),p.Y(c[1]),'#fbbf24',2.4,9);ctx.setLineDash([]);
        pill(ctx,`${b.x[0].toFixed(2)}\u00B7t\u2081`,p.X(a[0]/2),p.Y(a[1]/2)+18,'#fbbf24',12);pill(ctx,`${b.x[1].toFixed(2)}\u00B7t\u2082`,p.X((a[0]+c[0])/2)+44,p.Y((a[1]+c[1])/2),'#fbbf24',12);}
      if(ph>=2){const s=`round: ${b.x[0].toFixed(2)} \u2192 ${b.z[0]}   ${b.x[1].toFixed(2)} \u2192 ${b.z[1]}`;ctx.font='700 15px ui-monospace,monospace';const tw=ctx.measureText(s).width;
        ctx.fillStyle='rgba(251,191,36,.16)';ctx.strokeStyle='#fbbf24';ctx.lineWidth=1.5;ctx.beginPath();ctx.roundRect?ctx.roundRect(p.w/2-tw/2-12,12,tw+24,30,8):ctx.rect(p.w/2-tw/2-12,12,tw+24,30);ctx.fill();ctx.stroke();text(ctx,s,p.w/2,27,'#fbbf24',15,'center','700 15px ui-monospace,monospace');}
      if(ph>=3){const n0=Math.abs(b.z[0]),n1=Math.abs(b.z[1]),sg=[Math.sign(b.z[0]),Math.sign(b.z[1])];let cur=[0,0],k=0;const wk=R.wk||0;
        for(let i=0;i<n0&&k<wk;i++,k++){const nx=V.add(cur,V.mul(sg[0],G[0]));arrow(ctx,p.X(cur[0]),p.Y(cur[1]),p.X(nx[0]),p.Y(nx[1]),'#4ade80',4,11);cur=nx;}
        for(let i=0;i<n1&&k<wk;i++,k++){const nx=V.add(cur,V.mul(sg[1],G[1]));arrow(ctx,p.X(cur[0]),p.Y(cur[1]),p.X(nx[0]),p.Y(nx[1]),'#86efac',4,11);cur=nx;}
        dot(ctx,p.X(cur[0]),p.Y(cur[1]),6,'#4ade80');}
      dot(ctx,p.X(v[0]),p.Y(v[1]),8,null,'#fff');pill(ctx,'hidden point',p.X(v[0])-60,p.Y(v[1])+30,'#fff',12);
      if(ph>=4){dot(ctx,p.X(b.pt[0]),p.Y(b.pt[1]),10,ok?'#4ade80':'#f87171');pill(ctx,ok?(ph>=5?'message recovered \u2714':'matches the hidden point \u2714'):'wrong dot \u2718',p.X(b.pt[0])+20,p.Y(b.pt[1])-34,ok?'#4ade80':'#f87171',13);}
      cross(ctx,p.X(c[0]),p.Y(c[1]),8,'#f87171',3.5);pill(ctx,'c',p.X(c[0])+14,p.Y(c[1])-16,'#f87171',13);
      setLegend(ph>=4?[['#4ade80','tidy tile around the snapped dot']]:ph>=1?[['#fbbf24','c measured in tidy steps']]:null);
    }});
  /* 14 */ S.push({title:'The attacker is stuck',
    hb:()=>({B:LS.PUB(),n:['a','b']}),
    text:()=>{const Bp=LS.PUB(),c=LS.c(),v=LS.v(),b=babai(Bp,c),ok=V.norm(V.sub(b.pt,v))<1e-6,mode=LS.atk||'babai';
      let s=`<p>An attacker sees only c and the <b style="color:var(--bad)">messy arrows</b> a and b. Pick an attack:</p>`;
      if(mode==='babai'){s+=`<p><b>Attack 1: round with the messy arrows.</b> Same moves as the owner, but with a and b.</p>`;
        if(LS.res.att)s+=eqs(`c = ${b.x[0].toFixed(2)}\u00B7a + ${b.x[1].toFixed(2)}\u00B7b<br>round \u2192 ${zLabel(b.z,['a','b'])}<br>guess is ${V.norm(V.sub(b.pt,c)).toFixed(2)} from c; hidden point is ${V.norm(V.sub(v,c)).toFixed(2)} from c`)+
          `<p>${ok?'Lucky: right dot this time.':'<b>Wrong dot.</b>'} The red <b>messy tile</b> around the guess is long and skinny. The arrows point almost the same way, so a tiny rounding error, multiplied by a long arrow, is a big jump. c fits in this far dot\u2019s tile, not in the hidden point\u2019s.</p>`;
        else s+='<p>Press \u201CSnap with messy arrows\u201D.</p>';
        if(LS.res.stat)s+=eqs(`${LS.res.stat.n} random nudges:<br><span class="g">owner</span> right ${LS.res.stat.t}<br><span class="w">attacker</span> right ${LS.res.stat.m}`);}
      else if(mode==='brute'){const F=LS.res.bf;s+=`<p><b>Attack 2: try every dot nearby.</b> Draw a circle around c and measure the distance to every dot inside. Keep the closest.</p>`;
        if(F)s+=eqs(`checked ${Math.min(F.k,F.list.length)} of ${F.list.length} candidates<br>best so far: ${F.best?`${zLabel(F.best.z,['a','b'])}, distance ${F.best.d.toFixed(2)}`:'\u2014'}${F.k>=F.list.length?(F.bestIsV?'<br><span class="g">found the hidden point \u2714</span>':''):''}`);
        s+=`<p>In 2D that is a handful of dots, so this attack wins. But the count multiplies with every dimension. If each direction needs about 5 tries:</p>
        <table class="t"><tr><th>dimensions</th><th>candidates</th></tr><tr><td>2</td><td>25</td></tr><tr><td>10</td><td>about 10 million</td></tr><tr><td>100</td><td>about 10${sup(70)}</td></tr><tr><td>500</td><td>about 10${sup(349)}</td></tr></table>`;}
      else s+=`<p><b>Attack 3: tidy the arrows first.</b> If the attacker turns a and b into short, square-ish arrows, rounding works for them too.</p>
        <p>Honest truth: in 2D this is easy and takes a few steps (step 16 shows it). With hundreds of dimensions, the best known tidying methods leave the arrows too messy, and no known method, classical or quantum, does much better.</p>`;
      return s+`<p class="dim">This is the <b>closest point problem</b> (CVP); rounding in arrow-steps is <b>Babai\u2019s method</b>.</p>`;},
    tryIt:'try all three attacks. In “Try nearby dots”, watch the counter.',
    ctl(el){let sync=()=>{};mkSeg(el,[['babai','1 · Round'],['brute','2 · Try nearby dots'],['reduce','3 · Tidy arrows']],LS.atk||'babai',v=>{LS.atk=v;clearInterval(LS.res.bf&&LS.res.bf.tm);LS.res={};sync();LS.lesson.refresh();atkView();LAT.plot.redraw();});
      const r=div('');el.append(r);
      mkBtn(r,'Snap with messy arrows',()=>{if(LS.atk!=='babai'){LS.atk='babai';}LS.res.att=true;LS.lesson.refresh();LAT.plot.redraw();},'pri');
      mkBtn(r,'\u25B6 Search nearby dots',()=>{startBrute();},'pri');
      mkBtn(r,'Open step 16: tidy the arrows \u2192',()=>LS.lesson.go(15));
      const r2=div('');el.append(r2);mkBtn(r2,'Try 20 nudges',()=>{const rng=mulberry32(5+Math.floor(Math.random()*1e6)),st=noiseStats(20,LS.r,rng);LS.res.stat={n:20,t:Math.round(st.tidy*20)+' of 20',m:Math.round(st.messy*20)+' of 20'};LS.lesson.refresh();});
      mkBtn(r2,'🎲 New nudge',()=>{clearInterval(LS.res.bf&&LS.res.bf.tm);LS.newError();LS.res={};LS.lesson.refresh();atkView();LAT.plot.redraw();});
      sync=()=>{const m=LS.atk||'babai';[...r.children].forEach((b,i)=>b.style.display=(i===0&&m==='babai')||(i===1&&m==='brute')||(i===2&&m==='reduce')?'':'none');r2.children[0].style.display=m==='babai'?'':'none';};
      sync();},
    enter(){LS.res={};LS.atk=LS.atk||'babai';
      // open on a nudge where the attacker's rounding misses (it usually does); "New nudge" can still show lucky cases
      for(let k=0;k<40&&LS.r>0.2;k++){const b=babai(LS.PUB(),LS.c()),nn=nearestLattice(LS.G,LS.c());if(V.norm(V.sub(b.pt,LS.v()))>1e-6&&V.norm(V.sub(nn.pt,LS.v()))<1e-6)break;LS.newError();}
      lsGo(false,{},atkViewObj);},
    leave(){clearInterval(LS.res.bf&&LS.res.bf.tm);},
    draw(p,ctx){
      const Bp=LS.PUB(),v=LS.v(),c=LS.c(),mode=LS.atk||'babai';drawLatticeBase(p,ctx,{B:LS.G,grid:false,par:false,arrows:false});
      if(mode==='babai'){
        drawCell(p,ctx,LS.G,v,'rgba(74,222,128,.06)','rgba(74,222,128,.55)',[5,5]);
        if(LS.res.att){const b=babai(Bp,c),ok=V.norm(V.sub(b.pt,v))<1e-6,col=ok?'#4ade80':'#f87171';drawCell(p,ctx,Bp,b.pt,ok?'rgba(74,222,128,.13)':'rgba(248,113,113,.13)',col);
          distLine(p,ctx,c,b.pt,col);distLine(p,ctx,c,v,'#e7ecf6');
          dot(ctx,p.X(b.pt[0]),p.Y(b.pt[1]),9,col);pill(ctx,`guess: ${zLabel(b.z,['a','b'])}${ok?'':' (WRONG)'}`,p.X(b.pt[0])+4,p.Y(b.pt[1])+26,col,13);}
        setLegend(LS.res.att?[['#f87171','messy tile around the attacker\u2019s guess'],['#4ade80','tidy tile around the hidden point']]:[['#4ade80','tidy tile around the hidden point']]);}
      else if(mode==='brute'){const F=LS.res.bf,Rr=bruteRadius();ring(p,ctx,c,Rr*p.scale,'rgba(251,191,36,.7)',[6,5]);
        if(F){F.list.forEach((q,k)=>{if(k>=F.k)return;const isB=F.best&&q===F.best,X=p.X(q.pt[0]),Y=p.Y(q.pt[1]);
            if(isB)return;ctx.fillStyle='rgba(154,167,194,.9)';ctx.beginPath();ctx.arc(X,Y,6,0,6.2832);ctx.fill();text(ctx,'#'+(k+1),X+9,Y-9,'#9aa7c2',10.5,'left');if(k===F.k-1)text(ctx,'d='+q.d.toFixed(2),X+9,Y+8,'#e7ecf6',11,'left');});
          if(F.best){distLine(p,ctx,c,F.best.pt,'#4ade80');dot(ctx,p.X(F.best.pt[0]),p.Y(F.best.pt[1]),9,'#4ade80');pill(ctx,`best #${F.best.k+1}: ${zLabel(F.best.z,['a','b'])}`,p.X(F.best.pt[0]),p.Y(F.best.pt[1])+26,'#4ade80',12);}
          pill(ctx,`${Math.min(F.k,F.list.length)} / ${F.list.length} candidates checked`,p.w/2,26,'#fbbf24',14);}
        setLegend([['#fbbf24','search circle around c'],['#9aa7c2','checked dots (#order)']]);}
      else{drawLatticeBase(p,ctx,{B:Bp,grid:false,dots:false,cols:C_PUB,names:['a (messy)','b (messy)'],parFill:'rgba(248,113,113,.10)',parStroke:'rgba(248,113,113,.8)'});drawGhost(p,ctx,LS.G,['tidy 1','tidy 2']);
        pill(ctx,'2D: tidying is easy · 500D: nobody knows how to tidy well enough',p.w/2,26,'#e7ecf6',13);setLegend(null);}
      dot(ctx,p.X(v[0]),p.Y(v[1]),6,null,'#fff');if(mode!=='reduce')pill(ctx,'hidden point',p.X(v[0])-4,p.Y(v[1])-22,'#fff',12);
      cross(ctx,p.X(c[0]),p.Y(c[1]),8,'#f87171',3.5);
    }});
  /* 15 */ S.push({title:'What if the noise is too big?',
    quiz:{q:'The noise is bigger than the tidy tile can take. What happens to the honest owner?',opts:['Nothing, decryption still works','Sometimes the point crosses into a neighbouring tile and a wrong dot is read','The attacker is locked out'],ans:1,good:'Right. That is why real schemes choose the noise size very carefully.',hint:'Watch the red dots in the picture when you push the noise up.'},
    text:()=>{const sr=safeRadius(LS.G),st=LS.noiseSt||noiseStats(300,LS.r,mulberry32(11));return `<p>The noise must be <b>small</b>. The tidy tile is the owner's safety box. If the nudge pushes c out of the box, the owner snaps to a wrong dot and reads garbage.</p>
    ${eqs(`noise size ${LS.r.toFixed(2)}<br>safe size ${sr.toFixed(2)}`)}
    <p>Each dot below is one random nudge. <span class="ok">Green</span>: the owner is right. <span class="no">Red</span>: wrong.</p>
    <p><b>Too little noise</b>: easy to break. <b>Too much</b>: even the owner fails. Real schemes pick the amount very carefully.</p>`;},
    tryIt:'drag the noise size up past the dashed circle. Watch red dots appear.',
    ctl(el){mkSlider(el,{label:'noise size',min:0,max:4,step:0.05,value:LS.r,fmt:v=>(+v).toFixed(2),oninput:v=>{LS.r=v;LS.e=[LS.eu[0]*v,LS.eu[1]*v];LS.noiseSt=noiseStats(300,v,mulberry32(11));LS.lesson.refresh();LS._b15&&LS._b15([['owner right (tidy arrows)',LS.noiseSt.tidy,'var(--good)'],['attacker right (messy arrows)',LS.noiseSt.messy,'var(--bad)']]);LAT.plot.redraw();}});
      LS._b15=mkBars(el);LS.noiseSt=noiseStats(300,LS.r,mulberry32(11));LS._b15([['owner right (tidy arrows)',LS.noiseSt.tidy,'var(--good)'],['attacker right (messy arrows)',LS.noiseSt.messy,'var(--bad)']]);},
    enter(){lsGo(false,{},()=>({cx:LS.v()[0],cy:LS.v()[1],s:48}));},
    draw(p,ctx){
      const Bp=LS.PUB(),v=LS.v();drawLatticeBase(p,ctx,{B:LS.G,grid:false,par:false,arrows:false});
      drawCell(p,ctx,LS.G,v,'rgba(74,222,128,.10)','rgba(74,222,128,.9)');
      const rng=mulberry32(21);for(let k=0;k<300;k++){const e=randInDisc(rng,LS.r),c=[v[0]+e[0],v[1]+e[1]],ok=V.norm(V.sub(babai(LS.G,c).pt,v))<1e-6;
        ctx.fillStyle=ok?'rgba(74,222,128,.75)':'rgba(248,113,113,.85)';ctx.beginPath();ctx.arc(p.X(c[0]),p.Y(c[1]),2.6,0,6.2832);ctx.fill();}
      ring(p,ctx,v,safeRadius(LS.G)*p.scale,'rgba(255,255,255,.7)',[5,5]);dot(ctx,p.X(v[0]),p.Y(v[1]),7,'#fff');
      pill(ctx,'dashed circle = safe size',p.X(v[0]),p.Y(v[1])-safeRadius(LS.G)*p.scale-14,'#fff',12);setLegend([['#4ade80','tidy tile']]);
    }});
  /* 16 */ S.push({title:'Can the attacker tidy the arrows?',
    text:()=>`<p>Idea: the attacker <b>tidies the messy arrows</b>, then snaps like the owner.</p>
    <p>A computer can do this by repeatedly swapping a long arrow for a shorter one that makes the same dots. Press <b>Run</b> and watch.</p>`,
    tryIt:'press “Run”. The orange arrows shrink until they match the tidy shape.',
    ctl(el){const r=div('');el.append(r);
      mkBtn(r,'▶ Run',()=>{prep();LS.red.play();},'pri');mkBtn(r,'Step ▸',()=>{prep();LS.red.playing=false;LS.red.next();});mkBtn(r,'↺ Reset',()=>{resetRed();});
      LS._log16=mkLog(el);LS._st16=div('res');el.append(LS._st16);
      function prep(){if(!LS.red.res&&!LS.red.cur){LS.Ured=LS.U.map(r=>r.slice());LS.Bred=LS.PUB();}}
      function resetRed(){LS.red.reset();LS.Ured=LS.U.map(r=>r.slice());LS.Bred=LS.PUB();LS._log16('',null,true);LS._st16.innerHTML='';LS.lesson.refresh();LAT.plot.redraw();}
      LS.resetRed=resetRed;},
    after:()=>{if(!LS.red||!LS.red.res||LS.red.i<LS.red.res.steps.length||LS.red.busy())return '';const f=mcSnap(LS.Bred,500);return `<div class="card bad"><b class="t">Result</b>With the tidied arrows the attacker snaps to the right dot <b>${(f*100).toFixed(0)}%</b> of the time. The secret is gone. <b>In 2D this toy has no security.</b> (Real attacks do the same thing in more dimensions, and that is much harder.)</div>`;},
    enter(){
      if(!LS.red)LS.red=new Reducer({getB:()=>LS.Bred,getU:()=>LS.Ured,apply:U=>{LS.Ured=U;LS.Bred=applyU(U,LS.G);LAT.plot.redraw();},log:(m,c,cl)=>LS._log16&&LS._log16(m,c,cl),redraw:()=>LAT.plot.redraw(),state:()=>LS.lesson.refresh(),onDone:()=>LS.lesson.refresh(),dur:650});
      LS.red.reset();LS.Ured=LS.U.map(r=>r.slice());LS.Bred=LS.PUB();LS._log16&&LS._log16('',null,true);
      lsGo(false,{},()=>fitView([LS.PUB(),LS.G],170));},
    leave(){LS.red&&LS.red.stop();},
    draw(p,ctx){
      const B=LS.red&&LS.red.cur?LS.red.cur:LS.Bred;drawLatticeBase(p,ctx,{B,grid:false,parFill:'rgba(251,146,60,.14)',parStroke:'rgba(251,146,60,.85)',cols:C_PUB,names:['arrow 1','arrow 2']});
      drawGhost(p,ctx,LS.G,['tidy 1','tidy 2']);
    }});
  /* 16b */ S.push({title:'Names for what you just saw',
    text:`<p>You already know the ideas. Here are their official names:</p>
    <ul class="gl"><li><b>Basis</b>: a pair of arrows that builds the grid.</li>
    <li><b>Reducing a basis</b>: tidying the arrows. A famous method is called <b>LLL</b>.</li>
    <li><b>Closest point problem</b>, or <b>CVP</b> (closest vector problem): given a point, find the nearest dot. This is the attacker\u2019s job.</li>
    <li><b>Babai\u2019s rounding</b>: measure the point in arrow-steps, round each count, walk there. With tidy arrows it finds the nearest dot; with messy ones it misses.</li>
    <li><b>Enumeration</b>: trying every dot in a circle. Fine in 2D, hopeless in hundreds of dimensions.</li></ul>
    <p>This toy design is called <b>GGH</b>. In real life it was <b>broken</b>, because tidying works too well.</p>`,
    enter(){lsGo(false,{},()=>fitView([LS.PUB(),LS.G],170));},
    draw(p,ctx){drawLatticeBase(p,ctx,{B:LS.PUB(),grid:false,parFill:'rgba(248,113,113,.12)',parStroke:'rgba(248,113,113,.85)',cols:C_PUB,names:['basis (messy)','basis (messy)']});drawGhost(p,ctx,LS.G,['basis (tidy)','basis (tidy)']);
      pill(ctx,'same dots, two bases',p.w/2,28,'#e7ecf6',14);}});
  /* 17 */ S.push({title:'Real systems use clocks',
    text:()=>{const L=LS.lwe;if(!L.key)lweNewKey();const k=L.key,pairs=k.A.slice(0,3).map((a,i)=>`${a[0]}\u00B7s + noise \u2192 ${k.b[i]}`).join('<br>');
      return `<p>Real systems (like ML-KEM) use a cousin of this idea. ML-KEM is a <b>KEM</b>: the post-quantum replacement for the Diffie\u2013Hellman handshake. It uses <b>clock arithmetic</b> with noise. The puzzle is named <b>LWE</b>.</p>
      <p>A secret number s lives on a clock of ${L.q} marks. The public list holds numbers that are <i>almost</i> a\u00B7s:</p>
      ${eqs(pairs+'<br>\u2026')}
      <p>To hide a bit: <b>0</b> sits near the top of the clock, <b>1</b> half way round. The owner subtracts and sees where the hand lands.</p>
      ${eqs(`hidden bit: <span class="w">${L.bit}</span><br>noise added up: ${L.noise>0?'+':''}${L.noise}<br>hand lands on ${L.d} \u2192 reads <span class="g">${L.out}</span> ${L.out===L.bit?'\u2713':'\u2717'}`)}`;},
    tryIt:'switch the bit, press “New secret”, and make the noise bigger. When the hand crosses a zone edge, the owner reads the wrong bit.',
    ctl(el){mkSeg(el,[[0,'Hide a 0'],[1,'Hide a 1']],LS.lwe.bit,v=>{LS.lwe.bit=+v;lweRun();LS.lesson.refresh();LS.redraw();});
      mkSlider(el,{label:'noise size',min:0,max:12,value:LS.lwe.B,oninput:v=>{LS.lwe.B=v;lweNewKey();LS.lesson.refresh();LS.redraw();}});
      const r=div('');el.append(r);mkBtn(r,'🎲 New secret',()=>{lweNewKey();LS.lesson.refresh();LS.redraw();},'pri');mkBtn(r,'Encrypt again',()=>{lweRun();LS.lesson.refresh();LS.redraw();});},
    more:()=>`Without noise, s would be easy to solve for. With noise it is not. Here the secret s, the numbers a and the noise are all whole numbers mod ${LS.lwe.q}. To encrypt, the sender adds up a random half of the public pairs and adds ⌊${LS.lwe.q}/2⌋ = ${Math.floor(LS.lwe.q/2)} if the bit is 1. The owner computes (v − u·s) mod ${LS.lwe.q}. Real ML-KEM uses q = 3329 and hundreds of numbers at once.`,
    enter(){if(!LS.lwe.ct)lweNewKey();lsGo(true,{});},
    draw(){},
    drawClock(p,ctx){drawLweClock(p,ctx);}});
  /* 18 */ S.push({title:'The clock is a lattice too',
    text:()=>{const Q=LS.qa,sg=gaussReduce([1,Q.w],[0,LS.lwe.q]);return `<p>Here is the link back to dots. All pairs <b>(x, y)</b> with y = ${Q.w}·x on the clock of ${LS.lwe.q} form a lattice.</p>
    <p>A neat public pair of arrows is <b style="color:var(--bad)">(1, ${Q.w})</b> and <b style="color:var(--bad)">(0, ${LS.lwe.q})</b>. They are long and messy.</p>
    <p>The <b style="color:var(--good)">short arrows</b> (green) are hidden inside.</p>
    <p>The red cross is a noisy point. The puzzle is the same as before: <b>find the closest dot</b>.</p>
    <p>${Q.show?'The white ring is the closest dot.':'Press “Show the answer”.'} In two dimensions, tidying makes this easy. In hundreds of dimensions it does not.</p>`;},
    tryIt:'press “New noisy point”. Then show the answer and the short green arrows.',
    ctl(el){const r=div('');el.append(r);mkBtn(r,'🎲 New noisy point',()=>{const rr=LS.rng;LS.qa.x=Math.floor(rr()*50)+20;LS.qa.e=[rr()*2-1,(rr()*2-1)*3];LS.qa.show=false;LS.lesson.refresh();LAT.plot.redraw();},'pri');
      mkChk(el,'Show the answer',!!LS.qa.show,v=>{LS.qa.show=v;LS.lesson.refresh();LAT.plot.redraw();});
      mkChk(el,'Show the short (tidy) arrows',!!LS.qa.tidy,v=>{LS.qa.tidy=v;LAT.plot.redraw();});},
    enter(){const Q=LS.qa;if(Q.x==null){Q.x=33;Q.e=[0.4,-2.1];}lsGo(false,{},{cx:48,cy:48,s:Math.max(4,Math.min(6.4,((LAT.plot.hh||600)-90)/100))});},
    draw(p,ctx){
      const Q=LS.qa,q=LS.lwe.q,B=[[1,Q.w],[0,q]],t=[Q.x+Q.e[0],mod(Q.w*Q.x,q)+Q.e[1]];
      drawLatticeBase(p,ctx,{B,grid:false,par:false,arrows:false,dotColor:'#dbe6ff'});
      const r=gaussReduce(B[0],B[1]);
      for(let i=0;i<2;i++){const v=B[i];arrow(ctx,p.X(0),p.Y(0),p.X(v[0]),p.Y(v[1]),'#f87171',2.6,10);}
      if(Q.tidy)for(const v of [r.b1,r.b2])arrow(ctx,p.X(0),p.Y(0),p.X(v[0]),p.Y(v[1]),'#4ade80',3.4,10);
      const nn=nearestLattice(B,t);
      if(Q.show){ring(p,ctx,nn.pt,12,'#fff');pill(ctx,'closest dot',p.X(nn.pt[0])+6,p.Y(nn.pt[1])+30,'#fff',12);}
      cross(ctx,p.X(t[0]),p.Y(t[1]),8,'#f87171',3.5);pill(ctx,'noisy point',p.X(t[0])-8,p.Y(t[1])-26,'#f87171',12);
      setLegend([['#f87171','public arrows'],...(Q.tidy?[['#4ade80','short arrows (hidden)']]:[])]);
    }});
  /* 19 */ S.push({title:'Why 2D is easy and 500 is hard',
    why:'Real systems work in hundreds of dimensions. That is where the nearest-dot job becomes impractical. No quantum shortcut is known for it, unlike factoring.',
    text:()=>{const n=LS.nd||2,log=n*Math.log10(3);return `<p>In 2D the tidy-up and the snap take a blink. Why do real systems use hundreds of directions?</p>
    <p>With <b>n</b> arrows, a point has about <b>3ⁿ</b> nearby dots to compare. The picture shows the 9 candidates for n = 2.</p>
    ${eqs(`n = ${n} arrows<br>3ⁿ ≈ ${sci(log)} nearby dots`)}
    <p>${n>=100?'No computer can check that many. Clever attacks do far better than this simple count, so real schemes use sizes picked by experts.':'Slide n up and watch the count explode.'}</p>`;},
    tryIt:'drag n from 2 up to 500.',
    ctl(el){mkSlider(el,{label:'n (number of arrows)',min:2,max:500,value:LS.nd||2,oninput:v=>{LS.nd=v;LS.lesson.refresh();}});},
    more:()=>`Counting 3ⁿ is the crude “look at every neighbour” method. Better algorithms exist (such as lattice sieving and BKZ) but they still take time that grows exponentially with n. ML-KEM-768 works with 768 numbers, and ML-KEM is a US standard (FIPS 203). These toy numbers are not a security estimate.`,
    enter(){lsGo(false,{},()=>({cx:LS.t[0],cy:LS.t[1],s:52}));},
    draw(p,ctx){
      drawLatticeBase(p,ctx,{B:LS.G,grid:false,par:false,arrows:false});const b=babai(LS.G,LS.t);
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const q=combo(LS.G,[b.z[0]+i,b.z[1]+j]);dot(ctx,p.X(q[0]),p.Y(q[1]),8,null,'#fbbf24');}
      cross(ctx,p.X(LS.t[0]),p.Y(LS.t[1]),8,'#f87171',3.5);pill(ctx,'9 candidates (3 × 3)',p.w/2,30,'#fbbf24',14);
    }});
  /* 20 */ S.push({title:'What you learned',
    text:`<p>Quantum computers (Shor's algorithm) break Diffie\u2013Hellman, RSA and elliptic curves. No quantum method is known that breaks lattice problems the same way. That is why the world is moving to lattices.</p>
    <p>Now try the Playground, or the Lab to encrypt your own message.</p>`,
    after:recapCard(['A <b>lattice</b> is a grid of dots from two arrows. The same dots have <b>tidy</b> and <b>messy</b> arrows.','<b>Public key</b> = messy arrows, <b>private key</b> = tidy arrows. Encrypting = a dot plus <b>noise</b>. Tidy arrows snap back to the dot; messy ones usually do not.','This 2D toy can be broken by tidying. Real systems (ML-KEM, using LWE) use hundreds of dimensions.'])+doorCard('lat'),
    ctl(el){const r=div('');el.append(r);mkBtn(r,'Open the Playground',()=>setLatMode('play'));mkBtn(r,'Go to the Lab: encrypt a message →',()=>setLatMode('lab'),'pri');},
    enter(){lsGo(false,{},()=>fitView([LS.PUB(),LS.G],170));},
    draw(p,ctx){drawLatticeBase(p,ctx,{B:LS.PUB(),grid:false,parFill:'rgba(248,113,113,.12)',parStroke:'rgba(248,113,113,.85)',cols:C_PUB,names:['public (messy) 1','public (messy) 2']});drawGhost(p,ctx,LS.G,['private (tidy) 1','private (tidy) 2']);}});
  return S;
}
export function drawLweClock(p,ctx){
  const L=LS.lwe,q=L.q,cx=p.w/2,cy=p.hh/2+16,R=Math.min(p.w,p.hh)*0.36,ang=v=>v/q*Math.PI*2-Math.PI/2;
  const P=(v,r)=>[cx+Math.cos(ang(v))*r,cy+Math.sin(ang(v))*r];
  // zones: bit 0 near 0 (green), bit 1 near q/2 (violet)
  const zone=(c0,c1,col)=>{ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,R,ang(c0),ang(c1));ctx.closePath();ctx.fill();};
  zone(-q/4,q/4,'rgba(74,222,128,.13)');zone(q/4,3*q/4,'rgba(167,139,250,.13)');
  ctx.strokeStyle='#33415f';ctx.lineWidth=2;ctx.beginPath();ctx.arc(cx,cy,R,0,6.2832);ctx.stroke();
  for(let v=0;v<q;v+=1){const a=P(v,R-(v%8===0?10:5)),b=P(v,R);ctx.strokeStyle='#5d6b8c';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();}
  for(const v of [0,Math.round(q/4),Math.round(q/2),Math.round(3*q/4)]){const l=P(v,R+20);text(ctx,String(v),l[0],l[1],'#9aa7c2',13,'center');}
  const t0=P(-q/8-q/8+0.001,R*0.6);text(ctx,'reads 0',cx+R*0.52,cy-R*0.52,'#4ade80',15,'center','700 15px system-ui');text(ctx,'reads 1',cx-R*0.0,cy+R*0.62,'#a78bfa',15,'center','700 15px system-ui');
  const ideal=L.bit*Math.floor(q/2),hp=P(L.d,R-6),ip=P(ideal,R-6);
  ctx.setLineDash([5,4]);arrow(ctx,cx,cy,ip[0],ip[1],'#9aa7c2',2,9);ctx.setLineDash([]);
  arrow(ctx,cx,cy,hp[0],hp[1],L.out===L.bit?'#4ade80':'#f87171',4,13);dot(ctx,cx,cy,5,'#fff');
  pill(ctx,`hand = ${L.d}`,hp[0]*0.8+cx*0.2,hp[1]*0.8+cy*0.2,L.out===L.bit?'#4ade80':'#f87171',13);
  text(ctx,`clock of ${q} marks`,20,26,'#e7ecf6',15,'left','600 15px system-ui');
  text(ctx,'dashed arrow: where the hand would be with no noise',20,48,'#9aa7c2',12.5,'left');
}

/* ================= Lattice Lab: encrypt / decrypt a short text ================= */
export const LB={text:'hello',items:null,dec:null,att:null,mode:'idle',idx:-1,timer:null,rng:mulberry32(4242),sl:{},ui:{},
  enter(){
    const sl=LB.sl;if(sl.th){sl.th.set(LS.theta);sl.lv.set(LS.keyLevel>=0?LS.keyLevel:5);sl.r.set(LS.r);}
    LAT.cvL.style.display='';LAT.cvC.style.display='none';LAT.hud.style.display='none';LAT.hint.style.display='';LAT.plot.hooks={};
    LB.refreshInfo();LB.focus(true);LB.legend();
  },
  stop(){clearInterval(LB.timer);LB.timer=null;LB.next=null;if(LB.ui.next)LB.ui.next.style.display='none';},
  reset(){LB.stop();LB.items=null;LB.dec=null;LB.att=null;LB.mode='idle';LB.idx=-1;LB.render();LB.focus(true);LB.legend();},
  Bp(){return LS.PUB();},
  cur(){return LB.items&&LB.idx>=0?LB.items[Math.min(LB.idx,LB.items.length-1)]:null;},
  focus(first){
    const it=LB.cur();let v;
    if(!it){v=fitView([LB.Bp(),LS.G],170);LAT.plot.view(v.cx,v.cy,v.s);return;}
    if(LB.mode==='att'){v=fitAround(it.c,LB.Bp(),150);LAT.plot.view(v.cx,v.cy,Math.min(v.s,34));}
    else LAT.plot.view(it.c[0],it.c[1],60);
  },
  legend(){setLegend(LB.mode==='dec'?[['#4ade80','tidy tile around the snapped dot'],['#f87171','ciphertext c']]:LB.mode==='att'?[['#f87171','messy tile around the attacker\u2019s dot']]:LB.items?[['#fff','secret dot (the message)'],['#f87171','ciphertext c = dot + noise']]:null);},
  draw(p,ctx){
    const it=LB.cur();
    if(!it){drawLatticeBase(p,ctx,{B:LB.Bp(),grid:false,parFill:'rgba(248,113,113,.12)',parStroke:'rgba(248,113,113,.85)',cols:C_PUB,names:['public (messy) 1','public (messy) 2']});drawGhost(p,ctx,LS.G,['private (tidy) 1','private (tidy) 2']);
      pill(ctx,'Type a message and press Encrypt',p.w/2,p.hh-26,'#e7ecf6',14);return;}
    drawLatticeBase(p,ctx,{B:LS.G,grid:false,par:false,arrows:false});
    const stage=LB.stage||0,showNoise=LB.mode!=='idle';
    ctx.fillStyle='rgba(248,113,113,.06)';ctx.beginPath();ctx.arc(p.X(it.v[0]),p.Y(it.v[1]),LS.r*p.scale,0,6.2832);ctx.fill();ring(p,ctx,it.v,LS.r*p.scale,'rgba(248,113,113,.55)',[6,5]);
    if(LB.mode==='dec'){const d=LB.dec[LB.idx];drawCell(p,ctx,LS.G,d.snap,d.ok?'rgba(74,222,128,.16)':'rgba(248,113,113,.14)',d.ok?'#4ade80':'#f87171');dot(ctx,p.X(d.snap[0]),p.Y(d.snap[1]),9,d.ok?'#4ade80':'#f87171');pill(ctx,`reads “${d.ch}”`,p.X(d.snap[0])+4,p.Y(d.snap[1])+(d.ok?58:-58),d.ok?'#4ade80':'#f87171',13);}
    if(LB.mode==='att'){const d=LB.att[LB.idx],col=d.ok?'#4ade80':'#f87171';drawCell(p,ctx,LB.Bp(),d.snap,d.ok?'rgba(74,222,128,.12)':'rgba(248,113,113,.12)',col);dot(ctx,p.X(d.snap[0]),p.Y(d.snap[1]),9,col);pill(ctx,`attacker reads “${d.ch}”`,p.X(d.snap[0])-6,p.Y(d.snap[1])+26,col,13);}
    arrow(ctx,p.X(it.v[0]),p.Y(it.v[1]),p.X(it.c[0]),p.Y(it.c[1]),'#fbbf24',2.2,8);
    dot(ctx,p.X(it.v[0]),p.Y(it.v[1]),8,'#fff');pill(ctx,`secret dot for “${it.ch}”`,p.X(it.v[0])-80,p.Y(it.v[1])-48,'#fff',12);
    cross(ctx,p.X(it.c[0]),p.Y(it.c[1]),8,'#f87171',3.5);pill(ctx,'c (ciphertext)',p.X(it.c[0])+80,p.Y(it.c[1])+48,'#f87171',13);
  },
  refreshInfo(){
    if(!LB.ui.info)return;const sr=safeRadius(LS.G),Bp=LB.Bp(),sp=basisStats(Bp);
    LB.ui.info.innerHTML=`<div class="kv"><span>tidy arrows</span><span>${fmtv(LS.G[0])}, ${fmtv(LS.G[1])}</span><span>messy arrows</span><span>${fmtv(Bp[0])}, ${fmtv(Bp[1])}</span><span>safe noise size</span><span>${sr.toFixed(2)}</span><span>your noise size</span><span class="${LS.r<=sr?'ok':'no'}">${LS.r.toFixed(2)} ${LS.r<=sr?'(inside the safe size)':'(bigger than the safe size: expect mistakes)'}</span></div>`;
  },
  render(){
    const u=LB.ui;if(!u.cap)return;
    const n=LB.items?LB.items.length:0,upto=LB.idx;
    u.encT.el.style.display=LB.mode==='enc'||(LB.items&&LB.mode==='idle')?'':'none';
    u.decT.el.style.display=LB.mode==='dec'?'':'none';u.attT.el.style.display=LB.mode==='att'?'':'none';
    u.encT.clear();u.decT.clear();u.attT.clear();
    if(LB.items){
      LB.items.forEach((it,i)=>{if(LB.mode==='enc'&&i>upto)return;if(LB.mode==='idle'&&LB.items===null)return;
        u.encT.add([`<b>${it.ch}</b>`,it.m,`(${it.mv[0]}, ${it.mv[1]})`,fmtv(it.v),fmtv(it.c)],i===upto?'hl':'');});
      if(LB.mode==='dec')LB.dec.forEach((d,i)=>{if(i>upto)return;u.decT.add([fmtv(LB.items[i].c),fmtv(d.snap),`(${d.mv[0]}, ${d.mv[1]})`,d.code,`<b class="${d.ok?'ok':'no'}">${d.ch}</b>`],i===upto?'hl':'');});
      if(LB.mode==='att')LB.att.forEach((d,i)=>{if(i>upto)return;u.attT.add([fmtv(LB.items[i].c),fmtv(d.snap),`(${d.mv[0]}, ${d.mv[1]})`,d.code,`<b class="${d.ok?'ok':'no'}">${d.ch}</b>`],i===upto?'hl':'');});
    }
    let cap='';const it=LB.cur();
    if(LB.mode==='enc'&&it)cap=`<p>Letter <b>${it.ch}</b> is the number <b>${it.m}</b>. Split it into two small numbers: ${it.m} = ${it.mv[0]}×16 + ${it.mv[1]}, so (m1, m2) = <b>(${it.mv[0]}, ${it.mv[1]})</b>.</p><p>Walk ${it.mv[0]} steps along messy arrow 1 and ${it.mv[1]} along messy arrow 2. That is the dot ${fmtv(it.v)}.</p><p>Add noise. The ciphertext is c = <b>${fmtv(it.c)}</b>.</p>`;
    else if(LB.mode==='dec'&&it){const d=LB.dec[LB.idx];cap=`<p>The owner snaps c ${fmtv(it.c)} to the nearest dot using the tidy arrows: ${fmtv(d.snap)}.</p><p>Undo the scrambling: that dot is (m1, m2) = (${d.mv[0]}, ${d.mv[1]}) in the messy arrows. Number = ${d.mv[0]}×16 + ${d.mv[1]} = ${d.code}. Letter: <b class="${d.ok?'ok':'no'}">${d.ch}</b> ${d.ok?'✓':'✗ (should be “'+it.ch+'”)'}.</p>`;}
    else if(LB.mode==='att'&&it){const d=LB.att[LB.idx];cap=`<p>The attacker has only c and the messy arrows. Snapping with them lands on ${fmtv(d.snap)}. That gives (${d.mv[0]}, ${d.mv[1]}) → number ${d.code} → <b class="${d.ok?'ok':'no'}">${d.ch}</b> ${d.ok?'(lucky)':'✗'}.</p>`;}
    else if(LB.items)cap=`<p>Encrypted ${n} letter${n>1?'s':''}. Now press <b>Decrypt (owner)</b>.</p>`;
    else cap='<p>Type up to 16 letters and press <b>Encrypt</b>. We use the key settings above.</p>';
    u.cap.innerHTML=cap;
    // results
    let res='';const done=i=>LB.idx>=n-1;
    if(LB.mode==='dec'&&LB.idx>=n-1){const out=LB.dec.map(d=>d.ch).join(''),bad=LB.dec.filter(d=>!d.ok).length;
      res=`<div class="card ${bad?'bad':'good'}"><b class="t">Owner decrypts</b><span class="big">${labEsc(out)}</span><br>${bad?`${bad} of ${n} letters are wrong. The noise (${LS.r.toFixed(2)}) is bigger than the tidy tile's safe size (${safeRadius(LS.G).toFixed(2)}), so some points crossed into the next tile. Lower the noise size and encrypt again. <b>This is why real schemes keep noise small.</b>`:`All ${n} letters correct ✓ The noise stayed inside the tidy tile.`}</div>`;}
    if(LB.mode==='att'&&LB.idx>=n-1){const out=LB.att.map(d=>d.ch).join(''),good=LB.att.filter(d=>d.ok).length;
      res=`<div class="card bad"><b class="t">Attacker (messy arrows only)</b><span class="big">${labEsc(out)}</span><br>${good} of ${n} letters right. Try making the public arrows less messy (slide to 0) and the attacker succeeds.</div>`;}
    u.res.innerHTML=res;
    u.bDec.disabled=!LB.items;u.bAtt.disabled=!LB.items;
  },
  run(mode){
    LB.stop();
    if(mode==='enc'){LB.text=LB.ui.ti.get();if(!LB.text){LB.ui.cap.innerHTML='<p class="no">Type at least one letter first.</p>';return;}
      LB.items=latLabEncrypt(LB.text,LS.G,LS.U,LS.r,LB.rng);LB.dec=null;LB.att=null;}
    else if(!LB.items)return;
    else if(mode==='dec')LB.dec=latLabDecrypt(LB.items,LS.G,LS.U);
    else LB.att=latLabAttack(LB.items,LB.Bp());
    LB.mode=mode;LB.idx=0;LB.legend();
    labAnim(LB,LB.items.length,i=>{LB.idx=i;LB.render();LB.focus();LAT.plot.redraw();},LB.fast?30:800,()=>{LB.render();},LB.ui.next);
  }
};
export const labEsc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
export function labInit(box){
  const u=LB.ui;
  box.append(h('h2',{},'Lab: encrypt a message'),div('lesson-text',`<p>Now try it for real. Type a short message. We turn each letter into a dot, add noise, and send the dot's position.</p><p>This is a <b>toy</b>: do not use it to protect anything.</p>`));
  u.ti=mkTextInput(box,'hello',()=>LB.reset());
  const sl=LB.sl;
  box.append(h('h3',{},'Key settings (shared with the lesson)'));
  sl.th=mkSlider(box,{label:'angle between tidy arrows',min:60,max:120,step:5,value:LS.theta,fmt:v=>v+'°',oninput:v=>{LS.theta=v;LS.mkG();LS._mc=null;LB.refreshInfo();LB.reset();}});
  sl.lv=mkSlider(box,{label:'how messy the public arrows are',min:0,max:6,value:5,fmt:v=>['not messy','a little','more','messy','messier','very messy','extreme'][v],oninput:v=>{LS.U=UNI_LEVELS[v].map(r=>r.slice());LS.keyLevel=v;LS._mc=null;LB.refreshInfo();LB.reset();}});
  sl.r=mkSlider(box,{label:'noise size',min:0,max:3,step:0.05,value:LS.r,fmt:v=>(+v).toFixed(2),oninput:v=>{LS.r=v;LS.e=[LS.eu[0]*v,LS.eu[1]*v];LB.refreshInfo();LB.reset();}});
  u.info=div('');box.append(u.info);
  const br=div('');box.append(br);
  u.bEnc=mkBtn(br,'① Encrypt',()=>LB.run('enc'),'pri');u.bDec=mkBtn(br,'② Decrypt (owner)',()=>LB.run('dec'),'pri');u.bAtt=mkBtn(br,'Attacker (messy arrows)',()=>LB.run('att'));
  u.next=labSlowUI(box,()=>LB);
  u.cap=div('lesson-text');box.append(u.cap);
  u.encT=mkTable(['letter','number','(m1, m2)','secret dot','ciphertext c']);u.decT=mkTable(['c','snapped dot','(m1, m2)','number','letter']);u.attT=mkTable(['c','snapped dot','(m1, m2)','number','letter']);
  box.append(u.encT.el,u.decT.el,u.attT.el);u.res=div('');box.append(u.res);
  box.append(div('card analogy',`<b class="t">How this toy works</b>Each letter's number (0–255) is split into two small numbers (m1, m2). The dot is m1 steps along public arrow 1 plus m2 steps along public arrow 2. Noise is added. The owner snaps with the tidy arrows and undoes the scrambling. Real lattice schemes (LWE) encrypt hundreds of numbers together and add more safeguards.`));
  LB.refreshInfo();LB.render();
}

/* ================= Lattice "By hand": worksheet + drawing ================= */
export const LH={sheet:null,
  fit(){
    const P=LH.sheet.P,pts=[[0,0],P.v,P.t,P.s,P.sb,P.G[0],P.G[1],P.Bp[0],P.Bp[1]];
    const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]);
    LAT.plot.fit(Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys),70);
  },
  enter(){
    LAT.cvL.style.display='';LAT.cvC.style.display='none';LAT.hud.style.display='none';LAT.legend.style.display='none';LAT.hint.style.display='';LAT.plot.hooks={};
    LH.sheet.enter();LH.fit();
  },
  draw(p,ctx){
    const sh=LH.sheet,P=sh.P,cur=sh.lesson.i,kn=k=>sh.isDone(k);
    drawLatticeBase(p,ctx,{B:P.G,grid:false,par:false,arrows:false});
    const tidyOn=true,messyOn=kn(0)||cur>=1;
    if(cur>=3&&cur!==5&&cur!==6||kn(3)){}                      // (tile drawn below once snapped)
    arrow(ctx,p.X(0),p.Y(0),p.X(P.G[0][0]),p.Y(P.G[0][1]),C_GOOD,3,11);pill(ctx,'tidy b\u2081',p.X(P.G[0][0])+22,p.Y(P.G[0][1])+14,C_GOOD,12);
    arrow(ctx,p.X(0),p.Y(0),p.X(P.G[1][0]),p.Y(P.G[1][1]),C_GOOD,3,11);pill(ctx,'tidy b\u2082',p.X(P.G[1][0])-22,p.Y(P.G[1][1])-14,C_GOOD,12);
    if(messyOn){
      arrow(ctx,p.X(0),p.Y(0),p.X(P.Bp[0][0]),p.Y(P.Bp[0][1]),C_WARN,2.5,10);pill(ctx,"messy b\u2081'",p.X(P.Bp[0][0])+24,p.Y(P.Bp[0][1])-10,C_WARN,12);
      arrow(ctx,p.X(0),p.Y(0),p.X(P.Bp[1][0]),p.Y(P.Bp[1][1]),'#ff7ac6',2.5,10);pill(ctx,"messy b\u2082'",p.X(P.Bp[1][0])+24,p.Y(P.Bp[1][1])+10,'#ff7ac6',12);
    }
    const showV=kn(1)||cur>=2,showT=kn(2)||cur>=3;
    if(cur>=4&&(kn(4)||cur>4))drawCell(p,ctx,P.G,P.s,'rgba(74,222,128,.14)','#4ade80');
    if(cur>=5&&(kn(5)||cur>5))drawCell(p,ctx,P.Bp,P.sb,'rgba(248,113,113,.12)','#f87171');
    if(showT&&showV){ctx.strokeStyle='#fbbf24';ctx.setLineDash([4,4]);ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(p.X(P.v[0]),p.Y(P.v[1]));ctx.lineTo(p.X(P.t[0]),p.Y(P.t[1]));ctx.stroke();ctx.setLineDash([]);}
    if(showV){dot(ctx,p.X(P.v[0]),p.Y(P.v[1]),8,'#fff');pill(ctx,'v (hidden dot)',p.X(P.v[0])-60,p.Y(P.v[1])-20,'#fff',12);}
    if(showT){cross(ctx,p.X(P.t[0]),p.Y(P.t[1]),7,'#f87171',3);pill(ctx,'t (v + noise)',p.X(P.t[0])+58,p.Y(P.t[1])+18,'#f87171',12);}
    if(cur>=4&&(kn(4)||cur>4)){dot(ctx,p.X(P.s[0]),p.Y(P.s[1]),11,null,'#4ade80');pill(ctx,'owner snaps here',p.X(P.s[0])-62,p.Y(P.s[1])+24,'#4ade80',12);}
    if(cur>=5&&(kn(5)||cur>5)){dot(ctx,p.X(P.sb[0]),p.Y(P.sb[1]),11,null,'#f87171');pill(ctx,'attacker lands here',p.X(P.sb[0])+66,p.Y(P.sb[1])+24,'#f87171',12);}
  }
};
export function handInit(box){
  LH.sheet=new HandSheet(box,{key:'lattice',big:'Rounding to the nearest dot is easy with tidy arrows and goes wrong with messy ones. Try both with your own pencil.',gen:hwLat,build:hwLatSteps,
    numsHtml:P=>`tidy b\u2081 = (${P.G[0][0]}, ${P.G[0][1]}), b\u2082 = (${P.G[1][0]}, ${P.G[1][1]}) &nbsp; scramble U = [${P.U[0][0]} ${P.U[0][1]}; ${P.U[1][0]} ${P.U[1][1]}]<br>message (m\u2081, m\u2082) = (${P.m[0]}, ${P.m[1]}) &nbsp; noise e = (${P.e[0]}, ${P.e[1]})`,
    onGo:()=>{LAT.mode==='hand'&&LAT.plot.redraw();},onChange:()=>LAT.plot.redraw()});
}

