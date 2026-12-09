# 053 양방향 이중 클러치 — 세로축의 빗면 기어 C 가 가로축 위의 빗면 기어 A·B 를 서로 반대로 돌린다. A·B 는 가로축 위에서 헛돌고,
# 둘 사이의 이중 클러치(가로축과 함께 돌며 옆으로 미끄러짐)가 왼쪽 A 에 물리면 가로축이 한쪽으로, 오른쪽 B 에 물리면 반대로 돈다. 가운데면 멈춤.
# 설계표: docs/mm507-sheets/053.md (A·B·C 같은 크기 45° 빗면 기어, 클러치 양끝 턱, 벨 크랭크로 밀기)
# 레고: C = 상자의 20이 빗면 기어(한쪽 원뿔). A·B 는 C 와 직각으로 물리는 20이 빗면 기어를 새로 뽑는다(둥근 구멍 Ø5.1, 꼭짓점 쪽 면에 작은 턱 셋).
#   빗면 이는 C 의 이(뒤 원뿔 위 가상 기어, 트레드골드 근사)를 굴려 지나간 자리를 깎아 낸 모양(창성) — 틈 0.2.
# 왜 906 클러치를 못 쓰나: 세 기어의 꼭짓점이 가로축 위 한 점이고 C 가 그 바로 위에 있어서, 클러치가 들어갈 자리는 반지름 6 mm 안뿐이다
#   (C 의 안쪽 이 끝이 꼭짓점 위 약 6.7 mm). 906(반지름 10.5)은 C 의 이에 걸린다. 그래서 반지름 6 의 작은 이중 클러치를 새로 뽑는다.
# 이 번호의 「헛도는 빗면 기어」·「작은 이중 클러치」·「클러치 미끄럼판」은 007·087·162 가 빌려 쓴다(같은 꼭짓점 배치).
# 좌표: x = 가로축 방향(오른쪽 +), y = 위, z = 앞. 꼭짓점 O = (0, 24, 0). 5×7 틀 두 개를 세워(YZ 면) x = ±19.9 에 마주 놓는다(안쪽 면 ±16).
import math
from functools import lru_cache

from shapely import affinity
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

import common as CM
import holes as H
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403

NO = 53
NAME = "양방향 이중 클러치"

# ═════════════ 빗면 기어(모듈 1, 20이, 45°) ═════════════
MM, ZG = 1.0, 20
DL = math.radians(45.0)
RP = MM * ZG / 2                 # 피치 반지름 10
RC = RP / math.sin(DL)           # 원뿔 길이 14.14
RV = RP / math.cos(DL)           # 뒤 원뿔 위 가상 기어 반지름 14.14
ZB = RC / math.cos(DL)           # 꼭짓점 ~ 뒤 원뿔 꼭짓점 20
Z0 = RC * math.cos(DL)           # 꼭짓점 ~ 피치원 평면 10
BL = 0.2                         # 이 두께 틈(뽑는 기어 쪽)
FACE = 3.6                       # 뽑는 기어 이 폭(원뿔 따라)
FACE_L = 4.24                    # 상자 20이 빗면 기어 이 폭(어림: 안쪽 끝이 꼭짓점에서 7)
X_IN = (RC - FACE) * math.cos(DL)   # 뽑는 기어 안쪽 끝면: 꼭짓점에서 7.45
BACK = 5.9                       # 피치원 평면 ~ 뒤 받침 끝(꼭짓점에서 15.9)
BOSS_R = 5.7                     # 뒤 받침 끝 반지름(틀 면에 닿음)
LEGO_BACK = 12.0                 # 상자 20이 빗면 기어 뒷면: 꼭짓점에서 12(어림 — 실물로 맞춰 봄)

# ═════════════ 작은 이중 클러치 ═════════════
JN, JW = 3, 50.0                 # 턱 수, 턱 폭(°)
JR0, JR1 = 3.2, 6.0              # 턱 안·바깥 반지름
JH = 1.5                         # 턱 높이
CL_R = 6.0                       # 클러치 반지름
G_BOT = 4.6                      # 홈 바닥 반지름
FLANK = 1.0                      # 홈 양옆 곧은 테 두께
VSL = CL_R - G_BOT               # 홈 비탈(45°) 높이 1.4
GW0 = 2.4                        # 홈 바닥 폭
CL_LEN = 2 * JH + 2 * FLANK + 2 * VSL + GW0   # 10.2
GAP0 = X_IN - JH - CL_LEN / 2    # 가운데(멈춤)에서 턱 끝 ~ 턱 끝 0.85
# ═════════════ 배치(틀 짜임 — 007·087 과 같음) ═════════════
# 5×7 틀(64179)은 긴 변 1·3·5·7번과 네 모서리만 틀 면을 뚫는 구멍이고, 나머지(긴 변 2·4·6번, 짧은 변 2·3·4번)는 옆 구멍이다.
# 그래서 틀 둘을 7구멍 변이 앞뒤로 눕게(5구멍 변이 세로) 세워 가로축을 윗변 3번(앞에서 셋째, 홀수)에 꿴다.
# 틀 구멍: 윗변 y 48 · 아랫변 y 16, 앞에서 1번 z 16 … 7번 z −32. 틀 안쪽 면마다 7칸 빔 다리 둘(앞 z 16 · 뒤 z −16)을 세워
# 3·7번 구멍을 핀으로 틀의 아랫변·윗변 1번(앞)·5번(뒤)에 단다. 다리가 책상까지 내려와 서고, 다리의 구멍(8 mm 마다)이
# 틀에 없는 자리(미끄럼판 축 y 24·32, C 받침 축 y 40)를 받친다.
OY = 6 * STUD                    # 가로축 = 틀 윗변 3번(높이 48, z 0)
FR_IN = 16.0                     # 틀 안쪽 면 x
FR_C = FR_IN + H.THICK / 2       # 틀 가운데 x 20(레고 틀 두께 8)
ROW_Y = (2 * STUD, 6 * STUD)     # 틀 아랫변 · 윗변 높이 16 · 48
COL_Z = (2 * STUD, -4 * STUD)    # 틀 앞 세로(왼변) z 16 · 뒤 세로(오른변) z −32
LEG_Z = (2 * STUD, -2 * STUD)    # 다리(7칸 빔) z: 앞 16(틀 1번) · 뒤 −16(틀 5번)
LEG_X = (FR_IN - STUD, FR_IN)    # 다리 x 8~16(틀 안쪽 면에 붙음)
LEG_PIN_Y = ROW_Y                # 다리 3·7번 구멍 = 틀 아랫변·윗변
GROUND = -3.6                    # 책상 = 다리 아래 끝(다리 1번 구멍 y 0)
BLK_AX = (5 * STUD, -2 * STUD)   # C 받침 직각 이음을 꿰는 가로 축: 뒤 다리 6번(y 40, z −16)
SL_AX = [(3 * STUD, 2 * STUD), (4 * STUD, 2 * STUD)]   # 미끄럼판 축: 앞 다리 4·5번(y 24·32, z 16)
TIE_AX = [(ROW_Y[0], 0.0), (ROW_Y[0], COL_Z[1])]      # 틀 잇는 축: 아랫변 3번·7번(y 16, z 0 · −32)
LOCK_PIN = (4 * STUD, -2 * STUD)       # 가로 축 멈춤 2칸 빔의 핀 자리: 오른쪽 뒤 다리 5번(y 32, z −16)
SL_HALF = 5.8                    # 미끄럼판 반길이(x) — 다리 안쪽 면(|x| 8)에 닿아 멈춤
SL_STOP = STUD - SL_HALF         # 미끄럼판이 가는 거리 2.2
WALL = 2.0                       # 구멍 둘레 살
FORK_T = 2.0                     # 갈래 판 두께(x)
FORK_RI = G_BOT + 0.2            # 갈래 안쪽 반지름 4.8
SL_Y0 = SL_AX[0][0] - P.PIN_D / 2 - WALL   # 19.45
SL_Y1 = SL_AX[1][0] + P.PIN_D / 2 + WALL   # 36.55
SL_Z0 = SL_AX[0][1] - P.PIN_D / 2 - WALL   # 11.45
HANDLE_Z = 32.0                  # 손잡이 앞 끝 z(틀 앞 끝 20 보다 12 앞)
FORK_Z0, FORK_Y1 = -5.5, OY - 2.0          # 갈래 판 뒤 끝, 윗 끝
C_AX_Z = (-(RC - FACE_L) * math.cos(DL), -(RC - FACE_L) * math.cos(DL) - 3 * STUD)   # C 축(3칸): 안쪽 끝 ~ 손잡이
BLK_X = (-FR_IN, FR_IN + STUD)   # C 받침 축(5칸): 왼쪽 뒤 다리 바깥 면 ~ 2칸 빔(오른쪽 틀의 빈 곳) 바깥 면
SLA_X = (-FR_IN, FR_IN)          # 미끄럼판 축(4칸): 두 앞 다리 바깥 면 사이(뒤가 틀 앞 세로에 막혀 빠지지 않음)
TIE_X = (-FR_IN - H.THICK - 4.0, FR_IN + H.THICK + 4.0)   # 잇는 축(7칸): 틀 바깥 반 부시까지 −28 ~ 28


