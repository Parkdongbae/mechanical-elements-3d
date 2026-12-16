# 057 내접 기어 이중 구동(유성 기어) (구멍판·출력만으로)
# 위 풀리 하나를 손잡이로 돌리면 고무줄 둘이 고리 기어(안쪽 이)와 태양 기어를 함께 돌려요.
#   열린 고무줄 → 고리 기어 바깥 홈(같은 방향), X 자 고무줄 → 태양 풀리(반대 방향).
# 고리와 태양 사이의 작은 기어(유성)는 두 기어에 함께 물려, 제자리에서 돌면서 팔에 실려 가운데 둘레를 천천히 돌아요.
# 따라 만든 3D 모델: src/mm507/models/m057.ts, 설계표: docs/mm507-sheets/057.md
#
# 모델: 링 48 · 태양 24 · 피니언 12, 모듈 0.035 × 50 = 1.75 mm(여기도 같음), 공전 반지름 31.5 mm.
#       윗 풀리 0.32(16 mm) 두 단, 링 림 0.98(49 mm), 태양 풀리 0.36(18 mm). kR = +0.333, kS = −0.892, kC = −0.075.
# 여기서는 윗 풀리 앞 단(X 자 고무줄)을 크게 해서 팔이 더 빨리(손잡이 6바퀴에 1바퀴) 돌게 했어요:
#   고무줄 가운데 반지름 윗 풀리 뒤 16.5 · 고리 49.5 → kR = 1/3,  윗 풀리 앞 21 · 태양 18 → kS = −7/6,
#   팔(공전) kC = (24·kS + 48·kR)/72 = −1/6, 유성 자전(뒤판 기준) kP = 3kC − 2kS = 11/6.
#
# 꼬치는 돌지 않아요. K6 꼬치에 고리 기어(원판 + 가운데 굴대 한 몸)를 끼우고, 팔·태양은 그 굴대(지름 10)에 끼워 따로 돌아요.
#   (고리 기어는 굴대가 길어야 꼬치 위에서 덜 기울어요: 굴대 21 mm, 헐거움 0.4 mm 면 바깥 테가 앞뒤로 1 mm 안팎)
# X 자 고무줄 홈은 바닥 폭 4.5 mm 로 넓게 해서 두 가닥이 홈 안에서 앞뒤로 비켜 앉아 엇갈리는 곳에서 서로 안 스치게 했어요.
# 유성은 팔의 한 몸 굴대(지름 6)에 끼워요. 굴대와 구멍 사이는 한쪽 0.2 mm.
# 층(뒤판 앞면 = z 0, 앞으로 +):
#   K6:  얇은 고리 0~2 · 고리 기어 2.5~18.5(원판 2.5~5.5, 굴대 2.5~23.5, 바깥 홈 바닥 8~10.5) · 팔 6~10(유성 굴대 10~18)
#        유성 10.5~18 · 태양 기어 10.5~18.5 + 태양 풀리 18.5~27.5(홈 바닥 20~22.5) · 얇은 고리 28~30
#   K14: 두꺼운 고리 0~4 · 윗 풀리 4.5~26.5(뒤 홈 바닥 8~10.5, 앞 홈 바닥 20~22.5) · 손잡이 팔 26.5~30.5 · 기둥 30.5~36.5 · 얇은 고리 31~33
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 57
NAME = "내접 기어 이중 구동 (유성 기어)"
MODEL = "m057"

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_C = K.model_xy(0.0, 1.22)          # 링·태양 공통 중심 (0, 61)
MODEL_T = K.model_xy(0.0, 2.76)          # 윗 풀리 중심 (0, 138)
MODEL_M = 0.035 * K.UNIT                 # 1.75 mm
MODEL_KR, MODEL_KS = 0.33 / 0.9905, -0.33 / 0.37
MODEL_KC = (24 * MODEL_KS + 48 * MODEL_KR) / 72

# ═════════════════ 자리 ═════════════════
HC, HT = "K6", "K14"                     # 기어 묶음 축 · 윗 풀리 축
C = K.hole(HC)                           # (0, 70)
T = K.hole(HT)                           # (0, 150)
CT = T[1] - C[1]                         # 80

# ═════════════════ 기어 ═════════════════
M = 1.75
ZR, ZS, ZP = 48, 24, 12                  # 고리(안쪽 이) · 태양 · 유성
HA, HF = 0.9, 1.35                       # 이끝 높이·이뿌리 깊이(모듈 배): 굴대 헐거움만큼 다가가도 이끝이 이뿌리에 안 닿게
BL = 0.3                                 # 이 두께에서 뺀 틈(기어마다)


def RP(z):
    return z * M / 2


def RA(z):
    return RP(z) + HA * M


def RF(z):
    return RP(z) - HF * M


ORBIT = RP(ZS) + RP(ZP)                  # 31.5 = 고리 피치 42 − 유성 피치 10.5
RT_R = RP(ZR) - HA * M                   # 고리 이끝(안쪽) 40.425
RR_R = RP(ZR) + HF * M                   # 고리 이뿌리 44.3625
PHI0 = -90.0                             # 손잡이 0° 일 때 유성이 맨 아래

# 굴대·구멍
BOSS_D = 10.0                            # 고리 기어 가운데 굴대(팔·태양이 끼어 돎)
BOSS_BORE = BOSS_D + K.TURN_ALLOW        # 10.4
ARB_D = 6.0                              # 팔 끝 유성 굴대
ARB_BORE = ARB_D + K.TURN_ALLOW          # 6.4
PLAY = (K.TURN_D - K.SKEWER_D) / 2       # 꼬치와 도는 구멍 한쪽 0.2
PLAY_B = (BOSS_BORE - BOSS_D) / 2        # 0.2
PLAY_A = (ARB_BORE - ARB_D) / 2          # 0.2

# ═════════════════ 고무줄·풀리 ═════════════════
BAND_D = 2.0                             # 고무줄 굵기
R_TB, R_RB = 15.5, 48.5                  # 열린 고무줄 홈 바닥: 윗 풀리 뒤 단 · 고리 기어 바깥
R_TF, R_SB = 20.0, 17.0                  # X 자 고무줄 홈 바닥: 윗 풀리 앞 단 · 태양 풀리
GROOVE_DEPTH = 3.0
R_OB_T, R_OB_R = R_TB + BAND_D / 2, R_RB + BAND_D / 2      # 16.5, 49.5
R_XB_T, R_XB_S = R_TF + BAND_D / 2, R_SB + BAND_D / 2      # 21, 18
KR = R_OB_T / R_OB_R                     # +1/3 (같은 방향)
KS = -R_XB_T / R_XB_S                    # −7/6 (반대 방향)
KC = (ZS * KS + ZR * KR) / (ZS + ZR)     # −1/6 팔(공전)
KP = KC * (1 + ZS / ZP) - KS * ZS / ZP   # 11/6 유성 자전(뒤판 기준)
BAND_O_NAT = (300.0, 340.0)              # 사는 고무줄 늘이지 않은 둘레(열린 것)
BAND_X_NAT = (240.0, 270.0)              # (X 자)

# ═════════════════ 층(뒤판 앞면에서 앞으로, mm) ═════════════════
RING_T = 2.0
Z_CRB = (0.0, 2.0)                       # K6 뒤 얇은 고리
Z_RG = (2.5, 18.5)                       # 고리 기어 벽(이)
Z_DISC = (2.5, 5.5)                      # 고리 기어 뒷판(원판)
Z_BOSS = (2.5, 23.5)                     # 가운데 굴대
Z_OG = (8.0, 10.5)                       # 열린 고무줄 홈 바닥(고리·윗 풀리 같은 높이)
Z_ARM = (6.0, 10.0)                      # 팔
Z_ARB = (Z_ARM[1], 18.0)                 # 유성 굴대
Z_PIN = (10.5, 18.0)                     # 유성
Z_SG = (10.5, 18.5)                      # 태양 기어
Z_SF = (18.5, 20.0)                      # 태양 풀리 뒤 날개(유성 앞을 덮음)
Z_XG = (20.0, 24.5)                      # X 자 고무줄 홈 바닥(태양·윗 풀리 같은 높이, 두 가닥이 비켜 앉게 넓게)
Z_SUN1 = 29.5                            # 태양 앞면
Z_SB = 24.0                              # 태양 구멍(지름 10.4) 끝 → 깔때기 → 꼬치 구멍
Z_CRF = (30.0, 32.0)                     # K6 앞 얇은 고리
SK_C_LEN = 45
SK_C_Z = (-K.BOARD_T - 2.0, SK_C_LEN - K.BOARD_T - 2.0)    # (−8, 32)

Z_TRB = (0.0, 4.0)                       # K14 뒤 두꺼운 고리
Z_TP0 = 4.5                              # 윗 풀리 뒷면
Z_TP1 = 28.5                             # 윗 풀리 앞면 = 손잡이 팔 뒷면
ARM_T, BOSS_H = 4.0, 6.0
Z_TARM = (Z_TP1, Z_TP1 + ARM_T)          # 26.5~30.5
Z_TBOSS = (Z_TARM[1], Z_TARM[1] + BOSS_H)   # 30.5~36.5
Z_TRF = (33.0, 35.0)                     # K14 앞 얇은 고리
SK_T_LEN = 45
SK_T_Z = (-K.BOARD_T - 2.0, SK_T_LEN - K.BOARD_T - 2.0)    # (−8, 37)
HANDLE_LEN = 30
HANDLE_Z = (Z_TP1, Z_TP1 + HANDLE_LEN)   # 손잡이 꼬치(구멍 바닥에 닿게) 26.5~56.5

# ═════════════════ 평면 치수 ═════════════════
R_RIM = R_RB + GROOVE_DEPTH              # 고리 기어 바깥 51.5
R_DISC = RT_R + 0.6                      # 원판(이 안쪽으로 겹쳐 한 몸)
RING_WIN = (10.0, 37.0)                  # 원판 창
R_SF = 23.5                              # 태양 풀리 뒤 날개
R_SFF = R_SB + GROOVE_DEPTH              # 태양 풀리 앞 날개 20
SUN_WIN = (7.5, 14.8)                    # 태양 창(하나는 막음: 표시)
R_TF_FL = R_TF + GROOVE_DEPTH            # 윗 풀리 앞 날개 23
R_TB_FL = R_TB + GROOVE_DEPTH            # 윗 풀리 뒤 날개 18.5
TOP_WIN = (6.0, 13.3)
ARM_L, ARM_W, PAD_R = 18.0, 10.0, 5.0    # 손잡이 구멍은 축에서 18 mm
A0_ARM = 160.0                           # 손잡이 0° 일 때 팔 방향(모델처럼 왼쪽 위)
CAR_HUB, CAR_W, CAR_PAD = 9.0, 9.0, 6.0  # 팔(유성 받침) 허브·폭·끝 둥근 판
NEEDLE_L = 35.0                          # 팔 반대쪽 바늘 끝(가운데에서)
BOARD_T = K.BOARD_T
TH_VIEW = 0.0                            # 그림에서 손잡이 각


# ═════════════════ 기어 모양(n024·n034 에서 베껴 옴) ═════════════════
@lru_cache(None)
def ext_outline(z):
    """바깥 이 기어(인벌류트 20°). 0번 이 가운데가 +x. 이 두께 = πm/2 − BL, 이끝 높이 0.9m, 이뿌리 1.35m"""
    return K.CM.involute_gear(z, M, s=math.pi * M / 2 - BL, ra=RA(z), rf=RF(z))


@lru_cache(None)
def ring_void():
    """고리 기어 안쪽 빈 모양(같은 인벌류트를 거꾸로). 0번 이 사이 가운데가 +x"""
    rp = RP(ZR)
    return K.CM.involute_gear(ZR, M, s=math.pi * M / 2 + BL, ra=rp + HF * M, rf=rp - HA * M)


@lru_cache(None)
def ring_teeth_plan():
    return Point(0, 0).buffer(R_RIM, 360).difference(ring_void())


def pin_angle(phi, ths):
    """태양(ths)에 물린 유성 각: 유성이 태양 중심에서 phi 쪽(바깥 맞물림, 반대 방향)"""
    return phi + 180.0 + 180.0 / ZP - (ZS / ZP) * (ths - phi)


def ring_angle(phi, thp):
    """유성(thp)에 물린 고리 각: 유성이 고리 중심에서 phi 쪽(안쪽 맞물림, 같은 방향)"""
    return phi + (ZP / ZR) * (thp - phi)


def pose(th):
    """손잡이 각 th(도) → 각 부품 자세(도)와 유성 중심"""
    ths = KS * th
    phi = PHI0 + KC * th
    thp = pin_angle(phi, ths)
    thr = ring_angle(phi, thp)
    p = (C[0] + ORBIT * math.cos(math.radians(phi)), C[1] + ORBIT * math.sin(math.radians(phi)))
    return dict(th=th, top=th, ths=ths, phi=phi, thp=thp, thr=thr, P=p)


R0 = pose(0.0)["thr"]                    # 손잡이 0° 일 때 고리 각


# ═════════════════ 고무줄 길 ═════════════════
def _pt(c, r, a):
    return (c[0] + r * math.cos(math.radians(a)), c[1] + r * math.sin(math.radians(a)))


