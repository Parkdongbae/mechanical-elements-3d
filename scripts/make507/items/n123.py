# 123 크랭크 대용 이중 랙 — 세로로 오르내리는 이중 랙이 반쪽만 이가 난 부채꼴 둘을 번갈아 돌리고, 부채꼴 축의 평기어 둘이
# 가운데 기어를 한 방향으로 계속 돌린다(랙 내려갈 때 왼쪽 부채꼴, 올라갈 때 오른쪽 부채꼴이 물림).
# 설계표: docs/mm507-sheets/123.md (부채꼴 32 꼴 가운데 이 12개 = 135°, 평기어 : 가운데 기어 1 : 1, 직선 구간 반각 83°,
# 사점 구간 14°, 랙 멈춤쇠 둘 + 가운데 기어의 걸림쇠). 여기서는 부채꼴 모듈 1.25(피치 반지름 20), 축 사이 32(4칸).
# 앞에서 보류된 까닭: 랙이 방향을 바꾸는 사점 구간에는 어느 부채꼴도 랙에 물리지 않아 랙을 밀어도 기어를 돌리는 힘이 0.
# → 크랭크를 대신하는 기구이니 크랭크처럼 관성 바퀴로 넘긴다: 상자의 큰 바퀴 Ø88(159번과 같은 어림)을 왼쪽 부채꼴 축 뒤에 단다.
#   검사에서 「손으로 1초에 한 바퀴쯤 돌 때 기어열의 운동 에너지 > 사점 구간 마찰 일(어림)」을 큰 바퀴가 있을 때·없을 때 견준다.
# 본보기: n114.py(결손 피니언과 이중 랙).
#
# 틀 구멍(holes.py): 세운 11×15 틀 왼변·오른변 13번(홀수)은 틀 면을 곧게 꿰뚫는 구멍이라 11칸 빔을 핀으로 달 수 있다.
# 2026-12-10 3D 로 옮기며 고친 것: 세운 틀 하나가 두께 8 mm 아랫변으로만 서서 넘어지므로, 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에
#   핀을 아래로 꽂아 7칸 빔 두 개를 앞뒤로 눕혀 발로 단다(n119 와 같은 방법). 그래서 책상 면이 발 빔 아랫면으로 내려간다.
# 조립 자리(3D): x 오른쪽, y 뒤(앞 = −y), z 위(가운데 축 = (0, ·, 0), 위 그림의 세로 = z).
#   층(뒤 → 앞): 큰 바퀴 y 10~24 → 틀 0~8(2칸 빔·오른쪽 부시) → 11칸 빔 −8~0 → 평기어·가운데 기어 −15.8~−8
#   → 반 부시·걸림쇠·멈춤쇠 −19.8~−15.8 → 부채꼴·랙 −27.6~−19.8, 안내 블록 판 −29.6~−27.6 → 부시.
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as SD
from draw import *  # noqa: F401,F403

NO = 123
NAME = "크랭크 대용 이중 랙"

MS, ZS, NK = 1.25, 32, 12          # 부채꼴 모듈·온 바퀴 잇수·남긴 이
R = MS * ZS / 2                    # 부채꼴 피치 반지름 20
HALF = 360.0 / ZS * NK / 2         # 이 난 호의 반각 67.5°
D = 4 * STUD                       # 가운데 축 ~ 부채꼴 축 32
XP = D - R                         # 랙 피치선 ±12
PR = math.pi * MS                  # 랙 이 간격 3.93
R_ADD, R_DED, R_BL = MS, 1.25 * MS, 0.30
NR = 13                            # 랙 한쪽 이(가운데 y=0 에 이 하나)
MG, ZG = 1.6, 20                   # 평기어·가운데 기어(1 : 1, 축 사이 32)
GBL = 0.15
A_LIN, G_DEAD = math.radians(83.0), math.radians(14.0)   # 직선 구간 반각, 사점 구간
HUB = 6.0
# 걸림쇠(가운데 기어 앞면의 굽은 띠)와 멈춤쇠(랙 뒷면의 마름모)
C_R0, C_R1, C_SPAN = 5.5, 8.5, 70.0
S_HALF, S_GAP = 2.2, 0.4
L_DEAD = R * (A_LIN + G_DEAD / 4)            # 사점에서 랙이 가는 끝(가운데에서) 30.2
Y_STOP = L_DEAD + C_R1 + S_GAP + S_HALF      # 멈춤쇠 가운데 자리(랙 로컬) 41.3
BLK_X, BLK_Y = 4.5, 5.0                      # 안내 블록 반폭·반길이
SLOT_X = BLK_X + 0.15
SLOT_Y = L_DEAD + BLK_Y + 0.5
RACK_BODY = XP - R_DED                       # 랙 몸통 반폭 10.44
Y_BOT, Y_TOP = -(Y_STOP + 5.0), Y_STOP + 20.0
STOP_H = 3.4
AXLE_ROW = 13                                # 가운데 축 = 틀 왼변·오른변 13번 구멍 높이(빔11 을 거기 핀으로)
FRAME_Y0 = -(AXLE_ROW - 1) * STUD            # 틀 아래 구멍 줄
TABLE_Y = FRAME_Y0 - 4.0 - H.THICK           # 책상 면 = 발 빔(7칸 빔, 틀 아랫변 밑에 눕힘) 아랫면
CL, CR = (-D, 0.0), (D, 0.0)


