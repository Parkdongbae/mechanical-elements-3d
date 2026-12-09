# 034 내접 기어 — 안쪽에 이가 난 고리 기어 속에 작은 기어(피니언)가 물려 있다. 피니언을 돌리면 고리도 「같은 쪽」으로 돈다.
# 설계표: docs/mm507-sheets/034.md (피니언 20 · 고리 48, 빠르기 0.42, 같은 방향). 여기서는 공용 905 고리 기어(안쪽 이 44)와
# 상자 12이 기어(피니언)로: 축 사이 (44 − 12)/2 = 16 mm = 2칸, 빠르기 12/44 = 0.27, 같은 방향.
# 새로 뽑는 부품은 없다(공용 905 하나).
#
# 틀 구멍(Studio 부품 자료로 확인, holes.py): 7×11 틀은 네 변 홀수 번만 틀 면에 수직(세운 틀에서는 앞뒤)으로 뚫린 구멍,
# 짝수 번은 옆 구멍이다. 5×7 틀은 긴 변 1·3·5·7번(모서리 포함)만 수직이고 긴 변 가운데(4번)는 옆 구멍이다.
# 짜임(「고리 묶음」, 055·057·412·505 와 같음): 905 고리의 귀 구멍 네 개(가운데에서 ±24, ±16)가 5×7 틀의 네 모서리 구멍과 꼭 맞는다
#   → 핀 4개로 고리 앞에 5×7 틀. 틀 위쪽 긴 변 3번·5번(수직 구멍)에 T 빔 가로대 양 끝을 핀 2개로 달면
#   T 빔 기둥 끝 구멍(둥근 구멍)이 고리 한가운데에 온다. 이 둥근 구멍이 가운데 축 위에서 돈다.
# 뒤판: 7×11 틀을 긴 변이 아래로 가게 세우고, 가운데 축이 윗변 5번(수직 구멍)에 오게 둔다(틀 가운데보다 한 칸 왼쪽).
#   피니언 축 = 윗변 3번(왼쪽 16 mm). 세운 틀은 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 두 개를 발로 단다.
# 좌표: 앞에서 본 모습 x(오른쪽 +), y(위 +), 가운데 축 (0, 0) = 뒤판 윗변 5번. 깊이 z: 뒤판 앞면 0, 앞쪽 +.
# 단계 그림 좌표(steps/m034.py): (x, y, z) → (x, −z, y) (x 오른쪽, 뒤 +, 위 +).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 34
NAME = "내접 기어"

ZR, ZP = CM.RG_Z, 12                 # 고리 44, 피니언 12
A = (ZR - ZP) * CM.RG_M / 2          # 축 사이 16
PIN_X = -A                           # 피니언 축 = 윗변 3번(x −16)
TH = H.THICK                         # 레고 틀·빔 두께 8 (출력 부품·기어는 T 7.8)
KC = 5                               # 가운데 축 = 뒤판 윗변 5번


def plate_x(k):
    """뒤판 윗변(아랫변) k 번 구멍의 x"""
    return STUD * (k - KC)


PLATE_HOLES = [(plate_x(k), 0.0) for k in range(1, 12)]   # 뒤판 윗변 1~11번 (x −32 ~ 48)
G = 0.4
TIP = {12: 7.0, 20: 11.0, 28: 15.0, 36: 19.0}
ROOT = {12: 4.75, 20: 8.75}
BUSH_R = 3.6

# 깊이(z) 층
Z_PLATE = (-TH, 0.0)
Z_BHB = (-TH - 4.0, -TH)             # 가운데 축 뒤 반 부시(축이 앞으로 빠지지 않게)
Z_PHB = (0.0, 4.0)                   # 피니언 뒤 반 부시
Z_PIN = (4.0, 4.0 + T)               # 피니언(앞면 11.8)
Z_RING = (4.6, 4.6 + T)              # 고리(피니언보다 0.6 앞): 피니언 앞면이 틀 뒷면보다 0.6 뒤
Z_FR = (Z_RING[1], Z_RING[1] + TH)   # 고리 묶음의 5×7 틀
Z_TB = (Z_FR[1], Z_FR[1] + TH)       # 고리 묶음의 T 빔
Z_SPACE = [(0.0, 8.0), (8.0, 16.0), (16.0, 20.0)]   # 가운데 축 위 부시 · 부시 · 반 부시(T 빔 뒤까지 20.4)
Z_FB = (Z_TB[1], Z_TB[1] + 4.0)      # T 빔 앞 반 부시
Z_HANDLE = (-TH - T, -TH)            # 뒤판 뒤 손잡이(12이)
AX_C = (Z_FB[1] - 48.0, Z_FB[1])     # 가운데 축 6칸(48): 앞 끝 = 앞 반 부시 앞면
AX_P = (Z_PIN[1] - 32.0, Z_PIN[1])   # 피니언 축 4칸(32): 앞 끝이 피니언 앞면에서 멈춤

