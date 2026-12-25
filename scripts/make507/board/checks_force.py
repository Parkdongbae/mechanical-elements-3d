# 507 출력만으로 만들기 — 손 힘과 잠김 공통 셈. checks.py 를 거쳐 부른다.
# 모든 접촉에 같은 마찰 mu. 잠기기 시작하는 마찰은 LOCK_NEED(0.847) 이상, 손 힘은 맨 끝에 1 N 짐을 달고 마찰 0.5 에서 HAND_LIM(6.67 N) 아래여야 한다.
# 길이 mm, 힘 N, 돌림힘 N mm, 각 도. 자리는 (x, y, z), z 가 앞.
import itertools
import math

import numpy as np

MUS = (0.2, 0.3, 0.5, 0.77)
LOCK_NEED = 0.77 * 1.1
HAND_LIM = 6.67
MU_TOP = 4.0                                          # 이보다 커도 안 잠기면 4 로 적음


def lp_min(c, A, b, itmax=600):
    """c x 가 가장 작은 x >= 0, A x = b(두 단계 심플렉스). (x, 값) / 풀 수 없으면 None / 끝없이 작아지면 (None, -inf)"""
    c, A, b = np.asarray(c, float), np.asarray(A, float), np.asarray(b, float)
    m, n = A.shape
    s = np.where(b < 0, -1.0, 1.0)
    A, b = np.hstack([A * s[:, None], np.eye(m)]), b * s
    basis = list(range(n, n + m))
    can = np.r_[np.ones(n, bool), np.zeros(m, bool)]

    def run(cost):
        for it in range(itmax):
            Bm = A[:, basis]
            x = np.linalg.solve(Bm, b)
            red = cost - np.linalg.solve(Bm.T, cost[basis]) @ A
            red[basis] = 0.0
            j = np.flatnonzero(can & (red < -1e-9))
            if not len(j):
                return x, "ok"
            j = j[np.argmin(red[j])] if it < 100 else j[0]            # 백 번 넘게 돌면 가장 앞 번호로(같은 데를 맴돌지 않게)
            d = np.linalg.solve(Bm, A[:, j])
            out = next((i for i in range(m) if basis[i] >= n and abs(x[i]) <= 1e-9 and abs(d[i]) > 1e-9), None)
            if out is None:
                e = np.flatnonzero(d > 1e-9)
                if not len(e):
                    return x, "inf"
                r = x[e] / d[e]
                e = e[r <= r.min() + 1e-10 * (1 + abs(r.min()))]
                out = int(e[np.argmin([basis[i] for i in e])])
            basis[out] = j
        raise RuntimeError("선형 계획이 안 멈춤")
    one = np.r_[np.zeros(n), np.ones(m)]
    x, _ = run(one)
    if one[basis] @ x > 1e-7 * (1 + np.linalg.norm(b)):
        return None
    x, st = run(np.r_[c, np.zeros(m)])
    if st == "inf":
        return None, -math.inf
    v = np.zeros(n + m)
    v[basis] = np.maximum(x, 0.0)
    return v[:n], float(c @ v[:n])


def pushes(mid, end, d, n=8, tilt=15.0):
    """손이 미는 경우들 {이름: (자리, 방향)}: 손잡이 가운데(mid)와 끝(end)에서 곧게(d)와 둘레 n 쪽으로 tilt 도 비스듬히"""
    d = np.asarray(d, float) / np.linalg.norm(d)
    u = np.cross(d, (0.0, 0.0, 1.0) if abs(d[2]) < 0.9 else (1.0, 0.0, 0.0))
    u = u / np.linalg.norm(u)
    v, out = np.cross(d, u), {}
    for nm, p in (("가운데", mid), ("끝", end)):
        out[f"{nm} 곧게"] = (np.asarray(p, float), d)
        for k in range(n):
            a, t = 2 * math.pi * k / n, math.radians(tilt)
            out[f"{nm} {360 * k // n}도 쪽으로 {tilt:g}도"] = (np.asarray(p, float), math.cos(t) * d + math.sin(t) * (math.cos(a) * u + math.sin(a) * v))
    return out


