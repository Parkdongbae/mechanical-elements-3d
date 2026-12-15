# 004 같은 평면의 직각 전동 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m004.ts, 설계표 docs/mm507-sheets/004.md 를 참고.
# 위의 큰 풀리 T(손잡이)에서 끈이 X 자로 엇걸려 아래 양쪽 안내 풀리 L·R 을 돌고, 아랫가닥이 아래 가운데의 "수직축 드럼" G 를 3 바퀴 감고 지나간다.
# 드럼 축은 바닥판 구멍에 세운 꼬치다. 그래서 T·L·R 은 뒤판과 나란히 돌고(축이 앞뒤), G 는 눕지 않고 서서 돈다(축이 위아래).
# 두 축이 직각인데도 끈 하나(같은 평면에 있는 아랫가닥)로 힘이 전해지는 것이 이 번호의 원리다.
# 사서 쓰는 것: 꼬치, 둥근 고무줄 끈(지름 1.5 mm 안팎). 끈이 닿는 면에서 미끄러지지 않게 고무 끈을 쓴다.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 −15). 끈이 지나는 평면은 z = ZR.
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 4
NAME = "같은 평면의 직각 전동"
MODEL = "m004"

# ═════════════════ 치수 ═════════════════
ROPE_D = 1.5                     # 끈 지름(1.0~2.0 가능)
GW = 1.2                         # 풀리 홈 바닥 폭
W = 10.0                         # 풀리 두께(축 방향)
GROOVE = 2.4                     # 홈 깊이(바깥 − 바닥) ≥ 2


def rope_center(r_b, d=ROPE_D):
    """홈(바닥 폭 GW, 양쪽 45°)에 앉은 끈 가운데 반지름: 끈이 바닥에 닿거나(가는 끈), 두 옆면에 걸려요(굵은 끈)"""
    return r_b + max(d / 2, -GW / 2 + (d / 2) * math.sqrt(2))


# 구동 풀리 T(손잡이 한 몸) — 모델 r 21 → 여기선 끈 반지름 16.45(드럼과의 속도비를 모델과 같게 맞추려고)
T_RB = 15.7
T_RO = T_RB + GROOVE             # 18.1
T_RC = rope_center(T_RB)         # 16.45
T_HUB = 7.0
T_WIN = 13.5                     # 바퀴살 창 바깥 반지름(테 두께 2.2)
SPOKE_W = 3.0
ARM_R = 18.0                     # 손잡이 팔: 축에서 꼬치 손잡이 구멍까지(풀리 테 밖으로 나옴)
KNOB_ROT = -45.0                 # 조립 때 팔이 위(0°)에서 시계로 45° (오른쪽 위)
ARM_W = 10.0
ARM_T = 6.0
HANDLE_LEN = 30                  # 꼬치 손잡이 길이(팔 구멍에 뒷면과 같게 꽂음)
# 안내 풀리 L·R(같은 모양 2개) — 모델 r 10
G_RB = 7.1
G_RO = G_RB + GROOVE             # 9.5
G_RC = rope_center(G_RB)         # 7.85

# 드럼(수직축). 끈 가운데 반지름 GR, 코어 반지름 RC. 끈이 놓이는 나선 홈(날개 사이)을 출력
GR = 8.0
RC = GR - ROPE_D / 2             # 7.25
RH = 1.2                         # 나선 날개 높이(코어 위)
RW = 2.0                         # 나선 날개 두께(축 방향)
PITCH = 4.5                      # 한 바퀴에 내려가는 높이 → 홈 폭 2.5 (끈 1.5)
NT = 3                           # 드럼에 감기는 바퀴 수
RF = 11.0                        # 위·아래 플랜지 반지름
FL_RIM = 2.0                     # 플랜지 가장자리 두께
DR = RF - RC                     # 플랜지 45° 경사 높이 3.75

# 위치(모델 좌표 ×50 을 구멍으로 옮김)
CT = K.hole("K12")               # (0, 130)   모델 (0, 135)
CL = K.hole("E3")                # (−60, 40)  모델 (−62.5, 50)
CR = K.hole("Q4")                # (60, 50)   모델 (62.5, 55)
HT, HL, HR = "K12", "E3", "Q4"
HOLE_G = "바닥 K2"
GX, GZ = K.hole(HOLE_G)          # 드럼 축 (0, z 10)
N_RING4 = 3                      # 풀리 뒤 4 mm 고리 수
Z_PB = K.BOARD_FRONT + 4.0 * N_RING4     # 풀리 뒷면 z (−3)
ZR = Z_PB + W / 2                         # 끈 평면 z (2)
Z_RING2 = Z_PB + W + 0.5                  # 안내 풀리 앞 2 mm 고리 뒷면
Z_RING2_T = Z_PB + W + ARM_T + 0.5        # T 앞 2 mm 고리 뒷면
SK_T, SK_G = 40, 35              # 꼬치 길이(T 축, 안내 풀리 축)
SK_Z0 = K.BOARD_FRONT - K.BOARD_T         # 뒤판 뒷면(−21)

# 나선과 끈 높이
YS = 41.0                        # 끈이 드럼 뒷면에서 감기 시작하는 높이
YE = YS - NT * PITCH             # 감기가 끝나 나가는 높이 27.5
LF_TOP = YE - ROPE_D / 2 - 0.75  # 아래 플랜지 윗면 26.0
ZA = LF_TOP - FL_RIM - DR        # 아래 플랜지 경사가 시작하는 높이
Y_D0 = ZA                        # 드럼 아래 끝 = 받침 기둥 윗면(플랜지 경사가 바로 시작)
UF_BOT = YS + 0.5                # 위 플랜지 경사가 시작하는 높이
Y_TOP = UF_BOT + DR + FL_RIM     # 드럼 위 끝
SK_D_LEN = 55                    # 드럼 꼬치: 바닥판 아랫면(y 0)부터
RING_TOP_Y0 = Y_TOP + 0.5        # 드럼 위 2 mm 고리 아랫면
# 드럼 받침(발 + 기둥): 바닥판에 얹고, 이웃 구멍 둘에 꼬치 못(15 mm)으로 고정. 기둥 구멍이 드럼 꼬치를 꼭 잡는다
FOOT_HX, FOOT_HZ, FOOT_T = 16.0, 8.0, 4.0
COLLAR_R = 6.0
PEG_DX = 10.0
PEG_LEN = 15
HOLE_PEGS = ("바닥 J2", "바닥 L2")
STAND_H = Y_D0 - K.BASE_TOP      # 받침 전체 높이(바닥판 윗면부터)
DEG = math.pi / 180

# 끈이 늘어나는 정도(길이를 줄여 자르는 비율)와 매듭 여유
STRETCH = 0.08
KNOT_EXTRA = 40.0


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=160):
    """(반지름, z) 윤곽 → z 축 둘레 회전체"""
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def vol(m):
    return float(m.volume())


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def cyl_z(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def cyl_y(x, z, y0, y1, r, seg=48):
    """축이 y(위)인 원기둥"""
    return mf.Manifold.cylinder(y1 - y0, r, r, seg).rotate((-90, 0, 0)).translate((x, y0, z))


# ═════════════════ 풀리 ═════════════════
def _pulley_body(r_o, r_b):
    zm = W / 2
    run = r_o - r_b
    return rev([(0, 0), (r_o, 0), (r_o, zm - GW / 2 - run), (r_b, zm - GW / 2), (r_b, zm + GW / 2), (r_o, zm + GW / 2 + run), (r_o, W), (0, W)])


def _t_windows():
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, T_RO + 1, SPOKE_W / 2), a, (0, 0)) for a in (30, 90, 150, 210, 270, 330)])
    ring = Point(0, 0).buffer(T_WIN, 96).difference(Point(0, 0).buffer(T_HUB, 96))
    return ring.difference(spokes)


def arm_plan():
    return LineString([(0, 0), (0, ARM_R)]).buffer(ARM_W / 2, 48).difference(K.turn_hole()).difference(K.fit_hole(0, ARM_R))


def t_plan():
    """T 를 앞에서 본 평면(바퀴 + 창 + 축 구멍)"""
    return Point(0, 0).buffer(T_RO, 128).difference(_t_windows()).difference(K.turn_hole())


def pulley_t():
    """구동 풀리 T: 뒷면이 바닥(z = 0). 앞면에 손잡이 팔(끝에 꼬치 손잡이 구멍)이 한 몸"""
    m = _pulley_body(T_RO, T_RB) - K.prism(_t_windows(), -1, W + 1) - K.prism(K.turn_hole(), -1, W + 1)
    return m + K.prism(arm_plan(), W, W + ARM_T)


def pulley_g():
    """안내 풀리 L·R: 같은 모양 2개. 뒷면이 바닥"""
    return _pulley_body(G_RO, G_RB) - K.prism(K.turn_hole(), -1, W + 1)


def pulley_asm(m, cx, cy, rot_deg=0.0):
    return m.rotate((0, 0, rot_deg)).translate((cx, cy, Z_PB))


# ═════════════════ 드럼 ═════════════════
def drum_profile():
    """회전체 윤곽 (반지름, 세계 y)"""
    return [(0, Y_D0), (RC, Y_D0), (RF, ZA + DR), (RF, LF_TOP), (RC, LF_TOP),
            (RC, UF_BOT), (RF, UF_BOT + DR), (RF, Y_TOP), (0, Y_TOP)]


