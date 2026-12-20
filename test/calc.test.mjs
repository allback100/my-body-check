import test from'node:test';import assert from'node:assert/strict';import*as C from'../src/calc.js';
const near=(a,b,e,m)=>assert.ok(Math.abs(a-b)<=e,`${m||''} ${a} vs ${b}`);
test('정규분포 함수',()=>{near(C.cdf(1.645),.95,1e-3);near(C.inv(.975),1.96,1e-3);near(C.inv(.01),-2.326,1e-2)});
test('등수 방향과 범위',()=>{assert.equal(C.rankOf(50),50);assert.equal(C.rankOf(99.9),1);assert.equal(C.rankOf(.1),100);assert.equal(C.rankOf(90),10)});
test('성장도표: 공식 표의 백분위 값과 일치',()=>{ // 질병관리청 표 값
  near(C.growth({sex:'M',months:1,cm:54.7,kg:4.5}).height.pct,50,1);near(C.growth({sex:'M',months:1,cm:57.9,kg:4.5}).height.pct,95,1);
  near(C.growth({sex:'F',months:227,cm:169.5,kg:67.5}).height.pct,95,1);near(C.growth({sex:'F',months:227,cm:169.5,kg:67.5}).weight.pct,95,1);
  near(C.growth({sex:'F',months:227,cm:153.2,kg:44.7}).weight.pct,5,.6);near(C.growth({sex:'M',months:0,cm:45.5,kg:2.3}).height.pct,1,.3);
  assert.equal(C.growth({sex:'M',months:228,cm:170,kg:60}).height,null);assert.equal(C.growth({sex:'M',months:10,cm:73,kg:9}).bmi,null)});
test('성장: LMS 왕복',()=>{for(const k of['height','weight','bmi'])for(const s of['M','F'])for(const m of[24,60,120.5,227])for(const z of[-2,0,2]){const t=C.lmsAt(k,s,m);near(C.lmsZ(t,C.lmsX(t,z)),z,1e-6)}});
test('개월 수',()=>{assert.equal(C.monthsBetween('2020-01-15','2021-01-14'),11);assert.equal(C.monthsBetween('2020-01-15','2021-01-15'),12);assert.equal(C.monthsBetween('2024-12-31','2025-02-28'),1)});
test('체성분: 평균인은 50등 근처, 부위 합이 전체보다 작다',()=>{for(const sex of['M','F'])for(const age of[15,25,40,63,79]){const cm=sex==='M'?173:160,e=C.expected(sex,age,cm);const r=C.body({sex,age,cm,kg:e.kg,pbf:e.fat/e.kg*100,seg:{lean:Object.fromEntries(Object.entries(e.seg).map(([k,v])=>[k,v.lean])),fat:Object.fromEntries(Object.entries(e.seg).map(([k,v])=>[k,v.fat]))}});
  near(r.lean.pct,50,1);near(r.fatty.pct,50,1);for(const k in r.seg){near(r.seg[k].lean.ratio,1,1e-9);assert.equal(r.seg[k].lean.level,0)}
  const s=Object.values(e.seg).reduce((a,v)=>a+v.lean,0);assert.ok(s<e.ffm&&s>e.ffm*.8,'부위 합 '+s+'/'+e.ffm)}});
test('체성분: 많으면 많음, 적으면 적음, 좌우 방향',()=>{const i={sex:'M',age:35,cm:175,kg:75,pbf:20},e=C.expected('M',35,175).seg;const r=C.body({...i,seg:{lean:{la:e.la.lean*1.3,ra:e.ra.lean*.7,tr:e.tr.lean,ll:8,rl:8},fat:{la:e.la.fat*2,ra:e.ra.fat*.5}}});
  assert.ok(r.seg.la.lean.level>0&&r.seg.ra.lean.level<0&&r.seg.la.fat.level>0&&r.seg.ra.fat.level<0);assert.equal(r.balance[0].side,'왼');assert.equal(r.balance[0].state,'clear');assert.equal(r.balance[1].state,'even');
  const s=C.bodyShape(i,r);assert.ok(s.local['l-upperarm-muscle']>0&&s.local['r-upperarm-muscle']<0)});
