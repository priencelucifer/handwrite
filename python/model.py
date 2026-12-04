"""Graves RNN handwriting synthesis, NumPy-only inference.

Weights: sjvasquez/handwriting-synthesis (trained on IAM-OnDB), as the f16 blob from
tibordp/kurvengefahr. Forward pass and word-sampling tricks are ported from kurvengefahr
(GPL-2.0): tools/reference.py and crate/src/model.rs. Stroke preprocessing mirrors
sjvasquez drawing.py, so a primer captured from you looks like the training data.
"""
import struct
import unicodedata
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
STYLES = HERE / "styles"
ALPHABET = "\x00 !\"#'(),-.0123456789:;?ABCDEFGHIJKLMNOPRSTUVWYabcdefghijklmnopqrstuvwxyz"
IDX = {c: i for i, c in enumerate(ALPHABET)}
SPACE = IDX[" "]
MAX_STROKE_LEN = 1200
POINTS_PER_CHAR = 28  # median density of the 13 bundled IAM styles; captures are resampled to it

# Word-sampling knobs from kurvengefahr model.rs, in model units of style 9 (its calibration style,
# x-height 9.85 by Hand's estimate). Scaled to each style's own x-height (see Hand.k).
CALIBRATION_XH = 9.85
TRAIL_MAX_STEPS = 48  # keep sampling this long after the word ends, for t-bars and i-dots
TRAIL_MARGIN_LEFT, TRAIL_MARGIN_RIGHT, TRAIL_MARGIN_Y = 6.0, 12.0, 7.0
TRAIL_BAR_SPAN, TRAIL_BAR_OVERLAP, TRAIL_DOT_OVERLAP = 4.5, 2.0, 4.0
TRAIL_MIN_Y = 0.3  # in x-heights above baseline: t-bars and i-dots ride high, a next word's start doesn't
TRAIL_PUNCT_SIZE = 0.7  # in x-heights: a final '.' or ',' is a small mark just right of the word
WORD_ATTEMPTS = 4
MIN_REL_DWELL = 0.45  # resample a word if attention skipped one of its letters

# Characters the model never saw, mapped to ones it did (from kurvengefahr compose.rs).
SUBST = {"Q": "q", "X": "x", "Z": "z", "‘": "'", "’": "'", "`": "'", "“": '"',
         "”": '"', "–": "-", "—": "-", "…": "...",
         "œ": "oe", "Œ": "Oe", "æ": "ae", "Æ": "Ae",  # ligatures: written as their two letters
" ": " "}
for _plain, _accented in {"a": "áàâäãå", "e": "éèêë", "i": "íìîï", "o": "óòôöõ", "u": "úùûü",
                          "n": "ñ", "c": "ç"}.items():
    SUBST.update(dict.fromkeys(_accented, _plain))

# Accented letters the model writes plain, the accent then added by hand (Hand.word): letter -> (base, mark).
_MARK_OF = {"́": "acute", "̀": "grave", "̂": "circ", "̈": "dots", "̃": "tilde",
            "̊": "ring", "̧": "cedilla"}
ACCENT = {}
for _cp in range(0xC0, 0x180):
    _d = unicodedata.normalize("NFD", chr(_cp))
    if len(_d) == 2 and _d[1] in _MARK_OF and SUBST.get(_d[0], _d[0]) in IDX:
        ACCENT[chr(_cp)] = (SUBST.get(_d[0], _d[0]), _MARK_OF[_d[1]])


def clean_text(text, accents=False):
    """Map text into the model alphabet (with accents=True accented letters stay, for Hand.word to
    write). Returns (clean, set of dropped chars)."""
    out, dropped = [], set()
    for c in unicodedata.normalize("NFC", text) if accents else text:
        if accents and c in ACCENT:
            out.append(c)
            continue
        c = " " if c.isspace() and c != "\n" else SUBST.get(c, c)  # tabs etc. still separate words
        if all(ch in IDX and ch != "\x00" for ch in c) or c == "\n":
            out.append(c)
        else:
            dropped.add(c)
    return "".join(out), dropped


