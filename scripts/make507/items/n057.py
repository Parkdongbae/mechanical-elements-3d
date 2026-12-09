# 057 내접 기어 이중 구동(유성 기어) — 손잡이 축 하나에서 띠 두 줄이 나간다. 열린 띠는 고리 기어(배럴)를 같은 쪽으로, 엇걸린 띠는 가운데 기어를
# 반대쪽으로 돌린다. 둘 사이에 낀 유성 기어(피니언)는 제자리에서 돌면서 한가운데 둘레로도 돈다(팔이 돈다).
# 설계표: docs/mm507-sheets/057.md (고리 48 · 가운데 24 · 피니언 12, 고리 +0.333, 가운데 −0.892, 팔 −0.075 × 손잡이).
# 먼저 따져 봄: 이 수 조건 고리 = 가운데 + 2 × 유성 → 공용 905(44) = 20 + 2 × 12. 유성 둘(64/2 = 32 정수)을 팔(5칸 빔) 양 끝에.
#   905 고리는 바깥에 귀가 있어 띠를 바로 감을 수 없다 → 고리 묶음 앞에 공용 901 큰 도르래를 달아 띠를 건다.
#   가운데 기어의 띠는 뒤판 뒤로 나온 가운데 축 끝의 901 작은 도르래에 건다. 띠: 상자 노랑 고무줄(Ø33) 두 개.
# 새로 뽑는 부품은 없다(공용 905 하나, 901 큰 도르래 둘, 작은 도르래 둘).
#
# 틀 구멍(Studio 부품 자료로 확인, holes.py): 7×11 틀은 네 변 홀수 번만 틀 면에 수직(세운 틀에서는 앞뒤), 짝수 번은 옆 구멍.
# 5×7 틀은 긴 변 1·3·5·7번만 수직, 긴 변 가운데(4번)는 옆 구멍.
# 고리 묶음(034·055·412·505 와 같음): 905 + 5×7 틀(모서리 핀 4개) + T 빔(틀 윗변 3·5번에 핀 2개, 기둥 끝 둥근 구멍이 가운데 축 위에서 돎).
#   T 빔 앞에 5칸 빔을 세로로 대고(T 빔 가로대 가운데 구멍에 핀, 기둥 가운데 구멍에 3칸 핀) 그 빔 2번·4번 구멍에 큰 도르래를 단다
#   (3칸 핀은 T 빔 → 5칸 빔 → 도르래를 한꺼번에 꿴다). 도르래 가운데 십자 구멍은 비워 둔다.
# 뒤판: 7×11 틀을 긴 변이 아래로 세우고 가운데 축이 윗변 5번에 오게 둔다. 손잡이 축은 고리 묶음이 도는 범위(반지름 33.9) 밖인
#   윗변 11번(오른쪽 위 모서리, 가운데에서 48 mm). 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 두 개를 발로 단다.
# 좌표: 앞에서 본 x(오른쪽 +), y(위 +), 가운데 축 (0, 0) = 뒤판 윗변 5번. 깊이 z: 뒤판 앞면 0, 앞쪽 +. 단계 좌표 (x, −z, y).
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 57
NAME = "내접 기어 이중 구동(유성 기어)"

ZR, ZS, ZP = CM.RG_Z, 20, 12
D = (ZS + ZP) / 2                    # 16
TH = H.THICK
KC = 5


def plate_x(k):
    return STUD * (k - KC)


DRIVE = (plate_x(11), 0.0)           # 손잡이 축 = 윗변 11번 (48, 0)
DD = DRIVE[0]                        # 두 축 사이 48
PLATE_HOLES = [(plate_x(k), 0.0) for k in range(1, 12)]
TIP = {12: 7.0, 20: 11.0, 28: 15.0, 36: 19.0}
ROOT = {12: 4.75, 20: 8.75}
BUSH_R = 3.6
RG = {"small": CM.PUL_R["small"] - CM.PUL_DEPTH, "big": CM.PUL_R["big"] - CM.PUL_DEPTH}   # 띠가 앉는 홈 바닥 반지름
R_RING_P, R_DRIVE_F = RG["big"], RG["small"]     # 앞(열린 띠): 고리 쪽 큰 도르래 · 손잡이 쪽 작은 도르래
R_SUN_P, R_DRIVE_B = RG["small"], RG["big"]      # 뒤(엇걸린 띠): 가운데 쪽 작은 도르래 · 손잡이 쪽 큰 도르래
BAND = math.pi * 33.0                # 노랑 고무줄 둘레(늘이지 않았을 때)

Z_PLATE = (-TH, 0.0)
Z_BHB = (-TH - 4.0, -TH)             # 뒤판 뒤 반 부시
Z_BPUL = (Z_BHB[0] - T, Z_BHB[0])    # 뒤 도르래(가운데 작은 것, 손잡이 큰 것)
Z_ARM = (0.4, 0.4 + TH)              # 팔(5칸 빔)
Z_GEAR = (Z_ARM[1] + 0.2, Z_ARM[1] + 0.2 + T)   # 가운데 · 유성 (8.6 ~ 16.4)
Z_RING = (Z_GEAR[0] + 0.6, Z_GEAR[0] + 0.6 + T) # 고리 (9.2 ~ 17.0)
Z_FR = (Z_RING[1], Z_RING[1] + TH)
Z_TB = (Z_FR[1], Z_FR[1] + TH)
Z_FBM = (Z_TB[1], Z_TB[1] + TH)      # 도르래를 받는 5칸 빔(T 빔 앞)
Z_SBUSH = (Z_GEAR[1], Z_GEAR[1] + 8.0)
Z_FPUL = (Z_FBM[1], Z_FBM[1] + T)    # 고리 묶음 앞 큰 도르래
N_DSP = 5
Z_DSP = (0.0, 8.0 * N_DSP)           # 손잡이 축 부시 5개
Z_DPUL = (Z_DSP[1], Z_DSP[1] + T)    # 손잡이 축 앞 작은 도르래
Z_HANDLE = (Z_DPUL[1], Z_DPUL[1] + T)
AX_C = (Z_TB[1] - 56.0, Z_TB[1])     # 가운데 축 7칸(56): 앞 끝이 T 빔 앞면에서 멈춤(도르래 십자 구멍에 안 들어감)
AX_D = (Z_BPUL[0] - 4.8, Z_BPUL[0] - 4.8 + 88.0)   # 손잡이 축 11칸(88): 앞 끝이 손잡이 앞으로 나와 손잡이 꼭지
AX_P = (Z_ARM[0], Z_GEAR[1])         # 유성 축 2칸(16)

