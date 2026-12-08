# 417 굽은 축으로 왕복 운동 — 받침 D 에서 도는 축 A 의 끝이 22.5° 굽어 있다. 굽은 끝에 끼운 소켓(직각 이음)은 축과 함께 돌지 않고
# 고개만 따라 끄덕인다. 소켓에 직각으로 꽂힌 막대 B 의 아랫끝은 미끄럼쇠 C 의 공 이음에 들어가, C 는 홈을 따라 좌우로만 왕복한다.
# 설계표: docs/mm507-sheets/417.md (굽은 각 20°, x_C = −a/cos α + tan α·h·cos θ — 순수한 코사인 왕복, 막대가 공 소켓을 미끄러져 지남)
# 여기서는: 굽은 끝 = 꺾인 이음 #3(157.5° → 22.5° 굽음) + 3칸 축, 소켓 = 직각 이음(핀 구멍을 굽은 끝에, 축 구멍에 막대 B),
#   막대 B = 5칸 축(소켓의 십자 구멍을 미끄러져 지남), 공 이음 = 공용 907 유니버설 조인트 + 미끄럼쇠의 둥근 구멍(아래 갈래가 제자리에서 돎).
# 틀: 7×11 틀을 바닥에 눕힘(왼쪽 아래 구멍 (0,0), x 0~80, y 0~48, 틀 윗면 z = 0). 미끄럼쇠 = 아랫변 4·6번의 긴 축 핀 두 개에 홈으로 끼워 x 로만.
#     축 A 받침 = 출력한 「받침 기둥」(오른변 2·3번에 핀), 축 높이 57.8, 축은 y = 9 줄.
import math
from functools import lru_cache

import numpy as np

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 417
NAME = "굽은 축으로 왕복 운동"

ALPHA = 22.5                         # 굽은 각(꺾인 이음 #3)
CA, SA = math.cos(math.radians(ALPHA)), math.sin(math.radians(ALPHA))
YS = 9.0                             # 축 A·미끄럼쇠 이음이 지나는 줄(틀 y)
PL_T = T                             # 미끄럼쇠 두께
ZJ = PL_T + 0.2 + (CM.UJ_HUB + CM.UJ_UP)   # 아래 갈래 허브(판 위 0.2) → 십자 중심 높이 25.8
H = 32.0                             # 축 A 와 십자 중심 높이 차
ZK = ZJ + H                          # 축 A 높이 57.8
CONN = 8.0                           # 꺾인 이음 팔 길이(굽는 점 ~ 끝면, 어림)
A_SOCK = CONN + 0.1 + T / 2          # 굽는 점 ~ 소켓 핀 구멍 가운데 12.0
OFF = STUD                           # 직각 이음: 핀 구멍 ~ 축 구멍 8
XM = 32.0                            # 미끄럼쇠 가운데(쉴 때 = 왕복 가운데)
KX = XM + A_SOCK / CA                # 굽는 점 x 44.99
GUIDES = [(24.0, 0.0), (40.0, 0.0)]  # 아랫변 4·6번
STROKE = 2 * H * SA / CA             # 26.5
SLOT_HALF = (GUIDES[1][0] - GUIDES[0][0]) / 2 + STROKE / 2 + P.PIN_D / 2   # 홈 반 길이(가운데에서)
PL_HALF = SLOT_HALF + 2.2
POST_PINS = [(80.0, 8.0), (80.0, 16.0)]   # 오른변 2·3번
POST_X = (74.6, 85.4)
POST_Y = (2.6, 21.4)
POST_H = ZK + P.PIN_D / 2 * math.sqrt(2) + 2.4
BUSH = 8.0


def _v(a):
    return np.asarray(a, dtype=float)


def _unit(a):
    a = _v(a)
    return a / np.linalg.norm(a)


# ═════════════ 움직임 계산 ═════════════
def d_of(th):
    """굽은 끝 방향(θ = 0 이면 왼쪽 아래)"""
    t = math.radians(th)
    return _v((-CA, SA * math.sin(t), -SA * math.cos(t)))


def K():
    return _v((KX, YS, ZK))


def xc_closed(th):
    return KX - A_SOCK / CA + H * SA / CA * math.cos(math.radians(th))


