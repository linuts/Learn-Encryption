import {
  V,
  applyU,
  combo,
  coordsReal,
  dhDlog,
  dhIsGen,
  dhPow,
  dhPowers,
  dhRepMul,
  dhRoots,
  ecAddFp,
  fpBestGenerator,
  fpOrderOf,
  fpSingular,
  gcd,
  hamDecode,
  hamEncode,
  hamSyndrome,
  hamSyndromeBits,
  mat2Det,
  mat2InvUni,
  mod,
  modinv,
  modpowBig,
  mulberry32,
} from './math.js';

// ==HAND-BEGIN==
/* ================= "By hand" worksheets: problem generators, step definitions, answer checker (pure, no DOM) ================= */
export const hwF2=v=>(Math.abs(v)<5e-3?0:v).toFixed(2);
export const hwIsPrime=n=>{if(n<2)return false;for(let i=2;i*i<=n;i++)if(n%i===0)return false;return true;};
export const hwPick=(rng,arr)=>arr[Math.floor(rng()*arr.length)];
export const hwEq=(...lines)=>`<div class="eq">${lines.join('<br>')}</div>`;
export const hwS=n=>String(n<0?'\u2212'+(-n):n);                 // pretty minus
export function hwNum(s){s=String(s==null?'':s).trim().replace(/\u2212/g,'-').replace(/,/g,'.');return /^[+-]?\d+(\.\d+)?$/.test(s)?parseFloat(s):NaN;}
export function hwYN(s){s=String(s==null?'':s).trim();if(/^(y|yes|true)$/i.test(s))return true;if(/^(n|no|false)$/i.test(s))return false;return null;}
export function hwAnsStr(f){const k=f.kind||'num';if(k==='yn')return f.ans?'yes':'no';if(k==='numno'&&f.ans===null)return 'no';return Number.isInteger(f.ans)?String(f.ans):f.ans.toFixed(2);}
/* judge one field. f = {kind:'num'|'yn'|'numno', ans, tol, hints:[(v,get)=>msg|null], generic}. get(id) = number typed in another field (NaN if none). */
export function hwJudge(f,raw,get){
  raw=String(raw==null?'':raw).trim();get=get||(()=>NaN);
  if(raw==='')return {empty:true,ok:false,msg:''};
  const kind=f.kind||'num';
  if(kind==='yn'){const v=hwYN(raw);if(v===null)return {ok:false,msg:'Type yes or no.'};
    return v===f.ans?{ok:true}:{ok:false,msg:(f.hint&&f.hint(v,get))||f.generic||'Not quite. Look at the two numbers again and compare them.'};}
  let v;
  if(kind==='numno'&&hwYN(raw)===false)v=null;else v=hwNum(raw);
  if(v!==null&&Number.isNaN(v))return {ok:false,msg:'Type a number (digits only, with a minus sign if needed).'};
  if(kind==='numno'){
    if(v===null)return f.ans===null?{ok:true}:{ok:false,msg:f.yesMsg||'It does divide evenly. Do the division again.'};
    if(f.ans===null)return {ok:false,msg:f.noMsg||'That one does not divide evenly, so there is no whole-number answer. Type "no".'};
  }
  if(Math.abs(v-f.ans)<=(f.tol||0)+1e-9)return {ok:true};
  for(const hf of f.hints||[]){const m=hf(v,get);if(m)return {ok:false,msg:m};}
  return {ok:false,msg:f.generic||'Not quite. Redo that calculation slowly, or open the hint for a scratchpad.'};
}
export const hwAllFields=d=>{const out=[...(d.fields||[])];const g=r=>r.forEach(row=>row.forEach(c=>{if(c&&c.f)out.push(c.f);}));
  if(d.grid)g(d.grid.rows);if(d.grids)d.grids.forEach(x=>g(x.rows));
  if(d.variants)d.variants.forEach(v=>{if(v.grid)g(v.grid.rows);if(v.grids)v.grids.forEach(x=>g(x.rows));});return out;};
/* common hint makers */
export const hNoReduce=(raw,m,what)=>v=>(v===raw&&raw>=m)?`${raw} is right so far, but it is not reduced yet${what?' ('+what+')':''}. ${hwRemMsg(raw,m)}`:null;
export const hNeg=(raw,m)=>v=>(v===raw&&raw<0)?`${raw} is negative. Add ${m} until the answer is between 0 and ${m-1}.`:null;
export const F=(id,label,ans,o)=>Object.assign({id,label,ans,kind:'num'},o||{});

/* ---------- RSA ---------- */
export function hwModTrace(base,exp,N){ // right-to-left repeated squaring. rows[i]: sq = base^(2^i) mod N, run = product so far (mod N)
  const bits=exp.toString(2).split('').reverse().map(Number);let sq=mod(base,N),run=1;const rows=[];
  for(let i=0;i<bits.length;i++){if(i>0)sq=mod(sq*sq,N);const prevRun=run;if(bits[i])run=mod(run*sq,N);rows.push({i,bit:bits[i],sq,prevSq:i?rows[i-1].sq:null,prevRun,run});}
  return {rows,result:run};
}
export function hwEuclid(a,b){const steps=[];while(b){const q=Math.floor(a/b),r=a-q*b;steps.push({a,b,q,r});a=b;b=r;}return {g:a,steps};}

/* ---------- calculator-only helpers (shared by every worksheet) ---------- */
export const hwRemMsg=(x,m)=>{const q=Math.floor(x/m);return `Calculator: ${x} \u00F7 ${m} = ${(x/m).toFixed(3)}\u2026 \u2192 keep the whole part q = ${q} \u2192 q \u00D7 b = ${q} \u00D7 ${m} = ${q*m} \u2192 r = ${x} \u2212 ${q*m} = the remainder.`;};
export const hwRemHint=(raw,m,what)=>v=>{if(v===raw&&raw>=m)return `${raw} is right so far, but it is not reduced yet${what?' ('+what+')':''}. ${hwRemMsg(raw,m)}`;
  if(raw>=0&&v>=m&&Number.isInteger(v))return `A remainder after dividing by ${m} is always smaller than ${m}. ${hwRemMsg(raw,m)}`;
  if(raw<0)return `${raw} is negative: add ${m} until it is between 0 and ${m-1}.`;return null;};
export const hwRemShow=(x,m)=>{const q=Math.floor(x/m);return `${x} \u00F7 ${m} = ${(x/m).toFixed(3)}\u2026, q = ${q}, q \u00D7 b = ${q} \u00D7 ${m} = ${q*m}, r = ${x} \u2212 ${q*m} = ${x-q*m}`;};
/* Textbook Euclid table, columns a, b, q, r: every row says a = q x b + r. Next row: a <- b, b <- r. gcd = last non-zero r.
   With o.ext the Bezout columns s, t are added (r = s*a0 + t*b0 on every row) and the table ends with the inverse of b0 mod a0 and a check. */
export function hwEuTable(a0,b0,pre,o){o=o||{};const e=hwEuclid(a0,b0).steps,n=e.length,ext=!!o.ext,rq=o.req;
  const co=[{r:a0,s:1,t:0},{r:b0,s:0,t:1}];e.forEach((st,i)=>{const A=co[i],B=co[i+1];co.push({r:st.r,s:A.s-st.q*B.s,t:A.t-st.q*B.t});});
  const head=ext?['a','b','q','r','s','t']:['a','b','q','r'],cols=head.length,rows=[];
  const pad=(label,f)=>[{html:label,span:cols-1},{f}];
  const g=co[n].r,inv=(ext&&g===1)?mod(co[n].t,a0):null;
  if(ext){rows.push(['\u2014','\u2014','\u2014',String(a0),'1','0']);rows.push(['\u2014','\u2014','\u2014',String(b0),'0','1']);}
  e.forEach((st,i)=>{
    const cp=(id,lbl,ans,from)=>({f:F(pre+id+i,`row ${i+1}: ${lbl}`,ans,{w:4,req:rq,hints:[v=>`Copy it: ${from}.`]})});
    const cells=[i||ext?cp('a','a',st.a,ext?`a is the r from two rows up`:`a is the previous row's b`):String(st.a),
      i||ext?cp('b','b',st.b,ext?`b is the r from the row just above`:`b is the previous row's r`):String(st.b),
      {f:F(pre+'q'+i,`row ${i+1}: q`,st.q,{w:4,req:rq,hints:[v=>Math.round(st.a/st.b)===v&&v!==st.q?`You rounded up. Keep only the whole part: ${st.a} \u00F7 ${st.b} = ${(st.a/st.b).toFixed(3)}\u2026, so q = ${st.q}.`:null,
        v=>!Number.isInteger(v)?`q is a whole number. ${st.a} \u00F7 ${st.b} = ${(st.a/st.b).toFixed(3)}\u2026: drop the decimals.`:null,v=>`q = whole part of a \u00F7 b = ${st.a} \u00F7 ${st.b} = ${(st.a/st.b).toFixed(3)}\u2026`]})},
      {f:F(pre+'r'+i,`row ${i+1}: r`,st.r,{w:4,req:rq,hints:[v=>v>=st.b?`r must be smaller than b = ${st.b}. If it is not, q was too small.`:null,v=>v<0?'r came out negative: q was too big.':null,v=>`q \u00D7 b = ${st.q} \u00D7 ${st.b} = ${st.q*st.b}, then r = ${st.a} \u2212 ${st.q*st.b}.`]})}];
    if(ext){const C=co[i+2],A=co[i],B=co[i+1];
      if(i<=n-2){for(const k of ['s','t'])cells.push({f:F(pre+k+i,`row ${i+1}: ${k}`,C[k],{w:4,req:rq,hints:[v=>v===A[k]+st.q*B[k]?`Sign slip: it is a minus. ${k} = (${k} two rows up) \u2212 q \u00D7 (${k} one row up).`:null,v=>`${k} = (${k} two rows up) \u2212 q \u00D7 (${k} one row up) = ${A[k]} \u2212 ${st.q} \u00D7 (${B[k]}). First q \u00D7 (${B[k]}) = ${st.q*B[k]}, then subtract.`]})});}
      else cells.push('\u2014','\u2014');}
    rows.push(cells);});
  const show=e.map((st,i)=>`row ${i+1}: ${st.a} = ${st.q} \u00D7 ${st.b} + ${st.r}   (q \u00D7 b = ${st.q*st.b}, r = ${st.a} \u2212 ${st.q*st.b})`+(ext&&i<=n-2?`;  s = ${co[i+2].s}, t = ${co[i+2].t}`:''));
  if(o.gcdId)rows.push(pad('<b>gcd</b> = the last non-zero r',F(o.gcdId,`gcd(${b0}, ${a0}) =`,g,{w:4,req:rq,hints:[v=>g>1&&v===1?'The gcd is the last NON-ZERO r in the table (the r just above the 0), not 1.':null,v=>v===0?'0 is the last r; the gcd is the one just above it.':null,v=>'Look at the r column: the last number before the 0 is the gcd.']})));
  if(ext&&inv!=null){const T=co[n].t;
    rows.push(pad(`<b>inverse</b> of ${b0} mod ${a0} = t of the row where r = 1 (add ${a0} if t is negative)`,F(o.invId||pre+'inv',`inverse of ${b0} mod ${a0}`,inv,{w:4,req:rq,hints:[v=>v===T&&T<0?`t is ${T}, negative. Add ${a0} to get a number between 0 and ${a0-1}.`:null,v=>`Take t from the row where r = 1: t = ${T}${T<0?`, then add ${a0}`:''}.`]})));
    rows.push(pad(`check: ${b0} \u00D7 inverse`,F(pre+'chk',`check: ${b0} \u00D7 ${inv}`,b0*inv,{w:5,req:rq,hints:[v=>`Just multiply ${b0} \u00D7 your inverse ${inv}.`]})));
    rows.push(pad(`check: divide by ${a0}, remainder`,F(pre+'chm',`check: that mod ${a0}`,1,{w:3,req:rq,hints:[()=>hwRemMsg(b0*inv,a0)]})));
    show.push(`inverse = t = ${T}${T<0?' + '+a0+' = '+inv:''}`,`check: ${b0} \u00D7 ${inv} = ${b0*inv} = ${(b0*inv-1)/a0} \u00D7 ${a0} + 1`);}
  (o.extra||[]).forEach(r=>{r=r.slice();while(r.length<cols)r.splice(r.length-1,0,'');rows.push(r);});
  const legend=`Each row says <b>a = q \u00D7 b + r</b>: <b>a</b> = the bigger number, <b>b</b> = the smaller, <b>q</b> = whole part of a \u00F7 b, <b>r</b> = a \u2212 q \u00D7 b. Next row: a \u2190 b, b \u2190 r. Stop when r = 0; the gcd is the last non-zero r.`+
    (ext?` <b>s, t</b>: every r equals s \u00D7 ${a0} + t \u00D7 ${b0}. The first two lines are ${a0} = 1\u00D7${a0} + 0\u00D7${b0} and ${b0} = 0\u00D7${a0} + 1\u00D7${b0}. For each new row: s = (s two rows up) \u2212 q \u00D7 (s one row up), and t the same way.`:'');
  return {grid:{title:o.title,legend,head,rows},g,steps:e,inv,co,show};}
export function hwGoodEs(p,q){const phi=(p-1)*(q-1),lam=phi/gcd(p-1,q-1);   // avoid degenerate e (m^e = m for every m, or d = e)
  return [3,5,7,11,13,17,19].filter(x=>x<phi&&gcd(x,phi)===1&&(x-1)%lam!==0&&modinv(x,phi)!==x);}
