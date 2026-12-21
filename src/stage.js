// three.js 무대: 체형 메시 표시, 시점 전환, 부위 색칠
import{Scene,PerspectiveCamera,WebGLRenderer,BufferGeometry,BufferAttribute,Mesh,MeshPhysicalMaterial,MeshBasicMaterial,HemisphereLight,DirectionalLight,Group,CircleGeometry,CanvasTexture,Color,Vector3,NeutralToneMapping,PMREMGenerator,DoubleSide}from'three';
import{RoomEnvironment}from'three/addons/environments/RoomEnvironment.js';
import{lowerArms,clamp,normals}from'./mesh.js';
import{occlusion,face,hair,blur}from'./look.js';

const SKIN=new Color('#d4aa90'),HAIR=new Color('#231b17'),BROW=new Color('#3a2a22'),LIP=new Color('#b96a64'),BLUSH=new Color('#e0907f');
const SCLERA=new Color('#f1ece6'),IRIS=new Color('#4a2f20'),PUPIL=new Color('#0d0a08');
// 옷 색: [윗옷, 아래옷]. 평균 몸은 회색으로 구분한다
const OUTFIT={man:['#4d7d9a','#2b3541'],woman:['#c97a70','#363b49'],boy:['#2f8c80','#2c3a4c'],girl:['#de9f3c','#3b3951'],avg:['#a3adb4','#4d5761']};
const lin=h=>new Color(h);

