# 080 갈고리 폴로 올리는 홈 랙(구멍판 방식) — 흔들 레버 · 갈고리 폴 2개(X 자) · 가운데 홈이 뚫린 톱니 막대
# 3D 모델 src/mm507/models/m080.ts, 키트 src/mm507/kit/k080.ts, 설계표 docs/mm507-sheets/080.md. 좌표 mm = 모델 × 50.
#   x 오른쪽 +, y 위 +(책상 0), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 원리(모델과 같음): 레버가 받침 꼬치(K11) 둘레를 흔들리면, 레버의 두 핀에 매달린 갈고리 폴 둘이 X 자로 엇갈려 내려가
#   반대쪽 톱니 밑에 걸려요. 올라가는 쪽 폴이 막대를 끌어 올리고, 내려가는 쪽 폴은 톱니 비탈을 타고 미끄러져 내려가
#   다음 톱니 밑으로 떨어져요. 레버를 반 번 흔들 때마다 톱니 2개, 한 번 왕복에 톱니 4개(모델과 같음).
#   레버를 놓으면 막대가 조금(톱니 하나보다 덜) 내려앉다가 두 갈고리가 함께 받쳐서 멈춰요(레버가 조금 기울다 멈춤).
# 출력으로 바꾼 곳:
#   · 홈 속 안내 블록 대신 두 번째 꼬치(K6)를 홈에 꿰었어요. 받침 꼬치와 50 mm 떨어져 있어 막대가 기울어 끼지 않아요.
#   · 덮개 판 대신 두 꼬치 앞에 멈춤 고리를 끼워 막대를 붙잡아요. 레버 끝의 공 대신 꼬치 손잡이를 세웠어요.
#   · 톱니를 키웠어요(간격 4.5 → 5 mm, 깊이 2.25 → 3 mm). 폴은 제 무게로 톱니 쪽으로 기울어요.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 80
NAME = "갈고리 폴로 올리는 홈 랙"
MODEL = "m080"

DEG = math.pi / 180

# ── 3D 모델 값(k080.ts K80, ×50) ──
M_O = (0.0, 2.13 * 50)          # 받침 핀(106.5)
M_A = 0.45 * 50                 # 받침 핀 → 폴 핀 22.5
M_L = 1.14 * 50                 # 폴 핀 → 갈고리 끝 57
M_P = 0.09 * 50                 # 톱니 간격 4.5
M_DEPTH = 0.045 * 50            # 톱니 깊이 2.25
M_WR = 0.21 * 50                # 이뿌리 반폭 10.5
M_J = 2                         # 반 번 흔들 때 넘기는 톱니
M_PHI = 12.32                   # 레버 흔들림(±도)

# ── 구멍판 위 자리 ──
PIV_H = "K11"                   # 받침 꼬치(레버가 돌고, 막대 홈 위쪽을 꿰어요)
LOW_H = "K6"                    # 안내 꼬치(막대 홈 아래쪽을 꿰어요)
O = K.hole(PIV_H)               # (0, 120)
GL = K.hole(LOW_H)              # (0, 70)

# ── 레버·폴 ──
A = M_A                         # 22.5 받침 → 폴 핀
L = M_L                         # 57 폴 핀 → 갈고리 끝
HR = 45.0                       # 받침 → 손잡이 꼬치
P = 5.0                         # 톱니 간격
DEP = 3.0                       # 톱니 깊이
WR = M_WR                       # 10.5 이뿌리 반폭
WT = WR + DEP                   # 13.5 이끝 반폭
J = M_J
EPS = 4.0                       # 헛걸음(갈고리가 톱니 밑으로 더 내려가는 여유: 젖혀진 코가 이끝을 넘어 안쪽으로 들어올 자리.
                                #   흉내로 재면 2.5 mm 밑으로는 톱니를 놓쳐요 — 레버를 덜 흔들어도 되게 넉넉히)
S_PIN = J * P + EPS             # 폴 핀의 위아래 행정 12.5
PHI = math.degrees(math.asin(S_PIN / (2 * A)))      # 레버 흔들림 ±16.1°(멈춤 꼬치가 정함)
PSI0 = math.degrees(math.asin((WR + A) / L))         # 레버가 수평일 때 폴 기울기(세로에서) 35.4°
NT = 10                         # 한쪽 톱니 수

# 갈고리 코(뿌리 구석을 원점, 바깥 +x, 위 +y): 윗면 4° 물러남, 아랫면 40° 쐐기, 바깥 덩어리
NOSE_REL = [(0.0, 0.0), (9.0, -9.0 * math.tan(4 * DEG)), (9.0, -7.0), (4.0, -7.0), (4.0, -4.0 * math.tan(40 * DEG))]
NOSE_C = (6.5, -3.5)            # 코 덩어리 가운데(판이 이어지는 곳)
EYE_R = 5.5
BAR_W = 6.0
# ── 앞뒤(z) 쌓기(뒤판 앞면 0) ──
Z_R0 = (0.0, 2.0)               # K11 뒤 고리
Z_LV = (2.0, 10.0)              # 레버 판
Z_R1 = (10.0, 12.0)             # K11 레버 앞 고리
Z_RK = (12.0, 20.0)             # 막대
Z_RF = (20.0, 22.0)             # K11·K6 앞 고리
Z_P1 = (20.5, 24.5)             # 왼쪽 핀 폴 판
Z_P2 = (25.0, 29.0)             # 오른쪽 핀 폴 판
Z_NOSE0 = 12.5                  # 갈고리 코 뒤끝(막대 층)
Z_B1 = 20.5                     # 왼쪽 핀 돋을 앞끝(폴 판이 얹힘)
Z_B2 = 25.0                     # 오른쪽 핀 돋을 앞끝
Z_PR1 = (24.5, 26.5)            # 왼쪽 핀 앞 고리
Z_PR2 = (29.0, 31.0)            # 오른쪽 핀 앞 고리
Z_HB = 22.0                     # 손잡이 돋을 앞끝
Z_HH = 12.0                     # 손잡이 꼬치 구멍 바닥(꼬치 뒤끝)
BOSS_R = 5.5                    # 레버 판 속 돋을 둘레
BOSS_UP = 5.1                   # 앞으로 솟은 돋을(판보다 가늘게: 옆면이 겹치지 않게)
HB_R = 5.5
HUB_R = 9.0
END_R = 5.0
# ── 꼬치(길이, 뒤판 앞면 기준 z 범위) ──
SK_PIV = (30, -6.0, 24.0)       # K11
SK_LOW = (30, -6.0, 24.0)       # K6
SK_PIN = (30, 2.0, 32.0)        # 레버 핀(2개)
SK_HAN = (40, Z_HH, Z_HH + 40)  # 손잡이(2개)
SK_STOP = (20, -6.0, 14.0)      # 멈춤 꼬치(2개)
STOP_H = ("I9", "M9")           # 레버가 흔들리는 폭을 정하는 멈춤 꼬치
STOPS = (K.hole(STOP_H[0]), K.hole(STOP_H[1]))
LUG_AT = (20.0, 6.0)            # 레버 아래 턱(받침에서 가로 20, 아래 6)
SKEWERS = [
    dict(len=30, count=2, use="받침 꼬치(레버가 돌아요)·안내 꼬치(막대 홈을 꿰어요)", at=[PIV_H, LOW_H]),
    dict(len=20, count=2, use="멈춤 꼬치(레버 아래 턱이 닿아 흔들리는 폭을 정해요)", at=list(STOP_H)),
    dict(len=30, count=2, use="레버 핀(폴을 매달아요, 레버 구멍에 꼭 끼워요)", at=[]),
    dict(len=40, count=2, use="손잡이(레버 양 끝 구멍에 꼭 끼워요)", at=[]),
]
RINGS = {2: 6, 4: 3}            # K11 셋(2), K6 앞 하나(2)와 뒤 셋(4), 핀 앞 둘(2)
BUY = []

# 막대(홈 랙)
SLOT_HW = K.TURN_D / 2
REST = (K.TURN_D - K.SKEWER_D) / 2
LIFT_SLOT = 47.0                # 홈 아래 끝이 K6 에 닿는 올림
SLOT_TOP_C = O[1] - REST        # 쉴 때 홈 위 끝이 받침 꼬치에 얹힘
SLOT_BOT_C = GL[1] + REST - LIFT_SLOT
RACK_TOP = SLOT_TOP_C + SLOT_HW + 3.5
RACK_BOT = SLOT_BOT_C - SLOT_HW - 3.5
HEAD_W = 13.0
HEAD_H = 12.0

G_ACC = 9.81e-3                 # N/g
RHO_PLA = 1.24e-3               # g/mm³
FILL = 0.55                     # 채움 20 %·벽 3겹일 때 실제 무게 / 꽉 찬 무게(어림)
MU = 0.5                        # 마찰 계수(넉넉하게)
TOL = 1e-4                      # 평면 겹침 허용(제곱 mm)


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n)


def rotp(p, deg, c=(0.0, 0.0)):
    x, y = p[0] - c[0], p[1] - c[1]
    ca, sa = math.cos(deg * DEG), math.sin(deg * DEG)
    return (c[0] + x * ca - y * sa, c[1] + x * sa + y * ca)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def vol(m):
    return float(m.volume())


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(048 방식)"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def tip_y_nom(phi):
    """왼쪽 핀 폴(오른쪽 톱니)의 끝이 이뿌리 구석에 있을 때 끝 높이"""
    py = O[1] - A * math.sin(phi * DEG)
    return py - math.sqrt(L * L - (WR + A * math.cos(phi * DEG)) ** 2)


YF0 = tip_y_nom(-PHI) + 0.3     # 맨 위 톱니 아랫면(쉴 때): 왼쪽 핀 폴이 가장 높을 때 끝보다 0.3 위
FACES = [YF0 - k * P for k in range(NT)]


# ═════════════════ 막대(홈 랙) ═════════════════
@lru_cache(None)
def rack_outline():
    """쉴 때 막대 바깥 윤곽(조립 좌표). 톱니: 아래를 보는 평평한 면 + 그 위 비탈"""
    right = [(WR, RACK_BOT)]
    for k in range(NT - 1, -1, -1):
        right += [(WR, FACES[k]), (WT, FACES[k])]
    right.append((WR, FACES[0] + P))
    y0 = RACK_TOP - HEAD_H
    right.append((WR, y0))
    for i in range(1, 7):
        t = i / 6
        right.append((WR + (HEAD_W - WR) * t * t, y0 + HEAD_H * t))
    left = [(-x, y) for x, y in reversed(right)]
    return Polygon(right + left).buffer(0)


def slot_shape():
    return K.stadium((0.0, SLOT_BOT_C), (0.0, SLOT_TOP_C), 2 * SLOT_HW)