def one_hot(text):
    """Text (already clean) + NUL terminator, one-hot [U, A]."""
    idx = [IDX[c] for c in text] + [0]
    oh = np.zeros((len(idx), len(ALPHABET)), np.float32)
    oh[np.arange(len(idx)), idx] = 1.0
    return oh


# ---- stroke preprocessing (sjvasquez drawing.py) ----

def align(coords):
    """Remove global slant/offset with a least-squares line fit."""
    coords = np.copy(coords)
    X = np.column_stack([np.ones(len(coords)), coords[:, 0]])
    offset, slope = np.linalg.lstsq(X, coords[:, 1], rcond=None)[0]
    t = np.arctan(slope)
    rot = np.array([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]])
    coords[:, :2] = coords[:, :2] @ rot - offset
    return coords


_SAVGOL_7_3 = np.array([-2, 3, 6, 7, 6, 3, -2], np.float64) / 21  # == scipy savgol_filter(x, 7, 3, mode='nearest')


def smooth(xy):
    return np.column_stack([np.convolve(np.pad(xy[:, i], 3, mode="edge"), _SAVGOL_7_3, "valid") for i in (0, 1)])


def denoise(coords):
    """Savitzky-Golay smoothing per stroke; coords [N,3] with eos=1 on each stroke's last point."""
    parts = np.split(coords, np.where(coords[:, 2] == 1)[0] + 1)
    return np.vstack([np.column_stack([smooth(p[:, :2]), p[:, 2]]) for p in parts if len(p)])


def coords_to_offsets(coords):
    offsets = np.concatenate([coords[1:, :2] - coords[:-1, :2], coords[1:, 2:3]], axis=1)
    return np.concatenate([[[0.0, 0.0, 1.0]], offsets])


def prepare_primer(strokes, text):
    """Your captured strokes -> model primer offsets [T,3].

    strokes: list of strokes, each a list of (x, y) screen points (y down) in time order.
    """
    lengths = np.array([len(s) for s in strokes], float)
    target = min(POINTS_PER_CHAR * len(text), MAX_STROKE_LEN - 50)
    factor = target / lengths.sum()
    coords = []
    for s in strokes:
        s = np.asarray(s, float)
        n = max(1, round(len(s) * factor))
        t = np.linspace(0, len(s) - 1, n)
        pts = np.column_stack([np.interp(t, np.arange(len(s)), s[:, i]) for i in (0, 1)])
        eos = np.zeros((n, 1))
        eos[-1] = 1
        coords.append(np.hstack([pts, eos]))
    coords = np.vstack(coords)
    coords[:, 1] *= -1  # screen y down -> model y up
    offsets = coords_to_offsets(denoise(align(coords)))
    offsets[:, :2] /= np.median(np.linalg.norm(offsets[:, :2], axis=1))
    return offsets[:MAX_STROKE_LEN].astype(np.float32)


# ---- network ----

def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-x))


def softplus(x):
    return np.log1p(np.exp(-np.abs(x))) + np.maximum(x, 0.0)


