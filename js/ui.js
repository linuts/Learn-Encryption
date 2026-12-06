import { hwAllFields, hwAnsStr, hwEuclid, hwJudge, hwNum } from './hand-data.js';
import { labClean, modinv } from './math.js';

/* ================= common UI helpers ================= */
export const $=(s,r)=> (r||document).querySelector(s);
export function h(tag,attrs,...kids){
  const e=document.createElement(tag);
  for(const k in (attrs||{})){
    if(k==='class')e.className=attrs[k];
    else if(k==='html')e.innerHTML=attrs[k];
    else if(k.startsWith('on'))e.addEventListener(k.slice(2),attrs[k]);
    else e.setAttribute(k,attrs[k]);
  }
  for(const c of kids.flat())if(c!=null)e.append(c.nodeType?c:document.createTextNode(c));
  return e;
}
export function div(cls,html){return h('div',{class:cls||'',html:html||''});}

/* One colour each for the people and the public numbers, on the dark background. */
export const ROLE={
  alice:{id:'alice',name:'Alice',color:'#5aa9ff'},
  bob:{id:'bob',name:'Bob',color:'#ff7ac6'},
  eve:{id:'eve',name:'Eve',color:'#fb923c'},
  public:{id:'public',name:'Public',color:'#4ade80'}
};
export function roleOf(label){
  const t=String(label||'').replace(/<[^>]+>/g,' ').toLowerCase();
  if(/alice/.test(t))return 'alice';
  if(/\bbob\b/.test(t))return 'bob';
  if(/eve|mallory|attacker/.test(t))return 'eve';
  if(/public|\bbase g\b|clock size|shared secret|\bmodulus\b/.test(t))return 'public';
  return '';
}
function roleList(box){
  const roles=[];
  box.querySelectorAll('.ctl[data-role]').forEach(el=>{if(el.dataset.role&&!roles.includes(el.dataset.role))roles.push(el.dataset.role);});
  return roles;
}
function rebuildRoleLegends(scope){
  const panels=scope.classList&&scope.classList.contains('panel')?[scope]:scope.querySelectorAll('.panel');
  panels.forEach(panel=>panel.querySelectorAll(':scope > div').forEach(box=>{
    const roles=roleList(box);
    const leg0=box.querySelector('.role-legend');
    const have=leg0?[...leg0.querySelectorAll('[data-role]')].map(el=>el.dataset.role):[];
    if(roles.join()===have.join())return;
    if(leg0)leg0.remove();
    if(!roles.length)return;
    const leg=h('div',{class:'role-legend'});
    roles.forEach(id=>{if(!ROLE[id])return;leg.append(h('span',{'data-role':id},h('i',{}),ROLE[id].name));});
    const head=box.querySelector('h2');
    if(head)head.insertAdjacentElement('afterend',leg);
    else box.insertBefore(leg,box.firstChild);
  }));
}
export function mountRoleLegends(root){
  const scope=root||document;
  if(mountRoleLegends._busy)return;
  mountRoleLegends._busy=true;
  try{rebuildRoleLegends(scope);}finally{mountRoleLegends._busy=false;}
  if(!mountRoleLegends._obs&&scope===document){
    let t=0;
    mountRoleLegends._obs=new MutationObserver(()=>{
      if(mountRoleLegends._busy)return;
      clearTimeout(t);t=setTimeout(()=>mountRoleLegends(document),40);
    });
    mountRoleLegends._obs.observe(document.body,{childList:true,subtree:true});
  }
}
const MAIN_ACT=/run the exchange|eve attack|encrypt|decrypt|\bsign\b|attacker|lock and unlock|search for a matching|start the hunt/i;
export function mkSlider(parent,o){
  mkSlider.n=mkSlider.n||0;
  const step=o.step||1;
  const inp=h('input',{type:'range',min:o.min,max:o.max,step});
  inp.value=o.value;
  const fmt=o.fmt||(v=>v);
  const sid='sl'+(++mkSlider.n);inp.id=sid;
  const role=o.role||roleOf(o.label);
  const lab=h('label',{html:o.label,for:sid});
  const out=h('b',{class:'val'});
  lab.append(document.createTextNode(' '),out);
  const plain=(lab.textContent||'slider').replace(/\s+/g,' ').trim();
  inp.setAttribute('aria-label',plain);
  const dec=h('button',{type:'button',class:'step',tabindex:'0','aria-label':'Decrease '+plain},'\u2212');
  const inc=h('button',{type:'button',class:'step',tabindex:'0','aria-label':'Increase '+plain},'+');
  const lo=h('span',{class:'tick'});const hi=h('span',{class:'tick'});
  const track=h('div',{class:'ctl-track'},inp,h('div',{class:'ctl-ticks'},lo,hi));
  const slide=h('div',{class:'ctl-slide'},dec,track,inc);
  const row=h('div',{class:'ctl'+(role?' role-'+role:'')},lab,slide);
  if(role){row.dataset.role=role;inp.dataset.role=role;}
  const num=()=>{const v=+inp.value;return Number.isInteger(+step)?Math.round(v):Math.round(v*1e6)/1e6;};
  const refresh=()=>{
    const v=num(),t=fmt(v);
    out.textContent='= '+t;
    inp.setAttribute('aria-valuetext',String(t));
    lo.textContent=String(fmt(+inp.min));
    hi.textContent=String(fmt(+inp.max));
    dec.disabled=v<=+inp.min+1e-9;
    inc.disabled=v>=+inp.max-1e-9;
  };
  const bump=dir=>{
    const s=+inp.step||1,min=+inp.min,max=+inp.max;
    let v=num()+dir*s;
    const k=Math.round((v-min)/s);
    v=min+k*s;
    v=Math.max(min,Math.min(max,v));
    if(Math.abs(v-num())<1e-9)return;
    inp.value=String(v);
    inp.dispatchEvent(new Event('input',{bubbles:true}));
  };
  dec.addEventListener('click',()=>bump(-1));
  inc.addEventListener('click',()=>bump(1));
  inp.addEventListener('input',()=>{refresh();o.oninput&&o.oninput(num());});
  refresh();parent.append(row);
  return {inp,row,get:()=>num(),set(v){inp.value=v;refresh();},setRange(min,max){inp.min=min;inp.max=max;if(+inp.value<min)inp.value=min;if(+inp.value>max)inp.value=max;refresh();},refresh};
}
export function mkBtn(parent,label,fn,cls){
  const b=h('button',{class:'btn '+(cls||''),onclick:fn},label);
  if(parent){
    parent.append(b);
    if(!parent.closest('.nav,.welcome,.hw-btns,.lesson-ctl,.qopts')&&(MAIN_ACT.test(String(label))||[...parent.children].some(el=>el.classList&&el.classList.contains('btn')&&MAIN_ACT.test(el.textContent))))parent.classList.add('actbar');
  }
  return b;
}
export function mkSeg(parent,opts,cur,fn){
  const wrap=h('div',{class:'seg'});const btns=[];
  const mode=opts.some(([v])=>v==='lesson')&&opts.some(([v])=>v==='play'||v==='lab');
  if(mode)wrap.classList.add('modes');
  opts.forEach(([val,label])=>{const b=h('button',{type:'button',onclick:()=>{set(val);fn(val);}},label);btns.push([val,b]);wrap.append(b);});
  function set(v){btns.forEach(([val,b])=>{b.classList.toggle('on',val===v);b.setAttribute('aria-pressed',String(val===v));});}
  set(cur);parent&&parent.append(wrap);return {el:wrap,set};
}
export function mkChk(parent,label,val,fn){
  const c=h('input',{type:'checkbox'});c.checked=val;c.addEventListener('change',()=>fn(c.checked));
  const l=h('label',{class:'chk'},c,label);parent&&parent.append(l);return c;
}
export function matHTML(M,fmt){fmt=fmt||(v=>v);return `<span class="mat"><span>${fmt(M[0][0])}</span><span>${fmt(M[0][1])}</span><span>${fmt(M[1][0])}</span><span>${fmt(M[1][1])}</span></span>`;}
export const f2=v=>(Math.abs(v)<5e-3?0:v).toFixed(2);
export const f1=v=>v.toFixed(1);
export function sci(log10v){ // pretty "10^x" from a log10 value
  if(log10v<6)return Math.round(Math.pow(10,log10v)).toLocaleString('en-US');
  const e=Math.floor(log10v),m=Math.pow(10,log10v-e);
  return m.toFixed(1)+'\u00D710'+sup(e);
}
export function sup(n){const m={'0':'\u2070','1':'\u00B9','2':'\u00B2','3':'\u00B3','4':'\u2074','5':'\u2075','6':'\u2076','7':'\u2077','8':'\u2078','9':'\u2079','-':'\u207B'};return String(n).split('').map(c=>m[c]||c).join('');}
export function humanTime(log10sec){
  const units=[['seconds',0],['minutes',Math.log10(60)],['hours',Math.log10(3600)],['days',Math.log10(86400)],['years',Math.log10(3.156e7)]];
  if(log10sec<Math.log10(60))return sci(log10sec)+' seconds';
  let best=units[0];for(const u of units)if(log10sec>=u[1])best=u;
  const v=log10sec-best[1];return sci(v)+' '+best[0];
}

