from ink import *
from monsters import MON
import json
def arch(x0,x1,top,bot,spring):return f'M{x0} {bot}L{x0} {spring}C{x0} {top+ (spring-top)*.35:.1f} {x0+(x1-x0)*.22:.1f} {top} {(x0+x1)/2} {top}C{x1-(x1-x0)*.22:.1f} {top} {x1} {top+(spring-top)*.35:.1f} {x1} {spring}L{x1} {bot}z'
def door(star=0):
    a=arch(14,86,3,98,38);s=P(a,w=5)
    if not star:
        s+=L('M32 14C33 40 32 70 32.500 96M50 5C50.500 40 49.500 70 50 96M68 14C67 40 68 70 67.500 96',2)
        s+=H('M14 98L14 38L24 20L24 98z',88,3.6,1.6,inside=a)
        s+=B('M15 30L62 27.500L68 31L62 34.500L15 36z')+B('M15 72L62 70.500L68 74L62 77.500L15 79z')+C(24,33,1.6,PAP)+C(42,32,1.6,PAP)+C(24,75.500,1.6,PAP)+C(42,74.500,1.6,PAP)
        s+=C(72,53,6.500,PAP,3.6)+C(72,46,3.4)
    else:
        s+=L('M30 78C30 85 30.500 90 30 96M50 78C50.500 85 50 90 50 96M70 78C70 85 69.500 90 70 96',2)+H('M14 98L14 38L23 22L23 98z',88,3.600,1.600,inside=a)
        s+=B('M50 20L57.500 38L77 39.500L62 52L67 71L50 60.500L33 71L38 52L23 39.500L42.500 38z')
    return s
key=L('M44 50C58 49 76 50 94 49',7)+L('M76 51L76.500 66M90 51L90 70M83 51L83 62',6)+f'<path d="M27 28C40 28 48 38 47 50C46 63 38 71 26 71C13 71 5 62 6 49C7 36 15 28 27 28z" fill="{PAP}" stroke="{INK}" stroke-width="6.500"/>'+C(26.500,49.500,7,PAP,4)
gem=P('M27 12C42 10.500 58 10.500 73 12L95 38C82 58 66 76 50 92C34 76 18 58 5 38z',w=5)+L('M6 38C35 40.500 65 40.500 94 38M27 13L35 39L50 90L65 39L73 13M35 39L50 12L65 39',2.600)+H('M65 39L94 38L50 92z',52,4.500,2)+H('M73 13L94 38L65 39z',20,4.500,1.700)
sword=P('M96 4C94 14 91 21 86 27L42 71L29 58L73 14C79 9 86 6 96 4z',w=4)+L('M90 10L38 62',2.200)+H('M96 4C94 14 91 21 86 27L42 71L36 64z',45,4,1.500)+L('M17 47C26 55 45 74 53 83',7.500)+L('M31 69L11 89',8.500)+C(9,91,7)+W('M20 77L23 80L20 83L17 80z')
def chest():
    s=P('M6 34C5 14 16 4 30 4C43 3 57 3 70 4C84 4 95 14 94 34L94 95C66 97 34 97 6 95z',w=5)+B('M6 30L94 30L94 38L6 38z')
    s+=H('M8 28C8 14 17 7 30 6C43 5 57 5 70 6C83 7 92 14 92 28z',90,5,1.900)
    s+=B('M18 6L25 5L25 31L18 31zM75 5L82 6L82 31L75 31z')+P('M42 24L58 24L58 41C58 46 54 49 50 49C46 49 42 46 42 41z',w=3)+B('M50 30C53 30 53.500 34 51.500 35.500L52.500 42L47.500 42L48.500 35.500C46.500 34 47 30 50 30z')
    s+=H('M6 38L13 38L13 95L6 95z',45,4,1.700)+H('M87 38L94 38L94 95L87 95z',45,3.300,1.900)+H('M6 88L94 88L94 96L6 96z',45,3.600,1.700)
    return s
across=L('M6 50C34 52 62 49 90 50M68 28C76 36 84 43 92 50C84 57 76 64 69 73',7.500)
down=L('M50 6C52 34 49 62 50 90M28 68C36 76 43 84 50 92C57 84 64 76 73 69',7.500)
undo=L('M34 18C25 27 17 35 9 43C17 52 25 60 34 69M10 43C30 41 52 41 66 46C88 54 90 80 68 88',7.500)
dele=P('M32 18L96 18L96 82L32 82L5 50z',w=6.500)+L('M50 36L78 64M78 36L50 64',7)
def boss(d):
    body='M30 40C33 68 22 86 26 110C29 132 24 160 22 192L82 192C78 162 82 134 77 110C72 86 76 66 70 40z'
    s=P(body,w=5)+H('M72 40C74 66 70 86 77 110C82 134 78 162 82 192L60 192C66 160 62 100 58 44z',12,5,2.600,inside=body,span=190)
    s+=''.join(L(f'M{27-k%2} {y}C40 {y+9} 60 {y+9} {74+k%2} {y}',3.200) for k,y in enumerate((68,86,104,122,140,158,176)))
    s+=P('M50 -4C72 -4 88 10 88 30C88 50 72 64 50 64C28 64 12 50 12 30C12 10 28 -4 50 -4z',w=5)
    s+=(P if d else P)('M50 5C67 5 78 15 78 30C78 45 67 55 50 55C33 55 22 45 22 30C22 15 33 5 50 5z',fill=PAP if d else INK,w=3)
    import math as m
    for k in range(12):
        a=k*m.pi/6+.13;f=lambda r,t:(50+28*r*m.cos(t),30+25*r*m.sin(t));p,q,t=f(1.03,a-.17),f(1.03,a+.17),f(.70,a)
        if not d:s+=W(f'M{p[0]:.1f} {p[1]:.1f}L{t[0]:.1f} {t[1]:.1f}L{q[0]:.1f} {q[1]:.1f}z')
    s+=P('M10 197C12 186 20 183 26 189C30 180 40 181 43 190C49 183 58 183 62 191C67 182 77 183 80 190C86 185 92 188 93 197z',w=4)
    return s
