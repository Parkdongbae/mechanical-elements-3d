# 039 태양-유성 기어 (구멍판·출력만으로) — 와트의 태양-유성 기어.
# 유성 기어는 긴 연결 막대와 한 몸이고, 막대 끝 꼬치(핀)가 안내판의 긴 홈에 끼어 위아래로만 미끄러져요.
# 그래서 유성은 제자리에서 빙글 돌지 못하고 조금 기우뚱거리기만 하면서 팔에 끌려 태양 기어 둘레를 돌아요.
# 팔이 한 바퀴 돌면 태양 기어는 꼭 두 바퀴 돌아요(이가 같은 20 : 20).
# 따라 만든 3D 모델: src/mm507/models/m039.ts, 설계표: docs/mm507-sheets/039.md
#
# 모델: 이 20 · 20, 모듈 0.04 × 50 = 2 mm, 팔(두 중심 사이) 40 mm, 연결 막대가 유성 중심에서 위로 뻗고(36 mm),
#       막대 위 끝을 엔진이 잡고 있어서 유성의 자세가 안 변해요(ε = 0). 태양 각 θs = 2α + 일정.
# 여기서는 막대 끝을 「세로 홈」이 잡아요. 막대가 길이 L 이라 유성이 φ = asin(40·sinα ÷ L) 만큼 기울어요.
#   태양 각 = 2 × 팔 각 − 유성 기울기 φ (+ 일정). φ 는 한 바퀴 뒤 0 으로 돌아오니까 한 바퀴 뒤 태양은 정확히 2바퀴.
#
# 무대를 옆으로 세워요(096 처럼 반시계 90°, A줄이 아래). 그러면 뒤판의 +x(A→U) 쪽이 위가 되고, 막대·홈이 모델처럼 세로예요.
#
# 층(뒤판 앞면 = z 0, 앞으로 +):
#   팔 판 0.5~5.5 (태양 축 꼬치에 헐겁게)  — 팔 가운데 굴대(Ø10) 5.5~11.5 에 태양 기어가 끼어 돌아요
#                                         — 팔 끝 굴대(Ø10) 5.5~19.5 에 유성 몸이 끼어 돌고, 굴대 앞 구멍에 손잡이 꼬치를 꽂아요
#   태양 기어 6~14 (막힌 구멍: 앞면이 막혀 있어서 막대가 그 앞을 지나가요)
#   유성 몸: 기어 6~14.5 + 원판·연결 막대 14.5~19.5 + 막대 끝 굵은 곳 10~14.5 (한 몸)
#   안내판 20.5~26.5 (다리 둘은 뒤판 0 까지), 손잡이 고리 20~22, 다리 고리 27~29
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 39
NAME = "태양-유성 기어"
MODEL = "m039"

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_M = 0.04 * K.UNIT                       # 2.0 mm
MODEL_S = K.model_xy(-0.2, 1.55)              # 태양 중심 (-10, 77.5)
MODEL_D = 0.8 * K.UNIT                        # 팔 길이 40 mm
MODEL_ROD_L = 0.72 * K.UNIT                   # 연결 막대 36 mm

# ═════════════════ 기어 치수 ═════════════════
M = 2.0                                       # 모듈(모델과 같음)
N_S, N_P = 20, 20                             # 태양 · 유성 이 수
BL = 0.2                                      # 이 두께에서 뺀 틈(기어마다)


def RP(n):
    return n * M / 2


def RA(n):
    return RP(n) + M


def RF(n):
    return RP(n) - 1.25 * M


D = RP(N_S) + RP(N_P)                         # 팔 길이 40 mm
L = 100.0                                     # 연결 막대: 유성 중심 ~ 막대 끝 꼬치
HS = "G8"
S = K.hole(HS)                                # (-40, 90) 태양 축
FEET = ("S5", "S11")                          # 안내판 다리 꼬치 구멍
FEET_XY = [K.hole(h) for h in FEET]           # (80, 60), (80, 120)
TURN = 90                                     # 무대를 반시계로 90° 세움(A줄이 아래)

# ═════════════════ 층(z, mm) ═════════════════
Z_ARM = (0.5, 5.5)                            # 팔 판
HUB_D = 10.0                                  # 팔 굴대 지름(가운데·끝 모두)
HUB_BORE = HUB_D + K.TURN_ALLOW               # 굴대에 끼어 도는 구멍 10.4 (한쪽 0.2)
Z_HUB = (Z_ARM[1], 11.5)                      # 가운데 굴대(태양 기어가 끼어 돎)
Z_ARB = (Z_ARM[1], 19.5)                      # 끝 굴대(유성 몸이 끼어 돎)
Z_HOLE_H = 7.5                                # 끝 굴대 손잡이 구멍 바닥(앞에서 12 mm 깊이)
Z_SUN = (6.0, 14.0)                           # 태양 기어
Z_SUN_BORE = 12.0                             # 태양 기어 막힌 구멍 끝(앞쪽 벽 2 mm)
Z_PG = (6.0, 14.5)                            # 유성 기어
Z_ROD = (14.5, 19.5)                          # 유성 원판 · 연결 막대
Z_BOSS = (10.0, Z_ROD[0])                     # 막대 끝 굵은 곳(핀을 길게 잡아요)
Z_PLATE = (20.5, 26.5)                        # 안내판
Z_FOOT = (0.0, Z_PLATE[0])                    # 안내판 다리(통)
RING_T = 2.0
Z_HRING = (Z_ROD[1] + 0.5, Z_ROD[1] + 0.5 + RING_T)          # 손잡이 꼬치 고리 20~22 (유성 몸이 앞으로 안 빠짐)
Z_FRING = (Z_PLATE[1] + 0.5, Z_PLATE[1] + 0.5 + RING_T)      # 다리 꼬치 고리 27~29

SK_S_LEN, SK_S_BACK = 20, 3.0                 # 태양 축 꼬치: 뒤로 3, 앞으로 11 (팔 굴대 속에서 끝남)
SK_S_Z = (-K.BOARD_T - SK_S_BACK, SK_S_LEN - K.BOARD_T - SK_S_BACK)        # (-9, 11)
HANDLE_LEN = 40
HANDLE_Z = (Z_HOLE_H, Z_HOLE_H + HANDLE_LEN)                             # 7.5 ~ 47.5
PIN_LEN = 20
PIN_Z = (Z_BOSS[0], Z_BOSS[0] + PIN_LEN)                                 # 10 ~ 30
FOOT_LEN, FOOT_BACK = 40, 2.0
FOOT_SK_Z = (-K.BOARD_T - FOOT_BACK, FOOT_LEN - K.BOARD_T - FOOT_BACK)   # (-8, 32)

# ═════════════════ 평면 치수 ═════════════════
ARM_W, ARM_PAD = 12.0, 9.0                    # 팔 막대 폭, 양 끝 둥근 판 반지름
ROD_W = 12.0                                  # 연결 막대 폭
BOSS_R = 6.0                                  # 막대 끝 둥근 곳 반지름
DISC_R = RA(N_P)                              # 유성 원판(이끝과 같은 크기: 기어를 받쳐 뽑혀요)
SLOT_W = K.TURN_D                             # 홈 폭(꼬치 + 0.4)
SLOT_X = (S[0] + L - D - 1.0, S[0] + L + D + 1.0)                        # 홈 (19, 101)
PLATE_HW = 8.0                                # 안내판 반폭
PLATE_X = (SLOT_X[0] - SLOT_W / 2 - 3.5, SLOT_X[1] + SLOT_W / 2 + 3.5)
CROSS_W, FOOT_PAD, FOOT_OD = 14.0, 7.0, 12.0
BOARD_T = K.BOARD_T
TH_VIEW = -60.0                               # 그림에서 팔을 돌려 둔 각(도)


# ═════════════════ 기어 만드는 함수(n024 에서 베껴 옴) ═════════════════
@lru_cache(None)
def spur_outline(z, m, bl=BL):
    """곧은 이 기어 바깥 윤곽(인벌류트, 압력각 20°). 0번 이의 가운데가 +x 쪽. 이 두께 = πm/2 − bl"""
    return K.gear(z, m, bl=bl)


def spur_body(z, m, bl=BL, hub_r=9.0, rim=3.5, n_spoke=4, spoke_w=6.0, bore=None, keep=None):
    """이 모양 − 가운데 구멍 − 바퀴살 창. 바퀴살은 0°, 90°, … 방향. keep(창 중심 → 참) 이면 그 창은 안 뚫음"""
    return spur_outline(z, m, bl).difference(windows(z, m, hub_r, rim, n_spoke, spoke_w, keep)).difference(bore if bore is not None else K.turn_hole())


