# 123 크랭크 대용 이중 랙(구멍판·출력만으로) — 손잡이로 이중 랙(양쪽에 이가 난 곧은 막대)을 좌우로 밀고 당기면,
#   이가 반쪽만 난 부채꼴 둘이 번갈아 물려, 부채꼴과 한 몸인 평기어가 가운데 기어를 한 방향(반시계)으로만 계속 돌려요.
# 3D 모델 src/mm507/models/m123.ts, 키트 src/mm507/kit/k122.ts(K123·rackLift123·sectorOutline123·rackOutline123·catchOutline123),
# 설계표 docs/mm507-sheets/123.md. 좌표 mm = 모델 × 50.
#
# 116(크랭크 대신 쓰는 이중 랙)과 다른 점: 116 은 늘 물린 피니언 둘이 래칫·폴로 한 방향만 밀어요(래칫 방식).
#   123 은 래칫이 없고, 이가 반쪽만 난 부채꼴 둘이 번갈아 랙과 물리며, 평기어 → 가운데 기어(1 : 1)로 한 방향 회전을 모아요.
#   방향이 바뀌는 곳에서는 랙 뒷면의 멈춤쇠가 가운데 기어의 걸림쇠(앞면 돌기)를 밀어 다음 부채꼴을 물림 자리로 이끌어요(원본의 stops·curved piece).
# 원본 그대로: 부채꼴 온 바퀴 이 32개·모듈 1.3(피치 반지름 20.8)·이 12개(135°), 평기어·가운데 기어 이 20개(1 : 1),
#   부채꼴 축 ↔ 가운데 축 26(= 피치 반지름 20.8 + 랙 피치선 5.2).
# 출력으로 바꾼 곳(GUIDE simplify 에 학생 말로):
#   · 원본은 랙이 세로로 서요. 뒤판 높이(바닥판 위 165)에 행정 67·안내를 다 넣을 수 없어 기구 전체를 90° 눕혀 랙이 가로로 가게 했어요.
#     아래 부채꼴이 물리면 랙이 오른쪽으로, 위 부채꼴이 물리면 왼쪽으로 가요. 두 부채꼴은 늘 시계, 가운데 기어는 반시계.
#   · 랙 이는 한쪽 12개: 원본 13개 중 어느 부채꼴도 밀지 않고, 방향이 바뀔 때 다음 부채꼴의 첫 이와 맞서기만 하던 끝 이 하나씩(위 왼쪽 끝·아래 오른쪽 끝)을 뺐어요.
#     이것으로 끝 멈춤 자리가 0.6 mm 폭에서 3 mm 넘는 폭 안 어디여도 다음 부채꼴이 물려요.
#   · 걸림쇠는 가운데 기어 앞면의 둥근 돌기, 멈춤쇠의 곧은 면이 이 돌기를 밀어 기어를 다음 부채꼴 물림 자리까지 돌려요. 랙 끝 멈춤은 멈춤쇠 위쪽 면이 가운데 굴대에 닿는 자리.
#   · 안내: 랙 앞면의 넓은 띠(안내 띠)가 앞틀의 두 안내 막대 사이를 미끄러져요(랙이 늘 뒤판 폭 안). 앞틀의 두 다리가 띠를 앞에서, 랙 자루 뒤 굽이 받침틀을 뒤에서 막아요.
#   · 굴대: 받침틀과 한 몸인 굴대 셋(지름 8). 앞틀은 두 부채꼴 굴대 끝에 끼워져요. 가운데 기어는 두 부채꼴의 목(둥근 판)이 앞에서 막아 고리가 필요 없어요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0). 가운데 축 K8 (0, 90), 부채꼴 축 (0, 116)·(0, 64).
# 앞뒤(z): 받침틀 0~4(가운데 기어 밑은 0~2) · 기어 층 2.3/4.3~12.3 · 걸림쇠·목 층 12.3~15.9 · 랙 이·부채꼴 15.9~23.9 · 랙 안내 띠 23.9~27.4 · 앞틀 23.9~30.4
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 123
NAME = "크랭크 대용 이중 랙"
MODEL = "m123"

DEG = math.pi / 180

# ═════════════════ 3D 모델 값(K123, × 50 mm) ═════════════════
M_ZS, M_M, M_N, M_RT, M_W, M_GZ = 32, 0.026, 12, 13, 0.104, 20
M_A = 83.0                              # 모델의 직선 구간 반각(도)

