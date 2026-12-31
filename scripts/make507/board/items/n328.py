# 328 카트라이트의 평행 운동 — 출력만으로 만들기(구멍판)
# 크기와 잇수가 같은 두 톱니바퀴가 맞물려 거꾸로 돌고, 거울처럼 달린 두 크랭크 핀의 같은 길이 막대 둘이 가로대 양 끝을 잡아
# 가로대 가운데의 피스톤 막대(가운데 판)가 옆으로 밀리지 않고 곧게 오르내려요.
# 원본: src/mm507/models/m328.ts, 키트 kit/k328.ts, 설계표 docs/mm507-sheets/328.md.
# 원본과 같은 것: 30 이 톱니바퀴 둘의 거꾸로 돌기, 거울 크랭크, 같은 길이 막대 둘, 가운데 막대의 곧은 움직임, 오른쪽 바퀴에 물린 피니언과 플라이휠.
# 다르게 한 것(까닭은 GUIDE.simplify): 손가락 끼임 때문에 가로대를 U 자 가로대 + 긴 구멍 난 가운데 판 하나로, 안내는 긴 구멍 속 꼬치 하나, 크랭크 팔 없이 바퀴에 핀 턱.
# 좌표(mm): 뒤판 좌표 x, y. z 는 뒤판 앞면에서 앞으로. 자세 a = 왼쪽 크랭크 각(도, 반시계).
# 앞뒤(z): 뒤 고리 0~2 · 플라이휠 0.1~2.1 · 톱니바퀴와 가로대 2.3~8.3 · 핀 턱 8.3~11.3 · 막대 11.5~15.5 · 앞 고리 15.7~17.7.
import math
import os
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, MultiPoint, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 328
NAME = "카트라이트의 평행 운동"
MODEL = "m328"

# ═════════════════ 원본 값(kit/k328.ts, 모델 × 50) ═════════════════
M_GEAR_X, M_YG, M_CRANK, M_ROD, M_HALF = 19.5, 126.5, 16.5, 50.0, 18.5

# ═════════════════ 자리와 치수 ═════════════════
H_L, H_R, H_P = "G12", "O12", "T12"                     # 왼쪽 바퀴, 오른쪽 바퀴, 피니언 축
H_G = "K5"                                              # 가운데 판의 긴 구멍 속을 지나는 안내 꼬치 하나(원본의 누르개)
CL, CR, CP = K.hole(H_L), K.hole(H_R), K.hole(H_P)
Z_T, Z_N = 60, 15                                       # 바퀴 잇수, 피니언 잇수
MOD = 4.0 / 3.0                                         # 바퀴 피치 반지름 40(두 크랭크가 서로 닿지 않게), 피니언 10
THIN = 0.15                                             # 이 두께에서 뺀 틈
RC = 10.0                                               # 크랭크 반지름(원본 16.5, 바닥판과 톱니바퀴 사이에 손가락이 끼지 않을 자리 때문)
L = 74.0                                                # 연결 막대 길이
HW = 39.0                                               # 가로대 핀 반거리(축 반거리 40 보다 1 작게, 원본과 같은 막대 기울기)
HANDLE_R = 18.0                                         # 손잡이 꼬치가 도는 반지름
BOSS_R, CBORE_R = 4.8, 5.25                             # 크랭크 핀 턱, 바퀴 가운데 고리 자리
ROD_EYE, ROD_W = 5.5, 11.0
FW_R, FW_IN, DISC_R = 20.0, 14.0, 11.4                  # 플라이휠 바깥·안쪽, 가운데 판
HEX = 10.0                                              # 피니언 앞 육각(마주 보는 변)
HEX_FIT = 0.3
DROP, PIN_EYE = 13.0, 5.0                               # 가로대가 핀에서 내려온 높이, 핀 둘레·기둥·가로대 반폭
PL_HW, SLOT_W, END_M = 6.0, 5.9, 5.6                    # 가운데 판 반폭, 긴 구멍 폭, 긴 구멍 끝(꼬치 가운데)에서 판 끝까지
G_Y = K.hole(H_G)[1]                                    # 안내 꼬치 높이
PIN_R = 11.0                                            # 핀으로 이어진 짝은 핀 가운데에서 이 반지름 안만 빼고 따로 셈

Z_FW0, Z_FW1 = 0.1, 2.1                                   # 플라이휠(오른쪽 바퀴 뒤)
Z_GEAR0, Z_GEAR1, Z_ARM1 = 2.3, 8.3, 11.3
Z_ROD0, Z_ROD1 = 11.5, 15.5
Z_A0, Z_HEX1, Z_HANDLE1 = 9.0, 13.0, 15.0                  # 손잡이 팔 뒤, 육각 머리 앞, 손잡이 팔 앞
CB_Z = 6.3                                                # 바퀴 앞 고리 뒷면
Z_CB = 6.3                                                # 바퀴 앞 고리 자리의 바닥
SK_AXLE, SK_P, SK_PIN, SK_HEAD, SK_G, SK_HANDLE = 15, 25, 15, 15, 17, 40
ASM = 180.0                                             # 조립할 때 자세: 두 크랭크가 바깥, 손잡이 오른쪽


# ═════════════════ 움직임 ═════════════════
def pin_l(a):
    return (CL[0] + RC * math.cos(math.radians(a)), CL[1] + RC * math.sin(math.radians(a)))


def pin_r(a, lag=0.0):
    b = math.radians(180.0 - a + lag)
    return (CR[0] + RC * math.cos(b), CR[1] + RC * math.sin(b))


def head_y(a):
    p = pin_l(a)
    return p[1] - math.sqrt(L * L - (p[0] + HW) ** 2)


def psi(a):
    """손잡이 팔 각(도). 조립 자세(a = 180)에서 오른쪽. 바퀴 한 바퀴에 네 바퀴"""
    return (Z_T / Z_N * a) % 360.0


def handle_xy(a, off=0.0):
    b = math.radians(psi(a) + off)
    return (CP[0] + HANDLE_R * math.cos(b), CP[1] + HANDLE_R * math.sin(b))


POSES = tuple(float(a) for a in range(0, 360, 5))
Y_ALL = [head_y(a) for a in range(0, 360)]
Y_MIN, Y_MAX = min(Y_ALL), max(Y_ALL)


# ═════════════════ 평면 윤곽 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n)


def teeth(z, deg):
    return K.gear(z, MOD, deg=deg, bl=THIN)


HALF = 180.0 / Z_T                                        # 오른쪽 바퀴 이의 돌림 각(반 피치)
MESH = math.degrees(math.atan2(CP[1] - CR[1], CP[0] - CR[0]))   # 오른쪽 바퀴에서 피니언이 있는 쪽
# 조립 자세(오른쪽 바퀴 0 도, 손잡이 0 도)에서 맞물리는 피니언 이 위상
PHASE = (((MESH - HALF) * Z_T + (MESH + 180.0) * Z_N - 180.0) / Z_N) % (360.0 / Z_N)


def gear_plan(deg):
    """바퀴 이 층(크랭크 핀 = +x). deg: 이의 돌림 각(왼쪽 0, 오른쪽 반 피치). 손가락이 걸리지 않게 창 없이 꽉 찬 원판"""
    return teeth(Z_T, deg).difference(K.turn_hole()).difference(K.fit_hole(RC, 0))


def boss_plan():
    """크랭크 핀 둘레의 턱(바퀴와 한 몸)"""
    return circ(BOSS_R, (RC, 0)).difference(circ(CBORE_R)).difference(K.fit_hole(RC, 0))


def hex_at(deg=30.0, grow=0.0):
    return K.hex_shape(across=HEX + grow, deg=deg)


