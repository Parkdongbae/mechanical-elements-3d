# 412 캡스턴 밑의 유성 기어 — 가운데 기어(드럼머리 쪽)를 돌리면, 제자리에 박힌 축 위의 유성 기어들이 돌며 바깥 고리(배럴)를
# 반대쪽으로 천천히 돌린다(힘은 그만큼 커진다).
# 설계표: docs/mm507-sheets/412.md (가운데 18 · 유성 18 × 3 · 고리 54, 받침판 고정 → 배럴 = −1/3 × 드럼머리, 멈춤쇠 둘).
# 먼저 따져 봄: 이 수 조건 고리 = 가운데 + 2 × 유성. 공용 905 고리 44 에 상자 기어로 맞는 것은 20 + 2 × 12 = 44 하나뿐.
#   유성 기어를 고르게 놓으려면 (가운데 + 고리)/개수 가 정수: 64/3 은 정수가 아니라 셋은 못 놓고, 둘(64/2 = 32)이나 넷은 된다.
#   유성 축이 레고 구멍에 오려면 가운데에서 16 mm(2칸) — 뒤판 윗변 3번·7번 두 자리에 유성 기어 둘을 둔다.
#   빠르기: 배럴(고리) = −20/44 = −0.45 × 드럼머리(책 −1/3).
# 새로 뽑는 부품은 없다(공용 905 하나).
#
# 틀 구멍(Studio 부품 자료로 확인, holes.py): 7×11 틀은 네 변 홀수 번만 틀 면에 수직(세운 틀에서는 앞뒤), 짝수 번은 옆 구멍.
# 5×7 틀은 긴 변 1·3·5·7번만 수직, 긴 변 가운데(4번)는 옆 구멍.
# 고리 묶음(905 + 5×7 틀(모서리 핀 4개) + T 빔(틀 윗변 3·5번에 핀 2개, 기둥 끝 둥근 구멍이 가운데 축 위에서 돎))은 034 와 같다.
# 뒤판: 7×11 틀을 긴 변이 아래로 세우고 가운데 축이 윗변 5번에 오게 둔다(3번·7번 = 유성 축, 모두 홀수 번 = 앞뒤 구멍).
#   아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 두 개를 발로 단다.
# 좌표: 앞에서 본 x(오른쪽 +), y(위 +), 가운데 축 (0, 0) = 뒤판 윗변 5번. 깊이 z: 뒤판 앞면 0, 앞쪽 +. 단계 좌표 (x, −z, y).
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 412
NAME = "캡스턴 밑의 유성 기어"

ZR, ZS, ZP = CM.RG_Z, 20, 12         # 고리(배럴) 44, 가운데 20, 유성 12
D = (ZS + ZP) / 2                    # 16
PLANETS = [(-D, 0.0), (D, 0.0)]      # 윗변 3번 · 7번
TH = H.THICK
KC = 5


def plate_x(k):
    return STUD * (k - KC)


PLATE_HOLES = [(plate_x(k), 0.0) for k in range(1, 12)]
TIP = {12: 7.0, 20: 11.0, 28: 15.0, 36: 19.0}
ROOT = {12: 4.75, 20: 8.75}
BUSH_R = 3.6

Z_PLATE = (-TH, 0.0)
Z_BHB = (-TH - 4.0, -TH)             # 뒤판 뒤 반 부시(가운데 축 · 유성 축 모두)
Z_HB = (0.0, 4.0)
Z_GEAR = (4.0, 4.0 + T)
Z_RING = (4.6, 4.6 + T)
Z_FR = (Z_RING[1], Z_RING[1] + TH)
Z_TB = (Z_FR[1], Z_FR[1] + TH)
Z_SBUSH = (Z_GEAR[1], Z_GEAR[1] + 8.0)
Z_FB = (Z_TB[1], Z_TB[1] + 4.0)      # T 빔 앞 반 부시
Z_HANDLE = (Z_FB[1], Z_FB[1] + T)    # 드럼머리 손잡이(20이)
AX_C = (Z_HANDLE[1] - 56.0, Z_HANDLE[1])   # 가운데 축 7칸(56)
AX_P = (Z_GEAR[1] - 24.0, Z_GEAR[1])       # 유성 축 3칸(24)

