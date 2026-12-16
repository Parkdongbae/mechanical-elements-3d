# 078 폴 래칫 구동 변형 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m078.ts(kit/k077.ts 의 78번), 설계표 docs/mm507-sheets/078.md.
# 077(핀을 미는 폴)의 변형: 77번은 바퀴 테 앞면의 핀을 폴이 「밀고」 반시계로 돌지만, 78번은 바퀴 바깥 둘레의 톱니(래칫 이)를
# 갈고리 폴이 「당겨서」 시계로 돌려요. 레버 한가운데 받침점을 중심으로 양쪽 끝에 폴이 하나씩 매달려, 레버를 위아래로 흔들면
# 손잡이를 내릴 때는 왼쪽 폴이, 올릴 때는 오른쪽 폴이 번갈아 톱니를 당겨요. 한 번 왕복에 톱니 정확히 2개(25.7°).
#   · 톱니 바퀴(28개) — 곧은 면(당기는 쪽)과 비스듬한 등. 곧은 면은 살짝 누워 있어 갈고리가 이골에서 빠져나가지 않아요.
#   · 틀(삼각) — 바퀴 축과 레버 받침점을 한 몸으로 잡는 고정 틀. 두 꼬치(바퀴 축·받침점)에 꼭 끼워요.
#   · 레버 — 받침점 꼬치를 도는 막대. 앞쪽 손잡이, 양쪽 폴 핀(꼬치).
#   · 폴 2개(갈고리는 같은 모양, 왼쪽 폴만 무게 혹) — 폴 핀 꼬치에 걸려 제 무게로 톱니 쪽으로 내려앉아요(고무줄·스프링 없음).
# 좌표(mm): x 오른쪽 +, y 위 +, z 앞 +. 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0). 평면 계산은 바퀴 중심 기준.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 78
NAME = "폴 래칫 구동 변형"
MODEL = "m078"

DEG = math.pi / 180

# ═════════════════ 3D 모델 값(m078.ts / k077.ts K78, ×50) ═════════════════
M_N = 28                         # 톱니 수
M_RT, M_RR = 0.86 * 50, 0.775 * 50   # 43 이끝, 38.75 이뿌리
M_APEX = 1.07 * 50               # 받침점 높이(바퀴 중심 위) 53.5
M_AL, M_AR = 0.385 * 50, 0.4 * 50    # 레버 폴 핀 19.25, 20
M_L = 0.723 * 50                 # 폴 길이 36.15
M_AMP = 21.17                    # 레버 진폭(도)
M_STEP = 2                       # 한 왕복에 톱니 2개

# ═════════════════ 자리와 치수 ═════════════════
HOLE_W, HOLE_F = "H5", "H12"     # 바퀴 축, 레버 받침점(틀 꼭대기 돋을 자리)
HOLE_L, HOLE_R = "E1", "K1"      # 틀의 두 발을 고정하는 꼬치 구멍
OX, OY = K.hole(HOLE_W)          # (−30, 60)
FX, FY = K.hole(HOLE_F)          # (−30, 120)
HH = FY - OY                     # 받침점이 바퀴 중심 위 60 mm(모델 53.5 를 구멍 격자에 맞춰 늘림)
NT = M_N
PA = 360.0 / NT                  # 12.857°
RT, RR = M_RT, M_RR
BETA = 20.0                      # 곧은 면이 이끝 쪽으로 누운 각(갈고리가 이골에서 빠져나가지 않게)
L_P = 52.0                       # 폴 길이(피벗 ~ 갈고리 끝)
AL_P = 23.0                      # 받침점 ~ 왼쪽 폴 핀
LOST = 0.35                      # 헛걸음(톱니 간격의 몫): 폴이 이골에 내려앉을 시간
HAND = 60.0                      # 받침점 ~ 손잡이 꼬치 구멍(18 mm 이상)

# 폴 모양(폴 좌표: 피벗이 원점, 끝이 (L, 0), +y 가 바퀴 쪽)
FH = 8.5                         # 갈고리 손가락 높이
BAR_T = 4.5                      # 막대 두께
P_HUB = 5.5                      # 피벗 허브 반지름
END_CH = 3.5                     # 막대 끝 바깥 모서리를 45° 로 깎은 양(두 폴이 앞뒤로 지나칠 때 평면에서도 비키게)
LUMP = (22.0, -80.0, 8.0)        # 왼쪽 폴의 무게 혹: 피벗에서 22 mm, 폴 방향에서 시계로 80°(바퀴 반대쪽), 반지름 8
# 바퀴 틀(바퀴 판, 틀)
HUB_W = 11.0
WIN = (11.0, 33.5)
SPOKE = 7.0
FR_W = 11.0                      # 틀 다리 폭
FR_FOOT = 30.0                   # 두 발이 바퀴 축에서 좌우로(E1, K1 구멍)
FR_FOOT_Y = -40.0                # 발 높이(바퀴 중심 기준): 구멍 줄 1
LV_W = 12.0
PAD_R = 8.0

# ═════════════════ 앞뒤(z) 쌓기 ═════════════════
Z_R0 = (0.0, 2.0)                # 바퀴 축 뒤 고리
Z_WH = (2.0, 10.5)               # 톱니 바퀴(두 폴 판 + 사이 틈을 다 덮는 두께)
Z_R1 = (10.5, 12.5)              # 바퀴 앞 고리
Z_FR = (12.5, 16.5)              # 틀 판
Z_R2 = (16.5, 18.5)              # 틀 앞 고리(바퀴 축)
Z_AB = (12.5, 21.0)              # 틀 꼭대기 돋을(받침점 꼬치가 7.5 mm 물려요)
AB_R = 9.0
Z_LV = (21.5, 25.5)              # 레버 판(돋을 앞면에서 0.5 띄움)
Z_R3 = (25.5, 27.5)              # 받침점 앞 고리
Z_PAD1 = 30.5                    # 손잡이 돋을 앞끝
PAD_DEPTH = 8.0                  # 손잡이 꼬치가 물리는 길이
Z_PR = [(1.0, 3.0), (3.0, 7.0)]  # 폴 핀 뒤 고리(왼쪽: 얇은 고리 2, 오른쪽: 두꺼운 고리 4). 뒤판 앞면과 1 mm 띄움
Z_PW = [(3.0, 6.5), (7.0, 10.5)] # 폴 판(바퀴 판 안, 두 폴이 서로 지나가도록 앞뒤로 나누고 사이를 0.5 띄움)
Z_PB = (None, 21.2)              # 폴 허브 목: 판 앞면 ~ 레버 뒷면에서 0.3 앞
HUB_B = 5.2                      # 허브 목 반지름(판 허브보다 0.3 가늘게: 옆면이 겹치지 않게)
SK_PIN = [(30, Z_PR[0][0]), (30, Z_PR[1][0])]   # 폴 핀 꼬치(길이, 뒤끝 z)
SK_W = (30, 24.0)                # 바퀴 축 꼬치(길이, 앞끝 z)
SK_FT = (25, 19.0)               # 틀 발 꼬치
SK_F = (15, 13.5)                # 받침점 꼬치(길이, 뒤끝 z) → 앞끝 28.5, 돋을에 꽂음
SK_H = (30, Z_LV[0] + 1.0)       # 손잡이 꼬치(길이, 뒤끝 z) → 앞끝 52.5
SKEWERS = [
    dict(len=SK_W[0], count=1, use="톱니 바퀴 축", at=[HOLE_W]),
    dict(len=SK_FT[0], count=2, use="틀의 두 발", at=[HOLE_L, HOLE_R]),
    dict(len=SK_PIN[0][0], count=2, use="폴 핀 둘(레버에 끼워요)", at=[]),
    dict(len=SK_F[0], count=1, use="레버 받침점(틀 꼭대기 돋을 구멍에 꽂아요)", at=[]),
    dict(len=SK_H[0], count=1, use="손잡이(레버 돋을에 꽂아요)", at=[]),
]
RINGS = {2: 5, 4: 1}             # 2 mm: 바퀴 축 3, 받침점 1, 왼쪽 폴 뒤 1 / 4 mm: 오른쪽 폴 뒤 1
PAWL_NM = ("왼쪽 폴", "오른쪽 폴")
BUY = []
G_ACC = 9.81e-3                  # N/g
RHO_PLA = 1.24e-3                # g/mm³
FILL = 0.55
MU = 0.3


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def pol(r, deg):
    return (r * math.cos(deg * DEG), r * math.sin(deg * DEG))


def circ(r, x=0.0, y=0.0, n=64):
    return Point(x, y).buffer(r, n)


def cyl(x, y, z0, z1, r, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return cyl(x, y, z0, z1, K.SKEWER_D / 2, 32)


def _ring(x, y, z0, t=2.0):
    return cyl(x, y, z0, z0 + t, K.RING_OD / 2, 48) - cyl(x, y, z0 - 1, z0 + t + 1, K.RING_D / 2, 48)


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def at(g, deg, xy):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), *xy)


def rot_about(m, c, deg):
    return m.translate((-c[0], -c[1], 0.0)).rotate((0.0, 0.0, deg)).translate((c[0], c[1], 0.0))


# ═════════════════ 레버 풀이(바퀴 중심 기준 2D) ═════════════════
def _meet(r1, c2, r2):
    d = math.hypot(*c2)
    base = math.atan2(c2[1], c2[0])
    cs = max(-1.0, min(1.0, (d * d + r1 * r1 - r2 * r2) / (2 * d * r1)))
    a = base + math.acos(cs)
    return (r1 * math.cos(a), r1 * math.sin(a))


def _tip(p, L, rho=None):
    t = _meet(RR if rho is None else rho, p, L)
    return math.atan2(t[1], t[0])


def _pins(phi, al, ar):
    c, s = math.cos(phi), math.sin(phi)
    return (-al * c, HH - al * s), (ar * c, HH + ar * s)


def _bis(f, lo, hi, n=70):
    fa = f(lo)
    for _ in range(n):
        m = (lo + hi) / 2
        if f(m) * fa > 0:
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


