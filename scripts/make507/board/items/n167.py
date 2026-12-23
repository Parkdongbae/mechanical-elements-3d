# 167 끝없는 나선 홈 원통 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m167.ts, 키트 src/mm507/kit/k167.ts, 설계표 docs/mm507-sheets/167.md 를 따라 만듦.
# 세운 원통 겉면에 한 바퀴를 돌아 닫히는 홈이 있어요. 반 바퀴는 오르막, 반 바퀴는 내리막이에요. 오른쪽의 왕복 막대를 손으로 올렸다 내리면
# 막대의 돌기(스터드)가 홈 벽을 밀어 원통이 늘 한 방향으로 돌아요(한 왕복 = 한 바퀴). 증기 기관에서 크랭크 대신 썼던 장치예요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 z −6~0). 조립 입체는 모두 이 좌표.
# 원통 몸 좌표: 축 = 원점의 y 축. 몸의 각 psi 의 점은 (r cos psi, y, r sin psi). 원통이 phi 돌면(위에서 보아 반시계) 몸 각 psi 의 점이 조립 방향각 psi − phi 에 와요.
# 돌기는 원통의 오른쪽(방향각 0)에 있어서 돌기가 보는 홈 자리는 psi = phi (k167.ts 와 같음).
#
# 홈 모양: 돌기 가운데가 다니는 길 = 오를 때는 위 벽(기울기 S_C), 내릴 때는 아래 벽(기울기 S_C)에 밀려요. 끝(골)에서 막대를 되돌리면 돌기는 곧게 F_DEAD 만큼 간 뒤
# 다음 반 바퀴의 벽에 닿아요. 맞은편 벽의 뾰족한 곳을 M_TIP 만큼 뒤로 물려 두어서, 놀음이 가장 나쁜 쪽이어도 늘 앞으로 가는 벽에 닿아요(기세가 없어도 한 방향).
# 안 쓰는 벽은 골 바로 옆(V_RISE)에서만 물러나 있고 나머지는 쓰는 벽과 나란히 GAP_V 만 떨어져요. 그래서 가운데서 거의 헛돌지 않고, 홈 사이 살의 끝이 뭉툭해 튼튼해요.
import io
import itertools
import math
import re
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, MultiPoint, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 167
NAME = "끝없는 나선 홈 원통"
MODEL = "m167"

DEG = math.pi / 180
TAU = 2 * math.pi

# ═════════════════ 치수 ═════════════════
STROKE = 2 * 0.42 * K.UNIT        # 42.0 막대 행정(모델 그대로)
M_R = 0.225 * K.UNIT              # 11.25 모델 원통 반지름
R = 10.75                         # 원통 반지름(모델 11.25 보다 조금 가늘게: 홈이 가팔라 덜 잠겨요)
GD = 3.0                          # 홈 깊이(모델 0.06 × 50 = 3 그대로)
R_F = R - GD                      # 7.75 홈 바닥 반지름
G_TIP = 0.72                      # 돌기 끝과 홈 바닥 틈
R_T = R_F + G_TIP                 # 8.47 돌기 끝(원통 축에서)
RHO_L = 4.0                       # 홈 사이 살의 뾰족한 끝 둥글림 반지름: 막대를 붙잡고 원통을 돌려 살 끝에 50 뉴턴이 걸려도 견디게 뭉툭함
RHO_S = 1.0                       # 돌기 위아래 모서리 둥글림
STUD_FLAT = 0.6                   # 돌기 위아래 꼭지를 납작하게 자른 반폭: 살 끝과 딱 맞닿아도 뾰족한 점이 아니라 넓은 면으로 받아요
CL_V = 0.4 - 0.4142 * (RHO_L + RHO_S) - STUD_FLAT      # 살의 끝과 돌기 꼭지가 스쳐 지날 때의 높이 틈(둘 다 뾰족한 채로 셈한 값. 자르고 둥글린 뒤 실제로 0.4)
GAP_V = 0.7                       # 가운데 길에서 안 쓰는 벽과 돌기 사이 높이 틈
V_RISE = 0.45                     # 골에서 안 쓰는 벽이 물러난 폭(rad): 좁을수록 벽이 가팔라 쐐기처럼 세게 눌려요
M_ADD = 0.08                      # 뾰족한 끝을 놀음보다 더 물린 여유(rad)
BETA = 0.42                       # 돌기 반각(rad, 뾰족한 채로)
BETA_T = 0.365                    # 돌기 옆 꼭지를 자른 반각

J_R = 3.0                         # 원통 위의 가는 축 반지름
J_CLR = 0.2                       # 축과 구멍 틈(한쪽)
P_CLR = 0.2                       # 왕복 막대 구멍과 안내 기둥 틈(한쪽)
POST_X, POST_Z = 9.0, 20.0        # 안내 기둥 단면(가로, 앞뒤): 앞뒤로 길수록 막대가 덜 비틀리고, 가로로 좁을수록 돌기가 짧아 헛도는 양이 줄어요
POST_CH = 0.8                     # 기둥 모서리 모따기
ROD_W = 2.6                       # 왕복 막대(관) 벽
ROD_HX = POST_X / 2 + P_CLR + ROD_W   # 7.3
ROD_HZ = POST_Z / 2 + P_CLR + ROD_W   # 12.8
XC, ZC = 0.0, 43.0                # 원통 축(모델 x 0 그대로)
XR = 20.0                         # 왕복 막대 가운데 x(모델 0.43 × 50 = 21.5)
E_ROD = XR - XC

# 놀음: 돌기 끝(반지름 R_T)이 원통에 대해 둘레 쪽으로 옮겨질 수 있는 가장 큰 폭(한쪽)
YAW = 1.07 * P_CLR / (POST_Z / 2 - POST_CH)   # (실제 입체를 돌려 잰 값과 검사에서 대조) 막대가 기둥 둘레로 비틀리는 각(가로 벽 틈이 정함)
PLAY1 = YAW * (E_ROD - R_T) + J_CLR
D_PLAY = PLAY1 / R_T              # 놀음이 돌기가 보는 홈 자리를 옮기는 각(한쪽)
M_TIP = 2 * PLAY1 / R_T + STUD_FLAT / R + (RHO_L + RHO_S) * math.sin(math.atan(11.6 / R)) / R + M_ADD      # 놀음 + 둥근 끝을 벗어난 곧은 벽에 닿게 + 여유
S_C = (STROKE - CL_V) / (math.pi + 2 * M_TIP)        # 홈 기울기(mm/rad): 돌기가 벽을 따라가는 곳
F_DEAD = 2 * S_C * M_TIP + CL_V   # 되돌릴 때 원통이 안 도는 막대 거리
H_D = S_C * BETA                  # 돌기 반높이(뾰족한 채로)
TAPER = 0.04                      # 홈 옆벽의 벌어짐: 바깥으로 1 갈 때 위아래로 이만큼 넓어짐(클수록 돌기가 원통을 옆으로 밀어 마찰이 커짐)
R_REF = R_F + 1.5                 # 9.75 위의 치수(살 끝·돌기 높이)를 재는 반지름
TAPER_S = -0.25                   # 돌기의 비탈: 홈 벽보다 덜 벌어지게(막대가 비틀리고 옆으로 놀 때 돌기가 기우는 몫 0.16 보다 큰 차이) → 늘 돌기 끝(홈 깊은 쪽)이 벽에 닿아 홈 사이 살을 뿌리 가까이에서 밂
R_C = R_T + 1.1                   # 10.07 돌기의 비탈이 끝나는 반지름
R_CMAX = R_T + J_CLR + P_CLR + 0.20      # 돌기가 벽을 미는 가장 바깥 자리(놀음과 닿는 띠의 폭까지, 원통 반지름. 입체로 확인)
R_K = R_CMAX + 0.15               # 이보다 바깥(돌기가 미는 자리 밖)의 홈 벽은 45도로 벌어짐: 세워 뽑을 때 아래로 매달린 살 끝이 덜 뜨고, 돌기도 뿌리로 갈수록 굵어질 자리가 생김
R_S = R_K + 0.55                  # 돌기가 45도로 굵어지기 시작하는 반지름(두 틈만큼 가까워져도 벌어진 벽에 안 닿게)


def flare(r):
    """홈 벽이 반지름 r 에서 위아래로 벌어진 양"""
    return TAPER * (r - R_REF) + np.maximum(r - R_K, 0.0)


def stud_flare(r):
    return flare(R_T) + TAPER_S * (min(r, R_C) - R_T) + max(r - R_S, 0.0)


FOOT_Y0, FOOT_T = K.BASE_TOP, 6.0
FOOT_Y1 = FOOT_Y0 + FOOT_T        # 14
CONE_H, CONE_R = 0.8, 0.6         # 위 받침 꼭지: 높이, 납작한 끝 반지름(굴대 끝이 여기에만 닿아 덜 걸려요). 아래 축의 납작한 끝도 같은 반지름
PIN_R = 4.0                       # 바닥 틀에 선 아래 축 반지름
PIN_Y1, PIN_CONE = 25.7, 5.4      # 바닥 틀에 선 아래 축: 꼭대기, 끝이 뾰족해지는 높이(원통 속 천장에 꼭대기만 닿아요)
SOC_R1 = 0.9                      # 원통 아래 구멍 천장의 반지름(구멍은 45도로 좁아져 받침 없이 뽑혀요)
DR_Y0, DR_Y1 = 16.0, 101.0        # 원통 몸(길이 85 = 모델 1.7 × 50)
ROD_BOT = FOOT_Y1 + 1.0           # 15 왕복 막대가 가장 낮을 때 아래 끝
ROD_L = 84.0
STUD_Y = 29.0                     # 막대 아래 끝에서 돌기 가운데까지
Y_LO = ROD_BOT + STUD_Y           # 44 돌기 가장 낮은 높이
Y_HI = Y_LO + STROKE              # 86
AX_PLAY = 0.4                     # 원통 위아래 놀음
SH_GAP = 1.0
SH_Y0 = ROD_BOT + STROKE + ROD_L + SH_GAP      # 142 위 받침판 밑면(막대가 가장 높을 때 + 1)
SOCK = 8.5                        # 굴대·기둥이 들어가는 막힌 구멍 깊이
SH_T = SOCK + 6.5                 # 15
SH_Y1 = SH_Y0 + SH_T
J_Y1 = SH_Y0 + SOCK - CONE_H - AX_PLAY         # 위 굴대 끝
NECK_R = 7.0
POST_Y1 = SH_Y0 + SOCK - 0.3
POST_FIT = 0.12                   # 기둥 끝과 위 받침판 구멍 틈(한쪽)
FL_T = 7.0                        # 위 받침판 뒤 날개 두께
TP_T = 5.5                        # 위 받침판 윗판 두께
FL_Y0 = 138.0                     # 날개의 넓은 곳 밑
SH_PEGS = ("H6", "I6", "I9", "I14", "N14")     # 앞쪽이 위로 밀릴 때(살 끝에 걸려 원통이 위로 50 뉴턴) 지레가 길도록 왼쪽 다리 아래에 둘
FOOT_PEGS = ("바닥 L2", "바닥 L5")
PEG_LEN = 15


# ═════════════════ 돌기·홈(펼친 면: psi, 높이) ═════════════════
def stud_poly():
    """돌기 단면(가운데 원점, 반시계): 위아래 면의 기울기가 홈 벽과 같은 마름모, 위아래 꼭지는 납작하게 자르고 모서리를 둥글림, 옆 꼭지도 자름. 가로 = 각(rad), 세로 = 높이"""
    d = Polygon([(-BETA * R, 0), (0, -H_D), (BETA * R, 0), (0, H_D)])
    h = H_D - STUD_FLAT * S_C / R
    d = d.intersection(box(-9, -h, 9, h)).buffer(-RHO_S, 64).buffer(RHO_S, 32).intersection(box(-BETA_T * R, -9, BETA_T * R, 9))
    d = orient(d.simplify(0.002))
    return [(x / R, y) for x, y in list(d.exterior.coords)[:-1]]


def _sharp():
    return [(-BETA, 0.0), (0.0, -H_D), (BETA, 0.0), (0.0, H_D)]


def band_poly():
    """돌기 가운데가 있을 수 있는 곳(펼친 면, 높이 0 = 가장 낮은 자리), 두 바퀴 넘게"""
    up, lo = [], []
    for k in range(-1, 3):
        a = TAU * k
        up += [(a - M_TIP, F_DEAD - S_C * M_TIP), (a + math.pi, STROKE)]
        lo += [(a, 0.0), (a + V_RISE, F_DEAD + S_C * V_RISE - GAP_V), (a + math.pi - M_TIP - 0.12, STROKE - S_C * (M_TIP + 0.12) - GAP_V), (a + math.pi - M_TIP, STROKE - F_DEAD + S_C * M_TIP)]
        up += [(a + math.pi + V_RISE, STROKE - F_DEAD - S_C * V_RISE + GAP_V), (a + TAU - M_TIP - 0.12, S_C * (M_TIP + 0.12) + GAP_V)]
    return up, lo


@lru_cache(None)
def groove_curves(n=1440):
    """홈의 아래 벽·위 벽 높이(원통 높이 좌표, psi 0~2π 를 n 칸): 돌기(뾰족한 채)를 길에 쓸어 만든 넓이 → 살 끝을 반지름 RHO_L 로 둥글림"""
    up, lo = band_poly()
    dm = [(a * R, y) for a, y in _sharp()]

    def swept(line, far):
        parts = [Polygon([(a * R, y) for a, y in line] + [(line[-1][0] * R, far), (line[0][0] * R, far)])]
        for p, q in zip(line, line[1:]):
            parts.append(MultiPoint([(c[0] * R + x, c[1] + y) for c in (p, q) for x, y in dm]).convex_hull)
        return unary_union(parts).buffer(RHO_L, 64, join_style=2, mitre_limit=20).buffer(-RHO_L, 64)
    g = swept(up, -30.0).intersection(swept(lo, STROKE + 30.0))
    L, U = [], []
    for i in range(n + 1):
        x = TAU * i / n * R
        s = g.intersection(LineString([(x, -40), (x, 100)]))
        b = s.bounds
        L.append(b[1] + Y_LO)
        U.append(b[3] + Y_LO)
    L[-1], U[-1] = L[0], U[0]
    return np.linspace(0, TAU, n + 1), np.array(L), np.array(U)


def _interp(which, psi):
    us, L, U = groove_curves()
    return np.interp(np.mod(psi, TAU), us, L if which == "L" else U)


@lru_cache(None)
def cspace(n=7200):
    """실제 돌기 윤곽이 실제 홈 벽에 닿는 돌기 가운데 높이의 아래·위 한계(원통 높이 좌표): (psi, 아래, 위)"""
    ps = np.linspace(0, TAU, n + 1)
    lo, hi = np.full(n + 1, -1e9), np.full(n + 1, 1e9)
    P = stud_poly()
    pts = []
    for (a0, b0), (a1, b1) in zip(P, P[1:] + P[:1]):
        k = max(1, int(math.hypot((a1 - a0) * R, b1 - b0) / 0.05))
        pts += [(a0 + (a1 - a0) * i / k, b0 + (b1 - b0) * i / k) for i in range(k)]
    for a, b in pts:
        lo = np.maximum(lo, _interp("L", ps + a) - b)
        hi = np.minimum(hi, _interp("U", ps + a) - b)
    return ps, lo, hi


R_SET = (R_T, R_T + 0.5, R_C, R_S, R)           # 돌기와 벽이 만나는 반지름(돌기 끝 ~ 비탈 끝, 모두 봄)


