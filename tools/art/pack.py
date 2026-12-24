# cell/*.png → 앱 그림(src/img/*.webp). 물건은 정사각형 가운데에, 사람은 발끝과 머리끝을 위아래에 꼭 맞춘다
import os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
D='../../src/img/';tot=0
for f in os.listdir(D): os.remove(D+f)
SQ=dict(muscle='091',fat='092',goal='094',moon='161',dumbbell='140',pushup='142',leg='143',cake='130',heart='131',ruler='132',family='133',trophy='134',
 bday='012',inbody='013',scan='015',bench='020',press='021',squat='022',run='023',walk='024',bike='025',spin='144',tread='145',trash='032',folder='033',compare='034',lock='040',export='041',**{'import':'042'},size='043',home='044',update='045',
 baby='050',measure='051',curve='052',sibs='053',adult='054',parents='055',shoulder='060',balance='063',look='065',face='084',plates='110',cards='112',people='114',athletes='115',before='085')
BIG={'dumbbell':288,'people':320,'athletes':288,'measure':320,'compare':320,'parents':320,'trophy':256}
def save(im,n,q=82):
    global tot
    im.save(D+n+'.webp',quality=q,method=6,alpha_quality=90);tot+=os.path.getsize(D+n+'.webp')
for n,c in SQ.items():
    im=Image.open(f'cell/{c}.png')
    if n=='sibs': im=im.crop((0,0,round(im.width*.72),im.height)) # 오른쪽 그래프는 끝이 잘려 있어 남매만
    im=im.crop(im.getchannel('A').point(lambda v:255 if v>26 else 0).getbbox());w,h=im.size;s=max(w,h);S=s+2*round(s*.015);o=Image.new('RGBA',(S,S));o.paste(im,((S-w)//2,(S-h)//2));z=BIG.get(n,192);save(o.resize((z,z),Image.LANCZOS),n)
for n,c in dict(hellom='163',hellof='103').items():
    im=Image.open(f'cell/{c}.png');im=im.crop((0,0,im.width,round(im.height*.6)));k=330/im.height;save(im.resize((round(im.width*k),330),Image.LANCZOS),n)
# 키 재기에 서는 사람: 그림 높이 480 가운데 위아래 2칸만 비운다
W,H=266,480
for n,c in dict(km1='120',km3='121',km5='122',kf1='123',kf3='124',kf5='125',km8='150',km11='151',km14='152',kf8='153',kf11='154',kf14='155',km17='170',km19='171',dad='172',kf17='173',kf19='174',mom='175').items():
    im=Image.open(f'cell/{c}.png');im=im.crop(im.getchannel('A').point(lambda v:255 if v>90 else 0).getbbox());k=(H-4)/im.height;im=im.resize((round(im.width*k),H-4),Image.LANCZOS);assert im.width<=W,(n,im.width);o=Image.new('RGBA',(W,H));o.paste(im,((W-im.width)//2,2));save(o,n)
# 돌 전 아기: 재는 판에 누운 그림을 옆으로 눕힌다(왼쪽이 발)
im=Image.open('cell/050.png').transpose(Image.FLIP_LEFT_RIGHT).rotate(-40,expand=True,resample=Image.BICUBIC);save(im.crop(im.getchannel('A').point(lambda v:255 if v>90 else 0).getbbox()),'lie',84)
import subprocess;subprocess.run(['python3','icon.py'],check=True)
print('그림',len(os.listdir(D)),'개',round(tot/1024),'KB')
