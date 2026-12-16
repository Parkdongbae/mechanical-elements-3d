# 020 도르래 배열 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m020.ts, 설계표 docs/mm507-sheets/020.md 를 참고.
# 줄 3개가 모두 추(동전 통)에 매여 있다: 줄 a = 추 → 고정 도르래 F 위 → 움직도르래 M2 매달림,
# 줄 b = 추 → M2 위 → M3 매달림, 줄 c = 추 → M3 위 → 당기는 끝(손잡이 고리).
# 당기는 끝을 7 mm 당기면 추가 1 mm 올라온다(줄이 추에 매인 가닥 수 4 + 2 + 1 = 7).
# 사서 쓰는 것: 꼬치, 가는 끈, 추(100원 동전).
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 −15). 줄·도르래·추통 가운데 판은 z = ZC.
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 20
NAME = "도르래 배열"
MODEL = "m020"

# ═════════════════ 도르래 크기 ═════════════════
R_OF, R_O2, R_O3 = 15.0, 13.0, 11.0      # 바깥 반지름: 고정 F, 움직 M2, 움직 M3 (3D 모델 13·11·9 mm 를 키움)
GD = 2.4                         # 홈 깊이(≥ 2)
GW = 1.2                         # 홈 바닥 폭
W = 10.0                         # 도르래 두께(날 2 + 홈 입구 6 + 날 2)
R_HUB = 5.5
SPOKE_W = 3.0
ROPE_D = 1.5                     # 줄(끈) 지름 1.5 mm 안팎


def r_b(r_o):
    return r_o - GD


def rope_c(r_o, d=ROPE_D):
    """V 홈 에 얹힌 줄 가운데 반지름"""
    return r_b(r_o) - GW / 2 + (d / 2) * math.sqrt(2)


RCF, RC2, RC3 = rope_c(R_OF), rope_c(R_O2), rope_c(R_O3)   # 13.06, 11.06, 9.06
SUM_RC = RCF + RC2 + RC3

# ═════════════════ 자리(가로) ═════════════════
HOLE_F = "L14"
XF, YF = K.hole(HOLE_F)          # 고정 도르래 축 (10, 150)
X_A = XF + RCF                   # 줄 a 가 추에 매인 곳(F 오른쪽 가닥)
X_2 = XF - RCF                   # M2 가운데(줄 a 가 F 왼쪽에서 내려와 M2 에 매임)
X_B = X_2 + RC2                  # 줄 b 가 추에 매인 곳(M2 오른쪽 가닥)
X_3 = X_2 - RC2                  # M3 가운데
X_C = X_3 + RC3                  # 줄 c 가 추에 매인 곳(M3 오른쪽 가닥)
X_H = X_3 - RC3                  # 당기는 끝(M3 왼쪽 가닥)
X_W = (4 * X_A + 2 * X_B + X_C) / 7        # 추통 가운데 = 세 줄 힘의 무게 중심(수평 유지)

# ═════════════════ 높이 ═════════════════
U_MAX = 5.0                      # 추가 올라오는 거리(당기는 끝은 7 배)
BASE_TOP = K.BASE_TOP
Y2_0 = 111.0                     # 쉴 때 M2 축 높이
Y3_0 = 74.0                      # 쉴 때 M3 축 높이
Y_H0 = 62.0                      # 쉴 때 당김 고리 윗끝(줄 매는 곳)


def pose(u):
    """추가 u 올라온 자세의 높이들"""
    return dict(ye=Y_E0 + u, y2=Y2_0 - u, y3=Y3_0 - 3 * u, yh=Y_H0 - 7 * u)


# ═════════════════ 틀(요크, 움직도르래를 매다는 틀) ═════════════════
CG = W + 1.0                     # 두 볼 사이(도르래 0.5 mm 씩 띄움)
CT = 3.5                         # 볼 두께
CW = 12.0                        # 볼(와 다리) 폭
KNOT = 5.0                       # 도르래 윗면과 다리 밑면 사이(줄 매듭 자리)
BH = 4.0                         # 다리(가로대) 두께
HOLE_ROPE_D = 3.4                # 다리의 줄 구멍
YK_Z = CG / 2 + CT               # 틀의 반폭(앞뒤)

# 100원 동전
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42
N_BAR = 8                        # 추통에 넣는 동전

# 추통(뽑는 자세: 바닥이 z=0, 입 위로)
B_RO_TOP, B_RO_BOT = 15.0, 14.5
B_WALL = 2.0
B_FLOOR = 2.0
H_RIM = B_FLOOR + N_BAR * COIN_T + 1.5       # 입 둘레 높이 17.5
GAP_COIN = 7.3                   # 입과 가로대 사이(동전을 비스듬히 밀어 넣는 틈. 458 에서 시험)
Y_UND = H_RIM + GAP_COIN         # 가로대 밑면 24.8
HUB_R = 4.2                      # 줄 구멍 둘레(눈물 구멍 뾰족 끝 위 살 2.1 mm)
EYE_R = 1.5
EYE_H = Y_UND + HUB_R            # 줄 구멍 높이 28.5(추통 바닥에서)
BAR_Z = 2.0                      # 가로대·다리 앞뒤 반폭
BAR_REST = BASE_TOP + 0.5        # 쉴 때 추통 바닥 높이
Y_E0 = BAR_REST + EYE_H          # 쉴 때 추통 줄 구멍 높이 37.5

# 당김 고리(손가락 끝을 넣거나 줄 끝을 쥐는 고리)
RING_O, RING_I, RING_T = 8.0, 4.5, 5.0        # 바깥·안 반지름, 두께

# ═════════════════ 앞뒤(z) 쌓기 ═════════════════
N_RING4 = 4
Z_PB = K.BOARD_FRONT + 4.0 * N_RING4         # F 뒷면 z (1)
ZC = Z_PB + W / 2                            # 판 가운데 z (6)
Z_RING2 = Z_PB + W + 0.5                     # 앞 2 mm 고리 뒷면 (11.5)
SK_LEN = 35                                  # F 축 꼬치
SK_Z0 = K.BOARD_FRONT - K.BOARD_T            # −21
SK_Z1 = SK_Z0 + SK_LEN                       # 14
AX_LEN = 20                                  # 움직도르래 축 꼬치(틀 볼 둘 + 도르래)
DEG = math.pi / 180


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=128):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def vol(m):
    return float(m.volume())


def teardrop(cx, cy, r, up=True):
    """뾰족한 쪽이 위(up) 또는 아래인 눈물 모양(옆으로 뚫는 구멍을 받침 없이 뽑게)"""
    k = r * math.sqrt(0.5)
    s = 1 if up else -1
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + s * k), (cx, cy + s * r * math.sqrt(2)), (cx + k, cy + s * k)])])


def prism_xz(g, y0, y1):
    """평면 (x, z) 모양을 y0 ~ y1 로 민 입체(추통 뽑는 자세 좌표)"""
    return K.prism(g, 0.0, y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0))


# ═════════════════ 도르래 ═════════════════
def pulley_print(r_o):
    """뒷면이 바닥(z = 0). 축은 z. 고리(꼬치) 구멍은 도는 구멍. 가운데에 V 홈(45°, 받침 없이 뽑힘)"""
    rb = r_b(r_o)
    run = r_o - rb
    zm = W / 2
    m = rev([(0, 0), (r_o, 0), (r_o, zm - GW / 2 - run), (rb, zm - GW / 2), (rb, zm + GW / 2), (r_o, zm + GW / 2 + run), (r_o, W), (0, W)], 160)
    wo = rb - 2.4                                  # 바퀴살 창 바깥 반지름(테 살 2.4)
    if wo - R_HUB >= 2.5:                  # 창을 낼 만큼 크면
        spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, r_o + 1, SPOKE_W / 2), a, (0, 0)) for a in (30, 90, 150, 210, 270, 330)])
        ring = Point(0, 0).buffer(wo, 96).difference(Point(0, 0).buffer(R_HUB + 0.0, 96))
        m = m - K.prism(ring.difference(spokes), -1, W + 1)
    return m - K.prism(K.turn_hole(), -1, W + 1)


def pulley_f():
    return pulley_print(R_OF)


def pulley_2():
    return pulley_print(R_O2)


def pulley_3():
    return pulley_print(R_O3)


def has_windows(r_o):
    return r_b(r_o) - 2.4 - R_HUB >= 2.5


def pulley_f_asm(deg=0.0):
    return pulley_f().rotate((0, 0, deg)).translate((XF, YF, Z_PB))


def pulley_m_asm(r_o, x, y, deg=0.0):
    return pulley_print(r_o).rotate((0, 0, deg)).translate((x, y, ZC - W / 2))


# ═════════════════ 틀(요크) ═════════════════
def yoke_dims(r_o):
    by0 = r_o + KNOT                 # 다리 밑면(축 기준)
    by1 = by0 + BH                   # 다리 윗면
    return by0, by1


def yoke_asm_local(r_o):
    """조립 자세(축 가운데 = 원점, 위 = +y, 앞 = +z). 볼 둘 + 다리 + 줄 구멍. 축 구멍은 눈물 모양(뾰족한 쪽 아래)"""
    by0, by1 = yoke_dims(r_o)
    cheek = unary_union([Point(0, 0).buffer(CW / 2, 64), box(-CW / 2, 0, CW / 2, by1)])
    cheek = cheek.difference(teardrop(0, 0, K.FIT_D / 2, up=False))
    m = K.prism(cheek, CG / 2, YK_Z) + K.prism(cheek, -YK_Z, -CG / 2)
    bridge = bx(-CW / 2, CW / 2, by0, by1, -YK_Z, YK_Z)
    hole = mf.Manifold.cylinder(BH + 2.0, HOLE_ROPE_D / 2, HOLE_ROPE_D / 2, 32).rotate((-90, 0, 0)).translate((0, by0 - 1.0, 0))
    return m + bridge - hole