# 발: 뒤판 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로, 7칸 빔을 앞뒤로 눕혀 끼움
FOOT_K = (2, 10)
FOOT_X = tuple(plate_x(k) for k in FOOT_K)          # −24, 40
RIM_Y = -48.0 - TH / 2                              # 뒤판 아래 바깥 면 −52
FOOT_Y = RIM_Y - TH / 2                             # 발 빔 가운데 높이 −56
DESK = RIM_Y - TH                                   # 책상 −60
FOOT_Z = (-12.0, 36.0)                              # 발 빔 끝 구멍 깊이(뒤에서 둘째 구멍 z −4 에 핀)

# ── 단계 그림 좌표의 틀(holes.Frame) ──
def W(x, y, z):
    """번호 파일 좌표 → 단계 좌표 (x 오른쪽, y 뒤, z 위)"""
    return (float(x), float(-z), float(y))


FRAME = H.Frame("frame7x11", at=W(plate_x(1), -48.0, -TH / 2), i="+z", j="+x")     # 뒤판(긴 변이 x, 구멍 축 = 앞뒤)
FRAME5 = H.Frame("frame5x7", at=W(-24.0, -16.0, sum(Z_FR) / 2), i="+z", j="+x")    # 고리 묶음 5×7 틀(긴 변이 가로)
TB_PINS = [(-8.0, 16.0), (8.0, 16.0)]                                                # T 빔 핀 = 틀 윗변 3번·5번


@lru_cache(None)
def ring_plan():
    return CM.ring_gear_plan()


def tbeam_shape():
    """앞에서 본 T 빔: 기둥 끝 구멍 (0,0), 기둥은 위로, 가로대는 y 16 에서 x −8 ~ 8"""
    return unary_union([beam(3, 0, 0, 90)[0], beam(3, -8, 16, 0)[0]])


def ringset_parts(phi):
    """앞에서 본 고리 묶음(고리 · 5×7 틀 · T 빔)을 phi(도) 돌린 모양"""
    fr = frame(7, 5, -24, -16)[0]
    return rot(ring_plan(), phi), rot(fr, phi), rot(tbeam_shape(), phi)


def ringset_sweep():
    _, fr, _ = ringset_parts(0)
    g = unary_union([ring_plan(), fr])
    return max(math.hypot(x, y) for p in polys(g) for x, y in p.exterior.coords)


def ring_angle(th):
    """피니언이 th(도) 돌 때 고리 각(같은 쪽, 12/44)"""
    return th * ZP / ZR


@lru_cache(None)
def mesh_scan(per_tooth=40, teeth=3):
    pin = CM.pinion(ZP)
    ring = ring_plan()
    ov, dmin = 0.0, 9e9
    for i in range(teeth * per_tooth + 1):
        th = 360.0 / ZP * i / per_tooth
        p = affinity.translate(affinity.rotate(pin, th, origin=(0, 0)), PIN_X, 0)
        r = affinity.rotate(ring, ring_angle(th), origin=(0, 0))
        ov = max(ov, p.intersection(r).area)
        dmin = min(dmin, p.distance(r))
    # 반 이 틀어 놓으면 겹쳐야 한다(검사가 살아 있는지)
    p = affinity.translate(affinity.rotate(pin, 180.0 / ZP, origin=(0, 0)), PIN_X, 0)
    mis = p.intersection(ring).area
    return ov, dmin, mis


PARTS = []

