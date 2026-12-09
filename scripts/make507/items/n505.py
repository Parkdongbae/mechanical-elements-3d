# 505 내접·외접 유성 기어 — 팔 D 가 작은 기어 B 를 싣고 돈다. B 는 가운데 기어 A(바깥 이)와 고리 C(안쪽 이)에 함께 물린다.
# A 와 C 가운데 하나를 붙잡고 팔을 돌리면 다른 하나가 돈다: A 를 잡으면 C 가 팔보다 조금 빨리(1.45배), C 를 잡으면 A 가 훨씬 빨리(3.2배).
# 설계표: docs/mm507-sheets/505.md (A 16 · B 12 · C 40 → 1.4배 · 3.5배, 고정쇠 한 덩이). 공용 905 고리(44)와 상자 20이·12이 기어로
#   44 = 20 + 2 × 12, 팔에서 B 축까지 (20 + 12)/2 = 16 mm = 2칸. 식: ωC = (1 + 20/44)ωD − (20/44)ωA, ωA = (1 + 44/20)ωD − (44/20)ωC.
# 새로 뽑는 부품은 없다(공용 905 하나).
#
# 틀 구멍(Studio 부품 자료로 확인, holes.py): 7×11 틀은 네 변 홀수 번만 틀 면에 수직(세운 틀에서는 앞뒤), 짝수 번은 옆 구멍.
# 5×7 틀은 긴 변 1·3·5·7번만 수직, 긴 변 가운데(4번)·짧은 변 가운데(2·3·4번)는 옆 구멍.
# 짜임: 뒤판 7×11 틀을 긴 변이 아래로 세우고 가운데 축(A 가 박힘)이 윗변 5번에 오게 둔다. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아
#   7칸 빔 두 개를 발로 단다. 뒤판 뒤에 9칸 빔을 윗변 1번·9번에 핀으로 덧대어(빔 구멍 = 가운데에서 8 mm 마다) 잠금 자리로 쓴다.
#   고리 묶음은 034 와 같은 짜임(905 + 5×7 틀(모서리 핀 4개) + T 빔(틀 긴 변 3·5번에 핀 2개))을 뒤집어 놓는다: 뒤판 쪽부터 T 빔 → 5×7 틀 → 고리(앞)
#   — 그래야 팔과 B 가 앞에서 고리 속으로 들어간다. 고리 묶음은 T 빔 가로대가 오른쪽(가운데에서 16 mm)에 오게 한 바퀴의 1/4 돌려 단다.
#   A 잠금: 뒤판 뒤 9칸 빔 뒤에서 가운데 축에 2칸 빔(십자 구멍)을 끼우고, 그 둥근 구멍을 핀으로 9칸 빔 4번 구멍(x −8)에 꽂는다(핀을 빼면 풀림).
#   C 잠금: 5칸 축을 뒤에서 9칸 빔 7번 → 뒤판 윗변 7번(x 16)에 꽂아 T 빔 가로대 가운데 구멍까지 밀어 넣는다(뒤로 빼면 풀림).
# 좌표: 앞에서 본 x(오른쪽 +), y(위 +), 가운데 축 (0, 0). 깊이 z: 뒤판 앞면 0, 앞쪽 +. 단계 좌표 (x, −z, y).
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 505
NAME = "내접·외접 유성 기어"

ZC, ZA, ZB = CM.RG_Z, 20, 12
D = (ZA + ZB) / 2                    # 16
TH = H.THICK
KC = 5


def plate_x(k):
    return STUD * (k - KC)


PLATE_HOLES = [(plate_x(k), 0.0) for k in range(1, 12)]
B9_X = [plate_x(1) + STUD * k for k in range(9)]   # 뒤 9칸 빔 구멍 1~9번 (x −32 ~ 32)
LOCK_A = (-8.0, 0.0)                 # 9칸 빔 4번 구멍(2칸 빔 둥근 구멍 8 mm)
LOCK_C = (16.0, 0.0)                 # 뒤판 윗변 7번 = 9칸 빔 7번 = T 빔 가로대 가운데(고리 묶음이 단 자리일 때)
RS = -90.0                           # 고리 묶음을 다는 각(T 빔 가로대가 오른쪽). 90° = 이 11개라 맞물림은 0° 와 같다
HANDLE_R = 48.0                      # 팔(7칸 빔) 7번 구멍
TIP = {12: 7.0, 20: 11.0, 28: 15.0, 36: 19.0}
ROOT = {12: 4.75, 20: 8.75}
BUSH_R = 3.6

