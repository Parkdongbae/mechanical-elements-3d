# 127 공기 펌프용 랙과 피니언(구멍판·출력만으로) — 가운데 피니언(작은 톱니바퀴)에 달린 손잡이 막대를 이리저리 흔들면, 피니언 양옆에 세로로 선
# 두 랙(톱니 막대)이 서로 반대로 같은 거리만큼 오르내려요. 랙 아래 끝의 피스톤이 펌프 통 안에서 번갈아 오르내려요(통은 흉내).
# 따라 만든 3D 모델: src/mm507/models/m127.ts, 키트 src/mm507/kit/k125.ts(K127·pump127·rack127), 설계표: docs/mm507-sheets/127.md. 좌표 mm = 모델 × 50.
#
# 원본(모델): 피니언 이 18개(모듈 0.045), 랙 이 13개 두 개(피치선 x = ±0.405), 손잡이 막대(반길이 1.3, 양끝 공 손잡이)가 피니언과 같은 축에 붙어
#   ±30도 흔들려 랙이 ±0.212(10.6 mm)씩 반대로 왕복. 랙 아래에 피스톤 막대와 피스톤, 유리 펌프 통 둘, 랙 등받이 롤러 넷.
# 출력으로 바꾼 곳(GUIDE simplify 에 학생 말로):
#   · 등받이 롤러 넷 대신, 랙 몸통에 긴 홈 둘을 뚫고 안내 꼬치 네 개(H5, N5, H13, N13)에 끼운 출력 롤러(굴림통)가 홈 속을 굴러요.
#     홈이 꼬치에(또는 받침틀 한 몸 레일에) 바로 미끄러지면 이가 미는 힘(압력각) 때문에 모든 접촉 마찰 0.70 에서 잠겨요 → 롤러(구르는 안내)로 0.77 이상.
#     (검토에서 풀어 봄: 랙마다 롤러 하나 + 펌프 통 미끄럼 안내는 x 30 롤러로 0.77 남짓뿐, x 40·반지름 7 롤러면 0.81 이지만 손잡이 기둥과 부딪히고 랙이 뒤판 위로 나가요 → 넷 유지)
#   · 양 끝 멈춤은 받침틀의 멈춤 턱 둘: 손잡이 막대가 ±30도에서 닿아요. 두 손으로 억지로 밀어도 이·랙 홈 끝·롤러·안내 꼬치를 거치지 않아요(홈 끝은 0.3 mm 넘게 남는 예비).
#   · 손잡이 막대의 맞춤 구멍 둘(축에서 30)과 랙 가운데 구멍을 맞춤 꼬치로 꿰어야 랙이 들어가요 → 이 하나 어긋나게 끼울 수 없어요.
#   · 피니언은 받침틀과 한 몸인 고정 굴대(지름 12)에 꿰어 돌아요. 손잡이 막대는 피니언의 뒤쪽 층에 한 몸으로 붙어요(원본도 레버가 피니언·랙 뒤).
#   · 펌프 통은 받침틀과 한 몸인 앞이 뚫린 사각 통(바닥·양옆 벽)이라 피스톤이 오르내리는 것이 보여요. 공기는 없고 흉내만이에요.
#   · 손잡이 막대 끝에 꼬치 손잡이 구멍 둘(양손). 원본의 공 손잡이 대신이에요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0). 피니언 굴대 K9 (0, 100), 안내 꼬치 H5·N5·H13·N13(x ±30, y 60·140).
# 앞뒤(z) 쌓기: 받침틀 0~4.5(꼬치 자리 0~9.6, 멈춤 턱 0~9.2, 통 벽 ~26, 고정 굴대 ~24.6) · 피니언 5.9~25(손잡이 막대 5.9~8, 손잡이 기둥 ~19)
#   · 랙 10~25 · 롤러 9.9~25.4 · 다리 26~30 · 고리 30.4~32.4 · 안내 꼬치 끝 37 · 손잡이 꼬치 10~60
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 127
NAME = "공기 펌프용 랙과 피니언"
MODEL = "m127"

DEG = math.pi / 180

# ═════════════════ 3D 모델 값(K127, × 50 mm) ═════════════════
M_MOD = 0.045 * K.UNIT                 # 모듈 2.25
M_ZP, M_ZR = 18, 13                    # 피니언 이 18개, 랙 이 13개
M_RP = 0.405 * K.UNIT                  # 피치 반지름 20.25
M_SWING = 30.0                         # 손잡이 막대 흔들림 ±30도
M_STROKE = M_RP * M_SWING * DEG        # 랙 왕복 반폭 10.6
M_LEVER = 1.3 * K.UNIT                 # 손잡이 막대 반길이 65
M_RACK_LEN = 1.838 * K.UNIT            # 랙 길이 91.9

# ═════════════════ 맞물림 치수 ═════════════════
M = M_MOD
Z_P, Z_R = M_ZP, M_ZR
RP = Z_P * M / 2                       # 20.25
RB = RP * math.cos(20 * DEG)
PC = math.pi * M                       # 이 간격 7.07
BL_P = 0.55                            # 피니언 이 두께에서 뺀 틈(피치원 위)
BL_R = 0.55                            # 랙 이 두께에서 뺀 틈(피치선 위)
BACKLASH = BL_P + BL_R                 # 이 사이 옆 틈 1.1 mm
RF = RP - 1.5 * M                      # 피니언 이뿌리 반지름 16.875
ADD_R = 0.9 * M                        # 랙 이끝이 피치선에서 피니언 쪽으로 나온 높이
DED_R = 1.15 * M                       # 랙 이뿌리 깊이(피치선에서 바깥쪽으로)
RA = RP + 0.71 * M                     # 피니언 이끝 반지름 21.85(랙 이뿌리와 1 mm 틈)
T_P = math.pi * M / 2 - BL_R           # 랙 이 두께(피치선) 2.98
TAN20 = math.tan(20 * DEG)
PHASE = 10.0                           # 피니언 각 0 에서 이 사이 빈 곳(이골)이 양옆(0도·180도)을 봐요
V_TIP = RP - ADD_R                     # 랙 이끝(축에서 바깥쪽으로 잰 거리)
V_ROOT = RP + DED_R                    # 랙 이뿌리 선

# ═════════════════ 구멍판 자리 ═════════════════
AX_H = "K9"
AX = K.hole(AX_H)                      # 피니언 굴대 (0, 100) — 꼬치는 안 꽂아요(굴대가 받침틀에 한 몸)
GUIDE_H = ("H5", "N5", "H13", "N13")   # 랙 안내 꼬치(롤러를 꿰어요): 왼아래, 오른아래, 왼위, 오른위
GP = [K.hole(h) for h in GUIDE_H]      # (−30, 60) (30, 60) (−30, 140) (30, 140)
RING_AT = GUIDE_H                      # 고리: 네 꼬치 모두(다리가 어느 모퉁이도 뜨지 않게)
AP = [(-30.0, 100.0), (30.0, 100.0)]  # 맞춤 꼬치 자리(조립할 때만): 손잡이 막대의 맞춤 구멍과 랙 가운데 구멍을 한 꼬치로 꿰어요(꼬치 끝은 받침틀 다리 앞면에 닿음)
V_G = GP[1][0]                         # 안내 꼬치 x = 30(축에서 바깥쪽 거리)
D_G = GP[2][1] - AX[1]                 # 안내 꼬치가 축 높이에서 위·아래로 40
ROLL_PLAY = (K.TURN_D - K.SKEWER_D) / 2    # 롤러 구멍과 꼬치 틈 한쪽 0.2
R_ROLL = 4.9                           # 롤러 반지름(지름 9.8, 구멍 둘레 살 2.05 이상)
STOP = 11.8                            # 홈 끝이 롤러에 닿는 거리(예비 멈춤 — 손잡이 막대가 받침틀 멈춤 턱에 먼저 닿아 여기까지 안 가요)
PHI_S = 30.0                           # 손잡이 막대 멈춤 각(원본 흔들림 ±30도): 막대 윗변이 받침틀 멈춤 턱에 닿아요
STOP_T = (27.0, 40.0)                  # 멈춤 턱이 막대에 닿는 구간(축에서 잰 거리)
STOP_DEPTH = 7.0                       # 멈춤 턱 두께(막대 윗변에서 바깥쪽으로)
SLOT_GAP = 0.2
SLOT_HW = R_ROLL + SLOT_GAP            # 홈 반폭 5.1
SLOT_C = STOP - SLOT_GAP               # 홈 양 끝 둥근 곳의 가운데가 홈 가운데에서 11.3
RPLAY = SLOT_GAP + ROLL_PLAY           # 랙이 바깥·안쪽으로 놀 수 있는 양 0.4
BH = D_G + SLOT_C + SLOT_HW + 2.1      # 랙 몸통 반길이 58.8(홈 끝 바깥 살 2.1)
V_OUT = 37.5                           # 랙 몸통 바깥 끝(가운데 안내 선 30 에서 7.5)
ROD, ROD_W = 11.0, 10.0                # 피스톤 막대 길이·폭
LP, LP_W = 6.0, 15.0                   # 피스톤 길이·폭

# 받침틀(고정 굴대·꼬치 자리·펌프 통 한 몸)
FR_HUB, BAR_W, LEG_W, PAD_R = 8.5, 10.0, 10.0, 6.0
CH_OUT, CH_IN = 41.5, 39.5             # 통 바깥·안쪽 벽의 바깥 x(축에서)
CH_OIN, CH_IIN = 20.5, 18.5            # 통 바깥쪽·안쪽 벽의 안쪽 x
CH_Y0, CH_Y1 = K.BASE_TOP, 43.0        # 통이 서는 높이(바닥판 윗면 ~ 43, 가장 낮은 랙 이 아래)
CH_WALL = 2.0
POST_D = 12.0                          # 받침틀 고정 굴대 지름(두 손으로 아무렇게나 밀어도 층 사이 응력 1.1배 여유)
BORE_D = POST_D + 0.4                  # 피니언 구멍(한쪽 0.2)
POST_CH = 1.0

# 피니언·손잡이 막대
HR = M_LEVER                           # 손잡이 꼬치 구멍이 축에서 65(원본 막대 반길이)
ARM_W = 11.0                           # 손잡이 막대 폭
BOSS_R = 6.5                           # 손잡이 기둥 반지름
WIN_R, WIN_C = 3.0, 11.4               # 피니언 바퀴살 창

# ═════════════════ 앞뒤(z) ═════════════════
Z_FRB = (0.0, 4.5)                     # 받침틀 얇은 판
Z_PAD = (0.0, 9.6)                     # 꼬치 자리(롤러 뒷면을 받쳐요)
Z_CHW = (4.4, 26.0)                    # 펌프 통 벽
Z_POST = (0.0, 24.6)                   # 고정 굴대
Z_HUB0 = Z_FRB[1] + POST_CH + 0.4      # 5.9 피니언 뒤끝(굴대 뿌리 모따기와 0.4 띄움)
Z_PN = (Z_HUB0, 25.0)                  # 피니언 이(뒤쪽은 손잡이 막대와 한 몸)
Z_AR = (Z_HUB0, 8.0)                   # 손잡이 막대(2.1 두께, 피니언이 앞으로 1.0 밀려도 랙이 가장 뒤로 가는 면 9.6 아래로 0.6 띄움)
Z_STOP = (0.0, 9.2)                    # 받침틀 멈춤 턱(바닥부터 서서 막대 층 5.9~9.0 을 덮고, 랙이 가장 뒤로 가는 면 9.6 아래)
Z_BOSS = 19.0                          # 손잡이 기둥 윗면
Z_PEG0 = 10.0                          # 손잡이 꼬치 구멍 바닥(깊이 9)
Z_RK = (10.0, 25.0)                    # 랙·피스톤(두께 15: 두 손으로 억지로 돌려도 이뿌리 1.1배 여유)
RK_T = Z_RK[1] - Z_RK[0]
Z_ROLL = (9.9, 25.4)                   # 롤러
Z_BR = (26.0, 30.0)                    # 다리
Z_RING = (30.4, 32.4)
SK_G = (45, -8.0, 37.0)
SK_HAN = (50, Z_PEG0, 60.0)
SKEWERS = [
    dict(len=45, count=4, use="랙 안내 꼬치(받침틀·롤러·다리를 꿰어요, 뒤로 2 mm 나오게, 앞에 얇은 고리)", at=list(GUIDE_H)),
    dict(len=50, count=2, use="손잡이(조립할 때는 맞춤 꼬치로 먼저 쓰고, 손잡이 막대 끝 구멍에 끝까지 꽂아요)", at=[]),
]
RINGS = {2: 4, 4: 0}
BUY = []

RHO_PLA = 1.24e-3
FILL = 0.55
EPS2 = 1e-4
HAND = 10.0                            # 손 힘(뉴턴)


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


# ═════════════════ 피니언(손잡이 막대 한 몸) ═════════════════
@lru_cache(None)
def gear_outline():
    """이 18개 인벌류트 윤곽(구멍 없음). 피니언 각 0 에서 이골이 0도·180도"""
    g = K.CM.involute_gear(Z_P, M, s=math.pi * M / 2 - BL_P, ra=RA, rf=RF)
    return affinity.rotate(g, PHASE, origin=(0, 0))


@lru_cache(None)
def gear_plan():
    wins = unary_union([circ(WIN_R, (WIN_C * math.cos((45 + 90 * k) * DEG), WIN_C * math.sin((45 + 90 * k) * DEG)), 48) for k in range(4)])
    return gear_outline().difference(wins).buffer(0)


AL_R = AP[1][0] - AX[0]                # 맞춤 구멍이 축에서 30(손잡이 막대 위, 랙 가운데 구멍과 같은 자리)


@lru_cache(None)
def arm_plan():
    """손잡이 막대(맞춤 구멍 둘 포함)"""
    return K.stadium((-HR, 0.0), (HR, 0.0), ARM_W).difference(
        unary_union([circ(K.FIT_D / 2, (sx * AL_R, 0.0), 48) for sx in (-1, 1)])).buffer(0)


@lru_cache(None)
def boss_plan():
    return unary_union([circ(BOSS_R, (HR, 0.0), 64), circ(BOSS_R, (-HR, 0.0), 64)])


@lru_cache(None)
def pinion_full_plan():
    """위에서 본 피니언 + 손잡이 막대 + 손잡이 기둥(축 기준, 각 0)"""
    return unary_union([gear_plan(), arm_plan(), boss_plan()])


def _bore():
    return _cyl(BORE_D / 2, Z_PN[0] - 1.0, Z_PN[1] + 1.0, 0.0, 0.0, 96)


@lru_cache(None)
def pinion_gear_asm():
    """이 부분만(손잡이 막대·기둥 없음) — 랙과 맞물리는 몸. 랙은 막대와 같은 층에 없어서 맞물림 계산은 이 입체로 해도 같아요"""
    return K.prism(gear_plan(), *Z_PN) - _bore()


@lru_cache(None)
def pinion_asm():
    """피니언 + 손잡이 막대 + 손잡이 기둥 둘(손잡이 꼬치 구멍) 한 몸. 자기 좌표: 원점 = 굴대, z 는 뒤판 앞면에서 앞으로"""
    body = K.prism(gear_plan(), *Z_PN) + K.prism(arm_plan(), *Z_AR) + K.prism(boss_plan(), Z_PN[0], Z_BOSS)
    holes = _bore() + _cyl(K.FIT_D / 2, Z_PEG0, Z_BOSS + 1.0, HR, 0.0, 48) + _cyl(K.FIT_D / 2, Z_PEG0, Z_BOSS + 1.0, -HR, 0.0, 48)
    return body - holes


Z_PIVOT = (Z_PN[0] + Z_POST[1]) / 2


def peg_xy(phi=0.0):
    a = phi * DEG
    return [(AX[0] + HR * math.cos(a), AX[1] + HR * math.sin(a)), (AX[0] - HR * math.cos(a), AX[1] - HR * math.sin(a))]


