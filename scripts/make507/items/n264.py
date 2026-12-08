# 264 이 수가 하나 다른 웜휠 — 지름이 같은 웜휠 둘(이 20개·21개)이 한 축에 나란히 끼워져 같은 웜(공용 903) 하나에 함께 물린다.
# 웜 한 바퀴에 두 바퀴 모두 이 하나씩 돌지만 이 수가 달라 도는 각이 조금 다르다(18° 와 17.14°). 웜 20 × 21 = 420 바퀴에 한 바퀴 어긋난다.
# 설계표: docs/mm507-sheets/264.md (원문 100·101 개, 설계표는 30·31 개로 줄임, 여기서는 출력 크기에 맞춰 20·21 개)
# 같은 지름에 이 수가 다르면 피치가 달라 한 웜에 꼭 맞을 수 없다 → 설계표는 이 틈으로 받았지만, 여기서는 21개 바퀴를 「이를 안쪽으로 옮긴(전위)」
# 모양으로 깎아 두 바퀴 모두 웜과 피치가 꼭 맞고 바깥 지름도 22 mm 로 같게 했다(실제 웜 기어 깎기와 같은 방법: 웜 모양 칼로 깎는다).
# 두 바퀴는 웜 축 면의 위·아래(축 방향으로 ±0.2~4.2 mm)에 있으므로 각 바퀴는 그 자리에서 웜 칼로 깎는다.
# 틀: 5×7 틀을 바닥에 눕히고 네 모서리에 핀을 아래로 꽂아 발로 쓴다(틀 좌표: 왼쪽 아래 구멍 (0,0), x 0~32, y 0~48, 틀 윗면 z = 0).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 264
NAME = "이 수가 하나 다른 웜휠"

ZA, ZB = 20, 21
A_DIST = CM.WM_A        # 웜 축 ~ 바퀴 축 16(= 2칸)
RA = CM.WHEEL_RA        # 두 바퀴 바깥 반지름 11
W = 4.0                 # 이 테 두께
HUBT = T - W            # 허브 두께 3.8
HUB_R = 8.0
G = 0.4                 # 두 바퀴 사이 틈
HB = 4.0                # 반 부시
ZMID = HB + HUBT + W + G / 2      # 웜 축 높이(틀 윗면에서) 12.0
RING_B = (HB + HUBT, HB + HUBT + W)          # 아래 바퀴(B, 21개) 이 테 z
RING_A = (ZMID + G / 2, ZMID + G / 2 + W)    # 위 바퀴(A, 20개) 이 테 z
WHEEL_C = (16.0, 0.0)   # 바퀴 축 = 아랫변 3번 구멍
WORM_C = (16.0, 16.0)   # 웜 축(위에서 볼 때 x 방향), 바퀴 축에서 16
PADS = [(0.0, 16.0), (32.0, 16.0)]   # 웜 받침 핀 구멍 = 왼변·오른변 3번
EAR_X = (8.4, 12.4)     # 귀(웜 가운데에서 x 로)
EAR_Y = (10.0, 22.0)    # 귀(바퀴 축에서 y 로)
BASE_T = 3.5
LAYER = 0.2


# ── 웜 칼로 깎기 ──
def hob_place(w, phi_deg, length):
    """z 축 웜을 제 축으로 phi 돌려, 축이 x 방향이고 (y = 16, z = ZMID) 를 지나게(바퀴 축이 원점)"""
    w = w.translate((0, 0, -length / 2)).rotate((0, 0, phi_deg - 180.0 * length / CM.WM_P))
    return w.transform(CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], (0, A_DIST, ZMID)))


@lru_cache(None)
def cutter(z, steps=24):
    hob_len = 26.0
    hob = CM.worm_full(hob_len, hob=True, with_hole=False)
    pieces = []
    for j in range(steps):
        psi = (360.0 / z) * j / steps
        pieces.append(hob_place(hob, z * psi, hob_len).rotate((0, 0, -psi)))
    return mf.Manifold.batch_boolean(pieces, mf.OpType.Add)