def yoke_print(r_o):
    """뽑는 자세: 다리(위)를 바닥에 깔고 볼이 위로 서는 자세(조립 자세를 뒤집음). 받침 없음"""
    by0, by1 = yoke_dims(r_o)
    return yoke_asm_local(r_o).rotate((-90, 0, 0)).translate((0, 0, by1))


def yoke_2():
    return yoke_print(R_O2)


def yoke_3():
    return yoke_print(R_O3)


def yoke_asm(r_o, x, y):
    return yoke_asm_local(r_o).translate((x, y, ZC))


def axle_asm(x, y):
    return mf.Manifold.cylinder(AX_LEN, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((x, y, ZC - AX_LEN / 2))


# ═════════════════ 추통(동전 통 + 가로대 + 줄 구멍 셋) ═════════════════
BX0, BX1 = None, None


def bar_geom():
    """뽑는 자세 좌표(통 가운데 = 원점, 바닥 z=0)의 평면 도형들: 줄 구멍 x(통 가운데 기준)"""
    return dict(ea=X_A - X_W, eb=X_B - X_W, ec=X_C - X_W)


def bar_plate(holes=True):
    """가로대·다리·받침 다리의 앞모습(통 가운데 = x 0, 통 바닥 = y 0)"""
    g = bar_geom()
    pz = EYE_H
    x_l = g["ec"] - HUB_R                                       # 가로대 왼끝
    x_r = B_RO_TOP                                               # 가로대 오른끝(오른쪽 다리 바깥면)
    legs = [box(B_RO_TOP - B_WALL, H_RIM - 0.4, B_RO_TOP, Y_UND + 0.2), box(-B_RO_TOP, H_RIM - 0.4, -B_RO_TOP + B_WALL, Y_UND + 0.2)]
    top = pz + 1.0
    cross = box(x_l, Y_UND, x_r, top)
    hubs = [Point(g[k], pz).buffer(HUB_R, 48) for k in ("ea", "eb", "ec")]
    # 왼쪽 비스듬한 받침 다리: 통 옆면(입 아래 10 mm)에서 왼쪽 위로 가로대 왼끝까지 (바깥면 기울기 ≈ 26°)
    y_s = H_RIM - 10.0
    strut = Polygon([(-B_RO_TOP + B_WALL, y_s), (-B_RO_TOP - 0.3, y_s), (x_l, Y_UND + 0.2), (x_l + 3.2, Y_UND + 0.2)])
    plate = unary_union([cross] + hubs + legs + [strut])
    if holes:
        for k in ("ea", "eb", "ec"):
            plate = plate.difference(teardrop(g[k], pz, EYE_R))
    return plate


def bar_print():
    """입이 위, 바닥이 z = 0. 좌표 (PX, PY, PZ) = (그룹 x − X_W, −그룹 z, 그룹 y − 바닥).
    통 위에 가로대(줄 구멍 셋) + 다리 둘. 왼쪽 구멍은 통 밖이라 비스듬한 받침 다리로 받친다."""
    outer = rev([(0, 0), (B_RO_BOT, 0), (B_RO_TOP, H_RIM), (0, H_RIM)])
    cav = rev([(0, B_FLOOR), (B_RO_BOT - B_WALL, B_FLOOR), (B_RO_TOP - B_WALL, H_RIM + 0.2), (0, H_RIM + 0.2)])
    return (outer + prism_xz(bar_plate(), -BAR_Z, BAR_Z)) - cav


def _bar_local(m):
    """뽑는 자세 → 그룹 좌표(원점 = 통 가운데 바닥)"""
    return m.rotate((-90, 0, 0))


def bar_asm(u):
    """추통: 통 가운데 x = X_W, 바닥 높이 BAR_REST + u, 앞뒤 가운데 ZC"""
    return _bar_local(bar_print()).translate((X_W, BAR_REST + u, ZC))


# ═════════════════ 당김 고리 ═════════════════
def ring_print():
    return K.prism(Point(0, 0).buffer(RING_O, 64).difference(Point(0, 0).buffer(RING_I, 64)), 0.0, RING_T)


def ring_asm(yh):
    """고리 윗끝(줄 매는 곳)이 yh, 가운데가 yh − RING_O"""
    return ring_print().translate((X_H, yh - RING_O, ZC - RING_T / 2))


# ═════════════════ 줄(끈) 경로 ═════════════════
def arc_pts(cx, cy, r, n=36):
    """오른쪽(0°) → 위 → 왼쪽(180°) 반 바퀴"""
    return [(cx + r * math.cos(math.pi * i / n), cy + r * math.sin(math.pi * i / n)) for i in range(n + 1)]


def knot_y(r_o, y):
    """틀 다리 밑면 높이(줄 끝 매듭이 앉는 곳)"""
    return y + yoke_dims(r_o)[0]


def ropes(u):
    """세 줄의 가운데선(점 목록). 줄 1: 추통 → F → M2 틀, 줄 2: 추통 → M2 → M3 틀, 줄 3: 추통 → M3 → 당김 고리"""
    p = pose(u)
    ye, y2, y3, yh = p["ye"], p["y2"], p["y3"], p["yh"]
    r1 = [(X_A, ye), (X_A, YF)] + arc_pts(XF, YF, RCF)[1:] + [(X_2, YF), (X_2, knot_y(R_O2, y2))]
    r2 = [(X_B, ye), (X_B, y2)] + arc_pts(X_2, y2, RC2)[1:] + [(X_3, y2), (X_3, knot_y(R_O3, y3))]
    r3 = [(X_C, ye), (X_C, y3)] + arc_pts(X_3, y3, RC3)[1:] + [(X_H, y3), (X_H, yh)]
    return dict(r1=r1, r2=r2, r3=r3)


def plen(pts):
    return LineString(pts).length


# ═════════════════ 목록 ═════════════════
def pulley_f_p():
    return pulley_f()


PARTS = [
    dict(file="020-pulley-fixed.stl", label="고정 도르래(큰 것, 지름 30)", count=1, make=pulley_f,
         pose="뒷면을 바닥에 놓고 서서 뽑아요. V 홈이 45° 라 받침 필요 없음"),
    dict(file="020-pulley-mid.stl", label="움직도르래 위(지름 26)", count=1, make=pulley_2,
         pose="뒷면을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="020-pulley-low.stl", label="움직도르래 아래(지름 22)", count=1, make=pulley_3,
         pose="뒷면을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="020-yoke-mid.stl", label="위 움직도르래 틀(볼 둘 + 줄 구멍 다리. 볼은 틀의 양옆 판이에요)", count=1, make=yoke_2,
         pose="줄 구멍이 있는 다리를 바닥에 깔고 볼 둘이 위로 서게 뽑아요. 받침 필요 없음(꼬치 구멍은 눈물 모양)"),
    dict(file="020-yoke-low.stl", label="아래 움직도르래 틀(볼 둘 + 줄 구멍 다리)", count=1, make=yoke_3,
         pose="줄 구멍이 있는 다리를 바닥에 깔고 볼 둘이 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="020-bar.stl", label="추통(동전 통 + 줄 구멍 가로대)", count=1, make=bar_print,
         pose="통 바닥을 바닥에 놓고 입이 위로 가게 뽑아요. 가로대는 다리 사이를 걸쳐 뽑고 왼쪽은 비스듬한 다리가 받쳐요(받침 없음)"),
    dict(file="020-ring.stl", label="당김 고리", count=1, make=ring_print, pose="납작하게 눕혀 뽑아요"),
]
SKEWERS = [
    dict(len=SK_LEN, count=1, use=f"고정 도르래 축(뒤에 4 mm 고리 {N_RING4}개, 앞 끝에 2 mm 고리)", at=[HOLE_F]),
    dict(len=AX_LEN, count=2, use="움직도르래 축(틀의 두 볼 구멍과 도르래를 꿰어요. 구멍에 끼워 둬요)", at=[]),
]
RINGS = {2: 1, 4: N_RING4}


def _masses():
    """뽑은 부품 무게 추정(g): PLA 1.24 g/cm³, 채움 20%·벽 3겹 → 꽉 찬 것의 약 55%"""
    k = 1.24 * 0.55 / 1000.0
    m = dict(pf=vol(pulley_f()) * k, p2=vol(pulley_2()) * k, p3=vol(pulley_3()) * k, y2=vol(yoke_2()) * k,
             y3=vol(yoke_3()) * k, bar=vol(bar_print()) * k, ring=vol(ring_print()) * k)
    sk = math.pi * (K.SKEWER_D / 2) ** 2 * AX_LEN / 1000.0 * 0.6          # 대나무 꼬치 20 mm
    m["blk2"] = m["p2"] + m["y2"] + sk
    m["blk3"] = m["p3"] + m["y3"] + sk
    return m


def _hand_force():
    """움직도르래 무게까지 넣은 이상적인 손힘(g). 막대 W = 7T + 3·M3 + M2"""
    m = _masses()
    w = m["bar"] + N_BAR * COIN_G
    return w, (w - 3 * m["blk3"] - m["blk2"]) / 7.0, m


def _rope_lengths():
    return {k: plen(v) for k, v in ropes(0.0).items()}


_L = _rope_lengths()
ALLOW = 90.0                                  # 줄마다 매듭·꿰는 데 쓰는 여유(두 끝 합)
CUT = {k: math.ceil((_L[k] + ALLOW) / 10) * 10 for k in ("r1", "r2", "r3")}
ROPE_TOTAL = sum(CUT.values())
ROPE_CM = math.ceil(ROPE_TOTAL / 100) * 10
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)",
        f"{ROPE_CM} cm 1줄(줄 1 {CUT['r1'] / 10:.0f} cm, 줄 2 {CUT['r2'] / 10:.0f} cm, 줄 3 {CUT['r3'] / 10:.0f} cm 로 잘라요)"),
       ("추: 100원 동전(지름 24 mm, 5.4 g)", f"추통에 {N_BAR}개")]


