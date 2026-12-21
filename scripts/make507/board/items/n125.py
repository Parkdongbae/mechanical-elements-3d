# 125 복잡한 변형 운동(구멍판 방식) — 받침판(굴대·홈 한 몸) · 손잡이 기어 · 크랭크 기어 셋 · 연결봉 셋 · 짧은 링크 · 아래·위 지레 · 출력 막대
# 3D 모델 src/mm507/models/m125.ts, 키트 src/mm507/kit/k125.ts, 설계표 docs/mm507-sheets/125.md. 좌표 mm = 모델 × 50, 모두 위로 6 mm 옮김.
#   x 오른쪽 +, y 위 +(책상 0), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 원리(모델과 같음): 18·24·30 이 기어(모듈 1.8)가 한 줄로 맞물려 첫째가 한 바퀴 돌 때 둘째는 0.75 바퀴 반대로, 셋째는 0.6 바퀴 같은 쪽으로 돌아요.
#   세 기어의 크랭크 핀(축에서 9, 9.5, 9.5)이 연결봉 셋(77.45, 51.2, 50.25)을 밀어요. 둘째·셋째 연결봉은 아래 지레(반 길이 19) 두 끝을,
#   아래 지레 가운데는 세로 홈을 오르내리며 짧은 링크(26.25)로 위 지레(왼팔 22, 오른팔 25) 오른끝을 밀어요. 첫째 연결봉은 위 지레 왼끝을 밀어요.
#   위 지레 가운데가 출력 막대를 곧게 오르내리게 해요. 세 기어의 바퀴 수가 달라 20 바퀴마다 같은 모양이 되풀이되는 불규칙한 오르내림이 나와요.
# 출력으로 바꾼 곳:
#   · 모든 연결봉이 한 바퀴에 제 기어 가운데 위를 지나가서, 세 기어 앞에는 손잡이를 둘 수 없어요. 그래서 첫째 기어 왼쪽 위에 같은 18 이 손잡이 기어를 더 물렸어요(손잡이 한 바퀴 = 첫째 기어 한 바퀴).
#   · 네 기어의 굴대는 받침판과 한 몸(꼬치 대신), 아래 지레 가운데와 출력 막대의 세로 안내는 받침판의 홈 기둥 둘이 맡아요(꼬치가 홈을 따라 미끄러져요).
#   · 모델의 막대 안내 통(부싱) 대신, 막대에 박은 꼬치와 막대 뒤의 한 몸 핀이 같은 홈을 타요.
import io
import math
from functools import lru_cache

import core as K
import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

NO = 125
NAME = "복잡한 변형 운동"
MODEL = "m125"

DEG = math.pi / 180
TAU = 2 * math.pi

# ═════════════════ 모델 값(× 50) ═════════════════
S50 = 50.0
DY = 6.0                                   # 모두 위로 6 mm 옮김(손가락 자리가 바닥판에서 멀어지게)
MOD = 0.036 * S50                          # 모듈 1.8
ZT = (18, 24, 30)                          # 크랭크 기어 잇수
ZH = 18                                    # 손잡이 기어 잇수(보충)
G = [(-0.972 * S50, 0.85 * S50 + DY), (-0.216 * S50, 0.85 * S50 + DY), (0.756 * S50, 0.85 * S50 + DY)]
CR = (0.18 * S50, 0.19 * S50, 0.19 * S50)  # 크랭크 반지름 9, 9.5, 9.5
POSE = (161 * DEG, 180 * DEG, 180 * DEG)   # 모델 처음 자세의 핀 방향
TH0 = 1.6                                  # 모델 처음 자세의 첫째 기어 각(라디안)
L1, L2, L3, LS = 1.549 * S50, 1.024 * S50, 1.005 * S50, 0.525 * S50     # 77.45, 51.2, 50.25, 26.25
XB, XG = -0.423 * S50, 0.15 * S50          # 출력 막대 줄 −21.15, 아래 지레 가운데 줄 7.5
UL, UR, UE = 0.44 * S50, 0.5 * S50, 0.06 * S50     # 위 지레 왼팔 22, 오른팔 25, 끝이 3 아래
LH, LE = 0.38 * S50, 0.03 * S50            # 아래 지레 반 길이 19, 끝이 1.5 아래
RP = [z * MOD / 2 for z in ZT]             # 피치 반지름 16.2, 21.6, 27
RPH = ZH * MOD / 2
RTIP = [r + MOD for r in RP]
PHI_H = 150 * DEG                          # 첫째 기어에서 본 손잡이 기어 방향
H = (G[0][0] + (RP[0] + RPH) * math.cos(PHI_H), G[0][1] + (RP[0] + RPH) * math.sin(PHI_H))
PERIOD = 20                                # 손잡이 20 바퀴마다 같은 모양

# ═════════════════ 부품 치수 ═════════════════
AXD = 8.5                                  # 크랭크 기어 굴대 지름(받침판과 한 몸, 세워 뽑힘 — 응력 때문에 8.5, 고리가 기어 앞면에 0.55 mm 걸림)
AXD_H = 10.0                               # 손잡이 기어 굴대 지름
PLAY = 0.2                                 # 굴대·구멍 한쪽 틈
COLLAR_R, COLLAR_RH = 6.5, 7.0             # 굴대 뿌리 턱(기어가 얹힘)
HUB_RH = 11.0                              # 손잡이 통 반지름
ARM_R0 = 12.5                              # 팔 가운데 원판 반지름
R_H = 24.0                                 # 손잡이 꼬치 자리(굴대에서)
ARM_W = 11.0
BOSS_R = 5.5                               # 팔 끝 둥근 반지름
ARM_DIR = 180.0                            # 처음 자세(조립 자세)에서 팔이 향하는 쪽(도, 왼쪽) — 조립 때 연결봉 길을 막지 않게
EYE_R = 5.0                                # 막대 눈 바깥 반지름
BODY_W = 9.0                               # 연결봉·링크·막대 폭
BEAM_W = 10.5                              # 두 지레 폭(층과 나란한 굽힘 때문에 넓힘)
PIN_BOSS_R = 3.5                           # 크랭크 핀 뿌리 돋을 반지름
PIN_C = 6.0                                # 지레 가운데 한 몸 핀(뒤로 뻗어 홈을 탐)·막대 뒤 핀 지름
C_HOLE = PIN_C + K.TURN_ALLOW              # 그 핀이 도는 구멍(링크·막대 눈)
BAR_TOP = 22.0                             # 막대 위 끝(가운데 기준, B 에서)
BAR_PIN = 14.0                             # 막대 뒤 핀(B 에서 위로)
SLOT_HW = C_HOLE / 2                       # 홈 반폭(핀 둘레 한쪽 0.2)
RAIL_HW = SLOT_HW + 2.5                    # 홈 기둥 반폭
MOUNTS = ["B3", "H1", "L11", "I15"]        # 받침판을 거는 꼬치 자리
MOUNT_BOSS = ["B3", "H1"]                  # 홈 기둥 밖에 있어 따로 돋을이 있는 곳
# 맞물림 열쇠(기어 앞쪽 3.5 mm 만): 둘째 기어의 막힌 이 사이 넷 ↔ 첫째·셋째 기어의 이 빠진 곳(셋·다섯)
KEY_Z0, KEY_FULL = 11.0, 13.5              # 열쇠 층 시작, 막힘이 다 차는 높이(45도로 차오름)
KEY_GAPS2 = (0, 6, 12, 18)                 # 둘째 기어(24)의 막힌 이 사이(이 j 와 j+1 사이)
KEY_MISS = {0: (1, 7, 13), 2: (1, 7, 13, 19, 25)}    # 첫째(18)·셋째(30)의 이 빠진 곳(이 번호)

# ── 앞뒤(z) 쌓기(뒤판 앞면 0) ──
Z_PL = (0.0, 4.0)                          # 받침판
Z_COL = 5.5                                # 굴대 턱 윗면 = 기어 뒷면
Z_G = (5.5, 14.5)                          # 기어(9 mm)
Z_AXT = 14.8                               # 크랭크 굴대 끝 턱(고리가 얹힘)
Z_RAX = (14.8, 16.8)                       # 크랭크 굴대 고리
Z_TIP = 17.0                               # 크랭크 굴대 끝
Z_PB = 17.2                                # 크랭크 핀 돋을 윗면
Z_ROD = (17.5, 21.5)                       # 연결봉 셋·링크·출력 막대
Z_RPIN = (21.8, 23.8)                      # 크랭크 핀 고리
Z_PINT = 24.0                              # 크랭크 핀 끝
Z_BM = (22.0, 26.0)                        # 아래·위 지레
Z_RJ = (26.3, 28.3)                        # 지레 앞 고리 넷
Z_JPT = 28.5                               # 연결봉·링크 핀 끝
Z_RAIL = 17.0                              # 홈 기둥 윗면
Z_SLOT0 = 8.0                              # 홈 바닥
Z_CP0 = Z_SLOT0 + 0.5                      # 지레 가운데 핀·막대 뒤 핀 뒤끝
# 손잡이(기어 + 통 + 팔 한 몸, 팔 앞면을 바닥에 놓고 뒤집어 뽑음)
Z_HT = (5.5, 15.0)                         # 손잡이 기어 이(앞 1.5 mm 는 45도로 깎음)
HT_CH = 1.5
CONE_R0 = 16.5                             # 이 앞면의 통 반지름(여기서 45도로 좁아져 통 11)
Z_ARM = (25.0, 37.0)                       # 팔(두께 12, 손잡이 꼬치 구멍이 앞에서 8.8 mm)
Z_HB = 29.0                                # 굴대 구멍(지름 10.4) 앞끝 = 안쪽 턱 뒷면
Z_POCK = 33.0                              # 고리 홈 바닥(여기서 앞으로 반지름 5.5, 뒤로 45도로 좁아짐)
POCK_R = K.RING_OD / 2 + 0.5
Z_HAXT = Z_HB - 0.3                        # 손잡이 굴대 끝 턱
Z_RH = (Z_POCK - 0.2, Z_POCK + 1.8)        # 손잡이 굴대 고리(팔 앞면 홈 속)
Z_HTIP = Z_RH[1] + 0.2
Z_SKB = 28.2                               # 손잡이 꼬치 구멍 바닥(뒤는 45도 뾰족)
Z_HAND = (Z_SKB, Z_SKB + 30.0)             # 손잡이 꼬치 28.2~58.2
Z_MB = 10.0                                # 받침판 걸이 돋을 윗면
SK_MOUNT = (15, -6.0, 9.0)
SK_HAND = 30

HAND_N = 10.0
HOLD_N = 50.0                              # 막대를 손으로 붙잡아 버티는 힘의 한계: 막대 옆면 두 곳을 손가락으로 집음 = 2 × 살갗·플라스틱 마찰 0.5 × 옆 집기 힘 50 뉴턴(10~12살)
MU_LOW = 0.2                               # 플라스틱끼리 마찰 계수의 낮은 쪽(힘이 가장 커지는 쪽)
TOL_V = 0.01
LOCK_MU_MIN = 0.77
LIM_X = 10.0 / 1.1                         # 층을 가로지르는 굽힘 한도(세워 뽑은 굴대·핀)
LIM_P = 15.0 / 1.1                         # 층과 나란한 굽힘 한도(납작하게 뽑은 판·이뿌리)
FINGER_D, FINGER_LEN = 16.0, 15.0
FINGER_MIN = 12.0 * 1.1
RHO, FILL, G_ACC = 1.24e-3, 0.55, 9.81e-3

SKEWERS = [
    dict(len=SK_MOUNT[0], count=4, use=f"받침판 걸이 꼬치({', '.join(MOUNTS)}) — 뒤판에 먼저 꽂고 받침판을 끼워요", at=list(MOUNTS)),
    dict(len=SK_HAND, count=1, use="손잡이(손잡이 팔 끝 구멍 바닥까지 꼭 끼워요)", at=[]),
]
RINGS = {2: 11, 4: 0}
BUY = [("(고리가 핀에서 헐렁할 때만) 종이테이프 또는 마스킹테이프", "조금(핀에 한 겹씩 감을 만큼)")]


# ═════════════════ 기어 각과 움직임 ═════════════════
def _gang_raw(th):
    s1, s2, s3 = (TAU / z for z in ZT)
    t2 = math.pi - s2 - (s2 / s1) * (th + s1 / 2)
    t3 = math.pi - s3 - (s3 / s2) * (t2 + s2 / 2)
    sh = TAU / ZH
    th_h = 2 * PHI_H + math.pi + sh / 2 - th
    return [th, t2, t3, th_h]


GEAR_BL = 0.15                             # 이 두께에서 뺀 틈(기어마다)


def _outline(z):
    return K.gear(z, MOD, bl=GEAR_BL)


@lru_cache(None)
def _phase_fix():
    """모델의 맞물림 식이 이 출력 기어 윤곽에서도 이 사이 한가운데에 오도록, 끌려가는 기어마다 고르게 맞추는 작은 각(라디안)"""
    raw = _gang_raw(TH0)
    pairs = [(0, 1, G[0], G[1], ZT[0], ZT[1]), (1, 2, G[1], G[2], ZT[1], ZT[2]), (0, 3, G[0], H, ZT[0], ZH)]
    fix = [0.0, 0.0, 0.0, 0.0]
    for a, b, ca, cb, za, zb in pairs:
        ga = affinity.translate(affinity.rotate(_outline(za), raw[a] + fix[a], origin=(0, 0), use_radians=True), *ca)
        step = TAU / zb
        free = []
        n = 240
        for k in range(n):
            c = -step / 2 + step * k / n
            gb = affinity.translate(affinity.rotate(_outline(zb), raw[b] + c, origin=(0, 0), use_radians=True), *cb)
            free.append(not ga.intersects(gb))
        # 이어진 빈 구간의 가운데
        best, run, start = (0, 0), 0, 0
        for k in range(2 * n):
            if free[k % n]:
                if run == 0:
                    start = k
                run += 1
                if run > best[0]:
                    best = (run, start)
            else:
                run = 0
        mid = best[1] + (best[0] - 1) / 2
        fix[b] = -step / 2 + step * (mid % n) / n
    return tuple(fix)


def gang(th):
    raw = _gang_raw(th)
    f = _phase_fix()
    return [raw[i] + f[i] for i in range(4)]


def _arm_phi():
    return ARM_DIR - math.degrees(gang(TH0)[3])


@lru_cache(None)
def _beta():
    g0 = gang(TH0)
    return tuple(POSE[i] - g0[i] for i in range(3))


def pins(th, oG=None):
    a = gang(th)
    b = _beta()
    out = []
    for i in range(3):
        ox, oy = (oG[i] if oG else (0.0, 0.0))
        out.append((G[i][0] + ox + CR[i] * math.cos(a[i] + b[i]), G[i][1] + oy + CR[i] * math.sin(a[i] + b[i])))
    return out


def off(q, sx, ln, e):
    return (math.cos(q) * sx * ln + math.sin(q) * e, math.sin(q) * sx * ln - math.cos(q) * e)


def _newton(f, x, it=40):
    x = np.array(x, float)
    det = 0.0
    for _ in range(it):
        r = f(x)
        J = np.zeros((2, 2))
        h = 1e-7
        for k in range(2):
            d = np.zeros(2)
            d[k] = h
            J[:, k] = (f(x + d) - r) / h
        det = float(np.linalg.det(J))
        dx = np.linalg.solve(J, -r)
        x = x + dx
        if np.abs(dx).max() < 1e-11:
            break
    return x, abs(det)


def solve(th, guess=None, o=None):
    """첫째 기어 각 th(라디안)에서 아래 지레(각 q, 가운데 높이 yc), 위 지레(각 p, 가운데 높이 yb).
    o = 이음 놀음(헛도는 양 계산용): P1~P3·A·E2·E3·D·C·B 의 두 방향 옮김과 홈 놀음 sC·sB, 기어 굴대 놀음 G1~G3"""
    o = o or {}
    z = (0.0, 0.0)
    oG = [o.get("G1", z), o.get("G2", z), o.get("G3", z)]
    P = pins(th, oG)
    P = [(P[i][0] + o.get(f"P{i + 1}", z)[0], P[i][1] + o.get(f"P{i + 1}", z)[1]) for i in range(3)]
    th_extra = o.get("a", (0.0, 0.0, 0.0))
    if any(th_extra):
        b = _beta()
        a = gang(th)
        P = [(P[i][0] + CR[i] * (math.cos(a[i] + b[i] + th_extra[i]) - math.cos(a[i] + b[i])),
              P[i][1] + CR[i] * (math.sin(a[i] + b[i] + th_extra[i]) - math.sin(a[i] + b[i]))) for i in range(3)]
    sC, sB = o.get("sC", 0.0), o.get("sB", 0.0)
    dC, dB = o.get("C", z), o.get("B", z)
    dE2, dE3, dA, dD = o.get("E2", z), o.get("E3", z), o.get("A", z), o.get("D", z)
    g0 = guess if guess is not None else (0.0, 95.0 + DY, 0.0, 124.0 + DY)

    def F(x):
        q, yc = x
        cx, cy = XG + sC + dC[0], yc + dC[1]
        v2, v3 = off(q, -1, LH, LE), off(q, 1, LH, LE)
        return np.array([math.hypot(cx + v2[0] + dE2[0] - P[1][0], cy + v2[1] + dE2[1] - P[1][1]) - L2,
                         math.hypot(cx + v3[0] + dE3[0] - P[2][0], cy + v3[1] + dE3[1] - P[2][1]) - L3])
    (q, yc), dl = _newton(F, g0[:2])
    Cs = (XG + sC, yc)

    def U(x):
        p, yb = x
        bx, by = XB + sB + dB[0], yb + dB[1]
        va, vd = off(p, -1, UL, UE), off(p, 1, UR, UE)
        return np.array([math.hypot(bx + va[0] + dA[0] - P[0][0], by + va[1] + dA[1] - P[0][1]) - L1,
                         math.hypot(bx + vd[0] + dD[0] - Cs[0], by + vd[1] + dD[1] - Cs[1]) - LS])
    (p, yb), du = _newton(U, g0[2:])
    return (float(q), float(yc), float(p), float(yb)), dl, du


N_TAB = PERIOD * 360                       # 손잡이 1도마다, 20 바퀴


@lru_cache(None)
def table():
    """20 바퀴를 1도마다 푼 표: th, q, yc, p, yb, 두 지레 풀이의 행렬식"""
    rows = []
    g = None
    for k in range(N_TAB + 1):
        th = TH0 + k * DEG
        s, dl, du = solve(th, g)
        g = s
        rows.append((th,) + s + (dl, du))
    return np.array(rows)


def state(th):
    """임의의 th 에서 자세(표에서 가장 가까운 칸을 첫 값으로 다시 풂)"""
    k = int(round(((th - TH0) / DEG) % N_TAB))
    t = table()[k]
    s, _, _ = solve(th, tuple(t[1:5]))
    return s


