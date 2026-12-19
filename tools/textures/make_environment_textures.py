#!/usr/bin/env python3
"""Original procedural environment textures and synthetic screen artwork for the office."""
from __future__ import annotations
import math, random, os, json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'assets/source/textures/environment'; OUT.mkdir(parents=True,exist_ok=True)
FONT_B='/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf'
FONT_R='/usr/share/fonts/dejavu/DejaVuSans.ttf'
if not os.path.exists(FONT_B): FONT_B='/usr/share/fonts/TTF/DejaVuSans-Bold.ttf'
if not os.path.exists(FONT_R): FONT_R='/usr/share/fonts/TTF/DejaVuSans.ttf'

def font(size,bold=True): return ImageFont.truetype(FONT_B if bold else FONT_R, size)
def save(im,name,quality=92):
    p=OUT/name
    if name.endswith('.png'): im.save(p,optimize=True)
    else: im.convert('RGB').save(p,quality=quality,subsampling=1,optimize=True)
    print('wrote',p.name,im.size)
    return p

def hexc(h): h=h.lstrip('#'); return tuple(int(h[i:i+2],16) for i in (0,2,4))

def floor_tiles():
    rng=np.random.default_rng(7); W=1024; n=2; ts=W//n
    y,x=np.mgrid[0:W,0:W].astype(np.float32)/W
    base=np.zeros((W,W,3),np.float32)+np.array([226,219,206],np.float32)
    cloud=np.zeros((W,W),np.float32)
    for k in range(6):
        fx,fy=rng.uniform(1,5),rng.uniform(1,5); ph=rng.uniform(0,6.28)
        cloud+=np.sin(x*6.283*fx+y*6.283*fy+ph)*rng.uniform(0.4,1.0)
    cloud/=6
    base+=cloud[...,None]*5.0
    # speckles / terrazzo chips
    for _ in range(18000):
        px,py=rng.integers(0,W,2); r=rng.integers(0,2); col=rng.choice([200,212,238,186,164]); a=rng.uniform(0.15,0.5)
        base[max(0,py-r):py+r+1,max(0,px-r):px+r+1]=base[max(0,py-r):py+r+1,max(0,px-r):px+r+1]*(1-a)+np.array([col,col-4,col-10])*a
    # tile variation and grout
    for ty in range(n):
        for tx in range(n):
            y0,x0=ty*ts,tx*ts; tone=rng.uniform(-4,4)
            base[y0:y0+ts,x0:x0+ts]+=tone
            base[y0:y0+3,x0:x0+ts]=[168,160,146]; base[y0:y0+ts,x0:x0+3]=[168,160,146]
            base[y0+3:y0+18,x0+3:x0+ts]=base[y0+3:y0+18,x0+3:x0+ts]*0.97+8*0.03+ (np.linspace(8,0,15)[:,None,None] if False else 0)
    im=Image.fromarray(np.clip(base,0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.4))
    # crisp grout redraw
    d=ImageDraw.Draw(im)
    for t in range(n):
        d.line([(t*ts,0),(t*ts,W)],fill=(166,158,144),width=4)
        d.line([(0,t*ts),(W,t*ts)],fill=(166,158,144),width=4)
    save(im,'floor_terrazzo.jpg',93)

