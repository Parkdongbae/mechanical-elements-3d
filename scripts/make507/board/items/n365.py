# 365 비스듬한 롤러로 막대 보내기 — 출력만으로 만들기
# 가로로 놓인 굵은 막대를 아래위의 고무줄 바퀴 둘이 물어요. 두 바퀴의 축은 위에서 보면 X 자로 엇갈려요(반대쪽으로 20도씩).
# 아래 바퀴의 손잡이를 돌리면 바퀴 겉면이 막대를 비스듬히 밀어, 막대가 빙글 돌면서 길이 방향으로도 나아가요.
# 고정틀 = 뒤판(4 mm)과 아래 바퀴 굴대, 막대 안내 기둥, 누름 팔 핀이 한 몸. 위 바퀴는 누름 팔에 달려 고무줄과 무게로 막대를 눌러요.
# 원본(src/mm507/models/m365.ts, docs/mm507-sheets/365.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 아래 바퀴 각 h 는 앞에서 보아 반시계가 +.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import Point, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 365
NAME = "비스듬한 롤러로 막대 보내기"
MODEL = "m365"
DEG = math.pi / 180

# ═════════════════ 치수 ═════════════════
LAM = 20.0                                             # 바퀴 축이 뒤판에 수직인 쪽에서 기운 각(아래 +, 위 −)
SL, CL, TL = math.sin(LAM * DEG), math.cos(LAM * DEG), math.tan(LAM * DEG)
RO, GW, DEPTH, TIRE_D, W = 27.0, 3.0, 2.0, 3.0, 12.0   # 바퀴(032 와 같은 V 홈 + 둥근 고무줄)
R = RO - DEPTH + TIRE_D                                # 타이어 바깥 반지름 28
RR = 10.0                                              # 막대 반지름
GROOVE_R, GROOVE_D = 0.8, 0.6                          # 나선 홈(색칠 길잡이)
YL = 56.0                                              # 아래 바퀴 축 높이
YR = YL + R + RR                                       # 막대 축 94
YU = YR + RR + R                                       # 위 바퀴 축 132
ZW = 34.0                                              # 바퀴 가운데 면 = 막대 축의 앞뒤
TRAVEL = 25.0                                          # 막대가 가운데에서 한쪽으로 가는 거리
GX0, GX1 = 35.0, 45.0                                  # 안내 기둥 x
FACE = GX1 + TRAVEL                                    # 막대 턱의 안쪽 면 70
COL_T, CAP_T, COL_R = 5.0, 9.0, 13.0
SPIG_R, SPIG_L = 5.0, 6.0
POST_R, COL_POST_R = 7.0, 10.0                         # 바퀴 굴대, 굴대 밑 기둥
BORE = 2 * POST_R + 0.4
KNOB_R, KNOB_RAD, KNOB_S1 = 15.0, 6.0, 24.0            # 손잡이: 축에서 15, 반지름 6, 끝 s
CAP_AX_R, S_CAP0, S_CAP1 = 8.0, 6.2, 12.2              # 굴대 마개
S_POST1, S_SK0, S_SK1 = 5.5, -9.0, 11.0                # 굴대 끝의 가장 높은 곳, 굴대 꼬치 자리(20 mm)
S_TIP = S_POST1 - POST_R * TL                          # 굴대 끝을 뒤판과 나란히 자르는 자리(축 위)
PIV = K.hole("C12")                                    # 누름 팔 핀 (-80, 130)
PIV_R = 6.0
T_PL = 4.0                                             # 틀 뒤판 두께
ARM_Z0, ARM_Z1, ARM_HH = 4.2, 14.2, 10.0
KP_Z0, KP_Z1 = 14.6, 19.6                              # 팔 앞 누름쇠
SLOT_HALF = RR + 0.3
SL_Y0 = YR - SLOT_HALF                                 # 안내 홈 바닥 83.7
BW_Y1 = 101.0                                          # 안내 홈 뒷벽, 앞판 위 끝
ST_Z0, ST_Z1 = ZW + SLOT_HALF, ZW + SLOT_HALF + 7.7    # 안내 앞판 44.3 ~ 52
KLO, KHI = (104.0, 118.0), (155.0, 168.0)              # 누름쇠 받침
HOOK_F, HOOK_A = (-28.0, 30.0), (-12.0, 132.0)         # 당김 고무줄 걸이(틀, 팔)
H_ST = [f"{c}{r}" for c in ("G", "O") for r in (1, 2, 3, 4, 5, 6)]
H_KP = [f"{c}{r}" for c in ("F", "G", "O", "P") for r in (10, 15)]
KX1 = 55.0                                             # 누름쇠와 받침의 바깥 x(안쪽은 GX0)
H_PIV = "C12"
SK_ST, SK_KP, SK_AX = 55, 25, 20

RHO, G9 = 1.24e-3, 9.81e-3
RC = R * CL                                            # 바퀴 1 라디안에 막대가 가는 거리
SPIN = R * SL / RR                                     # 바퀴 1 도에 막대가 도는 각(도)
HMAX = math.degrees(TRAVEL / RC)


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def revolve(pts, n=128):
    """(반지름, 축 방향) 꼭짓점의 돌림체"""
    return mf.Manifold.revolve(mf.CrossSection([pts]), n)


def tilt(m, lam, y):
    """바퀴 좌표(축 = z, 가운데가 원점) → 세계"""
    return m.rotate((0.0, lam, 0.0)).translate((0.0, y, ZW))


def front_half(m, z0):
    return m ^ mf.Manifold.cube((400, 400, 200)).translate((-200, -100, z0))


def rodx(h):
    """아래 바퀴가 h 도 돌았을 때 막대가 옮겨 간 x"""
    return -RC * h * DEG


# ═════════════════ 입체 ═════════════════
def wheel_body():
    half, deep = GW / 2 + DEPTH, RO - DEPTH
    prof = [(BORE / 2, -W / 2), (RO, -W / 2), (RO, -half), (deep, -GW / 2), (deep, GW / 2), (RO, half), (RO, W / 2), (BORE / 2, W / 2)]
    return revolve(prof)


@lru_cache(None)
def wheel_low_local():
    return wheel_body() + cyl(KNOB_RAD, W / 2 - 0.01, KNOB_S1, (0.0, -KNOB_R))


@lru_cache(None)
def wheel_up_local():
    mark = K.prism(box(-1.5, -23.0, 1.5, -12.0), W / 2 - 0.8, W)
    return wheel_body() - mark


@lru_cache(None)
def tire_local():
    r = TIRE_D / 2 - 0.02
    rc = R - TIRE_D / 2
    return revolve([(rc + r * math.cos(a), r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 25)[:-1]])


