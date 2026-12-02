"""Prepare supplied 64px layers without moving their pixels. Usage: python3 tools/prepare-face-assets.py SOURCE.zip"""
from pathlib import Path
from zipfile import ZipFile
from PIL import Image
import sqlite3,tempfile,zlib,json,hashlib,sys
import numpy as np
root=Path(__file__).resolve().parent.parent;dest=root/'assets/face';source=dest/'source';source.mkdir(parents=True,exist_ok=True)
archive=Path(sys.argv[1]);manifest={}
with ZipFile(archive) as z:
 for name in z.namelist():
  if name.lower().endswith('.png'):
   key=Path(name).stem.replace('plyear_face_','');im=Image.open(z.open(name)).convert('RGBA');assert im.size==(64,64),name;im.save(source/(key+'.png'));manifest[key]={'source':name,'bounds':im.getbbox()}
 clip=z.read('plyear_face_mouth_PuffyCheeks.clip')
# The supplied CSP project retains the hidden base layer. Read only its 100% mipmap.
# Format references: Kazuhito00/clip_studio_paint_tool (primary-source parser).
o=clip.find(b'SQLite format 3\0');assert o>=0
ps=int.from_bytes(clip[o+16:o+18],'big');pages=int.from_bytes(clip[o+28:o+32],'big')
with tempfile.TemporaryDirectory() as td:
 db=Path(td)/'source.db';db.write_bytes(clip[o:o+ps*pages]);c=sqlite3.connect(str(db))
 layer=c.execute("select MainId,LayerRenderMipmap from Layer where LayerName='plyear_face_base'").fetchone();assert layer
 info=c.execute('select BaseMipmapInfo from Mipmap where MainId=?',(layer[1],)).fetchone()[0]
 off=c.execute('select Offscreen from MipmapInfo where MainId=?',(info,)).fetchone()[0]
 ext=c.execute('select BlockData from Offscreen where MainId=?',(off,)).fetchone()[0].decode()
 start=c.execute('select Offset from ExternalChunk where ExternalID=?',(ext,)).fetchone()[0];end=c.execute('select min(Offset) from ExternalChunk where Offset>?',(start,)).fetchone()[0] or len(clip)
 chunk=clip[start:end];raw=None
 for i in range(len(chunk)-2):
  if chunk[i]==120 and chunk[i+1] in (1,156,218):
   try:
    candidate=zlib.decompress(chunk[i:])
    if len(candidate)==256*256*5:raw=candidate;break
   except zlib.error:pass
 assert raw is not None
 b=np.frombuffer(raw,dtype=np.uint8);alpha=b[:65536].reshape(256,256);rgba=b[65536:].reshape(256,256,4)[:,:,[2,1,0,3]].copy();rgba[:,:,3]=alpha
 base=Image.fromarray(rgba[:64,:64]);assert base.getpixel((24,37))[3]==0 and base.getpixel((39,37))[3]==0;base.save(source/'base.png')
 manifest['base']={'source':'plyear_face_mouth_PuffyCheeks.clip:plyear_face_base','bounds':base.getbbox()}
# User replacements take precedence over the original archive.
for override in (dest/'overrides').glob('*.png'):
 im=Image.open(override).convert('RGBA');assert im.size==(64,64);im.save(source/override.name);manifest[override.stem]={'source':'overrides/'+override.name,'bounds':im.getbbox()}
# Remove the retired muzzle filename from source and generated palettes.
for stale in dest.glob('*/acc_Furry2.png'):stale.unlink()
colors={'검정':'49434f','파랑':'6388c3','보라':'aa85c9','빨강':'c86b70','초록':'7fa479','노랑':'e5c86a','흰색':'e9e3de','갈색':'956747','주황':'d59558','회색':'a6a7ad','분홍':'e3a6bf','살구색':'f5d8c1','밝은 살구색':'fff0df'}
colorids={k:'c'+str(i) for i,k in enumerate(colors)}
for color,h in colors.items():
 target=np.array(tuple(bytes.fromhex(h)),float);folder=dest/colorids[color];folder.mkdir(exist_ok=True)
 for p in source.glob('*.png'):
  a=np.array(Image.open(p).convert('RGBA'));rgb=a[:,:,:3].astype(float);gray=rgb.mean(axis=2);alpha=a[:,:,3].copy();key=p.stem
  if key.startswith('eyeball_'):
   out=np.broadcast_to(target,rgb.shape).copy();out[gray<140]=[22,18,30]
   white=(rgb.min(axis=2)>240);out[white]=rgb[white]
  elif key.startswith('acc_halo'):out=np.broadcast_to(target,rgb.shape).copy()
  elif key=='acc_AngleWing':
   out=target[None,None,:]*(.45+gray[:,:,None]/255*.55)
  elif key in ['acc_EgleWing','acc_DemonWing']:
   out=target[None,None,:]*(.60+gray[:,:,None]/255*.40)
  elif key=='acc_blush':out=np.broadcast_to(np.array([208,99,119]),rgb.shape).copy()
  else:
   denom=196 if key.startswith('hair_') else 149
   out=np.minimum(255,target[None,None,:]*(gray[:,:,None]/denom))
   out[gray<20]=[28,24,34]
  if color=='갈색' and key in ['acc_AngleWing','acc_DemonWing','acc_EgleWing']:
   shade=(gray<180)&(alpha>0);out[shade]*=.86
  a[:,:,:3]=out.astype('uint8');a[:,:,3]=alpha;Image.fromarray(a).save(folder/p.name,optimize=True)
(dest/'manifest.json').write_text(json.dumps({'width':64,'height':64,'sourceArchiveSHA256':hashlib.sha256(archive.read_bytes()).hexdigest(),'colors':colorids,'layers':manifest},ensure_ascii=False,indent=2)+'\n')
print('Prepared',len(manifest),'source layers and',len(colors),'palette variants; base eye holes verified')
