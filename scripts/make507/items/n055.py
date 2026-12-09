# 055 두 속도 기어(피니언 B — 원문은 D) — 피니언 B 하나가 가운데 기어 A(바깥 이)와 고리 기어 C(안쪽 이)에 함께 물린다.
# A 와 C 는 같은 축 위에 있지만 서로 반대쪽으로, 다른 빠르기로 돈다.
# 설계표: docs/mm507-sheets/055.md (B 12 · A 20 · C 44, A = −0.6·B, C = +0.27·B). 공용 905 고리(44)와 상자 12이·20이 기어로 이 수가 책과 꼭 같다.
#   같은 중심 조건: C = A + 2·B → 44 = 20 + 2 × 12. 축 사이 (20 + 12)/2 = (44 − 12)/2 = 16 mm = 2칸.
# 새로 뽑는 부품은 없다(공용 905 하나).
#
# 틀 구멍(Studio 부품 자료로 확인, holes.py): 7×11 틀은 네 변 홀수 번만 틀 면에 수직(세운 틀에서는 앞뒤), 짝수 번은 옆 구멍.
# 5×7 틀은 긴 변 1·3·5·7번만 수직, 긴 변 가운데(4번)는 옆 구멍.
# 짜임은 034 와 같은 「고리 묶음」(905 + 5×7 틀(모서리 핀 4개) + T 빔(틀 윗변 3·5번에 핀 2개), T 빔 기둥 끝 둥근 구멍이 가운데 축 위에서 돎).
# 뒤판: 7×11 틀을 긴 변이 아래로 세우고 가운데 축(A 가 박힘, C 는 헐겁게)이 윗변 5번에 오게 둔다. 3번 = 피니언 B 축(뒤에 손잡이).
#   아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 두 개를 발로 단다.
# 좌표: 앞에서 본 x(오른쪽 +), y(위 +), 가운데 축 (0, 0). 깊이 z: 뒤판 앞면 0, 앞쪽 +. 단계 좌표 (x, −z, y).
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 55
NAME = "두 속도 기어(피니언 B — 원문은 D)"

ZC, ZA, ZB = CM.RG_Z, 20, 12         # 고리 C 44, 가운데 A 20, 피니언 B 12
D = (ZA + ZB) / 2                    # 16
PB_X = -D                            # 피니언 B 축 = 윗변 3번
TH = H.THICK
KC = 5                               # 가운데 축 = 뒤판 윗변 5번


def plate_x(k):
    return STUD * (k - KC)


PLATE_HOLES = [(plate_x(k), 0.0) for k in range(1, 12)]
TIP = {12: 7.0, 20: 11.0, 28: 15.0, 36: 19.0}
ROOT = {12: 4.75, 20: 8.75}
BUSH_R = 3.6

Z_PLATE = (-TH, 0.0)
Z_BHB = (-TH - 4.0, -TH)             # 가운데 축 뒤 반 부시
Z_HB = (0.0, 4.0)                    # 피니언·A 뒤 반 부시
Z_GEAR = (4.0, 4.0 + T)              # 피니언 B · A (앞면 11.8)
Z_RING = (4.6, 4.6 + T)              # 고리 C
Z_FR = (Z_RING[1], Z_RING[1] + TH)
Z_TB = (Z_FR[1], Z_FR[1] + TH)
Z_ABUSH = (Z_GEAR[1], Z_GEAR[1] + 8.0)   # A 앞 부시(T 빔 뒤까지)
Z_FB = (Z_TB[1], Z_TB[1] + 4.0)      # T 빔 앞 반 부시
Z_MARK = (Z_FB[1], Z_FB[1] + TH)     # A 의 표시 막대(2칸 빔)
Z_HANDLE = (-TH - T, -TH)
AX_C = (Z_MARK[1] - 56.0, Z_MARK[1]) # 가운데 축 7칸(56)
AX_B = (Z_GEAR[1] - 32.0, Z_GEAR[1]) # 피니언 축 4칸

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


