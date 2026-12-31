"""clean vector drawing -> rendered big -> roughened like printed ink -> traced back to a small svg path"""
import math,random,io,json,sys
import numpy as np,cv2
from PIL import Image
from playwright.sync_api import sync_playwright
INK='#000';PAP='#fff';R=1100
rnd=random.Random(4)
def P(d,fill=PAP,w=3,extra=''):return f'<path d="{d}" fill="{fill}" stroke="{INK}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round" {extra}/>'
def B(d):return f'<path d="{d}" fill="{INK}"/>'                      # solid black
def W(d):return f'<path d="{d}" fill="{PAP}"/>'                      # white cut out of black
def L(d,w=2):return f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'
def C(x,y,r,f=INK,w=0):return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}" stroke="{INK}" stroke-width="{w}"/>'
def M(s,ax=100):return s+f'<g transform="translate({ax} 0) scale(-1 1)">{s}</g>'   # both sides
_n=[0]
def H(shape,ang=40,gap=3.8,w=1.5,box=(-10,-10,110,110),inside=None,color=INK,span=80):
    """hand hatching clipped to a shape: tapered strokes, uneven spacing"""
    _n[0]+=1;i=_n[0];a=math.radians(ang);cx,cy=50,50;o='';t=-80
    while t<span:
        t+=gap*rnd.uniform(.8,1.2);j=rnd.uniform(-.08,.08);ux,uy=math.cos(a+j),math.sin(a+j);x,y=cx-math.sin(a)*t,cy+math.cos(a)*t
        x0,y0,x1,y1=x-90*ux,y-90*uy,x+90*ux,y+90*uy
        o+=f'<path d="M{x0:.1f} {y0:.1f}L{x1:.1f} {y1:.1f}" stroke="{color}" stroke-width="{w*rnd.uniform(.75,1.2):.2f}"/>'
    c2=f'<clipPath id="d{i}"><path d="{inside}"/></clipPath>' if inside else ''
    g=f'<clipPath id="c{i}"><path d="{shape}"/></clipPath>{c2}'
    body=f'<g clip-path="url(#c{i})">{o}</g>'
    return g+(f'<g clip-path="url(#d{i})">{body}</g>' if inside else body)
def noise(shape,cell,seed):
    r=np.random.RandomState(seed);h,w=shape;n=r.randn(h//cell+3,w//cell+3).astype(np.float32)
    return cv2.resize(n,(w,h),interpolation=cv2.INTER_CUBIC)
def rough(a,seed,amt=1.0):
    h,w=a.shape;yy,xx=np.mgrid[0:h,0:w].astype(np.float32)
    dx=noise(a.shape,46,seed)*3.6*amt+noise(a.shape,15,seed+1)*1.5*amt;dy=noise(a.shape,46,seed+2)*3.6*amt+noise(a.shape,15,seed+3)*1.5*amt
    a=cv2.remap(a,xx+dx,yy+dy,cv2.INTER_LINEAR,borderValue=0)
    a=cv2.GaussianBlur(a,(0,0),3.2)
    return a+noise(a.shape,11,seed+4)*.07*amt+noise(a.shape,90,seed+5)*.05*amt
def trace(b,scale,eps=1.5,least=26):
    cs,_=cv2.findContours(b.astype(np.uint8),cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE);o=''
    for c in cs:
        if cv2.contourArea(c)<least:continue
        p=cv2.approxPolyDP(c,eps,True)[:,0,:]/scale
        if len(p)<3:continue
        f=lambda v:('%.1f'%v).rstrip('0').rstrip('.').replace('-0.','-.').lstrip('0') or '0'
        o+='M'+'L'.join(f'{f(x)} {f(y)}' for x,y in p)+'z'
    return o
def make(items,size=100,pad=4,amt=1.0):
    """items: name -> svg body. returns name -> [paper path, ink path], in a size x size box"""
    out={}
    with sync_playwright() as p:
        b=p.chromium.launch();pg=b.new_page(viewport={'width':R,'height':R})
        for k,(n,s) in enumerate(items.items()):
            v=size+2*pad
            pg.set_content(f'<body style="margin:0"><svg width="{R}" height="{R}" viewBox="{-pad} {-pad} {v} {v}">{s}</svg>');im=np.array(Image.open(io.BytesIO(pg.screenshot(omit_background=True))).convert('RGBA')).astype(np.float32)/255
            al=im[...,3];ink=al*(1-im[...,0]);sc=R/v
            i2=rough(ink,k*10,amt);a2=rough(al,k*10,amt)
            sil=(a2>.5).astype(np.uint8);sil=cv2.erode(sil,np.ones((5,5)))
            out[n]=[trace(sil,sc,3),trace(i2>.5,sc)]
        b.close()
    return out,f'0 0 {size+2*pad} {size+2*pad}'
def sheet(out,vb,fn,big=230,small=62,extra=''):
    h=''
    for sz in(big,small):
        h+='<div style="display:flex;gap:14px;padding:12px;flex-wrap:wrap">'+''.join(f'<svg width="{sz}" height="{sz}" viewBox="{vb}"><path d="{a}" fill="#fff"/><path d="{i}" fill="#111" fill-rule="evenodd"/></svg>' for a,i in out.values())+'</div>'
    with sync_playwright() as p:
        b=p.chromium.launch();pg=b.new_page(viewport={'width':1260,'height':420});pg.set_content('<body style="margin:0;background:#EFEFEA">'+h+extra);pg.screenshot(path=fn,full_page=True)