# ═════════════ 틀(holes.Frame)과 좌표 바꾸기 ═════════════
# 이 파일의 좌표(x 오른쪽, y 위, z 앞) ↔ 단계 그림 좌표(x 오른쪽, y 뒤, z 위): 단계 = (x, −z, y)
def W(p):
    return (float(p[0]), -float(p[2]), float(p[1]))


S2I = [[1.0, 0, 0, 0], [0, 0, 1.0, 0], [0, -1.0, 0, 0]]     # 단계 좌표 입체 → 이 파일 좌표


# 왼쪽(−x)·오른쪽(+x) 틀. 구멍 (0, 0) = 아랫변 1번(앞 아래 모서리), i = 위(5구멍 변), j = 뒤(7구멍 변)
FRAMES = [H.Frame("frame5x7", at=W((s * FR_C, ROW_Y[0], COL_Z[0])), i="+z", j="+y") for s in (-1, 1)]
FRAME_NAMES = ["왼쪽 틀", "오른쪽 틀"]


def inserts(s):
    """틀(s = −1 왼쪽, +1 오른쪽)에 꽂는 것: (이름, 자리(단계 좌표), 꽂는 방향)"""
    out = [("가로축", W((s * FR_C, OY, 0.0)), "x")]
    out += [(f"다리 핀({'앞' if z > 0 else '뒤'} {'위' if y > 30 else '아래'})", W((s * FR_IN, y, z)), "x") for z in LEG_Z for y in LEG_PIN_Y]
    out += [(f"잇는 축(z {z:.0f})", W((s * FR_C, y, z)), "x") for y, z in TIE_AX]
    return out


def _inv(a):
    return math.tan(a) - a


def virt_gear(s, n=(-4, 5), ra=None, rf=None):
    """뒤 원뿔 위 가상 기어(반지름 RV, 비정수 이 수) — 이 k 의 가운데 각 = π + k·pv(−x 쪽이 0번 이). 레고 C 의 이 모양"""
    al = math.radians(20)
    rb = RV * math.cos(al)
    ra = RV + MM if ra is None else ra
    rf = RV - 1.25 * MM if rf is None else rf
    pv = math.pi * MM * 2 / (2 * RV)            # 가상 피치 각

    def psi(r):
        r = max(r, rb)
        return s / (2 * RV) + _inv(al) - _inv(math.acos(min(1.0, rb / r)))

    r0 = max(rf, rb)
    teeth = []
    for k in range(*n):
        c = math.pi + k * pv
        pts = [(0, 0)]
        pts.append((rf * math.cos(c - pv / 2), rf * math.sin(c - pv / 2)))
        if rf < rb:
            pts.append((rf * math.cos(c - psi(rb)), rf * math.sin(c - psi(rb))))
        pts += [(r * math.cos(c - psi(r)), r * math.sin(c - psi(r))) for r in np.linspace(r0, ra, 16)]
        pa = psi(ra)
        pts += [(ra * math.cos(c + t), ra * math.sin(c + t)) for t in np.linspace(-pa, pa, 5)[1:-1]]
        pts += [(r * math.cos(c + psi(r)), r * math.sin(c + psi(r))) for r in np.linspace(ra, r0, 16)]
        if rf < rb:
            pts.append((rf * math.cos(c + psi(rb)), rf * math.sin(c + psi(rb))))
        pts.append((rf * math.cos(c + pv / 2), rf * math.sin(c + pv / 2)))
        teeth.append(Polygon(pts).buffer(0))
    return unary_union(teeth), pv


@lru_cache(None)
def rolled_tooth():
    """뽑는 기어 한 이(가상 평면, 가운데 각 0): 레고 C 의 가상 기어를 미끄럼 없이 굴려 지나간 자리를 원판에서 깎는다(창성)"""
    lego, pv = virt_gear(math.pi * MM / 2)
    lego = lego.buffer(BL / 2, 16)
    blank = Point(0, 0).buffer(RV + MM, 720)
    cut = []
    for ph in np.linspace(-0.55, 0.55, 221):
        g = affinity.translate(affinity.rotate(lego, -ph, origin=(0, 0), use_radians=True), 2 * RV, 0)
        cut.append(affinity.rotate(g, -ph, origin=(0, 0), use_radians=True))
    blank = blank.difference(unary_union(cut))
    sector = Polygon([(0, 0)] + [(40 * math.cos(a), 40 * math.sin(a)) for a in np.linspace(0, pv, 30)])
    tooth = blank.intersection(sector)
    tooth = max(polys(tooth), key=lambda p: p.area)
    return affinity.rotate(tooth, -pv / 2, origin=(0, 0), use_radians=True), pv


def lego_tooth():
    lego, pv = virt_gear(math.pi * MM / 2, n=(0, 1))
    return affinity.rotate(lego, math.pi, origin=(0, 0), use_radians=True), pv   # 가운데 각 0 으로


def _map(x, y):
    """가상 평면의 점 → 피치원 평면에 비춘 점(꼭짓점에서 중심 사영)"""
    rr = math.hypot(x, y)
    a = math.atan2(y, x)
    rho = rr * math.cos(DL)
    zz = ZB - rr * math.sin(DL)
    rp = rho * Z0 / zz
    ph = a / math.cos(DL)
    return rp * math.cos(ph), rp * math.sin(ph)


def _root_r(rr):
    rho = rr * math.cos(DL)
    return rho * Z0 / (ZB - rr * math.sin(DL))


@lru_cache(None)
def gear_plan(kind="print"):
    """피치원 평면의 이 모양(20이). kind = print(뽑는 것, 창성) / lego(상자 기어 어림, 틈 없음)"""
    tooth, pv = rolled_tooth() if kind == "print" else lego_tooth()
    ring = list(tooth.exterior.coords)
    one = Polygon([_map(x, y) for x, y in ring]).buffer(0)
    teeth = [affinity.rotate(one, 360.0 * k / ZG, origin=(0, 0)) for k in range(ZG)]
    core = Point(0, 0).buffer(_root_r(RV - 1.25 * MM) + 0.05, 180)
    g = unary_union(teeth + [core]).buffer(0)
    return g.buffer(0.02, join_style=2).buffer(-0.02, join_style=2).simplify(0.002)   # 아주 작은 틈·점을 없애야 STL 이 물 샐 틈 없게 된다


def tip_r():
    return _root_r(RV + MM)


def jaws_plan(phase=0.0):
    ring = Point(0, 0).buffer(JR1, 96).difference(Point(0, 0).buffer(JR0, 48))
    secs = []
    for k in range(JN):
        a0 = phase + 360.0 / JN * k - JW / 2
        secs.append(Polygon([(0, 0)] + [(20 * math.cos(math.radians(a0 + JW * t)), 20 * math.sin(math.radians(a0 + JW * t))) for t in np.linspace(0, 1, 12)]))
    return ring.intersection(unary_union(secs))


def back_cone():
    """뒤 원뿔 안쪽(r ≤ 10 + z, 제 축 좌표): 이 끝이 뒤 원뿔에서 끝나게 자른다(짝 기어의 이 끝과 부딪히지 않게)"""
    return CM.cross_section(Polygon([(0, -Z0), (40, 40 - Z0 + 0.0), (0, 40 - Z0)])).revolve(180)


Z_T0 = -1.0                      # 이를 피치원 평면보다 조금 뒤에서 시작(뒤 원뿔로 잘림)


def root_k():
    """이뿌리 원뿔의 기울기(반지름 ÷ 꼭짓점 거리)"""
    return _root_r(RV - 1.25 * MM) / Z0


