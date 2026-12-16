# 015 화이트 도르래 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m015.ts, 설계표 docs/mm507-sheets/015.md 를 참고.
# 한 몸 단차 블록 둘에 줄 한 가닥을 번갈아 감는다. 위 블록(제자리에서 돌기만, 홈 3개: 지름비 1·3·5)과 아래 블록(짐과 함께 올라가는 움직 블록, 홈 2개: 지름비 2·4).
# 아래 블록을 받치는 줄이 5가닥 → 힘 1/5, 대신 줄을 5배 길게 당긴다(3D 모델은 7가닥. 출력판 높이에 안 들어가 5가닥으로 줄임).
# 짐 = 걸이틀(두 다리 + 동전 상자) + 아래 블록 + 100원 동전 5개. 줄 끝은 걸이틀 뒷다리의 눈물 구멍에 매듭, 다른 끝은 당김 막대에 매듭.
#
# 좌표(mm): x 오른쪽 +, y 위 +, z = 뒤판 앞면에서 앞으로 잰 거리 d(앞면 = 0, 뒤판은 −6~0, 바닥판 윗면 y = 8).
# 이 파일의 조립 입체는 모두 이 좌표(steps3d 와 같음). 겹침 검사 때 바닥판 위치도 이 좌표로 둔다.
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 15
NAME = "화이트 도르래"
MODEL = "m015"

DEG = math.pi / 180

# ═════════════════ 치수 ═════════════════
U = 6.0                          # 줄 가닥 사이 반지름 차(모델 3.25 mm 의 약 1.85배: 가장 작은 홈 둘레에 꼬치 구멍을 낼 만큼 키움)
ROPE_D = 1.5                     # 끈 지름(면실 1.5 mm 안팎)
LW = 6.4                         # 단(홈 하나) 한 칸 두께
GW = 3.6                         # 홈 폭
DEPTH = 2.25                     # 홈 깊이(날 끝 − 홈 바닥)
R_UP = (1 * U, 3 * U, 5 * U)     # 위 블록 줄 가운데 반지름 6·18·30
R_LO = (2 * U, 4 * U)            # 아래 블록 12·24
STRANDS = 5                      # 아래 블록을 받치는 줄 가닥 수 = 2 × 아래 홈 수 + 1
HOLE_U = "K13"
XU, YU = K.hole(HOLE_U)          # (0, 140)
YL0 = 53.0                       # 아래 블록 축 높이(처음: 동전 상자가 바닥판 위에 놓임)
D_LIFT = 20.0                    # 짐을 올리는 높이
YE0 = 120.0                      # 처음 당김 막대 윗면 높이

N_RING4 = 2
Z_UB = 4.0 * N_RING4 + 0.5       # 위 블록 뒷면 8.5
ZA = Z_UB + LW / 2               # 위 블록 첫 단 가운데 11.7
Z_U = [ZA + LW * i for i in range(3)]
Z_L = [ZA + LW / 2 + LW * i for i in range(2)]
LOW_Z0, LOW_Z1 = ZA, ZA + 2 * LW           # 아래 블록 11.7 ~ 24.5
Z_UF = Z_U[2] + LW / 2                     # 위 블록 앞면 27.7

R_HUB = K.TURN_D / 2 + 2.2       # 창 안쪽 둘레(허브) 반지름
SPOKE_W = 3.0
WALL = 2.0                       # 홈 바닥 아래 테 두께

# 걸이틀(아래 블록 축 가운데가 원점 x, y)
GAP = 1.0
LEG_T = 4.0
LEG_HW = 10.0                    # 다리 폭 절반
Z_BL0, Z_BL1 = LOW_Z0 - GAP - LEG_T, LOW_Z0 - GAP        # 뒷다리 6.7 ~ 10.7
Z_FL0, Z_FL1 = LOW_Z1 + GAP, LOW_Z1 + GAP + LEG_T        # 앞다리 25.5 ~ 29.5
EAR_Y, EAR_R = 14.5, 1.6         # 줄 매는 구멍(뒷다리)
LEG_Y0 = -31.0
LEG_TOP_B = 19.0                 # 뒷다리 윗끝
LEG_TOP_F = 9.0                  # 앞다리 윗끝
ZCH = (LOW_Z0 + LOW_Z1) / 2      # 걸이틀 가운데 z 18.1
BX_HW = 15.5                     # 동전 상자 반폭(x·z)
BX_Y0, BX_Y1 = -44.5, -28.5      # 상자 바닥·윗면
CAV_R = 13.0                     # 동전 칸 반지름(안지름 26)
CAV_Y0, CAV_Y1 = -42.5, -30.5
SLOT_Y0 = -33.5                  # 동전 넣는 틈 높이 3 mm (바닥 쪽이 위쪽 동전 윗면보다 높게)
SLOT_HW = 12.8
WIN_HW = 4.0                     # 상자 앞벽의 가는 창(반폭): 동전 쌓인 모습이 보이고, 동전(지름 24)은 못 나가요
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42
N_COIN = 5

# 당김 막대(손잡이)
GRIP_X = XU - R_UP[2]            # 줄이 내려오는 x = −30
GRIP_W = 7.0
GRIP_L = 28.0
GRIP_H = 8.0
GRIP_HOLE = 3.0
Z_FREE = Z_U[2]                  # 자유 가닥 z 24.5
Z_TIE = Z_BL1 + ROPE_D / 2       # 줄이 뒷다리 앞면으로 나오는 자리(10.7 + 0.75)

SK_U = 40                        # 위 블록 축 꼬치
SK_L = 25                        # 아래 블록 축 꼬치
Z_UR2 = Z_UF + 0.5               # 위 축 앞 고리 뒷면 28.2
Z_LR2 = Z_FL1                    # 아래 축 앞 고리 뒷면 29.5
BASE_Z = (-33.0, 63.0)           # 바닥판 앞뒤 범위(이 좌표)


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def disc(x, y, r, n=128):
    return Point(x, y).buffer(r, n)


def teardrop(cx, cy, r):
    """위(+y)가 뾰족한 눈물 모양 구멍(옆으로 뚫는 구멍을 받침 없이 뽑게)"""
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def prism_xz(g, y0, y1):
    """평면 (x, z) 모양을 y0 ~ y1 로 민 입체(조립 좌표)"""
    return K.prism(g, 0.0, y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def to_bed(m, flip=False):
    """조립 입체 → 뽑는 자세. flip: 앞뒤를 뒤집어(앞면이 바닥) 큰 단부터 쌓이게. 아니면 높이(y)가 위로 서게 눕힘"""
    m = m.rotate((180, 0, 0)) if flip else m.rotate((90, 0, 0))
    b = m.bounding_box()
    return m.translate((0, 0, -b[2]))


def rb_ro(r):
    return r - ROPE_D / 2, r + (DEPTH - ROPE_D / 2)


# ═════════════════ 단차 블록 ═════════════════
def _spokes():
    return unary_union([affinity.rotate(box(0, -SPOKE_W / 2, 60, SPOKE_W / 2), a, (0, 0)) for a in (30, 90, 150, 210, 270, 330)])


def has_window(r):
    rb, _ = rb_ro(r)
    return rb - WALL - R_HUB >= 6.0


def void2d(r):
    rb, _ = rb_ro(r)
    return disc(0, 0, rb - WALL, 128).difference(disc(0, 0, R_HUB, 64)).difference(_spokes())


def lane_plan(r):
    """한 단을 앞에서 본 모양(구멍 포함)"""
    rb, ro = rb_ro(r)
    g = disc(0, 0, ro)
    if has_window(r):
        g = g.difference(void2d(r))
    return g.difference(K.turn_hole())


def profile_pts(radii, zcs):
    z0 = zcs[0] - LW / 2
    pts = [(0.0, z0)]
    for r, zc in zip(radii, zcs):
        rb, ro = rb_ro(r)
        a, b = zc - LW / 2, zc + LW / 2
        g0, g1 = zc - GW / 2, zc + GW / 2
        pts += [(ro, a), (ro, g0), (rb, g0), (rb, g1), (ro, g1), (ro, b)]
    pts.append((0.0, zcs[-1] + LW / 2))
    return pts


@lru_cache(None)
def block_solid(which):
    """단차 블록(조립 좌표, 축 = z, 원점 = 축 가운데). 큰 단이 앞(z 큰 쪽)"""
    radii, zcs = (R_UP, Z_U) if which == "up" else (R_LO, Z_L)
    m = mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in profile_pts(radii, zcs)]]), 192)
    for j, (r, zc) in enumerate(zip(radii, zcs)):
        if not has_window(r):
            continue
        a = zc - LW / 2 - (0.5 if j == 0 else 0.0)
        b = zc + LW / 2 + (0.5 if j == len(radii) - 1 else 0.0)
        m = m - K.prism(void2d(r), a, b)
    z0, z1 = zcs[0] - LW / 2, zcs[-1] + LW / 2
    return m - K.prism(K.turn_hole(), z0 - 1, z1 + 1)


