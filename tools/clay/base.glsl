#version 300 es
precision highp float;precision highp int;
uniform vec2 R;uniform vec2 T;uniform float YAW,PITCH,ZOOM,FLOOR,SHADOW;uniform vec3 CEN;
out vec4 o;
#define PI 3.14159265
vec3 H(int h){vec3 c=vec3(float((h>>16)&255),float((h>>8)&255),float(h&255))/255.;return pow(c,vec3(2.2));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float dot2(vec2 v){return dot(v,v);}float dot2(vec3 v){return dot(v,v);}
float sph(vec3 p,float r){return length(p)-r;}
float ell(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/max(b,1e-4);}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))-r;}
float cone(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 ba=b-a;float l2=dot(ba,ba),rr=r1-r2,a2=l2-rr*rr,il2=1./l2;vec3 pa=p-a;float y=dot(pa,ba),z=y-l2,x2=dot2(pa*l2-ba*y),y2=y*y*l2,z2=z*z*l2,k=sign(rr)*rr*rr*x2;if(sign(z)*a2*z2>k)return sqrt(x2+z2)*il2-r2;if(sign(y)*a2*y2<k)return sqrt(x2+y2)*il2-r1;return(sqrt(x2*a2*il2)+y*rr)*il2-r1;}
float cyl(vec3 p,float r,float h,float e){vec2 d=vec2(length(p.xz)-r+e,abs(p.y)-h+e);return min(max(d.x,d.y),0.)+length(max(d,0.))-e;} // 세로 원기둥
float tor(vec3 p,float r,float t){return length(vec2(length(p.xy)-r,p.z))-t;}
// 웃는 입: 아래쪽 반원 고리
float smile(vec3 p,float r,float a,float t){p.x=abs(p.x);vec2 sc=vec2(sin(a),cos(a));vec2 q=vec2(p.x,-p.y);float k=(sc.y*q.x>sc.x*q.y)?dot(q,sc):length(q);return sqrt(max(dot(p,p)+r*r-2.*r*k,0.))-t;}
float heart2(vec2 p){p.x=abs(p.x);if(p.y+p.x>1.)return sqrt(dot2(p-vec2(.25,.75)))-sqrt(2.)/4.;return sqrt(min(dot2(p-vec2(0.,1.)),dot2(p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y);}
float puff(float d2,float z,float r){return length(vec2(max(d2+r,0.),z))-r;} // 납작한 모양을 통통하게
float heart(vec3 p,float s,float r){return puff(heart2(p.xy/s+vec2(0.,.55))*s,p.z,r);}
vec4 U(vec4 a,vec4 b){return a.x<b.x?a:b;}
vec4 S(vec4 a,vec4 b,float k){float h=clamp(.5+.5*(b.x-a.x)/k,0.,1.);return vec4(mix(b.x,a.x,h)-k*h*(1.-h),mix(b.yzw,a.yzw,smoothstep(.3,.7,h)));}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
vec4 C(float d,int h){return vec4(d,H(h));}
//MAP
vec3 nor(vec3 p){const vec2 e=vec2(1,-1)*.0012;return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);}
float shadow(vec3 p,vec3 l){float r=1.,t=.03;for(int i=0;i<34;i++){float h=map(p+l*t).x;r=min(r,7.*h/t);t+=clamp(h,.025,.22);if(r<.004||t>4.)break;}r=clamp(r,0.,1.);return r*r*(3.-2.*r);}
float occ(vec3 p,vec3 n){float a=0.,s=1.;for(int i=1;i<=5;i++){float h=.075*float(i);a+=(h-map(p+n*h).x)*s;s*=.72;}return clamp(1.-1.15*a,0.,1.);}
void main(){vec2 uv=(gl_FragCoord.xy+T-.5*R)/R.y;
 vec3 fw=vec3(0,0,-1),up=vec3(0,1,0),rt=vec3(1,0,0);fw.yz=rot(PITCH)*fw.yz;up.yz=rot(PITCH)*up.yz;fw.xz=rot(YAW)*fw.xz;up.xz=rot(YAW)*up.xz;rt.xz=rot(YAW)*rt.xz;
 float D=9.;vec3 ro=CEN-fw*D,rd=normalize(fw+(uv.x*rt+uv.y*up)*ZOOM/D);
 float t=D-3.2;bool hit=false;vec4 m;for(int i=0;i<110;i++){m=map(ro+rd*t);if(m.x<.0009){hit=true;break;}t+=m.x*.86;if(t>D+3.6)break;}
 vec3 L=normalize(-.50*rt+.92*up-.95*fw),col=vec3(0);float al=0.;
 if(hit){vec3 p=ro+rd*t,n=nor(p),v=-rd,c=m.yzw;float nl=dot(n,L),sh=shadow(p+n*.012,L),w=clamp((nl+.42)/1.42,0.,1.);w*=mix(.42,1.,sh);float ao=occ(p,n),sk=.5+.5*dot(n,up);
  vec3 warm=vec3(1.06,1.,.93),cool=vec3(.80,.90,1.);
  col=c*(warm*w*1.12+cool*sk*ao*.44+vec3(1.,.86,.74)*(1.-sk)*ao*.24);
  col+=c*c*(1.-w)*.16*ao; // 그늘에서도 색이 살아 있게
  vec3 h=normalize(L+v);col+=vec3(1.,.99,.96)*(pow(max(dot(n,h),0.),26.)*.13+pow(max(dot(n,h),0.),160.)*.16)*sh;
  col+=vec3(1.)*pow(1.-max(dot(n,v),0.),3.5)*.13*ao;al=1.;
  col=col/(1.+.10*max(max(col.r,col.g),col.b));}
 else if(SHADOW>0.&&rd.y<-.001){float k=(FLOOR-ro.y)/rd.y;vec3 p=ro+rd*k;float d=map(p+vec3(0,.02,0)).x;float s=shadow(p+vec3(0,.02,0),normalize(vec3(-.25,1.,.12)));al=(1.-s)*.20*SHADOW*smoothstep(1.7,.4,length(p.xz-CEN.xz))+.16*SHADOW*exp(-d*9.);al*=smoothstep(.5,.36,abs(uv.x)*R.y/R.x)*smoothstep(.5,.40,-uv.y);col=pow(vec3(.10,.24,.20),vec3(2.2));}
 o=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),al);}