@lru_cache(None)
def rod_local():
    """세워 뽑는 모양(축 = z, 가운데가 원점). 홈 둘은 꼬인 돌출"""
    L = 2 * FACE
    twist = math.degrees(TL / RR * L)                       # 길이 L 에서 홈이 도는 각
    b0 = 90.0 + 180.0 - math.degrees(TL / RR * FACE)        # 가운데(x=0)에서 재질각 180(아래)
    g = circ(RR, n=128)
    for k in (0, 180):
        a = (b0 + k) * DEG
        g = g.difference(circ(GROOVE_R, ((RR + GROOVE_R - GROOVE_D) * math.cos(a), (RR + GROOVE_R - GROOVE_D) * math.sin(a)), 32))
    cs = mf.CrossSection([list(g.exterior.coords)[:-1]], mf.FillRule.NonZero) if not g.exterior.is_ccw else mf.CrossSection([list(g.exterior.coords)[:-1]])
    if cs.area() <= 0:
        cs = mf.CrossSection([list(g.exterior.coords)[:-1][::-1]])
    body = mf.Manifold.extrude(cs, L, 160, twist).translate((0, 0, -FACE))
    return body + cyl(COL_R, -FACE - COL_T, -FACE) + cyl(RR - GROOVE_D - 0.1, -FACE - 0.5, -FACE + 0.5) + cyl(SPIG_R, FACE - 0.01, FACE + SPIG_L)


@lru_cache(None)
def rodcap_local():
    """막대 끝 턱(막힌 구멍). 뒷면이 z = 0"""
    return cyl(COL_R, 0.0, CAP_T) - cyl(SPIG_R, -1.0, SPIG_L + 0.2)


def rod_world(h):
    """막대와 끝 턱(한 덩어리로 움직임)"""
    m = rod_local() + rodcap_local().translate((0, 0, FACE))
    m = m.rotate((0.0, 90.0, 0.0))                          # z → x
    return m.rotate((-SPIN * h, 0.0, 0.0)).translate((rodx(h), YR, ZW))


def rod_solo(h, part):
    m = rod_local() if part == "rod" else rodcap_local().translate((0, 0, FACE))
    return m.rotate((0.0, 90.0, 0.0)).rotate((-SPIN * h, 0.0, 0.0)).translate((rodx(h), YR, ZW))


def wheel_low(h, body=None):
    return tilt((body or wheel_low_local()).rotate((0, 0, h)), LAM, YL)


def wheel_up(h, body=None):
    return tilt((body or wheel_up_local()).rotate((0, 0, -h)), -LAM, YU)


def axle_post(lam, y, z0):
    """기운 굴대: 밑 기둥(z0 부터 바퀴 뒷면까지) + 굴대, 속은 꼬치 구멍"""
    s0 = (z0 - ZW) / CL - 8.0
    col = front_half(tilt(cyl(COL_POST_R, s0, -W / 2 - 0.3), lam, y), z0 - 0.01)
    # 끝은 뒤판과 나란히 자름(기운 끝면이 꼬치 구멍 둘레에 칼날 같은 살을 남기지 않게)
    spig = tilt(cyl(POST_R, -W / 2 - 0.35, S_POST1 + 6.0), lam, y) ^ mf.Manifold.cube((400, 400, 200)).translate((-200, -100, ZW + S_TIP * CL - 200))
    return col + spig, tilt(cyl(K.FIT_D / 2, S_SK0 - 0.2, S_POST1 + 1.0), lam, y)


@lru_cache(None)
def cap_local():
    """굴대 마개(앞이 막힌 고리). 뒷면이 z = 0"""
    return cyl(CAP_AX_R, 0.0, S_CAP1 - S_CAP0) - cyl(K.FIT_D / 2, -1.0, S_SK1 - S_CAP0 + 0.2, n=64)


def hook(c, z0, z1):
    """위가 굵은 고무줄 걸이(45도라 받침 없이 뽑힘)"""
    # 한 번에 돌린 꼴(기둥, 45도 원뿔, 머리): 겹쳐 붙이면 실금이 생겨 STL 이 샘
    prof = [(0.0, z0 - 0.01), (2.5, z0 - 0.01), (2.5, z1 - 2.6), (4.1, z1 - 1.0), (4.1, z1), (0.0, z1)]
    return revolve(prof, 48).translate((c[0], c[1], 0.0))


@lru_cache(None)
def plate_outline():
    parts = [box(-GX1, 10.0, GX1, 110.0), box(-KX1, 100.0, -GX0, KHI[1]), box(GX0, 100.0, KX1, KHI[1]),
             K.stadium(PIV, (-40.0, 130.0), 20.0), box(-KX1, 120.0, -GX0, 140.0)]
    return unary_union(parts)


def frame_holes():
    return [*(K.hole(h) for h in H_ST), *(K.hole(h) for h in H_KP), PIV]


@lru_cache(None)
def frame_asm():
    m = K.prism(plate_outline(), 0.0, T_PL)
    for s in (-1, 1):
        x0, x1 = sorted((s * GX0, s * GX1))
        m += K.prism(box(x0, 10.0, x1, SL_Y0), T_PL - 0.01, ST_Z0)                 # 홈 아래 기둥
        m += K.prism(box(x0, SL_Y0 - 0.01, x1, BW_Y1), T_PL - 0.01, ZW - SLOT_HALF)  # 홈 뒷벽
        k0, k1 = sorted((s * GX0, s * KX1))
        for a, b in (KLO, KHI):
            m += K.prism(box(k0, a, k1, b), T_PL - 0.01, KP_Z0)
    post, bore = axle_post(LAM, YL, T_PL)
    m += post
    m += cyl(PIV_R, T_PL - 0.01, ARM_Z1 - 0.2, PIV)
    m += hook(HOOK_F, T_PL, 13.0)
    m -= bore
    for c in frame_holes():
        m -= cyl(K.FIT_D / 2, -1.0, 80.0, c, 64)
    return m


@lru_cache(None)
def arm_outline():
    return unary_union([K.stadium(PIV, (0.0, YU), 2 * ARM_HH), box(0.0, YU - ARM_HH, GX1 + 2.0, YU + ARM_HH)])


@lru_cache(None)
def arm_asm():
    m = K.prism(arm_outline().difference(circ(K.TURN_D / 2 + PIV_R - K.SKEWER_D / 2, PIV)), ARM_Z0, ARM_Z1)
    post, bore = axle_post(-LAM, YU, ARM_Z1)
    return m + post + hook(HOOK_A, ARM_Z1, 19.4) - bore


def strip_outline(s):
    x0, x1 = sorted((s * GX0, s * GX1))
    holes = unary_union([K.fit_hole(*K.hole(h)) for h in H_ST])
    return box(x0, 10.0, x1, BW_Y1).difference(holes)


def keeper_outline(s):
    x0, x1 = sorted((s * GX0, s * KX1))
    holes = unary_union([K.fit_hole(*K.hole(h)) for h in H_KP])
    return box(x0, KLO[0], x1, KHI[1]).difference(holes)


def movers(h):
    return {"막대": rod_world(h), "아래 바퀴": wheel_low(h), "위 바퀴": wheel_up(h),
            "아래 타이어": wheel_low(h, tire_local()), "위 타이어": wheel_up(h, tire_local())}


