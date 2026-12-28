"""Fit the skull, fold the muzzle round the jaw hinge and dress the face."""
import numpy as np
from scipy.interpolate import CubicSpline
from fit import (FUR, GOLD, TEAL, IVORY, NOSE, LEATHER, TONGUE, THROAT, ENAMEL, TAU,
                 colors, gradient, stack, grid, meshy, smooth, fair, rgb)


def skull(face):
    # Pull the crown down into the swept hairline, tuck the teeth behind the palate.
    p, f = meshy('Head')[0]
    x, y, z = fair(p, f, 18).T
    a = smooth(.54, .88, y)
    front = smooth(-.08, .25, z)
    dx = x*6.52*(1-.11*a+.12*smooth(.34, 0, y))
    dy = y*6.8-.54-1.6*a
    dz = z*6.15 + .14 - 1.42*front*smooth(.44, .05, y)
    # Leave room for the throat when the open jaw slides up the chest.
    dz -= .806*np.maximum(0.,dz+.045)*smooth(1.54,.713,dy)
    jaw = smooth(1.27, -.25, dy) * (.6+.4*front)
    c = gradient('391d22', '773f2c', smooth(-.8, 4.8, dy))
    uv = stack(np.arctan2(dx, -dz)/TAU, dy/6)
    face.add(stack(dx, dy, dz), f, FUR, c, {'head': 1-jaw, 'jaw': jaw}, uv, soft=3)
    face.ball([0, 2.68, .0], [2.48, 1.89, 1.96], FUR, '542728', n=32, m=16)
    # Unbroken bridge and brow plane, pulled into the orbital hollows.
    def mask(x, y, z):
        sockets = np.exp(-(((np.abs(x)-.435)*3.4)**2+((y+.035)*2.25)**2))
        return stack(x, y, z - sockets*.25*smooth(0, .9, z))
    face.ball([0, 2.22, 1.49], [2.14, 1.33, 1.18], LEATHER,
              lambda x, y, z: gradient('7d3925', 'cc714a', smooth(.25, .92, z)),
              power=.85, warp=mask, n=36, m=22)
    for s in (-1, 1):
        # The rim rises out of the cheek and rolls just inside the actual
        # cornea. Narrow it at the bridge, soften the outer corner into the
        # temple, and carry the arch of the brow through the upper lid.
        u,v,f,labels = grid(36, 10)
        a,b = np.cos(TAU*u),np.sin(TAU*u)
        row = np.rint(10*v).astype(int)
        r,h,glow = np.array([
            [.683, .226, .03],[.788, .323, .07],[.857, .357, .156],[.932, .329, .66],
            [.995, .287, .743],[1.098,.214,.484],[1.239,.165,.731],[1.379,.018,.804],
            [1.473,-.159,.73],[1.609,-.462,.58],[1.686,-1.06,.4],
        ])[row].T
        edge = smooth(.815,1.661,r)
        x = s*(.94 + .654*r*a + edge*(.062+.114*a*a))
        y = 2.18 + .577*r*b + .053*a + edge*(.098+.034*a)
        z = 2.484+h - smooth(.26,.98,a)*(.112+.263*edge) + .032*b*b
        z -= smooth(.96,1.586,r)*smooth(.18,.65,b)*.102
        z += smooth(.89,1.17,r)*.124*smooth(-.19,-.961,b)
        tint = glow * (.73+.179*smooth(.308,-.756,b)+.075*np.cos(a*np.pi))
        tint *= 1-.204*smooth(.41,.852,a)
        c = gradient('51201c','e88251',tint)
        face.add(stack(x,y,z),f[:,::-1] if s>0 else f,LEATHER,c,uv=stack(u,v),labels=labels,auto=False)
        # An auricle is a succession of nested folds, so the silhouette holds up in profile.
        u, v, f, labels = grid(26, 13)
        r, h = CubicSpline(np.linspace(0, 1, 14), [
            [0,-.35],[.54,-.32],[.87,-.22],[1,.04],[.985,.23],[.90,.39],[.76,.48],
            [.63,.41],[.55,.29],[.55,.21],[.43,.15],[.29,.18],[.22,.22],[0,.19]])(v).T
        x, y = r*np.cos(TAU*u), r*np.sin(TAU*u)
        c = gradient('753026','ea8658',smooth(.02,.48,h))
        c *= (1-.23*smooth(.48,.2,r))[:,None]
        p = stack(s*(2.73 + .64*x+.15*y+.22*h), 2.23 + .82*y-.03*x,
                  .53 - x*.36 + h)
        face.add(p, f, LEATHER, c, uv=stack(x,y), labels=labels)