def block_asm(which, cx, cy, theta_deg=0.0):
    return block_solid(which).rotate((0, 0, theta_deg)).translate((cx, cy, 0))


def up_print():
    return to_bed(block_solid("up"), flip=True)


def lo_print():
    return to_bed(block_solid("lo"), flip=True)


# ═════════════════ 걸이틀(두 다리 + 동전 상자) ═════════════════
def leg_plan(back):
    top = LEG_TOP_B if back else LEG_TOP_F
    g = box(-LEG_HW, LEG_Y0, LEG_HW, top).buffer(-2.0).buffer(2.0)
    g = g.difference(K.fit_hole())
    if back:
        g = g.difference(teardrop(XU + R_UP[0], EAR_Y, EAR_R))
    return g


@lru_cache(None)
def hanger_local():
    """아래 블록 축 가운데(x, y = 0) 기준 조립 좌표"""
    m = K.prism(leg_plan(True), Z_BL0, Z_BL1) + K.prism(leg_plan(False), Z_FL0, Z_FL1)
    m = m + bx(-BX_HW, BX_HW, BX_Y0, BX_Y1, ZCH - BX_HW, ZCH + BX_HW)
    m = m - prism_xz(Point(0, ZCH).buffer(CAV_R, 96), CAV_Y0, CAV_Y1)
    m = m - prism_xz(box(0, ZCH - SLOT_HW, BX_HW + 1, ZCH + SLOT_HW), SLOT_Y0, CAV_Y1)
    m = m - bx(-WIN_HW, WIN_HW, CAV_Y0, CAV_Y1, ZCH, ZCH + BX_HW + 1)
    return m


def hanger_asm(yl):
    return hanger_local().translate((XU, yl, 0))


def hanger_print():
    return to_bed(hanger_local())


# ═════════════════ 당김 막대 ═════════════════
def grip_plan():
    g = box(GRIP_X - GRIP_W / 2, Z_FREE - GRIP_L / 2, GRIP_X + GRIP_W / 2, Z_FREE + GRIP_L / 2).buffer(-3.0).buffer(3.0)
    return g.difference(Point(GRIP_X, Z_FREE).buffer(GRIP_HOLE / 2, 48))


def grip_asm(ytop):
    return prism_xz(grip_plan(), ytop - GRIP_H, ytop)


def grip_print():
    return to_bed(grip_asm(GRIP_H).translate((-GRIP_X, 0, -Z_FREE)))


# ═════════════════ 줄 ═════════════════
def circles(d):
    yl = YL0 + d
    return [(XU, YU, R_UP[0], Z_U[0]), (XU, yl, R_LO[0], Z_L[0]), (XU, YU, R_UP[1], Z_U[1]),
            (XU, yl, R_LO[1], Z_L[1]), (XU, YU, R_UP[2], Z_U[2])]


def rope_geom(d):
    """줄 한 가닥의 기하: 가닥·호 길이, 점 목록. 자유 가닥은 손잡이 위까지(길이 f 는 따로)"""
    C = circles(d)
    T = (XU + R_UP[0], YL0 + d + EAR_Y, Z_TIE)
    a_in, a_out = [0.0], []
    for k in range(4):
        x1, y1, r1, _ = C[k]
        x2, y2, r2, _ = C[k + 1]
        s = -1.0 if k % 2 == 0 else 1.0               # 위→아래는 왼쪽 가닥, 아래→위는 오른쪽 가닥
        ny = -(r2 - r1) / (y2 - y1)
        nx = s * math.sqrt(1.0 - ny * ny)
        a = (math.atan2(ny, nx) / DEG) % 360.0
        a_out.append(a)
        a_in.append(a)
    a_out.append(180.0)
    sweeps = [(a_out[k] - a_in[k]) % 360.0 for k in range(5)]
    seg = [math.dist(T[:2], (C[0][0] + C[0][2], C[0][1])) ]            # 첫 가닥(곧게 위로)
    seg_dz = [C[0][3] - T[2]]
    for k in range(4):
        p = (C[k][0] + C[k][2] * math.cos(a_out[k] * DEG), C[k][1] + C[k][2] * math.sin(a_out[k] * DEG))
        q = (C[k + 1][0] + C[k + 1][2] * math.cos(a_in[k + 1] * DEG), C[k + 1][1] + C[k + 1][2] * math.sin(a_in[k + 1] * DEG))
        seg.append(math.dist(p, q))
        seg_dz.append(C[k + 1][3] - C[k][3])
    slen = [math.hypot(a, b) for a, b in zip(seg, seg_dz)]
    alen = [C[k][2] * sweeps[k] * DEG for k in range(5)]
    return dict(C=C, T=T, a_in=a_in, a_out=a_out, sweeps=sweeps, slen=slen, alen=alen, rest=sum(slen) + sum(alen))


F0 = YU - YE0                                    # 처음 자유 가닥 길이(위 블록 가장 큰 홈 왼쪽 접점 ~ 당김 막대 윗면)
G0 = rope_geom(0.0)
L_TOTAL = G0["rest"] + F0                        # 줄 길이(매듭 빼고)


def free_len(d):
    return L_TOTAL - rope_geom(d)["rest"]


def handle_y(d):
    return YU - free_len(d)


def rope_pts(d, step=3.0, ext=True):
    """줄 가운데 선 점 목록(x, y, z). ext: 두 끝의 구멍 속 토막까지"""
    g = rope_geom(d)
    C, T = g["C"], g["T"]
    pts = []
    if ext:
        pts.append((T[0], T[1], Z_BL0 + 1.0))
    pts.append(T)
    for k in range(5):
        cx, cy, r, z = C[k]
        n = max(2, int(g["sweeps"][k] / step))
        for i in range(n + 1):
            a = (g["a_in"][k] + g["sweeps"][k] * i / n) * DEG
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a), z))
    y_end = handle_y(d)
    pts.append((GRIP_X, y_end, Z_FREE))
    if ext:
        pts.append((GRIP_X, y_end - GRIP_H - 1.0, Z_FREE))
    return pts


def rope_solid(d, rad=0.65, step=3.0, seg=10):
    pts = rope_pts(d, step)
    ball = lambda q: mf.Manifold.sphere(rad, seg).translate(q)
    caps = [mf.Manifold.batch_hull([ball(a), ball(b)]) for a, b in zip(pts, pts[1:])]
    return mf.Manifold.batch_boolean(caps, mf.OpType.Add)


def theta_deg(d):
    return d / U / DEG                           # 두 블록이 도는 각(반시계)


def block_angles(d):
    """줄 길이 보존으로 구한 각 홈 블록의 돌아간 각(도): 위 1·2·3째 홈, 아래 1·2째 홈"""
    g0, g1 = rope_geom(0.0), rope_geom(d)
    out = []
    s0 = s1 = 0.0
    for k in range(5):
        # 호 시작에서 줄 가운데 길이 좌표
        s0 += g0["slen"][k]
        s1 += g1["slen"][k]
        dth = (g1["a_in"][k] - g0["a_in"][k]) * DEG - (s1 - s0) / g1["C"][k][2]
        out.append(dth / DEG)
        s0 += g0["alen"][k]
        s1 += g1["alen"][k]
    return out


