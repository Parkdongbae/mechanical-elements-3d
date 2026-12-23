# 160 스프링 발판과 띠 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m160.ts, 키트 src/mm507/kit/k158.ts(K160·treadle160), 설계표 docs/mm507-sheets/160.md.
# 원문: 발판을 밟으면 위의 스프링(휘는 장대)이 휘었다가 발판을 다시 들어 올려요. 둘을 잇는 띠는 도르래를 꼭 한 바퀴 감고 지나가며 도르래를 앞뒤로 번갈아 돌려요.
#
# 원본(모델 × 50 mm)과 같은 것: 장대의 활 모양(반지름 146.75, 가운데 (13, 3.75)), 발판이 -6도까지 내려감, 윗가닥이 앞·아랫가닥이 뒤, 밟으면 도르래가 시계 방향, 끈이 도르래를 한 바퀴 감음.
# 다르게 한 것(까닭은 GUIDE.simplify): 도르래 반지름 17.25 를 13 으로, 발판의 끈 자리 82.5 를 65.5 로(도르래가 도는 각은 모델과 같은 81도), 장대를 왼쪽으로 더 길게, 물림쇠를 장대를 둘러싼 틀로 키움,
#   띠 대신 끈, 도르래에 낮은 턱, 발판 끝을 길게, 발판 앞에 길잡이 기둥(위 끝이 멈춤 턱), 장대 끝 앞에 가림대.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z = 뒤판 앞면에서 앞으로(뒤판 -6~0). 바닥 구멍 1줄은 z 15, 2줄은 z 25.
# 앞뒤 쌓기: 받침판 0~4 · 발판 4.4~12.4 · 도르래 0.4~17.3 · 장대 0.4~29.8(틀 0~29.8) · 가림대 30.3~34.3 · 길잡이 기둥 13~26.9(멈춤 턱 0.4~13)
import io
import math
import os
import re
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity, contains_xy
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 160
NAME = "스프링 발판과 띠"
MODEL = "m160"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_Q, H_C, H_STOP = "I2", "N8", "R5"         # 발판 받침 핀, 도르래 축, 발판 위 멈춤(길잡이 기둥 위 끝)
H_FR = ("A8", "Q15", "Q8")                  # 스프링 틀 꼬치(뒤의 둘은 가림대도 함께 꿰어요)
H_BASE = ("H1", "J1")                       # 받침판을 더 붙잡는 꼬치
H_POST = "바닥 R2"                          # 길잡이 기둥 핀
Q, C, STOP = K.hole(H_Q), K.hole(H_C), K.hole(H_STOP)
POST_X, POST_Z = K.hole(H_POST)[0], K.hole(H_POST)[1] - K.BOARD_FRONT
SKR = K.SKEWER_D / 2

# ── 끈 ──
ROPE_D = 1.5
ROPE_R = ROPE_D / 2
Z_LO, Z_UP = 9.0, 12.0                      # 아랫가닥(뒤), 윗가닥(앞) — 감긴 줄 간격 3
WALK = 1.0

# ── 도르래 ──
R_D = 13.0                                  # 모델 17.25 의 0.75배(발판 팔 82.5 → 65.5 는 0.79배: 둘을 이렇게 줄여 도르래가 도는 각을 모델과 같게)
RC = R_D + ROPE_R
R_FL = 16.35
DR_Z = (0.4, 1.9, 3.9, 7.25, 14.25, 17.25)  # 돋을 뒤, 뒤 턱 뒷면, 비탈 시작, 비탈 끝, 앞 턱 뒷면, 앞면
R_HUB = 6.0
R_CAV = 9.8
WEB = 3.0

# ── 발판 ──
A_S, A_E = 65.5, 7.5                        # 끈 자리(핀에서), 끈 구멍 윗입(막대 가운데선 위)
BAR_H = 11.0
TZ = (4.4, 12.4)                            # 막대 앞뒤
SH_R = 5.0                                  # 받침판과 한 몸인 굴대(속에 꼬치)
BORE_R = SH_R + 0.2
SH_Z1 = 13.6                                # 굴대 곧은 데 끝(그 앞은 모서리만 깎음)
BORE_Z1 = 13.9
CONE = BORE_R - K.TURN_D / 2
HUB_R, HUB_Z1 = 8.0, BORE_Z1 + CONE + 2.2
PAD_S = (112.0, 129.0)                      # 밟는 판
PAD_Z1 = 30.0
PAD_T = 4.0
FOOT_S = (118.5, 123.5)
FOOT_Z1 = 12.4                               # 발 앞 끝(끝을 가볍게 하려고 짧게)
UP_LO = -6.0
S_FING, Z_FING = 121.0, 22.0                # 손가락이 누르는 곳
S2_HOLE = 55.5                              # 끈 끝 매듭 구멍(핀에서)
HOLE_R = 1.4

# ── 받침대 ──
PED_T = 4.0
PED_F = (-16.0, 10.0, 17.0, 4.5)            # 바닥판에 얹히는 발(핀에서 왼쪽, 오른쪽, 앞 끝, 두께)
STOP_R = 6.2                                # 멈춤 턱 반지름(길잡이 기둥 한 몸, 속에 꼬치)
STOP_Z0 = 0.4

# ── 장대 스프링 ──
SC = (13.0, 3.75)                           # 모델 활 가운데
SR = 146.75                                 # 모델 활 반지름
SA0 = 140.8                                 # 물린 곳(도)
S_TIE_X = 44.0
SA_T = math.degrees(math.acos((S_TIE_X - SC[0]) / SR))      # 띠 매는 곳(도) 75.9
LH = ((0.0, 3.7), (8.0, 2.57), (20.0, 2.3), (50.0, 2.13), (90.0, 1.82), (142.0, 1.46))    # 장대 두께(물린 곳에서 거리, 두께)
LG = ((0.0, 0.4), (80.0, 0.4), (142.0, 0.5))                  # 장대와 틀 사이 틈
LZ = (0.4, 29.8)
LB = LZ[1] - LZ[0]
BU = (-8.0, 12.9)                           # 끝 덩이 범위(띠 매는 곳 둘레)
BH = 8.0                                    # 끝 덩이 높이
NECK_U, NECK_H = (-3.5, 3.5), 4.0
NECK_Z = (3.2, LZ[1] - 2.0)                 # 목 앞뒤(감은 끈이 덩이 밖으로 안 나오게)
PIN_U = 8.3                                 # 끝 덩이에 꽂는 길잡이 꼬치(띠 매는 곳에서 오른쪽)
PIN_R = 4.8                                 # 길잡이 꼬치 둘레 살
PIN_DEP = 10.0                              # 길잡이 꼬치가 덩이에 박히는 깊이
PIN_GAP = 0.5                               # 길잡이 꼬치와 가림대 홈 틈(한쪽)
SLIT_W, SLIT_D, SLIT_Z = 1.0, 3.5, 15.5
E_PLA = 3500.0
E_SOFT, E_HARD, H_TOL = 2000.0, 4000.0, 0.1  # 무른·단단한 재료, 장대가 얇게·두껍게 뽑히는 양(mm, n136 과 같음)
CREEP = 0.3                                 # 오래 밟아 둔 장대가 휜 채 굳는 몫(n136 과 같음)
ROOT_R = 1.25                               # 장대 뿌리 둥글림 반지름

# ── 스프링 틀 ──
W_GAP = 0.8
FR_T = 3.8
FR_Z = 29.8
FR_TAIL = 10.0                              # 오른쪽 아래 꼬치 밑으로 늘인 길이
DROP_MARGIN = 1.38

# ── 가림대 ──
KP_Z = (FR_Z + 0.5, FR_Z + 4.5)
KP_W = 11.0

# ── 길잡이 기둥 ──
PO_Z = (13.0, 26.9)
PO_W = 6.0
PO_BR = STOP_R
PIN_D = round(K.SKEWER_D - 0.05, 3)

# ── 꼬치 ──
SK_BACK = -K.BOARD_T - 2.0
SK_PIN = 20                                 # 길잡이 꼬치
SK = {"A8": 40, "Q15": 45, "Q8": 45, H_Q: 35, H_C: 30, H_STOP: 40, H_BASE[0]: 15, H_BASE[1]: 15}
RING_Q = (HUB_Z1 + 0.5, HUB_Z1 + 2.5)
RING_C = (DR_Z[5] + 0.5, DR_Z[5] + 2.5)

# ── 힘·한도 ──
HAND = 10.0
LIM_X, LIM_P, LIM_SK, PEG_PULL = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1, 15.0 / 1.1
PINCH = 35.0 / 1.1
MU_S = (0.2, 0.3, 0.5)
LOCK_NEED = 1.1 * 0.77
PLA, FILL, G9 = 1.24, 0.55, 9.81e-3
CORD, KNOT_EFF, BEND_EFF = 40.0, 0.5, 0.8
FING_R, FING_L, FING_NEED = 8.0, 15.0, 13.2
TOL_V = 0.01


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def cylY(x, z, y0, y1, r, n=48):
    return mf.Manifold.cylinder(y1 - y0, r, r, n).rotate((-90.0, 0.0, 0.0)).translate((x, y0, z))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def rev(pts, seg=128):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(map(float, p)) for p in pts]]), seg)


def _bb_hit(a, b, pad=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[k] - pad < q[k + 3] and q[k] - pad < p[k + 3] for k in range(3))


def ovl(a, b):
    return vol(a ^ b) if _bb_hit(a, b) else 0.0


def gap(a, b, lim=40.0):
    return float(a.min_gap(b, lim)) if _bb_hit(a, b, lim) else lim


def _floor(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2])).simplify(0.004)
    b = m.bounding_box()
    return m.translate((0.0, 0.0, -b[2]))


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def tube(pts, r=ROPE_R, seg=12):
    ball = lambda q: mf.Manifold.sphere(r, seg).translate(tuple(float(v) for v in q))   # noqa: E731
    m = None
    for a, b in zip(pts, pts[1:]):
        cap = mf.Manifold.batch_hull([ball(a), ball(b)])
        m = cap if m is None else m + cap
    return m


def mass_g(m, fill=FILL):
    return vol(m) / 1000 * PLA * fill


def rot2(p, a):
    c, s = math.cos(a), math.sin(a)
    return (p[0] * c - p[1] * s, p[0] * s + p[1] * c)


def _polys(g):
    return list(g.geoms) if hasattr(g, "geoms") else ([] if g.is_empty else [g])


# ═════════════════ 장대 스프링 풀이(가운데선을 짧은 마디로 나눈 휘는 막대, 큰 휨까지) ═════════════════
NL = 90
L_TIE = (SA0 - SA_T) * DEG * SR             # 물린 곳에서 띠 매는 곳까지 가운데선 길이
L_ALL = L_TIE + BU[1]
DS = L_ALL / NL
SJ = np.arange(NL) * DS
P0 = np.array([SC[0] + SR * math.cos(SA0 * DEG), SC[1] + SR * math.sin(SA0 * DEG)])
TH0 = SA0 * DEG - math.pi / 2
THR = SA0 * DEG - (np.arange(NL) + 0.5) * DS / SR - math.pi / 2
LEAF_N = SJ <= L_TIE + BU[0]                # 휘는 마디(끝 덩이는 굳음)
HS = np.interp(SJ, [a for a, _ in LH], [b for _, b in LH])
GS = np.interp(SJ, [a for a, _ in LG], [b for _, b in LG])
LH0, LH1 = LH[0][1], float(np.interp(L_TIE + BU[0], [a for a, _ in LH], [b for _, b in LH]))
_BM = np.eye(NL) - np.eye(NL, k=-1)
DR0 = np.diff(np.concatenate([[TH0], THR]))


def _win_push(win, P):
    """창(자유 자리) 밖으로 나간 점마다 (깊이, 창 쪽 방향). win = (꼭짓점 앞, 뒤, 다각형)"""
    a, b, poly = win
    inn = contains_xy(poly, P[:, 0], P[:, 1])
    idx = np.nonzero(~inn)[0]
    if not len(idx):
        return []
    ab = b - a
    q = P[idx][:, None, :] - a[None]
    t = np.clip((q * ab[None]).sum(2) / (ab ** 2).sum(1)[None], 0, 1)
    d = a[None] + t[..., None] * ab[None] - P[idx][:, None, :]
    dd = np.sqrt((d ** 2).sum(2))
    k = dd.argmin(1)
    return [(int(i), float(dd[n, k[n]]), d[n, k[n]] / max(dd[n, k[n]], 1e-12)) for n, i in enumerate(idx)]


# 틀에 닿을 수 있는 점: (마디, 마디 끝에서 뒤로 되돌아간 길이 비율, 옆으로 떨어진 거리)
_PTS = [(q, sg * HS[q] / 2) for q in range(NL) if LEAF_N[q] and SJ[q] > 3.0 for sg in (1, -1)]
_NLEAF = len(_PTS)
_BOSS_J = int(np.nonzero(~LEAF_N)[0][0]) + 1


def _mat(E):
    """재료: 탄성 하나 또는 (탄성, 장대 두께 어긋남)"""
    return E if isinstance(E, tuple) else (E, 0.0)


def leaf(loads=(), win=None, th0=None, E=E_PLA):
    """장대에 힘을 걸었을 때의 모양. loads = [(물린 곳에서 가운데선 길이, 가운데선에서 옆으로, (Fx, Fy))]. win = 틀 창(닿으면 밀림).
    돌려줌: x, y, th(마디), 굽힘 응력 sig, 띠 매는 곳 S(덩이 목 아랫면), 틀이 미는 힘 R = [(x, y, Fx, Fy)]"""
    E, dh = _mat(E)
    hs = HS + dh
    EI = np.where(LEAF_N, E * LB * hs ** 3 / 12, E * LB * 8.0 ** 3 / 12)
    k = EI / DS
    k[0] *= 2
    Kb = _BM.T @ np.diag(k) @ _BM
    th = THR.copy() if th0 is None else th0.copy()
    kp = 400.0
    boss = [(u, v) for u in (BU[0], NECK_U[0], NECK_U[1]) for v in (BH / 2, -BH / 2)] + [(PIN_U, PIN_R), (PIN_U, -PIN_R), (BU[1], 0.0), (PIN_U, 0.0)]

    def push(P):
        n = len(P) - 1
        return _win_push(win[0], P[:n]) + [(n, d, v) for _, d, v in _win_push(win[1], P[n:])]

    def energy(t):
        c, s = np.cos(t), np.sin(t)
        e = 0.5 * float(k @ (np.diff(np.concatenate([[TH0], t])) - DR0) ** 2)
        for sp, off, f in loads:
            j = min(NL - 1, int(sp / DS))
            x = DS * c[:j].sum() + (sp - j * DS) * c[j] - off * s[j]
            y = DS * s[:j].sum() + (sp - j * DS) * s[j] + off * c[j]
            e -= f[0] * x + f[1] * y
        if win is not None:
            e += 0.5 * kp * sum(d * d for _, d, _ in push(pts_of(c, s)))
        return e

    def pts_of(c, s):
        X, Y = P0[0] + np.cumsum(DS * c), P0[1] + np.cumsum(DS * s)
        q = np.array([a for a, _ in _PTS])
        o = np.array([b for _, b in _PTS])
        A = np.stack([X[q] - o * s[q], Y[q] + o * c[q]], 1)
        jb = _BOSS_J
        x0, y0 = X[jb - 1], Y[jb - 1]
        B = np.array([(x0 + (L_TIE + u - jb * DS) * c[jb] - v * s[jb], y0 + (L_TIE + u - jb * DS) * s[jb] + v * c[jb]) for u, v in boss])
        return np.vstack([A, B])

    def grad_pt(i, d, c, s):
        """점 i 를 방향 d 로 옮기는 마디 각 기울기"""
        if i < _NLEAF:
            q, o = _PTS[i]
            w = np.where(np.arange(NL) <= q, DS, 0.0)
        else:
            q = _BOSS_J
            u, o = boss[i - _NLEAF]
            w = np.where(np.arange(NL) < q, DS, 0.0)
            w[q] = L_TIE + u - q * DS
        gx, gy = -w * s, w * c
        gx[q] -= o * c[q]
        gy[q] -= o * s[q]
        return gx * d[0] + gy * d[1]

    R, mx, e0, lm = [], 1.0, None, 0.0
    for it in range(300):
        c, s = np.cos(th), np.sin(th)
        g = _BM.T @ (k * (np.diff(np.concatenate([[TH0], th])) - DR0))
        H = Kb.copy()
        for sp, off, f in loads:
            j = min(NL - 1, int(sp / DS))
            w = np.zeros(NL)
            w[:j] = DS
            w[j] = sp - j * DS
            dx, dy, ddx, ddy = -w * s, w * c, -w * c, -w * s
            dx[j] -= off * c[j]
            dy[j] -= off * s[j]
            ddx[j] += off * s[j]
            ddy[j] -= off * c[j]
            g -= dx * f[0] + dy * f[1]
            H -= np.diag(ddx * f[0] + ddy * f[1])
        R = []
        if win is not None:
            P = pts_of(c, s)
            for i, d, n in push(P):
                gr = grad_pt(i, n, c, s)
                g -= kp * d * gr
                H += kp * np.outer(gr, gr)
                R.append((P[i, 0], P[i, 1], kp * d * n[0], kp * d * n[1]))
        dt = np.linalg.solve(H + (1e-6 + lm) * np.eye(NL), -g)
        if float(dt @ g) > 0:               # 내려가는 쪽이 아니면 굳기를 더해 다시
            lam = max(0.0, -float(np.linalg.eigvalsh(H)[0])) + 50.0
            dt = np.linalg.solve(H + lam * np.eye(NL), -g)
        mx = float(np.abs(dt).max())
        if mx < 1e-7:
            break
        a = min(1.0, 0.1 / mx)
        e0 = energy(th)
        gd = float(dt @ g)
        while a > 1e-4 and energy(th + a * dt) > e0 + 1e-4 * a * gd + 1e-10:
            a *= 0.5
        lm = max(lm * 4, 1.0) if a <= 0.25 and mx < 0.05 else (lm / 4 if lm > 0.01 else 0.0)      # 닿는 점이 들락날락하면 걸음을 줄임
        th = th + a * dt
    c, s = np.cos(th), np.sin(th)
    X, Y = P0[0] + np.cumsum(DS * c), P0[1] + np.cumsum(DS * s)
    kap = (np.diff(np.concatenate([[TH0], th])) - DR0) / DS
    kap[0] *= 2
    sig = np.where(LEAF_N, E * hs / 2 * kap, 0.0)
    j = min(NL - 1, int(L_TIE / DS))
    w = L_TIE - j * DS
    P = np.array([X[j - 1], Y[j - 1]]) + w * np.array([c[j], s[j]])
    S = P + (NECK_H / 2) * np.array([s[j], -c[j]])
    return dict(X=X, Y=Y, th=th, sig=sig, S=S, P=P, ang=float(th[j]), R=R, it=it, ok=mx < 1e-4, mx=mx, res=float(np.abs(g).max()))