GUIDE = dict(
    principle="고리 기어는 이가 안쪽에 나 있어요. 그 안에 물린 작은 기어(피니언)를 돌리면, 맞닿은 곳에서 두 기어의 이가 같은 쪽으로 밀려서 "
              f"고리도 피니언과 「같은 쪽」으로 돌아요(바깥끼리 물리면 반대쪽). 빠르기는 이 수에 반비례해서 고리는 피니언의 {ZP}/{ZR} = {ZP / ZR:.2f}배예요. "
              f"피니언이 {ZR // math.gcd(ZR, ZP)}바퀴 돌면 고리는 {ZP // math.gcd(ZR, ZP)}바퀴 돌아요.",
    lego=[("frame7x11", 1, "뒤판(긴 변이 아래로 세움)"), ("beam7", 2, "뒤판 발"), ("frame5x7", 1, "고리 앞에 대는 틀"),
          ("tbeam_yellow", 1, "고리 한가운데를 받는 T 빔"), ("pin", 8, "고리 4 · T 빔 2 · 발 2"), ("axle6", 1, "가운데 축"),
          ("axle4", 1, "피니언 축"), ("gear12", 2, "피니언 · 손잡이"), ("bush", 2), ("half_bush", 4)],
    steps=[
        "뒤판: 7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 윗변·아랫변 구멍은 왼쪽부터 1~11번, 홀수 번은 앞뒤로 뚫린 구멍이에요. "
        "아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요.",
        "4칸 축(검정) 뒤 끝에 12이 기어(손잡이)를 끼우고 뒤에서 윗변 3번에 꽂아요. 앞으로 반 부시 → 12이 기어(피니언)를 끼워요. "
        "6칸 축(빨강)에 반 부시를 끼워 뒤에서 윗변 5번에 꽂고, 앞으로 부시 → 부시 → 반 부시를 끼워요.",
        "고리 묶음: 공용 905 고리 기어(이가 안쪽) 앞에 5×7 틀(검정)을 대고, 고리 귀 구멍 네 개와 틀 네 모서리 구멍을 핀(검정) 4개로 이어요. "
        "틀 위쪽 긴 변 3번·5번 구멍에 T 빔(노랑)의 가로대 양 끝을 핀 2개로 달아요. T 빔 기둥 끝 구멍이 고리 한가운데에 와요.",
        "고리 묶음의 T 빔 기둥 끝 구멍을 가운데 축에 끼워(고리가 뒤판 쪽) 고리 안쪽 이를 피니언에 물리고, 축 앞 끝에 반 부시를 끼워요. "
        "고리 묶음이 축 위에서 헐겁게 돌아야 해요.",
        "고리 앞 틀에 펜으로 표시를 하고, 뒤의 손잡이를 돌리며 고리와 피니언이 어느 쪽으로 도는지, 피니언이 몇 바퀴 돌 때 고리가 한 바퀴 도는지 세어 봐요.",
    ],
    ask=["피니언과 고리는 같은 쪽으로 돌아요. 바깥에 이가 난 큰 기어(예: 36이)와 물렸다면 어느 쪽으로 돌까요? 왜 다를까요?",
         f"피니언을 {ZR // math.gcd(ZR, ZP)}바퀴 돌리면 고리는 몇 바퀴 돌까요? 피니언을 28이 기어로 바꾸면 축 사이는 몇 mm 가 될까요?"],
    note="새로 뽑을 부품은 없어요. 공용 905 고리 기어(이 44개)를 하나 뽑아요(눕혀서, 지지대 없이).",
    common=["905"],
    simplify=[f"책은 피니언 20 · 고리 48(빠르기 0.42)이에요. 상자 12이 기어와 공용 고리(44)를 써서 빠르기가 {ZP / ZR:.2f}배예요. 같은 쪽으로 돈다는 것은 같아요.",
              "책의 고리는 바깥 롤러 세 개가 받쳐요. 여기서는 고리 앞에 5×7 틀과 T 빔을 붙여 한가운데 축 위에서 돌게 했어요(책의 고리 가운데에는 축이 없어요).",
              "책에는 손잡이가 없어요. 피니언 축 뒤 끝에 12이 기어를 손잡이로 달았어요."],
)

from shapely import affinity  # noqa: E402


# ═════════════ 조립 자리(단계 그림·겹침 검사, 단계 좌표) ═════════════
def ring_at():
    """905 고리 기어(출력 부품)를 조립 자리에 — 귀 구멍이 5×7 틀 네 모서리에"""
    m = CM.ring_gear().translate((0.0, 0.0, Z_RING[0]))
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]]))


def _zprism(g, z0, z1):
    """앞에서 본 모양 g 를 깊이 z0~z1 로 → 단계 좌표 입체"""
    return CM.prism(g, z0, z1).transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]]))