/* ---- drawing helpers ---- */
export function arrow(ctx,x0,y0,x1,y1,color,lw,head){
  head=head||10;const a=Math.atan2(y1-y0,x1-x0);
  ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=lw||2.5;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1-Math.cos(a)*head*0.6,y1-Math.sin(a)*head*0.6);ctx.stroke();
  ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x1-head*Math.cos(a-0.4),y1-head*Math.sin(a-0.4));ctx.lineTo(x1-head*Math.cos(a+0.4),y1-head*Math.sin(a+0.4));ctx.closePath();ctx.fill();
}
export function dot(ctx,x,y,r,fill,stroke){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();}}
export function typeSize(ctx,size){
  size=size||13;
  const c=ctx&&ctx.canvas,w=c?(c.clientWidth||c.width/((window.devicePixelRatio||1)||1)):400;
  const k=Math.max(0.78,Math.min(1,w/520));
  return Math.max(9,size*k);
}
export function fontFace(size,font){
  const face=font||'system-ui,sans-serif';
  return face.includes('px')?face.replace(/[\d.]+px/,size+'px'):`${size}px ${face}`;
}
const POW=/([A-Za-z0-9)\]]+)\^(\([^)]+\)|\{[^}]+\}|[A-Za-z0-9]+)/;
function splitPow(s){
  const out=[];let rest=String(s);
  while(rest){
    const m=POW.exec(rest);
    if(!m){out.push({t:rest,sup:false});break;}
    if(m.index)out.push({t:rest.slice(0,m.index),sup:false});
    out.push({t:m[1],sup:false});
    let exp=m[2];if(exp[0]==='{'||exp[0]==='(')exp=exp.slice(1,-1);
    splitPow(exp).forEach(p=>out.push({t:p.t,sup:true}));
    rest=rest.slice(m.index+m[0].length);
  }
  return out;
}
/* Turn caret powers in text the reader sees into real superscripts. Leaves tags, code and pre alone. */
export function powHTML(html){
  if(html==null||String(html).indexOf('^')<0)return html==null?'':String(html);
  return String(html).split(/(<code[\s\S]*?<\/code>|<pre[\s\S]*?<\/pre>|<[^>]+>)/gi).map(part=>{
    if(!part||part[0]==='<')return part;
    return part.replace(POW,(_,base,exp)=>{
      let e=exp;if(e[0]==='{'||e[0]==='(')e=e.slice(1,-1);
      return base+'<sup>'+powHTML(e)+'</sup>';
    });
  }).join('');
}
function colorRoles(html){
  return String(html).split(/(<[^>]+>)/g).map(part=>{
    if(!part||part[0]==='<')return part;
    return part.replace(/\b(Alice|Bob|Eve|Mallory)\b/g,(name)=>{
      const id=name==='Mallory'?'eve':name.toLowerCase();
      return `<span class="role role-${id}">${name}</span>`;
    });
  }).join('');
}
(function hookHTML(){
  const desc=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');
  if(!desc||!desc.set||desc.set._pow)return;
  const set=desc.set;
  function wrapped(v){
    if(typeof v==='string'&&(v.indexOf('^')>=0||/\b(Alice|Bob|Eve|Mallory)\b/.test(v))&&!(this.closest&&this.closest('input,textarea,code,pre')))v=colorRoles(powHTML(v));
    return set.call(this,v);
  }
  wrapped._pow=true;
  Object.defineProperty(Element.prototype,'innerHTML',{set:wrapped,get:desc.get,configurable:true,enumerable:desc.enumerable});
})();
export function text(ctx,s,x,y,color,size,align,font){
  size=typeSize(ctx,size||13);
  ctx.fillStyle=color||'#e7ecf6';ctx.textBaseline='middle';
  if(s==null||String(s).indexOf('^')<0){ctx.font=fontFace(size,font);ctx.textAlign=align||'left';ctx.fillText(s==null?'':String(s),x,y);return;}
  const parts=splitPow(String(s));
  const supSize=Math.max(8,size*0.62);
  const widths=parts.map(p=>{ctx.font=fontFace(p.sup?supSize:size,font);return ctx.measureText(p.t).width;});
  const total=widths.reduce((a,b)=>a+b,0);
  let cx=x;if(align==='center')cx=x-total/2;else if(align==='right')cx=x-total;
  ctx.textAlign='left';
  parts.forEach((p,i)=>{
    ctx.font=fontFace(p.sup?supSize:size,font);
    ctx.fillText(p.t,cx,p.sup?y-size*0.38:y);
    cx+=widths[i];
  });
}
export function textWrap(ctx,s,x,y,color,size,align,font,maxW,lh){
  size=typeSize(ctx,size||13);ctx.fillStyle=color||'#e7ecf6';ctx.font=fontFace(size,font);ctx.textAlign=align||'left';ctx.textBaseline='middle';
  const gap=lh||size+3;
  if(!maxW||ctx.measureText(s).width<=maxW){ctx.fillText(s,x,y);return gap;}
  const words=String(s).split(/\s+/);const lines=[];let cur='';
  for(const w of words){const t=cur?cur+' '+w:w;if(cur&&ctx.measureText(t).width>maxW){lines.push(cur);cur=w;}else cur=t;}
  if(cur)lines.push(cur);
  lines.forEach((ln,i)=>ctx.fillText(ln,x,y+i*gap));
  return lines.length*gap;
}
export function pill(ctx,s,x,y,color,size){ // label with dark background
  size=typeSize(ctx,size||12);ctx.font=`600 ${size}px system-ui,sans-serif`;const w=ctx.measureText(s).width+10;
  ctx.fillStyle='rgba(11,16,28,.82)';ctx.fillRect(x-w/2,y-size/2-3,w,size+6);
  text(ctx,s,x,y,color,size,'center','system-ui,sans-serif');ctx.font=`600 ${size}px system-ui,sans-serif`;
}
export function poly(ctx,pts,fill,stroke,lw,dash){
  ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw||1.5;ctx.setLineDash(dash||[]);ctx.stroke();ctx.setLineDash([]);}
}
export function cross(ctx,x,y,s,color,lw){ctx.strokeStyle=color;ctx.lineWidth=lw||2.5;ctx.beginPath();ctx.moveTo(x-s,y-s);ctx.lineTo(x+s,y+s);ctx.moveTo(x-s,y+s);ctx.lineTo(x+s,y-s);ctx.stroke();}