@lru_cache(None)
def rack_plan():
    return rack_outline().difference(slot_shape()).buffer(0)


def rack_at(Y, dx=0.0):
    return affinity.translate(rack_plan(), dx, Y)


@lru_cache(None)
def rack_asm():
    return K.prism(rack_plan(), *Z_RK)


def rack_solid(Y, dx=0.0):
    return rack_asm().translate((dx, Y, 0.0))


def rack_print():
    return _place(rack_asm())


# ═════════════════ 갈고리 폴 ═════════════════
def _rel_to_local(r, mirror):
    """뿌리 구석 기준 점 → 폴 자리(핀 원점, 폴이 똑바로 아래를 볼 때 끝이 (0, −L))"""
    x, y = rotp(r, -PSI0)
    q = (x, y - L)
    return (-q[0], q[1]) if mirror else q


@lru_cache(None)
def nose_local(i):
    return Polygon([_rel_to_local(r, i == 1) for r in NOSE_REL])


@lru_cache(None)
def pawl_plate_local(i, holed=True):
    c = _rel_to_local(NOSE_C, i == 1)
    g = unary_union([circ(EYE_R), K.stadium((0.0, 0.0), c, BAR_W), nose_local(i).buffer(0.3, join_style=2)])
    if holed:
        g = g.difference(K.turn_hole())
    return g.buffer(0)


@lru_cache(None)
def pawl_local_asm(i):
    zp = Z_P1 if i == 0 else Z_P2
    m = K.prism(pawl_plate_local(i), *zp) + K.prism(nose_local(i), Z_NOSE0, zp[0] + 0.5)
    return m


def pins(phi, dpin=((0.0, 0.0), (0.0, 0.0))):
    c, s = math.cos(phi * DEG), math.sin(phi * DEG)
    return ((O[0] - A * c + dpin[0][0], O[1] - A * s + dpin[0][1]),
            (O[0] + A * c + dpin[1][0], O[1] + A * s + dpin[1][1]))


def pawl_turn(i, psi):
    """폴 자리 회전각(반시계 +): 왼쪽 핀 폴은 +psi, 오른쪽 핀 폴은 −psi(둘 다 psi 가 크면 바깥으로 젖혀짐)"""
    return psi if i == 0 else -psi


def nose_at(i, phi, psi, dpin=((0.0, 0.0), (0.0, 0.0))):
    p = pins(phi, dpin)[i]
    return affinity.translate(affinity.rotate(nose_local(i), pawl_turn(i, psi), origin=(0, 0)), *p)


def pawl_plate_at(i, phi, psi):
    p = pins(phi)[i]
    return affinity.translate(affinity.rotate(pawl_plate_local(i), pawl_turn(i, psi), origin=(0, 0)), *p)


def tip_at(i, phi, psi, dpin=((0.0, 0.0), (0.0, 0.0))):
    p = pins(phi, dpin)[i]
    t = rotp(_rel_to_local((0.0, 0.0), i == 1), pawl_turn(i, psi))
    return (p[0] + t[0], p[1] + t[1])


def pawl_solid(i, phi, psi):
    p = pins(phi)[i]
    return pawl_local_asm(i).rotate((0.0, 0.0, pawl_turn(i, psi))).translate((p[0], p[1], 0.0))


def pawl_print(i):
    return _place(pawl_local_asm(i).rotate((180.0, 0.0, 0.0)))


# ═════════════════ 흔들 레버 ═════════════════
def lug_r():
    """레버 아래 턱(둥근 덩어리)의 반지름: 레버가 PHI 만큼 기울 때 멈춤 꼬치에 꼭 닿게"""
    c = rotp((O[0] - LUG_AT[0], O[1] - LUG_AT[1]), PHI, O)
    return math.dist(c, STOPS[0]) - K.SKEWER_D / 2


@lru_cache(None)
def lever_plan0():
    """레버가 수평일 때 판 모양(구멍 없음): 가운데가 굵은 막대 + 핀 돋을·손잡이 돋을 + 멈춤 꼬치에 닿는 아래 턱 2개"""
    bar = unary_union([circ(HUB_R, O), circ(END_R, (O[0] - HR, O[1])), circ(END_R, (O[0] + HR, O[1]))]).convex_hull
    bosses = [circ(BOSS_R, (O[0] + s * A, O[1])) for s in (-1, 1)] + [circ(HB_R, (O[0] + s * HR, O[1])) for s in (-1, 1)]
    lugs = [circ(lug_r(), (O[0] + s * LUG_AT[0], O[1] - LUG_AT[1]), 96) for s in (-1, 1)]
    return unary_union([bar] + bosses + lugs).buffer(0)


@lru_cache(None)
def lever_asm():
    m = K.prism(lever_plan0(), *Z_LV)
    m = m + K.prism(circ(BOSS_UP, (O[0] - A, O[1])), Z_LV[1] - 0.5, Z_B1) + K.prism(circ(BOSS_UP, (O[0] + A, O[1])), Z_LV[1] - 0.5, Z_B2)
    for s in (-1, 1):
        m = m + K.prism(circ(BOSS_UP, (O[0] + s * HR, O[1])), Z_LV[1] - 0.5, Z_HB)
    m = m - K.prism(K.turn_hole(*O), Z_LV[0] - 1, Z_LV[1] + 1)
    for s in (-1, 1):
        m = m - K.prism(K.fit_hole(O[0] + s * A, O[1]), Z_LV[0] - 1, Z_B2 + 1)
        m = m - K.prism(K.fit_hole(O[0] + s * HR, O[1]), Z_HH, Z_HB + 1)
    return m


def lever_solid(phi):
    return lever_asm().translate((-O[0], -O[1], 0.0)).rotate((0.0, 0.0, phi)).translate((O[0], O[1], 0.0))


def lever_print():
    return _place(lever_asm())


def lever_rack_layer(phi):
    """막대 층(z 12~20)에 들어오는 레버 돋을(핀 둘레) 평면 모양"""
    return unary_union([circ(BOSS_R, p) for p in pins(phi)])


def handle_xy(phi):
    return [rotp((O[0] + s * HR, O[1]), phi, O) for s in (-1, 1)]


def pin_skewers(phi):
    return [_sk(*p, SK_PIN[1], SK_PIN[2]) for p in pins(phi)]


def handle_skewers(phi):
    return [_sk(*h, SK_HAN[1], SK_HAN[2]) for h in handle_xy(phi)]


PARTS = [
    dict(file="080-rack.stl", label="홈 랙 막대(톱니 + 가운데 긴 홈)", count=1, make=rack_print, pose="납작하게 눕혀 뽑아요(서포트 없음)"),
    dict(file="080-lever.stl", label="흔들 레버(핀 돋을 2개 + 손잡이 돋을 2개)", count=1, make=lever_print,
         pose="뒤판 쪽 평평한 면을 바닥에 놓고 돋을이 위로 서게 뽑아요(서포트 없음)"),
    dict(file="080-pawl-left.stl", label="왼쪽 핀 폴(오른쪽 톱니에 걸림)", count=1, make=lambda: pawl_print(0),
         pose="앞면(판의 넓은 면)을 바닥에 놓고 갈고리 코가 위로 서게 뽑아요(서포트 없음)"),
    dict(file="080-pawl-right.stl", label="오른쪽 핀 폴(왼쪽 톱니에 걸림)", count=1, make=lambda: pawl_print(1),
         pose="앞면(판의 넓은 면)을 바닥에 놓고 갈고리 코가 위로 서게 뽑아요(서포트 없음)"),
]


# ═════════════════ 움직임 흉내(막대 층 평면에서 실제 윤곽을 움직여 봄) ═════════════════
SK_CIRC = unary_union([circ(K.SKEWER_D / 2, O, 48), circ(K.SKEWER_D / 2, GL, 48)])
PSI_MIN = PSI0 - 25.0
PSI_MAX = PSI0 + 40.0
PSI_TRY = (0.0, -0.05, 0.05, -0.1, 0.1, -0.2, 0.2, -0.4, 0.4, -0.8, 0.8)


