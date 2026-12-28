#!/usr/bin/env python3
"""Recolour CC0 MPFB clothing and hair textures into original office looks.

Source assets: MakeHuman system assets (CC0), see docs/ASSET_LICENSES.md.
No source filenames or logos are exposed on the finished character textures.
"""
from __future__ import annotations
import json, os, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
MPFB_DATA = Path(os.environ.get("MPFB_DATA", ROOT.parent / ".tools/blender-user/extensions/.user/user_default/mpfb/data"))
OUT = ROOT / "assets/source/textures/characters"
OUT.mkdir(parents=True, exist_ok=True)

def srgb(hexstr):
    h=hexstr.lstrip('#'); return np.array([int(h[i:i+2],16) for i in (0,2,4)],dtype=np.float32)

def norm_lum(lum, mask, sigma=0.0, lo_pct=5, hi_pct=95):
    x=lum[mask]
    if x.size==0: return np.zeros_like(lum)
    lo,hi=np.percentile(x,[lo_pct,hi_pct]); span=max(hi-lo,1.0)
    n=np.clip((lum-lo)/span,0,1.2)
    if sigma>0:
        im=Image.fromarray((np.clip(n,0,1)*255).astype(np.uint8))
        n=np.asarray(im.filter(ImageFilter.GaussianBlur(sigma)),dtype=np.float32)/255.0
    return n

def save(im, name, quality=91, max_side=1024):
    p=OUT/name
    if max(im.size)>max_side:
        s=max_side/max(im.size); im=im.resize((round(im.width*s),round(im.height*s)), Image.LANCZOS)
    if name.endswith('.jpg'): im.convert('RGB').save(p, quality=quality, subsampling=1, optimize=True)
    else: im.save(p, optimize=True)
    return p

def add_noise(rgb, seed, strength=0.012):
    rng=np.random.default_rng(seed)
    n=rng.normal(0, strength, rgb.shape[:2]).astype(np.float32)[...,None]
    return np.clip(rgb*(1+n), 0, 255)

def shade(base, n, lo, hi):
    f=(lo+(hi-lo)*np.clip(n,0,1.15))[...,None]
    return np.clip(base[None,None,:]*f, 0, 255)

def recolor_female_suit(src, base, stripe, skirt, outname, seed=1):
    a=np.asarray(Image.open(src).convert('RGB'),dtype=np.float32)
    R,G,B=a[...,0],a[...,1],a[...,2]; lum=0.299*R+0.587*G+0.114*B
    red=(R>G+10)&(lum>35)
    dark=(lum<52)&~red
    blouse=red|dark
    skirtm=~blouse
    ln=norm_lum(lum, blouse, sigma=2.0)
    out=shade(srgb(base), ln, 0.80, 1.22)
    out[red]=shade(srgb(stripe), norm_lum(lum, red, sigma=1.5), 0.86, 1.12)[red]
    sn=norm_lum(lum, skirtm, sigma=6.0)
    out[skirtm]=shade(srgb(skirt), sn, 0.84, 1.12)[skirtm]
    out=add_noise(out, seed, 0.015)
    save(Image.fromarray(out.astype(np.uint8)), outname)

def recolor_suit(src, base, shirt, tie, outname, seed=2):
    a=np.asarray(Image.open(src).convert('RGB'),dtype=np.float32)
    R,G,B=a[...,0],a[...,1],a[...,2]; lum=0.299*R+0.587*G+0.114*B
    white=(lum>125)&((np.maximum.reduce([R,G,B])-np.minimum.reduce([R,G,B]))<45)
    tiem=(B>R+12)&(lum>45)&(lum<190)&~white
    suit=(lum>4)&~white&~tiem
    out=np.zeros_like(a)
    out[suit]=shade(srgb(base), norm_lum(lum,suit,sigma=1.2), 0.72, 1.22)[suit]
    out[white]=shade(srgb(shirt), norm_lum(lum,white,sigma=0.8), 0.88, 1.10)[white]
    tn=norm_lum(lum,tiem,sigma=0.8)
    out[tiem]=shade(srgb(tie), tn, 0.72, 1.23)[tiem]
    out=add_noise(out, seed, 0.012)
    save(Image.fromarray(out.astype(np.uint8)), outname)

