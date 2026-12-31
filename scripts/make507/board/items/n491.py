# 491 캡스턴(닻 감는 기계) — 출력만으로 만들기 (눕힌 뒤판)
# 세로 축 통의 머리에 긴 막대 둘을 꽂아 돌리면 끈이 통에 감겨, 책상 끝 너머에 매달린 닻이 올라와요.
# 통 아래 원반에 한 몸으로 낸 탄력 걸쇠가 받침의 안쪽 톱니에 걸려, 손을 놓아도 닻이 떨어지지 않아요.
# 원본: src/mm507/models/m491.ts, 설계표 docs/mm507-sheets/491.md. 원본과 다른 것은 GUIDE["simplify"].
# 좌표(mm): 눕힌 뒤판을 위에서 본 것. x 오른쪽, y 먼 쪽, z 위(뒤판 앞면 = 0). 뒤판의 오른쪽 끝이 책상 밖으로 나옴.
# 통의 각 a(도)는 반시계가 +. 감는 쪽은 위에서 보아 시계(a = -w, w 가 감은 각).
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import stage as ST  # noqa: E402

NO = 491
NAME = "캡스턴(닻 감는 기계)"
MODEL = "m491"
DEG = math.pi / 180
RHO, G9 = 1.24e-3, 9.81e-3
MU = 0.3                                                # PLA 끼리, PLA 와 끈
E_PLA = 3000.0

# ═════════════════ 자리 ═════════════════
H_C = "H8"
C = K.hole(H_C)                                         # (-30, 90)
H_BASE = ["A8", "O8", "H1", "H15", "B5", "N5", "B11", "N11", "E2", "K2", "E14", "K14"]      # 받침(축에서 67에서 70)
H_LIP = ["S3", "U2", "S5", "U4", "S7", "U7", "S9", "U9"]        # 끈 턱
SK_AX, SK_PEG = 60, 10
AX_END = -K.BOARD_T + SK_AX                             # 54

# ═════════════════ 앞뒤(위아래) 쌓기 ═════════════════
Z_FL, Z_RING = 4.0, 13.4                                # 받침 바닥, 톱니 고리 윗면
Z_D0, Z_D1 = 4.4, 12.4                                  # 통의 아래 원반(걸쇠)
Z_DR, Z_CH, Z_HD = 22.0, 28.75, 46.0                    # 허리 끝, 모따기 끝, 머리 윗면
Z_POST = 46.5
CAP_Z0, CAP_Z1, CAP_HOLE_TOP = 46.6, 57.0, AX_END + 0.2
CAP_R = 15.0
R_POST, R_BORE = 11.0, 11.4
R_DRUM, R_HEAD, R_DISC = 27.25, 34.0, 40.0
R_BASE = 78.0

# ═════════════════ 톱니와 걸쇠 ═════════════════
N_T = 16
PITCH = 360.0 / N_T
R_T, R_F, R_RING = 42.0, 43.2, 47.0                     # 톱니 끝(안), 골, 고리 바깥
T_ARM = 2.02                                            # 걸쇠 팔(곧은 막대) 두께
R_ROOT, A_ROOT, A_TIP = 35.6, 16.0, 90.0                # 걸쇠 뿌리의 자리와 코의 면(통 좌표 각)
R_NOSE = 43.3                                           # 코 끝(골보다 0.1 커서 늘 눌려 있음)
GAP0, GAP1 = 0.9, 2.5 
GAP_OUT = 1.0                                            # 팔 바깥쪽 틈(바깥은 원반의 반달 살이 메움)                                  # 팔 안쪽 홈 벽까지 틈: 뿌리에서 코 끝에서
NUB_S, NUB_R, NUB_H = 1.0, 1.6, 2.0                     # 돌기: 팔 길이의 몫, 반지름, 높이

# ═════════════════ 막대, 끈, 턱, 닻 ═════════════════
R_IN, R_OUT = 14.2, 72.0                                # 막대 안 끝과 바깥 끝
BAR_A = (0.0, 180.0)
MARK_IN, MARK_OUT = 38.0, 67.0                          # 손가락 홈(안쪽, 바깥쪽)
Z_BAR = 29.52
BW, BH = 8.0, 6.0                                       # 막대 반 폭, 옆 높이(위는 45도 지붕)
SW = 8.25
ROPE_D = 1.5
R_ROPE = R_DRUM + ROPE_D / 2 + 0.02
Z_ROPE = 17.0
Y_ROPE = C[1] - R_ROPE
LIP_C = (113.0, Z_ROPE - 0.75 - 12.0)                   # 둥근 턱의 가운데(x, z)
LIP_R = 12.0
X_HANG = LIP_C[0] + LIP_R + ROPE_D / 2
AN_T, AN_H = 20.0, 100.0
N_AN = 2
Z_AN = -60.0                                            # 그림에서 닻 위 끝
TABLE_X = 100.0                                         # 책상 끝


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def rot_pt(p, a):
    c, s = math.cos(a * DEG), math.sin(a * DEG)
    return (c * p[0] - s * p[1], s * p[0] + c * p[1])


def sector(r0, r1, a0, a1):
    n = max(4, int(abs(a1 - a0)) + 2)
    aa = np.linspace(a0, a1, n)
    return Polygon([pol(r1, a) for a in aa] + [pol(r0, a) for a in aa[::-1]])


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def ring_plan():
    """안쪽 톱니 고리(축이 원점). 각 22.5k 에 곧은 면: 반지름이 골에서 끝으로 뚝 줄어듦"""
    inner = []
    for k in range(N_T):
        for f in np.linspace(0.0, 1.0, 46):
            inner.append(pol(R_T + (R_F - R_T) * f, PITCH * (k + f)))
    return circ(R_RING, n=256).difference(Polygon(inner))


PIV = pol(R_ROOT, A_ROOT)
TIP = pol(41.9, A_TIP - 0.3)                            # 걸쇠 팔의 가운데 선이 닿는 곳(톱니 면의 힘 자리)
CHORD = math.dist(PIV, TIP)
AX = ((TIP[0] - PIV[0]) / CHORD, (TIP[1] - PIV[1]) / CHORD)              # 뿌리에서 코 쪽
INW = (-AX[1], AX[0]) if (-AX[1] * TIP[0] + AX[0] * TIP[1]) < 0 else (AX[1], -AX[0])      # 팔에서 안쪽(통 가운데 쪽)
NUB_P = (PIV[0] + AX[0] * CHORD * NUB_S, PIV[1] + AX[1] * CHORD * NUB_S)


def arm_pt(s, off):
    """팔 뿌리에서 s mm, 가운데 선에서 안쪽으로 off mm"""
    return (PIV[0] + AX[0] * s + INW[0] * off, PIV[1] + AX[1] * s + INW[1] * off)


@lru_cache(None)
def disk_rest():
    """통 아래 원반에서 걸쇠를 뺀 것(통 좌표): 팔 안쪽은 벌어지는 홈, 바깥쪽은 통째로 깎음"""
    h = T_ARM / 2
    slot = Polygon([arm_pt(0.0, h + GAP0), arm_pt(CHORD + 6.0, h + GAP1 + 6.0 * (GAP1 - GAP0) / CHORD), arm_pt(CHORD + 6.0, 0), arm_pt(0.0, 0)])
    outer = unary_union([Polygon([arm_pt(0.0, -h - GAP_OUT), arm_pt(CHORD + 6.0, -h - GAP_OUT), arm_pt(CHORD + 6.0, 0.0), arm_pt(0.0, 0.0)]),
                         sector(37.5, 52.0, A_TIP - 12.0, A_TIP + 1.4)])
    g = circ(R_DISC, n=256).difference(unary_union([slot, outer]))
    g = g.buffer(-1.05, 16).buffer(1.05, 16).intersection(g)        # 얇은 가시는 덜어 냄
    return g.difference(circ(R_BORE, n=64))


@lru_cache(None)
def tongue_plan():
    """탄력 걸쇠(통 좌표, 굽지 않은 모양): 곧은 팔 + 코"""
    h = T_ARM / 2
    arm = Polygon([arm_pt(-1.0, -h), arm_pt(CHORD, -h), arm_pt(CHORD, h), arm_pt(-1.0, h)])
    nose = Polygon([pol(39.6, A_TIP), pol(R_NOSE, A_TIP), pol(R_NOSE, A_TIP - 1.6), pol(41.0, A_TIP - 5.0), pol(39.6, A_TIP - 5.0)])
    return unary_union([arm, nose]).buffer(0.01, 4).buffer(-0.01, 4)


