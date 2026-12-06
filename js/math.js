// ==MATH-BEGIN==
/* ---------- tiny utilities ---------- */
export function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
export function mod(x,m){return ((x%m)+m)%m;}
export function gcd(a,b){a=Math.abs(a);b=Math.abs(b);while(b){[a,b]=[b,a%b];}return a;}
export function egcd(a,b){let r0=a,r1=b,s0=1,s1=0;while(r1!==0){const q=Math.floor(r0/r1);[r0,r1]=[r1,r0-q*r1];[s0,s1]=[s1,s0-q*s1];}return [r0,s0];}
export function modinv(a,m){const [g,x]=egcd(mod(a,m),m);return g===1?mod(x,m):null;}
export function modpowBig(b,e,m){m=BigInt(m);b=BigInt(b)%m;e=BigInt(e);let r=1n;while(e>0n){if(e&1n)r=r*b%m;b=b*b%m;e>>=1n;}return r;}
export function sieve(n){const s=new Uint8Array(n+1),out=[];for(let i=2;i<=n;i++){if(!s[i]){out.push(i);for(let j=i*i;j<=n;j+=i)s[j]=1;}}return out;}

/* ---------- RSA ---------- */
export function validEs(phi){const out=[];for(const c of [3,5,7,11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71,73,79,83,89,97,101,257,65537])if(c<phi&&gcd(c,phi)===1)out.push(c);return out;}
export function rsaKeys(p,q,e){
  const phi=(p-1)*(q-1),ev=validEs(phi);
  if(e==null||!ev.includes(e))e=(phi>1000&&ev.includes(17))?17:(ev.includes(5)?5:ev[0]);
  return {N:p*q,phi,e,d:modinv(e,phi),validE:ev};
}
export function countCoprime(N){let c=0;for(let i=1;i<=N;i++)if(gcd(i,N)===1)c++;return c;}
export function printable(code){return (code>=32&&code<=126)?String.fromCharCode(code):'\u00B7';}
export function labClean(s){return [...String(s)].filter(ch=>{const c=ch.charCodeAt(0);return c>=32&&c<=126;}).slice(0,16).join('');}
/* number of candidate divisors tried by "2, then every odd number" trial division until it hits the smaller prime */
export function trialAttemptsForSmallestFactor(f){return f===2?1:(f+1)/2;}
export function log10TrialAttempts(bits){return (bits/2-1)*Math.LN2/Math.LN10;}          // balanced semiprime: ~2^(bits/2)/2
export function log10GNFS(bits){const lnN=bits*Math.LN2;const c=Math.cbrt(64/9);return c*Math.cbrt(lnN)*Math.pow(Math.log(lnN),2/3)/Math.LN10;} // L_N[1/3,(64/9)^(1/3)], o(1) dropped
export function log10Shor(bits){return 3*Math.log10(bits);}                               // ~bits^3 gate-count shape, constants omitted

/* ---------- Elliptic curves ---------- */
export function ecAddReal(P,Q,a){
  // null = point at infinity. returns {pt, lam, third, kind}
  if(!P)return {pt:Q,kind:'id'};
  if(!Q)return {pt:P,kind:'id'};
  const eq=Math.abs(P[0]-Q[0])<1e-9;
  if(eq&&Math.abs(P[1]+Q[1])<1e-9)return {pt:null,kind:'vertical'};
  let lam,kind;
  if(eq){ if(Math.abs(P[1])<1e-12)return {pt:null,kind:'vertical'}; lam=(3*P[0]*P[0]+a)/(2*P[1]);kind='tangent'; }
  else {lam=(Q[1]-P[1])/(Q[0]-P[0]);kind='chord';}
  const x3=lam*lam-P[0]-Q[0];
  const y3=P[1]+lam*(x3-P[0]);   // third intersection of line with curve
  return {pt:[x3,-y3],third:[x3,y3],lam,kind};
}
export function ecAddFp(P,Q,a,p){
  if(!P)return Q; if(!Q)return P;
  let lam;
  if(P[0]===Q[0]){
    if(mod(P[1]+Q[1],p)===0)return null;
    lam=mod((3*P[0]*P[0]+a)*modinv(2*P[1],p),p);
  } else lam=mod((Q[1]-P[1])*modinv(mod(Q[0]-P[0],p),p),p);
  const x3=mod(lam*lam-P[0]-Q[0],p);
  return [x3,mod(lam*(P[0]-x3)-P[1],p)];
}
export function ecMulFp(k,P,a,p){ // double-and-add; returns {pt, ops}
  let R=null,ops=[];
  const bits=k.toString(2);
  for(let i=0;i<bits.length;i++){
    if(i>0){R=ecAddFp(R,R,a,p);ops.push('double');}
    if(bits[i]==='1'){ if(i>0||true){ R=ecAddFp(R,P,a,p); if(i>0)ops.push('add P'); else ops.push('start at P'); } }
  }
  return {pt:R,ops};
}
export function fpPoints(a,b,p){
  const sq=new Map();
  for(let y=0;y<p;y++){const s=y*y%p;if(!sq.has(s))sq.set(s,[]);sq.get(s).push(y);}
  const pts=[];
  for(let x=0;x<p;x++){const r=mod(x*x*x+a*x+b,p);const ys=sq.get(r);if(ys)for(const y of ys)pts.push([x,y]);}
  return pts;
}
export function fpSingular(a,b,p){return mod(4*a*a*a+27*b*b,p)===0;}
export function fpOrderOf(P,a,p,limit){let R=P,n=1;while(R&&n<=limit){R=ecAddFp(R,P,a,p);n++;}return R===null?n:null;}
export function fpBestGenerator(a,b,p){
  const pts=fpPoints(a,b,p),N=pts.length+1;let best=null,bo=0;
  for(const P of pts){const o=fpOrderOf(P,a,p,N+1);if(o&&o>bo){bo=o;best=P;if(o===N)break;}}
  return {G:best,order:bo,groupOrder:N,npts:pts.length};
}

