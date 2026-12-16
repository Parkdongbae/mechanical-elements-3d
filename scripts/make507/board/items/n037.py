# 037 원뿔 스터드 기어 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m037.ts, 설계표 docs/mm507-sheets/037.md 를 따라 만듦.
# 평행한 두 세로축에 원뿔 두 개가 마주 보고 서 있어요(마주 보는 모선이 평행: 피치 반지름 합 pL + pR = D 일정).
#   왼쪽 홈 원뿔(구동, 위가 넓음) — 손잡이로 일정하게 돌려요. 돌기마다 그 돌기가 지나갈 홈(주머니) 12개가 나선 자리에 파여 있어요.
#   오른쪽 돌기 원뿔(피동, 아래가 넓음) — 몸통에 돌기(스터드) 12개가 높이를 바꿔 가며(8개 오르고 4개 내려오는 닫힌 나선) 박혀 있어요.
#   왼쪽이 1/12 바퀴 도는 동안 돌기 하나가 물려, 그 높이의 피치 반지름 비 pL/pR 로 오른쪽을 돌려요. 돌기 높이가 바뀌니 속도 비가 0.55 ~ 1.58 로 바뀌어요.
#   돌기 12개의 속도 비를 모두 더하면 12 가 되도록 나선 가운데 높이를 맞춰서, 왼쪽 한 바퀴에 오른쪽도 꼭 한 바퀴 돌아요(돌기가 늘 제 홈으로 돌아와요).
# 홈은 모델 움직임(구간마다 일정한 속도 비) 그대로 돌기를 왼쪽 원뿔에 대고 함께 돌린 자취(틈 0.25 mm)로 팠어요(포락).
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 조립 입체는 모두 뒤판 앞면 z = 0(뒤판은 z −6~0).
# 원뿔 자기 좌표 (a, b, h): a·b = 위에서 본 평면(b = 뒤쪽, 위에서 보아 반시계가 +), h = 원뿔 바닥에서 잰 높이.
#   조립 자리: x = 축 x + a, y = Y0 + h, z = ZC − b.
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 37
NAME = "원뿔 스터드 기어"
MODEL = "m037"

# ═════════════════ 치수 ═════════════════
# 모델(1 단위): 축 사이 D 0.656, 원뿔 높이 1.25, 왼쪽 피치 반지름 0.136(아래) → 0.456(위), 돌기 나선 가운데 ± 0.33.
# 모델 × 50 이면 돌기 지름 1.6 mm·홈 사이 살 1 mm 남짓이라, 돌기를 Ø3.4 로 굵게 하고 전체를 모델 × 60(1.2배)으로 키웠어요.
KS = 1.2                         # 모델 × 50 에 곱한 배율
UU = K.UNIT * KS                 # 모델 1 단위 = 60 mm
D = 0.656 * UU                   # 축 사이 39.36
H = 1.25 * UU                    # 원뿔 높이 75
PL0, PL1 = 0.136 * UU, 0.456 * UU   # 왼쪽 피치 반지름 8.16 → 27.36 (오른쪽 = D − 왼쪽)
AMP = 0.33 * UU                  # 돌기 나선: 가운데 높이 ± 19.8
ZF = 12                          # 왼쪽 홈 수 = 돌기 수(모델 18 → 12: 홈 사이 살 2 mm 이상)
NS = ZF
DELTA = 360.0 / ZF               # 한 돌기가 물려 있는 왼쪽 각(도)
RISE = 8 / 12                    # 돌기 8개는 오르고 4개는 내려와 닫혀요(모델 12/18 과 같은 몫)

STUD_D = 3.4                     # 돌기 지름(0.4 mm 노즐로 튼튼하게, 3 mm 이상)
RS = STUD_D / 2
E_TIP = 2.5                      # 돌기 끝이 왼쪽 피치선 너머로 들어가는 깊이
F_RIM = 2.5                      # 왼쪽 원뿔 테두리가 피치선 너머로 나온 양(= 오른쪽 몸통이 피치선 안쪽으로 들어간 양 − 틈)
C_CUT = 0.25                     # 홈을 팔 때 돌기에 더한 틈(한쪽)
C_BODY = 0.6                     # 왼쪽 테두리 ↔ 오른쪽 몸통 틈
ROOT_IN = 1.0                    # 돌기 뿌리가 몸통 속으로 묻힌 깊이
SWEEP = 2.5                      # 홈을 팔 때 돌기를 돌려 본 범위(구간 가운데 ± 2.5 구간)
STEP = 0.5                       # 홈을 팔 때 왼쪽 각 간격(도)

XL, XR = -D / 2, D / 2           # 두 축 x(뒤판 가운데에 좌우 대칭)
ZC = 37.0                        # 두 축의 앞뒤 자리(뒤판 앞면에서)
Y0 = 55.0                        # 원뿔 바닥 높이(모델과 같음)
Y_TOP = Y0 + H                   # 원뿔 꼭대기 130

# 굴대·구멍
PIN_D = 6.0                      # 아래 받침 굴대(한 몸) 지름
SOCK_D = PIN_D + 0.4             # 원뿔 아래 구멍(한쪽 0.2)
PIN_H = 7.0                      # 굴대 높이(돋을 위로)
SOCK_DEPTH = PIN_H + 1.0         # 원뿔 아래 구멍 깊이
STUB_D = 6.0                     # 오른쪽 원뿔 위 굴대(한 몸)
BORE_D = STUB_D + 0.4            # 위 받침 팔 구멍(한쪽 0.2)
KEY_F = 2.2                      # 손잡이 굴대 끝 두 면 깎음(평면 사이 4.4)
KEY_FIT = K.FIT_D - K.SKEWER_D   # 두 면 구멍 여유(지름)
KEY_DEPTH = 10.0                 # 왼쪽 원뿔 위 두 면 구멍 깊이
HUB_R = 6.0                      # 원뿔 속 가운데 기둥 반지름(구멍 둘레 살)

# 아래 받침(선반 + 뒤판에 붙는 판, 한 몸)
BOSS_R, BOSS_T = 6.0, 1.0        # 굴대 둘레 돋을(원뿔 바닥이 여기에만 닿아요)
SH_T = 8.0                       # 선반 두께
SH_Y1 = Y0 - BOSS_T              # 선반 윗면 54
SH_Y0 = SH_Y1 - SH_T             # 선반 아랫면 46
SH_X = (XL - 12.0, XR + 12.0)
SH_Z1 = ZC + 10.0                # 선반 앞끝 47
PL_T = 6.0                       # 뒤판에 붙는 판 두께
LO_PLATE = (-46.0, 46.0, SH_Y0, 67.0)     # 아래 판(x0, x1, y0, y1)
LO_HOLES = ("G5", "O5")
# 위 받침(팔 + 뒤판에 붙는 판, 한 몸)
GAP_TOP = 1.0                    # 원뿔 꼭대기 ↔ 팔 아랫면
AR_T = 8.0
AR_Y0 = Y_TOP + GAP_TOP          # 131
AR_Y1 = AR_Y0 + AR_T             # 139
AR_X = (XL - 11.0, XR + 11.0)
AR_Z1 = ZC + 10.0
UP_PLATE = (2.0, 46.0, 112.0, AR_Y1)       # 위 판(오른쪽 원뿔 뒤에만 — 왼쪽 원뿔은 위가 넓어요)
UP_HOLES = ("L11", "O11")
WIN_X = (-8.0, 8.0)              # 선반·팔 가운데 창
WIN_Z = (12.0, 38.0)
STUB_TOP = AR_Y1 - 0.5           # 오른쪽 위 굴대 끝(팔 윗면보다 0.5 mm 아래)

# 손잡이 + 굴대(한 몸, 위에서 팔 구멍으로 꽂아 왼쪽 원뿔 두 면 구멍에 끼움)
CR_HUB_R = 7.0
CR_H = 10.0
CR_ARM_T = 5.0
CR_ARM_W = 12.0
KNOB_R = 19.0                    # 손잡이 꼬치 구멍이 축에서 떨어진 거리(18 mm 이상)
PAD_R = 6.0
PAD_H = 8.0
KNOB_FLOOR = 2.0
KNOB_LEN = 30
CR_Y0 = AR_Y1                    # 손잡이 허브 아랫면(팔 윗면에 얹힘)
CR_Y1 = CR_Y0 + CR_H             # 149
KEY_TOP = Y_TOP + 0.5            # 두 면 깎음이 시작하는 높이
SHAFT_Y0 = Y_TOP - KEY_DEPTH + 0.5   # 굴대 끝(두 면 구멍 바닥에서 0.5 mm 뜸) 120.5

# 꼬치
SK_PLATE = 15                    # 받침 판 꼬치(뒤판 6 + 판 6 + 앞으로 3)
WALL_TOP = 3.0                   # 원뿔 속 비움: 위·아래 막음 두께
WALL_L = 2.75                    # 왼쪽 홈 바닥 ↔ 속 비움
WALL_R = 2.5                     # 오른쪽 돌기 뿌리 ↔ 속 비움

DEG = math.pi / 180


# ═════════════════ 운동(모델 m037 그대로, 돌기 12개) ═════════════════
def pL(h):
    return PL0 + (PL1 - PL0) * h / H


def pR(h):
    return D - pL(h)


def ratio_at(h):
    return pL(h) / pR(h)


def _helix(ym, j):
    u = j / NS
    s = -math.cos(math.pi * u / RISE) if u < RISE else math.cos(math.pi * (u - RISE) / (1 - RISE))
    return ym + AMP * s


