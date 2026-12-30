# Gera um vídeo de um manequim de lado, com ângulos conhecidos, para testar o modelo real.
# Precisa de Python com Pillow e do ffmpeg.
# uso: python3 ferramentas/manequim.py squat|rdl saida.webm "[(joelho,canela,tronco), ...]" [previa.png]
# braços: manequim.py braco saida.webm "[(joelho,canela,tronco,ombro,cotovelo) inicial, final, final 2...]"
# livre: manequim.py seq saida.webm "[(segundos,(joelho,canela,tronco,ombro,cotovelo)), ...]" vai de uma pose à seguinte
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
    if tibia>70: limb((A[0]+.02,.07),(A[0]-.17,.03),.045,.028,(230,230,235)) # ajoelhado: pé para trás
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
bg=Image.new('RGB',(W*S,H*S),(196,190,180));dd=ImageDraw.Draw(bg);dd.rectangle([0,H*.9*S,W*S,H*S],fill=(120,96,74));dd.rectangle([W*.86*S,H*.15*S,W*S,H*.95*S],fill=(40,42,46))
ease=lambda x:(1-math.cos(math.pi*min(1,max(0,x))))/2
ex,out,reps=sys.argv[1],sys.argv[2],eval(sys.argv[3])
p=subprocess.Popen(f"ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s {W}x{H} -r 15 -i - -c:v libvpx -b:v 3M -deadline realtime {out}".split(),stdin=subprocess.PIPE)
st=(6,3,4)
if ex=='braco': st,reps=reps[0],reps[1:]
keys=reps if ex=='seq' else None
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
            f=ease(i/(sec*15));p.stdin.write(frame(*[x+(y-x)*f for x,y in zip(a,b)][:3],ex,bg,[x+(y-x)*f for x,y in zip(a,b)][3:]).tobytes())
    reps=[keys[2][1]]
p.stdin.close();p.wait()
if len(sys.argv)>4: 
    a,b=(frame(*q[:3],ex,bg,q[3:] or None) for q in (st,reps[0]));c=Image.new('RGB',(W*2,H));c.paste(a,(0,0));c.paste(b,(W,0));c.save(sys.argv[4])