def _evenodd(contours):
    g = Polygon()
    for c in contours:
        if len(c) >= 3:
            g = g.symmetric_difference(Polygon(c).buffer(0))
    return g


@lru_cache(None)
def ring_layers(z):
    """이 테를 층마다: [(평면 모양, z0, z1)] — 조립 자리(바퀴 축 원점, 틀 윗면 z = 0)"""
    lo, hi = RING_A if z == ZA else RING_B
    cut3 = cutter(z)
    n = int(round((hi - lo) / LAYER))
    blank = Point(0, 0).buffer(RA, 160)
    out = []
    for i in range(n):
        z0, z1 = lo + (hi - lo) * i / n, lo + (hi - lo) * (i + 1) / n
        c = _evenodd(cut3.slice((z0 + z1) / 2).to_polygons()).buffer(0)
        allc = unary_union([affinity.rotate(c, 360.0 / z * k, origin=(0, 0)) for k in range(z)])
        out.append((blank.difference(allc).simplify(0.02), z0, z1))
    return out


def _hole(z):
    return P.cross_hole() if z == ZA else P.round_hole()


@lru_cache(None)
def wheel_placed(z):
    """조립 자리의 바퀴(이 테 + 허브)"""
    lay = [(g.difference(_hole(z)).simplify(0.03), z0, z1) for g, z0, z1 in ring_layers(z)]   # 아주 짧은 모서리를 없애야 물 샐 틈 없는 겉면
    if z == ZA:
        lay.append((Point(0, 0).buffer(HUB_R, 96).difference(_hole(z)), RING_A[1], RING_A[1] + HUBT))
    else:
        lay.append((Point(0, 0).buffer(HUB_R, 96).difference(_hole(z)), RING_B[0] - HUBT, RING_B[0]))
    return CM.layers(lay).simplify(0.002)


def wheel_print(z):
    """뽑는 자세: 이 테가 바닥, 허브가 위"""
    m = wheel_placed(z)
    if z == ZA:
        return m.translate((0, 0, -RING_A[0]))
    m = m.transform(CM.mat([[1, 0, 0], [0, -1, 0], [0, 0, -1]]))   # x 축 둘레 180°(거울 아님)
    return m.translate((0, 0, RING_B[1]))


# ── 웜 받침 ──
def _teardrop(cy, cz, r):
    s = r / math.sqrt(2)
    return unary_union([Point(cy, cz).buffer(r, 48), Polygon([(cy - s, cz + s), (cy, cz + r * math.sqrt(2)), (cy + s, cz + s), (cy, cz)])])


EAR_TOP = ZMID + P.PIN_D / 2 * math.sqrt(2) + 2.2


def bracket_base():
    """틀 좌표 평면(틀 윗면에 놓임): 두 핀 구멍 받침 + 귀 밑을 덮는 판(귀 옆면과 겹치지 않게 0.3 넓게)"""
    pads = [Point(x, y).buffer(5.0, 48) for x, y in PADS]
    plate = box(PADS[0][0], EAR_Y[0] - 0.3, PADS[1][0], EAR_Y[1] + 0.3)
    return unary_union(pads + [plate]).difference(unary_union([P.round_hole(x, y) for x, y in PADS]))


def ear_profile():
    """귀 옆모습(가로 y, 세로 z): 웜 축 구멍은 물방울 꼴(위가 45° 지붕)"""
    return box(EAR_Y[0], 0, EAR_Y[1], EAR_TOP).difference(_teardrop(WORM_C[1], ZMID, P.PIN_D / 2))


