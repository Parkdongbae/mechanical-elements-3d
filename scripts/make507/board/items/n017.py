# 017 스페인 바턴 (2) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m017.ts, 설계표 docs/mm507-sheets/017.md 를 참고.
# 줄 P(뒤판 걸이 → 움직도르래 M 밑 → 고정 도르래 A 위 → 움직도르래 B 의 핀)와 줄 Q(M 윗 핀 → B 위 → 자유 끝 = 당김 통).
# 당김 통(동전)을 아래로 당기면 M 에 매단 짐 통(동전 6개)이 약 4.4 배 짧은 거리만큼 올라와요. 힘은 줄고 당기는 거리는 늘어요.
# 사서 쓰는 것: 꼬치, 가는 끈(지름 1.5 mm 안팎) 3줄, 100원 동전.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 는 이 파일 안에서 '뒤판 앞면 = 0, 앞으로 +'(조립 좌표).
# 도르래 M·B 는 줄에 매달려 자유롭게 움직이므로, 줄 길이와 무게로 자리가 정해져요(수치는 check() 의 평형 계산).
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 17
NAME = "스페인 바턴 (2)"
MODEL = "m017"

# ═════════════════ 치수 ═════════════════
HOLE_A = "O14"                   # 고정 도르래 A 의 축 구멍 (40, 150). 3D 모델 (5, 127.5) 를 줄 모양에 맞춰 옮김
HOLE_PEG = "F15"                 # 줄 P 를 매는 걸이 꼬치 (−50, 160). 3D 모델의 들보 고리 자리
AX, AY = K.hole(HOLE_A)
PEG = K.hole(HOLE_PEG)

# 도르래(셋 같은 모양: A 고정, M·B 움직)
R_O = 11.0                       # 바깥 반지름(Ø22. 3D 모델 Ø20)
R_B = 8.8                        # 홈 바닥 반지름(홈 깊이 2.2)
GW = 1.2                         # 홈 바닥 폭
W = 10.0                         # 두께(홈 입구 5.6, 날 2.2 + 2.2)
ROPE_D = 1.5                     # 끈 지름
RC = R_B - GW / 2 + (ROPE_D / 2) * math.sqrt(2)      # 끈 가운데가 도는 반지름 9.26

# 틀(움직도르래 뒤에 붙는 막대) — 끝마다 핀 꼬치 구멍
BAR_W = 12.0
BAR_T = 3.0
PIN_M = 15.5                     # M 틀: 가운데 구멍에서 위·아래 핀 구멍까지
PIN_B = 18.0                     # B 틀: 가운데 구멍에서 위 핀 구멍까지
LOOP = 10.0                      # M 아래 핀 가운데 → 짐 통 줄 구멍(끈 고리 길이)

# 앞뒤(z) 쌓기: 뒤판 앞면 = 0
Z_P = 11.0                       # 줄 P 가 지나는 높이(A·M 도르래 홈 가운데, 걸이 꼬치 가운데)
Z_Q = 19.0                       # 줄 Q·두 통의 높이(B 도르래 홈 가운데)
Z_BPIN = 16.5                    # B 핀에서 줄 P 가 매이는 높이
A_Z0 = 6.0                       # A 도르래 뒷면 (뒤 고리 4+2 mm 뒤에)
M_BAR = (2.5, 2.5 + BAR_T)       # M 틀 막대 앞뒤 범위
M_Z0 = 6.0                       # M 도르래 뒷면
B_BAR = (10.5, 10.5 + BAR_T)
B_Z0 = 14.0
BK = K.BOARD_T                   # 뒤판 두께 6 (z −6 ~ 0)

# 통(두레박): 458 과 같은 ㅠ 손잡이 통. 짐 통과 당김 통은 같은 모양
B_BOT = -26.0                    # 통 바닥(줄 구멍 기준)
B_RIM = -11.5
B_RO_TOP, B_RO_BOT = 15.0, 14.5
B_WALL = 2.0
B_FLOOR = 2.0
BAR_Z = 2.0
HUB_R = 4.2
EYE_R = 1.5
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42
N_LOAD = 6                       # 짐 통에 넣는 동전

# 꼬치 길이
SK_A, SK_PEG = 25, 25            # 뒤판 구멍에 꽂는 두 개(뒤판 뒷면 −6 에서)
SK_AXLE, SK_PIN_LONG, SK_PIN_B = 20, 25, 15
Z_RING_B = 0.5                   # 도르래와 앞 고리 사이 틈

DEG = math.pi / 180
G_PLA = 1.24
FILL = 0.55

# 줄 길이(평형 계산으로 정한 값 — 아래 design() 이 낸 수. check() 가 시작 자세를 다시 확인한다)
L_P = 275.10                     # 줄 P: 걸이 꼬치 가운데 → B 핀 가운데(줄이 지나는 길이)
L_Q = 84.45                      # 줄 Q: M 윗 핀 가운데 → 당김 통 줄 구멍(처음 자유 구간 17 mm 포함)
YF0 = 93.0                       # 처음 당김 통 줄 구멍 높이
YF_END = 55.0                    # 맨 아래까지 당긴 높이
M_FRAME_M = 4.5                  # 움직도르래 M(틀+도르래+꼬치) 무게 어림(g)
M_FRAME_B = 4.0                  # 움직도르래 B
M_LOOP = 0.3                     # 짐 통 끈 고리


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=96):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def prism_xz(g, y0, y1):
    return K.prism(g, 0.0, y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0))


def teardrop(cx, cy, r):
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def cyl(x, y, z0, z1, r, seg=40):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def vol(m):
    return float(m.volume())


def skewer_solid(x, y, z0, z1):
    return cyl(x, y, z0, z1, K.SKEWER_D / 2)


def ring_solid(x, y, z0, t):
    return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48)
            - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 48).translate((0.0, 0.0, -1.0))).translate((x, y, z0))


# ═════════════════ 도르래 ═════════════════
def pulley_print():
    """뒷면이 바닥(z = 0)으로 서서 뽑음. 축 구멍은 도는 구멍"""
    zm = W / 2
    run = R_O - R_B
    m = rev([(0, 0), (R_O, 0), (R_O, zm - GW / 2 - run), (R_B, zm - GW / 2), (R_B, zm + GW / 2), (R_O, zm + GW / 2 + run), (R_O, W), (0, W)], 160)
    return m - K.prism(K.turn_hole(), -1, W + 1)


def pulley_at(x, y, z0):
    return pulley_print().translate((x, y, z0))


def pulley_p():
    return pulley_print()


# ═════════════════ 틀 막대 ═════════════════
def frame_m_shape():
    g = LineString([(0, -PIN_M), (0, PIN_M)]).buffer(BAR_W / 2, 64)
    return g.difference(unary_union([K.fit_hole(0, 0), K.fit_hole(0, PIN_M), K.fit_hole(0, -PIN_M)]))


def frame_b_shape():
    g = LineString([(0, 0), (0, PIN_B)]).buffer(BAR_W / 2, 64)
    return g.difference(unary_union([K.fit_hole(0, 0), K.fit_hole(0, PIN_B)]))


def frame_m_p():
    return K.prism(frame_m_shape(), 0.0, BAR_T)


def frame_b_p():
    return K.prism(frame_b_shape(), 0.0, BAR_T)


# ═════════════════ 통(두레박) ═════════════════
def bucket_print():
    top = B_RIM - B_BOT
    outer = rev([(0, 0), (B_RO_BOT, 0), (B_RO_TOP, top), (0, top)])
    cav = rev([(0, B_FLOOR), (B_RO_BOT - B_WALL, B_FLOOR), (B_RO_TOP - B_WALL, top + 0.2), (0, top + 0.2)])
    barrel = outer - cav
    pz = -B_BOT
    legs = unary_union([box(sg * (B_RO_TOP - B_WALL), top - 0.4, sg * B_RO_TOP, pz - HUB_R + 0.4) for sg in (-1, 1)])
    bar2d = unary_union([legs, box(-B_RO_TOP, pz - HUB_R, B_RO_TOP, pz + 1.0), Point(0, pz).buffer(HUB_R, 64)])
    bar2d = bar2d.difference(teardrop(0, pz, EYE_R))
    return barrel + prism_xz(bar2d, -BAR_Z, BAR_Z)


def bucket_local(m):
    """뽑는 자세 → 줄 구멍이 원점인 서 있는 자세(앞뒤 = z)"""
    return m.translate((0, 0, B_BOT)).rotate((-90, 0, 0))


def bucket_p():
    return bucket_print()


# ═════════════════ 줄과 도르래의 기하(평면, 줄 가운데 선) ═════════════════
def _tan_in(X, c, r, s):
    """바깥 점 X → 원 c 에 닿는 접선. s=+1 반시계로 감김. (접점 각, 접점, 곧은 길이)"""
    d = (X[0] - c[0], X[1] - c[1])
    D = math.hypot(*d)
    al = math.atan2(d[1], d[0])
    g = math.acos(min(1.0, r / D))
    for b in (al + g, al - g):
        T = (c[0] + r * math.cos(b), c[1] + r * math.sin(b))
        u = (-s * math.sin(b), s * math.cos(b))
        if (T[0] - X[0]) * u[0] + (T[1] - X[1]) * u[1] > 0:
            return b, T, math.sqrt(D * D - r * r)
    raise ValueError


def _tan_out(c, r, s, Y):
    d = (Y[0] - c[0], Y[1] - c[1])
    D = math.hypot(*d)
    al = math.atan2(d[1], d[0])
    g = math.acos(min(1.0, r / D))
    for b in (al + g, al - g):
        T = (c[0] + r * math.cos(b), c[1] + r * math.sin(b))
        u = (-s * math.sin(b), s * math.cos(b))
        if (Y[0] - T[0]) * u[0] + (Y[1] - T[1]) * u[1] > 0:
            return b, T, math.sqrt(D * D - r * r)
    raise ValueError


def _internal(c1, s1, c2, r):
    """두 같은 원 사이 안쪽 접선(끈이 한 원의 바깥을 돌다 다른 원의 반대쪽으로 건너감)"""
    D = (c2[0] - c1[0], c2[1] - c1[1])
    L = math.hypot(*D)
    a = math.atan2(D[1], D[0])
    phi = math.asin(2 * r / L) * s1
    u = (math.cos(a + phi), math.sin(a + phi))
    s2 = -s1
    b1 = math.atan2(-s1 * u[0], s1 * u[1])
    b2 = math.atan2(-s2 * u[0], s2 * u[1])
    T1 = (c1[0] + r * math.cos(b1), c1[1] + r * math.sin(b1))
    T2 = (c2[0] + r * math.cos(b2), c2[1] + r * math.sin(b2))
    return b1, T1, b2, T2, math.hypot(T2[0] - T1[0], T2[1] - T1[1])