export function hwRsa(seed,pref){
  const rng=mulberry32((seed|0)||1);
  const okPQ=(a,b)=>Number.isInteger(a)&&Number.isInteger(b)&&hwIsPrime(a)&&hwIsPrime(b)&&a!==b&&a>=3&&b>=3&&a<=23&&b<=23&&a*b>=33&&a*b<=230&&hwGoodEs(a,b).length>0;
  let p,q;
  if(pref&&okPQ(pref.p,pref.q)){p=pref.p;q=pref.q;}
  else{const POOL=[3,5,7,11,13,17,19];for(let t=0;t<500;t++){p=hwPick(rng,POOL);q=hwPick(rng,POOL);if(okPQ(p,q)&&p*q<=221)break;}}
  const N=p*q,phi=(p-1)*(q-1);
  const goods=hwGoodEs(p,q);
  const e=hwPick(rng,goods);
  let bads=[3,5,7,9,11,13,15,17,19,21].filter(x=>x<phi&&gcd(x,phi)>1&&x!==e);if(!bads.length)bads=[4,6,8].filter(x=>x<phi&&x!==e);
  const bad=hwPick(rng,bads);
  const cOf=x=>Number(modpowBig(x,e,N));
  let m=null;if(pref&&Number.isInteger(pref.m)&&pref.m>=2&&pref.m<=N-2&&gcd(pref.m,N)===1&&cOf(pref.m)!==pref.m)m=pref.m;
  for(let t=0;t<2000&&m==null;t++){const c=2+Math.floor(rng()*(N-3));if(gcd(c,N)===1&&cOf(c)!==c)m=c;}
  const gB=hwEuclid(phi,bad),gE=hwEuclid(phi,e);
  let k=1;while((k*phi+1)%e!==0)k++;
  const mult=[];for(let j=1;j<=k;j++){const val=j*phi+1;mult.push({k:j,val,quot:val%e===0?val/e:null,rem:val%e});}
  const d=(k*phi+1)/e;
  // extended Euclid table:  r_i = t_i * e (mod phi)
  const eu=[];{let r0=phi,t0=0,r1=e,t1=1;while(r1!==1){const q2=Math.floor(r0/r1),r2=r0-q2*r1,t2=t0-q2*t1;eu.push({q:q2,r:r2,t:t2,r0,t0,r1,t1});r0=r1;t0=t1;r1=r2;t1=t2;}
    eu.t=t1;eu.d=mod(t1,phi);}
  const enc=hwModTrace(m,e,N),c=enc.result,dec=hwModTrace(c,d,N);
  return {p,q,N,phi,e,bad,gB,gE,k,mult,eu,d,m,enc,c,dec};
}
export function hwRsaSteps(P){
  const {p,q,N,phi,e,bad,d,m,c}=P;
  const trace=(tr,base,exp,what,pre)=>{ // fill-in grid for repeated squaring
    const rows=tr.rows.map(r=>{
      const sq=r.i===0?`${base}`:{f:F(pre+'s'+r.i,`${what} step ${r.i}`,r.sq,{w:5,hints:[
        v=>v===r.prevSq*r.prevSq&&v>=N?`${v} is the plain square of ${r.prevSq}. Now reduce it: divide by ${N} and keep the remainder.`:null,
        v=>v===2*r.prevSq?`Squaring means ${r.prevSq} \u00D7 ${r.prevSq}, not ${r.prevSq} \u00D7 2.`:null,
        v=>v>=N?`The answer must be smaller than N = ${N}. Divide by ${N} and keep the remainder.`:null,
        v=>mod(r.prevSq*r.prevSq,N)===mod(v,N)?null:`${r.prevSq} \u00D7 ${r.prevSq} = ${r.prevSq*r.prevSq}. Now find its remainder when divided by ${N}.`]})};
      const run=r.i===0?(r.bit?`${r.run}`:'\u2014'):(r.bit?{f:F(pre+'r'+r.i,`${what} product ${r.i}`,r.run,{w:5,hints:[
        v=>v===r.prevRun*r.sq&&v>=N?`${v} = ${r.prevRun} \u00D7 ${r.sq}, but it is not reduced. Divide by ${N} and keep the remainder.`:null,
        v=>v>=N?`The answer must be smaller than N = ${N}. Divide by ${N} and keep the remainder.`:null,
        v=>mod(r.prevRun*r.sq,N)===mod(v,N)?null:`Multiply the running product ${r.prevRun} by this row's square ${r.sq}: ${r.prevRun*r.sq}. Then reduce mod ${N}.`]})}:'\u2014 (bit is 0: skip)');
      return [String(r.i),String(r.bit),sq,run];});
    return {head:['i','bit of '+(what==='enc'?'e':'d'),`${base}^(2^i) mod ${N}`,'running product mod '+N],rows};
  };
  const traceShow=(tr,base,exp)=>hwEq(`${exp} in binary is ${exp.toString(2)}  (read the bits from the right)`,...tr.rows.map(r=>
      (r.i===0?`i=0: ${base}^1 = ${base}`:`i=${r.i}: ${r.prevSq}\u00B2 = ${r.prevSq*r.prevSq} \u2192 mod ${N} = ${r.sq}`)+(r.bit?`   bit 1: ${r.prevRun} \u00D7 ${r.sq} = ${r.prevRun*r.sq} \u2192 mod ${N} = ${r.run}`:'   bit 0: skip')))+`<div>The last number in the last column is the answer: <b>${tr.result}</b>.</div>`;
  const binHalve=n=>{const r=[];while(n>0){r.push(`${n}\u00F72 \u2192 remainder ${n%2}`);n=Math.floor(n/2);}return r.join(', ');};
  const euShow=(g,a)=>g.steps.map(s=>`${s.a} = ${s.q} \u00D7 ${s.b} + ${s.r}`).join('<br>')+`<br>last non-zero remainder: <b>${g.g}</b>`;
  const dFieldHint=v=>mod(e*v,phi)!==1?`Test it: e \u00D7 d = ${e} \u00D7 ${v} = ${e*v}. Divide by \u03C6 = ${phi}: the remainder is ${mod(e*v,phi)}, but it must be 1.`:null;
  // variants for finding d
  const multRows=P.mult.map(r=>[String(r.k),{f:F('mv'+r.k,`k=${r.k}: k\u00D7\u03C6+1`,r.val,{w:5,req:false,hints:[
      v=>v===r.k*phi?`You forgot the +1. Compute ${r.k} \u00D7 ${phi} first, then add 1.`:null,
      v=>v===r.k*(phi+1)?`Multiply k by \u03C6 first (${r.k} \u00D7 ${phi}), then add 1 once.`:null]})},
    {f:F('mq'+r.k,`k=${r.k}: ${r.val} \u00F7 ${e}`,r.quot,{w:5,req:false,kind:'numno',
      noMsg:`${r.val} \u00F7 ${e} leaves remainder ${r.rem}, so it does not divide evenly. Type "no".`,yesMsg:`${r.val} \u00F7 ${e} = ${r.quot} exactly. It divides evenly!`,
      hints:[]})}]);
  const EX4=hwEuTable(phi,e,'ex',{ext:true,req:false,title:`Extended Euclid table: a = ${phi}, b = ${e}`});
  const dField=F('d','d =',d,{w:5,hints:[dFieldHint,v=>v===P.eu.t&&P.eu.t<0?`Last t is ${P.eu.t}, negative. Add \u03C6 = ${phi} to get a number between 0 and ${phi-1}.`:null]});
  const steps=[];
  steps.push({id:'N',title:'1. Multiply the primes: N',text:`<p>You are the key owner. You chose two small primes: <b>p = ${p}</b> and <b>q = ${q}</b>. The lock number is <b>N = p \u00D7 q</b>.</p>`,
    why:'N is half of your public key. Everybody sees N, nobody should be able to split it back into p and q.',
    fields:[F('N','N = p \u00D7 q =',N,{hints:[v=>v===p+q?'That is p + q. We need to multiply: p \u00D7 q.':null,v=>v===(p-1)*(q-1)?'That is \u03C6, which comes next. For N just multiply p \u00D7 q.':null,v=>v===N-1||v===N+1?'So close! Check your multiplication again.':null]})],
    tip:`Multiply ${p} \u00D7 ${q}. Break it up if you like: ${p} \u00D7 ${q} = ${p} \u00D7 ${Math.floor(q/2)*2} + ${p} \u00D7 ${q%2}\u2026 or add ${p} up ${q} times.`,
    show:hwEq(`${p} \u00D7 ${q} = ${N}`)});
  steps.push({id:'phi',title:'2. The helper number \u03C6',text:`<p><b>\u03C6</b> (say \u201Cphi\u201D) is a secret helper number. Only someone who knows p and q can compute it: <b>\u03C6 = (p \u2212 1) \u00D7 (q \u2212 1)</b>.</p>`,
    why:'\u03C6 is what lets the owner find the private number d. An outsider would have to factor N first.',
    fields:[F('phi','\u03C6 = (p\u22121) \u00D7 (q\u22121) =',phi,{hints:[v=>v===N?'That is N. \u03C6 uses p \u2212 1 and q \u2212 1.':null,v=>v===(p-1)+(q-1)?'You added. \u03C6 is a product: (p \u2212 1) \u00D7 (q \u2212 1).':null,v=>(v===(p-1)*q||v===p*(q-1))?'You subtracted 1 from only one of the primes. Subtract 1 from both.':null,v=>v===N-1?'N \u2212 1 is not \u03C6. Use (p \u2212 1) \u00D7 (q \u2212 1).':null]})],
    tip:`First write p \u2212 1 = ${p-1} and q \u2212 1 = ${q-1}, then multiply them.`,helpers:[],
    show:hwEq(`(${p} \u2212 1) \u00D7 (${q} \u2212 1) = ${p-1} \u00D7 ${q-1} = ${phi}`)});
  const gtab=(X,Y,pre,idg,title)=>hwEuTable(X,Y,pre,{title,req:true,gcdId:idg});
  const tB=gtab(phi,bad,'gb','gB',`Candidate ${bad}: Euclid table for gcd(${bad}, ${phi})`),tE=gtab(phi,e,'ge','gE',`Candidate ${e}: Euclid table for gcd(${e}, ${phi})`);
  steps.push({id:'e',title:'3. Choose e (gcd check)',text:`<p class="callback">Euclid\u2019s table (columns a, b, q, r) is taught on the <a href="#clock-lesson-8">Clock tab</a>, with its <a href="#clock-hand">By hand</a> sheet. You use the same table here.</p><p>The public number <b>e</b> must share no common factor with \u03C6 = ${phi}. We test that with the <b>greatest common divisor</b> (<b>gcd</b>): the biggest number that divides both. We need <b>gcd(e, \u03C6) = 1</b>.</p><p>You do not need to know any tricks. <b>Euclid's table</b> finds the gcd using only divide, multiply and subtract on a calculator. Try two candidates. The first one, <b>${bad}</b>, is a bad idea. The second, <b>${e}</b>, is the one we will keep.</p>`,
    why:'If e shares a factor with \u03C6, there is no private number d, so the lock could never be opened.',
    grids:[tB.grid,tE.grid],fields:[],
    tip:`Each row: divide a by b on the calculator and keep only the whole part (that is q). Multiply q \u00D7 b, then subtract: r = a \u2212 q \u00D7 b. The next row starts with a = old b and b = old r. When r = 0, the last non-zero r is the gcd.`,helpers:[{t:'mod',n:phi},{t:'gcd'}],
    after:`<p>gcd(${bad}, ${phi}) = ${P.gB.g} is bigger than 1, so ${bad} is out. gcd(${e}, ${phi}) = 1, so <b>e = ${e}</b> works. Public key: <b>(N, e) = (${N}, ${e})</b>.</p>`,
    show:hwEq(`gcd(${bad}, ${phi}):`,euShow(P.gB),'','gcd('+e+', '+phi+'):',euShow(P.gE))+`<p>${bad} is rejected (gcd ${P.gB.g}). Keep e = ${e}.</p>`});
  steps.push({id:'d',title:'4. Find the private number d',text:`<p class="callback">The extended table (columns a, b, q, r, s, t) is taught on the <a href="#clock-lesson-8">Clock tab</a>, with its <a href="#clock-hand">By hand</a> sheet. You use the same table here.</p><p><b>d</b> is the secret number with <b>(e \u00D7 d) mod \u03C6 = 1</b>, that is: e \u00D7 d leaves remainder 1 when divided by \u03C6 = ${phi}. Here e = ${e}.</p><p>Two ways to find it. Pick one, they give the same d.</p>`,
    why:'d is the private key. Whoever knows d can unlock; computing it needs \u03C6, and \u03C6 needs p and q.',
    variants:[
      {id:'mult',label:'Try multiples',intro:`<p>Method A: try k = 1, 2, 3 \u2026 in <b>k \u00D7 \u03C6 + 1</b>. Stop at the first number that divides evenly by e = ${e}. That quotient is d.</p>`,
        grid:{head:['k','k\u00D7\u03C6 + 1',`\u00F7 ${e}  (or \u201Cno\u201D)`],rows:multRows},
        show:hwEq(...P.mult.map(r=>`k=${r.k}: ${r.k} \u00D7 ${phi} + 1 = ${r.val};  ${r.val} \u00F7 ${e} = ${r.quot!==null?r.quot+' \u2714':'no (remainder '+r.rem+')'}`),`d = ${d}`)},
      {id:'euc',label:'Extended Euclid (s, t)',intro:`<p>Method B: no guessing. One table does it all: the Euclid table for a = \u03C6 = ${phi} and b = e = ${e}, plus two extra columns <b>s</b> and <b>t</b>. Every r in the table equals s \u00D7 ${phi} + t \u00D7 ${e}. When r reaches 1, that row's <b>t</b> is the inverse of e (add \u03C6 if it is negative), which is d. Finish with the check rows.</p>`,
        grids:[EX4.grid],
        show:hwEq(...EX4.show)}],
    fields:[dField],
    tip:`Check any d you try: e \u00D7 d divided by \u03C6 must leave remainder 1 (multiply on the calculator, divide by \u03C6, keep the whole part q, then e \u00D7 d \u2212 q \u00D7 \u03C6).`,helpers:[{t:'mod',n:phi},{t:'gcd'}],
    after:`<p>Check: ${e} \u00D7 ${d} = ${e*d} = ${(e*d-1)/phi} \u00D7 ${phi} + 1. \u2714 Private key: <b>d = ${d}</b>.</p>`});
  steps.push({id:'enc',title:`5. Lock the message (m = ${m})`,text:`<p>Your friend wants to send the secret number <b>m = ${m}</b> (any number below N). The locked message is <b>c = m<sup>e</sup> mod N</b> = ${m}<sup>${e}</sup> mod ${N}.</p><p>Do not compute ${m}<sup>${e}</sup> directly, it is huge. Use <b>repeated squaring</b>: square again and again, reduce mod ${N} every time, and multiply together only the rows whose bit of e = ${e} (binary ${e.toString(2)}) is 1.</p><p class="callback">Binary, square and multiply, and the calculator remainder are taught on the <a href="#clock-lesson-6">Clock tab</a>. Here e = ${e} is <b>${e.toString(2)}</b> in binary (halving: ${binHalve(e)}).</p>`,
    why:'Real RSA does exactly this, with 600-digit numbers. Reducing mod N at every step keeps numbers small.',
    grid:trace(P.enc,m,e,'enc','e'),fields:[],tip:`Square the number above, then take the remainder after dividing by N = ${N}. Row 0 is ready for you.`,helpers:[{t:'mod',n:N},{t:'bin',n:e}],
    after:`<p>Locked message: <b>c = ${c}</b>. Anyone may see N, e and c.</p>`,show:traceShow(P.enc,m,e)});
  steps.push({id:'dec',title:`6. Unlock it with d (c = ${c})`,text:`<p>Now you, the owner, unlock: <b>m = c<sup>d</sup> mod N</b> = ${c}<sup>${d}</sup> mod ${N}. Same table, bigger exponent. Halve d = ${d} again and again (${binHalve(d)}) and read the remainders from the bottom up: <b>${d.toString(2)}</b>.</p>`,
    why:'Only the owner knows d, so only the owner can do this.',
    grid:trace(P.dec,c,d,'dec','d'),fields:[],tip:`Same method as step 5, but the starting number is c = ${c} and the bits come from d = ${d}.`,helpers:[{t:'mod',n:N},{t:'bin',n:d}],show:traceShow(P.dec,c,d)});
  steps.push({id:'back',title:'7. Did you get m back?',text:`<p>Write down the number your table ended with. Compare it with the message you started with (m = ${m}).</p>`,
    why:'If they match, you have done a full RSA round trip with pencil and paper.',
    fields:[F('mb','Your unlocked number =',m,{hints:[v=>v===c?'That is the locked number c. Use the last number of the step 6 table.':null]}),
            F('same',`Same as the original m = ${m}?`,true,{kind:'yn',w:4,hint:()=>'Compare your unlocked number with the message m again. If they differ, one of the tables above has a slip.'})],
    tip:'If it does not match, go back to step 5 or 6 and use \u201CShow me\u201D to compare row by row.',
    after:`<p><b>Done.</b> You locked and unlocked ${m} with N = ${N}, e = ${e}, d = ${d}. With p and q this small anyone can factor N = ${N} in seconds. Real keys use primes with hundreds of digits.</p>`,
    show:hwEq(`${c}^${d} mod ${N} = ${m}`,'It is the same as the original message: yes.')});
  return steps;
}