@lru_cache(None)
def bracket():
    base = CM.prism(bracket_base(), 0, BASE_T)
    pr = CM.cross_section(ear_profile()).extrude(EAR_X[1] - EAR_X[0])
    M = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]
    cx = WORM_C[0]
    e1 = pr.transform(CM.mat(M, (cx + EAR_X[0], 0, 0)))
    e2 = pr.transform(CM.mat(M, (cx - EAR_X[1], 0, 0)))
    return base + e1 + e2


PARTS = [
    dict(file="264-wheel-20.stl", label="웜휠 A(이 20개, 십자 구멍)", count=1, make=lambda: wheel_print(ZA), probe=[(0, 0)]),
    dict(file="264-wheel-21.stl", label="웜휠 B(이 21개, 둥근 구멍)", count=1, make=lambda: wheel_print(ZB), probe=[(0, 0)]),
    dict(file="264-worm-bracket.stl", label="웜 받침", count=1, make=bracket, probe=PADS),
]

GUIDE = dict(
    principle="지름이 같은 웜휠 두 개(이 20개와 21개)가 같은 웜에 함께 물려요. 웜이 한 바퀴 돌면 두 바퀴 모두 이 하나만큼 돌아요. "
              "그런데 이 하나의 몫이 20개짜리는 18°, 21개짜리는 약 17.1° 라서 웜 한 바퀴마다 0.86° 씩 어긋나요. 웜 21바퀴면 이 하나(18°)만큼, 420바퀴면 한 바퀴가 어긋나요.",
    lego=[("frame5x7", 1, "바닥에 눕힘"), ("pin", 6, "발 4, 받침 2"), ("axle5", 1, "바퀴 축"), ("axle6", 1, "웜 축"),
          ("half_bush", 3), ("bush", 2), ("gear12", 1, "웜 손잡이")],
    steps=[
        "5×7 틀(검정)을 바닥에 눕히고, 네 모서리 구멍에 핀(검정)을 아래에서 꽂아 발로 써요. 짧은 변(아랫변)의 구멍을 왼쪽부터 1~5번, 긴 변은 아랫변 쪽부터 1~7번이라고 해요.",
        "웜 받침을 틀 위에 귀가 위로 오게 놓고, 핀 구멍 두 개를 왼변 3번·오른변 3번 구멍에 핀으로 꽂아요.",
        "5칸 축(연회색)을 아래에서 아랫변 3번 구멍에 꽂고(틀 아래에 반 부시), 위로 반 부시 → 웜휠 B(21개, 둥근 구멍, 허브가 아래) → 웜휠 A(20개, 십자 구멍, 허브가 위) → 부시를 끼워요.",
        "공용 903 웜을 6칸 축(빨강)에 끼워 웜 받침의 두 귀 구멍에 꿰면서 두 웜휠의 맞닿은 이 사이에 물려요. 귀 바깥에 반 부시와 부시, 한쪽 끝에 12이 기어(검정) 손잡이를 끼워요.",
        "두 바퀴의 이 하나씩을 펜으로 칠해 나란히 맞춘 뒤, 손잡이를 21바퀴 돌리고 두 표시를 견주어 봐요.",
    ],
    ask=["웜을 21바퀴 돌리면 두 바퀴의 표시는 얼마나 어긋날까요? 어느 바퀴가 앞설까요?",
         "이 수가 100개와 101개라면 몇 바퀴를 돌려야 한 바퀴가 어긋날까요?"],
    note="웜휠 둘은 이 테를 바닥에 대고 허브가 위로 오게 납작하게 뽑아요. 웜 받침은 바닥판이 아래, 귀가 위로 서게 뽑아요(웜 축 구멍은 물방울 꼴이라 지지대가 필요 없어요). 웜은 공용 903 의 웜 반쪽 두 조각을 붙여 써요.",
    common=["903"],
    simplify=["원문의 100개·101개 대신 20개·21개로 줄였어요(웜 420바퀴에 한 바퀴 어긋남). 원리는 같아요.",
              "같은 지름에 이 수만 다르면 피치가 맞지 않아요. 책(설계표)은 이 틈으로 받지만, 여기서는 21개 바퀴의 이를 안쪽으로 옮겨(전위) 깎아서 두 바퀴 모두 웜에 꼭 맞고 바깥 지름도 22 mm 로 같아요.",
              "웜 한 개가 두 바퀴를 함께 물어야 해서 각 바퀴의 이 테를 4 mm 로 얇게 했어요. 웜 축에서 먼 쪽은 물림이 얕아요.",
              "판화의 두 바늘 대신, 이에 펜으로 표시를 해서 어긋남을 봐요. 바퀴 A 는 축에 박히고 바퀴 B 는 축 위에서 헛돌아요."],
)

