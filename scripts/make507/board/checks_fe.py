# 507 출력만으로 만들기 — 응력 공통 셈: 단면 식(벽 4겹만, 구멍·단차의 응력 모임)과 유한 요소(평면, 기둥). checks.py 를 거쳐 부른다.
# 유한 요소는 늘 두 모델(고른 재료 / 벽 4겹 + 속 15퍼센트를 0.05배 굳기로)을 함께 풀어 나쁜 쪽을 내고, 칸을 두 번 줄여 값이 멈추지 않으면 실패로 낸다.
# 길이 mm, 힘 N, 응력 MPa(= N/mm2).
import itertools
import math

import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import Point, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

HOLD = 50.0                                           # 한 손으로 세게
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1      # 층 사이 9.09, 층과 나란한 굽힘 13.6, 꼬치 31.8
WALL, SKIN = 1.6, 1.2                                 # 벽 4겹, 위아래 껍데기
SOFT = 0.05                                           # 속 15퍼센트 채움의 굳기(속이 찬 것의 몇 배)
E_HI, NU = 3500.0, 0.35
CONV = 0.05                                           # 마지막으로 칸을 줄였을 때 값이 이 몫보다 많이 바뀌면 안 멈춘 것
KT_HOLE = 3.0                                         # 가로 꼬치 구멍 가장자리: 남은 단면의 굽힘 응력의 몇 배(작은 구멍의 이론값. 큰 구멍은 이보다 작으므로 센 쪽)
KT_ROOT = 1.5                                         # 둥글리지 않은 뿌리의 바닥값(n239·n255 와 같음)


# ═════════════════ 단면 식 ═════════════════
def wmod(d, bore=0.0):
    """속까지 찬 둥근 막대(지름 d, 속 구멍 bore)의 단면 계수 mm3"""
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def tube(r, b=0.0):
    """반지름 r, 속 구멍 반지름 b 인 기둥의 단면 계수: 바깥 벽 4겹과 구멍 둘레 벽 4겹만 mm3"""
    if b <= 0.0:
        return wmod(2 * r, 2 * max(r - WALL, 0.0))
    if r - b <= 2 * WALL + 1e-6:
        return wmod(2 * r, 2 * b)
    return math.pi * (r ** 4 - (r - WALL) ** 4 + (b + WALL) ** 4 - b ** 4) / (4 * r)


def slab(w, t, tw=WALL, ts=SKIN):
    """폭 w, 두께 t 판(눕혀 뽑음)의 단면 계수: 옆벽 tw 와 위아래 껍데기 ts 만 mm3. tw = 0 이면 껍데기만"""
    wi, ti = max(w - 2 * tw, 0.0), max(t - 2 * ts, 0.0)
    return (w * t ** 3 - wi * ti ** 3) / (6 * t)


def zmod_axis(g, a=0.0):
    """단면 윤곽 g 를 a 도 돌린 뒤 x 축 둘레로 굽힐 때의 단면 계수(약한 가장자리) mm3"""
    g, iy, ar, sy = affinity.rotate(g, a, origin=(0, 0)), 0.0, 0.0, 0.0
    for p in getattr(g, "geoms", [g]):
        if p.is_empty or p.geom_type != "Polygon":
            continue
        p = orient(p)
        for r in (p.exterior, *p.interiors):
            c = shapely.get_coordinates(r)
            x0, y0, x1, y1 = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
            k = x0 * y1 - x1 * y0
            ar, sy, iy = ar + k.sum() / 2, sy + ((y0 + y1) * k).sum() / 6, iy + ((y0 * y0 + y0 * y1 + y1 * y1) * k).sum() / 12
    cy = sy / ar
    return float((iy - ar * cy * cy) / max(g.bounds[3] - cy, cy - g.bounds[1]))


def zmod_worst(g):
    """모든 방향(5도마다) 가운데 가장 작은 단면 계수 mm3"""
    return min(zmod_axis(g, a) for a in range(0, 180, 5))


def shell(g, t=WALL):
    """단면에서 벽 t 만 남긴 것"""
    return g.difference(g.buffer(-t))


def drilled(r, b, hole_d, off=0.0):
    """기둥(반지름 r, 속 구멍 b)을 지름 hole_d 의 가로 꼬치 구멍이 지나는 높이의 (단면 계수의 약한 쪽 mm3, 넓이 mm2). off: 가운데에서 비켜난 거리(있으면 양쪽 둘)"""
    q = Point(0, 0).buffer(r, 48).difference(Point(0, 0).buffer(b, 48) if b else Point(99, 99).buffer(0.01))
    q = q.difference(unary_union([box(-99, s - hole_d / 2, 99, s + hole_d / 2) for s in {-off, off}]))
    if r - b > 2 * WALL:
        q = shell(q)
    return min(zmod_axis(q, a) for a in (0.0, 45.0, 90.0, 135.0)), float(q.area)