FOOT_K = (2, 10)
FOOT_X = tuple(plate_x(k) for k in FOOT_K)
RIM_Y = -48.0 - TH / 2
FOOT_Y = RIM_Y - TH / 2
DESK = RIM_Y - TH
FOOT_Z = (-12.0, 36.0)


def W(x, y, z):
    """번호 파일 좌표 → 단계 좌표 (x 오른쪽, y 뒤, z 위)"""
    return (float(x), float(-z), float(y))


FRAME = H.Frame("frame7x11", at=W(plate_x(1), -48.0, -TH / 2), i="+z", j="+x")
FRAME5 = H.Frame("frame5x7", at=W(-24.0, -16.0, sum(Z_FR) / 2), i="+z", j="+x")
TB_PINS = [(-8.0, 16.0), (8.0, 16.0)]


def speeds(ws=1.0):
    return dict(S=ws, P=-ws * ZS / ZP, R=-ws * ZS / ZR)


def angles(s):
    """가운데가 s(도) 돌 때 (유성 각, 고리 각). 처음 자세: 가운데 0, 유성 15°, 고리 180/44°(이와 이골이 마주 봄)"""
    return 15.0 - s * ZS / ZP, 180.0 / ZR - s * ZS / ZR


@lru_cache(None)
def ring_plan():
    return CM.ring_gear_plan()


def tbeam_shape():
    return unary_union([beam(3, 0, 0, 90)[0], beam(3, -8, 16, 0)[0]])


def ringset_parts(phi):
    fr = frame(7, 5, -24, -16)[0]
    return rot(ring_plan(), phi), rot(fr, phi), rot(tbeam_shape(), phi)


def ringset_sweep():
    _, fr, _ = ringset_parts(0)
    g = unary_union([ring_plan(), fr])
    return max(math.hypot(x, y) for p in polys(g) for x, y in p.exterior.coords)


@lru_cache(None)
def mesh_scan(per_tooth=30, teeth=3):
    sun, pl, ring = CM.pinion(ZS), CM.pinion(ZP), ring_plan()
    ov_s = ov_r = 0.0
    d_s = d_r = 9e9
    for i in range(teeth * per_tooth + 1):
        s = 360.0 / ZS * i / per_tooth
        p, r = angles(s)
        Sg = affinity.rotate(sun, s, origin=(0, 0))
        R = affinity.rotate(ring, r, origin=(0, 0))
        for x, y in PLANETS:
            Pg = affinity.translate(affinity.rotate(pl, p, origin=(0, 0)), x, y)
            ov_s, d_s = max(ov_s, Pg.intersection(Sg).area), min(d_s, Pg.distance(Sg))
            ov_r, d_r = max(ov_r, Pg.intersection(R).area), min(d_r, Pg.distance(R))
    Pg = affinity.translate(affinity.rotate(pl, 15.0 + 180.0 / ZP, origin=(0, 0)), D, 0)
    mis = min(Pg.intersection(sun).area, Pg.intersection(affinity.rotate(ring, 180.0 / ZR, origin=(0, 0))).area)
    return ov_s, d_s, ov_r, d_r, mis


PARTS = []