def fly_plan():
    ring_ = circ(FW_R).difference(circ(FW_IN))
    spokes = [affinity.rotate(box(0, -2.0, FW_IN + 0.5, 2.0), a, origin=(0, 0)) for a in (45, 135, 225, 315)]
    return unary_union([ring_, circ(DISC_R), *spokes]).difference(K.turn_hole())


ROOT_R = 0.6                                              # 피니언 이뿌리 둥글림(이가 부러지지 않게)


def pinion_plan():
    return teeth(Z_N, PHASE).buffer(ROOT_R, 32).buffer(-ROOT_R, 32).difference(K.turn_hole())


def arm_outline():
    g = unary_union([circ(8.0), LineString([(0, 0), (HANDLE_R, 0)]).buffer(14.0 / 2, 48), circ(7.0, (HANDLE_R, 0))])
    return g.difference(K.fit_hole(HANDLE_R, 0))


def rod_plan():
    g = unary_union([circ(ROD_EYE), circ(ROD_EYE, (L, 0)), box(0, -ROD_W / 2, L, ROD_W / 2)])
    return g.difference(K.turn_hole()).difference(K.turn_hole(L, 0))


def head_plan():
    """가로대 핀 둘에서 곧게 내려오는 기둥 둘 + 그 아래를 잇는 가로대 + 긴 구멍 난 가운데 판(원점 = 두 핀의 가운데).
    기둥이 핀에서 곧게 내려가 막대와 늘 거의 일자(가위처럼 닫히지 않음). 가로대는 핀에서 DROP 아래라 막대와 사이가 16 mm 넘게 벌어짐.
    안내 꼬치와 앞 고리는 늘 판 안(긴 구멍 위)에 있음"""
    bot, top = G_Y - Y_MAX - END_M, G_Y - Y_MIN + END_M
    g = [LineString([(0, bot + PL_HW), (0, top - PL_HW)]).buffer(PL_HW, 16)]
    for s_ in (-1, 1):
        g.append(LineString([(s_ * HW, 0), (s_ * HW, -DROP)]).buffer(PIN_EYE, 16))
    g.append(LineString([(-HW, -DROP), (HW, -DROP)]).buffer(PIN_EYE, 16))
    slot = LineString([(0, G_Y - Y_MAX), (0, G_Y - Y_MIN)]).buffer(SLOT_W / 2, 16)
    return unary_union(g).buffer(4.0, 16).buffer(-4.0, 16).difference(slot).difference(K.fit_hole(-HW, 0)).difference(K.fit_hole(HW, 0))


# ═════════════════ 입체 ═════════════════
def gear_local(deg):
    g = gear_plan(deg)
    return K.layers([(g, 0, Z_CB - Z_GEAR0), (g.difference(circ(CBORE_R)), Z_CB - Z_GEAR0, Z_GEAR1 - Z_GEAR0),
                     (boss_plan(), Z_GEAR1 - Z_GEAR0, Z_ARM1 - Z_GEAR0)])


def gear_l():
    return gear_local(0.0)


def gear_r():
    return gear_local(HALF)


def pinion_local():
    hexp = hex_at().difference(K.turn_hole())
    return K.layers([(fly_plan(), 0, Z_FW1 - Z_FW0), (pinion_plan(), Z_FW1 - Z_FW0, Z_GEAR1 - Z_FW0),
                     (hexp, Z_GEAR1 - Z_FW0, Z_HEX1 - Z_FW0)])


def arm_asm():
    """손잡이 팔(조립 자리, 가운데 원점). 뒤 4 mm 는 육각 홈. 막대 앞이 아니라 피니언 쪽에서만 돌아요"""
    g = arm_outline()
    return K.layers([(g.difference(hex_at(grow=HEX_FIT)), Z_A0, Z_HEX1), (g.difference(K.turn_hole()), Z_HEX1, Z_HANDLE1)])


def arm_print():
    return arm_asm().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, Z_HANDLE1))


def rod_local():
    return K.prism(rod_plan(), 0, Z_ROD1 - Z_ROD0)


def head_local():
    """z = 0 이 뒷면. 앞으로 핀 둘레 턱(막대를 받침)"""
    boss = unary_union([circ(PIN_EYE, (s_ * HW, 0)).difference(K.fit_hole(s_ * HW, 0)) for s_ in (-1, 1)])
    return K.layers([(head_plan(), 0, Z_GEAR1 - Z_GEAR0), (boss, Z_GEAR1 - Z_GEAR0, Z_ARM1 - Z_GEAR0)])


def sk_solid(p, z0, length):
    return K.prism(circ(K.SKEWER_D / 2, p, 16), z0, z0 + length)


def ring_solid(p, z0, t=2.0):
    return K.prism(circ(K.RING_OD / 2, p, 32).difference(circ(K.RING_D / 2, p, 32)), z0, z0 + t)


def place(m, deg, p, z):
    return m.rotate((0.0, 0.0, deg)).translate((p[0], p[1], z))


@lru_cache(None)
def _locals():
    return dict(gl=gear_l(), gr=gear_r(), pn=pinion_local(), arm=arm_asm(), rod=rod_local(), head=head_local())


def statics():
    s = {}
    g = K.hole(H_G)
    s[f"sk_{H_G}"] = sk_solid(g, -K.BOARD_T, SK_G)
    s[f"r2_{H_G}"] = ring_solid(g, 0.0)
    s[f"rf_{H_G}"] = ring_solid(g, Z_GEAR1 + 0.2)
    for h, c in ((H_L, CL), (H_R, CR)):
        s[f"sk_{h}"] = sk_solid(c, -K.BOARD_T, SK_AXLE)
        s[f"r2_{h}"] = ring_solid(c, 0.0)
        s[f"rf_{h}"] = ring_solid(c, CB_Z)
    s["sk_P"] = sk_solid(CP, -K.BOARD_T, SK_P)
    s["r_Pf"] = ring_solid(CP, Z_HANDLE1 + 0.2)
    return s


def rod_at(a, side):
    """side -1 왼쪽, +1 오른쪽. 크랭크 핀에서 가로대 핀으로"""
    p = pin_l(a) if side < 0 else pin_r(a)
    q = (side * HW, head_y(a))
    ang = math.degrees(math.atan2(q[1] - p[1], q[0] - p[0]))
    return place(_locals()["rod"], ang, p, Z_ROD0)


def movers(a, off=0.0):
    m = _locals()
    out = {"gearL": place(m["gl"], a, CL, Z_GEAR0), "gearR": place(m["gr"], 180.0 - a, CR, Z_GEAR0),
           "pinion": place(m["pn"], psi(a), CP, Z_FW0), "arm": place(m["arm"], psi(a) + off, CP, 0.0),
           "handle": sk_solid(handle_xy(a, off), Z_A0, SK_HANDLE), "rodL": rod_at(a, -1), "rodR": rod_at(a, 1),
           "head": place(m["head"], 0.0, (0.0, head_y(a)), Z_GEAR0)}
    for nm, p in (("L", pin_l(a)), ("R", pin_r(a))):
        out[f"pin{nm}"] = sk_solid(p, Z_GEAR0, SK_PIN)
        out[f"ringpin{nm}"] = ring_solid(p, Z_ROD1 + 0.2)
    for nm, s in (("L", -1), ("R", 1)):
        q = (s * HW, head_y(a))
        out[f"hpin{nm}"] = sk_solid(q, Z_GEAR0, SK_HEAD)
        out[f"ringh{nm}"] = ring_solid(q, Z_ROD1 + 0.2)
    return out


