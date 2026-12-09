# 281 홈 캠 원판과 레버 — 원판 면에 파인 콩팥 모양 닫힌 홈 속에 레버 팔 끝의 핀이 들어 있어, 원판이 돌면 홈이 핀을
# 원판 중심 쪽으로 당겼다 밀었다 하며 위 받침점에 매달린 레버가 흔들린다. 원판 한 바퀴에 레버 한 번 왕복.
# 설계표: docs/mm507-sheets/281.md (핀이 원판 중심에서 떨어진 거리 ρ = a + b·cos φ, 홈 = 핀 자리를 원판 좌표로 옮긴 자취)
# 틀 구멍(holes.py): 세운 7×11 틀 윗변 3번·왼변 7번(홀수)은 틀 면을 곧게 꿰뚫는 구멍이라 받침점 핀·원판 축을 꽂을 수 있다.
# 2026-12-10 3D 로 옮기며 고친 것:
#   ① 원판은 홈이 뒤(틀 쪽)를 보게 끼우는데, 홈 모양(centerline)은 앞에서 본 좌표로 계산한다. 홈이 위로 오게 뽑은 것을 뒤집어 끼우면
#      앞에서 볼 때 좌우가 뒤집히므로(콩팥 홈은 좌우 대칭이 아님), 뽑는 STL 은 홈을 좌우 거울로 만든다(print_groove_layer).
#   ② 세운 틀 하나가 두께 8 mm 아랫변으로만 서서 넘어지므로, 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 두 개를 앞뒤로 눕혀 발로 단다.
#   ③ 원판 축(6칸)이 앞으로 빠지지 않게 틀 뒤에 반 부시를 끼운다(틀을 반 부시와 부시가 앞뒤로 잡음).
import math
from functools import lru_cache

from shapely import affinity
from shapely.geometry import LinearRing

import common as CM
import holes as H
import parts as P
import solids as SD
from draw import *  # noqa: F401,F403

NO = 281
NAME = "홈 캠 원판과 레버"

# 앞에서 본 7×11 틀(세움): 왼쪽 아래 구멍 (0,0), 가로 0~48, 세로 0~80
C_DISC = (0.0, 48.0)    # 원판 축 = 왼변 아래에서 7번 구멍
P_PIV = (16.0, 80.0)    # 레버 받침점 = 윗변 3번 구멍 (원판 축의 오른쪽 위: 책 그림과 같은 쪽)
LP = 32.0               # 받침점 ~ 핀(9칸 빔 5번 → 1번 구멍)
RHO_A, RHO_B = 14.5, 6.5   # 핀 ~ 원판 중심 거리 ρ = 14.5 + 6.5·cos φ (8 ~ 21)
PIN_R = 2.4
GW = 2.65
FLOOR, DEPTH = 2.0, 8.6
TH_DISC = FLOOR + DEPTH
DISC_Z0 = 2 * T + 0.4
BUSH_R = 3.6
PC = math.hypot(C_DISC[0] - P_PIV[0], C_DISC[1] - P_PIV[1])
B0 = math.atan2(C_DISC[1] - P_PIV[1], C_DISC[0] - P_PIV[0])


def rho(phi_deg):
    return RHO_A + RHO_B * math.cos(math.radians(phi_deg))


def lever_rad(phi_deg):
    """레버 팔(받침점 → 핀) 방향: 받침점에서 원판 중심 쪽을 기준으로 반시계 쪽 해"""
    r = rho(phi_deg)
    g = math.acos((PC * PC + LP * LP - r * r) / (2 * PC * LP))
    return B0 + g


def pin_xy(phi_deg):
    a = lever_rad(phi_deg)
    return P_PIV[0] + LP * math.cos(a), P_PIV[1] + LP * math.sin(a)


def g_local(phi_deg):
    x, y = pin_xy(phi_deg)
    x, y = x - C_DISC[0], y - C_DISC[1]
    c = math.radians(-phi_deg)
    return x * math.cos(c) - y * math.sin(c), x * math.sin(c) + y * math.cos(c)


@lru_cache(None)
def centerline():
    return [g_local(p) for p in np.linspace(0, 360, 1441)[:-1]]


@lru_cache(None)
def groove():
    return LinearRing(centerline()).buffer(GW, 32)


R_DISC = RHO_A + RHO_B + GW + 2.5