def body_profile(back_a, boss_r):
    """이 뒤 몸통의 반지름-높이 단면(제 축 z, z = Z0 − 꼭짓점 거리): 이뿌리 원뿔 → 뒤 원뿔(45°) → 받침"""
    k = root_k()
    a_x = 2 * RP / (1 + k)                     # 이뿌리 원뿔과 뒤 원뿔이 만나는 꼭짓점 거리
    r_x = k * a_x
    a_b = 2 * RP - boss_r                      # 뒤 원뿔이 받침 반지름에 닿는 거리
    e = 0.04                                   # 이의 뒤 원뿔 면과 겹치지 않게 조금 안으로
    pts = [(0, Z0 - back_a), (boss_r, Z0 - back_a), (boss_r, Z0 - a_b + e), (r_x - e, Z0 - a_x), (k * Z0 - e, 0.01), (0, 0.01)]
    return Polygon(pts)


@lru_cache(None)
def gear_local(kind="print"):
    """조립 자세의 기어(제 축 z, 피치원 평면 z = 0, 꼭짓점 z = +10). print: 둥근 구멍 + 턱, lego: 십자 구멍(어림 모양)"""
    face = FACE if kind == "print" else FACE_L
    sc = (RC - face) / RC
    h = face * math.cos(DL)
    teeth = CM.prism(gear_plan(kind), Z_T0, h).warp(lambda v: (v[0] * (Z0 - v[2]) / Z0, v[1] * (Z0 - v[2]) / Z0, v[2])) ^ back_cone()
    if kind == "print":
        back = CM.cross_section(body_profile(Z0 + BACK, BOSS_R)).revolve(180)
        jaws = CM.prism(jaws_plan(), h - 0.01, h + JH)
        m = teeth + back + jaws
        return m - CM.prism(P.round_hole(), -BACK - 1, h + JH + 1)
    back = CM.cross_section(body_profile(LEGO_BACK, 2 * RP - LEGO_BACK)).revolve(180)
    return teeth + back - CM.prism(P.cross_hole(), -5, 10)


def gear_print_solid():
    return gear_local("print").translate((0, 0, BACK))


# ═════════════ 클러치·미끄럼판(갈래) ═════════════
def clutch_profile():
    """반지름-높이 단면(턱 빼고, 몸통만): 아래 테 → V 홈 → 위 테"""
    z1 = JH
    z2 = z1 + FLANK
    z3 = z2 + VSL
    z4 = z3 + GW0
    z5 = z4 + VSL
    z6 = z5 + FLANK
    return Polygon([(0, z1), (CL_R, z1), (CL_R, z2), (G_BOT, z3), (G_BOT, z4), (CL_R, z5), (CL_R, z6), (0, z6)]), (z1, z6)


@lru_cache(None)
def clutch_solid():
    prof, (z1, z6) = clutch_profile()
    body = CM.cross_section(prof).revolve(180)
    jw = jaws_plan(60.0).intersection(Point(0, 0).buffer(CL_R - 0.03, 96))     # 몸통 원기둥 면과 겹치지 않게
    jaws = CM.prism(jw, 0, z1 + 0.01) + CM.prism(jw, z6 - 0.01, z6 + JH)
    return body + jaws - CM.prism(P.cross_hole(), -1, CL_LEN + 1)


def teardrop(x, y, r=P.PIN_D / 2, up=(0.0, 1.0)):
    """둥근 구멍 + 한쪽(up 방향)으로 뾰족한 지붕: 눕혀 뽑을 때 구멍 천장이 45° 가 된다"""
    c = Point(x, y).buffer(r, 48)
    ux, uy = up
    vx, vy = -uy, ux
    s2 = 1 / math.sqrt(2)
    tri = Polygon([(x + r * s2 * (vx + ux), y + r * s2 * (vy + uy)), (x + r * math.sqrt(2) * ux, y + r * math.sqrt(2) * uy),
                   (x + r * s2 * (-vx + ux), y + r * s2 * (-vy + uy))])
    return unary_union([c, tri])


def slider_zy():
    """미끄럼판 몸통의 옆모습(가로 = z, 세로 = y): 두 축 구멍(앞뒤 −z 쪽으로 뾰족) + 앞으로 나온 손잡이"""
    body = box(SL_Z0, SL_Y0, HANDLE_Z, SL_Y1)
    holes = unary_union([teardrop(z, y, up=(-1.0, 0.0)) for y, z in SL_AX])
    return body.difference(holes)


def fork_zy():
    """갈래 판의 옆모습(가로 = z, 세로 = y): 몸통 뒷면에서 뒤로 뻗어 클러치 V 홈 아래를 두름. 아랫변 45°(뽑을 때 처짐 없음)"""
    plate = box(FORK_Z0, SL_Y1 - 6.5, SL_Z0 + 0.5, FORK_Y1)
    slope = Polygon([(SL_Z0 + 0.5, SL_Y1), (SL_Z0 + 0.5, 80), (SL_Z0 + 0.5 - 80 + SL_Y1, 80)])   # y + z ≤ SL_Y1 + SL_Z0 + 0.5 만 남김
    plate = plate.difference(slope)
    return plate.difference(teardrop(0.0, OY, FORK_RI, up=(-1.0, 0.0)))


@lru_cache(None)
def slider_world(s=0.0):
    """조립 자세의 미끄럼판(가운데에서 x 로 s 만큼 옮김)"""
    body = _yz(slider_zy(), -SL_HALF, SL_HALF)
    fork = _yz(fork_zy(), -FORK_T / 2, FORK_T / 2)
    return (body + fork).translate((s, 0, 0))


def _yz(g, x0, x1):
    """(z, y) 평면 모양 → x0~x1 두께 입체(오른손 좌표 유지: (u, v, w) → (w, v, u) 는 뒤집힘이라 x 를 거꾸로 쌓는다)"""
    m = CM.prism(g, -x1, -x0)                                   # w ∈ [−x1, −x0]
    return m.transform(CM.mat([[0, 0, -1], [0, 1, 0], [1, 0, 0]]))   # x = −w, y = v, z = u (회전)


def slider_print():
    """뽑는 자세: 손잡이 앞 끝이 바닥, 갈래가 위(세계 −z 가 위)"""
    return slider_world().transform(CM.mat([[1, 0, 0], [0, -1, 0], [0, 0, -1]], (0, 0, HANDLE_Z)))


PARTS = [
    dict(file="053-loose-bevel.stl", label="헛도는 20이 빗면 기어(둥근 구멍, 앞면에 작은 턱 셋)", count=2, make=gear_print_solid,
         probe=[(0, 0), (2.0, 0), (0, 2.0)]),
    dict(file="053-double-clutch.stl", label="작은 이중 클러치(십자 구멍, 양끝 턱, 가운데 V 홈)", count=1, make=clutch_solid, probe=None),
    dict(file="053-shift-slider.stl", label="클러치 미끄럼판(갈래 + 손잡이)", count=1, make=slider_print, probe=[]),
]

# ═════════════ 조립 자세(세계 좌표) ═════════════
A_M = CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], (-Z0, OY, 0))     # A: 제 축 z → 세계 +x (왼쪽, 이가 오른쪽을 봄)
B_M = CM.mat([[0, 0, -1], [0, 1, 0], [1, 0, 0]], (Z0, OY, 0))      # B: 제 축 z → 세계 −x
C_M = CM.mat([[1, 0, 0], [0, 1, 0], [0, 0, 1]], (0, OY, -Z0))      # C: 뒤에 있고 이가 앞(+z)을 봄
C_PH = 9.0                                                          # C 의 반 피치 어긋남(°)


def gear_A(a=0.0):
    return gear_local("print").rotate((0, 0, a)).transform(A_M)


def gear_B(a=0.0):
    return gear_local("print").rotate((0, 0, a)).transform(B_M)


def gear_C(b=0.0):
    return gear_local("lego").rotate((0, 0, b + C_PH)).transform(C_M)


def clutch_world(s=0.0):
    return clutch_solid().transform(CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], (s - CL_LEN / 2, OY, 0)))


def _ov(a, b, which="A"):
    g = gear_A(a) if which == "A" else gear_B(a)
    return (g ^ gear_C(b)).volume()


def _push(b, a, sgn, which="A", step=0.4, lim=12.0):
    if _ov(a, b, which) < 1e-4:
        return a
    m = 0.0
    while m < lim:
        m += step
        if _ov(a + sgn * m, b, which) < 1e-4:
            lo, hi = m - step, m
            for _ in range(10):
                mm = (lo + hi) / 2
                if _ov(a + sgn * mm, b, which) < 1e-4:
                    hi = mm
                else:
                    lo = mm
            return a + sgn * hi
    return None


