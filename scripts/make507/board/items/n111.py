# 111 마이크로미터 나사 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m111.ts, 키트 src/mm507/kit/k110.ts(K111·diff111),
# 설계표 docs/mm507-sheets/111.md 를 따라 만듦. 좌표(mm) = 모델 × 50.
#
# 원본의 요지(원문·설계표의 결정): 굵은 나사(피치 10)와 가는 나사(피치 5)가 한 몸인 나사. 굵은 나사는 뒤판에 붙은 고정 너트 안에서
#   돌며 오르내리고, 가는 나사에 끼운 이동 너트(다이)는 안내 막대 둘에 걸려 돌지 못한다. 나사 한 바퀴에 나사는 10 mm, 이동 너트는
#   두 피치의 차 10 − 5 = 5 mm 만 간다(차동 나사 — 그만큼 곱게 움직이고 미는 힘이 크다).
#
#   ★ 감긴 방향: 설계표의 결정(2026-11-26)은 「나사산 모양은 판화대로 반대 방향(가는 나사 왼나사), 움직임은 원문대로 피치의 차」다.
#     화면 모델은 모양과 움직임을 따로 그릴 수 있지만, 출력한 나사는 나사산 모양이 곧 움직임을 정한다: 반대 방향이면 이동 너트는
#     한 바퀴에 10 + 5 = 15 mm(합)를 가서 「차만큼만」이 될 수 없다(아래 check 「두 나사가 같은 쪽으로 감김」에 숫자).
#     이 출력물은 원리(차)가 실제로 작동하도록 두 나사를 같은 쪽(오른나사)으로 감았다. HAND2 = −1 로 바꾸면 판화 모양이 되지만
#     그때는 합으로 움직이고 멈춤 자리가 모두 달라진다(이 파일의 검사는 HAND2 = +1 만 맞춰 놓았다).
#
# 출력으로 바꾼 곳:
#   · 나사산: 모델의 네모 산 대신 사다리꼴(나사를 머리가 아래로 세워, 두 너트를 눕혀 서포트 없이 뽑음). 뽑을 때 아래를 보는 옆면은 45°.
#     피치 10·5 와 바깥 지름 24·15 는 모델과 같다. 산 깊이는 산마루 1.2 이상 + 옆면 틈 0.3 이 되게 줄였다(굵은 3.5, 가는 1.45).
#     가는 나사는 짐을 안 받는 아랫옆면(뽑을 때 위를 봄)을 30° 로 눕혀 물림을 0.75 → 1.1 로 늘렸다(이동 너트는 파일 자세 그대로 뽑고 그대로 끼움).
#   · 고정 너트 틀: 고정 너트 덩이 + 뒤판까지 받침 + 안내 꼬치 두 개를 받는 귀, 한 몸. 뒤판 K9·K11 꼬치로 붙는다.
#     안내 막대(모델 지름 3.5)는 50 mm 꼬치 둘: 고정 너트 아랫면의 막힌 구멍에 꽂혀 아래로 드리운다.
#   · 멈춤: 위로 끝까지 돌리면 이동 너트 윗면이 고정 너트 아랫면에, 아래로 끝까지 돌리면 머리가 고정 너트 윗면에 닿는다.
#     위아래 힘은 나사·너트 안에서 닫혀 뒤판 꼬치·안내 꼬치는 비트는 힘만 받는다. 모델은 ±1 바퀴, 여기는 2.4 바퀴(이상).
#   · 높이: 위 끝 가까이에서 손잡이 꼬치 끝(197)만 뒤판 위끝(173)보다 높다 — 안내 꼬치를 아래에서 꽂을 자리(50 mm) 때문에 기계를 더 내릴 수 없다.
#   · 손잡이 막대(모델에 있음, 판화에 없음): 머리를 꿰는 막대, 한쪽 끝에 꼬치 손잡이(축에서 18 mm).
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판 z −6~0).
# 「축 좌표」(이 파일의 입체는 모두 이것으로 만들고 검사한다): 원점 = 나사 축 위, 높이 = 조립 y 그대로.
#   축 좌표 (x, y, z) → 조립 (x, z, ZC − y). 축 좌표 +y 는 뒤판 쪽(뒤). z 둘레로 +θ 돌림 = 위에서 보아 시계 반대 방향.
#   s = θ / 360 (돌린 바퀴 수). s = 0 은 「두 나사가 만나는 곳」(이음)이 고정 너트 아랫면 높이에 온 자세.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 111
NAME = "마이크로미터 나사"
MODEL = "m111"

DEG = math.pi / 180
SQ2 = math.sqrt(2.0)

# ═════════════════ 나사산 ═════════════════
FLANK = 45.0                     # 짐을 받는 옆면(축 좌표에서 수나사 산의 윗옆면)이 수평(축에 수직인 면)과 이루는 각 — 세워 뽑을 때 아래를 보는 옆면이 45°
KF = 1.0 / math.tan(FLANK * DEG)  # 옆면 기울기: 축 방향으로 1 갈 때 반지름 변화
FLANK_LO2 = 30.0                 # 가는 나사 산의 아래옆면(뽑을 때 위를 보는 면, 짐을 안 받음)은 30° 로 눕혀 더 깊이 물리게
C_N = 0.30                       # 옆면 틈(옆면에 수직, 한쪽) — 나선을 곧은 조각으로 이어 만들 때 0.01 쯤 줄어 재여요
HAND1 = 1                        # 굵은 나사: 오른나사(모델·판화와 같음)
HAND2 = 1                        # 가는 나사: 오른나사(같은 쪽) — 차동 나사가 되려면 같은 쪽이어야 해요(맨 위 ★)


def _ushift(k):
    """옆면 틈 C_N 을 축 방향으로 잰 것(옆면 기울기 k)"""
    return C_N * math.sqrt(1 + k * k) / k


class Thread:
    """나사산 하나의 치수. 수나사 산은 피치 반지름 R_M 에서 위로 H_W, 아래로 H_W(윗옆면 기울기 KA, 아랫옆면 KB).
    수나사 산마루 두께 = 암나사 산마루 두께가 되게 R_M 을 물리는 깊이의 가운데에 둠"""

    def __init__(self, P, hand, r_out, crest_gap, engage, z_ref, flank_lo=FLANK):
        self.P, self.HAND = P, hand
        self.KA = KF                                 # 윗옆면(짐을 받는 면, 45°)
        self.KB = 1.0 / math.tan(flank_lo * DEG)     # 아랫옆면
        self.FLANK_LO = flank_lo
        self.U_UP, self.U_LO = _ushift(self.KA), _ushift(self.KB)
        self.SK = 1.0 / self.KA + 1.0 / self.KB      # 반지름 1 에 산 두께가 바뀌는 양
        self.R_OUT = r_out
        self.C_R = crest_gap                         # 이끝 ↔ 이뿌리 틈(반지름)
        self.R_NUT_IN = r_out - engage               # 암나사 이끝(안쪽) 반지름
        self.R_ROOT = self.R_NUT_IN - crest_gap      # 수나사 골 반지름
        self.R_NUT_OUT = r_out + crest_gap           # 암나사 골 반지름
        self.R_M = (r_out + self.R_NUT_IN) / 2
        self.H_W = (P - self.U_UP - self.U_LO) / 4   # 수나사 산마루 = 암나사 산마루가 되는 반폭
        self.CREST = 2 * self.H_W - (r_out - self.R_M) * self.SK
        self.Z_REF = z_ref                           # ψ = 0 에서 산 가운데가 지나는 높이
        self.LAM = math.atan(P / (2 * math.pi * self.R_M))   # 리드각


J0 = 95.0                        # s = 0 일 때 두 나사가 만나는 곳(이음) 높이 = 고정 너트 아랫면
# 굵은 나사: 피치 10(모델 0.2 × 50), 바깥 반지름 12(모델 (0.16 + 0.08) × 50), 골 반지름 8 → 8.5(45° 옆면에 산마루 1.2 이상이 남게)
T1 = Thread(10.0, HAND1, 12.0, 0.40, 3.1, J0)
# 가는 나사: 피치 5(모델 0.1 × 50), 바깥 반지름 7.5(모델 (0.085 + 0.065) × 50), 골 반지름 4.25 → 6.05.
#   짐(이동 너트 무게, 위 끝·이음 끝에서 미는 힘)은 늘 수나사 산의 윗옆면(45°)이 받아요. 아랫옆면은 짐을 안 받고 뽑을 때 위를 보니
#   30° 로 눕혀, 45° 두 옆면(물림 0.75)보다 깊게 1.1 mm 물려요(산마루 1.2 이상·틈 0.3 그대로).
T2 = Thread(5.0, HAND2, 7.5, 0.35, 1.10, J0, FLANK_LO2)
N_SEC = 180                      # 나선 단면 점 수(2°)
DEG_DIV = 8.0                    # 비틀어 밀 때 한 칸의 각

NET = T1.P - T2.HAND * T2.P      # 한 바퀴에 이동 너트가 가는 거리 5(두 피치의 차)

# ═════════════════ 자리 ═════════════════
ZC = 39.3                        # 나사 축이 뒤판 앞면에서 떨어진 거리(모델 30). 손잡이 꼬치 끝 ZC + 18 + 2.6 ≤ 60, 손가락 뒤쪽 ZC − 18 − 8 ≥ 12 의 1.1배
HOLE_A, HOLE_B = "K9", "K11"     # 고정 너트 틀을 거는 꼬치
XA, YA = K.hole(HOLE_A)
XB, YB = K.hole(HOLE_B)
F_B, F_T = 95.0, 129.0           # 고정 너트 아랫면·윗면(높이 34: 모델 15. 위로 끝까지 가도 굵은 나사가 1.7 피치 이상 물리게)
R_BOSS = 17.0                    # 고정 너트 덩이 반지름(암나사 골 12.4 바깥 살 4.6)
GX = 21.0                        # 안내 꼬치가 축에서 떨어진 거리(모델 0.42 × 50)
R_GB = 6.0                       # 안내 꼬치 귀 반지름
RIB_HW = 5.0                     # 귀를 잇는 살 반폭(앞뒤)
WEB_HW = 9.0                     # 덩이와 뒤 판을 잇는 살 반폭(가로)
PL_HW, PL_T = 25.0, 12.0         # 뒤 판 반폭·두께(뒤판 앞면에서). 끝에서 억지로 비틀 때 판 모서리가 지렛목 — 넓을수록 K9·K11 꼬치를 덜 당겨요
SK_A = 15                        # K9·K11 꼬치: 뒤판 6 + 틀 속 9
HOLE_DEPTH = SK_A - K.BOARD_T + 0.5
G_DEPTH = 12.0                   # 안내 꼬치 막힌 구멍 깊이(고정 너트 아랫면에서)
SK_G = 50                        # 안내 꼬치 길이
G_TOP = F_B + G_DEPTH            # 안내 꼬치 위 끝 107
G_BOT = G_TOP - SK_G             # 안내 꼬치 아래 끝 57
WIN = (-4.5, 4.5, 14.5, ZC - R_BOSS - 2.3)    # 살 속 창(가로 x0, x1, 뒤판에서 z0, z1)

# 나사(높이는 s = 0 기준. 자세 s 에서는 10 s 만큼 더 올라감)
S_LO = -1.2                      # 아래 끝: 머리가 고정 너트 윗면에 닿는 바퀴 수
L1 = (F_T - (J0 + T1.P * S_LO))  # 굵은 나사 길이 46 (모델 38: 고정 너트를 높인 만큼)
Y_HB = J0 + L1                   # 머리 밑면 141
H_HEAD = 14.0                    # 머리 높이(모델 10)
Y_HT = Y_HB + H_HEAD             # 머리 윗면 155
R_HEAD = 15.0                    # 머리 반지름(모델 8): 고정 너트 윗면 살(12.4~17)에 얹혀 멈추고, 머리를 바닥에 대고 뽑을 때 나사산이 허공에 안 뜨게
L2 = 38.0                        # 가는 나사 + 끝(이음 아래) 길이(모델 0.9 + 0.08 = 49)
Y_TIP = J0 - L2                  # 가는 나사 끝 57
R_TIP0 = 5.0                     # 끝 45° 모따기 시작 반지름
KNOB_R = 18.0                    # 손잡이 꼬치가 축에서 떨어진 거리
BAR_HW = 6.0                     # 손잡이 막대 반폭(끝은 반지름 6 반원)
BAR_GAP = 2.0                    # 막대 아랫면은 머리 밑면보다 2 mm 위(아래 끝에서 고정 너트 윗면과 안 스치게)
KNOB_DEPTH = 9.5                 # 손잡이 꼬치 구멍 깊이(막대 12 mm 에 바닥 살 2.5)
KNOB_LEN = 35

# 이동 너트(높이는 s = 0, 되돌림 δ = 0 기준)
H_T = 15.0                       # 이동 너트 높이(모델 10)
T0 = J0 + T1.P * S_LO - NET * S_LO   # s = 0 에서 이동 너트 윗면 89: s = −1.2 에 이음에 닿게
R_HUB = 11.0                     # 이동 너트 가운데 둘레 반지름
BAR_D = 6.0                      # 가로대 반두께(앞뒤)
NUT_HW = GX + BAR_D              # 가로대 반길이 27(모델 0.5 × 50 = 25)
R_GH = K.SKEWER_D / 2 + 0.3      # 이동 너트 안내 구멍 반지름(꼬치와 한쪽 0.3)
DELTAS = (0.0, T2.P / 2)         # 조립 때 이동 너트를 되돌리는 거리: 이음에 닿은 그대로 0, 구멍을 맞추려고 반 바퀴 되돌리면 2.5
S_HI0 = (F_B - T0) / NET         # 위 끝(되돌림 0): 이동 너트가 고정 너트 아랫면에 닿는 바퀴 수 1.2

FINGER_D, FINGER_LEN = 16.0, 15.0
PLA = 1.24e-3                    # g/mm³


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def cyl(x, y, z0, z1, r, seg=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def cone(x, y, z0, z1, r0, r1, seg=128):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, seg).translate((x, y, z0))


