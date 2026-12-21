# 117 요크 안의 캠과 롤러(구멍판 방식) — 축에서 거리가 달라지는 캠이 두 마찰 롤러 사이에 끼어 돌며 틀(요크)을 위아래로 왕복시킨다.
# 캠은 한 바퀴에 한 번 올리고 한 번 내리고, 꼭대기와 바닥에서 40.5도씩 쉰다. 틀의 두 롤러는 스프링 없이 캠 양쪽에 늘 닿는다.
# 3D 모델 src/mm507/models/m117.ts, 키트 src/mm507/kit/k116.ts(K117·camPitch117·camOutline117·yokeLift117·rollerYoke117), 설계표 docs/mm507-sheets/117.md.
# 좌표(mm) = 모델 × 50. x 오른쪽 +, y 위 +, d = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 d −6~0).
#
# 원본과 같은 것: 캠 곡선(롤러 중심이 그리는 피치 곡선 ρ(α) = 18.5 + 14·g, 가장 작은 반지름 12.5, 가장 큰 반지름 26.5, 최대·최소에서 40.5도씩 머문 뒤
#   코사인 곡선으로 넘어감, 윤곽 = 피치 곡선을 롤러 반지름 6 만큼 안으로 물린 곡선), 롤러 둘(반지름 6)이 캠 위·아래에 있고 틀이 위아래 막대로만 움직임,
#   틀의 오가는 폭 14(= 0.28 × 50), 두 롤러 중심 사이 51(= 1.02 × 50): 피치 곡선의 축을 지나는 지름 ρ(α) + ρ(α + 180도) 가 어느 방향이든 51,
#   반시계 회전, 위·아래 막대가 안내를 하나씩 꿰는 것.
# 출력으로 바꾼 곳(자세한 까닭은 GUIDE.simplify):
#   · 받침틀 한 몸 = 뒤판에 붙는 판 + 캠이 도는 지름 12 굴대(세워 뽑음) + 위·아래 막대가 지나는 홈 둘. 꼬치 둘(F8·P8)과 축 꼬치(K8)로 뒤판에 붙는다.
#     캠 축을 꼬치가 아니라 출력 굴대가 받쳐서, 손 힘·롤러 힘이 꼬치를 휘지 않는다.
#   · 요크는 받침틀 앞에 납작하게 놓이고, 롤러는 요크와 한 몸인 지름 7.6 기둥에서 돈다. 롤러 앞은 캠 앞쪽 턱(캠보다 2.5 mm 넓은 테)이 덮어 빠지지 않는다.
#     요크는 받침틀(뒤)과 롤러·캠 턱(앞) 사이에 갇힌다.
#   · 캠 + 턱 + 손잡이 꼬치 구멍이 한 몸(육각 물림 없음 → 손잡이와 캠 사이 헛돎 없음). 캠 속을 바퀴살 여섯으로 비움.
#   · 두 롤러 사이에 한쪽 0.3 mm 틈. 무대를 세우면 틀이 제 무게로 위 롤러를 캠에 얹고 따라오므로 보통은 헛돌지 않는다.
#   · 캠 축 K8(모델 y 87.5 → 90, 2.5 mm 위). 안내는 모델 높이 대신 위 홈 y 144.75~168, 아래 홈 12~35.25.
import io
import itertools
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 117
NAME = "요크 안의 캠과 롤러"
MODEL = "m117"

# ═════════════════ 모델 값 → 치수(모델 × 50) ═════════════════
RR = 0.12 * K.UNIT                 # 롤러 반지름 6
RMIN = 0.25 * K.UNIT               # 캠 가장 작은 반지름 12.5
LIFT = 0.28 * K.UNIT               # 틀이 오가는 폭 14
DWELL = 0.225                      # 최대·최소에서 머무는 비율(반 바퀴의 0.225 = 40.5도)
PMIN = RMIN + RR                   # 피치 곡선 가장 작은 반지름 18.5
PMAX = PMIN + LIFT                 # 32.5
LP = 2 * PMIN + LIFT               # 두 롤러 중심 사이(틈 0) 51
GAPS = 0.3                         # 롤러와 캠 사이 한쪽 틈
LY = LP + 2 * GAPS                 # 틀에서 두 롤러 중심 사이 51.6

AX_H = "K8"
AX = K.hole(AX_H)                  # (0, 90)
M_AX = (0.0, 87.5)
FIX_H = ("F8", "P8")               # 받침틀을 붙이는 꼬치 구멍
GUIDE_Y = (150.0, 30.0)            # 위·아래 홈 기준 높이(J14·J2 줄)

# ── 앞뒤(d) 쌓기 ──
PT = 4.0                           # 받침틀 판 두께(d 0~4)
YD0 = PT + 0.4                     # 요크 뒷면
YT = 7.0
YD1 = YD0 + YT                     # 요크 앞면 11.4
RL = 7.0                           # 롤러 길이(기둥에 받쳐지는 길이)
RD0 = YD1 + 0.4                    # 롤러 뒤 11.8
RD1 = RD0 + RL                     # 롤러 앞 18.8
PR = 3.8                           # 롤러 기둥 반지름(지름 7.6)
ROLL_HOLE = 2 * PR + 0.4           # 롤러 구멍 지름 8.0(한쪽 0.2)
POST_TIP = RD1 + 0.5               # 기둥 끝(롤러가 앞으로 밀려도 받쳐지게, 턱보다는 뒤)
C0 = YD1 + 1.0                     # 캠 몸통 뒷면 12.4
CF = RD1 + 2.0                     # 캠 턱 뒷면 20.8(롤러·캠이 기울어도 롤러가 끼지 않을 자리)
FT = 2.5                           # 턱 두께
FW = 2.5                           # 턱이 캠 윤곽보다 넓은 폭
CFR = CF + FT                      # 캠 앞면 22.3
LIP = 2.0                          # 캠 앞쪽 막음(굴대 끝 앞, 고리가 여기를 누름)
AXD = 12.6                         # 받침틀 굴대 지름
BORE_D = AXD + 0.4                 # 캠 굴대 구멍(한쪽 0.2)
HUB_BACK = PT + 0.3                # 캠 통 뒷면(받침틀 판에 닿으면 멈춤)
HUB_R = 9.2                        # 캠 통 반지름(요크 창 안을 지남)
BOSS_TIP = CFR - LIP - 0.3         # 굴대 끝 20.0
LIP_HOLE = K.SKEWER_D + 1.0        # 막음의 꼬치 구멍(꼬치에 힘이 안 가게 헐겁게)
RING_D0 = CFR + 0.2                # 앞 고리(2 mm)
RING_T = 2.0

# ── 받침틀 ──
STRIP_HW = 12.0                    # 세로 띠 반폭
ARM_HH = 10.0                      # 가로 팔 반높이
ARM_HW = abs(K.hole(FIX_H[0])[0]) + 6.0   # 56
PAD_R, PAD_H = 6.0, 6.0            # F8·P8 꼬치 둘레 받침(꼬치를 6 mm 물게)
G_IN, G_OUT = 5.25, 18.0           # 홈 길이: 요크 쪽 5.25, 바깥쪽 18
WALL_TOP = YD1 + 1.0               # 홈 벽 높이
STEM_W = 8.0
TUN_W = STEM_W + 0.6               # 홈 폭 8.6(한쪽 0.3)

# ── 요크(틀) ──
WX = 29.5                          # 창 반폭
SB = 6.0                           # 옆 테 폭
CB_IN = 34.5                       # 창 반높이(가로대 안쪽 면)
CB_T = 8.0                         # 가로대 높이(롤러 힘을 받아 휨)
HO = CB_IN + CB_T                  # 바깥 반높이 42.5
STEM_L = 29.0
BOSS_R = 7.5                       # 롤러 기둥 둘레 받침 반지름
TAB_HW = 12.0

# ── 캠 ──
RIM_W = 4.0
HUB_R2 = 10.0
SPOKE_W = 4.0
SPOKE_DEG = tuple(-90.0 + 60.0 * k for k in range(6))
HR = 20.0                          # 손잡이 꼬치가 축에서 떨어진 거리(캠의 가장 큰 쪽, 로컬 −y)
FLOOR = 2.0                        # 손잡이 구멍 바닥 두께
HPAD_R = K.FIT_D / 2 + 2.6
HAND_N = 10.0
FINGER_D, FINGER_LEN = 16.0, 15.0

# ── 꼬치 ──
SK_BACK = K.BOARD_T + 2.0
AX_SK = 40                         # 축 꼬치
FIX_SK = 15                        # 받침틀 꼬치
H_SK = 45                          # 손잡이 꼬치
H_D0 = C0 + FLOOR                  # 손잡이 꼬치 뒤끝 14.4
HANDLE_TIP = H_D0 + H_SK           # 59.4

SKEWERS = [
    dict(len=H_SK, count=1, use="손잡이(캠 앞면의 구멍에 꽂아요)", at=[]),
    dict(len=AX_SK, count=1, use="축 꼬치(받침틀 굴대 속을 지나 뒤판 구멍에 꽂히고, 앞 고리를 받쳐요)", at=[AX_H]),
    dict(len=FIX_SK, count=2, use="받침틀을 뒤판에 붙여요", at=list(FIX_H)),
]
RINGS = {2: 1, 4: 0}
BUY = []

MU_LIST = (0.3, 0.5)
TH_FIG = 55.0                      # 그림 자세(모델 t = 1.6 장면, 캠 55도)
E_BAMBOO, E_PLA = 15000.0, 2000.0  # 꼬치가 굴대와 휨을 나눌 때(꼬치 몫을 크게 잡으려고 대나무는 굳게, 출력은 무르게)
SK_LIMIT = 35.0                    # 대나무 꼬치 휨 한도(081·086 과 같음)


# ═════════════════ 기본 도구 ═════════════════
def circ(r, n=128, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n // 4)


def pitch(alpha):
    """피치 곡선 ρ(α)(모델 camPitch117 과 같은 식, 단위 mm). α 는 라디안, +x 에서 반시계"""
    w = ((alpha - 1.5 * math.pi) % (2 * math.pi)) / math.pi

    def S(v):
        return 0.0 if v < DWELL else (1.0 - math.cos(math.pi * (v - DWELL) / (1.0 - DWELL))) / 2.0

    g = 1.0 - S(w) if w < 1.0 else S(w - 1.0)
    return PMIN + LIFT * g


def pitch_pt(alpha):
    r = pitch(alpha)
    return np.array([r * math.cos(alpha), r * math.sin(alpha)])


def pitch_normal(alpha):
    """피치 곡선 위 점에서 바깥쪽 단위 법선(캠 → 롤러 방향)과 접선"""
    h = 1e-5
    t = pitch_pt(alpha + h) - pitch_pt(alpha - h)
    t = t / np.hypot(*t)
    return np.array([t[1], -t[0]]), t


def model_lift(c_deg):
    """원본 yokeLift117(c): 위 롤러 중심 높이 − L/2 (축 기준, ±7). 틈 없이"""
    return pitch(math.pi / 2 - math.radians(c_deg)) - LP / 2


@lru_cache(None)
def cam_outline():
    pts = []
    n = 720
    h = 1e-4
    for i in range(n):
        a = 2 * math.pi * i / n
        p = pitch_pt(a)
        d = pitch_pt(a + h) - pitch_pt(a - h)
        d = d / np.hypot(*d)
        pts.append((p[0] - RR * d[1], p[1] + RR * d[0]))
    return Polygon(pts)


def _slices(g):
    return list(g.geoms) if hasattr(g, "geoms") else [g]


def _box3(x0, x1, y0, y1, d0, d1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, d1 - d0)).translate((x0, y0, d0))


def _sk(x, y, d0, d1, r=None):
    r = K.SKEWER_D / 2 if r is None else r
    return mf.Manifold.cylinder(d1 - d0, r, r, 32).translate((x, y, d0))


def _ring(x, y, d0, t=RING_T):
    g = circ(K.RING_OD / 2, 64, x, y).difference(circ(K.RING_D / 2, 48, x, y))
    return K.prism(g, d0, d0 + t)


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


# ═════════════════ 받침틀(조립 좌표 그대로, 뒷면 d = 0 이 출력판) ═════════════════
def guide_span(i):
    y = GUIDE_Y[i]
    return (y - G_IN, y + G_OUT) if i == 0 else (y - G_OUT, y + G_IN)


def frame_plan():
    (b0, _), (_, t1) = guide_span(1), guide_span(0)
    strip = box(-STRIP_HW, b0, STRIP_HW, t1)
    arm = box(-ARM_HW, AX[1] - ARM_HH, ARM_HW, AX[1] + ARM_HH)
    holes = unary_union([K.fit_hole(*K.hole(h)) for h in FIX_H] + [K.fit_hole(*AX)])
    return unary_union([strip, arm]).difference(holes)


def wall_plan():
    out = []
    for i in range(2):
        y0, y1 = guide_span(i)
        out += [box(TUN_W / 2, y0, STRIP_HW, y1), box(-STRIP_HW, y0, -TUN_W / 2, y1)]
    return unary_union(out)


def pad_plan():
    return unary_union([circ(PAD_R, 64, *K.hole(h)).difference(K.fit_hole(*K.hole(h))) for h in FIX_H])


def boss_plan():
    return circ(AXD / 2, 96, *AX).difference(K.fit_hole(*AX))


@lru_cache(None)
def frame_solid():
    return (K.prism(frame_plan(), 0.0, PT) + K.prism(wall_plan(), PT - 0.01, WALL_TOP)
            + K.prism(pad_plan(), PT - 0.01, PAD_H) + K.prism(boss_plan(), PT - 0.01, BOSS_TIP))


def frame_print():
    return frame_solid()