# ═════════════════ 부품 ═════════════════
PARTS = [
    dict(file="328-gear-left.stl", label="톱니바퀴 왼쪽(핀 턱 한 몸, 이가 핀 쪽)", count=1, make=gear_l, pose="톱니바퀴가 바닥, 핀 턱이 위로 가게 눕혀 뽑아요"),
    dict(file="328-gear-right.stl", label="톱니바퀴 오른쪽(핀 턱 한 몸, 골이 핀 쪽)", count=1, make=gear_r, pose="톱니바퀴가 바닥, 핀 턱이 위로 가게 눕혀 뽑아요"),
    dict(file="328-pinion.stl", label="피니언 + 플라이휠(육각 머리, 한 몸)", count=1, make=pinion_local, pose="플라이휠이 바닥, 육각 기둥이 위로 가게 뽑아요"),
    dict(file="328-handle.stl", label="손잡이 팔", count=1, make=arm_print, pose="앞면이 바닥, 육각 홈이 위를 보게 뽑아요"),
    dict(file="328-rod.stl", label="연결 막대(같은 길이 2개)", count=2, make=rod_local, pose="납작하게 눕혀 뽑아요"),
    dict(file="328-crosshead.stl", label="가로대 + 피스톤 막대(가운데 판, 한 몸)", count=1, make=head_local, pose="평평한 뒷면이 바닥, 핀 턱이 위를 보게 눕혀 뽑아요"),
]

SKEWERS = [
    dict(len=SK_AXLE, count=2, use="톱니바퀴 축(뒤판 뒷면과 같게)", at=[H_L, H_R]),
    dict(len=SK_PIN, count=2, use="크랭크 핀(톱니바퀴 뒷면과 같게)", at=[]),
    dict(len=SK_HEAD, count=2, use="가로대 핀(가로대 뒷면과 같게)", at=[]),
    dict(len=SK_G, count=1, use="가운데 판 안내(뒤판 뒷면과 같게)", at=[H_G]),
    dict(len=SK_P, count=1, use="피니언 축(뒤판 뒷면과 같게)", at=[H_P]),
    dict(len=SK_HANDLE, count=1, use="손잡이(손잡이 팔에 꽂음)", at=[]),
]
RINGS = {2: 11, 4: 0}
BUY = []

CUT_TXT = f"{SK_AXLE} mm 6개, {SK_G} mm 1개, {SK_P} mm 1개, {SK_HANDLE} mm 1개"


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="크기와 톱니 수가 같은 두 톱니바퀴가 맞물려서 서로 거꾸로 돌아요. 두 크랭크 핀이 거울처럼 달려서 길이가 같은 두 막대가 늘 똑같이 기울어요. "
              "그래서 왼쪽 막대가 옆으로 당기는 힘과 오른쪽 막대가 당기는 힘이 서로 지워지고, 가로대 가운데의 피스톤 막대(가운데 판)는 곧게 오르내려요.",
    steps=[
        f"{SK_G} mm 꼬치를 {H_G} 구멍에 뒷면과 같게 꽂고 2 mm 고리를 끼워요. 이 꼬치 하나가 가운데 판의 긴 구멍 속에서 누르개 노릇을 해요.",
        f"{SK_AXLE} mm 꼬치 2개를 {H_L}·{H_R} 에, {SK_P} mm 꼬치 1개를 {H_P} 에 뒷면과 같게 꽂아요. {H_L}·{H_R} 에는 2 mm 고리를 하나씩 끼워요.",
        f"피니언 + 플라이휠을 {H_P} 에 끼워요. 플라이휠이 뒤, 작은 톱니가 앞이에요.",
        f"두 톱니바퀴의 핀 구멍에 {SK_PIN} mm 꼬치 2개를 뒷면과 같게 꽂아요. 크랭크 핀이 왼쪽 바퀴는 왼쪽, 오른쪽 바퀴는 오른쪽(바깥)을 보게 하고 서로와 피니언에 이를 맞물려 {H_L}·{H_R} 에 끼워요. 가운데 홈 속에 2 mm 고리를 하나씩 연필 끝으로 밀어 넣어요.",
        f"가로대 양 끝 구멍에 {SK_HEAD} mm 꼬치 2개를 뒷면과 같게 꽂아요. 긴 구멍을 {H_G} 꼬치에 끼우고 2 mm 고리로 막아요.",
        "두 막대의 위 구멍은 크랭크 핀에, 아래 구멍은 가로대 핀에 끼우고 2 mm 고리 4개로 막아요. 막대가 가볍게 돌아야 해요.",
        f"손잡이 팔을 육각 기둥에 손잡이 구멍이 가장 오른쪽을 보게 육각 방향을 골라 끼우고 2 mm 고리로 막아요. {SK_HANDLE} mm 꼬치를 손잡이 팔 구멍에 꽂아요.",
        "손잡이를 천천히 돌려요. 두 크랭크가 거울처럼 움직이고 가운데 판이 옆으로 흔들리지 않고 곧게 오르내리는지 봐요. 막대나 톱니를 세게 밀지 않아요.",
    ],
    ask=["두 톱니바퀴는 왜 서로 반대로 돌까요? 두 크랭크 핀의 모습이 늘 거울처럼 보이는지 확인해 봐요.",
         "오른쪽 톱니바퀴를 한 칸(톱니 하나) 어긋나게 끼우면 가운데 판은 어떻게 될까요? 왜 그럴까요?"],
    simplify=[
        "톱니바퀴 축 사이를 원본 39 mm 에서 80 mm(G12·O12)로 벌리고 톱니를 30개에서 60개로 늘렸어요. 두 크랭크와 막대에 손가락이 끼지 않게 하려는 거예요. 높이는 126.5 mm 에서 130 mm 가 됐어요.",
        "그래서 가로대 핀 사이도 37 mm 에서 78 mm 로 넓혔고, 막대 길이는 50 mm 에서 74 mm 로 늘렸어요. 막대는 원본보다 덜 기울어요.",
        "크랭크 반지름은 16.5 mm 에서 10 mm 로 줄였어요. 피스톤이 오르내리는 길이는 원본 33 mm 에서 20 mm 예요. 크랭크 팔은 없애고 톱니바퀴에 핀 턱을 붙였어요.",
        "피니언은 오른쪽 바퀴 아래 12개 이 대신, 구멍에 맞게 오른쪽 옆(T12) 15개 이로 했어요. 플라이휠 속도가 바퀴의 2.5배에서 4배가 돼요. 플라이휠 지름은 110 mm 에서 40 mm 로 줄여 바퀴 뒤에 두었어요(막대와 사이에 손가락이 끼지 않게).",
        "원본은 증기의 힘으로 피스톤이 바퀴를 돌려요. 여기서는 거꾸로 피니언 축의 손잡이로 바퀴를 돌려 움직임만 봐요.",
        "기둥과 들보, 실린더와 둥근 피스톤은 빼고 뒤판 꼬치로 받쳤어요. 피스톤 막대는 긴 구멍이 난 납작한 가운데 판이에요.",
        "가로대는 두 핀에서 짧은 기둥으로 13 mm 내려온 곳에 있는 U 자 꼴이에요. 연결 막대와 가로대가 가위처럼 닫혀 손가락이 끼지 않게 하려는 거예요.",
        "연결 막대는 폭 11 mm 로 굵게 했어요.",
    ],
    note="서포트 없이 뽑아요. 두 톱니바퀴는 두 크랭크 핀이 똑같이 바깥을 보게(거울처럼) 맞물려 끼워야 해요. 한 톱니라도 어긋나면 막대가 걸려요. 톱니바퀴는 두 가지가 모양이 조금 달라요(톱니 위치). 하나씩 뽑아요. 벽 4겹, 채움 20% 이상을 권해요.",
)