/* ---------- Elliptic curves ---------- */
export const hwOnCurve=(x,y,a,b,p)=>mod(y*y,p)===mod(x*x*x+a*x+b,p);
export function hwEccAddDetail(P,Q,a,p){
  const dy=mod(Q[1]-P[1],p),dx=mod(Q[0]-P[0],p),inv=modinv(dx,p),s=mod(dy*inv,p),x3=mod(s*s-P[0]-Q[0],p),y3=mod(s*(P[0]-x3)-P[1],p);
  return {dy,dx,inv,s,x3,y3};
}
export function hwEccDblDetail(P,a,p){
  const num=mod(3*P[0]*P[0]+a,p),den=mod(2*P[1],p),inv=modinv(den,p),s=mod(num*inv,p),x3=mod(s*s-2*P[0],p),y3=mod(s*(P[0]-x3)-P[1],p);
  return {num,den,inv,s,x3,y3};
}
export function hwEcc(seed,pref){
  const rng=mulberry32((seed|0)||1);
  let a=2,b=2,p=17,G=[5,1];
  if(pref&&Number.isInteger(pref.p)&&Number.isInteger(pref.a)&&Number.isInteger(pref.b)&&pref.p>=11&&pref.p<=23&&hwIsPrime(pref.p)&&!fpSingular(mod(pref.a,pref.p),mod(pref.b,pref.p),pref.p)){
    const aa=mod(pref.a,pref.p),bb=mod(pref.b,pref.p),g=fpBestGenerator(aa,bb,pref.p);
    if(g.G&&g.order>=9){a=aa;b=bb;p=pref.p;G=g.G;}
  }
  const n=fpOrderOf(G,a,p,2*p+4);
  const mult=[null,G];for(let j=2;j<n;j++)mult.push(ecAddFp(mult[j-1],G,a,p));   // mult[j] = j*G, j=1..n-1
  const pairs=[];for(let i=1;i<n;i++)for(let j=1;j<n;j++)if(i!==j&&(i+j)%n!==0)pairs.push([i,j]);
  const [i1,j1]=hwPick(rng,pairs);const Pp=mult[i1],Qq=mult[j1],R=ecAddFp(Pp,Qq,a,p);
  const dbls=[];for(let i=1;i<n;i++)if(mult[i][1]!==0)dbls.push(i);
  const i2=hwPick(rng,dbls),D=mult[i2],D2=ecAddFp(D,D,a,p);
  const A=hwPick(rng,mult.slice(1));
  let Bx=hwPick(rng,mult.slice(1))[0],By=0;for(let t=0;t<200;t++){By=mod(hwPick(rng,mult.slice(1))[1]+1+Math.floor(rng()*(p-2)),p);if(!hwOnCurve(Bx,By,a,b,p))break;}
  const offOnFirst=rng()<0.5;
  const ab=hwPick(rng,[[2,2],[2,3],[3,2]]);
  return {a,b,p,G,n,mult,i1,j1,P:Pp,Q:Qq,R,add:hwEccAddDetail(Pp,Qq,a,p),i2,D,D2,dbl:hwEccDblDetail(D,a,p),Aon:A,Boff:[Bx,By],offOnFirst,ka:ab[0],kb:ab[1],K:6};
}
export function hwEccSteps(P){
  const {a,b,p,G,n,mult,K}=P;const pt=q=>`(${q[0]}, ${q[1]})`;
  const cv=`y\u00B2 = x\u00B3 ${a?'+ '+a+'x ':''}+ ${b}  (mod ${p})`;
  const lhs=(x,y)=>mod(y*y,p),rhs=(x)=>mod(x*x*x+a*x+b,p);
  const ptHint=(xid,yid,what)=>(v,get)=>{const o=get(yid==='self'?xid:yid);return null;};
  const modHint=(raw,what)=>[hNoReduce(raw,p,what),hNeg(raw,p)];
  const rowsOn=[];const cand=P.offOnFirst?[['B',P.Boff,false],['A',P.Aon,true]]:[['A',P.Aon,true],['B',P.Boff,false]];
  cand.forEach(([nm,q,on],i)=>{const [x,y]=q;
    rowsOn.push([`${nm} = ${pt(q)}`,{f:F('yy'+i,`y\u00B2 mod ${p} for ${nm}`,lhs(x,y),{w:4,hints:[hNoReduce(y*y,p,`${y}\u00B2 = ${y*y}`),v=>v===y*2?`${y}\u00B2 means ${y} \u00D7 ${y}.`:null]})},
      {f:F('rr'+i,`x\u00B3+${a}x+${b} mod ${p} for ${nm}`,rhs(x),{w:4,hints:[hNoReduce(x*x*x+a*x+b,p,`${x}\u00B3+${a}\u00B7${x}+${b} = ${x*x*x+a*x+b}`),v=>v===x*x*x?`Don't forget the +${a}x and +${b} parts.`:null]})},
      {f:F('on'+i,`Is ${nm} on the curve?`,on,{kind:'yn',w:3,hint:(v,get)=>{const L=get('yy'+i),R=get('rr'+i);return (!Number.isNaN(L)&&!Number.isNaN(R))?(on?`Both sides must be equal for a point on the curve. Yours: ${L} and ${R}. The true values are ${lhs(x,y)} and ${rhs(x)}: equal.`:`The two sides are ${lhs(x,y)} and ${rhs(x)}. They are different, so the point is NOT on the curve.`):'Compare the two columns: equal means on the curve.';}})}]);});
  const AD=P.add,DD=P.dbl,[x1,y1]=P.P,[x2,y2]=P.Q;
  const slopeHints=(num,den,inv,s,numLbl,denLbl)=>({
    num:[hNeg(numLbl,p),hNoReduce(numLbl,p)],den:[hNeg(denLbl,p),hNoReduce(denLbl,p)]});
  const invWork=(pfx,den,inv,numAns,sAns,more)=>{
    const raw=numAns*inv;
    const extra=[[`top \u00D7 inverse = ${numAns} \u00D7 ${inv}`,'','','',{f:F(pfx+'raw',`top \u00D7 inverse (before reducing)`,raw,{w:4,hints:[v=>v===numAns+inv?'Multiply top \u00D7 inverse, do not add.':null,v=>`Just multiply ${numAns} \u00D7 ${inv} on the calculator.`]})}],
      [`slope s = that mod ${p}`,'','','',{f:F(pfx+'s','slope s =',sAns,{w:4,hints:[v=>v===raw&&raw>=p?hwRemMsg(raw,p):null,v=>v===mod(numAns*den,p)?`You multiplied by ${den}. Dividing means multiplying by the INVERSE of ${den}, which is ${inv}.`:null,
        (v,get)=>mod(v*den,p)!==numAns?`Check: s \u00D7 ${den} should leave remainder ${numAns} (mod ${p}). Yours leaves ${mod(v*den,p)}.`:null]})}]];
    const T=hwEuTable(p,den,pfx+'e',{ext:true,req:true,invId:pfx+'inv',title:`Extended Euclid table: inverse of ${den} mod ${p} (a = ${p}, b = ${den})`,extra:extra.concat(more?more():[])});
    return {grids:[T.grid],show:[...T.show,`s = ${numAns} \u00D7 ${inv} = ${raw} \u2192 ${sAns}`]};};
  const steps=[];
  steps.push({id:'on',title:'1. Is the point on the curve?',text:`<p>Our tiny curve: <b>${cv}</b>. A point (x, y) is on it when <b>y\u00B2</b> and <b>x\u00B3 + ${a}x + ${b}</b> leave the same remainder when divided by ${p} (these remainders are the \u201Cmod ${p}\u201D clock numbers).</p><p>Test the two points in the table.</p>`,
    why:'Points not on the curve are not part of the group, adding them gives nonsense. Checking is the first habit.',
    grid:{head:['point',`y\u00B2 mod ${p}`,`x\u00B3+${a}x+${b} mod ${p}`,'on it?'],rows:rowsOn},fields:[],
    tip:`Work out y \u00D7 y, then its remainder after dividing by ${p}. Same for the other side.`,helpers:[{t:'mod',n:p}],
    show:hwEq(...cand.map(([nm,q,on])=>`${nm} = ${pt(q)}: y\u00B2 = ${q[1]*q[1]} \u2192 ${lhs(...q)};  x\u00B3+${a}x+${b} = ${q[0]**3+a*q[0]+b} \u2192 ${rhs(q[0])};  ${on?'equal \u2714 on the curve':'different \u2192 NOT on the curve'}`))});
  const slopeW=invWork('a',AD.dx,AD.inv,AD.dy,AD.s),dblW=invWork('d',DD.den,DD.inv,DD.num,DD.s,()=>[
    [`new point: x\u2083 = s\u00B2 \u2212 2x, mod ${p}`,'','','',{f:F('dx3','x\u2083 =',DD.x3,{w:4,hints:[hNoReduce(DD.s*DD.s-2*P.D[0],p,`${DD.s}\u00B2 \u2212 2\u00B7${P.D[0]} = ${DD.s*DD.s-2*P.D[0]}`),hNeg(DD.s*DD.s-2*P.D[0],p),v=>v===mod(DD.s*DD.s-P.D[0],p)?'Subtract x twice (2x), because both points have the same x.':null]})}],
    [`new point: y\u2083 = s \u00D7 (x \u2212 x\u2083) \u2212 y, mod ${p}`,'','','',{f:F('dy3','y\u2083 =',DD.y3,{w:4,hints:[v=>v===mod(-DD.y3,p)?'Almost: the answer is the flipped point. Negate y.':null,v=>v===mod(DD.s*(DD.x3-P.D[0])-P.D[1],p)?'Order matters: use (x \u2212 x\u2083), not (x\u2083 \u2212 x).':null,v=>v===mod(DD.s*(P.D[0]-DD.x3),p)?'Do not forget to subtract y at the end.':null]})}]]);
  steps.push({id:'slope',title:`2. Add P + Q: the slope`,text:`<p class="callback">The extended table (columns a, b, q, r, s, t) is taught on the <a href="#clock-lesson-8">Clock tab</a>, with its <a href="#clock-hand">By hand</a> sheet. You use the same table here.</p><p>Add <b>P = ${pt(P.P)}</b> and <b>Q = ${pt(P.Q)}</b> (both on the curve). First the <b>slope</b> of the line through them: <b>s = (y\u2082 \u2212 y\u2081) \u00F7 (x\u2082 \u2212 x\u2081)</b>, everything mod ${p}.</p><p>On a clock you cannot divide. Instead you multiply by the <b>modular inverse</b> of the bottom number: the number t with (bottom \u00D7 t) mod ${p} = 1. (Same clock idea as the Diffie\u2013Hellman tab.) Nothing to memorise: one small table below finds it with only a calculator (Euclid's table with two extra columns s and t).</p><p><b>Remainder on a calculator:</b> divide, keep the whole part q, multiply q \u00D7 ${p}, subtract from the number.</p>`,
    why:'This is the heart of curve arithmetic. The same slope trick runs inside every phone browser.',
    fields:[F('dy',`top: y\u2082 \u2212 y\u2081 = ${y2} \u2212 ${y1}, mod ${p}`,AD.dy,{w:4,hints:[hNeg(y2-y1,p),v=>v===mod(y1-y2,p)?'Order matters: y\u2082 minus y\u2081 (second point minus first).':null]}),
            F('dx',`bottom: x\u2082 \u2212 x\u2081 = ${x2} \u2212 ${x1}, mod ${p}`,AD.dx,{w:4,hints:[hNeg(x2-x1,p),v=>v===mod(x1-x2,p)?'Order matters: x\u2082 minus x\u2081 (second point minus first).':null]}),
            ],grids:slopeW.grids,
    tip:`Top and bottom first (subtract, then fix negatives by adding ${p}). Then fill the extended Euclid table row by row (a, b, q, r, s, t), read off the inverse, check it, and finish with the slope.`,helpers:[{t:'mod',n:p},{t:'gcd'}],
    show:hwEq(`top = ${y2} \u2212 ${y1} = ${y2-y1} \u2192 ${AD.dy}`,`bottom = ${x2} \u2212 ${x1} = ${x2-x1} \u2192 ${AD.dx}`,...slopeW.show)});
  steps.push({id:'sum',title:'3. Add P + Q: the new point',text:`<p>With slope <b>s = ${AD.s}</b> the sum R = P + Q is:</p>${hwEq('x\u2083 = s\u00B2 \u2212 x\u2081 \u2212 x\u2082   (mod '+p+')','y\u2083 = s \u00D7 (x\u2081 \u2212 x\u2083) \u2212 y\u2081   (mod '+p+')')}`,
    why:'Geometrically: the line meets the curve a third time, and R is that point flipped upside down.',
    fields:[F('x3','x\u2083 =',AD.x3,{w:4,hints:[hNoReduce(AD.s*AD.s-x1-x2,p,`${AD.s}\u00B2 \u2212 ${x1} \u2212 ${x2} = ${AD.s*AD.s-x1-x2}`),hNeg(AD.s*AD.s-x1-x2,p),v=>v===mod(AD.s*AD.s+x1+x2,p)?'Subtract x\u2081 and x\u2082, do not add them.':null]}),
            F('y3','y\u2083 =',AD.y3,{w:4,hints:[v=>v===mod(-AD.y3,p)?'You found the third crossing. R is that point flipped: negate y.':null,v=>v===mod(AD.s*(AD.x3-x1)-y1,p)?'Order matters: use (x\u2081 \u2212 x\u2083), not (x\u2083 \u2212 x\u2081).':null,v=>v===mod(AD.s*(x1-AD.x3),p)?'Do not forget to subtract y\u2081 at the end.':null,v=>v===AD.s*(x1-AD.x3)-y1&&(v<0||v>=p)?`That is right before reducing. Reduce mod ${p}.`:null]})],
    tip:`Compute x\u2083 first, then use it in y\u2083.`,helpers:[{t:'mod',n:p}],
    after:`<p>So <b>P + Q = ${pt(P.R)}</b>.</p>`,
    show:hwEq(`x\u2083 = ${AD.s}\u00B2 \u2212 ${x1} \u2212 ${x2} = ${AD.s*AD.s-x1-x2} \u2192 ${AD.x3}`,`y\u2083 = ${AD.s} \u00D7 (${x1} \u2212 ${AD.x3}) \u2212 ${y1} = ${AD.s*(x1-AD.x3)-y1} \u2192 ${AD.y3}`)});
  steps.push({id:'ver',title:'4. Verify the result',text:`<p>Always check: is R = ${pt(P.R)} on the curve? Compute both sides mod ${p}.</p>`,
    why:'A slip anywhere in steps 2 or 3 almost always gives a point that is NOT on the curve, so this check catches mistakes.',
    fields:[F('vl',`y\u00B2 mod ${p} for R`,lhs(...P.R),{w:4,hints:[hNoReduce(P.R[1]**2,p,`${P.R[1]}\u00B2 = ${P.R[1]**2}`)]}),
            F('vr',`x\u00B3+${a}x+${b} mod ${p} for R`,rhs(P.R[0]),{w:4,hints:[hNoReduce(P.R[0]**3+a*P.R[0]+b,p,`${P.R[0]}\u00B3+${a}\u00B7${P.R[0]}+${b} = ${P.R[0]**3+a*P.R[0]+b}`)]}),
            F('veq','Equal?',true,{kind:'yn',w:3,hint:(v,get)=>`The two sides are ${lhs(...P.R)} and ${rhs(P.R[0])}, so they are equal. R is on the curve.`})],
    tip:'The two answers must be equal. If they are not, recheck steps 2 and 3.',helpers:[{t:'mod',n:p}],
    show:hwEq(`y\u00B2 = ${P.R[1]}\u00B2 = ${P.R[1]**2} \u2192 ${lhs(...P.R)}`,`x\u00B3+${a}x+${b} = ${P.R[0]**3+a*P.R[0]+b} \u2192 ${rhs(P.R[0])}`,'equal \u2714')});
  steps.push({id:'dbl',title:`5. Doubling: P + P`,text:`<p class="callback">The extended table (columns a, b, q, r, s, t) is taught on the <a href="#clock-lesson-8">Clock tab</a>, with its <a href="#clock-hand">By hand</a> sheet. You use the same table here.</p><p>Adding a point to itself uses the <b>tangent</b> slope: <b>s = (3x\u00B2 + ${a}) \u00F7 (2y)</b> (mod ${p}). Double <b>D = ${pt(P.D)}</b>. The other formulas stay the same with x\u2082 = x\u2081: <b>x\u2083 = s\u00B2 \u2212 2x</b>, <b>y\u2083 = s(x \u2212 x\u2083) \u2212 y</b>.</p>`,
    why:'k\u00B7P is built from doublings and additions. This is the repeat step.',
    fields:[F('dn',`top: 3x\u00B2+${a} with x=${P.D[0]}, mod ${p}`,DD.num,{w:4,hints:[hNoReduce(3*P.D[0]**2+a,p,`3\u00B7${P.D[0]}\u00B2+${a} = ${3*P.D[0]**2+a}`),v=>v===mod(3*P.D[0]+a,p)?`x\u00B2 means x \u00D7 x. Square ${P.D[0]} first, then multiply by 3.`:null]}),
            F('dd',`bottom: 2y with y=${P.D[1]}, mod ${p}`,DD.den,{w:4,hints:[hNoReduce(2*P.D[1],p)]})
            ],
    grids:dblW.grids,tip:`Same recipe as step 2, only the slope formula is different (tangent). Extended Euclid table for the inverse, then x\u2083 and y\u2083.`,helpers:[{t:'mod',n:p},{t:'gcd'}],
    after:`<p>So <b>2D = ${pt(P.D2)}</b>.</p>`,
    show:hwEq(`top = 3\u00B7${P.D[0]}\u00B2 + ${a} = ${3*P.D[0]**2+a} \u2192 ${DD.num}`,`bottom = 2\u00B7${P.D[1]} = ${2*P.D[1]} \u2192 ${DD.den}`,...dblW.show,`x\u2083 = ${DD.s}\u00B2 \u2212 2\u00B7${P.D[0]} = ${DD.s*DD.s-2*P.D[0]} \u2192 ${DD.x3}`,`y\u2083 = ${DD.s}\u00B7(${P.D[0]} \u2212 ${DD.x3}) \u2212 ${P.D[1]} = ${DD.s*(P.D[0]-DD.x3)-P.D[1]} \u2192 ${DD.y3}`)});
  // table of multiples
  const trows=[['1','G',`${G[0]}`,`${G[1]}`]];
  const showRows=[];
  for(let j=2;j<=K;j++){const prev=mult[j-1],cur=mult[j];
    const dtl=j===2?hwEccDblDetail(G,a,p):hwEccAddDetail(prev,G,a,p);
    const how=j===2?'G + G (double)':`${j-1}G + G`;
    const mk=(id,lbl,ans,other)=>({f:F(id,lbl,ans,{w:3,hints:[(v,get)=>{const o=get(other);if(Number.isNaN(o))return null;const X=id.endsWith('x')?v:o,Y=id.endsWith('x')?o:v;return !hwOnCurve(X,Y,a,b,p)?`The point (${X}, ${Y}) is not on the curve (check: y\u00B2 and x\u00B3+${a}x+${b} differ mod ${p}). Recheck the slope and the two formulas.`:null;},
        v=>(j>2&&v===prev[id.endsWith('x')?0:1])?`That is the same as the row above. Add G (not nothing).`:null,
        v=>v===G[id.endsWith('x')?0:1]?'That is just G. Add G to the row above to get the next multiple.':null]})});
    trows.push([String(j),how,mk('tx'+j,`${j}G: x`,cur[0],'ty'+j),mk('ty'+j,`${j}G: y`,cur[1],'tx'+j)]);
    showRows.push(j===2?`2G: s = (3\u00B7${G[0]}\u00B2+${a}) \u00F7 (2\u00B7${G[1]}) = ${dtl.num} \u00D7 ${dtl.inv} = ${dtl.s};  x = ${dtl.x3},  y = ${dtl.y3}  \u2192 2G = ${pt(cur)}`:`${j}G = ${j-1}G + G: s = ${dtl.dy} \u00D7 ${dtl.inv} = ${dtl.s};  x = ${dtl.x3},  y = ${dtl.y3}  \u2192 ${j}G = ${pt(cur)}`);}
  steps.push({id:'tab',title:`6. Build k\u00B7G for k = 2 \u2026 ${K}`,text:`<p>The <b>base point</b> is <b>G = ${pt(G)}</b>. Build its multiples by adding G again and again: 2G = G + G (doubling), 3G = 2G + G, and so on. The order of G is ${n}: after ${n} steps you are back at the start.</p><p>Each row uses the recipe from steps 2\u20133 (or 5 for 2G). Your table is also the lookup table for the next step.</p>`,
    why:'k\u00B7G is how a public key is made from a secret number k. Easy to compute forward, hard to undo when k is huge.',
    grid:{head:['k','from','x','y'],rows:trows},fields:[],tip:`Add G to the row above. A wrong point is often not on the curve: if the app says so, redo the slope.`,helpers:[{t:'mod',n:p},{t:'gcd'}],
    show:hwEq(...showRows)});
  const A_=mult[P.ka],B_=mult[P.kb],S_=mult[P.ka*P.kb];
  steps.push({id:'dh',title:'7. A tiny key exchange',text:`<p>Alice picks a secret number <b>a = ${P.ka}</b>, Bob picks <b>b = ${P.kb}</b>. They publish <b>A = a\u00B7G</b> and <b>B = b\u00B7G</b>. Alice computes a\u00B7B and Bob computes b\u00B7A: both equal <b>(a \u00D7 b)\u00B7G</b>.</p><p>Use your table from step 6 to look up the points.</p>`,
    why:'Both get the same secret point without ever sending a or b. An eavesdropper sees only G, A and B and would have to find a or b (the hard curve problem).',
    fields:[F('Ax',`A = ${P.ka}G: x`,A_[0],{w:3,hints:[v=>`Look up row k = ${P.ka} in your step 6 table.`]}),F('Ay',`A: y`,A_[1],{w:3,hints:[v=>`Look up row k = ${P.ka} in your step 6 table.`]}),
            F('Bx',`B = ${P.kb}G: x`,B_[0],{w:3,hints:[v=>`Look up row k = ${P.kb} in your step 6 table.`]}),F('By',`B: y`,B_[1],{w:3,hints:[v=>`Look up row k = ${P.kb} in your step 6 table.`]}),
            F('ab',`a \u00D7 b =`,P.ka*P.kb,{w:3,hints:[v=>v===P.ka+P.kb?'Multiply a \u00D7 b, do not add them.':null]}),
            F('Sx',`shared point S = (a\u00D7b)G: x`,S_[0],{w:3,hints:[(v,get)=>`S is row k = ${P.ka*P.kb} of your table (a \u00D7 b = ${P.ka*P.kb}).`]}),F('Sy',`S: y`,S_[1],{w:3,hints:[v=>`S is row k = ${P.ka*P.kb} of your table.`]})],
    tip:`a\u00B7B = a\u00B7(b\u00B7G) = (a\u00D7b)\u00B7G, and b\u00B7A = (b\u00D7a)\u00B7G. Same number, same point.`,
    after:`<p><b>Done.</b> Both sides get S = ${pt(S_)}. They could use its x-coordinate (${S_[0]}) as a shared secret key. With a curve this small anyone can try all ${n} multiples, real curves have about 2<sup>256</sup> points.</p>`,
    show:hwEq(`A = ${P.ka}G = ${pt(A_)}`,`B = ${P.kb}G = ${pt(B_)}`,`a \u00D7 b = ${P.ka*P.kb}`,`S = ${P.ka*P.kb}G = ${pt(S_)}  (Alice: ${P.ka}\u00B7B, Bob: ${P.kb}\u00B7A)`)});
  return steps;
}