test('1회 최대무게 추정',()=>{assert.equal(C.oneRM(100,1),100);near(C.oneRM(80,10),106.7,1);assert.ok(C.oneRM(60,10,3)>C.oneRM(60,10,1));for(let r=1;r<30;r++)assert.ok(C.oneRM(50,r+1)>=C.oneRM(50,r),'r'+r)});
test('벤치프레스 일반: 기준표와 일치',()=>{const f=(sex,age,x)=>C.liftRank({ex:'bench',sex,age,bw:70,kg:70*x,reps:1,sets:1,spare:0,group:'general'}).pct;near(f('M',25,1.32),80,.6);near(f('M',45,.72),20,.6);near(f('F',35,.53),40,.6);near(f('F',65,.72),95,.6)});
test('근력: 무게가 늘면 순위가 오르고, 선수군이 더 어렵다',()=>{for(const ex in C.LIFTS)for(const sex of['M','F'])for(const age of[17,28,50,72]){let p=-1;for(const kg of[10,20,40,60,90,140,220]){const r=C.liftRank({ex,sex,age,bw:65,kg,reps:8,sets:3,spare:1.5,group:'general'});assert.ok(r.pct>=p&&Number.isFinite(r.pct));p=r.pct}
  const kg=C.liftRank({ex,sex,age,bw:65,kg:50,reps:1,sets:1,spare:0,group:'general'}).avg,a=C.liftRank({ex,sex,age,bw:65,kg,reps:1,sets:1,spare:0,group:'athlete'});assert.ok(a.pct<50,`${ex} ${sex} ${age} ${a.pct}`)}});
test('심폐: 기준표 값, 단조 증가, 선수군이 더 어렵다',()=>{near(C.vo2Row('M',25,'run')[10],45.4,.01);const t=(type,km,min,group,x={})=>C.cardioRank({sex:'M',age:30,bw:70,type,km,min,effort:1,group,...x});
  near(t('run',5,20).vo2,49.8,1);near(t('run',10,40).vo2,51.9,1);assert.ok(t('run',5,20).rank<t('run',5,30).rank);assert.ok(t('run',5,22,'athlete').pct<t('run',5,22,'general').pct);assert.ok(t('treadmill',5,30,'general',{incline:5}).vo2>t('treadmill',5,30,'general').vo2);
  assert.ok(t('bikeout',30,60).watts>90&&t('bikeout',30,60).watts<200);near(C.bestTime(C.vo2max({type:'run',km:5,min:25,effort:1}).vo2,5),25,.1);let q=0;for(let k=3;k<9;k+=.25){const v=t('treadmill',k,30).vo2;assert.ok(v>q-3,k+' '+v);q=v}});
test('종합',()=>{const o=C.overall([{cat:'upper',z:1},{cat:'upper',z:0},{cat:'cardio',z:-.5}]);near(o.z,0,1e-9);assert.equal(o.cats.length,2);assert.equal(C.overall([]),null)});
test('극단 입력에서도 숫자',()=>{for(const sex of['M','F'])for(const age of[10,20,89,100]){for(const[cm,kg,pbf]of[[100,20,3],[220,250,60],[150,30,3]]){const r=C.body({sex,age,cm,kg,pbf});assert.ok(Number.isFinite(r.lean.pct)&&r.lean.rank>=1&&r.lean.rank<=100)}
  for(const g of['general','athlete']){assert.ok(C.pushupRank({sex,age,reps:0,group:g}).rank>=90);const r=C.cardioRank({sex,age,bw:60,type:'walk',km:1,min:30,effort:.68,group:g});assert.ok(r.rank>=1&&r.rank<=100)}}});
