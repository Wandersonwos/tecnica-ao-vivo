# Gera um vídeo de um manequim de lado, com ângulos conhecidos, para testar o modelo real.
# Precisa de Python com Pillow e do ffmpeg.
# uso: python3 ferramentas/manequim.py squat|rdl saida.webm "[(joelho,canela,tronco), ...]" [previa.png]
# braços: manequim.py braco saida.webm "[(joelho,canela,tronco,ombro,cotovelo) inicial, final, final 2...]"
# livre: manequim.py seq saida.webm "[(segundos,(joelho,canela,tronco,ombro,cotovelo)), ...]" vai de uma pose à seguinte
# de frente: manequim.py frente saida.webm "[(segundos,(braço esq., braço dir., tronco para o lado)), ...]"; MANEQUIM_ESCALA maior corta pés e mãos
# dois lados: manequim.py corpo saida.webm "[(segundos,(quadril x, y, 9 direções)), ...]" (ver a função corpo)
# deitado de lado, de frente para a câmera: manequim.py lado ... (ver a função lado)
# Mais dois ângulos opcionais, (…,abertura do braço, abertura do antebraço), apontam-nos para a câmera: 90 = só para ela.
# Deitado: tronco perto de -90. MANEQUIM_ESCALA (pixels por metro) e MANEQUIM_X, MANEQUIM_Y (metros) enquadram.
# ex.: python3 ferramentas/manequim.py squat /tmp/agacho.webm "[(118,30,42),(85,25,35)]"
import math,os,sys,subprocess
from PIL import Image,ImageDraw,ImageFilter
W,H=720,960;S=2;PX=float(os.environ.get('MANEQUIM_ESCALA',330));OX,OY=(float(os.environ.get(k,0)) for k in ('MANEQUIM_X','MANEQUIM_Y'))
R=math.pi/180;L=1.8;SH,TH,TR=.246*L,.245*L,.288*L
def frame(knee,tibia,trunk,ex,bg,arm=None):
    im=bg.copy();d=ImageDraw.Draw(im)
    P=lambda x,y:((W*.5+(x+OX)*PX+(-30))*S,(H*.93-(y+OY)*PX)*S)
    def limb(a,b,ra,rb,c):
        (x1,y1),(x2,y2)=P(*a),P(*b);n=40
        for i in range(n+1):
            f=i/n;x=x1+(x2-x1)*f;y=y1+(y2-y1)*f;r=(ra+(rb-ra)*f+ .012*math.sin(math.pi*f))*PX*S
            d.ellipse([x-r,y-r,x+r,y+r],fill=c)
        # luz
        for i in range(n+1):
            f=i/n;x=x1+(x2-x1)*f;y=y1+(y2-y1)*f;r=(ra+(rb-ra)*f)*PX*S*.5
            cc=tuple(min(255,int(v*1.1)+6) for v in c);d.ellipse([x-r-r*.5,y-r,x+r-r*.5,y+r],fill=cc)
    A=(0,.09);K=(SH*math.sin(tibia*R),.09+SH*math.cos(tibia*R));t=(knee-tibia)*R
    Hh=(K[0]-TH*math.sin(t),K[1]+TH*math.cos(t));Sx=(Hh[0]+TR*math.sin(trunk*R),Hh[1]+TR*math.cos(trunk*R))
    u=(math.sin(trunk*R),math.cos(trunk*R));n=(u[1],-u[0])
    skin=(198,150,120);sk2=(170,125,98);sh=(35,40,60);shirt=(170,50,45)
    # perna distante
    o=.03
    limb((K[0]+o,K[1]),(A[0]+o,A[1]),.055,.036,sk2);limb((Hh[0]+o,Hh[1]),(K[0]+o,K[1]),.085,.058,(28,32,48))
    if arm:
        # ombro: 0 = junto ao tronco, + = à frente; cotovelo: 0 = esticado
        w=lambda a:(-u[0]*math.cos(a*R)+n[0]*math.sin(a*R),-u[1]*math.cos(a*R)+n[1]*math.sin(a*R))
        v=w(arm[0]);c=[math.cos(a*R) for a in (*arm[2:],0,0)[:2]];el=(Sx[0]+.186*L*c[0]*v[0],Sx[1]+.186*L*c[0]*v[1]);v=w(arm[0]+arm[1]);hand=(el[0]+.155*L*c[1]*v[0],el[1]+.155*L*c[1]*v[1])
    elif ex=='rdl':
        hand=(Sx[0]+.0,Sx[1]-.62)
        el=(Sx[0]-.02,Sx[1]-.32)
    else:
        bar=(Sx[0]-n[0]*.07,Sx[1]-n[1]*.07+.03);hand=(bar[0]+.02,bar[1]);el=(Sx[0]-.10,Sx[1]-.24)
    # pe
    if tibia>50 and trunk>50: limb((A[0]-.03,A[1]+.02),(A[0]+.03,.03),.045,.03,(230,230,235)) # prancha: na ponta do pé
    elif tibia>70: limb((A[0]+.02,.07),(A[0]-.17,.03),.045,.028,(230,230,235)) # ajoelhado: pé para trás
    else: limb((A[0]-.035,.045),(A[0]+.17,.03),.045,.028,(230,230,235))
    limb(K,A,.058,.038,skin)
    # tronco
    limb((Hh[0],Hh[1]),(Sx[0]-u[0]*.06,Sx[1]-u[1]*.06),.11,.125,shirt)
    limb(Hh,(Hh[0]+(K[0]-Hh[0])*.72,Hh[1]+(K[1]-Hh[1])*.72),.105,.078,sh)
    limb((Hh[0]+(K[0]-Hh[0])*.72,Hh[1]+(K[1]-Hh[1])*.72),K,.07,.06,skin)
    # pescoço e cabeça
    hu=trunk*(1 if abs(trunk)>60 else .6)*R;N=(Sx[0]+u[0]*.05,Sx[1]+u[1]*.05);Q=(N[0]+math.sin(hu)*.19+.02,N[1]+math.cos(hu)*.19)
    limb(N,Q,.055,.055,skin)
    x,y=P(*Q);r=.1*PX*S;d.ellipse([x-r*.95,y-r*1.2,x+r*.95,y+r*1.15],fill=skin)
    d.pieslice([x-r*1.02,y-r*1.28,x+r*.95,y+r*.95],150,320,fill=(45,30,25))
    d.ellipse([x-r*.18,y-r*.1,x+r*.08,y+r*.28],fill=sk2)
    d.polygon([(x+r*.88,y-r*.05),(x+r*1.15,y+r*.25),(x+r*.85,y+r*.3)],fill=skin)
    d.ellipse([x+r*.55,y-r*.15,x+r*.72,y+r*.02],fill=(30,25,25));d.line([x+r*.6,y+r*.6,x+r*.88,y+r*.58],fill=(140,70,65),width=6)
    # braço
    limb(Sx,el,.06,.045,shirt if False else skin);limb(Sx,(Sx[0]+(el[0]-Sx[0])*.45,Sx[1]+(el[1]-Sx[1])*.45),.066,.06,(150,42,38));limb(el,hand,.043,.03,skin)
    b=P(*(hand));rr=.02*PX*S
    d.ellipse([b[0]-rr,b[1]-rr,b[0]+rr,b[1]+rr],fill=(60,60,65))
    if ex=='rdl' : d.line([b,(b[0]+20,H*.93*S)],fill=(20,20,20),width=5)
    else: d.line([b,(b[0]+20,H*.93*S)],fill=(20,20,20),width=5)
    return im.resize((W,H),Image.LANCZOS)