/* ---------- Lattices ---------- */
export const HW_UNI=[[[1,1],[1,2]],[[1,2],[1,3]],[[2,1],[1,1]],[[2,3],[1,2]],[[1,1],[2,3]],[[3,2],[1,1]],[[1,1],[1,0]],[[2,1],[3,2]],[[1,2],[0,1]]];
export function hwLat(seed,pref){
  const rng=mulberry32((seed|0)||1);
  const reduced=(b1,b2)=>{const D=b1[0]*b2[1]-b1[1]*b2[0];const d=V.dot(b1,b2);return Math.abs(D)>=5&&Math.abs(d)<=0.5*V.dot(b1,b1)&&Math.abs(d)<=0.5*V.dot(b2,b2);};
  for(let attempt=0;attempt<4000;attempt++){
    let b1=[3,1],b2=[-1,2];
    if(seed!==1&&attempt<3000){const j=()=>Math.floor(rng()*3)-1;b1=[3+j(),1+j()];b2=[-1+j(),2+j()];if(b1[0]*b2[1]-b1[1]*b2[0]<0)b2=[-b2[0],-b2[1]];if(!reduced(b1,b2))continue;}
    const G=[b1,b2],U=hwPick(rng,HW_UNI),Bp=applyU(U,G);
    if(Math.max(...Bp.flat().map(Math.abs))>12)continue;
    const m=[Math.floor(rng()*7)-3,Math.floor(rng()*7)-3];if(m[0]===0&&m[1]===0)continue;
    const e=[(Math.floor(rng()*3)-1)*0.5,(Math.floor(rng()*3)-1)*0.5];if(e[0]===0&&e[1]===0)continue;
    const v=combo(Bp,m),t=[v[0]+e[0],v[1]+e[1]];
    if(Math.max(Math.abs(v[0]),Math.abs(v[1]))>40)continue;
    const D=b1[0]*b2[1]-b1[1]*b2[0];const x=coordsReal(G,t),z=[Math.round(x[0]),Math.round(x[1])],s=combo(G,z);
    const xb=coordsReal(Bp,t),zb=[Math.round(xb[0]),Math.round(xb[1])],sb=combo(Bp,zb);
    const far=c=>Math.abs(Math.abs(c-Math.floor(c))-0.5)>0.1;
    if(!(s[0]===v[0]&&s[1]===v[1]))continue;
    if(sb[0]===v[0]&&sb[1]===v[1])continue;
    if(![x[0],x[1],xb[0],xb[1]].every(far))continue;
    const Dp=Bp[0][0]*Bp[1][1]-Bp[0][1]*Bp[1][0],Ui=mat2InvUni(U);
    const back=[z[0]*Ui[0][0]+z[1]*Ui[1][0],z[0]*Ui[0][1]+z[1]*Ui[1][1]];
    return {G,U,Ui,Bp,m,e,v,t,D,Dp,x,z,s,xb,zb,sb,back,detU:mat2Det(U)};
  }
  throw new Error('hwLat: no suitable numbers found');
}
export function hwLatSteps(P){
  const {G,U,Ui,Bp,m,e,v,t,D,Dp,x,z,s,xb,zb,sb,back}=P;const [b1,b2]=G,[c1,c2]=Bp;
  const pv=q=>`(${hwS(q[0])}, ${hwS(q[1])})`,pd=q=>`(${hwF2(q[0])}, ${hwF2(q[1])})`;
  const T=0.03;
  const xHint=(num,Dd,other,lbl)=>[v2=>Math.abs(v2-num)<0.03?null:null,v2=>Math.abs(v2-num/Dd)>0.03&&Math.abs(v2-num)<0.03?`${v2} is the top part only. Divide by D = ${Dd}.`:null,
     v2=>Math.abs(v2-other)<0.03?`That looks like the other coordinate. Check which row of the formula you used.`:null];
  const steps=[];
  steps.push({id:'mess',title:'1. Scramble the tidy arrows',text:`<p>The owner's <b>private</b> (tidy) arrows are <b>b\u2081 = ${pv(b1)}</b> and <b>b\u2082 = ${pv(b2)}</b>. To make the <b>public</b> (messy) arrows, mix them with a whole-number matrix <b>U</b> whose determinant is ${P.detU>0?'+':'\u2212'}1 (so the dots stay the same):</p>${hwEq(`b\u2081' = ${U[0][0]}\u00B7b\u2081 + ${U[0][1]}\u00B7b\u2082`,`b\u2082' = ${U[1][0]}\u00B7b\u2081 + ${U[1][1]}\u00B7b\u2082`)}<p>Work out the coordinates of the new arrows.</p>`,
    why:'Same grid of dots, but the new arrows are long and tilted. This is the public key.',
    fields:[F('p1x',"b\u2081' x =",c1[0],{w:4,hints:[v2=>v2===U[1][0]*b1[0]+U[1][1]*b2[0]?'You used row 2 of U. b\u2081\u2032 uses row 1.':null]}),F('p1y',"b\u2081' y =",c1[1],{w:4,hints:[v2=>v2===U[1][0]*b1[1]+U[1][1]*b2[1]?'You used row 2 of U. b\u2081\u2032 uses row 1.':null]}),
            F('p2x',"b\u2082' x =",c2[0],{w:4,hints:[v2=>v2===U[0][0]*b1[0]+U[0][1]*b2[0]?'You used row 1 of U. b\u2082\u2032 uses row 2.':null]}),F('p2y',"b\u2082' y =",c2[1],{w:4,hints:[v2=>v2===U[0][0]*b1[1]+U[0][1]*b2[1]?'You used row 1 of U. b\u2082\u2032 uses row 2.':null]})],
    tip:`Do the x numbers and the y numbers separately: x of b\u2081' = ${U[0][0]}\u00D7(x of b\u2081) + ${U[0][1]}\u00D7(x of b\u2082).`,
    show:hwEq(`b\u2081' = ${U[0][0]}\u00D7${pv(b1)} + ${U[0][1]}\u00D7${pv(b2)} = ${pv(c1)}`,`b\u2082' = ${U[1][0]}\u00D7${pv(b1)} + ${U[1][1]}\u00D7${pv(b2)} = ${pv(c2)}`)});
  steps.push({id:'dot',title:'2. Hide a message in a dot',text:`<p>The secret message is two whole numbers <b>(m\u2081, m\u2082) = (${hwS(m[0])}, ${hwS(m[1])})</b>. Walk that many steps along each <b>public</b> arrow: <b>v = m\u2081\u00B7b\u2081' + m\u2082\u00B7b\u2082'</b> = ${hwS(m[0])}\u00D7${pv(c1)} + ${hwS(m[1])}\u00D7${pv(c2)}.</p>`,
    why:'Anybody can do this step, because the public arrows are public.',
    fields:[F('vx','v x =',v[0],{w:4,hints:[a2=>a2===m[1]*c1[0]+m[0]*c2[0]?'m\u2081 goes with b\u2081\u2032 and m\u2082 with b\u2082\u2032, not the other way round.':null]}),F('vy','v y =',v[1],{w:4,hints:[a2=>a2===m[1]*c1[1]+m[0]*c2[1]?'m\u2081 goes with b\u2081\u2032 and m\u2082 with b\u2082\u2032, not the other way round.':null]})],
    tip:'x: m\u2081\u00D7(x of b\u2081\u2032) + m\u2082\u00D7(x of b\u2082\u2032). Then the same for y.',
    show:hwEq(`x = ${hwS(m[0])}\u00D7${hwS(c1[0])} + ${hwS(m[1])}\u00D7${hwS(c2[0])} = ${hwS(v[0])}`,`y = ${hwS(m[0])}\u00D7${hwS(c1[1])} + ${hwS(m[1])}\u00D7${hwS(c2[1])} = ${hwS(v[1])}`)});
  steps.push({id:'noise',title:'3. Add the noise',text:`<p>Now nudge the dot a little: <b>noise e = ${pd(e)}</b>. The locked message is the point <b>t = v + e</b> (not on a dot any more).</p>`,
    why:'The noise hides the dot. Without it anyone could read the message straight off the grid.',
    fields:[F('tx','t x =',t[0],{w:5,tol:0.01}),F('ty','t y =',t[1],{w:5,tol:0.01})],tip:'Add the x numbers, then the y numbers.',
    after:`<p>The ciphertext is <b>t = ${pd(t)}</b>.</p>`,show:hwEq(`t = ${pv(v)} + ${pd(e)} = ${pd(t)}`)});
  const Dnum=(tt,B)=>[tt[0]*B[1][1]-tt[1]*B[1][0],B[0][0]*tt[1]-B[0][1]*tt[0]];
  const nx=Dnum(t,G),nb=Dnum(t,Bp);
  steps.push({id:'tidy',title:'4. The owner: coordinates in the tidy arrows',text:`<p>The owner asks: how many steps along b\u2081 and b\u2082 reach t? Solve <b>t = x\u00B7b\u2081 + y\u00B7b\u2082</b>. A 2\u00D72 system has a neat formula. With <b>D = b\u2081x\u00B7b\u2082y \u2212 b\u2081y\u00B7b\u2082x</b> (the <b>determinant</b>):</p>${hwEq('x = (t_x\u00B7b\u2082y \u2212 t_y\u00B7b\u2082x) \u00F7 D','y = (b\u2081x\u00B7t_y \u2212 b\u2081y\u00B7t_x) \u00F7 D')}<p>(Memory trick: swap the diagonal numbers, negate the other two, divide by D.) Give decimals to 2 places.</p><p><b>With a calculator:</b> work out the top part (multiply, then subtract), work out D the same way, then divide top by D. No other tools needed. If D is negative the answer flips sign.</p>`,
    why:'Dividing by D is the only slightly tricky part. D is also the area of one tile.',
    fields:[F('D',`D = ${b1[0]}\u00D7${hwS(b2[1])} \u2212 ${hwS(b1[1])}\u00D7${hwS(b2[0])} =`,D,{w:4,hints:[a2=>a2===b1[0]*b2[1]+b1[1]*b2[0]?'The middle sign is a minus: b\u2081x\u00B7b\u2082y MINUS b\u2081y\u00B7b\u2082x.':null,a2=>a2===b1[0]*b2[1]?'You forgot the second product. D = b\u2081x\u00B7b\u2082y \u2212 b\u2081y\u00B7b\u2082x.':null]}),
            F('x','x =',x[0],{w:5,tol:T,hints:[a2=>Math.abs(a2-nx[0])<T&&D!==1?`${a2} is the top part only. Divide by D = ${D}.`:null,a2=>Math.abs(a2-x[1])<T?'That is the value for y. x uses the first formula.':null,a2=>Math.abs(a2-(t[0]*b2[1]+t[1]*b2[0])/D)<T?'Check the sign in the middle: t_x\u00B7b\u2082y MINUS t_y\u00B7b\u2082x.':null]}),
            F('y','y =',x[1],{w:5,tol:T,hints:[a2=>Math.abs(a2-nx[1])<T&&D!==1?`${a2} is the top part only. Divide by D = ${D}.`:null,a2=>Math.abs(a2-x[0])<T?'That is the value for x. y uses the second formula.':null,a2=>Math.abs(a2-(b1[0]*t[1]+b1[1]*t[0])/D)<T?'Check the sign in the middle: b\u2081x\u00B7t_y MINUS b\u2081y\u00B7t_x.':null]})],
    tip:`Top of x: ${hwF2(t[0])}\u00D7${hwS(b2[1])} \u2212 ${hwF2(t[1])}\u00D7${hwS(b2[0])}. Then divide by D.`,
    show:hwEq(`D = ${b1[0]}\u00D7${hwS(b2[1])} \u2212 (${hwS(b1[1])})\u00D7(${hwS(b2[0])}) = ${D}`,`x = (${hwF2(t[0])}\u00D7${hwS(b2[1])} \u2212 ${hwF2(t[1])}\u00D7(${hwS(b2[0])})) \u00F7 ${D} = ${hwF2(nx[0])} \u00F7 ${D} = ${hwF2(x[0])}`,`y = (${hwS(b1[0])}\u00D7${hwF2(t[1])} \u2212 ${hwS(b1[1])}\u00D7${hwF2(t[0])}) \u00F7 ${D} = ${hwF2(nx[1])} \u00F7 ${D} = ${hwF2(x[1])}`)});
  steps.push({id:'snap',title:'5. Round and rebuild: the owner snaps',text:`<p><b>Rounding with a calculator:</b> look at the first decimal digit. 0–4 keeps the whole number, 5–9 goes up by one (for a negative number, round the same way: −3.7 → −4). Round each coordinate to the nearest whole number to get (z\u2081, z\u2082) = (round x, round y), then rebuild the dot with the <b>tidy</b> arrows: <b>s = z\u2081\u00B7b\u2081 + z\u2082\u00B7b\u2082</b>. Finally compare s with the dot v you hid in step 2.</p>`,
    why:'Snapping to the nearest dot is the \u201Cclosest point\u201D job. With tidy arrows it is just rounding.',
    fields:[F('z1',`z\u2081 = round(${hwF2(x[0])})`,z[0],{w:3,hints:[a2=>a2===Math.floor(x[0])&&Math.floor(x[0])!==z[0]?'Round to the NEAREST whole number: up when the decimals are .5 or more.':null,a2=>a2===Math.ceil(x[0])&&Math.ceil(x[0])!==z[0]?'Round to the NEAREST whole number, not always up.':null]}),
            F('z2',`z\u2082 = round(${hwF2(x[1])})`,z[1],{w:3,hints:[a2=>a2===Math.floor(x[1])&&Math.floor(x[1])!==z[1]?'Round to the NEAREST whole number: up when the decimals are .5 or more.':null,a2=>a2===Math.ceil(x[1])&&Math.ceil(x[1])!==z[1]?'Round to the NEAREST whole number, not always up.':null]}),
            F('sx','s x =',s[0],{w:4,hints:[a2=>a2===z[1]*b1[0]+z[0]*b2[0]?'z\u2081 goes with b\u2081 and z\u2082 with b\u2082.':null]}),F('sy','s y =',s[1],{w:4,hints:[a2=>a2===z[1]*b1[1]+z[0]*b2[1]?'z\u2081 goes with b\u2081 and z\u2082 with b\u2082.':null]}),
            F('same',`Is s the same dot as v = ${pv(v)}?`,true,{kind:'yn',w:3,hint:()=>`s = ${pv(s)} and v = ${pv(v)} are the same dot. The noise was small enough, so snapping found it.`})],
    tip:'Rounding: 2.4 \u2192 2, 2.5 \u2192 3, \u22121.6 \u2192 \u22122.',
    after:`<p>The owner found the hidden dot <b>v = ${pv(v)}</b>.</p>`,
    show:hwEq(`z = (${z[0]}, ${z[1]})`,`s = ${hwS(z[0])}\u00D7${pv(b1)} + ${hwS(z[1])}\u00D7${pv(b2)} = ${pv(s)}`,`v = ${pv(v)}  \u2192 same dot \u2714`)});
  steps.push({id:'att',title:'6. The attacker: only the messy arrows',text:`<p>An attacker has only t and the <b>public</b> arrows b\u2081' = ${pv(c1)}, b\u2082' = ${pv(c2)}. Try the same recipe with them. (The determinant is still \u00B1${Math.abs(D)}: same tile area, because U has determinant \u00B11.)</p>${hwEq(`D' = ${hwS(Dp)}`,'x\u2032 = (t_x\u00B7b\u2082\u2032y \u2212 t_y\u00B7b\u2082\u2032x) \u00F7 D\u2032','y\u2032 = (b\u2081\u2032x\u00B7t_y \u2212 b\u2081\u2032y\u00B7t_x) \u00F7 D\u2032')}`,
    why:'This is the whole point: the same dots, but with messy arrows rounding lands on the wrong dot.',
    fields:[F('xb','x\u2032 =',xb[0],{w:5,tol:T,hints:[a2=>Math.abs(a2-nb[0])<T&&Math.abs(Dp)!==1?`${a2} is the top part only. Divide by D\u2032 = ${hwS(Dp)}.`:null,a2=>Math.abs(a2-nb[0]/D)<T&&Dp!==D?`Use D\u2032 = ${hwS(Dp)} for the messy arrows (their determinant may have a different sign).`:null]}),
            F('yb','y\u2032 =',xb[1],{w:5,tol:T,hints:[a2=>Math.abs(a2-nb[1])<T&&Math.abs(Dp)!==1?`${a2} is the top part only. Divide by D\u2032 = ${hwS(Dp)}.`:null]}),
            F('zb1','z\u2081\u2032 = round(x\u2032)',zb[0],{w:3,hints:[a2=>a2===Math.floor(xb[0])||a2===Math.ceil(xb[0])?'Round to the NEAREST whole number.':null]}),F('zb2','z\u2082\u2032 = round(y\u2032)',zb[1],{w:3,hints:[a2=>a2===Math.floor(xb[1])||a2===Math.ceil(xb[1])?'Round to the NEAREST whole number.':null]}),
            F('sbx','s\u2032 x =',sb[0],{w:4,hints:[a2=>a2===zb[1]*c1[0]+zb[0]*c2[0]?'z\u2081\u2032 goes with b\u2081\u2032 and z\u2082\u2032 with b\u2082\u2032.':null]}),F('sby','s\u2032 y =',sb[1],{w:4}),
            F('same2',`Is s\u2032 the same dot as v = ${pv(v)}?`,false,{kind:'yn',w:3,hint:()=>`s\u2032 = ${pv(sb)} but v = ${pv(v)}. They are different dots: the attacker snapped to the wrong dot.`})],
    tip:`Same formulas as step 4, with the messy arrows.`,
    after:`<p>The attacker landed on <b>${pv(sb)}</b>, not on ${pv(v)}. (In 2D a clever attacker would first tidy the arrows, in hundreds of dimensions that is infeasible.)</p>`,
    show:hwEq(`x\u2032 = (${hwF2(t[0])}\u00D7${hwS(c2[1])} \u2212 ${hwF2(t[1])}\u00D7(${hwS(c2[0])})) \u00F7 ${hwS(Dp)} = ${hwF2(xb[0])}`,`y\u2032 = (${hwS(c1[0])}\u00D7${hwF2(t[1])} \u2212 ${hwS(c1[1])}\u00D7${hwF2(t[0])}) \u00F7 ${hwS(Dp)} = ${hwF2(xb[1])}`,`round \u2192 (${zb[0]}, ${zb[1]})`,`s\u2032 = ${hwS(zb[0])}\u00D7${pv(c1)} + ${hwS(zb[1])}\u00D7${pv(c2)} = ${pv(sb)}`,`different from v \u2192 wrong dot \u2714`)});
  steps.push({id:'undo',title:'7. The owner undoes the scrambling',text:`<p>The owner found the snapped dot s = ${pv(s)} using the tidy arrows, as the whole numbers z = (${z[0]}, ${z[1]}). But the message was written in the <b>public</b> arrows. Undo U with its inverse <b>U\u207B\u00B9 = [${hwS(Ui[0][0])} ${hwS(Ui[0][1])}; ${hwS(Ui[1][0])} ${hwS(Ui[1][1])}]</b>:</p>${hwEq('m\u2081 = z\u2081\u00B7(U\u207B\u00B9)\u2081\u2081 + z\u2082\u00B7(U\u207B\u00B9)\u2082\u2081','m\u2082 = z\u2081\u00B7(U\u207B\u00B9)\u2081\u2082 + z\u2082\u00B7(U\u207B\u00B9)\u2082\u2082')}<p>(first the entries in column 1 of U\u207B\u00B9, then column 2.)</p>`,
    why:'Because U has determinant \u00B11, its inverse is also whole numbers, so the owner recovers (m\u2081, m\u2082) exactly.',
    fields:[F('m1','m\u2081 =',back[0],{w:3,hints:[a2=>a2===z[0]*Ui[0][0]+z[1]*Ui[0][1]?'Use COLUMN 1 of U\u207B\u00B9: z\u2081\u00B7(top entry) + z\u2082\u00B7(bottom entry).':null]}),F('m2','m\u2082 =',back[1],{w:3,hints:[a2=>a2===z[0]*Ui[1][0]+z[1]*Ui[1][1]?'Use COLUMN 2 of U\u207B\u00B9: z\u2081\u00B7(top entry) + z\u2082\u00B7(bottom entry).':null]}),
            F('mm',`Same as the secret message (${hwS(m[0])}, ${hwS(m[1])})?`,true,{kind:'yn',w:3,hint:()=>`Your recovered numbers should equal the message you hid in step 2: (${hwS(m[0])}, ${hwS(m[1])}).`})],
    tip:'Row-vector times matrix: m = (z\u2081, z\u2082) \u00D7 U\u207B\u00B9.',
    after:`<p><b>Done.</b> The owner got <b>(m\u2081, m\u2082) = (${hwS(back[0])}, ${hwS(back[1])})</b> back. The attacker, without the tidy arrows, did not.</p>`,
    show:hwEq(`m\u2081 = ${hwS(z[0])}\u00D7${hwS(Ui[0][0])} + ${hwS(z[1])}\u00D7${hwS(Ui[1][0])} = ${hwS(back[0])}`,`m\u2082 = ${hwS(z[0])}\u00D7${hwS(Ui[0][1])} + ${hwS(z[1])}\u00D7${hwS(Ui[1][1])} = ${hwS(back[1])}`,'matches the message \u2714')});
  return steps;
}

