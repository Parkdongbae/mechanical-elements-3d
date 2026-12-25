# 507 출력만으로 만들기 — 창 난 판(살창 덮개)의 굽힘 공통 셈. 번호 파일에서: import checks_plate as XP
# 두꺼운 판(민들린) 여섯 점 세모 유한 요소. 칸의 변이 창의 가장자리·두께가 바뀌는 선·받침 선을 그대로 따라가고(둥근 데는 휜 변), 칸은 둥글림과 살의 폭에 맞춰 저절로 잘아진다.
# 살 하나를 「양 끝 고정 보」로 보거나 보 격자로 풀면 실제의 절반 아래로 나온다(275·276·280 에서 그랬음). 창 난 판은 이 셈으로 볼 것.
#
# 두 모델(checks_fe 와 같은 약속. 늘 둘 다 풀어 나쁜 쪽을 냄)
#   고른 재료     : 두께 전체가 속까지 찬 것(E_HI, NU). 굽힘 굳기 E t^3 / 12 / (1 - nu^2), 전단 굳기 5/6 G t
#   속을 무르게   : 가장자리(바깥 윤곽과 창의 둘레)에서 WALL(벽 4겹 1.6) 안은 위와 같이 속까지 찬 것, 그보다 안쪽은 위아래 SKIN(1.2) 겹 + 굳기 SOFT(0.05)배인 속(15퍼센트 채움)의 샌드위치.
#                   굽힘 굳기는 1 - (1 - SOFT)(속 / 두께)^3 배, 전단 굳기는 무른 속이 전단을 받는 샌드위치의 값(shear_fac: 단면의 전단 흐름으로 셈)
#   응력은 둘 다 겉면(위아래 겹의 바깥)의 폰 미제스 응력 = E (두께 / 2) x 휨. 한도는 눕혀 뽑은 판 LIM_P 13.64, 세워 뽑아 굽힘이 층을 떼는 판 LIM_X 9.09
# 길이 mm, 힘 N, 응력 MPa. 힘은 받침 쪽으로 미는 것이 +, 처짐도 그쪽이 +.
import math

import numpy as np
import shapely
from shapely.geometry import LineString, MultiPoint, Point, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

from checks_fe import CONV, E_HI, HOLD, LIM_P, LIM_X, NU, SKIN, SOFT, WALL  # noqa: F401

LEVELS = (1.0, 0.7, 0.5)                              # 칸 셋(처음 칸의 몇 배). 안 멈추면 0.35 를 한 번 더
COARSE = 1.5                                          # 손끝 자리를 훑을 때와 나쁜 자리에서 먼 데의 칸(처음 칸의 몇 배)
TIP = 10.0                                            # 손끝 자국의 지름
SHARP = 0.55                                          # 이보다 크게(라디안) 꺾이면 둥글림의 한 토막이 아니라 모서리
TOL = 0.04                                            # 받침 도형에서 이 거리 안의 마디를 받침에 닿은 것으로 봄


def shear_fac(t, skin=SKIN, soft=SOFT):
    """위아래 겹 skin, 굳기 soft 배의 속으로 된 두께 t 단면의 전단 굳기 / (G t). 속까지 찼으면 5/6. 굽힘 응력이 만드는 전단 흐름의 에너지로 셈"""
    h, a = t / 2, max(t / 2 - skin, 0.0)
    if a <= 0:
        return 5 / 6
    p = lambda z: h ** 4 * z - 2 * h * h * z ** 3 / 3 + z ** 5 / 5            # noqa: E731
    c = (h * h - a * a) + soft * a * a
    core = c * c * a - 2 * c * soft * a ** 3 / 3 + soft * soft * a ** 5 / 5
    d = 2 / 3 * (h ** 3 - a ** 3 + soft * a ** 3)
    return d * d / (2 * (p(h) - p(a) + core / soft) / 4) / t


def bend_fac(t, skin=SKIN, soft=SOFT):
    """같은 단면의 굽힘 굳기 / 속까지 찬 것"""
    return 1 - (1 - soft) * (max(t - 2 * skin, 0.0) / t) ** 3


# ═════════════════ 윤곽 ═════════════════
def _smooth(V, closed=True):
    """꼭짓점 줄 V(살이 왼쪽)를, 작은 각으로 꺾인 토막(둥글림을 다각형으로 그린 것)은 매끈한 곡선으로 잘게 이은 것. (점들, 모서리인가, 변마다 휜 반지름(살 쪽으로 파인 창의 둥글림은 -))"""
    V = V[np.r_[True, np.hypot(*np.diff(V, axis=0).T) > 1e-6]]
    if closed and math.dist(V[0], V[-1]) < 1e-6:
        V = V[:-1]
    n = len(V)
    d = np.roll(V, -1, 0) - V
    L = np.hypot(*d.T)
    u = d / L[:, None]
    ub, Lb = np.roll(u, 1, 0), np.roll(L, 1)
    turn = np.arctan2(ub[:, 0] * u[:, 1] - ub[:, 1] * u[:, 0], (ub * u).sum(1))
    T = ub * Lb[:, None] + u * L[:, None]
    T /= np.maximum(np.hypot(*T.T), 1e-12)[:, None]
    ang = lambda a, b: np.arctan2(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0], (a * b).sum(1))      # noqa: E731
    ok = (np.abs(turn) < SHARP) & (Lb * np.abs(ang(ub, T)) < 0.5) & (L * np.abs(ang(u, T)) < 0.5)
    if not closed:
        ok[0] = ok[-1] = False
    out, sharp, rad = [], [], []
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        a, b = T[i] if ok[i] else u[i], T[j] if ok[j] else u[i]
        w = float(ang(a[None], b[None])[0])
        k = 6 if abs(w) > 0.01 else 1
        s = (np.arange(k) / k)[:, None]
        out.append(V[i] * (2 * s ** 3 - 3 * s ** 2 + 1) + V[j] * (3 * s ** 2 - 2 * s ** 3) + L[i] * (a * (s ** 3 - 2 * s ** 2 + s) + b * (s ** 3 - s ** 2)))
        sharp += [bool(not ok[i] and (abs(turn[i]) > 0.02 or not closed))] + [False] * (k - 1)
        rad += [math.copysign(min(L[i] / abs(w), 1e6), w) if abs(w) > 0.01 else 1e6] * k
    if not closed:
        out.append(V[-1:])
        sharp.append(True)
        rad.append(1e6)
    return np.concatenate(out), np.array(sharp), np.array(rad)


