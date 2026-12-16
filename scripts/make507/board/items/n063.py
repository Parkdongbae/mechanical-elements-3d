# 063 점프(간헐) 회전 장치(구멍판 방식) — 핀 원판 · 드롭 · 폴 · 별 바퀴
# 3D 모델 src/mm507/models/m063.ts(안 B), 설계표 docs/mm507-sheets/063.md. 좌표 mm = 모델 × 50.
#   x 오른쪽 +, y 위 +(책상 0), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 원리(모델과 같음): 핀 원판(핀 3개)이 늘 같은 쪽으로 돌면서 핀 하나가 드롭(떨어지는 레버)을 들어 올렸다가 끝에서 놓아요.
#   드롭이 떨어지면 드롭에 달린 폴이 별 바퀴(이 10개)의 이 하나를 밀어 별 바퀴가 한 칸(36°) 톡 뛰어요.
#   들어 올릴 때 폴은 이 하나를 타 넘어 다음 이골에 떨어져요. 핀 원판 한 바퀴 = 3칸 = 108°(모델 10 : 3).
# 출력으로 바꾼 곳:
#   · 드롭 축을 별 바퀴 꼬치(H5)와 같은 꼬치로 했어요(드롭이 별 바퀴와 같은 축을 돌아, 폴이 늘 같은 각도로 이를 밀어요).
#   · 모델의 스프링 대신 드롭에 붙은 동전 통(100원 4개)의 무게가 드롭을 떨어뜨려요.
#   · 폴은 제 무게(옆 무게 혹)로 이에 얹혀요. 거꾸로 막는 걸쇠(C5)도 제 무게로 이에 얹혀요(별 바퀴가 거꾸로 못 돎).
#   · 드롭은 쉴 때 M5 꼬치(멈춤 꼬치)에 얹혀요. 쉴 때 폴 옆에 J10 꼬치(폴 받침)가 있어 폴이 못 들려,
#     떨어지는 힘이 남은 별 바퀴가 넘쳐 더 돌지 못해요.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import nearest_points, unary_union

import core as K

NO = 63
NAME = "점프(간헐) 회전 장치"
MODEL = "m063"

DEG = math.pi / 180

# ── 3D 모델 값(m063.ts 안 B) ──
M_TEETH = 10                    # 별 바퀴 이 수
M_PINS = 3                      # 핀 원판의 핀 수
M_STAR_RO = 0.78 * 50           # 39 이끝 반지름
M_DISC_R = 0.76 * 50            # 38 원판 반지름
M_PIN_R = 0.53 * 50             # 26.5 핀 자리 반지름
M_PIN_D = 2 * 0.055 * 50        # 5.5 핀 지름
M_STAR = (-0.128 * 50, 1.112 * 50)   # 별 바퀴 축
M_DISC = (1.003 * 50, 1.538 * 50)    # 핀 원판 축

# ── 구멍판 위 자리 ──
STAR_H = "H5"                   # 별 바퀴 + 드롭(같은 꼬치)
DISC_H = "O9"                   # 핀 원판
PEG_H = "M5"                    # 드롭 멈춤 꼬치
CATCH_H = "C5"                  # 걸쇠(B5·B6·A5 처럼 멀리 두면 이골에 다시 못 떨어져 안 막혀요 — 흉내로 확인)
STOP_H = "J10"                  # 폴 받침 꼬치(쉴 때 폴이 들리지 못하게)
S = K.hole(STAR_H)              # (−30, 60)
CD = K.hole(DISC_H)             # (40, 100)
PEG = K.hole(PEG_H)             # (20, 60)
PC = K.hole(CATCH_H)            # (−80, 60)
STOP = K.hole(STOP_H)           # (−10, 110)

# ── 별 바퀴(이 10개, 톱니 모양: 곧은 면 + 비탈) ──
NT = M_TEETH
PA = 360.0 / NT                 # 36°
RO, RI = M_STAR_RO, 31.0        # 이끝 39, 이뿌리 31(이 깊이 8)
TIP_W = 3.0                     # 이끝 평평한 폭(각)
FACE0 = 40.0                    # 쉴 때 폴이 미는 곧은 면의 각
Z_ST = (2.0, 10.0)              # 별 바퀴 앞뒤 자리
Z_STB = 0.0                     # 별 바퀴 허브 뒤 돋을(z 0~2, 뒤판에 닿아 고리 대신)
ST_HUB_R = 9.0
BOSS_R = 4.9                    # 뒤 돋을 반지름(고리 바깥 Ø10 과 비슷)
ST_WIN = (13.0, 25.5, 5, 46.0)  # 바퀴살 창: 반지름 13~25.5, 5개, 각 46°

# ── 폴·걸쇠(같은 모양) ──
P_ALPHA = 21.0                  # 폴 막대가 이 둘레(접선)와 이루는 각
P_L = 37.0                      # 폴 길이(축 ~ 끝) — 쉴 때 막대 옆이 J10 꼬치와 0.7 mm 떨어지게 고름
TIP_R = 2.0                     # 폴 끝 둥근 반지름
BLADE_HW = 3.0                  # 폴 막대 반폭(뿌리 쪽)
P_HUB_R = 5.5
LOBE = (16.0, 80.0, 7.0)        # 폴 무게 혹: 축에서 16 mm, 막대에서 반시계 80°, 반지름 7(쉴 때 오른쪽 위)
Z_PH = (1.0, 11.0)              # 폴 허브
Z_PB = (1.0, 9.0)               # 폴 막대(별 바퀴 2~10 안)
Z_CH = (0.0, 10.0)              # 걸쇠 허브(뒤 돋을 0~2 가 뒤판에 닿아 고리 대신)
Z_CB = (2.0, 10.0)              # 걸쇠 막대(앞면이 허브와 같아 앞면을 바닥에 놓고 뽑음)
CATCH_PRE = 2.5                 # 걸쇠 자리를 별 바퀴가 2.5° 덜 돈 때에 맞춤(폴이 다 밀기 전에 걸쇠가 이골로 떨어지게)

# ── 드롭(별 바퀴 꼬치 둘레를 도는 레버) ──
Z_LV = (12.0, 20.0)
LV_HUB_R = 9.0
ARM_W = 8.0
ARM_RE = 58.0                   # 핀이 드는 팔 끝 반지름
Q_BOSS_R = 6.0
# 동전 통(100원 동전을 뒤판과 나란히 세워 넣음, 위가 트임, 앞은 45° 턱)
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42
N_COIN = 4
BOX_POL, BOX_R = -55.0, 28.0    # 통 가운데(쉴 때, 별 바퀴 축에서)
CAV_R = COIN_D / 2 + 0.4        # 12.4
BOX_WALL = 2.5
BOX_RO = CAV_R + BOX_WALL       # 14.9
BOX_TOP = 13.5                  # 통 가운데에서 위 가장자리까지
LIP = 2.0                       # 앞 턱(45°)
Z_CAV0 = 20.0
Z_CAV1 = Z_CAV0 + N_COIN * COIN_T + 0.8    # 27.8
Z_BOX1 = Z_CAV1 + LIP                       # 29.8

# ── 핀 원판 + 손잡이 ──
RP = 38.0                       # 핀 자리 반지름
PIN_D = M_PIN_D                 # 5.5
DISC_R = 43.0
Z_DP = (33.0, 36.0)             # 원판 판(뒤가 동전 통 앞 29.8 과 3.2 mm 떨어짐 — 드롭·원판이 꼬치에서 기울어도 안 스침)
Z_PIN0 = 12.5                   # 핀 뒤끝(드롭 판 12~20 을 지나감)
D_HUB_R = 6.0
Z_DH0 = 0.0                     # 허브 뒤끝(뒤판에 닿아 고리 대신)
HANDLE_R, HANDLE_A = 24.0, 60.0 # 손잡이 꼬치 구멍(축에서 24 mm, 원판 위 60°)
HB_R = 5.0
Z_HB0 = 26.0                    # 손잡이 돋을(판 뒤) 뒤끝
HANDLE_LEN = 30
D_WIN = (11.0, 28.5, 64.0)      # 원판 창: 반지름 11~28.5, 각 64°, 핀 아래 3곳

# ── 꼬치(길이 mm, 뒤판 앞면 기준 앞끝 z) ──
SK_STAR = (30, 24.0)            # H5: 별 0~10(뒤 돋을 0~2), 고리2 10~12, 드롭 12~20, 고리2 20~22
SK_Q = (20, 1.0)                # 폴 꼬치: 드롭에 꼭 끼고 z 1~21
SK_CATCH = (20, 14.0)           # C5: 걸쇠 0~10(뒤 돋을 0~2), 고리2 10~12
SK_PEG = (25, 19.0)             # M5: 멈춤 꼬치(드롭 판 12~20 을 받침)
SK_STOP = (15, 9.0)             # J10: 폴 받침 꼬치(폴 막대 z 1~9 옆, 드롭 판 12 보다 뒤)
SK_DISC = (45, 39.0)            # O9: 원판 0~36, 고리2 36~38
SKEWERS = [
    dict(len=SK_DISC[0], count=1, use="핀 원판 축(원판이 이 둘레를 돌아요)", at=[DISC_H]),
    dict(len=SK_STAR[0], count=1, use="별 바퀴·드롭 축(둘이 따로 돌아요)", at=[STAR_H]),
    dict(len=SK_PEG[0], count=1, use="드롭 멈춤 꼬치(드롭이 쉴 때 얹혀요)", at=[PEG_H]),
    dict(len=SK_CATCH[0], count=1, use="걸쇠 축", at=[CATCH_H]),
    dict(len=SK_STOP[0], count=1, use="폴 받침 꼬치(쉴 때 폴이 조금밖에 못 들리게)", at=[STOP_H]),
    dict(len=SK_Q[0], count=1, use="폴 축(드롭 팔 끝 구멍에 꼭 끼워요)", at=[]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(핀 원판 구멍에 꽂아요)", at=[]),
]
RINGS = {2: 4}     # H5 둘(별 바퀴 앞, 드롭 앞), C5 하나, O9 하나
BUY = [("100원 동전(추)", f"{N_COIN}개")]
G_ACC = 9.81e-3     # N/g
RHO_PLA = 1.24e-3   # g/mm³
FILL = 0.55         # 채움 20 %·벽 3겹일 때 실제 무게 / 꽉 찬 무게(어림)
MU = 0.3            # PLA 끼리·꼬치 마찰 계수(넉넉하게)


# ═════════════════ 도우미 ═════════════════
def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG))


def rotp(p, c, deg):
    x, y = p[0] - c[0], p[1] - c[1]
    ca, sa = math.cos(deg * DEG), math.sin(deg * DEG)
    return (c[0] + x * ca - y * sa, c[1] + x * sa + y * ca)


def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n)


def sector(r0, r1, d0, d1, c=(0.0, 0.0), n=32):
    ds = np.linspace(d0, d1, n)
    return Polygon([pol(r1, d, c) for d in ds] + [pol(r0, d, c) for d in ds[::-1]])


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def rot_about(m, c, deg):
    return m.translate((-c[0], -c[1], 0.0)).rotate((0.0, 0.0, deg)).translate((c[0], c[1], 0.0))


