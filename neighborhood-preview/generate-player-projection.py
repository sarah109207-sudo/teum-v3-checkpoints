"""Bake color-key masks and a wrap atlas from the player's A-pose (Pillow, NumPy)."""

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter


# Curves are on the original 1086 × 1448 drawing. They separate garments and
# skin where two parts touch and give the hidden surfaces a little overlap.
FACE = [
    (515, 145), (539, 136, 573, 139, 592, 151),
    (611, 176, 607, 213, 639, 239), (650, 249, 659, 258, 665, 262),
    (674, 268, 691, 262, 697, 269), (716, 310, 682, 341, 650, 324),
    (635, 354, 603, 370, 577, 379), (576, 385, 577, 390, 577, 395),
    (560, 401, 541, 401, 522, 395), (522, 389, 523, 385, 523, 378),
    (485, 368, 455, 351, 443, 329), (417, 341, 390, 320, 392, 288),
    (397, 282, 414, 279, 426, 271), (444, 260, 466, 240, 474, 219),
    (482, 207, 485, 198, 489, 185), (494, 174, 509, 156, 515, 145),
]
TORSO = [
    (507, 389), (522, 380, 571, 379, 588, 388), (601, 396, 603, 412, 606, 418),
    (631, 423, 653, 438, 663, 460), (670, 495, 662, 543, 666, 591),
    (674, 649, 689, 707, 672, 751), (644, 763, 599, 765, 580, 748),
    (551, 742, 519, 744, 502, 747), (478, 762, 427, 763, 409, 750),
    (402, 714, 415, 663, 423, 622), (431, 561, 421, 494, 432, 461),
    (445, 441, 472, 426, 496, 418), (500, 407, 499, 400, 507, 389),
]
SLEEVES = [
    [(439, 451), (425, 462, 410, 492, 403, 521), (380, 580, 355, 639, 332, 687),
     (322, 706, 317, 719, 325, 736), (322, 748, 316, 760, 313, 770),
     (300, 782, 282, 819, 297, 844), (314, 878, 348, 866, 364, 839),
     (374, 822, 377, 809, 378, 798), (388, 797, 390, 778, 401, 760),
     (421, 745, 427, 704, 431, 665), (446, 613, 465, 564, 464, 522),
     (467, 490, 465, 463, 439, 451)],
    [(655, 448), (675, 460, 691, 500, 701, 531), (716, 583, 737, 635, 758, 686),
     (767, 708, 775, 727, 767, 739), (768, 751, 775, 761, 776, 772),
     (791, 789, 804, 820, 791, 849), (773, 877, 741, 872, 726, 851),
     (717, 834, 712, 813, 710, 797), (698, 797, 693, 777, 686, 761),
     (666, 749, 663, 718, 655, 671), (647, 621, 633, 564, 629, 522),
     (624, 484, 627, 459, 655, 448)],
]
LEGS = [
    [(414, 733), (462, 715), (518, 643), (554, 647), (553, 798),
     (538, 1051), (538, 1320), (507, 1329), (512, 1425), (375, 1429),
     (378, 1320), (331, 1315), (359, 1116), (392, 877)],
    [(547, 649), (605, 647), (674, 731), (689, 827), (715, 1118),
     (752, 1315), (707, 1320), (712, 1429), (577, 1429), (580, 1324),
     (551, 1322), (547, 1056), (539, 814)],
]

PARTS = ('face', 'hair', 'torso', 'armLeft', 'armRight', 'legLeft', 'legRight')
GUIDE = (1086, 1448)


def draw_mask(commands, size):
    points = [commands[0]]
    for command in commands[1:]:
        if len(command) == 2:
            points.append(command)
            continue
        start = np.asarray(points[-1])
        a, b, end = np.asarray(command).reshape(3, 2)
        for t in np.linspace(0, 1, 31)[1:]:
            points.append(tuple((1-t)**3*start + 3*t*(1-t)**2*a + 3*t*t*(1-t)*b + t**3*end))
    mask = Image.new('L', size)
    ImageDraw.Draw(mask).polygon(points, fill=255)
    return np.asarray(mask) > 0