/* ---------- 2D lattice toolbox ---------- */
export const V={add:(u,v)=>[u[0]+v[0],u[1]+v[1]],sub:(u,v)=>[u[0]-v[0],u[1]-v[1]],mul:(k,u)=>[k*u[0],k*u[1]],
  dot:(u,v)=>u[0]*v[0]+u[1]*v[1],cross:(u,v)=>u[0]*v[1]-u[1]*v[0],norm:u=>Math.hypot(u[0],u[1])};
export function mat2Mul(A,B){return [[A[0][0]*B[0][0]+A[0][1]*B[1][0],A[0][0]*B[0][1]+A[0][1]*B[1][1]],[A[1][0]*B[0][0]+A[1][1]*B[1][0],A[1][0]*B[0][1]+A[1][1]*B[1][1]]];}
export function mat2Det(A){return A[0][0]*A[1][1]-A[0][1]*A[1][0];}
export function mat2InvUni(U){const d=mat2Det(U);return [[U[1][1]*d,-U[0][1]*d],[-U[1][0]*d,U[0][0]*d]];} // exact inverse when det = +-1
/* rows of the result are the new basis vectors: b_i = sum_j U[i][j] * G[j] */
export function applyU(U,G){return [[U[0][0]*G[0][0]+U[0][1]*G[1][0],U[0][0]*G[0][1]+U[0][1]*G[1][1]],[U[1][0]*G[0][0]+U[1][1]*G[1][0],U[1][0]*G[0][1]+U[1][1]*G[1][1]]];}
export function basisStats(B){
  const l1=V.norm(B[0]),l2=V.norm(B[1]),det=Math.abs(V.cross(B[0],B[1]));
  const cos=V.dot(B[0],B[1])/(l1*l2||1);
  return {l1,l2,det,angle:Math.acos(Math.max(-1,Math.min(1,cos)))*180/Math.PI,defect:det>1e-12?l1*l2/det:Infinity,hadamard:det>1e-12?Math.sqrt(det/(l1*l2)):0};
}
export function gramSchmidt(B){const mu=V.dot(B[1],B[0])/V.dot(B[0],B[0]);return {mu,b1s:B[0].slice(),b2s:V.sub(B[1],V.mul(mu,B[0]))};}
/* Lagrange / Gauss reduction = 2D LLL. T (integer, unimodular) satisfies: reduced = T * original. */
export function gaussReduce(b1,b2){
  let u=b1.slice(),v=b2.slice(),T=[[1,0],[0,1]];const steps=[];
  for(let it=0;it<500;it++){
    if(V.norm(u)>V.norm(v)){[u,v]=[v,u];T=[T[1],T[0]];steps.push({kind:'swap',B:[u.slice(),v.slice()],T:T.map(r=>r.slice()),text:'swap b\u2081 \u2194 b\u2082 (keep b\u2081 the shorter one)'});}
    const uu=V.dot(u,u);if(uu<1e-18)break;
    const ratio=V.dot(u,v)/uu,mu=Math.round(ratio);
    if(mu===0)break;
    v=V.sub(v,V.mul(mu,u));T=[T[0],[T[1][0]-mu*T[0][0],T[1][1]-mu*T[0][1]]];
    steps.push({kind:'sub',mu,ratio,B:[u.slice(),v.slice()],T:T.map(r=>r.slice()),text:`b\u2082 \u2190 b\u2082 \u2212 (${mu})\u00B7b\u2081   (projection of b\u2082 on b\u2081 is ${ratio.toFixed(2)}\u00B7b\u2081, rounded to ${mu})`});
  }
  return {b1:u,b2:v,T,steps};
}
export function coordsReal(B,t){const d=V.cross(B[0],B[1]);return [V.cross(t,B[1])/d,V.cross(B[0],t)/d];}
export function combo(B,z){return [z[0]*B[0][0]+z[1]*B[1][0],z[0]*B[0][1]+z[1]*B[1][1]];}
export function babai(B,t){const x=coordsReal(B,t);const z=[Math.round(x[0]),Math.round(x[1])];return {x,z,pt:combo(B,z)};}
export function nearestLattice(B,t){
  const r=gaussReduce(B[0],B[1]),R=[r.b1,r.b2],b=babai(R,t);let best=null,bd=Infinity;
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const z=[b.z[0]+i,b.z[1]+j],pt=combo(R,z),d=V.norm(V.sub(pt,t));if(d<bd){bd=d;best=pt;}}
  return {pt:best,dist:bd};
}
export function randomUnimodular(rng,maxEntry,ops){
  let U=[[1,0],[0,1]];
  for(let i=0;i<(ops||5);i++){
    const k=(1+Math.floor(rng()*2))*(rng()<0.5?-1:1),w=rng()<0.5;
    const E=w?[[1,0],[k,1]]:[[1,k],[0,1]];
    const U2=mat2Mul(E,U);
    if(Math.max(...U2.flat().map(Math.abs))<=maxEntry)U=U2;
  }
  return U;
}
/* Babai-safe radius: the rounding cell is {sum x_i b_i : |x_i|<=1/2}; the largest disc inside it has radius min_i |b_i*|/2 */
export function safeRadius(B){const g=gramSchmidt(B);return Math.min(V.norm(g.b1s),V.norm(g.b2s))/2;}
export function randInDisc(rng,r){const a=rng()*2*Math.PI,d=r*Math.sqrt(rng());return [d*Math.cos(a),d*Math.sin(a)];}