# ═════════════════ 그림용 평면 모양 ═════════════════
def pulley_front(r_o):
    """도르래 앞모습(가운데 = 원점)"""
    disc = Point(0, 0).buffer(r_o, 96)
    if has_windows(r_o):
        wo = r_b(r_o) - 2.4
        spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, r_o + 1, SPOKE_W / 2), a, (0, 0)) for a in (30, 90, 150, 210, 270, 330)])
        disc = disc.difference(Point(0, 0).buffer(wo, 96).difference(Point(0, 0).buffer(R_HUB, 96)).difference(spokes))
    return disc


def yoke_front(r_o):
    """틀 앞모습(축 가운데 = 원점)"""
    by1 = yoke_dims(r_o)[1]
    return unary_union([Point(0, 0).buffer(CW / 2, 64), box(-CW / 2, 0, CW / 2, by1)])


def cup_front():
    """추통 통 앞모습(통 가운데 x=0, 바닥 y=0)"""
    return Polygon([(-B_RO_TOP, H_RIM), (B_RO_TOP, H_RIM), (B_RO_BOT, 0), (-B_RO_BOT, 0)])


def bar_front(u=0.0, with_holes=True):
    """추통 앞모습(절대 좌표)"""
    g = unary_union([cup_front(), bar_plate(with_holes)])
    return affinity.translate(g, X_W, BAR_REST + u)


def coins_front(u=0.0, n=N_BAR):
    y0 = BAR_REST + u + B_FLOOR
    return unary_union([box(X_W - COIN_D / 2, y0 + i * COIN_T + 0.05, X_W + COIN_D / 2, y0 + (i + 1) * COIN_T - 0.05) for i in range(n)])


def ring_front(yh):
    return Point(X_H, yh - RING_O).buffer(RING_O, 64).difference(Point(X_H, yh - RING_O).buffer(RING_I, 64))


def blocks_front(u):
    """움직도르래 둘(도르래 + 틀) 앞모습"""
    p = pose(u)
    out = []
    for r_o, x, y in ((R_O2, X_2, p["y2"]), (R_O3, X_3, p["y3"])):
        out.append((affinity.translate(pulley_front(r_o), x, y), affinity.translate(yoke_front(r_o), x, y)))
    return out


def rope_lines(u, w=0.8):
    return [LineString(v).buffer(w, 8) for v in ropes(u).values()]


# ═════════════════ 검사 ═════════════════
def _slices(u):
    """줄 판(z = ZC)을 자른 면: 줄이 지나갈 수 없는 곳(도르래 홈 바닥 안쪽, 틀 다리, 추통, 고리, 바닥)"""
    p = pose(u)
    d = dict(
        fixed=Point(XF, YF).buffer(r_b(R_OF), 64),
        mid=Point(X_2, p["y2"]).buffer(r_b(R_O2), 64),
        low=Point(X_3, p["y3"]).buffer(r_b(R_O3), 64),
        bridge_mid=box(X_2 - CW / 2, p["y2"] + yoke_dims(R_O2)[0], X_2 + CW / 2, p["y2"] + yoke_dims(R_O2)[1]).difference(Point(X_2, p["y2"] + yoke_dims(R_O2)[0]).buffer(HOLE_ROPE_D / 2)),
        bridge_low=box(X_3 - CW / 2, p["y3"] + yoke_dims(R_O3)[0], X_3 + CW / 2, p["y3"] + yoke_dims(R_O3)[1]).difference(Point(X_3, p["y3"] + yoke_dims(R_O3)[0]).buffer(HOLE_ROPE_D / 2)),
        bar=bar_front(u, with_holes=False),
        ring=ring_front(p["yh"]),
        floor=box(-200, -10, 200, BASE_TOP),
        board_top=box(-200, 180, 200, 190),
    )
    return d


_KR = dict(r1="줄 1", r2="줄 2", r3="줄 3", fixed="고정 도르래", mid="위 움직도르래", low="아래 움직도르래", bridge_mid="위 틀 다리",
           bridge_low="아래 틀 다리", bar="추통", ring="당김 고리", floor="바닥판", board_top="뒤판 위끝", mid_p="위 도르래", mid_y="위 틀",
           low_p="아래 도르래", low_y="아래 틀")


def _kr(name):
    return _KR.get(name, name)


OWN = dict(r1={"fixed", "bridge_mid", "bar"}, r2={"mid", "bridge_low", "bar"}, r3={"low", "bar", "ring"})


def _sil(u):
    """각 부품 앞모습(2D 겹침·틈 확인용)"""
    p = pose(u)
    return dict(
        fixed=Point(XF, YF).buffer(R_OF, 64),
        mid_p=Point(X_2, p["y2"]).buffer(R_O2, 64), mid_y=affinity.translate(yoke_front(R_O2), X_2, p["y2"]),
        low_p=Point(X_3, p["y3"]).buffer(R_O3, 64), low_y=affinity.translate(yoke_front(R_O3), X_3, p["y3"]),
        bar=bar_front(u, with_holes=False), ring=ring_front(p["yh"]), floor=box(-200, -10, 200, BASE_TOP))


GROUP = {"mid_p": "mid", "mid_y": "mid", "low_p": "low", "low_y": "low"}


def _poses(n=6):
    return [U_MAX * i / (n - 1) for i in range(n)]