Z_PLATE = (-TH, 0.0)
Z_B9 = (-2 * TH, -TH)                # 뒤판 뒤 9칸 빔
Z_LOCKBEAM = (-3 * TH, -2 * TH)      # 9칸 빔 뒤 2칸 빔(A 잠금)
Z_HB = (0.0, 4.0)
Z_TB = (4.4, 4.4 + TH)               # 고리 묶음 T 빔(뒤)
Z_FR = (Z_TB[1], Z_TB[1] + TH)
Z_RING = (Z_FR[1], Z_FR[1] + T)      # 고리(앞) 20.4 ~ 28.2
Z_GEAR = (Z_RING[0] + 0.6, Z_RING[0] + 0.6 + T)    # A · B (뒷면이 틀 앞면보다 0.6 앞)
Z_SBUSH = (Z_TB[1], Z_TB[1] + 8.0)   # A 뒤 부시(T 빔 앞 ~ A 뒤)
Z_ARM = (Z_GEAR[1] + 0.2, Z_GEAR[1] + 0.2 + TH)
Z_FB = (Z_ARM[1], Z_ARM[1] + 8.0)
AX_C = (Z_FB[1] - 72.0, Z_FB[1])          # 가운데 축 9칸(72)
AX_B = (Z_GEAR[0], Z_ARM[1])              # B 축 2칸(16)
AX_LC = (Z_TB[1] - 40.0, Z_TB[1])         # C 잠금 축 5칸(40), 밀어 넣은 자리(앞 끝 = T 빔 앞면)
Z_PIN3 = Z_ARM[0] + 1.5 * T               # 팔 손잡이 3칸 핀 가운데(팔에 한 칸, 앞으로 두 칸)

FOOT_K = (2, 10)
FOOT_X = tuple(plate_x(k) for k in FOOT_K)
RIM_Y = -48.0 - TH / 2
FOOT_Y = RIM_Y - TH / 2
DESK = RIM_Y - TH
FOOT_Z = (-12.0, 36.0)


def W(x, y, z):
    """번호 파일 좌표 → 단계 좌표 (x 오른쪽, y 뒤, z 위)"""
    return (float(x), float(-z), float(y))


def rs(x, y, deg=RS):
    """고리 묶음 제 자리(T 빔 가로대가 위) → 단 자리"""
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return (x * c - y * s, x * s + y * c)


FRAME = H.Frame("frame7x11", at=W(plate_x(1), -48.0, -TH / 2), i="+z", j="+x")
FRAME5 = H.Frame("frame5x7", at=W(*rs(-24.0, -16.0), sum(Z_FR) / 2), i="+x", j="-z")    # 긴 변이 세로(1/4 돌림)
TB_PINS = [rs(-8.0, 16.0), rs(8.0, 16.0)]          # (16, 8), (16, −8)
EARS = [rs(x, y) for x, y in CM.RG_EARS]


def speeds(mode, wd=1.0):
    """mode 'A'(A 를 잠금) / 'C'(C 를 잠금): 팔 wd 일 때 A·B(세계)·C 빠르기"""
    if mode == "A":
        wa = 0.0
        wc = (1 + ZA / ZC) * wd
    else:
        wc = 0.0
        wa = (1 + ZC / ZA) * wd
    wb = wd - (ZA / ZB) * (wa - wd)
    return dict(D=wd, A=wa, B=wb, C=wc)


def angles(mode, c):
    """팔 각 c(도) → (A, B, C 각). 처음 자세: 팔 0(B 가 오른쪽), A 0, B 15°, C 180/44°"""
    sp = speeds(mode)
    s = sp["A"] * c
    p = 15.0 + c - (ZA / ZB) * (s - c)
    r = 180.0 / ZC + c - (ZA / ZC) * (s - c)
    return s, p, r


C_STRAIGHT = -(180.0 / ZC) / (1 + ZA / ZC)          # A 잠금에서 고리 각이 0 이 되는 팔 각(고리 묶음이 단 자리 그대로)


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
def mesh_scan(mode, n=240):
    sun, pl, ring = CM.pinion(ZA), CM.pinion(ZB), ring_plan()
    ov_s = ov_r = 0.0
    d_s = d_r = 9e9
    for i in range(n + 1):
        c = 360.0 * i / n
        s, p, r = angles(mode, c)
        cx, cy = D * math.cos(math.radians(c)), D * math.sin(math.radians(c))
        Pg = affinity.translate(affinity.rotate(pl, p, origin=(0, 0)), cx, cy)
        Sg = affinity.rotate(sun, s, origin=(0, 0))
        R = affinity.rotate(ring, r, origin=(0, 0))
        ov_s, d_s = max(ov_s, Pg.intersection(Sg).area), min(d_s, Pg.distance(Sg))
        ov_r, d_r = max(ov_r, Pg.intersection(R).area), min(d_r, Pg.distance(R))
    return ov_s, d_s, ov_r, d_r