T_TAB = np.linspace(0.0, 4.0, 81)


@lru_cache(None)
def leaf_table(E=E_PLA):
    out, th = [], None
    for T in T_TAB:
        r = leaf([(L_TIE, -NECK_H / 2, (0.0, -T))], th0=th, E=E)
        th = r["th"]
        out.append(r)
    return out


def S_of(T, E=E_PLA):
    tb = leaf_table(E)
    return np.array([np.interp(T, T_TAB, [r["S"][i] for r in tb]) for i in (0, 1)])


@lru_cache(None)
def leaf_at(T, E=E_PLA):
    return leaf([(L_TIE, -NECK_H / 2, (0.0, -T))], E=E)


# ═════════════════ 발판·띠 풀이 ═════════════════
def A_of(up):
    d = rot2((A_S, A_E), up * DEG)
    return (Q[0] + d[0], Q[1] + d[1])


def band(S, A):
    """끈: S 에서 도르래 오른쪽에 닿아 시계 방향으로 한 바퀴 감고 A 로. (들어오는 각, 나가는 각, 윗가닥, 아랫가닥, 온 길이)"""
    dS, dA = (S[0] - C[0], S[1] - C[1]), (A[0] - C[0], A[1] - C[1])
    lS, lA = math.hypot(*dS), math.hypot(*dA)
    ai = math.atan2(dS[1], dS[0]) - math.acos(RC / lS)
    ao = math.atan2(dA[1], dA[0]) + math.acos(RC / lA)
    l1, l2 = math.sqrt(lS ** 2 - RC ** 2), math.sqrt(lA ** 2 - RC ** 2)
    return ai, ao, l1, l2, l1 + l2 + RC * (2 * math.pi + ai - ao)


def up_stop():
    """막대 윗면이 멈춤 턱에 닿는 발판 기울기(도)"""
    d = (STOP[0] - Q[0], STOP[1] - Q[1])
    return (math.atan2(d[1], d[0]) - math.asin((BAR_H / 2 + STOP_R) / math.hypot(*d))) / DEG


UP_HI = up_stop() - 0.3                     # 끈을 맬 때 발판이 멈춤 꼬치에 닿을락 말락 하게


@lru_cache(None)
def rest_T(fill=FILL):
    """발판이 맨 위일 때 끈이 발판 무게를 드는 힘(뉴턴)"""
    m = treadle_local()
    ms = mass_g(m, fill)
    xg = _cx(m)
    return ms * G9 * (xg[0] * math.cos(UP_HI * DEG) - xg[1] * math.sin(UP_HI * DEG)) / A_S


def _cx(m):
    t = K.to_mesh(m)
    return t.center_mass


@lru_cache(None)
def rope_len(E=E_PLA):
    return band(S_of(rest_T(), E), A_of(UP_HI))[4]


@lru_cache(None)
def pose(up, E=E_PLA):
    A, L0 = A_of(up), rope_len(E)
    lo, hi = 0.0, 2.4 * _mat(E)[0] / E_PLA * (1 + _mat(E)[1] / 1.9) ** 3
    for _ in range(45):
        m = (lo + hi) / 2
        if band(S_of(m, E), A)[4] > L0:
            lo = m
        else:
            hi = m
    T = (lo + hi) / 2
    S = S_of(T, E)
    b, r = band(S, A), band(S_of(rest_T(), E), A_of(UP_HI))
    dr = (b[0] - r[0] + (b[2] - r[2]) / RC) / DEG
    return dict(up=up, T=T, S=S, A=A, b=b, drum=dr, wrap=(2 * math.pi + b[0] - b[1]) / DEG, drop=float(S_of(0.0, E)[1] - S[1]))


UPS = [float(u) for u in np.linspace(UP_HI, UP_LO, 13)]


# ═════════════════ 장대·틀 모양 ═════════════════
def boss2d(grow=0.0, neck=False):
    """끝 덩이(띠 매는 곳이 원점, 오른쪽이 끝)"""
    g = unary_union([box(BU[0], -BH / 2, PIN_U, BH / 2), Point(PIN_U, 0).buffer(PIN_R, 48)])
    if neck:
        g = g.difference(box(NECK_U[0], NECK_H / 2, NECK_U[1], 9)).difference(box(NECK_U[0], -9, NECK_U[1], -NECK_H / 2))
    return g.buffer(grow, join_style=2) if grow else g


def leaf2d(r, g=0.0):
    """휘는 부분의 평면 모양(물린 틀 속으로 2 mm 들어감). g = 1 이면 틀과의 틈까지 두른 모양"""
    n = int(LEAF_N.sum())
    x = np.concatenate([[P0[0] - 2.0 * math.cos(TH0), P0[0]], r["X"][:n]])
    y = np.concatenate([[P0[1] - 2.0 * math.sin(TH0), P0[1]], r["Y"][:n]])
    th = np.concatenate([[TH0, TH0], r["th"][1:n], [r["th"][n]]])
    h = np.concatenate([[LH0, LH0], np.append(HS[1:n], LH1)]) / 2 + g * np.concatenate([[GS[0], GS[0]], GS[1:n + 1]])
    up_ = list(zip(x - h * np.sin(th), y + h * np.cos(th)))
    dn = list(zip(x + h * np.sin(th), y - h * np.cos(th)))
    return Polygon(up_ + dn[::-1]).buffer(0)


@lru_cache(None)
def pin_path():
    """길잡이 꼬치 가운데가 지나는 길(쉴 때부터 가장 많이 휜 때까지)"""
    out = []
    for T in np.linspace(0.0, window2d()[1], 25):
        r = leaf_at(round(float(T), 4))
        d = rot2((PIN_U, 0.0), r["ang"])
        out.append((float(r["P"][0]) + d[0], float(r["P"][1]) + d[1]))
    return out


def pin_slot2d(grow=0.0):
    """가림대 홈(grow = 꼬치 반지름이면 실제 홈, 0 이면 꼬치 가운데가 다닐 수 있는 자리)"""
    p = pin_path()
    return LineString([(p[0][0], p[0][1] + 2.0)] + p + [(p[-1][0] + (p[-1][0] - p[-2][0]) / 2, p[-1][1] - 2.0)]).buffer(PIN_GAP + grow, 32)


@lru_cache(None)
def win_segs():
    out = []
    for w in (window2d()[0].simplify(0.01), pin_slot2d().simplify(0.005)):
        p = np.array(w.exterior.coords)
        out.append((p[:-1], p[1:], w))
    return tuple(out)


def put_boss(g, r):
    return affinity.translate(affinity.rotate(g, r["ang"] / DEG, origin=(0, 0)), *r["P"])


@lru_cache(None)
def window2d():
    """장대가 지나가는 자리(쉴 때부터 가장 많이 휜 때까지)에 틈을 두른 창"""
    T1 = pose(UP_LO)["T"]
    Sy = [r["S"][1] for r in leaf_table()]
    low = S_of(T1)[1] - DROP_MARGIN
    Tm = float(np.interp(-low, [-v for v in Sy], T_TAB))
    tail = box(BU[1] - 0.1, -1.0, BU[1] + 5.0, BH / 2)        # 끈 끝이 지나갈 자리
    parts = []
    for T in np.linspace(0.0, Tm, 31):
        r = leaf_at(round(float(T), 4))
        parts += [leaf2d(r, 1.0), put_boss(boss2d(W_GAP), r), put_boss(tail, r)]
    w = unary_union(parts).buffer(1.2).buffer(-1.2)
    n = (math.cos(TH0), math.sin(TH0))
    q = (-n[1], n[0])
    back = Polygon([(P0[0] + a * n[0] + b * q[0], P0[1] + a * n[1] + b * q[1]) for a, b in ((0, -30), (0, 30), (-30, 30), (-30, -30))])
    return unary_union([w, root_relief()[0]]).difference(back), Tm


def _root():
    """장대가 틀 속으로 들어간 뿌리(한 몸이라 겹침 검사에서 뺌)"""
    n, q = (math.cos(TH0), math.sin(TH0)), (-math.sin(TH0), math.cos(TH0))
    return K.prism(Polygon([(P0[0] + a * n[0] + b * q[0], P0[1] + a * n[1] + b * q[1]) for a, b in ((0, -9), (0, 9), (-9, 9), (-9, -9))]), -1.0, 40.0)


SLOT_X = (40.0, 46.0)                       # 끈이 틀 아래를 지나는 홈
SLOT_Z0 = Z_UP - 2.0


def root_relief():
    """장대 뿌리 양옆에 파는 둥근 자리(물린 면과 장대 면에 함께 닿는 원 둘)와, 뿌리에 남는 둥근 살"""
    n, q, h = np.array([math.cos(TH0), math.sin(TH0)]), np.array([-math.sin(TH0), math.cos(TH0)]), LH0 / 2
    cs, fs = [], []
    for sg in (1, -1):
        c = Point(*(P0 + ROOT_R * n + sg * (h + ROOT_R) * q)).buffer(ROOT_R, 48)
        k = Polygon([tuple(P0 + a * n + sg * b * q) for a, b in ((0, h - 0.05), (ROOT_R, h - 0.05), (ROOT_R, h + ROOT_R), (0, h + ROOT_R))])
        cs.append(c)
        fs.append(k.difference(c))
    return unary_union(cs), unary_union(fs)


@lru_cache(None)
def frame2d():
    w, _ = window2d()
    root = LineString([(SC[0] + SR * math.cos(a * DEG), SC[1] + SR * math.sin(a * DEG)) for a in np.linspace(SA0 - 1.0, SA0 + 2.0, 9)]).buffer(8.0)
    # 끈 홈이 있는 곳은 아래로 더 두껍게
    yb = lambda x: w.intersection(LineString([(x, 60.0), (x, 170.0)])).bounds[1]   # noqa: E731
    shelf = LineString([(x, yb(x) - FR_T / 2 - 1.2) for x in np.linspace(SLOT_X[0] - 7.0, SLOT_X[1] + 7.5, 7)]).buffer(FR_T / 2 + 1.2)
    outer = unary_union([w.buffer(FR_T, join_style=1), root, shelf])
    for h in H_FR:
        x, y = K.hole(h)
        b = Point(x, y).buffer(K.FIT_D / 2 + 2.6, 48)
        near = outer.intersection(Point(x, y).buffer(24.0))
        outer = unary_union([outer, b] + ([unary_union([b, Point(near.centroid).buffer(4.0)]).convex_hull] if not near.is_empty else []))
    x, y = K.hole(H_FR[2])
    outer = unary_union([outer, LineString([(x, y), (x, y - FR_TAIL)]).buffer(K.FIT_D / 2 + 2.6, 48)])      # 앞으로 젖혀질 때 뒤판에 대이는 끝을 낮춰 꼬치가 덜 뽑히게
    outer = outer.buffer(2.0).buffer(-2.0)
    free = w.difference(leaf2d(leaf_at(0.0))).difference(root_relief()[1])          # 장대 뿌리의 안쪽 모서리를 둥글게
    return outer, free


@lru_cache(None)
def boss_solid(T=0.0):
    """장대 끝 덩이(조립 좌표)"""
    r = leaf_at(round(float(T), 4))
    b = K.prism(boss2d(), *LZ)
    n0, n1 = NECK_U
    b -= bx(n0, n1, NECK_H / 2, 9, -1, 30) + bx(n0, n1, -9, -NECK_H / 2, -1, 30) + bx(n0, n1, -9, 9, -1, NECK_Z[0]) + bx(n0, n1, -9, 9, NECK_Z[1], 40)
    b -= cylY(0.0, Z_UP, -9.0, 9.0, HOLE_R, 24)
    b -= cyl(K.FIT_D / 2, LZ[1] - PIN_DEP, LZ[1] + 1, PIN_U, 0.0, 48)
    b -= bx(NECK_U[1] - 0.5, BU[1] + 1, BH / 2 - SLIT_D, BH, SLIT_Z - SLIT_W / 2, SLIT_Z + SLIT_W / 2)
    return b.rotate((0, 0, r["ang"] / DEG)).translate((*map(float, r["P"]), 0.0))


@lru_cache(None)
def leaf_solid(T=0.0):
    """장대와 끝 덩이(조립 좌표)"""
    return K.prism(leaf2d(leaf_at(round(float(T), 4))), *LZ) + boss_solid(T)


@lru_cache(None)
def frame_only():
    outer, free = frame2d()
    w, _ = window2d()
    hol = unary_union([K.fit_hole(*K.hole(h)) for h in H_FR])
    m = K.prism(outer.difference(w).difference(hol), 0.0, FR_Z)
    m -= bx(*SLOT_X, 90.0, window2d()[0].centroid.y - 5.0, SLOT_Z0, FR_Z + 1.0) ^ K.prism(outer.difference(w), 0.0, FR_Z)
    m -= K.prism(w.buffer(0.3).difference(Point(*P0).buffer(6.0)), FR_Z - 0.6, FR_Z + 1.0)      # 첫 층이 눌려 퍼져도 장대가 틀에 안 붙게 틈을 넓힘
    return m


@lru_cache(None)
def spring_asm():
    """틀과 장대를 한 단면으로 합쳐 세움(따로 세워 붙이면 뿌리의 가는 모서리에서 STL 이 샘)"""
    outer, _ = frame2d()
    w, _ = window2d()
    cs, fs = root_relief()
    hol = unary_union([K.fit_hole(*K.hole(h)) for h in H_FR])
    fr = outer.difference(w)
    sec = unary_union([fr, leaf2d(leaf_at(0.0)), fs.buffer(-0.03).buffer(0.08).difference(cs)]).buffer(0.02).buffer(-0.02).simplify(0.004)
    m = K.prism(sec.difference(hol), LZ[0], FR_Z) + K.prism(fr.buffer(-0.01).difference(hol), 0.0, LZ[0] + 0.2)
    m -= bx(*SLOT_X, 90.0, w.centroid.y - 5.0, SLOT_Z0, FR_Z + 1.0)
    m -= K.prism(w.buffer(0.3).difference(w.buffer(-0.1)).difference(Point(*P0).buffer(6.0)), FR_Z - 0.6, FR_Z + 1.0)
    return m + boss_solid(0.0)


def spring_print():
    return _floor(spring_asm().rotate((0.0, 180.0, 0.0)))


def pin_solid(T):
    r = leaf_at(round(float(T), 4))
    d = rot2((PIN_U, 0.0), r["ang"])
    return cyl(SKR, LZ[1] - PIN_DEP + 0.05, LZ[1] - PIN_DEP + 0.05 + SK_PIN, float(r["P"][0]) + d[0], float(r["P"][1]) + d[1], 40)


# ═════════════════ 도르래 ═════════════════
@lru_cache(None)
def drum_local():
    z = [DR_Z[5] - v for v in DR_Z][::-1]    # 앞면이 바닥
    za, zb, zc, zd, ze, zh = z               # 0, 앞 턱 끝, 통 끝, 비탈 끝, 뒤 턱 끝, 돋을 끝
    m = rev([(0, 0), (R_FL, 0), (R_FL, zb), (R_D, zb), (R_D, zc), (R_FL, zd), (R_FL, ze), (R_CAV, ze), (R_CAV, WEB), (R_HUB, WEB), (R_HUB, zh), (0, zh)])
    m -= cyl(K.TURN_D / 2, -1, zh + 1)
    m -= bx(-1.0, 1.0, R_HUB + 1.0, R_FL + 1.0, -1.0, 1.0)        # 앞면 눈금 줄
    return m


def drum_asm(deg=0.0):
    return drum_local().rotate((0.0, 180.0, 0.0)).rotate((0, 0, deg)).translate((*C, DR_Z[5]))


# ═════════════════ 발판 ═════════════════
@lru_cache(None)
def treadle_local():
    """핀이 원점, 막대가 오른쪽(조립 z)"""
    h2 = BAR_H / 2
    bar = unary_union([box(0, -h2, FOOT_S[1], h2),
                       Polygon([(A_S - 9, h2 - 0.5), (A_S - 4, A_E), (A_S + 4, A_E), (A_S + 9, h2 - 0.5)]),
                       box(PAD_S[0], h2 - PAD_T, PAD_S[1], h2).buffer(-1.0).buffer(1.0)])
    fy = foot_y()
    up = UP_LO * DEG
    c0 = rot2((FOOT_S[0], fy), 0)
    foot = Polygon([(FOOT_S[0], h2 - 1), (FOOT_S[1], h2 - 1)] + [(s_, _base_y(s_)) for s_ in (FOOT_S[1], FOOT_S[0])])
    pad = box(PAD_S[0], h2 - PAD_T, PAD_S[1], h2).buffer(-1.0).buffer(1.0)
    m = K.prism(bar, *TZ) + K.prism(foot, TZ[0], FOOT_Z1) + K.prism(pad, TZ[0], PAD_Z1) + cyl(HUB_R, TZ[0], HUB_Z1)
    m -= cyl(K.TURN_D / 2, 0, HUB_Z1 + 1) + cyl(BORE_R, 0, BORE_Z1) + mf.Manifold.cylinder(CONE, BORE_R, K.TURN_D / 2, 64).translate((0, 0, BORE_Z1))
    for s_ in (A_S, S2_HOLE):
        m -= cylY(s_, Z_LO, -20.0, 20.0, HOLE_R, 24)
    return m


