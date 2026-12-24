// 키 재기 화면에 설 사람들: 나이 8단계 × 남녀 + 엄마·아빠
const{person}=require('./people.cjs');const O={};
for(const s of['M','F'])for(const a of[1,3,5,7,9,12,15,18])O[`k${s}${a}`]={w:.62,h:1.12,zoom:1.12*1,cen:[0,.535,0],yaw:-.16,pitch:-.05,shadow:0,pre:person('who',{age:a,sex:s,pants:s==='F'?'0x4aa88a':'0x3f7f79'}),map:'vec4 r=who(p);return r;'};
O.mom={...O.kF18,pre:person('who',{age:40,sex:'F',shirt:'0xb9a3ea',pants:'0x6b6f9c',hair:'0x4d352b'})};O.dad={...O.kM18,pre:person('who',{age:40,sex:'M',shirt:'0x7fbbe6',pants:'0x55657a',hair:'0x3d2b24'})};
// 장면: 기린 자 앞의 아이, 손 흔드는 가족, 결과지를 든 사람
const at=(fn,x,z,s)=>`${fn}((p-vec3(${x},-1.,${z}))/${s})`,put=(fn,x,z,s)=>`{vec4 r=${at(fn,x,z,s)};r.x*=${s};d=U(d,r);}`;
O.ruler={zoom:2.42,yaw:-.24,pitch:-.12,cen:[0,-.05,0],pre:person('a1',{age:5,sex:'F',shirt:'0xff8b6b',pants:'0x4aa88a',wave:1}),map:`vec4 d=C(cyl(p-vec3(0,-1.03,0),.95,.04,.03),0xbfe6d5);
  vec3 g=p-vec3(-.48,0,-.10);vec4 r=C(box(g-vec3(0,-.20,0),vec3(.19,.82,.10),.08),0xffd06a);vec3 h=g-vec3(.07,.74,.03);float hd=smin(ell(h,vec3(.21,.18,.17)),ell(h-vec3(.17,-.05,.02),vec3(.15,.11,.13)),.07);r=S(r,C(hd,0xffd06a),.09);r=U(r,C(ell(h-vec3(.25,-.06,.02),vec3(.095,.085,.115)),0xfff0cf));
  vec3 e=h;e.z=abs(e.z-.0);r=U(r,C(cap(h,vec3(-.06,.12,.07),vec3(-.08,.29,.08),.026),0xffd06a));r=U(r,C(sph(h-vec3(-.08,.31,.08),.05),0xb97a4a));r=U(r,C(cap(h,vec3(-.08,.12,-.07),vec3(-.12,.28,-.08),.026),0xffd06a));r=U(r,C(sph(h-vec3(-.12,.30,-.08),.05),0xb97a4a));r=U(r,C(ell(h-vec3(-.17,.10,.06),vec3(.09,.045,.04)),0xffd06a));
  r=U(r,C(ell(h-vec3(.09,.045,.158),vec3(.026,.036,.02)),0x3b2a24));r=S(r,C(ell(h-vec3(.04,-.05,.162),vec3(.04,.028,.02)),0xff9d7a),.02);r=U(r,C(smile(h-vec3(.21,-.07,.135),.035,1.,.010),0x8a5a3c));
  for(int i=0;i<4;i++){float k=float(i);r=S(r,C(ell(g-vec3(i%2==0?-.08:.09,-.02-k*.24,.095),vec3(.065,.075,.022)),0xc98a4e),.01);}for(int i=0;i<8;i++){float y=-.90+float(i)*.17;r=U(r,C(box(g-vec3(.155,y,.09),vec3(i%2==0?.075:.045,.012,.022),.010),0x8a5a3c));}d=U(d,r);
  ${put('a1','.30','.18','1.42')}return d;`};
O.family={w:1.36,h:1,zoom:2.22,yaw:-.06,pitch:-.10,cen:[0,-.12,0],pre:person('a1',{age:40,sex:'M',shirt:'0x7fbbe6',pants:'0x55657a',hair:'0x4a352c',wave:-1})+person('a2',{age:40,sex:'F',shirt:'0xb9a3ea',pants:'0x6b6f9c',hair:'0x5a3c30'})+person('a3',{age:7,sex:'M',shirt:'0xff8b6b',pants:'0x3f7f79',wave:1})+person('a4',{age:3,sex:'F',shirt:'0xffcf5a',pants:'0x4aa88a'}),
 map:`vec4 d=vec4(9.);if(p.x<.05)${put('a1','-.74','-.08','1.80')}if(p.x>-.75&&p.x<.75)${put('a2','.02','-.12','1.68')}if(p.x>.05)${put('a3','.66','.06','1.24')}if(p.x>-.75&&p.x<.75)${put('a4','-.30','.42','.92')}d=U(d,C(cyl((p-vec3(0,-1.04,0))/vec3(1.35,1.,1.),.96,.04,.03),0xbfe6d5));return d;`};
O.hello={zoom:2.36,yaw:-.20,pitch:-.08,cen:[0,-.07,0],pre:person('a1',{age:18,sex:'M',shirt:'0x5dbf9b',pants:'0x3d5a66',hair:'0x5a3f33',wave:1}),map:`vec4 d=C(cyl(p-vec3(0,-1.03,0),.80,.04,.03),0xbfe6d5);${put('a1','.02','.0','1.80')}vec3 b=p-vec3(-.42,-.12,.30);b.xy=rot(.12)*b.xy;d=U(d,C(box(b,vec3(.27,.35,.04),.04),0xffb866));d=U(d,C(box(b-vec3(0,-.02,.035),vec3(.225,.29,.02),.018),0xfffaf0));d=U(d,C(box(b-vec3(0,.33,.04),vec3(.11,.05,.04),.03),0xff8873));d=U(d,C(cap(b,vec3(-.14,.15,.06),vec3(.12,.15,.06),.017),0xa9d8c4));d=U(d,C(cap(b,vec3(-.14,.05,.06),vec3(.14,.05,.06),.017),0xcfe5da));d=U(d,C(heart(b-vec3(.06,-.14,.075),.20,.045),0xff7468));return d;`};
// 앱 아이콘: 웃는 사람과 체크한 하트
O.logo={zoom:2.06,yaw:-.12,pitch:-.04,cen:[0,0,0],shadow:0,pre:person('a1',{age:9,sex:'M',shirt:'0x3fae86',pants:'0x3d5a66',hair:'0x5a3f33'}),map:`vec4 d=vec4(9.);{vec3 q=(p-vec3(-.06,-1.98,0))/2.86;vec4 r=a1(q);r.x*=2.86;d=U(d,r);}
  vec3 h=p-vec3(.33,-.50,.66);h.xy=rot(-.10)*h.xy;d=U(d,C(heart(h,.80,.18),0xff6f62));vec3 k=h-vec3(.0,-.02,.185);d=U(d,C(min(cap(k,vec3(-.17,.02,0),vec3(-.05,-.11,.0),.056),cap(k,vec3(-.05,-.11,.0),vec3(.18,.14,.0),.056)),0xffffff));return d;`};
// 안드로이드 아이콘 앞그림: 가장자리가 잘려도 몸이 이어지게 넓게 그린다
O.logowide={...O.logo,zoom:2.06*1.5};
module.exports=O;
