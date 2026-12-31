# 492 보트 분리 고리 — 출력만으로 만들기
# 빨간 혀가 아래 축에 달려 있고, 혀끝이 파란 지렛대의 눈(좁은 홈) 속에 꽂혀 있어요. 혀에 건 끈 고리에 보트 추가 매달려 있어요.
# 지렛대에 묶은 끈을 오른쪽으로 당기면 눈이 혀끝에서 빠지고, 보트 무게에 혀가 휙 내려가면서 끈 고리가 벗겨져 보트가 받이에 떨어져요.
# 원본(src/mm507/models/m492.ts, docs/mm507-sheets/492.md)과 다르게 한 것은 GUIDE.simplify. 가장 큰 것은 위아래를 뒤집은 배치.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 지렛대 각 lam = 처음 자리에서 시계로 돈 각, 혀 각 g = 처음 자리에서 반시계로 돈 각(도).
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, MultiPoint, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 492
NAME = "보트 분리 고리"
MODEL = "m492"
DEG = math.pi / 180
RHO, G9 = 1.24e-3, 9.81e-3
MU = 0.35                                              # PLA 끼리, 꼬치, 끈의 어림 마찰

# ═════════════════ 자리 ═════════════════
H_P, H_F = "K9", "K13"                                 # 혀 축, 지렛대 축
P, F = K.hole(H_P), K.hole(H_F)                        # (0, 100), (0, 140)
H_PEG = ["F8", "H8", "N8", "P8", "F12", "P12", "F15", "G15", "K15", "N15", "P15"]

# 혀(제 좌표: 원점 = 혀 축)
FR = (F[0] - P[0], F[1] - P[1])                        # 혀 좌표에서 지렛대 축
RA, HW = 36.0, 4.0                                     # 혀 꼬리 원호 반지름(지렛대 축 둘레), 반 폭
TA0, TA1 = 238.0, 216.0                                # 원호 시작, 끝(각은 지렛대 축에서)
HUB = 10.0
BORE, POST_R = 10.8, 5.0
BORE_F, POST_F = 12.0, 5.6                             # 지렛대 쪽은 힘을 더 받아 굵게
# 지렛대 눈
EA0, EA1 = 220.0, 232.0
R_IN, R_OUT = RA - HW - 0.4, RA + HW + 0.4
R0, R1 = R_IN - 4.0, R_OUT + 6.0                       # 눈의 안벽, 바깥벽(바깥벽이 무게를 받으므로 두껍게)
ARM_A, ARM_R, ARM_HW, HOLE_AT, HOLE_R = 100.0, 27.0, 4.5, 27.0, 1.5
LAM = 30.0                                             # 열리는 끝
LINK_W = 10.0                                          # 눈에서 부채꼴로 이어지는 둥근 띠의 폭
# 멈춤: 받침틀의 혹 하나가 지렛대의 둥근 긴 홈(폭 10 mm 아래) 속에 있어 손가락이 낄 모서리가 밖에 없음
ST_R, ST_A, ST_W, ST_H = 26.0, 150.0, 4.0, 4.5          # 혹 가운데의 반지름, 각, 반 폭, 둘레 쪽 반 각
SLOT_W = ST_W + 0.3
FAN = (130.0, 199.0, 33.0)                              # 홈이 든 부채꼴(처음 자세의 각)

# 보트 추(제 좌표: 원점 = 끈 구멍)
BOAT_X, HANG_Y = -11.0, 72.0                           # 매달렸을 때 끈 구멍
BOAT_H = 24.0                                          # 끈 구멍에서 바닥까지
CORD_D = 1.5
SAD = (-11.0, 2.0)                                     # 끈 고리가 얹히는 자리(혀 좌표, 어림)

# ═════════════════ 앞뒤 ═════════════════
Z_PL = 4.0
ZB, Z_FL = 4.6, 9.6                                    # 지렛대 뒤, 눈 바닥판 앞(벽이 받는 힘을 넘겨받아 두껍게)
ZT0, ZT1 = 10.0, 17.8                                  # 혀
ZL1 = 18.2                                             # 지렛대 앞
Z_POST = 18.8
CAP_Z0, CAP_Z1, CAP_R = 19.0, 26.0, 8.0
SK_AX, SK_PEG = 30, 10
Z_IN = -K.BOARD_T + SK_AX + 0.2
BZ0, BZ1 = 7.7, 20.1                                   # 보트 앞뒤

# 받이
TX0, TX1, TY_F, TY_W, TZ1 = -56.0, 28.0, 4.0, 16.0, 27.0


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


def taper(a, ra, b, rb):
    return MultiPoint([*circ(ra, a, 64).exterior.coords, *circ(rb, b, 64).exterior.coords]).convex_hull


def sector(r0, r1, a0, a1, c=(0.0, 0.0)):
    aa = np.linspace(a0, a1, max(int(abs(a1 - a0)), 8))
    return Polygon([pol(r1, a, c) for a in aa] + [pol(r0, a, c) for a in aa[::-1]])


# ═════════════════ 평면 윤곽 ═════════════════
def spine():
    """혀 가운데 선과 그 자리의 반 폭"""
    pts = [((0.0, 0.0), 7.0), ((-11.0, -4.0), 5.5)]
    return pts + [(pol(RA, a, FR), HW) for a in np.linspace(TA0, TA1, 13)]


@lru_cache(None)
def tongue_outline():
    s = spine()
    return unary_union([circ(HUB), *(taper(a, ra, b, rb) for (a, ra), (b, rb) in zip(s, s[1:]))]).simplify(0.01)


@lru_cache(None)
def tongue_plan():
    return tongue_outline().difference(circ(BORE / 2))


def pocket():
    """눈 속 홈(지렛대 좌표)"""
    return sector(R_IN, R_OUT, 200.0, 252.0)


@lru_cache(None)
def eye_walls():
    return unary_union([sector(R0, R_IN, EA0, EA1), sector(R_OUT, R1, EA0, EA1)])


@lru_cache(None)
def eye_floor():
    return sector(R0, R1, EA0 - 6.0, EA1 + 6.0)


@lru_cache(None)
def lever_body():
    """지렛대(제 좌표: 원점 = 축) 가운데 눈을 뺀 곳. 눈의 안벽은 둥근 띠로 부채꼴까지 이어짐(혀 옆에 곧은 살이 없게)"""
    link = sector(R_IN - LINK_W, R_IN, FAN[1] - 4.0, EA1)
    arm = LineString([(0.0, 0.0), pol(ARM_R, ARM_A)]).buffer(ARM_HW, 24)
    fan = sector(0.01, FAN[2], FAN[0], FAN[1])
    g = unary_union([circ(HUB), link, arm, fan])
    return g.difference(unary_union([stop_slot(), circ(BORE_F / 2), circ(HOLE_R, pol(HOLE_AT, ARM_A), 48)]))


@lru_cache(None)
def lever_plan():
    return unary_union([lever_body(), eye_walls()])


def stop_post():
    return LineString([pol(ST_R, a, F) for a in np.linspace(ST_A - ST_H, ST_A + ST_H, 9)]).buffer(ST_W, 32)