def hole_stress(M, r, b, hole_d, off=0.0, F=0.0, kt=KT_HOLE):
    """가로 꼬치 구멍 가장자리의 층 사이 응력 MPa: 굽힘 M(N mm)과 당김 F(N). 단면의 평균 응력(옛 식)이 아니라 구멍 가장자리에 모인 값.
    꼬치가 구멍 끝을 직접 미는 짐이면 이것으로도 모자람(240 검토: 입체 유한 요소로 평균의 2~3배) — 꼬치가 받는 힘을 F 와 M 에 다 넣을 것"""
    z, a = drilled(r, b, hole_d, off)
    return kt * (abs(M) / z + abs(F) / a)


def shoulder_kt(D, d, r):
    """지름 D 에서 d 로 가늘어지는 둥근 막대의 안쪽 둥글림 r 에서 굽힘 응력이 모이는 배(가는 쪽 단면 기준, Peterson·Pilkey 식)"""
    if D <= d:
        return 1.0
    q = max((D - d) / 2 / r, 0.1) if r > 0 else 99.0
    if q > 20:
        raise ValueError("둥글림이 너무 작아 식의 범위 밖: 둥글리거나 post_fe 로 풀 것")
    s, y = math.sqrt(q), (D - d) / D
    c = (0.947 + 1.206 * s - 0.131 * q, 0.022 - 3.405 * s + 0.915 * q, 0.869 + 1.777 * s - 0.555 * q, -0.810 + 0.422 * s - 0.260 * q) if q <= 2 else \
        (1.232 + 0.832 * s - 0.008 * q, -3.813 + 0.968 * s - 0.260 * q, 7.423 - 4.868 * s + 0.869 * q, -3.839 + 3.070 * s - 0.600 * q)
    return max(1.0, c[0] + c[1] * y + c[2] * y * y + c[3] * y ** 3)


def post_stress(M, r, b=0.0, F=0.0, kt=KT_ROOT):
    """기둥 단면의 층 사이 응력 MPa: 굽힘 M(N mm), 앞으로 당김 F(N). kt: 뿌리·단차에서 모이는 배"""
    a = math.pi * (r * r - b * b) if b and r - b <= 2 * WALL else math.pi * (r * r - (r - WALL) ** 2)
    return kt * abs(M) / tube(r, b) + abs(F) / a


def beta_post(M, r, t):
    """판(두께 t) 가운데 선 기둥(둘레 반지름 r)을 넘어뜨리는 돌림힘 M 이 판을 굽히는 응력 MPa(Roark, 바깥이 멀 때 0.95 M / r t2. 껍데기만 셈)"""
    return 0.95 * M / r / (6 * slab(1.0, t, 0.0))


def skewer(F, span, d, kind="두 끝"):
    """대나무 꼬치(지름 d)의 굽힘 응력 MPa. kind: "두 끝" 양쪽에 걸치고 가운데를 F 로 / "외팔" 한쪽만 물고 span 앞을 F 로 / "고르게" 양쪽에 걸치고 고르게 / "틈" 두 면 사이의 틈 span 을 꼬치가 밀려 건너감(두 끝이 물림)"""
    M = {"두 끝": F * span / 4, "외팔": F * span, "고르게": F * span / 8, "틈": F * span / 2}[kind]
    return M / (math.pi * d ** 3 / 32)


def shell_cut(m, x):
    """눕혀 뽑는 입체 m(manifold)을 +x 쪽 x 자리에서 자른 단면(가로 = 앞뒤의 반대, 세로 = y)에서 옆벽 4겹과 위아래 껍데기만 남긴 것"""
    import core as K
    q = K.D.man_slice(m.rotate((0.0, -90.0, 0.0)), float(x)).buffer(0)
    n = q.buffer(-SKIN)
    return q.difference(n.intersection(affinity.translate(n, 0.0, WALL - SKIN)).intersection(affinity.translate(n, 0.0, SKIN - WALL)))


def plate_bend(m, a, x0, x1, tip, F=HOLD, step=1.0):
    """판 m 을 a 도 쪽으로 step mm 마다 잘라, 축에서 tip mm 자리를 앞이나 뒤로 F 로 밀 때 가장 큰 굽힘 응력 MPa 와 그 자리(제 축이 원점, x0~x1 만)"""
    m, best = m.rotate((0.0, 0.0, -a)), (0.0, 0.0)
    for x in np.arange(x0, x1, step):
        s = shell_cut(m, x)
        if not s.is_empty:
            best = max(best, (F * (tip - x) / zmod_axis(s, 90.0), float(x)))
    return best


# ═════════════════ 평면 유한 요소 ═════════════════
GP = 1 / math.sqrt(3)


def _shape(s, t):
    return np.array([(1 - s) * (1 - t), (1 + s) * (1 - t), (1 + s) * (1 + t), (1 - s) * (1 + t)]) / 4, np.array([[t - 1, 1 - t, 1 + t, -1 - t], [s - 1, -1 - s, 1 + s, 1 - s]]) / 4