def points(th, s=None):
    q, yc, p, yb = s if s is not None else state(th)
    P = pins(th)
    C, B = (XG, yc), (XB, yb)
    v2, v3 = off(q, -1, LH, LE), off(q, 1, LH, LE)
    va, vd = off(p, -1, UL, UE), off(p, 1, UR, UE)
    return dict(P=P, C=C, B=B, E2=(C[0] + v2[0], C[1] + v2[1]), E3=(C[0] + v3[0], C[1] + v3[1]),
                A=(B[0] + va[0], B[1] + va[1]), D=(B[0] + vd[0], B[1] + vd[1]), q=q, p=p, yc=yc, yb=yb)


@lru_cache(None)
def ranges():
    t = table()
    return dict(yb=(float(t[:, 4].min()), float(t[:, 4].max())), yc=(float(t[:, 2].min()), float(t[:, 2].max())),
                q=(float(t[:, 1].min()), float(t[:, 1].max())), p=(float(t[:, 3].min()), float(t[:, 3].max())))


# ═════════════════ 평면 모양(부품 자리 좌표) ═════════════════
def _circ(x, y, r, n=64):
    return Point(x, y).buffer(r, n)


def _ann(x, y, ro, ri):
    return _circ(x, y, ro).difference(_circ(x, y, ri))


def _slot_rect(x, y0, y1, hw):
    return LineString([(x, y0), (x, y1)]).buffer(hw, 32)


@lru_cache(None)
def slot_spans():
    r = ranges()
    c = (r["yc"][0] - SLOT_HW - 0.3, r["yc"][1] + SLOT_HW + 0.3)
    b = (r["yb"][0] - SLOT_HW - 0.3, r["yb"][1] + BAR_PIN + SLOT_HW + 0.3)
    return c, b


@lru_cache(None)
def frame_plan():
    (c0, c1), (b0, b1) = slot_spans()
    mh, m1, mc, mb = (K.hole(n) for n in MOUNTS)
    parts = [K.stadium(H, G[0], 16), K.stadium(G[0], G[1], 16), K.stadium(G[1], G[2], 16),
             K.stadium(H, mh, 12), K.stadium(m1, (m1[0], G[0][1]), 12),
             K.stadium(G[1], (XG, c0 + 2), 12), K.stadium((XB, G[0][1]), (XB, b0 + 2), 12),
             K.stadium((XB, (b0 + b1) / 2 - 8), (XG, c1 + 1), 10)]
    parts += [rail_plan_c(), rail_plan_b()]
    g = unary_union(parts).buffer(1.0, 16).buffer(-1.0, 16)
    for n in MOUNTS:
        g = g.difference(K.fit_hole(*K.hole(n)))
    return g


@lru_cache(None)
def rail_plan_c():
    (c0, c1), _ = slot_spans()
    mc = K.hole(MOUNTS[2])
    return unary_union([box(XG - RAIL_HW, c0 - 3.0, XG + RAIL_HW, mc[1]), _circ(mc[0], mc[1], BOSS_R), K.stadium((XG, mc[1]), mc, 2 * BOSS_R)])


@lru_cache(None)
def rail_plan_b():
    _, (b0, b1) = slot_spans()
    mb = K.hole(MOUNTS[3])
    return unary_union([box(XB - RAIL_HW, b0 - 3.0, XB + RAIL_HW, mb[1]), _circ(mb[0], mb[1], BOSS_R), K.stadium((XB, mb[1]), mb, 2 * BOSS_R)])


@lru_cache(None)
def slots():
    (c0, c1), (b0, b1) = slot_spans()
    return _slot_rect(XG, c0 + SLOT_HW, c1 - SLOT_HW, SLOT_HW), _slot_rect(XB, b0 + SLOT_HW, b1 - SLOT_HW, SLOT_HW)


def frame_layers():
    holes = unary_union([K.fit_hole(*K.hole(n)) for n in MOUNTS])
    rails = unary_union([rail_plan_c(), rail_plan_b()]).difference(holes)
    sc, sb = slots()
    L = [(frame_plan(), Z_PL[0], Z_PL[1]),
         (rails, Z_PL[1] - 0.01, Z_SLOT0), (rails.difference(sc).difference(sb), Z_SLOT0 - 0.01, Z_RAIL)]
    for n in MOUNT_BOSS:
        x, y = K.hole(n)
        L.append((_circ(x, y, BOSS_R).difference(K.fit_hole(x, y)), Z_PL[1] - 0.01, Z_MB))
    for i in range(3):
        x, y = G[i]
        L += [(_circ(x, y, COLLAR_R), Z_PL[1] - 0.01, Z_COL), (_circ(x, y, AXD / 2), Z_COL - 0.01, Z_AXT),
              (_circ(x, y, K.SKEWER_D / 2, 32), Z_AXT - 0.01, Z_TIP)]
    L += [(_circ(H[0], H[1], COLLAR_RH), Z_PL[1] - 0.01, Z_COL), (_circ(H[0], H[1], AXD_H / 2), Z_COL - 0.01, Z_HAXT),
          (_circ(H[0], H[1], K.SKEWER_D / 2, 32), Z_HAXT - 0.01, Z_HTIP)]
    return L


# ── 도는 부품(자기 좌표: 굴대·가운데가 원점) ──
def _fan(a0, a1, r):
    n = max(2, int(abs(a1 - a0) / DEG) + 1)
    return Polygon([(0.0, 0.0)] + [(r * math.cos(a0 + (a1 - a0) * k / n), r * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)])


def _r_root(z):
    return z * MOD / 2 - 1.25 * MOD


def _clean(g):
    """작은 조각·겹친 꼭짓점을 없애 STL 이 물샐틈없게(0.001 mm 격자에 맞춤)"""
    g = shapely.set_precision(g.buffer(0.02, 8).buffer(-0.02, 8), 0.001)
    polys = [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and p.area > 0.01]
    return max(polys, key=lambda p: p.area) if len(polys) == 1 else unary_union(polys)


@lru_cache(None)
def key_outline(i, grow):
    """열쇠 층의 기어 윤곽. 첫째·셋째: 이 빠진 곳(KEY_MISS)의 이를 이뿌리 원까지 깎음. 둘째: 막힌 이 사이(KEY_GAPS2)를
    이 옆면에서 grow 만큼 메움(grow 가 크면 이끝 원까지 다 메움 — 아래 층 위에 45도로 차오르게)"""
    z = ZT[i]
    o = _outline(z)
    st = TAU / z
    if i in KEY_MISS:
        cut = unary_union([_fan(st * (k - 0.5) + 1e-4, st * (k + 0.5) - 1e-4, RTIP[i] + 5) for k in KEY_MISS[i]])
        return _clean(o.difference(cut.difference(_circ(0, 0, _r_root(z) + 0.05, 256))))
    if grow <= 0:
        return o
    # 이 옆면과 이뿌리에서 grow 만큼 자람(층마다 0.5 mm 씩 = 45도로 차오름), 끝은 이끝 원
    tip = _circ(0, 0, RTIP[i], 256)
    grown = o.buffer(grow, 16)
    fills = [_fan(st * j, st * (j + 1), RTIP[i] + 5).intersection(tip).intersection(grown) for j in KEY_GAPS2]
    return _clean(unary_union([o] + fills))


@lru_cache(None)
def gear_disc(i):
    return _outline(ZT[i]).difference(_circ(0, 0, AXD / 2 + PLAY))


def gear_pin_xy(i):
    b = _beta()[i]
    return CR[i] * math.cos(b), CR[i] * math.sin(b)


@lru_cache(None)
def gear_body_layers(i):
    """기어 판: 열쇠 층 아래는 보통 이, 열쇠 층은 0.25 mm 씩(둘째는 막힘이 45도로 차오름)"""
    bore = _circ(0, 0, AXD / 2 + PLAY)
    if i in KEY_MISS:
        L = [(gear_disc(i), Z_G[0], KEY_Z0)]
        L.append((_clean(key_outline(i, 0).difference(bore)), KEY_Z0 - 0.01, Z_G[1]))
        return tuple(L)
    # 막힘은 KEY_Z0 보다 0.02 위에서 시작(첫째·셋째 기어의 빠진 이가 KEY_Z0 까지 있으므로 층 이음 0.01 이 겹치지 않게)
    L = [(gear_disc(i), Z_G[0], KEY_Z0 + 0.03)]
    z = KEY_Z0 + 0.02
    while z < KEY_FULL - 1e-9:
        z1 = min(z + 0.5, KEY_FULL)
        L.append((_clean(key_outline(i, round(z1 - KEY_Z0, 3)).difference(bore)), z, z1))
        z = z1
    L.append((_clean(key_outline(i, 50.0).difference(bore)), KEY_FULL - 0.01, Z_G[1]))
    return tuple(L)


def gear_layers(i):
    px, py = gear_pin_xy(i)
    return list(gear_body_layers(i)) + [(_circ(px, py, PIN_BOSS_R), Z_G[1] - 0.01, Z_PB),
                                        (_circ(px, py, K.SKEWER_D / 2, 48), Z_PB - 0.01, Z_PINT)]


@lru_cache(None)
def hgear_disc():
    return _outline(ZH).difference(_circ(0, 0, AXD_H / 2 + PLAY))


@lru_cache(None)
def arm_plan(with_hole=True):
    g = unary_union([_circ(0, 0, ARM_R0), K.stadium((0, 0), (R_H, 0), ARM_W), _circ(R_H, 0, BOSS_R)])
    if with_hole:
        g = g.difference(K.fit_hole(R_H, 0))
    return affinity.rotate(g, _arm_phi(), origin=(0, 0))


def _arm_hole_xy():
    a = _arm_phi() * DEG
    return R_H * math.cos(a), R_H * math.sin(a)


@lru_cache(None)
def hgear_layers():
    """손잡이 한 몸: 이 18개(앞 1.5 mm 는 45도로 깎음) · 45도로 좁아지는 통 · 두께 12 팔(앞면에 고리 홈, 끝에 손잡이 꼬치 구멍).
    가운데 구멍: 굴대(지름 10) 구멍 → 안쪽 턱(꼬치 굵기 굴대 끝만 지남) → 45도 깔때기 → 고리 홈"""
    bore = _circ(0, 0, AXD_H / 2 + PLAY)
    tip_hole = _circ(0, 0, (K.SKEWER_D + 1.0) / 2)
    out = _outline(ZH)
    L = [(out.difference(bore), Z_HT[0], Z_HT[1] - HT_CH)]
    z = Z_HT[1] - HT_CH
    while z < Z_HT[1] - 1e-9:                                  # 이 앞쪽 45도 깎기(뒤집어 뽑을 때 받침 없이)
        r = CONE_R0 + (Z_HT[1] - (z + 0.5))
        L.append((out.intersection(_circ(0, 0, r, 128)).difference(bore), z - 0.01, z + 0.5))
        z += 0.5
    z = Z_HT[1]
    while CONE_R0 - (z - Z_HT[1]) > HUB_RH + 1e-9:            # 45도로 좁아지는 통(연결봉 1 을 피함)
        r = CONE_R0 - (z - Z_HT[1])
        L.append((_circ(0, 0, r, 128).difference(bore), z - 0.01, z + 0.5))
        z += 0.5
    L.append((_circ(0, 0, HUB_RH).difference(bore), z - 0.01, Z_ARM[0]))
    hx, hy = _arm_hole_xy()
    arm = arm_plan(False)
    sk = K.fit_hole(hx, hy)
    # 팔: 뒤에서 앞으로. 손잡이 꼬치 구멍은 앞에서 Z_SKB 까지, 그 뒤는 45도 뾰족 끝
    zc = Z_SKB - K.FIT_D / 2
    L.append((arm.difference(bore), Z_ARM[0] - 0.01, zc))
    z = zc
    while z < Z_SKB - 1e-9:
        r = (z + 0.5 - zc)
        L.append((arm.difference(bore).difference(_circ(hx, hy, min(r, K.FIT_D / 2), 64)), z - 0.01, min(z + 0.5, Z_SKB)))
        z += 0.5
    L.append((arm.difference(bore).difference(sk), Z_SKB - 0.01, Z_HB))
    L.append((arm.difference(tip_hole).difference(sk), Z_HB - 0.01, Z_POCK - (POCK_R - (K.SKEWER_D + 1.0) / 2)))
    z = Z_POCK - (POCK_R - (K.SKEWER_D + 1.0) / 2)
    while z < Z_POCK - 1e-9:                                   # 고리 홈 바닥 45도 깔때기
        r = (K.SKEWER_D + 1.0) / 2 + (z + 0.5 - (Z_POCK - (POCK_R - (K.SKEWER_D + 1.0) / 2)))
        L.append((arm.difference(_circ(0, 0, min(r, POCK_R), 128)).difference(sk), z - 0.01, min(z + 0.5, Z_POCK)))
        z += 0.5
    L.append((arm.difference(_circ(0, 0, POCK_R, 128)).difference(sk), Z_POCK - 0.01, Z_ARM[1]))
    return tuple(L)


@lru_cache(None)
def rod_plan(L):
    g = unary_union([LineString([(0, 0), (L, 0)]).buffer(BODY_W / 2, 32), _circ(0, 0, EYE_R), _circ(L, 0, EYE_R)])
    return g.difference(K.turn_hole(0, 0))


def rod_layers(L):
    return [(rod_plan(L), Z_ROD[0], Z_ROD[1]), (_circ(L, 0, K.SKEWER_D / 2, 48), Z_ROD[1] - 0.01, Z_JPT)]


EYE_RC = C_HOLE / 2 + 2.3                  # 지레 가운데 핀이 도는 눈(링크·막대) 바깥 반지름


@lru_cache(None)
def link_plan():
    g = unary_union([LineString([(0, 0), (LS, 0)]).buffer(BODY_W / 2, 32), _circ(0, 0, EYE_RC), _circ(LS, 0, EYE_R)])
    return g.difference(_circ(0, 0, C_HOLE / 2, 64))


def link_layers():
    return [(link_plan(), Z_ROD[0], Z_ROD[1]), (_circ(LS, 0, K.SKEWER_D / 2, 48), Z_ROD[1] - 0.01, Z_JPT)]


@lru_cache(None)
def bar_plan():
    return unary_union([LineString([(0, 0), (0, BAR_TOP)]).buffer(BODY_W / 2, 32), _circ(0, 0, EYE_RC)]).difference(_circ(0, 0, C_HOLE / 2, 64))


def bar_layers():
    return [(bar_plan(), Z_ROD[0], Z_ROD[1]), (_circ(0, BAR_PIN, PIN_C / 2, 48), Z_CP0, Z_ROD[0] + 0.01)]


def _beam_pts(kind):
    return [(-LH, -LE), (0.0, 0.0), (LH, -LE)] if kind == "lower" else [(-UL, -UE), (0.0, 0.0), (UR, -UE)]


@lru_cache(None)
def beam_plan(kind):
    pts = _beam_pts(kind)
    g = unary_union([LineString(pts).buffer(BEAM_W / 2, 32)] + [_circ(x, y, max(EYE_R, BEAM_W / 2)) for x, y in pts])
    for x, y in (pts[0], pts[2]):
        g = g.difference(K.turn_hole(x, y))
    return g


def beam_layers(kind):
    """지레 + 가운데 한 몸 핀(뒤로 뻗어 링크·막대 눈을 지나 홈을 탐)"""
    return [(beam_plan(kind), Z_BM[0], Z_BM[1]), (_circ(0, 0, PIN_C / 2, 48), Z_CP0, Z_BM[0] + 0.01)]


def _ring2d():
    return _ann(0, 0, K.RING_OD / 2, K.RING_D / 2)


def _sk2d():
    return _circ(0, 0, K.SKEWER_D / 2, 32)


# ═════════════════ 자세마다 놓기 ═════════════════
def _tr(layers, deg, x, y):
    return [(affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), x, y), z0, z1) for g, z0, z1 in layers]


def handle_xy(th):
    a = gang(th)[3] + _arm_phi() * DEG
    return H[0] + R_H * math.cos(a), H[1] + R_H * math.sin(a)


@lru_cache(None)
def statics():
    d = {"받침판": frame_layers()}
    for n in MOUNTS:
        x, y = K.hole(n)
        d[f"걸이 꼬치 {n}"] = [(_tr([(_sk2d(), 0, 0)], 0, x, y)[0][0], SK_MOUNT[1], SK_MOUNT[2])]
    for i in range(3):
        d[f"굴대 고리 {i + 1}"] = [(affinity.translate(_ring2d(), *G[i]), Z_RAX[0], Z_RAX[1])]
    d["손잡이 굴대 고리"] = [(affinity.translate(_ring2d(), *H), Z_RH[0], Z_RH[1])]
    return d


@lru_cache(None)
def _lay(key):
    """부품 자기 좌표의 층(바뀌지 않으니 한 번만)"""
    if isinstance(key, tuple) and key[0] == "g":
        return tuple(gear_layers(key[1]))
    if key == "h":
        return tuple(hgear_layers())
    if key == "hsk":
        return ((_sk2d(), Z_HAND[0], Z_HAND[1]),)
    if isinstance(key, tuple) and key[0] == "r":
        return tuple(rod_layers((L1, L2, L3)[key[1]]))
    if key == "link":
        return tuple(link_layers())
    if key == "bar":
        return tuple(bar_layers())
    if key in ("lower", "upper"):
        return tuple(beam_layers(key))
    if key == "rpin":
        return ((_ring2d(), Z_RPIN[0], Z_RPIN[1]),)
    if key == "rj":
        return ((_ring2d(), Z_RJ[0], Z_RJ[1]),)
    raise KeyError(key)


@lru_cache(None)
def _plan(key):
    """겹침 걸러내기용: 모든 층을 합친 평면 모양과 앞뒤 범위"""
    L = _lay(key)
    return unary_union([g for g, _, _ in L]), min(z0 for _, z0, _ in L), max(z1 for _, _, z1 in L)


ROTATE_IN_PLACE = ("첫째 기어", "둘째 기어", "셋째 기어", "손잡이 기어")


@lru_cache(None)
def _solid_own(key):
    return to_solid(list(_lay(key)))


def moving_solids(th, s=None):
    """움직이는 부품 입체: 자기 좌표 입체를 한 번 만들어 돌리고 옮김(층을 다시 쌓지 않음)"""
    return {nm: _solid_own(key).rotate((0.0, 0.0, deg)).translate((x, y, 0.0)) for nm, (key, deg, x, y) in placements(th, s).items()}


