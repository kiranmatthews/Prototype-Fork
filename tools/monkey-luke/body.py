"""Build out the pelt, arms, wrists and hands on the original chain."""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree
from fit import (frame, contour, FUR, GOLD, TEAL, LEATHER, NAIL, ENAMEL, TAU, colors, gradient, stack, grid,
                 meshy, rattle, smooth, mix, fair, length, rgb, units)


def profile(y, control):
    keys = np.asarray(control)
    return PchipInterpolator(keys[:,0],keys[:,1:],extrapolate=True)(y).T


def weights(y, centres):
    """Blend only the two adjacent bones at any cross section."""
    joints = list(centres)
    w = np.zeros_like(y)
    values = {}
    for k in range(len(joints)-1):
        i, j = joints[k:k+2]
        t = smooth(centres[i],centres[j],y)
        values[i] = 1-t-w
        w = 1-t
    values[joints[-1]] = 1-w
    return values


def spine(y):
    return weights(y,{'pelvis':.51,'spine_01':2.39,'spine_02':4.19,'spine_03':6.38,'neck_01':8.95})


def chest(body):
    body.parent = 'root'
    # Interpolate the outside of the Meshy torso across the two arm holes. Retain the
    # soft irregular contour, widening the upper body into the ape's huge shoulder girdle.
    pp,ff = meshy('Torso')[0]
    sx,sy,sz = fair(pp,ff,2).T
    radius = np.hypot(sx,sz*1.32)
    phi = np.arctan2(sx,sz)
    tree = cKDTree(stack(np.sin(phi),np.cos(phi),sy*3.4))
    u,v,f,labels = grid(84, 64)
    t = TAU*u
    y = np.interp(v, [0,.07,.22,.86,1],[-1.727,-.1,3.15,7.63,9.32])
    angle = np.sin(t)
    forward = np.cos(t)
    d,nn = tree.query(stack(angle,forward, .33*np.clip(y,1,8)-1.88), 12)
    w = np.exp(-np.square(d/.239))
    base = np.sum(radius[nn]*w,axis=1)/np.maximum(1.e-9,w.sum(axis=1))
    width,depth,cz = profile(y,[
        [-1.727,1.98,1.677,-.142],[-.3,2.56,2.03,.01],[1.5,2.68,2.09,.035],[3,3.11,2.34,.14],
        [4.55,4.12,2.28,.108],[6.18,4.56,2.32,.111],[7.01,4.55,2.31,.078],
        [7.95,3.81,2.2,.19],[8.71,2.51,1.91,.45],[9.32,.0,.0,.63]])
    shape = 1 + .62*np.clip(base-.29,-.075,.091)
    x,z = width*angle*shape,depth*forward*shape+cz
    front = smooth(.03,.76,forward)
    a = abs(x)
    # The fur line folds in around the paired chest and upper abdomen.
    y0 = 5.78-.12*(a-1.77)
    r = np.hypot((a-1.69)/1.82,(y-y0)/1.44)
    muscle = smooth(1.18,.128,r)**.62
    hollow = np.exp(-np.square((y-4.26+.065*a)*5.52))*smooth(3.4,1.93,a)
    sternum = np.exp(-(x/.213)**2)*smooth(3.85,5.43,y)
    abs0 = np.hypot((a-.88)/1.238,(y-3.52)/1.194)
    lower = np.hypot(a/1.13,(y-2.51)/1.83)
    z += front*(.751*muscle + .32*smooth(1.18,0,abs0) + .234*smooth(1.5,0,lower)
                - .142*hollow-.188*sternum)
    mask = np.minimum(np.minimum(r,abs0),lower)*.975
    patch = smooth(1.172,.866,mask+.031*np.sin(t*49)*np.sin(y*3))*front
    patch *= smooth(1.02,2.47,y)
    shade = .901+.144*smooth(1.,6.45,y) - .17*hollow - .18*sternum - .54*smooth(5.91,7.94,y)*front
    chest = gradient('703223','d78a61',(.759*muscle+.36*smooth(1.02,.01,abs0)+.23)*front)
    c = mix(gradient('391b1e','653323',smooth(1,7.5,y)), chest, patch)
    # Follow the sternum with short staggered strokes. Use a gentler lay below it.
    centre = np.hypot(x,.58)
    lay = y*.493 - .231*(centre-1.79)*(smooth(4.33,5.87,y)*1.9-.83)
    lay += .021*np.sin(t*6.+y*1.77)
    uv = stack(lay,x*.464+.094*y)
    body.add(stack(x,y,z),f,FUR,colors(c,shade),spine(y),uv,labels,detail=3)
    body.ball([0,8.05,.82],[2.03,1.87,1.92],FUR,'492321','neck_01',n=26,m=16)