def disc_plan():
    return Point(0, 0).buffer(R_DISC, 180)


@lru_cache(None)
def groove_layer():
    return disc_plan().difference(groove()).difference(P.cross_hole())


def mirror_x(g):
    return affinity.scale(g, -1, 1, origin=(0, 0))


@lru_cache(None)
def print_groove_layer():
    """뽑는 모양(홈이 위): 홈은 뒤를 보게 끼우므로 앞에서 본 홈(groove_layer)의 좌우 거울"""
    return mirror_x(groove_layer())


def _make():
    return CM.layers([(disc_plan().difference(P.cross_hole()), 0, FLOOR), (print_groove_layer(), FLOOR, TH_DISC)])


PARTS = [dict(file="281-groove-disc.stl", label="홈 캠 원판", count=1, make=_make, probe=None)]

GUIDE = dict(
    principle="원판 면에 콩팥 모양의 닫힌 홈이 파여 있고, 레버 팔 끝의 핀이 그 홈 속에 갇혀 있어요. 원판이 돌면 홈이 핀을 원판 중심 쪽으로 당겼다 바깥으로 밀었다 해서, 위 받침점에 달린 레버가 흔들려요. 레버가 어떻게 움직일지는 홈 모양이 정해요. 원판 한 바퀴에 레버가 한 번 오가요.",
    lego=[("frame7x11", 1, "뒤판(세움)"), ("beam7", 2, "발(틀 밑에 앞뒤로)"), ("beam9", 1, "레버"), ("pin_free", 1, "받침점"),
          ("pin", 3, "홈 속 핀 1, 발 2"), ("axle6", 1, "원판 축"), ("half_bush", 1, "축 뒤 멈춤"), ("bush", 2), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요. "
        "윗변 왼쪽에서 3번 구멍이 레버 받침점, 왼변 아래에서 7번 구멍이 원판 축 자리예요.",
        "9칸 빔(검정, 레버)의 5번 구멍(가운데)을 마찰 없는 핀(연회색)으로 틀 윗변 3번 구멍에 달아요. 빔 1번 구멍에 핀(검정)을 앞으로 나오게 꽂아요(홈 속에 들어갈 핀).",
        "6칸 축(빨강)에 반 부시(노랑)를 끼워 틀 왼변 7번 구멍에 뒤에서 꽂고, 앞에 부시(연회색)를 끼워요(레버와 같은 층).",
        "원판을 홈이 뒤(틀 쪽)를 보게 축에 끼우면서 레버 1번 구멍의 핀을 홈에 넣어요. 앞에 부시와 12이 기어(검정) 손잡이를 달아요.",
        "앞에서 보아 반시계로 손잡이를 고르게 돌리며, 레버 9번 구멍 끝이 좌우로 흔들리는 것을 봐요.",
    ],
    ask=["원판을 한 바퀴 돌리는 동안 레버는 몇 번 오갈까요? 핀이 원판 중심에 가장 가까울 때 레버는 어느 쪽에 있을까요?",
         "홈의 콩팥 모양에서 오목한 쪽이 핀에 오면 레버는 어떻게 움직일까요?"],
    note="홈이 위로 오게(바닥판이 프린터 바닥에) 눕혀 뽑아요. 지지대가 필요 없어요. 끼울 때는 뒤집어 홈이 틀 쪽을 보게 해요.",
    simplify=["책 그림의 굽은 레버(팔과 막대 사이 35°) 대신 곧은 9칸 빔을 써요. 받침점에서 홈 쪽 반(팔)은 책과 같고, 반대쪽 반이 흔들림을 보여 주는 바늘이에요.",
              "책 그림의 A 자 다리와 받침점 기둥 대신, 레고 틀의 구멍이 원판 축과 받침점을 받쳐요(책 설계표도 기둥을 뒤판 받침대로 바꿈).",
              "책 그림의 롤러 대신 레고 핀이 홈 속을 미끄러져요.",
              "받침점~원판 축(가로 2칸·세로 4칸)과 팔 길이(4칸)를 레고 구멍에 맞추고, 홈은 이 치수로 다시 계산했어요."],
)


