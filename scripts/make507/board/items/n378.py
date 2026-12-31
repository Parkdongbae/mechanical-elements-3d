# 378 진자 톱 — 출력만으로 만들기
# 뒤판 위쪽 꼬치에 건 진자를 손으로 흔들면, 연결 막대가 톱을 좌우로 밀고 당겨 누운 통나무 위를 켜요.
# 톱은 긴 가로 홈 하나가 꼬치 둘에 걸려 있어 좌우로만 움직여요(원본의 가로대와 롤러 대신). 톱을 미는 것은 홈이 아니라 진자예요.
# 원본: src/mm507/models/m378.ts, 설계표 docs/mm507-sheets/378.md.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 진자 각 th 는 반시계가 +(추가 오른쪽).
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import checks_pinch as CP  # noqa: E402
import stroke_font as SF  # noqa: E402

NO = 378
NAME = "진자 톱"
MODEL = "m378"

# ═════════════════ 자리 ═════════════════
H_P, H_G1, H_G2 = "D15", "O8", "Q8"                     # 진자 축, 톱 안내 꼬치 둘
H_LOG = ["O1", "O2", "O3", "O4", "P4", "Q4", "R4", "R3", "R2", "R1"]                        # 통나무를 붙드는 꼬치
P0 = K.hole(H_P)                                        # (-70, 160)
G1, G2 = K.hole(H_G1), K.hole(H_G2)                     # (40, 90), (60, 90)
YS = G1[1]                                              # 톱 핀과 안내 꼬치의 높이 90
RC, RB = 71.0, 114.0                                    # 진자 축에서 연결 핀까지, 추(손잡이)까지
LL = 66.0                                               # 연결 막대(핀 사이)
AMP = 14.0                                              # 진자가 흔들리는 각(도)
XS0 = -4.0                                             # 진자가 곧을 때 톱 핀의 x

# ═════════════════ 앞뒤 ═════════════════
Z0, T = 0.4, 8.0
Z1 = Z0 + T                                             # 진자, 톱 앞면 8.4
ZL0, ZL1 = Z1 + 0.4, Z1 + 5.4                           # 연결 막대 8.8 ~ 13.8
ZPR = (ZL1 + 0.2, ZL1 + 2.2)                            # 연결 핀 고리 14 ~ 16
ZGR = (Z1 + 0.2, Z1 + 2.2)                              # 안내, 축 꼬치 고리 8.6 ~ 10.6
STOP_Z = Z0 + 5.0                                       # 홈 끝은 여기까지만 꼬치에 닿음(꼬치 뿌리에서 가깝게)
RELIEF = 2.0
PIN_FLOOR = 1.5                                         # 핀 막힌 구멍 바닥
SK_G, SK_PIN, SK_LOG = 20, 15, 15
Z_AX = (-K.BOARD_T, -K.BOARD_T + SK_G)                  # -6 ~ 14
Z_PIN = (Z0 + PIN_FLOOR, Z0 + PIN_FLOOR + SK_PIN)       # 1.9 ~ 16.9
Z_LOG = (-K.BOARD_T, -K.BOARD_T + SK_LOG)               # -6 ~ 9
LOG_T = 9.0
KNOB_R, KNOB_TOP = 6.0, 32.2

# ═════════════════ 진자 윤곽 ═════════════════
ROD_W = 16.0
BOSS_P = 9.0
BOB_Y0, BOB_Y1, BOB_HW0, BOB_HW1 = -125.0, -98.0, 15.0, 12.0
DISC_R, FAN_R = 26.0, 42.0                                           # 연결 핀을 가운데로 한 둥근 판(막대와 진자 사이에 손가락이 끼지 않게)

# ═════════════════ 톱(제 좌표: x 는 톱 핀에서, y 는 높이) ═════════════════
SAW_X0, SAW_X1 = -8.0, 96.0
SAW_Y0, SAW_Y1 = YS - 22.0, YS + 10.0
TOOTH_X0, TOOTH_N, TOOTH_P, TOOTH_H = 12.0, 10, 8.0, 4.0
TOOTH_Y = SAW_Y0 - TOOTH_H                              # 톱니 끝 64

# ═════════════════ 통나무 ═════════════════
LOG_X0, LOG_X1, LOG_CR = 35.0, 75.0, 12.0               # 통나무 끝면: 모서리를 크게 둥글린 꼴(켜진 윗면은 평평)
LOG_C = ((LOG_X0 + LOG_X1) / 2, 35.0)                   # 나이테 가운데
LOG_TOP = TOOTH_Y - 0.8                                 # 켜진 자리(평평한 윗면) 63.2
LW = 13.0                                               # 연결 막대 폭
PIN_EYE = 6.5

RINGS = {2: 5}
BUY = []
SKEWERS = [dict(len=SK_G, count=3, use="진자를 거는 축, 톱을 거는 꼬치 둘", at=[H_P, H_G1, H_G2]),
           dict(len=SK_LOG, count=len(H_LOG) + 2, use=f"통나무 붙들기 {len(H_LOG)}개, 연결 막대의 핀 2개", at=list(H_LOG))]


# ═════════════════ 자세 ═════════════════
def pin_c(th):
    a = math.radians(th)
    return (P0[0] + RC * math.sin(a), P0[1] - RC * math.cos(a))


def pin_s(th):
    c = pin_c(th)
    return (c[0] + math.sqrt(LL ** 2 - (YS - c[1]) ** 2), YS)


def link_deg(th):
    c, s = pin_c(th), pin_s(th)
    return math.degrees(math.atan2(s[1] - c[1], s[0] - c[0]))


def shift(th):
    return pin_s(th)[0] - XS0