def limb_points(radii, length_unit):
    # The shoulder bulb and the two cut rings are kept welded during the fit. Spread the
    # shoulder end down the long axis to put enough rings either side of the elbow.
    p,f,t,r = rattle()
    a = units(p[:,[0,2]])
    v = np.interp(t,[0,.052,.177,.315,.64,.87,.94,1],[0,.098,.276,.392,.596,.751,.897,1])
    R, = profile(v, radii)
    residual = r - np.interp(t, [0,.045,.131,.182,.29,.52,.72,.832,.93,.976,1],
                             [.008,.066,.059,.045,.038,.043,.054,.052,.045,.036,.006])
    d = R * (1 + .81*residual)
    return a[:,0]*d,v*length_unit,a[:,1]*d,v,f


def arms(body):
    for side,s in (('l',1), ('r',-1)):
        upper,lower,hand = [k+'_'+side for k in ('upperarm','lowerarm','hand')]
        body.parent = 'root'
        # Deltoids turn half way with the upper arm and half with the clavicle.
        body.ball([s*4.11,7.17,.29],[2.193,1.985,2.034],FUR,'632f20',
                  {upper:.43,'clavicle_'+side:.57},rot=(0,0,-s*.44),n=28,m=17)
        body.parent = upper
        L = length(upper)
        x,y,z,t,f = limb_points([(0,.004),(.043,1.18),(.127,1.881),(.204,1.923),(.371,1.951),
                                 (.52,1.833),(.64,1.692),(.78,1.432),(.86,1.246),(.942,.937),(.982,.56),(1,.004)],L+2.39)
        y -= 1.31
        z = z + .294*np.exp(-((t-.56)/.169)**2)
        muscle = .86 + .15*smooth(-1.,1.4,z)
        body.add(stack(x,y,z),f,FUR,colors(gradient('612d20','432124',t),muscle),
                 uv=stack(np.arctan2(x,z)/TAU*2,t),soft=2)
        body.parent = lower
        L = length(lower)
        x,y,z,t,f = limb_points([(0,.005),(.056,.92),(.154,1.169),(.26,1.471),(.403,1.824),
                                 (.53,1.741),(.628,1.28),(.744,1.028),(.828,.833),(.891,.684),(.941,.532),(.976,.251),(1,.004)],L+1.853)
        y -= 1.205
        # Ease the last part of the forearm into the wrist. A deep hand bend must
        # never expose the round end of the arm through the back of the hand.
        y -= .513*smooth(.82,1.,t)
        z += .129*np.sin(t*3.1)
        palm = smooth(.824,1.,t)
        body.add(stack(x,y,z),f,FUR,mix(gradient('703422','401f21',t),rgb('aa5133'),smooth(.781,.821,t)),
                 {lower: 1-palm, hand:palm}, uv=stack(np.arctan2(x,z)/TAU*2,t),soft=2)


