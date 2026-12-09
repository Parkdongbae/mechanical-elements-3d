# 058 세 단 속도 기어 — 위 드럼에서 고무줄 벨트로 아래 주축의 풀리 넷 가운데 하나를 돌린다(벨트를 옮겨 건다).
# 맨 뒤 풀리 L 은 헐겁게 헛돌고, P1 은 주축에 꽉 끼워 주축 앞 끝의 작은 기어 A(12이)를, P2 는 주축을 감싼 속 빈 축 1 의
# 기어 B(20이)를, P3 는 속 빈 축 1 을 다시 감싼 속 빈 축 2 의 기어 C(28이)를 돌린다. 세 축이 한 자리에 겹쳐 따로 돈다.
# 아래 축의 기어 A′(36)·B′(28)·C′(20)이 저마다 물려, 벨트 자리에 따라 아래 축이 1/3 · 5/7 · 7/5 빠르기로 돈다.
# 설계표: docs/mm507-sheets/058.md (14:24 · 19:19 · 24:14, 속도비 0.583 · 1 · 1.714). 여기서는 상자의 12·20·28·36이로
# 12:36 · 20:28 · 28:20 (축 사이 모두 24 = 3칸).
# 틀 구멍(holes.py, Studio 자료 39794): 세운 7×11 틀에서 앞뒤로 뚫린 구멍은 네 변의 홀수 번뿐이다. 아래 축과 주축은 3칸(홀수 칸) 떨어져
#   한 변에서 둘 다 홀수 번일 수 없다(전에는 왼변 4번 = 옆 구멍). 그래서 틀마다 안쪽 면에 11칸 빔을 세로로 대어 아랫변 3번에 핀으로 달고,
#   세 축을 그 빔의 4번(아래 축)·7번(주축)·11번(드럼, 틀 윗변 3번과 겹침)에 꿴다. 아래 축·주축은 틀 빈칸을 지나고,
#   드럼 축은 틀 윗변 3번까지 지나 빔이 돌지 않게 잡는다. 두 틀이 세 축으로 이어져 아랫변 둘로 서므로 발은 따로 달지 않는다.
# 좌표: 2D 그림은 틀 정면(x 가로, y 세로). 입체(단계 그림·겹침 검사)는 틀 좌표 x 오른쪽, y 뒤(앞 = −y), z 위 = 2D 의 y, y = 축 방향 자리 z.
#   층(y): 앞 틀 [−16, −8] → 앞 빔 [−8, 0] → 기어·풀리 [0, GAP] → 뒤 빔 [GAP, GAP + 8] → 뒤 틀 [GAP + 8, GAP + 16]
# 출력: 드럼(홈 넷), 풀리 L(둥근 구멍), 풀리 P1(십자), 풀리 P2(육각 구멍), 속 빈 축 1(20이 기어 B + 관 + 육각 끝),
#       속 빈 축 2(28이 기어 C + 풀리 P3, 구멍 Ø11.1).
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 58
NAME = "세 단 속도 기어"

XC = -24.0                         # 틀 왼변(2D)
XA = XC + 2 * STUD                 # 세 축 줄 x −8 = 틀 아랫변·윗변 3번, 세로 11칸 빔
YL, YM, YU = 24.0, 48.0, 80.0      # 아래 축(빔 4번), 주축(빔 7번), 드럼 축(빔 11번 = 틀 윗변 3번)
CC = YU - YM
GD = YM - YL                       # 24
PAIRS = {"A": (12, 36), "B": (20, 28), "C": (28, 20)}   # (주축 쪽, 아래 축 쪽)
BL = 0.15

R_OUT = 11.7
LIP, DEP, FLAT = CM.PUL_LIP, CM.PUL_DEPTH, CM.PUL_FLAT
R_GROOVE = R_OUT - DEP
BAND_R = 0.8
BAND_LOOP = math.pi * 33.0
W = T
G = 0.4

# 속 빈 축 지름
R1 = 5.3                           # 속 빈 축 1 바깥(구멍 Ø5.1 → 살 2.75, 육각 끝 살 2.04)
CL2 = 0.25                         # 속 빈 축 2 구멍과 속 빈 축 1 사이 틈(반지름)
R2_IN = R1 + CL2                   # 속 빈 축 2 구멍 반지름 5.55(Ø11.1)
HEX_CL = 0.2                       # 풀리 P2 육각 구멍 틈


def _z(k):
    return (G + k * (W + G), G + k * (W + G) + W)


Z_A, Z_B, Z_C, Z_P3, Z_P2, Z_P1, Z_L = (_z(k) for k in range(7))
Z_HB = (Z_L[1] + G, Z_L[1] + G + 4.0)
GAP = math.ceil(Z_HB[1] + 1.0)
HEX_Z = (Z_P2[0] - 0.2, Z_P2[1] - 0.2)      # 속 빈 축 1 의 육각 끝(풀리 P2 속)
FT = H.THICK                                 # 레고 틀·빔 두께 8
FR_F = H.Frame("frame7x11", at=(XC, -FT - FT / 2, 0.0), i="+x", j="+z")        # 앞 틀(y −16~−8)
FR_B = H.Frame("frame7x11", at=(XC, GAP + FT + FT / 2, 0.0), i="+x", j="+z")   # 뒤 틀
Y_BM = [(-FT, 0.0), (GAP, GAP + FT)]         # 앞·뒤 세로 11칸 빔
AX_MAIN = (-2 * FT, -2 * FT + 11 * STUD)     # 11칸 축: 앞 부시 → 앞 빔 → … → 반 부시 → 뒤 빔
AX_LOW = (-3 * FT, -3 * FT + 12 * STUD)      # 12칸 축: 2칸 빔 → 앞 부시 → 앞 빔 → 36·28·20이 → 부시 넷 + 반 부시 → 뒤 빔
AX_DRUM = (-3 * FT, -3 * FT + 12 * STUD)     # 12칸 축: 20이 손잡이 → 앞 틀 윗변 3번 → 앞 빔 → 부시 셋 → 드럼 → 반 부시 → 뒤 빔
Y_FBUSH = (-2 * FT, -FT)                     # 앞 부시(앞 틀 빈칸 안)
Y_FRONT = (-3 * FT, -2 * FT)                 # 2칸 빔(빠르기 표시)·20이 손잡이(앞 틀 앞)
LOW_SP = [("bush", (Z_C[1] + 8 * k, Z_C[1] + 8 * k + 8)) for k in range(4)] + [("half_bush", (Z_C[1] + 32, Z_C[1] + 36))]
DRUM_SP = [("bush", (G + 8 * k, G + 8 * k + 8)) for k in range(3)] + [("half_bush", (Z_L[1] + G, Z_L[1] + G + 4))]


