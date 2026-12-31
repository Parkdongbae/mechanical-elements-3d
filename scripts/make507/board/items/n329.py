# 329 유성 기어 피스톤 안내(카르다노 원) — 출력만으로 만들기
# 고정된 안쪽 톱니 고리(D, 이 40) 속을 지름이 꼭 절반인 톱니바퀴(B, 이 20)가 굴러요. B 를 실은 판(C)이 돌면
# B 의 테두리 한 점(손목 핀)은 고리의 세로 지름 위만 오르내려, 거기에 그냥 매단 피스톤 막대가 안내 없이 곧게 움직여요.
# 따라 만든 3D 모델: src/mm507/models/m329.ts, kit/k329.ts, 설계표 docs/mm507-sheets/329.md
#
# 원본(3D 모델)과 다르게 한 것(까닭은 GUIDE.simplify): 크기 1.4배(모듈 1.75), 판 C 가 톱니바퀴를 겸하고 옆의 같은 크기 손잡이 톱니바퀴로 돌림
#   (플라이휠·축·다리·실린더 없음), 손가락이 톱니에 못 닿게 고리 날개와 벽, 고리 이까지 덮는 돌아가는 살창 덮개를 더함.
# 좌표(mm): x 오른쪽, y 위, z 는 뒤판 앞면에서 앞으로.
# 층: 판 C 뒤 고리 0~2 · 판 C 2.5~8.5 · 손잡이 톱니바퀴 0.3~8.5(원판 13.5, 기둥 41.8까지) · 고리 D 9~11.2(뒤 기둥 0~9) · B 의 이 9.2~11.2
#     · 돌아가는 덮개 11.5~13.5(가운데 테 15) · 고리 D 속 홈의 멈춤 고리 5.2~11.2 · 손목 팔 15.5~17.5 · 피스톤 막대 20.5~25.5(피스톤 28.5)
import math
import os
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":                      # 나눠 맡긴 셈(run_jobs)이 이 파일을 바로 돌릴 때
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 329
NAME = "유성 기어 피스톤 안내"
MODEL = "m329"

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_O = K.model_xy(0.0, 2.10)          # 축 (0, 105)
MODEL_STROKE = 1.00 * K.UNIT             # 손목 핀 왕복 50 mm(= 고리 피치 지름)
PHI0 = 135.0                             # th 0 일 때 판 C 의 핀 방향(모델 t 0 자세). th 는 판 C 가 돈 각(반대쪽)

# ═════════════════ 자리(뒤판 구멍) ═════════════════
HO, HD = "K11", "R11"                    # 가운데 축 · 손잡이 톱니바퀴 축
H_RING = ("H15", "N15", "G15", "O15", "H7", "N7", "G6", "O6", "F6", "P6", "G4", "O4")   # 안쪽 톱니 고리를 붙든 꼬치
H_SUNK = H_RING                          # 멈춤 고리를 모두 고리 D 속에 묻음(손잡이를 쥔 손가락 자리를 비움)
O = K.hole(HO)                           # (0, 120)
P = K.hole(HD)                           # (70, 120)

# ═════════════════ 기어 ═════════════════
M = 1.75                                 # 고리·B 모듈
ZR, ZB = 40, 20
M2, ZC, ZD = 2.0, 35, 35                 # 판 C 와 손잡이 톱니바퀴(같은 크기: 손잡이 기둥이 늘 손목 팔의 먼 쪽에 옴)
HA, HF = 0.9, 1.35                       # 이끝 높이·이뿌리 깊이(모듈 배)
BL = 0.3                                 # 이 두께에서 뺀 틈(기어마다)


def RP(z, m=M):
    return z * m / 2


R = RP(ZB)                               # 17.5 = B 피치 반지름 = 판 C 핀이 도는 반지름
RD = RP(ZR)                              # 35
STROKE = 2 * RD                          # 70
RING_RT = RD - HA * M                    # 고리 이끝(안) 33.4
RING_RF = RD + HF * M                    # 고리 이뿌리 37.4
RING_OUT = RING_RF + 3.6                 # 고리 바깥 41.0
RPC, RPD = RP(ZC, M2), RP(ZD, M2)        # 40, 30
CDIST = RPC + RPD                        # 70
RAC, RAD_ = RPC + HA * M2, RPD + HA * M2  # 이끝 41.8, 31.8

# ═════════════════ 치수 ═════════════════
RING_T = 2.0
Z_BACKRING = (0.0, 2.0)
Z_C = (2.5, 8.5)                         # 판 C 톱니
Z_C_POCKET = 6.3                         # 판 C 앞면의 고리 자리 바닥
Z_C_RING = (6.4, 8.4)
POCKET_R = K.RING_OD / 2 + 0.4
ARB_D = 11.0                             # 판 C 의 B 굴대
ARB_BORE = ARB_D + K.TURN_ALLOW
Z_ARB_TOP = 15.5
NECK_D = 7.0                             # 굴대 앞의 목(손목 팔을 지남)
NECK_BORE = NECK_D + K.TURN_ALLOW
Z_NECK_TOP = 17.7
Z_B = (9.2, 11.2)                        # B 의 이(고리 D 두께 안)
HUB_B = 10.0                             # B 의 가운데 통 반지름
Z_HUB = 15.5
Z_D = (9.0, 11.2)                        # 고리
Z_WALL = (0.5, 9.0)                      # 손잡이 맞물림 위아래를 막는 벽(고리 D 뒤)
Z_DR = (0.3, 8.5)                        # 손잡이 톱니
DISK_R, Z_DISK = 30.0, (8.5, 13.5)       # 손잡이 톱니바퀴 앞의 원판(고리 날개의 둥근 자리를 채움)
CUT_R = DISK_R + 0.3
LOBE_R, LOBE_Y = 52.0, 27.0
Z_COV = (11.5, 13.5)                     # 돌아가는 덮개
LID_R = 39.2                             # 고리의 이(이뿌리 37.4)까지 덮음
LID_HUB = HUB_B + 0.3
BOSS_R, Z_BOSS = LID_HUB + 2.1, 15.0     # 덮개의 통 둘레 테: 손목 팔(15.5) 바로 뒤라 덮개가 앞으로 못 빠짐
SLOT_W, BAR = 6.2, 2.2                   # 덮개의 틈 너비(가는 손가락 7.5 보다 좁아 속의 이에 못 닿음)
PILLAR_R, PILLAR_D = 4.0, 4.0
PILLARS = tuple((23.0 * math.cos(math.radians(a)), 23.0 * math.sin(math.radians(a))) for a in (125.0, 235.0))   # 판 C 에서 본 자리
Z_ARM = (15.5, 17.5)                     # 손목 팔(따로 뽑아 B 의 핀 둘에 끼움)
PEG_D = 3.6
PEGS_B = ((0.0, 7.9), (-7.9, 0.0))       # B 에서 본 자리(어긋난 두 곳이라 한 방향으로만 끼워짐)
Z_CAP = (17.9, 19.9)
Z_PEG_TOP = 20.4
ARM_R0, ARM_R1 = 11.8, 5.0               # 손목 팔 가운데·끝 반지름
WRIST_D = 7.0
WRIST_BORE = WRIST_D + K.TURN_ALLOW
Z_COLLAR = (17.5, 20.1)
Z_WPIN_TOP = 25.7
Z_WRING = (25.9, 27.9)
Z_WPEG_TOP = 28.5
Z_ROD = (20.5, 25.5)
Z_PISTON = (20.5, 28.5)
EYE_R = 7.0
ROD_W = 6.0
ROD_L = 60.0                             # 손목 핀 가운데에서 피스톤 밑까지
PIST_W, PIST_H = 18.0, 14.0
POST_BOSS_R = 9.0
Z_S4, Z_S2 = (5.2, 9.2), (9.2, 11.2)     # 고리 꼬치의 멈춤 고리(4 mm 와 2 mm, 합 6 = 뒤판 두께)
SINK_R = K.RING_OD / 2 + 0.2
SINK_Z = 5.36                            # 묻는 홈의 곧은 바닥. 그 아래는 받침 없이 뽑게 뾰족한 원뿔(세로에서 44도)
SINK_CONE = SINK_Z
KNOB_R = 6.0
CRANK_R = 24.0                           # 손잡이 기둥은 손잡이 톱니바퀴 축에서 24
KNOB_TOP = 41.8

SK_O_LEN, SK_O_Z = 15, (-K.BOARD_T, 9.0)
SK_P_LEN, SK_P_Z = 20, (-K.BOARD_T - 2.0, 12.0)      # 뒤로 2 mm(README 꼬치 규칙): 앞 끝이 손잡이 원판 속에 숨음
SK_SUNK_LEN, SK_SUNK_Z = 20, (-K.BOARD_T - 2.0, 12.0)    # 뒤로 2 mm: 앞 끝이 고리 D 앞면에서 0.8 mm 만 나옴
TH_VIEW = PHI0 - 180.0                   # 조립 자세: B 굴대가 왼쪽 끝(9시), 손목 핀은 고리 한가운데
TH_END = 360.0                           # 판 C 한 바퀴 = 손잡이 한 바퀴 = 모두 처음 자리


# ═════════════════ 자세 ═════════════════
def pose(th):
    """th(도): 판 C 는 PHI0 - th. 판 C 각 phi, B 가운데 Q, B 회전, 손목 W, 손잡이 톱니바퀴 회전 thp"""
    phi = PHI0 - th
    a = math.radians(phi)
    q = (O[0] + R * math.cos(a), O[1] + R * math.sin(a))
    thb = -phi                                        # 고정된 고리 안을 구르는 2:1
    w = (q[0] + R * math.cos(math.radians(thb + 180)), q[1] + R * math.sin(math.radians(thb + 180)))
    thp = 180.0 + 180.0 / ZD - phi * ZC / ZD          # 판 C 와 바깥 맞물림
    return dict(phi=phi, Q=q, thb=thb, W=w, thp=thp)


KNOB_ANG = 180.0 - pose(TH_VIEW)["thp"]  # 톱니바퀴에서 본 기둥 방향(조립 자세에서 왼쪽)


# ═════════════════ 평면 모양(자기 좌표) ═════════════════
def _disc(r, x=0.0, y=0.0, n=64):
    return Point(x, y).buffer(r, n)


@lru_cache(None)
def ext_outline(z, m):
    """바깥 이 기어. 0번 이 가운데가 +x"""
    rp = z * m / 2
    return K.CM.involute_gear(z, m, s=math.pi * m / 2 - BL, ra=rp + HA * m, rf=rp - HF * m)


