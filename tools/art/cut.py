# 3x2 그림판 → 칸마다 하나씩. 번짐(옅은 투명도)과 흰 테두리를 없앤다
import os,numpy as np
os.chdir(os.path.dirname(os.path.abspath(__file__)));os.makedirs('cell',exist_ok=True)
from PIL import Image
from scipy import ndimage as N
def one(n):
    im=np.array(Image.open(f'src/{n:02d}.webp').convert('RGBA')).astype(np.float32);rgb=im[...,:3];a=im[...,3]
    if n==2:
        # 바탕이 덜 지워진 판: 흰 정도와 투명도를 같이 본다
        w=rgb.min(2);sat=rgb.max(2)-w
        k=np.clip((a-214)/(243-214),0,1);k=np.where((w>232)&(sat<14)&(a<246),0,k)
        k=N.gaussian_filter(k,.7)
    else: k=np.clip((a-110)/(238-110),0,1)
    k=k*k*(3-2*k)*.35+k*.65
    # 흰 바탕이 섞인 가장자리 색 되돌리기
    kk=np.clip(k,.25,1)[...,None];c=np.clip((rgb-255*(1-kk))/kk,0,255)
    # 가장자리는 안쪽 색을 끌어와 쓴다
    solid=k>.96;d,ix=N.distance_transform_edt(~solid,return_indices=True);near=rgb[ix[0],ix[1]];t=np.clip(d/2.5,0,1)[...,None];c=np.where(solid[...,None],rgb,c*(1-t)+near*t)
    lab,m=N.label(k>.3,structure=np.ones((3,3)));sz=N.sum(k>.3,lab,range(1,m+1));cm=N.center_of_mass(k>.3,lab,range(1,m+1))
    H,W=k.shape;ch,cw=H/2,W/3;own=np.zeros(m+1,int)-1
    for i in range(m):
        if sz[i]<60: continue
        own[i+1]=int(cm[i][0]//ch)*3+int(cm[i][1]//cw)
    _,jx=N.distance_transform_edt(own[lab]<0,return_indices=True);o=own[lab][jx[0],jx[1]];dist,_=N.distance_transform_edt(own[lab]<0,return_indices=True)
    for q in range(6):
        al=np.where((o==q)&(dist<5),k,0);ys,xs=np.where(al>.05);y0,y1,x0,x1=max(0,ys.min()-2),min(H,ys.max()+3),max(0,xs.min()-2),min(W,xs.max()+3)
        out=np.dstack([c,al*255])[y0:y1,x0:x1];Image.fromarray(out.round().astype(np.uint8),'RGBA').save(f'cell/{n:02d}{q}.png')
from multiprocessing import Pool
if __name__=='__main__':
    L=[n for n in range(1,18) if n!=7];Pool(4).map(one,L)