_s = speeds()
GUIDE = dict(
    principle="가운데 기어(드럼머리 쪽 손잡이)를 돌리면, 뒤판에 박힌 축 위의 유성 기어 둘이 제자리에서 반대쪽으로 돌고, 그 유성 기어가 안쪽 이로 물린 고리(배럴)를 "
              f"다시 같은 쪽으로 밀어요. 그래서 배럴은 드럼머리와 반대쪽으로, {abs(_s['R']):.2f}배(약 {1 / abs(_s['R']):.1f} 분의 1) 빠르기로 천천히 돌아요. "
              f"천천히 도는 대신 배럴을 돌리는 힘은 약 {1 / abs(_s['R']):.1f}배로 커져요(책은 3배).",
    lego=[("frame7x11", 1, "뒤판(긴 변이 아래로 세움, 유성 축 받침판)"), ("beam7", 2, "뒤판 발"), ("frame5x7", 1, "고리 앞에 대는 틀"),
          ("tbeam_yellow", 1, "고리 한가운데를 받는 T 빔"), ("pin", 8, "고리 4 · T 빔 2 · 발 2"), ("axle7", 1, "가운데 축(스핀들)"),
          ("axle3", 2, "유성 축"), ("gear20", 2, "가운데 기어 · 드럼머리 손잡이"), ("gear12", 2, "유성 기어"), ("bush", 1), ("half_bush", 7)],
    steps=[
        "뒤판(받침판): 7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 윗변·아랫변 구멍은 왼쪽부터 1~11번, 홀수 번은 앞뒤로 뚫린 구멍이에요. "
        "아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요.",
        "3칸 축(노랑) 두 개에 반 부시를 끼워 뒤에서 윗변 3번·7번에 꽂고, 앞으로 반 부시 → 12이 기어(유성 기어)를 끼워요. 축 앞 끝이 기어 앞면에서 멈춰요. "
        "7칸 축(노랑)에 반 부시를 끼워 뒤에서 윗변 5번에 꽂고, 앞으로 반 부시 → 20이 기어(가운데 기어, 두 유성 기어 사이에 물림) → 부시를 끼워요.",
        "고리 묶음(배럴): 공용 905 고리 기어 앞에 5×7 틀(검정)을 대고 고리 귀 구멍 네 개와 틀 네 모서리를 핀(검정) 4개로 이어요. "
        "틀 위쪽 긴 변 3번·5번 구멍에 T 빔(노랑)의 가로대 양 끝을 핀 2개로 달아요. T 빔 기둥 끝 구멍이 고리 한가운데예요.",
        "고리 묶음의 T 빔 기둥 끝 구멍을 가운데 축에 끼워(고리가 뒤판 쪽, 유성 기어에 물림) 앞으로 반 부시 → 20이 기어(드럼머리 손잡이)를 끼워요.",
        "고리 앞 틀에 표시를 하고 손잡이를 돌려요. 손잡이와 배럴이 어느 쪽으로 도는지, 손잡이를 11바퀴 돌릴 때 배럴이 몇 바퀴 도는지 세어 봐요.",
    ],
    ask=[f"손잡이를 11바퀴 돌리면 배럴은 몇 바퀴, 어느 쪽으로 돌까요? ({11 * _s['R']:+.0f}바퀴)",
         "유성 기어가 하나만 있어도 돌아갈까요? 그래도 둘을 넣는 까닭은 무엇일까요? 셋을 고르게 넣을 수 없는 까닭은요?"],
    note="새로 뽑을 부품은 없어요. 공용 905 고리 기어(이 44개)를 하나 뽑아요(눕혀서, 지지대 없이).",
    common=["905"],
    simplify=[f"책은 가운데 18 · 유성 18 × 3 · 고리 54(빠르기 3 : 1)예요. 공용 고리(44)와 상자 기어로 맞는 이 수는 20 + 2 × 12 = 44 뿐이라 빠르기가 {1 / abs(_s['R']):.1f} : 1 이에요.",
              "유성 기어를 고르게 놓으려면 (20 + 44) ÷ 개수 가 정수여야 해서 셋은 안 되고, 레고 구멍에 맞는 둘(윗변 3번·7번)만 넣었어요.",
              "책의 세 잎 받침판 대신 뒤판(7×11 틀)이 유성 축을 받쳐요. 배럴 테의 래칫 홈과 멈춤쇠 둘, 스프링은 만들지 않았어요.",
              "책의 「잠그면 드럼머리와 배럴이 함께 돈다(힘 1배)」는 이 짜임에서는 유성 축이 뒤판에 박혀 있어 할 수 없어요(배럴을 손으로 잡으면 가운데도 멈춰요). 「풀었을 때」만 만들었어요.",
              "드럼머리와 캡스턴 막대 대신 가운데 축 앞 끝의 20이 기어를 손잡이로 돌려요."],
)

from shapely import affinity  # noqa: E402


# ═════════════ 조립 자리(단계 그림·겹침 검사, 단계 좌표) ═════════════
_M = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]


def ring_at():
    return CM.ring_gear().translate((0.0, 0.0, Z_RING[0])).transform(CM.mat(_M))


def _zprism(g, z0, z1):
    return CM.prism(g, z0, z1).transform(CM.mat(_M))


def _zcyl(x, y, z0, z1, r, r_in=0.0):
    m = S.cylinder(W(x, y, z0), W(x, y, z1), r)
    return m - S.cylinder(W(x, y, z0 - 1), W(x, y, z1 + 1), r_in) if r_in else m