/* ---------- toy LWE (Regev-style, one bit) ---------- */
export function lweKeygen(rng,q,n,m,B){
  const s=Array.from({length:n},()=>Math.floor(rng()*q));
  const A=[],b=[],e=[];
  for(let i=0;i<m;i++){
    const a=Array.from({length:n},()=>Math.floor(rng()*q));
    const ei=Math.floor(rng()*(2*B+1))-B;
    A.push(a);e.push(ei);b.push(mod(a.reduce((acc,x,j)=>acc+x*s[j],0)+ei,q));
  }
  return {q,n,m,B,s,A,b,e};
}
export function lweEncrypt(rng,key,bit){
  const {q,n,m}=key;const subset=[];let u=new Array(n).fill(0),v=0;
  for(let i=0;i<m;i++)if(rng()<0.5){subset.push(i);for(let j=0;j<n;j++)u[j]+=key.A[i][j];v+=key.b[i];}
  u=u.map(x=>mod(x,q));v=mod(v+bit*Math.floor(q/2),q);
  return {u,v,subset};
}
export function lweDecrypt(key,ct){
  const {q}=key;const d=mod(ct.v-ct.u.reduce((acc,x,j)=>acc+x*key.s[j],0),q);
  const noise=d<=q/2?d:d-q;      // signed distance from 0 (only meaningful for bit 0)
  return {d,bit:(d>q/4&&d<3*q/4)?1:0};
}

/* ---------- Lab: toy encrypt / decrypt of a short string ---------- */
export const UNI_LEVELS=[[[1,0],[0,1]],[[1,0],[1,1]],[[1,0],[2,1]],[[1,1],[2,3]],[[2,1],[3,2]],[[3,2],[4,3]],[[5,3],[8,5]]];
export function rsaLabEncrypt(str,K){return [...str].map(ch=>{const m=ch.charCodeAt(0);return {ch,m,c:Number(modpowBig(m,K.e,K.N))};});}
export function rsaLabDecrypt(items,K){return items.map(it=>{const m=Number(modpowBig(it.c,K.d,K.N));return {c:it.c,m,ch:printable(m)};});}
export function eccPickR(rng,G,order,Q,a,p){for(let t=0;t<200;t++){const r=1+Math.floor(rng()*(order-1));if(ecMulFp(r,Q,a,p).pt)return r;}return 1;}
export function eccLabEncrypt(str,a,p,G,k,r){
  const Q=ecMulFp(k,G,a,p).pt,R=ecMulFp(r,G,a,p).pt,S=ecMulFp(r,Q,a,p).pt;
  if(!S||!R)return null;
  return {Q,R,S,r,items:[...str].map(ch=>{const m=ch.charCodeAt(0);return {ch,m,mask:S[0],c:(m+S[0])%256};})};
}
export function eccLabDecrypt(enc,a,p,kUsed){
  const S=ecMulFp(kUsed,enc.R,a,p).pt;const mask=S?S[0]:0;
  return {S,items:enc.items.map(it=>{const m=mod(it.c-mask,256);return {c:it.c,mask,m,ch:printable(m)};})};
}
export function latLabEncrypt(str,G,U,rErr,rng){
  const Bp=applyU(U,G);
  return [...str].map(ch=>{const m=ch.charCodeAt(0),mv=[m>>4,m&15],v=combo(Bp,mv),e=randInDisc(rng,rErr);return {ch,m,mv,v,e,c:[v[0]+e[0],v[1]+e[1]]};});
}
export function latLabDecrypt(items,G,U){
  const Ui=mat2InvUni(U);
  return items.map(it=>{const b=babai(G,it.c),z=b.z,mv=[z[0]*Ui[0][0]+z[1]*Ui[1][0],z[0]*Ui[0][1]+z[1]*Ui[1][1]],code=mv[0]*16+mv[1];return {mv,snap:b.pt,code,ch:printable(code),ok:code===it.m};});
}
export function latLabAttack(items,Bp){
  return items.map(it=>{const b=babai(Bp,it.c),z=b.z,code=z[0]*16+z[1];return {mv:z,snap:b.pt,code,ch:printable(code),ok:code===it.m};});
}