D_LO, D_HI = shift(-AMP), shift(AMP)
SLOT_X0 = G1[0] - XS0 - D_HI - 0.3                      # 홈의 두 끝(꼬치 가운데가 닿는 자리, 제 좌표)
SLOT_X1 = G2[0] - XS0 - D_LO + 0.3


def stop_deg(sign):
    """홈 끝이 꼬치에 닿는 진자 각"""
    lo, hi = 0.0, 25.0
    for _ in range(40):
        m = (lo + hi) / 2
        s = shift(sign * m)
        ok = G1[0] - XS0 - s > SLOT_X0 if sign > 0 else G2[0] - XS0 - s < SLOT_X1
        lo, hi = (m, hi) if ok else (lo, m)
    return lo


# ═════════════════ 평면 윤곽 ═════════════════
def disc(c, r, n=64):
    return Point(*c).buffer(r, n // 4)


def bob_plan():
    return Polygon([(-BOB_HW0, BOB_Y0), (BOB_HW0, BOB_Y0), (BOB_HW1, BOB_Y1), (-BOB_HW1, BOB_Y1)]).buffer(-3.0).buffer(3.0, 16)


@lru_cache(None)
def pend_local():
    """진자(축이 원점, 아래로 곧게)"""
    return unary_union([box(-ROD_W / 2, BOB_Y1 - 4.0, ROD_W / 2, 0.0), disc((0, 0), BOSS_P), disc((0, -RC), DISC_R, 128), disc((0, -RC), FAN_R, 192).intersection(box(-ROD_W / 2, -200.0, 100.0, 0.0)), bob_plan()])


def saw_body():
    """톱 몸(홈 없이): 판, 양 끝 뿔, 아래 톱니"""
    plate = box(SAW_X0, SAW_Y0, SAW_X1, SAW_Y1).buffer(-3.0).buffer(3.0, 16)
    horns = [disc((x, SAW_Y1), 4.0) for x in (SAW_X0 + 4.0, SAW_X1 - 4.0)]
    teeth = [Polygon([(TOOTH_X0 + TOOTH_P * j, SAW_Y0 + 0.1), (TOOTH_X0 + TOOTH_P * j + TOOTH_P / 2, TOOTH_Y), (TOOTH_X0 + TOOTH_P * (j + 1), SAW_Y0 + 0.1)]) for j in range(TOOTH_N)]
    return unary_union([plate, *horns, *teeth])


def slot_plan():
    return LineString([(SLOT_X0, YS), (SLOT_X1, YS)]).buffer(K.TURN_D / 2, 32)


@lru_cache(None)
def saw_local():
    return saw_body().difference(slot_plan())


@lru_cache(None)
def link_local():
    """연결 막대(진자 쪽 핀이 원점, +x 쪽이 톱 핀)"""
    return LineString([(0.0, 0.0), (LL, 0.0)]).buffer(PIN_EYE, 32)


@lru_cache(None)
def log_plan():
    return box(LOG_X0, K.BASE_TOP, LOG_X1, LOG_TOP).buffer(-LOG_CR).buffer(LOG_CR, 32)


def rings_local():
    """통나무 끝면의 나이테 홈"""
    g = unary_union([disc(LOG_C, r + 0.45, 96).difference(disc(LOG_C, r - 0.45, 96)) for r in (4.0, 9.0)])
    return g.intersection(log_plan().buffer(-1.0)).difference(unary_union([disc(K.hole(h), K.FIT_D / 2 + 2.6) for h in H_LOG]))


def pend_plan(th):
    return affinity.translate(affinity.rotate(pend_local(), th, origin=(0, 0)), *P0)


def saw_plan(th):
    return affinity.translate(saw_local(), pin_s(th)[0], 0.0)


def link_plan(th):
    return affinity.translate(affinity.rotate(link_local(), link_deg(th), origin=(0, 0)), *pin_c(th))


def bob_at(th):
    a = math.radians(th)
    return (P0[0] + RB * math.sin(a), P0[1] - RB * math.cos(a))


# ═════════════════ 입체 ═════════════════
def cyl(d, z0, z1, x=0.0, y=0.0):
    return mf.Manifold.cylinder(float(z1 - z0), d / 2, d / 2, 48).translate((x, y, z0))


def stick(p, z0, z1):
    return cyl(K.SKEWER_D, z0, z1, *p)


def ring_at(p, z):
    g = Point(*p).buffer(K.RING_OD / 2, 64).difference(Point(*p).buffer(K.RING_D / 2, 64))
    return K.prism(g, *z)


@lru_cache(None)
def pend_local_solid():
    m = K.prism(pend_local(), Z0, Z1)
    m = m - K.prism(K.turn_hole(0.0, 0.0), 0.0, Z1 + 1.0) - K.prism(K.fit_hole(0.0, -RC), Z0 + PIN_FLOOR, Z1 + 1.0)
    return m + cyl(2 * KNOB_R, Z1 - 0.01, KNOB_TOP, 0.0, -RB)


def pend_solid(th):
    return pend_local_solid().rotate((0.0, 0.0, th)).translate((P0[0], P0[1], 0.0))


@lru_cache(None)
def saw_local_solid():
    m = K.prism(saw_local(), Z0, Z1) - K.prism(K.fit_hole(0.0, YS), Z0 + PIN_FLOOR, Z1 + 1.0)
    m = m - K.prism(LineString([(SLOT_X0 - RELIEF, YS), (SLOT_X1 + RELIEF, YS)]).buffer(K.TURN_D / 2, 32), STOP_Z, Z1 + 1.0)
    mark = unary_union([SF.text_shape(c, 7.0, x, SAW_Y0 + 3.0, anchor="middle", stroke=1.4) for c, x in (("<", 34.0), (">", 50.0))])
    return m if mark.is_empty else m - K.prism(mark, Z1 - 0.8, Z1 + 1.0)


def saw_solid(th):
    return saw_local_solid().translate((pin_s(th)[0], 0.0, 0.0))


@lru_cache(None)
def link_local_solid():
    m = K.prism(link_local(), ZL0, ZL1)
    return m - K.prism(unary_union([K.turn_hole(0.0, 0.0), K.turn_hole(LL, 0.0)]), 0.0, ZL1 + 1.0)


def link_solid(th):
    c = pin_c(th)
    return link_local_solid().rotate((0.0, 0.0, link_deg(th))).translate((c[0], c[1], 0.0))


@lru_cache(None)
def log_solid():
    m = K.prism(log_plan(), 0.0, LOG_T) - K.prism(unary_union([K.fit_hole(*K.hole(h)) for h in H_LOG]), -1.0, LOG_T + 1.0)
    return m - K.prism(rings_local(), LOG_T - 0.8, LOG_T + 1.0)


@lru_cache(None)
def board_solid():
    plate = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    return plate - K.prism(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()]), -10.0, 1.0)


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0))


