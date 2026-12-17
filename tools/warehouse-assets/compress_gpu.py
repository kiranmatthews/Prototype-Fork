#!/usr/bin/env python3
"""GPU-compress the kept concrete and plywood maps with the project's audited KTX2 settings.

The Factory Fuss models, graffiti atlas and rust, steel and grime maps this script
also used to encode were deleted with the course on 17 December 2026."""
from pathlib import Path
import hashlib,io,json,math,os,struct,subprocess
from PIL import Image
ROOT=Path(__file__).resolve().parents[2];HERE=Path(__file__).resolve().parent
OUT=ROOT/'public/warehouse';WORK=ROOT/'.img2threejs/warehouse-art/gpu';WORK.mkdir(parents=True,exist_ok=True)
ENCODER=os.environ.get('WAREHOUSE_TOKTX','/private/tmp/nightworks-meshy/ktx/KTX-Software-4.4.2-Darwin-arm64-tools.pkg/Payload/usr/local/bin/toktx')
def digest(b):return hashlib.sha256(b).hexdigest()
def encode(raw,color,lower_left=False,normal=False):
 image=Image.open(io.BytesIO(raw));image.load();alpha='A' in image.getbands() and image.getchannel('A').getextrema()[0]<255
 source_size=image.size;alignment=b''
 if image.width%4 or image.height%4:
  limit=2**int(math.log2(max(image.size)));scale=min(1,limit/max(image.size));size=tuple(max(4,int(v*scale)//4*4) for v in image.size)
  image=image.resize(size,Image.Resampling.LANCZOS);alignment=('|aligned:'+str(size)).encode()
 codec='uastc' if normal or alpha else 'etc1s'
 key=digest(raw+color.encode()+b'|warehouse-gpu-v2'+str((lower_left,codec)).encode()+alignment);png=WORK/(key+'.png');ktx=WORK/(key+'.ktx2')
 image=image.convert('RGBA' if alpha else 'RGB')
 if not ktx.exists():
  image.save(png);options=['--encode','uastc','--uastc_quality','2','--zcmp','18'] if codec=='uastc' else ['--encode','etc1s','--qlevel','255','--clevel','3']
  subprocess.run([ENCODER,'--t2',*options,'--threads','2','--genmipmap','--assign_oetf',color,*(['--lower_left_maps_to_s0t0'] if lower_left else []),str(ktx),str(png)],check=True,capture_output=True)
 data=ktx.read_bytes();levels=struct.unpack_from('<I',data,40)[0]
 gpu=sum(((max(1,image.width>>m)+3)//4)*((max(1,image.height>>m)+3)//4)*(16 if codec=='uastc' or alpha else 8) for m in range(levels))
 return data,{'sourceSha256':digest(raw),'sha256':digest(data),'codec':codec,'sourceSize':source_size,'size':image.size,'mipLevels':levels,'gpuBlockBytes':gpu,'uncompressedRgbaBytes':sum(max(1,image.width>>m)*max(1,image.height>>m)*4 for m in range(levels)),'encodedBytes':len(data),'colorSpace':color,'orientation':'lower-left' if lower_left else 'glTF upper-left'}

materials=json.loads((OUT/'materials/provenance.json').read_text());records=[];standalone=WORK/'standalone';standalone.mkdir(exist_ok=True)
for m in materials['maps']:
 path=ROOT/'public'/m['file'];webp=path.with_suffix('.webp');master=standalone/webp.name
 if webp.exists():master.write_bytes(webp.read_bytes())
 data,report=encode(master.read_bytes(),'srgb' if m['map']=='diff' else 'linear',True,normal=m['map']=='nor_gl');target=path.with_suffix('.ktx2');target.write_bytes(data)
 records.append({**m,'file':str(target.relative_to(ROOT/'public')),'gpuFile':str(target.relative_to(ROOT/'public')),'sha256':digest(data),'bytes':len(data),'encoding':'KTX2 UASTC; original WebP retained in ignored authoring cache','gpu':report})
 if webp.exists():webp.unlink()
(OUT/'materials/provenance.json').write_text(json.dumps({**materials,'maps':records},indent=2)+'\n')
(HERE/'gpu-textures.json').write_text(json.dumps({'materials':records},indent=2)+'\n')