def _arc(b0, b1, s):
    return (s * (b1 - b0)) % (2 * math.pi)


def _rot(v, t):
    return (v[0] * math.cos(t) - v[1] * math.sin(t), v[0] * math.sin(t) + v[1] * math.cos(t))


def pins(M, tM, B, tB):
    """움직도르래 틀이 tM·tB(라디안, 반시계 +)만큼 기울었을 때 M 윗 핀·M 아래 핀·B 핀 가운데"""
    t = _rot((0, PIN_M), tM)
    bt = _rot((0, -PIN_M), tM)
    p = _rot((0, PIN_B), tB)
    return (M[0] + t[0], M[1] + t[1]), (M[0] + bt[0], M[1] + bt[1]), (B[0] + p[0], B[1] + p[1])


def p_geom(M, B, tB):
    """줄 P: 걸이 → M 왼쪽 → M 밑 → M 오른쪽 → A 왼쪽 → A 위 → A 오른쪽 → B 핀"""
    pb = pins(M, 0.0, B, tB)[2]
    b_in, T1, l1 = _tan_in(PEG, M, RC, 1)
    b1, T2, b2, T3, l2 = _internal(M, 1, (AX, AY), RC)
    b_out, T4, l3 = _tan_out((AX, AY), RC, -1, pb)
    am, aa = _arc(b_in, b1, 1) * RC, _arc(b2, b_out, -1) * RC
    return dict(L=l1 + am + l2 + aa + l3, pts=(PEG, T1, T2, T3, T4, pb), b=(b_in, b1, b2, b_out), seg=(l1, am, l2, aa, l3))


def q_geom(M, tM, B, yF):
    """줄 Q: M 윗 핀 → B 왼쪽 접점 → B 위로 시계 방향 → B 오른쪽 끝에서 곧게 아래로 당김 통까지"""
    pt = pins(M, tM, B, 0.0)[0]
    b_in, T, l1 = _tan_in(pt, B, RC, -1)
    a = _arc(b_in, 0.0, -1) * RC
    free = B[1] - yF
    return dict(L=l1 + a + free, pts=(pt, T), b_in=b_in, seg=(l1, a, free), free=free)


def _inner(xM, xB, tM, tB, yF, LP, LQ, guess):
    """M·B 의 가로 자리와 기울기가 주어졌을 때, 줄 둘의 길이가 맞는 세로 자리(M, B)"""
    yM, yB = guess

    def f(a, b):
        return np.array([p_geom((xM, a), (xB, b), tB)['L'] - LP, q_geom((xM, a), tM, (xB, b), yF)['L'] - LQ])

    try:
        for _ in range(60):
            r = f(yM, yB)
            if abs(r).max() < 1e-9:
                return yM, yB
            h = 1e-5
            J = np.zeros((2, 2))
            J[:, 0] = (f(yM + h, yB) - r) / h
            J[:, 1] = (f(yM, yB + h) - r) / h
            d = np.clip(np.linalg.solve(J, -r), -5, 5)
            yM += d[0]
            yB += d[1]
    except (ValueError, np.linalg.LinAlgError):
        return None
    return None


def _nelder_mead(fn, x0, step, iters=300, tol=1e-7):
    n = len(x0)
    pts = [np.array(x0, float)]
    for i in range(n):
        p = np.array(x0, float)
        p[i] += step[i]
        pts.append(p)
    vals = [fn(p) for p in pts]
    for it in range(iters):
        o = np.argsort(vals)
        pts = [pts[i] for i in o]
        vals = [vals[i] for i in o]
        if abs(vals[-1] - vals[0]) < tol and it > 10:
            break
        c = np.mean(pts[:-1], axis=0)
        xr = c + (c - pts[-1])
        fr = fn(xr)
        if fr < vals[0]:
            xe = c + 2 * (c - pts[-1])
            fe = fn(xe)
            pts[-1], vals[-1] = (xe, fe) if fe < fr else (xr, fr)
        elif fr < vals[-2]:
            pts[-1], vals[-1] = xr, fr
        else:
            xc = c + 0.5 * (pts[-1] - c)
            fc = fn(xc)
            if fc < vals[-1]:
                pts[-1], vals[-1] = xc, fc
            else:
                for i in range(1, n + 1):
                    pts[i] = pts[0] + 0.5 * (pts[i] - pts[0])
                    vals[i] = fn(pts[i])
    o = np.argsort(vals)
    return pts[o[0]], vals[o[0]]


def equilibrium(yF, LP, LQ, mM, mL, mB, start):
    """당김 통 줄 구멍을 yF 에 붙잡았을 때 매달린 둘(M·B)이 앉는 자리 = 위치에너지(무게×높이)가 가장 낮은 자리.
    짐은 M 아래 핀에 매달린 통(무게 mL), M·B 틀은 mM·mB. 나머지(가로 자리·기울기)를 찾는다."""
    gs = [(start['yM'], start['yB'])]

    def U(v):
        xM, xB, tM, tB = v
        if abs(tM) > 0.6 or abs(tB) > 0.6:
            return 1e9
        r = _inner(xM, xB, tM, tB, yF, LP, LQ, gs[0])
        if r is None:
            return 1e9
        yM, yB = r
        return mM * yM + mL * (yM - PIN_M * math.cos(tM)) + mB * yB

    v, u = _nelder_mead(U, [start['xM'], start['xB'], start['tM'], start['tB']], [1.0, 1.0, 0.05, 0.05])
    yM, yB = _inner(*v, yF, LP, LQ, gs[0])
    return dict(xM=float(v[0]), xB=float(v[1]), tM=float(v[2]), tB=float(v[3]), yM=float(yM), yB=float(yB), U=float(u), yF=float(yF))


def _start_guess():
    return dict(xM=PEG[0] + 10.0, xB=AX + 10.0, tM=0.0, tB=0.0, yM=64.0, yB=110.0)


def design(target=(64.0, 110.0), yF0=YF0, mM=None, mB=None, mL=None):
    """처음 자세(당김 통 yF0)에서 M 이 target[0], B 가 target[1] 에 오도록 줄 길이(L_P, L_Q)를 찾는다(개발용)."""
    mM, mB, mL = mM or M_FRAME_M, mB or M_FRAME_B, mL or load_mass()
    M0, B0 = (PEG[0] + 10, target[0]), (AX + 10, target[1])
    LP, LQ = p_geom(M0, B0, 0)['L'], q_geom(M0, 0, B0, yF0)['L']
    st = _start_guess()
    for _ in range(10):
        def ev(lp, lq):
            e = equilibrium(yF0, lp, lq, mM, mL, mB, st)
            return np.array([e['yM'], e['yB']])
        base = ev(LP, LQ)
        if abs(base[0] - target[0]) < 0.01 and abs(base[1] - target[1]) < 0.01:
            break
        J = np.zeros((2, 2))
        J[:, 0] = (ev(LP + 0.5, LQ) - base) / 0.5
        J[:, 1] = (ev(LP, LQ + 0.5) - base) / 0.5
        d = np.linalg.solve(J, np.array(target) - base)
        LP += d[0]
        LQ += d[1]
    return LP, LQ


@lru_cache(maxsize=1)
def bucket_mass():
    return vol(bucket_print()) / 1000 * G_PLA * FILL


def load_mass():
    return bucket_mass() + M_LOOP + N_LOAD * COIN_G


@lru_cache(maxsize=1)
def poses():
    """당김 통 줄 구멍을 YF0 → YF_END 로 11 단계 당길 때의 평형 자세들(앞 자세에서 이어서 풀어 안정하게)"""
    out = []
    st = _start_guess()
    mL = load_mass()
    for i in range(11):
        yF = YF0 + (YF_END - YF0) * i / 10
        e = equilibrium(yF, L_P, L_Q, M_FRAME_M, mL, M_FRAME_B, st)
        st = dict(xM=e['xM'], xB=e['xB'], tM=e['tM'], tB=e['tB'], yM=e['yM'], yB=e['yB'])
        out.append(e)
    return out


# ═════════════════ 줄 경로(그림·겹침 검사) ═════════════════
def arc_pts(c, r, b0, b1, s, n=18):
    d = _arc(b0, b1, s)
    return [(c[0] + r * math.cos(b0 + s * d * k / n), c[1] + r * math.sin(b0 + s * d * k / n)) for k in range(n + 1)]


def rope_pieces(e):
    """줄 조각: (이름, [(x, y, z)…], 닿아도 되는 부품 이름). 평면 길이는 위 기하, z 는 줄 P 11 → B 핀 16.5, 줄 Q 19"""
    M, B = (e['xM'], e['yM']), (e['xB'], e['yB'])
    pg = p_geom(M, B, e['tB'])
    peg, T1, T2, T3, T4, pb = pg['pts']
    b_in, b1, b2, b_out = pg['b']
    ptM, pbM, _ = pins(M, e['tM'], B, e['tB'])
    z = lambda pts, zz: [(x, y, zz) for x, y in pts]
    p1 = z([peg, T1], Z_P)
    p_arc_m = z(arc_pts(M, RC, b_in, b1, 1), Z_P)
    p2 = z([T2, T3], Z_P)
    p_arc_a = z(arc_pts((AX, AY), RC, b2, b_out, -1), Z_P)
    p3 = [(T4[0], T4[1], Z_P), (pb[0], pb[1], Z_BPIN)]
    qg = q_geom(M, e['tM'], B, e['yF'])
    q1 = z([qg['pts'][0], qg['pts'][1]], Z_Q)
    q_arc = z(arc_pts(B, RC, qg['b_in'], 0.0, -1), Z_Q)
    q_free = z([(B[0] + RC, B[1]), (B[0] + RC, e['yF'])], Z_Q)
    eyeL = (pbM[0], pbM[1] - LOOP)
    loop = z([pbM, eyeL], Z_Q)
    return [("P1", p1, {"peg_sk", "M"}), ("Pm", p_arc_m, {"M"}), ("P2", p2, {"M", "A"}), ("Pa", p_arc_a, {"A"}), ("P3", p3, {"A", "Bpin"}),
            ("Q1", q1, {"Mtop", "B"}), ("Qb", q_arc, {"B"}), ("Qf", q_free, {"B", "cradle"}), ("L", loop, {"Mbot", "load"})]