def _base_y(s_):
    """발판이 가장 낮을 때 바닥판 윗면이 발판 좌표에서 오는 높이(핀에서 s_)"""
    return (K.BASE_TOP - Q[1] - s_ * math.sin(UP_LO * DEG)) / math.cos(UP_LO * DEG)


def foot_y():
    return _base_y(sum(FOOT_S) / 2)


def treadle_asm(up):
    return treadle_local().rotate((0, 0, up)).translate((*Q, 0.0))


# ═════════════════ 받침대·가림대·길잡이 기둥 ═════════════════
def pedestal2d():
    y0 = K.BASE_TOP
    bell = affinity.translate(Polygon([(-18, y0), (18, y0), (18, y0 + 4), (14.0, y0 + 7), (13.0, y0 + 13), (13.0, 30), (13.0, 44), (-13.0, 44), (-13.0, 30), (-13.0, y0 + 13), (-14.0, y0 + 7), (-18, y0 + 4)]), Q[0], 0.0)
    lobes = [LineString([K.hole(h), (Q[0], K.hole(h)[1])]).buffer(6.2) for h in H_BASE]
    g = unary_union([bell, Point(Q[0], 44.0).buffer(13.0, 64), *lobes]).buffer(2.0).buffer(-2.0)
    return g


@lru_cache(None)
def pedestal_asm():
    """받침판: 종 모양 받침대 + 굴대 + 바닥판에 얹히는 발(한 몸)"""
    m = K.prism(pedestal2d(), 0.0, PED_T)
    ch = 0.3
    sh = cyl(SH_R, PED_T - 0.2, SH_Z1, *Q) + mf.Manifold.cylinder(ch, SH_R, SH_R - ch, 64).translate((*Q, SH_Z1))
    ft = bx(Q[0] + PED_F[0], Q[0] + PED_F[1], K.BASE_TOP, K.BASE_TOP + PED_F[3], 0.0, PED_F[2])
    return m + sh + ft - K.prism(unary_union([K.fit_hole(*K.hole(h)) for h in (H_Q, *H_BASE)]), -1.0, 40.0)


@lru_cache(None)
def keeper_asm():
    a, b = K.hole(H_FR[1]), K.hole(H_FR[2])
    slot = pin_slot2d(SKR)
    g = unary_union([Point(*a).buffer(KP_W / 2, 48), Point(*b).buffer(KP_W / 2, 48), slot.buffer(3.0)]).convex_hull
    m = K.prism(g.difference(unary_union([K.fit_hole(*a), K.fit_hole(*b), slot])), *KP_Z)
    for p in (a, b):
        m += K.prism(Point(*p).buffer(K.FIT_D / 2 + 2.2, 48).difference(K.fit_hole(*p)), FR_Z, KP_Z[0] + 0.1)
    return m


@lru_cache(None)
def post_asm():
    x, y = STOP
    g = unary_union([box(x - PO_W / 2, K.BASE_TOP, x + PO_W / 2, y), Point(x, y).buffer(PO_BR - 0.05, 48)])
    m = K.prism(g, *PO_Z)
    m = m + cyl(STOP_R, STOP_Z0, PO_Z[0] + 0.2, x, y) - K.prism(K.fit_hole(x, y), -1.0, 40.0)      # 뒤판까지 닿는 멈춤 턱
    pin = cylY(POST_X, POST_Z, 0.3, K.BASE_TOP + 0.5, PIN_D / 2) ^ bx(-200, 200, -5, 20, 0, PO_Z[1])
    return m + pin


# ═════════════════ 끈 ═════════════════
KNOT_D = 4.0


def rope_pts(p, n=48, walk=0.0):
    """끈 가운데선(조립 좌표): 덩이 구멍, 윗가닥, 도르래 한 바퀴(앞에서 뒤로), 아랫가닥, 발판 구멍"""
    ai, ao = p["b"][0], p["b"][1]
    w = 2 * math.pi + ai - ao
    rr = RC / math.cos(w / n / 2)
    pts = [(p["S"][0], p["S"][1], Z_UP)]
    for k in range(n + 1):
        a = ai - w * k / n
        pts.append((C[0] + rr * math.cos(a), C[1] + rr * math.sin(a), Z_UP + walk + (Z_LO - Z_UP) * k / n))
    pts.append((p["A"][0], p["A"][1], Z_LO))
    return pts


def rope_solid(p, walk=0.0):
    return tube(rope_pts(p, walk=walk))


def lash_solid(p):
    """끝 덩이 목에 두 번 감은 끈"""
    r = leaf_at(round(p["T"], 4))
    q = ROPE_R + 0.02
    y, z0, z1 = NECK_H / 2 + q, NECK_Z[0] - q, NECK_Z[1] + q
    m = tube([(0, -NECK_H / 2, Z_UP), (0, y, Z_UP), (-1.7, y, z1), (-1.7, -y, z1), (-1.7, -y, z0), (-1.7, y, z0), (1.7, y, z1), (1.7, -y, z1), (1.7, -y, z0), (1.7, y, z0), (1.7, y, SLIT_Z), (NECK_U[1] - 0.6, y, SLIT_Z)])
    return m.rotate((0, 0, r["ang"] / DEG)).translate((*map(float, r["P"]), 0.0))


def tie_solid(up):
    """발판 아래를 지나 뒤 구멍으로 올라와 매듭"""
    y = BAR_H / 2 + ROPE_R + 0.02
    m = tube([(A_S, A_E, Z_LO), (A_S, -y, Z_LO), (S2_HOLE, -y, Z_LO), (S2_HOLE, y, Z_LO)]) + mf.Manifold.sphere(KNOT_D / 2, 20).translate((S2_HOLE, BAR_H / 2 + KNOT_D / 2, Z_LO))
    return m.rotate((0, 0, up)).translate((*Q, 0.0))


def path_len(pts):
    return sum(float(np.linalg.norm(np.subtract(b, a))) for a, b in zip(pts, pts[1:]))


# ═════════════════ 고정된 것·움직이는 것 ═════════════════
def ring(xy, z):
    return cyl(K.RING_OD / 2, z[0], z[1], *xy) - cyl(K.RING_D / 2, z[0] - 1, z[1] + 1, *xy)


@lru_cache(None)
def statics():
    out = {"스프링 틀": frame_only(), "가림대": keeper_asm(), "받침판": pedestal_asm(), "길잡이 기둥": post_asm(),
           "발판 고리": ring(Q, RING_Q), "도르래 고리": ring(C, RING_C)}
    hs = None
    for h, L in SK.items():
        out[f"꼬치 {h}"] = cyl(SKR, SK_BACK, SK_BACK + L, *K.hole(h), 40)
        c = cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 40)
        hs = c if hs is None else hs + c
    out["뒤판"] = bx(*K.BOARD_X, *K.BOARD_Y, -K.BOARD_T, 0.0) - hs
    out["바닥판"] = bx(K.BOARD_X[0] - 5, K.BOARD_X[1] + 5, 0.0, K.BASE_TOP, -33.0, 63.0) - cylY(POST_X, POST_Z, -1, 9, K.FIT_D / 2)
    return out


def movers(up):
    p = pose(up)
    return {"발판": treadle_asm(up), "도르래": drum_asm(p["drum"]), "장대": leaf_solid(p["T"]) - _root(), "끈": rope_solid(p), "맨 끈": lash_solid(p), "끈 매듭": tie_solid(up), "길잡이 꼬치": pin_solid(p["T"])}


# ═════════════════ 힘: 장대 ═════════════════
S_MAX = PAD_S[1]                            # 발판에서 힘이 가장 멀리 걸리는 곳
T_HAND = HAND * S_MAX / A_S                 # 끈을 붙잡고(또는 덩이가 틀에 닿은 채) 발판을 손 10 뉴턴으로 밟을 때 끈 힘


def side_bend(s, h, b, E, s_load, P, s_stop, gap_):
    """앞뒤로 굽는 장대: 물린 곳 s[0], 힘 P 가 s_load 에, s_stop 에서 gap_ 만큼 휘면 막힘. (응력 배열, 막는 힘)"""
    EI = E * h * b ** 3 / 12.0
    M1, m = P * np.clip(s_load - s, 0.0, None), np.clip(s_stop - s, 0.0, None)
    tz = lambda f: float(((f[1:] + f[:-1]) / 2 * np.diff(s)).sum())   # noqa: E731
    R = max(0.0, (tz(M1 * m / EI) - gap_) / tz(m * m / EI))
    return np.abs(M1 - R * m) / (h * b ** 2 / 6.0), R


def twist_split(s, h, sl):
    """폭 가장자리를 눌러 생기는 비틀림을 물린 곳이 받는 몫(나머지는 틀에 눌린 끝 덩이): 두께 세제곱에 반비례해 비틀리는 막대의 두 끝이 붙잡힌 때"""
    c = 1.0 / h ** 3
    return float(c[s >= sl].sum() / c.sum())


def root_kt():
    """장대 뿌리(두꺼운 틀로 이어지는 곳)의 응력 집중: 단이 진 납작한 막대의 굽힘 0.907 (r/h)^-0.333(단 높이 3배일 때의 맞춤식), 1.5 보다 작으면 다른 번호와 같은 1.5"""
    return max(1.5, 0.907 * (ROOT_R / LH0) ** (-1 / 3))


LEAF_S = (12.0, 23.0, 31.0, 39.0, 47.0, 54.0, 62.0, 70.0, 78.0, 86.0, 94.0, 101.0, 109.0, 117.0, 125.0, 132.0, 140.0, 148.0, 156.0)


@lru_cache(None)
def leaf_cases(E=E_PLA, spots=LEAF_S):
    """손 10 뉴턴을 장대 어디에나(가장 나쁜 단단한 장대는 19곳, 나머지는 하나 걸러 10곳), 앞에서 본 8방향 + 앞뒤로 섞은 방향, 폭의 앞·뒤 가장자리에 걸 때 가장 큰 당김 응력.
    상태 셋: 발판을 놓은 때(끈 처짐), 발판을 끝까지 밟은 때, 끈을 너무 짧게 매어 끝 덩이가 틀에 먼저 닿은 채 발판을 10 뉴턴으로 밟을 때"""
    win = win_segs()
    out, push, shear = {}, 0.0, 0.0
    n = LEAF_N
    s, h = SJ[n], HS[n] + _mat(E)[1]
    kt = np.where(s <= ROOT_R + DS, root_kt(), 1.0)
    for nm, T in (("놓은 때", 0.0), ("끝까지 밟은 때", pose(UP_LO, E)["T"]), ("끈이 너무 짧을 때", T_HAND)):
        ld = [(L_TIE, -NECK_H / 2, (0.0, -T))] if T else []
        base = leaf(ld, win=win, E=E)
        b0 = np.abs(base["sig"][n]) * kt
        worst = (float(b0.max()), 0.0, "손 안 댐")
        bad = 0
        for sl in spots:
            sz, _ = side_bend(s, h, LB, _mat(E)[0], sl, HAND, L_TIE + PIN_U, KP_Z[0] - LZ[1])
            for d in range(0, 360, 45):
                a = d * DEG
                r = leaf(ld + [(sl, 0.0, (HAND * math.cos(a), HAND * math.sin(a)))], win=win, th0=base["th"], E=E)
                bad += not r["ok"]
                sr = np.abs(r["sig"][n]) * kt
                sf = sr - b0
                if sl < L_TIE + BU[0]:
                    f = twist_split(s, h, sl) if T == T_HAND else 1.0      # 끈이 끝 덩이를 틀에 누르고 있으면 두 끝이 나눠 받음
                    Mt = np.where(s < sl, f, 1.0 - f) * HAND * LB / 2
                else:                                     # 끝 덩이를 누르면 덩이가 틀에 닿을 때까지의 힘만 장대를 비틂
                    q_ = (-math.sin(r["ang"]), math.cos(r["ang"]))
                    Mt = 0.0 * s + max(0.0, abs(HAND * (math.cos(a) * q_[0] + math.sin(a) * q_[1])) - sum(abs(v[2] * q_[0] + v[3] * q_[1]) for v in r["R"])) * LB / 2
                tau = 3 * Mt / (LB * h ** 2)
                shear = max(shear, float(tau.max()))
                for ph in (0.0, 30.0, 60.0, 90.0):
                    c_, s_ = math.cos(ph * DEG), math.sin(ph * DEG)
                    sg = b0 + np.maximum(sf, 0) * c_ + sz * kt * s_ if ph else sr
                    p1 = sg / 2 + np.sqrt(sg ** 2 / 4 + (tau * c_) ** 2)
                    if p1.max() > worst[0]:
                        worst = (float(p1.max()), float(s[p1.argmax()]), f"물린 곳에서 {sl:.0f} mm 를 {d}도 쪽으로(앞뒤 섞임 {ph:.0f}도)")
                if r["R"]:
                    push = max(push, max(math.hypot(q[2], q[3]) for q in r["R"]))
        out[nm] = worst + (bad, float(b0.max()), shear)
    return out


# ═════════════════ 힘: 그 밖 ═════════════════
def s_stop():
    """막대가 멈춤 턱에 닿는 곳(핀에서)"""
    return math.sqrt((STOP[0] - Q[0]) ** 2 + (STOP[1] - Q[1]) ** 2 - (BAR_H / 2 + STOP_R) ** 2)


def z_tube(r1, r0):
    return math.pi * (r1 ** 4 - r0 ** 4) / (4 * r1)


Z_SH, Z_ST = z_tube(SH_R, K.FIT_D / 2), z_tube(STOP_R, K.FIT_D / 2)


def sec_z(b, h):
    return b * h ** 2 / 6.0


Z_SK = math.pi * K.SKEWER_D ** 3 / 32


@lru_cache(None)
def frame_arms():
    """틀 위 팔·아래 팔의 가장 얇은 살(평면)과 끈 홈 자리 살"""
    outer, _ = frame2d()
    w = window2d()[0]
    g = outer.difference(w)
    top, low = 99.0, 99.0
    for x in np.arange(-75.0, 38.0, 1.0):
        seg = LineString([(x, 60.0), (x, 172.0)]).intersection(g)
        ys = sorted((q.bounds[1], q.bounds[3]) for q in _polys(seg))
        c = lambda y: max(0.2, abs((y - SC[1])) / math.hypot(x - SC[0], y - SC[1]))   # noqa: E731
        low = min(low, (ys[0][1] - ys[0][0]) * c(ys[0][1]))
        top = min(top, (ys[-1][1] - ys[-1][0]) * c(ys[-1][0]))
    sl = 99.0
    for x in np.arange(SLOT_X[0], SLOT_X[1] + 0.1, 0.5):
        seg = _polys(LineString([(x, 60.0), (x, w.centroid.y)]).intersection(g))
        sl = min(sl, sum(q.length for q in seg) * 0.8)       # 아래 팔이 비스듬한 만큼(약 35도) 줄여 잡음
    return top, low, sl


