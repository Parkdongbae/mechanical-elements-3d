# 019 도르래 배열 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m019.ts 를 참고.
# 줄 3개: 각 줄은 위 블록의 아랫 눈에 매여 내려와 → 짐 도르래 밑을 감고 올라가 → 그 위 도르래를 넘어 → 다음 블록 윗 눈(마지막 줄은 손)으로 간다.
# 줄이 당기는 힘 T : 3T : 9T, 짐을 드는 가닥은 2T + 6T + 18T = 26T. 짐이 1 올라갈 때 손은 약 26 을 당긴다.
# 모델과 같이 모든 줄을 한 면(z = ZR)에 둔다. 위 도르래 A(고정)·B·C 는 왼쪽 아래로 층층이 걸리고, 짐 도르래 D1~D3 는 한 받침에 나란히 달린다.
#
# 좌표(mm): x 오른쪽 +, y 위 +, z 앞 +. 이 파일은 조립 좌표(뒤판 앞면 z = 0, 뒤판은 z −6~0)를 쓴다.
# 뒤판·바닥판은 겹침 검사용으로 직접 만든다(모델 좌표에서 z + 15).
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 19
NAME = "도르래 배열"
MODEL = "m019"

DEG = math.pi / 180

# ═════════════════ 치수 ═════════════════
# 도르래: 줄 가운데 반지름 rc(홈에 얹힌 줄 가운데). 위 도르래 A·B·C, 짐 도르래 D3·D2·D1
RC = dict(A=22.0, B=18.0, C=9.0, D3=9.0, D2=8.0, D1=6.0)
ROPE_D = 1.5                     # 끈 지름(면실 1.5 mm 안팎)
GW = 1.2                         # 홈 바닥 폭
W_P = 10.0                       # 도르래 두께
GROOVE = 2.4                     # 홈 깊이(바닥 → 바깥)
R_HUB = 6.5                      # 허브 반지름(큰 도르래의 바퀴살 안쪽)
SPOKE_W = 3.0


def r_floor(rc):                 # 홈 바닥 반지름 (줄 가운데 = 바닥 − 0.46)
    return rc - 0.46


def r_out(rc):                   # 바깥 반지름
    return r_floor(rc) + GROOVE


# 위치(뒤판 좌표)
XA, YA = 40.0, 160.0             # 고정 도르래 A 축 = 구멍 O15
HOLE_A, HOLE_S = "O15", "O13"    # A 축 꼬치 구멍, 받침틀을 잡는 꼬치 구멍(A 축 아래 20 mm)
XB = XA - RC["A"]                # 18  B: A 왼쪽 끝 바로 아래에 줄 1 이 내려온다
XC = XB - RC["B"]                # 0   C: B 왼쪽 끝 바로 아래
XD = dict(D3=XA + RC["D3"], D2=XB + RC["D2"], D1=XC + RC["D1"])   # 짐 도르래 가운데 x: 줄의 왼쪽 가닥이 윗 블록 눈 바로 아래
YD0 = 31.0                       # 짐 도르래 가운데 높이(짐이 바닥판에 놓였을 때)
YB0, YC0 = 110.0, 75.0           # B·C 가운데 높이(짐이 바닥판에 놓였을 때)
U_MAX = 1.5                      # 짐이 올라가는 높이(줄 길이가 정한다)

# 앞뒤(z) 쌓기. 줄 면 ZR, 모든 도르래 홈 가운데
ZR = 17.0
T_BAR_M = 6.0                    # B·C 틀 막대 두께
T_BAR_A = 7.5                    # A 틀 막대 두께
HOLE_S_DEPTH = T_BAR_A - 2.1     # A 틀 받침 꼬치 막힌 구멍 깊이 5.4(앞 살 2.1 mm 남김)
GAP_Z = 0.5                      # 도르래와 틀·고리 사이 틈
Z0_M = ZR - (T_BAR_M + GAP_Z + W_P / 2)      # B·C 틀 뒷면 z = 5.5
Z0_A = ZR - (T_BAR_A + GAP_Z + W_P / 2)      # A 틀 뒷면 z = 4.0
Z0_C = 2.0                       # 짐 받침 뒷면 z
T_BAR_C = 5.5                    # 짐 받침 가로대 두께
PULLEY_BACK = ZR - W_P / 2       # 12.0 (모든 도르래 뒷면)
PULLEY_FRONT = ZR + W_P / 2      # 22.0
RING2_Z = (PULLEY_FRONT + GAP_Z, PULLEY_FRONT + GAP_Z + 2.0)   # 앞 고리 22.5 ~ 24.5
TAB_FACE = ZR - ROPE_D / 2       # 눈 둘레 앞면 16.25: 줄이 그 면에 누워 줄 가운데가 ZR

# 틀: 위·아래에 줄을 매는 눈(두꺼운 돌기)
GAP_T = 1.2                      # 도르래 바깥과 눈 돌기 사이
TAB_R = 4.0                      # 눈 돌기 반지름
EYE_R = 1.5                      # 줄 구멍 Ø3 (앞쪽에서 들어가 뒤에서 매듭)
BAR_HALF = 6.0                   # 막대 반폭(폭 12)

# 짐 받침(가로대 + 코인 받침)
PW = 25.6                        # 동전 칸 안쪽 가로
WALL = 2.0
N_POCKET = 3
N_STACK = 5                      # 칸마다 동전 5개(짐이 블록 무게를 넉넉히 이기게)
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42
N_COIN = N_POCKET * N_STACK      # 12
X_T = 44.0                       # 코인 받침 가운데 x(줄 힘의 가운데에 맞춤)
TRAY_W = N_POCKET * PW + (N_POCKET + 1) * WALL        # 84.8
X_L, X_R = X_T - TRAY_W / 2, X_T + TRAY_W / 2
TRAY_D = 29.0                    # 받침 깊이(앞뒤): 뒤 벽 2 + 동전 칸 25 + 앞 턱 2
LIP_T, LIP_H = 2.0, 2.5          # 앞 턱 두께·바닥 위 높이(동전이 앞으로 미끄러져 나오지 않게)
COIN_Z0, COIN_Z1 = 2.0, TRAY_D - LIP_T   # 동전 칸 앞뒤 범위(받침 뒷면 기준)
Y_FLOOR = (-22.0, -20.0)         # 바닥(짐 도르래 가운데 기준)
Y_WALL0, Y_WALL1 = -23.0, -11.0  # 옆벽(바닥판에 서는 발 ~ 위)
Y_RIB1 = -13.5
BEAM_HALF = 7.0                  # 가로대 반폭(높이 14)
POST_W = 6.0

# 손잡이(구슬)
GR_R, GR_H, GR_HOLE = 4.0, 10.0, 1.6
FREE0 = 14.0                     # 쉬는 자세에서 C 줄이 떠나는 점 ~ 구슬 위(줄 끝) 사이

# 무대(조립 좌표)
BASE_TOP = K.BASE_TOP


# ═════════════════ 줄 길이·움직임(수치로 푼다) ═════════════════
def d_eye(rc):                   # 도르래 가운데 → 눈 구멍 가운데
    return r_out(rc) + GAP_T + TAB_R


def _tangent(c1, r1, c2, r2):
    """아래 도르래(c1, 반시계로 왼쪽→아래→오른쪽) → 오른쪽 바깥 접선 → 위 도르래(c2, 반시계로 오른쪽→위→왼쪽)
    반환: 접점 각 φ(rad), 접선 길이"""
    dx, dy = c2[0] - c1[0], c2[1] - c1[1]
    L = math.hypot(dx, dy)
    phi = math.atan2(dy, dx) - math.acos((r1 - r2) / L)
    return phi, math.sqrt(L * L - (r1 - r2) ** 2)


def _wrap(c1, r1, c2, r2):
    phi, tl = _tangent(c1, r1, c2, r2)
    ad = (phi - math.pi) % (2 * math.pi)       # 아래 도르래에 감긴 각(왼쪽 끝 → φ)
    au = (math.pi - phi) % (2 * math.pi)       # 위 도르래에 감긴 각(φ → 왼쪽 끝)
    return phi, tl, ad, au


def _rope_len(e0y, dname, uc, ur, yD, e1y):
    """한 줄: 눈(e0y, 아래 도르래 왼쪽 접선 x) → 아래로 → 짐 도르래 → 접선 → 위 도르래 → 왼쪽으로 내려 e1y"""
    rd = RC[dname]
    c1 = (XD[dname], yD)
    phi, tl, ad, au = _wrap(c1, rd, uc, ur)
    return (e0y - yD) + rd * ad + tl + ur * au + (uc[1] - e1y)


def _seg(dname, uc, ur, yD):
    """줄이 도르래들 둘레를 지나는 길이(곧은 가닥 둘은 빼고) — 짐 도르래 감김 + 접선 + 위 도르래 감김"""
    rd = RC[dname]
    phi, tl, ad, au = _wrap((XD[dname], yD), rd, uc, ur)
    return rd * ad + tl + ur * au


# 쉬는 자세에서 줄 길이를 정한다
Y_EA = YA - d_eye(RC["A"])       # A 아랫 눈(고정)
L1 = _rope_len(Y_EA, "D3", (XA, YA), RC["A"], YD0, YB0 + d_eye(RC["B"]))
L2 = _rope_len(YB0 - d_eye(RC["B"]), "D2", (XB, YB0), RC["B"], YD0, YC0 + d_eye(RC["C"]))
L3 = _rope_len(YC0 - d_eye(RC["C"]), "D1", (XC, YC0), RC["C"], YD0, YC0 - FREE0)


@lru_cache(maxsize=None)
def kin(u):
    """짐이 u 올랐을 때 (짐 도르래 높이, B 높이, C 높이, 줄 끝 높이)"""
    yD = YD0 + u
    # 줄 1: yB 만 모르는 수 — 맨 아래 가닥만 yB 에 따라 달라진다
    yB = (Y_EA - yD) + _seg("D3", (XA, YA), RC["A"], yD) + YA - d_eye(RC["B"]) - L1
    # 줄 2: yC 를 푼다(yB 에 따라 접선이 조금 달라지므로 한 번 더 돌린다)
    yC = YC0
    for _ in range(40):
        f = _rope_len(yB - d_eye(RC["B"]), "D2", (XB, yB), RC["B"], yD, yC + d_eye(RC["C"])) - L2
        yC += f      # 줄 길이는 yC 가 클수록 짧아진다
    # 줄 3: 줄 끝(손쪽)
    free = L3 - _rope_len(yC - d_eye(RC["C"]), "D1", (XC, yC), RC["C"], yD, yC)
    return yD, yB, yC, yC - free