def fixed_sticks():
    return {"축 꼬치": stick(P0, *Z_AX), "안내 꼬치 1": stick(G1, *Z_AX), "안내 꼬치 2": stick(G2, *Z_AX),
            **{f"통나무 꼬치 {h}": stick(K.hole(h), *Z_LOG) for h in H_LOG}}


@lru_cache(None)
def statics():
    return {"뒤판": board_solid() - K.prism(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), -K.BOARD_T - 1, 1.0),
            "바닥판": base_solid(), "통나무": log_solid(), **fixed_sticks(),
            "축 고리": ring_at(P0, ZGR), "안내 고리 1": ring_at(G1, ZGR), "안내 고리 2": ring_at(G2, ZGR)}


def movers(th):
    c, s = pin_c(th), pin_s(th)
    return {"진자": pend_solid(th), "톱": saw_solid(th), "연결 막대": link_solid(th),
            "진자 핀": stick(c, *Z_PIN), "톱 핀": stick(s, *Z_PIN), "진자 핀 고리": ring_at(c, ZPR), "톱 핀 고리": ring_at(s, ZPR)}


ASM = 0.0


# ═════════════════ 손 힘과 잠김 ═════════════════
def push_model(th, mu, sense, dev, load=1.0, saw_w=0.45, pend_w=0.40):
    """추의 손잡이를 sense(+1 오른쪽) 로, dev 도 비스듬히 미는 힘 N. 톱 끝의 1 뉴턴 짐, 톱 무게의 마찰, 진자 무게, 관절 마찰까지 가상 일로 셈"""
    rj = K.SKEWER_D / 2
    ds = (shift(th + 0.05) - shift(th - 0.05)) / math.radians(0.1)           # 톱이 가는 거리 / 진자 각
    phi = math.radians(link_deg(th))
    dphi = math.radians(link_deg(th + 0.05) - link_deg(th - 0.05)) / math.radians(0.1)
    d = shift(th)
    d1, d2 = G1[0] - XS0 - d, G2[0] - XS0 - d
    S = load + mu * saw_w
    for _ in range(30):                                                      # 연결 막대 방향 힘(수평 성분 S)
        V = S * abs(math.tan(phi))
        N = V * (abs(d1) + abs(d2)) / abs(d2 - d1)
        S = load + mu * (saw_w + N)
    Fl = S / math.cos(phi)
    grav = max(0.0, pend_w * 75.0 * math.sin(math.radians(th)) * sense)      # 가운데에서 멀어질 때만 무게를 이김
    F = 1.0
    for _ in range(30):
        piv = F + Fl + pend_w
        joints = mu * rj * (piv + Fl * abs(1.0 - dphi) + Fl * abs(dphi))
        arm = RB * math.cos(math.radians(dev))
        F = (S * abs(ds) + joints + grav) / arm
    return F


THS = tuple(float(v) for v in np.linspace(-AMP, AMP, 9))
DEVS = (-15.0, 0.0, 15.0)


def hand_table():
    out = {}
    for mu in (0.2, 0.3, 0.5):
        out[mu] = {f"{'오른쪽' if s > 0 else '왼쪽'}으로 {d:g}도": max(push_model(th, mu, s, d) for th in THS) for s in (-1, 1) for d in DEVS}
    return {"추 손잡이": out}


def lock_table():
    """톱: 연결 막대가 비스듬히 밀 때 두 안내 꼬치의 마찰이 미는 힘을 넘는 마찰 계수"""
    out = {}
    for th in (-AMP, -AMP / 2, AMP / 2, AMP):
        d = shift(th)
        d1, d2 = G1[0] - XS0 - d, G2[0] - XS0 - d
        t = abs(math.tan(math.radians(link_deg(th))))
        out[f"진자 {th:g}도"] = min(2.0, abs(d2 - d1) / max(t * (abs(d1) + abs(d2)), 1e-9))
    return {"톱": out}


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    d = lambda c, dia: fat(Point(*c).buffer(dia / 2, 24))                        # noqa: E731
    out = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
           "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
           "통나무": ("fix", fat(unary_union([log_plan(), *(Point(*K.hole(h)).buffer(K.SKEWER_D / 2, 24) for h in H_LOG)])), LOG_T),   # 속의 꼬치는 앞면과 같은 높이라 통나무와 한 몸
           "축 꼬치": ("fix", d(P0, K.SKEWER_D), Z_AX[1]), "축 고리": ("fix", d(P0, K.RING_OD), ZGR[1]),
           "안내 꼬치 1": ("fix", d(G1, K.SKEWER_D), Z_AX[1]), "안내 고리 1": ("fix", d(G1, K.RING_OD), ZGR[1]),
           "안내 꼬치 2": ("fix", d(G2, K.SKEWER_D), Z_AX[1]), "안내 고리 2": ("fix", d(G2, K.RING_OD), ZGR[1]),
           "진자": ("p", fat(pend_local()), Z1), "손잡이": ("p", d((0.0, -RB), 2 * KNOB_R), KNOB_TOP),
           "진자 핀": ("p", d((0.0, -RC), K.RING_OD), Z_PIN[1]),
           "톱": ("s", fat(saw_local()), Z1), "톱 핀": ("s", d((0.0, YS), K.RING_OD), Z_PIN[1]),
           "연결 막대": ("l", fat(link_local()), ZL1)}
    return out