# ── 부품 모양 ─────────────────────────────────────────
@lru_cache(None)
def sector_body():
    """이 12개(로컬 +X 가 이 난 호의 한가운데 = 이골). 곧은 변 둘이 호 끝에서 허브에 닿는 부채꼴"""
    g = rot(CM.involute_gear(ZS, MS), 360.0 / ZS / 2, 0, 0)          # 이 가운데가 ±5.625°, ±16.875° …
    wedge = Polygon([(0, 0)] + [(40 * math.cos(math.radians(a)), 40 * math.sin(math.radians(a))) for a in np.linspace(-HALF, HALF, 60)])
    rf = R - 1.25 * MS + 0.2
    arc = [(rf * math.cos(math.radians(a)), rf * math.sin(math.radians(a))) for a in np.linspace(-HALF - 2, HALF + 2, 80)]
    body = MultiPolygon([Point(0, 0).buffer(HUB, 64), Polygon([(0, 0)] + arc)]).convex_hull
    return unary_union([body, g.intersection(wedge)]).buffer(0)


def sector_plan():
    return sector_body().difference(P.cross_hole())


@lru_cache(None)
def spur_body():
    return CM.involute_gear(ZG, MG, s=math.pi * MG / 2 - GBL)


def spur_plan():
    return spur_body().difference(P.cross_hole())


def catch_shape():
    """걸림쇠(로컬 각 0 이 띠의 가운데, 끝 둥글게)"""
    a = np.radians(np.linspace(-C_SPAN / 2, C_SPAN / 2, 40))
    rm = (C_R0 + C_R1) / 2
    return LineString([(rm * math.cos(t), rm * math.sin(t)) for t in a]).buffer((C_R1 - C_R0) / 2, 16)


def centre_plan():
    return spur_body().difference(P.round_hole())