def smile(k):
    return .17 + .44*k + .64*k*k


def muzzle(face):
    # The smile is a single continuous loop. Each ring runs from the throat across the moist
    # inside of the lips into the muzzle, then around the outside of the jowls to the nape.
    u, v, f, labels = grid(72, 18)
    x, y = np.cos(u*TAU), np.sin(u*TAU)
    row = np.round(18*v).astype(int)
    s = smile(x)
    dx = x*x
    right = x*.5+.5
    gap = (.039+.265*right)*y
    # x radius, y, z, pigment
    profiles = [
        (0., .24+y*.0, 1.383, '250c16'),
        (1.169, .217+.27*dx+.215*x+y*.524, 1.633-.146*dx, '330c14'),
        (1.64, s+y*.489, 2.338-.642*dx, '5a171c'),
        (1.71, s+gap*1.94, 2.812-.626*dx, '84262b'),
        (1.72, s+gap*1.38, 3.116-.605*dx, '994233'),
        (1.70, s+gap, 3.20-.581*dx, '631d1b'),
        (1.76, s+gap+.05*y, 3.35-.64*dx, 'b25736'),
        (1.79, s+gap+.13*y, 3.405-.66*dx, 'ea8657'),
        (1.81, s+gap+.21*y, 3.395-.65*dx, 'df794c'),
        (1.83, s+gap+.28*y, 3.34-.62*dx, 'cf6843'),
        (1.89, s+(gap+.39*y)*1.12, 3.30-.55*dx, 'da754a'),
        (1.99, s*.91+(gap+.53*y)*1.29, 3.22-.41*dx, 'de7a4e'),
        (2.08, s*.80+(gap+.69*y)*1.23, 3.06-.38*dx, 'd16b44'),
        (2.13, .1+s*.57+(gap+.92*y)*1.18, 2.87-.45*dx, 'c86640'),
        (2.17, .23+s*.35+(gap+1.13*y)*1.08, 2.57-.42*dx, 'ba5b3c'),
        (2.21, .4+s*.25+(gap+1.31*y), 2.23-.37*dx, 'a74c30'),
        (2.21, .55+s*.22+y*1.77, 1.59-.28*dx, '93452e'),
        (1.94, .75+y*1.79, .75, '673021'),
        (.0, 1.+y*.0, .13, '632e20'),
    ]
    p = np.zeros((len(u), 3))
    pigment = np.zeros_like(p)
    for i, (r, h, z, color) in enumerate(profiles):
        j = row == i
        p[j] = stack(x*r, h, z)[j]
        pigment[j] = rgb(color)
    # The inside of the lower lip turns under the tooth roots, well
    # below the gum line even when the jaw is wide open.
    p[:,1] -= smooth(-.22, -.88, y)*np.interp(row,[0,1,2,3,4,5],[0,.126,.378,.284,.159,0])
    # Pinch a dimple at each corner. A longer fold on his left pulls the smile upwards.
    corner = smooth(.80, .996, np.abs(x))*smooth(4, 7, row)*smooth(13, 8, row)
    p[:, 2] -= corner*(.23+.08*x)
    pigment *= (1-.23*corner)[:, None]
    # Use the oblique hinge even at the mouth corners. The cheek blends over a wider arc.
    # Share a single attachment at the throat's pole. Widen the transition
    # at the smile corners so they round out when the jaw drops.
    angle = .646 + .216*smooth(7, 15, row)
    hinge = smooth(angle, -angle, y)
    jaw = .5 + (hinge-.5)*smooth(.0,1.8,row)
    jaw *= 1-.3*smooth(14, 18, row)
    # Model the nasal bridge into the top of the muzzle.
    bridge = smooth(10,15,row)*smooth(18,16,row)*np.exp(-np.square(p[:,0]/.63))*smooth(.2,.74,y)
    p[:,1] += bridge*.562
    p[:,2] += bridge*.428
    # Two shallow, curved folds where he bunches up his nose between the brows.
    crease = (np.exp(-((row-14)*2.)**2) + .74*np.exp(-((row-15)*2.)**2))*bridge
    p[:,2] -= crease*.043
    pigment *= (1.-.164*crease)[:,None]
    uv = stack(p[:, 0]*.2, p[:, 1]*.25)
    radial = np.interp(row,[0,1,2,3,4],[0,.247,.418,.547,.612])
    inside = row <= 4
    uv[inside] = stack(x*radial,y*radial)[inside]
    # Pack extra fullness into the outer lip only. Fractional leather values
    # carry its weight to the vertex shader. The gum line stays on the hinge.
    rim = smooth(4, 10, row)*smooth(15, 11, row)*smooth(-.16, -.79, y)
    face.add(p, f, np.where(row <= 3, THROAT, LEATHER + .5*rim), pigment,
             {'head': 1-jaw, 'jaw': jaw}, uv, labels, detail=-2.-smooth(16,8,row))
    # An arched row with long canines. Upper and lower teeth remain on opposite bones.
    # Number teeth from the centre of the smile. The first gaps appear
    # with the bruised and panicked portraits. Each return in the finale
    # frees another set. Leave some teeth in his knockout grin.
    losses = {
        (-1, False): [3,0,1,4], (1, False): [1,0,4,5],
        (-1, True): [1,5,3,0], (1, True): [3,2,5,0],
    }
    for sign in (-1,1):
        edges = [0,.549,1.028,1.379,1.614]
        for i,(x0,x1) in enumerate(zip(edges,edges[1:])):
            for lower in [False, True]:
                fang = i == 2
                # Keep the detail on the exposed crown and fangs. The
                # four narrow molars tuck inside the cheek.
                u,v,f,labels = grid(10, 8) if i == 3 else grid(16, 12)
                angle = u*TAU
                def soften(x):
                    return np.sign(x)*np.abs(x)**.42
                r = np.sin(np.pi*v)**.42
                d = soften(np.cos(angle))*r
                h = soften(-np.cos(np.pi*v))
                z = soften(np.sin(angle))*r
                taper = .757+.342*h*(-1 if lower else 1) if fang else 1.009+.032*h
                x = sign*((x0+x1)*.5+d*taper*(x1-x0)*.52)*(.908 if lower else 1)
                k = x/1.7
                height = (h*.276-.416 if lower else h*.308-.018) + smile(k)
                height -= (.129 if lower else .071)*k*k
                if lower:
                    # The jaw becomes thin behind the corners of a deep
                    # frown. Seat the roots inside that taper without
                    # changing the height or silhouette of the bite.
                    seat = smooth(.39,.736,abs(k))*(1-h)*.5
                    height += .286*seat
                    x *= 1-.051*seat
                if fang:
                    height += (.174*(h+1) if lower else -.17*(1-h))
                depth = 2.968-.578*k*k-.191*int(lower)+.159*z*taper-.131*smooth(.736,.99,abs(k))
                if lower:
                    depth -= .049*(1-smooth(-.62,.41,h))+.027*k*k
                c = gradient('c78d63', 'ffedcd', smooth(-.76,.78,z)*(.89+.115*(h if lower else -h)))
                if lower:
                    c *= (.55+.45*smooth(-.874,.251,h))[:,None]
                face.add(stack(x,height,depth), f, IVORY, c, 'jaw' if lower else 'head',
                         stack(u,v),labels,detail=-3)
                loss = losses[sign,lower][i]
                if loss:
                    face.loose.append((loss,sign,face.parts.pop()))

    # One continuous surface from the dark pharynx to the cupped tongue,
    # then under the lower teeth and up into the inside of the lower lip.
    # The front ridge scallops up into the spaces between tooth roots.
    u,v,f,labels = grid(56,24,closed=False)
    margin = np.array([
        [0, -.56,1.111,.0], [3, -.457,1.57,.0], [8,-.439,1.982,.146],
        [13,-.483,2.404,.314], [16,-.478,2.591,.517], [17,-.39,2.674,.787],
        [18,-.369,2.787,.812], [19,-.403,2.871,.934], [20,-.439,2.958,1.],
        [21,-.483,3.012,.91], [22,-.553,3.053,.774], [23,-.686,3.036,.486],
        [24,-.86,2.741,.173]])
    h,z,tone = CubicSpline(margin[:,0],margin[:,1:])(24*v).T
    x = (u-.5)*3.374
    k=x/1.7
    ripple=np.cos(4.018*np.pi*x)*smooth(.578,.69,v)*smooth(.97,.78,v)
    h+=smile(k)-.074*k*k+.039*ripple+.04*smooth(.614,.92,abs(k))
    z-=.622*k*k+.018*ripple
    # Lower the far end of the tongue, build a full rounded tip and split
    # the light along the shallow furrow down its centre.
    across=x-.036-.054*(z-2.1)
    reach=2.681-.27*across*across
    side=1.-smooth(.682,1.164,abs(across))
    back=smooth(1.146,2.246,z)
    dome=(.105+.387*back)*smooth(2.791,2.414,z)*side*smooth(.745,.558,v)
    groove=np.exp(-45*across*across)*smooth(.048,.38,v)
    h+=dome*(1.-.131*groove+.061*np.sin(5.14*x))
    h-=.278*side*smooth(.721,.414,v)*(1.-back)
    gums=colors(gradient('310917','b84148',tone),.91-.069*ripple)
    rounded = z - .429*across*across
    tip=smooth(1.596,2.409,rounded)*side*smooth(.748,.554,v)
    crest=np.exp(-np.square((rounded-2.257)*13.7))*smooth(.914,.252,abs(across))
    tongue=colors(gradient('370b1a','f9756a',tip),.941-.208*groove+.051*across+.126*crest)
    flesh = smooth(reach+.046,reach-.018,z)*smooth(.737,.596,v)*smooth(1.116,.818,abs(across))
    colour = gums + (tongue-gums)*flesh[:,None]
    # Turn the ends of the gum back inside the jaw. At full stretch the
    # smile straightens while the underside of the jowl hardly moves.
    # Ease off that expression under the roots of the last molars.
    outside = smooth(.68,.969,abs(x)/1.69)
    tuck = smooth(.816,1,v)
    x *= (1.-.072*tuck)*(1.-.072*outside)
    h += tuck*(.054+.124*outside) + .047*outside*smooth(.26,.78,v)
    # Round the tongue down into the floor of the mouth. Its root needs
    # to pass *under* the wall even when Luke bellows with his head back.
    rear = smooth(.481,.0,v)
    x *= 1.-.626*rear
    z += .36*smooth(.264,0,v)+.516*rear*k*k-.188*smooth(.413,.173,v)
    h += (-.632+.43*x+.46*x*x-h)*rear
    h += .097*smooth(.242,.014,v)*smooth(-.29,-.932,k)
    h -= (.336+.234*k)*smooth(.493,.994,abs(k))*smooth(.721,.29,v)*(1.-.257*rear)
    face.add(stack(x,h,z),f[:,::-1],TONGUE,colour,'jaw',stack(u,v),labels,auto=False,
             detail=-3.+.613*tuck*outside)
    # The tip rolls out on the knockout. Contours around the fold stay
    # continuous even in silhouette. The last five describe the round end.
    s,t,tri,labels = grid(28,18)
    section = np.pi*.5*np.clip((t*18-13)/5,0.,1.)
    r = np.cos(section)
    labels[t == 1.] = labels[-1]
    rolled = stack(.43*np.cos(TAU*s)*r, -.49+.124*np.sin(TAU*s)*r, 1.41+.42*t)
    face.add(rolled,tri,TONGUE,'b83932','jaw',stack(s,t),labels,auto=False,detail=-6)