/* ---------- Hash-based (paper hash) ---------- */
export const HW_HM=37;
export const hwH=x=>mod(x*x+1,HW_HM);            // paper hash: square, add 1, keep the remainder mod 37 (NOT one-way, practice only)
export const hwG=(a,b)=>mod(3*a+b,HW_HM);         // paper "pair hash" for the tree: 3a + b mod 37
export function hwHash(seed){
  const rng=mulberry32((seed|0)||1);let s,ch;
  for(let t=0;t<500;t++){s=2+Math.floor(rng()*34);ch=[s];for(let j=1;j<4;j++)ch.push(hwH(ch[j-1]));if(new Set(ch).size===4&&ch.every(v=>v>1))break;}
  const d=1+Math.floor(rng()*2),d2=d+1+Math.floor(rng()*(2-d+1));          // signed digit 1..2, forged digit d2 in (d,3]
  let L;for(let t=0;t<500;t++){L=[0,1,2,3].map(()=>1+Math.floor(rng()*35));const n01=hwG(L[0],L[1]),n23=hwG(L[2],L[3]);if(new Set(L).size===4&&n01!==n23&&hwG(n01,n23)!==0)break;}
  const n01=hwG(L[0],L[1]),n23=hwG(L[2],L[3]),root=hwG(n01,n23);
  return {s,ch,pk:ch[3],d,d2:Math.min(3,d2),L,n01,n23,root};
}
export function hwHashSteps(P){
  const {s,ch,pk,d,L,n01,n23,root}=P,d2=P.d2,steps=[];
  const sq=x=>`${x}\u00B2 + 1 = ${x*x+1}`;
  const hHints=(x)=>[hNoReduce(x*x+1,HW_HM),v=>v===mod(x*x,HW_HM)?`You squared and reduced, but forgot the +1.`:null,v=>v===mod(2*x+1,HW_HM)?`Square means ${x} \u00D7 ${x}, not ${x} \u00D7 2.`:null];
  steps.push({id:'chain',title:'1. Build a hash chain',text:`<p>Our <b>paper hash</b> is <b>h(x) = x\u00B2 + 1 mod 37</b>: square, add 1, keep the remainder after dividing by 37. (Real hashes are one-way; this one is only for practice.)</p><p><b>Remainder with a calculator:</b> divide by 37, keep only the whole part Q, multiply Q × 37, and subtract that from the number. What is left is the answer. (The Hint button has a helper that shows these four lines.)</p><p>Your secret is <b>s = ${s}</b> (link 0, the bottom of the ladder). Hash it three times. The top is your <b>public key</b>.</p>`,
    why:'Climbing up is easy. Climbing down would mean undoing the hash, which a real hash makes practically impossible.',
    fields:[F('c1','link 1 = h(s) =',ch[1],{w:3,hints:hHints(s)}),F('c2','link 2 = h(link 1) =',ch[2],{w:3,hints:hHints(ch[1])}),F('c3','link 3 = public key =',ch[3],{w:3,hints:hHints(ch[2])})],
    tip:'Do one link at a time. Square the number, add 1, then subtract 37 as often as you can.',helpers:[{t:'mod',n:HW_HM}],
    after:`<p>Your public key is <b>${pk}</b>. Publish it. The secret ${s} stays on your paper.</p>`,
    show:hwEq(`h(${s}) = ${sq(s)} \u2192 mod 37 = ${ch[1]}`,`h(${ch[1]}) = ${sq(ch[1])} \u2192 mod 37 = ${ch[2]}`,`h(${ch[2]}) = ${sq(ch[2])} \u2192 mod 37 = ${ch[3]}`)});
  steps.push({id:'sign',title:'2. Sign a digit',text:`<p>To sign the digit <b>${d}</b>, you reveal <b>link ${d}</b> of your chain. Count from the bottom: the secret is link 0.</p><p>Your chain: ${ch.map((v,i)=>`link ${i} = ${v}`).join(', ')}.</p>`,
    why:'The signature is a middle link. It proves you know something below it, without showing the secret at the bottom.',
    fields:[F('sig',`signature for digit ${d} =`,ch[d],{w:3,hints:[v=>v===ch[d-1]?'That is one link too low. The secret is link 0, so count 0, 1, 2 \u2026':null,v=>v===ch[d+1]?'That is one link too high. Count from the bottom: link 0 is the secret.':null,v=>v===s?'That is the secret itself! Never reveal link 0.':null]})],
    tip:'Link 0 = secret, link 1 = h(secret), and so on.',
    show:hwEq(`digit ${d} \u2192 reveal link ${d} = ${ch[d]}`)});
  const climbN=3-d;
  steps.push({id:'verify',title:'3. Check the signature',text:`<p>A checker gets the digit <b>${d}</b>, the signature <b>${ch[d]}</b> and your public key <b>${pk}</b>. They hash the rest of the way up.</p>`,
    why:'The checker never needs the secret. Reaching the public key exactly is the proof.',
    fields:[F('n','how many times must they hash?',climbN,{w:2,hints:[v=>v===d?`That is how far you climbed. The checker climbs from link ${d} to link 3.`:null]}),F('top','what do they get at the top?',pk,{w:3,hints:hHints(ch[2])}),F('okv','does it match the public key?',true,{kind:'yn',w:3})],
    tip:`From link ${d} to link 3 is 3 \u2212 ${d} steps.`,helpers:[{t:'mod',n:HW_HM}],
    show:hwEq(`${3-d} hashes: `+ch.slice(d).join(' \u2192 '),`top = ${pk} = public key \u2714`)});
  steps.push({id:'forge',title:'4. The forgery danger',text:`<p>An attacker saw your signature <b>${ch[d]}</b> for digit ${d}. They can hash it themselves. What would they get for digit <b>${d2}</b>?</p>`,
    why:'Anyone can climb upward. So a bare chain lets an attacker sign bigger digits. Real schemes add a checksum chain that runs the other way to stop this.',
    fields:[F('fg',`forged signature for digit ${d2} =`,ch[d2],{w:3,hints:hHints(ch[d2-1])}),F('down','could they make a signature for digit 0?',false,{kind:'yn',w:3,hint:()=>'Digit 0 is the secret below. Going down means undoing the hash.'})],
    tip:`Climb ${d2-d} step${d2-d>1?'s':''} from ${ch[d]}.`,helpers:[{t:'mod',n:HW_HM}],
    after:`<p>That is why the checksum exists: if the message digits go up, the checksum digits go down, and nobody can climb down.</p>`,
    show:hwEq(`${ch.slice(d,d2+1).join(' \u2192 ')}: digit ${d2} forged = ${ch[d2]}`,'digit 0 would need going DOWN: impossible \u2714')});
  steps.push({id:'tree',title:'5. Build a small Merkle tree',text:`<p>You have four one-time public keys (the leaves): <b>${L.join(', ')}</b>. Join them in pairs with the pair hash <b>g(a, b) = 3a + b mod 37</b> until one number is left: the <b>root</b>.</p>`,
    why:'One short root stands for all four one-time keys. You publish only the root.',
    fields:[F('n01',`left parent g(${L[0]}, ${L[1]}) =`,n01,{w:3,hints:[hNoReduce(3*L[0]+L[1],HW_HM),v=>v===mod(3*L[1]+L[0],HW_HM)?'Order matters: 3 \u00D7 (left) + (right).':null]}),
      F('n23',`right parent g(${L[2]}, ${L[3]}) =`,n23,{w:3,hints:[hNoReduce(3*L[2]+L[3],HW_HM),v=>v===mod(3*L[3]+L[2],HW_HM)?'Order matters: 3 \u00D7 (left) + (right).':null]}),
      F('root','root = g(left parent, right parent) =',root,{w:3,hints:[hNoReduce(3*n01+n23,HW_HM)]})],
    tip:'Multiply the left number by 3, add the right one, keep the remainder mod 37.',helpers:[{t:'mod',n:HW_HM}],
    show:hwEq(`g(${L[0]}, ${L[1]}) = ${3*L[0]+L[1]} mod 37 = ${n01}`,`g(${L[2]}, ${L[3]}) = ${3*L[2]+L[3]} mod 37 = ${n23}`,`root = g(${n01}, ${n23}) = ${3*n01+n23} mod 37 = ${root}`)});
  steps.push({id:'path',title:'6. Check an authentication path',text:`<p>You signed with leaf <b>2</b> (value <b>${L[2]}</b>). Instead of all leaves, you send just the <b>authentication path</b>: its neighbour <b>${L[3]}</b> and the other parent <b>${n01}</b>. The checker rebuilds the root.</p>`,
    why:'Only one number per level travels with the signature. For a tree with a million leaves that is just 20 numbers.',
    fields:[F('p1',`g(${L[2]}, ${L[3]}) =`,n23,{w:3,hints:[hNoReduce(3*L[2]+L[3],HW_HM)]}),F('p2',`g(${n01}, your answer) =`,root,{w:3,hints:[v=>v===mod(3*n23+n01,HW_HM)?'Leaf 2 is on the RIGHT side of the tree, so the given parent goes on the left: g(given, yours).':null]}),
      F('pm','does it equal the published root?',true,{kind:'yn',w:3}),F('pl','how many numbers were in the path?',2,{w:2})],
    tip:'Leaf 2 is a left child (with leaf 3 on its right). Its parent is the right child of the root.',helpers:[{t:'mod',n:HW_HM}],
    after:`<p><b>Done.</b> You signed and checked like a hash-based signature, entirely with additions and squares. Real ones use SHA-256 instead of the paper hash.</p>`,
    show:hwEq(`g(${L[2]}, ${L[3]}) = ${n23}`,`g(${n01}, ${n23}) = ${root} = root \u2714`,'path = 2 numbers')});
  return steps;
}