def first_lock(ok, top=MU_TOP, step=0.05):
    """ok(mu) 가 처음으로 거짓이 되는 마찰. 작은 쪽부터 step 씩 올라가며 찾고(중간에 잠겼다 풀리는 것도 놓치지 않음) 그 사이를 반씩 좁힘"""
    a = 0.0
    if not ok(1e-6):
        return 0.0
    for m in np.arange(step, top + 1e-9, step):
        if not ok(float(m)):
            lo, hi = a, float(m)
            for _ in range(14):
                q = (lo + hi) / 2
                lo, hi = (q, hi) if ok(q) else (lo, q)
            return lo
        a = float(m)
    return top


# ═════════════════ 축 둘레로 도는 부품 ═════════════════
class Journal:
    """두 높이 구간에서 버티는 축·기둥(z 축이 도는 축, 원점이 가운데).
    z1, z2: 뒤와 앞 버팀의 높이 구간 (뒤끝, 앞끝). r: 두 자리의 반지름. front, back: 앞으로·뒤로 미는 힘을 받는 마찰 반지름."""

    def __init__(self, z1, z2, r, front, back):
        self.z1, self.z2, self.r, self.front, self.back = z1, z2, r, front, back

    def react(self, loads):
        """loads [(힘, 자리)] 를 버티는 힘: 높이를 골라 가며 [(뒤 버팀 힘, 앞 버팀 힘, 뒤 높이, 앞 높이, 앞뒤 힘)]. 첫째가 가장 뒤와 가장 앞"""
        out, F = [], np.sum([f for f, _ in loads], axis=0)
        for a, b in ((self.z1[0], self.z2[1]), (self.z1[1], self.z2[1]), (self.z1[0], self.z2[0]), (self.z1[1], self.z2[0])):
            M = np.sum([np.cross((p[0], p[1], p[2] - a), f) for f, p in loads], axis=0)
            r2 = np.array([-M[1], M[0]]) / (b - a)
            out.append((-F[:2] - r2, r2, a, b, float(F[2])))
        return out

    def drag(self, loads, e=0.0):
        """마찰 1 일 때 마찰의 돌림힘 N mm(마찰 mu 면 mu 배). 버팀 힘이 서로 반대쪽이면 두 끝에서만, 같은 쪽이면 가장 나쁜 자리로. e: 구멍이 큰 양"""
        return self._drag(np.array([(*a, *b, z) for a, b, _, _, z in self.react(loads)]) if loads else np.zeros((4, 5)), e)

    def _drag(self, q, e):
        """q: 높이 짝마다 (뒤 버팀 힘 둘, 앞 버팀 힘 둘, 앞뒤 힘). 짐에 곧게 비례하므로 짐마다 따로 구해 더해도 됨"""
        best = 0.0
        for i, (ax, ay, bx, by, z) in enumerate(q.tolist()):
            if i == 0 or ax * bx + ay * by > 0:
                best = max(best, math.hypot(ax, ay) * (self.r[0] + e) + math.hypot(bx, by) * (self.r[1] + e) + abs(z) * (self.front if z > 0 else self.back))
        return best


def spin(p, f):
    """힘 f 가 자리 p 에서 z 축을 돌리는 힘 N mm"""
    return float(p[0] * f[1] - p[1] * f[0])


def turn_lock(J, hands, errors=(0.0, 0.3)):
    """hands(pushes 의 꼴)로 돌릴 때 잠기기 시작하는 마찰: {이름: 값}(구멍 오차 errors 가운데 가장 작은 것). 짐 없이 손 힘만으로 잠기는 한도"""
    return {nm: min(min(abs(spin(p, f)) / max(J.drag([(f, p)], e), 1e-12) for e in errors), MU_TOP) for nm, (p, f) in hands.items()}


def turn_need(J, mu, hands, loads=(), torque=0.0, e=0.3):
    """짐 loads [(힘, 자리)](끝의 1 N, 무게, 이웃 부품이 되미는 힘)와 돌림힘 torque N mm 를 이기고 천천히 돌리는 손 힘 N: {이름: 값}. 잠기면 inf.
    짐이 돕는 쪽이어도 도움은 세지 않음(되돌릴 때를 봄)"""
    row = lambda ls: np.array([(*a, *b, z) for a, b, _, _, z in J.react(ls)])      # noqa: E731
    out, still, back = {}, row(loads) if loads else 0.0, torque + sum(abs(spin(q, g)) for g, q in loads)
    for nm, (p, f) in hands.items():
        t, one = abs(spin(p, f)), row([(f, p)])
        ok = lambda H: H * t >= back + mu * J._drag(still + H * one, e)       # noqa: E731,B023
        out[nm] = _least(ok)
    return out


