// 인체 메시: 압축 해제, 목표(morph) 합성, 체중에 맞춘 부피 계산. three.js 와 무관한 순수 계산.
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};

async function unzip(b64){
  const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  const s=new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip')));
  return s.arrayBuffer();
}

export async function loadBody(b64){
  const buf=await unzip(b64);
  const len=new DataView(buf).getUint32(0,true);
  const H=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,len)));
  const at=4+len,{Q,N}=H;
  const raw=new Int32Array(buf,at+H.pos[0],H.pos[1]),base=new Float32Array(N*3);
  for(let i=0;i<N;i++)for(let k=0;k<3;k++)base[i*3+k]=raw[k*N+i]/Q;
  const idx=new Uint16Array(buf,at+H.idx[0],H.idx[1]);
  const targets={};
  for(const n in H.targets){
    const[[io,il],[vo,vl]]=H.targets[n];
    if(!il){targets[n]=null;continue}
    const di=new Uint16Array(buf,at+io,il),ix=new Uint16Array(il);let a=0;
    for(let i=0;i<il;i++){a=(a+di[i])&65535;ix[i]=a}
    targets[n]={ix,d:new Int16Array(buf,at+vo,vl),n:il};
  }
  const B={Q,N,base,idx,parts:H.parts,joints:H.joints,targets};
  B.region=labelRegions(B);
  return B;
}

const center=(P,ids)=>{const c=[0,0,0];for(const i of ids)for(let k=0;k<3;k++)c[k]+=P[i*3+k]/ids.length;return c};

// 정점별 부위 가중치: 0 몸통 1 왼팔 2 오른팔 3 왼다리 4 오른다리 5 머리·목
export const REGIONS=['trunk','la','ra','ll','rl','head'];
function labelRegions(B){
  const{N,base:P,idx,joints}=B,R=6,W=new Float32Array(N*R);
  const J={};for(const n in joints)J[n]=center(P,joints[n]);
  const arm=(s,p)=>{const a=J[s+'-shoulder'],b=J[s+'-elbow'],h=J[s+'-hand'];let best=1e9,t0=0;
    for(const[q,r,o]of[[a,b,0],[b,h,1]]){const v=[r[0]-q[0],r[1]-q[1],r[2]-q[2]],L=v[0]**2+v[1]**2+v[2]**2;
      let t=((p[0]-q[0])*v[0]+(p[1]-q[1])*v[1]+(p[2]-q[2])*v[2])/L;const tt=o?Math.max(0,t):clamp(t);
      const w=[p[0]-q[0]-tt*v[0],p[1]-q[1]-tt*v[1],p[2]-q[2]-tt*v[2]],d=Math.hypot(...w);if(d<best){best=d;t0=o+t;away=w}}
    return[best,t0]};let away=[0,0,0];const nor=normals(B,P);
  const hipY=J['l-upper-leg'][1],neckY=J.neck[1];
  for(let i=0;i<N;i++){
    const p=[P[i*3],P[i*3+1],P[i*3+2]],s=p[0]>=0?'l':'r';let r=0;
    const[d,t]=arm(s,p);
    // 옆구리는 팔과 마주 보고 있다(면이 팔 쪽을 향한다). 팔과 가까워도 몸통으로 본다
    const side=t>.2&&t<1&&(away[0]*nor[i*3]+away[1]*nor[i*3+1]+away[2]*nor[i*3+2])/(d||1)<-.12;
    if(t>0.12&&d<(t>0.45?1.6:1.02)&&!side)r=s==='l'?1:2;
    else if(p[1]>neckY-0.1&&Math.abs(p[0])<1.5)r=5;
    // 사타구니에서 골반 바깥쪽으로 비스듬히 올라가는 선 아래를 다리로 본다
    else if(p[1]<hipY-0.55+Math.abs(p[0])*0.55)r=s==='l'?3:4;
    W[i*R+r]=1;
  }
  // 이웃 정점으로 번지게 해서 경계를 부드럽게
  const nb=Array.from({length:N},()=>new Set());
  for(let i=0;i<idx.length;i+=3){const a=idx[i],b=idx[i+1],c=idx[i+2];nb[a].add(b).add(c);nb[b].add(a).add(c);nb[c].add(a).add(b)}
  let cur=W;const soft=n=>{for(let it=0;it<n;it++){const nx=new Float32Array(cur.length);for(let i=0;i<N;i++){const k=nb[i].size;for(let r=0;r<R;r++){let s=cur[i*R+r];for(const j of nb[i])s+=cur[j*R+r];nx[i*R+r]=s/(k+1)}}cur=nx}return cur};
  const color=soft(2);const skin=soft(7);
  // 살이 붙는 정도(1=배·엉덩이, 0=손발). 극단적 체형에서 표면을 부풀릴 때 쓴다
  let bulk=new Float32Array(N);const kneeY=J['l-knee'][1],ankY=J['l-ankle'][1],chestY=(J.neck[1]*.6+hipY*.4);
  for(let i=0;i<N;i++){const p=[P[i*3],P[i*3+1],P[i*3+2]],r=W.subarray(i*R,i*R+R);let v=.1;
    if(r[0])v=.75+.55*smooth(hipY-.8,hipY+.6,p[1])*(1-smooth(hipY+1.6,chestY+.4,p[1]))*(p[2]>0?1:.55);
    else if(r[1]||r[2]){const[,t]=arm(r[1]?'l':'r',p);v=t<1?.62-.22*clamp(t):.4*(1-smooth(1.25,1.9,t))}
    else if(r[3]||r[4])v=p[1]>kneeY?.42+.4*smooth(kneeY,hipY-.5,p[1]):.38*smooth(ankY+.1,kneeY-1,p[1]);
    else v=p[1]<neckY+.9?.38:.12;
    bulk[i]=v}
  for(let it=0;it<10;it++){const nx=new Float32Array(N);for(let i=0;i<N;i++){let t=bulk[i];for(const j of nb[i])t+=bulk[j];nx[i]=t/(nb[i].size+1)}bulk=nx}
  const own=new Uint8Array(N);for(const k of['tights','body'])for(let i=B.parts[k][0];i<B.parts[k][0]+B.parts[k][1];i++)own[idx[i]]=k==='body'?1:2;
  const cell=new Map(),key=(x,y,z)=>Math.floor(x/.7)*1e6+Math.floor(y/.7)*1e3+Math.floor(z/.7);
  for(let i=0;i<N;i++)if(own[i]===1){const k=key(P[i*3],P[i*3+1],P[i*3+2]);(cell.get(k)||cell.set(k,[]).get(k)).push(i)}
  for(let i=0;i<N;i++)if(own[i]===2){let b=-1,bd=1e9;for(let a=-1;a<2;a++)for(let c=-1;c<2;c++)for(let e=-1;e<2;e++)for(const j of cell.get(key(P[i*3]+a*.7,P[i*3+1]+c*.7,P[i*3+2]+e*.7))||[]){const d=(P[i*3]-P[j*3])**2+(P[i*3+1]-P[j*3+1])**2+(P[i*3+2]-P[j*3+2])**2;if(d<bd){bd=d;b=j}}
    if(b>=0){for(let r=0;r<R;r++){W[i*R+r]=W[b*R+r];color[i*R+r]=color[b*R+r];skin[i*R+r]=skin[b*R+r]}bulk[i]=bulk[b]}}
  return{hard:W,color,skin,J,bulk};
}