/* ---------- Code-based (Hamming(7,4) in position order: p1 p2 d1 p3 d2 d3 d4) ---------- */
export function hwCode(seed){
  const rng=mulberry32((seed|0)||1);let d;do{d=[0,0,0,0].map(()=>rng()<.5?1:0);}while(d.every(b=>b===0));
  const c=hamEncode(d),k=1+Math.floor(rng()*7),y=c.slice();y[k-1]^=1;
  let k1,k2;do{k1=1+Math.floor(rng()*7);k2=1+Math.floor(rng()*7);}while(k1===k2);
  const y2=c.slice();y2[k1-1]^=1;y2[k2-1]^=1;const r2=hamDecode(y2);
  return {d,c,k,y,syn:hamSyndromeBits(y),k1,k2,y2,syn2:hamSyndrome(y2),dec2:r2.d};
}
export function hwCodeSteps(P){
  const {d,c,k,y,syn,k1,k2,y2,syn2,dec2}=P,steps=[];const bs=a=>a.join(' ');
  const parity=pp=>[1,2,3,4,5,6,7].filter(p=>(p&pp)&&p!==pp);
  const pHint=(pp)=>[v=>v>1?'Bits are only 0 or 1. Count the 1s: even \u2192 0, odd \u2192 1.':null];
  steps.push({id:'enc',title:'1. Add the check bits',text:`<p>Your 4 data bits are <b>d1 d2 d3 d4 = ${bs(d)}</b>. They sit at positions 3, 5, 6, 7. Positions 1, 2, 4 are <b>check bits</b>. Each check bit makes its group have an <b>even</b> number of 1s. (No calculator needed here: you only count 1s. Even means the count divides by 2 with remainder 0, odd means remainder 1.)</p>
    <ul><li>p1 checks positions 3, 5, 7 (d1, d2, d4)</li><li>p2 checks positions 3, 6, 7 (d1, d3, d4)</li><li>p3 checks positions 5, 6, 7 (d2, d3, d4)</li></ul>`,
    why:'The check bits add just enough spare information to find one flipped bit later.',
    fields:[F('p1','p1 (position 1) =',c[0],{w:2,hints:pHint(1)}),F('p2','p2 (position 2) =',c[1],{w:2,hints:pHint(2)}),F('p3','p3 (position 4) =',c[3],{w:2,hints:pHint(4)})],
    tip:'Count the 1s among the three data bits of the group. Odd count \u2192 check bit 1. Even \u2192 0.',
    after:`<p>Your codeword (positions 1 to 7): <b>${bs(c)}</b>.</p>`,
    show:hwEq(`p1 = d1+d2+d4 = ${d[0]}+${d[1]}+${d[3]} \u2192 ${c[0]}`,`p2 = d1+d3+d4 = ${d[0]}+${d[2]}+${d[3]} \u2192 ${c[1]}`,`p3 = d2+d3+d4 = ${d[1]}+${d[2]}+${d[3]} \u2192 ${c[3]}`,`codeword = ${bs(c)}`)});
  steps.push({id:'noise',title:'2. Noise flips one bit',text:`<p>On the way, <b>position ${k}</b> gets flipped (0 \u2194 1). Codeword: <b>${bs(c)}</b>.</p>`,
    why:'In the encryption scheme, this flip is added on purpose. It hides the message from anyone without the decoding trick.',
    fields:[F('yk',`received bit at position ${k} =`,y[k-1],{w:2,hints:[v=>v===c[k-1]?'That is the original bit. Flip it: 0 becomes 1, 1 becomes 0.':null]})],
    after:`<p>Received word: <b>${bs(y)}</b>. Now pretend you do not know which bit was flipped.</p>`,
    show:hwEq(`position ${k}: ${c[k-1]} \u2192 ${y[k-1]}`,`received = ${bs(y)}`)});
  steps.push({id:'syn',title:'3. Recheck the three groups',text:`<p>Received word (positions 1 to 7): <b>${bs(y)}</b>. Count the 1s in each group <b>including its check bit</b>. Even \u2192 0 (fine). Odd \u2192 1 (something is wrong in this group).</p>
    <ul><li>s1: positions 1, 3, 5, 7</li><li>s2: positions 2, 3, 6, 7</li><li>s4: positions 4, 5, 6, 7</li></ul>`,
    why:'These three results are the syndrome. They depend only on the error, not on the message.',
    fields:[F('s1','s1 =',syn[0],{w:2,hints:pHint(1)}),F('s2','s2 =',syn[1],{w:2,hints:pHint(2)}),F('s4','s4 =',syn[2],{w:2,hints:pHint(4)})],
    tip:'Write the 4 bits of each group, count the 1s.',
    show:hwEq(`s1: ${[1,3,5,7].map(p=>y[p-1]).join('+')} \u2192 ${syn[0]}`,`s2: ${[2,3,6,7].map(p=>y[p-1]).join('+')} \u2192 ${syn[1]}`,`s4: ${[4,5,6,7].map(p=>y[p-1]).join('+')} \u2192 ${syn[2]}`)});
  steps.push({id:'pos',title:'4. The syndrome spells the position',text:`<p>Read the three results as a binary number: <b>position = s1 + 2\u00B7s2 + 4\u00B7s4</b>. (Multiply each result by 1, 2 or 4 on the calculator and add the three.) Your syndrome: s1 = ${syn[0]}, s2 = ${syn[1]}, s4 = ${syn[2]}.</p>`,
    why:'This is the private shortcut. Without the code\u2019s structure you would have to try flips one by one.',
    fields:[F('pos','flipped position =',k,{w:2,hints:[v=>v===syn[0]*4+syn[1]*2+syn[2]?'Read it the other way round: s1 is worth 1, s2 is worth 2, s4 is worth 4.':null]})],
    tip:'Add 1 if s1 = 1, add 2 if s2 = 1, add 4 if s4 = 1.',
    show:hwEq(`${syn[0]}\u00B71 + ${syn[1]}\u00B72 + ${syn[2]}\u00B74 = ${k}`)});
  steps.push({id:'fix',title:'5. Fix it and read the data',text:`<p>Flip position ${k} back. Then read the data bits at positions 3, 5, 6, 7.</p><p>Received: <b>${bs(y)}</b></p>`,
    fields:[F('d1','d1 =',d[0],{w:2}),F('d2','d2 =',d[1],{w:2}),F('d3','d3 =',d[2],{w:2}),F('d4','d4 =',d[3],{w:2}),F('same','same as the data you started with?',true,{kind:'yn',w:3})],
    tip:'Positions 3, 5, 6, 7 hold d1, d2, d3, d4.',
    show:hwEq(`fixed = ${bs(c)}`,`data = positions 3,5,6,7 = ${bs(d)} \u2714`)});
  steps.push({id:'two',title:'6. Two flips fool it',text:`<p>Now <b>two</b> bits flip: positions ${Math.min(k1,k2)} and ${Math.max(k1,k2)}. Received: <b>${bs(y2)}</b>. Work out the syndrome position as before.</p>`,
    why:'Hamming(7,4) can only fix one flip. In the encryption scheme the sender must never add more noise than the code can fix.',
    fields:[F('p2x','the syndrome points at position',syn2,{w:2,hints:[v=>v===k1||v===k2?'Compute it from the received bits, not from the flips you were told about.':null]}),F('ok2','is the decoded data correct?',dec2.join('')===d.join(''),{kind:'yn',w:3,hint:()=>`Fix position ${syn2||'(none)'} and read positions 3, 5, 6, 7. Compare with ${bs(d)}.`})],
    tip:'Same three group checks. The answer will be a third, innocent position.',helpers:[],
    after:`<p><b>Done.</b> One flip: fixed. Two flips: the decoder confidently fixes the wrong bit. That is the \u201Ccorrection capacity\u201D.</p>`,
    show:hwEq(`syndrome \u2192 position ${syn2}${syn2?'':' (none)'}`,`decoded data ${bs(dec2)} vs real ${bs(d)} \u2192 ${dec2.join('')===d.join('')?'same (lucky)':'WRONG'}`)});
  return steps;
}