def _bmat(P, s, t):
    """칸마다(n, 4, 2) 변형 행렬(n, 3, 8)과 넓이 몫"""
    d = _shape(s, t)[1]
    J = d @ P
    det = J[:, 0, 0] * J[:, 1, 1] - J[:, 0, 1] * J[:, 1, 0]
    inv = np.stack([np.stack([J[:, 1, 1], -J[:, 0, 1]], 1), np.stack([-J[:, 1, 0], J[:, 0, 0]], 1)], 1) / np.where(np.abs(det) > 1e-12, det, 1e-12)[:, None, None]
    q = inv @ d
    B = np.zeros((len(P), 3, 8))
    B[:, 0, ::2], B[:, 1, 1::2], B[:, 2, ::2], B[:, 2, 1::2] = q[:, 0], q[:, 1], q[:, 1], q[:, 0]
    return B, det


class Mesh:
    """윤곽을 h mm 네모 칸으로 나누고 가장자리 마디를 윤곽 위로 옮긴 그물(계단이 없음)"""

    def __init__(self, g, h):
        x0, y0, x1, y1 = g.bounds
        nx, ny = max(int(round((x1 - x0) / h)), 1), max(int(round((y1 - y0) / h)), 1)
        hx, hy = (x1 - x0) / nx, (y1 - y0) / ny
        X, Y = np.meshgrid(x0 + np.arange(nx + 1) * hx, y0 + np.arange(ny + 1) * hy)
        XY = np.stack([X.ravel(), Y.ravel()], 1)
        cx, cy = np.meshgrid(x0 + (np.arange(nx) + 0.5) * hx, y0 + (np.arange(ny) + 0.5) * hy)
        on = shapely.contains_xy(g, cx, cy)
        self.nx, self.ny, self.h = nx, ny, h
        for go in range(6):
            jj, ii = np.nonzero(on)
            n0 = jj * (nx + 1) + ii
            nd = np.stack([n0, n0 + 1, n0 + nx + 2, n0 + nx + 1], 1)
            cnt = np.bincount(nd.ravel(), minlength=len(XY))
            rimn = np.nonzero((cnt > 0) & (cnt < 4))[0]
            q = shapely.get_coordinates(shapely.shortest_line(shapely.points(XY[rimn]), g.boundary))[1::2]
            new, ok = XY.copy(), np.linalg.norm(q - XY[rimn], axis=1) < 1.2 * h
            new[rimn[ok]] = q[ok]
            for r in [r for p in getattr(g, "geoms", [g]) for r in (p.exterior, *p.interiors)]:      # 뾰족한 모서리에는 가장 가까운 가장자리 마디를 그대로
                c = shapely.get_coordinates(r)[:-1]
                t = np.roll(c, -1, 0) - c
                a = np.arctan2(t[:, 1], t[:, 0])
                for v in c[np.abs((a - np.roll(a, 1) + math.pi) % (2 * math.pi) - math.pi) > 0.35]:
                    k = rimn[np.hypot(*(XY[rimn] - v).T).argmin()]
                    if math.dist(XY[k], v) < 1.2 * h:
                        new[k] = v
            det = np.min([_bmat(new[nd], s, t)[1] for s in (-GP, GP) for t in (-GP, GP)], axis=0) / (hx * hy)
            if go == 5 or det.min() > 0.05:
                break
            on[jj[det <= 0.05], ii[det <= 0.05]] = False              # 납작해진 칸은 버리고 다시 맞춤
        for _ in range(8):                                            # 찌그러진 칸이 있으면 그 마디를 조금씩 되돌림
            det = np.min([_bmat(new[nd], s, t)[1] for s in (-GP, GP) for t in (-GP, GP)], axis=0)
            bad = np.unique(nd[det < 0.04 * hx * hy])
            if not len(bad):
                break
            new[bad] = (new[bad] + XY[bad]) / 2
        self.xy, self.nd, self.ij = new, nd, (ii, jj)
        self.used = cnt > 0
        self.c = new[nd].mean(1)
        self.rim, self.cell = rimn, np.full((ny, nx), -1)              # 둘레 마디, 칸 자리 → 칸 번호
        self.cell[jj, ii] = np.arange(len(nd))
        self.bent = (np.abs(new - XY).max(1) > 1e-9)[nd].any(1)        # 마디가 옮겨진 칸
        e = np.concatenate([nd[:, [0, 1]], nd[:, [1, 2]], nd[:, [2, 3]], nd[:, [3, 0]]])      # 가장자리 변
        key = np.sort(e, 1) @ np.array([len(XY), 1])
        _, i, n = np.unique(key, return_index=True, return_counts=True)
        self.edge = e[i[n == 1]]


