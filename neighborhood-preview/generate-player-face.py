"""Draw the original transparent character layers and an optional tracing guide."""
import argparse
from math import cos, pi, sin, sqrt
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

SIZE, AA = 1024, 2
EYE_X = (291, 733)
EYE_Y = 451
INK = '#4a3029'


def canvas():
    return Image.new('RGBA', (SIZE * AA, SIZE * AA))


def bezier(segments):
    result = [segments[0][0]]
    for a, b, c, d in segments:
        for i in range(1, 21):
            t = i / 20
            u = 1 - t
            result.append(tuple(u**3*a[j] + 3*u*u*t*b[j] + 3*u*t*t*c[j] + t**3*d[j] for j in (0, 1)))
    return result


def scaled(points):
    return [(round(x*AA), round(y*AA)) for x, y in points]


def stroke(draw, points, color, width):
    draw.line(scaled(points), fill=color, width=max(1, round(width*AA)), joint='curve')
    for x, y in (points[0], points[-1]):
        radius = width/2
        draw.ellipse(((x-radius)*AA, (y-radius)*AA, (x+radius)*AA, (y+radius)*AA), fill=color)


def oval(draw, x, y, rx, ry, color):
    draw.ellipse(((x-rx)*AA, (y-ry)*AA, (x+rx)*AA, (y+ry)*AA), fill=color)


def painted_iris(draw, x, y, rx, ry):
    for i in range(35,-1,-1):
        t = i/35
        width = rx*(.40+.60*t)
        height = ry*(.43+.57*t)
        shade = sin(pi*t)**.8
        color = (round(87+63*shade), round(53+46*shade), round(36+36*shade), 255)
        oval(draw,x,y,width,height,color)
    for i in range(32):
        a = i*pi/16
        thread = 1 if i%3==0 else -1
        p = [(x+cos(a)*rx*.68,y+sin(a)*ry*.67),
             (x+cos(a+.025)*rx*(.87+.025*sin(i*3)),y+sin(a+.025)*ry*.85)]
        stroke(draw,p,(int(142+thread*46),int(87+thread*28),int(56+thread*20),255),1.5)
    oval(draw,x-1,y-1,rx*.53,ry*.58,'#372723')
    oval(draw,x-21,y-21,13,12,'#fff9eb')
    oval(draw,x+17,y+20,6,5.6,'#fff3d8')


def eyes(mood):
    im = canvas()
    for side, center in zip((-1,1), EYE_X):
        lift = -9 if mood=='surprise' else 0
        def xy(p):
            return (center+side*p[0]*1.12,EYE_Y+lift+p[1]*1.18)
        def path(segments):
            return [xy(p) for p in bezier(segments)]
        a, b = (-103,4), (101,-8)
        h = 72 if mood=='surprise' else 62
        top = path([(a,(-66,-h-14),(52,-h-28),b)])
        bottom = path([(b,(69,78),(-70,76),a)])
        draw = ImageDraw.Draw(im)
        if mood in ('closed','smile'):
            arc = path([((-99,8),(-59,-55 if mood=='smile' else 34),(50,-70 if mood=='smile' else 39),(96,1))])
            stroke(draw,arc,INK,9 if mood=='smile' else 7)
            stroke(draw,path([((82,2),(102,0),(110,-2),(116,-9))]),INK,4)
            continue
        mask = Image.new('L', im.size)
        ImageDraw.Draw(mask).polygon(scaled(top+bottom), fill=255)
        detail = Image.new('RGBA',im.size,'#fff5e8')
        idraw = ImageDraw.Draw(detail)
        oval(idraw, center-side*11, EYE_Y-61, 105,26,'#eedacf')
        painted_iris(idraw, center-side*5,EYE_Y+lift-1,70 if mood=='open' else 72,77 if mood=='open' else 83)
        im.paste(detail,(0,0),mask)
        draw = ImageDraw.Draw(im)
        stroke(draw,bottom,'#ba8170',2.8)
        stroke(draw,top,INK,6.5)
        stroke(draw,path([((82,-23),(98,-27),(108,-31),(111,-44))]),INK,4.5)
        stroke(draw,path([((63,-37),(78,-42),(84,-47),(86,-54))]),INK,3.2)
    return im


def brows(style):
    im=canvas()
    draw=ImageDraw.Draw(im)
    for side, center in zip((-1,1),EYE_X):
        y={'soft':311,'smile':307,'raised':285}[style]
        line=bezier([((-79,12),(-32,-23),(39,-24),(83,2))])
        arranged=[(center+x*side,y+dy) for x,dy in line]
        stroke(draw,arranged,'#654537',10)
        stroke(draw,arranged[6:-3],'#77503e',3.8)
    return im


