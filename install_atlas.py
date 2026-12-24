"""Add the botanical atlas to an existing exported Siwar website ZIP."""
import argparse
from pathlib import Path, PurePosixPath
import re
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile

ENTRY = 'plant-parts/index.html'
SCRIPT = b'<script src="./atlas/host.js"></script>'


def install(source, destination, assets):
    if destination.resolve() == source.resolve() or destination.exists():
        raise ValueError('Choose a new output filename. The existing website is kept intact.')
    if not (assets/'host.js').is_file() or not (assets/'index.html').is_file():
        raise ValueError('Keep this installer beside the supplied plant-parts/atlas folder.')
    with ZipFile(source) as original:
        pages = [p for p in original.namelist() if p == ENTRY or p.endswith('/'+ENTRY)]
        if len(pages) != 1:
            raise ValueError('Select the website export containing a single plant-parts/index.html.')
        page = pages[0]
        prefix = page[:-len('index.html')]+'atlas/'
        html = original.read(page)
        if not re.search(rb'<main\b[^>]*class=["\'][^"\']*\bparts\b', html, re.I):
            raise ValueError('The existing plant lesson has changed. Check its layout before integrating.')
        if SCRIPT not in html:
            if not re.search(rb'</head\s*>', html, re.I):
                raise ValueError('The plant lesson has no complete HTML head.')
            html = re.sub(rb'</head\s*>', SCRIPT+b'\n</head>', html, count=1, flags=re.I)
        with NamedTemporaryFile(dir=destination.parent,suffix='.zip',delete=False) as tmp:
            tmp_path=Path(tmp.name)
        try:
            with ZipFile(tmp_path,'w',compression=ZIP_DEFLATED) as result:
                for meta in original.infolist():
                    webpath=PurePosixPath(meta.filename)
                    if webpath.is_absolute() or '..' in webpath.parts:
                        raise ValueError('Unexpected absolute or parent path in the website export.')
                    if meta.filename.startswith(prefix):
                        continue
                    result.writestr(meta, html if meta.filename==page else original.read(meta))
                for file in sorted(assets.rglob('*')):
                    if file.is_file():
                        result.write(file,prefix+file.relative_to(assets).as_posix())
            with ZipFile(tmp_path) as check:
                if check.testzip() or SCRIPT not in check.read(page) or prefix+'app.js' not in check.namelist():
                    raise ValueError('The combined package failed validation.')
            with tmp_path.open('rb') as src, destination.open('xb') as dst:
                import shutil
                shutil.copyfileobj(src,dst)
        finally:
            tmp_path.unlink(missing_ok=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('website',type=Path)
    parser.add_argument('output',type=Path)
    opts=parser.parse_args()
    install(opts.website,opts.output,Path(__file__).resolve().parent/'plant-parts'/'atlas')