def _ridge_section(phi_deg):
    """수평 단면: 코어 원 + 날개 부채꼴(각 폭 360·RW/PITCH). phi = 뒤(+y 출력)에서 반시계로 잰 날개 가운데 각"""
    half = 180.0 * RW / PITCH
    th = 90.0 + phi_deg
    pts = [(math.cos(math.radians(a)) * (RC + RH), math.sin(math.radians(a)) * (RC + RH)) for a in [th - half + 2 * half * i / 40 for i in range(41)]]
    pts += [(math.cos(math.radians(a)) * (RC - 0.6), math.sin(math.radians(a)) * (RC - 0.6)) for a in [th + half - 2 * half * i / 40 for i in range(41)]]
    return Polygon(pts)


def ridge_phase(y0=None):
    """날개 가운데 각(도, 뒤에서 반시계). 끈이 뒷면 x=0 을 지나는 높이 YS − k·PITCH 가 홈 가운데"""
    y0 = LF_TOP if y0 is None else y0
    return 360.0 * (((YS - y0 - PITCH / 2) / PITCH) % 1.0)


def drum_print(mirror=False):
    """드럼: 출력 자세(아래 끝이 z=0, 세로로 세움). 출력 x, y → 세계 x, −(z − GZ)(뒤가 +y)"""
    y0e = LF_TOP - 0.5                       # 날개는 아래 플랜지 속에서 시작(겹쳐 붙임)
    hz = UF_BOT - 0.3 - y0e                  # 위 플랜지 경사와 0.3 mm 띄워 끝냄(맞닿는 선 모서리 없게)
    body = rev([(r, y - Y_D0) for r, y in drum_profile()], 192)
    sec = K.CM.cross_section(_ridge_section(ridge_phase(y0e)))
    tw = -360.0 * hz / PITCH * (-1 if mirror else 1)
    ridge = sec.extrude(hz, int(abs(tw) / 5.0) + 1, tw).translate((0, 0, y0e - Y_D0))
    m = body + ridge
    return m - K.prism(K.turn_hole(), -1, Y_TOP - Y_D0 + 1)


def drum_asm(rot_deg=0.0, mirror=False):
    """출력 좌표 → 무대 좌표(축 = (GX, GZ), 아래 끝 y = Y_D0). 출력 y(뒤쪽 +) → 무대 −z"""
    return drum_print(mirror).rotate((0, 0, rot_deg)).rotate((-90, 0, 0)).translate((GX, Y_D0, GZ))


# ═════════════════ 드럼 받침 ═════════════════
def stand_plan_foot():
    return box(-FOOT_HX, -FOOT_HZ, FOOT_HX, FOOT_HZ).difference(unary_union([K.fit_hole(0, 0), K.fit_hole(-PEG_DX, 0), K.fit_hole(PEG_DX, 0)]))


def stand_print():
    """받침: 발(판)이 바닥(z=0), 가운데에 기둥. 가운데 구멍과 못 구멍 둘은 꼭 끼는 구멍"""
    foot = K.prism(stand_plan_foot(), 0, FOOT_T)
    collar = K.prism(Point(0, 0).buffer(COLLAR_R, 64).difference(K.fit_hole()), 0, STAND_H)
    return foot + collar


def stand_asm():
    return stand_print().rotate((-90, 0, 0)).translate((GX, K.BASE_TOP, GZ))


def peg_asm(sg):
    return cyl_y(GX + sg * PEG_DX, GZ, 0.0, float(PEG_LEN), K.SKEWER_D / 2)


# ═════════════════ 끈 ═════════════════
def _tangent(A, rA, B, rB):
    """원 A → 원 B 접선의 두 접점. r = 부호 있는 반지름(반시계 +, 시계 −, 점이면 0)"""
    dx, dy = B[0] - A[0], B[1] - A[1]
    th = math.atan2(dy, dx) + math.asin((rA - rB) / math.hypot(dx, dy))
    tx, ty = math.cos(th), math.sin(th)
    return (A[0] + rA * ty, A[1] - rA * tx), (B[0] + rB * ty, B[1] - rB * tx)


def _cross_t(a, b, c, d):
    den = (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0])
    return ((a[0] - c[0]) * (c[1] - d[1]) - (a[1] - c[1]) * (c[0] - d[0])) / den


def rope_path(step=5.0, hstep=15.0):
    """끈 가운데선: dict(pts=[(x,y,z)...], own=[그 점이 속한 구간 이름...], len=길이, 접점들)
    경로: T(반시계) → X 자로 엇걸려 R(시계) → R 밑 → 드럼 뒷면에서 3 바퀴 → L 밑 → L(시계) → X 자로 T"""
    S = (0.0, YS)
    E = (0.0, YE)
    tTR = _tangent(CT, T_RC, CR, -G_RC)
    tRS = _tangent(CR, -G_RC, S, 0.0)
    tEL = _tangent(E, 0.0, CL, -G_RC)
    tLT = _tangent(CL, -G_RC, CT, T_RC)
    pts, own = [], []
    lift = ROPE_D / 2        # 엇걸린 두 가닥이 서로 비켜 가는 z(가닥마다 ±0.75)

    def seg(a, b, name, zf=lambda u: 0.0):
        n = max(2, int(math.hypot(b[0] - a[0], b[1] - a[1]) / step))
        for i in range(n):
            u = i / n
            pts.append((a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, ZR + zf(u)))
            own.append(name)

    def arc(c, r, p0, p1, ccw, name):
        a0 = math.atan2(p0[1] - c[1], p0[0] - c[0])
        a1 = math.atan2(p1[1] - c[1], p1[0] - c[0])
        d = (a1 - a0) % (2 * math.pi) if ccw else (a0 - a1) % (2 * math.pi)
        n = max(2, int(d * r / 3.0))
        for i in range(n):
            a = a0 + (d if ccw else -d) * i / n
            pts.append((c[0] + r * math.cos(a), c[1] + r * math.sin(a), ZR))
            own.append(name)
        return d * r

    def bump(uc, dz):
        def f(u):
            w = u / uc if u < uc else (1 - u) / (1 - uc)
            return dz * w * w * (3 - 2 * w)
        return f

    uTR = _cross_t(tTR[0], tTR[1], tLT[0], tLT[1])
    uLT = _cross_t(tLT[0], tLT[1], tTR[0], tTR[1])
    seg(tTR[0], tTR[1], "T→R", bump(uTR, +lift))
    arc(CR, G_RC, tTR[1], tRS[0], False, "R")
    seg(tRS[0], S, "R→드럼")
    n = int(NT * 360 / hstep)
    for i in range(n):
        phi = 2 * math.pi * NT * i / n
        pts.append((-GR * math.sin(phi), YS - PITCH * phi / (2 * math.pi), GZ - GR * math.cos(phi)))
        own.append("드럼")
    seg(E, tEL[1], "드럼→L")
    arc(CL, G_RC, tEL[1], tLT[0], False, "L")
    seg(tLT[0], tLT[1], "L→T", bump(uLT, -lift))
    arc(CT, T_RC, tLT[1], tTR[0], True, "T")
    L = sum(math.dist(pts[i], pts[(i + 1) % len(pts)]) for i in range(len(pts)))
    return dict(pts=pts, own=own, len=L, tTR=tTR, tRS=tRS, tEL=tEL, tLT=tLT)


def rope_tube(r=ROPE_D / 2, path=None, dz=0.0):
    """끈 입체(둥근 관, 닫힌 경로)"""
    path = path or rope_path(4.0, 12.0)
    pts = path["pts"]
    balls = [mf.Manifold.sphere(r, 12).translate((x, y, z + dz)) for x, y, z in pts]
    out = None
    for i in range(len(balls)):
        h = mf.Manifold.batch_hull([balls[i], balls[(i + 1) % len(balls)]])
        out = h if out is None else out + h
    return out


ROPE = rope_path()
ROPE_LEN = ROPE["len"]
CUT_CM = (ROPE_LEN / (1 + STRETCH) + KNOT_EXTRA) / 10.0


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="004-drive-pulley.stl", label="구동 풀리 T + 손잡이 팔(한 몸)", count=1, make=pulley_t,
         pose="뒷면(손잡이 팔 반대쪽)을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="004-guide-pulley.stl", label="안내 풀리(L·R 같은 모양)", count=2, make=pulley_g,
         pose="뒷면을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="004-stand.stl", label="드럼 받침(발 + 기둥, 한 몸)", count=1, make=stand_print,
         pose="발(납작한 판)을 바닥에 놓고 기둥이 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="004-drum.stl", label="드럼(나선 홈이 있는 수직축 풀리)", count=1, make=drum_print,
         pose="아래 끝(발)을 바닥에 놓고 세워서 뽑아요. 플랜지 밑은 45° 경사, 나선 날개는 1.2 mm 걸쳐요(받침 없음). 윗면이 높으니 브림을 켜면 좋아요"),
]
SKEWERS = [
    dict(len=SK_T, count=1, use=f"T 축(뒤에 4 mm 고리 {N_RING4}개, 앞에 2 mm 고리)", at=[HT]),
    dict(len=SK_G, count=2, use=f"안내 풀리 L·R 축(각각 뒤에 4 mm 고리 {N_RING4}개, 앞에 2 mm 고리)", at=[HL, HR]),
    dict(len=SK_D_LEN, count=1, use="드럼 축(받침 기둥을 지나 바닥판 구멍에 세움, 위에 2 mm 고리)", at=[HOLE_G]),
    dict(len=PEG_LEN, count=2, use="받침 고정 못(받침 발과 바닥판을 함께 꿰뚫음)", at=list(HOLE_PEGS)),
    dict(len=HANDLE_LEN, count=1, use="T 손잡이(팔 끝 구멍에 앞에서 꽂음)", at=[]),
]
RINGS = {2: 4, 4: 3 * N_RING4}
BUY = [(f"둥근 고무줄 끈(지름 1.5 mm 안팎, 늘어나는 공예용 고무 끈. 지름 1~2 mm 면 돼요)", f"{math.ceil(CUT_CM / 5) * 5:.0f} cm 1줄 (끝을 묶어 고리로 써요)")]

