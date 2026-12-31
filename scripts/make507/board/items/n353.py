# 353 변형된 기울임(트립) 해머 — 출력만으로 만들기
# 발톱 돌기 넷이 달린 바퀴를 손잡이로 돌리면, 돌기가 해머 자루 꼬리(누름쇠)를 눌러 내려요. 받침점이 가운데라 반대쪽 해머 머리가 들리고(1종 지레),
# 돌기 끝이 누름쇠를 지나가면 머리가 제 무게로 떨어져 모루를 쳐요.
# 받침점 기둥, 바퀴 굴대, 모루는 받침틀 하나(한 몸)라서 두 축 사이와 모루 높이가 뽑은 그대로 정해져요.
# 원본(src/mm507/models/m353.ts, docs/mm507-sheets/353.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 바퀴 각 th 는 반시계가 +, 자루 들림 lam 은 꼬리가 내려간(머리가 들린) 각.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
import trimesh
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.ops import nearest_points, unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 353
NAME = "변형된 기울임(트립) 해머"
MODEL = "m353"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_F, H_W = "I6", "O6"                                  # 받침점, 바퀴 축
H_AN = ["A2", "A3", "C3"]                                # 모루를 지나가는 꼬치
H_PEG = [*H_AN, "E2", "I2", "Q2", "S6", "O10"]                             # 받침틀 아래를 거는 꼬치
F, W = K.hole(H_F), K.hole(H_W)                        # (-20, 70), (40, 70)

# ═════════════════ 자루(받침점이 원점, 쉬는 자세에서 가로) ═════════════════
LT, RK = 35.0, 5.5                                     # 받침점에서 누름쇠까지, 누름쇠 반지름
TAIL_HW, HEAD_HW = 4.5, 7.0                            # 꼬리 쪽, 머리 쪽 자루 반폭
HUB_L = 14.0                                           # 받침점 허브 반지름
HEAD_X0, HEAD_X1 = -81.0, -54.0                        # 머리 가로
HEAD_Y0, HEAD_Y1, HEAD_R = -20.0, 19.0, 10.0           # 머리 아래, 위, 윗모서리 둥근 반지름
# 돌기 바퀴(바퀴 축이 원점)
RT, RB, RH = 29.0, 14.0, 15.0                          # 돌기 끝, 돌기 밑, 통 반지름
LEAD, TRAIL = 4.0, 34.0                                # 돌기 밑의 두 각
TIP_R = 0.6
# 굴대, 육각, 마개
POST_R = 6.0                                           # 받침틀과 한 몸인 굴대 반지름
BORE = 12.4                                            # 자루와 바퀴의 구멍
HEX = 18.0                                             # 바퀴의 육각 돌기(마주 보는 변 사이)
CAP_R, CAP_T, CBORE_R = 11.0, 2.0, 11.6
# 손잡이
RH_HAND, HAND_A = 20.0, 45.0                           # 축에서 손잡이까지, 바퀴 좌표의 각
KNOB_R = 5.0
ARM_W = 13.0

# 받침틀
AN_X0, AN_X1 = -106.0, -70.0                           # 모루 가로
AN_TOP = F[1] + HEAD_Y0                                # 모루 윗면(= 쉬는 머리 아래 면)
BAR_X0, BAR_X1, BAR_Y1 = -106.0, 70.0, 36.0
COL_HW = 10.0
DISK_R = 38.0                                          # 받침점 둘레 둥근 판(자루 가까이에 판 모서리가 없게)
TOP_Y, EAR_X, EAR_Y = 110.0, 88.0, 80.0                # 바퀴 위 기둥의 꼬치 높이, 오른쪽 날개

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_PL = 3.7                                             # 받침틀 판 앞면
Z_AN = 18.0                                            # 모루 앞면
Z0 = 4.2                                               # 자루, 바퀴의 뒷면
Z_ARM = Z0 + 8.0                                       # 자루, 누름쇠 앞면 12.2
Z_BOSS = Z0 + 12.0                                     # 받침점 허브 앞면 16.2
Z_HEAD = Z0 + 14.0                                     # 머리 앞면 18.2
Z_WH = 13.0                                            # 바퀴 앞면
Z_HEX = 17.0                                           # 육각 돌기 앞 끝
Z_CR = 20.0                                            # 손잡이 팔 앞면
Z_TIP = 48.0                                           # 손잡이 끝
Z_POST_F, Z_POST_W = 16.4, 17.2                        # 굴대 앞 끝
Z_CAP_F, Z_CAP_W = Z_POST_F + 0.05, Z_POST_W + 0.05

SK_AX, SK_PEG, SK_AN = 25, 15, 25
RHO, G9, G = 1.24e-3, 9.81e-3, 9810.0
MU_AX = 0.5


# ═════════════════ 도우미 ═════════════════
def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


def rounded(x0, y0, x1, y1, r=1.5):
    return box(x0 + r, y0 + r, x1 - r, y1 - r).buffer(r, 16)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def mv(g, th, c):
    return affinity.translate(affinity.rotate(g, th, origin=(0, 0)), *c)


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def claw(i):
    a = 90.0 * i
    p = Polygon([pol(RT, a), pol(RB, a + TRAIL), pol(RB, a + LEAD)])
    return p.buffer(-TIP_R, join_style=2).buffer(TIP_R, 16)


@lru_cache(None)
def wheel_outline():
    return unary_union([circ(RH, n=96), *(claw(i) for i in range(4))])


@lru_cache(None)
def tail_outline():
    """자루 꼬리와 누름쇠(받침점이 원점)"""
    return unary_union([box(0.0, -TAIL_HW, LT, TAIL_HW), circ(RK, (LT, 0.0), 96)])


@lru_cache(None)
def shaft_outline():
    """자루 전체(머리와 허브는 따로)"""
    wide = Polygon([(HEAD_X1 - 1.0, -HEAD_HW), (-HUB_L, -HEAD_HW), (0.0, -TAIL_HW), (0.0, TAIL_HW), (-HUB_L, HEAD_HW), (HEAD_X1 - 1.0, HEAD_HW)])
    return unary_union([wide, tail_outline()])


