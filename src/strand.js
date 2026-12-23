// 머리카락 가닥을 그린다: 마디 자리와 색을 그림(텍스처) 두 장에 담아 두고, 화면을 향하는 가는 띠로 한꺼번에 그린다
import{InstancedBufferGeometry,BufferAttribute,Group,Mesh,ShaderMaterial,DataTexture,FloatType,UnsignedByteType,NearestFilter,RGBAFormat,NoColorSpace,DoubleSide,Vector2,Vector3}from'three';
import{PTS,ROWS}from'./fiber.js';

const W=512,HT=Math.ceil(ROWS*PTS/W);
const sheet=(a,type)=>{const L=W*HT*4,d=a.length===L?a:new a.constructor(L);if(d!==a)d.set(a);const t=new DataTexture(d,W,HT,RGBAFormat,type);t.magFilter=t.minFilter=NearestFilter;t.generateMipmaps=false;t.colorSpace=NoColorSpace;t.needsUpdate=true;return t};
// 띠 하나: 마디마다 양쪽 두 점. 모든 가닥이 같이 쓴다
let strip=null;const ribbon=()=>{if(!strip){const p=[],x=[];for(let i=0;i<PTS;i++)p.push(i,-1,0,i,1,0);for(let i=0;i<PTS-1;i++){const a=i*2;x.push(a,a+1,a+2,a+2,a+1,a+3)}strip=[new Float32Array(p),new Uint16Array(x)]}const g=new InstancedBufferGeometry();g.setAttribute('position',new BufferAttribute(strip[0],3));g.setIndex(new BufferAttribute(strip[1],1));g.instanceCount=ROWS;return g};

const VERT=`precision highp float;precision highp int;uniform highp sampler2D posT,colT;uniform vec2 px;uniform vec3 cen;uniform float thinnest;uniform int skip;varying vec4 vC;varying vec3 vT,vN,vW;varying float vK,vA;
ivec2 at(int i){return ivec2(i%${W},i/${W});}
void main(){int k=int(position.x+.5),b=gl_InstanceID*skip*${PTS};vec4 p=texelFetch(posT,at(b+k),0),q=texelFetch(posT,at(b+min(k+1,${PTS-1})),0),o=texelFetch(posT,at(b+max(k-1,0)),0);vC=texelFetch(colT,at(b+k),0);vK=position.x/${PTS-1}.;
vec4 w=modelMatrix*vec4(p.xyz,1.),v=viewMatrix*w,c=projectionMatrix*v,e=projectionMatrix*modelViewMatrix*vec4(q.xyz,1.),f=projectionMatrix*modelViewMatrix*vec4(o.xyz,1.);vW=w.xyz;vT=mat3(modelMatrix)*(q.xyz-o.xyz);vN=mat3(modelMatrix)*(p.xyz-cen);
vec2 d=(e.xy/e.w-f.xy/f.w)*px;d=length(d)>1e-4?normalize(d):vec2(0.,1.);float real=p.w*projectionMatrix[1][1]*px.y*.5/c.w,r=p.w+q.w+o.w>0.?max(real,thinnest):0.;vA=clamp(real/thinnest,0.,1.); // 화소보다 가늘면 굵기는 한 화소로 두고 그만큼 옅게 그린다(그냥 가늘게 그리면 점선처럼 끊긴다)
c.xy+=vec2(-d.y,d.x)*position.y*r/px*2.*c.w;
vec4 near=projectionMatrix*(v+vec4(0.,0.,.025+.08*vC.a,0.));c.z=near.z/near.w*c.w;gl_Position=c;}`;
// 가는 원기둥이 받는 빛(Kajiya-Kay): 결과 직각으로 오는 빛에 가장 밝고, 윤기는 결을 가로지르는 띠로 보인다. 사진 색을 쓰는 앞쪽은 이미 빛이 들어 있어서 조금만 더한다
const FRAG=`precision highp float;varying vec4 vC;varying vec3 vT,vN,vW;varying float vK,vA;
void main(){vec3 T=normalize(vT+1e-6),N=normalize(vN),V=normalize(cameraPosition-vW);float al=vA,lam=.34,sp=0.;
#ifdef SOFT
if(al<.06||al>=.7)discard;
#else
if(al<.7)discard;al=1.;
#endif

vec3 L[4];L[0]=vec3(.3834,.6902,.6135);L[1]=vec3(-.7663,.2873,.5747);L[2]=vec3(-.3153,.6305,-.7094);L[3]=vec3(.5721,.4767,-.6674);vec4 P=vec4(.62,.2,.42,.24);
for(int i=0;i<4;i++){float tl=dot(T,L[i]),w=clamp(dot(N,L[i])*.65+.35,0.,1.);lam+=P[i]*sqrt(max(0.,1.-tl*tl))*w;vec3 h=normalize(L[i]+V);float th=dot(T,h);sp+=P[i]*pow(max(0.,1.-th*th),45.)*w;}
float root=mix(.62,1.,smoothstep(0.,.35,vK));vec3 c=vC.rgb*mix(lam,1.,vC.a*.7)*root+vec3(1.,.96,.9)*sp*(.06+.35*dot(vC.rgb,vec3(.33)))*mix(1.,.35,vC.a);gl_FragColor=vec4(c,al);}`;

/* f: fibers 의 결과, center: 머리 가운데. 돌려주는 값: 그물(mesh) 과, 모양이 바뀔 때 움직일 자리 배열 */
export function strandMesh(f,center){
  const pos=sheet(f.pos,FloatType),col=sheet(f.col,UnsignedByteType),uniforms={posT:{value:pos},colT:{value:col},px:{value:new Vector2(1,1)},cen:{value:new Vector3(...center)},thinnest:{value:.5},skip:{value:1}},g=ribbon(),mesh=new Group();
  // 두 번에 나눠 그린다: 굵은 부분을 먼저 또렷하게, 화소보다 가는 끝은 그 위에 옅게. 한 번에 그리면 옅은 가닥이 뒤에 올 진한 가닥을 막아 하얀 선이 생긴다
  const ms=[0,1].map(i=>{const m=new ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,side:DoubleSide,transparent:true,depthWrite:!i,uniforms,defines:i?{SOFT:1}:{}}),q=new Mesh(g,m);q.frustumCulled=false;q.renderOrder=3+i;mesh.add(q);return m});
  // 화면에 작게 보일 때(전신)는 가닥을 줄이고 조금 굵게 그린다. u: 3D 한 칸이 화면에서 몇 화소인지
  const fit=(w,h,u)=>{uniforms.px.value.set(w,h);const s=u>150?1:2;uniforms.skip.value=s;g.instanceCount=Math.floor(ROWS/s)};
  return{mesh,fit,move:{get array(){return pos.image.data},set array(v){pos.image.data=v},set needsUpdate(v){pos.needsUpdate=true}},dispose(){pos.dispose();col.dispose();for(const m of ms)m.dispose();g.dispose()}};
}