def open_geom():
    """열린 고무줄: 윗 풀리 뒤 단(위)과 고리 기어 바깥(아래). 접점 방향 a1, a2(도), 감긴 각, 곧은 가닥 길이"""
    g = math.degrees(math.acos((R_OB_T - R_OB_R) / CT))
    a1, a2 = -90.0 + g, -90.0 - g + 360.0          # 24.4°, 155.6°
    wrap_t = a2 - a1
    wrap_r = 360.0 - wrap_t
    tang = math.sqrt(CT ** 2 - (R_OB_R - R_OB_T) ** 2)
    return dict(a1=a1, a2=a2, wrap_t=wrap_t, wrap_r=wrap_r, tang=tang,
                L=2 * tang + math.radians(wrap_t) * R_OB_T + math.radians(wrap_r) * R_OB_R)


def cross_geom():
    """X 자 고무줄: 윗 풀리 앞 단과 태양 풀리"""
    g = math.degrees(math.acos((R_XB_T + R_XB_S) / CT))
    n1, n2 = -90.0 + g, -90.0 - g                 # 윗 풀리 접점 −29.2°, −150.8°
    wrap = 180.0 + 2 * (90.0 - g)                 # 238.3°
    tang = math.sqrt(CT ** 2 - (R_XB_T + R_XB_S) ** 2)
    yx = T[1] - CT * R_XB_T / (R_XB_T + R_XB_S)   # 엇갈리는 곳 높이
    return dict(n1=n1, n2=n2, wrap=wrap, tang=tang, yx=yx,
                L=2 * tang + math.radians(wrap) * (R_XB_T + R_XB_S))


def open_pts(n=48):
    g = open_geom()
    pts = [_pt(T, R_OB_T, g["a1"] + (g["a2"] - g["a1"]) * i / n) for i in range(n + 1)]
    pts += [_pt(C, R_OB_R, g["a2"] + (g["a1"] + 360.0 - g["a2"]) * i / (2 * n)) for i in range(2 * n + 1)]
    pts.append(pts[0])
    return pts


def cross_parts(n=48):
    """X 자 고무줄: [윗 풀리 호, 가닥1, 태양 호, 가닥2] 점 목록"""
    g = cross_geom()
    arc_t = [_pt(T, R_XB_T, g["n1"] + (g["n2"] + 360.0 - g["n1"]) * i / n) for i in range(n + 1)]
    s0, s1 = g["n2"] + 180.0, g["n1"] + 180.0 - 360.0            # 29.2° → −209.2° (시계)
    arc_s = [_pt(C, R_XB_S, s0 + (s1 - s0) * i / n) for i in range(n + 1)]
    return arc_t, [arc_t[-1], arc_s[0]], arc_s, [arc_s[-1], arc_t[0]]


def cross_pts(n=48):
    a, s1, b, s2 = cross_parts(n)
    return a + b + [a[0]]


# ═════════════════ 평면 모양(자기 좌표) ═════════════════
def _windows(r0, r1, n, w, keep=(), rot=0.0, wide=None):
    """r0~r1 고리 모양 창을 바퀴살 n 개(폭 w)로 나눔. keep = 막아 둘 창 번호, wide = (바퀴살 번호, 폭)"""
    sp = []
    for k in range(n):
        ww = wide[1] if wide and k == wide[0] else w
        sp.append(affinity.rotate(box(0, -ww / 2, r1 + 2, ww / 2), rot + 360.0 * k / n, origin=(0, 0)))
    wins = Point(0, 0).buffer(r1, 128).difference(Point(0, 0).buffer(r0, 64)).difference(unary_union(sp))
    wins = wins.buffer(-1.0, join_style=1).buffer(1.0, join_style=1)
    ws = sorted(K.D.polys(wins), key=lambda p: (math.degrees(math.atan2(p.centroid.y, p.centroid.x)) - rot) % 360)
    return unary_union([w_ for i, w_ in enumerate(ws) if i not in keep])


def ring_disc_plan():
    return Point(0, 0).buffer(R_DISC, 256).difference(_windows(*RING_WIN, 5, 6.0)).difference(K.turn_hole())


def ring_boss_plan():
    return Point(0, 0).buffer(BOSS_D / 2, 64).difference(K.turn_hole())


def ring_mark_plan():
    """고리 기어 앞면의 세모 표시(0.0° 쪽이 손잡이 0° 일 때 맨 위로 오게 돌려 둠)"""
    tri = Polygon([(RR_R + 1.0, -2.2), (RR_R + 1.0, 2.2), (R_RIM - 1.2, 0.0)])
    return affinity.rotate(tri, 90.0 - R0, origin=(0, 0))


def sun_win():
    return _windows(*SUN_WIN, 4, 5.0, keep=(0,), rot=0.0)


def sun_front_plan():
    """앞에서 본 태양 풀리(앞 날개)"""
    return Point(0, 0).buffer(R_SFF, 128).difference(sun_win()).difference(K.turn_hole())


def arm_plan():
    """팔(자기 좌표, 유성 쪽 +x): 허브 · 유성 받침 · 반대쪽 바늘"""
    g = unary_union([Point(0, 0).buffer(CAR_HUB, 64), K.stadium((0, 0), (ORBIT, 0), CAR_W), Point(ORBIT, 0).buffer(CAR_PAD, 64),
                     K.stadium((0, 0), (-(NEEDLE_L - 6.0), 0), 6.0),
                     Polygon([(-(NEEDLE_L - 7.0), -4.0), (-(NEEDLE_L - 7.0), 4.0), (-NEEDLE_L, 0.0)])])
    return g.difference(Point(0, 0).buffer(BOSS_BORE / 2, 64))


def arbor_plan():
    return Point(ORBIT, 0).buffer(ARB_D / 2, 64)


def pinion_plan():
    return ext_outline(ZP).difference(Point(0, 0).buffer(ARB_BORE / 2, 64))


def pinion_mark():
    return box(ARB_BORE / 2 + 1.2, -0.7, RF(ZP) - 1.0, 0.7)


def top_win():
    return _windows(*TOP_WIN, 4, 5.0, wide=(0, ARM_W))


def top_arm_plan():
    g = unary_union([K.stadium((0, 0), (ARM_L, 0), ARM_W), Point(ARM_L, 0).buffer(PAD_R, 64)])
    return g.difference(K.turn_hole()).difference(K.fit_hole(ARM_L, 0))


def top_front_plan():
    return Point(0, 0).buffer(R_TF_FL, 128).difference(top_win()).difference(K.turn_hole())


# ═════════════════ 입체(자기 좌표, 앞뒤는 조립 높이) ═════════════════
def rev(pts, seg=180):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def ring_solid(seg=180):
    """도는 몸(원판 + 이 벽 + 바깥 홈)을 한 번에 돌려 만들고, 안쪽 이 사이·원판 창을 빼요.
    둥근 면이 서로 겹치는 곳이 없어서 돌림 조각 수(seg)와 상관없이 물샐틈없어요(원판 위 이 사이 바닥은 막힘)."""
    m = rev([(0.0, Z_RG[0]), (R_RIM, Z_RG[0]), (R_RIM, Z_OG[0]), (R_RB, Z_OG[0]), (R_RB, Z_OG[1]),
             (R_RIM, Z_OG[1] + GROOVE_DEPTH), (R_RIM, Z_RG[1]), (0.0, Z_RG[1])], seg)              # 바깥 홈(위쪽 45° 비탈)
    m = m - K.prism(ring_void(), Z_DISC[1], Z_RG[1] + 1.0)
    m = m - K.prism(_windows(*RING_WIN, 5, 6.0), Z_RG[0] - 1.0, Z_DISC[1] + 1.0)
    m = m + K.prism(Point(0, 0).buffer(BOSS_D / 2, 64), Z_DISC[1] - 0.5, Z_BOSS[1])
    m = m - K.prism(K.turn_hole(), Z_RG[0] - 1.0, Z_BOSS[1] + 1.0)
    m = m - K.prism(ring_mark_plan(), Z_RG[1] - 1.2, Z_RG[1] + 1.0)
    return m


def sun_solid():
    g = K.prism(ext_outline(ZS), Z_SG[0], Z_SG[1] + 0.01)
    pul = rev([(0, Z_SF[0]), (R_SF, Z_SF[0]), (R_SF, Z_SF[1]), (R_SB, Z_XG[0]), (R_SB, Z_XG[1]),
               (R_SFF, Z_XG[1] + GROOVE_DEPTH), (R_SFF, Z_SUN1), (0, Z_SUN1)])
    m = g + pul
    rt = K.TURN_D / 2
    rb = BOSS_BORE / 2
    bore = rev([(0, Z_SG[0] - 1), (rb, Z_SG[0] - 1), (rb, Z_SB), (rt, Z_SB + rb - rt), (rt, Z_SUN1 + 1), (0, Z_SUN1 + 1)], 96)
    m = m - bore - K.prism(sun_win(), Z_SG[0] - 1, Z_SUN1 + 1)
    return m


def carrier_solid():
    return K.prism(arm_plan(), *Z_ARM) + K.prism(arbor_plan(), Z_ARB[0] - 0.01, Z_ARB[1])


def pinion_solid():
    return K.prism(pinion_plan(), *Z_PIN) - K.prism(pinion_mark(), Z_PIN[1] - 1.0, Z_PIN[1] + 1.0)


def top_solid():
    prof = [(0, Z_TP0), (R_TB_FL, Z_TP0), (R_TB_FL, Z_OG[0]), (R_TB, Z_OG[0]), (R_TB, Z_OG[1]),
            (R_TB_FL, Z_OG[1] + GROOVE_DEPTH), (R_TF_FL, Z_XG[0] - 2.0), (R_TF_FL, Z_XG[0]), (R_TF, Z_XG[0]), (R_TF, Z_XG[1]),
            (R_TF_FL, Z_XG[1] + GROOVE_DEPTH), (R_TF_FL, Z_TP1), (0, Z_TP1)]
    m = rev(prof)
    m = m - K.prism(top_win(), Z_TP0 - 1, Z_TP1 + 1) - K.prism(K.turn_hole(), Z_TP0 - 1, Z_TP1 + 1)
    m = m + K.prism(top_arm_plan(), Z_TARM[0] - 0.01, Z_TARM[1])
    boss = Point(ARM_L, 0).buffer(PAD_R, 64).difference(K.fit_hole(ARM_L, 0))
    m = m + K.prism(boss, Z_TBOSS[0] - 0.01, Z_TBOSS[1])
    m = m - K.prism(K.fit_hole(ARM_L, 0), Z_TP1, Z_TBOSS[1] + 1)
    return m


# 뽑는 자세(바닥 z = 0)
def ring_print():
    return ring_solid().translate((0, 0, -Z_RG[0]))


def sun_print():
    return sun_solid().translate((0, 0, -Z_SG[0]))


def carrier_print():
    return carrier_solid().translate((0, 0, -Z_ARM[0]))


def pinion_print():
    return pinion_solid().translate((0, 0, -Z_PIN[0]))


def top_print():
    return top_solid().translate((0, 0, -Z_TP0))


# 조립 자리(뒤판 좌표)
def ring_asm(th=TH_VIEW):
    return ring_solid().rotate((0, 0, pose(th)["thr"])).translate((C[0], C[1], 0))


def sun_asm(th=TH_VIEW):
    return sun_solid().rotate((0, 0, pose(th)["ths"])).translate((C[0], C[1], 0))


def carrier_asm(th=TH_VIEW):
    return carrier_solid().rotate((0, 0, pose(th)["phi"])).translate((C[0], C[1], 0))


def pinion_asm(th=TH_VIEW):
    p = pose(th)
    return pinion_solid().rotate((0, 0, p["thp"])).translate((p["P"][0], p["P"][1], 0))


def top_asm(th=TH_VIEW):
    return top_solid().rotate((0, 0, A0_ARM + th)).translate((T[0], T[1], 0))


def handle_pt(th=TH_VIEW):
    return _pt(T, ARM_L, A0_ARM + th)


def sk_solid(x, y, z0, z1, r=None):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2 if r is None else r, 32), z0, z1)


def ring_k(x, y, z0, t=RING_T):
    return K.prism(Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48)), z0, z0 + t)


def handle_solid(th=TH_VIEW):
    return sk_solid(*handle_pt(th), *HANDLE_Z)


def statics():
    """움직이지 않는 것: 꼬치·고리"""
    return dict(꼬치K6=sk_solid(*C, *SK_C_Z), 꼬치K14=sk_solid(*T, *SK_T_Z),
                K6뒤고리=ring_k(*C, Z_CRB[0]), K6앞고리=ring_k(*C, Z_CRF[0]),
                K14뒤고리=ring_k(*T, Z_TRB[0], 4.0), K14앞고리=ring_k(*T, Z_TRF[0]))


def _tube(pts, r):
    ball = [mf.Manifold.sphere(r, 12).translate(q) for q in pts]
    out = None
    for a, b in zip(ball, ball[1:]):
        h = mf.Manifold.batch_hull([a, b])
        out = h if out is None else out + h
    return out


ZO_BAND = (Z_OG[0] + Z_OG[1]) / 2        # 9.25
ZX_BAND = (Z_XG[0] + Z_XG[1]) / 2        # 21.25
X_LIFT = ((Z_XG[1] - Z_XG[0]) - BAND_D) / 2     # X 자 두 가닥이 넓은 홈 바닥의 앞쪽·뒤쪽 끝에 비켜 앉는 거리(1.25)