@lru_cache(None)
def solved():
    """한 왕복에 톱니 2개 + 두 폴의 위상(헛걸음 LOST)을 만족하는 오른쪽 폴 핀 자리 AR 과 레버 진폭 AMP(rad)"""
    def spans(ar, amp):
        a, b = _pins(amp, AL_P, ar), _pins(-amp, AL_P, ar)
        d1 = _tip(a[0], L_P) - _tip(b[0], L_P)
        d2 = _tip(b[1], L_P) - _tip(a[1], L_P)
        return d1 / (PA * DEG), d2 / (PA * DEG), a, b

    def amp_of(ar):
        return _bis(lambda am: sum(spans(ar, am)[:2]) - (M_STEP + 2 * LOST), math.radians(4), math.radians(45))

    def res(ar):
        am = amp_of(ar)
        d1, d2, a, b = spans(ar, am)
        ph = (_tip(a[0], L_P) - _tip(a[1], L_P)) / (PA * DEG) - LOST
        return ph - round(ph)

    prev = None
    for ar in np.arange(15.0, 30.0, 0.1):
        r = res(ar)
        if prev is not None and prev[1] * r < 0 and abs(r - prev[1]) < 0.3:
            ars = _bis(res, prev[0], ar, 60)
            am = amp_of(ars)
            d1, d2, _, _ = spans(ars, am)
            return dict(AR=ars, AMP=am, d1=d1, d2=d2)
        prev = (ar, r)
    raise RuntimeError("레버 풀이 실패")


def AR_P():
    return solved()["AR"]


def AMP():
    return solved()["AMP"]


# ═════════════════ 2D 모양 ═════════════════
@lru_cache(None)
def wheel_outline():
    """톱니 바퀴 바깥 윤곽(바퀴 중심 원점). 곧은 면 아래 이뿌리 모서리는 반지름 RR, 이끝은 BETA 만큼 반시계로 누움.
    반시계로 가며 이뿌리에서 비스듬한 등이 올라가 이끝, 거기서 곧은 면이 이뿌리 모서리로 내려와요. 바퀴는 시계 방향으로 끌려요."""
    h = RT - RR
    out = []
    for k in range(NT):
        a0 = k * PA
        c = np.array(pol(RR, a0))
        rh = np.array([math.cos(a0 * DEG), math.sin(a0 * DEG)])
        th = np.array([-math.sin(a0 * DEG), math.cos(a0 * DEG)])
        t = c + h * (rh + math.tan(BETA * DEG) * th)
        out += [tuple(t), tuple(c)]
    return Polygon(out).buffer(0)


@lru_cache(None)
def wheel_plan():
    wins = []
    ring = circ(WIN[1], n=96).difference(circ(WIN[0], n=96))
    sp = unary_union([affinity.rotate(box(-SPOKE / 2, -WIN[1] - 2, SPOKE / 2, WIN[1] + 2), 45 + 90 * k, origin=(0, 0)) for k in range(2)])
    wins = ring.difference(sp)
    return wheel_outline().difference(wins).difference(K.turn_hole()).buffer(0)


@lru_cache(None)
def pawl_solid2d(i=0):
    """폴 윤곽(구멍 없음). 피벗 원점, 끝 (L, 0), +y 가 바퀴 쪽. 막대는 바퀴 반대쪽(−y), 갈고리 손가락이 막대에서 바퀴 쪽으로 내려와요.
    막대 끝 바깥 모서리는 END_CH 만큼 45° 로 깎아요. 왼쪽 폴(i = 0)에는 바퀴 반대쪽으로 무게 혹을 달아요."""
    L = L_P
    ta, tb = math.tan(BETA * DEG), math.tan(45 * DEG)
    a_top = (L + FH * ta, -FH)
    b_top = (L + FH * tb, -FH)
    finger = Polygon([(L, 0), b_top, a_top])
    u0 = (4.0, -3.0)
    xb, yb = b_top[0], -FH - BAR_T
    bar = Polygon([u0, a_top, b_top, (xb, yb + END_CH), (xb - END_CH, yb), (4.0, -3.0 - BAR_T - 1.0)])
    parts = [circ(P_HUB, n=48), bar, finger]
    if i == 0:
        d, a, r = LUMP
        parts.append(LineString([(0.0, 0.0), pol(d, a)]).buffer(r, 32))
    return unary_union(parts).buffer(0)


def pawl_plan(i=0):
    return pawl_solid2d(i).difference(K.turn_hole()).buffer(0)


def lever_plan():
    """레버(받침점 원점, 각 0 = 수평, 손잡이가 +x)"""
    ar = AR_P()
    bar = K.stadium((-AL_P, 0.0), (HAND, 0.0), LV_W)
    pad = circ(PAD_R, HAND, 0.0)
    g = unary_union([bar, pad, circ(LV_W / 2 + 1.0, 0.0, 0.0), circ(LV_W / 2, ar, 0.0)])
    return g.difference(K.turn_hole()).difference(K.fit_hole(-AL_P, 0.0)).difference(K.fit_hole(ar, 0.0)).difference(K.fit_hole(HAND, 0.0)).buffer(0)


def frame_plan():
    """틀 판(조립 좌표, mm): 꼭대기(받침점 돋을) + 가로대(바퀴 축) + 두 다리 끝의 발(꼬치 구멍). 바퀴 축·두 발은 꼬치에 꼭 낌"""
    top = (FX, FY)
    ax = (OX, OY)
    feet = [(OX - FR_FOOT, OY + FR_FOOT_Y), (OX + FR_FOOT, OY + FR_FOOT_Y)]
    legs = [K.stadium(top, ft, FR_W) for ft in feet]
    t = (FY - OY) / (FY - (OY + FR_FOOT_Y))
    xl = FR_FOOT * t
    bar = K.stadium((OX - xl, OY), (OX + xl, OY), 9.0)
    g = unary_union(legs + [bar, circ(AB_R, *top), circ(9.0, *ax)] + [circ(8.0, *ft) for ft in feet])
    for p in [ax] + feet:
        g = g.difference(K.fit_hole(*p))
    return g.buffer(0)


def frame_solid():
    m = K.prism(frame_plan(), *Z_FR)
    boss = K.prism(circ(AB_R - 1.0, FX, FY), Z_FR[0] + 1.0, Z_AB[1])
    return (m + boss) - K.prism(K.fit_hole(FX, FY), SK_F[1], Z_AB[1] + 1.0)


# ═════════════════ 입체 ═════════════════
def wheel_asm():
    return K.prism(wheel_plan(), *Z_WH)


def wheel_solid(w):
    return wheel_asm().translate((0, 0, 0)).rotate((0, 0, -w)).translate((OX, OY, 0.0))


@lru_cache(None)
def pawl_asm(i):
    z0, z1 = Z_PW[i]
    neck = K.prism(circ(HUB_B, n=48).difference(K.turn_hole()), z1 - 0.01, Z_PB[1])
    return K.prism(pawl_plan(i), z0, z1) + neck


def pawl_solid(i, piv, psi):
    return pawl_asm(i).rotate((0, 0, psi)).translate((piv[0] + OX, piv[1] + OY, 0.0))


def lever_asm():
    m = K.prism(lever_plan(), *Z_LV)
    pad = K.prism(circ(PAD_R, HAND, 0.0).difference(K.fit_hole(HAND, 0.0)), Z_LV[1] - 0.01, Z_PAD1)
    pad = pad + K.prism(circ(PAD_R, HAND, 0.0), Z_LV[0], Z_LV[0] + 1.0) - K.prism(K.fit_hole(HAND, 0.0), Z_LV[0] + 1.0, Z_PAD1 + 1.0)
    return (m + pad) - K.prism(K.fit_hole(HAND, 0.0), Z_LV[0] + 1.0, Z_PAD1 + 1.0)


@lru_cache(None)
def lever_cached():
    return lever_asm()


def lever_solid(phi):
    return rot_about(lever_cached().translate((FX, FY, 0.0)), (FX, FY), phi / DEG)


def pin_pos(i, phi):
    ar = AR_P()
    c, s = math.cos(phi), math.sin(phi)
    return (FX - AL_P * c, FY - AL_P * s) if i == 0 else (FX + ar * c, FY + ar * s)


def pin_skewer(i, phi):
    p = pin_pos(i, phi)
    return _sk(p[0], p[1], SK_PIN[i][1], SK_PIN[i][1] + SK_PIN[i][0])


def pin_ring(i, phi):
    p = pin_pos(i, phi)
    return _ring(p[0], p[1], Z_PR[i][0], Z_PR[i][1] - Z_PR[i][0])


def hand_xy(phi):
    return (FX + HAND * math.cos(phi), FY + HAND * math.sin(phi))


def hand_skewer(phi):
    p = hand_xy(phi)
    return _sk(p[0], p[1], SK_H[1], SK_H[1] + SK_H[0])


def wheel_print():
    return _place(wheel_asm())


def pawl1_print():
    return _place(pawl_asm(0))


def pawl2_print():
    return _place(pawl_asm(1))


def lever_print():
    return _place(lever_asm())


def frame_print():
    return _place(frame_solid())


PARTS = [
    dict(file="078-wheel.stl", label="톱니 바퀴(톱니 28개)", count=1, make=wheel_print, pose="납작하게 눕혀 뽑아요(서포트 없음)"),
    dict(file="078-frame.stl", label="틀(바퀴 축과 레버 받침점을 잡아요)", count=1, make=frame_print, pose="납작하게 눕혀 뽑아요"),
    dict(file="078-lever.stl", label="레버(손잡이 돋을 달림)", count=1, make=lever_print, pose="뒤판 쪽 평평한 면을 바닥에 놓고 돋을이 위로 오게 뽑아요"),
    dict(file="078-pawl1.stl", label="왼쪽 폴(무게 혹이 달리고 허브 목이 긴 것)", count=1, make=pawl1_print, pose="평평한 판을 바닥에 놓고 허브 목이 위로 서게 뽑아요"),
    dict(file="078-pawl2.stl", label="오른쪽 폴(무게 혹이 없고 허브 목이 짧은 것)", count=1, make=pawl2_print, pose="평평한 판을 바닥에 놓고 허브 목이 위로 서게 뽑아요"),
]


# ═════════════════ 움직임 흉내(평면, 바퀴 중심 기준) ═════════════════
EPS = 2e-3