# ═════════════════ 자세별 입체 ═════════════════
def statics():
    out = {}
    out["board"] = mf.Manifold.cube((230, 170, K.BOARD_T)).translate((-115, 3, -K.BOARD_T))
    out["base"] = mf.Manifold.cube((240, K.BASE_TOP, 96)).translate((-120, 0, -33))
    out["A_sk"] = skewer_solid(AX, AY, -BK, -BK + SK_A)
    out["A_r4"] = ring_solid(AX, AY, 0.0, 4.0)
    out["A_r2b"] = ring_solid(AX, AY, 4.0, 2.0)
    out["A"] = pulley_at(AX, AY, A_Z0)
    out["A_r2f"] = ring_solid(AX, AY, A_Z0 + W + Z_RING_B, 2.0)
    px, py = PEG
    out["peg_sk"] = skewer_solid(px, py, -BK, -BK + SK_PEG)
    out["peg_r4a"] = ring_solid(px, py, 0.0, 4.0)
    out["peg_r4b"] = ring_solid(px, py, 4.0, 4.0)
    out["peg_r2"] = ring_solid(px, py, 13.0, 2.0)
    return out


def _tilted(m, x, y, t):
    return m.rotate((0, 0, t / DEG)).translate((x, y, 0))


def movers(e):
    """평형 자세 e 에서 움직이는 부품들(이름 → 입체)"""
    M, B = (e['xM'], e['yM']), (e['xB'], e['yB'])
    tM, tB = e['tM'], e['tB']
    ptM, pbM, pbB = pins(M, tM, B, tB)
    o = {}
    # M 틀: 막대 + 꼬치 셋(가운데 축, 위·아래 핀) + 도르래 + 고리
    o["M_bar"] = _tilted(frame_m_p().translate((0, 0, M_BAR[0])), M[0], M[1], tM)
    o["M"] = pulley_at(M[0], M[1], M_Z0)
    o["M_axle"] = skewer_solid(M[0], M[1], 2.0, 2.0 + SK_AXLE)
    o["M_r2"] = ring_solid(M[0], M[1], M_Z0 + W + Z_RING_B, 2.0)
    o["Mtop"] = skewer_solid(ptM[0], ptM[1], 2.0, 2.0 + SK_PIN_LONG)
    o["Mtop_r2"] = ring_solid(ptM[0], ptM[1], Z_Q + 2.0, 2.0)
    o["Mbot"] = skewer_solid(pbM[0], pbM[1], 2.0, 2.0 + SK_PIN_LONG)
    o["Mbot_r2"] = ring_solid(pbM[0], pbM[1], Z_Q + 2.0, 2.0)
    o["load"] = bucket_local(bucket_print()).translate((pbM[0], pbM[1] - LOOP, Z_Q))
    # B 틀
    o["B_bar"] = _tilted(frame_b_p().translate((0, 0, B_BAR[0])), B[0], B[1], tB)
    o["B"] = pulley_at(B[0], B[1], B_Z0)
    o["B_axle"] = skewer_solid(B[0], B[1], B_BAR[0] - 0.5, B_BAR[0] - 0.5 + SK_AXLE)
    o["B_r2"] = ring_solid(B[0], B[1], B_Z0 + W + Z_RING_B, 2.0)
    o["Bpin"] = skewer_solid(pbB[0], pbB[1], B_BAR[0] - 0.5, B_BAR[0] - 0.5 + SK_PIN_B)
    o["Bpin_r2"] = ring_solid(pbB[0], pbB[1], Z_BPIN + 2.0, 2.0)
    o["cradle"] = bucket_local(bucket_print()).translate((B[0] + RC, e['yF'], Z_Q))
    return o


def rope_solid(pts, r=1.25):
    ball = lambda q: mf.Manifold.sphere(r, 12).translate(q)
    m = None
    for a, b in zip(pts, pts[1:]):
        cap = mf.Manifold.batch_hull([ball(a), ball(b)])
        m = cap if m is None else m + cap
    return m


def _bb(m):
    return m.bounding_box()


def _boxes_touch(a, b):
    return all(a[i] <= b[i + 3] and b[i] <= a[i + 3] for i in range(3))




# ═════════════════ 움직임 계산(평형) 요약 ═════════════════
MU_BEARING = 0.35                # 도르래 구멍과 꼬치 사이 마찰계수(PLA–대나무, 넉넉히)
MU_ROPE = 0.25                   # 끈과 도르래 홈 사이(낮게 잡음)


def _wrap_forces(e):
    """도르래 셋에서 끈이 누르는 힘의 크기(끈 힘 = 1 일 때)와 감긴 각"""
    M, B = (e['xM'], e['yM']), (e['xB'], e['yB'])
    pg = p_geom(M, B, e['tB'])
    peg, T1, T2, T3, T4, pb = pg['pts']
    qg = q_geom(M, e['tM'], B, e['yF'])
    unit = lambda a, b: ((b[0] - a[0]) / math.hypot(b[0] - a[0], b[1] - a[1]), (b[1] - a[1]) / math.hypot(b[0] - a[0], b[1] - a[1]))
    add = lambda u, v: math.hypot(u[0] + v[0], u[1] + v[1])
    nM = add(unit(T1, peg), unit(T2, T3))
    nA = add(unit(T3, T2), unit(T4, pb))
    nB = add(unit(qg['pts'][1], qg['pts'][0]), (0.0, -1.0))
    wrap = dict(M=pg['seg'][1] / RC, A=pg['seg'][3] / RC, B=qg['seg'][1] / RC)
    return dict(M=nM, A=nA, B=nB), wrap


def force_balance(e):
    """평형 자세에서 힘의 균형을 따로 푼다: 위 움직도르래(B) 위의 힘(줄 1·줄 2·무게)에서 두 줄의 힘을 구하고, 아래 움직도르래(M)에서 짐과 맞는지 본다.
    돌려주는 값: 줄 2 힘 F(g), 줄 1 힘(g), M 의 남는 힘(g), B 틀 방향 어긋남(도)"""
    M, B = (e['xM'], e['yM']), (e['xB'], e['yB'])
    pg = p_geom(M, B, e['tB'])
    peg, T1, T2, T3, T4, pb = pg['pts']
    qg = q_geom(M, e['tM'], B, e['yF'])
    ptM = qg['pts'][0]
    unit = lambda a, b: np.array([b[0] - a[0], b[1] - a[1]]) / math.hypot(b[0] - a[0], b[1] - a[1])
    eP = unit(pb, T4)                                   # B 핀 → A 쪽
    eQ = unit(qg['pts'][1], ptM) + np.array([0.0, -1.0])  # 줄 2 가 B 도르래를 당기는 합(M 쪽 가닥 + 아래로 곧은 가닥)
    A_ = np.array([[eP[0], eQ[0]], [eP[1], eQ[1]]])
    TP, TQ = np.linalg.solve(A_, np.array([0.0, M_FRAME_B]))
    fM = TP * (unit(T1, peg) + unit(T2, T3)) + TQ * unit(ptM, qg['pts'][1]) + np.array([0.0, -(M_FRAME_M + load_mass())])
    # B 틀: 막대 방향(가운데 → 핀), 줄 1 방향(핀 → A), 줄 2+무게의 반대 방향이 한 선이어야 한다
    axis = np.array([pb[0] - B[0], pb[1] - B[1]])
    ang = lambda v: math.degrees(math.atan2(v[1], v[0]))
    off = max(abs(ang(axis) - ang(eP)), 0.0)
    return float(TQ), float(TP), float(math.hypot(*fM)), float(off)


@lru_cache(maxsize=1)
def kin():
    P = poses()
    F, ratio = [], []
    for a, b in zip(P, P[1:]):
        dy = a['yF'] - b['yF']
        F.append((b['U'] - a['U']) / dy)
        ratio.append(dy / (b['yM'] - a['yM']))
    pull = P[0]['yF'] - P[-1]['yF']
    rise = P[-1]['yM'] - P[0]['yM']
    n, wrap = _wrap_forces(P[0])
    r_a = K.TURN_D / 2
    q = {k: MU_BEARING * r_a * n[k] / RC for k in n}                # 구멍 마찰이 끈 힘 차에 더하는 비율
    cap = {k: math.exp(MU_ROPE * wrap[k]) - 1 for k in n}           # 끈이 홈에서 미끄러지기 전까지 견디는 힘 차 비율
    fric = (1 + q['A']) * (1 + q['M']) * (1 + q['B'])
    m_cr = bucket_mass()
    return dict(P=P, F=F, ratio=ratio, pull=pull, rise=rise, avg=pull / rise, r0=ratio[0], r1=ratio[-1], F0=F[0], F1=F[-1],
                q=q, cap=cap, wrap=wrap, n=n, fric=fric, m_cr=m_cr,
                coins_ideal=max(0.0, (F[0] - m_cr) / COIN_G), coins_fric=max(0.0, (F[0] * fric - m_cr) / COIN_G))


KIN = kin()
PULL, RISE = KIN['pull'], KIN['rise']
START = KIN['P'][0]
H_M0, H_B0, H_F0 = START['yM'] - K.BASE_TOP, START['yB'] - K.BASE_TOP, YF0 - K.BASE_TOP     # 바닥판 윗면에서 잰 처음 높이

# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="017-pulley.stl", label="도르래(홈 있는 바퀴) — 고정 1개, 움직 2개", count=3, make=pulley_p,
         pose="뒷면(홈 반대쪽 평평한 면)을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="017-frame-m.stl", label="아래 움직도르래 틀(막대: 가운데·위·아래 꼬치 구멍)", count=1, make=frame_m_p,
         pose="납작하게 눕혀 뽑아요. 받침 필요 없음"),
    dict(file="017-frame-b.stl", label="위 움직도르래 틀(막대: 가운데·위 꼬치 구멍)", count=1, make=frame_b_p,
         pose="납작하게 눕혀 뽑아요. 받침 필요 없음"),
    dict(file="017-bucket.stl", label="동전 통(짐 통 1 + 당김 통 1, 같은 모양)", count=2, make=bucket_p,
         pose="입이 위로 가게 바닥에 놓고 뽑아요. 손잡이 가로 막대는 다리처럼 걸쳐 뽑혀요(받침 없음)"),
]
SKEWERS = [
    dict(len=SK_A, count=1, use="고정 도르래의 축(뒤에 4 mm 고리 1개 + 2 mm 고리 1개, 앞 끝에 2 mm 고리)", at=[HOLE_A]),
    dict(len=SK_PEG, count=1, use="끈 1 을 매는 걸이(뒤에 4 mm 고리 2개, 앞에 2 mm 고리 1개)", at=[HOLE_PEG]),
    dict(len=SK_AXLE, count=2, use="움직도르래 둘의 축(막대 가운데 구멍에 꼭 끼우고 앞 끝에 2 mm 고리)", at=["막대 가운데 구멍"]),
    dict(len=SK_PIN_LONG, count=2, use="아래 틀의 위 핀(끈 2 를 매요)과 아래 핀(짐 통 끈을 걸어요)", at=["아래 틀 위·아래 구멍"]),
    dict(len=SK_PIN_B, count=1, use="위 틀의 핀(끈 1 끝을 매요)", at=["위 틀 위 구멍"]),
]
RINGS = {2: 8, 4: 3}
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", "40 cm 1줄(끈 1) + 20 cm 1줄(끈 2) + 15 cm 1줄(끈 3)"),
       ("추: 100원 동전", f"짐 통에 {N_LOAD}개 + 당김 통 시험용 3개 = 모두 {N_LOAD + 3}개")]