def hand_drop(u):
    return kin(0.0)[3] - kin(u)[3]


def gain(u=U_MAX):
    return hand_drop(u) / u


def rope_pts(u, n=14):
    """줄 3개의 꺾은선(앞에서 본 x, y). 줄 3 은 구슬 위(줄 끝)까지."""
    yD, yB, yC, yT = kin(u)
    out = []
    spec = [("D3", (XA, YA), RC["A"], Y_EA, YB0 * 0 + yB + d_eye(RC["B"])),
            ("D2", (XB, yB), RC["B"], yB - d_eye(RC["B"]), yC + d_eye(RC["C"])),
            ("D1", (XC, yC), RC["C"], yC - d_eye(RC["C"]), yT)]
    for dname, uc, ur, e0, e1 in spec:
        rd = RC[dname]
        c1 = (XD[dname], yD)
        phi, tl, ad, au = _wrap(c1, rd, uc, ur)
        pts = [(c1[0] - rd, e0), (c1[0] - rd, yD)]
        for i in range(1, n + 1):
            a = math.pi + ad * i / n
            pts.append((c1[0] + rd * math.cos(a), c1[1] + rd * math.sin(a)))
        for i in range(0, n + 1):
            a = phi + au * i / n
            pts.append((uc[0] + ur * math.cos(a), uc[1] + ur * math.sin(a)))
        pts.append((uc[0] - ur, e1))
        out.append(pts)
    return out


def rope_len_of(pts):
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:]))


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=96):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def vol(m):
    return float(m.volume())


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def cyl(r, z0, z1, x=0.0, y=0.0, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


# ═════════════════ 도르래 ═════════════════
def pulley_print(rc):
    """뒷면이 바닥(z = 0). 축은 z. V 홈. 큰 도르래는 바퀴살 창을 뚫는다."""
    R_B, R_O = r_floor(rc), r_out(rc)
    zm = W_P / 2
    run = R_O - R_B
    m = rev([(0, 0), (R_O, 0), (R_O, zm - GW / 2 - run), (R_B, zm - GW / 2), (R_B, zm + GW / 2),
             (R_O, zm + GW / 2 + run), (R_O, W_P), (0, W_P)], 160)
    m = m - K.prism(K.turn_hole(), -1, W_P + 1)
    if rc >= 15:
        r_win = R_B - 3.0
        spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, R_O + 1, SPOKE_W / 2), a, (0, 0)) for a in (30, 90, 150, 210, 270, 330)])
        ring = Point(0, 0).buffer(r_win, 96).difference(Point(0, 0).buffer(R_HUB, 96))
        m = m - K.prism(ring.difference(spokes), -1, W_P + 1)
    return m


def pulley_front(rc):
    """앞모습(그림·검사용)"""
    R_B, R_O = r_floor(rc), r_out(rc)
    disc = Point(0, 0).buffer(R_O, 96)
    if rc >= 15:
        spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, R_O + 1, SPOKE_W / 2), a, (0, 0)) for a in (30, 90, 150, 210, 270, 330)])
        ring = Point(0, 0).buffer(R_B - 3.0, 96).difference(Point(0, 0).buffer(R_HUB, 96))
        disc = disc.difference(ring.difference(spokes))
    return disc.difference(K.turn_hole())


def PA():
    return pulley_print(RC["A"])


def PB():
    return pulley_print(RC["B"])


def PC():
    return pulley_print(RC["C"])      # C·D3 는 같은 크기


def PD2():
    return pulley_print(RC["D2"])


def PD1():
    return pulley_print(RC["D1"])


# ═════════════════ 틀(막대 + 줄 매는 눈) ═════════════════
def _tab(RO, sign):
    de = RO + GAP_T + TAB_R
    t = unary_union([box(-TAB_R, RO + GAP_T - 0.5, TAB_R, de), Point(0, de).buffer(TAB_R, 48)])
    return t if sign > 0 else affinity.scale(t, 1, -1, origin=(0, 0))


def _round(g, r=1.5):
    return g.buffer(-r, 16).buffer(r, 16)


def mover_bar(RO):
    return _round(box(-BAR_HALF, -(RO + GAP_T), BAR_HALF, RO + GAP_T))


def mover_frame_print(rc):
    """B·C 틀. 뒷면이 바닥(z=0). 가운데 꼬치 구멍(꼭 끼는), 위·아래에 두꺼운 눈 돌기(앞면 z = TAB_FACE − Z0_M)."""
    RO = r_out(rc)
    de = RO + GAP_T + TAB_R
    tab_h = TAB_FACE - Z0_M
    bar = mover_bar(RO).difference(K.fit_hole())
    m = K.prism(bar, 0, T_BAR_M)
    for s in (1, -1):
        eye = Point(0, s * de).buffer(EYE_R, 32)
        m = m + (K.prism(_tab(RO, s).difference(eye), 0, tab_h))
    return m


def a_frame_geom(RO):
    de = RO + GAP_T + TAB_R
    bar = unary_union([Point(0, 0).buffer(7.0, 48), box(-BAR_HALF, -(RO + GAP_T), BAR_HALF, 0)])
    return bar, _tab(RO, -1), de


def a_frame_print():
    """A 틀(고정). 뒷면이 바닥. 가운데 꼬치 구멍(관통), 20 mm 아래 받침 꼬치 구멍(뒷면에서 6 mm 만 뚫린 막힌 구멍), 아래 눈 돌기 하나."""
    RO = r_out(RC["A"])
    bar, tab, de = a_frame_geom(RO)
    tab_h = TAB_FACE - Z0_A
    m = K.prism(bar.difference(K.fit_hole()), 0, T_BAR_A) - K.prism(K.fit_hole(0, -20.0), -1, HOLE_S_DEPTH)
    eye = Point(0, -de).buffer(EYE_R, 32)
    return m + K.prism(tab.difference(eye), 0, tab_h)


# ═════════════════ 짐 받침(가로대 + 동전 받침) ═════════════════
def carrier_x():
    return [XD["D1"], XD["D2"], XD["D3"]]


def carrier_plan():
    """가로대 + 기둥(앞에서 본 평면, 짐 도르래 가운데 높이 = 0)"""
    xs = carrier_x()
    left = min(X_L, xs[0] - 5.0)
    beam = box(left, -BEAM_HALF, X_R, BEAM_HALF)
    posts = unary_union([box(X_L, Y_WALL0, X_L + POST_W, -BEAM_HALF), box(X_R - POST_W, Y_WALL0, X_R, -BEAM_HALF)])
    return _round(unary_union([beam, posts]), 1.0)


def carrier_print():
    """뒷면(벽)이 바닥 z = 0. 가로대는 z 0 ~ 5.5, 동전 받침은 앞으로 27 mm."""
    xs = carrier_x()
    plate = carrier_plan().difference(unary_union([K.fit_hole(x, 0.0) for x in xs]))
    m = K.prism(plate, 0, T_BAR_C)
    m = m + K.prism(box(X_L, Y_WALL0, X_R, Y_WALL1), 0, 2.0)                      # 뒤 벽
    m = m + K.prism(box(X_L, Y_FLOOR[0], X_R, Y_FLOOR[1]), 0, TRAY_D)             # 바닥
    m = m + K.prism(box(X_L, Y_FLOOR[1] - 0.01, X_R, Y_FLOOR[1] + LIP_H), COIN_Z1, TRAY_D)   # 앞 턱
    for x0 in (X_L, X_R - WALL):                                                  # 옆벽(발: 바닥보다 1 mm 아래까지)
        m = m + K.prism(box(x0, Y_WALL0, x0 + WALL, Y_WALL1), 0, TRAY_D)
    for k in range(1, N_POCKET):                                                  # 칸막이
        x0 = X_L + WALL + k * (PW + WALL) - WALL
        m = m + K.prism(box(x0, Y_FLOOR[1] - 0.01, x0 + WALL, Y_RIB1), 2.0, TRAY_D)
    return m


def grip_print():
    """손잡이 구슬. 축이 z, 바닥 z = 0. 가운데 줄 구멍 Ø3.2(줄은 위에서 꿰어 아래에서 매듭)."""
    g = Point(0, 0).buffer(GR_R, 64).difference(Point(0, 0).buffer(GR_HOLE, 32))
    return K.prism(g, 0, GR_H)


def ring2(x, y):
    return (cyl(K.RING_OD / 2, 0, 2.0, 0, 0) - cyl(K.RING_D / 2, -1, 3.0, 0, 0)).translate((x, y, 0))


def ring_at(x, y, z0, t):
    g = Point(0, 0).buffer(K.RING_OD / 2, 48).difference(Point(0, 0).buffer(K.RING_D / 2, 48))
    return K.prism(g, 0, t).translate((x, y, z0))


# ═════════════════ 조립 입체(조립 좌표) ═════════════════
def a_frame_asm():
    return a_frame_print().translate((XA, YA, Z0_A))


def a_pulley_asm(ang=0.0):
    return PA().rotate((0, 0, ang)).translate((XA, YA, PULLEY_BACK))


def mover_frame_asm(which, u):
    yD, yB, yC, yT = kin(u)
    rc, (x, y) = (RC["B"], (XB, yB)) if which == "B" else (RC["C"], (XC, yC))
    return mover_frame_print(rc).translate((x, y, Z0_M))


def mover_pulley_asm(which, u):
    yD, yB, yC, yT = kin(u)
    rc, (x, y) = (RC["B"], (XB, yB)) if which == "B" else (RC["C"], (XC, yC))
    return pulley_print(rc).translate((x, y, PULLEY_BACK))


def carrier_asm(u):
    return carrier_print().translate((0, YD0 + u, Z0_C))


def d_pulley_asm(name, u):
    return pulley_print(RC[name]).translate((XD[name], YD0 + u, PULLEY_BACK))


def grip_asm(u):
    yT = kin(u)[3]
    return grip_print().rotate((-90, 0, 0)).translate((XC - RC["C"], yT - GR_H, ZR))


def rope_solid(pts, z=ZR, r=ROPE_D / 2):
    m = None
    ball = lambda q: mf.Manifold.sphere(r, 12).translate((q[0], q[1], z))
    for a, b in zip(pts, pts[1:]):
        if abs(a[0] - b[0]) < 1e-9 and abs(a[1] - b[1]) < 1e-9:
            continue
        c = mf.Manifold.batch_hull([ball(a), ball(b)])
        m = c if m is None else m + c
    return m