class Model:
    def __init__(self, path=HERE / "model.f16.bin"):
        raw = Path(path).read_bytes()
        assert raw[:4] == b"KGM1", "bad weight file"
        _, A, H, K, M = struct.unpack_from("<5I", raw, 4)
        assert A == len(ALPHABET)
        self.H, self.K, self.M = H, K, M
        data = np.frombuffer(raw, np.float16, offset=24).astype(np.float32)
        pos = 0

        def take(*shape):
            nonlocal pos
            n = int(np.prod(shape))
            block = data[pos:pos + n].reshape(shape)
            pos += n
            return block

        U = 6 * M + 1
        self.k1, self.b1 = take(A + 3 + H, 4 * H), take(4 * H)
        self.aw, self.ab = take(A + 3 + H, 3 * K), take(3 * K)
        self.k2, self.b2 = take(3 + H + A + H, 4 * H), take(4 * H)
        self.k3, self.b3 = take(3 + H + A + H, 4 * H), take(4 * H)
        self.gw, self.gb = take(H, U), take(U)
        assert pos == data.size

    def lstm(self, kernel, bias, x, h, c):
        H = self.H
        z = np.concatenate([x, h]) @ kernel + bias
        c = sigmoid(z[2 * H:3 * H] + 1.0) * c + sigmoid(z[:H]) * np.tanh(z[H:2 * H])  # forget_bias 1.0
        return sigmoid(z[3 * H:]) * np.tanh(c), c

    def zero_state(self):
        z = np.zeros(self.H, np.float32)
        return dict(h1=z, c1=z, h2=z, c2=z, h3=z, c3=z, kappa=np.zeros(self.K, np.float32),
                    w=np.zeros(len(ALPHABET), np.float32))

    def step(self, x, st, oh):
        """One timestep. x = [dx, dy, eos]. Returns (mdn params, new state, attention phi)."""
        K = self.K
        h1, c1 = self.lstm(self.k1, self.b1, np.concatenate([st["w"], x]), st["h1"], st["c1"])
        p = softplus(np.concatenate([st["w"], x, h1]) @ self.aw + self.ab)
        alpha, beta, kappa = p[:K], np.maximum(p[K:2 * K], 0.01), st["kappa"] + p[2 * K:] / 25.0
        u = np.arange(len(oh), dtype=np.float32)
        phi = (alpha[:, None] * np.exp(-((kappa[:, None] - u) ** 2) / beta[:, None])).sum(0)
        w = phi @ oh
        h2, c2 = self.lstm(self.k2, self.b2, np.concatenate([x, h1, w]), st["h2"], st["c2"])
        h3, c3 = self.lstm(self.k3, self.b3, np.concatenate([x, h2, w]), st["h3"], st["c3"])
        st = dict(h1=h1, c1=c1, h2=h2, c2=c2, h3=h3, c3=c3, kappa=kappa, w=w)
        return h3 @ self.gw + self.gb, st, phi

    def sample(self, g, bias, rng):
        """Sample one (dx, dy, pen_up) like sjvasquez rnn_cell, incl. its <1% cut-offs."""
        M = self.M
        logits = g[:M] * (1 + bias)
        pis = np.exp(logits - logits.max())
        pis /= pis.sum()
        pis[pis < 0.01] = 0
        k = rng.choice(M, p=pis / pis.sum())
        s1, s2 = max(np.exp(g[M + k] - bias), 1e-4), max(np.exp(g[2 * M + k] - bias), 1e-4)
        rho = np.clip(np.tanh(g[3 * M + k]), -1 + 1e-8, 1 - 1e-8)
        z1, z2 = rng.standard_normal(2)
        dx = g[4 * M + k] + s1 * z1
        dy = g[5 * M + k] + s2 * (rho * z1 + np.sqrt(1 - rho ** 2) * z2)
        e = sigmoid(g[6 * M])
        return np.array([dx, dy, float(e >= 0.01 and rng.random() < e)], np.float32)


def list_styles():
    return sorted({p.name[:-len("-strokes.npy")] for p in STYLES.glob("*-strokes.npy")},
                  key=lambda s: (not s.isdigit(), int(s) if s.isdigit() else s))


def save_style(name, offsets, text):
    STYLES.mkdir(exist_ok=True)
    np.save(STYLES / f"{name}-strokes.npy", offsets.astype(np.float32))
    np.save(STYLES / f"{name}-chars.npy", np.frombuffer(text.encode(), np.uint8))


def _box(traj):
    a = np.asarray(traj)
    return a[:, 0].min(), a[:, 0].max(), a[:, 1].min(), a[:, 1].max()