/* ---- Plot: canvas with world<->pixel transform, pan & zoom ---- */
export function hitRad(){return (window.matchMedia&&(matchMedia('(pointer:coarse)').matches||innerWidth<821))?28:16;}
export function addPanelSwipe(el){
  if(!el||el._swipeOn)return;el._swipeOn=true;
  let x0=null,y0=null;
  const skip=t=>t&&t.closest&&t.closest('input,textarea,select,button,canvas,a,.seg,.tblwrap,.hw-tw,.zoomctl,label.chk');
  el.addEventListener('touchstart',e=>{
    if(e.touches.length!==1||skip(e.target)){x0=null;return;}
    x0=e.touches[0].clientX;y0=e.touches[0].clientY;
  },{passive:true});
  el.addEventListener('touchend',e=>{
    if(x0==null||e.changedTouches.length!==1){x0=null;return;}
    const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;x0=null;
    if(Math.abs(dx)>56&&Math.abs(dy)<42&&Math.abs(dx)>Math.abs(dy)*1.5){
      const L=LESSONS.find(l=>l.head&&l.head.offsetParent);if(!L)return;
      L.go(L.i+(dx<0?1:-1));
    }
  },{passive:true});
}
export class Plot{
  constructor(wrap,drawFn,opts){
    opts=opts||{};
    this.wrap=wrap;this.c=h('canvas',{role:'img','aria-label':'Interactive picture. The text panel explains what it shows.'});wrap.append(this.c);this.ctx=this.c.getContext('2d');this.c._plot=this;
    this.drawFn=drawFn;this.cx=0;this.cy=0;this.scale=50;this.w=300;this.hh=200;this.dpr=1;
    this.pan=opts.pan!==false;this.zoom=opts.zoom!==false;this.minS=opts.minS||2;this.maxS=opts.maxS||2000;
    this.hooks={};this._pend=false;this.drag=null;this._ptrs=new Map();this._pinch=null;
    new ResizeObserver(()=>this.resize()).observe(wrap);
    const c=this.c,self=this;
    if(this.zoom){
      const z=h('div',{class:'zoomctl'});
      const mk=(lab,f,aria)=>{const b=h('button',{type:'button','aria-label':aria,onclick:ev=>{ev.preventDefault();ev.stopPropagation();self.zoomBy(f);}},lab);z.append(b);};
      mk('−',1/1.25,'Zoom out');mk('+',1.25,'Zoom in');
      wrap.append(z);
    }
    c.addEventListener('pointerdown',e=>{
      self._ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(self._ptrs.size>=2&&self.zoom){
        if(self.drag==='hook'&&self.hooks.up)self.hooks.up();
        self.drag='pinch';const pts=[...self._ptrs.values()];
        self._pinch={d:Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y),s:self.scale,mid:self.midFromClient(pts)};
        return;
      }
      const m=self.mouse(e);
      if(self.hooks.down&&self.hooks.down(m.px,m.py,m.x,m.y,e)){self.drag='hook';try{c.setPointerCapture(e.pointerId);}catch(err){}return;}
      if(self.pan){self.drag='pan';self.last=[e.clientX,e.clientY];try{c.setPointerCapture(e.pointerId);}catch(err){}c.style.cursor='grabbing';}
    });
    c.addEventListener('pointermove',e=>{
      if(self._ptrs.has(e.pointerId))self._ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(self.drag==='pinch'||(self._ptrs.size>=2&&self.zoom)){
        self.drag='pinch';const pts=[...self._ptrs.values()];if(pts.length<2)return;
        const d=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
        if(!self._pinch)self._pinch={d,s:self.scale,mid:self.midFromClient(pts)};
        if(self._pinch.d>8){
          const ns=Math.max(self.minS,Math.min(self.maxS,self._pinch.s*(d/self._pinch.d)));
          const mid=self._pinch.mid;
          self.cx=mid.x-(mid.px-self.w/2)/ns;self.cy=mid.y+(mid.py-self.hh/2)/ns;self.scale=ns;
          self.redraw();self.hooks.view&&self.hooks.view();
        }
        return;
      }
      const m=self.mouse(e);
      if(self.drag==='hook'){self.hooks.move&&self.hooks.move(m.px,m.py,m.x,m.y,e);}
      else if(self.drag==='pan'){self.cx-=(e.clientX-self.last[0])/self.scale;self.cy+=(e.clientY-self.last[1])/self.scale;self.last=[e.clientX,e.clientY];self.redraw();self.hooks.view&&self.hooks.view();}
      else if(self.hooks.hover){self.hooks.hover(m.px,m.py,m.x,m.y,e);}
    });
    const up=e=>{
      self._ptrs.delete(e.pointerId);
      if(self.drag==='hook'&&self._ptrs.size===0&&self.hooks.up)self.hooks.up();
      if(self._ptrs.size<2)self._pinch=null;
      if(self._ptrs.size===0){self.drag=null;c.style.cursor='';}
      else if(self._ptrs.size===1&&self.pan&&self.drag==='pinch'){const p=[...self._ptrs.values()][0];self.drag='pan';self.last=[p.x,p.y];}
    };
    c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);
    c.addEventListener('wheel',e=>{
      if(!self.zoom)return;e.preventDefault();
      const m=self.mouse(e);self.zoomAbout(m,Math.exp(-e.deltaY*0.0015));
    },{passive:false});
  }
  midFromClient(pts){const r=this.c.getBoundingClientRect(),px=(pts[0].x+pts[1].x)/2-r.left,py=(pts[0].y+pts[1].y)/2-r.top;return {px,py,x:this.wx(px),y:this.wy(py)};}
  zoomAbout(m,f){const ns=Math.max(this.minS,Math.min(this.maxS,this.scale*f));this.cx=m.x-(m.px-this.w/2)/ns;this.cy=m.y+(m.py-this.hh/2)/ns;this.scale=ns;this.redraw();this.hooks.view&&this.hooks.view();}
  zoomBy(f){this.zoomAbout({px:this.w/2,py:this.hh/2,x:this.cx,y:this.cy},f);}
  mouse(e){const r=this.c.getBoundingClientRect();const px=e.clientX-r.left,py=e.clientY-r.top;return {px,py,x:this.wx(px),y:this.wy(py)};}
  X(x){return this.w/2+(x-this.cx)*this.scale;}
  Y(y){return this.hh/2-(y-this.cy)*this.scale;}
  wx(px){return (px-this.w/2)/this.scale+this.cx;}
  wy(py){return -(py-this.hh/2)/this.scale+this.cy;}
  view(cx,cy,s){this.cx=cx;this.cy=cy;this.scale=s;this.redraw();}
  fit(x0,x1,y0,y1,pad){pad=pad||40;this.cx=(x0+x1)/2;this.cy=(y0+y1)/2;this.scale=Math.max(this.minS,Math.min(this.maxS,Math.min((this.w-2*pad)/Math.max(1e-9,x1-x0),(this.hh-2*pad)/Math.max(1e-9,y1-y0))));this.redraw();}
  resize(){
    const w=this.wrap.clientWidth,hh=this.wrap.clientHeight;if(!w||!hh)return;
    this.dpr=window.devicePixelRatio||1;this.w=w;this.hh=hh;
    this.c.width=Math.round(w*this.dpr);this.c.height=Math.round(hh*this.dpr);this.render();
  }
  redraw(){if(this._pend)return;this._pend=true;requestAnimationFrame(()=>{this._pend=false;this.render();});}
  render(){
    if(!this.w||!this.hh)return;const ctx=this.ctx;ctx.setTransform(this.dpr,0,0,this.dpr,0,0);
    ctx.clearRect(0,0,this.w,this.hh);ctx.setLineDash([]);ctx.lineCap='butt';this.drawFn(this,ctx);
  }
}