def pulley_prof(z0=0.0, n=1):
    pts = [(0, z0), (R_OUT, z0)]
    for k in range(n):
        b = z0 + k * (W + G)
        pts += [(R_OUT, b + LIP), (R_GROOVE, b + LIP + DEP), (R_GROOVE, b + LIP + DEP + FLAT), (R_OUT, b + W - LIP)]
    top = z0 + n * W + (n - 1) * G
    pts += [(R_OUT, top), (0, top)]
    return Polygon(pts)


def hex_shape(r):
    return Polygon([(r * math.cos(math.radians(30 + 60 * k)), r * math.sin(math.radians(30 + 60 * k))) for k in range(6)])


def gear_plan(z, hole):
    return CM.involute_gear(z, 1.0, s=math.pi / 2 - BL).difference(hole)


@lru_cache(None)
def pulley_solid(kind):
    body = CM.cross_section(pulley_prof()).revolve(160)
    hole = {"round": P.round_hole(), "cross": P.cross_hole(), "hex": hex_shape(R1).buffer(HEX_CL, join_style=2)}[kind]
    return body - CM.prism(hole, -1, W + 1)


@lru_cache(None)
def drum_solid():
    body = CM.cross_section(pulley_prof(0, 4)).revolve(160)
    return body - CM.prism(P.cross_hole(), -1, 4 * W + 3 * G + 1)


def sleeve1_len():
    return HEX_Z[1] - Z_B[0]


@lru_cache(None)
def sleeve1_solid():
    """뽑는 자세: 기어 B 가 바닥, 둥근 관, 맨 위 육각 끝"""
    zt = W
    zh0 = HEX_Z[0] - Z_B[0]
    zh1 = sleeve1_len()
    body = CM.prism(gear_plan(PAIRS["B"][0], Point(0, 0)), 0, W)
    body = body + CM.prism(Point(0, 0).buffer(R1, 96), zt - 0.01, zh0 + 0.01) + CM.prism(hex_shape(R1), zh0, zh1)
    return body - CM.prism(P.round_hole(), -1, zh1 + 1)


def sleeve2_len():
    return Z_P3[1] - Z_C[0]


@lru_cache(None)
def sleeve2_solid():
    """뽑는 자세: 기어 C 가 바닥, 그 위 풀리 P3(풀리 바깥 11.7 < 기어 이뿌리 12.75 → 처짐 없음)"""
    body = CM.prism(gear_plan(PAIRS["C"][0], Point(0, 0)), 0, W)
    pts = list(pulley_prof(W + G).exterior.coords)[:-1]
    pts = [(0, W - 0.01), (R_OUT, W - 0.01)] + pts[1:]      # 기어 층 위 목(0.4)부터 풀리까지 한 단면
    body = body + CM.cross_section(Polygon(pts)).revolve(160)
    return body - CM.prism(Point(0, 0).buffer(R2_IN, 96), -1, sleeve2_len() + 1)


PARTS = [
    dict(file="058-drum.stl", label="원동 드럼(홈 넷, 십자 구멍)", count=1, make=drum_solid, probe=None),
    dict(file="058-pulley-loose.stl", label="헐거운 풀리 L(둥근 구멍)", count=1, make=lambda: pulley_solid("round"), probe=[(0, 0), (2.0, 0), (0, 2.0)]),
    dict(file="058-pulley-p1.stl", label="풀리 P1(십자 구멍, 주축에 고정)", count=1, make=lambda: pulley_solid("cross"), probe=None),
    dict(file="058-pulley-p2.stl", label="풀리 P2(육각 구멍, 속 빈 축 1 에 고정)", count=1, make=lambda: pulley_solid("hex"), probe=[(0, 0), (4.0, 0), (0, 4.0)]),
    dict(file="058-sleeve1.stl", label="속 빈 축 1(20이 기어 B + 관 + 육각 끝)", count=1, make=sleeve1_solid, probe=[(0, 0), (2.0, 0), (0, 2.0)]),
    dict(file="058-sleeve2.stl", label="속 빈 축 2(28이 기어 C + 풀리 P3)", count=1, make=sleeve2_solid, probe=[(0, 0), (4.5, 0), (0, 4.5)]),
]