def front(left,right,lean,*fore,bg):
    # de frente para a câmera: abertura de cada braço (0 = junto ao corpo, 90 = altura do ombro), tronco para o lado e, se quiser, direção de cada antebraço (180 = para cima)
    im=bg.copy();d=ImageDraw.Draw(im)
    P=lambda x,y:((W*.5+(x+OX)*PX)*S,(H*.93-(y+OY)*PX)*S)
    def limb(a,b,ra,rb,c):
        (x1,y1),(x2,y2)=P(*a),P(*b)
        for i in range(41):
            f=i/40;r=(ra+(rb-ra)*f+.01*math.sin(math.pi*f))*PX*S;x=x1+(x2-x1)*f;y=y1+(y2-y1)*f;d.ellipse([x-r,y-r,x+r,y+r],fill=c)
    skin=(198,150,120);shirt=(170,50,45);short=(35,40,60);hy=.09+SH+TH;c=(TR*math.sin(lean*R),hy+TR*math.cos(lean*R))
    for s in (-1,1):
        hip,kn,an=(s*.1,hy),(s*.11,.09+SH),(s*.12,.09)
        limb(an,(s*.15,.04),.045,.04,(230,230,235));limb(kn,an,.058,.038,skin);limb(hip,kn,.1,.062,skin);limb(hip,(s*.108,hy-.28),.115,.085,short)
    limb((0,hy+.02),(0,hy+.02),.15,.15,short);q=[]
    for s in (-1,1): q.append((c[0]+s*.17*math.cos(lean*R),c[1]-s*.17*math.sin(lean*R)))
    d.polygon([P(-.16,hy),P(.16,hy),P(q[1][0]+.02,q[1][1]+.03),P(q[0][0]-.02,q[0][1]+.03)],fill=shirt)
    limb(c,(c[0],c[1]+.14),.055,.055,skin);x,y=P(c[0],c[1]+.27);r=.1*PX*S
    d.ellipse([x-r*.85,y-r*1.2,x+r*.85,y+r*1.2],fill=skin);d.pieslice([x-r*.9,y-r*1.28,x+r*.9,y+r*.7],180,360,fill=(45,30,25));d.ellipse([x-r*.72,y-r*.5,x+r*.72,y+r*1.12],fill=skin)
    for s in (-1,1): d.ellipse([x+s*r*.32-r*.1,y-r*.02,x+s*r*.32+r*.1,y+r*.12],fill=(30,25,25))
    d.polygon([(x,y+r*.1),(x-r*.1,y+r*.42),(x+r*.1,y+r*.42)],fill=(170,125,98));d.line([x-r*.25,y+r*.68,x+r*.25,y+r*.68],fill=(140,70,65),width=8)
    fore=fore or (left+12,right+12)
    for s,a,p,g in ((-1,left,q[0],fore[0]),(1,right,q[1],fore[1])):
        t=(a+4)*R;v=(s*math.sin(t),-math.cos(t));el=(p[0]+.186*L*v[0],p[1]+.186*L*v[1]);t=g*R;hand=(el[0]+s*.155*L*math.sin(t),el[1]-.155*L*math.cos(t))
        limb(p,el,.06,.045,skin);limb(p,(p[0]+(el[0]-p[0])*.45,p[1]+(el[1]-p[1])*.45),.07,.06,(150,42,38));limb(el,hand,.043,.035,skin)
    return im.resize((W,H),Image.LANCZOS)
