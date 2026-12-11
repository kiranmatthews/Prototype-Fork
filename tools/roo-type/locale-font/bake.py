"""Register painted character cells, preserve the regional outlines and pack display pages."""
import argparse
import hashlib
import zipfile
import json
import unicodedata
from pathlib import Path
import numpy as np
from PIL import Image, ImageFont
from scipy import ndimage
from guides import ROOT, SIDE, CELL, BASE

ART = ROOT / "art/roo-locale-font"
PUBLIC = ROOT / "public/fonts/roo-locales"
CAP = 180
GUTTER = 3
PAGE = 1024
SCALE = 80
LANCZOS = Image.Resampling.LANCZOS

def bounded_alpha(image):
    """Discard almost transparent matte speckle while preserving detached marks and antialiasing."""
    pixels = np.asarray(image.convert("RGBA")).copy()
    alpha = pixels[:,:,3].astype(float)
    # Generated transparent masters can contain very low-alpha colour throughout a gutter.
    solid = alpha > 92
    if not solid.any():
        return None
    labels, total = ndimage.label(solid, np.ones((3,3)))
    counts = np.bincount(labels.ravel())
    valid = counts >= max(5, int(solid.sum() * .00045))
    valid[0] = False
    keep = ndimage.binary_dilation(valid[labels], iterations=2)
    pixels[:,:,3] = np.where(keep,np.rint(np.clip((alpha-25)*255/211,0,255)),0)
    pixels[pixels[:,:,3]==0] = 0
    out = Image.fromarray(pixels)
    bb = out.getbbox()
    return out.crop(bb) if bb else None