def swing_path():
    def fn(th, e):
        return {"p": (th, P0), "s": (0.0, (pin_s(th)[0], 0.0)), "l": (link_deg(th), pin_c(th))}
    return X.Path("추를 좌우로 흔들기", fn, -AMP, AMP, "swing", hand=[("p", (0.0, -RB))], same="핀 자리와 막대 길이는 꼬치 사이라 윤곽 오차에 안 바뀜")


def pinch_plays():
    ends = lambda gx, gy: [(0.0, gx, 0.0), (0.0, -gx, 0.0), (0.0, 0.0, gy), (0.0, 0.0, -gy)]       # noqa: E731
    return {"p": ends(0.2, 0.2), "s": [(0.0, 0.0, 0.2), (0.0, 0.0, -0.2)], "l": ends(0.4, 0.4)}


def pinch_skip():
    own = "제 축(홈)에 끼운 꼬치와 고리"
    out = {frozenset(("진자", "축 꼬치")): own, frozenset(("진자", "축 고리")): own,
           frozenset(("톱", "안내 고리 1")): own, frozenset(("톱", "안내 고리 2")): own,
           frozenset(("연결 막대", "진자 핀")): own, frozenset(("연결 막대", "톱 핀")): own}
    return out


def pinch_solids(path, t, e):
    return [*statics().values(), *movers(min(max(t, -AMP), AMP)).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [swing_path()], plays=pinch_plays(), skip=pinch_skip(), rules=True, confirm=X.no_finger(pinch_solids))


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = f"20 mm 3개, 15 mm {len(H_LOG) + 2}개"
GUIDE = dict(
    principle="진자를 좌우로 흔들면 진자 가운데의 둥근 판에 걸린 연결 막대가 톱을 밀고 당겨요. 그래서 왔다 갔다 흔드는 움직임이 톱의 좌우 왕복이 되고, 톱니가 통나무 윗면을 긁으며 켜요. "
              "톱의 긴 홈은 톱이 좌우로만 가게 받쳐 줄 뿐이고, 톱을 움직이는 것은 진자예요. 진자 끝을 조금 움직이면 연결 핀은 그보다 덜 움직여서, 손힘보다 센 힘이 톱에 전해져요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라요. 자른 끝은 사포로 다듬어요. 뒤판을 바닥판 홈에 세워요.",
        f"통나무를 바닥판 위에 얹어 뒤판에 대고, 15 mm 꼬치 10개를 통나무 구멍을 지나 {', '.join(H_LOG)} 구멍에 꽂아요. 꼬치 끝이 통나무 앞면과 같아질 때까지 눌러요.",
        f"20 mm 꼬치 3개를 {H_P}, {H_G1}, {H_G2} 구멍에 꽂아 끝까지 눌러요. {H_P} 는 진자의 축이고 {H_G1}, {H_G2} 는 톱을 거는 꼬치예요.",
        "진자와 톱의 막힌 구멍에 15 mm 꼬치 2개를 바닥까지 꽂아요. 진자는 축 꼬치에 걸고, 톱은 긴 홈을 꼬치 둘에 걸어요. 축과 두 꼬치에 2 mm 고리를 3개 끼워 눌러요.",
        "연결 막대를 진자의 꼬치와 톱의 꼬치에 걸고, 두 꼬치 끝에 2 mm 고리 2개를 눌러요. 고리는 막대가 잘 돌 만큼만 눌러요.",
        "추의 손잡이를 잡고 좌우로 흔들어 봐요. 추가 오른쪽으로 가면 톱도 오른쪽으로, 왼쪽으로 가면 왼쪽으로 가는지, 톱니가 통나무 윗면을 따라 오가는지 봐요.",
    ],
    ask=["추를 끝에서 끝까지 한 번 흔들면 톱은 몇 mm 움직일까요? 연결 핀이 진자 축에서 더 멀면 톱의 움직임은 어떻게 될까요?",
         "톱을 거는 홈이 없다면 톱은 어떻게 움직일까요? 홈이 톱을 밀어 주는 걸까요?"],
    simplify=[
        "원본의 세발 틀, 위 가로대와 롤러, 도르래 두 개, 줄, 평형추는 뺐어요. 진자 축은 뒤판에 꽂은 꼬치가, 톱을 받치는 일은 가로 홈과 꼬치 둘이 대신해요.",
        "원본에서는 톱이 켜 들어가며 조금씩 내려가지만, 여기서는 톱 높이가 늘 같아요. 통나무는 켜진 자리까지만 남긴 모양이라 실제로 잘리지는 않아요.",
        f"원본의 진자 각 8도를 {AMP:g}도로, 톱이 오가는 거리를 {D_HI - D_LO:.0f} mm 로 키워 잘 보이게 했어요. 진자는 손으로 잡고 흔들어요. 손을 놓으면 마찰 때문에 오래 흔들리지 않아요.",
        "진자 가운데의 둥근 판은 원본에 없어요. 연결 막대와 진자 사이에 손가락이 끼지 않게 막아 주는 판이에요.",
        "톱이 홈 끝에 닿으면 진자가 더 가지 않아요. 세게 밀지 말고 가볍게 흔들어요.",
    ],
    note="모든 부품은 눕힌 채 뽑아요. 진자는 손잡이가 위로 서게, 톱과 진자는 막힌 구멍이 위를 보게 뽑아요. 톱이 뻑뻑하면 긴 홈 안쪽과 톱 뒷면을 사포로 살짝 다듬어요.",
)