def open_band_solid(r=BAND_D / 2):
    return _tube([(x, y, ZO_BAND) for x, y in open_pts(40)], r)


def cross_band_solid(r=BAND_D / 2):
    """X 자 고무줄: 윗 풀리 호에서 뒤에서 앞으로, 태양 호에서 앞에서 뒤로 옮겨 앉아, 곧은 두 가닥이 앞뒤로 비켜 엇갈려요"""
    a, s1, b, s2 = cross_parts(40)
    n = len(a) - 1
    pts = [(x, y, ZX_BAND - X_LIFT + 2 * X_LIFT * i / n) for i, (x, y) in enumerate(a)]
    pts += [(x, y, ZX_BAND + X_LIFT - 2 * X_LIFT * i / n) for i, (x, y) in enumerate(b)]
    pts.append(pts[0])
    return _tube(pts, r)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="057-ring.stl", label=f"고리 기어({ZR}이, 안쪽 이) + 원판 + 가운데 굴대(한 몸)", count=1, make=ring_print,
         pose="원판 쪽을 바닥에 놓고 굴대와 이 벽이 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="057-sun.stl", label=f"태양 기어({ZS}이) + 태양 풀리(한 몸, 창 하나는 막힘)", count=1, make=sun_print,
         pose="기어 쪽 면을 바닥에 놓고 풀리가 위로 오게 뽑아요. 받침 필요 없음(이 사이 위 날개는 3 mm 안팎의 짧은 다리로 뽑혀요)"),
    dict(file="057-carrier.stl", label="팔(유성 굴대 + 바늘, 한 몸)", count=1, make=carrier_print,
         pose="팔 판을 바닥에 놓고 굴대가 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="057-planet.stl", label=f"유성 기어({ZP}이, 앞면에 점 표시)", count=1, make=pinion_print,
         pose="표시 홈이 위로 오게 납작하게 뽑아요. 받침 필요 없음"),
    dict(file="057-top.stl", label="윗 풀리(홈 둘) + 손잡이 팔(한 몸)", count=1, make=top_print,
         pose="뒤쪽 작은 홈 면을 바닥에 놓고 손잡이 기둥이 위로 오게 뽑아요. 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_C_LEN, count=1, use="기어 묶음 축 (뒤로 2 mm, 뒤에 얇은 고리 1개, 앞에 얇은 고리 1개)", at=[HC]),
    dict(len=SK_T_LEN, count=1, use="윗 풀리 축 (뒤로 2 mm, 뒤에 두꺼운 고리 1개, 앞에 얇은 고리 1개)", at=[HT]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(윗 풀리 팔 끝 기둥 구멍에 끝까지 꽂음)", at=[]),
]
RINGS = {2: 3, 4: 1}
BUY = [(f"고무줄 큰 것(굵기 2 mm 안팎 둥근 고무줄, 늘이지 않은 둘레 {BAND_O_NAT[0] / 10:.0f}~{BAND_O_NAT[1] / 10:.0f} cm): 열린 고무줄", "1개(여분 1개)"),
       (f"고무줄 작은 것(굵기 2 mm 안팎, 늘이지 않은 둘레 {BAND_X_NAT[0] / 10:.0f}~{BAND_X_NAT[1] / 10:.0f} cm): X 자 고무줄", "1개(여분 1개)")]

N_CRANK = round(1 / abs(KC))             # 팔 한 바퀴에 손잡이 6바퀴
GUIDE = dict(
    principle=f"손잡이로 위 풀리를 돌리면 고무줄 둘이 아래 기어 묶음을 두 군데에서 돌려요. 그냥 건 고무줄은 고리 기어(안쪽에 이가 난 큰 기어)를 같은 방향으로, "
              f"X 자로 꼬아 건 고무줄은 가운데 태양 기어를 반대 방향으로 돌려요. 두 기어 사이에 물린 작은 기어(유성 기어)는 양쪽에서 서로 반대로 밀려서, "
              f"제자리에서 빙글빙글 돌면서 팔(작은 기어를 실어 나르는 막대)에 실려 가운데 둘레를 천천히 돌아요. 손잡이를 {N_CRANK}바퀴 돌리면 고리 기어는 {N_CRANK * KR:.0f}바퀴, "
              f"태양 기어는 반대로 {abs(N_CRANK * KS):.0f}바퀴, 팔은 태양 기어와 같은 쪽으로 딱 1바퀴 돌아요. 팔이 도는 양은 이의 개수로 셈해요. "
              f"태양 기어는 {abs(N_CRANK * KS):.0f}바퀴 돌았고 이가 {ZS}개라서 이 {abs(N_CRANK * KS) * ZS:.0f}개만큼 움직였어요. 고리 기어는 {N_CRANK * KR:.0f}바퀴 돌았고 이가 {ZR}개라서 이 {N_CRANK * KR * ZR:.0f}개만큼 움직였어요. "
              f"둘이 반대로 도니까 {abs(N_CRANK * KS) * ZS:.0f}에서 {N_CRANK * KR * ZR:.0f}을 빼면 {abs(N_CRANK * KS) * ZS - N_CRANK * KR * ZR:.0f}이고, "
              f"이것을 두 기어의 이 개수의 합 {ZS + ZR}로 나누면 팔이 1바퀴 돈다는 것을 알 수 있어요.",
    steps=[
        f"꼬치를 {SK_C_LEN} mm, {SK_T_LEN} mm, {HANDLE_LEN} mm 1개씩 잘라요. {HC} 구멍에 {SK_C_LEN} mm, {HT} 구멍에 {SK_T_LEN} mm 꼬치를 뒤에서 꽂아 뒤로 2 mm 나오게 해요. "
        f"{HC} 꼬치에는 얇은 고리 1개를, {HT} 꼬치에는 두꺼운 고리 1개를 뒤판 앞면까지 밀어 넣어요.",
        f"고리 기어를 {HC} 꼬치에 끼워 원판이 얇은 고리에 닿게 밀어요. 고리 기어 굴대(원판 가운데에 솟은 굵은 굴대)가 앞을 봐요.",
        "팔의 가운데 구멍을 고리 기어 굴대에 끼워 원판 앞까지 밀어요. 유성 굴대(팔에 달린 작은 굴대)가 앞을 봐요. 유성 기어를 표시 홈이 앞으로 오게 그 굴대에 끼우고, 고리 기어의 이에 물려요.",
        f"태양 기어를 고리 기어 굴대에 끼워 유성 기어와 이를 맞물리며 밀어요. 풀리 쪽이 앞이에요. {HC} 꼬치 앞에 얇은 고리를 끼워요(0.5 mm 띄움).",
        f"윗 풀리를 손잡이 팔이 앞으로 오게 {HT} 꼬치에 끼우고 앞에 얇은 고리를 끼워요. {HANDLE_LEN} mm 꼬치를 손잡이 팔 끝 기둥 구멍에 끝까지 꽂아 손잡이로 써요.",
        "큰 고무줄을 윗 풀리 뒤쪽 작은 홈과 고리 기어 바깥 홈에 그냥(꼬지 않고) 걸어요. 작은 고무줄은 한 번 꼬아 X 자로 만들어 윗 풀리 앞쪽 큰 홈과 태양 풀리 홈에 걸어요. "
        "앞쪽 홈은 바닥이 넓어요. 엇갈리는 두 가닥 가운데 하나는 홈 앞쪽, 다른 하나는 홈 뒤쪽에 앉혀 서로 스치지 않게 해요.",
        f"손잡이를 반시계 방향으로 {N_CRANK}바퀴 천천히 돌리며 세요. 고리 기어 앞면의 세모, 태양 풀리의 막힌 창, 팔의 바늘, 유성 기어의 점이 각각 몇 바퀴 도는지 봐요.",
    ],
    ask=[f"손잡이를 {N_CRANK}바퀴 돌리면 팔은 1바퀴만 돌아요. 고리 기어와 태양 기어가 서로 반대로 도는데 팔은 왜 이렇게 천천히 돌까요? 고무줄 하나를 벗기고 돌리면 어떻게 될까요?",
         "X 자 고무줄을 꼬지 않고 걸면 태양 기어가 고리 기어와 같은 방향으로 돌아요. 그러면 팔은 어느 쪽으로, 얼마나 빨리 돌까요? 잇수 셈으로 미리 맞혀 보고 걸어 봐요."],
    simplify=[
        f"기어 잇수({ZR} : {ZS} : {ZP})와 이 크기(모듈 1.75 mm)는 3D 모델과 같아요. 기어 묶음 축은 모델 자리에서 9 mm 위 {HC} 구멍, 윗 풀리 축은 12 mm 위 {HT} 구멍으로 옮겼어요(두 축 사이 77 mm 에서 80 mm). "
        "고리 기어가 바닥판에 닿지 않게 하려고 올렸어요.",
        f"3D 모델은 윗 풀리 두 단이 같은 크기라서 손잡이 13바퀴에 팔이 1바퀴 돌아요(아주 느려요). 여기서는 윗 풀리 앞 단(X 자 고무줄)을 키워서 "
        f"손잡이 {N_CRANK}바퀴에 팔이 1바퀴 돌게 했어요. 고리 기어와 태양 기어가 반대로 도는 것, 작은 기어가 제자리에서 돌며 가운데 둘레를 도는 것은 같아요.",
        "3D 모델의 바깥 받침 롤러 네 개와 링 뒤 테는 빼고, 고리 기어를 뒤쪽 원판(바퀴살 창이 난 판)과 가운데 굴대에 한 몸으로 뽑아 가운데 꼬치에 걸었어요. "
        "팔과 태양 기어는 그 굴대(지름 10 mm)에 끼워 따로 돌아요. 꼬치는 돌지 않아요.",
        "3D 모델의 띠(평벨트)와 끈 대신 둥근 고무줄 둘을 써요. 고무줄은 홈 속에 얹혀 마찰로 돌려서, 세게 돌리면 조금 미끄러질 수 있어요. 그러면 팔이 도는 양이 셈과 조금 달라져요.",
        "판화와 모델에 없는 팔(유성 받침)은 모델처럼 기어 뒤에 두었어요. 팔 반대쪽에 바늘을 달아 팔이 도는 것이 잘 보이게 했어요. 유성 기어는 팔과 한 몸인 굴대(지름 6 mm)에 끼워 돌아요.",
        f"출력 오차와 굴대 헐거움(한쪽 0.2 mm)에도 이가 걸리지 않게, 이끝(이의 맨 끝)을 조금 낮추고(모듈의 {HA:g}배) 이뿌리(이 사이 바닥)를 조금 깊게({HF:g}배) 했고, 이 두께를 기어마다 {BL} mm 깎았어요.",
        "판화의 크랭크 손잡이는 윗 풀리 앞 팔에 꽂은 꼬치 손잡이로 만들었어요. 방향을 보는 화살표와 이름표 대신 고리 기어의 세모, 태양 풀리의 막힌 창, 팔 바늘, 유성 기어의 점을 달았어요.",
    ],
    note="모두 받침 없이 뽑혀요. 기어 셋은 같은 프린터·같은 설정으로 뽑고 채움 20% 이상, 벽 3겹 이상을 권해요. 이가 빡빡하면 이 옆면을, 굴대가 빡빡하면 굴대를 사포로 살짝 문질러요. "
         "고무줄이 헛돌면 한 치수 작은 고무줄로 바꿔요. 너무 팽팽하면 꼬치가 휘니 둘레 표를 지켜요. X 자 고무줄의 두 가닥이 엇갈리는 곳에서 스치면 한 가닥을 홈 앞쪽으로 밀어 비켜 앉혀요. 고무줄이 홈에서 벗겨지면 다시 걸어요.",
)


# ═════════════════ 평면(그림·검사, 뒤판 좌표) ═════════════════
def _place(g, deg, c):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), c[0], c[1])


def gears_at(th, d_ring=0.0, d_sun=0.0, d_pin=0.0, sh_p=(0.0, 0.0), sh_s=(0.0, 0.0)):
    p = pose(th)
    pc = (p["P"][0] + sh_p[0], p["P"][1] + sh_p[1])
    sg = _place(ext_outline(ZS), p["ths"] + d_sun, (C[0] + sh_s[0], C[1] + sh_s[1]))
    pg = _place(ext_outline(ZP), p["thp"] + d_pin, pc)
    rg = _place(ring_teeth_plan(), p["thr"] + d_ring, C).intersection(Point(pc).buffer(RA(ZP) + 4.0, 64))
    return sg, pg, rg


def ring_front(th=TH_VIEW):
    p = pose(th)
    return _place(Point(0, 0).buffer(R_RIM, 256).difference(Point(0, 0).buffer(RR_R + 0.01, 256)).union(ring_teeth_plan()), p["thr"], C)


def ring_disc_front(th=TH_VIEW):
    return _place(ring_disc_plan(), pose(th)["thr"], C)


def ring_mark_front(th=TH_VIEW):
    return _place(ring_mark_plan(), pose(th)["thr"], C)


def sun_front(th=TH_VIEW):
    p = pose(th)
    g = Point(0, 0).buffer(R_SF, 128).difference(sun_win()).difference(K.turn_hole())
    return _place(g, p["ths"], C)


def sun_front2(th=TH_VIEW):
    return _place(sun_front_plan(), pose(th)["ths"], C)