def windows(z, m, hub_r=9.0, rim=3.5, n_spoke=4, spoke_w=6.0, keep=None):
    rf = m * z / 2 - 1.25 * m
    spokes = unary_union([affinity.rotate(box(0, -spoke_w / 2, rf + 2, spoke_w / 2), 360.0 * k / n_spoke, origin=(0, 0)) for k in range(n_spoke)])
    wins = Point(0, 0).buffer(rf - rim, 128).difference(Point(0, 0).buffer(hub_r, 64)).difference(spokes)
    wins = wins.buffer(-1.0, join_style=1).buffer(1.0, join_style=1)        # 창 모서리를 둥글게
    ws = list(wins.geoms) if hasattr(wins, "geoms") else [wins]
    if keep is not None:
        ws = [w for w in ws if not keep(w.centroid)]
    return unary_union(ws)


def mesh_phase(z1, z2, th1):
    """기어 1(이 0번이 +x, 기어 2 는 +x 쪽에 놓임)이 th1 도 돌았을 때 기어 2(짝수 잇수)가 이 사이에 물리는 각. 방향은 반대"""
    return 180.0 / z2 - (z1 / z2) * th1


def mesh_phase_at(z1, z2, th1, gam):
    """기어 2 가 기어 1 중심에서 gam 도 쪽에 있을 때(같은 식을 gam 만큼 돌려 씀)"""
    return gam + mesh_phase(z1, z2, th1 - gam)


# ═════════════════ 움직임 ═════════════════
def kin(alpha):
    """팔 각 alpha(도) → 유성 중심 P, 유성(막대) 기울기 φ(도), 막대 끝 핀 Q, 태양 각 θs(도, 이어지게)"""
    a = math.radians(alpha)
    P = (S[0] + D * math.cos(a), S[1] + D * math.sin(a))
    phi = math.degrees(math.asin((S[1] - P[1]) / L))          # 핀이 홈 줄(y = 태양 축 높이) 위에 오게
    Q = (P[0] + L * math.cos(math.radians(phi)), S[1])
    ths = mesh_phase_at(N_P, N_S, phi, alpha + 180.0)         # 유성(φ)에 물리는 태양 각 = 2α − φ + 일정
    return P, phi, Q, ths


PHI_MAX = math.degrees(math.asin(D / L))


# ═════════════════ 평면 모양(자기 좌표) ═════════════════
def _sun_keep(c):
    return c.x > 0 and c.y > 0                                  # 45° 쪽 창 하나는 막아 둠(표시)


def sun_plan():
    """태양 기어(앞에서 본 모양): 창 셋 + 막힌 창 하나. 가운데 구멍은 막힌 구멍이라 앞에서는 안 보여요"""
    return spur_body(N_S, M, bore=Polygon(), keep=_sun_keep)


def sun_back_plan():
    """태양 기어 뒤쪽(6~12): 가운데에 팔 굴대가 들어가는 구멍"""
    return spur_body(N_S, M, bore=Point(0, 0).buffer(HUB_BORE / 2, 64), keep=_sun_keep)


def p_wins():
    return windows(N_P, M, hub_r=9.0, rim=3.5, spoke_w=7.0)


def pg_plan():
    """유성 기어 층(자기 좌표, 막대는 +x)"""
    return spur_outline(N_P, M).difference(p_wins()).difference(Point(0, 0).buffer(HUB_BORE / 2, 64))


def rod_plan():
    """원판 + 연결 막대(자기 좌표, 막대 +x): 가운데 굴대 구멍, 막대 끝 핀 구멍(꼭 끼움)"""
    g = unary_union([Point(0, 0).buffer(DISC_R, 128), LineString([(0, 0), (L, 0)]).buffer(ROD_W / 2, 48)])
    return g.difference(p_wins()).difference(Point(0, 0).buffer(HUB_BORE / 2, 64)).difference(K.fit_hole(L, 0))


def boss_plan():
    return Point(L, 0).buffer(BOSS_R, 48).difference(K.fit_hole(L, 0))


def arm_plan():
    """팔 판(자기 좌표, 태양 축 = 원점, 유성 쪽 +x)"""
    g = unary_union([LineString([(0, 0), (D, 0)]).buffer(ARM_W / 2, 48), Point(0, 0).buffer(ARM_PAD, 64), Point(D, 0).buffer(ARM_PAD, 64)])
    return g.difference(K.turn_hole())


def hub_plan():
    return Point(0, 0).buffer(HUB_D / 2, 64).difference(K.turn_hole())


def arb_plan(with_hole=True):
    g = Point(D, 0).buffer(HUB_D / 2, 64)
    return g.difference(K.fit_hole(D, 0)) if with_hole else g


def slot_shape():
    return LineString([(SLOT_X[0], S[1]), (SLOT_X[1], S[1])]).buffer(SLOT_W / 2, 32)


def plate_plan():
    """안내판(뒤판 좌표): 세로(무대를 세우면) 긴 판 + 가로대 + 다리 자리. 긴 홈 하나, 다리 꼬치 구멍 둘"""
    bar = LineString([(PLATE_X[0] + PLATE_HW, S[1]), (PLATE_X[1] - PLATE_HW, S[1])]).buffer(PLATE_HW, 48)
    cross = LineString(FEET_XY).buffer(CROSS_W / 2, 48)
    pads = unary_union([Point(*p).buffer(FOOT_PAD, 48) for p in FEET_XY])
    g = unary_union([bar, cross, pads]).difference(slot_shape())
    for p in FEET_XY:
        g = g.difference(K.fit_hole(*p))
    return g


def foot_plan(p):
    return Point(*p).buffer(FOOT_OD / 2, 48).difference(K.fit_hole(*p))


# ═════════════════ 입체 ═════════════════
def sun_solid():
    """자기 좌표, 뒷면 z 6. 6~12 는 굴대 구멍, 12~14 는 막힘"""
    return K.prism(sun_back_plan(), Z_SUN[0], Z_SUN_BORE) + K.prism(sun_plan(), Z_SUN_BORE - 0.01, Z_SUN[1])


def planet_solid():
    """유성 몸(자기 좌표): 기어 + 원판·막대 + 막대 끝 굵은 곳, 한 몸"""
    return (K.prism(pg_plan(), *Z_PG) + K.prism(rod_plan(), Z_ROD[0] - 0.01, Z_ROD[1])
            + K.prism(boss_plan(), Z_BOSS[0], Z_BOSS[1] + 0.01))


def arm_solid():
    """팔(자기 좌표): 판 + 가운데 굴대 + 끝 굴대(앞에 손잡이 구멍, 막힌 바닥 7.5)"""
    m = K.prism(arm_plan(), *Z_ARM)
    m = m + K.prism(hub_plan(), Z_HUB[0] - 0.01, Z_HUB[1])
    m = m + K.prism(arb_plan(False), Z_ARB[0] - 0.01, Z_HOLE_H) + K.prism(arb_plan(True), Z_HOLE_H - 0.01, Z_ARB[1])
    return m


def guide_solid():
    m = K.prism(plate_plan(), *Z_PLATE)
    for p in FEET_XY:
        m = m + K.prism(foot_plan(p), Z_FOOT[0], Z_FOOT[1] + 0.01)
    return m


# 뽑는 자세
def sun_print():
    """앞면(막힌 쪽)을 바닥에"""
    return sun_solid().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, Z_SUN[1]))


def planet_print():
    """막대 앞면을 바닥에, 기어와 막대 끝 굵은 곳이 위로"""
    return planet_solid().rotate((180.0, 0.0, 0.0)).translate((-L / 2, 0.0, Z_ROD[1]))


def arm_print():
    return arm_solid().translate((0.0, 0.0, -Z_ARM[0]))


def guide_print():
    c = ((PLATE_X[0] + PLATE_X[1]) / 2, S[1])
    return guide_solid().translate((-c[0], -c[1], 0.0)).rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, Z_PLATE[1]))


# 조립 좌표로 놓기
def sun_asm(alpha=TH_VIEW):
    return sun_solid().rotate((0, 0, kin(alpha)[3])).translate((S[0], S[1], 0.0))


def planet_asm(alpha=TH_VIEW):
    P, phi, _, _ = kin(alpha)
    return planet_solid().rotate((0, 0, phi)).translate((P[0], P[1], 0.0))


def arm_asm(alpha=TH_VIEW):
    return arm_solid().rotate((0, 0, alpha)).translate((S[0], S[1], 0.0))


def guide_asm():
    return guide_solid()


def sk_solid(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def ring_solid(x, y, z0, t=RING_T):
    return K.prism(Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48)), z0, z0 + t)