def cyl_y(x, z, y0, y1, r, seg=48):
    """축 좌표에서 y 방향(앞뒤) 원기둥"""
    return tf(mf.Manifold.cylinder(y1 - y0, r, r, seg), [[1, 0, 0, x], [0, 0, 1, y0], [0, 1, 0, z]])


def cs(poly):
    return K.CM.cross_section(poly)


def bb_hit(a, b, pad=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] - pad <= q[i + 3] and q[i] - pad <= p[i + 3] for i in range(3))


def ovl(a, b):
    return vol(a ^ b) if bb_hit(a, b) else 0.0


AX = [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, ZC]]      # 축 좌표 → 조립
AX_INV = [[1, 0, 0, 0], [0, 0, -1, ZC], [0, 1, 0, 0]]  # 조립 → 축 좌표


def to_asm(m):
    return tf(m, AX)


def from_asm(m):
    return tf(m, AX_INV)


def zb(z_asm):
    """뒤판 앞면에서 z_asm 인 자리의 축 좌표 y"""
    return ZC - z_asm


# ═════════════════ 나선(비틀어 밀기) ═════════════════
def prof(t, u, hw, r_lo, r_hi):
    """축 단면: 나사산 가운데에서 축 방향 u 인 곳의 반지름(사다리꼴: 위로 hw[0]·윗옆면 KA, 아래로 hw[1]·아랫옆면 KB). 이웃 산 셋 중 가장 높은 것"""
    u = (u + t.P / 2) % t.P - t.P / 2
    best = -1e9
    for v in (u - t.P, u, u + t.P):
        r = t.R_M + (hw[0] - v) * t.KA if v >= 0 else t.R_M + (hw[1] + v) * t.KB
        best = max(best, r)
    return min(r_hi, max(r_lo, best))


def section(t, z0, hw, r_lo, r_hi, n=N_SEC):
    """높이 z0 에서 자른 나선 단면. 산 가운데 높이 z_c(ψ) = Z_REF + HAND · p · ψ / 2π (오른나사는 ψ 가 늘면 올라감)"""
    pts = []
    for j in range(n):
        psi = 2 * math.pi * j / n
        r = prof(t, z0 - t.Z_REF - t.HAND * t.P * psi / (2 * math.pi), hw, r_lo, r_hi)
        pts.append((r * math.cos(psi), r * math.sin(psi)))
    return Polygon(pts)


VIEW = [False]                   # steps3d() 가 켜는 「그림용」 표시: 나사산을 (ψ, 높이) 격자 한 장으로 매끈하게 만든다(n102 와 같음) — 빌드·검사는 늘 꺼진 채
VIEW_DPSI, VIEW_DZ = 3.0, 0.25


def thread_grid(t, z0, z1, hw, r_lo, r_hi):
    """그림용 나선 몸: 반지름 r(ψ, z) 를 격자로 찍은 닫힌 면(비틀어 밀기와 같은 모양, 모서리 선이 깨끗함)"""
    n_psi = int(round(360.0 / VIEW_DPSI))
    n_z = max(2, int(math.ceil((z1 - z0) / VIEW_DZ)))
    psi = np.arange(n_psi) * (2 * math.pi / n_psi)
    zs = np.linspace(z0, z1, n_z + 1)
    verts = []
    for z in zs:
        for a in psi:
            r = prof(t, z - t.Z_REF - t.HAND * t.P * a / (2 * math.pi), hw, r_lo, r_hi)
            verts.append((r * math.cos(a), r * math.sin(a), z))
    cb, ct = len(verts), len(verts) + 1
    verts.append((0.0, 0.0, z0))
    verts.append((0.0, 0.0, z1))
    tris = []
    for j in range(n_z):
        for i in range(n_psi):
            i2 = (i + 1) % n_psi
            a, b, c, d = j * n_psi + i, j * n_psi + i2, (j + 1) * n_psi + i2, (j + 1) * n_psi + i
            tris += [(a, b, c), (a, c, d)]
    for i in range(n_psi):
        i2 = (i + 1) % n_psi
        tris.append((cb, i2, i))
        tris.append((ct, n_z * n_psi + i, n_z * n_psi + i2))
    return mf.Manifold(mf.Mesh(vert_properties=np.array(verts, dtype=np.float32), tri_verts=np.array(tris, dtype=np.uint32)))


def thread(t, z0, z1, hw=None, r_lo=None, r_hi=None, div=DEG_DIV):
    """z0 ~ z1 나선 몸(축 좌표). 비틂 = 피치마다 HAND · 360°"""
    hw = (t.H_W, t.H_W) if hw is None else hw
    r_lo = t.R_ROOT if r_lo is None else r_lo
    r_hi = t.R_OUT if r_hi is None else r_hi
    if VIEW[0]:
        return thread_grid(t, z0, z1, hw, r_lo, r_hi)
    h = z1 - z0
    tw = t.HAND * 360.0 * h / t.P
    nd = max(1, int(math.ceil(abs(tw) / div)))
    return mf.Manifold.extrude(cs(section(t, z0, hw, r_lo, r_hi)), h, nd, tw).translate((0, 0, z0))


def cutter(t, z0, z1):
    """암나사를 파는 칼 = 옆면 틈 C_N, 이끝 틈 C_R 만큼 키운 수나사(칼은 촘촘히: 칼이 처지면 틈이 줄어요)"""
    return thread(t, z0, z1, (t.H_W + t.U_UP, t.H_W + t.U_LO), t.R_ROOT - 1.0, t.R_NUT_OUT, DEG_DIV / 2)


# ═════════════════ 나사(한 몸) ═════════════════
def thick_part():
    return thread(T1, J0, Y_HB + 0.01)


def thin_part():
    th = thread(T2, Y_TIP, J0 + 0.5)
    tip = cone(0, 0, Y_TIP, J0 + 1, R_TIP0, R_TIP0 + (J0 + 1 - Y_TIP), 96)
    return th ^ tip


def head_local():
    """머리(원기둥, 위 모서리 1 mm 모따기) + 손잡이 막대(머리를 꿰고 양쪽으로 나옴) − 손잡이 꼬치 구멍"""
    h = cyl(0, 0, Y_HB, Y_HT - 1.0, R_HEAD, 128) + cone(0, 0, Y_HT - 1.0 - 0.01, Y_HT, R_HEAD, R_HEAD - 1.0, 128)
    bar2d = LineString([(-KNOB_R, 0), (KNOB_R, 0)]).buffer(BAR_HW, 48)
    bar = K.prism(bar2d, Y_HB + BAR_GAP, Y_HT)
    m = h + bar
    return m - cyl(KNOB_R, 0, Y_HT - KNOB_DEPTH, Y_HT + 1, K.FIT_D / 2, 48)


@lru_cache(None)
def screw_local():
    """나사(축 좌표, s = 0): 가는 나사 + 굵은 나사 + 머리·손잡이 막대(한 몸)"""
    return thin_part() + thick_part() + head_local()


def screw_print():
    """뽑는 자세: 머리 윗면(손잡이 막대 윗면)이 바닥, 가는 나사 끝이 위"""
    return tf(screw_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, Y_HT]])


def pose_s(m, s):
    """나사에 붙은 입체를 s 바퀴 돌린 자세(돌리며 굵은 나사 피치만큼 올라감)"""
    return m.rotate((0, 0, 360.0 * s)).translate((0, 0, T1.P * s))


def screw_at(s, dx=0.0, dy=0.0, dz=0.0):
    return pose_s(screw_local(), s).translate((dx, dy, dz))


def knob_local():
    return cyl(KNOB_R, 0, Y_HT - KNOB_DEPTH, Y_HT - KNOB_DEPTH + KNOB_LEN, K.SKEWER_D / 2, 32)


def knob_at(s):
    return pose_s(knob_local(), s)


def knob_xz(s):
    """손잡이 꼬치의 조립 (x, z)"""
    a = 360.0 * s * DEG
    return KNOB_R * math.cos(a), ZC - KNOB_R * math.sin(a)


# ═════════════════ 이동 너트 ═════════════════
def travel2d():
    g = unary_union([Point(0, 0).buffer(R_HUB, 96), LineString([(-GX, 0), (GX, 0)]).buffer(BAR_D, 48)])
    for sx in (-1, 1):
        g = g.difference(Point(sx * GX, 0).buffer(R_GH, 48))
    return g


@lru_cache(None)
def nut_local():
    """이동 너트(축 좌표, s = 0·되돌림 0 자리: 윗면 T0)"""
    y0, y1 = T0 - H_T, T0
    m = K.prism(travel2d(), y0, y1)
    return m - cyl(0, 0, y0 - 1, y1 + 1, T2.R_NUT_IN, 96) - cutter(T2, y0 - 1.5, y1 + 1.5)


def nut_at(s, delta=0.0, dx=0.0, dy=0.0, dz=0.0, phi=0.0):
    """s 바퀴 돌린 나사에 맞는 이동 너트 자리. delta = 조립 때 되돌린 거리(되돌린 만큼 너트가 돌아 있어요), phi = 더 돌림"""
    rot = -delta / T2.P * 360.0 * T2.HAND + phi
    m = nut_local().rotate((0, 0, rot)) if rot else nut_local()
    return m.translate((dx, dy, NET * s - delta + dz))


def nut_print():
    return nut_local().translate((0, 0, -(T0 - H_T)))


# ═════════════════ 고정 너트 틀 ═════════════════
def frame2d():
    """고정 너트 틀을 위에서 본 모양(축 좌표 x, y: +y 가 뒤판 쪽)"""
    parts = [Point(0, 0).buffer(R_BOSS, 128),
             Point(-GX, 0).buffer(R_GB, 64), Point(GX, 0).buffer(R_GB, 64),
             box(-GX, -RIB_HW, GX, RIB_HW),
             box(-WEB_HW, 0, WEB_HW, ZC),
             box(-PL_HW, ZC - PL_T, PL_HW, ZC)]
    g = unary_union(parts)
    x0, x1, z0, z1 = WIN
    return g.difference(box(x0, zb(z1), x1, zb(z0)))


@lru_cache(None)
def frame_local():
    m = K.prism(frame2d(), F_B, F_T)
    m = m - cyl(0, 0, F_B - 1, F_T + 1, T1.R_NUT_IN, 128) - cutter(T1, F_B - 1.5, F_T + 1.5)
    for sx in (-1, 1):                                                   # 안내 꼬치 막힌 구멍(위 끝 원뿔)
        m = m - cyl(sx * GX, 0, F_B - 1, G_TOP + 0.5, K.FIT_D / 2, 48) - cone(sx * GX, 0, G_TOP + 0.49, G_TOP + 0.5 + K.FIT_D / 2, K.FIT_D / 2, 0.0, 48)
    for y in (YA, YB):                                                   # 뒤판 꼬치 막힌 구멍(뒤판 앞면에서 HOLE_DEPTH)
        m = m - cyl_y(0.0, y, zb(HOLE_DEPTH), ZC + 1.0, K.FIT_D / 2)
    return m


def frame_print():
    return frame_local().translate((0, 0, -F_B))


# ═════════════════ 꼬치·무대 ═════════════════
R_SK = K.SKEWER_D / 2


@lru_cache(None)
def statics():
    board = bx(-115, 115, ZC, ZC + K.BOARD_T, 3, 173)
    for y in (YA, YB):
        board = board - cyl_y(0.0, y, ZC - 1, ZC + K.BOARD_T + 1, K.FIT_D / 2, 32)
    base = bx(-120, 120, zb(63), zb(-33), 0, K.BASE_TOP)
    return dict(board=board, base=base, frame=frame_local(),
                skA=cyl_y(0.0, YA, zb(SK_A - K.BOARD_T), ZC + K.BOARD_T, R_SK, 32),
                skB=cyl_y(0.0, YB, zb(SK_A - K.BOARD_T), ZC + K.BOARD_T, R_SK, 32),
                gL=cyl(-GX, 0, G_BOT, G_TOP, R_SK, 32), gR=cyl(GX, 0, G_BOT, G_TOP, R_SK, 32))


def movers(s, delta=0.0):
    return dict(screw=screw_at(s), knob=knob_at(s), nut=nut_at(s, delta))


KO = dict(screw="나사", knob="손잡이 꼬치", nut="이동 너트", frame="고정 너트 틀", board="뒤판", base="바닥판",
          skA=f"{HOLE_A} 꼬치", skB=f"{HOLE_B} 꼬치", gL="왼쪽 안내 꼬치", gR="오른쪽 안내 꼬치")


def s_hi(delta):
    """위 끝(이동 너트 윗면이 고정 너트 아랫면에 닿는 바퀴 수) — 설계 값"""
    return (F_B - T0 + delta) / NET


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="111-screw.stl", label="나사(손잡이 막대·머리·굵은 나사·가는 나사, 한 몸)", count=1, make=screw_print,
         pose="머리 윗면(손잡이 막대 윗면)을 바닥에 놓고 가는 나사 끝이 위로 서게 뽑아요. 나사산 옆면이 45° 라 받침(서포트, 허공을 받쳐 주는 가는 기둥) 없이 뽑혀요. "
              f"높이 약 {Y_HT - Y_TIP:.0f} mm 로 길어서 바깥 벽(겉 테두리)을 3겹 이상, 채움(속을 채우는 정도)을 20퍼센트 이상으로 해요"),
    dict(file="111-fixed.stl", label="고정 너트 틀(고정 너트 + 뒤판 받침 + 안내 꼬치 귀, 한 몸)", count=1, make=frame_print,
         pose="고정 너트 아랫면(안내 꼬치 구멍이 있는 면)을 바닥에 놓고 뽑아요. 암나사 옆면이 45° 라 받침 없이 뽑혀요"),
    dict(file="111-nut.stl", label="이동 너트(가로대)", count=1, make=nut_print,
         pose="STL 파일에 놓인 그대로(넓은 면을 바닥에) 뽑아요. 뒤집지 말아요: 암나사의 눕힌 옆면이 위를 봐야 받침 없이 뽑혀요"),
]
SKEWERS = [
    dict(len=SK_A, count=2, use=f"고정 너트 틀 고정(뒤판의 {HOLE_A}·{HOLE_B} 구멍에서 틀 속까지)", at=[HOLE_A, HOLE_B]),
    dict(len=SK_G, count=2, use="안내 꼬치(이동 너트 양 끝 구멍을 꿰어 고정 너트 아랫면 구멍에 꽂음)", at=[]),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 막대 끝 구멍에 세워 꽂음)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []

STEP_TEXT = [
    f"무대를 세워 둬요. 꼬치를 잘라요: {SK_A} mm 2개, {SK_G} mm 2개, {KNOB_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
    f"고정 너트 틀(가운데에 암나사 구멍, 곧 안쪽에 나사산이 있는 구멍이 뚫린 덩이)의 넓은 뒷면을 뒤판 앞면에 대고 두 구멍을 {HOLE_A}·{HOLE_B} 에 맞춰요. {SK_A} mm 꼬치 두 개를 뒤판 뒤에서 {HOLE_A}·{HOLE_B} 로 끝까지 밀어 넣어요.",
    "나사를 가는 나사가 아래로 오게 들고 고정 너트 구멍에 위에서 넣어요. 가는 나사는 그냥 들어가고, 굵은 나사가 닿으면 위에서 보아 시계 방향으로 돌려 내려요. "
    "머리가 고정 너트 윗면에 닿으면 멈춰요.",
    "이동 너트를 출력판(프린터 바닥판)에 닿았던 면이 아래로 가게 들어요. 가는 나사 끝에 아래에서 대고, 위에서 보아 시계 반대 방향으로 돌려 올려요. 굵은 나사가 시작되는 턱에 닿으면 멈춰요. "
    "이동 너트 양 끝 구멍이 고정 너트 아랫면의 두 구멍 바로 밑에 오게 해요. 어긋나 있으면 너트를 조금(반 바퀴보다 적게) 되돌려 맞춰요.",
    f"{SK_G} mm 꼬치 두 개를 아래에서 이동 너트 양 끝 구멍에 하나씩 꿰어, 고정 너트 아랫면 구멍 끝까지 밀어 올려요. 이 안내 꼬치가 이동 너트를 돌지 못하게 잡아요.",
    f"{KNOB_LEN} mm 꼬치를 손잡이 막대 끝 구멍에 바닥까지 꽂아요.",
    "손잡이를 위에서 보아 시계 반대 방향으로 돌려요. 나사는 한 바퀴에 10 mm 올라가는데 이동 너트는 5 mm 만 올라가요. "
    "이동 너트가 고정 너트 아랫면에 닿으면 멈춰요. 거꾸로 돌리면 머리가 고정 너트 윗면에 닿아 멈춰요. "
    "방향을 바꾸면 손잡이가 아주 조금(2° 쯤) 헛돌아요. 나사산 사이에는 잘 돌도록 틈이 조금 있어요. 그래서 이동 너트를 손가락으로 받쳐 올리면 너트가 이 틈만큼({PLAY} mm 쯤) 들려요. "
    "이때 손잡이를 돌려도 처음 {BACK}° 쯤은 너트가 움직이지 않아요. 손을 떼면 너트가 제 무게로 내려앉아 다시 바로 따라와요.",
]

GUIDE = dict(
    principle="한 몸인 나사에 굵은 나사(피치 10 mm)와 가는 나사(피치 5 mm)가 이어져 있어요. 피치는 나사산과 나사산 사이 거리예요. "
              "굵은 나사는 뒤판에 붙은 고정 너트 안에서 돌아서, 한 바퀴에 나사 전체가 10 mm 올라가요. "
              "가는 나사에 끼운 이동 너트는 안내 꼬치에 걸려 돌지 못해서, 나사가 한 바퀴 돌 때 가는 나사를 따라 5 mm 내려와요. "
              "그래서 이동 너트는 10 mm 에서 5 mm 를 뺀 5 mm 만 올라가요(두 피치의 차). 이런 나사를 차동 나사(두 나사산 간격의 차로 움직이는 나사)라고 해요. "
              "한 바퀴에 조금만 움직이니 너트를 아주 곱게 옮길 수 있고, 같은 손힘으로 큰 힘을 낼 수 있어요.",
    steps=STEP_TEXT,
    ask=[
        "손잡이를 두 바퀴 돌리면 나사와 이동 너트는 각각 몇 mm 올라갈까요? 가는 나사의 피치가 8 mm 라면 이동 너트는 한 바퀴에 몇 mm 갈까요?",
        "가는 나사를 굵은 나사와 반대쪽으로 감았다면 이동 너트는 한 바퀴에 몇 mm 갔을까요? 왜 이 장치는 두 나사를 같은 쪽으로 감아야 할까요?",
    ],
    simplify=[
        "책 그림에는 가는 나사의 나사산이 굵은 나사와 반대쪽으로 기울어 그려져 있어요. 그런데 실제로 반대쪽으로 감으면 이동 너트가 두 피치를 더한 15 mm 씩 움직여서, "
        "책 글이 말하는 「두 피치의 차만큼만 나아간다」가 되지 않아요. 출력한 나사는 나사산 모양대로 움직이니까, 차만큼 움직이도록 두 나사를 같은 쪽(보통 나사 방향)으로 감았어요.",
        f"모델의 네모 나사산을 옆면이 45° 로 기운 사다리꼴 나사산으로 바꿨어요. 세워서 받침 없이 뽑으려고요. 피치(10 mm, 5 mm)와 바깥 지름({2 * T1.R_OUT:g} mm, {2 * T2.R_OUT:g} mm)은 모델과 같아요. "
        f"산 꼭대기를 1.2 mm 넘게 남기고 너트와의 틈도 두려면 산 깊이가 4 mm 에서 {T1.R_OUT - T1.R_ROOT:g} mm(굵은 나사), 3.25 mm 에서 {T2.R_OUT - T2.R_ROOT:.2f} mm(가는 나사)로 얕아져요. "
        f"가는 나사는 산이 작아서, 힘을 받지 않는 아래쪽 옆면만 30° 로 더 눕혀 너트에 {T2.R_OUT - T2.R_NUT_IN:.1f} mm 물리게 했어요(두 옆면 모두 45° 면 0.75 mm). "
        "그래서 이동 너트는 뽑은 그대로, 출력판에 닿았던 면을 아래로 해서 끼워요.",
        f"고정 너트 높이를 15 mm 에서 {F_T - F_B:g} mm 로, 이동 너트를 10 mm 에서 {H_T:g} mm 로 키웠어요. 끝까지 돌려도 굵은 나사가 고정 너트에 넉넉히 물리게 하려고요.",
        f"모델은 한 바퀴 앞뒤로 오가지만, 여기서는 위아래 끝에 멈춤을 두었어요: 위 끝은 이동 너트가 고정 너트 아랫면에, 아래 끝은 나사 머리가 고정 너트 윗면에 닿아요({2 * abs(S_LO):g} 바퀴 이상). "
        "그래서 머리를 모델(지름 16 mm)보다 굵게(지름 30 mm) 했어요. 끝에서 억지로 돌려도 위아래로 미는 큰 힘은 나사와 두 너트끼리 주고받아서, 꼬치는 손으로 비트는 힘만 조금 받아요. 모델의 안내 막대 끝 멈춤 너트는 쓰지 않아요.",
        f"모델의 안내 막대 두 개(여기서는 안내 꼬치, 지름 3.5 mm)는 {SK_G} mm 꼬치 두 개로 했어요. 고정 너트 아랫면 구멍에 꽂혀 아래로 드리워요. 모델의 받침 팔은 고정 너트와 한 몸인 받침으로, 뒤판 {HOLE_A}·{HOLE_B} 꼬치에 붙어요.",
        f"모델의 손잡이 막대(양 끝에 동그란 알)는 막대 한쪽 끝에 꼬치 손잡이를 세워 꽂게 했어요(축에서 {KNOB_R:g} mm). 나사 축을 뒤판에서 30 mm(모델) 대신 {ZC:g} mm 앞에 두어 손가락이 뒤판에 닿지 않게 했어요.",
        f"높이: 고정 너트 가운데를 모델 110 mm 에서 {(F_B + F_T) / 2:g} mm 로, 두 나사가 만나는 곳의 높이를 91 mm 에서 {J0:g} mm 로 옮겼어요. 이동 너트는 위 끝에서 고정 너트에 닿아야 해서 모델보다 고정 너트 가까이에 있어요. "
        f"안내 꼬치({SK_G} mm)를 아래에서 꽂을 자리가 있어야 해서 기계를 더 내릴 수 없어요. 그래서 위 끝 가까이 돌리면 손잡이 꼬치 끝만 뒤판 위끝보다 20 mm 넘게 높이 올라가요. 뒤판 앞에 떠 있어 아무 데도 닿지 않아요.",
    ],
    note="나사는 머리 윗면을 바닥에 대고 세워서, 고정 너트 틀과 이동 너트는 넓은 면을 바닥에 놓고 모두 받침 없이 뽑아요. 나사산이 매끄럽게 나오게 층 높이(한 겹의 두께) 0.2 mm 이하, 바깥 벽 3겹 이상으로 해요. "
         "나사가 뻑뻑하면 나사산에 연필심 가루를 문질러요. 가는 나사의 산은 얕으니("
         f"{T2.R_OUT - T2.R_ROOT:.2f} mm) 이동 너트를 비뚤게 끼우지 말고 곧게 대고 돌려요. "
         "끝에 닿으면 더 돌리지 말아요(그 힘은 나사와 너트가 받아요).",
)


# ═════════════════ 검사 도우미 ═════════════════
def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def overhang_layers(m, dz=0.3, allow=1.0):
    """뽑는 자세 입체를 층마다 잘라, 위층이 아래층(45° 비탈 허용)보다 밖으로 나간 넓이(mm²): (가장 큰 층, 높이)"""
    top = m.bounding_box()[5]
    prev = K.D.man_slice(m, dz / 2)
    worst, at = 0.0, 0.0
    z = dz / 2 + dz
    while z < top - 0.05:
        cur = K.D.man_slice(m, z)
        a = cur.difference(prev.buffer(dz * allow + 0.03, 16)).area
        if a > worst:
            worst, at = a, z
        prev = cur
        z += dz
    return worst, at


def _free(f, lim, it=10, tol=1e-4):
    """f(s) ≤ tol 인 가장 큰 s(0~lim, 이분법). lim 에서도 안 닿으면 None"""
    if f(lim) <= tol:
        return None
    lo, hi = 0.0, lim
    for _ in range(it):
        mid = (lo + hi) / 2
        if f(mid) <= tol:
            lo = mid
        else:
            hi = mid
    return lo


def thick_piece(s, yc):
    """굵은 나사에서 높이 yc(자세 s 에서) 둘레 34 mm 만 — 고정 너트와 맞대는 검사용"""
    a = yc - T1.P * s
    return pose_s(thread(T1, max(J0, a - 17.0), min(Y_HB, a + 17.0)), s)


def thin_piece(s, yc):
    a = yc - T1.P * s
    return pose_s(thread(T2, max(Y_TIP + 3.0, a - 12.0), min(J0, a + 12.0)), s)


@lru_cache(None)
def fixed_core():
    """고정 너트 덩이만(축 둘레 반지름 16 안) — 나사산 검사용"""
    return frame_local() ^ cyl(0, 0, F_B - 1, F_T + 1, 16.0, 128)


def axial_free_thick(s):
    """굵은 나사를 자세 s 에서 위·아래로 밀어 고정 너트 나사산에 닿기까지 → (위, 아래)"""
    B = thick_piece(s, (F_B + F_T) / 2)
    N = fixed_core()
    up = _free(lambda d: vol(B.translate((0, 0, d)) ^ N), 1.5)
    dn = _free(lambda d: vol(B.translate((0, 0, -d)) ^ N), 1.5)
    return up, dn


def axial_free_thin(s, delta=0.0):
    """이동 너트를 자세 s 에서 가는 나사에 대고 위·아래로 밀어 나사산에 닿기까지 → (위, 아래)"""
    Nn = nut_at(s, delta)
    yc = T0 + NET * s - delta - H_T / 2
    B = thin_piece(s, yc)
    up = _free(lambda d: vol(B ^ Nn.translate((0, 0, d))), 1.5)
    dn = _free(lambda d: vol(B ^ Nn.translate((0, 0, -d))), 1.5)
    return up, dn


def axial_slice(m):
    """축 좌표 입체를 y = 0 면(축을 지나는 면)으로 자른 모양 (x, 높이)"""
    return K.D.man_slice(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), 0.0)


def _segs(sec, x, y0, y1):
    seg = LineString([(x, y0), (x, y1)]).intersection(sec)
    out = [(min(g.coords[0][1], g.coords[-1][1]), max(g.coords[0][1], g.coords[-1][1])) for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.length > 0.05]
    return sorted(out)


def _widths(sec, x, y0, y1):
    seg = LineString([(x, y0), (x, y1)]).intersection(sec)
    return [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.length > 0.05]


