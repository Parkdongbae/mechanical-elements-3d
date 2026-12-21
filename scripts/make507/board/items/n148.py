# 148 교대 회전 기어 장치(구멍판·출력만으로) — 손잡이를 돌리면 작은 톱니바퀴(피니언, 이 12개)가 계속 한 방향으로 돌고, 이 48개짜리 큰 톱니바퀴가 네 배 느리게 돌아요.
# 큰 톱니바퀴 앞면에는 납작한 타원 홈이 파여 있고, 오른쪽 받침 굴대에 걸린 굽은 지렛대(크랭크 레버)의 핀이 그 홈 속을 따라가요.
# 그래서 기어는 계속 한 방향으로 돌아도 지렛대는 한 바퀴에 한 번 왔다 갔다(교대 회전) 해요.
# 3D 모델 src/mm507/models/m148.ts, 키트 src/mm507/kit/k148.ts, 설계표 docs/mm507-sheets/148.md 를 따라 만들었어요.
#
# 원본(모델): 피니언(이 12) 구동 → 큰 기어(이 48, 4:1) 면의 타원 홈(리브 둘) → 롤러 핀 → 프레임 눈 E 에 받쳐진 굽은 레버(긴 팔 L1 + 짧은 팔 L2, 굽은 각 56.5도).
#   모든 길이를 모델 × 51.85(두 기어 축 사이 1.35 → 격자 70)로: 모듈 2.333, 홈 타원 42.7 × 23.7, 레버 굴대 자리(큰 기어 축 + (84.9, 3.4)) 모두 모델 비 그대로.
# 출력으로 바꾼 곳(자세한 까닭은 GUIDE.simplify):
#   · 레버만 짧게: 굴대에서 핀까지 모델 104.6 → 88. 모델 길이면 전달각 76도라 마찰 0.23 에서 잠겨요. 0.77 을 채우는 가장 긴 값(0.81, 흔들림 15.07 → 12.9도).
#   · 굴대 셋(피니언 D6, 큰 기어 K6, 레버 — 격자 밖 모델 자리)은 받침틀 한 장과 한 몸. D6·K6 굴대 속 꼬치가 뒤판까지 가서 받침틀을 붙잡고, 레버 굴대 꼬치는 막힌 구멍에.
#   · 롤러 대신 레버와 한 몸인 핀(지름 7.2), 홈은 판 속까지 파서 깊이 6.2.
#   · 손잡이 팔은 피니언과 한 몸(헛돎은 이 틈뿐), 40 mm 꼬치를 팔 끝 구멍에. 피니언·레버는 얇은 고리로, 큰 기어는 고리 없이 피니언 목이 앞을 막아요
#     (큰 기어 가운데 기둥이 레버보다 뒤에서 끝나 레버와 기둥 사이에 손가락이 끼지 않게).
#   · 받침틀에 물림 가리개(낮은 턱)와 레버 막음 기둥(아래쪽 홈 교차에 못 끼우게)이 한 몸.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 앞뒤(z) 쌓기: 받침틀 0~3(가리개 ~13.6, 막음 기둥 ~27.5) · 기어 판 5.4~10.8(홈 바닥 8.3, 리브 ~14.5, 큰 기어 통 ~23.5) · 피니언 이 5.4~12.6 · 손잡이 팔 18.3~26.3
#   · 레버 막대 25.5~29.5(눈 통 4.4 부터, 핀 끝 10.1) · 고리 26.7·29.9 부터 · 꼬치 끝 35.4·37 · 손잡이 꼬치 18.3~58.3
import io
import itertools
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 148
NAME = "교대 회전 기어 장치"
MODEL = "m148"

DEG = math.pi / 180
TAU = 2 * math.pi

# ═════════════════ 자리(뒤판 구멍) ═════════════════
P_H, G_H = "D6", "K6"
P0, G0 = K.hole(P_H), K.hole(G_H)                     # 핀니언 (−70, 70), 큰 기어 (0, 70): 굴대 속 꼬치가 뒤판 구멍까지 가서 받침틀을 붙잡음
CD = G0[0] - P0[0]                                    # 두 기어 축 사이 70
SC = CD / 1.35                                        # 모델 1 단위 = 51.85 mm(모델 두 축 사이 1.35 를 격자 70 에 맞춤 — 모든 길이를 이 한 배율로)
EV = (1.638 * SC, (1.395 - 1.33) * SC)                # 큰 기어 축에서 레버 축까지(모델 E − G 그대로: 84.93, 3.37) — 레버 굴대는 받침틀 한 몸이라 구멍 격자 밖이어도 돼요
E0 = (G0[0] + EV[0], G0[1] + EV[1])
D_E = math.hypot(*EV)

# ═════════════════ 3D 모델 값 → 치수 ═════════════════
Z_G, Z_P = 48, 12                                     # 큰 기어·피니언 이 수(모델 그대로)
RATIO = Z_G / Z_P
M = CD / ((Z_G + Z_P) / 2)                            # 모듈 2.333 = 모델 0.045 × 51.85(모델 비 그대로)
RP_G, RP_P = Z_G * M / 2, Z_P * M / 2                 # 피치 반지름 56, 14
BL, ADD, DED = 0.30, 0.80, 1.20                       # 이 두께에서 뺀 틈(한쪽), 이끝 높이·이뿌리 깊이(모듈 배)
BACKLASH = 2 * BL
RA_G, RF_G = RP_G + ADD * M, RP_G - DED * M
RA_P, RF_P = RP_P + ADD * M, RP_P - DED * M
A_E, B_E = 0.823 * SC, 0.457 * SC                     # 홈 가운데선 타원 반지름 42.7 × 23.7(모델 그대로 × 51.85)
C_MODEL = 2.016344 * SC                               # 모델 광절거리(레버 축에서 핀까지) 104.6
C_LEV = 88.0                                          # 이 번호: 88(모델의 84퍼센트). 모델대로면 전달각 76도라 마찰 0.23 에서 잠겨요 — 잠기기 시작하는 마찰 0.77 을 채우는 가장 긴 값
S_LEV = C_LEV / 2.016344                              # 레버 길이 배율(모델 K148_C = 2.016344)
L1, L2 = 1.774 * S_LEV, 0.391 * S_LEV                 # 긴 팔 77.4, 짧은 팔 17.1
PSI = 56.5 * DEG                                      # 굽은 각
DELTA = math.atan2(L2 * math.sin(PSI), L1 + L2 * math.cos(PSI))   # 핀이 긴 팔에서 벗어난 각
SWING_MODEL = 15.07                                   # 모델 레버 흔들림(도)

# ── 홈·리브 ──
HW = 4.0                                              # 홈 반폭(핀 반지름 3.6 + 틈 0.4)
RIB = 4.0                                             # 리브 두께(핀이 미는 힘에 뿌리가 층 사이로 버티게)
WALL_G = 2.0                                          # 리브 바깥 판 살
PIN_R, PIN_THICK = 3.6, 4.8                           # 레버 핀 반지름(홈 속, 홈 반폭 4.0 과 틈 한쪽 0.4), 뿌리 쪽 굵은 반지름

# ── 굴대·구멍 ──
POST_D = 10.0                                         # 굴대 지름(받침틀과 한 몸, 세워 뽑음)
BORE = POST_D + 0.4                                   # 도는 부품의 굴대 구멍(틈 한쪽 0.2)
HOLE_R = 3.3                                          # 앞 덮개의 꼬치 구멍 반지름(꼬치가 닿지 않고 고리가 걸려요)
FIT_R, TURN_R = K.FIT_D / 2, K.TURN_D / 2

# ── 앞뒤(z) ──
Z_PL = 3.0                                            # 받침틀 판
Z_B = 5.4                                             # 기어·피니언·큰 기어 통 뒤쪽 면
Z_GP = 10.8                                           # 판 윗면(홈은 판 속 Z_GF 까지 파여요)
Z_GF = 8.3                                            # 홈 바닥(판 속으로 2.5 파 내림: 판은 홈 밑에 2.9 남음)
Z_RIB = 14.5                                          # 리브 윗면(핀 끝보다 4.4 위: 큰 기어·레버가 함께 기울고 앞뒤로 놀아도 핀이 홈에 걸쳐 남게)
Z_HUBG = 23.5                                         # 큰 기어 통 앞면(통을 길게: 굴대에 받치는 길이 14.2). 고리·꼬치가 없어, 앞으로 끝까지 놀아도 레버 막대(25.5~) 뒤에서 끝나요
CONE_H = BORE / 2 - HOLE_R                            # 통 속 천장 비탈 높이
Z_BORE_G = Z_HUBG - 2.0 - CONE_H                      # 큰 기어 통 속 원통 끝
Z_POST_G = Z_BORE_G - 0.1                             # 큰 기어 굴대 윗면
Z_PT1 = 12.6                                          # 피니언 이 앞면(큰 기어 판 앞면 10.8 보다 1.8 앞: 큰 기어가 기울어도 피니언 목에 안 닿고, 앞으로는 이 목이 큰 기어를 막아요)
Z_PN = 24.3                                           # 피니언·팔 굴대 구멍 끝(그 앞은 꼬치만 지나는 좁은 구멍)
Z_POST_P = Z_PN - 0.2                                 # 피니언 굴대 윗면
Z_ARM = (18.3, 26.3)                                  # 손잡이 팔(피니언과 한 몸): 큰 기어 리브 위를 지나요
PEG_LEN = 40
Z_PEG = (Z_ARM[0], Z_ARM[0] + PEG_LEN)                # 손잡이 꼬치: 팔 구멍을 꿰어 뒤 끝을 팔 뒷면에 맞춤(물림 8 mm)
Z_LEV = (25.5, 29.5)                                  # 레버 막대: 큰 기어 통 앞면(25)보다 앞이라 통과 레버 사이에 손가락이 끼일 틈이 없어요
Z_LT0 = 4.4                                           # 레버 눈 통 뒤끝
Z_POST_E = Z_LEV[1] - 2.2                             # 레버 굴대 윗면(지붕 2 mm 아래 0.2)
Z_EHOLE = 2.0                                         # 레버 굴대 속 막힌 꼬치 구멍 바닥(판 밑 2 mm 남김)
RING_T = 2.0
Z_RING_P, Z_RING_E = Z_ARM[1] + 0.4, Z_LEV[1] + 0.4  # 얇은 고리 뒤면(큰 기어는 고리 없이 피니언 목·레버가 앞을 막아요)
SK_G = (25, -7.5, 17.5)                               # (길이, 뒤 끝 z, 앞 끝 z): 큰 기어 꼬치는 굴대 속에서 끝나요(받침틀만 붙잡음)
SK_P = (45, -9.6, 35.4)
SK_E = (35, Z_EHOLE, Z_EHOLE + 35)                    # 레버 굴대 꼬치: 뒤판까지 안 가고 굴대 속 막힌 구멍에 꽂혀 고리만 받쳐요
SK_H = (PEG_LEN, Z_PEG[0], Z_PEG[1])

# ── 손잡이 팔(피니언과 한 몸) ──
R_H = 22.0                                            # 손잡이 꼬치 자리(피니언 축에서)
ARM_W = 12.0
COLLAR_R = RA_P + 0.6                                 # 피니언과 팔 사이 목 반지름(이끝보다 커서 팔을 바닥에 놓고 뽑을 때 받침이 필요 없음)
HUB_R = COLLAR_R + 0.6
HAND = 10.0                                           # 손 힘(뉴턴)
# ── 레버 ──
LEV_W, EYE_R, BOSS_L = 12.0, 9.0, 7.0                 # 레버 막대 너비, 눈 통 바깥 반지름, 핀 뿌리 둥근 판 반지름
PHI_PERIOD = 360.0                                    # 큰 기어 한 바퀴 = 레버 한 번 왕복


# ═════════════════ 입체 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _clean(g):
    g = shapely.set_precision(g.buffer(0), 0.002)
    return g.simplify(0.002, preserve_topology=True)


def _pr(g, z0, z1):
    return K.prism(_clean(g), z0, z1)


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=RING_T):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 32)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _rotz(m, deg, c=(0.0, 0.0)):
    return m.translate((-c[0], -c[1], 0.0)).rotate((0.0, 0.0, deg)).translate((c[0], c[1], 0.0))


# ═════════════════ 운동(닫힌 식: 타원 홈 ∩ 레버 축 중심 원) ═════════════════
_US = np.linspace(0.0, TAU, 1440, endpoint=False)


def _ell_pt(u, phi):
    """홈 가운데선 위 매개변수 u 의 점(큰 기어 축 중심 좌표, 기어가 phi 라디안 돌았을 때)"""
    x, y = A_E * np.cos(u), B_E * np.sin(u)
    c, s = math.cos(phi), math.sin(phi)
    return x * c - y * s, x * s + y * c


def _reach_err(u, phi):
    px, py = _ell_pt(u, phi)
    return (px - EV[0]) ** 2 + (py - EV[1]) ** 2 - C_LEV ** 2


def _roots(phi):
    """원과 홈이 만나는 매개변수 u 목록(두 개: 위쪽 가지·아래쪽 가지)"""
    f = _reach_err(_US, phi)
    out = []
    for i in np.where(f * np.roll(f, -1) < 0)[0]:
        lo, hi = _US[i], _US[i] + (_US[1] - _US[0])
        flo = f[i]
        for _ in range(45):
            mid = (lo + hi) / 2
            fm = _reach_err(mid, phi)
            if flo * fm <= 0:
                hi = mid
            else:
                lo, flo = mid, fm
        out.append((lo + hi) / 2)
    return out


def pin_state(phi_deg, br=0):
    """큰 기어를 phi_deg(반시계가 +) 돌렸을 때 핀의 자리와 힘 방향.
    br 0 = 핀이 큰 기어 축과 레버 축을 잇는 선 위쪽 가지, 1 = 아래쪽 가지(거의 거울 모양, 막음 기둥 때문에 끼울 수 없음).
    돌려주는 것: pin(뒤판 좌표), alpha(레버 축에서 핀까지의 방향, 라디안), n(홈 벽 법선), t(홈 접선), u"""
    phi = phi_deg * DEG
    best = None
    for u in _roots(phi):
        px, py = _ell_pt(u, phi)
        al = math.atan2(py - EV[1], px - EV[0]) % TAU
        if (br == 0) == (al < math.pi):
            best = (u, px, py, al)
    u, px, py, al = best
    n0 = np.array([math.cos(u) / A_E, math.sin(u) / B_E])
    n0 /= np.linalg.norm(n0)
    c, s = math.cos(phi), math.sin(phi)
    n = np.array([n0[0] * c - n0[1] * s, n0[0] * s + n0[1] * c])
    return dict(pin=(G0[0] + px, G0[1] + py), rel=(px, py), alpha=al, n=n, t=np.array([-n[1], n[0]]), u=u)


@lru_cache(None)
def swing_table(br=0):
    """기어 각 0~360 도(1도 간격) → 레버 핀 방향(도). 끝값 = 첫값(주기가 정확히 닫힘)"""
    return tuple(math.degrees(pin_state(float(k), br)["alpha"]) for k in range(361))


def lever_alpha(phi_deg, br=0):
    return math.degrees(pin_state(phi_deg, br)["alpha"])


def lever_body_angle(phi_deg, br=0):
    """레버 몸(긴 팔 방향) 각(도)"""
    return lever_alpha(phi_deg, br) - DELTA / DEG


def lever_points(phi_deg, br=0):
    """(굽은점 J, 핀 끝) 뒤판 좌표"""
    a = lever_body_angle(phi_deg, br) * DEG
    j = (E0[0] + L1 * math.cos(a), E0[1] + L1 * math.sin(a))
    pn = (j[0] + L2 * math.cos(a + PSI), j[1] + L2 * math.sin(a + PSI))
    return j, pn


def pinion_angle(phi_deg):
    """피니언 이 윤곽을 돌린 각(도, 반시계가 +): 큰 기어가 반시계로 phi 돌면 피니언은 시계로 4 phi. 0 도에서 피니언 이 틈이 큰 기어 쪽을 봄"""
    return 15.0 - RATIO * phi_deg


TAB = swing_table(0)
SWING = max(TAB) - min(TAB)
ALPHA_LO, ALPHA_HI = min(TAB), max(TAB)


# ═════════════════ 기어 윤곽·홈 ═════════════════
@lru_cache(None)
def gear_big0():
    """큰 기어 이 윤곽(이 가운데가 0도·7.5도 …)"""
    return K.CM.involute_gear(Z_G, M, s=math.pi * M / 2 - BL, ra=RA_G, rf=RF_G)


@lru_cache(None)
def gear_pin0():
    return K.CM.involute_gear(Z_P, M, s=math.pi * M / 2 - BL, ra=RA_P, rf=RF_P)


@lru_cache(None)
def ellipse_fill():
    t = np.linspace(0.0, TAU, 360, endpoint=False)
    return Polygon(np.c_[A_E * np.cos(t), B_E * np.sin(t)])


def ell_off(d):
    """타원 가운데선을 d 만큼(바깥 +, 안쪽 −) 옮긴 채워진 모양"""
    return ellipse_fill().buffer(d, 64)


