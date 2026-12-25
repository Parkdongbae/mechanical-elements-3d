# 507 출력만으로 만들기 — 손가락 끼임 공통 셈. 번호 파일은 checks.py 를 거쳐 부른다(쓰는 법: Pinch 의 설명과 checks.py 머리).
# 셈법: 손 10 N 이 기구를 천천히 움직여 손가락(지름 16)을 12 mm 까지 누를 때의 힘(가상 일, 기구 마찰 0).
#     P (dn + m dt) = 손 10 N * ds,  m = max(0.2, tan(벌어진 각/2)),  P = F x^2, x = (16 - 눌린 지름)/4
#     F = 16 에서 12 까지의 모든 걸음에서 (10 ds) / (x^2 (dn + m dt)) 의 최솟값.  dn 다가온 거리, dt 옆으로 스친 거리, ds 손이 간 거리
# 이 파일이 구조로 막는 것(옛 번호에서 되풀이된 잘못): 두 몸 가운데 한쪽만 봄 / 통통·홀쭉한 부품을 기준 치수의 길로 셈 / 되풀이의 이음 자리를 빠뜨림 /
#     놀음을 빠뜨림 / 길이 칸으로 끊겨 힘이 낮게 읽힘 / 걸음만 줄이고 봉우리를 안 좁힘 / 뺀 자리를 숨김.
# 길이 mm, 각은 도(안에서만 라디안), 힘 N.
import itertools
import math

import numpy as np
import shapely
import shapely.affinity
from shapely.geometry import MultiPoint
from shapely.geometry.polygon import orient

HAND = 10.0                                           # 손 힘
PINCH_LIM = 140.0 / 4 / 1.1                           # 31.8 N
FINGERS = {"16": (16.0, 12.0), "10": (10.0, 7.5)}     # 들어가는 지름 → 눌린 지름(뒤의 것이 가는 손가락)
MU_MIN, STIFF = 0.2, 2.0                              # 손가락이 머무는 마찰의 바닥값, 손가락이 굳는 꼴
OPEN_MAX = 90.0                                       # 「밀려남」으로 뺄 수 있는 각은 이것을 넘을 때만
E3 = (0.0, 0.3, -0.3)                                 # 뽑기 오차(윤곽 한쪽)
STEP_T, STEP_P, FINE_P = 0.5, 1.0, 0.1                # 훑을 때: 몸이 움직이는 걸음, 둘레 점 간격, 경계 둘레의 점 간격
FINE_T, FINE_A, FINE_Q = 0.03, 0.05, 0.03             # 봉우리 둘레: 몸이 움직이는 걸음 mm, 각 걸음 도, 둘레 점 간격 mm
WATCH = 0.6                                           # 훑은 값이 한도의 이 몫을 넘는 자리는 모두 좁혀 다시 봄
DEG = math.pi / 180


def rim(g, h, squeeze):
    """윤곽 g 의 둘레 점, 바깥쪽 방향. 간격 h 는 눌린 손가락(지름 squeeze) 가운데가 지나는 길로 잼(볼록한 모서리에서는 점은 그대로, 방향만 돎)"""
    P, N = [], []
    for r in [r for q in getattr(g, "geoms", [g]) if not q.is_empty for q in [orient(q)] for r in (q.exterior, *q.interiors)]:
        c = shapely.get_coordinates(r)
        c = c[:-1][np.linalg.norm(np.diff(c, axis=0), axis=1) > 1e-6]
        t = np.roll(c, -1, axis=0) - c
        ln, an = np.linalg.norm(t, axis=1), np.arctan2(t[:, 1], t[:, 0])
        turn = np.maximum((np.roll(an, -1) - an + math.pi) % (2 * math.pi) - math.pi, 0.0)
        e = np.concatenate([[0.0], np.cumsum(np.stack([ln, squeeze / 2 * turn], 1).ravel())])
        n = max(8, int(e[-1] / h))
        s = (np.arange(n) + 0.5) * e[-1] / n
        k = np.minimum(np.searchsorted(e, s, side="right") - 1, 2 * len(c) - 1)
        i, on, u = k // 2, k % 2 == 0, s - e[k]
        a = an[i] + np.where(on, 0.0, u / (squeeze / 2))
        P.append(np.where(on[:, None], c[i] + t[i] / ln[i][:, None] * u[:, None], np.roll(c, -1, axis=0)[i]))
        N.append(np.stack([np.sin(a), -np.cos(a)], 1))
    return np.concatenate(P), np.concatenate(N)


class Shape:
    """한 몸의 윤곽(제 좌표): 둘레 점, 눈금 거리, 참 거리를 한 번만 만들어 다시 씀"""
    GRID = 0.5

    def __init__(self, g):
        self.g = g.simplify(0.01)
        shapely.prepare(self.g)
        c = shapely.get_coordinates(self.g)
        self.far = float(np.hypot(c[:, 0], c[:, 1]).max())
        h = shapely.get_coordinates(self.g.convex_hull.simplify(0.2))
        self.hull = h
        self._rim, self._field = {}, None

    def rim(self, h, squeeze):
        if (h, squeeze) not in self._rim:
            self._rim[h, squeeze] = rim(self.g, h, squeeze)
        return self._rim[h, squeeze]

    def fits(self, h, finger):
        """둘레 점마다 들어가는 지름의 손가락이 이 몸 자신에 안 걸리고 붙을 수 있나(좁은 홈 속은 아님. 0.3 mm 는 봐줌)"""
        k = "fit", h, finger
        if k not in self._rim:
            P, N = self.rim(h, finger[1])
            self._rim[k] = self.dist(P + finger[0] / 2 * N) >= finger[0] / 2 - 0.3
        return self._rim[k]

    def dist(self, q):
        """점들까지의 참 거리(속이면 0)"""
        return shapely.distance(shapely.points(q), self.g)

    def near(self, q):
        """점들에서 가장 가까운 점"""
        return shapely.get_coordinates(shapely.shortest_line(shapely.points(q), self.g))[1::2]

    def rough(self, x, y, reach=9.5):
        """눈금 거리: 참값과 GRID * 0.708 넘게 다르지 않음. reach 보다 먼 곳은 reach"""
        if self._field is None:
            x0, y0, x1, y1 = self.g.bounds
            s = self.GRID
            xs, ys = np.arange(x0 - reach, x1 + reach + s, s), np.arange(y0 - reach, y1 + reach + s, s)
            self._field = shapely.distance(shapely.points(*np.meshgrid(xs, ys, indexing="ij")), self.g).astype(np.float32), xs[0], ys[0]
        D, ox, oy = self._field
        i, j = np.rint((x - ox) / self.GRID).astype(np.int32), np.rint((y - oy) / self.GRID).astype(np.int32)
        on = (i >= 0) & (j >= 0) & (i < D.shape[0]) & (j < D.shape[1])
        return np.where(on, D[np.where(on, i, 0), np.where(on, j, 0)], reach)


