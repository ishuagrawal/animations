"""Package the editable production inputs without dailies or build caches."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED

TOOLS = '''
audit.cpp pinion.cpp pose_limits.cpp joints.cpp exposure.cpp
master.py movie_labels.py screening.py reel_review.py review.py check_delivery.py
cuebook.py cuebook.html source_bundle.py conduct.py tempo_fixture.py
dailies.sh proof.sh review_cut.sh
'''.split()


def sources():
    yield Path('README.md')
    yield Path('Makefile')
    yield Path('music/Orchestra.flac')
    yield Path('music/orchestra-marks.csv')
    yield Path('music/pulse.csv')
    yield Path('music/phrases.json')
    yield Path('skills/choreograph-to-music.zip')
    for root in ('src','sound','skills/choreograph-to-music'):
        for p in sorted(Path(root).rglob('*')):
            if p.is_file() and p.suffix in ('.h','.hpp','.metal','.inc','.mm','.md','.yaml','.py'):
                yield p
    for name in TOOLS:
        yield Path('tools')/name


if __name__=='__main__':
    archive = Path('Solstice-Source.zip')
    files = list(sources())
    with TemporaryDirectory(dir='build') as folder:
        staged = Path(folder)/archive.name
        with ZipFile(staged,'w',compression=ZIP_DEFLATED,compresslevel=8) as z:
            for p in files:
                z.write(p,Path('Solstice')/p,compress_type=ZIP_STORED if p.suffix in ('.flac','.zip') else ZIP_DEFLATED)
        with ZipFile(staged) as z:
            assert z.testzip() is None and len(z.namelist())==len(files)
        staged.replace(archive)
    print(archive,len(files),'files',round(archive.stat().st_size/1e6,2),'MB')