@lru_cache(None)
def stresses():
    """[(이름, 응력, 한도)] — 손 10 뉴턴이 가장 나쁜 곳·방향에 걸릴 때"""
    out = []
    A8, Q15, Q9 = (K.hole(h) for h in H_FR)
    top, low, slot = frame_arms()
    L = math.dist(A8, Q15)
    out.append(("틀 위 팔(손으로 가운데를 밀 때)", HAND * L / 4 / sec_z(FR_Z, top), LIM_P))
    a = Q9[0] - S_TIE_X
    Ll = Q9[0] - A8[0]
    M = T_HAND * a * (Ll - a) / Ll + HAND * Ll / 4
    out.append(("틀 아래 팔(끈이 당기고 손으로도 밀 때)", M / sec_z(FR_Z, low), LIM_P))
    x = SLOT_X[0]
    Ms = T_HAND * a * (Ll - a) / Ll + HAND * (Q9[0] - x) / 2
    out.append(("틀 아래 끈 홈 자리", Ms / sec_z(SLOT_Z0, slot), LIM_P))
    # 가림대: 홈 옆 살이 길잡이 꼬치에 밀리거나 앞으로 당겨질 때
    k0, k1 = Q9[1], Q15[1]
    sec = K.D.man_slice(keeper_asm(), (KP_Z[0] + KP_Z[1]) / 2)
    ws = []
    for y in np.arange(pin_path()[-1][1], pin_path()[0][1], 2.0):
        for q in _polys(LineString([(20, y), (90, y)]).intersection(sec)):
            ws.append(q.length)
    wm = min(ws)
    Mk = HAND * (k1 - k0) / 4
    out.append(("가림대 앞뒤로", Mk / (2 * sec_z(wm, KP_Z[1] - KP_Z[0])), LIM_P))
    span = pin_path()[0][1] - pin_path()[-1][1] + 9.0
    out.append(("가림대 홈 옆 살(길잡이 꼬치가 옆으로 밀 때)", HAND * span / 8 / sec_z(KP_Z[1] - KP_Z[0], wm), LIM_P))
    out.append(("길잡이 꼬치", HAND * (LZ[1] - PIN_DEP + SK_PIN - LZ[1]) / Z_SK, LIM_SK))
    nk = NECK_Z[1] - NECK_Z[0] - 2 * HOLE_R
    out.append(("끝 덩이 목", HAND * (BU[1] - NECK_U[0]) / sec_z(nk, NECK_H), LIM_P))
    # 발판
    zb = TZ[1] - TZ[0]
    out.append(("발판 막대: 끈 구멍", HAND * (S_MAX - A_S) / sec_z(zb - 2 * HOLE_R, BAR_H), LIM_P))
    Rh = T_HAND - HAND
    out.append(("발판 막대: 매듭 구멍", Rh * S2_HOLE / sec_z(zb - 2 * HOLE_R, BAR_H), LIM_P))
    out.append(("발판 막대: 멈춤 꼬치에 걸고 들 때", HAND * (S_MAX - s_stop()) / sec_z(zb, BAR_H), LIM_P))
    s_p = (POST_X - Q[0])
    out.append(("발판 막대: 옆으로 당길 때", HAND * (S_MAX - s_p + PO_W / 2) / sec_z(BAR_H, zb), LIM_P))
    tq = HAND * (PAD_Z1 - (TZ[0] + TZ[1]) / 2)
    tau = tq / (0.208 * BAR_H * zb ** 2)
    sb = HAND * (S_MAX - A_S) / sec_z(zb - 2 * HOLE_R, BAR_H)
    out.append(("발판 막대: 밟는 판 앞 끝을 누를 때 비틀림과 굽힘", sb / 2 + math.hypot(sb / 2, tau), LIM_P))
    out.append(("밟는 판 뿌리(층 사이)", HAND * (PAD_Z1 - TZ[1]) / sec_z(PAD_S[1] - PAD_S[0], PAD_T), LIM_X))
    out.append(("발 뿌리", HAND * (BAR_H / 2 - PAD_T - foot_y() + BAR_H / 2) / sec_z(FOOT_Z1 - TZ[0], FOOT_S[1] - FOOT_S[0]), LIM_P))
    imp = impacts()["갑자기 놓음"]
    zh = (TZ[0] + BORE_Z1) / 2 - PED_T
    out.append(("발판 굴대 뿌리(층 사이): 밟는 판 앞 끝을 누를 때", (Rh * zh + tq) / Z_SH, LIM_X))
    out.append(("발판 굴대 뿌리(층 사이): 갑자기 놓을 때", imp["Fp"] * zh / Z_SH, LIM_X))
    zs = (TZ[0] + TZ[1]) / 2
    for nm, F in (("손으로 들 때", HAND * S_MAX / s_stop()), ("갑자기 놓을 때", imp["F"])):
        out.append((f"멈춤 턱(층 사이): {nm}", F * (zs - STOP_Z0) / Z_ST, LIM_X))
        Fp_ = F * zs / (STOP[1] - 4.0)                      # 기둥 핀이 앞뒤로 버티는 힘
        out.append((f"길잡이 기둥 핀: 멈춤 턱을 {nm}", Fp_ * PIN_D / 2 / (0.8 * math.pi * PIN_D ** 3 / 32), LIM_P))
        out.append((f"멈춤 꼬치: {nm}", F * (STOP_Z0 + SKR / 2) / Z_SK, LIM_SK))
    out.append(("발판 막대: 갑자기 놓을 때", imp["bar"], LIM_P))
    out.append(("발판 막대: 1초에 두 번 밟을 때", impacts()[f"1초에 {RPS:g}번 밟음"]["bar"], LIM_P))
    zq = (TZ[0] + BORE_Z1) / 2
    # 받침판이 앞으로 젖혀지려 할 때: 위 가장자리가 뒤판에 대이고 꼬치 셋이 거리에 비례해 당김(꼬치 뽑힘 셈과 같음). 높이마다 굽힘을 재되 굴대와 만나는 높이는 판 폭만 셈
    M = max(imp["Fu"] * zq, Rh * zq + tq)
    ped = pedestal2d()
    yt = ped.bounds[3]
    dp = [yt - K.hole(h)[1] for h in (H_Q, *H_BASE)]
    k_ = M / sum(d * d for d in dp)
    sw = 0.0
    for y in np.arange(K.BASE_TOP + 1.0, yt - 2.0, 0.5):
        m_ = k_ * sum(dp) * (yt - y) if y >= Q[1] else k_ * sum(d * (y - (yt - d)) for d in dp[1:] if y > yt - d)
        wd = LineString([(-60, y), (20, y)]).intersection(ped).length - (2 * K.FIT_D if abs(y - K.hole(H_BASE[0])[1]) < K.FIT_D / 2 else 0.0)
        sw = max(sw, m_ / sec_z(wd, PED_T))
    out.append(("받침판(앞으로 젖힐 때 가장 나쁜 높이)", sw, LIM_P))
    out.append(("받침판 발 뿌리(층 사이)", max(imp["Fd"] * zq, Rh * zq + tq) / sec_z(PED_F[1] - PED_F[0], PED_F[3]), LIM_X))
    out.append(("도르래 꼬치(앞 끝을 옆으로 밀 때)", HAND * RING_C[1] / Z_SK, LIM_SK))
    out.append(("도르래 꼬치(테를 앞뒤로 밀 때)", HAND * R_FL / Z_SK, LIM_SK))
    Fg = HAND * S_MAX / s_p
    out.append(("길잡이 기둥", Fg * (STOP[1] - K.BASE_TOP) / 4 / sec_z(PO_W, PO_Z[1] - PO_Z[0]), LIM_P))
    out.append(("길잡이 기둥 핀", Fg * PIN_D / 2 / (0.8 * math.pi * PIN_D ** 3 / 32), LIM_P))
    return out


def peg_pull_multi(poly, pegs, loads):
    """판은 뒤판에 대여 있고 꼬치만 붙잡음(n134). 둘레(볼록 껍질)의 변마다 들리려 할 때 꼬치가 받는 뽑는 힘의 최댓값"""
    pts = list(Polygon(poly).convex_hull.simplify(0.3).exterior.coords)[:-1]
    if not Polygon(pts).exterior.is_ccw:
        pts = pts[::-1]
    Fz = sum(F[2] for _, F in loads)
    best = Fz / len(pegs) if Fz > 0 else 0.0
    for k in range(len(pts)):
        a = np.array([*pts[k], 0.0])
        b = np.array([*pts[(k + 1) % len(pts)], 0.0])
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(P, float) - a, np.array(F, float)))) for P, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(d * d for d in ds)
        best = max(best, M * max(ds) / den if den > 0 else float("inf"))
    return best


DIRS = [tuple(v / math.hypot(a, b, c) for v in (a, b, c)) for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1) if (a, b, c) != (0, 0, 0)]      # 26방향


@lru_cache(None)
def peg_pulls():
    outer = frame2d()[0]
    pegs = [K.hole(h) for h in H_FR]
    pts = list(outer.simplify(1.5).exterior.coords)[:-1]
    w = 0.0
    for T in (0.0, T_HAND):
        S = pose(UP_LO)["S"]
        base = [((S[0], S[1], Z_UP), (0.0, -T, 0.0))] if T else []
        for x, y in pts:
            for z in (FR_Z, KP_Z[1]):
                if z > FR_Z and not (45 < x < 66):
                    continue
                for d in DIRS:
                    w = max(w, peg_pull_multi(outer, pegs, base + [((x, y, z), tuple(HAND * v for v in d))]))
    ped = pedestal2d()
    pp = [K.hole(h) for h in (H_Q, *H_BASE)]
    wp = 0.0
    imp = impacts()["갑자기 놓음"]
    zq = (TZ[0] + BORE_Z1) / 2
    cs = [[((*Q, zq), (0, f_, 0))] for f_ in (imp["Fu"], -imp["Fd"])]
    for d in DIRS:
        f = tuple(HAND * v for v in d)
        cs += [[((*Q, HUB_Z1), f)]]
    for T in (0.0, T_HAND):                                   # 발판을 누르거나 들 때 굴대가 받는 힘(끈이 버티면 위로, 멈춤 턱이 버티면 아래로) + 밟는 판 앞 끝의 비틀림
        Rq = T - HAND if T else -HAND
        cs.append([((*Q, zq), (0, Rq, 0)), ((Q[0], Q[1] + 1.0, 0.0), (0, 0, HAND * (PAD_Z1 - Z_LO))), ((Q[0], Q[1], 0.0), (0, 0, -HAND * (PAD_Z1 - Z_LO)))])
    cs.append([((*Q, zq), (0, -HAND * (S_MAX / s_stop() - 1), 0))])
    # 아래로 누르는 힘은 바닥판에 얹힌 발이 바로 받음(힘이 걸리는 곳이 발 앞 끝보다 뒤이고 발의 왼쪽·오른쪽 끝 사이일 때)
    cs = [[(P, (F[0], 0.0 if F[1] < 0 and P[2] <= PED_F[2] else F[1], F[2])) for P, F in c] for c in cs]
    for c in cs:
        wp = max(wp, peg_pull_multi(ped, pp, c))
    yg = max(Q[1] + (POST_X - Q[0]) * math.sin(u * DEG) + BAR_H / 2 for u in UPS)
    r5 = HAND * S_MAX / (POST_X - Q[0]) * (yg - 4.0) / (STOP[1] - 4.0)
    return {"스프링 틀 꼬치": w, "받침판 꼬치": wp, "가림대(한쪽 끝을 앞으로 당길 때)": HAND, "도르래·발판 고리(앞으로 당길 때)": HAND, f"멈춤 꼬치 {H_STOP}(발판 끝을 앞으로 당길 때)": r5}


# ═════════════════ 마찰 ═════════════════
def press_net(mu, s_h, z_h, up):
    """발판을 1 뉴턴으로 누를 때(손가락이 같은 마찰만큼 옆으로도 끎) 끈을 당기는 돌림힘 - 마찰 돌림힘(끈 힘이 0 일 때부터 큰 때까지 가장 나쁜 값)"""
    zc, Lh, r = (TZ[0] + BORE_Z1) / 2, BORE_Z1 - TZ[0], BORE_R
    s_p = POST_X - Q[0]
    drive = s_h * math.cos(up * DEG)
    side = mu                                             # 손가락이 앞뒤로 끄는 힘(같은 마찰 계수)
    Np = side * s_h / s_p                                 # 길잡이 기둥(또는 뒤판)이 받는 힘
    Nh = abs(Np - side)                                   # 고리·받침대가 받는 힘
    out = 1e9
    for T in (0.0, drive / A_S):
        rad = abs(1.0 - T) + 2 * abs(z_h - zc) / Lh + 2 * T * abs(Z_LO - zc) / Lh
        fr = mu * (rad * r + Np * s_p + Nh * HUB_R)
        out = min(out, drive - fr)
    return out


def lift_net(mu, up):
    """장대가 끈을 1 뉴턴으로 당겨 발판을 들 때: 끈 돌림힘 - (받침 핀 + 도르래 축 + 길잡이 꼬치) 마찰"""
    p = pose(up)
    zc, Lh, r = (TZ[0] + BORE_Z1) / 2, BORE_Z1 - TZ[0], BORE_R
    dx = abs(p["S"][0] - (C[0] + RC * math.cos(p["b"][0]))) / p["b"][2]          # 끈이 옆으로 기운 만큼 길잡이 꼬치를 밂
    pin = mu * (dx + abs(Z_UP - (LZ[0] + LZ[1]) / 2) / LB)               # 앞뒤로 비껴 당겨 비트는 몫까지
    th = math.atan2(p["A"][1] - Q[1], p["A"][0] - Q[0])
    arm = math.hypot(p["A"][0] - Q[0], p["A"][1] - Q[1]) * math.cos(th)
    return arm * (1 - min(pin, 1.0)) - mu * r * (1.0 + 2 * abs(Z_LO - zc) / Lh)


@lru_cache(None)
def lock_mu():
    """잠기기 시작하는 마찰 계수(모든 접촉에 같은 값)"""
    out = {}
    fs = {"밟을 때": lambda m: min(press_net(m, s_, z_, u) for s_ in (PAD_S[0], S_FING, PAD_S[1]) for z_ in (TZ[0], Z_FING, PAD_Z1) for u in UPS),
          "들릴 때": lambda m: min(lift_net(m, u) for u in UPS)}
    for nm, f in fs.items():
        m = 0.01
        while m < 5.0 and f(m) > 0:
            m += 0.005
        out[nm] = m
    return out


def weights():
    return dict(tread=mass_g(treadle_local()) * G9, drum=mass_g(drum_local()) * G9)


CR_ = 1 + 2 * abs(Z_LO - (TZ[0] + BORE_Z1) / 2) / (BORE_Z1 - TZ[0])         # 끈이 구멍 가운데에서 비껴 당겨 늘어나는 마찰


def friction_T(mu, up):
    """발판·도르래 축 마찰을 이기는 데 드는 끈 힘(뉴턴)"""
    W, p = weights(), pose(up)
    zc, Lh = (TZ[0] + BORE_Z1) / 2, BORE_Z1 - TZ[0]
    return mu * BORE_R * (W["tread"] + p["T"] * (1 + 2 * abs(Z_LO - zc) / Lh)) / A_S + mu * K.TURN_D / 2 * W["drum"] / RC


def drop_T(d, E=E_PLA):
    """장대 끝이 d mm 처졌을 때 당기는 힘"""
    y = np.array([q["S"][1] for q in leaf_table(E)])
    return float(np.interp(d, y[0] - y, T_TAB))


@lru_cache(None)
def spring_back(E=E_PLA, creep=0.0, mu=0.5):
    """장대가 발판을 드는 힘(속이 꽉 찬 발판): 끝까지 밟은 자리의 끈 힘, 드는 데 드는 힘, 축 마찰, 멈추는 발판 각. creep = 가장 많이 휜 양 가운데 굳어 버린 몫(n136 방식)"""
    dS = lambda u: float(S_of(0.0, E)[1] - pose(u, E)["S"][1])   # noqa: E731
    st = creep * dS(UP_LO)
    f0 = friction_T(mu, UP_LO)
    fr = lambda T: f0 * (weights()["tread"] / FILL + T * CR_) / (weights()["tread"] + pose(UP_LO)["T"] * CR_)   # noqa: E731
    T, w = drop_T(dS(UP_LO) - st, E), rest_T(1.0)
    top = UP_LO
    for u in np.linspace(UP_LO, UP_HI, 60):
        t_ = drop_T(max(0.0, dS(float(round(u, 6))) - st), E)
        if t_ < rest_T() + fr(t_):
            break
        top = float(u)
    return dict(T=T, w=w, fr=fr(T), rat=T / (w + fr(T)), net=(T - w) / fr(T), top=top)


def radial_play(mover, fixed, dirs=8):
    """실제 입체를 옆으로 옮겨 닿을 때까지 간 거리(방향마다)"""
    out = []
    for k in range(dirs):
        a, lo, hi = 2 * math.pi * k / dirs, 0.0, 1.5
        while hi - lo > 0.005:
            m = (lo + hi) / 2
            lo, hi = (m, hi) if ovl(mover.translate((m * math.cos(a), m * math.sin(a), 0.0)), fixed) <= 1e-4 else (lo, m)
        out.append(lo)
    return out


@lru_cache(None)
def lost_motion():
    """발판을 가만히 두고 도르래·발판이 제 구멍 틈만큼(입체를 옮겨 잰 값) 어느 쪽으로든 밀릴 때 끈에 물린 도르래가 도는 각의 폭. (도르래 틈, 발판 틈, 헛도는 각)"""
    st = statics()
    pd = max(radial_play(drum_asm(0.0), st[f"꼬치 {H_C}"]))
    pt = max(radial_play(treadle_asm(3.0), st["받침판"] ^ cyl(7.0, PED_T + 0.1, 40.0, *Q)))
    L0, wid = rope_len(), 0.0

    def ang(up, dc, dq):
        A = A_of(up)
        A = (A[0] + dq[0] - dc[0], A[1] + dq[1] - dc[1])          # 도르래가 dc 밀린 것 = 나머지가 반대로 밀린 것
        lo, hi = 0.0, 2.4
        for _ in range(40):
            m = (lo + hi) / 2
            S = S_of(m)
            lo, hi = (m, hi) if band((S[0] - dc[0], S[1] - dc[1]), A)[4] > L0 else (lo, m)
        S = S_of(lo)
        b = band((S[0] - dc[0], S[1] - dc[1]), A)
        return (b[0] + b[2] / RC) / DEG
    ds = [(math.cos(k * math.pi / 4), math.sin(k * math.pi / 4)) for k in range(8)]
    for up in (UPS[0], UPS[6], UPS[-1]):
        a0 = ang(up, (0, 0), (0, 0))
        c = [ang(up, (pd * x, pd * y), (0, 0)) - a0 for x, y in ds]
        q = [ang(up, (0, 0), (pt * x, pt * y)) - a0 for x, y in ds]
        wid = max(wid, max(c) - min(c) + max(q) - min(q))
    return pd, pt, wid


def tip_drop_slope():
    a, b = pose(UP_HI), pose(UPS[1])
    return (b["T"] - a["T"]) / (A_S * (UP_HI - UPS[1]) * DEG)