def check():
    rows = []
    p0, p1 = pose(0.0), pose(U_MAX)
    # 1. 줄 길이가 변하지 않음 + 7 배
    ok_len = True
    worst = 0.0
    for u in _poses(11):
        for k, v in ropes(u).items():
            worst = max(worst, abs(plen(v) - _L[k]))
    ok_len = worst < 1e-6
    pull = p0["yh"] - p1["yh"]
    rows.append(K.row("줄 길이가 변하지 않음(7 : 1)", ok_len and abs(pull - 7 * U_MAX) < 1e-9 and abs(p1["ye"] - p0["ye"] - U_MAX) < 1e-9,
                      f"줄 끝을 {pull:.0f} mm 당기면 추통은 {U_MAX:.0f} mm 올라와요(7 : 1). 위 움직도르래 {U_MAX:.0f} mm·아래 움직도르래 {3 * U_MAX:.0f} mm 내려와요. "
                      f"세 줄 길이는 11곳 위치에서 모두 같아요(오차 {worst:.3f} mm)"))
    t3 = 1.0                                   # 줄 3 힘(손으로 당기는 힘 = 1)
    t2 = 2 * t3                                # 줄 2: 아래 움직도르래를 매달고 줄 3 이 도르래를 두 가닥으로 당김
    t1 = 2 * t2                                # 줄 1: 위 움직도르래를 매달고 줄 2 가 두 가닥으로 당김
    rows.append(K.row("추통이 받는 힘 4 + 2 + 1 = 7", abs((t1 + t2 + t3) - pull / U_MAX) < 1e-9,
                      f"손힘을 1 이라 하면 줄 3 이 1, 줄 2 가 {t2:g}(줄 3 이 아래 도르래를 두 가닥으로 당겨서), 줄 1 이 {t1:g}(줄 2 가 위 도르래를 두 가닥으로 당겨서). "
                      f"세 줄이 모두 추통을 끌어올리니 {t1 + t2 + t3:g} 배 → 손힘은 1/{t1 + t2 + t3:g}, 당기는 거리는 {pull / U_MAX:g} 배"))
    # 2. 힘
    w, t_ideal, m = _hand_force()
    ring_g = m["ring"]
    rows.append(K.row("손으로 당기는 힘(이론)", t_ideal > ring_g,
                      f"추통 {m['bar']:.1f} g + 동전 {N_BAR}개 {N_BAR * COIN_G:.1f} g = {w:.1f} g. 움직도르래 둘({m['blk2']:.1f}·{m['blk3']:.1f} g)이 내려오며 거들어서 "
                      f"손힘 = ({w:.1f} − 3×{m['blk3']:.1f} − {m['blk2']:.1f}) ÷ 7 ≈ {t_ideal:.1f} g(마찰 없을 때). 직접 들면 {w:.0f} g 이에요"))
    # 3. 줄이 헛돌지 않음(축 마찰 때문에 줄 양쪽 힘 차이가 생겨도 홈이 잡아 주는가)
    mu_b, r_ax, mu_r = 0.3, K.SKEWER_D / 2, 0.25
    x_ = {k: mu_b * r_ax / rc for k, rc in (("고정", RCF), ("위 움직", RC2), ("아래 움직", RC3))}
    need = {k: (1 + v) / (1 - v) for k, v in x_.items()}
    grip = math.exp(mu_r * math.pi)
    rows.append(K.row("줄이 도르래 홈에서 헛돌지 않음", max(need.values()) < grip,
                      f"줄이 반 바퀴 감기면 마찰계수 {mu_r} 로도 줄 양쪽 힘의 비 {grip:.2f} 까지 잡아요. 꼬치 마찰(마찰계수 {mu_b})로 필요한 비는 "
                      f"고정 {need['고정']:.2f}·위 {need['위 움직']:.2f}·아래 {need['아래 움직']:.2f}"))
    # 4. 도르래가 도는 각
    ang = {"고정": U_MAX / RCF / DEG, "위 움직": 2 * U_MAX / RC2 / DEG, "아래 움직": 4 * U_MAX / RC3 / DEG}
    rows.append(K.row("도르래가 도는 각", ang["아래 움직"] > ang["위 움직"] > ang["고정"],
                      f"추통 {U_MAX:.0f} mm 에 고정 {ang['고정']:.0f}°, 위 움직 {ang['위 움직']:.0f}°, 아래 움직 {ang['아래 움직']:.0f}° (아래가 가장 빨라요: 모델과 같아요)"))
    # 5. 홈이 줄을 잡음
    ok_g = all(GD >= 2.0 and GD >= ROPE_D and rope_c(r) + ROPE_D / 2 <= r - 0.3 for r in (R_OF, R_O2, R_O3))
    tops = [rope_c(r) + ROPE_D / 2 for r in (R_OF, R_O2, R_O3)]
    rows.append(K.row("홈이 줄을 잡음", ok_g,
                      f"홈 깊이 {GD:.1f} mm 는 줄 {ROPE_D} mm 이상, 줄 윗면 {tops[0]:.2f}·{tops[1]:.2f}·{tops[2]:.2f} mm 는 도르래 바깥 반지름 {R_OF:g}·{R_O2:g}·{R_O3:g} mm 보다 작아요, 홈 입구 {GW + 2 * GD:.1f} mm, 날 {(W - GW - 2 * GD) / 2:.1f} mm"))
    # 6. 줄이 다른 부품에 안 닿음(여러 자세)
    wr_d, wr_where = 99.0, ""
    for u in _poses(11):
        sl = _slices(u)
        for k, v in ropes(u).items():
            ln = LineString(v)
            for nm, g in sl.items():
                if nm in OWN[k]:
                    if nm == "bar":
                        part = LineString([q for q in v if q[1] > v[0][1] + 6.0])
                        d = part.distance(g)
                    else:
                        continue
                else:
                    d = ln.distance(g)
                if d < wr_d:
                    wr_d, wr_where = d, f"{_kr(k)}↔{_kr(nm)}(추통을 {u:.1f} mm 올렸을 때)"
    rows.append(K.row("줄이 다른 부품에 안 닿음(11곳 위치에서)", wr_d >= ROPE_D / 2 + 1.0,
                      f"줄 가운데선과 다른 부품 판 사이 가장 가까운 거리 {wr_d:.1f} mm 는 줄 반지름 {ROPE_D / 2} mm + 1 mm 이상이에요({wr_where})"))
    # 7. 부품 사이 틈(앞모습, 같은 틀의 도르래·틀은 따로 봄)
    gmin, gwhere = 99.0, ""
    for u in _poses(11):
        sl = _sil(u)
        ks = list(sl)
        for i, a in enumerate(ks):
            for b in ks[i + 1:]:
                if GROUP.get(a) and GROUP.get(a) == GROUP.get(b):
                    continue
                if {a, b} == {"bar", "floor"}:
                    continue
                d = sl[a].distance(sl[b])
                if d < gmin:
                    gmin, gwhere = d, f"{_kr(a)}↔{_kr(b)}(추통을 {u:.1f} mm 올렸을 때)"
    rows.append(K.row("움직이는 부품끼리·고리와 바닥판 사이 틈(앞모습)", gmin >= 2.0, f"가장 가까운 틈 {gmin:.1f} mm 는 2 mm 이상이에요({gwhere})"))
    # 8. 부품 겹침 0(3D, 여러 자세)
    stat = dict(board=bx(-115, 115, 3, 173, -21, -15), base=bx(-120, 120, 0, BASE_TOP, -48, 48))
    hx, hy = K.hole(HOLE_F)
    sk = mf.Manifold.cylinder(SK_Z1 - SK_Z0, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((hx, hy, SK_Z0))
    rings4 = mf.Manifold.cylinder(4.0 * N_RING4, K.RING_OD / 2, K.RING_OD / 2, 48).translate((XF, YF, K.BOARD_FRONT))
    ring2 = mf.Manifold.cylinder(2.0, K.RING_OD / 2, K.RING_OD / 2, 48).translate((XF, YF, Z_RING2))
    stat.update({"고정 꼬치": sk, "뒤 고리": rings4, "앞 고리": ring2, "고정 도르래": pulley_f_asm(0.0)})
    yk2, yk3 = yoke_asm_local(R_O2), yoke_asm_local(R_O3)
    worst, wwhere = 0.0, ""
    bar_l = _bar_local(bar_print())
    for u in _poses(6):
        p = pose(u)
        mov = {
            "위 틀": yk2.translate((X_2, p["y2"], ZC)), "위 도르래": pulley_m_asm(R_O2, X_2, p["y2"]), "위 축": axle_asm(X_2, p["y2"]),
            "아래 틀": yk3.translate((X_3, p["y3"], ZC)), "아래 도르래": pulley_m_asm(R_O3, X_3, p["y3"]), "아래 축": axle_asm(X_3, p["y3"]),
            "추통": bar_l.translate((X_W, BAR_REST + u, ZC)), "고리": ring_asm(p["yh"])}
        names = list(mov)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                v = vol(mov[a] ^ mov[b])
                if v > worst:
                    worst, wwhere = v, f"{_kr(a)}↔{_kr(b)}(추통을 {u:.1f} mm 올렸을 때)"
            for b, mb in stat.items():
                v = vol(mov[a] ^ mb)
                if v > worst:
                    worst, wwhere = v, f"{_kr(a)}↔{_kr(b)}(추통을 {u:.1f} mm 올렸을 때)"
    rows.append(K.row("부품 겹침 0(6곳 위치에서, 3D)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {wwhere}".rstrip()))
    # 9. 추통 균형
    tm = K.to_mesh(bar_print())
    cx = float(tm.center_mass[0])
    m_b = m["bar"]
    com = m_b * cx / (m_b + N_BAR * COIN_G)
    rows.append(K.row("추통이 기울지 않음", abs(com) <= 1.0,
                      f"세 줄 힘의 무게 중심(4 : 2 : 1)이 통 가운데에서 {X_W - (X_A + X_B + X_C) / 3:+.1f} mm → 통 가운데를 거기에 맞춤(줄 구멍은 통 가운데에서 {X_C - X_W:+.1f}·{X_B - X_W:+.1f}·{X_A - X_W:+.1f} mm). "
                      f"추통+동전의 무게 중심 어긋남 {com:+.2f} mm 는 1 mm 이하"))
    # 10. 동전 자리
    in_bot = 2 * (B_RO_BOT - B_WALL)
    leg_in = 2 * (B_RO_TOP - B_WALL)
    depth = H_RIM - B_FLOOR
    rows.append(K.row("동전 넣는 자리", in_bot >= COIN_D + 0.8 and leg_in >= COIN_D + 1.5 and depth - N_BAR * COIN_T >= 1.0 and GAP_COIN >= 7.0,
                      f"통 바닥 안지름 {in_bot:.0f} mm 는 100원 동전 Ø{COIN_D:g} mm 보다 0.8 mm 이상 커요, 다리 사이 {leg_in:.0f} mm, 깊이 {depth:.1f} mm 에 동전 {int(depth / COIN_T)}개까지(넣는 것 {N_BAR}개, 위 여유 {depth - N_BAR * COIN_T:.1f} mm), 입과 가로대 틈 {GAP_COIN} mm"))
    # 11. 살 두께
    cheek = unary_union([Point(0, 0).buffer(CW / 2, 64), box(-CW / 2, 0, CW / 2, yoke_dims(R_O2)[1])]).difference(teardrop(0, 0, K.FIT_D / 2, up=False))
    pf = pulley_front(R_OF).difference(K.turn_hole())
    p2 = pulley_front(R_O2).difference(K.turn_hole())
    mw = {"고정 도르래 평면": K.min_wall(pf), "위 움직도르래 평면": K.min_wall(p2), "틀 볼": K.min_wall(cheek), "추통 가로대·다리": K.min_wall(bar_plate()),
          "고리": RING_O - RING_I}
    simple = dict(통_벽=B_WALL, 통_바닥=B_FLOOR, 도르래_홈날=(W - GW - 2 * GD) / 2, 도르래_허브=R_HUB - K.TURN_D / 2, 틀_다리=BH,
                  틀_줄구멍둘레=CW / 2 - HOLE_ROPE_D / 2, 틀_볼=CT, 줄구멍둘레=HUB_R - EYE_R * math.sqrt(2))
    allv = dict(simple)
    allv.update({k: v for k, v in mw.items() if v is not None})
    wn = min(allv, key=allv.get)
    rows.append(K.row("살 두께 2 mm 이상", allv[wn] >= K.MIN_WALL - 1e-9,
                      f"가장 얇은 곳 {allv[wn]:.2f} mm({wn.replace(chr(95), chr(32))}). 통 벽 {B_WALL} mm, 바퀴살 {SPOKE_W} mm, 도르래 날 {(W - GW - 2 * GD) / 2:.1f} mm, 틀 볼 {CT} mm"))
    # 12. 받침 없이 뽑기
    span = 2 * (B_RO_TOP - B_WALL) + 2 * B_WALL                      # 다리 바깥 사이 = 가로대가 걸치는 길이
    g = bar_geom()
    x_l = g["ec"] - HUB_R
    lean = math.degrees(math.atan2(-B_RO_TOP - 0.3 - x_l, Y_UND + 0.2 - (H_RIM - 10.0)))    # 받침 다리 바깥면이 세로에서 기운 각
    rows.append(K.row("받침 없이 뽑기", span <= 30.0 and lean <= 45.0,
                      f"추통 가로대는 다리 사이 {2 * (B_RO_TOP - B_WALL):.0f} mm 를 다리처럼 걸쳐 뽑아요(30 mm 이하), 왼쪽 비스듬한 다리 바깥면은 세로에서 {lean:.0f}°(45° 이하). "
                      f"도르래 V 홈 45°, 틀은 줄 구멍 다리를 바닥에 깔고 뽑아요, 꼬치·줄 구멍은 눈물 모양"))
    # 13. 꼬치 외팔·길이·구멍 자리
    on = K.name_of(*K.hole(HOLE_F)) == HOLE_F and abs(XF - hx) < 1e-9 and abs(YF - hy) < 1e-9
    over = SK_Z1 - K.BOARD_FRONT
    rows.append(K.row("축 자리가 뒤판 구멍 위", on, f"고정 도르래 축은 구멍 {HOLE_F} 에 있고, 도르래 위 가장자리 높이 {YF + R_OF:.0f} mm 는 뒤판 위끝 {K.BOARD_Y[1]:.0f} mm 이하예요"))
    rows.append(K.row("꼬치 길이·외팔 60 mm 이내", over <= 60.0 and SK_Z1 - (Z_RING2 + 2) >= 0.0 and AX_LEN >= 2 * YK_Z - 1e-9,
                      f"{SK_LEN} mm 꼬치: 뒤판 앞으로 {over:.0f} mm(고리·도르래가 받쳐요), 앞 고리 앞 {SK_Z1 - (Z_RING2 + 2):.1f} mm. "
                      f"움직도르래 축 {AX_LEN} mm: 틀 두 볼 바깥 사이 {2 * YK_Z:.0f} mm 를 지나 양쪽 {(AX_LEN - 2 * YK_Z) / 2:.0f} mm 씩 나와요"))
    # 14. 구멍 크기
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05,
                      f"도는 구멍(도르래) Ø{K.TURN_D} mm, 꼭 끼는 구멍(틀 볼) Ø{K.FIT_D} mm, 꼬치 Ø{K.SKEWER_D} mm. 틀은 축을 꽉 잡고 도르래가 축 둘레를 돌아요"))
    # 15. 끈 길이와 여유
    rows.append(K.row("끈 길이", all(CUT[k] - _L[k] >= 80 for k in CUT),
                      f"줄 1 {_L['r1']:.0f}, 줄 2 {_L['r2']:.0f}, 줄 3 {_L['r3']:.0f} mm(매듭 전) + 여유 {ALLOW:.0f} mm → {CUT['r1']:.0f}·{CUT['r2']:.0f}·{CUT['r3']:.0f} mm 로 자름, 모두 {ROPE_CM} cm 1줄"))
    # 16. 쉴 때·끝에서 바닥판과 고리
    ring_bot = p1["yh"] - 2 * RING_O
    rows.append(K.row("바닥판과 틈", ring_bot - BASE_TOP >= 2.0 and BAR_REST - BASE_TOP >= 0.4 and (ZC - B_RO_TOP) - K.BOARD_FRONT >= 4.0,
                      f"끝까지 당겼을 때 고리 밑이 바닥판 윗면보다 {ring_bot - BASE_TOP:.1f} mm 위, 쉴 때 추통 바닥이 바닥판 위 {BAR_REST - BASE_TOP:.1f} mm, "
                      f"추통↔뒤판 {(ZC - B_RO_TOP) - K.BOARD_FRONT:.1f} mm"))
    # 17. 손을 놓으면
    rows.append(K.row("손을 놓으면 추가 내려옴", t_ideal > ring_g,
                      f"줄을 당기지 않을 때 줄 끝이 잡아야 할 힘 {t_ideal:.1f} g > 고리 무게 {ring_g:.1f} g 라서 추가 내려오며 줄 끝이 올라가요(마찰이 크면 멈춰 있어요)"))
    return rows