PARTS = []

_a, _c = speeds("A"), speeds("C")
GUIDE = dict(
    principle="팔 D 에 달린 작은 기어 B 가 가운데 기어 A(바깥 이)와 고리 C(안쪽 이)에 함께 물려 있어요. 하나를 붙잡고 팔을 돌리면 B 가 붙잡힌 기어 위를 구르며 "
              f"다른 기어를 밀어요. A 를 잡으면 고리 C 가 팔과 같은 쪽으로 {_a['C']:.2f}배, C 를 잡으면 A 가 팔과 같은 쪽으로 {_c['A']:.1f}배 빨리 돌아요. "
              "같은 팔을 같은 만큼 돌려도 무엇을 잡느냐에 따라 빠르기가 달라져요.",
    lego=[("frame7x11", 1, "뒤판(긴 변이 아래로 세움)"), ("beam7", 3, "팔 D · 뒤판 발 2"), ("beam9", 1, "뒤판 뒤 잠금 빔"),
          ("frame5x7", 1, "고리 뒤에 대는 틀"), ("tbeam_yellow", 1, "고리 한가운데를 받는 T 빔"),
          ("pin", 11, "고리 4 · T 빔 2 · 9칸 빔 2 · A 잠금 1 · 발 2"), ("axle9", 1, "가운데 축(A)"), ("axle2", 1, "B 축"),
          ("axle5", 1, "C 잠금 축"), ("gear20", 1, "가운데 기어 A"), ("gear12", 1, "작은 기어 B"), ("pin3", 1, "팔 손잡이"),
          ("beam2", 1, "A 잠금 팔"), ("bush", 2), ("half_bush", 1)],
    steps=[
        "뒤판: 7×11 틀(자홍)을 긴 변이 아래로 가게 세워요(윗변·아랫변 왼쪽부터 1~11번, 홀수 번은 앞뒤로 뚫린 구멍). 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 "
        "7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 발로 달고, 뒤판 뒤에 9칸 빔(검정)을 윗변 1번·9번에 핀으로 덧대요.",
        "9칸 축(연회색) 뒤 끝에 2칸 빔(하늘색, 십자 구멍)을 끼우고 뒤에서 9칸 빔 5번 → 윗변 5번에 꽂아요. 앞으로 반 부시를 끼워요.",
        "고리 묶음: 가운데 축에 T 빔(노랑)의 기둥 끝 구멍을 끼워 가로대가 오른쪽에 세로로 오게 하고, 가로대 양 끝에 핀 2개를 앞으로 꽂아 5×7 틀(검정, 긴 변이 세로)의 오른쪽 긴 변 3번·5번을 끼워요. "
        "틀 앞에 공용 905 고리 기어(C)를 대고 귀 구멍 네 개와 틀 네 모서리를 핀 4개로 이어요. 고리가 앞, T 빔이 뒤예요.",
        "가운데 축에 부시 → 20이 기어 A 를 끼워요. 팔 D: 7칸 빔(하늘색) 3번 구멍에 2칸 축(빨강)을 뒤로 꽂아 12이 기어 B 를 끼우고, 1번 구멍을 가운데 축에 끼워 B 를 A 와 고리에 함께 물려요. "
        "앞에 부시로 막고, 7번 구멍에 3칸 핀(파랑)을 앞으로 꽂아 손잡이로 써요.",
        "A 잠금: 뒤의 2칸 빔 둥근 구멍을 핀(검정)으로 9칸 빔 4번 구멍에 꽂아요. C 잠금: 고리 묶음의 T 빔 가로대가 오른쪽에 오게 맞추고, 5칸 축(연회색)을 뒤에서 9칸 빔 7번 → 윗변 7번에 꽂아 "
        "T 빔 가로대 가운데 구멍까지 밀어 넣어요. 둘 중 하나만 잠가요(둘 다 잠그면 꽉 막혀 안 돌고, 둘 다 풀면 팔이 헛돌아요).",
        "A 를 잠그고 팔을 한 바퀴 돌려 고리가 몇 바퀴 도는지, 이번에는 C 를 잠그고(A 는 풀고) 팔을 한 바퀴 돌려 A(뒤의 2칸 빔)가 몇 바퀴 도는지 세어 봐요.",
    ],
    ask=[f"팔을 똑같이 한 바퀴 돌렸는데 A 를 잡으면 고리가 {_a['C']:.2f}바퀴, C 를 잡으면 A 가 {_c['A']:.1f}바퀴 돌아요. 왜 다를까요?",
         "A 와 C 를 둘 다 잡으면 팔은 돌아갈까요? 둘 다 놓으면 무엇이 돌까요?"],
    note="새로 뽑을 부품은 없어요. 공용 905 고리 기어(이 44개)를 하나 뽑아요(눕혀서, 지지대 없이).",
    common=["905"],
    simplify=[f"책은 A 16 · B 12 · C 40(1.4배 · 3.5배)이에요. 공용 고리(44)와 상자 기어로 44 = 20 + 2 × 12 이 맞아서 {_a['C']:.2f}배 · {_c['A']:.1f}배예요.",
              "책의 고정쇠는 한 덩이라 밀면 한쪽이 잠기며 다른 쪽이 풀려요. 여기서는 A 잠금(뒤의 2칸 빔 + 핀)과 C 잠금(5칸 축)을 따로 해요. 하나만 잠가야 해요.",
              "책에는 받침이 없어요. 뒤판(7×11 틀)과 뒤의 9칸 빔, 고리 뒤의 5×7 틀·T 빔으로 받쳤어요. A 가 도는 것은 뒤판 뒤의 2칸 빔으로 봐요."],
)