@lru_cache(None)
def ring_void():
    """안쪽 톱니 고리의 빈 모양(같은 인벌류트를 거꾸로). 0번 이 사이 가운데가 +x"""
    return K.CM.involute_gear(ZR, M, s=math.pi * M / 2 + BL, ra=RD + HF * M, rf=RD - HA * M)


def post_xy(h):
    x, y = K.hole(h)
    return (x - O[0], y - O[1])


def _wings(r_disc, r_from):
    """둥근 판(반지름 r_disc) + 고리 꼬치 열두 곳으로 뻗은 날개(고리 가운데 기준)"""
    g = [_disc(r_disc, n=128)]
    pts = {h: post_xy(h) for h in H_RING}
    for x, y in pts.values():
        d = math.hypot(x, y)
        g.append(K.stadium((x / d * r_from, y / d * r_from), (x, y), 2 * POST_BOSS_R))
    for sgn in (-1, 1):                                   # 아래 날개(왼쪽·오른쪽), 위 귀 둘
        low = [_disc(POST_BOSS_R, *q) for h, q in pts.items() if sgn * q[0] > 0 and K.hole(h)[1] <= 80]
        g.append(unary_union(low).convex_hull)
        top = [q for h, q in pts.items() if sgn * q[0] > 0 and K.hole(h)[1] >= 160]
        if len(top) > 1:
            g.append(K.stadium(top[0], top[-1], 2 * POST_BOSS_R))
    return unary_union(g)


def _post_holes():
    return unary_union([K.fit_hole(*post_xy(h)) for h in H_RING])


def lobe_plan():
    """손잡이 맞물림을 덮는 날개(고리 가운데 기준). 손잡이 원판 자리는 둥글게 비움"""
    g = _disc(LOBE_R, n=256).intersection(box(30.0, -LOBE_Y, 60.0, LOBE_Y))
    return g.difference(_disc(CUT_R, P[0] - O[0], 0.0, n=256))


def wall_plan():
    """맞물림 위와 아래를 뒤에서 막는 벽 둘(판 C 와 손잡이 톱니 이끝에서 0.7 떨어짐)"""
    g = unary_union([box(20.0, s * 22.0 if s > 0 else -24.0, 60.0, 24.0 if s > 0 else -22.0) for s in (-1, 1)])
    return g.difference(_disc(RAC + 0.7, n=256)).difference(_disc(RAD_ + 0.7, P[0] - O[0], 0.0, n=256)).intersection(_disc(LOBE_R, n=256))


def ring_plan():
    """고리 D(고리 가운데 기준)"""
    g = unary_union([_wings(RING_OUT, RING_RF + 1), lobe_plan()]).difference(_disc(CUT_R, P[0] - O[0], 0.0, n=256))
    return g.difference(ring_void()).difference(_post_holes())


def lid_plan(slots=True):
    """돌아가는 덮개(판 C 에서 본 자리): B 통 구멍, 기둥 핀 구멍 둘, 살창 틈"""
    g = _disc(LID_R, n=256).difference(_disc(LID_HUB, R, 0.0, n=128))
    if slots:
        keep = _disc(LID_R - 2.1, n=256).difference(_disc(LID_HUB + 2.1, R, 0.0)).difference(unary_union([_disc(PILLAR_R + 0.2, *p) for p in PILLARS]))
        pitch = SLOT_W + BAR
        bars = unary_union([box(-45.0, k * pitch - SLOT_W / 2, 45.0, k * pitch + SLOT_W / 2) for k in range(-5, 6)])
        g = g.difference(bars.intersection(keep))
    return g.difference(unary_union([_disc(PILLAR_D / 2 + 0.075, *p) for p in PILLARS]))


def carrier_plan():
    return ext_outline(ZC, M2).difference(K.turn_hole())


def b_plan():
    return ext_outline(ZB, M).difference(_disc(ARB_BORE / 2))


def arm_plan():
    g = unary_union([_disc(ARM_R0), K.stadium((0, 0), (-R, 0), 2 * ARM_R1)])
    g = g.difference(_disc(NECK_BORE / 2))
    return g.difference(unary_union([_disc(PEG_D / 2 + 0.075, *p) for p in PEGS_B]))


def rod_plan():
    """피스톤 막대(손목 핀 가운데가 원점, 아래로)"""
    g = unary_union([_disc(EYE_R), box(-ROD_W / 2, -ROD_L + PIST_H - 0.1, ROD_W / 2, 0), piston_plan()])
    return g.difference(_disc(WRIST_BORE / 2))


def piston_plan():
    return box(-PIST_W / 2, -ROD_L, PIST_W / 2, -ROD_L + PIST_H)


def drive_plan():
    return ext_outline(ZD, M2).difference(K.turn_hole())


def knob_xy():
    return (CRANK_R * math.cos(math.radians(KNOB_ANG)), CRANK_R * math.sin(math.radians(KNOB_ANG)))


# ═════════════════ 입체(자기 좌표, 앞뒤는 조립 높이) ═════════════════
def foot_plan():
    """고리 D 뒤의 기둥 발(고리 가운데 기준). 판 C 톱니가 도는 원 안쪽은 깎음"""
    g = unary_union([_disc(POST_BOSS_R, *post_xy(h)) for h in H_RING])
    return g.difference(_disc(RAC + 0.6, n=256)).difference(ring_void())


def ring_solid():
    m = K.prism(ring_plan(), *Z_D)
    m += K.prism(foot_plan().difference(_post_holes()), 0.0, Z_D[0] + 0.01)
    m += K.prism(wall_plan(), Z_WALL[0], Z_D[0] + 0.01)
    r0 = 0.001
    cuts = {}
    for h in H_SUNK:
        x, y = post_xy(h)
        c = mf.Manifold.cylinder(Z_D[1] - SINK_Z + 1.0, SINK_R, SINK_R, 64).translate((x, y, SINK_Z))
        cuts[h] = c + mf.Manifold.cylinder(SINK_CONE, r0, SINK_R, 64).translate((x, y, SINK_Z - SINK_CONE + 0.001))
        m -= cuts[h]
    for a in H_SUNK:                                          # 10 mm 로 이웃한 두 홈은 하나로 터서 얇은 살이 안 남게
        for b in H_SUNK:
            if a < b and math.dist(post_xy(a), post_xy(b)) < 2 * SINK_R + 1.0:
                m -= mf.Manifold.batch_hull([cuts[a], cuts[b]])
    return m


def carrier_solid():
    m = K.prism(carrier_plan(), *Z_C) - K.prism(_disc(POCKET_R), Z_C_POCKET, Z_C[1] + 1)
    m += K.prism(_disc(ARB_D / 2, R, 0), Z_C[1] - 0.01, Z_ARB_TOP)
    m += K.prism(_disc(NECK_D / 2, R, 0), Z_ARB_TOP - 0.01, Z_NECK_TOP)
    m += K.prism(_disc(K.SKEWER_D / 2, R, 0), Z_NECK_TOP - 0.01, Z_PEG_TOP)
    for p in PILLARS:
        m += K.prism(_disc(PILLAR_R, *p), Z_C[1] - 0.01, Z_COV[0])
        m += K.prism(_disc(PILLAR_D / 2, *p), Z_COV[0] - 0.01, Z_COV[1])
    return m


def b_solid():
    m = K.prism(b_plan(), *Z_B)
    m += K.prism(_disc(HUB_B).difference(_disc(ARB_BORE / 2)), Z_B[1] - 0.01, Z_HUB)
    for p in PEGS_B:
        m += K.prism(_disc(PEG_D / 2, *p), Z_HUB - 0.01, Z_ARM[1])
    return m


def boss_plan():
    return _disc(BOSS_R, R, 0.0, n=128).difference(_disc(LID_HUB, R, 0.0, n=128))


def lid_solid():
    return K.prism(lid_plan(), *Z_COV) + K.prism(boss_plan(), Z_COV[1] - 0.01, Z_BOSS)


def arm_solid():
    m = K.prism(arm_plan(), *Z_ARM)
    m += K.prism(_disc(ARM_R1, -R, 0), Z_ARM[1] - 0.01, Z_COLLAR[1])
    m += K.prism(_disc(WRIST_D / 2, -R, 0), Z_COLLAR[1] - 0.01, Z_WPIN_TOP)
    m += K.prism(_disc(K.SKEWER_D / 2, -R, 0), Z_WPIN_TOP - 0.01, Z_WPEG_TOP)
    return m


def rod_solid():
    return K.prism(rod_plan(), *Z_ROD) + K.prism(piston_plan(), Z_ROD[1] - 0.01, Z_PISTON[1])


def drive_solid():
    m = K.prism(drive_plan(), *Z_DR)
    m += K.prism(_disc(DISK_R, n=128).difference(K.turn_hole()), Z_DISK[0] - 0.01, Z_DISK[1])
    return m + K.prism(_disc(KNOB_R, *knob_xy()), Z_DISK[1] - 0.01, KNOB_TOP)


# ── 조립 자리(뒤판 좌표) ──
def ring_asm():
    return ring_solid().translate((O[0], O[1], 0))


def carrier_asm(th=TH_VIEW):
    return carrier_solid().rotate((0, 0, pose(th)["phi"])).translate((O[0], O[1], 0))


def lid_asm(th=TH_VIEW):
    return lid_solid().rotate((0, 0, pose(th)["phi"])).translate((O[0], O[1], 0))


def b_asm(th=TH_VIEW):
    p = pose(th)
    return b_solid().rotate((0, 0, p["thb"])).translate((p["Q"][0], p["Q"][1], 0))


def arm_asm(th=TH_VIEW):
    p = pose(th)
    return arm_solid().rotate((0, 0, p["thb"])).translate((p["Q"][0], p["Q"][1], 0))


def rod_asm(th=TH_VIEW):
    w = pose(th)["W"]
    return rod_solid().translate((w[0], w[1], 0))


def drive_asm(th=TH_VIEW):
    return drive_solid().rotate((0, 0, pose(th)["thp"])).translate((P[0], P[1], 0))


def handle_pt(th=TH_VIEW):
    a = math.radians(pose(th)["thp"] + KNOB_ANG)
    return (P[0] + CRANK_R * math.cos(a), P[1] + CRANK_R * math.sin(a))


def sk_solid(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def ring_plan_2d(x, y):
    return Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48))


def ring_k(x, y, z0, t=RING_T):
    return K.prism(ring_plan_2d(x, y), z0, z0 + t)


def cap_solid(th=TH_VIEW):
    return ring_k(*pose(th)["Q"], Z_CAP[0])


