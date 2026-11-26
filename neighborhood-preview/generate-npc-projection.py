"""Compile the supplied character sheet into one texture and sculpted outlines."""

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

# Source-space crops, figure center, and the first row of independently moving legs.
FIGURES = {
    "yuri": ((614, 87, 759, 478), 684, .52),
    "taeo": ((1150, 86, 1281, 478), 1214, .56),
    "minji": ((149, 78, 269, 478), 207, .56),
    "landlord": ((798, 605, 953, 1001), 872, .54),
    "prof": ((950, 579, 1110, 1001), 1024, .56),
    "grandma": ((1174, 620, 1323, 1001), 1248, .92),
    "elder": ((1316, 588, 1490, 1001), 1395, .52),
    "youngWoman": ((413, 605, 571, 1000), 501, .52),
    "youngMan": ((573, 578, 720, 1001), 642, .57),
    "girl": ((54, 663, 226, 997), 141, .70),
    "boy": ((218, 639, 349, 997), 283, .62),
    "classmate": ((898, 86, 1031, 478), 964, .57),
    "sheet-f1": ((9, 84, 155, 480), 89, .53),
    "sheet-f3": ((254, 87, 392, 479), 320, .54),
    "sheet-f4": ((381, 89, 515, 479), 450, .61),
    "sheet-f5": ((497, 83, 631, 479), 567, .60),
    "sheet-m1": ((775, 82, 911, 479), 846, .57),
    "sheet-m3": ((1027, 82, 1158, 479), 1092, .55),
    "sheet-m5": ((1274, 85, 1406, 479), 1340, .59),
    "sheet-m6": ((1399, 83, 1527, 479), 1467, .58),
}


def isolate(image, box, center):
    rgb = np.asarray(image.crop(box), dtype=np.int16)
    height, width = rgb.shape[:2]
    y, x = np.indices((height, width))
    paper = np.array([236, 229, 230])
    score = np.linalg.norm(rgb - paper, axis=2)
    warmth = rgb[:, :, 0] - rgb[:, :, 2]
    # Soft contact shadows are nearly as neutral as the paper at the soles.
    last_rows = y > height * .91
    figure = (score > 15) & (~last_rows | (warmth > 15) | (rgb.min(axis=2) < 155))
    # Cut along the narrow gap where figures on the same row nearly touch.
    if box[0] == 614:
        figure &= (x + box[0] >= np.interp(y + box[1], [87, 195, 242, 315, 477], [614, 621, 625, 621, 614]))
    if box[0] == 149:
        figure &= (x + box[0] >= np.interp(y + box[1], [78, 196, 212, 283, 330, 477], [149, 151, 156, 156, 149, 149]))
        figure &= (x + box[0] <= np.interp(y + box[1], [78, 195, 216, 242, 278, 477], [269, 261, 259, 261, 268, 269]))
    if box[0] == 1150:
        figure &= (x + box[0] >= np.interp(y + box[1], [86, 203, 224, 293, 326, 477], [1150, 1151, 1156, 1156, 1150, 1150]))
        figure &= (x + box[0] <= np.interp(y + box[1], [86, 195, 219, 299, 335, 477], [1280, 1278, 1276, 1276, 1280, 1280]))
    if box[0] == 898:
        figure &= (x + box[0] >= np.interp(y + box[1], [86, 198, 221, 318, 345, 477], [898, 900, 904, 904, 898, 898]))
    if box[0] == 1316:
        figure &= (x + box[0] >= np.interp(y + box[1], [588, 710, 773, 840, 1001], [1320, 1321, 1316, 1316, 1316]))
    cuts = {
        9: ([], [(84, 154), (190, 153), (265, 149), (322, 154)]),
        254: ([(87, 255), (220, 268), (279, 271), (330, 265)],
              [(87, 391), (190, 389), (240, 385), (280, 390)]),
        381: ([(89, 384), (214, 390), (266, 386), (330, 393)],
              [(89, 515), (205, 507), (274, 505), (323, 508)]),
        497: ([(83, 498), (205, 509), (272, 505), (332, 499)],
              [(83, 630), (192, 622), (248, 625), (310, 625)]),
        775: ([], [(82, 911), (201, 909), (255, 904), (319, 908)]),
        1027: ([(82, 1027), (212, 1038), (265, 1034), (313, 1030)],
               [(82, 1158), (205, 1153), (275, 1154), (320, 1157)]),
        1274: ([(85, 1274), (209, 1275), (268, 1279), (324, 1275)],
               [(85, 1406), (220, 1400), (285, 1399), (330, 1405)]),
        1399: ([(83, 1399), (213, 1403), (273, 1401), (323, 1399)], []),
    }
    if box[0] in cuts:
        left, right = cuts[box[0]]
        if left:
            figure &= x + box[0] >= np.interp(y + box[1], *zip(*left))
        if right:
            figure &= x + box[0] <= np.interp(y + box[1], *zip(*right))
    mask = Image.fromarray(figure.astype('uint8') * 255).copy()
    seed = (center - box[0], round(height * .18))
    ImageDraw.floodfill(mask, seed, 200)
    body = np.asarray(mask) == 200
    if body.sum() < width * height * .18:
        raise ValueError(f"Cannot isolate figure {box}")
    # Close pinholes in fabric without filling the gap between the ankles.
    solid = Image.fromarray(body.astype('uint8') * 255).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    padded = ImageOps.expand(solid, border=1, fill=0)
    ImageDraw.floodfill(padded, (0, 0), 127)
    filled = np.asarray(padded)[1:-1, 1:-1] != 127
    # Wisps can enclose a patch of paper. Keep these patches transparent, even
    # when there is no contiguous path from the patch to the crop boundary.
    interior = np.asarray(Image.fromarray(filled.astype('uint8')*255).filter(ImageFilter.MinFilter(13))) > 0
    hair_gap = (y < height*.36) & ~body & ~interior & (score < 50)
    head_edge = (y < height*.34) & ((y < height*.20) | (np.abs(x-seed[0]) > width*.235))
    crown = rgb[round(height*.065):round(height*.105), seed[0]-9:seed[0]+9]
    # Dark hair cannot include a patch of the neutral paper, including
    # anti-aliased pixels still attached to the foreground mask.
    if np.median(crown) < 150:
        hair_gap |= head_edge & ~interior & (score < 84) & (warmth < 30)
    filled &= ~hair_gap
    return rgb.astype('uint8'), filled


