# Arma los carros sin fondo (img/recortes) y js/recortes.js a partir de PNG ya recortados.
# 1) Quita el fondo de img/fotos/*.jpg con @imgly/background-removal-node y guarda cada PNG, con el mismo nombre, en una carpeta.
# 2) python3 herramientas/recortes.py <carpeta>     (ocupa pillow, numpy y scipy)
# Revisa el resultado a ojo: si salió pegado otro carro o una persona, agrega su nombre a MAL y se usa la foto normal.
# Los recortes salen de fotos CC BY / CC BY-SA: conservan su licencia y su crédito.
MAL = set("land-rover-defender-90 chevrolet-corvette-zr1x ford-edge-2026 ford-ranger-2026 toyota-raize toyota-highlander-hev toyota-hiace-2026 ford-e-transit-2026 nissan-x-trail mazda-cx-3 nissan-z-2026 honda-pilot bmw-z4-2026 infiniti-qx80-2026 cadillac-escalade-iql-2026 acura-integra-type-s-2026 vw-tera-2026".split())
FIJO = {'toyota-supra-2026': 'ambar', 'mazda-mx5-2027': 'ambar', 'bmw-m2-2027': 'azul', 'chevrolet-spark-euv': 'violeta', 'chevrolet-corvette-stingray': 'rojo', 'toyota-gr-corolla-2026': 'rosa'}  # colores escogidos a mano para la portada
import glob,os,sys,json,colorsys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
src,dst=sys.argv[1],'img/recortes';os.makedirs(dst+'/m',exist_ok=True);R={}
for f in sorted(glob.glob(src+'/*.png')):
    n=os.path.basename(f)[:-4]
    im=Image.open(f).convert('RGBA');a=np.array(im);al=a[...,3].astype(float)
    al=np.clip((al-70)*255/170,0,255)
    lab,k=nd.label(al>120)
    if not k: continue
    t=nd.sum(np.ones_like(lab),lab,range(1,k+1));m=lab==1+int(np.argmax(t));m=nd.binary_dilation(m,iterations=2)
    al=np.where(m,al,0);a[...,3]=al.astype('uint8')
    ys,xs=np.where(al>60);x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1;H,W=al.shape
    borde=[s for s,c in(('izq',x0<=1),('der',x1>=W-1),('arr',y0<=1),('aba',y1>=H-1)) if c]
    c=Image.fromarray(a).crop((x0,y0,x1,y1));solid=np.array(c);px=solid[solid[...,3]>230][:,:3]/255
    mx=px.max(1);mn=px.min(1);sat=(mx-mn)/np.maximum(mx,.01);w=(sat>.35)&(mx>.2)
    frac=float(w.mean());h=None
    if frac>.12:
        q=px[w];hs=np.array([colorsys.rgb_to_hsv(*p)[0] for p in q[::max(1,len(q)//3000)]]);hh,_=np.histogram(hs,24,(0,1));h=int((np.argmax(hh)+.5)*15)
    g=c.copy();g.thumbnail((800,900));g.save(f'{dst}/{n}.webp',quality=84,method=5)
    s=c.copy();s.thumbnail((440,300));s.save(f'{dst}/m/{n}.webp',quality=80,method=5)
    R[n]={'r':round(c.width/c.height,3),'w':c.width,'borde':borde,'tono':h,'frac':round(frac,2)}

def tono(n,t):
    if n in FIJO: return FIJO[n]
    if t is None: return None
    if t<18 or t>=335: return ['ambar','turquesa','lima'][len(n)%3]
    if t<45: return 'turquesa'
    if t<80: return 'violeta'
    if t<170: return 'rosa'
    if t<200: return 'naranja'
    return ['naranja','ambar','rosa'][len(n)%3]

o = {}
for n in sorted(R):
    if n in MAL:
        os.remove(f'{dst}/{n}.webp'); os.remove(f'{dst}/m/{n}.webp'); continue
    t = tono(n, R[n]['tono'] if R[n]['frac'] > .2 else None); o[n] = [R[n]['r']] + ([t] if t else [])
open('js/recortes.js', 'w').write('// Lo hace herramientas/recortes.py: carros sin fondo. nombre de la foto: [ancho/alto, color de su escena].\nwindow.RECORTES = ' + json.dumps(o, separators=(',', ':')) + ';\n')
print(len(o), 'recortes')
