# out/logo.png, out/logowide.png(1024) → android-app/assets 아이콘
import os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
from PIL import Image,ImageDraw
A='../../android-app/assets/';N=1024
def bg(n):
    b=Image.new('RGB',(n,n));d=ImageDraw.Draw(b)
    for y in range(n):
        t=y/n;d.line([(0,y),(n,y)],fill=tuple(round(a+(c-a)*t) for a,c in zip((226,247,237),(158,218,194))))
    return b
logo=Image.open('out/logo.png').convert('RGBA').resize((N,N),Image.LANCZOS);wide=Image.open('out/logowide.png').convert('RGBA').resize((N,N),Image.LANCZOS)
i=bg(N);i.paste(logo,(0,0),logo);i.save(A+'icon.png',optimize=True)
bg(N).save(A+'android-icon-background.png',optimize=True);wide.save(A+'android-icon-foreground.png',optimize=True)
# 한 색 아이콘: 사람은 옅게, 하트는 진하게, 체크는 비운다
red=Image.new('L',(N,N));q=wide.load();o=red.load()
for y in range(N//2-40,N):
    for x in range(int(N*.44),N):
        r,g,b,a=q[x,y]
        if a>128 and r-g>75 and r>120: o[x,y]=255
out=red.copy();ImageDraw.floodfill(out,(0,0),128);o=red.load();f=out.load();m=wide.getchannel('A').point(lambda v:v//2);w=m.load()
for y in range(N):
    for x in range(N):
        if f[x,y]!=128: w[x,y]=255 if o[x,y] or y<N*.62 else 0
w=Image.new('RGBA',(N,N),(255,255,255,0));w.putalpha(m);w.save(A+'android-icon-monochrome.png',optimize=True)
r=i.resize((700,700),Image.LANCZOS);k=Image.new('L',(2100,2100));ImageDraw.Draw(k).rounded_rectangle((0,0,2099,2099),470,fill=255);k=k.resize((700,700),Image.LANCZOS)
s=Image.new('RGBA',(N,N));s.paste(r,(162,162),k);s.save(A+'splash-icon.png',optimize=True)
Image.open('../../src/img/fav.png').convert('RGBA').resize((48,48),Image.LANCZOS).save(A+'favicon.png',optimize=True)