def bands(mask, start, end):
    lines = [y for y in range(start, end) if mask[y].any()]
    rows = []
    for y in sorted({lines[0], lines[-1], *lines[::4]}):
        x = np.flatnonzero(mask[y])
        rows.append([y, max(0, int(x[0])-1), min(mask.shape[1]-1, int(x[-1])+1)])
    return rows


def edge_colors(rgb, mask):
    """Replace matte-contaminated contour pixels with nearby interior colors."""
    matte = Image.fromarray(mask.astype('uint8') * 255)
    core = np.pad(np.asarray(matte.filter(ImageFilter.MinFilter(5))) > 0, 4)
    colors = np.pad(rgb, ((4, 4), (4, 4), (0, 0)), mode='edge')
    h, w = mask.shape
    filled = core[4:4+h, 4:4+w].copy()
    result = rgb.copy()
    offsets = sorted(((dy, dx) for dy in range(-4, 5) for dx in range(-4, 5)),
                     key=lambda step: step[0]**2 + step[1]**2)
    for dy, dx in offsets:
        source = np.s_[4+dy:4+dy+h, 4+dx:4+dx+w]
        transfer = ~filled & core[source]
        result[transfer] = colors[source][transfer]
        filled |= transfer
    return result


def upscale(rgb, alpha):
    """Upscale the paint and alpha separately so paper cannot bleed into hair."""
    size = (alpha.width * 2, alpha.height * 2)
    paint = Image.fromarray(rgb).resize(size, Image.Resampling.LANCZOS).convert('RGBA')
    paint.putalpha(alpha.resize(size, Image.Resampling.BICUBIC).filter(ImageFilter.GaussianBlur(.65)))
    return paint


