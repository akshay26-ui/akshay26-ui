import json
import pathlib
import sys
import cv2
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import binary_closing, binary_erosion, binary_fill_holes, label
from scipy.optimize import linear_sum_assignment

ROOT = pathlib.Path(__file__).resolve().parent.parent
W, H = 300, 370
T_INTRO = 4.5
T_HOLD = 2.5
T_LOGO = 2.2
T_TR = 1.0
T_LOOP = T_HOLD + 3 * T_LOGO + 4 * T_TR
KT = [
    0.0,
    T_HOLD / T_LOOP,
    (T_HOLD + T_TR) / T_LOOP,
    (T_HOLD + T_TR + T_LOGO) / T_LOOP,
    (T_HOLD + 2 * T_TR + T_LOGO) / T_LOOP,
    (T_HOLD + 2 * T_TR + 2 * T_LOGO) / T_LOOP,
    (T_HOLD + 3 * T_TR + 2 * T_LOGO) / T_LOOP,
    (T_HOLD + 3 * T_TR + 3 * T_LOGO) / T_LOOP,
    1.0,
]

DARK_C1 = "#245012"
DARK_C2 = "#7FFF00"
LIGHT_C1 = "#55A622"
LIGHT_C2 = "#163F00"
EASE_MORPH = ".65 0 .35 1"
EASE_DUST = ".16 1 .3 1"
EASE_HOLD = "0 0 1 1"


def crop_head_shoulders(path):
    im = Image.open(path).convert("RGB")
    iw, ih = im.size
    ratio = W / H
    top = 18
    bot = int(round(ih * 0.945))
    ch = bot - top
    cw = int(round(ch * ratio))
    if cw > iw:
        cw = iw
        ch = int(round(cw / ratio))
    left = (iw - cw) // 2
    return im.crop((left, top, left + cw, top + ch)).resize((W, H), Image.Resampling.LANCZOS)


def segment_subject(rgb):
    arr = np.asarray(rgb)
    pad_b = 14
    arr_p = np.pad(arr, ((0, pad_b), (0, 0), (0, 0)), mode="reflect")
    hp = H + pad_b
    bgr = cv2.cvtColor(arr_p, cv2.COLOR_RGB2BGR)
    hsv = cv2.cvtColor(arr_p, cv2.COLOR_RGB2HSV)
    h, s = hsv[:, :, 0], hsv[:, :, 1]
    r = arr_p[:, :, 0].astype(np.int16)
    g = arr_p[:, :, 1].astype(np.int16)
    b = arr_p[:, :, 2].astype(np.int16)
    gexc = g - np.maximum(r, b)

    mask = np.full((hp, W), cv2.GC_PR_FGD, dtype=np.uint8)
    green_bg = (gexc > 22) | ((h >= 30) & (h <= 88) & (s > 55) & (gexc > 8))
    mask[green_bg] = cv2.GC_BGD
    pr_bg = (gexc > 6) & (h >= 26) & (h <= 92) & (s > 35)
    mask[pr_bg & ~green_bg] = cv2.GC_PR_BGD

    yy, xx = np.mgrid[0:hp, 0:W]
    core = ((xx - W * 0.5) / (W * 0.22)) ** 2 + ((yy - H * 0.40) / (H * 0.26)) ** 2 < 1.0
    torso = (yy > H * 0.54) & (np.abs(xx - W * 0.5) < W * 0.42) & (gexc < 5)
    mask[(core | torso) & (gexc < 6)] = cv2.GC_FGD

    bgd = np.zeros((1, 65), np.float64)
    fgd = np.zeros((1, 65), np.float64)
    cv2.grabCut(bgr, mask, None, bgd, fgd, 5, cv2.GC_INIT_WITH_MASK)

    fg = (mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)
    fg = binary_closing(fg, structure=np.ones((5, 5)))
    fg = binary_fill_holes(fg)
    lab, cnt = label(fg)
    if cnt > 0:
        sizes = np.bincount(lab.ravel())
        sizes[0] = 0
        fg = lab == sizes.argmax()
    er = binary_erosion(fg, structure=np.ones((3, 3)))
    rim = fg & ~er & (gexc > 12)
    return (fg & ~rim)[:H, :]