def recolor_two_piece(src, top, trousers, outname, seed=3, jeans_rule='blue', top_sigma=44, top_lo=0.93, top_hi=1.06, tr_lo=0.74, tr_hi=1.16):
    a=np.asarray(Image.open(src).convert('RGB'),dtype=np.float32)
    R,G,B=a[...,0],a[...,1],a[...,2]; lum=0.299*R+0.587*G+0.114*B
    blue=(B>R+10)&(B>52)
    if jeans_rule=='gray':
        # casualsuit01: shirt is blue-grey, jeans are saturated blue
        pants=(B>R+22)&(B>70)
    else:
        pants=blue
    topm=(~pants)&(lum>6)
    out=np.zeros_like(a)
    tn=norm_lum(lum, topm, sigma=top_sigma)
    out[topm]=shade(srgb(top), tn, top_lo, top_hi)[topm]
    pn=norm_lum(lum, pants, sigma=2.0)
    out[pants]=shade(srgb(trousers), pn, tr_lo, tr_hi)[pants]
    out=add_noise(out, seed, 0.014)
    save(Image.fromarray(out.astype(np.uint8)), outname)

def recolor_hair(src, base, outname, seed=5):
    im=Image.open(src).convert('RGBA'); a=np.asarray(im,dtype=np.float32); rgb=a[...,:3]; alpha=a[...,3]
    lum=0.299*rgb[...,0]+0.587*rgb[...,1]+0.114*rgb[...,2]
    m=alpha>20
    if m.any():
        n=norm_lum(lum,m,sigma=0.6,lo_pct=3,hi_pct=97)
        colored=shade(srgb(base),n,0.55,1.45)
        colored=add_noise(colored, seed, 0.035)
        out=np.zeros_like(a); out[...,:3]=colored; out[...,3]=alpha
        save(Image.fromarray(out.astype(np.uint8),'RGBA'), outname, max_side=512)
    else: print('hair mask empty', src)

def make_skin_tones():
    S=MPFB_DATA/'skins'
    specs=[
      ('young_asian_female/young_lightskinned_female_diffuse3.png','skin_f_light.jpg',(1.0,0.955,0.91)),
      ('young_asian_female/young_lightskinned_female_diffuse3.png','skin_f_warm.jpg',(0.965,0.885,0.815)),
      ('young_asian_female/young_lightskinned_female_diffuse3.png','skin_f_tan.jpg',(0.895,0.795,0.705)),
      ('middleage_asian_female/middleage_lightskinned_female_diffuse2.png','skin_f_mid.jpg',(0.955,0.885,0.815)),
      ('young_asian_male/young_lightskinned_male_diffuse3.png','skin_m_light.jpg',(1.0,0.95,0.90)),
      ('young_asian_male/young_lightskinned_male_diffuse3.png','skin_m_warm.jpg',(0.96,0.875,0.80)),
      ('young_asian_male/young_lightskinned_male_diffuse3.png','skin_m_tan.jpg',(0.885,0.785,0.695)),
      ('middleage_asian_male/middleage_lightskinned_male_diffuse2.png','skin_m_mid.jpg',(0.945,0.865,0.79)),
    ]
    for src,name,tint in specs:
        p=S/src
        if not p.exists(): print('missing skin', p); continue
        a=np.asarray(Image.open(p).convert('RGB'),dtype=np.float32)
        a=a*np.array(tint,dtype=np.float32)[None,None,:]
        # gentle contrast around mid-tone
        a=(a-128)*1.03+128
        im=Image.fromarray(np.clip(a,0,255).astype(np.uint8)); im=im.resize((1024,1024), Image.LANCZOS); im.save(OUT/name, quality=92, subsampling=1, optimize=True)

def make_eye_texture():
    p=MPFB_DATA/'eyes/materials/brown_eye.png'
    if p.exists():
        im=Image.open(p).convert('RGB').resize((256,256), Image.LANCZOS)
        save(im,'eye_brown.jpg',quality=92,max_side=256)