/* ================= lesson framework & shared widgets ================= */
export const SLIDERS=[];
export function regSlider(sl,getter){SLIDERS.push([sl,getter]);return sl;}
export function syncSliders(){SLIDERS.forEach(([sl,g])=>sl.set(g()));}
export function mkTable(heads){
  const t=h('table',{class:'t'}),wrap=div('tblwrap');t.append(h('tr',{},heads.map(x=>h('th',{html:x}))));wrap.append(t);
  return {el:wrap,tbl:t,add(cells,cls){const tr=h('tr',{class:cls||''},cells.map(c=>h('td',{html:c})));t.append(tr);if(cls==='hl')setTimeout(()=>{if(wrap.offsetParent)tr.scrollIntoView({block:'nearest'});},0);return tr;},clear(){while(t.rows.length>1)t.deleteRow(1);}};
}
export function mkTextInput(parent,def,onchange){
  const inp=h('input',{type:'text',maxlength:16,value:def,class:'txt',spellcheck:'false'});
  const cnt=h('span',{class:'txtcount dim'});
  const upd=()=>{
    const n=inp.value.length,max=+inp.maxLength||16;
    const show=document.activeElement===inp||n>=Math.max(1,max-4);
    cnt.classList.toggle('on',show);
    cnt.textContent=n+'/'+max;
  };
  inp.addEventListener('input',()=>{const c=labClean(inp.value);if(c!==inp.value)inp.value=c;upd();onchange&&onchange(c);});
  inp.addEventListener('focus',upd);inp.addEventListener('blur',upd);
  upd();parent.append(h('div',{class:'txtrow'},inp,cnt));
  return {inp,get:()=>labClean(inp.value)};
}
/* ---------- glossary popovers ---------- */
export const GLOSS=[
 ['Diffie\u2013Hellman','A way for two strangers to agree on a shared secret number while everyone listens (1976). The first public-key idea.'],
 ['man-in-the-middle','An attacker who sits on the line, talks to each side separately and relays everything. Signatures defeat it.'],
 ['shared secret','A number both sides know and nobody else does, here computed on each side but never sent.'],
 ['ECDH','Elliptic-curve Diffie\u2013Hellman: the same exchange, with hops on a curve instead of a clock.'],
 ['X25519','The most used ECDH: a fast exchange on the curve Curve25519, 32-byte values. Not post-quantum.'],
 ['remainder','What is left over after dividing. On a calculator: divide, keep the whole part q, then r = number \u2212 q \u00D7 divisor.'],
 ['hash function','A fingerprint machine: it turns any text into a short code. Easy forward; no known way to run it backward.'],
 ['hash chain','Hashing again and again: secret \u2192 H(secret) \u2192 H(H(secret)) \u2192 \u2026 Anyone can climb up; nobody can climb down.'],
 ['Winternitz','A one-time signature made of hash chains. Each digit of the message says how far up its chain to reveal.'],
 ['checksum','Extra digits that go DOWN when the message digits go UP, so a forger cannot just climb every chain higher.'],
 ['Lamport','The simplest hash signature (1979): two secrets per message bit; reveal one of each pair.'],
 ['one-time signature','A signature key that is safe for one message only. Signing twice reveals enough to forge.'],
 ['Merkle tree','A tree of hashes: pairs of fingerprints are hashed together until one root remains. The root is the public key.'],
 ['authentication path','The few neighbour fingerprints needed to climb from one leaf to the root of a Merkle tree.'],
 ['SLH-DSA','The stateless hash-based signature standard (FIPS 205), also called SPHINCS+.'],
 ['SPHINCS+','The hash-based signature design behind SLH-DSA: many one-time keys under huge Merkle trees.'],
 ['preimage','An input that produces a given fingerprint. Finding one for a strong hash is believed infeasible.'],
 ['error-correcting code','A way of adding spare bits so the receiver can repair a few flipped bits.'],
 ['parity-check matrix','The table H of check groups. Multiplying a received word by it gives the syndrome.'],
 ['generator matrix','The table G that turns message bits into a codeword: codeword = message \u00D7 G.'],
 ['generator','A base g whose hops visit every number on the clock before repeating (Diffie\u2013Hellman tab).'],
 ['syndrome decoding','Using the check results to locate and undo the flipped bits. Easy only with the neat (private) code.'],
 ['syndrome','The pattern of failed checks. For Hamming(7,4) it spells out the flipped position in binary.'],
 ['codeword','One of the allowed bit strings of a code. Any two differ in several bits, so small damage can be undone.'],
 ['McEliece','Code-based encryption (1978): a neat code disguised by a scramble and a shuffle. Classic McEliece is a standard candidate.'],
 ['HQC','Hamming Quasi-Cyclic: a code-based key-exchange design with small keys, selected by NIST in 2025.'],
 ['KEM','Key Encapsulation Mechanism: a way to send a fresh random key, which then encrypts the real message.'],
 ['CVP','Closest Vector Problem: given a point that is not on a dot, find the nearest lattice dot.'],
 ['Babai','Babai\u2019s rounding method (1986): write the point in arrow-steps, round each count, and take that dot.'],
 ['prime number','A whole number bigger than 1 that divides evenly only by 1 and itself, like 7 or 23.'],
 ['factoring','Breaking a number into the primes that multiply to make it. 667 = 23 \u00D7 29.'],
 ['public key','The part you can hand to everyone. It is used to lock a message.'],
 ['private key','The secret part only you keep. It is used to unlock a message.'],
 ['ciphertext','The scrambled message you send. Anyone can see it, but only the key holder can read it.'],
 ['clock arithmetic','Counting around a clock and keeping where you land. On a 12-hour clock, 15 o\u2019clock is 3.'],
 ['mod','\u201Cmod\u201D means: go around the clock and keep where you land. 15 mod 12 = 3 (the remainder after dividing).'],
 ['greatest common divisor','The biggest number that divides both numbers evenly. If it is 1, they share no common factor.'],
 ['trapdoor','A secret that turns a very hard problem into an easy one. In RSA, knowing p and q is the trapdoor.'],
 ['GNFS','General Number Field Sieve: the fastest known way to factor huge numbers on today\u2019s computers.'],
 ["Shor's algorithm",'A recipe for a big quantum computer that factors numbers (and breaks the curve puzzle) quickly. No such computer exists yet.'],
 ['tangent','A straight line that just touches a curve at one point without crossing it there.'],
 ['discrete logarithm problem','Given P and k\u00B7P, find k. Easy to state, very hard to solve for big curves.'],
 ['discrete logarithm','Given g and g^a mod p, find a: count the hops backward on the clock. Easy for tiny clocks, hopeless for big ones.'],
 ['base point','A fixed starting dot that everybody agrees on.'],
 ['double-and-add','A shortcut for k\u00B7P: keep doubling and add now and then, so only about log\u2082(k) steps are needed instead of k.'],
 ['lattice','An endless grid of dots made by repeating two arrows.'],
 ['basis','A pair of arrows that builds the whole grid of dots.'],
 ['tidy basis','Short arrows that are nearly at right angles (also called the good basis). With them you can find the nearest dot easily.'],
 ['messy basis','Long, nearly parallel arrows that build the very same dots (also called the bad basis). With them, finding the nearest dot is hard.'],
 ['tile','The box between a pair of arrows. Copies of it cover the whole plane.'],
 ['snapping','Counting steps along the arrows, rounding to whole numbers, and taking that dot.'],
 ['noise','A small random nudge added on purpose, so the point is no longer exactly on a dot.'],
 ['LLL','A famous method for tidying (reducing) a basis. It repeatedly swaps in shorter arrows.'],
 ['LWE','Learning With Errors: clock-arithmetic puzzles with noise. The base of today\u2019s lattice standards.'],
 ['GGH','An early lattice encryption design (1997) in exactly this style. It was broken in practice.'],
 ['ML-KEM','The lattice-based key-exchange standard (FIPS 203), also called Kyber.'],
 ['closest point problem','Given a point that is not on a dot, find the nearest dot.'],
 ['gcd','Short for greatest common divisor: the biggest number that divides both numbers evenly.'],
 ['repeated squaring','Compute a big power by squaring again and again (x, x\u00B2, x\u2074, \u2026) and multiplying only the pieces you need. Reduce mod N each time to keep numbers small.'],
 ['modular inverse','The number t with (a \u00D7 t) mod n = 1. It plays the role of \u201Cdividing by a\u201D on a clock.'],
 ['slope','How steep a line is: the rise divided by the run, (y\u2082 \u2212 y\u2081) \u00F7 (x\u2082 \u2212 x\u2081).'],
 ['determinant','For two arrows, the number D = b1x\u00B7b2y \u2212 b1y\u00B7b2x. Its size is the area of the tile between the arrows.'],
 ['unimodular','A whole-number matrix with determinant +1 or \u22121. Mixing arrows with it gives the same dots and has a whole-number inverse.']
];
export const GL_RE=GLOSS.map(([t,d])=>[new RegExp('(^|[^A-Za-z0-9])('+t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')(?![A-Za-z0-9])','i'),t,d]);
export function glossify(root){
  const used=new Set();
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>{
    for(let e=n.parentElement;e&&e!==root;e=e.parentElement){if(/^(BUTTON|SUMMARY|INPUT|SCRIPT)$/.test(e.tagName)||e.classList.contains('term')||e.classList.contains('eq'))return NodeFilter.FILTER_REJECT;}
    return n.nodeValue.trim()?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;}});
  const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
  for(const n of nodes){
    let node=n;
    for(const [re,t,d] of GL_RE){
      if(used.has(t))continue;const m=re.exec(node.nodeValue);if(!m)continue;
      const start=m.index+m[1].length,end=start+m[2].length;
      const after=node.splitText(end),mid=node.splitText(start);
      const sp=h('span',{class:'term',tabindex:'0','data-def':d,'data-term':t},mid.nodeValue);
      mid.parentNode.replaceChild(sp,mid);used.add(t);node=after;
    }
  }
}
(function glossPop(){
  const pop=document.createElement('div');pop.className='gpop';pop.style.display='none';document.body.append(pop);
  let cur=null;
  const show=el=>{cur=el;pop.innerHTML=`<b>${el.dataset.term}</b><br>${el.dataset.def}`;pop.style.display='block';
    const r=el.getBoundingClientRect(),w=pop.offsetWidth,hh=pop.offsetHeight;
    let x=Math.max(8,Math.min(innerWidth-w-8,r.left)),y=r.bottom+6;if(y+hh>innerHeight-8)y=Math.max(8,r.top-hh-6);
    pop.style.left=x+'px';pop.style.top=y+'px';};
  const hide=()=>{cur=null;pop.style.display='none';};
  document.addEventListener('mouseover',e=>{const t=e.target.closest&&e.target.closest('.term');if(t)show(t);else if(cur&&!e.target.closest('.gpop'))hide();});
  document.addEventListener('focusin',e=>{const t=e.target.closest&&e.target.closest('.term');if(t)show(t);});
  document.addEventListener('focusout',e=>{if(e.target.classList&&e.target.classList.contains('term'))hide();});
  document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('.term');if(t){cur===t&&pop.style.display==='block'&&e.detail===0?hide():show(t);}else hide();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')hide();});
})();

/* ---------- shared "one-way door" thread, recap card ---------- */
export function recapCard(items){return `<div class="card recap"><b class="t">What you learned</b><ul>${items.map(x=>`<li>${x}</li>`).join('')}</ul></div>`;}
export function doorCard(hl){
  const row=(k,name,easy,hard,key)=>`<tr class="${hl===k?'hl':''}"><th>${name}</th><td data-l="Easy way through">${easy}</td><td data-l="Hard way back">${hard}</td><td data-l="Secret that opens it">${key}</td></tr>`;
  return `<div class="card door"><b class="t">The same trick, six times: a one-way door</b><table class="t"><tr class="dhead"><th></th><th>Easy way through</th><th>Hard way back</th><th>The secret that opens it</th></tr>`+
   row('dh','Diffie\u2013Hellman','hop g\u1D43 around a clock: A = g^a mod p','count the hops backward (discrete logarithm)','the exponent a (or b)')+
   row('rsa','RSA','multiply p \u00D7 q to get N','split N back into p and q','the primes p, q')+
   row('ecc','Elliptic curve','hop k times: Q = k\u00B7P','find k from P and Q','the number k')+
   row('lat','Lattice','add noise to a dot','find the nearest dot using messy arrows','the tidy arrows')+
   row('hash','Hash-based','climb a hash chain upward','climb back down a chain','the bottom of each chain')+
   row('code','Code-based','add a few random bit-flips','find which bits flipped','the hidden neat code')+
   `</table><div class="dim">Shor\u2019s algorithm (on a big quantum computer, which does not exist yet) opens the first three doors (Diffie\u2013Hellman, RSA and curves). No comparable quantum shortcut is known for the last three; Grover\u2019s search only roughly halves their security bits, so bigger sizes cover it.</div></div>`;
}