def placements(th, s=None):
    """움직이는 부품마다 (층 열쇠, 돌림 각(도), x, y)"""
    pt = points(th, s)
    a = gang(th)
    d = {}
    for i, nm in enumerate(("첫째 기어", "둘째 기어", "셋째 기어")):
        d[nm] = (("g", i), math.degrees(a[i]), *G[i])
    d["손잡이 기어"] = ("h", math.degrees(a[3]), *H)
    d["손잡이 꼬치"] = ("hsk", 0.0, *handle_xy(th))
    P, A, E2, E3, C, D, B = pt["P"], pt["A"], pt["E2"], pt["E3"], pt["C"], pt["D"], pt["B"]
    for i, (nm, p0, p1) in enumerate((("첫째 연결봉", P[0], A), ("둘째 연결봉", P[1], E2), ("셋째 연결봉", P[2], E3))):
        d[nm] = (("r", i), math.degrees(math.atan2(p1[1] - p0[1], p1[0] - p0[0])), *p0)
    d["링크"] = ("link", math.degrees(math.atan2(D[1] - C[1], D[0] - C[0])), *C)
    d["출력 막대"] = ("bar", 0.0, *B)
    d["아래 지레"] = ("lower", math.degrees(pt["q"]), *C)
    d["위 지레"] = ("upper", math.degrees(pt["p"]), *B)
    for i in range(3):
        d[f"핀 고리 {i + 1}"] = ("rpin", 0.0, *P[i])
    for nm, p0 in (("A", A), ("E2", E2), ("E3", E3), ("D", D)):
        d[f"지레 고리 {nm}"] = ("rj", 0.0, *p0)
    return d


def moving(th, s=None):
    return {nm: _tr(_lay(key), deg, x, y) for nm, (key, deg, x, y) in placements(th, s).items()}


def scene(th, s=None):
    d = dict(statics())
    d.update(moving(th, s))
    return d


def to_solid(layers):
    return K.layers(layers)


# ═════════════════ 출력 부품(뽑는 자세, 바닥 z=0) ═════════════════
def _shift(layers, dz):
    return [(g, z0 + dz, z1 + dz) for g, z0, z1 in layers]


def _flip(layers, ztop):
    """뒤집어 뽑기: 세로축(y) 둘레로 반 바퀴 돌림(좌우가 바뀌고 앞뒤가 바뀜 — 거울상이 아님)"""
    return [(affinity.scale(g, -1, 1, origin=(0, 0)), ztop - z1, ztop - z0) for g, z0, z1 in layers]


def frame_make():
    return to_solid(frame_layers())


def gear_make(i):
    return lambda: to_solid(_shift(gear_layers(i), -Z_G[0]))


def hgear_make():
    return to_solid(_flip(hgear_layers(), Z_ARM[1]))


def rod_make(L):
    return lambda: to_solid(_shift(rod_layers(L), -Z_ROD[0]))


def link_make():
    return to_solid(_shift(link_layers(), -Z_ROD[0]))


def bar_make():
    return to_solid(_flip(bar_layers(), Z_ROD[1]))


def beam_make(kind):
    return lambda: to_solid(_flip(beam_layers(kind), Z_BM[1]))


PARTS = [
    dict(file="125-frame.stl", label="받침판(굴대 넷 · 세로 홈 기둥 둘 · 걸이 돋을, 한 몸)", count=1, make=frame_make,
         pose="판을 바닥에 눕히고 굴대와 홈 기둥이 위로 서게 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요)"),
    dict(file="125-hgear.stl", label="손잡이(이 18개 기어 + 통 + 팔, 한 몸)", count=1, make=hgear_make,
         pose="팔 앞면(고리 홈과 꼬치 구멍이 있는 면)을 바닥에 놓고 기어가 맨 위에 오게 뒤집어 뽑아요(통과 이 앞쪽이 45도로 비스듬해서 서포트 없이 뽑혀요)"),
    dict(file="125-gear18.stl", label="첫째 기어(이 18개 + 크랭크 핀, 앞쪽에 이 빠진 곳 셋, 한 몸)", count=1, make=gear_make(0), pose="기어를 바닥에 눕히고 핀이 위로 서게 뽑아요"),
    dict(file="125-gear24.stl", label="둘째 기어(이 24개 + 크랭크 핀, 앞쪽에 막힌 이 사이 넷, 한 몸)", count=1, make=gear_make(1), pose="기어를 바닥에 눕히고 핀이 위로 서게 뽑아요"),
    dict(file="125-gear30.stl", label="셋째 기어(이 30개 + 크랭크 핀, 앞쪽에 이 빠진 곳 다섯, 한 몸)", count=1, make=gear_make(2), pose="기어를 바닥에 눕히고 핀이 위로 서게 뽑아요"),
    dict(file="125-rod1.stl", label="첫째 연결봉(가장 긴 것, 끝에 핀)", count=1, make=rod_make(L1), pose="납작하게 눕히고 핀이 위로 서게 뽑아요"),
    dict(file="125-rod2.stl", label="둘째 연결봉(끝에 핀)", count=1, make=rod_make(L2), pose="납작하게 눕히고 핀이 위로 서게 뽑아요"),
    dict(file="125-rod3.stl", label="셋째 연결봉(끝에 핀)", count=1, make=rod_make(L3), pose="납작하게 눕히고 핀이 위로 서게 뽑아요"),
    dict(file="125-link.stl", label="링크(짧은 막대, 끝에 핀)", count=1, make=link_make, pose="납작하게 눕히고 핀이 위로 서게 뽑아요"),
    dict(file="125-lower.stl", label="아래 지레(끝 눈 둘 + 가운데 뒤로 뻗은 핀)", count=1, make=beam_make("lower"), pose="앞면을 바닥에 놓고 가운데 핀이 위로 서게 뽑아요"),
    dict(file="125-upper.stl", label="위 지레(끝 눈 둘 + 가운데 뒤로 뻗은 핀)", count=1, make=beam_make("upper"), pose="앞면을 바닥에 놓고 가운데 핀이 위로 서게 뽑아요"),
    dict(file="125-bar.stl", label="출력 막대(뒤에 핀)", count=1, make=bar_make, pose="앞면을 바닥에 놓고 핀이 위로 서게 뽑아요"),
]


# ═════════════════ 겹침 검사 도구 ═════════════════
def _items(d):
    out = []
    for nm, layers in d.items():
        for g, z0, z1 in layers:
            if not g.is_empty:
                out.append((nm, g, z0, z1, g.bounds))
    return out


def overlap2d(d, skip=()):
    """층 모양끼리 실제로 겹친 부피(넓이 × 겹친 두께). 같은 부품끼리는 안 봄"""
    it = _items(d)
    n = len(it)
    bb = np.array([t[4] for t in it])
    zz = np.array([(t[2], t[3]) for t in it])
    m = ((bb[:, None, 0] < bb[None, :, 2]) & (bb[None, :, 0] < bb[:, None, 2]) & (bb[:, None, 1] < bb[None, :, 3]) & (bb[None, :, 1] < bb[:, None, 3])
         & (zz[:, None, 0] < zz[None, :, 1] - 0.02) & (zz[None, :, 0] < zz[:, None, 1] - 0.02))
    worst, who = 0.0, ""
    for i in range(n):
        for j in np.nonzero(m[i, i + 1:])[0] + i + 1:
            a, b = it[i], it[int(j)]
            if a[0] == b[0] or (a[0], b[0]) in skip or (b[0], a[0]) in skip:
                continue
            if not a[1].intersects(b[1]):                       # 빠른 걸러내기(닿기만 해도 참이라 넓이는 아래서 셈)
                continue
            ar = a[1].intersection(b[1]).area
            if ar > 0:
                v = ar * (min(a[3], b[3]) - max(a[2], b[2]))
                if v > worst:
                    worst, who = v, f"{a[0]}~{b[0]}"
    return worst, who


def _bb_hit(a, b):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[k] < q[k + 3] and q[k] < p[k + 3] for k in range(3))


