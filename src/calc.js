// 모든 순위·비교 계산. 화면과 무관한 순수 함수만 둔다.
import GROWTH from'./data/growth.js';
import{VO2_P,VO2_RUN,VO2_BIKE,OPL,BENCH_P,BENCH,LEG,LEG_AGE,ENDURANCE,PUSHUP}from'./data/fitness-norms.js';
import{PCT,AGE_MID,FFMI,FMI,SHARE,SPREAD}from'./data/body-norms.js';

export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function cdf(z){const t=1/(1+.2316419*Math.abs(z)),d=.3989422804*Math.exp(-z*z/2);const p=d*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));return z>0?1-p:p}
export function inv(p){ // Acklam
  p=clamp(p,1e-6,1-1e-6);const a=[-39.69683028665376,220.9460984245205,-275.9285104469687,138.357751867269,-30.66479806614716,2.506628277459239],b=[-54.47609879822406,161.5858368580409,-155.6989798598866,66.80131188771972,-13.28068155288572],c=[-.007784894002430293,-.3223964580411365,-2.400758277161838,-2.549732539343734,4.374664141464968,2.938163982698783],d=[.007784695709041462,.3224671290700398,2.445134137142996,3.754408661907416];
  if(p<.02425){const q=Math.sqrt(-2*Math.log(p));return(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1)}
  if(p>1-.02425)return-inv(1-p);
  const q=p-.5,r=q*q;return(((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q/(((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1)}
export const pctOf=z=>clamp(cdf(z)*100,.1,99.9);
// 100명 중 몇 등: 값이 큰 쪽이 1등
export const rankOf=pct=>clamp(Math.ceil(100-pct),1,100);

// 백분위 표(ps 오름차순, vs 오름차순)에서 값 → z. 사이와 바깥은 z 축에서 직선으로 잇는다
export function zFromTable(ps,vs,x){
  const z=ps.map(p=>inv(p/100));let i=0;while(i<vs.length-2&&x>vs[i+1])i++;
  let j=i+1;while(j<vs.length-1&&vs[j]===vs[i])j++;
  const g=(vs[j]-vs[i])||1e-6;return clamp(z[i]+(x-vs[i])/g*(z[j]-z[i]),-3.1,3.1)}
export function ageMix(mids,age){if(age<=mids[0])return[0,0,0];for(let i=0;i<mids.length-1;i++)if(age<=mids[i+1])return[i,i+1,(age-mids[i])/(mids[i+1]-mids[i])];const n=mids.length-1;return[n,n,0]}
const rowAt=(rows,mids,age)=>{const[a,b,t]=ageMix(mids,age);return rows[a].map((v,k)=>v+(rows[b][k]-v)*t)};

/* ---------- 성장 (0~227개월) ---------- */
export function lmsAt(kind,sex,m){const t=GROWTH[kind]?.[sex];if(!t)return null;const i=m-t.start;if(i<0||i>t.lms.length-1)return null;const a=Math.floor(i),b=Math.min(a+1,t.lms.length-1),f=i-a;return t.lms[a].map((v,k)=>v+(t.lms[b][k]-v)*f)}
export const lmsZ=([L,M,S],x)=>Math.abs(L)<1e-6?Math.log(x/M)/S:((x/M)**L-1)/(L*S);
export const lmsX=([L,M,S],z)=>Math.abs(L)<1e-6?M*Math.exp(S*z):M*Math.max(1e-6,1+L*S*z)**(1/L);
export function growth({sex,months,cm,kg}){
  const r={},one=(k,x)=>{const t=x>0&&lmsAt(k,sex,months);if(!t)return null;const z=lmsZ(t,x),pct=pctOf(z);return{value:x,z,pct,rank:rankOf(pct),median:t[1]}};
  r.height=one('height',cm);r.weight=one('weight',kg);const bmi=cm>0&&kg>0?kg/(cm/100)**2:0;r.bmi=bmi?one('bmi',bmi):null;
  const n=r.notes=[];
  if(r.height&&r.height.pct<3)n.push({t:'저신장 기준(100명 중 작은 쪽 3명 안)에 들어요. 소아청소년과에서 확인해 보세요.',k:'warn'});
  if(r.weight&&r.weight.pct<5)n.push({t:'저체중 기준(100명 중 가벼운 쪽 5명 안)에 들어요.',k:'warn'});
  if(r.bmi&&r.bmi.pct>=95)n.push({t:'체질량지수가 비만 기준(상위 5%)에 들어요.',k:'warn'});
  else if(r.bmi&&r.bmi.pct>=85)n.push({t:'체질량지수가 과체중 기준(상위 5~15%)에 들어요.',k:'info'});
  return r}
export function monthsBetween(a,b){const p=s=>s.split('-').map(Number),[y,m,d]=p(a),[Y,M,D]=p(b);return(Y-y)*12+(M-m)-(D<d?1:0)}

/* ---------- 체성분 ---------- */
export const SEGS=[['la','왼팔','arm'],['ra','오른팔','arm'],['tr','몸통','trunk'],['ll','왼다리','leg'],['rl','오른다리','leg']];
export function expected(sex,age,cm){const h=(cm/100)**2,ffm=rowAt(FFMI[sex],AGE_MID,age)[3]*h,fat=rowAt(FMI[sex],AGE_MID,age)[3]*h,s=SHARE[sex];
  const lean={...s.lean};lean.arm*=(ffm/s.ref)**.25; // 근육량이 적은 집단일수록 팔이 차지하는 몫이 작다
  const seg={};for(const[k,,t]of SEGS)seg[k]={lean:lean[t]*ffm,fat:s.fat[t]*fat};return{ffm,fat,kg:ffm+fat,seg}}
export function level(pct){return pct<10?-2:pct<25?-1:pct<=75?0:pct<=90?1:2}
export const LEVEL_TEXT={'-2':'많이 적음','-1':'적음',0:'보통',1:'많음',2:'많이 많음'};
export function body({sex,age,cm,kg,pbf,smm,seg}){
  const h=(cm/100)**2,fat=kg*pbf/100,ffm=kg-fat,e=expected(sex,age,cm);
  const zl=zFromTable(PCT,rowAt(FFMI[sex],AGE_MID,age),ffm/h),zf=zFromTable(PCT,rowAt(FMI[sex],AGE_MID,age),fat/h);
  const w=(v,x,z)=>{const pct=pctOf(z);return{kg:v,avg:x,ratio:v/x,z,pct,rank:rankOf(pct),level:level(pct)}};
  const r={bmi:kg/h,fat,ffm,expect:e,lean:w(ffm,e.ffm,zl),fatty:w(fat,e.fat,zf),seg:{}};
  if(smm>0)r.smmPct=smm/kg*100;
  for(const[k,name,t]of SEGS){const o={name};for(const m of['lean','fat']){const v=seg?.[m]?.[k];if(v>0){const x=e.seg[k][m];o[m]=w(v,x,clamp(Math.log(v/x)/SPREAD[sex][m][t],-3.1,3.1))}}r.seg[k]=o}
  r.balance=[];for(const[a,b,n]of[['la','ra','팔'],['ll','rl','다리']]){const l=seg?.lean?.[a],q=seg?.lean?.[b];if(l>0&&q>0){const d=(l-q)/((l+q)/2)*100;r.balance.push({part:n,left:l,right:q,diff:d,state:Math.abs(d)<3?'even':Math.abs(d)<8?'slight':'clear',side:d>0?'왼':'오른'})}}
  r.hasLean=SEGS.some(([k])=>r.seg[k].lean);r.hasFat=SEGS.some(([k])=>r.seg[k].fat);
  return r}
// 3D 모델에 넘길 값. boost: 좌우·부위 차이를 키워 보기
export function bodyShape(i,r,boost=1){
  const L={},lim=v=>clamp(v,-1.5,1.5),put=(s,p,k,v)=>{if(v)L[`${s}-${p}-${k}`]=lim(v)};
  for(const[s,a,g]of[['l','la','ll'],['r','ra','rl']]){
    const al=r.seg[a].lean,af=r.seg[a].fat,ll=r.seg[g].lean,lf=r.seg[g].fat,d=(o,z,k)=>o?(o.z-z)*k*boost:0;
    const am=d(al,r.lean.z,.38),lm=d(ll,r.lean.z,.38),aF=d(af,r.fatty.z,.3),lF=d(lf,r.fatty.z,.3);
    put(s,'upperarm','muscle',am);put(s,'lowerarm','muscle',am*.7);put(s,'shoulder','muscle',am*.6);put(s,'upperleg','muscle',lm);put(s,'lowerleg','muscle',lm*.8);
    put(s,'upperarm','fat',aF);put(s,'lowerarm','fat',aF*.6);put(s,'upperleg','fat',lF);put(s,'lowerleg','fat',lF*.6)}
  const t=r.seg.tr;if(t.lean){const v=lim((t.lean.z-r.lean.z)*.35*boost);if(v){L.dorsi=v;L.pectoral=v}}if(t.fat){const v=lim((t.fat.z-r.fatty.z)*.35*boost);if(v)L.waist=v}
  return{sex:i.sex,age:i.age,cm:i.cm,kg:i.kg,fatPct:i.pbf,muscleZ:r.lean.z,local:L}}

/* ---------- 근력 ---------- */
// g: 'up' 은 벤치프레스, 'low' 는 레그프레스(일반)·스쿼트(선수)를 기준으로 환산
export const LIFTS={
  bench:{name:'벤치프레스',g:'up',f:{M:1,F:1},opl:'bench',real:1},
  chest:{name:'체스트프레스 머신',g:'up',f:{M:1.05,F:1.05}},
  shoulder:{name:'숄더프레스',g:'up',f:{M:.62,F:.64},hint:'덤벨은 양손을 더한 무게'},
  lat:{name:'랫풀다운',g:'up',f:{M:.9,F:1}},
  row:{name:'시티드로우',g:'up',f:{M:.95,F:1.05}},
  curl:{name:'이두컬',g:'up',f:{M:.42,F:.44},hint:'덤벨은 양손을 더한 무게'},
  push:{name:'케이블 푸시다운',g:'up',f:{M:.5,F:.52}},
  legpress:{name:'레그프레스 (핀 머신)',g:'low',f:{M:1.2,F:1.2}},
  legpress45:{name:'레그프레스 (45도 원판)',g:'low',f:{M:1.55,F:1.5},hint:'발판 무게는 빼고 원판 무게만'},
  squat:{name:'스쿼트',g:'low',f:{M:.645,F:.62},opl:'squat',hint:'봉 무게 20kg 포함'},
  deadlift:{name:'데드리프트',g:'low',f:{M:.75,F:.73},opl:'deadlift',hint:'봉 무게 20kg 포함'},
  legext:{name:'레그익스텐션',g:'low',f:{M:.5,F:.48}},
  legcurl:{name:'레그컬',g:'low',f:{M:.33,F:.32}},
};
export const SPARE=[['0','더는 못 해요',0],['1','1~2번 더',1.5],['3','3~4번 더',3.5],['5','5번 이상 더',6]];
export function oneRM(kg,reps,sets=1,spare=0){const r=Math.min(30,reps+spare+Math.min(2,(sets-1)*.5));if(r<=1)return kg;
  const ep=kg*(1+r/30),br=kg*36/(37-Math.min(r,25));return r<=10?(ep+br)/2:kg*(4/3+(r-10)*.0275)}
const BANDS=[17,34,44,54,64,999];
export function liftRank({ex,sex,age,bw,kg,reps,sets,spare,group}){
  const L=LIFTS[ex],rm=oneRM(kg,reps,sets,spare);let z,avg,real=false;
  if(group==='athlete'){
    const base=L.opl||(L.g==='up'?'bench':'squat'),f=L.opl?1:L.g==='up'?L.f[sex]:L.f[sex]/LIFTS.squat.f[sex];
    const k=sex+BANDS.findIndex(b=>age<=b)+base,p=bw**OPL.exp[sex+base];z=zFromTable(OPL.P,OPL.q[k],rm/f/p);avg=OPL.q[k][6]*p*f;real=!!L.opl}
  else if(L.g==='up'){const t=rowAt(BENCH[sex],LEG_AGE,age),x=rm/L.f[sex]/bw;z=zFromTable(BENCH_P,t.map(Math.log),Math.log(x));avg=(t[2]+t[3])/2*bw*L.f[sex];real=!!L.real}
  else{const[a,b,t]=ageMix(LEG_AGE,age),m=LEG[sex].mid[a]+(LEG[sex].mid[b]-LEG[sex].mid[a])*t;z=clamp(Math.log(rm/L.f[sex]/bw/m)/LEG[sex].s,-3.1,3.1);avg=m*bw*L.f[sex]}
  const pct=pctOf(z);return{rm,avg,z,pct,rank:rankOf(pct),real,cat:L.g==='up'?'upper':'lower'}}
export function pushupRank({sex,age,reps,group}){const t=rowAt(PUSHUP[sex],[25,35,45,55,65],age);let z=zFromTable([20,40,60,80],t,reps);
  if(group==='athlete')z-=1.1;const pct=pctOf(clamp(z,-3.1,3.1));return{z,pct,rank:rankOf(pct),avg:(t[1]+t[2])/2,real:group!=='athlete',cat:'upper'}}

/* ---------- 심폐 ---------- */
export const CARDIO={treadmill:'러닝머신',run:'야외 달리기',walk:'걷기',bikein:'실내 자전거',bikeout:'야외 자전거'};
export const EFFORT=[['1','전력으로',1],['2','힘들게',.9],['3','보통으로',.8],['4','편하게',.68]];
const share=t=>.8+.1894393*Math.exp(-.012778*t)+.2989558*Math.exp(-.1932605*t); // 그 시간 동안 유지할 수 있는 최대산소섭취량 비율(Daniels)
export function bikeWatts(kmh,bw){const v=kmh/3.6,m=bw+10;return(.5*1.2*.4*v**3+.006*m*9.81*v)/.97}
export function vo2max({type,km,min,incline=0,watts,bw,effort=1}){
  let c,kmh=km/min*60;
  if(type==='bikein'||type==='bikeout'){const w=watts>0?watts:bikeWatts(kmh,bw);c=10.8*w/bw+7;return{vo2:c/(share(Math.max(min,3.5))*effort),kmh,watts:w}}
  const v=km*1000/min,g=type==='treadmill'||type==='walk'?incline/100:0,walk=v=>.1*v+1.8*v*g+3.5,jog=v=>-4.6+.182258*v+.000104*v*v+.9*v*g,top=walk(100);
  // 걷기 식은 시속 6km 까지, 달리기 식은 8km 부터 맞다. 사이를 곧게 이어서 더 빨리 가면 점수가 내려가는 일이 없게 한다
  c=kmh<=6?walk(v):kmh>=8?Math.max(top,jog(v)):top+(Math.max(top,jog(400/3))-top)*(kmh-6)/2;
  return{vo2:c/(share(Math.max(min,3.5))*effort),kmh}}
const DEC=[25,35,45,55,65,75,85];
export function vo2Row(sex,age,mode){const T=mode==='bike'?VO2_BIKE:VO2_RUN,s=sex==='M'?'m':'f';return rowAt(DEC.map(d=>T[s+(d-5)]),DEC,age)}
export function cardioRank({sex,age,group,...a}){
  const r=vo2max(a),mode=a.type.startsWith('bike')?'bike':'run';let z,avg;
  if(group==='athlete'){const[m,s]=ENDURANCE[sex][mode],k=1-Math.max(0,age-35)*.006;avg=m*k;z=clamp((r.vo2-avg)/(s*k),-3.1,3.1)}
  else{const row=vo2Row(sex,age,mode).slice().reverse();avg=row[10];z=zFromTable(VO2_P.slice().reverse(),row,r.vo2)}
  const pct=pctOf(z);return{...r,avg,z,pct,rank:rankOf(pct),real:a.effort===1&&!(mode==='bike'&&!a.watts),cat:'cardio'}}

export const CATS=[['upper','상체 근력'],['lower','하체 근력'],['cardio','심폐 지구력']];
export function overall(list){const by={};for(const r of list)(by[r.cat]??=[]).push(r.z);
  const cats=CATS.filter(([k])=>by[k]).map(([k,name])=>{const z=by[k].reduce((a,b)=>a+b)/by[k].length,pct=pctOf(z);return{k,name,z,pct,rank:rankOf(pct),n:by[k].length}});
  if(!cats.length)return null;const z=cats.reduce((a,c)=>a+c.z,0)/cats.length,pct=pctOf(z);return{cats,z,pct,rank:rankOf(pct)}}
export const bestTime=(vo2,km)=>{let a=2,b=600;for(let i=0;i<40;i++){const t=(a+b)/2,v=km*1000/t;(-4.6+.182258*v+.000104*v*v)/share(t)>vo2?a=t:b=t}return(a+b)/2};

// 목표 몸: 부위별 값은 지금의 좌우·부위 비율을 그대로 두고 전체 양만 바꾼다
export function goalBody(m, g) {
  const f0 = m.kg * m.pbf / 100, l0 = m.kg - f0, f1 = g.kg * g.pbf / 100, l1 = g.kg - f1, k = { lean: l1 / l0, fat: f1 / Math.max(.1, f0) }, seg = { lean: {}, fat: {} };
  for (const t of ['lean', 'fat']) for (const p in m.seg[t]) seg[t][p] = m.seg[t][p] * k[t];
  return { ...m, kg: g.kg, pbf: g.pbf, smm: m.smm == null ? null : m.smm * k.lean, seg };
}
// 목표까지 온 정도(%): 체중과 체지방률이 움직인 비율의 평균. 한쪽이 목표를 넘겨도 다른 쪽의 모자람을 채우지 않는다.
// 그대로 두기로 한 값은 1 넘게 벗어나면 벗어난 만큼 깎는다(하루 체중은 1kg쯤 오르내린다)
export function progress(g, m) {
  const one = (a, b, c) => Math.abs(b - a) < .05 ? null : Math.abs(c - b) < .05 ? 1 : Math.min(1, (c - a) / (b - a)), P = [[g.from.kg, g.kg, m.kg], [g.from.pbf, g.pbf, m.pbf]], v = P.map(p => one(...p)).filter(x => x != null);
  const keep = P.reduce((k, [a, b, c]) => Math.abs(b - a) < .05 ? k * clamp(1.1 - Math.abs(c - b) / 10, 0, 1) : k, 1), avg = v.length ? clamp(v.reduce((a, b) => a + b) / v.length, 0, 1) : 1;
  return keep === 1 && v.every(x => x === 1) ? 100 : Math.min(99, Math.round(avg * keep * 100)); // 100 은 둘 다 닿았을 때만
}

/* 다 자라면 키가 얼마나 될까: 지금 등수를 그대로 지킬 때의 키, 부모 키로 본 키 */
export function adult(G, it, h) {
  const own = h && it.m >= 24 ? lmsX(lmsAt('height', G.sex, 227), h.z) : null, mid = G.pa && G.ma ? (G.pa + G.ma + (G.sex === 'M' ? 13 : -13)) / 2 : null;
  return { own, mid };
}

/* 기록을 이어서 보기 */
const VALUE = { height: x => x.cm, weight: x => x.kg, bmi: x => x.cm > 0 && x.kg > 0 ? x.kg / (x.cm / 100) ** 2 : null };
// 한 항목의 기록만 모아 또래 중간값(med)과 등수를 붙인다. i 는 G.items 에서의 순서
export function track(G, kind) {
  return G.items.map((x, i) => { const v = VALUE[kind](x), t = v > 0 && lmsAt(kind, G.sex, x.m); if (!t) return null; const z = lmsZ(t, v), pct = pctOf(z); return { i, m: x.m, v, z, pct, rank: rankOf(pct), med: t[1] } }).filter(Boolean);
}
// 기록 사이에서는 등수(z)가 고르게 바뀐 것으로, 첫 기록 앞과 마지막 기록 뒤에서는 그 기록의 등수가 이어지는 것으로 본다
export function zAt(T, m) {
  const k = T.findIndex(p => p.m >= m); if (k < 0) return T.at(-1).z; if (!k) return T[0].z;
  const a = T[k - 1], b = T[k]; return a.z + (b.z - a.z) * (m - a.m) / (b.m - a.m);
}
export function sizeAt(G, kind, m, T = track(G, kind)) { const t = T.length ? lmsAt(kind, G.sex, m) : null; return t ? lmsX(t, zAt(T, m)) : null }
// 기록 사이에 얼마나 늘었는지(v)와 같은 기간 또래 중간이 느는 양(avg). least 개월보다 가까운 기록은 앞 기록과 묶는다(잰 오차가 자란 양보다 클 수 있다)
export function gains(G, kind, least = 3) {
  const T = track(G, kind), out = []; let b = T.at(-1);
  for (const a of T.slice(0, -1).reverse()) { const gap = b.m - a.m; if (gap < least) continue; out.unshift({ from: a, to: b, gap, v: b.v - a.v, avg: b.med - a.med, year: (b.v - a.v) / gap * 12 }); b = a }
  return out;
}
// 다른 아이가 같은 나이였을 때의 값. 기록해 둔 나이 범위(앞뒤 두 달)를 벗어나면 모르는 것으로 둔다
export function sameAge(K, kind, m) { const T = track(K, kind); return T.length && m >= T[0].m - 2 && m <= T.at(-1).m + 2 ? sizeAt(K, kind, m, T) : null }
/* 눈여겨볼 점(질병관리청 국가건강정보포털 '성장 장애'): 한 해에 4cm 보다 적게 자람, 성장 곡선에서 계속 내려감.
   한 해 자란 양은 6개월 넘게 떨어진 기록 가운데 1년에 가장 가까운 것과 견주고, 만 3세부터 사춘기 전(여 10세, 남 11세)까지만 본다 */
export function watch(G, m) {
  const T = track(G, 'height').filter(p => p.m <= m), b = T.at(-1), out = []; if (!b || b.m !== m) return out;
  const a = T.filter(p => b.m - p.m >= 6 && p.m >= 36).sort((p, q) => Math.abs(b.m - p.m - 12) - Math.abs(b.m - q.m - 12))[0];
  if (a && b.m <= (G.sex === 'M' ? 132 : 120)) { const gap = b.m - a.m, year = (b.v - a.v) / gap * 12; if (year < 4) out.push({ k: 'slow', year, gap }) }
  const L = T.filter(p => p.m >= 24).slice(-3);
  if (L.length === 3 && L[2].m - L[0].m >= 12 && L[0].z > L[1].z && L[1].z > L[2].z && L[0].z - L[2].z >= .67) out.push({ k: 'drop', ranks: L.map(p => p.rank) });
  return out;
}

/* 날짜 */
const iso = t => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
// 태어난 지 n개월이 되는 첫날. 31일에 태어났는데 그 달에 31일이 없으면 다음 달 1일
export function dayAt(birth, n) { const [y, m, d] = birth.split('-').map(Number), t = new Date(y, m - 1 + n, d); return iso(t.getDate() === d ? t : new Date(y, m + n, 1)) }
// 오늘 다음에 오는 생일: 몇 살이 되고 언제인지
export function birthday(birth, now) { const age = Math.floor(monthsBetween(birth, now) / 12) + 1; return { age, d: dayAt(birth, age * 12) } }
// 생년월일을 바꾸면 잰 날이 있는 기록은 나이를 다시 계산한다. 맞지 않는 기록이 있으면 아무것도 바꾸지 않고 그 날짜를 돌려준다
export function rebirth(items, birth) {
  const age = x => birth && x.d ? monthsBetween(birth, x.d) : x.m, bad = items.find(x => age(x) < 0 || age(x) > 227); if (bad) return bad.d;
  for (const x of items) x.m = age(x); items.sort((a, b) => a.m - b.m || (a.d || '').localeCompare(b.d || '')); return '';
}