/* ---------- Diffie-Hellman (calculator-only by-hand) ---------- */
export const HW_DHP=[11,13,17,19,23,29,31];
export function hwDhOk(p,g,a,b){if(!(Number.isInteger(p)&&Number.isInteger(g)&&Number.isInteger(a)&&Number.isInteger(b)))return false;
  if(!hwIsPrime(p)||p<11||p>31||g<2||g>p-2||a<2||b<2||a>15||b>15||a>=p-1||b>=p-1||a===b||!dhIsGen(g,p))return false;
  const A=dhPow(g,a,p),B=dhPow(g,b,p),s=dhPow(g,a*b,p);return A!==1&&B!==1&&s!==1&&A!==B;}
export function hwDh(seed,pref){
  const rng=mulberry32((seed|0)||1);let p,g,a,b;
  if(pref&&hwDhOk(pref.p,pref.g,pref.a,pref.b)){p=pref.p;g=pref.g;a=pref.a;b=pref.b;}
  else if((seed|0)===1){p=23;g=5;a=6;b=15;}
  else{for(let t=0;t<500;t++){p=hwPick(rng,HW_DHP);const rs=dhRoots(p).filter(x=>x<=p-2);g=hwPick(rng,rs);
      a=3+Math.floor(rng()*7);b=4+Math.floor(rng()*9);if(hwDhOk(p,g,a,b))break;}}
  const A=dhPow(g,a,p),B=dhPow(g,b,p),s=dhPow(g,a*b,p);
  const rem=[];for(let t=0;t<2;t++){const Q=3+Math.floor(rng()*7),r=1+Math.floor(rng()*(p-1));rem.push(Q*p+r);}
  return {p,g,a,b,A,B,s,rem,AtoB:dhRepMul(B,a,p),BtoA:dhRepMul(A,b,p),Arows:dhRepMul(g,a,p),Brows:dhRepMul(g,b,p),eve:dhDlog(g,A,p),
    tA:hwModTrace(g,a,p),tB:hwModTrace(g,b,p),tSA:hwModTrace(B,a,p),tSB:hwModTrace(A,b,p)};
}
/* a repeated-multiplication table: rows k=2..e are fields (raw = previous x base, result = raw mod p) */
export function hwDhRepGrid(base,e,p,pre,o){o=o||{};const rows=dhRepMul(base,e,p);const out=[[`1: start with ${base}`,String(base),String(base%p)]];
  for(let k=2;k<=e;k++){const r=rows[k-1];
    out.push([`${k}: (row ${k-1} result) \u00D7 ${base}`,
      {f:F(pre+'w'+k,`row ${k}: raw`,r.raw,{w:5,req:o.req,hints:[v=>v===r.prev+base?`Multiply, do not add: (result of row ${k-1}) \u00D7 ${base}.`:null,v=>v===base*base&&k>2?`That would square ${base}. Multiply the result of the row above by ${base}.`:null,v=>`Take the result from row ${k-1} (${r.prev}) and multiply by ${base}: ${r.prev} \u00D7 ${base}.`]})},
      {f:F(pre+'r'+k,`row ${k}: result`,r.res,{w:4,req:o.req,hints:[hwRemHint(r.raw,p),v=>`Take your raw number ${r.raw}. ${hwRemMsg(r.raw,p)}`]})}]);}
  return {grid:{title:o.title,legend:`<b>Row k</b>: take the result of the row above, multiply it by <b>${base}</b> to get the <b>raw</b> number, then replace raw by its remainder after dividing by <b>${p}</b> (calculator: divide, keep the whole part q, q \u00D7 ${p}, then subtract). That is the <b>result</b>. After row ${e} you have ${base}<sup>${e}</sup> mod ${p}.`,head:['row','raw = previous \u00D7 '+base,'result = raw mod '+p],rows:out},rows};}
/* square-and-multiply trace grid for base^e mod p */
export function hwDhSqGrid(base,e,p,pre,o){o=o||{};const tr=hwModTrace(base,e,p),rows=[];
  tr.rows.forEach(r=>{const i=r.i;
    const sq=i===0?String(r.sq):{f:F(pre+'s'+i,`row ${i}: square`,r.sq,{w:4,req:o.req,hints:[hwRemHint(r.prevSq*r.prevSq,p,`${r.prevSq} \u00D7 ${r.prevSq}`),v=>v===r.prevSq*2?`Square means multiply the number by itself: ${r.prevSq} \u00D7 ${r.prevSq}.`:null,v=>`Take the square from the row above (${r.prevSq}), multiply it by itself (${r.prevSq*r.prevSq}), then take the remainder after dividing by ${p}.`]})};
    const run=r.bit?(r.prevRun===1&&i===0?String(r.run):{f:F(pre+'p'+i,`row ${i}: running product`,r.run,{w:4,req:o.req,hints:[hwRemHint(r.prevRun*r.sq,p,`${r.prevRun} \u00D7 ${r.sq}`),v=>`Multiply the running product so far (${r.prevRun}) by this row's square (${r.sq}) = ${r.prevRun*r.sq}, then take the remainder after dividing by ${p}.`]})}):`${r.prevRun}  (bit is 0: unchanged)`;
    rows.push([String(i),String(r.bit),sq,run]);});
  return {grid:{title:o.title,legend:`<b>Square</b> column: previous square \u00D7 itself, then remainder after \u00F7 ${p}. <b>Running product</b>: only where the bit is 1, multiply the running product (starts at 1) by that row's square, then take the remainder. The running product after the last row is ${base}<sup>${e}</sup> mod ${p}.`,
    head:['row i','bit of '+e+' (binary '+e.toString(2)+', right to left)','square = base^(2^i) mod '+p,'running product'],rows},tr};}
export function hwDhSteps(P){
  const {p,g,a,b,A,B,s}=P;
  const steps=[];
  const remRows=[];P.rem.forEach((x,i)=>{const q=Math.floor(x/p);
    remRows.push([String(x),String(p),{f:F('rq'+i,`${x} \u00F7 ${p}: whole part q`,q,{w:4,hints:[v=>Math.round(x/p)===v&&v!==q?`You rounded up. Keep only the whole part: ${x} \u00F7 ${p} = ${(x/p).toFixed(3)}\u2026 so q = ${q}.`:null,v=>`q = whole part of ${x} \u00F7 ${p} = ${(x/p).toFixed(3)}\u2026 (drop the decimals).`]})},
      {f:F('rr'+i,`${x} mod ${p}`,x-q*p,{w:4,hints:[v=>v>=p?`A remainder is smaller than ${p}. q was too small.`:null,v=>`q \u00D7 b = ${q} \u00D7 ${p} = ${q*p}, then r = ${x} \u2212 ${q*p}.`]})}]);});
  steps.push({id:'rem',title:'1. Remainders with a calculator',text:`<p>Everything in Diffie\u2013Hellman happens on a <b>clock with ${p} numbers</b> (0 to ${p-1}). When a calculation goes past ${p-1} you <b>wrap around</b>, like 13:00 becoming 1 o'clock. The wrapped answer is the <b>remainder</b>, written <b>x mod ${p}</b>.</p><p class="callback">The calculator recipe (divide, keep the whole part q, multiply q \u00D7 b, subtract) is taught on the <a href="#clock-lesson-2">Clock tab</a>. Two quick warm-up rows:</p>`,
    why:'Every other step is "multiply, then wrap around with a remainder". If this feels easy, the rest is just repeating it.',
    grid:{legend:`<b>a</b> = the number, <b>b</b> = the clock size (${p}), <b>q</b> = whole part of a \u00F7 b, <b>r</b> = a \u2212 q \u00D7 b = a mod b (remainder). Each row says a = q \u00D7 b + r.`,head:['a','b','q','r'],rows:remRows},fields:[],
    tip:`Example: 100 mod 7. 100 \u00F7 7 = 14.28\u2026, so q = 14. q \u00D7 b = 14 \u00D7 7 = 98, then r = 100 \u2212 98 = 2.`,helpers:[{t:'mod',n:p}],
    show:hwEq(...P.rem.map(x=>hwRemShow(x,p)))});
  const repStep=(id,title,base,e,pre,what,why,after,showTitle)=>{const T=hwDhRepGrid(base,e,p,pre,{title:`${base}^${e} mod ${p}`});
    return {id,title,text:what,why,grid:T.grid,fields:[],tip:`Row by row. Use the result of the row above, never the raw number. If a result is not smaller than ${p}, divide again.`,helpers:[{t:'mod',n:p}],after,
      show:hwEq(...T.rows.map(r=>`row ${r.k}: ${r.prev} \u00D7 ${base} = ${r.raw};  ${hwRemShow(r.raw,p)}  \u2192 ${r.res}`))};};
  steps.push(repStep('A',`2. Alice: A = g^a mod p`,g,a,'a',`<p>The public clock size is <b>p = ${p}</b> and the public base is <b>g = ${g}</b>. Alice's secret is <b>a = ${a}</b>. She sends <b>A = g<sup>a</sup> mod p</b> = ${g}<sup>${a}</sup> mod ${p}.</p><p>Do not work out ${g}<sup>${a}</sup> in one go, it gets big. Multiply by ${g} <b>one hop at a time</b> and wrap around after <b>every</b> hop. Row 1 is ready for you.</p>`,
    'Wrapping at every step keeps the numbers small. Real Diffie\u2013Hellman does exactly this, with numbers of 600 digits.',`<p>So <b>A = ${A}</b>. Alice publishes it for everyone to see.</p>`));
  steps.push(repStep('B',`3. Bob: B = g^b mod p`,g,b,'b',`<p>Bob's secret is <b>b = ${b}</b>. He sends <b>B = g<sup>b</sup> mod p</b> = ${g}<sup>${b}</sup> mod ${p}. Same table, ${b} rows.</p>`,
    'Alice and Bob never tell each other a or b. Only A and B travel.',`<p>So <b>B = ${B}</b>. Everyone sees ${A} and ${B}, nobody sees ${a} or ${b}.</p>`));
  const SQ=hwDhSqGrid(g,b,p,'q',{req:false,title:`Square-and-multiply for ${g}^${b} mod ${p}`});
  steps.push({id:'sq',title:'4. A shortcut: square and multiply',text:`<p>Waiting ${b} rows is slow, and real exponents have hundreds of digits. There is a shortcut, <a href="#clock-lesson-6">taught on the Clock tab</a>. Write the exponent <b>${b}</b> in binary by halving: ${(()=>{const r=[];let n=b;while(n>0){r.push(`${n}\u00F72 \u2192 remainder ${n%2}`);n=Math.floor(n/2);}return r.join(', ');})()}. Read the remainders from the bottom up: <b>${b.toString(2)}</b>.</p><p>Now square again and again (each row squares the row above and wraps), and multiply the squares together only where the bit is 1. This table is <b>optional practice</b>: it must give the same B as step 3.</p>`,
    why:'This is how computers do it: about 2000 squarings for a 2048-bit exponent, instead of an impossible number of single hops.',
    grid:SQ.grid,fields:[F('Bsq',`${g}^${b} mod ${p} by the shortcut =`,B,{w:4,hints:[v=>`The running product in the last row is the answer. It should equal B from step 3 (${B}).`]})],
    tip:`Row 0 is ready. Row i squares the square above it, then wraps. The running product only changes when the bit is 1.`,helpers:[{t:'mod',n:p},{t:'bin',n:b}],
    after:`<p>Same answer, much less work: ${SQ.tr.rows.length} rows instead of ${b}.</p>`,
    show:hwEq(...SQ.tr.rows.map(r=>`row ${r.i}: bit ${r.bit}, square ${r.sq}${r.bit?`, running product ${r.prevRun} \u00D7 ${r.sq} \u2192 ${r.run}`:', running product stays '+r.run}`),`result ${SQ.tr.result}`)});
  const sStep=(id,title,base,e,pre,tr,text,whoseId,show)=>{const R=hwDhRepGrid(base,e,p,pre,{req:false,title:`Way 1: hop by hop, ${base}^${e} mod ${p}`}),S=hwDhSqGrid(base,e,p,pre+'q',{req:false,title:`Way 2: square and multiply, ${base}^${e} mod ${p}`});
    return {id,title,text,why:'Alice used b-free numbers only (B and her own a). Bob will use A and his own b and land on the same number.',
      variants:[{id:'rep',label:'Hop by hop',intro:`<p>The same table as steps 2 and 3, with base ${base} and ${e} rows.</p>`,grid:R.grid,show:hwEq(...R.rows.map(r=>`row ${r.k}: ${r.prev} \u00D7 ${base} = ${r.raw} \u2192 ${r.res}`))},
        {id:'sq',label:'Square and multiply',intro:`<p>The shortcut table from step 4.</p>`,grid:S.grid,show:hwEq(...tr.rows.map(r=>`row ${r.i}: bit ${r.bit}, square ${r.sq}, running product ${r.run}`))}],
      fields:[F(whoseId,`${base}^${e} mod ${p} =`,s,{w:4,hints:[v=>`Use the last result of whichever table you filled (hop by hop: row ${e}, or the last running product).`,v=>v===base?`That is just the base. Do all ${e} hops.`:null]})],
      tip:`Pick either table (they give the same number). Check each row with the Check button.`,helpers:[{t:'mod',n:p}],after:show,
      show:hwEq(`${base}^${e} mod ${p} = ${s}`)};};
  steps.push(sStep('sA',`5. Alice's shared number s = B^a mod p`,B,a,'x',P.tSA,`<p>Alice gets <b>B = ${B}</b> from Bob. She raises it to <b>her own secret a = ${a}</b>: <b>s = B<sup>a</sup> mod p</b> = ${B}<sup>${a}</sup> mod ${p}. Pick either way to do it (hop by hop, or the shortcut).</p>`,'sAv',`<p>Alice's shared number: <b>s = ${s}</b>.</p>`));
  steps.push(sStep('sB',`6. Bob's shared number s = A^b mod p`,A,b,'y',P.tSB,`<p>Bob gets <b>A = ${A}</b> from Alice. He raises it to <b>his own secret b = ${b}</b>: <b>s = A<sup>b</sup> mod p</b> = ${A}<sup>${b}</sup> mod ${p}.</p>`,'sBv',`<p>Bob's shared number: <b>s = ${s}</b>.</p>`));
  steps.push({id:'cmp',title:'7. Do they match?',text:`<p>Compare your answers from steps 5 and 6.</p><p>Why must they match? Alice computed (g<sup>b</sup>)<sup>a</sup> = g<sup>ab</sup>. Bob computed (g<sup>a</sup>)<sup>b</sup> = g<sup>ab</sup>. Same number: ${g}<sup>${a}\u00D7${b}</sup> = ${g}<sup>${a*b}</sup> mod ${p}.</p>`,
    why:'The matching number s is the shared secret. It was never sent over the wire.',
    fields:[F('smt','Alice\'s s =',s,{w:4,hints:[v=>'Use the answer you found in step 5.']}),F('sm2','Bob\'s s =',s,{w:4,hints:[v=>'Use the answer you found in step 6.']}),F('same','Same number?',true,{kind:'yn',w:4,hint:()=>'Compare your two answers. If they differ, one table above has a slip: use Show me to compare row by row.'})],
    tip:'If they differ, go back to step 5 or 6 and check each row against the legend.',
    after:`<p><b>Match.</b> Both parties hold s = ${s}. Eve saw only p = ${p}, g = ${g}, A = ${A}, B = ${B}.</p>`,
    show:hwEq(`Alice: ${B}^${a} mod ${p} = ${s}`,`Bob: ${A}^${b} mod ${p} = ${s}`,'same: yes')});
  // Eve: hop count
  const eveRows=[['0: start at 1','1']];const ev=dhPowers(g,p,P.eve.k);
  ev.forEach((v,i)=>{const prev=i?ev[i-1]:1,raw=prev*g;eveRows.push([`${i+1}: (row ${i} result) \u00D7 ${g}, wrapped`,{f:F('e'+(i+1),`hop ${i+1}`,v,{w:4,hints:[hwRemHint(raw,p),v2=>`Take ${prev} \u00D7 ${g} = ${raw}. ${hwRemMsg(raw,p)}`]})}]);});
  steps.push({id:'eve',title:`8. Eve: count the hops`,text:`<p>Eve sees <b>A = ${A}</b>. To find Alice's secret she hops ${g}, ${g}\u00B2, ${g}\u00B3 \u2026 (always wrapping mod ${p}) until she lands on <b>${A}</b>. The number of hops is Alice's secret a.</p><p>Do her hops: multiply by ${g}, wrap, repeat, until you reach ${A}.</p>`,
    why:`With p = ${p} this takes a few hops. With a 600-digit p the number of hops is astronomically large: that is why real sizes are safe from this attack.`,
    grid:{legend:`Each row: previous result \u00D7 ${g}, then the remainder after \u00F7 ${p}. Stop when the result equals A = ${A}.`,head:['hop','result'],rows:eveRows},
    fields:[F('ea','How many hops until you reach A? That is a =',a,{w:4,hints:[v=>v===a+1||v===a-1?'Count the rows again. The first hop gives g itself (row 1).':null,v=>`Count the rows in your table: the row where the result is ${A} is the hop number.`]})],
    tip:`If she lands on ${A} after k hops, Alice's secret is k. Here Eve can do it in seconds. Real sizes make it impossible.`,
    after:`<p><b>Done.</b> Eve found a = ${a} after ${a} hops, because the clock is tiny (p = ${p}). Real clocks have 600 digits: hopping would take longer than the age of the universe. This is a toy, not real security.</p>`,
    show:hwEq(...ev.map((v,i)=>`hop ${i+1}: ${v}`),`${A} reached after ${a} hops, so a = ${a}`)});
  return steps;
}