@lru_cache(None)
def head_outline():
    top = unary_union([box(HEAD_X0 + HEAD_R, 0.0, HEAD_X1 - HEAD_R, HEAD_Y1), circ(HEAD_R, (HEAD_X0 + HEAD_R, HEAD_Y1 - HEAD_R)),
                       circ(HEAD_R, (HEAD_X1 - HEAD_R, HEAD_Y1 - HEAD_R))])
    return unary_union([box(HEAD_X0, HEAD_Y0, HEAD_X1, HEAD_Y1 - HEAD_R), top])


def hand_local():
    return pol(RH_HAND, HAND_A)


@lru_cache(None)
def crank_outline():
    return unary_union([circ(RH, n=96), K.stadium((0.0, 0.0), hand_local(), ARM_W)])


@lru_cache(None)
def plate_outline():
    """받침틀 판(세계 좌표). 아래 가로대, 모루, 받침점 둘레 둥근 판, 바퀴 축 기둥과 위 기둥, 오른쪽 날개"""
    top = (W[0], TOP_Y)
    col = lambda x, y: box(x - COL_HW, K.BASE_TOP, x + COL_HW, y)               # noqa: E731
    ear = unary_union([box(BAR_X1 - COL_HW, K.BASE_TOP, BAR_X1, BAR_Y1), rounded(50.0, K.BASE_TOP, EAR_X, EAR_Y, 3.0)])
    return unary_union([box(BAR_X0, K.BASE_TOP, BAR_X1, BAR_Y1), anvil_outline(), circ(DISK_R, F, 160), col(*F), col(*top), circ(COL_HW, top), ear])


def anvil_outline():
    return box(AN_X0, K.BASE_TOP, AN_X1, AN_TOP)


def holes_xy():
    return [F, W, *(K.hole(h) for h in H_PEG)]


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def frame_asm():
    m = K.prism(plate_outline(), 0.0, Z_PL) + K.prism(anvil_outline(), 0.0, Z_AN)
    m += cyl(POST_R, Z_PL - 0.01, Z_POST_F, F, 96) + cyl(POST_R, Z_PL - 0.01, Z_POST_W, W, 96)
    for c in holes_xy():
        m -= cyl(K.FIT_D / 2, -1.0, 40.0, c, 64)
    return m


@lru_cache(None)
def lever_local():
    m = K.prism(shaft_outline(), Z0, Z_ARM) + K.prism(circ(HUB_L, n=96), Z0, Z_BOSS) + K.prism(head_outline(), Z0, Z_HEAD)
    return m - cyl(BORE / 2, 0.0, 40.0, n=96)


@lru_cache(None)
def wheel_local():
    m = K.prism(wheel_outline(), Z0, Z_WH) + K.prism(K.hex_shape(across=HEX), Z_WH - 0.01, Z_HEX)
    return m - cyl(BORE / 2, 0.0, 40.0, n=96)


@lru_cache(None)
def crank_local():
    m = K.prism(crank_outline(), Z_WH, Z_CR) + cyl(KNOB_R, Z_CR - 0.01, Z_TIP, hand_local(), 96)
    return m - K.prism(K.hex_shape(across=HEX + 0.25), 0.0, Z_HEX) - cyl(CBORE_R, Z_HEX - 0.01, Z_CR + 1.0, n=96)


@lru_cache(None)
def cap_local():
    return cyl(CAP_R, 0.0, CAP_T, n=96) - cyl(K.FIT_D / 2, -1.0, CAP_T + 1.0, n=64)


# ═════════════════ 움직임: 돌기가 누름쇠를 누르는 각(실제 윤곽으로 풂) ═════════════════
TH_A = 50.0                                            # 표의 처음(자루가 쉬는 바퀴 각)


@lru_cache(None)
def table(e):
    """바퀴 각 → 들림 각. 돌기가 밀면 따라가고, 물러나면 무게로 붙어 내려옴"""
    a = wheel_outline().buffer(e, 8) if e else wheel_outline()
    b = tail_outline().buffer(e, 8) if e else tail_outline()
    ts = np.linspace(TH_A, TH_A + 180.0, 3601)
    f = X.follow(a, lambda t: (t, W), b, lambda u: (-u, F), ts, 0.0, (0.0, 40.0), 1, step=0.5)
    U = np.array([f(float(t)) for t in ts])
    return ts, U


@lru_cache(None)
def release(e):
    """(놓는 바퀴 각, 그때 들림 각): 표가 뚝 떨어지기 바로 앞"""
    ts, U = table(e)
    i = int(np.nonzero((np.diff(U) < -5.0) & (ts[:-1] < TH_A + 90.0))[0][0])
    return float(ts[i]), float(U[i])


def lam_of(th, e=0.0):
    ts, U = table(e)
    q = TH_A + (th - TH_A) % 90.0
    tr = release(e)[0]
    if tr < q < tr + 0.06:
        return 0.0
    return float(np.interp(q, ts, U))


LAM_MAX = None


def peak(e=0.0):
    return float(table(e)[1].max())


# ═════════════════ 무게와 떨어짐 ═════════════════
def mass_g(m):
    """벽 4겹에 속 15퍼센트(위아래 1 mm 는 꽉 참)일 때의 무게 g"""
    b, out = m.bounding_box(), 0.0
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            out += (g.area - (0.0 if min(z - b[2], b[5] - z) < 1.0 else 0.85 * g.buffer(-X.WALL).area)) * 0.5
    return out * RHO


@lru_cache(None)
def lever_mass():
    """자루(속이 찬 것으로 본 모양)의 무게중심(받침점 기준)과 둘레 관성 반지름 제곱, 뽑은 무게 N"""
    tm = K.to_mesh(lever_local())
    tm = trimesh.Trimesh(vertices=tm.vertices, faces=tm.faces, process=True)
    com, vol = tm.center_mass, float(tm.volume)
    ip = float(tm.moment_inertia[2][2]) + vol * (com[0] ** 2 + com[1] ** 2)
    return dict(com=(float(com[0]), float(com[1])), k2=ip / vol, w=mass_g(lever_local()) * G9, full=vol * RHO * G9)


def grav_arm(lam):
    """lam 도 들었을 때 무게중심과 받침점 사이 가로 거리(머리 쪽이 +)"""
    cx, cy = lever_mass()["com"]
    a = -lam * DEG
    return -(cx * math.cos(a) - cy * math.sin(a))