@lru_cache(None)
def ribs_plan():
    outer = ell_off(HW + RIB).difference(ell_off(HW))
    inner = ell_off(-HW).difference(ell_off(-HW - RIB))
    return unary_union([outer, inner])


@lru_cache(None)
def groove_plan():
    return ell_off(HW).difference(ell_off(-HW))


def _spokes(n, w, r, a0=22.5):
    return unary_union([LineString([(0, 0), (r * math.cos((a0 + 360.0 / n * k) * DEG), r * math.sin((a0 + 360.0 / n * k) * DEG))]).buffer(w / 2, 24, cap_style=2) for k in range(n)])


HUB_G, SPOKE_W, WIN_MIN = 9.5, 6.0, 60.0


@lru_cache(None)
def windows_plan():
    """판의 바퀴살 창: 리브 바깥 판살 2 mm 밖과 이뿌리 3.2 안쪽 사이, 리브 안쪽 판살 안과 통 둘레 사이(살 8개 너비 6)"""
    band = HW + RIB + WALL_G
    sp = _spokes(8, SPOKE_W, 80.0)
    out_w = circ(RF_G - 3.2, n=180).difference(ell_off(band)).difference(sp)
    in_w = ell_off(-band).difference(circ(HUB_G + 2.5, n=96)).difference(sp)
    pieces = []
    for g in (out_w, in_w):
        for p in getattr(g, "geoms", [g]):
            q = p.buffer(-1.5).buffer(1.5)
            for r in getattr(q, "geoms", [q]):
                if r.area >= WIN_MIN:
                    pieces.append(r)
    return unary_union(pieces)


@lru_cache(None)
def big_plan():
    """큰 기어 판(위에서 본 모양): 이 + 바퀴살 창을 뺌(통 구멍은 입체에서)"""
    return gear_big0().difference(windows_plan())


# ═════════════════ 부품 입체 ═════════════════
@lru_cache(None)
def big_asm():
    """큰 기어: 이 48 판 + 홈 리브 둘 + 통(앞이 덮인 막힌 굴대 구멍). 뒤쪽 면 z = Z_B"""
    m = _pr(big_plan(), Z_B, Z_GP) + _pr(ribs_plan(), Z_GP - 0.2, Z_RIB) + _cyl(HUB_G, Z_B, Z_HUBG, n=96) - _pr(groove_plan(), Z_GF, Z_GP + 0.1)
    bore = _cyl(BORE / 2, Z_B - 1, Z_BORE_G, n=96) + _cone(BORE / 2, HOLE_R, Z_BORE_G - 0.01, Z_BORE_G + CONE_H, n=96) + _cyl(HOLE_R, Z_BORE_G + CONE_H - 0.02, Z_HUBG + 1, n=48)
    return m - bore


def big_print():
    return _place(big_asm())


@lru_cache(None)
def arm_plan():
    return unary_union([circ(HUB_R), LineString([(0, 0), (R_H, 0)]).buffer(ARM_W / 2, 32), circ(ARM_W / 2, (R_H, 0), 48)])


@lru_cache(None)
def pinarm_asm():
    """피니언과 손잡이 팔(한 몸, 로컬: 피니언 굴대 가운데 원점, 팔이 +x): 이 12 판(뒤쪽 면 z = Z_B) + 목 + 팔 − 굴대 구멍 − 앞쪽 좁은 꼬치 구멍 − 손잡이 꼬치 구멍"""
    m = _pr(gear_pin0(), Z_B, Z_PT1) + _cyl(COLLAR_R, Z_PT1 - 0.01, Z_ARM[0] + 0.01, n=96) + _pr(arm_plan(), *Z_ARM)
    m = m - _cyl(BORE / 2, Z_B - 1, Z_PN, n=96) - _cyl(HOLE_R, Z_PN - 0.5, Z_ARM[1] + 1, n=48)
    return m - _cyl(FIT_R, Z_ARM[0] - 1, Z_ARM[1] + 1, R_H, 0.0, 48)


def pinarm_print():
    """팔 앞면을 바닥에: 목이 이끝보다 커서 이도 목 위에 얹혀요(받침 없음)"""
    return _place(pinarm_asm().rotate((180.0, 0.0, 0.0)))


BLOCK_R = 5.0                                         # 레버 막음 기둥: 레버를 아래쪽 가지(핀이 홈의 다른 교차점)로 끼우면 막대가 이 기둥에 얹혀 못 끼워요
BLOCK_C = (E0[0] + 16.0 * math.cos(217 * DEG), E0[1] + 16.0 * math.sin(217 * DEG))
Z_BLOCK = Z_LEV[0] + 2.0
FH = 40.0                                             # 받침틀 판 위아래 반폭(굴대 줄 70 에서 ±): 꼬치를 뽑는 힘을 줄이려고 넓게
Z_GUARD = Z_PT1 + 1.0                                 # 물림 가리개 윗면


@lru_cache(None)
def guard_plan():
    """이가 물려 들어가는 쪽(두 기어 사이 위쪽 쐐기)을 채우는 낮은 턱: 피니언 이끝에서 1.5, 큰 기어 이끝에서 1.0 띄우고 2 mm 보다 가는 끝은 잘라요"""
    g = box(P0[0] + 2.0, P0[1], -30.0, P0[1] + 22.0).difference(circ(RA_P + 1.5, P0, 180)).difference(circ(RA_G + 1.0, G0, 360))
    g = g.buffer(-1.05, 32).buffer(1.05, 32)
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


@lru_cache(None)
def frame_plan():
    bar = box(P0[0] - 14.0, P0[1] - FH, E0[0] + 12.0, P0[1] + FH)
    return unary_union([bar, circ(12.0, E0)])


@lru_cache(None)
def frame_asm():
    """받침틀: 판 + 굴대 셋(핀니언 D6·큰 기어 K6 은 속 꼬치 구멍이 뒤판까지 뚫림, 레버 굴대는 막힌 꼬치 구멍) + 물림 가리개. 뒤쪽 면이 z = 0"""
    m = _pr(frame_plan(), 0.0, Z_PL) + _pr(guard_plan(), Z_PL - 0.2, Z_GUARD)
    m = m + _cyl(BLOCK_R, Z_PL - 0.2, Z_BLOCK, *BLOCK_C, 48)
    for c, zt in ((P0, Z_POST_P), (G0, Z_POST_G), (E0, Z_POST_E)):
        m = m + _cyl(POST_D / 2, Z_PL - 0.2, zt, *c, 64) + _cone(POST_D / 2 + 0.6, POST_D / 2, Z_PL - 0.01, Z_PL + 0.6, *c, 64)
        m = m - _cyl(FIT_R, -1.0 if c is not E0 else Z_EHOLE, zt + 1.0, *c, 32)
    return m


def frame_print():
    return _place(frame_asm())


@lru_cache(None)
def lever_plan_local():
    """레버 위에서 본 모양(레버 축이 원점, 긴 팔이 +x)"""
    pts = [(0.0, 0.0), (L1, 0.0), (L1 + L2 * math.cos(PSI), L2 * math.sin(PSI))]
    return unary_union([LineString(pts).buffer(LEV_W / 2, 32), circ(EYE_R, n=96), circ(BOSS_L, pts[2], 64)])


PIN_LOCAL = (L1 + L2 * math.cos(PSI), L2 * math.sin(PSI))
Z_PIN0, Z_FLARE0 = Z_GF + 1.8, 19.4                 # 핀 끝(홈 바닥 위 1.8, 리브 윗면 아래 4.4), 뿌리 비탈 시작


@lru_cache(None)
def lever_asm():
    """레버(로컬): 막대 + 눈 통(굴대에 끼는 긴 통, 앞이 덮임) + 핀(홈 속 가는 핀 + 뿌리 비탈 + 굵은 뿌리)"""
    m = _pr(lever_plan_local(), *Z_LEV) + _cyl(EYE_R, Z_LT0, Z_LEV[0] + 0.2, n=96)
    m = m + _cyl(PIN_R, Z_PIN0, Z_FLARE0 + 0.01, *PIN_LOCAL, n=48) + _cone(PIN_R, PIN_THICK, Z_FLARE0, Z_LEV[0] + 0.3, *PIN_LOCAL, n=48)
    return m - _cyl(BORE / 2, Z_LT0 - 1, Z_LEV[1] - 2.0, n=96) - _cyl(HOLE_R, Z_LEV[1] - 2.1, Z_LEV[1] + 1, n=48)


def lever_print():
    return _place(lever_asm().rotate((180.0, 0.0, 0.0)))


# ═════════════════ 운동 분석: 전달각·잠김·헛돎 ═════════════════
def _cross(u, v):
    return float(u[0] * v[1] - u[1] * v[0])


def contact_geometry(phi_deg, br=0):
    """핀 자리에서: 레버 팔(E→핀) r, 레버가 도는 방향 단위벡터 tau, 홈 법선 n, 접선 t, 기어 쪽 팔(p, n)"""
    s = pin_state(phi_deg, br)
    p = np.array(s["rel"])
    r = p - np.array(EV)
    cr = float(np.linalg.norm(r))
    er = r / cr
    tau = np.array([-er[1], er[0]])
    return dict(p=p, r=r, cr=cr, tau=tau, n=s["n"], t=s["t"], alpha=s["alpha"],
                cosb=abs(float(s["n"] @ tau)), arm=abs(_cross(p, s["n"])))


def lever_rate(phi_deg, br=0, h=0.05):
    """기어가 1 라디안 돌 때 레버가 도는 각(라디안): 수치 미분"""
    a1 = pin_state(phi_deg + h, br)["alpha"]
    a0 = pin_state(phi_deg - h, br)["alpha"]
    return (((a1 - a0 + math.pi) % TAU) - math.pi) / (2 * h * DEG)


R_BEAR = BORE / 2                                     # 레버 눈 구멍 반지름(굴대 둘레 마찰 팔)


def lock_mu(phi_deg, w=1, br=0):
    """큰 기어가 w(+1 반시계, −1 시계)로 돌며 핀이 레버를 밀 때, 모든 접촉(핀↔홈, 레버 눈↔굴대)에 같은 마찰 계수 μ 를 쓰면
    레버를 밀 수 있는 돌림힘이 0 이 되는 가장 작은 μ(잠기기 시작하는 마찰 계수). 마찰은 미끄러지는 방향의 반대로, 힘 줄은 벽 법선에서 기울어요."""
    g = contact_geometry(phi_deg, br)
    p, r, n, t, tau = g["p"], g["r"], g["n"], g["t"], g["tau"]
    adot = lever_rate(phi_deg, br) * w
    vpin = adot * g["cr"] * tau
    vg = w * np.array([-p[1], p[0]])
    sig = 1.0 if float(vg @ n) >= 0 else -1.0
    sf = 1.0 if float((vpin - vg) @ t) >= 0 else -1.0
    sgn = 1.0 if adot >= 0 else -1.0
    g0 = sgn * _cross(r, sig * n)
    g1 = -sgn * sf * _cross(r, t)
    if g0 <= 0:
        return 0.0
    for mu in np.arange(0.0, 6.0, 0.005):
        if g0 + mu * g1 - mu * R_BEAR * math.sqrt(1 + mu * mu) <= 0:
            return float(mu)
    return 6.0


@lru_cache(None)
def lock_scan(br=0, step=1.0):
    """기어 한 바퀴 × 두 방향에서 잠기기 시작하는 마찰 계수의 가장 작은 값과 그 자리, 전달각(홈 법선과 레버 움직임 방향 사이 각) 가장 큰 값"""
    best, where, bmax = 9.0, None, 0.0
    for k in range(int(360 / step)):
        ph = k * step
        bmax = max(bmax, math.degrees(math.acos(min(1.0, contact_geometry(ph, br)["cosb"]))))
        for w in (1, -1):
            v = lock_mu(ph, w, br)
            if v < best:
                best, where = v, (ph, w)
    return best, where, bmax


@lru_cache(None)
def dead_points(br=0, step=1.0):
    """레버가 큰 기어를 거꾸로 돌려 줄 수 없는 자리(기어 쪽 팔 arm 이 거의 0, 레버 흔들림 끝): (arm 가장 작은 값, 그 자리 기어 각들)"""
    arms = [(contact_geometry(k * step, br)["arm"], k * step) for k in range(int(360 / step))]
    low = min(a for a, _ in arms)
    pts = [ph for a, ph in arms if a < 1.5]
    return low, pts


@lru_cache(None)
def hand_loads(phi, br=0):
    """손 10 N(레버 끝과 손잡이 꼬치)을 서로 맞서게 가장 세게 줄 때 한 자리(기어 각 phi)의 힘. 두 손 한계 가운데 작은 쪽이 힘을 정해요(죽은 점에서 한 손이 이기면 다른 손 한계).
    돌려주는 것: 가장 나쁜 마찰 방향·벽 조합의 (핀이 받는 힘 크기 N, 이의 수직 힘 F, 핀이 받는 힘 벡터, 이가 큰 기어를 미는 힘 벡터)"""
    g = contact_geometry(phi, br)
    p, r, n, t = g["p"], g["r"], g["n"], g["t"]
    rbg, rbp = RP_G * math.cos(20 * DEG), RP_P * math.cos(20 * DEG)
    cap_h = HAND * R_H / rbp                              # 피니언 쪽 손이 낼 수 있는 이 힘
    best = None
    for sig, sf, mu in itertools.product((1.0, -1.0), (1.0, -1.0), (0.0, 0.5)):
        d = sig * n + sf * mu * t
        kl, kg = abs(_cross(r, d)), abs(_cross(p, d))
        n_l = HAND * g["cr"] / kl if kl > 1e-9 else 1e9
        n_h = cap_h * rbg / kg if kg > 1e-9 else 1e9
        nn = min(n_l, n_h)
        fnt = nn * kg / rbg
        fp = nn * d
        up = 1.0 if _cross(p, d) >= 0 else -1.0
        fm = fnt * np.array([math.sin(20 * DEG), up * math.cos(20 * DEG)])
        if best is None or nn > best[0]:
            best = (nn, fnt, fp, fm, sig, sf, mu)
    return best


def tooth_root_t(gear_geom, rf):
    ring = circ(rf + 0.3, n=360).exterior
    g_in = gear_geom.intersection(ring.buffer(0.01))
    return max(p.length for p in getattr(g_in, "geoms", [g_in])) / 2


# ═════════════════ 자세별 입체 ═════════════════
K_ARM = 2                                             # 팔 방향을 피니언 이 0도 자리에서 60도 × 2 돌린 곳에 둠


def arm_angle(phi):
    return pinion_angle(phi) + 60.0 * K_ARM


def big_at(phi):
    return _rotz(big_asm(), phi).translate((G0[0], G0[1], 0.0))


def pinarm_at(phi):
    """피니언·팔 한 몸: 팔 방향 = 피니언 각 + 120도(이 12개라 120도 돌려도 이 모양이 같아요)"""
    return _rotz(pinarm_asm(), arm_angle(phi)).translate((P0[0], P0[1], 0.0))


def peg_xy(phi):
    a = arm_angle(phi) * DEG
    return (P0[0] + R_H * math.cos(a), P0[1] + R_H * math.sin(a))


def peg_at(phi):
    return _sk(*peg_xy(phi), SK_H[1], SK_H[2])


def lever_at(phi, br=0, dx=0.0, dy=0.0):
    return _rotz(lever_asm(), lever_body_angle(phi, br)).translate((E0[0] + dx, E0[1] + dy, 0.0))


def sk_G():
    return _sk(*G0, SK_G[1], SK_G[2])


def sk_P():
    return _sk(*P0, SK_P[1], SK_P[2])


def sk_E():
    return _sk(*E0, SK_E[1], SK_E[2])


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for p in (P0, G0):
        b = b - _cyl(FIT_R, -K.BOARD_T - 1, 1, *p, 32)
    return b


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


def static_solids():
    return [("받침틀", frame_asm()), ("큰 기어 꼬치", sk_G()), ("피니언 꼬치", sk_P()), ("레버 꼬치", sk_E()),
            ("고리(피니언)", _ring(*P0, Z_RING_P)), ("고리(레버)", _ring(*E0, Z_RING_E)),
            ("뒤판", board_solid()), ("바닥판", base_solid())]


def movers_at(phi):
    out = [("큰 기어", big_at(phi)), ("피니언·손잡이 팔", pinarm_at(phi)), ("손잡이 꼬치", peg_at(phi))]
    return out + [("레버", lever_at(phi, 0))]


def _bb_apart(a, b, pad=0.0):
    x, y = a.bounding_box(), b.bounding_box()
    return any(x[i] > y[i + 3] + pad or y[i] > x[i + 3] + pad for i in range(3))


def ov(a, b):
    return 0.0 if _bb_apart(a, b) else vol(a ^ b)


PHIS = [k * 30.0 + (k % 4) * 1.875 for k in range(12)]       # 30도 간격에 이 맞물림 자리(7.5도 한 주기)를 섞음