def pelt(coat):
    rng = np.random.default_rng(3290)
    def tuft(path,r,low,high,bone=None,normal=(0,0,1),n=9,m=8,aspect=.703):
        mid = path[1]
        lay = (mid[0]*.081, (mid[1]-7.11)*.712, mid[2]-.518) if coat.parent=='root' else normal
        coat.stroke(path, [.124*r,.794*r,r,.697*r,.298*r,.005],FUR,
                    lambda u,v:gradient(low,high,(.72+.247*np.sin(u*TAU))*smooth(.04,.96,v+.043)),
                    bone,normal=normal,n=n,m=m,flute=.039,shift=rng.random(),detail=2.25,
                    twist=rng.uniform(-.462,.41),aspect=aspect,fibres=3 if r>.54 else 2,lay=lay)
    for side,s in (('l',1), ('r',-1)):
        upper,lower = 'upperarm_'+side,'lowerarm_'+side
        coat.parent = 'root'
        # Dark collar on the front. Strands change direction where the pelt splits.
        for i in range(7):
            k=i/6
            x=2.46*k
            tuft([[s*(x+.82),7.48,1.76],[s*(x+.61),7.113+.294*k,2.39-.131*k*k],
                  [s*(x+.092*s),6.096+.313*k+.081*np.sin(i*2.2+s),2.732-.191*k*k]],.48+.083*k,'321421','723924','spine_03')
        for i in range(8):
            k=i/7
            y=6.321-3.09*k
            x=3.671-.849*k+.112*np.sin(i*2.69+s)
            z=1.019+.049*k
            tuft([[s*x,y+.879,z-.152],[s*(x+.096),y+.285,z+.21],
                  [s*(x-.61),y-.884,z+.312]],.504,'411e1d','69331f',spine(np.asarray(y)))
        # Broad shoulder masses, then small groups parting in different
        # directions. Bury their roots under the collar and keep the longest
        # strands on the outer contour, over the turn of the deltoid.
        bone = {'clavicle_'+side:.86,upper:.14}
        for i in range(6):
            k=i/5
            x=2.214+1.884*k
            y=7.891-.819*k+rng.uniform(-.141,.161)
            z=.619+1.077*np.sin(.764*k*np.pi)+rng.uniform(-.127,.158)
            tip=4.977+1.719*np.sin(k*2.21)+rng.uniform(-.336,.236)
            arc=[[s*x,y-.381,z-.23],[s*(x+.657),y+.246,z+.437],
                 [s*(.48*x+.52*tip),y+.57-.784*k,z+.558],
                 [s*tip,y+.26-2.067*k+rng.uniform(-.226,.317),z+.286]]
            tuft(arc,.829-.137*k,'31121a',rng.choice(['632a1a','6d3021','76331b']),
                 bone,aspect=.941,n=10,m=11)
        for i in range(7):
            k=i/6
            h=7.817-.611*k+rng.uniform(-.201,.144)
            w=2.107+1.382*k
            d=-.669+2.603*k
            tip=5.343+1.47*k+rng.uniform(-.5,.449)
            arc=[[s*w,h,d],[s*(w+.962),h+.797,d+.254],
                 [s*(.579*tip+1.527),h+1.287-.563*k,d+.299],
                 [s*tip,h+.932-1.97*k+rng.uniform(-.37,.506),d+.151]]
            tuft(arc,.574-.152*k,'40171b',rng.choice(['914321','9d3916','782918']),
                 bone,n=9,m=11,aspect=.966)
        # Copper guard hairs share a root and diverge towards the tip.
        for i,(x,y,z,dip,reach) in enumerate([
            (1.69,7.57,1.45,.21,2.94),(2.15,7.48,1.689,.539,3.167),
            (2.61,7.18,1.966,.961,3.165),(2.88,6.91,1.812,1.47,2.417),
            (3.11,6.41,1.729,1.618,2.046),
        ]):
            tip=x+reach+rng.uniform(-.247,.238)
            crown=y+.794+rng.uniform(-.143,.213)
            z+=rng.uniform(-.077,.12)
            end=crown-dip+rng.uniform(-.133,.157)
            arc=[[s*x,y-.081,z-.43],[s*(x+.661),crown-.277,z+.477],
                 [s*(.58*x+.42*tip+.43),crown-dip*.21,z+.867],[s*tip,end,z+.482]]
            tuft(arc,rng.uniform(.456,.623),'421d19',rng.choice(['b54922','9b391b','86351f']),
                 'clavicle_'+side,n=9,m=12,aspect=.838)
            # Over the two fullest shoulder locks the fine strands follow
            # the outside of the arc, still meeting it at both ends.
            lift = .105 if i == 2 else .156 if i == 3 else 0.
            for j in range(2):
                spread=.194+.152*j-.306*max(0,i-3)
                brush=[[s*x,y-.164,z-.314],[s*(x+.793),crown-.388-.183*j,z+.591+lift],
                       [s*(tip-1.161),crown-dip*.228-.226*j,z+1.139+.76*lift],
                       [s*(tip-.092+rng.uniform(-.312,.311)),end-spread+rng.uniform(-.233,.173),z+.609]]
                tuft(brush,rng.uniform(.173,.263),'5d2018',rng.choice(['c45626','863420','994624']),
                     'clavicle_'+side,n=7,m=10,aspect=.787)
        # Fine collar feathering. Vary both length and direction through the part.
        for i in range(8):
            k=i/7
            x=2.511*k
            tip=x-.116+rng.uniform(-.093,.116)
            tuft([[s*(x+.749),7.338,1.987],[s*(x+.179),6.771+.264*k,2.496-.277*k*k],
                  [s*tip,6.067+.518*k+rng.uniform(-.169,.133),2.762-.318*k*k]],
                 .289,'35171c','74331d','spine_03',n=7,m=9)
        # Run each lock partway round the arm. Leave a clean strip of
        # darker short fur between the tips and the rolled gold cuff.
        for parent,count in ((upper,10),(lower,13)):
            coat.parent=parent
            for i in range(count):
                a=(i+rng.uniform(-.194,.194))*TAU/count
                drift=rng.uniform(-.162,.171)
                def strand(y,r,d,z=0):
                    angle=a+drift*d
                    return [np.cos(angle)*r,y,np.sin(angle)*r+z]
                off=rng.uniform(-.36,.396)
                if parent==upper:
                    arc=[strand(.47+off,1.074,0),strand(1.73+off,1.48,.36,.128),
                         strand(2.649+off,1.749,1,.26),strand(3.576+off,1.686,2.29,.212)]
                    r,hue=.696,'6e301f'
                else:
                    arc=[strand(.02+off,.841,0),strand(1.04+off,1.476,.65,.06),
                         strand(1.774+off,1.847,1,.121),strand(2.597+off*.614,1.780,2,.129)]
                    r,hue=.62,rng.choice(['84371b','783724','62251a'])
                tuft(arc,r,'361719',hue,normal=(np.cos(a),0,np.sin(a)),n=8,m=9)
            if parent == lower:
                # A few longer locks sweep back around the point of the elbow.
                # Keep the wrist clear of the tips at full compression.
                for i in range(8):
                    a = i*TAU/8+.14*np.cos(i*1.724+s)
                    drift = .207*s*np.sin(i*1.92-s)
                    off = .283*np.cos(3.8*i+s)
                    arc = [strand(2.12+off,1.429,0),strand(1.486+off,1.771,.74,.09),
                           strand(.58+off,1.844,1.31,.149),strand(-.428+off,1.317,1.95,.092)]
                    tuft(arc,.539,'432021','7a3420',normal=(np.cos(a),0,np.sin(a)),n=7,m=9)


