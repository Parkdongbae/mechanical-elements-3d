# 173 나사로 바뀌는 왕복 거리 — 도는 원판 위에 반지름 방향으로 나사 막대가 실려 있고, 나사의 너트에 붙은 손목 핀이
# 홈 막대(가로로만 움직임)의 세로 홈에 들어가 있다(스카치 요크). 원판이 한 바퀴 돌 때마다 나사 끝의 별 바퀴가 고정 핀(태핏)에 걸려
# 1/4 바퀴 돌고, 너트가 1 mm 옮겨 가 손목 반지름 ρ 가 바뀐다 → 홈 막대가 오가는 거리 2ρ 가 바퀴마다 2 mm 씩 달라진다.
# 설계표: docs/mm507-sheets/173.md (원판 반지름 1.0, 나사 피치 0.24, 태핏 바퀴 톱니 4개 → 한 걸음 1/4 바퀴, 행정 = 2|ρ|)
# 여기서는: 나사·너트 = 공용 904(피치 4), 원판 받침 = 출력(나사 축 귀 2), 손목 = 출력한 「너트 받침」(너트 양옆 구멍에 핀 둘로 붙고, 위에 손목 핀 구멍),
#   별 바퀴 = 출력(팔 4개), 홈 막대 = 출력(세로 홈 + 가로 홈). 태핏 = 직각 이음 3칸(하양)의 가운데 핀 구멍에 꽂은 3칸 핀.
# 틀: 11×15 틀을 긴 변이 아래로 가게 세움(왼쪽 아래 구멍 (0,0), x 0~112, z 0~80, 틀 앞면 y = 0, 앞으로 +y). 원판 축 = 왼변 5번 (0, 32).
#   태핏 받이 = 윗변 1·3번 (0·16, 80) 의 5칸 축 둘, 홈 막대 안내 = 윗변 5·7번 (32·48, 80) 의 8칸 축 둘.
# 틀 구멍(holes.py, Studio 자료 39790): 11×15 틀은 네 변 홀수 번만 틀 면에 수직(앞뒤)으로 뚫려 있고 짝수 번은 옆 구멍이다.
#   전에는 홈 막대 안내 축을 윗변 4·6번(옆 구멍)에 꽂았으므로 5·7번으로 한 칸 옮겼다(홈 막대의 가로 팔·가로 홈이 8 mm 길어짐).
#   세운 틀이 8 mm 모서리로만 서면 넘어지므로 아랫변 4·14번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 9칸 빔 둘을 앞뒤로 눕혀 발로 단다.
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as HOL
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403

NO = 173
NAME = "나사로 바뀌는 왕복 거리"

OC = (0.0, 32.0)                 # 원판 축(틀 왼변 5번)
DISC_R = 33.0
BASE_T = 6.0                     # 원판 받침 바닥 두께(y 0.2 ~ 6.2)
Y_FACE = 0.2 + BASE_T            # 원판 윗면 y
H_ROD = 12.0                     # 원판 윗면 ~ 나사 축
Y_ROD = Y_FACE + H_ROD           # 18.2
EAR = (24.4, 28.4)               # 귀(반지름 방향 구간)
EAR_W = 10.0
EAR_TOP = H_ROD + P.PIN_D / 2 * math.sqrt(2) + 2.2
STAR_R0 = EAR[1] + 0.2           # 별 바퀴 안쪽 면(반지름)
STAR_C = STAR_R0 + T / 2         # 별 바퀴 가운데(반지름) 32.5
STAR_L, STAR_W, STAR_HUB = 11.0, 4.0, 4.6
PIN_D_OFF = 8.5                  # 태핏 핀 ~ 별 바퀴 축(높이 차)
Y_PIN = Y_ROD + PIN_D_OFF        # 26.7
TAP_X = 8.0                      # 태핏 핀 x(직각 이음 가운데, 윗변 1·3번 사이)
TAP_AX = [(0.0, 80.0), (16.0, 80.0)]
GUIDES = [(32.0, 80.0), (48.0, 80.0)]   # 윗변 5·7번
SLD_OFF = T / 2 + 0.2 + T / 2    # 너트 가운데 ~ 너트 받침 가운데 8.0
CLR = 0.6                        # 너트 받침 ~ 나사 틈
SLD_TOP = H_ROD + CM.SC_R + CLR + 2.0 + 8.5   # 손목 핀 구멍(깊이 8.5) 위 = 원판 윗면에서 29.1
Y_BAR = Y_FACE + SLD_TOP + 0.2   # 홈 막대 뒷면
RHO_MIN, RHO_MAX = 4.0, 20.0     # 쓰는 손목 반지름 범위(16 바퀴)
STEP = CM.SC_P / 4               # 한 걸음(1/4 바퀴) 1 mm


# ═════════════ 별 바퀴 걸음(2D: 별 바퀴 면에서) ═════════════
@lru_cache(None)
def star_plan():
    arms = [rot(LineString([(0, 0), (STAR_L, 0)]).buffer(STAR_W / 2, 16), 90 * k, 0, 0) for k in range(4)]
    return unary_union(arms + [Point(0, 0).buffer(STAR_HUB, 32)])