def grav_moment(lam=0.0, full=False):
    return lever_mass()["full" if full else "w"] * grav_arm(lam)


def simulate(rev_s, revs=2.0, dt=2.0e-4, e=0.0):
    """바퀴를 일정하게 돌리며 자루의 떨어짐을 풂. 돌려줌: (친 때 [바퀴 각, 머리 빠르기 mm/s], 지나온 (바퀴 각, 들림) 표)"""
    k2 = lever_mass()["k2"]
    om = 360.0 * rev_s
    th, lam, w, air, hits, path = TH_A, 0.0, 0.0, False, [], []
    L = math.hypot((HEAD_X0 + HEAD_X1) / 2, HEAD_Y0)
    n = 0
    while th < TH_A + 360.0 * revs:
        th2 = th + om * dt
        floor = math.radians(lam_of(th2, e))
        if lam > floor + 1e-9:
            air = True
        w -= G * grav_arm(math.degrees(lam)) / k2 * dt
        lam += w * dt
        if lam <= floor:
            if floor > 1e-6:
                rate = (math.radians(lam_of(th2 + 0.1, e)) - floor) / (0.1 / om)
                lam, w, air = floor, max(rate, 0.0), False
            else:
                if air and w < -1e-6:
                    hits.append((th2, -w * L))
                lam, w, air = 0.0, 0.0, False
        th = th2
        if n % 25 == 0:
            path.append((th, math.degrees(lam)))
        n += 1
    return hits, path


def fall_time(lam_deg):
    k2 = lever_mass()["k2"]
    lam, w, t, dt = math.radians(lam_deg), 0.0, 0.0, 2.0e-5
    while lam > 0:
        w -= G * grav_arm(math.degrees(lam)) / k2 * dt
        lam += w * dt
        t += dt
    return t


@lru_cache(None)
def drive_stats(mu=MU_AX):
    """들어 올리는 동안 자리마다 힘 균형: (손잡이를 미는 힘 최대 N, 압력각 최대, 잰 곳)"""
    Wt = lever_mass()["full"]
    rj = BORE / 2
    fh, phi, n = 0.0, 0.0, 0
    tr = release(0.0)[0]
    for th in np.arange(tr - 89.0, tr - 0.3, 0.5):
        lam = lam_of(th)
        rate = (lam_of(th + 0.15) - lam_of(th - 0.15)) / 0.3
        if lam < 0.3 or rate < 0.05:                       # 올리는 동안만(꼭대기에서 머무는 곳은 자루가 안 움직임)
            continue
        a = mv(wheel_outline(), th, W)
        b = mv(tail_outline(), -lam, F)
        pa, pb = nearest_points(a.exterior, b.exterior)
        if pa.distance(pb) > 0.2:
            continue
        # 닿는 곳의 법선(돌기에서 누름쇠 쪽): 누름쇠 윤곽의 안쪽 법선
        ring = b.exterior
        s = ring.project(pb)
        p0, p1 = ring.interpolate(s - 0.2), ring.interpolate(s + 0.2)
        tx, ty = p1.x - p0.x, p1.y - p0.y
        d = math.hypot(tx, ty)
        nx, ny = -ty / d, tx / d
        if (nx * (F[0] + (b.centroid.x - F[0]) - pb.x) + ny * (b.centroid.y - pb.y)) < 0:
            nx, ny = -nx, -ny
        rx, ry = pb.x - F[0], pb.y - F[1]
        vn = (rate * ry, -rate * rx)
        vc = (-(pb.y - W[1]), pb.x - W[0])
        vr = (vn[0] - vc[0], vn[1] - vc[1])
        nr = math.hypot(*vr) or 1.0
        fx, fy = nx - mu * vr[0] / nr, ny - mu * vr[1] / nr
        lev = -(rx * fy - ry * fx)
        den = lev - mu * rj
        if den <= 0:
            return math.inf, 90.0, n
        N = (Wt * grav_arm(lam) + mu * rj * Wt) / den
        T = ((pb.x - W[0]) * fy - (pb.y - W[1]) * fx) * N + mu * rj * N * math.hypot(fx, fy)
        fh = max(fh, T / RH_HAND)
        phi = max(phi, math.degrees(math.acos(max(-1.0, min(1.0, (nx * vn[0] + ny * vn[1]) / math.hypot(*vn))))))
        n += 1
    return fh, phi, n


def reverse_jam():
    """반대로(시계) 돌려 쉬는 자세에서 돌기가 누름쇠에 닿는 자리: 자루를 들어 올릴 수 있는 방향인지(머리는 모루에 막힘)"""
    th = TH_A
    b = mv(tail_outline(), 0.0, F)
    while not mv(wheel_outline(), th, W).intersects(b) and th > TH_A - 90:
        th -= 0.05
    x = mv(wheel_outline(), th, W).intersection(b).centroid
    return th, x.y - F[1], mv(tail_outline(), -0.5, F).intersection(mv(wheel_outline(), th, W)).area, mv(tail_outline(), 0.0, F).intersection(mv(wheel_outline(), th, W)).area


# ═════════════════ 놓인 자세 ═════════════════
ASM = 60.0                                             # 조립 그림의 바퀴 각(자루는 쉼)


def movers(th, lam=None):
    lam = lam_of(th) if lam is None else lam
    turn = lambda m: m.rotate((0, 0, th)).translate((W[0], W[1], 0))             # noqa: E731
    return {"해머 자루": lever_local().rotate((0, 0, -lam)).translate((F[0], F[1], 0)),
            "돌기 바퀴": turn(wheel_local()), "손잡이 크랭크": turn(crank_local())}