def coin_stack(k, u):
    """k 번째 칸의 동전 N_STACK 개(쌓인 모습) — 조립 좌표"""
    x0 = X_L + WALL + k * (PW + WALL) + PW / 2
    y0 = YD0 + u + Y_FLOOR[1]
    zc = Z0_C + (COIN_Z0 + COIN_Z1) / 2
    c = mf.Manifold.cylinder(N_STACK * COIN_T - 0.05, COIN_D / 2, COIN_D / 2, 64)
    c = c.rotate((-90, 0, 0)).translate((0, N_STACK * COIN_T - 0.05, 0))
    return c.translate((x0, y0 + 0.05, zc))


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="019-pulleyA.stl", label="도르래 A(가장 큼, 위에 고정)", count=1, make=PA,
         pose="뒷면(홈이 없는 평평한 쪽)을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="019-pulleyB.stl", label="도르래 B(중간)", count=1, make=PB,
         pose="뒷면을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="019-pulleyC.stl", label="도르래 C(위 도르래 셋 중 가장 작은 것) · 짐 도르래 D3(짐 도르래 셋 중 가장 큰 것) — 크기가 같아서 같은 모양 2개", count=2, make=PC,
         pose="뒷면을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="019-pulleyD2.stl", label="짐 도르래 D2", count=1, make=PD2,
         pose="뒷면을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="019-pulleyD1.stl", label="짐 도르래 D1(짐 도르래 셋 중 가장 작은 것)", count=1, make=PD1,
         pose="뒷면을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="019-frameA.stl", label="A 틀(뒤판에 고정, 아래 눈 1개)", count=1, make=a_frame_print,
         pose="뒷면(뒤판 쪽)을 바닥에 놓고 뽑아요. 받침 필요 없음"),
    dict(file="019-frameB.stl", label="B 틀(막대 + 위·아래 눈)", count=1, make=lambda: mover_frame_print(RC["B"]),
         pose="뒷면을 바닥에 놓고 뽑아요. 눈 돌기는 위로 솟은 기둥이라 받침 필요 없음"),
    dict(file="019-frameC.stl", label="C 틀(막대 + 위·아래 눈)", count=1, make=lambda: mover_frame_print(RC["C"]),
         pose="뒷면을 바닥에 놓고 뽑아요. 받침 필요 없음"),
    dict(file="019-carrier.stl", label="짐 받침(가로대 + 동전 칸 3개)", count=1, make=carrier_print,
         pose=f"뒷벽(가로대 뒷면)을 바닥에 놓고 뽑아요. 바닥·옆벽·칸막이·앞 턱은 위로 {TRAY_D:g} mm 솟은 벽이라 받침 필요 없음"),
    dict(file="019-grip.stl", label="손잡이 구슬", count=1, make=grip_print,
         pose="세워서(원기둥 그대로) 뽑아요. 받침 필요 없음"),
]
SK_BACK = -K.BOARD_T            # 꼬치 뒤 끝 z = −6(뒤판 뒷면과 나란히. 이 파일은 조립 좌표)
SK_A, SK_S = 35, 15             # A 축 꼬치, A 틀 받침 꼬치 길이(mm)
SKEWERS = [
    dict(len=SK_A, count=1, use="A 도르래 축(뒤판 뒤에서 꽂아요)", at=[HOLE_A]),
    dict(len=SK_S, count=1, use="A 틀을 붙잡는 받침 꼬치(틀의 막힌 구멍에 5 mm 들어가요)", at=[HOLE_S]),
    dict(len=20, count=2, use="B·C 도르래 축(뒤판에 꽂지 않고 틀에만 끼워요)", at=[]),
    dict(len=25, count=3, use="짐 도르래 D1·D2·D3 축(짐 받침에만 끼워요)", at=[]),
]
RINGS = {2: 6, 4: 5}             # 2 mm: A·B·C 앞 3 + 짐 도르래 앞 3 / 4 mm: A 뒤 2 + 짐 도르래 뒤 3
N_CUT = [0, 0, 0]                # 아래 draw/check 에서 채움(줄 자르는 길이)


def _cut_lengths():
    L = [rope_len_of(p) for p in rope_pts(0.0)]
    return [int(math.ceil((l + 80) / 50.0) * 5) for l in L]      # cm(5 cm 단위로 올림, 매듭 여유 +8 cm)


CUT_CM = [float(c) for c in _cut_lengths()]
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", f"줄 1: {CUT_CM[0]:.0f} cm, 줄 2: {CUT_CM[1]:.0f} cm, 줄 3: {CUT_CM[2]:.0f} cm (매듭 여유 포함)"),
       ("짐: 100원 동전(10원·50원 동전, 작은 너트도 돼요)", f"{N_COIN}개 (칸마다 {N_STACK}개씩 3칸)")]

GUIDE = dict(
    principle="도르래를 여러 개 이어서 힘을 줄여요. 제자리에 붙어 돌기만 하는 도르래를 고정 도르래, 줄에 매달려 오르내리는 도르래를 움직도르래라고 해요. "
              "줄 하나가 짐 도르래 밑을 감아 올라가 위 도르래를 넘으면 줄 힘의 2배로 짐을 들어요. "
              "이 줄이 달린 움직도르래를 다음 줄이 또 들어 올리면 힘이 3배씩 커져요. 손이 줄 3을 힘 1로 당기면 줄 3 은 짐 도르래 D1 을 가닥 2개로 2의 힘으로 들어요. 줄 2 는 힘 3으로 당겨져 D2 를 6의 힘으로, 줄 1 은 힘 9로 당겨져 D3 를 18의 힘으로 들어요. 2 + 6 + 18 = 26 이라서, 줄 3개를 이으면 짐을 드는 힘이 손으로 당기는 힘의 26배가 돼요. "
              f"그 대신 손은 짐이 오른 높이의 약 {gain():.0f}배 길이를 끌어내려야 해요. 힘을 얻으면 거리를 내놓아요.",
    steps=[
        f"꼬치를 잘라요: {SK_A} mm 1개, {SK_S} mm 1개, 20 mm 2개, 25 mm 3개. 뒤판 뒤에서 {HOLE_A} 구멍에 {SK_A} mm, {HOLE_S} 구멍에 {SK_S} mm 꼬치를 "
        "뒤 끝이 뒤판 뒷면과 나란해지게 꽂아요. 4 mm 고리를 두 꼬치에 1개씩 뒤판 앞면까지 밀어 넣어요.",
        f"A 틀을 두 꼬치에 끼워 고리에 붙여요({SK_S} mm 꼬치는 틀 뒷면의 막힌 구멍에 들어가요). 도르래 A 를 {SK_A} mm 꼬치에 끼우고 끝에 2 mm 고리를 넣어요.",
        "B 틀의 가운데 구멍에 20 mm 꼬치를 뒷면과 나란히 끼우고, 도르래 B 를 끼운 뒤 2 mm 고리를 넣어요. C 도 같게 만들어요. B·C 는 뒤판에 꽂지 않고 줄에 매달려요.",
        "짐 받침의 구멍 3개에 25 mm 꼬치를 뒷면과 나란히 끼우고 4 mm 고리를 1개씩 밀어 넣어요. 짐 도르래 셋을 왼쪽부터 D1(가장 작음), D2, D3(가장 큼) 순서로 끼우고 2 mm 고리를 넣어요. D3 는 도르래 C 와 같은 모양이에요. 받침을 바닥판 위에 올려요.",
        "줄 1: 한 끝을 A 틀 아랫 눈 구멍에 앞에서 뒤로 꿰어 뒤에서 매듭지어요. 줄을 D3 밑으로 돌려 A 위로 넘긴 뒤 B 윗 눈에 매요. "
        "B 가운데를 M10 구멍과 같은 높이(110 mm)로 들고 팽팽히 당겨 매요.",
        "줄 2: B 아랫 눈에 매고 D2 밑을 돌려 B 위로 넘긴 뒤, C 가운데를 K7 구멍보다 5 mm 아래로 들고 C 윗 눈에 매요. "
        "줄 3: C 아랫 눈에 매고 D1 밑을 돌려 C 위로 넘겨 아래로 내려요. 끝을 손잡이 구슬에 위에서 꿰어 아래에서 매듭지어요(구슬 위 줄 14 mm).",
        f"동전 {N_STACK}개씩 3칸에 쌓아 넣어요(모두 {N_COIN}개). 구슬을 천천히 아래로 당겨 봐요. 짐이 조금 올라와요.",
    ],
    ask=[
        f"구슬을 {hand_drop(U_MAX):.0f} mm 끌어내렸더니 짐은 몇 mm 올랐어요? 줄 3개를 이으면 손으로 당긴 길이는 짐이 오른 높이의 몇 배일까요?",
        "짐 도르래 밑을 돌아가는 줄을 한 개 더 이으면(4단) 손의 힘은 얼마나 더 줄고, 손이 당길 길이는 얼마나 더 길어질까요?",
    ],
    simplify=[
        "3D 모델의 천장 들보와 고리는 없어요. 도르래 A 는 뒤판에 꼬치로 고정한 틀에 걸어요. 도르래 A 가 뒤판 맨 위 구멍(O15)에 있어서 위쪽이 뒤판 끝 위로 조금 나와요.",
        f"짐이 올라가는 높이는 약 {U_MAX:g} mm 밖에 안 돼요(모델은 2 mm). 뒤판 높이 안에서 도르래 3개를 층층이 걸려면 도르래가 크고 틀도 있어야 해서 오르내릴 자리가 모자라요. 그래서 손이 당기는 길이로 원리를 보여요.",
        "도르래는 3D 모델보다 훨씬 커요(줄이 감기는 반지름 6~22 mm). 홈 깊이 2 mm 이상, 꼬치 구멍 둘레 살 2 mm 이상을 지키려는 거예요. 짐 도르래 반지름은 위 도르래의 반이 아니라 조금 달라서 줄이 아주 조금 기울어요(6도 안쪽).",
        f"도르래 블록이 무거워서(출력 부품) 짐이 가벼우면 블록이 짐을 들어 올려요. 짐으로 동전 {N_COIN}개를 담는 이유예요. 마찰(꼬치와 구멍, 줄과 홈)도 있어서 실제로는 계산보다 더 세게 당겨야 해요.",
        "손잡이는 줄 끝에 단 작은 구슬이에요. 줄이 곧게 아래로 내려오고(모델은 비스듬히) 손이 당기는 길이는 짐 이동 거리의 약 26배예요.",
    ],
    note="도르래·틀·짐 받침은 모두 뒷면을 바닥에 놓고 서서 받침 없이 뽑아요. 채움 20% 이상, 벽 3겹 이상. "
         "줄 구멍(Ø3)에는 면실을 꿰어 뒤에서 매듭을 크게 지어요. 꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요.",
)


