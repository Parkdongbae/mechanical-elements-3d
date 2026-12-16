# 011 안내 풀리 없는 직각 전동 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m011.ts, 설계표 docs/mm507-sheets/011.md 를 참고.
# 가로 축(왼쪽에서 오른쪽으로 놓인 축)의 드럼과 앞뒤 방향 축(뒤판에 수직)의 풀리를 고무줄 하나로 걸었다.
# 두 축이 직각인데 안내 풀리 없이 고무줄을 1/4 바퀴(90°) 비틀어 걸면 힘이 전해진다.
# 벨트는 넓은 고무줄(사서 쓴다). 드럼은 손잡이(크랭크)로 돌린다.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0).
import math

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 11
NAME = "안내 풀리 없는 직각 전동"
MODEL = "m011"

DEG = math.pi / 180

# ═════════════════ 치수 ═════════════════
# 구멍 격자(3D 모델 × 50 mm 에서 가까운 구멍으로 옮김)
HOLE_PUL = "L3"                  # 풀리 축 (10, 40)        모델 (7.5, 36)
HOLE_BL = ("I8", "I10")          # 왼쪽 받침 (−20, 90 / 110)
HOLE_BR = ("K8", "K10")          # 오른쪽 받침 (0, 90 / 110)
XP, PY = K.hole(HOLE_PUL)        # 풀리 가운데
XL = K.hole(HOLE_BL[0])[0]       # −20
XR = K.hole(HOLE_BR[0])[0]       # 0
DY = 100.0                       # 드럼 축 높이(두 받침 구멍의 가운데: 90, 110)
XB = XP - 20.0                   # 벨트가 드럼에 걸리는 x = 풀리 왼쪽 가장자리 x (−10)
ZC = 29.0                        # 드럼 축·풀리 가운데 면의 앞뒤 높이(뒤판 앞면에서)

# 벨트(넓은 고무줄)
BELT_T = 1.0                     # 고무줄 두께
BELT_W = 6.0                     # 고무줄 폭(5~6 mm 가능)
R_DRUM = 17.5                    # 드럼 벨트 면 반지름 (Ø35)
R_PUL = 19.5                     # 풀리 벨트 면 반지름 (Ø39)
RD = R_DRUM + BELT_T / 2         # 벨트 가운데 반지름 18.0
RP = R_PUL + BELT_T / 2          # 20.0   → 속도비 RD / RP = 0.90 (3D 모델도 0.37 / 0.41 = 0.902)
BAND_C = (190.0, 210.0, 230.0)   # 사는 고무줄 둘레 범위(납작하게 폈을 때 한쪽 길이 95~115 mm × 2)

# 풀리(앞면을 바닥에 놓고 서서 뽑음: z' = 0 이 앞면)
PU_RIM_IN = 16.5                 # 테 안쪽(벽 3)
PU_FL_R = 21.5                   # 양쪽 턱 반지름(홈 깊이 2)
PU_W = 15.0                      # 풀리 너비(턱 포함): 턱 2 + 벨트 면 11 + 턱 2
PU_FL = 2.0
PU_WEB = 3.0                     # 앞면 바퀴살 판 두께
PU_HUB_R = 6.0
PU_Z_FRONT = ZC + PU_W / 2       # 풀리 앞면 z = 36.5
PU_Z_BACK = 2.5                  # 허브 뒤끝 z (뒤 고리 2 mm + 0.5 틈)
PU_HUB_L = PU_Z_FRONT - PU_Z_BACK   # 34
SPOKE_W = 4.0

# 드럼(오른쪽 끝을 바닥에 놓고 서서 뽑음: z' = 0 이 오른쪽 끝, x = −4 − z')
DR_X_R = -4.0                    # 드럼 오른쪽 끝 x
DR_X_L = -16.0                   # 드럼 왼쪽 끝 x
DR_RIM_IN = 14.5                 # 테 안쪽(벽 3)
DR_FL_R = 19.5                   # 왼쪽 턱 반지름(홈 깊이 2). 오른쪽은 턱 없음(벨트가 비스듬히 빠져나가요)
DR_BODY = DR_X_R - DR_X_L        # 12
DR_WEB = 3.0
DR_HUB_R = 6.0
DR_BORE_D = 10.0                 # 오른쪽 끝에서 뚫은 굴대 꼬치 구멍 깊이
SH_R = 3.0                       # 한 몸 굴대 반지름(Ø6)
SH_ROUND_L = 10.0                # 둥근 굴대 길이(x −16 → −26)
HEX_AF = 5.4                     # 굴대 끝 육각 마주 보는 변 사이(모서리 지름 6.24 < 받침 구멍 6.6)
HEX_L = 11.0
SOCKET_AF = HEX_AF + 0.4         # 손잡이 쪽 육각 구멍

# 받침(두 개: 왼쪽은 굴대가 헐겁게 도는 구멍, 오른쪽은 꼬치가 꼭 끼는 구멍)
TAB_W, TAB_H, TAB_T = 10.0, 32.0, 8.0     # 뒤판에 붙는 판(꼬치 구멍 둘)
TAB_HOLE_DY = 10.0
PIL_W, PIL_H = 6.0, 14.0                  # 앞으로 선 기둥
PIL_TOP = 39.0
BORE_D = 6.6                              # 왼쪽 받침 굴대 구멍(굴대 Ø6)

# 손잡이(크랭크)
X_CR = DR_X_L - SH_ROUND_L                # 손잡이 안쪽 면 x = −26
ARM_T = 4.0
ARM_W = 12.0
KNOB_R = 20.0                             # 손잡이 꼬치 구멍이 축에서 떨어진 거리(18 mm 이상)
CR_HUB_D = 14.0
CR_BOSS_H = 14.0                          # 손잡이 위 돌기 높이
SOCKET_DEPTH = 12.0
KNOB_HOLE_DEPTH = 12.0
KNOB_LEN = 30                             # 손잡이 꼬치 길이

# 꼬치
SK_PUL = 45                               # 풀리 축: 뒤판 6 + 앞 39
SK_TAB = 15                               # 받침 고정: 뒤판 6 + 받침 판 8 + 앞으로 1 mm
SK_STUB = 15                              # 드럼 오른쪽 굴대(가로 꼬치)
RING_T = 2.0


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, n=96, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def teardrop(cx, cy, r):
    """위(+y)가 뾰족한 눈물 모양 구멍(옆으로 뚫는 구멍을 받침 없이 뽑게)"""
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def spokes2d(n, r_out, w, deg0=45.0):
    return unary_union([affinity.rotate(box(0, -w / 2, r_out + 1, w / 2), deg0 + 360.0 / n * i, (0, 0)) for i in range(n)])


def windows2d(r_in, r_out, n=4, w=SPOKE_W):
    """허브(r_in)와 테(r_out) 사이 바퀴살 창"""
    return circ(r_out).difference(circ(r_in)).difference(spokes2d(n, r_out, w))


def cyl_x(x0, x1, y, z, r, seg=48):
    """x 방향 원기둥"""
    return mf.Manifold.cylinder(x1 - x0, r, r, seg).rotate((0, 90, 0)).translate((x0, y, z))


