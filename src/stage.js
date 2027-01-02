// three.js 무대: 체형 메시 표시, 시점 전환, 부위 색칠
import{Scene,PerspectiveCamera,WebGLRenderer,BufferGeometry,BufferAttribute,Mesh,MeshPhysicalMaterial,MeshBasicMaterial,HemisphereLight,DirectionalLight,Group,CircleGeometry,LatheGeometry,MeshStandardMaterial,CanvasTexture,Color,Vector2,Vector3,DataTexture,LinearFilter,LinearMipmapLinearFilter,RGBAFormat,RedFormat,SRGBColorSpace,NoColorSpace,RepeatWrapping,NeutralToneMapping,PCFShadowMap,PMREMGenerator,DoubleSide}from'three';
import{RoomEnvironment}from'three/addons/environments/RoomEnvironment.js';
import{lowerArms,shoulders,clamp,smooth,normals}from'./mesh.js';
import{occlusion,face,hair,blur}from'./look.js';
import{fitHead,marks,seal,inMouth,hemOf,rim,LIPS}from'./head.js';
import{photoHair,fitSkull,isEar}from'./hairfit.js';
import{fibers}from'./fiber.js';
import{strandMesh}from'./strand.js';
import{TINT}from'./photo.js';
import{tailor,flatten,edge,finer,refine}from'./wear.js';
import{roundPlan,roundPlace,roundValue}from'./round.js';

const SKIN=new Color('#deb49a'),HAIR=new Color('#231b17'),BROW=new Color('#4a382e'),LIP=new Color('#b96a64'),BLUSH=new Color('#e0907f');
const SCLERA=new Color('#f1ece6'),IRIS=new Color('#4a2f20'),PUPIL=new Color('#0d0a08');
// 옷 색: [윗옷, 아래옷]. 평균 몸은 회색으로 구분한다
const OUTFIT={man:['#4c9b80','#2f3d3a'],woman:['#e08a70','#37474a'],boy:['#e0835f','#33524d'],girl:['#e2a53f','#3f5f57'],avg:['#a9b5af','#55615c']};
const lin=h=>new Color(h);
const FRONT=1.2; // 정면을 보는 살이 받는 빛(기준 밝기)
// 방향 n 이 받는 빛(아래 조명 네 개와 하늘빛을 더한 값). 사진 속 얼굴이 몸을 돌리면 얼마나 밝아지고 어두워지는지 잴 때 쓴다
const LIT=`float lit(vec3 n){n=normalize(n);return .62+.075*n.y+.732*max(0.,dot(n,vec3(.383,.690,.613)))+.223*max(0.,dot(n,vec3(-.766,.287,.575)))+.668*max(0.,dot(n,vec3(-.315,.630,-.709)))+.35*max(0.,dot(n,vec3(.572,.477,-.667)));}
`;
const seen=c=>{c=c.clone();c.r*=.81;c.g*=.86;c.b*=.91;return c}; // 조명이 살색을 밝고 붉게 만드는 만큼(잰 값) 미리 빼서, 화면에 원래 색으로 보이게 한다
// 머리카락 결 무늬: 세로로 길게 이어지는 가는 줄
const strands=()=>{const W=256,H=256,d=new Uint8Array(W*H*4),r=(()=>{let a=7;return()=>(a=(a*16807)%2147483647)/2147483647})();const f=new Float32Array(W*H).fill(.42);for(let k=0;k<900;k++){let x=r()*W,y=r()*H;const L=60+r()*180,v=(r()-.42)*.5,w=.5+r()*1.6,a=r()*6.3,b=(r()-.5)*.12;for(let t=0;t<L;t++){const q=Math.sin(t/L*Math.PI)*v,X=x+Math.sin(a+t*.025)*3+b*t,i0=Math.floor(X);for(let e=-2;e<=2;e++){const g=Math.max(0,1-Math.abs(i0+e-X)/w);if(g)f[((y+t|0)%H)*W+((i0+e)%W+W)%W]+=q*g*.55}}}for(let i=0;i<W*H;i++){const v=Math.max(0,Math.min(255,f[i]*255));d.set([v,v,v,255],i*4)}const t=new DataTexture(d,W,H,RGBAFormat);t.wrapS=t.wrapT=RepeatWrapping;t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t};
// 사진은 화면에 보일 색 그대로 쓴다(조명 계산을 거치지 않음)
const tex=(d,w,h,f=RGBAFormat)=>{const t=new DataTexture(d,w,h,f);t.colorSpace=NoColorSpace;t.magFilter=LinearFilter;t.minFilter=w>1?LinearMipmapLinearFilter:LinearFilter;t.generateMipmaps=w>1;t.anisotropy=4;t.needsUpdate=true;return t};