def wring_solid(th=TH_VIEW):
    return ring_k(*pose(th)["W"], Z_WRING[0])


def board_solid():
    return K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])), -K.BOARD_T, 0)


def base_solid():
    return mf.Manifold.cube((240.0, K.BASE_TOP, 96.0)).translate((-120.0, 0.0, -33.0))


@lru_cache(None)
def _statics():
    out = {f"꼬치 {HO}": sk_solid(*O, *SK_O_Z), f"꼬치 {HD}": sk_solid(*P, *SK_P_Z),
           f"{HO} 뒤 고리": ring_k(*O, Z_BACKRING[0]), f"{HO} 앞 고리": ring_k(*O, Z_C_RING[0]),
           "고리 D": ring_asm()}
    for h in H_RING:
        out[f"꼬치 {h}"] = sk_solid(*K.hole(h), *SK_SUNK_Z)
        out[f"{h} 고리 4"] = ring_k(*K.hole(h), Z_S4[0], 4.0)
        out[f"{h} 고리 2"] = ring_k(*K.hole(h), Z_S2[0])
    return out


def statics():
    """움직이지 않는 것"""
    return dict(_statics())


def movers(th):
    return {"판 C": carrier_asm(th), "톱니바퀴 B": b_asm(th), "돌아가는 덮개": lid_asm(th), "손목 팔": arm_asm(th), "B 마개 고리": cap_solid(th),
            "피스톤 막대": rod_asm(th), "손목 고리": wring_solid(th), "손잡이 톱니바퀴": drive_asm(th)}


# ═════════════════ 목록 ═════════════════
def _print(m, flip=False):
    """뽑는 자세: flip 이면 뒤집어서, 바닥 z=0 · 가운데"""
    if flip:
        m = m.rotate((180.0, 0.0, 0.0))
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


PARTS = [
    dict(file="329-ring.stl", label=f"안쪽 톱니 고리 D({ZR}이, 날개 판 한 몸)", count=1, make=lambda: _print(ring_solid(), True),
         pose="앞면을 바닥에 놓고 뒤 기둥과 벽이 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="329-carrier.stl", label=f"판 C({ZC}이 톱니바퀴 + 굴대·덮개 기둥 한 몸)", count=1, make=lambda: _print(carrier_solid()),
         pose="톱니 면을 바닥에 놓고 굴대가 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="329-gear-b.stl", label=f"톱니바퀴 B({ZB}이, 작은 핀 둘)", count=1, make=lambda: _print(b_solid()),
         pose="작은 핀 둘이 위로 오게 납작하게 뽑아요. 받침 필요 없음"),
    dict(file="329-lid.stl", label="돌아가는 덮개(살창 원판)", count=1, make=lambda: _print(lid_solid()),
         pose="납작하게 뽑아요. 투명한 필라멘트면 속이 더 잘 보여요. 받침 필요 없음"),
    dict(file="329-wrist-arm.stl", label="손목 팔(손목 핀 한 몸)", count=1, make=lambda: _print(arm_solid()),
         pose="납작한 면을 바닥에 놓고 손목 핀이 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="329-rod.stl", label="피스톤 막대 A(피스톤 한 몸)", count=1, make=lambda: _print(rod_solid()),
         pose="납작한 뒷면을 바닥에 눕혀 뽑아요. 받침 필요 없음"),
    dict(file="329-drive.stl", label=f"손잡이 톱니바퀴({ZD}이 + 원판·손잡이 기둥 한 몸)", count=1, make=lambda: _print(drive_solid()),
         pose="톱니 면을 바닥에 놓고 손잡이 기둥이 위로 서게 뽑아요. 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_O_LEN, count=1, use="가운데 축(판 C). 뒤 끝을 뒤판 뒷면에 맞춰요", at=[HO]),
    dict(len=SK_P_LEN, count=1, use="손잡이 톱니바퀴 축. 뒤 끝이 뒤판 뒤로 2 mm 나오게 꽂아요", at=[HD]),
    dict(len=SK_SUNK_LEN, count=len(H_SUNK), use="고리 D 를 붙드는 꼬치(멈춤 고리를 고리 D 속에 묻음). 뒤 끝이 뒤판 뒤로 2 mm 나오게 꽂아요", at=list(H_SUNK)),
]
RINGS = {2: 4 + len(H_RING), 4: len(H_RING)}
BUY = []

GUIDE = dict(
    principle=f"고정된 안쪽 톱니 고리 D 속을, 지름이 꼭 절반인 톱니바퀴 B 가 굴러가요(이 {ZR}개와 {ZB}개). "
              "그러면 B 테두리의 한 점은 고리의 지름 위를 곧게만 오가요. 그 점에 손목 핀을 세우고 피스톤 막대를 그냥 매달면, "
              "막대를 잡아 주는 것이 없어도 똑바로 오르내려요.",
    steps=[
        f"꼬치를 {SK_O_LEN} mm 1개, {SK_P_LEN} mm 13개 잘라요. {HO} 구멍에 {SK_O_LEN} mm 꼬치를 뒤 끝이 뒤판 뒷면과 나란하게 꽂고 2 mm 고리를 끼워요. 판 C 를 끼우고 가운데 오목한 자리에 2 mm 고리를 눌러 넣은 다음, 굴대가 왼쪽 끝(9시)에 오게 돌려 둬요.",
        f"{HD} 구멍에는 {SK_P_LEN} mm 꼬치를 뒤판 뒤로 2 mm 나오게 꽂아요(앞 끝이 손잡이 원판 속에 숨어 손가락에 안 닿아요). 손잡이 기둥이 왼쪽을 보게 손잡이 톱니바퀴를 끼워 판 C 와 맞물리고 뒤판까지 밀어요.",
        f"{', '.join(H_RING)} 구멍에 {SK_SUNK_LEN} mm 꼬치 12개를 뒤판 뒤로 2 mm 나오게 꽂고, 고리 D 의 구멍을 맞춰 뒤 기둥이 뒤판에 닿을 때까지 밀어요.",
        "톱니바퀴 B 를 작은 핀이 앞으로 오게 판 C 의 굴대에 끼워 고리 D 의 이에 물려요. 작은 핀 하나가 B 의 오른쪽(3시)에 오게 해요. 돌아가는 덮개를 둥근 테가 앞으로 오게 B 의 가운데 통에 씌우고 판 C 의 기둥 핀 둘에 눌러 끼워요.",
        "꼬치마다 고리 D 의 둥근 홈 속에 4 mm 고리와 2 mm 고리를 차례로 끝까지 눌러 넣어요(볼펜 대처럼 속이 빈 것으로 눌러요). 고리 D 가 앞으로 빠지지 않게 붙드는 고리예요.",
        "손목 팔을 작은 핀 둘에 눌러 끼우고 굴대 끝에 2 mm 고리를 눌러 끼워요. 손목 핀이 고리 한가운데에 왔는지 꼭 봐요. 아니면 팔과 B 를 빼서 B 를 이 하나씩 옮겨 다시 끼워요.",
        "피스톤 막대의 둥근 구멍을 손목 핀에 걸고 핀 끝에 2 mm 고리를 눌러 끼워요. 막대가 저절로 아래로 늘어져요. 손잡이 기둥을 잡고 천천히 돌려요.",
    ],
    ask=["손잡이를 돌리는 동안 손목 핀은 뒤판 K 줄 구멍에서 벗어난 적이 있나요? B 의 다른 곳에 점을 찍고 따라가 보면 어떤 길이 그려질까요?",
         "만약 B 의 이를 20개가 아니라 16개로 바꾸면(고리는 그대로 40개) 손목 핀이 여전히 곧게 움직일까요?"],
    simplify=[
        f"크기를 3D 모델의 1.4배로 키웠어요(손목 핀이 오가는 길 {STROKE:g} mm, 모델은 {MODEL_STROKE:g} mm). 고리와 B 의 이 개수(40과 20)는 같아요. 축은 뒤판 구멍 {HO} 로 옮겨 모델 자리보다 {O[1] - MODEL_O[1]:g} mm 위예요.",
        f"모델은 판 C 와 플라이휠이 박힌 축이 돌아요. 여기서는 꼬치가 돌지 않고, 판 C 를 톱니바퀴(이 {ZC}개)로 만들어 옆의 같은 크기 손잡이 톱니바퀴(이 {ZD}개)로 돌려요. 손잡이를 한 바퀴 돌리면 판 C 도 한 바퀴 돌고, 서로 반대로 돌아요. 플라이휠, 다리, 증기, 실린더는 뺐어요.",
        "모델에 없는 돌아가는 덮개와 고리 D 의 오른쪽 날개·벽을 더했어요. 톱니가 맞물리는 곳에 손가락이 못 들어가게 하려고요. 덮개는 틈 사이로 속의 톱니가 보여요. 가운데의 둥근 테는 바로 앞의 손목 팔에 막혀 덮개가 빠지지 않게 해요.",
        "고리 D 는 모델의 다리 대신 뒤판 꼬치 12개에 끼우고, 꼬치마다 홈 속에 묻은 멈춤 고리 6 mm 로 막아요. 접착제는 쓰지 않아요.",
        "피스톤 막대는 모델보다 짧게 했고, 잡아 주는 누르개는 뺐어요. 손목 팔은 받침 없이 뽑으려고 B 와 따로 뽑아 작은 핀 둘로 끼워요.",
    ],
    note="모두 받침 없이 뽑혀요. 톱니가 있는 넷(고리 D, 판 C, 톱니바퀴 B, 손잡이 톱니바퀴)은 같은 프린터와 같은 설정으로 뽑고 채움 20 이상, 벽 3겹 이상을 권해요. "
         "이가 빡빡하면 이 옆면을 사포로 살짝 문질러요. 손잡이는 기둥만 잡고 둥글게 돌려요. 가운데 축이 가는 꼬치라 앞뒤로 세게 밀거나 당기지 않아요. 손을 놓으면 막대 무게로 조금 돌아갈 수 있어요.",
)


# ═════════════════ 셈 ═════════════════
def weight_n(*solids):
    return sum(float(s.volume()) for s in solids) * 1.24e-3 * 9.81e-3


def free_arc(a, b, spin_a, span=4.0):
    """평면 모양 b 를 붙잡고 a 를 spin_a(각) → 모양으로 돌려 닿기 전까지 앞뒤 각 (lo, hi)(도). 처음부터 겹치면 None"""
    def ov(d):
        return spin_a(a, d).intersection(b).area > 1e-6
    if ov(0.0):
        return None
    out = []
    for s in (-1, 1):
        lo, hi = 0.0, None
        x = 0.0
        while x < span:
            x += 0.1
            if ov(s * x):
                hi = x
                break
            lo = x
        if hi is None:
            return None
        for _ in range(12):
            mid = (lo + hi) / 2
            lo, hi = (lo, mid) if ov(s * mid) else (mid, hi)
        out.append(s * lo)
    return tuple(out)


def _put(g, deg, c):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), c[0], c[1])