class Sim:
    """레버 각 phi(반시계 +, 오른쪽이 올라감), 막대 올림 Y, 두 폴 기울기 psi[0](왼쪽 핀), psi[1](오른쪽 핀).
    dx = 막대가 옆으로 비켜 있는 양, dpin = 두 핀 자리 어긋남(꼬치 놀음 흉내)"""

    def __init__(self, dx=0.0, dpin=((0.0, 0.0), (0.0, 0.0)), phi0=None):
        self.dx, self.dpin = dx, dpin
        self.phi = -PHI if phi0 is None else phi0
        self.Y = 0.0
        self.psi = [PSI0 + 12.0, PSI0 + 12.0]
        self.bad = []
        self._rk = {}
        self.relax()

    def rack(self, Y):
        k = round(Y, 5)
        if k not in self._rk:
            if len(self._rk) > 300:
                self._rk.clear()
            self._rk[k] = rack_at(Y, self.dx)
        return self._rk[k]

    def nose(self, i, phi=None, psi=None):
        return nose_at(i, self.phi if phi is None else phi, self.psi[i] if psi is None else psi, self.dpin)

    def ov(self, i, psi=None, Y=None, phi=None):
        return self.nose(i, phi, psi).intersection(self.rack(self.Y if Y is None else Y)).area

    def rack_hits_skewer(self, Y):
        return self.rack(Y).intersection(SK_CIRC).area > TOL

    def rack_free(self, Y):
        return self.ov(0, Y=Y) <= TOL and self.ov(1, Y=Y) <= TOL and not self.rack_hits_skewer(Y)

    def snapshot(self):
        return dict(phi=self.phi, Y=self.Y, psi=list(self.psi))

    def relax(self):
        """폴은 제 무게로 안쪽(톱니 쪽)으로 기울고, 막대는 제 무게로 닿을 때까지 내려와요"""
        for _ in range(3):
            for i in (0, 1):
                p = self.psi[i]
                while p - 0.5 >= PSI_MIN and self.ov(i, psi=p - 0.5) <= TOL:
                    p -= 0.5
                if p - 0.5 >= PSI_MIN:
                    lo, hi = p - 0.5, p
                    for _ in range(10):
                        mid = (lo + hi) / 2
                        if self.ov(i, psi=mid) <= TOL:
                            hi = mid
                        else:
                            lo = mid
                    p = hi
                self.psi[i] = p
            y = self.Y
            while y - 0.25 > -3.0 and self.rack_free(y - 0.25):
                y -= 0.25
            lo, hi = y - 0.25, y
            for _ in range(10):
                mid = (lo + hi) / 2
                if self.rack_free(mid):
                    hi = mid
                else:
                    lo = mid
            self.Y = hi if hi < self.Y else self.Y

    def resolve(self):
        """겹친 폴: 비탈에 밀리면 바깥으로 젖혀지고, 톱니 아랫면에 걸리면 막대를 끌어 올려요. 돌려주는 값 = 폴마다 올린 양"""
        lifted = [0.0, 0.0]
        for _ in range(80):
            moved = False
            for i in (0, 1):
                a0 = self.ov(i)
                if a0 <= TOL:
                    continue
                moved = True
                if self.ov(i, psi=self.psi[i] + 0.1) < a0:
                    lo = self.psi[i]
                    hi = lo + 0.1
                    while self.ov(i, psi=hi) > TOL:
                        lo, hi = hi, hi + 0.25
                        if hi > PSI_MAX:
                            self.bad.append(("폴이 빠지지 못함", i, self.phi))
                            break
                    for _ in range(12):
                        mid = (lo + hi) / 2
                        if self.ov(i, psi=mid) <= TOL:
                            hi = mid
                        else:
                            lo = mid
                    self.psi[i] = hi
                else:
                    # 톱니 아랫면에 걸림: 막대가 올라가요. 갈고리 끝은 구석에 머물도록 폴이 조금 기울 수 있어요
                    found = None
                    for kk in range(1, 101):
                        dy = 0.02 * kk
                        for d in PSI_TRY:
                            if self.psi[i] + d >= PSI_MIN and self.ov(i, psi=self.psi[i] + d, Y=self.Y + dy) <= TOL:
                                found = (dy, d)
                                break
                        if found:
                            break
                    if not found:
                        self.bad.append(("막대가 안 올라감", i, self.phi))
                        break
                    dy, d = found
                    lo, hi = dy - 0.02, dy
                    for _ in range(8):
                        mid = (lo + hi) / 2
                        if self.ov(i, psi=self.psi[i] + d, Y=self.Y + mid) <= TOL:
                            hi = mid
                        else:
                            lo = mid
                    self.psi[i] += d
                    lifted[i] += hi
                    self.Y += hi
                    if self.rack_hits_skewer(self.Y):
                        self.bad.append(("홈 끝이 꼬치에 닿음", i, self.phi))
            if not moved:
                break
        return lifted

    def move(self, phi_new):
        self.phi = phi_new
        lifted = self.resolve()
        self.relax()
        return lifted

    def run(self, half_strokes, dphi=0.3, rec=None, amp=None):
        """레버를 반 번씩 흔들어요(−amp → +amp → −amp …, amp 를 안 주면 멈춤 꼬치까지 PHI). 기록: 걸음마다 자세"""
        amp = PHI if amp is None else amp
        rec = [] if rec is None else rec
        rec.append(dict(self.snapshot(), lift=(0.0, 0.0), half=0))
        for h in range(half_strokes):
            a, b = (self.phi, amp) if self.phi < 0 else (self.phi, -amp)
            n = int(round(abs(b - a) / dphi))
            for k in range(1, n + 1):
                lf = self.move(a + (b - a) * k / n)
                rec.append(dict(self.snapshot(), lift=tuple(lf), half=h + 1))
        return rec


    def copy(self):
        c = Sim.__new__(Sim)
        c.dx, c.dpin, c.phi, c.Y, c.psi, c.bad, c._rk = self.dx, self.dpin, self.phi, self.Y, list(self.psi), [], {}
        return c


DPHI = 0.4
N_HALF = 4                      # 반 번씩 네 번(두 번 왕복)


@lru_cache(None)
def main_run():
    sim = Sim()
    rec = sim.run(N_HALF, DPHI)
    return rec, list(sim.bad)


@lru_cache(None)
def top_run():
    """끝까지 올렸을 때(톱니가 다 끝남): 레버를 여덟 번 반씩 흔들어 봄"""
    sim = Sim()
    rec = sim.run(8, 0.6)
    late = [r["Y"] for r in rec if r["half"] >= 6]
    return max(r["Y"] for r in rec), list(sim.bad), dict(rec[-1], low=min(late), high=max(late))


def half_ends(rec):
    """반 번 흔들 때마다 끝난 자리의 올림"""
    out = [rec[0]["Y"]]
    for i in range(1, len(rec)):
        if i == len(rec) - 1 or rec[i + 1]["half"] != rec[i]["half"]:
            out.append(rec[i]["Y"])
    return out


def stroke_stats(rec):
    he = half_ends(rec)
    halves = [b - a for a, b in zip(he, he[1:])]
    fulls = [halves[i] + halves[i + 1] for i in range(0, len(halves) - 1, 2)]
    top, drop = -9.0, 0.0
    for r in rec:
        top = max(top, r["Y"])
        drop = max(drop, top - r["Y"])
    return dict(halves=halves, fulls=fulls, drop=drop, end=he[-1])


PLAY = (("두 핀이 막대에 견주어 오른쪽으로 0.3", 0.0, ((0.3, 0.0), (0.3, 0.0))),
        ("두 핀이 왼쪽으로 0.3", 0.0, ((-0.3, 0.0), (-0.3, 0.0))),
        ("두 핀이 안쪽·아래로 0.3", 0.0, ((0.3, -0.3), (-0.3, -0.3))),
        ("두 핀이 바깥·위로 0.3", 0.0, ((-0.3, 0.3), (0.3, 0.3))),
        ("왼쪽 핀 0.3 위, 오른쪽 핀 0.3 아래", 0.0, ((0.0, 0.3), (0.0, -0.3))))


SHORT = 1.5                     # 레버를 멈춤 꼬치보다 양쪽 1.5° 덜 흔들어 봄


@lru_cache(None)
def play_runs():
    """꼬치 놀음(핀 자리 비킴)과 레버를 덜 흔듦을 섞어 레버를 두 번 왕복"""
    out = []
    for short in (0.0, SHORT):
        amp = PHI - short
        for name, dx, dp in (("놀음 없음", 0.0, ((0.0, 0.0), (0.0, 0.0))),) + PLAY:
            s = Sim(dx=dx, dpin=dp, phi0=-amp)
            rec = s.run(4, 0.5, amp=amp)
            out.append((name + (f", 레버 양쪽 {short:g}° 덜" if short else ""), stroke_stats(rec), list(s.bad)))
    return out


def teeth_ok(st):
    """톱니를 잃지 않음: 첫 왕복(처음 자리 잡기) 뒤 한 번 왕복이 정확히 톱니 4개, 반 번마다 톱니 1~3개 사이(2개 ± 1개 미만)"""
    return len(st["fulls"]) >= 2 and abs(st["fulls"][1] - 4 * P) < 0.1 and all(P < h < 3 * P for h in st["halves"][1:])


def release(sim, step=0.2):
    """손을 놓으면: 막대 무게가 받치는 폴 쪽 핀을 끌어내려 레버가 기울어요. 막대가 더 내려가지 않을 때(다른 갈고리도 걸림) 멈춰요"""
    best = None
    for d in (1, -1):
        c = sim.copy()
        y0 = c.Y
        n = 0
        while n < 400:
            ph = c.phi + d * step
            if abs(ph) > PHI + 1e-9:
                break
            t = c.copy()
            t.move(ph)
            if t.Y >= c.Y - 1e-4:
                break
            c = t
            n += 1
        if n and (best is None or c.Y < best[1].Y):
            best = (d, c, y0 - c.Y)
    if best is None:
        return 0.0, sim.phi, "레버가 움직이지 않음", sim.copy()
    d, c, dy = best
    why = "멈춤 꼬치" if abs(abs(c.phi) - PHI) < 0.3 else "두 갈고리가 함께 받침"
    return dy, c.phi, why, c


@lru_cache(None)
def release_tests():
    """흔드는 중 여러 자세에서 손을 놓아 막대가 내려앉게 한 뒤, 다시 그 반 번의 끝(멈춤 꼬치)까지 흔들어
    손을 놓지 않았을 때와 같은 높이인지(톱니를 하나도 잃지 않았는지) 봐요"""
    rec, _ = main_run()
    ends = {}
    for i in range(1, len(rec)):
        if i == len(rec) - 1 or rec[i + 1]["half"] != rec[i]["half"]:
            ends[rec[i]["half"]] = rec[i]
    out = []
    for r in rec[1::9]:
        s = Sim.__new__(Sim)
        s.dx, s.dpin, s.phi, s.Y, s.psi, s.bad, s._rk = 0.0, ((0.0, 0.0), (0.0, 0.0)), r["phi"], r["Y"], list(r["psi"]), [], {}
        dy, ph, why, c = release(s)
        c = c.copy()
        target = ends[r["half"]]["phi"]
        n = max(1, int(round(abs(target - c.phi) / 0.4)))
        a = c.phi
        for k in range(1, n + 1):
            c.move(a + (target - a) * k / n)
        out.append(dict(phi=r["phi"], half=r["half"], drop=dy, phi_rel=ph, why=why, y_back=c.Y, y_ref=ends[r["half"]]["Y"], bad=list(c.bad)))
    return out


def hold_angle(phi):
    """폴을 젖혀 코가 톱니 바깥(이끝 + 0.5 mm)으로 나가는 가장 작은 기울기"""
    psi = PSI0 - 5
    while psi < PSI_MAX:
        n0 = nose_at(0, phi, psi)
        n1 = nose_at(1, phi, psi)
        if n0.bounds[0] >= WT + 0.5 and n1.bounds[2] <= -WT - 0.5:
            return psi
        psi += 0.1
    return None


BUMP = 4.0                      # 되돌리기: 먼저 막대를 손으로 4 mm 들어 갈고리를 풀어요