FOOT_K = (2, 10)
FOOT_X = tuple(plate_x(k) for k in FOOT_K)
RIM_Y = -48.0 - TH / 2
FOOT_Y = RIM_Y - TH / 2
DESK = RIM_Y - TH
FOOT_Z = (-12.0, 36.0)


def W(x, y, z):
    """번호 파일 좌표 → 단계 좌표 (x 오른쪽, y 뒤, z 위)"""
    return (float(x), float(-z), float(y))


FRAME = H.Frame("frame7x11", at=W(plate_x(1), -48.0, -TH / 2), i="+z", j="+x")
FRAME5 = H.Frame("frame5x7", at=W(-24.0, -16.0, sum(Z_FR) / 2), i="+z", j="+x")
TB_PINS = [(-8.0, 16.0), (8.0, 16.0)]
PUL_PINS = [(0.0, 8.0), (0.0, -8.0)]       # 큰 도르래 핀 구멍 = 5칸 빔 4번·2번


def speeds(w=1.0):
    """손잡이 w → 고리·가운데(띠), 팔(윌리스 식), 유성(세계)"""
    kr = w * R_DRIVE_F / R_RING_P            # 열린 띠: 같은 쪽
    ks = -w * R_DRIVE_B / R_SUN_P            # 엇걸린 띠: 반대쪽
    kc = (ZS * ks + ZR * kr) / (ZS + ZR)
    kp = kc - (ZS / ZP) * (ks - kc)
    return dict(H=w, R=kr, S=ks, C=kc, P=kp)


def angles(th):
    sp = speeds()
    s = sp["S"] * th
    r = 180.0 / ZR + sp["R"] * th
    c = sp["C"] * th
    p = 15.0 + c - (ZS / ZP) * (s - c)
    return s, r, c, p


TH_STRAIGHT = -(180.0 / ZR) / speeds()["R"]     # 고리 각 0(고리 묶음이 반듯함)이 되는 손잡이 각


@lru_cache(None)
def ring_plan():
    return CM.ring_gear_plan()


def tbeam_shape():
    return unary_union([beam(3, 0, 0, 90)[0], beam(3, -8, 16, 0)[0]])


def ringset_parts(phi):
    fr = frame(7, 5, -24, -16)[0]
    return rot(ring_plan(), phi), rot(fr, phi), rot(tbeam_shape(), phi), rot(beam(5, 0, -16, 90)[0], phi)


def ringset_sweep():
    _, fr, _, _ = ringset_parts(0)
    g = unary_union([ring_plan(), fr])
    return max(math.hypot(x, y) for p in polys(g) for x, y in p.exterior.coords)


def band_len(r1, r2, d, crossed):
    if crossed:
        a = math.asin((r1 + r2) / d)
        return 2 * math.sqrt(d * d - (r1 + r2) ** 2) + (r1 + r2) * (math.pi + 2 * a)
    a = math.asin(abs(r2 - r1) / d)
    return 2 * math.sqrt(d * d - (r2 - r1) ** 2) + math.pi * (r1 + r2) + 2 * abs(r2 - r1) * a


def band_lines(c1, r1, c2, r2, crossed):
    """두 바퀴에 거는 띠의 곧은 두 가닥(끝점 쌍 둘)"""
    (x1, y1), (x2, y2) = c1, c2
    d = math.hypot(x2 - x1, y2 - y1)
    base = math.atan2(y2 - y1, x2 - x1)
    out = []
    for sgn in (1, -1):
        if crossed:
            a = math.acos((r1 + r2) / d)
            t1 = base + sgn * a
            t2 = t1 + math.pi
        else:
            a = math.acos((r1 - r2) / d)
            t1 = base + sgn * a
            t2 = t1
        out.append(((x1 + r1 * math.cos(t1), y1 + r1 * math.sin(t1)), (x2 + r2 * math.cos(t2), y2 + r2 * math.sin(t2))))
    return out


def crossed_loop(c1, r1, c2, r2, z, lift=1.0, n=40):
    """엇걸린(8자) 띠의 고리 점 줄(번호 파일 좌표 (x, y, z)). 두 가닥이 엇갈리는 곳은 깊이를 ±lift 어긋나게(서로 닿지 않게)"""
    (x1, y1), (x2, y2) = c1, c2
    d = math.hypot(x2 - x1, y2 - y1)
    b = math.atan2(y2 - y1, x2 - x1)
    a = math.acos((r1 + r2) / d)
    pts = []

    def arc(c, r, t0, t1):
        return [(c[0] + r * math.cos(t0 + (t1 - t0) * i / n), c[1] + r * math.sin(t0 + (t1 - t0) * i / n), z) for i in range(n + 1)]

    def strand(p, q, s):
        return [(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n, z + s * lift * math.sin(math.pi * i / n)) for i in range(1, n)]
    p1a, p1b = (x1 + r1 * math.cos(b + a), y1 + r1 * math.sin(b + a)), (x1 + r1 * math.cos(b - a), y1 + r1 * math.sin(b - a))
    p2a, p2b = (x2 + r2 * math.cos(b + a + math.pi), y2 + r2 * math.sin(b + a + math.pi)), (x2 + r2 * math.cos(b - a + math.pi), y2 + r2 * math.sin(b - a + math.pi))
    pts += strand(p1a, p2a, +1)
    pts += arc(c2, r2, b + a + math.pi, b - a + 3 * math.pi)
    pts += strand(p2b, p1b, -1)
    pts += arc(c1, r1, b - a + 2 * math.pi, b + a)
    return pts