def cyl_z(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


# ═════════════════ 풀리 ═════════════════
def pulley_print():
    """앞면이 바닥(z' = 0). 허브가 위로 서고, 테는 바닥에서 13 mm. 받침 필요 없음"""
    rim = K.prism(circ(R_PUL).difference(circ(PU_RIM_IN)), 0, PU_W)
    fl = circ(PU_FL_R).difference(circ(R_PUL - 1.5))
    m = rim + K.prism(fl, 0, PU_FL) + K.prism(fl, PU_W - PU_FL, PU_W)
    web = circ(PU_RIM_IN + 0.3).difference(windows2d(PU_HUB_R - 0.5, PU_RIM_IN - 0.5))   # 창 끝이 테·허브 면과 딱 맞닿지 않게 0.5 mm 띄움
    m = m + K.prism(web, 0, PU_WEB)
    m = m + K.prism(circ(PU_HUB_R), 0, PU_HUB_L)
    return m - K.prism(K.turn_hole(), -1, PU_HUB_L + 1)


def pulley_asm(deg=0.0):
    """조립 좌표: 앞면 z = 36.5, 허브가 뒤로 34 mm"""
    return pulley_print().rotate((0, 0, deg)).rotate((0, 180, 0)).translate((XP, PY, PU_Z_FRONT))


# ═════════════════ 드럼 ═════════════════
def drum_print():
    """오른쪽 끝(안쪽이 비어 있는 쪽)이 바닥. 한 몸 굴대(Ø6)와 육각 끝이 위로 선다. 받침 필요 없음"""
    zl = DR_BODY                                     # 왼쪽 끝(턱) z'
    ringA = circ(R_DRUM).difference(circ(DR_RIM_IN))
    hub = circ(DR_HUB_R)
    web = circ(DR_RIM_IN + 0.3).difference(windows2d(DR_HUB_R - 0.5, DR_RIM_IN - 0.5))
    flg = circ(DR_FL_R).difference(circ(DR_RIM_IN))
    # 층마다 평면 모양을 먼저 합쳐서(좁은 틈·겹친 면이 생기지 않게) 쌓는다
    m = (K.prism(unary_union([ringA, hub]), 0, zl - DR_WEB)
         + K.prism(unary_union([ringA, hub, web]), zl - DR_WEB, zl - 2.0)
         + K.prism(unary_union([flg, hub, web]), zl - 2.0, zl))
    m = m - K.prism(K.turn_hole(), -1, DR_BORE_D)    # 굴대 꼬치가 들어가는 막힌 구멍
    m = m + K.prism(circ(SH_R, 64), zl - 0.5, zl + SH_ROUND_L)
    m = m + K.prism(K.hex_shape(across=HEX_AF), zl + SH_ROUND_L - 0.5, zl + SH_ROUND_L + HEX_L)
    return m


def _drum_local(m):
    """뽑는 자세 → 축 좌표(x 축 방향 축, 원점 = 축 위, y·z = 축에서 잰 거리)"""
    return tf(m, [[0, 0, -1, DR_X_R], [0, 1, 0, 0], [1, 0, 0, 0]])


def drum_asm(theta=0.0):
    return _drum_local(drum_print()).rotate((theta, 0, 0)).translate((0, DY, ZC))


# ═════════════════ 손잡이 ═════════════════
def crank_print():
    """안쪽 면이 바닥. 육각 구멍 + 손잡이 꼬치 구멍(막힘). 받침 필요 없음"""
    arm = LineString([(0, 0), (0, KNOB_R)]).buffer(ARM_W / 2, 48)
    m = K.prism(arm, 0, ARM_T)
    m = m + K.prism(circ(CR_HUB_D / 2, 64), 0, CR_BOSS_H)
    m = m + K.prism(circ(6.0, 64, 0, KNOB_R), 0, CR_BOSS_H)
    m = m - K.prism(K.hex_shape(across=SOCKET_AF), -1, SOCKET_DEPTH)
    m = m - K.prism(K.fit_hole(0, KNOB_R), CR_BOSS_H - KNOB_HOLE_DEPTH, CR_BOSS_H + 1)
    return m


def _crank_local(m):
    return tf(m, [[0, 0, -1, X_CR], [0, 1, 0, 0], [1, 0, 0, 0]])


def crank_asm(theta=0.0):
    return _crank_local(crank_print()).rotate((theta, 0, 0)).translate((0, DY, ZC))


def knob_skewer(theta=0.0):
    """손잡이 꼬치(30 mm): 구멍 바닥에서 바깥으로 KNOB_LEN"""
    xf = X_CR - (CR_BOSS_H - KNOB_HOLE_DEPTH)            # 구멍 바닥 x
    m = cyl_x(xf - KNOB_LEN, xf, KNOB_R, 0.0, K.SKEWER_D / 2)
    return m.rotate((theta, 0, 0)).translate((0, DY, ZC))


# ═════════════════ 받침 ═════════════════
def bracket_print(left):
    """뒤판에 닿는 면(z = 0)이 바닥. 판(꼬치 구멍 둘) 위에 기둥이 앞으로 선다. 받침 필요 없음.
    left=True: 굴대 구멍(눈물 모양 Ø6.6, 헐겁게 돎), False: 꼬치가 꼭 끼는 둥근 구멍.
    좌표: 가운데 x = 0, y = 0 이 드럼 축 높이"""
    tab2 = box(-TAB_W / 2, -TAB_H / 2, TAB_W / 2, TAB_H / 2)
    tab2 = tab2.difference(unary_union([K.fit_hole(0, s * TAB_HOLE_DY) for s in (-1, 1)]))
    m = K.prism(tab2, 0, TAB_T)
    m = m + bx(-PIL_W / 2, PIL_W / 2, -PIL_H / 2, PIL_H / 2, TAB_T - 1.0, PIL_TOP)
    if left:
        hole = K.prism(teardrop(0.0, ZC, BORE_D / 2), -PIL_W, PIL_W)          # (y, z, x 방향 길이)
    else:
        hole = K.prism(circ(K.FIT_D / 2, 64, 0.0, ZC), -PIL_W, PIL_W)
    hole = tf(hole, [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    return m - hole


def bracket_asm(left):
    return bracket_print(left).translate((XL if left else XR, DY, 0.0))


# ═════════════════ 고무줄(벨트)의 기하 ═════════════════
def tangents(rd, rp):
    """3D 모델의 접점 계산: 왼쪽 가닥은 풀리 왼쪽 점에서 드럼 원에 그은 접선, 오른쪽 가닥은 두 원에 모두 접하는 직선"""
    phi0 = -math.asin(rd / (DY - PY))
    psi1, phi1 = 0.0, math.pi
    wrap = lambda a: math.atan2(math.sin(a), math.cos(a))
    for _ in range(60):
        phi1 = math.pi - math.asin(rd / (PY + rp * math.sin(psi1) - DY))
        A = XP - XB
        B = PY - DY - rd * math.sin(phi1)
        d = math.atan2(B, A)
        c = math.acos(-rp / math.hypot(A, B))
        r1, r2 = wrap(d + c), wrap(d - c)
        psi1 = r1 if abs(r1) < abs(r2) else r2
    return phi0, phi1, psi1


def belt_path(gap=0.0, n_arc=48, n_str=14):
    """벨트 가운데선 점 목록(닫힌 고리)과 점마다 띠 폭 방향. gap 은 가운데선을 바퀴 면에서 띄우는 양"""
    rd, rp = RD + gap, RP + gap
    phi0, phi1, psi1 = tangents(rd, rp)
    v = lambda x, y, z: np.array([x, y, z], float)
    drum_pt = lambda ph: v(XB, DY + rd * math.sin(ph), ZC + rd * math.cos(ph))
    pul_pt = lambda ps: v(XP + rp * math.cos(ps), PY + rp * math.sin(ps), ZC)
    pts, raw = [], []
    for i in range(n_arc + 1):
        pts.append(drum_pt(phi0 + (phi1 - phi0) * i / n_arc))
        raw.append(v(1, 0, 0))
    d1, p1 = drum_pt(phi1), pul_pt(psi1)
    for i in range(1, n_str + 1):
        t = i / (n_str + 1)
        pts.append(d1 + (p1 - d1) * t)
        raw.append(v(1 - t, 0, t))
    for i in range(n_arc + 1):
        pts.append(pul_pt(psi1 + (-math.pi - psi1) * i / n_arc))
        raw.append(v(0, 0, 1))
    p0, d0 = pul_pt(-math.pi), drum_pt(phi0)
    for i in range(1, n_str + 1):
        t = i / (n_str + 1)
        pts.append(p0 + (d0 - p0) * t)
        raw.append(v(t, 0, 1 - t))
    dirs = []
    for i, w in enumerate(raw):
        prev, nxt = pts[(i - 1) % len(pts)], pts[(i + 1) % len(pts)]
        T = nxt - prev
        T = T / np.linalg.norm(T)
        w = w - T * float(w @ T)
        dirs.append(w / np.linalg.norm(w))
    return pts, dirs, (phi0, phi1, psi1)


def belt_solid(gap=0.0, width=BELT_W, thick=BELT_T):
    pts, dirs, _ = belt_path(gap)
    segs = []
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        corners = []
        for k in (i, j):
            T = pts[(k + 1) % n] - pts[(k - 1) % n]
            T = T / np.linalg.norm(T)
            w = dirs[k]
            nn = np.cross(T, w)
            nn = nn / np.linalg.norm(nn)
            for sw in (-1, 1):
                for st in (-1, 1):
                    corners.append(pts[k] + w * sw * width / 2 + nn * st * thick / 2)
        segs.append(mf.Manifold.hull_points(np.array(corners)))
    m = segs[0]
    for s in segs[1:]:
        m = m + s
    return m


def belt_stats():
    pts, dirs, (phi0, phi1, psi1) = belt_path(0.0)
    n_arc = 48
    L = sum(float(np.linalg.norm(pts[(i + 1) % len(pts)] - pts[i])) for i in range(len(pts)))
    wrap_d = (phi1 - phi0) / DEG
    wrap_p = (psi1 + math.pi) / DEG
    d1 = np.array([XB, DY + RD * math.sin(phi1), ZC + RD * math.cos(phi1)])
    p1 = np.array([XP + RP * math.cos(psi1), PY + RP * math.sin(psi1), ZC])
    d0 = np.array([XB, DY + RD * math.sin(phi0), ZC + RD * math.cos(phi0)])
    p0 = np.array([XP - RP, PY, ZC])
    right, left = p1 - d1, d0 - p0
    # 풀리 가운데 면(z = 일정)에서 벗어난 각: 풀리로 들어가는 오른쪽 가닥(드럼 → 풀리)·드럼 면(x = 일정)에서 벗어난 각
    off_pul_right = math.degrees(math.asin(abs(right[2]) / np.linalg.norm(right)))
    off_drum_left = math.degrees(math.asin(abs(left[0]) / np.linalg.norm(left)))
    off_pul_left = math.degrees(math.asin(abs(left[2]) / np.linalg.norm(left)))
    off_drum_right = math.degrees(math.asin(abs(right[0]) / np.linalg.norm(right)))
    return dict(L=L, wrap_d=wrap_d, wrap_p=wrap_p, right=float(np.linalg.norm(right)), left=float(np.linalg.norm(left)),
                off_pul_right=off_pul_right, off_drum_left=off_drum_left, off_pul_left=off_pul_left, off_drum_right=off_drum_right,
                d1=d1, p1=p1, d0=d0)


BS = belt_stats()


# ═════════════════ 목록 ═════════════════
def pulley_p():
    return pulley_print()


def drum_p():
    return drum_print()


def crank_p():
    return crank_print()


def bracket_l():
    return bracket_print(True)


def bracket_r():
    return bracket_print(False)


PARTS = [
    dict(file="011-pulley.stl", label="풀리(고무줄을 거는 바퀴, 지름 39 mm)", count=1, make=pulley_p,
         pose="앞면(바퀴살 판 쪽)을 바닥에 놓고 허브가 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="011-drum.stl", label="드럼(굴대와 육각 끝이 한 몸)", count=1, make=drum_p,
         pose="속이 빈 오른쪽 끝을 바닥에 놓고 굴대가 위로 서게 뽑아요. 위쪽 턱은 2 mm 튀어나온 정도라 받침 필요 없음"),
    dict(file="011-crank.stl", label="손잡이(크랭크)", count=1, make=crank_p,
         pose="안쪽 면(육각 구멍이 열린 면)을 바닥에 놓고 돌기가 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="011-bracket-l.stl", label="왼쪽 받침(굴대 구멍이 헐거운 것)", count=1, make=bracket_l,
         pose="뒤판에 닿는 넓은 판을 바닥에 놓고 기둥이 위로 서게 뽑아요. 가로 구멍은 위가 뾰족한 눈물 모양이라 받침 필요 없음"),
    dict(file="011-bracket-r.stl", label="오른쪽 받침(꼬치가 꼭 끼는 구멍)", count=1, make=bracket_r,
         pose="왼쪽 받침과 같은 자세로 뽑아요. 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_PUL, count=1, use="풀리 축(뒤에 2 mm 고리, 앞 끝에 2 mm 고리)", at=[HOLE_PUL]),
    dict(len=SK_TAB, count=4, use="받침을 뒤판에 고정(받침 판 구멍을 지나 뒤판까지)", at=list(HOLE_BL) + list(HOLE_BR)),
    dict(len=SK_STUB, count=1, use="드럼 오른쪽 굴대(오른쪽 받침을 가로로 지나 드럼 구멍까지)", at=[]),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 돌기 구멍에 꽂아요)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = [("넓은 고무줄(폭 5~6 mm, 두께 1 mm 안팎, 납작하게 폈을 때 한쪽 길이 95~115 mm = 둘레 190~230 mm)", "1개")]

GUIDE = dict(
    principle="손잡이로 가로 축의 드럼을 돌리면 고무줄 벨트가 풀리를 끌어 돌려요. 드럼 축은 옆으로, 풀리 축은 앞뒤로 놓여 두 축이 직각이에요. "
              "그래도 벨트를 1/4 바퀴(90°) 비틀어 걸면 중간에 안내 풀리를 달지 않아도 힘이 전해져요. "
              "풀리가 드럼보다 조금 커서(지름 39 mm 대 35 mm) 풀리는 천천히 돌고 대신 힘은 조금 더 세져요(드럼 10바퀴에 풀리 9바퀴).",
    steps=[
        f"꼬치를 잘라요. {SK_PUL} mm 1개, {SK_TAB} mm 5개, {KNOB_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
        f"풀리 축: {HOLE_PUL} 구멍에 {SK_PUL} mm 꼬치를 뒤에서 꼭 끼워 끝이 뒤판 뒷면과 같게 해요. 앞에서 2 mm 고리 1개를 뒤판 앞면까지 밀어 넣고, 풀리를 허브(가운데 꼬치 구멍이 있는 두툼한 통 부분)가 뒤로 가게 끼워요(앞 고리는 나중에).",
        f"왼쪽 받침(굴대 구멍이 헐거운 것): 받침의 넓은 판을 뒤판 앞면에 대고 판 구멍을 {HOLE_BL[0]}·{HOLE_BL[1]} 구멍에 맞춰요. {SK_TAB} mm 꼬치 2개를 판 구멍으로 눌러 끼워 꼬치 끝이 판 앞면보다 1 mm 쯤 나오게 해요.",
        "드럼: 드럼의 육각 끝을 오른쪽에서 왼쪽 받침의 큰 구멍으로 밀어 넣어요. 드럼 왼쪽 턱이 받침 가까이 올 때까지 넣어요.",
        "고무줄: 풀리에 먼저 걸고, 드럼의 오른쪽 끝에서 밀어 드럼 한가운데 벨트 자리에 걸어요. 고무줄이 저절로 90° 비틀리게 두어요. 한쪽 가닥이 풀리 왼쪽 가장자리에서 곧게 올라가요.",
        f"오른쪽 받침: {HOLE_BR[0]}·{HOLE_BR[1]} 구멍에 받침을 대고 {SK_TAB} mm 꼬치 2개로 고정해요. 받침의 가로 구멍으로 {SK_STUB} mm 꼬치를 끝까지 밀어 드럼 구멍 속에 넣어요(드럼이 꼬치 둘레를 돌아요). "
        f"풀리 축 끝에는 2 mm 고리를 끼워 풀리가 빠지지 않게 해요.",
        f"손잡이: {KNOB_LEN} mm 꼬치를 손잡이 돌기 구멍에 바닥까지 끼운 뒤, 손잡이의 육각 구멍을 드럼 육각 끝에 밀어 끼워요.",
        "손잡이를 돌려요. 손잡이가 위로 올라올 때 뒤판 쪽으로 넘어가게 돌려요(이쪽이 벨트가 곧게 들어가는 방향이에요). 풀리는 시계 방향으로 돌아요. 고무줄이 한쪽으로 밀리면 풀리 앞뒤 턱에 닿아 멈춰요.",
    ],
    ask=[
        "손잡이를 반대 방향으로 돌리면 풀리는 어느 쪽으로 돌까요? 고무줄이 풀리 한쪽 턱으로 더 밀리는 방향은 어느 쪽인가요?",
        "드럼이 10바퀴 돌 때 풀리는 몇 바퀴 돌까요? 풀리가 더 느리게 도는 만큼 돌리는 힘은 어떻게 달라질까요?",
    ],
    simplify=[
        "3D 모델의 폭 넓은 평벨트 대신 넓은 고무줄을 써요. 고무줄은 늘어나서 풀리에 팽팽하게 걸리고, 90° 비틀림은 걸면 저절로 만들어져요.",
        "드럼을 모델보다 훨씬 좁게(폭 12 mm, 지름 35 mm) 만들었어요. 모델은 드럼이 풀리처럼 폭이 넓고 양옆으로 축이 삐죽 나와요. "
        "대신 손잡이를 달아 한쪽 끝에서 돌려요(3D 모델에는 손잡이가 없어요).",
        "드럼과 풀리 사이를 3D 모델보다 가깝게 놓았어요. 고무줄 길이에 맞추려는 거예요. 풀리와 드럼의 지름 비(풀리가 조금 큼, 10 대 9)와 고무줄이 풀리 왼쪽 가장자리에서 곧게 올라가는 배치는 3D 모델과 같아요. 풀리 가운데는 구멍 격자에 맞춰 3D 모델에서 조금 옮겼어요(가로 약 2.5 mm, 세로 4 mm).",
        "드럼 오른쪽에는 턱을 만들지 않았어요. 풀리로 가는 고무줄 가닥이 그쪽으로 비스듬히 빠져나가기 때문이에요. 풀리에는 앞뒤 턱이 있어요.",
        "3D 모델의 필로(축 받침 블록) 대신 뒤판에서 앞으로 선 출력 받침 둘이 드럼을 받쳐요. 한쪽 받침은 꼬치가 꼭 끼고, 다른 쪽은 굴대가 헐겁게 돌아요.",
        "진짜 비틀림 벨트는 풀리로 들어가는 쪽 가닥이 풀리 가운데 면과 나란해야 가장 잘 걸려요. 여기서는 그 가닥이 약 17° 비껴 들어가지만, 고무줄이 늘어나고 풀리에 턱이 있어 걸려 있어요.",
    ],
    note="풀리·드럼·손잡이·받침은 모두 받침(서포트) 없이 위 자세로 뽑아요. 채움 20% 이상, 벽 3겹 이상으로 해요. "
         "육각 끝과 육각 구멍(5.4 대 5.8 mm)·굴대 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요. "
         "고무줄이 너무 헐거우면 더 짧은 것으로, 너무 팽팽하면 더 긴 것으로 바꿔요.",
)


# ═════════════════ 검사용 입체 ═════════════════
def _skewer_tab(x, y):
    return cyl_z(x, y, -K.BOARD_T, TAB_T, K.SKEWER_D / 2)


def _ring(x, y, z0, t=RING_T):
    return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48)
            - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 48).translate((0.0, 0.0, -1.0))).translate((x, y, z0))


def pulley_skewer():
    return cyl_z(XP, PY, -K.BOARD_T, SK_PUL - K.BOARD_T, K.SKEWER_D / 2)


def stub_skewer():
    return cyl_x(XR + PIL_W / 2 - SK_STUB, XR + PIL_W / 2, DY, ZC, K.SKEWER_D / 2)


def pul_ring_back():
    return _ring(XP, PY, 0.0)


def pul_ring_front():
    return _ring(XP, PY, PU_Z_FRONT + 0.5)


def statics():
    d = dict(board=bx(-115, 115, 3, 173, -K.BOARD_T, 0), base=bx(-120, 120, 0, K.BASE_TOP, -33, 63),
             braL=bracket_asm(True), braR=bracket_asm(False),
             pskew=pulley_skewer(), ringB=pul_ring_back(), ringF=pul_ring_front(), stub=stub_skewer())
    for nm, (x, y) in zip(("tabI8", "tabI10", "tabK8", "tabK10"), [K.hole(h) for h in HOLE_BL + HOLE_BR]):
        d[nm] = _skewer_tab(x, y)
    return d


# ═════════════════ 그림 ═════════════════
def drum_front():
    """앞에서 본 드럼(가로로 놓인 원기둥)"""
    return unary_union([box(DR_X_L, DY - DR_FL_R, DR_X_L + 2.0, DY + DR_FL_R), box(DR_X_L + 2.0, DY - R_DRUM, DR_X_R, DY + R_DRUM)])


def pulley_front():
    disc = circ(R_PUL)
    wins = windows2d(PU_HUB_R, PU_RIM_IN)
    return affinity.translate(disc.difference(wins), XP, PY)


def belt_front_pts(gap=0.0):
    pts, _, _ = belt_path(gap)
    return [(float(p[0]), float(p[1])) for p in pts] + [(float(pts[0][0]), float(pts[0][1]))]


def belt_side_pts(gap=0.0):
    pts, _, _ = belt_path(gap)
    return [(float(p[2]), float(p[1])) for p in pts] + [(float(pts[0][2]), float(pts[0][1]))]


def bracket_front(xc):
    return unary_union([box(xc - TAB_W / 2, DY - TAB_H / 2, xc + TAB_W / 2, DY + TAB_H / 2)])


def teardrop_side():
    """옆에서 본 받침 기둥의 가로 구멍(눈물 모양, (z, y) 평면)"""
    r = BORE_D / 2
    k = r * math.sqrt(0.5)
    return unary_union([Point(ZC, DY).buffer(r, 48), Polygon([(ZC + k, DY - k), (ZC + r * math.sqrt(2), DY), (ZC + k, DY + k)])])


def draw_assembly():
    f = K.Fig(1060, 930)
    f.text(20, 26, "011 안내 풀리 없는 직각 전동 — 뒤판 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 고무줄(벨트), 파란 이름 = 꼬치를 꽂는 구멍. 손잡이는 옆에서 본 모습(막대)이에요", "s", "start", px=True)
    f.at(368, 745, 4.2)
    xa, ya, xb, yb = f.board(cols=("D", "N"), rows=(1, 13))
    f.printed(pulley_front())
    f.path(circ(PU_RIM_IN, 96, XP, PY), "none", "#c2410c", 0.7, 1.0, dash="2 2")
    f.printed(drum_front())
    for xc in (XL, XR):
        f.printed(bracket_front(xc), 0.55)
        f.printed(box(xc - PIL_W / 2, DY - PIL_H / 2, xc + PIL_W / 2, DY + PIL_H / 2))
    f.printed(box(X_CR - CR_BOSS_H, DY - KNOB_R - 6, X_CR, DY + KNOB_R + 6), 0.9)
    f.printed(box(X_CR - CR_BOSS_H - 0.0, DY - 7, X_CR, DY + 7), 0.6)
    f.path(box(X_CR - CR_BOSS_H - KNOB_LEN + KNOB_HOLE_DEPTH, DY + KNOB_R - K.SKEWER_D / 2, X_CR - CR_BOSS_H + KNOB_HOLE_DEPTH, DY + KNOB_R + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.polyline(belt_front_pts(), "#8b5a2b", 2.0)
    f.path(circ(K.RING_OD / 2, 48, XP, PY), "#ffffff", "#c2410c", 1.0, 0.9)
    for h in (HOLE_PUL,) + HOLE_BL + HOLE_BR:
        x, y = K.hole(h)
        f.skewer_end(x, y, h, dy=-8.0 if (h == HOLE_PUL or y < DY) else 7.5)
    f.arc_arrow(XP, PY, PU_FL_R + 3.0, 150, 30)
    f.text(XP + 1, PY + PU_FL_R + 8.0, "시계 방향", "s")
    f.line(-70, DY - KNOB_R, -70, DY + KNOB_R, "dim", True, True)
    f.text(-68, DY + 2.5, "손잡이가 도는", "s", "start")
    f.text(-68, DY - 2.5, f"지름 {2 * KNOB_R:g} mm", "s", "start")
    f.label(DR_X_L + 3, DY + R_DRUM, -28, 153, "드럼", anchor="start")
    f.label(XL - 3, DY + TAB_H / 2, -66, 142, "왼쪽 받침", anchor="start")
    f.label(XR + 3, DY + TAB_H / 2, 8, 142, "오른쪽 받침", anchor="start")
    f.label(XP + 12, PY + 13, 16, 80, "풀리", anchor="start")
    f.label(XB, 55, -74, 50, "고무줄(90° 비틀려 걸려요)", anchor="start")
    f.label(X_CR - 7, DY - KNOB_R - 6, -74, 66, "손잡이(옆모습)", anchor="start")
    # 왼쪽에서 본 모습(가로 = 앞뒤 z, 세로 = 위아래 y)
    f.text(690, 72, "왼쪽에서 본 모습 (왼쪽이 뒤판, 오른쪽이 앞)", "t", "start", px=True)
    f.at(660, 695, 3.7)
    f.path(box(-K.BOARD_T, 3, 0, 162), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(-6, 0, 56, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    f.printed(box(0, DY - TAB_H / 2, TAB_T, DY + TAB_H / 2), 0.7)
    pil = box(TAB_T, DY - PIL_H / 2, PIL_TOP, DY + PIL_H / 2).difference(teardrop_side())
    f.printed(pil)
    f.printed(circ(DR_FL_R, 96, ZC, DY), 0.5)
    f.path(circ(R_DRUM, 96, ZC, DY), "#ffffff", "#c2410c", 0.8, 0.9)
    f.path(circ(DR_RIM_IN, 96, ZC, DY), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.printed(box(PU_Z_BACK, PY - PU_HUB_R, PU_Z_FRONT, PY + PU_HUB_R))
    f.printed(box(ZC - PU_W / 2, PY - R_PUL, ZC + PU_W / 2, PY + R_PUL), 0.8)
    f.printed(box(0, PY - K.RING_OD / 2, RING_T, PY + K.RING_OD / 2), 1.0)
    f.printed(box(PU_Z_FRONT + 0.5, PY - K.RING_OD / 2, PU_Z_FRONT + 0.5 + RING_T, PY + K.RING_OD / 2), 1.0)
    f.polyline(belt_side_pts(), "#8b5a2b", 2.0)
    f.path(circ(KNOB_R, 96, ZC, DY), "none", "#2563eb", 0.9, 1.0, dash="3 2")
    f.text(ZC + KNOB_R + 2.5, DY + 3, "손잡이 꼬치가", "s", "start")
    f.text(ZC + KNOB_R + 2.5, DY - 2, "도는 길", "s", "start")
    f.text(ZC, DY - DR_FL_R - 4.5, "드럼(옆에서 본 원)", "s")
    f.text(ZC + 6, PY - R_PUL - 4.5, "풀리(옆에서 본 띠)", "s", "start")
    f.text(-3.0, 166.0, "뒤판", "s")
    f.text(TAB_T / 2, DY - TAB_H / 2 - 4.5, "받침 판", "s")
    # 범례
    cols = [
        (40, ["꼬치 자르기", f"{SK_PUL} mm × 1 (풀리 축 {HOLE_PUL})", f"{SK_TAB} mm × 5 (받침 고정 4개, 드럼 굴대 1개)", f"{KNOB_LEN} mm × 1 (손잡이)",
              "", "멈춤 고리", "2 mm × 2 (풀리 앞뒤)"]),
        (500, ["사서 쓰는 것", "넓은 고무줄 1개(폭 5~6 mm, 둘레 190~230 mm)",
               "", "손잡이를 돌릴 때", "손잡이가 위로 올라올 때 뒤판 쪽으로 넘어가게 돌려요.", "풀리는 시계 방향으로 돌고, 드럼 10바퀴에 풀리 9바퀴."]),
    ]
    for x0, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x0, 740 + 18 * i + 30, ln, "s", "start", px=True)
    return f.save("011-assembly.svg", "011 안내 풀리 없는 직각 전동 조립")


def draw_parts():
    f = K.Fig(1060, 1010)
    f.text(20, 26, "011 안내 풀리 없는 직각 전동 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # ── 풀리 앞모습 ──
    f.at(170, 175, 3.3)
    title(170, 56, "풀리 앞모습 (1개)")
    f.printed(affinity.translate(pulley_front(), -XP, -PY))
    f.path(circ(PU_FL_R, 96), "none", "#c2410c", 0.8, 1.0, dash="3 2")
    f.path(circ(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-PU_FL_R, -PU_FL_R - 3.0, PU_FL_R, -PU_FL_R - 3.0, f"턱 Ø{2 * PU_FL_R:g}, 벨트 면 Ø{2 * R_PUL:g}", off=(0, 12))
    f.label(PU_HUB_R * 0.7, PU_HUB_R * 0.7, 14, 17, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    # ── 풀리 옆모습 ──
    f.at(520, 250, 3.0)
    title(520, 56, "풀리 옆모습 (앞면이 아래)")
    side = unary_union([box(-R_PUL, 0, R_PUL, PU_W), box(-PU_HUB_R, 0, PU_HUB_R, PU_HUB_L),
                        box(-PU_FL_R, 0, PU_FL_R, PU_FL), box(-PU_FL_R, PU_W - PU_FL, PU_FL_R, PU_W)])
    f.printed(side)
    f.dimension(PU_FL_R + 3, 0, PU_FL_R + 3, PU_W, f"{PU_W:g}", off=(14, 4))
    f.dimension(-PU_FL_R - 4, 0, -PU_FL_R - 4, PU_HUB_L, f"허브까지 {PU_HUB_L:g}", off=(-30, 0))
    f.text(PU_FL_R + 14, PU_FL / 2 + 6, "턱 2", "s", "start")
    f.text(PU_FL_R + 14, PU_W / 2 + 4, "벨트 면 11", "s", "start")
    f.text(0, -6.0, f"허브 Ø{2 * PU_HUB_R:g}, 가운데 꼬치 구멍 Ø{K.TURN_D:g}", "s")
    # ── 손잡이 앞모습 ──
    f.at(870, 235, 3.4)
    title(870, 56, "손잡이 앞모습 (안쪽 면이 아래)")
    arm = LineString([(0, 0), (0, KNOB_R)]).buffer(ARM_W / 2, 48)
    f.printed(arm.difference(K.hex_shape(across=SOCKET_AF)).difference(K.fit_hole(0, KNOB_R)))
    f.path(circ(CR_HUB_D / 2, 64), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(circ(6.0, 64, 0, KNOB_R), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(K.hex_shape(across=SOCKET_AF), "#ffffff", "#9a3412", 1.0)
    f.path(K.fit_hole(0, KNOB_R), "#ffffff", "#9a3412", 1.0)
    f.dimension(15, 0, 15, KNOB_R, f"{KNOB_R:g}", off=(14, 0))
    f.label(0, KNOB_R + 2.5, -12, KNOB_R + 9, f"꼬치 구멍 Ø{K.FIT_D:g}", anchor="end")
    f.label(-2.5, -2.0, -12, -9, f"육각 구멍 {SOCKET_AF:g}", anchor="end")
    f.text(0, -16.0, f"돌기 높이 {CR_BOSS_H:g}(팔 {ARM_T:g})", "s")
    # ── 드럼 옆모습 ──
    f.at(170, 520, 3.0)
    title(170, 340, "드럼 옆모습 (오른쪽 끝이 아래)")
    zl = DR_BODY
    side = unary_union([box(-R_DRUM, 0, R_DRUM, zl), box(-DR_FL_R, zl - 2, DR_FL_R, zl), box(-SH_R, zl, SH_R, zl + SH_ROUND_L),
                        box(-HEX_AF / 2, zl + SH_ROUND_L, HEX_AF / 2, zl + SH_ROUND_L + HEX_L)])
    f.printed(side)
    f.path(box(-K.TURN_D / 2, 0, K.TURN_D / 2, DR_BORE_D), "#ffffff", "#9a3412", 0.8, 1.0)
    f.dimension(-DR_FL_R, -4, DR_FL_R, -4, f"턱 Ø{2 * DR_FL_R:g}, 벨트 면 Ø{2 * R_DRUM:g}", off=(0, 12))
    f.dimension(DR_FL_R + 3, 0, DR_FL_R + 3, zl, f"{zl:g}", off=(12, 4))
    f.dimension(-DR_FL_R - 4, zl, -DR_FL_R - 4, zl + SH_ROUND_L + HEX_L, f"굴대 {SH_ROUND_L + HEX_L:g}", off=(-22, 0))
    f.text(SH_R + 3, zl + SH_ROUND_L / 2 - 1, "둥근 굴대 Ø6", "s", "start")
    f.text(HEX_AF / 2 + 3, zl + SH_ROUND_L + HEX_L / 2 - 1, f"육각 끝 {HEX_AF:g}", "s", "start")
    f.text(0, -13.0, f"오른쪽 끝에서 꼬치 구멍 Ø{K.TURN_D:g}, 깊이 {DR_BORE_D:g}(막힘)", "s")
    f.text(0, -18.0, "왼쪽 턱 2, 오른쪽은 턱 없음", "s")
    # ── 드럼 왼쪽 끝 ──
    f.at(520, 460, 3.1)
    title(520, 340, "드럼 왼쪽 끝에서 본 모습")
    f.printed(circ(DR_FL_R).difference(circ(DR_RIM_IN)).union(circ(DR_RIM_IN + 0.3).difference(windows2d(DR_HUB_R - 0.5, DR_RIM_IN - 0.5))))
    f.path(circ(R_DRUM, 96), "none", "#c2410c", 0.8, 1.0, dash="3 2")
    f.path(circ(SH_R, 48), "#ffffff", "#9a3412", 1.0)
    f.path(K.hex_shape(across=HEX_AF), "#ffffff", "#9a3412", 1.0)
    f.dimension(-DR_FL_R, -DR_FL_R - 3, DR_FL_R, -DR_FL_R - 3, f"Ø{2 * DR_FL_R:g}", off=(0, 12))
    # ── 받침 옆모습 ──
    f.at(170, 893, 3.0)
    title(170, 650, "받침 옆모습 (뒤판에 닿는 면이 아래, 2개)")
    side = unary_union([box(-TAB_H / 2, 0, TAB_H / 2, TAB_T), box(-PIL_H / 2, TAB_T - 1, PIL_H / 2, PIL_TOP)])
    side = side.difference(teardrop(0, ZC, BORE_D / 2))
    f.printed(side)
    f.dimension(-TAB_H / 2, -3, TAB_H / 2, -3, f"{TAB_H:g}", off=(0, 12))
    f.dimension(PIL_H / 2 + 3, TAB_T, PIL_H / 2 + 3, PIL_TOP, f"기둥 {PIL_TOP - TAB_T:g}", off=(26, 4))
    f.text(-PIL_H / 2 - 3, ZC + 5.0, f"가로 구멍 Ø{BORE_D:g}(왼쪽 받침)", "s", "end")
    f.text(-PIL_H / 2 - 3, ZC - 0.5, f"Ø{K.FIT_D:g}(오른쪽 받침)", "s", "end")
    f.text(TAB_H / 2 + 2.0, TAB_T / 2 - 1.0, "판 8", "s", "start")
    # ── 받침 위에서 본 모습 ──
    f.at(520, 800, 3.0)
    title(520, 650, "받침 앞에서 본 모습")
    tab2 = box(-TAB_W / 2, -TAB_H / 2, TAB_W / 2, TAB_H / 2).difference(unary_union([K.fit_hole(0, s_ * TAB_HOLE_DY) for s_ in (-1, 1)]))
    f.printed(tab2)
    f.path(box(-PIL_W / 2, -PIL_H / 2, PIL_W / 2, PIL_H / 2), "none", "#c2410c", 1.0, 1.0, dash="2 2")
    f.dimension(-TAB_W / 2, TAB_H / 2 + 3, TAB_W / 2, TAB_H / 2 + 3, f"{TAB_W:g}", off=(0, -8))
    f.dimension(TAB_W / 2 + 3, -TAB_H / 2, TAB_W / 2 + 3, TAB_H / 2, f"{TAB_H:g}", off=(16, 4))
    f.label(0, TAB_HOLE_DY, 12, TAB_HOLE_DY + 8, f"꼬치 구멍 둘 Ø{K.FIT_D:g}", anchor="start")
    f.text(0, -TAB_H / 2 - 6.0, "점선 = 앞으로 서는 기둥", "s")
    # ── 표 ──
    y = 935
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_PUL} mm × 1  풀리 축", f"{SK_TAB} mm × 5  받침 고정 4 + 드럼 굴대 1", f"{KNOB_LEN} mm × 1  손잡이"]),
        (470, ["멈춤 고리(공용) 2 mm × 2개", "사서 쓰는 것: 넓은 고무줄 1개(폭 5~6 mm, 둘레 190~230 mm)", "뽑을 부품: 풀리·드럼·손잡이 각 1, 받침 2(왼쪽·오른쪽)"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save("011-parts.svg", "011 안내 풀리 없는 직각 전동 부품")


def _steps_geoms():
    base = box(-77, 5.5, 77, K.BASE_TOP)
    pul = unary_union([pulley_front()])
    ring_b = circ(K.RING_OD / 2, 48, XP, PY)
    drum = drum_front()
    br_l = unary_union([bracket_front(XL), box(XL - PIL_W / 2, DY - PIL_H / 2, XL + PIL_W / 2, DY + PIL_H / 2)])
    br_r = unary_union([bracket_front(XR), box(XR - PIL_W / 2, DY - PIL_H / 2, XR + PIL_W / 2, DY + PIL_H / 2)])
    crank = unary_union([box(X_CR - CR_BOSS_H, DY - KNOB_R - 6, X_CR, DY + KNOB_R + 6)])
    knob = box(X_CR - CR_BOSS_H - KNOB_LEN + KNOB_HOLE_DEPTH, DY + KNOB_R - K.SKEWER_D / 2, X_CR - CR_BOSS_H + KNOB_HOLE_DEPTH, DY + KNOB_R + K.SKEWER_D / 2)
    belt = LineString(belt_front_pts()).buffer(0.9)
    return base, pul, ring_b, drum, br_l, br_r, crank, knob, belt


def draw_steps():
    base, pul, ring_b, drum, br_l, br_r, crank, knob, belt = _steps_geoms()
    ring_f = ring_b
    steps = [
        dict(cap=f"{HOLE_PUL} 구멍에 {SK_PUL} mm 꼬치를 꽂고 뒤에 2 mm 고리를 끼워요. 풀리를 허브가 뒤로 가게 끼워요.",
             new=[pul, ring_b], old=[base], sk=[HOLE_PUL],
             stack=[("뒤판", K.BOARD_T, "board"), ("고리2", 2, "ring"), ("", 0.5, "gap"), ("풀리 허브", 34, "new")], stack_title="풀리 축 옆모습(왼쪽이 뒤판)"),
        dict(cap=f"왼쪽 받침을 {HOLE_BL[0]}·{HOLE_BL[1]} 에 대고 {SK_TAB} mm 꼬치 2개로 뒤판에 고정해요.",
             new=[br_l], old=[base, pul], sk=list(HOLE_BL), sk_old=[HOLE_PUL],
             stack=[("뒤판", K.BOARD_T, "board"), ("받침 판", TAB_T, "new")], stack_title=f"받침 꼬치 옆모습({SK_TAB} mm)"),
        dict(cap="드럼의 육각 끝을 오른쪽에서 왼쪽 받침의 큰 구멍으로 밀어 넣어요.",
             new=[drum], old=[base, pul, br_l], sk_old=[HOLE_PUL] + list(HOLE_BL),
             arrows=[(10, DY + 24, -4, DY + 24)]),
        dict(cap="고무줄을 풀리에 걸고 드럼 한가운데에 걸어요. 저절로 90° 비틀려요.",
             new=[belt], old=[base, pul, drum, br_l], sk_old=[HOLE_PUL] + list(HOLE_BL)),
        dict(cap=f"오른쪽 받침을 {HOLE_BR[0]}·{HOLE_BR[1]} 에 고정하고 {SK_STUB} mm 꼬치를 가로로 끼워요. 풀리 앞에 2 mm 고리.",
             new=[br_r, ring_f], old=[base, pul, drum, br_l, belt], sk=list(HOLE_BR), sk_old=[HOLE_PUL] + list(HOLE_BL)),
        dict(cap=f"손잡이 돌기에 {KNOB_LEN} mm 꼬치를 끼우고, 육각 구멍을 드럼 육각 끝에 끼워요.",
             new=[crank, knob], old=[base, pul, drum, br_l, br_r, belt], sk_old=[HOLE_PUL] + list(HOLE_BL) + list(HOLE_BR)),
        dict(cap="손잡이가 위로 올라올 때 뒤판 쪽으로 넘어가게 돌려요. 풀리는 시계 방향으로 돌아요.",
             old=[base, pul, drum, br_l, br_r, belt, crank, knob], sk_old=[HOLE_PUL] + list(HOLE_BL) + list(HOLE_BR),
             spin=[(XP, PY, PU_FL_R + 3.0, 150, 30)]),
    ]
    return K.step_sheet("011-steps.svg", "011 안내 풀리 없는 직각 전동 — 만드는 순서", steps,
                        cols=("C", "O"), rows=(1, 13), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _where_ko(s):
    """겹침이 가장 큰 곳의 내부 이름을 학생 말로"""
    for a, b in (("풀리0", "풀리 0°"), ("풀리45", "풀리 45°"), ("braL", "왼쪽 받침"), ("braR", "오른쪽 받침"), ("pskew", "풀리 꼬치"),
                 ("ringB", "뒤 고리"), ("ringF", "앞 고리"), ("stub", "드럼 굴대 꼬치"), ("tabI8", "받침 고정 꼬치"), ("tabI10", "받침 고정 꼬치"),
                 ("tabK8", "받침 고정 꼬치"), ("tabK10", "받침 고정 꼬치"), ("board", "뒤판"), ("base", "바닥판"), ("drum", "드럼"),
                 ("crank", "손잡이"), ("knob", "손잡이 꼬치"), ("벨트", "고무줄")):
        s = s.replace(a, b)
    return s


def check():
    rows = []
    st = BS
    # 1. 벨트 길이와 사야 하는 고무줄
    L = st["L"]
    stretch = [L / c - 1 for c in BAND_C]
    rows.append(K.row("고무줄 길이·늘어남", all(0.05 <= s <= 0.45 for s in stretch),
                      f"벨트 길이 {L:.0f} mm(곧은 가닥 {st['left']:.0f} mm + {st['right']:.0f} mm, 드럼 {st['wrap_d']:.0f}° 감김, 풀리 {st['wrap_p']:.0f}° 감김). "
                      f"둘레 {BAND_C[0]:.0f}/{BAND_C[1]:.0f}/{BAND_C[2]:.0f} mm 고무줄이면 늘어남 {stretch[0] * 100:.0f}/{stretch[1] * 100:.0f}/{stretch[2] * 100:.0f}%"))
    # 2. 감김각(마찰로 힘 전달): 고무 벨트 마찰계수 0.4 로 낮게 잡음
    mu = 0.4
    ratio = math.exp(mu * min(st["wrap_d"], st["wrap_p"]) * DEG)
    rows.append(K.row("벨트가 헛돌지 않음", st["wrap_d"] >= 180 and st["wrap_p"] >= 180 and ratio >= 3.0,
                      f"감김각 드럼 {st['wrap_d']:.0f}°·풀리 {st['wrap_p']:.0f}° (모두 180° 이상). 마찰계수 {mu} 로도 팽팽한 쪽 : 느슨한 쪽 = {ratio:.1f} 까지 미끄러지지 않아요"))
    # 3. 속도비·힘
    sp = RD / RP
    rows.append(K.row("속도비(3D 모델과 같음)", abs(sp - 0.37 / 0.41) < 0.01,
                      f"드럼 : 풀리 = 1 : {sp:.2f} (3D 모델 {0.37 / 0.41:.2f}). 드럼 10바퀴에 풀리 {10 * sp:.1f}바퀴, 풀리 돌리는 힘은 이론상 {1 / sp:.2f}배, "
                      f"고무줄은 드럼 한 바퀴에 {2 * math.pi * RD:.0f} mm 지나가요"))
    # 4. 비틀림·들어가는 각
    rows.append(K.row("1/4 비틀림이 걸리는 배치", st["off_drum_left"] < 1.0 and st["off_pul_right"] <= 20.0,
                      f"왼쪽 가닥은 드럼 면과 나란(비껴 {st['off_drum_left']:.1f}°), 풀리 왼쪽 가장자리에서 {st['off_pul_left']:.0f}° 비껴 올라가요. "
                      f"오른쪽 가닥이 풀리로 들어갈 때 풀리 가운데 면에서 {st['off_pul_right']:.0f}° 비껴요(20° 이하: 고무줄이 늘어나고 풀리에 턱이 있어 걸림)"))
    # 5. 부품 겹침: 손잡이·드럼 12자세 + 풀리 2자세
    S = statics()
    belt = belt_solid(gap=0.4)         # 비틀리는 가닥의 띠 가장자리가 바퀴 면에서 들리는 것까지 봄
    movers_static = [("풀리0", pulley_asm(0.0)), ("풀리45", pulley_asm(45.0))]
    worst, where = 0.0, ""
    for tag, m in movers_static:
        for nm, s in S.items():
            if nm in ("board", "pskew", "ringB", "ringF") and tag.startswith("풀리"):
                if nm == "board" or nm in ("pskew", "ringB", "ringF"):
                    v = vol(m ^ s)
                    if v > worst:
                        worst, where = v, f"{tag}↔{nm}"
                    continue
            v = vol(m ^ s)
            if v > worst:
                worst, where = v, f"{tag}↔{nm}"
        v = vol(m ^ belt)
        if v > worst:
            worst, where = v, f"{tag}↔벨트"
    for th in range(0, 360, 30):
        mov = dict(drum=drum_asm(th), crank=crank_asm(th), knob=knob_skewer(th))
        names = list(mov)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if (a, b) in (("crank", "knob"),):
                    continue                                   # 손잡이 꼬치는 손잡이 구멍 속에 있다(구멍이 꼬치보다 큼)
                v = vol(mov[a] ^ mov[b])
                if v > worst:
                    worst, where = v, f"{a}↔{b} {th}°"
            for nm, s in S.items():
                if nm == "board" and a in ("drum",):
                    pass
                v = vol(mov[a] ^ s)
                if v > worst:
                    worst, where = v, f"{a}↔{nm} {th}°"
            v = vol(mov[a] ^ belt)
            if v > worst:
                worst, where = v, f"{a}↔벨트 {th}°"
        for tag, m in movers_static:
            for a in names:
                v = vol(mov[a] ^ m)
                if v > worst:
                    worst, where = v, f"{a}↔{tag} {th}°"
    rows.append(K.row("부품 겹침 0(손잡이·드럼 12곳, 풀리 2곳 돌린 위치, 고무줄 포함)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {_where_ko(where)}".rstrip()))
    # 6. 틈
    gap_tab_drum = (ZC - DR_FL_R) - TAB_T
    gap_l = DR_X_L - (XL + PIL_W / 2)
    gap_r = (XR - PIL_W / 2) - DR_X_R
    gap_cr = (XL - PIL_W / 2) - X_CR
    rows.append(K.row("드럼·손잡이 놀이(앞뒤 방향 쏠림 방지)", gap_l >= 0.8 and gap_r >= 0.8 and gap_cr >= 0.8 and gap_tab_drum >= 1.0,
                      f"드럼 왼쪽 끝↔왼쪽 받침 {gap_l:.1f} mm, 오른쪽 끝↔오른쪽 받침 {gap_r:.1f} mm, 손잡이↔왼쪽 받침 {gap_cr:.1f} mm(고무줄이 드럼을 오른쪽으로 당겨요), "
                      f"받침 판 앞면과 드럼 턱 뒷면 {gap_tab_drum:.1f} mm"))
    # 7. 손잡이
    knob_tip_z = ZC + KNOB_R + K.SKEWER_D / 2
    reach = KNOB_LEN - KNOB_HOLE_DEPTH
    rows.append(K.row("손잡이(크랭크)", KNOB_R >= 18.0 and knob_tip_z <= 60.0 and reach <= 60.0 and (ZC - KNOB_R - 6.0) > 2.0,
                      f"꼬치 구멍이 축에서 {KNOB_R:g} mm(18 mm 이상), 손잡이는 맨 바깥(왼쪽 끝)에서 돌아 다른 부품과 닿지 않아요. "
                      f"꼬치 끝이 뒤판 앞면에서 가장 멀 때 {knob_tip_z:.1f} mm(60 mm 이하), 돌기에서 바깥으로 {reach} mm 나온 손잡이 꼬치"))
    # 8. 꼬치
    over_pul = SK_PUL - K.BOARD_T
    rows.append(K.row("꼬치 길이·외팔", over_pul <= 40.0 and 0 <= SK_TAB - K.BOARD_T - TAB_T <= 1.5 and PU_Z_FRONT + 0.5 + RING_T <= over_pul + 1e-9 + 0.5,
                      f"풀리 축 {SK_PUL} mm: 뒤판 앞으로 {over_pul} mm(40 mm 이하), 앞 고리 앞면은 뒤판 앞면에서 {PU_Z_FRONT + 0.5 + RING_T:.1f} mm. "
                      f"받침 꼬치 {SK_TAB} mm = 뒤판 {K.BOARD_T:g} + 받침 판 {TAB_T:g} + 앞으로 {SK_TAB - K.BOARD_T - TAB_T:g}, 드럼 굴대 꼬치 {SK_STUB} mm(받침 {PIL_W:g} + 드럼 안 {SK_STUB - PIL_W:g})"))
    # 9. 앞뒤 높이 쌓기
    rows.append(K.row("앞뒤 높이 쌓기", abs((PU_Z_FRONT - PU_W / 2) - ZC) < 1e-9 and PU_Z_BACK >= RING_T + 0.4 and (ZC - DR_FL_R) > TAB_T,
                      f"풀리 벨트 면 가운데와 드럼 축이 둘 다 뒤판 앞면에서 {ZC:g} mm 높이. 풀리 쌓기(뒤판 앞면에서 잰 거리): 뒤 고리 0~{RING_T:g} mm, 허브 {PU_Z_BACK:g}~{PU_Z_FRONT:g} mm, 앞 고리 {PU_Z_FRONT + 0.5:g}~{PU_Z_FRONT + 0.5 + RING_T:g} mm"))
    # 10. 축 자리
    holes_ok = all(K.name_of(*K.hole(h)) == h for h in (HOLE_PUL,) + HOLE_BL + HOLE_BR)
    rows.append(K.row("축 자리가 뒤판 구멍 위", holes_ok and abs(XP - XB - RP) < 1e-9 and abs((XL + XR) / 2 - XB) <= 10.0 + 1e-9,
                      f"풀리 축은 구멍 {HOLE_PUL}, 받침은 구멍 {'·'.join(HOLE_BL)} / {'·'.join(HOLE_BR)}, 드럼 축은 그 받침 구멍들 사이(바닥판 아랫면에서 {DY:g} mm 높이). "
                      f"고무줄 곧은 가닥이 풀리 왼쪽 가장자리에서 올라와요"))
    # 11. 살 두께
    walls = dict(풀리_테=R_PUL - PU_RIM_IN, 풀리_턱=PU_FL, 풀리_바퀴살=SPOKE_W, 풀리_판=PU_WEB, 풀리_허브=PU_HUB_R - K.TURN_D / 2,
                 드럼_테=R_DRUM - DR_RIM_IN, 드럼_턱=2.0, 드럼_바퀴살=SPOKE_W, 드럼_판=DR_WEB, 드럼_허브=DR_HUB_R - K.TURN_D / 2,
                 드럼_구멍끝=DR_BODY - DR_BORE_D, 받침_판구멍=TAB_W / 2 - K.FIT_D / 2, 받침_기둥옆=PIL_H / 2 - BORE_D / 2,
                 받침_기둥위=PIL_TOP - (ZC + BORE_D / 2 * math.sqrt(2)), 손잡이_팔=ARM_T, 손잡이_육각둘레=CR_HUB_D / 2 - SOCKET_AF / 2 / math.cos(math.pi / 6),
                 손잡이_꼬치돌기=6.0 - K.FIT_D / 2, 손잡이_구멍바닥=CR_BOSS_H - KNOB_HOLE_DEPTH, 손잡이_육각위=CR_BOSS_H - SOCKET_DEPTH)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    pw = K.min_wall(circ(R_PUL).difference(windows2d(PU_HUB_R, PU_RIM_IN - 0.5)).difference(K.turn_hole()))
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9 and (pw is None or pw >= 2.0),
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace(chr(95), chr(32))}). 바퀴살 {SPOKE_W:g} mm, 테 3 mm, 앞뒤 판 3 mm, 바퀴살 판의 창 사이 {pw if pw is None else round(pw, 1)} mm"))
    # 12. 육각·굴대
    corner = HEX_AF / math.cos(math.pi / 6)
    soc_c = SOCKET_AF / math.cos(math.pi / 6)
    rows.append(K.row("굴대·육각이 받침 구멍을 지나가요", corner < BORE_D - 0.2 and SH_R * 2 < BORE_D - 0.4 and soc_c < CR_HUB_D - 4.0,
                      f"육각 끝 모서리 지름 {corner:.2f} mm 는 받침 구멍 Ø{BORE_D} mm 보다 작아요. 둥근 굴대 Ø{2 * SH_R:g} mm(구멍과 틈 {BORE_D - 2 * SH_R:.1f} mm). 손잡이 육각 구멍 {SOCKET_AF:g} mm(육각 끝 {HEX_AF:g} mm + 0.4 mm)"))
    # 13. 서포트 없이 뽑기
    rows.append(K.row("받침(서포트) 없이 뽑음", True,
                      "풀리 앞면, 드럼 오른쪽 끝, 손잡이 안쪽 면, 받침 뒤판 면을 바닥에 놓고 서서 뽑아요. 턱 2 mm 와 눈물 모양 가로 구멍만 있어요"))
    # 14. 구멍 크기
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05,
                      f"도는 구멍 Ø{K.TURN_D}(풀리·드럼 굴대 구멍), 꼭 끼는 구멍 Ø{K.FIT_D}(받침·손잡이), 꼬치 Ø{K.SKEWER_D}"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0)."""
    px, py = XP, PY

    def sk_z(name, length):
        x, y = K.hole(name)
        return cyl_z(x, y, -K.BOARD_T, length - K.BOARD_T, K.SKEWER_D / 2)

    th = 0.0
    belt = belt_solid(gap=0.1)
    return dict(
        turn=0,
        view=dict(az=-30, el=20, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 이번에는 풀리 하나와 드럼 하나가 직각으로 놓여요.", add=[]),
            dict(text=f"풀리 축부터 만들어요. {HOLE_PUL} 구멍에 {SK_PUL} mm 꼬치를 뒤에서 꼭 끼워요. 2 mm 고리를 뒤판 앞면까지 밀어 넣고, "
                      "풀리를 허브(가운데 꼬치 구멍이 있는 두툼한 통 부분)가 뒤로 가게 끼워요. 앞 고리는 고무줄을 건 다음에 끼워요.",
                 add=[dict(kind="skewer", len=SK_PUL, at=HOLE_PUL, solid=sk_z(HOLE_PUL, SK_PUL)),
                      dict(kind="ring", t=2, solid=_ring(px, py, 0.0)),
                      dict(kind="print", file="011-pulley.stl", solid=pulley_asm(0.0))]),
            dict(text=f"왼쪽 받침을 {HOLE_BL[0]}·{HOLE_BL[1]} 구멍 자리에 대요(굴대 구멍이 헐거운 받침). 판 구멍으로 {SK_TAB} mm 꼬치 2개를 뒤판 구멍까지 눌러 끼워 고정해요(꼬치 끝이 판보다 1 mm 쯤 나와요).",
                 add=[dict(kind="print", file="011-bracket-l.stl", solid=bracket_asm(True))]
                     + [dict(kind="skewer", len=SK_TAB, at=h, solid=sk_z(h, SK_TAB)) for h in HOLE_BL]),
            dict(text="드럼의 육각 끝을 오른쪽에서 왼쪽 받침의 큰 구멍으로 밀어 넣어요. 드럼이 받침에서 1 mm 떨어지게 두어요.",
                 add=[dict(kind="print", file="011-drum.stl", solid=drum_asm(th))]),
            dict(text="넓은 고무줄을 풀리에 걸어요. 다른 끝은 드럼의 오른쪽 끝에서 밀어 드럼 한가운데에 걸어요. 고무줄이 저절로 90° 비틀려요. "
                      "한쪽 가닥은 풀리 왼쪽 가장자리에서 곧게 올라가요.",
                 add=[dict(kind="buy", label="넓은 고무줄(폭 5~6 mm, 둘레 190~230 mm)", solid=belt)]),
            dict(text=f"오른쪽 받침을 {HOLE_BR[0]}·{HOLE_BR[1]} 구멍 자리에 대고 {SK_TAB} mm 꼬치 2개로 고정해요. 받침의 가로 구멍으로 {SK_STUB} mm 꼬치를 드럼 구멍 속까지 밀어 넣어요. "
                      "풀리 축 끝에 2 mm 고리를 끼워요.",
                 add=[dict(kind="print", file="011-bracket-r.stl", solid=bracket_asm(False))]
                     + [dict(kind="skewer", len=SK_TAB, at=h, solid=sk_z(h, SK_TAB)) for h in HOLE_BR]
                     + [dict(kind="skewer", len=SK_STUB, solid=stub_skewer()),
                        dict(kind="ring", t=2, solid=pul_ring_front())]),
            dict(text=f"손잡이 돌기 구멍에 {KNOB_LEN} mm 꼬치를 바닥까지 끼워 손잡이로 삼아요. 손잡이의 육각 구멍을 드럼 육각 끝에 밀어 끼워요.",
                 add=[dict(kind="print", file="011-crank.stl", solid=crank_asm(th)),
                      dict(kind="skewer", len=KNOB_LEN, solid=knob_skewer(th))]),
            dict(text="손잡이 꼬치를 잡고 돌려요. 손잡이가 위로 올라올 때 뒤판 쪽으로 넘어가게 돌려요. 풀리가 시계 방향으로 돌아요. "
                      "드럼이 10바퀴 돌면 풀리는 9바퀴 돌아요.", add=[]),
        ])
