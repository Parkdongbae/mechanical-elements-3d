# 246 축소·확대 제도기(팬터그래프) — 출력만으로 만들기 (눕힌 뒤판, 위에서 본 평면도 그대로)
# 평행 사변형으로 이은 막대. 한 팔은 고정점 C 둘레를 돌고, B 의 뾰족한 끝으로 작은 별을 따라가면 A 의 뾰족한 끝이 두 배 큰 별을 따라가요.
# 까닭: C, B, A 가 늘 한 직선 위에 있고 CA 는 CB 의 두 배라서.
# 원본: src/mm507/models/m246.ts, 설계표 docs/mm507-sheets/246.md. 원본과 다른 것은 GUIDE["simplify"].
# 연필은 넣지 않고 A 와 B 에 가리킴 끝을 두어, 본에 새긴 작은 별과 큰 별로 견줌.
# 좌표(mm): 눕힌 뒤판을 위에서 본 것. x 오른쪽, y 먼 쪽, z 위(뒤판 앞면 = 0).
# 자세는 (dl, ph): dl 마름모의 D 꼭짓점 각(도, C-D-B 사이), ph 는 C 에서 B 를 보는 방향(도).
#   C-D = D-B = L, F = C 에서 D 쪽으로 2L, E = B + F - D, A = 2B - C.
#   가리킴 끝 B' 는 막대 DB 에서 비스듬히(45도) EX 나간 코 끝, A' 는 긴 팔 AF 에서 같은 방향으로 2EX 나간 코 끝. 두 막대는 늘 나란해서 A' - C = 2(B' - C).
#   코를 옆으로 낸 까닭: 끝이 이음 자리의 둥근 판 밖으로 나와야 위에서 별이 보임.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import checks_pinch as CP  # noqa: E402
import stroke_font as SF  # noqa: E402

NO = 246
NAME = "축소·확대 제도기(팬터그래프)"
MODEL = "m246"
DEG = math.pi / 180
RHO = 1.24e-3

# ═════════════════ 치수 ═════════════════
H_C = "B13"
C = K.hole(H_C)                                         # (-90, 140)
L = 52.0                                                # 평행 사변형 한 변
EX = 28.0                                               # B 가리킴 끝이 핀 B 에서 나간 길이(A 는 두 배)
NOSE = 45.0                                             # 코가 막대 DB(AF)와 이루는 각
TH_STAR = -4.0                                         # C 에서 작은 별 가운데를 보는 방향
DL0, DL_H = 90.0, 18.0                                  # D 각: 72 에서 108 도
# 돌림 범위의 가운데(C 에서 핀 B 를 보는 방향): 벌림이 가운데일 때 B' 가 TH_STAR 쪽에 오게
PH0 = TH_STAR - math.degrees(math.atan2(EX * math.sin((90.0 - DL0 / 2 + NOSE) * math.pi / 180), 2 * L * math.sin(DL0 * math.pi / 360) + EX * math.cos((90.0 - DL0 / 2 + NOSE) * math.pi / 180)))
PH_H = 11.0                                             # 돌리는 범위: 가운데에서 위아래
S_PEG = 62.0                                            # 짧은 막대 BE 에서 멈춤 꼬치 자리(B 에서)
R_STAR = 12.0                                           # 작은 별 바깥 반지름
H_PEG = ["A1", "F1", "P1", "U1", "U5", "U10", "U15", "P15", "F15", "A15", "A10", "A5"]
W_BAR = 18.0
R_D = 23.0                                              # 관절의 둥근 판 반지름
R_B = 22.0                                              # DB 의 B 판: AF 의 E 판과 늘 L 만큼 떨어져 있어 그 틈이 12 mm 넘게
R_C = 21.0                                              # C 자리(위로 당기는 힘에 견디게)
R_S, R_DD, R_AE = 11.0, 15.0, 16.0                      # 작은 관절판. DB 의 D 와 AF 의 E 는 위로 당기는 힘에 견디게 조금 크게
# 큰 관절판(R_D)은 관절마다 한 막대에만, 이웃 관절끼리는 층이 다르게: D 는 CF, B 는 DB, E 는 BE, F 는 AF

# ═════════════════ 앞뒤(위아래) ═════════════════
PAN_T, GROOVE = 6.0, 0.8
T_BAR = 13.0
Z_L0 = PAN_T + 0.6
Z_L1 = Z_L0 + T_BAR                                     # 아래 막대(긴 팔 CF, 짧은 막대 BE)
Z_H0 = Z_L1 + 0.5
Z_H1 = Z_H0 + T_BAR                                     # 위 막대(짧은 막대 DB, 긴 팔 AF)
CPOST_R, CBORE = 6.6, 13.6
CPOST_TOP = 21.0
JPOST_R, JBORE = 6.5, 13.4
JPOST_TOP = Z_H1 + 0.4
CAP_R, CAP_H, CAP_DEEP = 9.0, 6.2, 4.6
SK_C, SK_J, SK_STOP, SK_PEG = 30, 20, 15, 10
C_END = -K.BOARD_T + SK_C                               # 24
J_BOT = JPOST_TOP + 0.1 + CAP_DEEP - 0.4 - SK_J         # 관절 꼬치 바닥(막대 기둥 속 막힌 구멍)
POCKET_Z = 3.0                                          # 본의 멈춤 웅덩이 바닥(얕을수록 꼬치가 덜 휨)
PEG_Z = POCKET_Z + 0.1                                  # 멈춤 꼬치의 아래 끝
TIP_R0, TIP_R1, TIP_Z0 = 3.0, 1.2, PAN_T + 0.3          # 가리킴 원뿔(아래로)
DIMPLE = 2.4
STOP_CLR = 0.25

DLS = (DL0 - DL_H, DL0, DL0 + DL_H)
PHS = (PH0 - PH_H, PH0, PH0 + PH_H)
ASM = (DL0, PH0)


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def rounded(x0, y0, x1, y1, r=2.0):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, 16)


def uv(deg):
    return np.array((math.cos(deg * DEG), math.sin(deg * DEG)))


def seg(p, q, w):
    return LineString([p, q]).buffer(w / 2, 32)


# ═════════════════ 움직임 ═════════════════
def kin(dl, ph):
    a = 90.0 - dl / 2
    al, be = ph - a, ph + a
    c = np.array(C)
    D = c + L * uv(al)
    B = D + L * uv(be)
    F = c + 2 * L * uv(al)
    E = B + L * uv(al)
    A = F + 2 * L * uv(be)
    return dict(al=al, be=be, C=c, D=D, B=B, F=F, E=E, A=A, Bt=B + EX * uv(be + NOSE), At=A + 2 * EX * uv(be + NOSE), P=B + S_PEG * uv(al))


def tip_polar(dl):
    """(C 에서 B' 까지 거리, B 방향보다 앞선 각도)"""
    d = 2 * L * math.sin(dl * DEG / 2)
    b = (90.0 - dl / 2 + NOSE) * DEG
    x, y = d + EX * math.cos(b), EX * math.sin(b)
    return math.hypot(x, y), math.degrees(math.atan2(y, x))


def inverse(T):
    """가리킴 끝 B' 를 점 T 에 놓는 (dl, ph)"""
    v = np.asarray(T, float) - np.array(C)
    rho = math.hypot(*v)
    lo, hi = 40.0, 140.0
    for _ in range(60):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if tip_polar(m)[0] < rho else (lo, m)
    return lo, math.degrees(math.atan2(v[1], v[0])) - tip_polar(lo)[1]


RHO0 = tip_polar(DL0)[0]                                # 별 가운데까지
S0_C = tuple(np.array(C) + RHO0 * uv(TH_STAR))          # 작은 별 가운데
S1_C = tuple(2 * np.array(S0_C) - np.array(C))          # 큰 별 가운데


def star(c, r):
    pts = []
    for k in range(10):
        a = 90.0 + 36.0 * k
        q = r if k % 2 == 0 else r * 0.382
        pts.append((c[0] + q * math.cos(a * DEG), c[1] + q * math.sin(a * DEG)))
    return pts


STAR0, STAR1 = star(S0_C, R_STAR), star(S1_C, 2 * R_STAR)