/* ---------- hash-based signatures (toy SPHINCS+-style): SHA-256, truncated toy hash, hash chains, Lamport, Merkle ---------- */
export const SHA_K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
 0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
 0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
 0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
export function utf8Bytes(str){const out=[];for(const ch of String(str)){let c=ch.codePointAt(0);
  if(c<0x80)out.push(c);else if(c<0x800)out.push(0xc0|c>>6,0x80|c&63);else if(c<0x10000)out.push(0xe0|c>>12,0x80|c>>6&63,0x80|c&63);else out.push(0xf0|c>>18,0x80|c>>12&63,0x80|c>>6&63,0x80|c&63);}return out;}
export function sha256Words(str){ // returns 8 x uint32
  const b=utf8Bytes(str),L=b.length;b.push(0x80);while(b.length%64!==56)b.push(0);
  const bits=L*8;for(let i=7;i>=0;i--)b.push(i>=4?0:(bits>>>(i*8))&255); // length < 2^32 bits
  const Hh=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19],W=new Array(64);
  const rr=(x,n)=>(x>>>n)|(x<<(32-n));
  for(let o=0;o<b.length;o+=64){
    for(let i=0;i<16;i++)W[i]=(b[o+4*i]<<24|b[o+4*i+1]<<16|b[o+4*i+2]<<8|b[o+4*i+3])>>>0;
    for(let i=16;i<64;i++){const s0=rr(W[i-15],7)^rr(W[i-15],18)^(W[i-15]>>>3),s1=rr(W[i-2],17)^rr(W[i-2],19)^(W[i-2]>>>10);W[i]=(W[i-16]+s0+W[i-7]+s1)>>>0;}
    let [a,bb,c,d,e,f,g,hh]=Hh;
    for(let i=0;i<64;i++){const S1=rr(e,6)^rr(e,11)^rr(e,25),ch=(e&f)^(~e&g),t1=(hh+S1+ch+SHA_K[i]+W[i])>>>0,S0=rr(a,2)^rr(a,13)^rr(a,22),mj=(a&bb)^(a&c)^(bb&c),t2=(S0+mj)>>>0;
      hh=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=bb;bb=a;a=(t1+t2)>>>0;}
    Hh[0]=(Hh[0]+a)>>>0;Hh[1]=(Hh[1]+bb)>>>0;Hh[2]=(Hh[2]+c)>>>0;Hh[3]=(Hh[3]+d)>>>0;Hh[4]=(Hh[4]+e)>>>0;Hh[5]=(Hh[5]+f)>>>0;Hh[6]=(Hh[6]+g)>>>0;Hh[7]=(Hh[7]+hh)>>>0;
  }
  return Hh;
}
export function sha256Hex(str){return sha256Words(str).map(w=>w.toString(16).padStart(8,'0')).join('');}
/* toy hash: SHA-256, then keep only the first `bits` bits (8..32). Returns an integer. */
export function toyHash(str,bits){return sha256Words(str)[0]>>>(32-bits);}
export function toyHex(v,bits){return (v>>>0).toString(16).padStart(Math.ceil(bits/4),'0');}
export function toyBits(v,bits){return (v>>>0).toString(2).padStart(bits,'0');}
export function chainStep(v,bits){return toyHash('C'+toyHex(v,bits),bits);}
export function climb(v,n,bits){for(let i=0;i<n;i++)v=chainStep(v,bits);return v;}
/* Winternitz-style one-time signature with checksum. w in {2,4,16}; digest = first dbits bits of the toy hash of the message */
export function wotsParams(w,dbits){const lg=Math.log2(w),len1=Math.ceil(dbits/lg),maxSum=len1*(w-1);let len2=1;while(Math.pow(w,len2)<=maxSum)len2++;return {w,lg,dbits,len1,len2,len:len1+len2};}
export function msgDigest(msg,dbits){return toyHash('M'+msg,dbits);}
export function digitsOf(val,dbits,w){const P=wotsParams(w,dbits),out=[];for(let i=P.len1-1;i>=0;i--)out.push(Math.floor(val/Math.pow(w,i))%w);return out;}
export function wotsDigits(msg,w,dbits){
  const P=wotsParams(w,dbits),dg=msgDigest(msg,dbits),d=digitsOf(dg,dbits,w);
  let cs=0;for(const x of d)cs+=w-1-x;const c=[];for(let i=P.len2-1;i>=0;i--)c.push(Math.floor(cs/Math.pow(w,i))%w);
  return {digest:dg,msgDigits:d,checksum:cs,csDigits:c,all:d.concat(c)};
}
export function wotsKeygen(seed,w,bits,len){const chains=[];for(let i=0;i<len;i++){const ch=[toyHash('S'+seed+':'+i,bits)];for(let j=1;j<w;j++)ch.push(chainStep(ch[j-1],bits));chains.push(ch);}
  return {chains,tops:chains.map(c=>c[w-1])};}
