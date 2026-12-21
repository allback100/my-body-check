// MakeHuman(CC0) base.obj + .target 파일 → src/data/body.b64.js (gzip+base64)
// 사용: node tools/bake-body.mjs <makehuman data 폴더>
import fs from 'fs';import path from 'path';import zlib from 'zlib';
const root=process.argv[2];
const obj=fs.readFileSync(path.join(root,'3dobjs/base.obj'),'utf8').split('\n');
const V=[],F={};let g='';
for(const l of obj){if(l.startsWith('v '))V.push(l.slice(2).trim().split(/\s+/).map(Number));else if(l.startsWith('g '))g=l.slice(2).trim();else if(l.startsWith('f '))(F[g]??=[]).push(l.slice(2).trim().split(/\s+/).map(x=>parseInt(x)-1))}
const groups={body:'body',tights:'helper-tights',eyeL:'helper-l-eye',eyeR:'helper-r-eye',hair:'helper-hair'};
const map=new Map(),keep=[];const add=i=>{if(!map.has(i)){map.set(i,keep.length);keep.push(i)}return map.get(i)};
const parts={};let idx=[];
for(const[k,n]of Object.entries(groups)){for(const f of F[n].slice().flat().sort((a,b)=>a-b))add(f);const s=idx.length;for(const f of F[n]){const a=f.map(i=>map.get(i));idx.push(a[0],a[1],a[2]);if(a.length===4)idx.push(a[0],a[2],a[3])}parts[k]=[s,idx.length-s]}
const joint=n=>{const s=new Set(F['joint-'+n].flat());const c=[0,0,0];for(const i of s)V[i].forEach((v,k)=>c[k]+=v/s.size);return c};
const J={};for(const k of Object.keys(F))if(k.startsWith('joint-')){const n=k.slice(6);J[n]=[...new Set(F[k].flat())]}
// 관절 큐브 정점도 포함(목표 적용 후 관절 위치 계산용)
const wantJ=['l-shoulder','r-shoulder','l-elbow','r-elbow','l-hand','r-hand','l-upper-leg','r-upper-leg','l-knee','r-knee','l-ankle','r-ankle','neck','pelvis','l-clavicle','r-clavicle','head','head-2','jaw','mouth','l-eye','r-eye'];
const joints={};for(const n of wantJ){if(!J[n]){console.log('no joint',n);continue}joints[n]=J[n].map(add)}
const N=keep.length;
const Q=1000; // 0.1mm (원본 단위 dm)
const chunks=[];let off=0;const put=ta=>{const b=Buffer.from(ta.buffer,ta.byteOffset,ta.byteLength);const pad=(4-b.length%4)%4;const o=off;chunks.push(b,Buffer.alloc(pad));off+=b.length+pad;return[o,ta.length]};
const delta=a=>{const r=a.slice();for(let i=r.length-1;i>0;i--)r[i]=r[i]-r[i-1];return r};
const planar=(arr,n)=>{const r=new Int16Array(n*3);for(let i=0;i<n;i++)for(let k=0;k<3;k++)r[k*n+i]=Math.round(arr[i][k]*Q);return r};
const head={Q,N,parts,joints,targets:{}};
head.pos=put((()=>{const r=new Int32Array(N*3);for(let i=0;i<N;i++)for(let k=0;k<3;k++)r[k*N+i]=Math.round(V[keep[i]][k]*Q);return r})());
head.idx=put(new Uint16Array(idx));
const T=path.join(root,'targets');
const want=[];
for(const s of['male','female']){for(const a of['young','old','child']){want.push([`race-${s}-${a}`,`macrodetails/asian-${s}-${a}.target`]);
 for(const m of['min','average','max'])for(const w of['min','average','max'])if(!(m==='average'&&w==='average'))want.push([`u-${s}-${a}-${m}-${w}`,`macrodetails/universal-${s}-${a}-${m}muscle-${w}weight.target`]);}
 for(const h of['min','max'])want.push([`h-${s}-${h}`,`macrodetails/height/${s}-young-averagemuscle-averageweight-${h}height.target`])}
for(const s of['l','r']){for(const p of['upperarm','lowerarm','upperleg','lowerleg'])for(const t of['fat','muscle'])for(const d of['decr','incr'])want.push([`${s}-${p}-${t}-${d}`,`armslegs/${s}-${p}-${t}-${d}.target`]);
 for(const d of['decr','incr'])want.push([`${s}-shoulder-muscle-${d}`,`armslegs/${s}-upperarm-shoulder-muscle-${d}.target`])}
for(const d of['decr','incr'])want.push([`dorsi-${d}`,`torso/torso-muscle-dorsi-${d}.target`],[`pectoral-${d}`,`torso/torso-muscle-pectoral-${d}.target`],[`tone-${d}`,`stomach/stomach-tone-${d}.target`],[`waist-${d}`,`measure/measure-waist-circ-${d}.target`],[`hips-${d}`,`measure/measure-hips-circ-${d}.target`]);
// 표정: 편안한 얼굴(살짝 웃는 입꼬리, 내려온 눈썹)
for(const[n,f]of[['x-smile','mouth-corner-puller'],['x-brow-l','eyebrows-left-down'],['x-brow-r','eyebrows-right-down'],['x-browin-l','eyebrows-left-inner-up'],['x-browin-r','eyebrows-right-inner-up']])want.push([n,`expression/units/asian/${f}.target`]);
for(const[n,p]of want){const rows=[];for(const l of fs.readFileSync(path.join(T,p),'utf8').split('\n')){if(!l||l[0]==='#')continue;const c=l.trim().split(/\s+/).map(Number);const m=map.get(c[0]);if(m===undefined)continue;const q=c.slice(1).map(v=>Math.round(v*Q));if(q.some(Boolean))rows.push([m,c.slice(1)])}
 rows.sort((a,b)=>a[0]-b[0]);const ix=new Uint16Array(rows.map(r=>r[0]));head.targets[n]=[put(delta(ix)),put(planar(rows.map(r=>r[1]),rows.length))]}
const hj=Buffer.from(JSON.stringify(head));const hp=Buffer.concat([hj,Buffer.alloc((4-hj.length%4)%4,32)]);const len=Buffer.alloc(4);len.writeUInt32LE(hp.length);
const raw=Buffer.concat([len,hp,...chunks]);const gz=zlib.gzipSync(raw,{level:9});
fs.writeFileSync('src/data/body.b64.js','// MakeHuman base mesh/targets (CC0 1.0) — tools/bake-body.mjs 로 생성\nexport default "'+gz.toString('base64')+'";\n');
console.log('verts',N,'tri',idx.length/3,'targets',want.length,'raw',(raw.length/1e6).toFixed(2),'gz',(gz.length/1e6).toFixed(2),'b64',(gz.length*4/3/1e6).toFixed(2));