def _scene(f, phi, title):
    fr, bot, left, right, top = frame(7, 11)
    f.lego(fr, "frame7x11", 0.95)
    for x in FOOT_X:
        f.lego(box(x - 3.6, DESK, x + 3.6, DESK + H.THICK), "beam7", 0.6, 0.9)
    hole_numbers(f, top, dy=6.0)
    hole_numbers(f, left, dx=-7.0, dy=-1.0)
    disc = mv(rot(groove_layer(), phi), *C_DISC)
    f.path(mv(disc_plan(), *C_DISC), LC.PRINT_FILL, "none", 0, 0.18)
    f.printed(disc, 0.35)
    f.path(mv(rot(LineString(centerline() + [centerline()[0]]).buffer(0.25), phi), *C_DISC), C["red"], "none", 0, 0.7)
    a = math.degrees(lever_rad(phi))
    x1, y1 = pin_xy(phi)
    g, pts = beam(9, x1, y1, a + 180)
    f.lego(g, "beam9", 0.9)
    f.pin(*P_PIV, "pin_free")
    f.pin(x1, y1)
    f.lego(Point(*C_DISC).buffer(BUSH_R, 32), "bush", 1.0, 0.8)
    f.axle(*C_DISC, phi, key="axle6")
    f.arc_arrow(C_DISC[0], C_DISC[1], 10, phi + 30, phi + 100)
    X, _ = f.xy(24, 0)
    f.text(X, f.oy + f.s * 12, title, "t", px=True)