def skewer_s():
    return sk_solid(S[0], S[1], *SK_S_Z)


def handle_solid(alpha=TH_VIEW):
    P = kin(alpha)[0]
    return sk_solid(P[0], P[1], *HANDLE_Z)


def handle_ring(alpha=TH_VIEW):
    P = kin(alpha)[0]
    return ring_solid(P[0], P[1], Z_HRING[0])


def pin_solid(alpha=TH_VIEW):
    Q = kin(alpha)[2]
    return sk_solid(Q[0], Q[1], *PIN_Z)


def foot_sk(i):
    return sk_solid(*FEET_XY[i], *FOOT_SK_Z)


def foot_ring(i):
    return ring_solid(*FEET_XY[i], Z_FRING[0])


# ═════════════════ 평면(그림·검사, 뒤판 좌표) ═════════════════
def _place(g, ph, c):
    return affinity.translate(affinity.rotate(g, ph, origin=(0, 0)), c[0], c[1])


def gears_at(alpha, dsun=0.0):
    P, phi, _, ths = kin(alpha)
    return _place(spur_outline(N_S, M), ths + dsun, S), _place(spur_outline(N_P, M), phi, P)


def sun_view(alpha=TH_VIEW):
    return _place(sun_plan(), kin(alpha)[3], S)


def pg_view(alpha=TH_VIEW):
    P, phi, _, _ = kin(alpha)
    return _place(pg_plan(), phi, P)


def rod_view(alpha=TH_VIEW):
    P, phi, _, _ = kin(alpha)
    return _place(unary_union([rod_plan(), boss_plan()]), phi, P)


def rod_bar_view(alpha=TH_VIEW):
    """막대 막대 부분만(원판 빼고): 꼬치·다리에 닿는지 보는 데"""
    P, phi, _, _ = kin(alpha)
    g = unary_union([LineString([(DISC_R - 1, 0), (L, 0)]).buffer(ROD_W / 2, 48), Point(L, 0).buffer(BOSS_R, 48)])
    return _place(g, phi, P)


def arm_view(alpha=TH_VIEW):
    return _place(unary_union([arm_plan(), arb_plan(True)]), alpha, S)


