# out/*.png → 앱 그림(webp). 물건 그림은 여백을 잘라 가운데 맞추고, 사람 그림은 자리를 그대로 둔다
import os,sys
os.chdir(os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
D='../../src/img/';tot=0
small='sheet muscle fat scale goal chart camera dumbbell shoe pushup cake heart leg cal backup moon bike'.split()
big='ruler family hello trophy'.split()
for n in small+big:
    im=Image.open(f'out/{n}.png').convert('RGBA');a=im.getchannel('A').point(lambda v:255 if v>26 else 0);x0,y0,x1,y1=a.getbbox();w,h=x1-x0,y1-y0
    if n in small:
        s=max(w,h);p=round(s*.03);S=s+2*p;c=Image.new('RGBA',(S,S));c.paste(im.crop((x0,y0,x1,y1)),((S-w)//2,(S-h)//2));c=c.resize((192,192),Image.LANCZOS)
    else: c=im.crop((max(0,x0-4),max(0,y0-4),min(im.width,x1+4),min(im.height,y1+4)));k=min(1,400/max(c.size));c=c.resize((round(c.width*k),round(c.height*k)),Image.LANCZOS)
    c.save(D+n+'.webp',quality=84,method=6,alpha_quality=90);tot+=os.path.getsize(D+n+'.webp')
for s in'MF':
    for a in(1,3,5,7,9,12,15,18):
        im=Image.open(f'out/k{s}{a}.png').convert('RGBA');im.save(D+f'k{s.lower()}{a}.webp',quality=82,method=6,alpha_quality=88);tot+=os.path.getsize(D+f'k{s.lower()}{a}.webp')
for n in('mom','dad'):
    Image.open(f'out/{n}.png').convert('RGBA').save(D+n+'.webp',quality=82,method=6,alpha_quality=88);tot+=os.path.getsize(D+n+'.webp')
# 앱 아이콘: 앱 정보에 쓰는 그림과 브라우저 탭 그림
import subprocess;subprocess.run(['python3','logo.py'],check=True,stdout=subprocess.DEVNULL)
o=Image.open('logo-round.png');o.resize((144,144),Image.LANCZOS).save(D+'logo.webp',quality=88,method=6,alpha_quality=90);o.resize((64,64),Image.LANCZOS).save(D+'fav.png',optimize=True);tot+=os.path.getsize(D+'logo.webp')+os.path.getsize(D+'fav.png')
print('모두',round(tot/1024),'KB')