def _solve_ym():
    lo, hi = AMP + 0.5, H - AMP - 0.5
    for _ in range(60):
        mid = (lo + hi) / 2
        if sum(ratio_at(_helix(mid, j)) for j in range(NS)) < ZF:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


YM = _solve_ym()
YS = [_helix(YM, j) for j in range(NS)]                  # 돌기 높이(원뿔 바닥에서)
RT = [ratio_at(y) for y in YS]                            # 돌기마다 속도 비(오른쪽/왼쪽)
PRE = [0.0]
for _r in RT:
    PRE.append(PRE[-1] + _r)
PHI = [180.0 + DELTA * (PRE[i] + RT[i] / 2) for i in range(NS)]   # 오른쪽 원뿔 위 돌기 방위(구간 가운데에서 두 축 사이 선에 옴)


def S(th):
    """왼쪽이 th(도) 돌았을 때 오른쪽이 반대로 돈 각(도). 구간마다 속도 비 RT[i] 로 일정"""
    w = math.floor(th / DELTA)
    q, i = divmod(w, NS)
    u = th - w * DELTA
    return q * 360.0 + DELTA * PRE[i] + RT[i] * u


def stud_of(th):
    """왼쪽 각 th 에서 물려 있는 돌기 번호"""
    return int(math.floor(th / DELTA)) % NS


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, n=96, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def cyl_z(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def cyl_y(x, z, y0, y1, r, seg=48):
    """y 방향(위아래) 원기둥"""
    return tf(mf.Manifold.cylinder(y1 - y0, r, r, seg), [[1, 0, 0, x], [0, 0, 1, y0], [0, -1, 0, z]])


def revolve(pts, seg=160):
    return mf.Manifold.revolve(mf.CrossSection([[(float(r), float(h)) for r, h in pts]]), seg)


def teardrop(cx, cy, r):
    """+y 가 뾰족한 눈물 모양(옆으로 뚫는 구멍을 받침 없이 뽑게)"""
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def key_shape(cx=0.0, cy=0.0, grow=0.0):
    """굴대 끝(두 면 깎은 원). grow = 지름 여유"""
    r = PIN_D / 2 + grow / 2
    f = KEY_F + grow / 2
    return Point(cx, cy).buffer(r, 64).intersection(box(cx - r - 1, cy - f, cx + r + 1, cy + f))


def place(m, xc, rot=0.0):
    """원뿔 자기 좌표 → 조립 자리(rot = 위에서 보아 반시계 각, 도)"""
    if rot:
        m = m.rotate((0, 0, rot))
    return tf(m, [[1, 0, 0, xc], [0, 0, 1, Y0], [0, -1, 0, ZC]])


# ═════════════════ 오른쪽 돌기 원뿔 ═════════════════
def r_body(h):
    """오른쪽 몸통 반지름: 피치선보다 F_RIM + C_BODY 안쪽"""
    return pR(h) - F_RIM - C_BODY


def stud_local(i, grow=0.0):
    """돌기 i(오른쪽 원뿔 자기 좌표). 반지름 방향 가로 원기둥 + 아래 45° 받침(뽑을 때 서포트 없이)"""
    y = YS[i]
    r0 = r_body(y) - ROOT_IN
    r1 = pR(y) + E_TIP + grow
    rs = RS + grow
    L = r1 - r0
    c = mf.Manifold.cylinder(L, rs, rs, 24).rotate((0, 90, 0)).translate((r0, 0, y))
    g = mf.Manifold.cylinder(0.5, rs, rs, 24).rotate((0, 90, 0)).translate((r0, 0, y - L))
    m = mf.Manifold.batch_hull([c, g])
    # 윗면·맨 아래를 평평하게 잘라요(24각 원기둥의 꼭대기 모서리가 자세마다 겹치면 홈 면이 잘게 부서져요)
    m = m.trim_by_plane((0.0, 0.0, -1.0), -(y + rs * 0.98)).trim_by_plane((0.0, 0.0, 1.0), y - L - rs * 0.98)
    return m.rotate((0, 0, PHI[i]))


@lru_cache(None)
def studs_local():
    return mf.Manifold.batch_boolean([stud_local(i) for i in range(NS)], mf.OpType.Add)


def _right_cavity():
    """속 비움(닫힌 빈 곳): 바닥 3 mm 위 ~ 돌기 뿌리보다 WALL_R 안쪽, 꼭대기는 가운데 기둥 쪽으로 45° 지붕"""
    k = (PL1 - PL0) / H
    a0 = D - PL0 - F_RIM - C_BODY - ROOT_IN - WALL_R     # 벽 안쪽 반지름 = a0 − k·h
    ht = H - WALL_TOP
    hx = (HUB_R + ht - a0) / (1 - k)                       # 45° 지붕과 벽이 만나는 높이
    ro = lambda h: a0 - k * h                               # noqa: E731
    return [(HUB_R, WALL_TOP)] + [(ro(h), h) for h in np.linspace(WALL_TOP, hx, 40)] + [(HUB_R, ht)]


def _socket_prof(r_out_pts, top_pts):
    """바닥 구멍(Ø SOCK_D, 끝은 45° 원뿔) 둘레 회전 단면: (r, h) 반시계"""
    return [(SOCK_D / 2, 0.0)] + r_out_pts + top_pts + [(0.0, SOCK_DEPTH + SOCK_D / 2), (SOCK_D / 2, SOCK_DEPTH)]


@lru_cache(None)
def right_body_local():
    st = STUB_TOP - Y_TOP
    prof = _socket_prof([(r_body(0) - 0.6, 0.0), (r_body(0), 0.6), (r_body(H), H)],
                        [(STUB_D / 2, H), (STUB_D / 2, H + st - 0.5), (STUB_D / 2 - 0.5, H + st), (0.0, H + st)])
    return revolve(prof) - revolve(_right_cavity())


@lru_cache(None)
def right_local():
    return right_body_local() + studs_local()


def right_print():
    """넓은 바닥을 출력판에(조립 자세 그대로). 돌기 아래는 45° 받침이라 서포트 없음"""
    return right_local()


# ═════════════════ 왼쪽 홈 원뿔 ═════════════════
def pose_left(m, th, extra=0.0):
    """오른쪽 자기 좌표 입체 → 왼쪽 자기 좌표(왼쪽이 th 돈 때). extra = 오른쪽을 반시계로 더 돌린 각"""
    return m.rotate((0, 0, -S(th) + extra)).translate((D, 0, 0)).rotate((0, 0, -th))


@lru_cache(None)
def pocket_cut():
    """돌기마다(틈 C_CUT 더한 모양) 구간 가운데 ± SWEEP 구간을 STEP 도씩 왼쪽에 대고 돌린 자취"""
    cuts = []
    for i in range(NS):
        st = stud_local(i, C_CUT)
        mid = DELTA * (i + 0.5)
        prev = None
        for n, th in enumerate(np.arange(mid - SWEEP * DELTA, mid + SWEEP * DELTA + 1e-9, STEP)):
            # 자세마다 높이를 0.002 mm 씩 번갈아 비켜요: 평평한 윗면이 꼭 같은 높이로 겹치면 STL 로 옮길 때 면이 부서져요
            p = pose_left(st, float(th)).translate((0.0, 0.0, 0.002 * (n % 3)))
            if prev is not None:
                cuts.append(mf.Manifold.batch_hull([prev, p]))
            prev = p
    return mf.Manifold.batch_boolean(cuts, mf.OpType.Add)


def _left_cavity():
    """속 비움: 홈 바닥보다 WALL_L 안쪽, 위 3 mm 막음, 아래는 가운데 기둥에서 45° 로 올라가는 깔때기(뒤집어 뽑을 때 지붕)"""
    ro = lambda h: pL(h) - E_TIP - C_CUT - WALL_L   # noqa: E731
    hc = 16.0
    k = (PL1 - PL0) / H
    hx = (hc + PL0 - E_TIP - C_CUT - WALL_L - HUB_R) / (1 - k)
    ht = H - WALL_TOP
    return [(HUB_R, hc)] + [(ro(h), h) for h in np.linspace(hx, ht, 40)] + [(HUB_R, ht)]


def left_rim(h):
    return pL(h) + F_RIM


@lru_cache(None)
def left_local():
    prof = _socket_prof([(left_rim(0) - 0.6, 0.0), (left_rim(0), 0.6), (left_rim(H) - 0.6, H - 0.6), (left_rim(H) - 1.2, H)], [(0.0, H)])
    body = revolve(prof) - revolve(_left_cavity())
    body = body - K.prism(key_shape(grow=KEY_FIT), H - KEY_DEPTH, H + 1)
    return body - pocket_cut()


def _unpinch(m, d=0.003):
    """한 점에서만 닿은 곳(같은 자리 꼭짓점 둘)을 d mm 씩 제 면 쪽으로 떼요 — STL 로 옮겨 꼭짓점을 합칠 때 면이 엉키지 않게"""
    mesh = m.to_mesh()
    V = np.asarray(mesh.vert_properties)[:, :3].astype(np.float64)
    T = np.asarray(mesh.tri_verts)
    _, inv, cnt = np.unique(V.astype(np.float32), axis=0, return_inverse=True, return_counts=True)
    dup = np.nonzero(cnt[inv.ravel()] > 1)[0]
    if len(dup) == 0:
        return m
    cen = V[T].mean(axis=1)
    for v in dup:
        tris = np.nonzero((T == v).any(axis=1))[0]
        c = cen[tris].mean(axis=0)
        u = c - V[v]
        V[v] = V[v] + d * u / max(np.linalg.norm(u), 1e-9)
    return mf.Manifold(mf.Mesh(vert_properties=V.astype(np.float32), tri_verts=T.astype(np.uint32)))


def left_print():
    """넓은 윗면을 출력판에(뒤집어 뽑음)"""
    return _unpinch(tf(left_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, H]]).simplify(1e-4))