def stop_slot():
    """지렛대 좌표: 처음 자세에서 ST_A 각부터 LAM 만큼"""
    return LineString([pol(ST_R, a) for a in np.linspace(ST_A - ST_H, ST_A + LAM + ST_H, 40)]).buffer(SLOT_W, 32)


def at_l(g, lam):
    return affinity.translate(affinity.rotate(g, -lam, origin=(0, 0)), *F)


def at_t(g, a):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *P)


@lru_cache(None)
def boat_outline():
    hull = Polygon([(-20.0, -BOAT_H + 13.0), (20.0, -BOAT_H + 13.0), (13.0, -BOAT_H), (-13.0, -BOAT_H)])
    mast = box(-4.0, -BOAT_H + 12.0, 4.0, 0.0)
    sail = Polygon([(3.0, -BOAT_H + 12.5), (15.0, -BOAT_H + 12.5), (3.0, -2.0)])
    return unary_union([hull, mast, sail, circ(5.5)])


@lru_cache(None)
def boat_plan():
    return boat_outline().difference(circ(1.6, n=48))


def all_holes_xy():
    return [P, F, *(K.hole(h) for h in H_PEG)]


@lru_cache(None)
def plate_outline():
    return box(-52.0, 88.0, 52.0, 162.0).buffer(6.0, 16)


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def frame_asm():
    m = K.prism(plate_outline(), 0.0, Z_PL)
    m += cyl(POST_R, Z_PL - 0.01, Z_POST, P) + cyl(POST_F, Z_PL - 0.01, Z_POST, F)
    m += cyl(8.0, Z_PL - 0.01, ZT0 - 0.2, P)                       # 혀를 띄우는 턱
    m += K.prism(stop_post(), Z_PL - 0.01, ZL1)
    for c in all_holes_xy():
        m -= cyl(K.FIT_D / 2, -1.0, 45.0, c, 64)
    return m


@lru_cache(None)
def tongue_local():
    return K.prism(tongue_plan(), ZT0, ZT1)


@lru_cache(None)
def lever_local():
    """지렛대 한 몸: 뒤(눈 바닥)에서 앞으로. 눈 속 홈은 앞이 열림"""
    full = unary_union([lever_plan(), eye_floor()]).difference(unary_union([circ(BORE_F / 2), stop_slot()])).buffer(0.01, 4).buffer(-0.01, 4)
    cut = unary_union([pocket(), eye_floor().difference(lever_plan().buffer(0.02, 4))]).buffer(0.01, 4)
    return K.prism(full, ZB, ZL1) - K.prism(cut, Z_FL, ZL1 + 1.0)


@lru_cache(None)
def boat_local():
    return K.prism(boat_plan(), BZ0, BZ1)


@lru_cache(None)
def cap_solid():
    return cyl(CAP_R, 0.0, CAP_Z1 - CAP_Z0) - cyl(K.FIT_D / 2, -1.0, Z_IN - CAP_Z0, n=64)


def tray_outline():
    """받이의 앞에서 본 모양(바닥판 윗면에 놓음)"""
    return box(TX0, K.BASE_TOP, TX1, K.BASE_TOP + TY_W)


@lru_cache(None)
def tray_asm():
    m = K.prism(tray_outline(), 0.0, TZ1)
    return m - K.prism(box(TX0 + 2.4, K.BASE_TOP + TY_F, TX1 - 2.4, K.BASE_TOP + 60.0), 2.4, TZ1 - 2.4)


def tongue_at(a):
    return tongue_local().rotate((0, 0, a)).translate((P[0], P[1], 0))


def lever_at(lam):
    return lever_local().rotate((0, 0, -lam)).translate((F[0], F[1], 0))


def boat_at(x, y):
    return boat_local().translate((x, y, 0))


TRAY_Y = K.BASE_TOP + TY_F + BOAT_H + 0.05             # 받이에 앉았을 때 끈 구멍 높이


def pull_string(lam):
    """지렛대에 묶은 당김 끈: 팔 구멍에서 오른쪽으로(앞쪽을 지남)"""
    a = pol(HOLE_AT, ARM_A - lam, F)
    end = (78.0 + (a[0] - pol(HOLE_AT, ARM_A, F)[0]), F[1] + 22.0)
    ball = mf.Manifold.sphere(CORD_D / 2, 12)
    pts = [(a[0], a[1], ZL1 + CORD_D / 2 + 0.05), (end[0], end[1], ZL1 + CORD_D / 2 + 0.05)]
    m = mf.Manifold.batch_hull([ball.translate(pts[0]), ball.translate(pts[1])])
    ring = circ(5.0, (end[0] + 5.0, end[1])).difference(circ(3.6, (end[0] + 5.0, end[1])))
    return m + K.prism(ring, ZL1, ZL1 + CORD_D)


def cord_loop(contact, hole):
    """보트를 매단 끈 고리: 혀 윗면(contact)에 걸쳐 앞뒤 두 가닥이 보트 구멍으로"""
    r = CORD_D / 2
    ball = mf.Manifold.sphere(r, 12)
    rod = lambda a, b: mf.Manifold.batch_hull([ball.translate(a), ball.translate(b)])       # noqa: E731
    (cx, cy), (hx, hy) = contact, hole
    zf, zb = ZT1 + r + 0.05, ZT0 - r - 0.05
    top = cy + r + 0.05
    m = rod((cx, top, zb), (cx, top, zf))
    for z, zh in ((zf, BZ1 + r + 0.05), (zb, BZ0 - r - 0.05)):
        low = (cx, cy - 13.0, z)
        m += rod((cx, top, z), low) + rod(low, (hx, hy, zh))
    return m + rod((hx, hy, BZ0 - r - 0.05), (hx, hy, BZ1 + r + 0.05))


# ═════════════════ 무게와 풀리는 움직임 ═════════════════
def mass_props(m, full=False):
    """벽 4겹에 속 15퍼센트일 때의 (무게 g, x, y)"""
    b = m.bounding_box()
    tot = mx = my = 0.0
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if g.is_empty:
            continue
        parts = [(g, 1.0)]
        if not full and min(z - b[2], b[5] - z) >= 1.0:
            inner = g.buffer(-X.WALL)
            if not inner.is_empty:
                parts.append((inner, -0.85))
        for q, w in parts:
            for p in getattr(q, "geoms", [q]):
                dv = w * p.area * 0.5 * RHO
                c = p.centroid
                tot, mx, my = tot + dv, mx + dv * c.x, my + dv * c.y
    return tot, mx / tot, my / tot


@lru_cache(None)
def weights():
    return dict(tongue=mass_props(tongue_local()), lever=mass_props(lever_local()), boat=mass_props(boat_local(), True)[0],
                tongue_full=mass_props(tongue_local(), True))