def _least(ok, top=1e3):
    hi = 1.0
    while not ok(hi):
        hi *= 1.5
        if hi > top:
            return math.inf
    lo = 0.0
    for _ in range(30):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if ok(m) else (m, hi)
    return hi


# ═════════════════ 접촉 목록으로(미끄러지는 것, 아무 꼴이나) ═════════════════
class Contacts:
    """한 부품이 둘레와 닿을 수 있는 자리 전체와 움직임.
    points: [(자리, 부품을 미는 법선, 틈)]. 닿을 수 있는 네 귀퉁이를 다 넣을 것(양쪽 면, 앞뒤 면, 위아래 끝).
    turn, slide: 부품의 움직임(도는 벡터 라디안, 옮기는 벡터 mm; 원점 기준). 곧게 미끄러지면 turn = (0, 0, 0).
    load: (힘, 자리) 움직임을 막는 짐의 모양(크기 1). 이 짐을 얼마나 이기나로 셈.
    틈이 있는 부품은 힘이 미는 쪽으로 틈만큼 가서 멈추므로, 닿는 자리는 (틈 곱하기 누르는 힘)의 합이 가장 작은 묶음"""

    def __init__(self, points, load, turn=(0.0, 0.0, 0.0), slide=(0.0, 0.0, 0.0)):
        self.P = np.array([p for p, _, _ in points], float)
        self.N = np.array([n for _, n, _ in points], float)
        self.N /= np.linalg.norm(self.N, axis=1)[:, None]
        self.G = np.array([max(g, 0.0) for _, _, g in points], float)
        self.w, self.v = np.array(turn, float), np.array(slide, float)
        q = self.v + np.cross(self.w, self.P)
        q = q - (q * self.N).sum(1)[:, None] * self.N
        self.T = q / np.maximum(np.linalg.norm(q, axis=1), 1e-12)[:, None]
        self.load, self.o = load, self.P.mean(0)
        self.s = 1.0 / max(np.ptp(self.P, axis=0).max(), 1.0)
        if self.power(load) >= 0:
            raise ValueError("짐이 움직임을 막는 쪽이 아님")

    def power(self, q):
        """힘 (F, 자리)이 움직임에 하는 일"""
        return float(np.dot(q[0], self.v + np.cross(self.w, q[1])))

    def wrench(self, F, p):
        return np.concatenate([np.asarray(F, float), np.cross(np.asarray(p, float) - self.o, F) * self.s])

    def spare(self, mu, loads):
        """loads [(힘, 자리)] 로 움직일 때 load 를 몇 배까지 더 이길 수 있나(빼기면 안 움직임)"""
        F = self.N - mu * self.T
        A = np.concatenate([F, np.cross(self.P - self.o, F) * self.s], 1).T
        w = self.wrench(*self.load)
        b = -sum(self.wrench(f, p) for f, p in loads)
        q = lp_min(np.r_[self.G + 1e-6, 0.0, 0.0], np.column_stack([A, w, -w]), b)
        if q is None or q[0] is None:
            return -math.inf                                          # 어느 자리에서도 평형이 안 됨: 잠긴 것으로(접촉 자리가 빠졌는지도 볼 것)
        return float(q[0][-2] - q[0][-1])

    def lock(self, hands, step=0.05):
        """손 힘만으로 움직일 때 잠기기 시작하는 마찰 {이름: 값}"""
        return {nm: first_lock(lambda m: self.spare(m, [(f, p)]) > 0, step=step) for nm, (p, f) in hands.items()}      # noqa: B023

    def need(self, mu, hands, loads=()):
        """짐 loads 를 이기고 천천히 움직이는 손 힘 N {이름: 값}. 잠기면 inf"""
        return {nm: _least(lambda H: self.spare(mu, [*loads, (H * np.asarray(f), p)]) >= 0) for nm, (p, f) in hands.items()}      # noqa: B023