GUIDE = dict(
    principle=f"끈 둘로 도르래 셋을 얽었어요(위에 고정 도르래 하나, 줄에 매달린 움직도르래 둘). 고정 도르래는 뒤판에 달려 제자리에서 돌기만 하고, 움직도르래는 줄에 매달려 짐과 함께 움직여요. 아래 움직도르래에는 동전 {N_LOAD}개를 담은 짐 통이 매달려 있어요. "
              f"당김 통을 아래로 {PULL:.0f} mm 당기면 짐은 {RISE:.1f} mm 올라와요. 당긴 길이가 오른 높이의 약 {KIN['avg']:.1f}배예요. "
              f"대신 힘은 짐 무게의 약 5분의 1이면 돼요(위 움직도르래가 내려오며 조금 도와요). 힘은 줄고 당기는 길이는 늘어요. 힘 × 거리로 따지면 이득은 없어요.",
    steps=[
        "꼬치를 길이별로 잘라요. 25 mm 4개, 20 mm 2개, 15 mm 1개예요. 자른 끝은 사포로 다듬어요.",
        f"고정 도르래: {HOLE_A} 구멍에 25 mm 꼬치를 뒤에서 끼워 끝을 뒤판 뒷면과 맞춰요. 앞에서 4 mm 고리 1개, 2 mm 고리 1개를 뒤판 앞면까지 밀어 넣어요. 도르래를 끼우고, 0.5 mm 띄워 2 mm 고리를 끼워요.",
        f"끈 1 걸이: {HOLE_PEG} 구멍에 25 mm 꼬치를 뒤에서 끼우고, 4 mm 고리 2개를 뒤판 앞면까지 밀어 넣어요.",
        "아래 움직도르래: 아래 틀 막대의 가운데 구멍에 20 mm 꼬치를 꼭 끼워요(꼬치가 막대 뒷면보다 0.5 mm 나오게). 도르래를 끼우고 앞 끝에 2 mm 고리를 끼워요. "
        "막대의 위·아래 구멍에는 25 mm 꼬치(핀)를 막대 뒷면과 맞게 꼭 끼워요.",
        "위 움직도르래: 위 틀 막대의 가운데 구멍에 20 mm 꼬치를 끼우고 도르래, 2 mm 고리를 끼워요. 막대 위 구멍에는 15 mm 꼬치(핀)를 끼워요.",
        f"끈 1(40 cm): 한쪽 끝을 걸이 꼬치에 두세 번 감아 매요. 끈을 아래 도르래의 왼쪽으로 내려 밑을 돌고 오른쪽으로 올려요. 고정 도르래를 위로 넘겨 위 틀의 핀으로 내려와 매요. "
        f"걸이 꼬치와 위 틀 핀의 끝에 2 mm 고리를 끼워 매듭이 빠지지 않게 해요.",
        f"끈 2(20 cm): 아래 틀의 위 핀에 매요. 끈을 위 도르래 홈에 얹어 위로 넘기고 오른쪽 아래로 내려, 당김 통 손잡이 구멍에 꿰어 매요. 핀 끝에 2 mm 고리를 끼워요. "
        f"당김 통 줄 구멍이 바닥판 윗면에서 {H_F0:.0f} mm 높이에 오게 하고, 매듭을 밀어 아래 도르래 가운데 {H_M0:.0f} mm, 위 도르래 가운데 {H_B0:.0f} mm 쯤 되게 맞춰요.",
        f"짐 통: 끈 3(15 cm)을 아래 틀의 아래 핀에 두 번 감아 매고 2 mm 고리로 막아요. 끈 끝을 짐 통 줄 구멍에 매요(핀과 구멍 사이 {LOOP:g} mm). 짐 통에 동전 {N_LOAD}개를 눕혀 넣어요.",
        f"당김 통을 천천히 아래로 당겨요. 짐 통이 올라와요. 자로 당긴 길이와 오른 높이를 재요. 당김 통 손을 놓고 동전을 한 개씩 넣어 가며 짐이 올라오기 시작하는 개수를 세어 봐요(계산으로는 {math.ceil(KIN['coins_ideal'])}~{math.ceil(KIN['coins_fric'])}개).",
    ],
    ask=[
        f"당김 통을 40 mm 당기면 짐은 몇 mm 올라올까요? 자로 재 보고 계산({KIN['avg']:.1f}배)과 비교해 봐요.",
        f"짐 통에 동전이 {N_LOAD}개예요. 당김 통에는 동전이 몇 개 있으면 짐이 올라오기 시작할까요? 예상과 실제가 다르면 그 까닭은 무엇일까요(마찰)?",
    ],
    simplify=[
        "3D 모델의 들보는 뒤판과 바닥판이 대신하고, 들보 고리는 뒤판 걸이 꼬치로 바꿨어요.",
        "도르래 지름은 22 mm(3D 모델 20 mm)로 조금 키웠어요. 끈이 앉는 V 홈을 파려고요.",
        f"고정 도르래와 걸이를 뒤판 구멍에 맞추느라 3D 모델보다 가로로 더 벌렸어요(걸이와 도르래 사이 90 mm, 모델은 30 mm). 움직도르래는 끈에 매달려 스스로 자리를 잡아서, 끈이 모델보다 비스듬하게 지나가고 막대도 조금 기울어요(계산: 아래 틀 약 {abs(math.degrees(START['tM'])):.0f}°, 위 틀 약 {abs(math.degrees(START['tB'])):.0f}°).",
        "움직도르래는 도르래 뒤에 막대 틀을 붙이고, 틀의 핀 꼬치에 끈을 매요. 끈 1 과 끈 2 가 엇갈리는 곳에서 닿지 않게 끈 2 와 두 통을 끈 1 보다 8 mm 앞에 두었어요.",
        "모델의 추는 동전 6개를 담은 통이에요. 사람이 당기는 끝에도 같은 통을 달아, 동전으로 힘을 어림해 볼 수 있어요.",
        f"당길 때 이득은 위치에 따라 조금 변해요(3D 모델에서도 그래요). 이 판에서는 계산상 {KIN['r0']:.2f}배에서 {KIN['r1']:.2f}배로 거의 일정해요. "
        f"마찰 때문에 실제로 당기는 힘은 계산의 1.3~{max(1.5, KIN['fric']):.1f}배쯤 더 들 수 있어요.",
    ],
    note="도르래는 뒷면을 바닥에 놓고 서서, 막대는 눕혀서, 통은 입을 위로 해서 뽑아요. 모두 받침(서포트) 없이 뽑혀요. 채움 20% 이상, 벽 3겹 이상으로 해요. "
         "통의 끈 구멍은 위가 뾰족한 눈물 모양이에요. 끈은 면실 끈을 써야 도르래 홈에서 미끄러지지 않아요. 꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요.",
)


# ═════════════════ 그림용 평면 모양(앞에서 본 모습, mm) ═════════════════
def pulley_front(c):
    return Point(*c).buffer(R_O, 96)


def bar_front(kind, e):
    """움직도르래 틀 막대(앞에서 본 모양, 기울기 반영)"""
    if kind == "M":
        return affinity.translate(affinity.rotate(frame_m_shape(), e['tM'] / DEG, origin=(0, 0)), e['xM'], e['yM'])
    return affinity.translate(affinity.rotate(frame_b_shape(), e['tB'] / DEG, origin=(0, 0)), e['xB'], e['yB'])


def bucket_shape():
    barrel = Polygon([(-B_RO_TOP, B_RIM), (B_RO_TOP, B_RIM), (B_RO_BOT, B_BOT), (-B_RO_BOT, B_BOT)])
    legs = [box(sg * (B_RO_TOP - B_WALL), B_RIM, sg * B_RO_TOP, -HUB_R) for sg in (-1, 1)]
    bar = unary_union([box(-B_RO_TOP, -HUB_R, B_RO_TOP, 1.0), Point(0, 0).buffer(HUB_R, 48)])
    return unary_union([barrel, bar] + legs).difference(Point(0, 0).buffer(EYE_R, 24))


def coins_front(cx, cy, n):
    y0 = cy + B_BOT + B_FLOOR
    return unary_union([box(cx - COIN_D / 2, y0 + i * COIN_T + 0.05, cx + COIN_D / 2, y0 + (i + 1) * COIN_T - 0.05) for i in range(n)])


def rope_xy(e):
    """그림용 줄 선들(P, Q, 고리)"""
    out = {"P": [], "Q": [], "L": []}
    for nm, pts, _ in rope_pieces(e):
        key = "P" if nm.startswith("P") else ("Q" if nm.startswith("Q") else "L")
        out[key] += [(x, y) for x, y, _ in pts]
    return out


def pin_pts(e):
    M, B = (e['xM'], e['yM']), (e['xB'], e['yB'])
    return pins(M, e['tM'], B, e['tB'])