def handle_c(alpha=TH_VIEW, r=None):
    P = kin(alpha)[0]
    return Point(*P).buffer(K.SKEWER_D / 2 if r is None else r, 32)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="039-sun.stl", label=f"태양 기어(이(톱니) {N_S}개, 창 하나는 막힘, 가운데는 막힌 구멍)", count=1, make=sun_print,
         pose="막힌 앞면을 바닥에 놓고 구멍이 위로 오게 납작하게 뽑아요. 서포트(출력할 때 허공을 받쳐 주는 가는 기둥)는 필요 없어요"),
    dict(file="039-planet.stl", label=f"유성 기어(이 {N_P}개) + 연결 막대(한 몸)", count=1, make=planet_print,
         pose="막대 앞면(평평한 면)을 바닥에 놓고 기어가 위로 오게 뽑아요. 원판이 기어를 받쳐서 서포트 없이 뽑혀요"),
    dict(file="039-arm.stl", label="팔(가운데 굴대 + 끝 굴대, 한 몸. 굴대 = 부품이 끼어 도는 굵은 막대)", count=1, make=arm_print,
         pose="판을 바닥에 놓고 굴대 둘이 위로 서게 뽑아요. 서포트 없이 뽑혀요"),
    dict(file="039-guide.stl", label="안내판(긴 홈 + 다리 둘)", count=1, make=guide_print,
         pose="판 앞면을 바닥에 놓고 다리 둘이 위로 서게 뽑아요. 서포트 없이 뽑혀요"),
]
SKEWERS = [
    dict(len=SK_S_LEN, count=1, use="태양 축(뒤로 3 mm, 앞으로 11 mm: 팔 굴대 속에서 끝나요)", at=[HS]),
    dict(len=FOOT_LEN, count=2, use="안내판 다리(뒤로 2 mm, 앞으로 32 mm)", at=list(FEET)),
    dict(len=PIN_LEN, count=1, use="막대 끝 핀(연결 막대 끝 구멍에 꼭 끼워 안내판 홈에 넣음)", at=[]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(팔 끝 굴대 앞 구멍에 꽂음)", at=[]),
]
RINGS = {2: 3, 4: 0}
BUY = []

_CUT = {}
for _s in SKEWERS:
    _CUT[_s["len"]] = _CUT.get(_s["len"], 0) + _s["count"]
CUT_TXT = ", ".join(f"{_l} mm {_n}개" for _l, _n in sorted(_CUT.items()))

GUIDE = dict(
    principle="태양 기어 둘레를 도는 기어를 유성 기어라고 해요. 유성 기어는 긴 연결 막대와 한 몸이에요. 막대 끝의 꼬치가 안내판의 긴 홈에 끼어 위아래로만 움직여서, 유성은 제자리에서 빙글 돌지 못하고 "
              "조금 기우뚱거리기만 하면서 태양 기어 둘레를 돌아요. 이(톱니) 수가 같은 두 기어(각각 20개)가 이렇게 맞물리면 팔이 한 바퀴 돌 때 태양 기어는 두 바퀴 돌아요. "
              "태양이 도는 양은 ‘팔이 돌아서 한 바퀴’ + ‘유성의 이가 밀어 줘서 한 바퀴’ 예요. 와트는 이 장치로 증기 기관의 오르내리는 막대를 빙글빙글 도는 힘으로 바꿨어요.",
    steps=[
        f"무대를 옆으로 세워요(구멍 이름이 A 로 시작하는 줄이 책상에 닿고, 바닥판이 오른쪽 벽이 돼요). 꼬치를 {CUT_TXT} 잘라요.",
        f"{HS} 구멍에 {SK_S_LEN} mm 꼬치를 뒤에서 꽂아 뒤로 3 mm 나오게 해요. 팔 가운데 구멍을 이 꼬치에 끼워 뒤판까지 밀고, 태양 기어를 팔 가운데 굴대에 끼워요(막힌 면이 앞).",
        f"{FEET[0]}·{FEET[1]} 구멍에 {FOOT_LEN} mm 꼬치를 뒤에서 꽂아요(뒤로 2 mm).",
        f"{PIN_LEN} mm 꼬치를 연결 막대 끝 구멍에 뒤에서 꼭 끼워, 막대 앞면에서 앞으로 {PIN_Z[1] - Z_ROD[1]:g} mm 나오게 해요. 유성 기어를 팔 끝 굴대에 끼워 태양 기어와 이를 맞물리고, 연결 막대가 위쪽(세워 둔 무대에서 위)으로 가게 해요.",
        f"안내판의 다리 구멍 둘을 {FEET[0]}·{FEET[1]} 꼬치에 끼우면서 막대 끝 꼬치가 긴 홈에 들어가게 밀어요. 다리 꼬치 앞에 얇은 고리를 1개씩 끼워요.",
        f"{HANDLE_LEN} mm 꼬치를 팔 끝 굴대 앞 구멍에 꽂아요. 이 꼬치가 손잡이예요. 손잡이 꼬치에서 연결 막대 앞쪽 자리에 얇은 고리를 끼워(막대에서 0.5 mm 띄움) 유성 기어가 앞으로 안 빠지게 해요.",
        "손잡이를 잡고 팔을 한 바퀴 돌려요. 막대는 홈을 따라 오르내리고 유성은 돌지 않아요. 태양 기어의 막힌 창을 보며 바퀴 수를 세요.",
    ],
    ask=["팔(손잡이)을 한 바퀴 돌리면 태양 기어는 몇 바퀴 돌까요? 유성은 한 바퀴도 안 도는데 어떻게 태양을 두 바퀴 돌릴 수 있을까요?",
         "막대 끝 꼬치를 손가락으로 위아래로 밀어 돌려 보세요. 막대가 가장 높을 때와 가장 낮을 때 왜 꽉 막혀 안 돌까요? 와트의 기관은 이때를 어떻게 넘겼을까요?"],
    simplify=[
        "무대를 옆으로 세웠어요(A 줄이 아래). 그래야 모델처럼 연결 막대가 세로로 서서 오르내려요. 그래서 태양 축은 모델 자리가 아니라 "
        f"{HS} 구멍이에요. 이 수 20 : 20, 모듈(이 크기를 나타내는 수) 2 mm, 팔 길이 40 mm 는 모델과 같아요.",
        f"모델에서는 연결 막대 위 끝을 엔진이 잡고 있어요. 여기서는 막대 끝 꼬치가 안내판의 세로 홈에 끼어 오르내려요. 그래서 유성이 모델처럼 똑바로가 아니라 "
        f"최대 {PHI_MAX:.1f}° 기우뚱거려요. 그만큼 태양이 앞섰다 뒤졌다 하지만 한 바퀴가 끝나면 기울기가 0 으로 돌아와 태양은 정확히 2바퀴예요.",
        f"모델의 연결 막대는 {MODEL_ROD_L:.0f} mm 예요. 그렇게 짧으면 유성이 크게 기울고 막대 끝이 팔과 부딪쳐요. 그래서 막대를 {L:.0f} mm 로 늘렸어요(길수록 덜 기울어요).",
        "모델에는 손잡이가 없고 엔진이 막대를 밀어요. 막대를 밀어 돌리면 막대가 가장 높을 때와 가장 낮을 때(팔과 막대가 한 줄) 꽉 막혀요. 이런 자리를 죽은 점(아무리 밀어도 안 돌아가는 자리)이라고 해요. "
        "그래서 팔 끝 굴대에 손잡이 꼬치를 꽂아 팔을 돌리게 했어요. 팔을 돌리면 죽은 점이 없어요.",
        "모델의 태양 기어 뒤 플라이휠(무거운 바퀴, 한 번 돌면 계속 돌려는 힘이 있어요)은 만들지 않았어요. 태양 기어의 창 하나를 막아 두어 바퀴 수가 눈에 띄어요.",
        "막대가 태양 축 앞을 지나가야 해서, 태양 기어 가운데는 앞이 막힌 구멍이고 태양 축 꼬치는 팔 굴대 속에서 끝나요. 태양 기어는 팔 가운데 굴대에 끼어 돌아요.",
        f"유성 기어 앞에는 이끝(이의 맨 바깥)과 같은 크기의 원판을 붙였어요(막대와 한 몸으로 받침 없이 뽑히게). 이 원판이 태양 기어 앞을 살짝 덮어 태양 기어가 앞으로 안 빠져요.",
        f"출력할 때 이 두께를 기어마다 {BL} mm 씩 얇게 깎아 이 사이에 틈(백래시)을 줬어요. 굴대와 구멍 사이도 한쪽 0.2 mm 띄웠어요.",
    ],
    note="유성 기어와 연결 막대(한 몸)는 막대 앞면을 바닥에 놓고 뽑아요(길이 약 13 cm, 출력판 안). 팔·안내판은 굴대·다리가 위로 서게 뽑아요(벽 3겹 이상, 곧 바깥 테두리를 3줄 이상). "
         "기어 둘은 같은 프린터·같은 설정으로 뽑아야 이가 잘 맞아요. 빡빡하면 이 옆면과 굴대를 사포로 살짝 문질러요. "
         "홈이 빡빡하면 홈 안쪽을 사포로 문질러요. 막대 끝 꼬치는 홈에서 부드럽게 미끄러져야 해요.",
)


# ═════════════════ 그림 도구(무대를 옆으로 세운 모습) ═════════════════
def W(g):
    return affinity.rotate(g, TURN, origin=(0, 0))


def WP(x, y):
    c, s = math.cos(math.radians(TURN)), math.sin(math.radians(TURN))
    return x * c - y * s, x * s + y * c


def _board_turned(f, cols=("A", "U"), rows=(1, 15)):
    i0, i1 = K.COLS.index(cols[0]), K.COLS.index(cols[1])
    xa, xb = K.X0 + K.PITCH * i0 - 8, K.X0 + K.PITCH * i1 + 8
    ya, yb = K.Y0 + K.PITCH * (rows[0] - 1) - 8, K.Y0 + K.PITCH * (rows[1] - 1) + 8
    f.path(W(box(xa, ya, xb, yb)), "#e8d3b0", "#9a7b4f", 1.2)
    for i in range(i0, i1 + 1):
        for j in range(rows[0] - 1, rows[1]):
            f.path(W(Point(K.X0 + K.PITCH * i, K.Y0 + K.PITCH * j).buffer(K.FIT_D / 2, 20)), "#fff8ec", "#b08d5c", 0.6)
    for i in range(i0, i1 + 1):
        tx, ty = WP(K.X0 + K.PITCH * i, yb + 2.0)
        f.text(tx - 1.0, ty - 1.2, K.COLS[i], "n", "end")
    for j in range(rows[0] - 1, rows[1]):
        tx, ty = WP(xa - 2.5, K.Y0 + K.PITCH * j)
        f.text(tx, ty - 3.5, str(j + 1), "n")


def _side(f, ox, oy, sc, title, items, sks=(), zmax=50.0):
    """옆모습(왼쪽 = 뒤판, 오른쪽 = 앞). items = [(z0, z1, 높이 mm, 글, 종류)], sks = [(z0, z1)]"""
    f.at(ox, oy, sc)
    f.path(box(-BOARD_T, -15, 0, 15), "#e8d3b0", "#9a7b4f", 1.2)
    for z0, z1 in sks:
        f.path(box(z0, -K.SKEWER_D / 2, z1, K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    for k, (z0, z1, h, lab, kind) in enumerate(items):
        if kind == "ring":
            f.path(box(z0, -K.RING_OD / 2, z1, K.RING_OD / 2), "#ccfbf1", "#0f766e", 0.9)
        elif kind == "hub":
            f.path(box(z0, -h / 2, z1, h / 2), "#fde7c7", "#b45309", 0.9)
        else:
            f.printed(box(z0, -h / 2, z1, h / 2), 0.9 if kind != "arm" else 1.0, "hp2" if kind == "arm" else "hp", 0.9)
        if lab:
            yy = -18.5 - (k % 4) * 4.4
            f.text((z0 + z1) / 2, yy, lab, "s")
    f.text(-BOARD_T, 19.0, title, "t", "start")


def draw_assembly():
    A = TH_VIEW
    P, phi, Q, ths = kin(A)
    f = K.Fig(1020, 1180)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(무대를 옆으로 세움: A줄이 아래)", "h", "start", px=True)
    sc = 2.85
    f.at(60 + 180 * sc, 70 + 120 * sc, sc)
    _board_turned(f)
    # 쓸어 지나가는 자리(점선)
    f.path(W(Point(*S).buffer(D + DISC_R, 128)), "none", "#94a3b8", 0.7, 1.0, dash="3 3")
    f.path(W(Point(*S).buffer(D, 128)), "none", "#2563eb", 0.8, 1.0, dash="2 3")
    arm = W(arm_view(A))
    f.path(arm, "#fde7c7", "#b45309", 1.0, 0.9)
    f.printed(W(sun_view(A)), 0.92)
    f.printed(W(pg_view(A)), 0.92)
    f.printed(W(rod_view(A)), 1.0, "hp2", 1.0)
    f.path(W(Point(*S).buffer(RP(N_S), 128)), "none", "#c2410c", 0.7, 1.0, dash="2 2")
    f.path(W(Point(*P).buffer(RP(N_P), 128)), "none", "#c2410c", 0.7, 1.0, dash="2 2")
    plate = W(plate_plan())
    f.path(plate, "#fff3e0", "none", 0, 0.55)
    f.path(plate, "url(#hp)", "none", 0, 0.45)
    f.path(plate, "none", "#9a3412", 1.2)
    f.path(W(slot_shape()), "none", "#9a3412", 0.9)
    for (x, y), h in zip(FEET_XY, FEET):
        f.path(W(Point(x, y).buffer(K.RING_OD / 2, 32).difference(Point(x, y).buffer(K.RING_D / 2, 32))), "#ccfbf1", "#0f766e", 0.8)
        wx, wy = WP(x, y)
        f.skewer_end(wx, wy, h, dy=-11.5)
    sx, sy = WP(*S)
    f.path(W(Point(*P).buffer(K.RING_OD / 2, 32)), "#ccfbf1", "#0f766e", 0.8)
    f.path(W(handle_c(A)), "#c8a165", "#6b4f2a", 1.0)
    qx, qy = WP(*Q)
    f.path(Point(qx, qy).buffer(K.SKEWER_D / 2, 24), "#c8a165", "#6b4f2a", 1.0)
    f.text(sx, sy - 8.5, HS, "hn")
    # 화살표
    px_, py_ = WP(*P)
    f.arc_arrow(sx, sy, D + 6.0, A + TURN - 40, A + TURN + 20)
    f.line(qx + 9, qy - 14, qx + 9, qy + 14, "arr", True, True)
    # 이름표(오른쪽 칸)
    f.label(sx - 6, sy + 10, 20, -40, "태양 기어(이 20개) — 팔보다 2배 빨리 돌아요", "start")
    f.label(px_ + 8, py_ + 12, 20, 0, "유성 기어(이 20개) — 연결 막대와 한 몸", "start")
    mx, my = WP(P[0] + 0.62 * (Q[0] - P[0]), P[1] + 0.62 * (Q[1] - P[1]))
    f.label(mx, my, 20, 28, f"연결 막대({L:.0f} mm) — 늘 거의 위를 봐요", "start")
    f.label(qx, qy + 3, 20, 62, "막대 끝 꼬치(핀)가 긴 홈에서 오르내려요", "start")
    gx, gy = WP(95, S[1] + PLATE_HW)
    f.label(gx, gy, 20, 96, "안내판(긴 홈) — 다리 둘로 뒤판에 걸어요", "start")
    f.label(px_ - 2, py_ - 3, 20, -18, "손잡이 꼬치 + 고리(팔 끝 굴대에 꽂음)", "start")
    ax, ay = WP(S[0] + 0.5 * D * math.cos(math.radians(A)), S[1] + 0.5 * D * math.sin(math.radians(A)))
    f.label(ax, ay, 20, -62, "팔(태양 기어 뒤) — 두 중심 사이 40 mm", "start")
    f.text(20, -86, "점선 파랑 = 손잡이가 도는 길, 점선 회색 = 유성이 지나가는 자리", "s", "start")
    f.text(20, -93, "주황 점선 = 피치원(두 기어가 맞닿는 원)", "s", "start")
    base = 70 + 240 * sc + 8
    f.text(20, base, f"팔 한 바퀴에 유성은 0바퀴(최대 {PHI_MAX:.1f}° 기우뚱), 태양 기어는 정확히 2바퀴. 태양이 돈 각 = 팔이 돈 각의 2배 − 유성 기울기.", "s", "start", px=True)
    f.text(20, base + 18, f"꼬치: {HS} {SK_S_LEN} mm, {FEET[0]}·{FEET[1]} {FOOT_LEN} mm 둘, 막대 끝 {PIN_LEN} mm, 손잡이 {HANDLE_LEN} mm. 얇은 고리 3개. 모듈(이 크기를 나타내는 수) {M:g} mm, 이 두께를 {BL} mm 씩 깎았어요.", "s", "start", px=True)
    top = base + 52
    f.text(20, top, "옆모습: 축마다 자름면 (왼쪽이 뒤판, 오른쪽이 앞, 아래 숫자는 두께 mm)", "h", "start", px=True)
    sv = 3.2
    oy_s = top + 46 + sv * 15
    _side(f, 40 + sv * BOARD_T, oy_s, sv, f"태양 축({HS})",
          [(Z_ARM[0], Z_ARM[1], 18, "팔 5", "arm"), (Z_HUB[0], Z_HUB[1], HUB_D, "굴대", "hub"), (Z_SUN[0], Z_SUN[1], 26, "태양 8", "g"),
           (Z_ROD[0], Z_ROD[1], 10, "막대가 지나감", "g")], sks=[SK_S_Z])
    _side(f, 360 + sv * BOARD_T, oy_s, sv, "유성 축(팔 끝)",
          [(Z_ARM[0], Z_ARM[1], 18, "팔 5", "arm"), (Z_PG[0], Z_PG[1], 26, "유성 8.5", "g"), (Z_ROD[0], Z_ROD[1], 26, "원판 5", "g"),
           (Z_HRING[0], Z_HRING[1], 0, "고리 2", "ring"), (Z_ARB[0], Z_ARB[1], HUB_D, "", "hub")], sks=[HANDLE_Z])
    _side(f, 690 + sv * BOARD_T, oy_s, sv, "막대 끝(핀)",
          [(Z_BOSS[0], Z_BOSS[1], 12, "끝 4.5", "g"), (Z_ROD[0], Z_ROD[1], 12, "막대 5", "g"), (Z_PLATE[0], Z_PLATE[1], 16, "안내판 6", "g"),
           (Z_FRING[0], Z_FRING[1], 0, "고리 2", "ring")], sks=[PIN_Z])
    f.h = oy_s + 118
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1020, 930)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 4개와 꼬치 자르기 표", "h", "start", px=True)
    # ① 태양
    s1 = 3.2
    c1 = (160, 190)
    f.at(*c1, s1)
    f.text(c1[0], 66, f"① 태양 기어 1개 (이 {N_S}개)", "t", px=True)
    f.printed(sun_plan(), 0.95)
    f.path(Point(0, 0).buffer(HUB_BORE / 2, 48), "none", "#b45309", 0.8, 1.0, dash="2 2")
    f.path(Point(0, 0).buffer(RP(N_S), 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RA(N_S), -RA(N_S) - 4, RA(N_S), -RA(N_S) - 4, f"이끝 지름 {2 * RA(N_S):.0f}", (0, 14))
    f.text(c1[0], c1[1] + s1 * RA(N_S) + 50, f"두께 {Z_SUN[1] - Z_SUN[0]:g}. 막힌 창 1곳(표시)", "s", px=True)
    f.text(c1[0], c1[1] + s1 * RA(N_S) + 66, f"뒤에서 굴대 구멍 Ø{HUB_BORE:g}, 깊이 {Z_SUN_BORE - Z_SUN[0]:g}(앞은 막힘)", "s", px=True)
    # ③ 팔
    s3 = 3.0
    c3 = (420, 190)
    f.at(*c3, s3)
    f.text(c3[0] + s3 * D / 2, 66, "③ 팔 1개 (굴대 둘이 앞으로 섬)", "t", px=True)
    f.printed(arm_plan(), 0.95, "hp2", 1.0)
    f.path(hub_plan(), "#fde7c7", "#b45309", 1.0)
    f.path(arb_plan(True), "#fde7c7", "#b45309", 1.0)
    f.dimension(0, -ARM_PAD - 4, D, -ARM_PAD - 4, f"{D:g}", (0, 14))
    f.text(c3[0] + s3 * D / 2, c3[1] + 70, f"가운데 굴대 Ø{HUB_D:g} 높이 {Z_HUB[1] - Z_ARM[0]:g}(꼬치 구멍 Ø{K.TURN_D:g})", "s", px=True)
    f.text(c3[0] + s3 * D / 2, c3[1] + 86, f"끝 굴대 Ø{HUB_D:g} 높이 {Z_ARB[1] - Z_ARM[0]:g}(손잡이 구멍 Ø{K.FIT_D:g}, 깊이 {Z_ARB[1] - Z_HOLE_H:g})", "s", px=True)
    f.text(c3[0] + s3 * D / 2, c3[1] + 102, f"판 두께 {Z_ARM[1] - Z_ARM[0]:g}, 폭 {ARM_W:g}", "s", px=True)
    # ④ 안내판
    s4 = 2.0
    cx4 = (PLATE_X[0] + PLATE_X[1]) / 2
    c4 = (820, 190)
    f.at(c4[0] - s4 * cx4, c4[1] + s4 * S[1], s4)
    f.text(c4[0], 66, "④ 안내판 1개 (다리 둘이 뒤로 섬)", "t", px=True)
    f.printed(plate_plan(), 0.95)
    for p in FEET_XY:
        f.path(foot_plan(p), "#fde7c7", "#b45309", 1.0)
    f.dimension(SLOT_X[0], S[1] - PLATE_HW - 5, SLOT_X[1], S[1] - PLATE_HW - 5, f"홈 길이 {SLOT_X[1] - SLOT_X[0] + SLOT_W:.0f}", (0, 14))
    f.text(c4[0], c4[1] + 92, f"홈 폭 {SLOT_W:g}, 판 두께 {Z_PLATE[1] - Z_PLATE[0]:g}", "s", px=True)
    f.text(c4[0], c4[1] + 108, f"다리 Ø{FOOT_OD:g} 높이 {Z_FOOT[1]:g}, 구멍 Ø{K.FIT_D:g}, 간격 60", "s", px=True)
    # ② 유성 몸
    s2 = 3.0
    c2 = (110, 470)
    f.at(*c2, s2)
    f.text(40, 384, "② 유성 기어 + 연결 막대 1개 (한 몸, 앞에서 본 모습)", "t", "start", px=True)
    f.printed(rod_plan(), 0.9, "hp2", 1.0)
    f.printed(pg_plan(), 0.55)
    f.path(boss_plan(), "none", "#7c2d12", 1.0, 1.0, dash="3 2")
    f.path(Point(0, 0).buffer(RP(N_P), 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(0, -DISC_R - 5, L, -DISC_R - 5, f"유성 중심 ~ 핀 구멍 {L:.0f}", (0, 14))
    f.label(L, -BOSS_R + 1.5, L - 4, -17, f"핀 구멍 Ø{K.FIT_D:g}(뒤에 굵은 곳)", "end")
    f.label(0, HUB_BORE / 2, 27, 20, f"굴대 구멍 Ø{HUB_BORE:g}", "start")
    f.text(c2[0] + s2 * L / 2 + 60, 470 + 108, f"높이: 기어 {Z_PG[1] - Z_PG[0]:g} + 원판·막대 {Z_ROD[1] - Z_ROD[0]:g}. 원판 지름 {2 * DISC_R:.0f} = 이끝 지름, 막대 폭 {ROD_W:g}", "s", px=True)
    # 표
    x0, y0 = 40, 640
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f"  구멍 {', '.join(sk['at'])}" if sk["at"] else ""), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 36 * len(SKEWERS) + 6
    f.text(x0, yy, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개 (다리 꼬치 2, 손잡이 꼬치 1). 두꺼운 것 {RINGS[4]}개. 더 살 것: 없음.", "t", "start", px=True)
    f.text(x0, yy + 22, f"모두 256 mm 출력판 안에 들어가요(가장 긴 것: 유성 몸 약 {L + BOSS_R + DISC_R:.0f} mm).", "s", "start", px=True)
    f.h = yy + 46
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    A = TH_VIEW
    P, phi, Q, ths = kin(A)
    sun, pg, rod, arm = sun_view(A), pg_view(A), rod_view(A), arm_view(A)
    plate = unary_union([plate_plan()])
    pin = Point(*Q).buffer(K.SKEWER_D / 2 + 0.3, 24)
    hring = Point(*P).buffer(K.RING_OD / 2, 32)
    frings = [Point(*p).buffer(K.RING_OD / 2, 32) for p in FEET_XY]
    ax = [("뒤판", BOARD_T, "board")]
    steps = [
        dict(cap="무대를 옆으로 세워요. A 줄이 책상에 닿고 바닥판은 오른쪽 벽이 돼요. 꼬치를 표대로 잘라요.",
             text=[(-100, 150, "A줄이 아래")]),
        dict(cap=f"{HS} 에 {SK_S_LEN} mm 꼬치(뒤로 3 mm)를 꽂고, 팔 가운데 구멍을 끼워 뒤판까지 밀어요.",
             new=[arm], sk=[HS], stack=ax + [("팔", 5.5, "new"), ("굴대", 6, "new")], stack_title="태양 축 옆모습"),
        dict(cap="태양 기어를 팔 가운데 굴대에 끼워요. 막힌 면이 앞이에요.",
             new=[sun], old=[arm], sk_old=[HS], stack=ax + [("팔", 5.5, "old"), ("태양 8", 8, "new")], stack_title="태양 축 옆모습"),
        dict(cap=f"{FEET[0]}·{FEET[1]} 에 {FOOT_LEN} mm 꼬치를 뒤에서 꽂아요(뒤로 2 mm).",
             old=[arm, sun], sk=list(FEET), sk_old=[HS]),
        dict(cap=f"{PIN_LEN} mm 꼬치를 연결 막대 끝 구멍에 꽂고, 유성 기어를 팔 끝 굴대에 끼워 태양 기어와 맞물려요. 연결 막대는 위로.",
             new=[pg, rod, pin], old=[arm, sun], sk_old=[HS] + list(FEET)),
        dict(cap="안내판 다리를 두 꼬치에 끼우며 막대 끝 꼬치를 긴 홈에 넣어요. 다리 꼬치 앞에 고리.",
             new=[plate] + frings, old=[arm, sun, pg, rod, pin], sk_old=[HS] + list(FEET),
             stack=ax + [("다리", Z_FOOT[1], "new"), ("판 6", 6, "new"), ("", 0.5, "gap"), ("고리", 2, "ring")], stack_title="다리 꼬치 옆모습"),
        dict(cap=f"손잡이 꼬치({HANDLE_LEN} mm)를 팔 끝 굴대 앞 구멍에 꽂고, 그 꼬치에 고리를 끼워요.",
             new=[handle_c(A, K.SKEWER_D / 2 + 0.4), hring.difference(Point(*P).buffer(K.RING_D / 2))], old=[arm, sun, pg, rod, pin, plate] + frings,
             sk_old=[HS] + list(FEET)),
        dict(cap="손잡이로 팔을 돌려요. 막대는 홈을 따라 오르내리고, 태양 기어는 팔보다 2배 빨리 돌아요.",
             old=[arm, sun, pg, rod, pin, plate, hring] + frings, sk_old=[HS] + list(FEET),
             spin=[(S[0], S[1], D + 8.0, A - 40, A + 30)],
             arrows=[(Q[0] - 14, S[1] - 14, Q[0] + 14, S[1] - 14)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(무대를 옆으로 세운 모습)", steps,
                        cols=("A", "U"), rows=(1, 15), turn=TURN, per_row=4, pw=240,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def vol(m):
    return float(m.volume())


def sun_free(alpha, span=8.0, eps=1e-6):
    """유성을 붙잡고 태양을 이론 자리에서 돌려 볼 때 닿기 전까지 갈 수 있는 각 (lo, hi)(도). 처음부터 겹치면 None"""
    sun0, pl = gears_at(alpha)

    def ov(d):
        return pl.intersection(affinity.rotate(sun0, d, origin=S)).area

    if ov(0.0) > eps:
        return None
    out = []
    for sg in (1, -1):
        a, b, st = 0.0, None, 0.1
        while a < span:
            if ov(sg * (a + st)) > eps:
                b = a + st
                break
            a += st
        if b is None:
            return None
        for _ in range(16):
            mid = (a + b) / 2
            if ov(sg * mid) > eps:
                b = mid
            else:
                a = mid
        out.append(sg * a)
    return out[1], out[0]


def check():
    rows = []
    alphas = [360.0 * k / 720 for k in range(721)]
    ks = [kin(a) for a in alphas]
    # 1 축 자리·치수
    rows.append(K.row("태양 축·다리 꼬치가 뒤판 구멍 위, 팔 길이 = 피치 반지름 합(모델과 같음)",
                      K.name_of(*S) == HS and all(K.name_of(*p) == h for p, h in zip(FEET_XY, FEET)) and abs(D - MODEL_D) < 1e-9 and abs(M - MODEL_M) < 1e-9,
                      f"태양 축은 {HS}, 다리 꼬치는 {FEET[0]}·{FEET[1]} 구멍 위에 있어요. 팔 {D:g} mm(모델 {MODEL_D:g}), 모듈 {M:g} mm(모델 {MODEL_M:g}), 이 수 {N_S} : {N_P}"))
    # 2 움직임 식
    phis = [k[1] for k in ks]
    ths = [k[3] for k in ks]
    err_f = max(abs((ths[i] - ths[0]) - (2 * (alphas[i] - alphas[0]) - (phis[i] - phis[0]))) for i in range(len(alphas)))
    turns = (ths[-1] - ths[0]) / 360.0
    rows.append(K.row("한 바퀴(720곳에서 확인): 태양이 돈 각 = 팔이 돈 각의 2배 − 유성 기울기, 한 바퀴 뒤 태양 정확히 2바퀴, 유성 0바퀴",
                      err_f < 1e-9 and abs(turns - 2.0) < 1e-9 and abs(phis[-1] - phis[0]) < 1e-9,
                      f"식과 잰 값의 차는 0.000001° 보다 작아 거의 0 이에요. 태양 {turns:.6f}바퀴, 유성 기울기 {min(phis):.1f}° ~ {max(phis):.1f}°(가장 많이 기울 때는 {PHI_MAX:.1f}°, 팔 길이 40 mm 와 막대 길이 {L:.0f} mm 로 정해져요), 한 바퀴 뒤 유성은 처음 자세로 거의 정확히 돌아와요"))
    # 3 실제 이 모양으로 태양 자리 확인(유성을 붙잡고 태양의 노는 범위 가운데)
    mids, bls = [], []
    for a in alphas[::30]:
        fr = sun_free(a)
        if fr is None:
            mids.append(None)
            continue
        mids.append((fr[0] + fr[1]) / 2)
        bls.append((fr[1] - fr[0]) * math.pi / 180 * RP(N_S))
    ok_m = all(m is not None for m in mids)
    rows.append(K.row("실제 이 모양: 유성을 붙잡았을 때 태양이 노는 범위의 가운데 = 식으로 구한 태양 각(25곳에서 확인)",
                      ok_m and max(abs(m) for m in mids) < 0.3,
                      (f"가운데와 식의 차는 최대 {max(abs(m) for m in mids):.3f}° 예요(이 한 칸은 {360 / N_S:g}°)") if ok_m else "겹침"))
    rows.append(K.row("백래시(피치원에서 두 방향 합) 0.25~0.65 mm",
                      ok_m and 0.25 <= min(bls) and max(bls) <= 0.65,
                      f"{min(bls):.3f} ~ {max(bls):.3f} mm (이 두께를 기어마다 {BL} mm 깎음)" if ok_m else "겹침"))
    # 4 한 바퀴 내내 겹치지 않고 물림 + 굴대 헐거움
    worst, gmin, worst_p = 0.0, 9e9, 0.0
    play = (HUB_BORE - HUB_D) / 2
    for a in alphas[:-1]:
        sg, pg = gears_at(a)
        worst = max(worst, sg.intersection(pg).area)
        gmin = min(gmin, sg.distance(pg))
    for a in alphas[:-1:24]:
        sg, pg = gears_at(a)
        P = kin(a)[0]
        ex, ey = (P[0] - S[0]) / D, (P[1] - S[1]) / D
        worst_p = max(worst_p, sg.intersection(affinity.translate(pg, -2 * play * ex, -2 * play * ey)).area)
    rows.append(K.row("팔 한 바퀴(720곳에서 확인) 태양·유성이 겹치지 않고 물림, 굴대 헐거움(두 굴대 합 0.4 mm)만큼 가까워져도 안 겹침",
                      worst < 1e-6 and worst_p < 1e-6,
                      f"겹친 넓이는 0 이에요(0.000001 mm² 보다 작음). 가장 가까운 거리 {gmin:.3f} mm, 두 기어를 0.4 mm 당겨도 겹치지 않아요"))
    # 5 이 모양
    tip = K.CM.tip_thickness(N_S, M, s=math.pi * M / 2 - BL)
    rows.append(K.row("이끝 두께 1.0 mm 이상", tip >= 1.0, f"이끝 두께 {tip:.2f} mm, 피치원(두 기어가 맞닿는 원)에서 이 두께 {math.pi * M / 2 - BL:.2f} mm"))
    # 6 막대 끝 핀이 홈 안
    qx = [k[2][0] for k in ks]
    qy = [k[2][1] for k in ks]
    rows.append(K.row("막대 끝 핀이 한 바퀴 내내 안내판 홈 안(끝에 1 mm 남음), 홈 줄 위",
                      min(qx) >= SLOT_X[0] + 0.99 and max(qx) <= SLOT_X[1] - 0.99 and max(abs(y - S[1]) for y in qy) < 1e-9,
                      f"핀이 오르내리는 범위 {min(qx):.1f} ~ {max(qx):.1f} mm(길이 {max(qx) - min(qx):.0f} mm = 팔 길이의 2배), 홈 {SLOT_X[0]:g} ~ {SLOT_X[1]:g} mm, 홈 폭 {SLOT_W:g} mm(꼬치 지름 {K.SKEWER_D:g} mm)"))
    # 7 손잡이로 돌릴 때 죽은 점 없음 / 막대로 밀 때 죽은 점
    rat = [(ths[i + 1] - ths[i]) / (alphas[i + 1] - alphas[i]) for i in range(len(alphas) - 1)]
    dq = [(qx[i + 1] - qx[i]) / math.radians(alphas[i + 1] - alphas[i]) for i in range(len(alphas) - 1)]
    dead = [round(alphas[i] + 0.25) % 360 for i in range(len(dq)) if abs(dq[i]) < 0.6]
    rows.append(K.row("손잡이(팔)로 돌리면 죽은 점(아무리 밀어도 안 돌아가는 자리) 없음: 태양 빠르기 ÷ 팔 빠르기가 늘 1 보다 큼",
                      min(rat) > 1.0,
                      f"빠르기 비 {min(rat):.3f} ~ {max(rat):.3f} (평균 2). 막대를 밀어 돌리면 팔 각도가 {sorted(set(int(round(d / 10.0)) * 10 % 360 for d in dead))}° 쯤(막대가 가장 위·아래)일 때 핀이 멈춰 죽은 점이 생겨요"))
    # 8 손잡이
    hand_clear = 9e9
    for a in alphas[::4]:
        hc = handle_c(a, K.RING_OD / 2)
        hand_clear = min(hand_clear, hc.distance(plate_plan()), min(hc.distance(Point(*p)) for p in FEET_XY) - K.RING_OD / 2,
                         hc.distance(Point(*kin(a)[2])) - K.RING_OD / 2)
    front_others = max(Z_PLATE[1], Z_FRING[1], FOOT_SK_Z[1], PIN_Z[1])
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 앞끝 60 mm 이내, 가장 앞(안내판·꼬치보다), 한 바퀴 내내 안내판·다리·핀에 안 닿음",
                      D >= 18 and HANDLE_Z[1] <= 60 and HANDLE_Z[1] >= front_others + 10 and hand_clear >= 2.0 and Z_HRING[0] >= Z_ROD[1] + 0.3,
                      f"축에서 {D:g} mm, 손잡이 꼬치는 뒤판 앞 {HANDLE_Z[0]:g}~{HANDLE_Z[1]:g} mm(다른 것의 앞끝은 {front_others:g} mm), 고리를 끼운 채 가장 가까운 거리 {hand_clear:.1f} mm"))
    # 9 막대가 다른 것에 안 닿음(평면)
    rod_feet = 9e9
    for a in alphas[::4]:
        rv = rod_bar_view(a)
        rod_feet = min(rod_feet, min(rv.distance(Point(*p)) - FOOT_OD / 2 for p in FEET_XY))
    rows.append(K.row("연결 막대가 한 바퀴 내내 안내판 다리에 안 닿음, 막대는 태양 축 꼬치·굴대보다 앞",
                      rod_feet >= 2.0 and Z_ROD[0] >= Z_SUN[1] + 0.3 and SK_S_Z[1] <= Z_HUB[1] and Z_HUB[1] <= Z_SUN_BORE - 0.3,
                      f"막대와 다리 사이 {rod_feet:.1f} mm. 뒤판에서 앞으로 잰 높이: 태양 축 꼬치 앞끝 {SK_S_Z[1]:g} mm, 굴대 끝 {Z_HUB[1]:g} mm, 태양 막힌 구멍 끝 {Z_SUN_BORE:g} mm, 막대 {Z_ROD[0]:g} mm 로 앞쪽일수록 커요"))
    # 10 살 두께
    def wall_win(rf, g):
        hs = [Polygon(r) for p in K.D.polys(g) for r in p.interiors]
        circle = Point(0, 0).buffer(rf, 256)
        d = min(circle.exterior.distance(h.exterior) for h in hs)
        for i, h in enumerate(hs):
            for q in hs[i + 1:]:
                d = min(d, h.exterior.distance(q.exterior))
        return d
    w_sun = wall_win(RF(N_S), sun_back_plan())
    w_pl = wall_win(RF(N_P), pg_plan())
    w_hub = (HUB_D - K.TURN_D) / 2
    w_arb = (HUB_D - K.FIT_D) / 2
    w_rod = min((ROD_W - K.FIT_D) / 2, BOSS_R - K.FIT_D / 2)
    w_plate = min(PLATE_HW - SLOT_W / 2, (FOOT_OD - K.FIT_D) / 2, FOOT_PAD - K.FIT_D / 2,
                  SLOT_X[0] - SLOT_W / 2 - PLATE_X[0], PLATE_X[1] - SLOT_X[1] - SLOT_W / 2)
    w_arm = min(ARM_PAD - K.TURN_D / 2, ARM_W / 2)
    w_blind = Z_SUN[1] - Z_SUN_BORE
    allw = dict(태양창=w_sun, 유성창=w_pl, 가운데굴대=w_hub, 끝굴대=w_arb, 막대끝=w_rod, 안내판=w_plate, 팔=w_arm, 태양앞벽=w_blind)
    one = all(len(K.D.polys(g)) == 1 for g in (sun_plan(), pg_plan(), rod_plan(), arm_plan(), plate_plan()))
    rows.append(K.row("살 두께 2 mm 이상(기어 창·굴대·막대 끝·안내판·팔·태양 기어 앞벽), 부품마다 한 덩어리",
                      min(allw.values()) >= K.MIN_WALL and one, ", ".join(f"{k} {v:.2f}" for k, v in allw.items()) + " mm"))
    # 11 무대 안(옆으로 세움)
    ext = []
    for a in alphas[::10]:
        ext.append(unary_union([sun_view(a), pg_view(a), rod_view(a), arm_view(a), plate_plan(), handle_c(a, K.RING_OD / 2)]).bounds)
    x0, y0 = min(b[0] for b in ext), min(b[1] for b in ext)
    x1, y1 = max(b[2] for b in ext), max(b[3] for b in ext)
    rows.append(K.row("모든 부품이 한 바퀴 내내 뒤판 안(옆으로 세워도 책상에 안 닿음)",
                      x0 > K.BOARD_X[0] + 5 and x1 < K.BOARD_X[1] - 5 and y0 > K.BASE_TOP + 5 and y1 < K.BOARD_Y[1] - 5,
                      f"부품이 차지하는 범위는 가로 {x0:.1f} ~ {x1:.1f} mm(무대를 세우면 위아래), 세로 {y0:.1f} ~ {y1:.1f} mm 예요(뒤판 가로 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g} mm, 바닥판 윗면 높이 {K.BASE_TOP:g} mm)"))
    # 12 꼬치
    lens_ok = all(s["len"] % 5 == 0 for s in SKEWERS)
    over = max(SK_S_Z[1], FOOT_SK_Z[1])
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판 꼬치 외팔(뒤판 앞으로 나온 길이) 40 mm 이내, 고리·홈 앞으로 꼬치가 나옴, 손잡이·핀이 꼭 끼는 길이",
                      lens_ok and over <= 40 and FOOT_SK_Z[1] - Z_FRING[1] >= 1.0 and PIN_Z[1] - Z_PLATE[1] >= 2.0
                      and Z_ARB[1] - HANDLE_Z[0] >= 10 and Z_ROD[1] - PIN_Z[0] >= 8 and HANDLE_Z[1] - Z_HRING[1] >= 20,
                      f"외팔 최대 {over:g} mm, 다리 꼬치 고리 앞 {FOOT_SK_Z[1] - Z_FRING[1]:g}, 핀 홈 앞 {PIN_Z[1] - Z_PLATE[1]:g}, "
                      f"손잡이 물림 {Z_ARB[1] - HANDLE_Z[0]:g}·잡는 길이 {HANDLE_Z[1] - Z_HRING[1]:g}, 핀 물림 {Z_ROD[1] - PIN_Z[0]:g} mm"))
    gaps = {"팔~뒤판": Z_ARM[0], "팔~기어": Z_SUN[0] - Z_ARM[1], "굴대 끝~태양 막힘": Z_SUN_BORE - Z_HUB[1], "태양~막대": Z_ROD[0] - Z_SUN[1],
            "막대~고리": Z_HRING[0] - Z_ROD[1], "막대~안내판": Z_PLATE[0] - Z_ROD[1], "안내판~고리": Z_FRING[0] - Z_PLATE[1]}
    rows.append(K.row("층 사이 0.3 mm 이상 띄움(서로 도는 것끼리 안 붙음), 유성 이가 태양 이를 다 덮음",
                      min(gaps.values()) >= 0.3 and Z_PG[0] <= Z_SUN[0] and Z_PG[1] >= Z_SUN[1],
                      ", ".join(f"{k} {v:.1f}" for k, v in gaps.items()) + f" mm. 유성 기어 이는 뒤판 앞 {Z_PG[0]:g}~{Z_PG[1]:g} mm, 태양 기어 이는 {Z_SUN[0]:g}~{Z_SUN[1]:g} mm 라서 유성 쪽이 태양 쪽을 모두 덮어요"))
    rows.append(K.row("구멍 크기(굴대·꼬치)", abs(play - 0.2) < 1e-9 and K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D > K.SKEWER_D,
                      f"굴대 지름 {HUB_D:g} mm, 굴대 구멍 지름 {HUB_BORE:g} mm, 도는 구멍 지름 {K.TURN_D} mm, 꼭 끼는 구멍 지름 {K.FIT_D} mm, 홈 폭 {SLOT_W} mm, 꼬치 지름 {K.SKEWER_D} mm"))
    # 13 입체 겹침
    def bx(xa, xb, ya, yb, za, zb):
        return mf.Manifold.cube((xb - xa, yb - ya, zb - za)).translate((xa, ya, za))
    stat = dict(뒤판=bx(-115, 115, 3, 173, -BOARD_T, 0), 바닥판=bx(-120, 120, 0, K.BASE_TOP, -48, 48), 태양꼬치=skewer_s(),
                안내판=guide_asm(), 다리꼬치1=foot_sk(0), 다리꼬치2=foot_sk(1), 다리고리1=foot_ring(0), 다리고리2=foot_ring(1))
    worst_v, where = 0.0, ""
    poses = [30.0 * k + 3.0 for k in range(12)] + [0.0, 90.0, 180.0, 270.0]
    for a in poses:
        mov = dict(태양=sun_asm(a), 유성=planet_asm(a), 팔=arm_asm(a), 손잡이=handle_solid(a), 손잡이고리=handle_ring(a), 핀=pin_solid(a))
        names = list(mov)
        for i, nm in enumerate(names):
            for other, mo in list(stat.items()) + [(n2, mov[n2]) for n2 in names[i + 1:]]:
                v = vol(mov[nm] ^ mo)
                if v > worst_v:
                    worst_v, where = v, f"{nm}과 {other}, 팔 {a:g}° 일 때"
    rows.append(K.row(f"부품 겹침 0 (팔을 {len(poses)}가지 각도로 돌려 보며, 꼬치·고리·안내판·뒤판·바닥판 포함, 맞물림 포함)", worst_v < 0.5, f"가장 큰 겹침 {worst_v:.3f} mm³ {where}".rstrip()))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표: x·y 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로(뒤판 −6~0)."""
    a = TH_VIEW
    return dict(
        turn=TURN,
        view=dict(az=-26, el=20, zoom=1.05),
        steps=[
            dict(text=f"무대를 옆으로 세워요. 구멍 이름이 A 로 시작하는 줄이 책상에 닿고 바닥판은 오른쪽 벽이 돼요. 꼬치를 잘라요: {CUT_TXT}.", add=[]),
            dict(text=f"{HS} 구멍에 {SK_S_LEN} mm 꼬치를 뒤에서 꽂아요. 뒤끝이 뒤판 뒷면에서 3 mm 나오게 해요.",
                 add=[dict(kind="skewer", len=SK_S_LEN, at=HS, solid=skewer_s())]),
            dict(text="팔 가운데 구멍을 꼬치에 끼워 뒤판까지 밀어요. 굴대 둘이 앞을 봐요. 팔이 가볍게 돌아야 해요.",
                 add=[dict(kind="print", file="039-arm.stl", solid=arm_asm(a))]),
            dict(text="태양 기어를 팔 가운데 굴대에 끼워요. 막힌 면이 앞이에요. 막힌 창이 바퀴 수를 세는 표시예요.",
                 add=[dict(kind="print", file="039-sun.stl", solid=sun_asm(a))]),
            dict(text=f"{FEET[0]}·{FEET[1]} 구멍에 {FOOT_LEN} mm 꼬치를 뒤에서 꽂아요(뒤로 2 mm). 안내판 다리를 걸 꼬치예요.",
                 add=[dict(kind="skewer", len=FOOT_LEN, at=FEET[0], solid=foot_sk(0)),
                      dict(kind="skewer", len=FOOT_LEN, at=FEET[1], solid=foot_sk(1))]),
            dict(text=f"{PIN_LEN} mm 꼬치를 연결 막대 끝 구멍에 꼭 끼워요. 유성 기어를 팔 끝 굴대에 끼워 태양 기어와 이를 맞물리고, 연결 막대는 위쪽(세워 둔 무대에서 위)으로 가게 해요.",
                 add=[dict(kind="print", file="039-planet.stl", solid=planet_asm(a)),
                      dict(kind="skewer", len=PIN_LEN, at="막대 끝", solid=pin_solid(a))]),
            dict(text="안내판 다리 구멍을 두 꼬치에 끼우면서 막대 끝 꼬치가 긴 홈에 들어가게 밀어요. 다리 꼬치 앞에 얇은 고리를 하나씩 끼워요.",
                 add=[dict(kind="print", file="039-guide.stl", solid=guide_asm()),
                      dict(kind="ring", t=2, solid=foot_ring(0)), dict(kind="ring", t=2, solid=foot_ring(1))]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 팔 끝 굴대 앞 구멍에 꽂아요. 이 꼬치가 손잡이예요. 손잡이 꼬치에서 연결 막대 앞쪽 자리에 얇은 고리를 끼워 유성 기어가 앞으로 빠지지 않게 해요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=handle_solid(a)),
                      dict(kind="ring", t=2, solid=handle_ring(a))]),
            dict(text="손잡이로 팔을 한 바퀴 돌려요. 막대는 홈을 따라 오르내리고 유성은 돌지 않아요. 태양 기어는 꼭 두 바퀴 돌아요.", add=[]),
        ])