def cutout(image):
    rgb = np.asarray(image).astype(np.int16)
    # The original is opaque and its grey backdrop varies slightly in value.
    # Only remove near-neutral pixels connected to the image border.
    neutral = (np.ptp(rgb, axis=2) <= 12) & (rgb.min(axis=2) >= 151)
    matte = Image.fromarray(np.uint8(~neutral)*255).copy()
    ImageDraw.floodfill(matte, (0, 0), 127)
    return np.asarray(matte) != 127


def extend(rgb, mask):
    # Propagate the nearest visible source coordinate into transparent space.
    height, width = mask.shape
    yy, xx = np.indices(mask.shape, dtype=np.int32)
    sy, sx = np.where(mask, yy, -10000), np.where(mask, xx, -10000)
    dist = (sy-yy)**2 + (sx-xx)**2
    step = 2**(max(width, height).bit_length()-1)
    while step:
        for dy, dx in ((-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)):
            offset_y, offset_x = dy*step, dx*step
            if abs(offset_y) >= height or abs(offset_x) >= width:
                continue
            dest = (slice(max(0,offset_y), min(height,height+offset_y)),
                    slice(max(0,offset_x), min(width,width+offset_x)))
            src = (slice(max(0,-offset_y), min(height,height-offset_y)),
                   slice(max(0,-offset_x), min(width,width-offset_x)))
            next_y, next_x = sy[src].copy(), sx[src].copy()
            delta = (next_y-yy[dest])**2 + (next_x-xx[dest])**2
            closer = delta < dist[dest]
            sy[dest][closer] = next_y[closer]
            sx[dest][closer] = next_x[closer]
            dist[dest][closer] = delta[closer]
        step //= 2
    return rgb[sy, sx], np.sqrt(dist)


def wrap_colors(rgb, shape, part):
    # Use the two visible edges of each slice on the back, with a smooth blend
    # between them. A supplied rear picture can replace these UVs at runtime.
    height, width = shape.shape
    back = np.zeros_like(rgb)
    edge = np.ones(shape.shape, dtype=float)
    columns = np.arange(width)
    for y in range(height):
        indices = np.flatnonzero(shape[y])
        if len(indices):
            left, right = indices[0], indices[-1]
            mix = np.clip((columns-left)/max(1,right-left), 0, 1)[:, None]
            padding = 4 if part == 'hair' else 1
            a = rgb[y, min(left+padding,right)].astype(float)
            b = rgb[y, max(right-padding,left)].astype(float)
            back[y] = a*(1-mix)+b*mix
            edge[y] = np.clip(np.minimum(columns-left,right-columns)/36,0,1)
    present = np.flatnonzero(shape.any(axis=1))
    back[:present[0]] = back[present[0]]
    back[present[-1]+1:] = back[present[-1]]
    smooth = np.asarray(Image.fromarray(back).filter(ImageFilter.GaussianBlur(12 if part == 'hair' else 5))).copy()
    if part == 'hair':
        # Clothes and skin occlude the center of the long hair in the front image.
        # The outer waves still supply the colors for its unseen back.
        brown = np.array([100, 63, 44], dtype=float)
        smooth = np.uint8(smooth*.32 + brown*.68)
    edge = edge[...,None]
    return Image.fromarray(np.uint8(back*(1-edge)+smooth*edge))


def bands(shape, distance, part, x0, y0):
    lines = np.flatnonzero(shape.any(axis=1))
    rows = []
    for y in sorted({lines[0], lines[-1], *range(lines[0]+4, lines[-1], 7)}):
        row = np.flatnonzero(shape[y])
        if not len(row):
            continue
        left, right = row[0], row[-1]
        # A front recession lets the face, shoulders and sleeves sit within
        # the large hair volume without moving the original outer silhouette.
        inset = ([round(float(distance[y, x]), 1)
                  for x in np.round(np.linspace(right, left, 17)).astype(int)]
                 if part == 'hair' else [])
        rows.append([int(y+y0), int(left+x0), int(right+x0), *inset])
    return rows