# ═════════════════ 그림에 쓰는 평면 모양 ═════════════════
def block_front(which, cx, cy, theta=0.0):
    radii = R_UP if which == "up" else R_LO
    return [affinity.translate(affinity.rotate(lane_plan(r), theta, origin=(0, 0)), cx, cy) for r in radii]


def hanger_front(yl):
    back = affinity.translate(leg_plan(True), XU, yl)
    front = affinity.translate(leg_plan(False), XU, yl)
    boxf = box(XU - BX_HW, yl + BX_Y0, XU + BX_HW, yl + BX_Y1).difference(box(XU - WIN_HW, yl + CAV_Y0, XU + WIN_HW, yl + CAV_Y1))
    return back, front, boxf


def coins_front(yl, n=N_COIN):
    y0 = yl + CAV_Y0
    return unary_union([box(XU - WIN_HW, y0 + i * COIN_T + 0.05, XU + WIN_HW, y0 + (i + 1) * COIN_T - 0.05) for i in range(n)])


def grip_front(ytop):
    return box(GRIP_X - GRIP_W / 2, ytop - GRIP_H, GRIP_X + GRIP_W / 2, ytop)


def rope_2d(d):
    return [(x, y) for x, y, _ in rope_pts(d, 3.0, ext=False)]


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="015-upper.stl", label="위 블록(고정, 홈 3개 한 몸)", count=1, make=up_print,
         pose="앞면(가장 큰 홈 쪽)을 바닥에 놓고 서서 뽑아요. 큰 단 위에 작은 단이 쌓여 받침이 필요 없어요. 홈 위로 날이 2.25 mm 튀어나온 곳은 받침 없이 뽑혀요"),
    dict(file="015-lower.stl", label="아래 블록(움직, 홈 2개 한 몸)", count=1, make=lo_print,
         pose="앞면(큰 홈 쪽)을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="015-hanger.stl", label="걸이틀(두 다리 + 동전 상자)", count=1, make=hanger_print,
         pose="동전 상자 바닥을 바닥에 놓고 두 다리가 위로 서게 뽑아요. 상자 천장은 26 mm 를 걸쳐 뽑혀요. 받침 없음(줄 구멍은 눈물 모양)"),
    dict(file="015-grip.stl", label="당김 막대", count=1, make=grip_print,
         pose="납작하게 눕혀 뽑아요. 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_U, count=1, use=f"위 블록 축(블록이 이 둘레를 돌아요. 뒤에 4 mm 고리 {N_RING4}개, 앞 끝에 2 mm 고리)", at=[HOLE_U]),
    dict(len=SK_L, count=1, use="아래 블록 축(걸이틀 두 다리의 구멍에 끼워요. 앞 끝에 2 mm 고리)", at=["걸이틀"]),
]
RINGS = {2: 2, 4: N_RING4}
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", "90 cm 1줄"),
       ("추: 100원 동전", f"{N_COIN}개")]

GUIDE = dict(
    principle="줄 한 가닥을 위 블록과 아래 블록(지름이 다른 홈이 여러 줄 파인 도르래 덩어리)의 홈에 번갈아 감았어요. 아래 블록과 짐을 받치는 줄이 5가닥이라, 짐을 드는 힘이 5분의 1로 줄어요. "
              "대신 줄을 5배 길게 당겨야 해요. 손으로 100 mm 당기면 짐은 20 mm 올라가요. 힘은 덜 들지만 일의 양(힘 × 거리)은 그대로예요. "
              "한 블록에 지름이 다른 홈이 있는 까닭: 줄이 감긴 자리마다 달리는 빠르기가 달라서(바깥 홈은 빨리, 안쪽 홈은 천천히) 한 몸으로 돌려도 줄이 딱 맞아요. "
              "위 블록은 제자리에서 돌기만 하는 고정 도르래, 아래 블록은 짐과 함께 올라가는 움직도르래예요.",
    steps=[
        f"꼬치를 {SK_U} mm 1개, {SK_L} mm 1개 잘라요. 자른 끝은 사포로 다듬어요. 100원 동전 {N_COIN}개와 90 cm 끈 1줄도 준비해요.",
        f"위 블록 축이에요. 뒤판 뒤에서 {HOLE_U} 구멍에 {SK_U} mm 꼬치를 끼워 끝이 뒤판 뒷면과 같게 해요. 4 mm 고리 {N_RING4}개를 뒤판 앞면까지 붙여 밀어 넣어요.",
        "위 블록을 큰 홈이 앞으로 오게 꼬치에 끼워요. 꼬치 끝에 2 mm 고리 1개를 밀어 넣어요. 블록과 고리 사이를 0.5 mm 띄워 블록이 잘 돌게 해요.",
        f"걸이틀의 두 다리 사이에 아래 블록을 큰 홈이 앞으로 오게 넣어요. {SK_L} mm 꼬치를 앞다리에서 뒷다리 구멍까지 끼우고, 앞 끝에 2 mm 고리 1개를 밀어 넣어요. 걸이틀 전체를 바닥판 위에 올려 놓아요.",
        f"동전 상자의 옆 틈(오른쪽)으로 100원 동전 {N_COIN}개를 한 개씩 눕혀 밀어 넣어요(동전이 짐이에요).",
        "끈 한 끝을 걸이틀 뒷다리 위쪽 구멍에 뒤에서 앞으로 꿰어 매듭지어요(매듭은 다리 뒤쪽). 끈을 이 순서로 감아요. "
        "위 블록 작은 홈 → 아래 블록 작은 홈 → 위 블록 가운데 홈 → 아래 블록 큰 홈 → 위 블록 큰 홈. "
        "끈이 위 블록 큰 홈 왼쪽으로 내려오게 해요. 그 끈 끝을 당김 막대 구멍에 아래로 꿰어요. "
        "막대 윗면이 뒤판 11번 줄 구멍(높이 120 mm)과 같은 높이에 오도록 끈을 팽팽하게 하고, 막대 아래에서 매듭지어요. 남는 끈은 잘라요.",
        "당김 막대를 천천히 100 mm 아래로 당겨 봐요. 두 블록이 같이 돌고 짐은 20 mm 올라가요. 놓으면 짐이 내려오며 막대가 올라가요. 줄이 홈에서 벗어나면 당김을 멈추고 다시 홈에 얹어요.",
    ],
    ask=[
        "당김 막대를 30 mm 당기면 짐은 몇 mm 올라갈까요? 짐을 손으로 직접 들 때와 도르래로 들 때, 손에 느껴지는 힘과 손이 움직인 거리를 비교해 봐요.",
        "줄이 5가닥이 아니라 3가닥이면 힘은 얼마나 줄고, 당기는 거리는 얼마나 늘까요? 줄 가닥이 많아질수록 더 쉬워지는데, 어떤 점이 불편해질까요?",
    ],
    simplify=[
        "원래 그림에는 줄이 7가닥(힘 1/7)이에요. 7가닥으로 만들면 위 블록 지름이 약 85 mm 가 되어 뒤판 높이(15칸)에 아래 블록과 짐까지 들어가지 않아요. 그래서 5가닥(힘 1/5)으로 줄였어요. 원리는 같아요.",
        "블록은 3D 모델보다 1.85배 커요. 모델 그대로 만들면 가장 작은 홈이 꼬치 굵기(5 mm)보다 작아 구멍을 낼 수 없어요. 홈 지름의 비(1 : 2 : 3 : 4 : 5)는 모델과 같아요.",
        "위 블록 축은 모델의 높이(127.5 mm)에서 구멍 K13(140 mm)으로 12.5 mm 올렸어요. 블록이 커져서 짐이 올라갈 자리가 더 필요해서예요.",
        "큰 홈이 앞쪽(손잡이 쪽)에 와요(3D 모델은 반대). 큰 단 위에 작은 단이 쌓이게 해서 받침 없이 뽑으려는 거예요.",
        "들보·고리·옆판 대신 위 블록은 뒤판 꼬치에 달고, 아래 블록은 두 다리가 있는 걸이틀에 끼웠어요. 모델의 추 대신 걸이틀 바닥의 상자에 100원 동전 5개를 담아요. 끈 끝을 매는 핀은 뒷다리의 눈물 모양 구멍으로 바꿨어요.",
        "줄 끝의 손잡이 공은 납작한 당김 막대로 바꿨어요(아래 블록 옆을 지나가야 해서 가늘게 만들었어요).",
        "끈이 홈에서 나와 옆 홈 쪽으로 한 칸씩 비껴 가요(모델과 같아요). 실제로는 끈과 홈, 축의 마찰 때문에 계산한 힘(1/5)보다 조금 더 힘이 들어요.",
    ],
    note="블록은 앞면(큰 홈 쪽)을 바닥에 놓고 서서 뽑아요. 걸이틀은 동전 상자 바닥을 바닥에 놓고 뽑아요(다리가 얇으니 벽 3겹 이상, 채움 20% 이상). "
         "블록의 홈 바깥 날(홈 위로 튀어나온 부분 2.25 mm)이 처지면 사포로 다듬어요. 홈 안쪽이 거칠면 끈이 걸리니 매끈하게 다듬어요. "
         "꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요.",
)