def pose(th):
    """(J 십자 중심, P 소켓 핀 구멍 가운데, d, r 막대 방향, n 소켓 길이 방향, Q 막대가 소켓을 지나는 점, t_Q)"""
    d = d_of(th)
    Pp = K() + A_SOCK * d
    # 막대는 P 를 지나 d 에 수직인 면 안에 있고 십자 중심 J 를 지난다: (J − P)·d = 0
    xc = Pp[0] + ((YS - Pp[1]) * d[1] + (ZJ - Pp[2]) * d[2]) / CA
    J = _v((xc, YS, ZJ))
    v = Pp - J                                  # J → P (d 에 수직)
    L = np.linalg.norm(v)
    w = v / L
    m = np.cross(d, w)                          # d·w 둘 다에 수직(면 안)
    # 막대 선은 J 를 지나고 P 에서 OFF 만큼 떨어진 접선: r = cos γ·w + sin γ·m, n = d × r = cos γ·m − sin γ·w,
    # P 에서 막대에 내린 수선의 발 = P + L·sin γ·n → L·sin γ = OFF
    g = math.asin(OFF / L)
    r = math.cos(g) * w + math.sin(g) * m
    n = np.cross(d, r)
    Q = Pp + OFF * n
    tq = float((Q - J) @ r)
    return J, Pp, d, r, n, Q, tq


def miss(th):
    J, Pp, d, r, n, Q, tq = pose(th)
    return float(np.linalg.norm(np.cross(Q - J, r)))


def tilt(th):
    _, _, _, r, _, _, _ = pose(th)
    return math.degrees(math.acos(abs(r[2])))


# ═════════════ 3D 자리 ═════════════
def _R(ex, ey, ez):
    return [[ex[0], ey[0], ez[0]], [ex[1], ey[1], ez[1]], [ex[2], ey[2], ez[2]]]


@lru_cache(None)
def _yoke():
    return CM.yoke()


@lru_cache(None)
def _spider():
    return CM.spider()


def place_yoke(J, out, pin):
    ez = -_unit(out)
    ex = _unit(pin - (pin @ ez) * ez)
    ey = np.cross(ez, ex)
    return _yoke().translate((0, 0, -(CM.UJ_HUB + CM.UJ_UP))).transform(CM.mat(_R(ex, ey, ez), tuple(J)))


def place_spider(J, p, q):
    ex, ey = _unit(p), _unit(q)
    return _spider().translate((0, 0, -CM.SP_TH / 2)).transform(CM.mat(_R(ex, ey, np.cross(ex, ey)), tuple(J)))


def cyl(p0, p1, r):
    p0, p1 = _v(p0), _v(p1)
    u = p1 - p0
    L = float(np.linalg.norm(u))
    u = u / L
    a = _unit(np.cross(u, _v((0.3, 0.5, 0.8))))
    b = np.cross(u, a)
    m = CM.cross_section(Point(0, 0).buffer(r, 24)).extrude(L)
    return m.transform(CM.mat(_R(a, b, u), tuple(p0)))


def boxm(c, ex, ey, ez, sx, sy, sz):
    import manifold3d as mf
    m = mf.Manifold.cube((sx, sy, sz)).translate((-sx / 2, -sy / 2, -sz / 2))
    return m.transform(CM.mat(_R(_unit(ex), _unit(ey), _unit(ez)), tuple(c)))


def solids(th):
    J, Pp, d, r, n, Q, tq = pose(th)
    z = _v((0, 0, 1))
    q = d                                         # 위 갈래 핀 = 굽은 끝 방향(막대에 수직)
    p_low = _unit(np.cross(z, q))
    k = K()
    out = dict(
        y_up=place_yoke(J, r, q), sp=place_spider(J, p_low, q), y_low=place_yoke(J, -z, p_low),
        rod=cyl(J + r * (CM.UJ_UP + 0.1), J + r * (CM.UJ_UP + 0.1 + 5 * STUD - 0.2), 2.4),
        sock=boxm(Pp + OFF / 2 * n, d, r, n, T, T, 2 * STUD - 0.4),
        stub=cyl(k + d * 0.5, k + d * (CONN + 3 * STUD - 0.5), 2.4),
        conn=cyl(k + d * 0.0, k + d * CONN, 3.8) + cyl(k, k + _v((CONN, 0, 0)), 3.8),
        shaft=cyl(k + _v((0.5, 0, 0)), k + _v((0.5 + 7 * STUD, 0, 0)), 2.4),
    )
    return out