def title():
    import random
    r=random.Random(8);s='';o=arch(26,74,14,96,42)
    # rock: neat woven bundles of short strokes, following the arch, two or three deep and ragged at the edge
    pts=[(17,y,math.pi) for y in range(93,40,-9)]+[(50+33*math.cos(t),40-37*math.sin(t),-t) for t in [math.pi-k*math.pi/12 for k in range(13)]]+[(83,y,0) for y in range(44,97,9)]
    old=[]
    for ring in range(3):
        for k,(x,y,a) in enumerate(pts):
            if ring and r.random()<(.3,.7)[ring-1]:continue
            d=1.5+ring*6.600;cx,cy=x+math.cos(a)*d,y+math.sin(a)*d;b=a+(.5 if (k+ring)%2 else -.5)+r.uniform(-.1,.1)
            for j in range(4):
                q=(j-1.500)*1.900;l=r.uniform(5,7);x0,y0=cx-math.sin(b)*q,cy+math.cos(b)*q;
                dx,dy=math.cos(b)*l,math.sin(b)*l;cut=1
                for ax,ay,bx,by in old:
                    ex,ey=bx-ax,by-ay;det=dx*ey-dy*ex
                    if abs(det)<1e-6:continue
                    u=((ax-x0)*ey-(ay-y0)*ex)/det;v=((ax-x0)*dy-(ay-y0)*dx)/det
                    if -.15<u<cut and -.15<v<1.15:cut=u-.9/l
                if cut*l<1.800:continue
                old.append((x0,y0,x0+dx*cut,y0+dy*cut));s+=L(f'M{x0:.1f} {y0:.1f}L{x0+dx*cut:.1f} {y0+dy*cut:.1f}',.75)
    s+=P(arch(17,83,3,97,40),w=1.700)
    for k in range(0,11):
        t=math.pi+k*math.pi/10;s+=L(f'M{50+24.500*math.cos(t):.1f} {41+27*math.sin(t):.1f}L{50+32.600*math.cos(t):.1f} {41+37.500*math.sin(t):.1f}',1)
    for y in(54,68,82):s+=L(f'M17 {y}L26 {y+.5}M74 {y-2}L83 {y-1.500}',1)
    s+=P(o,w=1.800)+H('M26 96L26 42L33 24L33 96z',88,1.900,.700,inside=o)+H('M26 42C27 24 38 14 50 14C62 14 73 24 74 42L70 44C68 30 60 21 50 21C40 21 32 30 30 44z',88,1.500,.700,inside=o)
    s+=L('M38 18C38.500 45 38 70 38.300 95M50 14.500C50.300 45 49.800 70 50 95M62 18C61.500 45 62 70 61.700 95',.9)
    s+=B('M26.500 36L58 34L63 37L58 40L26.500 41z')+B('M26.500 73L58 72L63 75L58 78L26.500 78.500z')+''.join(C(x,y,.9,PAP) for y in(37.800,75.300) for x in(31,41,51))
    s+=C(66,58,4.200,PAP,1.700)+C(66,53.500,2)
    # something is looking out through the little window
    s+=B('M42 45L58 45L58 56L42 56z')+C(47,50.500,2.300,PAP)+C(53.300,50.500,2.300,PAP)+C(47.500,50.800,.8)+C(53.700,50.800,.8)+L('M45.300 45L45.300 47M50.200 45L50.200 56M54.800 54L54.800 56',1)
    s+=L('M6 97.500C30 96.500 70 98.500 95 97',1.500)+L('M10 100.500L15 100.200M84 101L89 100.500',.9)
    return f'<g transform="translate(6 8) scale(.88)">{s}</g>'
if __name__=='__main__':
    A={n:f(0) for n,f in MON.items()};D={n+'x':f(1) for n,f in MON.items()}
    I=dict(door=door(),star=door(1),key=key,gem=gem,sword=sword,chest=chest(),across=across,down=down,undo=undo,del_=dele)
    m,vb=make({**A,**D},amt=.85);i,_=make(I,amt=.8);b,vb2=make(dict(boss=boss(0),bossx=boss(1)),size=200,pad=12,amt=.9);t,vb3=make(dict(title=title()),size=100,amt=.42)
    sheet({**m},vb,'/tmp/m2.png',180,60);sheet(i,vb,'/tmp/m3.png',110,34);sheet(b,vb2,'/tmp/m4.png',300,120);sheet(t,vb3,'/tmp/m5.png',400,220)
    out={**m,**i,**b,**t};open('../art.js','w').write('// inked drawings, traced from art-source/*.py. name: [paper shape, ink shape]. boxes are 108 square, boss is 224\nconst ART = {\n'+',\n'.join(f'{json.dumps(k.replace("del_","rub"))}: {json.dumps(v)}' for k,v in out.items())+'\n};\n')
    import os;print(os.path.getsize('../art.js'),{k:len(v[1]) for k,v in out.items()})
    ims=[Image.open(f'/tmp/m{k}.png') for k in(2,3,4,5)];o=Image.new('RGB',(1260,sum(x.height for x in ims)));y=0
    for x in ims:o.paste(x,(0,y));y+=x.height
    o.save('/tmp/m.png')