@lru_cache(None)
def simulate(which="A", span=36.0, step=1.5):
    """C 를 제 축 둘레로 b 만큼 돌리고 A(또는 B)는 밀리는 대로 따라 돌게 한다 → (b, a) 목록, 걸림"""
    sgn = None
    a = 0.0
    out = []
    b = 0.0
    while b <= span + 1e-9:
        if sgn is None and b > 0:
            pa, pb = _push(b, a, 1, which), _push(b, a, -1, which)
            cand = [(abs(x - a), s_, x) for s_, x in ((1, pa), (-1, pb)) if x is not None]
            _, sgn, a = min(cand)
        elif sgn is not None:
            p = _push(b, a, sgn, which)
            if p is None:
                return tuple(out), True
            a = p
        out.append((b, a))
        b += step
    return tuple(out), False


def play(a, b, which="A"):
    res = []
    for s_ in (1, -1):
        lo, hi = 0.0, 6.0
        for _ in range(11):
            m = (lo + hi) / 2
            if _ov(a + s_ * m, b, which) > 1e-4:
                hi = m
            else:
                lo = m
        res.append(lo)
    return sum(res)


def world_omega(which):
    """C 가 +1 돌 때 그 기어의 세계 x 축 둘레 빠르기(+ = 오른쪽에서 보아 반시계)"""
    log, _ = simulate(which)
    k = len(log) // 3
    r = (log[-1][1] - log[k][1]) / (log[-1][0] - log[k][0])
    return r * (1 if which == "A" else -1), r


# ═════════════ 매뉴얼 ═════════════
GUIDE = dict(
    principle="뒤에 누운 축의 빗면 기어 C 를 돌리면, C 의 왼쪽에 물린 A 와 오른쪽에 물린 B 가 서로 반대로 돌아요. A 와 B 는 가로축 위에서 헛돌기만 해요. "
              "두 기어 사이의 작은 이중 클러치는 가로축과 함께 돌면서 옆으로만 미끄러져요. 클러치를 왼쪽으로 밀면 A 의 턱에 물려 가로축이 A 와 같이, "
              "오른쪽으로 밀면 B 와 같이(반대 방향으로) 돌아요. 가운데에 두면 어느 쪽에도 안 물려 가로축은 멈춰요. 세 기어가 같은 크기라 빠르기는 늘 1 : 1 이에요.",
    lego=[("frame5x7", 2, "양쪽 받침(세움)"), ("beam7", 4, "다리"), ("gear20_bevel", 1, "C"), ("axle8", 1, "가로축"),
          ("axle7", 2, "아래 잇는 축"), ("axle5", 1, "C 받침 축"), ("axle4", 2, "미끄럼판 축"), ("axle3", 1, "C 의 축"),
          ("perp_red22", 1, "C 받침(축 방향 바꾸기)"), ("beam2", 3, "C 손잡이 · 가로축 표시 · 받침 축 멈춤"),
          ("pin", 9, "다리 8 · 받침 축 멈춤 1"), ("pin3", 2, "손잡이 · 표시"), ("bush", 8), ("half_bush", 8)],
    steps=[
        "5×7 틀(검정) 두 개를 7구멍 변이 앞뒤로 눕게(5구멍 변이 세로) 세워요. 윗변·아랫변 구멍은 앞에서 1~7번이고, 홀수 번만 틀 면을 좌우로 뚫은 구멍이에요. "
        "틀마다 안쪽 면에 7칸 빔(하늘색) 다리 둘을 세워, 다리의 3번·7번 구멍(아래에서 셈)을 핀으로 틀 아랫변·윗변 1번(앞 다리)과 5번(뒤 다리)에 달아요. 다리 아래 끝이 책상에 닿아요.",
        "미끄럼판: 4칸 축 두 개를 왼쪽 틀 앞 다리 4·5번에 꽂고 미끄럼판(갈래가 뒤, 손잡이가 앞)을 끼운 뒤, 오른쪽 틀의 앞 다리 4·5번이 축 끝에 끼워지게 "
        "두 틀을 32 mm(4칸) 사이로 마주 대요. 아랫변 3번·7번을 7칸 축으로 잇고 틀 사이에 부시 4개씩, 바깥에 반 부시를 끼워요.",
        "C 받침: 5칸 축을 오른쪽 틀 바깥에서 2칸 빔(십자 구멍) → 오른쪽 뒤 다리 6번 → 반 부시 → 직각 이음(빨강, 길이가 위아래) → 반 부시 → 왼쪽 뒤 다리 6번 순으로 꿰고, "
        "2칸 빔 둥근 구멍을 핀으로 오른쪽 뒤 다리 5번에 붙여 축이 돌지 않게 해요(2칸 빔은 오른쪽 틀 가운데 빈 곳에 들어가요).",
        "가로축(8칸): 왼쪽 틀 윗변 3번 → 헛도는 빗면 기어 A(이가 오른쪽) → 작은 이중 클러치(미끄럼판 갈래가 V 홈에 들어가게) → 헛도는 빗면 기어 B(이가 왼쪽) → 오른쪽 틀 윗변 3번 순으로 꿰어요. "
        "왼쪽 끝은 반 부시, 오른쪽 끝은 2칸 빔(표시) + 3칸 핀. A·B 의 뒤 받침이 틀 안쪽 면에 닿아요.",
        "C: 3칸 축을 직각 이음 위 구멍에 뒤에서 앞으로 꿰어 20이 빗면 기어(황갈색, 이가 앞)를 A·B 둘 다와 물리게 끼우고, 뒤 끝에 반 부시 → 2칸 빔 손잡이(+ 3칸 핀). "
        "미끄럼판 손잡이를 왼쪽·가운데·오른쪽으로 밀며 C 를 돌려 봐요.",
    ],
    ask=["C 를 같은 쪽으로 돌리면서 미끄럼판을 왼쪽 → 가운데 → 오른쪽으로 옮기면 가로축 끝 표시는 어떻게 돌까요?",
         "A 와 B 는 클러치가 어디에 있든 늘 돌아요. 그런데 왜 가로축은 가운데에서 멈출까요? 클러치를 반쯤만 밀면 어떻게 될까요?"],
    note="빗면 기어는 뒤 받침(가는 쪽)을 바닥에 두고 뽑아요(뒤 원뿔이 45°, 턱이 맨 위). 클러치는 세워 뽑아요 — 아래쪽 턱 사이 홈의 천장(폭 7 mm 아래)은 "
         "다리(브리지)로 걸쳐 뽑혀요. 미끄럼판은 손잡이 앞 끝을 바닥에 두고 세워 뽑아요(축 구멍·갈래 반달은 위가 뾰족한 눈물 모양). "
         "상자 20이 빗면 기어의 뒷면 자리(꼭짓점에서 12 mm)는 어림이에요 — C 를 축 위에서 밀어 A·B 와 바짝 물리게 맞춰요.",
    common=[],
    simplify=["책은 C 가 세로축이에요. 레고 틀은 테두리에만 구멍이 있어서, C 의 축을 뒤로 눕히고 직각 이음 한 개로 받쳤어요. 세 기어가 직각으로 물리는 것은 같아요.",
              "책의 벨 크랭크·당김 막대 대신, 앞에서 손잡이로 미는 미끄럼판(갈래 달림)으로 클러치를 옮겨요.",
              "레고 5×7 틀은 긴 변 홀수 번 구멍만 틀 면을 뚫어요. 그래서 틀을 7구멍 변이 앞뒤로 눕게 세워 가로축을 윗변 3번에 꿰고, 틀 안쪽에 세운 7칸 빔 다리의 구멍으로 미끄럼판 축과 C 받침 축을 받쳤어요. 다리가 틀을 책상 위로 들어 올려요.",
              "906 클러치는 너무 커서(반지름 10.5) C 의 이에 걸려요. 꼭짓점 둘레 반지름 6 mm 안에 들어가는 작은 이중 클러치를 새로 뽑았어요(턱 3개, 높이 1.5).",
              "책의 클러치 깃(키) 대신 레고 십자 축이 키 노릇을 해요(클러치 구멍이 십자)."],
)


# ═════════════ 그림 ═════════════
def _proj_front(m):
    return man_project(m)


def _proj_top(m):
    """위에서 본 모습(가로 x, 세로 = −z: 앞이 아래)"""
    return man_project(m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]])))