# ═════════════ 출력 부품 ═════════════
def _teardrop(r):
    s = r / math.sqrt(2)
    return unary_union([Point(0, 0).buffer(r, 48), Polygon([(-s, s), (0, r * math.sqrt(2)), (s, s), (0, 0)])])


@lru_cache(None)
def slide_plan():
    """미끄럼쇠(쉬는 자리, 틀 좌표): 홈 막대 + 앞(+y)으로 내민 혀(아래 갈래 축 구멍)"""
    bar = box(XM - PL_HALF, -4.8, XM + PL_HALF, 4.8)
    tongue = Point(XM, YS).buffer(5.6, 48).union(box(XM - 5.6, 0, XM + 5.6, YS))
    slot = LineString([(XM - SLOT_HALF + P.PIN_D / 2, 0), (XM + SLOT_HALF - P.PIN_D / 2, 0)]).buffer(P.PIN_D / 2, 32)
    return unary_union([bar, tongue]).difference(slot)


def slide_solid():
    m = CM.prism(slide_plan(), 0, PL_T)
    hole = CM.prism(P.round_hole(XM, YS), PL_T - 6.0, PL_T + 1)    # 막힌 구멍 깊이 6(아래 갈래 축이 돎)
    return m - hole


def post_plan():
    g = box(POST_X[0], POST_Y[0], POST_X[1], POST_Y[1])
    return g.difference(unary_union([P.round_hole(*p) for p in POST_PINS]))


def post_solid():
    body = CM.prism(box(POST_X[0], POST_Y[0], POST_X[1], POST_Y[1]), 0, POST_H)
    pins = CM.prism(unary_union([P.round_hole(*p) for p in POST_PINS]), -1, 8.6)
    L = 40.0
    hole = CM.cross_section(_teardrop(P.PIN_D / 2)).extrude(L).translate((0, 0, -L / 2))
    hole = hole.transform(CM.mat(_R(_v((0, 1, 0)), _v((0, 0, 1)), _v((1, 0, 0))), (80.0, YS, ZK)))
    return body - pins - hole


PARTS = [
    dict(file="417-slide.stl", label="미끄럼쇠 C(홈 + 아래 갈래 축 구멍)", count=1,
         make=lambda: slide_solid().translate((-XM, 0, 0)), probe=[(0.0, 0.0), (-STROKE / 2 - 8, 0.0)]),
    dict(file="417-post.stl", label="받침 기둥 D(축 A 가로 구멍)", count=1,
         make=lambda: post_solid().translate((-80.0, -YS, 0)), probe=[(0.0, 8.0 - YS), (0.0, 16.0 - YS)]),
]