def _foot(x):
    m = S.box((x - 3.6, -(FOOT_Z[1] + 3.6), DESK), (x + 3.6, -(FOOT_Z[0] - 3.6), RIM_Y))
    for k in range(7):
        z = FOOT_Z[0] + STUD * k
        m = m - S.cylinder((x, -z, DESK - 1), (x, -z, RIM_Y + 1), 2.45)
    return m


def inserts():
    return [("가운데 축(7칸)", ("윗변", KC), "y")] + \
           [(f"유성 축(3칸) x{x:.0f}", ("윗변", KC + int(x / STUD)), "y") for x, _ in PLANETS] + \
           [("발 핀 왼쪽", ("아랫변", FOOT_K[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_K[1]), "z")]


def inserts5():
    return [(f"고리 귀 핀 {n}", (e, n), "y") for e, n in (("아랫변", 1), ("아랫변", 7), ("윗변", 1), ("윗변", 7))] + \
           [("T 빔 핀 왼쪽", ("윗변", 3), "y"), ("T 빔 핀 오른쪽", ("윗변", 5), "y")]


@lru_cache(None)
def solids():
    zc = Z_RING[1]
    out = [("뒤판", S.frame(FRAME)), ("5×7 틀", S.frame(FRAME5)), ("905 고리", ring_at()),
           ("T 빔", _zprism(tbeam_shape(), *Z_TB))]
    out += [(f"고리 귀 핀 {i}", _zcyl(x, y, zc - T, zc + T, 2.4)) for i, (x, y) in enumerate(CM.RG_EARS)]
    out += [(f"T 빔 핀 {i}", _zcyl(x, y, Z_FR[1] - T, Z_FR[1] + T, 2.4)) for i, (x, y) in enumerate(TB_PINS)]
    out += [("가운데 축", _zcyl(0, 0, *AX_C, 2.4)), ("가운데 뒤 반 부시", _zcyl(0, 0, *Z_BHB, BUSH_R, 2.45)),
            ("가운데 반 부시", _zcyl(0, 0, *Z_HB, BUSH_R, 2.45)), ("가운데 기어", _zcyl(0, 0, *Z_GEAR, ROOT[20], 2.45)),
            ("가운데 부시", _zcyl(0, 0, *Z_SBUSH, BUSH_R, 2.45)), ("앞 반 부시", _zcyl(0, 0, *Z_FB, BUSH_R, 2.45)),
            ("손잡이 20이", _zcyl(0, 0, *Z_HANDLE, ROOT[20], 2.45))]
    for x, y in PLANETS:
        out += [(f"유성 축 x{x:.0f}", _zcyl(x, y, *AX_P, 2.4)), (f"유성 뒤 반 부시 x{x:.0f}", _zcyl(x, y, *Z_BHB, BUSH_R, 2.45)),
                (f"유성 반 부시 x{x:.0f}", _zcyl(x, y, *Z_HB, BUSH_R, 2.45)), (f"유성 기어 x{x:.0f}", _zcyl(x, y, *Z_GEAR, ROOT[12], 2.45))]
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


def _front(f, s, plate=True, holder=True):
    p, r = angles(s)
    if plate:
        _plate(f)
    rg, fr, tb = ringset_parts(r)
    f.printed(rg, 0.95)
    f.lego(rot(CM.pinion(ZS).difference(P.cross_hole(0, 0, 4.8, 1.8)), s, 0, 0), "gear20", 1.0, 0.8)
    for x, y in PLANETS:
        f.lego(mv(rot(CM.pinion(ZP).difference(P.cross_hole(0, 0, 4.8, 1.8)), p, 0, 0), x, y), "gear12", 1.0, 0.8)
        f.axle(x, y, p, key="axle3")
    f.axle(0, 0, s, key="axle7")
    if not holder:
        return
    f.lego(fr, "frame5x7", 0.5, 0.9)
    f.lego(tb, "tbeam_yellow", 0.75, 0.9)
    for x, y in CM.RG_EARS + TB_PINS:
        X, Y = rot(Point(x, y), r).coords[0]
        f.pin(X, Y)
    f.axle(0, 0, s, key="axle7")


def _top(f):
    f.lego(box(plate_x(1) - 3.6, Z_PLATE[0], plate_x(11) + 3.6, Z_PLATE[1]), "frame7x11", 0.9, 0.8)
    for x in FOOT_X:
        f.lego(box(x - 3.6, FOOT_Z[0] - 3.6, x + 3.6, FOOT_Z[1] + 3.6), "beam7", 0.35, 0.8, dash="3 2")
    f.lego(box(-2.4, AX_C[0], 2.4, AX_C[1]), "axle7", 1.0, 0.7)
    for z0, z1 in (Z_BHB, Z_HB, Z_FB):
        f.lego(box(-BUSH_R, z0, BUSH_R, z1), "half_bush", 1.0, 0.7)
    f.lego(box(-TIP[ZS], Z_GEAR[0], TIP[ZS], Z_GEAR[1]), "gear20", 1.0, 0.8)
    f.lego(box(-BUSH_R, Z_SBUSH[0], BUSH_R, Z_SBUSH[1]), "bush", 1.0, 0.7)
    for x, _ in PLANETS:
        f.lego(box(x - 2.4, AX_P[0], x + 2.4, AX_P[1]), "axle3", 1.0, 0.7)
        for z0, z1 in (Z_BHB, Z_HB):
            f.lego(box(x - BUSH_R, z0, x + BUSH_R, z1), "half_bush", 1.0, 0.7)
        f.lego(box(x - TIP[ZP], Z_GEAR[0], x + TIP[ZP], Z_GEAR[1]), "gear12", 1.0, 0.8)
    f.printed(box(-24 - 5.05, Z_RING[0], 24 + 5.05, Z_RING[1]), 0.85)
    f.lego(box(-27.6, Z_FR[0], 27.6, Z_FR[1]), "frame5x7", 0.55, 0.8)
    f.lego(box(-11.6, Z_TB[0], 11.6, Z_TB[1]), "tbeam_yellow", 1.0, 0.8)
    f.lego(box(-TIP[20], Z_HANDLE[0], TIP[20], Z_HANDLE[1]), "gear20", 1.0, 0.8)


def draw():
    out = []
    sp = speeds()
    ov_s, d_s, ov_r, d_r, mis = mesh_scan()
    f = Fig(880, 560)
    f.text(20, 32, "412 맞물림 — 가운데 20이 + 유성 12이 둘(축 고정) + 고리(배럴, 공용 905 안쪽 이 44)", "h", "start", px=True)
    for k, s in enumerate((0.0, 66.0)):
        f.at(190 + 330 * k, 250, 3.8)
        _front(f, s, plate=False, holder=False)
        p, r = angles(s)
        for ang in (90.0, 210.0, 330.0):
            pt = rot(Point(23.0 * math.cos(math.radians(ang)), 23.0 * math.sin(math.radians(ang))), r)
            f.path(pt.buffer(1.3, 16), "#facc15", "#854d0e", 0.8)
        f.line(0, 0, 9 * math.cos(math.radians(s)), 9 * math.sin(math.radians(s)), "arr")
        f.text(0, -46, f"가운데 {s:.0f}° → 유성 {p - 15:+.0f}°, 배럴 {r - 180 / ZR:+.1f}°", "t")
    f.at(190, 250, 3.8)
    f.arc_arrow(0, 0, 14, -20, 60)
    f.arc_arrow(0, 0, 38, 120, 60)
    f.label(-4, 8, -44, 32, "가운데 기어(20이, 드럼머리 쪽)", "start")
    f.label(D + 4, -4, 30, -36, "유성 기어(12이, 축은 뒤판에 박힘)", "start")
    f.label(18, 18, 34, 34, "배럴(공용 905 고리)", "start")
    f.at(520, 250, 3.8)
    f.text(3, 40, "가운데 반시계 → 배럴 시계", "s", "start")
    notes(f, 470, [f"이 수 조건: 고리 = 가운데 + 2 × 유성 → {ZR} = {ZS} + 2 × {ZP}. 축 사이 (20 + 12) ÷ 2 = 16 mm = 2칸(윗변 3번·7번).",
                   f"유성 축이 서 있으면: 유성 = −{ZS}/{ZP} × 가운데, 배럴 = −{ZS}/{ZR} = {sp['R']:+.3f} × 가운데(반대쪽, 약 {1 / abs(sp['R']):.1f} 분의 1).",
                   f"계산(가운데 세 이 동안, 유성 둘): 가운데↔유성 겹침 최대 {ov_s:.4f} mm², 유성↔고리 겹침 최대 {ov_r:.4f} mm²."], x=20)
    out.append(f.save("412-parts.svg", "412 캡스턴 밑의 유성 기어 맞물림 그림"))

    f = Fig(900, 800)
    f.text(20, 32, "412 조립 — 왼쪽: 앞에서 본 모습(뒤판 윗변 구멍 번호), 오른쪽: 위에서 내려다본 모습(아래가 뒤판)", "h", "start", px=True)
    f.at(270, 290, 3.8)
    _front(f, 9.0)              # 가운데 9° 돌린 자세: 고리 묶음이 반듯함(고리 0°, 유성 0°)
    hole_numbers(f, PLATE_HOLES, dy=6.5)
    for x, sname in ((-D, "3번"), (0, "5번"), (D, "7번")):
        hole_tag(f, x, 0, sname, dy=-44)
        f.line(x, -2.6, x, -40, "lead")
    f.label(-24, 16, -40, 46, "고리 귀 + 틀 모서리: 핀 4개", "middle")
    f.label(8, 16, 30, 46, "T 빔: 틀 윗변 3·5번에 핀 2개", "start")
    f.label(FOOT_X[1], FOOT_Y, 58, -58, "발(7칸 빔): 아랫변 2·10번", "start")
    f.text(8, -66, "뒤판: 7×11 틀(긴 변이 아래로 세움, 점선) — 가운데 축 = 윗변 5번", "s")
    f.at(635, 300, 3.6)
    _top(f)
    f.label(-D - 7, (Z_GEAR[0] + Z_GEAR[1]) / 2, -40, -10, "유성 기어", "end")
    f.label(TIP[20], (Z_HANDLE[0] + Z_HANDLE[1]) / 2, 38, 44, "손잡이(20이)", "start")
    f.label(6, (Z_GEAR[0] + Z_GEAR[1]) / 2, 38, -8, "가운데 기어(20이)", "start")
    f.label(27, (Z_RING[0] + Z_RING[1]) / 2, 38, 4, "배럴 고리(뒤)", "start")
    f.label(27, (Z_FR[0] + Z_FR[1]) / 2, 38, 18, "5×7 틀", "start")
    f.label(11.6, (Z_TB[0] + Z_TB[1]) / 2, 38, 30, "T 빔", "start")
    f.text(8, -30, "뒤판(받침판, 점선: 아래의 발)", "s")
    f.text(0, 62, "↑ 앞", "s")
    y = notes(f, 580, ["유성 기어 둘의 축은 뒤판 구멍에 꽂혀(뒤·앞 반 부시로 잡음) 제자리에서만 돌아요(받침판이 서 있는 것과 같아요).",
                       "가운데 기어는 가운데 축에 박혀 손잡이와 함께 돌고, 고리 묶음(배럴)은 같은 축 위에서 T 빔 기둥 끝의 둥근 구멍으로 헐겁게 돌아요.",
                       "기어 앞면(11.8)은 고리 앞 틀 뒷면(12.4)보다 0.6 mm 뒤라서 돌아가는 틀에 닿지 않아요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "905 고리 기어(공용)", "1개", ring_plan())])
    out.append(f.save("412-assembly.svg", "412 캡스턴 밑의 유성 기어 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    sp = speeds()
    ov_s, d_s, ov_r, d_r, mis = mesh_scan()
    willis = -ZS / ZR
    s = np.linspace(0, 3 * 360, 301)
    r = np.array([angles(v)[1] for v in s])
    rate = float(np.mean(np.diff(r) / np.diff(s)))
    even2 = (ZS + ZR) % 2 == 0
    even3 = (ZS + ZR) % 3 == 0
    combos = [(a, b) for a in (12, 20, 28, 36) for b in (12, 20, 28, 36) if a + 2 * b == ZR]
    sweep = ringset_sweep()
    gap_front = Z_FR[0] - Z_GEAR[1]
    sb_gap = Z_TB[0] - Z_SBUSH[1]
    bad_ov, worst_ov, nov = overlaps()
    return [
        FRAME.check_row(inserts(), "뒤판(세운 7×11): 앞뒤로 꽂는 축은 앞뒤 구멍에, 발 핀은 위아래로 뚫린 옆 구멍에"),
        FRAME5.check_row(inserts5(), "고리 묶음 5×7 틀: 핀은 모두 틀 면에 수직인 구멍(모서리·긴 변 3·5번)에"),
        ("레고·출력 부품끼리 겹치지 않음", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("상자 기어로 이 수 조건이 맞는 짝", combos == [(20, 12)], f"가운데 + 2 × 유성 = 44 → {combos}(12 + 2 × 16 은 16이 없어 안 됨)"),
        ("유성 기어를 고르게 놓을 수 있는 개수", even2 and not even3, f"(20 + 44) ÷ 2 = 32 정수 → 둘 됨, ÷ 3 = {64 / 3:.2f} → 셋 안 됨"),
        ("유성 축이 레고 구멍 위", D == 16, "가운데에서 16 mm = 윗변 3번·7번(가운데 = 5번, 모두 앞뒤 구멍)"),
        ("팔 한 바퀴 식과 견줌(받침판 고정): 배럴/가운데", abs(rate - willis) < 1e-9 and abs(sp["R"] - willis) < 1e-12,
         f"자리마다 {rate:+.4f}, 윌리스 식 −20/44 = {willis:+.4f} (책 −1/3)"),
        ("드럼머리와 배럴은 반대쪽", sp["R"] < 0, f"가운데 +1 → 유성 {sp['P']:+.3f}, 배럴 {sp['R']:+.3f}"),
        ("가운데 ↔ 유성 겹침 0(세 이 동안, 둘 모두)", ov_s < 0.02, f"최대 {ov_s:.4f} mm², 틈 {d_s:.3f} mm"),
        ("유성 ↔ 고리 겹침 0(세 이 동안, 둘 모두)", ov_r < 0.02, f"최대 {ov_r:.4f} mm², 틈 {d_r:.3f} mm"),
        ("실제로 물림(반 이 틀면 겹침)", mis > 1.0, f"{mis:.2f} mm²"),
        ("두 유성 기어 사이 틈", 2 * D - 2 * TIP[ZP] >= 2.0, f"유성끼리 중심 32, 이끝끼리 {2 * D - 2 * TIP[ZP]:.0f} mm 떨어짐(가운데 기어가 그 사이)"),
        ("기어 앞면 ↔ 고리 앞 틀 틈", gap_front >= 0.5, f"{gap_front:.1f} mm"),
        ("가운데 앞 부시 ↔ 고리 묶음 T 빔 틈", 0 <= sb_gap <= 0.6, f"{sb_gap:.1f} mm"),
        ("축이 빠지지 않음(양쪽에서 잡음)", Z_BHB[1] == Z_PLATE[0] and Z_HB[0] == 0 and Z_FB[0] == Z_TB[1] and AX_P[0] <= Z_BHB[0] + 0.5,
         "가운데 축·유성 축: 뒤 반 부시 ~ 뒤판 ~ 반 부시, 고리 묶음은 가운데 부시 ~ 앞 반 부시 사이"),
        ("발: 7칸 빔 둘이 뒤판 앞뒤로 받침", FOOT_Z[0] - 3.6 <= Z_BHB[0] and FOOT_Z[1] + 3.6 >= Z_HANDLE[1] - 2,
         f"발 z {FOOT_Z[0] - 3.6:.1f} ~ {FOOT_Z[1] + 3.6:.1f} (부품 z {AX_C[0]:.1f} ~ {Z_HANDLE[1]:.1f})"),
        ("배럴이 돌 때 책상에 안 닿음", -DESK - sweep >= 5, f"반지름 {sweep:.1f}, 책상까지 {-DESK - sweep:.1f} mm"),
        ("축 길이", abs(AX_C[1] - AX_C[0] - 56) < 1e-9 and abs(AX_P[1] - AX_P[0] - 24) < 1e-9 and AX_C[0] <= Z_BHB[0],
         f"가운데 56(뒤 반 부시 뒤로 {Z_BHB[0] - AX_C[0]:.1f} 나옴), 유성 축 24(뒤 반 부시에 {AX_P[0] - Z_BHB[0]:+.1f})"),
    ]