@lru_cache(None)
def eff_limits(sh, rad=0.0, n=7200):
    """막대를 sh × YAW 만큼 비틀고(돌기가 앞뒤로) 원통을 반대로 J_CLR 만큼 옮겼을 때 돌기 가운데 높이의 한계. rad = 막대와 원통 사이가 벌어진 양(−1~1 곱하기 두 틈).
    돌기 겉의 점마다 옮긴 자리를 원통 좌표로 바꿔 셈"""
    ps = np.linspace(0, TAU, n + 1)
    L, U = np.full(n + 1, -1e9), np.full(n + 1, 1e9)
    P = stud_poly()
    c, s = math.cos(sh * YAW), math.sin(sh * YAW)
    for (a0, b0), (a1, b1) in zip(P, P[1:] + P[:1]):
        k = max(1, int(math.hypot((a1 - a0) * R, b1 - b0) / 0.1))
        for i in range(k):
            a, b = a0 + (a1 - a0) * i / k, b0 + (b1 - b0) * i / k
            for r in R_SET:
                x, z = r * math.cos(a) - E_ROD, r * math.sin(a)
                x, z = E_ROD + rad * (J_CLR + P_CLR) + x * c + z * s, -x * s + z * c + sh * J_CLR
                bb = b + stud_flare(r) * math.copysign(1.0, b)
                rr = math.hypot(x, z)
                q = ps + math.atan2(z, x)
                L = np.maximum(L, _interp("L", q) - flare(rr) - bb)
                U = np.minimum(U, _interp("U", q) + flare(rr) - bb)
    return L, U


SKIN = 0.008                      # 닿기 직전(벽에서 이만큼 떨어진 자세)을 닿은 것으로 봄: 입체 겹침 셈의 잔값을 빼려고


def walk(shifts, cycles=2, dy=0.01, amp=1.0, phi0=0.0, rad=0.0):
    """막대를 천천히 올렸다 내리며(기세 없음) 원통이 벽에 밀린 만큼만 도는 셈. shifts = 반 왕복마다의 놀음(−1~1, 돌아가며 씀).
    amp < 1 이면 끝까지 안 가고 되돌림. 돌려줌: [(높이, phi)] 와 끝마다의 (높이, phi)"""
    ps, _, _ = cspace()
    h = ps[1]
    n = len(ps) - 1
    lim = {s: (lambda q: (q[0] + SKIN, q[1] - SKIN))(eff_limits(s, rad)) for s in set(shifts)}
    i = int(round(phi0 / h))                       # 원통 각(칸)
    y = Y_LO + 0.3
    rec, ends = [(y, i * h)], []
    for half in range(2 * cycles):
        L, U = lim[shifts[half % len(shifts)]]
        up = half % 2 == 0
        gone = 0.0
        while True:
            yn = y + (dy if up else -dy)
            lim_ = U if up else L
            bad = lambda j: (yn > lim_[j % n] + 1e-9) if up else (yn < lim_[j % n] - 1e-9)   # noqa: E731
            if bad(i):
                f = next((k for k in range(1, 60) if not bad(i + k)), None)
                b = next((k for k in range(1, 60) if not bad(i - k)), None)
                if f is None and b is None:
                    break                                 # 골에 꽉 참 = 막대 끝
                i += f if (b is None or (f is not None and f <= b)) else -b
            y = yn
            gone += dy
            rec.append((y, i * h))
            if amp < 1.0 and gone >= amp * STROKE:
                break
        ends.append((y, i * h))
    return rec, ends


def dead_travel(sh=(0.0,)):
    """되돌릴 때 원통이 안 도는 막대 거리(위 끝, 아래 끝): 원통이 0.5도 돌기까지"""
    rec, ends = walk(sh, 3)
    a = np.array(rec)
    out = []
    k = 0
    for ye, pe in ends[:-1]:
        k = next(i for i in range(k, len(a)) if a[i][0] == ye and a[i][1] == pe)
        j = next((i for i in range(k + 1, len(a)) if abs(a[i][1] - pe) > 0.5 * DEG), None)
        if j is not None:
            out.append(abs(a[j][0] - ye))
    return out


# ═════════════════ 입체 도우미 ═════════════════
def tf(m, rows):
    return m.transform([[float(v) for v in r] for r in rows])


def _mesh_manifold(v, t):
    v, t = np.asarray(v, np.float32), np.asarray(t, np.uint32)
    m = mf.Manifold(mf.Mesh(vert_properties=v, tri_verts=t))
    return m if m.volume() >= 0 else mf.Manifold(mf.Mesh(vert_properties=v, tri_verts=t[:, ::-1].copy()))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def cyl_y(x, z, y0, y1, r, r2=None, n=96):
    """세운 원기둥·원뿔(축 = y)"""
    return tf(mf.Manifold.cylinder(y1 - y0, r, r if r2 is None else r2, n), [[1, 0, 0, x], [0, 0, 1, y0], [0, -1, 0, z]])