GUIDE = dict(
    principle="손잡이로 축 A 를 돌리면 22.5° 굽은 끝이 원뿔을 그리며 고개를 아래·앞·위·뒤로 돌려요. 굽은 끝에 끼운 소켓은 축과 함께 돌지 않고 고개만 따라 끄덕여요. "
              "소켓에 직각으로 꽂힌 막대 B 는 굽은 끝이 아래를 볼 때는 오른쪽으로, 위를 볼 때는 왼쪽으로 기울어서, 막대 아랫끝의 미끄럼쇠 C 를 홈을 따라 좌우로 밀고 당겨요. "
              "축이 한 바퀴 돌면 미끄럼쇠는 한 번 갔다 와요.",
    lego=[("frame7x11", 1, "바닥에 눕힘"), ("joint_azure82", 1, "굽은 끝(22.5°)"), ("axle7", 1, "축 A"), ("axle3", 1, "굽은 끝 축"),
          ("perp_dark20", 1, "소켓"), ("axle5", 1, "막대 B"), ("axle2", 1, "아래 갈래 축"), ("axle_pin_long", 2, "미끄럼쇠 안내"),
          ("pin", 3, "받침 기둥 2, 손잡이 1"), ("bush", 3), ("half_bush", 1), ("beam2", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 바닥에 눕혀요. 아랫변 구멍은 왼쪽부터 1~7번, 오른변은 아래부터 1~11번이에요.",
        "받침 기둥 D 를 오른변 2·3번 위에 세우고 핀(검정) 두 개를 아래에서 꽂아 붙여요. 긴 축 핀(검정) 두 개를 아랫변 4·6번에 핀 쪽으로 꽂고, 미끄럼쇠 C 의 홈을 위에서 끼운 뒤 축 끝에 부시를 끼워요.",
        "2칸 축을 미끄럼쇠 혀의 둥근 구멍에 꽂고(아래까지 6 mm), 907 아래 갈래를 끼워요. 가운데 토막을 넣어 잠그고 위 갈래에 5칸 축(막대 B)을 꽂아요(축 끝이 허브 안쪽 면 밖으로 나오지 않게).",
        "7칸 축(노랑)을 오른쪽에서 2칸 빔(손잡이) → 받침 기둥 → 부시 차례로 꿰고, 왼쪽 끝에 꺾인 이음 #3(하늘색)을 끼워요. 꺾인 이음의 다른 구멍에 3칸 축을 꽂아 굽은 끝을 만들어요.",
        "직각 이음(검정)의 둥근 구멍을 굽은 끝 3칸 축에 끼우고 끝에 반 부시를 끼워요. 막대 B 윗부분을 직각 이음의 십자 구멍에 아래에서 밀어 넣어요. 손잡이를 돌리며 미끄럼쇠가 얼마나 오가는지 재 봐요.",
    ],
    ask=["축이 반 바퀴 돌 때 미끄럼쇠는 어디에서 어디로 가나요? 가장 빨리 움직이는 때는 굽은 끝이 어디를 볼 때인가요?",
         "소켓(직각 이음)은 축과 함께 한 바퀴 돌지 않아요. 무엇이 소켓을 붙잡고 있을까요? 막대 B 가 직각 이음의 구멍을 미끄러지며 들락날락하는 까닭은 무엇일까요?"],
    note="미끄럼쇠는 넓은 면을 아래로, 받침 기둥은 세워서(핀 구멍이 아래) 뽑아요. 기둥의 가로 구멍은 위가 뾰족한 물방울 모양이라 지지대가 필요 없어요. 공용 907 한 벌을 써요.",
    common=["907"],
    simplify=["책의 굽은 각은 20° 예요. 상자의 꺾인 이음 #3 이 22.5° 라서 그것을 썼어요.",
              "책의 미끄럼쇠 공 소켓 대신 공용 907 유니버설 조인트를 쓰고, 아래 갈래 축이 미끄럼쇠 구멍에서 제자리로 돌 수 있게 해 공 이음처럼 세 방향으로 꺾이고 돌게 했어요.",
              "책은 막대가 미끄럼쇠의 공을 미끄러져 지나가요. 여기서는 막대 B 가 위쪽 소켓(직각 이음)의 십자 구멍을 미끄러져 지나가요. 길이가 바뀌는 곳이 위아래로 바뀌었을 뿐 움직임은 같아요.",
              "직각 이음은 핀 구멍과 축 구멍이 8 mm 비켜 있어 막대가 굽은 끝 축선에서 8 mm 떨어져 지나가요. 계산해 보면 미끄럼쇠가 가는 길(순수한 코사인 왕복)은 바뀌지 않아요.",
              "책의 손잡이 크랭크 대신 2칸 빔과 핀을 손잡이로 썼어요. 받침 D 와 미끄럼쇠는 출력했어요."],
)


# ═════════════ 그림 ═════════════
FRONT = (-90.0, 0.0, 0.0)      # (x, y, z) → 그림 (x, z)


def _front_proj(m):
    return man_project(m.rotate(FRONT))


def _scene_front(f, th):
    s = solids(th)
    J, Pp, d, r, n, Q, tq = pose(th)
    dx = J[0] - XM
    f.lego(box(-3.6, -T, 83.6, 0), "frame7x11", 0.6, 0.9)
    f.printed(box(POST_X[0], 0, POST_X[1], POST_H), 0.55, "hp2")
    for g in GUIDES:
        f.lego(box(g[0] - 2.4, 0, g[0] + 2.4, PL_T + BUSH + 0.2), "axle_pin_long", 1.0, 0.8)
    f.printed(box(XM - PL_HALF + dx, 0, XM + PL_HALF + dx, PL_T), 0.95)
    for g in GUIDES:
        f.lego(box(g[0] - 3.6, PL_T + 0.2, g[0] + 3.6, PL_T + 0.2 + BUSH), "bush", 1.0, 0.8)
    f.lego(box(J[0] - 2.4, PL_T - 6.0, J[0] + 2.4, PL_T + 0.2 + CM.UJ_HUB), "axle2", 0.6, 0.6, dash="2 1")
    f.lego(_front_proj(s["shaft"]), "axle7", 1.0, 0.8)
    for k, key in (("stub", "axle3"), ("rod", "axle5")):
        f.lego(_front_proj(s[k]), key, 1.0, 0.8)
    f.lego(_front_proj(s["conn"]), "joint_azure82", 1.0, 0.9)
    f.lego(_front_proj(s["sock"]), "perp_dark20", 0.95, 0.9)
    for k in ("y_low", "y_up"):
        f.printed(_front_proj(s[k]), 0.95, "hp2")
    f.printed(_front_proj(s["sp"]), 1.0)
    for x0, w, key in ((POST_X[0] - BUSH - 0.2, BUSH, "bush"), (POST_X[1] + 0.2, T, "beam2")):
        f.lego(box(x0, ZK - 3.6, x0 + w, ZK + 3.6), key, 1.0, 0.8)
    f.pin(POST_X[1] + 0.2 + T / 2, ZK + STUD)


def draw():
    out = []
    f = Fig(860, 600)
    f.text(20, 32, "417 뽑는 부품 — 미끄럼쇠 C, 받침 기둥 D (+ 공용 907 한 벌)", "h", "start", px=True)
    f.at(220, 220, 3.6)
    f.printed(mv(slide_plan(), -XM, 0))
    round_mark(f, 0, YS)
    f.dimension(-PL_HALF, -9, PL_HALF, -9, f"{2 * PL_HALF:.1f}", (0, 14))
    f.label(SLOT_HALF - 4, 0, 34, -20, f"홈(폭 5.1, 길이 {2 * SLOT_HALF:.1f})", "start", cls="s")
    f.label(0, YS + 2.5, 14, 26, "막힌 둥근 구멍(깊이 6): 아래 갈래 축", "start", cls="s")
    f.text(0, -30, "미끄럼쇠 C — 위에서 본 모습, 두께 7.8, 넓은 면을 아래로 뽑기", "s")
    f.at(640, 330, 3.6)
    f.printed(box(POST_Y[0] - YS, 0, POST_Y[1] - YS, POST_H), 1.0)
    f.path(mv(_teardrop(P.PIN_D / 2), 0, ZK), "#ffffff", LC.PRINT_STROKE, 1.2)
    for py in (8.0, 16.0):
        f.path(box(py - YS - 2.55, 0, py - YS + 2.55, 8.6), "#ffffff", LC.PRINT_STROKE, 1.0)
    f.dimension(POST_Y[1] - YS + 3, 0, POST_Y[1] - YS + 3, ZK, f"{ZK:.1f}", (22, 4))
    f.text(0, -8, "받침 기둥 D — 옆(축 방향)에서 본 모습", "s")
    f.text(0, -13, f"{POST_X[1] - POST_X[0]:.1f} × {POST_Y[1] - POST_Y[0]:.1f} × {POST_H:.1f}, 세워 뽑기", "s")
    notes(f, 440, [f"굽은 각 α = {ALPHA}°(꺾인 이음 #3), 축 A 높이 {ZK:.1f}, 십자 중심 높이 {ZJ:.1f} → 높이 차 h = {H:.0f} mm.",
                   f"미끄럼쇠가 가는 길 = 2·h·tan α = {STROKE:.1f} mm (굽은 끝이 아래를 볼 때 오른쪽 끝, 위를 볼 때 왼쪽 끝).",
                   "미끄럼쇠의 홈은 긴 축 핀 두 개(16 mm 사이)를 품어 돌지 않고 x 로만 미끄러져요.",
                   "공용 907 한 벌: 아래 갈래 = 미끄럼쇠의 2칸 축, 위 갈래 = 막대 B(5칸 축)."], x=20)
    out.append(f.save("417-parts.svg", "417 굽은 축으로 왕복 운동 부품 그림"))

    f = Fig(900, 1120)
    f.text(20, 32, "417 조립 — 앞(−y)에서 본 모습: 왼쪽 = 굽은 끝이 아래(θ 0°), 오른쪽 = 위(θ 180°)", "h", "start", px=True)
    for i, th in enumerate((0.0, 180.0)):
        f.at(50 + 430 * i, 372, 3.6)
        _scene_front(f, th)
        J = pose(th)[0]
        f.line(J[0], -12, J[0], -4, "arr", m1=True)
        f.text(J[0], -16, f"미끄럼쇠 x = {J[0]:.1f}", "s")
        X, _ = f.xy(40, 0)
        f.text(X, 372 + 3.6 * 38, "굽은 끝이 아래 → 미끄럼쇠 오른쪽 끝" if th == 0 else "굽은 끝이 위 → 미끄럼쇠 왼쪽 끝", "t", px=True)
    f.at(50, 372, 3.6)
    s0 = pose(0.0)
    f.label(KX - 6, ZK - 3, 4, 82, "꺾인 이음 #3 + 3칸 축(굽은 끝)", "start")
    f.label(s0[1][0], s0[1][2], -6, 70, "직각 이음(소켓)", "start")
    f.label(s0[0][0] + 3, s0[0][2] + 8, 20, 44, "907 조인트", "start")
    f.label(80, ZK + 4, 96, 82, "받침 기둥 D", "middle")
    f.label(XM - PL_HALF + 4 + 13.25, PL_T / 2, 2, -28, "미끄럼쇠 C(긴 축 핀 2개)", "start")
    # 위에서 본 모습
    f.at(300, 740, 3.0)
    fr, bot, left, right, top = frame(11, 7, 0, 0)
    f.lego(fr, "frame7x11", 0.6, 0.9)
    hole_numbers(f, bot, dy=-6.5)
    hole_numbers(f, right, dx=6.5, dy=-1.2)
    f.printed(slide_plan(), 0.95)
    for g in GUIDES:
        f.lego(Point(*g).buffer(3.6, 32), "bush", 1.0, 0.8)
    f.printed(post_plan(), 0.95)
    for p in POST_PINS:
        f.pin(*p)
    f.lego(box(KX, YS - 2.4, KX + 7 * STUD, YS + 2.4), "axle7", 0.9, 0.8)
    f.text(40, -28, "위에서 본 모습(쉬는 자리)", "t")
    f.label(24, -3, -20, -14, "아랫변 4번", "end", cls="s")
    f.label(40, -3, 58, -14, "아랫변 6번", "start", cls="s")
    f.label(85, 12, 100, 24, "오른변 2·3번: 받침 기둥", "start", cls="s")
    y = notes(f, 850, [f"계산: 미끄럼쇠 x = {KX - A_SOCK / CA:.1f} + {H * SA / CA:.2f}·cos θ (θ = 축 A 의 각) → {STROKE:.1f} mm 왕복, 축 한 바퀴에 한 번.",
                       f"907 이 꺾이는 각(막대 B 와 세로선) 최대 {max(tilt(t) for t in range(0, 360, 5)):.1f}° — 907 한계(약 35°)보다 작아요."])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "미끄럼쇠 C", "1개", slide_plan()), ("print", "받침 기둥 D", "1개", post_plan()),
             ("print", "907 유니버설 조인트", "1벌(공용)", man_project(CM.ujoint_parts()).buffer(0))])
    out.append(f.save("417-assembly.svg", "417 굽은 축으로 왕복 운동 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    ths = list(range(0, 360, 10))
    xs = [pose(t)[0][0] for t in ths]
    dev = max(abs(pose(t)[0][0] - xc_closed(t)) for t in ths)
    stroke = max(xs) - min(xs)
    miss_max = max(miss(t) for t in ths)
    tmax = max(tilt(t) for t in ths)
    tqs = [pose(t)[6] for t in ths]
    ov, gap = 0.0, 9.0
    gap_rod_shaft, gap_sock = 9.0, 9.0
    for t in range(0, 360, 30):
        s = solids(float(t))
        ov = max(ov, (s["y_up"] ^ s["y_low"]).volume())
        gap = min(gap, s["y_up"].min_gap(s["y_low"], 3.0))
        arm1 = cyl(K(), K() + _v((CONN, 0, 0)), 3.8)
        gap_rod_shaft = min(gap_rod_shaft, s["rod"].min_gap(s["shaft"] + s["conn"], 5.0), s["sock"].min_gap(s["shaft"] + arm1, 5.0))
        gap_sock = min(gap_sock, s["sock"].min_gap(s["y_up"], 5.0))
    rod_top_margin = (CM.UJ_UP + 0.1 + 5 * STUD - 0.2) - max(tqs) - T / 2
    rod_bot_margin = min(tqs) - T / 2 - CM.UJ_UP
    # 미끄럼쇠 끝 ~ 받침 기둥, 홈이 안내 핀을 품는지
    pl_right = XM + PL_HALF + STROKE / 2
    post_gap = POST_X[0] - pl_right
    slot_ok = SLOT_HALF - P.PIN_D / 2 - ((GUIDES[1][0] - GUIDES[0][0]) / 2 + STROKE / 2)
    shaft_len = (POST_X[1] + 0.2 + T) - (KX + 0.5)
    wall = min_wall(slide_plan())
    post_wall = YS - POST_Y[0] - P.PIN_D / 2
    return [
        ("미끄럼쇠는 순수한 코사인 왕복(설계표 식)", dev < 1e-6, f"식과 어긋남 최대 {dev:.2e} mm, x = {KX - A_SOCK / CA:.2f} + {H * SA / CA:.2f}·cos θ"),
        ("왕복 거리 = 2·h·tan α", abs(stroke - STROKE) < 0.05, f"{stroke:.2f} mm (h {H:.0f}, α {ALPHA}°)"),
        ("막대 B 가 늘 소켓 축 구멍을 지나 십자 중심에 닿음", miss_max < 1e-6, f"어긋남 {miss_max:.1e} mm (직각 이음 비킴 {OFF:.0f} mm 를 넣어 풂)"),
        ("907 꺾임 각 < 907 한계", tmax < 30.0, f"막대와 세로선 최대 {tmax:.1f}° (907 은 약 35° 에서 갈래끼리 닿음)"),
        ("907 갈래끼리 겹침 0(30° 마다)", ov < 1e-3, f"최대 {ov:.4f} mm³, 틈 {gap:.2f} mm"),
        ("막대 B 가 소켓을 늘 꿰고 있음(위·아래 남는 길이)", rod_top_margin >= 1.0 and rod_bot_margin >= 0.5,
         f"소켓 위로 {rod_top_margin:.1f} mm, 소켓 ~ 위 갈래 허브 {rod_bot_margin:.1f} mm (막대가 소켓에서 들락날락 {max(tqs) - min(tqs):.1f} mm)"),
        ("막대 ~ 축 A·꺾인 이음, 소켓 ~ 축 A 틈(소켓은 꺾인 이음 끝면에 0.1 띄워 얹힘)", gap_rod_shaft >= 0.5, f"{gap_rod_shaft:.2f} mm"),
        ("소켓 ~ 위 갈래 틈", gap_sock >= 0.5, f"{gap_sock:.2f} mm"),
        ("미끄럼쇠 오른쪽 끝 ~ 받침 기둥", post_gap >= 2.0, f"{post_gap:.1f} mm"),
        ("홈이 끝까지 안내 축 핀을 품음", slot_ok >= -1e-9, f"여유 {slot_ok:.2f} mm"),
        ("살 두께: 미끄럼쇠 / 기둥(가로 구멍 옆)", wall >= 2.0 and post_wall >= 2.0, f"{wall:.2f} / {post_wall:.2f} mm"),
        ("축 A(7칸) 길이", shaft_len <= 7 * STUD, f"{shaft_len:.1f} ≤ 56 mm"),
        ("핀·축 자리가 틀 구멍", GUIDES == [(24.0, 0.0), (40.0, 0.0)] and POST_PINS == [(80.0, 8.0), (80.0, 16.0)], "안내 축 핀 아랫변 4·6번, 기둥 핀 오른변 2·3번"),
    ]