def thread_shape(t, male, female, yc, half, xmax):
    """수나사·암나사를 축을 지나는 면으로 잘라 나사산 모양을 잰다"""
    sb = axial_slice(male).intersection(box(0, yc - half, xmax, yc + half))
    sn = axial_slice(female).intersection(box(0, yc - half, xmax, yc + half))
    def flanks(sec, r1, r2):
        """산 하나의 윗끝·아랫끝 높이를 두 반지름에서 재어 두 옆면이 수평과 이루는 각(윗옆면, 아랫옆면)"""
        s1, s2 = _segs(sec, r1, yc - half + 1, yc + half - 1), _segs(sec, r2, yc - half + 1, yc + half - 1)
        a = s1[len(s1) // 2]
        b = min(s2, key=lambda q: abs((q[0] + q[1]) / 2 - (a[0] + a[1]) / 2))
        return math.degrees(math.atan2(abs(a[1] - b[1]), r2 - r1)), math.degrees(math.atan2(abs(a[0] - b[0]), r2 - r1))
    r1, r2 = t.R_NUT_IN + 0.1, t.R_OUT - 0.1
    up_b, lo_b = flanks(sb, r1, r2)                 # 수나사 산: 윗옆면(나사를 거꾸로 세워 뽑을 때 아래를 봄), 아랫옆면
    up_n, lo_n = flanks(sn, r1, r2)                 # 암나사 산: 윗옆면, 아랫옆면(너트를 그대로 뽑을 때 아래를 봄)
    crest_b = max(_widths(sb, t.R_OUT - 0.05, yc - half + 1, yc + half - 1))
    nut_teeth = _widths(sn, t.R_NUT_IN + 0.05, yc - half + 1, yc + half - 1)
    crest_n = sorted(nut_teeth)[len(nut_teeth) // 2] if nut_teeth else 0.0
    gap_min = sb.distance(sn)
    cross = [g for g in getattr(LineString([(t.R_M, yc - half + 1), (t.R_M, yc + half - 1)]).intersection(sb), "geoms", [])]
    lmax = max(g.length for g in cross)
    centers = sorted((g.coords[0][1] + g.coords[-1][1]) / 2 for g in cross if g.length > lmax - 0.05)
    pitch = (centers[-1] - centers[0]) / (len(centers) - 1) if len(centers) > 1 else 0.0
    return dict(tilt=min(up_b, lo_n), lo=max(lo_b, up_n), crest_b=crest_b, crest_n=crest_n, gap=gap_min, pitch=pitch, depth=t.R_OUT - t.R_ROOT, engage=sb.bounds[2] - sn.bounds[0])


def _modulus(g):
    """단면의 굽힘 단면 계수 Z = I / c 의 최솟값(굽히는 방향을 15° 씩 돌려 가며). 단위 mm³"""
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        I = 0.0
        for p in getattr(r, "geoms", [r]):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    I += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, I / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def _modulus_axis(g):
    """가로축 둘레(모양의 세로 방향으로 굽힘) 단면 계수"""
    c = g.centroid
    g = affinity.translate(g, -c.x, -c.y)
    I = 0.0
    for p in getattr(g, "geoms", [g]):
        p = orient(p)
        for ring in [p.exterior] + list(p.interiors):
            cc = list(ring.coords)
            for (x0, y0), (x1, y1) in zip(cc, cc[1:]):
                I += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
    return I / max(abs(g.bounds[1]), abs(g.bounds[3]))


PUSH_N = 10.0                    # 손 힘(뉴턴)
SIGMA_MAX = 10.0                 # 층 사이 응력 기준(메가파스칼)
SIG_BAMBOO = 35.0                # 대나무 꼬치 굽힘 기준(메가파스칼)
MU_LO, MU_HI = 0.3, 0.5
MU_THREAD_MIN = 0.1              # 연필심 가루를 바른 나사산의 가장 매끄러운 마찰 계수(마찰이 작을수록 나사가 키우는 힘이 커요)


def rho(mu):
    """나사산 옆면(45°)에서의 마찰각"""
    return math.atan(mu / math.cos(FLANK * DEG))


def k_raise(t, mu):
    """짐을 거슬러 미는 쪽: 돌림 힘 = 축 힘 × 이 값"""
    return t.R_M * math.tan(t.LAM + rho(mu))


def k_lower(t, mu):
    """짐이 밀어 주는 쪽(음수면 오히려 돌림 힘이 더 들어요)"""
    return t.R_M * math.tan(t.LAM - rho(mu))


def stop_forces(torque, mu=MU_THREAD_MIN):
    """끝에 닿은 뒤 torque(뉴턴·mm)로 더 돌릴 때 나사가 키우는 축 방향 힘(뉴턴). 끝 면 마찰이 돌림을 덜어 주는 몫은 안 셈(힘을 크게 잡음)
    위 끝: 이동 너트가 고정 너트를 밀어요 — 굵은 나사는 짐을 들고(올림), 가는 나사는 짐이 밀어 줘요(차동): T = W(k_raise1 − k_lower2)
    아래 끝(머리): 머리가 고정 너트 윗면을 눌러요 — 굵은 나사만: T = W k_raise1
    아래 끝(이음, 되돌림 0 일 때): 이동 너트가 이음 턱을 밀어요 — 가는 나사만: T = W k_raise2"""
    return dict(hi=torque / (k_raise(T1, mu) - k_lower(T2, mu)), head=torque / k_raise(T1, mu), joint=torque / k_raise(T2, mu))


def lock_ratio(mu):
    """이동 너트가 안내 꼬치에 눌리는 마찰이 너트를 미는 힘을 이기는 정도(1 이상이면 끼어서 안 움직임)"""
    return mu * k_raise(T2, mu) / GX


def lock_mu():
    lo, hi = 0.0, 5.0
    for _ in range(50):
        mid = (lo + hi) / 2
        if lock_ratio(mid) < 1.0:
            lo = mid
        else:
            hi = mid
    return lo


def shaft_stress(s):
    """손잡이 꼬치 끝을 옆으로 PUSH_N 밀 때 나사를 높이마다 잘라(층과 같은 면) 잰 굽힘 응력의 가장 큰 곳(고정 너트 윗면 위)"""
    tip_y = Y_HT - KNOB_DEPTH + KNOB_LEN
    W = screw_local()
    best = None
    y = max(F_T - T1.P * s, J0) + 0.2
    while y <= Y_HT - 0.2:
        sec = K.D.man_slice(W, y)
        z = _modulus(sec)
        sig = PUSH_N * (tip_y - y) / z
        if best is None or sig > best["sigma"]:
            best = dict(sigma=sig, y=y + T1.P * s, Z=z, arm=tip_y - y)
        y += 0.5
    return best


def frame_stress(M):
    """고정 너트 틀을 높이마다 잘라(층과 같은 면) 굽힘 모멘트 M(뉴턴·mm)이 걸릴 때 가장 큰 응력"""
    m = frame_local()
    best = None
    y = F_B + 0.2
    while y < F_T - 0.1:
        sec = K.D.man_slice(m, y)
        Z = _modulus(sec)
        sig = M / Z
        if best is None or sig > best["sigma"]:
            best = dict(sigma=sig, y=y, Z=Z)
        y += 0.5
    return best


def cantilever_stress(F):
    """고정 너트 틀이 나사 축 자리에서 위아래로 F 를 받을 때, 뒤판에서 z 마다 잘라(옆에서 본 단면) 잰 굽힘 응력 — 층을 따라 가는 방향"""
    m = to_asm(frame_local())
    best = None
    z = 0.3
    while z < ZC - 2:
        sec = K.D.man_slice(m, z)
        Z = _modulus_axis(sec)
        sig = F * (ZC - z) / Z
        if best is None or sig > best["sigma"]:
            best = dict(sigma=sig, z=z, Z=Z)
        z += 0.5
    return best


def bar_root_stress():
    """손잡이 꼬치 끝(손가락 가운데)을 옆·앞뒤로 10 뉴턴 밀 때 손잡이 막대가 머리에서 나오는 곳(머리 바깥 0.2 mm)의 단면 응력.
    나사는 머리를 바닥에 대고 세워 뽑아 막대의 층이 수평이에요: 굽힘은 층을 따라, 비틂의 전단은 층 사이에도 걸려요"""
    x0 = R_HEAD + 0.2
    sec = K.D.man_slice(tf(screw_local(), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]]), x0)   # (가로 y, 높이)
    c = sec.centroid
    b = sec.bounds[2] - sec.bounds[0]
    h = sec.bounds[3] - sec.bounds[1]
    arm_v = (Y_HT - KNOB_DEPTH + KNOB_LEN - FINGER_LEN / 2) - c.y                 # 손가락 가운데에서 단면 가운데까지 높이
    M = PUSH_N * math.hypot(arm_v, KNOB_R - x0)                                    # 앞뒤로 밀 때 굽힘 + 옆 팔
    sig = M / _modulus(sec)
    a_, b_ = max(b, h), min(b, h)
    tau = PUSH_N * arm_v / ((1 / 3 - 0.21 * b_ / a_ * (1 - b_ ** 4 / (12 * a_ ** 4))) * a_ * b_ ** 2)   # 네모 단면 비틂(옆으로 밀 때)
    return dict(sigma=sig, tau=tau, b=b, h=h, arm=arm_v)