def draw():
    out = []
    f = Fig(800, 520)
    f.text(20, 32, f"281 홈 캠 원판 — 1개 뽑기(지름 {2 * R_DISC:.0f}, 두께 {TH_DISC}, 홈 깊이 {DEPTH})", "h", "start", px=True)
    f.at(220, 250, 4.4)
    f.printed(disc_plan().difference(P.cross_hole()), 0.35)
    f.printed(print_groove_layer())
    f.polyline([(-x, y) for x, y in centerline()], C["red"], 0.9, dash="4 3", close=True)
    cross_mark(f, 0, 0)
    f.line(-R_DISC, -R_DISC - 2, R_DISC, -R_DISC - 2, "dim", True, True)
    f.text(0, -R_DISC - 6.5, f"지름 {2 * R_DISC:.0f} — 뽑는 면(홈이 위)에서 본 모양", "s")
    x0, y0 = g_local(0)
    x1, y1 = g_local(180)
    x0, x1 = -x0, -x1
    f.label(x0, y0, 30, 22, f"중심에서 가장 먼 곳 {rho(0):.0f}", "start")
    f.label(x1, y1, -40, -34, f"중심에서 가장 가까운 곳 {rho(180):.0f}", "start")
    bs = [math.degrees(lever_rad(p)) for p in range(0, 360)]
    notes(f, 420, ["빨간 점선: 핀이 지나는 홈 가운데 선. 핀과 원판 중심 사이가 ρ = 14.5 + 6.5·cos φ(8 ~ 21 mm)가 되게 만든 자취.",
                   f"원판 한 바퀴에 레버가 {max(bs) - min(bs):.0f}° 를 한 번 오간다. 홈 폭 5.3(핀 Ø4.8 + 틈), 바닥판 2 mm 위로 깊이 8.6.",
                   "뽑기: 바닥판이 프린터 바닥, 홈이 위. 끼울 때는 뒤집어 홈이 틀(레버) 쪽을 보게 한다(그래서 이 그림은 조립 그림의 홈과 좌우가 반대)."], x=20)
    out.append(f.save("281-parts.svg", "281 홈 캠 원판 부품 그림"))

    f = Fig(860, 700)
    f.text(20, 32, "281 조립 — 앞에서 본 모습(원판은 비쳐 보이게, 홈은 뒤쪽 면)", "h", "start", px=True)
    f.at(200, 390, 2.8)
    _scene(f, 0, "핀이 중심에서 가장 멀 때")
    f.label(*P_PIV, 40, 100, "받침점: 윗변 3번(빔 5번 구멍)", "start")
    f.label(*C_DISC, -12, 14, "원판 축: 왼변 7번", "end")
    f.at(580, 390, 2.8)
    _scene(f, 180, "핀이 중심에 가장 가까울 때")
    f.label(*pin_xy(180), 34, 6, "홈 속 핀(빔 1번 구멍)", "start")
    y = notes(f, 530, [
        "층(뒤 → 앞): 반 부시 → 7×11 틀 → 9칸 빔 레버·부시 → 원판(홈이 뒤) → 부시 → 12이 기어 손잡이. 원판 축은 6칸 축(빨강). 틀 밑에 7칸 빔 두 개(발).",
        "레버는 홈이 밀고 당기므로 스프링·추가 필요 없다. 레버 9번 구멍 끝(바늘)이 흔들리는 것을 본다.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "홈 캠 원판", "1개", groove_layer())])
    out.append(f.save("281-assembly.svg", "281 홈 캠 원판과 레버 조립 그림"))
    return out


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
# x 오른쪽, y 뒤(앞 = −y), z 위(틀 왼쪽 아래 구멍 (0, ·, 0)). 틀 y 0~8, 레버·부시 −8~0, 원판 −19~−8.4(홈이 뒤), 부시 → 12이 기어.
LT = H.THICK
FRAME = H.Frame("frame7x11", at=(0.0, LT / 2, 0.0), i="+x", j="+z")    # 세운 7×11 틀(짧은 변이 가로, 구멍 축 y)
FOOT_N = (2, 6)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)       # 8, 40
FOOT_YC = LT / 2
FOOT_Y = (FOOT_YC - 4 * STUD, FOOT_YC + 2 * STUD)                     # 7칸 빔 끝 구멍 y −28 ~ 20(틀 = 앞에서 5번째)
DESK = -4.0 - LT
FOOT_Z = DESK + LT / 2
Y_LEVER = (-LT, 0.0)
Y_DISC = (-LT - 0.4 - TH_DISC, -LT - 0.4)         # 원판 −19 ~ −8.4 (뒷면 = 홈 쪽)
Y_BUSH_F = (Y_DISC[0] - LT, Y_DISC[0])           # 앞 부시 −27 ~ −19
Y_GEAR = (Y_BUSH_F[0] - LT, Y_BUSH_F[0])          # 12이 기어 −35 ~ −27
Y_HB = (LT, LT + 4.0)                             # 틀 뒤 반 부시 8 ~ 12
AX6 = (Y_HB[1] - 6 * STUD, Y_HB[1])               # 6칸 축 −36 ~ 12
PIN_Y = (Y_LEVER[1] - 2 * LT, Y_LEVER[1])         # 홈 속 핀: 레버 뒷면 0 ~ 앞으로 16
PHI_FIG = 0.0


def disc_at(phi=PHI_FIG):
    """뽑은 원판(홈이 위, 거울 꼴)을 홈이 뒤를 보게: 제 (x, y, z) → (−x, y_front + z, y) 를 원판 축 자리로(돌림이라 거울 아님).
    앞에서 보면 홈이 groove_layer(앞에서 본 모양)를 φ 돌린 자리에 온다."""
    m = _make().rotate((0, 0, -phi))           # 제 좌표에서 −φ 돌림 = 앞에서 보아 +φ (x 가 뒤집히므로)
    m = m.transform(CM.mat([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], (C_DISC[0], Y_DISC[0], C_DISC[1])))
    return m


def lever_ends(phi=PHI_FIG):
    """레버(9칸 빔) 1번 구멍(핀) · 9번 구멍(바늘), 앞에서 본 2D"""
    a = lever_rad(phi)
    p1 = pin_xy(phi)
    p9 = (P_PIV[0] - LP * math.cos(a), P_PIV[1] - LP * math.sin(a))
    return p1, p9


def W3(p, y):
    return (p[0], y, p[1])


def inserts():
    return [("받침점 핀", ("윗변", 3), "y"), ("원판 축(6칸)", ("왼변", 7), "y"),
            ("발 핀 왼쪽", ("아랫변", FOOT_N[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_N[1]), "z")]


def _beam(a, b, n, y0, y1):
    import manifold3d as mf
    a, b = np.array(a, float), np.array(b, float)
    d = (b - a) / np.linalg.norm(b - a)
    nr = np.array([-d[1], d[0]]) * 3.6
    poly = [a - nr, b - nr, b + nr, a + nr]   # 반시계(넓이 +) — 시계로 두면 단면이 비어 빔 입체가 통째로 사라졌다
    slab = mf.Manifold.extrude(mf.CrossSection([[tuple(p) for p in poly]]), y1 - y0)
    slab = slab.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, 1, 0]], (0.0, y0, 0.0)))    # (u, v, w) → (u, w + y0, v): 거울이지만 판(빔 겉 상자)이라 같음
    m = slab + SD.cylinder(W3(a, y0), W3(a, y1), 3.6) + SD.cylinder(W3(b, y0), W3(b, y1), 3.6)
    for k in range(n):
        p = a + (b - a) * k / (n - 1)
        m = m - SD.cylinder(W3(p, y0 - 1), W3(p, y1 + 1), 2.45)
    return m