GUIDE = dict(
    principle="위 드럼이 고무줄 벨트로 아래 풀리 하나를 돌려요. 아래 풀리 넷 가운데 P1 은 주축, P2 는 주축을 감싼 속 빈 축 1, P3 는 그것을 다시 감싼 속 빈 축 2 에 붙어 있어서, "
              "세 축이 한 자리에 겹쳐 있지만 저마다 따로 돌아요. 축마다 끝에 크기가 다른 기어(12·20·28이)가 있어 아래 축의 기어(36·28·20이)를 돌리므로, "
              "벨트를 옮겨 걸면 아래 축이 세 가지 빠르기(1/3 · 5/7 · 7/5)로 돌아요. 맨 뒤 풀리 L 에 걸면 헛돌아 아래 축이 멈춰요.",
    lego=[("frame7x11", 2, "양쪽 받침(세움)"), ("beam11", 2, "세 축 받침(틀 안쪽에 세로로)"), ("pin", 2, "빔 ↔ 틀 아랫변 3번"),
          ("axle12", 2, "드럼 축 · 아래 축"), ("axle11", 1, "주축"), ("gear12", 1, "기어 A(주축)"),
          ("gear36", 1, "A′(아래 축)"), ("gear28", 1, "B′(아래 축)"), ("gear20", 2, "C′(아래 축) · 손잡이"), ("bush", 9, "앞 2 · 아래 축 띄우개 4 · 드럼 띄우개 3"),
          ("half_bush", 3), ("beam2", 1, "빠르기 표시"), ("band_yellow", 1, "벨트")],
    steps=[
        "7×11 틀(자홍)을 짧은 변이 아래로 가게 세워 앞 틀로 써요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이에요. 아랫변 3번에 핀(검정)을 꽂고, 11칸 빔(자홍)을 틀 뒤(안쪽)에 세로로 대어 "
        "1번 구멍을 끼워요. 빔 구멍은 아래부터 1~11번이고, 11번이 틀 윗변 3번과 겹쳐요. 빔 4번 = 아래 축, 7번 = 주축, 11번 = 드럼 축이에요.",
        "11칸 축(노랑, 주축)에 부시를 끼워 앞 틀 빈칸으로 빔 7번에 꽂아요. 12칸 축(빨강, 아래 축)에 2칸 빔(빠르기 표시)·부시를 끼워 빔 4번에, "
        "다른 12칸 축(드럼 축)에 20이 기어(손잡이)를 끼워 틀 윗변 3번 → 빔 11번에 꽂아요.",
        "주축에 12이 기어 A, 아래 축에 36이 기어를 끼워 물려요. 속 빈 축 1(기어 B 가 앞)을 주축에, 28이 기어를 아래 축에 끼워요. "
        "속 빈 축 2(28이 기어 + 풀리 P3)를 속 빈 축 1 의 관에, 20이 기어를 아래 축에 끼우고, 속 빈 축 1 의 육각 끝에 풀리 P2 를 꽉 끼워요.",
        f"주축에 풀리 P1(십자) → 헐거운 풀리 L → 반 부시, 아래 축에 부시 넷 → 반 부시, 드럼 축에 부시 셋 → 드럼(홈 넷이 P3·P2·P1·L 과 같은 줄) → 반 부시를 끼워요. "
        f"뒤 빔을 세 축 끝에 끼우고 아랫변 3번 핀으로 뒤 틀을 달아요(두 빔 안쪽 면 사이 {GAP} mm).",
        "노랑 고무줄을 드럼 홈과 바로 아래 풀리 홈에 걸어요. 손잡이를 멈춘 채 벨트를 L → P1 → P2 → P3 로 옮겨 걸며, 손잡이 한 바퀴에 아래 축이 몇 바퀴 도는지 세어요.",
    ],
    ask=["벨트가 P1, P2, P3 에 있을 때 손잡이 7바퀴에 아래 축은 각각 몇 바퀴 돌까요? 어느 자리가 가장 빠를까요?",
         "벨트가 P3 에 있을 때 주축과 속 빈 축 1 도 돌까요? 돈다면 왜 돌고, 서로 같은 빠르기일까요?"],
    note="드럼과 풀리 셋은 눕혀서, 속 빈 축 1·2 는 기어가 바닥에 오게 세워 뽑아요. 속 빈 축 2 의 풀리는 기어 이뿌리 안쪽에 있어 처지는 곳이 없어요. "
         "속 빈 축 1 은 주축(십자) 위에서, 속 빈 축 2 는 속 빈 축 1 위에서 헐겁게 돌아야 해요. 빡빡하면 구멍을 살짝 다듬어요. 풀리 P2 는 육각 끝에 꽉 끼워요.",
    common=[],
    simplify=["책의 납작한 가죽 벨트 대신 상자의 노랑 고무줄을 쓰고, 풀리마다 얕은 45° 홈을 냈어요. 드럼도 넓은 통 대신 홈 넷이 붙은 통이에요.",
              "기어는 상자 기어로 12:36 · 20:28 · 28:20 이에요(책은 14:24 · 19:19 · 24:14). 그래서 빠르기가 1/3 · 5/7 · 7/5(책은 0.58 · 1 · 1.71)예요.",
              "속 빈 축 1 의 기어 B 와 풀리 P2 사이로 속 빈 축 2 를 꿰어야 해서, 풀리 P2 를 따로 뽑아 육각 끝에 끼우게 했어요(책은 한 몸).",
              "벨트 옮기는 장치는 책 그림에 없어서 손잡이를 멈추고 손으로 옮겨 걸어요. 축받이는 7×11 틀 두 개로 했어요.",
              "두 기어 축이 3칸 떨어져 틀 한 변의 앞뒤 구멍(홀수 번)에 함께 꽂을 수 없어서, 틀마다 안쪽에 11칸 빔을 세로로 대어 세 축을 그 빔에 꿰었어요."],
)