def cuff(jewels, side):
    jewels.parent = 'lowerarm_'+side
    # Enamel cylinder, rolled edges and the rising sun in relief. Repeat the motif around
    # the wrist so it still reads with the palm turned over or clenched.
    def place(a,y,r):
        return stack(r*np.sin(a),y,r*np.cos(a)+.076)
    u,v,f,labels = grid(36,12,wrap=True)
    profile = np.array([[1.17,3.09],[1.463,3.03],[1.514,3.109],[1.484,3.318],[1.378,3.363],
                        [1.164,4.421],[1.222,4.5],[1.167,4.716],[1.086,4.812],[.743,4.745],
                        [.82,4.484],[1.012,3.56],[1.17,3.09]])
    r,y = profile[np.round(v*12).astype(int)].T
    jewels.add(place(TAU*u,y,r),f,GOLD,'ed9e36',uv=stack(u,v),labels=labels)
    u,v,f,labels=grid(44,4)
    y=3.319+1.167*v
    def radius(y):
        return 1.437-.207*(y-3.2)
    jewels.add(place(TAU*u,y,radius(y)), f,TEAL,gradient('0d514b','21958a',v),uv=stack(u,v),labels=labels)
    for i in range(4):
        c = i*np.pi*.5
        angles = np.linspace(0,np.pi,12)
        def sun(a, r, bump):
            yy = 4.535 - np.sin(a)*r
            return place(c+np.cos(a)*r*.78,yy,radius(yy)+bump)
        jewels.stroke(sun(angles,.535,.054),.072,GOLD,'ffb542',n=6,m=11,
                       normal=(np.sin(c),.231,np.cos(c)),aspect=.71)
        for j in range(5):
            angle=(j+.5)*np.pi/5
            jewels.stroke(sun(angle,np.array([.658,.909,1.124]),.043),
                           [.034,.109,.002],GOLD,'fcc451',n=5,m=4,
                           normal=(np.sin(c),.21,np.cos(c)))
        a=c+.785
        p=place(a,3.742,radius(3.742)+.053)
        jewels.ball(p, [.128,.214,.069], ENAMEL,'43dec6',rot=(.18,a,.0),n=8,m=5)