@lru_cache(None)
def statics():
    holes = unary_union([K.fit_hole(*c) for c in holes_xy()])
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "받침틀": frame_asm(),
         "받침점 꼬치": sk(F, -K.BOARD_T, -K.BOARD_T + SK_AX), "바퀴 꼬치": sk(W, -K.BOARD_T, -K.BOARD_T + SK_AX),
         "받침점 마개": cap_local().translate((F[0], F[1], Z_CAP_F)), "바퀴 마개": cap_local().translate((W[0], W[1], Z_CAP_W))}
    for h in H_PEG:
        d[f"틀 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + (SK_AN if h in H_AN else SK_PEG))
    return d


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="353-frame.stl", label="받침틀(모루, 굴대 두 개가 한 몸)", count=1, make=lambda: flat_make(frame_asm()), pose="평평한 뒷면을 바닥에 놓고 굴대와 모루가 위로 서게 뽑아요(서포트 없이). 벽 6겹"),
    dict(file="353-hammer.stl", label="해머(자루, 누름쇠, 머리가 한 몸)", count=1, make=lambda: flat_make(lever_local()), pose="평평한 뒷면을 바닥에 놓고 눕혀 뽑아요(서포트 없이). 벽 4겹, 눈에 띄는 색"),
    dict(file="353-wheel.stl", label="돌기 바퀴(돌기 넷, 육각 돌기)", count=1, make=lambda: flat_make(wheel_local()), pose="평평한 뒷면을 바닥에 놓고 육각 돌기가 위로 가게 뽑아요(서포트 없이). 벽 6겹, 눈에 띄는 색"),
    dict(file="353-crank.stl", label="손잡이 크랭크(손잡이 기둥과 한 몸)", count=1, make=lambda: flat_make(crank_local()), pose="팔을 바닥에 놓고 손잡이 기둥이 위로 서게 뽑아요(서포트 없이). 벽 6겹"),
    dict(file="353-cap.stl", label="마개(굴대 끝 납작 고리)", count=2, make=lambda: flat_make(cap_local()), pose="눕혀서 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_AX, count=2, use="받침틀 굴대 속을 지나는 축(받침점, 바퀴)", at=[H_F, H_W]),
    dict(len=SK_PEG, count=len(H_PEG) - len(H_AN), use="받침틀의 얇은 판을 뒤판에", at=[h for h in H_PEG if h not in H_AN]),
    dict(len=SK_AN, count=len(H_AN), use="모루를 뒤판에(모루를 앞뒤로 지나감)", at=list(H_AN)),
]
RINGS = {2: 0}
BUY = []


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))