def peg_solids(phi=0.0):
    return [_sk(x, y, SK_HAN[1], SK_HAN[2]) for x, y in peg_xy(phi)]


def pinion_solid(phi=0.0, dx=0.0, dy=0.0, tilt=0.0, tilt_axis="x", dz=0.0, with_pegs=False, gear_only=False):
    """조립 자리의 피니언(피니언 각 phi 도, 반시계 +). 놀음 dx·dy, 굴대 위에서 기운 각 tilt(도), 앞뒤 놀음 dz"""
    m = pinion_gear_asm() if gear_only else pinion_asm()
    if with_pegs:
        m = m + _sk(HR, 0.0, SK_HAN[1], SK_HAN[2]) + _sk(-HR, 0.0, SK_HAN[1], SK_HAN[2])
    m = m.rotate((0.0, 0.0, phi))
    if tilt:
        m = m.translate((0.0, 0.0, -Z_PIVOT)).rotate((tilt if tilt_axis == "x" else 0.0, tilt if tilt_axis == "y" else 0.0, 0.0)).translate((0.0, 0.0, Z_PIVOT))
    return m.translate((AX[0] + dx, AX[1] + dy, dz))


def pinion_print():
    """손잡이 막대 뒷면(z 5.9)이 바닥, 이 쪽이 위로 서게(서포트 없음)"""
    return _place(pinion_asm())


# ═════════════════ 랙(피스톤 막대·피스톤 한 몸) — 오른쪽 side = +1, 왼쪽 side = −1 ═════════════════
def _w(v):
    """랙 이의 반폭(축에서 잰 거리 v)"""
    return T_P / 2 + (v - RP) * TAN20