def make_projection(source, target):
    image = Image.open(source).convert('RGB')
    if image.size != GUIDE:
        raise ValueError('The masks are guided to the 1086 × 1448 A-pose.')
    rgb = np.asarray(image)
    foreground = cutout(image)
    y, x = np.indices(foreground.shape)
    face = draw_mask(FACE, GUIDE)
    torso = draw_mask(TORSO, GUIDE)
    arms = [draw_mask(path, GUIDE) for path in SLEEVES]
    legs = [draw_mask(LEGS[0],GUIDE) & (x <= 544),draw_mask(LEGS[1],GUIDE) & (x > 544)]

    # Visible slots are exclusive, cropped from the original with no repainting.
    labels = np.where(y < 724, 2, np.where(x < 545, 6, 7)).astype(np.uint8)
    collar = (y >= 388) & (rgb[:,:,0] >= 150)
    torso = torso & ((y >= 430) | collar)
    for tag, mask in [(6,legs[0]),(7,legs[1]),(4,arms[0]),(5,arms[1]),(3,torso),(1,face)]:
        labels[mask] = tag
    labels[~foreground] = 0
    # Geometry uses slightly overlapping hidden surfaces. Hair behind the
    # face is one continuous volume rather than two detached strips.
    hair = (y < 706) & (labels == 2)
    for row in hair:
        cols = np.flatnonzero(row)
        if len(cols) > 1:
            row[cols[0]:cols[-1]+1] = True
    # Keep a small hidden shoulder and hip beneath each seam.
    solid = [face, hair, torso, *arms, *legs]
    target.mkdir(parents=True, exist_ok=True)
    cut = image.copy()
    cut.putalpha(Image.fromarray(np.uint8(foreground)*255))
    cut.save(target/'cutout.png', optimize=True)

    # Front and back have the same pixel scale and gutters for mipmapping.
    atlas_width = 2048
    atlas = Image.new('RGB', (atlas_width, 2048))
    manifest = {'width': image.width, 'height': image.height, 'atlas': [], 'parts': []}
    patches = []
    interior = np.asarray(Image.fromarray(np.uint8(foreground)*255).filter(ImageFilter.MinFilter(7))) > 0
    for index, part in enumerate(PARTS, 1):
        visible = labels == index
        shape = (solid[index-1] | visible) & foreground
        ys, xs = np.where(shape)
        x0, x1 = max(0,xs.min()-8), min(image.width,xs.max()+9)
        y0, y1 = max(0,ys.min()-8), min(image.height,ys.max()+9)
        box = np.s_[y0:y1,x0:x1]
        colors, distance = extend(rgb[box], visible[box])
        # Keep the original color across tiny overlaps between the moving shells.
        # Outside the silhouette, continue the nearest paint, not the grey key.
        keep = foreground[box] & (distance <= 9)
        colors[keep] = rgb[box][keep]
        if part == 'hair':
            # Remove the thin grey fringe only from the wrap; keep the source
            # colors in the masks and everywhere inside the silhouette.
            fringe = ~interior[box]
            inside, _ = extend(rgb[box],visible[box] & interior[box])
            colors[fringe] = inside[fringe]
        bounds = [None,None]
        patches.append((Image.fromarray(colors),x0,y0,bounds,0))
        patches.append((wrap_colors(colors, shape[box], part),x0,y0,bounds,1))
        if part == 'hair':
            distance = np.asarray(Image.fromarray(np.uint8(np.minimum(distance,255))).filter(ImageFilter.GaussianBlur(7)))
        manifest['parts'].append({'id':part, 'maps':bounds, 'bands':bands(shape[box], distance, part, x0, y0)})
        mask = np.zeros((*visible.shape,4),dtype=np.uint8)
        mask[visible,:3] = rgb[visible]
        mask[visible,3] = 255
        Image.fromarray(mask).save(target/(part+'.png'), optimize=True)
    mx, my, shelf = 0, 0, 0
    for patch,x0,y0,bounds,side in sorted(patches,key=lambda row:-row[0].height):
        width, height = patch.size
        if mx+width > atlas_width:
            mx, my, shelf = 0, my+shelf, 0
        if my+height > atlas.height:
            raise ValueError('Projection atlas exceeds 2048 × 2048.')
        atlas.paste(patch, (mx,my))
        bounds[side] = [int(mx-x0),int(my-y0)]
        mx += width
        shelf = max(shelf,height)
    height = my+shelf
    manifest['atlas'] = [atlas_width,height]
    atlas.crop((0,0,atlas_width,height)).save(target/'wrap.webp', lossless=True, method=5)
    (target/'projection.json').write_text(json.dumps(manifest,separators=(',',':'))+'\n',encoding='utf-8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('target', type=Path, nargs='?', default=Path(__file__).parent/'character-assets'/'projection')
    args = parser.parse_args()
    make_projection(args.source, args.target)