/* ---------- lessons: stepper, quick checks, progress memory, keyboard ---------- */
export const LESSONS=[];
export const store={get(k){try{return JSON.parse(localStorage.getItem('lv1.'+k));}catch(e){return null;}},set(k,v){try{localStorage.setItem('lv1.'+k,JSON.stringify(v));}catch(e){}}};
export class Lesson{
  constructor(parent,steps,opts){
    this.steps=steps;this.i=0;this.seen=new Set([0]);this.opts=opts||{};this.quiz={};
    const sv=this.opts.key&&store.get('lesson.'+this.opts.key);
    if(sv&&sv.n===steps.length){this.i=Math.max(0,Math.min(steps.length-1,sv.i|0));this.seen=new Set(sv.seen||[this.i]);this.quiz=sv.quiz||{};this.seen.add(this.i);}
    this.big=this.opts.big?div('bigidea',`<b>Big idea</b> ${this.opts.big}`):null;
    this.head=div('lesson-head');this.count=h('span',{class:'cnt'});this.dots=div('steps');
    this.restart=h('button',{class:'lnk',title:'Forget progress and go back to step 1',onclick:()=>{this.seen=new Set([0]);this.quiz={};this.go(0);}},'\u21BA');
    this.head.append(this.count,this.dots,this.restart);
    this.title=h('h2');this.text=div('lesson-text');this.whyEl=div('why');this.quizEl=div('');this.tryEl=div('try');
    this.ctl=div('lesson-ctl');this.more=h('details',{class:'more'});
    this.nav=div('nav');
    this.back=mkBtn(this.nav,'\u2190 Back',()=>this.go(this.i-1));
    this.navCount=h('span',{class:'navcnt'});
    this.nav.append(div('sp',''),this.navCount,h('span',{class:'kbdhint'},'tip: \u2190 \u2192 keys also work'),div('sp',''));
    this.next=mkBtn(this.nav,'Next \u2192',()=>this.go(this.i+1),'pri');
    parent.append(...(this.big?[this.big]:[]),this.head,this.title,this.text,this.whyEl,this.quizEl,this.tryEl,this.ctl,this.more,this.nav);
    addPanelSwipe(parent.closest('.panel')||parent);
    steps.forEach((s,k)=>this.dots.append(h('i',{title:s.title,onclick:()=>this.go(k)})));
    LESSONS.push(this);
  }
  cur(){return this.steps[this.i];}
  save(){if(this.opts.key)store.set('lesson.'+this.opts.key,{n:this.steps.length,i:this.i,seen:[...this.seen],quiz:this.quiz});}
  go(i,silent){
    i=Math.max(0,Math.min(this.steps.length-1,i));
    const prev=this.steps[this.i];if(prev&&prev.leave&&this._entered)prev.leave();
    this._entered=true;this.i=i;this.seen.add(i);const s=this.steps[i];
    this.ctl.innerHTML='';
    if(s.ctl)s.ctl(this.ctl);
    this.refresh();
    const panel=this.ctl.closest('.panel');if(panel)mountRoleLegends(panel);
    this.back.disabled=i===0;this.next.disabled=i===this.steps.length-1;
    this.next.textContent=i===this.steps.length-2?'Last step \u2192':'Next \u2192';
    [...this.dots.children].forEach((d,k)=>{d.className=k===i?'on':(this.seen.has(k)?'seen':'');});
    if(s.enter)s.enter();
    if(this.opts.onGo)this.opts.onGo(s,i);
    this.save();
    scrollStepIntoView(this);
  }
  refresh(){
    const s=this.steps[this.i];
    this.count.textContent=`Step ${this.i+1} of ${this.steps.length}`;this.navCount.textContent=`Step ${this.i+1} of ${this.steps.length}`;
    this.title.textContent=s.title;
    this.text.innerHTML=typeof s.text==='function'?s.text():s.text;
    glossify(this.text);
    const w=typeof s.why==='function'?s.why():s.why;
    this.whyEl.style.display=w?'':'none';this.whyEl.innerHTML=w?`<b>Why it matters:</b> ${w}`:'';
    const t=typeof s.tryIt==='function'?s.tryIt():s.tryIt;
    this.tryEl.style.display=t?'':'none';this.tryEl.innerHTML=t?`<b>Try this:</b> ${t}`:'';
    const m=typeof s.more==='function'?s.more():s.more;
    if(m){this.more.style.display='';const open=this.more.open;this.more.innerHTML=`<summary>More detail</summary><div>${m}</div>`;this.more.open=open;}else{this.more.style.display='none';this.more.open=false;}
    this.renderQuiz(s);
  }
  renderQuiz(s){
    const q=s.quiz,key='q'+this.i;
    if(this._qfor===this.i&&this.quizEl.firstChild&&q)return; // keep the question stable while sliders refresh the text
    this._qfor=q?this.i:-1;this.quizEl.innerHTML='';
    if(!q)return;
    const card=div('card quiz'),fb=div('qfb'),done=this.quiz[key];
    card.append(h('b',{class:'t'},'Quick check (no score)'),h('div',{class:'q'},q.q));
    const row=div('qopts');
    q.opts.forEach((o,k)=>{const b=h('button',{class:'btn qopt',onclick:()=>{
        if(k===q.ans){this.quiz[key]=1;fb.className='qfb ok';fb.innerHTML='\u2713 '+q.good;[...row.children].forEach((c,j)=>c.classList.toggle('right',j===q.ans));this.save();}
        else{fb.className='qfb no';fb.innerHTML='Not quite. '+q.hint+' Try another answer.';b.classList.add('wrong');}}},o);row.append(b);});
    card.append(row,fb);
    if(done){fb.className='qfb ok';fb.innerHTML='\u2713 '+q.good;[...row.children].forEach((c,j)=>c.classList.toggle('right',j===q.ans));}
    this.quizEl.append(card);
  }
}
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'))return;
  const t=e.target;if(t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable))return;
  const L=LESSONS.find(l=>l.head.offsetParent!==null);if(!L)return;
  L.go(L.i+(e.key==='ArrowRight'?1:-1));e.preventDefault();
});
/* ---------- lab helpers: slow mode ("one letter at a time") ---------- */
export const LabSlow={on:false};
export function labAnim(L,total,step,ms,fin,btn){
  clearInterval(L.timer);L.timer=null;L.next=null;let i=-1;
  const adv=()=>{i++;const last=i>=total-1;if(last){clearInterval(L.timer);L.timer=null;L.next=null;}step(i);if(btn)btn.style.display=L.next?'':'none';if(last&&fin)fin();};
  if(prefersReduce()&&!LabSlow.on){let g=0;while(i<total-1&&g++<9999)adv();return;} // reduced motion: show every step at once
  if(LabSlow.on){L.timer=-1;L.next=adv;}else L.timer=setInterval(adv,ms);
  adv();
}
export function labSlowUI(parent,L){ // returns the "next" button; call after the encrypt/decrypt buttons exist
  mkChk(parent,'Slow mode: one step at a time (you press \u201CNext step\u201D)',LabSlow.on,v=>{LabSlow.on=v;});
  const b=mkBtn(parent,'Next step \u25B8',()=>{const l=L();if(l.next)l.next();},'pri');b.style.display='none';return b;
}
/* a clock face for "mod n": x steps around a clock with n marks */
/* Fade earlier hops, keep the last one strong. n is the hop count. */
export function hopStyle(i,n,landing){
  const last=i===n;
  const t=n<=1?1:(i-1)/Math.max(1,n-1);
  const alpha=last?1:(0.16+0.5*t);
  return {color:last?(landing||ROLE.public.color):`rgba(90,169,255,${alpha.toFixed(3)})`,width:last?3.4:(1.15+1.3*t),label:String(i),showLabel:n>0&&n<=16};
}
export function drawClockMod(p,ctx,x,n,title){
  const phone=p.w<560;
  const cx=p.w/2,cy=p.hh/2+(phone?4:10),R=Math.min(p.w,p.hh)*(phone?0.42:0.36);
  const ang=v=>v/n*Math.PI*2-Math.PI/2;
  const P=(v,r)=>[cx+Math.cos(ang(v))*r,cy+Math.sin(ang(v))*r];
  if(title)text(ctx,title,20,26,'#e7ecf6',15,'left','600 15px system-ui');
  ctx.strokeStyle='#33415f';ctx.lineWidth=2;ctx.beginPath();ctx.arc(cx,cy,R,0,6.2832);ctx.stroke();
  const laps=Math.floor(x/n),rem=x%n;
  for(let v=0;v<n;v++){const a=P(v,R-8),b=P(v,R);ctx.strokeStyle='#5d6b8c';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
    if(n<=30||v%5===0){const l=P(v,R+20);text(ctx,String(v),l[0],l[1],v===rem?'#4ade80':'#9aa7c2',n<=24?15:12,'center',v===rem?'700 15px system-ui':undefined);}}
  const cols=['#6ea8fe','#a78bfa','#fb923c','#f472b6','#facc15','#34d399'];
  for(let j=0;j<laps&&j<6;j++){ctx.strokeStyle=cols[j%6];ctx.lineWidth=5;ctx.beginPath();ctx.arc(cx,cy,R-24-j*10,-Math.PI/2,-Math.PI/2+Math.PI*2*0.999);ctx.stroke();}
  if(laps>6)text(ctx,`… ${laps} full laps`,cx,cy+R*0.5,'#9aa7c2',12,'center');
  if(rem>0){ctx.strokeStyle=cols[laps%6];ctx.lineWidth=5;ctx.beginPath();ctx.arc(cx,cy,R-24-Math.min(laps,6)*10,ang(0),ang(rem));ctx.stroke();}
  const hp=P(rem,R-8);arrow(ctx,cx,cy,hp[0],hp[1],'#4ade80',4,13);dot(ctx,cx,cy,5,'#fff');
  text(ctx,`${x} mod ${n} = ${rem}`,cx,cy-R-52,'#4ade80',26,'center','700 26px ui-monospace,Menlo,monospace');
  text(ctx,laps?`${laps} full lap${laps>1?'s':''} around the clock, then ${rem} more step${rem===1?'':'s'}`:`${x} steps: not even one lap`,cx,cy-R-26,'#9aa7c2',14,'center');
}
export function showOnly(cvs,shown){cvs.forEach(c=>c.style.display=shown.includes(c)?'':'none');}