/* ===== Clock arithmetic worksheet (tab 0) ===== */
export function hwCk(seed){
  const rng=mulberry32((seed|0)||1);let cn,xs,m,g,e,a,b,x,mb,bad;
  const rowsOk=(A,B)=>hwEuclid(A,B).steps.length;
  if((seed|0)===1){cn=12;xs=[100,250];m=17;g=3;e=9;a=11;b=4;x=7;mb=12;bad=8;}
  else{cn=7+Math.floor(rng()*11);xs=[0,1].map(()=>{const Q=4+Math.floor(rng()*15);return Q*cn+1+Math.floor(rng()*(cn-1));});
    m=hwPick(rng,[11,13,17,19,23]);g=hwPick(rng,dhRoots(m).filter(v=>v<=m-2));e=6+Math.floor(rng()*5);
    for(let t=0;t<300;t++){a=hwPick(rng,[3,5,7,9,11,15,17,19,21,23]);if(rowsOk(26,a)>=3)break;}
    b=3+Math.floor(rng()*18);x=2+Math.floor(rng()*23);
    mb=hwPick(rng,[12,15,18,20,21,24,28,30]);const cand=[];for(let v=4;v<=mb-2;v++){const gg=gcd(mb,v);if(gg>1&&gg<v)cand.push(v);}bad=hwPick(rng,cand);}
  const inv=modinv(a,26),raw=a*x+b,y=raw%26,u=((y-b)%26+26)%26,v=inv*u;
  return {cn,xs,m,g,e,a,b,x,inv,raw,y,u,v,back:v%26,mb,bad,gB:hwEuclid(mb,bad),pow:dhPow(g,e,m),rows:dhRepMul(g,e,m),tr:hwModTrace(g,e,m)};}
export function hwCkSteps(P){
  const steps=[],{cn,m,g,e,a,b,x,inv,mb,bad}=P,L=c=>String.fromCharCode(65+c);
  const remRows=P.xs.map((v,i)=>{const q=Math.floor(v/cn);
    return [String(v),String(cn),{f:F('rq'+i,`${v} \u00F7 ${cn}: whole part q`,q,{w:4,hints:[w=>Math.round(v/cn)===w&&w!==q?`You rounded up. Keep only the whole part: ${v} \u00F7 ${cn} = ${(v/cn).toFixed(3)}\u2026 so q = ${q}.`:null,w=>`q = whole part of ${v} \u00F7 ${cn} = ${(v/cn).toFixed(3)}\u2026 (drop the decimals).`]})},
      {f:F('rr'+i,`${v} mod ${cn}`,v-q*cn,{w:4,hints:[w=>w>=cn?`A remainder is smaller than ${cn}. q was too small.`:null,w=>`q \u00D7 b = ${q} \u00D7 ${cn} = ${q*cn}, then r = ${v} \u2212 ${q*cn}.`]})}];});
  steps.push({id:'rem',title:'1. Remainders with a calculator',text:`<p>On a clock with <b>${cn}</b> marks, going past ${cn-1} wraps back to 0, just as 13:00 becomes 1 o'clock. The number you land on is the <b>remainder</b>, written <b>x mod ${cn}</b>.</p><p>You only need a basic calculator:</p><ol><li>Divide a by ${cn}.</li><li>Keep only the <b>whole part</b> q (ignore the decimals).</li><li>Multiply q \u00D7 ${cn}.</li><li>Subtract: r = a \u2212 q \u00D7 ${cn}. That is the remainder.</li></ol><p>Practise on two numbers.</p>`,
    why:'Every other worksheet in this tool is "multiply, then wrap around with a remainder". Get this one smooth and the rest is repetition.',
    grid:{legend:`<b>a</b> = the number, <b>b</b> = the clock size (${cn}), <b>q</b> = whole part of a \u00F7 b, <b>r</b> = a \u2212 q \u00D7 b = a mod b (the remainder). Each row says a = q \u00D7 b + r.`,head:['a','b','q','r'],rows:remRows},fields:[],
    tip:`Example: 100 mod 7. 100 \u00F7 7 = 14.28\u2026, so q = 14. q \u00D7 b = 14 \u00D7 7 = 98, then r = 100 \u2212 98 = 2.`,helpers:[{t:'mod',n:cn}],
    show:hwEq(...P.xs.map(v=>hwRemShow(v,cn)))});
  const T=hwDhRepGrid(g,e,m,'p',{title:`${g}^${e} mod ${m}`});
  steps.push({id:'pow',title:'2. A power, one hop at a time',text:`<p>Work out <b>${g}<sup>${e}</sup> mod ${m}</b> on the clock of ${m}. Do <b>not</b> compute ${g}<sup>${e}</sup> = ${Math.pow(g,e).toLocaleString('en-US')} first. Multiply by ${g} <b>one hop at a time</b> and wrap around after <b>every</b> hop, so the numbers never get bigger than ${m*g}. Row 1 is ready for you.</p>`,
    why:'Wrapping early keeps every number small enough for a basic calculator, even when the true power would have hundreds of digits.',
    grid:T.grid,fields:[],tip:`Row by row. Use the result of the row above, never the raw number. If a result is not smaller than ${m}, divide again.`,helpers:[{t:'mod',n:m}],
    after:`<p>So <b>${g}<sup>${e}</sup> mod ${m} = ${P.pow}</b>.</p>`,
    show:hwEq(...T.rows.map(r=>`row ${r.k}: ${r.prev} \u00D7 ${g} = ${r.raw};  ${hwRemShow(r.raw,m)}  \u2192 ${r.res}`))});
  const SQ=hwDhSqGrid(g,e,m,'q',{req:false,title:`Square-and-multiply for ${g}^${e} mod ${m}`});
  steps.push({id:'sq',title:'3. The shortcut: square and multiply',text:`<p>Optional practice. Write the exponent <b>${e}</b> in binary by halving: ${(()=>{const r=[];let n=e;while(n>0){r.push(`${n}\u00F72 \u2192 remainder ${n%2}`);n=Math.floor(n/2);}return r.join(', ');})()}. Read the remainders from the bottom up: <b>${e.toString(2)}</b>.</p><p>Each row squares the row above (then wraps). Multiply the squares into the running product only where the bit is 1. It must give the same answer as step 2.</p>`,
    why:'This is how computers do it: about 2000 squarings for a 2048-bit exponent, instead of an impossible number of single hops.',
    grid:SQ.grid,fields:[F('sqr',`${g}^${e} mod ${m} by the shortcut =`,P.pow,{w:4,hints:[w=>`The running product in the last row is the answer. It should equal your answer from step 2 (${P.pow}).`]})],
    tip:`Row 0 is ready. Row i squares the square above it, then wraps. The running product only changes when the bit is 1.`,helpers:[{t:'mod',n:m},{t:'bin',n:e}],
    after:`<p>Same answer with ${SQ.tr.rows.length} rows instead of ${e}.</p>`,
    show:hwEq(...SQ.tr.rows.map(r=>`row ${r.i}: bit ${r.bit}, square ${r.sq}${r.bit?`, running product ${r.prevRun} \u00D7 ${r.sq} \u2192 ${r.run}`:', running product stays '+r.run}`),`result ${SQ.tr.result}`)});
  const G=hwEuTable(mb,bad,'cg',{req:true,gcdId:'cgg',title:`Euclid table for gcd(${bad}, ${mb})`});
  steps.push({id:'gcd',title:'4. Which numbers can be "divided by"?',text:`<p>On a clock, <b>dividing by ${bad}</b> means finding a number <b>t</b> with ${bad} \u00D7 t landing on 1. That only works if ${bad} and the clock size ${mb} share <b>no common factor</b>, i.e. their <b>gcd</b> is 1.</p><p><b>Euclid's table</b> finds the gcd with divide, multiply, subtract. Fill it in for ${bad} on a clock of ${mb}.</p>`,
    why:'This is the test used everywhere: RSA, elliptic curves and the lock-and-unlock lab all start with "is the gcd 1?"',
    grids:[G.grid],fields:[F('cinv',`Does ${bad} have an inverse on a clock of ${mb}?`,false,{kind:'yn',w:3,hint:()=>`The gcd is ${P.gB.g}, not 1, so no number times ${bad} ever lands on 1 (multiples of ${bad} only reach multiples of ${P.gB.g}).`})],
    tip:`Each row: divide a by b and keep the whole part (that is q). Multiply q \u00D7 b, then subtract: r = a \u2212 q \u00D7 b. Next row: a = old b, b = old r. When r = 0, the last non-zero r is the gcd.`,helpers:[{t:'mod',n:mb},{t:'gcd'}],
    after:`<p>gcd(${bad}, ${mb}) = ${P.gB.g}. Because it is bigger than 1, there is <b>no inverse</b>: multiplying by ${bad} on this clock can only land on multiples of ${P.gB.g}.</p>`,
    show:hwEq(...G.show)+`<p>gcd = ${P.gB.g}, so no inverse.</p>`});
  const I=hwEuTable(26,a,'ci',{ext:true,req:true,invId:'cinvv',title:`Extended Euclid table: inverse of ${a} on the clock of 26`});
  steps.push({id:'inv',title:`5. The inverse of ${a} on a clock of 26`,text:`<p>Now a number that does work: <b>${a}</b> on a clock of <b>26</b>. We want <b>t</b> with <b>(${a} \u00D7 t) mod 26 = 1</b>. The Euclid table, with two extra columns <b>s</b> and <b>t</b>, finds it with a calculator.</p><p>Fill in the rows. When <b>r = 1</b>, that row's <b>t</b> is the inverse (add 26 if it is negative). Finish with the check rows.</p>`,
    why:'The inverse is what "undoes" a multiplication on the clock, exactly like dividing undoes multiplying on a normal calculator.',
    grids:[I.grid],fields:[],tip:`Rows 1 and 2 are the start rows. For each new row: s = (s two rows up) \u2212 q \u00D7 (s one row up), and t the same way.`,helpers:[{t:'mod',n:26},{t:'gcd'}],
    after:`<p>So <b>${a}<sup>\u22121</sup> = ${inv}</b> on a clock of 26. Check: ${a} \u00D7 ${inv} = ${a*inv} = ${(a*inv-1)/26} \u00D7 26 + 1.</p>`,
    show:hwEq(...I.show)});
  steps.push({id:'cipher',title:`6. Lock and unlock the letter ${L(x)}`,text:`<p>Use it. Letters become numbers (A = 0, B = 1, \u2026, Z = 25). The toy lock is <b>y = (${a} \u00D7 x + ${b}) mod 26</b>. The letter <b>${L(x)}</b> is <b>x = ${x}</b>.</p><p>Lock it, then unlock it with the inverse <b>${inv}</b>: first take away ${b} (add 26 if you go negative), then multiply by ${inv}, then wrap.</p>`,
    why:'Locking multiplies and wraps. Unlocking multiplies by the inverse and wraps. That works only because the gcd was 1.',
    fields:[F('craw',`${a} \u00D7 ${x} + ${b} =`,P.raw,{w:4,hints:[w=>`Multiply first: ${a} \u00D7 ${x} = ${a*x}, then add ${b}.`]}),
      F('cy',`locked y = that mod 26 =`,P.y,{w:4,hints:[hwRemHint(P.raw,26),w=>hwRemMsg(P.raw,26)]}),
      F('cu',`y \u2212 ${b} (add 26 if negative) =`,P.u,{w:4,hints:[w=>P.y-b<0&&w===P.y-b?`It is negative, so add 26.`:null,w=>`${P.y} \u2212 ${b} = ${P.y-b}${P.y-b<0?', add 26':''}.`]}),
      F('cv',`${inv} \u00D7 that =`,P.v,{w:4,hints:[w=>`Multiply ${inv} \u00D7 ${P.u}.`]}),
      F('cb',`that mod 26 (should be ${x}) =`,P.back,{w:4,hints:[hwRemHint(P.v,26),w=>hwRemMsg(P.v,26)]})],
    tip:`Lock: multiply, add, wrap. Unlock: subtract, multiply by the inverse, wrap. You must land back on x = ${x}.`,helpers:[{t:'mod',n:26}],
    after:`<p><b>Round trip done.</b> ${L(x)} \u2192 ${P.y} (${L(P.y)}) \u2192 back to ${P.back} (${L(P.back)}). This is a <b>toy</b> cipher: with only a few hundred keys anyone can try them all. Next, the Diffie\u2013Hellman tab uses the same clock to agree on a key in public.</p>`,
    show:hwEq(`${a} \u00D7 ${x} + ${b} = ${P.raw}`,hwRemShow(P.raw,26),`y = ${P.y} (${L(P.y)})`,`${P.y} \u2212 ${b} = ${P.y-b}${P.y-b<0?' + 26 = '+P.u:''}`,`${inv} \u00D7 ${P.u} = ${P.v}`,hwRemShow(P.v,26),`back = ${P.back} (${L(P.back)})`)});
  return steps;
}
// ==HAND-END==