def grid_lines(alpha, axis):
    density = (alpha>130).mean(axis=axis)
    size = len(density)
    cuts=[0]
    for n in range(1,SIDE):
        center=round(n*size/SIDE); radius=round(size/SIDE*.14)
        local=density[center-radius:center+radius+1]
        # Prefer the middle of the actual clear gutter, avoiding adjacent accent fragments.
        score=ndimage.uniform_filter1d(local.astype(float),max(3,radius//3)) + .003*np.square(np.linspace(-1,1,len(local)))
        cuts.append(center-radius+int(np.argmin(score)))
    return cuts+[size]

def normalized(mask, size=SCALE):
    box=mask.getbbox()
    if not box: return np.zeros((size,size),dtype=bool)
    return np.asarray(mask.crop(box).resize((size,size),LANCZOS))>128

def difference(shape, guide):
    union=(shape|guide).sum()
    if not union: return 1.0
    distance=lambda mask: ndimage.distance_transform_edt(~mask)
    away=distance(guide)[shape]
    missing=distance(shape)[guide]
    return [round(float((shape&guide).sum()/union),3),
            round(float(np.mean(away>3)) if away.size else 1,3),
            round(float(np.mean(missing>3)) if missing.size else 1,3)]

def register_ink(image, guide):
    """Fit model-painted stroke cross sections to the reference when thick facets close a counter."""
    mask=guide.crop(guide.getbbox()).resize(image.size,LANCZOS)
    shape=np.asarray(mask)>95
    pixels=np.asarray(image); painted=pixels[:,:,3]>95
    if not painted.any() or not shape.any():return image
    nearest=ndimage.distance_transform_edt(~painted,return_distances=False,return_indices=True)
    yy,xx=np.mgrid[:image.height,:image.width]
    source_x=xx.astype(float)
    def spans(row):
        ends=np.flatnonzero(np.diff(np.pad(row.astype(int),(1,1))))
        return list(zip(ends[::2],ends[1::2]))
    for y in range(image.height):
        src=spans(painted[y]);dst=spans(shape[y])
        if not src:continue
        for n,(x0,x1) in enumerate(dst):
            if len(src)==len(dst):a,b=src[n]
            else:
                a,b=min(src,key=lambda span:abs(span[0]+span[1]-x0-x1))
            source_x[y,x0:x1]=np.linspace(a,b-1,x1-x0)
    chosen=np.clip(np.rint(source_x).astype(int),0,image.width-1)
    sy,sx=nearest[:,yy,chosen]
    result=pixels[sy,sx,:].copy()
    result[:,:,3]=np.asarray(mask)
    result[result[:,:,3]==0]=0
    return Image.fromarray(result)

def read_glisten(path, count):
    image=Image.open(path).convert("RGBA");w,h=image.size
    # ImageGen can put a pair on a wider canvas while retaining square internal cells.
    if w/h<1.35:raise ValueError("Expected two side-by-side grids in "+str(path))
    frames=[]
    for a,b in [(0,w//2),(w//2,w)]:
        half=image.crop((a,0,b,h));alpha=np.asarray(half)[:,:,3]
        rows=(count+SIDE-1)//SIDE
        if rows==SIDE:
            ys=grid_lines(alpha,1)
        else:
            # On the short final sheet the lighting edit centres its three rows.
            # Use occupied bands to recover the matching rows in each half.
            ink=(alpha>120).mean(axis=1)>.012
            ink=ndimage.binary_closing(ink,structure=np.ones(max(3,h//90)))
            bands=[item[0] for item in ndimage.find_objects(ndimage.label(ink)[0])
                   if item and item[0].stop-item[0].start>h/(SIDE*5)]
            if len(bands)!=rows:raise ValueError("Unexpected rows in "+str(path))
            ys=[0]+[(a.stop+b.start)//2 for a,b in zip(bands,bands[1:])]+[h]
        frames.append((half,grid_lines(alpha,0),ys))
    return frames

def glisten_mask(original, frames, x, y):
    neutral=np.asarray(original).astype(float);base=neutral[:,:,:3].min(axis=2)
    result=np.zeros((original.height,original.width,3),dtype=np.uint8)
    for frame,(sheet,xs,ys) in enumerate(frames):
        paint=bounded_alpha(sheet.crop((xs[x],ys[y],xs[x+1],ys[y+1])))
        if paint is None:raise ValueError(f"Empty glisten cell at {x}, {y} in frame {frame}")
        lit=np.asarray(paint.resize(original.size,LANCZOS)).astype(float)
        active=(lit[:,:,3]>100)&(neutral[:,:,3]>100)
        if not active.any():continue
        gain=(lit[:,:,:3].min(axis=2)-base)/np.maximum(26,255-base)
        # Retain the moving highlights in the model edit and the neutral gradient elsewhere.
        floor=max(.035,np.quantile(gain[active],.45))
        gain=ndimage.gaussian_filter(np.where(active,np.clip(gain-floor,0,.86),0),.55)
        result[:,:,frame]=np.rint(gain*255).astype(np.uint8)
    return Image.fromarray(result)

def loading_atlas(output, allrows, metrics, base):
    glyphs={(region,ch):im for ch,region,im,*_ in allrows}
    atlas=Image.new("RGBA",(1536,400));px=py=3;line=0;words={}
    for lang,region in [("de","jp"),("ja","jp"),("zh-Hans","sc")]:
        catalog=json.loads((ROOT/"src/i18n/messages"/(lang+".json")).read_text())
        word=catalog["LOADING"].upper(); entries=[]
        for ch in word:
            if ch in metrics:
                g=metrics[ch];x,y,w,h=[g[k] for k in ("x","y","width","height")]
                im=base.crop((x,y,x+w,y+h)).resize((round(w*CAP/512),round(h*CAP/512)),LANCZOS)
            else: im=glyphs.get((region,ch)) or glyphs.get(("common",ch)) or glyphs[("jp" if region=="sc" else "sc",ch)]
            if px+im.width+3>atlas.width:px=3;py+=line+6;line=0
            atlas.alpha_composite(im,(px,py));entries.append([px,py,im.width,im.height])
            px+=im.width+6;line=max(line,im.height)
        words[word]={"language":lang,"rects":entries}
    atlas=atlas.crop((0,0,atlas.width,py+line+3))
    atlas.save(output/"loading.webp",quality=94,method=6)
    return {"width":atlas.width,"height":atlas.height,"words":words}

def glyph_geometry(char, font, base):
    decomp=unicodedata.normalize("NFD",char)
    if len(decomp)==2 and decomp[0] in base and unicodedata.combining(decomp[1]):
        parent=base[decomp[0]]
        top = parent["inkTop"] if decomp[1]=="\u0327" else -.12
        bottom = 1.12 if decomp[1]=="\u0327" else parent["inkBottom"]
        return parent["inkLeft"],top,parent["inkRight"]-parent["inkLeft"],bottom-top,parent["advance"]
    mask,offset=font.getmask2(char,anchor="ls")
    l,t,r,b=mask.getbbox()
    cjk=ord(char)>=0x2e80
    scale=(1.02 if cjk else 1.17)/font.size
    origin=.88 if cjk else .95
    return ((l+offset[0])*scale, origin+(t+offset[1])*scale, (r-l)*scale, (b-t)*scale, font.getlength(char)*scale)

def restore_accent(image,guide,char,atlas,metrics):
    """Reuse the exact v10 body. Take the new cap accent from its ImageGen treatment."""
    base,mark=unicodedata.normalize("NFD",char)
    raw=np.asarray(image)[:,:,3]
    threshold=(raw>100).sum(axis=1)>1
    runs=ndimage.find_objects(ndimage.label(threshold)[0])
    g=metrics[base];x,y,w,h=[g[k] for k in ("x","y","width","height")]
    body=atlas.crop((x,y,x+w,y+h));body=body.crop(body.getbbox())
    if mark=="\u0327":
        # The cedilla joins the baseline. Isolate its painted tail below the
        # last broad row of the C, then reattach it to the shipped C body.
        widths=(raw>100).sum(axis=1)
        broad=np.flatnonzero(widths>widths.max()*.50)
        cut=min(image.height-2,max(round(image.height*.73),int(broad[-1])+1)) if broad.size else round(image.height*.80)
        tail=image.crop((round(image.width*.25),cut,round(image.width*.78),image.height))
        if not tail.getbbox():return image
        tail=tail.crop(tail.getbbox())
        lower=max(1,round(body.height*(1.12-g["inkBottom"])/(g["inkBottom"]-g["inkTop"])))
        width=max(1,min(round(body.width*.42),round(lower*tail.width/tail.height)))
        tail=tail.resize((width,lower+2),LANCZOS)
        result=Image.new("RGBA",(body.width,body.height+lower))
        result.alpha_composite(tail,((body.width-width)//2,body.height-2))
        result.alpha_composite(body)
        return result
    body_start=max(runs,key=lambda item:item[0].stop-item[0].start)[0].start
    if len(runs)>1 and body_start>=3:
        accent=image.crop((0,0,image.width,body_start))
        accent=accent.crop(accent.getbbox())
    else:
        # The model sometimes joins the accent and top rim. The input plate
        # always reserves rows 0..65 for the free mark above the v10 body.
        mark_guide=guide.crop((0,0,guide.width,66))
        mx,my,mr,mb=mark_guide.getbbox();gx,gy,gr,gb=guide.getbbox()
        sx,sy=image.width/(gr-gx),image.height/(gb-gy)
        area=(max(0,round((mx-gx)*sx)-2),0,min(image.width,round((mr-gx)*sx)+2),
              max(1,min(image.height,round((mb-gy)*sy)+1)))
        accent=image.crop(area)
        accent=register_ink(accent,mark_guide.crop((mx,my,mr,mb)))
    new_h=round(body.height*(g["inkTop"]+.12)/(g["inkBottom"]-g["inkTop"]))
    result=Image.new("RGBA",(body.width,new_h+body.height))
    scale=min(new_h*.91/accent.height,body.width*.8/accent.width)
    accent=accent.resize((max(1,round(accent.width*scale)),max(1,round(accent.height*scale))),LANCZOS)
    result.alpha_composite(accent,((body.width-accent.width)//2,0))
    result.alpha_composite(body,(0,new_h))
    return result

def package_font(output):
    archive=output.parent/"roo-image-font-v10.zip"
    temporary=archive.with_suffix(".building")
    with zipfile.ZipFile(archive) as original, zipfile.ZipFile(temporary,"w",compression=zipfile.ZIP_DEFLATED,compresslevel=6) as new:
        for member in original.infolist():
            if member.filename.startswith("roo-locales/"):continue
            data=original.read(member)
            if member.filename=="README.txt" and b"roo-locales/README.txt" not in data:
                data+=b"\\nFor Japanese, Simplified Chinese and extended Latin artwork, see roo-locales/README.txt.\\n"
            new.writestr(member,data)
        for asset in sorted(output.iterdir()):
            if asset.is_file() and not asset.name.startswith("."):new.write(asset,"roo-locales/"+asset.name)
        new.write(ROOT/"src/roo-type/bonusGrade.ts","roo-locales/bonusGrade.ts")
    temporary.replace(archive)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("work",type=Path); parser.add_argument("--partial",action="store_true")
    args=parser.parse_args()
    layout=json.loads((args.work/"sheets.json").read_text())
    metrics=json.loads(BASE.read_text())["glyphs"]
    base=Image.open(ROOT/"public/fonts/roo-counter-v10.png").convert("RGBA")
    fonts={name:ImageFont.truetype(str(args.work/(filename+ext)),177) for name,filename,ext in
           [("jp","jp",".otf"),("sc","sc",".otf"),("latin","latin",".ttf"),("symbols","symbols",".ttf")]}
    allrows=[];report=[];missing=[]
    for s in layout:
        path=ART/"masters"/(s["id"]+".png")
        if not path.exists(): missing.append(s["id"]); continue
        light=ART/"glisten"/(s["id"]+".png")
        if not light.exists() and not args.partial:missing.append("glisten/"+s["id"])
        frames=read_glisten(light,len(s["glyphs"])) if light.exists() else []
        im=Image.open(path).convert("RGBA"); alpha=np.asarray(im)[:,:,3]
        xs,ys=grid_lines(alpha,0),grid_lines(alpha,1)
        ref=Image.open(args.work/(s["id"]+".png")).convert("L")
        for i,(ch,region) in enumerate(s["glyphs"]):
            x,y=i%SIDE,i//SIDE
            guide=Image.fromarray(255-np.asarray(ref.crop((x*CELL,y*CELL,(x+1)*CELL,(y+1)*CELL))))
            image=bounded_alpha(im.crop((xs[x],ys[y],xs[x+1],ys[y+1])))
            if image is None: missing.append(s["id"]+"/"+ch);continue
            correction=ART/"repairs"/(region+"-"+format(ord(ch),"04x")+".png")
            if correction.exists():image=bounded_alpha(Image.open(correction))
            agreement=difference(normalized(image.getchannel("A")),normalized(guide))
            report.append([s["id"],i,ch,region,*agreement])
            lights=glisten_mask(image,frames,x,y)
            if agreement[0]<.67 or max(agreement[1:])>.085:
                image=register_ink(image,guide)
            decomp=unicodedata.normalize("NFD",ch)
            if len(decomp)==2 and decomp[0] in metrics and unicodedata.combining(decomp[1]):
                image=restore_accent(image,guide,ch,base,metrics)
            font=fonts["sc" if region=="sc" else "jp"] if ord(ch)>=0x2e80 else fonts["symbols" if ch=="⏱" else "latin"]
            if ch=="⤓": left,top,w,h,advance=(.09,.13,.55,.78,.74)
            else:left,top,w,h,advance=glyph_geometry(ch,font,metrics)
            size=(max(1,round(w*CAP)),max(1,round(h*CAP)))
            image=image.resize(size,LANCZOS)
            allrows.append((ch,region,image,left,top,advance,lights.resize(size,LANCZOS)))
    if missing and not args.partial:raise RuntimeError("Missing artwork: "+", ".join(missing))
    (args.work/"qa.json").write_text(json.dumps(report,ensure_ascii=False))
    output=args.work/"packed" if args.partial else PUBLIC
    output.mkdir(parents=True,exist_ok=True)
    sheets=[]; glyphs={}; canv=Image.new("RGBA",(PAGE,PAGE))
    mask_canvas=Image.new("RGB",(PAGE,PAGE))
    px=py=GUTTER; height=0
    def finish():
        nonlocal canv,mask_canvas,px,py,height
        end=min(PAGE,py+height+GUTTER)
        page=canv.crop((0,0,PAGE,end))
        name=f"glyphs-{len(sheets):02}.avif"
        page.save(output/name,format="AVIF",quality=71,speed=6,subsampling="4:4:4",max_threads=4)
        mask=mask_canvas.crop((0,0,PAGE,end)).resize((PAGE//2,(end+1)//2),LANCZOS)
        # The glisten is smooth at half resolution. Quantization makes the two independent channels lossless to encode.
        mask=mask.point(lambda v:round(v/8)*8 if v<252 else 255)
        mask.save(output/f"lights-{len(sheets):02}.webp",lossless=True,method=6)
        sheets.append([name,PAGE,end])
        canv=Image.new("RGBA",(PAGE,PAGE));mask_canvas=Image.new("RGB",(PAGE,PAGE));px=py=GUTTER;height=0
    for ch,region,im,left,top,advance,mask in allrows:
        w,h=im.size
        if px+w+GUTTER>PAGE:px=GUTTER;py+=height+GUTTER*2;height=0
        if py+h+GUTTER>PAGE:finish()
        # Bearings use 1/1000 cap units. Atlas coordinates are physical pixels.
        key=region+"/"+ch
        glyphs[key]=[len(sheets),px,py,w,h,round(left*1000),round(top*1000),round(advance*1000)]
        canv.alpha_composite(im,(px,py));mask_canvas.paste(mask,(px,py));px+=w+GUTTER*2;height=max(height,h)
    if height:finish()
    data={"version":1,"cap":CAP,"pages":sheets,"glyphs":glyphs}
    if not missing:data["loading"]=loading_atlas(output,allrows,metrics,base)
    serialized=json.dumps(data,ensure_ascii=False,separators=(",",":"))+"\n"
    (output/"metrics.json").write_text(serialized)
    if not args.partial:
        # Vite imports its source copy. The portable font uses the identical data in public.
        (ROOT/"src/roo-type/locale-metrics.json").write_text(serialized)
        package_font(output)
        checks={p.relative_to(ART).as_posix():hashlib.sha256(p.read_bytes()).hexdigest()
                for folder in ["masters","glisten"] for p in sorted((ART/folder).glob("*.png"))}
        (ART/"source-sha256.json").write_text(json.dumps(checks,indent=2)+"\n")
        qa={"drawings":len(report),"meanRawSilhouetteIoU":round(float(np.mean([row[4] for row in report])),3),
            "registeredToGuide":[[row[0],row[1],row[2],row[3]] for row in report if row[4]<.67 or max(row[5:])>.085]}
        (ART/"shape-review.json").write_text(json.dumps(qa,ensure_ascii=False,indent=2)+"\n")
    print("Packed",len(glyphs),"glyphs on",len(sheets),"pages,",sum((output/s[0]).stat().st_size for s in sheets),"bytes",flush=True)
    print("Low agreement:",[(row[2],row[4:]) for row in sorted(report,key=lambda row:row[4])[:12]],flush=True)
if __name__=="__main__":main()