def star_path(n=20):
    out = []
    for k in range(10):
        p, q = np.array(STAR0[k]), np.array(STAR0[(k + 1) % 10])
        out += [p + (q - p) * t for t in np.linspace(0, 1, n, endpoint=False)]
    return out


# ═════════════════ 평면 윤곽(막대 제 좌표) ═════════════════
CF_W0, CF_W1 = 24.6, 20.6
BTIP = (L + EX * math.cos(NOSE * DEG), EX * math.sin(NOSE * DEG))                    # DB 제 좌표의 B 가리킴 끝
ATIP = (2 * L + 2 * EX * math.cos(NOSE * DEG), 2 * EX * math.sin(NOSE * DEG))        # AF 제 좌표의 A 가리킴 끝


def nose(p, q):
    """p 에서 q 로 좁아지는 코(뿌리 폭 16, 끝 둥근 반지름 5)"""
    return unary_union([circ(8.0, p), circ(5.0, q)]).convex_hull                               # 긴 팔 CF: C 쪽은 넓게


@lru_cache(None)
def cf_outline():
    taper = Polygon([(0, -CF_W0 / 2), (2 * L, -CF_W1 / 2), (2 * L, CF_W1 / 2), (0, CF_W0 / 2)])
    return unary_union([taper, circ(R_C), circ(R_D, (L, 0)), circ(R_S, (2 * L, 0))])


@lru_cache(None)
def be_outline():
    return unary_union([box(0, -W_BAR / 2, L, W_BAR / 2), circ(R_S), circ(R_D, (L, 0)), circ(8.0, (S_PEG, 0))])


@lru_cache(None)
def db_outline():
    return unary_union([box(0, -W_BAR / 2, L, W_BAR / 2), circ(R_DD), circ(R_B, (L, 0)), nose((L, 0), BTIP)])


@lru_cache(None)
def af_outline():
    return unary_union([box(0, -W_BAR / 2, 2 * L, W_BAR / 2), Polygon([(L, -11.0), (2 * L, -9.0), (2 * L, 9.0), (L, 11.0)]), circ(R_D), circ(R_AE, (L, 0)), circ(R_S, (2 * L, 0)), nose((2 * L, 0), ATIP)])


def cf_plan():
    return cf_outline().difference(unary_union([circ(CBORE / 2), K.fit_hole(L, 0), K.fit_hole(2 * L, 0)]))


def be_plan():
    return be_outline().difference(unary_union([K.fit_hole(0, 0), K.fit_hole(L, 0), K.fit_hole(S_PEG, 0)]))


def db_plan():
    return db_outline().difference(unary_union([circ(JBORE / 2), circ(JBORE / 2, (L, 0))]))


def af_plan():
    return af_outline().difference(unary_union([circ(JBORE / 2), circ(JBORE / 2, (L, 0))]))


def place(g, org, ang):
    return affinity.translate(affinity.rotate(g, ang, origin=(0, 0)), float(org[0]), float(org[1]))


def frames(dl, ph):
    k = kin(dl, ph)
    return dict(cf=(k["al"], tuple(k["C"])), be=(k["al"], tuple(k["B"])), db=(k["be"], tuple(k["D"])), af=(k["be"], tuple(k["F"])))


OUT = dict(cf=cf_outline, be=be_outline, db=db_outline, af=af_outline)


def bar_w(n, dl, ph):
    ang, org = frames(dl, ph)[n]
    return place(OUT[n](), org, ang)


# ═════════════════ 멈춤 웅덩이 ═════════════════
@lru_cache(None)
def pocket():
    """짧은 막대 BE 의 멈춤 꼬치(P)가 갈 수 있는 곳 = (dl, ph) 네 끝을 두른 길"""
    lo, hi, p0, p1 = DL0 - DL_H, DL0 + DL_H, PH0 - PH_H, PH0 + PH_H
    ring = ([kin(d, p0)["P"] for d in np.linspace(lo, hi, 25)] + [kin(hi, p)["P"] for p in np.linspace(p0, p1, 25)]
            + [kin(d, p1)["P"] for d in np.linspace(hi, lo, 25)] + [kin(lo, p)["P"] for p in np.linspace(p1, p0, 25)])
    return Polygon(ring).buffer(K.SKEWER_D / 2 + STOP_CLR, 32)


# ═════════════════ 본(판) ═════════════════
@lru_cache(None)
def panel_outline():
    return rounded(-112.0, 12.0, 113.0, 170.0, 6.0)


def panel_holes():
    return [C, *(K.hole(h) for h in H_PEG)]


def panel_plan():
    return panel_outline().difference(unary_union([pocket(), *(K.fit_hole(*c) for c in panel_holes())]))


def digit(k, x, y, h=4.5):
    g = SF.text_shape(str(k), h, x, y - h / 2, anchor="middle", stroke=0.9)
    for q in getattr(g, "geoms", [g]):
        for ring in q.interiors:
            c = Polygon(ring).representative_point()
            g = g.difference(box(c.x - 0.25, c.y - 5.0, c.x + 0.25, c.y))
    return g


@lru_cache(None)
def engraving():
    ln = lambda pts, w: LineString(pts).buffer(w / 2, 4)          # noqa: E731
    g = [ln([*STAR0, STAR0[0]], 0.9), ln([*STAR1, STAR1[0]], 1.1)]
    for c, pts, r in ((S0_C, STAR0, R_STAR), (S1_C, STAR1, 2 * R_STAR)):
        for i in range(5):
            u = uv(90.0 + 72.0 * i)
            p = np.array(c) + (r + 7.0) * u
            g.append(digit(i + 1, float(p[0]), float(p[1])))
    v1 = np.array(STAR1[0]) - np.array(C)                           # C, 작은 별 1, 큰 별 1 은 한 줄
    n = float(np.linalg.norm(v1))
    u = v1 / n
    near = unary_union(g).buffer(2.1)                                 # 점선은 별 금과 숫자에서 2 mm 넘게 떨어짐(얇은 살이 안 남게)
    for t in np.arange(16.0, n - 6.0, 9.0):
        dash = ln([tuple(np.array(C) + t * u), tuple(np.array(C) + (t + 4.0) * u)], 0.7)
        if not dash.intersects(near):
            g.append(dash)
    keep = unary_union([circ(CAP_R + 2.0, C), pocket().buffer(2.0), *(circ(5.0, K.hole(h)) for h in H_PEG)])
    return unary_union(g).difference(keep).intersection(panel_outline().buffer(-2.0))


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def panel_local():
    m = K.prism(panel_outline(), 0.0, PAN_T) - K.prism(engraving(), PAN_T - GROOVE, PAN_T + 1.0) - K.prism(pocket(), POCKET_Z, PAN_T + 1.0)
    m += cyl(CPOST_R, PAN_T - 0.01, CPOST_TOP, C)
    for c in panel_holes():
        m -= cyl(K.FIT_D / 2, -1.0, 40.0, c, 64)
    return m


@lru_cache(None)
def cf_local():
    m = K.prism(cf_outline().difference(circ(CBORE / 2)), Z_L0, Z_L1)
    for x in (L, 2 * L):
        m += cyl(JPOST_R, Z_L1 - 0.01, JPOST_TOP, (x, 0))
        m -= cyl(K.FIT_D / 2, J_BOT, JPOST_TOP + 1.0, (x, 0), 64)
    return m


@lru_cache(None)
def be_local():
    m = K.prism(be_outline(), Z_L0, Z_L1)
    for x in (0.0, L):
        m += cyl(JPOST_R, Z_L1 - 0.01, JPOST_TOP, (x, 0))
        m -= cyl(K.FIT_D / 2, J_BOT, JPOST_TOP + 1.0, (x, 0), 64)
    return m - cyl(K.FIT_D / 2, -1.0, JPOST_TOP + 1.0, (S_PEG, 0), 64)


def tip_cone(p):
    return mf.Manifold.cylinder(Z_H0 + 0.01 - TIP_Z0, TIP_R1, TIP_R0, 64).translate((p[0], p[1], TIP_Z0))


def dimple(p):
    """가리킴 끝 바로 위의 45도 오목 점(윗면을 바닥에 대고 뽑아도 서포트가 필요 없음)"""
    return mf.Manifold.cylinder(DIMPLE + 0.5, 0.0, DIMPLE + 0.5, 64).translate((p[0], p[1], Z_H1 - DIMPLE))