# ═════════════════ 갑자기 놓을 때(발판이 멈춤 꼬치를 침) ═════════════════
def beam_impact(L, xs_mass, m_pt, rho_a, EI, x_pin, k_pin, x_stop, k_stop, w0, n=46, t_end=0.02, F_end=0.0):
    """곧은 막대가 x_pin 둘레로 w0 로 돌다가 x_stop 의 멈춤에 부딪힐 때(뉴마크 셈). 단위 N·mm·s·톤"""
    be, ga, dt = 0.25, 0.5, t_end / 4000.0
    nd, Le = 2 * (n + 1), L / n
    x = np.arange(n + 1) * Le
    s = np.array([1.0, Le, 1.0, Le])
    Ke = (EI / Le ** 3) * np.array([[12., 6., -12., 6.], [6., 4., -6., 2.], [-12., -6., 12., -6.], [6., 2., -6., 4.]]) * np.outer(s, s)
    Me = (rho_a * Le / 420.) * np.array([[156., 22., 54., -13.], [22., 4., 13., -3.], [54., 13., 156., -22.], [-13., -3., -22., 4.]]) * np.outer(s, s)
    Kg, M = np.zeros((nd, nd)), np.zeros((nd, nd))
    for e in range(n):
        sl = slice(2 * e, 2 * e + 4)
        Kg[sl, sl] += Ke
        M[sl, sl] += Me
    for xm, mp in zip(xs_mass, m_pt):
        j = 2 * int(np.argmin(np.abs(x - xm)))
        M[j, j] += mp
    dp, ds = 2 * int(np.argmin(np.abs(x - x_pin))), 2 * int(np.argmin(np.abs(x - x_stop)))
    Kg[dp, dp] += k_pin
    f = np.zeros(nd)
    f[-2] = F_end
    Mf = M / (be * dt * dt)
    Ko = Kg.copy()
    Ko[ds, ds] += k_stop
    i0, i1 = np.linalg.inv(Kg + Mf), np.linalg.inv(Ko + Mf)
    u, v, a = np.zeros(nd), np.zeros(nd), np.zeros(nd)
    v[0::2], v[1::2] = w0 * (x - x_pin), w0
    Fs = Fp = Fd = 0.0
    prof = np.zeros(n + 1)
    for _ in range(4000):
        pr = u + dt * v + dt * dt * (0.5 - be) * a
        rhs = f + Mf @ pr
        con = u[ds] > 0
        for _k in range(5):
            un = (i1 if con else i0) @ rhs
            if (un[ds] > 0) == con:
                break
            con = not con
        an = (un - pr) / (be * dt * dt)
        v = v + dt * ((1 - ga) * a + ga * an)
        a, u = an, un
        Fs, Fp, Fd = max(Fs, k_stop * max(u[ds], 0.0)), max(Fp, -k_pin * u[dp]), max(Fd, k_pin * u[dp])
        E_ = np.hstack((u.reshape(-1, 2)[:-1], u.reshape(-1, 2)[1:]))
        Mg = np.abs((E_ @ Ke.T)[:, [1, 3]])
        prof[:-1] = np.maximum(prof[:-1], Mg[:, 0])
        prof[1:] = np.maximum(prof[1:], Mg[:, 1])
    return Fs, Fp, Fd, x, prof


RPS = 2.0


@lru_cache(None)
def moving_mass():
    """끈 자리에서 본 도르래와 장대의 무게(톤, 속이 꽉 찬 무게): 도르래는 돌림 관성 나누기 줄 반지름 제곱, 장대는 마디마다 (끝까지 휠 때 움직인 거리의 비) 제곱"""
    rho = PLA * 1e-9
    d = float(K.to_mesh(drum_local()).moment_inertia[2, 2]) * rho / RC ** 2
    a, b = leaf_at(0.0), leaf_at(round(pose(UP_LO)["T"], 4))
    mv = np.hypot(a["X"] - b["X"], a["Y"] - b["Y"])
    st = math.hypot(*(a["S"] - b["S"]))
    h = np.where(LEAF_N, HS, BH)
    return d, float((h * LB * DS * rho * (mv / st) ** 2).sum())


@lru_cache(None)
def impacts(E=(E_HARD, H_TOL)):
    """(가) 끝까지 밟았다가 갑자기 놓음: 장대에 모인 일(에서 발판 무게를 드는 일을 뺀 것)을 발판이 혼자 다 가진다고 봄(도르래·장대가 나눠 갖는 몫은 안 뺌), 장대·발판 모두 가장 단단하고 장대가 두껍게 뽑힌 때. (나) 1초에 두 번 밟아 발이 바닥판을 침(손 10 뉴턴도 함께)"""
    m = treadle_local()
    t = K.to_mesh(m)
    rho = PLA * 1e-9                                      # 톤/mm3, 속이 꽉 찬 무게
    Izz = float(t.moment_inertia[2, 2]) + float(t.volume) * float(t.center_mass[0] ** 2 + t.center_mass[1] ** 2)
    I = Izz * rho
    us = np.linspace(UP_LO, UP_HI, 40)
    Ts = [pose(float(round(u, 6)), E)["T"] for u in us]
    U = sum((a + b) / 2 * A_S * (us[1] - us[0]) * DEG for a, b in zip(Ts, Ts[1:]))
    g_ = float(t.volume) * rho * 9810.0 * FILL              # 올라가며 무게가 가져가는 일(가벼운 쪽으로)
    U -= g_ * float(t.center_mass[0]) * (math.sin(UP_HI * DEG) - math.sin(UP_LO * DEG))
    mt, md, ml = I / A_S ** 2, moving_mass()[0], moving_mass()[1]
    w1 = math.sqrt(2 * U / I)                               # 가장 나쁜 쪽: 모인 일을 발판이 혼자 다 가지고 멈춤 턱을 침
    zb = TZ[1] - TZ[0]
    bar = zb * BAR_H * rho
    extra = float(t.volume) * rho - bar * FOOT_S[1]
    Em = _mat(E)[0]
    EI = Em * zb * BAR_H ** 3 / 12
    kt = lambda r1, a: 1.0 / (a ** 3 / (3 * Em * math.pi * (r1 ** 4 - (K.FIT_D / 2) ** 4) / 4) + 2.4 * a / (Em / 2.6 * math.pi * (r1 ** 2 - (K.FIT_D / 2) ** 2)) + 1e-4)   # noqa: E731
    kp, ks = kt(SH_R, (TZ[0] + BORE_Z1) / 2 - PED_T), kt(STOP_R, (TZ[0] + TZ[1]) / 2 - STOP_Z0)
    w2 = (UP_HI - UP_LO) / 2 * DEG * 2 * math.pi * RPS
    out = {}
    for nm, w, xs, kst, Fe in (("갑자기 놓음", w1, s_stop(), ks, 0.0), (f"1초에 {RPS:g}번 밟음", w2, S_FING, 1500.0, HAND)):
        Fs, Fd, Fu, x, prof = beam_impact(FOOT_S[1], [S_FING], [extra], bar, EI, 0.0, kp, xs, kst, w, F_end=Fe)
        zz = np.where((np.abs(x - A_S) < 3) | (np.abs(x - S2_HOLE) < 3), sec_z(zb - 2 * HOLE_R, BAR_H), sec_z(zb, BAR_H))
        sb = float((prof / zz).max())
        out[nm] = dict(w=w, v=w * xs, F=Fs, Fp=max(Fu, Fd), Fu=Fu, Fd=Fd, bar=sb, at=float(x[(prof / zz).argmax()]), U=U)
    # 장대가 발판을 따라 올릴 수 있는 빠르기: 끝까지 밟았다 놓아 맨 위까지 가는 시간(등가 무게)
    so = (E_SOFT, -H_TOL)                                  # 되오르는 빠르기는 가장 무르고 얇은 장대로
    k_ = (pose(UP_LO, so)["T"] - pose(UP_HI, so)["T"]) / (A_S * (math.sin(UP_HI * DEG) - math.sin(UP_LO * DEG)))
    me = mt + md + ml
    out["되오르는 시간"] = math.pi / 2 * math.sqrt(me / k_)
    return out


# ═════════════════ 겹침·놀음 ═════════════════
SKIP = {frozenset(p) for p in (("뒤판", "바닥판"), ("끈", "맨 끈"), ("끈", "끈 매듭"))}      # 무대끼리, 한 줄의 이어진 끈


@lru_cache(None)
def overlap_scan():
    st, w, cnt = statics(), (0.0, ""), 0
    for u in UPS:
        mv = movers(u)
        al = {**mv, **st}
        nm = list(al)
        for i, a in enumerate(nm):
            for b in nm[i + 1:]:
                if frozenset((a, b)) in SKIP or (a in st and b in st and u != UPS[0]):
                    continue
                cnt += 1
                v = ovl(al[a], al[b])
                if v > w[0]:
                    w = (v, f"{a}~{b}, 발판 {u:.1f}도")
    return w[0], w[1], cnt


@lru_cache(None)
def play_scan():
    """부품마다 구멍 틈·앞뒤 틈만큼 옮기고 기울여 이웃과 겹치는 부피의 최댓값. (값, 어디, 자세 수, 기운 각)"""
    st, w, n = statics(), (0.0, ""), 0
    c = (K.TURN_D - K.SKEWER_D) / 2
    ta, tb = math.degrees(2 * 0.2 / (BORE_Z1 - TZ[0])), math.degrees(2 * c / (DR_Z[5] - DR_Z[0]))
    # 발판 끝이 앞뒤로 갈 수 있는 데까지(길잡이 기둥·뒤판이 막음)
    fw = min(ta, math.degrees(math.atan((PO_Z[0] - TZ[1]) / (POST_X - Q[0] + PO_W / 2))))
    bk = min(ta, math.degrees(math.atan((TZ[0] - 0.05) / S_MAX)))
    for u in (UPS[0], UPS[6], UPS[-1]):
        mv = movers(u)
        D0 = mv["도르래"].translate((-C[0], -C[1], -(DR_Z[0] + DR_Z[5]) / 2))
        others = {**{k: v for k, v in st.items() if k not in ("도르래 고리", f"꼬치 {H_C}", "뒤판")}, "발판": mv["발판"], "장대": mv["장대"]}
        for k in range(8):
            a = k * 45 * DEG
            for dz in (-0.35, 0.45):
                m = D0.rotate((tb * math.cos(a), tb * math.sin(a), 0)).translate((C[0] + c * math.cos(a), C[1] + c * math.sin(a), (DR_Z[0] + DR_Z[5]) / 2 + dz))
                n += 1
                for nm, o in others.items():
                    v = ovl(m, o)
                    if v > w[0]:
                        w = (v, f"도르래~{nm}")
        others = {k: v for k, v in st.items() if k not in ("발판 고리", f"꼬치 {H_Q}", "받침판", "뒤판", "바닥판")}
        others.update({"도르래": mv["도르래"], "장대": mv["장대"]})
        T0 = treadle_local()
        for yaw in (-fw * 0.98, bk):
            for k in range(8):
                a = k * 45 * DEG
                m = T0.rotate((0, 0, u)).rotate((0, yaw, 0)).translate((Q[0] + c * math.cos(a), Q[1] + c * math.sin(a), 0))
                n += 1
                for nm, o in others.items():
                    v = ovl(m, o)
                    if v > w[0]:
                        w = (v, f"발판~{nm}")
        for dz in (0.1 - LZ[0], 0.45):
            m = mv["장대"].translate((0, 0, dz))
            n += 1
            for nm, o in {**{k: v for k, v in st.items() if k != "가림대"}, "가림대": st["가림대"], "도르래": mv["도르래"]}.items():
                v = ovl(m, o)
                if v > w[0]:
                    w = (v, f"장대~{nm}")
    return w[0], w[1], n, ta, tb


@lru_cache(None)
def rope_clear():
    """끈과 이웃 사이 가장 가까운 거리(감긴 줄이 앞뒤로 WALK 밀릴 때까지)"""
    st, best = statics(), {}
    for u in (UPS[0], UPS[4], UPS[8], UPS[-1]):
        p, mv = pose(u), movers(u)
        for wk in (-WALK, 0.0, WALK):
            r = rope_solid(p, wk)
            for nm, o in {**st, "발판": mv["발판"] - cylY(0, Z_LO, -60, 60, 3.0).rotate((0, 0, u)).translate((*mult(A_of(u)), 0.0)), "도르래 턱": mv["도르래"] - cyl(R_D + 0.9, -5, 40, *C, 96)}.items():
                g = gap(r, o, 20.0)
                if g < best.get(nm, (99.0,))[0]:
                    best[nm] = (g, u)
    return best


def mult(p):
    return float(p[0]), float(p[1])


# ═════════════════ 손가락 ═════════════════
@lru_cache(None)
def finger_scan():
    best, who = 99.0, ""
    for u in UPS:
        d = rot2((S_FING, BAR_H / 2), u * DEG)
        x, y = Q[0] + d[0], Q[1] + d[1]
        fz = cylY(x, Z_FING, y, y + FING_L, FING_R)
        for nm, m in {**statics(), **movers(u)}.items():
            if nm == "발판":
                continue
            g = gap(fz, m, 40.0)
            if g < best:
                best, who = g, nm
    return best, who


@lru_cache(None)
def pinch():
    """손가락(지름 16)이 들어갔다가 닫히는 틈(n130 방식): 4분의 1 눌린 자리(틈 12 mm)에서 누르는 힘. [(이름, 가장 넓은 틈, 가장 좁은 틈, 힘)]"""
    out = []
    st = statics()
    pr = lambda m: K.D.man_project(m).simplify(0.05)   # noqa: E731
    T0 = pr(treadle_local())
    fx = {"바닥판": box(-120, 0, 120, K.BASE_TOP), "멈춤 턱": Point(*STOP).buffer(STOP_R), "도르래": Point(*C).buffer(R_FL), "틀": pr(st["스프링 틀"]), "가림대": pr(st["가림대"])}
    us = np.linspace(UP_LO, UP_HI, 73)
    for nm, g in fx.items():
        wid, nar, F = 0.0, 99.0, 0.0
        for s0 in np.arange(12.0, S_MAX, 2.0):               # 발판을 2 mm 조각으로 나눠 조각마다 틈을 잼
            pc = T0.intersection(box(s0, -20, s0 + 2.0, 20))
            if pc.is_empty:
                continue
            d = [float(affinity.translate(affinity.rotate(pc, u, origin=(0, 0)), *Q).distance(g)) for u in us]
            wid, nar = max(wid, max(d)), min(nar, min(d))
            if max(d) >= 2 * FING_R and min(d) < 12.0:
                F = max(F, HAND * S_MAX / s0)
        if nar < FING_NEED:
            out.append((f"발판~{nm}", wid, nar, F))
    # 장대와 틀 아래 팔: 발판을 10 뉴턴으로 밟아 끈이 T_HAND 로 당길 때 물린 곳 둘레 지렛대
    lo, hi = leaf_at(round(window2d()[1], 4)), leaf_at(0.0)
    op = np.hypot(hi["X"] - lo["X"], hi["Y"] - lo["Y"])
    s_in = float(min(SJ[op + 1.0 >= 2 * FING_R]))
    out.append(("장대~틀 아래 팔", float(op.max()), 0.4, T_HAND * L_TIE / s_in))
    out.append(("장대~틀 위 팔(장대가 되오르는 힘)", float(op.max()), 0.4, pose(UP_LO)["T"] * L_TIE / s_in))
    return out


# ═════════════════ 조립 길 ═════════════════
@lru_cache(None)
def assembly_path():
    st = statics()
    mv = movers(UP_HI)
    out = []
    put = {k: st[k] for k in ("뒤판", "바닥판")}

    def slide(nm, m, d, L, step=1.0):
        w = 0.0
        for t in np.arange(0.0, L + 0.01, step):
            q = m.translate(tuple(float(v) * float(t) for v in d))
            w = max([w] + [ovl(q, o) for o in put.values()])
        out.append((nm, w))
        put[nm] = m
    slide("받침판", st["받침판"], (0, 0, 1), 30)
    for h in H_BASE:
        slide(f"꼬치 {h}", st[f"꼬치 {h}"], (0, 0, -1), 15)
    slide(f"꼬치 {H_Q}", st[f"꼬치 {H_Q}"], (0, 0, -1), 30)
    slide("발판", mv["발판"], (0, 0, 1), 30)
    slide("발판 고리", st["발판 고리"], (0, 0, 1), 20)
    slide(f"꼬치 {H_C}", st[f"꼬치 {H_C}"], (0, 0, -1), 30)
    slide("도르래", mv["도르래"], (0, 0, 1), 30)
    slide("도르래 고리", st["도르래 고리"], (0, 0, 1), 20)
    slide("길잡이 기둥", st["길잡이 기둥"], (0, 1, 0), 9)
    slide(f"꼬치 {H_STOP}", st[f"꼬치 {H_STOP}"], (0, 0, -1), 40)
    slide("스프링 틀", spring_asm(), (0, 0, 1), 40)
    for h in H_FR:
        slide(f"꼬치 {h}", st[f"꼬치 {h}"], (0, 0, -1), 45)
    put["스프링 틀"], put["장대"] = st["스프링 틀"], mv["장대"]
    put["끈"], put["맨 끈"], put["끈 매듭"] = mv["끈"], mv["맨 끈"], mv["끈 매듭"]
    slide("길잡이 꼬치", mv["길잡이 꼬치"], (0, 0, 1), 20)
    slide("가림대", st["가림대"], (0, 0, 1), 20)
    return out


# ═════════════════ 살 두께 ═════════════════
@lru_cache(None)
def walls():
    out = {}

    def scan(nm, m, zs):
        v = [K.min_wall(q) for z in zs for q in _polys(K.D.man_slice(m, float(z))) if q.area > 1.0]
        v = [a for a in v if a is not None]
        out[nm] = min(v)
    fine = lambda m: np.arange(m.bounding_box()[2] + 0.25, m.bounding_box()[5], 0.5)   # noqa: E731
    r = leaf_at(0.0)
    b = leaf_solid(0.0).translate((-float(r["P"][0]), -float(r["P"][1]), 0)).rotate((0, 0, -r["ang"] / DEG)) ^ bx(BU[0] + 0.1, 20, -9, 9, 0, 40)
    for nm, m in (("스프링 틀", frame_only()), ("끝 덩이", b), ("도르래", drum_local()), ("발판", treadle_local()), ("받침판", pedestal_asm()), ("가림대", keeper_asm()), ("길잡이 기둥", post_asm())):
        scan(nm, m, fine(m))
    out["도르래 앞면(눈금 줄 밑)"] = WEB - 1.0
    out["도르래 뒤 턱"] = DR_Z[2] - DR_Z[1]
    return out