def preprocess_tones(rgb, fg):
    gray = np.asarray(rgb.convert("L"), dtype=np.uint8)
    clahe = cv2.createCLAHE(clipLimit=2.2, tileGridSize=(6, 6))
    c_gray = clahe.apply(gray).astype(np.float32)
    r_gray = gray.astype(np.float32)

    vals = r_gray[fg]
    lo = float(np.percentile(vals, 0.5))
    hi = float(np.percentile(vals, 99.5))
    r_norm = np.clip((r_gray - lo) / max(1.0, hi - lo), 0, 1)
    c_norm = np.clip(c_gray / 255.0, 0, 1)

    blend = 0.58 * r_norm + 0.42 * c_norm
    lifted = np.power(np.clip(blend, 0, 1), 0.78)
    kneeed = np.where(lifted > 0.80, 0.80 + (lifted - 0.80) * 0.70, lifted)
    u8 = np.clip(kneeed * 255.0, 0, 255).astype(np.uint8)
    sharp = Image.fromarray(u8, "L").filter(ImageFilter.UnsharpMask(radius=2.2, percent=130, threshold=1))
    lum = np.asarray(sharp, dtype=np.float32) / 255.0

    coat_zone = np.clip((np.arange(H, dtype=np.float32)[:, None] - H * 0.48) / (H * 0.12), 0, 1)
    lum_dark = np.clip(lum * 0.90 + 0.18 * coat_zone * (1.0 - lum), 0, 1)
    lum_light = np.clip(lum * 0.88 + 0.02 * coat_zone, 0, 1)
    return lum_dark, lum_light


def dither_3(arr_f, fg, levels, invert=False):
    work = (1.0 - arr_f) if invert else arr_f.copy()
    work = np.clip(work, 0, 1)
    out = np.zeros((H, W), dtype=np.uint8)
    lv = np.array(levels, dtype=np.float32)
    for y in range(H):
        if y % 2 == 0:
            xs = range(W)
            d = 1
        else:
            xs = range(W - 1, -1, -1)
            d = -1
        for x in xs:
            if not fg[y, x]:
                continue
            old = work[y, x]
            qi = int(np.argmin(np.abs(lv - old)))
            new = float(lv[qi])
            out[y, x] = qi
            err = old - new
            nx = x + d
            if 0 <= nx < W and fg[y, nx]:
                work[y, nx] += err * 7 / 16
            if y + 1 < H:
                px = x - d
                if 0 <= px < W and fg[y + 1, px]:
                    work[y + 1, px] += err * 3 / 16
                if fg[y + 1, x]:
                    work[y + 1, x] += err * 5 / 16
                if 0 <= nx < W and fg[y + 1, nx]:
                    work[y + 1, nx] += err * 1 / 16
    out[~fg] = 0
    return out


def runs_from_mask(mask, max_len=None):
    runs = []
    for y in range(H):
        row = mask[y]
        x = 0
        while x < W:
            if row[x]:
                x0 = x
                while x < W and row[x]:
                    x += 1
                w = x - x0
                if max_len is None or w <= max_len:
                    runs.append((x0, y, w))
                else:
                    cx = x0
                    rem = w
                    while rem > 0:
                        st = min(rem, max_len)
                        runs.append((cx, y, st))
                        cx += st
                        rem -= st
            else:
                x += 1
    return runs


def runs_to_d(runs):
    if not runs:
        return ""
    parts = []
    px, py = 0, 0
    for x, y, w in runs:
        dx = x - px
        dy = y - py
        cmd_m = f"M{x} {y}" if len(f"M{x} {y}") <= len(f"m{dx} {dy}") else f"m{dx} {dy}"
        parts.append(f"{cmd_m}h{w}" if w > 1 else f"{cmd_m}h0")
        px = x + (w if w > 1 else 0)
        py = y
    return "".join(parts)


