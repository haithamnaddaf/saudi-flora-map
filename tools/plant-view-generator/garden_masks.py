"""Build the field's small cross-origin-safe hit masks from its final transparent photographs."""
import base64
import json
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[2]
masks = {}
for name in ('sidr', 'palm', 'khuzama'):
    path = root / 'public' / 'plant-view' / 'garden' / (name + '-large.webp')
    with Image.open(path) as image:
        alpha = image.getchannel('A')
        alpha.thumbnail((448, 448), Image.Resampling.LANCZOS)
        alpha = alpha.point(lambda value: 255 if value >= 48 else 0)
        bits = alpha.convert('1').tobytes()
        masks[name] = {'width': alpha.width, 'height': alpha.height, 'bits': base64.b64encode(bits).decode('ascii')}

target = root / ('reader/src' if (root / 'reader/src').is_dir() else 'src') / 'garden-masks.js'
target.write_text('// Generated from the final specimen alpha channels by garden_masks.py.\nexport const masks = ' +
                  json.dumps(masks, separators=(',', ':')) + '\n')