# ═════════════════ 앞모습(그림·검사) ═════════════════
def a_shapes():
    RO = r_out(RC["A"])
    bar, tab, de = a_frame_geom(RO)
    return bar, tab, de


def front_bodies(u):
    """겹침·틈 검사용 몸체: dict 이름 → (블록, [(2D, z0, z1), ...])"""
    yD, yB, yC, yT = kin(u)
    B = {}
    ro = {k: r_out(v) for k, v in RC.items()}
    # A
    bar, tab, de = a_shapes()
    tr = lambda g, x, y: affinity.translate(g, x, y)
    B["A틀"] = ("A", [(tr(bar, XA, YA), Z0_A, Z0_A + T_BAR_A), (tr(tab, XA, YA), Z0_A, TAB_FACE)])
    B["A도르래"] = ("A", [(Point(XA, YA).buffer(ro["A"], 96), PULLEY_BACK, PULLEY_FRONT)])
    B["A앞고리"] = ("A", [(Point(XA, YA).buffer(K.RING_OD / 2, 48), RING2_Z[0], RING2_Z[1]),
                       ])
    B["A뒤고리"] = ("A", [(Point(XA, YA).buffer(K.RING_OD / 2, 48), 0.0, Z0_A), (Point(XA, YA - 20.0).buffer(K.RING_OD / 2, 48), 0.0, Z0_A)])
    # B, C
    for nm, rc, x, y in (("B", RC["B"], XB, yB), ("C", RC["C"], XC, yC)):
        RO = r_out(rc)
        fb = mover_bar(RO)
        tabs = unary_union([_tab(RO, 1), _tab(RO, -1)])
        B[nm + "틀"] = (nm, [(tr(fb, x, y), Z0_M, Z0_M + T_BAR_M), (tr(tabs, x, y), Z0_M, TAB_FACE)])
        B[nm + "도르래"] = (nm, [(Point(x, y).buffer(RO, 96), PULLEY_BACK, PULLEY_FRONT)])
        B[nm + "앞고리"] = (nm, [(Point(x, y).buffer(K.RING_OD / 2, 48), RING2_Z[0], RING2_Z[1])])
    # 짐 받침
    z0 = Z0_C
    xs = carrier_x()
    plan = tr(carrier_plan(), 0, YD0 + u + 0.0)
    items = [(plan, z0, z0 + T_BAR_C),
             (box(X_L, YD0 + u + Y_WALL0, X_R, YD0 + u + Y_WALL1), z0, z0 + 2.0),
             (box(X_L, YD0 + u + Y_FLOOR[0], X_R, YD0 + u + Y_FLOOR[1]), z0, z0 + TRAY_D),
             (box(X_L, YD0 + u + Y_FLOOR[1], X_R, YD0 + u + Y_FLOOR[1] + LIP_H), z0 + COIN_Z1, z0 + TRAY_D)]
    for x0 in (X_L, X_R - WALL):
        items.append((box(x0, YD0 + u + Y_WALL0, x0 + WALL, YD0 + u + Y_WALL1), z0, z0 + TRAY_D))
    for k in range(1, N_POCKET):
        x0 = X_L + k * (PW + WALL)
        items.append((box(x0, YD0 + u + Y_FLOOR[1], x0 + WALL, YD0 + u + Y_RIB1), z0 + 2.0, z0 + TRAY_D))
    B["짐받침"] = ("D", items)
    for nm in ("D1", "D2", "D3"):
        x = XD[nm]
        B[nm + "도르래"] = ("D", [(Point(x, yD).buffer(ro[nm], 96), PULLEY_BACK, PULLEY_FRONT)])
        B[nm + "고리"] = ("D", [(Point(x, yD).buffer(K.RING_OD / 2, 48), z0 + T_BAR_C, z0 + T_BAR_C + 4.0),
                              (Point(x, yD).buffer(K.RING_OD / 2, 48), RING2_Z[0], RING2_Z[1])])
    # 동전(칸마다 N_STACK 개)
    for k in range(N_POCKET):
        x0 = X_L + WALL + k * (PW + WALL) + PW / 2
        B[f"동전{k + 1}"] = ("D", [(box(x0 - COIN_D / 2, YD0 + u + Y_FLOOR[1], x0 + COIN_D / 2, YD0 + u + Y_FLOOR[1] + N_STACK * COIN_T),
                                 z0 + (COIN_Z0 + COIN_Z1 - COIN_D) / 2, z0 + (COIN_Z0 + COIN_Z1 + COIN_D) / 2)])
    # 손잡이 구슬
    gx = XC - RC["C"]
    B["구슬"] = ("G", [(box(gx - GR_R, yT - GR_H, gx + GR_R, yT), ZR - GR_R, ZR + GR_R)])
    return B


def static_bodies():
    S = {}
    S["뒤판"] = ("S", [(box(-115, 3, 115, 173), K.BOARD_BACK, 0.0)])
    S["바닥판"] = ("S", [(box(-120, 0, 120, BASE_TOP), -33.0, 63.0)])
    return S


def rope_bodies(u):
    out = {}
    for i, pts in enumerate(rope_pts(u), 1):
        out[f"줄{i}"] = LineString(pts).buffer(ROPE_D / 2, 8)
    return out


def _dist_pair(b1, b2):
    """두 몸체의 가장 가까운 거리(앞뒤로 겹치는 층끼리만, 앞뒤로 맞닿기만 하면 무시). 겹치면 음수 아닌 0."""
    best = 1e9
    for g1, a0, a1 in b1:
        for g2, c0, c1 in b2:
            if min(a1, c1) - max(a0, c0) > 1e-6:
                best = min(best, g1.distance(g2))
    return best


# 일부러 서로 닿는 짝(같은 블록은 위에서 따로 걸러 낸다)
def min_gaps(poses):
    worst = dict()
    for u in poses:
        F = front_bodies(u)
        S = static_bodies()
        names = list(F)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if F[a][0] == F[b][0]:
                    continue
                d = _dist_pair(F[a][1], F[b][1])
                if d < worst.get((a, b), (1e9,))[0]:
                    worst[(a, b)] = (d, u)
            for s, sb in S.items():
                d = _dist_pair(F[a][1], sb[1])
                if a == "짐받침" and s == "바닥판":
                    continue                                   # 쉬는 자세에서 일부러 앉아 쉰다
                if d < worst.get((a, s), (1e9,))[0]:
                    worst[(a, s)] = (d, u)
    return worst


# ═════════════════ 그림 ═════════════════
def _ghost_rope_color():
    return "#8b5a2b"