# ═════════════════ 안내 글 ═════════════════
_w, _t, _m = _hand_force()
_PULL = 7 * U_MAX

GUIDE = dict(
    principle="줄 세 가닥이 모두 추통에 매여 있어요. 고정 도르래는 제자리에서 돌며 줄의 방향만 바꾸고, 움직도르래는 줄에 매달려 추와 함께 움직이며 힘을 나눠 줘요. "
              f"그래서 추통을 잡는 줄이 모두 4 + 2 + 1 = 7 가닥이에요. 손으로 당기는 힘은 7분의 1 로 줄지만, 줄 끝을 {_PULL:.0f} mm 당겨야 추통이 {U_MAX:.0f} mm 올라와요. "
              "힘이 줄어드는 만큼 더 길게 당겨야 해요.",
    steps=[
        f"꼬치를 {SK_LEN} mm 로 1개, {AX_LEN} mm 로 2개 잘라요. 끈은 {ROPE_CM} cm 를 사서 줄 1 {CUT['r1'] / 10:.0f} cm, 줄 2 {CUT['r2'] / 10:.0f} cm, 줄 3 {CUT['r3'] / 10:.0f} cm 로 잘라요.",
        f"고정 도르래 축을 만들어요. 뒤판 뒤에서 {HOLE_F} 구멍에 {SK_LEN} mm 꼬치를 끼워 끝이 뒤판 뒷면과 같게 해요. 앞쪽에서 4 mm 고리 {N_RING4}개를 뒤판 앞면까지 밀어 넣어요.",
        "고정 도르래를 꼬치에 끼우고 꼬치 끝에 2 mm 고리 1개를 밀어 넣어요. 도르래와 고리 사이는 0.5 mm 띄워 도르래가 잘 돌게 해요.",
        f"추통을 바닥판 위, 고정 도르래 아래 오른쪽(뒤판에서 6 mm 떨어지게)에 놓아요. 줄 구멍 셋 가운데 오른쪽 것이 줄 1, 가운데 것이 줄 2, 왼쪽 것이 줄 3 이에요.",
        f"위 움직도르래를 만들어요. 줄 1 의 한쪽 끝을 추통 오른쪽 구멍에 꿰어 두 번 묶고, 줄을 고정 도르래 홈 위로 넘겨 위 틀의 다리 구멍으로 내려요. 틀 안에서 매듭을 크게 지어요. "
        f"그 다음 위 도르래(지름 26)를 틀의 두 볼(양옆 판) 사이에 넣고 {AX_LEN} mm 꼬치를 볼 구멍과 도르래 구멍으로 꿰어요.",
        f"아래 움직도르래를 같은 방법으로 만들어요. 줄 2 를 추통 가운데 구멍에 묶고, 위 도르래 홈 위로 넘겨 아래 틀의 다리 구멍으로 내려 틀 안에서 매듭지어요. 아래 도르래(지름 22)와 {AX_LEN} mm 꼬치를 끼워요.",
        "줄 3 을 추통 왼쪽 구멍에 묶고, 아래 도르래 홈 위로 넘겨 아래로 늘어뜨려요. 끝을 당김 고리에 두 번 묶어요. 고리는 추통을 바닥판에 내려놓았을 때 아래 도르래 밑 약 2 cm 쯤에 오게 줄 길이를 맞춰요.",
        f"추통에 100원 동전 {N_BAR}개를 넣어요. 가로대 밑 틈으로 동전을 눕혀 밀어 넣으면 바닥에 깔려요.",
        f"당김 고리를 천천히 아래로 당겨 봐요. 고리를 {_PULL:.0f} mm 당기면 추통이 {U_MAX:.0f} mm 올라와요. 줄이 도르래 홈을 벗어나면 줄을 다시 홈에 걸어 줘요.",
    ],
    ask=[
        f"고리를 14 cm 당기면 추통은 몇 mm 올라올까요? 자로 재서 {_PULL:.0f} : {U_MAX:.0f} 가 맞는지 확인해요.",
        f"추통을 손으로 직접 들 때({_w:.0f} g 을 들어요)와 줄 끝을 당길 때, 손에 느껴지는 힘은 어떻게 다를까요? 줄 1·2·3 중 추통을 가장 힘껏 잡아 주는 줄은 어느 것일까요?",
    ],
    simplify=[
        "3D 모델의 쇠 추 막대는 동전 8개가 들어가는 통으로 바꿨어요. 통 위에 가로대를 달아 줄 구멍 셋을 뚫었어요.",
        "도르래를 3D 모델보다 크게 만들었어요(고정 30·위 26·아래 22 mm). 그래서 도르래 줄이 지나가는 자리와 높이가 모델과 조금 달라요. 고정 도르래는 구멍 L14 에 달아 모델보다 20 mm 높아요.",
        "움직도르래는 3D 모델의 갈고리 대신 두 장의 볼로 된 틀에 도르래를 끼워 꼬치로 이어요. 줄은 틀 위 다리의 구멍으로 내려 틀 안에서 매듭지어요.",
        f"책에는 줄을 하나 더할 때마다 힘이 2배씩 늘어난다고 적혀 있어서, 줄 3개면 2 × 2 × 2 = 8배가 될 것 같아요. 하지만 그림대로 줄 3개를 모두 추통에 매면 추통을 잡는 줄이 4 + 2 + 1 = 7가닥이라 7배(8배보다 1 작아요)예요. 이 모형은 그림대로 만들어서 7배예요.",
        f"줄 끝 손잡이는 당김 고리로 바꿨어요. 모델은 {U_MAX:.0f} mm 올라가는 데 {_PULL:.0f} mm 당겨요(같은 숫자). 줄 끝은 비스듬히 늘어지지 않고 곧게 아래로 내려와요.",
        f"마찰이 있어서 진짜 힘은 계산값(약 {_t:.1f} g)보다 조금 더 들어요. 움직도르래와 틀의 무게가 추통을 들어 올리는 데 조금 거들어서, 힘이 계산한 7분의 1 보다 작게 나오기도 해요.",
        "도르래는 뒤판에서 16 mm 띄워 달았어요(추통이 뒤판에 닿지 않게).",
    ],
    note="도르래는 뒷면을 바닥에 놓고 서서 뽑아요. 틀은 줄 구멍 다리를 바닥에 깔고 뽑으면 받침(서포트)이 필요 없어요. "
         "추통은 통 바닥을 바닥에 놓고 뽑아요(가로대는 다리 사이를 걸쳐 뽑히고, 왼쪽은 비스듬한 다리가 받쳐요). "
         "줄 구멍과 꼬치 구멍은 위가 뾰족한 눈물 모양이에요. 채움은 20% 이상, 벽은 3겹 이상으로 해요. "
         "틀 볼의 꼬치 구멍은 꽉 끼고, 도르래의 구멍은 헐겁게 돌아야 해요. 안 맞으면 시험 조각으로 고른 값을 쓰세요.",
)