NOSE_C = pol(R_NOSE - 0.8, A_TIP)
_d = (NOSE_C[0] - PIV[0], NOSE_C[1] - PIV[1])
SU = 1.0 if (-_d[1] * NOSE_C[0] + _d[0] * NOSE_C[1]) < 0 else -1.0      # +u(안쪽)로 휘는 회전 방향
U_MAX = math.degrees(GAP1 / CHORD)


@lru_cache(None)
def nub_plan():
    """코 위의 돌기(아래가 뜨지 않게 코 윤곽 안)"""
    return circ(NUB_R + 0.5, NUB_P, 48).intersection(tongue_plan())


def tongue_at(u, g=None):
    return affinity.rotate(g if g is not None else tongue_plan(), SU * u, origin=PIV)


def face_off(e):
    """윤곽이 e 통통하면 곧은 면에 닿는 자리가 두 윤곽 몫만큼 돌아감(도)"""
    return math.degrees(2 * e / 42.0)


@lru_cache(None)
def follow_u(e=0.0):
    """감는 각 w 0에서 390도까지 걸쇠가 안쪽으로 휜 각 u(도): 톱니 윤곽에 실제로 닿게 풂"""
    ring, tg = ring_plan(), tongue_plan()
    if e:
        ring, tg = ring.buffer(e, 8), tg.buffer(e, 8)

    def pose_b(u):
        q = rot_pt(PIV, SU * u)
        return (SU * u, (PIV[0] - q[0], PIV[1] - q[1]))
    ts = np.linspace(0.0, 2 * PITCH, 301)                # 톱니 한 칸마다 같은 모양이라 둘째 칸만 씀
    f = X.follow(ring, lambda w: (w + face_off(e), (0.0, 0.0)), tg, pose_b, ts, 0.0, (0.0, 12.0), 1, step=0.4)
    U = np.array([f(t) for t in ts])
    return lambda w: float(np.interp(PITCH + w % PITCH, ts, U))


def u_of(w, e=0.0):
    return follow_u(e)(w)


def u_rel():
    """손으로 걸쇠를 젖혔을 때: 코가 톱니 끝보다 0.35 안쪽"""
    return math.degrees((R_NOSE - R_T + 0.35) / (CHORD * math.cos(_ang_between())))


def _ang_between():
    """코가 도는 방향과 반지름 방향 사이 각"""
    v = (-_d[1], _d[0])
    n = (NOSE_C[0] / math.hypot(*NOSE_C), NOSE_C[1] / math.hypot(*NOSE_C))
    return math.acos(min(abs(v[0] * n[0] + v[1] * n[1]) / math.hypot(*v), 1.0))


def bar_plan(a):
    """막대 윤곽(통 좌표): 손가락 홈 두 곳"""
    g = box(R_IN, -BW, R_OUT, BW)
    for r in (MARK_IN, MARK_OUT):
        for s in (-1, 1):
            g = g.difference(Polygon([(r - 3.0, s * (BW + 0.5)), (r, s * (BW - 2.0)), (r + 3.0, s * (BW + 0.5))]))
    return affinity.rotate(g, a, origin=(0, 0))


def pent(w, h, x0, x1, z0):
    """x 로 누운 오각 막대(아래 평평, 위 45도 지붕)"""
    pts = [(x, y, z) for x in (x0, x1) for y, z in ((-w, z0), (w, z0), (w, z0 + h), (0.0, z0 + h + w), (-w, z0 + h))]
    return mf.Manifold.hull_points(pts)


def base_outline():
    return circ(R_BASE, C, 256)


def lip_foot():
    return box(55.0, 24.0, 115.0, 110.0)


def anchor_plan():
    """닻(뽑는 좌표: u 가로, v 세로. 위 끝 v = 0)"""
    ring = circ(9.0, (0, -9.0))
    shank = box(-7.0, -90.0, 7.0, -12.0)
    stock = unary_union([box(-28.0, -34.0, 28.0, -24.0), circ(7.0, (-28.0, -29.0)), circ(7.0, (28.0, -29.0))])
    arms = sector(24.0, 40.0, 200.0, 340.0)
    arms = affinity.translate(arms, 0.0, -60.0)
    fl = []
    for a, s in ((200.0, -1), (340.0, 1)):
        c = pol(32.0, a, (0, -60.0))
        fl.append(Polygon([(c[0] - 10.0, c[1] - 4.0), (c[0] + 10.0, c[1] - 4.0), (c[0] + 3.0 * s, c[1] + 16.0)]))
    g = unary_union([ring, shank, stock, arms, *fl]).buffer(1.0, 8).buffer(-1.0, 8)
    return g.difference(unary_union([circ(3.5, (0, -7.0)), circ(3.5, (0, -93.0))]))


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def base_solid_p():
    """받침(톱니 고리와 축 기둥이 한 몸), 세계 좌표"""
    m = K.prism(base_outline(), 0.0, Z_FL) + K.prism(affinity.translate(ring_plan(), *C), Z_FL - 0.01, Z_RING)
    m += cyl(R_POST, Z_FL - 0.01, Z_POST, C)
    m -= cyl(K.FIT_D / 2, -1.0, 60.0, C, 64)
    for h in H_BASE:
        m -= cyl(K.FIT_D / 2, -1.0, Z_FL + 0.02, K.hole(h), 64)
    return m


@lru_cache(None)
def barrel_fixed():
    """통에서 걸쇠를 뺀 것(통 좌표, z 는 세계)"""
    post = lambda r0, r1, z0, z1: mf.Manifold.cylinder(z1 - z0, r0, r1, 128).translate((0, 0, z0))      # noqa: E731
    m = K.prism(disk_rest(), Z_D0, Z_D1) + post(R_DRUM, R_DRUM, Z_D1 - 0.01, Z_DR)
    m += post(R_DRUM, R_HEAD, Z_DR - 0.01, Z_CH)
    m += post(R_HEAD, R_HEAD, Z_CH - 0.0005, Z_HD)
    m -= cyl(R_BORE, 0.0, 60.0, n=64)
    for a in BAR_A:
        m -= pent(SW, BH + 0.02, R_IN - 0.2, 40.0, Z_BAR - 0.02).rotate((0, 0, a))
    return m


def barrel_local(u=0.0):
    t = K.prism(tongue_plan(), Z_D0, Z_D1) + K.prism(nub_plan(), Z_D1 - 0.01, Z_D1 + NUB_H)
    if u:
        t = t.translate((-PIV[0], -PIV[1], 0)).rotate((0, 0, SU * u)).translate((PIV[0], PIV[1], 0))
    return barrel_fixed() + t


def place(m, a):
    return m.rotate((0, 0, a)).translate((C[0], C[1], 0))


@lru_cache(None)
def bar_local():
    """막대(통 좌표, 각 0)"""
    return pent(BW, BH, R_IN, R_OUT, Z_BAR) ^ K.prism(bar_plan(0.0), 0.0, 60.0)


@lru_cache(None)
def cap_solid():
    return cyl(CAP_R, CAP_Z0, CAP_Z1) - cyl(K.FIT_D / 2, 0.0, CAP_HOLE_TOP, n=64)


def _lip_profile(r):
    """턱의 옆모습(x, z): 위는 평평, 오른쪽은 4분의 1 원"""
    pts = [(84.0, 0.0), (84.0, LIP_C[1] + r)]
    pts += [(LIP_C[0] + r * math.sin(t), LIP_C[1] + r * math.cos(t)) for t in np.linspace(0, math.pi / 2, 24)]
    pts += [(LIP_C[0] + r, 0.0)]
    return Polygon(pts)


def _xz(g, y0, y1):
    """x, z 옆모습을 y 로 뽑음"""
    return K.prism(g, 0.0, y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0))