def cyl_z(x, y, z0, z1, r, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def prism_y(g, y0, y1):
    """평면 모양 g(가로 x, 앞뒤 z) 를 높이 y0~y1 로 세운 기둥"""
    return tf(K.prism(affinity.scale(g, 1.0, -1.0, origin=(0, 0)), 0.0, y1 - y0), [[1, 0, 0, 0], [0, 0, 1, y0], [0, -1, 0, 0]])


def teardrop(cx, cy, r, up=1.0, n=48):
    """눕는 구멍: 뽑을 때 위쪽(up = 세로 부호)이 45도 뾰족"""
    s = r / math.sqrt(2)
    return unary_union([Point(cx, cy).buffer(r, n), Polygon([(cx - s, cy + up * s), (cx, cy + up * r * math.sqrt(2)), (cx + s, cy + up * s)])])


def to_print(rows, m):
    p = tf(m, rows)
    b = p.bounding_box()
    return p.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


UP = [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]          # 그대로 세워 뽑기(조립 위 = 출력 위)
FLIP = [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]        # 뒤집어 뽑기


def _watertight(m):
    """build 와 같게 STL 로 저장했다 다시 읽어 물샐틈없는지"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


# ═════════════════ 부품 ═════════════════
@lru_cache(None)
def groove_void(step=4):
    """홈(몸 좌표): 각마다 아래 벽 ~ 위 벽 사이. 두 벽 모두 바깥으로 갈수록 flare 만큼 벌어짐"""
    us, L, U = groove_curves()
    us, L, U = us[:-1:step], L[:-1:step], U[:-1:step]
    ro = R + 1.0
    V = []
    for a, lo, hi in zip(us, L, U):
        for r, y in ((R_F, lo - flare(R_F)), (R_K, lo - flare(R_K)), (ro, lo - flare(ro)), (ro, hi + flare(ro)), (R_K, hi + flare(R_K)), (R_F, hi + flare(R_F))):
            V.append((r * math.cos(a), y, r * math.sin(a)))
    n, P = len(us), 6
    T = []
    for i in range(n):
        for p in range(P):
            a, b = i * P + p, i * P + (p + 1) % P
            c, d = ((i + 1) % n) * P + (p + 1) % P, ((i + 1) % n) * P + p
            T += [(a, b, c), (a, c, d)]
    return _mesh_manifold(V, T)


MARK_PSI = math.pi / 2            # 표시 홈 자리: 막대가 맨 아래일 때 정면


@lru_cache(None)
def drum_body():
    """홈 원통(아래에 축 구멍) + 위 목 + 위 굴대(한 몸), 몸 좌표"""
    m = cyl_y(0, 0, DR_Y0, DR_Y1, R, n=251) + cyl_y(0, 0, DR_Y1 - 0.1, SH_Y0 - 1.2, NECK_R)
    m = m + cyl_y(0, 0, SH_Y0 - 1.3, J_Y1, J_R)
    m = m - groove_void()                          # 겉면 조각 수 251 은 홈 조각 각과 겹치지 않게(겹치면 STL 에 가는 틈이 생김)
    c = PIN_R + J_CLR - SOC_R1
    m = m - cyl_y(0, 0, DR_Y0 - 1, PIN_Y1 - c + 0.001, PIN_R + J_CLR) - cyl_y(0, 0, PIN_Y1 - c, PIN_Y1, PIN_R + J_CLR, SOC_R1)
    return m - bx(-1.1, 1.1, DR_Y1 - 12.0, DR_Y1 + 1, R - 1.0, R + 1)       # 표시 홈(위쪽 맨 몸, 앞)


def drum_solid(phi=0.0, dy=0.0, dx=0.0, dz=0.0):
    c, s = math.cos(phi), math.sin(phi)            # 몸 각 psi → 방향각 psi − phi
    return tf(drum_body(), [[c, 0, s, XC + dx], [0, 1, 0, dy], [-s, 0, c, ZC + dz]])


def drum_print():
    return to_print(UP, drum_body())


def post_plan(gr=0.0):
    a, b, c = POST_X / 2, POST_Z / 2, POST_CH
    p = Polygon([(-a + c, -b), (a - c, -b), (a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c)])
    return p.buffer(gr, join_style=2) if gr else p


def helix_block(poly, r0, r1, t0=0.0, t1=0.0):
    """펼친 면의 볼록 다각형(psi, 높이)을 원통 축에서 r0 ~ r1 까지 반지름 방향으로 민 입체(몸 좌표). t0·t1 = 양 끝에서 위아래로 더 벌어진 양"""
    pts = []
    for (a0, b0), (a1, b1) in zip(poly, poly[1:] + poly[:1]):
        k = max(1, int(math.ceil(abs(a1 - a0) / 0.02)))
        pts += [(a0 + (a1 - a0) * i / k, b0 + (b1 - b0) * i / k) for i in range(k)]
    n = len(pts)
    V = [(r * math.cos(a), y + t * math.copysign(1.0, y), r * math.sin(a)) for r, t in ((r0, t0), (r1, t1)) for a, y in pts] + [(r0, 0.0, 0.0), (r1, 0.0, 0.0)]
    T = []
    for i in range(n):
        j = (i + 1) % n
        T += [(i, j, n + j), (i, n + j, n + i), (2 * n, j, i), (2 * n + 1, n + i, n + j)]
    return _mesh_manifold(V, T)


def stud_solid():
    """돌기(원통 축 원점, 가운데 높이 0)"""
    rs = (R_T, R_C, R_S, (XR - ROD_HX + 0.5) / math.cos(BETA_T))
    return sum((helix_block(stud_poly(), a, b, stud_flare(a), stud_flare(b)) for a, b in zip(rs[1:], rs[2:])), helix_block(stud_poly(), R_T, R_C, stud_flare(R_T), stud_flare(R_C)))


@lru_cache(None)
def rod_local():
    """왕복 막대(가운데 구멍 난 네모 막대) + 돌기. 가운데 = 막대 축, 돌기 가운데 높이 = 0"""
    a, b, c = ROD_HX, ROD_HZ, 1.5
    out = Polygon([(-a + c, -b), (a - c, -b), (a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c)])
    m = prism_y(out.difference(post_plan(P_CLR)), -STUD_Y, ROD_L - STUD_Y)
    return m + stud_solid().translate((-E_ROD, 0, 0))


def rod_solid(y, dx=0.0, dz=0.0):
    return rod_local().translate((XR + dx, y, ZC + dz))


def rod_print():
    return to_print(UP, rod_local())


def foot_pegs_xz():
    return [(x, z + 15.0) for x, z in (K.hole(h) for h in FOOT_PEGS)]


def foot_plan():
    px = foot_pegs_xz()[0][0]
    z0, z1 = foot_pegs_xz()[0][1] - 6.0, foot_pegs_xz()[1][1] + 6.0
    return unary_union([Point(XC, ZC).buffer(J_R + J_CLR + 4.0, 64), box(XC, ZC - ROD_HZ, XR + ROD_HX, ZC + ROD_HZ), box(px - 6, z0, px + 6, z1)])


@lru_cache(None)
def foot_solid():
    """바닥 틀: 바닥판 위 판 + 원통이 도는 아래 축(끝이 뾰족한 둥근 기둥) + 안내 기둥(한 몸)"""
    m = prism_y(foot_plan(), FOOT_Y0, FOOT_Y1) + cyl_y(XC, ZC, FOOT_Y1 - 0.1, PIN_Y1 - PIN_CONE + 0.001, PIN_R) + cyl_y(XC, ZC, PIN_Y1 - PIN_CONE, PIN_Y1, PIN_R, CONE_R)
    m = m + prism_y(affinity.translate(post_plan(), XR, ZC), FOOT_Y1 - 0.1, POST_Y1)
    for x, z in foot_pegs_xz():
        m = m - cyl_y(x, z, FOOT_Y0 - 1, FOOT_Y1 + 1, K.FIT_D / 2)
    return m


def foot_print():
    return to_print(UP, foot_solid())


def shelf_pegs_xy():
    return [K.hole(h) for h in SH_PEGS]


def shelf_xr():
    xs = [p[0] for p in shelf_pegs_xy()]
    return min(xs) - 6.0, max(xs) + 6.0


def shelf_leg():
    """날개의 왼쪽 다리(가로 범위와 아래 끝)"""
    q = [p_ for p_ in shelf_pegs_xy() if p_[1] < FL_Y0]
    return min(p_[0] for p_ in q) - 6.0, max(p_[0] for p_ in q) + 6.0, min(p_[1] for p_ in q) - 6.0


def shelf_back():
    """뒤판에 닿는 면(가로, 높이)"""
    x0, x1 = shelf_xr()
    a, b, y0 = shelf_leg()
    return unary_union([box(x0, FL_Y0, x1, SH_Y1), box(a, y0, b, SH_Y1)])


def shelf_boss():
    return unary_union([Point(XC, ZC).buffer(J_R + J_CLR + 3.0, 64), affinity.translate(post_plan(POST_FIT + 2.6), XR, ZC)])


@lru_cache(None)
def shelf_solid():
    """위 받침판: 윗판 + 막힌 구멍 통 둘(원통 위 굴대, 안내 기둥 끝) + 뒤판에 대는 날개(한 몸)"""
    x0, x1 = shelf_xr()
    top = unary_union([box(x0, 0, x1, FL_T), shelf_boss()]).convex_hull
    m = prism_y(top, SH_Y1 - TP_T, SH_Y1) + prism_y(shelf_boss(), SH_Y0, SH_Y1 - 0.1) + K.prism(shelf_back().intersection(box(-200, 0, 200, SH_Y1 - 0.1)), 0.0, FL_T)
    yb = SH_Y0 + SOCK
    m = m - cyl_y(XC, ZC, SH_Y0 - 1, yb, J_R + J_CLR) + cyl_y(XC, ZC, yb - CONE_H, yb + 0.1, CONE_R, CONE_R + CONE_H + 0.1)
    m = m - prism_y(affinity.translate(post_plan(POST_FIT), XR, ZC), SH_Y0 - 1, yb)
    for x, y in shelf_pegs_xy():
        m = m - K.prism(teardrop(x, y, K.FIT_D / 2, -1.0), -1.0, FL_T + 1.0)
    return m


def shelf_print():
    return to_print(FLIP, shelf_solid())


def foot_peg(i):
    x, z = foot_pegs_xz()[i]
    return cyl_y(x, z, 0.0, PEG_LEN, K.SKEWER_D / 2, n=32)


SK_BACK = -K.BOARD_T - 2.0


def shelf_peg(i):
    x, y = shelf_pegs_xy()[i]
    return cyl_z(x, y, SK_BACK, SK_BACK + PEG_LEN, K.SKEWER_D / 2, n=32)


@lru_cache(None)
def board_solid():
    b = bx(*K.BOARD_X, K.BASE_TOP, K.BOARD_Y[1], -K.BOARD_T, 0)
    for x, y in shelf_pegs_xy():
        b = b - cyl_z(x, y, -K.BOARD_T - 1, 1, K.FIT_D / 2)
    return b


@lru_cache(None)
def base_solid():
    b = bx(-120, 120, 0, K.BASE_TOP, -33, 63)
    for x, z in foot_pegs_xz():
        b = b - cyl_y(x, z, -1, K.BASE_TOP + 1, K.FIT_D / 2)
    return b


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": base_solid(), "바닥 틀": foot_solid(), "위 받침판": shelf_solid()}
    for i, h in enumerate(FOOT_PEGS):
        d["고정 꼬치 " + h] = foot_peg(i)
    for i, h in enumerate(SH_PEGS):
        d["고정 꼬치 " + h] = shelf_peg(i)
    return d


# ═════════════════ 힘·끼임(모든 접촉에 같은 마찰) ═════════════════
HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1      # 층 사이 9.09, 층과 나란한 굽힘 13.6, 꼬치 31.8
LOCK_NEED = 0.77
FILL = 0.6
PLA = 1.24e-3                     # g/mm³
J_YB = (DR_Y0 + PIN_Y1 - PIN_CONE) / 2        # 아래·위 굴대 받침 가운데 높이
J_YT = (SH_Y0 + J_Y1) / 2


def weight_n(m):
    return m.volume() * PLA * FILL * 9.81e-3


def wall_q(mu, r, S=None):
    """홈 벽이 돌기에 막대 방향으로 1 을 줄 때 둘레 방향으로 주는 힘(벽은 높이 S_C ÷ 반지름 기울기, 마찰은 미끄러짐을 거스름). 원통을 돌리는 힘"""
    t = (S or S_C) / r
    return (t - mu) / (1 + mu * t)


def wall_rad(mu, r, S=None):
    """막대 방향 힘 1 마다 벽 비탈이 원통과 막대를 떼어 놓는 힘"""
    return TAPER / (1 + mu * (S or S_C) / r)


def drum_margin(mu, y, r, A=1.0, w=0.0, S=None):
    """돌기가 원통을 막대 방향으로 A 만큼 밀 때 돌리는 힘 − 마찰(받침 꼭지 + 위·아래 굴대 옆면) (뉴턴밀리미터). w = 꼭지에 더 얹히는 무게"""
    q = wall_q(mu, r, S) * A
    L = J_YT - J_YB
    f = (y - J_YB) / L
    c = A * r / L                                  # 축에서 벗어난 미는 힘이 원통을 눕히려는 짝힘
    p = wall_rad(mu, r, S) * A                     # 벽 비탈이 원통을 옆으로 미는 힘
    n = J_R * math.hypot(q * f, c + p * f) + PIN_R * math.hypot(q * (1 - f), c + p * (1 - f))
    return q * r - mu * (CONE_R * (A + w) + n)


CONTACT_R = tuple(np.linspace(R_T - J_CLR - P_CLR, R_CMAX, 7))   # 돌기가 한 점으로만 닿을 수 있는 반지름 모두


@lru_cache(None)
def drum_lock(S=None):
    """원통이 잠기기 시작하는 마찰 계수: 접촉 반지름·높이 모두 중 가장 나쁜 곳. 짐은 원통 무게(꼭지에)만 있고 손이 1 뉴턴만 밀 때"""
    w = weight_n(drum_body())
    best = (9.0, None)
    for r in CONTACT_R:
        for y in np.linspace(Y_LO, Y_HI, 9):
            lo, hi = 0.0, 2.0
            for _ in range(40):
                m = (lo + hi) / 2
                lo, hi = (m, hi) if drum_margin(m, y, r, 1.0, w, S) > 0 else (lo, m)
            if lo < best[0]:
                best = (lo, (float(r), float(y)))
    return best


YAW_W = POST_Z - 2 * POST_CH      # 비틀릴 때 기둥 옆면이 닿는 폭(앞뒤)


def hand_points():
    """손가락이 막대 겉에서 밀 수 있는 자리(막대 축에서 x, z): 네 면의 가장자리와 가운데"""
    a, b, c = ROD_HX, ROD_HZ, 1.5
    return [(sx * a, sz * (b - c)) for sx in (-1, 1) for sz in (-1, 0, 1)] + [(sx * (a - c), sz * b) for sx in (-1, 0, 1) for sz in (-1, 1)]


def tilt_dirs(tilt=15.0, n=24):
    """막대 방향(위·아래)에서 tilt 도까지 비스듬한 손 힘의 방향"""
    out = []
    for s in (1.0, -1.0):
        for t in ((0.0, tilt) if tilt else (0.0,)):
            for k in range(n if t else 1):
                a = TAU * k / n
                out.append((math.sin(t * DEG) * math.cos(a), s * math.cos(t * DEG), math.sin(t * DEG) * math.sin(a)))
    return out


def rod_forces(mu, F, p, A, q, r):
    """손 힘 F(점 p = (x, 막대 아래 끝에서 높이, z))와 돌기에 걸리는 벽 힘(막대 방향 A, 둘레 q·A, 반지름 r)이 있을 때 막대 위·아래 끝에서 기둥이 미는 힘:
    (앞뒤 위·아래, 가로 위·아래, 비틀림 짝). 틈이 있어 끝마다 한쪽 면만 닿음. 기둥은 막대 속에 있어 +쪽으로 미는 힘은 +쪽 안벽에 닿음. 마찰(움직임을 거스름, mu)은 그 닿는 면에 걸려 막대를 기울이는 몫까지 셈"""
    s = -math.copysign(1.0, F[1])                  # 마찰 방향(높이)
    k = s * mu
    Lr = ROD_L
    x, h, z = p
    Ay = -math.copysign(1.0, F[1]) * A             # 벽이 돌기를 되미는 힘(손 반대)
    pr = wall_rad(mu, r) * A                       # 벽 비탈이 막대를 오른쪽으로 미는 힘
    Qz = q * A                                     # 둘레 힘(앞뒤 방향)
    xs = -(E_ROD - r)
    a = POST_Z / 2 + P_CLR
    M = np.array([[1.0, 1.0], [Lr - k * a, -k * a]])
    nz = np.linalg.solve(M, -np.array([F[2] + Qz, h * F[2] - z * F[1] + STUD_Y * Qz]))
    a = POST_X / 2 + P_CLR
    M = np.array([[1.0, 1.0], [-Lr + k * a, k * a]])
    nx = np.linalg.solve(M, -np.array([F[0] + pr, x * F[1] - h * F[0] + xs * Ay - STUD_Y * pr]))
    T = z * F[0] - x * F[2] - xs * Qz
    return nz, nx, 2 * abs(T) / YAW_W


def rod_sum(mu, F, p, A, q, r):
    nz, nx, ny = rod_forces(mu, F, p, A, q, r)
    return float(np.abs(nz).sum() + np.abs(nx).sum() + ny)


def rod_push(mu, F, p, r):
    """손 힘 F 로 돌기가 벽을 미는 힘 A(막대 마찰을 뺀 나머지). 0 이하 = 잠김"""
    q = max(wall_q(mu, r), 0.0)
    lo, hi = 0.0, abs(F[1])
    if abs(F[1]) - mu * rod_sum(mu, F, p, 0.0, q, r) <= 0:
        return 0.0
    for _ in range(30):
        m = (lo + hi) / 2
        w = min(abs(F[1]) - m - mu * rod_sum(mu, F, p, m, sg * q, r) for sg in (1, -1))
        lo, hi = (m, hi) if w > 0 else (lo, m)
    return lo


HAND_H = (0.0, ROD_L / 4, ROD_L / 2, 3 * ROD_L / 4, ROD_L)


@lru_cache(None)
def rod_lock():
    """막대가 기둥에서 잠기기 시작하는 마찰 계수: 손 자리(막대 겉 12곳 × 높이 5곳, 양 끝 포함) × 방향(15도 비스듬한 24방향, 위·아래) 가운데 가장 나쁜 것"""
    best = (9.0, None)
    for F in tilt_dirs():
        for x, z in hand_points():
            for h in HAND_H:
                p = (x, h, z)
                g = lambda m: abs(F[1]) - m * rod_sum(m, F, p, 0.0, 0.0, R)   # noqa: E731,B023
                if g(best[0]) > 0:
                    continue
                lo, hi = 0.0, best[0]
                for _ in range(26):
                    m = (lo + hi) / 2
                    lo, hi = (m, hi) if g(m) > 0 else (lo, m)
                best = (lo, (h, x, z, F))
    return best


@lru_cache(None)
def drive_table(mus=(0.2, 0.3, 0.5, 0.77)):
    """손 10 뉴턴(가장 나쁜 자리·15도)일 때 돌기가 벽을 미는 힘의 최솟값과 원통에 남는 돌림힘의 최솟값"""
    w = weight_n(drum_body())
    out = {}
    for mu in mus:
        a, t = 1e9, 1e9
        for F in tilt_dirs(n=8):
            F = tuple(HAND * f for f in F)
            for x, z in hand_points():
                for h in (0.0, ROD_L / 2, ROD_L):
                    for r in (CONTACT_R[0], R_CMAX):
                        A = rod_push(mu, F, (x, h, z), r)
                        a = min(a, A)
                        t = min(t, min(drum_margin(mu, y, r, A, w) for y in (Y_LO, (Y_LO + Y_HI) / 2, Y_HI)))
        out[mu] = (a, t)
    return out


# ═════════════════ 기세까지 넣은 시간 흉내 ═════════════════
@lru_cache(None)
def time_sim(rps, mu, cycles=2, over=1.0, k_hand=2.0, k_wall=None, dt=2e-5, pat=(0.0,)):
    """손이 막대를 1초에 rps 번 오르내림(끝을 over mm 넘게 밀려 함, 손은 용수철 k_hand 뉴턴/mm·최대 10 뉴턴). 막대·원통의 무게와 기세, 벽 부딪힘, 모든 접촉 마찰 mu.
    pat = 반 왕복마다의 놀음(−1~1, 돌아가며 씀): 되돌린 뒤 반 왕복 시간의 15퍼센트 동안 앞의 놀음에서 새 놀음으로 옮겨 감.
    돌려줌: 반 왕복마다 원통이 돈 각, 거꾸로 돈 가장 큰 각, 벽 힘 최댓값(막대 방향, 둘레 방향)"""
    lo, hi = (q.tolist() for q in cspace(1440)[1:])
    sh0 = sh1 = sh = 0.0
    ev, path = {}, []
    k_wall = k_wall or K_WALL
    n, h = 1440, TAU / 1440
    mr = rod_local().volume() * PLA * FILL * 1e-6              # 뉴턴·초²/mm
    md = drum_body().volume() * PLA * FILL * 1e-6
    I = md * R * R / 2
    amp, mid = STROKE / 2 + over, (Y_LO + Y_HI) / 2
    y, v, ph, w = Y_LO, 0.0, 0.0, 0.0
    phm, back, fmax, qmax = 0.0, 0.0, 0.0, 0.0
    marks, per = [], 1.0 / rps
    steps = int(cycles * per / dt)
    half = steps // (2 * cycles)
    r = R
    W = mr * 9810.0
    tn0 = 1.0 + (S_C / R) ** 2
    for i in range(1, steps + 1):
        t = i * dt
        i_ = (i - 1) % half
        if i_ == 0:
            sh0, sh1 = sh1, pat[(i - 1) // half % len(pat)]
        sh = sh0 + (sh1 - sh0) * min(1.0, i_ / (0.15 * half))
        yh = mid - amp * math.cos(TAU * rps * t)
        F = max(-HAND, min(HAND, k_hand * (yh - y)))
        x = ((ph + sh * D_PLAY) / h) % n                                           # 놀음은 돌기가 보는 홈 자리를 옮김
        j = int(x)
        f = x - j
        ha, hb, la, lb = hi[j], hi[j + 1], lo[j], lo[j + 1]
        U, L = ha + (hb - ha) * f, la + (lb - la) * f
        fy, tq, ax = 0.0, 0.0, 0.0
        if y > U or y < L:
            top = y > U
            s = ((hb - ha) if top else (lb - la)) / h          # 높이/각
            pen = (y - U) if top else (L - y)
            sn = -1.0 if top else 1.0                                              # 벽이 돌기를 미는 높이 쪽
            vn = sn * (v - s * w)                                                  # 떨어지는 빠르기
            A = max(0.0, k_wall * pen - 0.02 * vn)
            tn = s / r
            A *= tn0 / (1.0 + tn * tn)                                             # k_wall 은 비탈이 S_C / R 인 벽을 막대 방향으로 잰 값: 벽에 수직인 단단함이 같도록 가파른 벽에서 고침
            slip = r * w + tn * v                                                  # 벽을 따라 미끄러지는 쪽
            c = max(-1.0, min(1.0, slip / 20.0))
            fy = A * (sn - mu * c * tn)
            tq = r * A * (-sn * tn - mu * c)
            ax = abs(fy)
            fmax, qmax = max(fmax, ax), max(qmax, abs(tq) / r)
            key = (top, j // 8)                                                    # 벽마다 2도 칸으로 나눠 가장 큰 힘을 남김: 홈 벽이 받는 힘(둘레, 높이)
            if key not in ev or fy * fy + (tq / r) ** 2 > ev[key][0]:
                ev[key] = (fy * fy + (tq / r) ** 2, (ph / DEG) % 360.0, y, sh, -tq / r, -fy)
        fr_t = mu * (CONE_R * (ax + md * 9810.0) + PIN_R * abs(tq) / r)
        N = abs(tq) / r + ax * 2 * (E_ROD - r) / ROD_L + abs(tq) / r * 2 * (E_ROD - r) / YAW_W
        v += dt * (F - W + fy) / mr
        dv = dt * mu * N / mr
        v = 0.0 if abs(v) <= dv else v - math.copysign(dv, v)
        w += dt * tq / I
        dw = dt * fr_t / I
        w = 0.0 if abs(w) <= dw else w - math.copysign(dw, w)
        y += v * dt
        ph += w * dt
        phm = max(phm, ph)
        back = max(back, phm - ph)
        if i % half == 0:
            marks.append(ph)
        if i % (half // 30) == 0:
            path.append((y, ph, sh, max(y - U, 0.0) - max(L - y, 0.0)))            # 마지막 = 벽을 눌러 들어간 깊이(위 벽 +, 아래 벽 −)
    return dict(turn=[(b - a) / DEG for a, b in zip([0.0] + marks, marks)], total=ph / DEG, back=back / DEG, fmax=fmax, qmax=qmax, ev=ev, path=path)


K_WALL = 400.0                    # 벽의 단단함(뉴턴/mm): 부품이 휘는 것만 셈한 값(wall_stiffness)보다 훨씬 단단하게 잡아 부딪히는 힘을 크게 봄


def wall_stiffness(E=3500.0):
    """돌기가 벽을 막대 방향으로 밀 때 안내 기둥과 원통이 휘는 것만 셈한 단단함의 최댓값(뉴턴/mm). E = PLA 가 단단한 쪽"""
    Ip, Id = _props(post_plan())[0], math.pi * R_F ** 4 / 4
    out = 0.0
    for y in np.linspace(Y_LO, Y_HI, 15):
        L1, L2 = SH_Y0 - FOOT_Y1, J_YT - J_YB
        a, b, c, d = y - FOOT_Y1, SH_Y0 - y, y - J_YB, J_YT - y
        cmp_ = (a * b) ** 2 / (3 * E * Ip * L1) + (c * d) ** 2 / (3 * E * Id * L2)
        out = max(out, 1 / (cmp_ * (S_C / R) ** 2))
    return out


SIM_RPS, SIM_MU = (0.5, 1.0, 2.0), (0.2, 0.3, 0.5, 0.77)


@lru_cache(None)
def impact_force():
    """1초에 2번 오르내릴 때까지 벽에 부딪히는 가장 큰 힘(막대 방향, 둘레 방향. 마찰 0.2·0.3·0.5, 벽이 K_WALL 만큼 단단할 때와 셈한 만큼만 단단할 때 모두)"""
    q = [time_sim(v, m, k_wall=k) for v in SIM_RPS for m in SIM_MU[:3] for k in (K_WALL, max(wall_stiffness(), 50.0))]
    return max(t["fmax"] for t in q), max(t["qmax"] for t in q)


# ═════════════════ 부러지지 않나 ═════════════════
def _props(g):
    """단면 도심 둘레 2차 모멘트(Iu: 세로 v 로 굽힘, Iv: 가로 u 로 굽힘)와 가장자리 거리"""
    c = g.centroid
    g = affinity.translate(g, -c.x, -c.y)
    Iu = Iv = 0.0
    for p in getattr(g, "geoms", [g]):
        p = orient(p)
        for ring in [p.exterior] + list(p.interiors):
            q = list(ring.coords)
            for (x0, y0), (x1, y1) in zip(q, q[1:]):
                cr = x0 * y1 - x1 * y0
                Iu += cr * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
                Iv += cr * (x0 * x0 + x0 * x1 + x1 * x1) / 12.0
    b = g.bounds
    return Iu, Iv, max(-b[1], b[3]), max(-b[0], b[2])


def slice_y(m, y):
    """수평면으로 자른 단면 → (x, z)"""
    return affinity.scale(K.D.man_slice(tf(m, UP), y), 1.0, -1.0, origin=(0, 0))


def zmin(g):
    """굽힘 단면 계수의 최솟값(방향 15도씩)"""
    c = g.centroid
    g = affinity.translate(g, -c.x, -c.y)
    out = 1e9
    for a in range(0, 180, 15):
        Iu, _, v, _ = _props(affinity.rotate(g, a, origin=(0, 0)))
        out = min(out, Iu / v)
    return out


@lru_cache(None)
def wall_loads(mus=(0.0, 0.2, 0.3, 0.5)):
    """홈 벽과 돌기 사이에 걸리는 힘의 후보 [(이름, 막대 방향 A, 둘레 방향 Q, 마찰)]"""
    out = []
    for mu in mus:
        for r in CONTACT_R:
            q = wall_q(mu, r)
            out.append(("손으로 막대를 10 뉴턴(원통은 붙잡음)", HAND, HAND * q, mu))
            # 원통 겉을 손 10 N 으로 돌리고 막대를 붙잡음: 원통이 돌기를 밀 때 마찰은 반대쪽
            Q = HAND * R / r
            t = S_C / r
            A = Q * (1 - mu * t) / (t + mu)
            out.append(("막대를 붙잡고(50 뉴턴까지) 원통 겉을 10 뉴턴으로 돌림", min(abs(A), HOLD), Q, mu))
            out.append(("막대를 50 뉴턴으로 붙잡고 원통을 돌려 살 끝에 딱 걸림", HOLD, Q, mu))
            out.append(("1초에 2번 빠르게 오르내릴 때 부딪힘", impact_force()[0], max(impact_force()[0] * q, impact_force()[1]), mu))
    return out


def _bend(g, f, M):
    """단면 g 를 힘 방향 f(단위 벡터)로 굽힐 때 꼭짓점 응력의 최댓값(찌그러진 단면이라 두 축이 섞인 몫까지)"""
    c = g.centroid
    g = orient(affinity.translate(g, -c.x, -c.y))
    q = np.array(g.exterior.coords)
    x0, y0, x1, y1 = q[:-1, 0], q[:-1, 1], q[1:, 0], q[1:, 1]
    cr = x0 * y1 - x1 * y0
    Ixx, Iyy = float((cr * (y0 * y0 + y0 * y1 + y1 * y1)).sum() / 12), float((cr * (x0 * x0 + x0 * x1 + x1 * x1)).sum() / 12)
    Ixy = float((cr * (x0 * y1 + 2 * x0 * y0 + 2 * x1 * y1 + x1 * y0)).sum() / 24)
    k = np.linalg.solve(np.array([[Iyy, Ixy], [Ixy, Ixx]]), M * np.array(f))
    return float(np.abs(q @ k).max())


SIM_PATS = ((1.0, -1.0), (-1.0, 1.0))


@lru_cache(None)
def land_cases():
    """홈 벽이 힘을 받는 자세 모두 [(원통 각(도), 돌기 높이, 놀음, 위 벽인가, 둘레 힘, 높이 힘, 이름)]. 힘은 벽이 받는 힘(펼친 면의 + 쪽)
    손: 쓰는 벽과 안 쓰는 벽 모두, 2도마다, 놀음 셋, 그 자리 벽의 실제 기울기로. 막대를 10 뉴턴으로 밀며 원통을 붙잡음, 막대를 50 뉴턴까지 붙잡고 원통 겉을 10 뉴턴으로 앞뒤로 돌림(살의 둥근 끝에서는 쐐기처럼 커져 50 뉴턴이 그대로 걸림)
    빠를 때: 시간 흉내(놀음이 뒤바뀌는 것까지)에서 벽과 자리마다 가장 컸던 힘"""
    ps, _, _ = cspace()
    out = []
    for sh in (-1.0, 0.0, 1.0):
        L, U = eff_limits(sh)
        for i in range(0, len(ps) - 1, 40):
            if U[i] < L[i]:
                continue
            for top, lim in ((True, U), (False, L)):
                a, b = lim[(i - 6) % 7200], lim[(i + 6) % 7200]
                t = (b - a) / (12 * ps[1]) / R_T
                g, t = math.copysign(1.0, t), abs(t)
                for mu in (0.0, 0.2, 0.3, 0.5):
                    Q = HAND * R / R_T
                    for A, Q, nm in ((HAND, HAND * max(t - mu, 0.0) / (1 + mu * t), "막대를 10 뉴턴으로 밀며 원통을 붙잡음"),
                                     (min(Q * max(1 - mu * t, 0.0) / (t + mu + 1e-9), HOLD), Q, "막대를 붙잡고 원통 겉을 10 뉴턴으로 돌림")):
                        out.append((ps[i] / DEG, float(lim[i]), sh, top, (-g if top else g) * Q, A if top else -A, nm))
    for v in SIM_RPS[1:]:
        for m in SIM_MU[:3]:
            for pat in ((0.0,),) + SIM_PATS:
                out += [(a, y, sh, top, q, f, "1초에 2번까지 빠르게 오르내릴 때 부딪힘") for (top, _), (_, a, y, sh, q, f) in time_sim(v, m, pat=pat)["ev"].items()]
    return out


@lru_cache(None)
def land_stress():
    """홈 사이 살(홈 바닥에서 GD 만큼 솟은 벽)이 돌기에 밀려 꺾이는 응력: land_cases 의 자세마다 돌기가 닿는 변을 찾고,
    그 변에서 솟은 높이만큼 퍼진 살뿌리 단면(펼친 모양)을 벽 힘 전체가 닿는 가장 바깥(R_CMAX)을 미는 것으로 굽히고 밀음.
    돌려줌 (굽힘+층밀림, 돌기 높이, 힘 이름), (층밀림만, 돌기 높이, 힘 이름). 굽힘은 층과 나란히 당기지만(반지름 쪽) 층밀림은 층 사이에도 걸려 따로 봄"""
    us, L, U = groove_curves()

    def wall(top, rr):
        e = flare(rr)
        pts = [((u + TAU * k) * rr, h) for k in (-1, 0, 1) for u, h in zip(us[:-1:4], ((U + e) if top else (L - e))[:-1:4])]
        far = DR_Y1 if top else PIN_Y1
        return Polygon(pts + [(pts[-1][0], far), (pts[0][0], far)]).buffer(0)
    walls = {(t, rr): wall(t, rr) for t in (True, False) for rr in (R_F,)}
    P = stud_poly()
    geo, best, shear = {}, (0.0, 0.0, ""), (0.0, 0.0, "")
    for ph, y, sh, top, Q, A, nm in land_cases():
        N = math.hypot(A, Q)
        if N < 1.0:
            continue
        key = (round(ph, 2), round(y, 2), round(sh, 2), top)
        if key not in geo:
            geo[key] = []
            d = sh * D_PLAY
            for rr in (R_F,):                                                   # 살뿌리 = 홈 바닥 반지름
                st_ = Polygon([((ph * DEG + d + a) * rr, y + b + flare(rr) * math.copysign(1.0, b)) for a, b in P])
                w = walls[(top, rr)]
                con = st_.buffer(0.25).intersection(w)      # 벽과 맞닿은 곳
                if con.is_empty:
                    continue
                lev = R_CMAX - rr
                x0, x1 = con.bounds[0], con.bounds[2]
                sl = (lambda q: (q[1] - q[0]) / (x1 - x0))(np.interp(np.mod([x0 / rr, x1 / rr], TAU), us, U if top else L)) if x1 - x0 > 0.3 else 0.0
                a_ = math.atan(sl)                                                        # 닿은 곳의 벽 기울기
                q_ = affinity.rotate(con, -a_ / DEG, origin=(0, 0)).bounds              # 벽을 가로로 눕혀, 벽을 따라 닿은 길이
                ln = q_[2] - q_[0] + 2 * lev
                stp = box(q_[0] - lev, q_[1] - ln, q_[2] + lev, q_[3] + ln)               # 벽 길이로는 솟은 만큼 퍼지고, 살 두께로는 그 길이까지만 버팀
                g = w.intersection(affinity.rotate(stp, a_ / DEG, origin=(0, 0)))
                geo[key].append((max(getattr(g, "geoms", [g]), key=lambda q: q.area), lev))
        for g, lev in geo[key]:
            t = math.sqrt(3) * 1.5 * N / g.area                                           # 층밀림(가장 큰 곳 1.5배)
            best = max(best, (math.hypot(_bend(g, (Q / N, A / N), N * lev), t), float(y), nm))
            shear = max(shear, (t / math.sqrt(3), float(y), nm))
    return best, shear


@lru_cache(None)
def stress_rows():
    rows = []
    # 1 돌기(막대를 세워 뽑아 결이 돌기 길이와 나란함): 반지름마다 실제 단면의 모든 꼭짓점에서 두 방향 굽힘을 더함
    best = (0.0, "", 0.0)
    P = stud_poly()
    for r in np.arange(R_T + 0.3, E_ROD - ROD_HX + 0.001, 0.2):
        pl = Polygon([(a * r, y + stud_flare(r) * math.copysign(1.0, y)) for a, y in P])
        Ih, Iy, _, _ = _props(pl)
        c = pl.centroid
        for nm, A, Q, _ in wall_loads():
            lev = r - (R_T - J_CLR)
            for x, y in list(pl.exterior.coords):
                for sg in (1, -1):
                    best = max(best, (abs(A * lev * (y - c.y) / Ih + sg * Q * lev * (x - c.x) / Iy), nm, float(r)))
    rows.append((f"돌기({best[1]}, 반지름 {best[2]:.1f})", best[0], LIM_P))
    # 2 원통: 아래·위 굴대 두 곳이 받침. 돌기 힘(옆·눕힘)과 겉을 옆으로 미는 손 10 N(모든 높이)을 가장 나쁘게 더함
    L = J_YT - J_YB
    yy = np.arange(DR_Y0 + 0.1, SH_Y0 - 0.05, 0.5)
    body = drum_body()
    Z = [zmin(max(getattr(sl, "geoms", [sl]), key=lambda p: p.area)) for sl in (slice_y(body, y) for y in yy)]
    worst = (0.0, 0.0)
    for y, z in zip(yy, Z):
        m1 = 0.0
        for nm, A, Q, _ in wall_loads():
            for ys in (Y_LO, (Y_LO + Y_HI) / 2, Y_HI):
                a, b = ys - J_YB, J_YT - ys
                mq = abs(Q) * (b * (y - J_YB) if y < ys else a * (J_YT - y)) / L
                mc = A * R * (y - J_YB if y < ys else J_YT - y) / L + TAPER * A * (b * (y - J_YB) if y < ys else a * (J_YT - y)) / L
                m1 = max(m1, math.hypot(mq, mc))
        m2 = HAND * (y - J_YB) * (J_YT - y) / L                                   # 손이 바로 그 높이를 밀 때
        worst = max(worst, ((m1 + m2) / z, float(y)))
    rows.append((f"원통·목·굴대(층마다 잘라 가장 아픈 높이 {worst[1]:.0f})", worst[0], LIM_X))
    ls, lt = land_stress()
    rows.append((f"홈 사이 살의 뿌리({ls[2]}, 돌기 높이 {ls[1]:.0f})", ls[0], LIM_P))
    rows.append((f"홈 사이 살의 층밀림만({lt[2]}, 돌기 높이 {lt[1]:.0f})", lt[0], LIM_X))
    # 3 안내 기둥(세워 뽑음): 두 끝 받침, 손 10 N 이 막대 어디에나 + 돌기 힘의 눕힘·비틂
    Ls = SH_Y0 - FOOT_Y1
    Iu, Iv, cv, cu = _props(post_plan())
    mx = max(HAND * Ls / 4 / (Iu / cv), HAND * Ls / 4 / (Iv / cu))
    A, Q = max(a for _, a, _, _ in wall_loads()), max(abs(q) for _, _, q, _ in wall_loads())
    arm = E_ROD - R_T + J_CLR
    ad = (A * arm / 2 + TAPER * A * Ls / 4) / (Iv / cu) + Q * Ls / 4 / (Iu / cv) + HAND * ROD_HX / 2 / (Iv / cu)
    rows.append(("안내 기둥", mx + ad, LIM_X))
    can = HAND * (POST_Y1 - FOOT_Y1) / min(Iu / cv, Iv / cu)
    rows.append(("안내 기둥 뿌리(위 받침판을 끼우기 전에 끝을 10 뉴턴으로 밂)", can, LIM_X))
    # 4 막대 관: 세워 뽑아 전체 굽힘은 층 사이, 벽 휨은 층과 나란. 전체 굽힘 + 벽 휨(비틀 때 모서리에 걸리는 힘)
    pl = Polygon([(-ROD_HX, -ROD_HZ), (ROD_HX, -ROD_HZ), (ROD_HX, ROD_HZ), (-ROD_HX, ROD_HZ)]).difference(post_plan(P_CLR))
    Iu, Iv, cv, cu = _props(pl)
    rows.append(("왕복 막대 전체 굽힘", HAND * ROD_L / 4 / (Iu / cv) + (A * arm + HAND * ROD_HX) / (Iv / cu) + Q * ROD_L / 4 / (Iu / cv), LIM_X))
    T = Q * arm + HAND * ROD_HX
    n1, n2 = T / YAW_W + (HAND + TAPER * A) / 2 + A * arm / ROD_L, (HAND + Q) / 2 + HAND * ROD_HZ / ROD_L      # 끝 한 곳에서 옆벽(넓은 면)·앞뒤 벽이 받는 힘
    rows.append(("왕복 막대 끝 벽(기둥이 안에서 밀 때, 벽 폭만큼의 길이가 받음)", max(n * (w + ROD_W) / 8 / (w * ROD_W ** 2 / 6) for n, w in ((n1, POST_Z), (n2, POST_X))), LIM_P))
    # 5 위 받침판: 위로 미는 힘 + 손이 앞 끝을 위아래로
    x0, x1 = shelf_xr()
    up = [(HOLD, ZC), (HAND, ZC + POST_Z / 2 + 2.7)]                                # 살 끝에 걸려 원통이 위로 미는 50 뉴턴 + 앞 끝을 드는 손
    m = sum(f * (z - FL_T) for f, z in up)
    rows.append(("위 받침판 윗판", m / ((x1 - x0) * TP_T ** 2 / 6), LIM_P))
    rows.append(("위 받침판 날개 뿌리", sum(f * (z - FL_T / 2) for f, z in up) / ((x1 - x0 - K.FIT_D * 1.42) * FL_T ** 2 / 6), LIM_X))
    a, b, y0 = shelf_leg()
    T = max(peg_pull().values())                                                    # 다리: 아래 두 꼬치가 가장 세게 당길 때 다리 위 끝(날개에 붙는 곳), 그리고 꼬치 구멍 단면
    rows.append(("위 받침판 왼쪽 다리(아래 꼬치 둘이 당길 때)", max(2 * T * (FL_Y0 - y0 - 6.0) / ((b - a) * FL_T ** 2 / 6), 2 * T * (sorted({p_[1] for p_ in shelf_pegs_xy()})[1] - y0 - 6.0) / ((b - a - K.FIT_D * 1.42) * FL_T ** 2 / 6)), LIM_X))
    # 6 아래 축
    q = Q + HAND + A * (R / L + TAPER)
    rows.append(("원통의 아래 축 뿌리(축의 가장 높은 곳을 밀 때)", q * (PIN_Y1 - PIN_CONE - FOOT_Y1) / (math.pi * PIN_R ** 3 / 4), LIM_X))
    rows.append(("위 굴대 통·기둥 통 뿌리", q * SOCK / (2.6 * 9.0 ** 2 / 6 * 2), LIM_X))
    # 7 꼬치
    zs = math.pi * K.SKEWER_D ** 3 / 32
    rows.append(("위 받침판 꼬치(위로 60 뉴턴, 옆으로 10 뉴턴)", (math.hypot(60.0, HAND) / len(SH_PEGS)) * (FL_T / 2 + K.BOARD_T / 2) / zs, LIM_SK))
    rows.append(("바닥 틀 꼬치(옆으로 20 뉴턴)", 20.0 / 2 * (FOOT_T / 2 + K.BASE_T / 2) / zs, LIM_SK))
    return rows


# ═════════════════ 받침판 꼬치 뽑힘(n134 의 peg_pull_multi 그대로) ═════════════════
def peg_pull_multi(poly, pegs, loads):
    """판은 납작이 대여 있고 꼬치만 판을 붙잡음(뽑는 힘만). loads = [((x, y, z), (Fx, Fy, Fz))], z = 판에서 떨어지는 쪽.
    판 둘레(볼록 껍질)의 변 하나를 축으로 들리려 하면 꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 최댓값과 그 변"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    Fz = sum(F[2] for _, F in loads)
    best = (Fz / len(pegs) if Fz > 0 else 0.0, "곧게")
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(p, float) - a, np.array(F, float)))) for p, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(x * x for x in ds)
        T = M * max(ds) / den if den > 0 else float("inf")
        if T > best[0]:
            best = (T, f"변 {k}")
    return best


