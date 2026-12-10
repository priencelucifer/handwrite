"""Builds dist/Handwrite-web.zip: the web app in a Handwrite/ folder. On the website index.html is the guide and app.html
the app; in the zip, where people double-click a file, they are Guide.html and Handwrite.html (links between pages follow)."""
import zipfile
from pathlib import Path

WEB = Path(__file__).resolve().parents[1]
RENAME = {"app.html": "Handwrite.html", "index.html": "Guide.html"}
LINKS = {"/app": "Handwrite.html", "/printers": "printers.html", "/": "Guide.html"}  # the website links to its clean addresses
FILES = ["app.html", "index.html", "guide-app.png", "app.js", "engine.js", "gcode.js", "weights.js", "styles.js", "printers.js", "printers.html", "README.txt", "moved.js", "chat.js", "sync.js", "favicon.svg", "apple-touch-icon.png"]

out = WEB.parent / "dist" / "Handwrite-web.zip"
out.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for f in FILES:
        if f.endswith(".html"):
            html = (WEB / f).read_text(encoding="utf-8")
            for old, new in LINKS.items():
                html = html.replace(f'href="{old}"', f'href="{new}"').replace(f'href="{old}#', f'href="{new}#')  # also /page#section
            assert 'href="/' not in html, f"{f}: a site link the zip can't follow"
            z.writestr("Handwrite/" + RENAME.get(f, f), html)
        else:
            z.write(WEB / f, "Handwrite/" + f)
print(f"wrote {out} ({out.stat().st_size // 1024} KB)")