# ═════════════════ 캠(원점 = 축, 로컬 −y 가 가장 큰 쪽) ═════════════════
def cam_windows():
    """캠 속을 비우는 창(가장자리 살 4, 바퀴살 여섯, 축 둘레 통, 손잡이 구멍 둘레를 남김). 40 제곱 mm 미만 조각은 메움"""
    inner = cam_outline().buffer(-RIM_W, 64)
    spokes = [affinity.rotate(box(-SPOKE_W / 2, 0.0, SPOKE_W / 2, 60.0), a - 90.0, origin=(0, 0)) for a in SPOKE_DEG]
    win = inner.difference(unary_union([circ(HUB_R2, 64), circ(HPAD_R, 64, 0.0, -HR)] + spokes))
    return unary_union([g for g in _slices(win) if g.area >= 40.0])


def cam_plan():
    """캠 몸통 단면(롤러가 닿는 높이)"""
    return cam_outline().difference(cam_windows()).difference(circ(BORE_D / 2, 96))


def flange_plan(lip=False):
    g = cam_outline().buffer(FW, 64).difference(cam_windows())
    return g.difference(circ(LIP_HOLE / 2, 64) if lip else circ(BORE_D / 2, 96))


@lru_cache(None)
def cam_local():
    body = K.prism(cam_plan(), C0, CF)
    fl = K.prism(flange_plan(), CF - 0.01, CFR - LIP)
    lip = K.prism(flange_plan(True), CFR - LIP - 0.01, CFR)
    hub = K.prism(circ(HUB_R, 96).difference(circ(BORE_D / 2, 96)), HUB_BACK, C0 + 0.01)
    hole = K.prism(K.fit_hole(0.0, -HR), H_D0, CFR + 1.0)
    return (body + fl + lip + hub) - hole


def cam_solid(c, ox=0.0, oy=0.0, dd=0.0):
    return cam_local().rotate((0, 0, c)).translate((AX[0] + ox, AX[1] + oy, dd))


def cam_print():
    """앞면(턱)이 바닥, 통이 위로(받침 없음)"""
    return cam_local().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, CFR))


def handle_local():
    return _sk(0.0, -HR, H_D0, HANDLE_TIP)


def handle_solid(c, ox=0.0, oy=0.0, dd=0.0):
    return handle_local().rotate((0, 0, c)).translate((AX[0] + ox, AX[1] + oy, dd))


def handle_pos(c):
    t = math.radians(c)
    return (AX[0] + HR * math.sin(t), AX[1] - HR * math.cos(t))


# ═════════════════ 롤러 ═════════════════
def roller_local():
    return K.prism(circ(RR, 128).difference(circ(ROLL_HOLE / 2, 96)), RD0, RD1)


def roller_print():
    return roller_local().translate((0.0, 0.0, -RD0))


def roller_y(top, f):
    return AX[1] + f + (LY / 2 if top else -LY / 2)


def roller_solid(top, f, dx=0.0, dy=0.0, dd=0.0):
    return roller_local().translate((AX[0] + dx, roller_y(top, f) + dy, dd))


# ═════════════════ 요크(원점 = 두 롤러 가운데) ═════════════════
def yoke_ring_plan():
    return box(-WX - SB, -HO, WX + SB, HO).difference(box(-WX, -CB_IN, WX, CB_IN))


def tab_plan(top):
    s = 1.0 if top else -1.0
    ys = sorted([s * (CB_IN - 1.0), s * (CB_IN + 1.0)])
    return unary_union([circ(BOSS_R, 64, 0.0, s * LY / 2), box(-TAB_HW, ys[0], TAB_HW, ys[1])]).convex_hull


def stems_plan():
    return unary_union([box(-STEM_W / 2, HO - 1.0, STEM_W / 2, HO + STEM_L), box(-STEM_W / 2, -HO - STEM_L, STEM_W / 2, -HO + 1.0)])


def yoke_plan():
    return unary_union([yoke_ring_plan(), tab_plan(True), tab_plan(False), stems_plan()])


def posts_plan():
    return unary_union([circ(PR, 96, 0.0, LY / 2), circ(PR, 96, 0.0, -LY / 2)])


@lru_cache(None)
def yoke_local():
    return K.prism(yoke_plan(), YD0, YD1) + K.prism(posts_plan(), YD1 - 0.01, POST_TIP)


def yoke_solid(f=0.0, dx=0.0, dd=0.0):
    return yoke_local().translate((AX[0] + dx, AX[1] + f, dd))


def yoke_print():
    return yoke_local().translate((0.0, 0.0, -YD0))


PARTS = [
    dict(file="117-frame.stl", label="받침틀(뒤판에 붙는 판 + 캠 굴대(캠이 끼워져 도는 기둥) + 위·아래 홈, 한 몸)", count=1, make=frame_print,
         pose="뒤판에 닿는 면을 바닥에 놓고 굴대가 위로 서게 뽑아요(허공을 받쳐 주는 가는 기둥인 받침(서포트)은 필요 없어요)"),
    dict(file="117-yoke.stl", label="요크(틀: 네모 테 + 롤러 기둥 둘 + 위·아래 막대, 한 몸)", count=1, make=yoke_print,
         pose="평평한 뒷면을 바닥에 놓고 기둥이 위로 서게 뽑아요(받침 없어요)"),
    dict(file="117-cam.stl", label="캠(바퀴살 여섯 + 앞 턱 + 손잡이 구멍, 한 몸)", count=1, make=cam_print,
         pose="앞면(넓은 턱 쪽)을 바닥에 놓고 뒤 통이 위로 오게 뽑아요(받침 없어요)"),
    dict(file="117-roller.stl", label="롤러(구멍 뚫린 통)", count=2, make=roller_print,
         pose="세워서 뽑아요(받침 없어요)"),
]


# ═════════════════ 무대·꼬치·고리(조립 좌표) ═════════════════
def axis_skewer():
    return _sk(AX[0], AX[1], -SK_BACK, AX_SK - SK_BACK)


def fix_skewers():
    return [_sk(*K.hole(h), -SK_BACK, FIX_SK - SK_BACK) for h in FIX_H]


def axis_ring():
    return _ring(AX[0], AX[1], RING_D0)