def carrier_front(th=TH_VIEW):
    return _place(unary_union([arm_plan(), arbor_plan()]), pose(th)["phi"], C)


def pinion_front(th=TH_VIEW):
    p = pose(th)
    return _place(pinion_plan(), p["thp"], p["P"])


def pinion_mark_front(th=TH_VIEW):
    p = pose(th)
    return _place(pinion_mark(), p["thp"], p["P"])


def top_front(th=TH_VIEW):
    return _place(top_front_plan(), A0_ARM + th, T)


def top_arm_front(th=TH_VIEW):
    g = unary_union([top_arm_plan(), Point(ARM_L, 0).buffer(PAD_R, 64).difference(K.fit_hole(ARM_L, 0))])
    return _place(g, A0_ARM + th, T)


def band_line(pts, w=BAND_D):
    return LineString(pts).buffer(w / 2, 8)


# ═════════════════ 그림 ═════════════════
def _sec(prof, cy, z_off=0.0):
    """도는 부품의 자름면(가로 = 앞뒤, 세로 = 위아래): (반지름, 앞뒤) 윤곽을 축 위아래로"""
    up = Polygon([(z, cy + r) for r, z in prof])
    dn = Polygon([(z, cy - r) for r, z in prof])
    return unary_union([up.buffer(0), dn.buffer(0)])


def _annulus_sec(r0, r1, z0, z1, cy):
    return unary_union([box(z0, cy + r0, z1, cy + r1), box(z0, cy - r1, z1, cy - r0)])


def side_shapes():
    """옆모습(가운데 세로줄을 자른 모습, 손잡이 0°). 가로 = 뒤판 앞면에서 앞으로, 세로 = 높이"""
    cy, ty = C[1], T[1]
    rt, rb = K.TURN_D / 2, BOSS_BORE / 2
    out = dict()
    out["ring"] = unary_union([
        _sec([(RT_R, Z_RG[0]), (R_RIM, Z_RG[0]), (R_RIM, Z_OG[0]), (R_RB, Z_OG[0]), (R_RB, Z_OG[1]), (R_RIM, Z_OG[1] + GROOVE_DEPTH),
              (R_RIM, Z_RG[1]), (RT_R, Z_RG[1])], cy),
        _annulus_sec(rt, R_DISC, *Z_DISC, cy), _annulus_sec(rt, BOSS_D / 2, *Z_BOSS, cy)])
    p = pose(TH_VIEW)
    py = p["P"][1]
    out["carrier"] = unary_union([box(Z_ARM[0], py - CAR_PAD, Z_ARM[1], cy - rb), box(Z_ARM[0], cy + rb, Z_ARM[1], cy + NEEDLE_L),
                                  box(Z_ARB[0] - 0.01, py - ARB_D / 2, Z_ARB[1], py + ARB_D / 2)])
    out["pinion"] = _annulus_sec(ARB_BORE / 2, RA(ZP), *Z_PIN, py)
    out["sun"] = unary_union([_annulus_sec(rb, RA(ZS), Z_SG[0], Z_SB, cy), _annulus_sec(rt, RA(ZS), Z_SB, Z_SG[1], cy),
                              _sec([(rt, Z_SF[0]), (R_SF, Z_SF[0]), (R_SF, Z_SF[1]), (R_SB, Z_XG[0]), (R_SB, Z_XG[1]),
                                    (R_SFF, Z_XG[1] + GROOVE_DEPTH), (R_SFF, Z_SUN1), (rt, Z_SUN1)], cy)]).difference(
        Polygon([(Z_SB, cy + rb), (Z_SB + rb - rt, cy + rt), (Z_SB + rb - rt, cy - rt), (Z_SB, cy - rb)]))
    out["top"] = unary_union([_sec([(rt, Z_TP0), (R_TB_FL, Z_TP0), (R_TB_FL, Z_OG[0]), (R_TB, Z_OG[0]), (R_TB, Z_OG[1]),
                                    (R_TB_FL, Z_OG[1] + GROOVE_DEPTH), (R_TF_FL, Z_XG[0] - 2.0), (R_TF_FL, Z_XG[0]), (R_TF, Z_XG[0]),
                                    (R_TF, Z_XG[1]), (R_TF_FL, Z_XG[1] + GROOVE_DEPTH), (R_TF_FL, Z_TP1), (rt, Z_TP1)], ty),
                              box(Z_TARM[0], ty + rt, Z_TARM[1], ty + ARM_L + PAD_R), box(Z_TARM[0], ty - ARM_W / 2, Z_TARM[1], ty - rt),
                              box(Z_TBOSS[0], ty + ARM_L - PAD_R, Z_TBOSS[1], ty + ARM_L + PAD_R)]).difference(
        box(Z_TP1, ty + ARM_L - K.FIT_D / 2, Z_TBOSS[1] + 1, ty + ARM_L + K.FIT_D / 2))
    out["sk"] = unary_union([box(SK_C_Z[0], cy - K.SKEWER_D / 2, SK_C_Z[1], cy + K.SKEWER_D / 2),
                             box(SK_T_Z[0], ty - K.SKEWER_D / 2, SK_T_Z[1], ty + K.SKEWER_D / 2),
                             box(HANDLE_Z[0], ty + ARM_L - K.SKEWER_D / 2, HANDLE_Z[1], ty + ARM_L + K.SKEWER_D / 2)])
    out["rings"] = unary_union([_annulus_sec(K.RING_D / 2, K.RING_OD / 2, *Z_CRB, cy), _annulus_sec(K.RING_D / 2, K.RING_OD / 2, *Z_CRF, cy),
                                _annulus_sec(K.RING_D / 2, K.RING_OD / 2, *Z_TRB, ty), _annulus_sec(K.RING_D / 2, K.RING_OD / 2, *Z_TRF, ty)])
    out["bands"] = unary_union([Point(ZO_BAND, ty + R_OB_T).buffer(BAND_D / 2, 16), Point(ZO_BAND, cy - R_OB_R).buffer(BAND_D / 2, 16),
                                Point(ZX_BAND, ty + R_XB_T).buffer(BAND_D / 2, 16), Point(ZX_BAND, cy - R_XB_S).buffer(BAND_D / 2, 16)])
    return out