export function wotsSign(key,digits){return digits.map((d,i)=>key.chains[i][d]);}
export function wotsTopsFromSig(sig,digits,w,bits){return sig.map((s,i)=>climb(s,w-1-digits[i],bits));}
export function leafOf(tops,bits){return toyHash('L'+tops.map(t=>toyHex(t,bits)).join(','),bits);}
export function nodeHash(l,r,bits){return toyHash('N'+toyHex(l,bits)+toyHex(r,bits),bits);}
export function merkleBuild(leaves,bits){const lv=[leaves.slice()];while(lv[lv.length-1].length>1){const a=lv[lv.length-1],n=[];for(let i=0;i<a.length;i+=2)n.push(nodeHash(a[i],a[i+1],bits));lv.push(n);}return lv;}
export function authPath(levels,idx){const p=[];for(let k=0;k<levels.length-1;k++){p.push(levels[k][idx^1]);idx>>=1;}return p;}
export function rootFromPath(leaf,idx,path,bits){const nodes=[leaf];let v=leaf;for(const s of path){v=(idx&1)?nodeHash(s,v,bits):nodeHash(v,s,bits);nodes.push(v);idx>>=1;}return {root:v,nodes};}
/* full toy scheme: 2^h one-time keys under one Merkle root */
export function hbsKeygen(seed,w,h,bits){const dbits=Math.min(bits,16),P=wotsParams(w,dbits),keys=[];
  for(let i=0;i<(1<<h);i++)keys.push(wotsKeygen(seed+'/'+i,w,bits,P.len));
  const leaves=keys.map(k=>leafOf(k.tops,bits)),levels=merkleBuild(leaves,bits);
  return {seed,w,h,bits,dbits,P,keys,leaves,levels,root:levels[levels.length-1][0]};}
export function hbsSign(K,msg,idx){const D=wotsDigits(msg,K.w,K.dbits);return {idx,digits:D.all,sig:wotsSign(K.keys[idx],D.all),path:authPath(K.levels,idx)};}
export function hbsVerify(pub,msg,S){ // pub = {root,w,h,bits}
  const dbits=Math.min(pub.bits,16),D=wotsDigits(msg,pub.w,dbits),tops=wotsTopsFromSig(S.sig,D.all,pub.w,pub.bits),leaf=leafOf(tops,pub.bits),r=rootFromPath(leaf,S.idx,S.path,pub.bits);
  return {ok:r.root===pub.root,digits:D.all,tops,leaf,nodes:r.nodes,root:r.root};}
/* reuse: two signatures under one key reveal min(d1,d2) on every chain. Anyone can then sign any digits >= that. */
export function wotsCanForge(revealedMin,digits){return digits.every((d,i)=>d>=revealedMin[i]);}
export function wotsReuseForge(K,m1,m2,maxTries){
  const a=wotsDigits(m1,K.w,K.dbits).all,b=wotsDigits(m2,K.w,K.dbits).all,mn=a.map((x,i)=>Math.min(x,b[i]));
  for(let t=0;t<(maxTries||20000);t++){const m='forged #'+t,d=wotsDigits(m,K.w,K.dbits).all;if(m!==m1&&m!==m2&&wotsCanForge(mn,d))return {msg:m,tries:t+1,digits:d,min:mn};}
  return {msg:null,tries:maxTries||20000,min:mn};
}
/* Lamport one-time signature on nb digest bits */
export function lamportKeygen(seed,nb,bits){const sk=[],pk=[];for(let i=0;i<nb;i++){const a=toyHash('LA'+seed+':'+i+':0',bits),b=toyHash('LA'+seed+':'+i+':1',bits);sk.push([a,b]);pk.push([chainStep(a,bits),chainStep(b,bits)]);}return {sk,pk,nb,bits};}
export function lamportBits(msg,nb){const d=toyHash('M'+msg,nb);return toyBits(d,nb).split('').map(Number);}
export function lamportSign(K,msg){return lamportBits(msg,K.nb).map((b,i)=>K.sk[i][b]);}
export function lamportVerify(K,msg,sig){const bs=lamportBits(msg,K.nb);return bs.every((b,i)=>chainStep(sig[i],K.bits)===K.pk[i][b]);}
export function lamportForge(K,known,maxTries){ // known = [{msg,sig}] signatures under the same key; find a new message we can sign
  const rev=[];for(let i=0;i<K.nb;i++)rev.push([null,null]);
  for(const k of known){lamportBits(k.msg,K.nb).forEach((b,i)=>{rev[i][b]=k.sig[i];});}
  for(let t=0;t<(maxTries||5000);t++){const m='forged #'+t;if(known.some(k=>k.msg===m))continue;const bs=lamportBits(m,K.nb);if(bs.every((b,i)=>rev[i][b]!=null))return {msg:m,tries:t+1,sig:bs.map((b,i)=>rev[i][b]),rev};}
  return {msg:null,rev};
}
/* expected brute-force work */
export function log10Tries(bits){return bits*Math.log10(2);}
export function preimageSearch(targetVal,bits,maxTries,start){for(let t=start||0;t<(start||0)+maxTries;t++){if(toyHash('guess '+t,bits)===targetVal)return {found:'guess '+t,tries:t+1};}return {found:null,tries:(start||0)+maxTries};}