@lru_cache(None)
def reset_test():
    """다 올린 뒤 되돌리기: 막대를 2 mm 들고 → 두 폴을 젖혀 잡고 → 막대를 내리고 → 폴을 놓음. 걸음마다 겹침 없는지 봄"""
    rec, _ = main_run()
    r = rec[-1]
    s = Sim.__new__(Sim)
    s.dx, s.dpin, s.phi, s.Y, s.psi, s.bad, s._rk = 0.0, ((0.0, 0.0), (0.0, 0.0)), r["phi"], r["Y"], list(r["psi"]), [], {}
    y_top = s.Y
    probs = []
    # 1) 막대를 손으로 들어요(갈고리는 비탈에 밀려 젖혀져요)
    for k in range(int(BUMP / 0.1)):
        s.Y += 0.1
        for i in (0, 1):
            a0 = s.ov(i)
            if a0 > TOL:
                if s.ov(i, psi=s.psi[i] + 0.1) >= a0:
                    probs.append("들 때 갈고리가 걸림")
                    break
                p = s.psi[i]
                while s.ov(i, psi=p) > TOL and p < PSI_MAX:
                    p += 0.05
                s.psi[i] = p
    # 2) 두 폴을 젖혀요(코 끝을 바깥으로 밀어 잡음)
    hold = hold_angle(s.phi) + 1.0
    for i in (0, 1):
        p = s.psi[i]
        while p < hold:
            p = min(hold, p + 0.25)
            if s.ov(i, psi=p) > TOL:
                probs.append("젖힐 때 부딪힘")
                break
        s.psi[i] = max(s.psi[i], hold)
    # 3) 막대를 내려요(받침 꼬치에 홈 위 끝이 얹힐 때까지)
    y = s.Y
    clear_all = True
    while y > -1.0:
        if s.ov(0, Y=y) > TOL or s.ov(1, Y=y) > TOL:
            clear_all = False
            break
        if s.rack_hits_skewer(y):
            break
        y -= 0.25
    lo, hi = y, y + 0.25
    for _ in range(12):
        mid = (lo + hi) / 2
        if s.rack_hits_skewer(mid):
            lo = mid
        else:
            hi = mid
    s.Y = hi
    held = dict(phi=s.phi, Y=s.Y, psi=list(s.psi))
    # 4) 폴을 놓아요
    s.relax()
    tip_out = [math.dist(tip_at(i, s.phi, hold), tip_at(i, s.phi, r["psi"][i])) for i in (0, 1)]
    return dict(y_top=y_top, hold=hold, hold_d=hold - PSI0, tip_out=max(tip_out), clear=clear_all and not probs,
                probs=probs, y_end=s.Y, held=held, end=dict(phi=s.phi, Y=s.Y, psi=list(s.psi)))


# ═════════════════ 힘 계산 ═════════════════
def jam_ratio(T, u, xG, yG, mu):
    """막대가 기울어 끼는지: 갈고리 힘 F(방향 u, 점 T)가 무게 W = 1 인 막대를 올릴 때 필요한 F.
    막대는 두 꼬치(O, GL)에 홈 벽이 닿아 옆 힘을 받고, 닿은 곳에서 마찰 mu·|N| 이 아래로 걸려요. 풀이가 없으면 끼임(무한대)"""
    rs = K.SKEWER_D / 2
    best = math.inf
    for s1 in (1, -1):
        for s2 in (1, -1):
            M = np.array([[u[0], 1.0, 1.0],
                          [u[1], -mu * s1, -mu * s2],
                          [(T[0] - O[0]) * u[1] - (T[1] - O[1]) * u[0], -mu * rs - 0.0, -mu * rs - (GL[1] - O[1])]])
            rhs = np.array([0.0, 1.0, xG - O[0]])
            try:
                F, N1, N2 = np.linalg.solve(M, rhs)
            except np.linalg.LinAlgError:
                continue
            if F > 0 and s1 * N1 >= -1e-9 and s2 * N2 >= -1e-9:
                best = min(best, F)
    return best


@lru_cache(None)
def rack_mass():
    return vol(rack_asm()) * RHO_PLA * FILL


@lru_cache(None)
def rack_cg():
    c = rack_plan().centroid
    return (c.x, c.y)


@lru_cache(None)
def jam_stats():
    """올리는 걸음마다(실제 갈고리 끝 자리와 폴 방향) 끼임 비 F/W 를 마찰 0.5 와 0 에서"""
    rec, _ = main_run()
    worst, worst0, n, hand = 0.0, 0.0, 0, 0.0
    W = rack_mass()
    for r in rec:
        for i in (0, 1):
            if r["lift"][i] <= 1e-6:
                continue
            P_ = pins(r["phi"])[i]
            T = tip_at(i, r["phi"], r["psi"][i])
            d = math.dist(P_, T)
            u = ((P_[0] - T[0]) / d, (P_[1] - T[1]) / d)
            xG, yG = rack_cg()
            f = jam_ratio(T, u, xG, yG + r["Y"], MU)
            f0 = jam_ratio(T, u, xG, yG + r["Y"], 0.0)
            worst, worst0, n = max(worst, f), max(worst0, f0), n + 1
            tq = abs((P_[0] - O[0]) * (-u[1]) - (P_[1] - O[1]) * (-u[0])) * f * W * G_ACC    # 레버를 돌리는 힘(N·mm)
            hand = max(hand, tq / HR)
    return dict(worst=worst, worst0=worst0, n=n, hand_g=hand / G_ACC, W=W)


@lru_cache(None)
def pawl_com(i):
    import trimesh
    tm = K.to_mesh(pawl_local_asm(i))
    c = tm.center_mass
    return (float(c[0]), float(c[1])), float(tm.volume) * RHO_PLA * FILL


def pawl_gravity():
    """폴이 제 무게로 톱니 쪽으로 기우는 힘(돌림힘) ÷ 꼬치 마찰 돌림힘, 흉내에 나온 모든 기울기에서"""
    rec, _ = main_run()
    out = []
    for i in (0, 1):
        (cx, cy), m = pawl_com(i)
        ratios = []
        psis = [r["psi"][i] for r in rec]
        for psi in (min(psis), max(psis), reset_test()["hold"]):
            x, _ = rotp((cx, cy), pawl_turn(i, psi))
            inward = x > 0 if i == 0 else x < 0
            ratios.append((abs(x) if inward else -abs(x)) / (MU * K.TURN_D / 2))
        out.append((m, min(ratios), (cx, cy)))
    return out


# ═════════════════ 자리(입체) ═════════════════
def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (PIV_H, LOW_H) + STOP_H:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def statics():
    s = []
    s.append(("K11 꼬치", _sk(*O, SK_PIV[1], SK_PIV[2])))
    s.append(("K11 고리", _ring(*O, Z_R0[0]) + _ring(*O, Z_R1[0]) + _ring(*O, Z_RF[0])))
    s.append(("K6 꼬치", _sk(*GL, SK_LOW[1], SK_LOW[2])))
    s.append(("K6 고리", _ring(*GL, 0.0, 4.0) + _ring(*GL, 4.0, 4.0) + _ring(*GL, 8.0, 4.0) + _ring(*GL, Z_RF[0])))
    for h, p in zip(STOP_H, STOPS):
        s.append((f"{h} 멈춤 꼬치", _sk(*p, SK_STOP[1], SK_STOP[2])))
    s.append(("뒤판", board_solid()))
    s.append(("바닥판", mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))))
    return s


def pin_rings(phi):
    p = pins(phi)
    return _ring(*p[0], Z_PR1[0]) + _ring(*p[1], Z_PR2[0])


def movers(r):
    phi, Y, psi = r["phi"], r["Y"], r["psi"]
    pk = pin_skewers(phi)
    hk = handle_skewers(phi)
    return [("레버", lever_solid(phi)), ("왼쪽 핀 꼬치", pk[0]), ("오른쪽 핀 꼬치", pk[1]),
            ("왼쪽 손잡이", hk[0]), ("오른쪽 손잡이", hk[1]), ("핀 고리", pin_rings(phi)),
            ("막대", rack_solid(Y)), ("왼쪽 핀 폴", pawl_solid(0, phi, psi[0])), ("오른쪽 핀 폴", pawl_solid(1, phi, psi[1]))]


def sample_states():
    rec, _ = main_run()
    pick = rec[::12]
    he_idx = [i for i in range(1, len(rec)) if i == len(rec) - 1 or rec[i + 1]["half"] != rec[i]["half"]]
    pick += [rec[i] for i in he_idx]
    for i in (0, 1):
        pick.append(max(rec, key=lambda r: r["psi"][i]))
    rt = reset_test()
    pick += [rt["held"], dict(rt["held"], Y=rt["y_top"] + BUMP), rt["end"]]
    return pick


