import json
import pathlib
import sys
import cv2
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter
from scipy.ndimage import binary_closing, binary_erosion, binary_fill_holes, label
from scipy.optimize import linear_sum_assignment

ROOT = pathlib.Path(__file__).resolve().parent.parent
W, H = 300, 340
T_HOLD = 3.0
T_LOGO = 2.0
T_TR = 1.3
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

DARK_COL = "#7FFF00"
LIGHT_COL = "#2E7D00"
EASE_MORPH = ".77 0 .18 1"
EASE_HOLD = "0 0 1 1"


def crop_head_shoulders(path):
    im = Image.open(path).convert("RGB")
    iw, ih = im.size
    ratio = W / H
    cw = int(min(iw * 0.72, ih * ratio))
    ch = int(round(cw / ratio))
    if ch > ih:
        ch = ih
        cw = int(round(ch * ratio))
    left = (iw - cw) // 2
    top = max(0, int(round(ih * 0.015)))
    if top + ch > ih:
        top = ih - ch
    return im.crop((left, top, left + cw, top + ch)).resize((W, H), Image.Resampling.LANCZOS)


def segment_subject(rgb):
    arr = np.asarray(rgb)
    bgr = cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)
    hsv = cv2.cvtColor(arr, cv2.COLOR_RGB2HSV)
    h, s = hsv[:, :, 0], hsv[:, :, 1]
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    gexc = g - np.maximum(r, b)

    mask = np.full((H, W), cv2.GC_PR_FGD, dtype=np.uint8)
    green_bg = (gexc > 22) | ((h >= 30) & (h <= 88) & (s > 55) & (gexc > 8))
    mask[green_bg] = cv2.GC_BGD
    pr_bg = (gexc > 6) & (h >= 26) & (h <= 92) & (s > 35)
    mask[pr_bg & ~green_bg] = cv2.GC_PR_BGD

    yy, xx = np.mgrid[0:H, 0:W]
    core = ((xx - W * 0.5) / (W * 0.22)) ** 2 + ((yy - H * 0.42) / (H * 0.28)) ** 2 < 1.0
    torso = (yy > H * 0.58) & (np.abs(xx - W * 0.5) < W * 0.34) & (gexc < 4)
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
    return fg & ~rim


def preprocess(rgb, fg):
    gray = np.asarray(rgb.convert("L"), dtype=np.float32)
    vals = gray[fg]
    lo = float(np.percentile(vals, 1))
    hi = float(np.percentile(vals, 99))
    span = max(1.0, hi - lo)
    ac = np.clip((gray - lo) / span * 255.0, 0, 255).astype(np.uint8)
    im = Image.fromarray(ac, mode="L")
    im = im.filter(ImageFilter.UnsharpMask(radius=3, percent=140, threshold=0))
    im = ImageEnhance.Contrast(im).enhance(1.3)
    return np.asarray(im, dtype=np.float32)


def dither_fs(lum, fg, invert):
    work = (255.0 - lum) if invert else lum.copy()
    out = np.zeros((H, W), dtype=np.uint8)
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
            new = 255.0 if old >= 127.5 else 0.0
            out[y, x] = 1 if new > 0 else 0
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


def runs_from_mask(dots):
    runs = []
    for y in range(H):
        row = dots[y]
        x = 0
        while x < W:
            if row[x]:
                x0 = x
                while x < W and row[x]:
                    x += 1
                runs.append((x0, y, x - x0))
            else:
                x += 1
    return runs


def runs_to_d(runs):
    return "".join(f"M{x} {y}h{w}" for x, y, w in runs)


def fmt_num(v):
    r = round(float(v), 1)
    return str(int(r)) if r == int(r) else f"{r:.1f}"


def fmt_kt(v):
    if v == 0:
        return "0"
    if v == 1:
        return "1"
    return f"{v:.3f}".lstrip("0").rstrip("0")