/* ---------- code-based encryption (toy McEliece-style): Hamming codes, scrambling, decoding ---------- */
/* Hamming(7,4) in "position" order: positions 1..7 = p1 p2 d1 p3 d2 d3 d4, so the syndrome reads out the bad position in binary */
export const HAM_DATA_POS=[3,5,6,7],HAM_PAR_POS=[1,2,4];
export function hamEncode(d){const c=new Array(7).fill(0);HAM_DATA_POS.forEach((p,i)=>c[p-1]=d[i]&1);
  for(const pp of HAM_PAR_POS){let s=0;for(let p=1;p<=7;p++)if(p!==pp&&(p&pp))s^=c[p-1];c[pp-1]=s;}return c;}
export function hamSyndromeBits(y){return HAM_PAR_POS.map(pp=>{let s=0;for(let p=1;p<=7;p++)if(p&pp)s^=y[p-1];return s;});}
export function hamSyndrome(y){const b=hamSyndromeBits(y);return b[0]+2*b[1]+4*b[2];}
export function hamDecode(y){const pos=hamSyndrome(y),f=y.slice();if(pos)f[pos-1]^=1;return {pos,fixed:f,d:HAM_DATA_POS.map(p=>f[p-1]),syn:hamSyndromeBits(y)};}
export const HAM_H=[0,1,2].map(k=>[1,2,3,4,5,6,7].map(p=>(p>>k)&1)); // 3 x 7 parity-check matrix: column p = p in binary
/* three toy codes for one 4-bit nibble */
export const CODES={
 ham:{key:'ham',name:'Hamming(7,4)',n:7,t:1,enc:d=>hamEncode(d),dec:y=>{const r=hamDecode(y);return {d:r.d,fixed:r.fixed,info:r.pos?`syndrome points at position ${r.pos}`:'syndrome 000: no error seen',flips:r.pos?[r.pos-1]:[]};}},
 rep:{key:'rep',name:'Repeat each bit 3\u00D7 (12,4)',n:12,t:1,enc:d=>d.flatMap(b=>[b,b,b]),dec:y=>{const d=[],fixed=y.slice(),flips=[];for(let i=0;i<4;i++){const s=y[3*i]+y[3*i+1]+y[3*i+2],b=s>=2?1:0;d.push(b);for(let k=0;k<3;k++)if(y[3*i+k]!==b){fixed[3*i+k]=b;flips.push(3*i+k);}}return {d,fixed,info:'majority vote in each group of 3',flips};}},
 ham3:{key:'ham3',name:'Hamming(7,4), each bit 3\u00D7 (21,4)',n:21,t:3,enc:d=>hamEncode(d).flatMap(b=>[b,b,b]),dec:y=>{const maj=[],flips=[];for(let i=0;i<7;i++){const s=y[3*i]+y[3*i+1]+y[3*i+2];maj.push(s>=2?1:0);}
   const r=hamDecode(maj),fixed=[];r.fixed.forEach((b,i)=>{for(let k=0;k<3;k++){fixed.push(b);if(y[3*i+k]!==b)flips.push(3*i+k);}});return {d:r.d,fixed,info:'majority vote per group of 3, then the Hamming syndrome',flips};}}
};
export function codeGen(code){return [0,1,2,3].map(i=>code.enc([0,1,2,3].map(j=>j===i?1:0)));}           // 4 x n generator matrix
export function gf2VecMat(v,M){const n=M[0].length,out=new Array(n).fill(0);v.forEach((b,i)=>{if(b)for(let j=0;j<n;j++)out[j]^=M[i][j];});return out;}
export function gf2MatMul(A,B){return A.map(r=>gf2VecMat(r,B));}
export function gf2Inv(M){const n=M.length,A=M.map((r,i)=>r.concat([...Array(n)].map((_,j)=>i===j?1:0)));
  for(let c=0;c<n;c++){let p=c;while(p<n&&!A[p][c])p++;if(p===n)return null;[A[c],A[p]]=[A[p],A[c]];for(let r=0;r<n;r++)if(r!==c&&A[r][c])for(let k=0;k<2*n;k++)A[r][k]^=A[c][k];}
  return A.map(r=>r.slice(n));}
