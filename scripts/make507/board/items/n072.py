# 072 틸트 해머(구멍판 방식) — 날개 네 개 캠이 돌면서 해머를 한 바퀴에 네 번 들어 올렸다가 놓아, 해머가 제 무게로 떨어져 모루를 친다.
# 3D 모델(src/mm507/models/m072.ts, kit/k071.ts, 설계표 docs/mm507-sheets/072.md)과 같은 원리·같은 부품(날개 4개 캠, 해머, 모루)이다.
#   캠 = 구멍 K4 꼬치 둘레를 돌고, 날개의 완만한 비탈이 해머 자루 밑 돌기를 밀어 올린다. 날개 끝을 지나면 절벽이라 해머가 떨어진다.
#   해머 = 구멍 Q6 꼬치(축) 둘레로 까딱인다(모델은 공이 받침의 오목한 자리에 앉음). 머리가 모루 위에 내려앉는다.
#   모루 = 꼬치 둘(D4·F4)로 뒤판에 걸린 판. 손으로 돌리는 손잡이는 모델에 없던 보충 부품: 캠과 한 몸인 팔 + 꼬치 손잡이.
# 좌표: x 오른쪽, y 위, d = 뒤판 앞면에서 앞으로 잰 거리(부품 입체의 z 와 같은 쪽).
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
import trimesh
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 72
NAME = "틸트 해머"
MODEL = "m072"

# ═════════════════ 3D 모델 치수(× 50 mm) ═════════════════
MODEL_CAM = (-0.048 * 50, 0.904 * 50)       # 캠 중심 (−2.4, 45.2)
MODEL_PIV = (1.26 * 50, 1.06 * 50)           # 해머 축(공 중심) (63, 53)
MODEL_TIP, MODEL_ROOT = 0.446 * 50, 0.276 * 50     # 날개 끝·뿌리 반지름 22.3·13.8
MODEL_LIFT_DEG = 4.5                         # 쉬는 자세에서 가장 들린 자세까지의 각

# ═════════════════ 구멍판 위 자리 ═════════════════
CAM_H, PIV_H = "K4", "Q6"
ANV_HOLES = ["D4", "F4"]
CAM_AX = K.hole(CAM_H)                       # (0, 50)
PIV = K.hole(PIV_H)                          # (60, 70)
ANV_XY = [K.hole(h) for h in ANV_HOLES]      # (−70, 50), (−50, 50)

# ═════════════════ 캠(날개 4개) ═════════════════
N_WING = 4
R_TIP, R_ROOT = 23.0, 13.5           # 날개 끝·뿌리 반지름(비탈은 90도에 걸쳐 고르게 커짐)
TIP_ROUND = 1.0                      # 날개 끝을 둥글게(살 2 mm 이상)
CAM_T = 8.0                          # 캠 판 두께
ARM_T = 9.0                          # 손잡이 팔 두께(꼬치가 9 mm 물림)
ARM_W = 9.6                          # 손잡이 팔 폭(구멍 둘레 살 2 mm 이상 + 날개 판 밖으로 덜 나오게)
HUB_R = 7.0                          # 팔 쪽 허브 반지름
HAND_R, HAND_DEG = 18.0, 75.0        # 손잡이 꼬치 구멍: 축에서 18 mm, 캠 로컬 75도(날개 판 밖으로 가장 덜 나오는 자리)
HANDLE_LEN = 40                      # 손잡이 꼬치 길이(손가락 자리가 12 mm 넘게)

# ═════════════════ 해머 ═════════════════
NIB_R = 3.5                          # 돌기 끝 둥근 반지름
NIB_REST = 17.5                      # 쉴 때 돌기 아래 끝이 캠 축에서 떨어진 거리
NIB_DX = -2.0                        # 돌기가 캠 가운데에서 왼쪽으로 비킨 거리(모델 −1.8)
HEAD_X = (-80.0, -44.0)              # 머리 가로 범위
HEAD_Y = (82.0, 112.0)               # 머리 세로 범위(아래 면 82 = 모루 윗면)
ARM_HALF = 7.0                       # 자루 반폭
HUB_HAM_R = 9.0                      # 해머 축 둘레 허브 반지름
HAM_T = 7.5                          # 해머 두께

# ═════════════════ 모루 ═════════════════
ANV_X = (-80.0, -40.0)
ANV_Y = (40.0, 82.0)                 # 윗면 82 = 해머 머리 아래 면(꼬치 구멍 아래로 7 mm 만 남김)
ANV_T = 12.0
ANV_WIN = (-72.0, 56.0, -48.0, 74.0)

# ═════════════════ 앞쪽 거리 d(뒤판 앞면 = 0) ═════════════════
D_BACK = 1.0                         # 캠·해머 뒷면(뒤판에서 1 mm 띄움. 뒤쪽 고리 없이 앞 고리만으로 잡아요)
CAM_D0, CAM_D1 = D_BACK, D_BACK + CAM_T          # 1 ~ 9
ARM_D0, ARM_D1 = CAM_D1, CAM_D1 + ARM_T          # 9 ~ 18
HAM_D0, HAM_D1 = D_BACK, D_BACK + HAM_T          # 1 ~ 8.5
RING_GAP = 0.3
CAM_RING_D = ARM_D1 + RING_GAP                   # 18.3 (캠 앞 고리 2 mm)
PIV_RING_D = HAM_D1 + RING_GAP                   # 8.8 (해머 앞 고리)
ANV_RING_D = ANV_T + RING_GAP                    # 12.3 (모루 꼬치 앞 고리)
CAM_SK_END, PIV_SK_END, ANV_SK_END = 27.0, 17.0, 17.0     # 꼬치 앞 끝(35·25·25 mm)
HANDLE_END = ARM_D0 + HANDLE_LEN                 # 49 (9 mm 물리고 31 mm 나옴)
GRIP = 18.0                                      # 손으로 쥐는 끝 부분 길이

PLAY = 0.3                                       # 꼬치 놀음(±)
G = 9810.0                                       # mm/s²

# ═════════════════ 꼬치·고리·사는 것 ═════════════════
SKEWERS = [
    dict(len=35, count=1, use="캠 축(캠이 이 둘레를 돌아요)", at=[CAM_H]),
    dict(len=25, count=1, use="해머 축(해머가 이 둘레로 까딱여요)", at=[PIV_H]),
    dict(len=25, count=2, use="모루 걸이", at=ANV_HOLES),
    dict(len=HANDLE_LEN, count=1, use="손잡이(캠 팔 끝 구멍에 앞에서 꽂음)", at=[]),
]
RINGS = {2: 4, 4: 0}   # 얇은 것: 캠 앞 1 + 해머 앞 1 + 모루 꼬치 끝 2. 뒤쪽 고리는 없어요(뒤판이 받치고, 힘은 옆으로만 걸려요)
BUY = []