def mouth(style):
    im=canvas()
    draw=ImageDraw.Draw(im)
    shape={
        'neutral': [((477,714),(498,728),(528,728),(549,712))],
        'smile': [((464,709),(482,746),(527,754),(556,708)),((556,708),(526,724),(486,727),(464,709))],
        'surprise': [((486,725),(484,700),(537,694),(538,726)),((538,726),(533,752),(488,750),(486,725))],
        'speak': [((479,715),(491,701),(531,700),(548,714)),((548,714),(527,743),(491,739),(479,715))],
    }[style]
    line=bezier(shape)
    if style=='neutral':
        stroke(draw,line,'#9c5a50',6)
    else:
        draw.polygon(scaled(line), fill='#92534f')
        oval(draw,514,724 if style=='surprise' else 731,13,5,'#bb776d')
    return im


def blush():
    x,y=np.meshgrid(np.arange(SIZE),np.arange(SIZE))
    alpha=np.zeros((SIZE,SIZE))
    for cx in (231,793):
        d=((x-cx)/76)**2+((y-594)/36)**2
        alpha+=np.maximum(0,1-d)**2*56
    rgba=np.full((SIZE,SIZE,4),[221,123,117,0],dtype=np.uint8)
    rgba[:,:,3]=np.minimum(alpha,255).astype(np.uint8)
    return Image.fromarray(rgba).resize((SIZE*AA,SIZE*AA))


def save(im, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.resize((SIZE,SIZE),Image.Resampling.LANCZOS).save(path,optimize=True)


def guide(path):
    im=canvas()
    d=ImageDraw.Draw(im)
    font_path=Path('C:/Windows/Fonts/malgun.ttf')
    font=ImageFont.truetype(str(font_path) if font_path.exists() else 'DejaVuSans.ttf',43*AA)
    small=ImageFont.truetype(str(font_path) if font_path.exists() else 'DejaVuSans.ttf',25*AA)
    def label(x,y,text,style=small):
        d.text((x*AA,y*AA),text,font=style, fill='#2f514d',stroke_width=AA,stroke_fill='#ffffff')
    for i in range(64, SIZE, 64):
        stroke(d,[(i,64),(i,960)],(83,117,112,80),1)
        stroke(d,[(64,i),(960,i)],(83,117,112,80),1)
    d.rectangle((64*AA,64*AA,960*AA,960*AA),outline=(54,99,91,150),width=2*AA)
    for cy,color in [(311,'#866a88'),(451,'#45857b'),(594,'#ae6972'),(723,'#9b7356')]:
        stroke(d,[(112,cy),(914,cy)],color,2)
    stroke(d,[(512,170),(512,846)],'#526a85',2)
    for cx in EYE_X:
        d.ellipse(((cx-115)*AA, (451-77)*AA, (cx+115)*AA, (451+80)*AA),outline='#45857b',width=3*AA)
        stroke(d,[(cx-12,451),(cx+12,451)],'#45857b',3)
        stroke(d,[(cx,439),(cx,463)],'#45857b',3)
    for cx in (231,793):
        d.ellipse(((cx-76)*AA,(594-36)*AA,(cx+76)*AA,(594+36)*AA),outline='#ae6972',width=2*AA)
    d.ellipse((464*AA,699*AA,556*AA,750*AA),outline='#9b7356',width=3*AA)
    label(82,82,'틈 · 얼굴 파츠 1024 × 1024',font)
    label(88,263,'눈썹 기준 y311');label(111,361,'눈 중심  x291 / x733 · y451')
    label(111,552,'볼터치 y594');label(107,681,'입 중심  x512 · y723')
    label(88,904,'정면 기준 · 안내선을 끄고 투명 PNG로 내보내기')
    save(im,path)


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--face-dir', type=Path)
    parser.add_argument('--guide', type=Path)
    args=parser.parse_args()
    if args.face_dir:
        for key, factory, names in (
            ('eyes',eyes,('open','closed','smile','surprise')),
            ('brows',brows,('soft','smile','raised')),
            ('mouth',mouth,('neutral','smile','surprise','speak')),
        ):
            for name in names:
                save(factory(name), args.face_dir/f'{key}-{name}.png')
        save(blush(),args.face_dir/'blush.png')
    if args.guide:
        guide(args.guide)