# ═════════════════ 기어(모델 그대로) ═════════════════
MOD = M_M * K.UNIT                      # 모듈 1.3
ZS, NT, RT, GZ = M_ZS, M_N, M_RT, M_GZ
R = ZS * MOD / 2                        # 부채꼴 피치 반지름 20.8
WP = M_W * K.UNIT                       # 랙 피치선 5.2
DAX = R + WP                            # 부채꼴 축 ↔ 가운데 축 26
PIT = math.pi * MOD                     # 이 간격 4.08
STEP = 360.0 / ZS
TAN20 = math.tan(20 * DEG)
BL_S, BL_R = 0.25, 0.25                 # 부채꼴·랙 이 두께에서 뺀 틈
RA_S, RF_S = R + 0.9 * MOD, R - 1.6 * MOD
ADD_R, DED_R = 1.0 * MOD, 1.5 * MOD     # 랙 이끝·이뿌리(이끝과 맞은편 이뿌리 사이 틈 0.78 — 랙과 부채꼴이 놀음으로 0.5 다가와도 안 닿음)
T_R = PIT / 2 - BL_R
Y_ROOT = WP - DED_R                     # 랙 몸통 반높이 3.25
RG = GZ * MOD / 2                       # 평기어·가운데 기어 피치 반지름 13
BL_G = 0.2
RA_G, RF_G = RG + 0.9 * MOD, RG - 1.4 * MOD
HALF = NT / 2 * STEP                    # 이 난 호의 반각 67.5
DISC_R = 15.0                           # 부채꼴 몸통 원판
NECK_R = 14.3                           # 목(평기어 이끝과 같음 — 뽑을 때 걸치지 않게)
# 랙 이: 원본 13개 자리 중 위쪽은 맨 왼쪽(−6번), 아래쪽은 맨 오른쪽(+6번)을 뺌(어느 부채꼴도 밀지 않는 이 — 방향이 바뀔 때 다음 부채꼴 첫 이와 맞서기만 함)
DROP_UP, DROP_LOW = -(RT // 2), RT // 2

# ═════════════════ 자리 ═════════════════
C_H = "K8"
CX, CY = K.hole(C_H)                    # (0, 90)
GUIDE_H = ("H10", "N6")                 # 받침틀을 뒤판에 붙이는 꼬치 둘(대각선)
POST_D = 8.0
BORE_D = POST_D + 0.4                   # 도는 구멍(한쪽 0.2)
POST_R = POST_D / 2

# 걸림쇠·가둠칸: 랙이 끝에 가까워지면 멈춤쇠의 비탈이 걸림쇠 돌기를 눌러 내려 '가둠칸'(위 천장·아래 바닥) 안에 넣어요.
# 천장 밑에 들어가면 랙이 더 가도 기어는 그 자리에서 기다리고(끝 멈춤 자리와 상관없음), 바닥이 기세로 더 도는 것을 막아요.
PIN_RC = 9.0                            # 걸림쇠(돌기) 자리 반지름(돌기 바깥이 부채꼴 목에서 0.7 떨어짐)
PIN_R = 2.0                             # 돌기 반지름
PIN_A0 = 124.5                          # 기어 각 0 에서 돌기 방향(10시 반쯤)
PSI_REL = 95.0                          # 돌기가 천장 밑에 들어가 기다리는 기어 각
S_REL = 34.2                            # 그때 랙 자리(놀음 없음)
S_E = 34.5                              # 랙 끝 멈춤(멈춤쇠 위쪽이 가운데 굴대에 닿음)
X_S = -(POST_R + S_E)                   # 굴대 멈춤 면(랙 자리)
RAMP_DEG = 80.0                         # 비탈 기울기
POCKET_GAP = 0.35                       # 돌기 아래와 바닥 사이 틈
POCKET_T = 2.6                          # 가둠칸 바닥·벽 두께
POCKET_X0 = -50.0                       # 가둠칸 왼쪽 끝(벽)
STEM0, DEEP0, RK_END = 42.0, 50.0, 77.0
STEM_H = 6.0
HP_L = (72.0, 0.0)                      # 손잡이 구멍(랙 자리, 랙 가운데 줄 위)

# 안내: 랙 앞면의 안내 띠(반높이 RIB_H)가 앞틀의 두 안내 막대(안쪽 면 ±YB0) 사이를 미끄러짐
RIB_H = 11.0                            # 멈춤쇠 가둠칸 바닥(랙 가운데 줄에서 10.7)까지 받치는 폭
GUIDE_PLAY = 0.3
YB0, YB1 = RIB_H + GUIDE_PLAY, 17.3     # 안내 막대 안쪽·바깥 면
XB = 34.0                               # 안내 막대 끝(가운데에서)
BRIDGE_X = (26.0, 34.0)                 # 앞틀 다리(띠 앞을 건너는 판) 가로 자리
XG = XB - 1.0                           # 잠김 풀이에서 안내 막대가 받는 자리(막대 끝 모서리 1 mm 안)
REC_R = 15.0                            # 받침틀 판의 가운데 기어 밑 우묵한 곳

# ═════════════════ 앞뒤(z) ═════════════════
Z_FR = (0.0, 4.0)
Z_REC = 2.0                             # 우묵한 곳 바닥
Z_CG = (2.3, 12.0)                      # 가운데 기어(우묵한 곳까지 내려가 구멍이 길어요)
Z_SP = (4.3, 12.3)                      # 평기어
Z_NK = (12.3, 15.9)                     # 목
Z_PIN = (12.0, 15.5)                    # 걸림쇠 돌기
Z_BK = (12.4, 15.9)                     # 멈춤쇠·자루 가운데 층
Z_RK = (15.9, 23.9)                     # 랙 이 층
Z_SK = (15.9, 23.5)                     # 부채꼴 이 층(앞의 안내 띠와 0.4 띄움)
Z_RB = (23.9, 27.4)                     # 랙 안내 띠
Z_DP = (4.4, 23.9)                      # 깊은 자루(받침틀 판 위에 얹혀 뒤로 못 감)
Z_FF = (23.9, 30.4)                     # 앞틀
Z_BR0 = 27.8                            # 앞틀 다리 뒷면(띠 앞 0.4)
Z_CPOST = 15.5                          # 가운데 굴대 끝
Z_TIP = 30.0                            # 부채꼴 굴대 가는 끝(지름 = 꼬치, 앞틀 구멍에)
POST_CH = 0.15
Z_HH = 9.5                              # 손잡이 구멍 곧은 바닥
SK_G = (20, -8.0, 12.0)
SK_HAN = (50, Z_HH, Z_HH + 50.0)
SKEWERS = [
    dict(len=20, count=2, use="받침틀 꼬치(뒤판과 받침틀을 꿰어요, 뒤로 2 mm)", at=list(GUIDE_H)),
    dict(len=50, count=1, use="손잡이(랙 오른쪽 끝의 손잡이 구멍에 끝까지 꽂아요)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []

G_ACC = 9.81e-3
RHO_PLA = 1.24e-3
FILL = 0.55
HAND = 10.0
EPS2 = 1e-6


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(048 방식)"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _wedge(a0, a1, r=40.0, n=60):
    return Polygon([(0, 0)] + [(r * math.cos(a * DEG), r * math.sin(a * DEG)) for a in np.linspace(a0, a1, n)])


def W(g):
    """가운데 축 기준 평면 → 뒤판 좌표"""
    return affinity.translate(g, CX, CY)


LOW_C, UP_C = (0.0, -DAX), (0.0, DAX)   # 가운데 축 기준 부채꼴 축


# ═════════════════ 평면 모양 ═════════════════
@lru_cache(None)
def sector_teeth():
    g = K.CM.involute_gear(ZS, MOD, s=PIT / 2 - BL_S, ra=RA_S, rf=RF_S)
    return affinity.rotate(g, 90 - STEP / 2, origin=(0, 0))            # 이골이 위(90°)


@lru_cache(None)
def sector_plan():
    """부채꼴(축 기준, 각 0 에서 이 난 호 가운데가 위): 이 12개(±67.5°) + 몸통 원판"""
    return unary_union([sector_teeth().intersection(_wedge(90 - HALF, 90 + HALF)), circ(DISC_R)]).buffer(0)


@lru_cache(None)
def sector_rim():
    """흉내용: 랙에 닿을 수 있는 테(반지름 17.5 밖)"""
    return sector_plan().difference(circ(17.5)).buffer(0)


@lru_cache(None)
def spur_plan():
    """평기어(축 기준): 기어 각 0 에서 위(90°)가 이골"""
    g = K.CM.involute_gear(GZ, MOD, s=PIT / 2 - BL_G, ra=RA_G, rf=RF_G)
    return affinity.rotate(g, 180.0 / GZ, origin=(0, 0))


@lru_cache(None)
def center_plan():
    """가운데 기어(축 기준): 위(90°)·아래가 이"""
    return K.CM.involute_gear(GZ, MOD, s=PIT / 2 - BL_G, ra=RA_G, rf=RF_G)


def _rack_teeth(upper):
    out = []
    for k in range(-(RT // 2), RT // 2 + 1):
        if k == (DROP_UP if upper else DROP_LOW):
            continue
        xc = k * PIT
        sg = 1 if upper else -1
        yt, yr = sg * (WP + ADD_R), sg * (WP - DED_R - 0.3)
        wt, wr = T_R / 2 - ADD_R * TAN20, T_R / 2 + (DED_R + 0.3) * TAN20
        out.append(Polygon([(xc - wr, yr), (xc - wt, yt), (xc + wt, yt), (xc + wr, yr)]))
    return out


def _stems(x0, h=STEM_H):
    return unary_union([box(x0, -h, RK_END, h), box(-RK_END, -h, -x0, h)])


@lru_cache(None)
def rack_plan_rk():
    """랙 이 층(랙 자리, 가운데 기준): 몸통 + 이 12개씩 + 자루 + 멈춤쇠 밑받침(앞면을 바닥에 놓고 뽑을 때 멈춤쇠 층을 받쳐요)"""
    body = box(-STEM0, -Y_ROOT, STEM0, Y_ROOT)
    return unary_union([body, _stems(STEM0), blocks_plan()] + _rack_teeth(True) + _rack_teeth(False)).buffer(0)


@lru_cache(None)
def rib_plan():
    """랙 안내 띠(랙 앞면, 이 층 전체를 덮는 곧은 띠 — 앞면을 바닥에 놓고 뽑을 때 받침이 돼요)"""
    return box(-RK_END, -RIB_H, RK_END, RIB_H)


def pocket_dims():
    """가둠칸 A(랙 자리): 천장 모서리 (XC, YT), 비탈 위 끝 X2, 바닥 윗면 YF"""
    cx, cy = pin_xy(PSI_REL)
    xc, yt = cx - S_REL, cy + PIN_R
    x2 = xc + (0.0 - yt) / math.tan(math.radians(RAMP_DEG))
    return xc, yt, x2, yt - 2 * PIN_R - POCKET_GAP


@lru_cache(None)
def blocks_plan():
    """멈춤쇠 A(왼쪽): 비탈 + 천장 + 바닥 + 벽 + 굴대 멈춤 면 X_S. B 는 A 를 가운데 둘레로 반 바퀴"""
    xc, yt, x2, yf = pocket_dims()
    a = unary_union([Polygon([(POCKET_X0, yt), (xc, yt), (x2, 0.0), (POCKET_X0, 0.0)]),
                     box(POCKET_X0, yf - POCKET_T, xc + 0.5, yf), box(POCKET_X0, yf - POCKET_T, POCKET_X0 + POCKET_T, yt + 0.01),
                     box(POCKET_X0, -1.0, X_S, Y_ROOT)])
    return unary_union([a, affinity.rotate(a, 180, origin=(0, 0))]).buffer(0)


@lru_cache(None)
def pocket_room():
    """가둠칸 안(자루가 들어오면 안 되는 곳), A·B"""
    xc, yt, x2, yf = pocket_dims()
    a = box(POCKET_X0 + POCKET_T, yf, xc + 1.0, yt)
    return unary_union([a, affinity.rotate(a, 180, origin=(0, 0))])


@lru_cache(None)
def rack_plan_bk():
    return unary_union([blocks_plan(), _stems(STEM0).difference(pocket_room())]).buffer(0)


@lru_cache(None)
def rack_plan_dp():
    return _stems(DEEP0)


@lru_cache(None)
def rack_zone():
    """흉내용 랙 이 띠(몸통 가운데는 빼요)"""
    return unary_union(_rack_teeth(True) + _rack_teeth(False) + [box(-STEM0, -Y_ROOT, STEM0, Y_ROOT)]).difference(box(-99, -3.0, 99, 3.0)).buffer(0)


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def sector_asm():
    """부채꼴 + 목 + 평기어(한 몸), 축 기준, 각 0"""
    m = K.prism(spur_plan(), *Z_SP) + K.prism(circ(NECK_R), Z_NK[0] - 0.01, Z_NK[1] + 0.01) + K.prism(sector_plan(), *Z_SK)
    return m - _cyl(BORE_D / 2, Z_SP[0] - 1, Z_SK[1] + 1, 0, 0, 64)


def sector_solid(psi, low, off=(0.0, 0.0)):
    c = LOW_C if low else UP_C
    return sector_asm().rotate((0, 0, -psi)).translate((CX + c[0] + off[0], CY + c[1] + off[1], 0.0))


def sector_print():
    return _place(sector_asm().rotate((180.0, 0.0, 0.0)))


def pin_xy(psi):
    a = (PIN_A0 + psi) * DEG
    return (PIN_RC * math.cos(a), PIN_RC * math.sin(a))


@lru_cache(None)
def center_asm():
    m = K.prism(center_plan(), *Z_CG) + _cyl(PIN_R, Z_PIN[0] - 0.01, Z_PIN[1], *pin_xy(0.0), 48)
    return m - _cyl(BORE_D / 2, Z_CG[0] - 1, Z_CG[1] + 1, 0, 0, 64)


def center_solid(psi, off=(0.0, 0.0)):
    return center_asm().rotate((0, 0, psi)).translate((CX + off[0], CY + off[1], 0.0))


def center_print():
    return _place(center_asm())


@lru_cache(None)
def rack_asm():
    """랙(랙 자리, 가운데 x = 0 이 가운데 축 위)"""
    m = (K.prism(rib_plan(), Z_RB[0] - 0.01, Z_RB[1]) + K.prism(rack_plan_rk(), *Z_RK)
         + K.prism(rack_plan_bk(), Z_BK[0], Z_RK[0] + 0.01) + K.prism(rack_plan_dp(), Z_DP[0], Z_BK[0] + 0.01))
    r = K.FIT_D / 2
    hole = _cyl(r, Z_HH, Z_RB[1] + 1.0, *HP_L, 48) + mf.Manifold.cylinder(r + 0.1, 0.0, r + 0.1, 48).translate((HP_L[0], HP_L[1], Z_HH - r))
    return m - hole


def rack_solid(s, dy=0.0, dz=0.0):
    return rack_asm().translate((CX + s, CY + dy, dz))


def rack_print():
    return _place(rack_asm().rotate((180.0, 0.0, 0.0)))


def handle_xy(s):
    return (CX + s + HP_L[0], CY + HP_L[1])


def handle_solid(s):
    return _sk(*handle_xy(s), SK_HAN[1], SK_HAN[2])


GP = [K.hole(h) for h in GUIDE_H]
GP_REL = [(x - CX, y - CY) for x, y in GP]


@lru_cache(None)
def frame_plan():
    """받침틀 판: 가로 띠(랙 깊은 자루가 얹힘) + 세로 띠(굴대 셋) + 꼬치 자리 둘로 가는 팔"""
    parts = [box(-86, -5, 86, 5), box(-5, -DAX, 5, DAX), circ(7.5, LOW_C), circ(7.5, UP_C), circ(7.0)]
    for gx, gy in GP_REL:
        parts += [circ(6.0, (gx, gy)), box(min(gx, 0), gy - 4, max(gx, 0), gy + 4)]
    g = W(unary_union(parts))
    return g.difference(K.fit_hole(*GP[0])).difference(K.fit_hole(*GP[1])).buffer(0)


def _post(c, z1, tip=None, z0=Z_FR[1]):
    x, y = CX + c[0], CY + c[1]
    ch = mf.Manifold.cylinder(POST_CH + 0.1, POST_R + POST_CH + 0.1, POST_R, 64).translate((x, y, z0 - 0.1))   # 뿌리 모따기(기어 아래 면보다 낮게)
    m = _cyl(POST_R, z0 - 0.1, z1, x, y, 64) + ch
    if tip:
        m = m + _cyl(K.SKEWER_D / 2, z1 - 0.01, tip, x, y, 32)
    return m


@lru_cache(None)
def frame_asm():
    lower = K.prism(frame_plan(), Z_FR[0], Z_REC + 0.01)
    upper = K.prism(frame_plan().difference(W(circ(REC_R))), Z_REC, Z_FR[1])
    return lower + upper + _post((0.0, 0.0), Z_CPOST, z0=Z_REC) + _post(LOW_C, Z_SK[1], Z_TIP) + _post(UP_C, Z_SK[1], Z_TIP)


def frame_print():
    return _place(frame_asm())


TIPS = [UP_C, LOW_C]


@lru_cache(None)
def front_plans():
    """앞틀(가운데 축 기준): (전체 평면, 띠 앞을 건너는 다리 둘, 굴대 끝 구멍)"""
    parts = [box(-XB, YB0, XB, YB1), box(-XB, -YB1, XB, -YB0)]
    for tx, ty in TIPS:
        parts += [circ(6.5, (tx, ty)), box(tx - 4.5, YB0, tx + 4.5, ty) if ty > 0 else box(tx - 4.5, ty, tx + 4.5, -YB0)]
    bridges = unary_union([box(BRIDGE_X[0], -YB1, BRIDGE_X[1], YB1), box(-BRIDGE_X[1], -YB1, -BRIDGE_X[0], YB1)])
    holes = unary_union([K.fit_hole(tx, ty) for tx, ty in TIPS])
    full = unary_union(parts + [bridges]).difference(holes).buffer(0)
    return full, bridges, holes


def front_plan():
    return W(front_plans()[0])


@lru_cache(None)
def front_asm():
    """앞틀: 두께 6.5 판에서, 안내 띠가 지나는 길(±YB0, 다리 뒷면 Z_BR0 까지)을 파냄"""
    chan = box(-200, -YB0, 200, YB0)
    return K.prism(front_plan(), *Z_FF) - K.prism(W(chan), Z_FF[0] - 1.0, Z_BR0)


def front_print():
    return _place(front_asm().rotate((180.0, 0.0, 0.0)))


PARTS = [
    dict(file="123-frame.stl", label="받침틀(굴대 셋 한 몸 + 꼬치 구멍 둘)", count=1, make=frame_print,
         pose="판을 바닥에 놓고 굴대가 위로 서게 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없음)"),
    dict(file="123-center.stl", label="가운데 기어(이 20개) + 걸림쇠 돌기(한 몸)", count=1, make=center_print,
         pose="뒷면을 바닥에 놓고 돌기가 위로 서게 뽑아요(서포트 없음)"),
    dict(file="123-sector.stl", label="이 부채꼴(이 12개) + 목 + 평기어(이 20개) 한 몸", count=2, make=sector_print,
         pose="부채꼴 앞면을 바닥에 놓고 평기어가 위로 오게 뽑아요(서포트 없음)"),
    dict(file="123-rack.stl", label="이중 랙(양쪽 이 12개씩) + 앞면 안내 띠 + 멈춤쇠 둘 + 손잡이 구멍", count=1, make=rack_print,
         pose="안내 띠(앞면)를 바닥에 놓고 뽑아요(멈춤쇠·자루가 위로, 서포트 없음)"),
    dict(file="123-front.stl", label="앞틀(안내 막대 둘 + 다리 둘, 굴대 끝 구멍 둘)", count=1, make=front_print,
         pose="앞면을 바닥에 놓고 뽑아요(안내 막대가 위로, 서포트 없음)"),
]


# ═════════════════ 맞물림 흉내(실제 윤곽, 가운데 축 기준) ═════════════════
NO_PLAY = (0.0, (0.0, 0.0), (0.0, 0.0), (0.0, 0.0))     # 랙 위아래, 가운데 축, 아래 축, 위 축 비킴


def _rim_at(psi, low, off):
    c = LOW_C if low else UP_C
    return affinity.translate(affinity.rotate(sector_rim(), -psi, origin=(0, 0)), c[0] + off[0], c[1] + off[1])


def _pin_at(psi, off):
    x, y = pin_xy(psi)
    return circ(PIN_R, (x + off[0], y + off[1]), 32)


def parts_ov(psi, s, pl=NO_PLAY):
    dy, co, lo, uo = pl
    rk = affinity.translate(rack_zone(), s, dy)
    bk = affinity.translate(blocks_plan(), s, dy)
    return (_rim_at(psi, True, lo).intersection(rk).area, _rim_at(psi, False, uo).intersection(rk).area,
            _pin_at(psi, co).intersection(bk).area)


def ov(psi, s, pl=NO_PLAY):
    return sum(parts_ov(psi, s, pl))


def settle(psi, s, pl=NO_PLAY, prefer=1):
    """겹치면 가장 가까운 안 겹치는 기어 각으로(먼저 prefer 쪽, 4° 안). 못 찾으면 None = 끼임"""
    if ov(psi, s, pl) <= EPS2:
        return psi
    for sg in (prefer, -prefer):
        d = 0.0
        while d < 4.0:
            d += 0.05
            if ov(psi + sg * d, s, pl) <= EPS2:
                lo, hi = d - 0.05, d
                for _ in range(10):
                    m = (lo + hi) / 2
                    if ov(psi + sg * m, s, pl) <= EPS2:
                        hi = m
                    else:
                        lo = m
                return psi + sg * hi
    return None


def window(psi, s, pl=NO_PLAY, lim=12.0):
    """psi 를 둘러싼 안 겹치는 기어 각 범위(0.02° 까지)"""
    out = []
    for sg in (-1, 1):
        d = 0.0
        while d < lim and ov(psi + sg * (d + 0.25), s, pl) <= EPS2:
            d += 0.25
        lo, hi = d, min(lim, d + 0.25)
        while hi - lo > 0.02:
            m = (lo + hi) / 2
            if ov(psi + sg * m, s, pl) <= EPS2:
                lo = m
            else:
                hi = m
        out.append(psi + sg * lo)
    return out[0], out[1]


def run(legs, psi=0.0, s=0.0, pl=NO_PLAY, ds=0.1):
    """랙을 legs(목표 자리들) 대로 ds 씩 밀어요. 기어는 겹치지 않는 가장 가까운 각으로(천천히 밀 때).
    돌려주는 값: dict(path=[(s, psi)], jam, back(그때까지 간 가장 큰 각에서 거꾸로 물러난 가장 큰 각), ends=[(s, psi)])"""
    rec = dict(path=[], jam=None, back=0.0, ends=[])
    top = psi
    for tgt in legs:
        sg = 1 if tgt > s else -1
        while (tgt - s) * sg > 1e-9:
            s = round(s + sg * min(ds, abs(tgt - s)), 4)
            n = settle(psi, s, pl)
            if n is None:
                rec["jam"] = (s, psi)
                return rec
            psi = n
            top = max(top, psi)
            rec["back"] = max(rec["back"], top - psi)
            rec["path"].append((s, psi))
        rec["ends"].append((s, psi))
    return rec


@lru_cache(None)
def main_run():
    """조립 자세(랙 가운데, 기어 각 0)에서 오른쪽 끝 → 왼쪽 끝 → 오른쪽 끝 → 가운데(한 번 반 왕복)"""
    return run([S_E, -S_E, S_E, 0.0])


def contact_of(psi, s, pl=NO_PLAY):
    """이 자리에서 무엇이 랙에 밀리는지(기어를 0.05° 덜 돌려 겹치는 것): 0 아래 부채꼴, 1 위 부채꼴, 2 걸림쇠"""
    a = parts_ov(psi - 0.05, s, pl)
    return [i for i, v in enumerate(a) if v > EPS2]


@lru_cache(None)
def phase_table():
    """오른쪽으로 미는 첫 행정에서 닿는 것이 바뀌는 자리"""
    out, last = [], None
    for s, psi in main_run()["path"]:
        if s < 0 or s > S_E + 1e-9 or len(out) > 6:
            continue
        c = tuple(contact_of(psi, s))
        if c and c != last:
            out.append((s, psi, c))
            last = c
        if s >= S_E - 1e-9:
            break
    return out


# ═════════════════ 처음 물리는 순간의 힘(정적, 마찰 원뿔) ═════════════════
MU_TIP = 0.5
ARM_MIN = 1.0                           # 마찰 원뿔 안 어느 방향이든 부채꼴을 바른쪽으로 돌리는 지레 팔(mm)


def cone_arms(p, n, axis, mu):
    """닿는 점 p 에서 법선 n 둘레 마찰 원뿔(n ± mu·접선) 안의 힘이 axis 둘레로 갖는 지레 팔(반시계 +)의 가장 작은·큰 값"""
    rx, ry = p[0] - axis[0], p[1] - axis[1]
    tx, ty = -n[1], n[0]
    arms = []
    for k in np.linspace(-1.0, 1.0, 41):
        dx, dy = n[0] + k * mu * tx, n[1] + k * mu * ty
        L = math.hypot(dx, dy)
        arms.append((rx * dy - ry * dx) / L)
    return min(arms), max(arms)


def sector_contacts(psi, s, pl=NO_PLAY, d=0.05):
    """기어를 d 도 덜 돌렸을 때 랙과 겹치는 부채꼴마다: (아래?, 닿는 점, 부채꼴이 받는 힘 방향, 원뿔 지레 팔 범위, 축에서 거리)"""
    dy, co, lo, uo = pl
    out = []
    for low, off in ((True, lo), (False, uo)):
        rim = _rim_at(psi - d, low, off)

        def a(dx, dyy):
            return rim.intersection(affinity.translate(rack_zone(), s + dx, dy + dyy)).area
        q = rim.intersection(affinity.translate(rack_zone(), s, dy))
        if q.is_empty or q.area < EPS2:
            continue
        c = q.centroid
        h = 0.02
        nx, ny = -(a(h, 0) - a(-h, 0)), -(a(0, h) - a(0, -h))         # 랙이 받는 힘 방향
        L = math.hypot(nx, ny)
        if L == 0:
            continue
        f = (-nx / L, -ny / L)
        ax = LOW_C if low else UP_C
        ax = (ax[0] + off[0], ax[1] + off[1])
        out.append((low, (c.x, c.y), f, cone_arms((c.x, c.y), f, ax, MU_TIP), math.hypot(c.x - ax[0], c.y - ax[1])))
    return out


def ret(psi0, s0, pl=NO_PLAY, lim=8.0, adv=1.0, first=3):
    """끝 멈춤 s0·기어 각 psi0 에서 랙을 0.1 mm 씩 되돌려요. 기어가 adv 도 더 돌면 멈춤.
    돌려주는 값: ok, 끼임, 거꾸로 돈 각, 처음 닿은 걸음들(first 개)의 부채꼴 접촉, 다음 부채꼴이 처음 닿은 랙 자리"""
    s, psi, back, cts, jam, s_hit = s0, psi0, 0.0, [], None, None
    while s > s0 - lim:
        s = round(s - 0.1, 4)
        n = settle(psi, s, pl)
        if n is None:
            jam = (s, psi)
            break
        back = max(back, psi - n)
        if n > psi + 1e-6 and len(cts) < first:
            sc = sector_contacts(n, s, pl)
            if sc:
                cts.append((s, n, sc))
                if s_hit is None:
                    s_hit = s
        psi = n
        if psi >= psi0 + adv:
            break
    ok = jam is None and back < 0.01 and psi >= psi0 + adv and all(not c[0] for _, _, sc in cts for c in sc)
    return dict(ok=ok, jam=jam, back=back, cts=cts, s_hit=s_hit, psi=psi)


def arm_worst(cts, low=False):
    """접촉들의 원뿔 지레 팔 중 0 에 가장 가까운 쪽(바른쪽 = 시계 = 음수). 아래 부채꼴이 끼면 +inf"""
    w = -math.inf
    for _, _, sc in cts:
        for lw, _, _, (amin, amax), _ in sc:
            if lw != low:
                return math.inf
            w = max(w, amax)
    return w


# 놀음: 랙이 안내 막대 틈만큼 위아래(± 0.3), 두 부채꼴·가운데 기어가 굴대 구멍 틈(한쪽 0.2)만큼 비킴
AX_PLAY = 0.2
STOP_ERR = 0.3                          # 끝 멈춤 자리 출력 오차(굴대·멈춤쇠)
PLAYS = [
    ("놀음 없음", NO_PLAY),
    (f"랙 위로 {GUIDE_PLAY:g}", (GUIDE_PLAY, (0, 0), (0, 0), (0, 0))),
    (f"랙 아래로 {GUIDE_PLAY:g}", (-GUIDE_PLAY, (0, 0), (0, 0), (0, 0))),
    ("무게로 모두 내려앉음", (-GUIDE_PLAY, (0, -AX_PLAY), (0, -AX_PLAY), (0, -AX_PLAY))),
]


def _combos():
    """놀음 조합 전부: 랙 위아래 ±0.3 × 아래 부채꼴 축 위아래 ±0.2 × 위 부채꼴 축 위아래 ±0.2 × 가운데 축 좌우 ±0.2 (16가지)
    + 부채꼴 축이 좌우(이 자리 어긋남)로 ±0.2 인 것 4가지, 가운데 축이 위아래로 ±0.2 인 것 2가지"""
    out = []
    for dy in (GUIDE_PLAY, -GUIDE_PLAY):
        for ly in (AX_PLAY, -AX_PLAY):
            for uy in (AX_PLAY, -AX_PLAY):
                for cx in (AX_PLAY, -AX_PLAY):
                    out.append((dy, (cx, 0.0), (0.0, ly), (0.0, uy)))
    for sx in (AX_PLAY, -AX_PLAY):
        out.append((0.0, (0.0, 0.0), (sx, 0.0), (0.0, 0.0)))
        out.append((0.0, (0.0, 0.0), (0.0, 0.0), (sx, 0.0)))
    for cy in (AX_PLAY, -AX_PLAY):
        out.append((0.0, (0.0, cy), (0.0, 0.0), (0.0, 0.0)))
    return out


def first_touch(psi, s0, pl=NO_PLAY, lim=9.0):
    """기어를 psi 에 세워 두고 랙을 s0 에서 왼쪽으로 옮길 때 부채꼴이 처음 닿는 랙 자리와 그때 접촉들(없으면 None, [])"""
    def ovs(s):
        a_ = parts_ov(psi, s, pl)
        return a_[0] + a_[1]
    s = s0
    while s > s0 - lim:
        s2 = round(s - 0.3, 4)
        if ovs(s2) > EPS2:
            lo_, hi_ = s2, s
            while hi_ - lo_ > 0.004:
                m = (lo_ + hi_) / 2
                if ovs(m) > EPS2:
                    lo_ = m
                else:
                    hi_ = m
            return lo_, sector_contacts(psi + 0.05, lo_, pl)
        s = s2
    return None, []


@lru_cache(None)
def _push_to(pl, s1):
    """가운데에서 랙 s1 까지 천천히 민 결과(놀음 조합마다 한 번)"""
    return run([s1], 0.0, 0.0, pl)


def window_check(se, pl=NO_PLAY, step=0.5, start=None):
    """끝 멈춤 se 에서 기어가 놓일 수 있는 범위 전체(step 도 마다 + 양 끝)에서 되돌릴 때: 위 부채꼴이 처음 닿는 순간의 원뿔 지레 팔(가장 나쁜 것)·
    닿는 랙 자리 범위, 양 끝에서 끝까지 되돌려 본 결과(끼임·거꾸로). start = (랙, 각): 거기서부터 se 까지 밀어요"""
    s0, p0 = start if start else (S_REL - 1.5, None)
    if p0 is None:
        r0 = _push_to(pl, s0)
        if r0["jam"] is not None:
            return dict(jam=r0["jam"], w=None, arm=math.inf, ok=False)
        p0 = r0["ends"][0][1]
    r1 = run([se], p0, s0, pl)
    if r1["jam"] is not None:
        return dict(jam=r1["jam"], w=None, arm=math.inf, ok=False)
    lo, hi = window(r1["ends"][0][1], se, pl, lim=20.0)
    k = max(2, int((hi - lo) / step) + 1)
    arm, hits = -math.inf, []
    for i in range(k + 1):
        p = lo + 0.02 + (hi - lo - 0.04) * i / k
        sc, cts = first_touch(p, se, pl)
        aw = arm_worst([(sc, p, cts)]) if cts else math.inf
        arm = max(arm, aw)
        if sc is not None:
            hits.append(se - sc)
    rs = [ret(p, se, pl) for p in (lo + 0.01, hi - 0.01)]
    ok = arm <= -ARM_MIN * 1.1 and all(r_["ok"] for r_ in rs) and hi - lo >= 0.3
    return dict(jam=None, w=(lo, hi), arm=arm, hits=hits, rs=rs, ok=ok, end=r1["ends"][0])


@lru_cache(None)
def combo_runs():
    """놀음 조합마다, 끝 멈춤이 S_E ± 출력 오차인 두 자리에서 window_check"""
    return [(pl, se, window_check(se, pl)) for pl in _combos() for se in (S_E - STOP_ERR, S_E + STOP_ERR)]


@lru_cache(None)
def end_range():
    """끝 멈춤 자리를 0.2 mm 씩 바꿔 보며(놀음 없음, 앞 자리에서 이어 밀어요) window_check 가 되는 이어진 범위"""
    ok, st = [], None
    for s in np.arange(S_REL - 1.0, S_E + 2.21, 0.2):
        s = round(float(s), 2)
        r = window_check(s, step=1.0, start=st)
        if r["w"] is None:
            break
        st = r["end"]
        if r["ok"]:
            ok.append(s)
    best, cur = [], []
    for v in ok:
        if cur and v - cur[-1] > 0.25:
            cur = []
        cur.append(v)
        if len(cur) > len(best):
            best = list(cur)
    return (best[0], best[-1]) if best else (None, None)


@lru_cache(None)
def handover_windows():
    """방향이 바뀌는 곳: 오른쪽으로 26 → 끝 멈춤, 다시 왼쪽으로 끝 멈춤 − 4 까지 0.1 mm 마다 기어가 놀 수 있는 각 범위(천천히 민 길 기준)"""
    psi = settle(26.0 / R / DEG, 26.0)
    r1 = run([S_E], psi, 26.0)
    r2 = run([S_E - 4.0], r1["ends"][-1][1], S_E)
    out = []
    for leg, r in ((1, r1), (-1, r2)):
        for s, p in r["path"]:
            lo, hi = window(p, s)
            out.append((leg, s, p, lo, hi))
    return out


# ═════════════════ 무게·빠르기·마찰을 넣은 시간 흉내 ═════════════════
SPEEDS = (50.0, 150.0, 300.0)           # 손으로 미는 빠르기(mm/초)
MUS = (0.2, 0.5)


@lru_cache(None)
def gear_inertia():
    """돌아가는 세 부품(가운데 기어 + 부채꼴 둘, 같은 빠르기)의 관성(g·제곱 mm)과 무게(g). 단면을 잘라 어림(채움 비율로 줄임)"""
    J, mass = 0.0, 0.0
    for m, n in ((center_asm(), 1), (sector_asm(), 2)):
        b = m.bounding_box()
        zs = np.linspace(b[2] + 0.2, b[5] - 0.2, 12)
        dz = (b[5] - b[2]) / len(zs)
        for z in zs:
            sec = K.D.man_slice(m, float(z))
            if sec.is_empty:
                continue
            for p in getattr(sec, "geoms", [sec]):
                g = p.area * dz * RHO_PLA * FILL
                pts = np.array(p.exterior.coords)
                r2 = float(np.mean(pts[:, 0] ** 2 + pts[:, 1] ** 2)) / 2.0
                J += n * g * r2
                mass += n * g
    return J, mass


def time_sim(v, mu):
    """랙을 빠르기 v 로 오른쪽 끝까지 밀어요(handover_windows 의 오른쪽 길). 기어는 굴대 마찰(mu × 무게 × 굴대 반지름)로 느려지고
    닿는 것이 놓아 주는 범위 안에서만 움직여요(아래 끝에 밀리면 그 빠르기로, 위 끝에 닿으면 멈춤). 손이 멈춘 뒤의 기세도 더해요."""
    J, mass = gear_inertia()
    Tf = mu * mass * G_ACC * POST_R
    acc = Tf * 1e6 / J / DEG
    hw = [(s, lo, hi) for leg, s, p, lo, hi in handover_windows() if leg == 1]
    dt = 0.1 / v
    psi, om, coast, bad = hw[0][1], 0.0, 0.0, False
    for i in range(1, len(hw)):
        s, lo, hi = hw[i]
        npsi = psi + om * dt
        om = max(0.0, om - acc * dt)
        if npsi < lo:
            om = max(om, (lo - psi) / dt)
            npsi = lo
        if npsi > hi:
            npsi = hi
            om = 0.0
        if hi < lo - 1e-6:
            bad = True
        coast = max(coast, npsi - lo)
        psi = npsi
    s, lo, hi = hw[-1]
    extra = om * om / (2 * acc)
    psi_end = min(hi, psi + extra)
    return dict(psi=psi_end, lo=lo, hi=hi, bad=bad, coast=max(coast, psi_end - lo), acc=acc)


@lru_cache(None)
def time_runs():
    out = []
    for v in SPEEDS:
        for mu in MUS:
            t = time_sim(v, mu)
            t["rev_ok"] = ret(t["psi"], S_E)["ok"]
            out.append((v, mu, t))
    return out


@lru_cache(None)
def mid_reverse():
    """끝까지 가지 않고 되돌릴 때: ① 아래 부채꼴이 물려 가는 중(랙 10)에 되돌려 왼쪽 끝까지, 다시 가운데까지
    ② 위 부채꼴이 물려 가는 중(랙 10)에 되돌려 오른쪽 끝까지, 다시 가운데까지. 끼임 없이 기어가 거꾸로만 도는지, 다시 밀면 보통 때와 같은 자리로 오는지
    (0.2 mm 씩 — 기어는 한 걸음에 0.6도 안쪽)"""
    norm = main_run()["path"]
    p_r = next(p for s, p in norm if abs(s) < 1e-6 and p > 300)            # 보통 때 오른쪽으로 가며 가운데를 지날 때(두 번째 왕복)
    p_l = next(p for s, p in norm if abs(s) < 1e-6 and 100 < p < 300)      # 왼쪽으로 가며 가운데를 지날 때
    end_r = main_run()["ends"][0]
    a = run([10.0, -S_E, 0.0], 0.0, 0.0, ds=0.2)
    b = run([10.0, S_E, 0.0], end_r[1], end_r[0], ds=0.2)

    def back_total(r):
        tot, prev = 0.0, None
        for _, p in r["path"]:
            if prev is not None and p < prev:
                tot += prev - p
            prev = p
        return tot
    def dang(x, y):
        return abs((x - y + 180.0) % 360.0 - 180.0)
    ok = a["jam"] is None and b["jam"] is None and dang(a["ends"][-1][1], p_r) < 0.5 and dang(b["ends"][-1][1], p_l) < 0.5
    return ok, back_total(a), back_total(b), a, b


# ═════════════════ 랙 안내 잠김 한계 ═════════════════
LOCK_NEED = 0.5 * 1.4 * 1.1             # 모든 접촉(이·걸림쇠·안내 막대)에 같은 마찰 계수 → 잠기기 시작하는 계수 0.77 이상
HAND_TILT = 15.0                        # 손이 비스듬히 미는 각


def contact_normal(psi, s):
    """기어가 조금 뒤처지면 생기는 겹침의 가운데(닿은 점, 가운데 축 기준 뒤판 방향)와, 겹침을 줄이는 랙 이동 방향(= 기어가 랙을 미는 힘 방향)"""
    rk = affinity.translate(rack_zone(), s, 0)
    bk = affinity.translate(blocks_plan(), s, 0)
    q = []
    for g, obj in ((_rim_at(psi - 0.15, True, (0, 0)), rk), (_rim_at(psi - 0.15, False, (0, 0)), rk), (_pin_at(psi - 0.15, (0, 0)), bk)):
        x = g.intersection(obj)
        if not x.is_empty and x.area > EPS2:
            q.append(x)
    if not q:
        return None
    c = unary_union(q).centroid

    def a(dx, dy):
        return ov(psi - 0.15, s + dx, (dy, (0, 0), (0, 0), (0, 0)))
    h = 0.02
    nx, ny = -(a(h, 0) - a(-h, 0)), -(a(0, h) - a(0, -h))
    L = math.hypot(nx, ny)
    return ((c.x, c.y), (nx / L, ny / L)) if L > 0 else None


def rack_push(c, n, mu, tilt, s, m=1):
    """뒤판 방향 점 c 에서 기어가 랙을 미는 힘(크기 1, 방향 n + 마찰 ±mu × 접선)을 이기고 랙이 m(+1 오른쪽) 쪽으로 갈 때 드는 손 힘과 안내 반력.
    랙은 앞틀의 두 안내 막대(위 막대 아랫면 +YB0, 아래 막대 윗면 −YB0)에 막대 끝(x = ±XG, 고정)에서 받히고(N1, N2 ≥ 0, 위·아래 넷 조합),
    받힌 곳마다 가는 쪽 반대로 mu × N. 손 힘은 손잡이 구멍(랙 자리 HP_L, 지금 랙 s)에서 가로·위아래 tilt 도.
    돌려주는 값: (손 힘, 안내 반력 큰 쪽). 풀이가 없으면 (무한대, 0) = 잠김. 닿은 면 마찰 방향 둘 중 나쁜 쪽"""
    ct, st = m * math.cos(tilt * DEG), math.sin(tilt * DEG)
    hx, hy = HP_L[0] + s, HP_L[1]
    tx, ty = -n[1], n[0]
    worst, wN = 0.0, 0.0
    for sg in (1.0, -1.0):
        fx, fy = n[0] + sg * mu * tx, n[1] + sg * mu * ty
        b = np.array([-fx, -fy, -(c[0] * fy - c[1] * fx)])
        best, bN = math.inf, 0.0
        for w1 in (1.0, -1.0):                      # +1: 아래 막대가 위로 받침, −1: 위 막대가 아래로 받침
            for w2 in (1.0, -1.0):
                y1, y2 = -w1 * YB0, -w2 * YB0
                # 받힘 (0, w N) 과 마찰 (−m mu N, 0) 을 (±XG, y) 에: 돌림 = x·Fy − y·Fx
                A = np.array([[ct, -m * mu, -m * mu],
                              [st, w1, w2],
                              [hx * st - hy * ct, XG * w1 + y1 * m * mu, -XG * w2 + y2 * m * mu]])
                try:
                    F, N1, N2 = np.linalg.solve(A, b)
                except np.linalg.LinAlgError:
                    continue
                if 0.0 < F < 1e3 and N1 >= -1e-9 and N2 >= -1e-9 and F < best:
                    best, bN = F, max(N1, N2)
        if best > worst:
            worst, wN = best, bN
    return worst, wN


def lock_mu_at(c, n, s, m=1):
    def ok(mu):
        return all(math.isfinite(rack_push(c, n, mu, tl, s, m)[0]) for tl in (-HAND_TILT, 0.0, HAND_TILT))
    if not ok(0.01):
        return 0.0
    if ok(2.0):
        return 2.0
    lo, hi = 0.01, 2.0
    while hi - lo > 0.005:
        mid = (lo + hi) / 2
        if ok(mid):
            lo = mid
        else:
            hi = mid
    return lo


@lru_cache(None)
def lock_scan():
    """오른쪽으로 미는 첫 행정(가운데 → 끝 멈춤)의 0.3 mm 마다 닿은 점·방향을 재서 잠기기 시작하는 마찰 계수(가장 작은 것),
    그리고 손 10 N 으로 밀 때(마찰 0.5) 안내 막대가 받는 가장 큰 힘"""
    worst, where, n, nmax = 9.0, None, 0, 0.0
    path = main_run()["path"]
    for i, (s, psi) in enumerate(path):
        if s >= S_E - 1e-9:
            break
        if s < 0 or int(round(s * 10)) % 3:
            continue
        if i + 1 < len(path) and path[i + 1][1] - psi < 1e-3:
            continue                    # 가둠칸에서 기다리는 중(기어를 밀지 않음)
        cn = contact_normal(psi, s)
        if cn is not None:
            n += 1
            lm = lock_mu_at(cn[0], cn[1], s, 1)
            if lm < worst:
                worst, where = lm, (s, psi)
            for tl in (-HAND_TILT, 0.0, HAND_TILT):
                F, N = rack_push(cn[0], cn[1], 0.5, tl, s, 1)
                if math.isfinite(F):
                    nmax = max(nmax, HAND * N / F)
    return worst, where, n, nmax


# ═════════════════ 응력 ═════════════════
@lru_cache(None)
def _modulus(g):
    """단면의 굽힘 단면 계수 Z 최솟값(15도씩 돌려 가며). mm³"""
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        I = 0.0
        for p in getattr(r, "geoms", [r]):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    I += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, I / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def _post_sigma(c, loads, z0=Z_FR[1]):
    """받침틀 굴대(판을 바닥에 놓고 세워 뽑아 층이 가로지름): 힘(크기, 높이 z) 들을 같은 쪽으로 더한(가장 나쁜) 굽힘을
    실제 입체를 판 윗면부터 0.25 mm 마다 잘라 단면 계수로 나눔"""
    best, where = 0.0, None
    x, y = CX + c[0], CY + c[1]
    for z in np.arange(z0 + 0.05, z0 + 3.0, 0.25):
        M = sum(F * max(zf - z, 0.0) for F, zf in loads)
        sec = K.D.man_slice(frame_asm(), float(z)).intersection(circ(POST_R + POST_CH + 0.3, (x, y)))
        if sec.is_empty:
            continue
        sg = M / _modulus(sec)
        if sg > best:
            best, where = sg, (float(z), M)
    return best, where


@lru_cache(None)
def stress_path():
    """손 HAND 뉴턴(억지로 밀 때 다 전해진다고 봄)이 지나가는 길마다 응력(N/제곱 mm)과 한계"""
    out = {}
    zs = math.pi * K.SKEWER_D ** 3 / 32
    z_fing = SK_HAN[2] - 7.5
    out["손잡이 꼬치 휨"] = (HAND * (z_fing - Z_RB[1]) / zs, 35.0)
    Ft = HAND / math.cos(20 * DEG)
    T = HAND * R
    Fg = T / RG / math.cos(20 * DEG)
    zr, zg = sum(Z_SK) / 2, sum(Z_SP) / 2
    out["부채꼴 굴대(층 사이, 가운데 기어를 붙잡고 랙 이가 부채꼴 이 하나를 밂)"] = (_post_sigma(LOW_C, [(Ft, zr), (Fg, zg)])[0], 10.0)
    zb = (Z_BK[0] + Z_CPOST) / 2
    out["가운데 굴대(층 사이, 끝 멈춤에 대고 밂 + 두 평기어 힘)"] = (_post_sigma((0.0, 0.0), [(HAND, zb), (2 * Fg, sum(Z_CG) / 2)], Z_REC)[0], 10.0)
    a_blk = blocks_plan().intersection(box(POCKET_X0 - 1, -20, 0, 20))
    out["멈춤쇠 뿌리(층 사이, 끝 멈춤에서 손 힘을 다 받음)"] = (HAND * (Z_RK[0] - zb) / _modulus(a_blk), 10.0)
    zc = (max(Z_PIN[0], Z_BK[0]) + Z_PIN[1]) / 2
    sec = K.D.man_slice(center_asm(), Z_PIN[0] + 0.1).intersection(circ(PIN_R + 0.2, pin_xy(0.0)))
    out["걸림쇠 돌기(층 사이)"] = (HAND * (zc - Z_PIN[0]) / _modulus(sec), 10.0)
    b_r, b_s = Z_RK[1] - Z_RK[0], Z_SK[1] - Z_SK[0]
    F_tip = T / RA_S
    t_r = 2 * (T_R / 2 + DED_R * TAN20)
    out["랙 이뿌리"] = (6 * F_tip * (ADD_R + DED_R) / (b_r * t_r ** 2), 15.0)
    ring = circ(RF_S + 0.3, n=720).exterior
    g_in = sector_teeth().intersection(ring.buffer(0.01))
    t_g = max((p.length for p in getattr(g_in, "geoms", [g_in])), default=1.0) / 2
    out["부채꼴 이뿌리(이 하나가 다 받음)"] = (6 * F_tip * (RA_S - RF_S) / (b_s * t_g ** 2), 15.0)
    ring = circ(RF_G + 0.3, n=720).exterior
    g_in = spur_plan().intersection(ring.buffer(0.01))
    t_p = max((p.length for p in getattr(g_in, "geoms", [g_in])), default=1.0) / 2
    bg = Z_CG[1] - Z_SP[0]
    out["평기어·가운데 기어 이뿌리"] = (6 * (T / RA_G) * (RA_G - RF_G) / (bg * t_p ** 2), 15.0)
    nmax = lock_scan()[3]
    Mpost = Ft * (zr - Z_FR[1]) + Fg * (zg - Z_FR[1])
    zf = sum(Z_FF) / 2
    Rtip = Mpost / (zf - Z_FR[1]) + nmax
    out["앞틀에 꽂는 굴대 끝(층 사이, 굴대 받침 + 안내 막대 힘 전부)"] = (Rtip * (zf - Z_SK[1]) / zs, 10.0)
    bar = box(0, 0, YB1 - YB0, Z_FF[1] - Z_FF[0])
    out["앞틀 안내 막대 휨(막대 끝에서 다 받음)"] = (nmax * XG / _modulus(bar), 15.0)
    return out, dict(Ft=Ft, Fg=Fg, T=T, N=nmax)


# ═════════════════ 자리(입체) ═════════════════
def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for p in GP:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *p, 32)
    return b


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


def guide_solid(p):
    return _sk(*p, SK_G[1], SK_G[2])


def statics():
    return ([(f"{h} 꼬치", guide_solid(p)) for h, p in zip(GUIDE_H, GP)]
            + [("받침틀", frame_asm()), ("앞틀", front_asm()), ("뒤판", board_solid()), ("바닥판", base_solid())])


def movers(s, psi, dz=(0.0, 0.0, 0.0, 0.0), dy=0.0):
    return [("랙 + 손잡이 꼬치", (rack_solid(s, dy) + handle_solid(s).translate((0, dy, 0))).translate((0, 0, dz[0]))),
            ("아래 부채꼴", sector_solid(psi, True).translate((0, 0, dz[1]))),
            ("위 부채꼴", sector_solid(psi, False).translate((0, 0, dz[2]))),
            ("가운데 기어", center_solid(psi).translate((0, 0, dz[3])))]


# 앞뒤로 놀 수 있는 끝(앞으로·뒤로): 랙은 다리·받침틀, 부채꼴은 앞틀·받침틀, 가운데 기어는 목·우묵한 곳 바닥
DZ_FWD = (Z_BR0 - Z_RB[1] - 0.01, Z_FF[0] - Z_SK[1] - 0.01, Z_FF[0] - Z_SK[1] - 0.01, Z_NK[0] - Z_CG[1] - 0.01)
DZ_BACK = (Z_FR[1] - Z_DP[0] + 0.01, Z_FR[1] - Z_SP[0] + 0.01, Z_FR[1] - Z_SP[0] + 0.01, Z_REC - Z_CG[0] + 0.01)


def sample_states():
    path = main_run()["path"]
    sts = [dict(s=s, psi=p, tag="미는 중") for s, p in path[::25]]
    sts += [dict(s=s, psi=p, tag="방향 바뀜") for s, p in path if abs(abs(s) - S_E) < 1.2][::4]
    for s, p in [path[len(path) // 6], path[len(path) // 3]] + list(main_run()["ends"][:2]):
        for dz in (DZ_FWD, DZ_BACK):
            sts.append(dict(s=s, psi=p, dz=dz, tag="앞뒤 놀음 끝"))
        for dy in (GUIDE_PLAY, -GUIDE_PLAY):
            pp = settle(p, s, (dy, (0.0, 0.0), (0.0, 0.0), (0.0, 0.0)))     # 랙이 놀면 기어도 안 겹치는 가장 가까운 각으로(못 찾으면 끼임 그대로 잼)
            sts.append(dict(s=s, psi=p if pp is None else pp, dy=dy, tag="랙 위아래 놀음"))
    return sts


@lru_cache(None)
def overlaps():
    st = statics()
    worst, bad, n = 0.0, [], 0
    states = sample_states()
    for s_ in states:
        mv = movers(s_["s"], s_["psi"], s_.get("dz", (0.0, 0.0, 0.0, 0.0)), s_.get("dy", 0.0))
        lab = f"{s_['tag']}, 랙 {s_['s']:.1f}, 각 {s_['psi']:.1f}"
        for i in range(len(mv)):
            for j in range(i + 1, len(mv)):
                v = vol(mv[i][1] ^ mv[j][1])
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {mv[j][0]}({lab}) {v:.3f}")
            for sn, sm in st:
                v = vol(mv[i][1] ^ sm)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {sn}({lab}) {v:.3f}")
    return bad, worst, n, len(states)


@lru_cache(None)
def solid_end_window():
    """끝 멈춤 자리(랙 S_E)에서 실제 입체(랙·부채꼴 둘·가운데 기어)가 전혀 안 겹치는 기어 각 범위(도). 랙이 위·아래로 놀 때도(그때 기어가 기다리는 각에서)"""
    p0 = main_run()["ends"][0][1]
    out = []
    for dy in (0.0, GUIDE_PLAY, -GUIDE_PLAY):
        rk = rack_solid(S_E, dy)

        def free(a):
            return all(vol(m ^ rk) <= 1e-6 for m in (sector_solid(a, True), sector_solid(a, False), center_solid(a)))
        pl = (dy, (0.0, 0.0), (0.0, 0.0), (0.0, 0.0))
        pp = settle(p0, S_E, pl)                    # 랙이 놀면 기어가 기다리는 각도 달라져요 — 평면 흉내의 놀 수 있는 범위 가운데에서 찾기 시작
        w2 = window(pp, S_E, pl, lim=20.0) if pp is not None else None
        cands = ([(w2[0] + w2[1]) / 2] if w2 else []) + [p0 + d for d in (0.0, 0.2, 0.4, -0.2, 0.6, 0.8)]
        c = next((a_ for a_ in cands if free(a_)), None)
        if c is None:
            out.append((dy, None))
            continue
        lim = []
        for sg in (-1, 1):
            lo, hi = 0.0, 12.0
            while hi - lo > 0.02:
                m = (lo + hi) / 2
                if free(c + sg * m):
                    lo = m
                else:
                    hi = m
            lim.append(c + sg * lo)
        out.append((dy, (lim[0], lim[1])))
    return out


# ═════════════════ 손가락 자리 ═════════════════
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0


@lru_cache(None)
def finger_gap():
    best, where = 1e9, None
    path = main_run()["path"]
    for s, p in path[::40] + list(main_run()["ends"]):
        x, y = handle_xy(s)
        f = _cyl(FING_D / 2, SK_HAN[2] - FING_L, SK_HAN[2], x, y, 48)
        others = movers(s, p)[1:] + [("랙", rack_solid(s))] + statics()
        for nm, m in others:
            d = f.min_gap(m, 30.0)
            if d < best:
                best, where = d, (nm, s)
    return best, where


# ═════════════════ 조립 순서 ═════════════════
def assembly_seq():
    return [
        (f"{GUIDE_H[0]}·{GUIDE_H[1]} 꼬치를 앞에서 꽂음", [guide_solid(p) for p in GP], 40.0),
        ("받침틀을 두 꼬치에 끼워 뒤판에 붙임", [frame_asm()], 40.0),
        ("가운데 기어를 가운데 굴대에 끼움", [center_solid(0.0)], 40.0),
        ("부채꼴 둘을 위·아래 굴대에 끼움", [sector_solid(0.0, True), sector_solid(0.0, False)], 40.0),
        ("랙을 앞에서 대고 뒤로 밀어 두 부채꼴 사이에 끼움", [rack_solid(0.0)], 40.0),
        ("앞틀을 두 굴대 끝에 끼움", [front_asm()], 40.0),
        ("손잡이 꼬치를 손잡이 구멍에", [handle_solid(0.0)], 40.0),
    ]


@lru_cache(None)
def assembly_paths():
    placed = [board_solid(), base_solid()]
    out = []
    for name, sols, dist in assembly_seq():
        worst = 0.0
        k = 0.0
        while k <= dist + 1e-9:
            for s_ in sols:
                m = s_.translate((0, 0, k))
                for p in placed:
                    worst = max(worst, vol(m ^ p))
            k += 1.0
        out.append((name, worst))
        placed += sols
    return out


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="이중 랙은 위아래 두 줄로 이(톱니)가 난 곧은 막대예요. 손잡이로 랙을 오른쪽으로 밀고 왼쪽으로 당기면 가운데 기어가 한 방향(반시계)으로만 계속 돌아요. "
              "크랭크(팔을 빙빙 돌리는 손잡이) 대신 밀고 당기는 움직임으로 바퀴를 돌리는 기구예요. "
              "랙 위와 아래에는 부채꼴(부채처럼 생긴 판) 톱니바퀴가 하나씩 있어요. 둘 다 이가 둘레의 일부에만 나 있어요. "
              "랙이 오른쪽으로 갈 때는 아래 부채꼴만 랙과 물려 시계 방향으로 돌아요. 왼쪽으로 갈 때는 위 부채꼴만 물려 역시 시계 방향으로 돌아요. "
              "두 부채꼴 뒤에는 한 몸인 평기어(이가 옆으로 곧게 난 보통 톱니바퀴)가 있어요. 두 평기어가 함께 가운데 기어를 돌려요. 그래서 랙이 오가도 가운데 기어는 늘 같은 쪽으로 돌아요. "
              "랙이 끝에서 방향을 바꿀 때는 한 부채꼴의 마지막 이가 빠지고, 다른 부채꼴의 첫 이가 들어와야 해요. "
              "이때 랙 뒤의 멈춤쇠(튀어나온 덩이)가 비탈(기울어진 면)로 걸림쇠(가운데 기어 앞의 둥근 돌기)를 눌러요. 그러면 기어가 조금 더 돌아요. "
              "걸림쇠 돌기는 '가둠칸'(위는 천장, 아래는 바닥인 좁은 틈)에 들어가요. 그 뒤로는 랙이 더 가도(끝 멈춤까지 조금 남았을 때부터) 기어는 그 자리에서 기다려요. 돌던 힘으로 더 돌지도 못해요. "
              "그래서 되돌릴 때 다음 부채꼴의 첫 이가 늘 같은 자세로 랙의 이에 걸려요. 이 자세는 운이나 기어의 무게에 맡기지 않고, 부품의 생김새로 정해 둔 거예요. "
              "멈춤쇠 위쪽이 가운데 굴대에 닿으면 랙이 더 가지 않아요. 그러니 방향을 바꾸기 전에 꼭 멈출 때까지 밀어요. "
              "끝까지 가기 전에 되돌리면, 지금 물린 부채꼴이 랙에 끌려 거꾸로 돌아요. 그래서 가운데 기어도 그만큼 거꾸로 돌아요. 걸려서 멈추지는 않아요. 다시 끝까지 밀면 제대로 돌아요. "
              "끝에서 방향을 바꾸면 처음 조금은 가운데 기어가 가만히 있다가, 다음 부채꼴이 걸리면서 돌기 시작해요. 고장이 아니에요.",
    steps=[
        "꼬치를 표대로 잘라요. 20 mm 2개, 50 mm 1개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 똑바로 세워요.",
        "H10 과 N6 구멍에 20 mm 꼬치를 앞에서 꽂아 뒤판 뒤로 2 mm 나오게 해요. 이 꼬치 둘이 받침틀을 붙잡아요(받침틀은 다음 단계에서 끼워요).",
        "받침틀(굴대 셋이 서 있는 판)을 두 꼬치에 끼워 뒤판까지 밀어요. 가운데 굴대가 K8 자리에 와요.",
        "가운데 기어를 가운데 굴대에 끼워 끝까지 밀어요. 앞면의 둥근 돌기(걸림쇠)가 왼쪽 위(10시 반쯤)를 보게 해요.",
        "부채꼴 둘을 위와 아래 굴대에 끼워요. 둘 다 이가 난 쪽이 위를 보게 해요. 뒤의 평기어가 가운데 기어와 맞물리게 살살 돌려 가며 밀어요.",
        "랙을 안내 띠(랙 앞면에 붙은 넓은 띠)가 앞으로, 손잡이 구멍이 오른쪽으로 오게 들어요. 랙 가운데를 K8 앞에 대요. 뒤로 밀면 아래 부채꼴의 이와 맞물려요.",
        "앞틀의 두 구멍을 위·아래 부채꼴 굴대 끝에 끼워 끝까지 밀어요. 랙의 안내 띠가 두 안내 막대 사이로 지나가요. 앞틀이 막아 주어서 랙과 부채꼴이 앞으로 빠지지 않아요.",
        "랙 오른쪽 끝의 손잡이 구멍에 50 mm 꼬치를 끝까지 꽂아요. 손잡이 꼬치의 끝 15 mm 부분을 손가락으로 잡아요.",
        "손잡이로 랙을 오른쪽 끝까지 밀고, 다시 왼쪽 끝까지 당겨요. 가운데 기어가 반시계 방향으로만 계속 돌아요. 끝에서는 멈춤쇠 위쪽이 가운데 굴대에 닿아 더 안 갈 때까지 민 다음, 방향을 바꿔요.",
    ],
    ask=["랙을 한 번 왕복하면 가운데 기어는 몇 바퀴 돌까요? 랙이 오른쪽으로 갈 때와 왼쪽으로 갈 때 물리는 부채꼴은 어느 쪽인가요?",
         "부채꼴의 이가 한 바퀴 다 나 있으면 어떻게 될까요? 걸림쇠 돌기가 없으면 방향이 바뀌는 곳에서 무슨 일이 생길까요?",
         "랙을 가운데까지만 밀었다가 되돌리면 가운데 기어는 어느 쪽으로 돌까요? 해 보고 까닭을 말해 봐요."],
    simplify=[],
    note="뽑는 자세는 이래요. 받침틀은 판을 바닥에 놓고 굴대가 위로 서게 해요. 가운데 기어는 뒷면을 바닥에 놓아요. 부채꼴은 부채꼴 앞면을 바닥에 놓아요. "
         "랙은 안내 띠(앞면)를 바닥에 놓아요. 앞틀은 앞면을 바닥에 놓아요. 모두 서포트 없이 뽑혀요. "
         "채움(속을 채우는 비율) 20퍼센트 이상, 벽 3겹(바깥 테두리를 세 번 찍는 두께)으로 해요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. 부채꼴과 가운데 기어는 굴대 위에서 가볍게 돌아야 해요.",
)
GUIDE["simplify"] = [
    f"부채꼴은 온 바퀴로 치면 이 {ZS}개짜리 톱니바퀴이고, 그중 이 {NT}개({2 * HALF:.0f}도)만 남겼어요. 모듈(이 크기의 기준) {MOD:g} mm, "
    f"평기어와 가운데 기어 이 {GZ}개(1 : 1)도 모델(책의 기계를 본뜬 3D 설계)과 같아요.",
    f"모델의 랙은 한쪽에 이가 {RT}개예요. 여기서는 위쪽 맨 왼쪽과 아래쪽 맨 오른쪽 이를 하나씩 빼서 한쪽 {RT - 1}개예요. "
    "이 두 이는 어느 부채꼴도 밀어 주지 않아요. 방향이 바뀔 때 기어가 가둠칸 자리까지 도는 것을 가로막기만 해서 뺐어요.",
    "모델은 랙이 세로로 서서 오르내려요. 뒤판 높이에 랙이 오가는 길이와 안내를 다 넣을 수 없어서, 기구 전체를 옆으로 눕혀 랙이 가로로 가게 했어요. "
    "그래서 모델의 왼쪽·오른쪽 부채꼴이 여기서는 아래·위 부채꼴이에요.",
    f"모델의 걸림쇠는 가운데 기어 앞면의 굽은 띠예요. 여기서는 가운데에서 {PIN_RC:g} mm 떨어진 둥근 돌기로 바꾸고, 랙 뒤 멈춤쇠의 비탈이 이 돌기를 눌러 "
    "방향이 바뀌는 곳(사점, 움직임이 멈췄다 바뀌는 자리)을 넘기게 했어요. 하는 일(멈춤쇠가 걸림쇠를 밀어 다음 부채꼴을 물려 줌)은 모델과 같아요.",
    "멈춤쇠에 돌기를 가두는 칸(천장과 바닥)을 더했어요. 손으로 미는 랙은 끝 멈춤 자리가 출력할 때 생기는 작은 차이로 조금씩 달라지고, 기어는 돌던 힘으로 더 돌 수 있어요. "
    "칸에 갇힌 돌기가 기어를 늘 같은 각에 두어서, 다음 부채꼴의 첫 이가 랙 이의 꼭대기에 올라타는 일이 없어요.",
    f"랙의 끝 멈춤은 멈춤쇠 위쪽 면이 가운데 굴대에 닿는 자리예요(가운데에서 {S_E:g} mm). 돌기가 칸에 들어간 뒤라 이 자리가 1 mm 쯤 달라져도 괜찮아요.",
    "모델은 랙 가운데 홈에 안내 블록이 들어가요. 출력하면 홈 옆 살이 너무 얇아져서, 랙 앞면에 넓은 안내 띠를 붙이고 앞틀의 두 안내 막대 사이로 미끄러지게 했어요. "
    "랙은 끝까지 가도 뒤판 폭 안에 있어요.",
    "굴대는 받침틀과 한 몸인 굴대 셋이에요. 가운데 기어는 두 부채꼴의 목(둥근 판)이 앞에서 막아 주고, 랙·부채꼴은 앞틀이 막아 줘서 고리가 필요 없어요.",
    "출력할 때 생기는 작은 차이에도 이가 끼지 않게 이와 이 사이에 틈을 두었어요. 이끝(이의 맨 끝)을 조금 낮춰 이끝 두께가 0.8 mm 넘게 했어요(프린터 노즐로 두 줄 이상 찍히는 두께).",
]


# ═════════════════ 그림 ═════════════════
def sector_plan_at(psi, low):
    c = LOW_C if low else UP_C
    return W(affinity.translate(affinity.rotate(sector_plan(), -psi, origin=(0, 0)), *c))


def center_plan_at(psi):
    return W(affinity.rotate(center_plan(), psi, origin=(0, 0)))


def rack_plan_at(s):
    return W(affinity.translate(rack_plan_rk(), s, 0.0))


def rib_at(s):
    return W(affinity.translate(rib_plan(), s, 0.0))


FF_FILL, FF_LINE = "#bfdbfe", "#1d4ed8"


def _state_at(s_t):
    path = main_run()["path"]
    return min(path[: len(path) // 4], key=lambda r: abs(r[0] - s_t))


def draw():
    C_ = K.D.C
    s_p, psi_p = _state_at(12.0)
    f = K.Fig(1400, 860)
    f.at(700, 730, 3.4)
    f.text(20, 28, f"{NO:03d} 크랭크 대용 이중 랙 조립 — 뒤판 정면도(파란 글자 = 꼬치를 꽂는 구멍)", "h", "start", px=True)
    f.board(cols=("A", "U"), rows=(3, 14))
    f.path(frame_plan(), "none", "#7c2d12", 1.0, 1.0, "4 3")
    f.path(center_plan_at(psi_p), "#fef3c7", "#a16207", 1.0)
    f.path(W(_pin_at(psi_p, (0, 0))), "#f97316", "#9a3412", 1.0)
    f.path(rib_at(s_p), "none", "#9a3412", 0.9, 1.0, "5 3")
    f.printed(rack_plan_at(s_p), 0.9, hatch="hp2")
    f.path(W(affinity.translate(blocks_plan(), s_p, 0.0)), "#fde68a", "#92400e", 1.0, 0.85)
    for low in (True, False):
        f.printed(sector_plan_at(psi_p, low), 0.95)
    f.path(front_plan(), FF_FILL, FF_LINE, 1.2, 0.55)
    for h, p in zip(GUIDE_H, GP):
        f.skewer_end(*p, name=h, dy=-11)
    hx, hy = handle_xy(s_p)
    f.skewer_end(hx, hy, name="")
    for c in (LOW_C, UP_C):
        f.arc_arrow(CX + c[0], CY + c[1], 9.0, 120, 30)
    f.arc_arrow(CX, CY, 17.0, 200, 250)
    f.line(hx - 4, hy + 12, hx + 22, hy + 12, "arr", False, True)
    f.text(hx + 9, hy + 18, "밀고 당겨요", "s")
    xl = -117.0
    f.label(CX - 9, CY + DAX + 8, xl, 160, "위 부채꼴(이 12개, 왼쪽으로 갈 때 물림)", "end")
    f.label(CX + s_p - 30, CY + 3, xl, 128, "이중 랙(이 12개씩)", "end")
    px_, py_ = pin_xy(psi_p)
    f.label(CX + px_, CY + py_, xl, 108, "걸림쇠 돌기(가운데 기어 앞)", "end")
    f.label(CX + s_p - 45, CY - 6, xl, 88, "멈춤쇠·가둠칸(랙 뒤)", "end")
    f.label(CX - 9, CY - DAX - 8, xl, 40, "아래 부채꼴(오른쪽으로 갈 때 물림)", "end")
    xr = 117.0
    f.label(CX + 10, CY - 11, xr, 60, "가운데 기어(반시계로만 돎)", "start")
    f.label(CX + 20, CY + 15, xr, 150, "앞틀(맨 앞, 파랑) — 안내 막대 둘·다리 둘", "start")
    f.label(CX + s_p + 50, CY + RIB_H - 1, xr, 126, "랙 안내 띠(랙 앞면, 점선)", "start")
    f.label(hx + 2, hy - 2, xr, 100, "손잡이 꼬치", "start")
    K.notes(f, 790, [
        "● 주황 빗금 = 출력 부품(랙은 반대 빗금), 노랑 = 가운데 기어, 주황 원 = 걸림쇠 돌기, 진노랑 = 랙 뒤 멈춤쇠, 파랑 = 앞틀, 갈색 점선 = 뒤의 받침틀, 붉은 점선 = 랙 앞면 안내 띠.",
        f"● 랙이 오른쪽으로 가면 아래 부채꼴, 왼쪽으로 가면 위 부채꼴이 물려요. 두 부채꼴은 늘 시계, 가운데 기어는 늘 반시계. 랙 끝 멈춤은 가운데에서 {S_E:g} mm(끝까지 가도 뒤판 안).",
        "● 끝에서는 멈춤쇠의 비탈이 걸림쇠 돌기를 눌러 가둠칸에 넣어요 — 기어가 늘 같은 각에서 기다려 다음 부채꼴이 바르게 물려요. 꼭 멈출 때까지 민 다음 방향을 바꿔요.",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 크랭크 대용 이중 랙 조립 그림")

    g = K.Fig(1200, 960)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 5가지(6개) + 꼬치 자르기 표", "h", "start", px=True)
    g.at(600, 190, 3.0)
    g.path(rib_plan(), "#fde7d3", "#9a3412", 0.9, 1.0, "5 3")
    g.printed(rack_plan_rk(), 1.0, hatch="hp2")
    g.path(blocks_plan(), "#fde68a", "#92400e", 1.0, 0.85)
    g.path(K.fit_hole(*HP_L), "#ffffff", C_["part_s"], 1.2)
    g.dimension(-RK_END, -16, RK_END, -16, f"{2 * RK_END:.0f}", (0, 14))
    g.text(-RK_END, 26, f"이중 랙 1개: 이 한쪽 {RT - 1}개(간격 {PIT:.2f}), 붉은 점선 = 앞면 안내 띠, 진노랑 = 뒤의 멈춤쇠 둘(비탈·가둠칸·굴대 멈춤 면), 오른쪽 끝 손잡이 구멍", "s", "start")
    g.at(170, 470, 4.0)
    g.printed(sector_plan(), 1.0)
    g.path(circ(BORE_D / 2), "#ffffff", C_["part_s"], 1.2)
    g.path(spur_plan(), "none", C_["part_s"], 0.9, 1.0, "3 2")
    g.text(0, -26, f"부채꼴 2개: 이 {NT}개 + 목 + 평기어 {GZ}개(점선, 뒤)", "s")
    g.at(450, 470, 4.0)
    g.printed(center_plan(), 1.0)
    g.path(circ(BORE_D / 2), "#ffffff", C_["part_s"], 1.2)
    g.path(circ(PIN_R, pin_xy(0.0)), "#f97316", "#9a3412", 1.0)
    g.text(0, -20, f"가운데 기어 1개: 이 {GZ}개 + 걸림쇠 돌기", "s")
    g.at(700, 470, 2.6)
    g.printed(front_plans()[0], 1.0)
    g.path(front_plans()[1], "none", C_["part_s"], 0.8, 1.0, "3 2")
    g.text(0, -40, "앞틀 1개: 안내 막대 둘 + 다리 둘(점선)", "s")
    g.at(990, 470, 1.6)
    g.printed(affinity.translate(frame_plan(), -CX, -CY), 1.0)
    g.text(0, -40, "받침틀 1개: 굴대 셋(지름 8)", "s")
    y0 = 800
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows + ["고리는 쓰지 않아요."])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 크랭크 대용 이중 랙 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    fr0, ff0 = frame_plan(), front_plan()
    cg0 = unary_union([center_plan_at(0.0), W(_pin_at(0.0, (0, 0)).buffer(0.6))])     # 돌기 자리가 보이게 조금 크게
    sl0, su0 = sector_plan_at(0.0, True), sector_plan_at(0.0, False)
    rk0 = unary_union([rack_plan_at(0.0), rib_at(0.0)])
    hd0 = circ(K.SKEWER_D / 2 + 0.4, handle_xy(0.0))
    cap = ["꼬치를 잘라요: 20 mm 2개, 50 mm 1개. 무대는 똑바로 세워요.",
           "H10 과 N6 에 20 mm 꼬치를 앞에서 꽂아 뒤로 2 mm 나오게 해요.",
           "받침틀을 두 꼬치에 끼워 뒤판까지 밀어요. 가운데 굴대가 K8 자리예요.",
           "가운데 기어를 가운데 굴대에 끼워요. 둥근 돌기가 왼쪽 위(10시 반)를 봐요.",
           "부채꼴 둘을 위·아래 굴대에 끼워요. 이 난 쪽이 위, 평기어가 가운데 기어와 물려요.",
           "랙을 안내 띠가 앞, 손잡이 구멍이 오른쪽이 되게 대고 밀어요. 아래 부채꼴과 맞물려요.",
           "앞틀의 두 구멍을 두 부채꼴 굴대 끝에 끼워요. 안내 띠가 두 막대 사이로 지나가요.",
           "손잡이 구멍에 50 mm 꼬치를 끝까지 꽂아요(주황 점).",
           "랙을 오른쪽 끝까지 밀고 왼쪽 끝까지 당겨요. 가운데 기어가 반시계로만 돌아요."]
    stack = [("뒤판", K.BOARD_T, "board"), ("받침틀", Z_FR[1], "old"), ("", Z_DP[0] - Z_FR[1], "gap"), ("랙(자루~띠)", Z_RB[1] - Z_DP[0], "old"),
             ("", Z_BR0 - Z_RB[1], "gap"), ("앞틀 다리", Z_FF[1] - Z_BR0, "new")]
    steps = [
        dict(cap=cap[0]),
        dict(cap=cap[1], sk=list(GUIDE_H)),
        dict(cap=cap[2], new=[fr0], sk_old=list(GUIDE_H)),
        dict(cap=cap[3], new=[cg0], old=[fr0], sk_old=list(GUIDE_H)),
        dict(cap=cap[4], new=[sl0, su0], old=[fr0, cg0], sk_old=list(GUIDE_H)),
        dict(cap=cap[5], new=[rk0], old=[fr0, cg0, sl0, su0], sk_old=list(GUIDE_H)),
        dict(cap=cap[6], new=[ff0], old=[fr0, cg0, sl0, su0, rk0], sk_old=list(GUIDE_H),
             stack=stack, stack_title="랙 오른쪽 다리 자리 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"),
        dict(cap=cap[7], new=[hd0], old=[fr0, cg0, sl0, su0, rk0, ff0], sk_old=list(GUIDE_H)),
        dict(cap=cap[8], old=[fr0, cg0, sl0, su0, rk0, ff0, hd0], sk_old=list(GUIDE_H),
             spin=[(CX, CY, 17.0, 200, 250)], arrows=[(CX + HP_L[0] - 12, CY + 12, CX + HP_L[0] + 12, CY + 12)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 크랭크 대용 이중 랙 — 만드는 순서", steps,
                        cols=("A", "U"), rows=(3, 14), per_row=3, pw=380,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def _pl_name(pl):
    dy, co, lo, uo = pl
    t = [f"랙 {dy:+g}"] if dy else []
    if co != (0.0, 0.0):
        t.append(f"가운데 {'좌우' if co[0] else '위아래'} {co[0] or co[1]:+g}")
    if lo != (0.0, 0.0):
        t.append(f"아래 부채꼴 {'좌우' if lo[0] else '위아래'} {lo[0] or lo[1]:+g}")
    if uo != (0.0, 0.0):
        t.append(f"위 부채꼴 {'좌우' if uo[0] else '위아래'} {uo[0] or uo[1]:+g}")
    return "·".join(t) or "놀음 없음"


def check():
    rows = []
    # 1 자리
    ok1 = all(K.name_of(*p) == h for h, p in zip(GUIDE_H, GP)) and K.name_of(CX, CY) == C_H
    rows.append(K.row(f"꼬치·굴대 자리: 받침틀 꼬치 {GUIDE_H[0]}·{GUIDE_H[1]}, 가운데 축 {C_H}(꼬치 없음, 받침틀 굴대), 부채꼴 축은 그 위·아래 {DAX:g}", ok1,
                      f"가운데 축 ({CX:g}, {CY:g}), 부채꼴 축 ({CX:g}, {CY + DAX:g})·({CX:g}, {CY - DAX:g}), 받침틀 꼬치 ({GP[0][0]:g}, {GP[0][1]:g})·({GP[1][0]:g}, {GP[1][1]:g}). "
                      f"랙 피치선은 가운데 축 위·아래 {WP:g}(= {DAX:g} − 부채꼴 피치 반지름 {R:g})"))
    # 2 원본
    nup, nlow = len(_rack_teeth(True)), len(_rack_teeth(False))
    ok2 = (ZS, NT, GZ) == (M_ZS, M_N, M_GZ) and abs(MOD - M_M * K.UNIT) < 1e-9 and abs(DAX - 2 * RG) < 1e-9 and abs(WP - M_W * K.UNIT) < 1e-9 and nup == nlow == M_RT - 1
    rows.append(K.row("원본 그대로: 부채꼴 32T 중 이 12개(135°)·모듈 1.3, 평기어·가운데 기어 20T(1 : 1), 축 사이 26. 랙 이는 원본 13개 자리 중 12개(안 쓰는 끝 이 하나씩 뺌)", ok2,
                      f"부채꼴 피치 반지름 {R:g}·이 {NT}개({2 * HALF:g}°), 랙 이 위 {nup}개(맨 왼쪽 자리 뺌)·아래 {nlow}개(맨 오른쪽 자리 뺌), 평기어 피치 반지름 {RG:g} × 2 = 축 사이 {DAX:g}. "
                      f"모델은 직선 구간 반각 {M_A:g}° 를 식으로 정했지만, 여기서는 실제 윤곽 흉내로 물림이 바뀌는 자리를 재요"))
    # 3 이 모양
    tip_s = K.CM.tip_thickness(ZS, MOD, s=PIT / 2 - BL_S, ra=RA_S)
    tip_g = K.CM.tip_thickness(GZ, MOD, s=PIT / 2 - BL_G, ra=RA_G)
    tip_r = T_R - 2 * ADD_R * TAN20
    rows.append(K.row("이 모양: 이끝 두께 0.8 mm 이상(노즐 두 줄, 부채꼴·랙·평기어)", min(tip_s, tip_g, tip_r) >= 0.8,
                      f"부채꼴 이끝 {tip_s:.2f}(이끝 반지름 {RA_S:.2f} = 피치 + 0.9 모듈), 랙 이끝 {tip_r:.2f}, 평기어·가운데 기어 이끝 {tip_g:.2f}. "
                      f"이 두께에서 부채꼴·랙 {BL_S:g}·{BL_R:g}, 평기어 {BL_G:g} mm 씩 깎아 틈"))
    # 4 한 주기 흉내
    mr = main_run()
    ends = mr["ends"]
    turn = [e[1] for e in ends]
    ok4 = mr["jam"] is None and mr["back"] < 0.01 and len(ends) == 4 and abs((turn[2] - turn[0]) - 360.0) < 1.0 and abs((turn[1] - turn[0]) - 180.0) < 1.0
    ph = phase_table()
    nm = ["아래 부채꼴", "위 부채꼴", "걸림쇠"]
    rows.append(K.row("한 주기 흉내(실제 윤곽): 랙을 오른쪽 끝 → 왼쪽 끝 → 오른쪽 끝 → 가운데로 0.1 mm 씩, 기어는 끼지 않고 한 방향으로만(한 왕복에 한 바퀴)", ok4,
                      (f"끼임 {mr['jam']}" if mr["jam"] else
                       f"끝에서 기어 각 {', '.join(f'{p:.1f}' for p in turn)}도(오른쪽 끝 → 왼쪽 끝 {turn[1] - turn[0]:.1f}도, 한 왕복 {turn[2] - turn[0]:.1f}도), "
                       f"그때까지 간 가장 큰 각에서 거꾸로 물러난 각 {mr['back']:.3f}도. "
                       "닿는 것이 바뀌는 자리(랙, 기어 각): " + "; ".join(f"{s:.1f} mm·{p:.1f}도 {'·'.join(nm[i] for i in c)}" for s, p, c in ph))))
    # 5 놀음 조합 전부
    cr = combo_runs()
    bad5, arms5, hits5, ws, los = [], [], [], [], []
    for pl, se, r5 in cr:
        if r5["w"] is None:
            bad5.append(f"{_pl_name(pl)}·멈춤 {se:g}: 미는 길에서 끼임 {r5['jam']}")
            continue
        ws.append(r5["w"][1] - r5["w"][0])
        los.append(r5["w"][0])
        arms5.append(r5["arm"])
        hits5 += r5["hits"]
        if not r5["ok"]:
            why = [f"{e} " + ("끼임" if r_["jam"] else f"거꾸로 {r_['back']:.2f}도" if r_["back"] >= 0.01 else "못 물림")
                   for r_, e in zip(r5["rs"], ("뒤 끝", "앞 끝")) if not r_["ok"]]
            bad5.append(f"{_pl_name(pl)}·멈춤 {se:g}: 지레 팔 {r5['arm']:.1f}" + (", " + ", ".join(why) if why else ""))
    rows.append(K.row(f"놀음 조합 전부(랙 위아래 ±{GUIDE_PLAY:g} × 아래 부채꼴 ±{AX_PLAY:g} × 위 부채꼴 ±{AX_PLAY:g} × 가운데 기어 ±{AX_PLAY:g}, 부채꼴 축 좌우 어긋남·가운데 축 위아래 따로) "
                      f"× 끝 멈춤 출력 오차 ±{STOP_ERR:g}: 끝에서 기어가 놓일 수 있는 범위 어디에 있든(0.5°마다) 되돌리면 위 부채꼴이 먼저 물리고, "
                      f"처음 닿는 순간 마찰 {MU_TIP:g} 원뿔 어느 방향으로 밀어도 바른쪽(시계)으로 돌리는 지레 팔 {ARM_MIN * 1.1:.1f} mm 넘게(1 mm 의 1.1배), 범위 양 끝에서 끝까지 되돌려 끼임·거꾸로 0", not bad5,
                      ("; ".join(bad5[:6]) if bad5 else
                       f"{len(cr)}가지(조합 {len(cr) // 2} × 멈춤 자리 2) 모두 물림. 끝에서 기어는 가둠칸 안 {min(los):.1f}~{max(los) + max(ws):.1f}도에만 놓여요(조합마다 놀 수 있는 폭 {min(ws):.1f}~{max(ws):.1f}도 — "
                       f"끝 멈춤 자리와 상관없음). 되돌린 뒤 위 부채꼴에 처음 닿기까지 랙 {min(hits5):.1f}~{max(hits5):.1f} mm, 처음 닿는 순간 지레 팔(원뿔 중 가장 나쁜 쪽) {max(arms5):.1f} mm 이하(음수 = 시계)")))
    # 6 끝 멈춤 여유
    lo6, hi6 = end_range()
    ok6 = lo6 is not None and lo6 + 2 * STOP_ERR * 1.1 <= S_E <= hi6 - 2 * STOP_ERR * 1.1
    xc_, yt_, _, yf_ = pocket_dims()
    rows.append(K.row(f"끝 멈춤 자리 여유: 굴대 멈춤 {S_E:g} mm 가 '어느 자세로 되돌려도 위 부채꼴이 바르게 물리는' 범위 안쪽으로 양쪽 {2 * STOP_ERR * 1.1:.2f} mm(출력 오차 두 배의 1.1배) 넘게", ok6,
                      f"끝 멈춤 자리를 0.2 mm 씩 바꿔 보니(놀음 없음) {lo6} ~ {hi6} mm 에서 모두 돼요(재 본 끝까지). 랙이 {S_REL:g} mm 쯤 오면 비탈이 걸림쇠 돌기를 눌러 내려 "
                      f"가둠칸(천장 높이 {yt_:.2f}, 바닥 {yf_:.2f}, 랙 가운데 줄 기준) 안에 넣어요. 그 뒤로는 랙이 더 가도 기어가 {PSI_REL:g}도 근처에서 기다려서, 끝 멈춤 자리가 출력 오차로 달라져도 "
                      f"다음 부채꼴이 물리는 자세가 같아요. 멈춤쇠 위쪽(랙 자리 {X_S:.2f})이 가운데 굴대(반지름 {POST_R:g})에 닿아 {S_E:g} 에서 멈춰요"))
    # 7 시간 흉내·중간에 되돌림
    tr = time_runs()
    J, mass = gear_inertia()
    mok, mba, mbb, _, _ = mid_reverse()
    ok7 = all(not t["bad"] and t["rev_ok"] for _, _, t in tr) and mok
    rows.append(K.row("무게·빠르기·마찰을 넣은 시간 흉내와 중간에 되돌리기: 50·150·300 mm/초 × 마찰 0.2·0.5 로 끝까지 밀 때 기어가 기세로 더 돌아도 끼지 않고 그 자리에서 되돌리면 위 부채꼴이 먼저 물림, "
                      "끝까지 안 가고 되돌려도 끼지 않고 다시 끝까지 밀면 제자리", ok7,
                      f"도는 세 부품 무게 {mass:.1f} g, 관성 {J:.0f} g·제곱 mm, 세 굴대 마찰로 느려짐. 기어는 닿는 것이 놓아 주는 범위 안에서만 움직여요. "
                      + "; ".join(f"{v:g}·{mu:g}: 끝 {t['psi']:.2f}도(범위 {t['lo']:.2f}~{t['hi']:.2f}, 기세 {t['coast']:.2f}도){'' if t['rev_ok'] else ' 되돌림 실패'}" for v, mu, t in tr)
                      + f". 아래 부채꼴이 무는 중(랙 10 mm)에 되돌려 왼쪽 끝까지 당기면 기어가 {mba:.0f}도 거꾸로 돌고(아래 부채꼴이 랙에 끌림, 끼임 없음), "
                      f"위 부채꼴이 무는 중(랙 10 mm)에 되돌리면 {mbb:.0f}도 거꾸로 돌아요. 다시 끝까지 밀면 끝 각이 보통 때와 같아요(안내 글에 적음)"))
    # 8 이끝·이중 물림
    hw = handover_windows()
    wmin = min(hi - lo for _, _, _, lo, hi in hw)
    sw = solid_end_window()
    r_main = ret(ends[0][1], S_E, first=6)
    aw_main = arm_worst(r_main["cts"])
    rad = [c[4] for _, _, sc in r_main["cts"] for c in sc]
    ok8 = wmin > 0.3 and all(w is not None and w[1] - w[0] > 0.3 for _, w in sw) and r_main["ok"] and aw_main <= -ARM_MIN * 1.1
    rows.append(K.row("이끝이 맞서 서는 자세 없음·이중 물림 잠김 0: 방향 바뀌는 곳 내내 기어가 놀 수 있는 각 0.3도 넘음, 끝 멈춤에서 실제 입체로도 놀 각이 있음, "
                      f"되돌릴 때 위 부채꼴 첫 이가 닿는 점의 법선이 마찰 {MU_TIP:g} 원뿔 안 어느 쪽이어도 부채꼴을 시계로 돌림", ok8,
                      f"랙 26 → 끝 → 끝 − 4 mm 에서 0.1 mm 마다 잰 놀 수 있는 각 가장 작은 것 {wmin:.2f}도. "
                      "끝 멈춤에서 입체 랙·부채꼴 둘·가운데 기어가 안 겹치는 각: " + ", ".join(f"랙 {dy:+g}: {'없음' if w is None else f'{w[0]:.2f}~{w[1]:.2f}도'}" for dy, w in sw)
                      + f". 되돌릴 때 처음 닿는 곳: 부채꼴 축에서 {min(rad):.2f}~{max(rad):.2f} mm(이끝 반지름 {RA_S:.2f} — 부채꼴 이끝 모서리가 랙 이의 옆면에 닿음, 이끝끼리가 아님), "
                      f"랙 {S_E - (r_main['s_hit'] or S_E):.1f} mm 되돌린 뒤. 원뿔 중 가장 나쁜 지레 팔 {aw_main:.1f} mm(음수 = 시계)"))
    # 9 안내 잠김
    lk, lw, ln, nmax = lock_scan()
    rows.append(K.row(f"랙 안내가 스스로 잠기지 않음: 모든 접촉(이·걸림쇠·안내 막대)에 같은 마찰을 쓸 때 잠기기 시작하는 계수 {LOCK_NEED:.2f}(0.7 의 1.1배) 이상", lk >= LOCK_NEED,
                      f"오른쪽으로 미는 행정의 0.3 mm 마다({ln}곳) 실제 윤곽에서 닿은 점과 미는 방향을 재고, 랙 안내 띠가 앞틀 안내 막대 끝(±{XG:g}, 위·아래 면 ±{YB0:g})에서 받히며 가는 쪽 반대로 마찰, "
                      f"닿은 면 마찰은 두 방향 다, 손은 랙 가운데 줄 위 손잡이에서 가로·위아래 {HAND_TILT:g}도 기움으로 힘과 돌림의 평형을 풀었어요. 잠기기 시작하는 계수 가장 작은 곳 {lk:.2f}"
                      + (f"(랙 {lw[0]:.1f} mm, 기어 {lw[1]:.1f}도)" if lw else "") + f". 손 {HAND:g} N·마찰 0.5 에서 안내 막대가 받는 가장 큰 힘 {nmax:.1f} N. 왼쪽 행정은 기구가 가운데 둘레로 반 바퀴 같은 모양"))
    # 10 응력
    sp, info = stress_path()
    ok10 = all(v * 1.1 <= lim for v, lim in sp.values())
    rows.append(K.row(f"억지로 밀어도(손 {HAND:g} N 이 다 전해진다고, 힘들을 가장 나쁜 방향으로 더해) 응력이 한계의 1.1배 여유 아래(단위 N/제곱 mm)", ok10,
                      ", ".join(f"{k} {v:.1f}(한계 {lim:g})" for k, (v, lim) in sp.items())
                      + f". 랙 이가 부채꼴을 미는 힘 {info['Ft']:.1f} N, 평기어가 가운데 기어를 미는 힘 {info['Fg']:.1f} N(돌림힘 {info['T']:.0f} N·mm 를 피치 반지름 {RG:g} 로). "
                      "굴대는 받침틀을 세워 뽑아 층이 가로지르므로 실제 입체를 잘라 층 사이로 쟀어요. 끝 멈춤에서는 손 힘이 멈춤쇠를 거쳐 가운데 굴대에 걸려요"))
    # 11 입체 움직임
    bad, wv, n, ns = overlaps()
    rows.append(K.row(f"입체로 움직여 겹침 0({ns} 자세: 미는 중·방향 바뀜·앞뒤 놀음 끝·랙 위아래 놀음), 부품 쌍마다 따로", not bad,
                      "; ".join(bad[:5]) if bad else f"{n}쌍 재어 겹친 부피 최대 {wv:.4f} 세제곱 mm(랙+손잡이·부채꼴 둘·가운데 기어·꼬치 둘·받침틀·앞틀·뒤판·바닥판)"))
    # 12 조립 경로
    ap = assembly_paths()
    rows.append(K.row("조립 순서대로 앞에서 1 mm 씩 밀어 넣을 때 이미 끼운 것에 막히지 않음(입체 경로)", all(v_ <= 0.01 for _, v_ in ap), "; ".join(f"{nm_} {v_:.3f}" for nm_, v_ in ap)))
    # 13 손가락
    fg, fwh = finger_gap()
    engage = Z_RB[1] - Z_HH
    pad_in = rack_asm() ^ _sk(*HP_L, SK_HAN[1], SK_HAN[2])
    ok13 = engage >= 8 and SK_HAN[2] <= 60 and fg >= FING_NEED * 1.1 and vol(pad_in) < 0.01
    rows.append(K.row(f"손가락 자리: 손잡이 꼬치 끝 {FING_L:g} mm 둘레 지름 {FING_D:g} mm 원통이 다른 모든 것에서 {FING_NEED:g} mm 이상(행정 내내), 8 mm 이상 물림·끝 60 mm 이내", ok13,
                      f"손잡이는 랙 오른쪽 끝, 랙 가운데 줄 위에 꽂혀 랙과 함께 곧게 가요(도는 손잡이가 아님). 구멍에 {engage:g} mm 물림, 뒤판 앞 {SK_HAN[1]:g}~{SK_HAN[2]:g}. "
                      f"가장 가까운 거리 {fg:.1f} mm({fwh[0]}, 랙 {fwh[1]:.1f}, 기준의 1.1배 {FING_NEED * 1.1:.1f} 이상). 손잡이 구멍 겹침 {vol(pad_in):.4f}"))
    # 14 앞뒤 쌓기·빠지지 않음
    sec_f = vol(sector_solid(0.0, True).translate((0, 0, DZ_FWD[1] + 0.5)) ^ front_asm())
    rk_f = min(vol(rack_solid(s_, 0.0, DZ_FWD[0] + 0.5) ^ front_asm()) for s_ in (-S_E, 0.0, S_E))
    cg_f = vol(center_solid(0.0).translate((0, 0, DZ_FWD[3] + 0.5)) ^ (sector_solid(0.0, True) + sector_solid(0.0, False)))
    rk_b = min(vol(rack_solid(s_, 0.0, DZ_BACK[0] - 0.5) ^ frame_asm()) for s_ in (-S_E, 0.0, S_E))
    ok14 = (sec_f > 1 and rk_f > 1 and cg_f > 1 and rk_b > 1 and Z_BK[0] - Z_CG[1] >= 0.3 and Z_RK[0] - Z_PIN[1] >= 0.3 and Z_RB[0] - Z_SK[1] >= 0.3
            and Z_PIN[1] - Z_BK[0] >= 2.5 and Z_CPOST <= Z_RK[0] - 0.3 and Z_RB[1] - Z_FF[0] >= 2.5)
    rows.append(K.row("앞뒤(z) 쌓기와 빠지지 않음: 앞틀이 부채꼴·랙을, 부채꼴 목이 가운데 기어를 앞에서 막고, 받침틀이 뒤에서 받침, 걸림쇠·멈춤쇠가 같은 층, 안내 띠와 안내 막대가 같은 층", ok14,
                      f"받침틀 {Z_FR[0]:g}~{Z_FR[1]:g}(가운데 기어 밑 {Z_REC:g}) · 가운데 기어 {Z_CG[0]:g}~{Z_CG[1]:g}·평기어 {Z_SP[0]:g}~{Z_SP[1]:g} · 목 {Z_NK[0]:g}~{Z_NK[1]:g} · "
                      f"걸림쇠 돌기 {Z_PIN[0]:g}~{Z_PIN[1]:g}·멈춤쇠 {Z_BK[0]:g}~{Z_BK[1]:g}(맞닿는 높이 {Z_PIN[1] - Z_BK[0]:.1f}) · 랙 이 {Z_RK[0]:g}~{Z_RK[1]:g}·부채꼴 {Z_SK[0]:g}~{Z_SK[1]:g} · "
                      f"안내 띠 {Z_RB[0]:g}~{Z_RB[1]:g}·안내 막대 {Z_FF[0]:g}~{Z_FF[1]:g}(맞닿는 높이 {Z_RB[1] - Z_FF[0]:.1f}) · 다리 {Z_BR0:g}~{Z_FF[1]:g}. "
                      f"앞으로 0.5 mm 더 가려 하면 부채꼴 {sec_f:.1f}·랙 {rk_f:.1f}(행정 양 끝·가운데 중 가장 작은 것)·가운데 기어 {cg_f:.1f}, 랙이 뒤로 가려 하면 {rk_b:.1f} 세제곱 mm 겹쳐 막혀요"))
    # 15 꼬치 길이
    ok15 = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and abs(SK_G[2] - SK_G[1] - SKEWERS[0]["len"]) < 1e-9
            and abs(SK_HAN[2] - SK_HAN[1] - SKEWERS[1]["len"]) < 1e-9 and SK_G[2] <= 40 and SK_HAN[2] <= 60 and SKEWERS[0]["count"] == len(GUIDE_H)
            and SK_G[2] - Z_FR[1] >= 5.0 and SK_G[1] <= -K.BOARD_T - 1.5)
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판 꼬치 앞으로 40 mm 이내·받침틀 앞으로 5 mm 이상·손잡이 끝 60 mm 이내, 개수가 자리 수와 같음", ok15,
                      f"받침틀 꼬치 {SK_G[0]} mm {SKEWERS[0]['count']}개({SK_G[1]:g}~{SK_G[2]:g}, 받침틀 앞으로 {SK_G[2] - Z_FR[1]:g}), 손잡이 {SK_HAN[0]} mm 1개({SK_HAN[1]:g}~{SK_HAN[2]:g}), 고리 없음"))
    # 16 구멍
    hr = {"가운데 기어 굴대 구멍(도는)": (_hole_r(center_asm(), 8.0, (0.0, 0.0)), BORE_D / 2),
          "부채꼴 굴대 구멍(도는)": (_hole_r(sector_asm(), 20.0, (0.0, 0.0)), BORE_D / 2),
          "받침틀 꼬치 구멍(꼭 낌)": (_hole_r(frame_asm(), 1.0, GP[1]), K.FIT_D / 2),
          "앞틀 굴대 끝 구멍(꼭 낌)": (_hole_r(front_asm(), 25.0, (CX, CY + DAX)), K.FIT_D / 2),
          "손잡이 구멍(꼭 낌)": (_hole_r(rack_asm(), 20.0, HP_L), K.FIT_D / 2)}
    tip_d = 2 * (K.D.man_slice(frame_asm(), 27.0).intersection(circ(4.0, (CX, CY + DAX))).area / math.pi) ** 0.5
    ok16 = all(abs(a - b) < 0.06 for a, b in hr.values()) and abs(tip_d - K.SKEWER_D) < 0.06
    hb = _hole_r(rack_asm(), Z_HH - K.FIT_D / 2 - 0.3, HP_L)
    rows.append(K.row("꼬치·굴대가 구멍에 들어감(부품을 잘라 잼), 손잡이 구멍 바닥 막힘, 굴대 틈 한쪽 0.2", ok16 and hb == 0.0,
                      ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hr.items()) + f", 부채꼴 굴대 끝 지름 {tip_d:.2f}(꼬치와 같음) — 굴대 지름 {POST_D:g}"))
    # 17 살 두께
    walls = {"받침틀 판": K.min_wall(K.D.man_slice(frame_asm(), 1.0)),
             "받침틀 판 윗층(우묵한 곳 둘레)": K.min_wall(K.D.man_slice(frame_asm(), 3.0)),
             "랙 몸통 두께(이뿌리 선 사이)": 2 * Y_ROOT,
             "랙 안내 띠·손잡이 구멍 둘레": K.min_wall(K.D.man_slice(rack_asm(), 25.5)),
             "랙 자루(손잡이 구멍 둘레)": K.min_wall(K.D.man_slice(rack_asm(), 8.0)),
             "멈춤쇠 층": K.min_wall(K.D.man_slice(rack_asm(), 14.0)),
             "부채꼴 몸통(이뿌리 원 안)": K.min_wall(K.D.man_slice(sector_asm(), 20.0).intersection(circ(RF_S - 0.2))),
             "목": K.min_wall(K.D.man_slice(sector_asm(), 14.0)),
             "평기어 몸통(이뿌리 원 안)": K.min_wall(K.D.man_slice(sector_asm(), 8.0).intersection(circ(RF_G - 0.2))),
             "가운데 기어 몸통(이뿌리 원 안)": K.min_wall(K.D.man_slice(center_asm(), 8.0).intersection(circ(RF_G - 0.2))),
             "앞틀 안내 막대·굴대 끝 구멍 둘레": K.min_wall(K.D.man_slice(front_asm(), 25.0)),
             "앞틀 다리": K.min_wall(K.D.man_slice(front_asm(), 29.0)),
             "손잡이 구멍 바닥 아래": Z_HH - K.FIT_D / 2 - Z_DP[0],
             "손잡이 구멍과 랙 끝 사이": RK_END - HP_L[0] - K.FIT_D / 2}
    thin = {"멈춤쇠 층": K.D.thin_area(K.D.man_slice(rack_asm(), 14.0)), "랙 자루 깊은 층": K.D.thin_area(K.D.man_slice(rack_asm(), 8.0)),
            "랙 안내 띠": K.D.thin_area(K.D.man_slice(rack_asm(), 25.5)),
            "받침틀 판": K.D.thin_area(K.D.man_slice(frame_asm(), 1.0)), "앞틀": K.D.thin_area(K.D.man_slice(front_asm(), 25.0)),
            "앞틀 다리": K.D.thin_area(K.D.man_slice(front_asm(), 29.0))}
    rows.append(K.row("살 두께 2 mm 이상(이끝은 위 이 모양 검사, 1.1배 여유): 구멍 둘레 살, 2 mm 보다 얇은 곳 넓이 1 제곱 mm 미만",
                      all(v is not None and v >= K.MIN_WALL * 1.1 - 1e-6 for v in walls.values()) and all(v < 1.0 for v in thin.values()),
                      ", ".join(f"{k_} {v:.1f}" if v is not None else f"{k_} 잴 구멍 없음" for k_, v in walls.items())
                      + ". 얇은 곳 넓이: " + ", ".join(f"{k_} {v:.2f}" for k_, v in thin.items())))
    # 18 기울기
    tilt_c = math.degrees(math.atan((BORE_D - POST_D) / (Z_CG[1] - Z_CG[0])))
    tilt_s = math.degrees(math.atan((BORE_D - POST_D) / (Z_SK[1] - Z_SP[0])))
    tilt_r = math.degrees(math.atan(2 * GUIDE_PLAY / (2 * XB)))
    rows.append(K.row("굴대·안내 위에서 부품이 기우는 각이 작음(구멍 틈 ÷ 걸린 길이): 3도의 1.1배 여유 아래", max(tilt_c, tilt_s, tilt_r) * 1.1 <= 3.0,
                      f"가운데 기어 {tilt_c:.2f}도(구멍 길이 {Z_CG[1] - Z_CG[0]:.1f} — 받침틀 판을 우묵하게 파서 길게, 앞은 목이 막음), 부채꼴 {tilt_s:.2f}도(구멍 길이 {Z_SK[1] - Z_SP[0]:.1f}, 앞틀이 굴대 끝을 잡음), "
                      f"랙 {tilt_r:.2f}도(안내 막대 틈 {GUIDE_PLAY:g} × 2 ÷ 막대 길이 {2 * XB:g})"))
    # 19 서포트·STL·크기
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        badf = (nz < -0.72) & (zc > 0.05)
        a = float(ar[badf].sum())
        ok_ov &= a < 1.0
        rep.append(f"{p['file'][4:-4]} {a:.1f}")
    rows.append(K.row("서포트 없이 뽑힘(바닥이 아닌 곳에 45도보다 눕는 아래 면이 없음)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s_ <= K.BED - 6 and abs(z) < 1e-6 for _, s_, z in sizes), ", ".join(f"{n_} {s_:.0f}" for n_, s_, z in sizes) + " mm"))
    # 20 무대
    fb = frame_plan().bounds
    xs = []
    for s_ in (-S_E, S_E):
        b = (rack_solid(s_) + handle_solid(s_)).bounding_box()
        xs += [b[0], b[3]]
    for m_ in (front_asm(), frame_asm(), sector_solid(0.0, True), sector_solid(0.0, False)):
        b = m_.bounding_box()
        xs += [b[0], b[3]]
    ok20 = (min(xs) >= K.BOARD_X[0] + 3 and max(xs) <= K.BOARD_X[1] - 3 and fb[1] - K.BASE_TOP >= 5
            and CY + DAX + RA_S <= K.BOARD_Y[1] - 3 and CY - DAX - RA_S - K.BASE_TOP >= 5)
    rows.append(K.row("무대 안: 모든 자세에서 모든 부품(랙 끝·손잡이 포함)이 뒤판 폭 안(가장자리에서 3 mm 넘게), 바닥판 위", ok20,
                      f"가로 {min(xs):.1f} ~ {max(xs):.1f}(뒤판 {K.BOARD_X[0]:g} ~ {K.BOARD_X[1]:g}, 랙이 양 끝 멈춤에 있을 때 포함), 받침틀 아래 끝 바닥판 위 {fb[1] - K.BASE_TOP:.0f} mm, "
                      f"부채꼴 이끝 위 {CY + DAX + RA_S:.0f}(뒤판 위 끝 {K.BOARD_Y[1]:g})·아래 {CY - DAX - RA_S:.0f}"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    g = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-24, el=16, zoom=1.0),
        steps=[
            dict(text=g[0], add=[]),
            dict(text=g[1], add=[dict(kind="skewer", len=SK_G[0], at=h, solid=guide_solid(p)) for h, p in zip(GUIDE_H, GP)]),
            dict(text=g[2], add=[dict(kind="print", file="123-frame.stl", solid=frame_asm())]),
            dict(text=g[3], add=[dict(kind="print", file="123-center.stl", solid=center_solid(0.0))]),
            dict(text=g[4], add=[dict(kind="print", file="123-sector.stl", solid=sector_solid(0.0, low)) for low in (True, False)]),
            dict(text=g[5], add=[dict(kind="print", file="123-rack.stl", solid=rack_solid(0.0))]),
            dict(text=g[6], add=[dict(kind="print", file="123-front.stl", solid=front_asm())]),
            dict(text=g[7], add=[dict(kind="skewer", len=SK_HAN[0], at="손잡이", solid=handle_solid(0.0))]),
            dict(text=g[8], add=[]),
        ])