@lru_cache(None)
def overlaps():
    st = statics()
    worst, bad, n = 0.0, [], 0
    states = sample_states()
    for r in states:
        mv = movers(r)
        for i in range(len(mv)):
            for j in range(i + 1, len(mv)):
                v = vol(mv[i][1] ^ mv[j][1])
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {mv[j][0]}(레버 {r['phi']:.1f}°, 올림 {r['Y']:.1f}) {v:.2f}")
            for sn, sm in st:
                v = vol(mv[i][1] ^ sm)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {sn}(레버 {r['phi']:.1f}°, 올림 {r['Y']:.1f}) {v:.2f}")
    return bad, worst, n, len(states)


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="레버(받침점을 가운데 두고 시소처럼 흔드는 막대)의 양쪽 핀에 폴(톱니에 걸어 끌어 올리는 갈고리 막대)이 하나씩 매달려 있어요. "
              "두 폴은 X 자로 엇갈려 내려가서, 홈 랙(가운데에 긴 홈이 뚫리고 양쪽 가장자리에 톱니가 줄지어 난 곧은 막대)의 반대쪽 톱니 밑에 갈고리 코(폴의 뾰족한 끝)를 걸어요. "
              "레버를 흔들면 올라가는 쪽 폴이 톱니를 끌어 올리고, 내려가는 쪽 폴은 톱니 비탈을 타고 미끄러져 내려가 아래 톱니 밑으로 쏙 들어가요. "
              "두 폴이 번갈아 올리니까 레버를 반 번 흔들 때마다 톱니 2개(10 mm), 한 번 왕복하면 톱니 4개(20 mm)씩 막대가 올라가요. "
              "레버가 방향을 바꿀 때와 손을 놓았을 때는 막대가 조금(톱니 하나보다 덜) 내려앉지만, 곧 다른 갈고리가 받쳐서 톱니를 잃지 않아요.",
    steps=[
        "꼬치를 표대로 잘라요. 30 mm 4개, 40 mm 2개, 20 mm 2개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 똑바로 세워요.",
        "K11 구멍에 30 mm 꼬치를 뒤에서 꼭 끼워 앞으로 24 mm 나오게 하고, 얇은 고리(2 mm) 1개를 뒤판까지 밀어 넣어요.",
        "K6 구멍에도 30 mm 꼬치를 꽂고 두꺼운 고리(4 mm) 3개를 뒤판까지 밀어 넣어요.",
        "I9·M9 구멍에는 20 mm 멈춤 꼬치를 꽂아요(앞으로 14 mm).",
        "레버의 핀 구멍 2곳에 30 mm 꼬치를 앞(돋을 쪽)에서 꽂아 레버 뒷면과 꼬치 끝이 같게 해요. 손잡이 돋을 2곳에는 40 mm 꼬치를 바닥까지 꽂아요.",
        "레버를 돋을이 앞으로 오게 K11 꼬치에 끼우고, 얇은 고리 1개를 레버 앞에 끼워요. 레버 아래 턱이 I9·M9 꼬치 사이에 와요.",
        "홈 랙 막대를 머리(넓은 끝)가 위로 오게 들고, 가운데 홈을 K11 과 K6 꼬치에 함께 끼워 고리에 닿게 밀어요. 홈 위 끝이 K11 꼬치에 얹혀요. "
        "두 꼬치 끝에 얇은 고리를 1개씩 끼워 막대가 빠지지 않게 해요.",
        "왼쪽 핀 폴(코가 오른쪽 아래에 달린 것)을 레버 왼쪽 핀에 끼워 돋을에 닿게 밀어요. 폴은 막대 앞을 비스듬히 지나가고, 갈고리 코는 막대 오른쪽 톱니 사이로 들어가요. "
        "핀 끝에 얇은 고리 1개를 끼워요.",
        "오른쪽 핀 폴을 레버 오른쪽 핀에 끼워요. 왼쪽 핀 폴 앞을 엇갈려 지나가 갈고리 코가 막대 왼쪽 톱니 사이로 들어가요. 핀 끝에 얇은 고리 1개를 끼워요.",
        "손잡이를 잡고 레버를 멈춤 꼬치에 닿을 때까지 천천히 흔들어요. 한 번 왕복할 때마다 막대가 톱니 4개(20 mm)씩 올라가요. 손을 놓으면 막대가 조금 내려앉다가 멈춰요.",
        "다시 내릴 때는 막대를 손으로 살짝(4 mm 쯤) 들어요. 그다음 엄지와 검지로 두 폴의 갈고리 코를 바깥으로 벌려 잡은 채 막대를 내려요. 홈 위 끝이 K11 꼬치에 얹히면 폴을 놓아요.",
    ],
    ask=["레버를 한 번 왕복하면 막대는 톱니 몇 개만큼 올라가나요? 레버를 반만 흔들면 어떻게 될까요?",
         "레버를 흔들다가 손을 놓으면 막대가 왜 끝까지 떨어지지 않을까요? 폴 하나를 빼면 어떻게 될지 생각해 봐요."],
    simplify=[
        f"3D 모델은 받침 핀이 막대 홈 꼭대기에 있고, 바로 아래(6 mm)에 홈 속 안내 블록이 있어요. 출력한 막대가 그렇게 가까운 두 곳에만 잡히면, 갈고리가 비스듬히 당길 때 막대가 기울어 끼어요. "
        f"그래서 안내 블록 대신 받침 꼬치(K11)에서 {O[1] - GL[1]:.0f} mm 아래에 두 번째 꼬치(K6)를 홈에 꿰었어요. 받침 핀 앞 덮개 판은 두 꼬치 앞 멈춤 고리로 바꿨어요.",
        f"받침점은 구멍에 맞추려고 모델 자리에서 위로 {O[1] - M_O[1]:.1f} mm 옮겼어요(K11). 레버 반길이, 폴 핀 자리(받침에서 {A:g} mm), 폴 길이({L:g} mm), 톱니 뿌리 반폭({WR:g} mm)은 모델과 같아요.",
        f"톱니는 출력으로 확실히 걸리게 키웠어요: 간격 {M_P:g} → {P:g} mm, 깊이 {M_DEPTH:g} → {DEP:g} mm. 한쪽 톱니는 {NT}개예요(모델 16개). 두 번 조금 넘게 왕복하면(약 45 mm) 끝까지 올라가요.",
        f"코가 젖혀졌다가 톱니 끝을 넘어 안쪽으로 다시 들어올 자리가 필요하고 레버를 조금 덜 흔들어도 되게, 헛걸음을 모델보다 늘렸어요(0.6 → {EPS:g} mm). 그래서 레버는 한쪽으로 모델의 {M_PHI:g}° 가 아니라 {PHI:.1f}° 만큼 흔들려요. "
        "이 폭은 레버 아래 턱이 멈춤 꼬치(I9·M9)에 닿아 정해져요. 멈춤 꼬치와 턱은 모델에 없는 보충 부품이에요.",
        "모델은 레버 양 끝의 둥근 공을 손잡이로 써요. 여기서는 레버 끝 돋을에 꼬치 손잡이를 세웠어요.",
        "모델은 폴을 젖혀 막대를 내리는 되돌리기를 저절로 보여 줘요. 여기서는 손으로 폴 코를 벌리고 막대를 내려요.",
    ],
    note="막대는 납작하게, 레버는 뒷면을 바닥에, 두 폴은 넓은 앞면을 바닥에 놓고 뽑아요(서포트 없음). 채움 20% 이상, 벽 3겹으로 해요. "
         "꼬치 굵기가 가게마다 달라서, 먼저 시험 조각으로 구멍을 골라요. 폴은 꼬치에서 가볍게 돌아야 제 무게로 톱니 사이에 들어가요.",
)


# ═════════════════ 그림 ═════════════════
def _lever_plan_at(phi):
    return affinity.rotate(K.D.man_plan(lever_asm()), phi, origin=O)


def _rack_draw(Y):
    return rack_at(Y)


def _show_state():
    """그림에 쓸 자세: 두 번째 왕복의 가운데쯤(레버가 거의 수평)"""
    rec, _ = main_run()
    cand = [r for r in rec if r["half"] == 3]
    return min(cand, key=lambda r: abs(r["phi"]))