def build_badges():
    outdir=ROOT/'assets/source/textures/characters/badges'; outdir.mkdir(exist_ok=True)
    people={
        'staff_diana':('Diana L.','PENGURUS','PG-01'),
        'staff_adrian':('Adrian J.','KETUA UNIT','PK-02'),
        'staff_farhan':('Farhan I.','PEGAWAI','PK-03'),
        'staff_johan':('Johan T.','PEGAWAI','PK-04'),
        'staff_rizal':('Rizal A.','KERANI MAJIKAN','PK-05'),
        'staff_daniel':('Daniel M.','PEGAWAI KANAN','FD-06'),
        'staff_melissa':('Melissa R.','PEGAWAI','FD-07'),
        'staff_nadia':('Nadia S.','PEGAWAI','FD-08'),
        'staff_amira':('Amira K.','PEGAWAI SYNERGY','FD-09'),
        'staff_farah':('Farah N.','KERANI KANAN','FD-10'),
        'staff_azlan':('Azlan H.','KERANI','FD-11'),
        'staff_natasha':('Natasha W.','PEGAWAI ES','ES-12'),
        'staff_alicia':('Alicia P.','PEGAWAI ES','ES-13'),
        'staff_hakim':('Hakim Z.','PEGAWAI ES','ES-14'),
        'staff_linda':('Linda C.','KERANI AKAUN','AK-15'),
        'staff_marina':('Marina D.','KERANI KANAN','AD-16'),
        'staff_rahman':('Rahman S.','PEMBANTU AM','PT-17'),
        'player_coordinator':('Penyelaras','PENYELARAS LOBI','SY-00'),
    }
    # remove obsolete badges from earlier iterations
    for old in outdir.glob('*.png'):
        if old.stem not in people and old.stem not in ('customer_guest',):
            old.unlink()
    W,H=512,768
    for key,(name,role,code) in people.items():
        im=Image.new('RGB',(W,H),(247,244,237)); d=ImageDraw.Draw(im)
        d.rectangle([0,0,W,150],fill=(20,42,74))
        # original geometric motif
        cx,cy=W//2,78
        for r,col in [(42,(232,193,118)),(30,(20,42,74)),(18,(232,193,118)),(8,(20,42,74))]:
            d.polygon([(cx,cy-r),(cx+r,cy),(cx,cy+r),(cx-r,cy)],fill=col)
        fp='/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf'
        if not os.path.exists(fp): fp='/usr/share/fonts/TTF/DejaVuSans-Bold.ttf'
        f1=ImageFont.truetype(fp,64); f2=ImageFont.truetype(fp,34); f3=ImageFont.truetype(fp,28); f4=ImageFont.truetype(fp,24)
        d.text((W//2,270),name,font=f1,fill=(25,35,50),anchor='mm')
        d.text((W//2,345),role,font=f3,fill=(54,84,120),anchor='mm')
        d.line([80,410,W-80,410],fill=(200,190,170),width=3)
        d.text((W//2,460),'PERKESO KENINGAU',font=f2,fill=(25,35,50),anchor='mm')
        d.text((W//2,510),'FOUNDATION PROTOTYPE',font=f4,fill=(120,110,95),anchor='mm')
        d.rounded_rectangle([70,560,W-70,680],radius=18,fill=(20,42,74))
        d.text((W//2,620),code,font=f1,fill=(247,244,237),anchor='mm')
        d.text((W//2,725),'FIKTIF · SYNTHETIC',font=f4,fill=(150,140,125),anchor='mm')
        im.save(outdir/f'{key}.png', optimize=True)

def main():
    C=MPFB_DATA/'clothes'; SK=MPFB_DATA/'skins'
    # Female professional looks
    recolor_female_suit(C/'female_elegantsuit01/female_elegantsuit01_diffuse.png','#1D3357','#3B5B86','#152742','f_suit_navy.jpg',11)
    recolor_female_suit(C/'female_elegantsuit01/female_elegantsuit01_diffuse.png','#E7DDCB','#F7F0E4','#1E3659','f_suit_cream.jpg',12)
    recolor_female_suit(C/'female_elegantsuit01/female_elegantsuit01_diffuse.png','#2A626C','#4E8C94','#25303E','f_suit_teal.jpg',13)
    recolor_female_suit(C/'female_elegantsuit01/female_elegantsuit01_diffuse.png','#BBD0E0','#D9E7F1','#223449','f_suit_lightblue.jpg',14)
    recolor_female_suit(C/'female_elegantsuit01/female_elegantsuit01_diffuse.png','#624058','#9A687E','#312B43','f_suit_plum.jpg',15)
    recolor_female_suit(C/'female_elegantsuit01/female_elegantsuit01_diffuse.png','#9F5848','#CF8C74','#3D3337','f_suit_rust.jpg',16)
    recolor_female_suit(C/'female_elegantsuit01/female_elegantsuit01_diffuse.png','#445B70','#8196A9','#2D394C','f_suit_slate.jpg',17)
    # Male suits
    recolor_suit(C/'male_elegantsuit01/male_elegantsuit01_diffuse.png','#1E3354','#F1F2ED','#3F78AC','m_suit_navy.jpg',21)
    recolor_suit(C/'male_elegantsuit01/male_elegantsuit01_diffuse.png','#2A2E35','#DDE7F0','#7A2C34','m_suit_charcoal.jpg',22)
    recolor_suit(C/'male_elegantsuit01/male_elegantsuit01_diffuse.png','#3A536F','#F1F2ED','#1D5B6B','m_suit_steel.jpg',23)
    # Men's smart-casual shirts/trousers (from casualsuit03: striped shirt + jeans)
    src03=C/'male_casualsuit03/male_casualsuit03_diffuse.png'
    recolor_two_piece(src03,'#A7C3DC','#2A303A','m_shirt_lightblue.jpg',31,top_sigma=18,top_lo=0.86,top_hi=1.12)
    recolor_two_piece(src03,'#E1D5C1','#2D323A','m_shirt_cream.jpg',32,top_sigma=18,top_lo=0.86,top_hi=1.12)
    recolor_two_piece(src03,'#8D7865','#2A2B2E','m_shirt_taupe.jpg',33,top_sigma=18,top_lo=0.86,top_hi=1.12)
    recolor_two_piece(src03,'#C9D8CE','#26303A','m_shirt_mint.jpg',34,top_sigma=18,top_lo=0.86,top_hi=1.12)
    recolor_two_piece(src03,'#67788E','#26303A','m_shirt_slate.jpg',35)
    recolor_two_piece(src03,'#7E957B','#343934','m_shirt_sage.jpg',36)
    # Note: the CC0 short-sleeve casual T-shirt assets contained a stock chest graphic that survived
    # recolouring, so the customer cast uses clean office-casual blazer/shirt outfits instead.
    # Those T-shirt textures are intentionally not generated or used.
    # Hair tones
    H=MPFB_DATA/'hair'
    for asset, color, name in [
        ('bob01', '#302421', 'hair_bob01_espresso.png'),
        ('bob01', '#494246', 'hair_bob01_ash.png'),
        ('braid01', '#221B19', 'hair_braid01_espresso.png'),
        ('short01', '#615A54', 'hair_short01_salt.png'),
    ]:
        recolor_hair(H/asset/f'{asset}_diffuse.png', color, name)
    # Each hair mesh uses its own UV atlas; never share a recoloured hair atlas between styles.
    for src_name,base,out in [('short04/short04_diffuse.png','#211A17','hair_short04_black.png'),('ponytail01/ponytail01_diffuse.png','#2A1D18','hair_ponytail_espresso.png'),('long01/long01_diffuse.png','#33231C','hair_long01_espresso.png'),('short02/short02_diffuse.png','#24201D','hair_short02_black.png'),('short03/short03_diffuse.png','#2B211B','hair_short03_black.png'),('short01/short01_diffuse.png','#201C1A','hair_short01_black.png'),('bob02/bob02_diffuse.png','#2A211D','hair_bob_brown.png'),('bob02/bob02_diffuse.png','#151211','hair_bob_dark.png')]:
        if (H/src_name).exists(): recolor_hair(H/src_name, base, out)
    make_skin_tones()
    make_eye_texture()
    build_badges()
    # preview sheet
    names=['f_suit_navy.jpg','f_suit_cream.jpg','f_suit_teal.jpg','f_suit_lightblue.jpg','m_suit_navy.jpg','m_suit_charcoal.jpg','m_suit_steel.jpg','m_shirt_lightblue.jpg','m_shirt_cream.jpg','m_shirt_taupe.jpg','m_shirt_mint.jpg','f_suit_cream.jpg','hair_short02_black.png','hair_short03_black.png','hair_long01_espresso.png']
    cols=4; cell=320; rows=(len(names)+cols-1)//cols
    sheet=Image.new('RGB',(cols*cell, rows*(cell+18)),(24,28,34)); d=ImageDraw.Draw(sheet)
    for i,n in enumerate(names):
        p=OUT/n
        if not p.exists(): continue
        im=Image.open(p); im.thumbnail((cell-8,cell-8)); x=(i%cols)*cell+4; y=(i//cols)*(cell+18)+4
        sheet.paste(im,(x,y)); d.text((x+4,y+cell+2),n,fill=(235,235,235))
    sheet.save(ROOT/'.tools'/'texture_preview.jpg') if (ROOT/'.tools').exists() else sheet.save(ROOT/'docs'/'texture_preview.jpg')
    print('Generated character textures:', len(list(OUT.glob('*.*'))))

if __name__=='__main__':
    main()