# ═════════════════ 끈 ═════════════════
def rope_cut_cm():
    """자를 길이(cm): 팽팽한 길 + 발판 아래를 도는 길 + 목에 두 번 감는 길 + 매듭 둘과 손으로 잡을 여유 12 cm"""
    y = BAR_H / 2 + ROPE_R
    tie = A_E + y + (A_S - S2_HOLE) + 2 * y
    lash = 2 * (2 * (NECK_Z[1] - NECK_Z[0] + ROPE_D) + 2 * (NECK_H + ROPE_D)) + 20.0
    return int(math.ceil((rope_len() + tie + lash + 120.0) / 10.0))


def rope_forces():
    """(가장 큰 끈 힘, 발판 매듭이 받는 힘, 목에 두 번 감은 뒤 끼움 틈에 남는 힘) — 마찰이 가장 작은 0.2"""
    return T_HAND, T_HAND * math.exp(-0.2 * math.pi), T_HAND * math.exp(-0.2 * 4.5 * math.pi)


def rope_grip():
    """끈이 도르래에서 안 미끄러지는 여유: 마찰마다 (끈이 낼 수 있는 돌림힘) 나누기 (축 마찰 + 1초에 두 번 밟을 때 도르래를 흔드는 돌림힘). 끈 힘이 가장 작은 맨 위에서"""
    T = pose(UP_HI)["T"]
    J = float(K.to_mesh(drum_local()).moment_inertia[2, 2]) * PLA * 1e-6                     # kg·mm2
    al = abs(pose(UP_LO)["drum"]) / 2 * DEG * (2 * math.pi * RPS) ** 2
    out = {}
    for mu in MU_S:
        for ma in MU_S:                                       # 끈 마찰과 축 마찰을 따로(끈은 미끄럽고 축은 뻑뻑한 때까지)
            out[mu, ma] = T * (1 - math.exp(-mu * pose(UP_HI)["wrap"] * DEG)) * RC / (ma * K.TURN_D / 2 * (weights()["drum"] / FILL + 2 * T) + J * al / 1000.0)
    return out


def slack_deg(mm):
    """끈을 mm 만큼 길게 맸을 때 도르래가 안 도는 발판 각(도)"""
    A = A_of(UP_HI)
    u = UP_HI
    L0 = rope_len() + mm
    S = S_of(0.0)
    while band(S, A_of(u))[4] < L0:
        u -= 0.02
    return UP_HI - u + 0.3, A


# ═════════════════ 부품 표 ═════════════════
def base_make():
    return _floor(pedestal_asm())


def treadle_make():
    return _floor(treadle_local())


def drum_make():
    return _floor(drum_local())


def keeper_make():
    return _floor(keeper_asm().rotate((0.0, 180.0, 0.0)))


def post_make():
    return _floor(post_asm().rotate((0.0, 180.0, 0.0)))


PARTS = [
    dict(file="160-spring.stl", label="스프링 틀(활처럼 굽은 장대 스프링 + 그 둘레를 감싼 틀, 한 몸)", count=1, make=spring_print,
         pose="앞면(끈 홈이 열린 면)을 바닥에 놓고 뽑아요. 장대와 틀은 왼쪽 끝에서만 붙어 있어요. 뽑은 뒤 둘 사이의 좁은 틈에 실처럼 늘어난 플라스틱이 있으면 칼끝으로 떼어요"),
    dict(file="160-base.stl", label="받침판(종 모양 받침대 + 굵은 굴대 + 바닥판에 얹히는 발, 한 몸)", count=1, make=base_make,
         pose="뒤판에 닿는 면을 바닥에 놓고 굴대가 위로 서게 뽑아요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상으로 해요"),
    dict(file="160-treadle.stl", label="발판(막대 + 밟는 판 + 발, 한 몸)", count=1, make=treadle_make, pose="뒷면을 바닥에 놓고 밟는 판이 위로 서게 뽑아요"),
    dict(file="160-drum.stl", label="도르래(통 + 앞 턱 + 뒤 턱, 한 몸)", count=1, make=drum_make, pose="눈금 줄이 파인 앞면을 바닥에 놓고 뽑아요. 뒤 턱 아래는 비탈이라 받칠 것이 없어도 돼요"),
    dict(file="160-post.stl", label="길잡이 기둥(기둥 + 멈춤 턱 + 바닥 핀, 한 몸)", count=1, make=post_make, pose="앞면을 바닥에 놓고 멈춤 턱(둥근 통)이 위로 서게 뽑아요"),
    dict(file="160-keeper.stl", label="가림대(가운데에 긴 홈이 있는 막대)", count=1, make=keeper_make, pose="앞면을 바닥에 놓고 납작하게 뽑아요"),
]
_USE = {"Q15": "스프링 틀 오른쪽(가림대도 함께 꿰어요)", "A8": "스프링 틀 왼쪽", H_STOP: "길잡이 기둥 위 끝", H_Q: "발판이 도는 굴대 속", H_C: "도르래 축", H_BASE[0]: "받침판 아래"}
SKEWERS = [
    dict(len=45, count=2, use=_USE["Q15"], at=["Q15", "Q8"]),
    dict(len=40, count=1, use=_USE["A8"], at=["A8"]),
    dict(len=40, count=1, use=_USE[H_STOP], at=[H_STOP]),
    dict(len=35, count=1, use=_USE[H_Q], at=[H_Q]),
    dict(len=30, count=1, use=_USE[H_C], at=[H_C]),
    dict(len=SK_PIN, count=1, use="길잡이 꼬치(장대 끝 덩이에 꽂음)", at=[]),
    dict(len=15, count=2, use=_USE[H_BASE[0]], at=list(H_BASE)),
]
RINGS = {2: 2, 4: 0}
BUY = [("끈(지름 1.5 mm 안팎의 면실 끈이에요. 나일론처럼 미끄러운 끈은 피해요)", f"{rope_cut_cm()} cm 1줄")]


def _cut_text():
    by = {}
    for q in SKEWERS:
        by[q["len"]] = by.get(q["len"], 0) + q["count"]
    return ", ".join(f"{a} mm {b}개" for a, b in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
SOFT, HARD = (E_SOFT, -H_TOL), (E_HARD, H_TOL)
_LO = pose(UP_LO)
TURN_DEG = abs(_LO["drum"])
PRESS = S_MAX - 9.0
DOWN_MM = (S_FING * (math.sin(UP_HI * DEG) - math.sin(UP_LO * DEG)))
SLACK = slack_deg(2.0)[0]
LOST = lost_motion()[2]
STAY = UP_HI - spring_back(E_PLA, CREEP, 0.5)["top"]          # 오래 밟아 두어 장대가 굳은 뒤 덜 올라오는 각

GUIDE = dict(
    principle="발판을 밟으면 끈이 아래로 당겨지고, 끈에 매인 장대 스프링이 활처럼 더 휘어요. 장대는 휘면 원래 모양으로 돌아가려고 해요. 그래서 발을 떼면 장대가 끈을 당겨 올려 발판을 다시 들어 올려요. "
              "끈은 가운데 도르래를 꼭 한 바퀴 감고 지나가요. 끈이 팽팽하면 도르래를 꽉 감싸서 마찰(맞닿은 면이 서로 미끄러지지 않게 붙잡는 힘)이 생겨요. 그래서 끈이 내려가면 도르래도 함께 돌고, 끈이 올라가면 거꾸로 돌아요. "
              f"발판을 끝까지 한 번 밟으면 도르래가 시계 방향으로 {TURN_DEG:.0f}도쯤 돌았다가 발을 떼면 제자리로 돌아와요. 밟는 힘은 한쪽으로만 주는데 도르래는 앞뒤로 번갈아 돌아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 끈은 {rope_cut_cm()} cm 로 잘라요(매듭을 짓고 손으로 잡을 길이가 들어 있어요). 얇은 고리(2 mm) 2개도 준비해요.",
        f"받침판을 뒤판 앞에 대고 발을 바닥판에 얹어요. 굵은 굴대(축이 되는 둥근 기둥)가 앞을 봐요. 15 mm 꼬치 2개를 아래 두 구멍을 지나 {H_BASE[0]}·{H_BASE[1]} 구멍에, 35 mm 꼬치 1개를 굴대 속을 지나 {H_Q} 구멍에 꽂아요. 꼬치는 모두 뒤판 뒤로 2 mm 나오게 밀어요.",
        f"발판의 큰 구멍을 굴대에 끼워요. 꼬치 끝에 얇은 고리를 끼우고, 발판과 종이 네댓 장 두께만큼 띄워요. 길잡이 기둥을 발판 앞에 대요. 둥근 멈춤 턱이 발판 위로 오게 해서 위에서 내려, 아래 핀을 바닥판의 {H_POST.split()[1]} 구멍에 꽂아요. "
        f"40 mm 꼬치를 기둥 위 구멍을 지나 {H_STOP} 구멍에 꽂아요. 이제 발판은 멈춤 턱과 바닥판 사이에서만 움직여요.",
        f"30 mm 꼬치를 {H_C} 구멍에 꽂아요. 도르래를 눈금 줄이 앞을 보게 끼워요. 얇은 고리를 끼우고 종이 네댓 장 두께만큼 띄워요. 도르래가 술술 도는지 돌려 봐요.",
        f"스프링 틀을 뒤판 앞에 대요. 끈 홈(아래쪽에 앞이 열린 홈)이 오른쪽 아래, 도르래 위로 와요. 40 mm 꼬치를 왼쪽 구멍을 지나 A8 구멍에 꽂아요. 45 mm 꼬치 2개는 오른쪽 두 구멍을 지나 Q15·Q8 구멍에 꽂아요. 오른쪽 꼬치 둘은 틀 앞으로 조금 나와 있어야 해요.",
        "끈 한쪽 끝에 매듭을 두 번 겹쳐 지어요. 다른 끝을 발판의 왼쪽 작은 구멍에 위에서 아래로 넣고, 막대 밑을 지나 오른쪽 작은 구멍으로 올려요. 끈을 도르래 오른쪽으로 올려 뒤 턱 가까이에 대고, 앞에서 보아 시계 반대 방향으로 꼭 한 바퀴 감아요. "
        "감을수록 앞쪽으로 오게 해서 두 가닥이 겹치지 않게 해요.",
        "끈을 틀의 홈으로 올려 장대 끝 덩이의 작은 구멍에 아래에서 위로 넣어요. 발판을 손으로 들어 멈춤 턱에 닿을락 말락 하게 두고 끈을 팽팽하게 당겨요. 그대로 덩이의 잘록한 목에 끈을 앞뒤로 두 번 감아요. "
        "끝은 덩이 윗면의 좁은 틈에 눌러 끼우고, 덩이 오른쪽 끝에 바싹 붙여 매듭을 지어요. 남은 끈은 매듭 가까이에서 잘라요.",
        f"{SK_PIN} mm 꼬치(길잡이 꼬치)를 끝 덩이 앞의 구멍에 바닥까지 {PIN_DEP:g} mm 밀어 넣어요. 가림대의 긴 홈에 이 꼬치를 넣으면서, 가림대 두 구멍을 Q15·Q8 꼬치에 끼워 틀 앞까지 밀어요. 길잡이 꼬치가 홈 속에서 위아래로 걸리지 않고 움직여야 해요.",
        f"손가락으로 밟는 판을 눌러 발이 바닥판에 닿을 때까지 밟아요. 손가락이 {DOWN_MM:.0f} mm쯤 내려가고, 도르래 눈금 줄이 {TURN_DEG:.0f}도쯤 돌아요. 손가락을 떼면 발판이 올라오고 도르래가 거꾸로 돌아요. 1초에 두 번까지 빠르게 밟아도 돼요. "
        f"발판을 위로 들거나 도르래를 손으로 돌리면 끈이 느슨해져요. 그때는 도르래에 한 바퀴가 그대로 감겨 있는지 보고, 풀렸으면 다시 감아요. 발이 바닥에 닿은 뒤에는 더 세게 누르지 않아요. 밟은 채로 며칠 두지 않아요. 장대가 휜 모양으로 조금 굳어서 발판이 {STAY:.0f}도쯤 덜 올라올 수 있어요.",
    ],
    ask=["발판을 끝까지 밟을 때 도르래는 몇 도 도나요? 도르래를 더 굵은 것으로 바꾸면 도는 각은 커질까요, 작아질까요?",
         "끈을 도르래에 감지 않고 옆으로 스쳐 지나가게만 하면 도르래가 돌까요? 한 바퀴 감는 까닭은 무엇일까요?"],
    simplify=[
        f"책의 그림에서는 띠(납작한 끈)가 도르래를 감아요. 여기서는 둥근 면실 끈을 써요. 끈이 옆으로 벗어나지 않게 도르래 앞뒤에 낮은 턱을 둘렀어요. 끈의 두 끝은 책처럼 매어요. 위는 장대 끝에, 아래는 발판에 매어요.",
        f"도르래와 발판은 모델(책의 기계를 본뜬 3D 설계)보다 조금 작게 했어요. 도르래 반지름은 17.25 mm 대신 {R_D:g} mm, 발판의 끈 자리는 축에서 82.5 mm 대신 {A_S:g} mm예요. 끈이 덜 움직여서 장대가 덜 휘어요. 도르래도 함께 줄였기 때문에 도르래가 도는 각은 모델과 같은 {TURN_DEG:.0f}도쯤이에요. "
        f"발판은 모델에서 위로 12도, 여기서는 {UP_HI:.1f}도까지 올라가고, 아래로는 똑같이 6도 내려가요.",
        "장대 스프링은 책처럼 휘었다가 펴지면서 발판을 들어 올려요. 무게로 들어 올리는 것이 아니에요. 책의 장대를 플라스틱으로 그대로 만들면 휠 때 부러질 수 있어서, 왼쪽으로 더 길게 하고 뿌리는 두껍게, 끝은 얇게 했어요.",
        "책의 물림쇠(장대를 벽에 붙잡는 쇠)를 크게 키워 장대를 빙 둘러싼 틀로 만들었어요. 손으로 장대를 눌러도 틀에 먼저 닿아서 정해진 만큼만 휘어요. 틀은 책의 그림에 없어요.",
        "장대 끝의 길잡이 꼬치와 가림대, 발판 앞의 길잡이 기둥은 책의 그림에 없어요. 손으로 당기거나 옆으로 밀어도 장대와 발판이 앞으로 빠지거나 비틀리지 않게 막아요. 기둥 위의 멈춤 턱은 발판이 너무 올라가지 않게 해요.",
        f"발판의 받침 핀은 굵은 굴대로 바꿨어요. 받침대와 도르래는 뒤판 구멍 자리에 맞춰 조금 옮겼어요. 도르래와 발판은 구멍 속에 틈이 조금 있어서, 밟기 시작하거나 발을 떼기 시작할 때 도르래가 많게는 {LOST:.0f}도쯤 어긋날 수 있어요. 끈을 2 mm 느슨하게 매면 발판이 처음 {SLACK:.0f}도쯤 움직이는 동안 도르래가 안 돌아요. 그때는 끈을 풀어 다시 팽팽하게 매요.",
    ],
    note="여섯 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 스프링 틀은 되도록 새 재료로, 채움(속을 채우는 비율) 100퍼센트로 뽑아요. 다른 부품은 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움 30퍼센트 이상으로 해요. "
         "끈을 너무 짧게 매면 장대 끝이 틀 아래에 먼저 닿아 발이 바닥에 안 닿아요. 그때는 목에 감은 끈을 풀어 조금 길게 다시 매요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. 발판과 바닥판 사이, 장대와 틀 사이에 손가락을 넣지 않아요.",
)


# ═════════════════ 검사 ═════════════════
def bridge_span(m):
    """받치는 것 없이 뜬 면(45도보다 누운 아랫면)을 모아, 가장 넓은 데의 폭(mm)과 넓이"""
    tm = K.to_mesh(m)
    nz, zc = tm.face_normals[:, 2], tm.triangles_center[:, 2]
    tri = [Polygon(t[:, :2]) for t in tm.triangles[(nz < -0.72) & (zc > 0.05)]]
    tri = [t for t in tri if t.area > 1e-9]
    if not tri:
        return 0.0, 0.0
    u = unary_union([t.buffer(1e-4) for t in tri])
    lo, hi = 0.0, 40.0
    while hi - lo > 0.02:
        r = (lo + hi) / 2
        lo, hi = (lo, r) if u.buffer(-r / 2).is_empty else (r, hi)
    return hi, float(u.area)


def air_islands(m, dz=0.4):
    """뽑는 자세에서 0.4 mm 마다 잘라, 아래 층에 하나도 안 닿고 허공에서 시작하는 덩이의 수"""
    n, lo = 0, None
    for z in np.arange(dz / 2, m.bounding_box()[5], dz):
        q = K.D.man_slice(m, float(z))
        if lo is not None:
            n += sum(1 for g in _polys(q) if g.area > 0.05 and g.intersection(lo).area < 0.02)
        lo = q
    return n