# ═════════════════ 도우미 ═════════════════
def _cyl(r, z0, z1, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((0.0, 0.0, z0))


def _sk(x, y, d_end, r=K.SKEWER_D / 2):
    return _cyl(r, -K.BOARD_T - 2.0, d_end, n=32).translate((x, y, 0))


def _ring(x, y, d0, t):
    return (_cyl(K.RING_OD / 2, d0, d0 + t, n=48) - _cyl(K.RING_D / 2, d0 - 1, d0 + t + 1, n=48)).translate((x, y, 0))


def hand_xy():
    a = math.radians(HAND_DEG)
    return (HAND_R * math.cos(a), HAND_R * math.sin(a))


def rot_pt(p, deg, c=(0.0, 0.0)):
    a = math.radians(deg)
    x, y = p[0] - c[0], p[1] - c[1]
    return (c[0] + x * math.cos(a) - y * math.sin(a), c[1] + x * math.sin(a) + y * math.cos(a))


# ═════════════════ 캠 ═════════════════
@lru_cache(None)
def cam_plan():
    """날개 4개 캠을 앞에서 본 모양(축이 원점). 날개마다 로컬 0~90도 동안 반지름이 뿌리에서 끝까지 고르게 커지고(비탈),
    끝에서 반지름 방향으로 뚝 떨어진다(절벽). 날개 끝은 반지름 TIP_ROUND 로 둥글게."""
    pts = []
    for t in range(N_WING):
        for a in range(0, 91):
            r = R_ROOT + (R_TIP - R_ROOT) * a / 90.0
            ang = math.radians(t * 90 + a)
            pts.append((r * math.cos(ang), r * math.sin(ang)))
    p = Polygon(pts).buffer(0)
    p = p.buffer(-TIP_ROUND, join_style=1, resolution=24).buffer(TIP_ROUND, join_style=1, resolution=24)
    return p.simplify(0.01)


@lru_cache(None)
def arm_plan():
    """손잡이 팔(캠 판 위 층): 허브 둘레 + 손잡이 구멍까지 둥근 끝 막대"""
    return unary_union([K.stadium((0.0, 0.0), hand_xy(), ARM_W), Point(0, 0).buffer(HUB_R, 48)])


def cam():
    """캠 판(날개 4개, 바닥 z=0 = 캠 뒷면) + 그 위 손잡이 팔 + 허브(한 몸). 축이 원점. 뽑는 자세 그대로(날개 쪽이 바닥)"""
    hx, hy = hand_xy()
    disk = cam_plan().difference(K.turn_hole())
    arm = arm_plan().difference(K.turn_hole()).difference(K.fit_hole(hx, hy))
    return K.layers([(disk, 0.0, CAM_T), (arm, CAM_T, CAM_T + ARM_T)])


# ═════════════════ 해머 ═════════════════
NIB_XY = (CAM_AX[0] + NIB_DX, CAM_AX[1] + math.sqrt((NIB_REST + NIB_R) ** 2 - NIB_DX ** 2))   # 쉴 때 돌기 끝 원 중심


@lru_cache(None)
def ham_world():
    """해머를 앞에서 본 모양(쉬는 자세, 세계 좌표). 자루·머리·허브·돌기 아래 끝 원"""
    head_c = ((HEAD_X[0] + HEAD_X[1]) / 2, (HEAD_Y[0] + HEAD_Y[1]) / 2)
    arm = LineString([PIV, head_c]).buffer(ARM_HALF, cap_style=2)
    hub = Point(*PIV).buffer(HUB_HAM_R, 64)
    head = box(HEAD_X[0], HEAD_Y[0], HEAD_X[1], HEAD_Y[1])
    nib = LineString([(NIB_XY[0], NIB_XY[1] + 12.0), NIB_XY]).buffer(NIB_R, 48)
    u = unary_union([arm, hub, head, nib])
    u = u.buffer(2.0, join_style=1, resolution=16).buffer(-2.0, join_style=1, resolution=16)   # 안쪽 모서리를 둥글게
    # 머리 아래 면은 반드시 평평하게(둥글게 하다 올라간 곳 되돌림)
    u = unary_union([u, box(HEAD_X[0], HEAD_Y[0], HEAD_X[1], HEAD_Y[0] + 1.0)])
    return u.simplify(0.01)


def ham_plan():
    """부품 좌표: 해머 축(꼬치 구멍 가운데)이 원점, 쉬는 자세"""
    return affinity.translate(ham_world(), -PIV[0], -PIV[1]).difference(K.turn_hole())


def ham():
    return K.prism(ham_plan(), 0.0, HAM_T)


# ═════════════════ 모루 ═════════════════
def anv_plan():
    """모루: 위가 때리는 면(평평), 꼬치 구멍 둘 + 가운데 창(가볍게)"""
    body = box(ANV_X[0], ANV_Y[0], ANV_X[1], ANV_Y[1])
    holes = [K.fit_hole(x, y) for x, y in ANV_XY]
    return body.difference(unary_union(holes + [box(*ANV_WIN)]))


def anvil():
    return K.prism(anv_plan(), 0.0, ANV_T)


PARTS = [
    dict(file="072-ham.stl", label="해머(까딱이는 망치)", count=1, make=ham, pose="납작하게 눕혀 뽑아요(받침 없음). 때리는 면이 층 방향이라 쉽게 안 갈라져요"),
    dict(file="072-cam.stl", label="캠(날개 4개) + 손잡이 팔(한 몸)", count=1, make=cam, pose="날개 쪽이 바닥에 닿고 손잡이 팔이 위로 가게 뽑아요(받침 없음)"),
    dict(file="072-anvil.stl", label="모루(해머가 내려치는 받침)", count=1, make=anvil, pose="납작하게 눕혀 뽑아요(받침 없음)"),
]


# ═════════════════ 자리 계산(조립 좌표) ═════════════════
def cam_solid(c, dx=0.0, dy=0.0, dz=0.0):
    """캠을 시계 방향으로 c도 돌린 자세"""
    return cam().rotate((0, 0, -c)).translate((CAM_AX[0] + dx, CAM_AX[1] + dy, CAM_D0 + dz))


def handle_solid(c, dx=0.0, dy=0.0):
    hx, hy = rot_pt(hand_xy(), -c)
    return _cyl(K.SKEWER_D / 2, ARM_D0, HANDLE_END, 32).translate((CAM_AX[0] + dx + hx, CAM_AX[1] + dy + hy, 0.0))


def ham_solid(lam, dx=0.0, dy=0.0, dz=0.0):
    """해머를 시계 방향으로 lam도 들어 올린 자세(머리가 올라감)"""
    return ham().rotate((0, 0, -lam)).translate((PIV[0] + dx, PIV[1] + dy, HAM_D0 + dz))


def anvil_solid(dy=0.0):
    return anvil().translate((0.0, dy, 0.0))


def statics(skip=()):
    s = []
    cx, cy = CAM_AX
    px, py = PIV
    s.append(("모루", anvil_solid()))
    s.append(("캠 꼬치", _sk(cx, cy, CAM_SK_END)))
    s.append(("캠 앞 고리", _ring(cx, cy, CAM_RING_D, 2.0)))
    s.append(("해머 꼬치", _sk(px, py, PIV_SK_END)))
    s.append(("해머 앞 고리", _ring(px, py, PIV_RING_D, 2.0)))
    for h, (x, y) in zip(ANV_HOLES, ANV_XY):
        s.append((f"모루 꼬치 {h}", _sk(x, y, ANV_SK_END)))
        s.append((f"모루 고리 {h}", _ring(x, y, ANV_RING_D, 2.0)))
    return [t for t in s if t[0] not in skip]


# ═════════════════ 움직임: 돌기와 캠의 접촉으로 해머가 들리는 각 ═════════════════
def _nib_free(c, lam_deg):
    """캠이 시계로 c도 돈 때, 해머를 lam도 들어 올렸을 때 돌기 끝 원이 캠을 안 파고드는가(캠 로컬 좌표에서 잼)"""
    n = rot_pt(NIB_XY, -lam_deg, PIV)                       # 해머를 시계로 lam도: 각 −lam
    loc = rot_pt((n[0] - CAM_AX[0], n[1] - CAM_AX[1]), c)   # 캠이 시계로 c도 돌았으니 캠 로컬에서는 반시계로 c도
    p = Point(*loc)
    cp = cam_plan()
    return (not cp.contains(p)) and cp.distance(p) >= NIB_R - 1e-9


@lru_cache(None)
def lift_deg(c10):
    """캠 각 c10/10 도에서 돌기가 캠에 얹혀 해머가 최소로 들려야 하는 각(도). 0 이면 쉬는 중"""
    c = (c10 / 10.0) % 90.0
    if _nib_free(c, 0.0):
        return 0.0
    lo, hi = 0.0, 20.0
    for _ in range(28):
        m = (lo + hi) / 2
        if _nib_free(c, m):
            hi = m
        else:
            lo = m
    return hi


def lam_c(c):
    return lift_deg(int(round((c % 90.0) * 10)) % 900)


@lru_cache(None)
def lift_table():
    return [lift_deg(i) for i in range(900)]


def motion_stats():
    tb = lift_table()
    peak = max(tb)
    i_peak = tb.index(peak)
    # 쉬는 구간(연속) 길이: 90도 주기에서 가장 긴 연속 구간
    cur = 0
    dbl = [v < 1e-6 for v in tb] * 2
    best = 0
    for v in dbl:
        cur = cur + 1 if v else 0
        best = max(best, cur)
    best = min(best, 900)
    # 비탈 시작: 쉬는 구간 끝
    start = next(i for i in range(900) if tb[i] < 1e-6 and tb[(i + 1) % 900] > 1e-6)
    # 떨어짐(절벽): 주기 안에서 들림이 가장 크게 줄어드는 곳
    drop_i = max(range(900), key=lambda i: tb[i] - tb[(i + 1) % 900])
    return dict(peak=peak, peak_c=i_peak / 10.0, rest_deg=best / 10.0, lift_start=start / 10.0, cliff_c=drop_i / 10.0,
                drop=tb[drop_i] - tb[(drop_i + 1) % 900])


def wing_count():
    """캠 윤곽을 한 바퀴 돌며 반지름을 재어 갑자기 줄어드는 곳(절벽)을 센다"""
    cp = cam_plan()
    rs = []
    for k in range(3600):
        a = math.radians(k / 10.0)
        ray = LineString([(0, 0), (60 * math.cos(a), 60 * math.sin(a))])
        inter = cp.exterior.intersection(ray)
        pts = [inter] if inter.geom_type == "Point" else list(getattr(inter, "geoms", []))
        rs.append(max(math.hypot(q.x, q.y) for q in pts))
    drops = []
    for k in range(3600):
        d = rs[k] - rs[(k + 1) % 3600]
        if d > 4.0:
            drops.append(d)
    return len(drops), drops or [0.0]


def head_rise(lam):
    """머리 때리는 면 가운데가 lam도 들릴 때 오르는 높이(mm)"""
    p = ((HEAD_X[0] + HEAD_X[1]) / 2, HEAD_Y[0])
    q = rot_pt(p, -lam, PIV)
    return q[1] - p[1]


# ═════════════════ 해머의 무게와 떨어짐(실제 입체로 계산) ═════════════════
@lru_cache(None)
def ham_mass():
    """해머 입체의 무게중심(축 기준 x, y)과 축 둘레 관성(부피 단위, 밀도 1)"""
    tm = K.to_mesh(ham())
    tm = trimesh.Trimesh(vertices=tm.vertices, faces=tm.faces, process=True)
    com = tm.center_mass
    vol = float(tm.volume)
    izz = float(tm.moment_inertia[2][2])      # 무게중심 둘레
    ip = izz + vol * (com[0] ** 2 + com[1] ** 2)
    return dict(com=(float(com[0]), float(com[1])), vol=vol, k2=ip / vol)


def grav_arm(lam_deg):
    """해머를 lam도 들었을 때 무게중심과 축 사이 가로 거리(mm, 왼쪽이 +)"""
    cx, cy = ham_mass()["com"]
    q = rot_pt((cx, cy), -lam_deg)
    return -q[0]


MU_AXLE = 0.5       # 꼬치 위를 도는 플라스틱 구멍의 마찰 계수(넉넉히)


def torque_ratio(lam_deg=0.0):
    """중력 돌림힘 / 축 마찰 돌림힘. 마찰 돌림힘 = 마찰 계수 · (해머 무게) · 구멍 반지름"""
    return grav_arm(lam_deg) / (MU_AXLE * K.TURN_D / 2)


def simulate(rev_per_s, revs=1.0, dt=1.0e-4):
    """캠을 일정한 빠르기로 돌리며 해머의 떨어짐을 풀어 봄. 해머는 중력으로 내려오고, 캠 비탈이 받치면 따라 올라가며,
    들림 0(모루 위)이면 멈춘다. 돌려 주는 것: 친 횟수(hits: 친 때의 캠 각, 치는 빠르기 mm/s)와 떨어지다 날개에 걸린 횟수"""
    k2 = ham_mass()["k2"]
    om = 360.0 * rev_per_s
    c = 1.0
    lam = math.radians(lam_c(c))
    w = 0.0
    air = False
    hits, caught = [], 0
    c_end = c + 360.0 * revs
    L = math.hypot(PIV[0] - (HEAD_X[0] + HEAD_X[1]) / 2, PIV[1] - HEAD_Y[0])
    while c < c_end:
        c_new = c + om * dt
        floor = math.radians(lam_c(c_new))
        rate = (math.radians(lam_c(c_new + 0.1)) - floor) / (0.1 / om)      # 받침(캠)이 올라가는 빠르기
        if lam > floor + 1e-9:
            air = True
        w -= G * grav_arm(math.degrees(lam)) / k2 * dt
        lam += w * dt
        if lam <= floor:
            if floor > 0.0:                                 # 캠 비탈이 받침
                if air:
                    caught += 1
                    air = False
                lam, w = floor, max(rate, 0.0)
            else:                                           # 모루 위
                if air and w < -1e-6:
                    hits.append((c_new, -w * L))
                air = False
                lam, w = 0.0, 0.0
        c = c_new
    return dict(hits=hits, n=len(hits), caught=caught)


def fall_time(lam_deg):
    """lam도 들린 자세에서 모루까지 떨어지는 데 걸리는 시간(초). 각가속도가 자세에 따라 조금 바뀌어 짧은 걸음으로 풂"""
    k2 = ham_mass()["k2"]
    lam, w, t, dt = math.radians(lam_deg), 0.0, 0.0, 1.0e-5
    while lam > 0:
        w -= G * grav_arm(math.degrees(lam)) / k2 * dt
        lam += w * dt
        t += dt
    return t


# ═════════════════ 비탈이 돌기를 미는 힘(압력각·손잡이 힘) ═════════════════
def _contact(c, lam):
    """캠이 시계로 c도, 해머가 lam도 들렸을 때 돌기 원과 캠 윤곽이 닿는 곳: (돌기 중심, 바깥쪽 법선(캠 → 돌기), 닿은 점, 거리)"""
    from shapely.ops import nearest_points
    n = rot_pt(NIB_XY, -lam, PIV)
    loc = rot_pt((n[0] - CAM_AX[0], n[1] - CAM_AX[1]), c)
    p = Point(*loc)
    q = nearest_points(cam_plan(), p)[0]
    d = math.hypot(p.x - q.x, p.y - q.y)
    nw = rot_pt(((p.x - q.x) / d, (p.y - q.y) / d), -c)
    return n, nw, (n[0] - NIB_R * nw[0], n[1] - NIB_R * nw[1]), d


def _rate(c):
    """캠 1 라디안 도는 동안 해머가 시계로 도는 라디안"""
    return (math.radians(lam_c(c + 0.3)) - math.radians(lam_c(c - 0.3))) / math.radians(0.6)


@lru_cache(None)
def drive_stats():
    """비탈이 돌기를 밀어 올리는 동안 한 곳마다 힘의 균형을 풂. 힘 = 해머 무게 돌림힘 + 축 마찰(MU_AXLE), 비탈 마찰도 같은 계수.
    돌려주는 것: 압력각(미는 방향과 돌기가 움직이는 방향 사이 각) 최대, 해머 축에 대한 힘의 돌림팔 최소(mm), 손잡이를 미는 힘 최대(N), 해머 무게(N), 잰 곳 수"""
    mu, rh = MU_AXLE, K.TURN_D / 2
    wt = ham_mass()["vol"] * 1.24e-3 * 9.81e-3                      # 속이 꽉 찬 PLA(1.24 g/cm³) 로 쳐서 넉넉히
    phi, leff, fh, n = 0.0, 1e9, 0.0, 0
    for c10 in range(0, 900, 10):
        c = c10 / 10.0
        lam = lam_c(c)
        rate = _rate(c)
        if lam < 1e-6 or rate < 1e-3:
            continue
        ctr, nw, X, d = _contact(c, lam)
        rx, ry = X[0] - PIV[0], X[1] - PIV[1]
        vn = (rate * ry, -rate * rx)                                 # 돌기 닿은 점의 속도(캠이 1 라디안 도는 동안)
        vc = (X[1] - CAM_AX[1], -(X[0] - CAM_AX[0]))
        vr = (vn[0] - vc[0], vn[1] - vc[1])
        nr = math.hypot(*vr)
        s_ = (vr[0] / nr, vr[1] / nr)
        fx, fy = nw[0] - mu * s_[0], nw[1] - mu * s_[1]               # 비탈이 돌기를 미는 힘(법선 1 + 마찰)
        lev = -(rx * fy - ry * fx)                                    # 해머를 시계로 돌리는 돌림팔
        den = lev - mu * rh
        phi = max(phi, math.degrees(math.acos(max(-1.0, min(1.0, (nw[0] * vn[0] + nw[1] * vn[1]) / math.hypot(*vn))))))
        leff = min(leff, lev)
        if den <= 0:
            return dict(phi=phi, leff=lev, fh=1e9, w=wt, n=n)
        N = wt * (grav_arm(lam) + mu * rh) / den
        dx, dy = X[0] - CAM_AX[0], X[1] - CAM_AX[1]
        mc = -(dx * fy - dy * fx) * N                                 # 돌기가 캠에 주는 돌림힘(반시계가 +)
        th = mc + mu * rh * N * math.hypot(fx, fy)                    # + 캠 축 마찰
        fh = max(fh, th / HAND_R)
        n += 1
    return dict(phi=phi, leff=leff, fh=fh, w=wt, n=n)


def reverse_jam():
    """캠을 반대로(반시계) 돌려 쉬는 자세에서 절벽이 돌기에 닿는 자리: 법선과 해머가 올라가는 방향 사이 각"""
    c = 20.0                                                   # 쉬는 구간 한가운데쯤(돌기가 날개 사이에 앉아 있음)
    assert _nib_free(c, 0.0)
    while _nib_free(c, 0.0):
        c -= 0.05
    ctr, nw, X, d = _contact(c, 0.0)
    rx, ry = X[0] - PIV[0], X[1] - PIV[1]
    v = (ry, -rx)
    ang = math.degrees(math.acos((nw[0] * v[0] + nw[1] * v[1]) / math.hypot(*v)))
    return dict(c=c, phi=ang)


# ═════════════════ 겹침(입체) ═════════════════
def _vol(a, b):
    return (a ^ b).volume()


def poses():
    cs = sorted(set(range(0, 360, 15)) | {86 + 90 * k for k in range(4)} | {2 + 90 * k for k in range(4)})
    return cs


def overlaps():
    """한 주기(캠 한 바퀴) 여러 자세에서 부품 쌍마다 따로 겹친 부피(세제곱 밀리미터)를 잰다"""
    st = statics()
    bad, worst, n = [], 0.0, 0
    for c in poses():
        lam = lam_c(c) + 0.03                        # 돌기가 비탈에 얹힌 자세(살짝 위)
        lam_hi = 5.8                                  # 가장 많이 든 자세보다 더 든 자세
        cs = cam_solid(c)
        hd = handle_solid(c)
        cand = [("", ham_solid(lam)), ("(더 듦)", ham_solid(lam_hi))]
        if lam_c(c) == 0.0:
            cand.append(("(모루에 앉음)", ham_solid(0.0)))
        for tag, hm in cand:
            pairs = [("해머", "캠", hm, cs), ("해머", "손잡이 꼬치", hm, hd)]
            pairs += [("해머", nm, hm, sm) for nm, sm in st]
            for a, b, ma, mb in pairs:
                v = _vol(ma, mb)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{a}{tag} 대 {b}({c}도) {v:.2f}")
        for nm, sm in st:
            for a, ma in (("캠", cs), ("손잡이 꼬치", hd)):
                v = _vol(ma, sm)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{a} 대 {nm}({c}도) {v:.2f}")
        v = _vol(cs, hd)
        n += 1
        worst = max(worst, v)
        if v > 0.01:
            bad.append(f"캠 대 손잡이 꼬치({c}도) {v:.2f}")
    return bad, worst, n


def clearance_arm():
    """돌기 말고 자루·머리가 캠 날개 끝과 가장 가까운 거리(mm, 해머가 들린 자세 포함)"""
    nib_cut = Point(*NIB_XY).buffer(NIB_R + 9.0)
    body = ham_world().difference(nib_cut)
    cp = cam_plan()
    best = 1e9
    for c10 in range(0, 3600, 20):
        c = c10 / 10.0
        lam = lam_c(c)
        h = affinity.rotate(body, -lam, origin=PIV)
        cm = affinity.translate(affinity.rotate(cp, -c, origin=(0, 0)), *CAM_AX)
        best = min(best, h.distance(cm))
    return best


def play_cases():
    """꼬치 놀음 ±0.3 mm: 캠 축·해머 축·모루가 각각 0.3 mm 어긋난 모든 조합에서 움직임이 되는지(평면 모양으로 잼)"""
    cases = []
    cp = cam_plan()
    n0 = NIB_XY
    for cdx in (-PLAY, PLAY):
        for cdy in (-PLAY, PLAY):
            for pdx in (-PLAY, PLAY):
                for pdy in (-PLAY, PLAY):
                    for ady in (-PLAY, PLAY):
                        # 모루 윗면이 ady 만큼 높아졌을 때 해머가 내려앉는 각(머리 아래 면 왼쪽·오른쪽 아래 끝이 모루 윗면에 닿는 각)
                        def head_y(lam):
                            ys = []
                            for xx in HEAD_X:
                                q = rot_pt((xx, HEAD_Y[0]), -lam, PIV)
                                ys.append(q[1] + pdy)
                            return min(ys)
                        lo, hi = -3.0, 3.0
                        for _ in range(30):
                            m = (lo + hi) / 2
                            if head_y(m) >= ANV_Y[1] + ady:
                                hi = m
                            else:
                                lo = m
                        lam_a = hi                                   # 모루에 내려앉는 각(도)

                        def nib_ok(c, lam):
                            n = rot_pt(n0, -lam, PIV)
                            n = (n[0] + pdx - (CAM_AX[0] + cdx), n[1] + pdy - (CAM_AX[1] + cdy))
                            loc = rot_pt(n, c)
                            p = Point(*loc)
                            return (not cp.contains(p)) and cp.distance(p) >= NIB_R - 1e-9

                        rest_run, run = 0.0, 0.0
                        for ci in range(0, 900, 3):                   # 0 ~ 90도를 0.3도 간격: 해머가 모루에 앉아 있을 수 있는 각
                            if nib_ok(ci / 10.0, lam_a):
                                run += 0.3
                                rest_run = max(rest_run, run)
                            else:
                                run = 0.0
                        peak = 0.0
                        for ci in range(0, 920, 10):                  # 비탈에 얹혀 가장 많이 들리는 각(1도 간격)
                            c = ci / 10.0
                            if nib_ok(c, lam_a):
                                continue
                            lo, hi = lam_a, lam_a + 20.0
                            for _ in range(24):
                                m = (lo + hi) / 2
                                if nib_ok(c, m):
                                    hi = m
                                else:
                                    lo = m
                            peak = max(peak, hi)
                        cases.append(dict(c=(cdx, cdy), p=(pdx, pdy), a=ady, lam_a=lam_a, peak=peak, rest=rest_run))
    return cases


def sweep_assembly(c_asm):
    """해머를 앞에서 해머 꼬치에 끼워 넣을 때(손잡이 꼬치·해머 앞 고리는 아직 없음) 캠·고리·모루에 걸리는지"""
    st = statics(skip=("해머 앞 고리",))
    cs = cam_solid(c_asm)
    worst, where = 0.0, ""
    for dz in range(0, 41, 2):
        hs = ham_solid(0.0, dz=float(dz))
        for nm, sm in st + [("캠", cs)]:
            v = _vol(hs, sm)
            if v > worst:
                worst, where = v, f"{nm}(앞 {dz} mm 에서)"
    return worst, where


# ═════════════════ 손잡이 손가락 자리 ═════════════════
def finger_space():
    """손으로 쥐는 꼬치 끝 GRIP mm 와 다른 것(뒤판·바닥판·해머·모루·고리·꼬치) 사이 가장 가까운 거리(mm).
    부품마다 앞뒤 높이 범위(d)와 앞에서 본 모양을 알아 √(앞뒤 틈² + 모양 틈²) 로 잰다"""
    d0, d1 = HANDLE_END - GRIP, HANDLE_END
    r = K.SKEWER_D / 2
    best = (1e9, "")

    def upd(v, name):
        nonlocal best
        if v < best[0]:
            best = (v, name)
    upd(d0 - 0.0, "뒤판 앞면")
    others = [("해머", ham_world(), HAM_D0, HAM_D1), ("모루", anv_plan(), 0.0, ANV_T),
              ("캠 꼬치 끝", Point(*CAM_AX).buffer(r), -8.0, CAM_SK_END), ("캠 앞 고리", Point(*CAM_AX).buffer(K.RING_OD / 2), CAM_RING_D, CAM_RING_D + 2.0),
              ("해머 꼬치 끝", Point(*PIV).buffer(r), -8.0, PIV_SK_END), ("해머 앞 고리", Point(*PIV).buffer(K.RING_OD / 2), PIV_RING_D, PIV_RING_D + 2.0)]
    for h, (x, y) in zip(ANV_HOLES, ANV_XY):
        others.append((f"모루 꼬치 {h}", Point(x, y).buffer(r), -8.0, ANV_SK_END))
    for c in range(0, 360, 10):
        hxy = rot_pt(hand_xy(), -c)
        hp = Point(CAM_AX[0] + hxy[0], CAM_AX[1] + hxy[1]).buffer(r)
        upd(hp.bounds[1] - K.BASE_TOP, "바닥판 윗면")
        for lam in (0.0, 5.2):
            for nm, g, z0, z1 in others:
                gg = affinity.rotate(g, -lam, origin=PIV) if nm == "해머" else g
                dxy = hp.distance(gg)
                dz = max(z0 - d1, d0 - z1, 0.0)
                upd(math.hypot(dxy, dz), nm)
    return best


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="캠은 날개가 달린 바퀴예요. 이 캠에는 날개가 네 개 있고, 날개마다 한쪽은 완만한 비탈, 반대쪽은 뚝 떨어지는 절벽이에요. "
              "캠을 한 방향으로 돌리면 비탈이 해머 자루(해머의 긴 막대) 밑의 돌기(볼록 튀어나온 곳)를 천천히 밀어 올려요. 날개 끝이 지나가면 절벽이라 해머가 제 무게로 뚝 떨어져 모루를 때려요. "
              "모루는 해머가 내려치는 단단한 받침이에요(대장간에서는 그 위에 달군 쇠를 올려 두드려요). 날개가 네 개라서 캠이 한 바퀴 돌 때 해머가 네 번 쳐요. "
              "해머는 오른쪽 끝의 꼬치(축)를 중심으로 까딱까딱 기울어요. 그래서 이름이 '기울어지는 해머'라는 뜻의 틸트 해머예요.",
    steps=[
        f"꼬치를 표대로 잘라요. 40 mm 1개(손잡이), 35 mm 1개(캠 축), 25 mm 3개(해머 축과 모루 걸이 둘)예요. 자른 끝은 사포로 매끈하게 다듬어요.",
        "모루부터 달아요. D4·F4 구멍에 25 mm 꼬치를 뒤에서 꼭 끼워 앞으로 17 mm 나오게 해요. 모루의 구멍 두 개를 꼬치에 끼워 뒤판에 딱 붙이고, 꼬치 끝마다 얇은 고리(2 mm)를 끼워요.",
        "K4 구멍에 35 mm 꼬치를 꼭 끼워 앞으로 27 mm 나오게 해요. 이 꼬치가 캠 축이에요.",
        "캠을 손잡이 팔이 앞으로 오게 꼬치에 끼워요. 손잡이 팔이 아래쪽을 보게 돌려 두고, 꼬치 끝에 얇은 고리를 끼워 빠지지 않게 해요. 캠이 가볍게 돌아야 해요.",
        "Q6 구멍에 25 mm 꼬치를 꼭 끼워 앞으로 17 mm 나오게 해요. 이 꼬치가 해머 축이에요.",
        "해머를 앞에서 Q6 꼬치에 끼워요. 머리가 모루 위에 얹히고, 돌기가 캠의 낮은 곳(날개와 날개 사이)에 들어가야 해요. 캠을 살짝 돌려 맞추고, 꼬치 끝에 얇은 고리를 끼워요. 해머가 가볍게 까딱여야 해요.",
        f"캠 손잡이 팔 끝 구멍에 {HANDLE_LEN} mm 꼬치를 앞에서 끝까지(9 mm) 꼭 끼워요. 이 꼬치가 손잡이예요. 손잡이 끝은 뒤판에서 {HANDLE_END:g} mm 나와요.",
        "손잡이 꼬치를 잡고 캠을 시계 방향으로만 천천히 돌려요. 날개가 해머를 밀어 올렸다가 놓으면 해머가 떨어져 모루를 탁 쳐요. 한 바퀴에 네 번이에요. 반대로 돌리면 날개 끝의 절벽이 돌기에 걸려 안 돌아가요. 억지로 돌리지 마요.",
    ],
    ask=["캠을 한 바퀴 돌리면 해머가 몇 번 칠까요? 날개가 여섯 개라면 몇 번 칠까요? 날개가 비탈과 절벽으로 이루어진 것은 해머를 올리는 데 어떤 도움이 될까요?",
         "캠을 아주 빨리 돌리면 해머가 모루에 닿기도 전에 다음 날개가 또 밀어 올려요. 왜 그럴까요? 해머가 떨어지는 데도 시간이 걸려요."],
    simplify=[
        "뒤판 구멍은 10 mm 간격이라 캠 축을 모델 자리에서 K4 구멍으로 5.4 mm 옮겼어요. "
        "해머 축은 모델 자리에서 Q6 구멍으로 17 mm 옮겼어요. 대신 해머 자루를 새로 그려 캠 위를 지나게 했고, 돌기·머리 자리도 구멍에 맞게 다시 잡았어요.",
        "모델은 해머 끝의 공이 받침의 오목한 자리에 앉아 까딱여요. 여기서는 공 대신 꼬치(축)가 해머 구멍을 지나 해머가 그 둘레를 돌아요.",
        "모델에서는 모루 위에 두드릴 쇠 조각이 놓여요. 여기서는 그 쇠 조각을 따로 만들지 않고, 해머 머리가 모루 윗면을 직접 쳐요. 모루는 꼬치 둘로 뒤판에 걸어요.",
        "돌기 끝은 반지름 3.5 mm 로 둥글게 했어요(모델 1.5 mm). 날개 끝은 반지름 23 mm(모델 22.3 mm), 뿌리는 13.5 mm(모델 13.8 mm)이고 끝을 1 mm 둥글게 했어요. "
        "해머 윤곽은 판화의 굽은 선 대신 곧은 자루와 네모 머리로 단순하게 했어요. 해머가 가장 높이 들릴 때 약 5도 기울어요(모델 4.5도).",
        "해머는 제 무게만으로 충분히 빨리 떨어져서 동전 추(무게를 더하려고 다는 동전)는 달지 않았어요.",
        "캠을 돌리는 손잡이(팔과 꼬치)는 모델에 없던 보충 부품이에요. 캠과 한 몸으로 뽑아서 꼬치에 힘이 걸리지 않아요.",
    ],
    note="세 부품 모두 납작하게 눕혀 뽑아요(받침 필요 없음). 해머와 모루는 때리는 방향이 납작한 면 안쪽이라 층이 갈라지지 않아요. "
         "캠은 날개 쪽이 바닥, 손잡이 팔이 위예요(팔 끝이 날개 밖으로 2 mm 도 안 나와서 받침 없이 뽑혀요). 채움 20% 이상, 벽 3겹으로 해요. "
         "꼬치 굵기가 가게마다 달라서, 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 그림 ═════════════════
def _cam_geom(c):
    return affinity.translate(affinity.rotate(cam_plan(), -c, origin=(0, 0)), *CAM_AX)


def _arm_geom(c):
    return affinity.translate(affinity.rotate(arm_plan(), -c, origin=(0, 0)), *CAM_AX)


def _ham_geom(lam=0.0):
    return affinity.rotate(ham_world(), -lam, origin=PIV)


def _anv_geom():
    return anv_plan()


def draw():
    C = K.D.C
    ms = motion_stats()
    peak = ms["peak"]
    # ───── 조립 그림 ─────
    f = K.Fig(920, 760)
    f.at(470, 650, 3.7)
    f.text(20, 28, "072 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리)", "h", "start", px=True)
    f.board(cols=("A", "S"), rows=(2, 13))
    c0 = 200.0   # 그림의 캠 자세: 손잡이 팔이 아래 왼쪽, 돌기는 날개 사이
    f.path(_anv_geom(), "#cbd5e1", "#475569", 1.4, 1.0)                  # 모루는 해머와 구별되게 회청색(둘 다 출력 부품)
    f.path(_ham_geom(peak), "none", C["part_s"], 1.0, 1.0, "5 3")          # 가장 들린 자세(점선)
    f.printed(_ham_geom(0.0), 0.92)
    f.printed(_cam_geom(c0), 0.95)
    f.path(_arm_geom(c0), "#fde7c8", C["part_s"], 1.2, 0.85)
    hx, hy = rot_pt(hand_xy(), -c0)
    hp = Point(CAM_AX[0] + hx, CAM_AX[1] + hy)
    f.path(hp.buffer(K.SKEWER_D / 2 + 0.4, 32), "#c8a165", "#6b4f2a", 1.0)
    f.path(Point(*PIV).buffer(HUB_HAM_R, 64), "none", C["part_s"], 0.8, 1.0, "3 2")
    f.skewer_end(*CAM_AX, name=CAM_H, dy=-12.0)
    f.skewer_end(*PIV, name=PIV_H, dy=-14.5)
    for h, (x, y) in zip(ANV_HOLES, ANV_XY):
        f.skewer_end(x, y, name=h, dy=-8.0)
    f.arc_arrow(CAM_AX[0], CAM_AX[1], 31, 25, -35)
    # 들림 표시
    rise = head_rise(peak)
    f.dimension(HEAD_X[0] - 6, HEAD_Y[0], HEAD_X[0] - 6, HEAD_Y[0] + rise, "", (0, 0))
    f.text(HEAD_X[0] - 8, HEAD_Y[0] + rise / 2 - 1.5, f"약 {rise:.0f} mm", "s", "end")
    # 이름표
    f.label(-62, 100, -96, 130, "해머(머리)", "start")
    f.label(30, 80, 20, 128, "해머 자루", "start")
    f.label(PIV[0] + 6, PIV[1] + 6, 46, 112, "해머 축(꼬치)", "start")
    f.label(NIB_XY[0], NIB_XY[1] - 2, -50, 14, "돌기(날개가 밀어 올리는 곳)", "start")
    f.label(CAM_AX[0] + 8, CAM_AX[1] - 18, 20, 14, "캠(날개 4개) + 손잡이 팔", "start")
    f.label(hp.x, hp.y, -46, 6, "손잡이 꼬치(앞으로 나옴)", "start")
    f.label(-62, 45, -98, 14, "모루(회청색)", "start")
    K.notes(f, 690, [
        "● 파란 글자 = 꼬치를 꽂는 구멍 이름. 주황 빗금 = 출력 부품, 회청색 = 모루(이것도 출력 부품). 점선 = 해머가 가장 높이 들렸을 때.",
        f"● 캠 축 {CAM_H}(35 mm), 해머 축 {PIV_H}(25 mm), 모루 걸이 {ANV_HOLES[0]}·{ANV_HOLES[1]}(25 mm 둘), 손잡이는 캠 팔 끝 구멍({HANDLE_LEN} mm).",
        "● 캠을 시계 방향(빨간 화살표)으로 돌려요. 캠 한 바퀴에 해머가 네 번 쳐요.",
    ])
    a1 = f.save("072-assembly.svg", "072 틸트 해머 조립 그림")

    # ───── 부품 그림 ─────
    g = K.Fig(900, 990)
    g.text(20, 28, "072 부품 — 출력 3가지 + 꼬치 자르기 표", "h", "start", px=True)
    # 해머(원점 = 해머 축)
    g.at(690, 260, 4.2)
    g.printed(ham_plan(), 1.0)
    g.path(Point(0, 0).buffer(HUB_HAM_R, 64), "none", C["part_s"], 0.8, 1.0, "3 2")
    g.dimension(HEAD_X[0] - PIV[0], -16, 0, -16, f"축에서 머리까지 {PIV[0] - HEAD_X[0]:.0f}", (0, 14))
    g.text(0, -HUB_HAM_R - 5, f"축 구멍 Ø{K.TURN_D:g}, 허브 Ø{2 * HUB_HAM_R:.0f}", "s", "middle")
    g.text(NIB_XY[0] - PIV[0], NIB_XY[1] - PIV[1] - NIB_R - 5, "돌기(끝 둥근 반지름 3.5)", "s")
    g.text(HEAD_X[0] - PIV[0] + 18, HEAD_Y[1] - PIV[1] + 4, "때리는 면은 머리 아래 평평한 면", "s", "middle")
    g.text(-70, -28, f"해머 — 1개 (두께 {HAM_T:g})", "t", "middle")
    # 캠(원점 = 캠 축)
    g.at(200, 585, 4.4)
    g.printed(cam_plan().difference(K.turn_hole()), 1.0)
    g.path(arm_plan(), "#fde7c8", C["part_s"], 1.2, 0.85)
    hx0, hy0 = hand_xy()
    g.path(Point(hx0, hy0).buffer(K.FIT_D / 2, 32), "#ffffff", C["part_s"], 1.0)
    g.path(Point(0, 0).buffer(K.TURN_D / 2, 32), "#ffffff", C["part_s"], 1.0)
    g.text(R_TIP + 1, -2.0, f"날개 끝 반지름 {R_TIP:g}", "s", "start")
    g.text(R_TIP + 1, -8.0, f"뿌리 반지름 {R_ROOT:g}", "s", "start")
    g.text(hx0 - 8, hy0 + 8, f"손잡이 구멍 Ø{K.FIT_D:g}", "s", "end")
    g.text(0, -R_TIP - 9, f"캠 — 1개 (판 {CAM_T:g} + 팔 {ARM_T:g})", "t")
    g.text(0, -R_TIP - 16, "날개 쪽이 바닥, 손잡이 팔(연한 주황)이 위", "s")
    # 모루(세계 좌표 그대로: 가운데 (−60, 56) 를 픽셀 (620, 570) 에)
    g.at(620 + 60 * 4.4, 555 + 56 * 4.4, 4.4)
    g.printed(_anv_geom(), 1.0)
    g.dimension(ANV_X[0], ANV_Y[0] - 3, ANV_X[1], ANV_Y[0] - 3, f"{ANV_X[1] - ANV_X[0]:.0f}", (0, 12))
    g.dimension(ANV_X[1] + 3, ANV_Y[0], ANV_X[1] + 3, ANV_Y[1], f"{ANV_Y[1] - ANV_Y[0]:.0f}", (14, 4))
    g.text((ANV_X[0] + ANV_X[1]) / 2, ANV_Y[1] + 5, f"모루 — 1개 (두께 {ANV_T:g})", "t")
    g.text((ANV_X[0] + ANV_X[1]) / 2, ANV_Y[0] - 16, "윗면이 해머가 때리는 면", "s")
    g.text((ANV_X[0] + ANV_X[1]) / 2, ANV_Y[0] - 21, f"꼬치 구멍 Ø{K.FIT_D:g} 둘(간격 20)", "s")
    # 표
    y0 = 830
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s['at'] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 8, [
        f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개만 써요(캠 앞, 해머 앞, 모루 꼬치 끝 둘). 뒤쪽 고리는 필요 없어요. 공용 부품 000-ring2.",
        "살 것은 없어요(꼬치만 써요). 자른 꼬치 끝은 사포로 다듬고, 뒤판 구멍에는 뒤에서 꼭 끼워요.",
    ])
    a2 = g.save("072-parts.svg", "072 틸트 해머 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    c0 = 200.0
    cam_g = unary_union([_cam_geom(c0), _arm_geom(c0)])
    ham_g = _ham_geom(0.0)
    anv_g = _anv_geom()
    hx, hy = rot_pt(hand_xy(), -c0)
    base = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap="뒤판을 똑바로 세워 놓아요. 해머가 제 무게로 떨어지니까 바닥판이 아래에 있어야 해요. 꼬치를 표대로 잘라 둬요.",
             text=[(-30, 20, "바닥판이 아래")]),
        dict(cap="D4·F4 에 25 mm 꼬치를 꽂고(앞으로 17 mm) 모루를 끼워 뒤판에 붙여요. 꼬치 끝마다 얇은 고리를 끼워요.",
             new=[anv_g], sk=ANV_HOLES,
             stack=base + [("모루", ANV_T, "new"), ("", RING_GAP, "gap"), ("고리2", 2, "ring")], stack_title="꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="K4 에 35 mm 꼬치를 꼭 끼워요(앞으로 27 mm).",
             old=[anv_g], sk=[CAM_H], sk_old=ANV_HOLES,
             stack=base, stack_title="꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="캠을 손잡이 팔이 앞, 아래쪽으로 가게 끼우고 꼬치 끝에 얇은 고리를 끼워요. 가볍게 도는지 봐요.",
             new=[cam_g], old=[anv_g], sk_old=ANV_HOLES + [CAM_H],
             stack=base + [("", D_BACK, "gap"), ("캠", CAM_T, "new"), ("팔", ARM_T, "new"), ("", RING_GAP, "gap"), ("고리2", 2, "ring")], stack_title="꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="Q6 에 25 mm 꼬치를 꼭 끼워요(앞으로 17 mm).",
             old=[anv_g, cam_g], sk=[PIV_H], sk_old=ANV_HOLES + [CAM_H],
             stack=base, stack_title="꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="해머를 Q6 꼬치에 끼워요. 머리가 모루 위에 얹히고 돌기가 캠의 낮은 곳에 들어가요. 꼬치 끝에 얇은 고리를 끼워요.",
             new=[ham_g], old=[anv_g, cam_g], sk_old=ANV_HOLES + [CAM_H, PIV_H],
             stack=base + [("", D_BACK, "gap"), ("해머", HAM_T, "new"), ("", RING_GAP, "gap"), ("고리2", 2, "ring")], stack_title="꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=f"캠 팔 끝 구멍에 {HANDLE_LEN} mm 꼬치를 앞에서 끝까지 꼭 끼워요. 이게 손잡이예요.",
             new=[Point(CAM_AX[0] + hx, CAM_AX[1] + hy).buffer(K.SKEWER_D / 2 + 0.4, 32)],
             old=[anv_g, cam_g, ham_g], sk_old=ANV_HOLES + [CAM_H, PIV_H],
             text=[(CAM_AX[0] + hx - 30, CAM_AX[1] + hy - 8, "손잡이 꼬치")],
             stack=[("팔", ARM_T, "old"), (f"손잡이 꼬치 앞으로 {HANDLE_LEN - ARM_T:g}", HANDLE_LEN - ARM_T, "gap")], stack_title="손잡이 꼬치 옆모습"),
        dict(cap="손잡이를 잡고 캠을 시계 방향으로만 천천히 돌려요. 해머가 올라갔다가 떨어져 모루를 쳐요. 반대로는 걸려요.",
             old=[anv_g, cam_g, ham_g], sk_old=ANV_HOLES + [CAM_H, PIV_H],
             spin=[(CAM_AX[0], CAM_AX[1], 31, 25, -35)],
             arrows=[(-62, 114, -62, 130)]),
    ]
    return K.step_sheet("072-steps.svg", "072 틸트 해머 — 만드는 순서", steps,
                        cols=("A", "S"), rows=(2, 13), turn=0, per_row=3, pw=290,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import io
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def check():
    rows = []
    ms = motion_stats()
    peak = ms["peak"]
    # 축 자리
    pts = [(CAM_H, CAM_AX), (PIV_H, PIV)] + list(zip(ANV_HOLES, ANV_XY))
    ok = all(K.name_of(*xy) == nm for nm, xy in pts)
    dc = math.hypot(CAM_AX[0] - MODEL_CAM[0], CAM_AX[1] - MODEL_CAM[1])
    dp = math.hypot(PIV[0] - MODEL_PIV[0], PIV[1] - MODEL_PIV[1])
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위(캠 K4, 해머 Q6, 모루 D4·F4)", ok,
                      f"캠 축은 모델에서 {dc:.1f} mm, 해머 축은 {dp:.1f} mm 옮김(해머 모양을 새로 잡아 맞춤)"))
    # 꼬치 길이·외팔
    need = [(35, K.BOARD_T + CAM_SK_END + 2), (25, K.BOARD_T + PIV_SK_END + 2), (25, K.BOARD_T + ANV_SK_END + 2)]
    fits = all(l >= n - 1e-9 for l, n in need)
    out_len = max(CAM_SK_END, PIV_SK_END, ANV_SK_END)
    rows.append(K.row("꼬치가 모자라지 않고 밖으로 60 mm 이내(5 mm 단위 길이)", fits and out_len <= 60 and all(s["len"] % 5 == 0 for s in SKEWERS),
                      f"캠 35(앞 {CAM_SK_END:g}), 해머 25(앞 {PIV_SK_END:g}), 모루 25(앞 {ANV_SK_END:g}), 손잡이 {HANDLE_LEN}(끝 d={HANDLE_END:g})"))
    # 움직임: 날개 수·들림·쉼
    nw, drops = wing_count()
    rows.append(K.row("날개 4개: 한 바퀴에 비탈이 4번 올라가고 절벽이 4번 떨어짐(캠 윤곽의 반지름을 돌며 셈)", nw == 4 and N_WING == 4,
                      f"절벽 {nw}곳(떨어지는 크기 {min(drops):.1f}~{max(drops):.1f} mm), 끝 {R_TIP:g}·뿌리 {R_ROOT:g} (모델 {MODEL_TIP:.1f}·{MODEL_ROOT:.1f}), "
                      f"한 주기에서 절벽 때 캠 각 {ms['cliff_c']:.1f}도"))
    rise = head_rise(peak)
    rows.append(K.row("해머가 날개에 밀려 들림: 가장 들린 각이 모델 4.5도 근처, 머리가 8 mm 이상 오름",
                      4.0 <= peak <= 7.0 and rise >= 8.0,
                      f"가장 들린 각 {peak:.2f}도(캠 {ms['peak_c']:.1f}도), 머리 아래 면 가운데가 {rise:.1f} mm 오름. 모델 {MODEL_LIFT_DEG}도"))
    rows.append(K.row("한 주기(90도) 중 쉬는 각 15도 이상(해머가 모루 위에 앉아 있음)", ms["rest_deg"] >= 15.0,
                      f"쉬는 구간 {ms['rest_deg']:.1f}도, 비탈에 얹히기 시작 {ms['lift_start']:.1f}도, 올리는 구간 약 {(ms['cliff_c'] - ms['lift_start']) % 90:.0f}도"))
    # 무게·마찰
    mm_ = ham_mass()
    r0, r1 = torque_ratio(0.0), torque_ratio(peak)
    rows.append(K.row("제 무게로 떨어지는 돌림힘이 축 마찰의 3배 이상(실제 무게중심)", min(r0, r1) >= 3.0,
                      f"무게중심이 축에서 가로 {grav_arm(0.0):.0f} mm(쉴 때)·{grav_arm(peak):.0f} mm(가장 들렸을 때), 마찰 계수 {MU_AXLE:g}, 구멍 반지름 {K.TURN_D / 2:.2f} mm 로 따지면 "
                      f"쉴 때 {r0:.0f}배, 가장 들렸을 때 {r1:.0f}배"))
    # 떨어짐 풀이
    s05, s10 = simulate(0.5), simulate(1.0)
    tf = fall_time(peak)
    v_hit = [h[1] for h in s10["hits"]]
    rows.append(K.row("캠을 한 바퀴 돌리면 해머가 모루를 정확히 4번 침(1초에 한 바퀴·2초에 한 바퀴로 풀어 봄)",
                      s05["n"] == 4 and s10["n"] == 4,
                      f"2초에 한 바퀴 {s05['n']}번, 1초에 한 바퀴 {s10['n']}번. 친 때 캠 각 "
                      + ", ".join(f"{h[0] % 360:.0f}도" for h in s10["hits"])))
    free = (ms["lift_start"] - ms["cliff_c"]) % 90.0
    top_rev = free / 360.0 / tf
    rows.append(K.row("떨어지는 시간이 날개 사이 틈 시간보다 짧음(1초에 한 바퀴 이하로 돌릴 때 안전)", tf * 360.0 * 1.0 < free and top_rev >= 1.2,
                      f"가장 들린 자세에서 모루까지 {tf * 1000:.0f} ms, 절벽 뒤 비어 있는 각 {free:.0f}도 = 1초에 한 바퀴일 때 {free / 360.0 * 1000:.0f} ms. "
                      f"1초에 {top_rev:.1f}바퀴 빠르기까지 닿고, 치는 빠르기 {min(v_hit) / 1000 if v_hit else 0:.2f} m/s"))
    # 날개 비탈이 돌기를 밀어 올릴 때 걸리지 않음, 반대로 돌리면 걸림
    dv = drive_stats()
    rows.append(K.row("날개 비탈이 돌기를 밀어 올릴 때 걸려 멈추지 않음: 미는 각(압력각)이 마찰 0.5 의 걸림 각(63.4°) 보다 한참 작고, 손잡이 힘이 작음",
                      dv["phi"] <= 40.0 and dv["leff"] >= 20.0 and dv["fh"] <= 1.0 and dv["n"] >= 30,
                      f"올리는 동안 {dv['n']}곳을 재어 압력각 최대 {dv['phi']:.0f}°(마찰 0.5 의 마찰각이 {math.degrees(math.atan(MU_AXLE)):.1f}° 라서 압력각이 {90 - math.degrees(math.atan(MU_AXLE)):.1f}° 를 넘으면 걸림), 해머가 축을 도는 돌림팔 최소 {dv['leff']:.0f} mm, "
                      f"해머를 속이 꽉 찬 것(무게 {dv['w']:.2f} N)으로 보고 마찰 0.5 를 비탈·축에 다 줘도 손잡이를 미는 힘 최대 {dv['fh']:.2f} N"))
    rv = reverse_jam()
    rows.append(K.row("반대(반시계)로 돌리면 날개 끝 절벽이 돌기에 걸려 안 돌아감(걸림 각 63.4° 이상이어서 안내 글에 한 방향으로만이라고 적음)", rv["phi"] >= 63.4,
                      f"반대로 {rv['c']:.1f}° 까지 돌리다 절벽이 돌기에 닿는 자리에서 미는 방향과 해머가 올라가는 방향 사이 {rv['phi']:.0f}°(옆으로 미는 것이라 해머가 안 올라가고 걸려요)"))
    # 겹침
    bad, worst, n = overlaps()
    rows.append(K.row("부품끼리 겹침 0(캠 28자세, 쌍마다 따로: 해머·캠·손잡이 꼬치·모루·꼬치·고리)", not bad,
                      "; ".join(bad[:6]) if bad else f"{n}쌍 재어 겹친 부피 최대 {worst:.4f}(돌기는 비탈에 0.03도 위에서 닿아 있게 놓음, 해머를 더 든 자세도 잼)"))
    ca = clearance_arm()
    rows.append(K.row("돌기 말고 해머 자루·머리가 날개 끝에서 1.5 mm 이상 떨어짐(한 바퀴 내내)", ca >= 1.5, f"가장 가까운 곳 {ca:.1f} mm"))
    # 꼬치 놀음
    cases = play_cases()
    worst_rest = min(c["rest"] for c in cases)
    pk_lo, pk_hi = min(c["peak"] - c["lam_a"] for c in cases), max(c["peak"] - c["lam_a"] for c in cases)
    la_lo, la_hi = min(c["lam_a"] for c in cases), max(c["lam_a"] for c in cases)
    rows.append(K.row("꼬치 놀음 ±0.3 mm(캠 축·해머 축·모루 위치, 32가지 조합)에서도 한 주기 쉼 12도 이상 + 들림 3도 이상",
                      worst_rest >= 12.0 and pk_lo >= 3.0 and la_hi < 2.0,
                      f"쉬는 구간 최소 {worst_rest:.1f}도, 모루에 앉는 각 {la_lo:+.2f}~{la_hi:+.2f}도, 앉은 자리에서 들리는 각 {pk_lo:.1f}~{pk_hi:.1f}도"))
    # 조립 순서
    w, where = sweep_assembly(200.0)
    rows.append(K.row("조립 순서: 해머를 앞에서 꼬치에 끼워 넣는 길(앞 40 mm 에서 제자리까지)에 캠·고리·모루가 안 걸림", w < 0.01,
                      "걸림 없음" if w < 0.01 else f"{where} {w:.2f}"))
    ham_before_handle = HAM_D1 <= ARM_D0 - 0.3 and PIV_RING_D > HAM_D1
    rows.append(K.row("조립 순서: 손잡이 꼬치는 마지막, 해머 앞 고리는 해머 뒤에, 손잡이 팔은 해머 면에서 0.3 mm 이상 앞", ham_before_handle,
                      f"해머 d {HAM_D0:g}~{HAM_D1:g}, 손잡이 팔 d {ARM_D0:g}~{ARM_D1:g}(간격 {ARM_D0 - HAM_D1:.1f}), 해머 앞 고리 d {PIV_RING_D:g}"))
    # 손잡이
    hole_d = HAND_R
    depth = ARM_T
    fs, fs_name = finger_space()
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 꼬치 8 mm 이상 물림, 끝은 뒤판에서 60 mm 이내, 맨 앞",
                      hole_d >= 18.0 and depth >= 8.0 and HANDLE_END <= 60.0 and HANDLE_END > max(CAM_SK_END, CAM_RING_D + 2.0, HAM_D1),
                      f"축에서 {hole_d:g} mm, 물림 {depth:g} mm, 끝 d={HANDLE_END:g}(캠 꼬치 끝 {CAM_SK_END:g}, 해머 {HAM_D1:g}보다 앞)"))
    rows.append(K.row(f"손가락 자리: 손잡이 꼬치 끝 {GRIP:g} mm 와 뒤판·바닥판·다른 부품 사이 12 mm 이상(한 바퀴 내내)", fs >= 12.0,
                      f"가장 가까운 곳 {fs:.1f} mm({fs_name})"))
    # 모양·살
    hx, hy = hand_xy()
    walls = {"캠 축 구멍~허브 가장자리": HUB_R - K.TURN_D / 2,
             "손잡이 구멍~팔 가장자리": ARM_W / 2 - K.FIT_D / 2,
             "캠 판(날개 뿌리)~축 구멍": R_ROOT - K.TURN_D / 2,
             "해머 허브~축 구멍": HUB_HAM_R - K.TURN_D / 2,
             "돌기 폭": 2 * NIB_R,
             "자루 폭": 2 * ARM_HALF,
             "모루: 구멍~가장자리": min(ANV_XY[0][0] - ANV_X[0], ANV_Y[1] - ANV_XY[0][1] , ANV_XY[0][1] - ANV_Y[0]) - K.FIT_D / 2,
             "모루: 창~구멍": min(Point(*xy).distance(box(*ANV_WIN)) for xy in ANV_XY) - K.FIT_D / 2,
             "모루: 창 위 때리는 면 두께": ANV_Y[1] - ANV_WIN[3],
             "모루: 창~옆면": min(ANV_WIN[0] - ANV_X[0], ANV_X[1] - ANV_WIN[2])}
    wmin = min(walls.values())
    thin = {nm: K.D.thin_area(g, 2.0) for nm, g in (("캠 판", cam_plan().difference(K.turn_hole())), ("캠 팔", arm_plan()), ("해머", ham_plan()), ("모루", anv_plan()))}
    mw = [K.min_wall(g) for g in (cam_plan().difference(K.turn_hole()), ham_plan(), anv_plan())]
    mwv = min(v for v in mw if v is not None)
    rows.append(K.row("살 두께 2 mm 이상(구멍 둘레·창·돌기·자루), 2 mm 보다 얇은 곳이 거의 없음", wmin >= K.MIN_WALL and mwv >= K.MIN_WALL and sum(thin.values()) <= 0.5,
                      ", ".join(f"{k} {v:.1f}" for k, v in walls.items()) + f" / 구멍 사이 최소 {mwv:.1f} / 얇은 넓이 " + ", ".join(f"{k} {v:.2f}" for k, v in thin.items())))
    # 때리는 곳
    pad = ANV_Y[1] - ANV_WIN[3]
    rows.append(K.row("부딪히는 곳: 모루 윗면~창 6 mm 이상, 해머 머리 높이 30 mm·두께 7.5 mm, 납작하게 눕혀 뽑아 때리는 힘이 층 방향", pad >= 6.0 and HEAD_Y[1] - HEAD_Y[0] >= 20.0 and HAM_T >= 6.0,
                      f"모루 윗면 아래 {pad:.0f} mm 는 꽉 참, 머리 높이 {HEAD_Y[1] - HEAD_Y[0]:.0f} mm, 때리는 면 길이 {HEAD_X[1] - HEAD_X[0]:.0f} mm, 모루는 d 0~{ANV_T:g}(해머 d {HAM_D0:g}~{HAM_D1:g}를 모두 덮음)"))
    cover = ANV_T >= HAM_D1 and ANV_X[0] <= HEAD_X[0] + 1e-9 and ANV_X[1] >= HEAD_X[1]
    rows.append(K.row("모루가 해머 머리 아래 면을 온통 받침(가로·앞뒤)", cover, f"모루 x {ANV_X[0]:g}~{ANV_X[1]:g}, 머리 x {HEAD_X[0]:g}~{HEAD_X[1]:g}"))
    # 서포트 없는 자세
    disk = cam_plan()
    over = arm_plan().difference(disk.buffer(0.01))
    over_d = max([disk.distance(Point(x, y)) for pg in K.D.polys(over) for x, y in pg.exterior.coords] or [0.0])
    rows.append(K.row("받침 없이 뽑힘: 캠 팔이 날개 판 밖으로 나온 곳 2 mm 이하(받침 없이 이어 뽑는 한계)", over_d <= 2.0,
                      f"팔 끝이 날개 판 밖으로 {over_d:.1f} mm 나옴, 해머·모루는 같은 모양 기둥"))
    # STL
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{k.replace('072-', '').replace('.stl', '')} {'예' if v else '아니오'}" for k, v in wt.items())))
    sizes = [(p["file"], max(p["make"]().bounding_box()[3] - p["make"]().bounding_box()[0], p["make"]().bounding_box()[4] - p["make"]().bounding_box()[1])) for p in PARTS]
    rows.append(K.row("부품이 256 mm 출력판 안", all(s <= K.BED - 6 for _, s in sizes), ", ".join(f"{n[4:-4]} {s:.0f}" for n, s in sizes) + " mm"))
    # 뒤판·바닥판 안
    xs = [HEAD_X[0], PIV[0] + HUB_HAM_R, CAM_AX[0] - R_TIP, ANV_X[0]]
    top = HEAD_Y[1] + head_rise(peak) + 8
    low = min(CAM_AX[1] - R_TIP, ANV_Y[0])
    rows.append(K.row("뒤판·바닥판 안에 들어감(왼쪽 끝·오른쪽 끝·가장 높이 든 머리·아래 끝)",
                      min(xs) >= K.BOARD_X[0] + 8 and max(xs) <= K.BOARD_X[1] - 8 and top <= K.BOARD_Y[1] - 8 and low >= K.BASE_TOP + 4,
                      f"가로 {min(xs):.0f} ~ {max(xs):.0f}, 위 {top:.0f}(가장 들렸을 때 머리 꼭대기 {HEAD_Y[1] + head_rise(peak):.0f}), 아래 {low:.0f}"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(x·y 뒤판, z 는 뒤판 앞면에서 앞)"""
    cx, cy = CAM_AX
    px, py = PIV
    c0 = 200.0
    return dict(
        turn=0,
        view=dict(az=-28, el=22, zoom=1.0),
        steps=[
            dict(text="뒤판을 똑바로 세워 놓아요. 해머가 제 무게로 떨어지니까 바닥판이 아래에 있어야 해요. "
                      "꼬치를 표대로 잘라 둬요.", add=[]),
            dict(text="모루부터 달아요. D4·F4 구멍에 25 mm 꼬치를 뒤에서 꼭 끼워 앞으로 17 mm 나오게 해요. "
                      "모루를 두 꼬치에 끼워 뒤판에 붙이고, 꼬치 끝마다 얇은 고리(2 mm)를 끼워요.",
                 add=[dict(kind="skewer", len=25, at="D4", solid=_sk(*ANV_XY[0], ANV_SK_END)),
                      dict(kind="skewer", len=25, at="F4", solid=_sk(*ANV_XY[1], ANV_SK_END)),
                      dict(kind="print", file="072-anvil.stl", solid=anvil_solid()),
                      dict(kind="ring", t=2, solid=_ring(*ANV_XY[0], ANV_RING_D, 2.0)),
                      dict(kind="ring", t=2, solid=_ring(*ANV_XY[1], ANV_RING_D, 2.0))]),
            dict(text="K4 구멍에 35 mm 꼬치를 꼭 끼워 앞으로 27 mm 나오게 해요. 이 꼬치가 캠 축이에요.",
                 add=[dict(kind="skewer", len=35, at="K4", solid=_sk(cx, cy, CAM_SK_END))]),
            dict(text="캠을 손잡이 팔이 앞으로 오게, 팔이 아래쪽을 보게 꼬치에 끼워요. 꼬치 끝에 얇은 고리를 끼워 "
                      "빠지지 않게 해요. 캠이 가볍게 도는지 봐요.",
                 add=[dict(kind="print", file="072-cam.stl", solid=cam_solid(c0)),
                      dict(kind="ring", t=2, solid=_ring(cx, cy, CAM_RING_D, 2.0))]),
            dict(text="Q6 구멍에 25 mm 꼬치를 꼭 끼워 앞으로 17 mm 나오게 해요. 이 꼬치가 해머 축이에요.",
                 add=[dict(kind="skewer", len=25, at="Q6", solid=_sk(px, py, PIV_SK_END))]),
            dict(text="해머를 앞에서 Q6 꼬치에 끼워요. 머리가 모루 위에 얹히고, 돌기가 캠의 낮은 곳 "
                      "(날개와 날개 사이)에 들어가야 해요. 꼬치 끝에 얇은 고리를 끼워요.",
                 add=[dict(kind="print", file="072-ham.stl", solid=ham_solid(0.0)),
                      dict(kind="ring", t=2, solid=_ring(px, py, PIV_RING_D, 2.0))]),
            dict(text=f"캠 팔 끝 구멍에 {HANDLE_LEN} mm 꼬치를 앞에서 끝까지(9 mm) 꼭 끼워요. 이 꼬치가 손잡이예요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, solid=handle_solid(c0))]),
            dict(text="손잡이를 잡고 캠을 시계 방향으로만 천천히 돌려요. 날개가 해머를 밀어 올렸다가 놓으면 "
                      "해머가 떨어져 모루를 탁 쳐요. 한 바퀴에 네 번이에요. 반대로는 돌리지 마요. 절벽이 돌기에 걸려요.", add=[]),
        ])
