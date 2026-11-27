"""Record your handwriting from a phone/tablet as a style for write.py.

    python capture_server.py
then open the printed http://<this-pc>:8000/?k=... address on your phone (same Wi-Fi).

Only the page opened from that address can save: it carries a key made fresh each run, the request must be JSON
(a page on another site can't send that without asking first) and addressed to this computer by name or number
(no DNS rebinding), and a capture never replaces a style that already exists.
"""
import hmac
import json
import re
import secrets
import socket
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import numpy as np

import model

PORT = 8000
MAX_BODY = 2_000_000
KEY = secrets.token_urlsafe(18)  # per run; in the link the app shows and opens, required by POST /save


def save_capture(payload):
    """Validate a capture from the page and store it as styles/<name>-*.npy. Returns the style name."""
    name, text, strokes = payload.get("name"), payload.get("text"), payload.get("strokes")
    if not isinstance(name, str) or not re.fullmatch(r"[a-z0-9-]{1,32}", name):
        raise ValueError("name must be 1-32 chars of a-z, 0-9, -")
    if not isinstance(text, str) or not 3 <= len(text) <= 60:
        raise ValueError("text must be 3-60 characters")
    clean, dropped = model.clean_text(text)
    if dropped or "\n" in clean:
        raise ValueError(f"the model can't learn these characters: {' '.join(sorted(dropped)) or 'newline'}")
    if not isinstance(strokes, list) or not 1 <= len(strokes) <= 400:
        raise ValueError("no strokes")
    pts = [np.asarray(s, float) for s in strokes]
    if any(p.ndim != 2 or p.shape[1] != 2 or len(p) == 0 or not np.isfinite(p).all() for p in pts):
        raise ValueError("bad stroke data")
    if sum(len(p) for p in pts) < 10 * len(clean):
        raise ValueError("too little ink for that text: write the whole line")
    taken = set(model.list_styles())
    if name in taken:  # never replace a style: mine-1 taken -> mine-2, ...; a preset or other name is refused
        m = re.fullmatch(r"(.*?)(\d+)", name)
        if not m or name.isdigit():
            raise ValueError(f"a style called {name!r} already exists: pick another name")
        name = next(f"{m[1]}{k}" for k in range(int(m[2]) + 1, 10**6) if f"{m[1]}{k}" not in taken)
    model.save_style(name, model.prepare_primer(pts, clean), clean)
    return name


def allowed_host(host):
    """The Host header names this computer (localhost, 127.0.0.1 or its LAN address) on our port: no DNS rebinding."""
    return host in {f"{h}:{PORT}" for h in ("localhost", "127.0.0.1", lan_ip())}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # default logs to stderr, which is None in the windowed app and would crash every request

    def do_GET(self):
        if self.path.split("?")[0] not in ("/", "/index.html"):
            return self.send_error(404)
        body = (model.HERE / "capture.html").read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path != "/save":
            return self.send_error(404)
        try:
            if not allowed_host(self.headers.get("Host", "")):
                raise PermissionError("wrong address")
            if self.headers.get("Content-Type", "").split(";")[0].strip() != "application/json":
                raise PermissionError("not a capture")  # a cross-site page can't send JSON without a preflight we don't answer
            if not hmac.compare_digest(self.headers.get("X-Capture-Key", ""), KEY):
                raise PermissionError("open the page from the link the app shows")
            n = int(self.headers.get("Content-Length", 0))
            if not 0 < n <= MAX_BODY:
                raise ValueError("capture too large")
            payload = json.loads(self.rfile.read(n))
            if not isinstance(payload, dict):
                raise ValueError("bad capture")
            name = save_capture(payload)
            status, reply = 200, {"ok": True, "style": name}
            print(f"saved style {name!r}  ->  python write.py --style {name} --text \"...\"")
        except PermissionError as e:
            status, reply = 403, {"ok": False, "error": str(e)}
        except (ValueError, TypeError, json.JSONDecodeError) as e:
            status, reply = 400, {"ok": False, "error": str(e)}
        body = json.dumps(reply).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def lan_ip():
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        try:
            s.connect(("192.168.0.1", 1))  # no packet is sent; just picks the LAN interface
            return s.getsockname()[0]
        except OSError:
            return "localhost"


def start():
    """Serve the capture page from a background thread (for the app). Returns the phone URL."""
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return f"http://{lan_ip()}:{PORT}/?k={KEY}"


if __name__ == "__main__":
    print(f"Open http://{lan_ip()}:{PORT}/?k={KEY} on your phone (same Wi-Fi). Ctrl+C to stop.")
    print("If it doesn't load, allow Python through Windows Firewall for private networks.")
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