/* ---------- phone: page-scroll into view + canvas picture-in-picture ---------- */
export function narrowUI(){return !!(window.matchMedia&&matchMedia('(max-width:520px)').matches);}
export function fmtCompact(n){
  n=Number(n);const a=Math.abs(n);
  if(a>=1e6){const v=n/1e6;return (Number.isInteger(v)?String(v):v.toFixed(1).replace(/\.0$/,''))+'M';}
  if(a>=10000){const v=n/1000;return (Number.isInteger(v)?String(v):v.toFixed(1).replace(/\.0$/,''))+'k';}
  return n.toLocaleString('en-US');
}
export function isPhoneLayout(){return window.matchMedia&&matchMedia('(max-width:820px)').matches;}
export function prefersReduce(){return window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;}
export function scrollStepIntoView(lesson){
  const panel=lesson&&lesson.head&&lesson.head.closest('.panel');
  if(!isPhoneLayout()){if(panel&&panel.scrollTo)panel.scrollTo(0,0);return;}
  if(panel&&panel.scrollTo)panel.scrollTo(0,0);
  if(document.body.classList.contains('pip')&&!document.body.classList.contains('pip-hide'))return; // live PiP already shows the new picture
  const slot=(document.querySelector('.tab.on')||{}).querySelector&&document.querySelector('.tab.on .stage-slot');
  if(slot){
    const r=slot.getBoundingClientRect();
    const inView=r.bottom>48&&r.top<innerHeight*0.55;
    if(!inView){const top=r.top+(window.scrollY||document.documentElement.scrollTop);window.scrollTo({top:Math.max(0,top-8),behavior:'auto'});return;}
  }
  const anchor=lesson.big||lesson.head;
  if(anchor){const a=anchor.getBoundingClientRect();if(a.top>innerHeight-90||a.top<0)anchor.scrollIntoView({block:'nearest',inline:'nearest'});}
}

export function initPip(){
  document.querySelectorAll('.stage').forEach(stage=>{
    if(stage.parentElement&&stage.parentElement.classList.contains('stage-slot'))return;
    const slot=h('div',{class:'stage-slot'});
    stage.parentNode.insertBefore(slot,stage);
    slot.appendChild(stage);
    const close=h('button',{type:'button',class:'pip-close','aria-label':'Hide the floating picture'},'\u00D7');
    close.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();pipDismissed=true;exitPip();});
    stage.appendChild(close);
    let drag=null;
    stage.addEventListener('pointerdown',e=>{
      if(!document.body.classList.contains('pip')||document.body.classList.contains('pip-hide')||pipAnimating||e.target.closest('.pip-close'))return;
      drag={x:e.clientX,y:e.clientY,r:stage.getBoundingClientRect(),moved:false};try{stage.setPointerCapture(e.pointerId);}catch(_){}
    });
    stage.addEventListener('pointermove',e=>{
      if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<10)return;
      drag.moved=true;stage.style.transition='none';stage.style.transform=`translate(${dx}px,${dy}px) scale(${stage.style.getPropertyValue('--pip-s')||0.36})`;
    });
    const endDrag=e=>{
      if(!drag)return;const d=drag;drag=null;try{stage.releasePointerCapture(e.pointerId);}catch(_){}
      if(!d.moved)return;
      const cx=d.r.left+d.r.width/2+(e.clientX-d.x),cy=d.r.top+d.r.height/2+(e.clientY-d.y);
      pipPref.left=cx<innerWidth/2;pipPref.bottom=cy>innerHeight/2;
      stage._dragged=true;setTimeout(()=>{stage._dragged=false;},0);
      stage.style.transition='';document.body.classList.toggle('pip-left',pipPref.left);placePip();
    };
    stage.addEventListener('pointerup',endDrag);stage.addEventListener('pointercancel',endDrag);
    stage.addEventListener('click',e=>{
      if(stage._dragged){e.preventDefault();e.stopPropagation();return;}
      if(!document.body.classList.contains('pip')||document.body.classList.contains('pip-hide'))return;
      if(e.target.closest('.pip-close'))return;
      e.preventDefault();e.stopPropagation();
      const sl=stage.closest('.stage-slot');if(!sl)return;
      sl.scrollIntoView({behavior:prefersReduce()?'auto':'smooth',block:'start'});
    });
  });
  const io=new IntersectionObserver(()=>pipFromScroll(),{threshold:[0,0.15,0.25,0.28,0.38,0.5,0.75,1]});
  document.querySelectorAll('.stage-slot').forEach(sl=>io.observe(sl));
  window.addEventListener('scroll',pipFromScroll,{passive:true});
  const onResize=()=>{if(!isPhoneLayout()){pipDismissed=false;exitPip(true);return;}if(document.body.classList.contains('pip'))placePip();pipFromScroll();pipAvoidChrome();};
  window.addEventListener('resize',onResize);
  if(window.visualViewport)visualViewport.addEventListener('resize',()=>{if(document.body.classList.contains('pip'))placePip();pipAvoidChrome();});
  document.addEventListener('focusin',pipAvoidChrome);
  document.addEventListener('focusout',()=>setTimeout(pipAvoidChrome,50));
  window.addEventListener('hashchange',()=>{pipDismissed=false;exitPip(true);});
}

export let pipDismissed=false,pipAnimating=false,pipPlacing=false;
export function resetPip(){pipDismissed=false;if(typeof exitPip==='function')exitPip(true);}
export const pipPref={left:false,bottom:false};   // the corner the reader dragged the floating picture to