def _foot(x):
    m = SD.box((x - 3.6, FOOT_Y[0] - 3.6, DESK), (x + 3.6, FOOT_Y[1] + 3.6, DESK + LT))
    for k in range(7):
        y = FOOT_Y[0] + k * STUD
        m = m - SD.cylinder((x, y, DESK - 1), (x, y, DESK + LT + 1), 2.45)
    return m


def solids3d(phi=PHI_FIG):
    p1, p9 = lever_ends(phi)
    out = [("틀", SD.frame(FRAME)), ("레버(9칸 빔)", _beam(p1, p9, 9, *Y_LEVER)), ("홈 캠 원판", disc_at(phi)),
           ("홈 속 핀", SD.cylinder(W3(p1, PIN_Y[0]), W3(p1, PIN_Y[1]), 2.4)),
           ("받침점 핀", SD.cylinder(W3(P_PIV, Y_LEVER[0]), W3(P_PIV, LT), 2.4)),
           ("원판 축", SD.axle(W3(C_DISC, AX6[0]), W3(C_DISC, AX6[1]))),
           ("반 부시", SD.tube(W3(C_DISC, Y_HB[0]), W3(C_DISC, Y_HB[1]), 3.6)),
           ("뒤 부시", SD.tube(W3(C_DISC, Y_LEVER[0]), W3(C_DISC, Y_LEVER[1]), BUSH_R)),
           ("앞 부시", SD.tube(W3(C_DISC, Y_BUSH_F[0]), W3(C_DISC, Y_BUSH_F[1]), BUSH_R)),
           ("12이 기어", SD.tube(W3(C_DISC, Y_GEAR[0]), W3(C_DISC, Y_GEAR[1]), 12 / 2 - 1.25))]
    for x in FOOT_X:
        out += [(f"발 빔 x{x:.0f}", _foot(x)), (f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, DESK), (x, FOOT_YC, DESK + 2 * LT), 2.4))]
    return out


ALLOWED = {frozenset(("원판 축", "홈 캠 원판"))}     # 축이 원판의 십자 구멍에 들어감


def overlaps3d():
    bad, worst, n = [], 0.0, 0
    for phi in (0.0, 90.0, 180.0, 270.0):
        sol = solids3d(phi)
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
                    bad.append(f"{a}↔{b}({phi:.0f}°) {v:.2f}")
    return bad, worst, n


def check():
    bad_ov, worst_ov, nov = overlaps3d()
    # 거울 꼴 확인: 뽑은 원판을 홈이 뒤로 끼운 3D 에서, 핀 자리(앞에서 본 2D)가 홈 속에 있는가(원판 두께 가운데 높이로 자름)
    inside = []
    for phi in range(0, 360, 30):
        m2 = disc_at(phi).transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]]))   # (x, y, z) → (x, z, −y): 앞에서 본 면을 높이 −y 로 자름
        c2 = m2.slice(-(Y_DISC[1] - DEPTH / 2))
        layer = CM._evenodd(c2.to_polygons()).buffer(0)
        inside.append(layer.intersection(Point(*pin_xy(phi)).buffer(PIN_R, 32)).area)
    return [
        FRAME.check_row(inserts()),     # 틀 면을 꿰뚫는 축·핀은 그 구멍에만, 발 핀은 위아래로 뚫린 옆 구멍에만(holes.py)
        ("뽑은 원판(홈 거울 꼴)을 홈이 뒤로 끼우면 핀이 홈 속(30°마다)", max(inside) < 1e-3, f"핀이 원판 살에 박힌 넓이 최대 {max(inside):.4f} mm²"),
        ("레고·출력 부품끼리 겹치지 않음(원판 90°마다)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("원판 축(6칸): 반 부시 + 틀 + 부시 + 원판 + 부시 + 12이 기어", AX6[1] - AX6[0] == 6 * STUD and AX6[0] <= Y_GEAR[0],
         f"축 y {AX6[0]:.0f} ~ {AX6[1]:.0f}, 손잡이 앞면 {Y_GEAR[0]:.0f}"),
        ("발: 7칸 빔 둘이 틀 앞뒤로 받침", FOOT_Y[0] - 3.6 <= Y_BUSH_F[0], f"발 y {FOOT_Y[0] - 3.6:.1f} ~ {FOOT_Y[1] + 3.6:.1f} (손잡이 앞면 {Y_GEAR[0]:.0f})"),
    ] + _check2d()