# ═════════════════ 손가락 끼임 ═════════════════
def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                # noqa: E731
    r_ = circ(K.RING_OD / 2)
    at = lambda x, y=0.0: affinity.translate(r_, x, y)                        # noqa: E731
    b = {}
    for g, deg in (("L", 0.0), ("R", HALF)):
        nm = "왼쪽" if g == "L" else "오른쪽"
        b[f"{nm} 톱니바퀴"] = (g, fat(gear_plan(deg)), Z_GEAR1)
        b[f"{nm} 크랭크 핀 고리"] = (g, fat(at(RC)), Z_ROD1 + 2.2)
    b["피니언"] = ("P", fat(pinion_plan()), Z_GEAR1)
    b["플라이휠"] = ("P", fat(fly_plan()), Z_FW1)
    b["손잡이 팔"] = ("P", fat(arm_outline()), Z_HANDLE1)
    b["손잡이 꼬치"] = ("P", fat(circ(K.SKEWER_D / 2, (HANDLE_R, 0))), Z_A0 + SK_HANDLE)
    b["왼쪽 막대"] = ("A", fat(rod_plan()), Z_ROD1)
    b["오른쪽 막대"] = ("B", fat(rod_plan()), Z_ROD1)
    b["가로대"] = ("H", fat(head_plan()), Z_GEAR1)
    b["왼쪽 가로대 핀 고리"] = ("H", fat(at(-HW)), Z_ROD1 + 2.2)
    b["오른쪽 가로대 핀 고리"] = ("H", fat(at(HW)), Z_ROD1 + 2.2)
    g = K.hole(H_G)
    b["안내 꼬치"] = ("fix", fat(circ(K.SKEWER_D / 2, g)), SK_G - K.BOARD_T)
    b["안내 꼬치 앞 고리"] = ("fix", fat(circ(K.RING_OD / 2, g)), Z_GEAR1 + 2.2)
    for h, c in ((H_L, CL), (H_R, CR)):
        b[f"{h} 앞 고리"] = ("fix", fat(circ(K.RING_OD / 2, c)), CB_Z + 2.0)
    b["피니언 축 고리"] = ("fix", fat(circ(K.RING_OD / 2, CP)), Z_HANDLE1 + 2.2)
    b["바닥판"] = ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)
    return b


# 핀으로 이어진 짝: (몸, 그 좌표의 핀 자리) 둘. 핀 둘레 반지름 PIN_R 안을 두 몸에서 도려내고 따로 셈
PINNED = [("왼쪽 크랭크 핀", ("왼쪽 톱니바퀴", (RC, 0.0)), ("왼쪽 막대", (0.0, 0.0))),
          ("오른쪽 크랭크 핀", ("오른쪽 톱니바퀴", (RC, 0.0)), ("오른쪽 막대", (0.0, 0.0))),
          ("왼쪽 가로대 핀", ("가로대", (-HW, 0.0)), ("왼쪽 막대", (L, 0.0))),
          ("오른쪽 가로대 핀", ("가로대", (HW, 0.0)), ("오른쪽 막대", (L, 0.0)))]


# 바퀴 축 앞 고리 위를 지나는 막대와 핀 고리: 벌어진 각이 90도를 넘는 자리가 있어 규칙 셈(PINCH-APPLY 의 예외)으로 따로 셈
RINGED = [("왼쪽", H_L), ("오른쪽", H_R)]


def pinch_skip():
    out = {frozenset((a, b)): "핀으로 이어진 짝: 따로 셈(핀 둘레 반지름 11 만 뺌)" for _, (a, _a), (b, _b) in PINNED}
    for nm, h in RINGED:
        for a in (f"{nm} 막대", f"{nm} 크랭크 핀 고리"):
            out[frozenset((a, f"{h} 앞 고리"))] = "규칙 셈으로 따로 셈(다음 줄)"
    own = "그 막대를 끼운 핀의 멈춤 고리(제 축에 끼운 고리라 사이에 손가락이 들 자리가 없음)"
    for nm in ("왼쪽", "오른쪽"):
        out[frozenset((f"{nm} 막대", f"{nm} 크랭크 핀 고리"))] = own
        out[frozenset((f"{nm} 막대", f"{nm} 가로대 핀 고리"))] = own
    return out


def nip_pose(a, e):
    q = head_y(a)
    out = {"L": (a, CL), "R": (180.0 - a, CR), "P": (psi(a), CP), "H": (0.0, (0.0, q))}
    for g, p, x in (("A", pin_l(a), -HW), ("B", pin_r(a), HW)):
        out[g] = (math.degrees(math.atan2(q - p[1], x - p[0])), p)
    return out


def loop_path():
    return X.Path("손잡이를 네 바퀴 돌려 톱니바퀴가 한 바퀴 돎", nip_pose, 0.0, 360.0, "loop", hand=[("P", (HANDLE_R, 0.0))],
                  same="톱니 비와 크랭크 반지름, 막대 길이로 정해지고 뽑기 오차에 안 바뀜")


WHY_PLAY = "구멍과 톱니의 놀음은 0.3 mm 아래라 윤곽 오차 0.3 mm 안에 듦"


def solids_for_finger(path, t, e):
    """끼임 자리 둘레의 입체만(빼는 것이 많을수록 손가락이 들어가기 쉬워 판정이 더 엄해짐)"""
    st, mv = statics(), movers(t)
    return [st[f"rf_{H_L}"], st[f"rf_{H_R}"], st[f"sk_{H_L}"], st[f"sk_{H_R}"],
            *[mv[k] for k in ("gearL", "gearR", "rodL", "rodR", "head", "ringpinL", "ringpinR", "ringhL", "ringhR", "pinL", "pinR")]]


def near_side(nm):
    """한쪽 크랭크 둘레의 입체(축 꼬치와 앞 고리, 톱니바퀴, 막대, 핀 꼬치와 핀 고리)만. 입체가 적을수록 손가락이 들어가기 쉬워 판정이 더 엄해짐.
    뺀 자리가 많아 자리마다 새로 만들지 않고 한 번 만든 것을 옮겨 씀"""
    left = nm == "왼쪽"
    h, c, side = (H_L, CL, -1) if left else (H_R, CR, 1)

    @lru_cache(None)
    def fixed():
        st = statics()
        return st[f"rf_{h}"], st[f"sk_{h}"], ring_solid((0.0, 0.0), Z_ROD1 + 0.2), sk_solid((0.0, 0.0), Z_GEAR0, SK_PIN)

    def solids(path, t, e):
        rf, sk, ring_, pin = fixed()
        p = pin_l(t) if left else pin_r(t)
        gear = place(_locals()["gl" if left else "gr"], t if left else 180.0 - t, c, Z_GEAR0)
        return [rf, sk, gear, rod_at(t, side), ring_.translate((p[0], p[1], 0.0)), pin.translate((p[0], p[1], 0.0))]
    return solids


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [loop_path()], skip=pinch_skip(), no_play={g: WHY_PLAY for g in "LRPABH"})


@lru_cache(None)
def ring_pinch(i):
    nm, h = RINGED[i]
    rod, ring_, front, gear = f"{nm} 막대", f"{nm} 크랭크 핀 고리", f"{h} 앞 고리", f"{nm} 톱니바퀴"

    def bodies(e):
        all_ = pinch_bodies(e)
        return {n: all_[n] for n in (rod, ring_, front, gear)}          # 톱니바퀴는 앞 고리를 둘러싼 면(가림 판정에 씀)
    skip = {frozenset((rod, ring_)): "그 막대를 끼운 핀의 멈춤 고리", frozenset((rod, gear)): "핀으로 이어진 짝(위에서 따로 셈)",
            frozenset((front, gear)): "톱니바퀴를 끼운 축의 고리(바퀴 홈 속)"}
    return X.Pinch(bodies, [loop_path()], skip=skip, no_play={g: WHY_PLAY for g in "LRPABH"},
                   rules=True, confirm=X.no_finger(near_side(nm)))


