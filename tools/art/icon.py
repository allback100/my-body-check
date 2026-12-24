# src/07.webp(앱 아이콘 그림) → 앱 정보·브라우저 탭 그림과 android-app/assets 아이콘
import os,numpy as np
os.chdir(os.path.dirname(os.path.abspath(__file__)))
from PIL import Image,ImageDraw
from scipy import ndimage as N
A='../../android-app/assets/';D='../../src/img/'
im=Image.open('src/07.webp').convert('RGB');n=im.width;a=np.array(im).astype(np.float32)
# 둥근 모서리 밖의 흰 자리를 안쪽 초록으로 채운다
yy,xx=np.mgrid[0:n,0:n];r=n*.262;dx=np.maximum(0,np.maximum(r-xx,xx-(n-1-r)));dy=np.maximum(0,np.maximum(r-yy,yy-(n-1-r)));out=np.hypot(dx,dy)>r-4
out|=(xx<4)|(yy<4)|(xx>n-5)|(yy>n-5)
_,ix=N.distance_transform_edt(out,return_indices=True);f=a[ix[0],ix[1]];b=np.dstack([N.gaussian_filter(f[...,c],14) for c in range(3)]);t=np.clip(N.gaussian_filter(out.astype(np.float32),3)*2,0,1)[...,None];full=np.where(out[...,None],b,f*(1-t)+b*t)
F=Image.fromarray(full.round().clip(0,255).astype(np.uint8))
def rnd(s):
    m=Image.new('L',(s*4,s*4));ImageDraw.Draw(m).rounded_rectangle((0,0,s*4-1,s*4-1),s*4*.225,fill=255);o=F.resize((s,s),Image.LANCZOS).convert('RGBA');o.putalpha(m.resize((s,s),Image.LANCZOS));return o
rnd(192).save(D+'logo.webp',quality=88,method=6);rnd(64).save(D+'fav.png',optimize=True);rnd(48).save(A+'favicon.png',optimize=True)
F.resize((1024,1024),Image.LANCZOS).save(A+'icon.png',optimize=True)
# 안드로이드는 가운데 2/3만 보여 준다. 그림을 그 안에 두고 바깥은 초록을 이어 그린다
z=728;p=(1024-z)//2;g=np.array(F.resize((z,z),Image.LANCZOS)).astype(np.float32);pad=lambda m:np.pad(g,((p,p),(p,p),(0,0)),mode=m)
# 바탕은 그림의 초록만 골라 매끄러운 면으로 맞춘다(2차식)
q=F.resize((128,128),Image.LANCZOS);c=np.array(q).astype(np.float32);v,u=np.mgrid[0:128,0:128]/127*(z/1024)+p/1024;M=lambda u,v:np.stack([np.ones_like(u),u,v,u*u,u*v,v*v],-1)
ok=(c.max(2)-c.min(2)>90)&(c[...,1]>c[...,0]+40)&(c[...,1]>150);co=np.linalg.lstsq(M(u[ok],v[ok]),c[ok],rcond=None)[0];V,U=np.mgrid[0:1024,0:1024]/1023;K=lambda x:p/1024+(1-2*p/1024)*x;s=N.gaussian_filter(M(U.clip(K(0),K(1)),V.clip(K(0),K(1)))@co,(20,20,0))
w=np.pad(np.zeros((z,z)),p,constant_values=1);t=np.clip(N.gaussian_filter(w,24)*2,0,1)[...,None];e=pad('edge')*(1-t)+s*t
Image.fromarray(e.round().clip(0,255).astype(np.uint8)).save(A+'android-icon-foreground.png',optimize=True)
Image.fromarray(s.round().clip(0,255).astype(np.uint8)).save(A+'android-icon-background.png',optimize=True)
# 한 색 아이콘: 몸은 옅게, 하트는 진하게, 체크는 비운다
g=np.pad(g,((p,p),(p,p),(0,0)));sat=g.max(2)-g.min(2);red=np.clip((g[...,0]-g[...,1]-60)/40,0,1);wh=np.clip((60-sat)/25,0,1)*(g.min(2)>120);lab,m=N.label(wh>.5);sz=N.sum(wh>.5,lab,range(1,m+1));body=lab==1+int(np.argmax(sz));body=N.binary_fill_holes(body);wh=wh*N.binary_dilation(body,iterations=2)
heart=N.binary_fill_holes(red>.5);hole=np.clip((95-sat)/30,0,1)*N.binary_erosion(heart,iterations=3);lab,m=N.label(hole>.4);sz=N.sum(hole>.4,lab,range(1,m+1));hole=hole*N.binary_dilation(lab==1+int(np.argmax(sz)),iterations=2);al=np.where(heart,255*(1-hole),wh*120);o=np.zeros((1024,1024,4),np.uint8);o[...,:3]=255;o[...,3]=al.clip(0,255);Image.fromarray(o,'RGBA').save(A+'android-icon-monochrome.png',optimize=True)
s=Image.new('RGBA',(1024,1024));s.paste(rnd(700),(162,162),rnd(700));s.save(A+'splash-icon.png',optimize=True)