@lru_cache(None)
def star_passes(n=5, s0=0.0, dt=0.2):
    """별 바퀴가 태핏 핀 옆을 n 번 지날 때 돈 각들(가로 = 원판 둘레 방향, 세로 = 원판에서 높이)"""
    S = star_plan()
    pin = Point(0, PIN_D_OFF).buffer(2.4, 24)
    sig = s0
    out = []
    for _ in range(n):
        t, start = 30.0, sig
        while t > -30.0:
            t -= dt
            if mv(rot(S, sig, 0, 0), t, 0).intersects(pin):
                hi = 0.2
                while mv(rot(S, sig - hi, 0, 0), t, 0).intersects(pin) and hi < 60:
                    hi += 0.2
                lo = hi - 0.2
                for _ in range(20):
                    m = (lo + hi) / 2
                    if mv(rot(S, sig - m, 0, 0), t, 0).intersects(pin):
                        lo = m
                    else:
                        hi = m
                sig -= hi
        out.append(start - sig)
    return tuple(out)


def rho_after(k):
    """원판 k 바퀴 뒤 손목 반지름(첫 걸음부터 1 mm 씩)"""
    return RHO_MIN + STEP * k


def bar_x(theta, rho):
    return OC[0] + rho * math.cos(math.radians(theta))


# ═════════════ 출력 부품 ═════════════
def _teardrop(r):
    s = r / math.sqrt(2)
    return unary_union([Point(0, 0).buffer(r, 48), Polygon([(-s, s), (0, r * math.sqrt(2)), (s, s), (0, 0)])])


def ear_profile():
    """귀 단면(반지름 방향에서 본 모습: 가로 = 둘레 방향, 세로 = 원판에서 높이)"""
    return box(-EAR_W / 2, 0, EAR_W / 2, EAR_TOP).difference(mv(_teardrop(P.PIN_D / 2), 0, H_ROD))


def disc_solid():
    """원판 받침(원판 축 원점, 나사는 +x 방향, 바닥 z = 0 = 원판 뒷면)"""
    base = CM.prism(Point(0, 0).buffer(DISC_R, 128).difference(P.cross_hole()), 0, BASE_T)
    ears = None
    for s in (1, -1):
        x0, x1 = (EAR[0], EAR[1]) if s > 0 else (-EAR[1], -EAR[0])
        e = CM.cross_section(ear_profile()).extrude(x1 - x0)
        e = e.transform(CM.mat([[0, 0, 1], [1, 0, 0], [0, 1, 0]], (x0, 0, BASE_T)))
        ears = e if ears is None else ears + e
    return base + ears


@lru_cache(None)
def slider_face():
    """너트 받침(나사 축 방향에서 본 모습: 가로 = 둘레 방향, 세로 = 원판 윗면에서 높이)"""
    g = unary_union([box(-CM.NUT_EAR - 5.0, 0.3, CM.NUT_EAR + 5.0, H_ROD + 5.0),
                     box(-(CM.SC_R + CLR + 2.2), 0.3, CM.SC_R + CLR + 2.2, SLD_TOP)])
    holes = unary_union([Point(0, H_ROD).buffer(CM.SC_R + CLR, 64)] + [P.round_hole(x, H_ROD) for x in (-CM.NUT_EAR, CM.NUT_EAR)])
    return g.difference(holes)


def slider_solid():
    """눕혀 뽑음: 너트 받침 얼굴이 바닥(z = 두께 방향). 손목 구멍은 위(얼굴의 세로)에서 내려오는 가로 구멍 → 물방울(꼭지가 뽑는 위쪽)"""
    m = CM.prism(slider_face(), 0, T)
    tear = CM.cross_section(rot(_teardrop(P.PIN_D / 2), 180, 0, 0)).extrude(9.0)
    tear = tear.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], (0, SLD_TOP - 8.5, T / 2)))
    return m - tear


@lru_cache(None)
def bar_plan():
    """홈 막대(틀 좌표, 손목 x = 0 자리): 세로 다리(손목 홈) + 위 가로 팔(안내 홈)"""
    zt0, zt1 = OC[1] - RHO_MAX - 2.55 - 2.2, OC[1] + RHO_MAX + 2.55 + 2.2
    leg = box(-5.0, zt0, 5.0, 85.0)
    arm = box(-5.0, 75.0, GUIDES[1][0] + RHO_MAX + 2.55 + 2.2, 85.0)
    slot_v = LineString([(0, OC[1] - RHO_MAX), (0, OC[1] + RHO_MAX)]).buffer(P.PIN_D / 2, 32)
    slot_h = LineString([(GUIDES[0][0] - RHO_MAX, 80.0), (GUIDES[1][0] + RHO_MAX, 80.0)]).buffer(P.PIN_D / 2, 32)
    return unary_union([leg, arm]).difference(unary_union([slot_v, slot_h]))