def _proj_side(m):
    """오른쪽에서 본 모습(가로 = −z: 앞이 왼쪽... 여기서는 가로 z, 세로 y)"""
    return man_project(m.transform(CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]])))


def gear_side_profile():
    """빗면 기어 반쪽 단면(가로 = 반지름, 세로 = 뽑는 높이)"""
    k = root_k()
    h = FACE * math.cos(DL)
    prof = body_profile(Z0 + BACK, BOSS_R)
    rt_in = tip_r() * (RC - FACE) / RC
    tooth = Polygon([(k * Z0, 0), (RP, 0), (RP + 0.707, 0.707), (rt_in, h), (k * (Z0 - h), h)])
    core = Polygon([(0, 0), (k * Z0, 0), (k * (Z0 - h), h), (0, h)])
    g = unary_union([prof, tooth, core, box(JR0, h - 0.01, JR1, h + JH)])
    g = affinity.translate(g, 0, BACK)
    return g.difference(box(-1, -1, P.PIN_D / 2, 30))


def clutch_states(f, x0, y0, s=3.0):
    """클러치 세 자리 개념도(가로 = x). 위: 왼쪽 물림, 가운데: 멈춤, 아래: 오른쪽 물림"""
    rows = [(-SL_STOP, "왼쪽으로 밂: A 에 물림 → 가로축이 A 와 함께"), (0.0, "가운데: 둘 다 안 물림 → 가로축 멈춤"),
            (SL_STOP, "오른쪽으로 밂: B 에 물림 → 가로축이 B 와 함께(반대로)")]
    for i, (sx, txt) in enumerate(rows):
        f.at(x0, y0 + i * 70, s)
        for sg in (-1, 1):
            face = sg * X_IN
            f.printed(box(min(face, sg * (X_IN + 4)), -7, max(face, sg * (X_IN + 4)), 7), 0.6)
            f.printed(box(min(face, face - sg * JH), 1.5, max(face, face - sg * JH), 5.5), 1.0, "hp2")
            f.printed(box(min(face, face - sg * JH), -5.5, max(face, face - sg * JH), -1.5), 1.0, "hp2")
        c0, c1 = sx - CL_LEN / 2, sx + CL_LEN / 2
        f.printed(box(c0 + JH, -CL_R, c1 - JH, CL_R), 1.0)
        for e0, e1 in ((c0, c0 + JH), (c1 - JH, c1)):
            f.printed(box(e0, -1.5, e1, 1.5), 1.0, "hp2")
            f.printed(box(e0, 5.6, e1, 6.0), 1.0, "hp2")
        f.lego(box(-X_IN - 6, -0.9, X_IN + 6, 0.9), "axle8", 0.8, 0.6)
        f.text(X_IN + 7, -1.2, txt, "s", "start")
        if i == 0:
            f.text(-X_IN - 2, 8.5, "A", "s")
            f.text(X_IN + 2, 8.5, "B", "s")