@lru_cache(None)
def pin_pinch(i):
    _, (a, pa), (b, pb) = PINNED[i]

    def bodies(e):
        all_ = pinch_bodies(e)
        return {n: (all_[n][0], all_[n][1].difference(circ(PIN_R, p)), all_[n][2]) for n, p in ((a, pa), (b, pb))}
    nm = PINNED[i][0].split()[0]
    conf = near_side(nm) if "크랭크" in PINNED[i][0] else solids_for_finger
    return X.Pinch(bodies, [loop_path()], no_play={g: WHY_PLAY for g in "LRPABH"}, rules=True, confirm=X.no_finger(conf))


# ═════════════════ 손 힘 ═════════════════
@lru_cache(None)
def load_n():
    """가로대를 오르내리는 데 버티는 힘 N: 움직이는 것의 무게(속이 찬 것으로) + 끝에 1 N"""
    vol = head_local().volume() + 2 * rod_local().volume()
    return 1.0 + vol * 1.24e-6 * 9.81


def state(a, mu):
    """자세 a 에서 손잡이 팔이 1 라디안 도는 동안 하는 일 N mm(짐 + 관절, 축, 톱니, 안내 마찰)"""
    d = 0.25
    dg = math.radians(1.0) * Z_N / Z_T                            # 손잡이 1 라디안에 바퀴 0.25 라디안
    W = load_n() + mu * 0.3                                       # 안내 꼬치에 0.3 N 으로 닿는 마찰까지
    q = head_y(a)
    dy = abs(head_y(a + d) - head_y(a - d)) / (2 * math.radians(d))       # 바퀴 1 라디안에 가로대 mm
    work, torque, axle = W * dy, [], []
    for side, p_ in ((-1, pin_l), (1, pin_r)):
        ang = lambda t: math.atan2(head_y(t) - p_(t)[1], side * HW - p_(t)[0])     # noqa: E731,B023
        dang = math.remainder(ang(a + d) - ang(a - d), 2 * math.pi) / (2 * math.radians(d))
        th = ang(a)
        T = W / 2 / abs(math.sin(th))                             # 막대 축 힘
        gear_dir = 1.0 if side < 0 else -1.0
        work += mu * T * K.TURN_D / 2 * (abs(dang - gear_dir) + abs(dang))     # 크랭크 핀과 가로대 핀의 관절
        p = p_(a)
        M = abs((p[0] - (CL if side < 0 else CR)[0]) * T * math.sin(th) - (p[1] - (CL if side < 0 else CR)[1]) * T * math.cos(th))
        torque.append(M)
        axle.append(T)
    ft_gg = torque[0] / (MOD * Z_T / 2)                           # 왼쪽 바퀴를 돌리는 톱니 힘
    ft_p = (torque[0] + torque[1]) / (MOD * Z_T / 2)              # 피니언이 오른쪽 바퀴를 돌리는 톱니 힘
    c20 = math.cos(math.radians(20.0))
    # 바퀴 축: 막대 힘은 구멍 앞(z)에서 걸려 두 끝이 받는 힘이 커짐
    z_in = (Z_GEAR0 + Z_CB) / 2
    half = (Z_CB - Z_GEAR0) / 2
    lever = 1.0 + 2 * ((Z_ROD0 + Z_ROD1) / 2 - z_in) / (2 * half)
    work += mu * K.TURN_D / 2 * (axle[0] * lever + ft_gg / c20 + axle[1] * lever + ft_p / c20 + ft_gg / c20)
    # 톱니가 비비는 손실: 마찰 곱하기 파이 곱하기 잇수의 역수 합
    work += mu * math.pi * (torque[0] * (2 / Z_T) + (torque[0] + torque[1]) * (1 / Z_T + 1 / Z_N))
    return work * dg + mu * K.TURN_D / 2 * (ft_p / c20) * 1.0     # 피니언 축 마찰(1 라디안)


@lru_cache(None)
def hand_need(mu, slant):
    """손잡이 꼬치를 돌리는 힘 N(가장 센 각). 피니언 축에 손 힘이 눌러 생기는 마찰까지"""
    worst = 0.0
    for a in range(0, 360, 3):
        k = HANDLE_R * math.cos(math.radians(slant)) - mu * K.TURN_D / 2 * 3.0     # 손 힘이 팔 앞에서 눌러 축 두 곳의 버팀이 커지는 몫(3배)
        if k <= 0:
            return math.inf
        worst = max(worst, state(float(a), mu) / k)
    return worst


def mu_lock(slant):
    """잠기기 시작하는 마찰: 필요한 손 힘이 100 N 을 넘는 값(반씩 좁힘, 3 까지)"""
    lo, hi = 0.0, 3.0
    for _ in range(12):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if hand_need(m, slant) <= 100.0 else (lo, m)
    return lo


# ═════════════════ 응력 ═════════════════
def gear_root():
    """피니언 이 하나의 뿌리 두께와 높이(mm): 이뿌리 원 조금 바깥의 호 길이"""
    g = teeth(Z_N, 0.0)
    rr = min(math.hypot(*p) for p in g.exterior.coords)
    arc = Point(0, 0).buffer(rr + 0.3, 2000).exterior.intersection(g)
    thick = max(q.length for q in getattr(arc, "geoms", [arc]))
    return thick, MOD * Z_N / 2 + MOD - rr


def tooth_fe():
    """손잡이 10 N 으로 미는데 바퀴가 붙들렸을 때 피니언 이 하나의 끝 가까이를 밈(평면 응력)"""
    g = pinion_plan()
    rp = MOD * Z_N / 2
    ang = math.radians(PHASE)                                  # teeth 를 돌린 만큼에 선 이 하나
    seg = Point(0, 0).buffer(rp, 2000).exterior.intersection(g)
    pts = [p for q in getattr(seg, "geoms", [seg]) for p in q.coords if abs(math.remainder(math.atan2(p[1], p[0]) - ang, 2 * math.pi)) < math.pi / Z_N]
    p = max(pts, key=lambda v: math.remainder(math.atan2(v[1], v[0]) - ang, 2 * math.pi))
    u = (math.sin(ang), -math.cos(ang))                        # 시계 쪽 접선(이 옆면에서 이 속으로)
    F = 10.0 * HANDLE_R / rp
    return X.plane_fe(g, [("edge", p, (F * u[0], F * u[1]), 0.6)], [(circ(K.TURN_D / 2 + 1.0), True, True)], Z_GEAR1 - Z_GEAR0, h=0.2)


