// three.js 무대: 체형 메시 표시, 시점 전환, 부위 색칠
import{Scene,PerspectiveCamera,WebGLRenderer,BufferGeometry,BufferAttribute,Mesh,MeshStandardMaterial,MeshBasicMaterial,HemisphereLight,DirectionalLight,Group,CircleGeometry,SphereGeometry,CanvasTexture,Color,SRGBColorSpace,Vector3,ACESFilmicToneMapping}from'three';
import{lowerArms,clamp,normals}from'./mesh.js';

const SKIN=new Color('#c69c82'),WEAR={light:new Color('#27333f'),dark:new Color('#586873')},HAIR=new Color('#2b2421'),EYE=new Color('#efeae4');
const lin=h=>new Color(h);

export class Stage{
  constructor(el,B){
    this.el=el;this.B=B;this.scene=new Scene();this.cam=new PerspectiveCamera(26,1,1,200);
    const r=this.r=new WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
    r.setPixelRatio(Math.min(devicePixelRatio||1,2));r.toneMapping=ACESFilmicToneMapping;r.toneMappingExposure=1.05;el.prepend(r.domElement);
    r.domElement.setAttribute('aria-hidden','true');
    this.scene.add(new HemisphereLight('#ffffff','#8d979f',1.5));
    const k=new DirectionalLight('#fff4e8',2.5);k.position.set(5,9,8);const f=new DirectionalLight('#dbe8f5',.9);f.position.set(-8,4,5);const b=new DirectionalLight('#ffffff',1.5);b.position.set(-3,7,-9);
    this.rig=new Group();this.rig.add(k,f,b);this.scene.add(this.rig);
    this.bodies=[];this.yaw=.35;this.pitch=.04;this.toYaw=this.yaw;this.zoom=1;this.dirty=true;
    this.mat=new MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:0});
    this.wear=new MeshStandardMaterial({vertexColors:true,roughness:.9,metalness:0});
    for(const m of[this.mat,this.wear])m.onBeforeCompile=h=>{h.vertexShader='attribute float cut;varying float vCut;\n'+h.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCut=cut;');h.fragmentShader='varying float vCut;\n'+h.fragmentShader.replace('void main() {','void main() {\nif(vCut<0.0)discard;')};
    const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,6,64,64,62);g.addColorStop(0,'rgba(20,30,38,.42)');g.addColorStop(1,'rgba(20,30,38,0)');x.fillStyle=g;x.fillRect(0,0,128,128);
    this.shadow=new MeshBasicMaterial({map:new CanvasTexture(c),transparent:true,depthWrite:false});
    this.bind();new ResizeObserver(()=>this.size()).observe(el);this.size();
    const loop=()=>{this.raf=requestAnimationFrame(loop);const d=this.toYaw-this.yaw;if(Math.abs(d)>.002){this.yaw+=d*.16;this.dirty=true}else this.yaw=this.toYaw;if(this.dirty){this.dirty=false;this.draw()}};loop();
  }
  // 어두운 배경에서는 옷을 밝게 해서 몸의 윤곽이 보이게 한다
  theme(t){this.wearColor=WEAR[t];this.shadow.color.set(t==='dark'?'#000':'#fff')}
  size(){const w=this.el.clientWidth,h=this.el.clientHeight;if(!w||!h)return;this.r.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();this.dirty=true}
  bind(){
    const c=this.r.domElement,pt=new Map();let pinch=0;c.style.touchAction='pan-y';
    c.addEventListener('pointerdown',e=>{pt.set(e.pointerId,[e.clientX,e.clientY]);c.setPointerCapture(e.pointerId);this.onturn?.()});
    const up=e=>{pt.delete(e.pointerId);pinch=0};c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);
    c.addEventListener('pointermove',e=>{const p=pt.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];pt.set(e.pointerId,[e.clientX,e.clientY]);
      if(pt.size===2){const[a,b]=[...pt.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)this.zoom=clamp(this.zoom*d/pinch,1,2.4);pinch=d}
      else{this.yaw+=dx*.011;this.toYaw=this.yaw;if(e.pointerType==='mouse')this.pitch=clamp(this.pitch+dy*.004,-.15,.5)}this.dirty=true});
    c.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();this.zoom=clamp(this.zoom*Math.exp(-e.deltaY*.004),1,2.4);this.dirty=true},{passive:false});
  }
  view(a){const t=Math.PI*2;let d=(a-this.yaw)%t;if(d>Math.PI)d-=t;if(d<-Math.PI)d+=t;this.toYaw=this.yaw+d;if(matchMedia('(prefers-reduced-motion: reduce)').matches)this.yaw=this.toYaw;this.dirty=true}
  // list: [{P, minor, paint:[6색]|null, dim}]
  set(list){
    for(const b of this.bodies){this.scene.remove(b.g);b.geo.forEach(g=>g.dispose())}
    this.bodies=list.map((o,i)=>{const b=this.make(o);this.scene.add(b.g);return b});
    // 팔 폭에 맞춰 두 몸 사이를 벌리고 전체를 가운데 둔다
    const w=this.bodies.map(b=>Math.max(3.5,b.half+.3)),sum=w.reduce((a,b)=>a+b*2,0);let x=-sum/2;
    this.bodies.forEach((b,i)=>{b.g.position.x=x+w[i];x+=w[i]*2});
    this.span=list.length>1?sum*1.1:8;this.tall=Math.max(...list.map(o=>o.top||17));this.dirty=true;
  }
  make({P,minor,paint,arms,female}){
    const B=this.B,{idx,parts,N,region}=B;P=lowerArms(B,P.slice(),arms??31);
    let y0=1e9,y1=-1e9,half=0;for(let i=parts.body[0];i<parts.body[0]+parts.body[1];i++){const y=P[idx[i]*3+1];y0=Math.min(y0,y);y1=Math.max(y1,y);half=Math.max(half,Math.abs(P[idx[i]*3]))}
    for(let i=0;i<N;i++)P[i*3+1]-=y0;
    const cover=this.cover(minor);{const n=normals(B,P);for(let i=0;i<N;i++){const h=cover.hair[i]*(female?.16:.1);if(h)for(let k=0;k<3;k++)P[i*3+k]+=n[i*3+k]*h}}
    const col=new Float32Array(N*3),C=region.color,tmp=new Color();
    const pc=paint&&paint.map(h=>h?lin(h):SKIN);
    for(let i=0;i<N;i++){tmp.copy(SKIN).lerp(HAIR,cover.hair[i]);
      if(pc){let r=0,g=0,b=0,s=0;for(let k=0;k<6;k++){const w=C[i*6+k]**2;r+=pc[k].r*w;g+=pc[k].g*w;b+=pc[k].b*w;s+=w}tmp.setRGB(r/s,g/s,b/s).lerp(HAIR,cover.hair[i])}
      col.set([tmp.r,tmp.g,tmp.b],i*3)}
    const wc=new Float32Array(N*3);for(let i=0;i<N;i++){if(pc)tmp.setRGB(col[i*3]*.78,col[i*3+1]*.78,col[i*3+2]*.78);else tmp.copy(this.wearColor||WEAR.light);wc.set([tmp.r,tmp.g,tmp.b],i*3)}
    const flat=c=>{const a=new Float32Array(N*3);for(let i=0;i<N;i++)a.set([c.r,c.g,c.b],i*3);return a};
    const geo=(index,color,cut)=>{const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(P,3));g.setAttribute('color',new BufferAttribute(color,3));g.setAttribute('cut',new BufferAttribute(cut,1));g.setIndex(new BufferAttribute(index,1));g.computeVertexNormals();return g};
    const on=new Float32Array(N).fill(1);
    const sl=k=>idx.subarray(parts[k][0],parts[k][0]+parts[k][1]);
    const gs=[geo(sl('body'),col,cover.body),geo(sl('tights'),wc,cover.wear),geo(new Uint16Array([...sl('eyeL'),...sl('eyeR')]),cover.eyes,on)];
    const g=new Group();g.add(new Mesh(gs[0],this.mat),new Mesh(gs[1],this.wear),new Mesh(gs[2],this.mat));
    if(female){const i=cover.bun,r=.5,m=new SphereGeometry(r,20,14);gs.push(m);const b=new Mesh(m,this.hairMat??=new MeshStandardMaterial({color:HAIR,roughness:.85}));b.position.set(0,P[i*3+1]+.1,P[i*3+2]-.22);b.scale.set(1.05,.95,.85);g.add(b)}
    const sh=new Mesh(new CircleGeometry(4.2,40),this.shadow);sh.rotation.x=-Math.PI/2;sh.position.y=.02;sh.scale.y=.75;g.add(sh);
    const jc=n=>{const a=B.joints[n],c=[0,0,0];for(const i of a)for(let k=0;k<3;k++)c[k]+=P[i*3+k]/a.length;return c};
    const el=jc('l-elbow'),er=jc('r-elbow'),kl=jc('l-knee'),kr=jc('r-knee'),pv=jc('pelvis'),nk=jc('neck');
    // 부위 이름표가 붙는 자리
    const at={la:[el[0]+1.3,el[1],el[2]],ra:[er[0]-1.3,er[1],er[2]],ll:[kl[0]+1.6,kl[1]+.6,kl[2]],rl:[kr[0]-1.6,kr[1]+.6,kr[2]],tr:[0,(pv[1]+nk[1])/2+.4,1.2]};
    return{g,geo:gs,top:y1-y0,half,at}
  }
  // 옷 경계까지의 거리(+면 옷 안쪽). 성인: 반팔+반바지, 미성년: 긴팔 티셔츠+긴바지
  cover(minor){
    const key=minor?'m':'a';this._c??={};if(this._c[key])return this._c[key];
    const B=this.B,{N,base:P,region:{J,skin:S}}=B,hip=J['l-upper-leg'][1],knee=J['l-knee'][1],ank=J['l-ankle'][1],sh=J['l-shoulder'],w=J['l-hand'],nk=J.neck;
    const wear=new Float32Array(N),body=new Float32Array(N),hair=new Float32Array(N);let top=-1e9;
    for(let i=0;i<N;i++)top=Math.max(top,P[i*3+1]);top=Math.min(top,J.head[1]+2);
    let crown=-1e9;for(let i=B.parts.body[0];i<B.parts.body[0]+B.parts.body[1];i++)crown=Math.max(crown,P[B.idx[i]*3+1]);
    for(let i=0;i<N;i++){const x=P[i*3],y=P[i*3+1],z=P[i*3+2],ax=Math.abs(x),arm=S[i*6+1]+S[i*6+2];
      const R=minor?.95:1.22,ny=nk[1]+.05,nz=nk[2]+.25;let f=Math.hypot(ax*.92,y-ny,(z-nz)*.8)-R; // 둥근 목선
      if(y>ny+.1)f=Math.min(f,-.2);
      if(minor){f=Math.min(f,y-(ank+.55));if(arm>.5){const t=((ax-sh[0])*(w[0]-sh[0])+(y-sh[1])*(w[1]-sh[1]))/((w[0]-sh[0])**2+(w[1]-sh[1])**2);f=Math.min(f,(.9-t)*4)}}
      else{f=Math.min(f,y-(hip-(hip-knee)*.5));if(arm>.3){const e=J['l-elbow'],t=((ax-sh[0])*(e[0]-sh[0])+(y-sh[1])*(e[1]-sh[1]))/((e[0]-sh[0])**2+(e[1]-sh[1])**2);f=Math.min(f,(.42-t)*2.6)}}
      wear[i]=f;body[i]=.4-f;
      // 머리카락 영역: 이마선은 높고 뒤통수로 갈수록 낮아진다
      const h=crown-y,line=z>J.head[2]?.62+Math.max(0,.75-(z-J.head[2]))*.75:1.2+Math.min(1,(J.head[2]-z))*.75;
      hair[i]=clamp((line-h)/.14+.5)*(y>nk[1]+.5&&B.region.hard[i*6+5]?1:0)}
    // 눈: 앞쪽 가운데만 어둡게
    const eyes=new Float32Array(N*3);for(const k of['eyeL','eyeR']){const a=[...new Set(B.idx.subarray(B.parts[k][0],B.parts[k][0]+B.parts[k][1]))],c=[0,1,2].map(q=>a.reduce((s,i)=>s+P[i*3+q]/a.length,0));
      for(const i of a){const d=[0,1,2].map(q=>P[i*3+q]-c[q]),l=Math.hypot(...d)||1,e=d[2]/l>.8?HAIR:EYE;eyes.set([e.r,e.g,e.b],i*3)}}
    // 묶은 머리 위치: 뒤통수에서 가장 튀어나온 점
    let bun=0,bz=1e9;for(let i=B.parts.body[0];i<B.parts.body[0]+B.parts.body[1];i++){const v=B.idx[i],d=crown-P[v*3+1];if(Math.abs(P[v*3])<.15&&d>.8&&d<1.1&&P[v*3+2]<bz){bz=P[v*3+2];bun=v}}
    return this._c[key]={wear,body,hair,eyes,bun};
  }
  draw(){
    const H=this.tall||17,a=this.cam.aspect,f=Math.tan(this.cam.fov*Math.PI/360),d=Math.max((H*.5+1.75)/f,(this.span||8)*.5/(f*a))/this.zoom,cy=H*.5-.75+(this.zoom-1)*H*.2;
    const dist=d+1.5,p=this.pitch;
    for(const b of this.bodies)b.g.rotation.y=-0+this.yaw;
    this.cam.position.set(0,cy+Math.sin(p)*dist,Math.cos(p)*dist);this.cam.lookAt(0,cy-.1,0);
    this.r.render(this.scene,this.cam);this.ondraw?.();
  }
  // 부위 이름표 위치(화면 좌표)
  anchor(x,y,z,body=0){const b=this.bodies[body];if(!b)return null;const v=new Vector3(x,y,z).applyMatrix4(b.g.matrixWorld).project(this.cam);const w=new Vector3(x,0,z).applyMatrix4(b.g.matrixWorld).sub(b.g.position);return[(v.x+1)/2*this.el.clientWidth,(1-v.y)/2*this.el.clientHeight,w.z]}
}