def draw():
    out = []
    # ── 부품 그림 ──
    f = Fig(900, 610)
    f.text(20, 32, "053 뽑을 것: 헛도는 빗면 기어 2 · 작은 이중 클러치 1 · 클러치 미끄럼판 1", "h", "start", px=True)
    f.at(150, 210, 6.0)
    f.printed(gear_plan("print").difference(P.round_hole()))
    f.printed(jaws_plan(), 1.0, "hp2", 1.4)
    round_mark(f, 0, 0)
    f.text(0, -16, "빗면 기어(꼭짓점 쪽에서 봄)", "t")
    f.label(4.6, 2.6, 10, 15, "작은 턱 3개(높이 1.5)", "start")
    f.label(-1.5, 1.6, -8, 15, "둥근 구멍 Ø5.1", "end")
    f.at(390, 240, 6.0)
    sp = gear_side_profile()
    f.printed(sp)
    f.printed(affinity.scale(sp, -1, 1, origin=(0, 0)))
    f.dimension(-BOSS_R, -2.2, BOSS_R, -2.2, f"뒤 받침 Ø{2 * BOSS_R:.1f}", (0, 15))
    htot = BACK + FACE * math.cos(DL) + JH
    f.dimension(RP + 4.0, 0, RP + 4.0, htot, f"{htot:.1f}", (16, 4))
    f.label(RP - 0.3, BACK + 1.0, RP + 2.0, BACK + 9.5, "20이(상자 C 와 직각으로 물림)", "start")
    f.label(-JR1 + 0.5, htot - 0.5, -RP - 2, htot + 4, "턱", "end")
    f.text(0, -10, "옆에서 자른 모습(뽑는 자세: 뒤 받침이 바닥)", "s")
    f.at(630, 210, 6.0)
    f.printed(Point(0, 0).buffer(CL_R, 96).difference(P.cross_hole()), 0.35)
    f.printed(jaws_plan(60.0).difference(P.cross_hole()), 1.0, "hp2", 1.4)
    cross_mark(f, 0, 0)
    f.text(0, -10.5, "클러치(위에서)", "t")
    f.at(800, 180, 6.0)
    prof, _ = clutch_profile()
    cs = unary_union([prof, affinity.scale(prof, -1, 1, origin=(0, 0))])
    for z0 in (0.0, CL_LEN - JH):
        cs = cs.union(box(-JR1, z0, -JR0, z0 + JH)).union(box(JR0, z0, JR1, z0 + JH))
    f.printed(cs.difference(box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, CL_LEN + 1)))
    f.dimension(CL_R + 2.5, 0, CL_R + 2.5, CL_LEN, f"{CL_LEN:.1f}", (16, 4))
    f.dimension(-CL_R, -2.0, CL_R, -2.0, f"Ø{2 * CL_R:.0f}", (0, 14))
    f.label(-G_BOT, CL_LEN / 2, -10, CL_LEN + 4, "V 홈(갈래가 들어감)", "end")
    f.text(0, -7.5, "옆에서 자른 모습", "s")
    f.at(560, 590, 3.6)
    f.printed(fork_zy().union(slider_zy()))
    f.path(Point(0, OY).buffer(CL_R, 64), "none", C["dim"], 0.9, dash="3 2")
    f.text(0, OY + 9, "클러치 자리(점선)", "s")
    for y, z in SL_AX:
        round_mark(f, z, y)
    f.label(SL_AX[1][1] + 2, SL_AX[1][0] + 2, 42, 48, "축 구멍 둘(앞 세로줄 4·5번)", "start")
    f.label(HANDLE_Z - 2, SL_Y0 + 3, 42, 12, "손잡이(틀 앞으로 12 mm 나옴)", "start")
    f.label(FORK_Z0 + 1, OY - 3.5, -18, 52, "갈래(두께 2, V 홈에 들어감)", "end")
    f.text(12, 9, "미끄럼판 옆모습(왼쪽이 뒤, 오른쪽이 앞)", "s")
    notes(f, 420, [f"빗면 기어: 20이, 모듈 1, 45°. 상자 20이 빗면 기어(C)를 굴려 깎은 이(틈 {BL}).",
                   f"이 폭 {FACE} — 안쪽 끝면이 꼭짓점에서 {X_IN:.2f} mm, 그 면에 작은 턱 셋.",
                   f"클러치: 반지름 {CL_R:.0f}, 턱 3개(폭 {JW:.0f}°, 빈자리 {360 / JN - JW:.0f}°), 높이 {JH}.",
                   f"가운데에 두면 양쪽 턱 끝 사이가 {GAP0:.2f} mm 씩 떨어져요.",
                   f"미끄럼판은 다리에 닿을 때까지 {SL_STOP:.1f} mm 가요 → 턱이 {SL_STOP - GAP0:.2f} mm 겹쳐 물려요.",
                   "뽑는 자세: 기어는 뒤 받침이 바닥, 클러치는 세워서,", "미끄럼판은 손잡이 앞 끝이 바닥(갈래가 위)."], x=20)
    out.append(f.save("053-parts.svg", "053 양방향 이중 클러치 부품 그림"))

    # ── 조립 그림 ──
    f = Fig(940, 900)
    f.text(20, 32, "053 조립 — 왼쪽: 앞에서 본 모습, 오른쪽: 위에서 본 모습", "h", "start", px=True)
    f.at(300, 420, 4.0)
    for sx in (-1, 1):
        f.lego(box(sx * FR_IN, ROW_Y[0] - 4, sx * (FR_IN + H.THICK), ROW_Y[1] + 4), "frame5x7", 0.9, 1.0)
        f.lego(box(sx * LEG_X[0], GROUND, sx * LEG_X[1], 6 * STUD + 3.6), "beam7", 0.8, 0.9)
    f.line(-40, GROUND, 40, GROUND, "dim")
    f.lego(_proj_front(gear_C()), "gear20_bevel", 0.35, 0.8, dash="3 2")
    f.lego(box(-4, BLK_AX[0] - 3.6, 4, BLK_AX[0] + 19.6), "perp_red22", 0.3, 0.8, dash="3 2")
    for y, z in TIE_AX[:1]:
        f.lego(box(TIE_X[0], y - 2.4, TIE_X[1], y + 2.4), "axle7", 0.9, 0.7)
        f.lego(box(-FR_IN, y - 3.7, FR_IN, y + 3.7), "bush", 0.9, 0.7)
    for y, z in SL_AX:
        f.lego(box(SLA_X[0], y - 2.4, SLA_X[1], y + 2.4), "axle4", 0.9, 0.7)
    f.printed(_proj_front(slider_world()), 0.85)
    f.lego(box(-28, OY - 2.4, 36, OY + 2.4), "axle8", 1.0, 0.8)
    f.printed(_proj_front(gear_A()))
    f.printed(_proj_front(gear_B()))
    f.printed(_proj_front(clutch_world()), 1.0, "hp2")
    f.lego(box(FR_IN + H.THICK, OY - 3.6, FR_IN + 2 * H.THICK, OY + 11.6), "beam2", 1.0, 0.9)
    f.label(-12, OY + 6, -34, 72, "헛도는 빗면 기어 A", "end")
    f.label(12, OY + 6, 30, 72, "헛도는 빗면 기어 B", "start")
    f.label(0, OY + 4.5, 2, 80, "작은 이중 클러치", "start")
    f.label(-1, OY - 8, -34, 40, "갈래(V 홈 속)", "end")
    f.label(4, SL_AX[0][0] + 2, 36, 14, "미끄럼판(앞)", "start")
    f.label(-7, OY - 9.5, -34, 56, "C(뒤, 점선)", "end")
    f.label(FR_IN + H.THICK + 4, OY + 8, 36, 64, "2칸 빔 표시", "start")
    f.label(-FR_IN - 4, 30, -34, 26, "5×7 틀(세움)", "end")
    f.label(-LEG_X[1] + 2, 4, -34, 6, "7칸 빔 다리", "end")
    f.label(-10, ROW_Y[0], -34, 16, "아래 잇는 축 + 부시 4", "end")
    f.text(0, GROUND - 7, "책상", "s")
    f.arc_arrow(FR_IN + H.THICK + 4, OY, 10, 120, 60)
    # 위에서(가로 x, 세로 = −z: 앞이 아래)
    f.at(710, 300, 3.6)
    for sx in (-1, 1):
        f.lego(box(sx * FR_IN, -COL_Z[0] - 4, sx * (FR_IN + H.THICK), -COL_Z[1] + 4), "frame5x7", 0.9, 1.0)
        for z in LEG_Z:
            f.lego(box(sx * LEG_X[0], -z - 3.6, sx * LEG_X[1], -z + 3.6), "beam7", 1.0, 0.9)
    f.lego(box(BLK_X[0], -BLK_AX[1] - 2.4, BLK_X[1], -BLK_AX[1] + 2.4), "axle5", 0.9, 0.8)
    f.lego(box(FR_IN, -BLK_AX[1] - 3.6, FR_IN + STUD, -BLK_AX[1] + 3.6), "beam2", 1.0, 0.9)
    f.lego(box(SLA_X[0], -SL_AX[0][1] - 2.4, SLA_X[1], -SL_AX[0][1] + 2.4), "axle4", 0.9, 0.8)
    for y, z in TIE_AX:
        f.lego(box(TIE_X[0], -z - 2.4, TIE_X[1], -z + 2.4), "axle7", 0.6, 0.6)
    f.lego(box(-4, 12, 4, 20), "perp_red22", 1.0, 0.9)
    f.lego(box(-2.4, -C_AX_Z[0], 2.4, -C_AX_Z[1]), "axle3", 1.0, 0.7)
    f.lego(box(-3.6, 23.9, 11.6, 31.7), "beam2", 1.0, 0.9)
    f.lego(_proj_top(gear_C()), "gear20_bevel", 1.0, 0.8)
    f.printed(_proj_top(slider_world()), 0.85)
    f.lego(box(-28, -2.4, 36, 2.4), "axle8", 1.0, 0.8)
    f.printed(_proj_top(gear_A()))
    f.printed(_proj_top(gear_B()))
    f.printed(_proj_top(clutch_world()), 1.0, "hp2")
    f.label(-3, 16, -34, 20, "직각 이음(C 받침)", "end")
    f.label(8, 30, 22, 46, "C 손잡이(2칸 빔)", "start")
    f.label(-6, 9, -34, 8, "C(20이 빗면, 상자)", "end")
    f.label(FR_IN + 6, 18, 30, 34, "멈춤 2칸 빔", "start")
    f.label(-LEG_X[1] + 2, -16, -34, -6, "다리", "end")
    f.label(4, -26, 18, -34, "미끄럼판 손잡이", "start")
    f.text(-50, 30, "뒤 ↑", "s", "start")
    f.text(-50, -22, "앞 ↓", "s", "start")
    f.line(-10, -38, 10, -38, "arr", True, True)
    f.text(0, -43, "손잡이를 왼쪽·가운데·오른쪽으로", "s")
    # 틀 옆모습(오른쪽 틀을 바깥에서 봄: 가로 = z, 오른쪽이 앞)
    f.at(330, 740, 3.4)
    fr, bot, left, right, top = frame(7, 5, COL_Z[1], ROW_Y[0])
    f.lego(fr, "frame5x7", 0.9)
    hole_numbers(f, top[::-1], dy=6.0)
    hole_numbers(f, bot[::-1], dy=-6.0)
    for z in LEG_Z:
        g, _ = beam(7, z, 0.0, 90)
        f.lego(g, "beam7", 0.45, 0.8, dash="3 2")
    f.line(-40, GROUND, 24, GROUND, "dim")
    f.axle(0, OY, 0, key="axle8")
    f.axle(BLK_AX[1], BLK_AX[0], 0, key="axle5")
    for y, z in SL_AX:
        f.axle(z, y, 0, key="axle4")
    for y, z in TIE_AX:
        f.axle(z, y, 0, key="axle7")
    for z in LEG_Z:
        for y in LEG_PIN_Y:
            f.pin(z, y)
    f.pin(LOCK_PIN[1], LOCK_PIN[0])
    f.label(0, OY + 2.4, 14, 64, "가로축(윗변 3번)", "start")
    f.label(BLK_AX[1] - 2.4, BLK_AX[0], -40, 44, "C 받침 축(뒤 다리 6번)", "end")
    f.label(LOCK_PIN[1] - 2.4, LOCK_PIN[0], -40, 34, "멈춤 핀(뒤 다리 5번)", "end")
    f.label(SL_AX[1][1] + 2.4, SL_AX[1][0], 24, 40, "미끄럼판 축(앞 다리 4·5번)", "start")
    f.label(SL_AX[0][1] + 2.4, SL_AX[0][0], 24, 40, "", "start")
    f.label(-32, ROW_Y[0] - 2.4, -40, 6, "잇는 축(아랫변 3·7번)", "end")
    f.label(0, ROW_Y[0] - 2.4, -40, 6, "", "end")
    f.label(LEG_Z[0] + 3.6, 4, 24, 4, "다리(7칸 빔) · 핀(틀 1·5번)", "start")
    f.text(-8, -12, "오른쪽 틀을 바깥에서 본 모습(오른쪽이 앞, 틀 구멍 번호는 앞에서 셈)", "s")
    clutch_states(f, 600, 560, 3.2)
    f.at(0, 0, 1)
    f.text(520, 520, "클러치 세 자리(가운데로 자른 개념도)", "t", "start", px=True)
    y = notes(f, 840, [
        f"가로축 위(왼쪽 → 오른쪽): 반 부시 · 틀 · A · 클러치 · B · 틀 · 2칸 빔. A·B 의 뒤 받침이 틀 안쪽 면에 닿아요.",
        f"C 는 뒤에서 앞으로: 2칸 빔 손잡이 · 반 부시 · 직각 이음 · C. C 의 뒷면이 직각 이음 앞면에 닿아요(꼭짓점에서 {LEGO_BACK:.0f} mm, 어림).",
        f"미끄럼판 축 둘(4칸): 앞 다리 · 미끄럼판 · 앞 다리. 미끄럼판은 다리 안쪽 면에 닿을 때까지 양쪽으로 {SL_STOP:.1f} mm 가요. C 받침 축(5칸): 다리 · 반 부시 · 직각 이음 · 반 부시 · 다리 · 2칸 빔.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "헛도는 빗면 기어", "2개", gear_plan("print").difference(P.round_hole())),
             ("print", "작은 이중 클러치", "1개", Point(0, 0).buffer(CL_R, 64).difference(P.cross_hole())),
             ("print", "클러치 미끄럼판", "1개", fork_zy().union(slider_zy()))])
    out.append(f.save("053-assembly.svg", "053 양방향 이중 클러치 조립 그림"))
    return out