def _rack_teeth():
    ta = math.tan(math.radians(20))
    s = PR / 2 - R_BL
    out = []
    for side in (-1, 1):
        for k in range(-(NR // 2), NR // 2 + 1):
            y = k * PR
            hw_tip = s / 2 - R_ADD * ta
            hw_root = s / 2 + (R_DED + 0.6) * ta
            xt, xr = XP + R_ADD, RACK_BODY - 0.6
            out.append(Polygon([(side * xr, y - hw_root), (side * xt, y - hw_tip), (side * xt, y + hw_tip), (side * xr, y + hw_root)]))
    return unary_union(out)


@lru_cache(None)
def rack_body():
    """이중 랙(로컬: 가운데 축이 원점일 때 lift = 0). 가운데 긴 홈에 안내 블록이 끼고, 위 끝은 손잡이(구멍)"""
    body = box(-RACK_BODY, Y_BOT, RACK_BODY, Y_TOP).buffer(1.0, 8).buffer(-1.0, 8)
    slot = box(-SLOT_X, -SLOT_Y, SLOT_X, SLOT_Y)
    grip = Point(0, Y_TOP - 8.0).buffer(4.0, 48)
    return body.union(_rack_teeth()).difference(slot).difference(grip).buffer(0)


def stops():
    d = Polygon([(0, -S_HALF), (S_HALF, 0), (0, S_HALF), (-S_HALF, 0)])
    return unary_union([mv(d, 0, Y_STOP), mv(d, 0, -Y_STOP)])


def block_plans():
    insert = box(-BLK_X, -BLK_Y, BLK_X, BLK_Y).difference(P.cross_hole())
    flange = box(-7.5, -7.5, 7.5, 7.5).buffer(1.5, 8).buffer(-1.5, 8).difference(P.cross_hole())
    return insert, flange


PARTS = [
    dict(file="123-double-rack.stl", label="이중 랙(멈춤쇠 2개)", count=1,
         make=lambda: CM.layers([(rack_body(), 0, T), (stops(), T - 0.01, T + STOP_H)]), probe=[(0, 0)]),
    dict(file="123-sector.stl", label="이 부채꼴(이 12개)", count=2, make=lambda: CM.layers([(sector_plan(), 0, T)]), probe=None),
    dict(file="123-spur.stl", label="평기어 20이", count=2, make=lambda: CM.layers([(spur_plan(), 0, T)]), probe=None),
    dict(file="123-centre-gear.stl", label="가운데 기어 20이 + 걸림쇠", count=1,
         make=lambda: CM.layers([(centre_plan(), 0, T), (catch_shape(), T - 0.01, T + 3.6)]), probe=None),
    dict(file="123-guide-block.stl", label="안내 블록", count=1,
         make=lambda: CM.layers([(block_plans()[1], 0, 2.0), (block_plans()[0], 1.99, 2.0 + T)]), probe=None),
]


# ── 움직임(설계표의 닫힌 식) ─────────────────────────────
def lift(psi):
    """부채꼴 누적각 psi(라디안, 부채꼴은 시계로 psi 만큼) → 랙 위치(+ 위)"""
    p = (psi + math.pi / 2) % (2 * math.pi) - math.pi / 2     # −90° ~ 270°
    if abs(p) <= A_LIN:                                        # 왼쪽 부채꼴이 물림: 내려감
        return -R * p
    if A_LIN < p < A_LIN + G_DEAD:                             # 아래 사점: 고르게 늦췄다가 되돌아섬
        t = p - A_LIN
        return -R * (A_LIN + t - t * t / G_DEAD)
    if p <= math.pi + A_LIN and p > 0:                         # 오른쪽 부채꼴이 물림: 올라감
        return R * (p - math.pi)
    t = (p - math.pi - A_LIN) if p > 0 else (p + math.pi - A_LIN)   # 위 사점
    return R * (A_LIN + t - t * t / G_DEAD)


def scene(psi_deg, dl=0.0):
    """(왼쪽 부채꼴, 오른쪽 부채꼴, 랙) 세상 자리"""
    sL = mv(rot(sector_body(), -psi_deg, 0, 0), *CL)
    sR = mv(rot(sector_body(), -psi_deg, 0, 0), *CR)
    rk = mv(rack_body(), 0, lift(math.radians(psi_deg)) + dl)
    return sL, sR, rk


def gears(psi_deg):
    gL = mv(rot(spur_body(), -psi_deg, 0, 0), *CL)
    gR = mv(rot(spur_body(), -psi_deg, 0, 0), *CR)
    gC = rot(spur_body(), psi_deg + 9.0, 0, 0)
    return gL, gC, gR


def catch_at(psi_deg):
    return rot(catch_shape(), psi_deg, 0, 0)


def stops_at(psi_deg):
    return mv(stops(), 0, lift(math.radians(psi_deg)))


def _second_moment(g):
    """평면 모양의 극 2차 모멘트 ∫ r² dA (mm⁴)"""
    tot = 0.0
    for p in polys(g):
        for ring, sg in [(p.exterior, 1)] + [(i, -1) for i in p.interiors]:
            xs, ys = np.array(ring.xy)
            x0, y0, x1, y1 = xs[:-1], ys[:-1], xs[1:], ys[1:]
            cr = x0 * y1 - x1 * y0
            ix = np.sum(cr * (y0 * y0 + y0 * y1 + y1 * y1)) / 12
            iy = np.sum(cr * (x0 * x0 + x0 * x1 + x1 * x1)) / 12
            tot += sg * abs(ix + iy)
    return tot


RHO = 1.24e-3          # 출력 플라스틱 g/mm³(속을 꽉 채웠을 때 — 많게 어림)
WHEEL_M, WHEEL_K = 25.0, 33.0     # 큰 바퀴 Ø88 무게 g, 회전 반지름 mm(159번과 같은 어림)
FRICTION = 0.5e-3      # 기어열을 돌리는 데 드는 마찰 토크 N·m(축 세 개·맞물림 둘·랙 비빔, 어림)


def inertia():
    """(기어열만, 큰 바퀴) 관성 kg·m²"""
    I = 2 * _second_moment(sector_plan()) + 2 * _second_moment(spur_plan()) + _second_moment(centre_plan())
    I = I * T * RHO * 1e-3 * 1e-6          # g·mm² → kg·m²
    return I, WHEEL_M * WHEEL_K ** 2 * 1e-9


GUIDE = dict(
    principle="랙을 아래로 밀면 왼쪽 부채꼴, 위로 당기면 오른쪽 부채꼴이 랙에 물려요. 두 부채꼴은 이가 반쪽에만 있고 같은 쪽을 보며, 뒤의 평기어 둘이 "
              "같은 가운데 기어에 물려 늘 함께 시계로 돌아요. 그래서 랙이 오르내려도 가운데 기어는 한쪽(반시계)으로만 계속 돌아요. 랙이 방향을 바꾸는 "
              "잠깐 동안은 어느 부채꼴도 물리지 않아 미는 힘이 0 이 돼요(사점). 크랭크처럼 큰 바퀴의 관성으로 그 순간을 넘기고, 랙의 멈춤쇠가 가운데 기어의 "
              "걸림쇠에 얹혀 랙이 너무 멀리 가지 않게 받아요.",
    lego=[("frame11x15", 1, "뒤판(세움)"), ("beam7", 2, "발(틀 밑에 앞뒤로)"), ("beam11", 1, "축 받침(가로)"), ("beam2", 1, "가운데 축 고정"),
          ("pin", 5, "발 2, 빔 2, 2칸 빔 1"), ("axle8", 1, "왼쪽 축"), ("axle6", 2, "가운데·오른쪽 축"), ("bush", 4), ("half_bush", 2, "띄우개"),
          ("wheel_big", 1, "관성 바퀴")],
    steps=[
        "11×15 틀(하늘색)을 세로로 세워요. 아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변 구멍은 아래부터 1~15번이에요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고 "
        "7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 가운데 구멍을 끼워 발로 써요. "
        "11칸 빔(자홍)을 틀 앞에 가로로 대고 빔 1번·11번 구멍을 왼변·오른변 13번 구멍에 핀(검정)으로 달아요. 빔 구멍은 왼쪽부터 1~11번이에요.",
        "가운데 축: 6칸 축(빨강)을 2칸 빔(하늘색)의 십자 구멍에 꽂고, 2칸 빔의 둥근 구멍을 뒤에서 핀으로 11칸 빔 7번 구멍에 달면서 축을 빔 6번 구멍에 꿰어요(축이 돌지 않아요). "
        "앞에 가운데 기어(걸림쇠가 앞), 이중 랙(멈춤쇠가 뒤, 손잡이가 위)의 긴 홈에 안내 블록(넓은 판이 앞)을 끼우고 부시로 막아요.",
        "왼쪽 축: 8칸 축(검정)에 뒤에서 큰 바퀴 → 빔 2번 → 평기어 → 반 부시 → 이 부채꼴 → 부시. 오른쪽 축: 6칸 축에 부시 → 빔 10번 → 평기어 → 반 부시 → 이 부채꼴 → 부시.",
        "랙을 가운데(멈춤쇠가 걸림쇠에서 먼 자리)에 두고, 두 부채꼴의 이 난 쪽이 모두 오른쪽(3시)을 보게 맞춰 끼워요. 왼쪽 부채꼴이 랙 왼쪽 이와 물려요.",
        "한 손으로 틀을 눌러 잡고 손잡이로 랙을 1초에 한 번쯤 아래위로 왕복시켜요. 큰 바퀴가 계속 한쪽으로 도는지, 랙이 끝에서 걸림쇠에 얹혔다 돌아오는지 봐요.",
    ],
    ask=["랙이 내려갈 때와 올라갈 때 각각 어느 부채꼴이 랙에 물리나요? 왜 가운데 기어는 거꾸로 돌지 않을까요?",
         "큰 바퀴를 빼고 랙을 천천히 움직이면 어디에서 멈추나요? 크랭크의 사점과 견주어 봐요."],
    note="부채꼴·평기어·가운데 기어는 넓은 면을 바닥에, 가운데 기어는 걸림쇠가 위로 오게 뽑아요. 랙은 멈춤쇠가 위로 오게(앞면이 바닥), 안내 블록은 넓은 판이 바닥이에요. 모두 지지대 없음.",
    common=[],
    simplify=["설계표처럼 평기어 : 가운데 기어를 1 : 1(20이 : 20이), 부채꼴 이를 12개(135°)로 했어요(판화는 3 : 4, 이 약 15개).",
              "책에는 관성 바퀴가 없어요. 랙이 방향을 바꾸는 사점에서는 랙을 밀어도 기어를 돌리는 힘이 0 이라, 크랭크처럼 왼쪽 부채꼴 축 뒤에 상자의 큰 바퀴(Ø88)를 달아 넘겨요.",
              "책의 고정 축 대신 부채꼴 축이 평기어·부채꼴과 함께 돌고, 가운데 축은 2칸 빔으로 붙들어 돌지 않게 했어요. 가운데 기어는 그 축 위에서 헛돌아요.",
              "랙 가운데의 긴 홈과 안내 블록, 위 끝 손잡이 구멍은 책에 없어요(랙이 세로로만 가게). 판화의 랙 양 끝 턱과 둥근 자루는 없앴어요."],
)


# ── 그림 ─────────────────────────────────────────────
def _scene(f, psi, title):
    fr, bot, left, right, top = frame(11, 15, -40, FRAME_Y0)
    f.lego(fr, "frame11x15", 0.3, 0.9, dash="4 2")
    for x in FOOT_X:
        f.lego(box(x - 3.6, TABLE_Y, x + 3.6, TABLE_Y + H.THICK), "beam7", 0.6, 0.9)
    f.lego(Point(*CL).buffer(44, 96).difference(Point(*CL).buffer(30, 96)), "wheel_big", 0.18, 0.7, dash="4 3")
    g, pts = beam(11, -40, 0)
    f.lego(g, "beam11", 0.45, 0.9, dash="4 2")
    gL, gC, gR = gears(psi)
    for gg in (gL, gR):
        f.printed(gg, 0.25, "hp2", 0.8, dash="3 2")
    f.printed(gC.difference(P.round_hole()), 0.35, "hp2", 0.8, dash="3 2")
    f.printed(catch_at(psi), 0.6, "hp", 1.0)
    f.path(stops_at(psi), "#ffffff", LC.PRINT_STROKE, 1.2, 0.9, dash="2 2")
    sL, sR, rk = scene(psi)
    f.printed(rk, 0.92)
    f.printed(box(-BLK_X, -BLK_Y, BLK_X, BLK_Y), 1.0, "hp2")
    f.printed(sL.difference(P.cross_hole(*CL)), 0.95, "hp2")
    f.printed(sR.difference(P.cross_hole(*CR)), 0.95, "hp2")
    f.axle(*CL, -psi, key="axle8")
    f.axle(*CR, -psi, key="axle6")
    f.axle(0, 0, 0, key="axle6")
    f.arc_arrow(*CL, 9, 120, 40)
    f.arc_arrow(*CR, 9, 120, 40)
    hole_numbers(f, pts, dy=-8.5)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy - f.s * 58, title, "t", px=True)


def draw():
    out = []
    f = Fig(900, 640)
    f.text(20, 32, "123 크랭크 대용 이중 랙 — 뽑을 부품 5가지(부채꼴·평기어는 2개씩)", "h", "start", px=True)
    f.at(120, 300, 2.4)
    f.printed(rack_body())
    f.path(stops(), "#ffffff", LC.PRINT_STROKE, 1.2, 1.0, dash="2 2")
    f.dimension(-RACK_BODY, Y_BOT - 4, RACK_BODY, Y_BOT - 4, f"{2 * RACK_BODY:.1f}", (0, 15))
    f.dimension(-RACK_BODY - 8, Y_BOT, -RACK_BODY - 8, Y_TOP, f"{Y_TOP - Y_BOT:.0f}", (-16, 4))
    f.label(0, Y_STOP, 30, Y_STOP + 14, "멈춤쇠(뒷면, 높이 3.4)", "start")
    f.label(0, SLOT_Y - 4, 30, SLOT_Y - 20, f"긴 홈 {2 * SLOT_X:.1f}×{2 * SLOT_Y:.0f}", "start")
    f.label(XP + R_ADD, 0, 30, 4, f"이 {NR}개씩(모듈 {MS})", "start")
    f.text(0, Y_TOP + 6, "이중 랙", "t")
    f.at(380, 170, 3.0)
    f.printed(sector_plan())
    cross_mark(f, 0, 0)
    f.path(Point(0, 0).buffer(R, 120).exterior.buffer(0.12), C["red"], "none", 0, 0.5)
    f.text(0, R + 6, "이 부채꼴 ×2 (이 12개, 135°)", "t")
    f.at(600, 170, 3.0)
    f.printed(spur_plan())
    cross_mark(f, 0, 0)
    f.text(0, 22, f"평기어 ×2 ({ZG}이, 모듈 {MG})", "t")
    f.at(380, 420, 3.0)
    f.printed(centre_plan())
    f.printed(catch_shape(), 1.0, "hp2")
    round_mark(f, 0, 0)
    f.text(0, 22, "가운데 기어 + 걸림쇠(위, 높이 3.6)", "t")
    ins, fl = block_plans()
    f.at(600, 420, 3.0)
    f.printed(fl)
    f.printed(ins, 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.text(0, 14, "안내 블록(넓은 판 2 + 끼움 7.8)", "t")
    I_g, I_w = inertia()
    notes(f, 540, [
        f"부채꼴 피치 반지름 {R:.0f}(32 꼴 가운데 12개), 랙 피치선은 가운데에서 ±{XP:.0f}, 부채꼴 축 ~ 가운데 축 {D:.0f}(4칸). 평기어·가운데 기어 {ZG}이 모듈 {MG}(1 : 1).",
        f"걸림쇠: 반지름 {C_R0}~{C_R1}, {C_SPAN:.0f}° 띠. 멈춤쇠: 랙 가운데에서 ±{Y_STOP:.1f}, 마름모 {2 * S_HALF:.1f}.",
        "뽑기: 모두 넓은 면을 바닥에, 돌기(걸림쇠·멈춤쇠·끼움)가 위로. 지지대 없음.",
    ], x=20)
    out.append(f.save("123-parts.svg", "123 크랭크 대용 이중 랙 부품 그림"))

    f = Fig(900, 860)
    f.text(20, 32, "123 조립 — 앞에서 본 모습(뒤판·빔·큰 바퀴는 흐리게, 평기어·가운데 기어는 점선)", "h", "start", px=True)
    f.at(225, 235, 2.5)
    _scene(f, 40.0, "랙이 내려감: 왼쪽 부채꼴이 물림")
    f.label(*CL, -50, 40, "왼쪽 축: 빔 2번(뒤에 큰 바퀴)", "middle")
    f.label(D, -12, 40, -40, "부채꼴 둘 다 시계", "middle")
    f.at(670, 235, 2.5)
    _scene(f, 90.0, "아래 사점: 멈춤쇠가 걸림쇠에 얹힘")
    f.label(0, Y_STOP - L_DEAD - S_HALF, -50, -34, "멈춤쇠 ↔ 걸림쇠(틈 0.4)", "middle")
    f.label(*CR, 50, 40, "오른쪽 축: 빔 10번", "middle")
    I_g, I_w = inertia()
    dz = dead_zone()
    y = notes(f, 515, [
        "층(뒤 → 앞): 큰 바퀴(왼쪽 축) → 11×15 틀(2칸 빔·부시) → 11칸 빔(틀 13번 구멍) → 평기어·가운데 기어 → 반 부시·걸림쇠·멈춤쇠 → 부채꼴·랙·안내 블록 → 부시.",
        f"부채꼴은 시계, 가운데 기어는 반시계로만 돌아요. 랙은 한 바퀴에 한 번 왕복(±{L_DEAD:.0f} mm). 두 부채꼴이 다 빠지는 사점은 한 바퀴에 두 번, 각 {dz:.0f}° 동안이에요.",
        f"큰 바퀴 관성 {I_w * 1e7:.0f} ×10⁻⁷ kg·m² (기어열만은 {I_g * 1e7:.0f}). 1초에 한 바퀴면 사점 마찰 일의 약 {energy_ratio(True):.1f}배 에너지 — 큰 바퀴가 없으면 {energy_ratio(False):.1f}배.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "이중 랙", "1개", rack_body()), ("print", "이 부채꼴", "2개", sector_plan()), ("print", "평기어", "2개", spur_plan()),
             ("print", "가운데 기어", "1개", centre_plan()), ("print", "안내 블록", "1개", block_plans()[1])])
    out.append(f.save("123-assembly.svg", "123 크랭크 대용 이중 랙 조립 그림"))
    return out


# ── 3D 자리(단계 그림·겹침 검사) ─────────────────────────
LT = H.THICK
FRAME = H.Frame("frame11x15", at=(-5 * STUD, LT / 2, FRAME_Y0), i="+x", j="+z")   # 세운 11×15 틀(y 0~8, 구멍 축 y)
FOOT_N = (2, 10)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)    # −32, 32
FOOT_YC = LT / 2
FOOT_Y = (FOOT_YC - 3 * STUD, FOOT_YC + 3 * STUD)                  # 7칸 빔 끝 구멍 y −20 ~ 28(가운데 구멍 = 틀)
FOOT_Z = TABLE_Y + LT / 2                                          # 발 빔 가운데 높이
FOOT_PIN = (TABLE_Y, TABLE_Y + 2 * LT)                             # 발 핀: 발 빔 8 + 틀 아랫변 8
PSI_FIG = 40.0                                                     # 단계 그림 자세(그림의 「랙이 내려감」)
Y_FR = (0.0, LT)
Y_BEAM = (-LT, 0.0)
Y_GEAR = (-LT - T, -LT)                    # 평기어·가운데 기어 −15.8 ~ −8
Y_HB = (Y_GEAR[0] - 4.0, Y_GEAR[0])        # 반 부시 −19.8 ~ −15.8 (걸림쇠·멈춤쇠 층)
Y_SEC = (Y_HB[0] - T, Y_HB[0])             # 부채꼴·랙 −27.6 ~ −19.8
Y_FL = (Y_SEC[0] - 2.0, Y_SEC[0])          # 안내 블록 넓은 판 −29.6 ~ −27.6
Y_BUSH_F = (Y_SEC[0] - LT, Y_SEC[0])       # 부채꼴 앞 부시 −35.6 ~ −27.6
Y_BUSH_C = (Y_FL[0] - LT, Y_FL[0])         # 가운데 축 앞 부시(안내 블록 판 앞) −37.6 ~ −29.6
Y_WHEEL = (Y_FR[1] + 2.0, Y_FR[1] + 2.0 + 14.0)   # 큰 바퀴(틀 뒷면에서 2 mm 띄움) 10 ~ 24
Y_BUSH_R = Y_FR                            # 오른쪽 축의 뒤 부시(틀 두께 층, 빔 뒤)
AX_L = (Y_BUSH_F[0] - 0.4, Y_BUSH_F[0] - 0.4 + 8 * STUD)   # 8칸 축: −36 ~ 28(큰 바퀴 뒤로 4 나옴)
AX_R = (Y_BUSH_F[0] - 0.4, Y_BUSH_F[0] - 0.4 + 6 * STUD)   # 6칸 축: −36 ~ 12
AX_C = (Y_FR[1] - 6 * STUD, Y_FR[1])                     # 6칸 축: −40 ~ 8 (2칸 빔 뒷면까지)
PIN2 = (STUD, 0.0)                         # 2칸 빔 둥근 구멍 ↔ 11칸 빔 7번 구멍(핀)


def _front(m, y_back):
    """뽑은 바닥면이 뒤(y_back), 위로 쌓은 쪽이 앞 — 앞에서 보면 위 그림과 같은 모양(돌림이라 거울이 아님)"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, y_back, 0.0)))


def _back(m, y_front):
    """뽑은 바닥면이 앞(y_front), 위로 쌓은 쪽이 뒤 — 좌우가 뒤집혀 보인다(랙·안내 블록은 좌우 대칭이라 같은 모양)"""
    return m.transform(CM.mat([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], (0.0, y_front, 0.0)))


def rack_at(psi=PSI_FIG):
    """이중 랙: 앞면이 바닥(뽑기), 멈춤쇠가 뒤(걸림쇠 쪽)"""
    m = CM.layers([(rack_body(), 0, T), (stops(), T - 0.01, T + STOP_H)])
    return _back(m.translate((0, lift(math.radians(psi)), 0)), Y_SEC[0])


def sector_at(side, psi=PSI_FIG):
    c = CL if side == "왼" else CR
    return _front(CM.layers([(sector_plan(), 0, T)]).rotate((0, 0, -psi)).translate((*c, 0)), Y_HB[0])


def spur_at(side, psi=PSI_FIG):
    c = CL if side == "왼" else CR
    return _front(CM.layers([(spur_plan(), 0, T)]).rotate((0, 0, -psi)).translate((*c, 0)), Y_GEAR[1])


def centre_at(psi=PSI_FIG):
    """가운데 기어: 걸림쇠가 앞"""
    m = CM.layers([(centre_plan(), 0, T), (catch_shape(), T - 0.01, T + 3.6)])
    return _front(m.rotate((0, 0, psi + 9.0)), Y_GEAR[1])


def block_at():
    """안내 블록: 넓은 판이 앞(바닥), 끼움이 뒤로 랙 긴 홈에"""
    ins, fl = block_plans()
    return _back(CM.layers([(fl, 0, 2.0), (ins, 1.99, 2.0 + T)]), Y_FL[0])


def inserts():
    return [("11칸 빔 왼쪽 핀", ("왼변", 13), "y"), ("11칸 빔 오른쪽 핀", ("오른변", 13), "y"),
            ("발 핀 왼쪽", ("아랫변", FOOT_N[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_N[1]), "z")]


def _beam_x(n, x0, z, y0, y1):
    """가로 빔(구멍 축 y), 1번 구멍 x0"""
    m = SD.box((x0 - 3.6, y0, z - 3.6), (x0 + (n - 1) * STUD + 3.6, y1, z + 3.6))
    for k in range(n):
        m = m - SD.cylinder((x0 + k * STUD, y0 - 1, z), (x0 + k * STUD, y1 + 1, z), 2.45)
    return m


def _foot(x):
    m = SD.box((x - 3.6, FOOT_Y[0] - 3.6, TABLE_Y), (x + 3.6, FOOT_Y[1] + 3.6, TABLE_Y + LT))
    for k in range(7):
        y = FOOT_Y[0] + k * STUD
        m = m - SD.cylinder((x, y, TABLE_Y - 1), (x, y, TABLE_Y + LT + 1), 2.45)
    return m


def _ring(x, y0, y1, r):
    return SD.tube((x, y0, 0), (x, y1, 0), r)


@lru_cache(None)
def solids(psi=PSI_FIG):
    out = [("틀", SD.frame(FRAME)), ("11칸 빔", _beam_x(11, -40.0, 0.0, *Y_BEAM)), ("2칸 빔", _beam_x(2, 0.0, 0.0, *Y_FR)),
           ("2칸 빔 핀", SD.cylinder((PIN2[0], Y_BEAM[0], 0), (PIN2[0], Y_FR[1], 0), 2.4))]
    for x in (-40.0, 40.0):
        out.append((f"빔 핀 x{x:.0f}", SD.cylinder((x, Y_BEAM[0], 0), (x, Y_FR[1], 0), 2.4)))
    for x in FOOT_X:
        out += [(f"발 빔 x{x:.0f}", _foot(x)), (f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0]), (x, FOOT_YC, FOOT_PIN[1]), 2.4))]
    out += [("왼쪽 축", SD.axle((CL[0], AX_L[0], 0), (CL[0], AX_L[1], 0))), ("오른쪽 축", SD.axle((CR[0], AX_R[0], 0), (CR[0], AX_R[1], 0))),
            ("가운데 축", SD.axle((0, AX_C[0], 0), (0, AX_C[1], 0))),
            ("큰 바퀴", _ring(CL[0], *Y_WHEEL, 44.0)),
            ("반 부시 왼쪽", _ring(CL[0], *Y_HB, 3.6)), ("반 부시 오른쪽", _ring(CR[0], *Y_HB, 3.6)),
            ("부시 왼쪽 앞", _ring(CL[0], *Y_BUSH_F, 3.6)), ("부시 오른쪽 앞", _ring(CR[0], *Y_BUSH_F, 3.6)),
            ("부시 오른쪽 뒤", _ring(CR[0], *Y_BUSH_R, 3.6)), ("부시 가운데 앞", _ring(0.0, *Y_BUSH_C, 3.6)),
            ("이중 랙", rack_at(psi)), ("왼쪽 부채꼴", sector_at("왼", psi)), ("오른쪽 부채꼴", sector_at("오른", psi)),
            ("왼쪽 평기어", spur_at("왼", psi)), ("오른쪽 평기어", spur_at("오른", psi)), ("가운데 기어", centre_at(psi)), ("안내 블록", block_at())]
    return out


ALLOWED = {frozenset(p) for p in [("왼쪽 축", "왼쪽 부채꼴"), ("왼쪽 축", "왼쪽 평기어"), ("왼쪽 축", "큰 바퀴"),
                                  ("오른쪽 축", "오른쪽 부채꼴"), ("오른쪽 축", "오른쪽 평기어"), ("가운데 축", "안내 블록"),
                                  ("가운데 축", "2칸 빔")]}     # 축이 제 십자 구멍에 들어감(2칸 빔은 십자 구멍 쪽)


def overlaps():
    sol = solids()
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if frozenset((a, b)) in ALLOWED:
                continue
            v, hit = SD.overlap(ma, mb)
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, n


def check3d():
    bad_ov, worst_ov, nov = overlaps()
    return [
        FRAME.check_row(inserts()),     # 틀 면을 꿰뚫는 핀은 그 구멍에만, 발 핀은 위아래로 뚫린 옆 구멍에만(holes.py)
        ("레고·출력 부품끼리 겹치지 않음(그림 자세)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("축 길이: 왼쪽 8칸·오른쪽 6칸·가운데 6칸", AX_L[1] - AX_L[0] == 8 * STUD and AX_R[1] - AX_R[0] == 6 * STUD and AX_C[1] - AX_C[0] == 6 * STUD
         and AX_L[0] <= Y_BUSH_F[0] and AX_L[1] >= Y_WHEEL[1] and AX_R[1] >= Y_BUSH_R[1] and AX_C[0] <= Y_BUSH_C[0],
         f"왼쪽 y {AX_L[0]:.0f}~{AX_L[1]:.0f}(큰 바퀴 뒷면 {Y_WHEEL[1]:.0f}), 오른쪽 {AX_R[0]:.0f}~{AX_R[1]:.0f}, 가운데 {AX_C[0]:.0f}~{AX_C[1]:.0f}(앞 부시 {Y_BUSH_C[0]:.1f})"),
        ("발: 7칸 빔 둘이 틀 앞뒤로 받침", FOOT_Y[0] - 3.6 <= -20 and FOOT_Y[1] + 3.6 >= Y_WHEEL[1],
         f"발 y {FOOT_Y[0] - 3.6:.1f} ~ {FOOT_Y[1] + 3.6:.1f} (가장 앞 부품 {Y_BUSH_C[0]:.1f}, 큰 바퀴 뒷면 {Y_WHEEL[1]:.0f}), 발 핀 2칸 = 발 빔 8 + 틀 아랫변 8"),
        ("큰 바퀴가 책상에 안 닿음", -44.0 > TABLE_Y + 3, f"바퀴 아래 끝 z −44, 책상 z {TABLE_Y:.0f}"),
    ]


# ── 검사 ─────────────────────────────────────────────
@lru_cache(None)
def sweep(step=0.5):
    """한 주기: [(psi, 왼쪽 겹침, 오른쪽 겹침, 왼쪽 거리, 오른쪽 거리)]"""
    rows = []
    for psi in np.arange(-90.0, 270.0, step):
        sL, sR, rk = scene(psi)
        rows.append((psi, sL.intersection(rk).area, sR.intersection(rk).area, sL.distance(rk), sR.distance(rk)))
    return tuple(rows)


def _free(s, rk, sg, lim=3.0):
    """랙을 sg 쪽(+1 위, −1 아래)으로 얼마나 더 옮겨야 부채꼴에 닿나(mm)"""
    d = 0.0
    while d < lim:
        d += 0.05
        if mv(rk, 0, sg * d).intersection(s).area > 1e-4:
            return d
    return lim


@lru_cache(None)
def grip():
    """랙이 피치 빠르기로 갈 때 부채꼴을 미는 구간: (왼쪽이 마지막으로 밀리는 각, 오른쪽이 처음 밀리는 각).
    밀린다 = 랙이 가는 쪽으로 0.3 mm(맞물림 틈 0.2 + 0.1) 안에 부채꼴 이가 있음"""
    endL = None
    for p in np.arange(60.0, 100.0, 0.5):
        s = mv(rot(sector_body(), -p, 0, 0), *CL)
        if _free(s, mv(rack_body(), 0, -R * math.radians(p)), -1) > 0.3:
            endL = p
            break
    startR = None
    for p in np.arange(120.0, 80.0, -0.5):
        s = mv(rot(sector_body(), -p, 0, 0), *CR)
        if _free(s, mv(rack_body(), 0, R * math.radians(p - 180.0)), 1) > 0.3:
            startR = p
            break
    return endL, startR


def dead_zone():
    """두 부채꼴 어느 쪽도 랙에 밀리지 않는 각(도)"""
    endL, startR = grip()
    return startR - endL


def energy_ratio(with_wheel):
    I_g, I_w = inertia()
    I = I_g + (I_w if with_wheel else 0.0)
    w = 2 * math.pi
    return 0.5 * I * w * w / (FRICTION * math.radians(dead_zone()))


def check():
    rows = sweep()
    ov = max(max(a, b) for _, a, b, _, _ in rows)
    gmin = min(min(da, db) for _, _, _, da, db in rows)
    endL, startR = grip()
    dz = dead_zone()
    # 평기어·가운데 기어
    gov, ggap = 0.0, 9e9
    for psi in np.arange(0, 18.0, 0.25):
        gL, gC, gR = gears(psi)
        gov = max(gov, gL.intersection(gC).area, gR.intersection(gC).area)
        ggap = min(ggap, gL.distance(gC), gR.distance(gC))
    # 걸림쇠 ↔ 멈춤쇠
    cov, cmin = 0.0, 9e9
    for psi in np.arange(-90.0, 270.0, 0.5):
        c, s = catch_at(psi), stops_at(psi)
        cov = max(cov, c.intersection(s).area)
        cmin = min(cmin, c.distance(s))
    g90 = catch_at(90).distance(stops_at(90))
    g270 = catch_at(270).distance(stops_at(270))
    # 사점에서 랙을 더 밀면: 멈춤쇠가 걸림쇠에 막혀 몇 mm 더 갈 수 있나
    more = S_GAP
    # 랙 방향: 왼쪽이 물린 동안 내려감
    down = lift(math.radians(40)) < lift(math.radians(20)) and lift(math.radians(200)) > lift(math.radians(180))
    # 홈 안 블록 여유, 책상 틈
    slot_room = SLOT_Y - BLK_Y - L_DEAD
    low = L_DEAD - Y_BOT
    table_gap = -low - TABLE_Y
    I_g, I_w = inertia()
    e1, e0 = energy_ratio(True), energy_ratio(False)
    w_min = math.sqrt(2 * FRICTION * math.radians(dz) / (I_g + I_w)) / (2 * math.pi)
    w_sec = Point(0, 0).buffer(HUB, 64).exterior.distance(P.cross_hole())
    w_blk = min(BLK_X - P.AX_LEN / 2, BLK_X - P.AX_W / 2)
    w_slot = RACK_BODY - SLOT_X
    plain = box(-RACK_BODY, Y_BOT, RACK_BODY, Y_TOP).difference(box(-SLOT_X, -SLOT_Y, SLOT_X, SLOT_Y)).difference(Point(0, Y_TOP - 8.0).buffer(4.0, 48))
    thin = max(thin_area(plain), thin_area(block_plans()[1]))
    return check3d() + [
        ("한 주기(0.5° 마다) 랙 ↔ 두 부채꼴 겹침 없음", ov < 1e-3, f"겹친 넓이 최대 {ov:.4f} mm², 가장 가까운 거리 {gmin:.2f} mm"),
        ("랙이 내려갈 때 왼쪽, 올라갈 때 오른쪽 부채꼴이 물림(번갈아)", down and endL is not None and startR is not None and endL < 90 < startR,
         f"랙이 내려가며 왼쪽 부채꼴을 미는 것은 부채꼴 각 −{endL:.1f}° ~ {endL:.1f}°, 올라가며 오른쪽을 미는 것은 {startR:.1f}° ~ {360 - startR:.1f}°"),
        ("사점: 어느 부채꼴도 밀리지 않는 각", 4 <= dz <= 30, f"아래 사점 {endL:.1f}° ~ {startR:.1f}° = {dz:.1f}°(위 사점도 같음) — 이때 랙을 밀어도 기어를 돌리는 힘 0"),
        ("관성으로 사점 넘기(1초에 한 바퀴, 어림)", e1 > 2.0 and e0 < e1,
         f"운동 에너지 / 사점 마찰 일: 큰 바퀴 있음 {e1:.1f}배, 없음 {e0:.1f}배 (마찰 토크 {FRICTION * 1e3:.1f} mN·m 어림, 큰 바퀴 {WHEEL_M:.0f} g·회전 반지름 {WHEEL_K:.0f} mm 어림). 사점을 넘는 가장 느린 빠르기 약 {w_min:.2f} 바퀴/초"),
        ("평기어 ↔ 가운데 기어(1 : 1) 겹침 없음", gov < 1e-4, f"{gov:.5f} mm², 틈 {ggap:.2f} mm"),
        ("걸림쇠 ↔ 멈춤쇠: 겹침 없음, 사점에서만 가까움", cov < 1e-4 and g90 < 0.6 and g270 < 0.6,
         f"겹침 {cov:.5f}, 아래 사점 틈 {g90:.2f} / 위 사점 {g270:.2f} mm(랙이 그보다 더 가면 멈춤쇠가 걸림쇠에 얹힘)"),
        ("안내 블록이 긴 홈 안에서만", slot_room >= 0.3, f"랙 행정 ±{L_DEAD:.1f}, 남는 여유 {slot_room:.2f} mm"),
        ("랙 아래 끝 ↔ 책상", table_gap >= 5, f"가장 내려갔을 때 {table_gap:.0f} mm 위"),
        ("살 두께: 부채꼴 허브 / 안내 블록 / 랙 홈 옆", w_sec >= 2 and w_blk >= 2 and w_slot >= 2,
         f"{w_sec:.2f} / {w_blk:.2f} / {w_slot:.2f} mm"),
        ("살 두께(이 빼고 2 mm 보다 얇은 곳)", thin < 0.5, f"{thin:.2f} mm²"),
        ("이끝 두께(부채꼴 / 평기어)", CM.tip_thickness(ZS, MS) >= 0.6 and CM.tip_thickness(ZG, MG, s=math.pi * MG / 2 - GBL) >= 0.6,
         f"{CM.tip_thickness(ZS, MS):.2f} / {CM.tip_thickness(ZG, MG, s=math.pi * MG / 2 - GBL):.2f} mm"),
    ]