@lru_cache(None)
def rack_plan_local():
    """랙 평면(x축 = 축에서 바깥쪽으로 잰 거리 v, y축 = 랙 길이 방향 u, 랙 가운데 u = 0): 이 13개 + 몸통 + 피스톤 막대 + 피스톤 − 긴 홈 둘"""
    teeth = []
    for i in range(-(Z_R // 2), Z_R // 2 + 1):
        yc = i * PC
        v1 = V_ROOT + 0.3
        teeth.append(Polygon([(V_TIP, yc - _w(V_TIP)), (v1, yc - _w(v1)), (v1, yc + _w(v1)), (V_TIP, yc + _w(V_TIP))]))
    body = box(V_ROOT, -BH, V_OUT, BH)
    rod = box(V_G - ROD_W / 2, -BH - ROD - 0.1, V_G + ROD_W / 2, -BH + 0.1)
    pis = box(V_G - LP_W / 2, -BH - ROD - LP, V_G + LP_W / 2, -BH - ROD + 0.1)
    slots = unary_union([K.stadium((V_G, sg * D_G - SLOT_C), (V_G, sg * D_G + SLOT_C), 2 * SLOT_HW) for sg in (-1, 1)])
    align = circ(K.FIT_D / 2, (AL_R, 0.0), 48)                      # 가운데 맞춤 구멍(조립할 때 맞춤 꼬치가 지나가요)
    return unary_union([body, rod, pis] + teeth).difference(slots).difference(align).buffer(0)


def rack_plan_g(side, s=0.0, dv=0.0, local=None):
    """조립 자리 평면: side +1 오른쪽(이가 왼쪽을 봄), −1 왼쪽. s = 위로 간 거리, dv = 축에서 멀어진 양"""
    g = rack_plan_local() if local is None else local
    if side < 0:
        g = affinity.scale(g, xfact=-1.0, yfact=1.0, origin=(0, 0))
    return affinity.translate(g, AX[0] + side * dv, AX[1] + s)


@lru_cache(None)
def rack_zone_local():
    """랙 이 구간(피니언 둘레 ±34 mm 만 — 빠르게)"""
    return rack_plan_local().intersection(box(V_TIP - 1.0, -34.0, V_ROOT + 1.5, 34.0)).buffer(0)


@lru_cache(None)
def rack_asm(side):
    """랙 입체(s = 0 자리, 조립 좌표)"""
    return K.prism(rack_plan_g(side), *Z_RK)


@lru_cache(None)
def rack_zone_asm(side):
    return K.prism(rack_plan_g(side, local=rack_zone_local()), *Z_RK)


def rack_solid(side, s=0.0, dv=0.0, dz=0.0, tilt=0.0, zone=False):
    """조립 자리의 랙. tilt 도: 홈 틈·롤러 틈 때문에 안내 꼬치 선(x = ±30)을 축으로 옆으로 기운 각"""
    m = rack_zone_asm(side) if zone else rack_asm(side)
    if tilt:
        zc = (Z_RK[0] + Z_RK[1]) / 2
        gx = side * V_G
        m = m.translate((-gx, 0.0, -zc)).rotate((0.0, tilt, 0.0)).translate((gx, 0.0, zc))
    return m.translate((side * dv, s, dz))


def rack_print(side):
    return _place(rack_asm(side))


# ═════════════════ 받침틀(고정 굴대·펌프 통 한 몸) · 롤러 · 다리 ═════════════════
def _frame_holes(g):
    for p in GP:
        g = g.difference(K.fit_hole(*p))
    return g.buffer(0)


@lru_cache(None)
def pad_base_plan():
    return unary_union([circ(PAD_R, p) for p in GP])


@lru_cache(None)
def chan_plate_plan():
    return unary_union([box(sx * CH_IIN if sx > 0 else -CH_OUT, CH_Y0, CH_OUT if sx > 0 else -CH_IIN, CH_Y1) for sx in (-1, 1)])


@lru_cache(None)
def frame_base_plan():
    """받침틀 얇은 판(꼬치 구멍·자리 둘레 없음): 굴대 밑판 + 사선 막대 둘 + 다리 둘 + 통 뒤판 둘"""
    g = [circ(FR_HUB, AX)]
    for sx in (-1, 1):
        top = (sx * V_G, GP[2][1])
        g.append(LineString([AX, top]).buffer(BAR_W / 2, 32))
        g.append(LineString([top, (sx * V_G, CH_Y1 + 2.0)]).buffer(LEG_W / 2, 32))
    g.append(chan_plate_plan())
    return unary_union(g)


@lru_cache(None)
def frame_plan():
    """받침틀 전체 윤곽(그림·살 두께용): 얇은 판 + 안내 꼬치 자리 넷 + 멈춤 턱 둘 − 꼬치 구멍 넷"""
    return _frame_holes(unary_union([frame_base_plan(), pad_base_plan(), stop_plan()]))


@lru_cache(None)
def chan_walls_plan():
    """펌프 통 벽: 양옆 벽 + 바닥(앞이 뚫림, 위가 뚫림)"""
    out = []
    for sx in (-1, 1):
        a, b = (CH_IIN, CH_OUT) if sx > 0 else (-CH_OUT, -CH_IIN)
        out.append(box(a, CH_Y0, a + CH_WALL, CH_Y1))
        out.append(box(b - CH_WALL, CH_Y0, b, CH_Y1))
        out.append(box(a, CH_Y0, b, CH_Y0 + CH_WALL))
    return unary_union(out)


@lru_cache(None)
def post_solid():
    r = POST_D / 2
    ch = mf.Manifold.cylinder(POST_CH + 0.1, r + POST_CH + 0.1, r, 96).translate((AX[0], AX[1], Z_FRB[1] - 0.1))
    return _cyl(r, Z_FRB[1] - 0.1, Z_POST[1], AX[0], AX[1], 96) + ch


@lru_cache(None)
def stop_plan():
    """받침틀 멈춤 턱 둘(위에서 본 모양): 손잡이 막대가 PHI_S 만큼 돌았을 때 막대 윗변(축에서 STOP_T 구간)에 면으로 닿는 덩어리.
    오른쪽 턱은 막대 오른쪽 반이 위로 올 때(반시계), 왼쪽 턱은 왼쪽 반이 위로 올 때(시계) 막아요. 위쪽 사선 막대에 붙어요"""
    a = PHI_S * DEG
    d, n = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
    h = ARM_W / 2
    q = lambda t, k: (AX[0] + t * d[0] + (h + k) * n[0], AX[1] + t * d[1] + (h + k) * n[1])   # noqa: E731
    right = Polygon([q(STOP_T[0], 0.0), q(STOP_T[1], 0.0), q(STOP_T[1], STOP_DEPTH), q(STOP_T[0], STOP_DEPTH)])
    left = affinity.scale(right, xfact=-1.0, yfact=1.0, origin=AX)
    return unary_union([right, left])


@lru_cache(None)
def frame_asm():
    """받침틀 입체: 얇은 판(0~4.5) + 꼬치 자리(0~9.6) + 멈춤 턱 + 통 벽 + 고정 굴대, 꼬치 구멍 넷은 마지막에 한 번에 뚫어요"""
    m = (K.prism(frame_base_plan(), *Z_FRB) + K.prism(pad_base_plan(), *Z_PAD) + K.prism(stop_plan(), *Z_STOP)
         + K.prism(chan_walls_plan(), Z_FRB[0] + 2.0, Z_CHW[1]) + post_solid())
    for p in GP:
        m = m - _cyl(K.FIT_D / 2, -1.0, Z_PAD[1] + 1.0, p[0], p[1], 64)
    return m


def frame_print():
    return _place(frame_asm())


@lru_cache(None)
def roller_asm():
    """롤러(굴림통) 하나, 자기 좌표: 원점 = 꼬치"""
    return _cyl(R_ROLL, *Z_ROLL, 0.0, 0.0, 96) - _cyl(K.TURN_D / 2, Z_ROLL[0] - 1, Z_ROLL[1] + 1, 0.0, 0.0, 64)


def roller_solid(p, dx=0.0, dy=0.0):
    return roller_asm().translate((p[0] + dx, p[1] + dy, 0.0))


def roller_print():
    return _place(roller_asm())


BR_PAD, BR_BAR, BR_CROSS = 7.5, 12.0, 8.0


@lru_cache(None)
def bridge_plan():
    """다리: 안내 꼬치 네 개를 H 모양으로 이어요(세로 막대 둘 + 가운데 가로 막대가 피니언 앞을 막음)"""
    g = [circ(BR_PAD, p) for p in GP]
    for sx in (-1, 1):
        g.append(box(sx * V_G - BR_BAR / 2, GP[0][1], sx * V_G + BR_BAR / 2, GP[2][1]))
    g.append(box(-V_G, AX[1] - BR_CROSS / 2, V_G, AX[1] + BR_CROSS / 2))
    return _frame_holes(unary_union(g))


@lru_cache(None)
def bridge_asm():
    return K.prism(bridge_plan(), *Z_BR)


def bridge_print():
    return _place(bridge_asm())


PARTS = [
    dict(file="127-pinion.stl", label="피니언(이 18개) + 손잡이 막대(맞춤 구멍 둘) + 손잡이 기둥 둘(한 몸), 가운데 굴대(축 노릇을 하는 기둥) 구멍", count=1, make=pinion_print,
         pose="손잡이 막대 뒷면을 바닥에 놓고 이가 있는 쪽이 위로 서게 뽑아요(받침(서포트, 허공에 뜬 곳을 받치는 기둥) 없음)"),
    dict(file="127-rack-r.stl", label="오른쪽 랙(이 13개 + 긴 홈 둘 + 가운데 맞춤 구멍 + 피스톤)", count=1, make=lambda: rack_print(1), pose="납작하게 눕혀 뽑아요(받침 없음)"),
    dict(file="127-rack-l.stl", label="왼쪽 랙(오른쪽 랙의 거울, 피스톤 포함)", count=1, make=lambda: rack_print(-1), pose="납작하게 눕혀 뽑아요(받침 없음)"),
    dict(file="127-frame.stl", label="받침틀(고정 굴대 + 꼬치 구멍 넷 + 멈춤 턱 둘 + 펌프 통 둘, 한 몸)", count=1, make=frame_print, pose="뒤판에 닿는 면을 바닥에 놓고 굴대와 통 벽이 위로 서게 뽑아요(받침 없음)"),
    dict(file="127-roller.stl", label="롤러(굴림통)", count=4, make=roller_print, pose="세워 뽑아요(받침 없음)"),
    dict(file="127-bridge.stl", label="다리(꼬치 구멍 넷, H 모양)", count=1, make=bridge_print, pose="납작하게 눕혀 뽑아요(받침 없음)"),
]


# ═════════════════ 맞물림 흉내(실제 윤곽을 움직여 봄) ═════════════════
def pinion_at(phi, dx=0.0, dy=0.0):
    return affinity.translate(affinity.rotate(gear_outline(), phi, origin=(0, 0)), AX[0] + dx, AX[1] + dy)


def rack_at(side, s, dv=0.0):
    return rack_plan_g(side, s, dv, local=rack_zone_local())


def ov2(side, phi, s, dv=0.0):
    """피니언(각 phi)과 랙(가운데가 s 만큼 위로, 축에서 dv 만큼 멀어짐)의 겹친 넓이"""
    return pinion_at(phi).intersection(rack_at(side, s, dv)).area


def s_ideal(side, phi):
    """맞물림 이상 위치: 오른쪽 랙은 피치 반지름 곱하기 돈 각(라디안)만큼 위로, 왼쪽 랙은 같은 만큼 아래로"""
    return side * RP * phi * DEG


def phi_of(side, s):
    return side * s / RP / DEG


def free_rate(side, s, dv=0.0, hi=8.0):
    """랙을 s 에 붙들어 두고 피니언을 돌릴 때 안 걸리고 돌 수 있는 각 범위(도): (시계 쪽 한계, 반시계 쪽 한계), 이상 각 기준"""
    phi0 = phi_of(side, s)
    out = []
    for sg in (-1, 1):
        if ov2(side, phi0 + sg * hi, s, dv) <= EPS2:
            out.append(sg * hi)
            continue
        lo, h = 0.0, hi
        for _ in range(26):
            mid = (lo + h) / 2
            if ov2(side, phi0 + sg * mid, s, dv) <= EPS2:
                lo = mid
            else:
                h = mid
        out.append(sg * lo)
    return out[0], out[1]


@lru_cache(None)
def idle_stats():
    """헛도는 각(랙을 잡아 두고 피니언이 놀 수 있는 각, 도): 이 한 피치 동안, 두 랙 따로, 랙이 0.3 mm 가깝거나 먼 경우도"""
    out = {}
    for dv in (-0.3, 0.0, 0.3):
        w = []
        for side in (1, -1):
            for i in range(0, 9):
                lo, hi = free_rate(side, i * PC / 8, dv)
                w.append(hi - lo)
        out[dv] = (min(w), max(w))
    return out


# ═════════════════ 한 이를 지나는 동안 실제 입체 겹침 ═════════════════
TILT = math.degrees(math.atan((BORE_D - POST_D) / (Z_POST[1] - Z_PN[0])))   # 피니언이 굴대 위에서 가장 기운 각(구멍 틈 0.4 나누기 굴대에 걸친 길이)
RTILT_SLOT = math.degrees(math.atan(2 * SLOT_GAP / RK_T))                    # 랙이 홈 틈 안에서 롤러 위로 기운 각
RTILT_ROLL = math.degrees(math.atan(2 * ROLL_PLAY / (Z_ROLL[1] - Z_ROLL[0])))   # 롤러가 꼬치 위에서 기운 각
RTILT = RTILT_SLOT + RTILT_ROLL
PIN_PLAY = 0.3
MESH_STEP = 0.2
FREE_NEED = 0.30


def mesh_plane_play():
    return math.tan(TILT * DEG) * (Z_PN[1] - Z_PIVOT)


def free_window(side, s, pt=0.0, pax="x", rt=0.0, dvr=0.0):
    """랙을 s 에 두고(축에서 dvr 멀어짐, 안내 선 둘레로 rt 도 기움) 피니언(pax 축 둘레로 pt 도 기움)을 돌려, 입체가 전혀 안 겹치는(1e-6 세제곱 mm 이하) 피니언 각의
    범위를 이상 각에서 잰 값(도). 범위의 두 끝 = 이가 힘을 전하는 옆면이 닿은 자리(앞으로·거꾸로). 안 겹치는 각이 없으면 None"""
    rk = rack_solid(side, s, dvr, 0.0, rt, zone=True)
    phi0 = phi_of(side, s)
    free = lambda d: vol(pinion_solid(phi0 + d, 0.0, 0.0, pt, pax, 0.0, False, True) ^ rk) <= 1e-6   # noqa: E731
    c = next((d for d in (0.0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2, 1.5, -1.5) if free(d)), None)
    if c is None:
        return None
    out = []
    for sg in (-1, 1):
        lo, hi = 0.0, 4.0
        while hi - lo > 0.03:
            m = (lo + hi) / 2
            if free(c + sg * m):
                lo = m
            else:
                hi = m
        out.append(c + sg * lo)
    return out[0], out[1]


@lru_cache(None)
def mesh_overlap():
    """랙을 0 에서 한 피치까지 MESH_STEP 씩 옮기며(피니언은 맞물려 돌린 각) 피니언·랙 입체의 겹친 부피. 두 랙 따로.
    놀음: 랙 바깥·안쪽 RPLAY(홈 틈 + 롤러 구멍 틈), 피니언 축 좌우 PIN_PLAY, 굴대 위 기움에 따른 축 벗어남"""
    n = int(round(PC / MESH_STEP))
    pl = mesh_plane_play()
    cases = [("놀음 없음", 0.0, 0.0), (f"랙 바깥 {RPLAY:g}", RPLAY, 0.0), (f"랙 안쪽 {RPLAY:g}", -RPLAY, 0.0), (f"축 오른쪽 {PIN_PLAY:g}", 0.0, PIN_PLAY),
             (f"축 왼쪽 {PIN_PLAY:g}", 0.0, -PIN_PLAY), (f"랙 안쪽 {RPLAY:g} + 축 {PIN_PLAY + pl:.2f}(놀음 + 기움)", -RPLAY, PIN_PLAY + pl)]
    res = []
    for name, dv, dx in cases:
        worst = 0.0
        for side in (1, -1):
            sx = dx * side                      # 축이 랙 쪽으로 다가가는 쪽(오른쪽 랙은 +, 왼쪽 랙은 −)
            for i in range(n + 1):
                s = i * MESH_STEP
                phi = phi_of(side, s)
                v = vol(pinion_solid(phi, sx, 0.0, 0.0, "x", 0.0, False, True) ^ rack_solid(side, s, dv, zone=True))
                worst = max(worst, v)
        res.append((name, worst))
    return res, n + 1


@lru_cache(None)
def tilt_windows():
    """피니언이 굴대 위에서 가장 기운 자세(x·y 축 둘레, 양쪽) × 랙이 안내 선 둘레로 가장 기운 자세(양쪽, 안 기움) × 랙 높이(가운데·안쪽으로 RPLAY)를 섞어
    한 피치 안 여러 곳에서 안 겹치는 피니언 각 범위를 잼(두 랙 따로). 돌려주는 값: 가장 좁은 범위(도), 그 자세, 겹치지 않는 각이 아예 없던 자세 수"""
    worst, where, none, n = 99.0, None, 0, 0
    combos = [("x", sg, rt) for sg in (-1, 1) for rt in (-RTILT, 0.0, RTILT)] + [("y", sg, rt) for sg in (-1, 1) for rt in (-RTILT, RTILT)]
    for side in (1, -1):
        for ax, sg, rt in combos:
            for dvr in (0.0, -RPLAY):
                for i in range(0, 6):
                    s = i * PC / 5
                    w = free_window(side, s, sg * TILT, ax, rt, dvr)
                    n += 1
                    if w is None:
                        none += 1
                        continue
                    if w[1] - w[0] < worst:
                        worst, where = w[1] - w[0], (side, ax, sg, rt, dvr, s)
    return worst, where, none, n


# ═════════════════ 왕복 흉내(두 랙이 같이 밀리는, 멈춤 홈 끝) ═════════════════
def push_s(side, phi, s, dirn, dv=0.0, lim=5.0, st=0.02):
    """피니언 각 phi 에서 랙 자리 s 가 겹치면 랙을 dirn(−1/+1) 쪽으로 밀어 겹침이 전혀 없는(넓이 0) 가장 가까운 자리로 = 이가 닿은 자리. 안 되면 None"""
    if ov2(side, phi, s, dv) <= 0.0:
        return s
    x = s
    while abs(x - s) < lim:
        x += dirn * st
        if ov2(side, phi, x, dv) <= 0.0:
            lo, hi = x - dirn * st, x
            for _ in range(16):
                mid = (lo + hi) / 2
                if ov2(side, phi, mid, dv) <= 0.0:
                    hi = mid
                else:
                    lo = mid
            return hi
    return None


@lru_cache(None)
def lever_stop(sg, dx=0.0, dy=0.0):
    """손잡이 막대를 sg(+1 반시계, −1 시계) 쪽으로 돌려 받침틀의 멈춤 턱과 입체가 처음 겹치는 각(도), 피니언이 굴대 위에서 dx·dy 만큼 비킨 자세. 0.02도까지.
    (굴대와의 맞닿음은 빼려고 받침틀 입체를 멈춤 턱 둘레로 잘라 잼)"""
    fr = frame_asm() ^ K.prism(stop_plan().buffer(3.0), -1.0, 30.0)
    hit = lambda a: vol(pinion_solid(sg * a, dx, dy) ^ fr) > 1e-6   # noqa: E731
    if hit(0.0):
        return 0.0
    lo, hi = 0.0, 45.0
    if not hit(hi):
        return 99.0
    while hi - lo > 0.02:
        m = (lo + hi) / 2
        if hit(m):
            hi = m
        else:
            lo = m
    return lo


@lru_cache(None)
def lever_stop_range():
    """멈춤 각: 놀음 없을 때(양쪽), 피니언 구멍 틈 0.2 만큼 어느 쪽으로 비켜도 가장 많이 도는 각"""
    nom = min(lever_stop(1), lever_stop(-1))
    pl = BORE_D / 2 - POST_D / 2 - 0.01
    mx = max(lever_stop(sg, pl * math.cos(k * math.pi / 4), pl * math.sin(k * math.pi / 4)) for sg in (1, -1) for k in range(8))
    return nom, mx


def swing_run(amp, cycles, dphi=0.25, dv=0.0, stop=STOP, lever=None):
    """피니언 각을 0 → +amp → −amp → … (cycles 번 왕복) → 0 으로 돌려요. 두 랙은 피니언이 미는 쪽으로 밀리고, 홈 끝에서 더 못 가요.
    손잡이 막대가 멈춤 턱 각(lever)을 넘거나 한 랙이라도 홈 끝에 걸리면 피니언은 그 각에서 더 못 돌아요(막힘).
    돌려주는 값: [(각, 오른쪽 랙 자리, 왼쪽 랙 자리, 막힘?)], 막히기 시작한 각들"""
    seq = list(np.arange(0.0, amp + 1e-9, dphi))
    for _ in range(cycles):
        seq += list(np.arange(amp - dphi, -amp - 1e-9, -dphi)) + list(np.arange(-amp + dphi, amp + 1e-9, dphi))
    seq += list(np.arange(amp - dphi, -1e-9, -dphi))
    rec, s, cur, blocked, was = [], {1: 0.0, -1: 0.0}, 0.0, [], False
    for tgt in seq:
        d = tgt - cur
        if abs(d) < 1e-12:
            rec.append((cur, s[1], s[-1], False))
            continue
        new, blk = {}, lever is not None and abs(tgt) > lever + 1e-9
        for side in (1, -1):
            ns = push_s(side, tgt, s[side], side * (1 if d > 0 else -1), dv)
            if ns is None or abs(ns) > stop + 1e-9:
                blk = True
            new[side] = ns
        if blk:
            if not was:
                blocked.append(tgt)
        else:
            s, cur = new, tgt
        was = blk
        rec.append((cur, s[1], s[-1], blk))
    return rec, blocked


@lru_cache(None)
def swing_rec():
    """손잡이 막대를 0 → +40도 → −40도 → 0 으로 0.5도 씩 돌릴 때(한 번 왕복) 두 랙 자리. 멈춤 턱 각(놀음 없음)에서 막혀요"""
    return swing_run(40.0, 1, 0.5, stop=STOP - ROLL_PLAY, lever=lever_stop_range()[0])


def _rec_at(phi):
    return min(swing_rec()[0], key=lambda r: abs(r[0] - phi))


# ═════════════════ 랙 안내 잠김 한계(이가 미는 힘 + 마찰) ═════════════════
ALPHA = 20 * DEG
LOCK_NEED = 0.5 * 1.4 * 1.1
LOCK_SLIDE = math.tan(math.pi / 4 - ALPHA / 2)


def roll_drag(mu):
    """롤러가 홈 벽을 따라 구를 때 홈 벽이 받는 끌림(누르는 힘 1 에 대한 몫): 롤러 구멍이 꼬치에 마찰 mu 로 문질러지는 돌림힘을 롤러 바깥 반지름으로 나눈 값"""
    k = mu * (K.TURN_D / 2) / R_ROLL
    return k / math.sqrt(max(1e-9, 1 - k * k))


def guide_capacity(mu, m, sf, uc, vc, slide=False, mut=None, seized=False):
    """랙이 피니언에 밀려 길이 방향 m(+1 위, −1 아래)쪽으로 갈 때. 이가 미는 힘 1(옆면에 수직, 압력각 20도 + 이 옆면 마찰 sf·mut 로 기움)이 랙의 이 닿는 점
    (길이 방향 uc, 축에서 잰 거리 vc)에 걸려요. 랙은 두 롤러(길이 방향 ±40, 축에서 30)의 안쪽·바깥쪽 끝에서 홈 벽이 눌리고(n1, n2),
    눌린 만큼 롤러 끌림이 가는 쪽 반대로 걸려요. 피스톤(축에서 30)에서 가는 쪽 반대로 일을 하는 부하 q 를 이가 미는 힘의 몇 배 이길지 풀어요. 풀이가 없으면 None.
    q 가 0 이하면 부하는커녕 마찰도 이기지 못함 = 잠김. mut 없으면 mu(모든 접촉 같은 마찰). slide: 롤러 없이 홈 벽이 꼬치에 바로 미끄러진다면(비교용)"""
    mut = mu if mut is None else mut
    g = mu if (slide or seized) else roll_drag(mu)
    rc = K.SKEWER_D / 2 if slide else R_ROLL
    fx = m * math.cos(ALPHA) - sf * mut * math.sin(ALPHA)
    fy = math.sin(ALPHA) + sf * mut * m * math.cos(ALPHA)
    xs = (-D_G, D_G)
    best = None
    for c1 in (-1, 1):
        for c2 in (-1, 1):
            ys = [V_G + c1 * rc, V_G + c2 * rc]
            A = np.array([[-m * g * c1, -m * g * c2, -m],
                          [1.0, 1.0, 0.0],
                          [xs[0] + ys[0] * m * g * c1, xs[1] + ys[1] * m * g * c2, V_G * m]])
            b = np.array([-fx, -fy, -(uc * fy - vc * fx)])
            try:
                n1, n2, q = np.linalg.solve(A, b)
            except np.linalg.LinAlgError:
                continue
            if c1 * n1 >= -1e-9 and c2 * n2 >= -1e-9:
                best = q if best is None else min(best, q)
    return best


def contact_points():
    """이 닿는 점 어림: 닿는 길이 위(피치점에서 ±6 mm)와 이 높이 범위(랙 이끝 위 0.3 ~ 피니언 이끝)"""
    return [(uc, vc) for uc in (-6.0, 0.0, 6.0) for vc in (V_TIP + 0.3, RP, RA)]


def capacity_at(mu, slide=False, seized=False):
    worst = 1e9
    for m in (1, -1):
        for sf in (1, -1):
            for uc, vc in contact_points():
                q = guide_capacity(mu, m, sf, uc, vc, slide=slide, seized=seized)
                if q is None:
                    return -1.0
                worst = min(worst, q)
    return worst


@lru_cache(None)
def lock_mu(slide=False, seized=False):
    """스스로 잠기기 시작하는 마찰 계수(모든 접촉 같은 값): 0.05 씩 올려 처음 부하를 못 이기는 칸을 찾고 반씩 나눠 0.002 까지 좁힘(5 까지 안 잠기면 5)"""
    mu, step, prev = 0.0, 0.05, 0.0
    while mu < 5.0:
        mu += step
        if capacity_at(mu, slide, seized) <= 1e-9:
            lo, hi = prev, mu
            while hi - lo > 0.002:
                mid = (lo + hi) / 2
                if capacity_at(mid, slide, seized) <= 1e-9:
                    hi = mid
                else:
                    lo = mid
            return lo
        prev = mu
    return 5.0


@lru_cache(None)
def rack_mass():
    return vol(rack_asm(1)) * RHO_PLA * FILL


# ═════════════════ 손 10 의 힘이 지나가는 길(억지로 돌릴 때) ═════════════════
Z_HAND = SK_HAN[2] - 7.5                # 손가락이 누르는 높이(꼬치 끝 15 mm 의 가운데)
Z_TOOTH = (max(Z_PN[0], Z_RK[0]) + min(Z_PN[1], Z_RK[1])) / 2


@lru_cache(None)
def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수 Z = I / c 의 최솟값(15도씩 돌려 가며). mm³"""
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


T_MAX = 2 * HAND * HR                   # 두 손이 같은 돌림 방향으로 각각 HAND 로 밀 때 돌림힘(가장 큼)
R_SC = STOP_T[0]                       # 멈춤 턱이 막대를 받는 가장 안쪽 자리(힘이 가장 커지는 쪽으로 잡음)
Z_SC = Z_AR[1] + (Z_BR[0] - Z_PN[1])   # 막대가 멈춤 턱을 누르는 가장 앞 높이(피니언이 앞으로 밀린 채)


def hand_cases():
    """손잡이 꼬치 두 개를 각각 HAND 로 아무 방향(15도 씩)으로 미는 모든 경우 × 손잡이 각(−멈춤, 0, +멈춤) × 돌림힘을 받아 주는 곳
    (멈춤 턱: 그 각에서 턱 쪽으로 돌릴 때만 / 랙이 손에 붙잡힘: 오른쪽·왼쪽 랙, 이 옆면 두 방향). 돌림힘이 0 이면(두 손이 서로 지움, 둘 다 아래로 누름 포함)
    받아 주는 힘 없음. 돌려주는 값: 피니언에 걸리는 힘들 [(힘 x, 힘 y, 높이 z)] 의 목록, 각 경우의 돌림힘"""
    out = []
    ths = [k * 15 * DEG for k in range(24)]
    for phi in (-PHI_S, 0.0, PHI_S):
        pegs = peg_xy(phi)
        for t1 in ths:
            for t2 in ths:
                f1 = (HAND * math.cos(t1), HAND * math.sin(t1))
                f2 = (HAND * math.cos(t2), HAND * math.sin(t2))
                T = sum((px - AX[0]) * fy - (py - AX[1]) * fx for (px, py), (fx, fy) in zip(pegs, (f1, f2)))
                hands = [(f1[0], f1[1], Z_HAND), (f2[0], f2[1], Z_HAND)]
                if abs(T) < 1e-6:
                    out.append((hands, T))
                    continue
                if phi != 0.0 and T * phi > 0:            # 멈춤 턱이 막대를 받음(막대에 수직, 돌림힘 반대쪽)
                    a = phi * DEG
                    sgn = 1.0 if phi > 0 else -1.0
                    d = (sgn * math.cos(a), sgn * math.sin(a))  # 턱에 닿는 반쪽 막대가 뻗은 방향
                    nrm = (-d[1], d[0])                         # 그 반쪽 막대에서 반시계 쪽
                    Fs = T / R_SC
                    out.append((hands + [(-Fs * nrm[0], -Fs * nrm[1], Z_SC)], T))
                for side in (1, -1):                          # 랙이 붙잡힘: 이가 미는 힘(기초원 접선)
                    for fl in (1, -1):
                        u = (-fl * side * math.sin(ALPHA), side * math.cos(ALPHA))   # 축 둘레 반시계 쪽(오른쪽 랙: (−sin, cos))
                        Fn = -T / RB
                        out.append((hands + [(Fn * u[0], Fn * u[1], Z_TOOTH)], T))
    return out


@lru_cache(None)
def post_stress():
    """고정 굴대(받침틀을 눕혀 뽑아 층이 가로지름)의 층 사이 굽힘 응력(N/제곱 mm). hand_cases 의 모든 경우에 굴대 단면에 걸리는 굽힘 모멘트
    (힘 곱하기 높이 차를 xy 방향 그대로 더함)의 최댓값을, 받침틀 입체를 뿌리부터 0.25 mm 씩 잘라 얻은 굴대 단면의 단면 계수로 나눠요"""
    cs = hand_cases()
    A = np.array([[sum(f[0] * f[2] for f in fs), sum(f[1] * f[2] for f in fs)] for fs, _ in cs])
    B = np.array([[sum(f[0] for f in fs), sum(f[1] for f in fs)] for fs, _ in cs])
    best, where = 0.0, None
    for z in np.arange(Z_FRB[1] + 0.05, Z_PN[0] + 2.0, 0.25):
        Mv = np.hypot(*(A - z * B).T)
        k = int(np.argmax(Mv))
        sec = K.D.man_slice(frame_asm(), float(z)).intersection(circ(POST_D / 2 + POST_CH + 0.2, AX))
        if sec.is_empty:
            continue
        sg = Mv[k] / _modulus(sec)
        if sg > best:
            best, where = sg, (float(z), float(Mv[k]), cs[k][1], len(cs[k][0]) - 2)
    return best, where, float(np.max(np.hypot(*B.T)))


def tooth_root_thickness(gear=True):
    if gear:
        ring = circ(RF + 0.3, n=360).exterior
        g_in = gear_outline().intersection(ring.buffer(0.01))
        return max(p.length for p in getattr(g_in, "geoms", [g_in])) / 2
    return 2 * _w(V_ROOT)


@lru_cache(None)
def stop_root_modulus():
    """멈춤 턱 뿌리 단면(받침틀 판 윗면 바로 위를 잘라 턱 둘레만)의 단면 계수"""
    sec = K.D.man_slice(frame_asm(), Z_FRB[1] + 0.3).intersection(stop_plan().buffer(0.5))
    return min(_modulus(g) for g in getattr(sec, "geoms", [sec])), sec.area


@lru_cache(None)
def stress_path():
    """두 손으로 억지로 밀 때 손 힘이 지나가는 길마다 응력(N/제곱 mm)과 한계.
    끝에서는 손잡이 막대가 받침틀 멈춤 턱에 닿아 돌림힘이 이·랙·롤러를 거치지 않고 턱으로 가요. 랙이 손에 붙잡힌 채 두 손으로 돌리면 이로 가요"""
    out = {}
    zs_sk = math.pi * K.SKEWER_D ** 3 / 32
    out["손잡이 꼬치 휨(구멍 입구까지)"] = (HAND * (Z_HAND - Z_BOSS) / zs_sk, 35.0)
    # 손잡이 기둥: 막대째 눕혀 뽑으니 기둥은 층이 가로지르는 쪽(층 사이 굽힘). 뿌리 단면에 걸리는 굽힘 = 손 힘 곱하기 (손가락 높이 − 막대 윗면)
    ring_z = math.pi * (2 * BOSS_R) ** 4 / 64 * (1 - (K.FIT_D / (2 * BOSS_R)) ** 4) / BOSS_R
    out["손잡이 기둥 뿌리(층 사이)"] = (HAND * (Z_HAND - Z_AR[1]) / ring_z, 10.0)
    # 손잡이 막대: 반쪽마다 제 손 하나(지렛대 팔). 이 바깥 뿌리와 맞춤 구멍 자리(구멍만큼 좁음)
    t_ar = Z_AR[1] - Z_AR[0]
    arm_z = t_ar * ARM_W ** 2 / 6
    arm_zh = t_ar * (ARM_W ** 3 - K.FIT_D ** 3) / (6 * ARM_W)
    out["손잡이 막대 뿌리(막대 결 방향)"] = (HAND * (HR - RA) / arm_z, 15.0)
    out["손잡이 막대 맞춤 구멍 자리"] = (HAND * (HR - AL_R) / arm_zh, 15.0)
    out["손잡이 막대가 멈춤 턱에 닿은 자리"] = (HAND * (HR - R_SC) / arm_zh, 15.0)
    F_s = T_MAX / R_SC
    zst, a_st = stop_root_modulus()
    out["받침틀 멈춤 턱 뿌리(층 사이)"] = (F_s * (Z_SC - Z_FRB[1]) / zst, 10.0)
    b = min(Z_PN[1], Z_RK[1]) - max(Z_PN[0], Z_RK[0])
    F_tip = T_MAX / RA
    h_g, t_g = RA - RF, tooth_root_thickness(True)
    out["피니언 이뿌리(랙이 붙잡힘)"] = (6 * F_tip * h_g / (b * t_g ** 2), 15.0)
    h_r, t_r = V_ROOT - V_TIP, tooth_root_thickness(False)
    out["랙 이뿌리(랙이 붙잡힘)"] = (6 * F_tip * h_r / (b * t_r ** 2), 15.0)
    sh, where, R = post_stress()
    out["받침틀 고정 굴대(층 사이)"] = (sh, 10.0)
    out["피니언 구멍 눌림"] = (R / (POST_D * (Z_POST[1] - Z_PN[0])), 15.0)
    return out, dict(T=T_MAX, F_tip=F_tip, F_s=F_s, R=R, tg=t_g, tr=t_r, b=b, where=where, n=len(hand_cases()))


# ═════════════════ 자리(입체) ═════════════════
def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in GUIDE_H:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


def pin_solid(p):
    return _sk(*p, SK_G[1], SK_G[2])


def align_solids(phi=0.0):
    """맞춤 꼬치 둘(손잡이 꼬치 50 mm 를 잠깐 씀): 손잡이 막대(각 phi)의 맞춤 구멍에 꽂아 끝이 받침틀 다리 앞면(z 4.5)에 닿게"""
    return [_sk(*p, Z_FRB[1], Z_FRB[1] + SK_HAN[0]) for p in align_xy(phi)]


def align_xy(phi=0.0):
    a = phi * DEG
    return [(AX[0] + sx * AL_R * math.cos(a), AX[1] + sx * AL_R * math.sin(a)) for sx in (-1, 1)]


def ring_solids():
    return [_ring(*K.hole(h), Z_RING[0]) for h in RING_AT]


def statics():
    s = [(f"{h} 꼬치", pin_solid(p)) for h, p in zip(GUIDE_H, GP)]
    s += [(f"{h} 고리", _ring(*K.hole(h), Z_RING[0])) for h in RING_AT]
    s += [(f"{h} 롤러", roller_solid(p)) for h, p in zip(GUIDE_H, GP)]
    s += [("받침틀", frame_asm()), ("다리", bridge_asm()), ("뒤판", board_solid()), ("바닥판", base_solid())]
    return s


def movers(st):
    phi = st["phi"]
    out = []
    if st.get("best"):                               # 기운 랙: 피니언 각을 그 랙과 안 겹치는 범위의 한가운데로
        w = free_window(st["bside"], st["bs"], st.get("pt", 0.0), st.get("pax", "x"), st.get("rt", 0.0))
        if w is not None:
            phi = phi_of(st["bside"], st["bs"]) + (w[0] + w[1]) / 2
    out.append(("피니언 + 손잡이 막대 + 손잡이 꼬치", pinion_solid(phi, 0.0, 0.0, st.get("pt", 0.0), st.get("pax", "x"), st.get("pdz", 0.0), True)))
    for side, nm in ((1, "오른쪽 랙"), (-1, "왼쪽 랙")):
        if st.get("only") in (None, side) and not st.get("no_rack"):
            s = st["bs"] if st.get("best") else (st["sR"] if side == 1 else st["sL"])
            rt = st.get("rt", 0.0) if st.get("best") else 0.0
            out.append((nm, rack_solid(side, s, 0.0, st.get("rdz", 0.0), rt)))
    return out


def sample_states():
    rec, blocked = swing_rec()
    sts = [dict(phi=p, sR=sr, sL=sl, tag="돌리는 중") for p, sr, sl, b in rec[::24]]
    smax = max(abs(sr) for _, sr, _, b in rec if not b)
    sts += [dict(phi=p, sR=sr, sL=sl, tag="멈춤에 걸림") for p, sr, sl, b in rec if not b and abs(sr) >= smax - 0.6][::4]
    near = {}
    for tgt in (-30.0, 0.0, 30.0):
        near[tgt] = min(rec, key=lambda r: abs(r[0] - tgt))
    for tgt, (p, sr, sl, _) in near.items():
        for pdz in (-0.4, Z_BR[0] - Z_PN[1]):
            for rdz in (-(Z_RK[0] - Z_PAD[1]), Z_BR[0] - Z_RK[1]):
                sts.append(dict(phi=p, sR=sr, sL=sl, pdz=pdz, rdz=rdz, tag="앞뒤 놀음 끝"))
        for ax in ("x", "y"):
            for sg in (-1, 1):
                sts.append(dict(phi=p, sR=sr, sL=sl, pt=sg * TILT, pax=ax, no_rack=True, tag="굴대 기움"))
        for side in (1, -1):
            for rt in (-RTILT_SLOT, RTILT_SLOT):
                sts.append(dict(phi=p, sR=sr, sL=sl, rt=rt, best=True, bside=side, bs=(sr if side == 1 else sl), only=side, tag="랙 기움"))
    return sts


@lru_cache(None)
def overlaps():
    st = statics()
    worst, bad, n = 0.0, [], 0
    states = sample_states()
    for s in states:
        mv = movers(s)
        lab = f"{s['tag']}, 각 {s['phi']:.1f}"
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


# ═════════════════ 손가락 자리(손잡이 꼬치 끝 15 mm 를 지름 16 mm 원통으로) ═════════════════
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0


def finger_solids(phi):
    return [_cyl(FING_D / 2, SK_HAN[2] - FING_L, SK_HAN[2], x, y, 48) for x, y in peg_xy(phi)]


@lru_cache(None)
def finger_gap():
    """손가락 원통(두 손잡이 꼬치 끝)과 다른 모든 것(피니언·두 랙·받침틀·다리·꼬치·고리·뒤판·바닥판)의 가장 가까운 거리, 손잡이 막대 각 멈춤에서 멈춤까지 13곳"""
    best, where = 1e9, None
    ps = lever_stop_range()[1]
    for phi in np.linspace(-ps, ps, 13):
        r = _rec_at(float(phi))
        fs = finger_solids(float(phi))
        others = [("피니언", pinion_solid(float(phi))), ("오른쪽 랙", rack_solid(1, r[1])), ("왼쪽 랙", rack_solid(-1, r[2]))] + statics()
        for f in fs:
            for nm, m in others:
                d = f.min_gap(m, 30.0)
                if d < best:
                    best, where = d, (nm, float(phi))
    return best, where


# ═════════════════ 조립 순서(입체 경로) ═════════════════
def assembly_seq():
    """(이름, 입체들, 미는 방향, 거리, 빼기?) — 빼기는 이미 끼운 것에서 앞으로 뽑아냄"""
    al = align_solids()
    return [
        (f"안내 꼬치 넷({'·'.join(GUIDE_H)})을 앞에서 꽂음", [pin_solid(p) for p in GP], (0, 0, 1), 40.0, False),
        ("받침틀을 네 꼬치에 끼워 뒤판에 붙임", [frame_asm()], (0, 0, 1), 40.0, False),
        ("롤러를 네 꼬치에 끼움", [roller_solid(p) for p in GP], (0, 0, 1), 40.0, False),
        ("피니언 구멍을 고정 굴대에 앞에서 끼움(손잡이 막대 가로)", [pinion_solid(0.0)], (0, 0, 1), 40.0, False),
        ("맞춤 꼬치 둘을 손잡이 막대의 맞춤 구멍에 꽂아 받침틀까지", al, (0, 0, 1), 40.0, False),
        ("두 랙의 가운데 구멍을 맞춤 꼬치에, 홈을 롤러에 씌워 뒤로 밀어 피니언과 맞물림", [rack_solid(1, 0.0), rack_solid(-1, 0.0)], (0, 0, 1), 40.0, False),
        ("맞춤 꼬치 둘을 앞으로 뽑음", al, (0, 0, 1), 52.0, True),
        ("손잡이 꼬치 둘을 손잡이 기둥 구멍에", peg_solids(0.0), (0, 0, 1), 40.0, False),
        ("다리를 네 꼬치에 끼움", [bridge_asm()], (0, 0, 1), 40.0, False),
        ("네 꼬치 끝에 고리", ring_solids(), (0, 0, 1), 10.0, False),
    ]


@lru_cache(None)
def assembly_paths():
    placed = [board_solid(), base_solid()]
    out = []
    for name, sols, d, dist, rem in assembly_seq():
        if rem:
            placed = [p for p in placed if all(p is not x for x in sols)]
        worst = 0.0
        k = 0.0
        while k <= dist + 1e-9:
            for s_ in sols:
                m = s_.translate((d[0] * k, d[1] * k, d[2] * k))
                for p in placed:
                    worst = max(worst, vol(m ^ p))
            k += 2.0
        out.append((name, worst))
        if not rem:
            placed += sols
    return out


@lru_cache(None)
def misplace_check():
    """랙을 한 이 어긋나게 끼울 수 없는지(실제 입체): ① 손잡이 막대가 가로일 때 맞춤 꼬치를 꽂으면 랙은 가운데 자리에서만 들어가고(겹침 0),
    이 간격 하나 위·아래에 두면 꼬치에 막힘. ② 손잡이 막대를 이 하나(20도) 돌려 놓고 꼬치를 꽂으면 랙이 갈 수 있는 어느 자리에서도 꼬치에 막힘"""
    al = align_solids(0.0)
    ok_v = max(vol(rack_solid(side, 0.0) ^ a) for side in (1, -1) for a in al)
    ok_v = max(ok_v, max(vol(pinion_solid(0.0) ^ a) + vol(frame_asm() ^ a) for a in al))
    bad_v = min(vol(rack_solid(side, sg * PC) ^ al[0 if side < 0 else 1]) for side in (1, -1) for sg in (1, -1))
    lim = STOP - ROLL_PLAY
    off_v = 1e9
    for sg in (1, -1):
        a2 = align_solids(sg * 360.0 / Z_P)
        for side in (1, -1):
            for s_ in np.arange(-lim, lim + 1e-9, 0.5):
                off_v = min(off_v, vol(rack_solid(side, float(s_)) ^ a2[0 if side < 0 else 1]))
    return ok_v, bad_v, off_v


# ═════════════════ 펌프 통 안의 피스톤 ═════════════════
@lru_cache(None)
def piston_asm(side):
    """랙에서 피스톤 막대와 피스톤만(몸통 아래)"""
    pl = rack_plan_g(side).intersection(box(-60, -400, 60, AX[1] - BH + 0.05))
    return K.prism(pl, *Z_RK)


@lru_cache(None)
def chan_walls_asm():
    return K.prism(chan_walls_plan(), *Z_CHW)


@lru_cache(None)
def piston_stats():
    """피스톤과 펌프 통 벽·바닥 사이 가장 짧은 거리와 겹침, 피스톤이 통 밖으로 나가는지.
    랙 자리 −STOP~+STOP 를 끝까지, 옆으로 놀음(랙 0.4 + 받침틀·꼬치 0.3)·앞뒤 놀음·안내 선 둘레 기움까지 넣어 잼"""
    cw = chan_walls_asm()
    worst_ov, min_gap, where = 0.0, 1e9, None
    for side in (1, -1):
        for s in (-STOP, -6.0, 0.0, 6.0, STOP):
            for dv, dz, tl in ((0.0, 0.0, 0.0), (RPLAY + 0.3, 0.0, 0.0), (-(RPLAY + 0.3), 0.0, 0.0), (0.0, -(Z_RK[0] - Z_PAD[1]), 0.0),
                               (0.0, Z_BR[0] - Z_RK[1], 0.0), (0.0, 0.0, RTILT_SLOT), (0.0, 0.0, -RTILT_SLOT)):
                p = piston_asm(side)
                if tl:
                    zc = (Z_RK[0] + Z_RK[1]) / 2
                    p = p.translate((-side * V_G, 0.0, -zc)).rotate((0.0, tl, 0.0)).translate((side * V_G, 0.0, zc))
                p = p.translate((side * dv, s, dz))
                worst_ov = max(worst_ov, vol(p ^ cw))
                g = p.min_gap(cw, 20.0)
                if g < min_gap:
                    min_gap, where = g, (side, s, dv, dz, tl)
    top = AX[1] + STOP + ROLL_PLAY - BH - ROD                   # 가장 높이 올라간 피스톤 윗면
    bot = AX[1] - STOP - ROLL_PLAY - BH - ROD - LP              # 가장 낮은 피스톤 아랫면
    return worst_ov, min_gap, where, top, bot


@lru_cache(None)
def pair_windows():
    """두 랙이 한 피니언 각에서 반대로 같은 거리에 동시에 물리는지(실제 입체): 피니언 각 phi 에서 오른쪽 랙은 위로 피치 반지름 곱 phi, 왼쪽 랙은 같은 만큼 아래로 둔
    입체로 각각 안 겹치는 피니언 각 범위를 잼. 두 범위가 모두 이상 각(0)을 품고, 둘이 겹치는 범위가 이 사이 틈 몫이면 같이 물려요"""
    out, worst = [], 99.0
    for phi in (-30.0, -20.0, -10.0, 0.0, 10.0, 20.0, 30.0):
        sR, sL = s_ideal(1, phi), s_ideal(-1, phi)
        wR, wL = free_window(1, sR), free_window(-1, sL)
        if wR is None or wL is None:
            return None, 0.0
        lo, hi = max(wR[0], wL[0]), min(wR[1], wL[1])
        inc = wR[0] <= 1e-9 <= wR[1] and wL[0] <= 1e-9 <= wL[1]
        out.append((phi, sR, sL, wR, wL, hi - lo, inc))
        worst = min(worst, hi - lo if inc else -1.0)
    return out, worst


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="가운데에 이(톱니의 이빨)가 18개 있는 작은 톱니바퀴(피니언)가 있고, 그 양옆에 이가 한 줄로 난 곧은 막대(랙) 둘이 세로로 서서 물려 있어요. "
              "피니언에는 긴 손잡이 막대가 한 몸으로 붙어 있어서, 손잡이 막대를 시소처럼 이리저리 흔들면 피니언이 번갈아 돌아요. "
              "피니언이 돌면 오른쪽 랙이 올라갈 때 왼쪽 랙은 꼭 같은 거리만큼 내려가고, 반대로 돌면 반대가 돼요. "
              "랙 아래에는 피스톤(공기를 미는 마개)이 달려 있어서 두 피스톤이 펌프 통 안에서 번갈아 오르내려요. 하나가 쉬는 동안 다른 하나가 일하니 펌프질이 끊기지 않아요. "
              f"이런 장치는 공기 펌프에 쓰여요. 손잡이 끝을 {M_LEVER / RP:.1f} mm 움직이면 랙은 1 mm 움직여요(손잡이 끝이 피니언의 이가 물리는 원 반지름의 {M_LEVER / RP:.1f}배 먼 곳이라서요). "
              "손잡이 막대는 가운데에서 위아래로 한쪽 30도씩 흔들려요. 30도에서 막대가 받침틀의 멈춤 턱에 닿아 멈추고, 그동안 랙은 약 10 mm 씩 오가요. "
              "랙에는 긴 홈 둘이 있고 홈마다 롤러(꼬치에 꿰어 굴러 도는 작은 굴림통)가 들어 있어서 랙은 위아래로 곧게만 가요. "
              "맞물린 톱니는 랙을 위아래로 밀면서 옆으로도 조금 밀어요. 홈이 꼬치에 바로 닿아 문질리면 그 힘 때문에 뻑뻑해지지만, 롤러가 굴러 주면 훨씬 가벼워요. "
              "펌프 통은 흉내만 냈어요(앞이 뚫린 사각 통이라 피스톤이 오르내리는 것이 보여요). 공기는 없어요. "
              f"이와 이 사이에는 {BACKLASH:g} mm(종이 열 장 남짓) 두께의 틈을 일부러 두었어요. 틈이 없으면 출력한 부품의 작은 오차 때문에 이가 끼어서 안 돌아요. "
              "그 대신 손잡이 막대를 반대로 흔들기 시작할 때 처음 3도쯤(손잡이 끝에서 3~4 mm)은 랙이 안 움직이고 헛돌아요. 이 헛돎은 고장이 아니라 일부러 둔 틈이에요.",
    steps=[
        "꼬치 자르기 표대로 잘라요. 45 mm 4개, 50 mm 2개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 똑바로 세워요.",
        "H5, N5, H13, N13 구멍에 45 mm 꼬치를 앞에서 꽂아 뒤로 2 mm 나오게 해요. 그러면 꼬치는 뒤판 앞으로 37 mm 나와요. 랙을 곧게 안내하는 꼬치예요.",
        "받침틀(가운데에 굴대(축 노릇을 하는 기둥)가 서 있고 아래에 앞이 뚫린 통 둘이 달린 판)을 네 꼬치에 끼워 뒤판까지 밀어요. 아래 끝이 바닥판에 닿아요. 굴대는 K9 자리에 와요. K9 에는 꼬치를 꽂지 않아요.",
        "롤러 네 개를 네 꼬치에 하나씩 끼워 받침틀까지 밀어요. 손가락으로 돌려 잘 도는지 봐요.",
        "피니언 가운데 구멍을 굴대에 끼워 끝까지 밀어요. 손잡이 막대를 가로로 눕히고, 막대 위의 작은 맞춤 구멍 둘에 50 mm 꼬치를 하나씩 꽂아 받침틀에 닿게 해요.",
        "두 랙의 가운데 작은 구멍을 맞춤 꼬치에 끼우면서 긴 홈을 롤러에 씌워 뒤로 밀어요. 랙이 맞춤 꼬치에 걸려 안 들어가면 손잡이 막대가 가로인지 봐요. 피스톤이 통 안에 들어가요.",
        "맞춤 꼬치 둘을 앞으로 빼내, 손잡이 막대 양 끝의 구멍(둥근 기둥 속)에 하나씩 끝까지 꽂아요. 이제 이 꼬치가 손잡이예요.",
        "다리(H 모양 판)를 네 꼬치에 앞에서 끼워 밀고, 네 꼬치 앞 끝에 얇은 고리를 1개씩 끼워요. 다리가 롤러와 랙, 피니언이 앞으로 빠지지 않게 막아요.",
        "손잡이 꼬치의 앞 끝에서 15 mm 쯤 되는 곳을 두 손으로 하나씩 잡고 한 손잡이를 올리고 다른 손잡이를 내려 보세요. 올린 쪽 랙은 올라가고 반대쪽 랙은 내려가요. 막대가 멈춤 턱에 닿으면 반대로 흔들어요.",
    ],
    ask=["손잡이를 올렸다 내렸다 해 보세요. 오른쪽 랙이 올라가면 왼쪽 랙은 어떻게 움직이나요? 두 피스톤이 번갈아 움직이면 펌프질이 왜 끊기지 않을까요?",
         "손잡이 끝을 3 mm 쯤 움직이면 랙은 얼마나 움직일까요? 손잡이를 흔드는 방향을 바꿀 때 처음에 헛도는 까닭은 무엇일까요? 홈이 꼬치에 바로 닿고 롤러가 없으면 어떻게 될까요?"],
    simplify=[],
    note="피니언은 손잡이 막대 뒷면을 바닥에 놓고 이가 있는 쪽이 위로 서게, 받침틀은 뒤판에 닿는 면을 바닥에 놓고 굴대와 통 벽이 위로 서게, 롤러는 세워서, "
         "랙 둘·다리는 납작하게 눕혀 뽑아요(모두 받침 없음). 왼쪽 랙은 오른쪽 랙의 거울이라 출력용 파일이 따로 있어요. 채움(속을 채우는 비율) 20퍼센트 이상, 벽 3겹(바깥 테두리를 세 번 찍는 두께)으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. 롤러는 꼬치 위에서 손가락으로 가볍게 돌아야 하고, 피니언은 굴대 위에서 가볍게 돌아야 해요.",
)
GUIDE["simplify"] = [
    f"피니언은 이 {Z_P}개, 랙은 이 {Z_R}개 둘, 모듈(이 크기의 기준) {M:g} mm, 손잡이 막대 반길이 {M_LEVER:g} mm 로 모델과 같게 했어요. "
    f"손잡이 막대가 30도 흔들리면 랙이 {M_STROKE:.1f} mm 가요(모델과 같아요).",
    f"모델은 랙 등받이 롤러(랙 뒤를 받치는 롤러) 넷이 랙을 받쳐요. 여기서는 랙 몸통에 긴 홈 둘을 뚫고, 안내 꼬치 네 개({', '.join(GUIDE_H)})에 끼운 롤러가 홈 속에서 구르게 했어요. "
    f"롤러를 둘로 줄이거나 받침틀에 붙은 미끄럼 레일로 바꾸면 이가 옆으로 미는 힘 때문에 뻑뻑해져 걸려 멈추기 쉬워서 넷을 그대로 두었어요. "
    f"홈은 롤러가 안 닿을 만큼 넉넉해서 랙 몸통이 모델의 {M_RACK_LEN:.0f} mm 보다 긴 {2 * BH:.0f} mm 예요(이는 모델과 같이 13개).",
    f"모델엔 멈춤이 없어요. 여기서는 받침틀에 멈춤 턱 둘을 달아 손잡이 막대가 모델의 흔들림 {M_SWING:g}도에서 턱에 닿게 했어요. 그래서 두 손으로 세게 밀어도 힘이 톱니나 롤러에 걸리지 않아요.",
    "모델의 손잡이 막대는 양 끝에 공 모양 손잡이가 달린 막대예요. 여기서는 피니언 뒤쪽에 한 몸으로 붙인 막대 끝에 꼬치 손잡이 구멍을 달고 50 mm 꼬치를 꽂아 두 손으로 잡게 했어요. "
    "막대는 모델처럼 피니언과 랙 뒤에 있어요. 막대 위의 맞춤 구멍 둘과 랙 가운데 구멍은 조립할 때 랙을 이 한 칸 어긋나게 끼우지 않게 하려는 거예요.",
    "모델의 펌프 통은 유리 통에 뚜껑이 있어요. 여기서는 받침틀과 한 몸인 앞이 뚫린 사각 통(바닥과 양옆 벽)이에요. 피스톤은 랙 아래 끝의 네모난 마개이고, "
    "원통 모양이 아니라 사각이에요(납작하게 뽑아야 받침이 없어요). 뚜껑과 공기는 없어요.",
    f"출력 오차와 꼬치 헐거움에도 이가 끼지 않게 이 사이에 틈을 {BACKLASH:g} mm 두고, 피니언 이끝(이의 맨 윗부분)을 조금 낮추고 이뿌리(이의 밑부분)를 깊게 팠어요. 그 대신 방향을 바꿀 때 약 3도 헛돌아요.",
    "굴대가 선 받침틀과, 앞에서 막아 주는 다리를 새로 달았어요. 다리는 네 꼬치를 H 모양으로 이어 롤러와 랙, 피니언이 앞으로 빠지지 않게 막고, 네 꼬치 끝의 얇은 고리가 다리를 잡아요.",
]


# ═════════════════ 그림 ═════════════════
def pinion_plan_at(phi):
    return affinity.translate(affinity.rotate(pinion_full_plan(), phi, origin=(0, 0)), *AX)


BR_FILL, BR_LINE = "#bfdbfe", "#1d4ed8"     # 다리(맨 앞): 파랑
RO_FILL, RO_LINE = "#e2e8f0", "#475569"     # 롤러: 회색
CH_FILL = "#cbd5e1"                         # 펌프 통 벽


def draw():
    C_ = K.D.C
    phi_p = 20.0
    r_ = _rec_at(phi_p)
    sR, sL = r_[1], r_[2]
    pgs = peg_xy(phi_p)
    f = K.Fig(1400, 920)
    f.at(700, 800, 3.6)
    f.text(20, 28, f"{NO:03d} 공기 펌프용 랙과 피니언 조립 — 뒤판 정면도(파란 글자 = 꼬치를 꽂는 구멍)", "h", "start", px=True)
    f.board(cols=("B", "T"), rows=(1, 15))
    f.path(frame_plan(), "none", "#7c2d12", 1.0, 1.0, "4 3")                       # 받침틀(뒤에 숨음)
    f.path(chan_walls_plan(), CH_FILL, "#475569", 1.0, 0.9)                        # 펌프 통 벽
    f.printed(pinion_plan_at(phi_p), 0.95)                                          # 피니언 + 손잡이 막대(랙 뒤)
    f.printed(rack_plan_g(1, sR), 0.92, hatch="hp2")
    f.printed(rack_plan_g(-1, sL), 0.92, hatch="hp2")
    for p in GP:
        f.path(circ(R_ROLL, p), RO_FILL, RO_LINE, 1.0)
    f.path(bridge_plan(), BR_FILL, BR_LINE, 1.2, 0.22)
    for h, p in zip(GUIDE_H, GP):
        f.skewer_end(*p, name=h, dy=(-11 if p[1] < AX[1] else 7))
    for x, y in pgs:
        f.skewer_end(x, y, name="")
    f.arc_arrow(AX[0], AX[1], 30.0, 150, 205)
    f.arc_arrow(AX[0], AX[1], 30.0, -30, 25)
    f.line(V_G + 9, AX[1] + 25, V_G + 9, AX[1] + 40, "arr", False, True)
    f.line(-V_G - 9, AX[1] - 25, -V_G - 9, AX[1] - 40, "arr", False, True)
    xl, xr = -101.0, 101.0
    f.label(-34.0, 150.0, xl, 166, "왼쪽 랙(이 13개)", "end")
    f.label(-26.0, 142.0, xl, 150, "롤러(꼬치에 꿰어 굴러요)", "end")
    f.label(-30.0, 128.0, xl, 134, "긴 홈(롤러가 굴러요)", "end")
    f.label(-15.0, 120.0, xl, 118, "받침틀(뒤에 가려짐, 점선)", "end")
    f.label(-3.0, 100.0, xl, 102, "K9: 고정 굴대(꼬치 없음)", "end")
    f.label(pgs[1][0], pgs[1][1], xl, 86, "손잡이 꼬치(맨 앞)", "end")
    f.label(-30.0, 24.0, xl, 50, "왼쪽 랙의 피스톤(통 안)", "end")
    f.label(-40.5, 30.0, xl, 32, "펌프 통(앞이 뚫린 사각 통)", "end")
    f.label(33.0, 150.0, xr, 166, "오른쪽 랙(이 13개)", "start")
    f.label(30.0, 134.0, xr, 150, "다리(맨 앞, 파랑)", "start")
    f.label(pgs[0][0], pgs[0][1], xr, 134, "손잡이 꼬치(맨 앞)", "start")
    f.label((pgs[0][0] + 12) / 2 + 22, (pgs[0][1] + 100) / 2 + 3, xr, 118, "손잡이 막대(피니언 뒤)", "start")
    f.label(12.0, 108.0, xr, 102, "피니언(이 18개)", "start")
    sp_r = max(getattr(stop_plan(), "geoms", [stop_plan()]), key=lambda g: g.centroid.x).centroid
    f.label(sp_r.x, sp_r.y, xr, 86, "멈춤 턱(받침틀, 막대가 30도에서 닿음)", "start")
    f.label(30.0, 36.0, xr, 60, "오른쪽 랙의 피스톤", "start")
    K.notes(f, 826, [
        "● 주황 빗금 = 출력 부품(랙은 반대 빗금), 회색 원 = 롤러, 파랑 = 맨 앞의 다리, 회색 칸 = 펌프 통, 갈색 점선 = 뒤에 가려진 받침틀. 손잡이 막대는 피니언·랙 뒤에 있어요.",
        f"● 피니언 이 {Z_P}개, 랙 이 {Z_R}개 둘(원본 그대로). 손잡이 막대가 30도 흔들리면 랙이 {M_STROKE:.1f} mm 가고, 막대가 받침틀 멈춤 턱에 닿아 멈춰요(홈 끝은 롤러에 안 닿아요).",
        "● 한 손잡이를 올리면 오른쪽 랙은 올라가고 왼쪽 랙은 같은 만큼 내려가요. 방향을 바꿀 때 처음 3도쯤 헛도는 건 이 사이에 일부러 둔 틈이에요.",
        "● 손잡이 꼬치 끝 15 mm 쪽을 잡고 흔들어요. 막대가 멈춤 턱에 닿으면 반대로 흔들어요. 손잡이 막대 위 작은 구멍 둘은 조립할 때 랙을 맞추는 맞춤 구멍이에요.",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 공기 펌프용 랙과 피니언 조립 그림")

    # ───── 부품 그림 ─────
    g = K.Fig(1200, 940)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 6가지(9개) + 꼬치 자르기 표", "h", "start", px=True)
    g.at(150, 380, 2.5)
    fp = affinity.translate(frame_plan(), 0.0, -AX[1])
    g.printed(fp, 1.0)
    g.path(affinity.translate(chan_walls_plan(), 0.0, -AX[1]), CH_FILL, C_["part_s"], 1.0, 0.95)
    g.path(circ(POST_D / 2, (0.0, 0.0)), "#fde68a", C_["part_s"], 1.2)
    g.path(affinity.translate(stop_plan(), 0.0, -AX[1]), "#fde68a", C_["part_s"], 1.2)   # 멈춤 턱(노랑, 판보다 높이 섬)
    g.text(0, 58, f"받침틀 1개: 가운데 고정 굴대(지름 {POST_D:g}, 높이 {Z_POST[1]:g})", "s")
    g.text(0, 51, f"꼬치 구멍 넷, 멈춤 턱 둘(노랑), 통 둘(벽 높이 {Z_CHW[1] - Z_CHW[0]:.0f})", "s")
    g.at(470, 420, 2.5)
    g.printed(affinity.translate(rack_plan_g(1), -V_G + 0.0, -AX[1]), 1.0, hatch="hp2")
    g.dimension(-12, -BH - ROD - LP - 3, 12, -BH - ROD - LP - 3, "폭 약 19", (0, 14))
    g.text(0, BH + 11, "오른쪽 랙 1개(이가 왼쪽을 봐요)", "s")
    g.text(0, BH + 4, f"이 {Z_R}개, 이 간격 {PC:.2f}, 두께 {Z_RK[1] - Z_RK[0]:g}, 가운데 맞춤 구멍", "s")
    g.text(0, -BH - ROD - LP - 20, "왼쪽 랙은 거울(이가 오른쪽을 봐요)", "s")
    g.at(850, 280, 2.2)
    g.printed(pinion_full_plan(), 1.0)
    g.path(circ(BORE_D / 2, (0.0, 0.0)), "#ffffff", C_["part_s"], 1.2)
    for sx in (-1, 1):
        g.path(circ(K.FIT_D / 2, (sx * HR, 0.0)), "#ffffff", C_["part_s"], 1.2)
        g.path(circ(K.FIT_D / 2, (sx * AL_R, 0.0)), "#ffffff", C_["part_s"], 1.2)
    g.dimension(0, -RA - 5, RA, -RA - 5, f"이끝 반지름 {RA:.1f}", (0, 14))
    g.text(0, 38, f"피니언 + 손잡이 막대 1개: 이 {Z_P}개, 가운데 굴대 구멍 {BORE_D:g}, 손잡이 구멍 둘(가운데에서 {HR:g})", "s")
    g.text(0, 31, f"막대 위 작은 맞춤 구멍 둘(가운데에서 {AL_R:g}, 조립할 때만 써요)", "s")
    g.at(700, 760, 4.6)
    g.printed(circ(R_ROLL).difference(circ(K.TURN_D / 2)), 1.0)
    g.text(0, R_ROLL + 9, "롤러 4개", "s")
    g.text(0, R_ROLL + 5, f"지름 {2 * R_ROLL:g}, 길이 {Z_ROLL[1] - Z_ROLL[0]:g}", "s")
    g.at(1000, 760, 3.0)
    bp = affinity.translate(bridge_plan(), 0.0, -AX[1])
    g.printed(bp, 1.0)
    g.text(0, 52, f"다리 1개(두께 {Z_BR[1] - Z_BR[0]:g}, H 모양)", "s")
    y0 = 800
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, [f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 (공용 부품 000-ring2)."])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 공기 펌프용 랙과 피니언 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    base = [("뒤판", K.BOARD_T, "board")]
    fr0, br0 = frame_plan(), bridge_plan()
    ro0 = [circ(R_ROLL, p) for p in GP]
    pn0 = pinion_plan_at(0.0)
    rkR, rkL = rack_plan_g(1, 0.0), rack_plan_g(-1, 0.0)
    pg0 = [circ(K.SKEWER_D / 2 + 0.4, p) for p in peg_xy(0.0)]
    pin_stack = [("받침틀", Z_PAD[1], "old"), ("", Z_ROLL[0] - Z_PAD[1], "gap"), ("롤러", Z_ROLL[1] - Z_ROLL[0], "old"),
                 ("", Z_BR[0] - Z_ROLL[1], "gap"), ("다리", Z_BR[1] - Z_BR[0], "new"), ("", Z_RING[0] - Z_BR[1], "gap")]
    al0 = [circ(K.SKEWER_D / 2 + 0.4, p) for p in align_xy(0.0)]
    steps = [
        dict(cap="꼬치를 잘라요: 45 mm 4개, 50 mm 2개. 무대는 똑바로 세워요."),
        dict(cap=f"{GUIDE_H[0]}, {GUIDE_H[1]}, {GUIDE_H[2]}, {GUIDE_H[3]} 에 45 mm 꼬치를 앞에서 꽂아 뒤로 2 mm 나오게 해요.", sk=list(GUIDE_H)),
        dict(cap="받침틀을 네 꼬치에 끼워 뒤판까지 밀어요. 가운데에 선 굴대가 K9 자리예요.", new=[fr0], sk_old=list(GUIDE_H)),
        dict(cap="롤러 네 개를 네 꼬치에 하나씩 끼워 받침틀까지 밀어요.", new=ro0, old=[fr0], sk_old=list(GUIDE_H)),
        dict(cap="피니언을 굴대에 끼우고 막대를 가로로. 맞춤 구멍 둘에 50 mm 꼬치를 꽂아요(주황 점).", new=[pn0] + al0, old=[fr0] + ro0, sk_old=list(GUIDE_H)),
        dict(cap="두 랙의 가운데 구멍을 맞춤 꼬치에 끼우며 홈을 롤러에 씌워 밀어요.", new=[rkR, rkL], old=[fr0, pn0] + ro0 + al0, sk_old=list(GUIDE_H)),
        dict(cap="맞춤 꼬치 둘을 뽑아 손잡이 막대 양 끝 구멍에 끝까지 꽂아요(주황 점).", new=pg0, old=[fr0, pn0, rkR, rkL] + ro0, sk_old=list(GUIDE_H)),
        dict(cap="다리를 네 꼬치에 끼워 밀고, 네 꼬치 끝에 얇은 고리 1개씩.", new=[br0], old=[fr0, pn0, rkR, rkL] + ro0 + pg0, sk_old=list(GUIDE_H),
             stack=base + pin_stack + [("고리", 2, "ring")], stack_title=f"{GUIDE_H[0]} 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="한 손잡이를 올리면 오른쪽 랙이 올라가고 왼쪽 랙은 내려가요. 번갈아 흔들어요.", old=[fr0, pn0, rkR, rkL, br0] + pg0 + ro0, sk_old=list(GUIDE_H),
             spin=[(AX[0], AX[1], 30.0, 150, 205), (AX[0], AX[1], 30.0, -30, 25)],
             arrows=[(V_G + 9, AX[1] + 25, V_G + 9, AX[1] + 40), (-V_G - 9, AX[1] - 25, -V_G - 9, AX[1] - 40)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 공기 펌프용 랙과 피니언 — 만드는 순서", steps,
                        cols=("B", "T"), rows=(1, 15), per_row=3, pw=360,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def _short_side(g):
    """덩어리마다 가장 작게 감싸는 직사각형의 짧은 변(구멍 없는 덩어리의 두께)"""
    out = []
    for p in getattr(g, "geoms", [g]):
        c = list(p.minimum_rotated_rectangle.exterior.coords)
        out.append(min(math.dist(c[0], c[1]), math.dist(c[1], c[2])))
    return min(out)


def mesh_cover(s):
    """랙이 s 만큼 비켰을 때 맨 끝 이의 바깥 끝이 피니언 이끝 지름(±RA) 구간을 넘어 남는 길이(mm)"""
    ext = (Z_R // 2) * PC + PC / 2          # 맨 끝 이의 바깥 끝(가운데에서)
    return ext - abs(s) - RA


def check():
    rows = []
    # 1 자리
    names = [K.name_of(*p) for p in GP] + [K.name_of(*AX)]
    ok1 = (all(names) and GP[0][0] == GP[2][0] == -V_G and GP[1][0] == GP[3][0] == V_G and GP[0][1] == GP[1][1] == AX[1] - D_G
           and GP[2][1] == GP[3][1] == AX[1] + D_G and AX[0] == 0 and AX_H not in GUIDE_H and set(RING_AT) <= set(GUIDE_H))
    rows.append(K.row(f"꼬치·굴대 자리가 모두 뒤판 구멍 위(안내 꼬치 {', '.join(GUIDE_H)}, 굴대 {AX_H} 는 꼬치 없음)", ok1,
                      f"안내 꼬치 " + ", ".join(f"{h}({p[0]:g}, {p[1]:g})" for h, p in zip(GUIDE_H, GP)) + f", 피니언 굴대 {AX_H}({AX[0]:g}, {AX[1]:g}). "
                      f"랙 이 줄은 굴대에서 옆으로 {RP:g}, 안내 꼬치 줄은 {V_G:g}, 롤러는 굴대 높이에서 위·아래로 {D_G:g}. 모델 굴대 높이 2.0 곱하기 50 = {2.0 * K.UNIT:g} 그대로"))
    # 2 원본
    ok2 = (Z_P == M_ZP and Z_R == M_ZR and abs(M - M_MOD) < 1e-9 and abs(RP - M_RP) < 1e-9 and abs(RP * M_SWING * DEG - M_STROKE) < 1e-9
           and abs(HR - M_LEVER) < 1e-9 and abs(HR / RP - 3.2) < 0.01)
    rows.append(K.row("원본 그대로: 피니언 이 18개·랙 이 13개 둘·모듈 2.25 mm·피치 반지름 20.25 mm·손잡이 막대 반길이 65 mm, 손잡이 30도 흔들림에 랙 10.6 mm", ok2,
                      f"피니언 이 {Z_P}개(원본 {M_ZP}), 랙 이 {Z_R}개(원본 {M_ZR}), 모듈 {M:g}(원본 {M_MOD:g}), 피치 반지름 {RP:g}(원본 {M_RP:g}), 이 간격 {PC:.2f}. "
                      f"손잡이 30도에서 랙 {RP * M_SWING * DEG:.2f} mm(원본 {M_STROKE:.2f}), 손잡이 끝 움직임 대 랙 움직임 = {HR / RP:.2f} 대 1(원본 3.2 대 1). "
                      f"원본 랙 길이 {M_RACK_LEN:.0f}, 여기서 랙 몸통 {2 * BH:g}(롤러 홈을 넣느라 늘림, 이는 13개 그대로)"))
    # 3 이 모양
    tip_g = K.CM.tip_thickness(Z_P, M, s=math.pi * M / 2 - BL_P, ra=RA)
    tip_r = T_P - 2 * ADD_R * TAN20
    root_g, root_r = tooth_root_thickness(True), tooth_root_thickness(False)
    rows.append(K.row("이 모양: 이끝 두께 1.2 mm 이상(피니언·랙), 이뿌리 두께 3 mm 이상, 이 사이 틈, 피니언 이끝과 랙 이뿌리 사이 1 mm 이상", min(tip_g, tip_r) >= 1.2 and min(root_g, root_r) >= 3.0 and V_ROOT - RA >= 0.95,
                      f"피니언 이끝 {tip_g:.2f}, 랙 이끝 {tip_r:.2f}, 이뿌리 쪽 두께 피니언 {root_g:.1f}·랙 {root_r:.1f}. 피니언 이는 피치원에서 {BL_P:g}, 랙 이는 피치선에서 {BL_R:g} mm 얇게 깎아 "
                      f"이 사이 틈이 합쳐 {BACKLASH:g} mm. 피니언 이끝 반지름 {RA:.2f}, 랙 이뿌리 선 {V_ROOT:.2f}(틈 {V_ROOT - RA:.2f}), 피니언 이뿌리 반지름 {RF:.2f}, 랙 이끝 {V_TIP:.2f}"))
    # 4 맞물림 입체 겹침
    res, npos = mesh_overlap()
    worst = max(v for _, v in res)
    rows.append(K.row(f"피니언·랙 입체 겹침: 랙을 한 피치({PC:.2f} mm)만큼 {MESH_STEP:g} mm 씩({npos}곳) 옮기며 맞물려 돌려 보아 겹친 부피 0.01 세제곱 mm 이하(두 랙 따로)", worst <= 0.01,
                      "실제 입체끼리 겹친 부피의 최댓값: " + "; ".join(f"{nm} {v:.4f}" for nm, v in res)
                      + f". 랙 놀음 {RPLAY:g}(홈 틈 {SLOT_GAP:g} + 롤러 구멍 틈 {ROLL_PLAY:g}), 피니언 축 놀음 {PIN_PLAY:g}, 피니언이 굴대 위에서 기울 때 앞면에서 축이 {mesh_plane_play():.2f} 더 벗어남. "
                      "맞물리는 몸은 이 부분만 떼어 잼(손잡이 막대는 랙과 같은 층에 없어 겹침이 같고, 막대와 랙은 아래 입체 움직임 검사에서 따로 잼)"))
    tw, twh, tnone, tn = tilt_windows()
    ok4b = tnone == 0 and tw * DEG * RP >= FREE_NEED
    rows.append(K.row(f"기운 자세에서도 이가 끼지 않음: 피니언·랙이 가장 기울어도 이 사이 틈이 피치원 위 {FREE_NEED:g} mm 이상 남음(출력 오차 이 옆면 둘)", ok4b,
                      f"피니언 기움 {TILT:.2f}도(굴대 구멍 틈 {BORE_D - POST_D:g} 나누기 굴대에 걸친 길이 {Z_POST[1] - Z_PN[0]:.1f}, x·y 축 둘레 양쪽), 랙 기움 {RTILT:.2f}도(홈 틈 {RTILT_SLOT:.2f} + 롤러 {RTILT_ROLL:.2f}, 안내 꼬치 줄 둘레 양쪽·안 기움), "
                      f"랙 높이 가운데·안쪽으로 {RPLAY:g} 를 섞은 {tn}가지 자세(두 랙 따로)에서 랙을 한 피치 안 여러 곳에 두고 피니언을 돌려 입체가 전혀 안 겹치는 각의 범위를 0.03도까지 찾았어요. "
                      f"범위의 두 끝이 이가 힘을 전하는 옆면에 붙은 자리(앞으로·거꾸로)이고, 그 사이가 남은 틈이에요. 가장 좁은 범위 {tw:.2f}도 = 피치원 위 {tw * DEG * RP:.2f} mm"
                      f"({'오른쪽' if twh[0] > 0 else '왼쪽'} 랙, {twh[1]} 축 둘레 {'+' if twh[2] > 0 else '−'} 기움, 랙 기움 {twh[3]:.2f}도, 랙 높이 {twh[4]:g}, 랙 자리 {twh[5]:.2f}). "
                      f"안 기울 때는 {idle_stats()[0.0][0]:.2f}도. 겹치지 않는 각이 없던 자세 {tnone}곳"))
    # 5 헛도는 각
    ist = idle_stats()
    lo = min(v[0] for v in ist.values())
    hi = max(v[1] for v in ist.values())
    nom = ist[0.0]
    rows.append(K.row("이 사이 틈 때문에 헛도는 각: 랙을 잡아 두고 피니언이 놀 수 있는 각이 1도 이상 6도 이하(틈이 있고 너무 크지 않음)", 1.0 <= lo and hi <= 6.0,
                      f"실제 이 윤곽을 돌려 겹치기 직전까지 잼(겹침 0.0001 제곱 mm 이하, 두 랙 따로): 두 축 사이가 맞을 때 {nom[0]:.2f}~{nom[1]:.2f}도, 랙이 0.3 mm 가까워지면 {ist[-0.3][0]:.2f}도, 0.3 mm 멀어지면 {ist[0.3][1]:.2f}도. "
                      f"손잡이 끝(축에서 {HR:g} mm)에서는 약 {HR * nom[0] * DEG:.1f}~{HR * hi * DEG:.1f} mm, 랙에서는 이 사이 틈 {BACKLASH:g} mm. 두 랙이 같이 놀아서 방향을 바꾸면 이만큼 손잡이만 먼저 가요"))
    # 6 왕복 흉내: 두 랙이 반대로 같은 거리, 손잡이 막대가 멈춤 턱에서 멈춤
    rec, blocked = swing_rec()
    free_ = [r for r in rec if not r[3]]
    smaxR, sminR = max(r[1] for r in free_), min(r[1] for r in free_)
    smaxL, sminL = max(r[2] for r in free_), min(r[2] for r in free_)
    inside = [r for r in free_ if abs(r[1]) < STOP - 1.5 and abs(r[2]) < STOP - 1.5]
    devR = max(abs(r[1] - s_ideal(1, r[0])) for r in inside)
    devL = max(abs(r[2] - s_ideal(-1, r[0])) for r in inside)
    asym = max(abs(r[1] + r[2]) for r in inside)
    r30 = _rec_at(30.0)
    stop_angles = sorted(set(round(abs(b), 1) for b in blocked))
    ls_nom, ls_max = lever_stop_range()
    s_reach = RP * ls_max * DEG + BACKLASH / 2           # 랙이 갈 수 있는 가장 먼 자리(멈춤 각 + 이 사이 틈만큼 앞서 감)
    slot_end = STOP - ROLL_PLAY                          # 홈 끝이 롤러에 가장 일찍 닿는 자리
    cov = mesh_cover(s_reach)
    ok6 = (ls_nom >= M_SWING - 0.05 and RP * ls_nom * DEG >= M_STROKE - 0.01 and slot_end - s_reach >= 0.3
           and max(smaxR, -sminR, smaxL, -sminL) <= s_reach + 1e-6 and len(blocked) >= 2 and min(stop_angles) >= M_SWING - 0.5
           and devR <= BACKLASH and devL <= BACKLASH and asym <= BACKLASH + 0.05 and cov >= 8.0)
    rows.append(K.row(f"왕복 흉내(손잡이 막대를 ±40도까지 돌려 봄): 두 랙이 서로 반대로 같은 거리를 가고, 손잡이 막대가 받침틀 멈춤 턱에 원본 흔들림 {M_SWING:g}도에서 닿아 멈추며, "
                      f"랙 홈 끝은 롤러에 안 닿고(0.3 mm 이상 남음), 끝에서도 이가 피니언을 덮음", ok6,
                      f"멈춤 각은 피니언 입체를 돌려 받침틀 멈춤 턱과 처음 겹치는 각을 잰 값: 놀음 없을 때 {ls_nom:.2f}도(랙 {RP * ls_nom * DEG:.2f} mm, 원본 {M_STROKE:.2f}), "
                      f"피니언이 굴대 구멍 틈만큼 어느 쪽으로 비켜도 {ls_max:.2f}도. 두 랙 모두 이 윤곽을 겹치지 않는 가장 가까운 자리(이가 닿은 자리)로 밀며 돌렸어요: "
                      f"오른쪽 랙 {sminR:.2f} ~ {smaxR:.2f}, 왼쪽 랙 {sminL:.2f} ~ {smaxL:.2f} mm, 막힌 각 {', '.join(f'{b:.1f}' for b in stop_angles)}도. "
                      f"손잡이 30도에서 오른쪽 랙 {r30[1]:.2f} 올라가고 왼쪽 랙 {-r30[2]:.2f} 내려감(이상 {s_ideal(1, 30.0):.2f}, 모자란 만큼이 이 사이 틈). "
                      f"이상 자리와의 어긋남 최대 오른쪽 {devR:.2f}·왼쪽 {devL:.2f} mm, 두 랙 자리의 합(0 이면 정확히 반대) 최대 {asym:.2f} mm. "
                      f"랙이 제 무게로 이 사이 틈만큼 앞서 가도 가장 먼 자리 {s_reach:.2f} mm 로 홈 끝({slot_end:g} mm)까지 {slot_end - s_reach:.2f} mm 남아 홈 끝·롤러·안내 꼬치에는 손 힘이 안 가요. "
                      f"그 자리에서 랙 이가 피니언 이끝 지름({2 * RA:.1f}) 구간을 덮고도 바깥에 {cov:.1f} mm({cov / PC:.1f}개) 남음(원본보다 긴 랙 몸통 {2 * BH:.1f} mm 는 롤러 홈 때문, 이는 13개)"))
    pw_, pw_worst = pair_windows()
    ok6b = pw_ is not None and pw_worst * DEG * RP >= FREE_NEED
    rows.append(K.row("실제 입체로: 한 피니언 각에서 오른쪽 랙은 위로, 왼쪽 랙은 같은 만큼 아래로 둔 두 랙이 동시에 안 겹치고 물림(양쪽 이 사이 틈이 남음)", ok6b,
                      "손잡이 각 −30·−20·−10·0·10·20·30도에서 두 랙을 이상 자리(오른쪽 + 피치 반지름 곱하기 각, 왼쪽 − 같은 값)에 둔 입체로 피니언 각을 돌려 겹치지 않는 범위를 잼. "
                      + "; ".join(f"{p:.0f}도: 랙 {a:+.2f}·{b:+.2f} mm 에서 오른쪽 {wr[0]:+.1f}~{wr[1]:+.1f}도, 왼쪽 {wl[0]:+.1f}~{wl[1]:+.1f}도(둘 다 이상 각 0 을 품음 {'예' if inc else '아니오'})" for p, a, b, wr, wl, w, inc in (pw_ or []))
                      + f". 두 범위가 겹치는 가장 좁은 폭 {pw_worst:.2f}도 = 피치원 위 {pw_worst * DEG * RP:.2f} mm"))
    # 7 안내 잠김
    lk = lock_mu()
    lk_slide = lock_mu(True)
    lk_seized = lock_mu(False, True)
    cap = {mu: capacity_at(mu) for mu in (0.3, 0.5)}
    rows.append(K.row(f"랙 안내가 스스로 잠기지 않음: 모든 접촉(이 옆면·롤러 구멍)에 같은 마찰 계수를 쓸 때 잠기기 시작하는 계수가 {LOCK_NEED:.2f}(0.7 의 1.1배) 이상", lk >= LOCK_NEED,
                      f"이가 미는 힘은 길이 방향 cos20 대 바깥쪽으로 밀어내는 힘 sin20 이고, 이 옆면 마찰로 더 기울어요(마찰 방향 둘 다). 랙은 두 롤러(길이 방향 {2 * D_G:g} mm 떨어짐, 반지름 {R_ROLL:g})의 "
                      f"안쪽 또는 바깥쪽 끝에서 홈 벽이 눌리고, 롤러가 구르며 구멍이 꼬치에 문질러지는 끌림(마찰 곱하기 구멍 반지름 {K.TURN_D / 2:.2f} 나누기 롤러 반지름)이 가는 쪽 반대로 걸려요. "
                      f"이가 닿는 점(피치점 둘레 ±6 mm, 높이 3곳)·가는 방향 둘·이 마찰 방향 둘·롤러 접촉(안·바깥) 네 가지로 힘과 돌림의 평형을 풀었어요. "
                      f"잠기기 시작하는 마찰 계수 {lk:.2f}. 롤러 없이 홈이 꼬치에 바로 미끄러지면 {lk_slide:.2f}, 롤러가 구르지 않고 끌리면 {lk_seized:.2f} — 압력각 20도에서 미끄럼 안내는 "
                      f"어떤 배치로도 {LOCK_SLIDE:.2f} 를 넘을 수 없어(받침틀과 한 몸인 레일도 같음) 롤러를 달았어요. 롤러는 홈 벽 마찰 곱하기 반지름 {R_ROLL:g} 이 구멍 마찰 곱하기 {K.TURN_D / 2:.2f} 보다 "
                      f"{R_ROLL / (K.TURN_D / 2):.2f}배 커서 같은 마찰이면 늘 굴러요. 참고: 마찰 0.3·0.5 에서 이가 미는 힘의 {cap[0.3] * 100:.0f}%·{cap[0.5] * 100:.0f}% 가 피스톤 일에 남음"
                      + f". 랙 약 {rack_mass():.0f} g(피스톤 포함)"))
    # 8 두 손으로 억지로 밀 때 응력
    sp, info = stress_path()
    ok8 = all(v * 1.1 <= lim for v, lim in sp.values())
    wz, wm, wt, wr = info["where"]
    rows.append(K.row(f"두 손으로 억지로 밀어도(손잡이 꼬치 둘을 각각 {HAND:g} 뉴턴으로 아무 방향, 끝 멈춤에서 또는 랙이 붙잡힌 채) 힘이 지나가는 길 전체의 응력이 한계의 1.1배 여유 아래(단위 N/제곱 mm)", ok8,
                      ", ".join(f"{k} {v:.1f}(한계 {lim:g})" for k, (v, lim) in sp.items())
                      + f". 두 손이 같은 돌림 방향이면 돌림힘 {info['T']:.0f} N·mm. 끝에서는 손잡이 막대가 받침틀 멈춤 턱(축에서 {R_SC:g}~{STOP_T[1]:g})에 닿아 턱이 {info['F_s']:.0f} N 를 받고, "
                      f"이·랙·홈 끝·롤러·안내 꼬치에는 안 가요(왕복 흉내에서 홈 끝이 롤러에 닿지 않음을 확인). 랙을 손으로 붙잡은 채 돌리면 한 랙의 이가 다 받아 이끝 힘 {info['F_tip']:.1f} N(이 폭 {info['b']:g} mm). "
                      f"고정 굴대는 받침틀을 눕혀 뽑아 층이 가로지르는 쪽이라, 두 손 힘(손가락 높이 z {Z_HAND:g})과 받아 주는 힘(멈춤 턱 z {Z_SC:g} 또는 이 z {Z_TOOTH:g})을 방향 그대로 더한 굽힘을 "
                      f"손잡이 각 −멈춤·0·+멈춤 × 두 손 방향 15도 씩 × 받아 주는 곳 {info['n']}가지 경우로 세고, 실제 입체를 0.25 mm 마다 잘라 단면 계수로 나눴어요"
                      f"(가장 나쁜 높이 z {wz:.2f}, 굽힘 {wm:.0f} N·mm, 그때 돌림힘 {wt:.0f} N·mm). 둘 다 아래로 누르는 경우(돌림힘 0, 옆힘 {2 * HAND:g} N)도 들어 있어요. "
                      f"굴대에 걸리는 옆힘 최대 {info['R']:.0f} N. 손잡이 기둥은 막대째 눕혀 뽑아 기둥이 층 사이 굽힘, 멈춤 턱도 층 사이 굽힘으로 셌어요"))
    # 9 입체 움직임
    bad, wv, n, ns = overlaps()
    rows.append(K.row(f"입체로 움직여 겹침 0({ns} 자세: 왕복 도중·멈춤·앞뒤 놀음 끝·굴대 기움·랙 기움), 부품 쌍마다 따로", not bad,
                      "; ".join(bad[:5]) if bad else f"{n}쌍 재어 겹친 부피 최대 {wv:.5f} 세제곱 mm(피니언+손잡이 막대+손잡이 꼬치 둘·두 랙·안내 꼬치 넷·롤러 넷·고리 둘·받침틀·다리·뒤판·바닥판). 랙은 이가 닿은 자리(겹침 넓이 0)에 두었어요"))
    # 10 조립 경로
    ap = assembly_paths()
    rows.append(K.row("조립 순서대로 앞에서 2 mm 씩 밀어 넣을 때 이미 끼운 것에 막히지 않음(입체 경로)", all(v_ <= 0.01 for _, v_ in ap), "; ".join(f"{nm} {v_:.3f}" for nm, v_ in ap)))
    # 10b 랙을 한 이 어긋나게 끼울 수 없음(모양으로)
    ok_v, bad_v, off_v = misplace_check()
    rows.append(K.row("랙을 이 하나 어긋나게 끼울 수 없음(모양으로): 맞춤 꼬치가 손잡이 막대 구멍과 랙 가운데 구멍을 한 줄로 꿰어야만 랙이 들어감", ok_v <= 0.01 and bad_v > 1.0 and off_v > 1.0,
                      f"손잡이 막대를 가로로 두고 맞춤 꼬치를 막대의 맞춤 구멍(축에서 {AL_R:g})에 꽂으면 랙은 가운데 자리에서만 들어가요(꼬치와 랙·피니언·받침틀 겹침 {ok_v:.4f}). "
                      f"이 간격 하나({PC:.2f} mm) 위나 아래에 두면 꼬치와 랙이 {bad_v:.0f} 세제곱 mm 이상 겹쳐 못 들어가고, 손잡이 막대를 이 하나(20도) 돌려 놓은 채 꼬치를 꽂으면 "
                      f"랙이 갈 수 있는 어느 자리(±{STOP - ROLL_PLAY:g} mm, 0.5 mm 씩)에서도 {off_v:.0f} 세제곱 mm 이상 겹쳐 못 들어가요. 막대 구멍 높이(30 곱하기 사인 각)와 랙이 가야 할 자리"
                      f"(피치 반지름 곱하기 각 더하기 이 간격의 정수배)가 가운데 말고는 만나지 않기 때문이에요. 랙을 끼운 뒤 꼬치는 뽑아 손잡이로 써요"))
    # 11 손잡이·손가락 자리
    fg, fwh = finger_gap()
    y_low = AX[1] - HR * math.sin(lever_stop_range()[1] * DEG) - K.SKEWER_D / 2
    engage = round(Z_BOSS - Z_PEG0, 6)
    pad_in = max(vol(pinion_solid(0.0) ^ s_) for s_ in peg_solids(0.0))
    ok11 = HR >= 18 and engage >= 8 and SK_HAN[2] <= 60 and fg >= FING_NEED * 1.1 and y_low - K.BASE_TOP >= 12 and pad_in < 0.01 and Z_PAD[1] - Z_AR[1] - (Z_BR[0] - Z_PN[1]) >= 0.5
    rows.append(K.row(f"손가락 자리: 손잡이 꼬치 끝 {FING_L:g} mm 둘레 지름 {FING_D:g} mm 원통이 다른 모든 부품·뒤판·바닥판에서 {FING_NEED:g} mm 이상(흔드는 내내, 두 손잡이 모두), 손잡이 18 mm 이상·8 mm 이상 물림·끝 60 mm 이내", ok11,
                      f"손잡이 꼬치가 축에서 {HR:g} mm, 구멍에 {engage:g} mm 물림, 뒤판 앞 {SK_HAN[1]:g}~{SK_HAN[2]:g}, 가장 낮을 때 바닥판 위 {y_low - K.BASE_TOP:.0f} mm. "
                      f"손가락 원통({SK_HAN[2] - FING_L:g}~{SK_HAN[2]:g})을 손잡이 각 멈춤에서 멈춤까지(±{lever_stop_range()[1]:.1f}도) 13곳에서 피니언·두 랙·받침틀·롤러·다리·꼬치·고리·뒤판·바닥판과의 가장 가까운 거리 {fg:.1f} mm({fwh[0]}, 각 {fwh[1]:.0f}도, 기준의 1.1배 {FING_NEED * 1.1:.1f} 이상). "
                      f"손잡이 꼬치가 구멍에 끼는 자리 겹침 {pad_in:.4f}. 손잡이 막대 윗면 {Z_AR[1]:g} 은 랙이 가장 뒤로 가는 면 {Z_PAD[1]:g} 보다 {Z_PAD[1] - Z_AR[1]:.1f} 낮고, 피니언이 앞으로 {Z_BR[0] - Z_PN[1]:g} 밀려도 {Z_PAD[1] - Z_AR[1] - (Z_BR[0] - Z_PN[1]):.1f} 띄워져요"))
    # 12 앞뒤 쌓기와 빠지지 않음
    slide_f = Z_BR[0] - Z_PN[1]
    p_fwd = vol(pinion_solid(0.0, dz=slide_f + 0.5) ^ bridge_asm())
    r_fwd = vol(rack_solid(1, 0.0, 0.0, Z_BR[0] - Z_RK[1] + 0.5) ^ bridge_asm())
    r_back = vol(rack_solid(1, 0.0, 0.0, -(Z_RK[0] - Z_PAD[1]) - 0.5) ^ frame_asm())
    p_gap = Z_HUB0 - Z_FRB[1] - POST_CH
    p_back = vol(pinion_solid(0.0, dz=-p_gap - 0.5) ^ frame_asm())
    ro_fwd = vol(roller_solid(GP[0]).translate((0, 0, Z_BR[0] - Z_ROLL[1] + 0.5)) ^ bridge_asm())
    ro_back = vol(roller_solid(GP[0]).translate((0, 0, -(Z_ROLL[0] - Z_PAD[1]) - 0.5)) ^ frame_asm())
    engage_post = Z_POST[1] - (Z_HUB0 + slide_f)
    ok12 = (Z_PN[0] - Z_FRB[1] - POST_CH >= 0.3 and Z_RK[0] - Z_PAD[1] >= 0.3 and Z_BR[0] - Z_PN[1] >= 1.0 and Z_ROLL[0] >= Z_PAD[1] + 0.3 and Z_BR[0] - Z_ROLL[1] >= 0.3
            and Z_RING[0] - Z_BR[1] >= 0.3 and SK_G[2] - Z_RING[1] >= 4.0 and p_fwd > 1 and r_fwd > 1 and r_back > 1 and p_back > 1 and ro_fwd > 1 and ro_back > 1
            and engage_post >= 12.0 and Z_POST[1] <= Z_PN[1] - 0.3 and SK_G[1] <= -K.BOARD_T - 1.5 and set(RING_AT) == set(GUIDE_H)
            and (Z_BR[0] - Z_RK[1]) < Z_ROLL[1] - Z_RK[0])
    rows.append(K.row("앞뒤(z) 쌓기와 빠지지 않음: 피니언이 고정 굴대에 길게 걸림, 이 맞물림 같은 층, 다리가 앞에서 피니언·랙·롤러를 막고 받침틀이 뒤에서 받침, 네 꼬치 모두 고리라 다리 어느 모퉁이도 안 뜸", ok12,
                      f"받침틀 판 {Z_FRB[0]:g}~{Z_FRB[1]:g}·꼬치 자리 {Z_PAD[0]:g}~{Z_PAD[1]:g}·통 벽 ~{Z_CHW[1]:g}·고정 굴대 ~{Z_POST[1]:g} · 피니언 {Z_PN[0]:g}~{Z_PN[1]:g}(손잡이 막대 {Z_AR[0]:g}~{Z_AR[1]:g}, 손잡이 기둥 ~{Z_BOSS:g}) · "
                      f"랙 {Z_RK[0]:g}~{Z_RK[1]:g}(피니언과 같은 층에서 {Z_RK[1] - Z_RK[0]:g} 두께로 물림) · 롤러 {Z_ROLL[0]:g}~{Z_ROLL[1]:g} · 다리 {Z_BR[0]:g}~{Z_BR[1]:g} · 고리 {Z_RING[0]:g}~{Z_RING[1]:g} · "
                      f"안내 꼬치 {SK_G[1]:g}~{SK_G[2]:g}(고리 앞으로 {SK_G[2] - Z_RING[1]:g} mm). "
                      f"피니언이 앞으로 {slide_f + 0.5:g} mm 가려 하면 다리와 {p_fwd:.1f}, 랙은 {r_fwd:.1f}, 롤러는 {ro_fwd:.1f}; 뒤로 가려 하면 랙 {r_back:.1f}·피니언 {p_back:.1f}·롤러 {ro_back:.1f} 세제곱 mm 겹쳐 막혀요(걸림). "
                      f"앞으로 가장 나가도 피니언 구멍이 굴대에 {engage_post:g} mm 걸려 있어요. 고리를 네 꼬치({', '.join(RING_AT)}) 모두에 끼워 다리가 고리 둘레로 기울어 뜨는 일이 없어요"
                      f"(고리가 마주 보는 둘뿐이면 다리가 그 대각선 둘레로 기울어 한 모퉁이가 롤러 앞 틈만큼 떠요). 랙이 롤러 끝을 넘어 빠지려면 {Z_ROLL[1] - Z_RK[0]:g} mm 가야 하는데 다리까지 {Z_BR[0] - Z_RK[1]:g} mm 뿐이에요"))
    # 13 꼬치 길이
    ok13 = (all(s_["len"] % 5 == 0 for s_ in SKEWERS) and abs(SK_G[2] - SK_G[1] - SKEWERS[0]["len"]) < 1e-9 and abs(SK_HAN[2] - SK_HAN[1] - SKEWERS[1]["len"]) < 1e-9
            and SK_G[2] <= 40 and SK_HAN[2] <= 60 and min(s_["len"] for s_ in SKEWERS) >= 15 and SKEWERS[0]["count"] == len(GUIDE_H) and SKEWERS[1]["count"] == 2
            and sum(RINGS.values()) == len(RING_AT))
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판에 꽂는 꼬치 앞으로 40 mm 이내·손잡이 끝 60 mm 이내, 개수·고리 수가 자리 수와 같음", ok13,
                      f"안내 꼬치 {SK_G[0]} mm {SKEWERS[0]['count']}개({SK_G[1]:g}~{SK_G[2]:g}), 손잡이 {SK_HAN[0]} mm {SKEWERS[1]['count']}개(뒤판 앞 {SK_HAN[1]:g}~{SK_HAN[2]:g}), 얇은 고리 {RINGS[2]}개({', '.join(RING_AT)})"))
    # 14 구멍 크기
    hr = {"피니언 굴대 구멍(도는)": (_hole_r(pinion_asm(), 15.0, (0.0, 0.0)), BORE_D / 2),
          "롤러 구멍(도는)": (_hole_r(roller_asm(), 17.0, (0.0, 0.0)), K.TURN_D / 2),
          "받침틀 꼬치 구멍(꼭 낌)": (_hole_r(frame_asm(), 5.0, GP[0]), K.FIT_D / 2),
          "다리 꼬치 구멍(꼭 낌)": (_hole_r(bridge_asm(), 27.0, GP[3]), K.FIT_D / 2),
          "랙 긴 홈(롤러가 구름)": (_hole_r(rack_asm(1), 17.0, (V_G, AX[1] + D_G)), SLOT_HW),
          "손잡이 구멍(꼭 낌)": (_hole_r(pinion_asm(), 15.0, (HR, 0.0)), K.FIT_D / 2),
          "손잡이 막대 맞춤 구멍": (_hole_r(pinion_asm(), 7.0, (AL_R, 0.0)), K.FIT_D / 2),
          "랙 가운데 맞춤 구멍": (_hole_r(rack_asm(1), 17.0, AP[1]), K.FIT_D / 2)}
    ok14 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hr.values())
    bore_play = (BORE_D - POST_D) / 2
    hb = _hole_r(pinion_asm(), Z_PEG0 - 0.3, (HR, 0.0))
    rows.append(K.row("꼬치·굴대·롤러가 구멍에 들어감(부품을 잘라 잼), 손잡이 구멍은 바닥이 막힘, 굴대 틈 한쪽 0.2", ok14 and hb == 0.0 and abs(bore_play - 0.2) < 1e-6,
                      ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hr.items()) + f" — 꼬치 {K.SKEWER_D:g}, 고정 굴대 지름 {POST_D:g}, 굴대 구멍 틈 한쪽 {bore_play:g}, 롤러 지름 {2 * R_ROLL:g}·홈 폭 {2 * SLOT_HW:g}; 손잡이 구멍 바닥(z {Z_PEG0:g}) 아래 막힘"))
    # 15 살 두께
    walls = {"받침틀 판(꼬치 구멍 둘레)": K.min_wall(K.D.man_slice(frame_asm(), 2.0)),
             "받침틀 꼬치 자리": K.min_wall(K.D.man_slice(frame_asm(), 7.0)),
             "받침틀 판 두께": Z_FRB[1] - Z_FRB[0], "통 벽": CH_WALL, "통 바닥": CH_WALL,
             "롤러 벽": K.min_wall(K.D.man_slice(roller_asm(), 17.0)),
             "피니언 바퀴살 창 둘레(이뿌리 원 안)": K.min_wall(K.D.man_slice(pinion_asm(), 17.0).intersection(circ(RF, n=360))),
             "피니언 굴대 구멍 둘레 몸통": WIN_C - WIN_R - BORE_D / 2,
             "손잡이 기둥 구멍 둘레": K.min_wall(K.D.man_slice(pinion_asm(), 15.0)),
             "손잡이 구멍 바닥 아래": Z_PEG0 - Z_PN[0],
             "손잡이 막대 두께": Z_AR[1] - Z_AR[0], "손잡이 막대 폭": ARM_W,
             "손잡이 막대 맞춤 구멍 둘레": K.min_wall(K.D.man_slice(pinion_asm(), 7.0).intersection(box(AL_R - 8, -8, AL_R + 8, 8))),
             "받침틀 멈춤 턱(잘라 잰 짧은 변)": _short_side(K.D.man_slice(frame_asm(), 7.0).intersection(stop_plan().buffer(0.01))),
             "다리": K.min_wall(K.D.man_slice(bridge_asm(), 27.0)), "다리 막대 폭": min(BR_CROSS, BR_BAR),
             "랙 몸통(홈 둘레, 이뿌리 선 안쪽)": K.min_wall(K.D.man_slice(rack_asm(1), 17.0)),
             "랙 홈 끝 바깥": BH - (D_G + SLOT_C + SLOT_HW), "피스톤 막대 폭": ROD_W, "피스톤 두께": LP,
             "랙 이끝": tip_r, "피니언 이끝": tip_g}
    wmin = min(v for v in walls.values() if v is not None)
    rows.append(K.row("살 두께 2 mm 이상(이끝은 위 이 모양 검사에서 1.2 mm 이상)", wmin >= 1.2 and all(v >= K.MIN_WALL - 1e-6 for k_, v in walls.items() if "이끝" not in k_ and v is not None),
                      ", ".join(f"{k_} {v:.2f}" for k_, v in walls.items() if v is not None)))
    # 16 서포트·STL·크기
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        badf = (nz < -0.72) & (zc > 0.05)
        a = float(ar[badf].sum())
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
    top_y = AX[1] + STOP + ROLL_PLAY + BH
    x_max = max(HR + BOSS_R, V_OUT, CH_OUT)
    ok17 = top_y <= K.BOARD_Y[1] - 2 and x_max <= K.BOARD_X[1] - 5 and frame_plan().bounds[1] >= K.BASE_TOP - 1e-6 and bridge_plan().bounds[3] <= K.BOARD_Y[1]
    rows.append(K.row("무대 안: 랙이 가장 높이 가도 뒤판 위 끝 안, 손잡이 막대·통이 뒤판 안, 받침틀이 바닥판 위", ok17,
                      f"랙 위 끝이 가장 높을 때 {top_y:g}(뒤판 위 끝 {K.BOARD_Y[1]:g}), 가로로 가장 먼 곳 ±{x_max:g}(뒤판 ±{K.BOARD_X[1]:g}), 받침틀 아래 끝 높이 {frame_plan().bounds[1]:g}(바닥판 윗면 {K.BASE_TOP:g})"))
    # 18 펌프 통
    wov, mg, mwh, ptop, pbot = piston_stats()
    ok18 = wov <= 0.01 and mg >= 0.9 and ptop <= CH_Y1 - 0.5 and pbot >= CH_Y0 + CH_WALL + 1.5
    rows.append(K.row("펌프 통 흉내: 피스톤이 통 안에서 끝까지 오르내리며 벽·바닥에 안 닿고(끼지 않게 틈), 통 밖으로 나가지 않음", ok18,
                      f"피스톤(두께 {LP:g}, 폭 {LP_W:g})과 통 안쪽 폭 {2 * (V_G - CH_IIN - CH_WALL):g} 의 양옆 틈 {V_G - LP_W / 2 - (CH_IIN + CH_WALL):.1f}. "
                      f"랙 자리 −{STOP:g}~+{STOP:g} 를 끝까지, 옆 놀음 ±{RPLAY + 0.3:g}·앞뒤 놀음·기움까지 넣어 잰 입체 겹침 최대 {wov:.4f}, 가장 짧은 틈 {mg:.2f} mm. "
                      f"가장 높이 올라간 피스톤 윗면 높이 {ptop:.1f}(통 벽 위 끝 {CH_Y1:g}), 가장 낮은 아랫면 높이 {pbot:.1f}(통 바닥 윗면 {CH_Y0 + CH_WALL:g}). 통은 흉내라 공기는 없어요"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    g = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-26, el=16, zoom=1.0),
        steps=[
            dict(text=g[0], add=[]),
            dict(text=g[1], add=[dict(kind="skewer", len=SK_G[0], at=h, solid=pin_solid(p)) for h, p in zip(GUIDE_H, GP)]),
            dict(text=g[2], add=[dict(kind="print", file="127-frame.stl", solid=frame_asm())]),
            dict(text=g[3], add=[dict(kind="print", file="127-roller.stl", solid=roller_solid(p)) for p in GP]),
            dict(text=g[4], add=[dict(kind="print", file="127-pinion.stl", solid=pinion_solid(0.0))]),   # 맞춤 꼬치는 7단계에서 손잡이로 옮겨 꽂으니 입체 단계 그림엔 7단계에만 그려요(한 번 놓은 조각은 사라지지 않아서)
            dict(text=g[5], add=[dict(kind="print", file="127-rack-r.stl", solid=rack_solid(1, 0.0)),
                                 dict(kind="print", file="127-rack-l.stl", solid=rack_solid(-1, 0.0))]),
            dict(text=g[6], add=[dict(kind="skewer", len=SK_HAN[0], at="손잡이", solid=s_) for s_ in peg_solids(0.0)]),
            dict(text=g[7], add=[dict(kind="print", file="127-bridge.stl", solid=bridge_asm())]
                 + [dict(kind="ring", t=2, solid=_ring(*K.hole(h), Z_RING[0])) for h in RING_AT]),
            dict(text=g[8], add=[]),
        ])