class Mech:
    """레버 각 phi 를 돌리며, 폴이 바퀴 윤곽에 실제로 닿는 대로 움직임을 푼다.
    폴: 제 무게로 바퀴 쪽(각이 커지는 쪽)으로 내려앉고, 바퀴 윤곽에 막히면 걸린 곳까지만 내려와요. 윤곽에 밀리면 들려요.
    바퀴: 폴 끝이 시계 방향으로 움직이다 곧은 면에 막히면 면을 밀어 시계 방향으로만 돌아요."""

    def __init__(self, off=None):
        off = off or {}
        self.ar = AR_P()
        self.O = off.get("O", (0.0, 0.0))
        self.Fo = off.get("F", (0.0, 0.0))
        self.Q = off.get("Q", [(0.0, 0.0), (0.0, 0.0)])
        self.w = 0.0
        self.psi = [0.0, 0.0]
        self.phi = 0.0
        self.pawls = [pawl_solid2d(0), pawl_solid2d(1)]
        self.wheel0 = wheel_outline()
        self.pmaxs = [-90.0 - math.degrees(math.atan2(p.centroid.y, p.centroid.x)) for p in self.pawls]   # 허브 목은 축 위라 방향을 안 바꿔요
        self.drag = off.get("drag", False)
        self.n = 0

    def pivots(self, phi):
        c, s = math.cos(phi), math.sin(phi)
        return [(self.Fo[0] - AL_P * c + self.Q[0][0], HH + self.Fo[1] - AL_P * s + self.Q[0][1]),
                (self.Fo[0] + self.ar * c + self.Q[1][0], HH + self.Fo[1] + self.ar * s + self.Q[1][1])]

    def wheel(self, w=None):
        g = affinity.rotate(self.wheel0, -(self.w if w is None else w), origin=(0, 0))
        return affinity.translate(g, *self.O)

    def pawl_at(self, piv, psi, i):
        return at(self.pawls[i], psi, piv)

    def ov(self, wh, piv, psi, i):
        self.n += 1
        return wh.intersection(self.pawl_at(piv, psi, i)).area

    def free(self, wh, piv, psi, i):
        return self.ov(wh, piv, psi, i) < EPS

    def tip_ang(self, piv, psi):
        t = (piv[0] + L_P * math.cos(psi * DEG) - self.O[0], piv[1] + L_P * math.sin(psi * DEG) - self.O[1])
        return math.degrees(math.atan2(t[1], t[0]))

    def settle(self, piv, psi, wh, i, step=0.05):
        if not self.free(wh, piv, psi, i):
            k = 0
            while not self.free(wh, piv, psi, i) and k < 3000:
                psi -= step
                k += 1
            return (None if k >= 3000 else psi)
        pm = self.pmaxs[i]
        while pm < psi - 180:
            pm += 360
        if psi >= pm:
            return psi
        if self.free(wh, piv, pm, i):
            return pm
        x = psi
        while x + 1.0 < pm and self.free(wh, piv, x + 1.0, i):
            x += 1.0
        lo, hi = x, min(pm, x + 1.0)
        for _ in range(14):
            m = (lo + hi) / 2
            if self.free(wh, piv, m, i):
                lo = m
            else:
                hi = m
        return lo

    def init(self, phi, drop=30.0):
        self.phi = phi
        piv = self.pivots(phi)
        wh = self.wheel()
        for i in (0, 1):
            t = _meet(RR, (piv[i][0] - self.O[0], piv[i][1] - self.O[1]), L_P)
            p0 = math.degrees(math.atan2(t[1] + self.O[1] - piv[i][1], t[0] + self.O[0] - piv[i][0])) - drop
            self.psi[i] = self.settle(piv[i], p0, wh, i)

    def step(self, phi):
        po, pn = self.pivots(self.phi), self.pivots(phi)
        info = dict(pull=[0.0, 0.0], jam=False, path=0.0, drop=[0.0, 0.0], back=0.0)
        wh = self.wheel()
        dd = [0.0, 0.0]
        for i in (0, 1):
            t0 = self.tip_ang(po[i], self.psi[i])
            t1 = self.tip_ang(pn[i], self.psi[i])
            d = (t1 - t0 + 180) % 360 - 180
            dd[i] = d
            if d < 0 and not self.free(wh, pn[i], self.psi[i], i):
                dw, ok = 0.0, False
                while dw < 4.0:
                    dw += 0.02
                    if self.free(self.wheel(self.w + dw), pn[i], self.psi[i], i):
                        ok = True
                        break
                if ok:
                    self.w += dw
                    wh = self.wheel()
                    info["pull"][i] += dw
        if self.drag and info["pull"][0] + info["pull"][1] == 0.0:
            # 가장 나쁜 경우: 물러나는 폴이 톱니 등과 미끄러지지 않고 붙어 바퀴를 제 끝이 간 만큼 거꾸로 끌어요. 다른 폴이 막는 데까지만.
            for i in (0, 1):
                if dd[i] > 0 and wh.distance(self.pawl_at(po[i], self.psi[i], i)) < 0.05:
                    j = 1 - i
                    dw = 0.0
                    while dw + 0.02 <= dd[i] and self.free(self.wheel(self.w - dw - 0.02), pn[j], self.psi[j], j):
                        dw += 0.02
                    self.w -= dw
                    info["back"] += dw
                    wh = self.wheel()
        for i in (0, 1):
            old = self.psi[i]
            psi = self.settle(pn[i], old, wh, i)
            if psi is None:
                info["jam"] = True
                psi = old
            if abs(psi - old) > 0.5:
                for q in range(1, 7):
                    info["path"] = max(info["path"], self.ov(wh, pn[i], old + (psi - old) * q / 7, i))
            info["drop"][i] = psi - old
            self.psi[i] = psi
        self.phi = phi
        return info


def simulate(off=None, ncyc=3, dphi=0.25, amp=None):
    m = Mech(off)
    amp = amp or AMP()
    m.init(amp)
    per = int(round(4 * amp / (dphi * DEG)))
    log = []
    for k in range(1, per * ncyc + 1):
        v = 2 * math.pi * k / per
        phi = amp * math.cos(v)
        inf = m.step(phi)
        log.append(dict(phi=phi, w=m.w, psi=list(m.psi), **inf))
    return m, log, per


@lru_cache(None)
def base_run():
    m, log, per = simulate(ncyc=3)
    return log, per


def last_cycle():
    log, per = base_run()
    return log[2 * per:3 * per], log[per:2 * per]


def sample_states():
    seg, _ = last_cycle()
    idx = set(range(0, len(seg), 7))
    drops = [i for i, r in enumerate(seg) if max(abs(r["drop"][0]), abs(r["drop"][1])) > 1.5]
    idx |= set(drops[:14])
    idx |= {max(range(len(seg)), key=lambda i: seg[i]["phi"]), min(range(len(seg)), key=lambda i: seg[i]["phi"])}
    return [seg[i] for i in sorted(idx)]