def sample_face_pts(dots, lum, target, rng):
    ys, xs = np.where(dots > 0)
    gx = cv2.Sobel(lum, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(lum, cv2.CV_32F, 0, 1, ksize=3)
    grad = np.hypot(gx, gy)[ys, xs]
    in_head = ((xs - W * 0.5) / (W * 0.25)) ** 2 + ((ys - H * 0.30) / (H * 0.24)) ** 2 < 1.0
    w = 1.0 + 2.5 * (grad / max(1e-6, grad.max())) + np.where(in_head, 2.2, 0.4)
    prob = w / w.sum()
    idx = rng.choice(len(xs), size=target, replace=len(xs) < target, p=prob)
    return np.column_stack((xs[idx], ys[idx])).astype(np.float32)


def sample_logo_pts(mask_path, target, rng):
    im = Image.open(mask_path).convert("RGBA")
    if im.size != (W, H):
        im = im.resize((W, H), Image.Resampling.LANCZOS)
    a = np.asarray(im)[:, :, 3]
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


def evenness_metric(groups, runs):
    tile_h, tile_w = H / 6, W / 6
    counts = np.zeros((len(groups), 36), dtype=np.float64)
    for gi, grp in enumerate(groups):
        for ri in grp:
            x, y, w = runs[ri]
            tx = min(5, int((x + w / 2) / tile_w))
            ty = min(5, int(y / tile_h))
            counts[gi, ty * 6 + tx] += w
    totals = counts.sum(axis=0)
    valid = totals > 10
    if not valid.any():
        return 0.0
    ratios = counts[:, valid] / totals[None, valid]
    expected = ratios.mean(axis=1, keepdims=True)
    return float(np.sqrt(((ratios - expected) ** 2).mean()) / max(1e-6, expected.mean()))


def boundary_metric(band_map, dots):
    ys, xs = np.where(dots > 0)
    bgrid = np.full((H, W), -1, dtype=np.int32)
    for i, (y, x) in enumerate(zip(ys, xs)):
        bgrid[y, x] = band_map[i]
    L, R = bgrid[:, :-1], bgrid[:, 1:]
    hb = (L >= 0) & (R >= 0) & (L != R)
    hs = hb[:-1, :] & hb[1:, :] & (L[:-1, :] == L[1:, :]) & (R[:-1, :] == R[1:, :])
    T, B = bgrid[:-1, :], bgrid[1:, :]
    vb = (T >= 0) & (B >= 0) & (T != B)
    vs = vb[:, :-1] & vb[:, 1:] & (T[:, :-1] == T[:, 1:]) & (B[:, :-1] == B[:, 1:])
    return float((hs.sum() + vs.sum()) / max(1, int(hb.sum() + vb.sum())))


def build_fragment(mode, dots, lum, logos, masks_dir, seed):
    rng = np.random.default_rng(seed)
    col = DARK_COL if mode == "dark" else LIGHT_COL
    runs = runs_from_mask(dots)
    still_d = runs_to_d(runs)

    ys, xs = np.where(dots > 0)
    chunks = [(int(x), int(y), 1) for x, y in zip(xs, ys)]
    n_intro = 60
    intro_groups = [[] for _ in range(n_intro)]
    perm = rng.permutation(len(chunks))
    for i, ri in enumerate(perm):
        intro_groups[i % n_intro].append(int(ri))
    ev = evenness_metric(intro_groups, chunks)

    intro_els = []
    for gi, grp in enumerate(intro_groups):
        if not grp:
            continue
        gd = runs_to_d([chunks[i] for i in grp])
        t0 = round((gi / n_intro) * 1.9, 2)
        t1 = round(t0 + 0.14, 2)
        intro_els.append(
            f'<path d="{gd}" opacity="0">'
            f'<animate attributeName="opacity" values="0;1" begin="{t0}s" dur="{round(t1 - t0, 2)}s" fill="freeze"/>'
            f"</path>"
        )

    total_dots = len(xs)
    n_trav = 900
    pf = sample_face_pts(dots, lum, n_trav, rng)
    p0 = match_ot(pf, sample_logo_pts(masks_dir / f"{logos[0]}.png", n_trav, rng))
    q1 = match_ot(p0, sample_logo_pts(masks_dir / f"{logos[1]}.png", n_trav, rng))
    q2 = match_ot(q1, sample_logo_pts(masks_dir / f"{logos[2]}.png", n_trav, rng))

    cx = float(p0[:, 0].mean())
    cy = float(p0[:, 1].mean())
    dx = 0.42 * (cx - xs.astype(np.float32))
    dy = 0.42 * (cy - ys.astype(np.float32))
    ndx = dx + rng.normal(0, 4.0, size=total_dots)
    ndy = dy + rng.normal(0, 4.0, size=total_dots)
    bx = np.clip(np.searchsorted(np.quantile(ndx, np.linspace(0, 1, 11))[1:-1], ndx), 0, 9)
    by = np.clip(np.searchsorted(np.quantile(ndy, np.linspace(0, 1, 11))[1:-1], ndy), 0, 9)
    raw_band = by * 10 + bx
    n_bands = 100
    bm = boundary_metric(raw_band, dots)

    band_runs = {}
    band_off = {}
    for bi in range(n_bands):
        idx = np.where(raw_band == bi)[0]
        if len(idx) == 0:
            continue
        bdots = np.zeros((H, W), dtype=np.uint8)
        bdots[ys[idx], xs[idx]] = 1
        band_runs[bi] = runs_to_d(runs_from_mask(bdots))
        band_off[bi] = (float(dx[idx].mean()), float(dy[idx].mean()))

    kt_band = ";".join(fmt_kt(KT[k]) for k in (0, 1, 2, 7, 8))
    ks_band = f"{EASE_HOLD};{EASE_MORPH};{EASE_HOLD};{EASE_MORPH}"
    band_els = []
    for bi, gd in band_runs.items():
        mx, my = fmt_num(band_off[bi][0]), fmt_num(band_off[bi][1])
        band_els.append(
            f'<path d="{gd}">'
            f'<animateTransform attributeName="transform" type="translate" values="0 0;0 0;{mx} {my};{mx} {my};0 0" keyTimes="{kt_band}" calcMode="spline" keySplines="{ks_band}" dur="{T_LOOP:.1f}s" begin="3.2s" repeatCount="indefinite"/>'
            f'<animate attributeName="opacity" values="1;1;0;0;1" keyTimes="{kt_band}" calcMode="spline" keySplines="{ks_band}" dur="{T_LOOP:.1f}s" begin="3.2s" repeatCount="indefinite"/>'
            f"</path>"
        )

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
            f'<animateTransform attributeName="transform" type="translate" values="{fx} {fy};{fx} {fy};{x0} {y0};{x0} {y0};{x1} {y1};{x1} {y1};{x2} {y2};{x2} {y2};{fx} {fy}" keyTimes="{kt_tr}" calcMode="spline" keySplines="{ks_tr}" dur="{T_LOOP:.1f}s" begin="3.2s" repeatCount="indefinite"/>'
            f"</rect>"
        )

    op_t1 = fmt_kt(KT[1] + 0.018)
    op_t8 = fmt_kt(KT[8] - 0.018)
    kt_tr_op = f"0;{fmt_kt(KT[1])};{op_t1};{op_t8};1"
    frag = (
        f'<g shape-rendering="crispEdges">'
        f'<g class="pst" stroke="{col}" stroke-width="1" fill="none" transform="translate(0,0.5)"><path d="{still_d}"/></g>'
        f'<g class="pin" stroke="{col}" stroke-width="1" fill="none" transform="translate(0,0.5)">{"".join(intro_els)}'
        f'<set attributeName="display" to="none" begin="3.2s" fill="freeze"/></g>'
        f'<g class="plp" display="none">'
        f'<set attributeName="display" to="inline" begin="3.2s" fill="freeze"/>'
        f'<g stroke="{col}" stroke-width="1" fill="none" transform="translate(0,0.5)">{"".join(band_els)}</g>'
        f'<g opacity="0" fill="{col}">'
        f'<animate attributeName="opacity" values="0;0;1;1;0" keyTimes="{kt_tr_op}" dur="{T_LOOP:.1f}s" begin="3.2s" repeatCount="indefinite"/>'
        f'{"".join(trav_els)}</g>'
        f"</g></g>"
    )
    return frag, {
        "dots": total_dots,
        "runs": len(runs),
        "bands": len(band_runs),
        "evenness": round(ev, 4),
        "boundary": round(bm, 4),
        "bytes": len(frag.encode("utf-8")),
    }