def _solve(M, Ke, f, fixed):
    """켤레 기울기법(성긴 격자로 먼저 푼 답으로 고쳐 가며). fixed: 묶인 자유도"""
    N, nd, (ii, jj), nx, ny = 2 * len(M.xy), M.nd, M.ij, M.nx, M.ny
    dof = np.stack([2 * nd, 2 * nd + 1], 2).reshape(len(nd), 8)
    fr = (np.repeat(M.used, 2) & ~fixed).astype(float)
    f = f * fr
    dg = np.maximum(np.bincount(dof.ravel(), np.einsum("nii->ni", Ke).ravel(), N), 1e-9)
    R = next(r for r in (4, 6, 8, 12, 16, 24, 32, 64, 128) if 2 * (nx // r + 2) * (ny // r + 2) < 1800)
    mx, my = nx // R + 2, ny // R + 2
    cn = (jj // R) * mx + ii // R
    cd = np.stack([cn, cn + 1, cn + mx + 1, cn + mx], 1)
    cdof = np.stack([2 * cd, 2 * cd + 1], 2).reshape(len(cd), 8)
    Q = np.zeros((R * R, 8, 8))
    for a, b in itertools.product(range(R), range(R)):
        for k, (di, dj) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
            s, t = (a + di) / R, (b + dj) / R
            for m, v in enumerate(((1 - s) * (1 - t), s * (1 - t), s * t, (1 - s) * t)):
                Q[b * R + a, 2 * k, 2 * m] = Q[b * R + a, 2 * k + 1, 2 * m + 1] = v
    Nc, Ac, kind = 2 * mx * my, None, (jj % R) * R + ii % R
    Ac = np.zeros(Nc * Nc)
    for s in range(0, len(nd), 20000):
        w = slice(s, s + 20000)
        q = Q[kind[w]] * fr[dof[w]][:, :, None]
        Kc = np.swapaxes(q, 1, 2) @ Ke[w] @ q
        Ac += np.bincount((cdof[w][:, :, None] * Nc + cdof[w][:, None, :]).ravel(), Kc.ravel(), Nc * Nc)
    Ac = Ac.reshape(Nc, Nc)
    dc = np.diag(Ac).copy()
    Ac[np.diag_indices(Nc)] += np.where(dc > 0, dc * 1e-7, 1.0) + 1e-9
    Ai = np.linalg.inv(Ac)
    gx, gy = np.tile(np.arange(nx + 1), ny + 1), np.repeat(np.arange(ny + 1), nx + 1)      # 마디마다 성긴 격자의 네 마디와 몫
    cx, cy = gx // R, gy // R
    s, t = gx / R - cx, gy / R - cy
    wt = np.stack([(1 - s) * (1 - t), s * (1 - t), s * t, (1 - s) * t], 1)
    far = np.stack([cy * mx + cx, cy * mx + np.minimum(cx + 1, mx - 1), np.minimum(cy + 1, my - 1) * mx + np.minimum(cx + 1, mx - 1), np.minimum(cy + 1, my - 1) * mx + cx], 1)

    def prec(r):
        q = (r * fr).reshape(-1, 2)
        rc = np.stack([np.bincount(far.ravel(), (wt * q[:, k:k + 1]).ravel(), Nc // 2) for k in (0, 1)], 1).ravel()
        x = (Ai @ rc).reshape(-1, 2)
        return r / dg * fr + np.stack([(wt * x[far, k]).sum(1) for k in (0, 1)], 1).ravel() * fr
    u, r = np.zeros(N), f.copy()
    p = prec(r)
    rz, r0 = r @ p, math.sqrt(f @ f)
    for _ in range(6000):
        if math.sqrt(r @ r) <= 1e-6 * r0:
            break
        q = np.bincount(dof.ravel(), np.einsum('nij,nj->ni', Ke, p[dof]).ravel(), N) * fr
        a = rz / (p @ q)
        u, r = u + a * p, r - a * q
        z = prec(r)
        rz, k = r @ z, rz
        p = z + rz / k * p
    else:
        raise RuntimeError("유한 요소 풀이가 안 멈춤")
    return u, dof


def _loads(M, loads):
    f = np.zeros((len(M.xy), 2))
    mid = M.xy[M.edge].mean(1)
    ln = np.linalg.norm(np.diff(M.xy[M.edge], axis=1)[:, 0], axis=1)
    for kind, at, F, *r in loads:
        at, F = np.asarray(at, float), np.asarray(F, float)
        if kind == "bore":                                            # 구멍 벽을 꼬치·축이 미는 힘(코사인 꼴): 구멍 반지름 r
            d = mid - at
            w = (np.abs(np.hypot(*d.T) - r[0]) < 0.6 * M.h) * np.maximum((d @ F) / (np.hypot(*d.T) * np.hypot(*F) + 1e-12), 0.0) * ln
        else:                                                         # "edge": 가장자리의 at 에서 r 안에 고르게
            w = (np.hypot(*(mid - at).T) < (r[0] if r else 1.0)) * ln
        if w.sum() > 0:
            for k in (0, 1):
                np.add.at(f, M.edge[:, k], (w / w.sum() / 2)[:, None] * F)
        elif kind == "bore":
            raise ValueError(f"짐 자리 {at} 에 구멍 가장자리가 없음")
        else:                                                         # 가장자리가 없으면 그 둘레의 살 전체에
            c = np.hypot(*(M.c - at).T) < (r[0] if r else 1.0)
            if not c.any():
                raise ValueError(f"짐 자리 {at} 에 살이 없음")
            for k in range(4):
                np.add.at(f, M.nd[c, k], F / c.sum() / 4)
    return f


def _plane_once(g, loads, hold, thick, h, soft, skin, near, ban):
    M = Mesh(g, h)
    t = np.broadcast_to(np.asarray(thick(M.c[:, 0], M.c[:, 1]) if callable(thick) else thick, float), (len(M.c),))
    rim = np.clip((WALL - shapely.distance(shapely.points(M.c), g.boundary)) / M.h + 0.5, 0.0, 1.0)      # 칸에서 벽 4겹이 차지하는 몫(경계가 계단이 안 되게)
    deep, k = rim < 0.5, np.ones(len(M.c))
    if soft:
        ts = np.minimum(2 * SKIN, t) if skin else 0.0 * t
        k = rim + (1 - rim) * (ts + SOFT * (t - ts)) / t
    D = E_HI / (1 - NU * NU) * np.array([[1, NU, 0], [NU, 1, 0], [0, 0, (1 - NU) / 2]])
    P, Ke = M.xy[M.nd], 0.0
    for s in (-GP, GP):
        for r in (-GP, GP):
            B, det = _bmat(P, s, r)
            Ke = Ke + np.swapaxes(B, 1, 2) @ (D @ B) * (np.maximum(det, 1e-6) * t * k)[:, None, None]
    fixed = np.zeros((len(M.xy), 2), bool)
    for z, fx, fy in hold:
        q = shapely.distance(shapely.points(M.xy), z) < 1e-6 + 0.3 * h
        if not (q & M.used).any():
            raise ValueError("붙든 자리에 살이 없음")
        fixed[q, 0] |= bool(fx)
        fixed[q, 1] |= bool(fy)
    f = _loads(M, loads)
    if not hold:                                                      # 어디에도 안 붙들고 서로 평형인 힘
        c, u = M.xy - M.xy[M.used].mean(0), M.used
        S, T, top = f.sum(0), float((c[:, 0] * f[:, 1] - c[:, 1] * f[:, 0]).sum()), max(np.hypot(*q[2]) for q in loads)
        if np.hypot(*S) > 0.02 * top or abs(T) > 0.05 * top * math.sqrt(g.area):
            raise ValueError(f"붙든 데가 없는데 힘이 평형이 아님: 남는 힘 {np.round(S, 2)}, 돌림힘 {T:.1f}")
        w = T / (c[u] ** 2).sum()
        f[u] -= S / u.sum() + w * np.stack([-c[u, 1], c[u, 0]], 1)
    u, dof = _solve(M, Ke, f.ravel(), fixed.ravel())
    live = np.ones(len(M.c), bool) if skin or not soft else ~deep     # 응력을 보는 칸: 껍데기나 벽이 있는 곳
    B, area = _bmat(P, 0.0, 0.0)
    S = np.einsum("nij,nj->ni", D @ B, u[dof])                        # 칸 가운데의 응력(가로, 세로, 비틀림)
    mises = lambda q: np.sqrt(np.maximum(q[..., 0] ** 2 - q[..., 0] * q[..., 1] + q[..., 1] ** 2 + 3 * q[..., 2] ** 2, 0.0))      # noqa: E731
    vm = mises(S) * live * ~M.bent                                    # 속: 반듯한 칸은 그대로
    at, n = M.xy[M.rim], len(M.rim)                                   # 겉: 둘레 마디마다 가까운 칸들의 응력에 굽은 면(2차)을 맞춰(가장 작은 제곱) 그 마디의 값을 읽음(찌그러진 칸 하나가 튀지 않게)
    A, r = np.zeros((n, 6, 6)), np.zeros((n, 6, 3))
    gi, gj = M.rim % (M.nx + 1), M.rim // (M.nx + 1)
    for di, dj in itertools.product(range(-3, 3), range(-3, 3)):
        i, j = gi + di, gj + dj
        k = np.where((i >= 0) & (i < M.nx) & (j >= 0) & (j < M.ny), M.cell[np.clip(j, 0, M.ny - 1), np.clip(i, 0, M.nx - 1)], -1)
        x = (M.c[k] - at) / M.h
        w = (k >= 0) * np.maximum(area[k], 0.0) * np.exp(-(x ** 2).sum(1) / 2.0)
        X = np.stack([np.ones(n), x[:, 0], x[:, 1], x[:, 0] ** 2, x[:, 0] * x[:, 1], x[:, 1] ** 2], 1)
        A += w[:, None, None] * X[:, :, None] * X[:, None, :]
        r += w[:, None, None] * X[:, :, None] * S[k][:, None, :]
    A += np.eye(6) * (1e-6 * A[:, 0, 0] + 1e-12)[:, None, None]
    at, vm = np.concatenate([M.c, at]), np.concatenate([vm, mises(np.linalg.solve(A, r)[:, 0])])
    for kind, q, F, *r in loads:                                      # 눌린 자국
        d = np.hypot(*(at - np.asarray(q, float)).T)
        if kind != "bore":
            vm[d < max(r[0] if r else 1.0, near)] = 0.0
    for z in [q[0] for q in hold] + list(ban):
        vm[shapely.distance(shapely.points(at), z) < near] = 0.0
    i = int(vm.argmax())
    return float(vm[i]), tuple(np.round(at[i], 2).tolist()), len(M.c)


def fillet(g, r):
    """안쪽(오목한) 모서리만 반지름 r 로 메워 둥글린 윤곽. 실제 부품도 그렇게 그릴 때만 쓸 것"""
    return g.buffer(r, 16).buffer(-r, 16)


def plane_fe(g, loads, hold, thick, lim=LIM_P, skin=True, near=1.0, h=None, ban=(), cells=1500):
    """평면 응력 유한 요소: 두 모델을 칸 셋(h, h/2, h/4; 안 멈추면 h/8 까지)으로 풀어 가장 큰 폰 미제스 응력.
    g: 윤곽(안쪽 모서리는 실제로 뽑는 대로 둥글릴 것 — 뾰족하면 값이 안 멈춰 실패). loads: [("edge", (x, y), (Fx, Fy), 퍼진 반지름), ("bore", (x, y), (Fx, Fy), 구멍 반지름)].
    hold: [(붙드는 자리 도형, 가로를 묶나, 세로를 묶나)]. 약한 단면에서 멀리 잡을 것(붙든 자리의 near mm 안은 안 봄). 빈 목록이면 힘들이 서로 평형이어야 함.
    thick: 두께 mm(수 또는 (x, y) 의 함수). skin: 눕혀 뽑아 위아래 껍데기가 있으면 True, 세워 뽑은 벽을 옆에서 보면 False. ban: 응력을 안 볼 자리 [도형](까닭을 검사 글에 적을 것).
    돌려줌 dict(s 판정에 쓰는 값, solid, soft 두 모델의 값 셋이나 넷씩, at, conv, ok, lim, text). s 는 나쁜 모델의 마지막 값에, 커지는 중이면 마지막으로 커진 만큼을 더한 것"""
    if h is None:
        h = math.sqrt(g.area / cells)
    out, at = {}, None
    near_ = lambda v: abs(v[-1][0] - v[-2][0]) <= CONV * max(v[-1][0], 1e-9)      # noqa: E731
    for nm, soft in (("solid", False), ("soft", True)):
        v = out[nm] = [_plane_once(g, loads, hold, thick, h / 2 ** i, soft, skin, near, ban) for i in range(3)]
        if not near_(v) and v[2][2] < 40000:                          # 안 멈췄으면 한 번만 더 줄여 봄
            v.append(_plane_once(g, loads, hold, thick, h / 8, soft, skin, near, ban))
    val = {nm: v[-1][0] + max(v[-1][0] - v[-2][0], 0.0) for nm, v in out.items()}
    conv = {nm: near_(v) for nm, v in out.items()}
    bad = max(val, key=val.get)
    s, at = val[bad], out[bad][-1][1]
    settled = all(conv.values())
    text = f"{s:.2f}(고른 재료 {'·'.join(f'{v[0]:.2f}' for v in out['solid'])}, 속을 무르게 {'·'.join(f'{v[0]:.2f}' for v in out['soft'])}, 칸 {h:.2f} mm 에서 반씩 줄임, 자리 {at[0]:.1f}, {at[1]:.1f}" + ("" if settled else ", 값이 안 멈춤") + ")"
    return dict(s=s, solid=[v[0] for v in out["solid"]], soft=[v[0] for v in out["soft"]], at=at, conv=settled, ok=settled and s <= lim, lim=lim, text=text)


# ═════════════════ 기둥의 유한 요소(축대칭 모양에 옆 힘) ═════════════════
def post_ratio(prof, bore, zb, zlo, core, h, r_out=20.0, arm=0.0, zone=()):
    """높이 zb 의 판 위에 선 기둥(바깥 모양 prof [(반지름, 높이)], 속 구멍 bore [(높이, 반지름)])의 꼭대기를 옆으로 밀 때의 겉면 응력 / 굽힘(n255 에서 옮김).
    바깥 모양을 따라 휘는 네모 칸이라 둥근 모서리를 그대로 따름. 벽 4겹(겉과 구멍 둘레)과 위아래 껍데기는 속이 찬 것, 나머지 속은 굳기 core 배.
    zlo: 판의 밑면 높이, r_out: 판의 바깥 반지름(붙든 데), arm: 꼭대기보다 더 위에서 미는 거리, zone: 가는 구멍을 촘촘히 내어 꽉 찬 곳 [(반지름 둘, 높이 둘)].
    돌려줌 (높이들, 겉면 응력 / 그 높이의 굽힘 1/mm3, 바깥 반지름, 속 반지름)"""
    lam, mu = NU / (1 + NU) / (1 - 2 * NU), 0.5 / (1 + NU)
    D = np.zeros((6, 6))
    D[:3, :3] = lam
    D[range(6), range(6)] += np.array([2 * mu] * 3 + [mu] * 3)
    p, b = np.array([q[:2] for q in prof if q[1] >= zb - 1e-9 and q[0] > 0.01], float), np.array(bore if len(bore) else [(zlo, 0.02), (99.0, 0.02)], float)
    b[:, 1] = np.maximum(b[:, 1], 0.02)
    top = p[p[:, 0] > p[-1, 0] + 0.59, 1].max() if len(p) > 2 and p[-1, 1] - p[-2, 1] < 0.7 and (p[:, 0] > p[-1, 0] + 0.59).any() else p[-1, 1]
    rf = lambda t: np.interp(t, p[:, 1] + np.arange(len(p)) * 1e-7, p[:, 0])  # noqa: E731
    bf = lambda t: np.interp(t, b[:, 0], b[:, 1])                             # noqa: E731
    z = np.concatenate([np.linspace(zlo, zb, int(round((zb - zlo) / h)) + 1)[:-1], np.linspace(zb, top, int(round((top - zb) / (0.75 * h))) + 1)])
    nw, nc, m = max(2, round(WALL / h)), max(2, round(3.0 / h)), max(int(round((r_out - rf(zb)) / h / 1.5)), 2)
    ni = 2 * nw + nc
    X = []
    for t in z:
        a, c = float(rf(max(t, zb))), float(bf(t))
        w = min(WALL, (a - c) / 2 - 0.05)
        X.append(np.concatenate([np.linspace(c, c + w, nw + 1), np.linspace(c + w, a - w, nc + 1)[1:], np.linspace(a - w, a, nw + 1)[1:], a + (r_out - a) * np.linspace(0, 1, m + 1)[1:] ** 1.4]))
    X = np.array(X)
    nn, nz = X.shape[1], len(z)
    nd = 3 * nn

    def bm(P, x, y):
        n = np.array([(1 - x) * (1 - y), (1 + x) * (1 - y), (1 - x) * (1 + y), (1 + x) * (1 + y)]) / 4
        d = np.array([[-(1 - y), 1 - y, -(1 + y), 1 + y], [-(1 - x), -(1 + x), 1 - x, 1 + x]]) / 4
        J = d @ P
        q, r = np.linalg.solve(J, np.broadcast_to(d, J.shape[:-2] + d.shape)), P[..., 0] @ n
        B = np.zeros(P.shape[:-2] + (6, 12))
        nr = n / r[..., None]
        B[..., 0, 0::3], B[..., 1, 0::3], B[..., 1, 1::3], B[..., 2, 2::3] = q[..., 0, :], nr, nr, q[..., 1, :]
        B[..., 3, 0::3], B[..., 3, 2::3], B[..., 4, 0::3], B[..., 4, 1::3] = q[..., 1, :], q[..., 0, :], -nr, q[..., 0, :] - nr
        B[..., 5, 1::3], B[..., 5, 2::3] = q[..., 1, :], -nr
        return B, np.linalg.det(J), r
    G = np.stack([X, np.broadcast_to(z[:, None], X.shape)], -1)
    P = np.stack([G[:-1, :-1], G[:-1, 1:], G[1:, :-1], G[1:, 1:]], -2)
    c, q = P[..., 0].mean(-1), P[..., 1].mean(-1)
    tt = np.linspace(z[0], z[-1], 1500)
    rr, bb = np.where(tt >= zb - 1e-9, rf(tt), 99.0), bf(tt)
    E = np.full(c.shape, float(core))
    for r0, r1, z0, z1 in zone:
        E[(c >= r0) & (c <= r1) & (q >= z0) & (q <= z1)] = max(core, 0.8)
    for j in range(nz - 1):
        k = np.abs(tt - q[j, 0]) <= SKIN
        a = rr[k][np.abs(tt[k] - q[j, 0]).argmin()]
        E[j, (c[j] < bf(q[j, 0]) + (WALL if bf(q[j, 0]) > 0.05 else 0.0)) | (c[j] > a - WALL) | (q[j] < zlo + SKIN) | (rr[k].min() < c[j]) | (bb[k].max() > np.maximum(c[j], 0.05))] = 1.0
    E[z[:-1] >= zb - 1e-6, ni:] = 0.0
    KE = np.zeros(P.shape[:2] + (12, 12))
    for x in (-GP, GP):
        for y in (-GP, GP):
            B, dj, r = bm(P, x, y)
            KE += (np.swapaxes(B, -1, -2) @ D @ B) * (r * dj * E * math.pi)[..., None, None]
    A, C_, f = np.zeros((nz, nd, nd)), np.zeros((nz - 1, nd, nd)), np.zeros((nz, nd))
    for i in range(nn - 1):
        s = slice(3 * i, 3 * i + 6)
        A[:-1, s, s] += KE[:, i, :6, :6]
        A[1:, s, s] += KE[:, i, 6:, 6:]
        C_[:, s, s] += KE[:, i, :6, 6:]
    A[z <= zb + 1e-6, nd - 3:, nd - 3:] += 1e7 * np.eye(3)
    A[z > zb - 1e-6, 3 * (ni + 1):, 3 * (ni + 1):] += np.eye(nd - 3 * (ni + 1))
    A += 1e-9 * np.eye(nd)
    a, c = X[-1, ni], X[-1, 0]
    I_, Ar = math.pi / 4 * (a ** 4 - c ** 4), math.pi * (a * a - c * c)
    for i in range(ni):
        for x in (-GP, GP):
            L, r = X[-1, i + 1] - X[-1, i], X[-1, i] + (1 + x) / 2 * (X[-1, i + 1] - X[-1, i])
            for k, n in ((0, (1 - x) / 2), (1, (1 + x) / 2)):
                f[-1, 3 * (i + k):3 * (i + k) + 3] += n * r * L / 2 * math.pi * np.array([1 / Ar, -1 / Ar, -arm * r / I_])
    pp, qq = [], []
    a, v = A[0], f[0]
    for j in range(nz - 1):
        S = np.linalg.solve(a, np.column_stack([C_[j], v]))
        pp.append(S[:, :-1])
        qq.append(S[:, -1])
        a, v = A[j + 1] - C_[j].T @ S[:, :-1], f[j + 1] - C_[j].T @ S[:, -1]
    u = np.zeros((nz, nd))
    u[-1] = np.linalg.solve(a, v)
    for j in range(nz - 2, -1, -1):
        u[j] = qq[j] - pp[j] @ u[j + 1]
    e = np.concatenate([u[:-1, 3 * ni - 3:3 * ni + 3], u[1:, 3 * ni - 3:3 * ni + 3]], 1)
    sg = np.abs(np.einsum("k,jkl,jl->j", D[2], bm(P[:, ni - 1], 1.0, 0.0)[0], e))
    ok, zm = z[:-1] >= zb - 1e-6, (z[:-1] + z[1:]) / 2
    return zm[ok], sg[ok] / (top - zm[ok] + arm), rf(zm[ok]), bf(zm[ok])


def post_fe(prof, bore, zb, zlo, moment, parts, pull=0.0, lim=LIM_X, h=0.33, **kw):
    """기둥 한 개의 층 사이 응력을 두 모델로, 칸 셋(2h, 1.41h, h)으로. moment(높이 배열) → 그 높이의 굽힘 N mm(모든 짐 가운데 가장 큰 것), pull: 앞으로 당기는 힘 N(수 또는 높이 배열의 함수: 힘이 걸린 데보다 위쪽은 0).
    parts: {이름: (낮은 높이, 높은 높이)}. 그 밖은 post_ratio 의 설명. 돌려줌 {이름: dict(s, solid, soft, z, conv, ok, lim, text)}"""
    got = {nm: {"solid": [], "soft": []} for nm in parts}
    for hh in (2 * h, math.sqrt(2) * h, h):
        for mode, core in (("solid", 1.0), ("soft", SOFT)):
            z, k, r, b = post_ratio(prof, bore, zb, zlo, core, hh, **kw)
            b = np.where(b < 0.05, 0.0, b)
            s = k * np.asarray(moment(z), float) + np.abs(pull(z) if callable(pull) else pull) / (math.pi * (r * r - b * b))
            for nm, (lo, hi) in parts.items():
                q = (z >= lo) & (z < hi)
                if not q.any():
                    raise ValueError(f"{nm}: 높이 {lo}~{hi} 에 기둥이 없음")
                got[nm][mode].append((float(s[q].max()), float(z[q][s[q].argmax()])))
    out = {}
    for nm, v in got.items():
        val = {m: q[2][0] + max(q[2][0] - q[1][0], 0.0) for m, q in v.items()}
        conv = all(abs(q[2][0] - q[1][0]) <= CONV * q[2][0] for q in v.values())
        w = max(val, key=val.get)
        t = f"{val[w]:.2f}(고른 재료 {'·'.join(f'{x[0]:.2f}' for x in v['solid'])}, 속을 무르게 {'·'.join(f'{x[0]:.2f}' for x in v['soft'])}, 높이 {v[w][2][1]:.1f}" + ("" if conv else ", 값이 안 멈춤") + ")"
        out[nm] = dict(s=val[w], solid=[x[0] for x in v["solid"]], soft=[x[0] for x in v["soft"]], z=v[w][2][1], conv=conv, ok=conv and val[w] <= lim, lim=lim, text=t)
    return out