@lru_cache(None)
def db_local():
    m = K.prism(db_plan(), Z_H0, Z_H1) + tip_cone(BTIP)
    return m - dimple(BTIP)


@lru_cache(None)
def af_local():
    m = K.prism(af_plan(), Z_H0, Z_H1) + tip_cone(ATIP)
    return m - dimple(ATIP)


@lru_cache(None)
def cap_solid():
    """마개(제 좌표: 아래 z = 0, 아래가 열린 막힌 구멍)"""
    return cyl(CAP_R, 0.0, CAP_H) - cyl(K.FIT_D / 2, -1.0, CAP_DEEP, n=64)


def at(m, ang, org):
    return m.rotate((0, 0, ang)).translate((float(org[0]), float(org[1]), 0))


def cap_at(p, z):
    return cap_solid().translate((float(p[0]), float(p[1]), z))


@lru_cache(None)
def board_solid():
    plate = box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])
    return K.prism(plate.difference(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])), -K.BOARD_T, 0.0)


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0))


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "본": panel_local(), "C 축 꼬치": sk(C, -K.BOARD_T, C_END),
         "C 마개": cap_at(C, CPOST_TOP + 0.1)}
    for h in H_PEG:
        d[f"본 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


BAR_NAME = dict(cf="긴 팔 CF", be="짧은 막대 BE", db="짧은 막대 DB", af="긴 팔 AF")
JOINT_ON = dict(D="cf", F="cf", B="be", E="be")          # 핀 기둥이 선 막대
BAR_LOCAL = dict(cf=cf_local, be=be_local, db=db_local, af=af_local)


@lru_cache(maxsize=256)
def movers(q):
    dl, ph = q
    k, fr = kin(dl, ph), frames(dl, ph)
    d = {BAR_NAME[n]: at(BAR_LOCAL[n](), *fr[n]) for n in ("cf", "be", "db", "af")}
    for j in "DFBE":
        d[f"{j} 핀"] = sk(k[j], J_BOT, J_BOT + SK_J)
        d[f"{j} 마개"] = cap_at(k[j], JPOST_TOP + 0.1)
    d["멈춤 꼬치"] = sk(k["P"], PEG_Z, PEG_Z + SK_STOP)
    return d


# ═════════════════ 힘(정역학) ═════════════════
PTS = dict(cf=(2 * L, 0.0), be=(0.0, 0.0), db=BTIP, af=ATIP)
JOINTS = dict(C=("cf", None, (0.0, 0.0)), D=("db", "cf", None), B=("db", "be", None), E=("af", "be", None), F=("af", "cf", None))


def statics_solve(dl, ph, load_bar, load_pt, f):
    """load_bar 의 점 load_pt(세계)에 힘 f, C 핀과 멈춤 꼬치(P)가 받침. 돌려줌: {관절: 힘(둘째 막대가 첫 막대에 주는 것)}, 멈춤 힘"""
    k = kin(dl, ph)
    names, bars = ["C", "D", "B", "E", "F", "P"], ["cf", "be", "db", "af"]
    A, b = np.zeros((12, 12)), np.zeros(12)

    def put(bar, col, p, s):
        i = 3 * bars.index(bar)
        A[i, col] += s
        A[i + 1, col + 1] += s
        A[i + 2, col] += -s * p[1]
        A[i + 2, col + 1] += s * p[0]
    for n, j in enumerate(names):
        if j == "P":
            put("be", 2 * n, k["P"], 1.0)
        else:
            a, c2, _ = JOINTS[j]
            put(a, 2 * n, k[j], 1.0)
            if c2:
                put(c2, 2 * n, k[j], -1.0)
    i = 3 * bars.index(load_bar)
    b[i], b[i + 1] = -f[0], -f[1]
    b[i + 2] = -(load_pt[0] * f[1] - load_pt[1] * f[0])
    x = np.linalg.solve(A, b)
    return {j: x[2 * n:2 * n + 2] for n, j in enumerate(names)}


@lru_cache(None)
def worst_forces():
    """한 손 50 N 을 네 막대의 끝에 24방향으로, 움직이는 범위 25자리에서: 관절과 멈춤의 가장 큰 힘, 막대 굽힘 모멘트"""
    top = {j: 0.0 for j in "CDBEFP"}
    cases = []
    for dl in np.linspace(DL0 - DL_H, DL0 + DL_H, 5):
        for ph in np.linspace(PH0 - PH_H, PH0 + PH_H, 5):
            fr = frames(dl, ph)
            for bar, p in PTS.items():
                ang, org = fr[bar]
                w = np.array(org) + p[0] * uv(ang) + p[1] * uv(ang + 90)
                for t in range(0, 360, 15):
                    f = X.HOLD * uv(t)
                    r = statics_solve(float(dl), float(ph), bar, w, f)
                    for j, v in r.items():
                        top[j] = max(top[j], float(np.hypot(*v)))
                    cases.append((float(dl), float(ph), bar, w, f, r))
    return top, cases


def zmod(g2, x, t, flat):
    """막대 윤곽(구멍 뺀 것) g2 를 x 자리에서 자른 단면의 단면 계수(벽 4겹과 위아래 1.2 mm 만). flat: 앞뒤 굽힘"""
    cut = g2.intersection(LineString([(x, -60), (x, 60)]))
    segs = [(p.bounds[1], p.bounds[3]) for p in getattr(cut, "geoms", [cut]) if not p.is_empty]
    if flat:
        return sum(X.slab(b - a, t) for a, b in segs)
    area, my, I = 0.0, 0.0, 0.0
    parts = []
    for a, b in segs:
        parts.append((a, b, t, 1.0))
        if b - a > 2 * X.WALL and t > 2 * X.SKIN:
            parts.append((a + X.WALL, b - X.WALL, t - 2 * X.SKIN, -1.0))
    for a, b, h, s in parts:
        area += s * h * (b - a)
        my += s * h * (b * b - a * a) / 2
    yc = my / area
    for a, b, h, s in parts:
        I += s * h * ((b - yc) ** 3 - (a - yc) ** 3) / 3
    return I / max(abs(v - yc) for ab in segs for v in ab)


def bar_moments():
    """막대마다 눕힌 면 안 굽힘의 가장 큰 응력(MPa, 자리 x). 관절 힘과 손 힘을 제 좌표로 옮겨 자름"""
    plans = dict(cf=cf_plan(), be=be_plan(), db=db_plan(), af=af_plan())
    zs = {n: {float(x): zmod(g, float(x), T_BAR, False) for x in np.arange(g.bounds[0] + 5.0, g.bounds[2] - 5.0, 2.0)} for n, g in plans.items()}
    top = {n: (0.0, 0.0) for n in plans}
    _, cases = worst_forces()
    for dl, ph, load_bar, w, f, r in cases:
        k, fr = kin(dl, ph), frames(dl, ph)
        for n in plans:
            ang, org = fr[n]
            ex, ey = uv(ang), uv(ang + 90)
            forces = []                                          # (x, y 힘 성분)
            for j, v in r.items():
                if j == "P":
                    if n == "be":
                        forces.append((S_PEG, float(v @ ey)))
                    continue
                a, c2, _ = JOINTS[j]
                for bar, s in ((a, 1.0), (c2, -1.0)):
                    if bar == n:
                        forces.append((float((k[j] - np.array(org)) @ ex), s * float(v @ ey)))
            if load_bar == n:
                forces.append((float((w - np.array(org)) @ ex), float(f @ ey)))
            for x, z in zs[n].items():
                M = abs(sum(fy * (xf - x) for xf, fy in forces if xf > x))
                sg = M / z
                if sg > top[n][0]:
                    top[n] = (sg, x)
    return top


def lift_rows():
    """위로(뒤판에서 떼는 쪽) 50 N: 관절에 붙들려 있다고 보고 바깥 끝에서 안쪽 관절까지의 외팔"""
    out = []
    for nm, g, root in (("긴 팔 AF 의 코(A 끝을 위나 옆으로 50 뉴턴)", af_plan(), (2 * L, 0.0)), ("짧은 막대 DB 의 코(B 끝을 위나 옆으로 50 뉴턴)", db_plan(), (L, 0.0))):
        tip = ATIP if root[0] > L else BTIP
        local = affinity.rotate(affinity.translate(g, -root[0], -root[1]), -NOSE, origin=(0, 0))      # 코를 x 축으로
        n = math.dist(root, tip)
        x0 = 11.0 if root[0] > L else R_B
        xs = [float(x) for x in np.arange(x0 + 0.5, n - 2.0, 1.0)]
        if not xs:
            continue
        out.append((f"{nm}, 위로", max(X.HOLD * (n - x) / zmod(local, x, T_BAR, True) for x in xs), X.LIM_P))
        out.append((f"{nm}, 옆으로", max(X.HOLD * (n - x) / zmod(local, x, T_BAR, False) for x in xs), X.LIM_P))
    for nm, g, xa, x0 in (("긴 팔 AF(A 끝을 위로 50 뉴턴)", af_plan(), ATIP[0], L), ("긴 팔 CF(F 끝을 위로 50 뉴턴)", cf_plan(), 2 * L, 0.0),
                          ("짧은 막대 DB(B 끝을 위로 50 뉴턴)", db_plan(), BTIP[0], 0.0), ("짧은 막대 BE(E 끝을 위로 50 뉴턴)", be_plan(), L, 0.0)):
        best = max((X.HOLD * (xa - x) / zmod(g, float(x), T_BAR, True), float(x)) for x in np.arange(x0 + 0.5, xa - 2.0, 1.0))
        out.append((f"{nm}, 가장 약한 자리 {best[1]:.0f} mm", best[0], X.LIM_P))
    return out


def stress_rows():
    top, _ = worst_forces()
    zc = (Z_L0 + Z_L1) / 2 - PAN_T
    arm = (Z_H0 + Z_H1) / 2 - Z_L1
    jf = max(top[j] for j in "DBEF")
    bm = bar_moments()
    arm_p = (Z_L0 - PAN_T) + (PAN_T - POCKET_Z) / 2            # 막대 밑에서 웅덩이 벽에 닿는 자리의 가운데까지
    rows = [(f"C 축 기둥 뿌리(C 에 {top['C']:.0f} 뉴턴)", X.post_stress(top["C"] * zc, CPOST_R, K.FIT_D / 2), X.LIM_X),
            (f"핀 기둥 뿌리(관절에 {jf:.0f} 뉴턴, 위 막대 가운데 높이)", X.post_stress(jf * arm, JPOST_R, K.FIT_D / 2), X.LIM_X),
            (f"멈춤 꼬치(웅덩이 벽에 {top['P']:.0f} 뉴턴)", X.skewer(top["P"], arm_p, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("멈춤 꼬치가 웅덩이 벽을 누르는 힘", top["P"] / (K.SKEWER_D * (PAN_T - POCKET_Z)), X.LIM_P),
            ("멈춤 꼬치가 막대 구멍 벽을 누르는 힘(꼬치 길이 속 6 mm)", top["P"] * (1 + arm_p / 6.0) / (K.SKEWER_D * 6.0), X.LIM_P),
            ("가리킴 원뿔 끝(위에서 50 뉴턴이 끝에 실릴 때 눌림)", X.HOLD / (math.pi * TIP_R1 ** 2), X.LIM_P)]
    rows += [(f"{BAR_NAME[n]} 눕힌 면 안 굽힘(제 좌표 {x:.0f} mm)", s, X.LIM_P) for n, (s, x) in bm.items()]
    rows += lift_rows()
    return rows


# ═════════════════ 두 배 어긋남 ═════════════════
def homo_error(play, n=72):
    """핀마다 구멍 놀음(반지름 play, C 는 따로)이 있을 때 B' 를 작은 별 위에 맞추면 A' 가 큰 별의 같은 자리에서 벗어나는 가장 큰 거리 mm.
    네 막대의 자세를 선형으로 풀고, 관절마다 가장 나쁜 방향을 더함"""
    cplay = (CBORE - 2 * CPOST_R) / 2 + max(play - (K.TURN_D - K.SKEWER_D) / 2, 0.0)
    worst = 0.0
    pts = [np.array(STAR0[i]) for i in range(10)] + star_path(4)
    for T in pts:
        dl, ph = inverse(T)
        k, fr = kin(dl, ph), frames(dl, ph)
        bars = ["cf", "be", "db", "af"]

        def row_of(bar, p):
            i = 3 * bars.index(bar)
            m = np.zeros((2, 12))
            r = p - np.array(fr[bar][1])
            m[0, i], m[1, i + 1] = 1.0, 1.0
            m[0, i + 2], m[1, i + 2] = -r[1], r[0]
            return m
        eq = [row_of("cf", k["C"])]
        for j, (a, b) in dict(D=("db", "cf"), B=("db", "be"), E=("af", "be"), F=("af", "cf")).items():
            eq.append(row_of(a, k[j]) - row_of(b, k[j]))
        eq.append(row_of("db", k["Bt"]))                          # 손이 B' 를 별 위에 둠
        M = np.vstack(eq)
        inv = np.linalg.solve(M, np.eye(12))
        S = row_of("af", k["At"]) @ inv                           # 2 x 12: 앞 10 은 관절 어긋남, 뒤 2 는 B' 자리
        tot = 0.0
        for a in np.linspace(0, 2 * math.pi, n, endpoint=False):
            u = np.array((math.cos(a), math.sin(a)))
            g = u @ S
            v = cplay * np.linalg.norm(g[0:2]) + play * sum(np.linalg.norm(g[2 + 2 * i:4 + 2 * i]) for i in range(4))
            tot = max(tot, v)
        worst = max(worst, tot)
    return float(worst)


def ideal_error():
    e = 0.0
    for T in [np.array(p) for p in STAR0] + star_path(20):
        dl, ph = inverse(T)
        k = kin(dl, ph)
        e = max(e, float(np.linalg.norm(k["Bt"] - T)), float(np.linalg.norm(k["At"] - (2 * T - np.array(C)))))
    return e


# ═════════════════ 끼임 ═════════════════
PIN_R = 11.0
SAME = "막대 길이와 핀 자리는 구멍 가운데 사이라 윤곽 오차에 안 바뀜. 끝 각은 멈춤 꼬치가 웅덩이 벽에 닿는 자리이고 놀음 0.25 mm 만큼 넓혀 1도 넓게 셈"
PL, PH_ = DL0 - DL_H - 1.0, DL0 + DL_H + 1.0
HAND = [("af", ATIP), ("cf", (2 * L, 0.0)), ("be", (L, 0.0)), ("db", BTIP)]
PAIRS = (("cf", "db", "D"), ("db", "be", "B"), ("be", "af", "E"), ("cf", "af", "F"))
PIN_LOC = dict(cf=dict(D=(L, 0.0), F=(2 * L, 0.0)), db=dict(D=(0.0, 0.0), B=(L, 0.0)), be=dict(B=(0.0, 0.0), E=(L, 0.0)), af=dict(F=(0.0, 0.0), E=(L, 0.0)))
TOP = dict(cf=Z_L1, be=Z_L1, db=Z_H1, af=Z_H1)


def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    d = lambda c, r: fat(circ(r, c, 48))                                           # noqa: E731
    out = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
           "본": ("fix", fat(panel_outline()), PAN_T),
           "C 기둥": ("fix", d(C, CPOST_R), CPOST_TOP), "C 마개": ("fix", d(C, CAP_R), CPOST_TOP + 0.1 + CAP_H)}
    for n in ("cf", "be", "db", "af"):
        g = OUT[n]()
        if n == "cf":
            g = g.difference(circ(CBORE / 2))
        if n in ("db", "af"):
            g = g.difference(unary_union([circ(JBORE / 2), circ(JBORE / 2, (L, 0))]))
        out[BAR_NAME[n]] = (n, fat(g), TOP[n])
    for j, n in JOINT_ON.items():
        p = PIN_LOC[n][j]
        out[f"{j} 기둥"] = (n, d(p, JPOST_R), JPOST_TOP)
        out[f"{j} 마개"] = (n, d(p, CAP_R), JPOST_TOP + 0.1 + CAP_H)
    out["멈춤 꼬치"] = ("be", d((S_PEG, 0.0), K.SKEWER_D / 2), PEG_Z + SK_STOP)
    return out


def open_path():
    return X.Path("막대를 벌리고 오므리기(돌림 가운데)", lambda t, e: frames(t, PH0), PL, PH_, "swing", hand=HAND, same=SAME)


def turn_path(dl):
    return X.Path(f"돌리기(벌림 {dl:.0f}도)", lambda t, e: frames(dl, t), PH0 - PH_H - 0.5, PH0 + PH_H + 0.5, "swing", hand=HAND, same=SAME)


def paths():
    return [open_path(), *(turn_path(d) for d in DLS)]


def plays():
    g = (K.TURN_D - K.SKEWER_D) / 2
    b = (JBORE - 2 * JPOST_R) / 2
    c = (CBORE - 2 * CPOST_R) / 2
    ends = lambda v: [(0.0, v, 0.0), (0.0, -v, 0.0), (0.0, 0.0, v), (0.0, 0.0, -v)]   # noqa: E731
    return {"cf": ends(c), "be": ends(max(g, b) + c), "db": ends(b + c), "af": ends(b + c)}


def own_skip():
    own, out = "제 축 기둥에 끼운 짝(마개 포함)", {}
    out.update({frozenset((BAR_NAME["cf"], n)): own for n in ("C 기둥", "C 마개")})
    for j, (a, b) in dict(D=("db", "cf"), B=("db", "be"), E=("af", "be"), F=("af", "cf")).items():
        out.update({frozenset((BAR_NAME[a], f"{j} {k}")): own for k in ("기둥", "마개")})
    return out


def pinch_skip():
    return {**own_skip(), **{frozenset((BAR_NAME[a], BAR_NAME[b])): "핀으로 이어진 짝: 따로 셈" for a, b, _ in PAIRS}}


def pinch_solids(path, t, e):
    if path.startswith("돌리기"):
        q = (float(re.search(r"(\d+)도", path).group(1)), float(min(max(t, PH0 - PH_H), PH0 + PH_H)))
    else:
        q = (float(min(max(t, DL0 - DL_H), DL0 + DL_H)), PH0)
    return [*statics().values(), *movers(q).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, paths(), plays=plays(), skip=pinch_skip(), rules=True, confirm=X.no_finger(pinch_solids))


class PinShape(CP.Shape):
    def __init__(self, g, pin):
        self.pin, self.full = pin, g.simplify(0.01)
        super().__init__(g.difference(Point(*pin).buffer(PIN_R, 48)))

    def rim(self, h, squeeze):
        if (h, squeeze) not in self._rim:
            self._rim[h, squeeze] = CP.rim(self.full, h, squeeze)
        return self._rim[h, squeeze]

    def fits(self, h, finger):
        k = "fit", h, finger
        if k not in self._rim:
            P_, N = self.rim(h, finger[1])
            far = np.hypot(*(P_ - np.array(self.pin)).T) >= PIN_R
            self._rim[k] = far & (self.dist(P_ + finger[0] / 2 * N) >= finger[0] / 2 - 0.3)
        return self._rim[k]


@lru_cache(None)
def pin_pinch(i, cut=True):
    """핀으로 이어진 짝 i. cut=False 면 핀 둘레를 안 자르고 통째로"""
    a, b, j = PAIRS[i]
    na, nb = BAR_NAME[a], BAR_NAME[b]

    def bodies(e):
        all_ = pinch_bodies(e)
        return {na: all_[na], nb: all_[nb]}
    pl = {k: v for k, v in plays().items() if k in (a, b)}
    Q = X.Pinch(bodies, [open_path()], plays=pl, rules=True, confirm=X.no_finger(pinch_solids))
    if cut:
        for er in Q.errors:
            for n, nm in ((a, na), (b, nb)):
                Q._S[nm, er] = PinShape(Q.body(er)[nm][1], PIN_LOC[n][j])
    return Q


# ═════════════════ 부품, 꼬치 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02, 0.03):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


PARTS = [
    dict(file="246-panel.stl", label="본(작은 별과 두 배 큰 별을 새긴 판, C 축 기둥과 멈춤 웅덩이)", count=1, make=lambda: flat_make(panel_local()),
         pose="평평한 뒷면을 바닥에 놓고 새긴 면이 위로 가게 뽑아요(서포트 없이). 벽 4겹, 채움 15퍼센트, 밝은 색"),
    dict(file="246-arm-cf.stl", label="긴 팔 CF(핀 기둥 D, F 가 한 몸)", count=1, make=lambda: flat_make(cf_local()),
         pose="눕힌 채 기둥이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 15퍼센트"),
    dict(file="246-link-be.stl", label="짧은 막대 BE(핀 기둥 B, E 가 한 몸)", count=1, make=lambda: flat_make(be_local()),
         pose="눕힌 채 기둥이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 15퍼센트"),
    dict(file="246-link-db.stl", label="짧은 막대 DB(가리킴 끝 B 가 한 몸)", count=1, make=lambda: flat_make(db_local().rotate((180, 0, 0))),
         pose="윗면을 바닥에 대고 뾰족한 원뿔이 위로 가게 뽑아요(서포트 없이). 벽 4겹, 빨간색"),
    dict(file="246-arm-af.stl", label="긴 팔 AF(가리킴 끝 A 가 한 몸)", count=1, make=lambda: flat_make(af_local().rotate((180, 0, 0))),
         pose="윗면을 바닥에 대고 뾰족한 원뿔이 위로 가게 뽑아요(서포트 없이). 벽 4겹, 파란색"),
    dict(file="246-cap.stl", label="마개", count=5, make=lambda: flat_make(cap_solid().rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_C, count=1, use="긴 팔 CF 의 축(본의 C 기둥 속)", at=[H_C]),
    dict(len=SK_J, count=4, use="마개를 붙드는 핀(막대 기둥 속)", at=["긴 팔 CF", "짧은 막대 BE"]),
    dict(len=SK_STOP, count=1, use="멈춤 꼬치(짧은 막대 BE 를 지나 본의 웅덩이로)", at=["짧은 막대 BE"]),
    dict(len=SK_PEG, count=len(H_PEG), use="본을 뒤판에", at=list(H_PEG)),
]
RINGS = {}
BUY = []
CUT_TXT = f"{SK_C} mm 1개, {SK_J} mm 4개, {SK_STOP} mm 1개, {SK_PEG} mm {len(H_PEG)}개"

# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="네 막대가 평행 사변형을 이루어서, 고정점 C 와 가리킴 끝 B, 가리킴 끝 A 는 언제나 한 직선 위에 있어요. "
              "그리고 C 에서 A 까지의 거리는 C 에서 B 까지의 거리의 두 배예요. 그래서 B 로 작은 별을 따라가면, A 는 C 를 기준으로 두 배 멀리 있는 같은 모양, 곧 두 배 큰 별을 따라가요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라 끝을 사포로 다듬어요. 뒤판은 바닥판에서 빼서 구멍 면이 위를 보게 책상에 눕혀요(입체 그림은 뒤판을 세운 모습이에요). "
        f"본을 놓고 {SK_PEG} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요. 꼬치는 본 속에 숨어요.",
        f"{SK_C} mm 꼬치 1개를 {H_C} 구멍의 둥근 기둥 속에 뒤판 뒷면까지 꽂아요.",
        "긴 팔 CF 의 큰 구멍을 C 기둥에 끼우고, 끝에 마개를 눌러 끼워요.",
        f"짧은 막대 BE 를 본 위에 놓고, 작은 구멍에 {SK_STOP} mm 꼬치 1개를 넣어 본의 웅덩이 바닥에 닿을 때까지 밀어요(윗면보다 조금 들어가요).",
        f"긴 팔 CF 의 기둥 둘과 짧은 막대 BE 의 기둥 둘의 구멍에 {SK_J} mm 꼬치 4개를 바닥까지 꽂아요.",
        "짧은 막대 DB 의 두 구멍을 CF 의 가운데 기둥과 BE 의 한쪽 기둥에, 긴 팔 AF 의 두 구멍을 CF 의 끝 기둥과 BE 의 다른 기둥에 끼워요. 뾰족한 원뿔이 아래로 가요. 네 기둥에 마개를 눌러 끼워요.",
        "B 코 끝의 오목한 점을 작은 별의 1 번 꼭짓점 위에 맞추고(점 바로 아래의 뾰족한 원뿔이 그 자리를 가리켜요) A 코 끝이 어디에 있는지 봐요. 2, 3, 4, 5 번도 맞춰 보고, B 를 작은 별의 금을 따라 천천히 한 바퀴 움직여요.",
    ],
    ask=["B 를 작은 별의 3 번 꼭짓점에 맞추면 A 는 큰 별의 몇 번 꼭짓점에 있을까요?",
         "C 에서 B 까지와 C 에서 A 까지를 자로 재어 견주어 보세요. 몇 배인가요? 자리를 바꿔도 같을까요?",
         "작은 별의 한 변과 큰 별의 한 변의 길이는 몇 배 다를까요? 넓이는 몇 배 다를까요?",
         "반대로 A 로 큰 그림을 따라가면 B 에는 어떤 크기의 그림이 생길까요?"],
    simplify=[
        "원래 그림은 A 에 연필을 끼워 그림을 그려요. 여기서는 연필 대신 뾰족한 가리킴 끝을 두고, 본에 새긴 두 배 큰 별 위를 가리키는지 눈으로 견주어요.",
        "원래 그림의 C 는 공 모양 손잡이가 달린 핀이에요. 여기서는 본의 둥근 기둥과 꼬치, 마개예요.",
        "원래는 C 와 연필의 미끄럼 조각을 옮겨 비율을 바꿔요. 여기서는 두 배 하나만 만들었어요.",
        "원래 막대는 가늘고 길어요. 손가락이 끼지 않게 이음 자리를 둥근 판으로 넓혔어요.",
        "B 와 A 의 가리킴 끝은 막대에서 비스듬히 낸 코 끝이에요. 이음 자리의 둥근 판에 별이 가리지 않게 밖으로 낸 것이에요. 두 코는 늘 같은 방향을 보고 A 의 코가 두 배 길어서, 두 배 관계는 그대로예요.",
        "막대가 너무 접히지 않게 짧은 막대 BE 밑에 멈춤 꼬치를 두고 본에 웅덩이를 팠어요. 그래서 움직일 수 있는 범위가 정해져 있어요.",
        "원래 그림은 책상 위의 평면도예요. 그대로 눕힌 뒤판 위에 만들었어요.",
    ],
    note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. "
         "막대를 위로 잡아당기면 마개와 함께 빠져요. 다시 눌러 끼우면 돼요. 두 별은 한쪽 구멍이 헐거우면 조금 어긋나 보일 수 있어요.",
)


# ═════════════════ 검사 ═════════════════
def anchors():
    tips, ends = [], []
    for dl in (DL0 - DL_H, DL0 + DL_H):
        for ph in (PH0 - PH_H, PH0 + PH_H):
            k = kin(dl, ph)
            tips.append((*k["At"], Z_H1))
            ends.append((*k["F"], Z_H1))
    return X.anchor_pull(panel_outline(), [C, *(K.hole(h) for h in H_PEG)], {"A 끝": tips, "F 끝": ends, "C 마개": [(C[0], C[1], CPOST_TOP + CAP_H)]})


def all_q():
    return [(float(d), float(p)) for d in np.linspace(DL0 - DL_H, DL0 + DL_H, 5) for p in np.linspace(PH0 - PH_H, PH0 + PH_H, 5)]


def seen():
    def tips_(q):
        k = kin(*q)
        return [np.array((p[0] + dx, p[1] + dy, Z_H1 + 0.05)) for p in (k["Bt"], k["At"]) for dx in (-2.0, 2.0) for dy in (-2.0, 2.0)]

    def stars_(q):
        return [np.array((p[0], p[1], PAN_T + 0.05)) for p in (*STAR0, *STAR1)]

    def bars_(q):
        k = kin(*q)
        pairs = (("C", "D", Z_L1), ("B", "E", Z_L1), ("D", "B", Z_H1), ("F", "E", Z_H1))
        return [np.array((*(k[a] + (k[b] - k[a]) * t), z + 0.05)) for a, b, z in pairs for t in (0.35, 0.5, 0.65)]

    def solids(q):
        return [m for n, m in {**statics(), **movers(q)}.items() if n != "뒤판"]
    eye = X.model_eye((-0.30, 1.80, 6.6), (-0.30, 1.75, 0.0), (0.0, 90.0, Z_H1), 60.0)
    return X.seen({"두 가리킴 끝": tips_, "별": stars_, "막대": bars_}, solids, [(DL0, PH0), (DL0 - DL_H, PH0), (DL0 + DL_H, PH0 - PH_H), (DL0, PH0 + PH_H)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = [H_C, *H_PEG]
    ext = [bar_w(n, d, p).bounds for n in OUT for d, p in all_q()]
    e = (min(q[0] for q in ext), min(q[1] for q in ext), max(q[2] for q in ext), max(q[3] for q in ext))
    po = panel_outline().bounds
    rows.add("자리: 축과 꼬치가 뒤판 구멍에, 구멍 둘레 살 2 mm 이상, 본과 움직이는 것이 뒤판 안이고 바닥판 윗면보다 위(세운 입체 그림)",
             all(K.name_of(*K.hole(h)) == h for h in holes) and po[1] >= K.BASE_TOP and po[3] <= K.BOARD_Y[1]
             and all(panel_outline().contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in panel_holes())
             and e[0] >= K.BOARD_X[0] and e[2] <= K.BOARD_X[1] and e[1] >= K.BASE_TOP and e[3] <= K.BOARD_Y[1],
             f"C 축 {H_C}, 본 꼬치 {', '.join(H_PEG)}. 움직이는 것 가로 {e[0]:.1f}에서 {e[2]:.1f}, 세로 {e[1]:.1f}에서 {e[3]:.1f} mm(뒤판 {K.BOARD_X[0]:g}에서 {K.BOARD_X[1]:g}, {K.BOARD_Y[0]:g}에서 {K.BOARD_Y[1]:g})")
    col = ratio = lens = 0.0
    for d, p in all_q():
        k = kin(d, p)
        u, v = k["B"] - k["C"], k["A"] - k["C"]
        col = max(col, abs(u[0] * v[1] - u[1] * v[0]) / np.linalg.norm(u))
        for tip, t2 in ((k["Bt"], k["At"]),):
            ratio = max(ratio, float(np.linalg.norm((t2 - k["C"]) - 2 * (tip - k["C"]))))
        lens = max(lens, *(abs(np.linalg.norm(k[a] - k[b]) - L) for a, b in (("C", "D"), ("D", "F"), ("D", "B"), ("B", "E"), ("E", "F"), ("E", "A"))))
    rows.add("요점: C, B, A 가 늘 한 직선이고 CA 는 CB 의 두 배. 가리킴 끝도 C 기준으로 두 배. 막대 여섯 마디의 길이는 늘 같음",
             col < 1e-9 and ratio < 1e-9 and lens < 1e-9,
             f"25자리에서 한 직선에서 벗어남 {col:.2g}, 두 배에서 벗어남 {ratio:.2g}, 마디 {L:g} mm 에서 벗어남 {lens:.2g} mm. 가리킴 끝은 핀 B 에서 {EX:g}, 점 A 에서 {2 * EX:g} mm(막대에서 {NOSE:g}도)")
    ie = ideal_error()
    p0 = (K.TURN_D - K.SKEWER_D) / 2
    e_nom, e_big, e_small = homo_error(p0), homo_error(p0 + 0.3), homo_error(max(p0 - 0.3, 0.0))
    rows.add("두 배 어긋남: B 를 작은 별에 맞출 때 A 끝이 큰 별 같은 자리에서 벗어남(선형 셈, 핀마다 가장 나쁜 방향)",
             ie < 1e-9 and e_nom <= 3.0,
             f"놀음 없이 {ie:.2g} mm(별 10 꼭짓점과 변 200점). 놀음 그린 대로(핀 반지름 {p0:.2f}, C {(CBORE - 2 * CPOST_R) / 2:.2f} mm) 최대 {e_nom:.2f}, "
             f"0.3 mm 작게 뽑혀 구멍이 커지면 최대 {e_big:.2f}, 0.3 mm 크게 뽑히면(핀 놀음 0, 실제로는 뻑뻑) {e_small:.2f} mm. 큰 별 바깥 반지름 {2 * R_STAR:g} mm")
    bad_in = [q for q in star_path(20) + [np.array(p) for p in STAR0]
              if not (DL0 - DL_H + 1 <= inverse(q)[0] <= DL0 + DL_H - 1 and PH0 - PH_H + 1 <= inverse(q)[1] <= PH0 + PH_H - 1)]
    rows.add("작은 별의 모든 점을 멈춤에 닿지 않고 따라갈 수 있음(끝에서 1도 넘게 안쪽)", not bad_in,
             f"별의 점 210개의 D 각 {min(inverse(q)[0] for q in star_path()):.1f}에서 {max(inverse(q)[0] for q in star_path()):.1f}도(범위 {DL0 - DL_H:g}에서 {DL0 + DL_H:g}), "
             f"방향 {min(inverse(q)[1] for q in star_path()):.1f}에서 {max(inverse(q)[1] for q in star_path()):.1f}도(범위 {PH0 - PH_H:g}에서 {PH0 + PH_H:g}). 밖 {len(bad_in)}개")
    pg = pocket()
    inside = min(pg.buffer(-(K.SKEWER_D / 2 + 0.1)).buffer(0.001).contains(Point(*kin(d, p)["P"])) for d, p in all_q())
    out_hit = [float((movers(q)["멈춤 꼬치"] ^ panel_local()).volume()) for q in
               [(DL0 - DL_H - 3, PH0), (DL0 + DL_H + 3, PH0), (DL0, PH0 - PH_H - 3), (DL0, PH0 + PH_H + 3)]]
    rows.add(f"멈춤: 멈춤 꼬치가 웅덩이 안에서만 움직이고 범위를 3도 넘으면 벽에 막힘. 웅덩이 바닥 {POCKET_Z:g} mm 남음, 새긴 별과 웅덩이가 안 겹침",
             inside and min(out_hit) > 0.3 and POCKET_Z >= 2.0 and engraving().intersection(pg).area < 0.01 and unary_union([LineString([*STAR0, STAR0[0]]), LineString([*STAR1, STAR1[0]])]).distance(pg) >= 2.0,
             f"범위를 3도 넘으면 겹침 {', '.join(f'{v:.1f}' for v in out_hit)} 세제곱 mm 로 막힘. 꼬치가 본 윗면 아래로 {PAN_T - PEG_Z:.1f} mm 내려감. 별 금과 웅덩이 사이 {unary_union([LineString([*STAR0, STAR0[0]]), LineString([*STAR1, STAR1[0]])]).distance(pg):.1f} mm")
    par = [min(bar_w("cf", d, p).distance(bar_w("be", d, p)) for d, p in all_q()), min(bar_w("db", d, p).distance(bar_w("af", d, p)) for d, p in all_q())]
    rows.add("같은 층의 나란한 막대 사이는 가는 손가락(10 mm)이 들지 못하게 좁거나 눌리지 않을 만큼 넓음(값은 끼임 셈에서 판정)", True,
             f"아래 층(CF 와 BE) 가장 가까운 곳 {par[0]:.1f}, 위 층(DB 와 AF) {par[1]:.1f} mm")
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4), *(j for i in range(4) for c in (True, False) for j in X.pinch_jobs(f"pin_pinch({i}, {c})", 1))])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 뒤판, 본, C 기둥과 마개, 네 막대, 핀 기둥과 마개(핀으로 이어진 막대 짝은 아래에 따로)")
    for i, (a, b, j) in enumerate(PAIRS):
        whole = pin_pinch(i, False).merge([J[x] for x in X.pinch_jobs(f"pin_pinch({i}, False)", 1)])
        cut = pin_pinch(i, True).merge([J[x] for x in X.pinch_jobs(f"pin_pinch({i}, True)", 1)])
        rows.pinch(cut, f"손가락 끼임: {BAR_NAME[a]}와 {BAR_NAME[b]}, 핀 {j}에서 {PIN_R:g} mm 밖(자르지 않은 통째 값: 지름 16 {whole['F16']:.1f}, 가는 손가락 {whole['F10']:.1f} 뉴턴)")
    top, _ = worst_forces()
    rows.stress(stress_rows(), note=f"잡고 누르거나 밀고 당기는 힘은 모두 50 뉴턴. 관절에 걸리는 가장 큰 힘 C {top['C']:.0f}, D {top['D']:.0f}, B {top['B']:.0f}, E {top['E']:.0f}, F {top['F']:.0f}, 멈춤 {top['P']:.0f} 뉴턴. "
                "위에서 누르면 0.3에서 0.6 mm 뒤의 본이 받음. 위로 당기면 마개가 빠짐(마개는 눌러 끼운 것)")
    rows.pegs(anchors(), len(H_PEG) + 1)
    v, who, n = X.overlap(statics(), lambda q: movers(q), all_q())
    rows.add("실제 입체끼리 겹침 0(25자리)", v <= X.TOL_V, f"겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    rows.add("스치는 틈: 아래 막대와 본 0.6, 위아래 층 사이 0.5, 기둥과 구멍 0.35, 마개, 원뿔 끝과 본",
             Z_L0 - PAN_T >= 0.4 and Z_H0 - Z_L1 >= 0.4 and (JBORE / 2 - JPOST_R) >= 0.19 and JPOST_TOP + 0.1 - Z_H1 >= 0.4 and TIP_Z0 - PAN_T >= 0.29,
             f"본과 {Z_L0 - PAN_T:.1f}, 층 사이 {Z_H0 - Z_L1:.1f}, 구멍 {JBORE / 2 - JPOST_R:.2f}(C {(CBORE / 2 - CPOST_R):.2f}), 마개 {JPOST_TOP + 0.1 - Z_H1:.1f}, 원뿔 끝 {TIP_Z0 - PAN_T:.1f} mm")
    m = movers(ASM)
    z = (0, 0, 1)
    order = [("본", S0["본"], z, 40.0), *((f"본 꼬치 {h}", S0[f"본 꼬치 {h}"], z, 40.0) for h in H_PEG), ("C 축 꼬치", S0["C 축 꼬치"], z, 40.0),
             ("긴 팔 CF", m["긴 팔 CF"], z, 40.0), ("C 마개", S0["C 마개"], z, 20.0), ("짧은 막대 BE", m["짧은 막대 BE"], z, 40.0),
             ("멈춤 꼬치", m["멈춤 꼬치"], z, 30.0), *((f"{j} 핀", m[f"{j} 핀"], z, 40.0) for j in "DFBE"),
             ("짧은 막대 DB", m["짧은 막대 DB"], z, 30.0), ("긴 팔 AF", m["긴 팔 AF"], z, 30.0), *((f"{j} 마개", m[f"{j} 마개"], z, 15.0) for j in "DFBE")]
    od = X.assembly([S0["뒤판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vols = {p["file"]: p["make"]().volume() / 1000 for p in PARTS}
    rows.add("출력물 하나 300 세제곱 cm 아래", max(vols.values()) < 300, ", ".join(f"{k[4:-4]} {v:.0f}" for k, v in vols.items()) + " 세제곱 cm")
    ok_len = (all(s_["len"] % 5 == 0 for s_ in SKEWERS) and C_END - (CPOST_TOP + 0.1) >= 2.0 and C_END <= CPOST_TOP + 0.1 + CAP_DEEP
              and J_BOT >= Z_L0 + 3.0 and J_BOT + SK_J - (JPOST_TOP + 0.1) >= 2.0 and J_BOT + SK_J <= JPOST_TOP + 0.1 + CAP_DEEP
              and PEG_Z > POCKET_Z and PEG_Z + SK_STOP <= Z_L1 and -K.BOARD_T + SK_PEG <= PAN_T - 1.0)
    rows.add("꼬치 길이 5 mm 단위, 마개에 2 mm 넘게 물리고 끝이 마개 속, 멈춤 꼬치가 웅덩이 바닥 위, 본 꼬치는 앞으로 안 튀어나옴", ok_len,
             f"{CUT_TXT}. C 축 끝 {C_END:g}(마개 {CPOST_TOP + 0.1:g}부터), 핀 {J_BOT:g}에서 {J_BOT + SK_J:g}(마개 {JPOST_TOP + 0.1:g}부터), 멈춤 꼬치 {PEG_Z:g}에서 {PEG_Z + SK_STOP:g}, 본 꼬치 끝 {-K.BOARD_T + SK_PEG:g}")
    used = {}
    for t_ in T:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(x_)] = used.get(int(x_), 0) + int(y_)
    want = {}
    for s_ in SKEWERS:
        want[s_["len"]] = want.get(s_["len"], 0) + s_["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [q for q in (*X.Rows.BAD, "뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U](?:1[0-5]|[1-9])\b", t_)}
    ok = not wrong and used == want and 4 <= len(T) <= 9 and named == set(holes)
    rows.add("학생 글: 기호와 어려운 단위 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {wrong} {used} {want} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = dict(cf=("#93c5fd", "#1e40af"), be=("#a5b4fc", "#3730a3"), db=("#fca5a5", "#b91c1c"), af=("#fcd34d", "#b45309"), cap=("#cbd5e1", "#475569"))


def front(q):
    k = kin(*q)
    d = {n: place(dict(cf=cf_plan, be=be_plan, db=db_plan, af=af_plan)[n](), frames(*q)[n][1], frames(*q)[n][0]) for n in ("cf", "be", "db", "af")}
    d["caps"] = unary_union([circ(CAP_R, k[j]) for j in "DFBE"])
    d["ccap"] = circ(CAP_R, C)
    d["marks"] = unary_union([circ(DIMPLE, k["Bt"]), circ(DIMPLE, k["At"])])
    return d


def draw_panel(f):
    f.path(panel_plan(), "#f8fafc", "#64748b", 1.0)
    f.path(pocket(), "#e2e8f0", "#94a3b8", 0.8)
    f.path(engraving(), "#334155", "none", 0)
    for h in H_PEG:
        f.skewer_end(*K.hole(h), name="")


def draw_mech(f, g, op=0.9):
    for n in ("cf", "be"):
        f.path(g[n], *COL[n], 1.0, op)
    for n in ("db", "af"):
        f.path(g[n], *COL[n], 1.0, op)
    f.path(g["ccap"], *COL["cap"], 1.0)
    f.path(g["caps"], *COL["cap"], 1.0)
    f.path(g["marks"], "#111827", "none", 0)


def draw_assembly():
    f = K.Fig(1600, 1060)
    f.text(20, 30, f"{NO:03d} {NAME} — 눕힌 뒤판을 위에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "C, 가리킴 끝 B, 가리킴 끝 A 는 늘 한 직선 위에 있고 C 에서 A 까지는 B 까지의 두 배예요. 흐린 선은 B 를 작은 별의 다른 꼭짓점에 둔 모습이에요.", "s", "start", px=True)
    s = 4.6
    f.at(800, 950, s)
    f.board()
    draw_panel(f)
    g = front(ASM)
    for i in (2, 6):
        q = front(inverse(STAR0[i]))
        for n in ("cf", "be", "db", "af"):
            f.path(q[n], "none", "#94a3b8", 0.8)
    draw_mech(f, g, 0.85)
    k = kin(*ASM)
    f.line(C[0], C[1], float(k["At"][0]), float(k["At"][1]), "dim")
    lx, rx = -124.0, 124.0
    f.label(C[0], C[1] + 3, lx, 160, f"고정점 C({H_C}) 기둥과 마개", "end", "s")
    f.label(*(k["C"] + (k["D"] - k["C"]) * 0.55), lx, 106, "긴 팔 CF", "end", "s")
    f.label(*k["D"], lx, 78, "핀 D", "end", "s")
    f.label(*k["F"], lx, 30, "핀 F", "end", "s")
    f.label(*(k["F"] + (k["E"] - k["F"]) * 0.5), rx, 30, "긴 팔 AF", "start", "s")
    f.label(*(k["D"] + (k["B"] - k["D"]) * 0.5), lx, 54, "짧은 막대 DB", "end", "s")
    f.label(*(k["B"] + (k["E"] - k["B"]) * 0.65), rx, 52, "짧은 막대 BE(밑에 멈춤 꼬치)", "start", "s")
    f.label(*k["E"], rx, 74, "핀 E", "start", "s")
    f.label(*k["Bt"], -40, 186, "가리킴 끝 B", "middle", "s")
    f.label(*k["At"], rx, 112, "가리킴 끝 A", "start", "s")
    f.label(*STAR0[2], -70, 186, "작은 별", "middle", "s")
    f.label(*STAR1[8], rx, 134, "두 배 큰 별", "start", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1600, 1500)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at_ = {"panel": (440, 380, 3.4), "arm-cf": (1150, 220, 3.4), "link-be": (1150, 520, 3.4), "link-db": (360, 920, 3.4),
           "arm-af": (1080, 920, 3.4), "cap": (360, 1200, 5.0)}
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at_[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - hh * s - 30, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        if key == "panel":                                              # 새긴 별과 멈춤 웅덩이(얕게 판 곳)
            x0, y0, x1, y1 = panel_outline().bounds
            move = lambda g: affinity.translate(g, -(x0 + x1) / 2, -(y0 + y1) / 2)        # noqa: E731
            f.path(move(pocket()), "#fed7aa", "#9a3412", 1.0)
            f.path(move(engraving()), "#7c2d12", "none", 0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        f.text(cx, cy + hh * s + 34, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 1380, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.", "마개 5개. 막대 둘은 뾰족한 원뿔이 위를 보게 뽑아요."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    g = front(ASM)
    pan = panel_outline().difference(unary_union([K.fit_hole(*c) for c in panel_holes()]))
    pit = pocket()
    stars = unary_union([LineString([*STAR0, STAR0[0]]).buffer(0.8), LineString([*STAR1, STAR1[0]]).buffer(0.8)])
    cpost = circ(CPOST_R, C)
    low = [g["cf"], g["be"]]
    posts = [unary_union([circ(JPOST_R, kin(*ASM)[j]) for j in "DFBE"])]
    peg = circ(K.SKEWER_D / 2 + 0.5, kin(*ASM)["P"])
    high = [g["db"], g["af"], g["caps"]]
    sk_all = [*H_PEG, H_C]
    steps = [
        dict(cap=Tx[0], new=[pan], sk=H_PEG, text=[(10, 60, "빗금 친 본에는 두 별과 얕은 웅덩이가 있어요")]),
        dict(cap=Tx[1], old=[pan, pit, stars, cpost], sk_old=H_PEG, sk=[H_C]),
        dict(cap=Tx[2], old=[pan, pit, stars], sk_old=sk_all, new=[g["cf"], g["ccap"]]),
        dict(cap=Tx[3], old=[pan, pit, stars, g["cf"], g["ccap"]], sk_old=sk_all, new=[g["be"], peg]),
        dict(cap=Tx[4], old=[pan, pit, stars, *low, g["ccap"]], sk_old=sk_all, new=posts),
        dict(cap=Tx[5], old=[pan, pit, stars, *low, g["ccap"]], sk_old=sk_all, new=high),
        dict(cap=Tx[6], old=[pan, pit, stars, *low, g["ccap"], *high], sk_old=sk_all, text=[(20, 30, "B 를 작은 별에 맞추면 A 는 큰 별에")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(눕힌 뒤판)", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 눕힌 뒤판을 위에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    return dict(turn=0, view=dict(az=20, el=16), steps=[
        dict(text=T[0], add=[pr("panel", S_["본"]), *(sk_(SK_PEG, h, S_[f"본 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[1], add=[sk_(SK_C, H_C, S_["C 축 꼬치"])]),
        dict(text=T[2], add=[pr("arm-cf", m["긴 팔 CF"]), pr("cap", S_["C 마개"])]),
        dict(text=T[3], add=[pr("link-be", m["짧은 막대 BE"]), sk_(SK_STOP, "짧은 막대 BE", m["멈춤 꼬치"])]),
        dict(text=T[4], add=[sk_(SK_J, "긴 팔 CF", m["D 핀"]), sk_(SK_J, "긴 팔 CF", m["F 핀"]), sk_(SK_J, "짧은 막대 BE", m["B 핀"]), sk_(SK_J, "짧은 막대 BE", m["E 핀"])]),
        dict(text=T[5], add=[pr("link-db", m["짧은 막대 DB"]), pr("arm-af", m["긴 팔 AF"]), *(pr("cap", m[f"{j} 마개"]) for j in "DFBE")]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
