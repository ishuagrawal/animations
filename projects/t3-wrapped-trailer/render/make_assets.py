"""The two inputs that were made by hand: the film grain tile (assets/grain.png, the 48x48 tile the
site's own CSS carries as a data URI) and the nebula band along the ring (assets/v6/world-sky.png,
worldsky6.build over v7's ring of places). Needs snapshot/ and frames2/.

    python3 render/make_assets.py
"""

import base64
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "render"))

css = (ROOT / "snapshot" / "site" / "src" / "components" / "wrapped" / "wrapped.css").read_text()
grain = re.search(r"\[data-wrapped-sky\]::after\s*\{[^}]*data:image/png;base64,([A-Za-z0-9+/=]+)", css).group(1)
(ROOT / "assets").mkdir(exist_ok=True)
(ROOT / "assets" / "grain.png").write_bytes(base64.b64decode(grain))
print(ROOT / "assets" / "grain.png")

import v7  # noqa: E402
import worldsky6 as WS  # noqa: E402

WS.build(v7.RING_C, v7.SKY_POS, v7.SKY_SRC, v7.RING_R, v7.SKY_DELTA)
print(WS.TEX)