export class Stage{
  constructor(el,B,opt={}){
    this.el=el;this.B=B;this.free=!!opt.free;this.scene=new Scene();this.cam=new PerspectiveCamera(26,1,1,200);
    const r=this.r=new WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
    r.setPixelRatio(Math.min(devicePixelRatio||1,2));r.toneMapping=NeutralToneMapping;r.toneMappingExposure=1.02;el.prepend(r.domElement);
    r.domElement.setAttribute('aria-hidden','true');
    // 방 안 조명을 비춘 듯한 은은한 반사
    try{const pm=new PMREMGenerator(r);this.scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;this.scene.environmentIntensity=.42;pm.dispose()}catch{}
    this.scene.add(new HemisphereLight('#fff8f0','#7d8790',.9));
    const k=new DirectionalLight('#fff1e2',2.3);k.position.set(5,9,8);const f=new DirectionalLight('#d9e6f5',.7);f.position.set(-8,3,6);const b=new DirectionalLight('#ffffff',2.1);b.position.set(-4,8,-9);const b2=new DirectionalLight('#ffe9d6',1.1);b2.position.set(6,5,-7);
    this.rig=new Group();this.rig.add(k,f,b,b2);this.scene.add(this.rig);
    this.bodies=[];this.yaw=.35;this.pitch=.04;this.toYaw=this.yaw;this.zoom=1;this.px=0;this.py=0;this.dirty=true;
    this.eye=new MeshPhysicalMaterial({vertexColors:true,roughness:.12,clearcoat:1,clearcoatRoughness:.05,metalness:0});
    this._m={};
    // 머리카락: 결 방향 줄무늬와 윤기
    this.hairMat=new MeshPhysicalMaterial({color:HAIR,roughness:.42,metalness:0,sheen:.6,sheenRoughness:.35,sheenColor:new Color('#9a7a66'),side:DoubleSide,specularIntensity:.6});
    this.hairMat.onBeforeCompile=h=>{h.vertexShader='attribute vec2 hs;varying vec2 vHs;\n'+h.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvHs=hs;');
      h.fragmentShader='varying vec2 vHs;\n'+h.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat u=vHs.x;float s=sin(u*610.)*.45+sin(u*1430.+1.7)*.3+sin(u*263.+vHs.y*3.)*.25;diffuseColor.rgb*=.86+.16*s+.08*vHs.y;')};
    const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,4,64,64,62);g.addColorStop(0,'rgba(20,30,38,.5)');g.addColorStop(.35,'rgba(20,30,38,.24)');g.addColorStop(1,'rgba(20,30,38,0)');x.fillStyle=g;x.fillRect(0,0,128,128);
    this.shadow=new MeshBasicMaterial({map:new CanvasTexture(c),transparent:true,depthWrite:false});
    this.bind();this.ro=new ResizeObserver(()=>this.size());this.ro.observe(el);this.size();
    const loop=()=>{this.raf=requestAnimationFrame(loop);const d=this.toYaw-this.yaw;if(Math.abs(d)>.002){this.yaw+=d*.16;this.dirty=true}else this.yaw=this.toYaw;if(this.dirty){this.dirty=false;this.draw()}};loop();
  }
  // 등록한 얼굴 사진에서 읽은 피부색·머리색(없으면 기본값)
  setTone(t){this.tone=t?{skin:t.skin?new Color(t.skin):null,hair:t.hair?new Color(t.hair):null}:null;this.hairMat.color.copy(this.tone?.hair||HAIR);this.dirty=true}
  // 옷 경계는 화소마다 원래(기본) 메시 좌표로 계산해서 목선·소매·바짓단이 매끈하다.
  // 피부는 옷 안쪽 깊은 곳만 숨기고(겹치는 띠를 남겨 틈이 없게), 옷은 바깥쪽을 숨긴다
  mats(minor){
    const k=minor?1:0;if(this._m[k])return this._m[k];
    const J=this.B.region.J,waist=J['l-upper-leg'][1]+(J.neck[1]-J['l-upper-leg'][1])*.24,v=a=>`vec3(${a.map(x=>x.toFixed(4)).join(',')})`,hip=J['l-upper-leg'][1],knee=J['l-knee'][1],ank=J['l-ankle'][1],sh=J['l-shoulder'],w=J['l-hand'],e=J['l-elbow'];
    const F=`varying vec3 vB;varying float vArm;
float coverF(){float ax=abs(vB.x),y=vB.y,z=vB.z;vec3 nk=${v(J.neck)},sh=${v(sh)};float ny=nk.y+.05,nz=nk.z+.25;
float f=length(vec3(ax*.92,y-ny,(z-nz)*.8))-${minor?'.95':'1.22'};if(y>ny+.1)f=min(f,-.2);
${minor?`f=min(f,y-(${(ank+.55).toFixed(4)}));if(vArm>.5){vec2 d=${v(w)}.xy-sh.xy;float t=dot(vec2(ax,y)-sh.xy,d)/dot(d,d);f=min(f,(.9-t)*4.);}`
:`f=min(f,y-(${(hip-(hip-knee)*.5).toFixed(4)}));if(vArm>.3){vec2 d=${v(e)}.xy-sh.xy;float t=dot(vec2(ax,y)-sh.xy,d)/dot(d,d);f=min(f,(.42-t)*2.6);}`}
return f;}
`;
    const cut=(h,test)=>{h.vertexShader='attribute vec3 bpos;attribute float armw;varying vec3 vB;varying float vArm;\n'+h.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvB=bpos;vArm=armw;');h.fragmentShader=F+h.fragmentShader.replace('void main() {','void main() {\nif('+test+')discard;')};
    // 피부: 빛이 살짝 스며드는 느낌(sheen)과 부드러운 반사
    const mat=new MeshPhysicalMaterial({vertexColors:true,roughness:.58,metalness:0,sheen:.35,sheenRoughness:.55,sheenColor:new Color('#ff9a85'),specularIntensity:.45});
    // 옷: 천처럼 거칠고 결이 있는 반사
    const wear=new MeshPhysicalMaterial({vertexColors:true,roughness:.9,metalness:0,sheen:.3,sheenRoughness:.8,sheenColor:new Color('#dfe6ec'),specularIntensity:.2});
    // 피부결: 아주 작은 얼룩과 혈색 차이를 더해 매끈한 플라스틱처럼 보이지 않게 한다
    mat.onBeforeCompile=h=>{cut(h,'coverF()>.4');h.fragmentShader=h.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat sn=sin(vB.x*23.+sin(vB.y*17.))*sin(vB.y*29.+vB.z*13.)*sin(vB.z*31.+vB.x*11.);float sn2=sin(vB.x*91.+vB.y*7.)*sin(vB.y*83.+vB.z*5.)*sin(vB.z*97.);diffuseColor.rgb*=1.+.035*sn+.02*sn2;diffuseColor.r*=1.+.02*sn;')};
    // 윗옷/아래옷 경계도 화소 단위로 또렷하게
    wear.onBeforeCompile=h=>{cut(h,'coverF()<0.');h.vertexShader='attribute vec3 col2;attribute float low;varying vec3 vCol2;varying float vLow;\n'+h.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCol2=col2;vLow=low;');
      h.fragmentShader='varying vec3 vCol2;varying float vLow;\n'+h.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat lw=vArm>.5?0.:clamp(('+waist.toFixed(4)+'-vB.y)*40.+.5,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vCol2,smoothstep(.45,.55,lw));')};
    mat.customProgramCacheKey=()=>'skin'+k;wear.customProgramCacheKey=()=>'wear'+k;
    return this._m[k]={mat,wear};
  }
  // 어두운 배경에서는 아래옷을 밝게 해서 몸의 윤곽이 보이게 한다
  theme(t){this.dark=t==='dark';this.shadow.color.set(this.dark?'#000':'#fff')}
  size(){const w=this.el.clientWidth,h=this.el.clientHeight;if(!w||!h)return;this.r.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();this.dirty=true}
  bind(){
    const c=this.r.domElement,pt=new Map();let pinch=0;c.style.touchAction=this.free?'none':'pan-y';
    c.addEventListener('pointerdown',e=>{pt.set(e.pointerId,[e.clientX,e.clientY]);c.setPointerCapture(e.pointerId);this.onturn?.()});
    const up=e=>{pt.delete(e.pointerId);pinch=0};c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);
    c.addEventListener('pointermove',e=>{const p=pt.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];pt.set(e.pointerId,[e.clientX,e.clientY]);
      if(pt.size===2){const[a,b]=[...pt.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)this.zoom=clamp(this.zoom*d/pinch,this.free?.4:1,this.free?3:2.4);pinch=d}
      else if(this.free){const k=this.unit();this.px-=dx*k;this.py+=dy*k} // 사진 맞추기: 끌면 몸이 따라 움직인다
      else{this.yaw+=dx*.011;this.toYaw=this.yaw;if(e.pointerType==='mouse')this.pitch=clamp(this.pitch+dy*.004,-.15,.5)}this.dirty=true;this.onmove?.()});
    c.addEventListener('wheel',e=>{if(!e.ctrlKey&&!this.free)return;e.preventDefault();this.zoom=clamp(this.zoom*Math.exp(-e.deltaY*.004),this.free?.4:1,this.free?3:2.4);this.dirty=true;this.onmove?.()},{passive:false});
  }
  // 사진 맞추기: 화면에서 머리 꼭대기(yT)·발바닥(yB) 높이와 몸 가운데(x)를 주면 그 자리에 몸이 오도록 카메라를 옮긴다
  fitTo(yT,yB,x){
    const Hp=this.el.clientHeight,W=this.el.clientWidth,H=this.bodies[0]?.top||this.tall||17,f=Math.tan(this.cam.fov*Math.PI/360),a=this.cam.aspect;if(!Hp||yB-yT<10)return;
    const base=Math.max((H*.5+1.75)/f,(this.span||8)*.5/(f*a)),dist=H*Hp/(2*f*(yB-yT));
    this.pitch=0;this.zoom=clamp(base/Math.max(.5,dist-1.5),.4,3);const d=base/this.zoom+1.5;
    this.py=-(1-2*yB/Hp)*d*f-(H*.5-.75);this.px=-(2*x/W-1)*d*f*a;this.dirty=true;
  }
  // 화면 1px 이 3D 공간에서 몇 칸인지
  unit(){const f=Math.tan(this.cam.fov*Math.PI/360);return 2*f*this.dist/(this.el.clientHeight||1)}
  view(a){const t=Math.PI*2;let d=(a-this.yaw)%t;if(d>Math.PI)d-=t;if(d<-Math.PI)d+=t;this.toYaw=this.yaw+d;if(matchMedia('(prefers-reduced-motion: reduce)').matches)this.yaw=this.toYaw;this.dirty=true}
  // list: [{P, minor, paint:[6색]|null, female, avg}]
  set(list){
    for(const b of this.bodies){this.scene.remove(b.g);b.geo.forEach(g=>g.dispose())}
    this.bodies=list.map((o,i)=>{const b=this.make(o);this.scene.add(b.g);return b});
    // 팔 폭에 맞춰 두 몸 사이를 벌리고 전체를 가운데 둔다
    const w=this.bodies.map(b=>Math.max(3.5,b.half+.3)),sum=w.reduce((a,b)=>a+b*2,0);let x=-sum/2;
    this.bodies.forEach((b,i)=>{b.g.position.x=x+w[i];x+=w[i]*2});
    this.span=list.length>1?sum*1.1:8;this.tall=Math.max(...list.map(o=>o.top||17));this.dirty=true;
  }
  make({P,minor,paint,arms,female,avg}){
    const B=this.B,{idx,parts,N,region}=B;P=lowerArms(B,P.slice(),arms??31);
    let y0=1e9,y1=-1e9,half=0;for(let i=parts.body[0];i<parts.body[0]+parts.body[1];i++){const y=P[idx[i]*3+1];y0=Math.min(y0,y);y1=Math.max(y1,y);half=Math.max(half,Math.abs(P[idx[i]*3]))}
    for(let i=0;i<N;i++)P[i*3+1]-=y0;
    const cover=this.cover(minor),jc=n=>{const a=B.joints[n],c=[0,0,0];for(const i of a)for(let k=0;k<3;k++)c[k]+=P[i*3+k]/a.length;return c};
    const pc=(k=>{const a=B.idx.subarray(parts[k][0],parts[k][0]+parts[k][1]),c=[0,0,0];const s=[...new Set(a)];for(const i of s)for(let q=0;q<3;q++)c[q]+=P[i*3+q]/s.length;return c});
    const eL=pc('eyeL'),eR=pc('eyeR'),eyeY=(eL[1]+eR[1])/2,mouth=B.joints.mouth?jc('mouth'):[0,eyeY-.75,eL[2]];
    // 머리카락 껍데기와 얼굴 표시
    // 같은 몸을 다시 그릴 때(색칠 방식·화면색 바꾸기)는 머리카락과 그늘 계산을 다시 하지 않는다
    let ck=`${minor}|${female}|${arms}`;for(let i=0;i<N;i+=337)ck+='|'+P[i*3].toFixed(3)+','+P[i*3+1].toFixed(3);
    this._k??=new Map();let hit=this._k.get(ck);
    const hr=hit?.hr??hair(P,cover.head,{crown:y1-y0,eyeY,mouth,style:female?'bob':'short'});
    const fc=face(P,cover.head,{eL,eR,mouth});
    // 그늘: 몸과 머리카락이 서로 가리는 정도
    const n=hit?null:normals(B,P),bodyIdx=idx.subarray(parts.body[0],parts.body[0]+parts.body[1]);
    const ao=hit?.ao??blur(occlusion(P,n,N,[{pos:P,idx:bodyIdx},{pos:hr.pos,idx:hr.idx}]),idx,2);
    if(!hit){this._k.set(ck,{hr,ao});if(this._k.size>6)this._k.delete(this._k.keys().next().value)}
    const SK=this.tone?.skin||SKIN,HR=this.tone?.hair||HAIR,col=new Float32Array(N*3),C=region.color,tmp=new Color();
    const pcol=paint&&paint.map(h=>h?lin(h).multiplyScalar(.55):SK);
    const sh=a=>.42+.58*a**1.3;
    for(let i=0;i<N;i++){tmp.copy(SK);
      if(pcol){let r=0,g=0,b=0,s=0;for(let k=0;k<6;k++){const w=C[i*6+k]**2;r+=pcol[k].r*w;g+=pcol[k].g*w;b+=pcol[k].b*w;s+=w}tmp.setRGB(r/s,g/s,b/s)}
      if(fc.cheek[i])tmp.lerp(BLUSH,fc.cheek[i]*.22);if(fc.lip[i])tmp.lerp(LIP,fc.lip[i]*.5);if(fc.brow[i])tmp.lerp(BROW,fc.brow[i]*.9);
      tmp.lerp(HR,cover.hair[i]);const s=sh(ao[i]);col.set([tmp.r*s,tmp.g*s,tmp.b*s],i*3)}
    const fit=OUTFIT[avg?'avg':(minor?(female?'girl':'boy'):(female?'woman':'man'))].map(lin);if(this.dark)fit[1].lerp(new Color('#7d8a96'),.4);
    const wc=new Float32Array(N*3),wc2=new Float32Array(N*3);for(let i=0;i<N;i++){const s=sh(ao[i]);if(pcol)tmp.setRGB(col[i*3]/s,col[i*3+1]/s,col[i*3+2]/s);else tmp.copy(fit[0]);wc.set([tmp.r*s,tmp.g*s,tmp.b*s],i*3);if(!pcol)tmp.copy(fit[1]);wc2.set([tmp.r*s,tmp.g*s,tmp.b*s],i*3)}
    const geo=(index,color,more={})=>{const g=new BufferGeometry();for(const k in more)g.setAttribute(k,new BufferAttribute(...more[k]));g.setAttribute('position',new BufferAttribute(P,3));g.setAttribute('color',new BufferAttribute(color,3));g.setAttribute('bpos',new BufferAttribute(B.base,3));g.setAttribute('armw',new BufferAttribute(cover.arm,1));g.setIndex(new BufferAttribute(index,1));g.computeVertexNormals();return g};
        const sl=k=>idx.subarray(parts[k][0],parts[k][0]+parts[k][1]);
    const hg=new BufferGeometry();hg.setAttribute('position',new BufferAttribute(hr.pos,3));hg.setAttribute('hs',new BufferAttribute(hr.uv,2));hg.setIndex(new BufferAttribute(hr.idx,1));hg.computeVertexNormals();
    const gs=[geo(bodyIdx,col),geo(sl('tights'),wc,{col2:[wc2,3],low:[cover.low,1]}),geo(new Uint16Array([...sl('eyeL'),...sl('eyeR')]),cover.eyes),hg];const M=this.mats(minor);
    const g=new Group();g.add(new Mesh(gs[0],M.mat),new Mesh(gs[1],M.wear),new Mesh(gs[2],this.eye),new Mesh(hg,this.hairMat));
    if(!this.free){const shd=new Mesh(new CircleGeometry(4.2,40),this.shadow);gs.push(shd.geometry);shd.rotation.x=-Math.PI/2;shd.position.y=.02;shd.scale.y=.75;g.add(shd)}
    const el=jc('l-elbow'),er=jc('r-elbow'),kl=jc('l-knee'),kr=jc('r-knee'),pv=jc('pelvis'),nk=jc('neck');
    // 부위 이름표가 붙는 자리
    const at={la:[el[0]+1.3,el[1],el[2]],ra:[er[0]-1.3,er[1],er[2]],ll:[kl[0]+1.6,kl[1]+.6,kl[2]],rl:[kr[0]-1.6,kr[1]+.6,kr[2]],tr:[0,(pv[1]+nk[1])/2+.4,1.2]};
    return{g,geo:gs,top:y1-y0,half,at}
  }
  // 옷 경계까지의 거리(+면 옷 안쪽). 성인: 반팔+반바지, 미성년: 긴팔 티셔츠+긴바지
  cover(minor){
    const key=minor?'m':'a';this._c??={};if(this._c[key])return this._c[key];
    const B=this.B,{N,base:P,region:{J,skin:S}}=B,hip=J['l-upper-leg'][1],knee=J['l-knee'][1],ank=J['l-ankle'][1],sh=J['l-shoulder'],w=J['l-hand'],nk=J.neck;
    const hair=new Float32Array(N),low=new Float32Array(N);let top=-1e9;
    for(let i=0;i<N;i++)top=Math.max(top,P[i*3+1]);top=Math.min(top,J.head[1]+2);
    let crown=-1e9;for(let i=B.parts.body[0];i<B.parts.body[0]+B.parts.body[1];i++)crown=Math.max(crown,P[B.idx[i]*3+1]);
    const waist=hip+(nk[1]-hip)*.24;
    for(let i=0;i<N;i++){const y=P[i*3+1],z=P[i*3+2],arm=S[i*6+1]+S[i*6+2];
      // 허리 아래는 아래옷 색
      low[i]=arm>.5?0:clamp((waist-y)*4+.5);
      // 머리카락 영역(두피): 이마선은 높고 뒤통수로 갈수록 낮아진다
      const h=crown-y,line=z>J.head[2]?.62+Math.max(0,.75-(z-J.head[2]))*.75:1.2+Math.min(1,(J.head[2]-z))*.75;
      hair[i]=clamp((line-h)/.14+.5)*(y>nk[1]+.5&&B.region.hard[i*6+5]?1:0)}
    // 눈: 흰자, 갈색 홍채, 검은 동공
    const eyes=new Float32Array(N*3);for(const k of['eyeL','eyeR']){const a=[...new Set(B.idx.subarray(B.parts[k][0],B.parts[k][0]+B.parts[k][1]))],c=[0,1,2].map(q=>a.reduce((s,i)=>s+P[i*3+q]/a.length,0));
      for(const i of a){const d=[0,1,2].map(q=>P[i*3+q]-c[q]),l=Math.hypot(...d)||1,t=d[2]/l,e=t>.955?PUPIL:t>.86?IRIS.clone().lerp(PUPIL,clamp((t-.86)/.1)*.35):SCLERA;eyes.set([e.r,e.g,e.b],i*3)}}
    // 머리·목 정점(머리카락과 얼굴 계산용)
    const head=[...new Set(B.idx.subarray(B.parts.body[0],B.parts.body[0]+B.parts.body[1]))].filter(i=>B.region.hard[i*6+5]&&P[i*3+1]>nk[1]);
    const arm=new Float32Array(N);for(let i=0;i<N;i++)arm[i]=S[i*6+1]+S[i*6+2];
    return this._c[key]={hair,eyes,low,arm,head:Uint32Array.from(head)};
  }
  draw(){
    const H=this.tall||17,a=this.cam.aspect,f=Math.tan(this.cam.fov*Math.PI/360),d=Math.max((H*.5+1.75)/f,(this.span||8)*.5/(f*a))/this.zoom,cy=H*.5-.75+(this.free?0:(this.zoom-1)*H*.2);
    const dist=this.dist=d+1.5,p=this.pitch;
    for(const b of this.bodies)b.g.rotation.y=-0+this.yaw;
    this.cam.position.set(this.px,cy+this.py+Math.sin(p)*dist,Math.cos(p)*dist);this.cam.lookAt(this.px,cy+this.py-.1,0);
    this.r.render(this.scene,this.cam);this.ondraw?.();
  }
  // 부위 이름표 위치(화면 좌표)
  anchor(x,y,z,body=0){const b=this.bodies[body];if(!b)return null;const v=new Vector3(x,y,z).applyMatrix4(b.g.matrixWorld).project(this.cam);const w=new Vector3(x,0,z).applyMatrix4(b.g.matrixWorld).sub(b.g.position);return[(v.x+1)/2*this.el.clientWidth,(1-v.y)/2*this.el.clientHeight,w.z]}
  dispose(){cancelAnimationFrame(this.raf);this.ro.disconnect();this.scene.environment?.dispose();for(const b of this.bodies)b.geo.forEach(g=>g.dispose());this.r.dispose();this.r.domElement.remove()}
}