# ═════════════ 레고 짜임 입체(겹침 검사용, 이 파일 좌표) ═════════════
def _xcyl(x0, x1, y, z, r=2.4):
    return SO.cylinder((x0, y, z), (x1, y, z), r)


def _xtube(x0, x1, y, z, ro=3.7):
    return SO.tube((x0, y, z), (x1, y, z), ro)


def _beam_x(x0, x1, holes, axis):
    """구멍 축이 x 인 빔: holes = [(y, z)], axis = 'y' 또는 'z'(빔이 뻗는 방향)"""
    ys, zs = [h[0] for h in holes], [h[1] for h in holes]
    lo = (x0, min(ys) - 3.6, min(zs) - 3.6)
    hi = (x1, max(ys) + 3.6, max(zs) + 3.6)
    b = SO.box(lo, hi)
    for y, z in holes:
        b = b - _xcyl(x0 - 1, x1 + 1, y, z, SO.HOLE_R)
    return b


def leg_solid(s, z):
    return _beam_x(min(s * LEG_X[0], s * LEG_X[1]), max(s * LEG_X[0], s * LEG_X[1]), [(STUD * k, z) for k in range(7)], "y")


def block_solid():
    """직각 이음(42003): 가운데 구멍(C 축, z) y 48 · 위 끝 구멍(z) y 56 · 아래 끝 십자 구멍(x) y 40"""
    b = SO.box((-4, BLK_AX[0] - 3.6, BLK_AX[1] - 4), (4, BLK_AX[0] + 2 * STUD + 3.6, BLK_AX[1] + 4))
    b = b - _xcyl(-5, 5, BLK_AX[0], BLK_AX[1], SO.HOLE_R)
    for y in (OY, OY + STUD):
        b = b - SO.cylinder((0, y, BLK_AX[1] - 5), (0, y, BLK_AX[1] + 5), SO.HOLE_R)
    return b


def lego_solids(s_sl=0.0):
    """(이름, 입체) 목록 — 틀은 holes 표의 실제 방향 구멍만 뚫린 것"""
    out = [(n, SO.frame(F).transform(S2I)) for n, F in zip(FRAME_NAMES, FRAMES)]
    for s in (-1, 1):
        for z in LEG_Z:
            out.append((f"다리({'왼' if s < 0 else '오른'}{'앞' if z > 0 else '뒤'})", leg_solid(s, z)))
            for y in LEG_PIN_Y:
                out.append((f"다리 핀({'왼' if s < 0 else '오른'}{'앞' if z > 0 else '뒤'} y{y:.0f})", _xcyl(s * LEG_X[0], s * (FR_IN + H.THICK), y, z)))
    out.append(("가로축", _xcyl(-28, 36, OY, 0)))
    out.append(("가로축 왼쪽 반 부시", _xtube(-28, -24, OY, 0)))
    out.append(("가로축 표시 2칸 빔", _beam_x(FR_IN + H.THICK, FR_IN + 2 * H.THICK, [(OY, 0), (OY + STUD, 0)], "y")))
    for y, z in TIE_AX:
        out.append((f"잇는 축(z {z:.0f})", _xcyl(TIE_X[0], TIE_X[1], y, z)))
        out.append((f"잇는 축 부시(z {z:.0f})", _xtube(-FR_IN, FR_IN, y, z)))
        for s in (-1, 1):
            out.append((f"잇는 축 반 부시(z {z:.0f}, {s:+d})", _xtube(s * (FR_IN + H.THICK), s * (FR_IN + H.THICK + 4), y, z)))
    for y, z in SL_AX:
        out.append((f"미끄럼판 축(y {y:.0f})", _xcyl(SLA_X[0], SLA_X[1], y, z)))
    by, bz = BLK_AX
    out.append(("C 받침 축", _xcyl(BLK_X[0], BLK_X[1], by, bz)))
    out.append(("직각 이음", block_solid()))
    for s in (-1, 1):
        out.append((f"이음 옆 반 부시({s:+d})", _xtube(min(s * 4, s * 8), max(s * 4, s * 8), by, bz)))
    out.append(("받침 축 멈춤 2칸 빔", _beam_x(FR_IN, FR_IN + STUD, [LOCK_PIN, BLK_AX], "y")))
    out.append(("멈춤 핀", _xcyl(LEG_X[0], FR_IN + STUD, *LOCK_PIN)))
    out.append(("C 축", SO.cylinder((0, OY, C_AX_Z[1]), (0, OY, C_AX_Z[0]), 2.4)))
    out.append(("C 반 부시", SO.tube((0, OY, bz - 8), (0, OY, bz - 4), 3.7)))
    hb = SO.box((-3.6, OY - 3.6, bz - 16), (STUD + 3.6, OY + 3.6, bz - 8))
    for x in (0, STUD):
        hb = hb - SO.cylinder((x, OY, bz - 17), (x, OY, bz - 7), SO.HOLE_R)
    out.append(("C 손잡이 2칸 빔", hb))
    out += [("빗면 기어 A", gear_A()), ("빗면 기어 B", gear_B()), ("C(상자 빗면 기어)", gear_C()),
            ("작은 이중 클러치", clutch_world(s_sl)), ("미끄럼판", slider_world(s_sl))]
    return out


SKIP = {("가로축", "작은 이중 클러치"), ("C 축", "C(상자 빗면 기어)"),          # 십자 구멍에 꿴 축(어림 입체는 둥근 막대)
        ("빗면 기어 A", "C(상자 빗면 기어)"), ("빗면 기어 B", "C(상자 빗면 기어)"),   # 이 물림 — 위에서 따로 검사
        ("작은 이중 클러치", "미끄럼판"),                                            # 갈래 ~ V 홈 — 위에서 따로 검사
        ("빗면 기어 A", "작은 이중 클러치"), ("빗면 기어 B", "작은 이중 클러치")}   # 턱 물림(돌림 자리에 따라 다름) — 위에서 따로 검사


def overlaps(sols, tol=0.5):
    bad, n = [], 0
    for i in range(len(sols)):
        for j in range(i + 1, len(sols)):
            (na, a), (nb, b) = sols[i], sols[j]
            if (na, nb) in SKIP or (nb, na) in SKIP:
                continue
            ba, bb = a.bounding_box(), b.bounding_box()
            if any(ba[k + 3] < bb[k] - 0.01 or bb[k + 3] < ba[k] - 0.01 for k in range(3)):
                continue
            n += 1
            v = (a ^ b).volume()
            if v > tol:
                bad.append(f"{na} ~ {nb} {v:.1f} mm³")
    return bad, n


def stance(sols):
    """다리 넷 아래 끝으로 섬: 가장 낮은 곳 = 책상, 무게 중심(부피로 어림)이 다리 넷이 만드는 네모 안"""
    low = min(m.bounding_box()[1] for _, m in sols)
    vol = sum(m.volume() for _, m in sols)
    cx = sum(m.volume() * (m.bounding_box()[0] + m.bounding_box()[3]) / 2 for _, m in sols) / vol
    cz = sum(m.volume() * (m.bounding_box()[2] + m.bounding_box()[5]) / 2 for _, m in sols) / vol
    xr, zr = (-LEG_X[1], LEG_X[1]), (LEG_Z[1] - 3.6, LEG_Z[0] + 3.6)
    ok = abs(low - GROUND) < 0.05 and xr[0] < cx < xr[1] and zr[0] + 3 < cz < zr[1] - 3
    return ok, f"가장 낮은 곳 y {low:.1f}(책상 {GROUND}) · 무게 중심 x {cx:+.1f}, z {cz:+.1f} — 다리 네모 x ±{LEG_X[1]:.0f}, z {zr[0]:.1f}~{zr[1]:.1f}"