@lru_cache(None)
def statics():
    holes = unary_union([K.fit_hole(*c) for c in frame_holes()])
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "고정틀": frame_asm(), "누름 팔": arm_asm(),
         "왼 안내판": K.prism(strip_outline(-1), ST_Z0, ST_Z1), "오른 안내판": K.prism(strip_outline(1), ST_Z0, ST_Z1),
         "왼 누름쇠": K.prism(keeper_outline(-1), KP_Z0, KP_Z1), "오른 누름쇠": K.prism(keeper_outline(1), KP_Z0, KP_Z1)}
    for h in H_ST:
        d[f"안내 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_ST)
    for h in H_KP:
        d[f"누름쇠 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_KP)
    d["팔 핀 꼬치"] = sk(PIV, -K.BOARD_T, -K.BOARD_T + SK_KP)
    d["팔 마개"] = cap_local().translate((PIV[0], PIV[1], ARM_Z1 + 0.2))
    for nm, lam, y in (("아래", LAM, YL), ("위", -LAM, YU)):
        d[f"{nm} 굴대 꼬치"] = tilt(sk((0, 0), S_SK0, S_SK1), lam, y)
        d[f"{nm} 마개"] = tilt(cap_local().translate((0, 0, S_CAP0)), lam, y)
    return d


POSES = [float(v) for v in np.linspace(-HMAX, HMAX, 33)]
ASM = 0.0


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="365-frame.stl", label="고정틀(뒤판, 아래 바퀴 굴대, 안내 기둥, 팔 핀이 한 몸)", count=1, make=lambda: flat_make(frame_asm()),
         pose="평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이). 벽 6겹"),
    dict(file="365-rod.stl", label="막대(나선 홈 두 줄, 한쪽 끝에 턱)", count=1, make=lambda: flat_make(rod_local()),
         pose="넓은 턱을 바닥에 놓고 세워 뽑아요(서포트 없이). 바닥에 넓은 챙(브림)을 둘러요. 벽 4겹, 밝은 색"),
    dict(file="365-rod-cap.stl", label="막대 끝 턱(눌러 끼우는 것)", count=1, make=lambda: flat_make(rodcap_local().rotate((180, 0, 0))),
         pose="막힌 면을 바닥에 놓고 구멍이 위로 가게 뽑아요"),
    dict(file="365-wheel-crank.stl", label="아래 바퀴(손잡이가 한 몸)", count=1, make=lambda: flat_make(wheel_low_local()),
         pose="뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="365-wheel.stl", label="위 바퀴(앞면에 눈금 홈)", count=1, make=lambda: flat_make(wheel_up_local()),
         pose="눈금 홈이 위로 가게 눕혀 뽑아요"),
    dict(file="365-arm.stl", label="누름 팔(위 바퀴 굴대, 고무줄 걸이가 한 몸)", count=1, make=lambda: flat_make(arm_asm()),
         pose="평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이). 벽 6겹"),
    dict(file="365-guide.stl", label="안내 앞판", count=2, make=lambda: flat_make(K.prism(strip_outline(1), ST_Z0, ST_Z1)),
         pose="눕혀 뽑아요. 벽 4겹"),
    dict(file="365-keeper.stl", label="팔 누름쇠", count=2, make=lambda: flat_make(K.prism(keeper_outline(1), KP_Z0, KP_Z1)),
         pose="눕혀 뽑아요. 벽 4겹"),
    dict(file="365-cap.stl", label="마개(앞이 막힌 고리)", count=3, make=lambda: flat_make(cap_local().rotate((180, 0, 0))),
         pose="막힌 앞면을 바닥에 놓고 구멍이 위로 가게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_ST, count=len(H_ST), use="안내 앞판과 고정틀을 뒤판에", at=list(H_ST)),
    dict(len=SK_KP, count=len(H_KP) + 1, use="팔 누름쇠 두 개와 팔 핀", at=[*H_KP, H_PIV]),
    dict(len=SK_AX, count=2, use="두 바퀴 굴대 속", at=["아래 굴대", "위 굴대"]),
]
RINGS = {}
BUY = [("둥근 고무줄(굵기 3 mm, 바퀴 테에 감는 타이어)", "2개"), ("고무줄(누름 팔을 당기는 보통 고무줄, 납작한 길이 9 cm 안팎)", "1개")]


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))