def main():
    masks_dir = pathlib.Path(sys.argv[1])
    out_dir = ROOT / "profile" / "assets"
    cfg = json.loads((ROOT / "profile" / "config.json").read_text())
    logos = cfg.get("portrait", {}).get("logos", ["react", "nodedotjs", "figma"])
    rgb = crop_head_shoulders(out_dir / "avatar.jpg")
    fg = segment_subject(rgb)
    lum = preprocess(rgb, fg)

    dbg_dir = masks_dir.parent / "portrait-debug"
    dbg_dir.mkdir(parents=True, exist_ok=True)
    cut = np.asarray(rgb).copy()
    cut[~fg] = 0
    Image.fromarray(cut).save(dbg_dir / "cutout.png")

    for mode, invert, seed in [("dark", False, 42), ("light", True, 43)]:
        dots = dither_fs(lum, fg, invert)
        Image.fromarray((dots * 255).astype(np.uint8)).save(dbg_dir / f"dither-{mode}.png")
        frag, stats = build_fragment(mode, dots, lum, logos, masks_dir, seed)
        (out_dir / f"portrait-{mode}.svg").write_text(frag, encoding="utf-8")
        print(f"{mode}: {stats}")
    print(f"fg_ratio={fg.mean():.3f}")


if __name__ == "__main__":
    main()