# ═════════════════ 그림 ═════════════════
def draw_assembly():
    f = K.Fig(1020, 900)
    f.at(350, 840, 4.6)
    f.text(20, 26, "015 화이트 도르래 — 뒤판 앞에서 본 모습(처음 자세: 짐이 바닥판 위에 놓여 있어요)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 끈, 회색 = 동전, 파란 이름 = 꼬치를 꽂는 구멍", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("E", "O"), rows=(1, 15))
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 12, 2.4, "바닥판", "s", "end")
    # 위 블록(뒤쪽 작은 단 → 앞쪽 큰 단 순서로 겹쳐 그림)
    for g in block_front("up", XU, YU):
        f.printed(g, 1.0, sw=0.9)
    for r in R_UP:
        f.path(Point(XU, YU).buffer(r, 96), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    # 걸이틀 + 아래 블록
    yl = YL0
    back, front, boxf = hanger_front(yl)
    f.printed(back, 1.0, sw=0.9)
    for g in block_front("lo", XU, yl):
        f.printed(g, 1.0, sw=0.9)
    for r in R_LO:
        f.path(Point(XU, yl).buffer(r, 96), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.printed(front, 1.0, sw=0.9)
    f.printed(boxf, 1.0, sw=0.9)
    f.path(coins_front(yl), "#cbd5e1", "#475569", 0.8, 0.95)
    # 줄
    f.polyline(rope_2d(0.0), "#8b5a2b", 2.0)
    f.printed(grip_front(handle_y(0.0)))
    # 꼬치·고리
    f.path(Point(XU, YU).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
    f.path(Point(XU, yl).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
    f.skewer_end(XU, YU, HOLE_U, dy=-9.5)
    f.path(Point(XU, yl).buffer(K.SKEWER_D / 2, 32), "#c8a165", "#6b4f2a", 1.0)
    # 움직임 화살표
    f.arc_arrow(XU, YU, R_UP[2] + 4.0, -28, 28)
    f.line(GRIP_X - 14, handle_y(0.0) - 2, GRIP_X - 14, handle_y(0.0) - 2 - 5 * D_LIFT, "arr", False, True)
    f.text(GRIP_X - 16, handle_y(0.0) - 2 - 5 * D_LIFT / 2 + 2.5, "당기는 거리", "s", "end")
    f.text(GRIP_X - 16, handle_y(0.0) - 2 - 5 * D_LIFT / 2 - 2.5, f"{5 * D_LIFT:.0f} mm", "s", "end")
    f.line(XU + 40, yl + 33, XU + 40, yl + 33 + D_LIFT, "arr", False, True)
    f.text(XU + 42, yl + 33 + D_LIFT / 2 + 2.0, "짐이", "s", "start")
    f.text(XU + 42, yl + 33 + D_LIFT / 2 - 2.5, f"{D_LIFT:.0f} mm", "s", "start")
    f.text(XU + 42, yl + 33 + D_LIFT / 2 - 7.0, "올라가요", "s", "start")
    # 이름표
    f.label(XU + R_UP[2] * 0.72, YU + R_UP[2] * 0.72, 34, 163, "위 블록(홈 3개)", anchor="start")
    f.text(35, 158.5, "고정 도르래:", "s", "start")
    f.text(35, 154.5, "돌기만 해요", "s", "start")
    f.label(XU - R_LO[1] * 0.72, yl + R_LO[1] * 0.72, -66, 98, "아래 블록(홈 2개)", anchor="start")
    f.text(-66, 93.5, "움직도르래: 짐과", "s", "start")
    f.text(-66, 89.5, "같이 올라가요", "s", "start")
    f.label(XU + BX_HW, yl + BX_Y0 + 6, 22, 24, f"동전 {N_COIN}개(짐)", anchor="start")
    f.label(XU + LEG_HW, yl + 14, 36, 78, "걸이틀", anchor="start")
    f.text(36, 73.5, "(줄 끝을 맨 곳)", "s", "start")
    f.label(GRIP_X, handle_y(0.0) - 4, -62, 132, "당김 막대", anchor="start")
    # 범례(오른쪽)
    x0, y = 700, 90
    for ln in ["꼬치 자르기", f"{SK_U} mm × 1 ({HOLE_U}: 위 블록 축)", f"{SK_L} mm × 1 (아래 블록 축)",
               "", "고리", f"4 mm × {N_RING4}, 2 mm × 2", "", "끈", "90 cm 1줄 (지름 1.5 mm 면실)",
               "", "추", f"100원 동전 × {N_COIN}", "", "아래 블록을 받치는 줄 5가닥 →",
               "힘은 5분의 1, 줄은 5배 당겨요.", f"막대를 {5 * D_LIFT:.0f} mm 당기면", f"짐은 {D_LIFT:.0f} mm 올라가요."]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 18
    # 옆에서 본 쌓기(가로 = 앞으로 mm)
    f.text(700, 410, "옆에서 본 쌓기(왼쪽이 뒤판)", "t", "start", px=True)
    kx = 8.4
    xb0 = 706
    cols = {"ring": ("#dbe3ec", "#64748b"), "new": ("#f59e0b", "#b45309"), "leg": ("#fcd9a8", "#b45309"), "gap": (None, None)}
    rows = [
        ("위 블록 축", [(0, 4, "4", "ring"), (4, 4, "4", "ring"), (Z_UB, 3 * LW, "위 블록 홈 3개", "new"), (Z_UF + 0.5, 2, "2", "ring")]),
        ("아래 블록 축", [(Z_BL0, LEG_T, "뒷다리", "leg"), (LOW_Z0, 2 * LW, "아래 블록 홈 2개", "new"), (Z_FL0, LEG_T, "앞다리", "leg"), (Z_FL1, 2, "2", "ring")]),
    ]
    yy = 462
    for name, segs in rows:
        f.raw(f'<text x="{xb0 - 8}" y="{yy - 24}" font-size="11" fill="#334155">{name}</text>')
        f.raw(f'<rect x="{xb0 - 6}" y="{yy - 2.5}" width="{(Z_FL1 + 3) * kx + 12:.0f}" height="5" fill="#d9b47a" stroke="#6b4f2a" stroke-width="0.7"/>')
        for z0, t, lab, kind in segs:
            fill, line = cols[kind]
            f.raw(f'<rect x="{xb0 + z0 * kx:.1f}" y="{yy - 11}" width="{t * kx:.1f}" height="22" fill="{fill}" stroke="{line}" stroke-width="0.8"/>')
            f.raw(f'<text x="{xb0 + (z0 + t / 2) * kx:.1f}" y="{yy + 26:.1f}" text-anchor="middle" font-size="9" fill="#334155">{lab}</text>')
        yy += 76
    for i, z in enumerate(Z_U):
        f.raw(f'<line x1="{xb0 + z * kx:.1f}" y1="{462 - 17}" x2="{xb0 + z * kx:.1f}" y2="{462 + 14}" stroke="#8b5a2b" stroke-width="1.4" stroke-dasharray="3 2"/>')
    f.text(700, yy + 10, "가로 = 앞으로 mm. 점선 = 끈이 지나는 높이.", "s", "start", px=True)
    f.text(700, yy + 28, "끈은 가닥마다 3.2 mm 씩 앞으로 비껴 가요.", "s", "start", px=True)
    return f.save("015-assembly.svg", "015 화이트 도르래 조립")


def draw_parts():
    f = K.Fig(1020, 1040)
    f.text(20, 26, "015 화이트 도르래 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    def side_profile(radii, zcs):
        """옆 단면(가로 = 앞뒤 z, 세로 = 반지름, 위아래 대칭, 꼬치 구멍은 비움)"""
        pts = profile_pts(radii, zcs)
        top = Polygon([(z, r) for r, z in pts])
        return unary_union([top, affinity.scale(top, 1, -1, origin=(0, 0))]).difference(box(-10, -K.TURN_D / 2, 100, K.TURN_D / 2))

    # ── 위 블록 앞모습 / 옆 단면 ──
    f.at(150, 200, 2.5)
    title(150, 62, "위 블록 앞에서 본 모습(1개)")
    for g in [lane_plan(r) for r in R_UP]:
        f.printed(g, 1.0, sw=0.9)
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    ro_u = rb_ro(R_UP[2])[1]
    f.dimension(-ro_u, -ro_u - 4.0, ro_u, -ro_u - 4.0, f"Ø{2 * ro_u:g}", off=(0, 12))
    f.label(R_HUB * 0.8, R_HUB * 0.8, 28, ro_u + 2, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    f.at(400, 200, 3.0)
    title(430, 62, "위 블록 옆 단면(왼쪽이 뒤, 큰 홈이 앞)")
    f.printed(affinity.translate(side_profile(R_UP, Z_U), -Z_UB, 0.0), 1.0, sw=0.9)
    f.dimension(0, -ro_u - 4.0, 3 * LW, -ro_u - 4.0, f"두께 {3 * LW:.1f}", off=(0, 12))
    f.dimension(-3.0, -ro_u, -3.0, ro_u, f"Ø{2 * ro_u:g}", off=(-18, 0))
    f.text(3 * LW + 3.0, 8.0, f"홈 폭 {GW:g}", "s", "start")
    f.text(3 * LW + 3.0, 3.5, f"홈 깊이 {DEPTH:g}", "s", "start")
    f.text(3 * LW + 3.0, -1.0, f"홈 사이 벽 {LW - GW:g}", "s", "start")
    # ── 아래 블록 ──
    f.at(860, 160, 3.0)
    title(860, 62, "아래 블록 앞모습·옆 단면(1개)")
    for g in [lane_plan(r) for r in R_LO]:
        f.printed(g, 1.0, sw=0.9)
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    ro_l = rb_ro(R_LO[1])[1]
    f.dimension(-ro_l, -ro_l - 3.5, ro_l, -ro_l - 3.5, f"Ø{2 * ro_l:g}", off=(0, 12))
    f.at(840, 340, 3.0)
    f.printed(affinity.translate(side_profile(R_LO, Z_L), -LOW_Z0, 0.0), 1.0, sw=0.9)
    f.dimension(0, -ro_l - 3.5, 2 * LW, -ro_l - 3.5, f"두께 {2 * LW:.1f}", off=(0, 12))
    f.text(2 * LW + 3.0, 0.0, "옆 단면", "s", "start")
    # ── 걸이틀 앞모습 ──
    f.at(150, 650, 3.6)
    title(150, 470, "걸이틀 앞에서 본 모습(1개)")
    back, front, boxf = hanger_front(0.0)
    f.printed(affinity.translate(back, -XU, 0), 1.0, sw=0.9)
    f.printed(affinity.translate(front, -XU, 0), 1.0, sw=0.9)
    f.printed(affinity.translate(boxf, -XU, 0), 1.0, sw=0.9)
    f.path(coins_front(0.0), "#cbd5e1", "#475569", 0.8, 0.9)
    f.path(Point(0, 0).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.path(teardrop(R_UP[0], EAR_Y, EAR_R), "#ffffff", "#9a3412", 1.0)
    f.dimension(-LEG_HW - 3, LEG_Y0, -LEG_HW - 3, LEG_TOP_B, f"{LEG_TOP_B - LEG_Y0:g}", off=(-16, 0))
    f.dimension(-BX_HW, BX_Y0 - 3, BX_HW, BX_Y0 - 3, f"{2 * BX_HW:g}", off=(0, 12))
    f.label(R_UP[0], EAR_Y, 16, 24, f"줄 매는 구멍 Ø{2 * EAR_R:g}(뒷다리)", anchor="start")
    f.label(0, 0, 16, 5, f"축 구멍 Ø{K.FIT_D:g}(꼭 끼게)", anchor="start")
    f.label(BX_HW, -37, 22, -24, "동전 상자(앞 창으로 동전이 보여요)", anchor="start")
    f.text(0, BX_Y0 - 11.5, "다리 두께 4, 다리 사이 14.8", "s", "middle")
    f.text(0, BX_Y0 - 16.5, "(아래 블록 12.8 이 들어가요)", "s", "middle")
    # ── 동전 상자 위에서 본 모습 ──
    f.at(560, 650, 3.6)
    title(560, 470, "동전 상자 위에서 본 모습(틈 높이에서 자른 모습)")
    f.printed(box(-BX_HW, -BX_HW, BX_HW, BX_HW))
    f.path(Point(0, 0).buffer(CAV_R, 64), "#ffffff", "#9a3412", 1.0)
    f.path(box(0, -SLOT_HW, BX_HW + 0.5, SLOT_HW), "#ffffff", "#9a3412", 1.0)
    f.path(box(-WIN_HW, 0, WIN_HW, BX_HW + 0.5), "#ffffff", "#9a3412", 1.0)
    f.path(Point(0, 0).buffer(COIN_D / 2, 64), "#cbd5e1", "#475569", 0.8, 0.8)
    f.text(0, BX_HW + 2.0, "앞(가는 창 폭 8)", "s")
    f.line(BX_HW + 14, 0, BX_HW + 3, 0, "arr", False, True)
    f.text(BX_HW + 5, 3.5, "동전을", "s", "start")
    f.text(BX_HW + 5, -6.0, "밀어 넣어요", "s", "start")
    f.text(0, -BX_HW - 6.0, f"안지름 {2 * CAV_R:g}, 틈 높이 {CAV_Y1 - SLOT_Y0:g}, 틈 폭 {2 * SLOT_HW:g}", "s")
    # ── 당김 막대 ──
    f.at(880, 650, 4.0)
    title(880, 470, "당김 막대 위에서 본 모습(1개)")
    f.printed(affinity.translate(grip_plan(), -GRIP_X, -Z_FREE))
    f.dimension(-GRIP_W / 2, GRIP_L / 2 + 3, GRIP_W / 2, GRIP_L / 2 + 3, f"{GRIP_W:g}", off=(0, -6))
    f.dimension(GRIP_W / 2 + 3, -GRIP_L / 2, GRIP_W / 2 + 3, GRIP_L / 2, f"{GRIP_L:g}", off=(14, 4))
    f.label(0, 0, -8, -GRIP_L / 2 - 6, f"끈 구멍 Ø{GRIP_HOLE:g}", anchor="end")
    f.text(0, -GRIP_L / 2 - 12.5, f"높이 {GRIP_H:g}, 끈은 구멍 아래에서 매듭", "s")
    # ── 표 ──
    y = 930
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_U} mm × 1개  위 블록 축({HOLE_U})", f"{SK_L} mm × 1개  아래 블록 축", "자른 끝은 사포로 다듬어요", "",
              f"멈춤 고리(공용): 4 mm × {N_RING4}, 2 mm × 2"]),
        (380, ["사서 쓰는 것", "끈: 지름 1.5 mm 안팎 면실 끈 90 cm 1줄", f"추: 100원 동전 {N_COIN}개", "",
               "뽑을 부품", "위 블록 1, 아래 블록 1, 걸이틀 1, 당김 막대 1"]),
        (720, ["힘과 거리(아래 블록을 받치는 줄 5가닥)", f"당기는 거리 : 짐이 올라가는 거리 = {5 * D_LIFT:.0f} : {D_LIFT:.0f}", "당기는 힘은 짐 무게의 약 5분의 1"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save("015-parts.svg", "015 화이트 도르래 부품")


def draw_steps():
    base = box(-77, 5.5, 77, K.BASE_TOP)
    ring_u = Point(XU, YU).buffer(K.RING_OD / 2, 48)
    up = block_front("up", XU, YU)
    up_g = unary_union(up)
    back, front, boxf = hanger_front(YL0)
    low = block_front("lo", XU, YL0)
    hang_g = unary_union([back, front, boxf])
    low_g = unary_union(low)
    coins = coins_front(YL0)
    ring_l = Point(XU, YL0).buffer(K.RING_OD / 2, 48)
    rope = LineString(rope_2d(0.0)).buffer(0.8)
    gp = grip_front(handle_y(0.0))
    ax_u = [("뒤판", K.BOARD_T, "board"), (f"고리4 ×{N_RING4}", 4.0 * N_RING4, "ring")]
    steps = [
        dict(cap=f"{HOLE_U} 구멍에 {SK_U} mm 꼬치를 꽂고, 4 mm 고리 {N_RING4}개를 뒤판 앞면까지 밀어 넣어요.",
             new=[ring_u], old=[base], sk=[HOLE_U], stack=ax_u),
        dict(cap="위 블록을 큰 홈이 앞으로 오게 꼬치에 끼우고, 꼬치 끝에 2 mm 고리를 끼워요. 블록과 0.5 mm 띄워요.",
             new=up, old=[base], sk_old=[HOLE_U],
             stack=ax_u + [("", 0.5, "gap"), ("위 블록", 3 * LW, "new"), ("", 0.5, "gap"), ("고리2", 2, "ring")]),
        dict(cap=f"걸이틀 두 다리 사이에 아래 블록을 넣고 {SK_L} mm 꼬치로 꿰어요. 앞 끝에 2 mm 고리를 끼우고 바닥판에 올려 놓아요.",
             new=[hang_g, low_g, ring_l], old=[base, up_g], sk_old=[HOLE_U],
             stack=[("뒷다리", LEG_T, "new"), ("", GAP, "gap"), ("아래 블록", 2 * LW, "new"), ("", GAP, "gap"), ("앞다리", LEG_T, "new"), ("고리2", 2, "ring")],
             stack_title="아래 블록 축 옆모습(왼쪽 뒤 → 오른쪽 앞)"),
        dict(cap=f"동전 상자 오른쪽 옆 틈으로 100원 동전 {N_COIN}개를 한 개씩 눕혀 밀어 넣어요.",
             new=[coins], old=[base, up_g, hang_g, low_g, ring_l], sk_old=[HOLE_U],
             arrows=[(XU + 30, YL0 - 38, XU + 18, YL0 - 38)]),
        dict(cap="끈 끝을 뒷다리 구멍에 매고, 위 블록 작은 홈부터 차례로 감아 올려요(작은 홈 → 아래 작은 홈 → 위 가운데 홈 → 아래 큰 홈 → 위 큰 홈).",
             new=[rope], old=[base, up_g, hang_g, low_g, coins], sk_old=[HOLE_U]),
        dict(cap="끈 끝을 당김 막대 구멍에 꿰어 아래에서 매듭지어요. 막대 윗면은 뒤판 11번 줄 구멍(높이 120 mm) 높이.",
             new=[gp], old=[base, up_g, hang_g, low_g, coins, rope], sk_old=[HOLE_U]),
        dict(cap=f"막대를 {5 * D_LIFT:.0f} mm 당기면 짐이 {D_LIFT:.0f} mm 올라가요. 힘은 5분의 1, 거리는 5배예요.",
             old=[base, up_g, hang_g, low_g, coins, rope, gp], sk_old=[HOLE_U],
             arrows=[(GRIP_X - 12, handle_y(0.0) - 2, GRIP_X - 12, handle_y(0.0) - 5 * D_LIFT + 2), (XU + 26, YL0 + 20, XU + 26, YL0 + 20 + D_LIFT)],
             spin=[(XU, YU, R_UP[2] + 4.0, 120, 60)]),
    ]
    return K.step_sheet("015-steps.svg", "015 화이트 도르래 — 만드는 순서", steps,
                        cols=("E", "O"), rows=(1, 15), turn=0, per_row=4, pw=240,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _static_solids():
    sk_u = mf.Manifold.cylinder(SK_U, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((XU, YU, -K.BOARD_T))
    ring_back = mf.Manifold.cylinder(4.0 * N_RING4, K.RING_OD / 2, K.RING_OD / 2, 48).translate((XU, YU, 0.0))
    ring_uf = mf.Manifold.cylinder(2.0, K.RING_OD / 2, K.RING_OD / 2, 48).translate((XU, YU, Z_UR2))
    return dict(board=bx(-115, 115, 3, 173, -K.BOARD_T, 0.0), base=bx(-120, 120, 0, K.BASE_TOP, BASE_Z[0], BASE_Z[1]),
                sk_up=sk_u, ring_back=ring_back, ring_up_front=ring_uf)


def _lower_solids(yl):
    sk = mf.Manifold.cylinder(SK_L, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((XU, yl, Z_BL0))
    rg = mf.Manifold.cylinder(2.0, K.RING_OD / 2, K.RING_OD / 2, 48).translate((XU, yl, Z_LR2))
    return sk, rg


KO = dict(board="뒤판", base="바닥판", sk_up="위 블록 꼬치", ring_back="위 블록 뒤 고리", ring_up_front="위 블록 앞 고리")


def mass_g(m, fill=0.55):
    return vol(m) / 1000.0 * 1.24 * fill


def check():
    rows = []
    g0, gd = G0, rope_geom(D_LIFT)
    pull = free_len(D_LIFT) - free_len(0.0)
    ratio = pull / D_LIFT
    # 1. 힘과 거리
    rows.append(K.row("줄 5가닥 · 당기는 거리 : 짐 올라가는 거리", STRANDS == 2 * len(R_LO) + 1 and abs(ratio - STRANDS) / STRANDS < 0.03,
                      f"짐을 받치는 줄 {STRANDS}가닥, 짐을 {D_LIFT:.0f} mm 올리려면 줄을 {pull:.1f} mm 당겨요(= {ratio:.2f} 배, 이론으로는 {STRANDS}배). "
                      f"힘은 짐 무게의 1/{STRANDS}"))
    # 2. 줄 길이 보존으로 구한 블록 각(홈마다 같은 각이어야 한 몸 블록이 맞음)
    ang = block_angles(D_LIFT)
    ref = theta_deg(D_LIFT)
    spread = max(ang) - min(ang)
    rows.append(K.row("한 몸 블록의 모든 홈이 같은 각으로 돎", spread < 2.0 and abs(ang[0] - ref) < 1.0,
                      f"{D_LIFT:.0f} mm 올릴 때 홈 5개가 돈 각 " + ", ".join(f"{a:.1f}°" for a in ang) + f" (줄이 미끄러지지 않을 때 이론값 {ref:.1f}° = 올린 길이 ÷ 가장 작은 홈 반지름 {R_UP[0]:g} mm)"))
    # 3. 지름비
    ratios = [r / R_UP[0] for r in sorted(R_UP + R_LO)]
    rows.append(K.row("홈 지름비 1 : 2 : 3 : 4 : 5", ratios == [1, 2, 3, 4, 5], "줄 가운데 반지름 " + ", ".join(f"{r:g}" for r in sorted(R_UP + R_LO)) + " mm (위 6·18·30, 아래 12·24)"))
    # 4. 홈이 줄을 잡는가
    rb3, ro3 = rb_ro(R_UP[2])
    rows.append(K.row("홈 깊이 2 mm 이상, 줄이 홈에 앉음", ro3 - rb3 >= 2.0 and GW >= ROPE_D + 1.5 and (LW - GW) / 2 * 2 >= 2.0 and ro3 - (R_UP[2] + ROPE_D / 2) >= 0.5,
                      f"홈 깊이 {ro3 - rb3:.2f} mm 는 2 mm 이상, 홈 폭 {GW} mm (줄 {ROPE_D} mm), 홈 사이 벽 {(LW - GW):.1f} mm, 줄 윗면이 날 끝보다 {ro3 - R_UP[2] - ROPE_D / 2:.2f} mm 낮아요"))
    # 5. 살 두께
    hole_wall = rb_ro(R_UP[0])[0] - K.TURN_D / 2
    walls = dict(홈바닥_테=WALL, 바퀴살=SPOKE_W, 가장작은홈_구멍둘레=hole_wall, 홈사이_벽=LW - GW, 다리=LEG_T,
                 상자_벽=BX_HW - CAV_R, 상자_바닥=CAV_Y0 - BX_Y0, 상자_천장=BX_Y1 - CAV_Y1,
                 줄구멍_위=LEG_TOP_B - (EAR_Y + EAR_R * math.sqrt(2)), 줄구멍_옆=LEG_HW - (XU + R_UP[0] + EAR_R),
                 막대_구멍둘레=(GRIP_W - GRIP_HOLE) / 2, 축구멍_윗=LEG_TOP_F - (K.FIT_D / 2) * math.sqrt(2),
                 허브_창=R_HUB - K.TURN_D / 2)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    mw = [K.min_wall(lane_plan(r)) for r in R_UP + R_LO]
    mw = min([v for v in mw if v is not None] or [99.0])
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9 and mw >= 2.0 - 1e-9,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace(chr(95), chr(32))}). 바퀴살 {SPOKE_W} mm, 가장 작은 홈 둘레 {hole_wall:.2f} mm, 창 둘레 {mw:.1f} mm"))
    # 6. 겹침 검사
    stat = _static_solids()
    worst, where = 0.0, ""
    clear_rope, where_r = 0.0, ""
    for d in (0.0, D_LIFT / 2, D_LIFT):
        yl = YL0 + d
        th = theta_deg(d)
        mov = dict(위블록=block_asm("up", XU, YU, th), 아래블록=block_asm("lo", XU, yl, th), 걸이틀=hanger_asm(yl),
                   당김막대=grip_asm(handle_y(d)))
        sk2, rg2 = _lower_solids(yl)
        extra = dict(아래꼬치=sk2, 아래고리=rg2)
        names = list(mov)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                v = vol(mov[a] ^ mov[b])
                if v > worst:
                    worst, where = v, f"{KO.get(a, a)}↔{KO.get(b, b)} (짐을 {d:.0f} mm 올렸을 때)"
            for b, mb in list(stat.items()) + list(extra.items()):
                v = vol(mov[a] ^ mb)
                if v > worst:
                    worst, where = v, f"{KO.get(a, a)}↔{KO.get(b, b)} (짐을 {d:.0f} mm 올렸을 때)"
        # 동전 5개(원기둥)와 상자·다리
        coins = mf.Manifold.cylinder(N_COIN * COIN_T, COIN_D / 2, COIN_D / 2, 64).rotate((-90, 0, 0))
        coins = coins.translate((XU, yl + CAV_Y0, ZCH))
        v = vol(coins ^ mov["걸이틀"])
        if v > worst:
            worst, where = v, f"동전↔걸이틀 (짐을 {d:.0f} mm 올렸을 때)"
        rp = rope_solid(d)
        for a in names:
            v = vol(rp ^ mov[a])
            if v > clear_rope:
                clear_rope, where_r = v, f"줄↔{KO.get(a, a)} (짐을 {d:.0f} mm 올렸을 때)"
        for b, mb in list(stat.items()) + list(extra.items()):
            v = vol(rp ^ mb)
            if v > clear_rope:
                clear_rope, where_r = v, f"줄↔{KO.get(b, b)} (짐을 {d:.0f} mm 올렸을 때)"
    rows.append(K.row("부품 겹침 0(짐 3곳 높이에서)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {where}".rstrip()))
    rows.append(K.row("줄이 다른 곳에 안 닿음(줄 Ø1.3 mm 로 검사, 짐 3곳 높이에서)", clear_rope < 0.5, f"줄과 부품의 가장 큰 겹침 {clear_rope:.3f} mm³ {where_r}".rstrip()))
    # 7. 높이·자리
    top_blk = YU + ro3
    gap_top = (YU - ro3) - (YL0 + D_LIFT + rb_ro(R_LO[1])[1])
    rest_bottom = YL0 + BX_Y0 - K.BASE_TOP
    y_end = handle_y(D_LIFT)
    grip_bottom = y_end - GRIP_H - K.BASE_TOP
    gap_grip = (GRIP_X + GRIP_W / 2) - (-(rb_ro(R_LO[1])[1]))
    gap_grip = -(GRIP_X + GRIP_W / 2) - rb_ro(R_LO[1])[1]
    rows.append(K.row("높이가 맞음", top_blk <= K.BOARD_Y[1] and gap_top >= 3.0 and 0 <= rest_bottom <= 1.0 and grip_bottom >= 3.0 and gap_grip >= 0.5,
                      f"위 블록 윗끝 높이 {top_blk:.1f} mm 는 뒤판 윗끝 {K.BOARD_Y[1]:g} mm 이하, 짐을 다 올렸을 때 두 블록 사이 {gap_top:.1f} mm, "
                      f"처음에 동전 상자가 바닥판에서 {rest_bottom:.1f} mm 위, 막대를 다 당겨도 바닥판에서 {grip_bottom:.1f} mm 위, 막대와 아래 블록 옆 틈 {gap_grip:.1f} mm"))
    # 8. 줄 길이·매듭
    knot_gap = Z_BL0 - 0.0
    cut = L_TOTAL + (Z_BL1 - Z_BL0) + 40.0 + GRIP_H + 40.0
    rows.append(K.row("끈 길이·매듭 자리", cut + 20 <= 900 and knot_gap >= 5.0 and (EAR_R * 2 >= ROPE_D + 1.0) and GRIP_HOLE >= ROPE_D + 1.0,
                      f"줄 길이(구멍 사이) {L_TOTAL:.0f} mm + 양 끝 매듭 여유 → 자르는 길이 {cut:.0f} mm, 90 cm 로 사요. "
                      f"뒷다리 뒤 매듭 자리 {knot_gap:.1f} mm, 구멍 Ø{2 * EAR_R:g}·Ø{GRIP_HOLE:g} 에 끈 Ø{ROPE_D} 가 들어가요"))
    # 9. 무게와 힘(PLA 1.24 g/cm³, 벽 3겹·채움 20% → 꽉 찬 것의 약 55%)
    m_l = mass_g(block_solid("lo")) + mass_g(hanger_local()) + N_COIN * COIN_G + 1.0
    m_u = mass_g(block_solid("up"))
    f_hand = m_l / STRANDS
    rows.append(K.row("추(동전)와 손의 힘", m_l >= 30.0 and f_hand >= 4.0,
                      f"짐 = 걸이틀·아래 블록 {m_l - N_COIN * COIN_G - 1:.0f} g + 동전 {N_COIN}개 {N_COIN * COIN_G:.1f} g + 끈 ≈ {m_l:.0f} g. "
                      f"손이 당기는 힘 ≈ {f_hand:.0f} g 무게(마찰 빼고). 짐을 곧게 들면 {m_l:.0f} g 무게를 {D_LIFT:.0f} mm 드는 일, "
                      f"도르래는 {f_hand:.0f} g 무게를 {pull:.0f} mm 당기는 일(무게 × 거리는 짐 쪽 {m_l * D_LIFT / 1000:.1f}, 손 쪽 {f_hand * pull / 1000:.1f} (g 무게 × m)로 거의 같아요). 위 블록 {m_u:.0f} g"))
    # 10. 동전
    stack = N_COIN * COIN_T
    rows.append(K.row("동전 넣는 자리", 2 * CAV_R >= COIN_D + 1.5 and 2 * SLOT_HW >= COIN_D + 1.0 and (CAV_Y1 - SLOT_Y0) >= COIN_T + 1.0
                      and CAV_Y0 + stack + 0.2 <= SLOT_Y0 and 2 * WIN_HW < COIN_D / 2,
                      f"칸 안지름 {2 * CAV_R:g} mm 는 동전 Ø{COIN_D:g} mm 보다 1.5 mm 이상 커요, 틈 폭 {2 * SLOT_HW:g} mm·높이 {CAV_Y1 - SLOT_Y0:g} mm (동전 두께 {COIN_T} mm), "
                      f"동전 {N_COIN}개를 쌓으면 {stack:.2f} mm 라 틈 아래({SLOT_Y0 - CAV_Y0:.1f} mm)에 있어 흘러나오지 않아요, 앞 창 폭 {2 * WIN_HW:g} mm 는 동전 Ø{COIN_D:g} mm 보다 훨씬 좁아요"))
    # 11. 받침 없이 뽑기
    span = 2 * CAV_R
    rows.append(K.row("받침 없이 뽑음", span <= 30.0 and DEPTH - ROPE_D / 2 <= 3.0,
                      f"동전 상자 천장 {span:.0f} mm 를 걸쳐 뽑아요(30 mm 이하), 블록 홈 위 날 돌출 {DEPTH - ROPE_D / 2 + 0.0:.2f} mm (3 mm 이하), 블록은 큰 단부터 쌓여요"))
    # 12. 축·꼬치
    over = SK_U - K.BOARD_T - 0.0
    tip = Z_UR2 + 2.0
    rows.append(K.row("꼬치 길이·외팔 60 mm 이내", K.name_of(XU, YU) == HOLE_U and SK_U - K.BOARD_T >= tip + 1.0 and SK_U - K.BOARD_T <= 40.0
                      and SK_L >= (Z_FL1 + 2.0 - Z_BL0) and SK_L % 5 == 0 and SK_U % 5 == 0,
                      f"위 블록 축은 구멍 {HOLE_U} 에 꽂는 {SK_U} mm 꼬치: 뒤판 앞으로 {over:.0f} mm(앞 고리 끝 {tip:.1f} mm), "
                      f"아래 블록 축 {SK_L} mm: 뒷다리 뒷면에서 앞 고리 끝까지 {Z_FL1 + 2.0 - Z_BL0:.1f} mm"))
    rows.append(K.row("뒤판·고리 쌓기", Z_UB - 4.0 * N_RING4 >= 0.4 and Z_UR2 - Z_UF >= 0.4 and Z_BL0 >= 5.0 and LOW_Z0 - Z_BL1 >= 0.5 and Z_FL0 - LOW_Z1 >= 0.5,
                      f"뒤판 앞면에서 앞으로 잰 거리로, 위 블록 {Z_UB:g}~{Z_UF:g} mm (뒤 고리 {4 * N_RING4:g} mm 에서 0.5 mm 띄움), 앞 고리 {Z_UR2:g}~{Z_UR2 + 2:g} mm. "
                      f"걸이틀 뒷다리 {Z_BL0:g}~{Z_BL1:g} mm, 아래 블록 {LOW_Z0:g}~{LOW_Z1:g} mm, 앞다리 {Z_FL0:g}~{Z_FL1:g} mm"))
    # 13. 구멍 크기
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05,
                      f"돌아야 하는 블록 구멍 Ø{K.TURN_D} mm, 꼭 끼는 걸이틀 다리·고리 구멍 Ø{K.FIT_D} mm, 꼬치 Ø{K.SKEWER_D} mm"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """조립 좌표 = 이 파일의 입체 좌표(x·y 뒤판 좌표, z 는 뒤판 앞면에서 앞으로 잰 거리)"""
    px, py = XU, YU
    yl = YL0

    def sk(x, y, z0, z1):
        return mf.Manifold.cylinder(z1 - z0, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((x, y, z0))

    def ring(x, y, d0, t):
        return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48)
                - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 48).translate((0.0, 0.0, -1.0))).translate((x, y, d0))

    coin_lb = "100원 동전(추)"
    coins = []
    for i in range(N_COIN):
        c = mf.Manifold.cylinder(COIN_T - 0.05, COIN_D / 2, COIN_D / 2, 64).rotate((-90, 0, 0))
        coins.append(dict(kind="buy", label=coin_lb, solid=c.translate((XU, yl + CAV_Y0 + i * COIN_T + 0.025, ZCH))))
    pts = rope_pts(0.0, 6.0, ext=False)
    ball = lambda q: mf.Manifold.sphere(0.75, 12).translate(q)
    rope = mf.Manifold.batch_boolean([mf.Manifold.batch_hull([ball(a), ball(b)]) for a, b in zip(pts, pts[1:])], mf.OpType.Add)
    return dict(
        turn=0,
        view=dict(az=-24, el=14, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 도르래는 앞쪽에서 만들어요.", add=[]),
            dict(text=f"위 블록 축부터 만들어요. {HOLE_U} 구멍에 {SK_U} mm 꼬치를 뒤에서 꼭 끼워요. 두꺼운 고리(4 mm) {N_RING4}개를 뒤판 앞면까지 붙여 밀어 넣어요.",
                 add=[dict(kind="skewer", len=SK_U, at=HOLE_U, solid=sk(px, py, -K.BOARD_T, SK_U - K.BOARD_T))]
                     + [dict(kind="ring", t=4, solid=ring(px, py, 4.0 * i, 4)) for i in range(N_RING4)]),
            dict(text="위 블록을 큰 홈이 앞으로 오게 꼬치에 끼워요. 꼬치 끝에 얇은 고리(2 mm) 1개를 끼워요. 블록과 고리 사이를 0.5 mm 띄워 블록이 잘 돌게 해요.",
                 add=[dict(kind="print", file="015-upper.stl", solid=block_asm("up", px, py)),
                      dict(kind="ring", t=2, solid=ring(px, py, Z_UR2, 2))]),
            dict(text=f"걸이틀의 두 다리 사이에 아래 블록을 큰 홈이 앞으로 오게 넣어요. 짧은 꼬치({SK_L} mm)를 앞다리에서 뒷다리까지 끼우고, 앞 끝에 2 mm 고리를 끼워요. 걸이틀을 바닥판 위에 놓아요.",
                 add=[dict(kind="print", file="015-hanger.stl", solid=hanger_asm(yl)),
                      dict(kind="print", file="015-lower.stl", solid=block_asm("lo", XU, yl)),
                      dict(kind="skewer", len=SK_L, at="", solid=sk(XU, yl, Z_BL0, Z_BL0 + SK_L)),
                      dict(kind="ring", t=2, solid=ring(XU, yl, Z_LR2, 2))]),
            dict(text=f"동전 상자의 옆 틈(오른쪽)으로 100원 동전 {N_COIN}개를 한 개씩 눕혀 밀어 넣어요. 동전이 짐이에요.", add=coins),
            dict(text="끈 한 끝을 뒷다리 위쪽 구멍에 매고, 위 블록 작은 홈 → 아래 블록 작은 홈 → 위 가운데 홈 → 아래 큰 홈 → 위 큰 홈 순서로 감아요. "
                      "끈은 위 블록 큰 홈 왼쪽으로 내려와요.",
                 add=[dict(kind="buy", label="끈(지름 1.5 mm 면실) 90 cm", solid=rope)]),
            dict(text="끈 끝을 당김 막대 구멍에 아래로 꿰어 막대 밑에서 매듭지어요. 막대 윗면은 뒤판 11번 줄 구멍(높이 120 mm) 높이예요. 막대를 100 mm 당기면 짐이 20 mm 올라가요. 힘은 5분의 1, 거리는 5배예요.",
                 add=[dict(kind="print", file="015-grip.stl", solid=grip_asm(handle_y(0.0)))]),
        ])