GUIDE = dict(
    principle="아래 바퀴와 위 바퀴의 축은 서로 비스듬해요. 손잡이로 아래 바퀴를 돌리면 바퀴 겉면이 막대를 곧게가 아니라 비스듬히 밀어요. "
              "비스듬히 미는 움직임은 두 몫으로 나뉘어요. 막대 길이 쪽 몫은 막대를 옆으로 보내고, 막대를 가로지르는 몫은 막대를 빙글 돌려요. "
              "그래서 막대는 나사처럼 돌면서 나아가요. 위 바퀴는 반대로 돌면서 막대를 눌러 줘요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 둥근 고무줄 2개는 두 바퀴 테의 홈에 감아요.",
        "뒤판을 눕혀 놓고 고정틀을 대요. 고정틀 왼쪽 아래의 작은 걸이에 당김 고무줄의 한쪽을 걸어요.",
        f"아래 바퀴를 손잡이가 아래로 가게 굴대에 끼우고, {SK_AX} mm 꼬치 1개를 굴대 속에 넣은 뒤 마개를 눌러 끼워요.",
        "막대의 턱이 없는 끝(가는 돌기)에 막대 끝 턱을 눌러 끼워요. 막대를 앞에서 두 안내 홈에 넣어 아래 바퀴 위에 얹어요.",
        f"안내 앞판 2개를 대고 {SK_ST} mm 꼬치 {len(H_ST)}개를 {', '.join(H_ST)} 구멍에 끝까지 꽂아요. 이 꼬치가 고정틀도 뒤판에 붙잡아요.",
        f"누름 팔의 왼쪽 구멍을 팔 핀에 끼우고 누름쇠 2개를 팔 앞에 대요. {SK_KP} mm 꼬치 {len(H_KP)}개를 {', '.join(H_KP)} 구멍에 꽂아요.",
        f"{SK_KP} mm 꼬치 1개를 팔 핀 속의 {H_PIV} 구멍에 꽂고 마개를 끼워요. 당김 고무줄의 다른 쪽을 팔의 걸이에 걸어요.",
        f"위 바퀴를 눈금 홈이 앞으로 오게 팔의 굴대에 끼우고, {SK_AX} mm 꼬치 1개를 넣은 뒤 마개를 끼워요.",
        "뒤판을 세우고 막대의 두 홈을 색 펜으로 칠해요. 손잡이를 아래쪽에서 좌우로 천천히 돌리면서 막대가 어떻게 움직이는지 봐요.",
    ],
    ask=["손잡이를 한쪽으로 돌릴 때 막대는 어느 쪽으로 가고 어느 쪽으로 돌까요? 반대로 돌리면 어떻게 될까요?",
         "위에서 내려다보면 두 바퀴의 축은 어떤 모양일까요? 두 축이 나란하다면 막대는 어떻게 움직일까요?",
         "바퀴가 더 많이 비스듬하면 막대는 같은 거리를 가는 동안 더 많이 돌까요, 더 적게 돌까요?"],
    simplify=[
        "원래 그림과 3D 모델은 세운 막대를 앞뒤에서 물지만, 여기서는 막대를 눕히고 아래위에서 물어요. 무게가 막대를 아래 바퀴에 눌러 주게 하려는 거예요.",
        "두 바퀴 축의 엇갈린 각을 27도에서 40도로 키웠어요. 막대가 도는 것이 잘 보이게 하려는 거예요.",
        "긴 롤러 대신 고무줄을 감은 납작한 바퀴를 써요. 막대에 닿는 곳은 한 점이라 움직임은 같아요.",
        "막대를 한 방향으로 계속 보내면 빠지니까 손잡이를 좌우로 번갈아 돌려요. 막대는 가운데에서 양쪽으로 2.5 cm 씩 가요.",
        "받침틀, 안내 홈, 누름 팔은 책 그림에 없는 것을 더했어요. 3D 모델의 노란 나선 띠는 홈 두 줄이에요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(고정틀과 누름 팔은 6겹), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "막대는 겉이 매끈해야 하니 거스러미를 다듬어요. 바퀴가 헛돌면 당김 고무줄을 두 번 감아 더 세게 당겨요. "
         "막대를 세게 잡아당기거나 비틀지 말고, 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 무게와 힘 ═════════════════
def mass_g(m):
    """벽 4겹에 속 15퍼센트(위아래 1 mm 는 꽉 참)일 때의 무게 g"""
    b, out = m.bounding_box(), 0.0
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            out += (g.area - (0.0 if min(z - b[2], b[5] - z) < 1.0 else 0.85 * g.buffer(-X.WALL).area)) * 0.5
    return out * RHO


BAND = (0.3, 0.8)                                       # 당김 고무줄의 당김 N(한 가닥, 가장 약할 때와 셀 때)


@lru_cache(None)
def press():
    """(위 바퀴가 막대를 누르는 힘, 아래 바퀴가 받는 힘) N, 당김 고무줄이 가장 약할 때"""
    arm = mass_g(arm_asm()) * G9
    wheel = mass_g(wheel_up_local()) * G9
    rod = (mass_g(rod_local()) + mass_g(rodcap_local())) * G9
    lever_w = (0.0 - PIV[0])
    up = wheel + arm * 0.55 + 2 * BAND[0] * (HOOK_A[0] - PIV[0]) / lever_w
    return up, up + rod


def grip_rows():
    """막대를 밀 수 있는 마찰 힘과 저절로 드는 저항(N)"""
    up, low = press()
    drag = 0.4 * up * (BORE / 2) / R + 0.05                 # 위 바퀴 굴대 마찰(테로 옮긴 값) + 안내 홈
    out = {mu: mu * low / drag for mu in (0.4, 0.8)}
    return up, low, drag, out


def hand_need(mu, slant):
    """막대 끝에 1 N 저항을 두고 손잡이(축에서 15 mm)를 미는 힘 N"""
    up, low = press()
    F = 3.0
    for _ in range(30):
        torque = (1.0 + 0.4 * up * (BORE / 2) / R) * R + mu * (BORE / 2) * (low + F)
        F = torque / KNOB_R
    return F / math.cos(slant * DEG)


def shell_z(D, wall=None):
    """둥근 기둥의 단면 계수: 벽만 셈 mm3"""
    d = max(D - 2 * (wall or X.WALL), 0.0)
    return math.pi * (D ** 4 - d ** 4) / (32 * D)


def zin(h, b):
    """눕혀 뽑는 판의 굽힘 단면 계수: 굽는 쪽 두께 h, 너비 b"""
    hi, bi = max(h - 2 * X.SKIN, 0.0), max(b - 2 * X.WALL, 0.0)
    return (b * h ** 3 - bi * hi ** 3) / (6 * h)


def rod_reaction():
    """막대 끝(가장 많이 나온 자리)을 50 N 으로 밀 때 가까운 안내, 먼 안내가 받는 힘"""
    far_end = FACE + CAP_T + TRAVEL
    near, other = (GX0 + GX1) / 2, -(GX0 + GX1) / 2
    r1 = X.HOLD * (far_end - other) / (near - other)
    return r1, r1 - X.HOLD


def strip_pull():
    """안내 앞판이 앞으로 밀릴 때 꼬치 하나가 뽑히는 힘: 홈 바닥 모서리를 디디고 젖혀짐"""
    F = rod_reaction()[0]
    ds = [SL_Y0 - K.hole(h)[1] for h in H_ST if h.startswith("O")]
    return F * (YR - SL_Y0) * max(ds) / sum(d * d for d in ds)


def keeper_pull():
    """위 바퀴를 앞으로 50 N: 두 누름쇠가 절반씩(팔 핀의 몫은 없다고 봄). 팔 가운데에 가까운 쪽 꼬치 줄이 더 받고, 그 줄의 두 꼬치가 나눔"""
    worst = 0.0
    for s in (-1, 1):
        y = PIV[1] + (YU - PIV[1]) * (s * 40.0 - PIV[0]) / -PIV[0]          # 누름쇠 자리의 팔 가운데 높이
        share = max(160.0 - y, y - 110.0) / 50.0
        worst = max(worst, X.HOLD / 2 * share / 2)
    return worst


def wedge():
    """기운 바퀴 뒷면과 뒤의 팔·고정틀 사이(앞에서 본 셈이 못 보는 쐐기): 바퀴 면이 손가락을 좁은 쪽으로 끌고 갈 때의 힘 N(밑 기둥 겉, 가장 작은 반지름에서)"""
    return 10.0 * KNOB_R / COL_POST_R / (TL + 0.2)


def band_solid():
    """당김 고무줄 두 가닥(걸이 머리 밑을 감음)"""
    out = mf.Manifold()
    for dx in (-3.3, 3.3):
        a, b = (HOOK_F[0] + dx, HOOK_F[1], 11.0), (HOOK_A[0] + dx, HOOK_A[1], 16.6)
        out += mf.Manifold.batch_hull([mf.Manifold.sphere(0.8, 16).translate(a), mf.Manifold.sphere(0.8, 16).translate(b)])
    return out


def stress_rows():
    H = X.HOLD
    r1, _ = rod_reaction()
    far_end = FACE + CAP_T + TRAVEL
    s_low = (T_PL - ZW) / CL
    s_up = (ARM_Z1 - ZW) / CL
    knob_arm = KNOB_S1 - W / 2
    return [("막대(홈 속 지름으로, 끝을 50 뉴턴으로 옆에서 밀 때 안내 바깥에서 층 사이)", H * (far_end - GX1) / shell_z(2 * (RR - GROOVE_D)), X.LIM_X),
            ("손잡이 뿌리(앞 끝을 50 뉴턴으로 옆에서)", H * knob_arm / shell_z(2 * KNOB_RAD), X.LIM_X),
            ("아래 바퀴 밑 기둥 뿌리(손잡이 앞 끝 50 뉴턴)", H * (KNOB_S1 - s_low) / shell_z(2 * COL_POST_R), X.LIM_X),
            ("아래 바퀴 굴대 뿌리(같은 힘, 벽 6겹)", H * (KNOB_S1 + W / 2) / shell_z(2 * POST_R, 2.4), X.LIM_X),
            ("위 바퀴 밑 기둥 뿌리(바퀴 앞면을 50 뉴턴)", H * (W / 2 - s_up) / shell_z(2 * COL_POST_R), X.LIM_X),
            ("위 바퀴 굴대 뿌리(같은 힘)", H * W / shell_z(2 * POST_R, 2.4), X.LIM_X),
            ("누름 팔(바퀴를 앞으로 50 뉴턴, 누름쇠 두 곳 사이)", H * (GX0 + GX1) / 4 / zin(ARM_Z1 - ARM_Z0, 2 * ARM_HH), X.LIM_P),
            ("팔 핀 뿌리(위 바퀴를 옆으로 50 뉴턴)", H * ((ARM_Z0 + ARM_Z1) / 2 - T_PL) / shell_z(2 * PIV_R, 2.4), X.LIM_X),
            ("안내 앞판(막대를 앞으로 밀 때 안내가 받는 힘)", r1 * (YR - SL_Y0) / zin(ST_Z1 - ST_Z0, GX1 - GX0), X.LIM_P),
            ("팔 누름쇠(바퀴를 앞으로 50 뉴턴, 절반)", H / 2 * (YU - 110.0) * (160.0 - YU) / 50.0 / zin(KP_Z1 - KP_Z0, KX1 - GX0), X.LIM_P),
            ("고무줄 걸이 뿌리(손가락으로 10 뉴턴, 바퀴 뒤라 손에 안 잡힘)", 10.0 * (19.4 - ARM_Z1 - 1.0) / shell_z(5.0, 2.4), X.LIM_X)]


def pull():
    pegs = frame_holes()
    r1, r2 = rod_reaction()
    k = tilt(cyl(0.1, KNOB_S1, KNOB_S1 + 0.1, (0.0, -KNOB_R)), LAM, YL).bounding_box()
    x = (GX0 + GX1) / 2
    pts = {"손잡이 앞 끝": [(k[0], k[1], k[2])], "바퀴 앞면": [(SL * 6, YL, ZW + 6), (-SL * 6, YU, ZW + 6)], "막대 턱(길이 쪽)": [(GX1, YR, ZW), (-GX1, YR, ZW)]}
    more = {"막대 끝을 앞뒤로": [[((s * x, YR, ZW), (0, 0, d * r1)), ((-s * x, YR, ZW), (0, 0, -d * r2))] for s in (-1, 1) for d in (-1, 1)]}
    return X.anchor_pull(plate_outline(), pegs, pts, more=more)


# ═════════════════ 끼임 ═════════════════
def hmax(e):
    return math.degrees((TRAVEL - e) / ((R + e) * CL))


def pinch_bodies(e):
    """앞에서 본 모양. 손가락이 만나는 것 모두. 움직이는 무리: W 아래 바퀴, V 위 바퀴, R 막대"""
    fat = lambda g: g.buffer(e, 8) if e else g                                  # noqa: E731
    rod = unary_union([box(-FACE, -RR, FACE, RR), box(-FACE - COL_T, -COL_R, -FACE, COL_R), box(FACE, -COL_R, FACE + CAP_T, COL_R)])
    d = {"아래 바퀴": ("W", fat(circ(R, n=256)), ZW + 8),
         "손잡이": ("W", fat(circ(KNOB_RAD, (0, -KNOB_R))), ZW + KNOB_S1 * CL),
         "위 바퀴": ("V", fat(circ(R, n=256)), ZW + 8),
         "막대": ("R", fat(rod), ZW + COL_R),
         "고정틀 뒤판": ("fix", fat(plate_outline()), T_PL),
         "아래 마개": ("fix", fat(circ(CAP_AX_R, (SL * 9, YL))), ZW + S_CAP1 * CL),
         "위 마개": ("fix", fat(circ(CAP_AX_R, (-SL * 9, YU))), ZW + S_CAP1 * CL),
         "누름 팔": ("fix", fat(arm_outline()), ARM_Z1),
         "팔 마개": ("fix", fat(circ(CAP_AX_R, PIV)), ARM_Z1 + 6.2),
         "고무줄 걸이": ("fix", fat(unary_union([circ(4.1, HOOK_A), circ(4.1, HOOK_F)])), 19.4),
         "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
         "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}
    for s, nm in ((-1, "왼"), (1, "오른")):
        x0, x1 = sorted((s * GX0, s * GX1))
        k0, k1 = sorted((s * GX0, s * KX1))
        d[f"{nm} 안내(기둥과 앞판, 꼬치)"] = ("fix", fat(box(x0, 10.0, x1, BW_Y1)), ST_Z1)
        d[f"{nm} 누름쇠"] = ("fix", fat(box(k0, KLO[0], k1, KHI[1])), KP_Z1)
    return d


def poses_of(h, e):
    return {"W": (h, (0.0, YL)), "V": (-h, (0.0, YL + 2 * R + 2 * RR + 4 * e)), "R": (0.0, (-(R + e) * CL * h * DEG, YL + R + RR + 2 * e))}


def turn_path():
    def fn(t, e):
        return poses_of(t * hmax(e), e)
    return X.Path("손잡이를 한쪽 끝에서 다른 쪽 끝까지 돌림", fn, -1.0, 1.0, "swing", hand=[("W", (0.0, -KNOB_R))])


def plays():
    four = [(0.0, 0.3, 0.0), (0.0, -0.3, 0.0), (0.0, 0.0, 0.3), (0.0, 0.0, -0.3)]
    return {"W": four, "V": four, "R": [(0.0, 0.0, 0.3), (0.0, 0.0, -0.3)]}


def finger_solids(path, t, e):
    return [*statics().values(), *movers(t * hmax(e)).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [turn_path()], plays=plays(), rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def slip():
    """두 접촉점에서 바퀴 겉과 막대 겉이 같이 움직이는가: 손잡이 0.1도마다의 옮겨 간 거리 차이 mm(최대), 바퀴 한 걸음 거리"""
    dh = 0.1
    worst, step = 0.0, 0.0
    for lam, y, sign, side in ((LAM, YL, 1.0, 1.0), (-LAM, YU, -1.0, -1.0)):
        axis = np.array([math.sin(lam * DEG), 0.0, math.cos(lam * DEG)])
        p = np.array([0.0, side * R, 0.0])                  # 바퀴 가운데에서 본 접촉점
        wheel = np.cross(axis, p) * (sign * dh * DEG)
        q = np.array([0.0, -side * RR, 0.0])                # 막대 축에서 본 접촉점
        rod = np.array([-RC * dh * DEG, 0.0, 0.0]) + np.cross((1.0, 0.0, 0.0), q) * (-SPIN * dh * DEG)
        worst = max(worst, float(np.linalg.norm(wheel - rod)))
        step = float(np.linalg.norm(wheel))
    return worst, step


def on_groove():
    """손잡이를 어느 각에 두어도 두 접촉점이 막대의 홈 자리에 있는가(홈 바닥 쪽에 막대 살이 없음)"""
    bad = 0
    rod = rod_local().rotate((0.0, 90.0, 0.0))
    probe = mf.Manifold.sphere(0.15, 12)
    for h in np.linspace(-HMAX, HMAX, 9):
        for side in (-1.0, 1.0):
            m = rod.rotate((-SPIN * h, 0.0, 0.0)).translate((rodx(h), 0.0, 0.0))
            in_groove = probe.translate((0.0, side * (RR - GROOVE_D / 2), 0.0))
            beside = probe.translate((0.0, side * (RR - GROOVE_D / 2) * math.cos(12 * DEG), (RR - GROOVE_D / 2) * math.sin(12 * DEG)))
            if (in_groove ^ m).volume() > 0.3 * in_groove.volume() or (beside ^ m).volume() < 0.7 * beside.volume():
                bad += 1
    return bad


def seen():
    def rod_front(h):
        return [np.array([x, YR + a, ZW + math.sqrt(max(RR * RR - a * a, 0.0)) + 0.1]) for x in np.arange(-33.0, 34.0, 4.0) for a in (-6.0, 0.0, 6.0)]

    def face(lam, y):
        def fn(h):
            out = []
            for r in (12.0, 18.0, 23.0):
                for a in range(0, 360, 30):
                    b = tilt(cyl(0.05, W / 2 + 0.06, W / 2 + 0.11, (r * math.cos(a * DEG), r * math.sin(a * DEG)), 8), lam, y).bounding_box()
                    out.append(np.array([(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2]))
            return out
        return fn

    def solids(h):
        return [m for k, m in {**statics(), **movers(h)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((1.5, 2.2, 5.6), (0.0, 1.72, 0.3), (0.0, YR, ZW), 50.0)
    return X.seen({"막대": rod_front, "아래 바퀴": face(LAM, YL), "위 바퀴": face(-LAM, YU)}, solids, [float(v) for v in np.linspace(-HMAX, HMAX, 5)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = frame_holes()
    rows.add("자리: 꼬치가 뒤판 구멍에, 고정틀이 바닥판 위, 구멍 둘레 살 2 mm 이상",
             all(K.name_of(*K.hole(h)) == h for h in (*H_ST, *H_KP, H_PIV)) and plate_outline().bounds[1] >= K.BASE_TOP
             and all(plate_outline().buffer(0.01).contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in holes),
             f"안내 {', '.join(H_ST)}, 누름쇠 {', '.join(H_KP)}, 팔 핀 {H_PIV}")
    sw, step = slip()
    gb = on_groove()
    rows.add("요점: 비스듬한 바퀴가 돌면 막대가 돌면서 길이 방향으로 나아감. 두 접촉점에서 바퀴 겉과 막대 겉이 같이 움직임",
             sw < 1e-9 and gb == 0,
             f"손잡이를 {HMAX:.0f}도씩 좌우로: 막대가 {TRAVEL:g} mm 씩 옮겨 가며 {SPIN * HMAX:.0f}도씩 돎. 0.1도 걸음에 겉 움직임 {step:.4f} mm, 차이 {sw:.6f} mm. "
             f"두 축은 {2 * LAM:g}도 엇갈림. 접촉점이 홈 자리에서 벗어난 곳 {gb}곳(9각, 두 점)")
    far = FACE - GX1
    rows.add("막대가 안 빠짐: 양 끝 턱이 안내 바깥 면에 걸림, 안내 홈이 앞뒤를 막음", abs(far - TRAVEL) < 1e-6 and COL_R > SLOT_HALF + 2.0,
             f"가운데에서 {far:g} mm 가면 턱이 닿음. 턱 반지름 {COL_R:g}, 홈 반폭 {SLOT_HALF:g}. 위쪽은 위 바퀴가 덮음")
    up, low, drag, gr = grip_rows()
    rows.add("마찰로 굴러감: 바퀴가 미끄러지기 전 힘이 저절로 드는 저항의 1.5배 이상(고무 마찰 0.4 여도)", min(gr.values()) >= 1.5,
             f"위 바퀴가 누르는 힘 {up:.2f}, 아래 바퀴가 받는 힘 {low:.2f} 뉴턴(당김 고무줄 한 가닥 {BAND[0]:g} 뉴턴으로 가장 약하게 봄), 저항 {drag:.2f} 뉴턴, "
             + ", ".join(f"마찰 {m:g} 에서 {v:.1f}배" for m, v in gr.items()) + ". 고무줄 당김과 마찰은 어림값")
    need = {m: {"바로": hand_need(m, 0.0), "15도 비스듬히": hand_need(m, 15.0)} for m in X.MUS}
    rows.add(*X.hand_row({"손잡이": need}))
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임(앞에서 본 모양): 두 바퀴, 손잡이, 막대와 턱, 안내, 누름쇠, 팔, 마개, 걸이, 뒤판, 바닥판")
    wg = wedge()
    rows.add(f"기운 바퀴 뒷면 쐐기(따로 셈): {X.PINCH_LIM:.1f} 뉴턴 아래", wg < X.PINCH_LIM,
             f"앞에서 본 셈은 바퀴 뒷면과 팔, 고정틀 사이를 못 보므로 손 10 뉴턴, 손잡이 반지름 {KNOB_R:g}, 면이 기운 비 {TL:.2f}, 마찰 0.2 로 셈. 가장 센 곳(축에서 {COL_POST_R:g}) {wg:.1f} 뉴턴")
    band = band_solid()
    bg = min(X.gap_of(band, o) for o in [*(m_ for h in (-HMAX, 0.0, HMAX) for m_ in movers(h).values()), S0["고정틀"] - cyl(6.0, -1.0, 30.0, HOOK_F), S0["누름 팔"] - cyl(6.0, -1.0, 30.0, HOOK_A), S0["왼 안내판"], S0["왼 누름쇠"], S0["아래 마개"], S0["위 마개"]])
    rows.add("당김 고무줄이 두 걸이 사이에서 바퀴, 막대, 기둥에 안 닿음", bg >= 0.5, f"가장 가까운 곳 {bg:.2f} mm(걸이 둘레 6 mm 는 뺌)")
    kp = keeper_pull()
    rows.add("팔 누름쇠 꼬치가 안 뽑힘(위 바퀴를 앞으로 50 뉴턴)", kp <= X.PEG_LIM, f"누름쇠마다 꼬치 4개, 꼬치 하나에 {kp:.1f} 뉴턴(한계 {X.PEG_LIM:.1f})")
    rows.stress(stress_rows(), note="잡고 누르거나 미는 힘은 50 뉴턴, 바퀴 뒤에 숨는 고무줄 걸이만 손가락 10 뉴턴")
    sp = strip_pull()
    rows.add("안내 앞판 꼬치가 안 뽑힘(막대 끝을 앞으로 50 뉴턴)", sp <= X.PEG_LIM, f"안내가 받는 힘 {rod_reaction()[0]:.0f} 뉴턴, 꼬치 하나에 {sp:.1f} 뉴턴(한계 {X.PEG_LIM:.1f})")
    rows.pegs(pull(), len(holes))
    v, who, n = X.overlap(S0, movers, POSES, skip=[{"아래 바퀴", "아래 타이어"}, {"위 바퀴", "위 타이어"}])
    rows.add("실제 입체끼리 겹침 0(타이어 고무줄 포함, 바퀴와 제 타이어만 뺌)", v <= X.TOL_V, f"{n}자세, 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    g_rod = min(X.gap_of(rod_world(h), o) for h in (-HMAX, 0.0, HMAX) for k, o in S0.items() if "안내" not in k and k != "고정틀")
    rows.add("막대가 팔, 누름쇠, 마개, 뒤판, 바닥판에서 1 mm 넘게 떨어짐(고정틀과 안내는 겹침 검사로 봄)", g_rod >= 1.0, f"가장 가까운 곳 {g_rod:.2f} mm")
    m0 = movers(0.0)
    stop = {}
    for nm, lam, cap, frame in (("아래 바퀴", LAM, "아래 마개", "고정틀"), ("위 바퀴", -LAM, "위 마개", "누름 팔")):
        ax = (math.sin(lam * DEG), 0.0, CL)
        stop[f"{nm} 앞"] = X.first_stop(m0[nm], [S0[cap]], ax)
        stop[f"{nm} 뒤"] = X.first_stop(m0[nm], [S0[frame]], tuple(-v for v in ax))
    stop["누름 팔 앞"] = X.first_stop(S0["누름 팔"], [S0["왼 누름쇠"], S0["오른 누름쇠"], S0["팔 마개"]], (0, 0, 1))
    rows.add("안 빠짐: 바퀴는 마개와 밑 기둥이, 팔은 누름쇠가 앞뒤를 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.02 and t < 1.0 for t, w in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()) + ". 마개는 꼬치에 끼운 마찰로만 버팀(빠지는 힘은 실제 출력으로 확인)")
    knob_low = YL - KNOB_R - KNOB_RAD - X.FING_D
    rows.add("손잡이를 아래쪽에서 잡을 손가락 자리(지름 16)", knob_low - K.BASE_TOP >= 8.0 and X.gap_of(
        tilt(cyl(8.0, 9.0, KNOB_S1, (0.0, -KNOB_R - KNOB_RAD - 8.0)), LAM, YL), S0["고정틀"] + S0["바닥판"]) > 0.5,
        f"손가락 밑이 높이 {knob_low:.0f}(바닥판 윗면 {K.BASE_TOP:g})")
    m = movers(ASM)
    z = (0, 0, 1)
    ax_l, ax_u = (SL, 0, CL), (-SL, 0, CL)
    order = [("고정틀", S0["고정틀"], z, 30),
             ("아래 바퀴", m["아래 바퀴"] + m["아래 타이어"], ax_l, 45), ("아래 굴대 꼬치", S0["아래 굴대 꼬치"], ax_l, 25), ("아래 마개", S0["아래 마개"], ax_l, 15),
             ("막대", m["막대"], z, 40), ("왼 안내판", S0["왼 안내판"], z, 20), ("오른 안내판", S0["오른 안내판"], z, 20),
             *((f"안내 꼬치 {h}", S0[f"안내 꼬치 {h}"], z, 60) for h in H_ST),
             ("누름 팔", S0["누름 팔"], z, 40), ("왼 누름쇠", S0["왼 누름쇠"], z, 25), ("오른 누름쇠", S0["오른 누름쇠"], z, 25),
             *((f"누름쇠 꼬치 {h}", S0[f"누름쇠 꼬치 {h}"], z, 30) for h in H_KP),
             ("팔 핀 꼬치", S0["팔 핀 꼬치"], z, 30), ("팔 마개", S0["팔 마개"], z, 15),
             ("위 바퀴", m["위 바퀴"] + m["위 타이어"], ax_u, 45), ("위 굴대 꼬치", S0["위 굴대 꼬치"], ax_u, 25), ("위 마개", S0["위 마개"], ax_u, 15)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and -K.BOARD_T + SK_ST >= ST_Z0 + 4.0 and -K.BOARD_T + SK_KP >= KP_Z1 - 1.0
              and abs((S_SK1 - S_SK0) - SK_AX) < 1e-6 and S_CAP1 - S_SK1 >= 0.8 and S_SK1 - S_CAP0 >= 4.0 and -K.BOARD_T + SK_KP <= ARM_Z1 + 0.2 + S_CAP1 - S_CAP0 - 0.8)
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 물림과 끝 자리", ok_len,
             f"{CUT_TXT}. 안내 꼬치 끝 {-K.BOARD_T + SK_ST:g}(앞판 {ST_Z0:g}에서 {ST_Z1:g}), 누름쇠 꼬치 끝 {-K.BOARD_T + SK_KP:g}(누름쇠 {KP_Z0:g}에서 {KP_Z1:g}), 굴대 꼬치는 마개에 {S_SK1 - S_CAP0:.1f} mm 물림")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used_by = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used_by[int(x_)] = used_by.get(int(x_), 0) + int(y_)
    used_ = sorted(used_by.items())
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == used_ == sorted(_by_len().items()) and named == {*H_ST, *H_KP, H_PIV}
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {bad} {cut} {used_} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#b9916a", "#6b4f2a"), "팔": ("#94a3b8", "#334155"), "안내": ("#475569", "#1e293b"), "바퀴": ("#8fbbe8", "#1f4a7a"),
       "손": ("#f2cd8a", "#8a5a14"), "막대": ("#dbe3ec", "#475569"), "마개": ("#cbd5e1", "#475569")}


def front(h):
    mv = lambda g, a, y: affinity.translate(affinity.rotate(g, a, origin=(0, 0)), 0, y)     # noqa: E731
    oval = lambda g: affinity.scale(g, CL, 1.0, origin=(0, 0))                              # noqa: E731
    rod = unary_union([box(-FACE, -RR, FACE, RR), box(-FACE - COL_T, -COL_R, -FACE, COL_R), box(FACE, -COL_R, FACE + CAP_T, COL_R)])
    lines = []
    for k in (180.0, 0.0):
        pts = []
        for x in np.arange(-FACE, FACE + 0.1, 2.0):
            a = (k + math.degrees(TL / RR * x) - SPIN * h) * DEG       # 재질각(+y 에서 +z 쪽)
            if math.sin(a) > 0:
                pts.append((x + rodx(h), YR + RR * math.cos(a)))
            else:
                if len(pts) > 1:
                    lines.append(pts)
                pts = []
        if len(pts) > 1:
            lines.append(pts)
    return {"틀": plate_outline(), "팔": arm_outline(),
            "아래": mv(oval(circ(R)), 0, YL), "위": mv(oval(circ(R)), 0, YU),
            "손": mv(oval(mv(circ(KNOB_RAD, (0, -KNOB_R)), h, 0)), 0, YL),
            "눈금": mv(oval(mv(box(-1.5, -23.0, 1.5, -12.0), -h, 0)), 0, YU),
            "막대": affinity.translate(rod, rodx(h), YR), "홈": lines,
            "안내": [strip_outline(-1), strip_outline(1)], "누름쇠": [keeper_outline(-1), keeper_outline(1)],
            "마개": [circ(CAP_AX_R, (SL * 9, YL)), circ(CAP_AX_R, (-SL * 9, YU)), circ(CAP_AX_R, PIV)]}


def paint(f, g, what):
    for k in what:
        if k == "틀":
            f.path(g["틀"], *COL["틀"], 1.0, 0.8)
        elif k == "팔":
            f.path(g["팔"], *COL["팔"], 1.0, 0.9)
        elif k in ("아래", "위"):
            f.path(g[k], *COL["바퀴"], 1.2, 0.95)
        elif k == "손":
            f.path(g["손"], *COL["손"], 1.0, 1.0)
        elif k == "눈금":
            f.path(g["눈금"], "#1f4a7a", "#1f4a7a", 0.8, 1.0)
        elif k == "막대":
            f.path(g["막대"], *COL["막대"], 1.1, 1.0)
            for ln in g["홈"]:
                for a, b in zip(ln, ln[1:]):
                    f.line(a[0], a[1], b[0], b[1], "arr", False, False)
        elif k in ("안내", "누름쇠"):
            for q in g[k]:
                f.path(q, *COL["안내"], 1.0, 0.9)
        elif k == "마개":
            for q in g["마개"]:
                f.path(q, *COL["마개"], 1.0, 1.0)


def draw_assembly():
    f = K.Fig(1660, 920)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "아래 바퀴의 손잡이를 좌우로 돌리면 막대가 돌면서 옆으로 나아가요. 위 바퀴는 막대를 눌러요", "s", "start", px=True)
    f.at(690, 820, 4.2)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.path(box(-112, 0, 112, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    paint(f, front(0.0), ("틀", "팔", "아래", "위", "눈금", "막대", "안내", "누름쇠", "손", "마개"))
    for h in (*H_ST, *H_KP, H_PIV):
        c = K.hole(h)
        f.skewer_end(*c, name="")
    f.label(-70, 104, -125, 108, "막대 턱", "end")
    f.label(-56, 94, -125, 82, "막대(홈 두 줄)", "end")
    f.label(-22, 40, -125, 40, "아래 바퀴(손잡이)", "end")
    f.label(-70, 131, -125, 150, f"누름 팔과 핀({H_PIV})", "end")
    f.label(2, 41, 135, 30, "손잡이", "start")
    f.label(24, 140, 135, 160, "위 바퀴(고무줄 타이어)", "start")
    f.label(43, 40, 135, 60, "안내 앞판", "start")
    f.label(50, 160, 135, 135, "팔 누름쇠", "start")
    f.text(1360, 90, "위에서 내려다본 두 바퀴의 축", "t", "start", px=True)
    cx, cy = 1470, 220
    for lam, col, lab in ((LAM, "#1f4a7a", "아래 바퀴 축"), (-LAM, "#b45309", "위 바퀴 축")):
        dx, dy = 90 * math.sin(lam * DEG), 90 * math.cos(lam * DEG)
        f.raw(f'<line x1="{cx - dx:.1f}" y1="{cy - dy:.1f}" x2="{cx + dx:.1f}" y2="{cy + dy:.1f}" stroke="{col}" stroke-width="7" stroke-linecap="round"/>')
        f.raw(f'<text x="{cx + dx + (10 if lam > 0 else -10):.1f}" y="{cy + dy + 14:.1f}" text-anchor="{"start" if lam > 0 else "end"}" font-size="12" fill="{col}">{lab}</text>')
    f.raw(f'<rect x="{cx - 120}" y="{cy - 9}" width="240" height="18" fill="#dbe3ec" fill-opacity="0.7" stroke="#475569"/>')
    f.raw(f'<text x="{cx + 126}" y="{cy + 4}" font-size="12" fill="#334155">막대</text>')
    f.raw(f'<text x="{cx - 120}" y="{cy - 100}" font-size="12" fill="#334155">위쪽이 뒤판</text>')
    for i, t_ in enumerate((f"두 축은 {2 * LAM:.0f}도 엇갈려요", f"막대는 양쪽으로 {TRAVEL:g} mm, 돌기는 {SPIN * HMAX:.0f}도", f"꼬치: {CUT_TXT}")):
        f.text(1360, 370 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1660, 1010)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)", "h", "start", px=True)
    at = {"frame": (240, 390, 2.5), "rod": (500, 200, 3.0), "rod-cap": (500, 400, 3.0), "wheel-crank": (750, 230, 3.0),
          "wheel": (980, 230, 3.0), "arm": (850, 520, 3.0), "guide": (1230, 300, 2.6), "keeper": (1360, 300, 2.6), "cap": (1500, 250, 3.0)}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 34, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.text(cx, cy + hh * s + 24, f"{2 * hw:.0f} x {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(g, 920, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}. 멈춤 고리는 쓰지 않아요.", "더 살 것: 굵기 3 mm 둥근 고무줄 2개(바퀴 타이어), 보통 고무줄 1개(팔 당김)."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(0.0)
    frame = [q["틀"]]
    low = [q["아래"]]
    rod = [q["막대"]]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=frame),
        dict(cap=T[2], new=low, old=frame),
        dict(cap=T[3], new=rod, old=frame + low),
        dict(cap=T[4], new=q["안내"], old=frame + low + rod, sk=H_ST),
        dict(cap=T[5], new=[q["팔"], *q["누름쇠"]], old=frame + low + rod + q["안내"], sk=H_KP, sk_old=H_ST),
        dict(cap=T[6], new=[q["마개"][2]], old=frame + low + rod + q["안내"] + [q["팔"], *q["누름쇠"]], sk=[H_PIV], sk_old=[*H_ST, *H_KP]),
        dict(cap=T[7], new=[q["위"]], old=frame + low + rod + q["안내"] + [q["팔"], *q["누름쇠"]], sk_old=[*H_ST, *H_KP, H_PIV]),
        dict(cap=T[8], old=frame + low + rod + q["안내"] + [q["팔"], *q["누름쇠"], q["위"]], arrows=[(-8, 30, 8, 30), (-70, 94, -48, 94)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=500,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    return dict(turn=0, view=dict(az=30, el=18), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", S["고정틀"])]),
        dict(text=T[2], add=[pr("wheel-crank", m["아래 바퀴"]), sk_(SK_AX, "아래 굴대", S["아래 굴대 꼬치"]), pr("cap", S["아래 마개"])]),
        dict(text=T[3], add=[pr("rod", rod_solo(ASM, "rod")), pr("rod-cap", rod_solo(ASM, "cap"))]),
        dict(text=T[4], add=[pr("guide", S["왼 안내판"]), pr("guide", S["오른 안내판"]), *(sk_(SK_ST, h, S[f"안내 꼬치 {h}"]) for h in H_ST)]),
        dict(text=T[5], add=[pr("arm", S["누름 팔"]), pr("keeper", S["왼 누름쇠"]), pr("keeper", S["오른 누름쇠"]), *(sk_(SK_KP, h, S[f"누름쇠 꼬치 {h}"]) for h in H_KP)]),
        dict(text=T[6], add=[sk_(SK_KP, H_PIV, S["팔 핀 꼬치"]), pr("cap", S["팔 마개"])]),
        dict(text=T[7], add=[pr("wheel", m["위 바퀴"]), sk_(SK_AX, "위 굴대", S["위 굴대 꼬치"]), pr("cap", S["위 마개"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