class Rel:
    """몸 a 에서 본 몸 b 의 움직임. A, C: 자세마다 각(라디안)과 가운데"""

    def __init__(self, Aa, Ca, Ab, Cb):
        self.f = Aa - Ab
        d = Ca - Cb
        co, si = np.cos(Ab), np.sin(Ab)
        self.t = np.stack([co * d[:, 0] + si * d[:, 1], co * d[:, 1] - si * d[:, 0]], 1)
        self.co, self.si = np.cos(self.f), np.sin(self.f)

    def to_b(self, k, q):
        """a 의 점 q 가 자세 k 에서 b 의 좌표로 어디인가"""
        c, s, t = self.co[k], self.si[k], self.t[k]
        return np.stack([c * q[..., 0] - s * q[..., 1] + t[..., 0], s * q[..., 0] + c * q[..., 1] + t[..., 1]], -1)

    def to_a(self, k, q):
        c, s, d = self.co[k], self.si[k], q - self.t[k]
        return np.stack([c * d[..., 0] + s * d[..., 1], c * d[..., 1] - s * d[..., 0]], -1)

    def turn(self, k, v):
        c, s = self.co[k], self.si[k]
        return np.stack([c * v[..., 0] - s * v[..., 1], s * v[..., 0] + c * v[..., 1]], -1)


def _nip(sa, sb, R, ds, cyclic, dirs, finger, P, N, top, floor, cover=None):
    """몸 a 의 둘레 점(P, N)에 붙은 손가락이 b 에 눌리는 자리 가운데 센 것들.
    R: Rel, ds: 걸음마다 손이 간 거리, finger: (들어가는 지름, 눌린 지름), top: 서로 떨어진 센 자리를 몇 곳까지 남기나, floor: 이보다 약한 것은 가장 센 하나만.
    cover: 규칙의 예외를 쓸 때 (자세 k 들, 점들 a 좌표, 반지름) → (들어갈 수 있나, 다른 무리의 몸이 덮나). None 이면 예외 없음.
    돌려줌 (센 자리 목록, 뺀 자리 목록, 닫힌 적 있는 점, 센 점 번호)"""
    big, small = finger
    n, half = len(ds), small / 2
    if len(P) == 0:
        return [], [], np.zeros(0, bool), []
    c12 = P + half * N
    f = np.empty((n, len(P)), np.float32)
    for s in range(0, n, 64):
        k = np.arange(s, min(s + 64, n))[:, None]
        q = R.to_b(k, c12[None])
        f[s:s + 64] = sb.rough(q[..., 0], q[..., 1]) - half
    k, j = np.nonzero(np.abs(f) <= Shape.GRID * 0.71)
    f[k, j] = sb.dist(R.to_b(k, c12[j])) - half
    shut, cand = f <= 0, []

    def closing(k, k2, j, d):
        """지름 d(점마다)로 눌린 손가락에 k → k2 에서 (다가온 거리, 스친 거리, 벌어진 각의 cos)"""
        c = P[j] + (d / 2)[:, None] * N[j]
        cb = R.to_b(k, c)
        q = sb.near(cb)
        u = (q - cb) / np.maximum(np.linalg.norm(q - cb, axis=1), 1e-9)[:, None]
        ua = np.stack([R.co[k] * u[:, 0] + R.si[k] * u[:, 1], R.co[k] * u[:, 1] - R.si[k] * u[:, 0]], 1)
        rel = R.to_a(k2, q) - R.to_a(k, q)
        cs = np.clip((N[j] * ua).sum(1), -1.0, 1.0)
        return d / 2 - sb.dist(R.to_b(k2, c)), np.linalg.norm(rel - (rel * ua).sum(1)[:, None] * ua, axis=1), cs
    fric = lambda cs: np.maximum(MU_MIN, np.sqrt((1 - cs) / np.maximum(1 + cs, 1e-9)))   # noqa: E731
    for dr in dirs:
        nx = np.roll(shut, -dr, axis=0)
        k, j = np.nonzero(~shut & nx)
        if not cyclic:
            q = (k + dr >= 0) & (k + dr < n)
            k, j = k[q], j[q]
        if len(k):
            k2 = (k + dr) % n
            _, vt, cs = closing(k, k2, j, np.full(len(k), small))
            a0, a1 = (sb.dist(R.to_b(v, c12[j])) for v in (k, k2))
            w = HAND * ds[k if dr == 1 else (k - 1) % n]
            v = w / (np.maximum(a0 - a1, 1e-9) + fric(cs) * vt)
            cand += list(zip(v.tolist(), k.tolist(), j.tolist(), [dr] * len(k), np.degrees(np.arccos(cs)).tolist()))
    hits, cut, strong = [], [], []
    for v, k, j, dr, ang in sorted(cand, reverse=True):
        lead = hits[0]["F"] if hits else 0.0
        third = hits[top - 1]["F"] if len(hits) >= top else 0.0
        if v <= max(third, min(lead, floor)):
            break                                                     # 길 전체의 최솟값은 12 를 지날 때의 값(v)을 넘지 못함
        back = k - dr * np.arange(n)
        back = back % n if cyclic else back[(back >= 0) & (back < n)]
        z = np.nonzero(shut[back, j])[0]
        back = back[:z[0]] if len(z) else back
        c16, i16 = P[j] + big / 2 * N[j], -1
        for s in range(0, len(back), 32):                             # 마지막으로 지름 16 이 들어갈 수 있던 자세
            bk = back[s:s + 32]
            got = sb.dist(R.to_b(bk, np.broadcast_to(c16, (len(bk), 2)))) >= big / 2
            if got.any():
                i16 = s + int(np.argmax(got))
                break
        if i16 < 0:
            continue                                                  # 들어간 적이 없음
        way = back[:i16 + 1]
        jj, lo, hi = np.full(len(way), j), np.full(len(way), small), np.full(len(way), big)
        for _ in range(12):                                           # 자세마다 손가락이 눌려 있는 지름
            m = (lo + hi) / 2
            ok = sb.dist(R.to_b(way, P[jj] + (m / 2)[:, None] * N[jj])) >= m / 2 - 1e-7
            lo, hi = np.where(ok, m, lo), np.where(ok, hi, m)
        x = (big - hi) / (big - small)
        vn, vt, cs = closing(way, (way + dr) % n, jj, lo)
        w = HAND * ds[way if dr == 1 else (way - 1) % n]
        q = (vn > 1e-6) & (x > 1e-3) & (way != k)
        F = min(v, float((w[q] / (x[q] ** STIFF * (vn[q] + fric(cs[q]) * vt[q]))).min()) if q.any() else v)
        if F <= max(third, min(lead, floor)):
            continue
        angs = np.degrees(np.arccos(cs[q])) if q.any() else np.array([ang])
        spot = dict(F=F, ang=ang, amin=float(min(ang, angs.min())), k=k, dr=dr, p=tuple(P[j]), nrm=tuple(N[j]), k0=int(way[-1]))
        if cover is not None:
            why = ""
            free, over = cover(back, P[j], N[j], big, half, k)
            if min(ang, spot["amin"]) > OPEN_MAX + 0.05:              # 들어갈 때부터 내내 90도를 넘을 때만(90도 이하였다가 벌어지는 자리는 안 뺌)
                why = "벌어진 각 90도 초과"
            elif not free:
                why = "가려서 못 들어감"
            elif over:
                why = "다른 몸이 먼저 누름"
            if why:
                cut.append({**spot, "why": why})
                continue
        same = next((h for h in hits if math.dist(h["p"], spot["p"]) < 3.0 and abs(h["k"] - k) * 1.0 < 0.03 * n + 3), None)
        if same is None:
            hits.append(spot)
        elif F > same["F"]:
            same.update(spot)
        else:
            continue
        strong.append(j)
        hits.sort(key=lambda h: -h["F"])
        del hits[top:]
    return hits, cut, shut.any(axis=0), strong