def lateral_reach(s, delta=0.0):
    """안내 꼬치가 옆으로 어긋날 때 이동 너트가 힘 안 받고 비켜 갈 수 있는 거리(축 좌표 x): 굵은 나사가 고정 너트 안에서 기울 수 있는 만큼(입체로)
    + 이동 너트가 가는 나사 위에서 옆으로 밀릴 수 있는 만큼(입체로) + 안내 구멍 틈"""
    yc = min(F_T, Y_HB + T1.P * s)
    y0 = max(F_B, J0 + T1.P * s)
    pivot = (y0 + yc) / 2
    B = thick_piece(s, pivot)
    N = fixed_core()

    def tilt(a):
        return B.translate((0, 0, -pivot)).rotate((0, a, 0)).translate((0, 0, pivot))
    a_max = _free(lambda a: vol(tilt(a) ^ N), 4.0, it=12)
    yn = T0 + NET * s - delta - H_T / 2
    Bt = thin_piece(s, yn)
    d_nut = _free(lambda d: vol(Bt ^ nut_at(s, delta, dx=d)), 1.5, it=12)
    lat_screw = (a_max or 0) * DEG * (pivot - yn)
    # 가장 옆으로 밀린 이동 너트가 축 방향으로 나사산을 타 넘을 수 있나: 그 자리에서 위·아래로 밀어 닿기까지
    Nn = nut_at(s, delta, dx=(d_nut or 0) * 0.98)
    up = _free(lambda d: vol(Bt ^ Nn.translate((0, 0, d))), T2.P / 2, it=9)
    dn = _free(lambda d: vol(Bt ^ Nn.translate((0, 0, -d))), T2.P / 2, it=9)
    return dict(a=a_max, lat_screw=lat_screw, d_nut=d_nut, total=lat_screw + (d_nut or 0) + (R_GH - R_SK), up=up, dn=dn)


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    S = statics()
    # 1 자리
    ok_holes = K.name_of(XA, YA) == HOLE_A and K.name_of(XB, YB) == HOLE_B and XA == XB == 0.0
    rows.append(K.row("뒤판 꼬치 자리가 구멍 위, 나사 축은 그 바로 앞(가운데 줄)", ok_holes and F_B + K.FIT_D / 2 + 2 <= YA and YB + K.FIT_D / 2 + 2 <= F_T,
                      f"고정 너트 틀 {HOLE_A}·{HOLE_B}(높이 {YA:g}·{YB:g}, 틀 높이 {F_B:g}~{F_T:g} 안). 나사 축은 뒤판 앞면에서 {ZC:g} mm, 가로 0(K 줄)"))

    # 2 나사산 모양(잘라서 잼)
    ts1 = thread_shape(T1, thick_piece(0.0, 112.0), fixed_core(), 112.0, 14.0, 15.0)
    yn = T0 - H_T / 2
    ts2 = thread_shape(T2, thin_piece(0.0, yn), nut_at(0.0) ^ cyl(0, 0, 0, 200, 10.0), yn, 6.5, 9.5)
    ok = all(ts["tilt"] >= 44.5 and ts["crest_b"] >= 1.2 and ts["crest_n"] >= 1.2 and 0.29 <= ts["gap"] <= 0.36 for ts in (ts1, ts2)) \
        and abs(ts1["pitch"] - T1.P) < 0.05 and abs(ts2["pitch"] - T2.P) < 0.05
    ok = ok and ts1["engage"] >= 3.0 and ts2["engage"] >= 1.0
    rows.append(K.row("두 나사산 모두 서포트 없이 뽑히는 사다리꼴(뽑을 때 아래를 보는 옆면 45°), 산마루 1.2 mm 이상, 옆면 틈 한쪽 0.3 안팎, 피치가 모델과 같음, 가는 나사도 1 mm 넘게 물림", ok,
                      "나사·너트를 축을 지나는 면으로 잘라 쟀어요. "
                      + "; ".join(f"{nm}: 뽑을 때 아래를 보는 옆면 {ts['tilt']:.1f}°(다른 옆면 {ts['lo']:.1f}°), 피치 {ts['pitch']:.2f}, 깊이 {ts['depth']:.2f}, 수나사 산마루 {ts['crest_b']:.2f}, 암나사 산마루 {ts['crest_n']:.2f}, "
                                  f"가장 가까운 틈 {ts['gap']:.3f}(옆면 {C_N:g}), 이끝 틈 {t.C_R:g}, 물리는 깊이 {ts['engage']:.2f}"
                                  for nm, ts, t in (("굵은 나사와 고정 너트", ts1, T1), ("가는 나사와 이동 너트", ts2, T2)))))

    # 3 나선 입체끼리 겹침(여러 자세 + 옆으로 밀림)
    worst, where = 0.0, ""
    s_all = [S_LO + k * (s_hi(DELTAS[-1]) - S_LO) / 12 for k in range(13)]
    for s in s_all:
        v = vol(thick_piece(s, (F_B + F_T) / 2) ^ fixed_core())
        if v > worst:
            worst, where = v, f"굵은 나사, {s:+.2f} 바퀴"
        for d in DELTAS:
            if s > s_hi(d) + 1e-9:
                continue
            yc = T0 + NET * s - d - H_T / 2
            v = vol(thin_piece(s, yc) ^ nut_at(s, d))
            if v > worst:
                worst, where = v, f"가는 나사, {s:+.2f} 바퀴, 되돌림 {d:g}"
    for k in range(6):
        s = -1.1 + 0.43 * k
        B1 = thick_piece(s, (F_B + F_T) / 2)
        B2 = thin_piece(s, T0 + NET * s - H_T / 2)
        for dx, dy in ((0.3, 0), (-0.3, 0), (0, 0.3), (0, -0.3)):
            v1 = vol(B1.translate((dx, dy, 0)) ^ fixed_core())
            v2 = vol(B2 ^ nut_at(s, dx=dx, dy=dy))
            if max(v1, v2) > worst:
                worst, where = max(v1, v2), f"{s:+.2f} 바퀴, 옆으로 0.3 밀림"
    rad1 = _free(lambda d: vol(thick_piece(0.0, 112.0).translate((d, 0, 0)) ^ fixed_core()), 1.0)
    rad2 = _free(lambda d: vol(thin_piece(0.0, yn) ^ nut_at(0.0, dx=d)), 1.0)
    rows.append(K.row("나선 입체끼리 겹침 0.01 세제곱 mm 이하(나사를 끝에서 끝까지 13자세 × 되돌림 두 가지 + 옆으로 0.3 mm 밀린 24자세)",
                      worst <= 0.01 and rad1 is not None and rad1 >= 0.3 and rad2 is not None and rad2 >= 0.3,
                      f"가장 큰 겹침 {worst:.5f} 세제곱 mm{(' (' + where + ')') if where else ''}. 옆으로 밀면 굵은 나사는 {rad1:.2f} mm, 이동 너트는 {rad2:.2f} mm 에서 나사산이 닿아요"))

    # 4 한 바퀴에 가는 거리(입체로)
    ss = [S_LO + 0.4 * k for k in range(7)]
    sc_mid, nu_mid, plays1, plays2 = [], [], [], []
    for s in ss:
        u1, d1 = axial_free_thick(s)
        u2, d2 = axial_free_thin(s)
        if None in (u1, d1, u2, d2):
            sc_mid.append(None)
            continue
        sm = T1.P * s + (u1 - d1) / 2                       # 나사 높이(쉬는 자리 기준)
        nm = NET * s + (u2 - d2) / 2                        # 이동 너트 높이(나사가 sm 에 있을 때, 나사에 대고 잼)
        sc_mid.append(sm)
        nu_mid.append(nm + (u1 - d1) / 2)
        plays1.append(u1 + d1)
        plays2.append(u2 + d2)
    okm = all(m is not None for m in sc_mid)
    if okm:
        A = np.vstack([np.array(ss), np.ones(len(ss))]).T
        k1 = np.linalg.lstsq(A, np.array(sc_mid), rcond=None)[0][0]
        k2 = np.linalg.lstsq(A, np.array(nu_mid), rcond=None)[0][0]
    else:
        k1 = k2 = 0.0
    ratio = k1 / k2 if k2 else 0.0
    rows.append(K.row("나사 한 바퀴에 나사는 10 mm, 이동 너트는 두 피치의 차 5 mm 감(입체로 잼) — 이동 너트는 나사의 절반, 위에서 보아 시계 반대로 돌리면 둘 다 올라감",
                      okm and abs(k1 - T1.P) < 0.03 and abs(k2 - NET) < 0.03 and abs(ratio - 2.0) < 0.02,
                      f"나사를 {S_LO:g} 바퀴부터 0.4 바퀴씩 7자세로 돌려 가며 굵은 나사를 고정 너트에 대고, 이동 너트를 가는 나사에 대고 위아래로 밀어 나사산이 닿는 두 곳의 가운데를 쟀어요: "
                      f"한 바퀴에 나사 {k1:+.3f} mm, 이동 너트 {k2:+.3f} mm(+ 는 위로), 비 {ratio:.3f}(모델 0.2 와 0.1 의 50배, 비 2). "
                      f"{2 * abs(S_LO):g} 바퀴 돌리면 나사 {2 * abs(S_LO) * k1:.1f} mm, 이동 너트 {2 * abs(S_LO) * k2:.1f} mm"))

    # 5 감긴 방향(차동)
    turn_test = 0.5
    u_a, d_a = axial_free_thin(turn_test)
    rel = (NET - T1.P) * turn_test                              # 가는 나사 위에서 이동 너트가 움직인 거리(나사에 대해)
    rows.append(K.row("두 나사가 같은 쪽(오른나사)으로 감김: 이동 너트는 나사에 대해 거꾸로 움직여 두 피치의 차만 감(반대쪽으로 감으면 합 15 mm)",
                      T1.HAND == T2.HAND == 1 and u_a is not None and d_a is not None and abs(k2 - (T1.P - T2.P)) < 0.03,
                      f"반 바퀴 돌린 자세에서 이동 너트는 가는 나사를 따라 나사에 대해 {rel:+.1f} mm(아래로) 옮겨 앉아야 나사산이 맞물려요(그 자리에서 위로 {u_a:.2f}·아래로 {d_a:.2f} mm 놀음). "
                      f"그래서 한 바퀴에 {T1.P:g} − {T2.P:g} = {T1.P - T2.P:g} mm. 판화처럼 가는 나사를 왼나사로 감으면 이동 너트가 나사에 대해 위로 옮겨 앉아 {T1.P + T2.P:g} mm(합)를 가서 원문의 「차만큼만」이 안 돼요(설계표 결정과 다른 점 — 맨 위 ★)"))

    # 6 헛도는 각
    pl1, pl2 = max(plays1), max(plays2)
    rot_p = _free(lambda d: max(ovl(nut_at(0.0, phi=d, dz=T2.HAND * T2.P * d / 360.0), S["gL"]), ovl(nut_at(0.0, phi=d, dz=T2.HAND * T2.P * d / 360.0), S["gR"])), 5.0, it=12)
    rot_m = _free(lambda d: max(ovl(nut_at(0.0, phi=-d, dz=-T2.HAND * T2.P * d / 360.0), S["gL"]), ovl(nut_at(0.0, phi=-d, dz=-T2.HAND * T2.P * d / 360.0), S["gR"])), 5.0, it=12)
    rot_play = (rot_p or 0) + (rot_m or 0)
    back = (pl1 + pl2) / NET * 360.0
    BACK = 5 * round(back / 5)                         # 이 값이 마지막 단계 글의 숫자와 같아야 해요
    ok6 = rot_p is not None and rot_m is not None and rot_play < 3.0 and pl1 < 1.2 and pl2 < 1.2 and f"{BACK}° 쯤" in STEP_TEXT[-1] \
        and f"({max(1, round(rot_play)):.0f}° 쯤)" in STEP_TEXT[-1]
    rows.append(K.row("방향을 바꿀 때 헛도는 각을 학생 글에 적음", ok6,
                      f"이동 너트는 안내 구멍 틈(한쪽 0.3) 때문에 축 둘레로 시계 반대 {rot_p or 0:.2f}°·시계 {rot_m or 0:.2f}° 돌 수 있어요(합 {rot_play:.1f}°): 방향을 바꾸면 손잡이가 이만큼 너트를 끌고 헛돌아요. "
                      f"축 방향 놀음은 굵은 나사 {min(plays1):.2f}~{pl1:.2f} mm, 가는 나사 {min(plays2):.2f}~{pl2:.2f} mm. 나사와 이동 너트는 제 무게로 늘 나사산 아래쪽 옆면에 얹혀 있어 방향을 바꿔도 바로 따라와요. "
                      f"손가락으로 이동 너트를 받쳐 올리면 두 놀음을 합한 {pl1 + pl2:.2f} mm 가 이동 너트 한 바퀴 5 mm 의 {back:.0f}° 몫이라 그만큼 헛돌 수 있어요. 마지막 단계 글에 적었어요"))

    # 7 안내: 돌지 못하고 곧게, 안내 꼬치에서 안 빠짐
    guides = S["gL"] + S["gR"]
    slide_ok, slide_w = True, 0.0
    for d in DELTAS:
        for s in (S_LO, 0.0, s_hi(d) - 1e-3):
            v = ovl(nut_at(s, d), guides)
            slide_w = max(slide_w, v)
    lo_bot = T0 + NET * S_LO - DELTAS[-1] - H_T
    in_g = lo_bot - G_BOT
    ok7 = slide_w <= 0.01 and in_g >= 5.0 and rot_play < 3.0
    rows.append(K.row("이동 너트는 안내 꼬치 두 개에 걸려 돌지 못하고 곧게만 감, 가장 낮을 때도 꼬치에서 안 빠짐", ok7,
                      f"끝에서 끝까지(되돌림 0·2.5) 이동 너트와 안내 꼬치 겹침 {slide_w:.4f} 세제곱 mm. 이동 너트 아랫면이 가장 낮을 때 {lo_bot:.1f} mm, 안내 꼬치 아래 끝 {G_BOT:g} mm 보다 {in_g:.1f} mm 위. "
                      f"돌 수 있는 각 합 {rot_play:.1f}°(안내 꼬치가 축에서 {GX:g} mm)"))

    # 8 끼임(잠기기 시작하는 마찰 계수)
    mu_l = lock_mu()
    r3, r5 = lock_ratio(MU_LO), lock_ratio(MU_HI)
    rows.append(K.row("안 끼임: 이동 너트가 안내 꼬치에 눌리는 마찰로 잠기기 시작하는 마찰 계수가 0.5 의 1.4배 이상", mu_l >= 0.7 and r5 < 1.0,
                      f"나사를 돌리면 가는 나사산 마찰이 이동 너트를 함께 돌리려 하고, 그 힘을 안내 꼬치({GX:g} mm 떨어짐)가 받아요. 그 꼬치에 눌리는 힘의 마찰이 너트를 미는 힘을 이기면 끼어요. "
                      f"가는 나사 리드각 {math.degrees(T2.LAM):.2f}°, 피치 반지름 {T2.R_M:.2f}. 이기는 정도 마찰 0.3 에서 {r3:.3f}, 0.5 에서 {r5:.3f}(1 이면 끼어요). "
                      f"잠기기 시작하는 마찰 계수 {mu_l:.2f} = 0.5 의 {mu_l / 0.5:.1f}배"))

    # 8-2 안내 꼬치가 옆으로 어긋날 때(꼬치 구멍 놀음·꼬치 휨): 나사산이 끼거나 타 넘지 않음
    GMIS = 1.0
    lr = [lateral_reach(S_LO, 0.0), lateral_reach(s_hi(DELTAS[-1]) - 0.05, DELTAS[-1])]
    lw = min(lr, key=lambda q: q["total"])
    ok82 = all(q["a"] is not None and q["d_nut"] is not None and q["up"] is not None and q["dn"] is not None for q in lr) \
        and lw["total"] >= 1.1 * GMIS and max(max(q["up"], q["dn"]) for q in lr) < 1.0
    rows.append(K.row(f"안내 꼬치가 옆으로 {GMIS:g} mm 어긋나도 나사산이 끼지 않음(비켜 갈 거리 1.1배 이상), 가장 옆으로 밀린 이동 너트도 나사산을 타 넘지 못함", ok82,
                      f"안내 꼬치는 짧게 드리워 아주 단단해서, 어긋나면 이동 너트가 꼬치를 따라 비켜 가야 해요. 비켜 갈 수 있는 거리(입체로 잼): "
                      f"굵은 나사가 고정 너트 안에서 {lw['a'] or 0:.2f}° 기울어 이동 너트 자리에서 {lw['lat_screw']:.2f} mm + 이동 너트가 가는 나사 위에서 옆으로 {lw['d_nut'] or 0:.2f} mm + 안내 구멍 틈 {R_GH - R_SK:.2f} = {lw['total']:.2f} mm "
                      f"(끝에서 끝까지 두 자세 중 작은 쪽, 가는 나사 물림 {T2.R_OUT - T2.R_NUT_IN:.2f} mm). 옆으로 가장 밀린 이동 너트를 위아래로 밀면 {max(max(q['up'] or 9, q['dn'] or 9) for q in lr):.2f} mm 안에서 나사산에 걸려 타 넘지 못해요(둥근 너트가 한쪽으로 밀리면 반대쪽 산이 더 깊이 물려요)"))

    # 8-3 안내 꼬치가 빠져 떨어지지 않음
    m_nut = vol(nut_local()) * PLA
    T_nut = m_nut * 9.81e-3 * k_raise(T2, MU_HI)                                   # 나사를 돌릴 때 가는 나사산이 이동 너트를 함께 돌리려는 힘(뉴턴·mm, 마찰 0.5)
    drag = MU_HI * T_nut / (2 * GX)                                              # 꼬치 하나를 이동 너트가 위아래로 끄는 마찰
    w_sk = 0.8e-3 * math.pi * R_SK ** 2 * SK_G * 9.81e-3                          # 대나무 꼬치 무게(밀도 0.8 로 크게 잡음)
    ok83 = G_DEPTH >= 2 * K.SKEWER_D and G_DEPTH >= SK_A - K.BOARD_T and drag + w_sk < 0.05
    rows.append(K.row("안내 꼬치가 빠져 떨어지지 않음: 꼭 끼는 막힌 구멍에 뒤판 꼬치보다 깊이 꽂히고, 아래로 끄는 힘은 아주 작음", ok83,
                      f"고정 너트 아랫면 막힌 구멍(꼭 끼움 지름 {K.FIT_D:g})에 {G_DEPTH:g} mm 꽂혀요(고정 너트 틀을 뒤판에 거는 {HOLE_A}·{HOLE_B} 꼬치는 틀 속 {SK_A - K.BOARD_T:g} mm). "
                      f"아래로 끄는 힘: 꼬치 제 무게 {w_sk * 1000:.1f} 천분의 1 뉴턴 + 이동 너트({m_nut:.1f} g)가 내려가며 끄는 마찰 {drag * 1000:.1f} 천분의 1 뉴턴(마찰 0.5). "
                      f"끝에서 억지로 돌릴 때는 이동 너트가 멈춰 있어 위아래로 끌지 않아요(옆 힘만 — 힘이 지나가는 길 (2))"))

    # 9 멈춤(입체를 돌려 가며 처음 닿는 바퀴 수)
    def first_hit(fn, s0, s1, n=24):
        """s0 → s1 쪽으로 돌려 가며 fn(s) 겹침이 처음 0.01 넘는 s(이분법으로 다듬음)"""
        prev = s0
        for k in range(1, n + 1):
            s = s0 + (s1 - s0) * k / n
            if fn(s) > 0.01:
                lo, hi = prev, s
                for _ in range(9):
                    mid = (lo + hi) / 2
                    if fn(mid) > 0.01:
                        hi = mid
                    else:
                        lo = mid
                return (lo + hi) / 2
            prev = s
        return None
    head_solid = head_local()
    fr = S["frame"]
    st_head = first_hit(lambda s: ovl(pose_s(head_solid, s), fr), S_LO + 0.3, S_LO - 0.3)
    st_hi = {d: first_hit(lambda s, d=d: ovl(nut_at(s, d), fr), s_hi(d) - 0.3, s_hi(d) + 0.3) for d in DELTAS}
    joint = pose_s(cyl(0, 0, J0, J0 + 3.0, T1.R_OUT + 0.5, 96), 0.0)
    st_joint = first_hit(lambda s: ovl(nut_at(s, 0.0), pose_s(joint, s)), S_LO + 0.3, S_LO - 0.3)
    eng_hi = {d: F_T - (J0 + T1.P * (st_hi[d] or 9)) for d in DELTAS}
    nut_bot_rel = {d: (T0 + NET * (st_hi[d] or 9) - d - H_T) - (J0 + T1.P * (st_hi[d] or 9)) for d in DELTAS}
    full2 = Y_TIP + (T2.R_OUT - R_TIP0) - J0
    ok9 = st_head is not None and abs(st_head - S_LO) < 0.03 and st_joint is not None and abs(st_joint - S_LO) < 0.03 \
        and all(st_hi[d] is not None and abs(st_hi[d] - s_hi(d)) < 0.03 for d in DELTAS) \
        and min(eng_hi.values()) >= 1.5 * T1.P and min(nut_bot_rel.values()) >= full2 + 2.0
    rows.append(K.row("멈춤(입체를 돌려 가며 처음 닿는 곳): 위 끝은 이동 너트가 고정 너트 아랫면에, 아래 끝은 머리가 고정 너트 윗면에 닿음. 끝에서도 굵은 나사 1.5 피치 이상 물림, 이동 너트는 가는 나사가 다 자란 곳 위", ok9,
                      f"머리가 고정 너트 윗면에 닿는 곳 {st_head or 0:+.3f} 바퀴(설계 {S_LO:g}), 되돌림 0 이면 이동 너트가 같은 때 이음 턱에 닿아요({st_joint or 0:+.3f}). "
                      f"이동 너트가 고정 너트 아랫면에 닿는 곳: 되돌림 0 에서 {st_hi[0.0] or 0:+.3f}, 반 바퀴 되돌리면 {st_hi[DELTAS[-1]] or 0:+.3f} 바퀴. "
                      f"그래서 {(st_hi[0.0] or 0) - (st_head or 0):.2f}~{(st_hi[DELTAS[-1]] or 0) - (st_head or 0):.2f} 바퀴를 돌릴 수 있어요. 위 끝에서 굵은 나사가 고정 너트에 물린 길이 {min(eng_hi.values()):.1f} mm 이상, "
                      f"이동 너트 아랫면은 이음 아래 {-min(nut_bot_rel.values()):.1f} mm(가는 나사가 다 자란 곳 {-full2:.1f} mm 안)"))

    # 10 부품 겹침(돌리며)
    worst, where = 0.0, ""
    for d in DELTAS:
        for k in range(13):
            s = S_LO + 0.005 + (s_hi(d) - 0.01 - S_LO) * k / 12
            mv = movers(s, d)
            for a, b in (("screw", "nut"), ("knob", "nut")):
                v = ovl(mv[a], mv[b])
                if v > worst:
                    worst, where = v, f"{KO[a]}와 {KO[b]}, {s:+.2f} 바퀴"
            for a in mv:
                for nm, st in S.items():
                    v = ovl(mv[a], st)
                    if v > worst:
                        worst, where = v, f"{KO[a]}와 {KO[nm]}, {s:+.2f} 바퀴, 되돌림 {d:g}"
    rows.append(K.row("부품 겹침 0.01 세제곱 mm 이하(끝에서 끝까지 13자세 × 되돌림 두 가지: 나사·손잡이 꼬치·이동 너트 대 고정 너트 틀·꼬치·뒤판·바닥판)",
                      worst <= 0.01, f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}".rstrip()))

    # 11 조립 순서
    pw, pwhere = 0.0, ""
    fixed = {k: S[k] for k in ("frame", "skA", "skB", "board", "base")}
    for s in (6.0, 5.0, 4.0, 3.0, 2.0, 1.0, 0.0, -0.6, S_LO + 0.01):             # 나사: 위에서 넣어 돌려 내림(가는 나사는 고정 너트 구멍을 그냥 지나요)
        sm = screw_at(s)
        for nm, m in fixed.items():
            v = ovl(sm, m)
            if v > pw:
                pw, pwhere = v, f"나사와 {KO[nm]}, {s:+.1f} 바퀴"
    ss_ = screw_at(S_LO)
    for k in range(9):                                                           # 이동 너트: 아래에서 대고 돌려 올림(나사에 대해 나선으로)
        rel = -L2 - 4.0 + (L2 + 4.0) * k / 8                                     # 이동 너트 윗면이 이음보다 이만큼 위(음수 = 아래)
        dz_ = (J0 + T1.P * S_LO + rel) - (T0 + NET * S_LO)
        Nn = nut_at(S_LO, phi=dz_ / T2.P * 360.0 * T2.HAND, dz=dz_)
        for nm, m in list(fixed.items()) + [("screw", ss_)]:
            v = ovl(Nn, m)
            if v > pw and v > 1e-6:
                pw, pwhere = v, f"이동 너트와 {KO[nm]}, 이음 아래 {-rel:.0f} mm"
    rest = ss_ + nut_at(S_LO) + S["frame"]
    nut_lo = T0 + NET * S_LO - DELTAS[-1] - H_T                                   # 이동 너트 아랫면이 가장 낮을 때
    dy0 = G_TOP - nut_lo + 0.5                                                   # 처음: 꼬치 위 끝이 이동 너트 아랫면 바로 밑
    for dy in (dy0, 30.0, 20.0, 10.0, 1.0):                               # 안내 꼬치: 바닥판 위에 세워 들고 아래에서 밀어 올림
        v = max(ovl(S["gL"].translate((0, 0, -dy)), rest), ovl(S["gR"].translate((0, 0, -dy)), rest), ovl(S["gL"].translate((0, 0, -dy)), S["base"]))
        if v > pw:
            pw, pwhere = v, f"안내 꼬치, {dy:g} mm 아래일 때"
    for dy in (40.0, 25.0, 12.0, 6.0, 2.0, 0.5):
        v = max(ovl(pose_s(knob_local().translate((0, 0, dy)), S_LO), ss_), ovl(pose_s(knob_local().translate((0, 0, dy)), S_LO), S["frame"]))
        if v > pw:
            pw, pwhere = v, f"손잡이 꼬치, {dy:g} mm 위일 때"
    g_start = G_BOT - (T0 + NET * S_LO - H_T) - 1.0
    rows.append(K.row("조립 순서: 나사를 위에서 돌려 내리고, 이동 너트를 아래에서 돌려 올리고, 안내 꼬치를 아래에서, 손잡이 꼬치를 위에서 꽂을 때 걸리는 곳 없음",
                      pw <= 0.01 and G_BOT - dy0 - K.BASE_TOP >= 5.0 and G_TOP - dy0 < nut_lo,
                      f"나사 9자세(6 바퀴 위에서 끝까지), 이동 너트 9자세(가는 나사 끝 아래에서 이음까지), 안내 꼬치 5곳(처음엔 위 끝이 이동 너트 아랫면 바로 밑, 그때 아래 끝이 바닥판 위 {G_BOT - dy0 - K.BASE_TOP:.1f} mm), "
                      f"손잡이 꼬치 6곳. 가장 큰 겹침 {pw:.4f} 세제곱 mm {pwhere}".rstrip()))

    # 12 손잡이
    tip_z_k = ZC + KNOB_R + R_SK
    back_z = ZC - KNOB_R - BAR_HW
    rows.append(K.row("손잡이 꼬치: 축에서 18 mm 이상, 8 mm 이상 물림(구멍 바닥이 막힘), 꼬치는 뒤판 앞 60 mm 이내, 맨 위에서 손이 닿음",
                      KNOB_R >= 18 and KNOB_DEPTH >= 8 and tip_z_k <= 60.0 and back_z > PL_T + 2 and Y_HT - KNOB_DEPTH - (Y_HB + BAR_GAP) >= K.MIN_WALL,
                      f"축에서 {KNOB_R:g} mm, 손잡이 막대 끝 구멍에 {KNOB_DEPTH:g} mm 물림(바닥 살 {Y_HT - KNOB_DEPTH - Y_HB - BAR_GAP:g} mm), 막대 위로 {KNOB_LEN - KNOB_DEPTH:g} mm 나와요. "
                      f"앞으로 가장 나올 때 꼬치가 뒤판 앞면에서 {tip_z_k:.1f} mm, 뒤로 가장 갈 때 막대 끝이 뒤판에서 {back_z:.1f} mm(고정 너트 틀 뒤 판 앞면 {PL_T:g}). "
                      f"막대는 아래 끝에서도 고정 너트 윗면보다 {BAR_GAP:g} mm 위"))

    # 13 손가락 자리
    fg_min, fg_who, fg_board = 9e9, "", 9e9
    others = {k: S[k] for k in ("frame", "skA", "skB", "gL", "gR")}
    for k in range(24):
        s = S_LO + (s_hi(0.0) - S_LO) * k / 23
        x, z = knob_xz(s)
        top = Y_HT - KNOB_DEPTH + KNOB_LEN + T1.P * s
        a = 360.0 * s * DEG
        finger = cyl(KNOB_R * math.cos(a), KNOB_R * math.sin(a), top - FINGER_LEN, top, FINGER_D / 2, 48)
        for nm, m in list(others.items()) + [("nut", nut_at(s))]:
            g = float(finger.min_gap(m, 40.0))
            if g < fg_min:
                fg_min, fg_who = g, KO[nm]
        fg_board = min(fg_board, float(finger.min_gap(S["board"], 40.0)), float(finger.min_gap(S["base"], 40.0)))
    rows.append(K.row("손가락 자리: 지름 16 mm 손가락 원기둥이 손잡이 꼬치 끝 15 mm 를 감쌀 때 끝에서 끝까지 내내 다른 부품·뒤판·바닥판에서 12 mm 이상",
                      fg_min >= 12.0 and fg_board >= 12.0,
                      f"24자세: 가장 가까운 부품({fg_who})에서 {fg_min:.1f} mm, 뒤판·바닥판에서 {fg_board:.1f} mm"))

    # 14 힘이 지나가는 길
    torque = PUSH_N * KNOB_R
    W = stop_forces(torque)
    W0 = stop_forces(torque, 0.0)
    Wmax = max(W.values())
    sh = min((shaft_stress(s) for s in (S_LO, s_hi(DELTAS[-1]))), key=lambda b: -b["sigma"])
    # (가) 위 끝: 이동 너트 → 고정 너트 아랫면 → 고정 너트 암나사 → 굵은 나사 → 이음 → 가는 나사 → 이동 너트. 나사 이음(가는 나사 속)을 W 가 당겨요
    a_thin = math.pi * T2.R_ROOT ** 2
    sig_thin = max(W["hi"], W["joint"]) / a_thin                                    # 층을 가로지르는 당김·누름(나사는 세워 뽑음)
    # 나사산 이 뿌리 전단: 맞물린 길이 동안 이 뿌리 두께 합(한 피치에 이 하나)
    def teeth_tau(t, Wt, L):
        n_teeth = L / t.P
        root_b = 2 * t.H_W + (t.R_M - t.R_NUT_IN) * t.SK                             # 수나사 이 뿌리(암나사 이끝 반지름에서) 두께
        root_n = t.P - (2 * t.H_W + t.U_UP + t.U_LO - (t.R_OUT - t.R_M) * t.SK)       # 암나사 이 뿌리(수나사 이끝 반지름에서) 두께
        return Wt / (2 * math.pi * t.R_NUT_IN * root_b * n_teeth), Wt / (2 * math.pi * t.R_OUT * root_n * n_teeth)
    eng1 = min(F_T - (J0 + T1.P * s_hi(DELTAS[-1])), F_T - F_B)
    tb1, tn1 = teeth_tau(T1, max(W["hi"], W["head"]), eng1)
    tb2, tn2 = teeth_tau(T2, max(W["hi"], W["joint"]), H_T)
    # 닿는 면 누름(위 끝: 이동 너트 윗면 ∩ 고정 너트 아랫면, 아래 끝: 머리 밑면 ∩ 고정 너트 윗면)
    ct_hi = K.D.man_slice(nut_at(s_hi(0.0)), F_B - 0.05).intersection(K.D.man_slice(S["frame"], F_B + 0.05)).area
    hs = pose_s(head_local(), S_LO)
    ct_head = K.D.man_slice(hs, F_T + 0.05).intersection(K.D.man_slice(S["frame"], F_T - 0.05)).area
    ns = nut_at(S_LO)
    ct_joint = K.D.man_slice(ns, J0 + T1.P * S_LO - 0.05).intersection(K.D.man_slice(screw_at(S_LO), J0 + T1.P * S_LO + 0.05)).area
    p_hi, p_head, p_joint = W["hi"] / ct_hi, W["head"] / ct_head, W["joint"] / max(ct_joint, 1e-6)
    # 이동 너트 가로대: 위 끝 닿는 곳이 가운데 둘레가 아니라 귀 쪽이면 가로대가 굽어요(층을 따라 가는 방향) — 가운데 둘레 바깥 단면
    bar_sec = K.D.man_slice(tf(nut_local(), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]), -R_HUB)   # x = R_HUB 에서 자른 가로대 단면(y, 높이)
    Zbar = _modulus_axis(affinity.rotate(bar_sec, 90, origin=(0, 0)))
    sig_bar = (W["hi"] / 2) * (GX + R_GB - R_HUB) / Zbar
    # 안내 꼬치: 돌지 못하게 잡는 옆 힘(나사산 마찰이 이동 너트를 돌리려는 몫) — 끝에서 억지로 돌릴 때 가장 큼(위 끝 W)
    Fx = W["hi"] * k_raise(T2, MU_HI) / GX / 2                                       # 꼬치 하나(마찰 0.5 로 크게 잡음)
    Zsk = math.pi * K.SKEWER_D ** 3 / 32.0
    arm_g = (F_B - (T0 + NET * S_LO - DELTAS[-1] - H_T / 2))
    sig_g = Fx * arm_g / Zsk
    # 손잡이 꼬치·손잡이 막대
    knob_out = KNOB_LEN - KNOB_DEPTH
    sig_knob = PUSH_N * (knob_out - FINGER_LEN / 2.0) / Zsk
    # 손잡이를 옆으로 밀 때 고정 너트 틀(높이마다)·외팔(뒤판에서 z 마다)
    tip_hi = Y_HT - KNOB_DEPTH + KNOB_LEN + T1.P * s_hi(DELTAS[-1])
    fs = frame_stress(PUSH_N * (tip_hi - (F_B + F_T) / 2))
    cs_ = cantilever_stress(PUSH_N)
    br = bar_root_stress()
    # 돌림 힘은 모두 고정 너트 틀로 가요(굵은 나사산 마찰 + 가는 나사산 → 이동 너트 → 안내 꼬치 + 끝 면 마찰). 틀은 뒤 판 옆 모서리를 지렛목으로
    # 비틀리며 {HOLE_A}·{HOLE_B} 꼬치를 뒤판에서 당겨요(꼬치 둘이 가로 가운데 한 줄에 있어요)
    pull_sk = torque / PL_HW / 2
    ok14 = (sh["sigma"] < SIGMA_MAX and br["sigma"] < SIGMA_MAX and br["tau"] < SIGMA_MAX and sig_thin < SIGMA_MAX and max(tb1, tn1, tb2, tn2) < 5.0 and max(p_hi, p_head, p_joint) < 10.0
            and sig_bar < SIGMA_MAX and sig_g <= SIG_BAMBOO and sig_knob <= SIG_BAMBOO and fs["sigma"] < SIGMA_MAX and cs_["sigma"] < SIGMA_MAX and ct_joint > 1.0)
    rows.append(K.row("힘이 지나가는 길(손 10 뉴턴, 끝에서 억지로 돌릴 때 포함): 출력물 응력 10 메가파스칼 미만, 나사산 이 뿌리 5 미만, 대나무 꼬치 굽힘 35 이하", ok14,
                      f"(1) 끝에 닿은 뒤 손잡이를 10 뉴턴으로 더 돌릴 때(돌림 힘 {torque:.0f} 뉴턴·mm) 나사가 키우는 축 방향 힘, 가장 매끄러운 나사산(마찰 {MU_THREAD_MIN:g}): "
                      f"위 끝 {W['hi']:.0f} 뉴턴(굵은 나사는 짐을 들고 가는 나사는 짐이 밀어 주는 차동이라 마찰 0 이면 {W0['hi']:.0f}), 아래 끝 머리 {W['head']:.0f}, 이음 {W['joint']:.0f}. "
                      f"이 위아래 힘의 길: 위 끝은 가는 나사가 이동 너트를 고정 너트 아랫면에 밀어 올리고, 고정 너트는 그만큼 굵은 나사를 암나사로 밀어 올려서 나사 → 이동 너트 → 고정 너트 → 나사로 닫혀요. "
                      f"아래 끝(머리)은 머리가 고정 너트 윗면을 누르고 고정 너트 암나사가 굵은 나사를 끌어내려 나사 → 고정 너트 → 나사로, 이음 끝은 이동 너트가 이음 턱을 밀고 가는 나사산이 이동 너트를 밀어 올려 나사 → 이동 너트 → 나사로 닫혀요. "
                      f"그래서 뒤판 꼬치·안내 꼬치는 위아래 힘을 안 받고 손이 비트는 힘(돌림 힘 {torque:.0f})만 받아요: 안내 꼬치는 (2), 고정 너트 틀은 뒤 판(가로 {2 * PL_HW:g} mm) 모서리를 지렛목으로 비틀려 "
                      f"{HOLE_A}·{HOLE_B} 꼬치를 하나에 {pull_sk:.1f} 뉴턴씩 뒤판에서 당겨요. 닿는 면 누름 위 끝 {p_hi:.2f}(닿는 넓이 {ct_hi:.0f} 제곱 mm), 머리 {p_head:.2f}({ct_head:.0f}), 이음 {p_joint:.2f}({ct_joint:.0f}); "
                      f"가는 나사 속(층을 가로질러 당김, 골 지름 {2 * T2.R_ROOT:.1f}) {sig_thin:.2f}; 이 뿌리 전단 굵은 나사 {tb1:.2f}·고정 너트 {tn1:.2f}·가는 나사 {tb2:.2f}·이동 너트 {tn2:.2f}; "
                      f"이동 너트 가로대 굽힘 {sig_bar:.2f}. "
                      f"(2) 안내 꼬치 하나가 받는 옆 힘은 끝에서 억지로 돌릴 때도 {Fx:.1f} 뉴턴(마찰 0.5 로 잡음), 고정 너트 구멍 입구에서 {arm_g:.0f} mm 팔이면 굽힘 {sig_g:.1f}. "
                      f"(3) 손잡이 꼬치 끝을 옆으로 10 뉴턴 밀 때: 나사를 0.5 mm 마다 잘라 가장 센 곳(높이 {sh['y']:.0f}, 팔 {sh['arm']:.0f} mm) {sh['sigma']:.2f}, "
                      f"고정 너트 틀을 높이마다 잘라 {fs['sigma']:.2f}, 뒤판에서 {cs_['z']:.1f} mm 단면(층을 따라) {cs_['sigma']:.2f}, 손잡이 꼬치 {sig_knob:.1f}, "
                      f"손잡이 막대가 머리에서 나오는 곳({br['b']:.0f} × {br['h']:.0f} mm 단면, 손가락까지 {br['arm']:.0f} mm) 굽힘 {br['sigma']:.2f}·비틂 전단(층 사이에도) {br['tau']:.2f}"))

    # 15 꼬치
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    rows.append(K.row("꼬치 길이(5 mm 단위, 15 mm 이상)·끝 자리", lens_ok and SK_A - K.BOARD_T < HOLE_DEPTH and G_TOP < F_T - 3 and in_g >= 5.0,
                      f"{HOLE_A}·{HOLE_B} {SK_A} mm: 틀 속 {SK_A - K.BOARD_T:g} mm(막힌 구멍 {HOLE_DEPTH:g}), 뒤끝은 뒤판 뒷면과 같게. 안내 꼬치 {SK_G} mm 두 개: 고정 너트 아랫면 구멍에 {G_DEPTH:g} mm 꽂히고 "
                      f"아래로 {SK_G - G_DEPTH:g} mm 드리워요(아래 끝 {G_BOT:g}, 바닥판 위 {G_BOT - K.BASE_TOP:g} mm). 손잡이 {KNOB_LEN} mm"))

    # 16 살 두께
    walls = {}
    for y in (Y_TIP + 1.0, J0 - 10.0, J0 - 1.0, J0 + 5.0, J0 + 25.0, Y_HB + 1.0, Y_HB + BAR_GAP + 1.0, Y_HT - 2.0):
        mw = K.min_wall(K.D.man_slice(screw_local(), y))
        if mw is not None:
            walls[f"나사_{y:.0f}"] = mw
    for y in (F_B + 1.0, F_B + 6.0, YA, F_B + G_DEPTH + 2.0, YB, F_T - 1.0):
        mw = K.min_wall(K.D.man_slice(frame_local(), y))
        if mw is not None:
            walls[f"고정너트틀_{y:.0f}"] = mw
    for y in (T0 - H_T + 1.0, T0 - H_T / 2, T0 - 1.0):
        mw = K.min_wall(K.D.man_slice(nut_local(), y))
        if mw is not None:
            walls[f"이동너트_{y - T0:+.0f}"] = mw
    walls.update(나사_손잡이구멍옆=BAR_HW - K.FIT_D / 2, 나사_손잡이구멍바닥=Y_HT - KNOB_DEPTH - Y_HB - BAR_GAP,
                 틀_꼬치구멍아래=YA - K.FIT_D / 2 - F_B, 틀_꼬치구멍위=F_T - YB - K.FIT_D / 2, 틀_꼬치구멍앞=PL_T - HOLE_DEPTH,
                 틀_안내구멍옆=R_GB - K.FIT_D / 2, 틀_안내구멍위=F_T - G_TOP - 0.5 - K.FIT_D / 2, 틀_창=ZC - R_BOSS - WIN[3],
                 이동너트_안내구멍옆=BAR_D - R_GH, 이동너트_가운데=R_HUB - T2.R_NUT_OUT)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}). 세 부품을 여러 높이에서 잘라 잰 살과 계산한 살 {len(walls)}곳"))

    # 17 서포트 없이 뽑음·한 덩어리
    rep, ok_ov = [], True
    pname = {"screw": "나사(손잡이 구멍 천장)", "fixed": "고정 너트 틀(꼬치 구멍 천장)", "nut": "이동 너트"}
    for p in PARTS:
        m = p["make"]()
        area, at = overhang_layers(m)
        pieces = len(m.decompose())
        rep.append(f"{pname[p['file'][4:-4]]} {area:.0f} 제곱 mm")
        ok_ov &= area < 30.0 and pieces == 1
    rows.append(K.row("서포트 없이 뽑음(층마다 잘라 위층이 45° 보다 더 밖으로 나간 곳은 작은 구멍 천장뿐), 부품마다 한 덩어리", ok_ov,
                      "뽑는 자세에서 그런 곳이 가장 큰 층의 넓이: " + ", ".join(rep) + ". 나사산은 뽑을 때 아래를 보는 옆면이 45°, 안내 꼬치 구멍 위 끝은 원뿔"))

    # 18 물샐틈없음
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{k.replace('111-', '').replace('.stl', '')} {'예' if v else '아니오'}" for k, v in wt.items())))

    # 18-2 뒤판 위끝보다 높이 나오는 것
    s_top = s_hi(DELTAS[-1])
    up_box = bx(-115, 115, ZC - 0.5, ZC + K.BOARD_T, K.BOARD_Y[1], 300)              # 뒤판을 위로 늘인 곳(뒤판 앞면 0.5 mm 앞까지)
    head_top = Y_HT + T1.P * s_top
    knob_top = Y_HT - KNOB_DEPTH + KNOB_LEN + T1.P * s_top
    hit_up = max(ovl(knob_at(s), up_box) + ovl(screw_at(s), up_box) for s in (s_top - 0.5, s_top - 0.25, s_top))
    rows.append(K.row(f"뒤판 위끝({K.BOARD_Y[1]:g})보다 높이 나오는 것은 위 끝 가까이에서 손잡이 꼬치뿐, 뒤판 앞에 떠 있어 아무 데도 안 닿음", head_top <= K.BOARD_Y[1] and hit_up <= 0.01,
                      f"가장 높이 돌렸을 때(반 바퀴 되돌림) 머리 윗면 {head_top:.0f} mm, 손잡이 꼬치 끝 {knob_top:.0f} mm. 손잡이 꼬치는 뒤판 앞면에서 {ZC - KNOB_R - R_SK:.0f}~{ZC + KNOB_R + R_SK:.0f} mm 앞이라 "
                      f"뒤판을 위로 늘인 자리와도 겹침 {hit_up:.3f} 세제곱 mm. 학생 글(바꾼 점)에 적었어요"))

    # 19 무대 안
    lo_pt = Y_TIP + T1.P * S_LO
    rows.append(K.row("무대 안(뒤판 가로 안, 바닥판 위, 바닥판 앞 끝 안)", NUT_HW < 100 and lo_pt > K.BASE_TOP + 20 and ZC + R_BOSS < 63 and G_BOT > K.BASE_TOP + 20,
                      f"가로 ±{max(NUT_HW, KNOB_R + BAR_HW):g} mm, 가장 낮은 곳 나사 끝 {lo_pt:.0f} mm·안내 꼬치 끝 {G_BOT:g} mm(바닥판 윗면 {K.BASE_TOP:g}), 고정 너트 앞 끝 뒤판에서 {ZC + R_BOSS:.1f} mm(바닥판 앞 끝 63)"))

    # 20 구멍
    rows.append(K.row("구멍 크기", K.FIT_D - K.SKEWER_D >= 0.05 and abs(R_GH - R_SK - 0.3) < 1e-9,
                      f"뒤판 꼬치·안내 꼬치·손잡이 구멍 지름 {K.FIT_D:g} mm(꼭 끼움, 꼬치 {K.SKEWER_D:g}), 이동 너트 안내 구멍 지름 {2 * R_GH:g} mm(꼬치와 한쪽 0.3)"))
    return rows