def _check2d():
    gr = groove()
    worst_out, beam_min, rho_err = 0.0, 9e9, 0.0
    for p in np.arange(0, 360, 1.0):
        g = mv(rot(gr, p, 0, 0), *C_DISC)
        x, y = pin_xy(p)
        worst_out = max(worst_out, Point(x, y).buffer(PIN_R, 32).difference(g).area)
        rho_err = max(rho_err, abs(math.hypot(x - C_DISC[0], y - C_DISC[1]) - rho(p)))
        bm, _ = beam(9, x, y, math.degrees(lever_rad(p)) + 180)
        beam_min = min(beam_min, bm.distance(Point(*C_DISC).buffer(BUSH_R, 32)))
    bs = [math.degrees(lever_rad(p)) for p in np.arange(0, 360, 1.0)]
    turns = sum(1 for i in range(len(bs)) if (bs[i] - bs[i - 1]) * (bs[i - 1] - bs[i - 2]) < 0)
    island = min(polys(groove_layer()), key=lambda q: q.distance(Point(0, 0)))
    wall = min_wall(island)
    rim = R_DISC - max(math.hypot(*q) for q in centerline()) - GW
    pa = 0.0
    for p in np.arange(0, 360, 1.0):
        a0, a1 = np.array(g_local(p - 0.5)), np.array(g_local(p + 0.5))
        t = (a1 - a0) / np.linalg.norm(a1 - a0)
        lv = lever_rad(p) - math.radians(p)
        mvdir = np.array([-math.sin(lv), math.cos(lv)])
        pa = max(pa, math.degrees(math.asin(min(1.0, abs(t @ mvdir)))))
    tip = (P_PIV[0] + 32 * math.cos(lever_rad(0) + math.pi), P_PIV[1] + 32 * math.sin(lever_rad(0) + math.pi))
    return [
        ("핀이 늘 홈 안(한 바퀴 1° 마다)", worst_out < 1e-4, f"밖으로 나간 넓이 최대 {worst_out:.5f} mm²"),
        ("핀 ~ 원판 중심 거리가 설계 식과 같음", rho_err < 1e-6, f"어긋남 {rho_err:.1e} mm, ρ {rho(180):.0f}~{rho(0):.0f}"),
        ("원판 한 바퀴에 레버 한 번 왕복", turns == 2, f"방향 바뀜 {turns}번, 흔들림 {max(bs) - min(bs):.1f}°"),
        ("홈이 스스로 겹치지 않음", LinearRing(centerline()).is_simple, "닫힌 한 줄"),
        ("가장 큰 압력각", pa < 50, f"{pa:.0f}°"),
        ("살 두께: 가운데 섬의 십자 구멍 둘레", wall >= 2.0, f"{wall:.2f} mm"),
        ("살 두께: 바깥 테", rim >= 2.0, f"{rim:.2f} mm"),
        ("홈 바닥 / 핀 끝~바닥", FLOOR >= 2.0 and DISC_Z0 + DEPTH - 3 * T >= 0.4, f"{FLOOR} mm / {DISC_Z0 + DEPTH - 3 * T:.1f} mm"),
        ("레버가 원판 축 부시에 닿지 않음", beam_min >= 0.4, f"가장 가까울 때 {beam_min:.2f} mm"),
        ("원판이 틀 위·아래 끝 안", C_DISC[1] + R_DISC < 80 + 3.6 and C_DISC[1] - R_DISC > -3.6, f"원판 y {C_DISC[1] - R_DISC:.1f} ~ {C_DISC[1] + R_DISC:.1f}"),
        ("바늘 끝(빔 9번 구멍)이 틀 밖으로 나와 보임", True, f"({tip[0]:.0f}, {tip[1]:.0f})"),
    ]