def runs_to_d_simple(runs):
    parts = []
    for x, y, w in runs:
        parts.append(f"M{x} {y}h{w}" if w > 0 else f"M{x} {y}h0")
    return "".join(parts)


def runs_to_d_compact(runs):
    if not runs:
        return ""
    # Use stroke-linecap="square" on a 1px stroke: M x y h (w-1) covers [x-0.5, x+w-0.5]
    out = []
    px, py = 0, 0
    first = True
    for x, y, w in runs:
        dw = w - 1
        if first:
            out.append(f"M{x} {y}")
            first = False
        else:
            dx = x - px
            dy = y - py
            rel = f"m{dx} {dy}" if dy != 0 else f"m{dx} 0"
            if dx >= 0 and dy == 0:
                rel = f"m{dx} 0"
            ab = f"M{x} {y}"
            out.append(rel if len(rel) < len(ab) else ab)
        out.append(f"h{dw}" if dw > 0 else "h0")
        px = x + dw
        py = y
    return "".join(out)


def fmt_num(v):
    r = round(float(v), 1)
    return str(int(r)) if r == int(r) else f"{r:.1f}"


def fmt_kt(v):
    if v == 0:
        return "0"
    if v == 1:
        return "1"
    return f"{v:.3f}".lstrip("0").rstrip("0")


def curl_field(x, y):
    eps = 1.5
    def psi(px, py):
        return (
            1.0 * np.sin(0.026 * px + 0.4) * np.cos(0.029 * py + 1.2)
            + 0.55 * np.sin(0.058 * px - 1.1) * np.cos(0.054 * py + 0.7)
            + 0.28 * np.cos(0.105 * px + 2.0) * np.sin(0.092 * py - 0.5)
        )
    vx = (psi(x, y + eps) - psi(x, y - eps)) / (2.0 * eps)
    vy = -(psi(x + eps, y) - psi(x - eps, y)) / (2.0 * eps)
    mag = np.hypot(vx, vy) + 1e-6
    return vx / mag, vy / mag