def head_fe(load_xy, force):
    """가로대를 두 핀 구멍에서 붙들고 가운데 판의 한 곳을 50 뉴턴으로 밈(평면 응력)"""
    hold = [(circ(PIN_EYE - 0.8, (s_ * HW, 0)), True, True) for s_ in (-1, 1)]
    return X.plane_fe(head_plan(), [("edge", load_xy, force, 4.0)], hold, Z_GEAR1 - Z_GEAR0)


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    mid_rod = (Z_ROD0 + Z_ROD1) / 2
    z_in = (Z_GEAR0 + Z_CB) / 2
    mid_head = (Z_GEAR0 + Z_GEAR1) / 2
    grip = (Z_HANDLE1 + Z_A0 + SK_HANDLE) / 2
    rod_sec = box(-ROD_W / 2, 0, ROD_W / 2, Z_ROD1 - Z_ROD0)
    bot, top = head_plan().bounds[1], G_Y - Y_MIN + END_M
    return [("톱니바퀴 축 꼬치(바퀴를 50 뉴턴으로 누를 때)", X.skewer(H, z_in, d, "외팔"), X.LIM_SK),
            ("톱니바퀴 축 꼬치(막대 가운데를 50 뉴턴으로 밀어 두 축이 나눠 받을 때)", X.skewer(H / 2, mid_rod, d, "외팔"), X.LIM_SK),
            ("크랭크 핀 뿌리(같은 힘)", X.skewer(H / 2, mid_rod - Z_ARM1, d, "외팔"), X.LIM_SK),
            ("가로대 핀 뿌리(같은 힘)", X.skewer(H / 2, mid_rod - Z_ARM1, d, "외팔"), X.LIM_SK),
            ("안내 꼬치(가운데 판을 옆으로 50 뉴턴으로 밀 때, 이 꼬치가 다 받음)", X.skewer(H, mid_head, d, "외팔"), X.LIM_SK),
            ("손잡이 꼬치(손잡이 가운데를 10 뉴턴으로 밀 때)", X.skewer(10.0, grip - Z_HANDLE1, d, "외팔"), X.LIM_SK),
            ("피니언 축 꼬치(같은 힘이 젖히는 것)", X.skewer(10.0, grip, d, "외팔"), X.LIM_SK),
            ("연결 막대 구멍 둘레(50 뉴턴으로 당길 때)", X.KT_HOLE * H / ((2 * ROD_EYE - K.TURN_D) * (Z_ROD1 - Z_ROD0)), X.LIM_P),
            ("연결 막대 옆 굽힘(가운데를 50 뉴턴으로 밀 때)", H * L / 4 / X.zmod_axis(X.shell(rod_sec), 90.0), X.LIM_P),
            ("연결 막대 앞뒤 굽힘(가운데를 손가락 10 뉴턴으로 누를 때)", 10.0 * L / 4 / X.slab(ROD_W, Z_ROD1 - Z_ROD0), X.LIM_P),
            ("가로대 핀 구멍 둘레(50 뉴턴으로 당길 때)", X.KT_HOLE * H / ((2 * PIN_EYE - K.FIT_D) * (Z_ARM1 - Z_GEAR0)), X.LIM_P),
            ("가로대와 기둥(가운데 판 아래 끝을 50 뉴턴으로 누를 때, 두 핀이 버팀)", head_fe((0.0, bot), (0.0, H))),
            ("가로대와 기둥(가운데 판 위 끝을 50 뉴턴으로 누를 때)", head_fe((0.0, top), (0.0, -H))),
            ("가운데 판 옆 밀기(아래 끝을 50 뉴턴으로 밀 때)", head_fe((-PL_HW + 0.5, bot + PL_HW), (H, 0.0))),
            ("피니언 이 뿌리(바퀴가 붙들린 채 손잡이를 10 뉴턴으로 밀 때, 이 하나가 다 받음)", tooth_fe())]


# ═════════════════ 검사 ═════════════════
def lag_span(a, delta):
    """오른쪽 바퀴가 delta 도 처졌을 때 왼쪽·오른쪽 막대가 가리키는 가로대 끝 높이의 차"""
    p = pin_r(a, delta)
    yr = p[1] - math.sqrt(L * L - (p[0] - HW) ** 2)
    return abs(yr - head_y(a))


def head_singular(a):
    """가로대 (x, y, 돌림·HW)가 조금 움직일 때 두 막대 길이와 긴 구멍 조건이 얼마나 바뀌는지의 가장 작은 특이값"""
    y = head_y(a)
    J = []
    for s_, p in ((-1, pin_l(a)), (1, pin_r(a))):
        u = ((s_ * HW - p[0]) / L, (y - p[1]) / L)
        J.append([u[0], u[1], u[1] * s_])                        # 돌림 δ 는 핀을 위아래로 s·HW·δ 옮김
    J.append([1.0, 0.0, (G_Y - y) / HW])                        # 안내 꼬치 자리에서 옆으로 못 감
    return float(np.linalg.svd(np.array(J), compute_uv=False)[-1])