class _Curve:
    """칸의 변이 따라갈 선 하나: 길이로 자리를 매김"""

    def __init__(self, V, closed):
        self.q, sharp, self.rad = _smooth(V, closed)
        self.closed, p = closed, np.concatenate([self.q, self.q[:1]]) if closed else self.q
        self.run = np.r_[0.0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
        self.p, self.len = p, float(self.run[-1])
        self.must = self.run[:len(self.q)][sharp].tolist()

    def at(self, s):
        s = np.asarray(s, float)
        s = s % self.len if self.closed else s
        return np.stack([np.interp(s, self.run, self.p[:, k]) for k in (0, 1)], -1)

    def where(self, p):
        """점 p 에서 가장 가까운 자리"""
        a, d = self.p[:-1], np.diff(self.p, axis=0)
        t = np.clip(((p - a) * d).sum(1) / np.maximum((d * d).sum(1), 1e-18), 0, 1)
        k = int(np.hypot(*(a + t[:, None] * d - p).T).argmin())
        return float(self.run[k] + t[k] * (self.run[k + 1] - self.run[k]))

    def cut(self, size, scale):
        """칸 크기 size(점들) 에 맞춘 자리들"""
        m = sorted(set(self.must)) or [0.0]
        out = []
        ends = list(zip(m, [*m[1:], m[0] + self.len])) if self.closed else list(zip(m, m[1:]))
        for u, v in ends:
            w = np.linspace(u, v, max(5, int((v - u) / 0.15)))
            c = 1 / (scale * size(self.at(w)))
            c = np.r_[0.0, np.cumsum((c[1:] + c[:-1]) / 2 * np.diff(w))]
            n = max(6 if len(ends) == 1 and self.closed else 1, math.ceil(c[-1] - 0.25))
            out.append(np.interp(np.linspace(0, c[-1], n + 1)[:-1], c, w))
        out = np.concatenate(out + ([] if self.closed else [[self.len]]))
        return np.sort(out % self.len) if self.closed else out


def _polys(g):
    return [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and p.area > 1e-6]


def _lines(g):
    if g.is_empty:
        return []
    if hasattr(g, "geoms"):
        return [q for p in g.geoms for q in _lines(p)]
    return [g] if g.geom_type in ("LineString", "LinearRing") else []


class Plan:
    """판의 윤곽·창·두께·받침·짐 자리에서 칸 크기의 자리표까지. 칸을 줄여 가며 함께 씀"""

    def __init__(self, outline, holes, thick, supports, marks=(), h=None, grade=0.35):
        hs = [holes] if hasattr(holes, "geom_type") else list(holes or [])
        g = outline.difference(unary_union(hs)) if hs else outline
        g = unary_union([orient(p.simplify(0.004)) for p in _polys(g)])
        if g.is_empty:
            raise ValueError("판에 살이 없음")
        self.curves = [_Curve(np.asarray(r.coords), True) for p in _polys(g) for r in (orient(p).exterior, *orient(p).interiors)]
        k, parts = 0, []
        for p in _polys(g):
            parts.append(Polygon(self.curves[k].q, [c.q for c in self.curves[k + 1:k + 1 + len(p.interiors)]]))
            k += 1 + len(p.interiors)
        self.g = shapely.make_valid(shapely.MultiPolygon(parts) if len(parts) > 1 else parts[0])
        self.edge = shapely.MultiLineString([c.p for c in self.curves])
        shapely.prepare(self.g)
        shapely.prepare(self.edge)
        self.rings = len(self.curves)
        # 두께: [(None 이나 다각형, 두께)] 뒤의 것이 앞의 것을 덮음
        self.thick = [(None, float(thick))] if np.isscalar(thick) else [(z, float(t)) for z, t in thick]
        if self.thick[0][0] is not None:
            self.thick.insert(0, (None, math.nan))
        self.sup = []
        for kind, z, *r in supports:
            if kind not in ("받침", "고정", "얹힘"):
                raise ValueError(f"받침의 갈래 {kind}: 받침(앞뒤로만 붙듦) / 고정(기울기까지) / 얹힘(밀 때만 받침)")
            z = z.buffer(r[0] if r else 1.5, 8) if z.geom_type in ("Point", "MultiPoint") else z
            if z.distance(self.g) > TOL:
                raise ValueError(f"받침 {kind} 이 판에 안 닿음: {z.centroid.wkt}")
            self.sup.append((kind, z))
        for p in _polys(self.g):
            if not any(z.distance(p) <= TOL for _, z in self.sup):
                raise ValueError("받침이 하나도 없는 조각이 있음")
        # 속의 선: 두께가 바뀌는 선, 받침 선. 가장자리에 닿는 끝은 가장자리의 꼭 점으로
        ln = [z.boundary if z.geom_type.endswith("Polygon") else z for z in [z for z, _ in self.thick if z is not None] + [z for _, z in self.sup]]
        inner = unary_union(ln).intersection(self.g.buffer(-0.08)) if ln else LineString()
        inner = shapely.line_merge(inner) if not inner.is_empty else inner
        for q in _lines(inner):
            V = np.asarray(q.coords)
            if q.length < 0.3:
                continue
            ring = math.dist(V[0], V[-1]) < 1e-9
            if not ring:
                V = [*V]
                for e in (0, -1):
                    if self.edge.distance(Point(V[e])) < 0.25:
                        c = min(self.curves[:self.rings], key=lambda c: math.dist(c.at(c.where(V[e])), V[e]))
                        s = c.where(V[e])
                        near = [m for m in c.must if abs(m - s) < 0.1]
                        if near:
                            s = near[0]
                        else:
                            c.must.append(s)
                        V = [c.at(s), *V] if e == 0 else [*V, c.at(s)]
                V = np.array(V)
            self.curves.append(_Curve(V, ring))
        for z in ln:                                                  # 가장자리에 놓인 받침 선의 끝
            for q in _lines(z):
                for e in (q.coords[0], q.coords[-1]):
                    for c in self.curves[:self.rings]:
                        s = c.where(np.array(e))
                        if math.dist(c.at(s), e) < 0.1 and all(abs(m - s) > 0.1 for m in c.must):
                            c.must.append(s)
        self.lines = shapely.MultiLineString([c.p for c in self.curves])
        shapely.prepare(self.lines)
        self._size(h, grade, marks)

    def _size(self, h, grade, marks):
        """자리마다의 칸 크기: 창의 둥글림은 반지름의 반, 살의 폭에는 한두 칸, 짐·작은 받침은 반지름만큼(여섯 점 칸이라 처음 칸은 이만해도 됨). 거기서 멀어질수록 grade 의 기울기로 커짐"""
        x0, y0, x1, y1 = self.g.bounds
        big = h or max(x1 - x0, y1 - y0) / 9
        at, val = [], []
        seg = np.concatenate([np.stack([c.p[:-1], c.p[1:]], 1) for c in self.curves[:self.rings]])
        tree = shapely.STRtree(shapely.linestrings(seg))
        step = max(0.5, sum(c.len for c in self.curves) / 6000)
        for i, c in enumerate(self.curves):
            mid = (c.run[:len(c.rad)] + np.r_[c.run, c.len][1:len(c.rad) + 1]) / 2
            r = np.abs(c.rad)
            k = r < 1e5
            at.append(c.at(mid[k]))
            val.append(np.where(c.rad[k] < 0, 0.5, 1.4) * r[k])
            if i >= self.rings:
                continue
            s = np.arange(step / 2, c.len, step)
            p, q = c.at(s), c.at(s + 0.01) - c.at(s - 0.01)
            nrm = np.stack([-q[:, 1], q[:, 0]], 1) / np.maximum(np.hypot(*q.T), 1e-12)[:, None]
            a, b = p + 0.02 * nrm, p + 2 * big * nrm                          # 살 쪽으로 쏘아 맞은편 가장자리까지의 폭
            I, J = tree.query(shapely.linestrings(np.stack([a, b], 1)), predicate="intersects")
            d, e, f = (b - a)[I], seg[J, 1] - seg[J, 0], seg[J, 0] - a[I]
            t = (f[:, 0] * e[:, 1] - f[:, 1] * e[:, 0]) / np.where(np.abs(w := d[:, 0] * e[:, 1] - d[:, 1] * e[:, 0]) > 1e-12, w, 1e12)
            gap = np.full(len(p), 1.0)
            np.minimum.at(gap, I, np.clip(t, 0.0, 1.0))
            at.append(p)
            val.append(np.maximum(gap * 2 * big / 1.3, 0.2))
        for p, r in list(marks) + [(z.centroid.coords[0], math.sqrt(z.area / math.pi)) for _, z in self.sup if z.area]:
            at.append(np.array([p], float))
            val.append(np.array([max(r, 0.3)]))
        at, val = np.concatenate(at), np.minimum(np.concatenate(val), big)
        d = self.dx = max(x1 - x0, y1 - y0) / 320
        nx, ny = int((x1 - x0) / d) + 3, int((y1 - y0) / d) + 3
        self.o, H = np.array([x0 - d / 2, y0 - d / 2]), np.full((nx, ny), big)
        ij = np.floor((at - self.o) / d).astype(int)
        for a in (0, 1):
            for b in (0, 1):
                k = np.clip(ij + (a, b), 0, (nx - 1, ny - 1))
                np.minimum.at(H, (k[:, 0], k[:, 1]), val + grade * np.maximum(np.hypot(*(self.o + k * d - at).T) - 0.7 * d, 0.0))
        for _ in range(int(big / grade / d) + 2):                     # 이웃으로 퍼뜨림
            old = H.copy()
            for w, s in ((d, ((1, 0), (0, 1))), (d * math.sqrt(2), ((1, 1), (1, -1)))):
                for a, b in s:
                    A, B = H[a:, max(b, 0):ny + min(b, 0)], H[:nx - a, max(-b, 0):ny - max(b, 0)]
                    lo = np.minimum(A, B) + grade * w
                    np.minimum(A, lo, out=A)
                    np.minimum(B, lo, out=B)
            if np.abs(old - H).max() < 1e-9:
                break
        self.H, self.big, self.focus = H, big, None

    def size(self, p):
        q = (np.asarray(p, float) - self.o) / self.dx
        i = np.clip(q.astype(int), 0, np.array(self.H.shape) - 2)
        f, i, j = np.clip(q - i, 0, 1), i[..., 0], i[..., 1]
        H, a, b = self.H, f[..., 0], f[..., 1]
        return H[i, j] * (1 - a) * (1 - b) + H[i + 1, j] * a * (1 - b) + H[i, j + 1] * (1 - a) * b + H[i + 1, j + 1] * a * b

    def mesh(self, scale):
        """세모 칸(여섯 점). focus 가 있으면 그 자리들에서 먼 데는 성긴 칸(COARSE 배) 그대로 둠"""
        if self.focus is None:
            size = self.size
        else:
            far = MultiPoint(self.focus)
            shapely.prepare(far)
            size = lambda p: self.size(p) * np.clip(1 + (shapely.distance(far, shapely.points(p)) - 10.0) / 25.0 * (COARSE / scale - 1), 1.0, COARSE / scale)      # noqa: E731
        S = [c.cut(size, scale) for c in self.curves]
        x0, y0, x1, y1 = self.g.bounds
        a = self.big * scale * 1.2
        X, Y = np.meshgrid(np.arange(x0 + a / 2, x1 + a / 2, a), np.arange(y0 + a / 2, y1 + a / 2, a))
        c, q = np.column_stack([X.ravel(), Y.ravel()]), []            # 네 갈래로 쪼개 가며 점을 놓음
        while len(c):
            k = a > 1.25 * scale * size(c)
            q.append(c[~k])
            c, a = np.concatenate([c[k] + a / 4 * np.array(s) for s in ((-1, -1), (1, -1), (1, 1), (-1, 1))]), a / 2
        q = np.concatenate(q)
        q = q + 0.02 * scale * size(q)[:, None] * np.sin(np.column_stack([q @ (12.9898, 78.233), q @ (39.346, 11.135)]))

        def clear(q, m):
            q = q[shapely.contains_xy(self.g, *q.T)]
            return q[shapely.distance(self.lines, shapely.points(q)) > m * scale * size(q)]
        q = clear(q, 0.5)
        B = np.unique(np.concatenate([c.at(s) for c, s in zip(self.curves, S)]), axis=0)
        for _ in range(4):                                            # 점을 이웃의 가운데로 옮겨 세모를 고르게
            P = np.concatenate([B, q])
            T = _delaunay(P)
            T = T[shapely.contains_xy(self.g, *P[T].mean(1).T)]
            i, j = T[:, [0, 1, 2, 1, 2, 0]].ravel(), T[:, [1, 2, 0, 0, 1, 2]].ravel()
            n = np.maximum(np.bincount(i, minlength=len(P)), 1)
            q = np.stack([np.bincount(i, P[j, k], len(P)) / n for k in (0, 1)], 1)[len(B):]
            q = clear(q[np.bincount(i, minlength=len(P))[len(B):] > 0], 0.35)
        for go in range(10):                                          # 선의 토막이 빠짐없이 칸의 변이 될 때까지
            ab, mid, own = [], [], []
            for k, (c, s) in enumerate(zip(self.curves, S)):
                e = np.r_[s, s[0] + c.len] if c.closed else s
                p = c.at(e)
                ab.append(np.stack([p[:-1], p[1:]], 1))
                mid.append((e[1:] + e[:-1]) / 2)
                own.append(np.full(len(e) - 1, k))
            ab, mid, own = map(np.concatenate, (ab, mid, own))
            m, r = ab.mean(1), np.hypot(*(ab[:, 1] - ab[:, 0]).T) / 2
            I, J = shapely.STRtree(shapely.points(q)).query(shapely.points(m), predicate="dwithin", distance=r * 1.02) if len(q) else (0, [])
            q = np.delete(q, np.unique(J), 0) if len(J) else q
            P = np.concatenate([ab.reshape(-1, 2), q])
            P, inv = np.unique(np.round(P, 7), axis=0, return_inverse=True)
            E = np.sort(inv.ravel()[:2 * len(ab)].reshape(-1, 2), 1)
            T = _delaunay(P)
            T = T[shapely.contains_xy(self.g, *P[T].mean(1).T)]
            d1, d2 = P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]
            T = T[np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]) > 1e-9]
            e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1)
            key, back = np.unique(e @ [len(P), 1], return_inverse=True)
            kE = E @ [len(P), 1]
            miss = ~np.isin(kE, key)
            if not miss.any() or go == 9:
                break
            S = [np.sort(np.r_[s, mid[miss & (own == k)] % c.len]) for k, (c, s) in enumerate(zip(self.curves, S))]
        if miss[own < self.rings].any():
            raise RuntimeError("가장자리를 따라가는 칸을 못 만듦(창과 창이 맞닿거나 아주 좁은 틈이 있는지 볼 것)")
        used = np.unique(T)
        Q = np.stack([P[key // len(P)], P[key % len(P)]], 1).mean(1)
        k = np.searchsorted(key, kE[~miss])
        Q[k] = np.array([self.curves[o].at(s) for o, s in zip(own[~miss], mid[~miss])])      # 휜 가장자리의 변은 가운데 점을 곡선 위에
        N = np.concatenate([T, len(P) + back.reshape(3, -1).T], 1)
        new = np.full(len(P) + len(Q), -1)
        used = np.r_[used, np.arange(len(P), len(P) + len(Q))]
        new[used] = np.arange(len(used))
        X = np.concatenate([P, Q])
        for go in range(3):                                           # 휜 변 때문에 뒤집힌 칸이 있으면 그 변은 곧게
            bad = (_mats(X[N], nodal=True) <= 0).any(1)
            if not bad.any():
                break
            for a, b, c in ((0, 1, 3), (1, 2, 4), (2, 0, 5)):
                X[N[bad, c]] = (X[N[bad, a]] + X[N[bad, b]]) / 2
        return X[used], new[N]


def _delaunay(P):
    """점 P 의 들로네 세모(꼭짓점 번호, 왼쪽으로 돎)"""
    t = shapely.get_coordinates(shapely.delaunay_triangles(MultiPoint(P))).reshape(-1, 4, 2)[:, :3].reshape(-1, 2)
    z, w = P[:, 0] + 1j * P[:, 1], t[:, 0] + 1j * t[:, 1]
    o = np.argsort(z)
    T = o[np.minimum(np.searchsorted(z[o], w), len(z) - 1)].reshape(-1, 3)
    a, b = P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]
    k = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0] < 0
    T[k] = T[k][:, ::-1]
    return T


# ═════════════════ 요소와 풀이 ═════════════════
def _shape(r, s):
    c = 1 - r - s
    return np.stack([c * (2 * c - 1), r * (2 * r - 1), s * (2 * s - 1), 4 * c * r, 4 * r * s, 4 * s * c], -1)


def _grad(r, s):
    c, z = 1 - r - s, 0.0
    return np.array([[1 - 4 * c, 4 * r - 1, z, 4 * (c - r), 4 * s, -4 * s], [1 - 4 * c, z, 4 * s - 1, -4 * r, 4 * r, 4 * (c - s)]])


GAUSS = ((1 / 6, 1 / 6), (2 / 3, 1 / 6), (1 / 6, 2 / 3))      # 세 점 적분: 굽힘은 꼭 맞고 전단은 한 차수 낮춰, 얇은 살에서도 전단에 잠기지 않음(자유도 18 에서 굳은 움직임 셋만 남아 헛움직임도 없음)
_c = np.linalg.inv(np.array([[1, r, s] for r, s in GAUSS]))
AT_NODE = np.array([[1, r, s] for r, s in ((0, 0), (1, 0), (0, 1), (0.5, 0), (0.5, 0.5), (0, 0.5))]) @ _c      # 세 적분점의 값 → 여섯 마디


def _mats(X, nodal=False):
    """칸마다(m, 6, 2) (굽힘 행렬 (3, m, 3, 18), 전단 행렬 (3, m, 2, 18), 넓이 몫 (3, m), 자리 (3, m, 2)). 자유도는 마디마다 (처짐 w, 기울기 bx, by), 전단 = grad w + b"""
    jac = lambda r, s: (lambda J: (J, J[:, 0, 0] * J[:, 1, 1] - J[:, 0, 1] * J[:, 1, 0]))(_grad(r, s) @ X)      # noqa: E731
    if nodal:
        return np.stack([jac(r, s)[1] for r, s in ((0, 0), (1, 0), (0, 1), *GAUSS)], 1)
    m, Bb, Bs, W, at = len(X), [], [], [], []
    for r, s in GAUSS:
        J, det = jac(r, s)
        inv = np.stack([np.stack([J[:, 1, 1], -J[:, 0, 1]], 1), np.stack([-J[:, 1, 0], J[:, 0, 0]], 1)], 1) / det[:, None, None]
        d, n = inv @ _grad(r, s), _shape(np.float64(r), np.float64(s))
        a, b = np.zeros((m, 3, 18)), np.zeros((m, 2, 18))
        a[:, 0, 1::3], a[:, 1, 2::3], a[:, 2, 1::3], a[:, 2, 2::3] = d[:, 0], d[:, 1], d[:, 1], d[:, 0]
        b[:, 0, 0::3], b[:, 1, 0::3], b[:, 0, 1::3], b[:, 1, 2::3] = d[:, 0], d[:, 1], n, n
        Bb.append(a)
        Bs.append(b)
        W.append(det / 6)
        at.append(n @ X)
    return np.array(Bb), np.array(Bs), np.array(W), np.array(at)


def solve_nd(cent, conn, Ke, F, fixed, leaf=40):
    """겹겹이 반으로 갈라 푸는 곧은 풀이(여러 짐을 한꺼번에). cent 칸의 가운데, conn 칸의 마디, Ke 칸의 굳기, F (자유도, 짐), fixed 묶인 자유도. 칸을 반씩 갈라 나무를 만들고, 마디는 그것에 닿는 칸이 다 모이는 마디 나무에서 지움"""
    m, n = len(conn), len(fixed) // 3
    L = max(0, math.ceil(math.log2(max(m / leaf, 1))))
    parts = [np.arange(m)]
    for _ in range(L):
        nxt = []
        for e in parts:
            c = cent[e]
            o = e[np.argsort(c[:, int(np.ptp(c[:, 1]) > np.ptp(c[:, 0]))], kind="stable")]
            nxt += [o[:len(o) // 2], o[len(o) // 2:]]
        parts = nxt
    lv = np.empty(m, int)
    for i, e in enumerate(parts):
        lv[e] = i
    lo, hi = np.full(n, 1 << 40), np.full(n, -1)
    np.minimum.at(lo, conn, lv[:, None])
    np.maximum.at(hi, conn, lv[:, None])
    up = np.where(hi >= 0, np.ceil(np.log2((lo ^ np.maximum(hi, 0)) + 1.0)), -1).astype(int)
    free = ~fixed
    dof = (3 * conn[:, :, None] + np.arange(3)).reshape(m, -1)
    D3 = lambda q: (3 * q[:, None] + np.arange(3)).ravel()                    # noqa: E731
    F = F * free[:, None]
    pos, keep, front = np.empty(n, int), [], [None] * len(parts)
    for lev in range(L + 1):
        new = []
        for i in range(1 << (L - lev)):
            if lev == 0:
                e = parts[i]
                nd = np.unique(conn[e])
            else:
                kids = front[2 * i], front[2 * i + 1]
                nd = np.union1d(kids[0][0], kids[1][0])
            k = up[nd] == lev
            nd = np.concatenate([nd[k], nd[~k]])
            ne, d = 3 * int(k.sum()), D3(nd)
            pos[nd] = np.arange(len(nd))
            N = len(d)
            f = np.zeros((N, F.shape[1]))
            f[:ne] = F[d[:ne]]
            if lev == 0:
                q = (3 * pos[conn[e]][:, :, None] + np.arange(3)).reshape(len(e), -1)
                w = free[dof[e]].astype(float)
                A = np.bincount((q[:, :, None] * N + q[:, None, :]).ravel(), (Ke[e] * w[:, :, None] * w[:, None, :]).ravel(), N * N).reshape(N, N)
            else:
                A = np.zeros((N, N))
                for b, S, v in kids:
                    q = D3(pos[b])
                    A[q[:, None], q] += S
                    f[q] += v
            z = np.flatnonzero(fixed[d[:ne]])
            A[z, z] += 1.0
            if ne:
                X = np.linalg.solve(A[:ne, :ne], np.concatenate([A[:ne, ne:], f[:ne]], 1))
                nb = N - ne
                keep.append((d[:ne], d[ne:], X[:, :nb], X[:, nb:]))
                new.append((nd[ne // 3:], A[ne:, ne:] - A[ne:, :ne] @ X[:, :nb], f[ne:] - A[ne:, :ne] @ X[:, nb:]))
            else:
                new.append((nd, A, f))
        front = new
    U = np.zeros_like(F)
    for a, b, X, Y in reversed(keep):
        U[a] = Y - X @ U[b]
    return U


def _spread(plan, load, n):
    """짐 하나가 누르는 점들(살 위에만)과 그 몫. load (자리, 힘[, 지름]) 또는 (다각형, 힘)"""
    at, F, *d = load
    if hasattr(at, "geom_type") and at.geom_type != "Point":
        x0, y0, x1, y1 = at.bounds
        s = math.sqrt((x1 - x0) * (y1 - y0) / (8 * n))
        X, Y = np.meshgrid(np.arange(x0 + s / 2, x1, s), np.arange(y0 + s / 2, y1, s))
        p = np.column_stack([X.ravel(), Y.ravel()])
        p = p[shapely.contains_xy(at, *p.T)]
    else:
        c = np.array(at.coords[0] if hasattr(at, "coords") else at, float)
        i = np.arange(n) + 0.5
        p = c + (d[0] if d else TIP) / 2 * (np.sqrt(i / n) * np.stack([np.cos(2.399963229728653 * i), np.sin(2.399963229728653 * i)])).T
    p = p[shapely.contains_xy(plan.g, *p.T)]
    if not len(p):
        raise ValueError(f"짐 자리 {at} 에 살이 없음")
    return p, np.full(len(p), F / len(p))


class _Grid:
    """한 칸 크기의 그물에서 두 모델이 함께 쓰는 것"""

    def __init__(self, plan, scale, cases, n=300):
        self.plan = plan
        self.X, self.N = X, N = plan.mesh(scale)
        self.c = c = X[N[:, :3]].mean(1)
        self.t = np.full(len(N), plan.thick[0][1])
        self.zone = np.zeros(len(N), int)
        for i, (z, t) in enumerate(plan.thick[1:], 1):
            k = shapely.contains_xy(z, *c.T)
            self.t[k], self.zone[k] = t, i
        if np.isnan(self.t).any():
            raise ValueError("두께를 안 준 자리가 있음: 목록의 맨 앞에 (None, 바탕 두께)를 둘 것")
        self.Bb, self.Bs, self.W, at = _mats(X[N])
        d = shapely.distance(plan.edge, shapely.points(at))
        self.rim = np.clip((WALL - d) / np.sqrt(2 * self.W.sum(0)) + 0.5, 0.0, 1.0)      # 벽 4겹이 차지하는 몫(경계가 계단이 안 되게)
        self.dof = (3 * N[:, :, None] + np.arange(3)).reshape(-1, 18)
        self.F = np.zeros((3 * len(X), len(cases)))
        tree = shapely.STRtree(shapely.polygons(X[N[:, :3]]))
        P, w, who = [], [], []
        for i, case in enumerate(cases):
            for q in case:
                p, f = _spread(plan, q, n)
                P.append(p)
                w.append(f)
                who.append(np.full(len(p), i))
        P, w, who = map(np.concatenate, (P, w, who))
        el = tree.nearest(shapely.points(P))
        a, b, q = X[N[el, 1]] - X[N[el, 0]], X[N[el, 2]] - X[N[el, 0]], P - X[N[el, 0]]
        det = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]
        n_ = _shape((q[:, 0] * b[:, 1] - q[:, 1] * b[:, 0]) / det, (a[:, 0] * q[:, 1] - a[:, 1] * q[:, 0]) / det)
        np.add.at(self.F, (3 * N[el], who[:, None]), n_ * w[:, None])
        self.fixed, self.rest = np.zeros((len(X), 3), bool), np.zeros(len(X), bool)
        pt = shapely.points(X)
        for kind, z in plan.sup:
            shapely.prepare(z)
            k = shapely.dwithin(z, pt, TOL)
            if not k.any():
                raise ValueError(f"받침 {kind} 에 닿는 마디가 없음")
            if kind == "얹힘":
                self.rest |= k
            else:
                self.fixed[k, :3 if kind == "고정" else 1] = True
        self.rest &= ~self.fixed[:, 0]
        i, a = np.flatnonzero(self.rest), float(self.t.min()) / 3
        if len(i):                                                    # 얹힌 자리는 두께의 3분의 1 간격(모두 240 점 아래)으로 솎음. 받침 도형의 가장자리에 놓인 마디를 먼저
            rim = shapely.distance(unary_union([z.boundary if z.area else z for k, z in plan.sup if k == "얹힘"]), pt[i])
            i = i[np.argsort(np.round(rim, 3), kind="stable")]
            while True:
                j = np.unique(np.floor(X[i] / a) @ [1e6, 1.0], return_index=True)[1]
                if len(j) <= 240:
                    break
                a *= 1.15
            self.rest[:] = False
            self.rest[i[j]] = True
        self.group, self.inv = np.unique(N.ravel() * len(plan.thick) + np.repeat(self.zone, 6), return_inverse=True)
        self.cnt = np.bincount(self.inv)
        self.sort = np.argsort(self.inv, kind="stable")
        self.first = np.r_[0, np.cumsum(self.cnt)[:-1]]

    def solve(self, soft, E=E_HI, nu=NU):
        """(처짐·기울기 (자유도, 짐), 받침에서 뜬 자리의 몫)"""
        t, kb, ks = self.t, 1.0, 5 / 6
        if soft:
            f = {v: (bend_fac(v), shear_fac(v)) for v in np.unique(t)}
            b, s = (np.array([f[v][i] for v in t]) for i in (0, 1))
            kb, ks = self.rim + (1 - self.rim) * b, self.rim * 5 / 6 + (1 - self.rim) * s
        D = E / 12 / (1 - nu * nu) * np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2]])
        cb, cs = self.W * t ** 3 * kb, self.W * t * ks * E / 2 / (1 + nu)
        Ke = sum(B.transpose(0, 2, 1) @ (D @ B * a[:, None, None]) + S.transpose(0, 2, 1) @ (S * b[:, None, None]) for B, S, a, b in zip(self.Bb, self.Bs, cb, cs))
        n, C = self.F.shape[1], 3 * np.flatnonzero(self.rest)
        F, nc = self.F, len(C)
        if not nc:
            return solve_nd(self.c, self.N, Ke, F, self.fixed.ravel()), 0.0
        # 얹힘: 약한 용수철로 붙들어 풀어 두고, 받침마다 미는 힘(0 이상)과 뜬 양(0 이상)의 곱이 0 이 되게 맞춤. 용수철의 힘은 도로 빼므로 답에 안 남음
        x0, y0, x1, y1 = self.plan.g.bounds
        k = E * float(np.median(t)) ** 3 / 12 / ((x1 - x0) * (y1 - y0)) / nc * 10
        el = np.zeros(len(self.X), int)
        el[self.N.ravel()] = np.repeat(np.arange(len(self.N)), 6)
        for c in C // 3:
            j = 3 * int(np.flatnonzero(self.N[el[c]] == c)[0])
            Ke[el[c], j, j] += k
        G = np.zeros((len(F), n + nc))
        G[:, :n] = F
        G[C, n + np.arange(nc)] = -1.0                                # 받침이 위로 미는 단위 힘
        U = solve_nd(self.c, self.N, Ke, G, self.fixed.ravel())
        w0, M, U0, U1 = U[C, :n], -U[C, n:], U[:, :n], U[:, n:]
        up, lam, on = 0.0, np.zeros((nc, n)), np.ones(nc, bool)
        for i in range(n):
            for _ in range(60):                                       # 처짐 w = w0 - M lam, 받침이 미는 힘 p = lam + k w. 닿은 데 w = 0, 뜬 데 p = 0
                A, b = np.where(on[:, None], M, np.eye(nc) - k * M), np.where(on, w0[:, i], -k * w0[:, i])
                x = np.linalg.solve(A, b)
                w = w0[:, i] - M @ x
                p = x + k * w
                new = np.where(on, p > -1e-7 * np.abs(p).max(), w > 1e-7 * np.abs(w).max())
                if (new == on).all():
                    break
                on = new
            lam[:, i] = x
            up = max(up, 1 - on.mean())
        return U0 + U1 @ lam, up

    def stress(self, U, ban=(), E=E_HI, nu=NU):
        """짐마다 (겉면의 가장 큰 폰 미제스 응력, 자리, 가장 큰 처짐). 적분점의 휨을 칸의 마디로 펴고 이웃 칸과 고르게(두께가 다른 칸끼리는 섞지 않음)"""
        D = E / 2 / (1 - nu * nu) * np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2]])
        nz = len(self.plan.thick)
        at = self.X[self.group // nz]
        off = np.zeros(len(at), bool)
        for z in ban:
            off |= shapely.contains_xy(z, *at.T)
        out = []
        for s in range(0, U.shape[1], 48):
            u = U[self.dof, s:s + 48] if U.shape[1] > 1 else U[self.dof]
            q = np.stack([(D @ B) @ u for B in self.Bb]) * self.t[:, None, None]      # (3, m, 3, k)
            q = np.einsum("ng,gmck->mnck", AT_NODE, q).reshape(-1, 3, q.shape[-1])
            q = np.add.reduceat(q[self.sort], self.first, axis=0) / self.cnt[:, None, None]
            vm = np.sqrt(np.maximum(q[:, 0] ** 2 - q[:, 0] * q[:, 1] + q[:, 1] ** 2 + 3 * q[:, 2] ** 2, 0.0))
            vm[off] = 0.0
            i = vm.argmax(0)
            wm = np.abs(U[0::3, s:s + 48]).max(0)
            out += [(float(vm[a, k]), (float(at[a, 0]), float(at[a, 1])), float(wm[k])) for k, a in enumerate(i)]
        return out


# ═════════════════ 부르는 것 ═════════════════
def _family(plan, cases, scales, ban, lim, joint, more=True):
    """두 모델을 칸 크기마다 풀어 plane_fe 와 같은 꼴의 결과로"""
    v, up, ns = {"solid": [], "soft": []}, 0.0, []

    def go(scale):
        G = _Grid(plan, scale, cases)
        ns.append(len(G.X))
        for nm in v:
            U, u = G.solve(nm == "soft")
            v[nm].append(G.stress(U, ban))
        return u
    for s in scales:
        up = go(s)
    top = lambda q: max(q, key=lambda r: r[0])                                # noqa: E731
    near = lambda q: abs(top(q[-1])[0] - top(q[-2])[0]) <= CONV * max(top(q[-1])[0], 1e-9)      # noqa: E731
    if more and not all(near(q) for q in v.values()):
        up = go(scales[-1] * 0.7)
        scales = (*scales, scales[-1] * 0.7)
    val = {nm: top(q[-1])[0] + max(top(q[-1])[0] - top(q[-2])[0], 0.0) for nm, q in v.items()}
    bad = max(val, key=val.get)
    s, at, conv = val[bad], top(v[bad][-1])[1], all(near(q) for q in v.values())
    k = max(range(len(cases)), key=lambda i: v[bad][-1][i][0])
    defl = max(r[2] for q in v.values() for r in q[-1])
    show = lambda q: "·".join(f"{top(r)[0]:.2f}" for r in q)                  # noqa: E731
    text = f"{s:.2f}(고른 재료 {show(v['solid'])}, 속을 무르게 {show(v['soft'])}, 칸을 {'·'.join(f'{x:.2g}' for x in scales)}배로 줄임, 자리 {at[0]:.1f}, {at[1]:.1f}, 처짐 {defl:.2f} mm" + ("" if conv else ", 값이 안 멈춤") + ")"
    return dict(s=s, solid=[top(q)[0] for q in v["solid"]], soft=[top(q)[0] for q in v["soft"]], at=at, conv=conv, ok=conv and s <= lim, lim=lim, text=text, defl=defl, case=k, each=[(max(v[m][-1][i][0] for m in v), v[bad][-1][i][1]) for i in range(len(cases))], nodes=ns, lifted=up, joint=joint)


def _mark(cases):
    """짐 자국의 (자리, 반지름)"""
    return [((q[0].coords[0] if hasattr(q[0], "coords") else tuple(q[0])), (q[2] if len(q) > 2 else TIP) / 2) for c in cases for q in c if not getattr(q[0], "geom_type", "Point").endswith("Polygon")]


def plate_fe(outline, holes, thick, supports, loads, lim=LIM_P, each=False, ban=(), h=None, levels=LEVELS):
    """창 난 판의 굽힘: 두 모델(고른 재료 / 속을 무르게)을 칸 셋으로 풀어 겉면의 가장 큰 폰 미제스 응력.
    outline, holes: shapely 다각형(창은 하나나 목록). 창의 안쪽 모서리는 실제로 뽑는 대로 둥글릴 것(뾰족하면 값이 안 멈춰 실패).
    thick: 두께 mm, 또는 [(None, 바탕 두께), (다각형, 그 안의 두께), ...](뒤의 것이 덮음. 그 경계가 칸의 변이 됨).
    supports: [(갈래, 도형[, 점일 때 반지름 1.5])]. 갈래 "받침" 앞뒤로만 붙듦(밀고 당김 둘 다) / "고정" 기울기까지 / "얹힘" 밀 때만 받침(벽 위에 얹기만 한 가장자리: 들리면 떨어짐).
    loads: [(자리, 힘 N[, 누르는 넓이의 지름 10])] 또는 [(다각형, 힘)]. 받침 쪽으로 미는 것이 +. 다 함께 걸림. each=True 면 하나씩 따로 걸어 가장 나쁜 것.
    ban: 응력을 안 볼 자리 [다각형](까닭을 검사 글에 적을 것). h: 처음 칸의 가장 큰 크기(기본은 판 길이의 9분의 1. 둥글림과 살에서는 저절로 잘아짐).
    돌려줌 dict(s 판정 값(마지막 값 + 마지막으로 늘어난 몫), solid, soft 칸마다의 값, at 자리, defl 처짐, conv 5퍼센트 안에 멈췄나, ok, lim, text, case 나쁜 짐의 번호, lifted 떨어진 받침의 몫). rows.stress 에 그대로 넣음"""
    cases = [[q] for q in loads] if each else [list(loads)]
    return _family(Plan(outline, holes, thick, supports, _mark(cases), h), cases, levels, ban, lim, not each)


def poke_spots(plan, d=TIP, most=350, zone=None):
    """손끝을 대 볼 자리: 살 위의 고른 격자(살의 가운데로 끌어당김)와 창의 둥근 모서리 곁"""
    g = plan.g if zone is None else plan.g.intersection(zone)
    x0, y0, x1, y1 = g.bounds
    out = []
    for c in plan.curves[:plan.rings]:                                # 창의 오목한 둥글림마다 가운데에서 살 쪽으로 1.5 mm
        k = c.rad < 0
        k &= c.rad > -4.0
        i = np.flatnonzero(k)
        for r in np.split(i, np.flatnonzero(np.diff(i) > 1) + 1) if len(i) else []:
            s = (c.run[r[0]] + c.run[r[-1] + 1]) / 2
            t = c.at(s + 0.01) - c.at(s - 0.01)
            out.append(c.at(s) + 1.5 * np.array([-t[1], t[0]]) / max(math.hypot(*t), 1e-9))
    out = np.array(out).reshape(-1, 2)
    out = out[shapely.contains_xy(g, *out.T)]
    if len(out) > most * 0.6:
        out = _thin(out, math.sqrt(g.area / most))
    s = max(2.0, math.sqrt(g.area / max(most - len(out), 60)))
    X, Y = np.meshgrid(np.arange(x0 + s / 2, x1, s), np.arange(y0 + s / 2, y1, s))
    p = np.column_stack([X.ravel(), Y.ravel()])
    p = p[shapely.contains_xy(g, *p.T)]
    return np.concatenate([out, p])


def _thin(p, d):
    keep = []
    for q in p:
        if all(math.dist(q, r) > d for r in keep):
            keep.append(q)
    return np.array(keep)


def worst_poke(outline, holes, thick, supports, F=HOLD, d=TIP, spots=None, zone=None, top=4, lim=LIM_P, ban=(), h=None, levels=LEVELS):
    """손끝(지름 d, 힘 F)이 판의 어디를 누를 때 가장 나쁜가: 살 전체의 격자와 창의 모서리 곁(많으면 350 곳. spots 로 직접 줄 수도, zone 다각형으로 좁힐 수도 있음)을
    성긴 칸에서 두 모델로 다 풀어 보고, 나쁜 top 곳만 칸을 줄여 가며 다시 풂. 돌려줌 plate_fe 와 같은 dict 에 spot 나쁜 손끝 자리, tried 대 본 자리의 수, scan [(응력, 손끝 자리, 응력 자리)] 나쁜 차례"""
    plan = Plan(outline, holes, thick, supports, (), h)
    p = poke_spots(plan, d, zone=zone) if spots is None else np.asarray(spots, float).reshape(-1, 2)
    G = _Grid(plan, COARSE * levels[0], [[(tuple(q), F, d)] for q in p], n=120)
    a, b = (G.stress(G.solve(soft)[0], ban) for soft in (False, True))
    scan = sorted(((max(x[0], y[0]), tuple(np.round(q, 2).tolist()), max(x, y)[1]) for x, y, q in zip(a, b, p)), reverse=True)
    pick = []
    for q in scan:                                                    # 응력 자리가 서로 3 mm 넘게 떨어진 나쁜 자리들
        if all(math.dist(q[2], r[2]) > 3.0 for r in pick) and len(pick) < top:
            pick.append(q)
    plan.focus = [q[1] for q in pick] + [q[2] for q in pick]
    r = _family(plan, [[(q[1], F, d)] for q in pick], levels, ban, lim, False)
    r.update(spot=pick[r["case"]][1], tried=len(p), scan=scan)
    r["text"] = r["text"][:-1] + f", 손끝 {r['spot'][0]:.1f}, {r['spot'][1]:.1f}, 대 본 자리 {len(p)}곳)"
    return r