@lru_cache(None)
def overlaps():
    """움직이는 부품 쌍과 고정 부품 × 기어 각 12곳(30도 간격) 입체 겹침(레버는 위쪽 가지: 아래쪽은 막음 기둥이 막음)"""
    st = static_solids()
    worst, bad, n = 0.0, [], 0
    for phi in PHIS:
        mv = movers_at(phi)
        for i, (ni, mi) in enumerate(mv):
            for j in range(i + 1, len(mv)):
                nj, mj = mv[j]
                if "가지" in ni and "가지" in nj:
                    continue
                v = ov(mi, mj)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{ni} · {nj}(기어 {phi:.0f}도) {v:.3f}")
            for sn, sm in st:
                v = ov(mi, sm)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{ni} · {sn}(기어 {phi:.0f}도) {v:.3f}")
    return bad, worst, n


# ═════════════════ 자세별 평면 모양(그림·검사용) ═════════════════
def _at(g, deg, c):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), *c)


def big_plan_at(phi, with_ribs=True):
    g = _at(big_plan(), phi, G0)
    return g.difference(circ(BORE / 2, G0)) if not with_ribs else g.difference(circ(BORE / 2, G0))


def ribs_plan_at(phi):
    return _at(ribs_plan(), phi, G0)


def groove_plan_at(phi):
    return _at(groove_plan(), phi, G0)


def pin_plan_at(phi):
    return _at(gear_pin0(), pinion_angle(phi), P0).difference(circ(BORE / 2, P0))


def arm_plan_at(phi):
    return _at(arm_plan(), arm_angle(phi), P0)


def lever_plan_at(phi, br=0):
    return _at(lever_plan_local(), lever_body_angle(phi, br), E0)


def pin_xy_at(phi, br=0):
    return pin_state(phi, br)["pin"]


# ═════════════════ 힘이 지나가는 길(손 10 N 으로 억지로 돌릴 때) ═════════════════
Z_MESH = (Z_B + Z_GP) / 2                            # 이가 맞물려 미는 높이
Z_PINC = (Z_PIN0 + Z_RIB) / 2                        # 핀이 홈 벽을 미는 높이
Z_GRIP = SK_H[2] - 7.5                               # 손가락이 손잡이 꼬치를 쥐는 높이
STRESS_PHI = [1.0 * k for k in range(360)]          # 1도마다(레버 끝 죽은 점 둘레도 촘촘히)


def ring_modulus(d_out, d_in):
    return math.pi * (d_out ** 4 - d_in ** 4) / (32 * d_out)


def pin_stress(F):
    """레버 핀(세워 뽑음): 핀이 벽을 미는 높이 Z_PINC 에서 위쪽 단면마다 힘 × 거리 ÷ 단면 계수의 최댓값(N/mm²)"""
    best = 0.0
    for z in np.arange(Z_PINC + 0.1, Z_LEV[0] + 0.3, 0.1):
        if z <= Z_FLARE0:
            r = PIN_R
        else:
            r = min(PIN_THICK, PIN_R + (z - Z_FLARE0))
        best = max(best, F * (z - Z_PINC) / (math.pi * r ** 3 / 4))
    return best


@lru_cache(None)
def post_loads(phi):
    """한 자리의 굴대 셋·레버·팔에 걸리는 힘(벡터, 높이)을 모아 가장 나쁜 조합의 값을 돌려줌"""
    nn, fnt, fp, fm, sig, sf, mu = hand_loads(phi)
    g = contact_geometry(phi)
    hand_l = -(_cross(g["r"], fp) / g["cr"]) * g["tau"]               # 레버 끝에서 손이 미는 힘(돌림힘을 맞춤)
    ang = arm_angle(phi) * DEG
    tang = np.array([-math.sin(ang), math.cos(ang)])
    hand_p = (fnt * RP_P * math.cos(20 * DEG) / R_H) * tang          # 손잡이 꼬치를 미는 손 힘(돌림힘 맞춤): 이 힘 × 이 반지름
    f_on_pin = -fm                                                    # 피니언이 받는 이의 힘
    return dict(N=nn, fnt=fnt, fp=fp, fm=fm, hand_l=hand_l, hand_p=hand_p, f_on_pin=f_on_pin, g=g, hl=float(np.linalg.norm(hand_l)), hp=float(np.linalg.norm(hand_p)))


def _mom(items, z0):
    """(벡터 힘, 높이) 목록의 평면 굽힘 모멘트 벡터 크기(높이 z0 기준)와 합힘"""
    mx = sum(f[0] * (z - z0) for f, z in items)
    my = sum(f[1] * (z - z0) for f, z in items)
    sx = sum(f[0] for f, z in items)
    sy = sum(f[1] for f, z in items)
    return math.hypot(mx, my), math.hypot(sx, sy)


E_PLA, E_BAMBOO = 3500.0, 15000.0                    # 출력 플라스틱(낮게)·대나무(높게) 굳기(1 제곱밀리미터당 뉴턴): 꼬치가 굽힘을 가장 많이 나눠 받게 잡음
I_POST = math.pi * (POST_D ** 4 - K.FIT_D ** 4) / 64
I_SK = math.pi * K.SKEWER_D ** 4 / 64
SK_SHARE = E_BAMBOO * (K.SKEWER_D / 2) / (E_PLA * I_POST + E_BAMBOO * I_SK)   # 굴대 뿌리 모멘트 1 당 굴대 속 꼬치 바깥 면 응력(같이 휘는 두 막대)


@lru_cache(None)
def stress_path():
    """손 10 N 두 개가 맞서 억지로 돌릴 때(레버 끝과 손잡이 꼬치, 가장 센 방향 조합) 부품별 응력의 기어 한 바퀴 위 최댓값과 한계"""
    b = Z_GP - Z_B
    tp_ = tooth_root_t(gear_pin0(), RF_P)
    tg_ = tooth_root_t(gear_big0(), RF_G)
    zsk = math.pi * K.SKEWER_D ** 3 / 32
    zpost = ring_modulus(POST_D, K.FIT_D)
    zbar = (Z_LEV[1] - Z_LEV[0]) * LEV_W ** 2 / 6
    ztube = ring_modulus(2 * EYE_R, BORE)
    worst = {}

    def up(k, v, where):
        if v > worst.get(k, (0.0, None))[0]:
            worst[k] = (v, where)

    for phi in STRESS_PHI:
        d = post_loads(phi)
        fnt, nn = d["fnt"], d["N"]
        up("피니언 이뿌리", 6 * fnt * (RA_P - RF_P) / (b * tp_ ** 2), phi)
        up("큰 기어 이뿌리", 6 * fnt * (RA_G - RF_G) / (b * tg_ ** 2), phi)
        up("레버 핀(세워 뽑음)", pin_stress(float(np.linalg.norm(d["fp"]))), phi)
        pe = [(d["fp"], Z_PINC), (d["hand_l"], Z_LEV[1])]
        m_e, r_e = _mom(pe, Z_PL)
        up("레버 굴대(받침틀과 한 몸, 세워 뽑음)", m_e / zpost, phi)
        up("레버 눈 통 뿌리(세워 뽑음)", r_e * (Z_LEV[0] - Z_LT0) / ztube, phi)
        pg = [(d["fm"], Z_MESH), (-d["fp"], Z_PINC)]
        m_g = _mom(pg, Z_PL)[0]
        up("큰 기어 굴대(받침틀과 한 몸, 세워 뽑음)", m_g / zpost, phi)
        pp = [(d["f_on_pin"], Z_MESH), (d["hand_p"], Z_GRIP)]
        m_p = _mom(pp, Z_PL)[0]
        up("피니언 굴대(받침틀과 한 몸, 세워 뽑음)", m_p / zpost, phi)
        up("굴대 속 꼬치(굴대와 함께 휨)", max(m_e, m_g, m_p) * SK_SHARE, phi)
    hand_peg = HAND
    out = {k: (v[0], v[1]) for k, v in worst.items()}
    out["레버 막대(눕혀 뽑음, 결 방향)"] = (HAND * C_LEV / 4 / zbar, None)       # 손이 막대 가운데를 잡고 밀 때 핀과 손 사이 굽힘(핀 쪽 힘은 손 돌림힘으로 정해져요)
    out["손잡이 꼬치 휨(손가락에서 팔 앞면까지)"] = (hand_peg * (Z_GRIP - Z_ARM[1]) / zsk, None)
    t_ar = Z_ARM[1] - Z_ARM[0]
    out["손잡이 팔 뿌리(눕혀 뽑음, 결 방향)"] = (hand_peg * (R_H - HUB_R) / (t_ar * ARM_W ** 2 / 6) + hand_peg * (Z_GRIP - (Z_ARM[0] + Z_ARM[1]) / 2) / (ARM_W * t_ar ** 2 / 6), None)
    zc = ring_modulus(2 * COLLAR_R, BORE)
    fmax = max(post_loads(p)["fnt"] for p in STRESS_PHI)
    out["피니언과 팔 사이 목(층 사이)"] = (fmax * (Z_ARM[0] - Z_MESH) / zc + hand_peg * (Z_GRIP - Z_ARM[0]) / zc, None)
    fpin = max(float(np.linalg.norm(post_loads(p)["fp"])) for p in STRESS_PHI)
    h_r = Z_PINC - Z_GP
    out["홈 리브 뿌리(세워 뽑음, 층 사이)"] = (fpin * h_r / ((2 * PIN_R + h_r) * RIB ** 2 / 6), None)   # 핀 힘이 리브에 퍼지는 길이 = 핀 지름 + 높이(45도로 한쪽만 퍼진다고 낮게 잡음)
    return out


STRESS_LIM = {"피니언 이뿌리": 15.0, "큰 기어 이뿌리": 15.0, "레버 핀(세워 뽑음)": 10.0, "레버 굴대(받침틀과 한 몸, 세워 뽑음)": 10.0, "레버 눈 통 뿌리(세워 뽑음)": 10.0,
              "큰 기어 굴대(받침틀과 한 몸, 세워 뽑음)": 10.0, "피니언 굴대(받침틀과 한 몸, 세워 뽑음)": 10.0, "레버 막대(눕혀 뽑음, 결 방향)": 15.0,
              "손잡이 꼬치 휨(손가락에서 팔 앞면까지)": 35.0, "손잡이 팔 뿌리(눕혀 뽑음, 결 방향)": 15.0, "피니언과 팔 사이 목(층 사이)": 10.0,
              "굴대 속 꼬치(굴대와 함께 휨)": 35.0, "홈 리브 뿌리(세워 뽑음, 층 사이)": 10.0}


# ═════════════════ 받침틀을 붙잡는 꼬치(뽑는 힘·자르는 힘) ═════════════════
PEG_PULL = 15.0                                       # 꼭 끼운 꼬치 하나가 뽑히기 시작하는 힘(뉴턴, n133·n134·n136 과 같음)
ANCHORS = (P0, G0)                                    # 뒤판 구멍까지 가는 꼬치(굴대 속)


def _peg_pull(loads, anchors, plan):
    """받침틀 판이 뒤판에 대여 있고 꼬치만 붙잡음(뽑는 힘만). loads = [((x, y, z), (Fx, Fy, Fz))] 가 함께 걸릴 때 판 둘레(볼록 껍질)의 변 하나를 축으로
    앞이 들리려 하면 꼬치가 받는 가장 큰 뽑는 힘(굳은 판이 돌며 축에서 먼 꼬치일수록 많이 받음, 비례 나눔) — n133·n134 와 같은 셈"""
    hull = list(orient(plan.convex_hull).exterior.coords)[:-1]
    cen = np.array(plan.centroid.coords[0])
    best = (0.0, None)
    for i in range(len(hull)):
        q, q2 = np.array(hull[i]), np.array(hull[(i + 1) % len(hull)])
        e = (q2 - q) / np.linalg.norm(q2 - q)
        nv = np.array([-e[1], e[0]])
        if np.dot(cen - q, nv) < 0:
            nv = -nv
        a = np.array([e[0], e[1], 0.0])
        if a[0] * nv[1] - a[1] * nv[0] < 0:
            a = -a
        Ma = sum(float(np.dot(np.cross(np.array(P, float) - np.array([q[0], q[1], 0.0]), np.array(F, float)), a)) for P, F in loads)
        if Ma <= 0:
            continue
        ds = [float(np.dot(np.array(h) - q, nv)) for h in anchors]
        T = Ma * max(ds) / sum(d * d for d in ds)
        if T > best[0]:
            best = (T, i)
    return best


@lru_cache(None)
def anchor_pull():
    """받침틀을 뒤판에서 떼려 할 때 꼬치 하나가 받는 가장 큰 뽑는 힘. 손 하나(손잡이 쥐는 자리 또는 레버 핀 쪽 끝, 어느 방향이든, n133 과 같음)와
    억지로 돌리는 두 손(레버 끝을 잡고 손잡이를 맞서 돌림: 두 손 힘은 판과 나란한 방향) 두 경우. 다른 힘(이·핀·굴대)은 모두 받침틀 안에서 서로 지워져요"""
    dirs = [(HAND, 0, 0), (-HAND, 0, 0), (0, HAND, 0), (0, -HAND, 0), (0, 0, HAND), (0, 0, -HAND)]
    plan = frame_plan()
    one, two = (0.0, None), (0.0, None)
    for k in range(0, 360, 15):
        phi = float(k)
        hx, hy = peg_xy(phi)
        ph = (hx, hy, Z_GRIP)
        j, pn = lever_points(phi, 0)
        pl = (pn[0], pn[1], (Z_LEV[0] + Z_LEV[1]) / 2)
        for F in dirs:
            for where, pt in (("손잡이", ph), ("레버", pl)):
                T = _peg_pull([(pt, F)], ANCHORS, plan)[0]
                if T > one[0]:
                    one = (T, (phi, where, F))
            if F[2] != 0:
                continue
            for F2 in dirs[:4]:
                T2 = _peg_pull([(ph, F), (pl, F2)], ANCHORS, plan)[0]
                if T2 > two[0]:
                    two = (T2, (phi, F, F2))
    return one, two


# ═════════════════ 맞물림 끼임(n130 방식: 손가락 지름 16 이 4분의 1 눌린 12 mm 자리) ═════════════════
def nip_squeeze(d_f, torque):
    """들어가는 쪽 쐐기(위쪽)에 지름 d_f 원(눌린 손가락)이 두 이끝 원에 닿아 끼었을 때: 손가락 가운데, 두 기어가 손가락을 누르는 힘(뉴턴).
    피니언은 손 돌림힘 torque 를 받아 시계, 큰 기어는 이를 통해 반시계로 돌며 두 이끝이 손가락을 쐐기 안으로 끌어당겨요(끄는 힘 = 돌림힘 ÷ 이끝 반지름, 두 쪽 모두 가장 세게).
    손가락의 힘 평형: N1 u1 + N2 u2 + T (t1 + t2) = 0 을 풀어요"""
    r1, r2 = RA_P + d_f / 2, RA_G + d_f / 2
    x = (r1 ** 2 - r2 ** 2 + CD ** 2) / (2 * CD)
    y = math.sqrt(max(r1 ** 2 - x ** 2, 0.0))
    u1 = np.array([x, y]) / r1
    u2 = np.array([x - CD, y]) / r2
    t1 = np.array([u1[1], -u1[0]])                    # 피니언 시계: 이끝 속도 방향
    t2 = np.array([-u2[1], u2[0]])                    # 큰 기어 반시계
    T = torque / RA_P
    rhs = -(T * t1 + T * t2)
    det = u1[0] * u2[1] - u1[1] * u2[0]
    n1 = (rhs[0] * u2[1] - rhs[1] * u2[0]) / det
    n2 = (u1[0] * rhs[1] - u1[1] * rhs[0]) / det
    return dict(c=(P0[0] + x, P0[1] + y), N1=n1, N2=n2, squeeze=max(n1, n2), t1=t1, t2=t2)


@lru_cache(None)
def nip_guard():
    """물림 가리개가 막는지: 눌린 손가락(12 mm 원)이 끼는 자리와 가리개가 겹치는 넓이, 가리개 맨 아래 끝에서 두 이끝 원까지 남는 틈(손가락이 지나갈 수 있는 가장 넓은 곳)"""
    sq = nip_squeeze(0.75 * FING_D, HAND * R_H)
    gp = guard_plan()
    blocked = circ(0.75 * FING_D / 2, sq["c"], 48).intersection(gp).area
    pts = list(gp.exterior.coords)
    q = min(pts, key=lambda t: t[1])
    dp = math.hypot(q[0] - P0[0], q[1] - P0[1]) - RA_P
    dg = math.hypot(q[0] - G0[0], q[1] - G0[1]) - RA_G
    band = max(gp.distance(circ(RA_P, P0, 180).exterior), gp.distance(circ(RA_G, G0, 360).exterior))
    return dict(sq=sq, blocked=blocked, tip=q, dp=dp, dg=dg, gap=max(dp, dg), band=band, h=q[1] - P0[1])


# ═════════════════ 레버 둘레 닫히는 틈 ═════════════════
TIP_D = 14.0                                          # 이보다 좁은 틈새로는 손끝이 들어가지 못함(n133 과 같음)