DIRS26 = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]


@lru_cache(None)
def peg_pull():
    """위 받침판 꼬치: 손 10 뉴턴(26방향)이 막대(어느 높이든 — 옆힘은 기둥 끝이 높이만큼 나눠, 위로 미는 힘은 원통 꼭지로), 위 받침판 앞 끝, 원통 목을 밀 때.
    바닥 틀 꼬치: 같은 손 힘이 기둥 아래와 원통 아래로 가는 몫(들리려는 판을 바닥 꼬치만 잡는다고 봄 — 기둥 위 끝이 위 받침판에 잡혀 옆힘은 나눠 받음)"""
    x0, x1 = shelf_xr()
    pl = shelf_back()
    pegs = shelf_pegs_xy()
    ym = SH_Y0 + SOCK / 2
    out = {"막대를 밀 때(위 받침판)": 0.0, "원통을 밀 때(위 받침판)": 0.0, "위 받침판 앞 끝을 밀 때": 0.0, "막대·원통을 밀 때(바닥 틀)": 0.0}
    q0 = max(wall_q(0.0, r) for r in CONTACT_R)
    L = J_YT - J_YB
    fp = affinity.scale(foot_plan(), 1.0, -1.0, origin=(0, 0))                   # 바닥 틀: (x, −z, 위)
    fpeg = [(x, -z) for x, z in foot_pegs_xz()]
    fm = 0.0
    for d in DIRS26:
        F = tuple(HAND * v for v in d)
        for h in np.linspace(ROD_BOT, SH_Y0 - 1.0, 9):
            f = min(1.0, (h - FOOT_Y1) / (ym - FOOT_Y1))
            for sq in (-1, 0, 1):                                                 # 돌기 둘레 힘(원통 붙잡음·놓음, 두 방향)
                Q = sq * abs(F[1]) * q0
                g = (Y_HI - J_YB) / L
                lo = [((XR, ym, ZC), (F[0] * f, 0.0, F[2] * f)), ((XR, ym, ZC), (0.0, 0.0, Q * g)), ((XC, ym, ZC), (0.0, 0.0, -Q * g)),
                      ((XC, ym, ZC), (abs(F[1]) * R / L * (1 if F[1] > 0 else -1), max(F[1], 0.0), 0.0))]
                out["막대를 밀 때(위 받침판)"] = max(out["막대를 밀 때(위 받침판)"], peg_pull_multi(pl, pegs, lo)[0])
                yb = 0.0
                f2 = 1.0 - f
                lf = [((XR, -ZC, 0.0 + yb + FOOT_T), (F[0] * f2, -F[2] * f2, 0.0)), ((XC, -ZC, J_YB - FOOT_Y0), (0.0, Q * (1 - g), min(F[1], 0.0)))]
                fm = max(fm, peg_pull_multi(fp, fpeg, lf)[0])
        for y in np.linspace(DR_Y0, SH_Y0 - 1.0, 9):
            f = (y - J_YB) / L
            lo = [((XC, ym, ZC), (F[0] * f, max(F[1], 0.0), F[2] * f)), ((XC, ym, ZC), (0.0, 0.0, 0.0))]
            out["원통을 밀 때(위 받침판)"] = max(out["원통을 밀 때(위 받침판)"], peg_pull_multi(pl, pegs, lo)[0])
            fm = max(fm, peg_pull_multi(fp, fpeg, [((XC, -ZC, J_YB - FOOT_Y0), (F[0] * (1 - f), -F[2] * (1 - f), min(F[1], 0.0)))])[0])
        for p in ((XR, SH_Y1, ZC + POST_Z / 2 + 2.7), (XC, SH_Y1, ZC + J_R + J_CLR + 3.0), (x1, SH_Y1, FL_T), (x0, FL_Y0, FL_T), (shelf_leg()[0], shelf_leg()[2], FL_T), (XR, SH_Y0, ZC + 7.0)):
            out["위 받침판 앞 끝을 밀 때"] = max(out["위 받침판 앞 끝을 밀 때"], peg_pull_multi(pl, pegs, [(p, F)])[0])
    out["막대·원통을 밀 때(바닥 틀)"] = fm
    # 막대를 50 뉴턴으로 붙잡고 원통 겉을 손 10 뉴턴(26방향)으로 돌려 돌기가 살 끝에 걸림: 원통이 위로 50 뉴턴(아래로 밀리면 바닥 틀이 바닥판에 눌림)
    g, q = (Y_HI - J_YB) / L, HAND * R / R_T
    k = "막대를 50 뉴턴으로 붙잡고 원통을 돌릴 때(위 받침판)"
    out[k] = 0.0
    for d in DIRS26:
        for sq in (-1, 1):
            for f in (0.0, 0.5, 1.0):
                lo = [((XC, ym, ZC), (HOLD * R / L + HAND * d[0] * f, HOLD, HAND * d[2] * f - sq * q * g)), ((XR, ym, ZC), (0.0, 0.0, sq * q * g))]
                out[k] = max(out[k], peg_pull_multi(pl, pegs, lo)[0])
    return out


