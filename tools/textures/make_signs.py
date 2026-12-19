#!/usr/bin/env python3
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import make_environment_textures as T
T.label_sign('sign_main.png','PERKESO KENINGAU','PEJABAT LATIHAN  ·  PROTOTAIP FASA 0',1600,360,bg='#10233D',icon=True)
T.label_sign('sign_counter_1.png','KAUNTER 1  ·  PEGAWAI','Perkhidmatan pelanggan',900,240,bg='#173453')
T.label_sign('sign_counter_2.png','KAUNTER 2  ·  KERANI','Perkhidmatan pelanggan',900,240,bg='#173453')
T.label_sign('sign_kiosk.png','KIOSK LAYAN DIRI','Untuk kegunaan pelanggan',900,230)
T.label_sign('sign_consult.png','RUANG RUNDINGAN','Meja perbincangan pelanggan',1000,240,bg='#2B626B')
T.label_sign('sign_staff.png','AKSES KAKITANGAN','Kad masuk diperlukan  ·  Fiksyen',900,240,bg='#173453')
T.label_sign('sign_manager.png','BILIK PENGURUS','Pengurusan',900,240,bg='#173453')
T.label_sign('sign_archive.png','ARKIB DOKUMEN SOKONGAN','Rekod dan fail fizikal (sintetik)',1100,260,bg='#302F3A')
T.label_sign('sign_pantry.png','RUANG REHAT KAKITANGAN','Kawasan rehat',900,240,bg='#52503F')
T.label_sign('sign_exit.png','KELUAR','EXIT',600,220,bg='#1E5A3A',accent='#E9F4EC')
T.label_sign('sign_pod_enforcement.png','PENGUATKUASAAN','',1000,200,bg='#1A3658')
T.label_sign('sign_pod_benefits.png','FAEDAH & EI','',1000,200,bg='#1F4A6E')
T.label_sign('sign_pod_synergy.png','FAEDAH / SYNERGY','',1000,200,bg='#266272')
T.label_sign('sign_pod_es.png','ES','',1000,200,bg='#3A5C48')
T.label_sign('sign_pod_ops.png','AKAUN · PENTADBIRAN · SOKONGAN','',1200,200,bg='#5B4A3D')
T.label_sign('sign_kiosk_numbers.png','SILA AMBIL NOMBOR','Kaunter akan memanggil nombor anda',1000,230,bg='#173453')
# queue floor markers
for i in range(1,4):
    T.label_sign(f'floor_marker_{i}.png',f'{i}','',256,256,bg='#1D3A5C',accent='#D9AE62')

def certificates():
    from PIL import Image, ImageDraw
    for i,(title,nm,role) in enumerate((('SIJIL PENGHARGAAN','Puan Diana L.','Kepimpinan Perkhidmatan'),('SIJIL PENYERTAAN','Puan Marina D.','Pentadbiran & Tadbir Urus'))):
        W,H=620,800; img=Image.new('RGB',(W,H),(250,247,239)); d=ImageDraw.Draw(img)
        d.rectangle([22,22,W-22,H-22],outline=T.hexc('B88A45'),width=6)
        d.rectangle([38,38,W-38,H-38],outline=T.hexc('1C3555'),width=2)
        for r,col in [(42,T.hexc('D9AE62')),(28,T.hexc('F8F5EE')),(16,T.hexc('1C3555'))]:
            d.polygon([(W//2,110-r),(W//2+r,110),(W//2,110+r),(W//2-r,110)],fill=col)
        d.text((W//2,205),title,font=T.font(34),fill=T.hexc('1C3555'),anchor='mm')
        d.line([(110,245),(W-110,245)],fill=T.hexc('B88A45'),width=3)
        d.text((W//2,300),'Dengan ini disampaikan kepada',font=T.font(19,False),fill=T.hexc('5E6670'),anchor='mm')
        d.text((W//2,372),nm,font=T.font(42),fill=T.hexc('16283D'),anchor='mm')
        d.line([(160,410),(W-160,410)],fill=T.hexc('C9BEAA'),width=2)
        d.text((W//2,472),role,font=T.font(24,False),fill=T.hexc('2E5A78'),anchor='mm')
        for k in range(3):
            d.line([(140,560+k*28),(W-140,560+k*28)],fill=T.hexc('CFC6B4'),width=2)
        d.text((W//2,700),'DOKUMEN FIKTIF  ·  PROTOTAIP FASA 0',font=T.font(16),fill=T.hexc('8B7E68'),anchor='mm')
        T.save(img,f'cert_{i+1}.png')
for i in range(1,5):
    T.label_sign(f'archive_end_{i}.png',f'ARKIB {i:02d}','',420,160,bg='#173453',accent='#D9AE62')