@lru_cache(None)
def mesh_scan(n=180):
    sun, pl, ring = CM.pinion(ZS), CM.pinion(ZP), ring_plan()
    ov_s = ov_r = 0.0
    d_s = d_r = 9e9
    sp = speeds()
    th_end = 360.0 / abs(sp["C"])    # 팔이 한 바퀴 도는 동안
    for i in range(n + 1):
        th = th_end * i / n
        s, r, c, p = angles(th)
        Sg = affinity.rotate(sun, s, origin=(0, 0))
        R = affinity.rotate(ring, r, origin=(0, 0))
        for k in (0, 1):
            a = math.radians(c + 180 * k)
            Pg = affinity.translate(affinity.rotate(pl, p, origin=(0, 0)), D * math.cos(a), D * math.sin(a))
            ov_s, d_s = max(ov_s, Pg.intersection(Sg).area), min(d_s, Pg.distance(Sg))
            ov_r, d_r = max(ov_r, Pg.intersection(R).area), min(d_r, Pg.distance(R))
    return ov_s, d_s, ov_r, d_r


PARTS = []

_s = speeds()
GUIDE = dict(
    principle="손잡이 축에서 띠 두 줄이 나가요. 앞의 열린 띠는 고리(배럴)를 손잡이와 같은 쪽으로, 뒤의 엇걸린(8자) 띠는 가운데 기어를 반대쪽으로 돌려요. "
              "두 기어 사이에 낀 유성 기어는 한쪽에서는 이쪽으로, 다른 쪽에서는 저쪽으로 밀려서 제자리에서 돌고, 두 기어가 미는 빠르기가 다른 만큼 팔이 한가운데 둘레를 천천히 돌아요. "
              f"손잡이 1바퀴: 고리 {_s['R']:+.2f}, 가운데 {_s['S']:+.2f}, 팔 {_s['C']:+.2f}바퀴.",
    lego=[("frame7x11", 1, "뒤판(긴 변이 아래로 세움)"), ("beam7", 2, "뒤판 발"), ("frame5x7", 1, "고리 앞에 대는 틀"),
          ("tbeam_yellow", 1, "고리 한가운데를 받는 T 빔"), ("beam5", 2, "도르래 받침 · 팔"),
          ("pin", 10, "고리 4 · T 빔 2 · 도르래 받침 2 · 발 2"), ("pin3", 1, "T 빔 · 받침 · 도르래"), ("axle7", 1, "가운데 축"),
          ("axle11", 1, "손잡이 축"), ("axle2", 2, "유성 축"), ("gear20", 1, "가운데 기어"), ("gear12", 3, "유성 기어 2 · 손잡이 1"),
          ("bush", 6, "가운데 1 · 손잡이 축 5"), ("half_bush", 2), ("band_yellow", 2, "열린 띠 · 엇걸린 띠")],
    steps=[
        "뒤판: 7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 윗변·아랫변 구멍은 왼쪽부터 1~11번, 홀수 번은 앞뒤로 뚫린 구멍이에요. "
        "아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요.",
        "팔: 5칸 빔(자홍)의 1번·5번 구멍에 2칸 축(빨강)을 앞으로 꽂고 12이 기어(유성 기어)를 하나씩 끼워요. "
        "7칸 축(노랑)에 뒤에서부터 901 작은 도르래 → 반 부시 → 뒤판 윗변 5번 → 팔(3번 구멍, 유성 기어가 앞) → 20이 기어(가운데) → 부시 순서로 꿰어요.",
        "고리 묶음: 공용 905 고리 기어 앞에 5×7 틀(검정)을 대고 귀 구멍 네 개와 틀 네 모서리를 핀(검정) 4개로 이어요. 틀 위쪽 긴 변 3번·5번 구멍에 T 빔(노랑)을 핀 2개로 달아요. "
        "T 빔 앞에 다른 5칸 빔을 세로로 대고 5번 구멍을 T 빔 가로대 가운데에 핀으로, 4번 구멍을 T 빔 기둥 가운데에 3칸 핀(파랑)으로 꽂아요. "
        "901 큰 도르래의 위·아래 핀 구멍을 3칸 핀 끝과 빔 2번 구멍(핀)에 끼워요(도르래 가운데 십자 구멍은 비워 둬요). "
        "고리 묶음의 T 빔 기둥 끝 구멍을 가운데 축에 끼워요(축 앞 끝은 T 빔 앞면에서 멈춰요 — 도르래 십자 구멍에 들어가면 고리와 가운데가 함께 돌아 버려요).",
        "손잡이 축: 11칸 축(노랑)을 뒤에서부터 901 큰 도르래 → 반 부시 → 윗변 11번 → 부시 5개 → 901 작은 도르래 → 12이 기어(손잡이) 순으로 끼워요.",
        "노랑 고무줄 하나를 앞의 두 도르래(손잡이 작은 것 ↔ 고리 큰 것)에 그대로 걸고(열린 띠), 다른 하나를 뒤의 두 도르래(손잡이 큰 것 ↔ 가운데 작은 것)에 8자로 꼬아 걸어요(엇걸린 띠). "
        "손잡이를 돌리며 고리·가운데·팔이 어느 쪽으로 도는지 봐요.",
    ],
    ask=[f"손잡이를 5바퀴 돌리면 팔은 몇 바퀴, 어느 쪽으로 돌까요? (약 {5 * _s['C']:+.1f}바퀴)",
         "뒤의 손잡이 쪽 큰 도르래를 작은 도르래로 바꾸면(가운데가 손잡이와 같은 빠르기로 반대로) 팔은 어떻게 될까요? 왜 거의 멈출까요?"],
    note="새로 뽑을 부품은 없어요. 공용 905 고리 기어 1개, 901 큰 도르래 2개, 901 작은 도르래 2개를 뽑아요(모두 눕혀서, 지지대 없이).",
    common=["905", "901"],
    simplify=[f"책은 고리 48 · 가운데 24 · 피니언 12 이에요. 공용 고리(44)와 상자 기어로 44 = 20 + 2 × 12 로 했어요. 팔은 손잡이의 {_s['C']:+.2f}배(책 −0.075배)예요.",
              "책은 띠가 고리 바깥 테를 바로 감아요. 공용 고리는 바깥에 귀가 있어서 고리 묶음 앞에 901 큰 도르래를 달아 띠를 걸었어요. 가운데 쪽 띠는 뒤판 뒤로 나온 가운데 축 끝 도르래에 걸어요.",
              "책의 피니언은 하나지만 팔(5칸 빔) 양 끝에 유성 기어를 둘 달았어요(무게가 고르고 잘 물려요). 책에 없는 팔·받침은 기어 뒤에 숨겼어요.",
              "책은 납작한 띠와 둥근 끈이에요. 상자 노랑 고무줄(Ø33)을 늘여 걸어요(열린 띠 약 1.6배, 엇걸린 띠 약 1.6배)."],
)