def hand(hands, side):
    s = 1 if side == 'l' else -1
    palm = hands.parent = 'hand_'+side
    # The wrist pad fills the inside of the bend at full flex. It belongs
    # to the palm so all its layers stay together as a skater crosses it.
    hands.ball([0,-.093,0],[.814,.764,.501],LEATHER,'9d472e',
               {palm:.689,'lowerarm_'+side:.311},n=23,m=12,detail=s)
    digits = ('thumb','index','middle','ring','pinky')
    chains = [[f'{digit}_0{i}_{side}' for i in [1,2,3]] for digit in digits]
    radii = [.594,.511,.542,.512,.449]
    # Turn the Rattle's profile into a function along the bind axis for blending at the webbing.
    x,y,z,t,f = limb_points([(0.,.016),(.07,1.116),(.16,1.098),(.261,.949),(.36,.828),
                             (.464,.856),(.544,.836),(.662,.764),(.744,.791),(.817,.742),
                             (.91,.815),(.943,.755),(.989,.427),(1.,.003)],1)
    sections = np.linspace(.0,1.,33)
    kernels = np.exp(-((t[:,None]-sections)/.024)**2)
    r = np.hypot(x,z) @ kernels / kernels.sum(0)
    r[[0,-1]] = .003
    # Open the fingers during contouring so no web or shared skin weights
    # bridge the middle phalanges. Close them back to the bind pose before
    # laying in the joint creases and fitting the nail beds.
    fan = s * np.array([0., .627, .213, -.209, -.614])
    def spread(y):
        return smooth(2.614,4.192,y)

    def distance(q):
        x,y,z = q.T
        opened = spread(y)
        y = y+.234*(x/1.51)**2-.077*s*x
        width = np.interp(y,[-.67,-.33,.23,1.04,2.13,2.674,3.31],[.46,.816,.983,1.336,1.626,1.699,1.396])
        depth = np.interp(y,[-.7,.2,1.55,2.77,3.244],[.58,.562,.504,.49,.25])
        pads = np.exp(-((x*s-.839)/.556)**2 - ((y-1.16)/.875)**2)
        # Four low dorsal ridges fan towards the MCPs. The webbing is lower
        # than the knuckles on the back, deeper on the fleshy palm side.
        arch = np.cos(7.68*(x-s*.019)/(.536+.161*y))
        pads += .47*np.exp(-((x*s+.924)/.346)**2-((y-1.246)/1.04)**2)
        z += .304*pads*smooth(.01,-.36,z)-.036*smooth(1.934,2.71,y)
        knuckle = np.exp(-((y-2.914)/.435)**2)
        z -= (.041-.026*arch)*smooth(.15,.419,z)*smooth(.19,1.78,y)
        z -= (.044-.025*arch)*smooth(.161,.47,z)*knuckle
        z += (.062+.048*arch)*smooth(-.031,-.388,z)*knuckle
        cap = np.maximum(0,np.maximum(-y-.116,y-2.685))/.718
        base = ((abs(x/width)**3.63+abs(z/depth)**3.63+cap**3.63)**(1/3.63)-1)*depth
        ds=[]
        for i,(chain,radius) in enumerate(zip(chains,radii)):
            tx,ty,tz = frame(stack(x - fan[i]*opened,q[:,1],q[:,2]),palm,chain[0]).T
            l1,l2,l3=map(length,chain)
            reach = l1+l2+l3
            d = np.minimum(abs(ty-l1),abs(ty-l1-l2))
            fold = np.exp(-((d-.145)/.054)**2)
            bend = np.exp(-(d/.273)**2)
            nail = smooth(reach-l3-.05,reach-.034,ty)
            tip = ty - (reach-.088)
            end = .810*radius
            thickness = np.interp((ty+.429)/(reach+.643),sections,r)*radius
            # Padded tips, folds on the inside of the bend, broad, raised
            # knuckles on the outside. Centre the nail on its last phalanx.
            tx = tx + s*[.0,-.149,-.034,.111,.196][i]*smooth(l1-.36,reach+.1,ty)
            tz = tz - .062*bend + .049*nail + .034*np.sin(np.pi*ty/l1)
            kn = .092*smooth(.077,.379,tz)*np.exp(-((ty+.034)/.471)**2)
            thickness += .049*bend + kn - .036*fold*smooth(.117,-.273,tz)
            thickness -= .022*np.exp(-((d-.191)/.077)**2)*smooth(.135,.33,tz)
            thickness += .065*smooth(-.01,-.264,tz)*nail
            thickness = np.where(tip>0, np.sqrt(np.maximum(.0,end*end-tip*tip)), thickness)
            radial = np.hypot(tx,tz*(.937-.035*nail))
            digit = np.maximum(radial-thickness, np.maximum(-ty-.415,tip-end))
            ds.append(digit)
        return base,np.column_stack(ds)

    def union(q):
        base,ds=distance(q)
        d=ds.min(axis=1)
        radius = .345*smooth(3.778,2.411,q[:,1])+.081
        return np.minimum(d,base)-radius*.25*smooth(1,0,abs(base-d)/radius)
    lo=np.array([-4.118,-1.039,-2.79])
    hi=np.array([4.118,7.916,1.301])
    p,f=contour(union,lo,hi,.0942)
    p=fair(p,f,3,.396)
    x,y,z=p.T
    base,ds=distance(p)
    blend=smooth(-.262,.181,base-ds.min(axis=1))
    band = .171-.134*spread(y)
    influence=np.exp(-np.square((ds-ds.min(axis=1)[:,None])/band[:,None]))
    influence *= (blend/influence.sum(axis=1))[:,None]
    x -= spread(y)*(influence@fan)
    grip=smooth(.252,2.758,y)*.971
    knuckles=np.array([1.22,.42,-.4,-1.14])*s
    cup=np.exp(-((x[:,None]-knuckles)/.448)**2)
    cup *= ((1-blend)*grip/cup.sum(axis=1))[:,None]
    bone={digits[i+1]+'_metacarpal_'+side:cup[:,i] for i in range(4)}
    bone[palm]=(1-grip)*(1-blend)
    tone=1-.139*np.exp(-((y-2.37+.121*(x+.21*s)**2)/.062)**2)*smooth(.03,-.29,z)
    tone-=.15*np.exp(-((y-1.76-.165*(x-.58*s)**2)/.066)**2)*smooth(.03,-.29,z)
    uv=stack(x*.58,(y-3.02)*.54)*(1-blend[:,None])
    back=smooth(.06,.293,z)*(1-blend)
    flush = np.zeros_like(y)
    for i,chain in enumerate(chains):
        tx,ty,tz=frame(p,palm,chain[0]).T
        l1,l2,l3=map(length,chain)
        parent = palm if i==0 else digits[i]+'_metacarpal_'+side
        w0=smooth(-.567,.446,ty)
        w1=smooth(l1-.533,l1+.519,ty)
        w2=smooth(l1+l2-.444,l1+l2+.459,ty)
        coef=influence[:,i]
        bone[parent]+=coef*(1-w0)
        bone[chain[0]]=coef*(w0-w1)
        bone[chain[1]]=coef*(w1-w2)
        bone[chain[2]]=coef*w2
        dist=np.minimum(abs(ty-l1),abs(ty-l1-l2))
        dorsal = smooth(-.117,.195,tz)
        back += coef*dorsal
        along = np.interp(ty,[-.74,0,l1,l1+l2,l1+l2+l3],[-.55,0,1,2,3])
        uv += coef[:,None]*stack(tx/radii[i],along)
        # Keep the flexor lines in the bend. They disappear at the sides,
        # leaving room for the light to travel down the length of a finger.
        flush += coef*smooth(l1+l2-.103,l1+l2+l3,ty)
        atlas = dist + .286*tx*tx + .042*tx*(i-2)
        crease = np.exp(-((atlas-.132)/.053)**2)
        folds = np.exp(-((atlas-.067)/.088)**2)
        inner = smooth(.91,.327,abs(tx)/radii[i])
        tone -= coef*inner*((.188-.081*dorsal)*crease+(.147-.074*dorsal)*folds
                           +.113*np.exp(-np.square(ty/.119))*(1-dorsal))
        tone += coef*(.057*np.exp(-np.square((ty+.08)/.37))*dorsal
                      +.052*smooth(l1+l2,l1+l2+l3,ty))
    # Follow the non-uniform fanning and staggered height of the original
    # knuckles. Raise the four dorsal planes and cut a shallow saddle
    # between them. Both the ridges and the colour travel with the hand.
    above = smooth(.171,.452,z)*smooth(.126,1.346,y)
    joint_y = np.array([2.95,3.12,3.,2.66])
    reach = np.clip((y[:,None]-.3)/(joint_y-.3),0,1)
    centre = np.array([.84,.3,-.27,-.74])*s*(1-reach)+knuckles*reach
    dx = x[:,None]-centre
    dy = y[:,None]-joint_y
    lobe = np.exp(-np.square(dx/[.304,.357,.33,.274])-np.square((dy+.095)/.442))
    lobe = (lobe*[.91,1.,.79,.75]).max(axis=1)
    tendon = np.exp(-np.square(dx/.178)).max(axis=1)
    gap = smooth(.204,.409,abs(dx).min(axis=1))
    metacarpal = above*(1-blend)*smooth(2.979,2.111,y)
    ridge = above*np.exp(-np.square((y-2.926+.122*(x-.243*s)**2)/.493))
    z += (.046*tendon-.016*gap)*metacarpal+.085*lobe*above-.068*gap*ridge
    tone += (.083*tendon-.039-.057*gap)*metacarpal
    tone += .169*lobe*above-.155*gap*ridge
    arc = dy+.029-.52*dx*dx
    stripe = np.exp(-np.square((arc+.117)/.061))+.62*np.exp(-np.square((arc-.074)/.05))
    tone -= .119*above*np.max(stripe*np.exp(-np.square(dx/.247)),axis=1)
    # Diffuse the influence across the *connected surface* at the finger
    # roots. Euclidean smoothing here would rejoin two neighbouring pads.
    weights = np.column_stack(list(bone.values()))
    welded = fair(weights,f,10,.61)
    soft = smooth(4.383,3.681,y)*(1-smooth(1.69,2.291,s*x))
    bone = dict(zip(bone,mix(weights,welded,soft).T))
    c=colors(gradient('9e4828','d77c50',smooth(.42,-.336,z)),tone)
    c += (lobe*above)[:,None] * np.array([.042,.01,.004])
    c += (tendon*metacarpal)[:,None] * np.array([-.025,.019,.039])
    c += flush[:,None]*np.array([.063,-.012,.029])
    hands.add(p,f,LEATHER,c,bone,uv,soft=2,detail=s*(1+.25*back))
    for i,(chain,radius) in enumerate(zip(chains,radii)):
        hands.parent=chain[2]
        l=length(chain[2])
        drift=s*[.0,.149,.034,-.111,-.196][i]
        # Project a rounded plate onto the actual distal pad. Fit against the
        # smoothed triangles, including the thumb's twist, before skinning.
        # The outer row dips below the skin and seats the cuticle.
        shape = frame(p,palm,chain[2])
        which = (influence[:,i]>.5) & (shape[:,1]>l-.88) & (shape[:,2]>-.116)
        a,b,c = shape[f[np.all(which[f],axis=1)]].transpose(1,0,2)
        ab,ac = b-a,c-a
        cross = ab[:,0]*ac[:,1]-ab[:,1]*ac[:,0]
        valid = np.abs(cross)>1.e-8
        a,ab,ac,cross = a[valid],ab[valid],ac[valid],cross[valid]
        u,v,tri,_=grid(12,12,closed=False)
        u,v=2*u-1,2*v-1
        width = [.543,.514,.562,.544,.498][i] * (1.+.076*v-.096*v*v)
        x = drift + radius*width*u*np.sqrt(1.-.535*v*v)+.018*v*s*(2-i)
        y = l-.192 + min(.299,l*.33)*v*np.sqrt(1.-.59*u*u)
        x0,y0=x[:,None]-a[:,0],y[:,None]-a[:,1]
        h=(x0*ac[:,1]-y0*ac[:,0])/cross
        k=(y0*ab[:,0]-x0*ab[:,1])/cross
        inside=(h>=-1.e-6)&(k>=-1.e-6)&(h+k<=1.000001)
        z=np.max(np.where(inside,a[:,2]+h*ab[:,2]+k*ac[:,2],-10.),axis=1)
        if np.min(z)<.036:
            raise ValueError(f'{chain[2]} nail left the fingertip')
        rim = np.maximum(abs(u),abs(v))
        z += .021+.016*(1.-u*u)-.051*smooth(.79,1.,rim)
        shade=.828+.172*smooth(1.,.568,rim)
        bed = gradient('9d4936','d98764',smooth(-.85,.53,v))
        polish=mix(bed,rgb('ffe3af'),.443*smooth(.645,.835,v+.163*u*u))
        hands.add(stack(x,y,z),tri,NAIL,colors(polish,shade),uv=stack(u,v),soft=1,auto=False,detail=s)


