"""Offline only. Requires Pillow and NumPy; never regenerates the artwork."""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter


ASSETS = Path(__file__).resolve().parents[1] / 'assets' / 'frames'
FRAMES = {'smoky-crown': (8, 3), 'fallen-wings': (5, 9), 'midnight-roses': (5, 5)}


def matte(source, tolerance, closing):
    rgb = np.asarray(source).astype(np.float32)
    distance = rgb.max(axis=2)
    h, w = distance.shape
    # Close narrow breaks in the silhouette before flooding. Otherwise near-black
    # seams between the feathers can connect to the outside and get punched out.
    foreground = Image.fromarray(np.where(distance <= tolerance, 0, 255).astype('uint8'))
    barrier = foreground.filter(ImageFilter.MaxFilter(closing)).filter(ImageFilter.MinFilter(closing))
    # Pad with the background label to seed the entire perimeter at once.
    mask = Image.fromarray(np.pad(np.asarray(barrier), 1)).copy()
    ImageDraw.floodfill(mask, (0, 0), 1)
    ImageDraw.floodfill(mask, (w // 2 + 1, h // 2 + 1), 1)
    labels = np.asarray(mask)[1:-1, 1:-1]
    background = labels == 1
    if closing == 3:
        # Clear the few trapped air pockets in the crown's chains. Never apply
        # this to the wings or roses: near-black inside those is painted detail.
        inner = Image.fromarray(labels.copy()).copy()
        for y in range(3, int(h*.42), 4):
            for x in range(3, w, 4):
                if distance[y, x] <= 3 and inner.getpixel((x, y)) == 0:
                    ImageDraw.floodfill(inner, (x, y), 2)
        background |= (np.asarray(inner) == 2) & (distance < 6)
    edge = np.asarray(Image.fromarray(background.astype('uint8') * 255).filter(ImageFilter.MaxFilter(5))) > 0
    edge = (edge & (distance > 5)) | ((np.asarray(foreground) == 0) & edge)
    alpha = np.where(background, 0, np.where(edge, np.clip((distance - 2) / 28, .08, 1), 1))
    # Convert the dark-premultiplied outline into straight-alpha edge pixels.
    color = np.clip((rgb - (1-alpha[:, :, None])*2)/np.maximum(.12,alpha[:, :, None]), 0, 255)
    return Image.fromarray(np.dstack((color, alpha*255)).astype('uint8'))


def opening(image):
    # Fit an almost fully clear circle in the central opening. A tiny allowance
    # for isolated thorns/crystal tips means the real edge can cover the photo.
    size = 256
    edge = np.asarray(image.getchannel('A').resize((size, size), Image.Resampling.BOX)) > 26
    ys, xs = np.nonzero(edge)
    best = None
    for cy in range(106, 145):
        for cx in range(121, 136):
            ds = (xs - cx)**2 + (ys - cy)**2
            r = np.sqrt(np.partition(ds, min(len(ds)-1, 18))[18])
            score = r - .105 * abs(cy - 128) - .19 * abs(cx - 128)
            if best is None or score > best[0]:
                best = (score, cx, cy, r)
    _, cx, cy, r = best
    if not size * .20 < r < size * .49:
        raise ValueError('Background or opening could not be measured')
    return {'centerX': round(cx/size, 5), 'centerY': round(cy/size, 5), 'innerDiameter': round(2*r/size, 5)}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--proof', type=Path, help='Contact sheet on dark and light surfaces')
    args = parser.parse_args()
    proof = Image.new('RGB', (924, 622), '#15131b')
    ImageDraw.Draw(proof).rectangle((0, 311, 924, 622), fill='#f1eef4')
    metrics = {}
    for col, (slug, (tolerance, closing)) in enumerate(FRAMES.items()):
        with Image.open(ASSETS / 'originals' / f'{slug}.png') as png:
            src = png.convert('RGB')
        if src.width != src.height:
            raise ValueError(f'{slug}: expected a square source')
        cut = matte(src, tolerance, closing)
        metrics[slug] = opening(cut)
        for size in (1024, 512):
            target = ASSETS / f'{slug}-{size}.webp'
            raster = cut.resize((size, size), Image.Resampling.LANCZOS)
            for quality in (88, 80, 74, 68, 62, 55, 48):
                raster.save(target, format='WEBP', quality=quality, alpha_quality=96, method=6)
                if target.stat().st_size <= 200_000:
                    break
            if target.stat().st_size > 200_000:
                raise ValueError(f'{target.name}: exceeds 200KB')
        if args.proof:
            thumb = cut.resize((286, 286), Image.Resampling.LANCZOS)
            for y in (12, 323):
                proof.paste(thumb, (11 + 308*col, y), thumb)
    if args.proof:
        proof.save(args.proof)
    print(json.dumps(metrics, indent=2))


if __name__ == '__main__':
    main()