from shapely import affinity  # noqa: E402


# ═════════════ 조립 자리(단계 그림·겹침 검사, 단계 좌표) ═════════════
_M = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]


def ring_at():
    """905 고리를 단 자리(1/4 돌림, 귀 구멍이 5×7 틀 네 모서리)에"""
    return CM.ring_gear().rotate((0, 0, RS)).translate((0.0, 0.0, Z_RING[0])).transform(CM.mat(_M))


def _zprism(g, z0, z1):
    return CM.prism(g, z0, z1).transform(CM.mat(_M))


def _beam_g(n, x0, y0, deg):
    L_ = (n - 1) * STUD
    g = LineString([(0, 0), (L_, 0)]).buffer(3.6, 32).difference(unary_union([Point(i * STUD, 0).buffer(2.45, 32) for i in range(n)]))
    return mv(rot(g, deg, 0, 0), x0, y0)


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
    return [("가운데 축(9칸)", ("윗변", KC), "y"), ("C 잠금 축(5칸)", ("윗변", KC + int(LOCK_C[0] / STUD)), "y"),
            ("9칸 빔 핀 왼쪽", ("윗변", 1), "y"), ("9칸 빔 핀 오른쪽", ("윗변", 9), "y"),
            ("발 핀 왼쪽", ("아랫변", FOOT_K[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_K[1]), "z")]


def inserts5():
    zm = sum(Z_FR) / 2
    return [(f"고리 귀 핀 ({x:.0f}, {y:.0f})", W(x, y, zm), "y") for x, y in EARS] + \
           [(f"T 빔 핀 ({x:.0f}, {y:.0f})", W(x, y, zm), "y") for x, y in TB_PINS]


@lru_cache(None)
def solids():
    zc = Z_FR[1]
    out = [("뒤판", S.frame(FRAME)), ("5×7 틀", S.frame(FRAME5)), ("905 고리", ring_at()),
           ("T 빔", _zprism(rot(tbeam_shape(), RS, 0, 0), *Z_TB)), ("뒤 9칸 빔", _zprism(_beam_g(9, B9_X[0], 0, 0), *Z_B9)),
           ("A 잠금 2칸 빔", _zprism(_beam_g(2, 0, 0, 180), *Z_LOCKBEAM)), ("팔 7칸 빔", _zprism(_beam_g(7, 0, 0, 0), *Z_ARM))]
    out += [(f"고리 귀 핀 {i}", _zcyl(x, y, zc - T, zc + T, 2.4)) for i, (x, y) in enumerate(EARS)]
    out += [(f"T 빔 핀 {i}", _zcyl(x, y, Z_TB[1] - T, Z_TB[1] + T, 2.4)) for i, (x, y) in enumerate(TB_PINS)]
    out += [(f"9칸 빔 핀 x{x:.0f}", _zcyl(x, 0, -TH - T, -TH + T, 2.4)) for x in (B9_X[0], B9_X[8])]
    out += [("A 잠금 핀", _zcyl(*LOCK_A, -2 * TH - T, -2 * TH + T, 2.4)), ("C 잠금 축", _zcyl(*LOCK_C, *AX_LC, 2.4))]
    out += [("가운데 축", _zcyl(0, 0, *AX_C, 2.4)), ("반 부시", _zcyl(0, 0, *Z_HB, BUSH_R, 2.45)),
            ("A 뒤 부시", _zcyl(0, 0, *Z_SBUSH, BUSH_R, 2.45)), ("A(20이)", _zcyl(0, 0, *Z_GEAR, ROOT[20], 2.45)),
            ("팔 앞 부시", _zcyl(0, 0, *Z_FB, BUSH_R, 2.45)),
            ("B 축", _zcyl(D, 0, *AX_B, 2.4)), ("B(12이)", _zcyl(D, 0, *Z_GEAR, ROOT[12], 2.45)),
            ("팔 손잡이 3칸 핀", _zcyl(HANDLE_R, 0, Z_ARM[0] + 0.1, Z_ARM[0] + 0.1 + 3 * T, 2.4))]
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


def _front(f, mode, c, plate=True, holder=True):
    s, p, r = angles(mode, c)
    phi = r + RS                     # 고리 묶음 각(단 자리에서 고리가 돈 만큼)
    if plate:
        _plate(f)
        f.lego(beam(9, B9_X[0], 0, 0)[0], "beam9", 0.25, 0.8, dash="3 2")
    rg, fr, tb = ringset_parts(phi)
    if holder:
        f.lego(rot(beam(2, 0, 0, 180)[0], s, 0, 0), "beam2", 0.35, 0.8, dash="3 2")
        f.lego(tb, "tbeam_yellow", 0.5, 0.9)
        f.lego(fr, "frame5x7", 0.5, 0.9)
    f.printed(rg, 0.95)
    f.lego(rot(CM.pinion(ZA).difference(P.cross_hole(0, 0, 4.8, 1.8)), s, 0, 0), "gear20", 1.0, 0.8)
    cx, cy = D * math.cos(math.radians(c)), D * math.sin(math.radians(c))
    f.lego(mv(rot(CM.pinion(ZB).difference(P.cross_hole(0, 0, 4.8, 1.8)), p, 0, 0), cx, cy), "gear12", 1.0, 0.8)
    if holder:
        for x, y in CM.RG_EARS:
            X, Y = rot(Point(x, y), phi).coords[0]
            f.pin(X, Y)
    f.lego(rot(beam(7, 0, 0, 0)[0], c, 0, 0), "beam7", 0.8, 1.0)
    f.axle(cx, cy, p, key="axle2")
    hx, hy = HANDLE_R * math.cos(math.radians(c)), HANDLE_R * math.sin(math.radians(c))
    f.pin(hx, hy, "pin3")
    f.axle(0, 0, s, key="axle9")


def _top(f):
    f.lego(box(plate_x(1) - 3.6, Z_PLATE[0], plate_x(11) + 3.6, Z_PLATE[1]), "frame7x11", 0.9, 0.8)
    for x in FOOT_X:
        f.lego(box(x - 3.6, FOOT_Z[0] - 3.6, x + 3.6, FOOT_Z[1] + 3.6), "beam7", 0.35, 0.8, dash="3 2")
    f.lego(box(B9_X[0] - 3.6, Z_B9[0], B9_X[8] + 3.6, Z_B9[1]), "beam9", 1.0, 0.8)
    f.lego(box(-11.6, Z_LOCKBEAM[0], 3.6, Z_LOCKBEAM[1]), "beam2", 1.0, 0.8)
    f.lego(box(LOCK_A[0] - 2.4, Z_LOCKBEAM[0], LOCK_A[0] + 2.4, Z_B9[1]), "pin", 1.0, 0.7)
    f.lego(box(-2.4, AX_C[0], 2.4, AX_C[1]), "axle9", 1.0, 0.7)
    f.lego(box(-BUSH_R, Z_HB[0], BUSH_R, Z_HB[1]), "half_bush", 1.0, 0.7)
    f.lego(box(-3.6, Z_TB[0], 19.6, Z_TB[1]), "tbeam_yellow", 1.0, 0.8)
    f.lego(box(-19.6, Z_FR[0], 19.6, Z_FR[1]), "frame5x7", 0.55, 0.8)
    f.lego(box(-BUSH_R, Z_SBUSH[0], BUSH_R, Z_SBUSH[1]), "bush", 1.0, 0.7)
    f.printed(box(-24 - 5.05, Z_RING[0], 24 + 5.05, Z_RING[1]), 0.85)
    f.lego(box(-TIP[ZA], Z_GEAR[0], TIP[ZA], Z_GEAR[1]), "gear20", 1.0, 0.8)
    f.lego(box(D - TIP[ZB], Z_GEAR[0], D + TIP[ZB], Z_GEAR[1]), "gear12", 1.0, 0.8)
    f.lego(box(D - 2.4, AX_B[0], D + 2.4, AX_B[1]), "axle2", 1.0, 0.7)
    f.lego(box(-3.6, Z_ARM[0], HANDLE_R + 3.6, Z_ARM[1]), "beam7", 1.0, 0.8)
    f.lego(box(HANDLE_R - 2.4, Z_ARM[0], HANDLE_R + 2.4, Z_ARM[0] + 3 * T), "pin3", 1.0, 0.7)
    f.lego(box(-BUSH_R, Z_FB[0], BUSH_R, Z_FB[1]), "bush", 1.0, 0.7)
    f.lego(box(LOCK_C[0] - 2.4, AX_LC[0], LOCK_C[0] + 2.4, AX_LC[1]), "axle5", 1.0, 0.7)


def draw():
    out = []
    f = Fig(900, 600)
    f.text(20, 32, "505 두 가지로 쓰기 — 팔 D 를 60° 돌렸을 때(빨간 호 = 팔이 돈 각)", "h", "start", px=True)
    for k, mode in enumerate(("A", "C")):
        sp = speeds(mode)
        f.at(200 + 400 * k, 260, 3.4)
        _front(f, mode, 60.0, plate=False, holder=False)
        s, p, r = angles(mode, 60.0)
        for ang in (90.0, 210.0, 330.0):
            pt = rot(Point(23.0 * math.cos(math.radians(ang)), 23.0 * math.sin(math.radians(ang))), r)
            f.path(pt.buffer(1.3, 16), "#facc15", "#854d0e", 0.8)
        f.line(0, 0, 9 * math.cos(math.radians(s)), 9 * math.sin(math.radians(s)), "arr")
        f.arc_arrow(0, 0, 54, 0, 60)
        if mode == "A":
            f.text(0, -40, "A 를 잠금 → 고리 C 가 돌아요", "t")
            f.text(0, -46, f"팔 60° → C {r - 180 / ZC:+.1f}° (= {sp['C']:.3f} × 60°), A 0°", "s")
        else:
            f.text(0, -40, "C 를 잠금 → 가운데 A 가 돌아요", "t")
            f.text(0, -46, f"팔 60° → A {s:+.0f}° (= {sp['A']:.1f} × 60°), C 0°", "s")
    f.at(200, 260, 3.4)
    f.label(-6, 6, -50, 40, "A 가운데 기어(20이)", "start")
    f.label(8 + 4, 14 + 4, 18, 50, "B 작은 기어(12이) — 팔 D 에 달림", "start")
    f.label(-20, -12, -50, -30, "C 고리(공용 905)", "start")
    a, c = speeds("A"), speeds("C")
    notes(f, 520, [f"식: (C − D) × 44 = −(A − D) × 20. A 를 잡으면 C = (1 + 20/44) × D = {a['C']:.4f} × D, C 를 잡으면 A = (1 + 44/20) × D = {c['A']:.1f} × D.",
                   f"B(세계 기준)는 A 를 잡으면 {a['B']:+.3f} × D, C 를 잡으면 {c['B']:+.3f} × D 로 돌아요.",
                   "노란 점 = 고리 표시, 빨간 줄 = A 표시. 같은 팔 60° 인데 도는 쪽이 달라요."], x=20)
    out.append(f.save("505-parts.svg", "505 내접·외접 유성 기어 두 가지 쓰기"))

    f = Fig(980, 840)
    f.text(20, 32, "505 조립 — 왼쪽: 앞에서 본 모습(뒤판 윗변 구멍 번호), 오른쪽: 위에서 내려다본 모습(아래가 뒤판)", "h", "start", px=True)
    f.at(250, 300, 3.4)
    _front(f, "A", C_STRAIGHT)
    hole_numbers(f, PLATE_HOLES, dy=6.5)
    for (x, _), sname in (((0, 0), "5번"), (LOCK_C, "7번")):
        hole_tag(f, x, 0, sname, dy=-44)
        f.line(x, -2.6, x, -40, "lead")
    f.label(HANDLE_R, 2.4, 40, 44, "팔 손잡이(3칸 핀)", "middle")
    f.label(-16, 24, -40, 46, "고리 귀 + 뒤 틀 모서리: 핀 4개", "middle")
    f.label(FOOT_X[1], FOOT_Y, 58, -60, "발(7칸 빔): 아랫변 2·10번", "start")
    f.text(8, -68, "뒤판: 7×11 틀(긴 변이 아래로 세움, 점선), 뒤에 9칸 빔(점선) — 가운데 축 = 윗변 5번", "s")
    f.at(670, 320, 3.2)
    _top(f)
    f.label(-11.6, (Z_LOCKBEAM[0] + Z_LOCKBEAM[1]) / 2, -50, -34, "A 잠금: 2칸 빔 + 핀(9칸 빔 4번)", "end")
    f.label(B9_X[0], (Z_B9[0] + Z_B9[1]) / 2, -50, -22, "9칸 빔(윗변 1·9번에 핀)", "end")
    f.label(LOCK_C[0] + 2.4, AX_LC[0] + 3, 50, -34, "C 잠금 축(5칸, 7번)", "start")
    f.label(-19.6, (Z_FR[0] + Z_FR[1]) / 2, -50, 12, "5×7 틀(뒤)", "end")
    f.label(-3.6, (Z_TB[0] + Z_TB[1]) / 2, -50, 0, "T 빔", "end")
    f.label(-29, (Z_RING[0] + Z_RING[1]) / 2, -50, 24, "고리 C(앞)", "end")
    f.label(-TIP[ZA], (Z_GEAR[0] + Z_GEAR[1]) / 2, -50, 36, "A(20이)", "end")
    f.label(-3.6, (Z_ARM[0] + Z_ARM[1]) / 2, -50, 48, "팔 D(7칸 빔)", "end")
    f.label(D + TIP[ZB], (Z_GEAR[0] + Z_GEAR[1]) / 2, 50, 22, "B(12이)", "start")
    f.text(40, -44, "뒤판", "s")
    f.text(30, 66, "↑ 앞", "s")
    y = notes(f, 600, ["고리 묶음은 이번에는 고리가 앞, 5×7 틀과 T 빔이 뒤예요. 팔과 B 가 앞에서 고리 속으로 들어가요.",
                       "B 뒷면(21.0)은 고리 뒤 틀 앞면(20.4)보다 0.6 mm 앞이라 돌아가는 틀에 닿지 않아요. B 축(2칸)은 팔 앞면 ~ B 뒷면에 꼭 맞아요.",
                       "C 잠금 축은 고리 묶음의 T 빔 가로대가 오른쪽(가운데에서 16 mm)에 올 때 그 가운데 구멍에 들어가요. 풀 때는 8 mm 이상 뒤로 빼요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "905 고리 기어(공용)", "1개", ring_plan())])
    out.append(f.save("505-assembly.svg", "505 내접·외접 유성 기어 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    a, c = speeds("A"), speeds("C")
    ovA = mesh_scan("A")
    ovC = mesh_scan("C")
    cs = np.linspace(0, 360, 181)
    ring_turn = np.array([angles("A", v)[2] for v in cs])
    sun_turn = np.array([angles("C", v)[0] for v in cs])
    dC = (ring_turn[-1] - ring_turn[0]) / 360
    dA = (sun_turn[-1] - sun_turn[0]) / 360
    err = 0.0
    for mode in ("A", "C"):
        for v in cs:
            s, p, r = angles(mode, v)
            err = max(err, abs((r - 180 / ZC - v) * ZC + (s - v) * ZA))
    sweep = ringset_sweep()
    arm_sweep = HANDLE_R + 3.6
    gap_b = Z_GEAR[0] - Z_FR[1]
    lockc_b = Z_GEAR[0] - AX_LC[1]
    tb_center = rs(0.0, 16.0)
    locka_sweep = 11.6 < math.hypot(*LOCK_C) - 2.4
    arm_ring = Z_ARM[0] - Z_RING[1]
    teeth_90 = abs(RS) / (360.0 / ZC)
    bad_ov, worst_ov, nov = overlaps()
    # 팔이 도는 원(반지름 51.6)이 발 빔 윗면(z −52)에 안 닿음: 발 빔 안쪽 모서리 x 에서 원의 가장 낮은 곳
    foot_clear = max(math.sqrt(max(arm_sweep ** 2 - (abs(x) - 3.6) ** 2, 0)) for x in FOOT_X)
    return [
        FRAME.check_row(inserts(), "뒤판(세운 7×11): 앞뒤로 꽂는 축·핀은 앞뒤 구멍에, 발 핀은 위아래로 뚫린 옆 구멍에"),
        FRAME5.check_row(inserts5(), "고리 묶음 5×7 틀(1/4 돌림): 핀은 모두 틀 면에 수직인 구멍(모서리·긴 변 3·5번)에"),
        ("레고·출력 부품끼리 겹치지 않음", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼, C 잠금 축은 밀어 넣은 자리)"),
        ("이 수 조건 C = A + 2B, 축 사이 2칸", ZC == ZA + 2 * ZB and D == 16, f"{ZC} = {ZA} + 2 × {ZB}, 팔의 B 구멍 = 3번(16 mm)"),
        ("고리 묶음 1/4 돌림이 맞물림을 바꾸지 않음", abs(teeth_90 - round(teeth_90)) < 1e-9, f"90° = 이 {teeth_90:.0f}개"),
        ("A 잠금: 팔 한 바퀴에 고리 바퀴 수 = 식", abs(dC - (1 + ZA / ZC)) < 1e-9, f"{dC:.4f}바퀴 = 1 + 20/44 (책 1.4)"),
        ("C 잠금: 팔 한 바퀴에 A 바퀴 수 = 식", abs(dA - (1 + ZC / ZA)) < 1e-9, f"{dA:.4f}바퀴 = 1 + 44/20 (책 3.5)"),
        ("윌리스 식 (C − D)·44 = −(A − D)·20 (모든 자리)", err < 1e-9, f"어긋남 최대 {err:.1e}"),
        ("도는 쪽: 두 경우 모두 팔과 같은 쪽", a["C"] > 0 and c["A"] > 0, f"A 잠금 C {a['C']:+.3f}, C 잠금 A {c['A']:+.2f}; B 는 {a['B']:+.3f} / {c['B']:+.3f}"),
        ("A 잠금: B↔A · B↔C 겹침 0(팔 한 바퀴)", ovA[0] < 0.02 and ovA[2] < 0.02, f"{ovA[0]:.4f} / {ovA[2]:.4f} mm², 틈 {ovA[1]:.3f} / {ovA[3]:.3f}"),
        ("C 잠금: B↔A · B↔C 겹침 0(팔 한 바퀴)", ovC[0] < 0.02 and ovC[2] < 0.02, f"{ovC[0]:.4f} / {ovC[2]:.4f} mm², 틈 {ovC[1]:.3f} / {ovC[3]:.3f}"),
        ("B 뒷면 ↔ 고리 뒤 틀 틈", gap_b >= 0.5, f"{gap_b:.1f} mm"),
        ("팔 ↔ 고리 앞면 틈", arm_ring >= 0.5, f"{arm_ring:.1f} mm(팔이 도는 반지름 {arm_sweep:.1f}, 앞에는 아무것도 없음)"),
        ("C 잠금 축: T 빔 가로대 가운데 구멍까지만, B 와 안 닿음",
         abs(AX_LC[1] - Z_TB[1]) < 1e-9 and max(abs(tb_center[0] - LOCK_C[0]), abs(tb_center[1] - LOCK_C[1])) < 1e-9 and lockc_b >= 0.5,
         f"축 앞 끝 z {AX_LC[1]:.1f} = T 빔 앞면(바로 앞은 틀 테 — 앞뒤 구멍이 없어 더 들어가지 않음), B 뒷면까지 {lockc_b:.1f} mm"),
        ("잠금 자리가 레고 구멍 위", LOCK_A[0] in B9_X and LOCK_C[0] in B9_X and abs(math.hypot(*LOCK_A) - STUD) < 1e-9,
         "A 잠금 = 9칸 빔 4번(2칸 빔 둥근 구멍 8 mm), C 잠금 = 9칸 빔 7번 = 윗변 7번(16 mm)"),
        ("A 잠금 빔이 C 잠금 축에 안 닿음", locka_sweep, f"2칸 빔 도는 반지름 11.6 < {math.hypot(*LOCK_C) - 2.4:.1f}"),
        ("축이 빠지지 않음(양쪽에서 잡음)", Z_LOCKBEAM[1] == Z_B9[0] and Z_HB[0] == 0 and Z_SBUSH[0] == Z_TB[1],
         "가운데 축: 2칸 빔(십자) ~ 9칸 빔·뒤판 ~ 반 부시, 고리 묶음은 반 부시 ~ A 뒤 부시 사이, 팔은 A ~ 앞 부시 사이"),
        ("발: 7칸 빔 둘이 앞뒤로 받침, 팔이 발에 안 닿음", FOOT_Z[1] + 3.6 >= Z_ARM[1] and foot_clear < -RIM_Y - 1,
         f"발 z {FOOT_Z[0] - 3.6:.1f} ~ {FOOT_Z[1] + 3.6:.1f}, 팔이 발 위에서 가장 낮을 때 y −{foot_clear:.1f} (발 윗면 −{-RIM_Y:.0f})"),
        ("고리 묶음 · 팔이 돌 때 책상에 안 닿음", -DESK - sweep >= 5 and -DESK - arm_sweep >= 5,
         f"고리 묶음 반지름 {sweep:.1f}, 팔 {arm_sweep:.1f}, 책상까지 {-DESK - arm_sweep:.1f} mm"),
        ("축 길이", abs(AX_C[1] - AX_C[0] - 72) < 1e-9 and abs(AX_B[1] - AX_B[0] - 16) < 1e-9 and abs(AX_LC[1] - AX_LC[0] - 40) < 1e-9
         and AX_C[0] <= Z_LOCKBEAM[0],
         f"가운데 72(2칸 빔 뒤로 {Z_LOCKBEAM[0] - AX_C[0]:.1f} 나옴), B 축 16, C 잠금 40(9칸 빔 뒤로 {Z_B9[0] - AX_LC[0]:.1f} 나옴)"),
    ]