def follow(a, pose_a, b, pose_b, ts, u0, lim, sense, step=0.5, tol=1e-4):
    """밀고 밀리는 두 윤곽에서 밀리는 쪽의 자리를 실제로 닿게 풂(캠과 따르개, 걸쇠와 톱니, 기어). 윤곽을 e 만큼 불린 것을 그대로 넣어 오차마다 따로 부를 것.
    a 는 미는 몸, pose_a(t) → (각 도, (x, y)); b 는 밀리는 몸, pose_b(u) → (각 도, (x, y)). u0: 처음 자리(어림), lim (가장 작은 u, 가장 큰 u).
    sense: +1 이면 a 가 b 를 u 가 커지는 쪽으로 밀고 b 는 작아지는 쪽으로 붙으려 함(무게, 고무줄), -1 은 거꾸로. step: 한 번에 찾아 나가는 u 의 양(이빨 하나보다 작게).
    돌려줌 함수 u(t)(사이는 곧게 이음). ts 는 자세 0.3도나 0.2 mm 보다 촘촘히. 닿는 것이 없으면 lim 끝까지 감. 밀 데가 없으면(잠김) 멈춤"""
    mv = lambda g, q: shapely.affinity.translate(shapely.affinity.rotate(g, q[0], origin=(0, 0)), *q[1])      # noqa: E731
    U, u, lo, hi = [], float(u0), *lim
    for t in ts:
        A = mv(a, pose_a(float(t)))
        shapely.prepare(A)
        bad = lambda x: A.intersects(mv(b, pose_b(x)))                        # noqa: E731,B023
        if bad(u):                                                    # 밀려남
            ok = u
            while bad(ok):
                last, ok = ok, ok + sense * step
                if not lo - step <= ok <= hi + step:
                    raise ValueError(f"t = {float(t):.3f} 에서 밀려날 데가 없음(잠기거나 처음 자리가 틀림)")
            on = last
        else:                                                         # 붙으러 감
            ok, on = u, None
            while on is None:
                q = min(max(ok - sense * step, lo), hi)
                on, ok = (q, ok) if bad(q) else (None, q)
                if on is None and (q - (lo if sense > 0 else hi)) * sense <= 0:
                    break
        while on is not None and abs(ok - on) > tol:
            m = (ok + on) / 2
            ok, on = (ok, m) if bad(m) else (m, on)
        u = ok
        U.append(u)
    U = np.array(U)
    return lambda t: float(np.interp(t, ts, U))


class Path:
    """손으로 움직이는 길 하나.
    fn(t, e) → {무리: (돌린 각 도, (x, y))}: t 자리에서 무리마다의 자세. e 는 윤곽이 한쪽으로 통통한 양(0, 0.3, -0.3). 물리는 부품의 길은 e 마다 실제로 닿는 자리로 풀어서 돌려줄 것. 안 움직이는 무리는 안 넣어도 됨.
    t0, t1: 두 끝(수 또는 e 의 함수).
    kind: "swing" 끝에서 끝까지 갔다가 같은 길로 되돌아옴 / "oneway" 한쪽으로만(걸쇠처럼 되돌아오는 길이 다를 때, 길을 따로 줄 것) /
          "loop" t1 에서 처음 자세로 꼭 돌아옴(셈이 확인하고, 아니면 멈춤) / "repeat" 되풀이되지만 자세 수는 안 돌아옴(기어 비 따위): t1 뒤로 반 바퀴 더 봄(fn 은 t1 을 넘어도 맞아야 함)
    hand: 손이 미는 자리 [(무리, (제 좌표 x, y))]. 안 주면 움직이는 무리마다 가장 먼 점(가장 센 쪽).
    weight: {무리: 그 무리를 내리는 무게의 돌림힘 N mm}. 무게만으로 닫히는 길일 때만. 같은 무리를 손으로 움직이는 길이 따로 없으면 판정이 실패.
    mates: 움직임을 정하는 맞닿은 짝 [(몸 이름, 몸 이름)]. e 마다 이 짝이 mate_gap 넘게 파고들거나 떨어지면 「그 치수의 진짜 길이 아님」으로 실패.
    hold: (s0, s1, 수, 이름): 다른 부품을 어떤 자리에 세워 두고 움직이는 길(기어를 s 도에 두고 멈추개만 내림 따위). fn 은 fn(t, e, s), 두 끝 함수도 (e, s). s 를 수만큼 나눠 훑고, 센 세 곳은 사이를 반씩 네 번 좁힘.
    same: 길이 e 에 안 매이는 까닭(꼬치 둘레로 그냥 도는 것 따위). mates 도 same 도 없이 길이 e 마다 똑같으면 실패."""

    def __init__(self, name, fn, t0, t1, kind="swing", hand=None, weight=None, mates=(), same="", mate_gap=(0.08, 1.0), hold=None):
        self.hold = hold
        self.name, self.fn, self.kind, self.hand, self.weight, self.mates, self.same, self.mate_gap = name, fn, kind, hand, weight, tuple(mates), same, mate_gap
        self.lim = lambda *e: tuple(float(v(*e) if callable(v) else v) for v in (t0, t1))
        if kind not in ("swing", "oneway", "loop", "repeat"):
            raise ValueError(f"길의 갈래를 모름: {kind}")

    def at(self, s):
        """hold 가 있는 길을 s 자리에 세운 것"""
        q = Path(f"{self.name}({self.hold[3]} {s:.2f})", lambda t, e: self.fn(t, e, s), 0.0, 1.0, self.kind, self.hand, self.weight, self.mates, self.same, self.mate_gap)
        q.lim = lambda e: self.lim(e, s)
        return q

    def some(self):
        """길의 잘못을 볼 때 쓰는 보기들"""
        return [self] if self.hold is None else [self.at(s) for s in np.linspace(self.hold[0], self.hold[1], 4)[:-1]]

    @staticmethod
    def table(name, rows, kind="swing", **kw):
        """자세 표로 만든 길. rows: e → [자세 dict, ...](움직이는 차례). 사이는 곧게 이음. 표가 성기거나 칸으로 끊기면 stairs 가 잡음"""
        memo = {}

        def get(e):
            if e not in memo:
                memo[e] = list(rows(e) if callable(rows) else rows[e])
            return memo[e]

        def fn(t, e):
            q = get(e)
            i = min(max(int(math.floor(t)), 0), len(q) - 2)
            f, a, b = t - i, q[i], q[i + 1]
            return {g: (a[g][0] + f * (b[g][0] - a[g][0]), tuple(u + f * (v - u) for u, v in zip(a[g][1], b[g][1]))) for g in a}
        return Path(name, fn, 0.0, lambda e: len(get(e)) - 1, kind, **kw)