def _zcyl(x, y, z0, z1, r, r_in=0.0):
    m = S.cylinder(W(x, y, z0), W(x, y, z1), r)
    return m - S.cylinder(W(x, y, z0 - 1), W(x, y, z1 + 1), r_in) if r_in else m


def _foot(x):
    lo = (x - 3.6, -(FOOT_Z[1] + 3.6), DESK)
    hi = (x + 3.6, -(FOOT_Z[0] - 3.6), RIM_Y)
    m = S.box(lo, hi)
    for k in range(7):
        z = FOOT_Z[0] + STUD * k
        m = m - S.cylinder((x, -z, DESK - 1), (x, -z, RIM_Y + 1), 2.45)
    return m


def inserts():
    """뒤판에 꽂는 것(단계 좌표 구멍 축): 앞뒤 = y, 위아래 = z"""
    return [("가운데 축(6칸)", ("윗변", KC), "y"), ("피니언 축(4칸)", ("윗변", KC + int(PIN_X / STUD)), "y"),
            ("발 핀 왼쪽", ("아랫변", FOOT_K[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_K[1]), "z")]


def inserts5():
    """고리 묶음 5×7 틀에 꽂는 것: 고리 귀 핀 4(모서리), T 빔 핀 2(윗변 3·5번)"""
    return [(f"고리 귀 핀 {n}", (e, n), "y") for e, n in (("아랫변", 1), ("아랫변", 7), ("윗변", 1), ("윗변", 7))] + \
           [("T 빔 핀 왼쪽", ("윗변", 3), "y"), ("T 빔 핀 오른쪽", ("윗변", 5), "y")]


@lru_cache(None)
def solids():
    """(이름, 입체) — 겹침 검사용. 기어는 이뿌리 원기둥으로 본다(이끼리 물리는 곳은 2D 검사로 따로)"""
    zc = Z_RING[1]
    out = [("뒤판", S.frame(FRAME)), ("5×7 틀", S.frame(FRAME5)), ("905 고리", ring_at()),
           ("T 빔", _zprism(tbeam_shape(), *Z_TB))]
    out += [(f"고리 귀 핀 {i}", _zcyl(x, y, zc - T, zc + T, 2.4)) for i, (x, y) in enumerate(CM.RG_EARS)]
    out += [(f"T 빔 핀 {i}", _zcyl(x, y, Z_FR[1] - T, Z_FR[1] + T, 2.4)) for i, (x, y) in enumerate(TB_PINS)]
    out += [("가운데 축", _zcyl(0, 0, *AX_C, 2.4)), ("뒤 반 부시", _zcyl(0, 0, *Z_BHB, BUSH_R, 2.45)),
            ("앞 반 부시", _zcyl(0, 0, *Z_FB, BUSH_R, 2.45))]
    out += [(f"가운데 부시 {i}", _zcyl(0, 0, z0, z1, BUSH_R, 2.45)) for i, (z0, z1) in enumerate(Z_SPACE)]
    out += [("피니언 축", _zcyl(PIN_X, 0, *AX_P, 2.4)), ("피니언 반 부시", _zcyl(PIN_X, 0, *Z_PHB, BUSH_R, 2.45)),
            ("피니언", _zcyl(PIN_X, 0, *Z_PIN, ROOT[12], 2.45)), ("손잡이", _zcyl(PIN_X, 0, *Z_HANDLE, ROOT[12], 2.45))]
    for x in FOOT_X:
        out += [(f"발 핀 x{x:.0f}", S.cylinder((x, 4.0, RIM_Y - T), (x, 4.0, RIM_Y + T), 2.4)), (f"발 빔 x{x:.0f}", _foot(x))]
    return out


def overlaps():
    st = solids()
    bad, worst, n = [], 0.0, 0
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            v, hit = S.overlap(st[i][1], st[j][1])
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{st[i][0]}↔{st[j][0]} {v:.2f}")
    return bad, worst, n


# ═════════════ 그림 ═════════════
def _plate(f):
    f.lego(frame(11, 7, plate_x(1), -48)[0], "frame7x11", 0.25, 0.8, dash="4 2")
    for x in FOOT_X:
        f.lego(box(x - 3.6, DESK, x + 3.6, RIM_Y), "beam7", 0.5, 0.8)


def _front(f, phi, th, plate=True, holder=True):
    if plate:
        _plate(f)
    rg, fr, tb = ringset_parts(phi)
    f.printed(rg, 0.95)
    pin = mv(rot(CM.pinion(ZP).difference(P.cross_hole(0, 0, 4.8, 1.8)), th, 0, 0), PIN_X, 0)
    f.lego(pin, "gear12", 1.0, 0.8)
    f.axle(PIN_X, 0, th, key="axle4")
    if not holder:
        return
    f.lego(fr, "frame5x7", 0.55, 0.9)
    f.lego(tb, "tbeam_yellow", 0.8, 0.9)
    for x, y in CM.RG_EARS + TB_PINS:
        X, Y = rot(Point(x, y), phi).coords[0]
        f.pin(X, Y)
    f.axle(0, 0, 0, key="axle6")


def _top(f):
    """위에서 내려다본 모습: 가로 x, 세로 z(위가 앞)"""
    f.lego(box(plate_x(1) - 3.6, Z_PLATE[0], plate_x(11) + 3.6, Z_PLATE[1]), "frame7x11", 0.9, 0.8)
    for x in FOOT_X:
        f.lego(box(x - 3.6, FOOT_Z[0] - 3.6, x + 3.6, FOOT_Z[1] + 3.6), "beam7", 0.35, 0.8, dash="3 2")
    f.lego(box(-2.4, AX_C[0], 2.4, AX_C[1]), "axle6", 1.0, 0.7)
    for z0, z1 in Z_SPACE + [Z_BHB, Z_FB]:
        f.lego(box(-BUSH_R, z0, BUSH_R, z1), "bush" if z1 - z0 > 5 else "half_bush", 1.0, 0.7)
    f.printed(box(-24 - 5.05, Z_RING[0], 24 + 5.05, Z_RING[1]))
    f.lego(box(-27.6, Z_FR[0], 27.6, Z_FR[1]), "frame5x7", 0.9, 0.8)
    f.lego(box(-11.6, Z_TB[0], 11.6, Z_TB[1]), "tbeam_yellow", 1.0, 0.8)
    x = PIN_X
    f.lego(box(x - 2.4, AX_P[0], x + 2.4, AX_P[1]), "axle4", 1.0, 0.7)
    f.lego(box(x - TIP[12], Z_PIN[0], x + TIP[12], Z_PIN[1]), "gear12", 1.0, 0.8)
    f.lego(box(x - BUSH_R, Z_PHB[0], x + BUSH_R, Z_PHB[1]), "half_bush", 1.0, 0.7)
    f.lego(box(x - TIP[12], Z_HANDLE[0], x + TIP[12], Z_HANDLE[1]), "gear12", 1.0, 0.8)


def draw():
    out = []
    ov, dmin, mis = mesh_scan()
    f = Fig(880, 560)
    f.text(20, 32, f"034 맞물림 — 공용 905 고리 기어(안쪽 이 {ZR}) 속의 12이 기어. 새로 뽑을 부품 없음", "h", "start", px=True)
    for k, th in enumerate((0.0, 90.0)):
        f.at(190 + 330 * k, 250, 3.8)
        _front(f, ring_angle(th), th, plate=False, holder=False)
        for a in (90.0, 210.0, 330.0):
            r0 = CM.RG_M * ZR / 2 + 1.0
            pt = rot(Point(r0 * math.cos(math.radians(a)), r0 * math.sin(math.radians(a))), ring_angle(th))
            f.path(pt.buffer(1.3, 16), "#facc15", "#854d0e", 0.8)
        f.line(PIN_X, 0, PIN_X + 6 * math.cos(math.radians(th)), 6 * math.sin(math.radians(th)), "arr")
        f.text(0, -46, f"피니언 {th:.0f}° → 고리 {ring_angle(th):.1f}°", "t")
    f.at(190, 250, 3.8)
    f.arc_arrow(PIN_X, 0, 10, 200, 320)
    f.arc_arrow(0, 0, 38, 60, 120)
    f.label(PIN_X - 4, 4, -44, 30, "피니언(12이, 구동)", "start")
    f.label(18, 18, 34, 34, "고리 기어(공용 905)", "start")
    f.dimension(PIN_X, -33, 0, -33, f"{A:.0f} mm = 2칸", (0, 14))
    f.line(PIN_X, -2, PIN_X, -34, "lead")
    f.line(0, -2, 0, -34, "lead")
    f.at(520, 250, 3.8)
    f.arc_arrow(PIN_X, 0, 10, 200, 320)
    f.arc_arrow(0, 0, 38, 60, 120)
    f.text(3, 40, "둘 다 반시계(같은 쪽)", "s", "start")
    notes(f, 470, [f"축 사이 = (고리 {ZR} − 피니언 {ZP}) ÷ 2 = {A:.0f} mm → 레고 구멍 2칸. (28이 기어면 (44 − 28) ÷ 2 = 8 mm = 1칸)",
                   f"피니언 1바퀴에 고리 {ZP}/{ZR} = {ZP / ZR:.3f}바퀴, 같은 쪽. 노란 점은 고리의 표시예요.",
                   f"계산: 피니언 세 이를 도는 동안 두 기어 겹침 최대 {ov:.4f} mm², 가장 가까운 틈 {dmin:.2f} mm."], x=20)
    out.append(f.save("034-parts.svg", "034 내접 기어 맞물림 그림"))

    f = Fig(900, 800)
    f.text(20, 32, "034 조립 — 왼쪽: 앞에서 본 모습(뒤판 윗변 구멍 번호), 오른쪽: 위에서 내려다본 모습(아래가 뒤판)", "h", "start", px=True)
    f.at(270, 290, 3.8)
    _front(f, 0.0, 0.0)
    hole_numbers(f, PLATE_HOLES, dy=6.5)
    hole_tag(f, 0, 0, "5번", dy=-44)
    hole_tag(f, PIN_X, 0, "3번", dy=-44)
    f.line(0, -2.6, 0, -40, "lead")
    f.line(PIN_X, -2.6, PIN_X, -40, "lead")
    f.label(-24, 16, -40, 46, "고리 귀 + 틀 모서리: 핀 4개", "middle")
    f.label(8, 16, 30, 46, "T 빔: 틀 윗변 3·5번에 핀 2개", "start")
    f.label(FOOT_X[1], FOOT_Y, 58, -58, "발(7칸 빔): 아랫변 2·10번", "start")
    f.text(8, -66, "뒤판: 7×11 틀(긴 변이 아래로 세움, 점선) — 가운데 축 = 윗변 5번", "s")
    f.at(700, 300, 3.6)
    _top(f)
    f.label(PIN_X - 7, (Z_PIN[0] + Z_PIN[1]) / 2, -40, 14, "피니언", "end")
    f.label(PIN_X - 7, (Z_HANDLE[0] + Z_HANDLE[1]) / 2, -40, -14, "손잡이(12이)", "end")
    f.label(27, (Z_RING[0] + Z_RING[1]) / 2, 34, 6, "고리(뒤)", "start")
    f.label(27, (Z_FR[0] + Z_FR[1]) / 2, 34, 18, "5×7 틀", "start")
    f.label(11.6, (Z_TB[0] + Z_TB[1]) / 2, 34, 30, "T 빔", "start")
    f.label(3.6, (Z_FB[0] + Z_FB[1]) / 2, 34, 42, "반 부시", "start")
    f.label(3.6, 10, 18, -22, "부시 · 부시 · 반 부시", "start")
    f.text(8, -30, "뒤판(점선: 아래의 발)", "s")
    f.text(0, 52, "↑ 앞", "s")
    y = notes(f, 580, ["피니언 앞면(11.8)은 고리 앞 틀 뒷면(12.4)보다 0.6 mm 뒤에 있어서, 피니언 축이 돌아가는 틀에 닿지 않아요.",
                       "고리 묶음(고리 + 5×7 틀 + T 빔)은 가운데 축 위에서 T 빔 기둥 끝의 둥근 구멍으로 헐겁게 돌아요.",
                       f"고리 묶음이 도는 가장 큰 반지름 {ringset_sweep():.1f} mm — 책상까지 {-DESK - ringset_sweep():.1f} mm 남아요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "905 고리 기어(공용)", "1개", ring_plan())])
    out.append(f.save("034-assembly.svg", "034 내접 기어 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    ov, dmin, mis = mesh_scan()
    w_in = ZP / ZR
    w_out = -ZP / ZR            # 같은 피니언이 바깥 이 44개 기어와 물리면
    sweep = ringset_sweep()
    on_grid = all(abs(v / STUD - round(v / STUD)) < 1e-9 for v in (A, PIN_X))
    ears_ok = sorted(CM.RG_EARS) == sorted([(-24, -16), (24, -16), (-24, 16), (24, 16)])
    pin_to_spacer = A - TIP[ZP] - BUSH_R
    pin_front_gap = Z_FR[0] - Z_PIN[1]
    overlap_z = min(Z_PIN[1], Z_RING[1]) - max(Z_PIN[0], Z_RING[0])
    spacer_gap = Z_TB[0] - Z_SPACE[-1][1]
    floor_gap = -DESK - sweep
    bad_ov, worst_ov, nov = overlaps()
    return [
        FRAME.check_row(inserts(), "뒤판(세운 7×11): 앞뒤로 꽂는 축은 앞뒤 구멍에, 발 핀은 위아래로 뚫린 옆 구멍에"),
        FRAME5.check_row(inserts5(), "고리 묶음 5×7 틀: 핀은 모두 틀 면에 수직인 구멍(모서리·긴 변 3·5번)에"),
        ("레고·출력 부품끼리 겹치지 않음", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("빠르기 비와 도는 쪽(내접)", abs(w_in - 12 / 44) < 1e-12 and w_in > 0, f"고리/피니언 = +{ZP}/{ZR} = +{w_in:.4f}(같은 쪽)"),
        ("견줌: 바깥끼리 물리면 반대쪽", w_out < 0, f"바깥 이 44개 기어였다면 {w_out:+.4f}(반대쪽) — 내접은 부호만 바뀌어요"),
        ("축 사이 = (44 − 12)/2 가 구멍 2칸", abs(A - 16) < 1e-9 and on_grid, f"{A:.0f} mm, 피니언 축 x {PIN_X:.0f} = 윗변 3번(가운데 축 = 5번)"),
        ("905 고리 ↔ 12이 피니언 겹침 0(세 이 동안)", ov < 0.02, f"겹침 최대 {ov:.4f} mm², 가장 가까운 틈 {dmin:.3f} mm"),
        ("실제로 물림(반 이 틀면 겹침)", mis > 1.0, f"{mis:.2f} mm²"),
        ("고리 귀 구멍 = 5×7 틀 네 모서리, T 빔 끝 구멍 = 가운데", ears_ok and TB_PINS == [(-8.0, 16.0), (8.0, 16.0)],
         "(±24, ±16) 핀 4개, T 빔 가로대 (±8, 16) 핀 2개 → 기둥 끝 구멍 (0, 0)"),
        ("피니언 앞면 ↔ 고리 앞 틀 틈", pin_front_gap >= 0.5, f"{pin_front_gap:.1f} mm (피니언 축도 피니언 앞면에서 멈춤)"),
        ("피니언과 고리가 물리는 두께", overlap_z >= 6.5, f"{overlap_z:.1f} mm"),
        ("피니언 ↔ 가운데 축 부시 틈", pin_to_spacer >= 1.5, f"{pin_to_spacer:.1f} mm"),
        ("부시 3개 ↔ 고리 묶음 T 빔 틈", 0 <= spacer_gap <= 0.6, f"{spacer_gap:.1f} mm"),
        ("축이 빠지지 않음(양쪽에서 잡음)", Z_BHB[1] == Z_PLATE[0] and Z_SPACE[0][0] == 0 and Z_FB[0] == Z_TB[1]
         and Z_HANDLE[1] == Z_PLATE[0] and Z_PHB[0] == 0,
         "가운데 축: 뒤 반 부시 ~ 뒤판 ~ 부시, 고리 묶음은 반 부시 사이 / 피니언 축: 손잡이 ~ 뒤판 ~ 반 부시"),
        ("발: 7칸 빔 둘이 뒤판 앞뒤로 받침", FOOT_Z[0] - 3.6 <= Z_HANDLE[0] + 1 and FOOT_Z[1] + 3.6 >= Z_FB[1],
         f"발 z {FOOT_Z[0] - 3.6:.1f} ~ {FOOT_Z[1] + 3.6:.1f} (부품 z {AX_P[0]:.1f} ~ {Z_FB[1]:.1f})"),
        ("고리 묶음이 돌 때 책상에 안 닿음", floor_gap >= 5, f"도는 반지름 {sweep:.1f}, 책상까지 {floor_gap:.1f} mm"),
        ("축 길이", abs(AX_C[1] - AX_C[0] - 48) < 1e-9 and abs(AX_P[1] - AX_P[0] - 32) < 1e-9 and AX_C[0] <= Z_BHB[0],
         f"가운데 48(뒤 반 부시 뒤로 {Z_BHB[0] - AX_C[0]:.1f} 나옴), 피니언 축 32(손잡이 뒤로 {Z_HANDLE[0] - AX_P[0]:.1f} 나옴)"),
    ]