@lru_cache(None)
def lever_gaps():
    """레버와 같은 앞뒤 높이에 있는 고정 부품(막음 기둥) 사이 평면 거리의 가장 작은·가장 큰 값(기어 한 바퀴 2도마다; 레버 눈 통 둘레는 일정한 틈이라 뺌)과,
    앞뒤로 겹치지 않는 이웃과의 앞뒤 틈(큰 기어 통 앞면·리브 윗면·받침틀 판)"""
    blk = circ(BLOCK_R, BLOCK_C, 48)
    eye = circ(EYE_R + 0.3, E0, 96)
    lo, hi = 1e9, 0.0
    for k in range(180):
        d = lever_plan_at(2.0 * k, 0).difference(eye).distance(blk)
        lo, hi = min(lo, d), max(hi, d)
    eye_gap = math.hypot(BLOCK_C[0] - E0[0], BLOCK_C[1] - E0[1]) - BLOCK_R - EYE_R
    return dict(lo=lo, hi=hi, eye=eye_gap, hub=Z_LEV[0] - Z_HUBG, rib=Z_LEV[0] - Z_RIB, frame=Z_LT0 - Z_PL, arm_rib=Z_ARM[0] - Z_RIB, arm_guard=Z_ARM[0] - Z_GUARD)


# ═════════════════ 잠김: 손잡이부터 레버까지 모든 접촉 ═════════════════
@lru_cache(None)
def chain_lock():
    """레버 쪽(핀·홈, 레버 눈·굴대)이 아닌 접촉이 잠기게 하는지: 큰 기어는 피니언 이 힘 F 로 돌고, 이 마찰(힘 줄에서 떨어진 거리 l)과 굴대 마찰(반지름 R)이 그 돌림힘을 깎아요.
    F (기초원 반지름 − μ (l 최대 + R)) 가 0 이 되는 μ 가 큰 기어 쪽에서 잠기기 시작하는 계수. 피니언은 손이 직접 돌려 마찰은 손잡이 힘만 늘려요"""
    rbg = RP_G * math.cos(20 * DEG)
    l_g = math.sqrt(RA_G ** 2 - rbg ** 2)              # 큰 기어 기초원 접점에서 맞물림이 가장 멀리 가는 곳(이끝 원)까지 = 이 마찰 힘의 팔 최댓값
    mu_g = rbg / (l_g + BORE / 2)
    return dict(mu_gear=mu_g, l_g=l_g, rbg=rbg)


def _alt_pin(phi, ev, c):
    """따로 짠 풀이(다른 레버 길이·굴대 자리를 재 보려고): 기어 phi(라디안)에서 위쪽 가지 핀 자리와 홈 법선"""
    cp, sp = math.cos(phi), math.sin(phi)
    x = A_E * np.cos(_US) * cp - B_E * np.sin(_US) * sp
    y = A_E * np.cos(_US) * sp + B_E * np.sin(_US) * cp
    f = (x - ev[0]) ** 2 + (y - ev[1]) ** 2 - c * c
    for i in np.where(f * np.roll(f, -1) < 0)[0]:
        lo, hi = _US[i], _US[i] + (_US[1] - _US[0])
        for _ in range(40):
            mid = (lo + hi) / 2
            xm, ym = A_E * math.cos(mid) * cp - B_E * math.sin(mid) * sp, A_E * math.cos(mid) * sp + B_E * math.sin(mid) * cp
            xl, yl = A_E * math.cos(lo) * cp - B_E * math.sin(lo) * sp, A_E * math.cos(lo) * sp + B_E * math.sin(lo) * cp
            if ((xl - ev[0]) ** 2 + (yl - ev[1]) ** 2 - c * c) * ((xm - ev[0]) ** 2 + (ym - ev[1]) ** 2 - c * c) <= 0:
                hi = mid
            else:
                lo = mid
        u = (lo + hi) / 2
        p = np.array([A_E * math.cos(u) * cp - B_E * math.sin(u) * sp, A_E * math.cos(u) * sp + B_E * math.sin(u) * cp])
        if _cross(np.array(ev), p) > 0:
            n0 = np.array([math.cos(u) / A_E, math.sin(u) / B_E])
            n0 /= np.linalg.norm(n0)
            return p, np.array([n0[0] * cp - n0[1] * sp, n0[0] * sp + n0[1] * cp])
    return None, None


@lru_cache(None)
def lock_alt(c, ev=EV, kf=1.0, step=2.0):
    """따로 짠 잠김 풀이: 레버 축 ev(큰 기어 축 기준), 광절거리 c. 핀·홈 마찰은 μ × kf(핀에 롤러를 끼우면 kf = 롤러 구멍 반지름 ÷ 롤러 바깥 반지름), 레버 눈 마찰은 굴대 반지름에서 μ.
    큰 기어 한 바퀴 × 두 방향에서 잠기기 시작하는 μ 가장 작은 값과 전달각 가장 큰 값"""
    ev = np.array(ev, float)
    best, bmax = 9.0, 0.0
    h = 0.02 * DEG
    for k in range(int(360 / step)):
        ph = k * step * DEG
        p, n = _alt_pin(ph, ev, c)
        pa, _ = _alt_pin(ph + h, ev, c)
        pb, _ = _alt_pin(ph - h, ev, c)
        r = p - ev
        L = float(np.linalg.norm(r))
        tau = np.array([-r[1], r[0]]) / L
        t = np.array([-n[1], n[0]])
        rate = ((math.atan2(pa[1] - ev[1], pa[0] - ev[0]) - math.atan2(pb[1] - ev[1], pb[0] - ev[0]) + math.pi) % TAU - math.pi) / (2 * h)
        bmax = max(bmax, math.degrees(math.acos(min(1.0, abs(float(n @ tau))))))
        for w in (1, -1):
            ad = rate * w
            if abs(ad) < 1e-6:
                continue
            vg = w * np.array([-p[1], p[0]])
            sig = 1.0 if float(vg @ n) >= 0 else -1.0
            sf = 1.0 if float((ad * L * tau - vg) @ t) >= 0 else -1.0
            sg = 1.0 if ad > 0 else -1.0

            def T(mu):
                me = mu * kf
                return sg * _cross(r, sig * n - me * sf * t) - mu * R_BEAR * math.sqrt(1 + me * me)
            if T(0.0) <= 0:
                m = 0.0
            elif T(6.0) > 0:
                m = 6.0
            else:
                lo, hi = 0.0, 6.0
                for _ in range(40):
                    mid = (lo + hi) / 2
                    lo, hi = (mid, hi) if T(mid) > 0 else (lo, mid)
                m = lo
            best = min(best, m)
    return best, bmax


# ═════════════════ 손가락·기울어짐·놀음 ═════════════════
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0


@lru_cache(None)
def finger_gap():
    """손잡이 꼬치 끝 15 mm 를 감싼 지름 16 mm 원통이 다른 모든 부품·뒤판·바닥판에서 떨어진 가장 가까운 거리"""
    best, where = 1e9, None
    st = static_solids()
    for phi in PHIS:
        x, y = peg_xy(phi)
        f = _cyl(FING_D / 2, SK_H[2] - FING_L, SK_H[2], x, y, 48)
        for nm, m in [mv for mv in movers_at(phi) if mv[0] != "손잡이 꼬치"] + st:
            d = f.min_gap(m, 60.0)
            if d < best:
                best, where = d, (nm, phi)
    return best, where


def _tilt(m, deg, axis_pt, axis_dir):
    """입체를 수평축(axis_pt 를 지나고 axis_dir 방향) 둘레로 deg 도 돌림"""
    ang = math.degrees(math.atan2(axis_dir[1], axis_dir[0]))
    t = m.translate((-axis_pt[0], -axis_pt[1], -axis_pt[2])).rotate((0, 0, -ang)).rotate((deg, 0, 0)).rotate((0, 0, ang))
    return t.translate(axis_pt)


def tilt_angle(bore_len):
    return math.degrees((BORE - POST_D) / bore_len)


def _zrange_in(m, x, y, r=3.0):
    """입체 m 이 (x, y) 둘레 한 변 2r 네모 속에서 차지하는 앞뒤(z) 범위"""
    sub = m ^ mf.Manifold.cube((2 * r, 2 * r, 200.0)).translate((x - r, y - r, -50.0))
    b = sub.bounding_box()
    return (b[2], b[5]) if vol(sub) > 1e-6 else (None, None)


@lru_cache(None)
def tilt_effects():
    """굴대 구멍 틈(지름 0.4) ÷ 받침 길이만큼 기울 때(8 방향, 두 부호): 큰 기어가 받침틀·피니언 목에, 레버(핀·통)가 기어 판·리브·받침틀에 닿는가, 이가 맞물려 남는 길이"""
    L_g, L_l, L_p = Z_BORE_G - Z_B, (Z_LEV[1] - 2.0) - Z_LT0, Z_PN - Z_B
    tg, tl, tp = tilt_angle(L_g), tilt_angle(L_l), tilt_angle(L_p)
    out = dict(Lg=L_g, Ll=L_l, Lp=L_p, tg=tg, tl=tl, tp=tp, gear_frame=0.0, gear_pin=0.0, lever_gear=0.0, mesh_left=1e9)
    fr, pa = frame_asm(), pinarm_at(0.0)
    zg, zl = (Z_B + Z_BORE_G) / 2, (Z_LT0 + Z_LEV[1] - 2.0) / 2
    for dirn in range(0, 360, 45):
        d = (math.cos(dirn * DEG), math.sin(dirn * DEG))
        for sgn in (1, -1):
            g = _tilt(big_at(0.0), sgn * tg, (G0[0], G0[1], zg), d)
            out["gear_frame"] = max(out["gear_frame"], ov(g, fr))
            out["gear_pin"] = max(out["gear_pin"], ov(g, pa))
            gz = _zrange_in(g, G0[0] - RP_G, G0[1])
            lo, hi = max(gz[0], Z_B - RP_P * math.radians(tp)), min(gz[1], Z_PT1 + RP_P * math.radians(tp))
            out["mesh_left"] = min(out["mesh_left"], hi - lo)
            for phi in (0.0, 90.0, 180.0, 270.0):
                lv = _tilt(lever_at(phi, 0), sgn * tl, (E0[0], E0[1], zl), d)
                out["lever_gear"] = max(out["lever_gear"], ov(lv, big_at(phi)), ov(lv, fr))
    return out


def lever_tip_z(lv, pin_xy):
    """레버 입체에서 핀 둘레(반지름 3) 속 가장 낮은 z(핀 끝)"""
    sub = lv ^ _cyl(3.0, 0.0, 40.0, *pin_xy, 24)
    return sub.bounding_box()[2]


def rib_top_z(g, pin_xy):
    """큰 기어 입체에서 핀 자리 둘레(반지름 HW + 1.5: 양쪽 리브 안쪽 1.5 mm 씩) 속 리브 윗면 가운데 가장 낮은 곳(리브 윗면 띠를 잘라 잼)"""
    sub = g ^ _cyl(HW + 1.5, Z_GP + 0.5, 40.0, *pin_xy, 48)
    lo = 1e9
    for k in range(24):
        a = TAU * k / 24
        q = (pin_xy[0] + (HW + 1.0) * math.cos(a), pin_xy[1] + (HW + 1.0) * math.sin(a))
        col = sub ^ _cyl(0.4, 0.0, 40.0, *q, 12)
        if vol(col) > 0.3:                                 # 리브에 온전히 든 기둥만(기운 홈 바닥·리브 옆면을 스친 얇은 조각은 버림)
            lo = min(lo, col.bounding_box()[5])
    return lo


@lru_cache(None)
def pin_engagement():
    """레버 핀이 홈 리브에 걸쳐 남는 깊이(리브 윗면 − 핀 끝)의 가장 나쁜 조합: 큰 기어 12자리마다 큰 기어를 8 방향·두 부호로 기울인 입체에서 핀 자리 리브 윗면이
    가장 낮은 값, 레버를 8 방향·두 부호로 기울인 입체에서 핀 끝이 가장 높은 값을 따로 찾아 한꺼번에 일어난다고 보고, 앞뒤 놀음(레버가 고리까지 앞으로 0.4, 큰 기어가 굴대 끝까지 뒤로)도 뺌"""
    te = tilt_effects()
    zg, zl = (Z_B + Z_BORE_G) / 2, (Z_LT0 + Z_LEV[1] - 2.0) / 2
    ax = (Z_RING_E - Z_LEV[1]) + (Z_BORE_G - Z_POST_G)
    worst, where, nom = 1e9, None, 1e9
    for k in range(12):
        phi = 30.0 * k + 7.0
        ps = pin_state(phi, 0)["pin"]
        g0, l0 = big_at(phi), lever_at(phi, 0)
        nom = min(nom, rib_top_z(g0, ps) - lever_tip_z(l0, ps))
        rib, tip = 1e9, -1e9
        for dirn in range(0, 360, 45):
            d = (math.cos(dirn * DEG), math.sin(dirn * DEG))
            for sgn in (1, -1):
                rib = min(rib, rib_top_z(_tilt(g0, sgn * te["tg"], (G0[0], G0[1], zg), d), ps))
                tip = max(tip, lever_tip_z(_tilt(l0, sgn * te["tl"], (E0[0], E0[1], zl), d), ps))
        v = rib - tip - ax
        if v < worst:
            worst, where = v, (phi, rib, tip)
    return dict(worst=worst, where=where, nominal=nom, axial=ax)


# ═════════════════ 방향을 바꿀 때 헛도는 각(톱니 틈새·홈 틈) ═════════════════
def pinion_free_range(gear_geom, pinion_geom, pc, max_deg=10.0, tol=1e-6):
    """큰 기어를 고정하고 피니언이 부딪히지 않고 돌 수 있는 각(아래쪽 방향, 위쪽 방향; 도). (glm 이 쓴 함수를 그대로 가져옴)"""
    def overlap(d):
        return gear_geom.intersection(affinity.rotate(pinion_geom, d, origin=pc)).area

    if overlap(0.0) > tol:
        return 0.0, 0.0

    def side_limit(sign):
        step, lo, hi = 0.05, 0.0, None
        for i in range(1, int(math.ceil(max_deg / step)) + 1):
            d = min(i * step, max_deg)
            if overlap(sign * d) > tol:
                hi = d
                break
            lo = d
        if hi is None:
            return max_deg
        for _ in range(30):
            mid = 0.5 * (lo + hi)
            if overlap(sign * mid) > tol:
                hi = mid
            else:
                lo = mid
        return lo

    return float(-side_limit(-1)), float(side_limit(1))


@lru_cache(None)
def backlash_deg():
    """피니언 쪽 톱니 틈새로 헛도는 각(피니언 각도, 도): 기어 각 여러 곳 가운데 가장 큰 값과 가장 작은 값"""
    vals = []
    for phi in (0.0, 1.9, 3.7, 5.6, 7.5 / 2, 11.0, 90.0, 200.0):
        gg = _at(big_plan(), phi, G0).difference(circ(BORE / 2, G0))
        pp = _at(gear_pin0(), pinion_angle(phi), P0)
        lo, hi = pinion_free_range(gg, pp, P0, max_deg=6.0)
        vals.append(hi - lo)
    return min(vals), max(vals)


def pin_play(phi, br=0):
    """핀이 홈 안에서 벽 법선 방향으로 놀 수 있는 거리(mm)와 그때 레버가 헛도는 각(도): 홈 리브 도형에 핀 중심에서 두 방향으로 쏜 선이 닿는 곳을 재요"""
    g = contact_geometry(phi, br)
    c = Point(g["p"])
    ribs = affinity.rotate(ribs_plan(), phi, origin=(0, 0))
    free = []
    for sg in (1, -1):
        ray = LineString([tuple(g["p"]), tuple(g["p"] + sg * g["n"] * 12.0)])
        hit = ray.intersection(ribs)
        free.append(shapely.distance(c, hit) if not hit.is_empty else 12.0)
    play = free[0] + free[1] - 2 * PIN_R
    return play, math.degrees(play / (g["cr"] * g["cosb"]))


@lru_cache(None)
def lost_motion():
    """레버가 방향 바뀔 때 잃는 각의 가장 나쁜 값: 홈 틈만(레버 각 도), 피니언 이 틈새로 손잡이가 헛도는 각(도)"""
    lev_play = max(pin_play(float(ph), 0)[1] for ph in range(0, 360, 10))
    bl_lo, bl_hi = backlash_deg()
    hand = bl_hi                                     # 손잡이를 돌려 피니언 이가 반대 면에 닿기까지(팔과 피니언이 한 몸이라 이 틈새뿐)
    return dict(lev=lev_play, backlash=bl_hi, backlash_lo=bl_lo, hand=hand, play_mm=max(pin_play(float(ph), 0)[0] for ph in range(0, 360, 30)))


# ═════════════════ 맞물림·흔들림을 실제 입체로 재기 ═════════════════
def mesh_overlap_planar(dx=0.0, dy=0.0, pin_shift=0):
    """큰 기어 한 이 간격(7.5도, 이 맞물림 한 주기)을 0.25도씩 돌리며 두 기어 이 윤곽이 겹친 넓이의 최댓값. 피니언 축을 (dx, dy) 옮겨 출력 오차를 흉내.
    pin_shift = 1 이면 피니언을 이 한 칸(30도) 어긋나게 물린 경우"""
    worst = 0.0
    g0, p0 = gear_big0(), gear_pin0()
    for k in range(0, 31):
        phi = k * 0.25
        gg = _at(g0, phi, G0)
        pp = _at(p0, pinion_angle(phi) + 30.0 * pin_shift, (P0[0] + dx, P0[1] + dy))
        worst = max(worst, gg.intersection(pp).area)
    return worst