@lru_cache(None)
def surface():
    """혀 윗면(끈 고리가 미끄러지는 길): 혀 좌표, 축 쪽에서 혀끝까지"""
    ring = tongue_outline().exterior
    start = ring.project(Point(-9.0, 9.0))
    tip = pol(RA, TA1 - math.degrees(HW / RA), FR)
    end = ring.project(Point(*tip))
    L = ring.length
    fwd = (end - start) % L
    step = fwd if fwd < L / 2 else fwd - L
    pts = [ring.interpolate((start + step * i / 300) % L) for i in range(301)]
    return [(p.x, p.y) for p in pts]


@lru_cache(None)
def release(boat_scale=1.0, mu=MU):
    """눈이 빠진 뒤: 혀를 조금씩 돌리며 끈 고리가 내리막으로 미끄러지는 자리를 따라감. 마찰각보다 가파른 내리막에서만 미끄러짐.
    돌려줌 [(혀 각, 끈 고리 자리 혀 좌표 번호)], 벗겨졌나, 가장 작은 남는 돌림힘"""
    W = weights()
    bw = W["boat"] * boat_scale * G9
    tm, tx, ty = W["tongue"]
    S = surface()
    i = min(range(len(S)), key=lambda k: math.hypot(S[k][0] - SAD[0], S[k][1] - SAD[1]) if S[k][1] > -3 else 1e9)
    way, spare, off = [], 1e9, False
    a = 0.0
    while a <= 160.0:
        q = [rot_pt(p, a) for p in S]
        while True:                                                      # 끈 고리: 마찰각보다 가파르게 내려가는 쪽으로
            moved = False
            for d in (1, -1):
                j = i + d * 6
                if d > 0 and j >= len(q):
                    off = True
                    break
                if 0 <= j < len(q) and q[i][1] - q[j][1] > mu * abs(q[j][0] - q[i][0]) + 1e-6:
                    i, moved = i + d, True
                    break
            if off or not moved:
                break
        way.append((a, i))
        if off:
            break
        cg = rot_pt((tx, ty), a)
        torque = -(bw * q[i][0] + tm * G9 * cg[0])
        fric = mu * (bw + tm * G9) * BORE / 2
        spare = min(spare, torque - fric)
        if torque <= fric:
            break
        a += 1.0
    return way, off, spare


@lru_cache(None)
def fall():
    """벗겨지는 순간의 (혀 각, 끈 고리 세계 자리)"""
    way, off, _ = release()
    a, i = way[-1]
    q = rot_pt(surface()[i], a)
    return a, (P[0] + q[0], P[1] + q[1]), off


def g_end():
    """혀가 벗겨진 뒤 매달려 멈추는 각(제 무게중심이 축 바로 아래)"""
    _, tx, ty = weights()["tongue"]
    return (270.0 - math.degrees(math.atan2(ty, tx))) % 360


def lam_release():
    """눈의 벽이 혀끝을 다 지나는 지렛대 각"""
    return EA1 - (TA1 - math.degrees(HW / RA))


def contact0():
    q = surface()[release()[0][0][1]]
    return (P[0] + q[0], P[1] + q[1])


@lru_cache(None)
def statics():
    holes = unary_union([K.fit_hole(*c) for c in all_holes_xy()])
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "받침틀": frame_asm(), "받이": tray_asm(),
         "혀 축 꼬치": sk(P, -K.BOARD_T, -K.BOARD_T + SK_AX), "지렛대 축 꼬치": sk(F, -K.BOARD_T, -K.BOARD_T + SK_AX),
         "혀 마개": cap_solid().translate((P[0], P[1], CAP_Z0)), "지렛대 마개": cap_solid().translate((F[0], F[1], CAP_Z0))}
    for h in H_PEG:
        d[f"틀 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


def movers(state):
    """state = (지렛대 각, 혀 각, 보트 (x, y), 보트가 매달렸나)"""
    lam, a, boat, hung = state
    m = {"혀": tongue_at(a), "지렛대": lever_at(lam), "보트 추": boat_at(*boat), "당김 끈": pull_string(lam)}
    if hung:
        m["보트 끈"] = cord_loop(contact0(), boat)
    return m


ASM = (0.0, 0.0, (BOAT_X, HANG_Y), True)


def poses():
    a_off, c_off, _ = fall()
    hang = (BOAT_X, HANG_Y)
    out = [(float(v), 0.0, hang, True) for v in np.linspace(0.0, LAM, 16)]
    low = (c_off[0], TRAY_Y)
    out += [(float(l), float(a), low, False) for l in (lam_release() + 0.5, LAM) for a in np.linspace(0.0, max(g_end(), a_off), 24)]
    out += [(float(v), float(g_end()), low, False) for v in np.linspace(0.0, LAM, 7)]
    return out


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="492-frame.stl", label="받침틀(판 + 축 기둥 둘, 멈춤 혹, 한 몸)", count=1, make=lambda: flat_make(frame_asm()),
         pose="평평한 뒷면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 밝은 회색"),
    dict(file="492-tongue.stl", label="혀(빨간 갈고리 막대)", count=1, make=lambda: flat_make(tongue_local()), pose="눕혀서 뽑아요(서포트 없이). 벽 4겹, 빨간색"),
    dict(file="492-lever.stl", label="지렛대(눈과 팔이 한 몸)", count=1, make=lambda: flat_make(lever_local()),
         pose="평평한 뒷면을 바닥에 놓고 눈의 홈이 위로 열리게 뽑아요(서포트 없이). 벽 4겹, 파란색"),
    dict(file="492-boat.stl", label="보트 추", count=1, make=lambda: flat_make(boat_local()), pose="눕혀서 뽑아요. 채움 100퍼센트, 갈색"),
    dict(file="492-tray.stl", label="받이(보트가 내려앉는 물통)", count=1, make=lambda: flat_make(tray_asm().rotate((90, 0, 0))),
         pose="밑면을 바닥에 놓고 뽑아요(서포트 없이). 하늘색"),
    dict(file="492-cap.stl", label="마개", count=2, make=lambda: flat_make(cap_solid().rotate((180, 0, 0))), pose="막힌 앞면을 바닥에 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_AX, count=2, use="혀 축, 지렛대 축(받침틀 기둥 속)", at=[H_P, H_F]),
    dict(len=SK_PEG, count=len(H_PEG), use="받침틀을 뒤판에", at=list(H_PEG)),
]
RINGS = {2: 0}
CORD_LOOP, CORD_PULL = 15, 20                          # cm
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 늘어나는 끈은 안 돼요)", f"{CORD_LOOP} cm 1줄(보트 고리), {CORD_PULL} cm 1줄(당김 끈)")]
CUT_TXT = f"{SK_AX} mm 2개, {SK_PEG} mm {len(H_PEG)}개"