def nose(face):
    # Recess the nostrils into a single raised pad, allowing for a separate bridge.
    u,v,f,labels = grid(64, 32)
    t = TAU*u
    def power(x,a):
        return np.sign(x)*np.abs(x)**a
    x, y, z = np.sin(t)*np.sin(v*np.pi), -np.cos(v*np.pi), np.cos(t)*np.sin(v*np.pi)
    ax = np.abs(x)
    d = np.hypot((ax-.51)*2.93, (y+.18-.71*(ax-.49))*3.46)
    nostril = smooth(1.33,.43,d)*smooth(.19,.65,z)
    bridge = np.exp(-23*x*x)
    c = gradient('543a33', '120909', smooth(1.24,.68,d)*smooth(.15,.6,z))
    c *= (.83+.2*smooth(-.8,.41,y))[:,None]
    p = stack(.897*power(x,.88), 1.317+.365*power(y,.94)+.125*x*x-.068*bridge,
              3.127+.451*power(z,.83)-.203*nostril+.071*bridge-.164*y)
    face.add(p,f,NOSE,c,uv=stack(u,v),labels=labels)


def locks(hair):
    # Broad locks with a painted root, warm ridge and splitting ends.
    rng = np.random.default_rng(775)
    def tuft(path, r, low, high, bone='head', n=10, m=10, **kw):
        fibres = 3 if m>=16 else 2 if r>.37 else 1
        mid = path[len(path)//2]
        lay = (mid[0]*.143,.194,1.) if 0.<mid[1]<2.33 and mid[2]>1.09 else None
        if bone == 'jaw':
            kw['detail'] = 1.5
        hair.stroke(path,[.171*r,.87*r,r,.83*r,.53*r,.22*r,.004], FUR,
                    lambda u,v:gradient(low, high, (.77+.23*np.sin(u*TAU))*smooth(.03,1.06,v+.11)),
                    bone,n=n,m=m,flute=.038,shift=rng.random(),fibres=fibres,lay=lay,**kw)
    hair.ball([0,3.396,.196],[2.391,1.405,2.198],FUR,'4d2424',n=39,m=17,power=1.)
    for s in [-1,1]:
        # Temples.
        for i in range(4):
            tuft([[s*1.37,3.18-i*.24,1.02],[s*(2.09+.07*i),2.93-.33*i,1.07],
                  [s*(2.69+.07*i),2.25-.28*i,.04]],
                 .54,'33171b','7e3e26',aspect=.95)
        # Black swept brows and a short second tuft at the arch.
        brow = [[s*x,y+(s*.07*k),z] for x,y,z,k in [
            (.103,2.402,2.664,0),(.50,2.489,3.026,.15),(1.06,2.80,2.889,.65),
            (1.51,3.02,2.42,1),(1.79,2.89,2.08,1),(1.93,2.53,1.98,1)]]
        hair.stroke(brow,[.027,.192,.288,.297,.274,.167,.006],FUR,
                    lambda u,v: gradient('221317','482724',.23+.6*np.cos(u*TAU)**2),n=14,m=20,aspect=.95,flute=.03,fibres=3,detail=-4)
        for i in range(3):
            tuft([[s*1.28,2.89+.05*i,2.39],[s*1.61,2.96+.073*i,2.26],
                  [s*(1.98-.063*i),2.58+.17*i,1.925]],.151,'291417','512620',detail=-4)
        # Toffee whiskers in two layers, sweeping away from the lips.
        for x,y,z,tx,ty,tz,r in [
            (1.72,2.29,1.33,3.14,.72,1.32,.53),
            (1.78,1.96,1.19,3.32,.19,1.27,.58),
            (1.77,1.44,1.32,3.14,-.31,1.06,.61),
            (1.73,1.15,1.12,2.80,-.89,1.15,.57),
            (1.85,.91,1.18,2.22,-1.14,1.30,.58),
            (1.68,1.91,1.68,3.24,1.07,1.83,.33),
            (1.75,1.73,1.71,3.1,.51,2.07,.45),
            (1.82,1.46,1.79,2.97,-.13,1.97,.46),
            (1.74,1.10,1.8,2.57,-.7,1.93,.44),
            (1.72,.91,1.6,1.99,-1.,1.66,.42)]:
            tuft([[s*(x+.056),y,z-.449],[s*(.46*x+.54*tx+.201), .49*(y+ty)+.13, .5*(z+tz)+.057],
                  [s*tx,ty,tz]],r,'66301c','f6b466',aspect=.77)
        # A finer outer layer breaks the whiskers into small, asymmetrical tips.
        for i in range(8):
            a = i/7
            tx = 3.273 + .123*np.sin(np.pi*a) - 1.126*a*a + rng.uniform(-.103,.08)
            y = 1.949 - 1.229*a
            end = 1.177 - 2.116*a + rng.uniform(-.125,.112)
            z = 1.523+.331*np.sin(a*np.pi)
            tuft([[s*1.621,y+.144,1.016],[s*(2.26+.028*i),y-.226*a,z+.084],
                  [s*(.68*tx+.866), y*.578+end*.422, z+.102-.182*a],
                  [s*tx,end,z-.226]],rng.uniform(.103,.217),
                 'a35628',rng.choice(['fbb563','faaf5a','eba95d']),n=7,m=10)
        # A second silhouette beneath the band, up to the nape.
        for i in range(7):
            t=.36+i*.431
            x,z=np.sin(t),np.cos(t)
            x1,z1=np.sin(t+.424),np.cos(t+.424)
            radius=2.433-.269*abs(x)
            tuft([[s*x*1.78,3.317,1.539*z],[s*x*2.219,2.81,2.135*z],
                  [s*x1*2.44,1.891,2.33*z1],[s*x1*radius,1.23+rng.uniform(-.21,.34),2.691*z1-.278]],
                 .68,'2e1617','632919',normal=(s*x,0,z),aspect=.811,n=9,m=11)
        for i in range(4):
            tuft([[s*.37,2.544,3.071],[s*.75,2.851+.039*i,2.882],
                  [s*1.14,2.866+.046*i,2.723],[s*(1.654+.069*i),3.027+.014*i,2.331]],
                 .126,'261619','512724',n=7,m=10,detail=-4)
    # A tapered ginger goatee tied to the jaw.
    for x in [-.47,.48,-.24,.24,0]:
        a=abs(x)
        tuft([[x*.43,-.802,2.743],[x,-1.211+a*.12,2.988],[x*1.23,-1.977+.93*a,2.61]],
             .33 if x==0 else .245,'854124','ffc072','jaw',aspect=1)
    for x in [-.5,-.36,-.23,-.05,.097,.223,.43]:
        a=abs(x)
        tuft([[x*.47,-.961,2.831],[x*.77,-1.177,3.096],[x*.836,-1.911+.615*a,2.765]],
             .136,'ad6938','ffc678','jaw',n=7,m=9)
    # Hand-combed crest. Unequal arcs and tips form a readable windswept silhouette.
    def comb(arc, r, tint, normal=(0,0,1)):
        tuft(arc,r,'4a211c',tint,aspect=1.064,n=16,m=20,twist=.28,normal=normal)
    for side in (-1,1):
        comb([[.08,3.35,-.24],[side*.73,4.012,-.74],[side*.914,4.175,-1.48],
              [side*.78,3.914,-2.282]],.854,'793520',normal=(1,0,0))
    comb([[1.27,3.342,-.14],[1.486,4.046,-.117],[1.574,4.481,-.399],[1.667,4.592,-1.16]],
         .759,'753328',normal=(1,0,0))
    comb([[-1.32,3.433,.426],[-1.859,4.208,.636],[-2.517,4.466,.81],[-3.272,3.69,1.03]],.672,'964323')
    comb([[.17,3.279,.034],[.256,4.38,.059],[-.226,5.116,.172],[-.941,5.457,.34],[-1.634,5.304,.41]],
         .92,'ad4a25')
    comb([[1.098,3.248,.609],[1.201,4.298,.702],[1.133,5.009,.612],[.761,5.481,.524],[.224,5.791,.417]],
         .548,'c1562b')
    comb([[.53,3.337,.868],[.106,4.61,1.062],[-.513,5.411,1.226],[-1.583,5.971,1.321],
          [-2.714,5.858,1.339]],.758,'db692f')
    comb([[.486,3.508,1.279],[-.18,4.52,1.587],[-1.125,5.01,1.686],[-2.343,5.042,1.805],
          [-3.432,4.617,1.959]],.717,'c15b29')
    comb([[-.612,3.417,1.032],[-1.348,4.182,1.451],[-2.18,4.254,1.472],[-2.91,3.88,1.373],
          [-3.469,3.028,1.171]],.552,'ae4c26')

    # Comb smaller, less regular strands across each parting. The broad shapes
    # carry the silhouette at play distance, the flyaways split up the rim light.
    for arc in [
        [[1.89,3.27,-.46],[1.92,4.027,-.522],[1.83,4.35,-1.176],[1.47,4.04,-1.945]],
        [[1.17,3.51,1.43],[1.391,4.046,1.139],[1.39,4.71,.921],[1.011,5.537,.362]],
        [[1.286,3.091,.705],[1.591,4.151,.404],[1.52,4.786,.11],[1.004,5.258,-.428]],
        [[1.632,3.251,1.172],[2.04,4.109,.711],[2.02,4.389,-.083],[1.715,4.358,-1.159]],
        [[-1.74,3.459,-.66],[-1.638,4.214,-.931],[-1.249,4.586,-1.522],[-.563,4.48,-2.092]],
        [[-1.08,3.78,-.7],[-1.17,4.435,-1.146],[-1.48,4.62,-1.51],[-1.538,4.58,-2.141]],
        [[.13,3.892,-1.59],[.349,4.26,-1.31],[.233,4.664,-1.15],[-.35,5.221,-1.27]],
    ]:
        tuft(arc,.399,'462121','973f23',aspect=.962,n=8,m=12,normal=(1,0,0))
    for arc,r,hue in [
        ([[.116,3.711,1.82],[-.567,4.48,2.091],[-1.21,4.834,2.069],[-2.208,4.954,1.95],[-3.302,4.456,1.805]],.246,'b85a29'),
        ([[.152,3.711,1.728],[-.877,4.529,2.04],[-1.672,4.78,2.007],[-2.341,4.741,1.91],[-3.141,4.329,1.796]],.147,'dc7839'),
        ([[.178,3.72,1.694],[-.438,4.643,2.034],[-1.475,5.175,2.019],[-2.329,5.151,1.976],[-3.368,4.829,1.963]],.218,'c4632f'),
        ([[.121,3.683,1.49],[-.542,5.236,1.833],[-1.66,5.697,1.473],[-2.213,5.849,1.447],[-2.875,5.694,1.378]],.313,'dc6f33'),
        ([[.611,3.452,1.203],[.71,4.616,1.36],[.057,5.447,1.489],[-.99,6.081,1.246],[-2.329,6.,1.137]],.288,'e67836'),
        ([[-1.371,3.476,1.087],[-1.92,4.02,1.663],[-2.388,4.287,1.706],[-3.064,4.034,1.467],[-3.415,3.267,1.186]],.279,'b05227'),
        ([[-1.167,3.592,1.234],[-2.029,4.119,1.704],[-2.621,4.067,1.669],[-3.056,3.774,1.39],[-3.337,3.044,1.103]],.166,'c86a35'),
    ]:
        tuft(arc,r,'732e1c',hue,aspect=1.064,n=9,m=16,twist=.267)


def diadem(band):
    def rim(t):
        return 3.62-.36*np.exp(-5*np.sin(t)**2)*np.maximum(0,np.cos(t))+.097*np.cos(t*4)

    # Alternating inlaid metal and enamel. The band rises slightly above both brows.
    u, v, f, labels = grid(60, 10, wrap=True)
    t = TAU*u
    x, z = np.sin(t), np.cos(t)
    level = rim(t)
    profile = np.array([[-.1,-.31],[.082,-.31],[.127,-.27],[.122,-.17],[.071,-.136],
                        [.075,.132],[.12,.166],[.126,.254],[.071,.293],[-.16,.293],[-.1,-.31]])
    i = np.round(v*10).astype(int)
    r,h = profile[i].T
    p = stack((2.43+r)*x,level+h,(2.226+r)*z+.24)
    band.add(p,f,GOLD,'faa836',uv=stack(u,v),labels=labels)
    u,v,f,labels=grid(60,2)
    t = TAU*u
    x,z = np.sin(t),np.cos(t)
    level = rim(t)
    band.add(stack(2.522*x,level+(v-.5)*.32,2.318*z+.24),f,TEAL,'146965',
             uv=stack(u,v),labels=labels)
    for size,z,material,tint in [(.563,2.639,GOLD,'ffc048'),(.438,2.768,NOSE,'632717'),(.372,2.829,ENAMEL,'0edbc9')]:
        # Cut square jewel with a raised, faceted table.
        u,v,f,labels=grid(4,4)
        angle = TAU*u
        r = size*np.interp(v,[0,.25,.5,.75,1],[.61,1,1,.71,0])
        h=np.interp(v,[0,.25,.5,.75,1],[-.2,-.06,.003,.109,.108])
        p=stack(r*np.cos(angle),3.607+1.108*r*np.sin(angle),z+h)
        band.add(p,f,material,tint,uv=stack(u,v),labels=labels)
    def leaf(side):
        # Repoussé gold leaves, chamfered with a central vein. Raise the side
        # petals proud of the ribbon, then let them sink back into the pointing tips.
        u,v,f,labels=grid(10,8)
        a=TAU*u
        r = np.sin(np.pi*np.power(v,.749))**.926*.132 + .002
        d = np.abs(np.cos(a))
        x = side*(.189+.441*v) + r*np.cos(a)
        y = 3.827 + (.732-.222*abs(side))*v - side*r*np.cos(a)*.64
        z = 2.621-.269*v*v+.06*v-.053*abs(side) + r*(.63*np.sin(a)+.516*(1-d)**3)
        c = gradient('bf7129','ffda71',.32+.631*(1-d)*v+.327*v)
        band.add(stack(x,y,z),f,GOLD,c,uv=stack(u,v),labels=labels)
    leaf(0)
    for s in (-1,1):
        leaf(s)
        # Press a repeating double scroll into the malachite. Bending both the
        # baseline and the relief round the band keeps it flush in profile.
        for i in range(4):
            offset = .357 + i*1.033
            arc = np.array([[.0,-.061],[.253,-.01],[.526,.089],[.767,.102],[.916,.011],
                            [.844,-.076],[.682,-.071],[.651,-.004],[.737,.022]])
            t = s*(offset+arc[:,0])/2.524
            swell = .02+.111*np.maximum(0.,1-(offset+arc[:,0])/.804)
            path = stack((2.522+swell)*np.sin(t),rim(t)+arc[:,1],
                         (2.318+swell)*np.cos(t)+.24)
            band.stroke(path,[.009,.05,.041,.059,.051,.043,.001],
                        GOLD,'f8bb49',n=6,m=15,normal=(np.sin(t[3]),0,np.cos(t[3])),aspect=1.06)
        band.stroke([[s*.187,3.259,2.73],[s*.389,3.426,2.674],
                     [s*.634,3.553,2.585],[s*.819,3.576,2.518]],
                    [.066,.078,.066,.003],GOLD,'ffd977',n=7,m=9)
    u,v,f,labels=grid(10,26,wrap=True)
    a,b=TAU*u,TAU*v
    r=.31+.082*np.cos(a)
    band.add(stack(3.073+.687*r*np.cos(b)-.061*np.sin(a),1.734+r*np.sin(b),
                   .878+.73*r*np.cos(b)+.058*np.sin(a)), f,GOLD,'ffb13a',uv=stack(u,v),labels=labels)