@lru_cache(None)
def mesh_solid_overlap():
    """실제 이 입체: 큰 기어 12곳(맞물림 자리를 섞음)에서 피니언과 겹친 부피 최댓값"""
    return max(vol(big_at(ph) ^ pinarm_at(ph)) for ph in PHIS)


@lru_cache(None)
def solid_swing():
    """레버 입체의 핀 자국 가운데를 실제 입체 단면에서 찾아 레버 축 둘레 각을 재고 홈과 어긋난 정도를 잼(기어 한 바퀴 6도 간격 두 가지 모두).
    돌려주는 것: (흔들림 각 도, 가장 작은 각, 가장 큰 각, 핀 가운데와 홈 가운데선 사이 거리 최댓값)"""
    out = {}
    for br in (0, 1):
        als, dev = [], 0.0
        for k in range(0, 60):
            ph = k * 6.0
            lv = lever_at(ph, br)
            sec = K.D.man_slice(lv, Z_PINC)
            ps = pin_state(ph, br)["pin"]
            pg = sec.intersection(circ(PIN_R + 0.6, ps))
            c = pg.centroid
            als.append(math.degrees(math.atan2(c.y - E0[1], c.x - E0[0])) % 360.0)
            cl = affinity.translate(affinity.rotate(ell_off(0.0).exterior, ph, origin=(0, 0)), *G0)
            dev = max(dev, shapely.distance(Point(c.x, c.y), cl))
        out[br] = (max(als) - min(als), min(als), max(als), dev)
    return out