def draw():
    C_ = K.D.C
    r0 = _show_state()
    rt = reset_test()
    phi, Y, psi = r0["phi"], r0["Y"], r0["psi"]
    # ───── 조립 그림 ─────
    f = K.Fig(1180, 860)
    f.at(590, 650, 3.3)
    f.text(20, 28, f"{NO:03d} 갈고리 폴로 올리는 홈 랙 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리)", "h", "start", px=True)
    f.board(cols=("C", "S"), rows=(1, 15))
    f.path(_rack_draw(rt["y_top"]), "none", C_["part_s"], 1.0, 1.0, "5 3")
    f.printed(_lever_plan_at(phi), 0.75)
    f.printed(_rack_draw(Y), 0.95)
    f.printed(pawl_plate_at(0, phi, psi[0]), 0.85)
    f.printed(pawl_plate_at(1, phi, psi[1]), 0.85, hatch="hp2")
    for h, p in zip(STOP_H, STOPS):
        f.skewer_end(*p, name=h, dy=-12)
    f.skewer_end(*O, name=PIV_H, dy=8)
    f.skewer_end(*GL, name=LOW_H, dy=-12)
    for p in pins(phi):
        f.skewer_end(*p, name="")
    for h in handle_xy(phi):
        f.skewer_end(*h, name="")
    for a0, a1 in ((160, 200), (200, 160), (20, -20), (-20, 20)):      # 레버는 시소처럼 오가요(양쪽 화살표)
        f.arc_arrow(O[0], O[1], HR + 9, a0, a1)
    f.line(-40, 22, -40, 44, "arr", False, True)
    hx = handle_xy(phi)
    tp0 = tip_at(0, phi, psi[0])
    tp1 = tip_at(1, phi, psi[1])
    f.label(hx[0][0], hx[0][1], -112, 160, "손잡이 꼬치(레버 양 끝)", "end")
    f.label(*rotp((O[0] - 33, O[1]), phi, O), -112, 140, "흔들 레버(막대 뒤)", "end")
    f.label(-12, Y + RACK_TOP - 6, -112, 120, "홈 랙 막대(점선 = 다 올렸을 때)", "end")
    f.label(*pins(phi)[0], -112, 100, "왼쪽 핀 폴(오른쪽 톱니에 걸림)", "end")
    f.label(tp1[0] - 3, tp1[1] - 2, -112, 60, "갈고리 코(톱니 밑에 걸림)", "end")
    f.label(*pins(phi)[1], 92, 150, "오른쪽 핀 폴(왼쪽 톱니에 걸림)", "start")
    f.label(STOPS[1][0] + 2, STOPS[1][1] - 2, 92, 115, "멈춤 꼬치(레버 아래 턱이 닿음)", "start")
    f.label(tp0[0] + 6, tp0[1] - 3, 92, 75, "오른쪽 톱니(아랫면이 평평해요)", "start")
    f.label(0, GL[1], 92, 35, "안내 꼬치 K6(홈을 꿰어요)", "start")
    f.text(-44, 30, "막대가 올라가요", "s", "end")
    K.notes(f, 736, [
        "● 파란 글자 = 꼬치를 꽂는 구멍. 주황 빗금 = 출력 부품(레버는 막대 뒤, 두 폴은 막대 앞에서 X 자로 엇갈려요).",
        f"● 받침 꼬치 {PIV_H}·안내 꼬치 {LOW_H}(30 mm), 멈춤 꼬치 {STOP_H[0]}·{STOP_H[1]}(20 mm), 레버 핀 30 mm 2개, 손잡이 40 mm 2개.",
        f"● 레버 ±{PHI:.0f}° 한 번 왕복 = 막대가 톱니 4개(20 mm) 올라가요. 끝까지 약 {rt['y_top']:.0f} mm.",
        "● 내릴 때: 막대를 조금 들고 두 갈고리 코를 바깥으로 벌린 채 막대를 내려요.",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 갈고리 폴로 올리는 홈 랙 조립 그림")

    # ───── 부품 그림 ─────
    g = K.Fig(1000, 900)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 4가지 + 꼬치 자르기 표", "h", "start", px=True)
    # 막대
    g.at(130, 690, 2.8)
    rp = affinity.translate(rack_plan(), 0.0, 0.0)
    g.printed(rp, 1.0)
    g.dimension(-WT - 6, RACK_BOT, -WT - 6, RACK_TOP, f"{RACK_TOP - RACK_BOT:.0f}", (-16, 0))
    g.dimension(-WT, RACK_BOT - 5, WT, RACK_BOT - 5, f"{2 * WT:.0f}", (0, 14))
    g.text(WT + 3, FACES[3] + 1, f"톱니 간격 {P:g}", "s", "start")
    g.text(WT + 3, FACES[3] - 4, f"깊이 {DEP:g}", "s", "start")
    g.text(WT + 3, FACES[3] - 9, f"가운데 홈 폭 {2 * SLOT_HW:.1f}", "s", "start")
    g.text(0, RACK_TOP + 4, f"홈 랙 막대 1개(두께 {Z_RK[1] - Z_RK[0]:g})", "s")
    # 레버
    g.at(560, 160, 3.2)
    lp = affinity.translate(K.D.man_plan(lever_asm()), -O[0], -O[1])
    g.printed(lp, 1.0)
    g.dimension(-HR, 14, HR, 14, f"손잡이 구멍 사이 {2 * HR:g}", (0, -6))
    g.dimension(-A, -16, A, -16, f"핀 구멍 사이 {2 * A:g}", (0, 15))
    g.text(0, 22, f"흔들 레버 1개(판 두께 {Z_LV[1] - Z_LV[0]:g}, 핀 돋을 높이 {Z_B1 - Z_LV[0]:g}·{Z_B2 - Z_LV[0]:g}, 손잡이 돋을 높이 {Z_HB - Z_LV[0]:g})", "s")
    g.text(0, -27, f"가운데 구멍 Ø{K.TURN_D:g}(도는 구멍), 핀·손잡이 구멍 Ø{K.FIT_D:g}(꼭 끼는 구멍)", "s")
    g.text(-30, -15, "아래 턱(멈춤 꼬치에 닿음)", "s", "end")
    # 폴
    for i, (ox, oy) in enumerate(((430, 380), (760, 380))):
        g.at(ox, oy, 3.0)
        pl = pawl_plate_local(i)
        g.printed(pl, 1.0, hatch="hp" if i == 0 else "hp2")
        g.path(nose_local(i), "none", C_["part_s"], 1.4)
        tl = _rel_to_local((0.0, 0.0), i == 1)
        g.line(0, 0, tl[0], tl[1], "dim")
        g.text(tl[0] / 2 + (-4 if i == 0 else 4), tl[1] / 2, f"{L:g}", "s", "end" if i == 0 else "start")
        nm = "왼쪽 핀 폴(코가 오른쪽)" if i == 0 else "오른쪽 핀 폴(코가 왼쪽)"
        g.text(0, 10, f"{nm} 1개", "s")
        zp = Z_P1 if i == 0 else Z_P2
        g.text(tl[0], tl[1] - 16, f"판 두께 {zp[1] - zp[0]:g}, 코 높이 {zp[1] - Z_NOSE0:g}", "s")
    # 꼬치 표
    y0 = 700
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, [f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개, 두꺼운 것(4 mm) {RINGS[4]}개 (공용 부품 000-ring2·000-ring4)."])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 갈고리 폴로 올리는 홈 랙 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    r0 = _show_state()
    phi, Y, psi = r0["phi"], r0["Y"], r0["psi"]
    ph0 = -PHI
    lev = _lever_plan_at(ph0)
    rk0 = _rack_draw(0.0)
    rec, _ = main_run()
    s0 = rec[0]
    p1 = pawl_plate_at(0, s0["phi"], s0["psi"][0])
    p2 = pawl_plate_at(1, s0["phi"], s0["psi"][1])
    base = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap="꼬치를 잘라요: 30 mm 4개, 40 mm 2개, 20 mm 2개. 무대는 똑바로 세워요."),
        dict(cap="K11 에 30 mm 꼬치와 얇은 고리, K6 에 30 mm 꼬치와 두꺼운 고리 3개, I9·M9 에 20 mm 멈춤 꼬치.",
             sk=[PIV_H, LOW_H] + list(STOP_H),
             stack=base + [("고리4", 4, "ring"), ("고리4", 4, "ring"), ("고리4", 4, "ring")], stack_title="K6 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="레버 핀 구멍에 30 mm 꼬치 2개, 손잡이 돋을에 40 mm 꼬치 2개. 레버를 K11 에 끼우고 얇은 고리.",
             new=[lev], sk_old=[PIV_H, LOW_H] + list(STOP_H),
             stack=base + [("고리2", 2, "ring"), ("레버", 8, "new"), ("고리2", 2, "ring")], stack_title="K11 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="홈 랙 막대의 홈을 K11·K6 꼬치에 함께 끼워요. 두 꼬치 끝에 얇은 고리.",
             new=[rk0], old=[lev], sk_old=[PIV_H, LOW_H] + list(STOP_H),
             stack=base + [("고리2", 2, "ring"), ("레버", 8, "old"), ("고리2", 2, "ring"), ("막대", 8, "new"), ("고리2", 2, "ring")],
             stack_title="K11 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="왼쪽 핀 폴을 레버 왼쪽 핀에 끼워요. 코가 오른쪽 톱니 사이로 들어가요. 핀 끝에 얇은 고리.",
             new=[p1], old=[lev, rk0], sk_old=[PIV_H, LOW_H] + list(STOP_H)),
        dict(cap="오른쪽 핀 폴을 오른쪽 핀에 끼워요. 왼쪽 핀 폴 앞을 지나 코가 왼쪽 톱니 사이로. 핀 끝에 얇은 고리.",
             new=[p2], old=[lev, rk0, p1], sk_old=[PIV_H, LOW_H] + list(STOP_H)),
        dict(cap="손잡이로 레버를 멈춤 꼬치까지 흔들어요. 한 번 왕복에 막대가 톱니 4개(20 mm)씩 올라가요.",
             old=[_lever_plan_at(phi), _rack_draw(Y), pawl_plate_at(0, phi, psi[0]), pawl_plate_at(1, phi, psi[1])],
             sk_old=[PIV_H, LOW_H] + list(STOP_H),
             spin=[(O[0], O[1], HR + 8, a0, a1) for a0, a1 in ((160, 200), (200, 160), (20, -20), (-20, 20))], arrows=[(30, 40, 30, 62)]),
        dict(cap="내릴 때는 막대를 조금 들고 두 갈고리 코를 바깥으로 벌린 채 막대를 내려요.",
             old=[_lever_plan_at(phi), _rack_draw(Y), pawl_plate_at(0, phi, psi[0]), pawl_plate_at(1, phi, psi[1])],
             sk_old=[PIV_H, LOW_H] + list(STOP_H),
             arrows=[(20, 70, 30, 70), (-20, 70, -30, 70), (0, 30, 0, 18)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 갈고리 폴로 올리는 홈 랙 — 만드는 순서", steps,
                        cols=("C", "S"), rows=(1, 15), per_row=4, pw=280,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def check():
    rows = []
    rec, bad_sim = main_run()
    st = stroke_stats(rec)
    # 1 자리
    names = [K.name_of(*p) for p in (O, GL) + STOPS]
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위", all(names),
                      f"받침 {PIV_H}, 안내 {LOW_H}, 멈춤 {STOP_H[0]}·{STOP_H[1]}. 받침점은 모델 자리에서 {math.dist(O, M_O):.1f} mm 옮김"))
    # 2 한 번 왕복에 톱니 몇 개
    fulls = st["fulls"]
    ok2 = (not bad_sim) and len(fulls) >= 2 and all(abs(x - 4 * P) < 0.6 for x in fulls[1:2]) and abs(fulls[0] - 4 * P) < 1.0 \
        and all(abs(h - 2 * P) < 0.6 for h in st["halves"][1:4])
    rows.append(K.row("레버를 흔들면 막대가 올라감: 반 번에 톱니 2개, 한 번 왕복에 톱니 4개(모델과 같음)", ok2,
                      f"막대 층에서 막대·갈고리 코 윤곽을 레버 {DPHI:g}°마다 움직여 봄(폴은 제 무게로 안쪽, 막대는 제 무게로 아래, 겹치면 비탈은 폴을 밀고 아랫면은 막대를 끌어올림). "
                      f"반 번마다 오른 양 {', '.join(f'{h:.2f}' for h in st['halves'])} mm, 한 번 왕복 {', '.join(f'{x:.2f}' for x in fulls)} mm(톱니 {P:g} mm). "
                      + (f"문제: {bad_sim[:3]}" if bad_sim else "걸리거나 헛도는 자세 없음")))
    # 3 방향을 바꿀 때 톱니를 잃지 않음(직접 셈)
    drops = []
    he_idx = [i for i in range(1, len(rec)) if i == len(rec) - 1 or rec[i + 1]["half"] != rec[i]["half"]]
    for a in he_idx[:-1]:
        seg = rec[a:a + 60]
        drops.append(rec[a]["Y"] - min(r["Y"] for r in seg))
    ok3 = teeth_ok(st) and max(drops) < P
    rows.append(K.row("레버가 방향을 바꿀 때 막대가 조금 내려앉아도 다른 갈고리가 받아 톱니를 하나도 잃지 않음", ok3,
                      f"방향을 바꿀 때마다 막대가 내려앉는 양 {', '.join(f'{d:.2f}' for d in drops)} mm(받치던 갈고리가 내려가다 다른 갈고리가 자기 톱니에 걸릴 때까지, 헛걸음 {EPS:g} mm 쯤). "
                      f"그래도 반 번마다 오른 양이 {', '.join(f'{h:.2f}' for h in st['halves'])} mm 로 첫 번(처음 자리 잡기) 뒤에는 정확히 톱니 2개({2 * P:g} mm), 한 번 왕복 {st['fulls'][1]:.2f} mm 로 톱니 4개예요"))
    # 4 손을 놓아도 톱니를 잃지 않음(놓았다가 다시 흔들어 높이를 견줌)
    rel = release_tests()
    ok4 = all(abs(x["y_back"] - x["y_ref"]) < 0.3 and not x["bad"] and x["drop"] < P for x in rel) and len(rel) >= 20
    worst = max(rel, key=lambda x: x["drop"])
    rows.append(K.row("흔드는 중 어느 자세에서 손을 놓아도 막대가 톱니를 잃지 않음(놓았다가 다시 흔들어 높이를 견줌)", ok4,
                      f"흔드는 중 {len(rel)} 자세에서 손을 놓아 봄: 막대 무게가 받치는 갈고리 쪽 핀을 끌어내려 레버가 기울다가, 다른 갈고리도 톱니에 걸리면(또는 멈춤 꼬치에 닿으면) 멈춰요. "
                      f"내려앉는 양은 가장 클 때 {worst['drop']:.2f} mm(레버 {worst['phi']:.1f}° 에서 {worst['phi_rel']:.1f}° 까지, {worst['why']}) 로 톱니 하나({P:g} mm)보다 작아요. "
                      f"놓은 자리에서 그 반 번의 끝(멈춤 꼬치)까지 다시 흔들면 높이가 손을 놓지 않았을 때와 {max(abs(x['y_back'] - x['y_ref']) for x in rel):.2f} mm 안에서 같아요(톱니를 하나 잃으면 {P:g} mm 차이)"))
    # 5 꼬치 놀음·레버를 덜 흔듦
    pr = play_runs()
    ok5 = all((not bad) and teeth_ok(s_) for _, s_, bad in pr)
    rows.append(K.row(f"꼬치 놀음 ±0.3 mm 에서도, 레버를 멈춤 꼬치보다 양쪽 {SHORT:g}° 덜 흔들어도 한 번 왕복에 정확히 톱니 4개(직접 셈)", ok5,
                      "; ".join(f"{n}: 반 번 {', '.join(f'{h:.1f}' for h in s_['halves'])}, 왕복 {', '.join(f'{x:.2f}' for x in s_['fulls'])}"
                                + (f", 문제 {bad[:2]}" if bad else "") for n, s_, bad in pr)
                      + f". 첫 왕복 뒤 한 번 왕복이 {4 * P:g} ± 0.1 mm, 반 번마다 톱니 1개({P:g})보다 많고 3개보다 적으면 톱니를 잃지 않은 것(하나 잃으면 {3 * P:g} mm)"))
    # 6 끝까지
    ytop, bad_top, last = top_run()
    rows.append(K.row("끝까지 올리면 톱니가 끝나 더 오르지 않고, 홈 끝이 꼬치에 닿지 않아 막대가 빠지지 않음", (not bad_top) and ytop < LIFT_SLOT - 1.0 and last["low"] > ytop - 2 * P,
                      f"레버를 네 번 왕복해 봄: 가장 높이 {ytop:.1f} mm 올라가요(홈 아래 끝이 K6 에 닿는 올림 {LIFT_SLOT:g} mm). 그 뒤로는 톱니가 끝나 더 흔들어도 막대가 "
                      f"{last['low']:.1f}~{last['high']:.1f} mm 사이에서 맨 아래 톱니 하나 남짓 오르내리기만 하고, 홈이 두 꼬치에 꿰어 있어 빠지지 않아요"))
    # 6b 폴이 꼬치에서 기울거나 막대가 앞뒤로 흔들려도 갈고리 코가 막대 층에 남음
    play_z = 0.3                                              # 고리를 끝까지 밀지 않았을 때 앞뒤 놀음(어림)
    tilt = min((K.TURN_D - K.SKEWER_D) / (Z_P1[1] - Z_P1[0]), play_z / BOSS_UP)
    wander = tilt * L
    roll = play_z * WT / (K.RING_OD / 2)
    overlap = min(Z_RK[1], Z_P1[0]) - Z_NOSE0 - wander - roll
    rows.append(K.row("폴이 꼬치에서 앞뒤로 기울고 막대가 앞뒤로 흔들려도 갈고리 코가 톱니에 3 mm 이상 걸림", overlap >= 3.0,
                      f"폴 판 두께(허브 길이) {Z_P1[1] - Z_P1[0]:g} mm, 구멍 놀음 {K.TURN_D - K.SKEWER_D:.2f} mm, 고리 놀음 {play_z:g} mm 라 폴이 가장 많이 {math.degrees(tilt):.1f}° 기울어 코 끝이 앞뒤로 {wander:.1f} mm, "
                      f"막대는 K11·K6 의 고리(지름 {K.RING_OD:g}) 사이에서 기울어 톱니 끝이 {roll:.1f} mm 움직여요. 코(z {Z_NOSE0:g}~)와 막대(z {Z_RK[0]:g}~{Z_RK[1]:g})가 겹치는 두께가 가장 나쁠 때도 {overlap:.1f} mm"))
    # 7 되돌리기
    rt = reset_test()
    ok7 = rt["clear"] and rt["y_end"] < 1.0
    rows.append(K.row("되돌리기: 막대를 조금 들고 두 폴을 젖히면 막대가 처음 자리까지 내려옴", ok7,
                      f"{rt['y_top']:.1f} mm 올린 막대를 {BUMP:g} mm 들고(코는 비탈에 밀려 젖혀짐), 폴을 {rt['hold_d']:.1f}° 까지(코 끝이 {rt['tip_out']:.1f} mm 바깥으로) 젖히면 "
                      f"코가 이끝보다 0.5 mm 넘게 바깥이라 막대가 걸리지 않고 내려와요. 홈 위 끝이 K11 에 얹히고 폴을 놓으면 올림 {rt['y_end']:.2f} mm"
                      + (f". 문제: {rt['probs']}" if rt["probs"] else "")))
    # 8 폴이 제 무게로 들어감
    pg = pawl_gravity()
    rows.append(K.row("폴이 제 무게로 톱니 쪽으로 기움(꼬치 마찰보다 3배 이상)", all(r_ >= 3 for _, r_, _ in pg),
                      "; ".join(f"{'왼쪽' if i == 0 else '오른쪽'} 핀 폴 약 {m:.1f} g, 무게 중심이 핀에서 옆으로 떨어진 거리 ÷ (마찰 {MU:g} × 구멍 반지름 {K.TURN_D / 2:.2f}) = {r_:.1f}배(가장 작을 때)"
                                for i, (m, r_, _) in enumerate(pg))
                      + ". 들어가는 돌림힘 = 무게 × 옆 거리, 마찰 돌림힘 = 마찰 계수 × 무게 × 구멍 반지름"))
    # 9 기울어 끼임
    js = jam_stats()
    rows.append(K.row("막대가 두 꼬치 사이에서 기울어 끼지 않음(마찰 0.5): 갈고리 힘 ÷ 막대 무게 3 이하", js["worst"] <= 3.0 and js["n"] > 20,
                      f"올리는 {js['n']} 걸음마다 실제 갈고리 끝 자리·폴 방향(핀 쪽으로 비스듬히 당김)으로 힘의 평형을 풀었어요. 막대는 K11·K6 꼬치({O[1] - GL[1]:.0f} mm 떨어짐)에 홈 벽이 닿아 옆 힘을 받고, "
                      f"닿은 곳마다 마찰 0.5 × 미는 힘이 아래로 걸려요. 필요한 갈고리 힘은 막대 무게의 {js['worst']:.2f}배(마찰 없으면 {js['worst0']:.2f}배). "
                      f"막대 약 {js['W']:.0f} g, 손잡이에 드는 힘 약 {js['hand_g']:.0f} g"))
    # 10 겹침
    bad, worst, n, ns = overlaps()
    rows.append(K.row(f"입체로 움직여 겹침 0({ns} 자세: 흔드는 중·방향 바뀜·폴이 가장 젖혀짐·되돌리기), 부품 쌍마다 따로", not bad,
                      "; ".join(bad[:5]) if bad else f"{n}쌍 재어 겹친 부피 최대 {worst:.4f} 세제곱 mm(레버·핀 꼬치·손잡이·고리·막대·폴 둘·꼬치·뒤판·바닥판)"))
    # 11 레버 멈춤
    lp = lever_plan0()
    hits = []
    for k in range(0, 41):
        ph = -PHI + 2 * PHI * k / 40
        g_ = affinity.rotate(lp, ph, origin=O)
        hits.append(min(g_.distance(circ(K.SKEWER_D / 2, s_)) for s_ in STOPS))
    ok11 = hits[0] < 0.05 and hits[-1] < 0.05 and min(hits[1:-1]) > -1e-6 and all(h > 0 for h in hits[1:-1])
    rows.append(K.row("레버 아래 턱이 ±흔들림 끝에서 멈춤 꼬치에 닿고, 그 사이에서는 안 닿음", ok11,
                      f"턱 반지름 {lug_r():.1f} mm, 끝(±{PHI:.1f}°)에서 틈 {hits[0]:.3f}·{hits[-1]:.3f} mm, 사이에서 가장 가까울 때 {min(hits[1:-1]):.2f} mm"))
    # 12 손잡이
    hz0, hz1 = SK_HAN[1], SK_HAN[2]
    y_low = min(h[1] for ph in (-PHI, PHI) for h in handle_xy(ph)) - K.SKEWER_D / 2
    gap = 9e9
    for r in sample_states()[::3]:
        hk = handle_skewers(r["phi"])
        others = [m for nm, m in movers(r) if nm not in ("레버", "왼쪽 손잡이", "오른쪽 손잡이")] + [m for nm, m in statics() if nm not in ("뒤판", "바닥판")]
        for h in hk:
            for o in others:
                gap = min(gap, h.min_gap(o, 20.0))
    engage = Z_HB - Z_HH
    ok12 = HR >= 18 and hz0 >= 12 and hz1 <= 60 and y_low - K.BASE_TOP >= 12 and gap >= 12 and engage >= 8
    rows.append(K.row("손잡이: 받침에서 18 mm 이상, 꼬치 8 mm 이상 물림, 끝이 뒤판 앞 60 mm 이내, 뒤판·바닥판·다른 부품과 12 mm 이상", ok12,
                      f"손잡이 꼬치가 받침에서 {HR:g} mm, 돋을에 {engage:g} mm 물림, 뒤판 앞 {hz0:g}~{hz1:g} mm, 가장 낮을 때 바닥판 위 {y_low - K.BASE_TOP:.0f} mm, "
                      f"다른 부품(폴·핀·고리·막대·꼬치)과 가장 가까울 때 {gap:.1f} mm"))
    # 13 앞뒤 쌓기
    ok13 = (Z_R0[1] == Z_LV[0] and Z_LV[1] == Z_R1[0] and Z_R1[1] == Z_RK[0] and Z_RK[1] == Z_RF[0] and 12.0 == Z_RK[0]
            and Z_P1[0] - Z_RK[1] >= 0.5 and Z_P2[0] >= Z_P1[1] + 0.5 and Z_NOSE0 >= Z_RK[0] and Z_NOSE0 + 0.5 <= Z_RK[1]
            and Z_B1 == Z_P1[0] and Z_B2 == Z_P2[0] and Z_PR1[0] == Z_P1[1] and Z_PR2[0] == Z_P2[1]
            and SK_PIV[2] - Z_RF[1] >= 1 and SK_LOW[2] - Z_RF[1] >= 1 and SK_PIN[2] - Z_PR2[1] >= 1 and SK_PIN[2] - Z_PR1[1] >= 1
            and SK_PIN[1] >= Z_LV[0] and SK_STOP[2] > Z_LV[1] + 2)
    rows.append(K.row("앞뒤(z) 쌓기: 닿아야 할 것은 같은 높이, 꼬치가 고리 앞으로 나옴", ok13,
                      f"K11: 고리 {Z_R0[0]:g}~{Z_R0[1]:g} · 레버 {Z_LV[0]:g}~{Z_LV[1]:g} · 고리 {Z_R1[0]:g}~{Z_R1[1]:g} · 막대 {Z_RK[0]:g}~{Z_RK[1]:g} · 고리 {Z_RF[0]:g}~{Z_RF[1]:g}, 꼬치 끝 {SK_PIV[2]:g}; "
                      f"K6: 두꺼운 고리 3개 0~12 · 막대 · 고리, 꼬치 끝 {SK_LOW[2]:g}; 갈고리 코 z {Z_NOSE0:g}~ 가 막대 {Z_RK[0]:g}~{Z_RK[1]:g} 층에 들어감; "
                      f"왼쪽 핀: 돋을 ~{Z_B1:g} · 폴 판 {Z_P1[0]:g}~{Z_P1[1]:g} · 고리 ~{Z_PR1[1]:g}; 오른쪽 핀: 돋을 ~{Z_B2:g} · 폴 판 {Z_P2[0]:g}~{Z_P2[1]:g} · 고리 ~{Z_PR2[1]:g}, 핀 꼬치 끝 {SK_PIN[2]:g}; "
                      f"멈춤 꼬치 끝 {SK_STOP[2]:g}(레버 판 {Z_LV[0]:g}~{Z_LV[1]:g} 에 닿음)"))
    # 14 꼬치 길이
    lens = [(SK_PIV, -K.BOARD_T), (SK_LOW, -K.BOARD_T), (SK_STOP, -K.BOARD_T), (SK_PIN, None), (SK_HAN, None)]
    ok14 = all(s_["len"] % 5 == 0 for s_ in SKEWERS) and all(abs((z1 - z0) - Ln) < 1e-9 for Ln, z0, z1 in (SK_PIV, SK_LOW, SK_STOP, SK_PIN, SK_HAN)) \
        and max(z1 for _, _, z1 in (SK_PIV, SK_LOW, SK_STOP, SK_PIN, SK_HAN)) <= 60 and max(SK_PIV[2], SK_LOW[2], SK_STOP[2]) <= 40
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판 앞으로 60 mm 이내(뒤판에 꽂는 꼬치는 40 mm 이내)", ok14,
                      f"K11·K6 30(앞 {SK_PIV[2]:g}), 멈춤 20(앞 {SK_STOP[2]:g}), 레버 핀 30(z {SK_PIN[1]:g}~{SK_PIN[2]:g}), 손잡이 40(z {SK_HAN[1]:g}~{SK_HAN[2]:g})"))
    # 15 구멍 크기
    hr = {}
    hr["막대 홈(미끄럼)"] = (_hole_r(rack_asm(), 16.0, (0.0, (SLOT_TOP_C + SLOT_BOT_C) / 2)), K.TURN_D / 2)
    hr["레버 받침(도는)"] = (_hole_r(lever_asm(), 6.0, O), K.TURN_D / 2)
    hr["레버 핀(꼭 낌)"] = (_hole_r(lever_asm(), 15.0, (O[0] - A, O[1])), K.FIT_D / 2)
    hr["손잡이(꼭 낌)"] = (_hole_r(lever_asm(), 18.0, (O[0] + HR, O[1])), K.FIT_D / 2)
    hr["왼쪽 핀 폴(도는)"] = (_hole_r(pawl_local_asm(0), 22.5, (0.0, 0.0)), K.TURN_D / 2)
    hr["오른쪽 핀 폴(도는)"] = (_hole_r(pawl_local_asm(1), 27.0, (0.0, 0.0)), K.TURN_D / 2)
    ok15 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hr.values())
    hb = _hole_r(lever_asm(), 11.0, (O[0] + HR, O[1]))
    rows.append(K.row("꼬치가 구멍에 들어감(부품을 잘라 구멍 크기를 잼), 손잡이 구멍은 바닥이 막힘", ok15 and hb == 0.0,
                      ", ".join(f"{k} Ø{2 * a:.2f}" for k, (a, b) in hr.items()) + f" — 꼬치 Ø{K.SKEWER_D:g}; 손잡이 구멍 바닥(z {Z_HH:g}) 아래는 막힘"))
    # 16 살 두께
    walls = {}
    walls["막대(홈~가장자리)"] = K.min_wall(rack_plan())
    walls["레버 판"] = K.min_wall(K.D.man_slice(lever_asm(), 6.0))
    walls["레버 핀 돋을"] = K.min_wall(K.D.man_slice(lever_asm(), 15.0))
    walls["손잡이 돋을"] = K.min_wall(K.D.man_slice(lever_asm(), 18.0))
    walls["왼쪽 핀 폴 판"] = K.min_wall(K.D.man_slice(pawl_local_asm(0), 22.5))
    walls["오른쪽 핀 폴 판"] = K.min_wall(K.D.man_slice(pawl_local_asm(1), 27.0))
    walls["폴 막대 폭"] = BAR_W
    walls["갈고리 코 덩어리 폭"] = NOSE_REL[1][0] - NOSE_REL[4][0]
    walls["톱니 뿌리(세로)"] = P
    walls["폴 판 두께"] = Z_P1[1] - Z_P1[0]
    wmin = min(v for v in walls.values() if v is not None)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-6, ", ".join(f"{k} {v:.1f}" for k, v in walls.items() if v is not None)))
    # 17 서포트
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        badf = (nz < -0.72) & (zc > 0.05)
        a = float(ar[badf].sum())
        ok_ov &= a < 1.0
        rep.append(f"{p['file'][4:-4]} {a:.1f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 바닥이 아닌 곳에 아래를 보는 면이 없음)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s_ <= K.BED - 6 and abs(z) < 1e-6 for _, s_, z in sizes), ", ".join(f"{n_} {s_:.0f}" for n_, s_, _ in sizes) + " mm"))
    # 18 무대 안
    top = RACK_TOP + ytop
    rows.append(K.row("무대 안(바닥판 위·뒤판 안)", RACK_BOT - K.BASE_TOP >= 5 and top <= K.BOARD_Y[1] and HR + HB_R < K.BOARD_X[1],
                      f"막대 아래 끝 바닥판 위 {RACK_BOT - K.BASE_TOP:.1f} mm, 다 올렸을 때 막대 머리 {top:.1f}(뒤판 위 끝 {K.BOARD_Y[1]:g}), 레버 가로 ±{HR + HB_R:g}"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    rec, _ = main_run()
    s0 = rec[0]
    phi, Y, psi = s0["phi"], s0["Y"], s0["psi"]
    pk = pin_skewers(phi)
    hk = handle_skewers(phi)
    pp = pins(phi)
    return dict(
        turn=0,
        view=dict(az=-24, el=14, zoom=1.0),
        steps=[
            dict(text="꼬치를 표대로 잘라요(30 mm 4개, 40 mm 2개, 20 mm 2개). 무대는 똑바로 세워요.", add=[]),
            dict(text="K11 구멍에 30 mm 꼬치를 꼭 끼워 앞으로 24 mm 나오게 하고 얇은 고리 1개를 뒤판까지 밀어요. "
                      "K6 에도 30 mm 꼬치를 꽂고 두꺼운 고리 3개를 넣어요. I9·M9 에는 20 mm 멈춤 꼬치를 꽂아요.",
                 add=[dict(kind="skewer", len=SK_PIV[0], at=PIV_H, solid=_sk(*O, SK_PIV[1], SK_PIV[2])),
                      dict(kind="ring", t=2, solid=_ring(*O, Z_R0[0])),
                      dict(kind="skewer", len=SK_LOW[0], at=LOW_H, solid=_sk(*GL, SK_LOW[1], SK_LOW[2])),
                      dict(kind="ring", t=4, solid=_ring(*GL, 0.0, 4.0)),
                      dict(kind="ring", t=4, solid=_ring(*GL, 4.0, 4.0)),
                      dict(kind="ring", t=4, solid=_ring(*GL, 8.0, 4.0)),
                      dict(kind="skewer", len=SK_STOP[0], at=STOP_H[0], solid=_sk(*STOPS[0], SK_STOP[1], SK_STOP[2])),
                      dict(kind="skewer", len=SK_STOP[0], at=STOP_H[1], solid=_sk(*STOPS[1], SK_STOP[1], SK_STOP[2]))]),
            dict(text="레버의 핀 구멍 2곳에 30 mm 꼬치를, 손잡이 돋을 2곳에 40 mm 꼬치를 꽂아요. "
                      "레버를 돋을이 앞으로 오게 K11 꼬치에 끼우고 레버 앞에 얇은 고리 1개를 끼워요. 아래 턱이 I9·M9 꼬치 사이에 와요.",
                 add=[dict(kind="print", file="080-lever.stl", solid=lever_solid(phi)),
                      dict(kind="skewer", len=SK_PIN[0], at="레버 핀", solid=pk[0]),
                      dict(kind="skewer", len=SK_PIN[0], at="레버 핀", solid=pk[1]),
                      dict(kind="skewer", len=SK_HAN[0], at="손잡이", solid=hk[0]),
                      dict(kind="skewer", len=SK_HAN[0], at="손잡이", solid=hk[1]),
                      dict(kind="ring", t=2, solid=_ring(*O, Z_R1[0]))]),
            dict(text="홈 랙 막대를 넓은 머리가 위로 오게 들고, 가운데 홈을 K11 과 K6 꼬치에 함께 끼워 고리에 닿게 밀어요. "
                      "홈 위 끝이 K11 꼬치에 얹혀요. 두 꼬치 끝에 얇은 고리를 1개씩 끼워요.",
                 add=[dict(kind="print", file="080-rack.stl", solid=rack_solid(Y)),
                      dict(kind="ring", t=2, solid=_ring(*O, Z_RF[0])),
                      dict(kind="ring", t=2, solid=_ring(*GL, Z_RF[0]))]),
            dict(text="왼쪽 핀 폴(코가 오른쪽 아래)을 레버 왼쪽 핀에 끼워 돋을까지 밀어요. 폴이 막대 앞을 비스듬히 지나고, "
                      "갈고리 코가 막대 오른쪽 톱니 사이로 들어가요. 핀 끝에 얇은 고리 1개를 끼워요.",
                 add=[dict(kind="print", file="080-pawl-left.stl", solid=pawl_solid(0, phi, psi[0])),
                      dict(kind="ring", t=2, solid=_ring(*pp[0], Z_PR1[0]))]),
            dict(text="오른쪽 핀 폴을 레버 오른쪽 핀에 끼워요. 왼쪽 핀 폴 앞을 엇갈려 지나 갈고리 코가 막대 왼쪽 톱니 사이로 들어가요. "
                      "핀 끝에 얇은 고리 1개를 끼워요.",
                 add=[dict(kind="print", file="080-pawl-right.stl", solid=pawl_solid(1, phi, psi[1])),
                      dict(kind="ring", t=2, solid=_ring(*pp[1], Z_PR2[0]))]),
            dict(text="손잡이를 잡고 레버를 멈춤 꼬치에 닿을 때까지 천천히 흔들어요. 한 번 왕복할 때마다 막대가 톱니 4개(20 mm)씩 올라가요. "
                      "손을 놓으면 막대가 조금 내려앉다가 두 갈고리가 받쳐 멈춰요.", add=[]),
            dict(text="다시 내릴 때는 막대를 손으로 4 mm 쯤 들고, 두 갈고리 코를 엄지와 검지로 바깥으로 벌려 잡은 채 막대를 내려요. "
                      "홈 위 끝이 K11 꼬치에 얹히면 폴을 놓아요.", add=[]),
        ])