# ═════════════════ 받침 ═════════════════
def _plate_holes(names, y_dir_up=True):
    """판 구멍(꼭 끼움). 판을 세워 뽑으니 눈물 모양(뾰족한 쪽 = 뽑을 때 위)"""
    out = None
    for h in names:
        x, y = K.hole(h)
        g = teardrop(x, y, K.FIT_D / 2) if y_dir_up else affinity.scale(teardrop(x, -y, K.FIT_D / 2), 1, -1, origin=(0, 0))
        p = K.prism(g, -1.0, PL_T + 1.0)
        out = p if out is None else out + p
    return out


def _win(y0, y1):
    """선반·팔 가운데 창(위아래로 뚫림)"""
    g = box(WIN_X[0], WIN_Z[0], WIN_X[1], WIN_Z[1])
    return tf(K.prism(g, y0 - 1, y1 + 1), [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])


@lru_cache(None)
def lower_asm():
    """아래 받침(조립 자리): 선반 + 돋을 2 + 굴대 2(한 몸) + 뒤판에 붙는 판"""
    x0, x1, y0, y1 = LO_PLATE
    m = bx(x0, x1, y0, y1, 0.0, PL_T) - _plate_holes(LO_HOLES, True)
    m = m + bx(SH_X[0], SH_X[1], SH_Y0, SH_Y1, 0.0, SH_Z1)
    m = m - _win(SH_Y0, SH_Y1)
    for xc in (XL, XR):
        m = m + cyl_y(xc, ZC, SH_Y1 - 0.01, Y0, BOSS_R, 64) + cyl_y(xc, ZC, Y0 - 0.01, Y0 + PIN_H - 0.5, PIN_D / 2, 64)
        m = m + tf(mf.Manifold.cylinder(0.5, PIN_D / 2, PIN_D / 2 - 0.5, 64), [[1, 0, 0, xc], [0, 0, 1, Y0 + PIN_H - 0.5 - 0.01], [0, -1, 0, ZC]])
    return m


def lower_print():
    """선반 아랫면을 바닥에: 판이 위로 서고 굴대도 위로 서요"""
    return tf(lower_asm(), [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, -SH_Y0]])


@lru_cache(None)
def upper_asm():
    """위 받침(조립 자리): 팔(두 구멍) + 오른쪽 원뿔 뒤로 내려온 판"""
    x0, x1, y0, y1 = UP_PLATE
    m = bx(x0, x1, y0, y1, 0.0, PL_T) - _plate_holes(UP_HOLES, False)
    m = m + bx(AR_X[0], AR_X[1], AR_Y0, AR_Y1, 0.0, AR_Z1)
    m = m - _win(AR_Y0, AR_Y1)
    for xc in (XL, XR):
        m = m - cyl_y(xc, ZC, AR_Y0 - 1, AR_Y1 + 1, BORE_D / 2, 64)
    return m


def upper_print():
    """팔 윗면을 바닥에(뒤집어): 판이 위로 서요. 팔 구멍은 세로라 둥글게 뽑혀요"""
    return tf(upper_asm(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, AR_Y1]])


# ═════════════════ 손잡이 + 굴대(한 몸) ═════════════════
def crank_local():
    """손잡이 좌표 (a, b) + 높이 = 조립 y. 손잡이 꼬치 구멍은 +a 쪽"""
    arm = LineString([(0, 0), (KNOB_R, 0)]).buffer(CR_ARM_W / 2, 48)
    m = K.prism(circ(CR_HUB_R, 64), CR_Y0, CR_Y1)
    m = m + K.prism(arm, CR_Y1 - CR_ARM_T, CR_Y1)
    m = m + K.prism(circ(PAD_R, 64, KNOB_R, 0), CR_Y1 - PAD_H, CR_Y1)
    m = m - K.prism(K.fit_hole(KNOB_R, 0), CR_Y1 - PAD_H + KNOB_FLOOR, CR_Y1 + 1.0)
    shaft = K.prism(circ(PIN_D / 2, 64), SHAFT_Y0, CR_Y0 + 0.5)
    flats = unary_union([box(-5, KEY_F, 5, 5), box(-5, -5, 5, -KEY_F)])
    shaft = shaft - K.prism(flats, SHAFT_Y0 - 1.0, KEY_TOP)
    return m + shaft


def crank_print():
    """손잡이 윗면을 바닥에, 굴대가 위로 서요"""
    return tf(crank_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, CR_Y1]])


def _place_v(m, theta):
    return tf(m.rotate((0, 0, theta)), [[1, 0, 0, XL], [0, 0, 1, 0], [0, -1, 0, ZC]])


def crank_asm(theta=0.0):
    return _place_v(crank_local(), theta)


def knob_skewer(theta=0.0):
    y0 = CR_Y1 - PAD_H + KNOB_FLOOR
    return _place_v(mf.Manifold.cylinder(float(KNOB_LEN), K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((KNOB_R, 0, y0)), theta)


def left_asm(theta=0.0):
    return place(left_local(), XL, theta)


def right_asm(theta=0.0, extra=0.0):
    return place(right_local(), XR, -S(theta) + extra)


# ═════════════════ 꼬치·무대 ═════════════════
def plate_skewer(h):
    x, y = K.hole(h)
    return cyl_z(x, y, -K.BOARD_T, SK_PLATE - K.BOARD_T, K.SKEWER_D / 2)


def statics():
    d = dict(board=bx(-115, 115, 3, 173, -K.BOARD_T, 0), base=bx(-120, 120, 0, K.BASE_TOP, -33, 63),
             lower=lower_asm(), upper=upper_asm())
    for h in LO_HOLES + UP_HOLES:
        d["sk" + h] = plate_skewer(h)
    return d


def movers(theta):
    return dict(left=left_asm(theta), right=right_asm(theta), crank=crank_asm(theta), knob=knob_skewer(theta))


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="037-left-cone.stl", label=f"왼쪽 홈 원뿔(구동 = 손잡이가 직접 돌리는 쪽, 홈 {ZF}개 + 바닥 구멍, 위가 넓음)", count=1, make=left_print,
         pose="넓은 윗면을 바닥에 놓고 뒤집어 뽑아요. 옆면은 위로 갈수록 좁아지고 홈의 천장은 45° 비탈이라 서포트(출력할 때 허공을 받쳐 주는 가는 기둥) 없이 뽑혀요"),
    dict(file="037-right-cone.stl", label=f"오른쪽 돌기 원뿔(피동 = 왼쪽에 끌려 도는 쪽, 돌기 {NS}개 + 위 굴대 + 바닥 구멍, 한 몸)", count=1, make=right_print,
         pose="넓은 바닥을 바닥에 놓고 굴대가 위로 서게 뽑아요. 돌기 아래에 45° 받침이 붙어 있어 서포트 없이 뽑혀요"),
    dict(file="037-lower.stl", label="아래 받침(수평 선반 + 굴대 2개 + 뒤판에 붙는 판, 한 몸)", count=1, make=lower_print,
         pose="선반 아랫면을 바닥에 놓아 판과 굴대가 위로 서게 뽑아요. 판 구멍은 위가 뾰족한 눈물 모양이라 서포트 없음"),
    dict(file="037-upper.stl", label="위 받침(팔 + 뒤판에 붙는 판, 한 몸)", count=1, make=upper_print,
         pose="팔 윗면을 바닥에 놓아(뒤집어) 판이 위로 서게 뽑아요. 서포트 없음"),
    dict(file="037-crank.stl", label="손잡이 + 굴대(한 몸)", count=1, make=crank_print,
         pose="손잡이 윗면을 바닥에 놓고 굴대가 위로 서게 뽑아요. 서포트 없음"),
]
SKEWERS = [
    dict(len=SK_PLATE, count=2, use="아래 받침 고정(뒤판에서 판까지 꽂고, 앞으로 3 mm 나와요)", at=list(LO_HOLES)),
    dict(len=SK_PLATE, count=2, use="위 받침 고정(뒤판에서 판까지 꽂고, 앞으로 3 mm 나와요)", at=list(UP_HOLES)),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 끝 구멍에 위에서 꽂음)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []

_RMIN, _RMAX = min(RT), max(RT)
GUIDE = dict(
    principle="두 원뿔이 마주 보고 서 있어요. 왼쪽 원뿔은 위가 넓고, 오른쪽 원뿔은 아래가 넓어서 두 원뿔 사이 틈이 위아래로 똑같아요. "
              f"오른쪽 원뿔에는 돌기(스터드) {NS}개가 높이를 바꿔 가며 나선처럼 박혀 있고(왼쪽은 돌리는 쪽이라 구동, 오른쪽은 끌려 도는 쪽이라 피동이라고 해요), 왼쪽 원뿔에는 돌기가 하나씩 들어가는 홈이 파여 있어요. "
              f"왼쪽을 일정하게 돌리면 돌기가 하나씩 차례로 홈에 물려 오른쪽이 따라 돌아요. 아래쪽 돌기가 물릴 때는 왼쪽이 가늘고 오른쪽이 굵은 곳이라 오른쪽이 천천히(왼쪽의 {_RMIN:.2f}배), "
              f"위쪽 돌기가 물릴 때는 빨리({_RMAX:.2f}배) 돌아요. 그래서 일정한 회전이 빨라졌다 느려졌다 하는 회전으로 바뀌어요. "
              "그래도 왼쪽이 한 바퀴 돌면 오른쪽도 꼭 한 바퀴 돌아요.",
    steps=[
        f"꼬치를 잘라요: {SK_PLATE} mm 4개, {KNOB_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
        f"아래 받침의 판을 뒤판 앞면에 대고 판 구멍을 {LO_HOLES[0]}·{LO_HOLES[1]} 에 맞춰요. {SK_PLATE} mm 꼬치 2개를 뒤에서 밀어 판을 지나 3 mm 나오게 해요.",
        "오른쪽 돌기 원뿔(아래가 넓은 것)과 왼쪽 홈 원뿔(위가 넓은 것)을 돌기가 홈에 들어가게 맞물려 두 손으로 함께 들어요. "
        "그대로 똑바로 내려 두 원뿔의 바닥 구멍을 아래 받침의 굴대 두 개에 끼워요. 오른쪽 원뿔이 오른쪽 굴대에 끼어요.",
        f"위 받침의 오른쪽 팔 구멍을 오른쪽 원뿔 꼭대기 굴대에 끼우며 내려놓고, 판 구멍을 {UP_HOLES[0]}·{UP_HOLES[1]} 에 맞춰 {SK_PLATE} mm 꼬치 2개를 뒤에서 밀어 넣어요.",
        "손잡이 굴대를 위에서 왼쪽 팔 구멍으로 꽂아, 굴대 끝의 평평한 두 면을 왼쪽 원뿔 꼭대기 구멍에 맞춰 끝까지 밀어 넣어요.",
        f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 위에서 바닥까지 꽂아 손잡이로 써요. 오른쪽 원뿔 꼭대기에 펜으로 금을 하나 그어 두면 빠르기가 잘 보여요.",
        "손잡이를 위에서 보아 반시계 방향으로 같은 빠르기로 돌려요. 오른쪽 원뿔은 시계 방향으로, 빨라졌다 느려졌다 하며 돌아요.",
    ],
    ask=[
        "오른쪽 원뿔이 가장 빨리 돌 때 물려 있는 돌기는 높은 곳에 있을까요, 낮은 곳에 있을까요? 왜 그럴까요?",
        f"왼쪽을 한 바퀴 돌리면 오른쪽은 몇 바퀴 돌까요? 돌기 {NS}개의 속도 비를 모두 더하면 얼마가 될까요?",
    ],
    simplify=[
        f"3D 모델은 돌기·홈이 18개예요. 3D 모델 크기 그대로 뽑으면 돌기 지름이 1.6 mm, 홈 사이 살이 1 mm 남짓이라 부러지기 쉬워요. "
        f"그래서 돌기를 {NS}개로 줄이고 지름 {STUD_D:g} mm 로 굵게 했고, 전체를 3D 모델보다 1.2배 크게 했어요. "
        f"축 사이 {D:.1f} mm, 원뿔 높이 {H:g} mm 예요. 돌기 8개가 오르고 4개가 내려오는 닫힌 나선(모델은 12개 오르고 6개 내려옴)과 속도 비를 정하는 식은 모델과 같아요.",
        "3D 모델의 왼쪽 원뿔은 위아래로 곧게 난 홈 18줄이에요. 출력판은 돌기마다 그 돌기를 왼쪽 원뿔에 대고 3D 모델과 똑같이 함께 돌린 자취로 홈을 팠어요(틈 0.25 mm). "
        "그래서 홈이 돌기 높이에만 짧게 파여 있고, 돌기와 홈이 어느 각도에서도 겹치지 않으면서 늘 물려 있어요.",
        "돌기 아래에는 45° 받침 살이 붙어 있어요(서포트 없이 뽑으려고). 왼쪽 홈도 이 받침이 지나갈 자리까지 조금 더 파여 있어요.",
        f"3D 모델의 쇠 기둥·뒤판 막대 대신 뒤판에 꼬치로 붙인 아래 받침(굴대 2개)과 위 받침(구멍 2개)이 두 축을 정확히 {D:.2f} mm 떨어뜨려 잡아요. "
        f"축은 꼬치가 아니라 한 몸 굴대(지름 {PIN_D:g} mm, 구멍과 한쪽 0.2 mm 틈)예요. 두 축은 뒤판 앞면에서 {ZC:g} mm 앞에 있어요(3D 모델을 1.2배 하면 36 mm, 원뿔이 받침 판에 닿지 않게 1 mm 더 앞으로).",
        "3D 모델에는 손잡이가 없어요. 왼쪽 원뿔 꼭대기에 손잡이를 끼워 위 받침 위에서 돌려요. 두 원뿔은 속을 비워(벽 2.5 mm 이상) 가볍게 했어요.",
    ],
    note="다섯 부품 모두 서포트(출력할 때 허공을 받쳐 주는 가는 기둥) 없이 위 자세로 뽑아요. 돌기와 홈이 작으니 층 높이 0.16~0.2 mm, 벽(바깥 테두리) 3겹 이상을 권해요. "
         "원뿔 속은 비어 있어요(속 채움 설정을 따로 넣지 않아도 돼요). 굴대가 구멍에 빡빡하면 구멍을 줄로 살짝 다듬어요. "
         "돌기 끝이 거칠면 사포로 다듬어야 홈에 부드럽게 들어가요.",
)


# ═════════════════ 맞물림 계산(왼쪽 자기 좌표) ═════════════════
def studs_in_left(th, extra=0.0):
    return pose_left(studs_local(), th, extra)


def mesh_vol(th, extra=0.0):
    return vol(left_local() ^ studs_in_left(th, extra))


def free_range(th, lim=8.0, it=10):
    """왼쪽을 th 에 잡고 오른쪽만 양쪽으로 돌려 볼 때 겹치지 않는 범위(도, 반시계 +)"""
    if mesh_vol(th) > 1e-4:
        return None
    out = []
    for sg in (1, -1):
        lo, hi = 0.0, lim
        if mesh_vol(th, sg * hi) < 1e-4:
            out.append(sg * lim)
            continue
        for _ in range(it):
            mid = (lo + hi) / 2
            if mesh_vol(th, sg * mid) < 1e-4:
                lo = mid
            else:
                hi = mid
        out.append(sg * lo)
    return out[1], out[0]


def _overhang(m, lim=0.72):
    tm = K.to_mesh(m)
    n = tm.face_normals
    a = tm.area_faces
    zc = tm.triangles_center[:, 2]
    bad = (n[:, 2] < -lim) & (zc > 0.05)
    return float(a[bad].sum()), (float(zc[bad].max()) if bad.any() else 0.0)


_NM = {"left": "왼쪽 원뿔", "right": "오른쪽 원뿔", "crank": "손잡이", "knob": "손잡이 꼬치", "board": "뒤판", "base": "바닥판",
       "lower": "아래 받침", "upper": "위 받침", "left-cone": "왼쪽 원뿔", "right-cone": "오른쪽 원뿔"}
_NM.update({"sk" + h: h + " 꼬치" for h in LO_HOLES + UP_HOLES})


def _drop(moving, still, top, n=24):
    """moving 입체들을 top mm 위에서 제자리까지 똑바로 내릴 때 still 과 겹친 가장 큰 부피"""
    worst, where = 0.0, ""
    for k in range(n + 1):
        dy = top * (1 - k / n)
        for a, m in moving.items():
            mm = m.translate((0.0, dy, 0.0))
            for b, sm in still.items():
                v = vol(mm ^ sm)
                if v > worst:
                    worst, where = v, f"{_NM[a]}와 {_NM[b]}, {dy:.1f} mm 위에서"
    return worst, where