# ═════════════ 계산 ═════════════
def speeds(where):
    """벨트 자리 → dict(주축, 속빈1, 속빈2, 아래, 헐거움) 빠르기(드럼 = 1)"""
    if where == "L":
        return dict(main=0.0, s1=0.0, s2=0.0, low=0.0, loose=1.0)
    drv = {"P1": "A", "P2": "B", "P3": "C"}[where]
    zu, zl = PAIRS[drv]
    low = -1.0 * zu / zl
    out = {}
    for k, nm in (("A", "main"), ("B", "s1"), ("C", "s2")):
        a, b = PAIRS[k]
        out[nm] = -low * b / a
    out["low"] = low
    out["loose"] = 0.0
    return out


def belt_len(r1, r2, c):
    b = math.asin((r1 - r2) / c)
    return 2 * math.sqrt(c * c - (r1 - r2) ** 2) + math.pi * (r1 + r2) + 2 * b * (r1 - r2)


def mesh_sweep(zp, zb, d, printed_first=True, steps=40):
    """출력 기어(이 zp, 원점) ↔ 상자 기어(이 zb, (d, 0)) 이 한 칸 동안 겹친 넓이 최대·가장 가까운 거리"""
    gp = CM.involute_gear(zp, 1.0, s=math.pi / 2 - BL)
    gb = CM.pinion(zb)
    off = 180.0 / zb if zb % 2 == 0 else 0.0
    ov, dmin = 0.0, 9e9
    for i in range(steps):
        a = 360.0 / zp * i / steps
        A = rot(gp, a)
        B = mv(rot(gb, 180.0 + off - a * zp / zb), d, 0)
        ov = max(ov, A.intersection(B).area)
        dmin = min(dmin, A.distance(B))
    return ov, dmin


def _side_prof(prof, z0, flip, yc):
    pts = list(prof.exterior.coords)
    h = max(p[1] for p in pts)
    up = [((z0 + (h - u) if flip else z0 + u), yc + r) for r, u in pts]
    dn = [((z0 + (h - u) if flip else z0 + u), yc - r) for r, u in pts[::-1]]
    return Polygon(up + dn).buffer(0)


# ═════════════ 입체(틀 좌표) — 틀 구멍 방향·겹침·서 있음 검사, 단계 그림 ═════════════
M_AX = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]         # 뽑는 자세 (u, v, w) → 틀 좌표 (u, w, −v): 뽑을 때 바닥(w = 0)이 앞


def on_axle(m, y0, z):
    """세운 자세로 만든 입체(축 = w)를 축 줄 (XA, ·, z) 에, 바닥이 y0 에 오게"""
    return m.transform(CM.mat(M_AX, (XA, y0, z)))