def sample_face_pts(q, lum, target, rng):
    ys, xs = np.where(q == 2)
    if len(xs) < target:
        ys, xs = np.where(q > 0)
    gx = cv2.Sobel(lum, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(lum, cv2.CV_32F, 0, 1, ksize=3)
    grad = np.hypot(gx, gy)[ys, xs]
    in_head = ((xs - W * 0.5) / (W * 0.25)) ** 2 + ((ys - H * 0.27) / (H * 0.22)) ** 2 < 1.0
    w = 1.0 + 2.6 * (grad / max(1e-6, grad.max())) + np.where(in_head, 2.4, 0.35)
    prob = w / w.sum()
    idx = rng.choice(len(xs), size=target, replace=len(xs) < target, p=prob)
    return np.column_stack((xs[idx], ys[idx])).astype(np.float32)


def sample_logo_pts(mask_path, target, rng):
    im = Image.open(mask_path).convert("RGBA")
    mw, mh = im.size
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    canvas.paste(im, ((W - mw) // 2, (H - mh) // 2))
    a = np.asarray(canvas)[:, :, 3]
    fg = a > 96
    er = binary_erosion(fg, structure=np.ones((3, 3)))
    edge = fg & ~er
    eys, exs = np.where(edge)
    fys, fxs = np.where(fg)
    edge_pts = np.column_stack((exs, eys)).astype(np.float32)
    fill_pts = np.column_stack((fxs, fys)).astype(np.float32)
    n_edge = min(len(edge_pts), int(round(target * 0.65)))
    n_fill = target - n_edge
    ei = rng.choice(len(edge_pts), size=n_edge, replace=len(edge_pts) < n_edge)
    fi = rng.choice(len(fill_pts), size=n_fill, replace=len(fill_pts) < n_fill)
    return np.vstack([edge_pts[ei], fill_pts[fi]])


def match_ot(a, b):
    d2 = ((a[:, None, :] - b[None, :, :]) ** 2).sum(axis=2)
    _, col = linear_sum_assignment(d2)
    return b[col]


def build_tone_bands(mask, n_bands, cx, cy, rng):
    ys, xs = np.where(mask)
    total = len(xs)
    if total == 0:
        return [], 0.0
    cvx, cvy = curl_field(xs.astype(np.float32), ys.astype(np.float32))
    wind_x, wind_y = 1.0, -0.42
    dx = 0.34 * (cx - xs.astype(np.float32)) + 34.0 * wind_x + 26.0 * cvx
    dy = 0.34 * (cy - ys.astype(np.float32)) + 34.0 * wind_y + 26.0 * cvy
    ndx = dx + rng.normal(0, 5.0, size=total)
    ndy = dy + rng.normal(0, 5.0, size=total)
    bins = max(2, int(round(np.sqrt(n_bands))))
    bx = np.clip(np.searchsorted(np.quantile(ndx, np.linspace(0, 1, bins + 1))[1:-1], ndx), 0, bins - 1)
    by = np.clip(np.searchsorted(np.quantile(ndy, np.linspace(0, 1, bins + 1))[1:-1], ndy), 0, bins - 1)
    raw = by * bins + bx
    out = []
    for bi in range(bins * bins):
        idx = np.where(raw == bi)[0]
        if len(idx) == 0:
            continue
        bd = np.zeros((H, W), dtype=np.uint8)
        bd[ys[idx], xs[idx]] = 1
        d = runs_to_d_compact(runs_from_mask(bd))
        if d:
            out.append((d, float(dx[idx].mean()), float(dy[idx].mean())))
    return out, len(out)


def build_intro_clouds(mask, n_clouds, rng, tone_col, delay_bias=0.0):
    runs = runs_from_mask(mask, max_len=3)
    if not runs:
        return []
    # Build cloud assignment: mix face priority + diagonal wind + randomness
    pts = np.array([(x + w * 0.5, y) for x, y, w in runs], dtype=np.float32)
    face_dist = np.hypot((pts[:, 0] - W * 0.5) / (W * 0.45), (pts[:, 1] - H * 0.28) / (H * 0.40))
    diag = (W - pts[:, 0]) / W * 0.6 + pts[:, 1] / H * 0.4
    score = 0.42 * np.clip(face_dist, 0, 1.5) / 1.5 + 0.26 * diag + 0.32 * rng.random(len(runs)) + delay_bias
    order = np.argsort(score)
    groups = [[] for _ in range(n_clouds)]
    for i, ri in enumerate(order):
        groups[i * n_clouds // len(order)].append(int(ri))

    els = []
    for ci, grp in enumerate(groups):
        if not grp:
            continue
        gruns = [runs[i] for i in grp]
        gd = runs_to_d_compact(gruns)
        if not gd:
            continue
        mx0 = float(np.mean([r[0] for r in gruns]))
        my0 = float(np.mean([r[1] for r in gruns]))
        ang = -0.45 + (ci * 2.39996) % (2 * np.pi) * 0.14
        cvx, cvy = curl_field(mx0, my0)
        dist = 52.0 + (ci / max(1, n_clouds - 1)) * 78.0 + rng.uniform(-14, 18)
        ox = dist * (0.72 * np.cos(-0.42) + 0.45 * float(cvx) + 0.22 * np.cos(ang))
        oy = dist * (0.72 * np.sin(-0.42) + 0.45 * float(cvy) + 0.22 * np.sin(ang))
        # Mid-swirl curls orthogonally like Infinity War ash
        cvx2, cvy2 = curl_field(mx0 + ox * 0.5, my0 + oy * 0.5)
        mmx = ox * 0.44 + float(cvx2) * 20.0
        mmy = oy * 0.44 + float(cvy2) * 20.0
        t0 = round((ci / max(1, n_clouds - 1)) * 1.45, 2)
        dur = round(min(T_INTRO - t0 - 0.02, 2.55 + (ci / max(1, n_clouds - 1)) * 0.48), 2)
        dur = max(1.1, dur)
        op_mid = "0.85"
        els.append(
            f'<path d="{gd}" transform="translate({fmt_num(ox)} {fmt_num(oy)})" opacity="0.32">'
            f'<animateTransform attributeName="transform" type="translate" values="{fmt_num(ox)} {fmt_num(oy)};{fmt_num(mmx)} {fmt_num(mmy)};0 0" keyTimes="0;.48;1" calcMode="spline" keySplines=".22 .61 .36 1;{EASE_DUST}" begin="{t0}s" dur="{dur}s" fill="freeze"/>'
            f'<animate attributeName="opacity" values="0.28;{op_mid};1" keyTimes="0;.38;1" begin="{t0}s" dur="{dur}s" fill="freeze"/>'
            f"</path>"
        )
    return els


def build_fragment(mode, q, lum, logos, masks_dir, seed):
    rng = np.random.default_rng(seed)
    c1, c2 = (DARK_C1, DARK_C2) if mode == "dark" else (LIGHT_C1, LIGHT_C2)
    m1 = q == 1
    m2 = q == 2
    r1 = runs_from_mask(m1)
    r2 = runs_from_mask(m2)
    s1 = runs_to_d_compact(r1)
    s2 = runs_to_d_compact(r2)

    # Infinity War dust reverse-assembly intro (0 -> 4.5s)
    # Use balanced cloud counts per tone to keep light SVG <= 1.2 MB while preserving swirl richness
    n_c1 = 24
    n_c2 = 24
    in1 = build_intro_clouds(m1, n_c1, rng, c1, delay_bias=0.05)
    in2 = build_intro_clouds(m2, n_c2, rng, c2, delay_bias=-0.04)

    n_trav = 900
    pf = sample_face_pts(q, lum, n_trav, rng)
    p0 = match_ot(pf, sample_logo_pts(masks_dir / f"{logos[0]}.png", n_trav, rng))
    q1 = match_ot(p0, sample_logo_pts(masks_dir / f"{logos[1]}.png", n_trav, rng))
    q2 = match_ot(q1, sample_logo_pts(masks_dir / f"{logos[2]}.png", n_trav, rng))
    cx = float(p0[:, 0].mean())
    cy = float(p0[:, 1].mean())

    # Dissolve drift bands (Infinity War curl + upper-right wind)
    b1, nb1 = build_tone_bands(m1, 49, cx, cy, rng)
    b2, nb2 = build_tone_bands(m2, 49, cx, cy, rng)
    kt_band = ";".join(fmt_kt(KT[k]) for k in (0, 1, 2, 7, 8))
    ks_band = f"{EASE_HOLD};{EASE_MORPH};{EASE_HOLD};{EASE_MORPH}"
    t_op_out = fmt_kt(KT[1] + 0.058)
    t_op_in = fmt_kt(KT[7] + 0.025)
    kt_bop = f"0;{fmt_kt(KT[1])};{t_op_out};{t_op_in};1"

    def render_bands(bands):
        els = []
        for gd, mx, my in bands:
            els.append(
                f'<path d="{gd}">'
                f'<animateTransform attributeName="transform" type="translate" values="0 0;0 0;{fmt_num(mx)} {fmt_num(my)};{fmt_num(mx)} {fmt_num(my)};0 0" keyTimes="{kt_band}" calcMode="spline" keySplines="{ks_band}" dur="{T_LOOP:.1f}s" begin="{T_INTRO}s" repeatCount="indefinite"/>'
                f'<animate attributeName="opacity" values="1;1;0;0;1" keyTimes="{kt_bop}" dur="{T_LOOP:.1f}s" begin="{T_INTRO}s" repeatCount="indefinite"/>'
                f"</path>"
            )
        return "".join(els)

    kt_tr = ";".join(fmt_kt(k) for k in KT)
    ks_tr = ";".join([EASE_HOLD, EASE_MORPH, EASE_HOLD, EASE_MORPH, EASE_HOLD, EASE_MORPH, EASE_HOLD, EASE_MORPH])
    trav_els = []
    for i in range(n_trav):
        fx, fy = int(round(float(pf[i, 0]))), int(round(float(pf[i, 1])))
        x0, y0 = int(round(float(p0[i, 0]))), int(round(float(p0[i, 1])))
        x1, y1 = int(round(float(q1[i, 0]))), int(round(float(q1[i, 1])))
        x2, y2 = int(round(float(q2[i, 0]))), int(round(float(q2[i, 1])))
        trav_els.append(
            f'<rect width="2.4" height="2.4">'
            f'<animateTransform attributeName="transform" type="translate" values="{fx} {fy};{fx} {fy};{x0} {y0};{x0} {y0};{x1} {y1};{x1} {y1};{x2} {y2};{x2} {y2};{fx} {fy}" keyTimes="{kt_tr}" calcMode="spline" keySplines="{ks_tr}" dur="{T_LOOP:.1f}s" begin="{T_INTRO}s" repeatCount="indefinite"/>'
            f"</rect>"
        )

    op_t1 = fmt_kt(KT[1] + 0.016)
    op_t8 = fmt_kt(KT[8] - 0.016)
    kt_tr_op = f"0;{fmt_kt(KT[1])};{op_t1};{op_t8};1"
    trav_col = DARK_C2 if mode == "dark" else LIGHT_C2

    frag = (
        f'<g shape-rendering="crispEdges" stroke-linecap="square" stroke-width="1" fill="none">'
        f'<g class="pst" transform="translate(0,0.5)">'
        f'<path stroke="{c1}" d="{s1}"/><path stroke="{c2}" d="{s2}"/></g>'
        f'<g class="pin" transform="translate(0,0.5)">'
        f'<g stroke="{c1}">{"".join(in1)}</g><g stroke="{c2}">{"".join(in2)}</g>'
        f'<set attributeName="display" to="none" begin="{T_INTRO}s" fill="freeze"/></g>'
        f'<g class="plp" display="none">'
        f'<set attributeName="display" to="inline" begin="{T_INTRO}s" fill="freeze"/>'
        f'<g transform="translate(0,0.5)">'
        f'<g stroke="{c1}">{render_bands(b1)}</g><g stroke="{c2}">{render_bands(b2)}</g></g>'
        f'<g opacity="0" fill="{trav_col}" stroke="none">'
        f'<animate attributeName="opacity" values="0;0;1;1;0" keyTimes="{kt_tr_op}" dur="{T_LOOP:.1f}s" begin="{T_INTRO}s" repeatCount="indefinite"/>'
        f'{"".join(trav_els)}</g>'
        f"</g></g>"
    )
    return frag, {
        "c1_dots": int(m1.sum()),
        "c2_dots": int(m2.sum()),
        "runs": len(r1) + len(r2),
        "bands": nb1 + nb2,
        "clouds": len(in1) + len(in2),
        "trav": n_trav,
        "bytes": len(frag.encode("utf-8")),
    }


def main():
    masks_dir = pathlib.Path(sys.argv[1])
    out_dir = ROOT / "profile" / "assets"
    cfg = json.loads((ROOT / "profile" / "config.json").read_text())
    logos = cfg.get("portrait", {}).get("logos", ["react", "nodedotjs", "figma"])
    rgb = crop_head_shoulders(out_dir / "avatar.jpg")
    fg = segment_subject(rgb)
    lum_d, lum_l = preprocess_tones(rgb, fg)

    dbg_dir = masks_dir.parent / "portrait-debug"
    dbg_dir.mkdir(parents=True, exist_ok=True)
    cut = np.asarray(rgb).copy()
    cut[~fg] = 0
    Image.fromarray(cut).save(dbg_dir / "cutout-v6.png")

    qd = dither_3(lum_d, fg, [0.0, 0.36, 1.0], invert=False)
    ql = dither_3(lum_l, fg, [0.0, 0.30, 0.88], invert=True)

    for mode, q, lum, seed in [("dark", qd, lum_d, 42), ("light", ql, lum_l, 43)]:
        frag, stats = build_fragment(mode, q, lum, logos, masks_dir, seed)
        (out_dir / f"portrait-{mode}.svg").write_text(frag, encoding="utf-8")
        print(f"{mode}: {stats}")
    print(f"fg_ratio={fg.mean():.3f} bottom_row_fg={int(fg[-1].sum())}")


if __name__ == "__main__":
    main()