def draw_assembly():
    th = TH_VIEW
    p = pose(th)
    f = K.Fig(1160, 1000)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)과 옆모습", "h", "start", px=True)
    sc = 3.4
    top_y = 200.0
    f.at(40 + 68 * sc, 50 + top_y * sc, sc)
    f.board(cols=("E", "Q"), rows=None)
    # 뒤에서 앞으로 차례대로
    f.path(ring_disc_front(th), "#fde7c7", "#b45309", 0.8, 0.9)
    f.printed(carrier_front(th), 1.0, "hp2", 1.0)
    f.printed(ring_front(th), 0.92)
    f.path(ring_mark_front(th), "#7c2d12", "none", 0)
    f.polyline(open_pts(), "#7c3aed", 2.2)
    f.printed(pinion_front(th), 0.95)
    f.path(pinion_mark_front(th), "#7c2d12", "none", 0)
    f.printed(sun_front(th), 0.75)
    f.printed(sun_front2(th), 0.95)
    f.path(Point(*C).buffer(R_SB, 96), "none", "#9a3412", 0.7, 1.0, dash="2 2")
    f.printed(top_front(th), 0.92)
    f.path(Point(*T).buffer(R_TB, 96), "none", "#9a3412", 0.7, 1.0, dash="2 2")
    f.path(Point(*T).buffer(R_TF, 96), "none", "#9a3412", 0.7, 1.0, dash="2 2")
    f.polyline(cross_pts(), "#0f766e", 2.0)
    f.printed(top_arm_front(th), 1.0, "hp2", 1.0)
    hx, hy = handle_pt(th)
    f.path(Point(hx, hy).buffer(K.SKEWER_D / 2, 24), "#c8a165", "#6b4f2a", 1.0)
    for c in (C, T):
        f.path(Point(*c).buffer(K.RING_OD / 2, 48).difference(Point(*c).buffer(K.RING_D / 2, 48)), "#ccfbf1", "#0f766e", 0.8)
    f.skewer_end(*C, HC, dy=-9.0)
    f.skewer_end(*T, HT, dy=-9.0)
    # 도는 방향
    f.arc_arrow(*T, R_TF_FL + 4.0, -45, -5)
    f.arc_arrow(*C, R_RIM + 4.0, -150, -110)
    f.arc_arrow(*C, R_SF + 2.5, 205, 165)
    # 이름표(오른쪽)
    og = open_geom()
    lt, lc = _pt(T, R_OB_T, og["a2"]), _pt(C, R_OB_R, og["a2"])
    xr = 64
    f.text(xr + 1, 190, "(손잡이 1바퀴 동안)", "s", "start")
    f.label(hx, hy, -24, 190, f"손잡이 꼬치 {HANDLE_LEN} mm", "end")
    f.label(T[0] + 11, T[1] - 12, xr, 176, "윗 풀리(반시계 1바퀴)", "start")
    f.label(T[0] + R_TF - 1, T[1] + 6, xr, 163, "앞 큰 홈: X 자 고무줄", "start")
    f.label((lt[0] + lc[0]) / 2, (lt[1] + lc[1]) / 2, xr, 148, "열린 고무줄(뒤 작은 홈과 고리 바깥 홈)", "start")
    f.label(0, cross_geom()["yx"], xr, 134, "X 자로 엇갈려요", "start")
    mk = ring_mark_front(th).centroid
    f.label(mk.x, mk.y, xr, 120, "고리 기어의 세모 표시", "start")
    f.label(C[0] + 47, C[1] + 10, xr, 106, f"고리 기어 {ZR}이(반시계 1/3바퀴)", "start")
    nd = _pt(C, NEEDLE_L - 4, p["phi"] + 180)
    f.label(nd[0] + 1, nd[1], xr, 92, "팔의 바늘(시계 1/6바퀴, 팔이 유성을 받쳐요)", "start")
    bw = _pt(C, (SUN_WIN[0] + SUN_WIN[1]) / 2, p["ths"] + 45.0)
    f.label(*bw, xr, 78, "태양 풀리의 막힌 창(표시)", "start")
    sp = _pt(C, R_SFF + 1.5, p["ths"] - 20.0)
    f.label(*sp, xr, 64, f"태양 기어 {ZS}이 + 풀리(시계 7/6바퀴)", "start")
    f.label(p["P"][0] + 5, p["P"][1] - 5, xr, 36, f"유성 기어 {ZP}이(점 표시, 반시계 11/6바퀴)", "start")
    base = 50 + (top_y - K.BASE_TOP) * sc + 30
    f.text(20, base, "주황 빗금 = 출력 부품(연한 것은 뒤쪽), 보라 = 열린 고무줄, 청록 = X 자 고무줄, 갈색 원 = 꼬치, 파란 글자 = 꽂는 구멍 이름, 점선 = 홈 바닥.", "s", "start", px=True)
    f.text(20, base + 18, f"손잡이 {N_CRANK}바퀴: 고리 기어 {N_CRANK * KR:.0f}바퀴(같은 쪽), 태양 기어 {abs(N_CRANK * KS):.0f}바퀴(반대쪽), 팔 1바퀴(태양 쪽), "
           f"유성 기어 {N_CRANK * KP:.0f}바퀴(손잡이 쪽, 뒤판에 대고 세어요).", "s", "start", px=True)
    # 옆모습
    ox = 840
    f.text(ox - 40, 72, "옆모습(가운데를 자른 모습, 왼쪽이 뒤판)", "t", "start", px=True)
    f.at(ox, 50 + top_y * sc, sc)
    s = side_shapes()
    f.path(box(-BOARD_T, K.BASE_TOP, 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(s["sk"], "#d9b47a", "#6b4f2a", 0.8)
    f.path(s["rings"], "#ccfbf1", "#0f766e", 0.8)
    f.printed(s["ring"], 0.6)
    f.printed(s["carrier"], 0.9, "hp2", 1.0)
    f.printed(s["pinion"], 0.9)
    f.printed(s["sun"], 0.9)
    f.printed(s["top"], 0.9)
    f.path(s["bands"], "#7c3aed", "#4c1d95", 0.6)
    f.text(-BOARD_T / 2, K.BASE_TOP - 6, "뒤판", "s")
    sx = 62
    f.label(Z_RG[1] - 2, C[1] + R_RIM - 2, sx, C[1] + 54, "고리 기어", "start")
    f.label((Z_ARM[0] + Z_ARM[1]) / 2, C[1] + 30, sx, C[1] + 40, "팔(바늘 쪽)", "start")
    f.label(Z_SUN1 - 1, C[1] + 16, sx, C[1] + 26, "태양 기어 + 풀리", "start")
    f.label(Z_CRF[1], C[1] + 4, sx, C[1] + 12, "얇은 고리", "start")
    f.label(ZX_BAND, C[1] - R_XB_S, sx, C[1] - R_XB_S + 8, "X 자 고무줄", "start")
    f.label(Z_ARB[1] - 3, p["P"][1] + 1, sx, p["P"][1] + 6, "유성 굴대", "start")
    f.label(Z_PIN[1] - 2, p["P"][1] - 7, sx, p["P"][1] - 6, "유성 기어", "start")
    f.label(ZO_BAND, C[1] - R_OB_R, sx, C[1] - R_OB_R - 6, "열린 고무줄", "start")
    f.label(HANDLE_Z[1] - 4, T[1] + ARM_L, sx, T[1] + 34, "손잡이 꼬치", "start")
    f.label(Z_TP1 - 3, T[1] - 14, sx, T[1] - 10, "윗 풀리", "start")
    f.text(sx + 1, T[1] - 18, "(팔은 위로 돌려 그림)", "s", "start")
    f.h = base + 40
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1020, 1000)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 5개와 꼬치 자르기 표", "h", "start", px=True)
    # ① 고리 기어
    s1 = 2.2
    c1 = (150, 200)
    f.at(*c1, s1)
    f.text(c1[0], 62, f"① 고리 기어 {ZR}이 + 원판 + 굴대 (한 몸)", "t", px=True)
    f.path(ring_disc_plan(), "#fde7c7", "#b45309", 0.8)
    f.printed(Point(0, 0).buffer(R_RIM, 256).difference(Point(0, 0).buffer(RR_R + 0.01, 256)).union(ring_teeth_plan()), 0.95)
    f.printed(ring_boss_plan(), 1.0, "hp2", 1.0)
    f.path(affinity.rotate(ring_mark_plan(), R0 - 90.0, origin=(0, 0)), "#7c2d12", "none", 0)
    f.dimension(-R_RIM, -R_RIM - 4, R_RIM, -R_RIM - 4, f"바깥 지름 {2 * R_RIM:g}", (0, 14))
    f.text(c1[0], c1[1] + s1 * R_RIM + 46, f"두께 {Z_RG[1] - Z_RG[0]:g}, 굴대 지름 {BOSS_D:g} 높이 {Z_BOSS[1] - Z_BOSS[0]:g}", "s", px=True)
    f.text(c1[0], c1[1] + s1 * R_RIM + 62, f"바깥 홈 바닥 지름 {2 * R_RB:g}, 깊이 {GROOVE_DEPTH:g}, 이끝(안) 지름 {2 * RT_R:.1f}", "s", px=True)
    # ② 태양
    s2 = 3.0
    c2 = (420, 175)
    f.at(*c2, s2)
    f.text(c2[0], 62, f"② 태양 기어 {ZS}이 + 풀리 (한 몸)", "t", px=True)
    f.printed(Point(0, 0).buffer(R_SF, 128).difference(sun_win()).difference(K.turn_hole()), 0.6)
    f.printed(sun_front_plan(), 0.95)
    f.path(Point(0, 0).buffer(R_SB, 96), "none", "#9a3412", 0.7, 1.0, dash="2 2")
    f.dimension(-R_SF, -R_SF - 4, R_SF, -R_SF - 4, f"날개 지름 {2 * R_SF:g}", (0, 14))
    f.label(-11, 6, -R_SF - 2, R_SF + 6, "막힌 창(표시)", "end")
    f.text(c2[0], c2[1] + s2 * R_SF + 46, f"기어 이끝 지름 {2 * RA(ZS):.2f}, 홈 바닥 지름 {2 * R_SB:g}", "s", px=True)
    f.path(Point(0, 0).buffer(BOSS_BORE / 2, 48), "none", "#7c2d12", 0.8, 1.0, dash="2 2")
    f.text(c2[0], c2[1] + s2 * R_SF + 62, f"뒤에서 굴대 구멍 지름 {BOSS_BORE:g}(깊이 {Z_SB - Z_SG[0]:g})", "s", px=True)
    # ③ 팔
    s3 = 3.0
    c3 = (700, 175)
    f.at(*c3, s3)
    f.text(c3[0] + 10, 62, "③ 팔 (유성 굴대 + 바늘)", "t", px=True)
    f.printed(arm_plan(), 0.95, "hp2", 1.0)
    f.path(arbor_plan(), "#fde7c7", "#b45309", 1.0)
    f.dimension(0, -CAR_PAD - 4, ORBIT, -CAR_PAD - 4, f"{ORBIT:g}", (0, 14))
    f.text(c3[0] + 10, c3[1] + 70, f"굴대 지름 {ARB_D:g} 높이 {Z_ARB[1] - Z_ARB[0]:g}, 판 두께 {Z_ARM[1] - Z_ARM[0]:g}", "s", px=True)
    f.text(c3[0] + 10, c3[1] + 86, f"가운데 구멍 지름 {BOSS_BORE:g}, 바늘 끝까지 {NEEDLE_L:g}", "s", px=True)
    # ④ 유성
    s4 = 5.0
    c4 = (900, 175)
    f.at(*c4, s4)
    f.text(c4[0], 62, f"④ 유성 기어 {ZP}이", "t", px=True)
    f.printed(pinion_plan(), 0.95)
    f.path(pinion_mark(), "#7c2d12", "none", 0)
    f.path(Point(0, 0).buffer(RP(ZP), 96), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.text(c4[0], c4[1] + s4 * RA(ZP) + 24, f"이끝 지름 {2 * RA(ZP):.2f}", "s", px=True)
    f.text(c4[0], c4[1] + s4 * RA(ZP) + 40, f"구멍 지름 {ARB_BORE:g}, 두께 {Z_PIN[1] - Z_PIN[0]:g}", "s", px=True)
    f.text(c4[0], c4[1] + s4 * RA(ZP) + 56, "앞면 홈 = 점 표시", "s", px=True)
    # ⑤ 윗 풀리
    s5 = 3.0
    c5 = (150, 500)
    f.at(*c5, s5)
    f.text(c5[0] + 30, 414, "⑤ 윗 풀리 + 손잡이 팔 (한 몸)", "t", px=True)
    f.printed(top_front_plan(), 0.95)
    f.printed(affinity.rotate(unary_union([top_arm_plan(), Point(ARM_L, 0).buffer(PAD_R, 64).difference(K.fit_hole(ARM_L, 0))]), 0, origin=(0, 0)), 1.0, "hp2", 1.0)
    f.path(Point(0, 0).buffer(R_TB, 96), "none", "#9a3412", 0.7, 1.0, dash="2 2")
    f.path(Point(0, 0).buffer(R_TF, 96), "none", "#9a3412", 0.7, 1.0, dash="2 2")
    f.dimension(0, -R_TF_FL - 4, ARM_L, -R_TF_FL - 4, f"손잡이 구멍까지 {ARM_L:g}", (0, 14))
    f.text(c5[0] + 30, c5[1] + s5 * R_TF_FL + 46, f"홈 바닥 지름 뒤 {2 * R_TB:g}, 앞 {2 * R_TF:g}", "s", px=True)
    # 자름면 셋(가로 = 높이, 왼쪽 아래가 바닥)
    f.text(330, 470, "자른 모습(아래가 뽑을 때 바닥, 왼쪽이 축)", "t", "start", px=True)
    sv = 3.2
    secs = [("고리 기어", [(K.TURN_D / 2, Z_RG[0]), (R_RIM, Z_RG[0]), (R_RIM, Z_OG[0]), (R_RB, Z_OG[0]), (R_RB, Z_OG[1]),
                         (R_RIM, Z_OG[1] + GROOVE_DEPTH), (R_RIM, Z_RG[1]), (RT_R, Z_RG[1]), (RT_R, Z_DISC[1]), (BOSS_D / 2, Z_DISC[1]),
                         (BOSS_D / 2, Z_BOSS[1]), (K.TURN_D / 2, Z_BOSS[1])], Z_RG[0], 330),
            ("태양", [(BOSS_BORE / 2, Z_SG[0]), (RA(ZS), Z_SG[0]), (RA(ZS), Z_SF[0]), (R_SF, Z_SF[0]), (R_SF, Z_SF[1]), (R_SB, Z_XG[0]),
                     (R_SB, Z_XG[1]), (R_SFF, Z_XG[1] + GROOVE_DEPTH), (R_SFF, Z_SUN1), (K.TURN_D / 2, Z_SUN1),
                     (K.TURN_D / 2, Z_SB + BOSS_BORE / 2 - K.TURN_D / 2), (BOSS_BORE / 2, Z_SB)], Z_SG[0], 530),
            ("윗 풀리", [(K.TURN_D / 2, Z_TP0), (R_TB_FL, Z_TP0), (R_TB_FL, Z_OG[0]), (R_TB, Z_OG[0]), (R_TB, Z_OG[1]),
                        (R_TB_FL, Z_OG[1] + GROOVE_DEPTH), (R_TF_FL, Z_XG[0] - 2.0), (R_TF_FL, Z_XG[0]), (R_TF, Z_XG[0]), (R_TF, Z_XG[1]),
                        (R_TF_FL, Z_XG[1] + GROOVE_DEPTH), (R_TF_FL, Z_TP1), (K.TURN_D / 2, Z_TP1)], Z_TP0, 720)]
    for nm, prof, z0, x0 in secs:
        f.at(x0, 600, sv)
        poly = Polygon([(r, z - z0) for r, z in prof])
        f.printed(poly, 0.95)
        f.line(0, -2, 0, 32, "dim")
        h = max(z for _, z in prof) - z0
        f.text(x0 + sv * 25, 600 + 22, f"{nm} (높이 {h:g})", "s", px=True)
    f.text(330, 650, "홈 아래쪽은 곧고 위쪽은 45° 비탈이라 받침 없이 뽑혀요. 고무줄은 홈 바닥에 얹혀요.", "s", "start", px=True)
    # 표
    x0, y0 = 40, 720
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f"  ({', '.join(sk['at'])} 구멍)" if sk["at"] else "  (팔 끝 기둥 구멍)"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 36 * len(SKEWERS) + 6
    f.text(x0, yy, f"멈춤 고리(공용): 얇은 것(2 mm) {RINGS[2]}개, 두꺼운 것(4 mm) {RINGS[4]}개", "t", "start", px=True)
    og, xg = open_geom(), cross_geom()
    f.text(x0, yy + 24, f"고무줄 2개: 열린 것 늘이지 않은 둘레 {BAND_O_NAT[0] / 10:.0f}~{BAND_O_NAT[1] / 10:.0f} cm(걸면 {og['L'] / 10:.1f} cm), "
           f"X 자 {BAND_X_NAT[0] / 10:.0f}~{BAND_X_NAT[1] / 10:.0f} cm(걸면 {xg['L'] / 10:.1f} cm)", "t", "start", px=True)
    f.text(x0, yy + 46, f"모두 256 mm 출력판 안에 들어가요(가장 큰 것: 고리 기어 지름 {2 * R_RIM:g} mm).", "s", "start", px=True)
    f.h = yy + 70
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    th = TH_VIEW
    ring = unary_union([ring_front(th), ring_disc_front(th)])
    car = carrier_front(th)
    pin = pinion_front(th)
    sun = sun_front(th)
    top = unary_union([top_front(th), top_arm_front(th)])
    hd = Point(*handle_pt(th)).buffer(K.SKEWER_D / 2 + 0.4, 24)
    rc = Point(*C).buffer(K.RING_OD / 2, 32).difference(Point(*C).buffer(K.RING_D / 2, 32))
    rt = Point(*T).buffer(K.RING_OD / 2, 32).difference(Point(*T).buffer(K.RING_D / 2, 32))
    ob = band_line(open_pts())
    xb = band_line(cross_pts())
    ax = [("뒤판", BOARD_T, "board")]
    steps = [
        dict(cap=f"{HC} 에 {SK_C_LEN} mm, {HT} 에 {SK_T_LEN} mm 꼬치를 뒤에서 꽂아요(뒤로 2 mm). {HC} 에 얇은 고리, {HT} 에 두꺼운 고리를 끼워요.",
             new=[rc, rt], sk=[HC, HT], stack=ax + [("고리 2", 2, "ring")], stack_title=f"{HC} 꼬치 옆모습"),
        dict(cap=f"고리 기어를 {HC} 꼬치에 끼워요. 가운데 굴대가 앞을 봐요.",
             new=[ring], old=[rc, rt], sk_old=[HC, HT], stack=ax + [("고리", 2, "ring"), ("", 0.5, "gap"), ("고리 기어", Z_RG[1] - Z_RG[0], "new")]),
        dict(cap="팔을 고리 기어 굴대에 끼우고, 유성 기어를 팔 굴대에 끼워 고리 기어의 이에 물려요.",
             new=[car, pin], old=[ring, rt], sk_old=[HC, HT], stack=ax + [("고리", 2, "ring"), ("", 0.5, "gap"), ("원판", Z_DISC[1] - Z_DISC[0], "old"), ("", 0.5, "gap"), ("팔", Z_ARM[1] - Z_ARM[0], "new"), ("유성", Z_PIN[1] - Z_PIN[0], "new")]),
        dict(cap=f"태양 기어를 굴대에 끼워 유성과 이를 맞물려요. {HC} 앞에 얇은 고리를 끼워요.",
             new=[sun], old=[ring, car, pin, rt], sk_old=[HC, HT],
             stack=ax + [("고리", 2, "ring"), ("뒤쪽", Z_SG[0] - Z_CRB[1], "old"), ("태양", Z_SUN1 - Z_SG[0], "new"), ("", 0.5, "gap"), ("고리", 2, "ring")]),
        dict(cap=f"윗 풀리를 {HT} 에 끼우고 앞에 얇은 고리, 팔 끝에 {HANDLE_LEN} mm 손잡이 꼬치를 꽂아요.",
             new=[top, hd], old=[ring, car, pin, sun, rc, rt], sk_old=[HC, HT],
             stack=ax + [("고리 4", 4, "ring"), ("", 0.5, "gap"), ("윗 풀리", Z_TP1 - Z_TP0, "new"), ("팔", ARM_T, "new")], stack_title=f"{HT} 꼬치 옆모습"),
        dict(cap="큰 고무줄을 윗 풀리 뒤 작은 홈과 고리 기어 바깥 홈에 그냥 걸어요.",
             new=[ob], old=[ring, car, pin, sun, top, hd, rc], sk_old=[HC, HT]),
        dict(cap="작은 고무줄을 X 자로 꼬아 윗 풀리 앞 큰 홈과 태양 풀리 홈에 걸어요. 두 가닥은 홈 앞쪽·뒤쪽으로 비켜 앉혀요.",
             new=[xb], old=[ring, car, pin, sun, top, hd, rc, ob], sk_old=[HC, HT]),
        dict(cap=f"손잡이를 {N_CRANK}바퀴 돌려요. 고리 기어 2바퀴, 태양 7바퀴(반대), 팔 1바퀴예요.",
             old=[ring, car, pin, sun, top, hd, rc, ob, xb], sk_old=[HC, HT],
             spin=[(T[0], T[1], R_TF_FL + 4.0, -45, -5), (C[0], C[1], R_RIM + 4.0, -150, -110), (C[0], C[1], R_SF + 2.5, 205, 165)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("E", "Q"), rows=(1, 15), turn=0, per_row=4, pw=240,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def vol(m):
    return float(m.volume())


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(n048 에서 베껴 옴)"""
    import io
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


# 헛돌지 않는지 셈할 때 쓰는 값(낮게·넉넉히 잡음)
MU_BAND = 0.5                            # 고무줄과 출력 부품 사이 마찰계수
MU_PLA = 0.3                             # 출력 부품끼리·꼬치와 사이 마찰계수
MU_RUB = 1.0                             # 고무줄끼리 스칠 때 마찰계수(크게)
EA_BAND = 5.0                            # 굵기 2 mm 둥근 고무줄을 2배 길이로 늘이는 힘(N), 늘어난 만큼 비례
DENS = 1.24e-3 * 9.81e-3                 # 출력 부품 1 mm³ 무게(N, 속이 꽉 찼다고 봄)

def free_arc(th, which, span=6.0, eps=1e-6, **kw):
    """유성·나머지를 붙잡고 which('ring' 또는 'sun')를 앞뒤로 돌려 닿기 전까지 갈 수 있는 각 (lo, hi)(도)"""
    def ov(d):
        if which == "ring":
            sg, pg, rg = gears_at(th, d_ring=d, **kw)
            return pg.intersection(rg).area
        sg, pg, rg = gears_at(th, d_sun=d, **kw)
        return pg.intersection(sg).area

    if ov(0.0) > eps:
        return None
    out = []
    for sg_ in (1, -1):
        a, b, st = 0.0, None, 0.1
        while a < span:
            if ov(sg_ * (a + st)) > eps:
                b = a + st
                break
            a += st
        if b is None:
            return None
        for _ in range(14):
            mid = (a + b) / 2
            if ov(sg_ * mid) > eps:
                b = mid
            else:
                a = mid
        out.append(sg_ * a)
    return out[1], out[0]


def sweep_front(m, zs, top=120.0):
    """부품을 앞(+)으로 빼낼 때 지나는 자리: 층 바닥마다 자른 모양을 앞으로 길게 늘임"""
    out = None
    for z in zs:
        cs = m.slice(z + 0.05)
        e = cs.extrude(top - z).translate((0, 0, z))
        out = e if out is None else out + e
    return out


def check():
    rows = []
    # 1 자리
    rows.append(K.row("축 자리가 뒤판 구멍 위(기어 묶음·윗 풀리), 3D 모델에서 옮긴 거리",
                      K.name_of(*C) == HC and K.name_of(*T) == HT and abs(C[0] - T[0]) < 1e-9,
                      f"기어 묶음 {HC}, 윗 풀리 {HT}, 두 축 사이 {CT:g} mm(모델 {MODEL_T[1] - MODEL_C[1]:g} mm). 모델 자리에서 {C[1] - MODEL_C[1]:g} mm·{T[1] - MODEL_T[1]:g} mm 위로"))
    # 2 잇수·공전 반지름
    ok = ZR == ZS + 2 * ZP and abs(ORBIT - (RP(ZR) - RP(ZP))) < 1e-9 and abs(M - MODEL_M) < 1e-9
    rows.append(K.row("잇수: 고리 = 태양 + 유성 두 개, 유성이 가운데 둘레를 도는 반지름 = 태양 + 유성 = 고리 빼기 유성(피치원 반지름으로)", ok,
                      f"{ZR} = {ZS} + {ZP} + {ZP}. 피치원(두 기어가 굴러 맞닿는 원) 반지름으로 {RP(ZS):g} + {RP(ZP):g} = {RP(ZR):g} 빼기 {RP(ZP):g} = {ORBIT:g} mm. "
                      f"모듈(이 크기를 나타내는 수) {M:g} mm 는 3D 모델과 같아요"))
    # 3 속도 비(식)
    rows.append(K.row("빠르기 비(잇수 셈): 고리·태양은 고무줄 반지름 비, 팔은 잇수로 셈",
                      abs(KR - 1 / 3) < 1e-9 and abs(KS + 7 / 6) < 1e-9 and abs(KC + 1 / 6) < 1e-9 and abs(KP - 11 / 6) < 1e-9,
                      f"손잡이 1바퀴에 고리 {R_OB_T:g} 나누기 {R_OB_R:g} = {KR:.4f}바퀴(같은 쪽), 태양 {R_XB_T:g} 나누기 {R_XB_S:g} = {abs(KS):.4f}바퀴(반대쪽). "
                      f"팔은 태양 바퀴 수에 {ZS}, 고리 바퀴 수에 {ZR} 를 곱해 (서로 반대쪽이라) 빼고 {ZS + ZR} 로 나눠 {abs(KC):.4f}바퀴(태양 쪽), "
                      f"유성은 뒤판에 대고 {KP:.4f}바퀴(손잡이 쪽). 3D 모델은 팔이 {abs(MODEL_KC):.4f}바퀴예요. "
                      f"손잡이 {N_CRANK}바퀴에 고리 {N_CRANK * KR:.0f}, 태양 {abs(N_CRANK * KS):.0f}, 팔 {abs(N_CRANK * KC):.0f}, 유성 {N_CRANK * KP:.0f} 바퀴"))
    # 고무줄 굵기가 달라도
    ks = []
    for t in (1.5, 2.5):
        kr, ks_ = (R_TB + t / 2) / (R_RB + t / 2), -(R_TF + t / 2) / (R_SB + t / 2)
        ks.append((ZS * ks_ + ZR * kr) / (ZS + ZR))
    rows.append(K.row("고무줄 굵기(1.5~2.5 mm)가 달라도 팔 빠르기가 거의 같음", max(abs(k - KC) for k in ks) < 0.01,
                      f"손잡이 1바퀴에 팔 {min(abs(k) for k in ks):.4f}~{max(abs(k) for k in ks):.4f}바퀴(굵기 2 mm 일 때 {abs(KC):.4f}바퀴)"))
    # 4 식 = 실제 자세(자세 식의 기울기)
    ths = [6.0 * k for k in range(361)]          # 손잡이 6바퀴 = 팔 1바퀴
    P = [pose(t) for t in ths]
    err_r = max(abs((p["thr"] - R0) - KR * p["th"]) for p in P)
    rows.append(K.row("자세 셈: 유성을 태양에 물리고 고리를 유성에 물리면 고리가 손잡이의 1/3 만큼 돎(손잡이 6바퀴 내내)",
                      err_r < 1e-9 and abs(P[-1]["phi"] - P[0]["phi"] + 360.0) < 1e-6,
                      f"고리 각과 셈의 차 가장 클 때 {err_r:.3f}°, 손잡이 6바퀴 뒤 팔 {abs(P[-1]['phi'] - P[0]['phi']) / 360:.4f}바퀴(태양 쪽), "
                      f"유성 {abs(P[-1]['thp'] - P[0]['thp']) / 360:.4f}바퀴(손잡이 쪽)"))
    # 5 실제 이 모양: 맞물린 자세에서 노는 범위 가운데 = 식의 자세, 그로 잰 팔 빠르기 비
    mids_r, mids_s, bl_r, bl_s, phis_act, th_s = [], [], [], [], [], []
    for t in ths[::15]:
        fr = free_arc(t, "ring")
        fs = free_arc(t, "sun")
        if fr is None or fs is None:
            mids_r.append(None)
            continue
        mr, ms = (fr[0] + fr[1]) / 2, (fs[0] + fs[1]) / 2
        mids_r.append(mr)
        mids_s.append(ms)
        bl_r.append((fr[1] - fr[0]) * math.pi / 180 * RP(ZR))
        bl_s.append((fs[1] - fs[0]) * math.pi / 180 * RP(ZS))
        # 고리가 노는 범위 가운데에 오도록 팔을 고쳐 잡은 각 = 실제로 물리는 팔 각
        phis_act.append(pose(t)["phi"] - mr * ZR / (ZR + ZS) - ms * ZS / (ZR + ZS))
        th_s.append(t)
    ok5 = all(m is not None for m in mids_r)
    if ok5:
        slope = (phis_act[-1] - phis_act[0]) / (th_s[-1] - th_s[0])
        mx = max(max(abs(m) for m in mids_r), max(abs(m) for m in mids_s))
    rows.append(K.row(f"실제 이 모양({len(mids_r)} 자세, 팔 1바퀴): 노는 범위 가운데가 셈한 자세, 이로 잰 팔 빠르기 = 잇수 셈",
                      ok5 and mx < 0.3 and abs(slope - KC) < 0.002,
                      (f"고리·태양이 노는 범위 가운데와 셈의 차 가장 클 때 {mx:.3f}° (고리 이 한 칸 {360 / ZR:g}°), "
                       f"이로 잰 팔 빠르기 손잡이 1바퀴에 {abs(slope):.4f}바퀴(셈 {abs(KC):.4f}바퀴)") if ok5 else "겹침"))
    rows.append(K.row("백래시(맞물린 이 사이에 노는 틈, 피치원에서 앞뒤 합) 0.3~0.9 mm(고리·유성, 태양·유성)",
                      ok5 and min(bl_r + bl_s) >= 0.3 and max(bl_r + bl_s) <= 0.9,
                      f"고리 {min(bl_r):.2f}~{max(bl_r):.2f} mm, 태양 {min(bl_s):.2f}~{max(bl_s):.2f} mm (이 두께를 기어마다 {BL} mm 깎음)" if ok5 else "겹침"))
    # 6 한 바퀴 내내 겹침 0
    ov_s = ov_r = 0.0
    gmin = 9e9
    for t in ths:
        sg, pg, rg = gears_at(t)
        ov_s = max(ov_s, sg.intersection(pg).area)
        ov_r = max(ov_r, rg.intersection(pg).area)
        gmin = min(gmin, sg.distance(pg), rg.distance(pg))
    rows.append(K.row(f"팔 한 바퀴(손잡이 6바퀴, {len(ths)} 자세) 태양·유성, 고리·유성이 겹치지 않고 물림",
                      ov_s < 1e-6 and ov_r < 1e-6, f"겹친 넓이 가장 클 때 태양 {ov_s:.3f}, 고리 {ov_r:.3f} mm 제곱, 이끼리 가장 가까운 거리 {gmin:.3f} mm"))
    # 7 굴대 헐거움: 유성이 안·밖으로 밀려도(태양 0.2, 팔 0.2, 유성 0.2) 걸리지 않는 유성 각이 있음
    worst_free, bad = 9e9, None
    for t in ths[::30]:
        p = pose(t)
        ex, ey = math.cos(math.radians(p["phi"])), math.sin(math.radians(p["phi"]))
        for sg_ in (-1, 1):
            if sg_ < 0:      # 유성이 안으로(태양 쪽), 태양은 유성 쪽으로
                shp, shs = -(PLAY_B + PLAY_A), PLAY_B
            else:            # 유성이 밖으로(고리 쪽), 태양은 반대로
                shp, shs = (PLAY_B + PLAY_A), -PLAY_B
            okd = []
            for k in range(-40, 41):
                d = k * 0.25
                sg, pg, rg = gears_at(t, d_pin=d, sh_p=(shp * ex, shp * ey), sh_s=(shs * ex, shs * ey))
                okd.append(sg.intersection(pg).area < 1e-6 and rg.intersection(pg).area < 1e-6)
            n_ok = sum(okd)
            if n_ok * 0.25 < worst_free:
                worst_free, bad = n_ok * 0.25, (round(t), "안" if sg_ < 0 else "밖")
    rows.append(K.row(f"굴대 헐거움만큼 유성이 안·밖으로 밀려도 걸리지 않음(태양 쪽 {PLAY_A + 2 * PLAY_B:.1f} mm, 고리 쪽 {PLAY_A + PLAY_B:.1f} mm 다가감, 13 자세)",
                      worst_free >= 1.0,
                      f"가장 좁을 때도 유성이 걸리지 않고 놀 수 있는 각 {worst_free:.2f}° (손잡이 {bad[0]}°, {bad[1]}쪽)"))
    # 8 내접 간섭·이끝 거리
    shp = PLAY_B + PLAY_A
    far = ORBIT + shp + RA(ZP)
    near = ORBIT - shp - PLAY_B - RA(ZP)
    rows.append(K.row("이끝(이의 맨 끝)이 짝 기어의 이뿌리(이 사이 바닥)에 안 닿음: 유성과 고리(안쪽 이), 유성과 태양(헐거움 포함)",
                      far <= RR_R - 0.2 and RT_R - (ORBIT + shp + RF(ZP)) >= 0.2 and near >= RF(ZS) + 0.1
                      and (ORBIT - shp - PLAY_B - RF(ZP)) - RA(ZS) >= 0.1 and ZR - ZP >= 30,
                      f"유성 이끝 가장 멀리 {far:.2f}(고리 이뿌리 {RR_R:.2f}), 고리 이끝 {RT_R:.2f}·유성 이뿌리 가장 멀리 {ORBIT + shp + RF(ZP):.2f}, "
                      f"유성 이끝 가장 가까이 {near:.2f}(태양 이뿌리 {RF(ZS):.2f}), 태양 이끝 {RA(ZS):.2f}·유성 이뿌리 {ORBIT - shp - PLAY_B - RF(ZP):.2f}, 잇수 차 {ZR - ZP}"))
    # 9 이끝 두께·물림률
    tip_p = K.CM.tip_thickness(ZP, M, s=math.pi * M / 2 - BL, ra=RA(ZP))
    tip_s = K.CM.tip_thickness(ZS, M, s=math.pi * M / 2 - BL, ra=RA(ZS))
    rr = RT_R + 0.05
    seg = ring_teeth_plan().intersection(Point(0, 0).buffer(rr, 720).exterior.buffer(0.01)).area / 0.02
    tip_r = seg / ZR
    rows.append(K.row("이끝 두께 0.8 mm 이상(유성·태양·고리)", min(tip_p, tip_s, tip_r) >= 0.8,
                      f"유성 {tip_p:.2f}, 태양 {tip_s:.2f}, 고리 이끝 근처 {tip_r:.2f} mm, 피치원 이 두께 {math.pi * M / 2 - BL:.2f} mm"))
    al = math.radians(20.0)

    def cr_ext(z1, z2):
        r1, r2 = RP(z1), RP(z2)
        b1, b2 = r1 * math.cos(al), r2 * math.cos(al)
        return (math.sqrt(RA(z1) ** 2 - b1 ** 2) + math.sqrt(RA(z2) ** 2 - b2 ** 2) - (r1 + r2) * math.sin(al)) / (math.pi * M * math.cos(al))

    def cr_int():
        r1, r2 = RP(ZP), RP(ZR)
        b1, b2 = r1 * math.cos(al), r2 * math.cos(al)
        return (math.sqrt(RA(ZP) ** 2 - b1 ** 2) - math.sqrt(RT_R ** 2 - b2 ** 2) + (r2 - r1) * math.sin(al)) / (math.pi * M * math.cos(al))

    c1, c2 = cr_ext(ZS, ZP), cr_int()
    rows.append(K.row("물림률(한꺼번에 물려 있는 이 쌍의 평균 수) 1.2 이상(이를 낮춰도 늘 한 쌍 넘게 물림)", min(c1, c2) >= 1.2,
                      f"태양·유성 {c1:.2f}, 고리·유성 {c2:.2f}"))
    # 10 고무줄
    og, xg = open_geom(), cross_geom()
    st_o = [og["L"] / n - 1 for n in BAND_O_NAT]
    st_x = [xg["L"] / n - 1 for n in BAND_X_NAT]
    rows.append(K.row("고무줄 길이·늘어남 5~30%", min(st_o + st_x) >= 0.05 and max(st_o + st_x) <= 0.30,
                      f"열린 것 걸면 {og['L']:.0f} mm(둘레 {BAND_O_NAT[0]:.0f}~{BAND_O_NAT[1]:.0f} 이면 {100 * min(st_o):.0f}~{100 * max(st_o):.0f}% 늘어남), "
                      f"X 자 {xg['L']:.0f} mm({BAND_X_NAT[0]:.0f}~{BAND_X_NAT[1]:.0f} 이면 {100 * min(st_x):.0f}~{100 * max(st_x):.0f}%)"))
    grip = [math.exp(0.5 * math.radians(w)) for w in (og["wrap_t"], xg["wrap"])]
    rows.append(K.row("고무줄 감긴 각(헛돌지 않게): 가장 작은 곳 120° 이상", min(og["wrap_t"], xg["wrap"]) >= 120.0,
                      f"열린 것 윗 풀리 {og['wrap_t']:.0f}°·고리 {og['wrap_r']:.0f}°, X 자 두 풀리 {xg['wrap']:.0f}°. 마찰계수 0.5 로 셈하면 팽팽한 쪽이 느슨한 쪽의 {grip[0]:.1f}배·{grip[1]:.1f}배까지 버텨요"))
    # 헛돌지 않는 여유: 고무줄이 끌 수 있는 힘(감긴 각이 작은 쪽) 과 돌리는 데 드는 힘(축 둘레 마찰·X 자 가닥끼리 스침, 2배로 넉넉히)
    w_ring, w_sun = vol(ring_solid()) * DENS, vol(sun_solid()) * DENS
    w_cp = (vol(carrier_solid()) + vol(pinion_solid())) * DENS
    a1 = xg["tang"] * R_XB_T / (R_XB_T + R_XB_S)               # 엇갈리는 곳까지 곧은 가닥 길이(윗 풀리 쪽·태양 쪽)
    a2 = xg["tang"] - a1
    slip = []
    for e_o, e_x in ((min(st_o), min(st_x)), (max(st_o), max(st_x))):
        t_o, t_x = EA_BAND * e_o, EA_BAND * e_x                # 고무줄 당김(N)
        cap_o = 2 * t_o * (math.exp(MU_BAND * math.radians(og["wrap_t"])) - 1) / (math.exp(MU_BAND * math.radians(og["wrap_t"])) + 1)
        cap_x = 2 * t_x * (math.exp(MU_BAND * math.radians(xg["wrap"])) - 1) / (math.exp(MU_BAND * math.radians(xg["wrap"])) + 1)
        m_sun = MU_PLA * (2 * t_x + w_sun) * BOSS_BORE / 2          # 태양이 고리 굴대 둘레에서 미끄러지는 마찰(N·mm)
        m_ring = MU_PLA * (2 * t_o + w_ring + 2 * t_x + w_sun + w_cp) * K.TURN_D / 2 + m_sun + MU_PLA * w_cp * BOSS_BORE / 2
        rub = 2 * MU_RUB * t_x * max(0.0, (BAND_D - 2 * X_LIFT) / 2) * (1 / a1 + 1 / a2)   # X 자 두 가닥이 서로 밀며 스치는 힘(N), 비켜 앉으면 0
        need_o = 2 * m_ring / R_OB_R
        need_x = 2 * (m_sun / R_XB_S + rub)
        slip.append((t_o, t_x, cap_o, need_o, cap_x, need_x, rub))
    r_o = min(s[2] / s[3] for s in slip)
    r_x = min(s[4] / s[5] for s in slip)
    lo, hi = slip[0], slip[1]
    rows.append(K.row("고무줄이 헛돌지 않음(여유 3배 이상): 끌 수 있는 힘과 돌리는 데 드는 힘", min(r_o, r_x) >= 3.0,
                      f"고무줄 당김 열린 것 {lo[0]:.2f}~{hi[0]:.2f} N, X 자 {lo[1]:.2f}~{hi[1]:.2f} N(N 은 힘의 단위 뉴턴, 늘어난 만큼 셈). "
                      f"마찰계수(마찰이 얼마나 센지 나타내는 수) 0.5 로 셈하면 열린 고무줄은 가장 적게 감긴 윗 풀리({og['wrap_t']:.0f}°)에서 "
                      f"{lo[2]:.2f}~{hi[2]:.2f} N 까지 끌어요. 고리 기어를 돌리는 데 드는 힘은 꼬치 둘레 마찰과 태양·팔이 굴대 위에서 미끄러지는 마찰을 "
                      f"2배로 넉넉히 쳐도 {lo[3]:.2f}~{hi[3]:.2f} N 이라 {r_o:.1f}배 여유예요. X 자 고무줄은 {lo[4]:.2f}~{hi[4]:.2f} N 까지 끌고, "
                      f"태양이 굴대 위에서 미끄러지는 마찰을 2배로 쳐도 {lo[5]:.2f}~{hi[5]:.2f} N 이라 {r_x:.1f}배 여유예요. "
                      f"두 가닥은 넓은 홈 안에서 앞뒤로 비켜 앉아 엇갈리는 곳에서 {2 * X_LIFT - BAND_D:.1f} mm 떨어져 지나가요(스치는 힘 {hi[6]:.3f} N)"))
    room_x = (Z_XG[1] - Z_XG[0]) - BAND_D
    gap_xr = (ZX_BAND - X_LIFT - BAND_D / 2) - Z_RG[1]
    rows.append(K.row("홈 깊이 2 mm 이상, 두 풀리 홈 높이가 서로 같음, X 자 두 가닥이 넓은 홈에서 비켜 앉아 서로·고리 기어 앞면에 안 닿음",
                      GROOVE_DEPTH >= 2.0 and gap_xr >= 0.3 and room_x >= BAND_D + 0.4 and abs(ZO_BAND - (Z_OG[0] + Z_OG[1]) / 2) < 1e-9,
                      f"홈 깊이 {GROOVE_DEPTH:g} mm, 열린 고무줄 홈 바닥 폭 {Z_OG[1] - Z_OG[0]:g} mm, X 자 홈 바닥 폭 {Z_XG[1] - Z_XG[0]:g} mm(고무줄 굵기 {BAND_D:g} mm 두 가닥이 "
                      f"앞뒤로 앉고 {room_x - BAND_D:.1f} mm 남음). 열린 홈 높이 {ZO_BAND:g}·X 자 홈 높이 {ZX_BAND:g} mm(두 풀리가 같게), "
                      f"엇갈리는 곳 높이 {xg['yx']:.0f} mm 에서 뒤 가닥과 고리 앞면 사이 {gap_xr:.2f} mm"))
    # 11 층
    gaps = {"고리~고리 기어": Z_RG[0] - Z_CRB[1], "원판~팔": Z_ARM[0] - Z_DISC[1], "팔~태양": Z_SG[0] - Z_ARM[1], "유성~태양 날개": Z_SF[0] - Z_PIN[1],
            "굴대 끝~태양 깔때기": (Z_SB + PLAY_B) - Z_BOSS[1], "태양~고리": Z_CRF[0] - Z_SUN1, "고리~윗 풀리": Z_TP0 - Z_TRB[1], "팔~앞 고리": Z_TRF[0] - Z_TARM[1]}
    cover = R_SF - (ORBIT + PLAY_A + 2 * PLAY_B - RA(ZP))
    width = min(Z_PIN[1], Z_SG[1]) - max(Z_PIN[0], Z_SG[0])
    rows.append(K.row("층 사이 0.3 mm 이상, 유성 이가 태양·고리 이와 7 mm 넘게 겹침, 태양 날개가 유성 앞을 2 mm 넘게 덮음",
                      min(gaps.values()) >= 0.3 and width >= 7.0 and cover >= 2.0 and Z_RG[0] <= Z_PIN[0] and Z_RG[1] >= Z_PIN[1],
                      ", ".join(f"{k} {v:.1f}" for k, v in gaps.items()) + f" mm, 맞물린 폭 {width:g} mm, 날개가 덮는 폭 {cover:.1f} mm"))
    rows.append(K.row("팔이 고리 기어 이끝 안에서 돎(팔·바늘·굴대 판, 헐거움 포함)", RT_R - (ORBIT + CAR_PAD + PLAY_B) >= 2.0 and RT_R - NEEDLE_L >= 2.0,
                      f"팔 끝 {ORBIT + CAR_PAD:g}·바늘 끝 {NEEDLE_L:g} mm, 고리 이끝 {RT_R:.2f} mm"))
    # 12 손잡이
    front_others = max(SK_C_Z[1], SK_T_Z[1], Z_TRF[1], Z_CRF[1])
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 다른 부품보다 앞, 앞끝이 뒤판 앞면에서 60 mm 이내, 기둥 구멍에 10 mm 꽂힘",
                      ARM_L >= 18 and HANDLE_Z[1] <= 60 and HANDLE_Z[1] >= front_others + 10 and Z_TBOSS[1] - HANDLE_Z[0] >= 10,
                      f"축에서 {ARM_L:g} mm, 손잡이 꼬치 앞끝 {HANDLE_Z[1]:g} mm(다른 꼬치 앞끝 {front_others:g}), 꽂힌 깊이 {Z_TBOSS[1] - HANDLE_Z[0]:g} mm"))
    reach = ARM_L + PAD_R
    rows.append(K.row("손잡이 팔이 한 바퀴 돌아도 고리 기어·고무줄에 안 닿음(높이가 달라요)",
                      reach <= R_TF_FL + 1e-9 and Z_TARM[0] - (ZX_BAND + X_LIFT + BAND_D / 2) >= 2.0 and CT - reach - R_RIM >= 2.0,
                      f"팔 끝 {reach:g} mm(윗 풀리 날개 {R_TF_FL:g} 안), 팔 뒷면 {Z_TARM[0]:g} mm·고무줄 앞면 {ZX_BAND + X_LIFT + BAND_D / 2:.1f} mm, 고리 기어까지 {CT - reach - R_RIM:.1f} mm"))
    # 13 꼬치
    rows.append(K.row("꼬치 길이 5 mm 단위, 외팔 40 mm 이내, 앞 고리 앞으로 1 mm 넘게 나옴",
                      all(s["len"] % 5 == 0 for s in SKEWERS) and max(SK_C_Z[1], SK_T_Z[1]) <= 40 and SK_C_Z[1] - Z_CRF[1] >= 1 and SK_T_Z[1] - Z_TRF[1] >= 1,
                      f"{HC} {SK_C_LEN} mm 앞끝 {SK_C_Z[1]:g}(고리 앞 {SK_C_Z[1] - Z_CRF[1]:g}), {HT} {SK_T_LEN} mm 앞끝 {SK_T_Z[1]:g}(고리 앞 {SK_T_Z[1] - Z_TRF[1]:g})"))
    rows.append(K.row("구멍 크기(굴대 한쪽 0.2 mm)", abs(PLAY - 0.2) < 1e-9 and abs(PLAY_B - 0.2) < 1e-9 and abs(PLAY_A - 0.2) < 1e-9 and K.FIT_D > K.SKEWER_D,
                      f"가운데 굴대 {BOSS_D:g}·구멍 {BOSS_BORE:g}, 유성 굴대 {ARB_D:g}·구멍 {ARB_BORE:g}, 도는 구멍 {K.TURN_D}, 꼭 끼는 구멍 {K.FIT_D}, 꼬치 {K.SKEWER_D}"))
    # 14 살 두께
    walls = {"가운데 굴대": (BOSS_D - K.TURN_D) / 2, "태양 가운데 구멍 둘레": SUN_WIN[0] - BOSS_BORE / 2, "태양 홈 안쪽": R_SB - SUN_WIN[1],
             "윗 풀리 가운데 구멍 둘레": TOP_WIN[0] - K.TURN_D / 2, "윗 풀리 홈 안쪽": R_TB - TOP_WIN[1], "고리 원판 창 바깥": R_DISC - 0.6 - RING_WIN[1],
             "고리 바깥 벽": R_RB - RR_R, "팔 가운데 구멍 둘레": CAR_HUB - BOSS_BORE / 2, "유성": RF(ZP) - ARB_BORE / 2, "손잡이 기둥": PAD_R - K.FIT_D / 2,
             "태양 창 사이": K.min_wall(Point(0, 0).buffer(R_SB, 128).difference(sun_win()).difference(Point(0, 0).buffer(BOSS_BORE / 2, 64))),
             "고리 원판 창 사이": K.min_wall(ring_disc_plan()), "윗 풀리 창 사이": K.min_wall(Point(0, 0).buffer(R_TB, 128).difference(top_win()).difference(K.turn_hole()))}
    one = all(len(K.D.polys(g)) == 1 for g in (ring_disc_plan(), sun_front_plan(), arm_plan(), pinion_plan(), top_front_plan(), ring_teeth_plan()))
    rows.append(K.row("살 두께 2 mm 이상, 부품마다 한 덩어리", min(walls.values()) >= K.MIN_WALL and one,
                      ", ".join(f"{k} {v:.2f}" for k, v in walls.items()) + " mm"))
    # 15 무대 안
    ys = [C[1] - R_RIM, T[1] + max(R_TF_FL, ARM_L + PAD_R)]
    xs = [C[0] - R_RIM - BAND_D, C[0] + R_RIM + BAND_D]
    rows.append(K.row("모든 부품이 뒤판 안·바닥판 위", ys[0] - K.BASE_TOP >= 5 and ys[1] <= K.BOARD_Y[1] + 1e-9 and xs[0] > K.BOARD_X[0] + 5 and xs[1] < K.BOARD_X[1] - 5,
                      f"아래 끝 {ys[0]:g}(바닥판 윗면 {K.BASE_TOP:g}), 위 끝 {ys[1]:g}(뒤판 위 {K.BOARD_Y[1]:g}), 가로 {xs[0]:g} ~ {xs[1]:g} mm"))
    # 16 표시
    rows.append(K.row("표시: 고리 세모, 태양 막힌 창, 팔 바늘, 유성 점이 앞에서 보임",
                      len(K.D.polys(sun_win())) == 3 and ring_mark_plan().area > 5 and pinion_mark().area > 3 and NEEDLE_L - R_SF >= 8,
                      f"태양 창 4칸 중 1칸 막음, 고리 세모 {ring_mark_plan().area:.0f} mm², 유성 점 홈 {pinion_mark().area:.1f} mm², "
                      f"바늘이 태양 날개 밖으로 {NEEDLE_L - R_SF:.1f} mm 보임"))
    # 17 조립 순서: 끼우는 부품이 앞으로 빼낼 길에 이미 끼운 것이 없음
    th = TH_VIEW
    st = statics()
    order = [("고리 기어", ring_asm(th), [Z_RG[0], Z_DISC[1], Z_RG[1]], ["꼬치K6", "K6뒤고리"]),
             ("팔", carrier_asm(th), [Z_ARM[0], Z_ARB[0]], []),
             ("유성", pinion_asm(th), [Z_PIN[0]], []),
             ("태양", sun_asm(th), [Z_SG[0], Z_SF[0], Z_XG[0], Z_SB, Z_SUN1 - 1.0], []),
             ("K6 앞 고리", st["K6앞고리"], [Z_CRF[0]], []),
             ("윗 풀리", top_asm(th), [Z_TP0, Z_OG[0], Z_XG[0], Z_TP1, Z_TBOSS[0]], ["꼬치K14", "K14뒤고리"]),
             ("K14 앞 고리", st["K14앞고리"], [Z_TRF[0]], []),
             ("손잡이", handle_solid(th), [HANDLE_Z[0]], [])]
    placed = [("꼬치K6", st["꼬치K6"]), ("꼬치K14", st["꼬치K14"]), ("K6뒤고리", st["K6뒤고리"]), ("K14뒤고리", st["K14뒤고리"])]
    worst, wh = 0.0, ""
    for nm, m, zs, _ in order:
        sw = sweep_front(m, zs)
        for pn, pm in placed:
            v = vol(sw ^ pm)
            if v > worst:
                worst, wh = v, f"{nm}을 끼울 때 {pn}"
        placed.append((nm, m))
    rows.append(K.row(f"조립 순서({len(order)}단계): 부품을 앞에서 밀어 넣는 길에 먼저 끼운 것이 없음",
                      worst < 0.5, f"가장 큰 막힘 {worst:.3f} mm 세제곱" + (f"({wh})" if worst >= 0.5 else "")
                      + " (차례: " + ", ".join(o[0] for o in order) + ", 고무줄 둘)"))
    # 18 입체 겹침(여러 자세, 고무줄 포함)
    def bx(xa, xb, ya, yb, za, zb):
        return mf.Manifold.cube((xb - xa, yb - ya, zb - za)).translate((xa, ya, za))

    stat = dict(뒤판=bx(-115, 115, 3, 173, -BOARD_T, 0), 바닥판=bx(-120, 120, 0, K.BASE_TOP, -48, 48), **st,
                열린고무줄=open_band_solid(BAND_D / 2 - 0.1), X자고무줄=cross_band_solid(BAND_D / 2 - 0.1))
    worst_v, where = 0.0, ""
    poses = [36.0 * k + 5.0 for k in range(60)][::5] + [0.0, 90.0, 180.0, 270.0, 1000.0, 1500.0]
    for t in poses:
        mov = dict(고리기어=ring_asm(t), 팔=carrier_asm(t), 유성=pinion_asm(t), 태양=sun_asm(t), 윗풀리=top_asm(t), 손잡이=handle_solid(t))
        names = list(mov)
        for i, nm in enumerate(names):
            for other, mo in list(stat.items()) + [(n2, mov[n2]) for n2 in names[i + 1:]]:
                v = vol(mov[nm] ^ mo)
                if v > worst_v:
                    worst_v, where = v, f"{nm}와 {other}, 손잡이 {t:g}°"
    rows.append(K.row(f"부품 겹침 0 ({len(poses)}자세, 꼬치·고리·뒤판·바닥판·고무줄 둘 포함, 맞물림 포함)", worst_v < 0.5,
                      f"가장 큰 겹침 {worst_v:.3f} mm 세제곱" + (f"({where})" if worst_v >= 0.5 else "")))
    # 19 STL 물샐틈없음
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    seg_ok = all(_watertight(ring_solid(s)) for s in (96, 128, 160, 200))
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄, 고리 기어는 둥근 면을 나누는 수를 바꿔도)", all(wt.values()) and seg_ok,
                      ", ".join(f"{p['label'].split('(')[0]} {'예' if wt[p['file']] else '아니오'}" for p in PARTS)
                      + f". 고리 기어를 96·128·160·200 조각으로 나눠 만들어도 {'모두 물샐틈없어요' if seg_ok else '구멍이 생겨요'}"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표: x·y 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로(뒤판 −6~0). 이 파일 입체가 이미 그 좌표."""
    th = TH_VIEW
    st = statics()
    return dict(
        turn=0,
        view=dict(az=-30, el=18, zoom=1.05),
        steps=[
            dict(text=f"무대는 세워서 써요. 꼬치를 표대로 잘라요: {SK_C_LEN} mm, {SK_T_LEN} mm, {HANDLE_LEN} mm 1개씩. 고무줄 큰 것과 작은 것을 하나씩 준비해요.", add=[]),
            dict(text=f"{HC} 구멍에 {SK_C_LEN} mm, {HT} 구멍에 {SK_T_LEN} mm 꼬치를 뒤에서 꽂아 뒤로 2 mm 나오게 해요. {HC} 에 얇은 고리, {HT} 에 두꺼운 고리를 뒤판 앞면까지 밀어요.",
                 add=[dict(kind="skewer", len=SK_C_LEN, at=HC, solid=st["꼬치K6"]), dict(kind="skewer", len=SK_T_LEN, at=HT, solid=st["꼬치K14"]),
                      dict(kind="ring", t=2, solid=st["K6뒤고리"]), dict(kind="ring", t=4, solid=st["K14뒤고리"])]),
            dict(text=f"고리 기어를 {HC} 꼬치에 끼워 고리에 닿게 밀어요. 안쪽에 이가 난 벽과 고리 기어 굴대가 앞을 봐요.",
                 add=[dict(kind="print", file="057-ring.stl", solid=ring_asm(th))]),
            dict(text="팔의 가운데 구멍을 고리 기어 굴대에 끼워 원판 앞까지 밀어요. 유성 굴대가 앞을 보고, 바늘은 반대쪽이에요. 유성 기어를 점 표시가 앞으로 오게 굴대에 끼워 고리 기어 이에 물려요.",
                 add=[dict(kind="print", file="057-carrier.stl", solid=carrier_asm(th)), dict(kind="print", file="057-planet.stl", solid=pinion_asm(th))]),
            dict(text=f"태양 기어를 고리 기어 굴대에 끼워요. 유성 기어와 이가 맞물리게 살짝 돌리며 밀어요. 풀리 쪽이 앞이에요. {HC} 꼬치 앞에 얇은 고리를 끼워요.",
                 add=[dict(kind="print", file="057-sun.stl", solid=sun_asm(th)), dict(kind="ring", t=2, solid=st["K6앞고리"])]),
            dict(text=f"윗 풀리를 손잡이 팔이 앞으로 오게 {HT} 꼬치에 끼우고 얇은 고리로 막아요. {HANDLE_LEN} mm 꼬치를 손잡이 팔 끝 기둥 구멍에 끝까지 꽂아 손잡이로 써요.",
                 add=[dict(kind="print", file="057-top.stl", solid=top_asm(th)), dict(kind="ring", t=2, solid=st["K14앞고리"]),
                      dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=handle_solid(th))]),
            dict(text="큰 고무줄을 꼬지 않고 윗 풀리 뒤쪽 작은 홈과 고리 기어 바깥 홈에 걸어요. 둘 다 홈 바닥에 얹히게 해요.",
                 add=[dict(kind="buy", label="고무줄 큰 것", solid=open_band_solid())]),
            dict(text="작은 고무줄을 한 번 꼬아 X 자로 만들고, 윗 풀리 앞쪽 큰 홈과 태양 풀리 홈에 걸어요. 엇갈리는 두 가닥 가운데 하나는 넓은 홈의 앞쪽, 다른 하나는 뒤쪽에 앉혀 서로 스치지 않게 해요. 엇갈리는 곳은 고리 기어 앞을 지나요.",
                 add=[dict(kind="buy", label="고무줄 작은 것", solid=cross_band_solid())]),
            dict(text=f"손잡이를 반시계 방향으로 {N_CRANK}바퀴 돌려요. 고리 기어 세모는 손잡이와 같은 쪽으로 2바퀴, 태양 풀리의 막힌 창은 손잡이와 반대쪽으로 7바퀴, 팔의 바늘은 태양 풀리와 같은 쪽으로 1바퀴 돌아요.", add=[]),
        ])