bg=Image.new('RGB',(W*S,H*S),(196,190,180));dd=ImageDraw.Draw(bg);dd.rectangle([0,H*.9*S,W*S,H*S],fill=(120,96,74));dd.rectangle([W*.86*S,H*.15*S,W*S,H*.95*S],fill=(40,42,46))
ease=lambda x:(1-math.cos(math.pi*min(1,max(0,x))))/2
def corpo(hx,hy,trunk,tn,sn,tf,sf,an,fn,af,ff,bg):
    # de lado, com cada membro independente: quadril (metros) e direção de cada segmento (0 = direita, 90 = cima),
    # tronco, coxa e canela de cá, coxa e canela de lá, braço e antebraço de cá, braço e antebraço de lá
    im=bg.copy();d=ImageDraw.Draw(im)
    P=lambda x,y:((W*.5+(x+OX)*PX)*S,(H*.93-(y+OY)*PX)*S)
    go=lambda a,g,l:(a[0]+l*math.cos(g*R),a[1]+l*math.sin(g*R))
    def limb(a,b,ra,rb,c):
        (x1,y1),(x2,y2)=P(*a),P(*b)
        for hl in (0,1):
            for i in range(41):
                f=i/40;r=(ra+(rb-ra)*f+.01*math.sin(math.pi*f))*PX*S;x=x1+(x2-x1)*f;y=y1+(y2-y1)*f
                if hl: r*=.5;y-=r*.6
                d.ellipse([x-r,y-r,x+r,y+r],fill=tuple(min(255,int(v*1.1)+6) for v in c) if hl else c)
    skin=(198,150,120);dark=(165,120,94);shirt=(170,50,45);short=(35,40,60)
    hip=(hx,hy);sh=go(hip,trunk,TR)
    def leg(t,s,c,k):
        kn=go(hip,t,TH);an=go(kn,s,SH);limb(kn,an,.058,.038,c);limb(hip,kn,.1,.06,c);limb(hip,go(hip,t,TH*.68),.105,.08,k)
        side=1 if math.sin((s-t)*R)<=0 else -1
        limb(an,go(an,s+side*70,.15),.042,.028,(230,230,235) if k==short else (200,200,205))
    def arm(a,f,c,k):
        el=go(sh,a,.186*L);limb(el,go(el,f,.155*L),.043,.032,c);limb(sh,el,.06,.045,c);limb(sh,go(sh,a,.08*L),.066,.06,k)
    arm(af,ff,dark,(130,34,32));leg(tf,sf,dark,(25,29,44))
    limb(hip,go(hip,trunk,TR-.06),.11,.125,shirt);leg(tn,sn,skin,short)
    n=go(sh,trunk,.1);q=go(sh,trunk,.25);limb(sh,n,.06,.055,skin);x,y=P(*q);r=.1*PX*S
    d.ellipse([x-r*1.15,y-r,x+r*1.15,y+r],fill=skin);up=1 if math.cos(trunk*R)<0 else -1 # deitado de costas: rosto para cima; de quatro: para baixo
    d.pieslice([x-r*1.2,y-r*1.05,x+r*1.2,y+r*1.05],0 if up>0 else 180,180 if up>0 else 360,fill=(45,30,25))
    d.ellipse([x-r*.2,y-r*.2,x+r*.12,y+r*.15],fill=dark);d.polygon([(x+r*.1,y-up*r*.9),(x-r*.15,y-up*r*.9),(x,y-up*r*1.25)],fill=skin)
    arm(an,fn,skin,(150,42,38))
    return im.resize((W,H),Image.LANCZOS)