export function shuffleArr(rng,a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
export function nibbleBits(x){return [3,2,1,0].map(k=>(x>>k)&1);}
export function bitsNibble(b){return b[0]*8+b[1]*4+b[2]*2+b[3];}
/* key: S (4x4 invertible scramble), perm (private position j goes to public position perm[j]), Gpub = (S G) with columns moved by perm */
export function mceKeygen(codeKey,seed){
  const code=CODES[codeKey],rng=mulberry32(seed*7919+13),G=codeGen(code);let S,Si;
  for(let t=0;t<500;t++){S=[0,1,2,3].map(()=>[0,1,2,3].map(()=>rng()<.5?1:0));Si=gf2Inv(S);if(Si&&S.flat().reduce((a,b)=>a+b,0)>=7)break;}
  const perm=seed===0?[...Array(code.n).keys()]:shuffleArr(rng,[...Array(code.n).keys()]),SG=gf2MatMul(S,G),Gpub=SG.map(r=>{const o=new Array(code.n);r.forEach((b,j)=>o[perm[j]]=b);return o;});
  return {code:codeKey,n:code.n,t:code.t,seed,S,Si,perm,G,SG,Gpub};
}
export function randomError(rng,n,t){const pos=shuffleArr(rng,[...Array(n).keys()]).slice(0,t),e=new Array(n).fill(0);pos.forEach(p=>e[p]=1);return e;}
export function xorv(a,b){return a.map((x,i)=>x^b[i]);}
export function weight(v){return v.reduce((a,b)=>a+b,0);}
export function mceEncrypt(K,m,e){const cw=gf2VecMat(m,K.Gpub);return {m,cw,e,y:xorv(cw,e)};}
export function mceDecrypt(K,y){
  const code=CODES[K.code],yPriv=K.perm.map(pj=>y[pj]),r=code.dec(yPriv),mS=r.d,m=gf2VecMat(mS,K.Si);
  return {yPriv,dec:r,mS,m};
}
export function binom(n,k){if(k<0||k>n)return 0;let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return Math.round(r);}
export function log10Binom(n,k){let s=0;for(let i=1;i<=k;i++)s+=Math.log10(n-k+i)-Math.log10(i);return s;}
export function errorPatterns(n,t){const out=[];const rec=(start,left,cur)=>{if(left===0){out.push(cur.slice());return;}for(let i=start;i<n;i++){cur.push(i);rec(i+1,left-1,cur);cur.pop();}};rec(0,t,[]);return out;}
/* attacker without the structure: try error patterns of weight 0..t; a guess works when y - e is one of the public codewords */
export function mceAttack(Gpub,y,t){
  const n=y.length,cws=new Map();for(let x=0;x<16;x++)cws.set(gf2VecMat(nibbleBits(x),Gpub).join(''),x);
  let tries=0;const found=[];
  for(let w=0;w<=t;w++)for(const pat of errorPatterns(n,w)){tries++;const z=y.slice();pat.forEach(p=>z[p]^=1);const k=z.join('');if(cws.has(k)){found.push({m:cws.get(k),pat,tries});if(found.length===1&&w<t)continue;}}
  return {tries,found,candidates:found.length};
}
export function codeLabEncrypt(str,K,t,rng){return [...str].map(ch=>{const c=ch.charCodeAt(0);return {ch,code:c,nib:[c>>4,c&15].map(x=>{const m=nibbleBits(x),e=randomError(rng,K.n,t);return Object.assign({x},mceEncrypt(K,m,e));})};});}
export function codeLabDecrypt(items,K){return items.map(it=>{const nib=it.nib.map(n=>{const d=mceDecrypt(K,n.y);return Object.assign({},d,{x:bitsNibble(d.m)});}),code=nib[0].x*16+nib[1].x;return {code,ch:printable(code),nib,ok:code===it.code};});}

/* ---------- Diffie-Hellman (toy): clock arithmetic, powers, brute-force discrete log, toy masking ---------- */
export const dhPow=(g,e,p)=>Number(modpowBig(g,e,p));
export function dhPowers(g,p,n){const out=[];let x=1;for(let k=1;k<=n;k++){x=(x*g)%p;out.push(x);}return out;}      // g^1..g^n mod p
export function dhOrder(g,p){let x=1;for(let k=1;k<=p;k++){x=(x*g)%p;if(x===1)return k;}return 0;}                  // hops until we are back at 1
export function dhOrbit(g,p){const out=[];let x=1;for(let k=1;k<=p;k++){x=(x*g)%p;out.push(x);if(x===1)break;}return out;}  // every number g visits
export function dhIsGen(g,p){return dhOrder(g,p)===p-1;}
export function dhRoots(p){const out=[];for(let g=2;g<p;g++)if(dhIsGen(g,p))out.push(g);return out;}
/* Eve's brute force: hop g, g^2, g^3 ... until we land on A. tries = number of hops (= k). */
export function dhDlog(g,A,p){let x=1;for(let k=1;k<=p;k++){x=(x*g)%p;if(x===A)return {k,tries:k};}return {k:null,tries:p};}
export function dhExchange(p,g,a,b){const A=dhPow(g,a,p),B=dhPow(g,b,p),sA=dhPow(B,a,p),sB=dhPow(A,b,p);return {A,B,sA,sB,ok:sA===sB};}
/* "paint" model for the lesson: colours as amounts of (base, a, b) paint; the mix order never matters. */
export function dhPaint(){return {base:[1,0,0],A:[1,1,0],B:[1,0,1],mixAB:[1,1,1],eveAB:[2,1,1]};}
/* repeated multiplication with a reduction at EVERY step (what the By-hand table does) */
export function dhRepMul(base,e,p){const rows=[];let prev=1;for(let k=1;k<=e;k++){const raw=prev*base,res=raw%p;rows.push({k,prev,raw,res});prev=res;}return rows;}
/* toy "key": a keystream seeded by the shared number s (NOT secure: only for the lab) */
export function dhKeystream(s,p,n){const rng=mulberry32(((s*2654435761)^(p*40503)^0x5bd1e995)|0);const out=[];for(let i=0;i<n;i++)out.push(Math.floor(rng()*256));return out;}
export function dhMask(str,s,p){const cs=[...str],ks=dhKeystream(s,p,cs.length);return cs.map((ch,i)=>{const code=ch.charCodeAt(0)&255;return {ch,code,ks:ks[i],c:code^ks[i]};});}
export function dhUnmask(items,s,p){const ks=dhKeystream(s,p,items.length);return items.map((it,i)=>{const code=it.c^ks[i];return {c:it.c,ks:ks[i],code,ch:printable(code)};});}
/* the same masking, but Eve (or anyone) tries a wrong shared number */
export function dhMitm(p,g,a,b,e){const A=dhPow(g,a,p),B=dhPow(g,b,p),E=dhPow(g,e,p);
  return {A,B,E,aliceKey:dhPow(E,a,p),bobKey:dhPow(E,b,p),eveWithAlice:dhPow(A,e,p),eveWithBob:dhPow(B,e,p)};}

/* ===== Clock arithmetic (tab 0): pure helpers ===== */
/* extended Euclid as a textbook table: a = q*b + r on every row; s, t belong to r and satisfy s*a0 + t*b0 = r.
   The two start rows are (a0: s=1,t=0) and (b0: s=0,t=1). */
export function ckEuclid(a0,b0){const co=[{r:a0,s:1,t:0},{r:b0,s:0,t:1}],rows=[];let i=0;
  while(co[i+1].r!==0){const A=co[i],B=co[i+1],q=Math.floor(A.r/B.r),r=A.r-q*B.r;const C={r,s:A.s-q*B.s,t:A.t-q*B.t};co.push(C);rows.push({a:A.r,b:B.r,q,r,s:C.s,t:C.t});i++;}
  const g=co[co.length-2].r,last=co[co.length-2];
  return {rows,start:[co[0],co[1]],gcd:g,s:last.s,t:last.t,inv:g===1?((last.t%a0)+a0)%a0:null};}
export function ckUnits(n){const u=[];for(let x=1;x<n;x++)if(gcd(x,n)===1)u.push(x);return u;}      // numbers that have an inverse
export function ckImage(n,m){const seen=new Set();for(let x=0;x<n;x++)seen.add((x*m)%n);return [...seen].sort((a,b)=>a-b);}   // spots reached by "times m"
export function ckMultiples(a,n){const o=[];for(let k=1;k<=n;k++)o.push({k,v:(a*k)%n});return o;}
/* square-and-multiply for g^e mod n, as rows */
export function ckSqMul(g,e,n){const bits=e.toString(2).split('').reverse().map(Number),rows=[];let sq=g%n,run=1;
  bits.forEach((b,i)=>{if(i>0)sq=(sq*sq)%n;if(b)run=(run*sq)%n;rows.push({i,bit:b,sq,run});});return {rows,result:run%n};}
/* affine toy cipher on a clock of size n (26 letters or 97 symbols): y = a*x + b mod n */
export function ckSym(ch,n){const c=ch.charCodeAt(0);if(n===26){if(c>=65&&c<=90)return c-65;if(c>=97&&c<=122)return c-97;return null;}return (c>=32&&c<=126)?c-32:null;}
export function ckChar(v,n){return n===26?String.fromCharCode(65+v):(v<95?String.fromCharCode(32+v):'\u00B7');}
export function ckAffine(msg,n,a,b){const ia=modinv(a,n),out=[];
  for(const ch of [...String(msg)]){const x=ckSym(ch,n);
    if(x===null){out.push({ch,x:null,raw:null,y:null,yc:ch,m1:null,m2:null,back:null,bc:ch});continue;}
    const raw=a*x+b,y=raw%n,m1=y-b,m1n=((m1%n)+n)%n,m2=ia==null?null:ia*m1n,back=ia==null?null:m2%n;
    out.push({ch,x,raw,y,yc:ckChar(y,n),m1:m1n,m2,back,bc:back==null?'?':ckChar(back,n),upper:ch});}
  return {inv:ia,rows:out,text:out.map(r=>r.yc).join(''),plain:out.map(r=>r.bc).join('')};}
// ==MATH-END==