def island_dress(kit):
    """Continue the waist to water level. Everything follows the existing pelvis root."""
    kit.parent = 'pelvis'
    # Recut Meshy's denim shell as a belted wrap of deep sea-green cloth. Omit the
    # rider's chain and pockets' loose fittings. The folded hem keeps the original fringe.
    raw, f = meshy('Shorts')[0]
    x,y,z = (raw*[8.54,5.93,8.53]-[0,1.789,0]).T
    # Tuck the original, irregular waistband inside the sash. Its upper lip
    # follows the same fallen curve as the two gold seams.
    a = np.arctan2(x/3.,z/2.5)
    rise = .116*np.sin(2*a)
    k = smooth(-1.46,-.656,y)
    y = np.minimum(y,-.225)+rise*k
    r = np.hypot(x/3.04,z/2.49)
    radius = np.maximum(.91,np.minimum(.964,r))
    taper = 1.+k*(radius/np.maximum(.86,r)-1.)
    # Gather the cloth at the hips. Keep smaller tension folds at each inseam.
    folds = 9.32*a+1.13*y+.441*np.sin(5*a)
    depth = smooth(-.71,-1.21,y)*smooth(-3.8,-2.35,y)
    tuck = .5+.5*np.cos(folds)
    crease = .5+.5*np.cos(11.6*y+2.04*abs(x))
    weight = smooth(1.82,.14,abs(x))
    taper += depth*(.018*(.37-tuck**2)-.007*crease**2*weight)
    cl = gradient('00354b','039e83',smooth(-3.41,-.489,y))
    selvage = y+3.181-.132*abs(x)+.082*np.sin(x*2.63+z)
    shade = 1.-depth*(.247*tuck**2+.188*crease*weight) + .083*np.cos(3.8*x+.23*np.sin(y*5.3))
    shade *= .78+.22*smooth(-.521,-1.61,y)
    kit.add(stack(x*taper,y,z*taper),f,TEAL,colors(cl,shade),uv=stack(x+.242*z,selvage),soft=1,detail=-1.5)
    # Broad haunches, a slight bend in the knees and a darker wet band below the hem.
    for s in (-1,1):
        x,y,z,t,f = limb_points([(0,.002),(.073,1.112),(.202,1.603),(.314,1.616),(.428,1.431),
                                 (.523,1.291),(.62,1.123),(.789,1.16),(.921,.91),(1,.004)],10.34)
        bend=np.exp(-((t-.471)/.194)**2)
        p = stack(x+s*(1.591+1.277*t+.297*bend),-.974-y,z+.819*bend-.539*t)
        kit.add(p,f,FUR,gradient('49211f','20131f',t),uv=stack(np.arctan2(x,z)/TAU,t*.871),soft=2)
        for j in range(8):
            a = j*np.pi*.25
            ux,uz = np.cos(a), np.sin(a)
            kit.stroke([[s*2.19+ux,-3.11,.43+uz],[s*2.27+ux*1.43,-3.89,.45+uz*1.468],
                        [s*2.533+ux*1.592,-4.715-.29*np.cos(a*3),.583+uz*1.577]],
                       [.378,.563,.003],FUR,'532820',n=8,m=7,normal=(ux,0,uz))
    # A folded sash with two narrow gold selvages and a square sunstone clasp.
    for j,(h,w,r,thickness) in enumerate([(-.253,.497,0,.148),(-.663,.065,.131,.067),(.157,.068,.114,.082)]):
        u,v,f,labels=grid(84,14,wrap=True)
        a,b=TAU*u,TAU*v
        dy,dr = np.sin(b),np.cos(b)
        dy,dr = (np.sign(q)*np.abs(q)**(.376 if j==0 else .835) for q in [dy,dr])
        h0=h+w*dy
        radius=r+thickness*dr-.362*(h0+.24)
        rx = 2.916+radius
        rz = 2.39+radius*.839
        y = h0+.116*np.sin(2*a)
        pigment = gradient('6b1713','ef4e17',.44+.33*dy+.19*np.sin(7*a)) if j==0 else 'eea832'
        kit.add(stack(rx*np.sin(a),y,rz*np.cos(a)),f,LEATHER if j==0 else GOLD,pigment,
                uv=stack(u*24.,h0+.253),labels=labels,detail=-1.85 if j==0 else 2)
    kit.ball([0,-.246,2.612],[.671,.671,.189],GOLD,'f7ad2b',n=16,m=10,power=.478,rot=[-.208,-.207,.776])
    kit.ball([0,-.214,2.775],[.521,.521,.126],TEAL,'003129',n=16,m=10,power=.474,rot=[-.208,-.207,.776])
    kit.ball([0,-.182,2.85],[.433,.433,.238],ENAMEL,'0be0cb',n=12,m=8,power=.692,rot=[-.208,-.207,.776])