def vol(m):
    return float(m.volume())


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(048·049 방식)"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    """출력 자세: 바닥 z = 0, 가운데를 원점 가까이"""
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


# ═════════════════ 별 바퀴 ═════════════════
@lru_cache(None)
def star_outline():
    """쉴 때(σ = 0) 별 바퀴 테두리(조립 좌표). 곧은 면은 FACE0 + 36k 에 있고, 그 면 앞(각이 큰 쪽)이 이골,
    이골에서 비탈이 올라가 다음 곧은 면 바로 앞 이끝까지 가요. 별 바퀴는 시계 방향으로 돌고, 폴은 곧은 면을 시계 방향으로 밀어요."""
    pts = []
    for k in range(NT):
        g = FACE0 + PA * k
        for t in np.linspace(0, 1, 17):
            pts.append(pol(RI + (RO - RI) * t, g + (PA - TIP_W) * t, S))
        pts.append(pol(RO, g + PA, S))
    return Polygon(pts).buffer(0)


@lru_cache(None)
def star_plan():
    wins = [sector(ST_WIN[0], ST_WIN[1], FACE0 + 18 + 72 * k - ST_WIN[3] / 2, FACE0 + 18 + 72 * k + ST_WIN[3] / 2, S) for k in range(ST_WIN[2])]
    g = star_outline().difference(unary_union(wins)).difference(K.turn_hole(*S))
    return g.buffer(0)


@lru_cache(None)
def star_asm():
    m = K.prism(star_plan(), *Z_ST) + _cyl(BOSS_R, Z_STB, Z_ST[0] + 0.5, *S, 64)
    return m - K.prism(K.turn_hole(*S), Z_STB - 1, Z_ST[1] + 1)


def star_solid(sig):
    """σ = 시계 방향으로 돈 각(도)"""
    return rot_about(star_asm(), S, -sig)


def star_shape(sig):
    return affinity.rotate(star_outline(), -sig, origin=S)


def star_print():
    return _place(star_asm().rotate((180.0, 0.0, 0.0)))     # 앞면을 바닥에, 뒤 돋을이 위로


# ═════════════════ 폴·걸쇠 ═════════════════
def _tip_seat(face, rot=0.0):
    """곧은 면(각 face) 바로 앞 이골에 폴 끝(반지름 TIP_R)이 닿아 앉는 자리. rot = 별 바퀴를 반시계로 미리 돌려 둔 각"""
    st = affinity.rotate(star_outline(), rot, origin=S)
    a = face + rot + math.degrees((TIP_R + 0.15) / RI)
    r = RI + TIP_R
    while Point(*pol(r, a, S)).distance(st) < TIP_R + 0.08:
        r += 0.02
    return pol(r, a, S)


@lru_cache(None)
def geo():
    """폴·걸쇠·드롭의 쉬는 자리(모두 계산으로 정함)"""
    T0 = _tip_seat(FACE0)
    ph = math.atan2(T0[1] - S[1], T0[0] - S[0])
    t = np.array([-math.sin(ph), math.cos(ph)])          # 반시계 접선
    r = np.array([math.cos(ph), math.sin(ph)])           # 바깥
    dv = math.cos(P_ALPHA * DEG) * t + math.sin(P_ALPHA * DEG) * r
    Q0 = (T0[0] + P_L * dv[0], T0[1] + P_L * dv[1])
    b0 = math.degrees(math.atan2(T0[1] - Q0[1], T0[0] - Q0[0]))
    # 걸쇠: 왼쪽 곧은 면(FACE0 + 108°) 앞 이골, 축은 C5
    face_c = FACE0 + 3 * PA
    Tc = _tip_seat(face_c, CATCH_PRE)
    Lc = math.dist(Tc, PC)
    g0 = math.degrees(math.atan2(Tc[1] - PC[1], Tc[0] - PC[0]))
    # 드롭: 쉴 때 팔 아랫면이 멈춤 꼬치에 얹히는 각
    dpg = math.dist(S, PEG)
    apg = math.degrees(math.atan2(PEG[1] - S[1], PEG[0] - S[0]))
    a0 = apg + math.degrees(math.asin((ARM_W / 2 + K.SKEWER_D / 2) / dpg))
    E2 = pol(ARM_RE, a0, S)
    C = pol(BOX_R, BOX_POL, S)
    return dict(T0=T0, Q0=Q0, b0=b0, face_c=face_c, Tc=Tc, Lc=Lc, g0=g0, a0=a0, E2=E2, C=C)


def blade2d(L):
    """폴 막대: 뿌리 폭 2×BLADE_HW 에서 둥근 끝(반지름 TIP_R)까지 가늘어짐(볼록 껍질이라 매끈)"""
    return unary_union([Polygon([(0, BLADE_HW), (L - TIP_R, TIP_R * 0.9), (L - TIP_R, -TIP_R * 0.9), (0, -BLADE_HW)]),
                        circ(TIP_R, (L, 0.0), 32)]).convex_hull


def lobe2d():
    """폴 무게 혹: 허브에서 막대 반시계 쪽(쉴 때 오른쪽 위)으로 뻗은 둥근 살. 무게 중심을 옆으로 옮겨 어느 자세에서나 이 쪽으로 돌게"""
    d, a, r = LOBE
    return unary_union([circ(P_HUB_R), circ(r, pol(d, a))]).convex_hull


@lru_cache(None)
def pawl_local(L, holed=True, lobe=False):
    """축이 원점, 끝이 +x 로 L. 허브 + 가늘어지는 막대 + 둥근 끝(+ 폴은 무게 혹)"""
    g = unary_union([circ(P_HUB_R), blade2d(L)] + ([lobe2d()] if lobe else []))
    if holed:
        g = g.difference(K.turn_hole())
    return g.buffer(0)


def pawl_body(Q, beta, L=P_L, lobe=True):
    return affinity.translate(affinity.rotate(pawl_local(L, False, lobe), beta, origin=(0, 0)), *Q)


def _pawl_asm_local(L, zh, zb, lobe):
    """평면에서 먼저 합쳐(허브 ∪ 막대 ∪ 혹 − 구멍) 막대 켜로 쌓고, 허브만 앞뒤로 조금 가늘게 더 쌓음(면이 겹치지 않게)"""
    low = pawl_local(L, True, lobe)
    high = circ(P_HUB_R - 0.6).difference(K.turn_hole()).buffer(0)
    m = K.prism(low, zb[0], zb[1])
    if zh[1] > zb[1]:
        m = m + K.prism(high, zb[1] - 1.0, zh[1])
    if zh[0] < zb[0]:
        m = m + K.prism(high, zh[0], zb[0] + 1.0)
    return m


@lru_cache(None)
def pawl_asm():
    return _pawl_asm_local(P_L, Z_PH, Z_PB, True)


@lru_cache(None)
def catch_asm():
    return _pawl_asm_local(geo()["Lc"], Z_CH, Z_CB, False)


def pawl_solid(Q, beta):
    return pawl_asm().rotate((0, 0, beta)).translate((Q[0], Q[1], 0.0))


def catch_solid(gam):
    return catch_asm().rotate((0, 0, gam)).translate((PC[0], PC[1], 0.0))


def catch_body(gam):
    return pawl_body(PC, gam, geo()["Lc"], False)


def pawl_print():
    return _place(pawl_asm())


def catch_print():
    return _place(catch_asm().rotate((180.0, 0.0, 0.0)))     # 평평한 앞면을 바닥에, 뒤 돋을이 위로


@lru_cache(None)
def _com(which):
    """폴(걸쇠) 입체의 무게 중심(축이 원점, 막대가 +x)과 부피 — STL 덩어리로 잼"""
    tm = K.to_mesh(pawl_asm() if which == "pawl" else catch_asm())
    c = tm.center_mass
    return (float(c[0]), float(c[1])), float(tm.volume)


def _arm(which, ang):
    """축에서 무게 중심까지 가로 거리(+ 면 오른쪽 = 이 쪽으로 돎). ang = 폴(걸쇠) 막대의 절대각"""
    (cx, cy), _ = _com(which)
    return cx * math.cos(ang * DEG) - cy * math.sin(ang * DEG)


# ═════════════════ 드롭(레버 + 동전 통) ═════════════════
@lru_cache(None)
def lever_2d():
    """쉴 때 드롭 판(조립 좌표). 허브 + 핀이 드는 팔 + 폴 팔 + 동전 통 받침"""
    G = geo()
    plate = unary_union([circ(LV_HUB_R, S), K.stadium(S, G["E2"], ARM_W), K.stadium(S, G["Q0"], ARM_W), circ(Q_BOSS_R, G["Q0"])])
    web = unary_union([box_outer(), circ(LV_HUB_R, S)]).convex_hull
    return unary_union([plate, web]).buffer(0)


def box_outer():
    C = geo()["C"]
    return unary_union([circ(BOX_RO, C), box(C[0] - BOX_RO, C[1], C[0] + BOX_RO, C[1] + BOX_TOP)])


def cavity(extra=0.0):
    C = geo()["C"]
    return unary_union([circ(CAV_R - extra, C, 96), box(C[0] - CAV_R + extra, C[1], C[0] + CAV_R - extra, C[1] + BOX_TOP + 6)])


@lru_cache(None)
def lever_asm():
    G = geo()
    m = K.prism(lever_2d(), *Z_LV) + K.prism(box_outer(), Z_LV[0], Z_BOX1)
    m = m - K.prism(cavity(), Z_CAV0, Z_CAV1 + 0.01)
    lip = (K.prism(cavity(), Z_CAV1, Z_CAV1 + 0.01) + K.prism(cavity(LIP), Z_BOX1 - 0.01, Z_BOX1 + 1.0)).hull()
    m = m - lip
    m = m - K.prism(K.turn_hole(*S), Z_LV[0] - 1, Z_BOX1 + 1) - K.prism(K.fit_hole(*G["Q0"]), Z_LV[0] - 1, Z_BOX1 + 1)
    return m


def lever_solid(lam):
    return rot_about(lever_asm(), S, lam)


def lever_print():
    return _place(lever_asm())


def coins_asm():
    C = geo()["C"]
    cy = C[1] - (CAV_R - COIN_D / 2)
    return [_cyl(COIN_D / 2, Z_CAV0 + 0.1 + i * COIN_T, Z_CAV0 + 0.1 + (i + 1) * COIN_T - 0.02, C[0], cy, 64) for i in range(N_COIN)]


def coins_solid(lam):
    return [rot_about(c, S, lam) for c in coins_asm()]


def q_of(lam):
    return rotp(geo()["Q0"], S, lam)


def q_skewer(lam):
    Q = q_of(lam)
    return _sk(Q[0], Q[1], SK_Q[1], SK_Q[1] + SK_Q[0])


# ═════════════════ 핀 원판 + 손잡이 ═════════════════
def _disc_local_asm():
    """원판 틀(축이 원점), 조립 z. 판은 앞(32~36), 허브(뒤판까지)·핀·손잡이 돋을은 뒤로"""
    wins = [sector(D_WIN[0], D_WIN[1], 120 * k - D_WIN[2] / 2, 120 * k + D_WIN[2] / 2) for k in range(3)]
    hx, hy = pol(HANDLE_R, HANDLE_A)
    plate = circ(DISC_R, n=128).difference(unary_union(wins))
    m = K.prism(plate, *Z_DP) + _cyl(D_HUB_R, Z_DH0, Z_DP[0] + 0.5, n=64) + _cyl(HB_R, Z_HB0, Z_DP[0] + 0.5, hx, hy, 48)
    for k in range(M_PINS):
        px, py = pol(RP, 120 * k)
        m = m + _cyl(PIN_D / 2, Z_PIN0, Z_DP[0] + 0.5, px, py, 48)
    m = m - K.prism(K.turn_hole(), Z_DH0 - 1, Z_DP[1] + 1) - K.prism(K.fit_hole(hx, hy), Z_HB0 - 1, Z_DP[1] + 1)
    return m


@lru_cache(None)
def disc_local():
    return _disc_local_asm()


def disc_solid(psi):
    return disc_local().rotate((0, 0, psi)).translate((CD[0], CD[1], 0.0))


def handle_solid(psi):
    hx, hy = pol(HANDLE_R, HANDLE_A + psi, CD)
    return _sk(hx, hy, Z_HB0, Z_HB0 + HANDLE_LEN)


def disc_print():
    m = disc_local().rotate((180.0, 0.0, 0.0))
    return _place(m)


def pins_xy(psi):
    return [pol(RP, psi + 120 * k, CD) for k in range(M_PINS)]


PARTS = [
    dict(file="063-disc.stl", label="핀 원판(핀 3개 + 손잡이 구멍, 한 몸)", count=1, make=disc_print,
         pose="원판 앞면(평평한 면)을 바닥에 놓고 허브(축 구멍 둘레의 두툼한 부분)와 핀이 위로 서게 뽑아요(서포트 없음)"),
    dict(file="063-drop.stl", label="드롭(동전 통이 붙은 레버)", count=1, make=lever_print,
         pose="뒤판 쪽 평평한 면을 바닥에 놓고 동전 통 입구가 위로 오게 뽑아요(턱은 45° 라 서포트 없음)"),
    dict(file="063-star.stl", label="별 바퀴(이 10개)", count=1, make=star_print, pose="평평한 앞면을 바닥에 놓고 가운데 돋을이 위로 오게 뽑아요"),
    dict(file="063-pawl.stl", label="폴(드롭에 다는 것, 옆에 무게 혹)", count=1, make=pawl_print, pose="납작하게 눕혀 뽑아요(허브가 위로 조금 더 높아요)"),
    dict(file="063-catch.stl", label="걸쇠(거꾸로 막는 것)", count=1, make=catch_print, pose="평평한 앞면을 바닥에 놓고 가운데 돋을이 위로 오게 뽑아요"),
]


# ═════════════════ 움직임 흉내(평면) ═════════════════
@lru_cache(None)
def lever_pin_shape():
    """핀이 지나는 높이(드롭 판 z 12~20)에서 본 드롭 모양(쉴 때)"""
    return K.D.man_slice(lever_asm(), 16.0).buffer(0)


def _lev_shape(lam):
    return affinity.rotate(lever_pin_shape(), lam, origin=S)


def _pins_shape(psi):
    return unary_union([circ(PIN_D / 2, p, 32) for p in pins_xy(psi)])


def lift_step(lam, psi, step=0.1):
    """핀이 드롭을 받치는 각(이전 각 lam 에서 이어서): 겹치면 올리고, 떠 있으면 멈춤 꼬치(0)까지 내림"""
    ps = _pins_shape(psi)
    while lam < 90 and _lev_shape(lam).intersects(ps):
        lam += step
    while lam - step >= -1e-9 and not _lev_shape(lam - step).intersects(ps):
        lam -= step
    return max(lam, 0.0)


class Mech:
    """핀 원판 각 psi(시계 방향으로 줄어듦)에 따른 드롭 lam, 폴 beta, 별 바퀴 sig, 걸쇠 gam"""

    def __init__(self):
        G = geo()
        self.G = G
        self.lam, self.beta, self.sig, self.gam = 0.0, G["b0"], 0.0, G["g0"]
        self._st = {}

    def star(self, sig):
        k = round(sig, 3)
        if k not in self._st:
            if len(self._st) > 400:
                self._st.clear()
            self._st[k] = star_shape(k)
        return self._st[k]

    def free_p(self, sig, lam, beta, clr=0.02):
        return pawl_body(q_of(lam), beta).distance(self.star(sig)) > clr

    def free_c(self, sig, gam, clr=0.02):
        return catch_body(gam).distance(self.star(sig)) > clr

    def settle_c(self, lift=True):
        """걸쇠: lift 이면 별 바퀴가 앞으로 돌며 비탈로 걸쇠를 들어 올림. 그다음 제 무게로 닿을 때까지 내려앉음"""
        n = 0
        while lift and not self.free_c(self.sig, self.gam) and n < 600:
            self.gam += 0.05
            n += 1
        while self.free_c(self.sig, self.gam - 0.1) and self.gam - 0.1 > self.G["g0"] - 30:
            self.gam -= 0.1

    def move_lever(self, lam_new, rec=None, psi=0.0):
        n = max(1, int(abs(lam_new - self.lam) / 0.25 + 0.999))
        l0 = self.lam
        for k in range(1, n + 1):
            lam = l0 + (lam_new - l0) * k / n
            falling = lam < self.lam
            if not self.free_p(self.sig, lam, self.beta):
                if falling:            # 떨어짐: 폴이 곧은 면을 밀어 별 바퀴가 시계 방향으로
                    m = 0
                    while not self.free_p(self.sig, lam, self.beta) and m < 400:
                        self.sig += 0.02
                        m += 1
                        if not self.free_c(self.sig, self.gam):
                            self.settle_c()
                    if m >= 400:
                        self.bad.append(("폴이 밀지 못함", psi, lam))
                else:                  # 들림: 별 바퀴가 걸쇠에 닿을 때까지 거꾸로 끌리고, 그다음 폴이 비탈을 타요
                    # 닿는 면의 방향(한 걸음 전, 아직 떨어져 있을 때 가장 가까운 두 점)으로 별 바퀴가 끌리는지 정함:
                    # 이골 바닥(지름 방향 면)이면 별 바퀴는 안 돌고 폴만 들리고, 비탈이면 별 바퀴가 거꾸로 끌려요(드롭보다 빨리 돌 수는 없음)
                    cp, cs = nearest_points(pawl_body(q_of(self.lam), self.beta), self.star(self.sig))
                    nv = np.array([cp.x - cs.x, cp.y - cs.y])
                    rs = np.array([cs.x - S[0], cs.y - S[1]])
                    drag = False
                    if np.linalg.norm(nv) > 1e-9:
                        nv /= np.linalg.norm(nv)
                        drag = float(rs[0] * (-nv[1]) - rs[1] * (-nv[0])) / np.linalg.norm(rs) > 0.25
                    m = 0
                    while drag and not self.free_p(self.sig, lam, self.beta) and m * 0.02 < lam - self.lam and self.free_c(self.sig - 0.02, self.gam):
                        self.sig -= 0.02
                        m += 1
                    m = 0
                    while not self.free_p(self.sig, lam, self.beta) and m < 800:
                        self.beta += 0.05
                        m += 1
                    if m >= 800:
                        self.bad.append(("폴이 걸림", psi, lam))
            self.settle_c(lift=False)
            lo = self.G["b0"] + lam - 40
            while self.beta - 0.1 > lo and self.free_p(self.sig, lam, self.beta - 0.1):
                self.beta -= 0.1
            self.lam = lam
            if rec is not None and n > 2:
                rec.append(dict(psi=psi, lam=self.lam, beta=self.beta, sig=self.sig, gam=self.gam, sub=True))

    def run(self, psis):
        self.bad = []
        rec = []
        for psi in psis:
            lam_t = lift_step(self.lam, psi)
            self.move_lever(lam_t, rec, psi)
            rec.append(dict(psi=psi, lam=self.lam, beta=self.beta, sig=self.sig, gam=self.gam, sub=False))
        return rec


PSI0 = 300.0          # 흉내를 시작하는 원판 각(드롭이 쉬는 때)
DPSI = 0.5


@lru_cache(None)
def cycle():
    """원판을 두 바퀴 돌려 본 기록(두 번째 바퀴를 씀)"""
    mc = Mech()
    psis = np.arange(PSI0, PSI0 - 720.0 - 1e-6, -DPSI)
    rec = mc.run(list(psis))
    return rec, mc.bad


def cycle2():
    rec, _ = cycle()
    return [r for r in rec if r["psi"] <= PSI0 - 360.0]


def jumps(rec):
    """드롭이 떨어진 곳(크게 내려간 곳) 목록: (앞 기록 번호, 뒤 기록 번호)"""
    main = [i for i, r in enumerate(rec) if not r["sub"]]
    out = []
    for a, b in zip(main, main[1:]):
        if rec[b]["lam"] < rec[a]["lam"] - 10:
            out.append((a, b))
    return out


# ═════════════════ 자리(입체) ═════════════════
def statics():
    s = []
    s.append(("H5 꼬치", _sk(*S, -K.BOARD_T, SK_STAR[1])))
    s.append(("H5 고리", _ring(*S, Z_ST[1]) + _ring(*S, Z_LV[1])))
    s.append(("C5 꼬치", _sk(*PC, -K.BOARD_T, SK_CATCH[1])))
    s.append(("C5 고리", _ring(*PC, Z_CH[1])))
    s.append(("M5 멈춤 꼬치", _sk(*PEG, -K.BOARD_T, SK_PEG[1])))
    s.append(("J10 폴 받침 꼬치", _sk(*STOP, -K.BOARD_T, SK_STOP[1])))
    s.append(("O9 꼬치", _sk(*CD, -K.BOARD_T, SK_DISC[1])))
    s.append(("O9 고리", _ring(*CD, Z_DP[1])))
    s.append(("뒤판", mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
              - unary_holes()))
    s.append(("바닥판", mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))))
    return s


def unary_holes():
    hs = None
    for h in (STAR_H, CATCH_H, PEG_H, STOP_H, DISC_H):
        c = _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
        hs = c if hs is None else hs + c
    return hs


def movers(r):
    lam, beta, sig, gam, psi = r["lam"], r["beta"], r["sig"], r["gam"], r["psi"]
    return [("드롭", lever_solid(lam)), ("동전", sum(coins_solid(lam)[1:], coins_solid(lam)[0])), ("폴 꼬치", q_skewer(lam)),
            ("폴", pawl_solid(q_of(lam), beta)), ("별 바퀴", star_solid(sig)), ("걸쇠", catch_solid(gam)),
            ("핀 원판", disc_solid(psi)), ("손잡이", handle_solid(psi))]


SAME = {frozenset(("드롭", "동전")), frozenset(("드롭", "폴 꼬치")), frozenset(("동전", "폴 꼬치")), frozenset(("핀 원판", "손잡이"))}


def overlaps(states):
    st = statics()
    worst, bad, n = 0.0, [], 0
    for r in states:
        mv = movers(r)
        for i in range(len(mv)):
            for j in range(i + 1, len(mv)):
                if frozenset((mv[i][0], mv[j][0])) in SAME:
                    continue
                v = vol(mv[i][1] ^ mv[j][1])
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {mv[j][0]}(원판 {r['psi']:.1f}°) {v:.2f}")
            for sn, sm in st:
                if mv[i][0] == "폴 꼬치" and sn in ("뒤판",):
                    pass
                v = vol(mv[i][1] ^ sm)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {sn}(원판 {r['psi']:.1f}°) {v:.2f}")
    return bad, worst, n


def sample_states():
    """한 주기(두 번째 바퀴): 원판 6°마다 + 드롭이 가장 높을 때·놓기 직전·떨어지는 중·내려앉은 때·폴과 걸쇠가 이를 넘는 때"""
    rec = cycle2()
    main = [r for r in rec if not r["sub"]]
    pick = [r for r in main if abs((r["psi"] / 6.0) - round(r["psi"] / 6.0)) < 1e-6]
    js = jumps(rec)
    for a, b in js:
        pick.append(rec[a])
        pick += [r for r in rec[a + 1:b] if r["sub"]][::6]
        pick.append(rec[b])
    hi = max(main, key=lambda r: r["lam"])
    pick.append(hi)
    bt = [abs(main[i + 1]["beta"] - main[i]["beta"]) for i in range(len(main) - 1)]
    pick.append(main[int(np.argmax(bt))])
    pick.append(main[int(np.argmax(bt)) + 1])
    return pick


# ═════════════════ 안내 글 ═════════════════
PRINCIPLE = ("핀 원판을 늘 같은 쪽으로 돌리면 핀이 드롭(동전 통이 달린 레버)을 천천히 들어 올렸다가, 팔 끝에서 탁 놓아요. "
             "드롭이 떨어지면 드롭에 달린 폴(밀개)이 별 바퀴의 이 하나를 밀어서, 별 바퀴가 한 칸(36°)만 톡 뛰고 멈춰요. "
             "드롭이 올라갈 때 폴은 이 하나를 타 넘어 다음 이골(이와 이 사이에 파인 곳)로 떨어져요. 이때 폴이 비탈을 누르며 별 바퀴를 살짝(약 {back:.0f}°) 뒤로 끌지만, "
             "걸쇠가 이골에 걸려 더는 못 물러나요. 그러면 별 바퀴는 {back:.0f}° 물러난 자리에서 출발해 약 {jump:.0f}° 밀려 가요. 그래서 쉴 때마다 꼭 한 칸(36°)씩 앞으로 가요. "
             "핀이 3개라서 원판이 한 바퀴 돌면 별 바퀴는 3칸(108°) 뛰어요. 이렇게 한 번씩 뛰었다 쉬는 움직임을 간헐 회전이라고 해요.")
CATCH_WHY = ("모델에는 거꾸로 막는 걸쇠가 없어요. 드롭이 올라가는 동안 폴이 비탈을 누르며 별 바퀴를 거꾸로 끄는 힘이 "
             "출력한 별 바퀴를 꼬치에 붙잡아 두는 마찰의 약 {r:.1f}배예요(힘을 계산해 비교했어요). 그래서 걸쇠가 없으면 별 바퀴가 폴을 따라 뒤로 돌아가 한 칸을 못 갈 수 있어요. "
             "걸쇠(C5)를 더한 까닭이에요. 걸쇠와 폴은 제 무게로 이에 얹혀요.")
GUIDE = dict(
    principle=PRINCIPLE.format(back=3, jump=39),
    steps=[
        "꼬치를 표대로 잘라요. 45 mm 1개, 30 mm 2개, 25 mm 1개, 20 mm 2개, 15 mm 1개예요. 자른 끝은 사포로 매끈하게 다듬어요.",
        "H5 구멍에 30 mm 꼬치를 뒤에서 꼭 끼워요. 앞으로 24 mm 나와요. 별 바퀴를 가운데 돋을이 뒤판 쪽, 곧은 면이 시계 방향 쪽을 보게 끼워 뒤판까지 밀고, 얇은 고리(멈춤 고리 2 mm) 1개를 별 바퀴 앞에 끼워요.",
        "C5 구멍에 20 mm 꼬치를 꽂고, 걸쇠를 가운데 돋을이 뒤판 쪽으로 가게 끼운 뒤 얇은 고리 1개를 앞에 끼워요. 걸쇠 끝은 오른쪽 위로 향해 별 바퀴 왼쪽 위 이골에 얹혀요.",
        "M5 구멍에 25 mm 꼬치를 꽂아요(드롭이 쉴 때 얹히는 멈춤 꼬치예요). 앞으로 19 mm 나와요.",
        "20 mm 꼬치를 드롭의 위쪽 팔 끝 구멍에 앞에서 꽂아 드롭 뒷면으로 11 mm 나오게 하고(앞으로는 1 mm), 그 꼬치에 폴을 무게 혹이 위로 가게 끼워요. 폴이 가볍게 돌아야 해요.",
        "드롭의 동전 통에 100원 동전 4개를 위 입구로 세워 넣어요. 동전이 뒤판과 나란히 서요.",
        "드롭 가운데 구멍을 H5 꼬치에 끼워 별 바퀴 앞 고리에 닿게 밀어요. 폴 끝이 별 바퀴 오른쪽 위 이골에 얹히고, 아래 팔은 M5 꼬치 위에 얹혀요. 얇은 고리 1개를 앞에 끼워요.",
        "드롭이 M5 꼬치에 얹힌 채로, J10 구멍에 15 mm 꼬치를 뒤에서 꽂아 앞으로 9 mm 나오게 해요. 이 꼬치(폴 받침)는 폴 막대 오른쪽 옆에 1 mm 가 안 되게 떨어져 서요. 폴을 손가락으로 들어 보면 이 꼬치에 걸려 아주 조금만 들려요.",
        "O9 구멍에 45 mm 꼬치를 꽂아요. 핀 원판을 핀과 가운데 돋을이 뒤로 가게 끼워 뒤판까지 밀고, 얇은 고리 1개를 앞에 끼워요. 30 mm 꼬치를 원판의 손잡이 구멍에 앞에서 꽂아요.",
        "손잡이를 시계 방향으로 천천히 돌려요. 드롭이 올라갔다 탁 떨어질 때마다 별 바퀴가 한 칸씩 톡 뛰어요.",
    ],
    ask=["원판을 한 바퀴 돌리면 별 바퀴는 몇 칸, 몇 도 뛰나요? 별 바퀴가 한 바퀴 돌려면 원판을 몇 바퀴 돌려야 할까요?",
         "드롭이 올라가는 동안 별 바퀴는 왜 거의 가만히 있을까요? 걸쇠를 빼면 어떻게 될지 생각해 봐요.",
         "J10 꼬치(폴 받침)를 빼고 돌려 보면 별 바퀴가 한 칸보다 더 돌 때가 있어요. 왜 그럴까요?",
         "동전을 2개만 넣으면 어떻게 될까요? 동전 무게가 하는 일은 무엇일까요?"],
    simplify=[
        "모델은 드롭이 별 바퀴 위쪽의 다른 축에 매달려 있어요. 여기서는 드롭이 별 바퀴와 같은 꼬치(H5) 둘레를 돌게 했어요. "
        "핀이 들어 올리고, 놓으면 떨어지며, 드롭에 매달린 폴이 이 하나를 미는 것은 모델과 같아요. 같은 축이라 폴이 늘 같은 각도로 이를 밀어서, 떨어지는 힘이 별 바퀴를 한 칸 끝까지 돌려요.",
        "모델은 스프링이 드롭을 당겨 떨어뜨려요. 여기서는 드롭에 붙은 동전 통(100원 동전 4개)의 무게로 떨어져요. 스프링 걸이와 때리는 핀(꾸밈)은 만들지 않았어요.",
        CATCH_WHY.format(r=1.0),
        "모델에는 폴 받침 꼬치(J10)도 없어요. 모델은 움직임만 보여 주지만, 실제로는 동전 무게로 떨어진 드롭이 멈춘 뒤에도 별 바퀴에 힘이 남아 몇 칸 더 돌 수 있어요. "
        "쉴 때만 폴 막대 옆에 꼬치가 닿을 듯 서 있어 폴이 조금밖에 들리지 못하니, 별 바퀴가 한 칸에서 멈춰요. 드롭이 올라가면 폴이 꼬치에서 멀어져 걸리지 않아요.",
        "폴에는 옆으로 무게 혹을 붙였어요. 폴이 어느 자세에서나 제 무게로 아래로 처지며 돌아 이골에 잘 떨어지게 하려고요.",
        "별 바퀴 이는 모델처럼 10개지만, 폴이 한쪽으로만 밀고 타 넘게 한쪽은 곧은 면, 한쪽은 비탈인 톱니 모양이에요. 톱니 깊이(이끝에서 이뿌리까지)는 8 mm 예요.",
        f"핀이 드롭을 넉넉히(50° 가까이) 들어 올리도록, 핀을 축에서 {RP:.0f} mm(모델 26.5 mm)에 달고 원판을 지름 {2 * DISC_R:.0f} mm(모델 76 mm)로 키웠어요. "
        "축 자리는 구멍에 맞추고 드롭 팔이 핀에 걸리지 않게 별 바퀴 H5, 핀 원판 O9 로 옮겼어요.",
        "원판을 돌리는 손잡이(꼬치)는 모델에 없던 보충 부품이에요.",
    ],
    note="핀 원판은 평평한 앞면을 바닥에 놓고, 드롭은 뒤판 쪽 면을 바닥에 놓고, 별 바퀴와 걸쇠는 앞면을 바닥에 놓고 뽑아요. 채움 20% 이상, 벽 3겹으로 해요. "
         "꼬치 굵기가 가게마다 달라서, 먼저 시험 조각으로 구멍을 골라요. 폴과 걸쇠가 꼬치에서 가볍게 돌아야 잘 떨어져요.",
)


# ═════════════════ 그림 ═════════════════
def _lever_plan(lam):
    return affinity.rotate(K.D.man_plan(lever_asm()), lam, origin=S)


def _disc_plan(psi):
    return affinity.translate(affinity.rotate(K.D.man_plan(disc_local()), psi, origin=(0, 0)), *CD)


def _rest_state():
    rec = cycle2()
    main = [r for r in rec if not r["sub"]]
    js = jumps(rec)
    b = js[0][1]
    # 내려앉은 뒤 아직 다음 핀이 들기 전
    for r in rec[b:]:
        if r["lam"] > 0.05:
            break
        last = r
    return last


def _high_state():
    rec = cycle2()
    js = jumps(rec)
    return rec[js[0][0]]


def draw():
    C_ = K.D.C
    r0 = _rest_state()
    r1 = _high_state()
    G = geo()
    # ───── 조립 그림 ─────
    f = K.Fig(1120, 780)
    f.at(560, 640, 3.6)
    f.text(20, 28, f"{NO:03d} 점프 회전 장치 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리)", "h", "start", px=True)
    f.board(cols=("A", "S"), rows=(1, 14))
    star_g = star_shape(r0["sig"]).difference(K.turn_hole(*S))
    f.printed(affinity.rotate(star_plan(), -r0["sig"], origin=S), 0.95)
    f.printed(catch_body(r0["gam"]).difference(K.turn_hole(*PC)), 0.95)
    f.path(_lever_plan(r1["lam"]), "none", C_["part_s"], 1.0, 1.0, "5 3")
    # 드롭은 폴보다 앞이지만, 폴이 보이게 드롭을 옅게 칠하고 폴을 그 위에 점선 테두리로 그려요(점선 = 드롭 뒤에 가려진 부품)
    f.printed(_lever_plan(r0["lam"]), 0.35)
    for c in coins_solid(r0["lam"])[:1]:
        f.path(K.D.man_project(c), "#cbd5e1", "#475569", 0.9, 0.6)
    f.printed(pawl_body(q_of(r0["lam"]), r0["beta"]).difference(K.turn_hole(*q_of(r0["lam"]))), 0.9, dash="4 2")
    f.path(_disc_plan(r0["psi"]), "#fde7c8", C_["part_s"], 1.0, 0.55)
    for p in pins_xy(r0["psi"]):
        f.path(circ(PIN_D / 2, p, 24), "#f59e0b", C_["part_s"], 1.0)
    hx, hy = pol(HANDLE_R, HANDLE_A + r0["psi"], CD)
    f.skewer_end(*S, name=STAR_H, dy=-12)
    f.skewer_end(*PC, name=CATCH_H, dy=-12)
    f.skewer_end(*PEG, name=PEG_H, dy=-12)
    f.skewer_end(*STOP, name=STOP_H, dy=10)
    f.skewer_end(*CD, name=DISC_H, dy=-12)
    f.skewer_end(*q_of(r0["lam"]), name="")
    f.skewer_end(hx, hy, name="")
    f.arc_arrow(CD[0], CD[1], DISC_R + 6, 120, 60)
    f.arc_arrow(S[0], S[1], RO + 6, 250, 214)
    # 이름표
    Qr = q_of(r0["lam"])
    f.label(*pol(RO - 3, 215, S), -117, 30, "별 바퀴(이 10개)", "end")
    f.label(*pol(12, r0["gam"], PC), -117, 95, "걸쇠(거꾸로 막음)", "end")
    f.label(Qr[0] + 24 * math.cos(r0["beta"] * DEG), Qr[1] + 24 * math.sin(r0["beta"] * DEG), -117, 140, "폴(점선, 드롭 뒤)", "end")
    f.label(STOP[0] + 2, STOP[1] - 2, 92, 120, "폴 받침 꼬치(폴이 조금만 들려요)", "start")
    f.label(G["C"][0] - 8, G["C"][1] - 8, -117, 8, f"동전 통(100원 {N_COIN}개)", "end")
    f.label(*pol(ARM_RE - 14, G["a0"], S), 92, 30, "드롭(점선 = 가장 높이 든 때)", "start")
    f.label(hx, hy, 92, 150, "손잡이(시계 방향으로 돌려요)", "start")
    f.label(*pins_xy(r0["psi"])[0], 92, 70, "핀 3개(원판 뒤)", "start")
    K.notes(f, 690, [
        "● 파란 글자 = 꼬치를 꽂는 구멍. 주황 빗금 = 출력 부품(드롭은 뒤가 보이게 옅게, 점선 테두리 = 드롭 뒤에 가려진 폴). 옅은 주황 원 = 핀 원판(앞에 있어요). 회색 = 동전.",
        f"● 별 바퀴·드롭 {STAR_H}(30 mm), 걸쇠 {CATCH_H}(20 mm), 멈춤 꼬치 {PEG_H}(25 mm), 폴 받침 {STOP_H}(15 mm), 핀 원판 {DISC_H}(45 mm), 폴 꼬치 20 mm, 손잡이 30 mm.",
        "● 원판 한 바퀴 = 핀 3번 = 드롭 3번 떨어짐 = 별 바퀴 3칸(108°). 쉴 때 드롭 아래 팔은 M5 꼬치에 얹혀요.",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 점프 회전 장치 조립 그림")

    # ───── 부품 그림 ─────
    g = K.Fig(1000, 900)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 5가지 + 꼬치 자르기 표", "h", "start", px=True)
    # 별 바퀴
    g.at(150, 220, 2.6)
    sp = affinity.translate(star_plan(), -S[0], -S[1])
    g.printed(sp, 1.0)
    g.dimension(-RO, -RO - 6, RO, -RO - 6, f"지름 {2 * RO:.0f}", (0, 14))
    g.text(0, RO + 5, f"별 바퀴 1개 — 두께 {Z_ST[1] - Z_ST[0]:.0f}(가운데 돋을 {Z_ST[0] - Z_STB:.0f} 더), 이 {NT}개(깊이 {RO - RI:.0f})", "s")
    g.text(0, -RO - 16, f"가운데 구멍 Ø{K.TURN_D:g}(도는 구멍)", "s")
    # 드롭
    g.at(500, 250, 2.0)
    lp = affinity.translate(K.D.man_plan(lever_asm()), -S[0], -S[1])
    g.printed(lp, 1.0)
    C0 = (G["C"][0] - S[0], G["C"][1] - S[1])
    g.path(circ(COIN_D / 2, (C0[0], C0[1] - 0.4)), "none", "#475569", 0.9, 1.0, "3 2")
    g.text(C0[0], C0[1] - BOX_RO - 6, f"동전 통: 100원 {N_COIN}개를 위로 넣음", "s")
    g.text(G["Q0"][0] - S[0] - 9, G["Q0"][1] - S[1] - 2, f"폴 꼬치 구멍 Ø{K.FIT_D:g}", "s", "end")
    g.text(-12, 3, f"축 구멍 Ø{K.TURN_D:g}", "s", "end")
    g.text(0, 78, f"드롭 1개 — 판 두께 {Z_LV[1] - Z_LV[0]:.0f}, 동전 통 높이 {Z_BOX1 - Z_LV[0]:.0f}", "s")
    # 폴·걸쇠
    g.at(110, 520, 3.0)
    g.printed(pawl_local(P_L, True, True), 1.0)
    g.text(P_L / 2 + 4, -9, f"폴 1개 — 길이 {P_L:.0f}(축~끝), 위는 무게 혹", "s")
    g.at(110, 610, 3.0)
    g.printed(pawl_local(G["Lc"]), 1.0)
    g.text(G["Lc"] / 2, 10, f"걸쇠 1개 — 길이 {G['Lc']:.0f}", "s")
    # 핀 원판
    g.at(560, 560, 2.4)
    g.printed(K.D.man_plan(disc_local()), 1.0)
    for p in pins_xy(0.0):
        g.path(circ(PIN_D / 2, (p[0] - CD[0], p[1] - CD[1]), 24), "#f59e0b", C_["part_s"], 1.0)
    g.text(0, DISC_R + 5, f"핀 원판 1개 — 지름 {2 * DISC_R:.0f}, 핀 3개(지름 {PIN_D:g}, 뒤로 {Z_DP[0] - Z_PIN0:.1f})", "s")
    g.text(*pol(HANDLE_R + 9, HANDLE_A), "손잡이 구멍", "s")
    # 꼬치 표
    y0 = 720
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, [f"얇은 멈춤 고리(2 mm) {RINGS[2]}개(공용 부품 000-ring2). 살 것: 100원 동전 {N_COIN}개."])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 점프 회전 장치 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    r0 = _rest_state()
    star_g = affinity.rotate(star_plan(), -r0["sig"], origin=S)
    catch_g = catch_body(r0["gam"])
    lev_g = _lever_plan(r0["lam"])
    pawl_g = pawl_body(q_of(r0["lam"]), r0["beta"])
    disc_g = _disc_plan(r0["psi"])
    hx, hy = pol(HANDLE_R, HANDLE_A + r0["psi"], CD)
    steps = [
        dict(cap="꼬치를 표대로 잘라요: 45 mm 1개, 30 mm 2개, 25 mm 1개, 20 mm 2개, 15 mm 1개. 무대는 똑바로 세워요."),
        dict(cap="H5 에 30 mm 꼬치(앞으로 24 mm). 별 바퀴를 돋을이 뒤판 쪽으로 가게 끼워 뒤판까지 밀고, 앞에 얇은 고리.",
             new=[star_g], sk=[STAR_H],
             stack=[("뒤판", K.BOARD_T, "board"), ("별 바퀴", Z_ST[1] - Z_STB, "new"), ("고리2", 2, "ring")], stack_title="H5 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="C5 에 20 mm 꼬치, 걸쇠(돋을이 뒤판 쪽), 얇은 고리. 걸쇠 끝이 별 바퀴 왼쪽 위 이골에 얹혀요.",
             new=[catch_g], old=[star_g], sk=[CATCH_H], sk_old=[STAR_H],
             stack=[("뒤판", K.BOARD_T, "board"), ("걸쇠", Z_CH[1] - Z_CH[0], "new"), ("고리2", 2, "ring")], stack_title="C5 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="M5 에 25 mm 멈춤 꼬치를 꽂아요(앞으로 19 mm). 드롭이 쉴 때 얹혀요.",
             old=[star_g, catch_g], sk=[PEG_H], sk_old=[STAR_H, CATCH_H]),
        dict(cap="드롭 팔 끝에 20 mm 꼬치와 폴(무게 혹이 위로), 동전 통에 100원 4개. 드롭을 H5 에 끼워요. 폴 끝은 오른쪽 위 이골, 아래 팔은 M5 위.",
             new=[lev_g, pawl_g], old=[star_g, catch_g], sk_old=[STAR_H, CATCH_H, PEG_H],
             stack=[("뒤판", K.BOARD_T, "board"), ("별 바퀴", Z_ST[1] - Z_STB, "old"), ("고리2", 2, "ring"), ("드롭", 8, "new"), ("고리2", 2, "ring")], stack_title="H5 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="드롭이 M5 에 얹힌 채로 J10 에 15 mm 꼬치를 뒤에서 꽂아요(앞으로 9 mm). 폴 막대 오른쪽 옆에 서서 쉴 때 폴이 조금만 들려요.",
             old=[star_g, catch_g, lev_g, pawl_g], sk=[STOP_H], sk_old=[STAR_H, CATCH_H, PEG_H]),
        dict(cap="O9 에 45 mm 꼬치, 핀 원판(핀과 돋을이 뒤로)을 뒤판까지, 얇은 고리. 손잡이 구멍에 30 mm 꼬치.",
             new=[disc_g], old=[star_g, catch_g, lev_g, pawl_g], sk=[DISC_H], sk_old=[STAR_H, CATCH_H, PEG_H, STOP_H],
             stack=[("뒤판", K.BOARD_T, "board"), ("원판 허브", Z_DP[0] - Z_DH0, "new"), ("원판", Z_DP[1] - Z_DP[0], "new"), ("고리2", 2, "ring")], stack_title="O9 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="손잡이를 시계 방향으로 천천히 돌려요. 드롭이 탁 떨어질 때마다 별 바퀴가 한 칸(36°) 뛰어요.",
             old=[star_g, catch_g, lev_g, pawl_g, disc_g], sk_old=[STAR_H, CATCH_H, PEG_H, STOP_H, DISC_H],
             spin=[(CD[0], CD[1], DISC_R + 6, 120, 60), (S[0], S[1], RO + 6, 250, 214)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 점프 회전 장치 — 만드는 순서", steps,
                        cols=("A", "S"), rows=(1, 15), per_row=4, pw=280,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    """부품을 z 높이에서 잘라, 자리 xy 에서 가장 가까운 살까지 거리(= 구멍 반지름)"""
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def check():
    rows = []
    G = geo()
    rec = cycle2()
    _, bad_sim = cycle()
    main = [r for r in rec if not r["sub"]]
    js = jumps(rec)
    # 1. 자리
    names = [K.name_of(*p) for p in (S, CD, PEG, PC, STOP)]
    d_ms = math.dist(S, M_STAR)
    d_md = math.dist(CD, M_DISC)
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위", all(names),
                      f"별 바퀴·드롭 {STAR_H}, 핀 원판 {DISC_H}, 멈춤 꼬치 {PEG_H}, 걸쇠 {CATCH_H}, 폴 받침 {STOP_H}. 모델 자리에서 별 바퀴 {d_ms:.0f} mm, 원판 {d_md:.0f} mm 옮김(드롭 팔이 핀에 걸리지 않게)"))
    # 2. 한 바퀴에 몇 칸
    sig_gain = main[-1]["sig"] - main[0]["sig"]
    # 쉴 때(드롭이 멈춤 꼬치에 얹힌 때) 별 바퀴 각을 두 바퀴 내내 모아, 이웃한 쉼 사이에 돈 각 = 한 칸
    rec_all, _ = cycle()
    rests = []
    for a, b in jumps(rec_all):
        nxt = next((i for i in range(b, len(rec_all)) if rec_all[i]["lam"] > 0.05), len(rec_all) - 1)
        rests.append(rec_all[nxt - 1]["sig"])
    steps_ = [y - x for x, y in zip(rests, rests[1:])]
    jump_a = [rec[b]["sig"] - rec[a]["sig"] for a, b in js]
    ja = jumps(rec_all)
    back_lift = min(rec_all[a]["sig"] - r0_ for (a, _), r0_ in zip(ja[1:], rests))     # 쉼 ~ 다음에 떨어지기 직전(거꾸로 끌린 각, −)
    ok2 = len(js) == M_PINS and abs(sig_gain - M_PINS * PA) < 0.6 and len(steps_) >= 4 and all(abs(s - PA) < 0.6 for s in steps_)
    rows.append(K.row("핀 원판 한 바퀴에 별 바퀴가 3칸(108°) 뜀(모델 10 : 3)", ok2,
                      f"원판을 두 바퀴 돌려 두 번째 바퀴를 봄: 드롭이 {len(js)}번 떨어지고 별 바퀴가 모두 {sig_gain:.2f}° 돌았어요. "
                      f"쉼과 쉼 사이에 돈 각 {', '.join(f'{s:.2f}°' for s in steps_)}(한 칸 {PA:g}°). 별 바퀴가 한 바퀴 돌려면 원판 {360 / sig_gain:.2f} 바퀴. "
                      f"드롭이 떨어질 때 별 바퀴는 {min(jump_a):.1f}° 뛰고, 드롭이 올라가는 동안 폴에 끌려 걸쇠에 닿을 때까지 {-back_lift:.1f}° 물러나요(걸쇠가 이골에 확실히 떨어지게 둔 틈)" + (f". 흉내 중 문제: {bad_sim[:3]}" if bad_sim else "")))
    ok2b = not bad_sim
    GUIDE["principle"] = PRINCIPLE.format(back=-back_lift, jump=min(jump_a))
    # 3. 드롭: 드는 각·놓는 각·내려앉음
    lam_max = max(r["lam"] for r in main)
    rel = [rec[a]["lam"] for a, b in js]
    land = [rec[b]["lam"] for a, b in js]
    # 내려앉은 때 다음 핀과의 틈
    gaps = []
    for a, b in js:
        psi = rec[b]["psi"]
        lv = _lev_shape(0.0)
        gaps.append(min(lv.distance(circ(PIN_D / 2, p, 32)) for p in pins_xy(psi)))
    dwell = []
    for a, b in js:
        k = b
        while k < len(rec) and rec[k]["lam"] < 0.05:
            k += 1
        dwell.append(rec[b]["psi"] - rec[min(k, len(rec) - 1)]["psi"])
    # 폴이 이끝을 넘는 드롭 각: 드는 동안 폴 끝이 별 바퀴 축에서 가장 멀어진 때
    a1, b1 = js[-1]
    k0 = next(i for i in range(a1, -1, -1) if rec[i]["lam"] < 0.05)
    best = (-1.0, None)
    for r in rec[k0:a1 + 1]:
        Q = q_of(r["lam"])
        tip = (Q[0] + P_L * math.cos(r["beta"] * DEG), Q[1] + P_L * math.sin(r["beta"] * DEG))
        d = math.dist(tip, S)
        if d > best[0]:
            best = (d, r["lam"])
    cross = best[1]
    ok3 = ok2b and min(rel) >= PA + 8 and max(land) < 0.05 and min(gaps) >= 1.0 and cross is not None and lam_max - cross >= 5
    rows.append(K.row("드롭: 핀이 들어 올렸다 끝에서 놓고, 떨어져 멈춤 꼬치에 얹힘", ok3,
                      f"쉴 때 아래 팔 각 {G['a0']:.1f}°(M5 꼬치에 얹힘). 핀이 드롭을 가장 높이 {lam_max:.1f}° 들고, {min(rel):.1f}° 에서 놓아요. "
                      f"떨어진 뒤 {max(land):.2f}°(멈춤 꼬치)에 얹히고, 이때 다음 핀과 {min(gaps):.1f} mm 떨어져 있어요(원판 {min(dwell):.0f}° 동안 쉼). "
                      f"폴은 드롭이 {cross if cross is None else round(cross, 1)}° 올라갔을 때 이끝을 넘어 다음 이골에 떨어져요(가장 높이 든 때까지 {lam_max - (cross or 0):.1f}° 남음)"))
    # 4. 핀이 드롭을 미는 방향(걸리지 않음)
    cmin, n_c = 9.0, 0
    for i in range(1, len(main)):
        r, rp = main[i], main[i - 1]
        if r["lam"] <= rp["lam"] or r["lam"] < 1e-6:
            continue
        lv = _lev_shape(rp["lam"])
        for k, p in enumerate(pins_xy(r["psi"])):
            if lv.distance(Point(*p)) < PIN_D / 2 + 0.3:
                c, _ = nearest_points(lv, Point(*p))
                nv = np.array([c.x - p[0], c.y - p[1]])
                if np.linalg.norm(nv) < 1e-9:
                    continue
                nv /= np.linalg.norm(nv)
                rr = np.array([c.x - S[0], c.y - S[1]])
                vl = np.array([-rr[1], rr[0]]) / np.linalg.norm(rr)
                cmin = min(cmin, float(nv @ vl))
                n_c += 1
    pang = math.degrees(math.acos(max(-1, min(1, cmin))))
    rows.append(K.row("핀이 드롭을 미는 방향이 드롭이 올라가는 쪽(걸려 멈추지 않음)", n_c > 20 and pang <= 60,
                      f"핀이 드롭에 닿은 {n_c} 자세에서, 미는 방향과 드롭이 움직이는 방향 사이 각 최대 {pang:.0f}°(60° 아래면 마찰이 있어도 미끄러져 올라가요)"))
    # 5. 폴: 무게로 얹힘, 미는 힘이 이골로 당겨 들어감
    (_, _), vp = _com("pawl")
    m_p = vp * RHO_PLA * FILL
    tq_g = [_arm("pawl", r["beta"]) for r in main]          # 축에서 무게 중심까지 가로 거리(+ 면 이 쪽으로 돎)
    fr_arm = MU * K.TURN_D / 2                               # 제 무게로 꼬치를 누르는 마찰의 팔 길이
    ratio_p = min(tq_g) / fr_arm
    ok5a = min(tq_g) > 0 and ratio_p >= 10.0
    # 밀 때: 곧은 면(지름 방향)이 폴 끝을 미는 힘이 폴을 어느 쪽으로 돌리는가(+ 바깥, − 이골 쪽)
    sgn, gapd = [], []
    for a, b in js:
        for r in rec[a:b + 1]:
            Q = q_of(r["lam"])
            tip = (Q[0] + P_L * math.cos(r["beta"] * DEG), Q[1] + P_L * math.sin(r["beta"] * DEG))
            phi = math.degrees(math.atan2(tip[1] - S[1], tip[0] - S[0]))
            th = min((FACE0 + PA * k - r["sig"] for k in range(-40, 40)), key=lambda t: abs((phi - t + 180) % 360 - 180))
            n = np.array([-math.sin(th * DEG), math.cos(th * DEG)])          # 면이 폴 끝을 미는 방향(이골 쪽)
            u = np.array([math.cos(th * DEG), math.sin(th * DEG)])
            d_face = float((np.array(tip) - np.array(S)) @ n)                 # 폴 끝 가운데와 면 사이
            if d_face > TIP_R + 0.1 or float((np.array(tip) - np.array(S)) @ u) > RO:
                continue
            gapd.append(d_face)
            c = np.array(tip) - TIP_R * n
            rq = c - np.array(Q)
            sgn.append(float(rq[0] * n[1] - rq[1] * n[0]))
    ok5 = ok5a and len(sgn) > 20 and max(sgn) < 0
    rows.append(K.row("폴: 제 무게로 이에 얹히고, 밀 때는 이골 쪽으로 당겨 들어감", ok5,
                      f"폴 무게 약 {m_p:.1f} g(옆 무게 혹 포함), 무게 중심이 축보다 이 쪽으로 늘 {min(tq_g):.1f}~{max(tq_g):.1f} mm 나가 있어 이 쪽으로 돌아요(드는 동안 모든 자세에서 축 마찰의 {ratio_p:.1f}배, 기준 10배). "
                      f"떨어지며 밀 때 곧은 면이 폴 끝을 미는 {len(sgn)} 자세에서 그 힘이 폴을 이골 쪽으로 돌리는 팔 길이 {-max(sgn) if sgn else 0:.1f}~{-min(sgn) if sgn else 0:.1f} mm(+ 면 이골 쪽, 빠져나가지 않음)"))
    # 6. 거꾸로 못 돎
    blocked, back0 = [], []
    for r in [main[0], max(main, key=lambda x: x["lam"]), min(main, key=lambda x: x["lam"])]:
        c = catch_body(r["gam"])
        d = 0.0
        while d < 10 and c.distance(affinity.rotate(star_outline(), -(r["sig"] - d), origin=S)) > 1e-3:
            d += 0.05
        back0.append(d)
        blocked.append(c.intersection(affinity.rotate(star_outline(), -(r["sig"] - d - 2.0), origin=S)).area)
    (_, _), vc = _com("catch")
    m_c = vc * RHO_PLA * FILL
    tq_c = [_arm("catch", r["gam"]) for r in main]
    ratio_c = min(tq_c) / fr_arm
    gam_ok = min(tq_c) > 0 and ratio_c >= 7.0
    rows.append(K.row("별 바퀴가 거꾸로 못 돎(걸쇠)", min(blocked) > 1.0 and max(back0) < 4.0 and gam_ok and back_lift > -(CATCH_PRE + 1.0),
                      f"드는 중·가장 높을 때·쉴 때, 별 바퀴를 거꾸로 돌려 보면 {max(back0):.1f}° 안에 걸쇠 끝이 곧은 면에 닿고, 거기서 2° 더 돌리면 {min(blocked):.1f} 제곱 mm 겹쳐 막혀요. "
                      f"걸쇠(약 {m_c:.1f} g)도 무게 중심이 축보다 이 쪽으로 {min(tq_c):.1f}~{max(tq_c):.1f} mm 나가 있어 늘 이골에 얹혀요(축 마찰의 {ratio_c:.1f}배 — 걸쇠는 별 바퀴와 C5 사이가 좁아 더 멀리 못 둬요). "
                      f"쉴 때는 폴도 곧은 면에 기대 있어서, 거꾸로 돌리려면 동전 통까지 들어 올려야 해요"))
    # 6b. 쉴 때 넘쳐 돌지 않음(J10 폴 받침): 별 바퀴를 앞으로 더 돌려 보면, 폴이 비탈에 밀려 들려야 하는데 J10 꼬치가 막음
    r0 = _rest_state()
    Qr = q_of(r0["lam"])
    stop_c = circ(K.SKEWER_D / 2, STOP, 64)
    gap_stop = pawl_body(Qr, r0["beta"]).distance(stop_c)
    s_blk, bt = None, r0["beta"]
    for s_ in np.arange(0.0, PA + 0.01, 0.1):
        st_ = star_shape(r0["sig"] + s_)
        while pawl_body(Qr, bt).distance(st_) <= 0.02 and bt < r0["beta"] + 60:
            bt += 0.05
        if pawl_body(Qr, bt).distance(stop_c) <= 0.0:
            s_blk = s_
            break
    ok6b = gap_stop >= 0.4 and s_blk is not None and s_blk <= PA / 2
    rows.append(K.row("쉴 때 별 바퀴가 넘쳐 더 돌지 않음(J10 폴 받침 꼬치)", ok6b,
                      f"드롭이 M5 에 얹혀 쉴 때 폴 막대 옆과 J10 꼬치 사이 {gap_stop:.2f} mm. 떨어지는 힘이 남은 별 바퀴가 앞으로 더 돌면 비탈이 폴 끝을 밀어 올리는데, "
                      + (f"폴이 {bt - r0['beta']:.1f}° 들리면 J10 꼬치에 닿아 별 바퀴가 {s_blk:.1f}° 에서 멈춰요. 반 칸({PA / 2:g}°)보다 덜 넘치니 이를 건너뛰지 않고, 다음에 폴이 밀어 끝낼 때 제자리(한 칸 {PA:g}°)로 맞춰져요. 드롭이 다시 올라가면 폴은 J10 에서 멀어져요"
                         if s_blk is not None else "J10 꼬치가 폴을 막지 못해요")))
    # 7. 돌림힘 견주기
    lv_vol = vol(lever_asm())
    m_lv = lv_vol * RHO_PLA * FILL
    cen_lv = _centroid(lever_asm())
    C = G["C"]
    m_coin = N_COIN * COIN_G
    tmin, tlam = 9e9, 0.0
    for lam in np.arange(0.0, max(rel) + 0.01, 1.0):
        cl = rotp(cen_lv, S, lam)
        cc = rotp(C, S, lam)
        t = (m_lv * (cl[0] - S[0]) + m_coin * (cc[0] - S[0])) * G_ACC
        if t < tmin:
            tmin, tlam = t, lam
    m_st = vol(star_asm()) * RHO_PLA * FILL
    # 걸쇠가 왜 필요한가: 드는 동안 폴이 비탈을 누르는 힘이 별 바퀴를 거꾸로 끄는 돌림힘 ↔ 별 바퀴 축 마찰
    r_mid = (RO + RI) / 2
    slope = math.atan((RO - RI) / (r_mid * (PA - TIP_W) * DEG))
    n_tip = m_p * G_ACC * max(tq_g) / P_L
    t_drag = n_tip * (math.sin(slope) + MU * math.cos(slope)) * r_mid
    t_fric = MU * m_st * G_ACC * K.TURN_D / 2
    GUIDE["simplify"][2] = CATCH_WHY.format(r=t_drag / t_fric)
    # 별 바퀴를 돌리는 데 드는 돌림힘: 꼬치 마찰 + 걸쇠를 들어 올리는 일
    f_st = MU * (m_st * G_ACC + tmin / 30.0) * K.TURN_D / 2
    lift_c = _catch_lift()
    t_c = m_c * G_ACC * lift_c / (PA * DEG)
    t_need = f_st + t_c * 2.0
    ok7 = tmin > 3 * t_need
    rows.append(K.row("드롭이 떨어지는 힘이 별 바퀴를 돌릴 만함(돌림힘 견주기)", ok7,
                      f"드롭(약 {m_lv:.0f} g) + 동전 {N_COIN}개({m_coin:.1f} g)가 별 바퀴 축을 시계 방향으로 돌리는 힘(돌림힘)은 미는 동안 가장 작을 때(드롭 {tlam:.0f}°) {tmin:.1f} N·mm. "
                      f"별 바퀴를 돌리려면 축 마찰 {f_st:.2f} + 걸쇠를 {lift_c:.1f} mm 들어 올리는 몫(한 칸 평균의 2배) {2 * t_c:.2f} = {t_need:.2f} N·mm 이면 돼요. "
                      f"폴은 드롭과 같은 축을 돌아서 드롭의 돌림힘이 그대로 별 바퀴에 가요. {tmin / t_need:.0f}배 넉넉해요"))
    # 8. 손잡이
    t_hand = 0.0
    for i in range(1, len(main)):
        r, rp = main[i], main[i - 1]
        dl = r["lam"] - rp["lam"]
        if dl <= 0:
            continue
        cl = rotp(cen_lv, S, r["lam"])
        cc = rotp(C, S, r["lam"])
        tl = (m_lv * (cl[0] - S[0]) + m_coin * (cc[0] - S[0])) * G_ACC
        t_hand = max(t_hand, tl * dl / DPSI)
    f_hand = t_hand / HANDLE_R / G_ACC
    hz1 = Z_HB0 + HANDLE_LEN
    y_low = CD[1] - HANDLE_R - K.SKEWER_D / 2
    gap_box = Z_DP[0] - Z_BOX1
    gap_lv = Z_HB0 - Z_LV[1]
    # 원판·드롭이 꼬치에서 기울 때(구멍 틈 ÷ 구멍 길이) 가장자리가 앞뒤로 움직이는 거리
    cl_ = K.TURN_D - K.SKEWER_D
    disc_c = circ(DISC_R, CD, 128)
    r_near = min(main, key=lambda r: affinity.rotate(box_outer(), r["lam"], origin=S).distance(disc_c))
    bx_near = affinity.rotate(box_outer(), r_near["lam"], origin=S)
    plan_d = bx_near.distance(disc_c)
    pb, pd = nearest_points(bx_near, disc_c)                  # 위에서 볼 때 가장 가까운 두 점
    tilt_d = cl_ / (Z_DP[1] - Z_DH0) * math.dist(CD, (pd.x, pd.y))
    tilt_l = cl_ / (Z_LV[1] - Z_LV[0]) * math.dist(S, (pb.x, pb.y))
    ok8 = HANDLE_R >= 18 and hz1 <= 60 and y_low - K.BASE_TOP >= 12 and Z_HB0 >= 12 and gap_box >= 1.5 and gap_lv >= 0.5 and hz1 > SK_DISC[1] \
        and (plan_d > 1.0 or gap_box >= tilt_d + tilt_l + 0.5)
    rows.append(K.row("손잡이(핀 원판에): 축에서 18 mm 이상, 가장 앞, 꼬치 끝 60 mm 이내, 손가락 자리", ok8,
                      f"손잡이 꼬치 구멍이 축에서 {HANDLE_R:.0f} mm, 꼬치 {HANDLE_LEN} mm 가 z {Z_HB0:.0f}~{hz1:.0f}(가장 앞, 축 꼬치 끝 {SK_DISC[1]:.0f}). "
                      f"가장 낮을 때 바닥판 위 {y_low - K.BASE_TOP:.0f} mm, 뒤판 앞 {Z_HB0:.0f} mm. 원판 판 뒤와 동전 통 앞 {gap_box:.1f} mm(위에서 보면 드롭을 가장 높이 들 때 둘이 {plan_d:.1f} mm 까지 다가와요. 그 자리에서 구멍 틈만큼 기울면 원판 가장자리 {tilt_d:.1f}·동전 통 {tilt_l:.1f} mm 앞뒤로 움직여도 안 닿아요), 손잡이 돋을과 드롭 앞 {gap_lv:.1f} mm. "
                      f"드롭을 들 때 손잡이를 미는 힘 가장 클 때 약 {f_hand:.0f} g"))
    # 9. 한 주기 입체 겹침
    states = sample_states()
    bad, worst, n = overlaps(states)
    rows.append(K.row(f"한 주기 입체로 움직여 겹침 0({len(states)} 자세: 드는 중·가장 높을 때·놓는 순간·떨어지는 중·내려앉은 때·폴과 걸쇠가 이를 넘는 때)", not bad,
                      "; ".join(bad[:5]) if bad else f"{n}쌍 재어 겹친 부피 최대 {worst:.4f} 세제곱 mm(부품·꼬치·고리·뒤판·바닥판)"))
    # 10. 꼬치가 구멍에 실제로 들어감(부품을 잘라 구멍 크기를 잼)
    hr = {}
    hr["별 바퀴(도는)"] = (_hole_r(star_asm(), 6.0, S), K.TURN_D / 2)
    hr["드롭 축(도는)"] = (_hole_r(lever_asm(), 16.0, S), K.TURN_D / 2)
    hr["드롭 폴 꼬치(꼭 낌)"] = (_hole_r(lever_asm(), 16.0, G["Q0"]), K.FIT_D / 2)
    hr["폴(도는)"] = (_hole_r(pawl_solid((0.0, 0.0), 0.0), 5.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["걸쇠(도는)"] = (_hole_r(catch_solid(0.0), 5.0, PC), K.TURN_D / 2)
    hr["원판 축(도는)"] = (_hole_r(disc_local(), 20.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["손잡이(꼭 낌)"] = (_hole_r(disc_local(), 34.5, pol(HANDLE_R, HANDLE_A)), K.FIT_D / 2)
    ok10 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hr.values())
    rows.append(K.row("꼬치가 구멍에 들어감(부품을 잘라 구멍 크기를 잼)", ok10,
                      ", ".join(f"{k} Ø{2 * a:.2f}" for k, (a, b) in hr.items()) + f" — 꼬치 Ø{K.SKEWER_D:g}"))
    # 11. 앞뒤 쌓기
    zs = [("H5", [(Z_STB, Z_ST[1], "별 바퀴(뒤 돋을 포함)"), (Z_ST[1], Z_ST[1] + 2, "고리"), Z_LV + ("드롭",), (Z_LV[1], Z_LV[1] + 2, "고리")], SK_STAR[1]),
          ("C5", [Z_CH + ("걸쇠(뒤 돋을 포함)",), (Z_CH[1], Z_CH[1] + 2, "고리")], SK_CATCH[1]),
          ("O9", [(Z_DH0, Z_DP[1], "원판"), (Z_DP[1], Z_DP[1] + 2, "고리")], SK_DISC[1])]
    ok11 = True
    txt = []
    for nm, lst, zend in zs:
        ok11 &= abs(lst[0][0]) < 1e-9          # 맨 뒤 부품 돋을이 뒤판 앞면에 닿음(뒤 고리 대신)
        for (a0_, a1_, _), (b0_, b1_, _) in zip(lst, lst[1:]):
            ok11 &= abs(a1_ - b0_) < 1e-9
        ok11 &= zend - lst[-1][1] >= 1.0
        txt.append(f"{nm}: " + " · ".join(f"{c} {a:g}~{b:g}" for a, b, c in lst) + f", 꼬치 끝 {zend:g}")
    ok11 &= Z_PB[0] < Z_ST[1] and Z_PB[1] > Z_ST[0] + 5 and Z_PH[1] <= Z_LV[0] - 0.5 and Z_PH[0] >= 0.5 and Z_CB[1] > Z_ST[0] + 5
    ok11 &= SK_Q[1] >= 0.5 and SK_Q[1] + SK_Q[0] >= Z_LV[1] + 0.5 and Z_PIN0 < Z_LV[1] - 5 and Z_PIN0 > Z_ST[1] + 1 and SK_PEG[1] > Z_LV[0] + 5
    ok11 &= SK_STOP[1] >= Z_PB[1] - 0.5 and SK_STOP[1] <= Z_LV[0] - 2.0
    rows.append(K.row("앞뒤(z) 쌓기: 닿아야 할 것은 같은 높이, 꼬치가 고리 앞으로 나옴", ok11,
                      "; ".join(txt) + f"; 폴 막대 z {Z_PB[0]:g}~{Z_PB[1]:g}·걸쇠 막대 {Z_CB[0]:g}~{Z_CB[1]:g} 가 별 바퀴 {Z_ST[0]:g}~{Z_ST[1]:g} 에 걸침, "
                      f"폴 꼬치 z {SK_Q[1]:g}~{SK_Q[1] + SK_Q[0]:g}(드롭에 {Z_LV[1] - Z_LV[0]:g} mm 꼭 낌), 핀 z {Z_PIN0:g}~{Z_DP[0]:g} 가 드롭 판 {Z_LV[0]:g}~{Z_LV[1]:g} 을 지나고, "
                      f"멈춤 꼬치 끝 {SK_PEG[1]:g} 가 드롭 판을 받치고, 폴 받침 꼬치 끝 {SK_STOP[1]:g} 는 폴 막대 {Z_PB[0]:g}~{Z_PB[1]:g} 를 다 받치되 드롭 판 {Z_LV[0]:g} 보다 뒤예요"))
    # 12. 꼬치 길이·외팔
    over = {s["len"]: s for s in SKEWERS}
    sk_list = [(SK_STAR, -K.BOARD_T), (SK_CATCH, -K.BOARD_T), (SK_PEG, -K.BOARD_T), (SK_STOP, -K.BOARD_T), (SK_DISC, -K.BOARD_T)]
    ok12 = all(s["len"] % 5 == 0 for s in SKEWERS) and all(abs((z1 - z0) - L) < 1e-9 for (L, z1), z0 in sk_list) and max(z1 for (L, z1), z0 in sk_list) <= 60
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판 앞으로 60 mm 이내", ok12,
                      f"H5 30(앞 {SK_STAR[1]:g}), C5 20(앞 {SK_CATCH[1]:g}), M5 25(앞 {SK_PEG[1]:g}), J10 15(앞 {SK_STOP[1]:g}), O9 45(앞 {SK_DISC[1]:g}), 폴 꼬치 20, 손잡이 30(앞 끝 {hz1:g})"))
    # 13. 살 두께
    walls = {}
    walls["별 바퀴"] = K.min_wall(star_plan())
    walls["드롭 판"] = K.min_wall(K.D.man_slice(lever_asm(), 16.0))
    walls["동전 통"] = K.min_wall(K.D.man_slice(lever_asm(), 24.0))
    walls["폴"] = K.min_wall(pawl_local(P_L, True, True))
    walls["걸쇠"] = K.min_wall(pawl_local(G["Lc"]))
    walls["원판"] = K.min_wall(K.D.man_slice(disc_local(), 34.5))
    walls = {k: v for k, v in walls.items() if v is not None}
    wmin = min(walls.values())
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-6, ", ".join(f"{k} {v:.1f}" for k, v in walls.items())))
    # 14. 서포트
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        badf = (nz < -0.72) & (zc > 0.05)
        a = float(ar[badf].sum())
        ok_ov &= a < 40.0
        rep.append(f"{p['file'][4:-4]} {a:.0f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 아래를 보는 가파른 면이 거의 없음)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s <= K.BED - 6 and abs(z) < 1e-6 for _, s, z in sizes), ", ".join(f"{n} {s:.0f}" for n, s, _ in sizes) + " mm"))
    # 15. 동전 통
    lam_hi = lam_max
    up = math.cos((90 + lam_hi) * DEG - 90 * DEG)     # 입구 방향(쉴 때 위)이 가장 기울었을 때 위쪽 성분
    open_w = 2 * (CAV_R - LIP)
    ok15 = 2 * CAV_R >= COIN_D + 0.8 and (Z_CAV1 - Z_CAV0) >= N_COIN * COIN_T + 0.5 and open_w < COIN_D - 2 and up > 0.3
    rows.append(K.row("동전 통: 동전 4개가 들어가고 빠지지 않음", ok15,
                      f"통 안 너비 {2 * CAV_R:.1f}(동전 Ø{COIN_D:g}), 깊이 {Z_CAV1 - Z_CAV0:.1f} mm 에 동전 {N_COIN}개({N_COIN * COIN_T:.1f} mm). 앞 턱 사이 {open_w:.1f} mm 라 앞으로 못 빠져요. "
                      f"드롭이 가장 높이 들려도({lam_hi:.0f}°) 위 입구가 아직 위쪽({up:.2f})을 봐서 동전이 바닥에 머물러요"))
    # 16. 무대 안
    lows = []
    for r in states:
        for nm, m in movers(r):
            lows.append(m.bounding_box()[1])
    lo = min(lows)
    xs = [m.bounding_box()[0] for r in states[:4] for _, m in movers(r)] + [m.bounding_box()[3] for r in states[:4] for _, m in movers(r)]
    rows.append(K.row("무대 안(바닥판 위·뒤판 안)", lo > K.BASE_TOP + 5 and min(xs) > K.BOARD_X[0] and max(xs) < K.BOARD_X[1],
                      f"가장 낮은 부품이 바닥판 위 {lo - K.BASE_TOP:.1f} mm, 가로 {min(xs):.0f} ~ {max(xs):.0f}(뒤판 {K.BOARD_X[0]:.0f} ~ {K.BOARD_X[1]:.0f})"))
    return rows


def _centroid(m):
    tm = K.to_mesh(m)
    c = tm.center_mass
    return (float(c[0]), float(c[1]))


def _catch_lift():
    """별 바퀴가 한 칸 돌 때 걸쇠 무게 중심이 올라가는 높이(mm, 가장 큰 값)"""
    rec = cycle2()
    (cx, cy), _ = _com("catch")
    ys = [PC[1] + cx * math.sin(r["gam"] * DEG) + cy * math.cos(r["gam"] * DEG) for r in rec]
    return max(ys) - min(ys)


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    r0 = _rest_state()
    lam, beta, sig, gam, psi = r0["lam"], r0["beta"], r0["sig"], r0["gam"], r0["psi"]
    Q = q_of(lam)
    coins = coins_solid(lam)
    return dict(
        turn=0,
        view=dict(az=-24, el=16, zoom=1.0),
        steps=[
            dict(text="꼬치를 표대로 잘라요(45 mm 1개, 30 mm 2개, 25 mm 1개, 20 mm 2개, 15 mm 1개). 무대는 똑바로 세워요.", add=[]),
            dict(text="H5 구멍에 30 mm 꼬치를 뒤에서 꼭 끼워 앞으로 24 mm 나오게 해요. 별 바퀴를 가운데 돋을이 뒤판 쪽으로 가게 끼워 뒤판까지 밀고, 별 바퀴 앞에 얇은 고리 1개를 끼워요.",
                 add=[dict(kind="skewer", len=SK_STAR[0], at=STAR_H, solid=_sk(*S, -K.BOARD_T, SK_STAR[1])),
                      dict(kind="print", file="063-star.stl", solid=star_solid(sig)),
                      dict(kind="ring", t=2, solid=_ring(*S, Z_ST[1]))]),
            dict(text="C5 구멍에 20 mm 꼬치를 꽂고 걸쇠를 가운데 돋을이 뒤판 쪽으로 가게 끼운 뒤, 앞에 얇은 고리 1개를 끼워요. 걸쇠 끝이 별 바퀴 왼쪽 위 이골에 얹혀요.",
                 add=[dict(kind="skewer", len=SK_CATCH[0], at=CATCH_H, solid=_sk(*PC, -K.BOARD_T, SK_CATCH[1])),
                      dict(kind="print", file="063-catch.stl", solid=catch_solid(gam)),
                      dict(kind="ring", t=2, solid=_ring(*PC, Z_CH[1]))]),
            dict(text="M5 구멍에 25 mm 꼬치를 꽂아요. 앞으로 19 mm 나와요. 드롭이 쉴 때 이 꼬치에 얹혀요.",
                 add=[dict(kind="skewer", len=SK_PEG[0], at=PEG_H, solid=_sk(*PEG, -K.BOARD_T, SK_PEG[1]))]),
            dict(text="드롭 위 팔 끝 구멍에 20 mm 꼬치를 앞에서 꽂아 드롭 뒷면으로 11 mm 나오게 하고(앞으로는 1 mm) 폴을 무게 혹이 위로 가게 끼워요. 동전 통에 100원 동전 4개를 위로 세워 넣어요. "
                      "드롭 가운데 구멍을 H5 꼬치에 끼워 별 바퀴 앞 고리까지 밀어요. 폴 끝은 별 바퀴 오른쪽 위 이골에, 아래 팔은 M5 꼬치 위에 얹혀요. 앞에 얇은 고리 1개를 끼워요.",
                 add=[dict(kind="print", file="063-drop.stl", solid=lever_solid(lam)),
                      dict(kind="skewer", len=SK_Q[0], at="폴", solid=q_skewer(lam)),
                      dict(kind="print", file="063-pawl.stl", solid=pawl_solid(Q, beta)),
                      dict(kind="ring", t=2, solid=_ring(*S, Z_LV[1]))],
                 extra=[dict(kind="buy", label="100원 동전", n=N_COIN)]),
            dict(text="드롭이 M5 꼬치에 얹힌 채로 J10 구멍에 15 mm 꼬치를 뒤에서 꽂아 앞으로 9 mm 나오게 해요. 이 꼬치(폴 받침)가 폴 막대 오른쪽 옆에 서서, 쉴 때 폴이 많이 들리지 못하게 해요.",
                 add=[dict(kind="skewer", len=SK_STOP[0], at=STOP_H, solid=_sk(*STOP, -K.BOARD_T, SK_STOP[1]))]),
            dict(text="O9 구멍에 45 mm 꼬치를 꽂아요. 핀 원판을 핀과 가운데 돋을이 뒤로 가게 끼워 뒤판까지 밀고, 앞에 얇은 고리 1개를 끼워요.",
                 add=[dict(kind="skewer", len=SK_DISC[0], at=DISC_H, solid=_sk(*CD, -K.BOARD_T, SK_DISC[1])),
                      dict(kind="print", file="063-disc.stl", solid=disc_solid(psi)),
                      dict(kind="ring", t=2, solid=_ring(*CD, Z_DP[1]))]),
            dict(text="30 mm 꼬치를 핀 원판의 손잡이 구멍에 앞에서 꽂아요. 꼬치 뒤끝이 손잡이 돋을 뒷면과 같게 해요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=handle_solid(psi))]),
            dict(text="손잡이를 시계 방향으로 천천히 돌려요. 드롭이 올라갔다 탁 떨어질 때마다 별 바퀴가 한 칸(36°)씩 톡 뛰어요. 원판 한 바퀴에 세 칸이에요.", add=[]),
        ])