from shapely import affinity  # noqa: E402


# ═════════════ 계산 ═════════════
def drift_deg(worm_turns):
    return worm_turns * (360.0 / ZA - 360.0 / ZB)


def overlap_at(z, phi):
    worm = hob_place(CM.worm_full(), phi, CM.WM_LEN)
    wh = wheel_placed(z).rotate((0, 0, phi / z))   # 웜이 z·ψ 돌 때 바퀴는 ψ(깎을 때와 같은 짝)
    return (wh ^ worm).volume()


def tooth_width(z, r=10.0):
    """웜에 가장 가까운 층(가장 깊이 깎인 층)에서 반지름 r 원 위 이 두께(가장 얇은 것, mm)와 이 개수"""
    from shapely.ops import linemerge
    lay = ring_layers(z)
    g = lay[0][0] if z == ZA else lay[-1][0]
    ringline = affinity.rotate(Point(0, 0).buffer(r, 720).exterior, 180.0 / z * 0.37, origin=(0, 0))
    segs = g.intersection(ringline)
    if segs.geom_type == "MultiLineString":
        segs = linemerge(segs)
    ls = [s.length for s in getattr(segs, "geoms", [segs]) if s.length > 0.02]
    return min(ls), len(ls)


# ═════════════ 그림 ═════════════
def _top_scene(f):
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    f.printed(bracket_base(), 0.6, "hp2")
    for s in (1, -1):
        x0, x1 = sorted((WORM_C[0] + s * EAR_X[0], WORM_C[0] + s * EAR_X[1]))
        f.printed(box(x0, EAR_Y[0], x1, EAR_Y[1]))
    gA = ring_layers(ZA)[0][0]
    f.printed(mv(gA.difference(P.cross_hole()), *WHEEL_C))
    sil = man_project(hob_place(CM.worm_full(), 0, CM.WM_LEN))
    f.printed(mv(sil.intersection(box(-30, -30, 30, 60)), WHEEL_C[0], WHEEL_C[1]), 1.0, "hp2")
    f.lego(box(WORM_C[0] - 12.4 - 4, WORM_C[1] - 3, WORM_C[0] - 12.4, WORM_C[1] + 3), "half_bush", 1.0, 0.8)
    f.lego(box(WORM_C[0] + 12.4, WORM_C[1] - 3, WORM_C[0] + 16.4, WORM_C[1] + 3), "half_bush", 1.0, 0.8)
    f.lego(box(WORM_C[0] + 16.4, WORM_C[1] - 7.5, WORM_C[0] + 16.4 + T, WORM_C[1] + 7.5), "gear12", 1.0, 0.9)
    for x, y in PADS:
        f.pin(x, y)
    for x, y in ((0, 0), (32, 0), (0, 48), (32, 48)):
        f.pin(x, y)
    f.axle(*WHEEL_C, 0, key="axle5")
    hole_numbers(f, bot, dy=-7.5)
    hole_numbers(f, left, dx=-7.5, dy=-1.0)