@lru_cache(None)
def lip_solid():
    """끈 턱: 바닥판(꼬치 넷) + 둥근 턱 + 옆 벽 둘"""
    m = K.prism(lip_foot(), 0.0, Z_FL)
    m += _xz(_lip_profile(LIP_R), Y_ROPE - 3.6, Y_ROPE + 3.6)
    for y0, y1 in ((Y_ROPE - 7.0, Y_ROPE - 3.5), (Y_ROPE + 3.5, Y_ROPE + 7.0)):
        m += _xz(_lip_profile(LIP_R + 4.0), y0, y1)
    for h in H_LIP:
        m -= cyl(K.FIT_D / 2, -1.0, Z_FL + 0.02, K.hole(h), 64)
    return m


@lru_cache(None)
def anchor_local():
    return K.prism(anchor_plan(), 0.0, AN_T)


def anchor_at(ztop):
    """세운 닻: 가로 u 는 y, 세로 v 는 z, 두께는 x"""
    m = anchor_local().rotate((90, 0, 0)).rotate((0, 0, 90))
    return m.translate((X_HANG - AN_T / 2, Y_ROPE, ztop))


def rope_pts(ztop):
    pts = [(*pol(R_ROPE, a, C), Z_ROPE) for a in np.linspace(-90.0, 270.0, 73)]
    pts.append((LIP_C[0], Y_ROPE, Z_ROPE))
    r = LIP_R + ROPE_D / 2 + 0.02
    pts += [(LIP_C[0] + r * math.sin(t), Y_ROPE, LIP_C[1] + r * math.cos(t)) for t in np.linspace(0, math.pi / 2, 16)]
    pts.append((LIP_C[0] + r, Y_ROPE, ztop - 5.0))
    return pts


def rope_solid(ztop, links=True):
    ball = mf.Manifold.sphere(ROPE_D / 2 - 0.04, 10)
    seg = lambda a, b: mf.Manifold.batch_hull([ball.translate(tuple(float(v) for v in a)), ball.translate(tuple(float(v) for v in b))])      # noqa: E731
    pts = rope_pts(ztop)
    out = [seg(a, b) for a, b in zip(pts, pts[1:])]
    if links and N_AN > 1:
        z = ztop - 93.0
        x = X_HANG + 0.02
        out.append(seg((x, Y_ROPE, z), (x, Y_ROPE, ztop - AN_H - 15.0)))
    return mf.Manifold.batch_boolean(out, mf.OpType.Add)


def anchors(ztop):
    return [anchor_at(ztop - (AN_H + 8.0) * i) for i in range(N_AN)]