# ═════════════════ 부품 ═════════════════
def flat_print(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02, 0.03):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


PARTS = [
    dict(file="378-pendulum.stl", label="진자(추와 손잡이 한 몸)", count=1, make=lambda: flat_print(pend_local_solid()), pose="눕힌 채 손잡이가 위로 서게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="378-saw.stl", label="톱(톱니와 긴 홈 한 몸)", count=1, make=lambda: flat_print(saw_local_solid()), pose="눕힌 채 글자가 위로 가게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="378-link.stl", label="연결 막대", count=1, make=lambda: flat_print(link_local_solid()), pose="눕힌 채 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="378-log.stl", label="통나무(나이테 새김)", count=1, make=lambda: flat_print(log_solid()), pose="평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이)"),
]


# ═════════════════ 검사 ═════════════════
def check():
    rows = X.Rows()
    Tx = GUIDE["steps"]
    hole_names = [H_P, H_G1, H_G2, *H_LOG]
    ths = [float(v) for v in np.linspace(-AMP, AMP, 27)]
    on = all(K.name_of(*K.hole(h)) == h for h in hole_names)
    log_wall = log_plan().exterior.distance(unary_union([Point(*K.hole(h)) for h in H_LOG])) - K.FIT_D / 2
    allb = [g.bounds for th in (-AMP, AMP) for g in (pend_plan(th), saw_plan(th), link_plan(th))] + [log_plan().bounds]
    ext = (min(q[0] for q in allb), min(q[1] for q in allb), max(q[2] for q in allb), max(q[3] for q in allb))
    inside = ext[0] >= K.BOARD_X[0] and ext[1] >= K.BASE_TOP - 0.01 and ext[2] <= K.BOARD_X[1] and ext[3] <= K.BOARD_Y[1]
    rows.add("자리: 꼬치가 뒤판 구멍 위, 통나무 구멍 둘레 살, 모두 뒤판 안", on and log_wall >= K.MIN_WALL and inside,
             f"구멍 {', '.join(hole_names)}. 통나무 둘레 살 {log_wall:.1f} mm. 가로 {ext[0]:.1f}에서 {ext[2]:.1f}, 세로 {ext[1]:.1f}에서 {ext[3]:.1f} mm")
    bottom = min(pend_plan(th).bounds[1] for th in ths)
    rows.add("진자의 가장 낮은 곳과 바닥판 윗면 사이 17 mm 이상(손가락이 낄 틈이 아님)", bottom - K.BASE_TOP >= 17.0, f"{bottom - K.BASE_TOP:.1f} mm")
    ln = max(abs(math.dist(pin_c(th), pin_s(th)) - LL) for th in ths)
    s = [shift(th) for th in ths]
    mono = all(b > a for a, b in zip(s, s[1:]))
    rows.add("요점: 진자가 흔들리면 연결 막대가 톱을 같은 쪽으로 밀고 당김", ln < 1e-9 and mono and D_HI - D_LO >= 30.0,
             f"진자 빼기 {AMP:g}도에서 {AMP:g}도, 톱 {D_LO:.1f}에서 {D_HI:.1f} mm(모두 {D_HI - D_LO:.1f} mm), 핀 사이 어긋남 {ln:.2g} mm, 연결 막대 기움 {max(abs(link_deg(th)) for th in ths):.1f}도")
    st_p, st_m = stop_deg(1), stop_deg(-1)
    in_slot = all(SLOT_X0 - 1e-9 <= G1[0] - pin_s(th)[0] and G2[0] - pin_s(th)[0] <= SLOT_X1 + 1e-9 for th in ths)
    rows.add("톱의 홈: 꼬치 둘이 흔드는 동안 홈 안에 있고, 바로 밖에서 홈 끝이 멈춰 줌", in_slot and AMP < min(st_p, st_m) < AMP + 1.0,
             f"홈 길이 {SLOT_X1 - SLOT_X0 + K.TURN_D:.1f} mm, 멈추는 진자 각 오른쪽 {st_p:.2f}도, 왼쪽 {st_m:.2f}도")
    lo = max(TOOTH_X0 + pin_s(th)[0] for th in ths)
    hi = min(TOOTH_X0 + TOOTH_P * TOOTH_N + pin_s(th)[0] for th in ths)
    lx0, lx1 = log_plan().intersection(box(-200, LOG_TOP - 0.01, 200, LOG_TOP + 1)).bounds[0::2]
    rows.add("톱니가 늘 통나무의 켜진 자리를 덮고, 톱니 끝이 윗면에서 1 mm 안", lo <= lx0 and hi >= lx1 and 0 < TOOTH_Y - LOG_TOP <= 1.0,
             f"켜진 자리 {lx0:.1f}에서 {lx1:.1f} mm, 어느 자세에서도 톱니가 {lo:.1f}에서 {hi:.1f} mm, 틈 {TOOTH_Y - LOG_TOP:.1f} mm")
    v, who, n = X.overlap(statics(), movers, [round(t, 3) for t in ths])
    rows.add("입체 겹침 0(진자·톱·연결 막대·통나무·꼬치·고리)", v <= X.TOL_V, f"{n}자세 겹침 최대 {v:.4f} 세제곱 mm{(' (' + who + ')') if v > 1e-6 else ''}")
    over = float((saw_solid(st_p + 0.6) ^ (fixed_sticks()["안내 꼬치 1"])).volume()), float((saw_solid(-st_m - 0.6) ^ (fixed_sticks()["안내 꼬치 2"])).volume())
    rows.add("멈춤: 홈 끝이 안내 꼬치에 닿음", min(over) > 0.5, f"멈춤 각을 0.6도 넘기면 막히는 부피 {over[0]:.1f}, {over[1]:.1f} 세제곱 mm")
    rows.add("스치는 짝의 틈: 진자와 톱은 뒤판에서, 연결 막대는 그 앞에서, 도는 구멍", Z0 >= 0.3 and ZL0 - Z1 >= 0.3 and ZGR[0] - Z1 >= 0.19 and (K.TURN_D - K.SKEWER_D) / 2 >= 0.2 - 1e-9,
             f"뒤판과 {Z0:g}, 막대와 {ZL0 - Z1:g}, 고리와 {ZGR[0] - Z1:.1f}, 구멍 한쪽 {(K.TURN_D - K.SKEWER_D) / 2:.2f} mm")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 뒤판, 바닥판, 통나무, 진자, 손잡이, 톱, 연결 막대, 꼬치와 고리")
    fg = (99.0, "")
    for th in ths[::2]:
        others = {**{k_: m for k_, m in movers(th).items() if k_ != "진자"}, **statics()}
        fg = min(fg, X.finger_gap(bob_at(th), KNOB_R, KNOB_TOP, others))
    rows.add(f"손잡이: 쥔 손가락(지름 16, 앞 끝에서 15 mm)이 다른 것과 {X.FING_NEED:.1f} mm 이상, 앞 끝 60 mm 이내", fg[0] >= X.FING_NEED and KNOB_TOP <= 60.0,
             f"가장 가까운 것 {fg[1] or '없음'} {fg[0]:.1f} mm, 손잡이 끝 높이 {KNOB_TOP:g} mm")
    rows.add(*X.hand_row(hand_table(), "손 힘(관절 마찰, 톱의 마찰, 진자 무게, 1 뉴턴 짐)"))
    rows.add(*X.lock_row(lock_table()))
    sk_w = math.pi * K.SKEWER_D ** 3 / 32
    z_axis = 10.0 * KNOB_TOP / sk_w                                       # 손잡이 앞 끝 10 N 이 모두 축 꼬치를 굽힘
    f_pin = X.HOLD * RB / RC                                              # 손잡이를 50 N 으로 밀며 톱이 멈춰 있을 때 연결 핀
    z_pin = f_pin * ((ZL0 + ZL1) / 2 - Z1) / sk_w
    z_guide = f_pin * (Z0 + STOP_Z) / 2 / sk_w                                 # 홈 끝을 꼬치 하나가 다 받음
    z_knob = X.HOLD * (KNOB_TOP - Z1) / (math.pi * (2 * KNOB_R) ** 3 / 32)

    def shell_z(w, t):
        """폭 w, 두께 t 직사각형 껍데기(벽 1.6, 위아래 1.2)의 w 방향 굽힘 단면 계수"""
        return (t * w ** 3 - max(t - 2 * X.SKIN, 0) * max(w - 2 * X.WALL, 0) ** 3) / (6 * w)

    def shell_flat(w, t):
        """같은 단면의 두께 방향 굽힘 단면 계수"""
        return (w * t ** 3 - max(w - 2 * X.WALL, 0) * max(t - 2 * X.SKIN, 0) ** 3) / (6 * t)
    def rod_stress(z):
        """추를 50 뉴턴으로 밀 때 진자 높이마다(1 mm 간격)의 가장 큰 굽힘. 연결 핀과 축이 받침"""
        worst = 0.0
        for r_ in np.arange(BOSS_P, RB - KNOB_R, 1.0):
            w = pend_local().intersection(LineString([(-60.0, -r_), (60.0, -r_)])).length
            M = X.HOLD * ((RB - r_) if r_ >= RC else (RB - RC) * r_ / RC)
            worst = max(worst, M / z(w, T))
        return worst
    z_rod_in, z_rod_out = rod_stress(shell_z), rod_stress(shell_flat)
    z_eye = f_pin / ((2 * PIN_EYE - K.TURN_D) * (ZL1 - ZL0))
    z_link = f_pin / (2 * PIN_EYE * (ZL1 - ZL0))
    z_end = f_pin / (2 * (SAW_Y1 - YS - K.TURN_D / 2) * T)
    rows.stress([("진자 축 꼬치(손잡이 앞 끝을 10 뉴턴으로 밂)", z_axis, X.LIM_SK), (f"연결 핀 꼬치({f_pin:.0f} 뉴턴)", z_pin, X.LIM_SK), (f"톱 안내 꼬치(홈 끝에서 {f_pin:.0f} 뉴턴)", z_guide, X.LIM_SK),
                 ("손잡이 뿌리(앞 끝을 50 뉴턴)", z_knob, X.LIM_X), ("진자를 옆으로 밀 때", z_rod_in, X.LIM_P), ("진자를 앞뒤로 밀 때", z_rod_out, X.LIM_P),
                 ("연결 막대 구멍 둘레 당김", z_eye, X.LIM_P), ("연결 막대 누름", z_link, X.LIM_P), ("톱 홈 끝 당김", z_end, X.LIM_P)],
                note=f"추를 50 뉴턴으로 밀 때 연결 핀에 {f_pin:.0f} 뉴턴")
    log_pegs = [K.hole(h) for h in H_LOG]
    top_pts = [(x, LOG_TOP, LOG_T) for x in np.linspace(lx0, lx1, 5)]
    side_pts = [(LOG_X0, 40.0, LOG_T), (LOG_X1, 40.0, LOG_T)]
    pull = X.anchor_pull(log_plan(), log_pegs, {"통나무 윗면": top_pts, "통나무 옆": side_pts})
    rows.pegs(pull, len(log_pegs))
    m0 = movers(0.0)
    fs = fixed_sticks()
    built = [statics()["뒤판"], base_solid()]
    up = (0.0, 0.0, 1.0)
    todo = [("통나무", log_solid(), up, 20.0), *[(f"통나무 꼬치 {h}", fs[f"통나무 꼬치 {h}"], up, 20.0) for h in H_LOG],
            *[(n_, fs[n_], up, 30.0) for n_ in ("축 꼬치", "안내 꼬치 1", "안내 꼬치 2")],
            ("진자와 핀", m0["진자"] + m0["진자 핀"], up, 20.0), ("톱과 핀", m0["톱"] + m0["톱 핀"], up, 20.0),
            *[(n_, statics()[n_], up, 15.0) for n_ in ("축 고리", "안내 고리 1", "안내 고리 2")],
            ("연결 막대", m0["연결 막대"], up, 15.0), ("진자 핀 고리", m0["진자 핀 고리"], up, 15.0), ("톱 핀 고리", m0["톱 핀 고리"], up, 15.0)]
    path = X.assembly(built, todo)
    bad = max(path, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음", bad[1] <= X.TOL_V, f"{len(path)}가지, 겹침 최대 {bad[1]:.4f} 세제곱 mm({bad[0]})")
    ctr = np.array([-10.0, YS, Z1])
    eye = tuple(ctr + 50.0 * (np.array([0.3, 2.1, 5.7]) - np.array([-0.15, 1.35, 0.3])))
    items = {
        "톱니와 통나무 윗면": lambda th: [(x, y, max(Z1, LOG_T) + 0.05) for x in np.linspace(lx0 + 2, lx1 - 2, 14) for y in (LOG_TOP - 1.0, TOOTH_Y + 2.5)],
        "진자 막대와 추": lambda th: [(P0[0] + r * math.sin(math.radians(th)), P0[1] - r * math.cos(math.radians(th)), Z1 + 0.05) for r in (15, 25, 40, 71, 96, 120)],
        "연결 막대": lambda th: [(*(np.array(pin_c(th)) + u * (np.array(pin_s(th)) - np.array(pin_c(th)))), ZL1 + 0.05) for u in np.linspace(0.15, 0.85, 8)],
        "톱 몸": lambda th: [(pin_s(th)[0] + x, y, Z1 + 0.05) for x in np.linspace(15, 90, 12) for y in (YS - 14.0, YS - 7.0)],
    }
    got = X.seen(items, lambda th: [*movers(th).values(), statics()["통나무"]], [float(v) for v in np.linspace(-AMP, AMP, 5)], eye)
    X.seen_row(rows, got)
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 외팔 40 mm 이내, 고리 개수", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and Z_PIN[1] >= ZPR[1] and Z_AX[1] >= ZGR[1]
             and Z_LOG[1] <= LOG_T and RINGS == {2: 5},
             f"{CUT_TXT}. 앞 끝 높이 축과 안내 {Z_AX[1]:g}, 연결 핀 {Z_PIN[1]:.1f}, 통나무 {Z_LOG[1]:g} mm. 고리 2 mm 5개")
    used = {}
    for t_ in Tx[1:]:
        for len_, cnt in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(len_)] = used.get(int(len_), 0) + int(cnt)
    want = {}
    for s_ in SKEWERS:
        want[s_["len"]] = want.get(s_["len"], 0) + s_["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *Tx, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [q for q in X.Rows.BAD + ("뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    hset = set(re.findall(r"\b[A-U]\d+\b", " ".join(Tx)))
    ok = not wrong and used == want and 4 <= len(Tx) <= 7 and hset == set(hole_names)
    rows.add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 4~7개", ok, "맞음" if ok else f"틀림 {wrong} {used} {want} {hset}")
    X.Rows.build(rows, cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
def saw_fig(f, th, op=0.95):
    f.printed(saw_plan(th), op)


def log_fig(f):
    f.printed(log_plan(), 1.0)
    f.path(rings_local(), "#92400e", "none", 0)


def pin_fig(f, th):
    for p in (pin_c(th), pin_s(th)):
        f.path(Point(*p).buffer(K.RING_OD / 2, 32), "#99d6cc", "#0f766e", 1.0)
        f.skewer_end(*p, name="")


def guide_fig(f):
    for p in (P0, G1, G2):
        f.path(Point(*p).buffer(K.RING_OD / 2, 32), "#dbe3ec", "#64748b", 1.0)
        f.skewer_end(*p, name="")


def draw_assembly():
    f = K.Fig(1180, 1000)
    f.text(20, 30, f"{NO:03d} {NAME} — 정면에서 본 모습(진자가 곧을 때)", "h", "start", px=True)
    f.at(590, 910, 4.6)
    f.board()
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    for th in (-AMP, AMP):
        f.path(pend_plan(th), "none", "#64748b", 1.0)
    log_fig(f)
    for h in H_LOG:
        f.skewer_end(*K.hole(h), name="")
    saw_fig(f, 0.0)
    f.printed(pend_plan(0.0), 0.95)
    f.path(Point(*bob_at(0.0)).buffer(KNOB_R, 32), "#fde68a", "#b45309", 1.2)
    f.path(link_plan(0.0), "#fbbf24", "#92400e", 1.2)
    guide_fig(f)
    pin_fig(f, 0.0)
    f.text(P0[0] + 14, P0[1] + 4, H_P, "hn")
    f.text(G1[0], G1[1] + 15, H_G1, "hn")
    f.text(G2[0], G2[1] + 15, H_G2, "hn")
    f.label(P0[0] + 3, 130, -30, 140, "진자(손으로 흔들어요)", "start", "s")
    f.label(bob_at(0.0)[0] + 5, bob_at(0.0)[1] + 3, -45, 18, "추의 손잡이", "start", "s")
    f.label((pin_c(0)[0] + pin_s(0)[0]) / 2, YS + 1, -45, 112, "연결 막대", "start", "s")
    f.label(20, YS + 7, 0, 110, "톱(긴 홈이 꼬치 둘에 걸림)", "start", "s")
    f.label(LOG_C[0] - 10, 20, 4, 20, "통나무", "end", "s")
    f.label(30, TOOTH_Y + 1, -5, 33, "톱니", "end", "s")
    f.text(0, -8, "회색 선 = 진자를 끝까지 흔든 자리. 추가 가는 쪽으로 톱도 같이 가요.", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1180, 860)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품(위에서 본 모습)과 치수(mm)", "h", "start", px=True)

    def holes(pts, d):
        for x, y in pts:
            f.path(Point(x, y).buffer(d / 2, 24), "#ffffff", "#334155", 0.8)

    f.at(170, 150, 4.0)
    f.text(170, 70, f"진자(두께 {T:g}, 손잡이 높이 {KNOB_TOP - Z1:.1f})", "t", "middle", px=True)
    f.printed(pend_local(), 1.0)
    holes([(0, 0)], K.TURN_D)
    holes([(0, -RC)], K.FIT_D)
    f.path(Point(0, -RB).buffer(KNOB_R, 32), "#fde68a", "#b45309", 1.2)
    f.dimension(20, -RC, 20, 0, f"{RC:g}", (14, 0))
    f.dimension(32, -RB, 32, 0, f"{RB:g}", (16, 0))
    f.at(560, 520, 4.2)
    f.text(745, 46, f"톱(두께 {T:g}, 긴 홈)", "t", "middle", px=True)
    f.printed(saw_local(), 1.0)
    holes([(0, YS)], K.FIT_D)
    f.dimension(SAW_X0, TOOTH_Y - 6, SAW_X1, TOOTH_Y - 6, f"{SAW_X1 - SAW_X0:g}", (0, 14))
    f.dimension(SLOT_X0, YS + 16, SLOT_X1, YS + 16, f"홈 {SLOT_X1 - SLOT_X0:.1f}(양 끝 둥근 곳의 가운데 사이)", (0, -8))
    f.at(560, 420, 4.0)
    f.text(690, 370, f"연결 막대(두께 {ZL1 - ZL0:g})", "t", "middle", px=True)
    f.printed(link_local(), 1.0)
    holes([(0, 0), (LL, 0)], K.TURN_D)
    f.dimension(0, -12, LL, -12, f"{LL:g}(핀 사이)", (0, 12))
    f.at(590 - LOG_C[0] * 4.0, 760, 4.0)
    f.text(590, 500, f"통나무(두께 {LOG_T:g})", "t", "middle", px=True)
    log_fig(f)
    holes([K.hole(h) for h in H_LOG], K.FIT_D)
    f.dimension(LOG_X0, 2, LOG_X1, 2, f"{LOG_X1 - LOG_X0:g}", (0, 14))
    K.notes(f, 790, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 5개.",
                     "뽑을 부품: " + ", ".join(f"{q['label'].split('(')[0]} {q['count']}개" for q in PARTS)])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    log_ = log_plan()
    pins = lambda ps: unary_union([Point(*p).buffer(K.RING_OD / 2, 24) for p in ps])        # noqa: E731
    pend = pend_plan(0.0)
    saw = saw_plan(0.0)
    link = link_plan(0.0)
    base_sk = [H_P, H_G1, H_G2]
    steps = [
        dict(cap=Tx[0], text=[(0, 100, CUT_TXT)]),
        dict(cap=Tx[1], new=[log_], sk=list(H_LOG), text=[(55, 72, "15 mm 꼬치 10개")]),
        dict(cap=Tx[2], old=[log_], sk_old=list(H_LOG), sk=base_sk, text=[(30, 116, "20 mm 꼬치 3개")]),
        dict(cap=Tx[3], old=[log_], sk_old=[*H_LOG, *base_sk], new=[pend, saw, pins((pin_c(0), pin_s(0)))], text=[(30, 116, "2 mm 고리 3개")]),
        dict(cap=Tx[4], old=[log_, pend, saw], sk_old=[*H_LOG, *base_sk], new=[link, pins((pin_c(0), pin_s(0)))], text=[(30, 116, "2 mm 고리 2개")]),
        dict(cap=Tx[5], old=[log_, pend, saw, link], sk_old=[*H_LOG, *base_sk], arrows=[(-95, 24, -45, 24), (30, 112, 70, 112)],
             text=[(-25, 22, "흔들기"), (50, 118, "톱이 오가요")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 정면에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    Tx = GUIDE["steps"]
    S, m = statics(), movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    rg = lambda solid: dict(kind="ring", t=2, solid=solid)                             # noqa: E731
    return dict(turn=0, view=dict(az=20, el=14), steps=[
        dict(text=Tx[0], add=[]),
        dict(text=Tx[1], add=[pr("log", S["통나무"]), *[sk(SK_LOG, h, S[f"통나무 꼬치 {h}"]) for h in H_LOG]]),
        dict(text=Tx[2], add=[sk(SK_G, H_P, S["축 꼬치"]), sk(SK_G, H_G1, S["안내 꼬치 1"]), sk(SK_G, H_G2, S["안내 꼬치 2"])]),
        dict(text=Tx[3], add=[pr("pendulum", m["진자"]), pr("saw", m["톱"]), sk(SK_PIN, "진자 핀", m["진자 핀"]), sk(SK_PIN, "톱 핀", m["톱 핀"]),
                              rg(S["축 고리"]), rg(S["안내 고리 1"]), rg(S["안내 고리 2"])]),
        dict(text=Tx[4], add=[pr("link", m["연결 막대"]), rg(m["진자 핀 고리"]), rg(m["톱 핀 고리"])]),
        dict(text=Tx[5], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