def head_rim(rgb, mask):
    """Carry clean hair color a few pixels across the side seam of the head."""
    height, width = mask.shape
    paint, opaque = rgb.copy(), mask.copy()
    paper = np.array([236, 229, 230])
    for y in range(round(height * .37)):
        bounds = np.flatnonzero(mask[y])
        if bounds.size < 8:
            continue
        strength = float(np.clip((height * .37 - y) / (height * .045), 0, 1))
        reach = min(9, max(2, (bounds[-1] - bounds[0]) // 6))
        for edge, inward in ((bounds[0], 1), (bounds[-1], -1)):
            inner = edge + inward * np.arange(reach - 1, reach + 4)
            clean = rgb[y, inner[mask[y, inner]]]
            if clean.size == 0:
                continue
            color = np.median(clean, axis=0)
            for i in range(-2, reach):
                x = edge + inward * i
                if not 0 <= x < width:
                    continue
                wash = np.linalg.norm(paint[y, x].astype(float) - paper) < 63
                if not wash and mask[y, x]:
                    continue
                paint[y, x] = np.rint(paint[y, x] * (1-strength) + color * strength)
                if strength > .9:
                    opaque[y, x] = True
    return paint, opaque


def rear_colors(rgb, mask, name):
    height, width = mask.shape
    result = np.zeros_like(rgb, dtype=float)
    for y, row in enumerate(mask):
        side = np.flatnonzero(row)
        if len(side):
            left, right = side[0], side[-1]
            t = np.clip((np.arange(width)-left)/max(1, right-left), 0, 1)[:, None]
            a, b = rgb[y, min(left+5, right)], rgb[y, max(right-5, left)]
            result[y] = a*(1-t) + b*t
    extent = Image.fromarray(result.astype('uint8')).filter(ImageFilter.GaussianBlur(5))
    result = np.asarray(extent).astype(float)
    # A simple uninterrupted color for the back of the hair or cap. Small
    # variations from the sheet survive without projecting the face there.
    crown = np.s_[round(height*.04):round(height*.13), width//4:width*3//4]
    crown_pixels = rgb[crown][mask[crown]]
    if len(crown_pixels):
        color = np.median(crown_pixels, axis=0)
        y,x = np.indices(mask.shape)
        long_hair = name in {'youngWoman','girl','sheet-f1','sheet-f3','sheet-f4','sheet-f5'}
        hair_end = .44 if long_hair else .26
        middle = np.clip(1-np.abs(x-width*.5)/(width*(.22 if long_hair else .43)),0,1)
        strand = np.clip((height*hair_end-y)/(height*.07),0,1)*(.55+.40*middle)
        shade = .92+.14*np.sin(np.pi*np.clip(x/width,0,1))-.05*y/height
        result = result*(1-strand[...,None])+color*shade[...,None]*strand[...,None]
    return Image.fromarray(np.uint8(np.clip(result,0,255)))


def compile_sheet(source, target):
    image = Image.open(source).convert('RGB')
    # Five columns keep the doubled atlas below a mobile 4096px texture limit.
    logical_size = (5*384, ((len(FIGURES)+4)//5)*436)
    atlas = Image.new('RGBA', tuple(size*2 for size in logical_size))
    figures = {}
    for i, (name, (box, center, split)) in enumerate(FIGURES.items()):
        rgb, mask = isolate(image, box, center)
        height, width = mask.shape
        hip = round(height * split)
        knee = round(hip + (height - hip) * .53)
        axis = center - box[0]
        rgb = edge_colors(rgb, mask)
        seam, seam_mask = head_rim(rgb, mask)
        alpha = Image.fromarray(seam_mask.astype('uint8') * 255)
        front = upscale(seam, alpha)
        rear = upscale(np.asarray(rear_colors(seam, seam_mask, name)), alpha)
        x, y = (i%5)*384+5, (i//5)*436+5
        atlas.paste(front, (x*2, y*2))
        atlas.paste(rear, ((x+192)*2, y*2))
        left, right = mask.copy(), mask.copy()
        left[:, axis+2:] = False
        right[:, :axis-1] = False
        legs = []
        for side in (left, right):
            legs.append(bands(side, hip-8, height))
        figures[name] = {
            "origin": [x, y], "axis": axis, "height": height, "hip": hip, "knee": knee,
            "body": bands(mask, 0, hip+4), "legs": legs,
            "scale": .70 if name in {"girl", "boy"} else .94 if name in {"grandma","elder"} else 1,
        }
    target.mkdir(parents=True, exist_ok=True)
    atlas.save(target / 'atlas.webp', quality=95, method=6)
    atlas.save(target / 'atlas-web.webp', quality=82, method=6)
    (target / 'cast.json').write_text(json.dumps({"atlas": logical_size, "textureScale": 2, "figures": figures}, separators=(',', ':')), encoding='utf-8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('target', type=Path)
    args = parser.parse_args()
    compile_sheet(args.source, args.target)