PARTS = [
    dict(file="173-disc-carrier.stl", label="원판 받침(십자 구멍 + 나사 축 귀 2)", count=1, make=disc_solid, probe=[(0.0, 0.0)]),
    dict(file="173-nut-slider.stl", label="너트 받침(손목 핀 구멍, 너트 양옆에 핀으로)", count=1, make=slider_solid,
         probe=[(-CM.NUT_EAR, H_ROD), (CM.NUT_EAR, H_ROD), (0.0, H_ROD)]),
    dict(file="173-star.stl", label="별 바퀴(팔 4개)", count=1, make=lambda: CM.prism(star_plan().difference(P.cross_hole()), 0, T), probe=[(0.0, 0.0)]),
    dict(file="173-slot-bar.stl", label="홈 막대(세로 손목 홈 + 가로 안내 홈)", count=1,
         make=lambda: CM.prism(bar_plan(), 0, T).translate((0, -OC[1], 0)), probe=[(0.0, 0.0)]),
]

GUIDE = dict(
    principle="원판이 돌면 원판 위 너트 받침의 손목 핀이 원을 그리고, 그 핀이 홈 막대의 세로 홈을 밀어 막대가 가로로 오가요(오가는 거리 = 손목 반지름 ρ 의 두 배). "
              "원판이 한 바퀴 돌 때마다 나사 끝의 별 바퀴가 태핏 핀에 걸려 1/4 바퀴 돌고, 나사가 너트를 1 mm 옮겨요. 그래서 ρ 가 바퀴마다 1 mm 씩 커져 막대가 오가는 거리가 2 mm 씩 늘어나요.",
    lego=[("frame11x15", 1, "세움"), ("axle3", 1, "원판 축"), ("axle9", 1, "나사 축"), ("axle5", 2, "태핏 받이"), ("axle8", 2, "홈 막대 안내"),
          ("perp_white18", 1, "태핏 받이"), ("pin3", 1, "태핏 핀"), ("pin", 6, "너트 2·손목 1·손잡이 1·발 2"), ("beam2", 1, "손잡이"),
          ("bush", 2), ("half_bush", 1), ("beam9", 2, "발")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 아래로 가게 세워요. 왼변 구멍은 아래부터 1~11번, 아랫변·윗변은 왼쪽부터 1~15번이고, 홀수 번만 앞뒤로 뚫려 있어요. 아랫변 4·14번(위아래로 뚫린 옆 구멍)에 검정 핀을 아래로 꽂고 9칸 빔(검정) 두 개를 앞뒤로 눕혀 발로 끼워요.",
        "904 나사 막대를 9칸 축(연회색)에 끼우고, 너트를 돌려 넣어요. 너트 양옆 구멍에 핀(검정) 두 개를 꽂아 너트 받침을 붙이고(손목 구멍이 위로), 축을 원판 받침의 두 귀 구멍에 꿰어요. 한쪽 끝에 반 부시, 다른 끝(귀 바깥)에 별 바퀴를 끼워요.",
        "3칸 축(노랑)을 뒤에서 2칸 빔(손잡이, 핀 꽂음) → 왼변 5번 → 원판 받침 가운데 십자 구멍 차례로 꽂아요. 너트 받침의 손목 구멍에 핀을 앞으로 꽂아요.",
        "5칸 축(연회색) 두 개를 윗변 1·3번에 앞으로 꽂고 직각 이음 3칸(하양)을 두 축에 끼운 뒤(앞면이 별 바퀴보다 조금 앞), 가운데 구멍에 3칸 핀(파랑)을 아래로 꽂아 태핏으로 해요. 8칸 축(검정) 두 개를 윗변 5·7번에 꽂고 홈 막대의 가로 홈을 끼운 뒤 부시를 끼워요(세로 홈에 손목 핀이 들어가게).",
        "손잡이를 돌리며 홈 막대가 오가는 거리를 자로 재요. 별 바퀴가 태핏에 걸릴 때마다 거리가 어떻게 바뀌는지 봐요. 너트가 끝까지 가면 별 바퀴를 손으로 거꾸로 돌려 되돌려요.",
    ],
    ask=["원판을 한 바퀴 돌릴 때마다 홈 막대가 오가는 거리는 몇 mm 씩 바뀔까요? 별 바퀴를 손으로 한 바퀴 돌리면 몇 mm 바뀔까요?",
         "손목 핀이 원판 가운데(ρ = 0)에 오면 홈 막대는 어떻게 움직일까요?"],
    note="원판 받침은 바닥판을 아래로, 너트 받침은 넓은 면(나사 축 방향)을 바닥에 눕혀, 별 바퀴·홈 막대는 그대로 눕혀 뽑아요. 귀의 가로 구멍은 위가 뾰족한 물방울이에요. 공용 904 나사 막대와 너트를 하나씩 써요.",
    common=["904"],
    simplify=["책의 나사는 원판 뒷면에 비스듬히 붙어 있지만, 여기서는 원판 앞면에 반지름 방향으로 실었어요. 너트 대신 너트에 핀 둘로 붙인 너트 받침 위에 손목 핀을 세웠어요.",
              f"책은 너트가 5자리를 4걸음 가고 되돌아와요. 여기서는 나사 피치 4 mm, 한 걸음 1/4 바퀴라 바퀴마다 1 mm 씩 한쪽으로만 가요(ρ {RHO_MIN:.0f} → {RHO_MAX:.0f} mm, 16바퀴). 끝까지 가면 별 바퀴를 손으로 되돌려요.",
              "책의 T 자 홈 막대와 안내 받침 대신, 위쪽 두 축(8칸)에 가로 홈으로 끼운 홈 막대를 썼어요. 태핏은 두 축에 끼운 직각 이음의 3칸 핀이에요.",
              "책에는 손잡이가 없어요. 2칸 빔과 핀으로 손잡이를 달았어요."],
)