def lado(hx,hy,trunk,kx,ky,ax,ay,kx2,ky2,ax2,ay2,plank,bg):
    # deitado de lado, com a frente do corpo para a câmera: meio do quadril (metros), direção do tronco (180 = cabeça à esquerda),
    # joelho e tornozelo de cima e de baixo como aparecem na imagem, a partir de cada quadril, e plank (1 = apoiado no antebraço)
    im=bg.copy();d=ImageDraw.Draw(im)
    P=lambda x,y:((W*.5+(x+OX)*PX)*S,(H*.93-(y+OY)*PX)*S)
    u=(math.cos(trunk*R),math.sin(trunk*R));n=(u[1],-u[0]) if -u[0]>0 else (-u[1],u[0])
    at=lambda a,b:(hx+u[0]*a+n[0]*b,hy+u[1]*a+n[1]*b)
    def limb(a,b,ra,rb,c):
        (x1,y1),(x2,y2)=P(*a),P(*b)
        for hl in (0,1):
            for i in range(41):
                f=i/40;r=(ra+(rb-ra)*f+.01*math.sin(math.pi*f))*PX*S;x=x1+(x2-x1)*f;y=y1+(y2-y1)*f
                if hl: r*=.5;y-=r*.6
                d.ellipse([x-r,y-r,x+r,y+r],fill=tuple(min(255,int(v*1.1)+6) for v in c) if hl else c)
    skin=(198,150,120);dark=(180,134,106);shirt=(170,50,45);short=(35,40,60)
    for s,k,a,c in ((-1,(kx2,ky2),(ax2,ay2),dark),(1,(kx,ky),(ax,ay),skin)):
        hip=at(0,s*.09);kn=(hip[0]+k[0],hip[1]+k[1]);an=(hip[0]+a[0],hip[1]+a[1])
        limb(kn,an,.058,.038,c);limb(an,(an[0]+.07,an[1]-.05),.045,.03,(230,230,235));limb(hip,kn,.1,.062,c);limb(hip,(hip[0]+k[0]*.65,hip[1]+k[1]*.65),.11,.085,short)
    limb(at(0,0),at(0,0),.15,.15,short);lo,hi=at(TR,-.17),at(TR,.17)
    if plank:
        el=(lo[0],lo[1]-.186*L);limb(el,(el[0]-.12,el[1]),.043,.035,dark);limb(lo,el,.06,.045,dark)
    else: limb(lo,at(TR+.33,-.16),.06,.045,dark);limb(at(TR+.33,-.16),at(TR+.45,-.02),.043,.035,dark)
    d.polygon([P(*at(0,-.16)),P(*at(0,.16)),P(*at(TR+.03,.19)),P(*at(TR+.03,-.19))],fill=shirt)
    q=at(TR+.27,0);limb(at(TR,0),at(TR+.14,0),.055,.055,skin)
    f=Image.new('RGBA',(int(3*PX*S*.2),)*2);g=ImageDraw.Draw(f);r=.1*PX*S;c=f.size[0]/2
    g.ellipse([c-r*.85,c-r*1.2,c+r*.85,c+r*1.2],fill=skin);g.pieslice([c-r*.9,c-r*1.28,c+r*.9,c+r*.7],180,360,fill=(45,30,25));g.ellipse([c-r*.72,c-r*.5,c+r*.72,c+r*1.12],fill=skin)
    for s in (-1,1): g.ellipse([c+s*r*.32-r*.1,c-r*.02,c+s*r*.32+r*.1,c+r*.12],fill=(30,25,25))
    g.polygon([(c,c+r*.1),(c-r*.1,c+r*.42),(c+r*.1,c+r*.42)],fill=(170,125,98));g.line([c-r*.25,c+r*.68,c+r*.25,c+r*.68],fill=(140,70,65),width=8)
    f=f.rotate(trunk-90,resample=Image.BICUBIC);x,y=P(*q);im.paste(f,(int(x-c),int(y-c)),f)
    el=at(TR-.3,.2);limb(hi,el,.06,.045,skin);limb(hi,at(TR-.14,.19),.07,.06,(150,42,38));limb(el,at(.03,.13),.043,.035,skin)
    return im.resize((W,H),Image.LANCZOS)