# ═════════════════ 부품·꼬치 목록 ═════════════════
SKEWERS = [
    dict(len=SK_G[0], count=1, use=f"큰 기어 굴대 꼬치({G_H}): 뒤판에서 받침틀 굴대 속까지(앞 끝은 굴대 속에 숨음, 고리 없음)", at=[G_H]),
    dict(len=SK_P[0], count=1, use=f"피니언 굴대 꼬치({P_H}): 받침틀 굴대 속을 지나 뒤판까지, 앞에 얇은 고리", at=[P_H]),
    dict(len=SK_H[0], count=1, use="손잡이 꼬치(팔 끝 구멍에 꿰어 뒤 끝을 팔 뒷면에 맞춰요)", at=[]),
    dict(len=SK_E[0], count=1, use="레버 굴대 꼬치: 레버 굴대 속 막힌 구멍에 끝까지, 앞에 얇은 고리(뒤판까지 가지 않아요)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = []

PARTS = [
    dict(file="148-frame.stl", label="받침틀(판 + 굴대 셋 + 물림 가리개(맞물리는 이를 가리는 낮은 턱), 한 몸)", count=1, make=frame_print,
         pose="뒤판에 닿는 판을 바닥에 놓고 굴대 셋과 가리개가 위로 서게 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요)"),
    dict(file="148-gear.stl", label="큰 기어(이 48개, 타원 홈 둘레의 리브(세운 얇은 턱) 둘, 바퀴살 창(바퀴살 사이 구멍), 앞이 덮인 굴대 통)", count=1, make=big_print,
         pose="뒤쪽 면을 바닥에 놓고 리브가 위로 서게 뽑아요(굴대 통 천장이 45도 원뿔이라 서포트 없이 뽑혀요)"),
    dict(file="148-pinarm.stl", label="피니언과 손잡이 팔(이 12개 + 목 + 팔, 한 몸)", count=1, make=pinarm_print,
         pose="팔 앞면을 바닥에 놓고 피니언 이가 위로 오게 뽑아요(목이 이끝보다 굵어 서포트 없이 뽑혀요)"),
    dict(file="148-lever.stl", label="굽은 레버(눈 통 + 핀 한 몸)", count=1, make=lever_print,
         pose="앞면을 바닥에 놓고 눈 통과 핀이 위로 서게 뽑아요(서포트 없이 뽑혀요)"),
]


# ═════════════════ 조립 순서(입체 경로) ═════════════════
PHI_A = 0.0                                           # 조립 자세(큰 기어 각)


def _slide(sols, d, dist, placed, step=2.0):
    worst, k = 0.0, 0.0
    while k <= dist + 1e-9:
        for s_ in sols:
            m = s_.translate((d[0] * k, d[1] * k, d[2] * k))
            for p in placed:
                worst = max(worst, ov(m, p))
        k += step
    return worst


@lru_cache(None)
def assembly_paths():
    """조립 순서대로 부품을 앞에서 뒤로 2 mm 씩 밀며 이미 끼운 것과 겹치는 부피의 최댓값(레버는 기어 네 자리)"""
    out = []
    fixed = [board_solid(), base_solid()]

    def add(name, sols, dist):
        out.append((name, _slide(sols, (0, 0, 1), dist, fixed)))
        fixed.extend(sols)

    add("받침틀을 뒤판에 붙임(굴대 속이 뒤판 구멍과 맞음)", [frame_asm()], 30.0)
    add("굴대 꼬치 둘을 받침틀 굴대 속으로 뒤판까지, 레버 굴대 꼬치를 막힌 구멍 끝까지 꽂음", [sk_G(), sk_P(), sk_E()], 40.0)
    add("큰 기어를 굴대에 씌움", [big_at(PHI_A)], 30.0)
    add("피니언·손잡이 팔을 굴대에 씌우며 큰 기어와 이를 맞물림", [pinarm_at(PHI_A)], 30.0)
    add("피니언 굴대 앞에 얇은 고리를 끼움", [_ring(*P0, Z_RING_P)], 10.0)
    add("손잡이 꼬치를 팔 끝 구멍에 꿰어 뒤 끝을 팔 뒷면에 맞춤", [peg_at(PHI_A)], 30.0)
    w = 0.0
    stat = [m for nm_, m in static_solids() if nm_ != "고리(레버)"]
    for ph in (0.0, 90.0, 180.0, 270.0):
        mv = [big_at(ph), pinarm_at(ph), peg_at(ph)]
        w = max(w, _slide([lever_at(ph, 0)], (0, 0, 1), 30.0, stat + mv))
    out.append(("레버를 굴대에 씌우며 핀을 홈에 앉힘(큰 기어 네 자리)", w))
    fixed.append(lever_at(PHI_A, 0))
    add("레버 굴대 앞에 얇은 고리를 끼움", [_ring(*E0, Z_RING_E)], 10.0)
    return out


# ═════════════════ 설명 ═════════════════
_LM = lost_motion()
_SW = solid_swing()
_LK = lock_scan(0)
_LK_MODEL = lock_alt(round(C_MODEL, 3))                 # 모델 길이 그대로일 때
_LK_MODEL0 = lock_alt(round(C_MODEL, 3), (EV[0], 0.0))  # 모델 길이 + 레버 굴대를 큰 기어 축 높이로 내렸을 때(앞 설계의 까닭이 맞는지)
_LK_NEXT = lock_alt(C_LEV + 1.0)                        # 1 mm 더 길게 하면
_LK_ROLL = lock_alt(round(C_MODEL, 3), EV, 2.75 / 4.8)  # 모델 길이 + 꼬치에 끼운 롤러(구멍 반지름 2.75, 바깥 4.8)
_CNT = {}
for _s in SKEWERS:
    _CNT[_s["len"]] = _CNT.get(_s["len"], 0) + _s["count"]
CUT_TEXT = ", ".join(f"{k} mm {v}개" for k, v in sorted(_CNT.items(), key=lambda t: -t[0]))
GUIDE = dict(
    principle="손잡이를 돌리면 작은 톱니바퀴(피니언, 이 12개)가 계속 한 방향으로 돌아요. 이 48개짜리 큰 톱니바퀴는 피니언과 맞물려 네 배 느리게 돌아요. "
              "큰 톱니바퀴 앞면에는 납작한 타원 모양 홈이 파여 있어요. 오른쪽 굴대에 끼운 굽은 막대(레버)의 핀이 이 홈 속에 들어 있어요. "
              "레버는 굴대에서 핀까지 거리가 늘 같아요. 그래서 홈이 타원이어도 핀은 굴대를 중심으로 한 원 위에서만 움직일 수 있어요. "
              "그래서 큰 톱니바퀴가 한 바퀴 돌 때 레버는 한 번 앞으로 갔다가 한 번 뒤로 와요(한 번 왕복이에요. 이렇게 왔다 갔다 하는 회전을 교대 회전이라고 해요). "
              f"레버가 흔들리며 기우는 각은 {SWING:.1f}도예요. 큰 톱니바퀴는 한 방향으로만 계속 돌아도 레버는 방향을 바꿔요. "
              "이런 장치는 와이퍼나 반죽 젓개처럼 왔다 갔다 해야 하는 움직임을 모터 하나로 만들 때 써요. "
              "레버 핀은 홈과 만나는 위쪽 자리에만 걸 수 있어요. 아래쪽에 걸려고 하면 받침틀의 막음 기둥(레버를 잘못 끼우지 못하게 막는 기둥)에 레버가 얹혀 끼워지지 않아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TEXT}예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 똑바로 세워요.",
        f"받침틀(판 하나에 굴대 셋, 낮은 턱, 막음 기둥이 한 몸으로 붙은 틀)을 뒤판에 붙여요. 받침틀의 왼쪽 두 굴대 속 구멍을 {P_H}, {G_H} 에 맞춰요. "
        f"{P_H} 굴대 속에 {SK_P[0]} mm 꼬치를 뒤판까지 꽂아 뒤로 나오게 해요. {G_H} 굴대 속에는 {SK_G[0]} mm 꼬치를 뒤판까지 꽂아 뒤로 나오게 해요({G_H} 꼬치 앞 끝은 굴대 속에 숨어요). "
        f"오른쪽 레버 굴대는 뒤판 구멍과 맞지 않아요. 오른쪽 레버 굴대 속 막힌 구멍에는 {SK_E[0]} mm 꼬치를 끝까지 꽂아요.",
        f"큰 기어(이 48개, 타원 홈)를 {G_H} 굴대에 씌워 끝까지 밀어요. 큰 기어에는 고리를 끼우지 않아요. 다음에 끼우는 피니언과 레버가 큰 기어를 앞에서 막아요.",
        f"피니언과 손잡이 팔(한 몸)을 {P_H} 굴대에 씌워요. 그러면서 피니언 이를 큰 기어 이와 맞물려요. 이는 어느 자리에 물려도 돼요. 끝까지 밀고 꼬치 앞 끝에 얇은 고리를 끼워요.",
        f"손잡이 꼬치({PEG_LEN} mm)를 팔 끝 구멍에 앞에서 꿰어요. 꼬치 뒤 끝이 팔 뒷면과 똑같아질 때까지 밀어요. 더 밀면 꼬치 뒤 끝이 뒤에 있는 큰 기어에 닿아요.",
        "레버의 눈 통(굴대에 끼우는 둥근 통)을 오른쪽 레버 굴대에 씌워요. 그러면서 핀을 큰 기어 홈 위쪽 자리에 맞춰 눌러 넣어요. "
        "레버 막대는 큰 기어 가운데보다 위로 가요(아래로 돌리면 막음 기둥에 얹혀 안 들어가요). 레버 굴대 꼬치 앞 끝에 얇은 고리를 끼워요.",
        "손잡이 꼬치의 끝쪽 15 mm 쯤을 잡고 천천히 돌려 보세요. 큰 기어는 계속 돌고 레버는 왔다 갔다 해요. 두 기어가 맞물리는 이 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["손잡이를 한 바퀴 돌리면 큰 기어는 몇 바퀴의 몇 분의 몇만 돌까요? 큰 기어가 한 바퀴 돌 동안 레버는 몇 번 왔다 갔다 할까요?",
         "큰 기어는 한 방향으로만 도는데 레버는 왜 방향이 바뀔까요? 레버가 가장 천천히 움직이는 곳은 홈의 어느 부분일까요?"],
    simplify=[],
    note="받침틀은 뒤판에 닿는 판을 바닥에 놓고 굴대가 위로 서게 뽑아요. 큰 기어는 뒤쪽 면을 바닥에 놓고 뽑아요. 피니언과 손잡이 팔은 팔 앞면을 바닥에 놓고 뽑아요. "
         "레버는 앞면을 바닥에 놓고 핀과 눈 통이 위로 서게 뽑아요. 모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. "
         "채움(속을 채우는 비율)은 20퍼센트 이상, 벽은 3겹(바깥 테두리를 세 번 찍는 두께)으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. 큰 기어·피니언·레버는 굴대 위에서 손가락으로 가볍게 돌아야 해요. 안 되면 굴대를 사포로 살짝 다듬어요. "
         "레버 핀이 홈에 빡빡하면 홈 옆면을 사포로 다듬어요.",
)
GUIDE["simplify"] = [
    f"레버 길이만 빼고, 모델의 주요 길이를 모두 모델의 {SC:.2f}배로 똑같이 키웠어요. 모델의 두 기어 굴대 사이가 구멍 격자 {P_H}, {G_H} 사이 {CD:g} mm 가 되게 맞춘 거예요. "
    f"그래서 이의 수와 크기가 모델과 같아요(피니언 {Z_P}개, 큰 기어 {Z_G}개). 홈 타원도 같아요(가로 {2 * A_E:.0f} mm, 세로 {2 * B_E:.0f} mm). "
    f"레버 굴대 자리도 같아요(큰 기어 축에서 오른쪽 {EV[0]:.1f} mm, 위로 {EV[1]:.1f} mm). 레버의 긴 팔과 짧은 팔의 비, 굽은 각(56.5도)도 같아요. "
    "레버 굴대는 받침틀과 한 몸이라 뒤판 구멍 위가 아니어도 돼요. 그 굴대 속 꼬치는 뒤판까지 가지 않고 막힌 구멍에 꽂혀요. 꼬치는 고리만 받쳐요.",
    f"레버 길이는 모델보다 짧아요. 굴대에서 핀까지 모델 {C_MODEL:.1f} mm 를 {C_LEV:g} mm 로({C_LEV / C_MODEL * 100:.0f}퍼센트) 줄이고, 긴 팔·짧은 팔도 같은 비로 줄였어요. "
    f"모델 길이 그대로면 홈이 핀을 미는 방향이 레버가 움직일 수 있는 방향과 {_LK_MODEL[1]:.0f}도나 어긋나요. "
    f"그러면 마찰 계수(얼마나 껄끄러운지를 나타내는 수)가 {_LK_MODEL[0]:.2f} 만 돼도 레버가 꼼짝 못 하고 잠겨요. 레버 굴대를 큰 기어 축 높이로 내려도 {_LK_MODEL0[0]:.2f} 로 거의 같아요. "
    f"출력한 플라스틱끼리는 마찰 계수가 0.5 쯤까지 돼요. 그래서 레버가 잠기기 시작하는 마찰 계수가 0.77 이상이 되게 길이를 골랐어요. "
    f"{C_LEV:g} mm 에서는 {_LK[0]:.2f} 예요(어긋남이 가장 큰 곳에서 {_LK[2]:.0f}도). 1 mm 더 길면 {_LK_NEXT[0]:.2f} 라서 기준 0.77 에 딱 맞아 여유가 없어요. "
    f"핀에 롤러를 끼워도(꼬치에 끼운 바깥 반지름 4.8 mm 롤러) 모델 길이에서는 {_LK_ROLL[0]:.2f} 라 모자라요. 그 대신 흔들림이 모델 {SWING_MODEL:g}도에서 {SWING:.1f}도로 줄어요.",
    "굴대 셋(피니언·큰 기어·레버)은 받침틀 판 하나에 서 있는 한 몸 굴대예요. 왼쪽 두 굴대 속 꼬치가 뒤판까지 가서 받침틀을 붙잡아요. 굴대와 판이 한 몸이라 굴대 사이가 출력 오차 말고는 어긋나지 않아요. "
    "받침틀 판은 위아래로 넓게 해서 손으로 세게 당겨도 꼬치가 뒤판에서 뽑히지 않게 했어요.",
    f"모델의 롤러는 핀과 한 몸인 레버 핀(지름 {2 * PIN_R:g} mm)으로 바꿨어요. 레버 눈은 굴대에 끼워 도는 긴 통이에요. "
    f"홈을 판 속까지 파고 리브(홈 벽을 세운 얇은 턱)를 세워 홈 깊이를 {Z_RIB - Z_GF:.1f} mm 로 했어요. 그래서 큰 기어와 레버가 굴대 틈만큼 함께 기울어도 핀이 홈에서 빠지지 않아요.",
    "모델의 손잡이 막대 자리에는 피니언과 한 몸인 손잡이 팔을 두었어요. 따로 끼우는 틈이 없어서 헛돌지 않아요. "
    "피니언과 레버는 굴대 끝을 덮는 뚜껑(구멍을 덮는 판) 대신, 앞쪽 구멍을 꼬치만 지나가게 좁혔어요. 꼬치 앞 끝에 얇은 고리를 끼워 앞으로 빠지지 않게 했어요. "
    f"큰 기어는 고리가 없어요. 큰 기어 가운데에 고리와 꼬치가 서 있으면 레버가 그 옆을 지나가며 손가락을 끼울 수 있어요. 그래서 큰 기어 통을 레버보다 뒤(뒤판에서 {Z_HUBG:g} mm)에서 끝냈어요. "
    f"피니언 목이 큰 기어를 앞에서 막아요. 큰 기어는 앞뒤로 {Z_PT1 - Z_GP:.1f} mm 놀아요. "
    "레버 핀이 홈의 아래쪽 자리에 걸리면 레버 막대가 큰 기어 가운데 위를 지나가요. 받침틀의 막음 기둥이 그렇게는 끼우지 못하게 막아요.",
    "모델에 없는 낮은 턱이 있어요. 받침틀과 한 몸이에요. 이 턱이 두 기어의 이가 맞물려 들어가는 위쪽 틈을 채워요. 그래서 손가락이 그 틈으로 끌려 들어가지 않아요.",
    "큰 기어가 한 바퀴 돌 때 레버는 한 번 왕복하고, 기어는 계속 돌 수 있어요. 레버가 가장 끝에 가는 두 곳에서는 홈이 레버를 거의 옆으로 눌러요. "
    "그래서 레버를 손으로 밀어도 큰 기어를 돌릴 수 없어요. 큰 기어가 레버를 미는 쪽은 괜찮아요.",
    f"출력 오차에도 이가 끼지 않게 두 기어의 이 사이에 {BACKLASH:g} mm 틈을 두고, 홈은 핀보다 0.8 mm 넓게 했어요. 그 대신 손잡이를 반대로 돌릴 때 헛도는 곳이 둘 있어요. "
    f"처음에 이 틈새만큼 {_LM['backlash']:.1f}도 헛돌아요. 그다음 레버 핀이 홈 반대쪽 벽에 닿기까지 레버가 가장 나쁠 때 {_LM['lev']:.1f}도 덜 가요. "
    "홈의 틈 0.8 mm 는 길이이고, 여기 나온 도는 각도예요.",
]


# ═════════════════ 그림 ═════════════════
HATCH2 = "hp2"
FR_LINE = "#7c2d12"
PHI_D = 40.0                                          # 그림 자세(큰 기어 각)


def _holes(g, *cs):
    for c, r in cs:
        g = g.difference(circ(r, c, 48))
    return g


def arm_draw(phi):
    return _holes(arm_plan_at(phi), (peg_xy(phi), FIT_R), (P0, HOLE_R))


def draw():
    f = K.Fig(1400, 920)
    f.at(700, 800, 4.0)
    f.text(20, 28, f"{NO:03d} {NAME} 조립 — 뒤판 정면도(파란 글자 = 꼬치를 꽂는 구멍)", "h", "start", px=True)
    f.board(cols=("A", "U"))
    ph = PHI_D
    f.path(frame_plan(), "#fff7ed", FR_LINE, 1.0, 0.55)
    f.path(guard_plan(), "#fdba74", FR_LINE, 1.0, 0.9)
    f.path(circ(BLOCK_R, BLOCK_C), "#fdba74", FR_LINE, 1.0, 0.9)
    f.printed(big_plan_at(ph), 0.9)
    f.printed(ribs_plan_at(ph), 0.95, hatch=HATCH2)
    f.printed(pin_plan_at(ph), 0.95)
    f.printed(lever_plan_at(ph, 0).difference(circ(3.0, E0)), 0.95, hatch=HATCH2)
    f.path(arm_draw(ph), "#bfdbfe", "#1d4ed8", 1.2, 0.5)
    for h, p, dy in ((G_H, G0, -13), (P_H, P0, -13), ("", E0, -13)):
        f.skewer_end(*p, name=h, dy=dy)
    px, py = peg_xy(ph)
    f.skewer_end(px, py, name="")
    pin = pin_state(ph, 0)["pin"]
    f.path(circ(PIN_R, pin), "#fde68a", FR_LINE, 1.0)
    f.arc_arrow(P0[0], P0[1], 34.0, 160, 100)
    f.arc_arrow(E0[0], E0[1], 24.0, 150, 195)
    f.arc_arrow(E0[0], E0[1], 28.0, 195, 150)
    xl, xr = -103.0, 103.0
    am = arm_angle(ph) * DEG
    f.label(P0[0] + 11 * math.cos(am), P0[1] + 11 * math.sin(am), xl, 150, "피니언과 한 몸인 손잡이 팔(파랑)", "end")
    f.label(px, py, xl, 128, "손잡이 꼬치(맨 앞)", "end")
    gc = guard_plan().representative_point()
    f.label(gc.x, gc.y, xl, 106, "물림 가리개(받침틀의 낮은 턱)", "end")
    f.label(P0[0], P0[1] - 2, xl, 40, f"{P_H}: 피니언 굴대 + 꼬치", "end")
    rp = max(ribs_plan_at(ph).geoms, key=lambda q: q.area).representative_point()
    f.label(rp.x, rp.y, xl, 20, "타원 홈의 리브(빗금)", "end")
    f.label(G0[0] + 30, G0[1] - 38, xr, 20, "큰 기어(이 48개, 바퀴살 창)", "start")
    f.label(pin[0], pin[1], xr, 150, "레버 핀(홈 속)", "start")
    f.label(E0[0], E0[1] + 8, xr, 118, "레버 굴대 + 짧은 꼬치(뒤판 구멍 없음)", "start")
    f.label(E0[0] - 8, E0[1] + 14, xr, 96, "굽은 레버(빗금)", "start")
    f.label(BLOCK_C[0], BLOCK_C[1] - 3, xr, 72, "레버 막음 기둥(받침틀과 한 몸)", "start")
    f.label(G0[0], G0[1], xr, 50, f"{G_H}: 큰 기어 굴대 + 꼬치(굴대 속에서 끝남)", "start")
    K.notes(f, 826, [
        "● 주황 빗금 = 출력 부품(큰 기어 판은 칠, 홈 리브와 레버는 빗금), 연한 주황 = 받침틀 판, 진한 주황 = 물림 가리개, 노랑 = 레버 핀, 파랑 = 맨 앞의 손잡이 팔.",
        f"● 피니언 이 {Z_P}개와 큰 기어 이 {Z_G}개가 맞물려 손잡이를 네 바퀴 돌리면 큰 기어가 한 바퀴 돌고, 그동안 레버는 한 번 왔다 갔다 해요(흔들림 {SWING:.1f}도).",
        "● 레버 핀은 큰 기어 타원 홈 속에 있고, 레버 굴대에서 핀까지는 늘 같아서 핀은 원 위로만 움직여요. 이가 맞물려 들어가는 위쪽 틈은 가리개가 막아요.",
        "● 레버는 큰 기어 가운데보다 위쪽으로만 끼워요. 아래쪽으로 돌려 끼우면 막음 기둥에 얹혀 들어가지 않아요.",
        "● 손잡이 꼬치 끝 15 mm 쪽을 잡고 천천히 돌려요.",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")

    g = K.Fig(1200, 980)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 {len(PARTS)}가지({len(PARTS)}개) + 꼬치 자르기 표", "h", "start", px=True)

    def ctr(geom):
        bb = geom.bounds
        return affinity.translate(geom, -(bb[0] + bb[2]) / 2, -(bb[1] + bb[3]) / 2), (bb[3] - bb[1]) / 2

    fp, hh = ctr(frame_plan())
    cx, cy = frame_plan().bounds[0], frame_plan().bounds[1]
    bb = frame_plan().bounds
    cx, cy = (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2
    g.at(300, 140, 1.8)
    g.path(fp, "#fff7ed", FR_LINE, 1.0)
    g.path(affinity.translate(guard_plan(), -cx, -cy), "#fdba74", FR_LINE, 1.0)
    g.path(circ(BLOCK_R, (BLOCK_C[0] - cx, BLOCK_C[1] - cy)), "#fdba74", FR_LINE, 1.0)
    for c in (P0, G0, E0):
        g.path(circ(POST_D / 2, (c[0] - cx, c[1] - cy)), "#fdba74", FR_LINE, 1.0)
        g.path(circ(FIT_R, (c[0] - cx, c[1] - cy)), "#ffffff", FR_LINE, 0.6)
    g.text(0, hh + 9, "받침틀 1개: 판 + 굴대 셋 + 물림 가리개 + 막음 기둥(한 몸, 굴대 속에 꼬치 구멍 — 오른쪽 것은 막힌 구멍)", "s")
    bp, hh = ctr(big_plan().union(ribs_plan()))
    g.at(900, 300, 2.0)
    g.printed(affinity.translate(big_plan(), -(big_plan().union(ribs_plan()).bounds[0] + big_plan().union(ribs_plan()).bounds[2]) / 2, -(big_plan().union(ribs_plan()).bounds[1] + big_plan().union(ribs_plan()).bounds[3]) / 2), 1.0)
    bbq = big_plan().union(ribs_plan()).bounds
    g.printed(affinity.translate(ribs_plan(), -(bbq[0] + bbq[2]) / 2, -(bbq[1] + bbq[3]) / 2), 1.0, hatch=HATCH2)
    g.text(0, hh + 9, f"큰 기어 1개: 이 {Z_G}개 + 타원 홈 리브 둘(빗금) + 바퀴살 창", "s")
    ab = arm_plan().bounds
    ox = -(ab[0] + ab[2]) / 2
    g.at(200, 540, 3.6)
    g.printed(_holes(affinity.translate(arm_plan(), ox, 0.0), ((R_H + ox, 0.0), FIT_R), ((ox, 0.0), HOLE_R)), 1.0)
    g.text(0, (ab[3] - ab[1]) / 2 + 9, f"피니언과 손잡이 팔 1개(한 몸) — 앞에서 본 팔(길이 {R_H:g})", "s")
    g.at(560, 540, 3.6)
    g.printed(gear_pin0().difference(circ(BORE / 2)), 1.0, hatch=HATCH2)
    g.path(circ(COLLAR_R).exterior.buffer(0.15), "#7c2d12", FR_LINE, 0.6)
    g.text(0, COLLAR_R + 9, f"같은 부품을 뒤에서 본 피니언 이 {Z_P}개(선 = 목)", "s")
    lp, hh = ctr(lever_plan_local())
    g.at(900, 640, 2.4)
    g.printed(lp, 1.0, hatch=HATCH2)
    g.text(0, hh + 8, f"굽은 레버 1개: 긴 팔 {L1:.1f} + 짧은 팔 {L2:.1f}(굽은 각 56.5도), 눈 통 + 핀 한 몸", "s")
    y0 = 800
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 20, rows)
    K.notes(g, y0 + 20 + 17 * len(rows) + 4, [f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 (공용 부품 000-ring2)."])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    ph = PHI_A
    fr0 = unary_union([frame_plan(), guard_plan(), circ(BLOCK_R, BLOCK_C)])
    bg0, rb0 = big_plan_at(ph), ribs_plan_at(ph)
    gear0 = unary_union([bg0, rb0])
    pa0, lv0 = arm_draw(ph), lever_plan_at(ph, 0).difference(circ(3.0, E0))
    pg = circ(K.SKEWER_D / 2 + 0.6, peg_xy(ph))
    es = circ(K.SKEWER_D / 2 + 0.6, E0)
    sko = [P_H, G_H]
    g = GUIDE["steps"]
    steps = [
        dict(cap=f"꼬치 자르기 표대로 잘라요: {CUT_TEXT}. 무대는 똑바로 세워요."),
        dict(cap=f"받침틀을 뒤판 {P_H}·{G_H} 에 붙이고 {P_H} 에 {SK_P[0]} mm, {G_H} 에 {SK_G[0]} mm 꼬치를 뒤판까지, 오른쪽 굴대에 {SK_E[0]} mm 꼬치를 꽂아요.", new=[fr0, es], sk=sko),
        dict(cap=f"큰 기어를 {G_H} 굴대에 끝까지 씌워요(고리 없음).", new=[gear0], old=[fr0, es], sk_old=sko, spin=[(G0[0], G0[1], 30.0, 20, 70)]),
        dict(cap=f"피니언과 손잡이 팔(한 몸)을 {P_H} 굴대에 씌우며 이를 맞물리고 고리를 끼워요.", new=[pa0], old=[fr0, es, gear0], sk_old=sko, spin=[(P0[0], P0[1], 34.0, 160, 110)]),
        dict(cap="손잡이 꼬치를 팔 끝 구멍에 꿰어 뒤 끝을 팔 뒷면에 맞춰요.", new=[pg], old=[fr0, es, gear0, pa0], sk_old=sko),
        dict(cap="레버를 오른쪽 굴대에 씌우며 핀을 홈 위쪽 자리에 눌러 넣고 고리를 끼워요.", new=[lv0], old=[fr0, es, gear0, pa0, pg], sk_old=sko,
             spin=[(E0[0], E0[1], 26.0, 150, 195)]),
        dict(cap="손잡이를 천천히 돌려 보세요. 큰 기어는 계속 돌고 레버는 왔다 갔다 해요. 두 기어가 맞물리는 이 사이에 손가락을 넣지 않아요.", old=[fr0, es, gear0, pa0, pg, lv0], sk_old=sko,
             spin=[(P0[0], P0[1], 34.0, 160, 100)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps,
                        cols=("A", "U"), rows=(1, 15), per_row=3, pw=400,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    g = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-26, el=16, zoom=1.0),
        steps=[
            dict(text=g[0], add=[]),
            dict(text=g[1], add=[dict(kind="print", file="148-frame.stl", solid=frame_asm()),
                                 dict(kind="skewer", len=SK_G[0], at=G_H, solid=sk_G()),
                                 dict(kind="skewer", len=SK_P[0], at=P_H, solid=sk_P()),
                                 dict(kind="skewer", len=SK_E[0], at="레버 굴대", solid=sk_E())]),
            dict(text=g[2], add=[dict(kind="print", file="148-gear.stl", solid=big_at(PHI_A))]),
            dict(text=g[3], add=[dict(kind="print", file="148-pinarm.stl", solid=pinarm_at(PHI_A)), dict(kind="ring", t=2, solid=_ring(*P0, Z_RING_P))]),
            dict(text=g[4], add=[dict(kind="skewer", len=SK_H[0], at="손잡이", solid=peg_at(PHI_A))]),
            dict(text=g[5], add=[dict(kind="print", file="148-lever.stl", solid=lever_at(PHI_A, 0)), dict(kind="ring", t=2, solid=_ring(*E0, Z_RING_E))]),
            dict(text=g[6], add=[]),
        ])


# ═════════════════ 검사 ═════════════════
LOCK_NEED = 0.77                                      # 잠기기 시작하는 마찰 계수가 이 값 이상
PAIN = 140.0                                          # 손가락이 아파지기 시작하는 힘(뉴턴, n130·n133 과 같은 값)


def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def check():
    rows = []
    # 1 자리·원본 비
    ok1 = (P_H == "D6" and G_H == "K6" and abs(CD - 70) < 1e-9 and abs(M - 0.045 * SC) < 1e-9 and abs(EV[0] - 1.638 * SC) < 1e-9 and abs(EV[1] - 0.065 * SC) < 1e-9
           and K.name_of(*E0) is None)
    ok1b = (Z_G == 48 and Z_P == 12 and abs(RATIO - 4.0) < 1e-9 and abs(A_E - 0.823 * SC) < 1e-9 and abs(B_E - 0.457 * SC) < 1e-9 and abs(L1 / L2 - 1.774 / 0.391) < 1e-9
            and abs(L1 / C_LEV - 1.774 / 2.016344) < 1e-9 and abs(PSI / DEG - 56.5) < 1e-9)
    rows.append(K.row("기어 두 굴대가 뒤판 구멍 위(피니언 D6, 큰 기어 K6)이고 모든 길이가 모델의 한 배율 그대로(모듈, 홈 타원, 레버 굴대 자리, 레버 팔의 비, 굽은 각 56.5도) — 레버 길이만 줄임", ok1 and ok1b,
                      f"피니언 {P_H}({P0[0]:g}, {P0[1]:g}), 큰 기어 {G_H}({G0[0]:g}, {G0[1]:g}), 두 굴대 사이 {CD:g} = 모델 1.35 × {SC:.3f}. 모듈 {M:.3f} = 모델 0.045 × {SC:.3f}. "
                      f"레버 굴대 ({E0[0]:.2f}, {E0[1]:.2f}) = 큰 기어 축 + 모델 (1.638, 0.065) × {SC:.3f}(뒤판 구멍 위가 아님: 받침틀 한 몸 굴대). 홈 가운데선 타원 {A_E:.2f} × {B_E:.2f} = 모델 0.823 × 0.457 × {SC:.3f}. "
                      f"레버 긴 팔 {L1:.2f}·짧은 팔 {L2:.2f}(모델 1.774·0.391 의 {S_LEV:.2f} 배), 굴대에서 핀까지 {C_LEV:g}(모델 {C_MODEL:.1f} 의 {C_LEV / C_MODEL * 100:.0f}퍼센트, 까닭은 잠김 검사)"))
    # 2 이 모양
    tip_p = K.CM.tip_thickness(Z_P, M, s=math.pi * M / 2 - BL, ra=RA_P)
    tip_g = K.CM.tip_thickness(Z_G, M, s=math.pi * M / 2 - BL, ra=RA_G)
    tp_, tg_ = tooth_root_t(gear_pin0(), RF_P), tooth_root_t(gear_big0(), RF_G)
    rows.append(K.row("이 모양: 이끝 두께 1.2 mm 이상, 이뿌리 두께 2 mm 이상, 이 사이 틈이 있고, 피니언 굴대 구멍 둘레 살 2 mm 이상", min(tip_p, tip_g) >= 1.2 and min(tp_, tg_) >= 2.0 and RF_P - BORE / 2 >= 2.0 and BACKLASH > 0.3,
                      f"이끝 피니언 {tip_p:.2f}·큰 기어 {tip_g:.2f}, 이뿌리 쪽 두께 피니언 {tp_:.2f}·큰 기어 {tg_:.2f}. 이 두께를 피치원에서 {BL:g} 씩 얇게 깎아 이 사이 틈이 합쳐 {BACKLASH:g} mm. 이끝 높이 {ADD:g}·이뿌리 깊이 {DED:g}(모듈 배). "
                      f"피니언 이뿌리 반지름 {RF_P:.2f} − 굴대 구멍 반지름 {BORE / 2:.2f} = {RF_P - BORE / 2:.2f}"))
    # 3 맞물림
    msv = mesh_solid_overlap()
    pl = {k: mesh_overlap_planar(*k) for k in ((0.0, 0.0), (0.2, 0.0), (-0.2, 0.0), (0.0, 0.2), (0.0, -0.2))}
    sh1 = mesh_overlap_planar(0.0, 0.0, 1)
    rows.append(K.row("큰 기어·피니언 이 입체 겹침 0.01 세제곱 mm 이하(기어 12곳), 두 굴대 사이 출력 오차 0.2 mm 에도 이가 안 끼임, 이를 한 칸 어긋나게 물려도 안 끼임", msv <= 0.01 and max(pl.values()) <= 0.01 and sh1 <= 0.01,
                      f"실제 이 입체를 큰 기어 12곳(30도 간격, 맞물림 자리를 섞음)에서 겹쳐 본 부피 최댓값 {msv:.4f}. 이 윤곽을 0.25도마다 7.5도(이 한 주기) 돌려 겹친 넓이 최댓값(제곱 mm): 맞을 때 {pl[(0.0, 0.0)]:.4f}, "
                      f"0.2 가까울 때 {pl[(-0.2, 0.0)]:.4f}·멀 때 {pl[(0.2, 0.0)]:.4f}, 위아래로 0.2 비킬 때 {pl[(0.0, 0.2)]:.4f}·{pl[(0.0, -0.2)]:.4f}, 피니언을 이 한 칸(30도) 어긋나게 물릴 때 {sh1:.4f}. "
                      "이 틈이 0.6 mm 라 오차 0.2 에도 안 끼어요"))
    # 4 흔들림(실제 입체)
    sw = solid_swing()
    ok4 = all(abs(v[0] - SWING) < 0.15 for v in sw.values()) and all(v[3] < 0.1 for v in sw.values()) and f"{SWING:.1f}도로 줄어요" in GUIDE["simplify"][1]
    rows.append(K.row("레버 흔들림 각을 실제 입체에서 잼: 식으로 구한 값과 같고, 핀 가운데가 홈 가운데선에서 0.1 mm 이내(위쪽·아래쪽 두 가지 모두), 모델과 다른 만큼을 학생 글에 적음", ok4,
                      f"큰 기어 한 바퀴를 6도마다(60곳) 레버 입체를 핀 높이에서 잘라 핀 자국 가운데로 레버 축 둘레 각을 쟀어요. 위쪽 가지 {sw[0][1]:.2f}~{sw[0][2]:.2f}도 = 흔들림 {sw[0][0]:.2f}도, 아래쪽 가지 {sw[1][1]:.2f}~{sw[1][2]:.2f}도 = {sw[1][0]:.2f}도"
                      f"(식 {SWING:.2f}도, 모델 {SWING_MODEL:g}도: 레버를 {C_MODEL:.1f}에서 {C_LEV:g}로 줄여 {SWING_MODEL - SWING:.2f}도 줄음). 핀 가운데와 홈 가운데선 사이 최대 {max(v[3] for v in sw.values()):.3f} mm. 큰 기어 한 바퀴에 한 번 왕복"))
    # 5 한 바퀴 돌아도 잠기지 않음
    mu, where, bmax = lock_scan(0)
    mu1 = lock_scan(1)
    alt = lock_alt(C_LEV)
    ch = chain_lock()
    low, pts = dead_points(0)
    ok5 = min(mu, mu1[0]) >= LOCK_NEED and abs(alt[0] - mu) < 0.03 and ch["mu_gear"] >= LOCK_NEED and _LK_MODEL[0] < LOCK_NEED
    rows.append(K.row(f"손잡이가 계속 한 바퀴씩 돌아도 장치가 잠기지 않음: 모든 접촉(핀·홈, 레버 눈·굴대, 이 맞물림, 큰 기어 굴대)에 같은 마찰 계수를 쓸 때 잠기기 시작하는 계수가 {LOCK_NEED:g}(0.7 의 1.1배) 이상(기어 한 바퀴 1도마다·양쪽 방향·두 가지 모두)", ok5,
                      f"레버 쪽: 위쪽 가지 {mu:.3f}(큰 기어 {where[0]:.0f}도, {'반시계' if where[1] > 0 else '시계'} 방향), 아래쪽 가지 {mu1[0]:.3f}. 따로 짠 풀이로 다시 구해도 {alt[0]:.3f}. 전달각(홈 벽 법선과 레버가 움직이는 방향 사이 각) 최대 {bmax:.1f}도. "
                      f"레버 돌림힘 평형(핀 마찰은 미끄러지는 방향 반대, 레버 눈 마찰은 굴대 반지름 {R_BEAR:.1f}에서 μ × 힘; 핀 힘이 레버 눈 통 길이 안에 걸려 통 양 끝 힘의 합은 핀 힘과 같음). "
                      f"큰 기어 쪽: 이 힘이 기초원 반지름 {ch['rbg']:.1f} 에서 돌리고 이 마찰(팔 많아야 {ch['l_g']:.1f})과 굴대 마찰(반지름 {BORE / 2:.1f})이 깎아 {ch['mu_gear']:.2f} 에서야 잠겨요. 피니언은 손이 직접 돌려 잠기지 않아요. "
                      f"모델 길이 {C_MODEL:.1f} 라면 {_LK_MODEL[0]:.2f}(전달각 {_LK_MODEL[1]:.0f}도), 레버 굴대를 큰 기어 축 높이로 내려도 {_LK_MODEL0[0]:.2f}, 롤러를 끼워도 {_LK_ROLL[0]:.2f}, 1 mm 더 긴 {C_LEV + 1:g} 이면 {_LK_NEXT[0]:.3f}. "
                      f"레버가 끝에 가는 두 곳(큰 기어 {pts[0] if pts else 0:.0f}도 안팎)에서는 레버 쪽에서 큰 기어를 거꾸로 돌릴 수 없어요(기어 쪽 팔 {low:.2f} mm)"))
    # 6 응력
    sp = stress_path()
    ok6 = all(v * 1.1 <= STRESS_LIM[k] for k, (v, _) in sp.items())
    loads = [(p, post_loads(p)["N"]) for p in STRESS_PHI]
    nmax_at, nmax = max(loads, key=lambda t: t[1])
    n_dead = max(n for p, n in loads if any(abs(((p - q + 180) % 360) - 180) <= 5 for q in pts)) if pts else 0.0
    rows.append(K.row(f"손 {HAND:g} 뉴턴으로 레버 끝을 잡고 손잡이를 맞서 돌려 억지로 돌릴 때(기어 한 바퀴 1도마다, 홈 벽 두 쪽·핀 마찰 방향 두 가지·마찰 있음 없음 모두) 힘이 지나가는 길의 응력이 한계를 1.1로 나눈 값 아래(1 제곱밀리미터당 뉴턴)", ok6,
                      ", ".join(f"{k} {v:.1f}(한계 {STRESS_LIM[k]:g})" for k, (v, _) in sp.items())
                      + f". 이 사이 힘은 손잡이 손 {HAND:g} 뉴턴 × 팔 {R_H:g} ÷ 피니언 기초원 반지름 {RP_P * math.cos(20 * DEG):.1f} 에서, 핀 힘은 레버 끝 {HAND:g} 뉴턴 × 반지름 {C_LEV:g} ÷ (힘 줄과 레버 팔의 수직 거리)에서 둘 가운데 작은 쪽이에요(풀어 구함, 상한 없음). "
                        f"핀이 홈을 미는 힘 가장 큰 값 {nmax:.1f} 뉴턴(큰 기어 {nmax_at:.0f}도), 레버가 끝에 가는 자리 앞뒤 5도 안에서는 {n_dead:.1f} 뉴턴: 끝 자리에서는 홈 법선이 레버 팔과 비켜 있어 레버 손이 이겨 불어나지 않아요. "
                        f"굴대 셋은 속의 꼬치를 빼고(속이 빈 단면) 단면 계수를 잡았고, 굴대 속 꼬치는 굴대와 같이 휘어 굴대 뿌리 모멘트를 굳기 비로 나눠 받아요(플라스틱 {E_PLA:g}·대나무 {E_BAMBOO:g}, 꼬치가 가장 많이 받게). "
                        "손잡이 꼬치는 손가락에서 팔 앞면까지 굽힘(한계 35)을 쟀어요. 세워 뽑는 곳은 한계를 낮게(굴대·핀·목 10, 이뿌리·막대·팔 15) 잡았어요"))
    # 6b 받침틀을 붙잡는 꼬치
    one, two = anchor_pull()
    shear = 2 * HAND / len(ANCHORS) / (math.pi * (K.SKEWER_D / 2) ** 2)
    rows.append(K.row(f"받침틀을 붙잡는 꼬치({P_H}·{G_H} 굴대 속)가 안 뽑힘: 손 10 뉴턴 하나(손잡이 또는 레버 끝, 어느 방향이든)나, 레버 끝을 잡고 손잡이를 맞서 돌리는 두 손(판과 나란한 힘)이 걸릴 때 꼬치 하나가 받는 뽑는 힘이 {PEG_PULL / 1.1:.1f} 뉴턴(꼭 끼운 꼬치가 뽑히기 시작하는 힘 {PEG_PULL:g} 나누기 1.1, n133·n134 와 같은 값) 아래",
                      max(one[0], two[0]) <= PEG_PULL / 1.1,
                      f"받침틀 판(위아래 {2 * FH:g} mm)이 뒤판에 대여 있고, 판 둘레의 한 변을 축으로 들리려 할 때 두 꼬치가 거리에 비례해 받는다고 보면: 손 하나 가장 나쁠 때 {one[0]:.1f} 뉴턴({one[1][1]} 손, 큰 기어 {one[1][0]:.0f}도), 두 손으로 억지로 돌릴 때 {two[0]:.1f} 뉴턴. "
                      f"이·핀·굴대 힘은 받침틀 안에서 서로 지워져요(굴대 셋이 한 몸). 레버 굴대 꼬치는 막힌 구멍 속이라 받침틀을 붙잡지 않고 고리만 받쳐요. 옆으로 미는 손 힘 둘이 두 꼬치를 자르려는 응력 {shear:.2f}"))
    # 7 헛돎
    ok7 = (f"{_LM['backlash']:.1f}도" in GUIDE["simplify"][7] and f"{_LM['lev']:.1f}도" in GUIDE["simplify"][7])
    rows.append(K.row("방향을 바꿀 때 헛도는 각을 실제 모양에서 재서 학생 글에 적음(이 틈새·홈 틈, 손잡이 팔은 피니언과 한 몸)", ok7 and _LM["lev"] < 3.0 and _LM["hand"] < 5.0,
                      f"피니언 이 틈새: 큰 기어를 고정하고 피니언이 안 부딪히고 돌 수 있는 각을 8자리에서 재니 {_LM['backlash_lo']:.2f}~{_LM['backlash']:.2f}도(피치 틈 {BACKLASH:g} mm) = 손잡이가 헛도는 각"
                      f"(큰 기어로는 {_LM['hand'] / 4:.2f}도). 핀 놀음: 홈 폭 {2 * HW:g} − 핀 지름 {2 * PIN_R:g} = {_LM['play_mm']:.2f} mm 라 레버가 {_LM['lev']:.2f}도(가장 나쁜 곳) 덜 가요. 학생 글에 적었어요"))
    # 8 입체 움직임
    bad, wv, n = overlaps()
    rows.append(K.row(f"입체로 움직여 겹침 0.01 세제곱 mm 이하(큰 기어 {len(PHIS)}곳 × 움직이는 부품 쌍·고정 부품마다)", not bad,
                      "; ".join(bad[:5]) if bad else f"{n}쌍 재어 겹친 부피 최대 {wv:.5f}(큰 기어·피니언과 팔·손잡이 꼬치·레버 × 받침틀과 가리개·막음 기둥·고리·꼬치·뒤판·바닥판)"))
    # 9 조립 경로
    ap = assembly_paths()
    rows.append(K.row("조립 순서대로 2 mm 씩 밀어 넣을 때 이미 끼운 것에 막히지 않음(레버는 큰 기어 네 자리에서 핀을 홈에 앉힘)", all(v <= 0.01 for _, v in ap), "; ".join(f"{nm} {v:.3f}" for nm, v in ap)))
    # 10 손가락·손잡이
    fg, fwh = finger_gap()
    engage = Z_ARM[1] - Z_ARM[0]
    y_low = P0[1] - R_H - ARM_W / 2
    ok10 = R_H >= 18 and engage >= 8 and SK_H[2] <= 60 and fg >= FING_NEED * 1.1 and y_low - K.BASE_TOP >= 12 and abs(SK_H[1] - Z_ARM[0]) < 1e-9
    rows.append(K.row(f"손가락 자리: 손잡이 꼬치 끝 {FING_L:g} mm 둘레 지름 {FING_D:g} mm 원통이 다른 모든 부품·뒤판·바닥판에서 {FING_NEED:g} mm 이상(×1.1), 손잡이 팔 18 mm 이상·물림 8 mm 이상·끝 뒤판 앞 60 mm 이내", ok10,
                      f"팔 길이 {R_H:g}, 구멍 물림 {engage:g}(꼬치 뒤 끝을 팔 뒷면에 맞춤), 끝 뒤판 앞 {SK_H[2]:g}, 팔이 가장 낮은 곳 바닥판 위 {y_low - K.BASE_TOP:.0f} mm. 손가락 원통({SK_H[2] - FING_L:g}~{SK_H[2]:g})을 큰 기어 12곳에서 모든 부품·고정 부품과의 가장 가까운 거리 "
                      f"{fg:.1f} mm({fwh[0]}, 기어 {fwh[1]:.0f}도, 기준의 1.1배 {FING_NEED * 1.1:.1f} 이상)"))
    # 11 맞물림 끼임·닫히는 틈
    ng = nip_guard()
    lg = lever_gaps()
    sq = ng["sq"]
    zg_ = (lg["rib"], lg["frame"], lg["arm_rib"], lg["arm_guard"])
    ok11 = (ng["blocked"] > 1.0 and ng["gap"] < FING_D / 4 and sq["squeeze"] * 1.1 <= PAIN / 4 and lg["hi"] * 1.1 < TIP_D and lg["eye"] * 1.1 < TIP_D and lg["hub"] > 0
            and max(zg_) * 1.1 < TIP_D and "손가락을 넣지 않아요" in GUIDE["steps"][6])
    rows.append(K.row(f"손가락이 끼지 않음: 이가 물려 들어가는 위쪽 쐐기를 받침틀의 낮은 턱(가리개)이 채우고, 가리개가 없어도 지름 {FING_D:g} 손가락이 4분의 1 눌린 자리(12 mm)에서 이가 누르는 힘이 손가락이 아파지는 힘의 4분의 1({PAIN / 4:g} 뉴턴) 아래(×1.1, n130 방식). "
                      f"레버와 같은 높이의 고정 부품 사이 닫히는 틈은 늘 손끝({TIP_D:g} mm)보다 좁고(×1.1), 큰 기어 통·꼬치는 레버보다 뒤에서 끝나 레버와 같은 높이에 없음, 앞뒤로 겹치는 이웃과의 앞뒤 틈도 손끝보다 좁음", ok11,
                      f"눌린 손가락이 낄 자리(피니언 축에서 위로 {sq['c'][1] - P0[1]:.1f} mm)는 가리개와 {ng['blocked']:.0f} 제곱 mm 겹쳐 들어갈 수 없어요. 가리개 맨 아래 끝(피니언 축에서 위로 {ng['h']:.1f} mm)과 이끝 원 사이 틈 피니언 쪽 {ng['dp']:.1f}·큰 기어 쪽 {ng['dg']:.1f} mm(손가락 4분의 1 {FING_D / 4:g} 아래). "
                      f"가리개가 없을 때 그 자리에서 손 돌림힘 {HAND * R_H:g} 뉴턴밀리미터로 두 이끝이 손가락을 끌어당기면 누르는 힘 피니언 쪽 {sq['N1']:.1f}·큰 기어 쪽 {sq['N2']:.1f} 뉴턴. "
                      f"레버(눈 통 둘레 빼고)와 막음 기둥 사이 평면 거리 {lg['lo']:.1f}~{lg['hi']:.1f} mm, 눈 통과 막음 기둥 {lg['eye']:.1f} mm(일정). 큰 기어 통 앞면은 레버 막대보다 {lg['hub']:.1f} mm 뒤이고 큰 기어 꼬치는 굴대 속에서 끝나요(레버가 큰 기어 가운데 기둥 옆을 지나며 손가락을 누를 곳이 없음). "
                      f"앞뒤 틈: 레버와 리브 {lg['rib']:.1f}, 레버 눈 통과 받침틀 판 {lg['frame']:.1f}, 손잡이 팔과 리브 {lg['arm_rib']:.1f}, 손잡이 팔과 가리개 {lg['arm_guard']:.1f} mm. 학생 글에 경고"))
    # 12 앞뒤 쌓기와 기울어짐
    te = tilt_effects()
    pe_ = pin_engagement()
    f_g = Z_PT1 - Z_GP
    g_fwd = vol(big_at(0.0).translate((0, 0, f_g + 0.3)) ^ pinarm_at(0.0))
    p_fwd = vol(pinarm_at(0.0).translate((0, 0, Z_RING_P - Z_ARM[1] + 0.3)) ^ _ring(*P0, Z_RING_P))
    l_fwd = vol(lever_at(0.0).translate((0, 0, Z_RING_E - Z_LEV[1] + 0.3)) ^ _ring(*E0, Z_RING_E))
    g_back = vol(big_at(0.0).translate((0, 0, -0.5)) ^ frame_asm())
    g_keep = Z_POST_G - (Z_B + f_g)                 # 큰 기어가 앞으로 끝까지 가도 굴대에 끼어 있는 길이
    ok12 = (Z_B - Z_PL >= 0.5 and Z_LEV[0] - Z_RIB >= 0.3 and Z_ARM[0] - Z_RIB >= 0.3 and Z_LT0 - Z_PL >= 0.5
            and g_fwd > 1 and p_fwd > 1 and l_fwd > 1 and g_back > 0.5 and g_keep >= 10.0 and SK_G[2] <= Z_POST_G - 0.5
            and SK_P[2] - Z_RING_P - RING_T >= 4.0 and SK_E[2] - Z_RING_E - RING_T >= 4.0
            and Z_POST_G < Z_BORE_G and Z_POST_P < Z_PN and Z_POST_E < Z_LEV[1] - 2.0
            and te["gear_frame"] <= 0.01 and te["gear_pin"] <= 0.01 and te["lever_gear"] <= 0.01 and te["mesh_left"] >= 3.0 and pe_["worst"] >= 1.0)
    rows.append(K.row("앞뒤(z) 쌓기와 빠지지 않음: 고리가 피니언과 팔·레버를 앞에서 막고 피니언 목이 큰 기어를 앞에서 막음, 뒤로는 굴대 끝이 받쳐 판에 안 닿음, 굴대 구멍 놀음으로 기울어도 안 닿고 맞물림이 남고, "
                      "레버·큰 기어가 함께 가장 나쁘게 기울고 앞뒤로 놀아도 핀이 홈에 1 mm 넘게 걸침, 꼬치 끝은 고리 앞으로 4 mm 넘게", ok12,
                      f"받침틀 판 0~{Z_PL:g}(가리개 ~{Z_GUARD:g}, 막음 기둥 ~{Z_BLOCK:g}) · 기어 판 {Z_B:g}~{Z_GP:g}(리브 ~{Z_RIB:g}, 통 ~{Z_HUBG:g}) · 피니언 이 {Z_B:g}~{Z_PT1:g}, 목 ~{Z_ARM[0]:g}, 손잡이 팔 {Z_ARM[0]:g}~{Z_ARM[1]:g} · 레버 막대 {Z_LEV[0]:g}~{Z_LEV[1]:g}(눈 통 {Z_LT0:g}부터, 핀 {Z_PIN0:g}부터) · "
                      f"고리 팔 {Z_RING_P:g}~{Z_RING_P + 2:g}·레버 {Z_RING_E:g}~{Z_RING_E + 2:g}. 꼬치 끝 {SK_P[2]:g}·{SK_E[2]:g}(고리 앞으로 {SK_P[2] - Z_RING_P - 2:.1f}·{SK_E[2] - Z_RING_E - 2:.1f}), 큰 기어 꼬치는 굴대 윗면 {Z_POST_G:.1f} 아래 {SK_G[2]:g} 에서 끝나요. "
                      f"앞으로 0.3 빠지려 하면 고리와 {p_fwd:.1f}·{l_fwd:.1f} 세제곱 mm 겹쳐 막혀요. 큰 기어는 앞으로 {f_g:.1f} mm 놀면 피니언 목에 닿아(더 0.3 가면 겹침 {g_fwd:.1f}) 멈추고(홈 바닥도 그때 레버 핀 끝에 닿아요: 핀 끝과 홈 바닥 틈 {Z_PIN0 - Z_GF:.1f}), 그때도 굴대에 {g_keep:.1f} mm 끼어 있어요. 뒤로 밀면 큰 기어는 굴대 끝에 먼저 닿아(겹침 {g_back:.1f}) 판에 안 비벼요. "
                      f"굴대 구멍 놀음 한쪽 0.2 로 기울면(받침 길이 큰 기어 {te['Lg']:.1f}·레버 {te['Ll']:.1f}·피니언 {te['Lp']:.1f} → 기울기 {te['tg']:.2f}·{te['tl']:.2f}·{te['tp']:.2f}도) 8 방향 모두 큰 기어와 받침틀 겹침 {te['gear_frame']:.4f}·피니언 목과 {te['gear_pin']:.4f}, "
                      f"레버와 기어·받침틀 겹침 {te['lever_gear']:.4f}, 큰 기어가 기울어도 피니언과 맞물려 남는 두께 {te['mesh_left']:.1f}(이 판 {Z_GP - Z_B:.1f} 중). "
                      f"핀이 리브에 걸친 깊이: 똑바를 때 {pe_['nominal']:.1f} mm, 큰 기어 12자리마다 큰 기어·레버를 따로 8 방향 두 부호로 기울인 입체에서 리브 윗면 가장 낮은 값과 핀 끝 가장 높은 값을 함께 일어난다고 보고 앞뒤 놀음 {pe_['axial']:.1f} 까지 빼도 {pe_['worst']:.1f} mm(큰 기어 {pe_['where'][0]:.0f}도)"))
    # 13 꼬치 길이
    cnt = {}
    for s_ in SKEWERS:
        cnt[s_["len"]] = cnt.get(s_["len"], 0) + s_["count"]
    cut = ", ".join(f"{k} mm {v}개" for k, v in sorted(cnt.items(), key=lambda t: -t[0]))
    ok13 = (all(s_["len"] % 5 == 0 for s_ in SKEWERS) and min(s_["len"] for s_ in SKEWERS) >= 15 and all(abs(q[2] - q[1] - q[0]) < 1e-9 for q in (SK_G, SK_P, SK_E, SK_H))
            and max(SK_G[2], SK_P[2], SK_E[2]) <= 40 and SK_H[2] <= 60 and sum(RINGS.values()) == 2 and min(SK_G[1], SK_P[1]) <= -K.BOARD_T - 1.5 and SK_E[1] >= Z_EHOLE - 1e-9
            and cut in GUIDE["steps"][0] and cut == CUT_TEXT)
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 굴대 꼬치 앞으로 40 mm 이내·손잡이 끝 60 mm 이내, 뒤판에 꽂는 꼬치는 뒤로 1.5 mm 넘게 나옴, 레버 굴대 꼬치는 막힌 구멍 바닥에 닿음, 고리 개수가 고리 자리 수와 같음, 자르기 글이 표와 같음", ok13,
                      f"길이별 개수 {cut}. 큰 기어 꼬치 {SK_G[1]:g}~{SK_G[2]:g}, 피니언 꼬치 {SK_P[1]:g}~{SK_P[2]:g}, 레버 굴대 꼬치 {SK_E[1]:g}~{SK_E[2]:g}(막힌 구멍 바닥 {Z_EHOLE:g}), 손잡이 {SK_H[1]:g}~{SK_H[2]:g}. 얇은 고리 {RINGS[2]}개(피니언·레버 굴대)"))
    # 14 구멍 크기
    pa0, ba0, la0, fa0 = pinarm_asm(), big_asm(), lever_asm(), frame_asm()
    hr = {"받침틀 굴대 속 꼬치 구멍(꼭 낌)": (_hole_r(fa0, 8.0, G0), FIT_R),
          "레버 굴대 속 막힌 꼬치 구멍(꼭 낌)": (_hole_r(fa0, 8.0, E0), FIT_R),
          "큰 기어 굴대 구멍(도는)": (_hole_r(ba0, Z_B + 2.0, (0.0, 0.0)), BORE / 2),
          "큰 기어 앞 덮개 구멍": (_hole_r(ba0, Z_HUBG - 0.5, (0.0, 0.0)), HOLE_R),
          "피니언 굴대 구멍(도는)": (_hole_r(pa0, Z_B + 2.0, (0.0, 0.0)), BORE / 2),
          "피니언 팔 앞 덮개 구멍": (_hole_r(pa0, Z_ARM[1] - 0.5, (0.0, 0.0)), HOLE_R),
          "팔 손잡이 꼬치 구멍(꼭 낌)": (_hole_r(pa0, (Z_ARM[0] + Z_ARM[1]) / 2, (R_H, 0.0)), FIT_R),
          "레버 굴대 구멍(도는)": (_hole_r(la0, Z_LT0 + 2.0, (0.0, 0.0)), BORE / 2),
          "레버 앞 덮개 구멍": (_hole_r(la0, Z_LEV[1] - 0.5, (0.0, 0.0)), HOLE_R)}
    e_floor = _hole_r(fa0, Z_EHOLE - 0.5, E0)
    ok14 = all(abs(a - b) < 0.06 for a, b in hr.values()) and e_floor == 0.0 and (BORE - POST_D) / 2 >= 0.2 - 1e-9 and HOLE_R - K.SKEWER_D / 2 >= 0.4 and 2 * HW - 2 * PIN_R >= 0.6
    rows.append(K.row("꼬치·굴대·핀이 구멍에 들어감(부품을 잘라 잼), 굴대 놀음 한쪽 0.2, 앞 덮개 구멍은 꼬치에 안 닿고 고리가 막음, 레버 굴대 꼬치 구멍은 바닥이 막힘, 홈은 핀보다 넓음", ok14,
                      ", ".join(f"{k} 반지름 {a:.2f}" for k, (a, b) in hr.items()) + f", 레버 굴대 구멍 바닥 아래 {'막힘' if e_floor == 0.0 else '뚫림'} — 꼬치 반지름 {K.SKEWER_D / 2:g}, 굴대 지름 {POST_D:g}(구멍 {BORE:g}), 고리 안지름 {K.RING_D:g}·바깥지름 {K.RING_OD:g}(구멍들보다 큼), "
                      f"홈 폭 {2 * HW:g}·핀 지름 {2 * PIN_R:g}(놀음 한쪽 {HW - PIN_R:.1f})"))
    # 15 살 두께
    walls = {"받침틀 판 두께": Z_PL, "굴대 둘레 살(꼬치 구멍)": POST_D / 2 - FIT_R, "레버 굴대 구멍 바닥": Z_EHOLE, "큰 기어 통 벽": HUB_G - BORE / 2, "큰 기어 통 앞 덮개": Z_HUBG - (Z_BORE_G + CONE_H),
             "피니언 이뿌리~굴대 구멍": RF_P - BORE / 2, "피니언 목 벽": COLLAR_R - BORE / 2, "레버 눈 통 벽": EYE_R - BORE / 2, "레버 앞 덮개": 2.0, "손잡이 팔 두께": Z_ARM[1] - Z_ARM[0],
             "손잡이 팔 앞 덮개": Z_ARM[1] - Z_PN, "레버 막대 두께": Z_LEV[1] - Z_LEV[0], "기어 판 두께": Z_GP - Z_B, "홈 리브": RIB, "리브 바깥 판살": WALL_G, "홈 바닥 판": Z_GF - Z_B,
             "기어 판 평면 살(바퀴살 창 둘레)": K.min_wall(K.D.man_slice(ba0, Z_B + 1.0)), "받침틀 판 평면 살": K.min_wall(K.D.man_slice(fa0, 1.5)), "가리개 평면 살(2 mm 원이 구석까지 다 지나감)": 2.0 if abs(guard_plan().buffer(-1.0, 32).buffer(1.0, 32).area - guard_plan().area) < 0.5 else 0.0,
             "손잡이 팔 평면 살": K.min_wall(K.D.man_slice(pa0, Z_ARM[0] + 1.0)), "레버 평면 살": K.min_wall(K.D.man_slice(la0, Z_LEV[0] + 1.0)), "이끝": min(tip_p, tip_g)}
    rows.append(K.row("살 두께 2 mm 이상(이끝은 위 이 모양 검사에서 1.2 mm 이상)", all(v >= K.MIN_WALL - 1e-6 for k_, v in walls.items() if k_ != "이끝") and walls["이끝"] >= 1.2,
                      ", ".join(f"{k_} {v:.2f}" for k_, v in walls.items())))
    # 16 서포트·STL·크기
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        a = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        ok_ov &= a < 1.0
        rep.append(f"{p['file'][4:-4]} {a:.1f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 바닥이 아닌 곳에 45도보다 눕는 아래 면이 없음)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s_ <= K.BED - 6 and abs(z) < 1e-6 for _, s_, z in sizes), ", ".join(f"{n_} {s_:.0f}" for n_, s_, z in sizes) + " mm"))
    # 17 무대 안
    bx0, by0, bx1, by1 = 1e9, 1e9, -1e9, -1e9
    for ph in range(0, 360, 10):
        for g_ in (arm_plan_at(float(ph)), lever_plan_at(float(ph), 0), lever_plan_at(float(ph), 1)):
            b = g_.bounds
            bx0, by0, bx1, by1 = min(bx0, b[0]), min(by0, b[1]), max(bx1, b[2]), max(by1, b[3])
    gb = _at(big_plan(), 0.0, G0).bounds
    fb = frame_plan().bounds
    bx0, by0, bx1, by1 = min(bx0, gb[0], fb[0]), min(by0, gb[1], fb[1]), max(bx1, gb[2], fb[2]), max(by1, gb[3], fb[3])
    ok17 = bx1 <= K.BOARD_X[1] - 5 and bx0 >= K.BOARD_X[0] + 5 and by1 <= K.BOARD_Y[1] - 5 and by0 >= K.BASE_TOP + 3
    rows.append(K.row("무대 안: 모든 자세에서 큰 기어·팔·레버·받침틀이 뒤판 가로 가장자리 5 mm 안, 위 끝 5 mm 아래, 바닥판 위", ok17,
                      f"가로 {bx0:.1f}~{bx1:.1f}(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}), 세로 {by0:.1f}~{by1:.1f}(바닥판 윗면 {K.BASE_TOP:g}, 뒤판 위 끝 {K.BOARD_Y[1]:g}). 큰 기어 가장 낮은 곳 바닥판 위 {gb[1] - K.BASE_TOP:.1f} mm"))
    # 18 다른 자리에 끼워도(이 한 칸·아래쪽 홈 교차)
    fr_ = frame_asm()
    blk = min(vol(lever_at(float(ph), 1) ^ fr_) for ph in range(0, 360, 10))
    ok18 = sh1 <= 0.01 and not bad and blk >= 20.0
    rows.append(K.row("어느 자리에 끼워도 같은 장치이거나 못 끼움: 피니언을 이 한 칸 어긋나게 물려도 같이 움직이고, 레버 핀을 홈의 아래쪽 교차점에 걸려 하면(레버 막대가 큰 기어 가운데 위를 지남) 큰 기어 어느 자리에서나 막음 기둥과 겹쳐 끼워지지 않음", ok18,
                      f"이 한 칸 어긋난 맞물림 겹침 넓이 {sh1:.4f}: 맞물림은 이 한 칸마다 같은 모양이라 큰 기어 처음 자리만 달라져요. 레버를 아래쪽 가지로 앉히면 큰 기어 10도마다 36곳 모두 받침틀(막음 기둥)과 {blk:.0f} 세제곱 mm 넘게 겹쳐요(기둥 반지름 {BLOCK_R:g}, 레버 축에서 16 mm, 높이 {Z_BLOCK:g}). "
                      "위쪽 가지 레버는 입체 움직임 검사(위)에서 기둥과 겹침 0. 끝 멈춤이 없어 계속 돌아서 꼬치로 막을 것이 없어요"))
    return rows