# ═════════════════ 검사 ═════════════════
_NM = {"board": "뒤판", "base": "바닥판", "A_sk": "고정 도르래 꼬치", "A_r4": "고정 도르래 뒤 4 mm 고리", "A_r2b": "고정 도르래 뒤 2 mm 고리",
       "A": "고정 도르래", "A_r2f": "고정 도르래 앞 고리", "peg_sk": "걸이 꼬치", "peg_r4a": "걸이 뒤 고리", "peg_r4b": "걸이 뒤 고리",
       "peg_r2": "걸이 앞 고리", "M_bar": "아래 틀 막대", "M": "아래 움직도르래", "M_axle": "아래 움직도르래 꼬치", "M_r2": "아래 움직도르래 고리",
       "Mtop": "아래 틀 위 핀", "Mtop_r2": "아래 틀 위 핀 고리", "Mbot": "아래 틀 아래 핀", "Mbot_r2": "아래 틀 아래 핀 고리", "load": "짐 통",
       "B_bar": "위 틀 막대", "B": "위 움직도르래", "B_axle": "위 움직도르래 꼬치", "B_r2": "위 움직도르래 고리", "Bpin": "위 틀 핀",
       "Bpin_r2": "위 틀 핀 고리", "cradle": "당김 통",
       "P1": "끈 1", "Pm": "끈 1", "P2": "끈 1", "Pa": "끈 1", "P3": "끈 1", "Q1": "끈 2", "Qb": "끈 2", "Qf": "끈 2", "L": "끈 3"}


def _nm(n):
    return _NM.get(n, n)


def check():
    rows = []
    k = KIN
    P = k['P']
    e0, e1 = P[0], P[-1]
    # 1. 구멍 자리
    ok_holes = K.name_of(AX, AY) == HOLE_A and K.name_of(*PEG) == HOLE_PEG
    rows.append(K.row("축·걸이 자리가 뒤판 구멍 위", ok_holes, f"고정 도르래 축은 구멍 {HOLE_A}, 걸이 꼬치는 구멍 {HOLE_PEG} 에 꽂아요"))
    # 2. 평형 자세가 설계표대로 시작하는가
    rows.append(K.row("시작 자세(끈 길이)", abs(e0['yM'] - 64.0) < 1.0 and abs(e0['yB'] - 110.0) < 1.0 and abs(e0['yF'] - YF0) < 1e-6,
                      f"당김 통 줄 구멍이 바닥판 윗면에서 {H_F0:.0f} mm 일 때 아래 도르래 가운데는 {H_M0:.1f} mm, 위 도르래 가운데는 {H_B0:.1f} mm 높이예요(모두 바닥판 윗면에서 잰 값). 끈 1 길이 {L_P:.0f} mm, 끈 2 길이 {L_Q:.0f} mm(핀 가운데 사이)"))
    # 3. 끈 길이(사 오는 길이)
    need_p, need_q, need_l = L_P + 100, L_Q + 90, LOOP + 90
    rows.append(K.row("끈 길이", need_p <= 400 and need_q <= 200 and need_l <= 150,
                      f"끈 1: {L_P:.0f} mm + 매듭·감기 여유 100 mm = {need_p:.0f} mm → 40 cm. 끈 2: {L_Q:.0f} mm + 90 mm = {need_q:.0f} mm → 20 cm. 끈 3: {LOOP:.0f} mm + 90 mm → 15 cm"))
    # 4. 거리: 당긴 길이 : 오른 높이
    rows.append(K.row("당긴 길이 : 오른 높이", 4.0 <= k['r1'] and k['r0'] <= 5.0,
                      f"{k['pull']:.0f} mm 당기면 짐이 {k['rise']:.1f} mm 올라 {k['avg']:.2f} : 1. 처음 {k['r0']:.2f}배 → 끝 {k['r1']:.2f}배(3D 모델도 약 4~4.7배)"))
    # 5. 힘: 평형에서 따로 푼 힘의 균형과 맞는가
    TQ0, TP0, res0, off0 = force_balance(e0)
    TQ1, TP1, res1, off1 = force_balance(e1)
    ml = load_mass() + M_FRAME_M
    rows.append(K.row("힘의 균형(따로 푼 값과 일치)", abs(TQ0 - k['F0']) < 0.05 * k['F0'] and abs(TQ1 - k['F1']) < 0.05 * k['F1'] and max(res0, res1) < 0.3 and max(off0, off1) < 0.5,
                      f"일(에너지)로 구한 당김 힘 {k['F0']:.2f} g ≈ 끈의 힘으로 구한 {TQ0:.2f} g(처음), {k['F1']:.2f} g ≈ {TQ1:.2f} g(끝). 남는 힘 {max(res0, res1):.3f} g, 틀이 기울어진 방향과의 어긋남 {max(off0, off1):.2f}°"))
    drop_b = e0['yB'] - e1['yB']
    w_up, w_b = (M_FRAME_M + load_mass()) * k['rise'], M_FRAME_B * drop_b
    f_work = sum(f * (a['yF'] - b['yF']) for f, a, b in zip(k['F'], P, P[1:]))
    rows.append(K.row("일(힘 × 거리)이 맞음", abs(f_work + w_b - w_up) < 0.03 * w_up and k['F0'] < 0.25 * ml,
                      f"무게 {ml:.1f} g(짐 통+동전 {N_LOAD}개+틀)를 {k['rise']:.1f} mm 올리는 일 {w_up:.0f} g·mm = 당기는 일 {f_work:.0f} g·mm(힘 {k['F0']:.1f}~{k['F1']:.1f} g × {k['pull']:.0f} mm) + 위 틀이 내려오며 하는 일 {w_b:.0f} g·mm. 힘은 짐의 {k['F0'] / ml * 100:.0f}%"))
    # 6. 동전으로 확인
    rows.append(K.row("동전으로 확인", k['coins_ideal'] < 3.0 and k['coins_fric'] <= 3.0,
                      f"짐 통 동전 {N_LOAD}개 ↔ 당김 통(통 {k['m_cr']:.1f} g) 동전 계산 {k['coins_ideal']:.1f}개, 마찰 포함 {k['coins_fric']:.1f}개. 시험용 3개면 충분해요(짐 : 당김 = 6 : 1~2)"))
    # 7. 끈이 도르래에서 미끄러지지 않는가
    ok_cap = all(k['cap'][n] >= 2.5 * k['q'][n] for n in k['q'])
    rows.append(K.row("끈이 헛돌지 않음", ok_cap and R_O - R_B >= 2.0,
                      f"홈 깊이 {R_O - R_B:.1f} mm 는 2 mm 이상. 도르래를 돌리는 데 필요한, 양쪽 끈 힘의 차이 비율(구멍 마찰계수 {MU_BEARING}) {k['q']['M'] * 100:.0f}%(아래)·{k['q']['A'] * 100:.0f}%(고정)·{k['q']['B'] * 100:.0f}%(위)는 "
                      f"끈이 미끄러지지 않고 견디는 {k['cap']['M'] * 100:.0f}·{k['cap']['A'] * 100:.0f}·{k['cap']['B'] * 100:.0f}% 보다 작아요(끈이 감긴 각 {math.degrees(k['wrap']['M']):.0f}°·{math.degrees(k['wrap']['A']):.0f}°·{math.degrees(k['wrap']['B']):.0f}°, 끈 마찰계수 {MU_ROPE})"))
    # 8. 겹침(11자세, 부품끼리 + 끈과 닿지 않음 0.5 mm)
    st = statics()
    worst, where = 0.0, ""
    for e in P:
        mv = movers(e)
        allsol = dict(st)
        allsol.update(mv)
        names = list(allsol)
        bbs = {n: _bb(allsol[n]) for n in names}
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if (a in st and b in st) or not _boxes_touch(bbs[a], bbs[b]):
                    continue
                v = vol(allsol[a] ^ allsol[b])
                if v > worst:
                    worst, where = v, f"{_nm(a)}↔{_nm(b)} (당김 통 줄 구멍 높이 {e['yF']:.0f} mm)"
    rows.append(K.row("부품 겹침 0(11곳 위치에서)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {where}".rstrip()))
    wr, wr_where = 0.0, ""
    for e in P:
        mv = movers(e)
        allsol = dict(st)
        allsol.update(mv)
        names = list(allsol)
        bbs = {n: _bb(allsol[n]) for n in names}
        for nm, pts, allow in rope_pieces(e):
            r = rope_solid(pts)
            rb = _bb(r)
            for n in names:
                if n in allow or not _boxes_touch(rb, bbs[n]):
                    continue
                v = vol(r ^ allsol[n])
                if v > wr:
                    wr, wr_where = v, f"{_nm(nm)}↔{_nm(n)} (당김 통 줄 구멍 높이 {e['yF']:.0f} mm)"
    rows.append(K.row("끈이 다른 부품에 안 닿음(0.5 mm 띄움)", wr < 0.5, f"끈 둘레 0.5 mm 를 더한 겹침 {wr:.3f} mm³ {wr_where}".rstrip()))
    # 9. 통 사이·바닥 틈
    sep = min(e['xB'] + RC - (pin_pts(e)[1][0]) for e in P)
    bot = min(pin_pts(e)[1][1] - LOOP + B_BOT for e in P)
    cb = min((e['yF'] + B_BOT) for e in P)
    rows.append(K.row("두 통 사이·바닥 틈", sep >= 2 * B_RO_TOP + 2.0 and bot >= K.BASE_TOP + 2.0 and cb >= K.BASE_TOP + 2.0,
                      f"두 통 가운데 사이 {sep:.1f} mm(통 지름 {2 * B_RO_TOP:g} mm), 짐 통 바닥과 바닥판 {bot - K.BASE_TOP:.1f} mm, 당김 통 바닥과 바닥판 {cb - K.BASE_TOP:.1f} mm"))
    gap_board = Z_Q - B_RO_TOP - 0.0
    rows.append(K.row("통↔뒤판 틈", gap_board >= 3.0, f"{gap_board:.1f} mm"))
    # 10. 홈이 줄을 잡는가, 살 두께
    flange = (W - GW - 2 * (R_O - R_B)) / 2
    walls = dict(도르래_홈날=flange, 도르래_바퀴=R_B - K.TURN_D / 2, 틀_구멍둘레=BAR_W / 2 - K.FIT_D / 2, 틀_구멍사이=PIN_M - K.FIT_D, 통_벽=B_WALL, 통_바닥=B_FLOOR,
                 통_구멍둘레=HUB_R - EYE_R * math.sqrt(2), 통_다리=B_WALL)
    wm = min(walls, key=walls.get)
    pl = K.min_wall(frame_m_shape())
    rows.append(K.row("살 두께 2 mm 이상", walls[wm] >= K.MIN_WALL and (pl is None or pl >= 2.0),
                      f"가장 얇은 곳 {walls[wm]:.2f} mm({wm.replace(chr(95), chr(32))}). 막대 {BAR_T} mm 두께·폭 {BAR_W:g} mm, 도르래 홈 날 {flange:.1f} mm, 통 벽 {B_WALL} mm"))
    top_rope = RC + ROPE_D / 2
    rows.append(K.row("홈이 줄을 잡음", top_rope <= R_O - 0.5 and R_O - R_B >= ROPE_D, f"끈 윗면 {top_rope:.2f} mm 는 도르래 바깥 {R_O:g} mm 안쪽, 홈 입구 {GW + 2 * (R_O - R_B):.1f} mm, 홈 깊이 {R_O - R_B:.1f} mm"))
    # 11. 꼬치
    over = {"고정 도르래 축": -BK + SK_A, "걸이": -BK + SK_PEG}
    far = max(over.values())
    rows.append(K.row("꼬치 길이·외팔 60 mm 이내", far <= 60.0 and all(v >= 0 for v in (SK_A, SK_PEG)),
                      f"뒤판 앞으로 나온 길이: 고정 도르래 축 {over['고정 도르래 축']:.0f} mm, 걸이 {over['걸이']:.0f} mm. 움직도르래 꼬치는 막대에 꽂혀(줄에 매달려) 앞으로 {SK_PIN_LONG - 1:g} mm 이내"))
    ring_ok = A_Z0 + W + Z_RING_B + 2.0 <= -BK + SK_A and 13.0 + 2.0 <= -BK + SK_PEG
    rows.append(K.row("꼬치가 고리 앞으로 나옴", ring_ok, f"뒤판 앞면에서 잰 거리로, 고정 도르래 앞 고리 끝 {A_Z0 + W + Z_RING_B + 2:.1f} mm 는 꼬치 끝 {-BK + SK_A:g} mm 안쪽, 걸이 고리 끝 15 mm 는 꼬치 끝 {-BK + SK_PEG:g} mm 안쪽"))
    # 12. 쌓기(앞뒤)
    zs_ok = (Z_P == A_Z0 + W / 2 == M_Z0 + W / 2 and Z_Q == B_Z0 + W / 2 and M_BAR[1] + 0.5 == M_Z0 and B_BAR[1] + 0.5 == B_Z0 and Z_Q - Z_P >= 6.0)
    rows.append(K.row("높이(앞뒤) 쌓기", zs_ok,
                      f"뒤판 앞면에서 앞으로 잰 거리로, 끈 1 은 {Z_P:g} mm(고정·아래 도르래 홈 가운데), 끈 2·통은 {Z_Q:g} mm(위 도르래 홈 가운데)라서 서로 {Z_Q - Z_P:g} mm 떨어져 엇갈려도 안 닿아요. 막대는 도르래 뒤 0.5 mm"))
    # 13. 동전
    in_bot = 2 * (B_RO_BOT - B_WALL)
    gap_in = (-HUB_R) - B_RIM
    depth = (B_RIM - B_BOT) - B_FLOOR
    rows.append(K.row("동전 넣는 자리", in_bot >= COIN_D + 0.8 and gap_in >= 5.0 and depth / COIN_T >= N_LOAD + 1,
                      f"통 바닥 안지름 {in_bot:.0f} mm 는 100원 동전 Ø{COIN_D:g} mm 보다 0.8 mm 이상 커요, 손잡이 밑 틈 {gap_in:.1f} mm, 깊이 {depth:.1f} mm 에 동전 {int(depth / COIN_T)}개까지(짐 통은 {N_LOAD}개)"))
    # 14. 무게 어림
    m_m = (vol(pulley_print()) + vol(frame_m_p())) / 1000 * G_PLA * FILL + (SK_AXLE + 2 * SK_PIN_LONG) * 0.0212 * 0.6 + 4 * 0.12
    m_b = (vol(pulley_print()) + vol(frame_b_p())) / 1000 * G_PLA * FILL + (SK_AXLE + SK_PIN_B) * 0.0212 * 0.6 + 3 * 0.12
    rows.append(K.row("틀 무게 어림", abs(m_m - M_FRAME_M) <= 0.3 * M_FRAME_M and abs(m_b - M_FRAME_B) <= 0.3 * M_FRAME_B,
                      f"계산에 쓴 무게(아래 {M_FRAME_M} g, 위 {M_FRAME_B} g) ≈ 부피로 어림한 {m_m:.1f} g·{m_b:.1f} g, 통 {bucket_mass():.1f} g"))
    # 15. 구멍 크기
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05, f"도는 구멍 Ø{K.TURN_D} mm, 꼭 끼는 구멍 Ø{K.FIT_D} mm, 꼬치 Ø{K.SKEWER_D} mm"))
    return rows