@lru_cache(None)
def board_solid():
    holes = unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])
    return K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0.0)


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "받침": base_solid_p(), "끈 턱": lip_solid(), "축 꼬치": sk(C, -K.BOARD_T, AX_END), "마개": cap_solid().translate((C[0], C[1], 0))}
    for h in H_BASE:
        d[f"받침 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    for h in H_LIP:
        d[f"턱 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


def movers(w, released=False):
    """감은 각 w 도에서 움직이는 것"""
    a = -w
    u = u_rel() if released else u_of(w)
    d = {"통": place(barrel_local(u), a)}
    for i, b in enumerate(BAR_A):
        d[f"막대 {i + 1}"] = place(bar_local().rotate((0, 0, b)), a)
    return d


ASM = 0.0


# ═════════════════ 걸쇠 팔의 셈(평면 뼈대) ═════════════════
def frame_solve(load_at, F, gaps=True, t=T_ARM, h=Z_D1 - Z_D0, n=40):
    """걸쇠 팔(곧은 뼈대, 뿌리 붙박이)에 힘 F(2)를 load_at('nose' 코 끝 또는 'nub' 돌기)에 걸 때: (힘 자리 옮김, 가장 큰 응력 MPa).
    gaps: 팔 안쪽 홈 벽과 코 바깥 톱니 골에 닿으면 거기서 버팀"""
    ss = np.linspace(0.0, CHORD, n + 1)
    P = np.array([arm_pt(s, 0.0) for s in ss])
    A, I = t * h, h * t ** 3 / 12
    ndof = 3 * (n + 1)
    K0 = np.zeros((ndof, ndof))
    els = []
    for i in range(n):
        d = P[i + 1] - P[i]
        L = float(np.hypot(*d))
        c, s = d / L
        k = np.zeros((6, 6))
        ea, a1, a2, a3, a4 = E_PLA * A / L, 12 * E_PLA * I / L ** 3, 6 * E_PLA * I / L ** 2, 4 * E_PLA * I / L, 2 * E_PLA * I / L
        k[np.ix_([0, 3], [0, 3])] = [[ea, -ea], [-ea, ea]]
        k[np.ix_([1, 2, 4, 5], [1, 2, 4, 5])] = [[a1, a2, -a1, a2], [a2, a3, -a2, a4], [-a1, -a2, a1, -a2], [a2, a4, -a2, a3]]
        T = np.zeros((6, 6))
        T[:3, :3] = T[3:, 3:] = [[c, s, 0], [-s, c, 0], [0, 0, 1]]
        ix = list(range(3 * i, 3 * i + 6))
        K0[np.ix_(ix, ix)] += T.T @ k @ T
        els.append((ix, k @ T))

    def disp(node):
        B = np.zeros((2, ndof))
        B[0, 3 * node], B[1, 3 * node + 1] = 1.0, 1.0
        return B
    Bn = disp(n)
    B_load = Bn if load_at == "nose" else disp(int(round(NUB_S * n)))
    f = B_load.T @ np.array(F, float)
    cons = []                                             # (행 벡터, 허용 값): row u <= gap
    if gaps:
        inw = np.array(INW)
        for i in range(1, n + 1):
            cons.append((inw @ disp(i), GAP0 + (GAP1 - GAP0) * ss[i] / CHORD))
            cons.append((-inw @ disp(i), GAP_OUT))
        nr = np.array(pol(1.0, A_TIP - 0.3))
        cons.append((nr @ Bn, 0.0))                        # 코는 골 바닥에 닿아 있음
    free = np.arange(3, ndof)
    active = set()
    pen = 2e4
    for _ in range(80):
        M = K0.copy()
        g = f.copy()
        for j in active:
            row, gap = cons[j]
            M += pen * np.outer(row, row)
            g += pen * gap * row
        u = np.zeros(ndof)
        u[free] = np.linalg.solve(M[np.ix_(free, free)], g[free])
        new = {j for j, (row, gap) in enumerate(cons) if (row @ u - gap) > (-1e-6 if j in active else 1e-6)}
        if new == active:
            break
        active = new
    smax = 0.0
    for ix, kT in els:
        q = kT @ u[ix]
        N, M1, M2 = q[3], q[2], q[5]
        smax = max(smax, abs(N) / A + max(abs(M1), abs(M2)) / (h * t ** 2 / 6))
    return B_load @ u, smax


@lru_cache(None)
def spring():
    """코를 팔에 곧게 안쪽으로 1 mm 밀 때 드는 힘 N/mm, 휨 1 mm 마다 응력"""
    inw = np.array(INW)
    d, s = frame_solve("nose", inw, gaps=False)
    k = 1.0 / abs(float(d @ inw))
    return k, s * k


def u_inward_mm(u):
    """걸쇠가 u 도 휠 때 코가 반지름 쪽으로 들어오는 거리"""
    return u * DEG * CHORD * math.cos(_ang_between())


@lru_cache(None)
def pawl():
    """걸쇠: 휘는 양, 넘을 때 드는 돌림힘, 뒤로 버틸 때 밀어 주는 방향"""
    U = [u_of(w) for w in np.linspace(0, PITCH * 3, 400)]
    dmax = u_inward_mm(max(U))
    k, s1 = spring()
    dt = dmax / math.cos(_ang_between())                  # 팔에 곧은 쪽 휨
    Fs = k * dt
    ramp = math.atan((R_F - R_T) / (PITCH * DEG * R_F))
    M = Fs * (math.tan(ramp) + MU) / (1 - MU * math.tan(ramp)) * R_F
    # 톱니 면이 걸쇠에 주는 힘(감는 방향)이 걸쇠 뿌리 둘레로 바깥(더 물리는 쪽)인가. 면 마찰까지
    c = np.array(TIP)
    tang = np.array((math.sin(A_TIP * DEG), -math.cos(A_TIP * DEG)))             # 시계 방향
    nr = np.array(pol(1.0, A_TIP))
    mom = []
    for mf_ in (-MU, 0.0, MU):
        F = tang + mf_ * nr
        r = c - np.array(PIV)
        mom.append(SU * float(r[0] * F[1] - r[1] * F[0]))                        # 음수면 +u(안쪽)의 반대 = 바깥
    return dict(dmax=dmax, k=k, Fs=Fs, M=M, ramp=ramp / DEG, dt=dt, strain=3 * T_ARM * dt / (2 * CHORD ** 2),
                out=max(mom), sig=s1 * dt)


@lru_cache(None)
def backlash():
    """감은 각마다 손을 놓아 거꾸로 돌 때 걸리기까지의 각(도)"""
    ring = ring_plan()
    shapely.prepare(ring)
    out = []
    for w in np.linspace(0.3, PITCH * 2 - 0.3, 60):
        tg = tongue_at(u_of(w))
        b = 0.0
        while b < PITCH + 3.0 and affinity.rotate(tg, -w + b, origin=(0, 0)).intersection(ring).area < 0.05:
            b += 0.25
        out.append(b)
    return min(out), max(out)


# ═════════════════ 무게와 손 힘 ═════════════════
@lru_cache(None)
def anchor_g():
    return float(anchor_local().volume()) * RHO


def hand_force(n_an, r, mu=MU):
    """r 자리에서 n_an 개의 닻을 천천히 감는 손 힘 N"""
    W = n_an * anchor_g() * G9
    T = W * math.exp(mu * math.pi / 2)
    Mb = mu * R_POST * T
    return (T * R_ROPE + pawl()["M"] + Mb) / r, T, W


# ═════════════════ 끼임 ═════════════════
# 손가락이 닿는 높이(걸쇠 z 4.4에서 14.4)에서 움직이는 것과 고정된 것. 통 허리(z 12.4부터), 머리(z 28.75부터), 막대(z 29.5부터)는
# 걸쇠 원반과 한 몸으로 돌고 그 높이에는 상대가 없음(축 기둥과 마개는 같은 축). 판에서부터 뽑은 기둥으로 셈하면 없는 벽이 생겨 몸에서 뺌.
# 꼬치는 모두 받침 바닥과 턱 바닥판 속(윗면이 같음)이라 따로 면이 없음. 끈 턱과 닻은 도는 부품(반지름 43.4까지)에서 100 mm 넘게 떨어짐.
# 고정 쪽(톱니 고리, 기둥, 바닥)이 톱니 한 칸마다 같은 모양이거나 같은 축의 원이라 도는 길은 한 칸만 봄. 손은 막대 끝(가장 먼 곳)
def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    at = lambda g: affinity.translate(g, *C)                                    # noqa: E731
    return {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "받침 바닥": ("fix", fat(base_outline()), Z_FL),
            "톱니 고리": ("fix", fat(at(ring_plan())), Z_RING),
            "축 기둥": ("fix", fat(circ(R_POST, C)), Z_POST),
            "마개": ("fix", fat(circ(CAP_R, C)), CAP_Z1),
            "끈 턱": ("fix", fat(unary_union([lip_foot(), box(84.0, Y_ROPE - 7.0, LIP_C[0] + LIP_R + 4.0, Y_ROPE + 7.0)])), LIP_C[1] + LIP_R + 4.0),
            "닻": ("fix", fat(box(X_HANG - AN_T / 2, Y_ROPE - 41.0, X_HANG + AN_T / 2, Y_ROPE + 41.0)), 0.0),
            "원반": ("W", fat(disk_rest()), Z_D1),
            "걸쇠": ("T", fat(tongue_plan()), Z_D1),
            "걸쇠 돌기": ("T", fat(nub_plan()), Z_D1 + NUB_H)}


def _pose(a, u):
    q = rot_pt(PIV, SU * u)
    off = rot_pt((PIV[0] - q[0], PIV[1] - q[1]), a)
    return {"W": (a, C), "T": (a + SU * u, (C[0] + off[0], C[1] + off[1]))}


@lru_cache(None)
def drop_w(e=0.0):
    """걸쇠가 톱니에서 뚝 떨어지는 감은 각(도)"""
    ws = np.linspace(0.0, PITCH, 451)
    U = np.array([u_of(w, e) for w in ws])
    return float(ws[int(np.argmin(np.diff(U))) + 1])


def wind_w(t, e):
    """끼임 길의 자리 t: 떨어진 바로 뒤에서 다음에 떨어지기 바로 앞까지(한 칸). 뚝 떨어지는 동안은 걸쇠 탄성(1 뉴턴 남짓)만 작용"""
    return drop_w(e) + 0.08 + t


def wind_path():
    return X.Path("막대를 밀어 감기(걸쇠가 톱니 한 칸을 타고 넘음)", lambda t, e: _pose(-wind_w(t, e) - face_off(e), u_of(wind_w(t, e), e)), 0.0, PITCH - 0.2, "oneway",
                  hand=(("W", (R_OUT, 0.0)),), mates=(("걸쇠", "톱니 고리"),), mate_gap=(0.12, 1.0))


def release_path():
    return X.Path("걸쇠를 안으로 젖히고 닻을 풀어 내리기", lambda a, e: _pose(a, u_rel()), 0.0, PITCH + 1.0, "oneway",
                  hand=(("W", (R_OUT, 0.0)),), same="걸쇠를 손으로 잡아 둔 채 축 둘레로 도는 것뿐")


def plays():
    g = R_BORE - R_POST
    return {("W", "T"): [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]}


def finger_solids(path, t, e):
    rel = "풀어" in path
    m = movers(-t if rel else wind_w(t, e), rel)
    return [*statics().values(), *m.values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [wind_path(), release_path()], plays=plays(), rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.02):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


PARTS = [
    dict(file="491-base.stl", label="받침(안쪽 톱니 고리와 축 기둥이 한 몸)", count=1, make=lambda: flat_make(base_solid_p()),
         pose="둥근 바닥을 아래로 눕혀 뽑아요(서포트 없이). 벽 4겹, 어두운 색"),
    dict(file="491-barrel.stl", label="캡스턴 통(탄력 걸쇠와 막대 구멍이 한 몸)", count=1, make=lambda: flat_make(barrel_local(0.0)),
         pose="걸쇠가 있는 넓은 원반을 바닥에 놓고 세워 뽑아요(서포트 없이). 벽 4겹, 채움 30퍼센트, 눈에 띄는 색"),
    dict(file="491-bar.stl", label="긴 막대(손가락 홈 두 곳)", count=2, make=lambda: flat_make(bar_local()),
         pose="평평한 면을 바닥에 눕혀 뽑아요(서포트 없이). 벽 4겹, 채움 40퍼센트"),
    dict(file="491-cap.stl", label="마개", count=1, make=lambda: flat_make(cap_solid().rotate((180, 0, 0))), pose="막힌 윗면을 바닥에 놓고 뽑아요"),
    dict(file="491-lip.stl", label="끈 턱(책상 끝에서 끈이 넘어가는 둥근 턱)", count=1, make=lambda: flat_make(lip_solid()),
         pose="바닥판을 아래로 놓고 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="491-anchor.stl", label="닻(추)", count=N_AN, make=lambda: flat_make(anchor_local()),
         pose="납작한 면을 바닥에 눕혀 뽑아요. 무게가 중요하니 채움 100퍼센트로"),
]
SKEWERS = [
    dict(len=SK_AX, count=1, use="캡스턴의 축(받침 기둥 속)", at=[H_C]),
    dict(len=SK_PEG, count=len(H_BASE), use="받침을 뒤판에", at=list(H_BASE)),
    dict(len=SK_PEG, count=len(H_LIP), use="끈 턱을 뒤판에", at=list(H_LIP)),
]
RINGS = {}
CORD_CM = 75
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 늘어나는 끈은 안 돼요)", f"{CORD_CM} cm 1줄과 닻끼리 잇는 10 cm 1줄")]
CUT_TXT = f"{SK_AX} mm 1개, {SK_PEG} mm {len(H_BASE) + len(H_LIP)}개"


# ═════════════════ 학생 글 ═════════════════
def guide():
    g_in = hand_force(N_AN, MARK_IN)[0] / G9
    g_out = hand_force(N_AN, MARK_OUT)[0] / G9
    one_in = hand_force(1, MARK_IN)[0] / G9
    one_out = hand_force(1, MARK_OUT)[0] / G9
    round_ = lambda v: int(round(v / 10.0) * 10)                                # noqa: E731
    turn_cm = 2 * math.pi * R_ROPE / 10.0
    return dict(
        principle="캡스턴은 세워진 둥근 통이에요. 머리에 긴 막대를 꽂아 통을 돌리면 끈이 통에 감기고, 끈 끝의 무거운 닻이 올라와요. "
                  "막대의 바깥쪽을 밀면 손이 먼 길을 도는 대신 힘이 적게 들고, 통 가까이를 밀면 조금만 움직여도 되지만 힘이 많이 들어요. "
                  "통 아래의 걸쇠는 톱니의 비스듬한 면은 타고 넘고 곧은 면에는 걸려요. 그래서 손을 놓아도 닻이 떨어지지 않아요.",
        steps=[
            f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라 끝을 사포로 다듬어요. 끈 {CORD_CM} cm 와 10 cm 를 준비해요. 뒤판은 바닥판에서 빼서 구멍 면이 위를 보게 책상에 눕혀요(이 기계는 눕힌 뒤판에서 써요).",
            f"받침을 뒤판에 올리고 {SK_PEG} mm 꼬치 {len(H_BASE)}개를 {', '.join(H_BASE)} 구멍에 끝까지 꽂아요.",
            f"끈 턱을 둥근 쪽이 오른쪽 끝 밖을 보게 올리고 {SK_PEG} mm 꼬치 {len(H_LIP)}개를 {', '.join(H_LIP)} 구멍에 꽂아요. {SK_AX} mm 꼬치 1개는 {H_C} 구멍의 둥근 기둥 속에 끝까지 꽂아요.",
            "통을 기둥에 끼워요. 걸쇠 끝을 손톱으로 살짝 안으로 밀면서 톱니 고리 안으로 내려요.",
            "막대 2개를 통 머리의 양쪽 구멍에 끝까지 밀어 넣고, 마개를 꼬치에 눌러 끼워요.",
            f"끈 {CORD_CM} cm 의 한 끝을 통 허리에 한 바퀴 둘러 두 번 매듭지어요. 끈은 통의 아래쪽(구멍 번호가 작은 쪽)에서 오른쪽 턱의 홈으로 지나가게 하고, 다른 끝에 닻 1개를 묶어요. 둘째 닻은 10 cm 끈으로 첫 닻 아래에 달아요. 입체 그림은 뒤판을 세운 모습이라 닻이 뒤로 뻗어 보이지만 눕히면 아래로 매달려요.",
            "뒤판의 오른쪽 끝이 책상 밖으로 1.5 cm 넘게 나오게 놓아 닻이 매달리게 해요. 닻이 잘 보이게 오른쪽에서 보면서, 한 손으로 뒤판을 누르고 막대의 바깥 홈을 밀어 위에서 보아 시계 방향으로 돌려요.",
            "손을 살짝 놓아 걸쇠가 톱니에 걸려 멈추는 것을 봐요. 안쪽 홈을 밀 때와 힘을 견줘요. 닻이 턱에 닿기 전에 멈춰요.",
            "닻을 내릴 때는 한 손으로 막대를 잡고, 걸쇠 위의 작은 돌기를 통 가운데 쪽으로 밀어 톱니에서 뺀 채 천천히 풀어요.",
        ],
        ask=["막대의 안쪽 홈과 바깥 홈 가운데 어느 쪽을 밀 때 힘이 덜 들까요? 손이 움직인 거리는 어느 쪽이 더 길까요?",
             "닻을 1개 달 때와 2개 달 때 힘은 어떻게 달라질까요?",
             "걸쇠는 왜 한쪽으로는 넘어가고 반대쪽으로는 걸릴까요?"],
        simplify=[
            "원래 그림은 배의 갑판에 선 캡스턴이에요. 여기서는 뒤판을 눕혀 갑판으로 쓰고, 책상 끝을 뱃전으로 삼아 닻을 늘어뜨려요.",
            "원래의 핀에 매달려 떨어지는 걸쇠와 바깥 톱니 대신, 통 원반을 잘라 만든 탄력 걸쇠와 안쪽 톱니 고리를 써요. 눕힌 뒤판에서는 걸쇠가 무게로 떨어지지 않아서 스스로 벌어지는 탄성을 썼어요.",
            "막대 구멍은 6개가 아니라 2개이고, 막대는 3D 모델보다 조금 길어요. 손가락 홈 두 곳을 더했어요.",
            "도르래 대신 둥근 턱 위로 끈이 미끄러져요. 도르래보다 마찰이 커서 감을 때는 힘이 더 들어요.",
            "끈은 여러 바퀴 감아 묶은 대신 한 바퀴 둘러 매듭지었어요.",
            f"셈으로 어림한 손 힘(끈과 턱의 마찰까지): 닻 2개일 때 바깥 홈은 약 {round_(g_out)} 그램 물건을 드는 만큼, 안쪽 홈은 약 {round_(g_in)} 그램만큼이에요. "
            f"닻 1개면 바깥 {round_(one_out)} 그램, 안쪽 {round_(one_in)} 그램 정도예요. 걸쇠를 넘기는 힘이 들어 있어요. 통을 한 바퀴 돌리면 닻이 약 {turn_cm:.0f} cm 올라와요.",
        ],
        note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 닻은 속을 꽉 채워야(채움 100퍼센트) 힘 차이가 잘 느껴져요. 통의 걸쇠 둘레 좁은 틈이 붙어 나오면 칼끝으로 조심해서 떼어 주세요. "
             "걸쇠를 위로 잡아 뜯지 않아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
    )


class _Lazy(dict):
    def __init__(self):
        super().__init__()
        self._done = False

    def _fill(self):
        if not self._done:
            self._done = True
            self.update(guide())

    def __getitem__(self, k):
        self._fill()
        return super().__getitem__(k)

    def get(self, k, d=None):
        self._fill()
        return super().get(k, d)


GUIDE = _Lazy()


# ═════════════════ 부러짐 ═════════════════
def lever_force():
    """바깥 끝을 50 뉴턴으로 거꾸로 밀 때 톱니가 걸쇠를 미는 힘"""
    return X.HOLD * R_OUT / math.hypot(*TIP)


def stress_rows():
    H = X.HOLD
    Fp = lever_force()
    zh = Z_BAR + BH
    tang = (math.sin(A_TIP * DEG), -math.cos(A_TIP * DEG))
    _, s_hold = frame_solve("nose", (Fp * tang[0], Fp * tang[1]))
    s_nub = 0.0
    for d in range(0, 360, 45):
        _, sv = frame_solve("nub", (H * math.cos(d * DEG), H * math.sin(d * DEG)))
        s_nub = max(s_nub, sv)
    _, s_work = frame_solve("nose", (INW[0] * spring()[0] * pawl()["dt"], INW[1] * spring()[0] * pawl()["dt"]), gaps=False)
    Pcr = math.pi ** 2 * E_PLA * ((Z_D1 - Z_D0) * T_ARM ** 3 / 12) / (0.7 * CHORD) ** 2
    cross = Polygon([(-BW, 0), (BW, 0), (BW, BH), (0, BH + BW), (-BW, BH)])
    notch = Polygon([(-BW + 2, 0), (BW - 2, 0), (BW - 2, BH + 2), (0, BH + BW), (-BW + 2, BH + 2)])
    zin = lambda g: X.zmod_axis(affinity.rotate(X.shell(g), 90, origin=(0, 0)))        # noqa: E731  옆으로 굽힘
    zout = lambda g: X.zmod_axis(X.shell(g))                                            # noqa: E731
    M_sock = H * (R_OUT - R_HEAD)
    M_note = H * (R_OUT - MARK_IN)
    M_post = H * (zh - Z_FL) + lug_total(Fp) * ((Z_D0 + Z_D1) / 2 - Z_FL)
    return [
        (f"막대가 통에서 나오는 자리(끝을 옆으로 50 뉴턴)", H * (R_OUT - R_HEAD) / zin(cross), X.LIM_P),
        ("막대가 통에서 나오는 자리(끝을 위아래로 50 뉴턴)", M_sock / zout(cross), X.LIM_P),
        ("막대의 안쪽 손가락 홈(끝을 옆으로 50 뉴턴)", M_note / zin(notch), X.LIM_P),
        ("막대의 안쪽 손가락 홈(끝을 위아래로 50 뉴턴)", M_note / zout(notch), X.LIM_P),
        (f"축 기둥 뿌리(막대 끝을 50 뉴턴: 걸쇠가 버티면 축에도 {lug_total(Fp):.0f} 뉴턴)", X.post_stress(M_post, R_POST, K.FIT_D / 2), X.LIM_X),
        ("축 기둥(마개를 옆으로 50 뉴턴)", X.post_stress(H * (CAP_Z1 - Z_FL), R_POST, K.FIT_D / 2), X.LIM_X),
        (f"걸쇠 팔(막대 끝을 거꾸로 50 뉴턴: 코에 {Fp:.0f} 뉴턴, 골 바닥이 함께 버팀, 평면 뼈대 셈)", s_hold, X.LIM_P),
        (f"걸쇠 팔 좌굴(코에 {Fp:.0f} 뉴턴, 뿌리 붙박이와 코 받침, 견디는 힘 {Pcr:.0f} 뉴턴을 1.5로 나눈 값 아래로 봄)", Fp, Pcr / 1.5),
        ("걸쇠 팔(돌기를 여덟 쪽 옆으로 50 뉴턴, 홈 벽과 골 바닥이 버팀)", s_nub, X.LIM_P),
        ("걸쇠 팔(톱니를 넘을 때의 휨)", s_work, X.LIM_P),
        (f"걸쇠 코 눌림(톱니 면에 {Fp:.0f} 뉴턴)", Fp / ((R_F - R_T) * (min(Z_D1, Z_RING) - Z_D0)), X.LIM_P),
        ("끈 턱 옆 벽(옆으로 50 뉴턴)", H * 6.0 / (20.0 * 3.5 ** 2 / 6), X.LIM_X),
    ]


def lug_total(Fp):
    """걸쇠가 버틸 때 축이 받는 옆 힘: 톱니 힘과 손 힘의 합(넉넉히)"""
    return Fp + X.HOLD


def pegs_base():
    tips = [(*pol(R_OUT, a, C), Z_BAR + BH) for a in range(0, 360, 15)]
    return X.anchor_pull(base_outline(), [C, *(K.hole(h) for h in H_BASE)], {"막대 끝": tips, "마개": [(C[0], C[1], CAP_Z1)], "톱니 고리": [(*pol(R_RING, a, C), Z_RING) for a in range(0, 360, 30)]})


def pegs_lip():
    H = X.HOLD
    pts = [(x, y, LIP_C[1] + LIP_R + 4.0) for x in (86.0, 112.0) for y in (Y_ROPE - 7.0, Y_ROPE + 7.0)]
    top = (LIP_C[0] + 8.0, Y_ROPE, LIP_C[1] + LIP_R)
    top2 = (LIP_C[0] + LIP_R, Y_ROPE, LIP_C[1])
    rope = [[(top, (-H, 0.0, 0.0)), (top2, (0.0, 0.0, -H))]]
    return X.anchor_pull(lip_foot(), [K.hole(h) for h in H_LIP], {"턱 벽": pts}, {"닻 끈을 손으로 당김": rope})


# ═════════════════ 검사 ═════════════════
def seen():
    def pawl_(w):
        u = u_of(w)
        q = [tongue_pt(p, u) for p in (arm_pt(s, 0.0) for s in (CHORD * 0.3, CHORD * 0.5, CHORD * 0.7, CHORD * 0.9))] + [tongue_pt(pol(42.0, A_TIP - 1.5), u)]
        return [np.array((*(np.add(rot_pt(p, -w), C)), Z_D1 + 0.05)) for p in q]

    def bar_(w):
        return [np.array((*pol(r, a - w, C), Z_BAR + BH + BW + 0.05)) for a in BAR_A for r in (42.0, 55.0, 68.0)]

    def an_(w):
        return [np.array((X_HANG + AN_T / 2 + 0.05, Y_ROPE + u, Z_AN + v)) for u, v in ((0, -18), (0, -55), (0, -80), (-28, -29), (28, -29))]

    def solids(w):
        return [*(m for n, m in statics().items() if n != "뒤판"), *movers(w).values(), *anchors(Z_AN)]
    # 원본의 처음 눈 자리(view.pos 빼기 view.target = 0.22, 1.1, 3.9). 모델의 앞(z) = 이 번호의 오른쪽(닻이 매달린 책상 끝), 모델의 위(y) = 눕힌 뒤판의 위(z). 1 단위 = 157 mm(끈 반지름 0.178 = 28)
    eye = X.model_eye((3.9, 0.22, 1.1), (0.0, 0.0, 0.0), (C[0], C[1], Z_HD / 2), R_ROPE / 0.178)
    return X.seen({"걸쇠": pawl_, "긴 막대": bar_, "닻": an_}, solids, [0.0, 45.0, 90.0, 135.0], eye)


def tongue_pt(p, u):
    q = rot_pt((p[0] - PIV[0], p[1] - PIV[1]), SU * u)
    return (PIV[0] + q[0], PIV[1] + q[1])


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = [H_C, *H_BASE, *H_LIP]
    ymin, ymax = C[1] - R_OUT, C[1] + R_OUT
    rows.add("자리: 꼬치가 뒤판 구멍에, 구멍 둘레 살 2 mm 이상, 막대가 도는 둘레가 뒤판 안, 끈 턱은 막대 둘레에서 16 mm 넘게",
             all(K.name_of(*K.hole(h)) == h for h in holes) and len(set(holes)) == len(holes) and ymin >= K.BASE_TOP and ymax <= K.BOARD_Y[1]
             and all(base_outline().contains(circ(K.FIT_D / 2 + K.MIN_WALL, K.hole(h))) for h in H_BASE)
             and all(lip_foot().contains(circ(K.FIT_D / 2 + K.MIN_WALL, K.hole(h))) for h in H_LIP)
             and 82.0 - (C[0] + R_OUT) >= 16.0,
             f"축 {H_C}, 받침 {', '.join(H_BASE)}, 끈 턱 {', '.join(H_LIP)}. 막대 끝이 도는 세로 {ymin:.0f}에서 {ymax:.0f} mm(뒤판 3에서 173), 끈 턱까지 {82.0 - (C[0] + R_OUT):.0f} mm")
    pw, bl = pawl(), backlash()
    wmax = max(u_inward_mm(u_of(w)) for w in np.linspace(0, 360, 721))
    drop = bl[1] * DEG * R_ROPE
    rows.add("요점 1: 시계 방향으로는 걸쇠가 톱니를 타고 넘고, 거꾸로는 곧은 면에 걸려 멈춤", bl[1] <= PITCH + 4.0 and pw["out"] < 0 and wmax <= u_inward_mm(U_MAX) - 0.2,
             f"톱니 {N_T}개. 넘는 동안 코가 안으로 {wmax:.2f} mm 휨(홈이 닫히기까지 {u_inward_mm(U_MAX):.2f}). 손을 놓으면 {bl[0]:.1f}에서 {bl[1]:.1f}도 되돌아가 멈춤(닻이 많아야 {drop:.1f} mm 내려감). "
             f"톱니 면이 미는 힘은 걸쇠를 더 물리는 쪽(면 마찰 {MU:g} 빼거나 더해도)")
    fo, ti, wi = hand_force(N_AN, MARK_OUT)
    fi = hand_force(N_AN, MARK_IN)[0]
    f1o, f1i = hand_force(1, MARK_OUT)[0], hand_force(1, MARK_IN)[0]
    turn = 2 * math.pi * R_ROPE
    rows.add("요점 2: 바깥 홈과 안쪽 홈의 손 힘 차이가 1 뉴턴 넘게, 한 바퀴에 닻이 감긴 끈 길이만큼 오름", fi - fo >= 1.0 and fi / fo >= 1.7,
             f"닻 1개 {anchor_g():.0f} 그램(속을 꽉 채움). 닻 2개: 바깥 홈(축에서 {MARK_OUT:g}) {fo:.2f} 뉴턴, 안쪽 홈({MARK_IN:g}) {fi:.2f} 뉴턴. 닻 1개: {f1o:.2f}, {f1i:.2f}. "
             f"셈: 끈 당김 {ti:.2f}(닻 무게 {wi:.2f} 에 둥근 턱 마찰 {MU:g}), 통의 끈 반지름 {R_ROPE:.2f}, 걸쇠 넘기 {pw['M']:.0f}, 축 마찰. 한 바퀴에 {turn:.0f} mm")
    Td = wi * math.exp(-MU * math.pi / 2)
    low = Td * R_ROPE - MU * R_POST * Td
    rows.add("풀기: 걸쇠를 젖히면 닻 무게만으로 통이 풀리는 쪽으로 돌 수 있음(손으로 붙잡고 내림)", low > 0, f"닻 2개, 턱 마찰 {MU:g}: 남는 돌림힘 {low:.0f} 뉴턴 mm")
    rows.add("걸쇠 탄력: 팔이 휘는 변형이 PLA 가 되풀이해 견딜 1퍼센트 아래", pw["strain"] <= 0.01,
             f"곧은 팔 길이 {CHORD:.0f}, 두께 {T_ARM}, 높이 {Z_D1 - Z_D0:g}. 코를 1 mm 미는 힘 {pw['k']:.2f} 뉴턴, 가장 많이 {pw['dmax']:.2f} mm 휘어 {pw['Fs']:.1f} 뉴턴, 변형 {100 * pw['strain']:.2f}퍼센트, 뿌리 응력 약 {pw['sig']:.0f}, 톱니 비탈 {pw['ramp']:.0f}도")
    Tm = hand_force(N_AN, MARK_OUT, 0.5)[1]
    block = 10.0 * R_OUT / R_ROPE
    rows.add(f"끈이 통에 감겨 드는 자리: 끈 당김이 닻 무게로 정해져 손가락 힘 윗값이 {X.PINCH_LIM:.1f} 뉴턴 아래(끈은 휘어서 굳은 몸으로 셈하지 않음)", 2 * Tm <= X.PINCH_LIM,
             f"닻 2개, 턱 마찰 0.5 일 때 끈 당김 {Tm:.1f} 뉴턴, 양옆 가닥을 다 넣은 윗값 {2 * Tm:.1f} 뉴턴. 닻이 턱에 걸려 멈춘 뒤 손 10 뉴턴으로 더 밀면 끈 당김이 {block:.0f} 뉴턴까지 오름(이때는 끈이 안 움직여 감겨 들지 않음)")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 2))
    rows.pinch(nip().merge(list(J.values())), "손가락 끼임: 뒤판, 받침, 톱니 고리, 축 기둥, 마개, 끈 턱, 닻, 원반, 걸쇠와 돌기(손은 막대 끝)")
    rows.stress(stress_rows(), note="잡고 누르거나 밀고 당기는 힘은 모두 50 뉴턴. 걸쇠는 아래 0.4 mm 의 받침 바닥이 받고, 위로 당길 곳이 없음(윗면이 평평하고 돌기 높이 2 mm)")
    rows.pegs(pegs_base(), len(H_BASE) + 1)
    rows.pegs(pegs_lip(), len(H_LIP))
    poses = [float(v) for v in np.linspace(0.0, 360.0, 97)] + [PITCH * k + d for k in (0, 1) for d in (0.3, 1.0, 2.0, 4.0)]
    v, who, n = X.overlap(statics(), movers, poses)
    v2 = max(X.overlap(statics(), lambda w: movers(w, True), [float(a) for a in range(0, 360, 30)])[:1])
    v3 = 0.0
    for z in (-200.0, Z_AN, -20.0):
        rp = rope_solid(z)
        v3 = max(v3, *(X.hit(rp, o) for o in [*S0.values(), *movers(0.0).values()]))
        v3 = max(v3, *(X.hit(a, o) for a in anchors(z)[:1] for o in S0.values()))
    rows.add("실제 입체끼리 겹침 0(감기, 풀기, 끈과 닻의 세 높이)", max(v, v2, v3) <= 0.6 and v <= 0.3 and v2 <= X.TOL_V,
             f"{n}자세, 감기 겹침 최대 {v:.3f}{'(' + who + ')' if v > 1e-6 else ''}(걸쇠 코가 톱니에 닿는 자리, 윤곽을 곧은 선으로 쪼갠 오차), 풀기 {v2:.4f}, 끈과 닻 {v3:.3f} 세제곱 mm(끈이 통에 묶인 자리)")
    z = (0, 0, 1)
    m = movers(ASM)
    order = [("받침", S0["받침"], z, 30.0), *((f"받침 꼬치 {h}", S0[f"받침 꼬치 {h}"], z, 30.0) for h in H_BASE),
             ("끈 턱", S0["끈 턱"], z, 30.0), *((f"턱 꼬치 {h}", S0[f"턱 꼬치 {h}"], z, 30.0) for h in H_LIP), ("축 꼬치", S0["축 꼬치"], z, 50.0),
             ("통", m["통"], z, 40.0),
             ("막대 1", m["막대 1"], (math.cos(BAR_A[0] * DEG), math.sin(BAR_A[0] * DEG), 0.0), 30.0),
             ("막대 2", m["막대 2"], (math.cos(BAR_A[1] * DEG), math.sin(BAR_A[1] * DEG), 0.0), 30.0),
             ("마개", S0["마개"], z, 20.0)]
    od = X.assembly([S0["뒤판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음(걸쇠는 손톱으로 0.4 mm 눌러 넣음)", bad_[1] <= 0.3, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    stop = {"통 위": X.first_stop(m["통"], [S0["마개"]], (0, 0, 1), 6.0), "막대 위": X.first_stop(m["막대 1"], [m["통"]], (0, 0, 1))}
    rows.add("안 빠짐: 마개가 통의 위를, 구멍의 지붕이 막대를 막음", all(t < 2.0 and w > 0.02 for t, w in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()) + ". 마개와 막대의 바깥쪽 빠짐은 마찰로 버팀")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 10 for s_ in SKEWERS) and CAP_HOLE_TOP - CAP_Z0 >= 3.0 and -K.BOARD_T + SK_PEG <= Z_FL + 1e-6)
    rows.add("꼬치 길이 5 mm 단위, 마개에 3 mm 넘게 물림, 받침과 턱 꼬치는 바닥판 윗면 밖으로 안 튀어나옴", ok_len,
             f"{CUT_TXT}. 축 앞 끝 {AX_END:g}, 마개 {CAP_Z0:g}에서 {CAP_Z1:g}, 짧은 꼬치 끝 {-K.BOARD_T + SK_PEG:g}")
    used = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(x_)] = used.get(int(x_), 0) + int(y_)
    want = {}
    for s_ in SKEWERS:
        want[s_["len"]] = want.get(s_["len"], 0) + s_["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS], *[b[0] + b[1] for b in BUY]]
    wrong = [q for q in (*X.Rows.BAD, "뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not wrong and used == want and 4 <= len(T) <= 9 and named == set(holes)
    rows.add("학생 글: 기호와 어려운 단위 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {wrong} {used} {want} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = dict(base=("#94a3b8", "#334155"), ring=("#cbd5e1", "#475569"), disk=("#f6b26b", "#b45309"), tongue=("#dc2626", "#7f1d1d"),
           drum=("#c79a5f", "#7a5426"), bar=("#eed9a8", "#8a6a30"), cap=("#cbd5e1", "#475569"), lip=("#a5b4fc", "#3730a3"), anchor=("#475569", "#0f172a"))
ROPE_COL = "#8a6a2a"


def top(w):
    """위에서 본 모양(세계 좌표)"""
    at = lambda g: affinity.translate(affinity.rotate(g, -w, origin=(0, 0)), *C)       # noqa: E731
    u = u_of(w)
    return dict(base=base_outline().difference(unary_union([K.fit_hole(*K.hole(h)) for h in H_BASE])),
                ring=affinity.translate(ring_plan(), *C),
                disk=at(disk_rest()), tongue=at(tongue_at(u)), nub=at(tongue_at(u, nub_plan())),
                drum=at(circ(R_HEAD).difference(circ(R_BORE))), bars=at(unary_union([bar_plan(a) for a in BAR_A])),
                cap=circ(CAP_R, C), lip=unary_union([lip_foot(), box(84.0, Y_ROPE - 7.0, LIP_C[0] + LIP_R + 4.0, Y_ROPE + 7.0)]).difference(unary_union([K.fit_hole(*K.hole(h)) for h in H_LIP])),
                rope=unary_union([circ(R_ROPE + ROPE_D / 2, C).difference(circ(R_ROPE - ROPE_D / 2, C)), LineString([(C[0], Y_ROPE), (X_HANG, Y_ROPE)]).buffer(ROPE_D / 2, 4)]),
                anchor=box(X_HANG - AN_T / 2, Y_ROPE - 36.0, X_HANG + AN_T / 2, Y_ROPE + 36.0))


def draw_top(f, g, bars=True, anchor=True):
    f.path(g["base"], *COL["base"], 1.0, 0.9)
    f.path(g["ring"], *COL["ring"], 1.0, 1.0)
    f.path(g["lip"], *COL["lip"], 1.0, 0.95)
    f.path(g["disk"], *COL["disk"], 1.0, 1.0)
    f.path(g["tongue"], *COL["tongue"], 1.0, 1.0)
    f.path(g["nub"], "#facc15", "#7f1d1d", 0.8, 1.0)
    f.path(g["rope"], ROPE_COL, ROPE_COL, 0.4, 1.0)
    if anchor:
        f.path(g["anchor"], "none", COL["anchor"][1], 1.2)
    f.path(g["drum"], *COL["drum"], 1.0, 0.45)
    if bars:
        f.path(g["bars"], *COL["bar"], 1.0, 0.97)
    f.path(g["cap"], *COL["cap"], 1.0)


def side_view(f, ox, oy, s):
    """구멍 1열 쪽에서 본 모습: 가로 x, 세로 z. 책상과 닻"""
    f.at(ox, oy, s)
    f.path(box(K.BOARD_X[0], -90.0, TABLE_X, -K.BOARD_T), "#d9b98a", "#9a7b4f", 1.2)
    f.path(box(K.BOARD_X[0], -K.BOARD_T, K.BOARD_X[1], 0.0), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(C[0] - R_BASE, 0.0, C[0] + R_BASE, Z_FL), *COL["base"], 1.0)
    f.path(box(C[0] - R_RING, Z_FL, C[0] + R_RING, Z_RING), *COL["ring"], 1.0, 0.9)
    f.path(_lip_profile(LIP_R), *COL["lip"], 1.0)
    f.path(box(C[0] - R_HEAD, Z_D0, C[0] + R_HEAD, Z_HD), *COL["drum"], 1.0, 0.9)
    f.path(box(C[0] - R_OUT, Z_BAR, C[0] + R_OUT, Z_BAR + BH + BW), *COL["bar"], 1.0, 0.95)
    f.path(box(C[0] - CAP_R, CAP_Z0, C[0] + CAP_R, CAP_Z1), *COL["cap"], 1.0)
    pts = [(C[0] + R_DRUM, Z_ROPE)] + [(p[0], p[2]) for p in rope_pts(-40.0)[73:]]
    f.path(LineString(pts).buffer(ROPE_D / 2, 4), ROPE_COL, ROPE_COL, 0.4)
    f.path(box(X_HANG - AN_T / 2, -85.0, X_HANG + AN_T / 2, -40.0), *COL["anchor"], 1.0)


def draw_assembly():
    f = K.Fig(1600, 1120)
    f.text(20, 30, f"{NO:03d} {NAME} — 눕힌 뒤판을 위에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "막대를 밀어 위에서 보아 시계 방향으로 돌리면 끈이 감겨 닻이 올라와요. 빨간 걸쇠가 톱니에 걸려 거꾸로 돌지 않아요.", "s", "start", px=True)
    f.at(560, 700, 3.6)
    f.board()
    g = top(ASM)
    draw_top(f, g)
    for h in (*H_BASE, *H_LIP):
        f.skewer_end(*K.hole(h), name=h, dy=5.0)
    f.arc_arrow(C[0], C[1], 60.0, 150, 110)
    f.label(*pol(62.0, 180, C), -130, 120, "긴 막대", "end", "s")
    f.label(*pol(MARK_OUT, 0, C), 66, 135, "바깥 손가락 홈", "start", "s")
    f.label(*pol(MARK_IN, 180, C), -130, 80, "안쪽 손가락 홈", "end", "s")
    f.label(*pol(29.0, 130, C), -130, 170, "통", "end", "s")
    f.label(*np.add(arm_pt(CHORD * 0.55, 0.0), C), 50, 162, "탄력 걸쇠", "start", "s")
    f.label(*pol(45.0, 122, C), -130, 155, "안쪽 톱니 고리", "end", "s")
    f.label(C[0] + 2, C[1] + 2, 50, 112, f"마개와 축({H_C})", "start", "s")
    f.label(55.0, Y_ROPE, 66, 20, "끈", "start", "s")
    f.label(104.0, Y_ROPE + 7, 136, 108, "끈 턱", "start", "s")
    f.label(X_HANG, Y_ROPE - 30, 136, 20, "닻(아래로 매달림)", "start", "s")
    f.text(900, 760, "옆(구멍 1열 쪽)에서 본 모습: 책상 끝 밖으로 매달린 닻", "t", "start", px=True)
    side_view(f, 1150, 900, 2.0)
    f.label(-60.0, -40.0, -60.0, -70.0, "책상", "start", "s")
    f.label(X_HANG + 8, -60.0, 148.0, -60.0, "닻", "start", "s")
    f.label(92.0, -3.0, 70.0, -40.0, "뒤판", "start", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1600, 1050)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = dict(base=(300, 300, 2.8), barrel=(760, 290, 3.8), lip=(1150, 290, 3.8), bar=(420, 700, 4.2), cap=(850, 700, 4.2), anchor=(1200, 720, 3.0))
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - hh * s - 34, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        f.text(cx, cy + hh * s + 40, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 960, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     f"더 살 것: 끈 {CORD_CM} cm 1줄, 10 cm 1줄. 닻 2개는 속을 꽉 채워(채움 100퍼센트) 뽑아요."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    g = top(ASM)
    base = [g["base"], g["ring"]]
    barrel = [g["disk"].difference(g["drum"]), g["tongue"], g["drum"]]
    nub = affinity.translate(circ(3.0, (0, 0)), *np.add(NUB_P, C))
    nx, ny = nub.centroid.x, nub.centroid.y
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=base, sk=H_BASE),
        dict(cap=T[2], old=base, sk_old=H_BASE, new=[g["lip"]], sk=[*H_LIP, H_C]),
        dict(cap=T[3], old=[*base, g["lip"]], sk_old=[*H_BASE, *H_LIP], new=barrel),
        dict(cap=T[4], old=[*base, g["lip"], *barrel], new=[g["bars"], g["cap"]]),
        dict(cap=T[5], old=[*base, g["lip"], *barrel, g["bars"], g["cap"]], new=[g["rope"], g["anchor"]]),
        dict(cap=T[6], old=[*base, g["lip"], *barrel, g["bars"], g["cap"], g["rope"], g["anchor"]], spin=[(C[0], C[1], 60.0, 150, 100)],
             text=[(70, 160, "뒤판 끝을 책상 밖으로")]),
        dict(cap=T[7], old=[*base, g["lip"], *barrel, g["bars"], g["cap"], g["rope"], g["anchor"]], text=[(75, 160, "손을 살짝 놓아요")]),
        dict(cap=T[8], old=[*base, g["lip"], *barrel, g["bars"], g["cap"], g["rope"], g["anchor"]], new=[nub], arrows=[(nx, ny - 3, nx - 1, ny - 20)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(눕힌 뒤판)", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=400,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 눕힌 뒤판을 위에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    an = anchors(Z_AN)
    return dict(turn=0, view=dict(az=24, el=20), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", S_["받침"]), *(sk_(SK_PEG, h, S_[f"받침 꼬치 {h}"]) for h in H_BASE)]),
        dict(text=T[2], add=[pr("lip", S_["끈 턱"]), *(sk_(SK_PEG, h, S_[f"턱 꼬치 {h}"]) for h in H_LIP), sk_(SK_AX, H_C, S_["축 꼬치"])]),
        dict(text=T[3], add=[pr("barrel", m["통"])]),
        dict(text=T[4], add=[pr("bar", m["막대 1"]), pr("bar", m["막대 2"]), pr("cap", S_["마개"])]),
        dict(text=T[5], add=[dict(kind="buy", label=f"끈 {CORD_CM} cm", solid=rope_solid(Z_AN)), *(pr("anchor", a) for a in an)]),
        dict(text=T[6], add=[]),
        dict(text=T[7], add=[]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