@lru_cache(None)
def mesh_sweep():
    """판 C 세 바퀴(9도마다): (고리·B 겹친 넓이, 판 C·손잡이 톱니 겹친 넓이, B 가 노는 각, 판 C 톱니가 노는 각)"""
    ring = _put(_disc(RING_OUT, n=128).difference(ring_void()), 0.0, O)
    ov1 = ov2 = 0.0
    pl1, pl2 = [], []
    for k in range(120):
        th = 9.0 * k
        p = pose(th)
        bg = _put(ext_outline(ZB, M), p["thb"], p["Q"])
        cg = _put(ext_outline(ZC, M2), p["phi"], O)
        dg = _put(ext_outline(ZD, M2), p["thp"], P)
        ov1 = max(ov1, bg.intersection(ring).area)
        ov2 = max(ov2, cg.intersection(dg).area)
        if k % 8 == 0:
            a = free_arc(ext_outline(ZB, M), ring, lambda g, d: _put(g, p["thb"] + d, p["Q"]))
            b = free_arc(ext_outline(ZC, M2), dg, lambda g, d: _put(g, p["phi"] + d, O))
            pl1.append(None if a is None else a[1] - a[0])
            pl2.append(None if b is None else b[1] - b[0])
    return ov1, ov2, pl1, pl2


def tilt():
    """매단 막대가 손목 핀의 마찰로 기울 수 있는 가장 큰 각(도)과 피스톤 밑의 옆 어긋남"""
    g = rod_plan()
    pist = piston_plan().area * (Z_PISTON[1] - Z_ROD[1])
    base = g.area * (Z_ROD[1] - Z_ROD[0])
    d = -(g.centroid.y * base + piston_plan().centroid.y * pist) / (base + pist)
    s = 0.3 * (WRIST_BORE / 2) / d
    return math.degrees(math.asin(s)), ROD_L * s, d


# ═════════════════ 손가락이 톱니에 닿나(입체 칸) ═════════════════
FR = 3.75                                 # 가는 손가락(지름 10)이 눌린 지름 7.5 의 반
CELL = 0.6


def solid_prisms(th):
    """한 자세의 모든 것 [(평면 모양, z0, z1)](뒤판 좌표)"""
    p = pose(th)
    at = lambda g, deg, c: _put(g, deg, c)                                     # noqa: E731
    out = [(at(ring_plan(), 0, O), *Z_D), (at(foot_plan(), 0, O), 0.0, Z_D[0]), (at(wall_plan(), 0, O), Z_WALL[0], Z_D[0]),
           (at(carrier_plan(), p["phi"], O), *Z_C), (at(boss_plan(), p["phi"], O), Z_COV[1], Z_BOSS), (at(lid_plan(), p["phi"], O), *Z_COV),
           (at(b_plan(), p["thb"], p["Q"]), *Z_B), (at(_disc(HUB_B), p["thb"], p["Q"]), Z_B[1], Z_HUB), (at(arm_plan(), p["thb"], p["Q"]), *Z_ARM),
           (_disc(ARB_D / 2, *p["Q"]), Z_C[1], Z_PEG_TOP), (_disc(K.RING_OD / 2, *p["Q"]), *Z_CAP),
           (affinity.translate(rod_plan(), *p["W"]), *Z_ROD), (_disc(K.RING_OD / 2, *p["W"]), *Z_WRING), (_disc(ARM_R1, *p["W"]), Z_ARM[0], Z_WPIN_TOP),
           (affinity.translate(piston_plan(), *p["W"]), Z_ROD[1], Z_PISTON[1]),
           (at(drive_plan(), p["thp"], P), *Z_DR), (_disc(DISK_R, *P), *Z_DISK), (_disc(KNOB_R, *handle_pt(th)), Z_DISK[1], KNOB_TOP)]
    out += [(_disc(POCKET_R, *O), Z_C_POCKET, Z_C_RING[1])]
    for c in PILLARS:
        out.append((at(_disc(PILLAR_R, *c), p["phi"], O), Z_C[1], Z_COV[0]))
    return out


def contacts(th):
    """맞물리는 자리의 점: 고리와 B 는 구르는 접점, 판 C 와 손잡이 톱니는 맞물린 곳과 두 이끝 원이 만나는 곳"""
    p = pose(th)
    a = math.radians(p["phi"])
    x = (CDIST ** 2 + RAC ** 2 - RAD_ ** 2) / (2 * CDIST)
    y = math.sqrt(RAC ** 2 - x ** 2)
    return {"고리와 B": [(O[0] + RD * math.cos(a), O[1] + RD * math.sin(a), z) for z in np.linspace(*Z_B, 4)],
            "판 C 와 손잡이 톱니": [(O[0] + u, O[1] + v, z) for u, v in ((RPC, 0.0), (x, y), (x, -y)) for z in np.linspace(Z_C[0], Z_C[1], 5)]}


def reach(th):
    """앞과 옆에서 이어져 들어올 수 있는 가는 손가락(공, 지름 7.5) 가운데에서 맞물림 점까지의 가장 가까운 거리에서 손가락 반지름을 뺀 값 {이름: mm}"""
    xs = np.arange(O[0] - 52.0, O[0] + 70.0, CELL)
    ys = np.arange(O[1] - 56.0, O[1] + 56.0, CELL)
    zs = np.arange(-1.0, 34.0, CELL)
    X_, Y_ = np.meshgrid(xs, ys, indexing="ij")
    prisms = solid_prisms(th) + [(box(xs[0] - 9, ys[0] - 9, xs[-1] + 9, ys[-1] + 9), -K.BOARD_T, 0.0)]
    cache = {}
    free = np.zeros((len(xs), len(ys), len(zs)), bool)
    for k, z in enumerate(zs):
        blocked = np.zeros(X_.shape, bool)
        for i, (g, z0, z1) in enumerate(prisms):
            dz = max(z0 - z, z - z1, 0.0)
            if dz >= FR:
                continue
            r = math.sqrt(FR * FR - dz * dz)
            key = i, round(r, 3)
            if key not in cache:
                q = g.buffer(r, 12)
                shapely.prepare(q)
                cache[key] = shapely.contains_xy(q, X_, Y_)
            blocked |= cache[key]
        free[:, :, k] = ~blocked
    got = np.zeros_like(free)
    for ax in (0, 1):
        for end in (0, -1):
            idx = [slice(None)] * 3
            idx[ax] = end
            got[tuple(idx)] = free[tuple(idx)]
    got[:, :, -1] = free[:, :, -1]
    n = -1
    while got.sum() != n:
        n = got.sum()
        for ax in (2, 0, 1):
            for step in (1, -1):
                # 한 줄씩 끝까지 번지게
                m = got.shape[ax]
                order = range(1, m) if step == 1 else range(m - 2, -1, -1)
                g_ = np.moveaxis(got, ax, 0)
                f_ = np.moveaxis(free, ax, 0)
                for j in order:
                    g_[j] |= g_[j - step] & f_[j]
    out = {}
    for nm, pts in contacts(th).items():
        best = 99.0
        for x, y, z in pts:
            sel = [np.nonzero(np.abs(v - c) < 14.0)[0] for v, c in ((xs, x), (ys, y), (zs, z))]
            sub = got[np.ix_(*sel)]
            if sub.any():
                i, j, k = np.nonzero(sub)
                d = np.sqrt((xs[sel[0][i]] - x) ** 2 + (ys[sel[1][j]] - y) ** 2 + (zs[sel[2][k]] - z) ** 2)
                best = min(best, float(d.min()) - FR)
        out[nm] = best
    return out


REACH_TH = [float(PHI0 - a) for a in range(0, 360, 45)]


# ═════════════════ 끼임(공통 셈) ═════════════════
def knob_gap():
    """손잡이 기둥과 손목 팔·피스톤 막대의 가장 가까운 평면 거리(맞물린 채 함께 도는 72 자세)"""
    out = 99.0
    for t in range(0, 360, 5):
        arm = _put(arm_plan().union(_disc(ARM_R1, -R, 0)), pose(t)["thb"], pose(t)["Q"])
        out = min(out, _disc(KNOB_R, *handle_pt(t)).distance(unary_union([arm, affinity.translate(rod_plan(), *pose(t)["W"])])))
    return float(out)