def printed_at(name):
    """출력 부품의 조립 자리(틀 좌표)"""
    return {"drum": lambda: on_axle(drum_solid(), Z_P3[0], YU),
            "loose": lambda: on_axle(pulley_solid("round"), Z_L[0], YM),
            "p1": lambda: on_axle(pulley_solid("cross"), Z_P1[0], YM),
            "p2": lambda: on_axle(pulley_solid("hex"), Z_P2[0], YM),
            "sleeve1": lambda: on_axle(sleeve1_solid(), Z_B[0], YM),
            "sleeve2": lambda: on_axle(sleeve2_solid(), Z_C[0], YM)}[name]()


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향) — (틀, …)"""
    return [("앞 틀 빔 핀", ("아랫변", 3), "y"), ("앞 틀 드럼 축", ("윗변", 3), "y")], \
           [("뒤 틀 빔 핀", ("아랫변", 3), "y"), ("뒤 틀 드럼 축 끝", ("윗변", 3), "y")]


def _beam_z(y0):
    """세로 11칸 빔(구멍 축 y): 구멍 (XA, ·, 0) ~ (XA, ·, 80), y0~y0+8"""
    m = S.box((XA - 3.6, y0, -3.6), (XA + 3.6, y0 + FT, 10 * STUD + 3.6))
    for k in range(11):
        m = m - S.cylinder((XA, y0 - 1, k * STUD), (XA, y0 + FT + 1, k * STUD), 2.45)
    return m


def _gear_tube(z_axis, y01, teeth):
    """상자 기어 어림: 이뿌리 원기둥(모듈 1)"""
    return S.tube((XA, y01[0], z_axis), (XA, y01[1], z_axis), teeth / 2 - 1.25)


@lru_cache(None)
def solids():
    out = [("앞 틀", S.frame(FR_F)), ("뒤 틀", S.frame(FR_B)), ("앞 빔", _beam_z(Y_BM[0][0])), ("뒤 빔", _beam_z(Y_BM[1][0]))]
    out += [("앞 빔 핀", S.cylinder((XA, -FT - T, 0), (XA, -FT + T, 0), 2.4)), ("뒤 빔 핀", S.cylinder((XA, GAP + FT - T, 0), (XA, GAP + FT + T, 0), 2.4))]
    out += [("주축", S.axle((XA, AX_MAIN[0], YM), (XA, AX_MAIN[1], YM))), ("아래 축", S.axle((XA, AX_LOW[0], YL), (XA, AX_LOW[1], YL))),
            ("드럼 축", S.axle((XA, AX_DRUM[0], YU), (XA, AX_DRUM[1], YU)))]
    out += [("주축 앞 부시", S.tube((XA, Y_FBUSH[0], YM), (XA, Y_FBUSH[1], YM), 3.6)),
            ("아래 축 앞 부시", S.tube((XA, Y_FBUSH[0], YL), (XA, Y_FBUSH[1], YL), 3.6)),
            ("2칸 빔", S.box((XA - 3.6, Y_FRONT[0], YL - 3.6), (XA + 3.6, Y_FRONT[1], YL + STUD + 3.6)) -
             S.cylinder((XA, Y_FRONT[0] - 1, YL), (XA, Y_FRONT[1] + 1, YL), 2.45)),
            ("20이 손잡이", S.tube((XA, Y_FRONT[0], YU), (XA, Y_FRONT[1], YU), 10.4))]
    out += [("12이 기어 A", _gear_tube(YM, Z_A, 12)), ("36이 기어", _gear_tube(YL, Z_A, 36)), ("28이 기어", _gear_tube(YL, Z_B, 28)),
            ("20이 기어", _gear_tube(YL, Z_C, 20))]
    out += [(f"아래 축 {k} y{a:.0f}", S.tube((XA, a, YL), (XA, b, YL), 3.6)) for k, (a, b) in LOW_SP]
    out += [(f"드럼 축 {k} y{a:.0f}", S.tube((XA, a, YU), (XA, b, YU), 3.6)) for k, (a, b) in DRUM_SP]
    out += [("주축 반 부시", S.tube((XA, Z_HB[0], YM), (XA, Z_HB[1], YM), 3.6))]
    out += [(nm, printed_at(k)) for k, nm in (("drum", "드럼"), ("loose", "풀리 L"), ("p1", "풀리 P1"), ("p2", "풀리 P2"),
                                               ("sleeve1", "속 빈 축 1"), ("sleeve2", "속 빈 축 2"))]
    return out


ALLOWED = {("주축", "풀리 P1"), ("드럼 축", "드럼")}     # 십자 구멍(축 어림 원기둥이 구멍 모서리에 걸림)


def overlaps():
    sol = solids()
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v, hit = S.overlap(ma, mb)
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f} mm³")
    return bad, worst, n


def standing():
    """무게 중심(모든 입체를 같은 밀도로)이 두 틀 아랫변이 책상에 닿는 넓이 안에 있는지 — (여유 mm, 무게 중심)"""
    import trimesh
    tot, acc = 0.0, np.zeros(3)
    for _, m in solids():
        mm = m.to_mesh()
        t = trimesh.Trimesh(np.asarray(mm.vert_properties)[:, :3], np.asarray(mm.tri_verts), process=False)
        v = abs(t.volume)
        tot += v
        acc += v * np.asarray(t.center_mass)
    c = acc / tot
    base = box(XC - 4, -2 * FT, XC + 6 * STUD + 4, GAP + 2 * FT)
    p = Point(c[0], c[1])
    return base.exterior.distance(p) * (1 if base.contains(p) else -1), c


# ═════════════ 그림 ═════════════
BAND_CSS = f' style="stroke:{LC.color_of("band_yellow")[1]};stroke-width:3"'
LOW_KEY = {36: "gear36", 28: "gear28", 20: "gear20", 12: "gear12"}
TIP = {12: 7.0, 20: 11.0, 28: 15.0, 36: 19.0}


def _side_scene(f, where):
    for z0 in (-2 * FT, GAP + FT):
        f.lego(box(z0, -4, z0 + FT, 84), "frame7x11", 0.55, 0.8)
    for z0, _ in Y_BM:
        f.lego(box(z0, -3.6, z0 + FT, 83.6), "beam11", 0.7, 0.8)
    for y, key, (a, b) in ((YL, "axle12", AX_LOW), (YM, "axle11", AX_MAIN), (YU, "axle12", AX_DRUM)):
        f.lego(box(a, y - 2.4, b, y + 2.4), key, 0.9, 0.7)
    for y in (YL, YM):
        f.lego(box(Y_FBUSH[0], y - 3.6, Y_FBUSH[1], y + 3.6), "bush", 1.0, 0.8)
    f.lego(box(Y_FRONT[0], YL - 3.6, Y_FRONT[1], YL + STUD + 3.6), "beam2", 1.0, 0.8)
    f.lego(box(Y_FRONT[0], YU - 10.4, Y_FRONT[1], YU + 10.4), "gear20", 1.0, 0.8)
    for y, sp in ((YL, LOW_SP), (YU, DRUM_SP)):
        for k, (a, b) in sp:
            f.lego(box(a, y - 3.6, b, y + 3.6), k, 1.0, 0.8)
    for k, zz in (("A", Z_A), ("B", Z_B), ("C", Z_C)):
        zu, zl = PAIRS[k]
        f.lego(box(zz[0], YL - TIP[zl], zz[1], YL + TIP[zl]), LOW_KEY[zl], 1.0, 0.8)
    f.lego(box(Z_A[0], YM - TIP[12], Z_A[1], YM + TIP[12]), "gear12", 1.0, 0.8)
    # 속 빈 축 1(기어 B + 관 + 육각 끝)
    f.printed(unary_union([box(Z_B[0], YM - TIP[20], Z_B[1], YM + TIP[20]), box(Z_B[1], YM - R1, HEX_Z[1], YM + R1)]), 1.0, "hp2")
    # 속 빈 축 2(기어 C + 풀리 P3)
    f.printed(unary_union([box(Z_C[0], YM - TIP[28], Z_C[1], YM + TIP[28]), _side_prof(pulley_prof(), Z_P3[0], False, YM),
                           box(Z_C[1] - 0.01, YM - R_OUT, Z_P3[0] + 0.01, YM + R_OUT)]), 1.0)
    f.printed(_side_prof(pulley_prof(), Z_P2[0], False, YM), 1.0, "hp2")
    f.printed(_side_prof(pulley_prof(), Z_P1[0], False, YM), 1.0)
    f.printed(_side_prof(pulley_prof(), Z_L[0], False, YM), 1.0, "hp2")
    f.lego(box(Z_HB[0], YM - 3.6, Z_HB[1], YM + 3.6), "half_bush", 1.0, 0.8)
    f.printed(_side_prof(pulley_prof(0, 4), Z_P3[0], False, YU), 1.0)
    zc = {"L": Z_L, "P1": Z_P1, "P2": Z_P2, "P3": Z_P3}[where]
    zb = (zc[0] + zc[1]) / 2
    f.path(box(zb - 1.4, YM - R_GROOVE - 2 * BAND_R, zb + 1.4, YU + R_GROOVE + 2 * BAND_R), LC.color_of("band_yellow")[0],
           LC.color_of("band_yellow")[1], 1.0)


def _end_scene(f):
    fr, bot, left, right, top = frame(7, 11, XC, 0)
    f.lego(fr, "frame7x11", 0.6)
    bm, bpts = beam(11, XA, 0, 90)
    f.lego(bm, "beam11", 0.9)
    f.pin(XA, 0)
    for c, r, dash, col in (((XA, YU), R_OUT, None, LC.PRINT_STROKE), ((XA, YM), R_OUT, None, LC.PRINT_STROKE),
                            ((XA, YL), 19.0, None, C["dim"]), ((XA, YM), 7.0, "3 2", C["dim"])):
        f.path(Point(*c).buffer(r, 72), "none", col, 0.9, dash=dash)
    rb = R_GROOVE + BAND_R
    for s in (1, -1):
        f.line(XA + s * rb, YU, XA + s * rb, YM, "dim", extra=BAND_CSS)
    f.arc_arrow(XA, YU, rb + 4, 200, 340)
    for y, key in ((YL, "axle12"), (YM, "axle11"), (YU, "axle12")):
        f.axle(XA, y, 0, key=key)
    hole_numbers(f, bot, dy=-6.5)
    for y, s in ((0, "빔 1번(핀)"), (YL, "빔 4번"), (YM, "빔 7번"), (YU, "빔 11번")):
        hole_tag(f, XA, y, s, dx=-26, dy=-1)


def draw():
    out = []
    f = Fig(900, 660)
    f.text(20, 32, "058 출력 부품 6개 — 드럼 · 풀리 L·P1·P2 · 속 빈 축 1 · 속 빈 축 2", "h", "start", px=True)
    # 속 빈 축 1·2 를 끼운 모습(자름)
    f.at(250, 380, 4.4)
    L1 = sleeve1_len()
    zh0 = HEX_Z[0] - Z_B[0]
    s1 = unary_union([box(-10, 0, 10, W), box(-R1, W - 0.01, R1, L1)]).difference(box(-P.PIN_D / 2, -1, P.PIN_D / 2, L1 + 1))
    f.printed(s1, 1.0, "hp2")
    z2 = Z_C[0] - Z_B[0]
    s2 = unary_union([box(-14, z2, 14, z2 + W), box(-R_OUT, z2 + W - 0.01, R_OUT, z2 + W + G + 0.01)])
    pp = pulley_prof(z2 + W + G)
    s2 = unary_union([s2, pp, affinity.scale(pp, -1, 1, origin=(0, 0))]).difference(box(-R2_IN, z2 - 1, R2_IN, z2 + sleeve2_len() + 1))
    f.printed(s2)
    z3 = HEX_Z[0] - Z_B[0] + 0.2
    pp2 = pulley_prof(z3)
    s3 = unary_union([pp2, affinity.scale(pp2, -1, 1, origin=(0, 0))]).difference(box(-R1 - HEX_CL, z3 - 1, R1 + HEX_CL, z3 + W + 1))
    f.printed(s3, 1.0, "hp2")
    f.text(0, -8, "속 빈 축 1·2 와 풀리 P2 를 끼운 모습(자름, 기어가 아래)", "s")
    f.label(-9, W / 2, -24, W / 2 + 2, "기어 B(20이)", "end")
    f.label(-13, z2 + W / 2, -24, z2 + W / 2 + 4, "기어 C(28이)", "end")
    f.label(-R_GROOVE, z2 + W + G + W / 2, -24, z2 + W + G + W / 2 + 4, "풀리 P3", "end")
    f.label(-R_GROOVE, z3 + W / 2, -24, z3 + W / 2 + 6, "풀리 P2(육각 구멍)", "end")
    f.label(R1, (W + z2) / 2 + 1, 18, W + 3, f"속 빈 축 1(관 Ø{2 * R1:.1f})", "start")
    f.label(R2_IN, z2 + W - 2, 18, z2 + 6, f"속 빈 축 2 구멍 Ø{2 * R2_IN:.1f}", "start")
    f.label(0.0, L1 - 1, 8, L1 + 8, "둥근 구멍 Ø5.1(주축이 지나요)", "start")
    # 육각 끝·평면
    f.at(560, 170, 5.0)
    f.printed(hex_shape(R1).difference(P.round_hole()), 1.0, "hp2")
    f.path(hex_shape(R1).buffer(HEX_CL, join_style=2), "none", LC.PRINT_STROKE, 0.9, dash="2 2")
    f.text(0, -10, "속 빈 축 1 의 육각 끝(점선 = P2 구멍)", "s")
    f.at(740, 170, 3.6)
    f.printed(Point(0, 0).buffer(R_GROOVE, 96).difference(P.round_hole()))
    f.path(Point(0, 0).buffer(R_OUT, 96), "none", LC.PRINT_STROKE, 0.9, dash="3 2")
    f.text(0, -R_OUT - 7, f"풀리 L(둥근) · P1(십자) 바깥 Ø{2 * R_OUT:.1f}", "s")
    f.at(760, 380, 3.6)
    dp = pulley_prof(0, 4)
    f.printed(unary_union([dp, affinity.scale(dp, -1, 1, origin=(0, 0))]).difference(box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, 40)))
    f.text(0, -8, "드럼(홈 넷)을 자른 모습", "s")
    f.text(470, 470, "벨트 자리마다 빠르기(드럼 = 1):", "t", "start", px=True)
    f.text(470, 490, "자리: 주축 / 속 빈 축 1 / 속 빈 축 2 → 아래 축", "s", "start", px=True)
    for i, wh in enumerate(("L", "P1", "P2", "P3")):
        s = speeds(wh)
        f.text(470, 510 + 18 * i, f"{wh}: {s['main']:+.2f} / {s['s1']:+.2f} / {s['s2']:+.2f} → {s['low']:+.3f}", "s", "start", px=True)
    notes(f, 600, ["세 쌍 모두 축 사이 24 mm(3칸): 12+36 = 20+28 = 28+20 = 48 이에요. 출력 기어 B·C 는 이를 피치원에서 0.15 mm 가늘게 했어요.",
                   f"속 빈 축 1 의 관(Ø{2 * R1:.1f})과 속 빈 축 2 의 구멍(Ø{2 * R2_IN:.1f}) 사이 틈 {CL2} mm. 풀리는 눕혀, 속 빈 축은 기어가 바닥에 오게 세워 뽑아요."])
    out.append(f.save("058-parts.svg", "058 세 단 속도 기어 부품 그림"))

    f = Fig(900, 920)
    f.text(20, 32, "058 조립 — 왼쪽: 앞 틀 정면(안쪽 세로 11칸 빔), 오른쪽: 옆에서 본 모습(벨트가 P2)", "h", "start", px=True)
    f.at(230, 420, 3.4)
    _end_scene(f)
    f.text(XC + 24, -16, "앞 틀을 앞에서 본 모습", "s")
    f.at(560, 420, 3.3)
    _side_scene(f, "P2")
    f.label((Z_A[0] + Z_A[1]) / 2, YM + 5, -20, 64, "기어 A(12이)", "end")
    f.label((Z_A[0] + Z_A[1]) / 2, YL - 16, -20, 0, "A′(36이)", "end")
    f.label((Z_B[0] + Z_B[1]) / 2, YM + 9, 4, 100, "기어 B(속 빈 축 1)", "end")
    f.label((Z_C[0] + Z_C[1]) / 2, YL - 9, 22, -6, "B′(28이) · C′(20이)", "start")
    f.label((Z_C[0] + Z_C[1]) / 2, YM - 13, 20, 30, "기어 C(속 빈 축 2)", "end")
    f.label((Z_P3[0] + Z_P3[1]) / 2, YM - R_OUT, 30, 20, "P3", "start")
    f.label((Z_P2[0] + Z_P2[1]) / 2 + 2, YM - R_OUT, 42, 26, "P2", "start")
    f.label((Z_P1[0] + Z_P1[1]) / 2, YM - R_OUT, 52, 32, "P1", "start")
    f.label((Z_L[0] + Z_L[1]) / 2, YM - R_OUT, GAP + 12, 30, "헐거운 L", "start")
    f.label(Z_P2[1], YU + 8, 44, 100, "벨트(노랑 고무줄)", "start")
    f.label(Z_L[1] - 2, YU + R_OUT - 1, GAP + 12, 96, "드럼(홈 넷)", "start")
    y = notes(f, 580, [
        "주축 차례(앞 부시·앞 빔부터): 기어 A(12이) → 묶음[기어 B · 기어 C · 풀리 P3 · 풀리 P2] → 풀리 P1 → 헐거운 풀리 L → 반 부시 → 뒤 빔.",
        "묶음: 속 빈 축 1(기어 B + 관)에 속 빈 축 2(기어 C + 풀리 P3)를 끼우고, 관 끝 육각에 풀리 P2 를 꽉 끼워요. 셋이 따로 돌아요.",
        "아래 축: 36이(A 와) → 28이(B 와) → 20이(C 와) → 부시 넷 → 반 부시. 드럼 축: 부시 셋 → 드럼(홈 넷이 P3·P2·P1·L 과 같은 줄) → 반 부시.",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "드럼", "1개", Point(0, 0).buffer(R_OUT, 48)), ("print", "풀리 L·P1·P2", "3개", Point(0, 0).buffer(R_OUT, 48).difference(P.round_hole())),
             ("print", "속 빈 축 1", "1개", gear_plan(20, P.round_hole())), ("print", "속 빈 축 2", "1개", gear_plan(28, Point(0, 0).buffer(R2_IN, 48)))])
    out.append(f.save("058-assembly.svg", "058 세 단 속도 기어 조립 그림"))
    return out


def check():
    sp = {w: speeds(w) for w in ("L", "P1", "P2", "P3")}
    lows = [sp[w]["low"] for w in ("P1", "P2", "P3")]
    L = belt_len(R_GROOVE + BAND_R, R_GROOVE + BAND_R, CC)
    mB = mesh_sweep(20, 28, GD)
    mC = mesh_sweep(28, 20, GD)
    rel = []
    for w in ("P1", "P2", "P3"):
        s = sp[w]
        rel.append(min(abs(s["main"] - s["s1"]), abs(s["s1"] - s["s2"])))
    hex_in = R1 * math.cos(math.radians(30))
    ins_f, ins_b = inserts()
    bad_ov, worst, nov = overlaps()
    margin, com = standing()
    rows = [
        FR_F.check_row(ins_f, "앞 틀: 앞뒤로 꽂는 핀·축은 앞뒤로 뚫린 구멍에만"),
        FR_B.check_row(ins_b, "뒤 틀: 앞뒤로 꽂는 핀·축은 앞뒤로 뚫린 구멍에만"),
        ("틀·빔·축·부시·기어·풀리·속 빈 축끼리 겹치지 않음(아래 축·주축은 틀 빈칸을 지남)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만, 상자 기어는 이뿌리 원기둥)"),
        ("서 있음: 무게 중심이 두 틀 아랫변 사이", margin > 5.0, f"무게 중심 (x {com[0]:.1f}, 앞뒤 {com[1]:.1f}) ~ 가장자리 {margin:.1f} mm"),
        ("축 길이: 11칸 88 = 앞 부시 + 앞 빔 + 사이 + 뒤 빔 / 12칸 96 = 앞 끝 부품 + 앞 부시(틀) + 앞 빔 + 사이 + 뒤 빔",
         AX_MAIN[1] >= GAP + FT and AX_LOW[1] >= GAP + FT and AX_DRUM[1] >= GAP + FT,
         f"세 축 뒤 끝 y {AX_MAIN[1]:.0f}·{AX_LOW[1]:.0f}·{AX_DRUM[1]:.0f} ≥ 뒤 빔 뒷면 {GAP + FT:.0f}"),
        ("띄우개: 아래 축 기어 셋·드럼이 제 줄에서 안 밀려남", LOW_SP[-1][1][1] <= GAP and DRUM_SP[2][1][1] <= Z_P3[0] and DRUM_SP[3][1][1] <= GAP,
         f"아래 축 노는 틈 {GAP - LOW_SP[-1][1][1]:.1f} mm, 드럼 앞 {Z_P3[0] - DRUM_SP[2][1][1]:.1f} · 뒤 {GAP - DRUM_SP[3][1][1]:.1f} mm"),
        ("벨트 P1: 아래 축 = −12/36", abs(lows[0] + 12 / 36) < 1e-9, f"{lows[0]:+.3f}"),
        ("벨트 P2: 아래 축 = −20/28", abs(lows[1] + 20 / 28) < 1e-9, f"{lows[1]:+.3f}"),
        ("벨트 P3: 아래 축 = −28/20", abs(lows[2] + 28 / 20) < 1e-9, f"{lows[2]:+.3f}"),
        ("세 빠르기가 차례로 커짐(P1 < P2 < P3)", abs(lows[0]) < abs(lows[1]) < abs(lows[2]), f"{abs(lows[0]):.3f} < {abs(lows[1]):.3f} < {abs(lows[2]):.3f} (가장 빠름/가장 느림 {lows[2] / lows[0]:.1f} 배)"),
        ("벨트 L: 아래 축 멈춤", sp["L"]["low"] == 0.0, "L 은 둥근 구멍이라 헛돎"),
        ("세 축(주축·속 빈 축 1·2)이 서로 따로 돎(빠르기 차 0.1 넘음)", min(rel) > 0.1,
         " · ".join(f"{w}: {sp[w]['main']:+.2f}/{sp[w]['s1']:+.2f}/{sp[w]['s2']:+.2f}" for w in ("P1", "P2", "P3"))),
        ("세 쌍 축 사이가 모두 24", all(abs((a + b) / 2 - GD) < 1e-9 for a, b in PAIRS.values()), " · ".join(f"{a}+{b}" for a, b in PAIRS.values()) + " = 48"),
        ("출력 20이 B ↔ 상자 28이 맞물림", mB[0] < 1e-3 and mB[1] < 0.6, f"겹친 넓이 {mB[0]:.4f} mm², 가장 가까운 거리 {mB[1]:.3f} mm"),
        ("출력 28이 C ↔ 상자 20이 맞물림", mC[0] < 1e-3 and mC[1] < 0.6, f"겹친 넓이 {mC[0]:.4f} mm², 가장 가까운 거리 {mC[1]:.3f} mm"),
        ("고무줄 늘어남(노랑 Ø33)", 1.15 < L / BAND_LOOP < 1.7, f"벨트 길이 {L:.1f} mm → {L / BAND_LOOP:.2f} 배"),
        ("속 빈 축 2 ↔ 속 빈 축 1 틈(반지름)", 0.15 <= CL2 <= 0.4, f"{CL2} mm (Ø{2 * R2_IN:.1f} 구멍에 Ø{2 * R1:.1f} 관)"),
        ("살 두께: 속 빈 축 1 관 / 육각 끝", R1 - P.PIN_D / 2 >= 2.0 and hex_in - P.PIN_D / 2 >= 2.0, f"{R1 - P.PIN_D / 2:.2f} / {hex_in - P.PIN_D / 2:.2f} mm"),
        ("살 두께: 속 빈 축 2(풀리 홈 바닥 ~ 구멍)", R_GROOVE - R2_IN >= 2.0, f"{R_GROOVE - R2_IN:.2f} mm"),
        ("살 두께: 풀리 P2 육각 구멍 ~ 홈 바닥", R_GROOVE - (R1 + HEX_CL) / math.cos(math.radians(30)) >= 2.0,
         f"{R_GROOVE - (R1 + HEX_CL) / math.cos(math.radians(30)):.2f} mm"),
        ("속 빈 축 2 의 풀리가 기어 이뿌리 안(처짐 없음)", R_OUT < 14 - 1.25, f"풀리 바깥 {R_OUT} < 이뿌리 {14 - 1.25}"),
        ("육각 끝이 풀리 P2 안에 다 들어감", HEX_Z[0] >= Z_P2[0] - 0.4 and HEX_Z[1] <= Z_P2[1], f"육각 z {HEX_Z[0]:.1f}~{HEX_Z[1]:.1f}, P2 z {Z_P2[0]:.1f}~{Z_P2[1]:.1f}"),
        ("아래 축 기어가 풀리 줄과 겹치지 않음", Z_C[1] < Z_P3[0], f"아래 기어 z ~{Z_C[1]:.1f}, 풀리 z {Z_P3[0]:.1f}~"),
        ("두 빔 사이에 다 들어감", Z_HB[1] + 0.4 <= GAP, f"{Z_HB[1]:.1f} ≤ {GAP} mm"),
    ]
    return rows