def check():
    rows = []
    # 1. 축 자리
    holes_ok = all(K.name_of(*K.hole(h)) == h for h in LO_HOLES + UP_HOLES)
    lo, up = lower_asm(), upper_asm()
    sec_lo = K.D.man_slice(tf(lo, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, Y0 + PIN_H / 2]]), 0.0)   # 굴대 가운데 높이 (x, z)
    pins = [p for p in K.D.polys(sec_lo) if abs(p.area - math.pi * (PIN_D / 2) ** 2) < 2.0 and abs(p.centroid.y - ZC) < 1.0]
    pc = sorted((p.centroid.x, p.centroid.y) for p in pins)
    sec_up = K.D.man_slice(tf(up, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, (AR_Y0 + AR_Y1) / 2]]), 0.0)
    bores = sorted(((Polygon(r).centroid.x, Polygon(r).centroid.y), Polygon(r).area) for p in K.D.polys(sec_up) for r in p.interiors if Polygon(r).area < 40)
    ok1 = holes_ok and len(pc) == 2 and len(bores) == 2
    if ok1:
        dpin = pc[1][0] - pc[0][0]
        dbore = bores[1][0][0] - bores[0][0][0]
        dz = max(abs(pc[0][1] - ZC), abs(pc[1][1] - ZC), abs(bores[0][0][1] - ZC), abs(bores[1][0][1] - ZC))
        dx = max(abs(pc[0][0] - XL), abs(pc[1][0] - XR), abs(bores[0][0][0] - XL), abs(bores[1][0][0] - XR))
        ok1 = abs(dpin - D) < 0.05 and abs(dbore - D) < 0.05 and dz < 0.05 and dx < 0.05
        txt1 = (f"아래 굴대 사이 {dpin:.2f}, 위 팔 구멍 사이 {dbore:.2f} mm(설계 {D:.2f}). 위아래가 한 수직선 위(어긋남 좌우 {dx:.3f}, 앞뒤 {dz:.3f} mm). "
                f"받침 고정 꼬치 {'·'.join(LO_HOLES)}(아래), {'·'.join(UP_HOLES)}(위) 모두 뒤판 구멍")
    else:
        txt1 = f"굴대 {len(pc)}개, 구멍 {len(bores)}개를 찾음"
    rows.append(K.row("두 축 자리: 받침의 굴대·팔 구멍을 잘라 잼", ok1, txt1))
    # 2. 속도 비(설계)
    seq = ", ".join(f"{r:.2f}" for r in RT)
    tot = sum(RT)
    rows.append(K.row("속도 비(돌기 높이에서 두 원뿔 피치 반지름의 비; 피치 반지름 = 두 원뿔이 맞닿아 구르는 원의 반지름, 두 반지름의 합은 늘 축 사이 거리)", abs(tot - ZF) < 1e-6 and _RMIN < 0.7 and _RMAX > 1.4 and all(abs(pL(y) + pR(y) - D) < 1e-9 for y in YS),
                      f"돌기 번호는 나선을 따라 아래에서부터 센 차례예요. 1번 돌기 높이 {YS[0]:.1f} mm 에서 가장 높은 {max(YS):.1f} mm 까지 올라갔다가 {NS}번 {YS[-1]:.1f} mm 로 내려와요. 1번부터 차례로 속도 비(오른쪽 빠르기 ÷ 왼쪽 빠르기)는 {seq}. "
                      f"가장 느림 {_RMIN:.2f}, 가장 빠름 {_RMAX:.2f}(빠르기 {_RMAX / _RMIN:.1f}배 차이). 모두 더하면 {tot:.4f} 로 홈 수 {ZF}개와 같아서, 왼쪽 한 바퀴에 오른쪽도 꼭 한 바퀴"))
    # 3. 한 바퀴 내내 겹침 없음(0.5° 마다 720 자세)
    worst, gmin = 0.0, 9e9
    for k in range(720):
        th = 0.5 * k
        worst = max(worst, mesh_vol(th))
    for k in range(0, 720, 10):
        gmin = min(gmin, left_local().min_gap(studs_in_left(0.5 * k), 2.0))
    rows.append(K.row("한 바퀴(0.5° 마다 720곳에서 확인) 돌기와 홈이 겹치지 않음", worst < 1e-4 and gmin > 0.1,
                      f"겹친 부피 최대 {worst:.5f} mm³, 돌기와 홈 사이 가장 가까운 틈 {gmin:.2f} mm(72곳에서 확인)"))
    # 4. 늘 물려 있음 + 실제 속도 비(왼쪽을 잡고 오른쪽만 돌려 본 노는 범위의 가운데로)
    plays, act, bad = [], [], 0
    for i in range(NS):
        ths = [DELTA * i + DELTA * f for f in (0.02, 0.25, 0.5, 0.75)]
        frs = [free_range(t) for t in ths]
        if any(f is None for f in frs):
            bad += 1
            continue
        plays += [f[1] - f[0] for f in frs]
        m1 = S(ths[1]) - (frs[1][0] + frs[1][1]) / 2
        m3 = S(ths[3]) - (frs[3][0] + frs[3][1]) / 2
        act.append((m3 - m1) / (ths[3] - ths[1]))
    ok4 = bad == 0 and max(plays) < 6.0 and min(plays) > 0.2
    err = max(abs(a - r) for a, r in zip(act, RT)) if bad == 0 else 9
    rows.append(K.row("늘 물려 있음(왼쪽을 잡고 오른쪽만 돌려 본 노는 각, 12구간에서 구간마다 4곳씩 확인)", ok4,
                      f"노는 각 {min(plays):.2f}~{max(plays):.2f}°(구간이 바뀌는 곳 포함). 0 이 아니라서 걸리지 않고, 작아서 늘 어느 돌기가 홈에 물려 있어요" if ok4 else f"물리지 않거나 겹친 구간 {bad}개, 노는 각 {plays and max(plays)}"))
    rows.append(K.row("실제 속도 비(물린 모양으로 잼) = 설계 속도 비", bad == 0 and err < 0.03,
                      "구간마다 " + ", ".join(f"{a:.2f}" for a in act) + f" (설계와 차이 최대 {err:.3f}). 처음 {act[0]:.2f}, 가장 빠를 때 {max(act):.2f}, 끝 {act[-1]:.2f}" if bad == 0 else "잴 수 없음"))
    # 5. 부품 겹침(손잡이 12 자세)
    Sx = statics()
    worst, where = 0.0, ""
    for k in range(12):
        th = 30.0 * k + 7.0
        mv = movers(th)
        names = list(mv)
        for a_i, a in enumerate(names):
            for b in names[a_i + 1:]:
                v = vol(mv[a] ^ mv[b])
                if v > worst:
                    worst, where = v, f"{_NM[a]}와 {_NM[b]}, {th:g}°"
            for nm, s in Sx.items():
                v = vol(mv[a] ^ s)
                if v > worst:
                    worst, where = v, f"{_NM[a]}와 {_NM[nm]}, {th:g}°"
    rows.append(K.row("부품 겹침 0 (손잡이를 12가지 각도로 돌리며, 원뿔·손잡이·받침·꼬치·뒤판·바닥판)", worst < 1e-3, f"가장 큰 겹침 {worst:.4f} mm³ {where}".rstrip()))
    # 5-2. 조립 길(단계 순서대로 똑바로 내려 끼움)
    th = TH0
    base_st = {k: v for k, v in Sx.items() if k not in ("upper",) + tuple("sk" + h for h in UP_HOLES)}
    cones = dict(left=left_asm(th), right=right_asm(th))
    drop_top = PIN_H + 1.0
    w_c, at_c = _drop(cones, base_st, drop_top)
    w_alone, _ = _drop(dict(right=cones["right"]), dict(left=cones["left"]), drop_top)
    w_up, at_up = _drop(dict(upper=Sx["upper"]), dict(base_st, **cones), STUB_TOP - AR_Y0 + 1.0)
    w_cr, at_cr = _drop(dict(crank=crank_asm(th)), dict(Sx, **cones), CR_Y0 - SHAFT_Y0 + 1.0)
    worst_p = max(w_c, w_up, w_cr)
    rows.append(K.row("조립 길: 맞물린 두 원뿔을 함께 내려 굴대에 끼우고, 위 받침·손잡이를 위에서 내려 끼울 때 아무것도 안 닿음",
                      worst_p < 1e-3 and w_alone > 1.0,
                      f"두 원뿔을 함께 {drop_top:g} mm 위에서 내림: 겹침 {w_c:.4f} mm³, 위 받침 {STUB_TOP - AR_Y0 + 1.0:g} mm: {w_up:.4f}, "
                      f"손잡이 {CR_Y0 - SHAFT_Y0 + 1.0:g} mm: {w_cr:.4f} mm³. 오른쪽 원뿔만 따로 내리면 돌기가 왼쪽 원뿔에 걸려요(겹침 {w_alone:.0f} mm³). 그래서 꼭 함께 내려요"))
    # 6. 틈
    mv0 = movers(7.0)
    body_gap = min(D - left_rim(h) - r_body(h) for h in np.linspace(0, H, 50))
    g_lr = mv0["left"].min_gap(place(right_body_local(), XR, -S(7.0)), 3.0)
    up02 = lambda m: m.translate((0.0, 0.2, 0.0))   # noqa: E731  원뿔을 0.2 mm 들어 봄: 돋을 윗면에만 얹혀 있으면 틈이 0.2
    g_lo = min(up02(mv0["left"]).min_gap(Sx["lower"], 3.0), up02(mv0["right"]).min_gap(Sx["lower"], 3.0))
    g_up = min(mv0["left"].min_gap(Sx["upper"], 3.0), mv0["right"].min_gap(Sx["upper"], 3.0))
    g_lplate = mv0["right"].min_gap(bx(*LO_PLATE[:2], LO_PLATE[2], LO_PLATE[3], 0.0, PL_T), 9.0)
    g_board = mv0["left"].min_gap(Sx["board"], 12.0)
    rows.append(K.row("움직이는 부품 사이 틈", body_gap >= C_BODY - 1e-9 and g_lr > 0.5 and g_lo > 0.19 and g_up > 0.19 and g_lplate >= 2.0 and g_board >= 2.0,
                      f"왼쪽 테두리와 오른쪽 몸통 사이 {body_gap:.2f} mm(재어 보면 {g_lr:.2f}). 원뿔을 0.2 mm 들면 아래 받침과 {g_lo:.2f} mm(굴대 밑동의 둥근 받침 윗면에만 얹히고 굴대와는 한쪽 0.2 mm 틈), "
                      f"원뿔과 위 받침 {g_up:.2f} mm(굴대 구멍 틈, 꼭대기와 팔은 {GAP_TOP:g} mm). 오른쪽 넓은 바닥과 아래 판 {g_lplate:.1f} mm, 왼쪽 넓은 위와 뒤판 {g_board:.1f} mm"))
    # 7. 손잡이
    tops = [Sx["upper"].bounding_box()[4], mv0["left"].bounding_box()[4], mv0["right"].bounding_box()[4]]
    knob_tip_z = ZC + KNOB_R + K.SKEWER_D / 2
    reach_back = ZC - KNOB_R - PAD_R
    rows.append(K.row("손잡이(축에서 18 mm 이상, 맨 위에서 손이 닿음, 꼬치 끝 60 mm 이내)", KNOB_R >= 18.0 and CR_Y0 >= max(tops) - 1e-6 and knob_tip_z <= 60.0 and reach_back > 2,
                      f"손잡이 꼬치 구멍이 축에서 {KNOB_R:g} mm. 손잡이는 다른 모든 부품보다 위(아랫면 높이 {CR_Y0:g}, 위 받침 윗면 {max(tops):.1f})에서 돌아 아무것도 안 닿아요. "
                      f"앞으로 가장 나왔을 때 꼬치가 뒤판 앞면에서 {knob_tip_z:.1f} mm, 뒤로 가장 갔을 때 손잡이 끝이 뒤판에서 {reach_back:g} mm"))
    # 8. 꼬치
    sk_front = SK_PLATE - K.BOARD_T
    clear_sk = min(min(mv0["left"].min_gap(Sx["sk" + h], 5.0), mv0["right"].min_gap(Sx["sk" + h], 5.0)) for h in LO_HOLES + UP_HOLES)
    rows.append(K.row("꼬치 길이(5 mm 단위)·외팔", all(s["len"] % 5 == 0 for s in SKEWERS) and sk_front <= 40 and sk_front - PL_T >= 1.0 and clear_sk > 2.0,
                      f"받침 꼬치 {SK_PLATE} mm: 뒤판 앞으로 {sk_front:g} mm(판 {PL_T:g} mm 를 지나 {sk_front - PL_T:g} mm 나옴), 원뿔과 {clear_sk:.1f} mm 떨어짐. "
                      f"손잡이 꼬치 {KNOB_LEN} mm(구멍 속 {PAD_H - KNOB_FLOOR:g} mm). 원뿔 축은 꼬치가 아니라 한 몸 굴대"))
    # 9. 위아래 쌓기
    a_shaft = CR_Y0 - SHAFT_Y0
    stack_ok = (abs(SH_Y1 + BOSS_T - Y0) < 1e-9 and abs(AR_Y0 - Y_TOP - GAP_TOP) < 1e-9 and SOCK_DEPTH - PIN_H >= 0.5
                and STUB_TOP < AR_Y1 and STUB_TOP - AR_Y0 >= 5 and KEY_TOP < AR_Y0 and Y_TOP - KEY_DEPTH < SHAFT_Y0)
    rows.append(K.row("위아래 쌓기", stack_ok,
                      f"높이(mm): 선반(아래 받침의 수평 부분) {SH_Y0:g}~{SH_Y1:g}, 굴대 밑동의 둥근 받침은 {Y0:g} 까지, 원뿔 {Y0:g}~{Y_TOP:g}(바닥 구멍 깊이 {SOCK_DEPTH:g} 가 굴대 높이 {PIN_H:g} 보다 깊음), 틈 {GAP_TOP:g}, 위 팔 {AR_Y0:g}~{AR_Y1:g}, 손잡이 {CR_Y0:g}~{CR_Y1:g}. "
                      f"오른쪽 위 굴대 끝은 {STUB_TOP:g}(팔 속 {STUB_TOP - AR_Y0:g} mm). 손잡이 굴대는 {a_shaft:g} mm 길이로 끝이 {SHAFT_Y0:g}(두 면 구멍 바닥 {Y_TOP - KEY_DEPTH:g} 에서 0.5 mm 떠 있음), 두 면 깎은 부분은 팔 아래 {KEY_TOP:g} 까지"))
    # 10. 살 두께
    walls = {}
    for h in list(np.linspace(14, 70, 29)) + YS:
        sec = K.D.man_slice(left_local(), float(h))
        walls[f"왼쪽 원뿔 높이 {h:.0f} 얇은 곳"] = K.D.thin_area(sec, 2.0)
    ltw = max(walls.values())
    wl = {}
    for h in list(np.linspace(14, 70, 15)) + YS:
        mw = K.min_wall(K.D.man_slice(left_local(), float(h)))
        if mw is not None:
            wl[f"왼쪽 원뿔 높이 {h:.0f}"] = mw
        mw = K.min_wall(K.D.man_slice(right_local(), float(h)))
        if mw is not None:
            wl[f"오른쪽 원뿔 높이 {h:.0f}"] = mw
    wl.update({"아래 판 구멍 옆": min(LO_PLATE[1] - K.hole(LO_HOLES[1])[0], K.hole(LO_HOLES[0])[0] - LO_PLATE[0]) - K.FIT_D / 2,
               "아래 판 구멍 위": LO_PLATE[3] - K.hole(LO_HOLES[0])[1] - K.FIT_D / 2 * math.sqrt(2),
               "위 판 구멍 옆": min(UP_PLATE[1] - K.hole(UP_HOLES[1])[0], K.hole(UP_HOLES[0])[0] - UP_PLATE[0]) - K.FIT_D / 2,
               "위 판 구멍 아래": K.hole(UP_HOLES[0])[1] - UP_PLATE[2] - K.FIT_D / 2 * math.sqrt(2),
               "팔 구멍 둘레": min(AR_X[1] - XR, XR - WIN_X[1], AR_Z1 - ZC) - BORE_D / 2, "선반 창 옆": min(WIN_Z[0], SH_Z1 - WIN_Z[1], XR - BOSS_R - WIN_X[1]),
               "손잡이 끝 둥근 부분": PAD_R - K.FIT_D / 2, "손잡이 허브": CR_HUB_R - PIN_D / 2, "원뿔 가운데 기둥": HUB_R - SOCK_D / 2})
    wmin = min(wl.values())
    wname = min(wl, key=wl.get)
    rows.append(K.row("살 두께 2 mm 이상(돌기 지름 3 mm 이상)", wmin >= K.MIN_WALL - 1e-9 and ltw < 0.5 and STUD_D >= 3.0,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 왼쪽 원뿔을 높이 {len(walls)}곳에서 잘라 2 mm 보다 얇은 곳 넓이 최대 {ltw:.2f} mm²(홈 사이 살이 2 mm 이상). 돌기 지름 {STUD_D:g} mm"))
    # 11. 서포트 없이 뽑음
    rep, ok_ov = [], True
    for p in PARTS:
        area, zmax = _overhang(p["make"]())
        rep.append(f"{_NM[p['file'][4:-4]]} {area:.0f} mm²")
        ok_ov &= area < 60.0
    rows.append(K.row("서포트 없이 뽑음(수평에서 45° 보다 눕어 아래를 보는 면은 구멍 천장 부분뿐)", ok_ov,
                      "뽑는 자세에서 그런 면 넓이: " + ", ".join(rep) + ". 돌기 아래·홈 천장·원뿔 속 지붕은 45°, 판 구멍은 눈물 모양"))
    # 12. 구멍·굴대
    rows.append(K.row("구멍 크기·굴대 여유", abs((SOCK_D - PIN_D) / 2 - 0.2) < 1e-9 and abs((BORE_D - STUB_D) / 2 - 0.2) < 1e-9 and 0.1 <= KEY_FIT <= 0.2,
                      f"원뿔 바닥 구멍 지름 {SOCK_D:g} 과 굴대 지름 {PIN_D:g}, 위 팔 구멍 지름 {BORE_D:g} 과 오른쪽 굴대·손잡이 굴대 지름 {STUB_D:g}(한쪽 0.2 mm 틈). "
                      f"받침 판·손잡이 꼬치 구멍 지름 {K.FIT_D}(꼬치 지름 {K.SKEWER_D}), 두 면 구멍 여유 {KEY_FIT:.2f} mm"))
    # 13. 무대 안
    xs = [XL - KNOB_R - PAD_R, LO_PLATE[1]]
    rows.append(K.row("무대 안(바닥판 위, 뒤판 가로 안)", SH_Y0 > K.BASE_TOP + 20 and xs[0] > K.BOARD_X[0] and xs[1] < K.BOARD_X[1],
                      f"아래 받침 맨 아래 {SH_Y0:g} mm(바닥판 윗면 {K.BASE_TOP:g}), 가로 범위 {xs[0]:.1f}~{xs[1]:g} mm"))
    return rows


# ═════════════════ 그림 ═════════════════
TH0 = 225.0                      # 그림에 쓰는 왼쪽 각(위에서 보아 반시계): 손잡이가 왼쪽 앞, 돌기 8번이 두 축 사이 선에 옴


def _front(m):
    """앞에서 본 모습(x, y)"""
    return K.D.man_plan(m)


def _side(m):
    """왼쪽에서 본 모습(가로 = 앞뒤 z, 세로 = 높이 y)"""
    return K.D.man_project(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


def _plan_cut(m, y):
    """높이 y 에서 수평으로 자른 모습(가로 x, 세로 −z: 위쪽이 뒤판)"""
    return K.D.man_slice(tf(m, [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, -y]]), 0.0)


def _front_studs(theta):
    """앞쪽 반에 있는 돌기들(앞에서 보임) — 앞에서 본 모양 목록"""
    out = []
    for i in range(NS):
        a = math.radians(PHI[i] - S(theta))
        if -math.sin(a) > 0.15:          # 원뿔 자기 좌표 b < 0 = 앞쪽
            out.append((i, _front(place(stud_local(i), XR, -S(theta)))))
    return out


@lru_cache(None)
def _views():
    Sx = statics()
    mv = movers(TH0)
    fr = {k: _front(v) for k, v in list(Sx.items()) + list(mv.items()) if k not in ("board", "base")}
    sd = {k: _side(v) for k, v in list(Sx.items()) + list(mv.items()) if k not in ("board", "base")}
    return fr, sd


def _draw_front(f, fr, op=1.0, studs=True):
    f.printed(fr["lower"], 0.9 * op)
    f.printed(fr["upper"], 0.9 * op)
    f.printed(fr["right"], 0.95 * op)
    if studs:
        for _, g in _front_studs(TH0):
            f.path(g, "#b45309", "#7c2d12", 0.8, op)
    f.printed(fr["left"], 0.95 * op, "hp2")
    f.printed(fr["crank"], 0.95 * op)
    f.path(fr["knob"], "#d9b47a", "#6b4f2a", 0.9, op)


def _plan(m):
    """위에서 본 모습(가로 x, 세로 −z: 위쪽이 뒤판). 위아래로 뚫린 구멍은 비워요"""
    return K.D.man_plan(tf(m, [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]))


def draw_assembly():
    fr, sd = _views()
    f = K.Fig(1060, 810)
    f.text(20, 28, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 갈색 = 꼬치, 진한 갈색 = 오른쪽 원뿔 앞쪽에 보이는 돌기. 왼쪽은 앞에서 본 모습, 오른쪽 위는 돌기 높이에서 잘라 위에서 본 모습이에요.", "s", "start", px=True)
    # ── 앞에서 본 모습 ──
    f.at(322, 700, 3.0)
    f.text(322, 76, "앞에서 본 모습", "t", px=True)
    f.board(cols=("F", "P"), rows=(3, 15))
    _draw_front(f, fr)
    for h in LO_HOLES + UP_HOLES:
        x, y = K.hole(h)
        f.skewer_end(x, y, h, dy=-9.5 if h in UP_HOLES else 7.5)
    f.arc_arrow(XL, CR_Y1 + 18, 9, 200, 340)
    f.text(XL - 2, CR_Y1 + 31, "손잡이: 위에서 보아 반시계(일정하게)", "s", "middle")
    f.label(XL - 14, Y0 + 55, -64, 125, "왼쪽 홈 원뿔", "end", "s")
    f.label(-35, SH_Y0 + 10, -64, 45, "아래 받침(선반 + 굴대)", "end", "s")
    f.label(XR + 8, Y0 + 20, 64, 70, "오른쪽 돌기 원뿔", "start", "s")
    fs = _front_studs(TH0)
    c = fs[len(fs) // 2][1].centroid
    f.label(c.x, c.y, 64, 92, "돌기(나선으로 박힘)", "start", "s")
    f.label(XR + 14, AR_Y0 + 4, 64, 146, "위 받침(팔 + 판)", "start", "s")
    f.text(0, 20, "오른쪽 원뿔: 시계 방향으로, 빨라졌다 느려졌다 해요", "s", "middle")
    # ── 위에서 자른 모습 ──
    i0 = stud_of(TH0)
    yc = Y0 + YS[i0]
    f.at(810, 128, 3.0)
    f.text(810, 76, f"높이 {yc:.0f} mm(돌기 {i0 + 1}번 높이)에서 잘라 위에서 본 모습", "t", px=True)
    f.path(box(-72, -2, 72, 0), "#e8d3b0", "#9a7b4f", 1.0)
    f.text(-70, 3.5, "뒤판", "s", "start")
    mv = movers(TH0)
    f.printed(_plan_cut(mv["right"], yc), 0.95)
    f.printed(_plan_cut(mv["left"], yc), 0.95, "hp2")
    for xc in (XL, XR):
        f.raw(f'<circle cx="{f.xy(xc, -ZC)[0]:.1f}" cy="{f.xy(xc, -ZC)[1]:.1f}" r="2.5" fill="#1e293b"/>')
    f.line(XL, -ZC, XR, -ZC, "dim", extra=' stroke-dasharray="4 3" stroke="#2563eb"')
    f.path(circ(pL(YS[i0]), 128, XL, -ZC), "none", "#2563eb", 0.8, 1.0, dash="3 2")
    f.path(circ(pR(YS[i0]), 128, XR, -ZC), "none", "#2563eb", 0.8, 1.0, dash="3 2")
    f.label(XL + pL(YS[i0]) - 1, -ZC + 1, -4, -ZC - 36, f"물린 돌기 {i0 + 1}번", "middle", "s")
    f.arc_arrow(XL, -ZC, left_rim(YS[i0]) + 5, 130, 200)
    f.arc_arrow(XR, -ZC, pR(YS[i0]) + 6, 60, -10)
    f.text(XL - 30, -ZC - 30, "왼쪽(일정)", "s", "middle")
    f.text(XR + 24, -ZC - 30, "오른쪽", "s", "middle")
    f.text(0, -ZC - 46, f"파란 점선 = 두 원뿔이 맞닿아 구르는 원(피치 원: 왼쪽 반지름 {pL(YS[i0]):.1f}, 오른쪽 {pR(YS[i0]):.1f}, 합 {D:.1f})", "s", "middle")
    f.text(0, -ZC - 53, f"이 돌기가 물린 동안 속도 비 = 왼쪽 반지름 {pL(YS[i0]):.1f} 나누기 오른쪽 반지름 {pR(YS[i0]):.1f} = {RT[i0]:.2f}", "s", "middle")
    # ── 속도 비 막대 그림 ──
    gx, gy, gw, gh = 600, 486, 420, 160
    f.text(gx + gw / 2, gy - 34, "돌기마다 속도 비(왼쪽이 1일 때 오른쪽 빠르기) — 왼쪽 한 바퀴 동안", "t", px=True)
    f.raw(f'<line x1="{gx}" y1="{gy + gh}" x2="{gx + gw}" y2="{gy + gh}" stroke="#334155" stroke-width="1"/>')
    ym1 = gy + gh - gh / 1.8
    f.raw(f'<line x1="{gx}" y1="{ym1:.1f}" x2="{gx + gw}" y2="{ym1:.1f}" stroke="#94a3b8" stroke-dasharray="4 3"/>')
    f.raw(f'<text x="{gx - 6}" y="{ym1 + 4:.1f}" text-anchor="end" font-size="11" fill="#475569">1</text>')
    bw = gw / NS
    for i, r in enumerate(RT):
        h = gh * r / 1.8
        col = "#f59e0b" if i != i0 else "#dc2626"
        f.raw(f'<rect x="{gx + i * bw + 4:.1f}" y="{gy + gh - h:.1f}" width="{bw - 8:.1f}" height="{h:.1f}" fill="{col}" stroke="#b45309"/>')
        f.raw(f'<text x="{gx + i * bw + bw / 2:.1f}" y="{gy + gh - h - 4:.1f}" text-anchor="middle" font-size="10" fill="#334155">{r:.2f}</text>')
        f.raw(f'<text x="{gx + i * bw + bw / 2:.1f}" y="{gy + gh + 14:.1f}" text-anchor="middle" font-size="10.5" fill="#334155">{i + 1}</text>')
    f.raw(f'<text x="{gx + gw / 2:.1f}" y="{gy + gh + 32:.1f}" text-anchor="middle" font-size="11" fill="#475569">돌기 번호(1~{RISE * NS:.0f}번은 점점 높아지고, 그 뒤는 낮아져요) · 빨강 = 위 그림의 돌기</text>')
    lines = [f"꼬치: {SK_PLATE} mm 4개는 {'·'.join(LO_HOLES)}(아래 받침)와 {'·'.join(UP_HOLES)}(위 받침)에 꽂고, {KNOB_LEN} mm 1개는 손잡이예요. 멈춤 고리는 안 써요.",
             f"왼쪽이 1/{ZF} 바퀴 도는 동안 돌기 하나가 물려요. 낮은 돌기는 오른쪽을 느리게({_RMIN:.2f}배), 높은 돌기는 빠르게({_RMAX:.2f}배) 돌려요. "
             f"속도 비를 모두 더하면 {sum(RT):.0f} 이라서 왼쪽 한 바퀴에 오른쪽도 한 바퀴예요."]
    for i, ln in enumerate(lines):
        f.text(20, 750 + 22 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1000, 800)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 5개와 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    side = lambda m: K.D.man_project(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]))   # noqa: E731  뽑는 자세 옆모습(x, z)
    # ── 왼쪽 원뿔(뽑는 자세: 뒤집음) ──
    f.at(125, 340, 2.6)
    title(125, 66, "왼쪽 홈 원뿔 (뒤집어 뽑음, 1개)")
    f.printed(side(left_print()), 1.0, "hp2")
    f.dimension(-left_rim(H) + 0.6, -5, left_rim(H) - 0.6, -5, f"Ø{2 * left_rim(H):.1f}", off=(0, 15))
    f.dimension(left_rim(H) + 4, 0, left_rim(H) + 4, H, f"{H:g}", off=(16, 4))
    f.text(0, H + 4, f"좁은 끝 Ø{2 * left_rim(0):.1f}", "s")
    # 왼쪽 원뿔 잘라 본 모습(홈)
    hc = YS[1]
    f.at(330, 210, 3.0)
    title(330, 92, f"왼쪽 원뿔을 높이 {hc:.0f} 에서 잘라 위에서 본 모습")
    f.printed(K.D.man_slice(left_local(), hc), 1.0, "hp2")
    f.text(0, -26, "홈(돌기가 들어가는 자리) — 속은 비어 있어요", "s")
    f.text(0, -32, f"홈은 돌기 {NS}개의 높이마다 하나씩 파여 있어요", "s")
    # ── 오른쪽 원뿔 ──
    f.at(560, 340, 2.6)
    title(560, 66, f"오른쪽 돌기 원뿔 (돌기 {NS}개 + 위 굴대, 1개)")
    f.printed(side(right_print()))
    f.dimension(-r_body(0), -5, r_body(0), -5, f"Ø{2 * r_body(0):.1f}", off=(0, 15))
    f.dimension(r_body(0) + 6, 0, r_body(0) + 6, H, f"{H:g}", off=(16, 4))
    f.label(1, H + 5, 16, H + 12, f"위 굴대 Ø{STUB_D:g}", "start", "s")
    f.label(-r_body(YS[3]) - 2, YS[3], -38, YS[3] + 14, f"돌기 Ø{STUD_D:g}", "end", "s")
    f.text(0, -17, "돌기 아래는 45° 받침 살(서포트 없음)", "s")
    # ── 손잡이 ──
    f.at(820, 170, 3.0)
    title(860, 66, "손잡이 + 굴대 (윗면이 아래, 1개)")
    f.printed(K.D.man_plan(crank_local()))
    f.path(K.fit_hole(KNOB_R, 0), "#ffffff", "#9a3412", 1.0)
    f.dimension(0, -CR_ARM_W / 2 - 4, KNOB_R, -CR_ARM_W / 2 - 4, f"{KNOB_R:g}", off=(0, 14))
    f.at(830, 340, 3.0)
    f.printed(side(crank_print()))
    f.dimension(-10, 0, -10, CR_Y1 - SHAFT_Y0, f"{CR_Y1 - SHAFT_Y0:g}", off=(-18, 4))
    f.text(6, CR_Y1 - KEY_TOP + (KEY_TOP - SHAFT_Y0) / 2, f"두 면 깎은 끝 {KEY_TOP - SHAFT_Y0:g}", "s", "start")
    f.text(6, CR_H + 4, f"굴대 Ø{PIN_D:g}", "s", "start")
    # ── 아래 받침: 위에서 + 옆에서 ──
    f.at(210, 470, 2.6)
    title(270, 430, "아래 받침 — 위에서 본 모습(위쪽이 뒤판)과 옆모습, 1개")
    f.printed(_plan(lower_asm()))
    for xc in (XL, XR):
        f.path(circ(BOSS_R, 64, xc, -ZC), "none", "#9a3412", 0.9)
        f.path(circ(PIN_D / 2, 64, xc, -ZC), "#fdba74", "#9a3412", 1.0)
    f.dimension(XL, -SH_Z1 - 4, XR, -SH_Z1 - 4, f"굴대 사이 {D:.2f}", off=(0, 14))
    f.dimension(LO_PLATE[0], 4, LO_PLATE[1], 4, f"{LO_PLATE[1] - LO_PLATE[0]:g}", off=(0, -6))
    f.text(0, -SH_Z1 - 18, f"굴대 지름 {PIN_D:g}, 높이 {PIN_H:g}, 굴대 밑동의 둥근 받침 지름 {2 * BOSS_R:g}. 판 구멍 {'·'.join(LO_HOLES)}", "s")
    f.at(375, 560, 2.6)
    f.printed(affinity.translate(_side(lower_asm()), 0, -SH_Y0))
    f.text(SH_Z1 / 2, -8, "옆모습(왼쪽이 뒤판)", "s")
    f.dimension(SH_Z1 + 4, 0, SH_Z1 + 4, SH_T, f"{SH_T:g}", off=(12, 4))
    # ── 위 받침: 위에서 + 옆에서 ──
    f.at(680, 470, 2.6)
    title(760, 430, "위 받침 — 위에서 본 모습과 옆모습, 1개")
    f.printed(_plan(upper_asm()))
    f.dimension(XL, -AR_Z1 - 4, XR, -AR_Z1 - 4, f"팔 구멍 사이 {D:.2f}", off=(0, 14))
    f.text(8, -AR_Z1 - 18, f"팔 구멍 지름 {BORE_D:g} 2개(세로). 판 구멍 {'·'.join(UP_HOLES)}", "s")
    f.at(855, 560, 2.6)
    f.printed(affinity.translate(_side(upper_asm()), 0, -UP_PLATE[2]))
    f.text(AR_Z1 / 2, -8, "옆모습(왼쪽이 뒤판)", "s")
    # ── 표 ──
    y = 720
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_PLATE} mm 4개(받침 고정 {'·'.join(LO_HOLES + UP_HOLES)}), {KNOB_LEN} mm 1개(손잡이)",
             "멈춤 고리: 안 써요. 더 살 것: 없음.",
             "뽑을 부품: 왼쪽 원뿔·오른쪽 원뿔·아래 받침·위 받침·손잡이 각 1개. 모두 서포트(받침 기둥) 없이 뽑아요. 두 원뿔은 속이 비어 있어요."]
    for i, ln in enumerate(rows_):
        f.text(30, y + 20 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    fr, _ = _views()
    base = box(-60, 5.5, 60, K.BASE_TOP)
    lo, up, lc, rc, cr, kn = fr["lower"], fr["upper"], fr["left"], fr["right"], fr["crank"], fr["knob"]
    sk_lo, sk_up = list(LO_HOLES), list(UP_HOLES)
    st = [("뒤판", K.BOARD_T, "board"), ("받침 판", PL_T, "new"), ("앞으로 3", SK_PLATE - K.BOARD_T - PL_T, "gap")]
    steps = [
        dict(cap=f"아래 받침 판을 {LO_HOLES[0]}·{LO_HOLES[1]} 에 대고 {SK_PLATE} mm 꼬치 2개를 뒤에서 밀어 넣어요.",
             new=[lo], old=[base], sk=sk_lo, stack=st, stack_title=f"{LO_HOLES[0]} 꼬치 옆모습({SK_PLATE} mm)"),
        dict(cap="두 원뿔을 돌기가 홈에 들어가게 맞물려 함께 들고, 똑바로 내려 아래 받침의 굴대 두 개에 끼워요.",
             new=[rc, lc], old=[base, lo], sk_old=sk_lo, arrows=[(XL - 30, Y_TOP + 20, XL - 30, Y_TOP + 4), (XR + 30, Y_TOP + 20, XR + 30, Y_TOP + 4)]),
        dict(cap=f"위 받침 오른쪽 팔 구멍을 오른쪽 원뿔 굴대에 끼우고 {UP_HOLES[0]}·{UP_HOLES[1]} 에 꼬치 2개를 밀어 넣어요.",
             new=[up], old=[base, lo, rc, lc], sk=sk_up, sk_old=sk_lo),
        dict(cap="손잡이 굴대를 위에서 왼쪽 팔 구멍에 꽂아, 두 면을 왼쪽 원뿔 꼭대기 구멍에 맞춰 끝까지 넣어요.",
             new=[cr], old=[base, lo, rc, lc, up], sk_old=sk_lo + sk_up, arrows=[(XL - 16, CR_Y1 + 18, XL - 16, CR_Y1 + 4)]),
        dict(cap=f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 위에서 꽂아요.",
             new=[kn], old=[base, lo, rc, lc, up, cr], sk_old=sk_lo + sk_up),
        dict(cap="손잡이를 위에서 보아 반시계로 고르게 돌려요. 오른쪽 원뿔이 빨라졌다 느려졌다 하며 돌아요.",
             old=[base, lo, rc, lc, up, cr, kn], sk_old=sk_lo + sk_up, spin=[(XR + 6, Y0 + 40, 30, -30, 30)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("F", "P"), rows=(3, 15), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0) — 이 파일 입체 그대로."""
    th = TH0
    return dict(
        turn=0,
        view=dict(az=-32, el=26, zoom=1.6),
        steps=[
            dict(text=f"무대를 세워 둬요. 꼬치를 잘라요: {SK_PLATE} mm 4개, {KNOB_LEN} mm 1개. 두 원뿔이 세로로 서서 맞물려 돌아요.", add=[]),
            dict(text=f"아래 받침의 판을 뒤판 앞면에 대고 판 구멍을 {LO_HOLES[0]}·{LO_HOLES[1]} 에 맞춰요. {SK_PLATE} mm 꼬치 2개를 뒤에서 밀어 판을 지나 3 mm 나오게 해요.",
                 add=[dict(kind="print", file="037-lower.stl", solid=lower_asm())]
                 + [dict(kind="skewer", len=SK_PLATE, at=h, solid=plate_skewer(h)) for h in LO_HOLES]),
            dict(text="오른쪽 돌기 원뿔과 왼쪽 홈 원뿔을 돌기가 홈에 들어가게 맞물려 두 손으로 함께 들어요. 그대로 똑바로 내려 두 원뿔의 바닥 구멍을 아래 받침의 굴대 두 개에 끼워요.",
                 add=[dict(kind="print", file="037-right-cone.stl", solid=right_asm(th)),
                      dict(kind="print", file="037-left-cone.stl", solid=left_asm(th))]),
            dict(text=f"위 받침의 오른쪽 팔 구멍을 오른쪽 원뿔 꼭대기 굴대에 끼우며 내려놓고, 판 구멍을 {UP_HOLES[0]}·{UP_HOLES[1]} 에 맞춰 {SK_PLATE} mm 꼬치 2개를 뒤에서 밀어 넣어요.",
                 add=[dict(kind="print", file="037-upper.stl", solid=upper_asm())]
                 + [dict(kind="skewer", len=SK_PLATE, at=h, solid=plate_skewer(h)) for h in UP_HOLES]),
            dict(text="손잡이 굴대를 위에서 왼쪽 팔 구멍으로 꽂아요. 굴대 끝의 평평한 두 면을 왼쪽 원뿔 꼭대기 구멍에 맞춰 끝까지 밀어 넣어요.",
                 add=[dict(kind="print", file="037-crank.stl", solid=crank_asm(th))]),
            dict(text=f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 위에서 바닥까지 꽂아 손잡이로 써요.",
                 add=[dict(kind="skewer", len=KNOB_LEN, solid=knob_skewer(th))]),
            dict(text="손잡이를 위에서 보아 반시계로 고르게 돌려요. 오른쪽 원뿔이 시계 방향으로, 빨라졌다 느려졌다 하며 돌아요. 왼쪽 한 바퀴에 오른쪽도 한 바퀴예요.", add=[]),
        ])