def speeds(wb=1.0):
    return dict(B=wb, A=-wb * ZB / ZA, C=wb * ZB / ZC)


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


def angles(th):
    """피니언 B 가 th(도) 돌 때 (A 각, C 각). A 는 이골이 피니언을 보게 9° 틀어 둔다"""
    s = speeds()
    return 9.0 + th * s["A"], th * s["C"]


@lru_cache(None)
def mesh_scan(per_tooth=40, teeth=3):
    pb, pa, ring = CM.pinion(ZB), CM.pinion(ZA), ring_plan()
    ov_r = ov_a = 0.0
    d_r = d_a = 9e9
    for i in range(teeth * per_tooth + 1):
        th = 360.0 / ZB * i / per_tooth
        a, c = angles(th)
        p = affinity.translate(affinity.rotate(pb, th, origin=(0, 0)), PB_X, 0)
        r = affinity.rotate(ring, c, origin=(0, 0))
        g = affinity.rotate(pa, a, origin=(0, 0))
        ov_r, d_r = max(ov_r, p.intersection(r).area), min(d_r, p.distance(r))
        ov_a, d_a = max(ov_a, p.intersection(g).area), min(d_a, p.distance(g))
    p = affinity.translate(affinity.rotate(pb, 180.0 / ZB, origin=(0, 0)), PB_X, 0)
    mis = min(p.intersection(ring).area, p.intersection(affinity.rotate(pa, 9.0, origin=(0, 0))).area)
    return ov_r, d_r, ov_a, d_a, mis


PARTS = []