# 마지막 단계 글의 헛도는 각(검사에서 같은 식으로 잼 — 글과 검사가 어긋나면 검사 6 이 떨어져요)
BACK = 5 * round((T1.U_UP + T1.U_LO + T2.U_UP + T2.U_LO) / NET * 360.0 / 5)
STEP_TEXT[-1] = STEP_TEXT[-1].replace("{BACK}", str(BACK)).replace("{PLAY}", f"{T1.U_UP + T1.U_LO + T2.U_UP + T2.U_LO:.1f}")


# ═════════════════ 그림 ═════════════════
S_DRAW = 0.35                    # 그림의 나사 자세(바퀴)


def _front(m):
    return K.D.man_plan(to_asm(m))


def _side(m):
    """왼쪽에서 본 모습(가로 = 앞뒤 z, 세로 = 높이 y)"""
    return K.D.man_project(tf(to_asm(m), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


def _top(m):
    """위에서 본 모습(가로 x, 세로 = 뒤쪽이 위)"""
    return K.D.man_project(tf(to_asm(m), [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]))


@lru_cache(None)
def _views(s=S_DRAW):
    S = statics()
    mv = movers(s)
    items = [(k, v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")]
    return {k: _front(v) for k, v in items}, {k: _side(v) for k, v in items}


SKC = ("#d9b47a", "#6b4f2a")


def draw_assembly():
    fr, sd = _views()
    f = K.Fig(1000, 740)
    f.text(20, 28, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품(나사는 진한 빗금), 갈색 = 꼬치. 왼쪽은 앞에서, 가운데는 왼쪽 옆에서, 오른쪽 위는 위에서 본 모습이에요.", "s", "start", px=True)
    sc = 2.6
    # ── 앞에서 ──
    f.at(210, 680, sc)
    f.text(f.xy(0, 0)[0], 76, "앞에서 본 모습", "t", px=True)
    f.board(cols=("F", "P"), rows=(3, 15))
    for k in ("gL", "gR"):
        f.path(fr[k], *SKC, 0.9)                                          # 안내 꼬치는 고정 너트·이동 너트 구멍 속을 지나서 먼저 그림
    f.printed(fr["frame"], 0.9)
    f.printed(fr["nut"], 0.95)
    f.printed(fr["screw"], 0.95, "hp2")
    f.path(fr["knob"], *SKC, 0.9)
    lx = 46.0
    ys = T1.P * S_DRAW
    yn = NET * S_DRAW
    f.label(KNOB_R, Y_HT + ys + 10, lx, 186, "손잡이 꼬치", "start", "s")
    f.label(R_HEAD - 2, Y_HB + ys + 5, lx, 168, "머리·손잡이 막대", "start", "s")
    f.label(T1.R_OUT - 1, Y_HB + ys - 8, lx, 150, "굵은 나사(피치 10)", "start", "s")
    f.label(R_BOSS + 8, F_T - 6, lx, 133, f"고정 너트 틀({HOLE_A}·{HOLE_B} 꼬치)", "start", "s")
    f.label(GX + R_SK, G_BOT + 6, lx, 50, "안내 꼬치 두 개", "start", "s")
    f.label(T2.R_OUT - 1, J0 + ys - 6, lx, 104, "가는 나사(피치 5)", "start", "s")
    f.label(NUT_HW - 2, T0 + yn - H_T / 2, lx, 82, "이동 너트(위아래로만)", "start", "s")
    f.line(NUT_HW + 6, T0 + yn - H_T - 2, NUT_HW + 6, T0 + yn + 4, "arr", True, True)
    # ── 왼쪽 옆 ──
    f.at(520, 680, sc)
    f.text(f.xy(28, 0)[0], 76, "왼쪽에서 본 모습 (왼쪽이 뒤판)", "t", px=True)
    f.path(box(-K.BOARD_T, 22, 0, 175), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(sd["frame"], 0.9)
    for k in ("skA", "skB", "gL"):
        f.path(sd[k], *SKC, 0.9)
    f.printed(sd["nut"], 0.9)
    f.printed(sd["screw"], 0.85, "hp2")
    f.path(sd["knob"], *SKC, 0.9)
    f.line(ZC, Y_TIP + ys - 6, ZC, Y_HT + ys + 4, "dim", extra=' stroke-dasharray="5 3" stroke="#2563eb"')
    f.label(ZC + 1, Y_TIP + ys - 3, 64, 40, "나사 축", "start", "s")
    f.dimension(0, 26, ZC, 26, f"{ZC:g}", off=(0, -6))
    f.text(-3, 18, "뒤판", "s")
    # ── 위에서 ──
    tp = {k: _top(v) for k, v in (("screw", screw_at(S_DRAW)), ("frame", statics()["frame"]), ("knob", knob_at(S_DRAW)))}
    f.at(890, 110, 1.4)
    f.text(890, 76, "위에서 본 모습", "t", px=True)
    f.path(box(-42, 0, 42, 6), "#e8d3b0", "#9a7b4f", 1.0)
    f.printed(tp["frame"], 0.6)
    f.printed(tp["screw"], 0.95, "hp2")
    f.path(tp["knob"], *SKC, 0.9)
    f.arc_arrow(0, -ZC, 32, -70, 30)
    f.text(0, -ZC - 42, "시계 반대로 돌리면", "s")
    f.text(0, -ZC - 50, "둘 다 올라가요", "s")
    f.text(0, 9, "뒤판", "s")
    # ── 움직임 표 ──
    f.text(800, 300, "한 바퀴 돌리면", "t", px=True)
    tab = [("나사", f"{T1.P:g} mm 올라가요(굵은 나사 피치)"),
           ("이동 너트", f"{NET:g} mm 만 올라가요"),
           ("", f"= {T1.P:g} mm 에서 {T2.P:g} mm 를 뺀 것"),
           ("", "(가는 나사가 너트를 끌어내림)")]
    for i, (a, b) in enumerate(tab):
        f.text(700, 326 + 20 * i, a, "s", "start", px=True)
        f.text(770, 326 + 20 * i, b, "s", "start", px=True)
    lines = [f"꼬치: {SK_A} mm 2개는 {HOLE_A}·{HOLE_B}(고정 너트 틀), {SK_G} mm 2개는 안내 꼬치(고정 너트 아랫면 구멍), {KNOB_LEN} mm 는 손잡이. 멈춤 고리는 쓰지 않아요.",
             f"위에서 보아 시계 반대로 돌리면 나사는 한 바퀴에 {T1.P:g} mm, 이동 너트는 {NET:g} mm 올라가요. 위 끝은 이동 너트가 고정 너트 아랫면에, 아래 끝은 머리가 고정 너트 윗면에 닿아 멈춰요.",
             "두 나사는 같은 쪽(보통 나사 방향)으로 감겨 있어요. 이동 너트는 안내 꼬치 두 개에 걸려 돌지 못하고 위아래로만 움직여요."]
    for i, ln in enumerate(lines):
        f.text(20, 694 + 17 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1000, 800)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    # ── 나사(앞에서) ──
    f.at(180, 560, 2.75)
    title(180, 66, "나사 앞에서 (1개, 한 몸)")
    f.printed(_front(screw_local()), 0.95, "hp2")
    f.dimension(-T2.R_OUT, Y_TIP - 6, T2.R_OUT, Y_TIP - 6, f"지름 {2 * T2.R_OUT:g}", off=(0, 14))
    f.dimension(T1.R_OUT + 4, J0, T1.R_OUT + 4, Y_HB, f"굵은 나사 {L1:g}", off=(30, 4))
    f.dimension(T2.R_OUT + 4, Y_TIP, T2.R_OUT + 4, J0, f"가는 나사 {L2:g}", off=(30, 4))
    f.dimension(-R_HEAD - 6, Y_HB, -R_HEAD - 6, Y_HT, f"머리 {H_HEAD:g}", off=(-24, 4))
    f.label(-T1.R_OUT + 1, J0 + 30, -34, J0 + 30, f"지름 {2 * T1.R_OUT:g}", "end", "s")
    f.label(KNOB_R, Y_HT, 12, Y_HT + 12, f"손잡이 구멍(깊이 {KNOB_DEPTH:g})", "start", "s")
    f.label(T1.R_OUT - 2, J0 + 0.5, 26, J0 + 8, "이음 턱", "start", "s")
    f.text(0, Y_TIP - 26, "두 나사 모두 오른나사", "s")
    # ── 나사산 확대 ──
    title(545, 66, "나사산 확대(축을 지나게 자른 모습)")
    zs = 14.0
    f.at(545 - zs * 11.5, 120 + zs * 120, zs)                              # 굵은 나사: 가로 7.5~15.5, 높이 106~118
    sb = axial_slice(thick_piece(0.0, 112.0)).intersection(box(7.5, 106, 15.5, 118))
    sn = axial_slice(fixed_core()).intersection(box(7.5, 106, 15.5, 118))
    f.printed(sb, 0.95, "hp2")
    f.printed(sn, 0.95)
    f.text(9.0, 119.0, "굵은 나사", "s")
    f.text(14.3, 119.0, "고정 너트", "s")
    f.dimension(T1.R_ROOT, 105.0, T1.R_OUT, 105.0, f"깊이 {T1.R_OUT - T1.R_ROOT:g}", off=(0, 13))
    yn = T0 - H_T / 2
    zt = 18.0
    f.at(545 - zt * 7.25, 405 + zt * (yn + 4), zt)                          # 가는 나사: 가로 4.5~10, 높이 yn ± 4
    sb2 = axial_slice(thin_piece(0.0, yn)).intersection(box(4.5, yn - 4, 10.0, yn + 4))
    sn2 = axial_slice(nut_local()).intersection(box(4.5, yn - 4, 10.0, yn + 4))
    f.printed(sb2, 0.95, "hp2")
    f.printed(sn2, 0.95)
    f.text(5.3, yn + 4.6, "가는 나사", "s")
    f.text(9.4, yn + 4.6, "이동 너트", "s")
    f.dimension(T2.R_ROOT, yn - 4.5, T2.R_OUT, yn - 4.5, f"깊이 {T2.R_OUT - T2.R_ROOT:.2f}", off=(0, 13))
    f.text(545, 630, f"두 그림 모두 왼쪽이 나사, 오른쪽이 너트. 옆면 틈 한쪽 {C_N:g}, 이끝 틈 {T1.C_R:g}·{T2.C_R:g}", "s", px=True)
    # ── 고정 너트 틀(위에서) ──
    f.at(820, 100, 2.6)
    title(820, 66, "고정 너트 틀 위에서 (1개, 안내 구멍 높이에서 자름)")
    f.printed(affinity.translate(K.D.man_slice(frame_local(), F_B + G_DEPTH - 3.0), 0, -ZC), 0.95)
    f.dimension(-GX, -ZC - R_BOSS - 5, GX, -ZC - R_BOSS - 5, f"안내 구멍 사이 {2 * GX:g}", off=(0, 14))
    f.dimension(-PL_HW - 6, 0, -PL_HW - 6, -ZC, f"{ZC:g}", off=(-14, 4))
    f.text(0, 5, "뒤판에 닿는 면", "s")
    # ── 고정 너트 틀(앞에서) ──
    f.at(820, 330 + 2.6 * F_T, 2.6)
    title(820, 300, "고정 너트 틀 앞에서")
    fr_front = affinity.translate(_front(frame_local()), 0, 0)
    f.printed(fr_front, 0.95)
    f.dimension(R_BOSS + 10, F_B, R_BOSS + 10, F_T, f"높이 {F_T - F_B:g}", off=(26, 4))
    f.path(K.D.man_plan(to_asm(cyl(-GX, 0, F_B, G_TOP, K.FIT_D / 2))), "none", "#9a3412", 1.0, 1.0, "4 3")
    f.path(K.D.man_plan(to_asm(cyl(GX, 0, F_B, G_TOP, K.FIT_D / 2))), "none", "#9a3412", 1.0, 1.0, "4 3")
    f.text(0, F_B - 6, f"아랫면 안내 구멍 깊이 {G_DEPTH:g}(점선)", "s")
    # ── 이동 너트(위에서) ──
    f.at(820, 540, 2.6)
    title(820, 500, "이동 너트 위에서 (1개, 가운데 높이에서 자름)")
    f.printed(affinity.translate(K.D.man_slice(nut_local(), T0 - H_T / 2), 0, -ZC), 0.95)
    f.dimension(-NUT_HW, -ZC - R_HUB - 4, NUT_HW, -ZC - R_HUB - 4, f"길이 {2 * NUT_HW:g}", off=(0, 14))
    f.text(0, -ZC - R_HUB - 16, f"높이 {H_T:g}, 안내 구멍 지름 {2 * R_GH:g}", "s")
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_A} mm 2개({HOLE_A}·{HOLE_B}), {SK_G} mm 2개(안내 꼬치), {KNOB_LEN} mm 1개(손잡이)",
             "멈춤 고리: 쓰지 않아요. 더 살 것: 없음.",
             "뽑을 부품: 나사·고정 너트 틀·이동 너트 각 1개. 모두 받침 없이 뽑아요(나사는 머리를 바닥에 놓고 세워서)."]
    for i, ln in enumerate(rows_):
        f.text(30, 740 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    fr, _ = _views(S_LO)                                                   # 조립 단계 글대로: 머리가 고정 너트에 닿고 이동 너트가 이음 턱에 닿은 자세
    base = box(-38, 5.5, 38, K.BASE_TOP)
    frm, nut, scr, kn = fr["frame"], fr["nut"], fr["screw"], fr["knob"]
    gs = unary_union([fr["gL"], fr["gR"]])
    T = STEP_TEXT
    steps = [
        dict(cap=T[1], new=[frm], old=[base], sk=[HOLE_A, HOLE_B],
             stack=[("뒤판", K.BOARD_T, "board"), (f"고정 너트 틀(꼬치는 속 {SK_A - K.BOARD_T:g} mm 까지)", PL_T, "new")], stack_title=f"{HOLE_A} 꼬치 옆모습({SK_A} mm)"),
        dict(cap=T[2], new=[scr], old=[base, frm], sk_old=[HOLE_A, HOLE_B]),
        dict(cap=T[3], new=[nut], old=[base, frm, scr], sk_old=[HOLE_A, HOLE_B]),
        dict(cap=T[4], new=[gs], old=[base, frm, scr, nut], sk_old=[HOLE_A, HOLE_B]),
        dict(cap=T[5], new=[kn], old=[base, gs, frm, scr, nut], sk_old=[HOLE_A, HOLE_B]),
        dict(cap=T[6], old=[base, gs, frm, scr, nut, kn], sk_old=[HOLE_A, HOLE_B],
             arrows=[(NUT_HW + 5, T0 + NET * S_LO - H_T, NUT_HW + 5, T0 + NET * S_LO + 6)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("F", "P"), rows=(3, 15), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0). 나사산은 그림용 격자(VIEW)로 깨끗하게"""
    VIEW[0] = True
    screw_local.cache_clear()
    nut_local.cache_clear()
    frame_local.cache_clear()
    fixed_core.cache_clear()
    statics.cache_clear()
    s = S_LO                                                               # 조립 단계 글대로: 머리가 고정 너트 윗면에, 이동 너트가 이음 턱에 닿은 자세
    S = statics()
    return dict(
        turn=0,
        view=dict(az=-35, el=22, zoom=1.6),
        steps=[
            dict(text=STEP_TEXT[0], add=[]),
            dict(text=STEP_TEXT[1], add=[dict(kind="print", file="111-fixed.stl", solid=to_asm(S["frame"])),
                                         dict(kind="skewer", len=SK_A, at=HOLE_A, solid=to_asm(S["skA"])),
                                         dict(kind="skewer", len=SK_A, at=HOLE_B, solid=to_asm(S["skB"]))]),
            dict(text=STEP_TEXT[2], add=[dict(kind="print", file="111-screw.stl", solid=to_asm(screw_at(s)))]),
            dict(text=STEP_TEXT[3], add=[dict(kind="print", file="111-nut.stl", solid=to_asm(nut_at(s)))]),
            dict(text=STEP_TEXT[4], add=[dict(kind="skewer", len=SK_G, solid=to_asm(S["gL"])),
                                         dict(kind="skewer", len=SK_G, solid=to_asm(S["gR"]))]),
            dict(text=STEP_TEXT[5], add=[dict(kind="skewer", len=KNOB_LEN, solid=to_asm(knob_at(s)))]),
            dict(text=STEP_TEXT[6], add=[]),
        ])
