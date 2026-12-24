# 알통과 심장 그림(cell/091, cell/131) → 앱 정보·브라우저 탭 그림과 android-app/assets 아이콘
import os,numpy as np
os.chdir(os.path.dirname(os.path.abspath(__file__)))
from PIL import Image,ImageDraw,ImageFilter
A='../../android-app/assets/';D='../../src/img/';N=1024
def cell(n,w):
    i=Image.open(f'cell/{n}.png').convert('RGBA');i=i.crop(i.getbbox());return i.resize((w,round(i.height*w/i.width)),Image.LANCZOS)
# 바탕: 왼쪽 위가 밝은 초록
yy,xx=np.mgrid[0:N,0:N]/(N-1);d=np.clip(np.hypot(xx-.3,yy-.2)/1.0,0,1);c=np.array([(143,232,196),(47,179,137),(21,122,90)],np.float32)
bg=np.stack([np.interp(d,[0,.55,1],c[:,k]) for k in range(3)],-1);BG=Image.fromarray(bg.round().astype(np.uint8)).convert('RGBA')
# 그림: 1024 칸에 알통과 심장
F=Image.new('RGBA',(N,N))
arm=cell('091',820)
# 원본 그림 아래에 남은 회색 바닥 그림자를 지운다
a=np.array(arm);rgb=a[...,:3].astype(int);low=np.arange(a.shape[0])[:,None]>a.shape[0]*.86;gray=(rgb.max(2)-rgb.min(2)<45);a[...,3]=np.where(low&gray,0,a[...,3]);a[int(a.shape[0]*.87):,:int(a.shape[1]*.6),3]=0;arm=Image.fromarray(a,'RGBA');F.alpha_composite(arm,((N-arm.width)//2-6,116))
h=cell('131',340).rotate(8,Image.BICUBIC,expand=True);F.alpha_composite(h,(600,584))
def shadow(f):
    a=f.getchannel('A').filter(ImageFilter.GaussianBlur(28)).point(lambda v:v*80//255);s=Image.new('RGBA',(N,N),(0,40,30,0));m=Image.new('L',(N,N));m.paste(a,(0,28));s.putalpha(m);s.alpha_composite(f);return s
full=BG.copy();full.alpha_composite(shadow(F));FULL=full.convert('RGB')
def rnd(s):
    m=Image.new('L',(s*4,s*4));ImageDraw.Draw(m).rounded_rectangle((0,0,s*4-1,s*4-1),s*4*.225,fill=255);o=FULL.resize((s,s),Image.LANCZOS).convert('RGBA');o.putalpha(m.resize((s,s),Image.LANCZOS));return o
rnd(192).save(D+'logo.webp',quality=88,method=6);rnd(64).save(D+'fav.png',optimize=True);rnd(48).save(A+'favicon.png',optimize=True)
FULL.save(A+'icon.png',optimize=True)
# 안드로이드는 가운데 2/3만 보여 준다. 그림을 그 안(72%)에 둔다
z=610;p=(N-z)//2;S=Image.new('RGBA',(N,N));S.alpha_composite(F.resize((z,z),Image.LANCZOS),(p,p))
shadow(S).save(A+'android-icon-foreground.png',optimize=True);BG.convert('RGB').save(A+'android-icon-background.png',optimize=True)
# 한 색 아이콘: 알통은 옅게, 심장은 진하게
al=np.array(S).astype(np.float32);red=np.clip((al[...,0]-al[...,1]-70)/40,0,1);o=np.zeros((N,N,4),np.uint8);o[...,:3]=255;o[...,3]=(al[...,3]*(.45+.55*red)).clip(0,255);Image.fromarray(o,'RGBA').save(A+'android-icon-monochrome.png',optimize=True)
s=Image.new('RGBA',(N,N));r=rnd(700);s.paste(r,(162,162),r);s.save(A+'splash-icon.png',optimize=True)