def check():
    rows = []
    hol = list(SK)
    mv = [movers(u) for u in (UPS[0], UPS[-1])]
    bs = [m.bounding_box() for d in mv for k, m in d.items()] + [m.bounding_box() for k, m in statics().items() if k not in ("뒤판", "바닥판") and "꼬치" not in k]
    ex = (min(b[0] for b in bs), max(b[3] for b in bs), max(b[4] for b in bs), max(b[5] for b in bs))
    zt = max(SK_BACK + L for L in SK.values())
    zt = max(zt, LZ[1] - PIN_DEP + 0.05 + SK_PIN)
    ok = all(K.name_of(*K.hole(h)) == h for h in hol) and ex[0] >= K.BOARD_X[0] and ex[2] <= K.BOARD_Y[1] and zt <= 60.0 and ex[1] <= K.BOARD_X[1] + 5.0
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 부품이 판 안, 꼬치 끝이 뒤판 앞 60 mm 안", ok,
                      f"구멍 {'·'.join(hol)}, 바닥 {H_POST.split()[1]}. 가로 {ex[0]:.1f}~{ex[1]:.1f}(바닥판 {K.BOARD_X[0] - 5:g}~{K.BOARD_X[1] + 5:g}), 높이 {ex[2]:.1f} 까지(뒤판 {K.BOARD_Y[1]:g}), 꼬치 끝 {zt:.1f} mm"))
    wr = [pose(u)["wrap"] for u in UPS]
    dr = [pose(u)["drum"] for u in UPS]
    L = [band(pose(u)["S"], A_of(u))[4] for u in UPS]
    ok = abs(UP_HI - 12) < 1.0 and max(L) - min(L) < 0.01 and all(b < a for a, b in zip(dr, dr[1:])) and min(wr) > 350 and abs(TURN_DEG - 80.9) < 2
    rows.append(K.row("원본과 같은 움직임: 밟으면 도르래가 시계 방향, 떼면 거꾸로, 끈 길이 그대로, 늘 한 바퀴 감김", ok,
                      f"발판 {UP_HI:.1f}~{UP_LO:g}도(모델 12~-6), 도르래 {TURN_DEG:.1f}도(모델 80.9), 감긴 각 {min(wr):.0f}~{max(wr):.0f}도, 끈 길이 차이 {max(L) - min(L):.4f} mm, 장대 끝 처짐 {pose(UP_HI)['drop']:.1f}~{_LO['drop']:.1f} mm(모델은 25.9)"))
    v, w, n = overlap_scan()
    rows.append(K.row("실제 입체끼리 겹침 0(발판 13자세)", v <= TOL_V, f"부품·꼬치·고리·끈·판의 쌍 {n}번 확인, 겹침 최대 {v:.4f} 세제곱 mm"))
    v, w, n, ta, tb = play_scan()
    rows.append(K.row("틈만큼 밀리고 기울어도 이웃과 안 겹침", v <= TOL_V and max(ta, tb) < 3.0, f"{n}자세. 발판은 굴대에서 {ta:.1f}도(실제로는 뒤판과 길잡이 기둥이 먼저 막음), 도르래는 축에서 {tb:.1f}도까지 기움. 겹침 최대 {v:.4f} 세제곱 mm {w}"))
    rc = rope_clear()
    k = min(rc, key=lambda q: rc[q][0])
    rows.append(K.row(f"끈이 다른 것을 안 스침(감긴 줄이 앞뒤로 {WALK:g} mm 밀려도)", rc[k][0] >= 0.3, f"가장 가까운 것 {k} {rc[k][0]:.2f} mm, 틀 {rc['스프링 틀'][0]:.2f} mm, 가림대 {rc['가림대'][0]:.1f} mm"))
    nmE = {E_PLA: "보통", HARD: "단단하고 두껍게 뽑힌 장대", SOFT: "무르고 얇게 뽑힌 장대"}
    lm3 = {E: leaf_cases(E, LEAF_S if E == HARD else LEAF_S[::2]) for E in nmE}
    lc = lm3[E_PLA]
    al_ = [q for v_ in lm3.values() for q in v_.values()]
    rows.append(K.row(f"장대 스프링이 안 부러짐: 층과 나란한 굽힘 {LIM_P:.1f}, 층 사이 미끄럼 {LIM_X:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래, 풀이가 모두 끝까지 맞음", all(q[0] < LIM_P and q[3] == 0 and q[5] < LIM_X for q in al_),
                      f"손 10 뉴턴을 장대 19곳(가장 나쁜 단단한 장대, 나머지는 10곳)에 앞에서 본 8방향과 앞뒤로 섞은 방향으로, 폭 가장자리에 걸어 비틀림까지 넣은 값. 뿌리는 반지름 {ROOT_R:g} 로 둥글리고 응력 집중 {root_kt():.1f}배. "
                      + "; ".join(f"{nmE[E]}(탄성 {_mat(E)[0]:.0f}, 두께 {_mat(E)[1]:+.1f} mm): " + ", ".join(f"{a} 손 없이 {q[4]:.1f}, 손으로 {q[0]:.1f}" for a, q in v_.items()) for E, v_ in lm3.items())
                      + f". 비틀림이 층 사이에 거는 미끄럼 {max(q[5] for q in al_):.1f}. 접촉은 틀 창과 가림대 홈의 실제 모양"))
    hl = [float(HS[LEAF_N].min()), float(HS[LEAF_N].max())]
    al1 = lm3[HARD]["끝까지 밟은 때"][4]
    rows.append(K.row("장대가 혼자 일할 때 응력 15 메가파스칼 아래(단단하고 두꺼울 때까지), 장대 두께 1.2 mm 이상", al1 < 15.0 / 1.1 and hl[0] >= 1.2, f"끝까지 밟을 때 {lc['끝까지 밟은 때'][4]:.1f}, 단단하고 두꺼우면 {al1:.1f}, 두께 {hl[0]:.2f}~{hl[1]:.2f} mm, 폭 {LB:.1f} mm"))
    st = stresses()
    rows.append(K.row(f"손 10 뉴턴에 다른 곳도 안 부러짐: 층 사이 {LIM_X:.2f}, 나란한 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래", all(s <= l_ for _, s, l_ in st),
                      f"도르래나 장대를 붙잡고 억지로 밟을 때(끈 힘 {T_HAND:.1f} 뉴턴) 포함. " + "; ".join(f"{a} {s:.1f}(한계 {l_:.1f})" for a, s, l_ in st)))
    im = impacts()
    a, b = im["갑자기 놓음"], im[f"1초에 {RPS:g}번 밟음"]
    rows.append(K.row("끝까지 밟았다가 갑자기 놓아도, 1초에 두 번 밟아도 버팀(응력은 윗줄에 함께 봄)", im["되오르는 시간"] < 0.25 / RPS and "1초에 두 번" in GUIDE["steps"][8],
                      f"놓을 때 장대에 모인 일 {a['U']:.1f} 뉴턴밀리미터(단단하고 두껍게 뽑힌 장대)를 발판이 혼자 다 가진다고 보면 멈춤 턱을 {a['v'] / 1000:.2f} 미터 매 초로 침: 턱 {a['F']:.0f}, 굴대 위로 {a['Fu']:.0f}·아래로 {a['Fd']:.0f} 뉴턴, 발판 막대 {a['bar']:.1f} 메가파스칼. "
                      f"빨리 밟을 때 발이 {b['v'] / 1000:.2f} 미터 매 초로 닿음: {b['F']:.0f} 뉴턴. 되오르는 시간 {im['되오르는 시간']:.3f}초라 끈이 처지지 않고 따라옴"))
    pp = peg_pulls()
    rows.append(K.row(f"꼬치가 안 뽑힘: 하나에 {PEG_PULL:.1f} 뉴턴 아래(n134 와 같은 셈)", max(pp.values()) <= PEG_PULL, "; ".join(f"{a_} {v_:.1f}" for a_, v_ in pp.items()) + ". 손 10 뉴턴 26방향, 갑자기 놓을 때 굴대가 받는 힘 포함"))
    lm = lock_mu()
    rows.append(K.row(f"안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(모든 접촉에 같은 마찰, 손가락이 앞뒤로 끌어도)", min(lm.values()) >= LOCK_NEED,
                      f"밟을 때 {lm['밟을 때']:.3f}(밟는 판의 안쪽·가운데·바깥쪽, 뒤·가운데·앞 끝, 끈 힘이 없을 때부터 클 때까지 가장 나쁜 값), 장대가 들어 올릴 때 {'5 넘음' if lm['들릴 때'] >= 5 else format(lm['들릴 때'], '.3f')}"))
    fr = {m: friction_T(m, UP_LO) for m in (0.5, 0.77)}
    wt = rest_T(1.0)
    rat = {m: _LO["T"] / (wt + fr[m]) for m in fr}
    left = {m: math.degrees((friction_T(m, UP_HI) + wt - rest_T()) / tip_drop_slope() / A_S) for m in fr}
    rows.append(K.row("장대가 발판을 다시 들어 올림(원본도 스프링이 듦, 무게가 아님): 마찰 0.5 에서 5배, 0.77 에서 1.1배 이상", rat[0.5] >= 5.0 and rat[0.77] >= 1.1 and "무게로 들어 올리는 것이 아니" in GUIDE["simplify"][2],
                      f"끝까지 밟은 자리에서 장대가 당기는 힘 {_LO['T']:.2f} 뉴턴, 속이 꽉 찬 발판을 드는 데 {wt:.2f}, 축 마찰 {fr[0.5]:.2f}(0.5)·{fr[0.77]:.2f}(0.77): {rat[0.5]:.1f}배·{rat[0.77]:.1f}배. 맨 위에서 못 올라오고 남는 각 {left[0.5]:.1f}·{left[0.77]:.1f}도"))
    cr = {(E, m_): spring_back(E, CREEP, m_) for E in nmE for m_ in (0.5, 0.77)}
    rows.append(K.row("며칠 밟아 둔 장대가 휜 양의 30퍼센트만큼 굳은 뒤에도(n136 과 같은 셈) 발판을 듦: 무게를 뺀 힘이 축 마찰(0.5)의 5배, 마찰 0.77 에서 무게와 마찰을 합친 것의 1.1배 이상", all(cr[E, 0.5]["net"] >= 5.0 and cr[E, 0.77]["rat"] >= 1.1 for E in nmE) and f"{STAY:.0f}도쯤 덜" in GUIDE["steps"][8],
                      "; ".join(f"{nmE[E]}: 당기는 힘 {cr[E, 0.5]['T']:.2f} 뉴턴, 무게 {cr[E, 0.5]['w']:.2f}, 무게를 뺀 힘이 마찰 0.5 의 {cr[E, 0.5]['net']:.0f}배, 무게와 마찰을 합친 것의 {cr[E, 0.5]['rat']:.1f}배(0.5)·{cr[E, 0.77]['rat']:.1f}배(0.77), 올라와 멈추는 각 {cr[E, 0.5]['top']:.1f}도" for E in nmE)
                      + f". 굳지 않은 무른 장대는 {spring_back(SOFT, 0.0, 0.5)['rat']:.1f}배(0.5)·{spring_back(SOFT, 0.0, 0.77)['rat']:.1f}배(0.77)"))
    pd, pt, lo_ = lost_motion()
    rows.append(K.row("헛도는 각: 실제 입체를 옮겨 잰 구멍 틈으로 셈, 도르래가 도는 각의 5퍼센트 아래, 학생 글에 적음", lo_ < 0.05 * TURN_DEG and f"{lo_:.0f}도쯤 어긋" in GUIDE["simplify"][5],
                      f"도르래와 축 꼬치 틈 {pd:.2f}, 발판과 굴대 틈 {pt:.2f} mm(8방향으로 옮겨 닿을 때까지). 둘 다 가장 나쁜 쪽으로 밀리면 도르래가 {lo_:.1f}도 어긋남(한 번에 {TURN_DEG:.0f}도 도는 가운데)"))
    e2, e3 = (pose(UP_LO, E)["S"][1] - pose(UP_LO)["S"][1] for E in ((E_SOFT, 0.0), SOFT))
    low = S_of(window2d()[1])[1]
    dn = _LO["S"][1] - low
    rows.append(K.row("장대가 무르거나 굳어도 발이 바닥에 닿기 전에 끝 덩이가 틀에 안 닿음", dn + min(e2, 0.0) > 0.4 and dn + e3 + W_GAP > 0.4, f"무른 재료(탄성 2000 메가파스칼)일 때 끝 자리가 {e2:.2f} mm 달라져 틀 바닥 턱까지 {dn + e2 + W_GAP:.2f} mm 남고, 얇게까지 뽑히면 {e3:.2f} mm 달라져 {dn + e3 + W_GAP:.2f} mm 남음"))
    g = rope_grip()
    kw = min(g, key=g.get)
    rows.append(K.row("끈이 도르래에서 안 미끄러짐(끈 마찰과 축 마찰을 0.2·0.3·0.5 로 따로 바꾼 9가지, 1초에 두 번 밟을 때 도르래를 흔드는 힘까지)", min(g.values()) >= 1.1,
                      f"한 바퀴 감아 끈 양쪽 힘의 비는 마찰 0.2 에서 {math.exp(0.2 * min(wr) * DEG):.1f}배까지 버팀. 끈 힘이 가장 작은 맨 위에서 낼 수 있는 돌림힘이 드는 돌림힘의 {g[kw]:.1f}배(가장 나쁜 짝: 끈 {kw[0]}, 축 {kw[1]}), 모두 0.2 면 {g[0.2, 0.2]:.1f}배"))
    T, Tk, Te = rope_forces()
    rows.append(K.row("끈과 매듭이 버팀(1.2배 여유)", T * 1.2 <= CORD * BEND_EFF and Tk * 1.2 <= CORD * KNOT_EFF,
                      f"가장 큰 끈 힘 {T:.1f} 뉴턴(꺾인 곳 한계 {CORD * BEND_EFF:g}), 발판 매듭 {Tk:.1f}(매듭 한계 {CORD * KNOT_EFF:g}), 목에 두 번 감은 뒤 끝 매듭에 남는 힘 {Te:.2f}. 자르는 길이 {rope_cut_cm()} cm"))
    d, w = finger_scan()
    rows.append(K.row(f"누르는 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:g} mm 이상", d >= FING_NEED, f"발판 13자세, 누르는 곳은 받침에서 {S_FING:g} mm. 가장 가까운 것 {w} {d:.1f} mm"))
    pn = pinch()
    rows.append(K.row(f"손가락 끼임(n130 방식): 닫히는 틈은 틈 12 mm 에서 누르는 힘 {PINCH:.1f} 뉴턴 아래", all(q[3] < PINCH for q in pn), "; ".join(f"{a_} {c_:.1f}~{b_:.1f} mm, {f_:.0f} 뉴턴" for a_, b_, c_, f_ in pn)))
    # 손으로 당겨도 안 빠짐: 장대 끝과 발판 끝을 실제로 움직여 막는 것에 닿는지
    lf, tr = leaf_solid(0.0) + pin_solid(0.0), treadle_asm(UPS[6])
    s0 = statics()
    c1 = ovl(lf.translate((0, 0, 0.9)), s0["가림대"])
    c2 = min(ovl(pin_solid(0.0).translate((dx, 0, 0)), s0["가림대"]) for dx in (-0.8, 0.8))
    yaw = lambda a_: treadle_local().rotate((0, 0, UPS[6])).rotate((0, a_, 0)).translate((*Q, 0))   # noqa: E731
    c3, c4 = ovl(yaw(-1.0), s0["길잡이 기둥"]), ovl(yaw(2.5), s0["뒤판"])
    c5 = ovl(tr.translate((0, 0, 1.0)), s0["발판 고리"]) if RING_Q[0] - HUB_Z1 < 1 else 0.0
    rows.append(K.row("손으로 당기고 젖혀도 안 빠짐: 모양이 막음(입체를 움직여 봄)", min(c1, c2, c3, c4, c5) > 0.3,
                      f"장대 끝을 앞으로 0.9 mm 당기면 가림대에 {c1:.1f}, 옆으로 0.8 mm 밀면 홈에 {c2:.1f}, 발판을 앞으로 1도 젖히면 길잡이 기둥에 {c3:.1f}, 뒤로 2.5도면 뒤판에 {c4:.1f}, 앞으로 1 mm 당기면 고리에 {c5:.1f} 세제곱 mm 걸림"))
    ap = assembly_path()
    w = max(v_ for _, v_ in ap)
    rows.append(K.row("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, " ".join(["순서:", ", ".join(a_ for a_, _ in ap)]) + f". 겹침 최대 {w:.4f} 세제곱 mm"))
    wl = walls()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면, 휘는 장대는 따로 봄)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{a_} {v_:.2f}" for a_, v_ in wl.items())))
    n_r = len([1 for k_ in statics() if "고리" in k_])
    tip = {"발판 고리": SK_BACK + SK[H_Q] - RING_Q[1], "도르래 고리": SK_BACK + SK[H_C] - RING_C[1], "가림대": SK_BACK + SK["Q15"] - KP_Z[1], "길잡이 기둥": SK_BACK + SK[H_STOP] - PO_Z[1], "틀 왼쪽": SK_BACK + SK["A8"] - FR_Z,
           "받침판 아래": SK_BACK + SK[H_BASE[0]] - PED_T}
    have = sorted((q["len"], h) for q in SKEWERS for h in q["at"])
    ok = min(tip.values()) >= 1.0 and n_r == RINGS[2] and have == sorted((L_, h) for h, L_ in SK.items()) and all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS)
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 부품과 고리 앞으로 1 mm 넘게 나옴, 고리 수", ok, f"{CUT_TXT}; 앞으로 나온 길이 " + ", ".join(f"{a_} {v_:.1f}" for a_, v_ in tip.items()) + f"; 얇은 고리 {n_r}개"))
    ms, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b_ = m.bounding_box()
        sp, ar = bridge_span(m)
        wt_ = _watertight(m)
        isl = air_islands(m)
        ok = ok and wt_ and isl == 0 and sp <= 7.2 and max(b_[3] - b_[0], b_[4] - b_[1]) <= K.BED - 6 and abs(b_[2]) < 1e-6 and len(m.decompose()) == 1
        ms.append(f"{p['label'].split('(')[0]} {b_[3] - b_[0]:.0f}, {b_[4] - b_[1]:.0f}, 높이 {b_[5]:.1f}(뜬 면 {ar:.0f} 제곱 mm, 가장 넓은 폭 {sp:.1f})" + ("" if wt_ else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 한 덩어리, 출력판 안, 허공에서 시작하는 덩이 없음, 45도 넘게 뜬 면의 폭 7 mm 까지만(다른 번호의 기준은 10 mm)", ok, "; ".join(ms)))
    cut = sorted((int(a_), int(b_)) for a_, b_ in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    by = {}
    for q in SKEWERS:
        by[q["len"]] = by.get(q["len"], 0) + q["count"]
    used = {}
    for t_ in GUIDE["steps"][1:]:
        for a_, _, b_ in re.findall(r"(\d+) mm 꼬치(?:\([^)]*\))?( (\d)개)?", t_):
            used[int(a_)] = used.get(int(a_), 0) + int(b_ or 1)
    tx = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in tx + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "라디안") if any(q in t_ for t_ in tx)]
    ok = not bad and cut == sorted(by.items()) and used == by and 5 <= len(GUIDE["steps"]) <= 9 and all(any(h in t_ for t_ in GUIDE["steps"][1:]) for h in hol)
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
ROPE_COL = "#8a5a2b"
COL = {"스프링 틀": ("#fde3c4", "#b45309"), "장대": ("#34a36b", "#14532d"), "받침판": ("#cfd8e3", "#475569"), "발판": ("#8fbcf0", "#1d4ed8"), "도르래": ("#fbd35e", "#a16207"),
       "길잡이 기둥": ("#f6a5a5", "#b91c1c"), "가림대": ("#cbb8f5", "#6d28d9"), "고리": ("#e2e8f0", "#475569"), "꼬치": ("#c8a165", "#6b4f2a")}


@lru_cache(None)
def fronts(up=UP_HI):
    al = {**statics(), **movers(up)}
    out = {k: K.D.man_project(m).simplify(0.03) for k, m in al.items() if k not in ("뒤판", "바닥판")}
    out["고리들"] = [out["발판 고리"], out["도르래 고리"]]
    return out


def side_proj(m):
    """오른쪽에서 본 모습(가로 = 앞으로, 세로 = 위로)"""
    return K.D.man_project(m.rotate((0.0, 90.0, 0.0))).simplify(0.03)


def rope_front(up):
    """앞에서 본 끈: (도르래 뒤쪽까지의 아랫가닥, 앞쪽 윗가닥)"""
    p = pose(up)
    pts = [(q[0], q[1]) for q in rope_pts(p, 72)]
    return LineString(pts[-2:]).buffer(ROPE_R), LineString(pts[:2]).buffer(ROPE_R), LineString(pts[1:-1]).buffer(ROPE_R)


def draw_assembly():
    up = 4.0
    f = K.Fig(1180, 700)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "발판을 반쯤 밟은 모습이에요. 갈색 줄 = 끈, 갈색 점과 파란 글자 = 꼬치와 꽂는 구멍", "s", "start", px=True)
    d = fronts(up)
    f.at(400, 620, 3.05)
    xa, ya, xb, yb = f.board()
    f.path(box(K.BOARD_X[0] - 5, 0, K.BOARD_X[1] + 5, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(K.BOARD_X[0], 2.4, "바닥판", "s", "start")
    lo, hi, wr = rope_front(up)
    P = lambda k, op=0.95, g=None: f.path(d[k] if g is None else g, *COL[k], 1.0, op)   # noqa: E731
    P("받침판")
    P("발판")
    f.path(lo, ROPE_COL, "#4a2f12", 0.5)
    f.path(d["끈 매듭"], ROPE_COL, "#4a2f12", 0.5)
    P("도르래", 0.9)
    f.path(wr, ROPE_COL, "#4a2f12", 0.5, 0.75)
    dr = pose(up)["drum"]
    a = (90.0 + dr) * DEG
    f.line(C[0] + 7 * math.cos(a), C[1] + 7 * math.sin(a), C[0] + R_FL * math.cos(a), C[1] + R_FL * math.sin(a), "dim")
    P("스프링 틀")
    P("장대", 1.0)
    f.path(hi, ROPE_COL, "#4a2f12", 0.5)
    f.path(d["맨 끈"], ROPE_COL, "#4a2f12", 0.5)
    P("길잡이 기둥", 0.9)
    P("가림대", 0.7)
    f.path(d["길잡이 꼬치"], *COL["꼬치"], 1.0)
    for g in d["고리들"]:
        f.path(g, *COL["고리"], 0.9)
    for h, dx in (("A8", 0), ("Q15", 0), ("Q8", 0), (H_STOP, 0), (H_Q, 0), (H_C, 0), (H_BASE[0], 0), (H_BASE[1], 0)):
        x, y = K.hole(h)
        f.skewer_end(x, y, h, dy=-7.5 if h not in H_BASE else -6.5)
    f.arc_arrow(C[0], C[1], R_FL + 5, 215.0, 150.0)
    px_, py_ = Q[0] + S_FING * math.cos(up * DEG), Q[1] + S_FING * math.sin(up * DEG)
    f.line(px_, py_ + 9, px_, py_ + 30, "dim", True)
    f.text(px_, py_ + 33, "여기를 밟아요", "s")
    f.label(-70, 131.5, -92, 158, "스프링 틀", "start")
    f.label(-10, float(np.interp(-10, leaf_at(0.0)["X"], leaf_at(0.0)["Y"])) - 1.5, -30, 118, "장대 스프링", "end")
    f.label(54, 148, 88, 158, "가림대", "start")
    f.label(C[0] - 12, C[1] + 8, -14, 84, "도르래", "end")
    f.label(46.5, 62, 20, 60, "끈", "end")
    f.label(STOP[0] - 2, STOP[1] + 5, 66, 82, "멈춤 턱", "start")
    f.label(STOP[0] + 3, 18, 92, 16, "길잡이 기둥", "start")
    f.label(10, 33, 4, 52, "발판", "end")
    f.label(-34, 22, -56, 34, "받침판", "end")
    # 오른쪽에서 본 모습
    f.text(800, 70, "오른쪽에서 본 모습(왼쪽이 뒤판, 오른쪽이 앞)", "t", "start", px=True)
    f.at(900, 620, 3.05)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-33, 0, 63, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    al = {**statics(), **movers(up)}
    for k in al:
        if k.startswith("꼬치"):
            f.path(side_proj(al[k]), *COL["꼬치"], 0.8)
    for k, op in (("받침판", 0.95), ("스프링 틀", 0.9), ("도르래", 0.95), ("발판", 0.9), ("길잡이 기둥", 0.85), ("가림대", 0.95)):
        f.path(side_proj(al[k]), *COL[k], 1.0, op)
    for k in ("발판 고리", "도르래 고리"):
        f.path(side_proj(al[k]), *COL["고리"], 0.8)
    for k in ("끈", "끈 매듭"):
        f.path(side_proj(al[k]), ROPE_COL, "#4a2f12", 0.5)
    f.path(side_proj(al["길잡이 꼬치"]), *COL["꼬치"], 0.8)
    f.text(-K.BOARD_T - 3, 110, "뒤판", "s", "end")
    f.label(KP_Z[1], 130, 46, 142, "가림대", "start")
    f.label(FR_Z - 1, 114, 46, 120, "스프링 틀", "start")
    f.label(DR_Z[5], C[1] + 6, 46, 98, "도르래", "start")
    f.label(Z_UP + 0.6, 76, 46, 78, "끈", "start")
    f.label(PO_Z[1], 50, 46, 54, "길잡이 기둥", "start")
    f.label(PAD_Z1 - 1, Q[1] + 125 * math.sin(up * DEG) + 3, 46, 36, "발판", "start")
    K.notes(f, 664, [f"● 밟는 판을 끝까지 누르면 도르래가 시계 방향으로 {TURN_DEG:.0f}도쯤 돌고, 손가락을 떼면 장대가 펴지면서 발판이 올라오고 도르래가 거꾸로 돌아요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 960)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지와 치수(mm)", "h", "start", px=True)
    S = 2.5

    def put(m, cx, cy, title, lines=(), zs=(), plan=None):
        """부품 하나를 가운데 (cx, cy) 에. 짠 것: GLM(세로 치수와 가운데 맞춤만 고침)"""
        m = m.translate((-sum(m.bounding_box()[i] for i in (0, 3)) / 2, -sum(m.bounding_box()[i] for i in (1, 4)) / 2, 0.0))
        x0, y0, _, x1, y1, _ = m.bounding_box()
        g.at(cx, cy, S)
        g.text(cx, cy - y1 * S - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_project(m).simplify(0.03) if plan is None else plan(m), 1.0)
        for z in zs:
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(x0, y0 - 5, x1, y0 - 5, f"{x1 - x0:.0f}", (0, 13))
        g.dimension(x0 - 5, y0, x0 - 5, y1, f"{y1 - y0:.0f}", (-14, 4))
        for i, t in enumerate(lines):
            g.text(cx, cy - y0 * S + 44 + 15 * i, t, "s", "middle", px=True)

    put(spring_asm(), 290, 190, "스프링 틀(앞에서 본 모습)", [f"두께 {FR_Z:g}. 장대는 왼쪽 뿌리 {LH[0][1]:.1f}, 오른쪽 끝 {LH[-1][1]:.1f} 로 점점 얇아져요", "장대와 틀은 왼쪽에서만 붙어 있어요. 오른쪽 아래의 끊긴 곳은 끈 홈이고 뒤쪽은 이어져 있어요"], (Z_UP,), lambda m: K.D.man_slice(m, 20.0))
    put(keeper_asm(), 640, 175, "가림대", [f"두께 {KP_Z[1] - KP_Z[0]:g}, 구멍 뒤에 낮은 돋을새김"], (), lambda m: K.D.man_slice(m, KP_Z[0] + 2.0))
    put(drum_local(), 830, 130, "도르래(앞면)", [f"통 지름 {2 * R_D:g}, 길이 {DR_Z[5] - DR_Z[0]:.1f}, 눈금 줄 하나"], (0.5,))
    put(post_asm(), 1050, 175, "길잡이 기둥", [f"폭 {PO_W:g}, 멈춤 턱 지름 {2 * STOP_R:g}"], (PO_Z[0] + 3.0,))
    put(treadle_local(), 290, 470, "발판(앞에서 본 모습)", [f"굴대 구멍 지름 {2 * BORE_R:.1f}, 막대 높이 {BAR_H:g}, 앞뒤 {TZ[1] - TZ[0]:g}. 끈 구멍 둘은 받침에서 {S2_HOLE:g}, {A_S:g}"], (TZ[0] + 1.0, PAD_Z1 - 1.0))
    put(pedestal_asm(), 830, 470, "받침판(앞에서 본 모습)", [f"판 두께 {PED_T:g}, 굴대 지름 {2 * SH_R:g}, 발은 앞으로 {PED_F[2]:g}"], (1.0, SH_Z1 - 1.0))
    # 옆모습
    g.text(40, 660, "옆에서 본 모습(왼쪽이 뒤, 오른쪽이 앞)", "t", "start", px=True)
    for m, x, t, w in ((drum_asm(0.0), 90, "도르래", None), (pedestal_asm(), 280, "받침판", None), (post_asm(), 470, "길잡이 기둥", None), (treadle_local(), 660, "발판", None), (keeper_asm(), 850, "가림대", None)):
        q = side_proj(m)
        x0, y0, x1, y1 = q.bounds
        q = affinity.translate(q, -x0, -(y0 + y1) / 2)
        g.at(x, 770, S if y1 - y0 < 72 else 1.9)
        g.printed(q, 1.0)
        h2 = (y1 - y0) / 2
        g.dimension(0, -h2 - 4, x1 - x0, -h2 - 4, f"{x1 - x0:.1f}", (0, 13))
        g.text(x1 - x0 + 4, 0, t, "s", "start")
    K.notes(g, 905, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개.   끈: 지름 1.5 mm 면실 {rope_cut_cm()} cm 1줄.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    d = dict(fronts(UP_HI))
    lo, hi, wr = rope_front(UP_HI)
    base = box(K.BOARD_X[0] + 3, 4.0, K.BOARD_X[1] - 3, K.BASE_TOP)
    d["길잡이 기둥"] = d["길잡이 기둥"].intersection(box(-200, 4.0, 200, 200))
    T = GUIDE["steps"]
    rq, rc_ = d["고리들"]
    o1 = [base, d["받침판"]]
    o2 = o1 + [d["발판"], rq, d["길잡이 기둥"]]
    o3 = o2 + [d["도르래"], rc_]
    o4 = o3 + [d["스프링 틀"], d["장대"]]
    r1 = [lo, d["끈 매듭"], wr]
    o5 = o4 + r1
    r2 = [hi, d["맨 끈"]]
    o6 = o5 + r2
    r3 = [d["가림대"], d["길잡이 꼬치"]]
    e = fronts(UP_LO)
    elo, ehi, ewr = rope_front(UP_LO)
    last = [base, d["받침판"], e["발판"], rq, d["길잡이 기둥"], e["도르래"], rc_, d["스프링 틀"], e["장대"], elo, ehi, ewr, e["맨 끈"], e["끈 매듭"], d["가림대"], e["길잡이 꼬치"]]
    s1 = [*H_BASE, H_Q]
    s2, s3 = s1 + [H_STOP], s1 + [H_STOP, H_C]
    s4 = s3 + list(H_FR)
    fx = Q[0] + S_FING * math.cos(UP_LO * DEG)
    steps = [
        dict(cap=T[0], old=[base]),
        dict(cap=T[1], new=[d["받침판"]], old=[base], sk=s1),
        dict(cap=T[2], new=[d["발판"], rq, d["길잡이 기둥"]], old=o1, sk=[H_STOP], sk_old=s1, text=[(STOP[0] + 14, 16, "바닥 R2")],
             stack=[("뒤판", 6.0, "board"), ("받침판", PED_T, "old"), ("발판", HUB_Z1 - TZ[0], "new"), ("틈", 0.5, "gap"), ("고리", 2.0, "ring")], stack_title=f"{H_Q} 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[3], new=[d["도르래"], rc_], old=o2, sk=[H_C], sk_old=s2, spin=[(C[0], C[1], R_FL + 5, 30.0, 130.0)],
             stack=[("뒤판", 6.0, "board"), ("도르래", DR_Z[5] - DR_Z[0], "new"), ("틈", 0.5, "gap"), ("고리", 2.0, "ring")], stack_title=f"{H_C} 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[4], new=[d["스프링 틀"], d["장대"]], old=o3, sk=list(H_FR), sk_old=s3),
        dict(cap=T[5], new=r1, old=o4, sk_old=s4, spin=[(C[0], C[1], R_FL + 5, 60.0, 200.0)]),
        dict(cap=T[6], new=r2, old=o5, sk_old=s4, arrows=[(60, 20, 60, 34)]),
        dict(cap=T[7], new=r3, old=o6, sk_old=s4,
             stack=[("뒤판", 6.0, "board"), ("스프링 틀", FR_Z, "old"), ("가림대", KP_Z[1] - FR_Z, "new")], stack_title="Q15 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[8], old=last, sk_old=s4, arrows=[(fx, 62, fx, 32)], spin=[(C[0], C[1], R_FL + 5, 215.0, 150.0)]),
    ]
    out = K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 16) if K.ROWS >= 16 else (1, K.ROWS), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 것(맨 아래 띠는 바닥판), 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])
    # 5번 칸: 맨 윗줄 꼬치 이름이 세로줄 이름(Q·R)과 겹쳐서 꼬치 아래로 내림
    p = os.path.join(K.FIG_DIR, f"{NO:03d}-steps.svg")
    with open(p, encoding="utf-8", newline="") as fh:
        t = fh.read()
    t = re.sub(rf'(<text x="[\d.]+" y=")([\d.]+)("[^>]*>{H_FR[1]}</text>)', lambda q: f"{q[1]}{float(q[2]) + 22:.1f}{q[3]}", t)
    with open(p, "w", encoding="utf-8", newline="") as fh:
        fh.write(t)
    return out


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    st, mv = statics(), movers(UP_HI)
    pr = lambda n, m: dict(kind="print", file=f"160-{n}.stl", solid=m)   # noqa: E731
    sk = lambda h: dict(kind="skewer", len=SK[h], at=h, solid=st[f"꼬치 {h}"])   # noqa: E731
    pts = rope_pts(pose(UP_HI), 72)
    r = leaf_at(round(pose(UP_HI)["T"], 4))
    knot = mf.Manifold.sphere(KNOT_D / 2, 20).translate((BU[1] + KNOT_D / 2 + 0.2, BH / 2 - 2.0, SLIT_Z)) + tube([(NECK_U[1] - 0.6, BH / 2 - 2.0, SLIT_Z), (BU[1] + 1.0, BH / 2 - 2.0, SLIT_Z)], r=0.5)
    knot = knot.rotate((0, 0, r["ang"] / DEG)).translate((*map(float, r["P"]), 0.0))
    return dict(turn=0, view=dict(az=-26, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])] + [sk(h) for h in (*H_BASE, H_Q)]),
        dict(text=T[2], add=[pr("treadle", mv["발판"]), dict(kind="ring", t=2, solid=st["발판 고리"]), pr("post", st["길잡이 기둥"]), sk(H_STOP)]),
        dict(text=T[3], add=[sk(H_C), pr("drum", mv["도르래"]), dict(kind="ring", t=2, solid=st["도르래 고리"])]),
        dict(text=T[4], add=[pr("spring", spring_asm())] + [sk(h) for h in H_FR]),
        dict(text=T[5], add=[dict(kind="buy", label=f"끈(지름 1.5 mm 면실) {rope_cut_cm()} cm: 발판에 매고 도르래에 한 바퀴", solid=tube(pts[1:]) + mv["끈 매듭"])]),
        dict(text=T[6], add=[dict(kind="buy", label="끈: 장대 끝 덩이의 목에 두 번 감고 틈에 끼움", solid=tube(pts[:2]) + mv["맨 끈"] + knot)]),
        dict(text=T[7], add=[dict(kind="skewer", len=SK_PIN, at="장대 끝 덩이", solid=mv["길잡이 꼬치"]), pr("keeper", st["가림대"])]),
        dict(text=T[8], add=[]),
    ])