from shapely import affinity  # noqa: E402


# ═════════════ 조립 자리(단계 그림·겹침 검사, 단계 좌표) ═════════════
_M = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]


def _place(m, x, y, z0):
    """제 좌표(앞에서 본 xy, 두께 z 0~)로 만든 입체를 (x, y) 깊이 z0 에 → 단계 좌표"""
    return m.translate((x, y, z0)).transform(CM.mat(_M))


def ring_at():
    return _place(CM.ring_gear(), 0, 0, Z_RING[0])


@lru_cache(None)
def _pulley(kind):
    return CM.pulley(kind)


def pulley_ring_at():
    """고리 묶음 앞 큰 도르래(핀 구멍이 5칸 빔 2·4번에)"""
    return _place(_pulley("big"), 0, 0, Z_FPUL[0])


def pulley_drive_back_at():
    return _place(_pulley("big"), DD, 0, Z_BPUL[0])


def pulley_sun_at():
    return _place(_pulley("small"), 0, 0, Z_BPUL[0])


def pulley_drive_front_at():
    return _place(_pulley("small"), DD, 0, Z_DPUL[0])


def _zprism(g, z0, z1):
    return CM.prism(g, z0, z1).transform(CM.mat(_M))


def _beam_g(n, x0, y0, deg):
    """빔 모양(구멍 반지름 2.45 — 겹침 검사용)"""
    L_ = (n - 1) * STUD
    g = LineString([(0, 0), (L_, 0)]).buffer(3.6, 32).difference(unary_union([Point(i * STUD, 0).buffer(2.45, 32) for i in range(n)]))
    return mv(rot(g, deg, 0, 0), x0, y0)


def _zcyl(x, y, z0, z1, r, r_in=0.0):
    m = S.cylinder(W(x, y, z0), W(x, y, z1), r)
    return m - S.cylinder(W(x, y, z0 - 1), W(x, y, z1 + 1), r_in) if r_in else m


def _foot(x):
    m = S.box((x - 3.6, -(FOOT_Z[1] + 3.6), DESK), (x + 3.6, -(FOOT_Z[0] - 3.6), RIM_Y))
    for k in range(7):
        z = FOOT_Z[0] + STUD * k
        m = m - S.cylinder((x, -z, DESK - 1), (x, -z, RIM_Y + 1), 2.45)
    return m