def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    at = lambda g: affinity.translate(g, *O)                                   # noqa: E731
    return {"판 C": ("W", fat(carrier_plan()), Z_C[1]),
            "돌아가는 덮개": ("W", fat(lid_plan(False).union(_disc(LID_HUB + 0.1, R, 0.0))), Z_COV[1]),
            "덮개의 통 테": ("W", fat(boss_plan()), Z_BOSS),
            "손목 팔": ("B", fat(unary_union([arm_plan(), _disc(ARM_R1, -R, 0)])), Z_COLLAR[1]),
            "피스톤 막대": ("R", fat(rod_plan()), Z_PISTON[1]),
            "손잡이 톱니": ("D", fat(drive_plan()), Z_DR[1]),
            "손잡이 원판": ("D", fat(_disc(DISK_R, n=128)), Z_DISK[1]),
            "손잡이 기둥": ("D", fat(_disc(KNOB_R, *knob_xy())), KNOB_TOP),
            "고리 D": ("fix", fat(at(ring_plan())), Z_D[1]),
            "뒤 기둥 발": ("fix", fat(at(foot_plan())), Z_D[0]),
            "꼬치 끝": ("fix", fat(unary_union([_disc(K.SKEWER_D / 2, *K.hole(h)) for h in H_RING])), SK_SUNK_Z[1]),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0.0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


def pinch_skip():
    flat = f"손목 팔은 돌아가는 덮개 앞면({Z_COV[1]:g})보다 {Z_ARM[0] - Z_COV[1]:g} mm, 고리 D 앞면보다 {Z_ARM[0] - Z_D[1]:.1f} mm 앞의 평평한 면 위를 지나감"
    rod = f"막대와 덮개 앞면 사이가 앞뒤 {Z_ROD[0] - Z_COV[1]:g} mm 라 손가락이 못 들어감"
    mesh = "맞물림은 고리 D 날개와 벽이 막아 손가락이 못 닿음(아래의 손가락이 톱니에 닿나 줄)"
    behind = "판 C 는 고리 D 뒤(앞뒤 0.5 mm)에서 돎"
    back = f"뒤 기둥 발은 고리 D 뒤(높이 {Z_D[0]:g} 까지)이고 사이를 고리 D 가 막음"
    f = frozenset
    above = f"손잡이 원판(높이 {Z_DISK[1]:g} 까지) 위 {Z_ARM[0] - Z_DISK[1]:g} mm 를 지나감(가는 손가락도 못 들어가는 높이 틈)"
    return {f(("손목 팔", "고리 D")): flat, f(("손목 팔", "돌아가는 덮개")): flat,
            f(("피스톤 막대", "고리 D")): rod, f(("피스톤 막대", "돌아가는 덮개")): rod, f(("피스톤 막대", "손목 팔")): "손목 핀으로 이어진 관절",
            f(("판 C", "손잡이 톱니")): mesh, f(("판 C", "고리 D")): behind, f(("판 C", "뒤 기둥 발")): "이끝에서 0.6 mm 떨어진 둥근 벽이고 고리 D 뒤라 손가락이 못 감",
            f(("손잡이 원판", "고리 D")): "원판과 같은 가운데의 둥근 자리에 0.3 mm 틈으로 들어 있어 좁아지지 않음",
            f(("손잡이 톱니", "덮개의 통 테")): f"손잡이 톱니(높이 {Z_DR[1]:g} 까지)와 덮개의 통 테({Z_COV[1]:g} 부터)는 높이가 {Z_COV[1] - Z_DR[1]:g} mm 떨어져 있고 톱니 앞은 고리 D 날개가 덮음",
            f(("덮개의 통 테", "피스톤 막대")): f"막대({Z_ROD[0]:g} 부터)와 덮개의 통 테 앞면({Z_BOSS:g}) 사이가 앞뒤 {Z_ROD[0] - Z_BOSS:g} mm 라 손가락(눌려도 7.5)이 못 들어감",
            f(("덮개의 통 테", "손잡이 원판")): f"원판 앞면({Z_DISK[1]:g})은 덮개 앞면과 같은 높이의 평평한 바닥이고 통 테는 그 위라, 통 테와 마주 보는 원판의 벽이 없음",
            f(("손잡이 톱니", "고리 D")): "손잡이 톱니는 고리 D 날개 뒤(앞뒤 0.5 mm)에서 돎",
            f(("손목 팔", "뒤 기둥 발")): back, f(("피스톤 막대", "뒤 기둥 발")): back,
            f(("손잡이 원판", "손목 팔")): above,
            f(("손잡이 원판", "피스톤 막대")): f"원판 앞면과 막대 사이가 앞뒤 {Z_ROD[0] - Z_DISK[1]:g} mm 라 손가락이 못 들어감",
            f(("손잡이 원판", "판 C")): f"원판(높이 {Z_DISK[0]:g} 부터)과 판 C 의 이(높이 {Z_C[1]:g} 까지)는 높이가 안 겹침",
            f(("손잡이 원판", "돌아가는 덮개")): f"앞면 높이가 같은({Z_COV[1]:g}) 두 둥근 원판 사이의 {CDIST - DISK_R - LID_R:.1f} mm 틈이라 손가락이 들어갈 깊이가 없음(그 위로는 평평한 면)",
            f(("손잡이 기둥", "돌아가는 덮개")): f"기둥은 원판 앞면({Z_DISK[1]:g}) 위에 있고 덮개는 {Z_COV[1]:g} 까지라 높이가 안 겹쳐 사이에 손가락이 끼일 면이 없음",
            f(("손잡이 톱니", "돌아가는 덮개")): f"손잡이 톱니(높이 {Z_DR[1]:g} 까지)는 돌아가는 덮개 뒤에서 돌고 사이를 고리 D 날개가 막음",
            f(("손잡이 기둥", "판 C")): f"판 C 의 이(높이 {Z_C[1]:g} 까지)는 고리 D 날개와 원판 뒤에 있어 기둥(높이 {Z_DISK[1]:g} 부터)을 짚은 손가락이 못 감"}


@lru_cache(None)
def nip():
    """손잡이 한 바퀴 = 판 C 한 바퀴. 모두 맞물려 한 길로 움직임"""
    def fn(t, e):
        p = pose(t)
        return {"W": (p["phi"], O), "B": (p["thb"], p["Q"]), "R": (0.0, p["W"]), "D": (p["thp"], P)}
    path = X.Path("손잡이를 한 바퀴 돌림", fn, 0.0, 360.0, "loop", hand=[("D", knob_xy())], same="톱니 수와 피치 반지름으로 정해지고 뽑기 오차에 안 바뀜")
    why = "놀음은 0.3 mm 아래라 윤곽 오차 0.3 mm 안에 듦"
    return X.Pinch(pinch_bodies, [path], skip=pinch_skip(), no_play={"W": why, "B": why, "D": why, "R": "핀에 매달려 옆으로 그냥 밀려남"})


# ═════════════════ 잠김과 손 힘 ═════════════════
def journals():
    """(손잡이 축, 판 C 축, B 굴대): 두 높이 구간에서 버티는 셈"""
    r = K.TURN_D / 2
    jd = X.Journal((Z_DR[0], Z_DR[0] + 1.0), (SK_P_Z[1] - 1.0, SK_P_Z[1]), (r, r), K.RING_OD / 2, K.RING_OD / 2)
    jc = X.Journal((Z_C[0], Z_C[0] + 1.0), (Z_C_POCKET - 1.0, Z_C_POCKET), (r, r), K.RING_OD / 2, K.RING_OD / 2)
    jb = X.Journal((Z_B[0], Z_B[0] + 1.0), (Z_HUB - 1.0, Z_HUB), (ARB_BORE / 2, ARB_BORE / 2), HUB_B, HUB_B)
    return jd, jc, jb


def hands_knob():
    mid = (0.0, CRANK_R, (KNOB_TOP + Z_DISK[1]) / 2)
    return X.pushes(mid, (0.0, CRANK_R, KNOB_TOP), (-1.0, 0.0, 0.0))


def mesh_dir():
    """맞물린 이가 미는 힘의 방향(세로 1 에 압력각 20도의 벌리는 몫)"""
    return math.tan(math.radians(20.0))


def lock_table():
    jd, jc, jb = journals()
    s = mesh_dir()
    zc = sum(Z_C) / 2
    tooth_c = {"맞물린 이가 올릴 때": ((RPC, 0.0, zc), (-s, 1.0, 0.0)), "내릴 때": ((RPC, 0.0, zc), (-s, -1.0, 0.0))}
    zb = sum(Z_B) / 2
    tooth_b = {"고리 이가 밀 때": ((R, 0.0, zb), (-s, 1.0, 0.0)), "거꾸로": ((R, 0.0, zb), (-s, -1.0, 0.0))}
    return {"손잡이": X.turn_lock(jd, hands_knob()), "판 C": X.turn_lock(jc, tooth_c), "톱니바퀴 B": X.turn_lock(jb, tooth_b)}


def need_table():
    """맨 끝(피스톤)에 1 뉴턴을 달고 올릴 때 손잡이에 드는 힘 {마찰: {미는 쪽: N}}, 그리고 셈의 값"""
    jd, jc, _ = journals()
    w_wrist = weight_n(rod_solid()) + 1.0                       # 손목에 걸리는 무게
    w_b = weight_n(b_solid(), arm_solid(), cap_solid())         # B 가운데에 걸리는 무게
    lift = w_wrist * RD + w_b * R                               # 판 C 에 걸리는 돌림힘의 가장 큰 값
    f_arm = 2.2 * w_wrist + w_b                                 # B 굴대가 받는 힘(일의 셈으로 2배, 압력각까지 2.2배)
    out, extra_ = {}, {}
    for mu in X.MUS:
        axle = mu * jc.drag([(np.array((0.0, -f_arm, 0.0)), np.array((R, 0.0, (Z_B[0] + Z_HUB) / 2))), (np.array((0.0, lift / RPC + w_wrist, 0.0)), np.array((RPC, 0.0, sum(Z_C) / 2)))], 0.3)
        arbor = mu * f_arm * (ARB_BORE / 2) * 2.0               # B 는 굴대와 반대로 돌아 두 배로 미끄러짐
        wrist = mu * w_wrist * (WRIST_BORE / 2)
        mesh = 0.1 * lift                                       # 두 맞물림에서 잃는 몫
        total = lift + axle + arbor + wrist + mesh
        f = total / RPC                                         # 손잡이 톱니에 걸리는 힘
        load = (np.array((f * mesh_dir(), -f, 0.0)), np.array((-RPD, 0.0, sum(Z_C) / 2)))
        out[mu] = {k: float(v) for k, v in X.turn_need(jd, mu, hands_knob(), loads=[load]).items()}
        extra_[mu] = (axle, arbor, wrist, f)
    return out, (w_wrist, w_b, lift, extra_)


# ═════════════════ 뽑힘 ═════════════════
def pull():
    """한 손 50 뉴턴이 고리 D 의 둘레에 걸릴 때 꼬치(와 그 앞의 멈춤 고리) 하나가 받는 힘"""
    foot = affinity.translate(foot_plan(), O[0], O[1])
    edge = []
    for q in K.D.polys(_put(ring_plan(), 0.0, O)):
        edge += [q.exterior.interpolate(t) for t in np.arange(0.0, q.exterior.length, 4.0)]
    out = {"고리 D 둘레": [(q.x, q.y, z) for q in edge for z in Z_D]}
    out["꼬치 자리"] = [(*K.hole(h), Z_S2[1]) for h in H_RING]
    return X.anchor_pull(foot, [K.hole(h) for h in H_RING], out)


# ═════════════════ 검사 ═════════════════
def seen_items():
    return {
        "손목 핀 둘레": lambda t: [(pose(t)["W"][0] + 4.3 * math.cos(a), pose(t)["W"][1] + 4.3 * math.sin(a), Z_WRING[1] + 0.05) for a in np.arange(12) * math.pi / 6],
        "피스톤": lambda t: [(pose(t)["W"][0] + x, pose(t)["W"][1] - ROD_L + y, Z_PISTON[1] + 0.05) for x in (-6, 0, 6) for y in (3, 7, 11)],
        "고리 D 의 이": lambda t: [(O[0] + (RD + r) * math.cos(a), O[1] + (RD + r) * math.sin(a), Z_D[1] + 0.05) for a in np.arange(96) * math.pi / 48 for r in (-1.0, 0.6)],
        "톱니바퀴 B 의 이": lambda t: [(pose(t)["Q"][0] + (R + r) * math.cos(math.radians(pose(t)["thb"] + a)), pose(t)["Q"][1] + (R + r) * math.sin(math.radians(pose(t)["thb"] + a)), Z_B[1] + 0.05)
                                 for a in np.arange(ZB) * 360.0 / ZB for r in (-1.0, 0.6)],
    }


JOBS = [f"reach({t!r})" for t in REACH_TH]


def check():
    rows = X.Rows()
    names = [HO, HD, *H_RING]
    on = all(K.name_of(*K.hole(h)) == h for h in names)
    rows.add("자리: 모든 꼬치가 뒤판 구멍 위, 손잡이 축과 가운데 축 사이가 톱니바퀴 둘의 거리와 같음",
             on and abs(math.dist(O, P) - CDIST) < 1e-9,
             f"가운데 축 {HO}, 손잡이 축 {HD}(사이 {math.dist(O, P):g} mm), 고리 {', '.join(H_RING)}. 모델의 축에서 {O[1] - MODEL_O[1]:g} mm 위")
    rows.add("원리의 비: 고리 지름이 B 지름의 꼭 두 배, 판 C 의 핀 반지름이 B 의 피치 반지름",
             ZR == 2 * ZB and abs(R - (RD - RP(ZB))) < 1e-9,
             f"이 {ZR}개와 {ZB}개, 모듈 {M:g}. 피치 반지름 {RD:g}과 {R:g} mm")
    xs, ys, ds = [], [], []
    for th in range(0, 361, 5):
        p = pose(th)
        c = K.D.man_slice(arm_asm(th), (Z_COLLAR[1] + Z_WPIN_TOP) / 2).centroid
        xs.append(c.x)
        ys.append(c.y)
        ds.append(math.dist((c.x, c.y), p["W"]))
    rows.add("요점: 손목 핀은 고리의 세로 지름 위만 오감(입체의 핀 가운데를 73 자세에서 잼)",
             max(abs(x - O[0]) for x in xs) < 0.02 and abs((max(ys) - min(ys)) - STROKE) < 0.05 and max(ds) < 0.02,
             f"가로 벗어남 최대 {max(abs(x - O[0]) for x in xs):.3f} mm, 세로로 {min(ys):.2f} 에서 {max(ys):.2f} mm(길이 {max(ys) - min(ys):.2f}, 고리 피치 지름 {STROKE:g})")
    ph = 360.0 / ZB
    rows.add("B 를 이 하나 어긋나게 끼우면 눈에 띄게 다름(조립할 때 손목 핀이 고리 한가운데인지 봄)", 2 * RD * math.sin(math.radians(ph / 2)) >= 5.0,
             f"굴대가 왼쪽 끝일 때 이 하나 어긋나면 손목 핀이 한가운데에서 {2 * R * math.sin(math.radians(ph / 2)):.1f} mm 벗어나고, 오가는 길이 {ph / 2:.0f}도 기울어요")
    ov1, ov2, pl1, pl2 = mesh_sweep()
    ok_play = all(v is not None for v in pl1 + pl2)
    bl1 = [math.radians(v) * R for v in pl1] if ok_play else []
    bl2 = [math.radians(v) * RPC for v in pl2] if ok_play else []
    rows.add("톱니 맞물림: 판 C 세 바퀴 120 자세에서 이가 겹치지 않음(안쪽 맞물림의 이끝 걸림 포함)", ov1 < 1e-6 and ov2 < 1e-6,
             f"겹친 넓이 최대 고리와 B {ov1:.4f}, 판 C 와 손잡이 톱니 {ov2:.4f} 제곱 mm")
    rows.add("백래시(맞물린 이 사이의 앞뒤 노는 틈) 0.2 에서 0.9 mm", ok_play and min(bl1 + bl2) >= 0.2 and max(bl1 + bl2) <= 0.9,
             (f"고리와 B {min(bl1):.2f} 에서 {max(bl1):.2f}, 판 C 와 손잡이 {min(bl2):.2f} 에서 {max(bl2):.2f} mm") if ok_play else "이가 겹침")
    pt = (K.TURN_D - K.SKEWER_D) / 2
    pa = (ARB_BORE - ARB_D) / 2
    gap = pt + pa + (max(bl1) / 2 if ok_play else 9.0) * 2.0 + 0.075
    rows.add("헐거움이 모두 한쪽으로 쏠려도 손목 핀의 가로 어긋남 2 mm 아래", gap <= 2.0,
             f"가운데 축 {pt:.2f}, 굴대 {pa:.2f}, B 가 노는 각이 손목에서 만드는 {max(bl1) if ok_play else 0:.2f}(양끝 반씩의 두 배), 작은 핀 0.08 을 모두 더해 {gap:.2f} mm")
    ang, dx, dcm = tilt()
    rows.add("매단 막대가 마찰로 기우는 각 2도 아래(마찰 계수 0.3)", ang <= 2.0,
             f"손목 핀에서 무게 가운데까지 {dcm:.0f} mm 아래, 기울어도 {ang:.1f}도, 피스톤 밑에서 {dx:.1f} mm")
    low = O[1] - RD - ROD_L
    rows.add("피스톤이 가장 낮아도 바닥판 위 16 mm 이상(손가락이 안 끼임), 가장 높아도 고리 가운데 아래", low - K.BASE_TOP >= 16.0 and O[1] + RD - ROD_L < O[1],
             f"피스톤 밑 {low:g} 에서 {low + STROKE:g} mm(바닥판 윗면 {K.BASE_TOP:g})")
    st = statics()
    poses = [float(v) for v in range(0, 1080, 30)]
    v, who, n = X.overlap(st, movers, poses)
    rows.add("입체 겹침 0(손잡이 36 자세, 톱니·덮개·꼬치·고리 모두)", v <= X.TOL_V, f"{n}자세 겹침 최대 {v:.4f} 세제곱 mm" + (f" ({who})" if v > 1e-6 else ""))
    fixed = {"뒤판": board_solid(), "바닥판": base_solid()}
    v2, who2 = 0.0, ""
    for th in range(0, 1080, 90):
        for nm, m in movers(th).items():
            for on_, o in fixed.items():
                h = X.hit(m, o)
                if h > v2:
                    v2, who2 = h, f"{nm}~{on_}"
    rows.add("뒤판·바닥판에 닿지 않음", v2 <= X.TOL_V, f"12자세 겹침 최대 {v2:.4f} 세제곱 mm {who2}")
    gaps = {"판 C 앞과 B": Z_B[0] - Z_C[1], "B 의 이와 돌아가는 덮개": Z_COV[0] - Z_B[1], "고리 D 와 돌아가는 덮개": Z_COV[0] - Z_D[1], "덮개와 손목 팔": Z_ARM[0] - Z_COV[1], "마개 고리와 막대": Z_ROD[0] - Z_CAP[1],
            "덮개와 막대": Z_ROD[0] - Z_COV[1], "뒤 고리와 판 C": Z_C[0] - Z_BACKRING[1], "손잡이 톱니와 고리 D": Z_D[0] - Z_DR[1],
            "B 마개 고리와 손목 팔": Z_CAP[0] - Z_ARM[1], "덮개의 통 테와 손목 팔": Z_ARM[0] - Z_BOSS, "손잡이 톱니와 뒤판": Z_DR[0]}
    rows.add("손잡이 기둥을 쥔 손이 손목 팔·피스톤 막대와 만나지 않음(기둥과의 평면 거리 16 mm 이상)", knob_gap() >= 16.0, f"가장 가까울 때 {knob_gap():.1f} mm")
    rows.add("앞뒤 층 사이 0.2 mm 이상", min(gaps.values()) >= 0.2 - 1e-9, ", ".join(f"{k} {v_:.1f}" for k, v_ in gaps.items()) + " mm")
    # 조립 순서
    th = TH_VIEW
    z = (0.0, 0.0, 1.0)
    m = movers(th)
    todo = [(k, st[k], z, 30.0) for k in (f"꼬치 {HO}", f"{HO} 뒤 고리")] + [("판 C", m["판 C"], z, 30.0), (f"{HO} 앞 고리", st[f"{HO} 앞 고리"], z, 30.0),
            (f"꼬치 {HD}", st[f"꼬치 {HD}"], z, 40.0), ("손잡이 톱니바퀴", m["손잡이 톱니바퀴"], z, 45.0)]
    todo += [(f"꼬치 {h}", st[f"꼬치 {h}"], z, 30.0) for h in H_RING] + [("고리 D", st["고리 D"], z, 45.0)]
    todo += [("톱니바퀴 B", m["톱니바퀴 B"], z, 30.0), ("돌아가는 덮개", m["돌아가는 덮개"], z, 30.0)]
    todo += [(f"{h} 고리 {t}", st[f"{h} 고리 {t}"], z, 12.0) for h in H_RING for t in (4, 2)]
    todo += [(k, m[k], z, 30.0) for k in ("손목 팔", "B 마개 고리", "피스톤 막대", "손목 고리")]
    path = X.assembly([board_solid(), base_solid()], todo)
    bad = max(path, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음", bad[1] <= X.TOL_V, f"{len(path)}가지, 겹침 최대 {bad[1]:.4f} 세제곱 mm({bad[0]})")
    # 안 빠짐
    pl = pull()
    worst = max(pl.values())
    rows.add(f"고리 D 가 앞으로 안 빠짐(접착제 없음): 꼬치마다 멈춤 고리 6 mm(뒤판 두께와 같고 같은 구멍)라 뒤판에서 뽑히는 한도 {X.PEG_LIM:.1f} 뉴턴을 그대로 씀", worst <= X.PEG_LIM,
             f"한 손 {X.HOLD:g} 뉴턴이 둘레 어디에 걸려도 꼬치 하나의 고리에 걸리는 힘 최대 {worst:.1f} 뉴턴(26방향, 곧게 당기면 {X.HOLD / len(H_RING):.1f})")
    stop = {"고리 D": X.first_stop(st["고리 D"], [st[f"{h} 고리 4"] for h in H_RING]),
            "손잡이 톱니바퀴": X.first_stop(drive_asm(TH_VIEW), [st["고리 D"]]),
            "돌아가는 덮개": X.first_stop(m["돌아가는 덮개"], [m["손목 팔"]]),
            "판 C": X.first_stop(m["판 C"], [st[f"{HO} 앞 고리"]])}
    rows.add("모양이 앞을 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.05 and t < 1.6 for t, w in stop.values()),
             ", ".join(f"{k} {t:.2f} mm 에서 막힘" for k, (t, w) in stop.items()))
    # 손가락
    J, cpu = X.run_jobs(__file__, [*JOBS, *X.pinch_jobs("nip()", 4)])
    got = {nm: min(J[j][nm] for j in JOBS) for nm in contacts(0.0)}
    rows.add("손가락이 톱니 맞물림에 못 닿음(가는 손가락을 지름 7.5 공으로, 0.6 mm 칸, 8자세, 앞과 옆에서 이어져 갈 수 있는 곳 모두)", min(got.values()) >= 0.5,
             ", ".join(f"{k} 맞물림 점에서 손가락 겉까지 " + (f"{v_:.1f} mm" if v_ < 50 else "10 mm 넘음") for k, v_ in got.items()))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 손잡이, 덮개, 손목 팔, 피스톤 막대, 바닥판")
    rows.add(*X.lock_row(lock_table()))
    need, (ww, wb, lift, _) = need_table()
    rows.add(*X.hand_row({"손잡이 돌리기": need}))
    # 부러짐
    zz = math.pi / 32
    arb = X.HOLD * ((Z_PISTON[0] + Z_PISTON[1]) / 2 - Z_C[1]) / (zz * ARB_D ** 3)
    wpin = X.HOLD * ((Z_ROD[0] + Z_ROD[1]) / 2 - Z_ARM[1]) / (zz * WRIST_D ** 3)
    knob = X.HOLD * (KNOB_TOP - Z_DISK[1]) / (zz * (2 * KNOB_R) ** 3)
    turn_sk = 10.0 * (KNOB_TOP - X.FING_L / 2) / (zz * K.SKEWER_D ** 3)
    peg = X.HOLD * R / math.dist(*PEGS_B) / (math.pi * PEG_D ** 2 / 4)
    post = (X.HOLD / 4) * (Z_D[0] + Z_D[1]) / 2 / (zz * K.SKEWER_D ** 3)
    pil = X.HOLD * R / RPC * (Z_COV[0] - Z_C[1]) / (zz * (2 * PILLAR_R) ** 3)
    rows.stress([("B 굴대 뿌리", arb, X.LIM_X), ("손목 핀 뿌리", wpin, X.LIM_X), ("손잡이 기둥 뿌리", knob, X.LIM_X), ("작은 핀 자름", peg, X.LIM_X), ("덮개 기둥 뿌리", pil, X.LIM_X),
                 ("손잡이 축 꼬치(10 뉴턴으로 돌릴 때)", turn_sk, X.LIM_SK), ("고리 D 꼬치(넷이 나눠 받을 때)", post, X.LIM_SK)],
                note="막대와 손잡이를 옆으로 밀 때. 손잡이 축 꼬치만은 돌리는 힘 10 뉴턴을 기둥의 잡는 가운데에 둠")
    rows.pegs(pl, len(H_RING))
    fg = (99.0, "")
    for t in range(0, 1080, 30):
        others = {**statics(), "손잡이 톱니와 원판": drive_asm(t) ^ K.prism(_disc(RAD_ + 1.0, *P), Z_DR[0], Z_DISK[1]),
                  **{k: s for k, s in movers(t).items() if k != "손잡이 톱니바퀴"}}
        fg = min(fg, X.finger_gap(handle_pt(t), KNOB_R, KNOB_TOP, others))
    front = max(SK_O_Z[1], SK_P_Z[1], SK_SUNK_Z[1], Z_PISTON[1], Z_WPEG_TOP)
    rows.add(f"손잡이: 축에서 18 mm 이상, 맨 앞, 앞 끝 60 mm 이내, 쥔 손가락이 다른 것과 {X.FING_NEED:g} mm 이상(36 자세)",
             CRANK_R >= 18 and KNOB_TOP >= front + 10 and KNOB_TOP <= 60 and fg[0] >= X.FING_NEED,
             f"축에서 {CRANK_R:g} mm, 앞 끝 {KNOB_TOP:g}(다른 것 {front:g}), 가장 가까운 것 {fg[1] or '없음'} {fg[0]:.1f} mm")
    eye = (O[0], O[1] - 17.0, 270.0 + Z_ROD[1])
    X.seen_row(rows, X.seen(seen_items(), lambda t: [*movers(t).values(), st["고리 D"]], [0.0, 60.0, 120.0, 180.0, 240.0, 300.0], eye))
    X.print_rows(rows, PARTS)
    rb = _put(ring_plan(), 0.0, O).bounds
    ys_ = [min(O[1] - RD - ROD_L, rb[1]), max(rb[3], O[1] + RAC)]
    xs_ = [min(rb[0], O[0] - RAC), P[0] + RAD_]
    rows.add("모든 부품이 뒤판 안, 바닥판 위", ys_[0] >= K.BASE_TOP and ys_[1] <= K.BOARD_Y[1] and xs_[0] > K.BOARD_X[0] and xs_[1] < K.BOARD_X[1],
             f"아래 {ys_[0]:.0f}, 위 {ys_[1]:.0f}, 가로 {xs_[0]:.0f} 에서 {xs_[1]:.0f} mm")
    ends = [SK_O_Z[1], SK_P_Z[1], SK_SUNK_Z[1]]
    lens = [(SK_O_LEN, SK_O_Z), (SK_P_LEN, SK_P_Z), (SK_SUNK_LEN, SK_SUNK_Z)]
    rows.add("꼬치 길이 5 mm 단위(뒤 끝은 뒤판 뒷면과 나란하거나 손잡이 축만 뒤로 2 mm), 뒤판 앞으로 40 mm 이내, 고리 개수",
             all(n % 5 == 0 and abs(zz_[1] - zz_[0] - n) < 1e-9 and zz_[0] in (-K.BOARD_T, -K.BOARD_T - 2.0) for n, zz_ in lens) and max(ends) <= 40 and RINGS == {2: 16, 4: 12},
             f"앞 끝 {HO} {SK_O_Z[1]:g}, {HD} {SK_P_Z[1]:g}, 고리 꼬치 {SK_SUNK_Z[1]:g} mm, 2 mm 고리 {RINGS[2]}개, 4 mm 고리 {RINGS[4]}개")
    walls = {"손잡이 원판 구멍과 기둥": CRANK_R - KNOB_R - K.TURN_D / 2, "굴대 마개 물림": (K.RING_OD - NECK_BORE) / 2, "판 C 고리 자리와 굴대": R - ARB_D / 2 - POCKET_R,
             "고리 D 바깥 벽": RING_OUT - RING_RF, "묻는 홈 둘레": min(min(POST_BOSS_R, math.hypot(*post_xy(h)) - (RAC + 0.6)) - SINK_R for h in H_SUNK), "손목 팔 핀 구멍 바깥": ARM_R0 - PEGS_B[0][1] - (PEG_D / 2 + 0.075), "B 통 살": HUB_B - ARB_BORE / 2, "덮개 테두리": LID_R - R - LID_HUB,
             "덮개 살": BAR, "막대 눈": EYE_R - WRIST_BORE / 2}
    rows.add("좁은 살 1.0 mm 이상 물리고 2 mm 이상 남음", walls["굴대 마개 물림"] >= 1.0 and min(v_ for k, v_ in walls.items() if k != "굴대 마개 물림") >= K.MIN_WALL - 1e-9,
             ", ".join(f"{k} {v_:.2f}" for k, v_ in walls.items()) + " mm")
    return rows.rows


# ═════════════════ 그림 ═════════════════
def _ring_front():
    return _put(ring_plan(), 0.0, O)


def _lid_front(th):
    return _put(lid_plan(), pose(th)["phi"], O)


def _b_front(th):
    p = pose(th)
    return _put(b_plan(), p["thb"], p["Q"])


def _arm_front(th):
    p = pose(th)
    g = unary_union([arm_plan(), _disc(ARM_R1, -R, 0)])
    return _put(g, p["thb"], p["Q"])


def _rod_front(th):
    w = pose(th)["W"]
    return affinity.translate(rod_plan(), w[0], w[1])


def _car_front(th):
    return _put(carrier_plan(), pose(th)["phi"], O)


def _drv_front(th):
    return _put(drive_plan(), pose(th)["thp"], P)


def _disk_front():
    return _disc(DISK_R, *P).difference(K.turn_hole(*P))


def _rings_plan(*pts):
    return unary_union([ring_plan_2d(*p) for p in pts])


def draw_assembly():
    th = TH_VIEW
    p = pose(th)
    f = K.Fig(1180, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    sc = 4.4
    f.at(590 - 8 * sc, 800, sc)
    f.board(cols=("C", "U"), rows=(1, 15))
    f.printed(_car_front(th), 0.5)
    f.printed(_drv_front(th), 0.6)
    f.printed(_disk_front(), 0.75)
    f.printed(_ring_front(), 0.8)
    f.printed(_b_front(th), 0.8, "hp2", 1.0)
    f.printed(_lid_front(th), 0.9)
    f.path(_arm_front(th), "#fde68a", "#b45309", 1.0)
    f.line(O[0], O[1] - RD, O[0], O[1] + RD, "dim")
    f.printed(_rod_front(th), 0.92)
    w, q = p["W"], p["Q"]
    f.path(_rings_plan(w, q), "#99d6cc", "#0f766e", 0.8)
    for h in H_RING:
        f.path(_rings_plan(K.hole(h)), "#99d6cc", "#0f766e", 0.8)
        f.skewer_end(*K.hole(h), h, dy=-7.5 if h[1:] != "15" else 5.5)
    f.skewer_end(*P, HD, dy=-8.0)
    hx, hy = handle_pt(th)
    f.path(_disc(KNOB_R, hx, hy), "#fde68a", "#b45309", 1.2)
    f.arc_arrow(*P, CRANK_R + 18.0, -35, -100)
    f.arc_arrow(*O, RING_OUT + 4.0, 118, 148)
    xr, xl = 112.0, -92.0
    f.label(hx, hy, xr, 165, "손잡이 기둥", "start")
    f.label(P[0] + 20, P[1] - 20, xr, 66, f"손잡이 톱니바퀴 {ZD}이", "start")
    f.label(w[0], w[1], -92, 172, "손목 핀", "end")
    f.label(O[0] + 28, O[1] - 29, xr, 42, "고리 D 40이", "start")
    f.label(0.0, w[1] - ROD_L + 6, xr, 20, "피스톤", "start")
    f.label(O[0] - 8, O[1] - 22, xl, 74, "돌아가는 덮개", "end")
    f.label(0.0, w[1] - 30, xl, 36, "피스톤 막대 A", "end")
    f.label(O[0] - 34, O[1] + 20, xl, 118, f"판 C(뒤, {ZC}이)", "end")
    f.text(0, -2, f"가는 선 = 손목 핀이 오가는 길(고리의 세로 지름 {STROKE:g} mm, 뒤판 K 줄). 가운데 축은 {HO} 구멍(덮개 뒤에 가려 있어요).", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1180, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품(앞에서 본 모습)과 치수(mm)", "h", "start", px=True)

    def cell(px, py, s, title, shapes, note, ty, ny):
        f.at(px, py, s)
        f.text(px, ty, title, "t", "middle", px=True)
        for g, op in shapes:
            f.printed(g, op)
        for k, line in enumerate(note):
            f.text(px, ny + 16 * k, line, "s", "middle", px=True)

    def mid(g):
        b = g.bounds
        return affinity.translate(g, -(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2)

    rg = ring_plan()
    b = rg.bounds
    cell(170, 230, 2.2, f"① 안쪽 톱니 고리 D {ZR}이", [(mid(rg), 0.95), (unary_union([affinity.translate(_disc(SINK_R, *post_xy(h)), -(rg.bounds[0] + rg.bounds[2]) / 2, -(rg.bounds[1] + rg.bounds[3]) / 2) for h in H_SUNK]).difference(unary_union([affinity.translate(K.fit_hole(*post_xy(h)), -(rg.bounds[0] + rg.bounds[2]) / 2, -(rg.bounds[1] + rg.bounds[3]) / 2) for h in H_SUNK])), 0.6)],
         [f"가로 {b[2] - b[0]:.0f}, 세로 {b[3] - b[1]:.0f}, 두께 {Z_D[1] - Z_D[0]:g}", f"뒤 기둥(높이 {Z_D[0]:g})과 벽, 모듈 {M:g}"], 58, 395)
    cell(470, 230, 2.6, f"② 판 C {ZC}이", [(carrier_plan().difference(_disc(POCKET_R)), 0.95), (unary_union([_disc(ARB_D / 2, R, 0)] + [_disc(PILLAR_R, *c) for c in PILLARS]), 1.0)],
         [f"두께 {Z_C[1] - Z_C[0]:g}, 모듈 {M2:g}", f"굴대 지름 {ARB_D:g}, 덮개 기둥 둘"], 58, 395)
    cell(750, 230, 4.0, f"③ 톱니바퀴 B {ZB}이", [(b_plan(), 0.95), (_disc(HUB_B).difference(_disc(ARB_BORE / 2)), 1.0), (unary_union([_disc(PEG_D / 2, *c) for c in PEGS_B]), 1.0)],
         [f"이 두께 {Z_B[1] - Z_B[0]:g}, 통 지름 {2 * HUB_B:g}", f"작은 핀 지름 {PEG_D:g} 둘"], 58, 395)
    cell(1020, 230, 2.8, "④ 돌아가는 덮개", [(lid_plan(), 0.95), (boss_plan(), 1.0)], [f"지름 {2 * LID_R:g}, 두께 {Z_COV[1] - Z_COV[0]:g}, 틈 {SLOT_W:g}", f"가운데 테 높이 {Z_BOSS - Z_COV[1]:g}(앞으로)"], 58, 395)
    cell(230, 610, 4.5, "⑤ 손목 팔", [(affinity.translate(arm_plan(), 6, 0), 0.95), (_disc(WRIST_D / 2, -R + 6, 0), 1.0)],
         [f"두께 {Z_ARM[1] - Z_ARM[0]:g}, 손목까지 {R:g}", f"손목 핀 지름 {WRIST_D:g}"], 440, 770)
    f.at(580, 500, 3.6)
    f.text(580, 440, "⑥ 피스톤 막대 A", "t", "middle", px=True)
    f.printed(rod_plan(), 0.95)
    f.dimension(16, 0, 16, -ROD_L, f"{ROD_L:g}", (16, 0))
    f.text(580, 770, f"두께 {Z_ROD[1] - Z_ROD[0]:g}, 피스톤 {PIST_W:g} 곱 {PIST_H:g}(두께 {Z_PISTON[1] - Z_PISTON[0]:g})", "s", "middle", px=True)
    cell(940, 610, 3.0, f"⑦ 손잡이 톱니바퀴 {ZD}이", [(drive_plan(), 0.95), (_disc(DISK_R).difference(K.turn_hole()), 0.9), (_disc(KNOB_R, *knob_xy()), 1.0)],
         [f"톱니 두께 {Z_DR[1] - Z_DR[0]:g}, 원판 지름 {2 * DISK_R:g}", f"기둥 지름 {2 * KNOB_R:g}, 높이 {KNOB_TOP - Z_DISK[1]:g}, 축에서 {CRANK_R:g}"], 440, 770)
    K.notes(f, 830, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_O_LEN} mm 1개, {SK_P_LEN} mm 13개.",
                     f"멈춤 고리(공용): 2 mm {RINGS[2]}개, 4 mm {RINGS[4]}개. 따로 살 것은 없고, 모두 받침(서포트) 없이 뽑혀요."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    th = TH_VIEW
    Tx = GUIDE["steps"]
    car, ring, lid, b, arm, rod = _car_front(th), _ring_front(), _lid_front(th), _b_front(th), _arm_front(th), _rod_front(th)
    knob = _disc(KNOB_R, *handle_pt(th))
    drv = unary_union([_drv_front(th).difference(_disk_front()), _disk_front()])
    posts = list(H_RING)
    steps = [dict(cap=Tx[0], new=[car], sk=[HO]),
             dict(cap=Tx[1], old=[car], sk_old=[HO], new=[drv, knob], sk=[HD]),
             dict(cap=Tx[2], old=[car, drv, knob], sk_old=[HD], new=[ring], sk=posts),
             dict(cap=Tx[3], old=[car, drv, knob, ring], sk_old=[HD, *posts], new=[b, lid]),
             dict(cap=Tx[4], old=[car, drv, knob, ring, b, lid], sk_old=[HD], new=[_rings_plan(*[K.hole(h) for h in posts])]),
             dict(cap=Tx[5], old=[car, drv, knob, ring, b, lid], sk_old=[HD], new=[arm]),
             dict(cap=Tx[6], old=[car, drv, knob, ring, b, lid, arm], sk_old=[HD], new=[rod], spin=[(P[0], P[1], CRANK_R + 18.0, -35, -100)])]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps, cols=("C", "U"), rows=(1, 15), per_row=4, pw=440,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    th = TH_VIEW
    st = statics()
    m = movers(th)
    pr = lambda f_, s: dict(kind="print", file=f"329-{f_}.stl", solid=s)                  # noqa: E731
    sk = lambda n, at: dict(kind="skewer", len=n, at=at, solid=st[f"꼬치 {at}"])          # noqa: E731
    rg = lambda s, t=2: dict(kind="ring", t=t, solid=s)                                    # noqa: E731
    a, b = list(H_RING[:6]), list(H_RING[6:])
    ln = lambda h: SK_SUNK_LEN                                                             # noqa: E731
    stacks = lambda hs, t: [rg(st[f"{h} 고리 {t}"], t) for h in hs]                        # noqa: E731
    return dict(turn=0, view=dict(az=-24, el=16, zoom=1.08), steps=[
        dict(text=f"뒤판을 세워요. {HO} 구멍에 {SK_O_LEN} mm 꼬치를 뒤 끝이 뒤판 뒷면과 나란하게 꽂고 고리를 끼워요. 판 C 를 끼우고 가운데에 고리를 눌러 넣은 다음, 굴대가 왼쪽 끝(9시)에 오게 돌려 둬요.",
             add=[sk(SK_O_LEN, HO), rg(st[f"{HO} 뒤 고리"]), pr("carrier", m["판 C"]), rg(st[f"{HO} 앞 고리"])]),
        dict(text=f"{HD} 구멍에 {SK_P_LEN} mm 꼬치를 뒤판 뒤로 2 mm 나오게 꽂아요. 손잡이 기둥이 왼쪽을 보게 손잡이 톱니바퀴를 판 C 와 맞물려 뒤판까지 밀어요.",
             add=[sk(SK_P_LEN, HD), pr("drive", m["손잡이 톱니바퀴"])]),
        dict(text=f"{', '.join(a)} 구멍에 {SK_SUNK_LEN} mm 꼬치를 뒤판 뒤로 2 mm 나오게 꽂아요.", add=[sk(ln(h), h) for h in a]),
        dict(text=f"{', '.join(b)} 구멍에도 {SK_SUNK_LEN} mm 꼬치를 같은 방법으로 꽂아요.", add=[sk(ln(h), h) for h in b]),
        dict(text="고리 D 의 구멍 열두 개를 꼬치에 맞춰 뒤 기둥이 뒤판에 닿을 때까지 밀어요.", add=[pr("ring", st["고리 D"])]),
        dict(text="톱니바퀴 B 를 판 C 의 굴대에 끼워 고리 D 의 이에 물려요. 작은 핀 하나는 B 의 오른쪽(3시)에 오게 해요. 돌아가는 덮개를 둥근 테가 앞으로 오게 씌워 판 C 의 기둥 핀에 눌러 끼워요.",
             add=[pr("gear-b", m["톱니바퀴 B"]), pr("lid", m["돌아가는 덮개"])]),
        dict(text=f"{', '.join(a)} 꼬치의 둥근 홈 속에 4 mm 고리를 끝까지 눌러 넣어요.", add=stacks(a, 4)),
        dict(text=f"{', '.join(b)} 꼬치의 홈에도 4 mm 고리를 눌러 넣어요.", add=stacks(b, 4)),
        dict(text=f"{', '.join(a)} 꼬치에 2 mm 고리를 하나씩 더 눌러 넣어요.", add=stacks(a, 2)),
        dict(text=f"{', '.join(b)} 꼬치에도 2 mm 고리를 하나씩 더 눌러 넣어요.", add=stacks(b, 2)),
        dict(text="손목 팔을 작은 핀 둘에 눌러 끼우고 굴대 끝에 고리를 눌러 끼워요. 손목 핀이 고리 한가운데에 왔는지 꼭 확인해요.",
             add=[pr("wrist-arm", m["손목 팔"]), rg(m["B 마개 고리"])]),
        dict(text="피스톤 막대의 둥근 구멍을 손목 핀에 걸고 핀 끝에 고리를 눌러 끼워요. 막대가 저절로 아래로 늘어져요.",
             add=[pr("rod", m["피스톤 막대"]), rg(m["손목 고리"])]),
        dict(text="손잡이 기둥을 잡고 천천히 돌려요. 손목 핀과 피스톤이 곧게만 오르내리는지 봐요.", add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