_s = speeds()
GUIDE = dict(
    principle="피니언 B 하나가 오른쪽으로는 가운데 기어 A(바깥 이)에, 왼쪽으로는 고리 기어 C(안쪽 이)에 함께 물려 있어요. "
              "바깥끼리 물린 A 는 B 와 반대쪽으로, 안쪽으로 물린 C 는 B 와 같은 쪽으로 돌아요. 그래서 한가운데가 같은 A 와 C 가 서로 반대쪽으로 돌아요. "
              f"빠르기는 이 수에 반비례해서, B 가 1바퀴 돌 때 A 는 {abs(_s['A']):.2f}바퀴, C 는 {_s['C']:.2f}바퀴 — A 가 C 보다 {abs(_s['A'] / _s['C']):.1f}배 빨라요.",
    lego=[("frame7x11", 1, "뒤판(긴 변이 아래로 세움)"), ("beam7", 2, "뒤판 발"), ("frame5x7", 1, "고리 앞에 대는 틀"),
          ("tbeam_yellow", 1, "고리 한가운데를 받는 T 빔"), ("pin", 8, "고리 4 · T 빔 2 · 발 2"), ("axle7", 1, "가운데 축(A)"),
          ("axle4", 1, "피니언 B 축"), ("gear20", 1, "가운데 기어 A"), ("gear12", 2, "피니언 B · 손잡이"), ("beam2", 1, "A 의 표시 막대"),
          ("bush", 1), ("half_bush", 4)],
    steps=[
        "뒤판: 7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 윗변·아랫변 구멍은 왼쪽부터 1~11번, 홀수 번은 앞뒤로 뚫린 구멍이에요. "
        "아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요.",
        "4칸 축(검정) 뒤 끝에 12이 기어(손잡이)를 끼우고 뒤에서 윗변 3번에 꽂아요. 앞으로 반 부시 → 12이 기어(피니언 B)를 끼워요. "
        "7칸 축(노랑)에 반 부시를 끼워 뒤에서 윗변 5번에 꽂고, 앞으로 반 부시 → 20이 기어 A(B 와 물림) → 부시를 끼워요.",
        "고리 묶음: 공용 905 고리 기어(C) 앞에 5×7 틀(검정)을 대고 고리 귀 구멍 네 개와 틀 네 모서리를 핀(검정) 4개로 이어요. "
        "틀 위쪽 긴 변 3번·5번 구멍에 T 빔(노랑)의 가로대 양 끝을 핀 2개로 달아요. T 빔 기둥 끝 구멍이 고리 한가운데예요.",
        "고리 묶음의 T 빔 기둥 끝 구멍을 가운데 축에 끼워(고리가 뒤판 쪽) 고리를 B 에 물리고, 앞으로 반 부시 → 2칸 빔(십자 구멍, A 의 표시 막대)을 끼워요.",
        "고리 앞 틀에 표시를 하고 손잡이를 천천히 돌려요. 앞의 표시 막대(A)와 고리(C)가 어느 쪽으로, 얼마나 빨리 도는지 견주어 봐요.",
    ],
    ask=[f"B 를 5바퀴 돌리면 A 와 C 는 각각 몇 바퀴, 어느 쪽으로 돌까요? (A {5 * _s['A']:+.0f}, C {5 * _s['C']:+.2f})",
         "가운데 기어 A 를 손으로 꼭 잡으면 어떻게 될까요? 고리 C 를 잡으면요?"],
    note="새로 뽑을 부품은 없어요. 공용 905 고리 기어(이 44개)를 하나 뽑아요(눕혀서, 지지대 없이).",
    common=["905"],
    simplify=["이 수는 책과 같아요(B 12 · A 20 · C 44). 이 수 조건 44 = 20 + 2 × 12 이 맞아서 B 가 A 와 C 에 같은 축 사이(16 mm)로 물려요.",
              "책의 고리는 바깥 롤러가 받쳐요(판화에는 받침이 없어요). 여기서는 고리 앞에 5×7 틀과 T 빔을 붙여 가운데 축 위에서 헐겁게 돌게 했어요.",
              "A 가 도는 것이 고리 묶음 뒤에 가려 잘 안 보여서, 가운데 축 앞 끝에 2칸 빔을 표시 막대로 달았어요. 피니언 B 의 손잡이는 뒤판 뒤에 있어요."],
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
    return [("가운데 축(7칸)", ("윗변", KC), "y"), ("피니언 B 축(4칸)", ("윗변", KC + int(PB_X / STUD)), "y"),
            ("발 핀 왼쪽", ("아랫변", FOOT_K[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_K[1]), "z")]


def inserts5():
    return [(f"고리 귀 핀 {n}", (e, n), "y") for e, n in (("아랫변", 1), ("아랫변", 7), ("윗변", 1), ("윗변", 7))] + \
           [("T 빔 핀 왼쪽", ("윗변", 3), "y"), ("T 빔 핀 오른쪽", ("윗변", 5), "y")]


@lru_cache(None)
def solids():
    zc = Z_RING[1]
    out = [("뒤판", S.frame(FRAME)), ("5×7 틀", S.frame(FRAME5)), ("905 고리", ring_at()),
           ("T 빔", _zprism(tbeam_shape(), *Z_TB)), ("표시 2칸 빔", _zprism(beam(2, 0, 0, 0)[0], *Z_MARK))]
    out += [(f"고리 귀 핀 {i}", _zcyl(x, y, zc - T, zc + T, 2.4)) for i, (x, y) in enumerate(CM.RG_EARS)]
    out += [(f"T 빔 핀 {i}", _zcyl(x, y, Z_FR[1] - T, Z_FR[1] + T, 2.4)) for i, (x, y) in enumerate(TB_PINS)]
    out += [("가운데 축", _zcyl(0, 0, *AX_C, 2.4)), ("뒤 반 부시", _zcyl(0, 0, *Z_BHB, BUSH_R, 2.45)),
            ("A 뒤 반 부시", _zcyl(0, 0, *Z_HB, BUSH_R, 2.45)), ("A(20이)", _zcyl(0, 0, *Z_GEAR, ROOT[20], 2.45)),
            ("A 앞 부시", _zcyl(0, 0, *Z_ABUSH, BUSH_R, 2.45)), ("앞 반 부시", _zcyl(0, 0, *Z_FB, BUSH_R, 2.45))]
    out += [("B 축", _zcyl(PB_X, 0, *AX_B, 2.4)), ("B 반 부시", _zcyl(PB_X, 0, *Z_HB, BUSH_R, 2.45)),
            ("B(12이)", _zcyl(PB_X, 0, *Z_GEAR, ROOT[12], 2.45)), ("손잡이", _zcyl(PB_X, 0, *Z_HANDLE, ROOT[12], 2.45))]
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


def _front(f, th, plate=True, holder=True):
    a, c = angles(th)
    if plate:
        _plate(f)
    rg, fr, tb = ringset_parts(c)
    f.printed(rg, 0.95)
    f.lego(rot(CM.pinion(ZA).difference(P.cross_hole(0, 0, 4.8, 1.8)), a, 0, 0), "gear20", 1.0, 0.8)
    f.lego(mv(rot(CM.pinion(ZB).difference(P.cross_hole(0, 0, 4.8, 1.8)), th, 0, 0), PB_X, 0), "gear12", 1.0, 0.8)
    f.axle(PB_X, 0, th, key="axle4")
    f.axle(0, 0, a, key="axle7")
    if not holder:
        return
    f.lego(fr, "frame5x7", 0.5, 0.9)
    f.lego(tb, "tbeam_yellow", 0.75, 0.9)
    for x, y in CM.RG_EARS + TB_PINS:
        X, Y = rot(Point(x, y), c).coords[0]
        f.pin(X, Y)
    f.lego(rot(beam(2, 0, 0, 0)[0], a + 90, 0, 0), "beam2", 0.9, 0.9)
    f.axle(0, 0, a, key="axle7")


def _top(f):
    f.lego(box(plate_x(1) - 3.6, Z_PLATE[0], plate_x(11) + 3.6, Z_PLATE[1]), "frame7x11", 0.9, 0.8)
    for x in FOOT_X:
        f.lego(box(x - 3.6, FOOT_Z[0] - 3.6, x + 3.6, FOOT_Z[1] + 3.6), "beam7", 0.35, 0.8, dash="3 2")
    f.lego(box(-2.4, AX_C[0], 2.4, AX_C[1]), "axle7", 1.0, 0.7)
    for z0, z1 in (Z_BHB, Z_HB, Z_FB):
        f.lego(box(-BUSH_R, z0, BUSH_R, z1), "half_bush", 1.0, 0.7)
    f.lego(box(-TIP[ZA], Z_GEAR[0], TIP[ZA], Z_GEAR[1]), "gear20", 1.0, 0.8)
    f.lego(box(-BUSH_R, Z_ABUSH[0], BUSH_R, Z_ABUSH[1]), "bush", 1.0, 0.7)
    f.printed(box(-24 - 5.05, Z_RING[0], 24 + 5.05, Z_RING[1]), 0.9)
    f.lego(box(-27.6, Z_FR[0], 27.6, Z_FR[1]), "frame5x7", 0.55, 0.8)
    f.lego(box(-11.6, Z_TB[0], 11.6, Z_TB[1]), "tbeam_yellow", 1.0, 0.8)
    f.lego(box(-3.6, Z_MARK[0], 11.6, Z_MARK[1]), "beam2", 1.0, 0.8)
    x = PB_X
    f.lego(box(x - 2.4, AX_B[0], x + 2.4, AX_B[1]), "axle4", 1.0, 0.7)
    f.lego(box(x - TIP[ZB], Z_GEAR[0], x + TIP[ZB], Z_GEAR[1]), "gear12", 1.0, 0.8)
    f.lego(box(x - BUSH_R, Z_HB[0], x + BUSH_R, Z_HB[1]), "half_bush", 1.0, 0.7)
    f.lego(box(x - TIP[ZB], Z_HANDLE[0], x + TIP[ZB], Z_HANDLE[1]), "gear12", 1.0, 0.8)


def draw():
    out = []
    s = speeds()
    ov_r, d_r, ov_a, d_a, mis = mesh_scan()
    f = Fig(880, 560)
    f.text(20, 32, "055 맞물림 — 피니언 B(12이)가 A(20이, 바깥 이)와 고리 C(공용 905, 안쪽 이 44)에 함께 물림", "h", "start", px=True)
    for k, th in enumerate((0.0, 60.0)):
        f.at(190 + 330 * k, 250, 3.8)
        _front(f, th, plate=False, holder=False)
        a, c = angles(th)
        for ang in (90.0, 210.0, 330.0):
            r0 = 23.0
            pt = rot(Point(r0 * math.cos(math.radians(ang)), r0 * math.sin(math.radians(ang))), c)
            f.path(pt.buffer(1.3, 16), "#facc15", "#854d0e", 0.8)
        f.line(0, 0, 9 * math.cos(math.radians(a - 9)), 9 * math.sin(math.radians(a - 9)), "arr")
        f.line(PB_X, 0, PB_X + 5 * math.cos(math.radians(th)), 5 * math.sin(math.radians(th)), "arr")
        f.text(0, -46, f"B {th:.0f}° → A {a - 9:+.0f}°, C {c:+.1f}°", "t")
    f.at(190, 250, 3.8)
    f.arc_arrow(PB_X, 0, 9.5, 200, 320)
    f.arc_arrow(0, 0, 14, 60, -20)
    f.arc_arrow(0, 0, 38, 60, 120)
    f.label(PB_X - 4, 4, -44, 30, "B 피니언(12이, 구동, 원문은 D)", "start")
    f.label(6, -8, 30, -36, "A 가운데 기어(20이)", "start")
    f.label(18, 18, 34, 34, "C 고리 기어(공용 905)", "start")
    f.at(520, 250, 3.8)
    f.text(3, 40, "B·C 반시계, A 시계", "s", "start")
    notes(f, 470, [f"같은 중심 조건: C = A + 2 × B → {ZC} = {ZA} + 2 × {ZB}. 축 사이 (20 + 12) ÷ 2 = (44 − 12) ÷ 2 = 16 mm = 2칸.",
                   f"B 1바퀴: A {s['A']:+.3f}바퀴(반대쪽), C {s['C']:+.4f}바퀴(같은 쪽) — A 와 C 는 서로 반대, 빠르기 {abs(s['A'] / s['C']):.1f} : 1.",
                   f"계산(B 세 이 동안): B↔C 겹침 최대 {ov_r:.4f} mm²(틈 {d_r:.2f}), B↔A 겹침 최대 {ov_a:.4f} mm²(틈 {d_a:.2f})."], x=20)
    out.append(f.save("055-parts.svg", "055 두 속도 기어 맞물림 그림"))

    f = Fig(900, 800)
    f.text(20, 32, "055 조립 — 왼쪽: 앞에서 본 모습(뒤판 윗변 구멍 번호), 오른쪽: 위에서 내려다본 모습(아래가 뒤판)", "h", "start", px=True)
    f.at(270, 290, 3.8)
    _front(f, 0.0)
    hole_numbers(f, PLATE_HOLES, dy=6.5)
    hole_tag(f, 0, 0, "5번", dy=-44)
    hole_tag(f, PB_X, 0, "3번", dy=-44)
    f.line(0, -2.6, 0, -40, "lead")
    f.line(PB_X, -2.6, PB_X, -40, "lead")
    f.label(-24, 16, -40, 46, "고리 귀 + 틀 모서리: 핀 4개", "middle")
    f.label(8, 16, 30, 46, "T 빔: 틀 윗변 3·5번에 핀 2개", "start")
    f.label(4, -6, 30, -30, "2칸 빔 = A 의 표시 막대", "start")
    f.label(FOOT_X[1], FOOT_Y, 58, -58, "발(7칸 빔): 아랫변 2·10번", "start")
    f.text(8, -66, "뒤판: 7×11 틀(긴 변이 아래로 세움, 점선) — 가운데 축 = 윗변 5번", "s")
    f.at(635, 300, 3.6)
    _top(f)
    f.label(PB_X - 7, (Z_GEAR[0] + Z_GEAR[1]) / 2, -40, 14, "피니언 B", "end")
    f.label(PB_X - 7, (Z_HANDLE[0] + Z_HANDLE[1]) / 2, -40, -14, "손잡이(12이)", "end")
    f.label(11, (Z_GEAR[0] + Z_GEAR[1]) / 2, 38, -6, "A(20이)", "start")
    f.label(27, (Z_RING[0] + Z_RING[1]) / 2, 38, 6, "고리 C(뒤)", "start")
    f.label(27, (Z_FR[0] + Z_FR[1]) / 2, 38, 18, "5×7 틀", "start")
    f.label(11.6, (Z_TB[0] + Z_TB[1]) / 2, 38, 30, "T 빔", "start")
    f.label(11.6, (Z_MARK[0] + Z_MARK[1]) / 2, 38, 44, "표시 막대(2칸 빔)", "start")
    f.text(8, -30, "뒤판(점선: 아래의 발)", "s")
    f.text(0, 62, "↑ 앞", "s")
    y = notes(f, 580, ["A(20이)는 가운데 축에 박혀 축과 함께 돌고, 고리 묶음은 같은 축 위에서 T 빔 기둥 끝의 둥근 구멍으로 헐겁게 돌아요.",
                       "B 와 A 의 앞면(11.8)은 고리 앞 틀 뒷면(12.4)보다 0.6 mm 뒤라서 돌아가는 틀에 닿지 않아요.",
                       f"고리 묶음이 도는 가장 큰 반지름 {ringset_sweep():.1f} mm — 책상까지 {-DESK - ringset_sweep():.1f} mm 남아요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "905 고리 기어(공용)", "1개", ring_plan())])
    out.append(f.save("055-assembly.svg", "055 두 속도 기어 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    s = speeds()
    ov_r, d_r, ov_a, d_a, mis = mesh_scan()
    th = np.linspace(0, 720, 241)
    a = np.array([angles(t)[0] - 9.0 for t in th])
    c = np.array([angles(t)[1] for t in th])
    rate_a = float(np.mean(np.diff(a) / np.diff(th)))
    rate_c = float(np.mean(np.diff(c) / np.diff(th)))
    v_ba = abs(ZB / 2 * s["B"] + ZA / 2 * s["A"])     # 바깥: 반대로 돌며 같은 빠르기 → 합이 0
    v_bc = abs(ZB / 2 * s["B"] - ZC / 2 * s["C"])     # 안쪽: 같은 쪽 같은 빠르기 → 차가 0
    sweep = ringset_sweep()
    gap_front = Z_FR[0] - Z_GEAR[1]
    abush_gap = Z_TB[0] - Z_ABUSH[1]
    bad_ov, worst_ov, nov = overlaps()
    return [
        FRAME.check_row(inserts(), "뒤판(세운 7×11): 앞뒤로 꽂는 축은 앞뒤 구멍에, 발 핀은 위아래로 뚫린 옆 구멍에"),
        FRAME5.check_row(inserts5(), "고리 묶음 5×7 틀: 핀은 모두 틀 면에 수직인 구멍(모서리·긴 변 3·5번)에"),
        ("레고·출력 부품끼리 겹치지 않음", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("같은 중심 조건 C = A + 2B", ZC == ZA + 2 * ZB, f"{ZC} = {ZA} + 2 × {ZB}"),
        ("축 사이가 구멍 2칸(바깥·안쪽 모두)", (ZA + ZB) / 2 == 16 and (ZC - ZB) / 2 == 16, "(20 + 12)/2 = (44 − 12)/2 = 16 mm, B 축 = 윗변 3번(가운데 = 5번)"),
        ("자리마다의 비: A/B (바깥, 반대쪽)", abs(rate_a - s["A"]) < 1e-9 and s["A"] < 0, f"{rate_a:+.4f} = −{ZB}/{ZA}"),
        ("자리마다의 비: C/B (안쪽, 같은 쪽)", abs(rate_c - s["C"]) < 1e-9 and s["C"] > 0, f"{rate_c:+.4f} = +{ZB}/{ZC}"),
        ("A 와 C 는 서로 반대, 빠르기 2.2 : 1", s["A"] * s["C"] < 0 and abs(abs(s["A"] / s["C"]) - ZC / ZA) < 1e-9, f"A/C = {s['A'] / s['C']:+.2f}"),
        ("접점에서 피치원 빠르기가 같음", v_ba < 1e-12 and v_bc < 1e-12, f"B·A {v_ba:.1e}, B·C {v_bc:.1e}"),
        ("B ↔ 고리 C 겹침 0(B 세 이 동안)", ov_r < 0.02, f"최대 {ov_r:.4f} mm², 틈 {d_r:.3f} mm"),
        ("B ↔ A 겹침 0(B 세 이 동안)", ov_a < 0.02, f"최대 {ov_a:.4f} mm², 틈 {d_a:.3f} mm"),
        ("실제로 물림(반 이 틀면 겹침)", mis > 1.0, f"{mis:.2f} mm²"),
        ("A ↔ 고리 이끝 틈(직접 물리지 않음)", CM.RG_M * ZC / 2 - CM.RG_ADD - TIP[ZA] >= 5, f"{CM.RG_M * ZC / 2 - CM.RG_ADD - TIP[ZA]:.1f} mm"),
        ("B·A 앞면 ↔ 고리 앞 틀 틈", gap_front >= 0.5, f"{gap_front:.1f} mm"),
        ("A 앞 부시 ↔ 고리 묶음 T 빔 틈", 0 <= abush_gap <= 0.6, f"{abush_gap:.1f} mm"),
        ("축이 빠지지 않음(양쪽에서 잡음)", Z_BHB[1] == Z_PLATE[0] and Z_HB[0] == 0 and Z_FB[0] == Z_TB[1] and Z_HANDLE[1] == Z_PLATE[0],
         "가운데 축: 뒤 반 부시 ~ 뒤판 ~ 반 부시, 고리 묶음은 A 앞 부시 ~ 앞 반 부시 사이 / B 축: 손잡이 ~ 뒤판 ~ 반 부시"),
        ("발: 7칸 빔 둘이 뒤판 앞뒤로 받침", FOOT_Z[0] - 3.6 <= Z_HANDLE[0] + 1 and FOOT_Z[1] + 3.6 >= Z_MARK[1] - 2,
         f"발 z {FOOT_Z[0] - 3.6:.1f} ~ {FOOT_Z[1] + 3.6:.1f} (부품 z {AX_B[0]:.1f} ~ {Z_MARK[1]:.1f})"),
        ("고리 묶음이 돌 때 책상에 안 닿음", -DESK - sweep >= 5, f"반지름 {sweep:.1f}, 책상까지 {-DESK - sweep:.1f} mm"),
        ("축 길이", abs(AX_C[1] - AX_C[0] - 56) < 1e-9 and abs(AX_B[1] - AX_B[0] - 32) < 1e-9 and AX_C[0] <= Z_BHB[0],
         f"가운데 56(뒤 반 부시 뒤로 {Z_BHB[0] - AX_C[0]:.1f} 나옴), B 축 32"),
    ]