def inter_vol(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _bbox(m):
    return m.bounding_box()


def _bb_overlap(p, q, pad=0.0):
    return all(p[k] < q[k + 3] + pad and q[k] < p[k + 3] + pad for k in range(3))


def overlap3d(sol, skip=(), crops=None):
    """입체끼리 겹친 부피. crops[(정지, 움직임)] 가 있으면 정지 부품 대신 움직이는 부품이 지나는 상자만큼 잘라 둔 것을 씀(같은 답, 빠름)"""
    ks = list(sol)
    bb = {k: _bbox(sol[k]) for k in ks}
    worst, who = 0.0, ""
    for i in range(len(ks)):
        for j in range(i + 1, len(ks)):
            a, b = ks[i], ks[j]
            if (a, b) in skip or (b, a) in skip:
                continue
            if not _bb_overlap(bb[a], bb[b]):
                continue
            ma, mb = sol[a], sol[b]
            if crops is not None:
                if (a, b) in crops:
                    ma = crops[(a, b)]
                elif (b, a) in crops:
                    mb = crops[(b, a)]
                if ma is None or mb is None:
                    continue
            v = float((ma ^ mb).volume())
            if v > worst:
                worst, who = v, f"{a}~{b}"
    return worst, who


def _slice(m, z):
    return K.D.man_slice(m, z)


def _modulus(g):
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        inertia = 0.0
        for p in getattr(r, "geoms", [r]):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    inertia += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, inertia / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def _part_at(m, z, x, y):
    s = _slice(m, z)
    comp = [p for p in getattr(s, "geoms", [s]) if Polygon(p.exterior).buffer(0.01).contains(Point(x, y))]
    return max(comp, key=lambda q: q.area) if comp else None


def overhang_worst(make):
    m = make()
    zt = m.bounding_box()[5]
    worst, at = 0.0, 0.0
    prev = None
    z = 0.2
    while z < zt - 0.05:
        s = _slice(m, z)
        if prev is not None:
            a = s.difference(prev.buffer(1.0)).area
            if a > worst:
                worst, at = a, z
        prev = s
        z += 0.4
    return worst, at


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def mass(m):
    return float(m.volume()) * RHO * FILL


# ═════════════════ 힘(잠김·응력) — 모든 접촉에 같은 마찰 ═════════════════
def _unit(a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    ln = math.hypot(dx, dy)
    return dx / ln, dy / ln


ALPHA = 20 * DEG
BODIES = ["손잡이", "첫째 기어", "둘째 기어", "셋째 기어", "첫째 연결봉", "둘째 연결봉", "셋째 연결봉", "링크", "아래 지레", "위 지레", "출력 막대"]


def _kin(k):
    """표의 k 번째 자세: 점 자리와 각 부품의 각속도·홈 속도(첫째 기어 1 라디안당)"""
    t = table()
    th, s0 = t[k, 0], tuple(t[k, 1:5])
    h = 1e-5
    sp, sm = solve(th + h, s0)[0], solve(th - h, s0)[0]
    p0, pp, pm = points(th, s0), points(th + h, sp), points(th - h, sm)

    def d(f):
        return (f(pp) - f(pm)) / (2 * h)

    def ang(a, b):
        return math.atan2(b[1] - a[1], b[0] - a[0])
    w = {"손잡이": -1.0, "첫째 기어": 1.0, "둘째 기어": -ZT[0] / ZT[1], "셋째 기어": ZT[0] / ZT[2],
         "첫째 연결봉": d(lambda q: ang(q["P"][0], q["A"])), "둘째 연결봉": d(lambda q: ang(q["P"][1], q["E2"])),
         "셋째 연결봉": d(lambda q: ang(q["P"][2], q["E3"])), "링크": d(lambda q: ang(q["C"], q["D"])),
         "아래 지레": d(lambda q: q["q"]), "위 지레": d(lambda q: q["p"]), "출력 막대": 0.0}
    return p0, w, {"C": d(lambda q: q["yc"]), "B": d(lambda q: q["yb"])}


def _path_e(z1, z2):
    """맞물림 길(작용선 위 접점이 피치점에서 가장 멀리 가는 거리)"""
    out = []
    for za, zb in ((z1, z2), (z2, z1)):
        ra = za * MOD / 2
        out.append(math.sqrt((ra + MOD) ** 2 - (ra * math.cos(ALPHA)) ** 2) - ra * math.sin(ALPHA))
    return max(out)


def _mesh(a, b, Ga, Gb, ra, wa, wb, fl, e):
    """이 맞물림 접촉: 힘 받는 옆면(fl)의 작용선, 접점은 피치점에서 e 만큼(늘 맞물림 길 끝 — 미끄럼이 가장 큼)"""
    ux, uy = _unit(Ga, Gb)
    tx, ty = -uy, ux
    nx, ny = fl * tx * math.cos(ALPHA) - ux * math.sin(ALPHA), fl * ty * math.cos(ALPHA) - uy * math.sin(ALPHA)
    cx, cy = Ga[0] + ra * ux + e * nx, Ga[1] + ra * uy + e * ny
    va = (-wa * (cy - Ga[1]), wa * (cx - Ga[0]))
    vb = (-wb * (cy - Gb[1]), wb * (cx - Gb[0]))
    return dict(a=a, b=b, x=cx, y=cy, nx=nx, ny=ny, v=(va[0] - vb[0]) * (-ny) + (va[1] - vb[1]) * nx)


def _model(p0, w, v, dirn, W=1.0, fl=(1, 1, 1)):
    """한 자세의 힘 모형. 이음 13(굴대 4 + 핀 9), 접촉 6(홈 셋 + 이 맞물림 셋), 미지수 손잡이 토크.
    막대에 W 가 움직임 반대쪽으로 걸림. dirn = +1 정방향(첫째 기어 반시계), −1 거꾸로"""
    Wv = {k: x * dirn for k, x in w.items()}
    V = {k: x * dirn for k, x in v.items()}
    P, A, E2, E3, C, D, B = p0["P"], p0["A"], p0["E2"], p0["E3"], p0["C"], p0["D"], p0["B"]
    rp, rc = K.SKEWER_D / 2, PIN_C / 2
    pins = [dict(a="손잡이", b="ground", x=H[0], y=H[1], r=AXD_H / 2, w=Wv["손잡이"])]
    pins += [dict(a=BODIES[1 + i], b="ground", x=G[i][0], y=G[i][1], r=AXD / 2, w=Wv[BODIES[1 + i]]) for i in range(3)]
    pins += [dict(a=BODIES[4 + i], b=BODIES[1 + i], x=P[i][0], y=P[i][1], r=rp, w=Wv[BODIES[4 + i]] - Wv[BODIES[1 + i]]) for i in range(3)]
    pins += [dict(a="위 지레", b="첫째 연결봉", x=A[0], y=A[1], r=rp, w=Wv["위 지레"] - Wv["첫째 연결봉"]),
             dict(a="아래 지레", b="둘째 연결봉", x=E2[0], y=E2[1], r=rp, w=Wv["아래 지레"] - Wv["둘째 연결봉"]),
             dict(a="아래 지레", b="셋째 연결봉", x=E3[0], y=E3[1], r=rp, w=Wv["아래 지레"] - Wv["셋째 연결봉"]),
             dict(a="위 지레", b="링크", x=D[0], y=D[1], r=rp, w=Wv["위 지레"] - Wv["링크"]),
             dict(a="링크", b="아래 지레", x=C[0], y=C[1], r=rc, w=Wv["링크"] - Wv["아래 지레"]),
             dict(a="출력 막대", b="위 지레", x=B[0], y=B[1], r=rc, w=-Wv["위 지레"])]
    cont = [dict(a="아래 지레", b="ground", x=C[0], y=C[1], nx=1.0, ny=0.0, v=V["C"]),
            dict(a="위 지레", b="ground", x=B[0], y=B[1], nx=1.0, ny=0.0, v=V["B"]),
            dict(a="출력 막대", b="ground", x=B[0], y=B[1] + BAR_PIN, nx=1.0, ny=0.0, v=V["B"]),
            _mesh("첫째 기어", "손잡이", G[0], H, RP[0], Wv["첫째 기어"], Wv["손잡이"], fl[0], _path_e(ZT[0], ZH)),
            _mesh("둘째 기어", "첫째 기어", G[1], G[0], RP[1], Wv["둘째 기어"], Wv["첫째 기어"], fl[1], _path_e(ZT[0], ZT[1])),
            _mesh("셋째 기어", "둘째 기어", G[2], G[1], RP[2], Wv["셋째 기어"], Wv["둘째 기어"], fl[2], _path_e(ZT[1], ZT[2]))]
    load = [("출력 막대", 0.0, -W if V["B"] >= 0 else W, B[0], B[1] + BAR_TOP / 2)]
    return pins, cont, ("손잡이", 1 if Wv["손잡이"] > 0 else -1), load


def _build(pins, cont, inp, load, nhat=None, sgn=None):
    """평형 행렬: (A0 + 마찰 계수 × A1) x = b. x = 이음 힘(x, y) 13쌍 + 접촉 수직힘 6 + 손잡이 토크.
    핀 마찰: 핀 반지름 × 계수 × 힘 크기의 마찰 토크(마찰 원), 접촉 마찰: 계수 × 수직힘, 미끄럼 반대쪽"""
    bi = {b: k for k, b in enumerate(BODIES)}
    n = 2 * len(pins) + len(cont) + 1
    A0, A1, b = np.zeros((n, n)), np.zeros((n, n)), np.zeros(n)
    nhat = np.tile([1.0, 0.0], (len(pins), 1)) if nhat is None else nhat
    sgn = np.ones(len(cont)) if sgn is None else sgn

    def add(M, body, col, fx, fy, x, y, m=0.0, s=1.0):
        if body != "ground":
            r = 3 * bi[body]
            M[r, col] += s * fx
            M[r + 1, col] += s * fy
            M[r + 2, col] += s * (x * fy - y * fx + m)
    for j, p in enumerate(pins):
        for col, (fx, fy) in ((2 * j, (1, 0)), (2 * j + 1, (0, 1))):
            add(A0, p["a"], col, fx, fy, p["x"], p["y"])
            add(A0, p["b"], col, fx, fy, p["x"], p["y"], s=-1)
            k = -p["r"] * (1.0 if p["w"] >= 0 else -1.0) * nhat[j][col - 2 * j]
            add(A1, p["a"], col, 0, 0, 0, 0, m=k)
            add(A1, p["b"], col, 0, 0, 0, 0, m=-k)
    for j, c in enumerate(cont):
        col = 2 * len(pins) + j
        add(A0, c["a"], col, c["nx"], c["ny"], c["x"], c["y"])
        add(A0, c["b"], col, c["nx"], c["ny"], c["x"], c["y"], s=-1)
        k = -(1.0 if c["v"] >= 0 else -1.0) * sgn[j]
        add(A1, c["a"], col, -k * c["ny"], k * c["nx"], c["x"], c["y"])
        add(A1, c["b"], col, -k * c["ny"], k * c["nx"], c["x"], c["y"], s=-1)
    add(A0, inp[0], n - 1, 0, 0, 0, 0, m=1.0)
    for body, fx, fy, x, y in load:
        r = 3 * bi[body]
        b[r] -= fx
        b[r + 1] -= fy
        b[r + 2] -= x * fy - y * fx
    return A0, A1, b


def _dirs(vec, nhat, sgn, npins, ncont):
    F = vec[:2 * npins].reshape(npins, 2)
    mag = np.linalg.norm(F, axis=1)
    for j in np.nonzero(mag >= 1e-12)[0]:
        nhat[j] = F[j] / mag[j]
    N_ = vec[2 * npins:2 * npins + ncont]
    sgn[:] = np.where(N_ != 0, np.sign(N_), 1.0)


def _lock_mu(build_fn, npins, ncont, tsign, mu_max=3.0, iters=30):
    """처음 잠기는 마찰 계수: 마찰 항을 선형으로 펴서 (A0 + mu A1) v = 0 의 가장 작은 양수 mu 를 고윳값으로 찾고,
    그 모드의 힘 방향으로 마찰 방향을 고쳐 되풀이(손잡이 토크가 미는 쪽인 모드만)"""
    nhat = np.tile([1.0, 0.0], (npins, 1))
    sgn = np.ones(ncont)
    A0, _, b = build_fn(nhat, sgn)
    _dirs(np.linalg.solve(A0, b), nhat, sgn, npins, ncont)
    mu, v, mu_prev = mu_max, None, np.inf
    for _ in range(iters):
        A0, A1, b = build_fn(nhat, sgn)
        lam, Wm = np.linalg.eig(-np.linalg.solve(A0, A1))
        ok = (lam.real > 1e-9) & (np.abs(lam.imag) <= 1e-6 * np.abs(lam))
        if not ok.any():
            return mu_max, None
        inv = np.full(lam.shape, np.inf)
        inv[ok] = 1.0 / lam.real[ok]
        i = int(np.argmin(inv))
        mu, v = float(inv[i]), Wm[:, i].real
        v = v / np.max(np.abs(v))
        if v[-1] * tsign < 0:
            v = -v
        nh0, sg0 = nhat.copy(), sgn.copy()
        _dirs(v, nhat, sgn, npins, ncont)
        if abs(mu - mu_prev) < 1e-7 and np.allclose(nhat, nh0) and np.array_equal(sgn, sg0):
            break
        mu_prev = mu
    return min(mu, mu_max), v


def _solve_mu(build_fn, npins, ncont, mu, iters=60):
    """주어진 마찰 계수에서 힘 평형(마찰 방향을 고쳐 가며 되풀이)"""
    nhat = np.tile([1.0, 0.0], (npins, 1))
    sgn = np.ones(ncont)
    x = None
    for _ in range(iters):
        A0, A1, b = build_fn(nhat, sgn)
        try:
            xn = np.linalg.solve(A0 + mu * A1, b)
        except np.linalg.LinAlgError:
            return None, False
        if x is not None and np.linalg.norm(xn - x) / max(np.linalg.norm(xn), 1e-300) < 1e-10:
            return xn, True
        x = xn
        _dirs(x, nhat, sgn, npins, ncont)
    return x, False


def _fast(pins, cont, inp, load):
    """_build 와 같은 행렬을 빠르게: A0·b 는 한 번, A1 은 힘 방향(nhat)·마찰 부호(sgn)에 따라 numpy 로"""
    A0, _, b = _build(pins, cont, inp, load)
    n = A0.shape[0]
    bi = {bb: k for k, bb in enumerate(BODIES)}
    P, C = len(pins), len(cont)
    ra = np.array([3 * bi[q["a"]] + 2 if q["a"] != "ground" else -1 for q in pins])
    rb = np.array([3 * bi[q["b"]] + 2 if q["b"] != "ground" else -1 for q in pins])
    kr = np.array([-q["r"] * (1.0 if q["w"] >= 0 else -1.0) for q in pins])
    ca = np.array([3 * bi[q["a"]] if q["a"] != "ground" else -1 for q in cont])
    cb = np.array([3 * bi[q["b"]] if q["b"] != "ground" else -1 for q in cont])
    cx, cy = np.array([q["x"] for q in cont]), np.array([q["y"] for q in cont])
    cnx, cny = np.array([q["nx"] for q in cont]), np.array([q["ny"] for q in cont])
    cv = np.array([-(1.0 if q["v"] >= 0 else -1.0) for q in cont])
    pc = np.arange(2 * P)
    ccol = 2 * P + np.arange(C)

    def fn(nhat, sgn):
        A1 = np.zeros((n, n))
        kv = (kr[:, None] * nhat).ravel()                   # 핀 j, 성분 c → 열 2j + c
        rra, rrb = np.repeat(ra, 2), np.repeat(rb, 2)
        m = rra >= 0
        np.add.at(A1, (rra[m], pc[m]), kv[m])
        m = rrb >= 0
        np.add.at(A1, (rrb[m], pc[m]), -kv[m])
        k = cv * sgn
        fx, fy = -k * cny, k * cnx
        mm = cx * fy - cy * fx
        for rows, sg_ in ((ca, 1.0), (cb, -1.0)):
            m = rows >= 0
            for off, val in ((0, fx), (1, fy), (2, mm)):
                np.add.at(A1, (rows[m] + off, ccol[m]), sg_ * val[m])
        return A0, A1, b
    return fn


@lru_cache(None)
def _setup(k, dirn, W=1.0):
    p0, w, v = _kin(k)
    pins, cont, inp, load = _model(p0, w, v, dirn, W)
    A0, _, b = _build(pins, cont, inp, load)
    x = np.linalg.solve(A0, b)
    nm = 2 * len(pins)
    fl = tuple(1 if x[nm + 3 + j] >= 0 else -1 for j in range(3))     # 힘 받는 이 옆면
    pins, cont, inp, load = _model(p0, w, v, dirn, W, fl)
    return p0, pins, cont, inp, load, _fast(pins, cont, inp, load)


@lru_cache(None)
def lock_scan():
    """20 바퀴를 손잡이 6도마다 두 방향으로, 가장 나쁜 다섯 곳 둘레는 1도마다"""
    res = {}

    def one(k, dirn):
        if (k, dirn) not in res:
            _, pins, cont, inp, load, fn = _setup(k, dirn)
            res[(k, dirn)] = _lock_mu(fn, len(pins), len(cont), inp[1])[0]
        return res[(k, dirn)]
    for k in range(1, N_TAB, 6):
        for dirn in (1, -1):
            one(k, dirn)
    for (k, dirn), _ in sorted(res.items(), key=lambda kv: kv[1])[:5]:
        for kk in range(max(1, k - 5), min(N_TAB - 1, k + 6)):
            one(kk, dirn)
    (k, dirn), mu = min(res.items(), key=lambda kv: kv[1])
    return mu, k, dirn, len(res)


@lru_cache(None)
def force_scan():
    """힘이 가장 큰 두 경우, 20 바퀴 손잡이 3도마다 두 방향:
    가) 손잡이를 붙잡고 막대를 HOLD_N 으로 밀 때(마찰 0, 손잡이가 버티는 토크는 손이 냄)
    나) 막대를 손으로 붙잡은 채 손잡이를 HAND_N 으로 억지로 돌릴 때(마찰 0.5): 막대 힘 = min(HOLD_N, 손잡이 토크 / 막대 1 뉴턴당 토크).
        마찰 0 의 나) 는 가) 보다 작거나 같아요(막대 힘이 HOLD_N 이하).
    돌려줌: (k, dirn, mu, W, x) — x 는 그 막대 힘으로 늘린 이음 힘(x, y)·접촉 힘·손잡이 토크"""
    rows = []
    T0 = HAND_N * R_H
    for k in range(1, N_TAB, 3):
        for dirn in (1, -1):
            _, pins, cont, inp, load, fn = _setup(k, dirn)
            for mu in (0.0, MU_LOW, 0.5):
                x, ok = _solve_mu(fn, len(pins), len(cont), mu)
                if x is None:
                    continue
                Wf = T0 / max(abs(x[-1]), 1e-9)              # 마찰만으로 막힐 때까지 손 10 뉴턴이 낼 수 있는 막대 힘
                W = HOLD_N if mu == 0.0 else min(HOLD_N, Wf)
                rows.append((k, dirn, mu, W, x * W, Wf))
    return rows


def pullout(mounts, forces):
    """받침판을 거는 꼬치 넷이 뽑히는 힘(볼트 무리 셈): forces = [(x, y, z, Fx, Fy, Fz)] 받침판에 걸리는 힘(z = 뒤판 앞에서 높이)"""
    m = np.asarray(mounts, float)
    xc, yc = m.mean(axis=0)
    xi, yi = m[:, 0] - xc, m[:, 1] - yc
    sxx, syy = float((yi * yi).sum()), float((xi * xi).sum())
    f = np.asarray(forces, float).reshape(-1, 6)
    x, y, z, fx, fy, fz = f.T
    mx = float((-z * fy + y * fz).sum())
    my = float((z * fx - x * fz).sum())
    t = float(fz.sum()) / len(m) + mx * yi / sxx - my * xi / syy
    return float(np.clip(t, 0.0, None).max())


# ═════════════════ 조립 자세 · 순서 ═════════════════
THETA_A = TH0                              # 모델 처음 자세(핀 방향 161도·180도·180도)


def solids_at(th):
    return {k: to_solid(v) for k, v in scene(th).items()}


ORDER = [
    ("걸이 꼬치 넷", [f"걸이 꼬치 {n}" for n in MOUNTS]),
    ("받침판", ["받침판"]),
    ("첫째·셋째 기어와 굴대 고리", ["첫째 기어", "셋째 기어", "굴대 고리 1", "굴대 고리 3"]),
    ("둘째 기어와 굴대 고리(열쇠 맞추기)", ["둘째 기어", "굴대 고리 2"]),
    ("손잡이와 고리", ["손잡이 기어", "손잡이 굴대 고리"]),
    ("연결봉 셋과 핀 고리 셋", ["첫째 연결봉", "둘째 연결봉", "셋째 연결봉", "핀 고리 1", "핀 고리 2", "핀 고리 3"]),
    ("링크와 출력 막대", ["링크", "출력 막대"]),
    ("아래·위 지레와 지레 고리 넷", ["아래 지레", "위 지레", "지레 고리 A", "지레 고리 E2", "지레 고리 E3", "지레 고리 D"]),
    ("손잡이 꼬치", ["손잡이 꼬치"]),
]


def assembly_paths(sol):
    """순서대로 앞(60 mm)에서 2 mm 씩 밀어 넣으며 앞서 끼운 부품 하나하나와의 겹침(상자가 겹치는 것만 셈)"""
    placed = []
    worst, who = 0.0, ""
    for _, keys in ORDER:
        for k in keys:
            if placed and not k.startswith("걸이 꼬치"):
                m = sol[k]
                b0 = _bbox(m)
                for dz in range(0, 61, 2):
                    bm = (b0[0], b0[1], b0[2] + dz, b0[3], b0[4], b0[5] + dz)
                    hits = [pm for pm, pb in placed if _bb_overlap(bm, pb)]
                    if not hits:
                        continue
                    mm = m.translate((0, 0, float(dz)))
                    v = sum(float((mm ^ pm).volume()) for pm in hits)
                    if v > worst:
                        worst, who = v, f"{k}(앞 {dz} mm)"
        for k in keys:
            placed.append((sol[k], _bbox(sol[k])))
    return worst, who


# ═════════════════ 출력 운동의 모양 ═════════════════
@lru_cache(None)
def motion_stats():
    t = table()
    yb = t[:, 4]
    top = yb + BAR_TOP + BODY_W / 2
    v = np.gradient(yb, 1.0)                     # mm / 도
    turns = []
    for k in range(PERIOD):
        seg = yb[k * 360:(k + 1) * 360 + 1]
        turns.append((float(seg.min()), float(seg.max())))
    strokes = [b - a for a, b in turns]
    # 쉬는 곳: 1도에 0.03 mm 보다 덜 움직이는 구간이 이어진 길이(도)
    slow = np.abs(v) < 0.03
    runs, run = [], 0
    for s in slow:
        if s:
            run += 1
        else:
            if run:
                runs.append(run)
            run = 0
    if run:
        runs.append(run)
    peaks = int(np.sum((yb[1:-1] > yb[:-2]) & (yb[1:-1] >= yb[2:])))
    kmax = int(np.argmax(np.abs(v)))
    return dict(lo=float(yb.min()), hi=float(yb.max()), top_lo=float(top.min()), top_hi=float(top.max()),
                vmax=float(np.abs(v).max()), vmax_turn=kmax // 360 + 1, stroke_min=min(strokes), stroke_max=max(strokes),
                turn_small=int(np.argmin(strokes)) + 1, turn_big=int(np.argmax(strokes)) + 1,
                rest_max=max(runs) if runs else 0, rests=len([r for r in runs if r >= 10]), peaks=peaks, turns=turns)


# ═════════════════ 헛도는 양(이음 놀음이 쌓인 것) ═════════════════
JOINTS = ["P1", "P2", "P3", "A", "E2", "E3", "D", "C", "B", "G1", "G2", "G3"]
PIN_PLAY = (K.TURN_D - K.SKEWER_D) / 2                    # 꼬치 굵기 핀 · 도는 구멍 한쪽 틈
C_PLAY = (C_HOLE - PIN_C) / 2                             # 지레 가운데 핀 · 링크·막대 눈 한쪽 틈
S_PLAY = SLOT_HW - PIN_C / 2                              # 홈 · 핀 한쪽 틈
CLEAR = {"P1": PIN_PLAY, "P2": PIN_PLAY, "P3": PIN_PLAY, "A": PIN_PLAY, "E2": PIN_PLAY, "E3": PIN_PLAY, "D": PIN_PLAY,
         "C": C_PLAY, "B": C_PLAY, "G1": PLAY, "G2": PLAY, "G3": PLAY, "sC": S_PLAY, "sB": S_PLAY}
PLAY_GROUP = {"핀 이음 아홉": ("P1", "P2", "P3", "A", "E2", "E3", "D", "C", "B"), "기어 굴대 셋": ("G1", "G2", "G3"), "홈 둘": ("sC", "sB")}


def play_at(th):
    """손잡이를 붙잡았을 때 막대가 위아래로 놀 수 있는 모두의 양(mm, 모든 틈이 한쪽으로 몰린 가장 나쁜 경우)과 까닭별 몫"""
    s0 = state(th)
    base = s0[3]
    h = 0.01
    parts = {}
    for j in JOINTS:
        gx = (solve(th, s0, {j: (h, 0.0)})[0][3] - base) / h
        gy = (solve(th, s0, {j: (0.0, h)})[0][3] - base) / h
        parts[j] = 2 * CLEAR[j] * math.hypot(gx, gy)
    for j in ("sC", "sB"):
        parts[j] = 2 * CLEAR[j] * abs((solve(th, s0, {j: h})[0][3] - base) / h)
    bl = 2 * GEAR_BL                                          # 맞물림 하나의 이 사이 틈(피치원 위, 두 기어 몫)
    g2 = (solve(th, s0, {"a": (0.0, h, 0.0)})[0][3] - base) / h
    g3 = (solve(th, s0, {"a": (0.0, 0.0, h)})[0][3] - base) / h
    parts["기어 이 틈"] = abs(g2) * bl / RP[1] + abs(g3) * 2 * bl / RP[2]
    return sum(parts.values()), parts


@lru_cache(None)
def play_stats():
    t = table()
    rows = []
    for k in range(0, N_TAB, 10):
        tot, parts = play_at(t[k, 0])
        v = abs(t[min(k + 1, N_TAB), 4] - t[max(k - 1, 0), 4]) / 2          # 손잡이 1도에 막대 mm
        rows.append((tot, v, parts, k))
    vtop = max(r[1] for r in rows)
    fast = [r for r in rows if r[1] > 0.5 * vtop]
    hb = math.degrees((2 * GEAR_BL + 2 * PLAY) / RPH)                       # 손잡이~첫째 기어 이 틈 + 손잡이 굴대 틈(손잡이 각)
    idle = [r[0] / r[1] + hb for r in fast]
    groups = {}
    for g, js in PLAY_GROUP.items():
        groups[g] = max(sum(r[2][j] for j in js) for r in rows)
    groups["기어 이 틈"] = max(r[2]["기어 이 틈"] for r in rows)
    worst = max(rows, key=lambda r: r[0])
    return dict(max=worst[0], k=worst[3], mean=sum(r[0] for r in rows) / len(rows), groups=groups,
                idle=(min(idle), max(idle)), hb=hb, vtop=vtop, top3=sorted(worst[2].items(), key=lambda kv: -kv[1])[:3])


# ═════════════════ 맞물림 열쇠 ═════════════════
def _mesh_box(i, j):
    a, b = (G[i], G[j]) if i < 3 else (H, G[j])
    ux, uy = _unit(a, b)
    ra = RP[i] if i < 3 else RPH
    px, py = a[0] + ra * ux, a[1] + ra * uy
    return box(px - 9, py - 9, px + 9, py + 9)


def _put(g, ang, c):
    return affinity.translate(affinity.rotate(g, ang, origin=(0, 0), use_radians=True), *c)


@lru_cache(None)
def key_events():
    """20 바퀴 동안 둘째 기어의 막힌 이 사이가 맞물림 줄에 올 때마다, 마주 보는 첫째·셋째 기어의 이 번호가 이 빠진 곳인지"""
    st2 = TAU / ZT[1]
    ev, bad = 0, []
    n = 10 * N_TAB
    for s in range(n):
        th = TH0 + TAU * PERIOD * s / n
        a = gang(th)
        for j in KEY_GAPS2:
            ang = a[1] + st2 * (j + 0.5)
            for side, gi, face in ((math.pi, 0, 0.0), (0.0, 2, math.pi)):
                d = (ang - side + math.pi) % TAU - math.pi
                if abs(d) < TAU * PERIOD / n * 0.51 * abs(a[1] - gang(th + 1e-6)[1]) / 1e-6 / 1.0 + 1e-12:
                    k = round(((face - a[gi]) / (TAU / ZT[gi]))) % ZT[gi]
                    ev += 1
                    if k not in KEY_MISS[gi]:
                        bad.append((s, gi, k))
    return ev, bad


def _slab_overlap(th, o2=0.0, o3=0.0, z_grow=50.0):
    a = gang(th)
    g1 = _put(key_outline(0, 0), a[0], G[0])
    g2 = _put(key_outline(1, z_grow), a[1] + o2, G[1])
    g3 = _put(key_outline(2, 0), a[2] + o3, G[2])
    b12, b23 = _mesh_box(0, 1), _mesh_box(1, 2)
    return (g1.intersection(b12).intersection(g2.intersection(b12)).area, g2.intersection(b23).intersection(g3.intersection(b23)).area)


@lru_cache(None)
def key_geometry():
    """맞게 끼웠을 때: 막힌 이 사이가 첫째·셋째 기어와 만나는 동안(한 번, 모두 같은 모양) 열쇠 층 두 높이에서 겹침 0.
    틀리게 끼웠을 때(둘째 기어를 첫째 기어에 대해 s 칸, 셋째 기어를 둘째에 대해 t 칸 어긋나게, 35 가지): 조립 자세에서 막혀 안 들어가거나,
    들어가도 손잡이를 어느 쪽으로든 몇 도 돌리면 막혀 걸리는지"""
    st1 = TAU / ZT[0]
    # 맞게: TH0 둘레 한 이 반 간격을 촘촘히(둘째 기어 막힘 넷 중 둘이 두 맞물림 줄을 지남)
    ok_worst = 0.0
    for gz in (1.0, 50.0):
        for k in range(-36, 37):
            th = TH0 + st1 * 1.5 * k / 36
            ok_worst = max(ok_worst, *_slab_overlap(th, 0.0, 0.0, gz))
    st2, st3 = TAU / ZT[1], TAU / ZT[2]
    seat_block, jam = 0, []
    for s in range(6):
        for t_ in range(6):
            if s == 0 and t_ == 0:
                continue
            o2, o3 = s * st2, (t_ - s) * st3
            a0 = max(_slab_overlap(TH0, o2, o3))
            if a0 > 0.5:
                seat_block += 1
                continue
            hits = []
            for sg in (1, -1):                                  # 어느 쪽으로 돌려도
                hit = 999
                for d in range(1, 121):
                    if max(_slab_overlap(TH0 + sg * d * DEG, o2, o3)) > 0.5:
                        hit = d
                        break
                hits.append(hit)
            jam.append(max(hits))
    return ok_worst, seat_block, jam


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    rg = ranges()
    t = table()
    # 1 자리
    ok_h = all(K.name_of(*K.hole(n)) == n for n in MOUNTS)
    fr = frame_make()
    meas = []
    for (x, y) in (G[0], G[1], G[2], H):
        g = _part_at(fr, 10.0, x, y)
        meas.append((g.centroid.x, g.centroid.y, 2 * math.sqrt(g.area / math.pi)))
    md = [math.dist(meas[0][:2], meas[1][:2]), math.dist(meas[1][:2], meas[2][:2]), math.dist(meas[0][:2], meas[3][:2])]
    ok_cd = all(abs(a - b) < 0.02 for a, b in zip(md, (RP[0] + RP[1], RP[1] + RP[2], RP[0] + RPH)))
    rows.append(K.row("굴대 자리: 받침판과 한 몸 굴대 넷 사이 거리가 맞물리는 두 기어의 피치 반지름 합, 받침판 걸이 꼬치는 뒤판 구멍 위",
                      ok_h and ok_cd,
                      f"받침판 입체를 잘라 잰 굴대 사이: 첫째~둘째 {md[0]:.2f}(설계 {RP[0] + RP[1]:.1f}), 둘째~셋째 {md[1]:.2f}({RP[1] + RP[2]:.1f}), 첫째~손잡이 기어 {md[2]:.2f}({RP[0] + RPH:.1f}). "
                      f"굴대 지름 {meas[0][2]:.2f}·{meas[3][2]:.2f}. 걸이 꼬치 {', '.join(MOUNTS)}. 기어 줄 높이 {G[0][1]:g}(모델 42.5 + 6)"))
    # 2 잇수·길이(입체를 재서)
    teeth = []
    for i, mk in enumerate((gear_make(0), gear_make(1), gear_make(2))):
        s = _slice(mk(), 4.0)
        ring = s.intersection(_ann(0, 0, RTIP[i] + 1, RTIP[i] - 0.6))
        teeth.append(len(getattr(ring, "geoms", [ring])))
    hz = Z_ARM[1] - 9.5                                          # 손잡이는 뒤집어 뽑음
    sh = _slice(hgear_make(), hz).intersection(_ann(0, 0, RPH + MOD + 1, RPH + MOD - 0.6))
    teeth.append(len(getattr(sh, "geoms", [sh])))
    lens = {}
    for nm, mk, L in (("첫째 연결봉", rod_make(L1), L1), ("둘째 연결봉", rod_make(L2), L2), ("셋째 연결봉", rod_make(L3), L3), ("링크", link_make, LS)):
        m = mk()
        hole = [Polygon(r) for p in getattr(_slice(m, 2.0), "geoms", [_slice(m, 2.0)]) for r in p.interiors][0].centroid
        pin = _slice(m, 6.0).centroid
        lens[nm] = (math.dist((hole.x, hole.y), (pin.x, pin.y)), L)
    crank = []
    for i, mk in enumerate((gear_make(0), gear_make(1), gear_make(2))):
        c = _slice(mk(), Z_PINT - Z_G[0] - 1).centroid
        crank.append(math.hypot(c.x, c.y))
    beams = {}
    for kind in ("lower", "upper"):
        m = beam_make(kind)()
        pts = [(-x, y) for x, y in _beam_pts(kind)]                # 뒤집어 뽑아 좌우가 바뀜
        s = _slice(m, 2.0)
        hs = sorted([Polygon(r).centroid for p in getattr(s, "geoms", [s]) for r in p.interiors], key=lambda c: c.x)
        pc = _slice(m, Z_BM[1] - (Z_CP0 + Z_BM[0]) / 2).centroid
        got = [(hs[0].x, hs[0].y), (pc.x, pc.y), (hs[-1].x, hs[-1].y)] if len(hs) == 2 else []
        beams[kind] = max(math.dist(a, b) for a, b in zip(got, sorted(pts))) if got else 9.0
    ok_len = (teeth == [18, 24, 30, 18] and all(abs(a - b) < 0.02 for a, b in lens.values()) and all(abs(c - r) < 0.02 for c, r in zip(crank, CR))
              and max(beams.values()) < 0.02)
    rows.append(K.row("잇수·크랭크 반지름·연결봉·링크·지레 길이가 모델과 같음(뽑을 입체를 잘라 잼)", ok_len,
                      f"잇수 {teeth[0]}·{teeth[1]}·{teeth[2]}(손잡이 기어 {teeth[3]}), 크랭크 {crank[0]:.2f}·{crank[1]:.2f}·{crank[2]:.2f}, "
                      + ", ".join(f"{k} {a:.2f}(모델 {b:.2f})" for k, (a, b) in lens.items())
                      + f". 지레 눈·가운데 핀 자리 차이 가장 큰 것 {max(beams.values()):.3f} mm(아래 지레 반 길이 {LH:g}·끝 {LE:g} 아래, 위 지레 {UL:g}/{UR:g}·끝 {UE:g} 아래)"))
    # 3 맞물림(보통 이: 한 이 간격을 촘촘히, 입체 윤곽끼리)
    gaps, bls = [], []
    pairs = [(0, 1, G[0], G[1], ZT[0], ZT[1]), (1, 2, G[1], G[2], ZT[1], ZT[2]), (0, 3, G[0], H, ZT[0], ZH)]
    for a_, b_, ca, cb, za, zb in pairs:
        inter, worst_bl, best_bl = 0.0, 0.0, 9.0
        for k in range(24):
            th = TH0 + (TAU / ZT[0]) * k / 24
            ag = gang(th)
            ga = _put(_outline(za), ag[a_], ca)
            gb0 = _outline(zb)

            def put(dd):
                return _put(gb0, ag[b_] + dd, cb)
            inter = max(inter, ga.intersection(put(0.0)).area)
            if k % 6 == 0:
                side = []
                for sgn in (1, -1):
                    lo, hi = 0.0, 0.2
                    for _ in range(30):
                        mid = (lo + hi) / 2
                        if ga.intersects(put(sgn * mid)):
                            hi = mid
                        else:
                            lo = mid
                    side.append(lo)
                arc = (side[0] + side[1]) * (zb * MOD / 2)
                worst_bl, best_bl = max(worst_bl, arc), min(best_bl, arc)
        gaps.append(inter)
        bls.append((best_bl, worst_bl))
    rows.append(K.row("기어 맞물림: 한 이 간격 동안 24 자세에서 이끼리 안 겹치고, 이 사이 틈(피치원 위)이 0.1~0.6 mm", max(gaps) < 1e-6 and all(0.1 <= a and b <= 0.6 for a, b in bls),
                      f"겹친 넓이 가장 큰 것 {max(gaps):.6f} 제곱 mm. 이 사이 틈(가장 작은~큰): 첫째~둘째 {bls[0][0]:.2f}~{bls[0][1]:.2f}, 둘째~셋째 {bls[1][0]:.2f}~{bls[1][1]:.2f}, 첫째~손잡이 {bls[2][0]:.2f}~{bls[2][1]:.2f} mm. "
                      f"속도 비 1 : 0.75 : 0.6(18·24·30), 손잡이 기어 18 이라 손잡이 한 바퀴 = 첫째 기어 한 바퀴. 기어 줄 사이 거리 37.8·48.6 = 모델과 같음"))
    # 3-2 열쇠
    ev, bad = key_events()
    ok_w, seat_block, jam = key_geometry()
    rows.append(K.row("크랭크 핀 방향을 틀리게 끼울 수 없음(모양으로): 둘째 기어 앞쪽의 막힌 이 사이 넷이 첫째·셋째 기어의 이 빠진 곳에만 들어감",
                      not bad and ev > 0 and ok_w < 1e-6 and all(j <= 90 for j in jam),
                      f"20 바퀴 동안 막힌 이 사이가 맞물림 줄을 지나는 {ev // 2}번(첫째·셋째 쪽 합) 모두 마주 보는 이가 빠진 곳(첫째 {', '.join(str(k + 1) for k in KEY_MISS[0])}번째 이, "
                      f"셋째 {', '.join(str(k + 1) for k in KEY_MISS[2])}번째 이 — 6칸마다라 어느 것에 들어가도 20 바퀴 안의 맞는 자세예요), 그때 열쇠 층 겹침 {ok_w:.4f} 제곱 mm. "
                      f"틀리게 끼우는 35 가지(둘째를 첫째에 대해, 셋째를 둘째에 대해 1~5칸 어긋남) 가운데 {seat_block} 가지는 조립 자세에서 막혀 둘째 기어가 끝까지 안 들어가고, "
                      f"나머지 {len(jam)} 가지는 들어가도 손잡이를 어느 쪽으로든 {max(jam) if jam else 0}도 안에 돌리면 막혀 걸려요(4 단계에서 기어만 끼운 채 손으로 한 바퀴 돌려 보면 알아요 — 손잡이 4분의 1 바퀴 안)"))
    # 4 죽은 점(지레가 어느 쪽으로 갈지 모르는 자세)
    dl, du = t[:, 5], t[:, 6]
    trans = []
    for k in range(0, N_TAB, 4):
        pt = points(t[k, 0], tuple(t[k, 1:5]))
        for a_, b_, c_ in ((pt["P"][0], pt["A"], pt["B"]), (pt["P"][1], pt["E2"], pt["C"]), (pt["P"][2], pt["E3"], pt["C"]), (pt["C"], pt["D"], pt["B"])):
            u, w = _unit(b_, a_), _unit(b_, c_)
            ang = math.degrees(math.acos(max(-1, min(1, abs(u[0] * (-w[1]) + u[1] * w[0])))))
            trans.append(90 - ang)
    close = float(abs(t[-1, 4] - t[0, 4]))
    rows.append(K.row("죽은 점 없음: 20 바퀴 내내 두 지레 풀이의 행렬식이 0 에서 멀고, 연결봉이 지레 팔과 일직선이 되지 않음(가장 나쁜 꺾임 20도 이상)",
                      dl.min() > 5 and du.min() > 5 and min(trans) >= 20 and close < 1e-6,
                      f"행렬식 가장 작은 값 아래 지레 {dl.min():.1f}, 위 지레 {du.min():.1f}(0 이면 죽은 점). 연결봉·링크가 지레 팔에 수직에서 벗어난 각 가장 큰 것 {90 - min(trans):.1f}도(전달각 가장 작은 것 {min(trans):.1f}도). "
                      f"20 바퀴 뒤 막대 자리 차이 {close:.1e} mm(같은 모양 되풀이)"))
    # 5 출력 운동의 모양(입체로 잼)
    ms = motion_stats()
    meas_top = []
    for k in range(0, N_TAB, 300):
        th = t[k, 0]
        m = to_solid(moving(th, tuple(t[k, 1:5]))["출력 막대"])
        meas_top.append(abs(m.bounding_box()[4] - (t[k, 4] + BAR_TOP + EYE_RC * 0 + BODY_W / 2)))
    rows.append(K.row("출력 막대 움직임을 입체로 잼: 가장 높은·낮은 자리, 빠른 곳, 쉬는 곳(학생 글에 씀)", max(meas_top) < 0.01 and abs((ms["hi"] - ms["lo"]) - (rg["yb"][1] - rg["yb"][0])) < 1e-9,
                      f"막대 위 끝 높이 {ms['top_lo']:.1f}~{ms['top_hi']:.1f}(오르내림 {ms['hi'] - ms['lo']:.1f} mm; 모델 113.8~131.5 + 6), 한 바퀴 오르내림 {ms['stroke_min']:.1f}({ms['turn_small']}번째 바퀴)~{ms['stroke_max']:.1f} mm({ms['turn_big']}번째), "
                      f"가장 빠를 때 손잡이 1도에 {ms['vmax']:.2f} mm({ms['vmax_turn']}번째 바퀴), 거의 멈춘(1도에 0.03 mm 아래) 구간 가장 긴 것 {ms['rest_max']}도, 10도 넘게 쉬는 곳 {ms['rests']}번, 꼭대기 {ms['peaks']}번(20 바퀴). "
                      f"입체 막대 위 끝과 계산 차이 {max(meas_top):.4f} mm(24 자세)"))
    # 6 겹침: 20 바퀴를 손잡이 3도마다(층 모양) + 입체로 24 자세
    w2, who2 = 0.0, ""
    xs = [9e9, -9e9]
    ys = [9e9, -9e9]
    st_names = list(statics())
    st_pairs = {(a, b) for a in st_names for b in st_names}               # 서로 안 움직이는 것끼리는 처음 한 번만
    st_d = statics()
    v, w = overlap2d(st_d)                                                 # 서로 안 움직이는 것끼리는 한 번만
    if v > w2:
        w2, who2 = v, w
    st_pl = {nm: (unary_union([g for g, _, _ in L]), min(q[1] for q in L), max(q[2] for q in L)) for nm, L in st_d.items()}
    for nm, (g, _, _) in st_pl.items():
        if not nm.startswith("걸이 꼬치"):
            b = g.bounds
            xs = [min(xs[0], b[0]), max(xs[1], b[2])]
            ys = [min(ys[0], b[1]), max(ys[1], b[3])]
    pair_cache = {}
    for k in range(0, N_TAB, 3):
        # 부품마다 모든 층을 합친 평면 모양으로 먼저 거르고(앞뒤 범위가 겹치고 평면이 닿는 짝만), 그 짝만 층끼리 셈
        pl = placements(t[k, 0], tuple(t[k, 1:5]))
        mv = {}
        for nm, (key, deg, x, y) in pl.items():
            g, z0, z1 = _plan(key)
            g = affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), x, y)
            mv[nm] = (g, z0, z1)
            b = g.bounds
            xs = [min(xs[0], b[0]), max(xs[1], b[2])]
            ys = [min(ys[0], b[1]), max(ys[1], b[3])]
        names = list(mv)
        cand = set()
        for i, na in enumerate(names):
            ga, a0, a1 = mv[na]
            for nb, (gb, b0, b1) in list(mv.items())[i + 1:] + list(st_pl.items()):
                if a0 < b1 - 0.02 and b0 < a1 - 0.02 and ga.intersects(gb):
                    cand.add((na, nb))
        lay_k = {}

        def lay_of(nm):
            if nm not in lay_k:
                lay_k[nm] = _tr(_lay(pl[nm][0]), *pl[nm][1:]) if nm in pl else st_d[nm]
            return lay_k[nm]

        def pose_key(nm):
            # 제자리에서 도는 것(기어·손잡이)과 서 있는 것은 각만으로 자리가 정해져 같은 짝·같은 각이면 답이 같음
            if nm not in pl:
                return 0.0
            if nm in ROTATE_IN_PLACE:
                return round(pl[nm][1] % 360.0, 6)
            return None
        for na, nb in cand:
            ka, kb = pose_key(na), pose_key(nb)
            ck = (na, nb, ka, kb) if ka is not None and kb is not None else None
            if ck is not None and ck in pair_cache:
                v = pair_cache[ck]
            else:
                v, _ = overlap2d({na: lay_of(na), nb: lay_of(nb)})
                if ck is not None:
                    pair_cache[ck] = v
            if v > w2:
                w2, who2 = v, f"{na}~{nb}(손잡이 {k}도)"
    w3, who3 = 0.0, ""
    st_sol = {nm: to_solid(L) for nm, L in statics().items()}
    mv_sols = {k: moving_solids(t[k, 0], tuple(t[k, 1:5])) for k in range(0, N_TAB, N_TAB // 24)}
    box_mv = {}
    for ms_ in mv_sols.values():
        for nm, m in ms_.items():
            b_ = _bbox(m)
            o = box_mv.get(nm, b_)
            box_mv[nm] = tuple(min(o[q], b_[q]) for q in range(3)) + tuple(max(o[q], b_[q]) for q in range(3, 6))
    crops = {}
    for sn, sm in st_sol.items():                      # 받침판(큰 것)을 움직이는 부품이 24 자세 동안 지나는 상자(+1 mm)로 한 번만 자름
        if sn != "받침판":
            continue
        sb = _bbox(sm)
        for mn, mb_ in box_mv.items():
            if not _bb_overlap(sb, mb_, 1.0):
                crops[(sn, mn)] = None
                continue
            lo = [mb_[q] - 1.0 for q in range(3)]
            hi = [mb_[q + 3] + 1.0 for q in range(3)]
            cube = mf.Manifold.cube([hi[q] - lo[q] for q in range(3)]).translate(lo)
            crops[(sn, mn)] = sm ^ cube
    for k, ms_ in mv_sols.items():
        sol = dict(st_sol)
        sol.update(ms_)
        v, w = overlap3d(sol, skip=st_pairs if k else (), crops=crops)
        if v > w3:
            w3, who3 = v, w + f"(손잡이 {k}도)"
    rows.append(K.row("부품끼리 겹침 0: 20 바퀴(한 주기)를 손잡이 3도마다 층 모양으로, 24 자세는 입체끼리 직접(0.01 세제곱 mm 이하)", w2 <= TOL_V and w3 <= TOL_V,
                      f"층 모양 {N_TAB // 3} 자세 가장 큰 겹침 {w2:.4f} 세제곱 mm {who2}; 입체 24 자세 {w3:.4f} 세제곱 mm {who3}. "
                      f"층: 받침판 0~4·홈 기둥 ~{Z_RAIL:g}, 기어 {Z_G[0]:g}~{Z_G[1]:g}, 연결봉·링크·막대 {Z_ROD[0]:g}~{Z_ROD[1]:g}, 두 지레 {Z_BM[0]:g}~{Z_BM[1]:g}, 손잡이 팔 {Z_ARM[0]:g}~{Z_ARM[1]:g}"))
    rows.append(K.row("뒤판·바닥판 안에 들어감(20 바퀴 내내 가장자리에서 2 mm 이상, 바닥판 위 4 mm 이상)",
                      xs[0] >= K.BOARD_X[0] + 2 and xs[1] <= K.BOARD_X[1] - 2 and ys[0] >= K.BASE_TOP + 4 and ys[1] <= K.BOARD_Y[1] - 2,
                      f"가로 {xs[0]:.1f}~{xs[1]:.1f}(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}), 세로 {ys[0]:.1f}~{ys[1]:.1f}(바닥판 윗면 {K.BASE_TOP:g}, 뒤판 위 끝 {K.BOARD_Y[1]:g})"))
    # 7 잠김(모든 접촉에 같은 마찰)
    mu_l, k_l, d_l, n_l = lock_scan()
    rows.append(K.row(f"잠김 없음: 핀 이음 아홉·굴대 넷·홈 셋·이 맞물림 셋 모두에 같은 마찰 계수를 넣었을 때 처음 잠기는 값이 {LOCK_MU_MIN} 이상(20 바퀴, 두 방향)",
                      mu_l >= LOCK_MU_MIN,
                      f"가장 나쁜 곳 {mu_l:.2f}(손잡이 {k_l}도, {'정' if d_l > 0 else '역'}방향; {n_l} 자세). 핀·굴대는 마찰 원(반지름 = 핀 반지름 × 계수)으로 힘줄을 옮기고, "
                      f"이 맞물림은 접점이 늘 맞물림 길 끝(미끄럼이 가장 큰 곳)에 있다고 셈했어요. 손잡이 토크가 끝없이 커지는 계수를 고윳값으로 찾고 직접 풀어 확인했어요"))
    # 8 응력(막대에 HOLD_N: 막대를 붙잡고 손잡이를 억지로 돌리거나, 손잡이를 붙잡고 막대를 밀 때)
    st, Fm, Nm, Tm = stress_table()
    wf = max(r[5] for r in force_scan() if r[2] == MU_LOW)
    xs_ = {k: v for k, (v, lim) in st.items() if v is not None and lim == LIM_X}
    ps_ = {k: v for k, (v, lim) in st.items() if v is not None and lim == LIM_P}
    rows.append(K.row(f"응력: 막대를 손으로 붙잡은 채 손잡이를 {HAND_N:g} 뉴턴으로 억지로 돌릴 때(마찰 {MU_LOW:g}·0.5)와 손잡이를 붙잡고 막대를 밀 때(마찰 0) — 막대 힘은 손이 막대를 붙잡아 버티는 한계 {HOLD_N:g} 뉴턴. "
                      f"층을 가로지르는 굽힘(세워 뽑은 굴대·핀) {LIM_X:.1f}, 층과 나란한 굽힘(판·이뿌리·팔) {LIM_P:.1f} 메가파스칼(10·15 의 1.1배 여유) 아래",
                      max(xs_.values()) < LIM_X and max(ps_.values()) < LIM_P,
                      f"막대 힘 {HOLD_N:g} 뉴턴의 근거: 쉬는 자세(막대가 거의 안 움직이는 곳) 근처에서는 손잡이 1 뉴턴이 막대에 큰 힘을 내요. 마찰 {MU_LOW:g}(플라스틱끼리 낮은 쪽)만으로 막히면 막대 힘이 {wf:.0f} 뉴턴까지 갈 수 있지만, "
                      f"막대는 앞에서 손가락으로 옆면 두 곳을 집어야 붙잡히므로(뒤는 홈 기둥) 버티는 힘 = 2 × 마찰 0.5 × 옆 집기 힘 50(10~12살) = {HOLD_N:g} 뉴턴에서 손이 먼저 미끄러져요. "
                      f"20 바퀴 손잡이 3도마다 두 방향, 자세마다 힘 방향까지 더해 셈. 가장 큰 힘: 연결봉 {Fm[4]:.0f}·{Fm[5]:.0f}·{Fm[6]:.0f}, 링크 {Fm[10]:.0f}, 지레 가운데 핀 {Fm[11]:.0f}·{Fm[12]:.0f}, "
                      f"홈 옆 힘 {Nm[0]:.0f}·{Nm[1]:.0f}·{Nm[2]:.0f}, 이 맞물림 {Nm[3]:.0f}·{Nm[4]:.0f}·{Nm[5]:.0f} 뉴턴, 손잡이 토크 {Tm:.0f} 뉴턴밀리미터. "
                      "층을 가로지름: " + ", ".join(f"{k} {v:.1f}" for k, v in xs_.items()) + ". 층과 나란함: " + ", ".join(f"{k} {v:.1f}" for k, v in ps_.items()) + " 메가파스칼. "
                      + " ".join(n for v, n in st.values() if v is None)))
    # 9 기울기(굴대 둘레 놀음)
    tilts = []
    for i in range(3):
        phi = math.degrees(math.atan(2 * PLAY / (Z_G[1] - Z_G[0])))
        g = to_solid(gear_layers(i))
        fr0 = to_solid(_tr(frame_layers(), 0, -G[i][0], -G[i][1]))
        keep = to_solid([(_circ(0, 0, COLLAR_R + 0.3), -1.0, Z_COL + 0.01)])
        ring_m = to_solid([(_ring2d(), Z_RAX[0], Z_RAX[1])])
        fr_only = fr0 - keep - to_solid([(_circ(0, 0, AXD / 2 + 0.05), Z_COL, Z_TIP + 1)])
        touch, gap, phis = 0.0, 9e9, []

        def put(ph, a):
            pv = (COLLAR_R * math.cos(a - math.pi / 2), COLLAR_R * math.sin(a - math.pi / 2), Z_COL)
            return g.translate((-pv[0], -pv[1], -pv[2])).rotate((ph * math.cos(a), ph * math.sin(a), 0.0)).translate(pv)
        for az in range(0, 360, 45):
            a = math.radians(az)
            lo, hi = 0.0, phi
            if inter_vol(put(hi, a), ring_m) > TOL_V:
                for _ in range(12):
                    mid = (lo + hi) / 2
                    if inter_vol(put(mid, a), ring_m) > TOL_V:
                        hi = mid
                    else:
                        lo = mid
                ph = lo
            else:
                ph = hi
            phis.append(ph)
            m = put(ph, a)
            touch = max(touch, inter_vol(m, fr_only))
            gap = min(gap, float(m.min_gap(fr_only, 5.0)))
        tilts.append((max(phis), touch, gap))
    rows.append(K.row("기어가 굴대 놀음만큼 가장 많이 기울어도(굴대 턱 가장자리를 받침으로 여덟 방향) 기어가 받침판·고리에 안 닿음. 막대·지레는 핀 둘 이상에 걸려 못 기욺",
                      all(tt[1] <= TOL_V and tt[2] >= 0.05 for tt in tilts),
                      "; ".join(f"{ZT[i]}개 기어 {tt[0]:.2f}도, 가장 가까운 틈 {tt[2]:.2f} mm" for i, tt in enumerate(tilts))
                      + f"(굴대 구멍 놀음 한계 {math.degrees(math.atan(2 * PLAY / (Z_G[1] - Z_G[0]))):.2f}도, 굴대 턱과 앞 고리 사이 앞뒤 틈 {Z_RAX[0] - Z_G[1]:.1f} mm 가 먼저 막음). 굴대 지름 {AXD:g}, 구멍 {AXD + 2 * PLAY:g}, 물린 길이 {Z_G[1] - Z_G[0]:g} mm. "
                      f"손잡이는 굴대에 물린 길이 {Z_HB - Z_HT[0]:g} mm"))
    # 10 헛도는 양
    ps = play_stats()
    gtxt = ", ".join(f"{k} {v:.2f}" for k, v in ps["groups"].items())
    rows.append(K.row("헛도는 양: 손잡이를 붙잡았을 때 막대가 위아래로 노는 모두의 양(모든 틈이 한쪽으로 몰린 가장 나쁜 경우) 2.5 mm 아래, 까닭별로 나눔",
                      ps["max"] < 2.5,
                      f"가장 클 때 {ps['max']:.2f} mm(위아래 모두, 손잡이 {ps['k']}도), 평균 {ps['mean']:.2f} mm. 까닭별 가장 큰 몫: {gtxt} mm "
                      f"(틈: 핀·구멍 한쪽 {PIN_PLAY:.2f}, 지레 가운데 핀 {C_PLAY:.2f}, 굴대 {PLAY:g}, 홈 {S_PLAY:.2f}, 기어 이 {2 * GEAR_BL:.2f} mm). "
                      f"막대가 빨리 움직이는 곳에서 손잡이를 거꾸로 돌릴 때 막대가 안 움직이는 손잡이 각 {ps['idle'][0]:.1f}~{ps['idle'][1]:.1f}도(손잡이 기어 이 틈과 손잡이 굴대 틈 {ps['hb']:.1f}도 포함). "
                      f"막대·지레 무게가 이음을 늘 한쪽으로 눌러 두어, 막대를 손으로 흔들지 않으면 실제 헛돎은 이보다 작아요"))
    # 11 손잡이·손가락
    hand_names = ("손잡이 기어", "손잡이 꼬치")
    zmax_other = max(z1 for nm, L in scene(TH0).items() if nm not in hand_names for _, _, z1 in L)
    fmin, fw = 9e9, ""
    fb = 9e9
    zf0 = Z_HAND[1] - FINGER_LEN
    for k in range(0, N_TAB, 25):
        # 손가락(z 축 원기둥)과 층(z 로 뽑은 기둥)은 축이 나란해서 거리 = √(평면 거리² + 앞뒤 틈²) 그대로
        th = t[k, 0]
        hx, hy = handle_xy(th)
        c = Point(hx, hy)
        for nm, L in scene(th, tuple(t[k, 1:5])).items():
            if nm in hand_names:
                continue
            for g, z0, z1 in L:
                dz = max(0.0, zf0 - z1, z0 - Z_HAND[1])
                dxy = max(0.0, g.distance(c) - FINGER_D / 2)
                dd = math.hypot(dxy, dz)
                if dd < fmin:
                    fmin, fw = dd, nm
        fb = min(fb, zf0 - 0.0, max(0.0, hy - FINGER_D / 2 - K.BASE_TOP))    # 뒤판 앞면(z 0), 바닥판 윗면
    fmin = min(fmin, 20.0)
    rows.append(K.row(f"손잡이: 꼬치 구멍이 굴대에서 18 mm 이상, 모든 부품보다 앞, 끝이 뒤판 앞 60 mm 이내, 손가락(지름 16 mm 원기둥이 끝 15 mm 를 감쌈)이 다른 부품·뒤판·바닥판에서 {FINGER_MIN:.1f} mm(12 의 1.1배) 이상",
                      R_H >= 18 and Z_HAND[1] > zmax_other and Z_HAND[1] <= 60 and fmin >= FINGER_MIN and fb >= FINGER_MIN and Z_ARM[1] - Z_SKB >= 8,
                      f"손잡이 자리 굴대에서 {R_H:g} mm, 꼬치 {SK_HAND} mm 중 {Z_ARM[1] - Z_SKB:.1f} mm 가 팔 구멍에 물리고 끝은 뒤판 앞 {Z_HAND[1]:.1f} mm(다른 부품 가장 앞 {zmax_other:.1f}). "
                      f"손가락은 손잡이와 함께 도는 것을 뺀 가장 가까운 부품({fw})에서 {fmin:.1f} mm, 뒤판·바닥판에서 {fb:.1f} mm(손잡이 {N_TAB // 25} 자세). "
                      f"손잡이 굴대 고리는 팔 앞면의 홈 속({Z_RH[0]:g}~{Z_RH[1]:g})에 있어 손가락에서 멀어요"))
    # 12 조립 순서
    sol0 = solids_at(THETA_A)
    wp, who = assembly_paths(sol0)
    rows.append(K.row("조립 순서대로 앞쪽에서 곧게 밀어 넣어짐(60 mm 앞에서 2 mm 씩, 앞서 끼운 것과 안 부딪힘)", wp <= TOL_V, f"가장 큰 겹침 {wp:.4f} 세제곱 mm {who}. 순서: " + " / ".join(n for n, _ in ORDER)))
    # 13 앞뒤 쌓기
    stack_ok = (Z_PL[1] < Z_COL and Z_G[1] < Z_RAX[0] and Z_RAX[1] < Z_TIP <= Z_ROD[0] - 0.5 and Z_PB < Z_ROD[0] and Z_ROD[1] < Z_RPIN[0]
                and Z_RPIN[1] < Z_PINT and Z_PINT <= Z_ARM[0] - 0.5 and Z_ROD[1] < Z_BM[0] and Z_BM[1] < Z_RJ[0] and Z_RJ[1] < Z_JPT
                and Z_RAIL <= Z_ROD[0] - 0.5 and Z_CP0 > Z_SLOT0 and Z_HAXT < Z_HB and Z_RH[1] < Z_HTIP < Z_ARM[1] - 0.5
                and SK_MOUNT[2] - SK_MOUNT[1] == SK_MOUNT[0] and SK_MOUNT[2] < Z_MB and abs(Z_HAND[1] - Z_HAND[0] - SK_HAND) < 1e-9 and KEY_Z0 > Z_G[0] + 5)
    rows.append(K.row("앞뒤(z) 쌓기: 기어·고리·연결봉·지레·고리·손잡이 팔 차례가 맞고 핀·굴대 끝이 고리 앞으로 나옴", stack_ok,
                      f"받침판 0~{Z_PL[1]:g}, 굴대 턱 ~{Z_COL:g}, 기어 {Z_G[0]:g}~{Z_G[1]:g}(열쇠 층 {KEY_Z0:g}~), 굴대 고리 {Z_RAX[0]:g}~{Z_RAX[1]:g}(굴대 끝 {Z_TIP:g}), 연결봉 {Z_ROD[0]:g}~{Z_ROD[1]:g}, "
                      f"핀 고리 {Z_RPIN[0]:g}~{Z_RPIN[1]:g}(핀 끝 {Z_PINT:g}), 지레 {Z_BM[0]:g}~{Z_BM[1]:g}, 지레 고리 {Z_RJ[0]:g}~{Z_RJ[1]:g}(핀 끝 {Z_JPT:g}), "
                      f"손잡이 이 {Z_HT[0]:g}~{Z_HT[1]:g}·팔 {Z_ARM[0]:g}~{Z_ARM[1]:g}, 손잡이 고리 {Z_RH[0]:g}~{Z_RH[1]:g}(굴대 끝 {Z_HTIP:g}, 팔 앞면 홈 속). 홈 바닥 {Z_SLOT0:g}, "
                      f"지레 가운데 핀·막대 뒤 핀 뒤끝 {Z_CP0:g}(홈 바닥에 안 닿음). 걸이 꼬치 앞끝 {SK_MOUNT[2]:g} < 돋을 윗면 {Z_MB:g}"))
    # 14 살 두께·뽑기
    plans = {"받침판": frame_plan(), "홈 기둥": unary_union([rail_plan_c(), rail_plan_b()]).difference(unary_union(slots())),
             "첫째 기어": gear_disc(0), "손잡이 통": _ann(0, 0, HUB_RH, AXD_H / 2 + PLAY), "손잡이 팔(꼬치 구멍 둘레)": arm_plan(True).difference(_circ(0, 0, POCK_R, 128)),
             "손잡이 안쪽 턱": _ann(0, 0, HUB_RH, (K.SKEWER_D + 1.0) / 2),
             "첫째 연결봉": rod_plan(L1), "링크": link_plan(), "아래 지레": beam_plan("lower"), "위 지레": beam_plan("upper"), "출력 막대": bar_plan()}
    walls = {k: K.min_wall(g) for k, g in plans.items()}
    wmin = min(v for v in walls.values() if v is not None)
    thin = max(K.D.thin_area(g) for k, g in plans.items() if "기어" not in k)
    rows.append(K.row("살 두께 2 mm 이상(구멍·홈 둘레)과 얇은 곳 없음", wmin >= K.MIN_WALL - 1e-6 and thin < 1.0,
                      f"가장 얇은 구멍 둘레 {wmin:.2f} mm, 2 mm 보다 얇은 넓이 {thin:.2f} 제곱 mm; " + ", ".join(f"{k} {v:.1f}" for k, v in walls.items() if v is not None)))
    oh = {p["file"]: overhang_worst(p["make"]) for p in PARTS}
    rows.append(K.row("받침 없이 뽑힘(층마다 아래 층 둘레 1 mm 밖으로 나온 넓이 1 제곱 mm 아래)", all(v[0] < 1.0 for v in oh.values()),
                      ", ".join(f"{k.replace('125-', '').replace('.stl', '')} {v[0]:.2f}" for k, v in oh.items())))
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    fits = {}
    for p in PARTS:
        b = p["make"]().bounding_box()
        fits[p["file"]] = (b[3] - b[0], b[4] - b[1], b[5] - b[2], b[2])
    rows.append(K.row("STL 이 물샐틈없고(저장했다 다시 읽음) 출력판(256 mm) 안, 바닥 z 0", all(wt.values()) and all(max(f[0], f[1]) <= K.BED - 6 and abs(f[3]) < 1e-6 for f in fits.values()),
                      ", ".join(f"{k.replace('125-', '').replace('.stl', '')} {'예' if wt[k] else '아니오'}" for k in wt)
                      + f". 가장 큰 것 받침판 {fits['125-frame.stl'][0]:.0f}x{fits['125-frame.stl'][1]:.0f}x{fits['125-frame.stl'][2]:.0f} mm"))
    # 15 꼬치·고리 개수·학생 글
    n_rings = 3 + 3 + 4 + 1
    sk_ok = all(s["len"] % 5 == 0 and s["len"] >= 15 for s in SKEWERS) and RINGS[2] == n_rings and len(PARTS) == 12
    words = " ".join([GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + [s["text"] for s in steps3d_text()])
    bad_w = [c for c in ("→", "×", "±", "Ø", "뉴턴", "MPa", "메가파스칼") if c in words]
    sk_txt = ", ".join(f"{s['len']} mm {s['count']}개" for s in SKEWERS)
    lens_in_text = all(f"{s['len']} mm" in GUIDE["steps"][0] for s in SKEWERS)
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 고리 수가 쓰는 곳과 같음, 학생 글에 기호·어려운 단위 없음, 꼬치 길이가 글과 표에서 같음",
                      sk_ok and not bad_w and lens_in_text,
                      f"출력 부품 {len(PARTS)}개, 꼬치 {sk_txt}, 고리(2 mm) {RINGS[2]}개 = 굴대 3 + 크랭크 핀 3 + 지레 앞 4 + 손잡이 1. "
                      f"걸이 꼬치 외팔 {SK_MOUNT[2]:g}, 손잡이 끝 {Z_HAND[1]:.1f} mm(60 이내). 걸린 글자 {bad_w or '없음'}"))
    return rows


_LEWIS = ((12, 0.245), (13, 0.261), (14, 0.277), (15, 0.290), (16, 0.296), (17, 0.303), (18, 0.309), (19, 0.314), (20, 0.322), (21, 0.328),
          (22, 0.331), (24, 0.337), (26, 0.346), (28, 0.353), (30, 0.359), (34, 0.371), (38, 0.384), (43, 0.397), (50, 0.409))


def _lewis(Ft, b, z):
    """이뿌리 굽힘(루이스 식). 이 모양 계수는 20도 표준 이의 표에서 잇수로 끼워 셈"""
    zs, ys = zip(*_LEWIS)
    return Ft / (b * MOD * float(np.interp(z, zs, ys)))


def _pf(x, j):
    return np.array([x[2 * j], x[2 * j + 1]])


@lru_cache(None)
def stress_table():
    """force_scan 의 모든 자세에서 힘이 지나가는 길의 응력(메가파스칼)을 자세마다 힘 방향까지 넣어 셈: {이름: (가장 큰 값, 덧붙임 글)}.
    층을 가로지르는 곳(세워 뽑은 굴대·핀)은 10 아래가 기준, 납작하게 뽑아 결을 따라 힘을 받는 곳(이뿌리·지레 판)은 참고 값"""
    fs = force_scan()
    fr = frame_make()
    g0 = gear_make(0)()
    mid_rod = (Z_ROD[0] + Z_ROD[1]) / 2
    mid_bm = (Z_BM[0] + Z_BM[1]) / 2
    mid_slot = (Z_CP0 + Z_RAIL) / 2
    zg = (Z_G[0] + Z_G[1]) / 2
    zht = (Z_HT[0] + Z_HT[1] - HT_CH) / 2
    z_f = Z_HAND[1] - FINGER_LEN / 2
    z_ax = _modulus(_part_at(fr, Z_COL + 0.1, *G[0]))
    z_col = _modulus(_part_at(fr, Z_PL[1] + 0.3, *G[0]))
    z_hax = _modulus(_part_at(fr, Z_COL + 0.1, *H))
    z_hub = _modulus(_ann(0, 0, HUB_RH, AXD_H / 2 + PLAY))
    z_pin = _modulus(_slice(g0, Z_PB - Z_G[0] + 0.5))
    z_pboss = _modulus(_part_at(g0, Z_G[1] - Z_G[0] + 0.3, *gear_pin_xy(0)))
    z_cp = _modulus(_circ(0, 0, PIN_C / 2, 64))
    tw = RAIL_HW - SLOT_HW
    l_eff = 2 * (Z_RAIL - Z_SLOT0)
    W = {}

    def put(name, v, k):
        if v > W.get(name, (0.0, None))[0]:
            W[name] = (v, k)
    pmax, Fmax, Nmax, Tmax = 0.0, np.zeros(13), np.zeros(6), 0.0
    for k, dirn, mu, Wb, x, _ in fs:
        F = np.hypot(x[0:26:2], x[1:26:2])
        N_ = np.abs(x[26:32])
        Fmax, Nmax, Tmax = np.maximum(Fmax, F), np.maximum(Nmax, N_), max(Tmax, abs(x[32]))
        tag = (k, dirn, mu, Wb)
        for i in range(3):                       # 크랭크 굴대: 연결봉 힘은 연결봉 높이, 나머지(이 힘)는 기어 가운데 높이, 방향까지 더함
            f_rod = -_pf(x, 4 + i)               # 연결봉이 기어를 미는 힘
            f_mesh = -_pf(x, 1 + i) - f_rod      # 이가 기어를 미는 힘
            m = np.hypot(*(f_rod * (mid_rod - Z_COL) + f_mesh * (zg - Z_COL)))
            m2 = np.hypot(*(f_rod * (mid_rod - Z_PL[1]) + f_mesh * (zg - Z_PL[1])))
            put("크랭크 굴대 뿌리", max(m / z_ax, m2 / z_col), tag)
            put("크랭크 핀", max(F[4 + i] * (mid_rod - Z_PB) / z_pin, F[4 + i] * (mid_rod - Z_G[1]) / z_pboss), tag)
        put("연결봉·링크 끝 핀", max(F[7:11]) * (mid_bm - Z_ROD[1]) / z_pin, tag)
        for jp, jc, nm in ((11, 0, "아래"), (12, 1, "위")):
            # 지레 가운데 핀: 링크(막대) 눈 힘은 연결봉 층 가운데, 홈 옆 힘은 홈 가운데. 둘 다 지레 뒷면(핀 뿌리)에서 잰 팔
            f_eye = _pf(x, jp)
            f_slot = np.array([x[26 + jc], 0.0])
            m = np.hypot(*(f_eye * (Z_BM[0] - mid_rod) + f_slot * (Z_BM[0] - mid_slot)))
            put(f"지레 가운데 핀(지름 {PIN_C:g})", m / z_cp, tag)
        put("막대 뒤 핀", N_[2] * (Z_ROD[0] - mid_slot) / z_cp, tag)
        put("홈 기둥 벽", 6 * max(N_[0], N_[1] + N_[2]) * (mid_slot - Z_SLOT0) / (l_eff * tw * tw), tag)
        fh = abs(x[32]) / R_H                    # 손이 손잡이 꼬치를 미는 힘
        put("손잡이 굴대 뿌리", (fh * (z_f - Z_COL) + N_[3] * (zht - Z_COL)) / z_hax, tag)
        put("손잡이 통(가장 가는 곳)", fh * (z_f - (Z_HT[1] + CONE_R0 - HUB_RH)) / z_hub, tag)
        if mu == 0.0:                            # 받침판 걸이 꼬치를 뽑는 힘: 굴대 넷과 홈 기둥 둘이 받는 힘을 그 높이에
            base = []
            for i in range(3):
                f_rod = -_pf(x, 4 + i)
                base += [(G[i][0], G[i][1], mid_rod, *f_rod, 0.0), (G[i][0], G[i][1], zg, *(-_pf(x, 1 + i) - f_rod), 0.0)]
            base += [(XG, 0.0, mid_slot, -x[26], 0.0, 0.0), (XB, 0.0, mid_slot, -(x[27] + x[28]), 0.0, 0.0)]
            for hd in ((1, 0), (0, 1), (-1, 0), (0, -1)):          # 손 힘 방향은 모르니 네 쪽 다(나머지는 이 높이)
                fhv = np.array(hd, float) * fh
                frc = base + [(H[0], H[1], z_f, *fhv, 0.0), (H[0], H[1], zht, *(-_pf(x, 0) - fhv), 0.0)]
                pmax = max(pmax, pullout([K.hole(n) for n in MOUNTS], frc))
    out = {k: (v, LIM_X) for k, (v, _) in W.items()}
    zb = (Z_BM[1] - Z_BM[0]) * BEAM_W ** 2 / 6
    out["지레 판 굽힘(가운데)"] = (max(Fmax[7] * UL, Fmax[10] * UR, Fmax[8] * LH, Fmax[9] * LH) / zb, LIM_P)
    out["손잡이 기어 이뿌리"] = (_lewis(Nmax[3] * math.cos(ALPHA), Z_HT[1] - HT_CH - Z_HT[0], ZH), LIM_P)
    out["첫째~둘째 이뿌리"] = (_lewis(Nmax[4] * math.cos(ALPHA), KEY_Z0 - Z_G[0], ZT[0]), LIM_P)
    out["둘째~셋째 이뿌리"] = (_lewis(Nmax[5] * math.cos(ALPHA), KEY_Z0 - Z_G[0], ZT[1]), LIM_P)
    za = (Z_ARM[1] - Z_ARM[0]) * ARM_W ** 2 / 6
    out["손잡이 팔 굽힘"] = (Tmax / za, LIM_P)
    out["걸이 꼬치 뽑는 힘"] = (None, f"받침판 걸이 꼬치 하나를 뽑으려는 힘 가장 큰 것 {pmax:.1f} 뉴턴(꼬치 넷이 뒤판·받침판 구멍에 꽉 끼어 버팀 — 실제 출력에서 확인).")
    return out, Fmax, Nmax, Tmax


# ═════════════════ 안내 글 ═════════════════
def _ms_text():
    ms = motion_stats()
    return ms


GUIDE = dict(
    principle="크기가 다른 세 기어(이 18·24·30개)가 한 줄로 맞물려 돌아요. 기어마다 박힌 크랭크 핀(축에서 조금 떨어진 핀)이 연결봉(두 점을 잇는 막대)을 밀고 당겨요. "
              "둘째·셋째 연결봉은 아래 지레(가운데를 축으로 시소처럼 기우는 막대)의 두 끝을, 첫째 연결봉은 위 지레의 왼끝을 움직여요. 아래 지레 가운데는 세로 홈을 따라 오르내리며 짧은 링크로 위 지레 오른끝을 밀어요. "
              "위 지레 가운데가 출력 막대를 곧게 오르내리게 해요. 세 기어가 도는 빠르기가 달라요. 첫째가 한 바퀴 돌 때 둘째는 4분의 3바퀴(0.75바퀴), 셋째는 5분의 3바퀴(0.6바퀴) 돌아요. 그래서 세 연결봉의 움직임이 매번 다르게 더해져요. "
              "그래서 막대는 손잡이 한 바퀴마다 다른 높이로 오르내려요. 손잡이를 20 바퀴 돌려야 처음과 똑같은 움직임이 다시 나와요.",
    steps=[],
    ask=[],
    simplify=[],
    note="",
)


def _fill_guide():
    ms = motion_stats()
    mh, m1, mc, mb = MOUNTS
    GUIDE["steps"] = [
        f"지름 5 mm 꼬치를 표대로 잘라요({SK_MOUNT[0]} mm 4개, {SK_HAND} mm 1개). 끝은 사포로 매끈하게 다듬어요. "
        f"{SK_MOUNT[0]} mm 꼬치 4개를 뒤판 구멍 {mh}, {m1}, {mc}, {mb} 에 앞쪽에서 꼭 끼워요. 꼬치 뒤끝은 뒤판 뒷면과 나란히 맞춰요.",
        "받침판(굴대와 기둥이 한 몸으로 서 있는 판)의 구멍 네 개를 그 꼬치에 맞춰 끼워요. 뒤판에 닿을 때까지 꼭 눌러요. 굴대(기어가 도는 기둥) 넷과 세로 홈 기둥 둘이 앞을 봐요.",
        "첫째 기어(이 18개)를 왼쪽 굴대에, 셋째 기어(이 30개)를 오른쪽 굴대에 끼워요. 두 기어 모두 핀이 왼쪽(9시)을 보게 놓아요. 얇은 고리(2 mm)를 두 굴대 끝에 끼워요.",
        "둘째 기어(이 24개)를 가운데 굴대에 끼워 양쪽과 맞물려요. 둘째 기어 앞쪽에는 이 사이가 막힌 곳이 넷 있고, 첫째·셋째 기어 앞쪽에는 이가 빠진 곳이 있어요. "
        "막힌 곳이 이 빠진 곳에 들어가야만 끝까지 들어가요. 핀이 왼쪽을 보게 하고, 끝까지 눌러지는 자리를 찾아 끼워요. "
        "그다음 고리를 끼우고, 세 기어를 손으로 한 바퀴 돌려 걸리지 않는지 봐요.",
        "손잡이(기어와 팔이 한 몸)를 첫째 기어의 왼쪽 위(10시 방향) 굴대에 끼워요. 손잡이 기어가 첫째 기어와 맞물려요. 팔은 왼쪽을 보게 해요. 팔 앞면 가운데 홈 속에 나온 굴대 끝에 얇은 고리를 끼워요.",
        f"세 연결봉의 핀 없는 눈(구멍)을 세 크랭크 핀에 끼워요. 핀은 앞쪽을 봐요. 가장 긴 것(약 {L1:.0f} mm)이 첫째 기어에 끼우는 첫째 연결봉이에요. "
        f"나머지 둘은 길이가 거의 같아요(약 {L2:.0f} mm 와 {L3:.0f} mm). 나란히 대 보고 조금 긴 것을 둘째 기어에 끼워요. 얇은 고리를 세 크랭크 핀 끝에 1개씩 끼워요.",
        "링크의 큰 눈을 아래쪽 홈 기둥의 홈 앞에 대고, 핀은 앞쪽 위를 보게 놓아요. 출력 막대의 뒤 핀을 위쪽 홈 기둥의 홈에 넣고 둥근 눈이 홈 앞에 오게 해요.",
        "아래 지레 가운데의 뒤로 뻗은 핀을 링크 큰 눈 속으로 지나 아래 홈에 넣어요. 두 끝 눈은 둘째·셋째 연결봉 핀에 끼워요. "
        "위 지레는 가운데 핀을 막대 눈 속으로 지나 위 홈에 넣어요. 왼끝 눈은 첫째 연결봉 핀에, 오른끝 눈은 링크 핀에 끼워요. "
        "얇은 고리 4개를 이 네 핀(연결봉 핀 셋과 링크 핀) 끝에 1개씩 끼워요.",
        f"{SK_HAND} mm 꼬치를 손잡이 팔 끝 구멍 바닥까지 꽂아요. 손잡이를 천천히 돌려 봐요. 막대 끝은 가장 낮을 때와 가장 높을 때가 {ms['hi'] - ms['lo']:.0f} mm 차이 나요. "
        f"손잡이 한 바퀴 안에서 오르내리는 폭은 바퀴마다 달라요. 어떤 바퀴에서는 {ms['stroke_max']:.0f} mm 쯤 크게, 어떤 바퀴에서는 {ms['stroke_min']:.0f} mm 쯤 작게 오르내려요. 손잡이를 20 바퀴 세어 돌리면 처음 움직임이 다시 나와요.",
    ]
    GUIDE["ask"] = [
        "손잡이를 한 바퀴씩 돌리며 막대 끝 높이를 종이에 표시해 보세요. 바퀴마다 가장 높은 곳이 같은가요? 왜 다를까요?",
        "세 기어 중 하나의 핀이 한 바퀴 돌 동안 다른 두 기어는 몇 바퀴 도나요? 손잡이를 몇 바퀴 돌려야 세 핀이 모두 처음 자리로 돌아올까요?",
    ]
    GUIDE["simplify"] = [
        "모델(책의 기계를 본뜬 3D 설계)의 세 기어 앞에는 손잡이를 달 수 없어요. 세 연결봉이 한 바퀴 동안 저마다 자기 기어의 가운데 위를 지나가서, 기어 앞에 솟은 손잡이가 연결봉에 부딪혀요. "
        "그래서 첫째 기어 왼쪽 위(150도 쪽)에 같은 이 18개 기어를 하나 더 물리고 그 기어와 한 몸인 팔을 달았어요. 손잡이 한 바퀴가 첫째 기어 한 바퀴예요(돌리는 쪽은 반대).",
        "모델은 기어 축을 각각 따로 세웠지만, 여기서는 네 굴대를 받침판과 한 몸으로 뽑았어요. 굴대 사이 거리가 정확해야 이가 잘 맞물리기 때문이에요. 받침판은 꼬치 4개로 뒤판에 걸어요.",
        "세 크랭크 핀이 처음에 서로 어떤 방향인지가 움직임 모양을 정해요. 둘째 기어 앞쪽의 막힌 이 사이와 첫째·셋째 기어의 이 빠진 곳이 열쇠처럼 맞아서, 틀린 방향으로는 끼워지지 않거나 돌리면 바로 걸려요.",
        "아래 지레 가운데의 세로 안내(모델 그림에 안 보이는 부분)와 출력 막대의 안내 통 대신, 받침판의 세로 홈 기둥 둘을 썼어요. 두 지레 가운데에 한 몸으로 뽑은 핀이 홈을 타고 미끄러져요. "
        "막대는 위 지레 핀과 뒤 핀이 같은 홈을 타서 기울지 않고 곧게 오르내려요.",
        f"모델의 자리를 그대로 쓰고 전체를 위로 {DY:g} mm 올렸어요(손잡이를 돌리는 손가락이 바닥판에서 떨어져 있게). 이 수, 크랭크 반지름(핀이 기어 가운데에서 떨어진 거리), 연결봉·링크·지레 길이는 모델과 같아요.",
        "모델은 앞뒤로 얇게 겹쳐 있지만, 출력 부품은 두께가 있어 층을 나누었어요. 뒤에서부터 받침판, 기어, 연결봉·링크·막대, 두 지레, 손잡이 팔 차례예요. 두 지레는 한 바퀴 내내 서로 닿지 않아 같은 층에 있어요.",
    ]
    ps = play_stats()
    GUIDE["note"] = ("막대를 손으로 꽉 붙잡은 채 손잡이를 억지로 돌리지 말아요. 지레처럼 힘이 크게 불어나서 핀과 굴대가 부러질 수 있어요. 모든 부품이 서포트 없이 뽑혀요. "
                     "뽑는 자세는 이래요. 받침판과 기어는 판을 바닥에 놓아요. 연결봉은 납작하게 눕혀요. 지레와 출력 막대는 앞면을 바닥에 놓아요. 손잡이는 팔 앞면을 바닥에 놓아요. "
                     "채움(속을 채우는 비율) 20퍼센트 이상, 벽 3겹(바깥 테두리를 세 번 찍는 두께) 이상으로 해요. "
                     "굴대 끝과 핀은 꼬치와 같은 굵기예요. 그래서 고리는 꼬치에 끼울 때처럼 끼워져요. 고리가 안 들어가면 사포로 살짝 다듬고, 헐렁하면 종이테이프를 한 겹 감아요. "
                     f"핀이 끼는 이음(연결 부분)마다 구멍과 핀 사이에 종이 몇 장 두께의 틈이 있어요. 그래서 손잡이를 붙잡고 막대를 손끝으로 흔들면 가장 많을 때 {ps['max']:.1f} mm 쯤 흔들려요(틈이 모두 한쪽으로 몰린 가장 나쁜 경우). "
                     f"막대가 빨리 움직이는 곳에서 손잡이를 거꾸로 돌리면 {ps['idle'][0]:.0f}~{ps['idle'][1]:.0f}도쯤은 막대가 안 움직여요. 핀 이음이 아홉 곳이라 틈이 쌓였기 때문이에요.")


_fill_guide()


# ═════════════════ 그림 ═════════════════
Fig = K.Fig
notes = K.notes
COL = {"받침판": ("#e2e8f0", "#64748b"), "기어": ("#fbbf77", "#b45309"), "손잡이 기어": ("#fde68a", "#a16207"), "연결봉": ("#fca5a5", "#b91c1c"),
       "링크": ("#d8b4fe", "#7e22ce"), "아래 지레": ("#93c5fd", "#1d4ed8"), "위 지레": ("#86efac", "#15803d"), "출력 막대": ("#f9a8d4", "#be185d"), "팔": ("#fcd34d", "#92400e")}


def _plan_of(layers):
    return unary_union([g for g, z0, z1 in layers])


def _scene2d(f, th, labels=False):
    d = scene(th)
    pt = points(th)
    f.path(frame_plan(), *COL["받침판"], 1.0, 1.0)
    f.path(unary_union([rail_plan_c(), rail_plan_b()]), "#cbd5e1", "#475569", 1.0, 1.0)
    for sl in slots():
        f.path(sl, "#f8fafc", "#475569", 0.8, 1.0)
    for nm in ("첫째 기어", "둘째 기어", "셋째 기어"):
        f.path(_plan_of(d[nm][:1]), *COL["기어"], 1.0, 1.0)
    f.path(_plan_of(d["손잡이 기어"][:1]), *COL["손잡이 기어"], 1.0, 1.0)
    for nm in ("첫째 연결봉", "둘째 연결봉", "셋째 연결봉"):
        f.path(_plan_of(d[nm]), *COL["연결봉"], 1.0, 0.85)
    f.path(_plan_of(d["링크"]), *COL["링크"], 1.0, 0.85)
    f.path(_plan_of(d["출력 막대"][:1]), *COL["출력 막대"], 1.0, 0.85)
    f.path(_plan_of(d["아래 지레"]), *COL["아래 지레"], 1.0, 0.8)
    f.path(_plan_of(d["위 지레"]), *COL["위 지레"], 1.0, 0.8)
    f.path(_plan_of(d["손잡이 기어"][-1:]), *COL["팔"], 1.0, 0.85)
    for p in pt["P"]:
        f.path(_circ(*p, K.SKEWER_D / 2, 16), "#fde68a", "#92400e", 0.8)
    hx, hy = handle_xy(th)
    f.skewer_end(hx, hy, name="")
    return pt


def draw():
    out = []
    ms = motion_stats()
    f = Fig(1300, 940)
    f.text(20, 28, f"{NO:03d} 복잡한 변형 운동 조립 — 받침판 걸이 꼬치 {', '.join(MOUNTS)}", "h", "start", px=True)
    s = 2.6
    f.at(40 + 118 * s, 60 + 175 * s, s)
    f.board(cols=("A", "U"), rows=(1, 15))
    pt = _scene2d(f, THETA_A)
    for n in MOUNTS:
        x, y = K.hole(n)
        f.skewer_end(x, y, name=n)
    f.label(G[0][0], G[0][1] - 12, -70, 6, "첫째 기어(18)", "end")
    f.label(G[1][0], G[1][1] - 16, -20, 10, "둘째 기어(24)", "start")
    f.label(G[2][0] + 10, G[2][1] - 20, 60, 12, "셋째 기어(30)", "start")
    f.label(H[0], H[1] + 14, -100, 100, "손잡이 기어(18)", "start")
    f.label(*handle_xy(THETA_A), -110, 118, "손잡이", "start")
    mid1 = ((pt["P"][0][0] + pt["A"][0]) / 2, (pt["P"][0][1] + pt["A"][1]) / 2)
    f.label(*mid1, -100, 140, "첫째 연결봉", "start")
    f.label(pt["E3"][0] + 6, pt["E3"][1] - 10, 70, 82, "셋째 연결봉", "start")
    f.label(pt["C"][0], pt["C"][1] - 3, 60, 104, "아래 지레(파랑)", "start")
    f.label(pt["A"][0] + 8, pt["A"][1] + 3, -95, 158, "위 지레(초록)", "start")
    f.label(XB, pt["B"][1] + BAR_TOP, 20, 166, "출력 막대(분홍)", "start")
    f.label(XB + RAIL_HW, (slot_spans()[1][0] + slot_spans()[1][1]) / 2 + 10, 45, 150, "홈 기둥(받침판과 한 몸)", "start")
    f.label((pt["C"][0] + pt["D"][0]) / 2, (pt["C"][1] + pt["D"][1]) / 2, 60, 128, "링크(보라)", "start")
    f.arc_arrow(H[0], H[1], 30, 200, 140)
    # 오른쪽: 세 기어의 앞쪽 열쇠 층(조립 자세)
    f.at(975, 395, 3.6)
    ag = gang(THETA_A)
    for i in range(3):
        top = _put(key_outline(i, 50.0 if i == 1 else 0), ag[i], (0, 0)).difference(_circ(0, 0, AXD / 2 + PLAY))
        f.printed(affinity.translate(top, G[i][0], 0.0), 1.0, "hp", 1.0)
        if i == 1:
            f.path(affinity.translate(_put(key_outline(1, 50.0).difference(_outline(ZT[1])), ag[1], (0, 0)), G[1][0], 0.0), "#7c2d12", "#7c2d12", 0.8)
        else:
            f.path(affinity.translate(_put(_outline(ZT[i]).difference(key_outline(i, 0)), ag[i], (0, 0)), G[i][0], 0.0), "#ffffff", "#dc2626", 1.2)
        px, py = gear_pin_xy(i)
        b_ = ag[i]
        f.path(_circ(G[i][0] + px * math.cos(b_) - py * math.sin(b_), px * math.sin(b_) + py * math.cos(b_), K.SKEWER_D / 2, 24), "#fde68a", "#92400e", 1.0)
    f.text(975, 270, "세 기어 앞쪽(열쇠 층)을 크게 — 조립할 때 자세", "t", "middle", px=True)
    f.text(975, 520, "둘째 기어의 막힌 이 사이(진한 갈색)가 첫째·셋째 기어의 이 빠진 곳(빨간 테)에", "s", "middle", px=True)
    f.text(975, 537, "들어가야 끝까지 끼워져요. 세 핀(노랑)이 모두 왼쪽을 봐요.", "s", "middle", px=True)
    # 막대 높이 그래프
    gx0, gy0, gw, gh = 70, 600, 1180, 180
    f.at(0, 0, 1.0)
    t = table()
    yb = t[:, 4] + BAR_TOP + BODY_W / 2
    lo, hi = ms["top_lo"], ms["top_hi"]

    def gp(k, v):
        return gx0 + gw * k / N_TAB, gy0 + gh - gh * (v - lo) / (hi - lo)
    f.raw(f'<rect x="{gx0}" y="{gy0}" width="{gw}" height="{gh}" fill="#f8fafc" stroke="#94a3b8"/>')
    for k in range(0, PERIOD + 1, 5):
        X = gx0 + gw * k / PERIOD
        f.raw(f'<line x1="{X:.1f}" y1="{gy0}" x2="{X:.1f}" y2="{gy0 + gh}" stroke="#cbd5e1"/>')
        f.text(X, gy0 + gh + 15, f"{k}", "s", "middle", px=True)
    pts_ = " ".join(f"{gp(k, v)[0]:.1f},{gp(k, v)[1]:.1f}" for k, v in list(enumerate(yb))[::4])
    f.raw(f'<polyline points="{pts_}" fill="none" stroke="#be185d" stroke-width="1.3"/>')
    f.text(gx0 + gw / 2, gy0 + gh + 32, "손잡이를 돌린 바퀴 수(20 바퀴마다 같은 모양)", "s", "middle", px=True)
    f.text(gx0, gy0 - 8, f"출력 막대 끝 높이: 가장 높을 때 {hi:.0f} mm, 가장 낮을 때 {lo:.0f} mm (뒤판 아래 끝에서)", "t", "start", px=True)
    y = notes(f, 850, [
        "색: 회색 = 받침판과 홈 기둥, 주황 = 크랭크 기어 셋, 노랑 = 손잡이(기어와 팔 한 몸), 빨강 = 연결봉 셋, 보라 = 링크, 파랑 = 아래 지레, 초록 = 위 지레, 분홍 = 출력 막대. 갈색 점은 꼬치 끝, 노란 점은 부품과 한 몸인 핀이에요.",
        f"한 바퀴 동안 막대가 오르내리는 폭은 {ms['stroke_min']:.0f}~{ms['stroke_max']:.0f} mm 로 바퀴마다 달라요. 그래프에서 빨리 오르내리는 곳(가파른 곳)과 잠깐 쉬는 곳(납작한 곳)을 찾아봐요.",
    ])
    f.h = y + 10
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 복잡한 변형 운동 조립 그림"))

    # ── 부품 그림 ──
    f = Fig(1300, 760)
    f.text(20, 30, f"{NO:03d} 복잡한 변형 운동 — 출력 부품 {len(PARTS)}개 (앞에서 본 모양)", "h", "start", px=True)
    s1 = 2.3
    f.at(40 + 100 * s1, 50 + 168 * s1, s1)
    f.printed(frame_plan(), 1.0, "hp", 1.0)
    f.printed(unary_union([rail_plan_c(), rail_plan_b()]).difference(unary_union(slots())), 1.0, "hp2", 1.0)
    for i in range(3):
        f.path(_circ(*G[i], AXD / 2), "#ffffff", "#334155", 0.9)
    f.path(_circ(*H, AXD_H / 2), "#ffffff", "#334155", 0.9)
    f.text(-20, 2, "받침판(굴대 넷, 홈 기둥 둘)", "t")
    f.dimension(G[0][0], 30, G[1][0], 30, f"{RP[0] + RP[1]:.1f}", off=(0, 13))
    f.dimension(G[1][0], 30, G[2][0], 30, f"{RP[1] + RP[2]:.1f}", off=(0, 13))
    f.label(XG, (slot_spans()[0][0] + slot_spans()[0][1]) / 2, 40, 100, "세로 홈", "start")
    # 기어 셋(앞쪽 열쇠 층을 진하게)과 손잡이
    sg = 2.6
    for i, xx in enumerate((520, 680, 880)):
        f.at(xx, 165, sg)
        f.printed(gear_disc(i), 1.0, "hp", 1.0)
        if i == 1:
            f.path(key_outline(1, 50.0).difference(_outline(ZT[1])), "#7c2d12", "#7c2d12", 0.8)
        else:
            f.path(_outline(ZT[i]).difference(key_outline(i, 0)), "#ffffff", "#dc2626", 1.2)
        px, py = gear_pin_xy(i)
        f.path(_circ(px, py, K.SKEWER_D / 2, 24), "#fde68a", "#92400e", 1.0)
        f.text(0, -RTIP[i] - 9, f"{['첫째', '둘째', '셋째'][i]} 기어(이 {ZT[i]}개)", "t")
    f.at(1120, 165, sg)
    hl = hgear_layers()
    f.printed(hl[-1][0], 1.0, "hp2", 0.9)
    f.printed(hgear_disc(), 0.9, "hp", 1.0)
    hx, hy = _arm_hole_xy()
    f.path(_circ(hx, hy, K.FIT_D / 2, 24), "#ffffff", "#334155", 0.9)
    f.text(0, -RPH - 9, "손잡이(기어 + 통 + 팔, 한 몸)", "t")
    f.dimension(0, RPH + 6, hx, RPH + 6, f"{R_H:g}", off=(0, 8))
    f.text(450, 290, "진한 갈색 = 둘째 기어 앞쪽 3.5 mm 의 막힌 이 사이 넷, 빨간 테 = 첫째·셋째 기어 앞쪽 3.5 mm 의 이 빠진 곳(열쇠: 막힌 곳이 빠진 곳에 들어가야 끼워져요).", "s", "start", px=True)
    f.text(450, 308, "손잡이는 팔 앞면(고리 홈과 꼬치 구멍 쪽)을 바닥에 놓고 뒤집어 뽑아요. 이 앞쪽과 통이 45도로 깎여 받침이 없어도 돼요.", "s", "start", px=True)
    # 막대들
    yy = 360
    for nm, g, L in (("첫째 연결봉", rod_plan(L1), L1), ("둘째 연결봉", rod_plan(L2), L2), ("셋째 연결봉", rod_plan(L3), L3), ("링크", link_plan(), LS)):
        f.at(470, yy, 2.4)
        f.printed(g, 1.0, "hp", 1.0)
        f.path(_circ(L, 0, K.SKEWER_D / 2, 24), "#fde68a", "#92400e", 1.0)
        f.text(L + 9, -2, f"{nm} (눈~핀 {L:.2f})", "s", "start")
        yy += 42
    f.at(560, 600, 2.4)
    f.printed(beam_plan("lower"), 1.0, "hp", 1.0)
    f.path(_circ(0, 0, PIN_C / 2, 24), "#fde68a", "#92400e", 1.0)
    f.text(0, 9, f"아래 지레(반 길이 {LH:g})", "s")
    f.at(820, 600, 2.4)
    f.printed(beam_plan("upper"), 1.0, "hp", 1.0)
    f.path(_circ(0, 0, PIN_C / 2, 24), "#fde68a", "#92400e", 1.0)
    f.text(0, 9, f"위 지레(왼팔 {UL:g}, 오른팔 {UR:g})", "s")
    f.text(690, 648, "두 지레 가운데 노란 동그라미 = 뒤로 뻗은 한 몸 핀(홈을 타요)", "s", "middle", px=True)
    f.at(1100, 520, 2.4)
    f.printed(bar_plan(), 1.0, "hp", 1.0)
    f.path(_circ(0, BAR_PIN, PIN_C / 2, 24), "#fde68a", "#92400e", 1.0)
    f.text(14, BAR_TOP / 2, "출력 막대(뒤에 핀)", "s", "start")
    y0 = 680
    f.text(20, y0, "꼬치 자르기 (지름 5 mm 대나무 꼬치)", "t", "start", px=True)
    y = notes(f, y0 + 18, [
        f"{SK_MOUNT[0]} mm 4개: 받침판 걸이 {', '.join(MOUNTS)}.   {SK_HAND} mm 1개: 손잡이.   "
        f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개(굴대 3, 크랭크 핀 3, 지레 이음 핀 4, 손잡이 1).   노란 동그라미 = 부품과 한 몸인 핀.",
    ])
    f.h = y + 10
    out.append(f.save(f"{NO:03d}-parts.svg", f"{NO:03d} 복잡한 변형 운동 부품 그림"))
    out.append(draw_steps())
    return out


def draw_steps():
    th = THETA_A
    d = scene(th)
    pt = points(th)
    P = lambda nm, n=None: _plan_of(d[nm][:n] if n else d[nm])   # noqa: E731
    ring = lambda x, y: _ann(x, y, K.RING_OD / 2, K.RING_D / 2)   # noqa: E731
    fr = unary_union([frame_plan(), rail_plan_c(), rail_plan_b()])
    g13 = [P("첫째 기어", 1), P("셋째 기어", 1)]
    g2 = P("둘째 기어", 1)
    gears = [g13[0], g2, g13[1]]
    hg = P("손잡이 기어")
    rods = [P("첫째 연결봉"), P("둘째 연결봉"), P("셋째 연결봉")]
    lk, bar = P("링크"), P("출력 막대", 1)
    lb, ub = P("아래 지레", 1), P("위 지레", 1)
    rpin = [ring(*p) for p in pt["P"]]
    rj = [ring(*pt[k]) for k in ("A", "E2", "E3", "D")]
    sk = list(MOUNTS)
    base = [("뒤판", K.BOARD_T, "board")]
    stt = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    steps = [
        dict(cap=f"무대를 세워요. 꼬치를 잘라 {SK_MOUNT[0]} mm 4개를 {', '.join(MOUNTS)} 에 꼭 끼워요.", sk=sk,
             stack=base + [(f"앞 {SK_MOUNT[2]:g}", SK_MOUNT[2], "gap")], stack_title=stt),
        dict(cap="받침판을 네 꼬치에 맞추어 뒤판에 붙여요.", new=[fr], sk_old=sk),
        dict(cap="첫째·셋째 기어를 핀이 왼쪽을 보게 끼우고 고리로 막아요.", new=g13 + [ring(*G[0]), ring(*G[2])], old=[fr], sk_old=sk,
             stack=base + [("받침판", Z_PL[1], "old"), ("", Z_COL - Z_PL[1], "gap"), ("기어", Z_G[1] - Z_G[0], "new"), ("", Z_RAX[0] - Z_G[1], "gap"), ("고리2", 2, "ring")], stack_title=stt),
        dict(cap="둘째 기어를 열쇠가 맞는 자리에 끼우고 고리로 막아요.", new=[g2, ring(*G[1])], old=[fr] + g13, sk_old=sk),
        dict(cap="손잡이를 팔이 왼쪽을 보게 끼우고 팔 앞 홈 속에 고리를 끼워요.", new=[hg, ring(*H)], old=[fr] + gears, sk_old=sk),
        dict(cap="세 연결봉을 크랭크 핀에 끼우고 고리로 막아요.", new=rods + rpin, old=[fr] + gears + [hg], sk_old=sk),
        dict(cap="링크를 아래 홈 앞에, 막대 뒤 핀을 위 홈에 넣어요.", new=[lk, bar], old=[fr] + gears + [hg] + rods, sk_old=sk),
        dict(cap="두 지레의 가운데 핀을 홈에 넣고 눈을 핀에 끼워 고리 4개로 막아요.", new=[lb, ub] + rj, old=[fr] + gears + [hg] + rods + [lk, bar], sk_old=sk),
        dict(cap=f"{SK_HAND} mm 손잡이 꼬치를 꽂고 돌려 막대가 바퀴마다 다르게 오르내리는 것을 봐요.", new=[_circ(*handle_xy(th), 3.2)],
             old=[fr] + gears + [hg] + rods + [lk, bar, lb, ub], sk_old=sk,
             spin=[(H[0], H[1], 30.0, 200, 140)], arrows=[(XB + 14, pt["B"][1] + 10, XB + 14, pt["B"][1] + 30)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 복잡한 변형 운동 — 만드는 순서(앞에서 본 모양)", steps,
                        cols=("A", "U"), rows=(1, 15), turn=0, per_row=3, pw=400,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d_text():
    g = GUIDE["steps"]
    return [dict(text=t) for t in ["무대를 똑바로 세워요. " + g[0]] + g[1:]]


def steps3d():
    sol = solids_at(THETA_A)
    g = GUIDE["steps"]
    pr = lambda f, k: dict(kind="print", file=f, solid=sol[k])   # noqa: E731
    rg = lambda k: dict(kind="ring", t=2, solid=sol[k])          # noqa: E731
    return dict(
        turn=0,
        view=dict(az=-24, el=18, zoom=1.15),
        steps=[
            dict(text="무대를 똑바로 세워요. " + g[0], add=[dict(kind="skewer", len=SK_MOUNT[0], at=n, solid=sol[f"걸이 꼬치 {n}"]) for n in MOUNTS]),
            dict(text=g[1], add=[pr("125-frame.stl", "받침판")]),
            dict(text=g[2], add=[pr("125-gear18.stl", "첫째 기어"), pr("125-gear30.stl", "셋째 기어"), rg("굴대 고리 1"), rg("굴대 고리 3")]),
            dict(text=g[3], add=[pr("125-gear24.stl", "둘째 기어"), rg("굴대 고리 2")]),
            dict(text=g[4], add=[pr("125-hgear.stl", "손잡이 기어"), rg("손잡이 굴대 고리")]),
            dict(text=g[5], add=[pr("125-rod1.stl", "첫째 연결봉"), pr("125-rod2.stl", "둘째 연결봉"), pr("125-rod3.stl", "셋째 연결봉"),
                                 rg("핀 고리 1"), rg("핀 고리 2"), rg("핀 고리 3")]),
            dict(text=g[6], add=[pr("125-link.stl", "링크"), pr("125-bar.stl", "출력 막대")]),
            dict(text=g[7], add=[pr("125-lower.stl", "아래 지레"), pr("125-upper.stl", "위 지레")]
                 + [rg(f"지레 고리 {k}") for k in ("A", "E2", "E3", "D")]),
            dict(text=g[8], add=[dict(kind="skewer", len=SK_HAND, at="손잡이", solid=sol["손잡이 꼬치"])]),
        ])