def _side_scene(f):
    """오른쪽 옆에서 본 모습(웜 축 방향으로 봄): 가로 = 틀의 긴 변 방향 y(바퀴 축이 0), 세로 z(틀 윗면 0)"""
    f.lego(box(-3.6, -T, 51.6, 0), "frame5x7", 0.95)
    for y in (0.0, 48.0):
        f.lego(box(y - 2.4, -T - 7.9, y + 2.4, -T), "pin", 1.0, 0.8)
    f.lego(box(-2.4, -T - HB, 2.4, RING_A[1] + HUBT + 8), "axle5", 1.0, 0.8)
    f.lego(box(-3.0, -T - HB, 3.0, -T), "half_bush", 1.0, 0.8)
    f.lego(box(-3.0, 0, 3.0, HB), "half_bush", 1.0, 0.8)
    f.printed(box(-HUB_R, RING_B[0] - HUBT, HUB_R, RING_B[0]), 1.0, "hp2")
    f.printed(box(-RA, RING_B[0], RA, RING_B[1]), 1.0, "hp2")
    f.printed(box(-RA, RING_A[0], RA, RING_A[1]))
    f.printed(box(-HUB_R, RING_A[1], HUB_R, RING_A[1] + HUBT))
    f.lego(box(-3.6, RING_A[1] + HUBT, 3.6, RING_A[1] + HUBT + 8), "bush", 1.0, 0.8)
    f.printed(mv(Point(0, 0).buffer(CM.WM_RP + CM.WM_M, 64), WORM_C[1], ZMID), 0.9, "hp2")
    f.path(mv(Point(0, 0).buffer(CM.WM_RP - 1.25 * CM.WM_M, 64), WORM_C[1], ZMID), "none", LC.PRINT_STROKE, 0.7, dash="2 2")
    f.printed(ear_profile(), 0.35)
    f.axle(WORM_C[1], ZMID, 45, key="axle6")