def board_slab():
    return _box3(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


def statics():
    st = {"뒤판": board_slab(), "바닥판": base_slab(), "받침틀": frame_solid(), "축 꼬치": axis_skewer(), "앞 고리": axis_ring()}
    for h, s in zip(FIX_H, fix_skewers()):
        st[f"{h} 꼬치"] = s
    return st


# ═════════════════ 움직임(실제 캠 단면과 롤러 원으로 잼) ═════════════════
@lru_cache(None)
def cam_section():
    """만든 캠 입체를 롤러가 닿는 높이(몸통 가운데)에서 잘라 얻은 바깥 윤곽을 0.04 mm 마다 찍은 점(축 기준)"""
    sl = K.D.man_slice(cam_local(), (C0 + CF) / 2)
    g = max(_slices(sl), key=lambda p: p.area)
    ring = g.exterior
    n = int(ring.length / 0.04)
    return np.array([ring.interpolate(i * ring.length / n).coords[0] for i in range(n)])


def _rot_pts(c_deg):
    p = cam_section()
    t = math.radians(c_deg)
    cs, sn = math.cos(t), math.sin(t)
    return p[:, 0] * cs - p[:, 1] * sn, p[:, 0] * sn + p[:, 1] * cs


def roller_limits(c_deg, ox=0.0, oy=0.0):
    """캠을 c 도 돌렸을 때 위 롤러 중심이 내려올 수 있는 가장 낮은 높이와 아래 롤러 중심이 올라올 수 있는 가장 높은 높이(축 기준).
    위 롤러 중심이 (0, yt) 이면 원 안(반지름 RR)에 캠 점이 없어야 함 → yt ≥ 캠 점 높이 + √(RR² − x²)"""
    x, y = _rot_pts(c_deg)
    x = x + ox
    y = y + oy
    m = np.abs(x) < RR
    s = np.sqrt(RR * RR - x[m] ** 2)
    return float((y[m] + s).max()), float((y[m] - s).min())


ROLL_PLAY = (ROLL_HOLE - 2 * PR) / 2      # 롤러가 기둥 위에서 움직이는 양 0.2
CAM_PLAY = (BORE_D - AXD) / 2             # 캠이 굴대 위에서 움직이는 양 0.2


def f_range(c_deg, ox=0.0, oy=0.0, play=False):
    """틀 가운데가 축보다 높은 양 f 가 가질 수 있는 범위(위 롤러가 캠 위에 얹힌 자리 ~ 아래 롤러가 캠 밑에 닿는 자리).
    play=True 면 롤러가 기둥 위에서, 캠이 굴대 위에서 노는 만큼(실제로 캠·롤러를 옮겨 잼)까지 더함"""
    if not play:
        yt, yb = roller_limits(c_deg, ox, oy)
        return yt - LY / 2, yb + LY / 2
    yt = roller_limits(c_deg, ox, oy - CAM_PLAY)[0] - ROLL_PLAY
    yb = roller_limits(c_deg, ox, oy + CAM_PLAY)[1] + ROLL_PLAY
    return yt - LY / 2, yb + LY / 2


def grav_f(c_deg, ox=0.0, oy=0.0):
    return f_range(c_deg, ox, oy)[0]


@lru_cache(None)
def simulate(direction=1, revs=3, step=0.5, mode="grav", play=False):
    n = int(round(360.0 * revs / step))
    out, f = [], None
    for k in range(n + 1):
        c = direction * step * k
        lo, hi = f_range(c, play=play)
        if f is None:
            f = lo
        f = lo if mode == "grav" else min(max(f, lo), hi)
        out.append((c, f))
    return tuple(out)


def _runs(vals, cond):
    n = len(vals)
    flags = [cond(v) for v in vals]
    if all(flags):
        return [n]
    k0 = flags.index(False)
    runs, run = [], 0
    for i in range(1, n + 1):
        if flags[(k0 + i) % n]:
            run += 1
        elif run:
            runs.append(run)
            run = 0
    if run:
        runs.append(run)
    return runs


TOL = 0.005


def _reversals(fs):
    """한 바퀴 동안 틀이 가는 방향(오름·내림)이 바뀐 횟수"""
    sgn = []
    for a, b in zip(fs, fs[1:] + fs[:1]):
        d = b - a
        if abs(d) > 1e-4:
            s = 1 if d > 0 else -1
            if not sgn or sgn[-1] != s:
                sgn.append(s)
    if len(sgn) > 1 and sgn[0] == sgn[-1]:
        sgn.pop()
    return len(sgn)


def motion_stats():
    step = 0.5
    per = int(round(360.0 / step))
    out = {}
    for mode, play in (("grav", False), ("push", True)):
        for dr in (1, -1):
            seq = simulate(dr, 3, step, mode, play)
            fs = [f for _, f in seq[per:2 * per]]
            hi, lo = max(fs), min(fs)
            top = _runs(fs, lambda v: v >= hi - TOL)
            bot = _runs(fs, lambda v: v <= lo + TOL)
            drift = max(abs(seq[per * r + j][1] - seq[per + j][1]) for r in (1, 2) for j in range(0, per, 20))
            out[(mode, dr)] = dict(hi=hi, lo=lo, stroke=hi - lo, top=[r * step for r in top], bot=[r * step for r in bot], drift=drift,
                                   rev=_reversals(fs))
    dev = [grav_f(0.5 * k) - model_lift(0.5 * k) for k in range(0, 720)]
    out["model_dev"] = max(dev) - min(dev)
    out["model_off"] = (max(dev) + min(dev)) / 2
    return out


def expected_dwell(tol=TOL):
    """원본 식으로 계산한, 틀이 꼭대기(바닥)에서 tol 안에 서 있는 캠 각(도): 머무는 각 40.5 + 코사인 곡선 처음 구간"""
    cs = np.arange(0.0, 360.0, 0.05)
    ls = np.array([model_lift(c) for c in cs])
    hi, lo = ls.max(), ls.min()
    th = float(np.sum(ls >= hi - tol)) * 0.05
    bo = float(np.sum(ls <= lo + tol)) * 0.05
    return th, bo


def idle_deg(c0, direction=1, play=True):
    """무게 없이(무대를 눕혔거나 틀이 걸려 안 내려올 때) 한 방향으로 c0 까지 돌린 뒤 반대로 돌릴 때 틀이 다시 움직이기까지 캠이 헛도는 각(도).
    롤러가 기둥 위에서, 캠이 굴대 위에서 노는 만큼까지 넣어 잼"""
    lo0, hi0 = f_range(c0, play=play)
    f = lo0 if direction == 1 else hi0
    st = 0.05
    k = 0
    while k < 3000:
        k += 1
        c = c0 - direction * st * k
        lo, hi = f_range(c, play=play)
        nf = min(max(f, lo), hi)
        if abs(nf - f) > 1e-6:
            return st * k
        f = nf
    return st * k


def idle_grav(c0):
    """무대를 세웠을 때(틀이 제 무게로 위 롤러를 캠에 얹음) 되돌리면 틀이 다시 움직이기까지 헛도는 각"""
    f = grav_f(c0)
    st = 0.05
    for k in range(1, 3000):
        nf = grav_f(c0 - st * k)
        if abs(nf - f) > 1e-6:
            return st * k
    return 999.0


# ═════════════════ 힘: 롤러가 캠에 닿는 방향, 구르는 조건, 안내에서 잠김 ═════════════════
R_HOLE = ROLL_HOLE / 2             # 롤러 구멍 반지름 4.0(기둥 반지름보다 0.2 큼)


def mu_eff(mu_pin):
    """롤러가 기둥 위에서 구를 때 캠 면에서 본 마찰 계수: 기둥과의 마찰 계수 × 구멍 반지름 ÷ 롤러 반지름"""
    return mu_pin * R_HOLE / RR


def mu_t(mu_pin, mu_c):
    """캠 면의 접선 힘 계수: 구를 수 있으면 구르는 쪽(작은 값), 못 구르면 미끄러짐(캠 마찰)"""
    return min(mu_eff(mu_pin), mu_c)


def contact_geom(c_deg, top):
    """캠을 c 도 돌렸을 때 롤러가 캠에 닿는 곳. 돌려주는 것: 캠이 롤러를 미는 단위 방향 n(세계), 접선 t(세계),
    압력각(도: n 이 위아래 줄과 이루는 각), 캠 안의 접점 P(캠 좌표), 접점의 법선 n_cam, 접선 t_cam"""
    a = (math.pi / 2 if top else 1.5 * math.pi) - math.radians(c_deg)
    n_c, t_c = pitch_normal(a)
    cp = pitch_pt(a) - RR * n_c
    cs, sn = math.cos(math.radians(c_deg)), math.sin(math.radians(c_deg))
    rot = np.array([[cs, -sn], [sn, cs]])
    n_w, t_w = rot @ n_c, rot @ t_c
    phi = math.degrees(math.acos(min(1.0, abs(n_w[1]))))
    return n_w, t_w, phi, cp, n_c, t_c


def slope(c_deg):
    """틀이 오르는 빠르기(mm 당 라디안): 원본 식을 캠 각으로 미분"""
    return (model_lift(c_deg + 0.05) - model_lift(c_deg - 0.05)) / math.radians(0.1)


def tunnel_ends(f):
    """요크 가운데 기준으로 두 막대가 홈 벽과 닿을 수 있는 네 곳의 높이"""
    yc = AX[1] + f
    top_end, bot_end = yc + HO + STEM_L, yc - HO - STEM_L
    (t0, t1), (b0, b1) = guide_span(0), guide_span(1)
    return [t0 - yc, min(t1, top_end) - yc, max(b0, bot_end) - yc, b1 - yc]


def jam_modes(ends):
    """두 홈 속 막대가 닿을 수 있는 두 곳 짝(끝 네 곳 × 왼·오른쪽 벽): 그 자세로 다른 끝에서 홈 밖으로 안 나가는 것만"""
    c = (TUN_W - STEM_W) / 2
    cts = [(k, w) for k in range(4) for w in (1, -1)]
    out = []
    for (k1, w1), (k2, w2) in itertools.combinations(cts, 2):
        if k1 == k2:
            continue
        y1, y2 = ends[k1], ends[k2]
        if w1 == w2:
            phi, a = 0.0, w1 * c
        else:
            phi = (w2 * c - w1 * c) / (y2 - y1)
            a = w1 * c - phi * y1
        if all(abs(a + phi * ye) <= c + 1e-9 for ye in ends):
            out.append(((k1, w1), (k2, w2)))
    return out


def jam_ratio(mode, ends, F, P, v, mu_g):
    """틀의 힘·돌림힘 균형. 캠이 롤러에 주는 힘 F(법선 힘을 1 로 둔 가로·세로 힘)가 틀의 점 P 에 걸림.
    홈 벽 반력 n(가로)과 마찰 mu_g·n(틀이 움직이는 방향 v 의 반대). 돌려주는 것: 막는 마찰의 합 ÷ 미는 힘의 세로 몫. 1 이상이면 잠김.
    벽 반력이 음수(벽이 당기는 일)이면 None"""
    rw = STEM_W / 2
    cols = []
    for k, w in mode:
        xk, yk = w * rw, ends[k]
        cols.append((-w, xk * (-v * mu_g) - yk * (-w)))
    a = np.array([[cols[0][0], cols[1][0]], [cols[0][1], cols[1][1]]])
    mc = P[0] * F[1] - P[1] * F[0]
    b = -np.array([F[0], mc])
    try:
        n = np.linalg.solve(a, b)
    except np.linalg.LinAlgError:
        return None
    if (n < -1e-9).any():
        return None
    drive = v * F[1]
    if drive <= 1e-9:
        return None
    return mu_g * float(n.sum()) / drive


def lock_scan(mt, mu_g, step=3.0):
    """한 바퀴를 step 도마다(두 방향, 접선 힘 방향 두 가지, 홈 벽 접촉 모든 짝으로) 잠김 비율을 구해 가장 큰 값과 자리를 돌려줌. mt = 캠 면의 접선 힘 계수"""
    best, at = 0.0, None
    for k in range(int(round(360.0 / step))):
        c = k * step
        sl = slope(c)
        if abs(sl) < 0.05:
            continue
        f = grav_f(c)
        ends = tunnel_ends(f)
        modes = jam_modes(ends)
        for direction in (1, -1):
            v = 1.0 if sl * direction > 0 else -1.0
            top = v > 0
            n_w, t_w, phi, _, _, _ = contact_geom(c, top)
            P0 = np.array([0.0, LY / 2 if top else -LY / 2]) - RR * n_w
            for sg in (1, -1):
                F = n_w + sg * mt * t_w
                vals = [jam_ratio(m, ends, F, P0, v, mu_g) for m in modes]
                vals = [q for q in vals if q is not None]
                if vals:
                    q = min(vals)           # 닿는 짝이 여럿이면 틀은 가장 덜 막히는 짝으로 움직인다
                    if q > best:
                        best, at = q, (c, direction, sg, phi)
    return best, at


def lock_mu(mt, step=3.0):
    """틀이 잠기기 시작하는 안내 마찰 계수(이 값 이상이면 아무리 세게 돌려도 틀이 안 움직이는 자리가 한 군데라도 생김)"""
    lo, hi = 0.05, 8.0
    if lock_scan(mt, hi, step)[0] < 1.0:
        return hi, None
    for _ in range(14):
        mid = (lo + hi) / 2
        if lock_scan(mt, mid, step)[0] >= 1.0:
            hi = mid
        else:
            lo = mid
    return hi, lock_scan(mt, hi, step)[1]


def max_pressure():
    best = (0.0, 0.0)
    for k in range(0, 720):
        c = 0.5 * k
        if abs(slope(c)) < 0.05:
            continue
        top = slope(c) > 0
        phi = contact_geom(c, top)[2]
        if phi > best[0]:
            best = (phi, c)
    return best


def force_held(mt):
    """틀을 꽉 잡아 못 움직이게 한 채 손잡이를 손 10 뉴턴으로 밀 때(앞으로도 거꾸로도), 캠이 롤러 하나에 주는 가장 큰 힘.
    한 바퀴 0.5도마다, 틀이 조금이라도 움직이는 모든 자리(쉬는 곳 끝의 거의 평평한 비탈까지)에서 쐐기 힘을 잼:
    손 돌림힘 = 힘 × (미는 방향의 지렛대 + 접선 힘 계수 × 접선 쪽 지렛대)"""
    T = HAND_N * HR
    best = (0.0, None)
    for k in range(720):
        c = 0.5 * k
        if abs(slope(c)) < 1e-3:
            continue
        for top in (True, False):
            n_w, t_w, phi, cp, n_c, t_c = contact_geom(c, top)
            lever = abs(cp[0] * n_c[1] - cp[1] * n_c[0]) + mt * abs(cp[0] * t_c[1] - cp[1] * t_c[0])
            N = T / lever
            if N > best[0]:
                best = (N, (c, top, phi, float(np.hypot(*cp))))
    return best


# ═════════════════ 응력 도구 ═════════════════
def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _dist(a, b, search=30.0):
    return float(a.min_gap(b, search))


def _modulus(g):
    """단면 g 를 가장 약한 방향으로 굽힐 때의 단면계수(mm 세제곱)"""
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


def _section_at(m, d):
    return K.D.man_slice(m, d)


def bridge_span(make, dz=0.4, tol=0.45):
    m = make()
    zt = m.bounding_box()[5]
    worst, at = 0.0, 0.0
    prev = None
    z = dz / 2
    while z < zt:
        sl = K.D.man_slice(m, z)
        if prev is not None:
            u = sl.difference(prev.buffer(tol))
            u = u.buffer(-0.05)
            if not u.is_empty and u.area > 0.3:
                lo, hi = 0.0, 40.0
                for _ in range(14):
                    mid = (lo + hi) / 2
                    if u.buffer(-mid).is_empty:
                        hi = mid
                    else:
                        lo = mid
                span = 2 * lo + 2 * tol
                if span > worst:
                    worst, at = span, z
        prev = sl
        z += dz
    return worst, at


def contact_centroid():
    """롤러와 캠 몸통이 앞뒤로 겹치는 구간의 가운데(롤러 힘이 걸리는 높이)"""
    return (max(RD0, C0) + min(RD1, CF)) / 2


def hand_d():
    """손가락이 꼬치를 미는 자리(손잡이 꼬치 끝 15 mm 의 가운데)"""
    return HANDLE_TIP - FINGER_LEN / 2


# ═════════════════ 검사 ═════════════════
def _wa(w):
    """낱말 뒤 「와/과」"""
    ch = w[-1]
    return w + ("과" if 0xAC00 <= ord(ch) <= 0xD7A3 and (ord(ch) - 0xAC00) % 28 else "와")


def _dyn(c, f, ox=0.0, oy=0.0, fx=0.0):
    """한 자세의 움직이는 부품들(조립 좌표). 요크(기둥 포함)·롤러는 틀을 따라 f 만큼, 캠·손잡이 꼬치는 c 도"""
    return {"요크": yoke_solid(f, fx), "위 롤러": roller_solid(True, f, fx), "아래 롤러": roller_solid(False, f, fx),
            "캠": cam_solid(c, ox, oy), "손잡이 꼬치": handle_solid(c, ox, oy)}


def _tilt(m, cx, cy, cd, ax_deg, th_deg):
    """입체 m 을 점 (cx, cy, cd) 를 지나고 xy 평면에서 ax_deg 방향인 축 둘레로 th_deg 만큼 기울임"""
    t = m.translate((-cx, -cy, -cd)).rotate((0, 0, -ax_deg)).rotate((th_deg, 0, 0)).rotate((0, 0, ax_deg))
    return t.translate((cx, cy, cd))


def check():
    rows = []
    ms = motion_stats()
    g1, g2 = ms[("grav", 1)], ms[("grav", -1)]
    p1, p2 = ms[("push", 1)], ms[("push", -1)]
    st0 = statics()

    # 1 자리
    pts = [AX] + [K.hole(h) for h in FIX_H]
    names = [K.name_of(*p) for p in pts]
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위(캠 축 K8, 받침틀 F8·P8). 캠 굴대와 위·아래 홈은 받침틀 한 몸이라 서로 어긋나지 않음",
                      all(names) and names[0] == AX_H and names[1:] == list(FIX_H),
                      f"{', '.join(str(n) for n in names)} (축은 모델에서 {math.hypot(AX[0] - M_AX[0], AX[1] - M_AX[1]):.1f} mm 위, 홈은 모델 높이 대신 "
                      f"위 {guide_span(0)[0]:g}~{guide_span(0)[1]:g}, 아래 {guide_span(1)[0]:g}~{guide_span(1)[1]:g})"))

    # 2 원본 치수(만든 입체를 잘라 잼)
    p = cam_section()
    rad = np.hypot(p[:, 0], p[:, 1])
    dia, dia_roll, wid = [], [], []
    solid_cam = Polygon(p)
    grown = solid_cam.buffer(RR, 256)
    for k in range(0, 360, 3):
        t = math.radians(k)
        ln = LineString([(-80 * math.cos(t), -80 * math.sin(t)), (80 * math.cos(t), 80 * math.sin(t))])
        dia.append(solid_cam.intersection(ln).length)
        dia_roll.append(grown.intersection(ln).length)
        rp = affinity.rotate(solid_cam, -k, origin=(0, 0))
        wid.append(rp.bounds[3] - rp.bounds[1])
    pitch_sum = [pitch(math.radians(k)) + pitch(math.radians(k + 180)) for k in range(0, 360, 1)]
    ok2 = (abs(rad.min() - RMIN) < 0.03 and abs(rad.max() - (RMIN + LIFT)) < 0.03 and max(dia_roll) - min(dia_roll) < 0.05 and abs(np.mean(dia_roll) - LP) < 0.05
           and abs(LP - 51.0) < 1e-9 and abs(LIFT - 14.0) < 1e-9 and max(pitch_sum) - min(pitch_sum) < 1e-9)
    rows.append(K.row("원본과 같은 캠(설계표의 지름 일정한 캠): 가장 작은 반지름 12.5, 가장 큰 반지름 26.5, 캠을 롤러 반지름(6)만큼 부풀린 모양(롤러 중심이 지나는 곡선)의 "
                      "축을 지나는 지름이 어느 방향으로 재도 51(= 두 롤러 중심 사이, 3도마다 120방향), 오가는 폭 14(만든 입체를 잘라 잼)",
                      ok2,
                      f"반지름 {rad.min():.2f}~{rad.max():.2f}, 부풀린 모양의 축을 지나는 지름 {min(dia_roll):.3f}~{max(dia_roll):.3f}(원본 식으로 {min(pitch_sum):.3f}~{max(pitch_sum):.3f}). "
                      f"캠 겉모습만 재면 축을 지나는 지름 {min(dia):.2f}~{max(dia):.2f}, 평행한 두 줄 사이 폭 {min(wid):.2f}~{max(wid):.2f} 로 조금 달라요(모델 설명의 39 는 가장 큰 값). "
                      f"롤러 중심 사이 {LP:g}(틀에서는 틈을 더해 {LY:g}), 오가는 폭 {LIFT:g}"))

    # 3 움직임 = 원본
    rows.append(K.row("틀 높이가 원본 식(키트 yokeLift117)과 같음: 캠을 0.5도마다 한 바퀴 돌려, 실제 캠 단면 위에 위 롤러 원을 얹어 잼(무대를 세워 틀이 제 무게로 얹힘)",
                      ms["model_dev"] < 0.02 and abs(g1["stroke"] - LIFT) < 0.02,
                      f"틀 높이와 원본 높이의 차가 늘 {ms['model_off']:+.2f} mm(= 한쪽 틈 {GAPS:g} 만큼 낮게 얹힘, 어긋남 폭 {ms['model_dev']:.4f}), 오간 거리 {g1['stroke']:.3f} mm(원본 {LIFT:g})"))
    ed_t, ed_b = expected_dwell()
    dw = g1["top"] + g1["bot"] + g2["top"] + g2["bot"]
    rows.append(K.row(f"한 바퀴에 한 번 오르고 한 번 내림(방향이 바뀌는 횟수 2), 꼭대기·바닥에서 쉼: 틀이 {TOL:g} mm 안에 서 있는 캠 각이 각각 약 {ed_t:.1f}도(원본: 머무는 40.5도 + 코사인 곡선 처음 구간)",
                      g1["rev"] == 2 and g2["rev"] == 2 and p1["rev"] == 2 and len(g1["top"]) == 1 and len(g1["bot"]) == 1 and len(g2["top"]) == 1 and len(g2["bot"]) == 1
                      and all(abs(v - ed_t) < 1.0 for v in dw),
                      f"방향이 바뀌는 횟수 반시계 {g1['rev']}·시계 {g2['rev']}번(한 번 오르고 한 번 내림), 반시계 위 {g1['top'][0]:.1f}도·아래 {g1['bot'][0]:.1f}도, "
                      f"시계 위 {g2['top'][0]:.1f}도·아래 {g2['bot'][0]:.1f}도(원본 식 {ed_t:.1f}도). 나머지 두 구간(각 약 {(360 - 2 * ed_t) / 2:.0f}도)에서 올라가고 내려가요"))
    drift = max(g1["drift"], g2["drift"], p1["drift"], p2["drift"])
    rows.append(K.row("거꾸로 돌려도, 이어 돌려도 같음: 시계 방향 오간 거리·자리가 같고 세 바퀴째까지 같은 각에서 틀 자리가 같음",
                      abs(g2["stroke"] - g1["stroke"]) < 0.01 and abs(g2["hi"] - g1["hi"]) < 0.01 and drift < 0.01,
                      f"시계 {g2['lo']:+.2f}~{g2['hi']:+.2f}, 반시계 {g1['lo']:+.2f}~{g1['hi']:+.2f}, 바퀴마다 어긋남 가장 큼 {drift:.4f} mm"))

    # 5 틈: 두 롤러와 캠 사이 한 바퀴 내내(만든 입체 단면 + 입체 거리)
    cam_poly = max(_slices(K.D.man_slice(cam_local(), (C0 + CF) / 2)), key=lambda q: q.area)
    rol_poly = max(_slices(K.D.man_slice(roller_local(), (RD0 + RD1) / 2)), key=lambda q: q.area)
    gaps_t, gaps_b, widr = [], [], []
    for k in range(0, 144):
        c = 2.5 * k
        lo, hi = f_range(c)
        f = (lo + hi) / 2
        cp = affinity.rotate(cam_poly, c, origin=(0, 0))
        gaps_t.append(cp.distance(affinity.translate(rol_poly, 0.0, f + LY / 2)))
        gaps_b.append(cp.distance(affinity.translate(rol_poly, 0.0, f - LY / 2)))
        widr.append(hi - lo)
    g3d = []
    for c in (0.0, 30.0, 57.5, 90.0, 160.0, 237.5, 300.0):
        lo, hi = f_range(c)
        f = (lo + hi) / 2
        cm = cam_solid(c)
        g3d += [_dist(cm, roller_solid(True, f), 2.0), _dist(cm, roller_solid(False, f), 2.0)]
    rows.append(K.row(f"롤러와 캠 사이 틈이 한 바퀴 내내 한쪽 {GAPS:g} mm: 두 롤러를 가운데에 두고 캠을 2.5도마다 돌려 만든 캠 단면과 롤러 단면의 거리를 위·아래 따로 재고, "
                      "7자세는 턱까지 붙은 캠 입체와 롤러 입체 사이 거리로도 잼",
                      min(gaps_t + gaps_b) > GAPS - 0.03 and max(gaps_t + gaps_b) < GAPS + 0.02 and min(g3d) > GAPS - 0.03 and max(g3d) < GAPS + 0.02,
                      f"단면: 위 롤러 {min(gaps_t):.3f}~{max(gaps_t):.3f}, 아래 롤러 {min(gaps_b):.3f}~{max(gaps_b):.3f} mm, 입체: {min(g3d):.3f}~{max(g3d):.3f} mm, "
                      f"틀이 움직일 수 있는 헐거움 {min(widr):.3f}~{max(widr):.3f} mm(= {2 * GAPS:g})"))

    # 6 헛도는 각(무게로 얹힐 때 / 무게 없이 밀려 다닐 때, 기둥·굴대 놀음까지)
    cs_idle = (20.0, 57.5, 100.0, 116.0)
    idle_g = [idle_grav(c0) for c0 in cs_idle]
    idle_p = [idle_deg(c0) for c0 in cs_idle]
    slack = p1["stroke"]
    sl_max = max(abs(slope(0.5 * k)) for k in range(720))
    tot_gap = 2 * GAPS + 2 * ROLL_PLAY + 2 * CAM_PLAY
    exp_idle = math.degrees(tot_gap / sl_max)
    rows.append(K.row(f"되돌릴 때 헛도는 각: 무대를 세우면 틀이 제 무게로 위 롤러를 캠에 얹고 있어 바로 따라옴(헛돎 0.1도 미만). 무게 없이 밀려만 다닐 때는 롤러 틈 {2 * GAPS:g} + 롤러가 기둥에서 노는 {2 * ROLL_PLAY:g} "
                      f"+ 캠이 굴대에서 노는 {2 * CAM_PLAY:g} = {tot_gap:g} mm 만큼 헛돎(롤러·캠을 실제로 옮겨 잼). 손잡이와 캠은 한 몸이라 그 사이 헛돎은 없음",
                      max(idle_g) < 0.1 and abs(slack - (LIFT - tot_gap)) < 0.03 and min(idle_p) >= exp_idle - 0.3,
                      f"세웠을 때 {', '.join(f'{v:.2f}' for v in idle_g)}도, 밀려 다닐 때 {', '.join(f'{v:.1f}' for v in idle_p)}도(캠 각 20·57.5·100·116도에서 되돌릴 때, "
                      f"틀이 가장 빠른 곳 계산 {exp_idle:.1f}도), 밀려 다닐 때 오간 거리 {slack:.2f} mm(= {LIFT:g} 빼기 {tot_gap:g})"))

    # 7 무게로 따라옴(빠르기)
    cs = np.arange(0.0, 360.0, 0.25)
    ls = np.array([model_lift(c) for c in cs])
    h = math.radians(0.25)
    acc = (np.roll(ls, -1) - 2 * ls + np.roll(ls, 1)) / h ** 2
    need = float(-acc.min())                       # 내려갈 때 필요한 가속(mm/라디안 제곱)
    w_max = math.sqrt(0.5 * 9810.0 / need)         # 중력의 절반으로 따라올 수 있는 가장 빠른 각속도
    rps = w_max / (2 * math.pi)
    rows.append(K.row("틀이 제 무게로 따라 내려옴: 틀이 내려가는 동안 위 롤러를 누르는 것은 틀 무게뿐이고 홈 벽 마찰은 이 누르는 힘에 비례해서(마찰 0.5 라도) 틀은 늘 내려와요. "
                      "빨리 돌리면 내려가는 가속이 중력의 절반을 넘지 않는 빠르기까지 위 롤러가 캠에서 안 뜸",
                      rps >= 1.0,
                      f"내려가는 곳의 가장 큰 가속은 캠 각 1 라디안 제곱당 {need:.1f} mm 라서, 1초에 {rps:.1f} 바퀴보다 천천히 돌리면 위 롤러가 캠에 붙어 내려와요(더 빠르면 아래 롤러가 받쳐 끌어내려요)"))

    # 8 롤러가 구름(기둥 위)
    roll_rows, ok8 = [], True
    for mu_pin in MU_LIST:
        for mu_c in MU_LIST:
            r_ = mu_c / mu_eff(mu_pin)
            roll_rows.append(f"기둥 {mu_pin:g}·캠 {mu_c:g}: {mu_eff(mu_pin):.3f} 대 {mu_c:g}({r_:.2f}배)")
            if mu_pin == mu_c and r_ < 1.2:
                ok8 = False
    rows.append(K.row("롤러가 출력 기둥 위에서 구름: 같은 플라스틱끼리(기둥과 캠의 마찰 계수가 같을 때, 0.3·0.5) 롤러를 돌리는 데 드는 마찰(마찰 계수 곱하기 구멍 반지름 나누기 롤러 반지름)이 "
                      "캠이 줄 수 있는 마찰의 1.2분의 1 이하. 기둥만 거칠면 롤러가 미끄러질 수 있지만, 그때도 틀이 안 잠기는지 따로 잼(아래 잠김 검사)",
                      ok8,
                      f"구멍 반지름 {R_HOLE:.1f} 나누기 롤러 반지름 {RR:g} 은 {R_HOLE / RR:.3f}(꼬치 둘레를 돌 때 0.47 보다 커짐). " + "; ".join(roll_rows)))

    # 9 부품 겹침
    worst, where, npair = 0.0, "", 0
    order = list(_dyn(0.0, 0.0))
    for k in range(0, 72):
        c = 5.0 * k
        lo, hi = f_range(c)
        for f in (lo + 0.005, hi - 0.005):
            dyn = _dyn(c, f)
            for i_, a_ in enumerate(order):
                oth = [(b_, dyn[b_]) for b_ in order[i_ + 1:]] + list(st0.items())
                for b_, m_ in oth:
                    v = _vol(dyn[a_], m_)
                    npair += 1
                    if v > worst:
                        worst, where = v, f"{_wa(a_)} {b_}({c:.0f}도)"
    rows.append(K.row(f"부품끼리 겹침 0: 요크(기둥)·롤러·캠·손잡이 꼬치와 받침틀·꼬치·고리·뒤판·바닥판, 쌍마다 따로(한 바퀴 72자세, 롤러가 캠 위에 얹힐 때와 아래에 닿을 때 둘 다, {npair}쌍). "
                      "롤러와 기둥, 캠과 굴대·축 꼬치, 손잡이 꼬치와 캠 구멍도 합치지 않고 따로 잼",
                      worst < 0.01, f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}"))

    # 10 놀음
    worst_p, where_p, npp = 0.0, "", 0
    for ox, oy in ((CAM_PLAY, 0.0), (-CAM_PLAY, 0.0), (0.0, CAM_PLAY), (0.0, -CAM_PLAY)):
        for fx in ((TUN_W - STEM_W) / 2, -(TUN_W - STEM_W) / 2):
            for rdx, rdy in ((ROLL_PLAY, 0.0), (-ROLL_PLAY, 0.0), (0.0, ROLL_PLAY), (0.0, -ROLL_PLAY)):
                for k in range(0, 24, 2):
                    c = 15.0 * k
                    lo, hi = f_range(c, ox - fx - rdx, oy - rdy)
                    for f in (lo + 0.005, hi - 0.005):
                        yk = yoke_solid(f, fx)
                        rt, rb = roller_solid(True, f, fx + rdx, rdy), roller_solid(False, f, fx + rdx, rdy)
                        cm, hd = cam_solid(c, ox, oy), handle_solid(c, ox, oy)
                        for nm_, a_, b_ in (("요크와 받침틀", yk, st0["받침틀"]), ("요크와 캠", yk, cm), ("위 롤러와 캠", rt, cm), ("아래 롤러와 캠", rb, cm),
                                            ("위 롤러와 요크", rt, yk), ("아래 롤러와 요크", rb, yk), ("캠과 받침틀", cm, st0["받침틀"]),
                                            ("손잡이 꼬치와 요크", hd, yk), ("캠과 앞 고리", cm, st0["앞 고리"])):
                            v = _vol(a_, b_)
                            npp += 1
                            if v > worst_p:
                                worst_p, where_p = v, f"{nm_}({c:.0f}도)"
    rows.append(K.row(f"놀음이 있어도 걸리지 않음: 캠이 굴대 위에서 {CAM_PLAY:g} mm, 롤러가 기둥 위에서 {ROLL_PLAY:g} mm, 요크가 홈 속에서 옆으로 {(TUN_W - STEM_W) / 2:g} mm 씩 어긋난 모든 짝(한 바퀴 12자세)",
                      worst_p < 0.01, f"{npp}쌍 재어 겹친 부피 가장 큼 {worst_p:.4f} 세제곱 mm {where_p}"))

    # 11 안 잠김
    phi_max, c_phi = max_pressure()
    lk = {mp: lock_mu(mu_t(mp, 0.5)) for mp in MU_LIST}
    lk_slide = lock_mu(0.5)
    sc = {(mp, mg): lock_scan(mu_t(mp, 0.5), mg)[0] for mp in MU_LIST for mg in MU_LIST}
    mu_lock_min = min([v[0] for v in lk.values()] + [lk_slide[0]])
    rows.append(K.row(f"안 잠김: 캠이 롤러를 미는 방향이 위아래 줄에서 가장 기운 자리(압력각 {phi_max:.1f}도, 캠 {c_phi:.1f}도 근처)를 포함해 한 바퀴 3도마다, 앞으로·거꾸로, "
                      "접선 힘 방향 두 가지, 홈 끝 여덟 곳 가운데 두 곳이 닿는 모든 자세로 힘·돌림힘 균형을 풀어, 틀이 잠기기 시작하는 홈 마찰 계수가 0.5 의 1.4배(0.7) 이상. "
                      "롤러가 구를 때(기둥 마찰 0.3·0.5)와 롤러가 안 돌고 미끄러질 때(캠 마찰 0.5) 모두",
                      mu_lock_min >= 0.5 * 1.4 and all(v < 0.5 for v in sc.values()),
                      f"잠기기 시작하는 홈 마찰 계수: 구를 때 {', '.join(f'기둥 마찰 {mp:g}이면 {lk[mp][0]:.2f}' for mp in MU_LIST)}, 미끄러질 때 {lk_slide[0]:.2f}(0.7 이상이면 통과). "
                      + ", ".join(f"홈 {mg:g}·기둥 {mp:g}: 막는 마찰이 미는 힘의 {sc[(mp, mg)]:.2f}배" for mp in MU_LIST for mg in MU_LIST)))

    # 12 홈 꿰임
    fs = [f for _, f in simulate(1, 3, 0.5, "push", True)] + [f for _, f in simulate(1, 3, 0.5, "grav", False)]
    fmax, fmin = max(fs), min(fs)
    (t0, t1), (b0, b1) = guide_span(0), guide_span(1)
    eng_top = (AX[1] + fmin + HO + STEM_L) - t0
    eng_bot = b1 - (AX[1] + fmax - HO - STEM_L)
    gap_top = t0 - (AX[1] + fmax + HO)
    gap_bot = (AX[1] + fmin - HO) - b1
    base_gap = AX[1] + fmin - HO - STEM_L - K.BASE_TOP
    top_in = AX[1] + fmax + HO + STEM_L
    g_base = b0 - K.BASE_TOP
    g_top = K.BOARD_Y[1] - t1
    rows.append(K.row("막대가 늘 홈을 8 mm 넘게 꿰고, 요크 테는 홈 벽에서 4 mm 넘게 떨어지고, 아래 막대 끝·받침틀은 바닥판 위, 위 막대 끝·받침틀은 뒤판 안",
                      eng_top >= 8.0 and eng_bot >= 8.0 and gap_top >= 4.0 and gap_bot >= 4.0 and base_gap >= 2.0 and top_in <= K.BOARD_Y[1] and g_base >= 2.0 and g_top >= 2.0,
                      f"꿰인 길이 위 {eng_top:.1f}·아래 {eng_bot:.1f} mm, 요크 테와 홈 사이 위 {gap_top:.1f}·아래 {gap_bot:.1f} mm, 아래 막대 끝이 바닥판 위 {base_gap:.1f} mm, "
                      f"위 막대 끝 가장 높이 {top_in:.1f} mm(뒤판 끝 {K.BOARD_Y[1]:g}). 받침틀 {b0:g}~{t1:g} mm, 바닥판까지 {g_base:.1f}, 뒤판 위 끝까지 {g_top:.1f} mm"))

    # 13 앞뒤 쌓기와 빠지지 않음
    fl_cover = []
    for k in range(0, 72):
        c = 5.0 * k
        lo, hi = f_range(c, play=True)
        flp = affinity.rotate(cam_outline().buffer(FW, 64), c, origin=(0, 0))
        for f in (lo, hi):
            for top in (True, False):
                for dy in (ROLL_PLAY, -ROLL_PLAY):
                    yc = f + (LY / 2 if top else -LY / 2) + dy
                    face = circ(RR, 96, 0.0, yc).difference(circ(R_HOLE, 64, 0.0, yc))
                    lens = flp.intersection(face)
                    fl_cover.append(lens.area)
    ok13 = (abs(YD0 - PT - 0.4) < 1e-9 and RD0 - YD1 >= 0.35 and C0 - YD1 >= 0.9 and CF - RD1 >= 0.9 and CF - POST_TIP >= 1.4
            and C0 <= RD0 + 1.0 and abs(BOSS_TIP - (CFR - LIP - 0.3)) < 1e-9 and HUB_BACK - PT >= 0.25 and WALL_TOP - YD1 >= 0.9
            and RING_D0 >= CFR and (AX_SK - SK_BACK) - (RING_D0 + RING_T) >= 4.5 and min(fl_cover) >= 2.0)
    rows.append(K.row("앞뒤 쌓기: 뒤에서 앞으로 받침틀 판, 요크, 롤러와 캠 몸통(같은 높이), 캠 턱, 앞 고리. 롤러는 기둥에 끼워 요크와 턱 사이에 갇히고, 턱이 한 바퀴 내내 두 롤러 앞면을 덮음"
                      "(틈·놀음을 모두 넣고 72자세, 덮는 넓이 2 제곱 mm 이상). 축 꼬치는 앞 고리 앞으로 4.5 mm 넘게 나옴",
                      ok13,
                      f"받침틀 판 0~{PT:g}, 요크 {YD0:g}~{YD1:g}, 롤러 {RD0:g}~{RD1:g}(기둥 끝 {POST_TIP:g}), 캠 통 {HUB_BACK:g}~, 캠 몸통 {C0:g}~{CF:g}, 턱 {CF:g}~{CFR:g}(굴대 끝 {BOSS_TIP:g}), "
                      f"앞 고리 {RING_D0:g}~{RING_D0 + RING_T:g}, 축 꼬치 앞끝 {AX_SK - SK_BACK:g}, 홈 벽 높이 {WALL_TOP:g}. 롤러 앞면을 턱이 덮는 넓이 가장 작아도 {min(fl_cover):.1f} 제곱 mm"))

    # 14 기울어도 닿지 않음(실제 입체를 기울여 잼)
    th_r = math.degrees((ROLL_HOLE - 2 * PR) / RL)
    bore_len = (CFR - LIP) - HUB_BACK
    th_c = math.degrees((BORE_D - AXD) / bore_len)
    th_cr = math.radians(th_c)
    back = HUB_BACK - PT - HUB_R * math.sin(th_cr) - 0.01   # 기운 캠을 뒤로 밀어 통 가장자리가 판에 닿을 때까지
    fl_local = cam_local() ^ _box3(-80, 80, -80, 80, CF - 0.005, CFR + 1.0)
    room = (CF - back) - YD1
    worst_t, where_t, nt = 0.0, "", 0
    for c in (0.0, 45.0, 90.0, 135.0, 180.0, 225.0, 270.0, 315.0):
        lo, hi = f_range(c)
        f = (lo + hi) / 2
        yk = yoke_solid(f)
        tc = (AX[0], AX[1], (HUB_BACK + CFR - LIP) / 2 - back)
        for axd in (0.0, 90.0):
            for sgn in (1, -1):
                cm = _tilt(cam_solid(c, dd=-back), *tc, axd, sgn * th_c)
                fl = _tilt(fl_local.rotate((0, 0, c)).translate((AX[0], AX[1], -back)), *tc, axd, sgn * th_c)
                for top in (True, False):
                    ry = roller_y(top, f)
                    dmid = YD1 + room / 2                      # 롤러를 요크 앞면과 (밀린) 턱 사이 가운데에
                    rd = (RD0 + RD1) / 2 - dmid
                    for rax in (axd, axd + 45.0, axd + 90.0):
                        for rs in (1, -1):
                            ro = _tilt(roller_solid(top, f, dd=-rd), AX[0], ry, dmid, rax, rs * th_r)
                            for nm_, a_, b_ in (("롤러와 턱", ro, fl), ("롤러와 요크", ro, yk)):
                                v = _vol(a_, b_)
                                nt += 1
                                if v > worst_t:
                                    worst_t, where_t = v, f"{nm_}({c:.0f}도)"
                for nm_, b_ in (("요크", yk), ("받침틀", st0["받침틀"]), ("앞 고리", st0["앞 고리"])):
                    v = _vol(cm, b_)
                    nt += 1
                    if v > worst_t:
                        worst_t, where_t = v, f"캠과 {nm_}({c:.0f}도)"
    rows.append(K.row("기울어도 닿지 않음(입체를 실제로 기울여 잼): 롤러는 구멍 틈 0.4 나누기 받침 길이 7 만큼, 캠은 굴대 구멍 틈 0.4 나누기 구멍 길이만큼 기울이고, "
                      "기운 캠을 뒤로 밀어 통 가장자리가 받침틀 판에 닿게 한 채로, 롤러가 요크 앞면과 캠 턱 사이에서 끼지 않고(롤러와 캠 몸통은 원래 닿으며 미는 사이라 따로 보지 않음), 캠이 요크·받침틀·고리에 안 닿음",
                      worst_t < 0.01,
                      f"롤러 {th_r:.2f}도(구멍 지름 {ROLL_HOLE:g}, 기둥 {2 * PR:g}, 받침 길이 {RL:g}), 캠 {th_c:.2f}도(구멍 길이 {bore_len:.1f}). 롤러가 낄 자리 {room:.1f} mm(롤러 길이 {RL:g}). "
                      f"{nt}쌍 재어 겹친 부피 가장 큼 {worst_t:.4f} 세제곱 mm {where_t}"))

    # 15 손잡이
    hg_, hb_, near = 9e9, 9e9, ""
    tip = HANDLE_TIP
    others = dict(st0)
    for k in range(0, 36):
        c = 10.0 * k
        hx, hy = handle_pos(c)
        finger = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((hx, hy, tip - FINGER_LEN))
        dy = _dyn(c, grav_f(c))
        oth = dict(others)
        oth.update({n_: dy[n_] for n_ in ("요크", "위 롤러", "아래 롤러", "캠")})
        for n_, o in oth.items():
            d_ = _dist(finger, o, 30.0)
            if d_ < hg_:
                hg_, near = d_, n_
        hb_ = min(hb_, hy - K.BASE_TOP)
    rows.append(K.row("손잡이: 꼬치 손잡이가 축에서 18 mm 이상, 캠 구멍에 8 mm 넘게 물림, 꼬치 끝은 뒤판에서 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 "
                      "캠·요크·롤러·받침틀·축 꼬치·앞 고리·뒤판·바닥판에서 12 mm 이상(36자세), 손잡이 높이 바닥판 위 12 mm 이상",
                      HR >= 18.0 and CFR - H_D0 >= 8.0 and tip <= 60.0 and hg_ >= 12.0 and hb_ >= 12.0,
                      f"손잡이가 축에서 {HR:g} mm, 캠 구멍에 {CFR - H_D0:.1f} mm 물림, 꼬치 끝 뒤판에서 {tip:g} mm, 손가락 원기둥은 가장 가까운 것({near})에서 {hg_:.1f} mm, "
                      f"손잡이가 가장 낮을 때 바닥판 위 {hb_:.0f} mm"))

    # 16 힘이 지나가는 길(손 10 뉴턴, 틀을 꽉 잡고 억지로 돌릴 때)
    T = HAND_N * HR
    nh = {(mp, mc_): force_held(mu_t(mp, mc_)) for mp in MU_LIST for mc_ in MU_LIST}
    (nmax, nat) = max(nh.values(), key=lambda v: v[0])
    zc = contact_centroid()
    hd_ = hand_d()
    # 롤러 기둥(세워 뽑음, 층을 가로지름): 실제 요크 입체를 기둥 뿌리 바로 위에서 잘라 단면계수
    sl_post = [q for q in _slices(K.D.man_slice(yoke_local(), YD1 + 0.3)) if q.distance(Point(0.0, LY / 2)) < 0.01]
    w_post = _modulus(sl_post[0])
    post_sig = nmax * (zc - YD1) / w_post
    # 받침틀 굴대(세워 뽑음): 뿌리 바로 위에서 자른 실제 단면
    sl_boss = [q for q in _slices(K.D.man_slice(frame_solid(), PT + 0.3)) if q.distance(Point(*AX)) < AXD]
    w_boss = _modulus(sl_boss[0])
    m_boss = nmax * (zc - PT) + HAND_N * (hd_ - PT)
    boss_sig = m_boss / w_boss
    # 손잡이 꼬치: 캠 앞면에서 손가락 자리까지
    w_sk = math.pi * K.SKEWER_D ** 3 / 32.0
    hsk_sig = HAND_N * (hd_ - CFR) / w_sk
    # 축 꼬치: 굴대 속에서 굴대와 함께 휨 — 굳기 몫만큼(꼬치를 굳게, 출력을 무르게 잡아 꼬치 몫을 크게)
    i_sk = math.pi * K.SKEWER_D ** 4 / 64.0
    i_boss = math.pi * (AXD ** 4 - K.FIT_D ** 4) / 64.0
    share = E_BAMBOO * i_sk / (E_BAMBOO * i_sk + E_PLA * i_boss)
    ax_sig = share * m_boss / w_sk
    # 받침틀 판: 굴대 뿌리의 휨을 판이 축을 지나는 가로·세로 단면으로 받음(층을 따라감)
    plan_f = frame_plan()
    wl = []
    for ln in (LineString([(-200, AX[1]), (200, AX[1])]), LineString([(AX[0], -50), (AX[0], 250)])):
        L_ = plan_f.intersection(ln).length
        wl.append(L_ * PT ** 2 / 6.0)
    plate_sig = m_boss / min(wl)
    # 캠 가장자리(살 4, 몸통 두께): 롤러 힘을 바퀴살 사이에서 받는 휨(양 끝 고정 보 어림, 창 가장 긴 곳)
    Lw = 0.0
    for w in _slices(cam_windows()):
        pts_ = list(w.convex_hull.exterior.coords)
        Lw = max(Lw, max(math.dist(a, b) for a in pts_ for b in pts_))
    rim_sig = nmax * Lw / 8.0 / ((CF - C0) * RIM_W ** 2 / 6.0)
    # 손잡이 구멍: 꼬치가 구멍 벽을 미는 압력
    dep = CFR - H_D0
    m_h = HAND_N * (hd_ - CFR)
    hole_p = 6.0 * m_h / (K.FIT_D * dep ** 2) + HAND_N / (K.FIT_D * dep)
    # 요크 가로대(눕혀 뽑아 층을 따라 휨, 15 미만): 롤러 힘이 가운데 기둥에 걸리고, 옆 테가 양 끝을 받침.
    # 끝이 고정일 때와 그냥 얹혔을 때의 굽힘 중 큰 쪽을 자리마다 잡고, 실제 요크 평면을 세로로 잘라 높이를 잼
    yp = yoke_plan()
    Lb = 2 * WX + SB
    cb_sig, cb_at = 0.0, 0.0
    for k in range(0, 61):
        x_ = (WX - 0.01) * k / 60.0
        h_ = yp.intersection(LineString([(x_, 0.0), (x_, HO + STEM_L + 1)])).length
        a_ = Lb / 2 - x_
        m_ = max(nmax * a_ / 2, abs(nmax * a_ / 2 - nmax * Lb / 8))
        sg_ = m_ / (YT * h_ ** 2 / 6.0)
        if sg_ > cb_sig:
            cb_sig, cb_at = sg_, x_
    sb_sig = (nmax / 2) / (SB * YT)
    # 요크 막대: 롤러 힘의 옆 성분(압력각·마찰)과 손 10 뉴턴을 홈 입구가 받음 — 막대 뿌리에서 홈 입구까지
    lat = 0.0
    for k in range(720):
        c = 0.5 * k
        if abs(slope(c)) < 1e-3:
            continue
        for top in (True, False):
            n_w, t_w, phi, cp, n_c, t_c = contact_geom(c, top)
            for mp in MU_LIST:
                for mc_ in MU_LIST:
                    mt = mu_t(mp, mc_)
                    lever = abs(cp[0] * n_c[1] - cp[1] * n_c[0]) + mt * abs(cp[0] * t_c[1] - cp[1] * t_c[0])
                    N_ = T / lever
                    lat = max(lat, N_ * (abs(math.sin(math.radians(phi))) + mt * abs(math.cos(math.radians(phi)))))
    lat += HAND_N
    arm_s = max((guide_span(0)[0] - AX[1]) - (HO - LIFT / 2 - 0.5), (AX[1] - guide_span(1)[1]) - (HO - LIFT / 2 - 0.5)) + 1.0
    st_sig = lat * arm_s / (YT * STEM_W ** 2 / 6.0)
    # 받침틀을 뒤판에서 들뜨게 하는 힘(가장 먼 모서리를 받침으로 F8·P8 이 버팀) — 적기만 함
    pull = m_boss / (ARM_HW + abs(K.hole(FIX_H[0])[0]))
    ok16 = post_sig < 10.0 / 1.1 and boss_sig < 10.0 / 1.1 and hsk_sig < SK_LIMIT / 1.1 and ax_sig < SK_LIMIT / 1.1 and plate_sig < 10.0 / 1.1 and rim_sig < 15.0 / 1.1 and hole_p < 10.0 \
        and cb_sig < 15.0 / 1.1 and sb_sig < 15.0 / 1.1 and st_sig < 15.0 / 1.1
    rows.append(K.row(f"손 10 뉴턴(1 킬로그램짜리 물건 무게쯤)으로 틀을 꽉 잡아 둔 채 억지로 돌려도(앞으로·거꾸로, 쉬는 곳 끝의 거의 평평한 비탈까지 한 바퀴 내내, 마찰 0.3·0.5 모든 짝) "
                      f"힘이 지나가는 길 전체가 버팀: 롤러 기둥·받침틀 굴대(세워 뽑아 층을 가로지름, 10 미만), 받침틀 판(10 미만), 캠 가장자리·요크 가로대·옆 테·막대(눕혀 뽑아 층을 따라감, 15 미만), 손잡이 꼬치·축 꼬치(대나무 한도 {SK_LIMIT:g} 미만), "
                      "모두 한도의 1.1분의 1 아래",
                      ok16,
                      f"캠이 롤러 하나를 미는 힘 가장 커서 {nmax:.0f} 뉴턴(손 돌림힘 {T:g} 뉴턴밀리미터, 캠 {nat[0]:.1f}도, 압력각 {nat[2]:.1f}도, 축에서 {nat[3]:.1f} mm). "
                      f"롤러 기둥 {post_sig:.1f}(지름 {2 * PR:g}, 뿌리에서 힘까지 {zc - YD1:.1f} mm), 굴대 뿌리 {boss_sig:.1f}(롤러 힘 {nmax * (zc - PT):.0f} + 손 {HAND_N * (hd_ - PT):.0f} 뉴턴밀리미터를 더해서), "
                      f"받침틀 판 {plate_sig:.1f}, 캠 가장자리 {rim_sig:.1f}(창 길이 {Lw:.0f} mm), "
                      f"요크 가로대 {cb_sig:.1f}(받침 사이 {Lb:g} mm, 가운데에서 {cb_at:.1f} mm 자리), 옆 테 당김 {sb_sig:.1f}, "
                      f"요크 막대 {st_sig:.1f}(옆으로 미는 힘 {lat:.0f} 뉴턴이 뿌리에서 {arm_s:.1f} mm), 손잡이 꼬치 {hsk_sig:.1f}(캠 앞면에서 {hd_ - CFR:.1f} mm, 가장 가는 {K.SKEWER_D:g} mm 꼬치로), "
                      f"축 꼬치 {ax_sig:.1f}(굴대 속에서 굴대와 함께 휘어 굽힘의 100 가운데 {share * 100:.0f} 만 받음), 손잡이 구멍 벽 누름 {hole_p:.1f} — 모두 1 제곱밀리미터당 뉴턴. "
                      f"이때 F8·P8 꼬치가 받침틀을 붙잡는 힘은 {pull:.0f} 뉴턴쯤이에요"))

    # 17 조립 경로(무대를 뒤로 눕힌 채)
    q = {}
    fr = st0["받침틀"]
    q["받침틀 대기"] = max(_vol(fr.translate((0, 0, dz)), m_) for dz in (40.0, 20.0, 5.0, 0.5) for m_ in (board_slab(), base_slab()))
    q["받침틀 꼬치"] = max(_vol(s_.translate((0, 0, dz)), m_) for s_ in fix_skewers() for dz in (40.0, 20.0, 10.0, 0.0) for m_ in (fr,))
    q["축 꼬치"] = max(_vol(axis_skewer().translate((0, 0, dz)), m_) for dz in (40.0, 20.0, 10.0, 0.0) for m_ in (fr,))
    base_stat = [fr, axis_skewer()] + fix_skewers()
    f0 = grav_f(0.0) + 0.3
    q["요크 놓기"] = max(_vol(yoke_solid(f0).translate((0, 0, dz)), s_) for dz in (50.0, 35.0, 20.0, 10.0, 4.0, 0.0) for s_ in base_stat)
    q["롤러 끼움"] = max(_vol(roller_solid(t, f0, dd=dz), m_) for t in (True, False) for dz in (30.0, 12.0, 6.0, 3.0, 0.0)
                      for m_ in [yoke_solid(f0)] + base_stat)
    ca = cam_solid(0.0)
    q["캠 끼움"] = max(_vol(ca.translate((0, 0, dz)), m_) for dz in (45.0, 30.0, 20.0, 12.0, 8.0, 4.0, 2.0, 0.0)
                    for m_ in [yoke_solid(f0), roller_solid(True, f0), roller_solid(False, f0)] + base_stat)
    q["앞 고리"] = max(_vol(axis_ring().translate((0, 0, dz)), m_) for dz in (20.0, 8.0, 0.0) for m_ in (axis_skewer(), ca, fr))
    q["손잡이 꼬치"] = max(_vol(handle_solid(0.0).translate((0, 0, dz)), m_) for dz in (40.0, 20.0, 5.0, 0.0) for m_ in (ca, axis_ring(), yoke_solid(f0), fr))
    qmax = max(q.values())
    rows.append(K.row("조립 순서가 입체 경로로 됨(무대를 뒤로 눕힌 채, 모두 앞에서 넣음): ① 받침틀 ② F8·P8 꼬치 ③ 축 꼬치 ④ 요크를 받침틀 위 홈에 ⑤ 롤러를 요크 기둥에 ⑥ 캠을 굴대에, 몸통은 두 롤러 사이로·턱은 롤러 앞으로 "
                      "⑦ 앞 고리 ⑧ 손잡이 꼬치",
                      qmax < 0.01,
                      "경로를 따라 겹친 부피 가장 큼 " + f"{qmax:.4f} 세제곱 mm(" + ", ".join(f"{k_} {v_:.3f}" for k_, v_ in q.items()) + ")"))

    # 18 살 두께
    thin = {"받침틀": K.D.thin_area(frame_plan(), 2.0), "요크": K.D.thin_area(yoke_plan(), 2.0), "캠": K.D.thin_area(cam_plan(), 2.0),
            "캠 턱": K.D.thin_area(flange_plan(True), 2.0), "롤러": K.D.thin_area(circ(RR, 128).difference(circ(R_HOLE, 96)), 2.0),
            "캠 통": K.D.thin_area(circ(HUB_R, 96).difference(circ(BORE_D / 2, 96)), 2.0)}
    pad_wall = min(math.hypot(*K.hole(FIX_H[0])) - 0.0, 1e9)
    wl_ = {"롤러 구멍~바깥": RR - R_HOLE, "롤러 길이": RL, "요크 두께": YT, "요크 막대 폭": STEM_W, "기둥 둘레 받침": BOSS_R - PR,
           "캠 가장자리 살": RIM_W, "바퀴살": SPOKE_W, "캠 몸통 두께": CF - C0, "캠 턱 두께": FT, "캠 앞 막음": LIP, "캠 통 벽": HUB_R - BORE_D / 2,
           "손잡이 구멍 바닥": FLOOR, "손잡이 구멍 둘레": HPAD_R - K.FIT_D / 2, "굴대 벽": AXD / 2 - K.FIT_D / 2, "받침틀 판": PT,
           "홈 벽": STRIP_HW - TUN_W / 2, "F8·P8 받침 벽": PAD_R - K.FIT_D / 2}
    w_min = {"받침틀": K.min_wall(frame_plan()), "요크": K.min_wall(yoke_plan()), "캠": K.min_wall(cam_plan())}
    rows.append(K.row("살 두께 2 mm 이상(받침틀 판·홈 벽·굴대·받침, 요크 테·막대·기둥, 롤러 통, 캠 가장자리·바퀴살·턱·통·손잡이 구멍 둘레)",
                      min(wl_.values()) >= 2.0 - 1e-9 and max(thin.values()) < 1.0 and min(w_min.values()) >= 2.0,
                      ", ".join(f"{k_} {v_:.1f}" for k_, v_ in wl_.items()) + " mm. 가장 얇은 살(입체 단면) " + ", ".join(f"{k_} {v_:.1f}" for k_, v_ in w_min.items())
                      + ". 2 mm 보다 얇은 곳의 넓이(제곱 mm): " + ", ".join(f"{k_} {v_:.2f}" for k_, v_ in thin.items())))

    # 19 STL·출력판·받침
    wt = {p_["file"]: _watertight(p_["make"]()) for p_ in PARTS}
    sizes = {}
    for p_ in PARTS:
        bb = p_["make"]().bounding_box()
        sizes[p_["file"]] = (max(bb[3] - bb[0], bb[4] - bb[1]), bb[2])
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 256 mm 출력판 안, 바닥 높이 0", all(wt.values()) and all(v[0] <= K.BED - 6 and abs(v[1]) < 1e-6 for v in sizes.values()),
                      ", ".join(f"{k.replace('117-', '').replace('.stl', '')} {'예' if v else '아니오'}({sizes[k][0]:.0f} mm)" for k, v in wt.items())))
    br = {p_["file"]: bridge_span(p_["make"]) for p_ in PARTS}
    rows.append(K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분(공중에 걸친 다리)의 가장 넓은 폭이 10 mm 이하(입체를 0.4 mm 마다 잘라 잼)",
                      all(v[0] <= 10.0 for v in br.values()),
                      ", ".join(f"{k.replace('117-', '').replace('.stl', '')} {v[0]:.1f} mm(뽑는 높이 {v[1]:.1f})" for k, v in br.items())))

    # 20 꼬치
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    sk_txt = GUIDE["steps"][0]
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판에서 앞으로 내민 길이 60 mm 이내, 꼬치 자르기 글의 길이·개수가 표와 같음, 뒤판 뒤로 2 mm 나옴",
                      lens_ok and max(AX_SK - SK_BACK, FIX_SK - SK_BACK, HANDLE_TIP) <= 60.0 and all(f"{s_['len']} mm {s_['count']}개" in sk_txt for s_ in SKEWERS)
                      and abs(SK_BACK - K.BOARD_T - 2.0) < 1e-9,
                      f"손잡이 {H_SK} mm(캠 구멍 바닥 {H_D0:g} 에서 끝 {HANDLE_TIP:g}), 축 꼬치 {AX_SK} mm(앞끝 {AX_SK - SK_BACK:g}), 받침틀 꼬치 {FIX_SK} mm 둘(앞끝 {FIX_SK - SK_BACK:g}, 받침 높이 {PAD_H:g}). "
                      f"고리는 축 꼬치 앞 얇은 것 하나뿐"))

    # 21 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [r_[0] + " " + r_[2] for r_ in rows]
    bad = [s for s in ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "e-", "MPa") if any(s in t for t in texts)]
    rows.append(K.row("학생 글(검사 글 포함)에 화살표·곱셈·나눗셈·지름 기호·세제곱·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


IDLE_PUSH = math.degrees((2 * GAPS + 2 * ROLL_PLAY + 2 * CAM_PLAY) / max(abs(slope(0.5 * k)) for k in range(720)))
DWELL_DEG = expected_dwell()[0]

GUIDE = dict(
    principle="요크(위아래로만 움직이는 네모 틀)의 위쪽과 아래쪽에는 롤러(기둥 위에서 구르는 작은 통)가 하나씩 달려 있고, 그 사이에 캠(돌면서 다른 부품을 미는, 둥글지 않은 판)이 끼어 있어요. "
              f"두 롤러 중심은 캠이 도는 축을 지나는 한 줄 위에 {LP:g} mm 떨어져 있어요. 캠은 어느 쪽으로 돌아가 있어도 위 롤러에서 아래 롤러까지 재는 폭이 늘 같게 깎인 정폭 캠이에요(위 롤러 중심에서 축까지 거리와 축에서 아래 롤러 중심까지 거리를 더하면 늘 {LP:g} mm). "
              "그래서 두 롤러가 한 바퀴 내내 캠에 함께 닿고, 스프링 없이도 캠이 위 롤러를 밀어 올리거나 아래 롤러를 밀어 내려 틀이 위아래로 오가요. "
              f"캠이 한 바퀴 돌면 틀은 {LIFT:g} mm 를 한 번 올라가고 한 번 내려가요. "
              f"맨 위와 맨 아래에서는 캠의 둥근 면이 롤러에 닿아 약 {DWELL_DEG:.0f}도씩 쉬어요. 옛날에 증기 기관의 밸브를 열고 닫는 데 쓰였어요.",
    steps=[
        f"꼬치를 표대로 잘라요. {H_SK} mm 1개, {AX_SK} mm 1개, {FIX_SK} mm 2개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 뒤로 눕혀 뒤판이 위를 보게 놓아요.",
        f"받침틀의 평평한 뒷면을 뒤판에 대고 굴대를 {AX_H} 구멍에, 양쪽 받침을 {FIX_H[0]}·{FIX_H[1]} 구멍에 맞춰요. {FIX_SK} mm 꼬치 둘을 받침 구멍으로 뒤판 구멍까지 꼭 끼워요.",
        f"{AX_SK} mm 꼬치(축 꼬치)를 굴대 가운데 구멍으로 {AX_H} 구멍까지 꼭 끼워요. 굴대 끝 앞으로 꼬치가 {AX_SK - SK_BACK - BOSS_TIP:.0f} mm 쯤 나와요.",
        "요크를 기둥이 앞쪽(눕힌 무대에서는 위쪽)을 보게 들고, 위·아래 막대를 받침틀의 위·아래 홈에 넣어 받침틀 위에 내려놓아요. 굴대와 꼬치는 요크 창 가운데로 나와요.",
        "롤러 둘을 요크의 두 기둥에 하나씩 끼워 끝까지 밀어요. 손가락으로 돌려 보아 가볍게 돌아야 해요.",
        "캠을 턱(넓은 앞 테두리)이 앞으로 오게 들고, 몸통을 두 롤러 사이에 넣으면서 가운데 구멍을 굴대에 끼워 끝까지 밀어요. 턱이 두 롤러 앞면을 덮어야 해요.",
        "얇은 고리 하나를 굴대 앞으로 나온 축 꼬치에 끼워 캠 앞면에 닿을 듯 말 듯하게 밀어요(종이 한 장 틈). 캠이 가볍게 돌아야 해요.",
        f"{H_SK} mm 꼬치를 캠 앞면의 작은 구멍에 끝까지 꽂아요. 이 꼬치가 손잡이예요.",
        "무대를 일으켜 세우고 손잡이를 천천히 돌려요. 틀이 올라가고, 쉬고, 내려가고, 쉬어요. 반대 방향으로도 돌려 봐요.",
    ],
    ask=["손잡이를 한 바퀴 돌리는 동안 틀은 몇 번 올라가고 몇 번 내려가나요? 맨 위와 맨 아래에서 쉬는 동안 캠의 어느 부분이 롤러에 닿아 있나요?",
         "무대를 눕혀 놓고 돌리면 거꾸로 돌릴 때 틀이 잠깐 가만히 있어요. 세워 놓으면 바로 따라와요. 왜 그럴까요? 롤러와 캠 사이 틈과 틀의 무게를 생각해 봐요."],
    simplify=[
        f"캠 모양(가장 작은 반지름 12.5 mm, 가장 큰 반지름 26.5 mm, 맨 위·맨 아래에서 쉬는 40.5도, 코사인 곡선(물결처럼 부드럽게 이어지는 곡선)으로 이어짐), 롤러 반지름 6 mm, 틀이 오가는 거리 14 mm, 두 롤러 중심 사이 51 mm 는 모델과 같아요. 캠 윤곽은 모델의 계산 식 그대로 그렸어요. 실제 입체로 재면 롤러가 거의 서 있는 각이 곡선 처음 구간까지 더해져 약 {DWELL_DEG:.0f}도라서, 처음 글의 「약 {DWELL_DEG:.0f}도」와 이 40.5도는 같은 쉼을 다르게 잰 값이에요.",
        "모델 설명은 「캠 폭이 어느 방향으로 재도 같다」고 해요. 정확히는 캠에 롤러 굵기를 더한 모양(롤러 중심이 지나는 길)의, 축을 지나는 지름이 어느 방향이나 51 mm 로 같아요. "
        "캠 겉모습만 재면 축을 지나는 지름이 38~39 mm 로 조금 달라요. 두 롤러가 축을 지나는 한 줄 위에 있어서 이 성질만으로 두 롤러가 함께 닿아요(검사에서 만든 캠을 실제로 잘라서 재어 확인했어요).",
        "모델은 요크의 옆 막대 네 개가 캠 앞뒤에서 캠을 감싸요. 출력으로는 요크를 캠 뒤에 납작하게 놓고, 롤러를 요크와 한 몸인 기둥에 끼웠어요. 롤러가 앞으로 빠지지 않게 캠 앞쪽에 캠보다 2.5 mm 넓은 턱을 붙였어요. "
        "앞에서 보면 캠이 요크 창 안에서 돌고, 턱이 롤러 앞면을 조금 덮어요.",
        f"롤러는 지름 {2 * PR:g} mm 기둥에서 돌아요. 기둥이 굵을수록 롤러를 돌리는 데 드는 마찰이 커져서(롤러 반지름에 대한 구멍 반지름의 비가 꼬치일 때 0.47 에서 {R_HOLE / RR:.2f} 로) 롤러 구멍이 거칠면 롤러가 구르지 않고 미끄러질 수 있어요. "
        "그래도 틀이 걸려 멈추지 않아요(검사에서 확인했어요). 롤러 구멍과 캠 가장자리를 매끈하게 다듬으면 잘 굴러요.",
        f"롤러와 캠 사이에 한쪽 0.3 mm 틈을 줬어요(합쳐서 0.6 mm). 프린터 오차가 있어도 안 끼게 하려는 거예요. 무대를 세우면 틀이 제 무게로 위 롤러를 캠에 얹고 따라와서 거꾸로 돌려도 바로 움직여요. "
        f"무대를 눕혀 놓거나 틀이 걸려 안 내려올 때는 롤러 틈에 더해, 롤러가 기둥에서 노는 양과 캠이 굴대에서 노는 양까지 합치면 1.4 mm 만큼 캠이 헛돌아요. 틀이 가장 빠르게 가는 곳에서 약 {IDLE_PUSH:.0f}도, 느리게 가는 곳에서는 더 길어요.",
        "캠은 꼬치 위가 아니라 받침틀과 한 몸인 지름 12 mm 출력 굴대 위에서 돌아요. 굴대 속에는 40 mm 축 꼬치를 넣어 뒤판에 꽂고, 이 꼬치는 굴대를 받쳐 주기만 해요. 손잡이를 세게 밀어도 굴대가 휘지 않게 하려는 거예요. 받침틀에는 위·아래 막대가 지나는 홈도 붙어 있어서, 캠 축과 홈이 서로 어긋나지 않아요.",
        f"캠 축 K8 은 모델보다 2.5 mm 위(모델 87.5 mm, 여기 90 mm)예요. 모델의 안내 대신 받침틀의 홈(위 {guide_span(0)[0]:g}~{guide_span(0)[1]:g} mm, 아래 {guide_span(1)[0]:g}~{guide_span(1)[1]:g} mm 높이)으로 막대를 이끌어요. 막대는 둥근 막대 대신 폭 8 mm, 두께 7 mm 네모 막대예요.",
        f"손잡이는 모델에 없어요. 캠이 가장 크게 나온 쪽, 축에서 {HR:g} mm 떨어진 곳에 꼬치 손잡이를 꽂았어요. 캠과 손잡이 구멍이 한 몸이라 손잡이와 캠 사이에 헛돎이 없어요. 캠 속은 바퀴살(가운데에서 바깥 테로 뻗은 살) 여섯만 남기고 비웠어요.",
    ],
    note="받침틀은 뒷면을 바닥에 놓고, 요크는 뒷면을 바닥에 놓아 기둥이 위로 서게, 캠은 턱이 있는 앞면을 바닥에 놓고, 롤러는 세워서 뽑아요. 모두 받침 없이 뽑혀요. "
         "롤러는 요크 기둥에 끼워 손가락으로 가볍게 돌아야 해요. 빡빡하면 롤러 구멍을 사포로 살짝 다듬어요. 받침틀 굴대와 캠 구멍도 같은 방법으로 다듬어요. "
         "캠 가장자리와 롤러 겉면은 사포로 매끈하게 다듬을수록 잘 굴러요. 채움(속을 채우는 정도) 20퍼센트 이상, 바깥 벽 3겹으로 해요. 요크 기둥과 받침틀 굴대는 세워 뽑혀서 벽 3겹이 꼭 필요해요.",
)


# ═════════════════ 그림 ═════════════════
C_CAM = ("#cfe5ff", "#1d4ed8")
C_FRAME = ("#d3f0da", "#15803d")
C_SK = ("#d9b47a", "#6b4f2a")
C_RING = ("#dbe3ec", "#64748b")
C_ROLL = ("#e5e7eb", "#334155")


def yoke2d(f):
    return affinity.translate(unary_union([yoke_plan(), posts_plan()]), AX[0], AX[1] + f)


def cam2d(c, which="flange"):
    if which == "flange":
        g = flange_plan(True)
    else:
        g = cam_plan()
    g = g.difference(K.fit_hole(0.0, -HR))
    return affinity.translate(affinity.rotate(g, c, origin=(0, 0)), *AX)


def roller2d(top, f):
    y = roller_y(top, f)
    return circ(RR, 64, AX[0], y).difference(circ(R_HOLE, 32, AX[0], y))


def post2d(top, f):
    return circ(PR, 48, AX[0], roller_y(top, f))


def frame2d():
    return unary_union([frame_plan(), wall_plan(), pad_plan(), boss_plan()])


def ring2d(x, y):
    return circ(K.RING_OD / 2, 48, x, y).difference(circ(K.RING_D / 2, 32, x, y))


def side_sec(m):
    """x = 0(가운데 세로줄)에서 자른 모습: 가로 = 앞뒤 d(오른쪽이 앞), 세로 = y"""
    return K.D.man_slice(m.rotate((0.0, 90.0, 0.0)), 0.0)


def _fig_pose(c=TH_FIG):
    return grav_f(c)


def draw():
    out = []
    f = K.Fig(1000, 1060)
    sc = 3.1
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 가운데를 세로로 자른 모습(오른쪽)", "h", "start", px=True)
    oy = 60 + 178.0 * sc
    f.at(410, oy, sc)
    f.board(cols=("D", "R"), rows=(1, 15))
    c = TH_FIG
    ff = _fig_pose(c)
    f.path(frame2d(), C_FRAME[0], C_FRAME[1], 1.2, 0.9)
    for fe in (grav_f(139.5), grav_f(0.0)):
        f.path(affinity.translate(box(-WX - SB, -HO, WX + SB, HO), AX[0], AX[1] + fe), "none", "#d97706", 1.0, 1.0, "5 3")
    f.printed(yoke2d(ff), 0.93)
    for top in (True, False):
        f.path(roller2d(top, ff), C_ROLL[0], C_ROLL[1], 1.2, 0.95)
        f.path(post2d(top, ff), "#fdba74", "#b45309", 0.9)
    f.path(cam2d(c), C_CAM[0], C_CAM[1], 1.1, 0.55)
    f.path(affinity.translate(affinity.rotate(cam_outline(), c, origin=(0, 0)), *AX), "none", C_CAM[1], 0.8, 1.0, "3 2")
    f.path(circ(HR, 128, *AX), "none", "#94a3b8", 0.8, 1.0, "2 3")
    f.path(ring2d(*AX), C_RING[0], C_RING[1], 1.0)
    hx, hy = handle_pos(c)
    f.path(circ(K.SKEWER_D / 2 + 0.4, 24, hx, hy), "#c8a165", "#6b4f2a", 1.0)
    f.skewer_end(*AX, name=AX_H, dy=-11.0)
    for h in FIX_H:
        f.skewer_end(*K.hole(h), name=h, dy=-11.5)
    f.arc_arrow(AX[0], AX[1], 9.0, -60, 200)
    f.label(-12.0, AX[1] + 8.0, -62, 120, "캠", "end")
    f.label(hx + 2.0, hy, 40, 66, "손잡이 꼬치", "start")
    f.label(-WX - SB / 2, AX[1] + ff - 22.0, -66, 100, "요크(틀)", "end")
    f.label(-5.0, roller_y(True, ff) + 2.0, -62, 136, "위 롤러", "end")
    f.label(5.0, roller_y(False, ff) - 2.0, 40, 52, "아래 롤러", "start")
    f.label(-STRIP_HW + 1, GUIDE_Y[0] + 8.0, -62, 158, "위 홈", "end")
    f.label(-STRIP_HW + 1, GUIDE_Y[1] - 6.0, -62, 22, "아래 홈", "end")
    f.label(-ARM_HW + 3.0, AX[1] - ARM_HH + 1.0, -66, 76, "받침틀", "end")
    f.label(STEM_W / 2, AX[1] + ff + HO + 14, 40, 143, "위 막대", "start")
    f.label(STEM_W / 2, AX[1] + ff - HO - 14, 40, 30, "아래 막대", "start")
    ytop = AX[1] + grav_f(0.0) + HO
    ybot = AX[1] + grav_f(139.5) + HO
    f.line(WX + SB + 6, ytop, WX + SB + 6, ybot, "dim", True, True)
    f.text(WX + SB + 8, (ytop + ybot) / 2 + 2, f"{LIFT:g} mm", "s", "start")
    f.text(WX + SB + 8, (ytop + ybot) / 2 - 3, "오가요", "s", "start")
    # 옆 자름면
    s2 = 3.1
    f.at(790, oy, s2)
    d0 = -K.BOARD_T
    f.text(735, 60, "가운데 세로줄에서 자른 모습", "t", "start", px=True)
    f.text(735, 78, "(왼쪽이 뒤판, 오른쪽이 앞)", "s", "start", px=True)
    f.path(box(d0, 15.0, 0.0, 172.0), "#e8d3b0", "#9a7b4f", 1.0)
    c0 = 0.0
    f0 = _fig_pose(c0)
    dyn = _dyn(c0, f0)
    for g_ in _slices(side_sec(frame_solid())):
        f.path(g_, C_FRAME[0], C_FRAME[1], 1.0, 0.95)
    for g_ in _slices(side_sec(dyn["요크"])):
        f.printed(g_, 0.95)
    for g_ in _slices(side_sec(dyn["캠"])):
        f.path(g_, C_CAM[0], C_CAM[1], 1.0, 0.95)
    for nm in ("위 롤러", "아래 롤러"):
        for g_ in _slices(side_sec(dyn[nm])):
            f.path(g_, C_ROLL[0], C_ROLL[1], 1.0, 0.95)
    f.path(side_sec(dyn["손잡이 꼬치"]), C_SK[0], C_SK[1], 1.0)
    f.path(box(-SK_BACK, AX[1] - K.SKEWER_D / 2, AX_SK - SK_BACK, AX[1] + K.SKEWER_D / 2), C_SK[0], C_SK[1], 1.0)
    f.path(side_sec(axis_ring()), C_RING[0], C_RING[1], 1.0)
    f.label(-3.0, 30.0, 15, 22, "뒤판", "start", "s")
    f.label(PT / 2, GUIDE_Y[0] + 14, 14, 166, "받침틀", "start", "s")
    f.label((YD0 + YD1) / 2, AX[1] + f0 + LY / 2 + BOSS_R + 3, 24, 134, "요크", "start", "s")
    f.label((RD0 + RD1) / 2, roller_y(True, f0) + RR - 1, 34, 124, "롤러와 기둥", "start", "s")
    f.label(CFR - 0.8, AX[1] + 9.0, 34, 112, "캠(앞에 턱)", "start", "s")
    f.label(PT + 2.0, AX[1] + 4.0, 30, 98, "받침틀 굴대", "start", "s")
    f.label(RING_D0 + 1, AX[1] - 3, 40, 80, "앞 고리·축 꼬치", "start", "s")
    f.label(HANDLE_TIP - 3, AX[1] - HR, 34, 56, "손잡이 꼬치", "start", "s")
    y_note = oy + 20
    K.notes(f, y_note, [
        "초록 = 받침틀(굴대와 홈 한 몸), 주황 빗금 = 요크(기둥 한 몸), 회색 통 = 롤러, 파랑 = 캠(점선이 롤러가 닿는 캠 몸통, 바깥 테두리가 턱), 회색 동그라미 = 멈춤 고리, 갈색 = 꼬치.",
        f"갈색 동그라미 = 꼬치 끝(파란 글자 = 꽂는 구멍): 캠 축 {AX_H}({AX_SK} mm), 받침틀 {FIX_H[0]}·{FIX_H[1]}({FIX_SK} mm 둘). 손잡이 꼬치({H_SK} mm)는 캠 구멍에 꽂아요.",
        f"점선 주황 = 요크가 맨 위·맨 아래에 간 자리. 점선 동그라미 = 손잡이가 도는 길(축에서 {HR:g} mm). 그림은 캠이 {TH_FIG:.0f}도 돈 모습이에요.",
        f"한 바퀴: 맨 위에서 {DWELL_DEG:.0f}도 쉬고, 약 {(360 - 2 * DWELL_DEG) / 2:.0f}도 동안 내려가고, 맨 아래에서 {DWELL_DEG:.0f}도 쉬고, 약 {(360 - 2 * DWELL_DEG) / 2:.0f}도 동안 올라가요. 롤러와 캠 사이는 한쪽 {GAPS:g} mm 틈이에요.",
    ], x=20)
    f.h = y_note + 4 * 18 + 20
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts():
    f = K.Fig(1000, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    # ① 받침틀
    s1 = 1.75
    (b0, _), (_, t1) = guide_span(1), guide_span(0)
    f.text(20, 62, "① 받침틀 1개 (뒷면이 바닥, 굴대가 위)", "t", "start", px=True)
    f.at(190, 90 + s1 * (t1 - AX[1]), s1)
    g1 = affinity.translate(frame2d(), -AX[0], -AX[1])
    f.path(g1, C_FRAME[0], C_FRAME[1], 1.1)
    f.path(circ(AXD / 2, 64), "#bbf7d0", C_FRAME[1], 1.1)
    for i in range(2):
        y0_, y1_ = guide_span(i)
        f.path(box(-TUN_W / 2, y0_ - AX[1], TUN_W / 2, y1_ - AX[1]), "#ffffff", C_FRAME[1], 0.9, 1.0, "3 2")
    f.dimension(-ARM_HW, -ARM_HH - 6, ARM_HW, -ARM_HH - 6, f"{2 * ARM_HW:g}", (0, 13))
    f.line(-ARM_HW - 6, b0 - AX[1], -ARM_HW - 6, t1 - AX[1], "dim", True, True)
    f.text(-ARM_HW - 8, -20.0, f"{t1 - b0:g}", "s", "end")
    f.label(AXD / 2, 2.0, 30, 30, f"굴대 지름 {AXD:g}, 높이 {BOSS_TIP:g}", "start", "s")
    f.label(STRIP_HW, GUIDE_Y[0] - AX[1] + 6, 26, GUIDE_Y[0] - AX[1] + 12, f"홈 폭 {TUN_W:g}", "start", "s")
    f.label(ARM_HW - PAD_R, 0.0, ARM_HW - 10, -28, f"꼬치 받침(높이 {PAD_H:g})", "start", "s")
    f.text(190, 90 + s1 * (t1 - b0) + 42, f"판 두께 {PT:g} mm, 홈 벽 높이 {WALL_TOP:g} mm", "s", px=True)
    # ② 요크
    s2 = 1.75
    yt = HO + STEM_L
    x2 = 520
    f.text(x2 - 120, 62, "② 요크 1개 (뒷면이 바닥, 기둥이 위)", "t", "start", px=True)
    f.at(x2, 90 + s2 * yt, s2)
    f.printed(yoke_plan(), 0.95)
    f.path(posts_plan(), "#fdba74", "#b45309", 1.0)
    f.dimension(-WX, -8.0, WX, -8.0, f"창 폭 {2 * WX:g}", (0, -5))
    f.line(-WX - SB - 5, -yt, -WX - SB - 5, yt, "dim", True, True)
    f.text(-WX - SB - 7, -1.0, f"전체 {2 * yt:g}", "s", "end")
    f.label(STEM_W / 2, HO + STEM_L * 0.6, 44, HO + STEM_L * 0.75, f"막대 폭 {STEM_W:g}", "start", "s")
    f.label(PR, LY / 2, 44, LY / 2 + 2, f"기둥 지름 {2 * PR:g}", "start", "s")
    f.line(WX + SB + 4, -LY / 2, WX + SB + 4, LY / 2, "dim", True, True)
    f.text(WX + SB + 6, -1.0, f"기둥 사이 {LY:g}", "s", "start")
    f.text(x2, 90 + 2 * s2 * yt + 24, f"두께 {YT:g} mm, 기둥은 그 위로 {POST_TIP - YD1:g} mm", "s", px=True)
    # ③ 캠
    s3 = 3.3
    x3, y3 = 830, 110 + s3 * 30
    f.text(x3 - 150, 62, "③ 캠 1개 (턱 쪽 앞면이 바닥)", "t", "start", px=True)
    f.at(x3, y3, s3)
    f.path(flange_plan(True).difference(K.fit_hole(0.0, -HR)), C_CAM[0], C_CAM[1], 1.0)
    f.path(cam_outline(), "none", C_CAM[1], 0.8, 1.0, "3 2")
    f.path(K.fit_hole(0.0, -HR), "#ffffff", C_CAM[1], 1.0)
    f.text(0.0, RMIN + FW + 6.0, f"가장 작은 반지름 {RMIN:g}", "s")
    f.text(0.0, -(RMIN + LIFT + FW) - 9.0, f"가장 큰 반지름 {RMIN + LIFT:g}", "s")
    f.text(x3, y3 + s3 * 30 + 52, f"몸통 두께 {CF - C0:g}, 턱 두께 {FT:g}(윤곽보다 {FW:g} 넓음)", "s", px=True)
    f.text(x3, y3 + s3 * 30 + 70, f"손잡이 구멍: 축에서 {HR:g}, 깊이 {CFR - H_D0:g}", "s", px=True)
    f.text(x3, y3 + s3 * 30 + 88, f"가운데 구멍 지름 {BORE_D:g}(뒤 통 길이 {C0 - HUB_BACK:g})", "s", px=True)
    # ④ 롤러
    s4 = 6.0
    x4, y4 = 830, 560
    f.text(x4 - 150, 480, "④ 롤러 2개 (세워 뽑아요)", "t", "start", px=True)
    f.at(x4, y4, s4)
    f.path(circ(RR, 96).difference(circ(R_HOLE, 64)), C_ROLL[0], C_ROLL[1], 1.2)
    f.dimension(-RR, -RR - 3, RR, -RR - 3, f"바깥 지름 {2 * RR:g}", (0, 13))
    f.text(x4, y4 - s4 * RR - 14, f"구멍 지름 {ROLL_HOLE:g}", "s", px=True)
    f.text(x4, y4 + s4 * RR + 62, f"길이 {RL:g} mm", "s", px=True)
    # 꼬치 표
    x0, y0 = 20, 500
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 32 + 44 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f": {', '.join(sk['at'])} 구멍" if sk["at"] else ": 캠 앞면의 손잡이 구멍"), "t", "start", px=True)
        f.text(x0 + 8, yy + 18, sk["use"], "s", "start", px=True)
    yb = y0 + 32 + 44 * len(SKEWERS) + 10
    f.text(x0, yb, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(축 꼬치 앞, 캠을 막아요). 두꺼운 것: 없음. 더 살 것: 없음.", "t", "start", px=True)
    f.text(x0, yb + 24, f"모두 256 mm 출력판 안에 들어가요(가장 큰 받침틀 {t1 - b0:.0f} mm).", "s", "start", px=True)
    f.h = max(yb + 50, 720)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    c = TH_FIG
    ff = _fig_pose(c)
    yk = yoke2d(ff)
    cam = cam2d(c)
    rolls = [roller2d(True, ff), roller2d(False, ff)]
    ring_g = ring2d(*AX)
    hx, hy = handle_pos(c)
    hand = circ(K.SKEWER_D / 2 + 0.4, 24, hx, hy)
    fr = frame2d()
    st_title = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    base_stack = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap=f"꼬치를 표대로 잘라요({H_SK} mm 1개, {AX_SK} mm 1개, {FIX_SK} mm 2개). 무대를 뒤로 눕혀요.", text=[(0.0, 100.0, "뒤판이 위를 봐요")]),
        dict(cap=f"받침틀을 대고 {FIX_SK} mm 꼬치 둘을 {FIX_H[0]}·{FIX_H[1]} 에 꼭 끼워요.", new=[fr], sk=list(FIX_H),
             stack=base_stack + [("받침틀 판", PT, "new"), ("받침", PAD_H - PT, "new")], stack_title="받침 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=f"{AX_SK} mm 꼬치를 굴대 가운데로 {AX_H} 에 꼭 끼워요.", old=[fr], sk=[AX_H], sk_old=list(FIX_H),
             stack=base_stack + [("받침틀", PT, "old"), ("굴대", BOSS_TIP - PT, "old")], stack_title=st_title),
        dict(cap="요크를 받침틀 위에 놓아요. 막대가 위·아래 홈에 들어가요.", new=[yk], old=[fr], sk_old=[AX_H] + list(FIX_H)),
        dict(cap="롤러 둘을 요크 기둥에 끼워 끝까지 밀어요.", new=rolls, old=[fr, yk], sk_old=[AX_H] + list(FIX_H)),
        dict(cap="캠을 굴대에 끼워요. 몸통은 두 롤러 사이, 턱은 롤러 앞이에요.", new=[cam], old=[fr, yk] + rolls, sk_old=[AX_H] + list(FIX_H),
             stack=base_stack + [("받침틀 판", PT, "old"), ("", HUB_BACK - PT, "gap"), ("캠(굴대를 감싸요)", CFR - HUB_BACK, "new")], stack_title=st_title),
        dict(cap="얇은 고리를 축 꼬치에 끼워 캠 앞에 대요.", new=[ring_g], old=[fr, yk, cam] + rolls, sk_old=[AX_H] + list(FIX_H),
             stack=base_stack + [("받침틀 판", PT, "old"), ("", HUB_BACK - PT, "gap"), ("캠", CFR - HUB_BACK, "old"), ("", 0.2, "gap"), ("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap=f"{H_SK} mm 손잡이 꼬치를 캠 구멍에 꽂아요.", new=[hand], old=[fr, yk, cam, ring_g] + rolls, sk_old=[AX_H] + list(FIX_H)),
        dict(cap="무대를 세우고 손잡이를 돌려요. 틀이 오르내리다 맨 위·맨 아래에서 쉬어요.",
             old=[fr, yk, cam, ring_g, hand] + rolls, sk_old=[AX_H] + list(FIX_H),
             spin=[(AX[0], AX[1], 34.0, 120, 200)], arrows=[(62, AX[1] - 12, 62, AX[1] + 12), (69, AX[1] + 12, 69, AX[1] - 12)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("D", "R"), rows=(1, 15), turn=0, per_row=3, pw=320,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 그림은 무대를 세운 모습으로 그렸어요."])


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    c3 = 0.0
    f3 = grav_f(c3)
    S = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-32, el=16, zoom=1.15),
        steps=[
            dict(text=S[0], add=[]),
            dict(text=S[1], add=[dict(kind="print", file="117-frame.stl", solid=frame_solid())]
                 + [dict(kind="skewer", len=FIX_SK, at=h, solid=s_) for h, s_ in zip(FIX_H, fix_skewers())]),
            dict(text=S[2], add=[dict(kind="skewer", len=AX_SK, at=AX_H, solid=axis_skewer())]),
            dict(text=S[3], add=[dict(kind="print", file="117-yoke.stl", solid=yoke_solid(f3))]),
            dict(text=S[4], add=[dict(kind="print", file="117-roller.stl", solid=roller_solid(True, f3)),
                                 dict(kind="print", file="117-roller.stl", solid=roller_solid(False, f3))]),
            dict(text=S[5], add=[dict(kind="print", file="117-cam.stl", solid=cam_solid(c3))]),
            dict(text=S[6], add=[dict(kind="ring", t=2, solid=axis_ring())]),
            dict(text=S[7], add=[dict(kind="skewer", len=H_SK, solid=handle_solid(c3))]),
            dict(text=S[8], add=[]),
        ])