GUIDE = dict(
    principle="위의 큰 풀리 T 를 손잡이로 돌리면, 고무 끈이 X 자로 엇걸려 아래 양쪽 풀리 L·R 을 돌려요. 아랫가닥은 아래 가운데에 서 있는 드럼을 3 바퀴 감고 지나가요. "
              "T 는 앞에서 보면 반시계, 드럼은 서서 위에서 보면 반시계로 돌아요. 두 축이 직각인데도 끈이 같은 평면에서 힘을 전해요. "
              "드럼이 작아서 T 가 한 바퀴 돌면 드럼은 약 2바퀴 돌아요(속도비 1 : 2.06).",
    steps=[
        f"꼬치를 잘라요: {SK_T} mm 1개(T 축), {SK_G} mm 2개(L·R 축), {SK_D_LEN} mm 1개(드럼 축), {PEG_LEN} mm 2개(받침 못), {HANDLE_LEN} mm 1개(손잡이). 자른 끝은 사포로 다듬어요.",
        f"뒤판 앞면까지 4 mm 고리를 붙여 쌓아요. K12 에 {SK_T} mm, E3 와 Q4 에 {SK_G} mm 꼬치를 뒤에서 꽂고(뒤끝이 뒤판 뒷면과 같게), 앞에서 4 mm 고리 {N_RING4}개씩을 뒤판에 닿도록 밀어 넣어요.",
        f"드럼 받침을 바닥판 앞쪽에 얹어요. 받침 발의 양쪽 구멍을 바닥 J2 와 L2 에 맞추고, {PEG_LEN} mm 꼬치 못 2개를 위에서 꽂아 바닥판 밑면과 같게 해요. 그다음 {SK_D_LEN} mm 꼬치를 받침 기둥 가운데 구멍(바닥 K2)에 위에서 끼워 밑면과 같게 해요.",
        "구동 풀리 T 는 팔이 앞으로 오게 K12 꼬치에, 안내 풀리 둘은 E3 와 Q4 꼬치에 끼워요. 풀리마다 꼬치 끝에 2 mm 고리를 밀어 넣어 0.5 mm 띄워요(풀리가 돌게).",
        f"드럼을 {HOLE_G} 꼬치에 위에서 끼워 받침 기둥 위에 얹고, 꼬치 끝에 2 mm 고리를 밀어 넣어 0.5 mm 띄워요(꼬치가 고리 밖으로 5 mm 나와요). {HANDLE_LEN} mm 꼬치를 T 팔 끝 구멍에 앞에서 꽂아 손잡이로 써요(뒤끝이 팔 뒷면과 같게).",
        f"고무 끈({math.ceil(CUT_CM / 5) * 5:.0f} cm)을 걸어요. T → 오른쪽 R 로 내려가고 → R 을 돌아 → 드럼 뒷면에서 홈을 따라 3 바퀴 감고 → 왼쪽 L 을 돌아 → 위로 올라와 T 로 돌아와요. "
        "T 와 L·R 사이는 X 자로 엇걸려요. 끈을 팽팽히 당겨 양 끝을 묶어요(매듭은 작게).",
        "T 손잡이를 앞에서 보아 반시계로 돌려요. L·R 은 시계, 드럼은 위에서 보아 반시계로 돌아요. 끈이 벗겨지면 풀리 홈에 다시 앉히고 더 팽팽하게 해요.",
    ],
    ask=[
        "T 손잡이를 반시계로 돌리면 L·R 과 드럼은 각각 어느 쪽으로 돌까요? 끈을 X 자로 걸지 않고 평행하게 걸면 L·R 은 어느 쪽으로 돌까요?",
        "T 가 한 바퀴 돌 때 드럼은 몇 바퀴 돌까요? (T 의 끈 반지름 16.5 mm, 드럼 8 mm) 끈을 드럼에 3 바퀴 감지 않고 한 바퀴만 감으면 무슨 일이 생길까요?",
    ],
    simplify=[
        "T 의 축을 (0, 135) → K12 (0, 130) 로 5 mm 내렸어요. L 은 (−62.5, 50) → E3 (−60, 40)(2.5, 10 mm 이동), R 은 (62.5, 55) → Q4 (60, 50)(2.5, 5 mm 이동)로 옮겼어요. 드럼 축은 바닥판 구멍 K2 (z 10)에 세웠어요(모델은 뒤판에서 앞으로 약 23 mm 자리).",
        "크기를 줄였어요: T 는 홈 바닥 지름 32 mm(끈 반지름 16.5, 모델 21), 안내 풀리는 지름 19 mm(홈 바닥 14.2), 드럼은 끈 반지름 8 mm(모델 10.4). 속도비는 모델과 같은 1 : 2.06 으로 맞췄어요.",
        "벨트는 모델처럼 밧줄 대신 둥근 고무줄 끈이에요. 끈은 잘라 양 끝을 묶어 고리로 써요(매듭이 드럼 홈에 걸리면 손잡이를 거꾸로 조금 돌려 빼요).",
        "X 자 교차에서 두 가닥은 모델처럼 서로 비켜 가지만(서로 지름만큼 앞뒤로 벌어짐), 실제 끈은 서로 스치며 지나가요.",
        "드럼에 끈이 놓이는 나선 홈(날개 2 mm, 홈 폭 2.5 mm)을 출력해 넣었어요. 모델의 드럼은 매끈한 기둥에 밧줄이 3 바퀴 감겨요. 위·아래 플랜지로 끈이 빠지지 않게 했어요.",
        "T 에 손잡이 팔과 꼬치 손잡이를 더했어요(모델에는 손잡이가 없어요). 팔은 풀리 테 밖 18 mm 까지 뻗어 손이 닿아요. 모델의 받침대·브래킷은 바닥판·뒤판과 출력한 드럼 받침(발 + 기둥)이 대신해요. 받침 기둥이 꼬치를 잡아 주어 끈이 당겨도 드럼 꼬치가 기울지 않아요. 드럼 축 밑이 바닥판 밑으로 삐죽 나오는 모습은 뺐어요.",
    ],
    note="구동 풀리·안내 풀리는 뒷면을 바닥에 놓고 서서, 드럼은 발을 바닥에 놓고 세워서, 받침은 발을 바닥에 놓고 뽑아요. T 의 팔 끝(풀리 테 밖 5 mm)은 받침 없이 이어 뽑아요(안 되면 서포트를 켜요). 드럼은 높이 27 mm 라 브림을 켜면 좋아요. "
         "드럼 구멍은 꼬치가 헐겁게 도는 구멍이에요. 고무 끈이 미끄러우면 끈 대신 일반 고무줄 두 개를 이어 써도 돼요. "
         "끈 길이는 가볍게 늘어나도록 계산한 값이에요. 처음엔 길게 자르고 걸어 본 뒤 매듭을 지어요. "
         "꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요.",
)


# ═════════════════ 그림 도형(앞에서 본 모양, 무대 좌표) ═════════════════
def t_front():
    """T 앞모습(창·팔 포함, 무대 좌표)"""
    return affinity.translate(affinity.rotate(t_front_local(), KNOB_ROT, origin=(0, 0)), CT[0], CT[1])


def t_front_local():
    return unary_union([t_plan(), arm_plan()]).difference(K.turn_hole()).difference(K.fit_hole(0, ARM_R))


def g_front(c):
    return Point(*c).buffer(G_RO, 96).difference(Point(*c).buffer(K.TURN_D / 2, 32))


def drum_front():
    """드럼 앞모습(무대 좌표: x, y)"""
    pr = drum_profile()
    pts = [(r, y) for r, y in pr] + [(-r, y) for r, y in reversed(pr)]
    return affinity.translate(Polygon(pts).buffer(0), GX, 0)


def stand_front():
    """받침 앞모습(무대 좌표): 발 + 기둥 + 못 윗부분"""
    foot = box(GX - FOOT_HX, K.BASE_TOP, GX + FOOT_HX, K.BASE_TOP + FOOT_T)
    col = box(GX - COLLAR_R, K.BASE_TOP, GX + COLLAR_R, Y_D0)
    return unary_union([foot, col])


def pegs_front():
    return unary_union([box(GX + sg * PEG_DX - K.SKEWER_D / 2, 0, GX + sg * PEG_DX + K.SKEWER_D / 2, PEG_LEN) for sg in (-1, 1)])


def ring_front(c, r=K.RING_OD / 2):
    return Point(*c).buffer(r, 48)


def knob_pt(rot=KNOB_ROT):
    a = math.radians(90 + rot)
    return (CT[0] + ARM_R * math.cos(a), CT[1] + ARM_R * math.sin(a))


def rope_xy():
    """끈 앞모습 점열(드럼 나선은 뺀 열린 선: 드럼→L … T … R→드럼)"""
    own = ROPE["own"]
    pts = [(x, y) for x, y, z in ROPE["pts"]]
    i0 = own.index("드럼")
    i1 = len(own) - 1 - own[::-1].index("드럼")
    return pts[i1 + 1:] + pts[:i0] + [(0.0, YS)]


def front_helix():
    """드럼에 감긴 끈: 앞에서 보이는 반 바퀴마다 한 줄(목록의 목록)"""
    out, cur = [], []
    n = 360
    for i in range(n + 1):
        phi = 2 * math.pi * NT * i / n
        if math.cos(phi) < 0:
            cur.append((GX - GR * math.sin(phi), YS - PITCH * phi / (2 * math.pi)))
        elif cur:
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    return out