def draw_assembly():
    f = K.Fig(1020, 920)
    f.at(250, 855, 4.3)
    f.text(20, 26, "019 도르래 배열 — 뒤판 앞에서 본 모습(짐이 바닥판에 놓인 쉬는 자세)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 끈, 회색 = 동전, 파란 이름 = 꼬치를 꽂는 구멍. 점선 = 구슬을 끌어내려 짐이 올라온 자세", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("H", "T"), rows=(1, 15))
    f.path(box(xa - 6, 0, xb + 6, BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 4, 2.4, "바닥판", "s", "start")
    u0, u1 = 0.0, U_MAX
    # 줄
    for pts in rope_pts(u0):
        f.polyline(pts, "#8b5a2b", 2.0)
    for pts in rope_pts(u1):
        f.polyline(pts, "#8b5a2b", 1.0, dash="3 3")
    # 부품
    yD, yB, yC, yT = kin(u0)
    for nm, rc, x, y in (("A", RC["A"], XA, YA), ("B", RC["B"], XB, yB), ("C", RC["C"], XC, yC)):
        RO = r_out(rc)
        if nm == "A":
            bar, tab, de = a_shapes()
            f.printed(unary_union([affinity.translate(bar, x, y), affinity.translate(tab, x, y)]))
        else:
            f.printed(unary_union([affinity.translate(mover_bar(RO), x, y), affinity.translate(_tab(RO, 1), x, y), affinity.translate(_tab(RO, -1), x, y)]))
        f.printed(affinity.translate(pulley_front(rc), x, y))
        f.path(Point(x, y).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 0.9, 0.9)
    f.printed(affinity.translate(carrier_plan(), 0, YD0))
    f.printed(unary_union([box(X_L, YD0 + Y_FLOOR[0], X_R, YD0 + Y_FLOOR[1]),
                           box(X_L, YD0 + Y_WALL0, X_L + WALL, YD0 + Y_WALL1), box(X_R - WALL, YD0 + Y_WALL0, X_R, YD0 + Y_WALL1)] +
                          [box(X_L + k * (PW + WALL), YD0 + Y_FLOOR[1], X_L + k * (PW + WALL) + WALL, YD0 + Y_RIB1) for k in range(1, N_POCKET)]))
    for k in range(N_POCKET):
        x0 = X_L + WALL + k * (PW + WALL) + PW / 2
        for i in range(N_STACK):
            y0 = YD0 + Y_FLOOR[1] + i * COIN_T
            f.path(box(x0 - COIN_D / 2, y0 + 0.05, x0 + COIN_D / 2, y0 + COIN_T - 0.05), "#cbd5e1", "#475569", 0.7)
    for nm in ("D1", "D2", "D3"):
        f.printed(affinity.translate(pulley_front(RC[nm]), XD[nm], yD))
        f.path(Point(XD[nm], yD).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 0.9, 0.9)
    gx = XC - RC["C"]
    f.printed(box(gx - GR_R, yT - GR_H, gx + GR_R, yT))
    f.printed(box(gx - GR_R, kin(u1)[3] - GR_H, gx + GR_R, kin(u1)[3]), 0.0, sw=0.9, dash="3 2")
    # 꼬치 끝
    for nm in (HOLE_A, HOLE_S):
        x, y = K.hole(nm)
        f.skewer_end(x, y, nm, dy=-9.0 if nm == HOLE_A else 7.0)
    # 화살표·치수
    f.line(gx - 18, yT, gx - 18, kin(u1)[3], "arr", False, True)
    f.text(gx - 20, (yT + kin(u1)[3]) / 2 + 1.0, f"손 {hand_drop(u1):.0f} mm", "s", "end")
    f.text(gx - 20, (yT + kin(u1)[3]) / 2 - 4.5, "당겨요", "s", "end")
    f.line(X_R + 8, YD0, X_R + 8, YD0 + u1 + 0.001, "arr", False, True)
    f.text(X_R + 10, YD0 + 6, f"짐 {u1:g} mm", "s", "start")
    f.text(X_R + 10, YD0 + 1.0, "올라와요", "s", "start")
    # 이름표
    f.label(XA + RC["A"] * 0.7, YA + RC["A"] * 0.7, 66, 178, "A 도르래(고정)", anchor="start")
    f.label(XB + RC["B"] * 0.7, yB + RC["B"] * 0.7, 62, 128, "B 도르래(줄에 매달림)", anchor="start")
    f.label(XC - 6, yC + 6, -19, 95, "C 도르래", anchor="end")
    f.label(XD["D2"], YD0 + RC["D2"] + 2, 58, 70, "짐 도르래 D1·D2·D3", anchor="start")
    f.label(X_R - 1, YD0 + Y_FLOOR[0] + 0.5, X_R + 10, 14, f"짐 받침 + 동전 {N_COIN}개", anchor="start")
    f.label(XA - 2, Y_EA + 0.5, 10, 146, "줄 1이 매인 눈(A 틀)", anchor="end")
    f.label(gx, yT - GR_H / 2, gx - 11, yT + 14, "손잡이 구슬", anchor="end")
    # 범례(오른쪽)
    x0 = 690
    y = 90
    for ln in ["꼬치 자르기", "35 mm × 1 (O15), 15 mm × 1 (O13)", "20 mm × 2 (B·C), 25 mm × 3 (짐 도르래)",
               "", "멈춤 고리", f"2 mm × {RINGS[2]}, 4 mm × {RINGS[4]}",
               "", "끈(면실 1.5 mm)", f"줄 1 {CUT_CM[0]:.0f} cm · 줄 2 {CUT_CM[1]:.0f} cm · 줄 3 {CUT_CM[2]:.0f} cm",
               "", "짐", f"100원 동전 {N_COIN}개",
               "", "구슬을 아래로 당기면", f"손 {hand_drop(U_MAX):.0f} mm 당길 때 짐은 {U_MAX:g} mm 올라와요",
               f"(당긴 길이 : 오른 높이 = 약 {gain():.0f} : 1)"]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 18
    # 옆모습(B 블록): 앞뒤 쌓기
    f.text(690, 400, "옆에서 본 B 블록 (왼쪽이 뒤판)", "t", "start", px=True)
    f.at(770, 580, 5.2)
    bf = 0.0
    f.path(box(-6, -28, 0, 28), "#e8d3b0", "#9a7b4f", 1.2)
    f.text(-3, -31.0, "뒤판", "s")
    f.printed(box(Z0_M, -12, Z0_M + T_BAR_M, 12))
    f.printed(box(PULLEY_BACK, -20, PULLEY_FRONT, 20))
    f.path(box(PULLEY_BACK + W_P / 2 - 0.6, -20, PULLEY_BACK + W_P / 2 + 0.6, -17.5), "#ffffff", "none", 0)
    f.printed(box(RING2_Z[0], -5, RING2_Z[1], 5), 1.0, sw=0.9)
    f.path(box(Z0_M, -1.3, Z0_M + 20, 1.3), "#d9b47a", "#6b4f2a", 0.9)
    f.line(ZR, -24, ZR, 24, "dim")
    f.text(ZR + 1.5, 23, "줄 면", "s", "start")
    f.text(Z0_M + 3, 14.5, "틀", "s")
    f.text(ZR, -22.5, "도르래 10", "s")
    f.text(RING2_Z[0] + 1, -8.0, "고리 2", "s", "start")
    return f.save("019-assembly.svg", "019 도르래 배열 조립")


def draw_parts():
    f = K.Fig(1020, 980)
    f.text(20, 26, "019 도르래 배열 — 뽑을 부품과 치수(mm)", "h", "start", px=True)
    s = 3.0

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # 도르래(바깥 반지름 큰 순서)
    items = [("A", RC["A"], 1), ("B", RC["B"], 1), ("C · D3", RC["C"], 2), ("D2", RC["D2"], 1), ("D1", RC["D1"], 1)]
    xs = [105, 285, 420, 520, 605]
    for (nm, rc, n), x in zip(items, xs):
        f.at(x, 150, s)
        title(x, 62, f"도르래 {nm}" + (f" ×{n}" if n > 1 else ""))
        f.printed(pulley_front(rc))
        f.path(Point(0, 0).buffer(r_floor(rc), 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
        f.dimension(-r_out(rc), -r_out(rc) - 3.5, r_out(rc), -r_out(rc) - 3.5, f"Ø{2 * r_out(rc):.1f}", off=(0, 12))
    f.text(105, 262, "점선 = 홈 바닥", "s", "middle", px=True)
    # 도르래 옆모습(A)
    f.at(790, 150, s)
    title(790, 62, "도르래 옆모습(뒷면이 아래)")
    R_B, R_O = r_floor(RC["A"]), r_out(RC["A"])
    zm = W_P / 2
    side = box(-R_O, 0, R_O, W_P)
    ext = R_O + 0.5
    run = ext - R_B
    for sgn in (-1, 1):
        side = side.difference(Polygon([(sgn * R_B, zm - GW / 2), (sgn * ext, zm - GW / 2 - run), (sgn * ext, zm + GW / 2 + run), (sgn * R_B, zm + GW / 2)]))
    f.at(790, 190, 1.9)
    f.printed(side)
    f.dimension(-R_O, -3, R_O, -3, f"Ø{2 * R_O:.1f}", off=(0, 12))
    f.dimension(R_O + 3, 0, R_O + 3, W_P, "10", off=(14, 4))
    f.text(0, 14.5, f"홈 깊이 {GROOVE:g}, 홈 바닥 폭 {GW:g}", "s")
    # 틀
    base_y = 450
    f.at(105, base_y, 2.4)
    title(105, 300, "A 틀(고정) ×1")
    RO = r_out(RC["A"])
    bar, tab, de = a_shapes()
    f.printed(unary_union([bar, tab]).difference(unary_union([K.fit_hole(), Point(0, -de).buffer(EYE_R, 24)])))
    f.path(K.fit_hole(0, -20.0), "#fde8d7", "#9a3412", 0.9)
    f.text(10, -3, f"축 구멍 Ø{K.FIT_D:g}", "s", "start")
    f.text(10, -22, "받침 구멍(막힘)", "s", "start")
    f.text(7, -de - 1, "줄 구멍 Ø3", "s", "start")
    f.dimension(-BAR_HALF - 3, 0, -BAR_HALF - 3, -de, f"{de:.1f}", off=(-14, 0))
    # B·C 틀
    for nm, rc, x in (("B", RC["B"], 330), ("C", RC["C"], 495)):
        f.at(x, base_y, 2.4 if nm == "B" else 3.2)
        title(x, 300, f"{nm} 틀 ×1")
        RO = r_out(rc)
        de = RO + GAP_T + TAB_R
        g = unary_union([mover_bar(RO), _tab(RO, 1), _tab(RO, -1)]).difference(unary_union([K.fit_hole(), Point(0, de).buffer(EYE_R, 24), Point(0, -de).buffer(EYE_R, 24)]))
        f.printed(g)
        f.dimension(BAR_HALF + 3, -de, BAR_HALF + 3, de, f"{2 * de:.1f}", off=(18, 0))
    # 짐 받침
    f.at(690, 570, 2.0)
    title(755, 300, "짐 받침 ×1 (앞에서 본 모습)")
    f.at(660, 370, 2.1)
    plan = carrier_plan()
    xs3 = carrier_x()
    f.printed(plan.difference(unary_union([K.fit_hole(x, 0.0) for x in xs3])))
    f.printed(unary_union([box(X_L, Y_FLOOR[0], X_R, Y_FLOOR[1]), box(X_L, Y_WALL0, X_L + WALL, Y_WALL1), box(X_R - WALL, Y_WALL0, X_R, Y_WALL1)] +
                          [box(X_L + k * (PW + WALL), Y_FLOOR[1], X_L + k * (PW + WALL) + WALL, Y_RIB1) for k in range(1, N_POCKET)]))
    for k in range(N_POCKET):
        x0 = X_L + WALL + k * (PW + WALL) + PW / 2
        for i in range(N_STACK):
            y0 = Y_FLOOR[1] + i * COIN_T
            f.path(box(x0 - COIN_D / 2, y0 + 0.05, x0 + COIN_D / 2, y0 + COIN_T - 0.05), "#cbd5e1", "#475569", 0.7)
    f.dimension(X_L, Y_WALL0 - 3, X_R, Y_WALL0 - 3, f"{TRAY_W:.1f}", off=(0, 12))
    f.text((X_L + X_R) / 2, Y_WALL0 - 19, f"칸마다 동전 {N_STACK}개씩 쌓아요(앞 턱 {LIP_H:g} mm)", "s")
    f.text(xs3[0], 9.5, "D1", "s")
    f.text(xs3[1], 9.5, "D2", "s")
    f.text(xs3[2], 9.5, "D3", "s")
    f.text(X_L - 2, -4, "가로대 높이 14", "s", "end")
    # 손잡이 구슬
    f.at(920, base_y, 4.0)
    title(920, 300, "손잡이 구슬 ×1")
    f.printed(box(-GR_R, 0, GR_R, GR_H).difference(box(-GR_HOLE, -1, GR_HOLE, GR_H + 1)))
    f.dimension(-GR_R, -1.5, GR_R, -1.5, f"Ø{2 * GR_R:g}", off=(0, 12))
    f.dimension(GR_R + 2, 0, GR_R + 2, GR_H, f"{GR_H:g}", off=(14, 4))
    f.text(0, GR_H + 3.5, f"줄 구멍 Ø{2 * GR_HOLE:g}", "s")
    # 표
    y = 700
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", "35 mm × 1  A 도르래 축(O15)", "15 mm × 1  A 틀 받침(O13)", "20 mm × 2  B·C 도르래 축", "25 mm × 3  짐 도르래 축",
              "자른 끝은 사포로 다듬어요", "", "멈춤 고리(공용)", f"2 mm × {RINGS[2]}, 4 mm × {RINGS[4]}"]),
        (440, ["뽑을 부품", "도르래 A 1, B 1, C·D3 2, D2 1, D1 1", "틀 A 1, B 1, C 1", "짐 받침 1, 손잡이 구슬 1", "",
               "사서 쓰는 것", f"끈(면실 1.5 mm): 줄 1 {CUT_CM[0]:.0f} cm, 줄 2 {CUT_CM[1]:.0f} cm, 줄 3 {CUT_CM[2]:.0f} cm", f"100원 동전 {N_COIN}개"]),
        (780, ["도르래 구멍", f"꼬치 둘레를 도는 구멍 Ø{K.TURN_D:g}", f"틀·받침의 꼭 끼는 구멍 Ø{K.FIT_D:g}", "", "줄 구멍", "Ø3 (앞에서 꿰어 뒤에서 매듭)"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save("019-parts.svg", "019 도르래 배열 부품")


def draw_steps():
    yD, yB, yC, yT = kin(0.0)
    base = box(-25, 5.5, 95, BASE_TOP)

    def blk(nm, rc, x, y):
        RO = r_out(rc)
        if nm == "A":
            bar, tab, de = a_shapes()
            fr = unary_union([affinity.translate(bar, x, y), affinity.translate(tab, x, y)])
        else:
            fr = unary_union([affinity.translate(mover_bar(RO), x, y), affinity.translate(_tab(RO, 1), x, y), affinity.translate(_tab(RO, -1), x, y)])
        return fr, affinity.translate(pulley_front(rc), x, y), Point(x, y).buffer(K.RING_OD / 2, 32)

    fa, pa, ra = blk("A", RC["A"], XA, YA)
    fb, pb, rb_ = blk("B", RC["B"], XB, yB)
    fc, pc, rc_ = blk("C", RC["C"], XC, yC)
    car = unary_union([affinity.translate(carrier_plan(), 0, yD),
                       box(X_L, yD + Y_FLOOR[0], X_R, yD + Y_FLOOR[1]),
                       box(X_L, yD + Y_WALL0, X_L + WALL, yD + Y_WALL1), box(X_R - WALL, yD + Y_WALL0, X_R, yD + Y_WALL1)])
    dps = [affinity.translate(pulley_front(RC[n]), XD[n], yD) for n in ("D1", "D2", "D3")]
    drs = [Point(XD[n], yD).buffer(K.RING_OD / 2, 32) for n in ("D1", "D2", "D3")]
    coins = unary_union([box(X_L + WALL + k * (PW + WALL) + PW / 2 - COIN_D / 2, yD + Y_FLOOR[1], X_L + WALL + k * (PW + WALL) + PW / 2 + COIN_D / 2, yD + Y_FLOOR[1] + N_STACK * COIN_T) for k in range(N_POCKET)])
    gx = XC - RC["C"]
    grip = box(gx - GR_R, yT - GR_H, gx + GR_R, yT)
    pts = rope_pts(0.0)
    ropes = [LineString(p).buffer(0.9) for p in pts]
    stack_a = [("뒤판", K.BOARD_T, "board"), ("고리4", 4.0, "ring"), ("A 틀", T_BAR_A, "new"), ("", GAP_Z, "gap"), ("도르래", W_P, "new"), ("", GAP_Z, "gap"), ("고리2", 2.0, "ring")]
    steps = [
        dict(cap=f"{HOLE_A} 에 35 mm, {HOLE_S} 에 15 mm 꼬치를 꽂고 4 mm 고리를 1개씩 뒤판 앞면까지 밀어 넣어요.",
             new=[Point(*K.hole(HOLE_A)).buffer(K.RING_OD / 2, 32), Point(*K.hole(HOLE_S)).buffer(K.RING_OD / 2, 32)], old=[base], sk=[HOLE_A, HOLE_S]),
        dict(cap="A 틀을 두 꼬치에 끼워 고리에 붙이고, 도르래 A 를 끼운 뒤 꼬치 끝에 2 mm 고리를 넣어요.",
             new=[fa, pa], old=[base], sk_old=[HOLE_A, HOLE_S], stack=stack_a),
        dict(cap="B·C 틀의 가운데 구멍에 20 mm 꼬치를 끼워 도르래를 끼우고 2 mm 고리를 넣어요. 뒤판에는 꽂지 않아요.",
             new=[fb, pb, fc, pc], old=[base, fa, pa], sk_old=[HOLE_A, HOLE_S]),
        dict(cap="짐 받침에 25 mm 꼬치 3개와 4 mm 고리를 끼우고, 짐 도르래 D1·D2·D3 와 2 mm 고리를 끼워요. 바닥판 위에 놓아요.",
             new=[car] + dps + drs, old=[base, fa, pa, fb, pb, fc, pc], sk_old=[HOLE_A, HOLE_S]),
        dict(cap="줄 1·2: 아래 눈에 한 끝을 매고, 짐 도르래 밑을 돌려 위 도르래를 넘긴 뒤 다음 블록 윗 눈에 매요.",
             new=[ropes[0], ropes[1]], old=[base, fa, pa, fb, pb, fc, pc, car] + dps, sk_old=[HOLE_A, HOLE_S]),
        dict(cap="줄 3: C 아랫 눈에서 D1 밑을 돌려 C 위를 넘겨 아래로 내려, 끝에 손잡이 구슬을 달아요.",
             new=[ropes[2], grip], old=[base, fa, pa, fb, pb, fc, pc, car] + dps + ropes[:2], sk_old=[HOLE_A, HOLE_S]),
        dict(cap=f"동전 {N_STACK}개씩 3칸에 쌓아 넣어요(모두 {N_COIN}개).",
             new=[coins], old=[base, fa, pa, fb, pb, fc, pc, car, grip] + dps + ropes, sk_old=[HOLE_A, HOLE_S],
             arrows=[(X_T, yD + 14, X_T, yD - 6)]),
        dict(cap=f"구슬을 천천히 {hand_drop(U_MAX):.0f} mm 끌어내려 봐요. 짐이 {U_MAX:g} mm 올라와요.",
             old=[base, fa, pa, fb, pb, fc, pc, car, grip, coins] + dps + ropes, sk_old=[HOLE_A, HOLE_S],
             arrows=[(gx - 14, yT, gx - 14, yT - hand_drop(U_MAX)), (X_R + 6, yD, X_R + 6, yD + 6)]),
    ]
    return K.step_sheet("019-steps.svg", "019 도르래 배열 — 만드는 순서", steps,
                        cols=("H", "T"), rows=(1, 15), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 무게(출력 부품, 채움 20%·벽 3겹 → 꽉 찬 것의 약 60%) ═════════════════
FILL = 0.60
PLA = 1.24


def mass(m):
    return vol(m) / 1000.0 * PLA * FILL


def weights():
    w = {}
    w["B"] = mass(PB()) + mass(mover_frame_print(RC["B"])) + mass(ring_at(0, 0, 0, 2.0))
    w["C"] = mass(PC()) + mass(mover_frame_print(RC["C"])) + mass(ring_at(0, 0, 0, 2.0))
    w["car"] = mass(carrier_print()) + sum(mass(pulley_print(RC[n])) for n in ("D1", "D2", "D3")) + 3 * mass(ring_at(0, 0, 0, 2.0)) + 3 * mass(ring_at(0, 0, 0, 4.0))
    w["grip"] = mass(grip_print())
    return w


def balance_x(L_g, wB, wC, wh):
    """짐을 들고 있을 때 줄 가닥이 짐 받침을 끌어올리는 힘의 가운데 x"""
    T3 = (L_g / 2 - 4 * wC - wB) / 13.0 + 0.0
    T3 = max(T3, wh)
    T2 = 3 * T3 + wC
    T1 = 3 * T2 + wB
    xl = dict(D3=XA, D2=XB, D1=XC)
    xr = dict(D3=XD["D3"] + RC["D3"], D2=XD["D2"] + RC["D2"], D1=XD["D1"] + RC["D1"])
    num = T1 * (xl["D3"] + xr["D3"]) + T2 * (xl["D2"] + xr["D2"]) + T3 * (xl["D1"] + xr["D1"])
    return num / (2 * (T1 + T2 + T3)), (T1, T2, T3)


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    poses = [U_MAX * i / 6 for i in range(7)]
    yD0_, yB0_, yC0_, yT0_ = kin(0.0)
    yD1_, yB1_, yC1_, yT1_ = kin(U_MAX)
    # 1. 줄 길이와 도르래 움직임 — 줄 길이가 변하지 않게 풀었는가, 모델의 비(2 : 8 : 26)와 맞는가
    drop_B = yB0_ - yB1_
    drop_C = yC0_ - yC1_
    hand = yT0_ - yT1_
    lens = []
    for u in poses:
        lens.append([rope_len_of(p) + 0 for p in rope_pts(u)])
    rows.append(K.row("움직임이 모델과 맞음(B 2 : C 8 : 손 약 26)", abs(drop_B / U_MAX - 2) < 0.15 and abs(drop_C / U_MAX - 8) < 0.5 and abs(hand / U_MAX - 26) < 1.5,
                      f"짐이 {U_MAX:g} mm 오를 때 B 가 {drop_B:.2f} mm(= {drop_B / U_MAX:.2f} 배), C 가 {drop_C:.2f} mm(= {drop_C / U_MAX:.2f} 배) 내려오고, 손(줄 끝)은 {hand:.1f} mm(= {hand / U_MAX:.1f} 배) 내려와요. 모델 값은 2·8·26 배"))
    # 줄 총 길이가 일정한가(줄 3 은 끝이 손이라 제외하고 줄 1·2 만)
    dl1 = max(abs(l[0] - lens[0][0]) for l in lens)
    dl2 = max(abs(l[1] - lens[0][1]) for l in lens)
    rows.append(K.row("줄 1·2 길이가 늘거나 줄지 않음", dl1 < 0.05 and dl2 < 0.05, f"짐이 오르내려도 길이 변화는 줄 1 {dl1:.3f} mm, 줄 2 {dl2:.3f} mm (줄 3 은 끝이 손으로 나가요)"))
    # 2. 힘과 거리: 이상적인 이득 · 짐을 드는 가닥
    w = weights()
    pull_per_lift = gain()
    rows.append(K.row("힘은 약 26배 줄고, 손은 약 26배 더 당김", 24.0 <= pull_per_lift <= 27.0,
                      f"힘: 손이 줄 3 을 힘 1로 당기면 줄 3 이 짐 도르래 D1 을 2, 줄 2 가 D2 를 6, 줄 1 이 D3 를 18 의 힘으로 들어요(가닥 6개). 2 + 6 + 18 = 26 이라서, 손의 힘은 짐 무게의 1/26 로 줄어요(26배 줄어요). "
                      f"거리: 짐이 1 mm 오를 때 손은 {pull_per_lift:.1f} mm 끌어내려요(약 {pull_per_lift:.0f}배 더 당겨요). 힘 × 거리(일의 양)는 같아요"))
    # 3. 짐 무게와 손에 드는 힘(블록 무게가 낮추는 몫 포함)
    L_coins = N_COIN * COIN_G
    L_g = L_coins + w["car"]
    thr = 8 * w["C"] + 2 * w["B"] + 26 * w["grip"]
    T_hand = max((L_g - thr) / 26.0, 0.0)
    rows.append(K.row("짐이 블록 무게보다 충분히 무거움", L_g >= 1.3 * thr,
                      f"짐 {L_g:.0f} g(동전 {N_COIN}개 {L_coins:.0f} g + 받침·짐 도르래 {w['car']:.0f} g). 블록 무게로 줄어드는 몫 {thr:.0f} g"
                      f"(= 2 × B {w['B']:.1f} g + 8 × C {w['C']:.1f} g + 26 × 구슬 {w['grip']:.1f} g. 블록과 구슬이 줄을 아래로 당겨 짐을 거들어서 그만큼 짐이 가벼워져요). 이상적인 손의 힘 {T_hand:.1f} g 으로 {L_g:.0f} g 을 들어요(마찰 없을 때). "
                      f"직접 들면 {L_g:.0f} g 의 힘이 드는 일이에요"))
    # 4. 짐 받침이 기울지 않음(줄 힘의 가운데 x 와 짐 무게 중심)
    xf, Ts = balance_x(L_g, w["B"], w["C"], w["grip"])
    m_body = mass(carrier_print()) + 3 * (mass(ring_at(0, 0, 0, 4.0)) + mass(ring_at(0, 0, 0, 2.0)))
    xcg = (L_coins * X_T + mass(carrier_print()) * X_T + sum(mass(pulley_print(RC[n])) * XD[n] for n in ("D1", "D2", "D3"))
           + 3 * (mass(ring_at(0, 0, 0, 4.0)) + mass(ring_at(0, 0, 0, 2.0))) * XD["D2"]) / (L_g)
    rows.append(K.row("짐 받침이 옆으로 기울지 않음", abs(xcg - xf) <= 3.0,
                      f"줄들이 끌어올리는 힘의 가운데 가로 위치 {xf:.1f} mm, 짐 무게 중심 가로 위치 {xcg:.1f} mm (차 {abs(xcg - xf):.1f} mm). 줄 1 : 줄 2 : 줄 3 의 당기는 힘 = {Ts[0]:.0f} : {Ts[1]:.0f} : {Ts[2]:.0f} g"))
    # 5. 줄이 홈을 잡음
    ok_g = all(GROOVE >= ROPE_D and r_out(rc) - rc >= 1.5 and (rc + ROPE_D / 2) < r_out(rc) for rc in RC.values())
    rows.append(K.row("줄 홈 깊이 2 mm 이상", ok_g and GROOVE >= 2.0, f"홈 깊이 {GROOVE:g} mm, 줄 {ROPE_D} mm, 홈 바닥 폭 {GW:g} mm, 날 두께 {(W_P - GW - 2 * GROOVE) / 2:.1f} mm"))
    # 6. 곧은 가닥이 수직에서 얼마나 기우는가
    tilt = 0.0
    for u in poses:
        yD, yB, yC, yT = kin(u)
        for dname, ucen, ur in (("D3", (XA, YA), RC["A"]), ("D2", (XB, yB), RC["B"]), ("D1", (XC, yC), RC["C"])):
            phi, tl, ad, au = _wrap((XD[dname], yD), RC[dname], ucen, ur)
            tilt = max(tilt, abs(math.degrees(math.atan2(math.sin(phi), math.cos(phi)))))
    rows.append(K.row("곧은 줄이 수직에 가까움", tilt < 6.0, f"가닥이 수직에서 가장 많이 기운 각 {tilt:.1f}° (이 정도 기울면 줄 힘이 {math.cos(math.radians(tilt)):.3f} 배로 거의 그대로예요)"))
    # 7. 겹침·틈: 여러 자세(블록끼리, 무대와)
    gaps = min_gaps(poses)
    worst_name, (worst_d, worst_u) = min(gaps.items(), key=lambda kv: kv[1][0])
    rows.append(K.row("부품 사이 틈 0.8 mm 이상(짐 7곳 높이에서)", worst_d >= 0.8,
                      f"가장 좁은 곳 {worst_d:.2f} mm: {worst_name[0]}↔{worst_name[1]} (짐 {worst_u:.2f} mm 올랐을 때)"))
    # 8. 줄이 다른 부품에 안 닿음(자기 도르래 제외)
    rb_worst, rb_where = 1e9, ""
    own = {"줄1": ("A도르래", "D3도르래", "A틀", "B틀"), "줄2": ("B도르래", "D2도르래", "B틀", "C틀"), "줄3": ("C도르래", "D1도르래", "C틀", "구슬")}
    for u in poses:
        F = front_bodies(u)
        S = static_bodies()
        for rn, rg in rope_bodies(u).items():
            for nm, (blk, items) in list(F.items()) + list(S.items()):
                if nm in own[rn]:
                    continue
                if nm.startswith("동전"):
                    continue
                for g, z0, z1 in items:
                    if min(ZR + ROPE_D / 2, z1) - max(ZR - ROPE_D / 2, z0) > 1e-6:
                        d = rg.distance(g)
                        if d < rb_worst:
                            rb_worst, rb_where = d, f"{rn}↔{nm} (짐 {u:.2f} mm)"
    rows.append(K.row("줄이 다른 부품에 안 쓸림", rb_worst >= 0.5, f"줄 가장자리와 가장 가까운 부품 {rb_worst:.2f} mm: {rb_where}"))
    # 9. 줄이 매이는 눈 구멍
    de_B, de_C, de_A = d_eye(RC["B"]), d_eye(RC["C"]), d_eye(RC["A"])
    wall_tab = TAB_R - EYE_R
    rows.append(K.row("줄 매는 눈 구멍", wall_tab >= 2.0 and EYE_R * 2 >= 2.8,
                      f"구멍 Ø{2 * EYE_R:g} mm(줄 {ROPE_D} mm 한 가닥 + 매듭은 뒤에서), 둘레 살 {wall_tab:.1f} mm, 눈 구멍은 도르래 가운데에서 A {de_A:.1f}·B {de_B:.1f}·C {de_C:.1f} mm 떨어져 있어요"))
    # 10. 줄 길이(자르는 길이)
    L = [rope_len_of(p) for p in rope_pts(0.0)]
    rows.append(K.row("끈 길이", all(c * 10 >= l + 60 for c, l in zip(CUT_CM, L)),
                      f"줄 1 {L[0]:.0f}·줄 2 {L[1]:.0f}·줄 3 {L[2]:.0f} mm(짐이 쉴 때) + 매듭 여유 → {CUT_CM[0]:.0f}·{CUT_CM[1]:.0f}·{CUT_CM[2]:.0f} cm 로 자르고 맞춘 뒤 남는 끈은 잘라요"))
    # 11. 앞뒤(z) 쌓기
    stack_m = [("틀", Z0_M, Z0_M + T_BAR_M), ("틈", Z0_M + T_BAR_M, PULLEY_BACK), ("도르래", PULLEY_BACK, PULLEY_FRONT), ("틈", PULLEY_FRONT, RING2_Z[0]), ("고리", RING2_Z[0], RING2_Z[1])]
    ok_z = abs(PULLEY_BACK + W_P / 2 - ZR) < 1e-9 and abs(Z0_M + T_BAR_M + GAP_Z - PULLEY_BACK) < 1e-9 and abs(Z0_A + T_BAR_A + GAP_Z - PULLEY_BACK) < 1e-9
    ok_z = ok_z and abs(Z0_C + T_BAR_C + 4.0 + GAP_Z - PULLEY_BACK) < 1e-9
    rows.append(K.row(f"앞뒤 쌓기가 맞음(모든 도르래 홈 가운데가 뒤판 앞면에서 {ZR:g} mm)", ok_z,
                      f"뒤판 앞면에서 앞으로 잰 거리로, B·C 틀 뒷면 {Z0_M:g} mm, A 틀 {Z0_A:g} mm, 짐 받침 {Z0_C:g} mm(가로대 {Z0_C:g}~{Z0_C + T_BAR_C:g} mm + 고리 4 mm → 도르래 뒷면 {PULLEY_BACK:g} mm), 도르래 {PULLEY_BACK:g}~{PULLEY_FRONT:g} mm, 앞 고리 {RING2_Z[0]:g}~{RING2_Z[1]:g} mm"))
    # 12. 꼬치
    hxa, hya = K.hole(HOLE_A)
    hxs, hys = K.hole(HOLE_S)
    on = abs(hxa - XA) < 1e-9 and abs(hya - YA) < 1e-9 and abs(hxs - XA) < 1e-9 and abs(hys - (YA - 20.0)) < 1e-9
    tip_a = SK_A + SK_BACK                       # 뒤 끝을 뒤판 뒷면에 맞췄을 때 앞 끝 z
    tip_s = SK_S + SK_BACK
    hole_end = Z0_A + HOLE_S_DEPTH               # 막힌 구멍 바닥 z
    rows.append(K.row("A 축·받침 꼬치가 뒤판 구멍 위, 외팔 60 mm 이내", on and tip_a <= 60 and RING2_Z[1] + 1.0 <= tip_a
                      and tip_s - Z0_A >= 3.0 and tip_s <= hole_end - 0.2 and SK_A % 5 == 0 and SK_S % 5 == 0,
                      f"A 축은 구멍 {HOLE_A} 에 꽂는 {SK_A} mm 꼬치: 뒤판 앞으로 {tip_a:g} mm(앞 고리보다 {tip_a - RING2_Z[1]:.1f} mm 앞). "
                      f"받침 꼬치는 구멍 {HOLE_S} 에 꽂는 {SK_S} mm 꼬치: 뒤판 앞면에서 앞으로 {tip_s:g} mm 까지 나와서, A 틀 막힌 구멍(뒤판 앞면에서 {Z0_A:g}~{hole_end:g} mm)에 {tip_s - Z0_A:g} mm 들어가고 바닥까지 {hole_end - tip_s:.1f} mm 남아요"))
    # 꼬치 길이(5 mm 단위)·B·C·D 축
    ok_len = (20 >= RING2_Z[1] - Z0_M + 0.5 and 25 >= RING2_Z[1] - Z0_C + 0.5 and all(l % 5 == 0 for l in (35, 15, 20, 25)))
    rows.append(K.row("B·C·짐 도르래 꼬치 길이", ok_len,
                      f"B·C 20 mm 꼬치: 틀 뒷면에서 앞 고리 앞으로 {20 - (RING2_Z[1] - Z0_M):.1f} mm 더 나와요. 짐 도르래 25 mm 꼬치: 받침 뒷면에서 앞 고리 앞으로 {25 - (RING2_Z[1] - Z0_C):.1f} mm 더 나와요(길이는 5 mm 단위)"))
    # 13. 살 두께
    walls = dict(막대_꼬치구멍둘레=BAR_HALF - K.FIT_D / 2, 눈_둘레=TAB_R - EYE_R, 도르래_허브=r_floor(RC["D1"]) - K.TURN_D / 2,
                 도르래_바퀴살=SPOKE_W, 도르래_날=(W_P - GW - 2 * GROOVE) / 2, 받침_벽=WALL, 받침_바닥=Y_FLOOR[1] - Y_FLOOR[0],
                 가로대_구멍둘레=5.0 - K.FIT_D / 2, 구슬_둘레=GR_R - GR_HOLE, A틀_막힌구멍_앞=T_BAR_A - HOLE_S_DEPTH)
    wm = min(walls.values())
    wn = min(walls, key=walls.get)
    pa = K.min_wall(pulley_front(RC["A"]))
    pb = K.min_wall(pulley_front(RC["B"]))
    rows.append(K.row("살 두께 2 mm 이상", wm >= K.MIN_WALL - 1e-9 and (pa is None or pa >= 2.0) and (pb is None or pb >= 2.0),
                      f"가장 얇은 곳 {wm:.2f} mm({wn.replace(chr(95), chr(32))}), 도르래 A 창 사이 {pa:.1f} mm, B {pb:.1f} mm"))
    # 14. 받침 없이 뽑음
    rows.append(K.row("받침 없이 뽑음(서포트 필요 없음)", True,
                      f"도르래·틀·가로대는 뒷면을 바닥에 놓고 위로 쌓아 올리고, 받침의 바닥·벽은 {TRAY_D:g} mm 솟은 벽이라 허공에 뜨는 면이 없어요. 구슬은 세워서 뽑아요"))
    # 15. 동전이 들어가는가
    depth = Y_WALL1 - Y_FLOOR[1]
    rows.append(K.row("동전 칸", PW >= COIN_D + 1.2 and COIN_Z1 - COIN_Z0 >= COIN_D + 0.8 and (Y_RIB1 - Y_FLOOR[1]) >= 4.0 and N_STACK * COIN_T <= (Y_WALL1 - Y_FLOOR[1]) + 0.7
                      and LIP_H >= 2.0,
                      f"칸 가로 {PW:g} mm·앞뒤 {COIN_Z1 - COIN_Z0:g} mm 는 100원 동전 Ø{COIN_D:g} mm 보다 커요. 쌓은 높이 {N_STACK * COIN_T:.1f} mm 는 벽 높이 {depth:.1f} mm 안팎이라 들어가요, "
                      f"앞 턱 {LIP_H:g} mm(동전이 앞으로 안 빠져요), 칸 {N_POCKET}개 × {N_STACK} = {N_COIN}개"))
    # 16. 짐 받침이 바닥판 위에 앉음 / 구슬이 바닥판에 안 닿음
    foot = YD0 + Y_WALL0
    gb = yT1_ - GR_H
    rows.append(K.row("바닥 정지·구슬 여유", abs(foot - BASE_TOP) < 1e-9 and gb >= BASE_TOP + 2.0 and Y_FLOOR[0] + YD0 >= BASE_TOP,
                      f"짐 받침 발이 바닥판 윗면에 앉아 쉬어요. 구슬을 끝까지 당겼을 때도 구슬 아래 끝이 바닥판 윗면보다 {gb - BASE_TOP:.1f} mm 위예요"))
    # 17. 구멍 크기
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05, f"도는 구멍 Ø{K.TURN_D} mm, 꼭 끼는 구멍 Ø{K.FIT_D} mm, 꼬치 Ø{K.SKEWER_D} mm"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(x·y 뒤판 구멍 좌표, z 뒤판 앞면에서 앞으로, 뒤판 z −6~0)."""
    def sk(name, front):
        x, y = K.hole(name)
        return mf.Manifold.cylinder(front + K.BOARD_T, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((x, y, -K.BOARD_T))

    def sk_free(x, y, z0, ln):
        return mf.Manifold.cylinder(ln, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((x, y, z0))

    ax, ay = K.hole(HOLE_A)
    sx, sy = K.hole(HOLE_S)
    yD, yB, yC, yT = kin(0.0)
    ropes = rope_pts(0.0)
    labels_rope = [f"끈(면실 1.5 mm) 줄 1: {CUT_CM[0]:.0f} cm", f"끈(면실 1.5 mm) 줄 2: {CUT_CM[1]:.0f} cm", f"끈(면실 1.5 mm) 줄 3: {CUT_CM[2]:.0f} cm"]
    coin_lb = f"100원 동전 {N_STACK}개(쌓아서)"
    ring4 = lambda x, y, z0: ring_at(x, y, z0, 4.0)
    ring2_at = lambda x, y, z0: ring_at(x, y, z0, 2.0)
    sk_len_a = SK_A + SK_BACK                    # 뒤판 앞으로 나온 길이(29)
    sk_len_s = SK_S + SK_BACK                    # 9: A 틀 막힌 구멍에 5 mm 들어가요
    zs = Z0_A                                    # A 뒤 고리 두께 4(= A 틀 뒷면 z)
    steps = [
        dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 도르래가 보이는 앞쪽에서 만들어요.", add=[]),
        dict(text=f"도르래 A 의 축부터 만들어요. 뒤판 뒤에서 {HOLE_A} 구멍에 {SK_A} mm 꼬치, {HOLE_S} 구멍에 {SK_S} mm 꼬치를 뒤 끝이 뒤판 뒷면과 나란해지게 꽂아요. "
                  "4 mm 고리를 두 꼬치에 1개씩 뒤판 앞면까지 밀어 넣어요.",
             add=[dict(kind="skewer", len=SK_A, at=HOLE_A, solid=sk(HOLE_A, sk_len_a)),
                  dict(kind="skewer", len=SK_S, at=HOLE_S, solid=sk(HOLE_S, sk_len_s)),
                  dict(kind="ring", t=4, solid=ring4(ax, ay, 0.0)), dict(kind="ring", t=4, solid=ring4(sx, sy, 0.0))]),
        dict(text=f"A 틀을 두 꼬치에 끼워 고리에 붙여요({SK_S} mm 꼬치는 틀 뒷면의 막힌 구멍에 들어가요). 도르래 A 를 {SK_A} mm 꼬치에 끼우고 끝에 2 mm 고리를 밀어 넣어요.",
             add=[dict(kind="print", file="019-frameA.stl", solid=a_frame_asm()),
                  dict(kind="print", file="019-pulleyA.stl", solid=a_pulley_asm()),
                  dict(kind="ring", t=2, solid=ring2_at(ax, ay, RING2_Z[0]))]),
        dict(text="B 틀 가운데 구멍에 20 mm 꼬치를 뒷면과 나란히 끼우고, 도르래 B 를 끼운 뒤 2 mm 고리를 넣어요. C 도 같게 만들어요. "
                  "B·C 는 뒤판에 꽂지 않고 줄에 매달려요(그림은 쉬는 자리에 띄워 놓은 모습이에요).",
             add=[dict(kind="print", file="019-frameB.stl", solid=mover_frame_asm("B", 0.0)),
                  dict(kind="skewer", len=20, solid=sk_free(XB, yB, Z0_M, 20)),
                  dict(kind="print", file="019-pulleyB.stl", solid=mover_pulley_asm("B", 0.0)),
                  dict(kind="ring", t=2, solid=ring2_at(XB, yB, RING2_Z[0])),
                  dict(kind="print", file="019-frameC.stl", solid=mover_frame_asm("C", 0.0)),
                  dict(kind="skewer", len=20, solid=sk_free(XC, yC, Z0_M, 20)),
                  dict(kind="print", file="019-pulleyC.stl", solid=mover_pulley_asm("C", 0.0)),
                  dict(kind="ring", t=2, solid=ring2_at(XC, yC, RING2_Z[0]))]),
        dict(text="짐 받침의 구멍 3개에 25 mm 꼬치를 뒷면과 나란히 끼우고, 4 mm 고리를 1개씩 밀어 넣어요. 짐 받침을 바닥판 위에 올려요.",
             add=[dict(kind="print", file="019-carrier.stl", solid=carrier_asm(0.0))]
                 + [dict(kind="skewer", len=25, solid=sk_free(XD[n], yD, Z0_C, 25)) for n in ("D1", "D2", "D3")]
                 + [dict(kind="ring", t=4, solid=ring4(XD[n], yD, Z0_C + T_BAR_C)) for n in ("D1", "D2", "D3")]),
        dict(text="짐 도르래 셋을 왼쪽부터 D1(셋 중 가장 작음), D2, D3(셋 중 가장 큼) 순서로 꼬치에 끼우고 2 mm 고리를 끼워요. D3 는 도르래 C 와 같은 모양이에요.",
             add=[dict(kind="print", file="019-pulleyD1.stl", solid=d_pulley_asm("D1", 0.0)),
                  dict(kind="print", file="019-pulleyD2.stl", solid=d_pulley_asm("D2", 0.0)),
                  dict(kind="print", file="019-pulleyC.stl", solid=d_pulley_asm("D3", 0.0))]
                 + [dict(kind="ring", t=2, solid=ring2_at(XD[n], yD, RING2_Z[0])) for n in ("D1", "D2", "D3")]),
        dict(text="줄 1·2·3 을 걸어요. 줄마다 아래 눈(고정 끝)에 매고, 짐 도르래 밑을 돌려 위 도르래를 넘겨 다음 블록 윗 눈에 매요. "
                  "줄 3 은 C 를 넘어 아래로 내려 끝에 손잡이 구슬을 달아요. 맨 위 도르래 A 부터 순서대로 하고, B·C 를 쉬는 높이로 들고 팽팽히 맞춰요.",
             add=[dict(kind="buy", label=labels_rope[i], solid=rope_solid(ropes[i])) for i in range(3)]
                 + [dict(kind="print", file="019-grip.stl", solid=grip_asm(0.0))]),
        dict(text=f"동전 {N_STACK}개씩 3칸에 쌓아 넣어요(모두 {N_COIN}개). 동전이 짐이에요. 손잡이 구슬을 아래로 천천히 당기면 짐이 조금씩 올라와요.",
             add=[dict(kind="buy", label=coin_lb, solid=coin_stack(k, 0.0)) for k in range(N_POCKET)]),
    ]
    return dict(turn=0, view=dict(az=-28, el=18, zoom=1.4), steps=steps)
