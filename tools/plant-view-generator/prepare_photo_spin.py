"""Prepare a 24-view turntable from one featured dictionary image and three reference-led sheets.

The reference is retained with its full framing and watermark in frame 00.
Each sheet is in reading order, left to right and top to bottom. Its eight cells
start at 0°, 15°, or 30° and continue at 45° steps. Discard the reconstructed
0° cell. All other cells are explicit approximations of unseen viewpoints.
"""

import argparse
import io
from pathlib import Path
import tempfile

from PIL import Image, ImageOps


def photo_size(image, width):
    return (width, 2 * round(image.height * width / image.width / 2))


def read_views(reference, sheets, columns, rows):
    if columns * rows != 8 or len(sheets) != 3:
        raise ValueError("Expected three sheets with eight viewpoints each")
    with Image.open(reference) as source:
        original = ImageOps.exif_transpose(source).convert("RGB")
    size = photo_size(original, min(600, original.width))
    views = [None] * 24
    views[0] = original.resize(size, Image.Resampling.LANCZOS)
    for offset, path in enumerate(sheets):
        with Image.open(path) as raw:
            sheet = raw.convert("RGB")
        for index in range(8):
            frame = 3 * index + offset
            if frame == 0:
                continue
            row, col = divmod(index, columns)
            tile = sheet.crop((round(col * sheet.width / columns), round(row * sheet.height / rows),
                               round((col + 1) * sheet.width / columns), round((row + 1) * sheet.height / rows)))
            tile = tile.crop((2, 2, tile.width - 2, tile.height - 2))
            # Centre-fit only generated cells. The source above retains its full photographic field.
            views[frame] = ImageOps.fit(tile, size, method=Image.Resampling.LANCZOS)
    return views


def encoded(image, fmt, limit):
    settings = {"method": 5} if fmt == "WEBP" else {"optimize": True}
    for quality in (88, 84, 80, 76, 72, 68, 64, 58, 52):
        data = io.BytesIO()
        image.save(data, fmt, quality=quality, **settings)
        if data.tell() <= limit:
            return data.getvalue()
    raise ValueError(f"{fmt} frame exceeds the {limit}-byte budget")


def prepare(reference, sheets, output, columns, rows):
    views = read_views(reference, sheets, columns, rows)
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        staging = Path(tmp)
        for i, image in enumerate(views):
            small = image.resize(photo_size(image, 384), Image.Resampling.LANCZOS)
            (staging / f"{i:02d}.webp").write_bytes(encoded(image, "WEBP", 82_000))
            (staging / f"{i:02d}.jpg").write_bytes(encoded(small, "JPEG", 43_000))
        for file in sorted(staging.iterdir()):
            file.replace(output / file.name)
    return len(views)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reference", required=True, type=Path)
    parser.add_argument("--sheets", nargs=3, metavar=("ZERO", "FIFTEEN", "THIRTY"), required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--columns", default=2, type=int)
    parser.add_argument("--rows", default=4, type=int)
    args = parser.parse_args()
    print(prepare(args.reference, args.sheets, args.out, args.columns, args.rows), "angles")