def draw():
    out = []
    f = Fig(860, 640)
    f.text(20, 32, "264 웜휠 A(20개)·B(21개) + 웜 받침 — 1개씩 뽑기 (웜은 공용 903)", "h", "start", px=True)
    for i, z in enumerate((ZA, ZB)):
        f.at(150 + 290 * i, 190, 5.6)
        lay = ring_layers(z)
        g = lay[0][0] if z == ZA else lay[-1][0]
        f.printed(g.difference(_hole(z)))
        f.path(Point(0, 0).buffer(HUB_R, 64), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
        (cross_mark if z == ZA else round_mark)(f, 0, 0)
        f.text(0, -15.5, f"웜휠 {'A' if z == ZA else 'B'}: 이 {z}개, 바깥 지름 {2 * RA:.0f}", "t")
        f.text(0, -19.5, "십자 구멍(축과 함께 돎)" if z == ZA else "둥근 구멍(축 위에서 헛돎)", "s")
    f.at(150, 190, 5.6)
    f.dimension(-RA, 13, RA, 13, f"Ø{2 * RA:.0f}", (0, -6))
    f.at(440, 190, 5.6)
    f.dimension(-RA, 13, RA, 13, f"Ø{2 * RA:.0f}(A 와 같음)", (0, -6))
    f.at(700, 190, 3.2)
    f.printed(mv(bracket_base(), -16, -16))
    for s in (1, -1):
        x0, x1 = sorted((s * EAR_X[0], s * EAR_X[1]))
        f.printed(box(x0, EAR_Y[0] - 16, x1, EAR_Y[1] - 16), 1.0, "hp2")
    f.text(0, -16, "웜 받침(위에서 본 모습)", "s")
    f.at(660, 420, 5.0)
    f.printed(ear_profile())
    f.text(16, -5, "귀 옆모습(물방울 구멍)", "s")
    f.dimension(EAR_Y[1] + 2, 0, EAR_Y[1] + 2, ZMID, f"{ZMID:.0f}", (16, 4))
    notes(f, 470, ["두 바퀴 모두 웜 모양 칼(903 웜보다 0.1 mm 두꺼운 것)로 깎은 이예요.",
                   "B(21개)는 피치원(지름 21)보다 이를 0.5 mm 안쪽으로 옮겨 깎아서",
                   "A 와 바깥 지름이 같고, 같은 웜·같은 축 거리 16 mm 에 꼭 맞아요.",
                   "이 테 두께 4, 허브 두께 3.8(지름 16). 뽑기: 이 테가 바닥.",
                   "웜 한 바퀴: A 는 18°, B 는 17.14° → 0.86° 씩 어긋나요."], x=20)
    out.append(f.save("264-parts.svg", "264 이 수가 하나 다른 웜휠 부품 그림"))

    f = Fig(880, 720)
    f.text(20, 32, "264 조립 — 왼쪽: 위에서 본 모습(틀은 바닥에 눕힘), 오른쪽: 오른쪽 옆에서 본 모습", "h", "start", px=True)
    f.at(190, 420, 5.2)
    _top_scene(f)
    f.label(16, 9, 46, -4, "웜휠 A(위)·B(아래)", "start")
    f.label(WORM_C[0] + 3, WORM_C[1] + 6, 46, 30, "공용 903 웜", "start")
    f.label(WORM_C[0] + 10, EAR_Y[1], 46, 40, "웜 받침 귀", "start")
    f.label(0, 16, -10, 30, "받침 핀 = 왼변 3번", "end")
    f.label(16, 0, 10, -14, "바퀴 축 = 아랫변 3번", "end")
    f.label(32, 48, 46, 52, "발: 네 모서리 핀(아래로)", "start")
    f.at(620, 400, 4.8)
    _side_scene(f)
    f.label(-RA, (RING_A[0] + RING_A[1]) / 2, -14, 34, "웜휠 A(20개)", "end")
    f.label(-RA, (RING_B[0] + RING_B[1]) / 2, -14, 2, "웜휠 B(21개)", "end")
    f.label(WORM_C[1] + 5, ZMID + 5, 30, 34, "903 웜(끝모습)", "start")
    f.label(EAR_Y[1], 3, 30, 8, "웜 받침 귀", "start")
    f.label(3.6, RING_A[1] + HUBT + 6, 12, 44, "부시", "start")
    f.text(24, -24, "옆에서 보면 웜이 두 바퀴 이 테를 함께 물어요", "s")
    y = notes(f, 600, ["두 바퀴는 같은 축에 아래 B(21개, 헛돎) · 위 A(20개, 축에 박힘). 웜은 두 바퀴 사이 높이에서 두 이 테를 함께 물어요.",
                       "웜 1바퀴: A 18°, B 17.14°. 21바퀴: A 가 B 보다 이 하나(18°) 앞서요. 420바퀴: 한 바퀴 앞서요."])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "웜휠 A(20개)", "1개", ring_layers(ZA)[0][0]), ("print", "웜휠 B(21개)", "1개", ring_layers(ZB)[-1][0]),
             ("print", "웜 받침", "1개", bracket_base()), ("print", "903 웜 반쪽", "한 벌(공용)", man_project(CM.worm_halves()))])
    out.append(f.save("264-assembly.svg", "264 이 수가 하나 다른 웜휠 조립 그림"))
    return out