def inserts():
    return [("가운데 축(7칸)", ("윗변", KC), "y"), ("손잡이 축(11칸)", ("윗변", 11), "y"),
            ("발 핀 왼쪽", ("아랫변", FOOT_K[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_K[1]), "z")]


def inserts5():
    return [(f"고리 귀 핀 {n}", (e, n), "y") for e, n in (("아랫변", 1), ("아랫변", 7), ("윗변", 1), ("윗변", 7))] + \
           [("T 빔 핀 왼쪽", ("윗변", 3), "y"), ("T 빔 핀 오른쪽", ("윗변", 5), "y")]


@lru_cache(None)
def solids():
    zc = Z_RING[1]
    out = [("뒤판", S.frame(FRAME)), ("5×7 틀", S.frame(FRAME5)), ("905 고리", ring_at()),
           ("T 빔", _zprism(tbeam_shape(), *Z_TB)), ("도르래 받침 5칸 빔", _zprism(_beam_g(5, 0, -16, 90), *Z_FBM)),
           ("팔 5칸 빔", _zprism(_beam_g(5, -D, 0, 0), *Z_ARM)),
           ("고리 앞 큰 도르래", pulley_ring_at()), ("손잡이 뒤 큰 도르래", pulley_drive_back_at()),
           ("가운데 작은 도르래", pulley_sun_at()), ("손잡이 앞 작은 도르래", pulley_drive_front_at())]
    out += [(f"고리 귀 핀 {i}", _zcyl(x, y, zc - T, zc + T, 2.4)) for i, (x, y) in enumerate(CM.RG_EARS)]
    out += [(f"T 빔 핀 {i}", _zcyl(x, y, Z_FR[1] - T, Z_FR[1] + T, 2.4)) for i, (x, y) in enumerate(TB_PINS)]
    out += [("받침 핀(0, 16)", _zcyl(0, 16, Z_TB[1] - T, Z_TB[1] + T, 2.4)),
            ("3칸 핀(0, 8)", _zcyl(0, 8, Z_TB[0] + 0.1, Z_TB[0] + 0.1 + 3 * T, 2.4)),
            ("도르래 핀(0, −8)", _zcyl(0, -8, Z_FBM[1] - T, Z_FBM[1] + T, 2.4))]
    out += [("가운데 축", _zcyl(0, 0, *AX_C, 2.4)), ("가운데 뒤 반 부시", _zcyl(0, 0, *Z_BHB, BUSH_R, 2.45)),
            ("가운데 기어", _zcyl(0, 0, *Z_GEAR, ROOT[20], 2.45)), ("가운데 부시", _zcyl(0, 0, *Z_SBUSH, BUSH_R, 2.45))]
    for k, x in enumerate((-D, D)):
        out += [(f"유성 축 {k}", _zcyl(x, 0, *AX_P, 2.4)), (f"유성 기어 {k}", _zcyl(x, 0, *Z_GEAR, ROOT[12], 2.45))]
    out += [("손잡이 축", _zcyl(DD, 0, *AX_D, 2.4)), ("손잡이 뒤 반 부시", _zcyl(DD, 0, *Z_BHB, BUSH_R, 2.45)),
            ("손잡이 12이", _zcyl(DD, 0, *Z_HANDLE, ROOT[12], 2.45))]
    out += [(f"손잡이 축 부시 {k}", _zcyl(DD, 0, 8.0 * k, 8.0 * k + 8, BUSH_R, 2.45)) for k in range(N_DSP)]
    for x in FOOT_X:
        out += [(f"발 핀 x{x:.0f}", S.cylinder((x, 4.0, RIM_Y - T), (x, 4.0, RIM_Y + T), 2.4)), (f"발 빔 x{x:.0f}", _foot(x))]
    return out


ALLOWED = {("가운데 축", "가운데 작은 도르래"), ("손잡이 축", "손잡이 뒤 큰 도르래"), ("손잡이 축", "손잡이 앞 작은 도르래")}   # 십자 구멍


def overlaps():
    st = solids()
    bad, worst, n = [], 0.0, 0
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            if (st[i][0], st[j][0]) in ALLOWED or (st[j][0], st[i][0]) in ALLOWED:
                continue
            v, hit = S.overlap(st[i][1], st[j][1])
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{st[i][0]}↔{st[j][0]} {v:.2f}")
    return bad, worst, n


# ═════════════ 그림 ═════════════
def _belt(f, c1, r1, c2, r2, crossed, color, dash=None):
    for (a, b) in band_lines(c1, r1, c2, r2, crossed):
        f.line(a[0], a[1], b[0], b[1], "lead", extra=f' style="stroke:{color};stroke-width:2.6{";stroke-dasharray:" + dash if dash else ""}"')
    for c, r in ((c1, r1), (c2, r2)):
        f.path(Point(*c).buffer(r, 64).exterior.buffer(0.01), "none", color, 2.2, dash=dash)


def _plate(f):
    f.lego(frame(11, 7, plate_x(1), -48)[0], "frame7x11", 0.25, 0.8, dash="4 2")
    for x in FOOT_X:
        f.lego(box(x - 3.6, DESK, x + 3.6, RIM_Y), "beam7", 0.5, 0.8)


def _front(f, th, plate=True, holder=True):
    s, r, c, p = angles(th)
    if plate:
        _plate(f)
    rg, fr, tb, bm = ringset_parts(r)
    f.lego(rot(beam(5, -16, 0, 0)[0], c, 0, 0), "beam5", 0.45, 0.9, dash="3 2")
    f.printed(rg, 0.95)
    f.lego(rot(CM.pinion(ZS).difference(P.cross_hole(0, 0, 4.8, 1.8)), s, 0, 0), "gear20", 1.0, 0.8)
    for k in (0, 1):
        a = math.radians(c + 180 * k)
        x, y = D * math.cos(a), D * math.sin(a)
        f.lego(mv(rot(CM.pinion(ZP).difference(P.cross_hole(0, 0, 4.8, 1.8)), p, 0, 0), x, y), "gear12", 1.0, 0.8)
        f.axle(x, y, p, key="axle2")
    if not holder:
        return
    f.lego(fr, "frame5x7", 0.45, 0.9)
    f.lego(tb, "tbeam_yellow", 0.6, 0.9)
    f.lego(bm, "beam5", 0.6, 0.9)
    for x, y in CM.RG_EARS + TB_PINS + [(0, 16)] + PUL_PINS:
        X, Y = rot(Point(x, y), r).coords[0]
        f.pin(X, Y, "pin3" if (x, y) == (0.0, 8.0) else "pin")
    f.printed(rot(CM.pulley_plan("big"), r, 0, 0), 0.8, "hp2")
    f.printed(mv(CM.pulley_plan("small"), *DRIVE), 0.9, "hp2")
    _belt(f, DRIVE, R_DRIVE_F, (0, 0), R_RING_P, False, "#ca8a04")
    _belt(f, DRIVE, R_DRIVE_B, (0, 0), R_SUN_P, True, "#a16207", dash="5 3")
    f.axle(*DRIVE, 0, key="axle11")


def _top(f):
    f.lego(box(plate_x(1) - 3.6, Z_PLATE[0], plate_x(11) + 3.6, Z_PLATE[1]), "frame7x11", 0.9, 0.8)
    for x in FOOT_X:
        f.lego(box(x - 3.6, FOOT_Z[0] - 3.6, x + 3.6, FOOT_Z[1] + 3.6), "beam7", 0.35, 0.8, dash="3 2")
    f.lego(box(-2.4, AX_C[0], 2.4, AX_C[1]), "axle7", 1.0, 0.7)
    f.lego(box(-BUSH_R, Z_BHB[0], BUSH_R, Z_BHB[1]), "half_bush", 1.0, 0.7)
    f.printed(box(-CM.PUL_R["small"], Z_BPUL[0], CM.PUL_R["small"], Z_BPUL[1]), 1.0, "hp2")
    f.lego(box(-19.6, Z_ARM[0], 19.6, Z_ARM[1]), "beam5", 1.0, 0.8)
    for x in (-D, D):
        f.lego(box(x - 2.4, AX_P[0], x + 2.4, AX_P[1]), "axle2", 1.0, 0.7)
        f.lego(box(x - TIP[ZP], Z_GEAR[0], x + TIP[ZP], Z_GEAR[1]), "gear12", 1.0, 0.8)
    f.lego(box(-TIP[ZS], Z_GEAR[0], TIP[ZS], Z_GEAR[1]), "gear20", 1.0, 0.8)
    f.printed(box(-24 - 5.05, Z_RING[0], 24 + 5.05, Z_RING[1]), 0.55)
    f.lego(box(-BUSH_R, Z_SBUSH[0], BUSH_R, Z_SBUSH[1]), "bush", 1.0, 0.7)
    f.lego(box(-27.6, Z_FR[0], 27.6, Z_FR[1]), "frame5x7", 0.55, 0.8)
    f.lego(box(-11.6, Z_TB[0], 11.6, Z_TB[1]), "tbeam_yellow", 1.0, 0.8)
    f.lego(box(-3.6, Z_FBM[0], 3.6, Z_FBM[1]), "beam5", 1.0, 0.8)
    f.printed(box(-CM.PUL_R["big"], Z_FPUL[0], CM.PUL_R["big"], Z_FPUL[1]), 1.0, "hp2")
    x = DD
    f.lego(box(x - 2.4, AX_D[0], x + 2.4, AX_D[1]), "axle11", 1.0, 0.7)
    f.printed(box(x - CM.PUL_R["big"], Z_BPUL[0], x + CM.PUL_R["big"], Z_BPUL[1]), 1.0, "hp2")
    f.lego(box(x - BUSH_R, Z_BHB[0], x + BUSH_R, Z_BHB[1]), "half_bush", 1.0, 0.7)
    for k in range(N_DSP):
        f.lego(box(x - BUSH_R, Z_DSP[0] + 8 * k, x + BUSH_R, Z_DSP[0] + 8 * k + 8), "bush", 1.0, 0.7)
    f.printed(box(x - CM.PUL_R["small"], Z_DPUL[0], x + CM.PUL_R["small"], Z_DPUL[1]), 1.0, "hp2")
    f.lego(box(x - TIP[12], Z_HANDLE[0], x + TIP[12], Z_HANDLE[1]), "gear12", 1.0, 0.8)
    zf = (Z_FPUL[0] + Z_FPUL[1]) / 2
    zb = (Z_BPUL[0] + Z_BPUL[1]) / 2
    f.line(R_RING_P, zf, x - R_DRIVE_F, zf, "lead", extra=' style="stroke:#ca8a04;stroke-width:2.6"')
    f.line(R_SUN_P, zb, x - R_DRIVE_B, zb, "lead", extra=' style="stroke:#a16207;stroke-width:2.6;stroke-dasharray:5 3"')


def draw():
    out = []
    sp = speeds()
    ov_s, d_s, ov_r, d_r = mesh_scan()
    f = Fig(900, 600)
    f.text(20, 32, "057 맞물림 — 고리(배럴)와 가운데가 띠로 서로 반대로 돌면 유성 기어와 팔이 돈다", "h", "start", px=True)
    for k, th in enumerate((0.0, 120.0)):
        f.at(200 + 400 * k, 260, 3.6)
        _front(f, th, plate=False, holder=False)
        s, r, c, p = angles(th)
        for ang in (90.0, 210.0, 330.0):
            pt = rot(Point(23.0 * math.cos(math.radians(ang)), 23.0 * math.sin(math.radians(ang))), r)
            f.path(pt.buffer(1.3, 16), "#facc15", "#854d0e", 0.8)
        f.line(0, 0, 9 * math.cos(math.radians(s)), 9 * math.sin(math.radians(s)), "arr")
        f.text(0, -42, f"손잡이 {th:.0f}° → 고리 {r - 180 / ZR + 0.0:+.0f}°, 가운데 {s + 0.0:+.0f}°, 팔 {c + 0.0:+.1f}°", "t")
    f.at(200, 260, 3.6)
    f.arc_arrow(0, 0, 36, 60, 120)
    f.arc_arrow(0, 0, 13, 60, -20)
    f.label(-5, 7, -48, 36, "가운데 기어(20이) — 엇걸린 띠", "start")
    f.label(D + 4, 5, 26, 36, "유성 기어(12이) 둘 — 팔에 달림", "start")
    f.label(-20, -14, -48, -32, "고리(공용 905) — 열린 띠", "start")
    notes(f, 500, [f"띠: 고리 = 손잡이 × {R_DRIVE_F:.1f}/{R_RING_P:.1f} = {sp['R']:+.3f}(같은 쪽), 가운데 = −손잡이 × {R_DRIVE_B:.1f}/{R_SUN_P:.1f} = {sp['S']:+.3f}(반대쪽). 숫자는 도르래 홈 바닥 반지름.",
                   f"팔(윌리스 식) = (20 × 가운데 + 44 × 고리) ÷ 64 = {sp['C']:+.3f}, 유성 기어(세계) = {sp['P']:+.3f} × 손잡이.",
                   f"계산(팔 한 바퀴, 유성 둘): 가운데↔유성 겹침 최대 {ov_s:.4f} mm², 유성↔고리 겹침 최대 {ov_r:.4f} mm²."], x=20)
    out.append(f.save("057-parts.svg", "057 내접 기어 이중 구동 맞물림 그림"))

    f = Fig(1060, 860)
    f.text(20, 32, "057 조립 — 왼쪽: 앞에서 본 모습(실선 띠 = 앞의 열린 띠, 점선 = 뒤판 뒤 엇걸린 띠), 오른쪽: 위에서 내려다본 모습", "h", "start", px=True)
    f.at(250, 300, 3.4)
    _front(f, TH_STRAIGHT)
    hole_numbers(f, PLATE_HOLES, dy=6.5)
    for x, sname in ((0, "5번"), (DD, "11번")):
        hole_tag(f, x, 0, sname, dy=-44)
        f.line(x, -2.6, x, -40, "lead")
    f.label(-24, 16, -44, 48, "고리 귀 + 틀 모서리: 핀 4개", "middle")
    f.label(8, 16, 14, 56, "T 빔 + 5칸 빔 + 901 큰 도르래", "middle")
    f.label(FOOT_X[1], FOOT_Y, 58, -60, "발(7칸 빔): 아랫변 2·10번", "start")
    f.text(8, -68, "뒤판: 7×11 틀(긴 변이 아래로 세움, 점선) · 팔(5칸 빔)은 고리 뒤", "s")
    f.at(740, 340, 3.2)
    _top(f)
    f.label(-19.6, (Z_ARM[0] + Z_ARM[1]) / 2, -50, 2, "팔(5칸 빔)", "end")
    f.label(-TIP[ZP] - D, (Z_GEAR[0] + Z_GEAR[1]) / 2, -50, 14, "유성 기어", "end")
    f.label(-29, (Z_RING[0] + Z_RING[1]) / 2, -50, 26, "고리(뒤)", "end")
    f.label(-27.6, (Z_FR[0] + Z_FR[1]) / 2, -50, 38, "5×7 틀", "end")
    f.label(-11.6, (Z_TB[0] + Z_TB[1]) / 2, -50, 50, "T 빔", "end")
    f.label(-3.6, (Z_FBM[0] + Z_FBM[1]) / 2, -50, 62, "5칸 빔(받침)", "end")
    f.label(-CM.PUL_R["big"], (Z_FPUL[0] + Z_FPUL[1]) / 2, -50, 74, "901 큰 도르래", "end")
    f.label(-CM.PUL_R["small"], (Z_BPUL[0] + Z_BPUL[1]) / 2, -50, -30, "901 작은 도르래(가운데 축)", "end")
    f.label(DD + 3.6, 20, 66, 20, "손잡이 축(11칸)", "start")
    f.label(DD + TIP[12], (Z_HANDLE[0] + Z_HANDLE[1]) / 2, 66, 56, "손잡이(12이)", "start")
    f.label(DD + CM.PUL_R["big"], (Z_BPUL[0] + Z_BPUL[1]) / 2, 66, -30, "901 큰 도르래", "start")
    f.text(20, -42, "뒤판 뒤: 엇걸린 띠", "s")
    f.text(20, 84, "↑ 앞: 열린 띠", "s")
    y = notes(f, 620, [f"열린 띠: 손잡이 작은 도르래 ↔ 고리 큰 도르래, 축 사이 {DD:.0f} mm, 띠 길이 {band_len(R_DRIVE_F, R_RING_P, DD, False):.0f} mm(고무줄 {BAND:.0f} mm 를 {band_len(R_DRIVE_F, R_RING_P, DD, False) / BAND:.2f}배로 늘임).",
                       f"엇걸린 띠: 손잡이 큰 도르래 ↔ 가운데 작은 도르래(8자), 띠 길이 {band_len(R_DRIVE_B, R_SUN_P, DD, True):.0f} mm({band_len(R_DRIVE_B, R_SUN_P, DD, True) / BAND:.2f}배).",
                       f"손잡이 축(11번, 가운데에서 {DD:.0f} mm)은 고리 묶음이 도는 반지름 {ringset_sweep():.1f} mm 밖이라 닿지 않아요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "905 고리 기어(공용)", "1개", ring_plan()), ("print", "901 큰 도르래(공용)", "2개", CM.pulley_plan("big")),
             ("print", "901 작은 도르래(공용)", "2개", CM.pulley_plan("small"))])
    out.append(f.save("057-assembly.svg", "057 내접 기어 이중 구동 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    sp = speeds()
    ov_s, d_s, ov_r, d_r = mesh_scan()
    th = np.linspace(0, 3600, 401)
    st = np.array([angles(v) for v in th])
    err = float(np.max(np.abs((st[:, 1] - 180 / ZR - st[:, 2]) * ZR + (st[:, 0] - st[:, 2]) * ZS)))
    rate_c = float((st[-1, 2] - st[0, 2]) / (th[-1] - th[0]))
    L_open = band_len(R_DRIVE_F, R_RING_P, DD, False)
    L_cross = band_len(R_DRIVE_B, R_SUN_P, DD, True)
    sweep = ringset_sweep()
    drive_gap = DD - BUSH_R - sweep
    pul_gap = DD - CM.PUL_R["big"] - CM.PUL_R["small"]
    gap_front = Z_FR[0] - Z_GEAR[1]
    arm_ring = Z_RING[0] - Z_ARM[1]
    groove_off = abs((Z_FPUL[0] + Z_FPUL[1]) / 2 - (Z_DPUL[0] + Z_DPUL[1]) / 2)
    kc_same = (ZS * (-1.0) + ZR * sp["R"]) / (ZS + ZR)   # 뒤 도르래를 같은 크기로 하면
    bad_ov, worst_ov, nov = overlaps()
    return [
        FRAME.check_row(inserts(), "뒤판(세운 7×11): 앞뒤로 꽂는 축은 앞뒤 구멍에, 발 핀은 위아래로 뚫린 옆 구멍에"),
        FRAME5.check_row(inserts5(), "고리 묶음 5×7 틀: 핀은 모두 틀 면에 수직인 구멍(모서리·긴 변 3·5번)에"),
        ("레고·출력 부품끼리 겹치지 않음", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (축 ↔ 도르래 십자 구멍 셋은 뺌)"),
        ("이 수 조건 고리 = 가운데 + 2 × 유성", ZR == ZS + 2 * ZP, f"{ZR} = {ZS} + 2 × {ZP}, 팔 구멍 1·5번(±16 mm)"),
        ("유성 둘을 고르게 놓을 수 있음", (ZS + ZR) % 2 == 0, f"(20 + 44) ÷ 2 = 32"),
        ("띠로 고리와 가운데가 서로 반대", sp["R"] > 0 > sp["S"], f"고리 {sp['R']:+.4f}(열린 띠), 가운데 {sp['S']:+.4f}(엇걸린 띠)"),
        ("팔 빠르기 = 윌리스 식", abs(rate_c - sp["C"]) < 1e-9 and err < 1e-8, f"팔 {rate_c:+.4f} × 손잡이 = (20 × {sp['S']:+.3f} + 44 × {sp['R']:+.3f}) ÷ 64, 식 어긋남 {err:.1e}"),
        ("팔이 눈에 띄게 돎(책은 거의 멈추지 않게 바꿈)", abs(sp["C"]) > 0.1, f"손잡이 {1 / abs(sp['C']):.1f}바퀴에 팔 1바퀴(뒤 도르래를 같은 크기로 하면 {kc_same:+.4f} — 거의 멈춤)"),
        ("가운데 ↔ 유성 겹침 0(팔 한 바퀴, 둘)", ov_s < 0.02, f"최대 {ov_s:.4f} mm², 틈 {d_s:.3f} mm"),
        ("유성 ↔ 고리 겹침 0(팔 한 바퀴, 둘)", ov_r < 0.02, f"최대 {ov_r:.4f} mm², 틈 {d_r:.3f} mm"),
        ("고무줄 늘임(1.2 ~ 1.8배)", 1.2 <= L_open / BAND <= 1.8 and 1.2 <= L_cross / BAND <= 1.8, f"열린 {L_open:.0f} mm({L_open / BAND:.2f}배), 엇걸린 {L_cross:.0f} mm({L_cross / BAND:.2f}배)"),
        ("손잡이 축 ↔ 고리 묶음 틈", drive_gap >= 1.5, f"{drive_gap:.1f} mm(손잡이 축 = 윗변 11번, 가운데에서 {DD:.0f} mm)"),
        ("앞 도르래 둘 사이 틈 · 홈 높이 차", pul_gap >= 5 and groove_off <= 1.5, f"{pul_gap:.0f} mm, 홈 높이 차 {groove_off:.1f} mm"),
        ("가운데 축이 큰 도르래 십자 구멍에 안 들어감", AX_C[1] <= Z_FPUL[0] - TH, f"축 앞 끝 z {AX_C[1]:.1f} = T 빔 앞면(도르래 뒷면 {Z_FPUL[0]:.1f})"),
        ("도르래 받침: 3칸 핀이 T 빔 · 5칸 빔 · 도르래를 꿰뚫음", abs(3 * T - (Z_FPUL[1] - Z_TB[0])) <= 0.5,
         f"3칸 핀 {3 * T:.1f} mm, T 빔 뒷면 ~ 도르래 앞면 {Z_FPUL[1] - Z_TB[0]:.1f} mm"),
        ("기어 앞면 ↔ 고리 앞 틀 틈 · 팔 ↔ 고리 틈", gap_front >= 0.5 and arm_ring >= 0.5, f"{gap_front:.1f} / {arm_ring:.1f} mm"),
        ("유성 축 2칸이 팔 뒷면 ~ 기어 앞면에 꼭 맞음", abs(AX_P[1] - AX_P[0] - 16) < 1e-9 and Z_ARM[0] >= 0.4, f"{AX_P[0]:.1f} ~ {AX_P[1]:.1f}, 뒤판과 {Z_ARM[0]:.1f} mm"),
        ("발: 7칸 빔 둘이 뒤판 앞뒤로 받침", FOOT_Z[0] - 3.6 <= Z_BHB[0] and FOOT_Z[1] + 3.6 >= Z_FPUL[1] - 10,
         f"발 z {FOOT_Z[0] - 3.6:.1f} ~ {FOOT_Z[1] + 3.6:.1f} (무거운 고리 묶음 z {Z_RING[0]:.1f} ~ {Z_FPUL[1]:.1f})"),
        ("고리 묶음이 돌 때 책상에 안 닿음", -DESK - sweep >= 5, f"반지름 {sweep:.1f}, 책상까지 {-DESK - sweep:.1f} mm"),
        ("축 길이", abs(AX_C[1] - AX_C[0] - 56) < 1e-9 and abs(AX_D[1] - AX_D[0] - 88) < 1e-9 and AX_C[0] <= Z_BPUL[0],
         f"가운데 56(뒤 도르래 뒤로 {Z_BPUL[0] - AX_C[0]:.1f} 나옴), 손잡이 88(손잡이 앞으로 {AX_D[1] - Z_HANDLE[1]:.1f} 나옴)"),
    ]