# ═════════════════ 두 홈 사이에 낀 것(멈춘 채 버티는 평형) ═════════════════
def nnls(A, b, it=300):
    """음이 아닌 x 로 A x = b 를 가장 가깝게(로슨과 핸슨). (x, 남은 차이)"""
    n = A.shape[1]
    P, x, w = np.zeros(n, bool), np.zeros(n), A.T @ b
    for _ in range(it):
        if P.all() or w[~P].max(initial=-1) <= 1e-9:
            break
        P[np.argmax(np.where(P, -np.inf, w))] = True
        while True:
            s = np.zeros(n)
            s[P] = np.linalg.lstsq(A[:, P], b, rcond=None)[0]
            if s[P].min() > 1e-12:
                break
            q = P & (s <= 1e-12)
            x = x + (x[q] / (x[q] - s[q] + 1e-300)).min() * (s - x)
            P &= x > 1e-11
            if not P.any():
                break
        x = np.where(P, s, 0) if P.any() else x * 0
        w = A.T @ (b - A @ x)
    return x, float(np.linalg.norm(A @ x - b))


def jams(sets, mu, push, k=16):
    """어느 한 자세에서라도 손이 push (힘, 자리)로 밀어도 버티는 평형이 있는가(있으면 잠김).
    sets: 자세마다 그때 함께 닿는 자리들 [[(자리, 법선), ...], ...]. 틈이 있으면 마주 보는 두 면이 함께 닿은 자세를 넣지 말 것"""
    for pts in sets:
        o = np.mean([p for p, _ in pts], axis=0)
        cols = []
        for p, n in pts:
            n = np.asarray(n, float) / np.linalg.norm(n)
            u = np.cross(n, (0.0, 0.0, 1.0) if abs(n[2]) < 0.9 else (1.0, 0.0, 0.0))
            u = u / np.linalg.norm(u)
            v = np.cross(n, u)
            for t in 2 * math.pi * np.arange(k) / k:                  # 마찰 원뿔을 밖에서 감싸는 뿔(더 잘 잠기는 쪽)
                f = n + mu / math.cos(math.pi / k) * (math.cos(t) * u + math.sin(t) * v)
                cols.append(np.concatenate([f, np.cross(np.asarray(p, float) - o, f) * 0.1]))
        F, p = np.asarray(push[0], float), np.asarray(push[1], float)
        if nnls(np.array(cols).T, -np.concatenate([F, np.cross(p - o, F) * 0.1]))[1] < 1e-6 * max(1.0, np.linalg.norm(F)):
            return True
    return False


# ═════════════════ 검사 글 ═════════════════
def lock_row(table, name="안 끼임"):
    """table {움직이는 것: {경우: 값}} → (이름, 맞나, 글)"""
    low = {k: min(v.items(), key=lambda q: q[1]) for k, v in table.items()}
    return f"{name}: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(손잡이 끝을 15도 비스듬히 밀어도)", min(v for _, v in low.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}({c})" for k, (c, v) in low.items()) + ". 모든 닿는 자리에 같은 마찰"


def hand_row(table, name="손 힘"):
    """table {움직이는 것: {마찰: {경우: 값}}}(마찰 0.5 가 꼭 있어야 함) → (이름, 맞나, 글)"""
    bad = [k for k, t in table.items() if 0.5 not in t]
    if bad:
        raise ValueError(f"마찰 0.5 가 빠짐: {bad}")
    ok = all(max(t[0.5].values()) <= HAND_LIM for t in table.values())
    txt = "; ".join(f"{k} " + ", ".join(f"마찰 {m:g} 에서 {max(v.values()):.1f}" for m, v in t.items()) for k, t in table.items())
    return f"{name}: 맨 끝에 1 뉴턴 짐을 달고 마찰 0.5 여도 {HAND_LIM} 뉴턴 아래(10 뉴턴의 1.5배 여유), 손잡이 끝을 15도 비스듬히 밀어도", ok, "가장 나쁘게 밀 때 " + txt + " 뉴턴"


SLANTS = tuple(itertools.product(("가운데", "끝"), (0.0, 15.0)))