# ═════════════════ 입체로 재는 검사 ═════════════════
TOL_V = 0.01                      # 겹침 한계(세제곱 mm)
FING_D, FING_L, FING_NEED = 16.0, 15.0, 13.2
PAIN = 140.0                      # 손가락이 아파지기 시작하는 힘(n130)
PATTERNS = ((0.0,), (1.0, -1.0), (-1.0, 1.0), (1.0, 1.0), (-1.0, -1.0), (1.0, 1.0, -1.0, -1.0), (-1.0, 1.0, 1.0, -1.0))


def bb_apart(a, b):
    p, q = a.bounding_box(), b.bounding_box()
    return any(p[i] > q[i + 3] or q[i] > p[i + 3] for i in range(3))


def ovl(a, b):
    return 0.0 if bb_apart(a, b) else max((a ^ b).volume(), 0.0)


def rod_yaw(y, th):
    """막대를 제 축 둘레로 th(라디안) 비튼 자세. + 면 돌기가 앞(+z)으로"""
    return rod_local().rotate((0, th / DEG, 0)).translate((XR, y, ZC))


@lru_cache(None)
def yaw_real():
    """막대가 기둥 둘레로 실제로 비틀리는 각(입체를 돌려 겹치기 시작하는 곳, 라디안)"""
    lo, hi = 0.0, 0.1
    for _ in range(18):
        m = (lo + hi) / 2
        v = ovl(rod_yaw(60.0, m), foot_solid())
        lo, hi = (m, hi) if v < 1e-4 else (lo, m)
    return lo


@lru_cache(None)
def walks():
    return {p: walk(p, 2) for p in PATTERNS}


@lru_cache(None)
def walks_rad():
    """막대와 원통이 두 틈만큼 가까워지거나(−1) 멀어진(+1) 채로 같은 놀음들"""
    return {(p, q): walk(p, 2, rad=q) for p in PATTERNS for q in (-1.0, 1.0)}


def turns_of(ends):
    a = [0.0] + [p / DEG for _, p in ends]
    return [y - x for x, y in zip(a, a[1:])]


@lru_cache(None)
def landing():
    """되돌린 뒤 돌기가 처음 닿는 벽의 기울기(높이 ÷ 각): 놀음까지 옮긴 벽 한계선의 기울기를 닿는 자리에서 그 뒤 3도까지 0.1도마다 바로 잼. 가운데 가장 완만한 것"""
    out = []
    ps, _, _ = cspace()
    h, n = ps[1], len(ps) - 1
    for w, rad in [(walks()[p], 0.0) for p in PATTERNS] + [(walks_rad()[(p, q)], q) for p in PATTERNS for q in (-1.0, 1.0)]:
        pat = PATTERNS[[id(walks()[p]) if rad == 0.0 else id(walks_rad()[(p, rad)]) for p in PATTERNS].index(id(w))]
        rec, ends = w
        a = np.array(rec)
        k = 0
        for m, (ye, pe) in enumerate(ends[:-1]):
            k = next(i for i in range(k, len(a)) if a[i][0] == ye and a[i][1] == pe)
            j = next(i for i in range(k + 1, len(a)) if abs(a[i][1] - pe) > 0.02 * DEG)
            half = m + 1
            lim = eff_limits(pat[half % len(pat)], rad)[1 if half % 2 == 0 else 0]
            i0 = int(round(a[j][1] / h))
            out += [abs(lim[(i0 + q + 2) % n] - lim[(i0 + q - 2) % n]) / (4 * h) for q in range(0, 61, 2)]
    return min(out)