# Accent shapes in x-height units (as web/engine.js): u right, v up from where the mark sits, each one or two
# pen strokes in the order a hand writes them. A cedilla hangs from the baseline.
MARK_SHAPES = {
    "acute": [[(0.17, 0.42), (-0.14, 0)]],
    "grave": [[(-0.16, 0.42), (0.14, 0)]],
    "circ": [[(-0.26, 0), (0, 0.34), (0.26, 0)]],
    "dots": [[(-0.17, 0.05), (-0.13, 0.03)], [(0.15, 0.05), (0.19, 0.03)]],
    "tilde": [[(-0.29 + 0.0725 * i, 0.08 + 0.085 * np.sin(np.pi * i / 4)) for i in range(9)]],
    "ring": [[(0.13 * np.sin(2 * np.pi * i / 10 + 0.4), 0.15 + 0.13 * np.cos(2 * np.pi * i / 10 + 0.4)) for i in range(11)]],
    "cedilla": [[(0, 0.02), (0.03, -0.16), (0.16, -0.22), (0.14, -0.35), (-0.08, -0.4)]],
}
MARK_SHAPES["dot"] = [[(-0.02, 0.02), (0.02, 0)]]  # an i's or j's, where the model left it out
MARK_CLEAR = 0.16  # x-heights an accent keeps from the letters' ink: it goes up until it does
TAG_LAG = 3  # model steps the pen trails the attention by: a point belongs to the letter looked at 3 steps before
DOT_NEAR = 1.0  # x-heights: a speck this close to an i or j is taken as its dot (or as the mark of a letter near it)