export function slotVisibleRatio(slot){
  const r=slot.getBoundingClientRect(),vis=Math.max(0,Math.min(r.bottom,innerHeight)-Math.max(r.top,0));
  return vis/(r.height||1);
}
export function pipFromScroll(){
  if(!isPhoneLayout()||pipAnimating)return;
  const slot=activeSlot();if(!slot)return;
  const ratio=slotVisibleRatio(slot);
  if(ratio<0.28){if(!pipDismissed)enterPip();}
  else if(ratio>0.38){pipDismissed=false;exitPip();}
}
export function activeSlot(){const t=document.querySelector('.tab.on');return t&&t.querySelector('.stage-slot');}
export function activeStage(){const s=activeSlot();return s&&s.querySelector('.stage');}
export function pipScale(slot){const w=slot&&slot.clientWidth||innerWidth;return Math.max(0.28,Math.min(0.42,(innerWidth*0.36)/w));}
export function pipInset(){const vv=window.visualViewport;return {top:Math.max(8,(vv?vv.offsetTop:0)+8),side:8};}
export function placePip(){
  const stage=activeStage(),slot=activeSlot();if(!stage||!slot||!document.body.classList.contains('pip'))return;
  const s=pipScale(slot),left=document.body.classList.contains('pip-left'),ins=pipInset();
  stage.style.width=slot.clientWidth+'px';stage.style.height=slot.clientHeight+'px';
  const bottom=pipPref.bottom,nav=document.querySelector('.tab.on .nav'),nb=nav&&getComputedStyle(nav).position==='fixed'?nav.offsetHeight:0,vo=window.visualViewport?Math.max(0,innerHeight-(window.visualViewport.height+window.visualViewport.offsetTop)):0;
  if(bottom){stage.style.top='auto';stage.style.bottom=(nb+8+vo)+'px';}else{stage.style.bottom='auto';stage.style.top=ins.top+'px';}
  const oy=bottom?'bottom':'top';
  if(left){stage.style.left=ins.side+'px';stage.style.right='auto';stage.style.transformOrigin=oy+' left';}
  else{stage.style.right=ins.side+'px';stage.style.left='auto';stage.style.transformOrigin=oy+' right';}
  stage.style.setProperty('--pip-s',s);
  stage.style.transform=`scale(${s})`;
}
export function clearPipStyle(stage){if(!stage)return;stage.style.width='';stage.style.height='';stage.style.top='';stage.style.bottom='';stage.style.left='';stage.style.right='';stage.style.transform='';stage.style.transition='';stage.style.transformOrigin='';stage.style.removeProperty('--pip-s');}
export function afterPipAnim(stage,fn){
  let done=false;const end=()=>{if(done)return;done=true;stage.style.transition='';fn&&fn();};
  stage.addEventListener('transitionend',end,{once:true});setTimeout(end,420);
}
export function enterPip(){
  if(!isPhoneLayout()||pipDismissed||document.body.classList.contains('pip'))return;
  const slot=activeSlot(),stage=activeStage();if(!slot||!stage)return;
  const first=stage.getBoundingClientRect();
  document.body.classList.toggle('pip-left',pipPref.left);
  if(pipPref.bottom){document.body.classList.add('pip');document.body.classList.remove('pip-hide');placePip();pipAvoidChrome();return;}
  document.body.classList.add('pip','pip-anim');document.body.classList.remove('pip-hide');
  placePip();
  const s=pipScale(slot),left=document.body.classList.contains('pip-left'),ins=pipInset();
  const dx=left?first.left-ins.side:first.right-(innerWidth-ins.side),dy=first.top-ins.top;
  if(prefersReduce()){document.body.classList.remove('pip-anim');pipAnimating=false;pipFromScroll();pipAvoidChrome();return;}
  pipAnimating=true;
  stage.style.transition='none';stage.style.transform=`translate(${dx}px,${dy}px) scale(1)`;
  void stage.offsetHeight;
  stage.style.transition='transform .35s cubic-bezier(.2,.7,.2,1)';stage.style.transform=`scale(${s})`;
  afterPipAnim(stage,()=>{pipAnimating=false;document.body.classList.remove('pip-anim');pipFromScroll();pipAvoidChrome();});
}
export function exitPip(immediate){
  const stage=activeStage(),slot=activeSlot();
  if(!document.body.classList.contains('pip')){if(stage)clearPipStyle(stage);document.body.classList.remove('pip-left','pip-hide','pip-anim');return;}
  const finish=()=>{document.body.classList.remove('pip','pip-left','pip-hide','pip-anim');clearPipStyle(stage);};
  if(immediate||prefersReduce()||!stage||pipPref.bottom){finish();pipAnimating=false;if(!immediate)pipFromScroll();return;}
  const first=stage.getBoundingClientRect(),s=pipScale(slot||{clientWidth:first.width/0.36}),left=document.body.classList.contains('pip-left'),ins=pipInset();
  pipAnimating=true;document.body.classList.add('pip-anim');
  finish(); // back in flow at full size
  const last=stage.getBoundingClientRect();
  const dx=left?first.left-last.left:first.right-last.right,dy=first.top-last.top;
  stage.style.transition='none';stage.style.transformOrigin=left?'top left':'top right';
  stage.style.transform=`translate(${dx}px,${dy}px) scale(${s})`;
  void stage.offsetHeight;
  stage.style.transition='transform .35s cubic-bezier(.2,.7,.2,1)';stage.style.transform='translate(0px,0px) scale(1)';
  afterPipAnim(stage,()=>{clearPipStyle(stage);pipAnimating=false;pipFromScroll();});
}
export function pipAvoidChrome(){
  if(!document.body.classList.contains('pip')||pipAnimating)return;
  const stage=activeStage();if(!stage)return;
  const vv=window.visualViewport,kb=!!(vv&&vv.height<innerHeight*0.78);
  const el=document.activeElement,typing=el&&/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
  const overlap=rect=>{const p=stage.getBoundingClientRect();return !(rect.right<p.left+4||rect.left>p.right-4||rect.bottom<p.top+4||rect.top>p.bottom-4);};
  if(kb){document.body.classList.add('pip-hide');return;}
  document.body.classList.remove('pip-hide');
  if(!typing&&document.body.classList.contains('pip-left')!==pipPref.left){document.body.classList.toggle('pip-left',pipPref.left);placePip();}
  if(typing){
    const r=el.getBoundingClientRect();
    document.body.classList.toggle('pip-left',pipPref.left);placePip();
    if(overlap(r)){document.body.classList.toggle('pip-left',!pipPref.left);placePip();
      if(overlap(r))document.body.classList.add('pip-hide');}
  }
}

/* ================= "By hand" worksheet engine (UI) ================= */
/* A HandSheet is a Lesson whose steps are worksheets: inputs, Check, Show me, hint scratchpad. Problem data and step
   definitions come from the pure functions in 05-hand-data.js. */