class Pinch:
    """끼임 셈 한 벌.
    bodies(e) → {이름: (무리, 제 좌표의 윤곽(shapely), 앞면 높이)}: 윤곽이 한쪽으로 e 통통할 때. 손가락이 만나는 것 모두(뒤판·바닥판·꼬치도). 안 움직이는 것의 무리는 "fix".
    paths: Path 목록.  plays: {무리나 몸 이름, 또는 함께 밀리는 무리들의 묶음 ("가", "나"): 놀음과 기울기의 끝 [(각 도, 가로, 세로)] 또는 e 의 함수}. 몸 이름으로 주면 그 높이에서 기울어 옮겨 간 양까지 넣을 수 있음.
    no_play: {무리: 놀음을 안 보는 까닭}. 움직이는 무리는 plays 나 no_play 에 꼭 있어야 함.
    skip: {frozenset((가, 나)): 까닭}: 셈을 안 하는 짝(이름과 까닭이 검사 글에 나옴).
    rules: True 면 한도를 넘는 짝에만 PINCH-APPLY 의 예외(벌어진 각 90도 초과, 가림)를 쓰고 뺀 자리를 모두 돌려줌. confirm(자리 dict) → 실제 입체에서도 손가락이 못 들어가는가. confirm 이 없으면 예외를 써도 판정은 실패."""

    def __init__(self, bodies, paths, plays=None, no_play=None, skip=None, rules=False, confirm=None, errors=E3, fingers=("16", "10")):
        self.bodies, self.paths, self.plays, self.no_play, self.skip = bodies, list(paths), plays or {}, no_play or {}, skip or {}
        self.rules, self.confirm, self.errors, self.fingers = rules, confirm, tuple(errors), tuple(fingers)
        if set(E3) - set(self.errors):
            raise ValueError("뽑기 오차 0, 0.3, -0.3 은 뺄 수 없음(더하는 것만 됨)")
        if set(FINGERS) - set(self.fingers):
            raise ValueError("굵은 손가락과 가는 손가락을 다 봐야 함")
        self._B, self._S = {}, {}

    # ── 몸과 자세 ──
    def body(self, e):
        if e not in self._B:
            self._B[e] = self.bodies(e)
        return self._B[e]

    def shape(self, nm, e):
        if (nm, e) not in self._S:
            g = self.body(e)[nm][1]
            if isinstance(g, (list, tuple)):
                g = shapely.union_all(list(g))
            self._S[nm, e] = Shape(g)
        return self._S[nm, e]

    def poses(self, path, e, ts):
        """(각 라디안, 가운데) 를 무리마다 배열로"""
        t0, t1 = path.lim(e)
        if path.kind == "loop":
            ts = t0 + (np.asarray(ts) - t0) % (t1 - t0)
        rows = [path.fn(float(t), e) for t in ts]
        A, C = {}, {}
        for g in rows[0]:
            A[g] = np.unwrap(np.array([r[g][0] for r in rows], float) * DEG) if path.kind != "loop" else np.array([r[g][0] for r in rows], float) * DEG
            C[g] = np.array([r[g][1] for r in rows], float)
        A["fix"], C["fix"] = np.zeros(len(ts)), np.zeros((len(ts), 2))
        for nm, (g, _, _) in self.body(e).items():
            if g not in A:
                raise ValueError(f"「{path.name}」 길에 무리 {g}({nm})의 자세가 없음")
        return A, C

    def groups(self, e):
        out = {}
        for nm, (g, _, _) in self.body(e).items():
            out.setdefault(g, []).append(nm)
        return out

    def hull(self, g, e):
        return np.concatenate([self.shape(nm, e).hull for nm in self.groups(e)[g]])

    @staticmethod
    def _go(A, C, g, pts):
        """점들이 한 걸음에 가는 거리(걸음, 점)"""
        co, si = np.cos(A[g])[:, None], np.sin(A[g])[:, None]
        x, y = co * pts[:, 0] - si * pts[:, 1] + C[g][:, :1], si * pts[:, 0] + co * pts[:, 1] + C[g][:, 1:]
        return np.hypot(np.diff(x, axis=0), np.diff(y, axis=0))

    def travel(self, path, e, A, C):
        """걸음마다 손이 간 거리(마지막 걸음은 다음 되풀이가 이어 받음: 0)"""
        n = len(A["fix"])
        if path.weight:
            return np.append(sum(abs(m) * np.abs(np.diff(A[g])) for g, m in path.weight.items()) / HAND, 0.0)
        if path.hand:
            d = np.array([self._go(A, C, g, np.array([p], float)).max(1) for g, p in path.hand])
        else:
            d = np.array([self._go(A, C, g, self.hull(g, e)).max(1) for g in A if g != "fix" and g in self.groups(e)] or [np.zeros(n - 1)])
        return np.append(d.max(0), 0.0)

    def times(self, path, e, step, a=None, b=None, ang=0.5):
        """몸이 가장 많이 가는 데서도 한 걸음에 step mm·ang 도를 안 넘게 고른 t 들"""
        t0, t1 = path.lim(e)
        a, b = t0 if a is None else a, (t0 + (1.5 if path.kind == "repeat" else 1.0) * (t1 - t0)) if b is None else b
        ts = np.linspace(a, b, 241)
        for _ in range(2):
            A, C = self.poses(path, e, ts)
            go = np.zeros(len(ts) - 1)
            for g in self.groups(e):
                if g != "fix":
                    go = np.maximum(go, np.maximum(self._go(A, C, g, self.hull(g, e)).max(1) / step, np.abs((np.diff(A[g]) + math.pi) % (2 * math.pi) - math.pi) / DEG / ang))
            s = np.concatenate([[0.0], np.cumsum(go + 1e-9 + go.sum() * 1e-4)])
            n = int(min(max(s[-1], 24), 12000)) + 1
            ts2 = np.interp(np.linspace(0, s[-1], n), s, ts)
            if len(ts) >= n / 2:
                break
            ts = np.interp(np.linspace(0, s[-1], 1500), s, ts)
        return ts2

    # ── 길이 제대로인가 ──
    def path_faults(self, path, e):
        """길의 잘못 목록(글). 빈 목록이면 괜찮음"""
        out, (t0, t1) = [], path.lim(e)
        P0 = path.fn(t0, e)
        if path.kind == "loop":
            P1 = path.fn(t1, e)
            for g in P0:
                far = max(self.shape(nm, e).far for nm in self.groups(e).get(g, [])) if g in self.groups(e) else 0.0
                da = abs((P1[g][0] - P0[g][0] + 180) % 360 - 180) * DEG * far + math.dist(P0[g][1], P1[g][1])
                if da > 0.05:
                    out.append(f"「{path.name}」 길이 처음 자리로 안 돌아옴({g} {da:.2f} mm): kind 를 repeat 로")
        ts = np.linspace(t0, t1, 2001)                                # 칸으로 끊긴 길: 거의 안 가는 걸음과 몰아서 가는 걸음이 섞임
        A, C = self.poses(path, e, ts)
        for g in self.groups(e):
            if g == "fix":
                continue
            d = self._go(A, C, g, self.hull(g, e)).max(1)
            if d.sum() < 0.5:
                continue
            w = 20
            m = np.convolve(d, np.ones(w) / w, "same")
            jump = (d > 6 * np.maximum(m, 1e-9) * 1.0) & (d > 0.02)
            if jump.sum() >= 8:
                out.append(f"「{path.name}」 길에서 {g} 가 칸으로 끊겨 움직임(한 번에 {d.max():.2f} mm, {int(jump.sum())}곳): 표를 이어지게 풀 것")
        if path.mates:
            deep, wide = path.mate_gap
            Bd = self.body(e)
            ts = np.linspace(t0, t1, 61)
            for a, b in path.mates:
                worst, far = 0.0, 0.0
                for t in ts:
                    ps = {**path.fn(float(t), e), "fix": (0.0, (0.0, 0.0))}
                    ga, gb = (shapely.affinity.translate(shapely.affinity.rotate(self.shape(nm, e).g, ps[Bd[nm][0]][0], origin=(0, 0)), *ps[Bd[nm][0]][1]) for nm in (a, b))
                    x = ga.intersection(gb)
                    if x.area > 1e-9:                                 # 파고든 깊이: 겹친 데를 다 지우는 데 드는 부풀림의 두 배
                        lo, hi = 0.0, 2.0
                        for _ in range(9):
                            m = (lo + hi) / 2
                            lo, hi = (m, hi) if not x.buffer(-m).is_empty else (lo, m)
                        worst = max(worst, 2 * lo)
                    far = max(far, ga.distance(gb))
                if worst > deep:
                    out.append(f"「{path.name}」 윤곽 {e:+.1f} 에서 {a}~{b} 가 {worst:.2f} mm 파고듦: 그 치수의 진짜 길로 풀 것")
                if far > wide:
                    out.append(f"「{path.name}」 윤곽 {e:+.1f} 에서 {a}~{b} 가 {far:.2f} mm 까지 떨어짐: 정말 닿아 움직이는 길인지")
        return out

    def faults(self):
        """셈을 믿을 수 없게 하는 잘못 목록: 놀음을 안 줌, 오차마다 같은 길, 끊긴 길, 손으로 미는 길이 없는 무게 길"""
        out, moving, bad = [], set(), 1e-6
        for p in [q for p in self.paths for q in p.some()]:
            ts = {e: np.linspace(*p.lim(e), 61) for e in self.errors}
            P = {e: self.poses(p, e, ts[e]) for e in self.errors}
            for g in self.groups(0.0):
                if g != "fix" and self._go(*P[0.0], g, self.hull(g, 0.0)).max() > 1e-6:
                    moving.add(g)
            same = all(np.abs(P[e][0][g] - P[0.0][0][g]).max() < bad and np.abs(P[e][1][g] - P[0.0][1][g]).max() < bad for e in self.errors for g in P[0.0][0])
            if same and not p.same:
                out.append(f"「{p.name}」 길이 뽑기 오차에 안 바뀜: 오차마다 실제로 물리는 길을 풀거나, 안 매이는 까닭을 same 에 적을 것")
            if p.weight and not any(not q.weight and any(np.ptp(self.poses(q, 0.0, np.linspace(*q.lim(0.0), 61))[0][g]) > 1e-3 for g in p.weight) for h in self.paths for q in h.some()):
                out.append(f"「{p.name}」 무게로만 닫히는 길인데 같은 것을 손으로 움직이는 길이 없음")
            for e in self.errors:
                out += self.path_faults(p, e)
        B = self.body(0.0)
        for g in sorted(moving):
            if g not in self.no_play and not all(self._key(nm) is not None for nm in self.groups(0.0)[g]):
                out.append(f"무리 {g} 의 놀음이 없음: plays 에 끝 자리를 주거나 no_play 에 까닭을 적을 것")
        out += [f"없는 몸을 뺌: {'~'.join(k)}" for k in self.skip if not all(nm in B for nm in k)]
        return list(dict.fromkeys(out))

    # ── 놀음 ──
    def _key(self, nm):
        """몸 이름, 무리, 무리들의 묶음(함께 밀리는 것) 차례로 놀음을 찾음"""
        g = self.body(0.0)[nm][0]
        return next((k for k in (nm, g) if k in self.plays), next((k for k in self.plays if isinstance(k, tuple) and (g in k or nm in k)), None))

    def _ends(self, nm, e):
        k = self._key(nm)
        q = self.plays[k] if k is not None else ()
        return [tuple(float(x) for x in v) for v in (q(e) if callable(q) else q)]

    def combos(self, a, b, e):
        """두 몸의 놀음을 함께 본 것 [(a 의 놀음, b 의 놀음)]. 옆으로만 놀면 두 몸 사이의 옮겨 간 차이만 값을 바꾸므로, 차이들의 볼록 껍질 꼭짓점과 그 반, 그리고 0. 각도 놀면 끝과 0 을 모두 짝지음(사이는 봉우리에서 다시 봄)"""
        z = (0.0, 0.0, 0.0)
        ea, eb = [z] + self._ends(a, e), [z] + self._ends(b, e)
        if isinstance(self._key(a), tuple) and self._key(a) == self._key(b):      # 한 덩어리로 함께 밀리는 두 무리
            return list(dict.fromkeys(zip(ea, eb)))
        if all(v[0] == 0.0 for v in ea + eb):
            D = {(round(q[1] - p[1], 4), round(q[2] - p[2], 4)): (p, q) for p in ea for q in eb}
            if len(D) > 3:
                h = MultiPoint(list(D)).convex_hull
                v = [tuple(np.round(c, 4)) for c in shapely.get_coordinates(h)]
                D = {k: D[k] for k in dict.fromkeys(v) if k in D}
            out = [(z, z)] + [w for w in D.values() if w != (z, z)]
            return out + [tuple(tuple(x / 2 for x in s) for s in w) for w in out[1:]]
        return list(dict.fromkeys(itertools.product(ea, eb)))

    # ── 한 짝 ──
    def _rel(self, a, b, e, A, C, play):
        ga, gb = self.body(e)[a][0], self.body(e)[b][0]
        (pa, xa, ya), (pb, xb, yb) = play
        return Rel(A[ga] + pa * DEG, C[ga] + np.array([xa, ya]), A[gb] + pb * DEG, C[gb] + np.array([xb, yb]))

    def _cover(self, a, b, e, A, C, play):
        """규칙의 「가림」: 두 몸 가운데 낮은 앞면보다 앞으로 나온 다른 몸들"""
        B = self.body(e)
        tip = min(B[a][2], B[b][2])
        obs = [o for o in B if o not in (a, b) and B[o][2] >= tip]
        Rs = {o: self._rel(a, o, e, A, C, (play[0], (0.0, 0.0, 0.0))) for o in obs}

        def cover(back, p, nrm, big, half, k):
            c = np.asarray(p) + big / 2 * np.asarray(nrm)
            cc, ok = np.broadcast_to(c, (len(back), 2)), self.shape(a, e).dist(c[None])[0] >= big / 2 - 0.3
            ok = np.full(len(back), ok) & (self.shape(b, e).dist(self._R.to_b(back, cc)) >= big / 2)
            for o in obs:
                if ok.any():
                    i = np.nonzero(ok)[0]
                    ok[i] = self.shape(o, e).dist(Rs[o].to_b(back[i], cc[i])) >= big / 2 - 0.3
            c12 = np.asarray(p) + half * np.asarray(nrm)
            over = any(B[o][0] not in (B[a][0], B[b][0]) and frozenset((a, o)) not in self.skip and frozenset((o, b)) not in self.skip and self.shape(o, e).dist(Rs[o].to_b(np.array([k]), c12[None]))[0] < half - 0.3 for o in obs)
            return bool(ok.any()), over
        return cover

    def _scan(self, path, e, ts, a, b, fing, play, rules, A=None, C=None, ds=None, zone=None, h=(STEP_P, FINE_P), cyclic=False):
        """한 짝을 두 몸을 바꿔 두 번. zone: (손가락 가운데 a 좌표, 자세 번호, 반지름): 봉우리 둘레만 볼 때"""
        if A is None:
            A, C = self.poses(path, e, ts)
            ds = self.travel(path, e, A, C)
        dirs, hits, cut = ((1,) if path.kind == "oneway" else (1, -1)), [], []
        for x, y, pl in ((a, b, play), (b, a, play[::-1])):
            R, sx, sy = self._rel(x, y, e, A, C, pl), self.shape(x, e), self.shape(y, e)
            reach = max(float((np.hypot(np.diff(R.t[:, 0]), np.diff(R.t[:, 1])) + np.abs(np.diff(R.f)) * sx.far).max(initial=0.0)), 0.0)
            if reach < 1e-9:
                continue
            self._R = R
            cv = self._cover(x, y, e, A, C, pl) if rules else None
            small = FINGERS[fing][1]
            P, N = sx.rim(h[1], small)
            fit = sx.fits(h[1], FINGERS[fing])
            if zone is not None:
                c, k, r = zone
                c = np.asarray(c) if x == a else self._rel(a, b, e, A, C, play).to_b(np.array([k]), np.asarray(c)[None])[0]
                J = np.nonzero((np.hypot(*(P + small / 2 * N - c).T) < r) & fit)[0]
                got, ct, _, _ = _nip(sx, sy, R, ds, cyclic, dirs, FINGERS[fing], P[J], N[J], 1, 0.0, cover=cv)
            else:
                s = max(1, round(h[0] / h[1]))
                J = np.arange(0, len(P), s)
                J = J[fit[J]]
                got, ct, shut, strong = _nip(sx, sy, R, ds, cyclic, dirs, FINGERS[fing], P[J], N[J], 3, WATCH * PINCH_LIM, cover=cv)
                m, edge = len(P), np.nonzero(shut != np.roll(shut, -1))[0]        # 닫히는 점과 안 닫히는 점의 경계, 센 자리 둘레는 촘촘히
                J2 = {(J[i] + t) % m for i in edge for t in range(s + 1)} | {(J[i] + t) % m for i in strong[-4:] for t in range(-s, s + 1)}
                gate = np.nonzero(fit != np.roll(fit, -1))[0]         # 손가락이 붙을 수 있는 데의 끝
                J2 |= {(i + t) % m for i in gate for t in (0, 1)}
                J2 = np.array(sorted(i for i in J2 if fit[i]), int)
                if len(J2) and s > 1:
                    g2, c2, _, _ = _nip(sx, sy, R, ds, cyclic, dirs, FINGERS[fing], P[J2], N[J2], 3, WATCH * PINCH_LIM, cover=cv)
                    got, ct = got + g2, ct + c2
            for q in got + ct:
                q.update(pair=(x, y), t=float(ts[q["k"]]), tin=float(ts[q["k0"]]), play=play, e=e, path=path.name, fing=fing, base=(a, b),
                         c=tuple(np.array(q["p"]) + small / 2 * np.array(q["nrm"])))
                g, (_, dx, dy) = self.body(e)[x][0], pl[0]
                w, pp = A[g][q["k"]] + pl[0][0] * DEG, q["p"]
                q["at"] = (round(float(math.cos(w) * pp[0] - math.sin(w) * pp[1] + C[g][q["k"]][0] + dx), 1), round(float(math.sin(w) * pp[0] + math.cos(w) * pp[1] + C[g][q["k"]][1] + dy), 1))
                if rules:                                             # 입체로 확인할 때 쓸 것: 들어갈 때의 손가락 가운데(앞에서 본 자리), 두 몸의 낮은 앞면
                    j, B = q["k0"], self.body(e)
                    w, pp = A[g][j] + pl[0][0] * DEG, np.array(q["p"]) + FINGERS[fing][0] / 2 * np.array(q["nrm"])
                    q["center"] = (float(math.cos(w) * pp[0] - math.sin(w) * pp[1] + C[g][j][0] + dx), float(math.sin(w) * pp[0] + math.cos(w) * pp[1] + C[g][j][1] + dy))
                    q["tip"], q["d"], q["span"] = float(min(B[x][2], B[y][2])), FINGERS[fing][0], path.lim(e)[1] - path.lim(e)[0]
            hits += got
            cut += ct
        return hits, cut

    def _peak(self, path, e, spot, rules):
        """봉우리 둘레만 잘게(몸 0.03 mm 와 0.05 도 걸음, 점 0.03 mm). 걸음을 반씩 줄여 값이 2퍼센트 안에서 멈출 때까지. (자리, 멈췄나)"""
        a, b = spot["base"]
        t0, t1 = path.lim(e)
        T = t1 - t0
        lo, hi = min(spot["t"], spot["tin"]), max(spot["t"], spot["tin"])
        if path.kind == "loop" and hi - lo > T / 2:                   # 이음 자리를 걸친 끼임
            lo, hi = hi - T, lo
        pad = 0.15 * (hi - lo) + T * 0.004
        lo, hi = lo - pad, hi + pad
        if path.kind in ("swing", "oneway"):
            lo, hi = max(lo, t0), min(hi, t1)
        elif path.kind == "repeat":
            lo, hi = max(lo, t0), min(hi, t0 + 1.5 * T)
        last, cur, done = None, spot, False
        for i in range(4):
            f = 0.5 ** i
            ts = self.times(path, e, FINE_T * f, lo, hi, FINE_A * f)
            tk = cur["t"] + (T if path.kind == "loop" and cur["t"] < lo else -T if path.kind == "loop" and cur["t"] > hi else 0.0)
            k = int(np.abs(ts - tk).argmin())
            x = np.array(cur["c"])
            if cur["pair"][0] != a:                                   # 손가락 가운데를 늘 a 의 좌표로
                A, C = self.poses(path, e, ts[k:k + 1])
                x = self._rel(b, a, e, A, C, cur["play"][::-1]).to_b(np.array([0]), x[None])[0]
            got, _ = self._scan(path, e, ts, a, b, spot["fing"], cur["play"], rules, zone=(x, k, 1.6 if i == 0 else 0.8), h=(FINE_Q, FINE_Q if i < 2 else FINE_Q / 2))
            if not got:
                return (cur, last is not None and abs(cur["F"]) <= WATCH * PINCH_LIM)
            new = max(got, key=lambda q: q["F"])
            if last is not None and abs(new["F"] - last) <= 0.02 * max(new["F"], last):
                done = True
            last, cur = new["F"], (new if new["F"] >= cur["F"] or i else new)
            if done or new["F"] < WATCH * PINCH_LIM:                  # 한도에서 먼 값은 한 번 좁힌 것으로 넉넉함
                done = True
                break
        return cur, done

    def units(self):
        """나눠 돌릴 일 [(길 번호, e, 손가락, 짝)]"""
        out = []
        for i, e, f in itertools.product(range(len(self.paths)), self.errors, self.fingers):
            B = self.body(e)
            for a, b in itertools.combinations(B, 2):
                if B[a][0] != B[b][0] and frozenset((a, b)) not in self.skip:
                    out.append((i, e, f, a, b))
        return out

    def _setup(self, p, e):
        """길의 자세들과 손이 간 거리(기억해 두고 다시 씀)"""
        key = p.name, e
        if key not in self._memo:
            if len(self._memo) > 300:
                self._memo.clear()
            ts = self.times(p, e, STEP_T)
            if p.kind == "loop":
                ts = ts[:-1]
            A, C = self.poses(p, e, ts)
            ds = self.travel(p, e, A, C)
            if p.kind == "loop":                                      # 마지막 자세에서 처음 자세로 가는 걸음의 손 거리
                ds = self.travel(p, e, *self.poses(p, e, np.append(ts, ts[0] + p.lim(e)[1] - p.lim(e)[0])))[:-1]
            self._memo[key] = ts, A, C, ds
        return self._memo[key]

    def _look(self, p, e, a, b, f, ways, rules):
        """한 짝을 놀음마다 훑음(좁히기 전)"""
        ts, A, C, ds = self._setup(p, e)
        got, cut = [], []
        R = self._rel(a, b, e, A, C, ways[0])                         # 어떤 놀음에서도 손가락 굵기보다 멀면 볼 것 없음
        if np.ptp(R.f) * max(self.shape(a, e).far, 1.0) + np.ptp(R.t, axis=0).max() < 1e-6:
            return [], []                                             # 서로 안 움직이는 짝
        slack = max(math.hypot(w[1][1] - w[0][1], w[1][2] - w[0][2]) + (abs(w[0][0]) * self.shape(a, e).far + abs(w[1][0]) * (self.shape(b, e).far + float(np.hypot(*(C[self.body(e)[a][0]] - C[self.body(e)[b][0]]).T).max()))) * DEG for w in ways)
        q = R.to_b(np.arange(len(ts))[:, None], self.shape(a, e).rim(2.0, 12.0)[0][None])
        if float(self.shape(b, e).rough(q[..., 0], q[..., 1]).min()) - 1.4 - slack > FINGERS[f][1]:
            return [], []
        for w in ways:
            g, c = self._scan(p, e, ts, a, b, f, w, rules, A, C, ds, cyclic=p.kind == "loop")
            got, cut = got + g, cut + c
        return sorted(got, key=lambda q: -q["F"]), cut

    def _pair(self, p, e, a, b, f, ways, rules):
        """한 짝을 훑고 센 자리를 좁힘: ([(자리, 멈췄나)], 뺀 자리)"""
        got, cut = self._look(p, e, a, b, f, ways, rules)
        fine, seen, T = [], [], abs(p.lim(e)[1] - p.lim(e)[0])
        for q in got:
            if fine and q["F"] < max(WATCH * PINCH_LIM, 0.75 * fine[0][0]["F"]) or len(fine) >= 5:
                break
            if any(math.dist(q["c"], o["c"]) < 2.0 and q["pair"] == o["pair"] and abs(q["t"] - o["t"]) < 0.02 * T and q["F"] < o["F"] * 0.97 for o in seen):
                continue                                              # 같은 자리의 더 약한 놀음
            seen.append(q)
            fine.append(self._peak(p, e, q, rules))
        if fine:                                                      # 가장 센 자리에서 놀음의 사이(반씩)도
            best, _ = max(fine, key=lambda q: q[0]["F"])
            if best["F"] > 0.75 * PINCH_LIM and any(any(v) for v in (*best["play"][0:2],)):
                for sa, sb in ((0.5, 0.5), (0.75, 0.75)) if not (any(best["play"][0]) and any(best["play"][1])) else ((0.5, 1.0), (1.0, 0.5), (0.5, 0.5), (0.75, 0.75)):
                    w = (tuple(sa * v for v in best["play"][0]), tuple(sb * v for v in best["play"][1]))
                    fine.append(self._peak(p, e, {**best, "play": w}, rules))
        return fine, cut

    def _sure(self, over, most=400):
        """뺀 자리마다 confirm 을 부름(같은 길에서 가운데가 0.5 mm, 자세가 1퍼센트 안에 있는 것은 한 번만). 자리가 most 보다 많으면 다 못 본 것이니 거짓"""
        if not over or self.confirm is None:
            return [not over]
        done = []
        for c in sorted(over, key=lambda c: -c["F"]):
            T = 0.01 * max(abs(c["span"]), 1e-9)
            if any(d["path"] == c["path"] and d["e"] == c["e"] and math.dist(d["center"], c["center"]) < 0.5 and abs(d["tin"] - c["tin"]) < T for d in done):
                continue
            if len(done) >= most or not self.confirm(c):
                return [False]
            done.append(c)
        return [True]

    def run(self, part=0, of=1):
        """part 번째 몫을 셈(of 로 나눔). 번호 파일의 JOBS 에 넣기 좋게 pickle 되는 dict 를 돌려줌. 다 모아 merge 로"""
        top, cuts, bad, looked = {}, {}, [], 0
        self._memo = {}
        for n, (i, e, f, a, b) in enumerate(self.units()):
            if n % of != part:
                continue
            p, ways = self.paths[i], self.combos(a, b, e)
            looked += len(ways)

            def go(rules):
                if p.hold is None:                                    # noqa: B023
                    return self._pair(p, e, a, b, f, ways, rules)     # noqa: B023
                s0, s1, m, _ = p.hold                                 # noqa: B023
                cuts_, V = [], {}

                def v(s):
                    s = round(float(s), 5)
                    if s not in V:
                        g, c = self._look(p.at(s), e, a, b, f, ways, rules)      # noqa: B023
                        V[s] = max((q["F"] for q in g), default=0.0)
                        cuts_.extend(c)
                    return V[s]
                S, h = np.linspace(s0, s1, m + 1), (s1 - s0) / m
                for s in S:
                    v(s)
                for _ in range(4):
                    h /= 2
                    k = sorted(V)
                    k = [s for j, s in enumerate(k) if V[s] >= max(V[k[max(j - 1, 0)]], V[k[min(j + 1, len(k) - 1)]])]
                    for s in sorted(k, key=lambda s: -V[s])[:3]:
                        if V[s] > WATCH * PINCH_LIM:
                            for x in (s - h, s + h):
                                if s0 <= x <= s1:
                                    v(x)
                best = sorted(V, key=lambda s: -V[s])[:2]
                got = [self._pair(p.at(s), e, a, b, f, ways, rules) for s in best if V[s] > 0]      # noqa: B023
                return [q for g, _ in got for q in g], cuts_
            fine, _ = go(False)
            if not fine:
                continue
            q, ok = max(fine, key=lambda q: q[0]["F"])
            ok = all(o for s, o in fine if s["F"] > 0.9 * q["F"])
            rec = dict(strict=q, ok=ok, F=q["F"], spot=q)
            if self.rules and q["F"] >= PINCH_LIM:
                fine2, cut = go(True)
                s, ok2 = max(fine2, key=lambda q: q[0]["F"]) if fine2 else (dict(q, F=0.0), True)
                rec.update(F=s["F"], spot=s, ok=ok2)
                over = [c for c in cut if c["F"] >= PINCH_LIM]
                sure = self._sure(over)
                key = tuple(sorted((a, b))), f
                old = cuts.get(key, dict(n=0, F=0.0, sure=True))
                w = max(over, key=lambda c: c["F"], default=None)
                cuts[key] = dict(n=old["n"] + len(over), F=max(old["F"], w["F"] if w else 0.0), sure=old["sure"] and all(sure), spot=w if w and w["F"] > old["F"] else old.get("spot"))
            if not rec["ok"]:
                bad.append((rec["spot"]["pair"], p.name, e, f, rec["F"]))
            key = tuple(sorted((a, b))), f, e
            if key not in top or rec["F"] > top[key]["F"]:
                top[key] = {**rec, "strictF": max(q["F"], top.get(key, {}).get("strictF", 0.0))}
            else:
                top[key]["strictF"] = max(top[key]["strictF"], q["F"])
        return dict(top=top, cuts=cuts, bad=bad, looked=looked, faults=self.faults() if part == 0 else [])

    def merge(self, parts):
        """run 의 몫들을 합쳐 판정: dict(ok, F16, F10, rows 센 차례의 표, cuts 뺀 자리, faults, bad 안 멈춘 값, text 검사 글)"""
        top, cuts, bad, looked, faults = {}, {}, [], 0, []
        for r in parts:
            for k, v in r["top"].items():
                if k not in top or v["F"] > top[k]["F"]:
                    top[k] = {**v, "strictF": max(v["strictF"], top.get(k, v)["strictF"])}
                else:
                    top[k]["strictF"] = max(v["strictF"], top[k]["strictF"])
            for k, v in r["cuts"].items():
                o = cuts.get(k)
                cuts[k] = v if o is None else dict(n=o["n"] + v["n"], F=max(o["F"], v["F"]), sure=o["sure"] and v["sure"], spot=(v if v["F"] > o["F"] else o)["spot"])
            bad, looked, faults = bad + r["bad"], looked + r["looked"], faults + r["faults"]
        rows = sorted((dict(pair=k[0], fing=k[1], e=k[2], F=v["F"], strict=v["strictF"], ang=v["spot"]["ang"], at=v["spot"]["at"], path=v["spot"]["path"], t=v["spot"]["t"], play=v["spot"]["play"], amin=v["spot"]["amin"], ok=v["ok"]) for k, v in top.items()), key=lambda r: -r["F"])
        best = lambda f, key="F", e=None: max((r[key] for r in rows if r["fing"] == f and e in (None, r["e"])), default=0.0)      # noqa: E731
        far = [b for b in bad if b[4] > 0.9 * PINCH_LIM]
        ok = not faults and not far and best("16") < PINCH_LIM and best("10") < PINCH_LIM and all(c["sure"] for c in cuts.values())
        res = dict(ok=ok, F16=best("16"), F10=best("10"), strict16=best("16", "strict"), strict10=best("10", "strict"), rows=rows, cuts=cuts, faults=faults, bad=bad, looked=looked)
        res["text"] = self.say(res)
        return res

    def say(self, r):
        """검사 글 한 줄"""
        nm = {0.0: "그린 대로", 0.3: "둘레로 0.3 mm 클 때", -0.3: "0.3 mm 작을 때"}

        def one(f, e):
            q = next((x for x in r["rows"] if x["fing"] == f and x["e"] == e), None)
            if q is None:
                return f"{nm.get(e, e)} 끼는 자리 없음"
            pl = "" if not any(any(v) for v in q["play"]) else ", 놀음 " + "·".join("(" + ", ".join(f"{x:.2f}" for x in v) + ")" for v in q["play"])
            return f"{nm.get(e, f'윤곽 {e:+g}')} {q['pair'][0]}~{q['pair'][1]} {q['F']:.1f} 뉴턴(벌어진 각 {q['ang']:.0f}도, {q['path']} {q['t']:.1f}{pl})"
        t = "지름 16: " + "; ".join(one("16", e) for e in self.errors) + ". 가는 손가락: " + "; ".join(one("10", e) for e in self.errors)
        t += f". 두 몸을 바꿔 두 번, 놀음 {r['looked']}가지, 센 자리는 몸 {FINE_T:g} mm·{FINE_A:g}도 걸음까지 좁히고 반씩 더 줄여 값이 멈추는지 봄"
        if r["cuts"]:
            t += ". 규칙으로 뺀 자리: " + "; ".join(f"{k[0][0]}~{k[0][1]} 지름 {k[1]} {c['n']}곳 가장 센 것 {c['F']:.1f} 뉴턴({c['spot']['why'] if c.get('spot') else ''}{'' if c['sure'] else ', 입체로 확인 안 됨'})" for k, c in r["cuts"].items())
        else:
            t += ". 뺀 자리 없음(제 몸의 좁은 홈 속이라 들어가는 지름의 손가락이 0.3 mm 넘게 걸려 못 붙는 점은 처음부터 안 봄)"
        if self.skip:
            t += ". 셈 안 한 짝: " + ", ".join(f"{'~'.join(sorted(k))}({v})" for k, v in self.skip.items())
        if self.no_play:
            t += ". 놀음을 안 본 것: " + ", ".join(f"{k}({v})" for k, v in self.no_play.items())
        why = [f"「{p.name}」 {p.same}" for p in self.paths if p.same]
        if why:
            t += ". 오차마다 같은 길: " + ", ".join(why)
        if r["faults"]:
            t += ". 셈의 잘못: " + "; ".join(r["faults"])
        if r["bad"]:
            t += ". 값이 안 멈춘 자리: " + "; ".join(f"{a[0]}~{a[1]} {F:.1f}" for a, _, _, _, F in r["bad"][:4])
        return t