// 목표값 합성. p:{sex:'M'|'F',age,muscle,weight,height, local:{이름:값}}
export const EXPR={'x-smile':.3,'x-browin-l':-.35,'x-browin-r':-.35};
export function morph(B,p){
  const s=p.sex==='M'?'male':'female',out=B.base.slice();
  const add=(n,v)=>{const t=B.targets[n];if(!t||Math.abs(v)<1e-4)return;const{ix,d,n:m}=t,q=v/B.Q;for(let i=0;i<m;i++){const o=ix[i]*3;out[o]+=d[i]*q;out[o+1]+=d[m+i]*q;out[o+2]+=d[2*m+i]*q}};
  const old=p.age>25?clamp((p.age-25)/60):0,child=p.age<20?clamp((20-p.age)/9):0,young=1-old-child;
  const tri=v=>[['min',Math.max(0,1-2*v)],['max',Math.max(0,2*v-1)]];
  const mm=tri(p.muscle),ww=tri(p.weight);
  const full=a=>{const r=a.map(([k,v])=>[k,v]);r.push(['average',Math.max(0,1-a[0][1]-a[1][1])]);return r};
  for(const[a,f]of[['young',young],['old',old],['child',child]]){if(f<=0)continue;
    add(`race-${s}-${a}`,f);
    for(const[m,x]of full(mm))for(const[w,y]of full(ww))if(x*y)add(`u-${s}-${a}-${m}-${w}`,f*x*y)}
  for(const[k,v]of tri(p.height??.5))add(`h-${s}-${k}`,v*(1-child));
  // 편안한 표정: 기본 얼굴은 눈썹 안쪽이 올라가 걱정하는 듯 보여서 살짝 내리고 입꼬리를 올린다
  for(const[n,v]of Object.entries(p.expr??EXPR))add(n,v);
  for(const n in p.local||{}){const v=p.local[n];add(`${n}-${v<0?'decr':'incr'}`,Math.abs(v))}
  return out;
}