GUIDE = dict(
    principle="보트 추를 매단 끈 고리는 빨간 혀에 걸려 있어요. 보트 무게는 혀를 아래로 젖히려 하지만, 혀끝이 파란 지렛대의 눈(홈)에 꽂혀 있어서 젖혀지지 못해요. "
              "눈의 바깥벽은 지렛대의 축을 중심으로 둥글게 휘어 있어서, 무게가 눌러도 지렛대는 돌아가지 않아요. 지렛대의 끈을 당겨 눈을 혀끝에서 빼 주면, "
              "그때부터는 보트 무게가 혀를 젖히고 끈 고리가 벗겨져 보트가 내려앉아요. 무거운 것이 걸려 있어도 작은 힘으로 풀 수 있는 까닭이에요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 끈은 {CORD_LOOP} cm와 {CORD_PULL} cm 두 줄로 잘라요.",
        f"받침틀을 뒤판에 대고 {SK_PEG} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요.",
        f"{SK_AX} mm 꼬치 2개를 {H_P}, {H_F} 구멍의 기둥 속에 뒤판 뒷면까지 꽂아요.",
        f"파란 지렛대를 눈이 왼쪽 아래로 가게 위 기둥에 끼워요. 둥근 긴 홈이 받침틀의 혹에 들어가야 해요. 마개를 눌러 끼워요. {CORD_PULL} cm 끈을 팔 끝 구멍에 묶고, 다른 끝에는 손가락 고리를 묶어요.",
        "지렛대 끈을 오른쪽으로 당겨 눈을 열어 둔 채, 빨간 혀를 아래 기둥에 끼우고 마개를 눌러 끼워요. 혀를 들어 끝을 그림 자리에 두고 끈을 살살 놓으면 눈이 혀끝을 감싸요.",
        "받이를 혀 바로 아래 바닥판에 놓고 뒤판에 붙여요.",
        f"{CORD_LOOP} cm 끈을 보트 구멍에 꿰어 고리로 묶어요. 혀 뒤의 틈으로 넘겨 혀의 오목한 곳에 걸어요. 보트가 받이 위에 매달려요.",
        "지렛대 끈을 오른쪽으로 당겨 보세요. 눈이 빠지는 순간 혀가 어떻게 되고 보트가 어디로 가는지 살펴봐요.",
        "다시 걸 때는 끈을 당겨 눈을 열고, 보트 고리를 혀에 걸고, 혀를 들어 올린 다음 끈을 놓아요.",
    ],
    ask=["보트 무게가 걸려 있는데도 지렛대가 저절로 돌아가지 않는 것은 왜일까요? 눈의 벽이 어떤 모양인지 살펴보세요.",
         "혀를 손으로 눌러 봐요. 눈이 걸려 있을 때와 열려 있을 때 무엇이 달라요?",
         "보트 끝마다 이런 장치가 하나씩 있다면, 두 끈을 따로 당기면 보트는 어떻게 될까요?"],
    simplify=[
        "원래 장치는 보트에 달린 기둥에 혀와 지렛대가 있고, 위에서 내려온 갈고리를 혀가 붙잡아 보트가 함께 매달려요. 여기서는 위아래를 뒤집어, 기둥을 뒤판에 고정하고 혀에 보트 추를 끈 고리로 걸었어요. 잠그고 푸는 방법은 같아요.",
        "지렛대의 눈은 앞이 열린 홈이에요. 속의 빨간 혀가 보여요.",
        "갈고리와 도르래 장치, 물은 만들지 않았고, 물 대신 보트가 내려앉는 받이를 두었어요.",
        "지렛대가 너무 멀리 가지 않게, 둥근 긴 홈 속의 혹에서 멈추게 했어요. 원본에는 없는 부분이에요.",
        "보트 양 끝에 하나씩 있는 장치 가운데 한쪽만 만들었어요. 지렛대의 아래 끝 밧줄은 위 끝 팔에 묶은 당김 끈이에요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹, 채움 15퍼센트면 되고 보트 추만 채움 100퍼센트로 뽑아요. 혀와 눈이 닿는 곳의 거스러미를 다듬어야 잘 빠져요. "
         "보트를 걸 때는 손가락을 받이 속에 두지 마세요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 힘 ═════════════════
def lock():
    """걸린 자세: 눈이 혀끝을 받치는 힘, 당길 때 드는 힘, 지렛대를 닫아 두는 돌림힘"""
    W = weights()
    bw = W["boat"] * G9
    tm, tx, ty = W["tongue"]
    c = surface()[release()[0][0][1]]
    load = -(bw * c[0] + tm * G9 * tx)                                   # 반시계 + (혀를 아래로)
    mid = math.radians((EA0 + EA1) / 2)
    T = (FR[0] + R_OUT * math.cos(mid), FR[1] + R_OUT * math.sin(mid))   # 눈 바깥벽이 닿는 곳(혀 좌표)
    n = (-math.cos(mid), -math.sin(mid))                                 # 벽이 혀를 미는 쪽(지렛대 축 쪽)
    arm = -(T[0] * n[1] - T[1] * n[0])                                   # 시계로 버티는 팔
    N = load / arm
    lm, lx, ly = W["lever"]
    closing = [(-lm * G9 * rot_pt((lx, ly), -v)[0]) for v in np.linspace(0.0, LAM, 16)]   # 반시계(닫는 쪽) +
    fric_eye = MU * N * R_OUT
    fric_ax = MU * (lm * G9 + N) * BORE_F / 2
    pull_arm = HOLE_AT * math.sin((ARM_A - LAM / 2) * DEG)
    need = (fric_eye + fric_ax + max(closing)) / pull_arm
    return dict(load=load, arm=arm, N=N, closing=closing, need=need, fric_eye=fric_eye, fric_ax=fric_ax, pull_arm=pull_arm,
                lever_fric=MU * lm * G9 * BORE_F / 2, bw=bw, c=c)


def stress_rows():
    H = X.HOLD
    mid = math.radians((EA0 + EA1) / 2)
    T = (FR[0] + R_OUT * math.cos(mid), FR[1] + R_OUT * math.sin(mid))
    n = (-math.cos(mid), -math.sin(mid))
    arm = -(T[0] * n[1] - T[1] * n[0])
    tip = max(math.hypot(*p) for p in tongue_outline().exterior.coords)
    N = H * tip / arm                                                    # 혀끝을 아래로 50 N 누를 때 눈이 받는 힘
    Rp = math.hypot(N * n[0], N * n[1] - H)                              # 혀 축이 받는 힘
    wall_len = R_OUT * (EA1 - EA0) * DEG
    floor_w = RA * (EA1 - EA0 + 12.0) * DEG
    floor_m = N * ((ZT0 + ZT1) / 2 - (ZB + Z_FL) / 2)
    hz = (ZT0 + ZT1) / 2 - Z_FL
    reach = max(math.hypot(*p) for q in (eye_floor(), eye_walls()) for r_ in getattr(q, "geoms", [q]) for p in r_.exterior.coords)
    stop_f = H * reach / ST_R                                           # 눈 끝을 50 N 으로 밀 때 혹이 받는 힘
    post_long = 2 * (ST_W + ST_R * math.radians(ST_H))
    zpost = 2 * ST_W * post_long ** 2 / 6 * 0.7
    x = -tip * 0.55
    sec = tongue_outline().intersection(LineString([(x, -60.0), (x, 60.0)])).length
    a = 16.0
    L = math.hypot(*T)
    return [("혀(가운데를 아래로 50 뉴턴: 축과 눈 사이의 보)", H * a * (L - a) / L / (8.0 * (ZT1 - ZT0) ** 2 / 6), X.LIM_P),
            ("혀(같은 힘이 눈 쪽으로 휘는 판 안 굽힘, 가장 좁은 폭 8 mm)", H * a * (L - a) / L / ((ZT1 - ZT0) * 8.0 ** 2 / 6 * 0.7), X.LIM_P),
            ("눈 바깥벽 뿌리(혀끝을 아래로 50 뉴턴 누를 때, 층 사이)", 6 * N * hz / (wall_len * (R1 - R_OUT) ** 2), X.LIM_X),
            ("눈 바닥판(바깥벽이 젖히는 힘을 안벽 띠로 넘김)", floor_m / (floor_w * (Z_FL - ZB) ** 2 / 6), X.LIM_P),
            ("눈에서 부채꼴로 가는 둥근 띠(같은 힘, 부채꼴 끝에서 휨)", N * R_IN * math.sin(((EA0 + EA1) / 2 - (FAN[1] - 4.0)) * DEG) / ((ZL1 - ZB) * LINK_W ** 2 / 6 * 0.7), X.LIM_P),
            ("지렛대 축 기둥 뿌리(같은 힘)", X.post_stress(N * ((ZT0 + ZT1) / 2 - Z_PL), POST_F, K.FIT_D / 2), X.LIM_X),
            ("혀 축 기둥 뿌리(같은 힘의 축 몫)", X.post_stress(Rp * ((ZT0 + ZT1) / 2 - Z_PL), POST_R, K.FIT_D / 2), X.LIM_X),
            ("지렛대 팔(끝을 옆으로 50 뉴턴, 바퀴통에서 휨)", H * (ARM_R + ARM_HW - HUB) / ((ZL1 - ZB) * (2 * ARM_HW) ** 2 / 6 * 0.7), X.LIM_P),
            ("멈춤 혹 뿌리(눈 끝을 옆으로 50 뉴턴, 둘레 쪽으로 긴 단면, 층 사이)", 1.5 * stop_f * ((ZL1 + ZB) / 2 - Z_PL) / zpost, X.LIM_X),
            ("긴 홈 끝의 살(같은 힘의 눌림)", stop_f / (2 * ST_W * (ZL1 - ZB - 2.0)), X.LIM_P),
            ("팔 끝 끈 구멍 둘레(끈을 50 뉴턴)", X.KT_HOLE * H / ((2 * ARM_HW - 2 * HOLE_R) * (ZL1 - ZB - 2.0)), X.LIM_P)], N, Rp, sec


def anchors():
    pegs = [K.hole(h) for h in H_PEG]
    tip = min(tongue_outline().exterior.coords, key=lambda p: p[0])
    pts = {"혀끝": [(P[0] + tip[0], P[1] + tip[1], ZT1)], "지렛대 팔 끝": [(*pol(HOLE_AT, ARM_A - v, F), ZL1) for v in (0.0, LAM)],
           "혀 마개": [(P[0], P[1], CAP_Z1)], "지렛대 마개": [(F[0], F[1], CAP_Z1)]}
    return X.anchor_pull(plate_outline(), pegs, pts)


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """손가락이 만나는 것 모두. 꼬치는 판·기둥 속에 묻혀 마개 밖으로 안 나옴"""
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    d = {"혀": ("T", fat(tongue_outline()), ZT1),
         "지렛대 팔과 살": ("L", fat(lever_body().union(circ(BORE_F / 2))), ZL1),
         "지렛대 눈 벽": ("L", fat(eye_walls()), ZL1),
         "지렛대 눈 바닥": ("L", fat(eye_floor()), Z_FL),
         "보트 추": ("B", fat(boat_outline()), BZ1),
         "멈춤 혹": ("fix", fat(stop_post()), ZL1),
         "혀 마개": ("fix", fat(circ(CAP_R, P)), CAP_Z1),
         "지렛대 마개": ("fix", fat(circ(CAP_R, F)), CAP_Z1),
         "받이": ("fix", fat(tray_outline()), TZ1),
         "바닥판": ("fix", fat(box(K.BOARD_X[0], -10.0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
         "뒤판과 받침판": ("fix", fat(unary_union([plate_outline(), box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])])), Z_PL)}
    return d


@lru_cache(None)
def lam_touch(a, e):
    """혀를 a 도에 잡고 지렛대를 닫아 갈 때 눈이 혀에 처음 닿는 지렛대 각(안 닿으면 0)"""
    t = at_t(tongue_outline().buffer(e) if e else tongue_outline(), a)
    g = unary_union([lever_body(), eye_walls()])
    g = g.buffer(e) if e else g
    v = LAM
    while v > 0.0 and at_l(g, v - 0.25).intersection(t).area < 0.02:
        v -= 0.25
    return max(v, 0.0)


MID = (4.0, 15.0, 40.0, 75.0)                          # 혀를 다 안 든 채 지렛대를 닫아 보는 각


def paths():
    hang = (BOAT_X, HANG_Y)

    def lever_closed(v, e):
        return {"L": (-v, F), "T": (0.0, P), "B": (0.0, hang)}

    def lever_empty(v, e):
        return {"L": (-v, F), "T": (g_end(), P), "B": (0.0, (fall()[1][0], TRAY_Y))}

    def tongue_hand(a, e):
        return {"L": (-LAM, F), "T": (a, P), "B": (0.0, (fall()[1][0], TRAY_Y))}
    def closing_on(a):
        return lambda v, e: {"L": (-v, F), "T": (a, P), "B": (0.0, (fall()[1][0], TRAY_Y))}
    why = "축 둘레로 도는 것뿐이고 끝은 긴 홈의 끝이라 둘레 오차로 안 바뀜"
    return [X.Path("지렛대를 당겼다 놓기(혀가 걸린 채)", lever_closed, 0.0, LAM, "swing", same=why),
            X.Path("지렛대를 당겼다 놓기(혀가 늘어진 채)", lever_empty, 0.0, LAM, "swing", same=why),
            X.Path("혀를 손으로 들었다 내리기", tongue_hand, 0.0, float(max(g_end(), fall()[0])), "swing", same=why),
            *(X.Path(f"혀를 {a:g}도 덜 든 채 지렛대를 닫기", closing_on(a), lambda e, a=a: lam_touch(a, e), LAM, "swing", same=why) for a in MID)]


def plays():
    q = lambda g: [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]     # noqa: E731
    return {"L": q((BORE_F - 2 * POST_F) / 2), "T": q((BORE - 2 * POST_R) / 2)}


def finger_solids(path, v, e):
    hang, low = (BOAT_X, HANG_Y), (fall()[1][0], TRAY_Y)
    if "걸린" in path:
        s = (v, 0.0, hang)
    elif "늘어진" in path:
        s = (v, g_end(), low)
    elif "덜 든" in path:
        s = (v, float(path.split()[1].rstrip("도")), low)
    else:
        s = (LAM, v, low)
    return [*statics().values(), lever_at(s[0]), tongue_at(s[1]), boat_at(*s[2])]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, paths(), plays=plays(), no_play={"B": "끈에 매달리거나 받이에 놓임"}, rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def seen():
    def tongue_(s):
        g = at_t(tongue_plan(), s[1])
        pts = [at_t(Point(*pol(RA, a, FR)), s[1]) for a in np.linspace(TA0, TA1 + 2, 5)] + [at_t(Point(x, y), s[1]) for x, y in ((-11.0, -4.0), (-15.0, 2.0))]
        return [np.array((p.x, p.y, ZT1 + 0.05)) for p in pts if g.distance(p) < 0.5]

    def eye_(s):
        return [np.array((*pol(r, a - s[0], F), ZL1 + 0.05)) for r in ((R0 + R_IN) / 2, (R_OUT + R1) / 2) for a in (EA0 + 2, (EA0 + EA1) / 2, EA1 - 2)]

    def boat_(s):
        return [np.array((s[2][0] + dx, s[2][1] + dy, BZ1 + 0.05)) for dx in (-9.0, 0.0, 8.0) for dy in (-20.0, -15.0, -5.0)]

    def solids(s):
        return [m for n, m in {**statics(), **movers(s)}.items() if n not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.15, 1.95, 5.2), (0.14, 1.70, 0.0), (0.0, 100.0, 12.0), 50.0)
    low = (fall()[1][0], TRAY_Y)
    views = [ASM, (LAM, 0.0, (BOAT_X, HANG_Y), True), (LAM, 45.0, (BOAT_X, HANG_Y), False), (LAM, g_end(), low, False)]
    return X.seen({"빨간 혀": tongue_, "지렛대 눈": eye_, "보트 추": boat_}, solids, views, eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    W = weights()
    L = lock()
    way, off, spare = release()
    a_off, c_off, _ = fall()
    lr = lam_release()
    top = max(at_l(lever_plan(), v).bounds[3] for v in (0.0, LAM))
    low_y = min(at_t(tongue_outline(), a).bounds[1] for a in np.linspace(0.0, g_end(), 40))
    rows.add("자리: 축과 꼬치가 뒤판 구멍에, 구멍 둘레 살 2 mm 이상, 모든 부품이 뒤판 안이고 바닥판 윗면보다 위",
             all(K.name_of(*K.hole(h)) == h for h in (H_P, H_F, *H_PEG))
             and all(plate_outline().contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in all_holes_xy())
             and plate_outline().bounds[1] >= K.BASE_TOP and plate_outline().bounds[3] <= K.BOARD_Y[1] and top <= K.BOARD_Y[1]
             and tray_asm().bounding_box()[1] >= K.BASE_TOP - 1e-6 and low_y > K.BASE_TOP + TY_W + 3.0
             and TX0 + 2.4 < c_off[0] - 20.0 and c_off[0] + 20.0 < TX1 - 2.4 and TX0 + 2.4 < BOAT_X - 20.0,
             f"혀 축 {H_P}, 지렛대 축 {H_F}, 틀 {', '.join(H_PEG)}. 지렛대 위 끝 {top:.1f}(뒤판 {K.BOARD_Y[1]:g}), 늘어지는 혀의 가장 낮은 곳 {low_y:.1f}, 받이 윗끝 {K.BASE_TOP + TY_W:g}. 떨어지는 보트 가운데 {c_off[0]:.1f} 은 받이 속({TX0 + 2.4:g} 에서 {TX1 - 2.4:g})")
    # 요점: 잠금
    held = []
    for v in np.linspace(0.0, LAM, 61):
        x = 0.0
        while x < 20.0 and at_l(eye_walls(), float(v)).intersection(at_t(tongue_outline(), x)).area < 0.02:
            x += 0.1
        held.append((float(v), x))
    stuck = [v for v, x in held if x <= 2.0]
    free = [v for v, x in held if x > 2.0]
    rows.add("요점 1(잠금): 눈이 혀끝을 감싸는 동안은 혀가 2도도 못 젖혀지고, 지렛대를 정한 각 넘게 돌려야 풀림",
             stuck and free and max(stuck) < min(free) and 0.55 * LAM <= min(free) <= LAM - 5.0 and held[0][1] <= 1.5,
             f"지렛대 0에서 {max(stuck):.1f}도까지는 혀가 {max(x for v, x in held if v in stuck):.1f}도 안에서 눈의 바깥벽에 걸리고, {min(free):.1f}도부터 풀림(식 {lr:.1f}도, 열림 끝 {LAM:g}도). 눈 홈의 틈 0.4 mm 라 쉬는 처짐 {held[0][1]:.1f}도")
    way2, off2, spare2 = release(0.8, 0.45)
    rows.add("요점 2(풀림): 눈이 빠지면 보트 무게에 혀가 젖혀지고 끈 고리가 혀끝에서 벗겨짐(마찰을 따라가는 셈, 튀는 힘은 안 넣음)",
             off and spare > 0 and off2,
             f"마찰 {MU:g}: 혀가 {a_off:.0f}도 젖혀지면 벗겨짐, 남는 돌림힘 가장 작을 때 {spare:.2f} 뉴턴 mm. 보트가 2할 가볍고 마찰 0.45 여도 {'벗겨짐' if off2 else '안 벗겨짐'}({way2[-1][0]:.0f}도). 보트 {W['boat']:.1f} g, 혀 {W['tongue'][0]:.1f} g. 벗겨진 뒤 혀는 {g_end():.0f}도에서 늘어짐")
    drop = HANG_Y - TRAY_Y
    rows.add("요점 3: 매달린 보트가 눈에 보이게 내려앉음(20 mm 넘게)", drop > 20.0, f"매달린 자리에서 받이 바닥까지 {drop:.1f} mm")
    cl = min(L["closing"])
    rows.add("걸린 채 저절로 안 풀림: 무게가 눌러도 지렛대를 돌리는 힘이 없고(눈 바깥벽이 지렛대 축 둘레의 원), 지렛대 제 무게가 닫는 쪽으로 눌러 둠",
             L["N"] > 0 and L["arm"] > 10.0 and cl > L["lever_fric"],
             f"보트 추 {L['bw']:.3f} 뉴턴, 눈이 혀를 받치는 힘 {L['N']:.3f} 뉴턴(버티는 팔 {L['arm']:.1f} mm). 지렛대 무게가 닫는 돌림힘 {cl:.2f} 에서 {max(L['closing']):.2f} 뉴턴 mm, 축 마찰 {L['lever_fric']:.2f}. 긴 홈의 끝이 멈춤 혹에 기대 있음")
    rows.add("손 힘: 끈을 당겨 눈을 빼는 힘이 6.67 뉴턴 아래", L["need"] <= 6.67,
             f"눈과 혀 사이 마찰 {L['fric_eye']:.2f}, 축 마찰 {L['fric_ax']:.2f}, 지렛대 무게 {max(L['closing']):.2f} 뉴턴 mm 를 팔 {L['pull_arm']:.1f} mm 로 당겨 {L['need']:.2f} 뉴턴. 보트가 열 배 무거워도 {L['need'] + 9 * L['fric_eye'] / L['pull_arm']:.2f} 뉴턴 안팎")
    J_, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J_[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 혀, 지렛대(팔, 눈 벽, 눈 바닥), 보트 추, 멈춤 혹, 마개, 받이, 바닥판, 뒤판과 받침판(끈은 다음 줄)")
    m_boat = W["boat"] * 1e-3
    imp = m_boat * 9.81 * (drop * 1e-3) / 0.002
    rows.add(f"떨어지는 보트 추와 받이 사이에 낀 손가락: {X.PINCH_LIM:.1f} 뉴턴 아래, 끈에 걸린 손가락도",
             imp <= X.PINCH_LIM and L["bw"] <= X.PINCH_LIM and 2 * 6.67 <= X.PINCH_LIM,
             f"보트 {W['boat']:.1f} g 이 {drop:.0f} mm 떨어져 손가락이 2 mm 눌리며 멈추면 {imp:.1f} 뉴턴(가만히 누르면 {L['bw']:.2f} 뉴턴). 당김 끈은 도르래를 안 지나고 당김은 {L['need']:.2f} 뉴턴, 끈 고리는 휘어서 굳은 몸으로 셈하지 않음")
    table, N50, Rp, _ = stress_rows()
    rows.stress(table, note=f"잡고 누르거나 미는 힘은 모두 50 뉴턴. 혀끝을 아래로 누르면 눈이 {N50:.0f}, 혀 축이 {Rp:.0f} 뉴턴을 받음. 뒤로 누르는 힘은 눈 바닥과 받침판이 받음. 앞으로 잡아 당겨 빼는 힘은 셈하지 않음(마개의 마찰)")
    rows.pegs(anchors(), len(H_PEG))
    P_ = poses()
    st = dict(statics())
    v, who, n = X.overlap(st, lambda s: {k: q for k, q in movers(s).items() if k not in ("당김 끈", "보트 끈")}, P_)
    v2, who2, _ = X.overlap(st, lambda s: {k: q for k, q in movers(s).items() if k in ("당김 끈", "보트 끈")}, [ASM, (LAM, 0.0, (BOAT_X, HANG_Y), True)])
    dropv = max(X.hit(boat_at(c_off[0], float(y)), o) for y in np.linspace(TRAY_Y, HANG_Y, 12) for o in st.values())
    rows.add("실제 입체끼리 겹침 0(지렛대 당기기, 혀가 젖혀지는 동안, 보트가 떨어지는 길, 끈)", max(v, v2, dropv) <= X.TOL_V,
             f"{n}자세, 겹침 최대 {v:.4f}{('(' + who + ')') if v > 1e-6 else ''}, 끈 {v2:.4f}{('(' + who2 + ')') if v2 > 1e-6 else ''}, 떨어지는 보트 {dropv:.4f} 세제곱 mm")
    m = movers(ASM)
    stop = {"혀 앞": X.first_stop(m["혀"], [S0["혀 마개"]], (0, 0, 1)), "혀 뒤": X.first_stop(m["혀"], [S0["받침틀"]], (0, 0, -1)),
            "지렛대 앞": X.first_stop(m["지렛대"], [S0["지렛대 마개"]], (0, 0, 1)), "지렛대 뒤": X.first_stop(m["지렛대"], [S0["받침틀"]], (0, 0, -1))}
    rows.add("안 빠짐: 마개와 받침틀이 앞뒤를 막음(0.05 mm 씩 옮겨 봄)", all(w_ > 0.02 and t < 1.7 for t, w_ in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w_) in stop.items()) + ". 마개는 꼬치에 끼운 마찰로 버팀")
    z = (0, 0, 1)
    order = [("받침틀", S0["받침틀"], z, 40), *((f"틀 꼬치 {h}", S0[f"틀 꼬치 {h}"], z, 40) for h in H_PEG),
             ("혀 축 꼬치", S0["혀 축 꼬치"], z, 45), ("지렛대 축 꼬치", S0["지렛대 축 꼬치"], z, 45),
             ("지렛대", lever_at(LAM), z, 30), ("지렛대 마개", S0["지렛대 마개"], z, 20), ("혀", tongue_at(0.0), z, 30), ("혀 마개", S0["혀 마개"], z, 20),
             ("받이", S0["받이"], z, 40)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음(지렛대를 연 채 혀를 끼움, 끈은 손으로 걺)", bad_[1] <= X.TOL_V,
             f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = all(s_["len"] % 5 == 0 for s_ in SKEWERS) and CAP_Z0 + 2.0 <= -K.BOARD_T + SK_AX <= Z_IN <= CAP_Z1 - 0.6 and -K.BOARD_T + SK_PEG <= Z_PL
    rows.add("꼬치 길이 5 mm 단위, 마개에 2 mm 넘게 물리고 끝이 마개 속, 나머지는 앞으로 안 튀어나옴", ok_len, f"{CUT_TXT}. 축 앞 끝 {-K.BOARD_T + SK_AX:g}, 틀 {-K.BOARD_T + SK_PEG:g}")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used_by = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used_by[int(x_)] = used_by.get(int(x_), 0) + int(y_)
    used_ = sorted(used_by.items())
    by = sorted((s_["len"], s_["count"]) for s_ in SKEWERS)
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS] + [b_[0] for b_ in BUY]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == used_ == by and 5 <= len(T) <= 9 and named == {H_P, H_F, *H_PEG} and f"{CORD_LOOP} cm" in T[0] and f"{CORD_PULL} cm" in T[0]
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 끈 길이, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {bad} {cut} {used_} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#dbe1e8", "#64748b"), "혀": ("#e0453a", "#8f1d16"), "지렛대": ("#3b6fc4", "#173a73"), "바닥": ("#a9c2ea", "#173a73"),
       "보트": ("#b98552", "#6b4423"), "받이": ("#bfe3fb", "#2f74a8"), "마개": ("#cbd5e1", "#475569")}
ROPE_COL = "#8a6a2e"


def front(s):
    """앞에서 본 모양(세계 좌표)"""
    lam, a, boat, hung = s
    holes = unary_union([K.fit_hole(*c) for c in all_holes_xy()])
    cx, cy = contact0()
    end = (78.0 + pol(HOLE_AT, ARM_A - lam, F)[0] - pol(HOLE_AT, ARM_A, F)[0], F[1] + 22.0)
    out = {"틀": plate_outline().difference(holes), "멈춤": stop_post(),
           "바닥": at_l(eye_floor(), lam), "지렛대": at_l(lever_body().union(eye_walls()), lam), "혀": at_t(tongue_plan(), a),
           "보트": affinity.translate(boat_plan(), *boat), "받이": tray_outline(),
           "당김": LineString([pol(HOLE_AT, ARM_A - lam, F), end]).buffer(0.9, 8).union(circ(5.0, (end[0] + 5.0, end[1])).difference(circ(3.4, (end[0] + 5.0, end[1])))),
           "고리": LineString([(cx, cy + 1.0), (cx, cy - 12.0), boat]).buffer(0.9, 8) if hung else Polygon(),
           "마개P": circ(CAP_R, P), "마개F": circ(CAP_R, F)}
    return out


def draw_front(f, g, keys=("바닥", "혀", "지렛대", "받이", "고리", "보트", "당김", "마개P", "마개F")):
    for k in keys:
        if g[k].is_empty:
            continue
        col = COL[k] if k in COL else (COL["마개"] if k.startswith("마개") else (ROPE_COL, ROPE_COL))
        f.path(g[k], *col, 1.0, 0.45 if k == "받이" else 0.95)


def draw_assembly():
    f = K.Fig(1700, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "지렛대 끈을 오른쪽으로 당기면 파란 눈이 빨간 혀끝에서 빠지고, 혀가 내려가며 보트가 받이에 떨어져요", "s", "start", px=True)
    s = 4.4
    f.at(660, 900, s)
    f.board()
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g = front(ASM)
    f.path(g["틀"], *COL["틀"], 1.0, 0.95)
    draw_front(f, g)
    f.path(g["멈춤"], *COL["마개"], 1.0, 1.0)
    low = front((LAM, g_end(), (fall()[1][0], TRAY_Y), False))
    for k in ("혀", "지렛대", "보트"):
        f.path(low[k], "none", "#475569", 0.7, 0.55)
    f.line(BOAT_X + 24, HANG_Y - 8, BOAT_X + 24, TRAY_Y - 6, "arr", False, True)
    f.line(44.0, F[1] + 30.0, 70.0, F[1] + 30.0, "arr", False, True)
    for h in H_PEG:
        f.skewer_end(*K.hole(h), name="")
        f.text(K.hole(h)[0], K.hole(h)[1] + 5.0, h, "hn", "middle")
    f.label(*pol(R1 - 3, 228.0, F), -122, 130, "지렛대 눈", "end")
    f.label(P[0] - 17, P[1] - 7, -122, 100, "혀", "end")
    f.label(contact0()[0], contact0()[1] - 12, -122, 80, "끈 고리", "end")
    f.label(BOAT_X - 12, HANG_Y - 18, -122, 55, "보트 추", "end")
    f.label(TX0 + 8, K.BASE_TOP + 8, -122, 22, "받이", "end")
    f.label(F[0] + 3, F[1] + 6, 60, 120, f"지렛대 축({H_F})", "start")
    f.label(P[0] + 4, P[1] - 4, 60, 92, f"혀 축({H_P})", "start")
    f.label(*pol(ST_R, ST_A, F), -122, 172, "멈춤 혹과 긴 홈", "end")
    f.label(56.0, F[1] + 22.0, 62, 180, "당김 끈", "start")
    f.text(1300, 120, "옆에서 본 앞뒤 차례(왼쪽이 뒤판)", "t", "start", px=True)
    k, x0, y = 7.0, 1330, 210
    fx = lambda z: x0 + (z + 6) * k                                                             # noqa: E731
    for i, (a, b, lab, hh) in enumerate(((-6, 0, "뒤판", 44), (0, Z_PL, "받침판", 48), (ZB, Z_FL, "눈 바닥", 30), (ZT0, ZT1, "혀·눈 벽", 36), (CAP_Z0, CAP_Z1, "마개", 20))):
        f.raw(f'<rect x="{fx(a):.1f}" y="{y - hh}" width="{(b - a) * k:.1f}" height="{2 * hh}" fill="#e2e8f0" fill-opacity="0.75" stroke="#475569"/>')
        f.raw(f'<text x="{fx((a + b) / 2):.1f}" y="{y + 66 + 16 * (i % 3)}" text-anchor="middle" font-size="12" fill="#334155">{lab}</text>')
    for i, t_ in enumerate((f"꼬치: {CUT_TXT}", f"끈: {CORD_LOOP} cm(보트 고리), {CORD_PULL} cm(당김)", "흐린 선은 풀린 뒤의 모습")):
        f.text(1300, 350 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1500, 1000)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (230, 330, 3.6), "tongue": (620, 300, 5.0), "lever": (1050, 340, 4.4),
          "boat": (260, 740, 5.0), "tray": (720, 740, 4.4), "cap": (1150, 740, 5.0)}
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 34, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        g.text(cx, cy + hh * s + 36, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(g, 940, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", f"마개만 2개, 나머지는 하나씩 뽑아요. 더 살 것: 끈 {CORD_LOOP} cm 와 {CORD_PULL} cm."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    op = front((LAM, 0.0, (BOAT_X, HANG_Y), True))
    lo = front((LAM, g_end(), (fall()[1][0], TRAY_Y), False))
    fr = [q["틀"], q["멈춤"]]
    lev = [q["바닥"], q["지렛대"], q["마개F"]]
    lev_open = [op["바닥"], op["지렛대"], op["마개F"], op["당김"]]
    lev_full = lev + [q["당김"]]
    ton = [q["혀"], q["마개P"]]
    boat = [q["고리"], q["보트"]]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=fr, sk=H_PEG),
        dict(cap=T[2], old=fr, sk=[H_P, H_F], sk_old=H_PEG),
        dict(cap=T[3], old=fr, new=lev_full),
        dict(cap=T[4], old=fr + lev_open, new=ton, arrows=[(44, F[1] + 30, 70, F[1] + 30)]),
        dict(cap=T[5], old=fr + lev_full + ton, new=[q["받이"]]),
        dict(cap=T[6], old=fr + lev_full + ton + [q["받이"]], new=boat),
        dict(cap=T[7], old=fr + [lo["바닥"], lo["지렛대"], lo["마개F"], lo["당김"], lo["혀"], lo["마개P"], lo["받이"]], new=[lo["보트"]],
             arrows=[(44, F[1] + 30, 70, F[1] + 30), (BOAT_X + 24, HANG_Y - 8, BOAT_X + 24, TRAY_Y - 6)]),
        dict(cap=T[8], old=fr + lev_full + ton + [q["받이"]] + boat, spin=[(P[0], P[1], 52, 215, 165)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=400,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    low = (fall()[1][0], TRAY_Y)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    return dict(turn=0, view=dict(az=20, el=12), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", S_["받침틀"]), *(sk_(SK_PEG, h, S_[f"틀 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[2], add=[sk_(SK_AX, H_P, S_["혀 축 꼬치"]), sk_(SK_AX, H_F, S_["지렛대 축 꼬치"])]),
        dict(text=T[3], add=[pr("lever", m["지렛대"]), pr("cap", S_["지렛대 마개"]), dict(kind="buy", label=f"당김 끈 {CORD_PULL} cm", solid=m["당김 끈"])]),
        dict(text=T[4], add=[pr("tongue", m["혀"]), pr("cap", S_["혀 마개"])]),
        dict(text=T[5], add=[pr("tray", S_["받이"])]),
        dict(text=T[6], add=[pr("boat", m["보트 추"]), dict(kind="buy", label=f"보트 고리 끈 {CORD_LOOP} cm", solid=m["보트 끈"])]),
        dict(text=T[7], add=[]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