def rest_state():
    """레버가 수평(phi ≈ 0)으로 내려가는 중인 한 자세(그림용)"""
    seg, _ = last_cycle()
    best = min(range(1, len(seg)), key=lambda i: abs(seg[i]["phi"]) + (0 if seg[i]["phi"] < seg[i - 1]["phi"] else 9))
    return seg[best]


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="래칫(한쪽으로만 도는 톱니 장치)의 톱니 바퀴를, 레버에 매단 갈고리 폴(톱니를 걸어 당기는 갈고리)이 당겨서 시계 방향으로 돌려요. "
              "레버 한가운데가 받침점이라서, 손잡이를 내리면 왼쪽 폴이 올라가며 톱니를 당기고, 손잡이를 올리면 오른쪽 폴이 톱니를 당겨요. "
              "한쪽 폴이 당기는 동안 다른 폴은 톱니의 비스듬한 등을 타고 물러났다가 톱니 사이 골에 딸깍 떨어져요. 레버를 한 번 오르내리면 톱니 바퀴는 정확히 톱니 2개(25.7도)만큼 돌아요. "
              "77번은 바퀴 테 앞면의 핀을 폴이 밀어서 반시계로 돌렸고, 78번은 바퀴 둘레의 톱니를 폴이 당겨서 시계로 돌려요.",
    steps=[
        f"꼬치를 표대로 잘라요. {SK_W[0]} mm 4개(바퀴 축·폴 핀 둘·손잡이), {SK_FT[0]} mm 2개(틀 발 둘), {SK_F[0]} mm 1개(받침점)예요. 자른 끝은 사포로 다듬어요.",
        f"{HOLE_W} 구멍에 {SK_W[0]} mm 꼬치를 뒤에서 꼭 끼워 앞으로 {SK_W[1]:g} mm 나오게 해요. 얇은 고리 1개를 뒤판까지 밀어 넣고, 톱니 바퀴를 끼운 뒤, 얇은 고리 1개를 바퀴 앞에 끼워요. 톱니의 곧은 면이 시계 방향 쪽을 보게 해요.",
        f"{HOLE_L} 구멍과 {HOLE_R} 구멍에 {SK_FT[0]} mm 꼬치를 하나씩 꼭 끼워요. 틀의 구멍 셋(가로대 가운데는 {HOLE_W}, 두 발은 {HOLE_L}·{HOLE_R} 자리)을 세 꼬치에 한꺼번에 끼워 바퀴 앞 고리에 닿게 밀어요. {HOLE_W} 꼬치 앞에 얇은 고리 1개를 끼워요.",
        f"{SK_F[0]} mm 꼬치를 틀 꼭대기 돋을(볼록 솟은 곳)의 구멍에 앞에서 바닥까지 꽂아요(7 mm 넘게 물려요). 이 자리는 {HOLE_F} 구멍 앞이에요.",
        f"작업대에서 레버를 뒷면(손잡이 돋을이 없는 면)이 위로 오게 놓아요. 가운데 큰 구멍 옆의 두 구멍(손잡이 반대쪽 끝 구멍과, 받침점과 손잡이 사이 구멍)에 {SK_PIN[0][0]} mm 꼬치를 하나씩 꼭 끼워요. "
        f"손잡이 반대쪽 끝 꼬치는 레버 뒷면 위로 {Z_LV[0] - SK_PIN[0][1]:g} mm, 받침점과 손잡이 사이 꼬치는 {Z_LV[0] - SK_PIN[1][1]:g} mm 나오게 해요.",
        "손잡이 반대쪽 끝 꼬치에는 무게 혹(추 역할을 하는 둥근 덩어리)이 달린 왼쪽 폴을, 다른 꼬치에는 오른쪽 폴을 허브 목(폴에서 꼬치를 끼우는 굵은 목)이 레버 쪽으로 가게 끼워요.",
        "왼쪽 폴 위에는 얇은 고리, 오른쪽 폴 위에는 두꺼운 고리(4 mm)를 끼워 꼬치 끝과 맞춰요. 폴이 가볍게 돌아야 해요.",
        "레버를 뒤집어 가운데 구멍을 받침점 꼬치에 끼우고 틀 돋을 앞에 닿게 밀어요. 두 폴 끝이 톱니 바퀴 위에 얹혀요. 받침점 꼬치 앞에 얇은 고리 1개를 끼워요.",
        f"{SK_H[0]} mm 꼬치를 레버 손잡이 돋을 구멍에 앞에서 바닥까지 꽂아요(8 mm 물려요).",
        "손잡이를 위아래로 흔들어요. 한 번 오르내릴 때마다 톱니 바퀴가 톱니 2개씩 시계 방향으로 돌아요.",
    ],
    ask=["손잡이를 올릴 때와 내릴 때 어느 폴이 톱니를 당기나요? 한 번 오르내리면 톱니 바퀴는 몇 도 돌까요?",
         "당기지 않는 폴은 무엇을 하고 있나요? 폴 하나를 빼고 흔들면 어떻게 달라질까요?"],
    simplify=[
        f"받침점이 바퀴 중심 위 53.5 mm 였는데, 구멍 격자에 맞춰 {HH:.0f} mm({HOLE_W} 바퀴, {HOLE_F} 받침점)로 올렸어요. 그래서 레버가 흔들리는 폭(위아래로 각각 {AMP() / DEG:.1f}도, 모델은 21.2도)과 폴 길이({L_P:.0f} mm, 모델 36.2 mm)·폴 핀 자리({AL_P:.0f}·{AR_P():.1f} mm)를 다시 풀었어요. 한 왕복에 톱니 2개, 두 폴이 번갈아 당기는 원리는 같아요.",
        f"모델은 두 폴 길이가 아주 조금 달랐지만 여기서는 갈고리 길이가 같은 폴 2개로 했어요. 두 폴이 서로 지나가야 해서 왼쪽 폴은 톱니 두께의 뒤쪽, 오른쪽 폴은 앞쪽만 걸고(판 두께 {Z_PW[0][1] - Z_PW[0][0]:g} mm 씩, 사이 {Z_PW[1][0] - Z_PW[0][1]:g} mm), 그래서 톱니 바퀴를 모델보다 두껍게({Z_WH[1] - Z_WH[0]:g} mm) 했어요. "
        "출력한 폴은 꼬치 구멍 둘레에 살이 있어야 해서 허브가 모델보다 굵고, 폴 막대는 톱니 끝을 비켜 가게 갈고리 손가락이 모델보다 길어요. 막대 끝 바깥 모서리는 두 폴이 지나칠 때 서로 닿지 않게 깎았어요.",
        "왼쪽 폴은 거의 바로 아래로 매달려서 제 무게로 바퀴 쪽으로 기우는 힘이 약해요. 그래서 바퀴 반대쪽에 둥근 무게 혹을 달아 늘 톱니 쪽으로 기울게 했어요(모델에는 없어요).",
        "모델의 틀은 바닥에 서는 삼각 틀이에요. 여기서는 뒤판의 세 꼬치(바퀴 축과 두 발)에 꼭 끼운 얇은 삼각 판이에요. 받침점 꼬치는 뒤판에 닿지 않고 틀 꼭대기 돋을에만 꽂아서, 그 뒤로 오른쪽 폴의 막대가 지나가요.",
        f"곧은 면을 {BETA:.0f}도 눕혀(끝이 톱니 사이 골을 덮게) 갈고리가 그 골에서 빠져나가지 않게 했어요. 모델의 0.3 mm 짜리 걸림이 아니라 폴 무게와 이 모양으로 걸려요.",
        "폴은 모델처럼 제 무게로 톱니 위에 얹혀요. 폴 핀은 레버에 꼭 끼운 꼬치이고 폴이 그 둘레를 돌아요. 바퀴 축 뒤판 쪽 받침은 모델에 없지만 꼬치가 뒤판에 꼭 끼워져 있어요.",
    ],
    note="톱니 바퀴·폴·틀·레버 모두 납작하게 눕혀 뽑아요. 채움 20% 이상, 벽 3겹으로 해요. 톱니 끝은 얇으니 천천히 뽑고, 서포트는 쓰지 않아요. "
         "폴은 꼬치에서 가볍게 돌아야 해요. 뻑뻑하면 구멍을 사포 막대로 살짝 다듬어요.",
)


# ═════════════════ 자리(입체) ═════════════════
def statics():
    s = []
    s.append(("바퀴 꼬치", _sk(OX, OY, -K.BOARD_T, SK_W[1])))
    s.append(("바퀴 뒤 고리", _ring(OX, OY, Z_R0[0])))
    s.append(("바퀴 앞 고리", _ring(OX, OY, Z_R1[0])))
    s.append(("틀 앞 고리(바퀴 축)", _ring(OX, OY, Z_R2[0])))
    for nm in (HOLE_L, HOLE_R):
        hx, hy = K.hole(nm)
        s.append((f"틀 발 꼬치 {nm}", _sk(hx, hy, -K.BOARD_T, SK_FT[1])))
    s.append(("받침점 꼬치", _sk(FX, FY, SK_F[1], SK_F[1] + SK_F[0])))
    s.append(("받침점 앞 고리", _ring(FX, FY, Z_R3[0])))
    s.append(("틀", frame_solid()))
    hs = None
    for p in (K.hole(HOLE_W), K.hole(HOLE_L), K.hole(HOLE_R)):
        c = cyl(p[0], p[1], -K.BOARD_T - 1, 1, K.FIT_D / 2, 32)
        hs = c if hs is None else hs + c
    s.append(("뒤판", mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T)) - hs))
    s.append(("바닥판", mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))))
    return s


def movers(r):
    phi, w, ps = r["phi"], r["w"], r["psi"]
    return [("톱니 바퀴", wheel_solid(w)),
            ("왼쪽 폴", pawl_solid(0, pin_rel(0, phi), ps[0])),
            ("오른쪽 폴", pawl_solid(1, pin_rel(1, phi), ps[1])),
            ("레버", lever_solid(phi)),
            ("왼쪽 폴 핀", pin_skewer(0, phi)), ("오른쪽 폴 핀", pin_skewer(1, phi)),
            ("왼쪽 폴 핀 고리", pin_ring(0, phi)), ("오른쪽 폴 핀 고리", pin_ring(1, phi)),
            ("손잡이 꼬치", hand_skewer(phi))]


def pin_rel(i, phi):
    p = pin_pos(i, phi)
    return (p[0] - OX, p[1] - OY)


SAME = {frozenset(a) for a in [("레버", "왼쪽 폴 핀"), ("레버", "오른쪽 폴 핀"), ("레버", "손잡이 꼬치"),
                               ("왼쪽 폴 핀", "왼쪽 폴 핀 고리"), ("오른쪽 폴 핀", "오른쪽 폴 핀 고리")]}


def _bb_hit(a, b, pad=0.0):
    ba, bb = a.bounding_box(), b.bounding_box()
    return not (ba[3] < bb[0] - pad or bb[3] < ba[0] - pad or ba[4] < bb[1] - pad or bb[4] < ba[1] - pad or ba[5] < bb[2] - pad or bb[5] < ba[2] - pad)


def overlaps(states):
    st = statics()
    worst, bad, n = 0.0, [], 0
    for r in states:
        mv = movers(r)
        for i in range(len(mv)):
            for j in range(i + 1, len(mv)):
                if frozenset((mv[i][0], mv[j][0])) in SAME or not _bb_hit(mv[i][1], mv[j][1]):
                    continue
                v = vol(mv[i][1] ^ mv[j][1])
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {mv[j][0]}(레버 {r['phi'] / DEG:.1f}도) {v:.2f}")
            for sn, sm in st:
                if not _bb_hit(mv[i][1], sm):
                    continue
                v = vol(mv[i][1] ^ sm)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {sn}(레버 {r['phi'] / DEG:.1f}도) {v:.2f}")
    return bad, worst, n


# ═════════════════ 그림 ═════════════════
def _geo(r):
    phi, w, ps = r["phi"], r["w"], r["psi"]
    wh = affinity.translate(affinity.rotate(wheel_plan(), -w, origin=(0, 0)), OX, OY)
    wh_o = affinity.translate(affinity.rotate(wheel_outline(), -w, origin=(0, 0)), OX, OY)
    pw = [at(pawl_plan(i), ps[i], (pin_rel(i, phi)[0] + OX, pin_rel(i, phi)[1] + OY)) for i in (0, 1)]
    lv = at(lever_plan(), phi / DEG, (FX, FY))
    return wh, wh_o, pw, lv