// 둥근 발판: 위가 y=0, 모서리를 둥글린 납작한 원판
const podium=()=>{const R=4.5,r=.1,h=.2,p=[new Vector2(0,0)];for(let i=0;i<=8;i++){const t=i/8*Math.PI/2;p.push(new Vector2(R-r+Math.sin(t)*r,-r+Math.cos(t)*r))}p.push(new Vector2(R,-h));return new LatheGeometry(p.reverse(),72)};
export class Stage{
  constructor(el,B,opt={}){
    this.el=el;this.B=B;this.free=!!opt.free;this.scene=new Scene();this.cam=new PerspectiveCamera(26,1,1,200);
    const r=this.r=new WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
    r.setPixelRatio(Math.min(devicePixelRatio||1,3));r.toneMapping=NeutralToneMapping;r.toneMappingExposure=1.02;el.prepend(r.domElement);
    r.domElement.setAttribute('aria-hidden','true');
    // 방 안 조명을 비춘 듯한 은은한 반사
    try{const pm=new PMREMGenerator(r);this.scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;this.scene.environmentIntensity=.42;pm.dispose()}catch{}
    this.scene.add(new HemisphereLight('#fff8f0','#7d8790',.9));
    const k=new DirectionalLight('#fff1e2',2.3);k.position.set(5,9,8);const f=new DirectionalLight('#d9e6f5',.7);f.position.set(-8,3,6);const b=new DirectionalLight('#ffffff',2.1);b.position.set(-4,8,-9);const b2=new DirectionalLight('#ffe9d6',1.1);b2.position.set(6,5,-7);
    if(!this.free){r.shadowMap.enabled=true;r.shadowMap.type=PCFShadowMap;r.shadowMap.autoUpdate=false;k.castShadow=true;k.shadow.mapSize.set(1024,1024);k.shadow.normalBias=.06;k.shadow.bias=-.0006;k.shadow.radius=3.5;k.shadow.intensity=.6}this.key=k; // 몸이 제 몸과 발판에 드리우는 그림자
    this.rig=new Group();this.rig.add(k,k.target,f,b,b2);this.scene.add(this.rig);
    this.pad=[58,64];this.side=[0,0];this.bodies=[];this.yaw=.24;this.pitch=.04;this.toYaw=this.yaw;this.zoom=1;this.px=0;this.py=0;this.fz=0;this.toFz=0;this.sw=0;this.big=false;this.shot=null;this.sf=null;this.dirty=true;
    this.faceTex={value:tex(new Uint8Array(4),1,1)};this.hairTex={value:tex(new Uint8Array(4),1,1)};this.hairA={value:new Color('#1b1613')};this.hairB={value:new Color('#4a3c33')};this.strand={value:strands()};this.lift={value:0};this.tintTex={value:tex(new Uint8Array(4).fill(128),1,1)};this.evenTex={value:tex(new Uint8Array([128]),1,1,RedFormat)};this.turn={value:0};
    this.eye=new MeshPhysicalMaterial({vertexColors:true,roughness:.12,clearcoat:1,clearcoatRoughness:.05,metalness:0});this.eye.onBeforeCompile=h=>this.photo(h,.06);
    this._m={};
    // 머리카락: 결 방향 줄무늬와 윤기
    this.hairMat=new MeshPhysicalMaterial({color:HAIR,roughness:.62,metalness:0,sheen:.3,sheenRoughness:.35,sheenColor:new Color('#9a7a66'),side:DoubleSide,specularIntensity:.6});
    this.hairMat.onBeforeCompile=h=>{h.uniforms.strand=this.strand;h.vertexShader='attribute vec2 hs;varying vec2 vHs;\n'+h.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvHs=hs;');
      h.fragmentShader='uniform sampler2D strand;varying vec2 vHs;\n'+h.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat u=vHs.x;float s=texture2D(strand,vec2(u*9.+vHs.y*.12,vHs.y*.5)).r*.6+texture2D(strand,vec2(u*23.+.3,vHs.y*.7)).r*.4;diffuseColor.rgb*=.5+1.15*s;')};
    // 사진에서 만든 머리카락: 앞은 사진 그대로, 옆과 뒤는 같은 색의 결 무늬. hc=(사진 u,v, 앞쪽 정도, 사진 윤곽으로 자르는 정도)
    // 윤곽: 앞(hc.w=1)은 사진의 머리카락 자리 pa, 옆(0)은 끝선 ga 를 따르고, 둘이 섞이는 곳은 둘 다 머리카락일 때만 그린다(한쪽만 보고 그리면 이마나 관자놀이에 회색 얼룩이 비친다)
    const hp=soft=>{const m=new MeshPhysicalMaterial({color:'#ffffff',roughness:.62,metalness:0,side:DoubleSide,specularIntensity:.18,transparent:soft,depthWrite:!soft});
      m.onBeforeCompile=h=>{Object.assign(h.uniforms,{hairTex:this.hairTex,hairA:this.hairA,hairB:this.hairB,strand:this.strand});h.vertexShader='attribute vec3 hs;attribute vec4 hc;varying vec3 vHs,vHn;varying vec4 vHc;\n'+h.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvHs=hs;vHc=hc;vHn=normal;').replace('#include <project_vertex>','#include <project_vertex>\nvec4 nearer=projectionMatrix*(mvPosition+vec4(0.,0.,.09*vHc.w,0.));gl_Position.z=nearer.z/nearer.w*gl_Position.w;'); // 얇은 앞머리 사이로 살이 비집고 나오지 않게
        h.fragmentShader='uniform sampler2D hairTex,strand;uniform vec3 hairA,hairB;varying vec3 vHs,vHn;varying vec4 vHc;\n'+h.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
vec4 ht=texture2D(hairTex,vHc.xy,-.5);float st=texture2D(strand,vec2(vHs.x*6.,vHs.y*.33)).r*.65+texture2D(strand,vec2(vHs.x*17.+.3,vHs.y*.5)).r*.35;
float ga=smoothstep(.055*vHc.z,.17-.055*vHc.z,vHs.z-.02+(st-.45)*(.2-.17*vHc.z)),pa=clamp((ht.a-.02)/.96,0.,1.),ca=mix(mix(ga,ga*pa,smoothstep(0.,.5,vHc.w)),pa,smoothstep(.5,1.,vHc.w));${soft?'if(ca>.97||ca<.02)discard;diffuseColor.a=ca;':'if(ca<=.97)discard;'}
diffuseColor.rgb=mix(hairA,hairB,smoothstep(.18,.85,st));`)
        .replace('#include <colorspace_fragment>',`#include <colorspace_fragment>
vec3 hb=pow(diffuseColor.rgb,vec3(.4545));const vec3 LW=vec3(.3,.59,.11);float h0=dot(hb,LW);gl_FragColor.rgb=mix(gl_FragColor.rgb,hb*mix(dot(gl_FragColor.rgb,LW)/max(.01,h0),1.,.3),.9); // 노란 조명이 머리색을 갈색으로 바꾸지 않게, 밝기만 조명을 따르고 색은 사진 머리색을 지킨다
float fz=smoothstep(.12,.55,normalize(vHn).z*(gl_FrontFacing?1.:-1.));float pw=vHc.z*fz;float sl=dot(totalDiffuse,vec3(.3,.59,.11))/max(.002,dot(diffuseColor.rgb,vec3(.3,.59,.11)));float sh=clamp(pow(sl/${FRONT.toFixed(3)},.4545),.45,1.2);gl_FragColor.rgb=mix(gl_FragColor.rgb,ht.rgb*mix(1.,sh,.45)*(.93+.14*st),clamp(pw,0.,1.)*.95);`)};m.customProgramCacheKey=()=>'hp'+soft;return m};
    this.hairPh=hp(false);this.hairEd=hp(true);
    const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,4,64,64,62);g.addColorStop(0,'rgba(20,30,38,.5)');g.addColorStop(.35,'rgba(20,30,38,.24)');g.addColorStop(1,'rgba(20,30,38,0)');x.fillStyle=g;x.fillRect(0,0,128,128);
    this.shadow=new MeshBasicMaterial({map:new CanvasTexture(c),transparent:true,depthWrite:false});
    this.foot=this.shadow.clone();this.shadow.opacity=.3;
    this.pod=new MeshStandardMaterial({roughness:.55});
    this.bind();this.ro=new ResizeObserver(()=>this.size());this.ro.observe(el);this.size();
    const loop=()=>{this.raf=requestAnimationFrame(loop);const d=this.toYaw-this.yaw;if(Math.abs(d)>.002){this.yaw+=d*.16;this.dirty=true}else this.yaw=this.toYaw;const sw=(this.shot?1:0)-this.sw;if(Math.abs(sw)>.004){this.sw+=sw*.14;this.dirty=true}else this.sw+=sw;if(this.shot)for(const k in this.shot){const v=this.shot[k]-this.sf[k];if(Math.abs(v)>.004){this.sf[k]+=v*.16;this.dirty=true}}const e=this.toFz-this.fz;if(Math.abs(e)>.004){this.fz+=e*.14;this.dirty=true}else if(e){this.fz=this.toFz;this.dirty=true}if(this.mo){const u=Math.min(1,(performance.now()-this.mo.t0)/420),k=u*u*(3-2*u);for(const q of this.mo.it){const{a,f,t}=q;if(u>=1)a.array.set(t);else for(let i=0;i<t.length;i++)a.array[i]=f[i]+(t[i]-f[i])*k;a.needsUpdate=true}if(u>=1)this.mo=null;this.dirty=true}if(this.dirty){this.dirty=false;this.pace();this.draw()}else this.rest()};loop();
  }
  // 선명도: 폰 화면만큼 촘촘하게(최대 3배) 그린다. 이어서 움직일 때 느린 폰이면 2배로 낮추고, 멈추면 다시 또렷하게 한 번 더 그린다
  pace(){const t=performance.now(),gap=t-(this.at||0);this.at=t;if(gap>120){this.run=0;return}this.ms=(this.ms||16)*.85+gap*.15;if(++this.run>6&&this.ms>25&&!this.low&&devicePixelRatio>2){this.low=true;this.r.setPixelRatio(2)}}
  rest(){if(this.low&&performance.now()-this.at>160){this.low=false;this.ms=16;this.r.setPixelRatio(Math.min(devicePixelRatio||1,3));this.draw()}}
  // 얼굴 사진을 입힌다. fc=(사진 좌표 u,v, 섞는 정도, 조명을 받는 정도). 사진에는 이미 빛과 그늘이 들어 있어서 3D 조명은 돌린 만큼, 그것도 k 만큼만 더한다(입술은 더 조금). 정면에서 더하면 그늘을 두 번 칠한 셈이라 다른 사람처럼 보인다
  // 정면에서는 사진 그대로 보이고, 몸을 돌리면 돌린 만큼 빛이 달라진다. 옆으로 돌릴수록(turn) 옆얼굴의 그늘과 얼룩을 고르게 편다. 밝은 화면에서는 같은 색도 어두워 보여서 lift 만큼 밝힌다
  // 돌렸을 때 화면에 거의 눕는 살(코 옆 볼)은 사진의 밝은 자리가 눌려 세로줄로 보이므로, 사진을 걷고 몸의 살색과 그늘로 칠한다(lay)
  photo(h,k=.45,grain=''){Object.assign(h.uniforms,{faceTex:this.faceTex,tintTex:this.tintTex,evenTex:this.evenTex,turn:this.turn,lift:this.lift});h.vertexShader='attribute vec4 fc;varying vec4 vFc;varying vec3 vN0,vN1;\n'+h.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFc=fc;vN0=normal;vN1=mat3(modelMatrix)*normal;');
    h.fragmentShader='uniform sampler2D faceTex,tintTex,evenTex;uniform float lift,turn;varying vec4 vFc;varying vec3 vN0,vN1;\n'+LIT+h.fragmentShader.replace('#include <colorspace_fragment>','#include <colorspace_fragment>\nif(vFc.z>.001){float lay='+(grain?'turn*smoothstep(.55,.15,normalize(vN1).z)*smoothstep(.4,.9,vFc.w)':'0.')+',gz=4.*lay-.6;vec4 ft=texture2D(faceTex,vFc.xy,gz);ft.rgb*=exp2('+TINT.toFixed(2)+'*mix(texture2D(tintTex,vFc.xy).rgb*2.-1.,vec3(texture2D(evenTex,vFc.xy,gz).r*2.-1.),turn));float sh=clamp(pow(lit(vN1)/mix(lit(vec3(0.,0.,1.)),lit(vN0),1.-.4*turn),.4545),.5,1.2);vec3 dk=exp2('+TINT.toFixed(2)+'*(1.-turn)*smoothstep(0.,.4,vFc.z)*min(vec3(.1),texture2D(tintTex,vFc.xy).rgb*2.-texture2D(evenTex,vFc.xy,4.).r*2.));'+(grain?'ft.rgb*=1.+.05*'+grain+'*(.3+.7*vFc.w);':'')+'gl_FragColor.rgb=mix(gl_FragColor.rgb*dk,ft.rgb*mix(1.,sh,'+k.toFixed(2)+'*vFc.w),ft.a*pow(vFc.z,mix(.3,1.,turn))*(1.-.8*lay));}\ngl_FragColor.rgb+=lift*gl_FragColor.rgb*gl_FragColor.rgb*(1.-gl_FragColor.rgb);')}
  // f: {key, L(얼굴 점), skin:{data,w,h}, hair:{data,w,h}|null, map(머리카락 윤곽)|null, tone} 또는 null
  setFace(f){if(this.fkey===(f?.key??null))return;this.fkey=f?.key??null;this.fp=f||null;for(const[u,q,v,k=4]of[[this.faceTex,f?.skin,0],[this.hairTex,f?.hair,0],[this.tintTex,f?.tint,128],[this.evenTex,f?.even,128,1]]){const d=q||{data:new Uint8Array(k).fill(v),w:1,h:1};u.value.dispose();u.value=tex(d.data,d.w,d.h,k>1?RGBAFormat:RedFormat)}this._k?.clear();this.bright();this.dirty=true}
  bright(){this.lift.value=this.fp&&!this.dark?.22:0}
  // 등록한 얼굴 사진에서 읽은 피부색·머리색(없으면 기본값)
  setTone(t){this.tone=t?{skin:t.skin?new Color(t.skin):null,hair:t.hair?new Color(t.hair):null}:null;if(t?.dark)this.hairA.value.set(t.dark);if(t?.light)this.hairB.value.set(t.light);this.hairMat.color.copy(this.tone?.hair||HAIR);this.dirty=true}
  // 옷 경계는 화소마다 원래(기본) 메시 좌표로 계산해서 목선·소매·바짓단이 매끈하다.
  // 피부는 옷 안쪽 깊은 곳만 숨기고(겹치는 띠를 남겨 틈이 없게), 옷은 바깥쪽을 숨긴다
  mats(minor){
    const k=minor?1:0;if(this._m[k])return this._m[k];
    const J=this.B.region.J,waist=J['l-upper-leg'][1]+(J.neck[1]-J['l-upper-leg'][1])*.13,v=a=>`vec3(${a.map(x=>x.toFixed(4)).join(',')})`,hip=J['l-upper-leg'][1],knee=J['l-knee'][1],ank=J['l-ankle'][1],sh=J['l-shoulder'],w=J['l-hand'],e=J['l-elbow'];
    const F=`varying vec3 vB;varying float vArm;float neckF;
vec4 dice(vec4 p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float gr1(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 a=vec4(0.,1.,57.,58.)+dot(i,vec3(1.,57.,113.)),b=dice(a+113.);a=dice(a);vec4 z=mix(a,b,f.z);vec2 y=mix(z.xy,z.zw,f.y);return mix(y.x,y.y,f.x)*2.-1.;}
const mat3 TW=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
float grain(float k){float w=max(length(dFdx(vB)),length(dFdy(vB)))*k,g=1.-smoothstep(.35,.8,w);vec3 q=TW*vB*k+11.3;return g<=0.?0.:g*(gr1(q)*.6+gr1(TW*q*1.9+7.)*.4*(1.-smoothstep(.2,.45,w)));}
float coverF(){float ax=abs(vB.x),y=vB.y,z=vB.z;vec3 nk=${v(J.neck)},sh=${v(sh)};
vec2 np=vec2(ax+.001,max(nk.y-.06-y,0.)),nr=vec2(.8,mix(.2,${minor?'.55':'.72'},smoothstep(-.15,.65,z-nk.z)));float nl=length(np/nr),f=(nl-1.)*nl/length(np/nr/nr);neckF=f;
${minor?`f=min(f,y-(${(ank+.55).toFixed(4)}));if(vArm>.5){vec2 d=${v(w)}.xy-sh.xy;float t=dot(vec2(ax,y)-sh.xy,d)/dot(d,d);f=min(f,(.9-t)*4.);}`
:`f=min(f,y-(${(hip-(hip-knee)*.5).toFixed(4)}));if(vArm>.3){vec2 d=${v(e)}.xy-sh.xy;float t=dot(vec2(ax,y)-sh.xy,d)/dot(d,d);f=min(f,(.42-t)*2.6);}`}
return f;}
`;
    const cut=(h,test)=>{h.vertexShader='attribute vec3 bpos;attribute float armw;varying vec3 vB;varying float vArm;\n'+h.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvB=bpos;vArm=armw;');h.fragmentShader=F+h.fragmentShader.replace('void main() {','void main() {\nfloat cf=coverF();'+test)};
    // 피부: 빛이 살짝 스며드는 느낌(sheen)과 부드러운 반사
    const mat=new MeshPhysicalMaterial({vertexColors:true,roughness:.68,metalness:0,sheen:.1,sheenRoughness:.55,sheenColor:new Color('#f0b8a0'),specularIntensity:.28});
    // 피부결: 아주 작은 얼룩과 혈색 차이를 더해 매끈한 플라스틱처럼 보이지 않게 한다. 옷 바로 옆에는 옷 그늘을 넣는다
    mat.onBeforeCompile=h=>{cut(h,'if(cf>.16)discard;');h.fragmentShader=h.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat sn=sin(vB.x*23.+sin(vB.y*17.))*sin(vB.y*29.+vB.z*13.)*sin(vB.z*31.+vB.x*11.);float sn2=sin(vB.x*91.+vB.y*7.)*sin(vB.y*83.+vB.z*5.)*sin(vB.z*97.);diffuseColor.rgb*=1.+.035*sn+.02*sn2;diffuseColor.r*=1.+.02*sn;float pore=grain(62.);diffuseColor.rgb*=1.+.05*pore;diffuseColor.rgb*=1.-.3*smoothstep(-.11,.01,cf);');this.photo(h,.45,'pore')};
    // 옷: 천처럼 거칠고 결이 있는 반사. 끝단에는 접어 박은 자국을 넣는다
    const cloth=soft=>{const m=new MeshPhysicalMaterial({vertexColors:true,roughness:.9,metalness:0,sheen:.3,sheenRoughness:.8,sheenColor:new Color('#dfe6ec'),specularIntensity:.2,transparent:soft,depthWrite:!soft,side:DoubleSide});
      m.onBeforeCompile=h=>{cut(h,'float ca=clamp(cf/max(fwidth(cf),1e-5)+.5,0.,1.);'+(soft?'if(ca>.97||ca<.02)discard;':'if(ca<=.97)discard;'));h.vertexShader='attribute vec3 col2;varying vec3 vCol2;\n'+h.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCol2=col2;').replace('#include <project_vertex>','#include <project_vertex>\nvec4 nearer=projectionMatrix*(mvPosition+vec4(0.,0.,.045,0.));gl_Position.z=nearer.z/nearer.w*gl_Position.w;');
        h.fragmentShader='varying vec3 vCol2;\n'+h.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{float w=vArm>.5?0.:1.-smoothstep(0.,2.2,abs(vB.y-${waist.toFixed(4)})),q=abs(vB.x);vec3 p=vec3(vB.x*.75,vB.y*1.9-q*.7,vB.z*.8);float fold=(gr1(p)*.6+gr1(TW*p*1.7+4.)*.4)*(.035+.045*w);vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),a=cross(Y,normal),b=cross(normal,X);float e=dot(X,a);normal=normalize(abs(e)*normal-sign(e)*(dFdx(fold)*a+dFdy(fold)*b));} // 천 주름. 허리 둘레가 가장 깊다
`).replace('#include <color_fragment>',`#include <color_fragment>
float wd=vArm>.5?-1.:${waist.toFixed(4)}-vB.y,lw=smoothstep(-1.,1.,wd/max(fwidth(vB.y),1e-5)*1.2);diffuseColor.rgb=mix(diffuseColor.rgb,vCol2,lw);
float hd=min(cf,wd>0.?9.:-wd);{float nb=step(neckF,hd+.001),sm=mix(.085,.19,nb),an=atan(vB.x,vB.z-.05)*150.;diffuseColor.rgb*=1.-.1*smoothstep(.022,.0,abs(hd-sm))-.05*smoothstep(sm,.0,hd)*(1.-nb)-nb*smoothstep(.19,.17,hd)*(.025+.05*(.5+.5*sin(an))*(1.-smoothstep(.8,2.2,fwidth(an))));}if(wd>0.)diffuseColor.rgb*=1.-.3*smoothstep(.12,0.,wd);{float dr=step(.03,distance(vCol2,vColor.rgb))*lw,ln=abs(vB.z+.1);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.9,.84),dr*.8*(1.-smoothstep(.085,.1,ln))*smoothstep(.2,.25,abs(vB.x)-.9));}diffuseColor.rgb*=1.+.07*grain(46.);if(!gl_FrontFacing&&vB.y>${(J.neck[1]-1).toFixed(3)})diffuseColor.rgb=min(diffuseColor.rgb*2.6,vec3(1.)); // 목 뒤로 보이는 옷 안쪽이 까맣게 보이지 않게
${soft?'diffuseColor.a=ca;':''}`)};m.customProgramCacheKey=()=>'wear'+k+soft;return m};
    const wear=cloth(false),hem=cloth(true);
    mat.customProgramCacheKey=()=>'skin'+k;
    return this._m[k]={mat,wear,hem};
  }
  // 어두운 배경에서는 아래옷을 밝게 해서 몸의 윤곽이 보이게 한다
  theme(t){this.dark=t==='dark';this.bright();for(const m of[this.shadow,this.foot])m.color.set(this.dark?'#000':'#fff');this.pod.color.set(this.dark?'#34423d':'#e3ebe7')}
  size(){const w=this.el.clientWidth,h=this.el.clientHeight;if(!w||!h)return;this.r.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();this.dirty=true}
  bind(){
    const c=this.r.domElement,pt=new Map();let pinch=0,tap=null;c.style.touchAction=this.free?'none':'pan-y';
    c.addEventListener('pointerdown',e=>{pt.set(e.pointerId,[e.clientX,e.clientY]);c.setPointerCapture(e.pointerId);this.onturn?.();tap=pt.size===1?[e.clientX,e.clientY,performance.now()]:null});
    const up=e=>{pt.delete(e.pointerId);pinch=0};c.addEventListener('pointerup',e=>{up(e);if(tap&&performance.now()-tap[2]<450&&Math.hypot(e.clientX-tap[0],e.clientY-tap[1])<9){const r=c.getBoundingClientRect();this.ontap?.(e.clientX-r.left,e.clientY-r.top)}tap=null});c.addEventListener('pointercancel',up);
    c.addEventListener('pointermove',e=>{const p=pt.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];pt.set(e.pointerId,[e.clientX,e.clientY]);
      if(pt.size===2){const[a,b]=[...pt.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)this.zoom=clamp(this.zoom*d/pinch,this.free?.4:1,this.free?3:this.big?4:2.4);pinch=d}
      else if(this.free){const k=this.unit();this.px-=dx*k;this.py+=dy*k} // 사진 맞추기: 끌면 몸이 따라 움직인다
      else{this.yaw+=dx*.011;this.toYaw=this.yaw;if(this.big)this.py+=dy*this.unit();else if(e.pointerType==='mouse')this.pitch=clamp(this.pitch+dy*.004,-.15,.5)}this.dirty=true;this.onmove?.()});
    c.addEventListener('wheel',e=>{if(!e.ctrlKey&&!this.free&&!this.big)return;e.preventDefault();this.zoom=clamp(this.zoom*Math.exp(-e.deltaY*.004),this.free?.4:1,this.free?3:this.big?4:2.4);this.dirty=true;this.onmove?.()},{passive:false});
  }
  // 사진 맞추기: 화면에서 머리 꼭대기(yT)·발바닥(yB) 높이와 몸 가운데(x)를 주면 그 자리에 몸이 오도록 카메라를 옮긴다
  fitTo(yT,yB,x){
    const Hp=this.el.clientHeight,W=this.el.clientWidth,H=this.bodies[0]?.top||this.tall||17,f=Math.tan(this.cam.fov*Math.PI/360),a=this.cam.aspect;if(!Hp||yB-yT<10)return;
    const base=Math.max((H*.5+1.75)/f,(this.span||8)*.5/(f*a)),dist=H*Hp/(2*f*(yB-yT));
    this.pitch=0;this.zoom=clamp(base/Math.max(.5,dist-1.5),.4,3);const d=base/this.zoom+1.5;
    this.py=-(1-2*yB/Hp)*d*f-(H*.5-.75);this.px=-(2*x/W-1)*d*f*a;this.dirty=true;
  }
  // 크게 보기: 위아래로 끌면 몸이 따라 움직이고 더 많이 키울 수 있다
  roam(on){this.big=on;this.zoom=1;this.py=0;this.pitch=.04;this.shot=null;this.sw=0;if(this.toFz)this.face(false);this.fz=this.toFz;this.r.domElement.style.touchAction=on||this.free?'none':'pan-y';this.dirty=true}
  // 볼 곳으로 다가간다. s={x,y,z: 몸 기준 가운데, h,w: 위아래·양옆으로 보일 절반}, null 이면 전신
  aim(s,now){this.shot=s;if(s&&this.sw<.01)this.sf={...s};if(now||matchMedia('(prefers-reduced-motion: reduce)').matches){this.sw=s?1:0;if(s)this.sf={...s}}this.dirty=true}
  // 화면 1px 이 3D 공간에서 몇 칸인지
  unit(){const f=Math.tan(this.cam.fov*Math.PI/360);return 2*f*this.dist/(this.el.clientHeight||1)}
  face(on){this.toFz=on?1:0;if(matchMedia('(prefers-reduced-motion: reduce)').matches)this.fz=this.toFz;this.dirty=true}
  view(a){const t=Math.PI*2;let d=(a-this.yaw)%t;if(d>Math.PI)d-=t;if(d<-Math.PI)d+=t;this.toYaw=this.yaw+d;if(matchMedia('(prefers-reduced-motion: reduce)').matches)this.yaw=this.toYaw;this.dirty=true}
  // list: [{P, minor, paint:[6색]|null, female, avg}]
  // morph: 바로 앞 모양에서 새 모양으로 부드럽게 바뀐다(정점 순서가 같아서 자리만 옮기면 된다)
  set(list,morph){
    const old=this.bodies.map(b=>b.move.map(a=>a.array.slice()));this.mo=null;
    for(const b of this.bodies){this.scene.remove(b.g);b.geo.forEach(g=>g.dispose());b.fib?.dispose()}
    this.bodies=list.map((o,i)=>{const b=this.make(o);this.scene.add(b.g);return b});
    // 팔 폭에 맞춰 두 몸 사이를 벌리고 전체를 가운데 둔다
    const w=this.bodies.map(b=>Math.max(3.5,b.half+.3)),sum=w.reduce((a,b)=>a+b*2,0);let x=-sum/2;
    this.bodies.forEach((b,i)=>{b.g.position.x=x+w[i];x+=w[i]*2;const k=list.length>1?Math.min(1,(w[i]+.35)/4.7):1;b.pod?.scale.set(k,1,k)});
    this.span=list.length>1?sum*1.1:8;this.girth=Math.max(...this.bodies.map(b=>b.half))*2.4; /* 카드 사이에 설 때 쓰는 실제 몸 폭(가까운 쪽 손이 커 보이는 만큼 여유를 둔다) */this.tall=Math.max(...list.map(o=>o.top||17));{const k=this.key,c=k.shadow.camera,h=this.tall/2,s=Math.max(h+2,this.span/2+1);k.target.position.set(0,h,0);k.position.set(7.5,h+13.5,12);c.left=c.bottom=-s;c.right=c.top=s;c.near=1;c.far=45;c.updateProjectionMatrix()}this.dirty=true;
    if(morph&&old.length===this.bodies.length&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const it=[];this.bodies.forEach((b,i)=>b.move.forEach((a,j)=>{const f=old[i][j];if(f&&f.length===a.array.length&&!it.some(q=>q.a===a))it.push({a,f,t:a.array.slice()})}));
      // 몸·옷·눈은 같은 배열을 함께 쓰므로 새 배열로 나눠서 움직인다
      for(const q of it)q.a.array=q.f.slice();this.mo={t0:performance.now(),it}}
  }
  /* 몸 하나의 모양: 자리, 머리카락, 옷, 그늘. 색칠 방식·화면색만 바뀌거나 전에 본 몸으로 돌아오면 기억해 둔 것을 쓴다 */
  shape({P,minor,arms,female,avg,style}){
    const B=this.B,{idx,parts,N,region}=B,fp=!avg&&this.fp,own=!!(fp&&fp.map&&!style);style??=female?'bob':'short'; // 등록한 얼굴은 평균 몸에는 입히지 않는다
    let ck=`${minor}|${own?'photo':style}|${fp?this.fkey:''}|${arms}`;for(let i=0;i<N*3;i+=331)ck+='|'+P[i].toFixed(3);
    this._k??=new Map();const hit=this._k.get(ck);if(hit)return hit;
    const deg=arms??31,A=P.slice(),sc=shoulders(B,A);P=lowerArms(B,P.slice(),deg);
    const cover=this.cover(minor),bodyIdx=idx.subarray(parts.body[0],parts.body[0]+parts.body[1]);
    let y0=1e9,y1=-1e9,half=0;for(const i of bodyIdx){const y=P[i*3+1];y0=Math.min(y0,y);y1=Math.max(y1,y);half=Math.max(half,Math.abs(P[i*3]))}
    for(let i=0;i<N;i++){P[i*3+1]-=y0;A[i*3+1]-=y0}sc.l[1]-=y0;sc.r[1]-=y0;
    const mean=(P,a)=>{const c=[0,0,0];for(const i of a)for(let k=0;k<3;k++)c[k]+=P[i*3+k]/a.length;return c},jc=n=>mean(P,B.joints[n]),ev=k=>[...new Set(idx.subarray(parts[k][0],parts[k][0]+parts[k][1]))],vL=ev('eyeL'),vR=ev('eyeR');
    // 등록한 얼굴이 있으면 얼굴 모양을 맞추고, 정점마다 사진 좌표를 정한다
    const ff=fp&&fitHead(P,cover.head,[vL,vR],fp.L,cover.hem);if(ff)seal(P,cover.inner,ff.marks);const eL=mean(P,vL),eR=mean(P,vR),eyeY=(eL[1]+eR[1])/2,mouth=B.joints.mouth?jc('mouth'):[0,eyeY-.75,eL[2]];
    const ear=i=>isEar(B.base,i);let crown=y1-y0;if(own)crown=fitSkull(P,cover.headTri,ear,{crown,eyeY,mouth,top:ff.marks[10][1],chin:ff.marks[152][1],eye:ff.eye,proj:ff.proj,map:fp.map});
    const hr=own?photoHair(P,cover.headTri,ear,{crown,eyeY,mouth,eye:ff.eye,proj:ff.proj,map:fp.map}):hair(P,cover.head,{crown,eyeY,mouth,style});
    const hex=t=>[1,3,5].map(k=>parseInt((t||'#3a302a').slice(k,k+2),16)),fb=own&&fp.map.flow?fibers(hr,fp.map,fp.hair,{dark:hex(fp.tone?.dark),light:hex(fp.tone?.light)},crown-eyeY):null;
    const lm=marks(P),fc=face(P,cover.head,{eL,eR,mouth,lips:LIPS.map(i=>lm[i])});for(const i of cover.inner)fc.lip[i]=1;
    // 옷을 다듬고, 옷 경계를 잴 좌표를 만든다(다듬은 옷은 팔을 도로 올린 자세에서 다시 잰다)
    const joint={};for(const k in B.joints)joint[k]=mean(A,B.joints[k]);
    const flat=flatten(B,A,k=>joint[k]),cf=edge(region.J,minor),worn=tailor(B,P,normals(B,P),i=>cf(flat[i*3],flat[i*3+1],flat[i*3+2],cover.arm[i]));flatten(B,lowerArms(B,P.slice(),-deg,sc),k=>joint[k],flat,worn);
    // 코끝과 뒤통수의 가운데. 얼굴 보기에서 돌릴 때 카메라가 이 자리를 따라간다
    let zf=-1e9,zb=1e9;for(const i of cover.head){const z=P[i*3+2];zf=Math.max(zf,z);zb=Math.min(zb,z)}for(let i=2;i<hr.pos.length;i+=3)zb=Math.min(zb,hr.pos[i]);
    // 그늘: 몸과 머리카락이 서로 가리는 정도
    const n=normals(B,P),ao=blur(occlusion(P,n,N,[{pos:P,idx:bodyIdx},{pos:hr.pos,idx:hr.idx}]),idx,2);
    // 두피를 머리색으로 칠하는 정도
    const scalp=own?new Float32Array(N):style==='bob'?cover.hair:cover.short;if(own)for(const i of cover.head)scalp[i]=hr.under(P[i*3],P[i*3+1],P[i*3+2]);
    // 사진을 입히는 정도: 앞을 보는 얼굴 살만. 입 안쪽도 입술 색으로, 턱 아래 목은 사진을 쓰지 않는다
    const fa=new Float32Array(N*4);if(ff){const m=ff.marks,ez=(m[234][2]+m[454][2])/2,dz=m[4][2]-ez,hw=ff.width/2,chin=m[152][1],cl=m[61],cr=m[291],mw=Math.abs(cl[0]-cr[0])*.62,mx=(cl[0]+cr[0])/2,my=(cl[1]+cr[1])/2;
      for(const i of cover.head){const x=P[i*3],y=P[i*3+1],z=P[i*3+2],mid=(1-smooth(.6*hw,.82*hw,Math.abs(x)))*smooth(ez+.3*dz,ez+.5*dz,z),lip=cover.isInner[i]||(Math.abs(x-mx)<mw&&Math.abs(y-my)<mw*.45&&z>ez)?1:0; // 입 안쪽은 벌어진 틈으로만 보이므로 언제나 사진(이, 입술 선)을 쓴다
        const w=Math.max(lip,smooth(ez-.1*dz,ez+.3*dz,z)*Math.max(mid,smooth(.08,.42,n[i*3+2])))*smooth(chin-.4,chin-.2,y)*(own?1-scalp[i]:1);if(w)fa.set([...ff.proj(x,y,z),w,1-.85*Math.max(fc.lip[i],lip*.6)],i*4)}
      for(const e of[vL,vR])for(const i of e)fa.set([...ff.proj(P[i*3],P[i*3+1],P[i*3+2]),1,1],i*4);
      rim(fa,bodyIdx,i=>ff.proj(P[i*3],P[i*3+1],P[i*3+2]))}
    // 부위 이름표가 붙는 자리
    const el=jc('l-elbow'),er=jc('r-elbow'),kl=jc('l-knee'),kr=jc('r-knee'),pv=jc('pelvis'),nk=jc('neck');
    const at={la:[el[0]+1.3,el[1],el[2]],ra:[er[0]-1.3,er[1],er[2]],ll:[kl[0]+1.6,kl[1]+.6,kl[2]],rl:[kr[0]-1.6,kr[1]+.6,kr[2]],tr:[0,(pv[1]+nk[1])/2+.4,1.2]};
    const jo={n:nk,ls:jc('l-shoulder'),rs:jc('r-shoulder'),le:el,re:er,lh:jc('l-hand'),rh:jc('r-hand'),lp:jc('l-upper-leg'),rp:jc('r-upper-leg'),lk:kl,rk:kr,la:jc('l-ankle'),ra:jc('r-ankle')}; // 관절 자리(크게 보기에서 다가갈 곳)
    const out={P,n,hr,fb,fc,flat,ao,scalp,fa,at,jo,cover,bodyIdx,own,ff:!!ff,eyeY,mid:(zf+zb)/2,half,top:y1-y0};this._k.set(ck,out);if(this._k.size>10)this._k.delete(this._k.keys().next().value);return out;
  }
  make(o){
    const B=this.B,{idx,parts,N,region}=B,{minor,paint,female,avg}=o,{P,n,hr,fb,fc,flat,ao,scalp,fa,at,jo,cover,bodyIdx,own,ff,eyeY,mid,half,top}=this.shape(o);
    const SK=seen(this.tone?.skin||SKIN),HR=this.tone?.hair||HAIR,col=new Float32Array(N*3),C=region.color,tmp=new Color(),ash=new Color(),hy=.3*HR.r+.59*HR.g+.11*HR.b||1;
    const pcol=paint&&paint.map(h=>h?lin(h).multiplyScalar(.55):SK);
    const sh=a=>.52+.48*a**1.2;
    for(let i=0;i<N;i++){tmp.copy(SK);
      if(pcol){let r=0,g=0,b=0,s=0;for(let k=0;k<6;k++){const w=C[i*6+k]**2;r+=pcol[k].r*w;g+=pcol[k].g*w;b+=pcol[k].b*w;s+=w}tmp.setRGB(r/s,g/s,b/s)}
      if(!ff){if(fc.cheek[i])tmp.lerp(BLUSH,fc.cheek[i]*.4);if(fc.lip[i])tmp.lerp(LIP,fc.lip[i]*.5);if(fc.brow[i])tmp.lerp(BROW,(female?fc.brow[i]**2.2:fc.brow[i])*.88)}
      tmp.lerp(HR,scalp[i]);if(own&&scalp[i]){const g=.3*tmp.r+.59*tmp.g+.11*tmp.b;tmp.lerp(ash.copy(HR).multiplyScalar(g/hy),.65*smooth(0,.45,scalp[i]))}const s=sh(ao[i]); // 머리카락이 성긴 두피는 살색이 어두워진 붉은 갈색이 아니라 머리카락 빛깔로 보인다
      col.set([tmp.r*s,tmp.g*s,tmp.b*s],i*3)}
    const fit=OUTFIT[avg?'avg':(minor?(female?'girl':'boy'):(female?'woman':'man'))].map(lin);if(this.dark)fit[1].lerp(new Color('#7d8a96'),.4);
    const wc=new Float32Array(N*3),wc2=new Float32Array(N*3);for(let i=0;i<N;i++){const a=sh(ao[i]),s=pcol?a:.35+.65*a;if(pcol)tmp.setRGB(col[i*3]/s,col[i*3+1]/s,col[i*3+2]/s);else tmp.copy(fit[0]);wc.set([tmp.r*s,tmp.g*s,tmp.b*s],i*3);if(!pcol)tmp.copy(fit[1]);wc2.set([tmp.r*s,tmp.g*s,tmp.b*s],i*3)}
    // F: 옷감용 잘게 나눈 면, T: 살의 각진 윤곽을 둥글게 나눈 면
    const geo=(index,color,more={},F,T)=>{const g=new BufferGeometry(),set=(k,a,s)=>g.setAttribute(k,new BufferAttribute(a,s)),put=(k,a,s)=>set(k,F?refine(F,a,s):T?roundValue(T,a,s):a,s);if(!F)put('fc',fa,4);for(const k in more)put(k,...more[k]);if(T){const[p,d]=roundPlace(T,P,n);set('position',p,3);set('normal',d,3)}else put('position',P,3);put('color',color,3);put('bpos',flat,3);put('armw',cover.arm,1);g.setIndex(new BufferAttribute(index,1));if(!T)g.computeVertexNormals();return g};
    const sl=k=>idx.subarray(parts[k][0],parts[k][0]+parts[k][1]),F=finer(B),nk=region.J.neck,T=this._r??=roundPlan(bodyIdx,B.base,N,i=>B.base[i*3+1]>nk[1]-1.3&&Math.abs(B.base[i*3])<2.4);
    const hg=new BufferGeometry();hg.setAttribute('position',new BufferAttribute(hr.pos,3));hg.setAttribute('hs',new BufferAttribute(hr.uv,own?3:2));if(own)hg.setAttribute('hc',new BufferAttribute(hr.hc,4));hg.setIndex(new BufferAttribute(hr.idx,1));hg.computeVertexNormals();
    const gs=[geo(T.idx,col,{},null,T),geo(F.idx,wc,{col2:[wc2,3]},F),geo(new Uint16Array([...sl('eyeL'),...sl('eyeR')]),cover.eyes),hg];const M=this.mats(minor);
    let pods=null;const g=new Group();const hm=new Mesh(gs[1],M.hem);hm.renderOrder=1;g.add(new Mesh(gs[0],M.mat),new Mesh(gs[1],M.wear),hm,new Mesh(gs[2],this.eye),new Mesh(hg,own?this.hairPh:this.hairMat));if(own){const e=new Mesh(hg,this.hairEd);e.renderOrder=2;g.add(e)}
    if(!this.free){const c=g.children;c[0].castShadow=true;c[4].castShadow=!own;for(const i of[0,1,2,4])c[i].receiveShadow=true} // 옷은 살보다 겨우 1cm 밖이라 그림자를 만들지 않고 받기만 한다
    const fib=fb&&strandMesh(fb,hr.center);if(fib)g.add(fib.mesh);const move=gs.slice(0,4).map(q=>q.attributes.position);if(fib)move.push(fib.move);
    if(!this.free){const shd=new Mesh(new CircleGeometry(4.2,40),this.shadow);gs.push(shd.geometry);shd.rotation.x=-Math.PI/2;shd.position.y=.02;shd.scale.y=.75;g.add(shd);for(const a of[jo.la,jo.ra]){const q=new Mesh(shd.geometry,this.foot);q.rotation.x=-Math.PI/2;q.position.set(a[0],.03,a[2]+.55);q.scale.set(.36,.56,1);g.add(q)}const pod=new Mesh(podium(),this.pod);pod.receiveShadow=true;gs.push(pod.geometry);g.add(pod);pods=pod}
    return{g,geo:gs,move,fib,P,jo,top,half,at,eyeY,mid,pod:pods}
  }
  // 옷 경계까지의 거리(+면 옷 안쪽). 성인: 반팔+반바지, 미성년: 긴팔 티셔츠+긴바지
  cover(minor){
    const key=minor?'m':'a';this._c??={};if(this._c[key])return this._c[key];
    const B=this.B,{N,base:P,region:{J,skin:S}}=B,hip=J['l-upper-leg'][1],knee=J['l-knee'][1],ank=J['l-ankle'][1],sh=J['l-shoulder'],w=J['l-hand'],nk=J.neck;
    const hair=new Float32Array(N),short=new Float32Array(N);let top=-1e9;
    for(let i=0;i<N;i++)top=Math.max(top,P[i*3+1]);top=Math.min(top,J.head[1]+2);
    let crown=-1e9;for(let i=B.parts.body[0];i<B.parts.body[0]+B.parts.body[1];i++)crown=Math.max(crown,P[B.idx[i]*3+1]);
    for(let i=0;i<N;i++){const y=P[i*3+1],z=P[i*3+2];
      // 머리카락 영역(두피): 이마선은 높고 뒤통수로 갈수록 낮아진다
      const h=crown-y,line=z>J.head[2]?.62+Math.max(0,.75-(z-J.head[2]))*.75:1.2+Math.min(1,(J.head[2]-z))*.75;
      const on=y>nk[1]+.5&&B.region.hard[i*6+5]?1:0;hair[i]=clamp((line-h)/.14+.5)*on;
      // 짧은 머리는 귀 위와 구레나룻, 귀 뒤에서 뒷목까지 두피를 머리색으로 잇는다(머리카락 끝이 살에 묻혀도 끊겨 보이지 않게)
      const over=smooth(-.04,.05,y-7.4)*(1-smooth(-.05,.05,z-.92-(y-7.3)*.35)),burn=smooth(-.1,.08,y-(minor?7.2:7.08))*smooth(.63,.71,z)*(1-smooth(-.07,.05,z-.88-(y-7.1)*.3)),nape=smooth(-.07,.07,y-6.62-.26*smooth(.3,.62,Math.abs(P[i*3])))*(1-smooth(.2,.3,z));
      const up=z>J.head[2]+.2?clamp((line-.2-h)/.14+.5)*on:hair[i]; // 짧은 머리는 앞을 넘겨서 이마가 더 보인다
      short[i]=isEar(P,i)===2?0:Math.max(Math.min(hair[i],up),over*on,burn*on,nape*on)}
    // 눈: 흰자, 갈색 홍채, 검은 동공
    const eyes=new Float32Array(N*3);for(const k of['eyeL','eyeR']){const a=[...new Set(B.idx.subarray(B.parts[k][0],B.parts[k][0]+B.parts[k][1]))],c=[0,1,2].map(q=>a.reduce((s,i)=>s+P[i*3+q]/a.length,0));
      for(const i of a){const d=[0,1,2].map(q=>P[i*3+q]-c[q]),l=Math.hypot(...d)||1,t=d[2]/l,e=t>.955?PUPIL:t>.86?IRIS.clone().lerp(PUPIL,clamp((t-.86)/.1)*.35):SCLERA;eyes.set([e.r,e.g,e.b],i*3)}}
    // 머리·목 정점(머리카락과 얼굴 계산용)
    const head=[...new Set(B.idx.subarray(B.parts.body[0],B.parts.body[0]+B.parts.body[1]))].filter(i=>B.region.hard[i*6+5]&&P[i*3+1]>nk[1]);
    const arm=new Float32Array(N);for(let i=0;i<N;i++)arm[i]=S[i*6+1]+S[i*6+2];
    const eyeset=new Uint8Array(N);for(const k of['eyeL','eyeR'])for(let i=B.parts[k][0];i<B.parts[k][0]+B.parts[k][1];i++)eyeset[B.idx[i]]=1;
    const hs=new Set(head),headTri=[];for(let i=B.parts.body[0];i<B.parts.body[0]+B.parts.body[1];i+=3)if(hs.has(B.idx[i])&&hs.has(B.idx[i+1])&&hs.has(B.idx[i+2]))headTri.push(B.idx[i],B.idx[i+1],B.idx[i+2]);
    const isHead=new Uint8Array(N);for(const i of head)isHead[i]=1;
    const hem=hemOf(P,B.idx.subarray(B.parts.body[0],B.parts.body[0]+B.parts.body[1]),isHead,nk[1]-1.6);
    // 입 안쪽(면이 입 가운데를 향한다): 벌어진 입술 사이로 살색이 보이지 않게 입술색으로 칠한다
    const mc=B.joints.mouth?[0,1,2].map(q=>B.joints.mouth.reduce((s,i)=>s+P[i*3+q]/B.joints.mouth.length,0)):null,inner=mc?inMouth(P,normals(B,P),head,mc):[];
    const isInner=new Uint8Array(N);for(const i of inner)isInner[i]=1;
    return this._c[key]={eyeset,isHead,hem,inner,isInner,hair,short,eyes,arm,head:Uint32Array.from(head),headTri};
  }
  draw(){
    const H=this.tall||17,a=this.cam.aspect,f=Math.tan(this.cam.fov*Math.PI/360),hp=this.el.clientHeight||455,[pt,pb]=this.pad,u=H/Math.max(60,hp-pt-pb),half=this.free?H*.5+1.75:hp*u/2,wd=this.el.clientWidth||360,[sl,sr]=this.free?[0,0]:this.side,room=wd/Math.max(60,wd-sl-sr),d=Math.max(half/f,(sl+sr?Math.max(this.span,this.girth):this.span||8)*.5/(f*a)*room)/this.zoom,sx=(sr-sl)*(d+1.5)*f*a/wd,cy=this.free?H*.5-.75:H+pt*u-half+(Math.min(this.zoom,2.4)-1)*H*.2; // u: 화면 1px 이 몇 칸인지. side: 숫자 카드 자리로 양옆에 비워 둘 폭(px). 몸은 남은 자리에 꼭 맞게 작아지고 그 가운데에 선다
    // 얼굴 보기(fz=1): 머리만 화면에 차게 다가간다. 나란히 볼 때는 내 몸 쪽으로 옮겨 간다
    const lim=this.shot?this.sf.h:H*.5*(1-1/this.zoom);if(this.big)this.py=clamp(this.py,-lim,lim);
    const q=this.fz,me=this.bodies.at(-1),z=q*q*(3-2*q);
    let dist=(d+1.5)*(1-z)+(2.05/f/Math.min(1,a*1.25)/this.zoom+1.2)*z,p=this.pitch,ty=(cy+this.py-.1)*(1-z)+((me?.eyeY??H-1.1)-.12)*z,mid=(me?.mid??0)*z,tx=(this.px+sx)*(1-z)+(me?.g.position.x??0)*z+mid*Math.sin(this.yaw),tz=mid*(Math.cos(this.yaw)-1); // 몸은 발 가운데를 축으로 돌아서 머리가 옆으로 밀린다. 앞에서 본 크기 그대로 머리를 따라간다
    // 고른 부위로 다가가기(sw=1): 위 제목과 아래 단추 사이에 그 부위가 꽉 차게
    if(this.sw>0&&this.sf){const s=this.sf,k=this.sw*this.sw*(3-2*this.sw),us=Math.max(80,hp-pt-pb),ds=Math.max(s.h*hp/us,s.w/a)/f/this.zoom,C=Math.cos(this.yaw),S=Math.sin(this.yaw),to=[(me?.g.position.x??0)+s.x*C+s.z*S,s.y-(pb-pt)*f*ds/hp+this.py,s.z*C-s.x*S,ds+1];tx+=(to[0]-tx)*k;ty+=(to[1]-ty)*k;tz+=(to[2]-tz)*k;dist+=(to[3]-dist)*k}
    this.dist=dist;
    for(const b of this.bodies)b.g.rotation.y=-0+this.yaw;this.turn.value=smooth(.1,.45,Math.abs(Math.atan2(Math.sin(this.yaw),Math.cos(this.yaw))));
    this.cam.position.set(tx,ty+.1*(1-z)+Math.sin(p)*dist,Math.cos(p)*dist+tz);this.cam.lookAt(tx,ty,tz);
    const px=this.r.getDrawingBufferSize(new Vector2());for(const b of this.bodies)b.fib?.fit(px.x,px.y,px.y/(2*f*dist));
    if(this.shYaw!==this.yaw||this.mo||this.shOf!==this.bodies){this.shYaw=this.yaw;this.shOf=this.mo?null:this.bodies;this.r.shadowMap.needsUpdate=true} // 그림자는 몸이 돌거나 모양이 바뀔 때만 다시 만든다(다가가기·확대는 그대로)
    this.r.render(this.scene,this.cam);this.ondraw?.();
  }
  // 부위 이름표 위치(화면 좌표)
  anchor(x,y,z,body=0){const b=this.bodies[body];if(!b)return null;const v=new Vector3(x,y,z).applyMatrix4(b.g.matrixWorld).project(this.cam);const w=new Vector3(x,0,z).applyMatrix4(b.g.matrixWorld).sub(b.g.position);return[(v.x+1)/2*this.el.clientWidth,(1-v.y)/2*this.el.clientHeight,w.z]}
  dispose(){cancelAnimationFrame(this.raf);this.ro.disconnect();this.scene.environment?.dispose();for(const b of this.bodies){b.geo.forEach(g=>g.dispose());b.fib?.dispose()}this.r.dispose();this.r.domElement.remove()}
}