class LetterPlaces:
    """Where a word's letters stand, from the letter the model was looking at as each point was written
    (tagged, per stroke); measured upright, with the hand's slant taken out."""

    def __init__(self, ink, tagged, n):
        pts = np.vstack(ink)
        d = np.diff(np.vstack([np.vstack([s, [np.nan, np.nan]]) for s in ink]), axis=0)
        d = d[~np.isnan(d).any(1)]
        up = np.abs(d[:, 1]) > 2 * np.abs(d[:, 0])
        l = np.hypot(d[up, 0], d[up, 1])
        self.slant = float(np.clip((d[up, 0] / d[up, 1] * l).sum() / l.sum(), -0.3, 0.45)) if l.sum() else 0.15
        self.pts, self.tags, self.n = pts, np.concatenate(tagged), n
        self.x0, self.x1 = pts[:, 0].min(), pts[:, 0].max()

    def upright(self, p):
        return p[..., 0] - self.slant * p[..., 1]

    def mid(self, i, cedilla=False):
        """The letter's middle: the median of its points, its first ones left out (mostly the join from the
        letter before). A cedilla hangs from the middle of the c (its curve's bottom is often the next join)."""
        if cedilla:
            up = self.upright(self.pts[self.tags == i])
            if len(up) >= 3:
                return (up.min() + up.max()) / 2
        late = self.pts[TAG_LAG:][self.tags[:-TAG_LAG] == i] if len(self.pts) > TAG_LAG else self.pts[:0]
        xs = np.sort(self.upright(late[int(len(late) * 0.3):]))
        return xs[len(xs) // 2] if len(xs) >= 3 else self.x0 + (self.x1 - self.x0) * (i + 0.5) / self.n

    def top(self, i):
        ys = self.pts[self.tags == i][:, 1]
        return ys.max() if len(ys) else None


def is_speck(s):
    """A dot-sized mark above the x-height: an i's or j's dot (or an apostrophe, or a short t-bar)."""
    return len(s) <= 30 and s[:, 1].min() >= 0.95 and np.ptp(s, axis=0).max() <= 0.4


def place_dots(ink, tagged, word, skip):
    """Some hands dot an i or j far off to the right of the word, or not at all. A speck well away from every
    letter that has one (i, j, t, f, an apostrophe) is moved over an undotted i or j. Returns the ink and the
    letters still without a dot, for add_marks to dot. skip: letters that get an accent instead."""
    need = [i for i, c in enumerate(word) if c in "ij" and i not in skip]
    if not need or not ink:
        return ink, []
    L = LetterPlaces(ink, tagged, len(word))
    mids = {i: L.mid(i) for i, c in enumerate(word) if c in "ijtf'\""}
    specks = [(s, L.upright(st).mean()) for s, st in enumerate(ink) if is_speck(st)]
    stray = sorted((k for k in specks if all(abs(k[1] - m) > DOT_NEAR for m in mids.values())), key=lambda k: k[1])
    out, undotted = list(ink), []
    for i in need:
        if any(abs(x - mids[i]) <= DOT_NEAR for _, x in specks):
            continue  # dotted, near enough
        if not stray:
            undotted.append(i)
            continue
        s, x = stray.pop(0)
        out[s] = ink[s] + [mids[i] - x, 0]
    return out, undotted


def seat_point(ink, word):
    """The model often drops the point of a ! or ? below the line, leaves it far under a bar that stops high, or
    leaves it out: set it on the line under the end of the bar (or the ?'s hook), in line with it. A bar or hook
    written apart from the letters first comes to end a little above the line: a ! by its bar reaching further down
    (its top stays), a ? by the hook moving whole (as web/engine.js seatPoint)."""
    if not word.endswith(("!", "?")) or not ink:
        return ink
    boxes = [(st[:, 0].min(), st[:, 0].max(), st[:, 1].min(), st[:, 1].max()) for st in ink]
    tall = [s for s, bx in enumerate(boxes) if bx[3] - bx[2] >= 0.5]
    if not tall:
        return ink
    b = tall[-1]  # the bar or hook: the last stroke at least half a letter tall
    out, bar = list(ink), ink[b]
    end = int(bar[:, 1].argmin())
    # its point: the dot-sized mark low down nearest the bar's end (the model writes it anywhere from under the
    # letters before to well below the line)
    low = [s for s, (x0, x1, y0, y1) in enumerate(boxes)
           if s != b and max(x1 - x0, y1 - y0) <= 0.3 and y1 <= 0.6 and x1 >= boxes[b][0] - 1]
    d = min(low, key=lambda s: abs((boxes[s][0] + boxes[s][1]) / 2 - bar[end, 0])) if low else None
    letters = [st for s, st in enumerate(ink) if s not in (b, d) and boxes[s][0] < boxes[b][0]]
    lo, E = bar[end, 1], 0.4
    apart = not letters or boxes[b][0] >= max(st[:, 0].max() for st in letters) - 0.3
    if apart and abs(lo - E) > 0.15:
        top = boxes[b][3]
        if word.endswith("!") and top - E > 0.6:
            bar = np.column_stack([bar[:, 0], top - (top - bar[:, 1]) * (top - E) / (top - lo)])
        else:
            bar = bar + [0, E - lo]
        out[b] = bar
    elif lo < 0.2:
        return ink  # joined to the word and down to the line: its point is part of it
    had = out.pop(d) if d is not None else None
    e = bar[end]
    near = bar[(bar[:, 1] - e[1] < 0.5) & (bar[:, 1] - e[1] > 0.15)]
    lean = float(np.clip(((near[:, 0] - e[0]) / (near[:, 1] - e[1])).mean(), -0.3, 0.6)) if len(near) else 0.1
    dot = had if had is not None else np.array([[-0.02, 0.02], [0.02, 0.05], [0.03, 0.01]])  # a tap of the pen
    target = np.array([e[0] + lean * (0.04 - e[1]), 0.01])  # centre on the bar's line, bottom on the baseline
    out.append(dot - [dot[:, 0].mean(), dot[:, 1].min()] + target)
    x0 = min(st[:, 0].min() for st in out)
    return [st - [x0, 0] for st in out]


# A ! or ? standing alone (French puts a space before it): the model writes it floating high, a ? often as a 2, so
# it is drawn instead, like the web app's (gcode.js GLYPHS), x-height units with y up, ascender at 2.
LONE_MARKS = {
    "!": [[(0.1, 1.95), (0.07, 0.42)], [(0.01, 0.07), (0.08, 0.15), (0.14, 0.07), (0.05, 0.02)]],
    "?": [[(0.0, 1.52), (0.08, 1.8), (0.3, 1.97), (0.52, 1.9), (0.6, 1.68), (0.5, 1.45), (0.34, 1.26), (0.28, 1.0),
           (0.28, 0.45)], [(0.22, 0.07), (0.29, 0.15), (0.35, 0.07), (0.26, 0.02)]],
}


def lone_mark(word, rng):
    """A drawn ! or ? (or several together, side by side): smoothed, leaning like handwriting and a little different
    each time."""
    slant, sx, sy = 0.12 + 0.03 * rng.standard_normal(), 1 + 0.04 * rng.standard_normal(), 1 + 0.03 * rng.standard_normal()
    out, dx = [], 0.0
    shapes = []
    for ch in word:
        shapes += [[(x + dx, y) for x, y in st] for st in LONE_MARKS[ch]]
        dx += max(x for st in LONE_MARKS[ch] for x, _ in st) + 0.2
    for shape in shapes:
        p = np.array(shape, float)
        for _ in range(3):  # Chaikin: round the corners, keep the ends
            q = np.empty((2 * len(p) - 2, 2))
            q[0::2], q[1::2] = 0.75 * p[:-1] + 0.25 * p[1:], 0.25 * p[:-1] + 0.75 * p[1:]
            p = np.vstack([p[:1], q, p[-1:]])
        p = p + rng.normal(0, 0.008, p.shape)
        out.append(np.column_stack([(p[:, 0] + slant * p[:, 1]) * sx, p[:, 1] * sy]))
    x0 = min(st[:, 0].min() for st in out)
    return [st - [x0, 0] for st in out]


def add_marks(ink, tagged, marks, n, rng):
    """A word's ink with its accents added over (a cedilla under) the letters they belong to, found from where
    the model was looking as it wrote; leaning with the hand, each a little different. An accented i loses its
    dot. tagged: each stroke's points' letter indices; marks: [(letter index, base, kind, capital)]."""
    if not ink:
        return ink
    N = lambda: float(np.clip(rng.standard_normal(), -2, 2))
    L = LetterPlaces(ink, tagged, n)
    slant = L.slant
    out, added = list(ink), []
    for i, base, kind, cap in marks:
        mid, top = L.mid(i, kind == "cedilla"), L.top(i)
        top = min(max(2 if top is None else top, 1.4), 2.8) if cap else min(max(1 if top is None else top, 0.85), 1.3)
        if kind != "dot" and base == "i":  # the dot an accent replaces: a speck above the x-height near this letter
            best, best_d = None, 0.55
            for s in out:
                if any(s is a for a in added) or not is_speck(s):
                    continue
                dist = abs(L.upright(s).mean() - mid)
                if dist < best_d:
                    best, best_d = s, dist
            if best is not None:
                out = [s for s in out if s is not best]
        ku, kv, turn, bow = 1 + 0.15 * N(), 1 + 0.15 * N(), 0.14 * N(), 0.035 * N()
        c, sn = np.cos(turn), np.sin(turn)
        y0 = 0.0 if kind == "cedilla" else top + (0.16 if cap else 0.32) + 0.07 * N()
        xm = mid + 0.05 * N()

        def draw(lift):
            strokes = []
            for shape in MARK_SHAPES[kind]:
                p = []
                for j, (ua, va) in enumerate(shape):
                    ub, vb = shape[min(j + 1, len(shape) - 1)]
                    steps = max(1, int(np.ceil(np.hypot(ub - ua, vb - va) / 0.04))) if j + 1 < len(shape) else 1
                    ln = np.hypot(ub - ua, vb - va) or 1
                    for t in range(steps):  # a point every ~0.04, like the model's; a single line bows a little
                        b = bow * np.sin(np.pi * (j + t / steps)) if len(shape) == 2 else 0
                        u = (ua + (ub - ua) * t / steps) * ku - b * (vb - va) / ln
                        v = (va + (vb - va) * t / steps) * kv + b * (ub - ua) / ln
                        y = y0 + lift + u * sn + v * c
                        p.append((xm + u * c - v * sn + slant * y, y))
                strokes.append(np.array(p))
            return strokes

        # up in small steps until it touches nothing (or, beside a tall letter, wherever it touches least)
        others = np.vstack([s for s in out if not any(s is a for a in added)] + [np.full((1, 2), 1e9)])
        touches = lambda sts: sum(int((np.hypot(*(others[None] - p[:, None]).transpose(2, 0, 1)).min(1) < MARK_CLEAR).sum()) for p in sts)
        mark = draw(0)
        worst = 0 if kind == "cedilla" else touches(mark)
        lift = 0.08
        while worst and lift <= 0.97:
            t = draw(lift)
            k = touches(t)
            if k < worst:
                mark, worst = t, k
            lift += 0.08
        added += mark
        out += mark
    lo = min(s[:, 0].min() for s in out)
    return [s - [lo, 0] for s in out]


class Hand:
    """One handwriting style: the model primed on a sample line, writing word by word."""

    def __init__(self, model, style):
        self.m = model
        strokes = np.load(STYLES / f"{style}-strokes.npy").astype(np.float32)
        chars = np.load(STYLES / f"{style}-chars.npy").tobytes().decode("utf-8", "ignore")
        self.prime_text = clean_text(chars)[0].replace("\n", " ")
        oh = one_hot(self.prime_text + " ")
        st = model.zero_state()
        for x in strokes:
            _, st, _ = model.step(x, st, oh)
        self.state = st  # attention now sits at the primer/space boundary; reused for every word

        y = np.cumsum(strokes[:, 1])
        base = np.percentile(y, 20)
        self.xh = np.percentile(y, 75) - base  # x-height in model units (~7 for IAM writers)
        self.start_y = y[-1] - base  # word frames start where the primer ended, measured from baseline
        self.k = self.xh / CALIBRATION_XH

    def word(self, word, rng, bias=0.75):
        """Write one word (no spaces; accented letters as clean_text(..., accents=True) leaves them).
        Returns strokes as [N,2] arrays in x-height units: baseline y=0, x-height y=1, y up, x starting at 0."""
        if word and set(word) <= set(LONE_MARKS):
            return lone_mark(word, rng)
        marks = [(i, *ACCENT[c], ACCENT[c][0] != ACCENT[c][0].lower()) for i, c in enumerate(word) if c in ACCENT]
        word = "".join(ACCENT[c][0] if c in ACCENT else c for c in word)
        n = len(word)
        full = one_hot(self.prime_text + " " + word + " ")
        start = len(self.prime_text) + 1
        best = None
        for _ in range(WORD_ATTEMPTS):
            traj, dwell, finished, tags = self._sample(full, start, n, rng, bias, word[-1] in ".,;:")
            d = np.sort(dwell)
            score = d[0] / max(d[len(d) // 2], 1e-6)
            if traj and _box(traj)[1] - _box(traj)[0] < 0.3 * n * self.xh:
                score = 0.0  # far too narrow: letters were dropped
            if not finished:
                score = -1.0  # ran out of steps before the end of the word: prefer any attempt that finished
            if best is None or score > best[0]:
                best = (score, traj, tags)
            if score >= MIN_REL_DWELL:
                break
        ink, tagged = self._finish(best[1], best[2], keep_lead=word[0] in ".:;'\"")
        ink, undotted = place_dots(ink, tagged, word, {m[0] for m in marks})
        marks += [(i, word[i], "dot", False) for i in undotted]
        return seat_point(add_marks(ink, tagged, marks, n, rng) if marks else ink, word)

    def _sample(self, oh, start, n, rng, bias, ends_with_punct=False):
        m, k = self.m, self.k
        st = self.state
        x = m.sample(st["h3"] @ m.gw + m.gb, bias, rng)
        max_steps = min(40 * n + 40, MAX_STROKE_LEN)  # +40: one- and two-letter words need room to finish
        U = len(oh)
        cx, cy = 0.0, self.start_y
        traj, dwell, tags = [], np.zeros(n, np.float32), []
        phi, cut, box, trail = None, None, None, 0
        while len(traj) < max_steps + TRAIL_MAX_STEPS:
            cx, cy = cx + x[0], cy + x[1]
            traj.append((cx, cy, x[2]))
            tags.append(-1 if phi is None else int(phi.argmax()) - start)  # the letter the model was writing
            done = phi is not None and phi.argmax() >= U - 2  # attention reached the trailing space
            if cut is None:
                if done and x[2]:
                    cut, box = len(traj), _box(traj)
                elif len(traj) >= max_steps:
                    break
            else:
                trail += 1
                if not (box[0] - TRAIL_MARGIN_LEFT * k <= cx <= box[1] + TRAIL_MARGIN_RIGHT * k
                        and box[2] - TRAIL_MARGIN_Y * k <= cy <= box[3] + TRAIL_MARGIN_Y * k):
                    break  # wandered off: the model started an imagined next word
                if x[2]:
                    s = _box(traj[cut:])
                    bar = s[1] - s[0] >= TRAIL_BAR_SPAN * k and s[0] <= box[1] - TRAIL_BAR_OVERLAP * k
                    dot = s[0] <= box[1] - TRAIL_DOT_OVERLAP * k
                    punct = (ends_with_punct and max(s[1] - s[0], s[3] - s[2]) <= TRAIL_PUNCT_SIZE * self.xh
                             and s[0] <= box[1] + self.xh and s[3] <= 0.5 * self.xh)
                    if punct:
                        ends_with_punct = False  # only one
                    elif s[2] < TRAIL_MIN_Y * self.xh or not (bar or dot):
                        break
                    cut = len(traj)  # adopt the t-bar / i-dot
                if trail >= TRAIL_MAX_STEPS:
                    break
            g, st, phi = m.step(x, st, oh)
            x = m.sample(g, bias, rng)
            dwell += phi[start:start + n]
        return (traj[:cut] if cut else traj), dwell, cut is not None, (tags[:cut] if cut else tags)

    def _finish(self, traj, tags, keep_lead=False):
        """Model trajectory + the letter each point was written for -> (strokes, each stroke's points' letters)."""
        while len(traj) > 1 and traj[0][2]:
            traj, tags = traj[1:], tags[1:]  # landing points after the jump from the primer: would plot as stray dots
        if not traj:
            return [], []
        a = np.asarray(traj, np.float64)
        a[:, 2] = 0
        ends = [i for i, (_, _, e) in enumerate(traj) if e]
        a[ends, 2] = 1
        a[-1, 2] = 1
        a = denoise(a)
        a[:, :2] /= self.xh
        cuts = np.where(a[:, 2] == 1)[0] + 1
        pairs = [(p[:, :2], t) for p, t in zip(np.split(a, cuts), np.split(np.asarray(tags), cuts)) if len(p)]
        while not keep_lead and len(pairs) > 1 and np.ptp(pairs[0][0], axis=0).max() < 0.15:
            pairs.pop(0)  # a speck before the first letter is landing jitter; a word never starts with a dot
        x0 = min(s[:, 0].min() for s, _ in pairs)
        return [s - [x0, 0] for s, _ in pairs], [t for _, t in pairs]