# ═════════════════ 그림 ═════════════════
def _dashed(f, g):
    f.path(g, "none", "#64748b", 0.9, 1.0, dash="3 2")


def draw_assembly():
    f = K.Fig(1040, 900)
    f.at(400, 868, 4.6)
    f.text(20, 26, "020 도르래 배열 — 뒤판 앞에서 본 모습(쉬고 있을 때)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 끈, 회색 = 동전, 점선 = 끝까지 당겼을 때의 추통·고리, 파란 이름 = 꼬치를 꽂는 구멍", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("F", "O"))
    f.path(box(xa - 8, 0, xb + 8, BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    p = pose(0.0)
    # 줄
    for k, col in (("r1", "#8b5a2b"), ("r2", "#a16207"), ("r3", "#78350f")):
        f.polyline(ropes(0.0)[k], col, 2.0)
    # 고정 도르래
    f.printed(affinity.translate(pulley_front(R_OF), XF, YF))
    f.path(Point(XF, YF).buffer(r_b(R_OF), 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(Point(XF, YF).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
    f.skewer_end(XF, YF, HOLE_F, dy=-9.0)
    # 움직도르래 둘(도르래 + 틀)
    for (pg, yg), r_o, x, y in zip(blocks_front(0.0), (R_O2, R_O3), (X_2, X_3), (p["y2"], p["y3"])):
        f.printed(pg)
        f.path(Point(x, y).buffer(r_b(r_o), 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
        f.printed(yg, 1.0)
        f.path(Point(x, y).buffer(K.SKEWER_D / 2, 32), "#c8a165", "#6b4f2a", 0.9)
    # 추통(+ 동전), 고리
    f.path(coins_front(0.0), "#cbd5e1", "#475569", 0.8)
    f.printed(bar_front(0.0))
    f.path(coins_front(0.0), "#cbd5e1", "#475569", 0.8, 0.85)
    f.printed(ring_front(p["yh"]))
    _dashed(f, bar_front(U_MAX, False))
    _dashed(f, ring_front(pose(U_MAX)["yh"]))
    # 움직임 화살표
    yr = p["yh"] - RING_O
    f.line(X_H - 14, yr + 12, X_H - 14, pose(U_MAX)["yh"] - RING_O - 10, "arr", False, True)
    f.text(X_H - 16, yr - 22, f"{_PULL:.0f} mm 당겨요", "s", "end")
    f.line(X_W + 22, BAR_REST + 4, X_W + 22, BAR_REST + 4 + U_MAX + 10, "arr", False, True)
    f.text(X_W + 24, BAR_REST + 18, f"{U_MAX:.0f} mm", "s", "start")
    f.text(X_W + 24, BAR_REST + 13, "올라와요", "s", "start")
    # 이름표
    f.label(XF + R_OF - 2, YF + 6, 38, 160, "고정 도르래(Ø30)", anchor="start")
    f.label(X_2 - R_O2 + 3, p["y2"] + 4, -55, 128, "위 움직도르래(Ø26)", anchor="end")
    f.label(X_3 - R_O3 + 3, p["y3"] + 2, -55, 86, "아래 움직도르래(Ø22)", anchor="end")
    f.label(X_W + 14, BAR_REST + 24, 31, 52, "추통(동전 8개)", anchor="start")
    f.label(X_H - 6, yr + 2, -56, 42, "당김 고리", anchor="end")
    f.label(X_A, 100, 32, 108, "줄 1", anchor="start")
    f.label(X_B, 70, 18, 80, "줄 2", anchor="start")
    f.label(X_C, 55, 5, 72, "줄 3", anchor="start")
    # 범례(오른쪽)
    x0 = 690
    y = 90
    for ln in ["꼬치 자르기", f"{SK_LEN} mm × 1 ({HOLE_F}, 고정 도르래 축)", f"{AX_LEN} mm × 2 (움직도르래 축, 틀에 끼워요)",
               "", "고리", f"4 mm × {N_RING4}, 2 mm × 1 (고정 도르래 축)",
               "", "끈(지름 1.5 mm 면실)", f"줄 1 {CUT['r1'] / 10:.0f} cm, 줄 2 {CUT['r2'] / 10:.0f} cm, 줄 3 {CUT['r3'] / 10:.0f} cm",
               "", "추", f"100원 동전 × {N_BAR} (추통에)",
               "", "줄 1: 추통 → 고정 도르래 → 위 움직도르래", "줄 2: 추통 → 위 움직도르래 → 아래 움직도르래",
               "줄 3: 추통 → 아래 움직도르래 → 당김 고리",
               "", f"고리를 {_PULL:.0f} mm 당기면", f"추통이 {U_MAX:.0f} mm 올라와요 (7 : 1)"]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 18
    # 옆에서 본 움직도르래 틀(가로 = 앞뒤 z, 세로 = 위아래)
    f.text(x0, 450, "옆에서 본 움직도르래 틀 (위 도르래)", "t", "start", px=True)
    f.at(860, 640, 6.0)
    by0, by1 = yoke_dims(R_O2)
    f.printed(box(-YK_Z, by0, YK_Z, by1))
    for sg in (-1, 1):
        f.printed(box(sg * CG / 2 if sg > 0 else -YK_Z, -CW / 2, YK_Z if sg > 0 else -CG / 2, by1))
    pul = box(-W / 2, -R_O2, W / 2, R_O2)
    for sg in (-1, 1):
        pul = pul.difference(Polygon([(-GW / 2, sg * r_b(R_O2)), (-GW / 2 - (GD + .5), sg * (R_O2 + .5)), (GW / 2 + (GD + .5), sg * (R_O2 + .5)), (GW / 2, sg * r_b(R_O2))]))
    f.printed(pul)
    f.path(box(-AX_LEN / 2, -K.SKEWER_D / 2, AX_LEN / 2, K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.path(Point(0, by0 + BH / 2).buffer(HOLE_ROPE_D / 2, 24), "#ffffff", "#9a3412", 0.8)
    f.text(0, by1 + 3, "줄 구멍(위에서 아래로 꿰어 틀 안에서 매듭)", "s")
    f.text(0, -R_O2 - 4, f"꼬치 {AX_LEN} mm 가 볼 둘·도르래를 꿰어요", "s")
    f.text(YK_Z + 2, -CW / 2 + 1, "볼", "s", "start")
    return f.save("020-assembly.svg", "020 도르래 배열 조립")


def draw_parts():
    f = K.Fig(1080, 1000)
    f.text(20, 26, "020 도르래 배열 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # ── 도르래 셋 앞모습 ──
    xs = (125, 330, 510)
    for x0, r_o, nm in ((xs[0], R_OF, "고정 도르래(1개)"), (xs[1], R_O2, "위 움직도르래(1개)"), (xs[2], R_O3, "아래 움직도르래(1개)")):
        f.at(x0, 190, 4.4)
        title(x0, 66, nm)
        f.printed(pulley_front(r_o))
        f.path(Point(0, 0).buffer(r_b(r_o), 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
        f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
        f.dimension(-r_o, -r_o - 4.0, r_o, -r_o - 4.0, f"Ø{2 * r_o:g}", off=(0, 12))
    f.text(330, 300, f"세 도르래 모두 가운데 꼬치 구멍 Ø{K.TURN_D:g}(꼬치 둘레를 헐겁게 돌아요), 점선 = 홈 바닥", "s", "middle", px=True)
    # ── 도르래 옆모습 ──
    f.at(790, 190, 4.4)
    title(790, 66, "도르래 옆모습(뒷면이 아래)")
    side = box(-R_OF, 0, R_OF, W)
    zm = W / 2
    ext = R_OF + 0.5
    run = ext - r_b(R_OF)
    for sgn in (-1, 1):
        side = side.difference(Polygon([(sgn * r_b(R_OF), zm - GW / 2), (sgn * ext, zm - GW / 2 - run), (sgn * ext, zm + GW / 2 + run), (sgn * r_b(R_OF), zm + GW / 2)]))
    f.printed(side)
    f.dimension(-R_OF, -4, R_OF, -4, f"Ø{2 * R_OF:g}(위 {2 * R_O2:g}·아래 {2 * R_O3:g} 도 두께 같음)", off=(0, 12))
    f.dimension(R_OF + 3, 0, R_OF + 3, W, f"{W:g}", off=(14, 4))
    f.text(-R_OF - 1.5, 5, "V 홈", "s", "end")
    f.text(0, W + 4, f"홈 깊이 {GD:g}, 입구 {GW + 2 * GD:g}, 날 {(W - GW - 2 * GD) / 2:g}", "s")
    # ── 틀 앞모습 ──
    f.at(125, 520, 5.2)
    title(125, 335, "움직도르래 틀 — 앞모습(위·아래 2개)")
    yk = yoke_front(R_O2)
    f.printed(yk.difference(teardrop(0, 0, K.FIT_D / 2, up=False)))
    f.path(teardrop(0, 0, K.FIT_D / 2, up=False), "#ffffff", "#9a3412", 1.0)
    f.path(Point(0, 0).buffer(R_O2, 96), "none", "#94a3b8", 0.8, 1.0, dash="2 2")
    by0, by1 = yoke_dims(R_O2)
    f.dimension(-CW / 2 - 2, 0, -CW / 2 - 2, by1, f"위 틀 {by1:g} (아래 틀 {yoke_dims(R_O3)[1]:g})", off=(-12, 4))
    f.dimension(-CW / 2, -CW / 2 - 3, CW / 2, -CW / 2 - 3, f"{CW:g}", off=(0, 12))
    f.label(0, 0, 9, 4, f"꼬치 구멍 Ø{K.FIT_D:g}", anchor="start")
    f.text(0, by0 + BH / 2 - 1, "다리", "s")
    f.text(R_O2 - 6, by0 - 3.5, "점선 = 도르래", "s", "start")
    # ── 틀 옆모습(가운데를 자른 모습) ──
    f.at(420, 520, 5.2)
    title(420, 335, "틀 — 옆에서 자른 모습")
    sv = unary_union([box(-YK_Z, by0, YK_Z, by1), box(CG / 2, -CW / 2, YK_Z, by1), box(-YK_Z, -CW / 2, -CG / 2, by1)])
    sv = sv.difference(Point(0, by0 + BH / 2).buffer(HOLE_ROPE_D / 2, 24))
    f.printed(sv)
    f.path(box(-W / 2, -R_O2, W / 2, R_O2), "none", "#94a3b8", 0.8, 1.0, dash="2 2")
    f.path(box(-AX_LEN / 2, -K.SKEWER_D / 2, AX_LEN / 2, K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.dimension(-YK_Z, -CW / 2 - 3, YK_Z, -CW / 2 - 3, f"{2 * YK_Z:g}", off=(0, 12))
    f.dimension(-CG / 2, by1 + 2.5, CG / 2, by1 + 2.5, f"볼 사이 {CG:g}", off=(0, -6))
    f.text(YK_Z + 1.5, 4, f"볼 {CT:g}", "s", "start")
    f.label(HOLE_ROPE_D / 2, by0 + BH / 2, 10, by1 + 4, f"줄 구멍 Ø{HOLE_ROPE_D:g}", anchor="start")
    f.text(0, by0 - 4.5, f"매듭 자리 {KNOT:g}", "s")
    # ── 틀 위에서(다리 쪽) 본 모습 ──
    f.at(690, 440, 5.2)
    title(690, 335, "틀 — 다리 쪽에서 본 모습")
    br = box(-CW / 2, -YK_Z, CW / 2, YK_Z).difference(Point(0, 0).buffer(HOLE_ROPE_D / 2, 24))
    f.printed(br)
    f.path(box(-CW / 2, -YK_Z, CW / 2, -CG / 2), "none", "#9a3412", 0.7, 1.0, dash="2 2")
    f.path(box(-CW / 2, CG / 2, CW / 2, YK_Z), "none", "#9a3412", 0.7, 1.0, dash="2 2")
    f.text(0, YK_Z + 3, "뽑을 때는 이 면이 바닥", "s")
    # ── 추통 앞모습 ──
    f.at(185, 860, 4.6)
    title(185, 655, "추통 — 앞모습(1개)")
    g = unary_union([cup_front(), bar_plate()])
    f.printed(g)
    f.path(coins_front_local(), "#cbd5e1", "#475569", 0.8)
    for k in ("ea", "eb", "ec"):
        f.path(teardrop(bar_geom()[k], EYE_H, EYE_R), "#ffffff", "#9a3412", 0.9)
    f.dimension(-B_RO_TOP, -3, B_RO_TOP, -3, f"Ø{2 * B_RO_TOP:g}", off=(0, 12))
    f.dimension(B_RO_TOP + 4, 0, B_RO_TOP + 4, EYE_H, f"{EYE_H:g}", off=(14, 4))
    for k, nm in (("ec", "줄 3"), ("eb", "줄 2"), ("ea", "줄 1")):
        f.text(bar_geom()[k], EYE_H + HUB_R + 1.8, nm, "s")
    f.dimension(bar_geom()["ec"], EYE_H + HUB_R + 7, bar_geom()["eb"], EYE_H + HUB_R + 7, f"{bar_geom()['eb'] - bar_geom()['ec']:.1f}", off=(0, -6))
    f.dimension(bar_geom()["eb"], EYE_H + HUB_R + 7, bar_geom()["ea"], EYE_H + HUB_R + 7, f"{bar_geom()['ea'] - bar_geom()['eb']:.1f}", off=(0, -6))
    f.label(B_RO_TOP - 1, H_RIM + 3.0, 22, H_RIM + 6, "동전 넣는 틈 7.3", anchor="start")
    f.text(0, 7.5, f"동전 {N_BAR}개", "s")
    # ── 추통 위에서 본 모습 ──
    f.at(580, 810, 4.6)
    title(580, 655, "추통 — 위에서 본 모습")
    ring = Point(0, 0).buffer(B_RO_TOP, 64).difference(Point(0, 0).buffer(B_RO_TOP - B_WALL, 64))
    g2 = bar_geom()
    top = unary_union([ring, box(g2["ec"] - HUB_R, -BAR_Z, B_RO_TOP, BAR_Z)])
    f.path(Point(0, 0).buffer(COIN_D / 2, 64), "#cbd5e1", "#475569", 0.8)
    f.printed(top)
    f.dimension(-B_RO_TOP, -B_RO_TOP - 3, B_RO_TOP, -B_RO_TOP - 3, f"Ø{2 * B_RO_TOP:g}", off=(0, 12))
    f.dimension(g2["ec"] - HUB_R, B_RO_TOP + 3, B_RO_TOP, B_RO_TOP + 3, f"가로대 {B_RO_TOP - g2['ec'] + HUB_R:.1f} (통 가운데 = 세 줄 힘의 무게 중심)", off=(0, -6))
    # ── 당김 고리 ──
    f.at(900, 790, 5.0)
    title(900, 655, "당김 고리(1개)")
    f.printed(Point(0, 0).buffer(RING_O, 64).difference(Point(0, 0).buffer(RING_I, 64)))
    f.dimension(-RING_O, -RING_O - 3, RING_O, -RING_O - 3, f"Ø{2 * RING_O:g}", off=(0, 12))
    f.text(0, RING_O + 3, f"안 Ø{2 * RING_I:g}, 두께 {RING_T:g}", "s")
    # ── 표 ──
    y = 920
    cols = [
        (30, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_LEN} mm × 1개  고정 도르래 축({HOLE_F})", f"{AX_LEN} mm × 2개  움직도르래 축(틀에 끼움)", "자른 끝은 사포로 다듬어요"]),
        (400, ["멈춤 고리(공용)", f"4 mm × {N_RING4}개, 2 mm × 1개 (고정 도르래 축에)", "사서 쓰는 것",
               f"끈 {ROPE_CM} cm(면실 1.5 mm), 100원 동전 {N_BAR}개"]),
        (760, ["뽑을 부품 7가지", "도르래 3(크기 달라요), 틀 2(위·아래 높이 달라요)", "추통 1, 당김 고리 1"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save("020-parts.svg", "020 도르래 배열 부품")


def coins_front_local():
    return unary_union([box(-COIN_D / 2, B_FLOOR + i * COIN_T + 0.05, COIN_D / 2, B_FLOOR + (i + 1) * COIN_T - 0.05) for i in range(N_BAR)])


def draw_steps():
    base = box(-60, 5.5, 60, BASE_TOP)
    p0 = pose(0.0)
    fixed = affinity.translate(pulley_front(R_OF), XF, YF)
    ring_f = Point(XF, YF).buffer(K.RING_OD / 2, 48)
    (m2p, m2y), (m3p, m3y) = blocks_front(0.0)
    bar0 = bar_front(0.0)
    coins0 = coins_front(0.0)
    r1, r2, r3 = [LineString(v).buffer(0.8, 8) for v in ropes(0.0).values()]
    rg = ring_front(p0["yh"])
    ax_stack = [("뒤판", K.BOARD_T, "board"), (f"고리4 ×{N_RING4}", 4.0 * N_RING4, "ring")]
    steps = [
        dict(cap=f"{HOLE_F} 구멍에 {SK_LEN} mm 꼬치를 꽂고, 4 mm 고리 {N_RING4}개를 뒤판 앞면까지 밀어 넣어요.",
             new=[ring_f], old=[base], sk=[HOLE_F], stack=ax_stack),
        dict(cap="고정 도르래를 끼우고 꼬치 끝에 2 mm 고리를 끼워요. 도르래와 0.5 mm 띄워요.",
             new=[fixed], old=[base], sk_old=[HOLE_F],
             stack=ax_stack + [("도르래", W, "new"), ("", 0.5, "gap"), ("고리2", 2, "ring")]),
        dict(cap="추통을 바닥판 위에 놓아요. 구멍 셋: 오른쪽이 줄 1, 가운데가 줄 2, 왼쪽이 줄 3.",
             new=[bar0], old=[base, fixed], sk_old=[HOLE_F]),
        dict(cap="줄 1 을 추통 오른쪽 구멍에 묶고 고정 도르래 위로 넘겨 위 틀의 구멍으로 내려 매듭지어요. 도르래를 틀에 넣고 꼬치로 꿰어요.",
             new=[r1, m2p, m2y], old=[base, fixed, bar0], sk_old=[HOLE_F]),
        dict(cap="줄 2 를 추통 가운데 구멍에 묶고 위 도르래 위로 넘겨 아래 틀에 매듭지어요. 아래 도르래도 틀에 넣고 꼬치로 꿰어요.",
             new=[r2, m3p, m3y], old=[base, fixed, bar0, r1, m2p, m2y], sk_old=[HOLE_F]),
        dict(cap="줄 3 을 추통 왼쪽 구멍에 묶고 아래 도르래 위로 넘겨 내려, 끝을 당김 고리에 묶어요.",
             new=[r3, rg], old=[base, fixed, bar0, r1, m2p, m2y, r2, m3p, m3y], sk_old=[HOLE_F]),
        dict(cap=f"추통에 100원 동전 {N_BAR}개를 가로대 밑 틈으로 눕혀 밀어 넣어요.",
             new=[coins0], old=[base, fixed, bar0, r1, m2p, m2y, r2, m3p, m3y, r3, rg], sk_old=[HOLE_F],
             arrows=[(X_W - 26, BAR_REST + 26, X_W - 17, BAR_REST + 18)]),
        dict(cap=f"고리를 천천히 아래로 당겨요. {_PULL:.0f} mm 당기면 추통이 {U_MAX:.0f} mm 올라와요.",
             old=[base, fixed, bar0, r1, m2p, m2y, r2, m3p, m3y, r3, rg, coins0], sk_old=[HOLE_F],
             arrows=[(X_H, p0["yh"] - 20, X_H, p0["yh"] - 38), (X_W + 24, BAR_REST + 4, X_W + 24, BAR_REST + 14)]),
    ]
    return K.step_sheet("020-steps.svg", "020 도르래 배열 — 만드는 순서", steps,
                        cols=("F", "N"), rows=(1, 15), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(x·y 는 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로 잰 거리, 뒤판은 z −6~0).
    이 파일의 입체는 모델 좌표(뒤판 앞면 z = −15)라서 AZ 만큼 옮긴다."""
    AZ = -K.BOARD_FRONT                            # 15
    px, py = K.hole(HOLE_F)

    def sk_f(front):
        return mf.Manifold.cylinder(front + K.BOARD_T, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((px, py, -K.BOARD_T))

    def ring(d0, t):
        return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48)
                - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 48).translate((0.0, 0.0, -1.0))).translate((px, py, d0))

    def mv(m):
        return m.translate((0.0, 0.0, AZ))

    def tube(pts):
        """끈 입체(가는 관, 반지름 0.9)"""
        zg = ZC + AZ
        ball = lambda q: mf.Manifold.sphere(0.9, 16).translate((q[0], q[1], zg))
        segs = [mf.Manifold.batch_hull([ball(a), ball(b)]) for a, b in zip(pts, pts[1:])]
        return mf.Manifold.batch_boolean(segs, mf.OpType.Add)

    def coin(i):
        y0 = BAR_REST + B_FLOOR + i * COIN_T + 0.025
        return mf.Manifold.cylinder(COIN_T - 0.05, COIN_D / 2, COIN_D / 2, 64).rotate((-90, 0, 0)).translate((X_W, y0, ZC + AZ))

    p0 = pose(0.0)
    rp = ropes(0.0)
    yk2, yk3 = yoke_asm_local(R_O2), yoke_asm_local(R_O3)
    front = SK_LEN - K.BOARD_T                     # 29
    d_frt = Z_RING2 - K.BOARD_FRONT                # 26.5
    blk2 = [dict(kind="print", file="020-yoke-mid.stl", solid=mv(yk2.translate((X_2, p0["y2"], ZC)))),
            dict(kind="print", file="020-pulley-mid.stl", solid=mv(pulley_m_asm(R_O2, X_2, p0["y2"]))),
            dict(kind="skewer", len=AX_LEN, at="", solid=mv(axle_asm(X_2, p0["y2"])))]
    blk3 = [dict(kind="print", file="020-yoke-low.stl", solid=mv(yk3.translate((X_3, p0["y3"], ZC)))),
            dict(kind="print", file="020-pulley-low.stl", solid=mv(pulley_m_asm(R_O3, X_3, p0["y3"]))),
            dict(kind="skewer", len=AX_LEN, at="", solid=mv(axle_asm(X_3, p0["y3"])))]
    rope_lb = lambda n: f"끈 줄 {n}"
    return dict(
        turn=0,
        view=dict(az=-20, el=14, zoom=1.45),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 도르래와 줄이 보이는 앞쪽에서 만들어요.", add=[]),
            dict(text=f"고정 도르래 축부터 만들어요. {HOLE_F} 구멍에 {SK_LEN} mm 꼬치를 뒤에서 꼭 끼워요. "
                      f"두꺼운 고리(4 mm) {N_RING4}개를 뒤판 앞면까지 붙여 차곡차곡 밀어 넣어요(도르래가 뒤판에 닿지 않게 16 mm 띄워요).",
                 add=[dict(kind="skewer", len=SK_LEN, at=HOLE_F, solid=sk_f(front))]
                     + [dict(kind="ring", t=4, solid=ring(4.0 * i, 4)) for i in range(N_RING4)]),
            dict(text="고정 도르래를 꼬치에 끼우고, 꼬치 끝에 얇은 고리(2 mm) 1개를 밀어 넣어요. 고리와 도르래 사이를 0.5 mm 띄워 도르래가 잘 돌게 해요.",
                 add=[dict(kind="print", file="020-pulley-fixed.stl", solid=mv(pulley_f_asm(0.0))),
                      dict(kind="ring", t=2, solid=ring(d_frt, 2))]),
            dict(text="추통을 바닥판 위에, 고정 도르래 아래 오른쪽에 놓아요. 가로대에 줄 구멍이 셋 있어요. 오른쪽이 줄 1, 가운데가 줄 2, 왼쪽이 줄 3 이에요.",
                 add=[dict(kind="print", file="020-bar.stl", solid=mv(bar_asm(0.0)))]),
            dict(text="위 움직도르래를 만들어요. 줄 1 을 추통 오른쪽 구멍에 묶고, 고정 도르래 홈 위로 넘겨 위 틀의 다리 구멍으로 내려 틀 안에서 매듭을 지어요. "
                      "그 다음 위 도르래를 틀의 두 볼 사이에 넣고 20 mm 꼬치로 꿰어요.",
                 add=blk2 + [dict(kind="buy", label=rope_lb(1), solid=mv(tube(rp["r1"])))]),
            dict(text="아래 움직도르래도 같은 방법으로 만들어요. 줄 2 를 추통 가운데 구멍에 묶고, 위 도르래 홈 위로 넘겨 아래 틀에 매듭지어요. 아래 도르래를 넣고 20 mm 꼬치로 꿰어요.",
                 add=blk3 + [dict(kind="buy", label=rope_lb(2), solid=mv(tube(rp["r2"])))]),
            dict(text="줄 3 을 추통 왼쪽 구멍에 묶고, 아래 도르래 홈 위로 넘겨 내려요. 끝을 당김 고리에 두 번 묶어요.",
                 add=[dict(kind="print", file="020-ring.stl", solid=mv(ring_asm(p0["yh"]))),
                      dict(kind="buy", label=rope_lb(3), solid=mv(tube(rp["r3"])))]),
            dict(text=f"추통에 100원 동전 {N_BAR}개를 넣어요. 가로대 밑 틈으로 눕혀 밀어 넣으면 바닥에 깔려요.",
                 add=[dict(kind="buy", label="100원 동전(추)", solid=coin(i)) for i in range(N_BAR)]),
            dict(text=f"당김 고리를 천천히 아래로 당겨 봐요. {_PULL:.0f} mm 당기면 추통이 {U_MAX:.0f} mm 올라와요. 놓으면 추통이 다시 내려와요.", add=[]),
        ])