GUIDE = dict(
    principle="손잡이로 바퀴를 돌리면 바퀴의 돌기가 해머 자루의 짧은 꼬리를 눌러 내려요. 자루는 가운데의 받침점을 축으로 기우는 지레라서 꼬리가 내려가면 반대쪽 해머 머리가 올라가요. "
              "돌기가 꼬리를 지나가 버리면 머리는 제 무게로 뚝 떨어져 모루를 쳐요. 받침점이 누르는 곳과 무거운 머리 사이에 있는 지레를 1종 지레라고 해요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 매끈하게 다듬어요.",
        f"받침틀을 뒤판에 대요. 밑은 바닥판에 닿아요. 모루의 {', '.join(H_AN)} 구멍에는 {SK_AN} mm 꼬치 {len(H_AN)}개를, 얇은 판의 {', '.join(h for h in H_PEG if h not in H_AN)} 구멍에는 {SK_PEG} mm 꼬치 {len(H_PEG) - len(H_AN)}개를 뒤판 뒷면까지 꽂아요.",
        f"{SK_AX} mm 꼬치 2개를 받침틀의 굴대 속 구멍을 지나 {H_F} 구멍과 {H_W} 구멍에 뒤판 뒷면까지 꽂아요. 굴대 앞으로 끝이 조금 남아요.",
        "해머를 왼쪽 굴대에 끼워요. 머리가 모루 위에 얹혀야 해요. 굴대 끝 꼬치에 마개를 끼워요. 해머가 가볍게 까딱여야 해요.",
        "돌기 바퀴를 육각 돌기가 앞으로 오게 오른쪽 굴대에 끼워요. 시계 반대 방향으로 돌릴 때 돌기의 긴 비탈이 먼저 누름쇠에 닿아야 해요.",
        "손잡이 크랭크를 바퀴의 육각 돌기에 꼭 끼워요. 그다음 꼬치 끝에 마개를 끼워 크랭크와 바퀴가 빠지지 않게 해요.",
        "손잡이를 잡고 시계 반대 방향으로만 천천히 돌려요. 해머가 올라갔다가 떨어져 모루를 탁 쳐요. 한 바퀴에 네 번이에요. 반대로 돌리면 돌기가 누름쇠에 걸려 안 돌아가요.",
    ],
    ask=["바퀴를 한 바퀴 돌리면 해머는 몇 번 칠까요? 돌기가 여섯 개라면 몇 번 칠까요?",
         "꼬리가 1 cm 내려갈 때 해머 머리는 얼마나 올라갈까요? 받침점에서 누름쇠까지와 머리까지의 길이를 재어 비교해 봐요."],
    simplify=[
        "받침점 기둥, 바퀴 기둥, 모루를 받침틀 하나로 합쳤어요. 그래야 두 축 사이와 모루 높이가 정확해요. 책과 3D 모델에는 이런 판이 없어요. 받침점 둘레의 둥근 판은 손가락이 자루와 판 모서리 사이에 끼지 않게 넓게 만든 것이에요.",
        "3D 모델의 바퀴 받침 기둥과 버팀은 없애고 뒤판과 받침틀이 대신해요.",
        "바퀴를 돌리는 손잡이(크랭크)는 책에 없는 보충 부품이에요. 책에서는 물레바퀴 같은 원동기가 돌려요.",
        f"해머는 3D 모델보다 조금 크게 했어요(모델의 약 1.25배). 가장 들렸을 때 {peak():.0f}도 기울어요(모델 24도, 책 그림 31도).",
        "자루, 누름쇠, 머리를 한 몸으로 뽑았어요. 받침점의 상자는 둥근 허브로 바꿨어요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹 이상(받침틀, 바퀴, 크랭크는 6겹), 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "바퀴의 육각 돌기와 굴대는 거스러미를 깨끗이 다듬고, 첫 층이 옆으로 퍼졌으면 그 테두리를 꼭 깎아요. 해머와 모루 사이에 손을 넣은 채로 돌리지 마요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 끼임 ═════════════════
WHY_PLAY = "구멍과 굴대의 놀음은 한쪽 0.2 mm 라 윤곽 오차 0.3 mm 안에 듦"
PATH_UP, PATH_FALL = "손잡이를 돌려 해머를 들어 올림", "해머가 제 무게로 떨어짐"
FALL_S = 20.0                                          # 떨어지는 동안 바퀴가 더 도는 각(훑는 범위)


def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    d = {"해머 자루": ("H", fat(unary_union([shaft_outline(), circ(HUB_L, n=96)])), Z_ARM),
         "해머 머리": ("H", fat(head_outline()), Z_HEAD),
         "자루 허브": ("H", fat(circ(HUB_L, n=96)), Z_BOSS),
         "돌기 바퀴": ("W", fat(wheel_outline()), Z_WH),
         "크랭크 팔": ("W", fat(crank_outline()), Z_CR),
         "손잡이 기둥": ("W", fat(circ(KNOB_R, hand_local())), Z_TIP),
         "모루": ("fix", fat(anvil_outline()), Z_AN),
         "받침틀 판": ("fix", fat(plate_outline()), Z_PL),
         "받침점 굴대": ("fix", fat(circ(POST_R, F)), Z_POST_F),
         "바퀴 굴대": ("fix", fat(circ(POST_R, W)), Z_POST_W),
         "받침점 마개": ("fix", fat(circ(CAP_R, F)), Z_CAP_F + CAP_T),
         "바퀴 마개": ("fix", fat(circ(CAP_R, W)), Z_CAP_W + CAP_T),
         "축 꼬치": ("fix", fat(unary_union([circ(K.SKEWER_D / 2, F), circ(K.SKEWER_D / 2, W)])), -K.BOARD_T + SK_AX),
         "틀 꼬치": ("fix", fat(unary_union([circ(K.SKEWER_D / 2, K.hole(h)) for h in H_PEG])), -K.BOARD_T + SK_AN),
         "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
         "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}
    return d


def pose_of(path, t, e):
    """(바퀴 각, 들림 각)"""
    if path.startswith(PATH_UP):
        return t, lam_of(t, e)
    s = float(re.search(r"([-\d.]+)\)$", path).group(1))
    tr, lr = release(e)
    return tr + 0.1 + s, lr * (1.0 - t)


def up_path():
    def fn(t, e):
        return {"W": (t, W), "H": (-lam_of(t, e), F)}
    return X.Path(PATH_UP, fn, lambda e: release(e)[0] - 89.8, lambda e: release(e)[0] - 0.02, "oneway", hand=[("W", hand_local())])


def fall_path():
    def fn(t, e, s):
        tr, lr = release(e)
        return {"W": (tr + 0.1 + s, W), "H": (-lr * (1.0 - t), F)}
    return X.Path(PATH_FALL, fn, 0.0, 1.0, "oneway", weight={"H": grav_moment(0.0, full=True)}, hold=(0.0, FALL_S, 4, "바퀴"))


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [up_path(), fall_path()], no_play={"H": WHY_PLAY, "W": WHY_PLAY}, rules=True,
                   confirm=X.no_finger(lambda path, t, e: [*statics().values(), *movers(*pose_of(path, t, e)).values()]))


# ═════════════════ 응력과 뽑힘 ═════════════════
def stress_rows():
    H = X.HOLD
    post = lambda M: X.post_stress(M, POST_R, K.FIT_D / 2)                     # noqa: E731
    claw_w = 2 * RB * math.sin((TRAIL - LEAD) / 2 * DEG)
    zW = Z_WH - Z0
    return [("손잡이 기둥 뿌리(앞 끝을 10 뉴턴으로 밀 때)", X.post_stress(10.0 * (Z_TIP - Z_CR), KNOB_R), X.LIM_X),
            ("바퀴 굴대 뿌리(손잡이 앞 끝을 10 뉴턴으로 밀 때)", post(10.0 * (Z_TIP - Z_PL)), X.LIM_X),
            ("바퀴 굴대 뿌리(바퀴를 50 뉴턴으로 옆으로 밀 때)", post(H * ((Z0 + Z_WH) / 2 - Z_PL)), X.LIM_X),
            ("받침점 굴대 뿌리(자루 허브를 50 뉴턴으로 밀 때)", post(H * ((Z0 + Z_BOSS) / 2 - Z_PL)), X.LIM_X),
            ("돌기 뿌리(돌기 끝을 50 뉴턴으로 옆으로 밀 때)", H * (RT - RB) / (zW * claw_w ** 2 / 6), X.LIM_P),
            ("자루 꼬리(누름쇠를 50 뉴턴으로 누를 때, 판 안 굽힘)", H * (LT - HUB_L) / ((Z_ARM - Z0) * (2 * TAIL_HW) ** 2 / 6), X.LIM_P),
            ("자루 머리 쪽(머리를 50 뉴턴으로 누를 때, 판 안 굽힘)", H * (-HEAD_X1 - HUB_L) / ((Z_ARM - Z0) * (2 * HEAD_HW) ** 2 / 6), X.LIM_P),
            ("자루 앞뒤 굽힘(머리를 앞에서 10 뉴턴으로 누를 때)", 10.0 * (-HEAD_X1 - HUB_L) / (2 * HEAD_HW * (Z_ARM - Z0) ** 2 / 6), X.LIM_P),
            ("자루 허브의 굴대 구멍 둘레(50 뉴턴)", X.KT_HOLE * H / ((2 * HUB_L - BORE) * (Z_BOSS - Z0)), X.LIM_P),
            ("육각 돌기 목(손잡이를 10 뉴턴으로 돌릴 때 비틀림)", 10.0 * RH_HAND / (math.pi * (HEX ** 4 - BORE ** 4) / (16 * HEX)), X.LIM_X)]


def pull():
    pegs = holes_xy()
    foot = plate_outline()
    hand = [(*pol(RH_HAND, a, W), Z_TIP) for a in range(0, 360, 45)]
    pts = {"손잡이 끝(10 뉴턴)": hand}
    a = X.anchor_pull(foot, pegs, pts, force=10.0)
    b = X.anchor_pull(foot, pegs, {"모루 윗모서리": [(x, AN_TOP, Z_AN) for x in (AN_X0, AN_X1)], "바퀴 가운데": [(W[0], W[1], Z_CR)],
                                   "받침점": [(F[0], F[1], Z_BOSS)]})
    return {**a, **b}


# ═════════════════ 검사 ═════════════════
def seen():
    def head_(th):
        lam = lam_of(th)
        return [np.array([*pol(math.hypot(u, v), math.degrees(math.atan2(v, u)) - lam, F), Z_HEAD + 0.05]) for u in range(-76, -56, 6) for v in range(-16, 15, 6)]

    def claws_(th):
        return [np.array([*pol(r, a + th, W), Z_WH + 0.05]) for a in (7, 97, 187, 277) for r in (17.0, 20.0, 23.0)]

    def knob_(th):
        lam = lam_of(th)
        c = pol(LT, -lam, F)
        return [np.array([*pol(r, a, c), Z_ARM + 0.05]) for r in (1.5, 3.5) for a in range(0, 360, 45)]

    def anvil_(th):
        return [np.array([x, y, Z_AN + 0.05]) for x in range(-102, -72, 7) for y in (30.0, 40.0, 46.0)]

    def solids(th):
        return [m for k, m in {**statics(), **movers(th)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((-0.15, 1.35, 4.4), (-0.15, 1.35, 0.0), (-20.0, 70.0, 10.0), 62.5)
    return X.seen({"해머 머리": head_, "돌기": claws_, "누름쇠": knob_, "모루": anvil_}, solids, [float(v) for v in range(0, 90, 10)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    tr, lr = release(0.0)
    pk = peak()
    rows.add("자리: 꼬치가 뒤판 구멍에, 받침틀이 바닥판 위, 구멍 둘레 살 2 mm 이상",
             all(K.name_of(*K.hole(h)) == h for h in (H_F, H_W, *H_PEG)) and plate_outline().bounds[1] >= K.BASE_TOP
             and all(plate_outline().buffer(0.01).contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in holes_xy()),
             f"받침점 {H_F}, 바퀴 {H_W}(두 축 사이 {W[0] - F[0]:g}), 틀 꼬치 {', '.join(H_PEG)}. 모루 윗면 높이 {AN_TOP:g}")
    ths = np.arange(tr - 89.5, tr, 0.5)
    ls = np.array([lam_of(t) for t in ths])
    head_c = ((HEAD_X0 + HEAD_X1) / 2, 0.0)
    rise = math.hypot(*head_c) * math.sin(pk * DEG)
    down = LT * math.sin(pk * DEG)
    mono = bool(np.all(np.diff(ls) > -1.5))
    rows.add("요점: 바퀴를 반시계로 돌리면 돌기가 꼬리를 눌러 내리고 받침점 반대쪽 머리가 들림(1종 지레)",
             20.0 <= pk <= 28.0 and rise >= 1.5 * down and mono and ls[0] < 0.1,
             f"가장 들린 각 {pk:.1f}도, 꼬리 {down:.1f} mm 내려감, 머리 {rise:.1f} mm 오름(팔 비 {math.hypot(*head_c) / LT:.2f}). 받침점은 머리와 누름쇠 사이")
    peaks = [peak(e) for e in (0.0, 0.3, -0.3)]
    rest = float(np.mean(np.array([lam_of(t) for t in np.arange(0, 90, 0.25)]) < 0.05) * 90)
    rows.add("돌기 넷이라 한 바퀴에 네 번 들고, 한 번마다 쉼 15도 이상, 뽑기 오차 0.3 mm 에도 들림 15도 이상",
             min(peaks) >= 15.0 and rest >= 15.0,
             f"놓는 바퀴 각 {tr % 90:.1f}도(90도 주기), 쉼 {rest:.0f}도, 들리는 각 그린 대로 {peaks[0]:.1f}, 0.3 클 때 {peaks[1]:.1f}, 작을 때 {peaks[2]:.1f}도")
    hs1, p1 = simulate(1.0, 1.2)
    hs2, p2 = simulate(0.5, 1.2)
    tf = fall_time(pk)
    rows.add("떨어짐: 바퀴 한 바퀴에 해머가 모루를 4번 침(1초에 한 바퀴, 2초에 한 바퀴로 풀어 봄)",
             len(hs1) == 4 and len(hs2) == 4,
             f"1초에 한 바퀴 {len(hs1)}번, 2초에 한 바퀴 {len(hs2)}번, 떨어지는 시간 {tf * 1000:.0f} 밀리초, 머리가 닿는 빠르기 {max(v for _, v in hs2) / 1000:.2f} m/s")
    Wm = lever_mass()
    rj = BORE / 2
    ratio = min(grav_arm(0.0), grav_arm(pk)) / (MU_AX * rj)
    rows.add("제 무게로 떨어짐: 무게 돌림힘이 굴대 마찰의 3배 이상", ratio >= 3.0,
             f"해머 뽑은 무게 {Wm['w']:.2f} 뉴턴, 무게중심이 받침점에서 머리 쪽 {grav_arm(0.0):.0f} mm, 마찰 {MU_AX:g}, 구멍 반지름 {rj:g} 로 {ratio:.0f}배")
    fh = {m: drive_stats(m) for m in X.MUS}
    need = {m: {"바로": float(fh[m][0]), "15도 비스듬히": float(fh[m][0] / math.cos(15 * DEG))} for m in X.MUS}
    rows.add(*X.hand_row({"손잡이 돌리기(해머를 속이 찬 무게로)": need}))
    d0 = drive_stats(MU_AX)
    rows.add("돌기가 누름쇠를 밀 때 걸려 멈추지 않음(압력각 55도 아래)", d0[1] <= 55.0 and d0[2] >= 40, f"{d0[2]}곳을 재어 압력각 최대 {d0[1]:.0f}도")
    rv = reverse_jam()
    rows.add("반대(시계)로 돌리면 돌기가 누름쇠 아래쪽에 닿아 걸림(안내 글에 한 방향으로만)", rv[1] < 0,
             f"바퀴 각 {rv[0]:.1f}도에서 닿는 점이 자루 가운데 선보다 {-rv[1]:.1f} mm 아래라 누름쇠를 위로 밀지만, 머리가 모루에 얹혀 자루는 못 돌아감")
    worst = (99.0, "")
    for th in range(0, 360, 10):
        others = {k: v for k, v in {**S0, **movers(th)}.items() if k not in ("손잡이 크랭크",)}
        g = X.finger_gap(pol(RH_HAND, HAND_A + th, W), KNOB_R, Z_TIP, others)
        worst = min(worst, g)
    rows.add("손잡이가 축에서 18 mm 이상이고 맨 앞, 쥔 손가락이 다른 것과 떨어짐", RH_HAND >= 18 and Z_TIP - X.FING_L >= Z_CR and worst[0] >= X.FING_NEED,
             f"반지름 {RH_HAND:g}, 손잡이 끝 앞 {Z_TIP:g}, 손가락 거리 {worst[0]:.1f} mm({worst[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 해머, 돌기 바퀴, 크랭크, 모루, 받침틀, 굴대, 마개, 꼬치, 뒤판, 바닥판")
    rows.stress(stress_rows(), note="손으로 돌리는 힘은 10 뉴턴(손잡이 앞 끝), 잡고 누르는 힘은 50 뉴턴, 가는 판을 누르는 힘은 10 뉴턴")
    rows.pegs(pull(), len(holes_xy()))
    poses = [("", th, None) for th in np.arange(0.0, 360.0, 5.0)] + [("sim", th, lam) for th, lam in (p1[::9] + p2[::17])]
    worst_v, who, n = X.overlap(statics(), lambda s: movers(s[1], s[2]), poses)
    rows.add("실제 입체끼리 겹침 0(바퀴 5도마다, 해머가 떨어지는 동안까지)", worst_v <= X.TOL_V,
             f"{n}자세, 모든 짝에서 겹침 최대 {worst_v:.4f} 세제곱 mm{('(' + who.split('(')[0] + ')') if worst_v > 1e-6 else ''}")
    S, m = statics(), movers(ASM)
    f, b_ = (0, 0, 1), (0, 0, -1)
    stop = {"해머 앞": X.first_stop(m["해머 자루"], [S["받침점 마개"]], f), "해머 뒤": X.first_stop(m["해머 자루"], [S["받침틀"]], b_),
            "바퀴 앞": X.first_stop(m["돌기 바퀴"], [S["바퀴 마개"]], f), "바퀴 뒤": X.first_stop(m["돌기 바퀴"], [S["받침틀"]], b_),
            "크랭크 앞": X.first_stop(m["손잡이 크랭크"], [S["바퀴 마개"]], f), "크랭크 뒤": X.first_stop(m["손잡이 크랭크"], [m["돌기 바퀴"]], b_)}
    rows.add("안 빠짐: 받침틀과 마개가 앞뒤를 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.02 and t < 1.6 for t, w in stop.values()), ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()))
    z = (0, 0, 1)
    order = [("받침틀", S["받침틀"], z, 30), *((f"틀 꼬치 {h}", S[f"틀 꼬치 {h}"], z, 30) for h in H_PEG), ("받침점 꼬치", S["받침점 꼬치"], z, 30), ("바퀴 꼬치", S["바퀴 꼬치"], z, 30),
             ("해머", m["해머 자루"], z, 30), ("받침점 마개", S["받침점 마개"], z, 20), ("돌기 바퀴", m["돌기 바퀴"], z, 30), ("크랭크", m["손잡이 크랭크"], z, 30), ("바퀴 마개", S["바퀴 마개"], z, 30)]
    od = X.assembly([S["뒤판"], S["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and -K.BOARD_T + SK_AX >= Z_CAP_W + 1.5 and -K.BOARD_T + SK_AX >= Z_CAP_F + CAP_T - 0.5
              and -K.BOARD_T + SK_AX <= Z_CR and -K.BOARD_T + SK_PEG >= Z_PL + 2 and -K.BOARD_T + SK_AN >= Z_AN)
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 마개에 1.5 mm 넘게 물림, 크랭크 앞면 속", ok_len,
             f"{CUT_TXT}. 축 꼬치 앞 끝 {-K.BOARD_T + SK_AX:g}(받침점 마개 {Z_CAP_F:.2f}에서 {Z_CAP_F + CAP_T:.2f}, 바퀴 마개 {Z_CAP_W:.2f}에서 {Z_CAP_W + CAP_T:.2f})")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used_by = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used_by[int(x_)] = used_by.get(int(x_), 0) + int(y_)
    used_ = sorted(used_by.items())
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == used_ == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == {H_F, H_W, *H_PEG}
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {bad} {cut} {used_} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#cbd5e1", "#475569"), "모루": ("#94a3b8", "#334155"), "해머": ("#d6a94a", "#7c5a10"), "바퀴": ("#fde047", "#854d0e"), "크랭크": ("#f87171", "#991b1b"), "마개": ("#e2e8f0", "#475569")}


def front(th, lam=None):
    lam = lam_of(th) if lam is None else lam
    lever = unary_union([shaft_outline(), head_outline(), circ(HUB_L)]).difference(circ(BORE / 2))
    return {"틀": plate_outline().difference(unary_union([K.fit_hole(*c) for c in holes_xy()])), "모루": anvil_outline(),
            "해머": mv(lever, -lam, F),
            "바퀴": mv(wheel_outline().difference(circ(BORE / 2)), th, W),
            "크랭크": mv(crank_outline().difference(circ(CBORE_R)), th, W),
            "손잡이": circ(KNOB_R, pol(RH_HAND, HAND_A + th, W)),
            "마개": unary_union([circ(CAP_R, c).difference(K.fit_hole(*c)) for c in (F, W)])}


def draw_assembly():
    f = K.Fig(1500, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "손잡이를 반시계로 돌리면 돌기가 꼬리를 눌러 해머 머리가 들리고, 돌기가 지나가면 머리가 떨어져 모루를 쳐요", "s", "start", px=True)
    s = 4.6
    f.at(640, 880, s)
    f.board(cols=("A", "U"), rows=(1, 14))
    f.path(box(-112, 0, 100, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g = front(ASM)
    pk = peak()
    f.path(g["틀"], *COL["틀"], 1.0, 0.95)
    f.path(g["모루"], *COL["모루"], 1.0, 1.0)
    f.path(front(ASM, pk)["해머"], "none", COL["해머"][1], 1.0, 0.9, "5 3")
    f.path(g["바퀴"], *COL["바퀴"], 1.1, 1.0)
    f.path(g["해머"], *COL["해머"], 1.1, 0.95)
    f.path(g["크랭크"], *COL["크랭크"], 1.0, 0.75)
    f.path(g["마개"], *COL["마개"], 1.0, 1.0)
    f.path(g["손잡이"], *COL["크랭크"], 1.0, 1.0)
    for h in H_PEG:
        c = K.hole(h)
        f.skewer_end(*c, name="")
        f.text(c[0], c[1] - 9.0, h, "hn")
    for h, c in ((H_F, F), (H_W, W)):
        f.skewer_end(*c, name="")
        f.text(c[0], c[1] + 15.0, h, "hn")
    f.arc_arrow(W[0], W[1], 36.0, 100, 165)
    f.line(AN_X0 - 4, 70, AN_X0 - 4, 96, "arr", True, True)
    f.label(-68, 82, -108, 140, "해머 머리", "start")
    f.label(-38, 72, -55, 140, "자루(1종 지레)", "start")
    f.label(F[0] - 6, F[1] - 8, -55, 24, "받침점", "start")
    f.label(F[0] + LT, F[1] + 3, -4, 122, "누름쇠(꼬리)", "start")
    f.label(W[0] + 22, W[1] + 3, 72, 108, "돌기 바퀴", "start")
    hp = pol(RH_HAND, HAND_A + ASM, W)
    f.label(hp[0], hp[1], 72, 132, "손잡이", "start")
    f.label(-90, 20, -112, -10, "모루(받침틀과 한 몸)", "start")
    f.text(1130, 100, "앞뒤 차례(왼쪽이 뒤판)", "t", "start", px=True)
    k = 7.0
    x0 = 1140
    rows_ = [("받침점", [(0, Z_PL, "틀"), (Z0, Z_BOSS, "해머"), (Z_CAP_F, Z_CAP_F + CAP_T, "마개")], 170, (-6, -6 + SK_AX)),
             ("바퀴 축", [(0, Z_PL, "틀"), (Z0, Z_WH, "바퀴"), (Z_WH, Z_CR, "크랭크"), (Z_CAP_W, Z_CAP_W + CAP_T, "마개")], 330, (-6, -6 + SK_AX))]
    for nm, seg, y, length in rows_:
        f.raw(f'<text x="{x0}" y="{y - 36}" font-size="14" font-weight="bold" fill="#16202e">{nm}</text>')
        f.raw(f'<rect x="{x0 + (length[0] + 6) * k:.1f}" y="{y - 4}" width="{(length[1] - length[0]) * k:.1f}" height="8" fill="#d9b47a" stroke="#6b4f2a"/>')
        for i, (a, b, lab) in enumerate(seg):
            f.raw(f'<rect x="{x0 + (a + 6) * k:.1f}" y="{y - 14}" width="{(b - a) * k:.1f}" height="28" fill="#e2e8f0" fill-opacity="0.85" stroke="#475569"/>')
            ty = y + 30 if i % 2 == 0 else y + 46
            f.raw(f'<text x="{x0 + ((a + b) / 2 + 6) * k:.1f}" y="{ty}" text-anchor="middle" font-size="11" fill="#334155">{lab}</text>')
    for i, t_ in enumerate((f"꼬치: {CUT_TXT}", "마개 2개(출력). 멈춤 고리는 안 써요", f"점선 = 해머가 가장 들렸을 때({pk:.0f}도)")):
        f.text(1130, 440 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 860)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (380, 270, 3.0), "hammer": (380, 630, 3.3), "wheel": (800, 220, 3.8), "crank": (1080, 260, 3.8), "cap": (900, 560, 4.0)}
    more = {"frame": [f"굴대 지름 {2 * POST_R:g}, 모루 폭 {AN_X1 - AN_X0:g}"], "hammer": [f"받침점에서 누름쇠 {LT:g}, 머리 가운데 {-(HEAD_X0 + HEAD_X1) / 2:g}"],
            "wheel": [f"돌기 끝 지름 {2 * RT:g}", f"육각 {HEX:g}"], "crank": [f"축에서 손잡이 {RH_HAND:g}", f"손잡이 길이 {Z_TIP - Z_CR:g}"], "cap": ["2개, 지름 22, 두께 2"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 26, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 40 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 800, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   마개 2개.", "마개만 2개, 나머지는 하나씩 뽑아요. 더 살 것은 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    fr = unary_union([q["틀"], q["모루"]]).difference(unary_union([K.fit_hole(*c) for c in holes_xy()]))
    caps = [circ(CAP_R, c).difference(K.fit_hole(*c)) for c in (F, W)]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[fr], sk=H_PEG),
        dict(cap=T[2], old=[fr], sk=[H_F, H_W], sk_old=H_PEG),
        dict(cap=T[3], old=[fr], new=[q["해머"], caps[0]], sk_old=[*H_PEG, H_F, H_W]),
        dict(cap=T[4], old=[fr, q["해머"], caps[0]], new=[q["바퀴"]], sk_old=H_PEG),
        dict(cap=T[5], old=[fr, q["해머"], caps[0], q["바퀴"]], new=[q["크랭크"].union(q["손잡이"]), caps[1]], sk_old=H_PEG),
        dict(cap=T[6], old=[fr, q["해머"], caps[0], q["바퀴"], q["크랭크"], q["손잡이"], caps[1]], sk_old=H_PEG, spin=[(W[0], W[1], 36.0, 100, 165)], arrows=[(-98, 72, -98, 96)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 14), per_row=4, pw=340,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    return dict(turn=0, view=dict(az=24, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", S["받침틀"]), *(sk_(SK_AN if h in H_AN else SK_PEG, h, S[f"틀 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[2], add=[sk_(SK_AX, H_F, S["받침점 꼬치"]), sk_(SK_AX, H_W, S["바퀴 꼬치"])]),
        dict(text=T[3], add=[pr("hammer", m["해머 자루"]), pr("cap", S["받침점 마개"])]),
        dict(text=T[4], add=[pr("wheel", m["돌기 바퀴"])]),
        dict(text=T[5], add=[pr("crank", m["손잡이 크랭크"]), pr("cap", S["바퀴 마개"])]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