ex,out,reps=sys.argv[1],sys.argv[2],eval(sys.argv[3])
pose=lambda q:front(*q,bg=bg) if ex=='frente' else corpo(*q,bg) if ex=='corpo' else lado(*q,bg) if ex=='lado' else frame(*q[:3],ex,bg,q[3:] or None)
p=subprocess.Popen(f"ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s {W}x{H} -r 15 -i - -c:v libvpx -b:v 3M -deadline realtime {out}".split(),stdin=subprocess.PIPE)
st=(6,3,4)
if ex=='braco': st,reps=reps[0],reps[1:]
keys=reps if ex in ('seq','frente','corpo','lado') else None
if keys: st,reps=keys[0][1],[]
def emit(f,b):
    q=[s+(e-s)*f for s,e in zip(st,b)];p.stdin.write(frame(*q[:3],ex,bg,q[3:] or None).tobytes())
if not keys:
    for i in range(40):emit(0,reps[0])
for b in reps:
    for i in range(30):emit(ease(i/30),b)
    for i in range(4):emit(1,b)
    for i in range(20):emit(1-ease(i/20),b)
    for i in range(14):emit(0,b)
if keys:
    for (_,a),(sec,b) in zip(keys,keys[1:]):
        for i in range(round(sec*15)):
            f=ease(i/(sec*15));p.stdin.write(pose([x+(y-x)*f for x,y in zip(a,b)]).tobytes())
    reps=[keys[2][1]]
p.stdin.close();p.wait()
if len(sys.argv)>4: 
    a,b=(pose(q) for q in (st,reps[0]));c=Image.new('RGB',(W*2,H));c.paste(a,(0,0));c.paste(b,(W,0));c.save(sys.argv[4])