@lru_cache(None)
def cycle_overlap():
    """한 바퀴 동안 막대·원통과 모든 고정 부품, 막대와 원통 사이의 겹침(쌍마다 따로) 최댓값"""
    S = statics()
    worst, who, n = 0.0, "", 0
    ks = list(S)
    for i, a in enumerate(ks):
        for b in ks[i + 1:]:
            v = ovl(S[a], S[b])
            if v > worst:
                worst, who = v, f"{a}·{b}"
    rec, _ = walks()[(0.0,)]
    for k in range(0, len(rec) // 2, 110):
        y, ph = rec[k]
        mv = {"홈 원통": drum_solid(ph), "왕복 막대": rod_solid(y)}
        n += 1
        prs = [("홈 원통", "왕복 막대", mv["왕복 막대"])] + [(m, s, S[s]) for m in mv for s in S]
        for a, b, sb in prs:
            v = ovl(mv[a], sb)
            if v > worst:
                worst, who = v, f"{a}·{b}"
    return worst, who, n


@lru_cache(None)
def play_overlap():
    """놀음을 가장 나쁜 쪽으로 다 옮긴 입체로 한 바퀴: (겹침 최댓값, 막대를 0.3 mm 더 밀었을 때 겹침의 최솟값(= 정말 닿아 있음), 자세 수, 막 닿을 때 닿는 가장 바깥 반지름).
    되돌린 뒤 원통이 아직 안 도는 동안은 놀음이 앞의 것에서 새것으로 옮겨 감: 자세마다 앞 자세에서 옮겨 간 만큼에서 시작해(거기서 겹치면 겹침으로 셈 = 걸려 멈춤) 안 겹치는 데까지만 더 옮김. 돌기 시작하면 새 놀음 그대로"""
    worst, touch, n, far = 0.0, 1e9, 0, 0.0
    for pat, rad in itertools.product(PATTERNS[1:5], (-1.0, 0.0, 1.0)):
        rec, ends = walks()[pat] if rad == 0.0 else walks_rad()[(pat, rad)]
        rod = lambda yy, t: rod_yaw(yy, t).translate((rad * (J_CLR + P_CLR), 0, 0))   # noqa: E731,B023
        k0, half = 0, 0
        for e in ends:
            k1 = next(i for i in range(k0 + 1, len(rec)) if rec[i] == e)
            gone = 0.0                                                            # 놀음이 옮겨 간 몫(0 = 앞의 것, 1 = 새것), 뒤로 가지 않음
            k2 = next((i for i in range(k0 + 1, k1) if rec[i][1] != rec[k0][1]), k1)
            for k in sorted({*range(k0 + 20, k1 - 40, 130), *range(k0 + 20, k2, 60)}):
                y, ph = rec[k]
                still = ph == rec[k0][1]
                sh, old = pat[half % len(pat)], pat[(half - 1) % len(pat)] if half else 0.0      # 맨 처음은 놀음 한가운데에서
                d = drum_solid(ph, dz=-sh * J_CLR)
                v = ovl(rod(y, sh * YAW), d)
                if still and gone < 1.0:
                    at = lambda q: ovl(rod(y, (old + (sh - old) * q) * YAW), drum_solid(ph, dz=-(old + (sh - old) * q) * J_CLR))   # noqa: E731,B023
                    v = at(gone)
                    while gone < 1.0 and at(min(1.0, gone + 0.05)) <= 1e-4:
                        gone = min(1.0, gone + 0.05)
                worst = max(worst, v)
                n += 1
                if min(abs(rec[k + 30][1] - ph), abs(rec[max(k - 30, 0)][1] - ph)) > 1.0 * DEG:
                    up = 1 if rec[k + 1][0] > y else -1
                    touch = min(touch, ovl(rod(y + 0.3 * up, sh * YAW), d))
                    bb = rod(y + 0.04 * up, sh * YAW) ^ d                     # 0.04 mm 만 더 밀어 처음 닿는 곳의 반지름
                    if bb.volume() > 1e-6:
                        v_ = np.asarray(bb.to_mesh().vert_properties)[:, :3]
                        far = max(far, float(np.hypot(v_[:, 0] - XC, v_[:, 2] - (ZC - sh * J_CLR)).max()))
            k0, half = k1, half + 1
    return worst, touch, n, far


FAST = tuple((v, m) for v in (0.5, 1.0, 2.0) for m in (0.2, 0.5, 0.77))


@lru_cache(None)
def fast_solid():
    """놀음이 반 왕복마다 뒤바뀌는 시간 흉내의 자세를 실제 입체로 놓아 봄: (반 왕복에 돈 각의 최소, 최대, 벽을 눌러 들어간 깊이만큼 막대를 되돌렸을 때 남는 겹침 최댓값, 자세 수)"""
    tq, v_, n = [], 0.0, 0
    for (v, m), pat in itertools.product(FAST, SIM_PATS):
        q = time_sim(v, m, pat=pat)
        tq += q["turn"]
        for y, ph, sh, pen in q["path"]:
            d = drum_solid(ph, dz=-sh * J_CLR)
            tr = (pen + math.copysign(0.15, pen),) if pen else (0.0, 0.15, -0.15)   # 0.15: 놀음을 각으로 바꾼 어림의 오차(안 닿은 자세는 어느 벽에 바짝 있는지 몰라 두 쪽)
            v_ = max(v_, min(ovl(rod_yaw(y - q_, sh * YAW), d) for q_ in tr))
            n += 1
    return min(tq), max(tq), v_, n


def _bis(f, lo, hi, n=16):
    for _ in range(n):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if f(m) <= 0.005 else (lo, m)
    return lo


@lru_cache(None)
def lash_solid():
    """입체로 잰 헛도는 양: (위 끝에서 되돌릴 때, 아래 끝에서 되돌릴 때 원통이 안 도는 막대 거리, 막대를 가운데서 붙잡을 때 원통이 헛도는 각)"""
    rec, ends = walks()[(0.0,)]
    (yt, pt), (yb, pb) = ends[0], ends[1]
    a = _bis(lambda d: ovl(rod_solid(yt - d), drum_solid(pt)), 0.5, 12.0)
    b = _bis(lambda d: ovl(rod_solid(yb + d), drum_solid(pb)), 0.5, 12.0)
    ym, pm = min(rec[: len(rec) // 4], key=lambda q: abs(q[0] - (Y_LO + Y_HI) / 2))
    f = lambda sg: _bis(lambda t: ovl(rod_solid(ym), drum_solid(pm + sg * t)), 0.0, 1.2)   # noqa: E731
    return a, b, (f(1) + f(-1)) / DEG


@lru_cache(None)
def back_limit():
    """끝까지 안 가고 되돌려도 원통이 계속 앞으로 도는 가장 이른 자리: 끝에서 모자라는 거리(mm)"""
    ok = 0.0
    for d in np.arange(0.25, 8.0, 0.25):
        _, e = walk((0.0,), 1, amp=1.0 - d / STROKE)
        t = turns_of(e)
        if len(t) < 2 or min(t) < 90.0:
            break
        ok = float(d)
    return ok


@lru_cache(None)
def stay():
    """손으로 당겨도 안 빠지는지: (이름, 움직인 뒤 걸리는 부피). 꼬치·끼움 힘이 아니라 모양에 걸리는 것만"""
    S = statics()
    rec, _ = walks()[(0.0,)]
    y, ph = rec[600]
    d, r_ = drum_solid(ph), rod_solid(y)
    ft, sh = S["바닥 틀"], S["위 받침판"]
    pegs = [S["고정 꼬치 " + h] for h in SH_PEGS]
    rt = rod_solid(Y_HI)
    return [("왕복 막대를 앞으로 1", ovl(r_.translate((0, 0, 1)), ft)), ("왕복 막대를 오른쪽으로 1", ovl(r_.translate((1, 0, 0)), ft)),
            ("왕복 막대를 위로(맨 위에서 2)", ovl(rt.translate((0, 2, 0)), sh)), ("왕복 막대를 아래로(맨 아래에서 2)", ovl(rod_solid(Y_LO).translate((0, -2, 0)), ft)),
            ("홈 원통을 위로 1", ovl(d.translate((0, 1, 0)), sh)), ("홈 원통을 앞으로 1(아래)", ovl(d.translate((0, 0, 1)), ft)), ("홈 원통을 앞으로 1(위)", ovl(d.translate((0, 0, 1)), sh)),
            ("홈 원통을 왼쪽으로 1", ovl(d.translate((-1, 0, 0)), ft)), ("홈 원통을 아래로 1", ovl(d.translate((0, -1, 0)), ft)),
            ("위 받침판을 옆으로 1(안내 기둥에)", min(ovl(sh.translate((q, 0, 0)), ft) for q in (-1, 1))),
            ("위 받침판을 앞으로 1(안내 기둥에)", ovl(sh.translate((0, 0, 1)), ft)), ("위 받침판을 위로 1(꼬치에)", min(ovl(sh.translate((0, 1, 0)), p) for p in pegs)),
            ("바닥 틀을 위로 1(위 받침판에)", ovl(ft.translate((0, 1, 0)), sh))]


GRIP_X, GRIP_H = XR + 7.0, ROD_L / 2


@lru_cache(None)
def finger_check():
    """막대의 가운데 높이, 오른쪽 가장자리를 앞뒤로 쥔 두 손가락(지름 16, 둥근 끝)이 다른 것과 떨어진 거리의 최솟값"""
    S = dict(statics())
    best, who = 1e9, ""
    rec, _ = walks()[(0.0,)]
    for y, ph in [rec[k] for k in range(0, len(rec) // 2, 700)]:
        yc = y - STUD_Y + GRIP_H
        # 막대 속에 들어 있는 안내 기둥(막대 벽 뒤라 손가락이 못 닿음)만 뺌. 막대 위아래로 드러난 기둥과 판은 그대로 잼
        S["바닥 틀"] = foot_solid() - bx(XR - ROD_HX, XR + ROD_HX, y - STUD_Y, y - STUD_Y + ROD_L, ZC - ROD_HZ, ZC + ROD_HZ)
        for nm, z in (("앞 손가락", ZC + ROD_HZ + FING_D / 2), ("뒤 손가락", ZC - ROD_HZ - FING_D / 2)):
            c = mf.Manifold.cylinder(FING_L, FING_D / 2, FING_D / 2, 48).rotate((0, 90, 0)) + mf.Manifold.sphere(FING_D / 2, 48)
            c = c.translate((GRIP_X, yc, z))
            for k, m in list(S.items()) + [("홈 원통", drum_solid(ph))]:
                g = float(c.min_gap(m, 20.0))
                if g < best:
                    best, who = g, f"{nm}·{k}"
    return best, who


@lru_cache(None)
def pinch():
    """닫히는 틈(n130 과 같은 셈: 손가락이 눌려 틈이 12 mm 가 된 자리에서 누르는 힘). 위에서 본 1.5 mm 바둑판의 점마다 막대·돌기·원통의 위아래 면과 맞은편 고정 부품(판·받침판·바닥 틀) 사이 높이를 잼.
    막대가 닫는 틈: 손 10 뉴턴이 막대에 걸리거나(그대로 전해짐) 원통 겉에 걸림(반지름 ÷ 기울기). 원통이 닫는 틈(막대·홈 가장자리 사이로 말려 듦): 손이 막대에 걸려 원통이 내는 돌림힘 ÷ 그 점의 반지름.
    돌려줌: [(이름, 가장 좁은 틈, 가장 넓은 틈, 점 수, 힘)]"""
    S = statics()
    out = []
    prog = max(HAND, max(HAND * R / r * (1 / (S_C / r)) for r in CONTACT_R))          # 막대가 위아래로 낼 수 있는 가장 큰 힘(마찰 0)
    xs = np.arange(XR - ROD_HX - 14.0, XR + ROD_HX + 14.0, 1.5)
    zs = np.arange(ZC - ROD_HZ - 14.0, ZC + ROD_HZ + 14.0, 1.5)
    rod_top = slice_y(rod_solid(Y_LO), Y_LO - STUD_Y + ROD_L - 0.5).buffer(FING_D / 2)   # 손가락(지름 16)이 걸칠 수 있는 자리
    rod_bot = slice_y(rod_solid(Y_LO), Y_LO - STUD_Y + 0.5).buffer(FING_D / 2)
    shp = {k: K.D.man_project(tf(S[k], UP)) for k in ("위 받침판", "바닥 틀", "뒤판")}
    shp = {k: affinity.scale(g, 1.0, -1.0, origin=(0, 0)) for k, g in shp.items()}
    for nm, area, fixed, near in (("막대 윗면과 위 받침판", rod_top, "위 받침판", SH_Y0 - (Y_HI - STUD_Y + ROD_L)), ("막대 밑면과 바닥 틀", rod_bot, "바닥 틀", Y_LO - STUD_Y - FOOT_Y1)):
        pts = [(x, z) for x in xs for z in zs if area.contains(Point(x, z)) and shp[fixed].distance(Point(x, z)) < FING_D / 2]
        out.append((nm, near, near + STROKE, len(pts), prog if near < 12.0 and near + STROKE >= FING_D else 0.0))
    # 바닥판 위(바닥 틀 밖)로 막대 밑면이 내려옴
    pts = [(x, z) for x in xs for z in zs if rod_bot.contains(Point(x, z)) and shp["바닥 틀"].distance(Point(x, z)) >= FING_D / 2]
    lo = Y_LO - STUD_Y - K.BASE_TOP
    if pts:                                                                    # 바닥 틀이 막대 밑을 다 덮으면 이 틈은 없음
        out.append(("막대 밑면과 바닥판", lo, lo + STROKE, len(pts), prog if lo < 12.0 else 0.0))
    # 홈: 손가락 끝이 들어갈 만큼 넓은가(홈 벽 사이의 가장 큰 원), 그리고 원통 겉이 옆 부품 쪽으로 말아 넣는 힘
    us, L, U = groove_curves()
    g = Polygon(list(zip(us * R, L)) + list(zip(us[::-1] * R, U[::-1])))
    big = 2 * max(d for d in np.arange(1.0, 12.0, 0.25) if not g.buffer(-d).is_empty)
    T = max(HAND * wall_q(0.0, r) * r for r in CONTACT_R)
    f = max(T / rr for rr in np.arange(R_F, R + 0.01, 0.5))
    gap = float(drum_solid(0.0).min_gap(rod_solid(Y_HI) - bx(-20, XR - ROD_HX + 0.01, 0, 200, 0, 99), 40.0))
    out.append((f"홈(가장 넓은 곳에 지름 {big:.1f} 이 들어감)·원통 겉과 막대", gap, big, len(us), f))
    return out


@lru_cache(None)
def assembly_path():
    """조립 순서대로 입체를 움직이며 이미 있는 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    S = statics()
    rec, _ = walks()[(0.0,)]
    y, ph = rec[0]
    y += 0.4
    stage = [S["뒤판"], S["바닥판"]]
    hits = lambda m, oth: max([ovl(m, o) for o in oth] or [0.0])   # noqa: E731
    out = [("바닥 틀을 위에서", max(hits(S["바닥 틀"].translate((0, float(d), 0)), stage) for d in np.arange(0, 40.1, 4)))]
    fp = [S["고정 꼬치 " + h] for h in FOOT_PEGS]
    out.append(("바닥 꼬치를 위에서", max(hits(p.translate((0, float(d), 0)), stage + [S["바닥 틀"]]) for p in fp for d in np.arange(0, 30.1, 3))))
    cur = stage + [S["바닥 틀"]] + fp
    d_, r_ = drum_solid(ph), rod_solid(y)
    out.append(("책상에서 돌기를 홈에 옆으로", max(ovl(r_.translate((float(d), 0, 0)), d_) for d in np.arange(0, 12.1, 0.5))))
    out.append(("원통과 막대를 함께 위에서", max(max(hits(d_.translate((0, float(d), 0)), cur), hits(r_.translate((0, float(d), 0)), cur)) for d in list(np.arange(0, 20, 1.0)) + list(np.arange(20, 150, 5.0)))))
    cur += [d_, r_]
    out.append(("위 받침판을 위에서", max(hits(S["위 받침판"].translate((0, float(d), 0)), cur) for d in np.arange(0, 30.1, 1.0))))
    cur.append(S["위 받침판"])
    out.append(("위 받침판 꼬치를 뒤에서", max(hits(S["고정 꼬치 " + h].translate((0, 0, -float(d))), cur) for h in SH_PEGS for d in np.arange(0, 30.1, 3))))
    return out


@lru_cache(None)
def tilt_gap():
    """틈만큼 옮기고 기울였을 때: (막대 옆면과 원통 겉의 최소 거리, 원통 기울기(도), 막대 기울기(도), 고정 부품과의 겹침)"""
    ta, tb = 2 * J_CLR / (J_YT - J_YB), 2 * P_CLR / ROD_L
    S = statics()
    g, v = 1e9, 0.0
    plain = rod_local() - bx(-20, -ROD_HX + 0.001, -90, 90, -20, 20)
    rec, _ = walks()[(0.0,)]
    for k in (0, 1500, 3000):
        y, ph = rec[k]
        ym = (J_YB + J_YT) / 2
        for i in range(8):
            a = TAU * i / 8
            d = drum_solid(ph).translate((-XC, -ym, -ZC)).rotate((ta / DEG * 0.97 * math.sin(a), 0, ta / DEG * 0.97 * math.cos(a))).translate((XC, ym, ZC))
            v = max(v, ovl(d, S["바닥 틀"]), ovl(d, S["위 받침판"]))
            h = ROD_L / 2 - STUD_Y
            m = plain.translate((0, -h, 0)).rotate((0, 0, (1 if i % 2 else -1) * tb / DEG * 0.97)).translate((XR, y + h, ZC))
            v = max(v, ovl(m, S["바닥 틀"]))
            g = min(g, float(m.min_gap(d, 5.0)))
    return g, ta / DEG, tb / DEG, v


def overhang_layers(m, dz=0.3):
    """층이 시작하는 자리를 0.1 씩 옮긴 셋 가운데 가장 나쁜 것(매달린 끝이 층의 어디에 걸리느냐에 따라 달라서)"""
    return max(_overhang(m, dz, q) for q in (0.0, 0.1, 0.2))


def _overhang(m, dz, off):
    """뽑는 자세 입체를 층마다 잘라, 위층이 아래층(층 높이만큼 45도 비탈 허용)보다 밖으로 나간 넓이의 최댓값(제곱 mm)과 높이"""
    top = m.bounding_box()[5]
    prev = K.D.man_slice(m, dz / 2 + off)
    worst, at, z = 0.0, 0.0, dz * 1.5 + off
    while z < top - 0.05:
        cur = K.D.man_slice(m, z)
        a = cur.difference(prev.buffer(dz + 0.03, 16)).area
        if a > worst:
            worst, at = a, z
        prev = cur
        z += dz
    return worst, at


def _walls():
    out = {}
    for p in PARTS:
        m = p["make"]()
        top, w, z = m.bounding_box()[5], 99.0, 0.25
        while z < top:
            sl = K.D.man_slice(m, z)
            if not sl.is_empty:
                w = min(w, K.min_wall(sl) or 99.0)
            z += 0.5
        out[p["file"]] = w
    return out


# ═════════════════ 글 ═════════════════
PARTS = [
    dict(file="167-foot.stl", label="바닥 틀(안내 기둥이 붙은 받침)", count=1, pose="납작한 판을 바닥에 대고 기둥과 축이 위로 서게 뽑아요.", make=foot_print),
    dict(file="167-drum.stl", label="홈 원통(끝없는 홈이 파인 기둥)", count=1, pose="구멍 난 넓은 밑면을 바닥에 대고, 표시 홈이 위로 가게 세워 뽑아요. 키가 크니 브림(밑동 둘레에 얇게 두르는 테)을 켜요.", make=drum_print),
    dict(file="167-rod.stl", label="왕복 막대(속이 빈 네모 막대)", count=1, pose="돌기가 아래쪽에 오게 세워 뽑아요. 브림을 켜요.", make=rod_print),
    dict(file="167-shelf.stl", label="위 받침판", count=1, pose="평평한 윗면을 바닥에 대고 뒤집어 뽑아요.", make=shelf_print),
]
SKEWERS = [
    dict(len=PEG_LEN, count=2, use="바닥 틀을 바닥판에 고정", at=list(FOOT_PEGS)),
    dict(len=PEG_LEN, count=len(SH_PEGS), use="위 받침판을 뒤판에 고정", at=list(SH_PEGS)),
]
RINGS = {2: 0, len(SH_PEGS): 0}
BUY = []


def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
LASH = max(lash_solid()[:2]) + AX_PLAY             # 되돌릴 때 헛가는 거리(위아래 놀음까지)
LASH_TURN = lash_solid()[2]
FEET = "·".join(h.replace("바닥 ", "") for h in FOOT_PEGS)

GUIDE = dict(
    principle="원통 겉면에 홈이 한 줄 파여 있어요. 이 홈은 나선(비스듬히 감아 도는 길)이에요. 반 바퀴는 올라가고 반 바퀴는 내려와서 처음 자리로 이어져요. 그래서 끝이 없어요. "
              "왕복 막대(위아래로 오가는 막대)에는 작은 돌기가 있고, 돌기는 홈 속에 들어 있어요. 막대를 올리면 돌기가 비스듬한 홈 벽을 밀어 원통이 반 바퀴 돌아요. "
              f"막대를 내리면 다음 벽을 밀어 같은 쪽으로 반 바퀴 더 돌아요. 막대가 {STROKE:.0f} mm를 한 번 오르내릴 때 원통은 꼭 한 바퀴 돌아요. "
              "오가는 움직임이 도는 움직임으로 바뀌는 거예요. 옛 증기 기관에서 크랭크(손잡이처럼 꺾인 축) 대신 쓰던 방법이에요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 멈춤 고리는 쓰지 않아요.",
        f"바닥 틀을 바닥판에 올려요. 네모난 안내 기둥(막대가 타고 오르내릴 기둥)이 오른쪽에 오게 해요. {PEG_LEN} mm 꼬치 2개를 위에서 바닥 구멍 {FEET}에 꽂아요.",
        "책상에서 왕복 막대의 돌기를 홈 원통의 홈에 끼워요. 표시 홈이 있는 쪽이 원통의 위예요. 돌기는 막대의 아래쪽에 있어야 해요. 둘을 나란히 세워 한 손으로 함께 쥐어요. 입체 그림은 다음 단계까지 마친 모습이에요.",
        "쥔 채로 함께 내려요. 왕복 막대의 네모 구멍은 안내 기둥에 씌우고, 홈 원통의 밑 구멍은 바닥 틀에 선 짧고 둥근 축에 씌워요. 다 내려가면 원통이 축의 꼭대기에 얹혀 가볍게 돌아요.",
        "위 받침판을 위에서 내려 씌워요. 둥근 구멍에는 원통 위의 가는 축이, 네모 구멍에는 안내 기둥 끝이 들어가요. 긴 다리가 왼쪽으로 내려오게 하고, 받침판의 뒷면을 뒤판에 붙여요.",
        f"{PEG_LEN} mm 꼬치 {len(SH_PEGS)}개를 뒤판 뒤에서 {'·'.join(SH_PEGS)} 구멍에 밀어 넣어요. 뒤로 2 mm쯤 남겨요. 이제 모든 부품이 빠지지 않아요.",
        "왕복 막대의 가운데 높이에서 오른쪽 가장자리를 앞뒤로 쥐어요. 더 안 올라갈 때까지 올리고, 더 안 내려갈 때까지 내려요. 원통이 위에서 보아 시계 반대쪽으로만 돌아요. 표시 홈을 보며 한 번 오르내릴 때 한 바퀴 도는지 세어 봐요. "
        f"끝에서 되돌릴 때는 막대가 {LASH:.0f} mm쯤 헛가고 나서 원통이 돌아요. 막대의 위와 아래 틈에는 손가락을 넣지 않아요.",
    ],
    ask=["막대를 끝까지 올리지 않고 가운데에서 되돌리면 원통은 어느 쪽으로 도나요? 끝까지 갔다가 되돌릴 때와 무엇이 다른가요?",
         "막대는 가만히 두고 원통을 손으로 돌려 보세요. 막대가 오르내리나요? 어느 쪽으로 돌려도 되나요?"],
    simplify=[
        "모델(책의 기계를 본뜬 3D 설계)의 원통은 아래에도 가는 축이 튀어나와 있어요. 여기서는 밑에 구멍을 파서 바닥 틀의 축에 씌웠어요. 넓은 밑면으로 세워 뽑을 수 있어요. "
        f"원통 지름은 모델이 {2 * M_R:.1f} mm인데 여기서는 {2 * R:.1f} mm로 조금 가늘게 했어요. 그래야 돌기가 덜 끼어요. 막대가 오르내리는 거리 {STROKE:.0f} mm와 홈 깊이 {GD:.0f} mm는 모델과 같아요.",
        f"모델은 홈이 돌기에 꼭 맞고, 끝에서 방향이 바뀔 때는 도는 기세로 넘어가요. 손으로 천천히 움직이면 기세가 없어요. 그래서 홈이 꺾이는 곳을 넓히고, 맞은편 벽 끝을 조금 뒤로 옮기고, 잘 안 부러지게 뭉툭하게 했어요. 기세가 없어도 늘 같은 쪽으로 돌아요. "
        f"그 대신 되돌릴 때마다 막대가 {LASH:.0f} mm쯤 헛가요. 가운데에서 막대를 붙잡고 원통을 흔들면 {LASH_TURN:.0f}도쯤 헛돌아요.",
        "모델의 왕복 막대는 가는 막대예요. 여기서는 속이 빈 네모 막대로 바꾸고 안내 기둥에 씌웠어요. 길게 물려 있어서 비스듬히 밀어도 덜 끼어요.",
        "모델의 돌기는 네모난 토막이에요. 여기서는 홈 벽과 나란한 마름모로 바꾸고 위아래 끝을 납작하게 잘랐어요. 벽을 따라 잘 미끄러지고, 뿌리가 굵어서 잘 부러지지 않아요.",
        "바닥 틀과 위 받침판은 이 무대에 세우려고 모양을 바꿨어요. 표시 홈은 도는 것을 세기 쉽게 더한 것이에요.",
    ],
    note="네 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 손 힘이 걸리니 벽은 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율)은 60퍼센트 이상으로 해요. "
         "올리고 내리는 일은 모두 손이 해요. 무게에 맡기는 곳은 없어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    S = statics()
    holes = list(SH_PEGS)
    ok = all(K.name_of(*K.hole(h)) == h for h in holes) and all(abs(x / 10 - round(x / 10)) < 1e-9 and abs((z - 15) / 10 - round((z - 15) / 10)) < 1e-9 for x, z in foot_pegs_xz())
    bs = [S["위 받침판"].bounding_box(), S["바닥 틀"].bounding_box()]
    ok = ok and min(b[0] for b in bs) >= K.BOARD_X[0] and max(b[3] for b in bs) <= K.BOARD_X[1] and bs[0][4] <= K.BOARD_Y[1] and bs[1][5] <= 63.0
    rows.append(K.row("자리: 꼬치가 무대 구멍에 맞고 부품이 뒤판·바닥판 안", ok,
                      f"바닥 구멍 {FEET}, 뒤판 구멍 {'·'.join(holes)}. 원통 축 뒤판 앞 {ZC:g} mm, 왕복 막대는 원통 축에서 오른쪽 {E_ROD:g} mm(모델 21.5), 위 받침판 높이 {SH_Y0:g}~{SH_Y1:g} mm"))
    rec, ends = walks()[(0.0,)]
    ys = [y for y, _ in ends]
    st_ = max(ys) - min(ys)
    ok = abs(st_ - STROKE) <= 0.1 and all(abs(t - 180.0) < 1.0 for t in turns_of(ends)) and abs(DR_Y1 - DR_Y0 - 85.0) < 1e-6
    rows.append(K.row("원본과 같은 움직임: 막대가 한 번 오르내리면 원통이 같은 쪽으로 꼭 한 바퀴", ok,
                      f"실제 홈 벽과 돌기 윤곽으로 천천히 움직여 본 행정 {st_:.2f} mm(모델 {STROKE:g}), 반 왕복마다 {', '.join(f'{t:.1f}' for t in turns_of(ends))}도. 원통 길이 {DR_Y1 - DR_Y0:g}, 홈 깊이 {GD:g} mm(모델 그대로)"))
    tt = [t for w in list(walks().values()) + list(walks_rad().values()) for t in turns_of(w[1])]
    ls, ll = landing(), drum_lock(landing())[0]
    ok = min(tt) > 160.0 and max(tt) < 200.0 and ll >= LOCK_NEED and yaw_real() <= YAW
    rows.append(K.row("기세 없이 아주 천천히 움직여도 끝에서 거꾸로 돌지 않음(놀음이 가장 나쁜 쪽이어도)", ok,
                      f"놀음을 반 왕복마다 이쪽저쪽 끝으로 옮긴 {len(PATTERNS)}가지를 막대와 원통이 가까운·가운데·먼 자세마다 움직여 반 왕복에 {min(tt):.0f}~{max(tt):.0f}도. 되돌린 뒤 처음 닿는 벽의 기울기 {ls:.1f}(곧은 벽 {S_C:.1f}) mm 매 라디안, 거기서 잠기기 시작하는 마찰 {ll:.3f}. "
                      f"막대가 기둥 둘레로 비틀리는 각은 셈 {YAW / DEG:.2f}도, 입체로 잰 값 {yaw_real() / DEG:.2f}도"))
    v, who, n = cycle_overlap()
    rows.append(K.row("실제 입체끼리 겹침 0(한 바퀴, 쌍마다 따로)", v <= TOL_V, f"{n}자세와 고정 부품끼리 모두, 가장 큰 겹침 {v:.4f} 세제곱 mm({who})"))
    pv, pt, pn_, pf = play_overlap()
    rows.append(K.row("흉내 계산과 실제 입체가 같음: 놀음을 다 옮긴 자세에서 안 겹치고, 0.3 mm 더 밀면 겹침", pv <= TOL_V and pt > TOL_V and pf <= R_CMAX, f"{pn_}자세. 돌기는 늘 끝 쪽에서 벽을 밂(막 닿을 때 가장 바깥 반지름 {pf:.2f}, 응력 셈에 쓴 값 {R_CMAX:.1f}). 겹침 최대 {pv:.4f}, 0.3 mm 더 밀었을 때 최소 {pt:.3f} 세제곱 mm"))
    a, b, c = lash_solid()
    ok = f"{LASH:.0f} mm쯤 헛가" in GUIDE["steps"][6] and f"{LASH:.0f} mm쯤 헛가" in GUIDE["simplify"][1] and f"{LASH_TURN:.0f}도쯤" in GUIDE["simplify"][1] and abs(a - F_DEAD) < 0.15 and abs(b - F_DEAD) < 0.15
    rows.append(K.row("헛도는 양을 입체로 재어 학생 글에 적음", ok,
                      f"되돌릴 때 원통이 안 도는 막대 거리: 위 끝 {a:.2f}, 아래 끝 {b:.2f} mm(셈 {F_DEAD:.2f}), 원통 위아래 놀음 {AX_PLAY:g} 까지 {LASH:.1f} mm. 막대를 가운데서 붙잡으면 원통이 {c:.0f}도 헛돎. "
                      f"놀음이 나쁜 쪽이면 {min(dead_travel((1.0, -1.0))):.1f}~{max(dead_travel((1.0, -1.0))):.1f} mm. 끝에서 {back_limit():.1f} mm 모자라게 되돌려도 계속 앞으로 돎"))
    g, ta, tb, tv = tilt_gap()
    rows.append(K.row("틈만큼 옮기고 기울여도 막대 옆면이 원통에 안 닿음", g >= 0.5 and tv <= TOL_V, f"원통 {ta:.2f}도, 막대 {tb:.2f}도 기울 때 가장 가까운 거리 {g:.2f} mm, 받침과 겹침 {tv:.4f}"))
    sy = stay()
    rows.append(K.row("손으로 당겨도 안 빠짐: 꼬치 끼움이 아니라 모양이 막음(입체를 움직여 봄)", all(x > 0.3 for _, x in sy), "; ".join(f"{nm} {x:.1f}" for nm, x in sy) + " 세제곱 mm 걸림"))
    dl, da = drum_lock()
    rl, ra = rod_lock()
    rows.append(K.row(f"안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상(모든 접촉에 같은 마찰)", dl >= LOCK_NEED and rl >= LOCK_NEED,
                      f"막대가 원통을 돌릴 때 {dl:.3f}(닿는 반지름 {CONTACT_R[0]:.1f}~{R_CMAX:g} 과 높이 모두에서 가장 나쁜 곳 반지름 {da[0]:.1f}, 높이 {da[1]:.0f}), "
                      f"막대가 안내 기둥에서 {rl:.3f}(겉면 12곳, 높이 5곳, 곧은 쪽과 15도 비스듬한 24쪽, 위아래. 가장 나쁜 곳: 아래 끝에서 {ra[0]:.0f} mm, 옆으로 {ra[1]:.1f}, 앞뒤로 {ra[2]:.1f})"))
    dt = drive_table()
    rows.append(K.row("손 10 뉴턴으로 가장 나쁘게 밀어도 돌아감(마찰 0.2·0.3·0.5, 그리고 0.77)", all(t > 0 for _, t in dt.values()),
                      "; ".join(f"마찰 {m}: 돌기가 미는 힘 {x:.1f} 뉴턴, 마찰을 빼고 남는 돌림힘 {t:.1f} 뉴턴밀리미터" for m, (x, t) in dt.items())))
    ts = [(v_, m, time_sim(v_, m)) for v_ in SIM_RPS for m in SIM_MU]
    h2 = time_sim(2.0, 0.3, dt=1e-5)
    tq = [t for _, _, q in ts + [(2.0, 0.3, h2)] for t in q["turn"]]
    rows.append(K.row("빨리 해도 됨: 1초에 두 번까지 오르내려도 한 왕복에 한 바퀴(기세·부딪힘까지 넣은 흉내)", min(tq) > 160 and max(tq) < 200 and wall_stiffness() <= K_WALL,
                      f"빠르기 {'·'.join(f'{v_:g}' for v_ in SIM_RPS)}, 마찰 {'·'.join(f'{m:g}' for m in SIM_MU)} 에서 반 왕복에 {min(tq):.0f}~{max(tq):.0f}도, 부딪혀 잠깐 되튀는 각 최대 {max(q['back'] for _, _, q in ts):.0f}도. "
                      f"벽 힘 최대 막대 쪽 {impact_force()[0]:.0f}, 둘레 쪽 {impact_force()[1]:.0f} 뉴턴(시간 간격을 절반으로 하면 마찰 0.3 에서 {time_sim(2.0, 0.3)['fmax']:.0f} 대신 {h2['fmax']:.0f}). 벽 단단함은 {K_WALL:.0f} 뉴턴/mm 와 휘는 것만 셈한 {wall_stiffness():.0f} 두 가지로 봄".replace("뉴턴/mm", "뉴턴 매 mm")))
    fa, fb, fv, fn = fast_solid()
    rows.append(K.row("놀음이 가장 나쁘게 뒤바뀌며 천천히·빨리(1초에 두 번) 움직여도 엉뚱한 홈으로 안 감(자세마다 실제 입체로)", fa > 160 and fb < 200 and fv <= TOL_V,
                      f"1초에 0.5·1·2번, 마찰 0.2·0.5·0.77, 놀음 두 가지: 반 왕복에 {fa:.0f}~{fb:.0f}도 앞으로. 자세 {fn}개를 입체로 놓았을 때 겹침 최대 {fv:.4f} 세제곱 mm"))
    sr = stress_rows()
    rows.append(K.row(f"부러지지 않음(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래", all(x <= l_ for _, x, l_ in sr),
                      f"막대를 10 뉴턴으로 밀며 원통을 붙잡음, 막대를 50 뉴턴까지 붙잡고 원통을 앞뒤로 돌림(살 끝에 딱 걸리면 50 뉴턴이 그대로 걸림), 1초에 두 번 부딪힘(놀음이 뒤바뀌는 것까지) 가운데 가장 나쁜 것: " + "; ".join(f"{nm} {x:.1f}(한계 {l_:.1f})" for nm, x, l_ in sr)))
    pp = peg_pull()
    rows.append(K.row(f"받침 꼬치가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈, 26방향)", max(pp.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {x:.1f} 뉴턴" for k, x in pp.items())))
    fd, fw = finger_check()
    rows.append(K.row(f"손가락 자리: 막대를 앞뒤로 쥔 손가락(지름 16)이 다른 것과 {FING_NEED:g} mm 이상", fd >= FING_NEED and "오른쪽 가장자리를 앞뒤로" in GUIDE["steps"][6], f"막대가 오르내리는 동안 가장 가까운 것 {fw} {fd:.1f} mm(막대 속에 든 기둥은 막대 벽 뒤라 뺌)"))
    pn = pinch()
    rows.append(K.row(f"손가락 끼임(n130 과 같은 셈): 닫히는 틈에서 틈 12 mm 일 때 누르는 힘 {PAIN / 4 / 1.1:.1f} 뉴턴 아래", all(q[4] <= PAIN / 4 / 1.1 for q in pn) and all(q[3] > 0 for q in pn) and "손가락을 넣지 않아요" in GUIDE["steps"][6],
                      "; ".join(f"{nm} 틈 {lo:.1f}~{hi:.1f} mm, {k}점, {f:.0f} 뉴턴" for nm, lo, hi, k, f in pn)))
    ap = assembly_path()
    w = max(x for _, x in ap)
    rows.append(K.row("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, ", ".join(nm for nm, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm"))
    wl = _walls()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL and 2 * RHO_L >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p["file"]] < 90) + f", 홈 사이 살의 끝 {2 * RHO_L:g}(원통은 속이 찬 기둥)"))
    ends_ = [SK_BACK + PEG_LEN]
    ok = all(q["len"] % 5 == 0 and q["len"] >= 15 and q["count"] == len(q["at"]) for q in SKEWERS) and max(ends_) <= 60 and len([k for k in S if k.startswith("고정 꼬치")]) == sum(q["count"] for q in SKEWERS) and -8.01 <= SK_BACK <= -7.99 and ends_[0] >= FL_T
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 앞 끝은 뒤판 앞 60 mm 안", ok, f"{CUT_TXT}. 뒤판 꼬치 앞 끝 {ends_[0]:g} mm(받침판 날개 {FL_T:g} mm 를 다 지남), 바닥 꼬치는 바닥판 {K.BASE_T:g}·바닥 틀 {FOOT_T:g} mm 를 지나 {PEG_LEN - FOOT_Y1:g} mm 나옴"))
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        bb = m.bounding_box()
        oh, at = overhang_layers(m)
        wt = _watertight(m)
        ok = ok and wt and oh < 3.0 and max(bb[3] - bb[0], bb[4] - bb[1]) <= K.BED - 6 and abs(bb[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {bb[3] - bb[0]:.0f}, {bb[4] - bb[1]:.0f}, 높이 {bb[5]:.0f}(뜬 넓이 {oh:.2f} 제곱 mm)" + ("" if wt else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 한 덩어리, 층마다 뜬 넓이 3 제곱 mm 아래, 출력판 안", ok, "; ".join(msgs)))
    cut = sorted((int(a_), int(b_)) for a_, b_ in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    by = {}
    for q in SKEWERS:
        by[q["len"]] = by.get(q["len"], 0) + q["count"]
    used = {}
    for t_ in GUIDE["steps"][1:]:
        for L_, n_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(L_)] = used.get(int(L_), 0) + int(n_)
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [x[0] + x[2] for x in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and cut == sorted(by.items()) and used == by and 5 <= len(GUIDE["steps"]) <= 9 and all(h in GUIDE["steps"][5] for h in SH_PEGS) and FEET in GUIDE["steps"][1]
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    return K.D.man_project(m)


def side_proj(m):
    """오른쪽에서 본 모습(가로 = 뒤판에서 앞으로)"""
    return K.D.man_project(m.rotate((0, 90, 0)))


COL = {"바닥 틀": ("#dbe3ec", "#64748b"), "홈 원통": ("#93c5fd", "#1e40af"), "왕복 막대": ("#fbbf24", "#92400e"), "위 받침판": ("#ddd6fe", "#6d28d9")}
SKC = ("#c8a165", "#6b4f2a")


@lru_cache(None)
def pose_fig():
    """그림 자세: 올라가는 길의 가운데"""
    rec, _ = walks()[(0.0,)]
    return min(rec[: len(rec) // 4], key=lambda q: abs(q[0] - (Y_LO + Y_HI) / 2 - 4))


def groove_faces(phi, view="front", x0=XC):
    """보이는 쪽 홈을 채운 도형들(앞에서 보면 가로 = x, 오른쪽에서 보면 가로 = z)"""
    us, L, U = groove_curves()
    L, U = L - flare(R), U + flare(R)
    a = us - phi
    dep = np.sin(a) if view == "front" else np.cos(a)
    hor = x0 + R * np.cos(a) if view == "front" else ZC + R * np.sin(a)
    idx = [i for i in range(len(us) - 1) if dep[i] > 0.02 and dep[i + 1] > 0.02]
    qs = [Polygon([(hor[i], L[i]), (hor[i + 1], L[i + 1]), (hor[i + 1], U[i + 1]), (hor[i], U[i])]).buffer(0.02) for i in idx]
    g = unary_union(qs)
    return [p for p in getattr(g, "geoms", [g]) if p.area > 0.5]


def mark_face(phi, view="front", x0=XC):
    a = MARK_PSI - phi
    dep, h = (math.sin(a), x0 + R * math.cos(a)) if view == "front" else (math.cos(a), ZC + R * math.sin(a))
    w = 1.1 * abs(dep)
    return box(h - w, DR_Y1 - 12, h + w, DR_Y1) if dep > 0.15 else None


def scene(y=None, ph=None):
    if y is None:
        y, ph = pose_fig()
    d = dict(statics())
    d.pop("뒤판"), d.pop("바닥판")
    d["홈 원통"], d["왕복 막대"] = drum_solid(ph), rod_solid(y)
    return d, y, ph


def _paint(f, d, ph, view):
    pj = front_proj if view == "front" else side_proj
    order = [k for k in d if k.startswith("고정 꼬치")] + ["바닥 틀", "홈 원통", "왕복 막대", "위 받침판"]
    for k in order:
        f.path(pj(d[k]), *COL.get(k, SKC), 0.9, 0.92 if view == "front" or k != "왕복 막대" else 0.6)
        if k == "홈 원통":
            for g in groove_faces(ph, view):
                f.path(g, "#eff6ff", "#1e40af", 0.8)
            mk = mark_face(ph, view)
            if mk is not None:
                f.path(mk, "#1e3a8a", "#1e3a8a", 0.4)


def draw_unroll(f, x0, y0, sc):
    """원통 겉을 펼친 그림: 홈(흰색), 돌기 가운데가 지나는 길, 돌기 다섯 자리"""
    f.at(x0, y0, sc)
    us, L, U = groove_curves()
    lo, hi = float(L.min()) - 8, float(U.max()) + 8
    rect = box(0, lo, TAU * R, hi)
    f.path(rect, "#bfdbfe", "#1d4ed8", 1.0)
    f.path(Polygon(list(zip(us * R, L)) + list(zip(us[::-1] * R, U[::-1]))), "#ffffff", "#1d4ed8", 1.0)
    rec, ends = walks()[(0.0,)]
    cyc = [(p * R, y) for y, p in rec if p <= TAU][::20]
    f.polyline(cyc, "#c2410c", 1.6)
    st_ = stud_poly()
    n = len(cyc)
    for i in (0, n // 5, 2 * n // 5, 3 * n // 5, 4 * n // 5):
        x, y = cyc[i]
        g = Polygon([(x + a * R, y + b) for a, b in st_]).intersection(rect)
        if not g.is_empty:
            f.path(g, "#fbbf24", "#92400e", 1.0)
    for t, x in (("처음", 0.0), ("반 바퀴", math.pi * R), ("한 바퀴", TAU * R)):
        f.text(x, lo - 6, t, "s")
    f.text(math.pi * R, hi + 4, "홈을 펼친 모습", "t")


def draw_assembly():
    f = K.Fig(1240, 760)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습, 오른쪽에서 본 모습, 홈을 펼친 모습", "h", "start", px=True)
    f.text(20, 48, "파랑 = 홈 원통, 노랑 = 왕복 막대, 회색 = 바닥 틀, 보라 = 위 받침판. 파란 이름 = 꼬치 구멍. 막대가 올라가는 중이에요.", "s", "start", px=True)
    d, y, ph = scene()
    f.at(330, 640, 3.1)
    f.board(cols=("F", "R"), rows=(1, 15), op=0.6)
    f.path(box(-62, 0, 78, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, ph, "front")
    for h in SH_PEGS:
        f.skewer_end(*K.hole(h), h, dy=6.0)
    f.label(XC - 6, 95, -74, 95, "홈 원통", "end")
    f.label(XC - 6.5, 65, -74, 65, "끝없는 홈", "end")
    f.label(XC - 4, 11, -74, 15, "바닥 틀", "end")
    f.label(-30, 120, -74, 120, "위 받침판", "end")
    f.label(XR + 7, y - STUD_Y + 60, 84, 118, "왕복 막대", "start")
    f.label(XR + 5, FOOT_Y1 + 4, 84, 34, "안내 기둥", "start")
    f.label(R - 1, y, 84, 70, "돌기(홈 속)", "start")
    f.line(XR + 18, y - STUD_Y + 30, XR + 18, y - STUD_Y + 54, "arr", True, True)
    f.at(700, 640, 3.1)
    f.path(box(-K.BOARD_T, K.BASE_TOP, 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-20, 0, 63, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, ph, "side")
    f.text(22, -8, "오른쪽에서 본 모습(왼쪽이 뒤판)", "s")
    draw_unroll(f, 960, 560, 3.6)
    K.notes(f, 700, [f"● 막대가 {STROKE:.0f} mm 올라갈 때 반 바퀴, 내려올 때 반 바퀴 돌아요. 주황 선은 돌기가 홈 속에서 지나는 길이에요.",
                     f"● 끝에서 되돌리면 돌기가 곧게 {LASH:.0f} mm쯤 간 뒤 다음 벽에 닿아요. 그래서 거꾸로 돌지 않아요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 760)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지와 치수(mm). 위 = 조립한 자세를 앞에서 본 모습, 아래 = 가로로 자른 면을 위에서 본 모습", "h", "start", px=True)
    S = 2.7
    dr = drum_solid(0.0)
    items = [("바닥 틀", foot_solid(), 160, [f"안내 기둥 {POST_X:g}, {POST_Z:g}", f"둥근 축 지름 {2 * PIN_R:g}"]), ("홈 원통", dr, 440, [f"지름 {2 * R:g}, 위 축 지름 {2 * J_R:g}", f"홈 깊이 {GD:g}"]),
             ("왕복 막대", rod_solid(Y_LO), 700, [f"겉 {2 * ROD_HX:.1f}, {2 * ROD_HZ:.1f}, 벽 {ROD_W:g}"]), ("위 받침판", shelf_solid(), 980, ["둥근 구멍 = 원통의 축, 네모 구멍 = 안내 기둥", "뒤쪽(그림 위쪽)이 뒤판에 닿아요"])]
    for nm, m, cx, lines in items:
        b = m.bounding_box()
        mx = (b[0] + b[3]) / 2
        fp = affinity.translate(front_proj(m), -mx, -b[1])
        g.at(cx, 480, S)
        g.printed(fp, 1.0)
        if nm == "홈 원통":
            for q in groove_faces(0.0):
                g.path(affinity.translate(q, -mx, -b[1]), "#ffffff", "#1e40af", 0.9)
            g.path(affinity.translate(mark_face(0.0), -mx, -b[1]), "#1e3a8a", "#1e3a8a", 0.4)
        g.text(cx, 480 - (b[4] - b[1]) * S - 14, nm, "t", "middle", px=True)
        g.dimension((b[3] - b[0]) / 2 + 5, 0, (b[3] - b[0]) / 2 + 5, b[4] - b[1], f"{b[4] - b[1]:.0f}", (16, 4))
        g.dimension(-(b[3] - b[0]) / 2, -4, (b[3] - b[0]) / 2, -4, f"{round(b[3] - b[0], 1):g}", (0, 13))
        pl = K.D.man_slice(tf(m, UP), {"바닥 틀": FOOT_Y1 - 1.0, "홈 원통": Y_LO + 18.0, "왕복 막대": Y_LO, "위 받침판": SH_Y0 + 4.0}[nm])
        if nm == "위 받침판":
            holes_ = unary_union([Polygon(q) for g_ in getattr(pl, "geoms", [pl]) for q in g_.interiors])
            pl = K.D.man_slice(tf(m, UP), SH_Y1 - 2.0).difference(holes_)
        pb = pl.bounds
        g.at(cx, 590, 2.0)
        g.printed(affinity.translate(pl, -mx, -(pb[1] + pb[3]) / 2), 1.0)
        for i, tx in enumerate(lines):
            g.text(cx, 662 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 712, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}. 멈춤 고리는 쓰지 않아요.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}개" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    rec, _ = walks()[(0.0,)]
    y, ph = rec[0]
    d, y, ph = scene(y + 0.4, ph)
    T = GUIDE["steps"]
    fr = {k: front_proj(m) for k, m in d.items()}
    base = box(-60, 0, 80, K.BASE_TOP)
    fp = [fr["고정 꼬치 " + h] for h in FOOT_PEGS]
    gr = groove_faces(ph)
    pair = [fr["홈 원통"]] + gr + [fr["왕복 막대"]]
    up = lambda gs, dy: [affinity.translate(g, 0, dy) for g in gs]   # noqa: E731
    o2 = [base, fr["바닥 틀"]] + fp
    o4 = o2 + pair
    o5 = o4 + [fr["위 받침판"]]
    yh, ph_ = pose_fig()
    dd, _, _ = scene(yh, ph_)
    now = [base, fr["바닥 틀"]] + fp + [front_proj(dd["홈 원통"])] + groove_faces(ph_) + [front_proj(dd["왕복 막대"]), fr["위 받침판"]]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[fr["바닥 틀"]] + fp, old=[base]),
        dict(cap=T[2], new=up(pair, 5), text=[(-34, 80, "책상에서")]),
        dict(cap=T[3], new=up(pair, 26), old=o2, arrows=[(-22, 80, -22, 52)]),
        dict(cap=T[4], new=up([fr["위 받침판"]], 8), old=o4, arrows=[(-46, 150, -46, 128)]),
        dict(cap=T[5], old=o5, sk=list(SH_PEGS)),
        dict(cap=T[6], old=now, sk_old=list(SH_PEGS), arrows=[(XR + 18, 60, XR + 18, 95), (XR + 24, 95, XR + 24, 60)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("F", "R"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.",
                              "3단계는 판 위에 그렸지만 책상에서 해요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    d, _, _ = scene()
    pr = lambda f_, k: dict(kind="print", file=f"167-{f_}.stl", solid=d[k])   # noqa: E731
    sk = lambda h: dict(kind="skewer", len=PEG_LEN, at=h, solid=d["고정 꼬치 " + h])   # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.3), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("foot", "바닥 틀")] + [sk(h) for h in FOOT_PEGS]),
        dict(text=T[2], add=[pr("drum", "홈 원통"), pr("rod", "왕복 막대")]),
        dict(text=T[3], add=[]),
        dict(text=T[4], add=[pr("shelf", "위 받침판")]),
        dict(text=T[5], add=[sk(h) for h in SH_PEGS]),
        dict(text=T[6], add=[]),
    ])