# ═════════════ 조립 자리(3D, 단계 좌표) · 겹침 검사 ═════════════
# 3D 는 「단계 좌표」로 둔다: x 오른쪽, y 안쪽(뒤), z 위 — 이 파일의 앞(+깊이 d)은 y = −d. 틀 앞면 y 0, 뒷면 y 8.
LT = HOL.THICK
FRAME = HOL.Frame("frame11x15", at=(0.0, LT / 2, 0.0), i="+z", j="+x")    # 세운 11×15 틀, 구멍 (0,0) = (0, 4, 0), 구멍 축 y
FOOT_X = (3 * STUD, 13 * STUD)                # 발 핀: 아랫변 4·14번(위아래로 뚫린 옆 구멍) — 2번은 아래로 돈 별 바퀴에 닿음
RIM_Z = -STUD / 2
FOOT_ZC = RIM_Z - LT / 2                      # 발 빔 가운데 높이 −8
FOOT_D = (-LT / 2 - STUD, -LT / 2 + 7 * STUD)  # 9칸 빔(발) 끝 구멍 깊이 d(앞 +): 틀 가운데 면의 핀이 뒤에서 둘째 구멍
AX5_D = (-LT, -LT + 5 * STUD)                 # 태핏 받이 5칸 축 깊이(뒷면 ~ 앞)
AX8_D = (-LT, -LT + 8 * STUD)                 # 홈 막대 안내 8칸 축
AX3_D = (Y_FACE - 3 * STUD, Y_FACE)           # 원판 축 3칸: 2칸 빔 손잡이(뒤) → 틀 → 원판 받침(앞 끝 = 원판 윗면, 너트 받침에 안 닿게)
AX9_R = (-EAR[1] - 4.2, -EAR[1] - 4.2 + 9 * STUD)   # 나사 축 9칸(반지름 방향 구간)
TAP_Z = (76.1 - 2 * STUD, 76.1 + STUD)        # 태핏 3칸 핀 높이 구간(직각 이음 가운데 구멍 위에서 아래로)


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향) — 세운 틀이라 앞뒤 = y, 아랫변 옆 구멍(위아래) = z"""
    return ([("원판 축(3칸)", ("왼변", 5), "y")] + [(f"태핏 받이 5칸 축 윗변 {n}번", ("윗변", n), "y") for n in (1, 3)]
            + [(f"홈 막대 안내 8칸 축 윗변 {n}번", ("윗변", n), "y") for n in (5, 7)]
            + [(f"발 핀 아랫변 {n}번", ("아랫변", n), "z") for n in (4, 14)])


def _w(x, d, z):
    return (x, -d, z)


def axes(theta):
    """원판 각 theta 에서 나사 방향 u, 둘레 방향 v, 앞 f (단계 좌표)"""
    c, s_ = math.cos(math.radians(theta)), math.sin(math.radians(theta))
    return np.array([c, 0, s_]), np.array([-s_, 0, c]), np.array([0.0, -1.0, 0.0])


def _place(m, cols, origin):
    R = np.column_stack(cols)
    return m.transform([[*R[i], float(origin[i])] for i in range(3)])


def _on_rad(theta, r, d, lat=0.0):
    """원판 위 점: 반지름 방향 r, 원판 뒷면에서 깊이 d(앞 +), 둘레 방향 lat"""
    u, v, f = axes(theta)
    return np.array([OC[0], 0.0, OC[1]]) + r * u + lat * v + d * f


def nut_c(rho):
    return rho - SLD_OFF


def rod_turn(rho):
    """나사 막대를 제 축 둘레로 돌려 너트 나사산과 맞추는 각(오른나사: 축 방향 δ = 돌림 360·δ/피치)"""
    dlt = (nut_c(rho) - T / 2) - (-CM.SC_LEN / 2)
    return -360.0 * dlt / CM.SC_P


def disc_world(theta):
    u, v, f = axes(theta)
    return _place(disc_solid(), (u, v, f), _on_rad(theta, 0.0, 0.2))


def rod_world(theta, rho, rod=None):
    u, v, f = axes(theta)
    m = (CM.screw_rod() if rod is None else rod).rotate((0, 0, rod_turn(rho)))
    return _place(m, (f, np.cross(u, f), u), _on_rad(theta, -CM.SC_LEN / 2, Y_ROD))


def nut_world(theta, rho, nut=None):
    u, v, f = axes(theta)
    return _place(CM.nut() if nut is None else nut, (v, f, u), _on_rad(theta, nut_c(rho) - T / 2, Y_ROD))


def slider_world(theta, rho):
    u, v, f = axes(theta)
    return _place(slider_solid(), (v, f, u), _on_rad(theta, rho - T / 2, Y_FACE))


def star_world(theta, sigma=45.0):
    u, v, f = axes(theta)
    m = CM.prism(rot(star_plan(), sigma, 0, 0).difference(P.cross_hole()), 0, T)
    return _place(m, (v, f, u), _on_rad(theta, STAR_R0, Y_ROD))


def bar_world(theta, rho):
    """홈 막대: 가로 = x, 세로 = z, 두께 = 깊이 Y_BAR ~ Y_BAR + T"""
    m = CM.prism(mv(bar_plan(), bar_x(theta, rho) - OC[0], 0), 0, T)
    return _place(m, (np.array([1.0, 0, 0]), np.array([0, 0, 1.0]), np.array([0, -1.0, 0])), (0.0, -Y_BAR, 0.0))


def wrist_pin(theta, rho):
    """손목 핀(2칸): 너트 받침 위 구멍 → 홈 막대 세로 홈 — (끝점, 끝점)"""
    d0 = Y_FACE + SLD_TOP - STUD
    return _on_rad(theta, rho, d0), _on_rad(theta, rho, d0 + 2 * STUD)


def nut_pins(theta, rho):
    """너트 귀 ↔ 너트 받침 핀 둘(나사 축과 나란): [(끝점, 끝점)]"""
    r = nut_c(rho) + T / 2 + 0.1
    return [(_on_rad(theta, r - STUD, Y_ROD, s_ * CM.NUT_EAR), _on_rad(theta, r + STUD, Y_ROD, s_ * CM.NUT_EAR)) for s_ in (-1, 1)]


def _cyl(a, b, r, r_in=0.0):
    return SO.tube(a, b, r, r_in) if r_in else SO.cylinder(a, b, r)


def perp_solid():
    """직각 이음 3칸(32184): 구멍 x 0·8·16, 끝 구멍 축 y(5칸 축), 가운데 구멍 축 z(태핏 핀)"""
    yc = -Y_PIN
    m = SO.box((TAP_AX[0][0] - 3.9, yc - 3.9, 76.1), (TAP_AX[1][0] + 3.9, yc + 3.9, 83.9))
    for x, z in TAP_AX:
        m = m - _cyl((x, yc - 5, z), (x, yc + 5, z), 2.45)
    return m - _cyl((TAP_X, yc, 70), (TAP_X, yc, 90), 2.45)


def foot_solid(x):
    m = SO.box((x - 4, -FOOT_D[1] - 4, FOOT_ZC - 4), (x + 4, -FOOT_D[0] + 4, FOOT_ZC + 4))
    for k in range(9):
        y = -(FOOT_D[0] + STUD * k)
        m = m - _cyl((x, y, FOOT_ZC - 5), (x, y, FOOT_ZC + 5), 2.45)
    return m


@lru_cache(None)
def _light():
    """검사용으로 면 수를 줄인 나사 막대·너트"""
    rod = CM.thread_solid(CM.screw_prof, CM.SC_P, CM.SC_LEN, n_sec=48, per_turn=12) - CM.prism(P.cross_hole(), -1, CM.SC_LEN + 1)
    void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, T + 2 * CM.SC_P, n_sec=48, per_turn=12).translate((0, 0, -CM.SC_P))
    return rod, CM.prism(CM.nut_plan_outer(), 0, T) - void


def solids(theta, rho):
    rod, nut = _light()
    oc = (OC[0], 0.0, OC[1])
    out = [("틀", SO.frame(FRAME)), ("원판 받침", disc_world(theta)), ("나사 막대", rod_world(theta, rho, rod)),
           ("너트", nut_world(theta, rho, nut)), ("너트 받침", slider_world(theta, rho)), ("별 바퀴", star_world(theta)),
           ("홈 막대", bar_world(theta, rho))]
    out += [("원판 축", _cyl(_w(OC[0], AX3_D[0], OC[1]), _w(OC[0], AX3_D[1], OC[1]), 2.4))]
    out += [("2칸 빔 손잡이", SO.box((oc[0] - 4, LT, oc[2] - 4), (oc[0] + 4, 2 * LT, oc[2] + 12))
             - _cyl((oc[0], LT - 1, oc[2]), (oc[0], 2 * LT + 1, oc[2]), 2.45) - _cyl((oc[0], LT - 1, oc[2] + STUD), (oc[0], 2 * LT + 1, oc[2] + STUD), 2.45))]
    out += [("손잡이 핀", _cyl((oc[0], LT, oc[2] + STUD), (oc[0], 3 * LT, oc[2] + STUD), 2.4))]
    out += [("나사 축", _cyl(_on_rad(theta, AX9_R[0], Y_ROD), _on_rad(theta, AX9_R[1], Y_ROD), 2.4)),
            ("반 부시", _cyl(_on_rad(theta, -EAR[1] - 4.2, Y_ROD), _on_rad(theta, -EAR[1] - 0.2, Y_ROD), 3.0, 2.45))]
    out += [("손목 핀", _cyl(*wrist_pin(theta, rho), 2.4))] + [(f"너트 핀 {k + 1}", _cyl(a, b, 2.4)) for k, (a, b) in enumerate(nut_pins(theta, rho))]
    for x, z in TAP_AX:
        out.append((f"태핏 받이 축 x{x:.0f}", _cyl(_w(x, AX5_D[0], z), _w(x, AX5_D[1], z), 2.4)))
    out += [("직각 이음", perp_solid()), ("태핏 핀", _cyl((TAP_X, -Y_PIN, TAP_Z[0]), (TAP_X, -Y_PIN, TAP_Z[1]), 2.4))]
    for x, z in GUIDES:
        out.append((f"안내 축 x{x:.0f}", _cyl(_w(x, AX8_D[0], z), _w(x, AX8_D[1], z), 2.4)))
        out.append((f"안내 부시 x{x:.0f}", _cyl(_w(x, Y_BAR + T + 0.1, z), _w(x, Y_BAR + T + 0.1 + STUD, z), 3.6, 2.45)))
    out += [(f"발 핀 x{x:.0f}", _cyl((x, LT / 2, RIM_Z + LT), (x, LT / 2, RIM_Z - LT), 2.4)) for x in FOOT_X]
    out += [(f"발 9칸 빔 x{x:.0f}", foot_solid(x)) for x in FOOT_X]
    return out


ALLOWED = {("원판 축", "원판 받침"), ("나사 축", "나사 막대"), ("나사 축", "별 바퀴"), ("나사 막대", "너트"),
           ("원판 축", "2칸 빔 손잡이")}   # 축이 제 십자 구멍에, 나사산이 맞물림(면을 줄인 모양이라 따로 봄)


def overlaps():
    bad, worst, n = [], 0.0, 0
    for theta, rho in ((0.0, RHO_MIN), (120.0, RHO_MAX), (180.0, RHO_MIN + 2), (270.0, RHO_MAX)):   # 90° 는 별 바퀴가 태핏을 미는 자리라 뺌
        sol = solids(theta, rho)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                (a, ma), (b, mb) = sol[i], sol[j]
                if (a, b) in ALLOWED or (b, a) in ALLOWED:
                    continue
                v, hit = SO.overlap(ma, mb)
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{theta:.0f}°/ρ{rho:.0f} {a}↔{b} {v:.2f}")
    return bad, worst, n


# ═════════════ 그림 ═════════════
def _rod_frame(theta):
    a = math.radians(theta)
    return (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))


def _scene(f, theta, rho):
    (ux, uy), (vx, vy) = _rod_frame(theta)
    fr, bot, left, right, top = frame(15, 11, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, left, dx=-6.5, dy=-1.2, every=2)
    hole_numbers(f, top, dy=6.0, every=2)

    def P_(r, s):
        return (OC[0] + r * ux + s * vx, OC[1] + r * uy + s * vy)

    def quad(r0, r1, s0, s1):
        return Polygon([P_(r0, s0), P_(r1, s0), P_(r1, s1), P_(r0, s1)])
    f.printed(Point(*OC).buffer(DISC_R, 96).difference(P.cross_hole(*OC)), 0.4, sw=0.8)
    for s in (1, -1):
        f.printed(quad(s * EAR[0], s * EAR[1], -EAR_W / 2, EAR_W / 2), 0.9, "hp2")
    f.lego(quad(-EAR[1] - 4.2, STAR_R0 + T + 2.8, -2.4, 2.4), "axle9", 1.0, 0.7)
    f.printed(quad(-CM.SC_LEN / 2, CM.SC_LEN / 2, -CM.SC_R, CM.SC_R), 1.0, "hp2")
    c = rho - SLD_OFF
    f.printed(quad(c - T / 2, c + T / 2, -CM.NUT_EAR - 5, CM.NUT_EAR + 5), 1.0, "hp2")
    f.printed(quad(rho - T / 2, rho + T / 2, -CM.NUT_EAR - 5, CM.NUT_EAR + 5), 0.95)
    f.printed(quad(STAR_R0, STAR_R0 + T, -STAR_L, STAR_L), 1.0, "hp2")
    f.lego(quad(-EAR[1] - 4.2, -EAR[1] - 0.2, -3.0, 3.0), "half_bush", 1.0, 0.8)
    # 태핏
    f.lego(box(TAP_AX[0][0] - 3.9, 76.1, TAP_AX[1][0] + 3.9, 83.9), "perp_white18", 0.9, 0.9)
    f.lego(box(TAP_X - 2.4, 60.1, TAP_X + 2.4, 76.1), "pin3", 1.0, 0.9)
    for x, z in TAP_AX:
        f.axle(x, z, 0, key="axle5")
    # 홈 막대
    bx = bar_x(theta, rho)
    f.printed(mv(bar_plan(), bx - OC[0], 0), 0.75)
    for x, z in GUIDES:
        f.lego(Point(x, z).buffer(3.6, 32), "bush", 1.0, 0.8)
    wx, wz = P_(rho, 0)
    f.pin(wx, wz)
    f.axle(*OC, theta, key="axle3")


def draw():
    out = []
    pas = star_passes()
    f = Fig(880, 640)
    f.text(20, 32, "173 뽑는 부품 — 원판 받침, 너트 받침, 별 바퀴, 홈 막대 (+ 공용 904 나사 막대·너트)", "h", "start", px=True)
    f.at(150, 230, 2.4)
    f.printed(Point(0, 0).buffer(DISC_R, 96).difference(P.cross_hole()))
    for s in (1, -1):
        f.printed(box(min(s * EAR[0], s * EAR[1]), -EAR_W / 2, max(s * EAR[0], s * EAR[1]), EAR_W / 2), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.text(0, -42, f"원판 받침: Ø{2 * DISC_R:.0f}, 귀 둘(반지름 {EAR[0]}~{EAR[1]})", "s")
    f.at(150, 450, 3.0)
    f.printed(ear_profile(), 1.0)
    f.text(0, -8, "귀 단면(나사 축 높이 12, 물방울 구멍)", "s")
    f.at(400, 300, 3.0)
    f.printed(slider_face(), 1.0)
    f.path(box(-P.PIN_D / 2, SLD_TOP - 8.5, P.PIN_D / 2, SLD_TOP), "#ffffff", LC.PRINT_STROKE, 1.0, dash="2 1.5")
    f.text(0, -8, "너트 받침(나사 축 방향에서): 양옆 = 너트 핀 구멍, 위 = 손목 핀 구멍", "s")
    f.text(0, -13, f"두께 7.8, 나사 둘레 틈 {CLR}", "s")
    f.at(620, 170, 3.4)
    f.printed(star_plan().difference(P.cross_hole()), 1.0, "hp2")
    f.text(0, -17, f"별 바퀴: 팔 4개, 끝 반지름 {STAR_L:.0f}", "s")
    f.at(600, 470, 2.2)
    f.printed(mv(bar_plan(), 0, -OC[1]), 1.0)
    f.text(32, -42, "홈 막대(세로 홈 = 손목, 가로 홈 = 안내 축 둘)", "s")
    notes(f, 560, [f"별 바퀴는 태핏 옆을 지날 때마다 {pas[1]:.0f}° 돌아요(처음 한 번만 {pas[0]:.0f}°, 그 뒤로는 늘 90°). 나사 피치 4 → 너트 {STEP:.0f} mm.",
                   f"손목 반지름 ρ {RHO_MIN:.0f} → {RHO_MAX:.0f} mm 에서 홈 막대가 오가는 거리 {2 * RHO_MIN:.0f} → {2 * RHO_MAX:.0f} mm."], x=20)
    out.append(f.save("173-parts.svg", "173 나사로 바뀌는 왕복 거리 부품 그림"))

    f = Fig(900, 940)
    f.text(20, 32, "173 조립 — 앞에서 본 모습(틀은 뒤라 흐리게)", "h", "start", px=True)
    for i, (th, k) in enumerate(((0.0, 2), (0.0, 12))):
        f.at(110 + 450 * i, 380, 2.4)
        rho = rho_after(k)
        _scene(f, th, rho)
        f.text(40, -16, f"원판 {k}바퀴 뒤: ρ = {rho:.0f} → 막대가 x = ±{rho:.0f} 사이를 오감(거리 {2 * rho:.0f} mm)", "s")
    f.at(110, 380, 2.4)
    f.label(TAP_X, 68, 40, 104, "태핏(3칸 핀)", "start")
    f.label(STAR_C, 6, 44, 20, "별 바퀴", "start")
    f.label(4, 36, 54, 62, "너트·너트 받침", "start")
    # 걸음 그래프
    x0, y0, w, h = 70, 520, 760, 110
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    pts = []
    for i in range(0, 361 * 17, 4):
        th = i / 1.0
        k = int(th // 360)
        rho = rho_after(min(k, 16))
        pts.append(f"{x0 + th / (360 * 17) * w:.1f},{y0 + h / 2 - (bar_x(th, rho) - OC[0]) * (h / 2 - 6) / RHO_MAX:.1f}")
    f.raw(f'<polyline points="{" ".join(pts)}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="1.2"/>')
    f.text(x0, y0 - 8, f"홈 막대 자리(세로) — 원판 17바퀴(가로): 바퀴마다 오가는 거리가 2 mm 씩 늘어 {2 * RHO_MIN:.0f} → {2 * RHO_MAX:.0f} mm", "s", "start", px=True)
    y = notes(f, 655, ["원판 축(3칸): 2칸 빔 손잡이 → 왼변 5번 → 원판 받침. 나사 축(9칸): 반 부시 → 귀 → 904 나사(너트·너트 받침) → 귀 → 별 바퀴.",
                       "태핏: 윗변 1·3번 5칸 축 → 직각 이음 3칸 → 3칸 핀(아래로). 홈 막대: 윗변 5·7번 8칸 축 + 부시.",
                       "발: 아랫변 4·14번에 핀을 아래로 꽂고 9칸 빔 둘을 앞뒤로 눕혀 끼움."])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "원판 받침", "1개", Point(0, 0).buffer(DISC_R, 48)), ("print", "너트 받침", "1개", slider_face()),
             ("print", "별 바퀴", "1개", star_plan()), ("print", "홈 막대", "1개", bar_plan()),
             ("print", "904 나사 막대·너트", "1벌(공용)", CM.nut_plan_outer())])
    out.append(f.save("173-assembly.svg", "173 나사로 바뀌는 왕복 거리 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    bad_ov, worst_ov, nov = overlaps()
    pas = star_passes()
    steady = pas[1:]
    strokes = [2 * rho_after(k) for k in range(17)]
    # 손목 반지름 쓰는 범위에서 너트 받침이 귀에 닿지 않음, 너트가 나사 안에
    sld_out = RHO_MAX + T / 2
    nut_in = RHO_MIN - SLD_OFF - T / 2
    rod_half = CM.SC_LEN / 2
    # 높이(원판 윗면에서)
    star_low = H_ROD - STAR_L
    hub_clear = PIN_D_OFF - (STAR_HUB + 2.4)
    nut_low = H_ROD - 10.0
    # 태핏 핀(반지름 방향 범위)과 다른 것
    tip_r = math.hypot(TAP_X - OC[0], 60.1 - OC[1])
    star_top_z = OC[1] + STAR_R0 + T
    tap_ax_low = TAP_AX[0][1] - 2.4
    blk_front = Y_PIN + 3.9
    tap_ax_end = -T + 5 * STUD
    bar_gap = Y_BAR - (Y_FACE + SLD_TOP)
    disc_low = OC[1] - DISC_R + 3.6
    wall_s = min_wall(slider_face())
    wall_b = min_wall(bar_plan())
    ax9 = (STAR_R0 + T) - (-EAR[1] - 4.2)
    bar_x0 = bar_x(0, RHO_MAX)
    blk_x1 = TAP_AX[1][0] + 3.9
    return [
        ("별 바퀴가 태핏을 지날 때마다 1/4 바퀴(4팔)", all(abs(a - 90.0) < 0.5 for a in steady), "지날 때마다 " + ", ".join(f"{a:.1f}°" for a in pas) + "(처음 한 번은 별 바퀴를 놓은 자리에 따라 다름)"),
        ("한 걸음에 너트 1 mm → 손목 반지름 1 mm", abs(STEP - 1.0) < 1e-9, f"나사 피치 {CM.SC_P:.0f} mm × 1/4 = {STEP:.0f} mm"),
        ("홈 막대 왕복 거리 = 2ρ, 바퀴마다 2 mm 씩", abs(strokes[1] - strokes[0] - 2.0) < 1e-9, f"{strokes[0]:.0f} → {strokes[-1]:.0f} mm (16바퀴)"),
        ("스카치 요크: 홈 막대 = ρ·cos θ(순수한 코사인)", abs(bar_x(60, 10) - OC[0] - 5.0) < 1e-9, "θ 60° 에서 ρ 10 → 5 mm"),
        ("쓰는 범위에서 너트·너트 받침이 나사·귀 안", sld_out <= EAR[0] - 0.3 and nut_in >= -rod_half, f"너트 받침 바깥 {sld_out:.1f} < 귀 {EAR[0]}, 너트 안쪽 끝 {nut_in:.1f} ≥ −{rod_half:.0f}"),
        ("별 바퀴 팔 ~ 원판 윗면 / 태핏 ~ 별 바퀴 허브", star_low >= 0.8 and hub_clear >= 1.0, f"{star_low:.1f} / {hub_clear:.1f} mm"),
        ("너트 ~ 원판 윗면", nut_low >= 1.5, f"{nut_low:.1f} mm"),
        ("태핏 핀 끝(반지름) > 너트 받침·귀 바깥", tip_r > max(EAR[1], sld_out) + 0.5, f"핀 끝 반지름 {tip_r:.1f} > {max(EAR[1], sld_out):.1f} mm"),
        ("별 바퀴 ~ 태핏 받이 축(높이)", tap_ax_low - star_top_z >= 2.0, f"{tap_ax_low - star_top_z:.1f} mm"),
        ("홈 막대 ~ 너트 받침 위 / 태핏 받이 축 끝", bar_gap >= 0.2 and Y_BAR - tap_ax_end >= 1.0, f"{bar_gap:.1f} / {Y_BAR - tap_ax_end:.1f} mm"),
        ("원판 아래 ~ 책상", disc_low >= 1.0, f"{disc_low:.1f} mm"),
        ("살 두께: 너트 받침 / 홈 막대", wall_s >= 2.0 and wall_b >= 2.0, f"{wall_s:.2f} / {wall_b:.2f} mm"),
        ("9칸 축 길이", ax9 <= 9 * STUD, f"{ax9:.1f} ≤ 72 mm"),
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음(원판 0°·90°, 손목 반지름 6·20)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³(틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("아래로 돈 별 바퀴 ~ 책상(발 아래 면)", OC[1] - math.hypot(STAR_R0 + T, STAR_L) - (FOOT_ZC - LT / 2) >= 3.0,
         f"별 바퀴 맨 아래 z {OC[1] - math.hypot(STAR_R0 + T, STAR_L):.1f} / 책상 z {FOOT_ZC - LT / 2:.0f} (틀 아랫면 {RIM_Z:.0f} 보다 낮아 발이 꼭 있어야 함)"),
        ("발: 9칸 빔 둘이 앞뒤로 받침(홈 막대 부시 앞까지, 손잡이 뒤까지)", FOOT_D[1] + 4 >= Y_BAR + T + STUD and -FOOT_D[0] + 4 >= LT + STUD,
         f"발 깊이 {FOOT_D[0] - 4:.0f} ~ {FOOT_D[1] + 4:.0f}(앞 +), 홈 막대 부시 앞 {Y_BAR + T + STUD:.1f}"),
    ]