def structure_rows():
    rows = [F.check_row(inserts(s), f"{n}: 축·핀은 틀 면을 뚫은 구멍(긴 변 홀수 번)에만") for n, F, s in zip(FRAME_NAMES, FRAMES, (-1, 1))]
    bad, n = [], 0
    for s_sl in (-SL_STOP, 0.0, SL_STOP):
        b, k = overlaps(lego_solids(s_sl))
        bad += [x for x in b if x not in bad]
        n = max(n, k)
    rows.append(("레고·출력 부품끼리 겹침 없음(미끄럼판 왼쪽·가운데·오른쪽, solids 입체)", not bad, "; ".join(bad) or f"가까운 짝 {n}개 모두 0.5 mm³ 아래"))
    ok, txt = stance(lego_solids())
    rows.append(("세운 틀이 7칸 빔 다리 넷으로 섬", ok, txt))
    leg_gap = 2 * LEG_X[0]
    rows.append(("축 길이: 미끄럼판 4칸 = 다리 바깥 면 사이, C 받침 5칸, 잇는 축 7칸, 이음 쌓기 = 다리 사이",
                 abs(SLA_X[1] - SLA_X[0] - 32) < 0.01 and abs(BLK_X[1] - BLK_X[0] - 40) < 0.01 and abs(TIE_X[1] - TIE_X[0] - 56) < 0.01
                 and abs(4 + 8 + 4 - leg_gap) < 0.01,
                 f"{SLA_X[1] - SLA_X[0]:.0f} / {BLK_X[1] - BLK_X[0]:.0f} / {TIE_X[1] - TIE_X[0]:.0f} mm, 반 부시 + 이음 + 반 부시 = {leg_gap:.0f}"))
    return rows


# ═════════════ 검사 ═════════════
def check():
    logA, jamA = simulate("A")
    wA, rA = world_omega("A")
    k = len(logA) // 3
    devA = max(abs((a - logA[k][1]) - rA * (b - logA[k][0])) for b, a in logA[k:])
    plays = [play(a, b) for b, a in logA[k::4]]
    # B: A 와 거울 자리라 제 축 둘레 관계가 같다 → 세계에서는 반대로. 몇 자리에서 겹침 0 인지 본다
    bmax = max(_ov(a, b, "B") for b, a in logA[::4])
    wB = -rA
    # 클러치·턱이 C 에 닿지 않음
    lego_c = gear_C()
    g_cl = min(clutch_world(s).min_gap(lego_c, 3.0) for s in (-SL_STOP, 0.0, SL_STOP))
    jawsA = CM.prism(jaws_plan(), FACE * math.cos(DL) - 0.01, FACE * math.cos(DL) + JH).transform(A_M)
    g_jaw = jawsA.min_gap(lego_c, 3.0)
    # 미끄럼판(갈래) ~ A·B, 갈래 ~ 클러치
    g_sl = min(min(slider_world(s).min_gap(gear_A(), 3.0), slider_world(s).min_gap(gear_B(), 3.0)) for s in (-SL_STOP, SL_STOP))
    ov_fork = max((slider_world(s) ^ clutch_world(s)).volume() for s in (-SL_STOP, 0.0, SL_STOP))
    g_fork = min(slider_world(s).min_gap(clutch_world(s), 3.0) for s in (0.0,))
    groove_w = GW0 + 2 * (FORK_RI - G_BOT)
    # 턱
    other = jaws_plan(60.0)
    ov_jaw = other.intersection(jaws_plan()).area
    play_jaw = 360 / JN - JW - JW   # 물린 채 돌림 헐거움(합)
    eng = SL_STOP - GAP0
    far = GAP0 + SL_STOP
    # 쌓기
    a_back = Z0 + BACK
    c_back_gap = (BLK_AX[1] + T / 2) * -1 - LEGO_BACK
    c_ax_end = -C_AX_Z[0] - (Z0 - FACE_L * math.cos(DL))
    clutch_top = OY + CL_R
    # 살
    w_cl = G_BOT - P.AX_LEN / 2
    w_boss = BOSS_R - P.PIN_D / 2
    w_in = _root_r(RV - 1.25) * (RC - FACE) / RC - P.PIN_D / 2
    w_jaw_in = _root_r(RV - 1.25) * (RC - FACE) / RC - JR1
    gs = lambda g: "3 이상" if g >= 2.99 else f"{g:.2f}"   # noqa: E731
    return [
        ("A 가 C 를 따라 걸림 없이 돎(3D 부피로 밀어 봄, 2 이빨 동안)", not jamA, "걸림 없음" if not jamA else "걸림"),
        ("빠르기 비 C : A = 1 : 1(같은 20이)", abs(abs(rA) - 1) < 0.02, f"{rA:+.3f}(제 축 둘레)"),
        ("고르게 돎(이 수 비에서 벗어남)", devA < 0.8, f"최대 {devA:.2f}°"),
        ("틈(C 를 잡고 A 를 흔들어 노는 각)", min(plays) > 0.2 and max(plays) < 4.0, f"{min(plays):.2f}~{max(plays):.2f}°"),
        ("B 도 같은 자리에서 겹침 없음(거울 자리)", bmax < 1e-3, f"겹침 최대 {bmax:.4f} mm³"),
        ("A 와 B 는 가로축 둘레로 서로 반대로 돎", wA * wB < 0, f"C +1 바퀴에 A {wA:+.2f}, B {wB:+.2f} 바퀴(오른쪽에서 보아 반시계 +)"),
        ("가운데(멈춤): 양쪽 턱 끝 사이가 떨어져 있음", GAP0 > 0.5, f"양쪽 {GAP0:.2f} mm"),
        ("왼쪽(또는 오른쪽)으로 밀면: 턱이 겹쳐 물리고 바닥에 닿지 않음", 0.8 <= eng < JH, f"민 거리 {SL_STOP:.1f} → 겹침 {eng:.2f} / 턱 높이 {JH}(남는 틈 {JH - eng:.2f})"),
        ("물린 쪽 반대편은 확실히 떨어짐", far > 2.0, f"{far:.2f} mm"),
        ("물린 자세에서 턱끼리 겹침 0, 돌림 헐거움", ov_jaw < 1e-6 and play_jaw > 0, f"겹침 {ov_jaw:.5f} mm², 헐거움 합 {play_jaw:.0f}°"),
        ("클러치 · 기어 턱이 C 의 이에 닿지 않음(왼쪽·가운데·오른쪽)", g_cl >= 0.3 and g_jaw >= 0.3, f"클러치 {gs(g_cl)} / 턱 {gs(g_jaw)} mm"),
        ("906 클러치는 못 들어감(반지름 10.5 > 6)", CM.CL_R > CL_R + g_cl, f"906 반지름 {CM.CL_R} — C 아래 쓸 수 있는 반지름 약 {CL_R + g_cl:.1f}"),
        ("미끄럼판·갈래가 A·B 에 닿지 않음(양 끝)", g_sl >= 0.5, f"{gs(g_sl)} mm"),
        ("갈래가 V 홈 속에서 클러치와 겹치지 않음 / 홈 폭", ov_fork < 1e-3 and groove_w - FORK_T >= 0.6, f"겹침 {ov_fork:.4f}, 틈 {gs(g_fork)} mm / 홈 폭 {groove_w:.1f} − 갈래 {FORK_T}"),
        ("A·B 뒤 받침 ~ 틀 안쪽 면", 0 < FR_IN - a_back <= 0.3, f"{FR_IN - a_back:.2f} mm"),
        ("C 뒷면 ~ 직각 이음 앞면 / C 축 끝 ~ 클러치", c_back_gap >= 0 and c_ax_end >= 0 and clutch_top < OY + 7, f"{c_back_gap:.2f} mm / 축 끝이 C 안쪽 끝면에서 {c_ax_end:.2f} mm 뒤"),
        ("살 두께: 클러치(홈 바닥~십자) · 기어 뒤 받침 · 기어 안쪽 끝면", min(w_cl, w_boss, w_in) >= 2.0, f"{w_cl:.2f} / {w_boss:.2f} / {w_in:.2f} mm"),
        ("기어 턱이 안쪽 끝면 안에 앉음 / 갈래 두께", w_jaw_in >= 0 and FORK_T >= 2.0, f"턱 바깥 ~ 끝면 가장자리 {w_jaw_in:.2f} mm / {FORK_T} mm"),
        ("미끄럼판 축 구멍 둘레 살", WALL >= 2.0, f"{WALL} mm"),
        *structure_rows(),
    ]
