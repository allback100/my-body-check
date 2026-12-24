// 사람 그림. 발바닥 y=0, 정수리 y=1(머리카락 두께는 1 위로 조금). 나이에 따라 비율이 바뀐다
const F=v=>{const s=(+v).toFixed(4);return s[0]==='-'?'('+s+')':s},V=(...a)=>`vec3(${a.map(F).join(',')})`;
const AGE=[1,3,5,7,9,12,15,18,40],HEADS=[2.75,2.95,3.15,3.4,3.7,4.15,4.7,5.1,5.2],LEG=[.24,.27,.30,.33,.36,.39,.41,.42,.42],SH=[.150,.140,.132,.126,.122,.120,.126,.134,.138],FAT=[1.28,1.18,1.1,1.02,.96,.90,.90,.92,.96];
const at=(Y,a)=>{let i=0;while(i<AGE.length-2&&a>AGE[i+1])i++;const t=Math.min(1,Math.max(0,(a-AGE[i])/(AGE[i+1]-AGE[i])));return Y[i]+(Y[i+1]-Y[i])*t};
const SKIN='0xf9c9a4',HAIR='0x5f4234';
// o: {age,sex,shirt,pants,shoe,hair,wave}  → vec4 함수 본문(이름 fn)
function person(fn,o){const a=o.age,g=o.sex==='F',hh=1/at(HEADS,a),leg=at(LEG,a),sh=at(SH,a)*(g&&a>13?.92:1)*(!g&&a>16?1.06:1),k=at(FAT,a),top=1-hh*.97,hip=leg+.015,baby=a<2,hr=o.hair||HAIR,shirt=o.shirt||'0xff8b6b',pants=o.pants||'0x3f7f79',shoe=o.shoe||'0xfffaf0';
 const lx=sh*.46,lr=.050*k*(a>13?.98:1),ar=.037*k,cy=1-hh*.5,rx=hh*.50,ry=hh*.485,rz=hh*.46,ax=sh*(a>13?.84:.74),ay=top-.060,wx=sh+(a>13?.040:.036)*k,wy=hip+(a>13?.0:.03),wave=o.wave;
 const L=[];const add=s=>L.push(s);
 add(`vec3 q=p;q.x=abs(q.x);float body=${a>13&&g?`smin(cone(vec3(p.xy,p.z*1.28),${V(0,top-.085,0)},${V(0,hip+.10,0)},${F(sh*.80)},${F(sh*.62)}),cone(vec3(p.xy,p.z*1.2),${V(0,hip+.09,0)},${V(0,hip+.02,0)},${F(sh*.70)},${F(sh*.80)}),.04)`:`cone(vec3(p.xy,p.z*1.18),${V(0,top-.075,0)},${V(0,hip+.045,0)},${F(sh*(a>13?.74:.66))},${F(sh*(baby?1.02:a>13?.80:.90))})`};`);
 add(`body=smin(body,cap(q,${V(0,top-.058,0)},${V(sh*(a>13?.62:.50),top-.066,0)},${F(.040*k)}),.05);`);
 // 다리와 바지
 const thigh=lr*1.12,ankle=lr*.80;
 add(`float lg=cone(q,${V(lx,hip,0)},${V(lx*1.02,.055,0)},${F(thigh)},${F(ankle)});`);
 if(baby){add(`vec4 d=C(lg,${SKIN});d=U(d,C(ell(q-${V(lx*1.05,.030,.022)},${V(lr*.98,.034,lr*1.35)}),${SKIN}));float rom=smin(body,cone(q,${V(lx*.9,hip+.02,0)},${V(lx*1.05,hip-.085,0)},${F(thigh*1.42)},${F(thigh*1.28)}),.035);d=U(d,C(rom,${shirt}));`)}
 else if(g&&a<=13){add(`vec4 d=C(lg,${SKIN});d=U(d,C(smax(lg-.004,p.y-${F(.075+leg*.10)},.004),0xfffaf0));d=U(d,C(ell(q-${V(lx*1.05,.028,.020)},${V(lr*1.02,.034,lr*1.55)}),${shoe}));float kt=cone(vec3(p.xy,p.z*1.12),${V(0,hip+.12,0)},${V(0,hip-leg*.30,0)},${F(sh*.60)},${F(sh*1.20)});kt=smax(kt,-(p.y-${F(hip-leg*.30)}),.02);kt=smax(kt,p.y-${F(hip+.10)},.02);kt+=.0035*sin(atan(p.z,p.x)*14.)*smoothstep(${F(hip+.10)},${F(hip-leg*.3)},p.y);d=U(d,C(body,${shirt}));d=U(d,C(kt,${pants}));`)}
 else{const short=a<13||o.short,hem=short?leg*.50:.075;add(`vec4 d=C(lg,${SKIN});${short?`d=U(d,C(smax(lg-.004,p.y-${F(.075+leg*.06)},.004),0xfffaf0));`:''}float pt=smin(cone(q,${V(lx,hip,0)},${V(lx*1.02,hem,0)},${F(thigh*1.20)},${F((short?thigh*1.16:ankle*1.28))}),cone(vec3(p.xy,p.z*1.16),${V(0,hip+.06,0)},${V(0,hip+.02,0)},${F(sh*.80)},${F(sh*.80)}),.02);pt=smax(pt,-(p.y-${F(hem-.004)}),.012);d=U(d,C(pt,${pants}));d=U(d,C(ell(q-${V(lx*1.05,.028,.022)},${V(lr*1.06,.036,lr*1.62)}),${shoe}));d=U(d,C(smax(ell(q-${V(lx*1.05,.028,.022)},${V(lr*1.10,.038,lr*1.66)}),p.y-.016,.004),0xffc861));d=U(d,C(smax(body,-(p.y-${F(hip+.035)}),.012),${shirt}));`)}
 // 팔
 const arm=(s,n)=>{const w=wave===s,hx=w?s*(sh+.13):s*wx,hy=w?1-hh*.52:wy,ex=w?s*(sh+.115):s*(sh+.022*k),ey=w?top-.075:(ay+wy)/2+.01,sx=s*ax;return`float a${n}=smin(cone(p,${V(sx,ay,0)},${V(ex,ey,w?.02:-.004)},${F(ar)},${F(ar*.90)}),cone(p,${V(ex,ey,w?.02:-.004)},${V(hx,hy,.030)},${F(ar*.90)},${F(ar*.76)}),.012);a${n}=smin(a${n},ell(p-${V(hx,hy+(w?.02:-.018),.032)},${V(ar*.95,ar*1.22,ar*.86)}),.014);float s${n}=cone(p,${V(sx*(a>13?.985:.92),ay+.004,0)},${V(sx+(ex-sx)*.72,ay+(ey-ay)*.72,0)},${F(ar*(a>13?1.22:1.16))},${F(ar*1.30)});d=S(d,C(s${n},${shirt}),.016);d=U(d,C(a${n},${SKIN}));`};
 add(arm(-1,1));add(arm(1,2));
 add(`d=U(d,C(cone(p,${V(0,top-.05,0)},${V(0,1-hh*.86,0)},${F(hh*.17)},${F(hh*.155)}),0xefb78f));`);
 // 머리
 add(`vec3 h=p-${V(0,cy,.006)};float he=ell(h,${V(rx,ry,rz)});he=smin(he,ell(h-${V(0,-ry*.36,rz*.10)},${V(rx*.86,ry*.62,rz*.86)}),${F(hh*.10)});vec3 hq=h;hq.x=abs(hq.x);vec3 sk=H(${SKIN});if(h.z>0.){sk=mix(sk,H(0xff9c86),.85*smoothstep(1.,.25,length((hq.xy-vec2(${F(hh*.285)},${F(-hh*.155)}))/vec2(${F(hh*.092)},${F(hh*.064)}))));
  vec2 mo=h.xy-vec2(0,${F(-hh*.150)});float ml=smile(vec3(mo,0),${F(hh*.078)},1.0,${F(hh*.0135)});sk=mix(sk,H(0xb8503e),smoothstep(${F(hh*.006)},${F(-hh*.004)},ml));
  float br=length(vec2(max(abs(hq.x-${F(hh*.190)})-${F(hh*.040)},0.),hq.y-${F(hh*.082)}+9.*(hq.x-${F(hh*.175)})*(hq.x-${F(hh*.175)})*${F(.28/hh)}))-${F(hh*.0125)};sk=mix(sk,H(${baby?'0x8a6248':hr}),.9*smoothstep(${F(hh*.006)},${F(-hh*.004)},br));}vec4 f=vec4(he,sk);f=U(f,C(ell(hq-${V(rx*.985,-ry*.10,-.004)},${V(hh*.07,hh*.10,hh*.05)}),0xf3b78f));`);
 const face=(z)=>`vec4 e;`;
 // 머리카락
 const R=(m)=>V(rx*m,ry*m,rz*m);
 if(baby){add(`float hc=smax(ell(h-${V(0,hh*.012,-hh*.02)},${R(1.045)}),-(ell(h-${V(0,-hh*.20,hh*.22)},${V(rx*1.35,ry*1.02,rz*1.12)})),${F(hh*.03)});hc=smin(hc,cone(h,${V(0,ry*.93,rz*.25)},${V(hh*.055,ry*1.20,rz*.30)},${F(hh*.055)},${F(hh*.012)}),${F(hh*.05)});f=U(f,C(hc,0x8a6248));${g?`vec3 bw=hq-${V(hh*.085,ry*.98,rz*.42)};f=U(f,C(ell(bw,${V(hh*.085,hh*.062,hh*.045)}),0xff7468));f=U(f,C(sph(h-${V(0,ry*.98,rz*.44)},${F(hh*.036)}),0xffc34d));`:''}`)}
 else{const cut=g?V(0,-hh*.155,hh*.30):V(0,-hh*.175,hh*.30),cr=g?V(rx*.915,ry*.90,rz*1.0):V(rx*.96,ry*.86,rz*1.0);
  add(`float hc=smax(ell(h-${V(0,hh*.018,-hh*.022)},${R(1.075)}),-ell(h-${cut},${cr}),${F(hh*.035)});hc=smax(hc,-(h.y+${F(hh*(g?(a>13?.30:.26):.20))}+.35*max(h.z,0.)),${F(hh*.03)});`);
  if(!g)add(`hc=smin(hc,ell(h-${V(hh*.10,ry*.93,rz*.36)},${V(hh*.27,hh*.105,hh*.20)}),${F(hh*.07)});hc=smin(hc,cone(h,${V(-hh*.02,ry*1.02,-rz*.1)},${V(hh*.07,ry*1.22,-rz*.16)},${F(hh*.05)},${F(hh*.012)}),${F(hh*.06)});`);
  else if(a<=13)add(`float pg=cone(hq,${V(rx*1.02,hh*.02,-hh*.12)},${V(rx*1.36,-hh*.30,-hh*.10)},${F(hh*.105)},${F(hh*.050)});pg=smin(pg,ell(hq-${V(rx*1.26,-hh*.13,-hh*.12)},${V(hh*.105,hh*.17,hh*.105)}),${F(hh*.06)});hc=min(hc,pg);`);
  else add(`float bk=smax(ell(h-${V(0,-hh*.20,-hh*.14)},${V(rx*1.10,hh*.60,rz*.86)}),h.z-${F(hh*.10)},${F(hh*.05)});bk=smax(bk,-(h.y+${F(hh*(a>30?.52:.72))}),${F(hh*.06)});hc=smin(hc,bk,${F(hh*.03)});`);
  add(`f=U(f,C(hc,${hr}));`);if(g&&a<=13)add(`f=U(f,C(sph(hq-${V(rx*1.06,hh*.035,-hh*.10)},${F(hh*.062)}),0xffc34d));`)}
 // 눈은 덩어리로, 볼·입·눈썹은 살갗 위에 그린다(머리 색을 먼저 정한다)
 const ell=(p,r)=>{const A=Math.hypot(...p.map((v,i)=>v/r[i])),B=Math.hypot(...p.map((v,i)=>v/r[i]/r[i]));return A*(A-1)/Math.max(B,1e-4)},smin=(x,y,k)=>{const t=Math.min(1,Math.max(0,.5+.5*(y-x)/k));return y+(x-y)*t-k*t*(1-t)};
 const he=(x,y,z)=>smin(ell([x,y,z],[rx,ry,rz]),ell([x,y+ry*.36,z-rz*.10],[rx*.86,ry*.62,rz*.86]),hh*.10),ez=(x,y)=>{let z=hh;for(let i=0;i<60;i++)z-=he(x,y,z);return z};
 const EX=hh*.185,EY=-hh*.045;
 add(`f=U(f,C(ell(hq-${V(EX,EY,ez(EX,EY)-hh*.004)},${V(hh*.041,hh*.058,hh*.026)}),0x3b2a24));f=U(f,C(sph(vec3(h.x-sign(h.x)*${F(EX)}+${F(hh*.012)},h.y-${F(EY+hh*.022)},h.z-${F(ez(EX,EY)+hh*.018)}),${F(hh*.013)}),0xffffff));f=S(f,C(ell(h-${V(0,-hh*.105,ez(0,-hh*.105))},${V(hh*.028,hh*.020,hh*.020)}),0xf4b68f),${F(hh*.015)});`);
 add(`return U(d,f);`);
 return`vec4 ${fn}(vec3 p){${L.join('\n')}}`}
module.exports={person,F,V};