def cross_point():
    """엇걸이 교차점(위 두 가닥이 만나는 곳)"""
    a, b = ROPE["tTR"], ROPE["tLT"]
    u = _cross_t(a[0], a[1], b[0], b[1])
    return (a[0][0] + (a[1][0] - a[0][0]) * u, a[0][1] + (a[1][1] - a[0][1]) * u)


# ═════════════════ 그림 ═════════════════
def draw_assembly():
    f = K.Fig(1020, 880)
    f.at(372, 825, 4.3)
    f.text(20, 26, "004 같은 평면의 직각 전동 — 뒤판 앞에서 본 모습(세워 놓은 자세)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 고무 끈, 파란 이름 = 꼬치를 꽂는 구멍", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("D", "R"))
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    # 풀리
    f.printed(t_front())
    f.path(Point(*CT).buffer(T_RB, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(LineString([CT, knob_pt()]).buffer(ARM_W / 2, 32).difference(Point(*CT).buffer(K.TURN_D / 2, 32)))
    for c in (CL, CR):
        f.printed(g_front(c))
        f.path(Point(*c).buffer(G_RB, 64), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    # 드럼 + 위 꼬치
    f.printed(drum_front())
    f.path(pegs_front(), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(stand_front())
    f.skewer_side(GX, Y_D0 - 0.01, Y_D0 + 0.01, K.SKEWER_D)
    f.skewer_side(GX, Y_TOP, SK_D_LEN, K.SKEWER_D)
    f.path(box(GX - K.RING_OD / 2, RING_TOP_Y0, GX + K.RING_OD / 2, RING_TOP_Y0 + 2), "#ffffff", "#c2410c", 1.0, 0.95)  # 위 2 mm 고리
    # 앞 고리, 꼬치 끝, 손잡이
    for c in (CT, CL, CR):
        f.path(Point(*c).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
    f.path(Point(*knob_pt()).buffer(K.SKEWER_D / 2 + 0.6, 32), "#c8a165", "#6b4f2a", 1.0)
    # 끈(풀리 둘레 + 아랫가닥 + 드럼 감김)
    f.polyline(rope_xy(), "#8b5a2b", 1.8)
    for seg in front_helix():
        f.polyline(seg, "#8b5a2b", 1.8)
    for h in (HT, HL, HR):
        x, y = K.hole(h)
        f.skewer_end(x, y, h, dy=-8.2)
    # 움직임 화살표
    f.arc_arrow(CT[0], CT[1], ARM_R + ARM_W / 2 + 3.5, 130, 200)
    f.text(CT[0] - 30, CT[1] + 20, "손잡이를", "s", "end")
    f.text(CT[0] - 30, CT[1] + 16, "반시계로 돌려요", "s", "end")
    f.arc_arrow(CL[0], CL[1], G_RO + 3, 150, 30)
    f.arc_arrow(CR[0], CR[1], G_RO + 3, 150, 30)
    f.text(CL[0], CL[1] + G_RO + 6, "시계", "s")
    f.text(CR[0], CR[1] + G_RO + 6, "시계", "s")
    # 이름표
    f.label(CT[0] + T_RO - 3, CT[1] - 8, 36, 112, "구동 풀리 T", anchor="start")
    f.label(CL[0] - G_RO + 1, CL[1] + 3, -66, 66, "안내 풀리 L", anchor="start")
    f.label(CR[0] + G_RO - 3, CR[1] - 6, 38, 26, "안내 풀리 R", anchor="start")
    f.label(GX + RF - 1, 36, 20, 16, "드럼(서서 돌아요)", anchor="start")
    cx, cy = cross_point()
    f.label(cx, cy, -66, 104, "X 자로 엇걸려요", anchor="start")
    f.label(GX - K.SKEWER_D / 2, Y_TOP + 4, -14, 58, "드럼 축 꼬치", anchor="end")
    f.label(GX + 3, 29, 18, 4, "끈 3 바퀴(나선 홈)", anchor="start")
    f.label(GX + COLLAR_R, 14, 24, 8, "드럼 받침(발 + 기둥)", anchor="start")
    # 범례(오른쪽)
    x0 = 735
    y = 84
    for ln in ["꼬치 자르기", f"{SK_T} mm × 1 (K12)", f"{SK_G} mm × 2 (E3, Q4)", f"{SK_D_LEN} mm × 1 ({HOLE_G})", f"{PEG_LEN} mm × 2 (바닥 J2, L2)", f"{HANDLE_LEN} mm × 1 (손잡이)",
               "고리", f"4 mm × {RINGS[4]}, 2 mm × {RINGS[2]}",
               "끈", f"둥근 고무 끈 Ø1.5, {math.ceil(CUT_CM / 5) * 5:.0f} cm 1줄",
               "속도비 T : 드럼 = 1 : 2.06"]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 15
    # 위에서 본 모습(가로 = x, 세로 = 앞뒤: 아래가 앞). 뒤판 뒷면 z = −21 → 위 가장자리
    f.text(735, 262, "위에서 본 모습(드럼 자리)", "t", "start", px=True)
    f.at(860, 282, 3.4)

    def vy(z):
        return -(z - SK_Z0)
    f.path(box(-30, vy(K.BOARD_FRONT), 30, vy(SK_Z0)), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(GX - FOOT_HX, vy(GZ + FOOT_HZ), GX + FOOT_HX, vy(GZ - FOOT_HZ)), "#fff3df", "#c2410c", 1.0)
    for sg in (-1, 1):
        f.path(Point(GX + sg * PEG_DX, vy(GZ)).buffer(K.SKEWER_D / 2, 24), "#c8a165", "#6b4f2a", 0.9)
    f.path(Point(GX, vy(GZ)).buffer(RF, 64), "#fde9cf", "#c2410c", 1.0, 0.8)
    f.printed(Point(GX, vy(GZ)).buffer(RC, 64), 0.85)
    f.path(Point(GX, vy(GZ)).buffer(K.SKEWER_D / 2, 32), "#c8a165", "#6b4f2a", 1.0)
    f.polyline([(-30, vy(ZR)), (30, vy(ZR))], "#8b5a2b", 1.8)
    f.text(-29, vy(SK_Z0) + 2.0, "뒤판", "s", "start")
    f.text(30, vy(ZR) + 1.5, "끈 평면", "s", "end")
    f.arc_arrow(GX, vy(GZ), RF + 2.5, 20, 160)
    f.text(GX + RF + 4, vy(GZ) - 1.5, HOLE_G, "s", "start")
    f.text(0, vy(GZ) - RF - 6, "위에서 보면 반시계", "s")
    # 옆에서 본 T 축(가로 = 앞뒤 z)
    f.text(735, 530, "옆에서 본 T 축 (왼쪽이 뒤판)", "t", "start", px=True)
    f.at(775, 640, 3.0)
    bf, bb = K.BOARD_FRONT, K.BOARD_FRONT - K.BOARD_T
    f.path(box(bb, -24, bf, 24), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(SK_Z0, -2.5, SK_Z0 + SK_T, 2.5), "#d9b47a", "#6b4f2a", 0.9)
    for i in range(N_RING4):
        z0 = bf + 4 * i
        f.printed(box(z0, -5, z0 + 4, 5), 1.0, sw=0.9)
    pul = box(Z_PB, -T_RO, Z_PB + W, T_RO)
    for sg in (-1, 1):
        pul = pul.difference(Polygon([(ZR - GW / 2, sg * T_RB), (ZR - GW / 2 - (GROOVE + .5), sg * (T_RO + .5)),
                                      (ZR + GW / 2 + (GROOVE + .5), sg * (T_RO + .5)), (ZR + GW / 2, sg * T_RB)]))
    f.printed(pul)
    f.printed(box(Z_PB + W, -ARM_W / 2, Z_PB + W + ARM_T, ARM_R + ARM_W / 2))
    f.path(box(Z_PB + W, ARM_R - K.SKEWER_D / 2, Z_PB + W + HANDLE_LEN, ARM_R + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(Z_RING2_T, -5, Z_RING2_T + 2, 5), 1.0, sw=0.9)
    f.path(box(SK_Z0, -2.5, bf, 2.5), "#d9b47a", "#6b4f2a", 0.9)
    f.text(bf - 3, -28.5, "뒤판", "s")
    f.text(bf + 2 * N_RING4, -9.5, f"고리 4 ×{N_RING4}", "s")
    f.text(ZR, -T_RO - 4, "T", "s")
    f.text(Z_RING2_T + 4, -10.5, "고리 2", "s", "start")
    f.text(Z_PB + W + HANDLE_LEN / 2 + 2, ARM_R + 8.5, f"손잡이 꼬치 {HANDLE_LEN} mm", "s")
    f.text(bf + 14, -20.5, f"꼬치 {SK_T} mm", "s")
    return f.save("004-assembly.svg", "004 같은 평면의 직각 전동 조립")


def draw_parts():
    f = K.Fig(1020, 920)
    f.text(20, 26, "004 같은 평면의 직각 전동 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # ── 구동 풀리 T 앞모습 ──
    f.at(150, 235, 4.0)
    title(150, 88, "① 구동 풀리 T 앞모습(1개)")
    f.printed(t_front_local())
    f.path(Point(0, 0).buffer(T_RB, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.dimension(-T_RO, -T_RO - 4.5, T_RO, -T_RO - 4.5, f"Ø{2 * T_RO:g}", off=(0, 12))
    f.label(T_HUB * 0.7, -T_HUB * 0.7, 24, -26, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    f.label(0, ARM_R, 22, 27, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}(축에서 {ARM_R:g})", anchor="start")
    # ── T 옆모습 ──
    f.at(150, 505, 4.0)
    title(150, 385, "T 옆모습(뒷면이 아래)")
    zm = W / 2
    ext = T_RO + 0.5
    run = ext - T_RB
    side = box(-T_RO, 0, T_RO, W)
    for sgn in (-1, 1):
        side = side.difference(Polygon([(sgn * T_RB, zm - GW / 2), (sgn * ext, zm - GW / 2 - run), (sgn * ext, zm + GW / 2 + run), (sgn * T_RB, zm + GW / 2)]))
    side = unary_union([side, box(-ARM_W / 2, W, ARM_W / 2, W + ARM_T)])
    f.printed(side)
    f.dimension(T_RO + 3, 0, T_RO + 3, W, "10", off=(14, 4))
    f.dimension(-T_RO - 3, W, -T_RO - 3, W + ARM_T, "6", off=(-12, 4))
    f.text(0, -9.5, f"홈 바닥 Ø{2 * T_RB:g}, 홈 깊이 {GROOVE:g}, 날 {(W - GW - 2 * GROOVE) / 2:g}", "s")
    # ── 안내 풀리 ──
    f.at(450, 235, 4.0)
    title(450, 88, "② 안내 풀리 L·R(2개, 같은 모양)")
    f.printed(Point(0, 0).buffer(G_RO, 96).difference(K.turn_hole()))
    f.path(Point(0, 0).buffer(G_RB, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.dimension(-G_RO, -G_RO - 4.5, G_RO, -G_RO - 4.5, f"Ø{2 * G_RO:g}", off=(0, 12))
    f.label(2.2, -2.2, 12, -15, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    f.at(450, 505, 4.0)
    title(450, 385, "안내 풀리 옆모습")
    ext = G_RO + 0.5
    run = ext - G_RB
    gs = box(-G_RO, 0, G_RO, W)
    for sgn in (-1, 1):
        gs = gs.difference(Polygon([(sgn * G_RB, zm - GW / 2), (sgn * ext, zm - GW / 2 - run), (sgn * ext, zm + GW / 2 + run), (sgn * G_RB, zm + GW / 2)]))
    f.printed(gs)
    f.dimension(G_RO + 3, 0, G_RO + 3, W, "10", off=(14, 4))
    f.text(0, -8, f"홈 바닥 Ø{2 * G_RB:g}, 홈 깊이 {GROOVE:g}", "s")
    # ── 드럼 옆모습 ──
    f.at(880, 380, 5.0)
    title(850, 88, "③ 드럼(1개) 옆모습 — 세워 뽑아요")
    dr = drum_front()
    dr = affinity.translate(dr, -GX, 0)
    f.printed(dr)
    # 나선 날개(앞면에서 보이는 모양): 왼쪽 → 오른쪽으로 내려가는 띠
    for k in range(0, 5):
        yy = YS - PITCH / 2 - k * PITCH + PITCH / 2   # 앞(φ=π)에서 날개 가운데
        pts = [(-RC + 2 * RC * i / 20, 0) for i in range(21)]
        band = []
        for i in range(21):
            x = -RC + 2 * RC * i / 20
            ph = math.pi / 2 + math.pi * i / 20
            band.append((x, YS - PITCH * ph / (2 * math.pi) - PITCH / 2 - k * PITCH))
        top = [(x, y + RW / 2) for x, y in band]
        bot = [(x, y - RW / 2) for x, y in reversed(band)]
        poly = Polygon(top + bot)
        poly = poly.intersection(box(-RC, LF_TOP, RC, UF_BOT))
        if not poly.is_empty:
            f.path(poly, "#fdba74", "#9a3412", 0.6, 0.9)
    f.dimension(-RF - 4, Y_D0, -RF - 4, Y_TOP, f"{Y_TOP - Y_D0:.1f}", off=(-16, 4))
    f.dimension(-RF, Y_TOP + 4, RF, Y_TOP + 4, f"Ø{2 * RF:g}", off=(0, -6))
    f.dimension(RF + 5, LF_TOP, RF + 5, UF_BOT, f"{UF_BOT - LF_TOP:.1f}", off=(18, 4))
    f.label(-RC, (YS + YE) / 2 + 2, -22, (YS + YE) / 2 + 8, f"나선 날개 {RW:g} 두께", anchor="end")
    f.text(-22, (YS + YE) / 2 + 4.5, f"홈 폭 {PITCH - RW:g} (끈 {ROPE_D:g})", "s", "end")
    f.label(-RC, Y_D0 + 3, -22, Y_D0 + 9, f"코어 Ø{2 * RC:g}", anchor="end")
    f.text(0, Y_D0 - 3.0, f"꼬치 구멍 Ø{K.TURN_D:g} 이 위아래로 뚫려요", "s")
    # ── 받침 ──
    f.at(800, 650, 5.0)
    title(800, 480, "④ 드럼 받침(1개) — 발을 바닥에")
    foot = box(-FOOT_HX, 0, FOOT_HX, FOOT_T)
    col = box(-COLLAR_R, 0, COLLAR_R, STAND_H)
    f.printed(unary_union([foot, col]))
    f.path(box(-K.FIT_D / 2, -0.01, K.FIT_D / 2, STAND_H + 0.01), "#ffffff", "#9a3412", 0.8, 1.0, dash="2 2")
    for sg in (-1, 1):
        f.path(box(sg * PEG_DX - K.FIT_D / 2, -0.01, sg * PEG_DX + K.FIT_D / 2, FOOT_T + 0.01), "#ffffff", "#9a3412", 0.8, 1.0, dash="2 2")
    f.dimension(-FOOT_HX, -3, FOOT_HX, -3, f"{2 * FOOT_HX:g}", off=(0, 12))
    f.dimension(FOOT_HX + 3, 0, FOOT_HX + 3, STAND_H, f"{STAND_H:.2f}", off=(18, 4))
    f.dimension(-COLLAR_R, STAND_H + 3, COLLAR_R, STAND_H + 3, f"기둥 Ø{2 * COLLAR_R:g}", off=(0, -6))
    f.text(0, -9.5, f"구멍 셋 모두 Ø{K.FIT_D:g}(가운데 드럼 꼬치, 양쪽 못 간격 {PEG_DX:g})", "s")
    # ── 표 ──
    y = 590
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_T} mm × 1  T 축", f"{SK_G} mm × 2  안내 풀리 L·R 축", f"{SK_D_LEN} mm × 1  드럼 축(받침 기둥을 지나 바닥판에 세움)", f"{PEG_LEN} mm × 2  받침 고정 못(바닥 J2, L2)",
              f"{HANDLE_LEN} mm × 1  T 손잡이(팔 끝 구멍)", "자른 끝은 사포로 다듬어요"]),
        (40, ["멈춤 고리(공용)", f"4 mm × {RINGS[4]}개 (풀리 뒤 {N_RING4}개씩 ×3)", f"2 mm × {RINGS[2]}개 (풀리 앞 3개, 드럼 위 1개)"]),
        (40, ["사서 쓰는 것", f"둥근 고무 끈 지름 1.5 mm 안팎 {math.ceil(CUT_CM / 5) * 5:.0f} cm 1줄(양 끝을 묶어 고리로)", "",
              "뽑을 부품", "구동 풀리 T + 손잡이 팔 1, 안내 풀리 2(같은 모양), 드럼 받침 1, 드럼 1"]),
    ]
    yy = y
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, yy + 18 * i, ln, "s", "start", px=True)
        yy += 18 * len(lines) + 14
    return f.save("004-parts.svg", "004 같은 평면의 직각 전동 부품")


def draw_steps():
    base = box(-77, 5.5, 77, K.BASE_TOP)
    knob_c = Point(*knob_pt()).buffer(K.SKEWER_D / 2 + 0.4, 24)
    t_g = unary_union([t_front(), LineString([CT, knob_pt()]).buffer(ARM_W / 2, 32)])
    g_l, g_r = g_front(CL), g_front(CR)
    drum_g = drum_front()
    rope_g = unary_union([LineString(rope_xy()).buffer(0.8)] + [LineString(sg).buffer(0.8) for sg in front_helix()])
    rings3 = [ring_front(c) for c in (CT, CL, CR)]
    ax_stack = [("뒤판", K.BOARD_T, "board"), (f"고리4 ×{N_RING4}", 4.0 * N_RING4, "ring")]
    d_skew = box(GX - K.SKEWER_D / 2, 0, GX + K.SKEWER_D / 2, SK_D_LEN)
    d_stand = unary_union([stand_front(), pegs_front()])
    d_ring2 = box(GX - K.RING_OD / 2, RING_TOP_Y0, GX + K.RING_OD / 2, RING_TOP_Y0 + 2)
    pre = [base, d_stand, d_skew]
    steps = [
        dict(cap=f"꼬치 {SK_T} mm 를 K12 에, {SK_G} mm 를 E3 와 Q4 에 뒤에서 꽂고, 4 mm 고리를 {N_RING4}개씩 뒤판에 닿게 밀어 넣어요.",
             new=rings3, old=[base], sk=[HT, HL, HR], stack=ax_stack),
        dict(cap=f"받침 발을 바닥판 앞쪽에 얹고 {PEG_LEN} mm 못 2개를 바닥 J2·L2 에 꽂아요. {SK_D_LEN} mm 꼬치를 기둥 가운데(바닥 K2)에 끼워 밑면과 같게 해요.",
             new=[d_stand, d_skew], old=[base] + rings3, sk_old=[HT, HL, HR],
             text=[(GX + 26, 34, HOLE_G), (GX + 26, 14, "받침")]),
        dict(cap="T 는 팔이 앞으로 오게 K12 에, 안내 풀리 둘은 E3 와 Q4 에 끼우고, 꼬치 끝에 2 mm 고리를 끼워요. 풀리와 0.5 mm 띄워요.",
             new=[t_g, g_l, g_r], old=pre, sk_old=[HT, HL, HR],
             stack=ax_stack + [("T", W + ARM_T, "new"), ("", 0.5, "gap"), ("고리2", 2, "ring")]),
        dict(cap=f"드럼을 {HOLE_G} 꼬치에 위에서 끼워 받침 기둥 위에 얹고, 꼬치 끝에 2 mm 고리를 끼워요. 드럼과 0.5 mm 띄워요.",
             new=[drum_g, d_ring2], old=pre + [t_g, g_l, g_r], sk_old=[HT, HL, HR]),
        dict(cap=f"{HANDLE_LEN} mm 꼬치를 T 의 팔 끝 구멍에 앞에서 꽂아 손잡이로 써요. 뒤끝이 팔 뒷면과 같아지게 밀어요.",
             new=[knob_c], old=pre + [d_ring2, drum_g, t_g, g_l, g_r], sk_old=[HT, HL, HR],
             stack=[("T 팔", ARM_T, "old"), (f"손잡이 꼬치 앞으로 {HANDLE_LEN - ARM_T}", HANDLE_LEN - ARM_T, "gap")], stack_title="손잡이 꼬치 옆모습"),
        dict(cap="끈을 T → R → 드럼 3 바퀴 → L → T 로 걸어요. T 와 L·R 사이는 X 자. 팽팽하게 당겨 묶어요.",
             new=[rope_g], old=pre + [d_ring2, drum_g, t_g, g_l, g_r], sk_old=[HT, HL, HR]),
        dict(cap="손잡이를 앞에서 보아 반시계로 돌려요. L·R 은 시계, 드럼은 위에서 보아 반시계로 돌아요.",
             old=pre + [d_ring2, drum_g, t_g, g_l, g_r, rope_g], sk_old=[HT, HL, HR],
             spin=[(CT[0], CT[1], ARM_R + ARM_W / 2 + 3.5, 130, 200), (CL[0], CL[1], G_RO + 3, 150, 30), (CR[0], CR[1], G_RO + 3, 150, 30)],
             text=[(48, 18, "위에서 보면 반시계")]),
    ]
    return K.step_sheet("004-steps.svg", "004 같은 평면의 직각 전동 — 만드는 순서", steps,
                        cols=("D", "R"), rows=(1, 15), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _statics():
    board = bx(-115, 115, 3, 173, -21, -15)
    base = bx(-120, 120, 0, K.BASE_TOP, -48, 48)
    return board, base


def _axle_set():
    """꼬치·고리(무대 좌표)"""
    sk, rg = {}, {}
    for h, ln in ((HT, SK_T), (HL, SK_G), (HR, SK_G)):
        x, y = K.hole(h)
        sk[h] = cyl_z(x, y, SK_Z0, SK_Z0 + ln, K.SKEWER_D / 2)
        r4 = cyl_z(x, y, K.BOARD_FRONT, K.BOARD_FRONT + 4.0 * N_RING4, K.RING_OD / 2)
        z2 = Z_RING2_T if h == HT else Z_RING2
        rg[h] = r4 + cyl_z(x, y, z2, z2 + 2.0, K.RING_OD / 2)
    sk["드럼"] = cyl_y(GX, GZ, 0.0, float(SK_D_LEN), K.SKEWER_D / 2)
    rg["드럼"] = cyl_y(GX, GZ, RING_TOP_Y0, RING_TOP_Y0 + 2.0, K.RING_OD / 2)
    sk["못 L"], sk["못 R"] = peg_asm(-1), peg_asm(1)
    return sk, rg


def check():
    rows = []
    # 1. 속도비와 회전 방향(모델·설계표와 같은가)
    ratio = T_RC / GR
    ratio_model = (0.42 + 0.01) / (0.16 + 0.045 + 0.004)     # RTB / GR (m004.ts)
    ratio_g = T_RC / G_RC
    p = ROPE
    d_in = (S0 := (0.0 - p["tRS"][0][0]))                    # R 밑 → 드럼 뒷면 이동 방향 x (음수 = −X)
    d_out = p["tEL"][1][0] - 0.0                              # 드럼 뒷면 → L 밑
    rows.append(K.row("속도비·방향이 모델과 같음", abs(ratio - ratio_model) / ratio_model < 0.02 and d_in < 0 and d_out < 0,
                      f"T:드럼 = 1:{ratio:.2f} (모델 1:{ratio_model:.2f}), T:안내 = 1:{ratio_g:.2f}. "
                      f"끈이 드럼 뒷면에서 −X 로 흘러 위에서 보면 반시계, T 반시계 → 엇걸이라 L·R 은 시계"))
    # 2. 홈이 끈을 잡는가
    top_t = T_RC + ROPE_D / 2
    top_g = G_RC + ROPE_D / 2
    ok_g = GROOVE >= 2.0 and top_t <= T_RO - 0.5 and top_g <= G_RO - 0.5 and all(
        rope_center(T_RB, d) + d / 2 <= T_RO - 0.3 and rope_center(G_RB, d) + d / 2 <= G_RO - 0.3 for d in (1.0, 1.5, 2.0))
    rows.append(K.row("풀리 홈이 끈을 잡음(깊이 ≥ 2)", ok_g,
                      f"홈 깊이 {GROOVE:g} mm ≥ 2, 끈 윗면 T {top_t:.2f} < {T_RO:.1f}, 안내 {top_g:.2f} < {G_RO:.1f} (끈 지름 2 mm 까지 가능), 날 두께 {(W - GW - 2 * GROOVE) / 2:.1f} mm"))
    # 3. 끈 길이와 늘림
    arcs = {}
    for nm in ("T", "R", "L"):
        arcs[nm] = sum(1 for o in p["own"] if o == nm)
    rows.append(K.row("끈 길이·늘림", 450 < ROPE_LEN < 800 and CUT_CM <= 100,
                      f"가운데선 한 바퀴 {ROPE_LEN:.0f} mm(드럼 {NT} 바퀴 {NT * 2 * math.pi * GR:.0f} 포함). {STRETCH * 100:.0f}% 늘려 걸면 {ROPE_LEN / (1 + STRETCH):.0f} mm + 매듭 여유 {KNOT_EXTRA:.0f} = {CUT_CM * 10:.0f} mm → "
                      f"{math.ceil(CUT_CM / 5) * 5:.0f} cm 사요"))
    # 4. 끈이 헛돌지 않는가(캡스턴 + V 홈 마찰, 낮은 값으로 계산)
    dm = vol(drum_print()) / 1000 * 1.24 * 0.5                  # g (PLA, 채움 약 50%)
    load = 0.4 * dm * 9.81 / 1000 * 0.004 / (GR / 1000)        # N: 드럼이 고리 위에서 도는 마찰을 끈 힘으로 환산(마찰 0.4, 평균 반지름 4 mm)
    load += 3 * 0.15 * 0.004 * 9.81 / 1000 * 8 / (G_RC / 1000) / 1000   # 풀리 셋의 축 마찰(아주 작게)
    t2 = 0.3                                                      # 끈 풀린 쪽 당김 N (고무 끈 8% 늘림의 낮은 값)
    cap_drum = t2 * (math.exp(0.25 * 2 * math.pi * NT) - 1)
    wrap_t = 0.0
    a0 = math.atan2(p["tLT"][1][1] - CT[1], p["tLT"][1][0] - CT[0])
    a1 = math.atan2(p["tTR"][0][1] - CT[1], p["tTR"][0][0] - CT[0])
    wrap_t = (a1 - a0) % (2 * math.pi)
    cap_t = t2 * (math.exp(0.25 / math.sin(math.pi / 4) * wrap_t) - 1)
    rows.append(K.row("끈이 헛돌지 않음", cap_drum >= 20 * load and cap_t >= 20 * load,
                      f"드럼 {dm:.0f} g 를 돌리는 데 드는 끈 힘 약 {load * 1000:.0f} mN. 드럼에 {NT} 바퀴 감겨 {cap_drum:.0f} N 까지, T 홈에 {wrap_t / DEG:.0f}° 감겨 {cap_t:.1f} N 까지 버텨요"
                      f"(마찰계수 0.25, 끈 당김 0.3 N 으로 낮게 계산)"))
    # 5. 끈 평면·드럼 높이
    gr_ok = abs((GZ - GR) - ZR) < 1e-9
    zr_ok = abs((Z_PB + W / 2) - ZR) < 1e-9
    rows.append(K.row("끈 평면이 풀리 홈 가운데·드럼 뒷면에 닿음", gr_ok and zr_ok,
                      f"끈 평면 z {ZR:g}: 풀리 홈 가운데 {Z_PB + W / 2:g}, 드럼 축 z {GZ:g} − 끈 반지름 {GR:g} = {GZ - GR:g}"))
    # 6. 드럼 나선(방향·위상): 끈이 날개 사이 홈에 앉는가
    dm_ok = drum_asm(0.0)
    tube = rope_tube(ROPE_D / 2 - 0.05, rope_path(4.0, 7.5))
    v_ok = vol(tube ^ dm_ok)
    v_bad = vol(tube ^ drum_asm(0.0, mirror=True))
    rows.append(K.row("드럼 나선 홈에 끈이 앉음(방향·높이)", v_ok < 8.0 and v_bad > 5 * max(v_ok, 1.0),
                      f"끈과 드럼이 겹치는 부피 {v_ok:.1f} mm³(반대로 감은 나선이면 {v_bad:.0f} mm³)"))
    # 7. 날개·홈 치수
    gap = PITCH - RW
    rows.append(K.row("나선 홈 폭이 끈보다 넓고 플랜지가 끈을 막음", gap >= ROPE_D + 0.8 and RW >= K.MIN_WALL and LF_TOP + 0.75 <= YE - ROPE_D / 2 + 1e-9 and UF_BOT + DR - (GR - RC) >= YS + ROPE_D / 2,
                      f"홈 폭 {gap:g} ≥ 끈 {ROPE_D} + 0.8, 날개 두께 {RW:g}, 끈 맨 아래 {YE - ROPE_D / 2:.2f} ↔ 아래 플랜지 윗면 {LF_TOP:.2f}, 끈 맨 위 {YS + ROPE_D / 2:.2f} ↔ 위 플랜지 경사 {UF_BOT + (GR - RC):.2f}"))
    # 8. 겹침(풀리 T 의 여러 자세 + 드럼 여러 자세)
    board, base = _statics()
    sk, rg = _axle_set()
    stat_all = [("뒤판", board), ("바닥판", base), ("받침", stand_asm())] + [(f"꼬치 {k}", v) for k, v in sk.items()] + [(f"고리 {k}", v) for k, v in rg.items()]
    guides = [("L", pulley_asm(pulley_g(), *CL)), ("R", pulley_asm(pulley_g(), *CR))]
    tt = pulley_t()
    knob_sk = lambda a: cyl_z(0, 0, W, W + HANDLE_LEN, K.SKEWER_D / 2).translate((0, ARM_R, 0)).rotate((0, 0, a)).translate((CT[0], CT[1], Z_PB))
    worst, where = 0.0, ""
    for a in (KNOB_ROT, 0, 60, 120, 180, 240, 300):
        moving = [("T", pulley_asm(tt, *CT, a)), ("손잡이", knob_sk(a))]
        for nm, m in moving:
            for on, o in stat_all + guides + [("드럼", dm_ok)]:
                if on == "꼬치 " + HT and nm == "손잡이":
                    continue
                v = vol(m ^ o)
                if v > worst:
                    worst, where = v, f"{nm}↔{on} a={a}"
    for a in (0, 45, 90, 135):
        dd = drum_asm(a)
        for on, o in stat_all + guides + [("T", pulley_asm(tt, *CT))]:
            v = vol(dd ^ o)
            if v > worst:
                worst, where = v, f"드럼↔{on} a={a}"
    for on, o in guides:
        for on2, o2 in stat_all:
            v = vol(o ^ o2)
            if v > worst:
                worst, where = v, f"{on}↔{on2}"
    rows.append(K.row("부품 겹침 0 (T 6자세·드럼 4자세)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {where}".rstrip()))
    # 9. 끈이 다른 풀리·꼬치·판에 안 닿음
    pts = p["pts"]
    near, nname = 1e9, ""
    cs = {"T": (CT, T_RO), "L": (CL, G_RO), "R": (CR, G_RO)}
    for (x, y, z), o in zip(pts, p["own"]):
        for k, (c, ro) in cs.items():
            if o == k or (o == "T→R" and k in "TR") or (o == "R→드럼" and k == "R") or (o == "드럼→L" and k == "L") or (o == "L→T" and k in "LT"):
                continue
            d = math.hypot(x - c[0], y - c[1]) - ro - ROPE_D / 2
            if d < near:
                near, nname = d, f"{o}↔{k}"
    others = [("뒤판", board), ("바닥판", base)] + [(f"꼬치 {k}", v) for k, v in sk.items()] + [(f"고리 {k}", v) for k, v in rg.items()] + \
             [("T", pulley_asm(tt, *CT)), ("L", guides[0][1]), ("R", guides[1][1])]
    vworst, vw = 0.0, ""
    for on, o in others:
        v = vol(tube ^ o)
        if v > vworst:
            vworst, vw = v, on
    for a in (0, 45, 90, 135, 180, 225, 270, 315):
        for nm, m in (("T+팔", pulley_asm(tt, *CT, a)), ("손잡이 꼬치", knob_sk(a))):
            v = vol(tube ^ m)
            if v > vworst:
                vworst, vw = v, f"{nm} a={a}"
    rows.append(K.row("끈이 다른 풀리·꼬치·판에 안 닿음", near >= 1.0 and vworst < 0.5,
                      f"끈 가장자리와 다른 풀리 사이 가장 가까운 틈 {near:.1f} mm({nname}), 끈 관과 겹침 {vworst:.2f} mm³ {vw}".rstrip()))
    # 10. 엇걸이 교차: 두 가닥이 서로 비켜 가는가(z 벌어짐) 와 다른 가닥 사이 거리
    segs = {}
    for (x, y, z), o in zip(pts, p["own"]):
        segs.setdefault(o, []).append((x, y, z))
    dmin = 1e9
    for a in ("T→R", "R→드럼", "드럼→L", "L→T"):
        for b in ("T→R", "R→드럼", "드럼→L", "L→T"):
            if a >= b or {a, b} in ({"T→R", "R→드럼"}, {"R→드럼", "드럼→L"}, {"드럼→L", "L→T"}):
                continue
            for q in segs[a]:
                for r in segs[b]:
                    dmin = min(dmin, math.dist(q, r))
    rows.append(K.row("엇걸린 두 가닥이 서로 지나감(교차에서 끈 지름 이상 벌어짐)", dmin >= ROPE_D - 0.05,
                      f"서로 다른 두 가닥 사이 가장 가까운 거리 {dmin:.2f} mm ≥ 끈 {ROPE_D} mm(3D 모델처럼 앞뒤로 비켜 가요. 실제 끈은 살짝 스쳐요)"))
    # 11. 살 두께
    walls = dict(T_바퀴살=SPOKE_W, T_테=T_RB - T_WIN, T_허브=T_HUB - K.TURN_D / 2, T_홈날=(W - GW - 2 * GROOVE) / 2,
                 안내_홈날=(W - GW - 2 * GROOVE) / 2, 안내_허브=G_RB - K.TURN_D / 2, 팔_가장자리=(ARM_W - K.FIT_D) / 2, 팔_두께=ARM_T,
                 드럼_코어=RC - K.TURN_D / 2, 드럼_날개=RW, 드럼_플랜지=FL_RIM,
                 받침_기둥=COLLAR_R - K.FIT_D / 2, 받침_못구멍=PEG_DX - K.FIT_D, 받침_발끝=FOOT_HX - PEG_DX - K.FIT_D / 2, 받침_발=FOOT_T)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    pl = K.min_wall(t_plan())
    pa = K.min_wall(arm_plan())
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9 and (pl is None or pl >= 2.0) and (pa is None or pa >= 2.0),
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). T 창 사이 {pl:.1f} mm, 팔 구멍 사이 {pa:.1f} mm"))
    # 12. 축 자리
    on_ok = all(K.name_of(*K.hole(h)) == h for h in (HT, HL, HR)) and K.hole(HOLE_G) == (GX, GZ) and 0 <= GZ <= 40 and GZ % 10 == 0
    rows.append(K.row("축 자리가 구멍 위", on_ok, f"T {HT}{CT}, L {HL}{CL}, R {HR}{CR}, 드럼 {HOLE_G}(x {GX:g}, z {GZ:g})"))
    # 13. 꼬치 길이
    over_t = SK_Z0 + SK_T - K.BOARD_FRONT
    over_g = SK_Z0 + SK_G - K.BOARD_FRONT
    t_front_end = Z_RING2_T + 2
    g_front_end = Z_RING2 + 2
    d_free = SK_D_LEN - Y_D0                 # 받침 기둥 위로 나온 꼬치
    d_end = SK_D_LEN - (RING_TOP_Y0 + 2)
    knob_tip = Z_PB + W + HANDLE_LEN - K.BOARD_FRONT
    ok_len = (over_t <= 60 and over_g <= 60 and SK_Z0 + SK_T - t_front_end >= 1.0 and SK_Z0 + SK_G - g_front_end >= 1.0
              and d_free <= 40 and d_end >= 2.0 and knob_tip <= 60 and all(s["len"] % 5 == 0 for s in SKEWERS))
    rows.append(K.row("꼬치 길이·외팔 60 mm 이내(끝이 고리를 2 mm 이상 지남)", ok_len,
                      f"T 꼬치 {SK_T} mm: 뒤판 앞으로 {over_t:.0f}(앞 고리 앞 {SK_Z0 + SK_T - t_front_end:.1f} mm 나옴), 안내 {SK_G} mm: 앞으로 {over_g:.0f}(고리 앞 {SK_Z0 + SK_G - g_front_end:.1f}), "
                      f"드럼 {SK_D_LEN} mm: 받침 기둥 위로 {d_free:.1f}(위 고리 밖으로 {d_end:.2f} mm 나옴), 손잡이 꼬치 끝은 뒤판 앞에서 {knob_tip:.0f} mm"))
    # 14. 드럼 받침과 쌓기
    stack_gap = RING_TOP_Y0 - Y_TOP
    grip = K.BASE_TOP + STAND_H
    pegs_ok = all(abs(K.hole(h)[0] - (GX + sg * PEG_DX)) < 1e-9 and abs(K.hole(h)[1] - GZ) < 1e-9 for h, sg in zip(HOLE_PEGS, (-1, 1)))
    rows.append(K.row("드럼 받침: 못 2개로 고정, 기둥이 꼬치를 길게 잡음", pegs_ok and grip >= 15.0 and PEG_LEN >= FOOT_T + K.BASE_T and abs(stack_gap - 0.5) < 1e-9 and FOOT_T >= 2.0,
                      f"발 {2 * FOOT_HX:g}×{2 * FOOT_HZ:g}×{FOOT_T:g} 가 바닥판에 앉고, {PEG_LEN} mm 못 둘({HOLE_PEGS[0]}, {HOLE_PEGS[1]})이 발과 바닥판({FOOT_T + K.BASE_T:g} mm)을 꿰요. "
                      f"꼬치는 바닥판 + 기둥 {grip:g} mm 를 꼭 끼워 잡아요. 기둥 윗면 {Y_D0:.2f} = 드럼 아래 끝, 드럼 {Y_D0:.2f}~{Y_TOP:g} → 틈 {stack_gap:.1f} → 2 mm 고리 → 꼬치 끝 {SK_D_LEN}. "
                      f"T·L·R: 뒤 고리 {4 * N_RING4} mm → 풀리 z {Z_PB:g}~{Z_PB + W:g}"))
    # 15. 손잡이(팔 끝 구멍이 축에서 18 mm 이상, 끈·고리·판에 안 닿음)
    swing = ARM_R + ARM_W / 2
    arm_bot = Z_PB + W                       # 팔 뒷면 z
    cord_top = ZR + ROPE_D / 2 + ROPE_D / 2  # 끈(엇걸이 비켜 감 포함) 맨 앞
    gap_k = (ARM_R - K.FIT_D / 2) - K.RING_OD / 2
    hit_board = CT[1] + swing < K.BOARD_Y[1] and CT[1] - swing > K.BASE_TOP + 20
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 어느 자세에도 끈·고리·판에 안 닿음", ARM_R >= 18.0 and arm_bot - cord_top >= 2.0 and gap_k > 0 and hit_board and ARM_T >= 4,
                      f"손잡이 꼬치 구멍이 축에서 {ARM_R:g} mm, 팔 돌림 반지름 {swing:g}(T 는 {T_RO:.1f}). 팔 뒷면 z {arm_bot:g} 가 끈 맨 앞 {cord_top:.2f} 보다 {arm_bot - cord_top:.1f} mm 앞, "
                      f"앞 고리와 {gap_k:.1f} mm 띄움, 꼬치가 팔 앞으로 {HANDLE_LEN - ARM_T} mm, 꽂힌 깊이 {ARM_T:g} mm"))
    # 16. 구멍 크기·출력판
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05, f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}"))
    # 17. 바닥판 위 드럼이 다른 것과 거리
    dx_guides = min(abs(GX - CL[0]), abs(GX - CR[0])) - RF - G_RO
    rows.append(K.row("드럼 둘레 여유", dx_guides >= 10 and GZ - RF > K.BOARD_FRONT + 2 and GZ - FOOT_HZ > K.BOARD_FRONT + 2,
                      f"드럼 플랜지와 안내 풀리 사이 {dx_guides:.0f} mm, 드럼 뒤쪽과 뒤판 {GZ - RF - K.BOARD_FRONT:.0f} mm"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """조립 좌표: z 는 뒤판 앞면에서 앞으로 잰 거리(앞면 0). 이 파일 입체는 무대 좌표(뒤판 앞면 z = −15)라 AZ 만큼 옮긴다."""
    AZ = -K.BOARD_FRONT

    def mv(m):
        return m.translate((0.0, 0.0, AZ))

    def sk_h(name, ln):
        x, y = K.hole(name)
        return mv(cyl_z(x, y, SK_Z0, SK_Z0 + ln, K.SKEWER_D / 2))

    def ring_h(name, d0, t):
        x, y = K.hole(name)
        return mv((cyl_z(x, y, K.BOARD_FRONT + d0, K.BOARD_FRONT + d0 + t, K.RING_OD / 2)
                   - cyl_z(x, y, K.BOARD_FRONT + d0 - 1, K.BOARD_FRONT + d0 + t + 1, K.RING_D / 2)))

    def ring_v(y0, t):
        return mv(cyl_y(GX, GZ, y0, y0 + t, K.RING_OD / 2) - cyl_y(GX, GZ, y0 - 1, y0 + t + 1, K.RING_D / 2))

    def rope():
        return mv(rope_tube(0.9, rope_path(5.0, 10.0)))

    axes = [(HT, SK_T), (HL, SK_G), (HR, SK_G)]
    kn = mv(cyl_z(0, 0, W, W + HANDLE_LEN, K.SKEWER_D / 2).translate((0, ARM_R, 0)).rotate((0, 0, KNOB_ROT)).translate((CT[0], CT[1], Z_PB)))
    d_skew = mv(cyl_y(GX, GZ, 0.0, float(SK_D_LEN), K.SKEWER_D / 2))
    st = mv(stand_asm())
    return dict(
        turn=0,
        view=dict(az=-30, el=22, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 앞쪽 바닥판 구멍에 드럼을 세울 거예요.", add=[]),
            dict(text=f"뒤판에 풀리 축을 만들어요. 꼬치 {SK_T} mm 를 K12 에, {SK_G} mm 를 E3 에 뒤에서 꼭 끼워요. "
                      f"4 mm 고리를 꼬치마다 {N_RING4}개씩 뒤판 앞면에 붙여 밀어 넣어요(풀리가 뒤판에서 12 mm 떨어져요).",
                 add=[dict(kind="skewer", len=SK_T, at=HT, solid=sk_h(HT, SK_T)), dict(kind="skewer", len=SK_G, at=HL, solid=sk_h(HL, SK_G))]
                     + [dict(kind="ring", t=4, solid=ring_h(h, 4.0 * i, 4)) for h in (HT, HL) for i in range(N_RING4)]),
            dict(text=f"Q4 에도 {SK_G} mm 꼬치를 꼭 끼우고 4 mm 고리 {N_RING4}개를 밀어 넣어요.",
                 add=[dict(kind="skewer", len=SK_G, at=HR, solid=sk_h(HR, SK_G))]
                     + [dict(kind="ring", t=4, solid=ring_h(HR, 4.0 * i, 4)) for i in range(N_RING4)]),
            dict(text=f"드럼 받침을 만들어요. 받침 발을 바닥판 앞쪽에 얹고 {PEG_LEN} mm 꼬치 못 2개를 바닥 J2·L2 에 꽂아 밑면과 같게 해요. "
                      f"그다음 {SK_D_LEN} mm 꼬치를 기둥 가운데 구멍({HOLE_G})에 위에서 꼭 끼워 밑면과 같게 해요. 기둥이 꼬치를 잡아 줘서 기울지 않아요.",
                 add=[dict(kind="print", file="004-stand.stl", solid=st),
                      dict(kind="skewer", len=PEG_LEN, at=HOLE_PEGS[0], solid=mv(peg_asm(-1))),
                      dict(kind="skewer", len=PEG_LEN, at=HOLE_PEGS[1], solid=mv(peg_asm(1))),
                      dict(kind="skewer", len=SK_D_LEN, at=HOLE_G, solid=d_skew)]),
            dict(text="구동 풀리 T 는 팔이 앞으로 오게 K12 꼬치에, 안내 풀리 둘은 E3 와 Q4 꼬치에 끼워요. "
                      "꼬치 끝마다 2 mm 고리를 끼워 풀리와 0.5 mm 띄워요(풀리가 돌게).",
                 add=[dict(kind="print", file="004-drive-pulley.stl", solid=mv(pulley_asm(pulley_t(), *CT, KNOB_ROT))),
                      dict(kind="print", file="004-guide-pulley.stl", solid=mv(pulley_asm(pulley_g(), *CL))),
                      dict(kind="print", file="004-guide-pulley.stl", solid=mv(pulley_asm(pulley_g(), *CR))),
                      dict(kind="ring", t=2, solid=ring_h(HT, Z_RING2_T - K.BOARD_FRONT, 2)),
                      dict(kind="ring", t=2, solid=ring_h(HL, Z_RING2 - K.BOARD_FRONT, 2)),
                      dict(kind="ring", t=2, solid=ring_h(HR, Z_RING2 - K.BOARD_FRONT, 2))]),
            dict(text=f"드럼을 {HOLE_G} 꼬치에 위에서 끼워 받침 기둥 위에 얹고, 꼬치 끝에 2 mm 고리를 끼워 0.5 mm 띄워요. "
                      f"{HANDLE_LEN} mm 꼬치를 T 의 팔 끝 구멍에 앞에서 꽂아 손잡이로 써요(뒤끝이 팔 뒷면과 같게).",
                 add=[dict(kind="print", file="004-drum.stl", solid=mv(drum_asm(0.0))),
                      dict(kind="ring", t=2, solid=ring_v(RING_TOP_Y0, 2)),
                      dict(kind="skewer", len=HANDLE_LEN, solid=kn)]),
            dict(text=f"고무 끈({math.ceil(CUT_CM / 5) * 5:.0f} cm)을 걸어요. T 에서 X 자로 엇걸려 R 로 내려가고, R 을 돌아 드럼 뒷면에서 나선 홈을 따라 3 바퀴 감고, "
                      "L 을 돌아 위로 올라와 T 로 돌아와요. 팽팽히 당겨 양 끝을 작게 묶어요.",
                 add=[dict(kind="buy", label="둥근 고무 끈(지름 1.5 mm) 1줄", solid=rope())]),
            dict(text="손잡이를 앞에서 보아 반시계로 돌려요. L·R 은 시계, 드럼은 위에서 보아 반시계로 돌아요. 끈이 벗겨지면 홈에 다시 앉히고 더 팽팽하게 해요.", add=[]),
        ])