def check():
    rows = X.Rows()
    st = statics()
    worst, who, n = X.overlap(st, movers, POSES)
    rows.add("부품끼리 겹침 없음(크랭크 5도마다, 꼬치와 고리 포함)", worst <= X.TOL_V, f"{n}자세에서 가장 큰 겹침 {worst:.3f} 세제곱 mm {who}")

    X.print_rows(rows, PARTS)

    p1 = X.gear_play(teeth(Z_T, 0.0), teeth(Z_T, HALF), CL, CR, -1.0, 360.0 / Z_T, phase=180.0)
    p2 = X.gear_play(teeth(Z_T, HALF), teeth(Z_N, PHASE), CR, CP, -Z_T / Z_N, 360.0 / Z_T, phase=0.0)
    rows.add("두 톱니바퀴 맞물림: 모든 각에서 끼지 않고 이가 넘지 않음", 0.05 < p1[0] and p1[1] < 360.0 / Z_T / 2, f"헐거운 각 {p1[0]:.2f}에서 {p1[1]:.2f}도")
    rows.add("오른쪽 바퀴와 피니언 맞물림: 끼지 않고 이가 넘지 않음", 0.05 < p2[0] and p2[1] < 360.0 / Z_N / 2, f"피니언의 헐거운 각 {p2[0]:.2f}에서 {p2[1]:.2f}도")

    d1 = math.dist(CL, CR)
    d2 = math.dist(CR, CP)
    rows.add("축 자리가 뒤판 구멍이고 두 축 사이가 피치원과 맞음", abs(d1 - MOD * Z_T) < 1e-6 and abs(d2 - MOD * (Z_T + Z_N) / 2) < 1e-6,
             f"{H_L} {H_R} 사이 {d1:.1f}(피치 {MOD * Z_T:.1f}), {H_R} {H_P} 사이 {d2:.1f}(피치 {MOD * (Z_T + Z_N) / 2:.1f}), 원본 39.0 과 {d1 - 2 * M_GEAR_X:.1f} 차")

    err = max(max(abs(math.dist(pin_l(a), (-HW, head_y(a))) - L), abs(math.dist(pin_r(a), (HW, head_y(a))) - L)) for a in range(360))
    mir = max(abs(pin_l(a)[0] + pin_r(a)[0]) + abs(pin_l(a)[1] - pin_r(a)[1]) for a in range(360))
    rows.add("크랭크 핀이 거울이고 두 막대 길이가 늘 같음, 가로대는 수평인 채 가운데가 x 0", err < 1e-9 and mir < 1e-9, f"길이 어긋남 {err:.1e}, 거울 어긋남 {mir:.1e} mm, 가운데 판 x 0")
    tilt = [math.degrees(math.asin((pin_l(a)[0] + HW) / L)) for a in range(360)]
    stroke = Y_MAX - Y_MIN
    rows.add("움직임이 원본과 비슷함(속도 비 바퀴끼리 빼기 1, 피니언 4배, 막대 기울기, 왕복)", 18.0 <= stroke <= 36.0 and max(abs(t) for t in tilt) <= 22.0,
             f"왕복 {stroke:.1f} mm(원본 33.0), 막대 기울기 {min(tilt):.1f}에서 {max(tilt):.1f}도(원본 20.2까지), 가로대 높이 {Y_MIN:.1f}에서 {Y_MAX:.1f}")

    delta = p1[1] / 2
    span = max(lag_span(a, s * delta) for a in range(0, 360, 3) for s in (-1, 1))
    slack = 4 * (K.TURN_D - K.SKEWER_D) / 2
    rows.add("톱니 헐거움으로 생기는 좌우 어긋남이 핀 구멍 틈 안", span <= slack, f"바퀴가 {delta:.2f}도 처지면 가로대 두 끝 높이 차 {span:.2f} mm, 도는 구멍 네 곳의 틈 합 {slack:.2f} mm")

    lo_end, hi_end = G_Y - Y_MAX - END_M, G_Y - Y_MIN + END_M          # 가운데 판 끝(두 핀 가운데에서)
    bot = min(Y_MIN + lo_end, Y_MIN - DROP - PIN_EYE)
    ring_in = min(END_M - K.RING_OD / 2, PL_HW - K.RING_OD / 2)
    rows.add("안내 꼬치가 늘 긴 구멍 속이고 앞 고리는 늘 판 안에 있음, 가로대 밑은 바닥판과 16 mm 넘게 떨어짐",
             0.3 <= (SLOT_W - K.SKEWER_D) / 2 <= 0.8 and ring_in >= 0.5 and bot - K.BASE_TOP >= 16.0,
             f"긴 구멍 {SLOT_W:g}에 꼬치 {K.SKEWER_D:g}(한쪽 틈 {(SLOT_W - K.SKEWER_D) / 2:.2f}), 고리가 판 가장자리에서 {ring_in:.1f} mm 안, 바닥판까지 {bot - K.BASE_TOP:.1f} mm")
    low = min(head_singular(a) for a in range(0, 360, 3))
    rows.add("가로대 자리가 한 가지로 정해짐(두 막대 길이와 안내 꼬치 하나, 잠기는 자세 없음)", low >= 0.3,
             f"세 조건의 가장 작은 특이값 {low:.2f}(0 이면 흔들림, 돌림은 1 라디안을 {HW:g} mm 로 셈)")
    gtop = max(Y_ALL) + hi_end
    reach = math.dist((0.0, gtop - PL_HW), CL) - PL_HW - (MOD * Z_T / 2 + MOD)
    rows.add("가운데 판 윗끝이 톱니바퀴와 떨어짐", reach >= 10.0, f"가장 가까울 때 {reach:.1f} mm")

    # 손잡이를 어느 각에 끼워도 걸리지 않는가(이 24도와 육각 60도의 조합은 12도 간격)
    hit_off = []
    others_keys = ("rodL", "rodR", "gearL", "gearR", "head", "pinL", "pinR", "ringpinL", "ringpinR", "hpinL", "hpinR", "ringhL", "ringhR")
    for off in range(0, 360, 12):
        bad = 0.0
        for a in range(0, 360, 10):
            m = movers(float(a), float(off))
            for nm in others_keys:
                bad = max(bad, X.hit(m["arm"], m[nm]), X.hit(m["handle"], m[nm]))
            bad = max([bad] + [X.hit(m[k], o) for k in ("arm", "handle") for o in st.values()])
        if bad > X.TOL_V:
            hit_off.append(off)
    rows.add("손잡이 팔을 조립 자세에서 가장 오른쪽에 끼우면(육각으로 고르면 어긋남은 24도까지) 안 걸림", not [o for o in hit_off if min(o, 360 - o) <= 24], "12도씩 어긋나게 끼워 본 결과 걸리는 각: " + (", ".join(str(o) for o in hit_off) if hit_off else "없음"))

    near = min((X.finger_gap(handle_xy(a), K.SKEWER_D / 2, Z_A0 + SK_HANDLE, {k: v for k, v in {**st, **movers(a)}.items() if k not in ("handle", "arm")}) for a in POSES[::3]), key=lambda r: r[0])
    rows.add("손잡이를 쥔 손가락(지름 16)이 다른 것과 떨어짐, 손잡이 반지름 18 mm 이상", near[0] >= X.FING_NEED and HANDLE_R >= 18.0,
             f"가장 가까운 거리 {near[0]:.1f} mm(40 이면 그 안에 아무것도 없음), 반지름 {HANDLE_R:g}")

    stick = {"바퀴 축": SK_AXLE - K.BOARD_T, "피니언 축": SK_P - K.BOARD_T, "안내 꼬치": SK_G - K.BOARD_T, "손잡이(팔 앞으로)": Z_A0 + SK_HANDLE - Z_HANDLE1}
    rows.add("꼬치가 뒤판(손잡이는 팔) 앞으로 40 mm 이내", max(stick.values()) <= 40.0, ", ".join(f"{k} {v:.0f}" for k, v in stick.items()))
    stack = [("플라이휠", Z_FW0, Z_FW1), ("바퀴 톱니", Z_GEAR0, Z_GEAR1), ("핀 턱", Z_GEAR1, Z_ARM1), ("막대", Z_ROD0, Z_ROD1)]
    gaps = [stack[i + 1][1] - stack[i][2] for i in range(len(stack) - 1)]
    rows.add("앞뒤 층이 겹치지 않고 이어짐, 핀 꼬치가 물리는 길이", min(gaps) >= -1e-9 and max(gaps) <= 0.5 and Z_GEAR0 + min(SK_PIN, SK_HEAD) >= Z_ROD1 + 1.5 and SK_G - K.BOARD_T >= Z_GEAR1 + 1.8,
             ", ".join(f"{n} {a:g}에서 {b:g}" for n, a, b in stack) + f"; 크랭크 핀과 가로대 핀 물림 {Z_ARM1 - Z_GEAR0:g} mm, 가로대는 톱니바퀴 층")

    need = {m: {"바로": hand_need(m, 0.0), "15도 비스듬히": hand_need(m, 15.0)} for m in X.MUS}
    rows.add(*X.hand_row({"손잡이 돌리기(가로대를 1 뉴턴으로 버티고 무게와 관절, 톱니 마찰 포함)": need}))
    rows.add(*X.lock_row({"손잡이 돌리기": {"바로": mu_lock(0.0), "15도 비스듬히": mu_lock(15.0)}}))
    jobs = [*X.pinch_jobs("nip()", 4), *[j for i in range(len(PINNED)) for j in X.pinch_jobs(f"pin_pinch({i})", 1)],
            *[j for i in range(len(RINGED)) for j in X.pinch_jobs(f"ring_pinch({i})", 1)]]
    J, cpu = X.run_jobs(__file__, jobs)
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 톱니 맞물림 자리, 바퀴와 막대와 가로대와 바닥판(핀으로 이어진 짝과 축 앞 고리 짝은 다음 줄)")
    for i, (nm, h) in enumerate(RINGED):
        rows.pinch(ring_pinch(i).merge([J[j] for j in X.pinch_jobs(f"ring_pinch({i})", 1)]), f"손가락 끼임: {nm} 막대와 핀 고리가 {h} 앞 고리 위를 지남")
    for i, (nm, *_q) in enumerate(PINNED):
        rows.pinch(pin_pinch(i).merge([J[j] for j in X.pinch_jobs(f"pin_pinch({i})", 1)]), f"손가락 끼임: {nm}으로 이어진 짝(핀 둘레 반지름 11 만 뺌)")
    rows.stress(stress_rows(), note="손으로 돌리거나 손가락으로 막대를 누르는 힘은 10 뉴턴, 잡고 밀거나 당기는 힘은 50 뉴턴")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
def plans(a):
    """정면 평면 모양(뒤판 좌표)"""
    def put(g, deg, p):
        return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), *p)
    y = head_y(a)
    rods = []
    for s in (-1, 1):
        p = pin_l(a) if s < 0 else pin_r(a)
        rods.append(put(rod_plan(), math.degrees(math.atan2(y - p[1], s * HW - p[0])), p))
    return dict(gl=put(gear_plan(0.0), a, CL), cl=put(boss_plan(), a, CL), gr=put(gear_plan(HALF), 180.0 - a, CR), cr=put(boss_plan(), 180.0 - a, CR),
                fly=put(fly_plan(), psi(a), CP), pin=put(pinion_plan(), psi(a), CP), arm=put(arm_outline(), psi(a), CP),
                rods=rods, head=put(head_plan(), 0.0, (0.0, y)))