def draw():
    C_ = K.D.C
    r0 = rest_state()
    wh, _, pw, lv = _geo(r0)
    fr = frame_plan()
    f = K.Fig(1000, 940)
    f.at(520, 880, 5.2)
    f.text(20, 28, f"{NO:03d} 폴 래칫 구동 변형 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리)", "h", "start", px=True)
    f.board(cols=("C", "O"), rows=(1, 14))
    f.printed(wh, 0.95)
    f.path(fr, "none", C_["part_s"], 1.0, 1.0, "5 3")
    for g in pw:
        f.printed(g, 0.95)
    f.printed(lv, 0.8)
    f.skewer_end(OX, OY, name=HOLE_W, dy=-12)
    f.skewer_end(FX, FY, name=HOLE_F, dy=-12)
    for i in (0, 1):
        p = pin_pos(i, r0["phi"])
        f.skewer_end(p[0], p[1], name="")
    hx, hy = hand_xy(r0["phi"])
    f.skewer_end(hx, hy, name="")
    f.arc_arrow(OX, OY, RT + 6, 100, 60)
    f.label(OX + RT * math.cos(-50 * DEG), OY + RT * math.sin(-50 * DEG), OX + RT + 6, OY - 44, "톱니 바퀴(톱니 28개)", "start")
    p0 = pin_pos(0, r0["phi"])
    p1 = pin_pos(1, r0["phi"])
    f.label(p0[0] - 4, p0[1] - 3, 50.0, FY + 34, "왼쪽 폴: 손잡이 내릴 때 당겨요", "start")
    f.label(p1[0] + 3, p1[1] + 3, 50.0, FY + 26, "오른쪽 폴: 손잡이 올릴 때 당겨요", "start")
    f.label(hx + 4, hy, hx + 14, hy - 18, "손잡이 꼬치(위아래로 흔들어요)", "start")
    f.label(OX - 16, OY - 40, OX - 30, OY - 56 + 14, "틀(점선)", "end")
    K.notes(f, 905, [
        "● 파란 글자 = 꼬치를 꽂는 구멍. 주황 빗금 = 출력 부품. 점선 = 바퀴 앞에 선 틀. 폴 핀·손잡이 꼬치는 레버에 끼워요.",
        f"● 바퀴 축 {HOLE_W} {SK_W[0]} mm, 틀 발 {HOLE_L}·{HOLE_R} {SK_FT[0]} mm 2개, 폴 핀 {SK_PIN[0][0]} mm 2개, 받침점 {SK_F[0]} mm(틀 돋을), 손잡이 {SK_H[0]} mm. 손잡이를 한 번 오르내리면 톱니 2개(25.7도).",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 폴 래칫 구동 변형 조립 그림")

    g = K.Fig(1000, 900)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 5가지(톱니 바퀴·틀·레버·왼쪽 폴·오른쪽 폴) + 꼬치 자르기 표", "h", "start", px=True)
    g.at(170, 240, 2.5)
    g.printed(wheel_plan(), 1.0)
    g.dimension(-RT, -RT - 6, RT, -RT - 6, f"지름 {2 * RT:.0f}", (0, 14))
    g.text(0, RT + 5, f"톱니 바퀴 1개 — 두께 {Z_WH[1] - Z_WH[0]:g}, 톱니 {NT}개", "s")
    g.at(560, 230, 2.4)
    g.printed(affinity.translate(frame_plan(), -OX, -OY), 1.0)
    g.text(0, -62, f"틀 1개 — 두께 {Z_FR[1] - Z_FR[0]:g}(돋을 {Z_AB[1] - Z_AB[0]:g}), 구멍 4개(모두 Ø{K.FIT_D:g} 꼭 끼움)", "s")
    g.at(110, 500, 2.2)
    g.printed(pawl_plan(0), 1.0)
    g.text(L_P / 2 + 6, 22, f"왼쪽 폴 — 갈고리 길이 {L_P:.0f}, 구멍 Ø{K.TURN_D:g}, 아래 둥근 살 = 무게 혹", "s")
    g.text(L_P / 2 + 6, 11, f"판 {Z_PW[0][1] - Z_PW[0][0]:g} + 허브 목 {Z_PB[1] - Z_PW[0][1]:.1f} mm(긴 목)", "s")
    g.at(110, 660, 2.2)
    g.printed(pawl_plan(1), 1.0)
    g.text(L_P / 2 + 6, 9, f"오른쪽 폴 — 판 {Z_PW[1][1] - Z_PW[1][0]:g} + 허브 목 {Z_PB[1] - Z_PW[1][1]:.1f} mm(짧은 목)", "s")
    g.at(560, 560, 2.2)
    g.printed(lever_plan(), 1.0)
    g.text(HAND / 2 - AL_P / 2, 18, f"레버 1개 — 받침점~손잡이 {HAND:.0f}, 두께 {Z_LV[1] - Z_LV[0]:.0f}(돋을 {Z_PAD1 - Z_LV[0]:.0f})", "s")
    g.text(-AL_P, -14, f"폴 핀 구멍 Ø{K.FIT_D:g}", "s")
    y0 = 720
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, [f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개, 두꺼운 것(4 mm) {RINGS[4]}개(공용 부품). 사서 쓰는 것은 없어요."])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 폴 래칫 구동 변형 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    r0 = rest_state()
    wh, _, pw, lv = _geo(r0)
    fr = frame_plan()
    hx, hy = hand_xy(r0["phi"])
    steps = [
        dict(cap=f"꼬치를 표대로 잘라요: {SK_W[0]} mm 4개, {SK_FT[0]} mm 2개, {SK_F[0]} mm 1개. 무대는 똑바로 세워요."),
        dict(cap=f"{HOLE_W} 에 {SK_W[0]} mm 꼬치(앞으로 {SK_W[1]:g} mm), 얇은 고리, 톱니 바퀴, 얇은 고리 차례로 끼워요.",
             new=[wh], sk=[HOLE_W],
             stack=[("뒤판", K.BOARD_T, "board"), ("고리2", 2, "ring"), ("바퀴", Z_WH[1] - Z_WH[0], "new"), ("고리2", 2, "ring")], stack_title="바퀴 축 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=f"{HOLE_L}·{HOLE_R} 에 {SK_FT[0]} mm 꼬치를 하나씩 끼우고, 틀의 구멍 셋을 세 꼬치에 한꺼번에 끼워요. {HOLE_W} 앞에 얇은 고리. {SK_F[0]} mm 꼬치는 틀 꼭대기 돋을에 꽂아요.",
             new=[fr], old=[wh], sk=[HOLE_L, HOLE_R], sk_old=[HOLE_W],
             stack=[("뒤판", K.BOARD_T, "board"), ("고리2", 2, "ring"), ("바퀴", Z_WH[1] - Z_WH[0], "old"), ("고리2", 2, "ring"), ("틀", Z_FR[1] - Z_FR[0], "new"), ("고리2", 2, "ring")], stack_title="바퀴 축 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="작업대에서 레버에 폴 핀 꼬치 2개를 꽂아 왼쪽 폴(얇은 고리)과 오른쪽 폴(두꺼운 고리)을 끼운 뒤, 레버를 받침점 꼬치에 끼워요. 폴 끝이 톱니 위에 얹혀요.",
             new=[lv] + pw, old=[wh, fr], sk_old=[HOLE_W, HOLE_F]),
        dict(cap=f"받침점 꼬치 앞에 얇은 고리를 끼우고, {SK_H[0]} mm 꼬치를 레버의 돋을 구멍에 꽂아 손잡이를 만들어요.",
             new=[circ(K.SKEWER_D / 2 + 0.4, hx, hy)], old=[wh, fr, lv] + pw, sk_old=[HOLE_W, HOLE_F],
             stack=[("틀 돋을", Z_AB[1] - Z_AB[0], "old"), ("레버", Z_LV[1] - Z_LV[0], "old"), ("고리2", 2, "ring")], stack_title="받침점 꼬치 옆모습(왼쪽이 뒤)"),
        dict(cap="손잡이를 위아래로 흔들어요. 한 번 오르내릴 때마다 톱니 바퀴가 톱니 2개씩 시계 방향으로 돌아요.",
             old=[wh, fr, lv] + pw, sk_old=[HOLE_W, HOLE_F],
             arrows=[(hx, hy + 6, hx, hy + 24), (hx + 8, hy - 6, hx + 8, hy - 24)], spin=[(OX, OY, RT + 6, 100, 60)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 폴 래칫 구동 변형 — 만드는 순서", steps,
                        cols=("C", "O"), rows=(1, 14), per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def _com_local(i=0):
    tm = K.to_mesh(pawl_asm(i))
    c = tm.center_mass
    return float(c[0]), float(c[1]), float(tm.volume)


def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수 Z = I / c 의 최솟값(굽히는 방향을 15° 씩 돌려 가며, 066 과 같음). 단위 mm³"""
    from shapely.geometry.polygon import orient
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        I = 0.0
        for p in getattr(r, "geoms", [r]):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    I += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, I / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def _stats(log, per):
    """마지막 바퀴(세 번째) 기록으로: 한 왕복에 돈 톱니, 폴마다 당긴 각"""
    seg = log[2 * per:3 * per]
    start = log[2 * per - 1]["w"]
    adv = (seg[-1]["w"] - start) / PA
    pulls = [sum(r["pull"][i] for r in seg) / PA for i in (0, 1)]
    return adv, pulls, any(r["jam"] for r in seg), max(r["path"] for r in seg)


def check():
    rows = []
    amp, sol = AMP(), solved()
    # 1. 자리
    names = [K.name_of(OX, OY), K.name_of(FX, FY)]
    rows.append(K.row("꼬치 자리가 뒤판 구멍 위", all(names),
                      f"바퀴 축 {HOLE_W}, 받침점 {HOLE_F}(바퀴 위 {HH:.0f} mm). 폴 핀·손잡이 꼬치는 레버에 끼워서 따라 움직여요. "
                      f"모델 자리에서 받침점이 {HH - M_APEX:.1f} mm 올라감"))
    # 2. 한 왕복에 톱니 2개
    log, per = base_run()
    adv, pulls, jam, path = _stats(log, per)
    adv_prev = (log[2 * per - 1]["w"] - log[per - 1]["w"]) / PA
    ok2 = abs(adv - M_STEP) < 0.02 and abs(adv_prev - M_STEP) < 0.02 and not jam and path < 0.05 and min(pulls) > 0.3
    rows.append(K.row("레버 한 왕복에 톱니 바퀴가 톱니 2개(25.7도) 돌고, 두 폴이 번갈아 당김", ok2,
                      f"실제 윤곽(바퀴 28개 톱니와 폴 갈고리)을 움직여 레버를 세 번 오르내려 본 결과: 둘째·셋째 왕복 {adv_prev:.3f}·{adv:.3f}개. "
                      f"왼쪽 폴이 {pulls[0]:.2f}개, 오른쪽 폴이 {pulls[1]:.2f}개씩 당겨요(모델 1.34·0.66개). 레버 ±{amp / DEG:.1f}도. 걸려 멈춘 때 {'있음' if jam else '없음'}, "
                      f"떨어지는 폴이 지나는 길에서 바퀴와 겹친 넓이 최대 {path:.3f} 제곱 mm"))
    # 3. 꼬치 놀음 ±0.3 mm
    play = (K.TURN_D - K.SKEWER_D) / 2 + 0.1
    offs = []
    for sx, sy in ((1, 1), (-1, -1), (1, -1), (-1, 1)):
        offs.append(dict(O=(sx * play, sy * play), F=(-sx * play, sy * play), Q=[(sx * play, -sy * play), (-sx * play, sy * play)]))
    offs.append(dict(O=(play, 0), F=(play, 0), Q=[(0, -play), (0, -play)]))
    offs.append(dict(O=(0, -play), F=(0, play), Q=[(play, play), (-play, -play)]))
    res3 = []
    for o in offs:
        m, lg, pr = simulate(o, ncyc=3, dphi=0.25)
        a, pl, jm, pa = _stats(lg, pr)
        res3.append((a, jm, pa, min(pl)))
    ok3 = all(abs(a - M_STEP) < 0.02 and not jm and pa < 0.05 and mp > 0.2 for a, jm, pa, mp in res3)
    rows.append(K.row(f"꼬치 놀음 ±{play:.1f} mm(바퀴 축·받침점·폴 핀이 제각각 비뚤어져도)에도 한 왕복에 톱니 2개", ok3,
                      f"{len(offs)}가지로 어긋나게 해서 다시 움직여 봄: 한 왕복에 돈 톱니 " + ", ".join(f"{a:.3f}" for a, _, _, _ in res3)
                      + f"개, 걸려 멈춤 {'있음' if any(j for _, j, _, _ in res3) else '없음'}, 가장 적게 당긴 폴 {min(p for _, _, _, p in res3):.2f}개"))
    # 4. 폴이 톱니에 실제로 얹힘(떠 있지 않음), 거꾸로 못 돎 — 흉내의 모든 자세를 거리로 다시 잼(흉내는 겹친 넓이로 풀었어요)
    seg, _ = last_cycle()
    m0 = Mech()
    n4, hang4, far4, dmax4, back_max = 0, 0, [], 0.0, 0.0
    for k, r in enumerate(seg):
        m0.w = r["w"]
        wh = m0.wheel()
        pv = m0.pivots(r["phi"])
        for i in (0, 1):
            n4 += 1
            if r["psi"][i] >= m0.pmaxs[i] - 0.3:
                hang4 += 1
            dist = wh.distance(m0.pawl_at(pv[i], r["psi"][i], i))
            dmax4 = max(dmax4, dist)
            if dist > 0.05:
                far4.append(f"{PAWL_NM[i]} 레버 {r['phi'] / DEG:.1f}도 {dist:.2f} mm")
        d = 0.0
        while d < 8.0 and all(m0.free(m0.wheel(r["w"] - d), pv[i], r["psi"][i], i) for i in (0, 1)):
            d += 0.05
        back_max = max(back_max, d)
    ok4 = not far4 and hang4 == 0 and back_max < PA
    rows.append(K.row("폴이 늘 톱니 윤곽에 얹혀 있고(떠 있지 않음), 바퀴를 거꾸로 돌리면 곧 폴에 걸림", ok4,
                      f"한 왕복 {len(seg)}자세 × 폴 2개 = {n4}번 모두, 폴과 톱니 윤곽 사이를 거리로 재면 가장 멀어도 {dmax4:.3f} mm(0.05 mm 넘게 뜬 곳 {len(far4)}번"
                      + (f": {'; '.join(far4[:3])}" if far4 else "") + f", 톱니에 안 닿고 그냥 매달린 자세 {hang4}번). "
                      f"바퀴를 거꾸로 돌려 보면 가장 멀리 {back_max:.1f}도(톱니 간격 {PA:.1f}도의 {back_max / PA:.2f}) 돌고 폴에 걸려요"))
    # 5. 폴 무게로 내려앉음(폴마다 따로, 무게 중심은 판 + 허브 목 입체로)
    txt5, ok5, ratios = [], True, []
    fr_arm = MU * K.TURN_D / 2                          # 폴 무게만큼 꼬치를 누를 때 마찰의 팔(063 과 같은 셈)
    for i in (0, 1):
        cx, cy, v_p = _com_local(i)
        m_p = v_p * RHO_PLA * FILL
        arms = []
        for r in seg:
            ang = r["psi"][i] * DEG
            arms.append(-(cx * math.cos(ang) - cy * math.sin(ang)))
        ratio = min(arms) / fr_arm
        ratios.append(ratio)
        ok5 &= min(arms) > 0 and ratio >= 10.0
        txt5.append(f"{PAWL_NM[i]} 약 {m_p:.1f} g, 무게 중심이 축보다 바퀴 쪽으로 늘 {min(arms):.1f}~{max(arms):.1f} mm 나가 있어 축 마찰의 {ratio:.1f}배")
    rows.append(K.row("폴이 제 무게로 톱니 쪽으로 내려앉음(모든 자세에서 축 마찰의 10배 이상)", ok5,
                      "; ".join(txt5) + f" (마찰 계수 {MU}, 폴 무게가 꼬치 구멍 반지름 {K.TURN_D / 2:.2f} mm 에 걸림). 왼쪽 폴은 거의 바로 아래로 매달려 무게 혹이 없으면 7배쯤이라 바퀴 반대쪽에 무게 혹을 달았어요"))
    # 6. 당기는 동안 갈고리가 이골에서 빠져나가지 않음(힘 방향이 마찰 원뿔 안)
    worst = -99.0
    n6 = 0
    mm = Mech()
    for r in seg:
        pv = mm.pivots(r["phi"])
        for i in (0, 1):
            if r["pull"][i] <= 0:
                continue
            ang = r["psi"][i] * DEG
            tip = (pv[i][0] + L_P * math.cos(ang), pv[i][1] + L_P * math.sin(ang))
            ax = (pv[i][0] - tip[0], pv[i][1] - tip[1])
            nrm = math.hypot(*ax)
            rad = (ax[0] * tip[0] + ax[1] * tip[1]) / (nrm * math.hypot(*tip))
            th = math.degrees(math.asin(max(-1, min(1, rad))))
            worst = max(worst, th - BETA)
            n6 += 1
    cone = math.degrees(math.atan(MU))
    rows.append(K.row("당길 때 갈고리가 이골에서 빠져나가지 않음(당기는 힘 방향이 누운 면과 마찰 원뿔 안)", n6 > 20 and worst < cone - 1.0,
                      f"당기는 {n6} 자세에서 폴 막대가 바퀴 둘레 접선에서 바깥으로 기운 각이 곧은 면의 눕힘({BETA:.0f}도)보다 가장 많이 {worst:.1f}도 더 기울어요. "
                      f"마찰 계수 {MU} 의 마찰 원뿔은 {cone:.1f}도라 여유 {cone - worst:.1f}도"))
    # 6b. 폴이 꼬치 위에서 기울 때(구멍 틈 ÷ 허브 길이): 톱니에 걸리는 두께, 두 폴이 서로 넘어가지 않음
    gap_z = Z_PW[1][0] - Z_PW[0][1]
    tilt = [(K.TURN_D - K.SKEWER_D) / (Z_PB[1] - Z_PW[i][0]) for i in (0, 1)]
    shift = [t * (L_P + FH * math.tan(BETA * DEG)) for t in tilt]          # 갈고리 끝이 앞뒤로 비키는 양
    keep = [(Z_PW[i][1] - Z_PW[i][0]) - max(0.0, shift[i] - ((Z_PW[0][0] - Z_WH[0]) if i == 0 else (Z_WH[1] - Z_PW[1][1]))) for i in (0, 1)]

    def pawl_cross(lg, per_):
        sg = lg[2 * per_:3 * per_]
        mc = Mech()
        dmin, need = 99.0, 0.0
        for r in sg:
            pv = mc.pivots(r["phi"])
            P = [mc.pawl_at(pv[i], r["psi"][i], i) for i in (0, 1)]
            dmin = min(dmin, P[0].distance(P[1]))
            I = P[0].intersection(P[1])
            for g in getattr(I, "geoms", [I]):
                if g.is_empty or g.geom_type != "Polygon":
                    continue
                for x, y in g.exterior.coords:
                    need = max(need, math.hypot(x - pv[0][0], y - pv[0][1]) * tilt[0] + math.hypot(x - pv[1][0], y - pv[1][1]) * tilt[1])
        return dmin, need
    d_nom, need_nom = pawl_cross(log, per)
    over = 1.25
    m_o, lg_o, per_o = simulate(None, ncyc=3, dphi=0.25, amp=AMP() * over)
    adv_o, pl_o, jam_o, path_o = _stats(lg_o, per_o)
    d_ov, need_ov = pawl_cross(lg_o, per_o)
    ok6b = min(keep) >= 0.5 * min(Z_PW[i][1] - Z_PW[i][0] for i in (0, 1)) and need_nom <= gap_z and need_ov <= gap_z and not jam_o and adv_o >= M_STEP - 0.02 and path_o < 0.05
    rows.append(K.row(f"폴이 꼬치에서 기울어도 톱니를 놓치지 않고, 두 폴이 서로 넘어가지 않음(손잡이를 ±{AMP() * over / DEG:.0f}도로 크게 흔들어도)", ok6b,
                      f"폴 구멍 틈 {K.TURN_D - K.SKEWER_D:.1f} mm 를 허브 길이(왼쪽 {Z_PB[1] - Z_PW[0][0]:.1f}, 오른쪽 {Z_PB[1] - Z_PW[1][0]:.1f} mm)로 나누면 가장 크게 {max(tilt) / DEG:.1f}도 기울어 "
                      f"갈고리 끝이 앞뒤로 {shift[0]:.1f}·{shift[1]:.1f} mm 비켜요. 그래도 톱니에 걸리는 두께 왼쪽 {keep[0]:.1f}, 오른쪽 {keep[1]:.1f} mm(판 {Z_PW[0][1] - Z_PW[0][0]:g}). "
                      f"두 폴은 앞뒤 {gap_z:g} mm 틈으로 나뉘고, 평면에서도 가장 가까울 때 {d_nom:.2f} mm(±{AMP() * over / DEG:.0f}도로 흔들 때 {d_ov:.2f} mm) 떨어져 기울어도 서로 못 닿아요"
                      + (f"(겹치는 곳에서 필요한 앞뒤 틈 {max(need_nom, need_ov):.2f} mm)" if max(need_nom, need_ov) > 0 else "")
                      + f". 크게 흔들어도 한 왕복에 톱니 {adv_o:.2f}개, 걸림 {'있음' if jam_o else '없음'}"))
    # 6c. 물러나는 폴이 톱니 등을 끌어 바퀴를 거꾸로 돌리려 할 때
    pulled = sum(1 for r in seg if r["pull"][0] + r["pull"][1] > 0)
    m_d, lg_d, per_d = simulate(dict(drag=True), ncyc=3, dphi=0.25)
    adv_d, pl_d, jam_d, path_d = _stats(lg_d, per_d)
    seg_d = lg_d[2 * per_d:3 * per_d]
    back_d = max(r["back"] for r in seg_d)
    back_sum = sum(r["back"] for r in seg_d)
    ok6c = abs(adv_d - M_STEP) < 0.02 and not jam_d and path_d < 0.05 and back_d < PA / 2
    rows.append(K.row("물러나는 폴이 톱니 등을 타며 바퀴를 거꾸로 끌어도 한 왕복에 톱니 2개(당기는 폴·다른 폴이 잡아 줌)", ok6c,
                      f"한 왕복 {len(seg)} 자세 가운데 {pulled} 자세에서는 다른 폴이 바퀴를 당기고 있어 끌려가지 않아요. 아무 폴도 당기지 않는 바뀜 순간에, "
                      f"물러나는 폴 끝이 톱니 등에 붙어 바퀴를 제 끝이 간 만큼 거꾸로 끈다고(가장 나쁜 경우) 다시 움직여 보면 한 번에 가장 많이 {back_d:.1f}도, 한 왕복에 모두 {back_sum:.1f}도 끌려가다 다른 폴에 걸려요. "
                      f"그래도 한 왕복에 톱니 {adv_d:.3f}개, 걸림 {'있음' if jam_d else '없음'}"))
    # 6d. 받침점: 손 힘을 15 mm 꼬치와 틀 돋을이 버팀
    F_h = 10.0
    F_f = F_h * (1.0 + HAND / AL_P)                         # 바퀴가 막혀 있을 때 받침점에 걸리는 힘(가장 나쁜 경우)
    z_lv = (Z_LV[0] + Z_LV[1]) / 2
    M_sk = F_f * (z_lv - Z_AB[1])
    Zs = math.pi * K.SKEWER_D ** 3 / 32
    secb = K.D.man_slice(frame_solid(), Z_FR[1] + 0.3)
    secb = [g for g in getattr(secb, "geoms", [secb]) if g.distance(Point(FX, FY)) < AB_R][0]
    Zb = _modulus(secb)
    M_b = F_f * (z_lv - Z_FR[1])
    ok6d = Z_AB[1] - SK_F[1] >= 7.0 and M_b / Zb < 12.0 and M_sk / Zs < 30.0
    rows.append(K.row("받침점 꼬치(틀 돋을에만 꽂음)와 돋을이 손 힘을 버팀", ok6d,
                      f"손잡이를 {F_h:g} N 으로 누르고 바퀴가 막혀 있다고 하면 받침점에 {F_f:.0f} N 이 걸려요. 받침점 꼬치는 돋을에 {Z_AB[1] - SK_F[1]:.1f} mm 꽂히고 레버는 돋을 앞 {z_lv - Z_AB[1]:.1f} mm 에 걸려 꼬치 굽힘 {M_sk / Zs:.1f} N/mm²(대나무는 100 넘게 견딤). "
                      f"돋을 뿌리(틀 판 앞면)를 잘라 재면 굽힘 {M_b / Zb:.2f} N/mm²(층 사이 기준 12 미만)"))
    # 7. 입체 겹침
    states = sample_states()
    bad, worst_v, n = overlaps(states)
    rows.append(K.row(f"한 왕복을 입체로 움직여 겹침 0({len(states)} 자세, 부품 쌍마다 따로)", not bad,
                      "; ".join(bad[:5]) if bad else f"{n}쌍 재어 겹친 부피 최대 {worst_v:.4f} 세제곱 mm(바퀴·폴·레버·꼬치·고리·틀·뒤판·바닥판)"))
    # 8. 꼬치가 구멍에 실제로 들어감
    hr = {}
    zm = lambda zz: (zz[0] + zz[1]) / 2
    hr["바퀴 축 구멍(도는)"] = (_hole_r(wheel_asm(), zm(Z_WH), (0.0, 0.0)), K.TURN_D / 2)
    hr["틀 바퀴 축 구멍(꼭 낌)"] = (_hole_r(frame_solid(), zm(Z_FR), (OX, OY)), K.FIT_D / 2)
    hr["틀 발 구멍(꼭 낌)"] = (_hole_r(frame_solid(), zm(Z_FR), (OX - FR_FOOT, OY + FR_FOOT_Y)), K.FIT_D / 2)
    hr["틀 받침점 돋을 구멍(꼭 낌)"] = (_hole_r(frame_solid(), Z_AB[1] - 1.0, (FX, FY)), K.FIT_D / 2)
    hr["레버 받침점 구멍(도는)"] = (_hole_r(lever_asm(), zm(Z_LV), (0.0, 0.0)), K.TURN_D / 2)
    hr["레버 폴 핀 구멍(꼭 낌)"] = (_hole_r(lever_asm(), zm(Z_LV), (-AL_P, 0.0)), K.FIT_D / 2)
    hr["레버 손잡이 구멍(꼭 낌, 바닥 1 mm)"] = (_hole_r(lever_asm(), zm(Z_LV), (HAND, 0.0)), K.FIT_D / 2)
    hr["왼쪽 폴 구멍(도는)"] = (_hole_r(pawl_asm(0), zm(Z_PW[0]), (0.0, 0.0)), K.TURN_D / 2)
    hr["오른쪽 폴 구멍(도는)"] = (_hole_r(pawl_asm(1), zm(Z_PW[1]), (0.0, 0.0)), K.TURN_D / 2)
    hr["폴 허브 목 구멍(도는)"] = (_hole_r(pawl_asm(1), (Z_PW[1][1] + Z_PB[1]) / 2, (0.0, 0.0)), K.TURN_D / 2)
    ok8 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hr.values())
    rows.append(K.row("꼬치가 구멍에 들어감(부품을 잘라 구멍 크기를 잼)", ok8,
                      ", ".join(f"{k} Ø{2 * a:.2f}" for k, (a, b) in hr.items()) + f" — 꼬치 Ø{K.SKEWER_D:g}"))
    # 9. 손잡이
    ys = [hand_xy(r["phi"])[1] for r in seg]
    y_low = min(ys) - K.SKEWER_D / 2
    hz1 = SK_H[1] + SK_H[0]
    depth = Z_PAD1 - (Z_LV[0] + 1.0)
    clr_pawl = min(math.hypot(hand_xy(r["phi"])[0] - (OX + pin_rel(i, r["phi"])[0]), hand_xy(r["phi"])[1] - (OY + pin_rel(i, r["phi"])[1])) for r in seg[::10] for i in (0, 1))
    ok9 = HAND >= 18 and hz1 <= 60 and y_low - K.BASE_TOP >= 12 and SK_H[1] >= 12 and depth >= 8 and abs(SK_H[1] - (Z_LV[0] + 1.0)) < 1e-9 and clr_pawl > 30
    rows.append(K.row("손잡이: 받침점에서 18 mm 이상, 8 mm 이상 물림, 가장 앞, 꼬치 끝 60 mm 이내, 손가락 자리", ok9,
                      f"손잡이 꼬치는 받침점에서 {HAND:.0f} mm, 돋을 구멍에 {depth:.0f} mm 물려요. 꼬치 {SK_H[0]} mm 가 z {SK_H[1]:g}~{hz1:g}(그 밖에 가장 앞으로 나온 것은 폴 핀 꼬치 끝 z {max(p[0] + p[1] for p in SK_PIN):g}). "
                      f"가장 낮을 때 바닥판 위 {y_low - K.BASE_TOP:.0f} mm, 뒤판 앞 {SK_H[1]:g} mm. 폴·틀과 {clr_pawl:.0f} mm 이상 떨어짐"))
    # 10. 앞뒤 쌓기
    ok10 = True
    txt = []
    chains = [("바퀴 축", [(Z_R0, "고리"), (Z_WH, "바퀴"), (Z_R1, "고리"), (Z_FR, "틀"), (Z_R2, "고리")], SK_W[1]),
              ("왼쪽 폴 핀", [(Z_PR[0], "고리"), (Z_PW[0], "폴 판")], SK_PIN[0][1] + SK_PIN[0][0]),
              ("오른쪽 폴 핀", [(Z_PR[1], "고리"), (Z_PW[1], "폴 판")], SK_PIN[1][1] + SK_PIN[1][0])]
    for nm, lst, zend in chains:
        for (a, _), (b, _) in zip(lst, lst[1:]):
            ok10 &= abs(b[0] - a[1]) < 1e-9
        txt.append(f"{nm}: " + " · ".join(f"{c} {a:g}~{b:g}" for (a, b), c in lst) + f", 꼬치 끝 {zend:g}")
    sf = SK_F[1] + SK_F[0]
    ok10 &= SK_W[1] - Z_R2[1] >= 1.0 and sf - Z_R3[1] >= 1.0 and all(p[1] + p[0] - Z_LV[1] >= 1.0 for p in SK_PIN) and all(p[1] <= Z_PR[k][0] + 1e-9 for k, p in enumerate(SK_PIN))
    ok10 &= Z_AB[1] <= Z_LV[0] and Z_LV[0] - Z_AB[1] <= 1.0 and Z_AB[1] - SK_F[1] >= 7.0 and abs(Z_R3[0] - Z_LV[1]) < 1e-9
    ok10 &= Z_PW[0][0] >= Z_WH[0] and Z_PW[1][1] <= Z_WH[1] and Z_PW[1][0] - Z_PW[0][1] >= 0.5 and 0.1 <= Z_LV[0] - Z_PB[1] <= 0.5
    ok10 &= min(Z_PR[0][0], Z_PR[1][0], SK_PIN[0][1], SK_PIN[1][1]) >= 1.0
    txt.append(f"받침점: 돋을 {Z_FR[0]:g}~{Z_AB[1]:g}(꼬치 {SK_F[1]:g}부터 {Z_AB[1] - SK_F[1]:.1f} mm 물림) · 레버 {Z_LV[0]:g}~{Z_LV[1]:g} · 고리 {Z_R3[0]:g}~{Z_R3[1]:g}, 꼬치 끝 {sf:g}")
    rows.append(K.row("앞뒤(z) 쌓기: 닿아야 할 것은 같은 높이, 꼬치가 앞 고리 앞으로 나옴, 움직이는 폴 핀·고리는 뒤판에서 1 mm 이상 떨어짐", ok10,
                      "; ".join(txt) + f"; 폴 판은 바퀴({Z_WH[0]:g}~{Z_WH[1]:g}) 안에서 왼쪽 폴 {Z_PW[0][0]:g}~{Z_PW[0][1]:g}, 오른쪽 폴 {Z_PW[1][0]:g}~{Z_PW[1][1]:g}(사이 {Z_PW[1][0] - Z_PW[0][1]:g})로 나눠 서로 지나가요. "
                      f"폴 핀 꼬치 뒤끝 {SK_PIN[0][1]:g}·{SK_PIN[1][1]:g} mm(뒤판 앞면에서). 폴 허브 목 끝 {Z_PB[1]:g} 과 레버 뒷면 {Z_LV[0]:g} 사이 {Z_LV[0] - Z_PB[1]:.1f}. 폴은 뒤의 고리와 앞의 레버 사이에 갇혀 빠지지 않아요"))
    # 11. 꼬치 길이
    ok11 = all(L % 5 == 0 for L in (SK_W[0], SK_FT[0], SK_F[0], SK_PIN[0][0], SK_PIN[1][0], SK_H[0])) and SK_W[0] == SK_W[1] + K.BOARD_T and SK_FT[0] == SK_FT[1] + K.BOARD_T \
        and max(SK_W[1], sf, hz1, SK_PIN[0][0], SK_PIN[1][1] + SK_PIN[1][0]) <= 60
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판 앞으로 60 mm 이내", ok11,
                      f"바퀴 축 {SK_W[0]}(앞 {SK_W[1]:g}), 틀 발 {SK_FT[0]}(앞 {SK_FT[1]:g}), 받침점 {SK_F[0]}(z {SK_F[1]:g}~{sf:g}), 폴 핀 {SK_PIN[0][0]}(왼쪽: z {SK_PIN[0][1]:g}~{SK_PIN[0][1] + SK_PIN[0][0]:g}, 오른쪽: z {SK_PIN[1][1]:g}~{SK_PIN[1][1] + SK_PIN[1][0]:g}), 손잡이 {SK_H[0]}(앞 끝 {hz1:g})"))
    # 12. 살 두께
    walls = {"톱니 바퀴": K.min_wall(wheel_plan()), "틀": K.min_wall(frame_plan()), "레버": K.min_wall(lever_plan()),
             "레버 돋을": K.min_wall(K.D.man_slice(lever_asm(), Z_LV[1] + 1.0)), "왼쪽 폴": K.min_wall(pawl_plan(0)), "오른쪽 폴": K.min_wall(pawl_plan(1))}
    walls = {k: v for k, v in walls.items() if v is not None}
    wmin = min(walls.values())
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-6, ", ".join(f"{k} {v:.1f}" for k, v in walls.items())
                      + f". 가장 얇은 곳: 폴 막대 {BAR_T:g}, 틀 다리 {FR_W:g}, 레버 {LV_W:g} 폭"))
    # 13. 서포트, 물샐틈, 크기
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        a = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        ok_ov &= a < 40.0
        rep.append(f"{p['file'][4:-4]} {a:.0f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 아래를 보는 가파른 면이 거의 없음)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s <= K.BED - 6 and abs(z) < 1e-6 for _, s, z in sizes), ", ".join(f"{n_} {s:.0f}" for n_, s, z in sizes) + " mm"))
    # 14. 무대 안
    lows, xs = [], []
    for r in states[::2]:
        for nm, mm_ in movers(r):
            bb = mm_.bounding_box()
            lows.append(bb[1])
            xs += [bb[0], bb[3]]
    fb = frame_solid().bounding_box()
    lows.append(fb[1])
    ztop = max(Z_PAD1, SK_H[1] + SK_H[0])
    rows.append(K.row("무대 안(바닥판 위·뒤판 안), 틀 발은 바닥판 위에 떠 있음", min(lows) > K.BASE_TOP + 0.2 and min(xs) > K.BOARD_X[0] and max(xs) < K.BOARD_X[1],
                      f"가장 낮은 것(틀 발)이 바닥판 위 {min(lows) - K.BASE_TOP:.1f} mm, 가로 {min(xs):.0f} ~ {max(xs):.0f}(뒤판 {K.BOARD_X[0]:.0f} ~ {K.BOARD_X[1]:.0f})"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    r0 = rest_state()
    phi, w, ps = r0["phi"], r0["w"], r0["psi"]
    return dict(
        turn=0,
        view=dict(az=-22, el=14, zoom=1.0),
        steps=[
            dict(text=f"무대를 세워 둬요. 꼬치를 표대로 잘라요({SK_W[0]} mm 4개, {SK_FT[0]} mm 2개, {SK_F[0]} mm 1개). 이번에는 래칫(한쪽으로만 도는 톱니 바퀴)을, 레버에 매단 폴(톱니를 걸어 당기는 갈고리) 두 개가 번갈아 당겨 돌려요.", add=[]),
            dict(text=f"{HOLE_W} 구멍에 {SK_W[0]} mm 꼬치를 뒤에서 꼭 끼워 앞으로 {SK_W[1]:g} mm 나오게 해요. 얇은 고리를 뒤판까지 밀어 넣고 톱니 바퀴를 끼운 뒤, 바퀴 앞에 얇은 고리를 끼워요.",
                 add=[dict(kind="skewer", len=SK_W[0], at=HOLE_W, solid=_sk(OX, OY, -K.BOARD_T, SK_W[1])),
                      dict(kind="ring", t=2, solid=_ring(OX, OY, Z_R0[0])),
                      dict(kind="print", file="078-wheel.stl", solid=wheel_solid(w)),
                      dict(kind="ring", t=2, solid=_ring(OX, OY, Z_R1[0]))]),
            dict(text=f"{HOLE_L}·{HOLE_R} 구멍에 {SK_FT[0]} mm 꼬치를 하나씩 꼭 끼우고, 틀의 구멍 셋을 {HOLE_W}·{HOLE_L}·{HOLE_R} 세 꼬치에 한꺼번에 끼워요. {HOLE_W} 꼬치 앞에 얇은 고리를 끼워요. {SK_F[0]} mm 꼬치는 틀 꼭대기 돋을 구멍에 앞에서 바닥까지 꽂아요.",
                 add=[dict(kind="skewer", len=SK_FT[0], at=HOLE_L, solid=_sk(*K.hole(HOLE_L), -K.BOARD_T, SK_FT[1])),
                      dict(kind="skewer", len=SK_FT[0], at=HOLE_R, solid=_sk(*K.hole(HOLE_R), -K.BOARD_T, SK_FT[1])),
                      dict(kind="print", file="078-frame.stl", solid=frame_solid()),
                      dict(kind="ring", t=2, solid=_ring(OX, OY, Z_R2[0])),
                      dict(kind="skewer", len=SK_F[0], at="틀 돋을", solid=_sk(FX, FY, SK_F[1], SK_F[1] + SK_F[0]))]),
            dict(text=f"작업대에서 레버의 두 폴 핀 구멍에 {SK_PIN[0][0]} mm 꼬치를 뒤에서 꼭 끼워요. 손잡이 반대쪽 끝 꼬치에는 무게 혹이 달린 왼쪽 폴과 얇은 고리를, 받침점과 손잡이 사이 꼬치에는 오른쪽 폴과 두꺼운 고리를 끼워요(허브 목이 레버 쪽). "
                      "이 레버를 받침점 꼬치에 끼워 틀 돋을 앞에 닿게 밀어요. 두 폴 끝이 톱니 위에 얹혀요.",
                 add=[dict(kind="print", file="078-lever.stl", solid=lever_solid(phi)),
                      dict(kind="skewer", len=SK_PIN[0][0], at="폴 핀", solid=pin_skewer(0, phi)),
                      dict(kind="skewer", len=SK_PIN[1][0], at="폴 핀", solid=pin_skewer(1, phi)),
                      dict(kind="print", file="078-pawl1.stl", solid=pawl_solid(0, pin_rel(0, phi), ps[0])),
                      dict(kind="print", file="078-pawl2.stl", solid=pawl_solid(1, pin_rel(1, phi), ps[1])),
                      dict(kind="ring", t=2, solid=pin_ring(0, phi)),
                      dict(kind="ring", t=4, solid=pin_ring(1, phi))]),
            dict(text=f"받침점 꼬치 앞에 얇은 고리를 끼워 레버가 빠지지 않게 해요. {SK_H[0]} mm 꼬치를 레버 손잡이 돋을 구멍에 바닥까지 꽂아요.",
                 add=[dict(kind="ring", t=2, solid=_ring(FX, FY, Z_R3[0])),
                      dict(kind="skewer", len=SK_H[0], at="손잡이", solid=hand_skewer(phi))]),
            dict(text="손잡이를 위아래로 흔들어요. 한 번 오르내릴 때마다 톱니 바퀴가 톱니 2개씩 시계 방향으로 돌아요. 폴이 번갈아 당기는 것을 봐요.", add=[]),
        ])