# ═════════════════ 그림 ═════════════════
C_P, C_Q, C_L = "#8b5a2b", "#15803d", "#a16207"      # 끈 1·2·3 색
NAME_M, NAME_B = "아래 움직도르래", "위 움직도르래"


def _skewer_dot(f, x, y):
    f.path(Point(x, y).buffer(K.SKEWER_D / 2, 24), "#c8a165", "#6b4f2a", 1.0)
    f.path(Point(x, y).buffer(0.9, 12), "#6b4f2a", "none", 0)


def _ring_dot(f, x, y, op=0.9):
    f.path(Point(x, y).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, op)


def draw_assembly():
    e0, e1 = poses()[0], poses()[-1]
    f = K.Fig(1020, 880)
    f.at(372, 825, 4.3)
    f.text(20, 26, "017 스페인 바턴 (2) — 뒤판 앞에서 본 모습(처음 자세)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색·초록 선 = 끈, 회색 = 동전, 점선 = 끝까지 당겼을 때 자리. 파란 이름 = 꼬치를 꽂는 뒤판 구멍", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("D", "R"))
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    M0, B0 = (e0['xM'], e0['yM']), (e0['xB'], e0['yB'])
    ptM, pbM, pbB = pin_pts(e0)
    ropes = rope_xy(e0)
    # 끝 자세(점선)
    M1, B1 = (e1['xM'], e1['yM']), (e1['xB'], e1['yB'])
    ptM1, pbM1, _ = pin_pts(e1)
    ghost = unary_union([pulley_front(M1), bar_front("M", e1), pulley_front(B1), bar_front("B", e1),
                         affinity.translate(bucket_shape(), pbM1[0], pbM1[1] - LOOP), affinity.translate(bucket_shape(), B1[0] + RC, e1['yF'])])
    f.path(ghost, "none", "#c2410c", 0.9, 1.0, dash="3 2")
    # 끈
    f.polyline(ropes["P"], C_P, 1.8)
    f.polyline(ropes["Q"], C_Q, 1.8)
    f.polyline(ropes["L"], C_L, 1.8)
    # 틀·도르래
    f.printed(unary_union([bar_front("M", e0), bar_front("B", e0)]))
    for c in (M0, B0, (AX, AY)):
        f.printed(pulley_front(c))
        f.path(Point(*c).buffer(R_B, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
        _ring_dot(f, *c)
    for p in (ptM, pbM, pbB):
        _skewer_dot(f, *p)
    # 통과 동전
    for (cx, cy, n, tag) in ((pbM[0], pbM[1] - LOOP, N_LOAD, "load"), (B0[0] + RC, e0['yF'], 0, "cradle")):
        f.printed(affinity.translate(bucket_shape(), cx, cy))
        if n:
            f.path(coins_front(cx, cy, n), "#cbd5e1", "#475569", 0.8)
    # 뒤판 꼬치
    for h in (HOLE_A, HOLE_PEG):
        x, y = K.hole(h)
        if h == HOLE_PEG:
            _ring_dot(f, x, y)
        f.skewer_end(x, y, h, dy=-8.2 if h == HOLE_A else 7.5)
    f.path(Point(AX, AY).buffer(K.SKEWER_D / 2, 24), "#c8a165", "#6b4f2a", 1.0)
    # 움직임 화살표
    xr = B0[0] + RC + B_RO_TOP + 6
    f.line(xr, e0['yF'] + 4, xr, e1['yF'] + 4, "arr", False, True)
    f.line(pbM[0] - B_RO_TOP - 7, pbM[1] - LOOP - 4, pbM[0] - B_RO_TOP - 7, pbM1[1] - LOOP - 4 + 0.5, "arr", False, True)
    f.arc_arrow(AX, AY, R_O + 3.5, 150, 30)
    # 이름표
    f.label(PEG[0] - 1, PEG[1] + 2, -76, 168, "걸이 꼬치", anchor="start")
    f.label(AX + R_O - 1, AY + 3, 52, 163, "고정 도르래", anchor="start")
    f.label(B0[0] + R_O - 1, B0[1] + 3, 54, 124, NAME_B, anchor="start")
    f.label(M0[0] - R_O + 1, M0[1] - 3, -58, 52, NAME_M, anchor="start")
    f.label(pbM[0] - B_RO_TOP + 2, pbM[1] - LOOP - 14, -58, 26, f"짐 통(동전 {N_LOAD}개)", anchor="start")
    f.label(B0[0] + RC + B_RO_TOP - 1, e0['yF'] - 12, 56, 78, "당김 통", anchor="start")
    f.label((ropes["P"][0][0] + ropes["P"][1][0]) / 2, (ropes["P"][0][1] + ropes["P"][1][1]) / 2, -74, 128, "끈 1", anchor="start")
    f.label(ropes["Q"][1][0], ropes["Q"][1][1], 8, 108, "끈 2", anchor="start")
    f.label(ropes["L"][1][0], ropes["L"][1][1], -22, 45, "끈 3", anchor="start")
    # 범례
    x0, y = 735, 90
    lines = ["꼬치 자르기 (지름 5 mm)", f"{SK_A} mm × 4  {HOLE_A}·{HOLE_PEG}·아래 틀 핀 둘", f"{SK_AXLE} mm × 2  움직도르래 축", f"{SK_PIN_B} mm × 1  위 틀 핀",
             "", "고리", "4 mm × 3, 2 mm × 8", "", "끈(면실, 지름 1.5 mm)", "끈 1  40 cm   끈 2  20 cm   끈 3  15 cm",
             "", "추: 100원 동전", f"짐 통 {N_LOAD}개 + 시험용 3개", "",
             f"당김 통을 {PULL:.0f} mm 당기면", f"짐 통이 {RISE:.1f} mm 올라요({KIN['avg']:.1f} : 1).", "힘은 짐 무게의 약 5분의 1이에요."]
    for ln in lines:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 17
    # 옆에서 본 앞뒤 쌓임
    yb0 = 395
    f.text(735, yb0, "옆에서 본 앞뒤 자리(mm, 뒤판 앞면 = 0)", "t", "start", px=True)
    zx = lambda z: 755 + (z + 6) * 6.2
    rows_ = [("뒤판", -6, 0, "#e8d3b0", "#9a7b4f"), ("고정 도르래", A_Z0, A_Z0 + W, "#f59e0b", "#b45309"), ("아래 도르래", M_Z0, M_Z0 + W, "#f59e0b", "#b45309"),
             ("아래 틀 막대", M_BAR[0], M_BAR[1], "#f59e0b", "#b45309"), ("위 틀 막대", B_BAR[0], B_BAR[1], "#f59e0b", "#b45309"),
             ("위 도르래", B_Z0, B_Z0 + W, "#f59e0b", "#b45309"), (f"끈 1 ({Z_P:g} mm)", Z_P - 0.75, Z_P + 0.75, C_P, C_P), (f"끈 2·통 ({Z_Q:g} mm)", Z_Q - 0.75, Z_Q + 0.75, C_Q, C_Q)]
    for i, (lab, z0, z1, fl, st) in enumerate(rows_):
        yy = yb0 + 22 + i * 27
        f.raw(f'<rect x="{zx(z0):.1f}" y="{yy:.1f}" width="{max(zx(z1) - zx(z0), 2.5):.1f}" height="11" fill="{fl}" stroke="{st}" stroke-width="0.8"/>')
        f.raw(f'<text x="{zx(z1) + 6:.1f}" y="{yy + 10:.1f}" font-size="10.5" fill="#334155">{lab}</text>' if z1 < 14 else
              f'<text x="{zx(z0) - 6:.1f}" y="{yy + 10:.1f}" text-anchor="end" font-size="10.5" fill="#334155">{lab}</text>')
    f.raw(f'<line x1="{zx(0):.1f}" y1="{yb0 + 16}" x2="{zx(0):.1f}" y2="{yb0 + 22 + 8 * 27}" stroke="#94a3b8" stroke-dasharray="3 3"/>')
    return f.save("017-assembly.svg", "017 스페인 바턴 (2) 조립")


def draw_parts():
    f = K.Fig(1020, 960)
    f.text(20, 26, "017 스페인 바턴 (2) — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # 도르래 앞모습·옆모습
    f.at(130, 220, 7.0)
    title(130, 92, "도르래 앞모습 (3개)")
    f.printed(Point(0, 0).buffer(R_O, 96).difference(K.turn_hole()))
    f.path(Point(0, 0).buffer(R_B, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.dimension(-R_O, -R_O - 3, R_O, -R_O - 3, f"Ø{2 * R_O:g}", off=(0, 12))
    f.label(K.TURN_D / 2 * 0.7, -K.TURN_D / 2 * 0.7, 9, -9, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    f.text(0, R_O + 2.2, f"홈 바닥 Ø{2 * R_B:g}", "s")
    f.at(380, 250, 7.0)
    title(380, 92, "도르래 옆모습(뒷면이 아래)")
    side = box(-R_O, 0, R_O, W)
    ext = R_O + 0.3
    run = ext - R_B
    zm = W / 2
    for sg in (-1, 1):
        side = side.difference(Polygon([(sg * R_B, zm - GW / 2), (sg * ext, zm - GW / 2 - run), (sg * ext, zm + GW / 2 + run), (sg * R_B, zm + GW / 2)]))
    f.printed(side)
    f.dimension(-R_O, -2, R_O, -2, f"Ø{2 * R_O:g}", off=(0, 12))
    f.dimension(R_O + 3, 0, R_O + 3, W, f"{W:g}", off=(14, 4))
    f.text(0, W + 2.2, f"V 홈: 깊이 {R_O - R_B:.1f}, 입구 {GW + 2 * (R_O - R_B):.1f}, 날 {(W - GW - 2 * (R_O - R_B)) / 2:.1f}", "s")
    # 틀 막대
    f.at(640, 300, 6.0)
    title(640, 92, "아래 틀 막대 (1개)")
    f.printed(frame_m_shape())
    f.dimension(-BAR_W / 2, -PIN_M - BAR_W / 2 - 3, BAR_W / 2, -PIN_M - BAR_W / 2 - 3, f"{BAR_W:g}", off=(0, 12))
    f.dimension(BAR_W / 2 + 3, -PIN_M, BAR_W / 2 + 3, PIN_M, f"{2 * PIN_M:g}", off=(14, 4))
    f.label(BAR_W / 2 - 1, PIN_M, 9, PIN_M + 4, f"꼬치 구멍 Ø{K.FIT_D:g}", anchor="start")
    f.text(0, PIN_M + BAR_W / 2 + 3, f"두께 {BAR_T:g}(눕혀 뽑기)", "s")
    f.at(830, 300, 6.0)
    title(830, 92, "위 틀 막대 (1개)")
    f.printed(frame_b_shape().difference(Point(0, 0).buffer(0.0)))
    f.dimension(BAR_W / 2 + 3, 0, BAR_W / 2 + 3, PIN_B, f"{PIN_B:g}", off=(14, 4))
    f.dimension(-BAR_W / 2, -BAR_W / 2 - 3, BAR_W / 2, -BAR_W / 2 - 3, f"{BAR_W:g}", off=(0, 12))
    # 통
    f.at(190, 610, 4.4)
    title(190, 478, "동전 통 앞모습 (2개)")
    f.printed(bucket_shape())
    f.path(coins_front(0, 0, N_LOAD), "#cbd5e1", "#475569", 0.8)
    f.path(Point(0, 0).buffer(EYE_R, 24), "#ffffff", "#9a3412", 1.0)
    f.dimension(-B_RO_TOP, B_BOT - 3, B_RO_TOP, B_BOT - 3, f"Ø{2 * B_RO_TOP:g}", off=(0, 12))
    f.dimension(-B_RO_TOP - 4, B_BOT, -B_RO_TOP - 4, HUB_R, f"{HUB_R - B_BOT:.1f}", off=(-14, 0))
    f.label(0, 0, 9, 11, "끈 구멍 Ø3", anchor="start")
    f.label(B_RO_TOP + 2, (B_RIM - HUB_R) / 2, 20, -2, "동전 넣는 틈", anchor="start")
    f.label(-4, B_BOT + B_FLOOR + 2.5, -19, -17, f"동전 {N_LOAD}개", anchor="end")
    f.text(0, B_BOT - 13, f"안지름 위 {2 * (B_RO_TOP - B_WALL):g} · 아래 {2 * (B_RO_BOT - B_WALL):g}, 벽·바닥 {B_WALL:g}", "s")
    # 위에서 본 통
    f.at(520, 620, 4.4)
    title(520, 478, "통 위에서 본 모습")
    ring = Point(0, 0).buffer(B_RO_TOP, 64).difference(Point(0, 0).buffer(B_RO_TOP - B_WALL, 64))
    f.path(Point(0, 0).buffer(COIN_D / 2, 64), "#cbd5e1", "#475569", 0.8)
    f.printed(unary_union([ring, box(-B_RO_TOP + 0.3, -BAR_Z, B_RO_TOP - 0.3, BAR_Z)]))
    f.dimension(-B_RO_TOP, -B_RO_TOP - 3, B_RO_TOP, -B_RO_TOP - 3, f"Ø{2 * B_RO_TOP:g}", off=(0, 12))
    f.text(0, B_RO_TOP + 4, "가로 막대 밑으로 동전을 넣어요", "s")
    # 동전 넣는 법
    f.at(820, 650, 4.4)
    title(820, 478, "동전 넣는 법(가운데를 자른 모습)")
    sv = unary_union([Polygon([(-B_RO_TOP, B_RIM), (B_RO_TOP, B_RIM), (B_RO_BOT, B_BOT), (-B_RO_BOT, B_BOT)])
                      .difference(Polygon([(-B_RO_TOP + B_WALL, B_RIM + 1), (B_RO_TOP - B_WALL, B_RIM + 1), (B_RO_BOT - B_WALL, B_BOT + B_FLOOR), (-B_RO_BOT + B_WALL, B_BOT + B_FLOOR)])),
                      box(-BAR_Z, -HUB_R, BAR_Z, HUB_R)])
    f.printed(sv)
    for i in range(N_LOAD):
        y0 = B_BOT + B_FLOOR + i * COIN_T
        f.path(box(-COIN_D / 2, y0 + 0.05, COIN_D / 2, y0 + COIN_T - 0.05), "#cbd5e1", "#475569", 0.8)
    coin_in = affinity.rotate(box(-COIN_D / 2, -COIN_T / 2, COIN_D / 2, COIN_T / 2), -20, origin=(0, 0))
    f.path(affinity.translate(coin_in, 17, (B_RIM - HUB_R) / 2 + 1), "#f1f5f9", "#475569", 0.8, 1.0, dash="2 2")
    f.line(36, B_RIM + 1, 25, B_RIM + 5, "arr", False, True)
    # 표
    y = 810
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치, 자른 끝은 사포로 다듬어요)",
              f"{SK_A} mm × 4개: 고정 도르래 축({HOLE_A}), 걸이({HOLE_PEG}), 아래 틀 위·아래 핀",
              f"{SK_AXLE} mm × 2개: 움직도르래 둘의 축      {SK_PIN_B} mm × 1개: 위 틀 핀",
              "", "멈춤 고리(공용)", "4 mm × 3개, 2 mm × 8개"]),
        (560, ["사서 쓰는 것",
               "끈: 지름 1.5 mm 안팎 면실 끈 40 cm, 20 cm, 15 cm 각 1줄",
               f"추: 100원 동전 {N_LOAD + 3}개(짐 통 {N_LOAD}개 + 시험용 3개)", "",
               "뽑을 부품", "도르래 3, 아래 틀 1, 위 틀 1, 동전 통 2"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save("017-parts.svg", "017 스페인 바턴 (2) 부품")


def draw_steps():
    e0 = poses()[0]
    M0, B0 = (e0['xM'], e0['yM']), (e0['xB'], e0['yB'])
    ptM, pbM, pbB = pin_pts(e0)
    ropes = rope_xy(e0)
    base = box(-77, 5.5, 77, K.BASE_TOP)
    rng = lambda c: Point(*c).buffer(K.RING_OD / 2, 48)
    A_c = (AX, AY)
    pul = lambda c: Point(*c).buffer(R_O, 64).difference(Point(*c).buffer(K.TURN_D / 2, 24))
    bars = lambda: unary_union([bar_front("M", e0), bar_front("B", e0)])
    peg = rng(PEG)
    buck_load = affinity.translate(bucket_shape(), pbM[0], pbM[1] - LOOP)
    buck_pull = affinity.translate(bucket_shape(), B0[0] + RC, e0['yF'])
    rope_p = LineString(ropes["P"]).buffer(0.8)
    rope_q = LineString(ropes["Q"]).buffer(0.8)
    rope_l = LineString(ropes["L"]).buffer(0.8)
    coins = coins_front(pbM[0], pbM[1] - LOOP, N_LOAD)
    pins_g = unary_union([Point(*p).buffer(K.SKEWER_D / 2 + 0.6, 24) for p in (ptM, pbM, pbB)])
    stackA = [("뒤판", K.BOARD_T, "board"), ("고리4", 4.0, "ring"), ("고리2", 2.0, "ring")]
    steps = [
        dict(cap=f"{HOLE_A} 구멍에 25 mm 꼬치를 꽂고, 4 mm 고리와 2 mm 고리를 뒤판 쪽으로 밀어 넣어요.",
             new=[rng(A_c)], old=[base], sk=[HOLE_A], stack=stackA),
        dict(cap="고정 도르래를 끼우고, 꼬치 끝에 2 mm 고리를 끼워요(0.5 mm 띄워요).",
             new=[pul(A_c), rng(A_c)], old=[base], sk_old=[HOLE_A],
             stack=stackA + [("도르래", W, "new"), ("", Z_RING_B, "gap"), ("고리2", 2, "ring")]),
        dict(cap=f"{HOLE_PEG} 구멍에 25 mm 꼬치를 꽂고, 4 mm 고리 2개를 뒤판 쪽으로 밀어 넣어요.",
             new=[peg], old=[base, pul(A_c), rng(A_c)], sk=[HOLE_PEG], sk_old=[HOLE_A],
             stack=[("뒤판", K.BOARD_T, "board"), ("고리4", 4.0, "ring"), ("고리4", 4.0, "ring")]),
        dict(cap="아래 움직도르래를 만들어요. 틀 막대에 20 mm 꼬치와 도르래를 끼우고 위·아래 구멍에 25 mm 핀을 꽂아요.",
             new=[bar_front("M", e0), pul(M0)], old=[base, pul(A_c), rng(A_c), peg], sk_old=[HOLE_A, HOLE_PEG],
             text=[(M0[0] + 17, M0[1] + PIN_M, "위 핀"), (M0[0] + 17, M0[1] - PIN_M, "아래 핀")]),
        dict(cap="위 움직도르래도 만들어요. 틀 막대에 20 mm 꼬치와 도르래를 끼우고 위 구멍에 15 mm 핀을 꽂아요.",
             new=[bar_front("B", e0), pul(B0)], old=[base, pul(A_c), rng(A_c), peg, bar_front("M", e0), pul(M0)], sk_old=[HOLE_A, HOLE_PEG]),
        dict(cap="끈 1(40 cm)을 걸이에 매고, 아래 도르래 밑을 돌아 고정 도르래를 넘어 위 틀 핀에 매요. 끝마다 2 mm 고리를 끼워요.",
             new=[rope_p], old=[base, pul(A_c), rng(A_c), peg, bars(), pul(M0), pul(B0)], sk_old=[HOLE_A, HOLE_PEG]),
        dict(cap=f"끈 2(20 cm)를 아래 틀의 위 핀에 매고, 위 도르래를 넘겨 당김 통에 매요. 통 줄 구멍은 바닥판 위 {H_F0:.0f} mm.",
             new=[rope_q, buck_pull], old=[base, pul(A_c), rng(A_c), peg, bars(), pul(M0), pul(B0), rope_p], sk_old=[HOLE_A, HOLE_PEG]),
        dict(cap=f"짐 통을 끈 3(15 cm)으로 아래 핀에 달고, 동전 {N_LOAD}개를 넣어요.",
             new=[rope_l, buck_load, coins], old=[base, pul(A_c), rng(A_c), peg, bars(), pul(M0), pul(B0), rope_p, rope_q, buck_pull], sk_old=[HOLE_A, HOLE_PEG]),
        dict(cap=f"당김 통을 천천히 아래로 당겨요. 짐은 {RISE:.1f} mm 올라와요. 자로 재 봐요.",
             old=[base, pul(A_c), rng(A_c), peg, bars(), pul(M0), pul(B0), rope_p, rope_q, rope_l, buck_pull, buck_load, coins], sk_old=[HOLE_A, HOLE_PEG],
             arrows=[(B0[0] + RC + 22, e0['yF'], B0[0] + RC + 22, e0['yF'] - 30)]),
    ]
    return K.step_sheet("017-steps.svg", "017 스페인 바턴 (2) — 만드는 순서", steps,
                        cols=("D", "R"), rows=(1, 15), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """조립 좌표(x·y 뒤판 좌표, z 는 뒤판 앞면에서 앞으로 잰 거리). 이 파일의 입체가 이미 이 좌표라 그대로 쓴다."""
    e0 = poses()[0]
    mv = movers(e0)
    st = statics()
    ropes = rope_pieces(e0)
    ptM, pbM, pbB = pin_pts(e0)

    def tube(names):
        pts = []
        for nm, p, _ in ropes:
            if nm in names:
                pts += p
        return rope_solid(pts, 0.75)

    def sk(name, key, ln):
        return dict(kind="skewer", len=ln, at=name, solid=mv[key] if key in mv else st[key])

    def ring(key, t):
        return dict(kind="ring", t=t, solid=mv[key] if key in mv else st[key])

    def coin(i):
        c = mf.Manifold.cylinder(COIN_T - 0.05, COIN_D / 2, COIN_D / 2, 64).rotate((-90, 0, 0))
        return c.translate((pbM[0], pbM[1] - LOOP + B_BOT + B_FLOOR + i * COIN_T + 0.05, Z_Q))

    coins = [dict(kind="buy", label="100원 동전(짐)", solid=coin(i)) for i in range(N_LOAD)]
    return dict(
        turn=0,
        view=dict(az=-24, el=16, zoom=1.0),
        steps=[
            dict(text=f"무대를 세워 둬요. 먼저 고정 도르래를 만들어요. {HOLE_A} 구멍에 25 mm 꼬치를 뒤에서 꼭 끼우고, 두꺼운 고리(4 mm)와 얇은 고리(2 mm)를 뒤판 앞면까지 밀어 넣어요.",
                 add=[sk(HOLE_A, "A_sk", SK_A), ring("A_r4", 4), ring("A_r2b", 2)]),
            dict(text="도르래를 꼬치에 끼우고, 끝에 얇은 고리(2 mm)를 끼워요. 고리와 도르래 사이를 0.5 mm 띄워 도르래가 잘 돌게 해요.",
                 add=[dict(kind="print", file="017-pulley.stl", solid=st["A"]), ring("A_r2f", 2)]),
            dict(text=f"끈 1 을 맬 걸이를 만들어요. {HOLE_PEG} 구멍에 25 mm 꼬치를 뒤에서 끼우고, 두꺼운 고리(4 mm) 2개를 뒤판 앞면까지 밀어 넣어요.",
                 add=[sk(HOLE_PEG, "peg_sk", SK_PEG), ring("peg_r4a", 4), ring("peg_r4b", 4)]),
            dict(text="아래 움직도르래를 만들어요. 틀 막대의 가운데 구멍에 20 mm 꼬치를 꼭 끼우고 도르래와 얇은 고리(2 mm)를 끼워요. 막대의 위·아래 구멍에는 25 mm 꼬치(핀)를 꼭 끼워요.",
                 add=[dict(kind="print", file="017-frame-m.stl", solid=mv["M_bar"]), sk("아래 틀 축", "M_axle", SK_AXLE),
                      dict(kind="print", file="017-pulley.stl", solid=mv["M"]), ring("M_r2", 2),
                      sk("아래 틀 위 핀", "Mtop", SK_PIN_LONG), sk("아래 틀 아래 핀", "Mbot", SK_PIN_LONG)]),
            dict(text="위 움직도르래를 만들어요. 틀 막대의 가운데 구멍에 20 mm 꼬치를 꼭 끼우고 도르래와 얇은 고리(2 mm)를 끼워요. 막대의 위 구멍에는 15 mm 꼬치(핀)를 꼭 끼워요.",
                 add=[dict(kind="print", file="017-frame-b.stl", solid=mv["B_bar"]), sk("위 틀 축", "B_axle", SK_AXLE),
                      dict(kind="print", file="017-pulley.stl", solid=mv["B"]), ring("B_r2", 2), sk("위 틀 핀", "Bpin", SK_PIN_B)]),
            dict(text="끈 1(40 cm)을 걸이 꼬치에 두세 번 감아 매요. 아래 도르래 왼쪽으로 내려 밑을 돌고, 오른쪽으로 올라 고정 도르래를 넘어 위 틀의 핀에 매요. 두 끝에 얇은 고리(2 mm)를 끼워 매듭이 빠지지 않게 해요.",
                 add=[dict(kind="buy", label="끈 1 (40 cm)", solid=tube({"P1", "Pm", "P2", "Pa", "P3"})), ring("peg_r2", 2), ring("Bpin_r2", 2)]),
            dict(text=f"당김 통을 줄 구멍이 바닥판 위 {H_F0:.0f} mm 에 오게 들고 있어요. 끈 2(20 cm)를 아래 틀의 위 핀에 매고, 위 도르래 홈에 얹어 넘겨 당김 통의 줄 구멍에 매요. 핀 끝에 얇은 고리(2 mm)를 끼워요.",
                 add=[dict(kind="print", file="017-bucket.stl", solid=mv["cradle"]), dict(kind="buy", label="끈 2 (20 cm)", solid=tube({"Q1", "Qb", "Qf"})), ring("Mtop_r2", 2)]),
            dict(text="짐 통을 아래 틀의 아래 핀에 끈 3(15 cm)으로 매달아요. 핀 끝에 얇은 고리(2 mm)를 끼우고, 짐 통에 동전을 넣을 준비를 해요.",
                 add=[dict(kind="print", file="017-bucket.stl", solid=mv["load"]), dict(kind="buy", label="끈 3 (15 cm)", solid=tube({"L"})), ring("Mbot_r2", 2)]),
            dict(text=f"짐 통에 100원 동전 {N_LOAD}개를 눕혀 넣어요. 그리고 당김 통을 천천히 아래로 당겨 보세요. 짐이 올라와요. 당긴 길이와 오른 높이를 자로 재 봐요.",
                 add=coins),
        ])