def draw_assembly():
    a = -40.0
    p = plans(a)
    f = K.Fig(1100, 960)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.at(540, 850, 4.3)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.printed(p["fly"], 0.45)
    for k in ("gl", "gr", "pin"):
        f.printed(p[k], 0.75)
    f.printed(p["head"], 0.95, "hp2")
    for k in ("cl", "cr", "arm"):
        f.printed(p[k], 1.0, "hp2")
    for r in p["rods"]:
        f.printed(r, 0.8)
    for h in (H_L, H_R, H_P, H_G):
        f.skewer_end(*K.hole(h), name=h, dy=6.5)
    for q in (pin_l(a), pin_r(a), (-HW, head_y(a)), (HW, head_y(a)), handle_xy(a)):
        f.skewer_end(q[0], q[1], name="")
    f.arc_arrow(CL[0], CL[1], 25, 70, 130)
    f.arc_arrow(CR[0], CR[1], 25, 110, 50)
    y = head_y(a)
    f.line(12, G_Y - 18, 12, G_Y + 10, "arr", True, True)
    f.label(CL[0], CL[1] + 34, -70, 185, "톱니바퀴(60개 이) 둘", "end", "s")
    f.label(*pin_l(a), -84, 108, "크랭크 핀", "end", "s")
    f.label((pin_l(a)[0] - HW) / 2, (pin_l(a)[1] + y) / 2, -84, 84, "같은 길이 막대 둘", "end", "s")
    f.label(-24, y - 11, -68, 46, "가로대(U 자 꼴)", "end", "s")
    f.label(0, G_Y - Y_MAX - 1 + y, -68, 28, "피스톤 막대(가운데 판)", "end", "s")
    f.label(*K.hole(H_G), 52, 26, "안내 꼬치(누르개)", "start", "s")
    f.label(*handle_xy(a), 84, 66, "손잡이(돌려요)", "start", "s")
    f.label(CP[0] - 6, CP[1] - 17, 58, 46, "플라이휠·피니언", "start", "s")
    f.text(20, 935, "파란 글자 = 꼬치를 꽂는 구멍. 회색 갈색 원 = 꼬치 끝. 가운데 판은 옆으로 흔들리지 않고 위아래로만 움직여요.", "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1100, 840)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품(위에서 본 모습)과 치수(mm)", "h", "start", px=True)

    def title(x, y, s):
        f.text(x, y, s, "t", "middle", px=True)

    title(190, 70, "톱니바퀴 왼쪽(이가 핀 쪽)")
    f.at(170, 200, 2.3)
    f.printed(gear_plan(0.0))
    f.printed(boss_plan(), 1.0, "hp2")
    f.dimension(0, -12, RC, -12, f"{RC:g}", off=(0, 14))
    title(520, 70, "톱니바퀴 오른쪽(골이 핀 쪽)")
    f.at(500, 200, 2.3)
    f.printed(gear_plan(HALF))
    f.printed(boss_plan(), 1.0, "hp2")
    f.dimension(-MOD * Z_T / 2, -46, MOD * Z_T / 2, -46, f"피치 지름 {MOD * Z_T:g}", off=(0, 14))
    title(880, 70, "피니언 + 플라이휠")
    f.at(880, 200, 4.0)
    f.printed(fly_plan(), 0.6)
    f.printed(pinion_plan(), 1.0, "hp2")
    f.path(hex_at().difference(K.turn_hole()), "#fdba74", "#b45309", 1.0)
    f.dimension(-FW_R, -28, FW_R, -28, f"{2 * FW_R:g}", off=(0, 14))

    title(190, 350, "손잡이 팔")
    f.at(140, 420, 4.4)
    f.printed(arm_outline().difference(K.turn_hole()))
    f.path(hex_at(grow=HEX_FIT), "none", "#334155", 1.0, dash="3 2")
    f.dimension(0, -13, HANDLE_R, -13, f"{HANDLE_R:g}", off=(0, 14))
    title(540, 350, "연결 막대 2개")
    f.at(430, 420, 4.4)
    f.printed(rod_plan())
    f.dimension(0, -11, L, -11, f"{L:g}", off=(0, 14))
    title(190, 530, "가로대 + 피스톤 막대(가운데 판)")
    f.at(190, 610, 3.6)
    f.printed(head_plan())
    f.dimension(-HW, -DROP - PIN_EYE - 3, HW, -DROP - PIN_EYE - 3, f"{2 * HW:g}", off=(0, 14))
    f.dimension(HW + 12, G_Y - Y_MAX - END_M, HW + 12, G_Y - Y_MIN + END_M, f"{Y_MAX - Y_MIN + 2 * END_M:.1f}", off=(16, 0))
    K.notes(f, 500, [f"꼬치 자르기(지름 5 mm):", f"  {CUT_TXT}", "멈춤 고리:", f"  2 mm {RINGS[2]}개"], x=520)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    p = plans(ASM)
    wheels = [p["gl"], p["cl"], p["gr"], p["cr"]]
    fp = [p["fly"], p["pin"]]
    ax = [H_L, H_R, H_P]
    steps = [
        dict(cap=Tx[0], sk=[H_G]),
        dict(cap=Tx[1], sk_old=[H_G], sk=ax),
        dict(cap=Tx[2], new=fp, sk_old=ax + [H_G]),
        dict(cap=Tx[3], old=fp, new=wheels, sk_old=ax + [H_G]),
        dict(cap=Tx[4], old=fp + wheels, new=[p["head"]], sk_old=[H_G]),
        dict(cap=Tx[5], old=fp + wheels + [p["head"]], new=p["rods"], sk_old=[H_G]),
        dict(cap=Tx[6], old=fp + wheels + [p["head"], *p["rods"]], new=[p["arm"]], sk_old=[H_G]),
        dict(cap=Tx[7], old=fp + wheels + [p["head"], *p["rods"], p["arm"]], sk_old=[H_G], spin=[(CP[0], CP[1], 18, 40, 140)], arrows=[(12, 32, 12, 64)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 파란 글자 = 꽂는 구멍 이름. 두 크랭크 핀이 바깥, 손잡이가 오른쪽인 자세로 그렸어요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    Tx = GUIDE["steps"]
    st = statics()
    mv = movers(ASM)
    pr = lambda f_, m: dict(kind="print", file=f"328-{f_}.stl", solid=m)             # noqa: E731
    sk = lambda ln, m, at=None: dict(kind="skewer", len=ln, solid=m, **({"at": at} if at else {}))   # noqa: E731
    rg = lambda m, t=2: dict(kind="ring", t=t, solid=m)                              # noqa: E731
    return dict(turn=0, view=dict(az=-24, el=18, zoom=1.15), steps=[
        dict(text="무대를 바로 세워요. 두 톱니바퀴, 손잡이, 안내 꼬치의 자리를 구멍 이름으로 찾아 둬요.", add=[]),
        dict(text=Tx[0], add=[sk(SK_G, st[f"sk_{H_G}"], H_G), rg(st[f"r2_{H_G}"])]),
        dict(text=Tx[1], add=[sk(SK_AXLE, st[f"sk_{H_L}"], H_L), sk(SK_AXLE, st[f"sk_{H_R}"], H_R), sk(SK_P, st["sk_P"], H_P),
                              rg(st[f"r2_{H_L}"]), rg(st[f"r2_{H_R}"])]),
        dict(text=Tx[2], add=[pr("pinion", mv["pinion"])]),
        dict(text=Tx[3], add=[pr("gear-left", mv["gearL"]), pr("gear-right", mv["gearR"]), sk(SK_PIN, mv["pinL"]), sk(SK_PIN, mv["pinR"]),
                              rg(st[f"rf_{H_L}"]), rg(st[f"rf_{H_R}"])]),
        dict(text=Tx[4], add=[pr("crosshead", mv["head"]), sk(SK_HEAD, mv["hpinL"]), sk(SK_HEAD, mv["hpinR"]), rg(st[f"rf_{H_G}"])]),
        dict(text=Tx[5], add=[pr("rod", mv["rodL"]), pr("rod", mv["rodR"]), rg(mv["ringpinL"]), rg(mv["ringpinR"]), rg(mv["ringhL"]), rg(mv["ringhR"])]),
        dict(text=Tx[6], add=[pr("handle", mv["arm"]), rg(st["r_Pf"]), sk(SK_HANDLE, mv["handle"])]),
        dict(text=Tx[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