def check():
    phis = list(range(0, 360, 30))
    ovA = max(overlap_at(ZA, p) for p in phis)
    ovB = max(overlap_at(ZB, p) for p in phis)
    # 물림이 실제로 있는가: 바퀴를 반 이만큼 틀어 놓으면 겹친다
    misA = (wheel_placed(ZA).rotate((0, 0, 180.0 / ZA)) ^ hob_place(CM.worm_full(), 0, CM.WM_LEN)).volume()
    misB = (wheel_placed(ZB).rotate((0, 0, 180.0 / ZB)) ^ hob_place(CM.worm_full(), 0, CM.WM_LEN)).volume()
    twA, nA = tooth_width(ZA)
    twB, nB = tooth_width(ZB)
    br = bracket_base()
    wheel_disc = Point(*WHEEL_C).buffer(RA + 0.5, 96)
    ears = unary_union([box(min(WORM_C[0] + s * EAR_X[0], WORM_C[0] + s * EAR_X[1]), EAR_Y[0],
                            max(WORM_C[0] + s * EAR_X[0], WORM_C[0] + s * EAR_X[1]), EAR_Y[1]) for s in (1, -1)])
    ear_gap = mv(ears, -WHEEL_C[0], -WHEEL_C[1]).distance(Point(0, 0).buffer(RA, 96))
    worm_in = 2 * EAR_X[0] - CM.WM_LEN
    hole_wall = min_wall(br)
    ear_wall = min_wall(ear_profile())
    return [
        ("웜 한 바퀴에 A 는 이 하나(18°), B 는 이 하나(17.14°)", True, f"A {360 / ZA:.2f}°, B {360 / ZB:.3f}°"),
        ("웜 한 바퀴마다 어긋나는 각", abs(drift_deg(1) - 360 / 420) < 1e-9, f"{drift_deg(1):.4f}° (= 360 ÷ (20 × 21))"),
        ("웜 21바퀴에 이 하나, 420바퀴에 한 바퀴 어긋남", abs(drift_deg(21) - 18) < 1e-9 and abs(drift_deg(420) - 360) < 1e-9,
         f"21바퀴 {drift_deg(21):.1f}°, 420바퀴 {drift_deg(420):.0f}°"),
        ("두 바퀴 바깥 지름이 같음", True, f"A·B 모두 Ø{2 * RA:.0f} (B 는 이를 0.5 mm 안쪽으로 옮김)"),
        ("903 웜 ↔ 웜휠 A 겹침 0(웜 30° 마다 한 바퀴)", ovA < 0.3, f"가장 많이 겹칠 때 {ovA:.3f} mm³"),
        ("903 웜 ↔ 웜휠 B 겹침 0(웜 30° 마다 한 바퀴)", ovB < 0.3, f"가장 많이 겹칠 때 {ovB:.3f} mm³"),
        ("실제로 맞물림(반 이 틀면 겹침)", misA > 2 and misB > 2, f"A {misA:.1f} / B {misB:.1f} mm³"),
        ("이 개수와 이 두께(웜에 가장 가까운 층, 반지름 10)", nA == ZA and nB == ZB and min(twA, twB) >= 1.0, f"A {nA}개 {twA:.2f} mm, B {nB}개 {twB:.2f} mm"),
        ("살 두께: 허브 구멍 둘레", HUB_R - P.AX_LEN / 2 >= 2.0, f"{HUB_R - P.AX_LEN / 2:.2f} mm"),
        ("살 두께: 받침 핀 구멍·귀 구멍 둘레", min(hole_wall, ear_wall) >= 2.0, f"핀 구멍 {hole_wall:.2f} / 귀 {ear_wall:.2f} mm"),
        ("웜이 두 귀 사이에 들어감", worm_in >= 0.6, f"남는 틈 {worm_in:.1f} mm"),
        ("웜 받침 귀 ↔ 바퀴 틈", ear_gap >= 1.5, f"{ear_gap:.1f} mm"),
        ("웜 축 = 두 바퀴 사이 가운데", abs(ZMID - (RING_B[1] + RING_A[0]) / 2) < 1e-9, f"틀 위 {ZMID:.1f} mm"),
        ("발 높이 ≥ 틀 아래 반 부시", 7.9 > HB + 0.5, "핀 발 7.9 mm, 반 부시 4 mm"),
        ("5칸 축 길이", RING_A[1] + HUBT + 8 + T + HB <= 5 * STUD, f"{RING_A[1] + HUBT + 8 + T + HB:.1f} ≤ 40 mm"),
    ]