export function extent(B,P){const[s,n]=B.parts.body;let a=1e9,b=-1e9;for(let i=s;i<s+n;i++){const y=P[B.idx[i]*3+1];if(y<a)a=y;if(y>b)b=y}return[a,b]}
export function volume(B,P){const[s,n]=B.parts.body,I=B.idx;let v=0;
  for(let i=s;i<s+n;i+=3){const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3;
    v+=P[a]*(P[b+1]*P[c+2]-P[b+2]*P[c+1])-P[a+1]*(P[b]*P[c+2]-P[b+2]*P[c])+P[a+2]*(P[b]*P[c+1]-P[b+1]*P[c])}
  return Math.abs(v/6)} // dm^3 = L

const fit=(B,p,cm)=>{const P=morph(B,p),[a,b]=extent(B,P),k=cm/10/(b-a);for(let i=0;i<P.length;i+=3){P[i]*=k;P[i+1]=(P[i+1]-a)*k;P[i+2]*=k}return P};

export function normals(B,P){const n=new Float32Array(P.length),I=B.idx;
  for(let i=0;i<I.length;i+=3){const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(const o of[a,b,c]){n[o]+=x;n[o+1]+=y;n[o+2]+=z}}
  for(let i=0;i<n.length;i+=3){const l=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=l;n[i+1]/=l;n[i+2]/=l}return n}

// 키·체중·체지방률에 실제로 맞는 몸을 찾는다: 근육 값은 제지방지수로 정하고, 부피(=체중/밀도)가 맞을 때까지 살집 값을 푼다.
export function solveBody(B,{sex,age,cm,kg,fatPct,muscleZ=0,local}){
  const ff=clamp(fatPct,3,60)/100,target=kg*(ff/0.9+(1-ff)/1.1);
  const height=clamp(.5+(cm-(sex==='M'?174:161))/50,.1,.9);
  // 지방이 많으면 근육이 많아도 살에 덮여 윤곽이 드러나지 않는다
  const[a0,a1]=sex==='M'?[20,33]:[29,42],show=muscleZ>0?1-smooth(a0,a1,fatPct)*.85:1;
  const p={sex,age,height,muscle:clamp(.5+muscleZ*.17*show,.04,1),local};
  let lo=-.3,hi=1.08,P;
  for(let i=0;i<11;i++){p.weight=(lo+hi)/2;P=fit(B,p,cm);volume(B,P)<target?lo=p.weight:hi=p.weight}
  // 목표값 범위를 벗어난 체형은 표면을 법선 방향으로 부풀리거나 줄여 남은 차이를 채운다
  if(Math.abs(volume(B,P)-target)>.25){
    const n=normals(B,P),b=B.region.bulk,O=P;let a=-.25,z=2.2;
    for(let i=0;i<14;i++){const d=(a+z)/2;P=O.slice();for(let j=0;j<B.N;j++){const q=d*b[j];P[j*3]+=n[j*3]*q;P[j*3+1]+=n[j*3+1]*q*.6;P[j*3+2]+=n[j*3+2]*q}volume(B,P)<target?a=d:z=d}
  }
  return{P,params:p,litres:volume(B,P),target};
}

// A자로 벌린 팔을 내려 자연스럽게 선 자세로
// at: 어깨 중심을 미리 정해 줄 때(내린 팔을 그대로 되돌릴 때 쓴다: 각도에 - 를 붙이고 내리기 전 어깨 중심을 준다)
export const shoulders=(B,P)=>({l:center(P,B.joints['l-shoulder']),r:center(P,B.joints['r-shoulder'])});
export function lowerArms(B,P,deg=24,at=shoulders(B,P)){
  const S=B.region.skin;
  for(const[s,r,g]of[['l',1,-1],['r',2,1]]){
    const c=at[s],a=g*deg*Math.PI/180;
    for(let i=0;i<B.N;i++){const w=S[i*6+r];if(w<.002)continue;const t=a*w,x=P[i*3]-c[0],y=P[i*3+1]-c[1],C=Math.cos(t),N=Math.sin(t);
      P[i*3]=c[0]+x*C-y*N;P[i*3+1]=c[1]+x*N+y*C}
  }
  return P;
}
export{clamp,smooth};