def floor_carpet():
    rng=np.random.default_rng(11); W=1024
    a=np.asarray(Image.new('RGB',(W,W),(79,94,116)),np.float32)
    noise=rng.normal(0,5.0,(W,W,1)); a+=noise
    # woven micro lines
    yy,xx=np.mgrid[0:W,0:W]
    weave=(((xx//2+yy//2)%2)*2.5).astype(np.float32)[...,None]
    a+=weave
    im=Image.fromarray(np.clip(a,0,255).astype(np.uint8))
    d=ImageDraw.Draw(im)
    for t in range(0,W+1,256):
        d.line([(t,0),(t,W)],fill=(58,70,88),width=3); d.line([(0,t),(W,t)],fill=(58,70,88),width=3)
    save(im,'floor_carpet.jpg',92)

def wood(name, base_col, dark_col, seed, planks=True):
    rng=np.random.default_rng(seed); W=1024
    y,x=np.mgrid[0:W,0:W].astype(np.float32)/W
    base=np.array(base_col,np.float32); dark=np.array(dark_col,np.float32)
    # grain: stretched noise contours
    grain=np.zeros((W,W),np.float32)
    for k in range(7):
        fy=rng.uniform(4,16); fx=rng.uniform(0.4,2.2); ph=rng.uniform(0,6.28); amp=rng.uniform(0.3,1.0)
        warp=0.018*np.sin(x*6.283*rng.uniform(1,3)+rng.uniform(0,6.28))
        grain+=np.sin((y+warp)*6.283*fy + np.sin(x*6.283*fx+ph)*1.4 + ph)*amp
    grain/=7
    g=np.clip(0.5+grain*0.9,0,1)
    img=base[None,None,:]*(0.84+0.28*g[...,None]) + (dark-base)[None,None,:]*(0.30*(1-g)[...,None])
    # fine lines
    for _ in range(140):
        yy0=rng.uniform(0,1); amp=rng.uniform(0.2,1.0); thick=rng.choice([0.0012,0.0018,0.0028]); fr=rng.uniform(0.002,0.01)
        line=np.exp(-((y-(yy0+fr*np.sin(x*6.283*rng.uniform(0.5,2)+rng.uniform(0,6.28))*3))**2)/(2*thick**2))*amp*0.16
        img*= (1-line[...,None])
    if planks:
        for i in range(4):
            y0=i*256
            img[y0:y0+3,:]*=0.78
            # stagger vertical joints per plank row
            for jx in ([128,640] if i%2==0 else [384,896]):
                img[y0:y0+256,jx:jx+3]*=0.78
    img=np.clip(img,0,255)
    save(Image.fromarray(img.astype(np.uint8)),name,92)

def fabric(name, col, seed):
    rng=np.random.default_rng(seed); W=512
    yy,xx=np.mgrid[0:W,0:W]
    a=np.zeros((W,W,3),np.float32)+np.array(col,np.float32)
    weave=(((xx%4<2)^(yy%4<2)).astype(np.float32)-0.5)*10
    a+=weave[...,None]+rng.normal(0,3.0,(W,W,1))
    save(Image.fromarray(np.clip(a,0,255).astype(np.uint8)),name,92)

def weave_panel():
    W,H=1024,1024; img=Image.new('RGB',(W,H),hexc('142842')); d=ImageDraw.Draw(img)
    gold=hexc('D9AE62'); cream=hexc('EFE4CE'); teal=hexc('3F7D86'); rust=hexc('B65B43'); navy=hexc('122238')
    d.rectangle([0,0,W,64],fill=navy); d.rectangle([0,0,W,18],fill=gold); d.rectangle([0,H-64,W,H],fill=navy); d.rectangle([0,H-18,W,H],fill=gold)
    # top and bottom woven borders
    for y0 in (22, H-74):
        for x in range(-20, W+40, 40):
            d.polygon([(x,y0+26),(x+20,y0),(x+40,y0+26),(x+20,y0+52)],fill=teal if (x//40)%2 else gold)
            d.polygon([(x+9,y0+26),(x+20,y0+13),(x+31,y0+26),(x+20,y0+39)],fill=navy)
    # central repeating diamond lattice
    cx, cy0, cy1 = W//2, 150, H-150
    for row,y in enumerate(range(cy0, cy1, 130)):
        for col,x in enumerate(range(120, W-80, 128)):
            off=64 if (row%2) else 0
            x2=x+off
            colr=(gold,teal,rust,cream)[(row+col)%4]
            r=68
            d.polygon([(x2,y-r),(x2+r,y),(x2,y+r),(x2-r,y)],outline=colr,width=7)
            r2=44
            d.polygon([(x2,y-r2),(x2+r2,y),(x2,y+r2),(x2-r2,y)],outline=gold if colr!=gold else cream,width=5)
            d.polygon([(x2,y-18),(x2+18,y),(x2,y+18),(x2-18,y)],fill=colr)
            # small hooks
            for sx in (-1,1):
                d.line([(x2+sx*(r+18),y),(x2+sx*(r+30),y-14),(x2+sx*(r+42),y)],fill=cream,width=4)
    # subtle vertical lines
    for x in range(0,W,8):
        d.line([(x,64),(x,H-64)],fill=tuple(max(0,c-8) for c in hexc('142842')),width=1)
    # noise overlay
    a=np.asarray(img,np.float32)+np.random.default_rng(3).normal(0,4.0,(H,W,1))
    save(Image.fromarray(np.clip(a,0,255).astype(np.uint8)),'weave_panel.png')

def kinabalu(name, W, H, seed=1):
    rng=np.random.default_rng(seed)
    img=Image.new('RGB',(W,H)); px=img.load()
    sky_top=np.array([95,139,177]); sky_bot=np.array([244,214,178])
    # sky gradient
    arr=np.zeros((H,W,3),np.float32)
    for y in range(H):
        t=y/(H-1); c=sky_top*(1-t)+sky_bot*t
        arr[y,:,:]=c
    # sun glow
    yy,xx=np.mgrid[0:H,0:W]
    sx,sy=W*0.72,H*0.26
    r=np.sqrt(((xx-sx)/(W*0.25))**2+((yy-sy)/(H*0.30))**2)
    glow=np.clip(1-r,0,1)**2
    arr+=glow[...,None]*np.array([60,45,20])
    img=Image.fromarray(np.clip(arr,0,255).astype(np.uint8)); d=ImageDraw.Draw(img,'RGBA')
    # distant ranges
    def ridge(ybase, amp, col, seed2, n=10):
        rr=random.Random(seed2); pts=[(0,H)]
        for i in range(n+1):
            x=W*i/n; y=ybase-amp*(0.25+0.75*rr.random())*(0.6+0.4*math.sin(i*1.7+seed2))
            pts.append((x,y))
        pts += [(W,H)]
        d.polygon(pts,fill=col)
    ridge(H*0.60,H*0.20,(114,146,161,255),4,12)
    ridge(H*0.68,H*0.16,(74,112,117,255),7,10)
    # main mountain: jagged granite summit
    peak_x=W*0.43; base_y=H*0.80; top_y=H*0.20
    pts=[(peak_x-W*0.26,base_y),(peak_x-W*0.14,H*0.55),(peak_x-W*0.07,H*0.44),(peak_x-W*0.035,H*0.30),(peak_x,top_y),
         (peak_x+W*0.03,H*0.29),(peak_x+W*0.07,H*0.42),(peak_x+W*0.13,H*0.47),(peak_x+W*0.22,H*0.64),(peak_x+W*0.27,base_y)]
    d.polygon(pts,fill=(63,88,100,255))
    # lit facets
    d.polygon([(peak_x,top_y),(peak_x+W*0.03,H*0.29),(peak_x+W*0.07,H*0.42),(peak_x+W*0.02,H*0.55),(peak_x-W*0.01,H*0.38)],fill=(112,131,133,255))
    d.polygon([(peak_x-W*0.035,H*0.30),(peak_x,top_y),(peak_x-W*0.01,H*0.38),(peak_x-W*0.06,H*0.44),(peak_x-W*0.07,H*0.44)],fill=(88,108,116,255))
    # mid hills
    ridge(H*0.80,H*0.10,(44,86,77,255),11,14)
    # mist bands
    for k in range(4):
        y0=H*(0.48+0.065*k)+rng.uniform(-10,10)
        band=Image.new('RGBA',(W,H),(0,0,0,0)); bd=ImageDraw.Draw(band)
        bd.ellipse([-W*0.2,y0-H*0.035,W*1.2,y0+H*0.035],fill=(240,236,224,52))
        band=band.filter(ImageFilter.GaussianBlur(18)); img=Image.alpha_composite(img.convert('RGBA'),band).convert('RGB'); d=ImageDraw.Draw(img,'RGBA')
    # foreground foliage silhouettes
    rr=random.Random(21)
    for side in (0,1):
        for k in range(9):
            bx=(W*0.06+rng.uniform(0,W*0.22)) if side==0 else (W*0.78+rng.uniform(0,W*0.2))
            by=H*0.94-rng.uniform(0,H*0.18); ll=rng.uniform(0.04,0.10)*W; ww=ll*0.32
            ang=rng.uniform(-1.2,1.2)
            dx,dy=math.cos(ang),math.sin(ang)
            nx,ny=-dy,dx
            p=[(bx,by),(bx+dx*ll+nx*ww,by+dy*ll+ny*ww),(bx+dx*ll*1.3,by+dy*ll*1.3),(bx+dx*ll-nx*ww,by+dy*ll-ny*ww)]
            col=(24,58+rng.integers(0,20),48+rng.integers(0,18),235)
            d.polygon(p,fill=col)
    # fine grain + vignette
    arr=np.asarray(img,np.float32)+rng.normal(0,2.5,(H,W,1))
    arr*=np.clip(1.0-0.22*(((np.mgrid[0:H,0:W][1]/W-0.5)**2)*2+((np.mgrid[0:H,0:W][0]/H-0.5)**2)*1.2*0),0,1)[...,None]
    save(Image.fromarray(np.clip(arr,0,255).astype(np.uint8)),name,93)

def rounded(d,box,r,fill,outline=None,width=1):
    d.rounded_rectangle(box,radius=r,fill=fill,outline=outline,width=width)

def kiosk_screen():
    W,H=600,940
    img=Image.new('RGB',(W,H),hexc('0B1B30')); d=ImageDraw.Draw(img)
    # gradient background
    arr=np.zeros((H,W,3),np.float32); top=np.array(hexc('0F2A4A')); bot=np.array(hexc('173D63'))
    for y in range(H): arr[y,:,:]=top*(1-y/H)+bot*(y/H)
    img=Image.fromarray(arr.astype(np.uint8)); d=ImageDraw.Draw(img)
    # top motif band
    d.rectangle([0,0,W,18],fill=hexc('D9AE62'))
    cx=W//2
    for r,col in [(44,hexc('D9AE62')),(32,hexc('0F2A4A')),(20,hexc('D9AE62')),(9,hexc('0F2A4A'))]:
        d.polygon([(cx,62-r),(cx+r,62),(cx,62+r),(cx-r,62)],fill=col)
    d.text((W//2,140),'PERKESO KENINGAU',font=font(30),fill=hexc('D9AE62'),anchor='mm')
    d.text((W//2,204),'Selamat Datang',font=font(46),fill=(244,240,232),anchor='mm')
    d.text((W//2,250),'Kios Layan Diri  ·  Prototaip',font=font(22,False),fill=hexc('B8CBE0'),anchor='mm')
    items=[('1','Ambil Nombor Giliran','Mula di sini',hexc('E7B75E'),hexc('13243A')),('2','Semak Status (Demo)','Rekod sintetik sahaja',hexc('2B4E78'),(244,240,232)),('3','Bantuan & Maklumat','Pegawai di kaunter',hexc('2B4E78'),(244,240,232))]
    y=310
    for num,title,sub,col,fg in items:
        rounded(d,[40,y,W-40,y+150],24,col)
        d.ellipse([62,y+35,132,y+105],fill=hexc('0F2239') if col!=hexc('2B4E78') else hexc('102238'))
        d.text((97,y+70),num,font=font(32),fill=hexc('F0E5CF') if col==hexc('2B4E78') else hexc('0F2239'),anchor='mm')
        d.text((154,y+52),title,font=font(28),fill=fg,anchor='lm')
        d.text((154,y+94),sub,font=font(20,False),fill=fg if col!=hexc('2B4E78') else hexc('B8CBE0'),anchor='lm')
        y+=176
    d.text((W//2,H-92),'Data sintetik  ·  Tiada sambungan sistem sebenar',font=font(19,False),fill=hexc('9EB7CF'),anchor='mm')
    d.text((W//2,H-54),'Prototaip Fasa 0  ·  Fiksyen',font=font(19,False),fill=hexc('7E99B4'),anchor='mm')
    save(img,'kiosk_screen.png')

def counter_display(num,label,current,name):
    W,H=640,400
    img=Image.new('RGB',(W,H),hexc('0A1A2D')); d=ImageDraw.Draw(img)
    d.rectangle([0,0,W,16],fill=hexc('D9AE62'))
    d.text((W//2,72),f'KAUNTER {num}',font=font(38),fill=hexc('F2EEE5'),anchor='mm')
    d.text((W//2,112),label,font=font(20),fill=hexc('9DB8D2'),anchor='mm')
    d.line([(48,146),(W-48,146)],fill=hexc('274566'),width=2)
    d.text((W//2,188),'SEDANG MELAYAN',font=font(22,False),fill=hexc('D9AE62'),anchor='mm')
    d.text((W//2,262),current,font=font(96),fill=hexc('F6F2E9'),anchor='mm')
    d.text((W//2,342),name,font=font(24,False),fill=hexc('A9C0D8'),anchor='mm')
    save(img,f'counter_display_{num}.png')

def monitor_ui(name,seed=1,accent='2F6FA8'):
    W,H=1024,640; rng=random.Random(seed)
    img=Image.new('RGB',(W,H),hexc('EEF2F6')); d=ImageDraw.Draw(img)
    # top bar
    d.rectangle([0,0,W,58],fill=hexc('122B47'))
    d.polygon([(26,29-18),(26+18,29),(26,29+18),(26-18,29)],fill=hexc('D9AE62'))
    d.text((58,29),'PERKESO KENINGAU  ·  Ruang Kerja Sintetik',font=font(22),fill=hexc('E9EEF5'),anchor='lm')
    d.text((W-24,29),'DEMO',font=font(18),fill=hexc('D9AE62'),anchor='rm')
    # sidebar
    d.rectangle([0,58,196,H],fill=hexc('163352'))
    for i,t in enumerate(['Papan Pemuka','Kes Faedah','Majikan','Penguatkuasaan','Dokumen','Laporan']):
        yy=104+i*56
        if i==1: rounded(d,[16,yy-16,180,yy+22],10,hexc(accent))
        d.text((34,yy+2),t,font=font(19,False),fill=hexc('D7E3EF'),anchor='lm')
    # header cards
    d.text((224,96),'Papan Pemuka Operasi',font=font(30),fill=hexc('16283D'),anchor='lm')
    d.text((224,130),'Semua rekod adalah data sintetik untuk latihan.',font=font(17,False),fill=hexc('61758A'),anchor='lm')
    cards=[('Kes Aktif','128','+12 minggu ini'),('Menunggu','23','5 di kaunter'),('Selesai','1,204','bulan semasa')]
    for i,(t,v,s) in enumerate(cards):
        x0=224+i*260; rounded(d,[x0,158,x0+242,264],14,(255,255,255),hexc('DCE4EC'),2)
        d.text((x0+18,182),t,font=font(17,False),fill=hexc('61758A'),anchor='lm')
        d.text((x0+18,218),v,font=font(34),fill=hexc('16283D'),anchor='lm')
        d.text((x0+18,246),s,font=font(15,False),fill=hexc('3E8B6E'),anchor='lm')
    # table
    rounded(d,[224,288,800,606],14,(255,255,255),hexc('DCE4EC'),2)
    d.text((246,314),'Giliran Hari Ini (Sintetik)',font=font(20),fill=hexc('16283D'),anchor='lm')
    headers=['Tiket','Kategori','Kaunter','Status']
    xs=[246,346,486,604]
    for x,h in zip(xs,headers): d.text((x,352),h,font=font(15),fill=hexc('6D8094'),anchor='lm')
    rows=[('A-012','Faedah','1','Sedang dilayan'),('B-007','Majikan','2','Menunggu'),('C-003','Penguatkuasaan','—','Menunggu'),('A-013','Faedah','—','Dijadualkan')]
    for i,r in enumerate(rows):
        yy=388+i*48
        d.line([(244,yy-20),(780,yy-20)],fill=hexc('E6ECF2'),width=1)
        for j,(x,val) in enumerate(zip(xs,r)):
            col=hexc('16283D') if j!=3 else (hexc('2B7A62') if r[3].startswith('Sedang') else hexc('9A6A22'))
            d.text((x,yy),val,font=font(16,j==0),fill=col,anchor='lm')
    # chart
    rounded(d,[824,288,996,606],14,(255,255,255),hexc('DCE4EC'),2)
    d.text((844,316),'Aliran Mingguan',font=font(17),fill=hexc('16283D'),anchor='lm')
    vals=[0.35,0.55,0.45,0.7,0.62,0.85,0.76]
    for i,v in enumerate(vals):
        x0=846+i*20; y0=570-int(v*200)
        d.rounded_rectangle([x0,y0,x0+12,570],radius=4,fill=hexc(accent) if i!=5 else hexc('D9AE62'))
    d.text((900,584),'Sintetik',font=font(13,False),fill=hexc('7B8EA1'),anchor='mm')
    save(img,name)

def posters():
    # generic values poster trio
    items=[('Perkhidmatan','Mesra · Cepat · Adil','#173453','#D9AE62'),('Integriti','Amanah dalam setiap tindakan','#2E686F','#F0E7D7'),('Kolaborasi','Satu pasukan, satu matlamat','#7A3F37','#F0E7D7')]
    for i,(t,s,bg,fg) in enumerate(items):
        W,H=600,820; img=Image.new('RGB',(W,H),hexc(bg)); d=ImageDraw.Draw(img)
        # border motif
        d.rectangle([26,26,W-26,H-26],outline=hexc(fg),width=4)
        for y in range(60,H-60,80):
            d.polygon([(W//2,y),(W//2+18,y+30),(W//2,y+60),(W//2-18,y+30)],outline=hexc(fg),width=3)
        d.rectangle([26,300,W-26,600],fill=hexc(bg))
        d.text((W//2,390),t.upper(),font=font(56),fill=hexc(fg),anchor='mm')
        d.text((W//2,480),s,font=font(26,False),fill=hexc(fg),anchor='mm')
        d.text((W//2,720),'PERKESO KENINGAU',font=font(24),fill=hexc(fg),anchor='mm')
        d.text((W//2,760),'Poster fiksyen · Fasa 0',font=font(18,False),fill=hexc(fg),anchor='mm')
        save(img,f'poster_{i+1}.png')

def archives_label():
    W,H=1024,256; img=Image.new('RGB',(W,H),hexc('F2EEE4')); d=ImageDraw.Draw(img)
    for i in range(4):
        x0=10+i*253
        d.rectangle([x0,10,x0+243,H-10],outline=hexc('B9B0A0'),width=3)
        d.rectangle([x0+22,34,x0+62,H-34],fill=hexc('1C3555'))
        d.text((x0+78,72),'ARKIB',font=font(30),fill=hexc('1C3555'),anchor='lm')
        d.text((x0+78,116),f'DOS-{100+i*17:03d}',font=font(26),fill=hexc('3F3A33'),anchor='lm')
        for k in range(3): d.line([(x0+78,150+k*26),(x0+215,150+k*26)],fill=hexc('9B9488'),width=3)
    save(img,'archive_labels.png')

def draw_sign(name, lines, size=(1400,400), bg=(18,39,68), fg=(243,238,228), accent=(217,174,98)):
    W,H=size; img=Image.new('RGB',(W,H),bg); d=ImageDraw.Draw(img)
    d.rectangle([0,0,W,18],fill=accent); d.rectangle([0,H-18,W,H],fill=accent)
    y=H//2-(len(lines)-1)*36
    for i,(text,sz,bold,col) in enumerate(lines):
        d.text((W//2,y+i*74),text,font=font(sz,bold),fill=col,anchor='mm')
    save(img,name)

def build_all():
    floor_tiles(); floor_carpet()
    wood('wood_oak.jpg',(190,148,100),(132,96,58),5)
    wood('wood_walnut.jpg',(104,74,51),(58,38,27),6)
    fabric('fabric_navy.jpg',(24,46,78),2); fabric('fabric_blue.jpg',(54,87,124),4); fabric('fabric_cream.jpg',(214,205,187),9)
    weave_panel()
    kinabalu('art_kinabalu_wide.jpg',1600,900,1)
    kinabalu('art_kinabalu_portrait.jpg',800,1000,2)
    kiosk_screen()
    counter_display(1,'PEGAWAI','A-012','Daniel M. · Sintetik')
    counter_display(2,'KERANI','B-007','Farah N. · Sintetik')
    monitor_ui('monitor_ui_1.png',1,'2F6FA8'); monitor_ui('monitor_ui_2.png',2,'2E7D75'); monitor_ui('monitor_ui_3.png',3,'8B5A3C')
    posters(); archives_label()
    draw_sign('sign_welcome.png',[('SELAMAT DATANG',64,True,(243,238,228)),('PERKESO KENINGAU  ·  PEJABAT FIKTIF',26,False,(217,174,98))],(1400,300))
    save(Image.new('RGB',(64,64),(255,255,255)),'white.png')
    # logo tile for kiosk/counter signs
    W=H=512; img=Image.new('RGB',(W,H),hexc('142842')); d=ImageDraw.Draw(img)
    cx=cy=W//2
    for r,col in [(190,hexc('D9AE62')),(148,hexc('142842')),(112,hexc('D9AE62')),(74,hexc('142842')),(36,hexc('D9AE62'))]:
        d.polygon([(cx,cy-r),(cx+r,cy),(cx,cy+r),(cx-r,cy)],fill=col)
    save(img,'motif_tile.png')

if __name__=='__main__': build_all()

# ---- additional signage (called explicitly by tools/textures/make_signs.py) ----
def label_sign(name,title,sub='',w=1000,h=260,bg='#122742',fg='#F3EEE4',accent='#D9AE62',icon=False):
    img=Image.new('RGB',(w,h),hexc(bg)); d=ImageDraw.Draw(img)
    d.rectangle([0,0,w,10],fill=hexc(accent)); d.rectangle([0,h-10,w,h],fill=hexc(accent))
    cx=w//2
    if icon:
        r=h*0.24
        for rr,col in [(r,hexc(accent)),(r*0.72,hexc(bg)),(r*0.44,hexc(accent)),(r*0.2,hexc(bg))]:
            d.polygon([(cx,h*0.30-rr),(cx+rr,h*0.30),(cx,h*0.30+rr),(cx-rr,h*0.30)],fill=col)
        d.text((cx,int(h*0.66)),title,font=font(int(h*0.24)),fill=hexc(fg),anchor='mm')
        if sub: d.text((cx,int(h*0.86)),sub,font=font(int(h*0.10),False),fill=hexc(accent),anchor='mm')
    else:
        if sub:
            d.text((cx,int(h*0.36)),title,font=font(int(h*0.30)),fill=hexc(fg),anchor='mm')
            d.text((cx,int(h*0.70)),sub,font=font(int(h*0.13),False),fill=hexc(accent),anchor='mm')
        else:
            d.text((cx,h//2),title,font=font(int(h*0.36)),fill=hexc(fg),anchor='mm')
    save(img,name)
