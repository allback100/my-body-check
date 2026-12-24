from PIL import Image,ImageDraw
import sys
im=Image.open('out/logo.png').convert('RGBA');w,h=im.size;n=min(w,h);im=im.crop(((w-n)//2,(h-n)//2,(w+n)//2,(h+n)//2))
bg=Image.new('RGBA',(n,n));d=ImageDraw.Draw(bg)
for y in range(n):
    t=y/n;c=tuple(round(a+(b-a)*t) for a,b in zip((226,247,237),(158,218,194)));d.line([(0,y),(n,y)],fill=c+(255,))
bg.alpha_composite(im);bg.convert('RGB').save('logo-full.png')
m=Image.new('L',(n*3,n*3));ImageDraw.Draw(m).rounded_rectangle((0,0,n*3-1,n*3-1),n*3*.225,fill=255);m=m.resize((n,n),Image.LANCZOS)
o=Image.new('RGBA',(n,n));o.paste(bg,(0,0),m);o.save('logo-round.png')
W=Image.new('RGB',(n+30+200+30+96+30+48+40,n+20),(234,241,238));x=10
for s in (n,200,96,48): q=o.resize((s,s),Image.LANCZOS);W.paste(q,(x,10),q);x+=s+30
W.save('logo-prev.png');print(im.size,W.size)