export function hwHelper(hp){
  const box=div('hw-help');
  const num=(v,w)=>h('input',{type:'text',class:'hw sm',size:w||5,value:v==null?'':v,inputmode:'numeric',autocomplete:'off',spellcheck:'false'});
  if(hp.t==='mod'){
    box.append(h('b',{},'Remainder with a calculator'),div('dim','To get a mod b: divide a by b, keep only the whole part q (ignore the decimals), multiply q \u00D7 b, then subtract: r = a \u2212 q \u00D7 b. What is left is the remainder.'));
    const a=num('',7),n=num(hp.n,5),out=div('res');
    box.append(h('div',{class:'hw-row'},a,' mod ',n,' ='),out);
    const upd=()=>{const x=hwNum(a.value),m=hwNum(n.value);
      if(Number.isNaN(x)||Number.isNaN(m)||m<=0||!Number.isInteger(x)||!Number.isInteger(m)){out.innerHTML='';return;}
      const q=Math.floor(x/m),r=x-q*m;
      out.innerHTML=`1. ${x} \u00F7 ${m} = ${(x/m).toFixed(4).replace(/0+$/,'').replace(/\.$/,'')}<br>2. whole part q = <b>${q}</b><br>3. q \u00D7 b = ${q} \u00D7 ${m} = ${q*m}<br>4. r = ${x} \u2212 ${q*m} = <b>${r}</b>, so ${x} mod ${m} = <b>${r}</b>.`+(x<0?` (negative number: we went down to ${q}\u00D7${m}.)`:'');};
    a.addEventListener('input',upd);n.addEventListener('input',upd);
  }else if(hp.t==='gcd'){
    box.append(h('b',{},'Euclid table helper'),div('dim','Each row: a = q \u00D7 b + r (a bigger, b smaller, q = whole part of a \u00F7 b, r = a \u2212 q \u00D7 b). Next row: a \u2190 b, b \u2190 r. Stop at r = 0: the gcd is the last non-zero r.'));
    const a=num('',5),b=num('',5),out=div('res');box.append(h('div',{class:'hw-row'},'a = ',a,'  b = ',b),out);
    const upd=()=>{const x=hwNum(a.value),y=hwNum(b.value);if(!(x>0&&y>0&&Number.isInteger(x)&&Number.isInteger(y)&&x>=y)){out.innerHTML=x<y?'Put the bigger number in a.':'';return;}
      const e=hwEuclid(x,y);out.innerHTML='<table class="t"><tr><th>a</th><th>b</th><th>q</th><th>r</th></tr>'+e.steps.map(s=>`<tr><td>${s.a}</td><td>${s.b}</td><td>${s.q}</td><td>${s.r}</td></tr>`).join('')+`</table>The last non-zero r is the gcd: <b>${e.g}</b>`;};
    a.addEventListener('input',upd);b.addEventListener('input',upd);
  }else if(hp.t==='bin'){
    box.append(h('b',{},'Binary by halving'),div('dim','Divide by 2 again and again, writing down each remainder (0 or 1). Read the remainders from the bottom up.'));
    const a=num(hp.n==null?'':hp.n,5),out=div('res');box.append(h('div',{class:'hw-row'},'number = ',a),out);
    const upd=()=>{const x=hwNum(a.value);if(!(x>0&&Number.isInteger(x)&&x<100000)){out.innerHTML='';return;}
      let n=x;const rows=[];while(n>0){rows.push(`${n} \u00F7 2 = ${Math.floor(n/2)}, remainder <b>${n%2}</b>`);n=Math.floor(n/2);}
      out.innerHTML=rows.join('<br>')+`<br>bottom up: <b>${x.toString(2)}</b>`;};
    a.addEventListener('input',upd);upd();
  }else if(hp.t==='inv'){
    box.append(h('b',{},`Inverses mod ${hp.p}`),div('dim',`Each pair is: number \u2192 its inverse (their product leaves remainder 1 when divided by ${hp.p}).`));
    const ch=div('chips');for(let x=1;x<hp.p;x++)ch.append(h('span',{class:'chip'},`${x} \u2192 ${modinv(x,hp.p)}`));box.append(ch);
  }
  return box;
}
export class HandSheet{
  constructor(parent,o){
    this.o=o;this.S=[];
    const sv=store.get('hand.'+o.key);
    this.saved=!!(sv&&sv.seed);this.seed=sv&&sv.seed?sv.seed:1;this.pref=sv&&sv.pref?sv.pref:null;this.prefDone=this.saved;
    this.P=o.gen(this.seed,this.pref);this.defs=o.build(this.P);
    if(sv&&sv.S&&sv.seed){for(const k in sv.S){const x=sv.S[k];if(x&&this.defs[+k])this.S[+k]={vals:x.vals||{},res:x.res||{},variant:x.variant|0,shown:!!x.shown,hint:false};}}
    this.bar=div('card handbar');parent.append(this.bar);
    this.lesson=new Lesson(parent,this.mkSteps(),{key:'hand.'+o.key,big:o.big,onGo:()=>{this.refreshDots();o.onGo&&o.onGo(this);}});
    this.drawBar();
  }
  st(i){return this.S[i]||(this.S[i]={vals:{},res:{},variant:0,shown:false,hint:false});}
  mkSteps(){return this.defs.map((d,i)=>({title:d.title,text:d.text,why:d.why,ctl:el=>this.render(el,i,d)}));}
  save(){const S={};this.S.forEach((x,i)=>{if(x&&(Object.keys(x.vals).length||x.shown||x.variant))S[i]={vals:x.vals,res:x.res,variant:x.variant,shown:x.shown};});store.set('hand.'+this.o.key,{seed:this.seed,pref:this.pref,S});}
  persist(){clearTimeout(this._pt);this._pt=setTimeout(()=>this.save(),250);}
  isDone(i){const d=this.defs[i];if(!d)return false;const st=this.S[i];if(!st)return false;
    const req=hwAllFields(d).filter(f=>f.req!==false);return req.length>0&&req.every(f=>st.res[f.id]==='ok'||st.res[f.id]==='shown');}
  fieldKnown(i,id){const st=this.S[i];return !!(st&&(st.res[id]==='ok'||st.res[id]==='shown'));}
  refreshDots(){[...this.lesson.dots.children].forEach((d,k)=>d.classList.toggle('done',this.isDone(k)));}
  drawBar(){
    this.bar.innerHTML='';const b=this.bar;
    b.append(h('b',{class:'t'},'Your numbers'),div('hw-nums',this.o.numsHtml(this.P)));
    const r=div('');b.append(r);
    mkBtn(r,'\u21BB New numbers',()=>this.newNumbers());
    mkBtn(r,'Clear my answers',()=>this.rebuild(this.lesson.i));
    const pf=this.o.getPref&&this.o.getPref();
    if(pf&&JSON.stringify(pf)!==JSON.stringify(this.pref)&&this.o.canUsePref&&this.o.canUsePref(pf))mkBtn(r,'Use my slider values',()=>{this.pref=pf;this.rebuild(0);});
  }
  newNumbers(){this.seed=((Math.random()*1e9)|0)||7;this.pref=null;this.rebuild(0);}
  rebuild(goto){
    this.P=this.o.gen(this.seed,this.pref);this.defs=this.o.build(this.P);this.S=[];
    this.lesson.steps.splice(0,this.lesson.steps.length,...this.mkSteps());this.prefDone=true;this.saved=true;this.save();this.drawBar();
    this.lesson.seen=new Set([goto==null?this.lesson.i:goto]);this.lesson.go(goto==null?this.lesson.i:goto);
  }
  enter(){ // called whenever the view opens
    if(!this.prefDone){this.prefDone=true;const pf=this.o.getPref&&this.o.getPref();
      if(pf&&this.o.canUsePref&&this.o.canUsePref(pf)){this.pref=pf;this.P=this.o.gen(this.seed,this.pref);this.defs=this.o.build(this.P);this.S=[];this.lesson.steps.splice(0,this.lesson.steps.length,...this.mkSteps());this.save();}}
    this.drawBar();this.lesson.go(this.lesson.i);
  }
  render(el,i,d){
    const st=this.st(i),self=this;let cur={};
    const holder=div('hw');el.append(holder);
    const mkIn=f=>{
      const im=f.kind==='yn'||f.kind==='numno'?'text':((f.tol||(typeof f.ans==='number'&&!Number.isInteger(f.ans)))?'decimal':'numeric');
      const inp=h('input',{type:'text',class:'hw','data-fid':f.id,'data-step':String(i),size:String(f.w||5),inputmode:im,autocomplete:'off',spellcheck:'false',enterkeyhint:'done','aria-label':String(f.label).replace(/<[^>]+>/g,'')});
      inp.value=st.vals[f.id]||'';const r=st.res[f.id];if(r)inp.classList.add(r);
      inp.addEventListener('input',()=>{st.vals[f.id]=inp.value;delete st.res[f.id];inp.classList.remove('ok','bad','shown');self.persist();});
      inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();check();}});
      cur[f.id]={f,inp};return inp;};
    const fb=div('hw-fb'),worked=div('card hw-worked'),afterEl=div('hw-after'),hintEl=div('hw-hint card');
    const showAfter=()=>{const done=self.isDone(i);afterEl.style.display=done&&d.after?'':'none';afterEl.innerHTML=done&&d.after?d.after:'';if(done)glossify(afterEl);};
    function build(){
      holder.innerHTML='';cur={};
      const vr=d.variants?d.variants[st.variant]:null;
      if(d.variants){mkSeg(holder,d.variants.map((v,k)=>[k,v.label]),st.variant,k=>{st.variant=k;st.shown=false;build();});}
      if(vr){const t=div('lesson-text',vr.intro);holder.append(t);glossify(t);}
      for(const f of d.fields||[]){const row=div('hw-row');row.append(h('label',{},f.label),mkIn(f));holder.append(row);}
      const grids=vr?(vr.grids||(vr.grid?[vr.grid]:[])):(d.grids||(d.grid?[d.grid]:[]));
      for(const grid of grids){
        if(grid.title)holder.append(h('b',{class:'hw-gt',html:grid.title}));
        if(grid.legend){const lg=div('hw-legend',grid.legend);holder.append(lg);glossify(lg);}
        const t=h('table',{class:'t hw-grid'});t.append(h('tr',{},grid.head.map(x=>h('th',{html:x}))));
        for(const row of grid.rows){t.append(h('tr',{class:row.cls||''},row.map(c=>{const td=h('td');if(c&&c.f)td.append(mkIn(c.f));else if(c&&c.html!==undefined){td.innerHTML=c.html;if(c.span>1)td.colSpan=c.span;td.style.textAlign='right';}else td.innerHTML=c;return td;})));}
        const wrap=div('tblwrap hw-tw');wrap.append(t);holder.append(wrap);}
      const br=div('hw-btns');holder.append(br);
      mkBtn(br,'Check \u2713',check,'pri');
      mkBtn(br,'Show me',show);
      mkBtn(br,st.hint?'Hide hint':'\uD83D\uDCA1 Hint',()=>{st.hint=!st.hint;build();});
      holder.append(fb);
      if(st.hint){hintEl.innerHTML='';hintEl.append(h('b',{class:'t'},'Hint'),div('',d.tip||'Take it one small calculation at a time.'));
        for(const hp of d.helpers||[])hintEl.append(hwHelper(hp));holder.append(hintEl);}
      if(st.shown){worked.innerHTML='<b class="t">Worked out</b>'+(vr?vr.show:d.show);holder.append(worked);}
      holder.append(afterEl);showAfter();
    }
    function check(){
      const get=id=>{const e=cur[id];return e?hwNum(e.inp.value):NaN;};
      const bad=[];let empty=0,ok=0;
      for(const id in cur){const {f,inp}=cur[id];const r=hwJudge(f,inp.value,get);
        inp.classList.remove('ok','bad','shown');
        if(r.empty){if(f.req!==false)empty++;delete st.res[id];continue;}
        if(r.ok){st.res[id]='ok';inp.classList.add('ok');ok++;}else{st.res[id]='bad';inp.classList.add('bad');bad.push([f,r.msg]);}}
      fb.className='hw-fb';
      if(bad.length){fb.classList.add('no');fb.innerHTML=bad.slice(0,3).map(([f,m])=>`<div><b>${String(f.label).replace(/</g,'&lt;')}</b> ${m}</div>`).join('')+(bad.length>3?`<div class="dim">\u2026and ${bad.length-3} more to recheck.</div>`:'')+'<div class="dim">Fix it and press Check again, or use \u201CShow me\u201D.</div>';}
      else if(empty||!ok){fb.classList.add('part');fb.innerHTML=ok?`\u2713 Everything you typed is correct. ${empty} box${empty>1?'es are':' is'} still empty.`:'Type your answer in the box, then press Check.';}
      else{fb.classList.add('ok');fb.innerHTML=['\u2713 Correct! Nice work.','\u2713 Yes, that is right.','\u2713 All correct. You did it by hand!'][i%3]+(i<self.defs.length-1?' Press Next.':'');}
      showAfter();self.refreshDots();self.persist();self.o.onChange&&self.o.onChange(self);
    }
    function show(){
      for(const id in cur){const {f}=cur[id];if(st.res[id]!=='ok'){st.vals[f.id]=hwAnsStr(f);st.res[f.id]='shown';}}
      st.shown=true;build();fb.className='hw-fb part';fb.textContent='Here is the worked arithmetic. Try the next one yourself!';self.refreshDots();self.persist();self.o.onChange&&self.o.onChange(self);
    }
    build();
  }
}

