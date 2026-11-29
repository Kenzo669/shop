import numpy as np, os
from PIL import Image, ImageFilter, ImageOps, ImageEnhance
from rembg import remove, new_session
W,H=800,600
rng=np.random.default_rng(7)
def background():
    y,x=np.mgrid[0:H,0:W].astype(np.float32)
    base=np.array([30,28,26],np.float32)
    # lumière chaude venant de la gauche + vignettage
    light=np.clip(1.25-((x-W*0.25)**2/(W*0.9)**2+(y-H*0.35)**2/(H*1.1)**2),0.35,1.25)[...,None]
    noise=rng.normal(0,1,(H//2,W//2)).astype(np.float32)
    noise=np.array(Image.fromarray(((noise*20)+128).clip(0,255).astype(np.uint8)).resize((W,H),Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.2)),np.float32)-128
    fine=rng.normal(0,5,(H,W)).astype(np.float32)
    img=base*light+(noise[...,None]*0.18+fine[...,None])*np.array([1,0.97,0.94])
    img=img*np.array([1.06,1.0,0.92])  # teinte chaude
    return Image.fromarray(img.clip(0,255).astype(np.uint8))
BG=background()
sess=new_session("isnet-general-use")
def cutout(path, already_alpha=False):
    im=ImageOps.exif_transpose(Image.open(path))
    if already_alpha and im.mode in('RGBA','LA','P'):
        im=im.convert('RGBA')
    else:
        im=remove(im.convert('RGB'),session=sess,post_process_mask=True)
    a=im.split()[-1].point(lambda v: 0 if v<20 else v)
    im.putalpha(a)
    return im.crop(a.getbbox())
def plate(w,h):
    y,x=np.mgrid[0:h,0:w].astype(np.float32)
    cx,cy=w/2,h/2; r=((x-cx)/(w/2))**2+((y-cy)/(h/2))**2
    a=np.clip((1-r)*60,0,1)
    rim=np.clip(1-abs(r-0.86)/0.08,0,1)
    shade=0.9+0.25*np.clip(1-((x-w*0.3)**2/(w*0.6)**2+(y-h*0.35)**2/(h*0.7)**2),0,1)
    well=np.where(r<0.72,0.92,1.0)
    v=(22*shade*well+rim*18)
    tex=np.random.default_rng(3).normal(0,2.2,(h,w))
    rgb=np.stack([v+tex,v*0.97+tex,v*0.94+tex],-1).clip(0,255).astype(np.uint8)
    im=Image.fromarray(rgb).convert('RGBA'); im.putalpha(Image.fromarray((a*255).astype(np.uint8))); return im
def add_plate(cut):
    pw=int(cut.width*1.18); ph=int(pw*0.62)
    ph=max(ph,int(cut.height*0.95))
    can=Image.new('RGBA',(pw,max(ph,cut.height)+10),(0,0,0,0))
    can.alpha_composite(plate(pw,ph),(0,can.height-ph))
    can.alpha_composite(cut,((pw-cut.width)//2,can.height-ph+(ph-cut.height)//2))
    return can
def compose(cut, out, fill=0.82):
    bw,bh=W*fill,H*fill
    s=min(bw/cut.width,bh/cut.height); cut=cut.resize((max(1,int(cut.width*s)),max(1,int(cut.height*s))),Image.LANCZOS)
    rgb=cut.convert('RGB'); rgb=ImageEnhance.Contrast(rgb).enhance(1.06); rgb=ImageEnhance.Color(rgb).enhance(1.05)
    r,g,b=rgb.split(); rgb=Image.merge('RGB',(r.point(lambda v:min(255,v*1.03)),g,b.point(lambda v:v*0.95)))
    cut=Image.merge('RGBA',(*rgb.split(),cut.split()[-1]))
    x=(W-cut.width)//2; y=(H-cut.height)//2+12
    canvas=BG.copy().convert('RGBA')
    sh=Image.new('RGBA',(W,H),(0,0,0,0)); m=Image.new('L',(W,H),0); m.paste(cut.split()[-1],(x+18,y+22))
    m=m.filter(ImageFilter.GaussianBlur(22)).point(lambda v:int(v*0.75)); sh.putalpha(m)
    canvas=Image.alpha_composite(canvas,sh); canvas.alpha_composite(cut,(x,y))
    canvas.convert('RGB').save(out,quality=82,method=6)
SRC={
 'entrecote':('gen/entrecote.png',False,0.86),'daurade':('gen/daurade.png',False,0.86),'filet-mignon':('gen/filet-mignon.png',False,0.86),
 'cote-de-boeuf':('cote_crop.png',False,0.84),'jeanine':('st/files/08.webp',False,0.84),'vacherin':('st/files/17.jpg',False,0.84),
 'burger-du-mois':('st/files/09.webp',False,0.84),
 'tartiflette':('wix/img/tartiflette.png',True,0.8),'profiteroles':('wix/img/profiteroles.png',True,0.84),
 'danemark':('wix/img/danemark.png',True,0.86),'kinder-bueno':('wix/img/kinder-bueno.png',True,0.86),'cafe-glace':('wix/img/cafe-glace.png',True,0.86),
 'caramelita':('wix/img/caramelita.png',True,0.86),'limoncello':('wix/img/limoncello.png',True,0.86),'valaisan':('wix/img/valaisan.png',True,0.86),
 'williams':('wix/img/williams.png',True,0.86),'fruitiere':('wix/img/fruitiere.png',True,0.84),'fraisier':('wix/img/fraisier.png',True,0.84),
}
os.makedirs('carte_out',exist_ok=True)
im=Image.open('st/files/10.webp'); im.crop((0,int(im.height*0.28),im.width,im.height)).save('cote_crop.png')
PLATE={'entrecote','filet-mignon','burger-du-mois','cote-de-boeuf','vacherin'}
import sys
only=set(sys.argv[1:])
for k,(p,alpha,fill) in SRC.items():
    if only and k not in only: continue
    c=cutout(p,alpha)
    if k in PLATE: c=add_plate(c)
    compose(c,f'carte_out/{k}.webp',fill); print(k,flush=True)
