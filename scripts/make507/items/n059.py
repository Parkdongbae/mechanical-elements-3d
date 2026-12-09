# 059 두 단 속도 기어 — 위 드럼에서 고무줄 벨트로 아래 축 A 의 풀리 셋 가운데 하나를 돌린다.
# 왼쪽 풀리(L)는 축에 헐겁게(둥근 구멍) 끼워 헛돌고, 가운데 풀리(M)는 축 A 에 꽉(십자 구멍) 끼워 축 A 와 작은 기어 Pa 를 돌리며,
# 오른쪽 풀리(R)는 축 A 를 감싼 속 빈 축(출력)과 한 몸이라 큰 기어 Gh 를 돌린다(축 A 와 따로 돈다).
# 아래 출력 축 B 에는 큰 기어 Gb(Pa 와 물림)와 작은 기어 Pb(Gh 와 물림)가 있다 → 벨트가 M 이면 느리게, R 이면 빠르게.
# 설계표: docs/mm507-sheets/059.md (14 : 36 두 쌍, 느림 −0.389 · 빠름 −2.571). 여기서는 상자의 12이·36이 기어로 12 : 36
# (축 사이 24 = 3칸), 느림 −1/3 · 빠름 −3.
# 틀 구멍(holes.py, Studio 자료 39794): 세운 7×11 틀에서 앞뒤로 뚫린 구멍은 네 변의 홀수 번뿐이다. 축 B 와 축 A 는 3칸(홀수 칸) 떨어져
#   한 변에서 둘 다 홀수 번일 수 없다(전에는 왼변 4번 = 옆 구멍). 그래서 틀마다 안쪽 면에 11칸 빔을 세로로 대어 아랫변 3번에 핀으로 달고,
#   세 축을 그 빔의 4번(B)·7번(A)·11번(드럼 U, 틀 윗변 3번과 겹침)에 꿴다. 축 B·A 는 틀 빈칸을 지나고,
#   드럼 축은 틀 윗변 3번까지 지나 빔이 돌지 않게 잡는다. 두 틀이 세 축으로 이어져 아랫변 둘로 서므로 발은 따로 달지 않는다.
# 좌표: 2D 그림은 틀 정면(x 가로, y 세로). 입체(단계 그림·겹침 검사)는 틀 좌표 x 오른쪽, y 뒤(앞 = −y), z 위 = 2D 의 y, y = 축 방향 자리 z.
#   층(y): 앞 틀 [−16, −8] → 앞 빔 [−8, 0] → 기어·풀리 [0, GAP] → 뒤 빔 [GAP, GAP + 8] → 뒤 틀 [GAP + 8, GAP + 16]
# 출력: 드럼(홈 셋, 십자 구멍), 헐거운 풀리(둥근 구멍), 고정 풀리(십자 구멍), 속 빈 축 풀리(풀리 R + 관 + 36이 기어 Gh, 둥근 구멍).
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 59
NAME = "두 단 속도 기어"

# ── 배치(틀 정면: 7×11 틀, 왼쪽 아래 구멍 (−24, 0), 가로 x, 세로 y) ──
XC = -24.0                         # 틀 왼변(2D)
XA = XC + 2 * STUD                 # 세 축 줄 x −8 = 틀 아랫변·윗변 3번, 세로 11칸 빔
YB, YA, YU = 24.0, 48.0, 80.0      # 출력 축 B(빔 4번), 축 A(빔 7번), 드럼 축 U(빔 11번 = 틀 윗변 3번)
CC = YU - YA                       # 드럼 ~ 축 A 32 (벨트)
GD = YA - YB                       # 기어 축 사이 24 = (12 + 36)/2
ZS, ZL = 12, 36                    # 상자 12이·36이(모듈 1)
BL = 0.15                          # 출력 기어 이를 피치원에서 이만큼 가늘게

# ── 풀리(901 과 같은 홈: 테 2.0, 홈 깊이 1.7, 홈 바닥 0.4, 홈 벽 45°) ──
R_OUT = 11.7
LIP, DEP, FLAT = CM.PUL_LIP, CM.PUL_DEPTH, CM.PUL_FLAT
R_GROOVE = R_OUT - DEP             # 홈 바닥 반지름 10.0
BAND_R = 0.8                       # 고무줄 굵기 반
BAND_LOOP = math.pi * 33.0         # 노랑 고무줄 Ø33 둘레
W = T                              # 풀리 폭 7.8
G = 0.4                            # 이웃한 것 사이 틈

# ── 축 방향(z: 앞 틀 안쪽 면 0 → 뒤) 자리 ──
Z_PA = (G, G + W)                          # Pa(12이, 축 A) · Gb(36이, 축 B)
Z_L = (Z_PA[1] + G, Z_PA[1] + G + W)       # 헐거운 풀리
Z_M = (Z_L[1] + G, Z_L[1] + G + W)         # 고정 풀리
Z_R = (Z_M[1] + G, Z_M[1] + G + W)         # 속 빈 축 풀리의 풀리 부분
CONE = R_OUT - 5.0                         # 풀리 아래 45° 받침 높이
TUBE_R = 5.0                               # 속 빈 축 바깥 반지름(구멍 Ø5.1 → 살 2.45)
TUBE_L = 8.0                               # 드러난 관 길이
Z_GH = (Z_R[1] + CONE + TUBE_L, Z_R[1] + CONE + TUBE_L + W)   # Gh(36이, 속 빈 축) · Pb(12이, 축 B)
Z_HB = (Z_GH[1] + G, Z_GH[1] + G + 4.0)    # 축 A 뒤쪽 반 부시
GAP = math.ceil(Z_HB[1] + 1.0)             # 두 틀 안쪽 면 사이
SLEEVE_LEN = Z_GH[1] - Z_R[0]
FT = H.THICK                                 # 레고 틀·빔 두께 8
FR_F = H.Frame("frame7x11", at=(XC, -FT - FT / 2, 0.0), i="+x", j="+z")        # 앞 틀(y −16~−8)
FR_B = H.Frame("frame7x11", at=(XC, GAP + FT + FT / 2, 0.0), i="+x", j="+z")   # 뒤 틀
Y_BM = [(-FT, 0.0), (GAP, GAP + FT)]         # 앞·뒤 세로 11칸 빔
AX_A = (-2 * FT, -2 * FT + 11 * STUD)        # 11칸 축 A: 앞 부시 → 앞 빔 → Pa → L → M → 속 빈 축 풀리 → 반 부시 → 뒤 빔
AX_B = (-3 * FT, -3 * FT + 12 * STUD)        # 12칸 축 B: 2칸 빔 → 앞 부시 → 앞 빔 → Gb → 부시 넷 + 반 부시 → Pb → 반 부시 → 뒤 빔
AX_U = (-3 * FT, -3 * FT + 12 * STUD)        # 12칸 축 U: 20이 손잡이 → 앞 틀 윗변 3번 → 앞 빔 → 부시 → 드럼 → 부시 셋 + 반 부시 → 뒤 빔
Y_FBUSH = (-2 * FT, -FT)                     # 앞 부시(앞 틀 빈칸 안)
Y_FRONT = (-3 * FT, -2 * FT)                 # 2칸 빔(빠르기 표시)·20이 손잡이(앞 틀 앞)
B_SP = [("bush", (Z_PA[1] + 8 * k, Z_PA[1] + 8 * k + 8)) for k in range(4)] + [("half_bush", (Z_PA[1] + 32, Z_PA[1] + 36))]
B_HB = (Z_GH[1] + G, Z_GH[1] + G + 4)        # Pb 뒤 반 부시
U_SP = [("bush", (Z_L[0] - G - 8, Z_L[0] - G))] + \
       [("bush", (Z_R[1] + 0.2 + 8 * k, Z_R[1] + 0.2 + 8 * k + 8)) for k in range(3)] + [("half_bush", (Z_R[1] + 24.2, Z_R[1] + 28.2))]


def pulley_prof(z0=0.0, n=1):
    """반지름-높이 단면(x = 반지름, y = 높이): 홈 n 개가 잇달아(사이 틈 G 도 꽉 채움)"""
    pts = [(0, z0), (R_OUT, z0)]
    for k in range(n):
        b = z0 + k * (W + G)
        pts += [(R_OUT, b + LIP), (R_GROOVE, b + LIP + DEP), (R_GROOVE, b + LIP + DEP + FLAT), (R_OUT, b + W - LIP)]
    top = z0 + n * W + (n - 1) * G
    pts += [(R_OUT, top), (0, top)]
    return Polygon(pts)


def _bore(kind, h):
    g = P.cross_hole() if kind == "cross" else P.round_hole()
    return CM.prism(g, -1, h + 1)


@lru_cache(None)
def pulley_solid(kind):
    body = CM.cross_section(pulley_prof()).revolve(160)
    return body - _bore(kind, W)


@lru_cache(None)
def drum_solid():
    body = CM.cross_section(pulley_prof(0, 3)).revolve(160)
    return body - _bore("cross", 3 * W + 2 * G)


def gear_plan(z, hole="round"):
    g = CM.involute_gear(z, 1.0, s=math.pi / 2 - BL)
    return g.difference(P.round_hole() if hole == "round" else P.cross_hole())


def sleeve_prof():
    """속 빈 축 풀리: 뽑는 자세(기어 Gh 가 바닥). 기어 층 위 관 → 45° 받침 → 풀리"""
    zt = W
    zc = zt + TUBE_L
    zp = zc + CONE
    pts = [(0, zt - 0.01), (TUBE_R, zt - 0.01), (TUBE_R, zc), (R_OUT, zp),
           (R_OUT, zp + LIP), (R_GROOVE, zp + LIP + DEP), (R_GROOVE, zp + LIP + DEP + FLAT), (R_OUT, zp + W - LIP),
           (R_OUT, zp + W), (0, zp + W)]
    return Polygon(pts), zp + W


@lru_cache(None)
def sleeve_solid():
    prof, h = sleeve_prof()
    body = CM.cross_section(prof).revolve(160) + CM.prism(gear_plan(ZL), 0, W)
    return body - _bore("round", h)


PARTS = [
    dict(file="059-drum.stl", label="원동 드럼(홈 셋, 십자 구멍)", count=1, make=drum_solid, probe=None),
    dict(file="059-pulley-loose.stl", label="헐거운 풀리 L(둥근 구멍)", count=1, make=lambda: pulley_solid("round"), probe=[(0, 0), (2.0, 0), (0, 2.0)]),
    dict(file="059-pulley-fixed.stl", label="고정 풀리 M(십자 구멍)", count=1, make=lambda: pulley_solid("cross"), probe=None),
    dict(file="059-sleeve-pulley.stl", label="속 빈 축 풀리 R(관 + 36이 기어 Gh, 둥근 구멍)", count=1, make=sleeve_solid,
         probe=[(0, 0), (2.0, 0), (0, 2.0), (-2.0, 0)]),
]

GUIDE = dict(
    principle="위 드럼이 돌면 고무줄 벨트가 아래 풀리 하나를 돌려요. 벨트를 왼쪽 풀리에 걸면 그 풀리만 헛돌고, 가운데 풀리에 걸면 축 A 와 작은 기어가 돌아 "
              "출력 축 B 의 큰 기어를 천천히 돌려요(드럼의 1/3). 오른쪽 풀리에 걸면 축 A 를 감싼 속 빈 축과 큰 기어가 돌아 B 의 작은 기어를 빨리 돌려요(3배). "
              "속 빈 축은 축 A 위에서 따로 돌기 때문에 한 축 자리에서 두 가지 길로 힘을 보낼 수 있어요.",
    lego=[("frame7x11", 2, "양쪽 받침(세움)"), ("beam11", 2, "세 축 받침(틀 안쪽에 세로로)"), ("pin", 2, "빔 ↔ 틀 아랫변 3번"),
          ("axle12", 2, "드럼 축 U · 출력 축 B"), ("axle11", 1, "축 A"), ("gear12", 2, "Pa(축 A) · Pb(축 B)"),
          ("gear36", 1, "Gb(축 B)"), ("gear20", 1, "손잡이"), ("bush", 10, "앞 2 · 축 B 띄우개 4 · 드럼 띄우개 4"), ("half_bush", 4),
          ("beam2", 1, "빠르기 표시"), ("band_yellow", 1, "벨트")],
    steps=[
        "7×11 틀(자홍)을 짧은 변이 아래로 가게 세워 앞 틀로 써요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이에요. 아랫변 3번에 핀(검정)을 꽂고, 11칸 빔(자홍)을 틀 뒤(안쪽)에 세로로 대어 "
        "1번 구멍을 끼워요. 빔 구멍은 아래부터 1~11번이고, 11번이 틀 윗변 3번과 겹쳐요. 빔 4번 = 출력 축 B, 7번 = 축 A, 11번 = 드럼 축 U 예요.",
        "11칸 축(노랑, 축 A)에 부시를 끼워 빔 7번에 꽂고, 뒤에서 12이 기어 Pa → 헐거운 풀리 L → 고정 풀리 M → 속 빈 축 풀리(풀리 쪽이 앞) → 반 부시 차례로 꿰어요.",
        "12칸 축(빨강, 출력 축 B)에 2칸 빔(빠르기 표시)·부시를 끼워 빔 4번에 꽂고, 뒤에서 36이 기어 Gb(Pa 와 물림) → 부시 넷 → 반 부시 → 12이 기어 Pb(Gh 와 물림) → 반 부시 차례로 꿰어요.",
        "다른 12칸 축(드럼 축 U)에 20이 기어(손잡이)를 끼워 틀 윗변 3번 → 빔 11번에 꽂고, 부시 → 드럼(홈 셋이 풀리 L·M·R 과 같은 줄) → 부시 셋 → 반 부시를 꿰어요. "
        f"뒤 빔을 세 축 끝에 끼우고 아랫변 3번 핀으로 뒤 틀을 달아요(두 빔 안쪽 면 사이 {GAP} mm).",
        "노랑 고무줄을 드럼의 한 홈과 바로 아래 풀리 홈에 걸어요. 손잡이를 멈춘 채 벨트를 L → M → R 로 옮겨 걸며, 손잡이 한 바퀴에 출력 축(2칸 빔)이 몇 바퀴 도는지 세어요.",
    ],
    ask=["벨트를 가운데 풀리에 걸 때와 오른쪽 풀리에 걸 때, 손잡이 3바퀴에 출력 축은 각각 몇 바퀴 돌까요? 빠른 쪽은 느린 쪽의 몇 배일까요?",
         "벨트가 가운데 풀리에 있을 때 속 빈 축 풀리(R)는 멈춰 있을까요, 돌까요? 돈다면 어느 쪽으로, 얼마나 빨리 돌까요?"],
    note="드럼과 풀리 둘은 눕혀서 뽑아요(홈 벽 45°). 속 빈 축 풀리는 36이 기어가 바닥에 오게 세워 뽑아요. 관 위 풀리 밑면이 45° 받침이라 지지대가 필요 없어요. "
         "헐거운 풀리와 속 빈 축 풀리는 구멍이 둥글어서(Ø5.1) 십자 축 위에서 헐겁게 돌아야 해요. 빡빡하면 구멍을 드릴로 살짝 다듬어요.",
    common=[],
    simplify=["책의 납작한 가죽 벨트 대신 상자의 노랑 고무줄을 쓰고, 풀리마다 고무줄이 빠지지 않는 얕은 홈(901 도르래와 같은 45° 홈)을 냈어요. 드럼도 넓은 통 대신 홈 셋이 붙은 통이에요.",
              "책의 벨트 옮기는 장치는 그림에 없어서, 손잡이를 멈추고 손으로 벨트를 옆 홈으로 옮겨 걸어요.",
              "기어는 상자의 12이·36이 기어로 했어요(책은 14 : 36). 그래서 느림은 1/3, 빠름은 3배(책은 0.39배·2.57배)이고, 빠름은 느림의 9배예요.",
              "축받이는 책 그림에 없어서 7×11 틀 두 개를 세워 썼어요.",
              "두 기어 축이 3칸 떨어져 틀 한 변의 앞뒤 구멍(홀수 번)에 함께 꽂을 수 없어서, 틀마다 안쪽에 11칸 빔을 세로로 대어 세 축을 그 빔에 꿰었어요."],
)


# ═════════════ 계산 ═════════════
def speeds(where):
    """벨트 자리 → (축 A, 속 빈 축, 출력 축 B, 헐거운 풀리) 빠르기(드럼 = 1, 같은 쪽이 +)"""
    belt = R_GROOVE / R_GROOVE   # 드럼과 풀리 홈 바닥이 같은 반지름 → 1
    if where == "L":
        return 0.0, 0.0, 0.0, belt
    if where == "M":
        a = belt
        b = -a * ZS / ZL
        s = -b * ZS / ZL
        return a, s, b, 0.0
    s = belt
    b = -s * ZL / ZS
    a = -b * ZL / ZS
    return a, s, b, 0.0


def belt_len(r1, r2, c):
    b = math.asin((r1 - r2) / c)
    return 2 * math.sqrt(c * c - (r1 - r2) ** 2) + math.pi * (r1 + r2) + 2 * b * (r1 - r2)


def mesh_sweep(zb, zs, d, steps=40):
    """큰 출력 기어(이 zb, 원점)와 상자 기어(이 zs, (d,0))를 이 한 칸만큼 돌리며 겹친 넓이 최대·가장 가까운 거리"""
    gb = CM.involute_gear(zb, 1.0, s=math.pi / 2 - BL)
    gs = CM.pinion(zs)
    off = 180.0 / zs if zs % 2 == 0 else 0.0
    ov, dmin = 0.0, 9e9
    for i in range(steps):
        a = 360.0 / zb * i / steps
        A = rot(gb, a)
        B = mv(rot(gs, 180.0 + off - a * zb / zs), d, 0)
        ov = max(ov, A.intersection(B).area)
        dmin = min(dmin, A.distance(B))
    return ov, dmin


def _side_prof(prof, z0, flip, yc):
    """단면(반지름, 높이) → 옆모습(가로 z, 세로 y). flip 이면 높이를 거꾸로(축 방향 뒤집음)"""
    pts = list(prof.exterior.coords)
    h = max(p[1] for p in pts)
    up = [((z0 + (h - u) if flip else z0 + u), yc + r) for r, u in pts]
    dn = [((z0 + (h - u) if flip else z0 + u), yc - r) for r, u in pts[::-1]]
    return Polygon(up + dn).buffer(0)


# ═════════════ 입체(틀 좌표) — 틀 구멍 방향·겹침·서 있음 검사, 단계 그림 ═════════════
M_AX = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]         # 뽑는 자세 (u, v, w) → 틀 좌표 (u, w, −v): 바닥(w = 0)이 앞
M_AX_R = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]       # (u, v, w) → (u, −w, v): 바닥(w = 0)이 뒤 — 속 빈 축 풀리(기어 Gh 가 뒤)


def printed_at(name):
    """출력 부품의 조립 자리(틀 좌표)"""
    if name == "sleeve":
        return sleeve_solid().transform(CM.mat(M_AX_R, (XA, Z_GH[1], YA)))
    m, y0, z = {"drum": (drum_solid(), Z_L[0], YU), "loose": (pulley_solid("round"), Z_L[0], YA),
                "fixed": (pulley_solid("cross"), Z_M[0], YA)}[name]
    return m.transform(CM.mat(M_AX, (XA, y0, z)))


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향) — (앞 틀, 뒤 틀)"""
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
    out += [("축 A", S.axle((XA, AX_A[0], YA), (XA, AX_A[1], YA))), ("축 B", S.axle((XA, AX_B[0], YB), (XA, AX_B[1], YB))),
            ("드럼 축", S.axle((XA, AX_U[0], YU), (XA, AX_U[1], YU)))]
    out += [("축 A 앞 부시", S.tube((XA, Y_FBUSH[0], YA), (XA, Y_FBUSH[1], YA), 3.6)),
            ("축 B 앞 부시", S.tube((XA, Y_FBUSH[0], YB), (XA, Y_FBUSH[1], YB), 3.6)),
            ("2칸 빔", S.box((XA - 3.6, Y_FRONT[0], YB - 3.6), (XA + 3.6, Y_FRONT[1], YB + STUD + 3.6)) -
             S.cylinder((XA, Y_FRONT[0] - 1, YB), (XA, Y_FRONT[1] + 1, YB), 2.45)),
            ("20이 손잡이", S.tube((XA, Y_FRONT[0], YU), (XA, Y_FRONT[1], YU), 10.4))]
    out += [("Pa 12이", _gear_tube(YA, Z_PA, ZS)), ("Gb 36이", _gear_tube(YB, Z_PA, ZL)), ("Pb 12이", _gear_tube(YB, Z_GH, ZS))]
    out += [(f"축 B {k} y{a:.0f}", S.tube((XA, a, YB), (XA, b, YB), 3.6)) for k, (a, b) in B_SP + [("half_bush", B_HB)]]
    out += [(f"드럼 축 {k} y{a:.0f}", S.tube((XA, a, YU), (XA, b, YU), 3.6)) for k, (a, b) in U_SP]
    out += [("축 A 반 부시", S.tube((XA, Z_HB[0], YA), (XA, Z_HB[1], YA), 3.6))]
    out += [(nm, printed_at(k)) for k, nm in (("drum", "드럼"), ("loose", "헐거운 풀리 L"), ("fixed", "고정 풀리 M"), ("sleeve", "속 빈 축 풀리"))]
    return out


ALLOWED = {("축 A", "고정 풀리 M"), ("드럼 축", "드럼")}     # 십자 구멍(축 어림 원기둥이 구멍 모서리에 걸림)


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


def _side_scene(f, where):
    """옆에서 본 모습: 가로 = 축 방향 z(왼쪽이 앞 틀), 세로 = 높이 y"""
    for z0 in (-2 * FT, GAP + FT):
        f.lego(box(z0, -4, z0 + FT, 84), "frame7x11", 0.55, 0.8)
    for z0, _ in Y_BM:
        f.lego(box(z0, -3.6, z0 + FT, 83.6), "beam11", 0.7, 0.8)
    for y, key, (a, b) in ((YB, "axle12", AX_B), (YA, "axle11", AX_A), (YU, "axle12", AX_U)):
        f.lego(box(a, y - 2.4, b, y + 2.4), key, 0.9, 0.7)
    for y in (YB, YA):
        f.lego(box(Y_FBUSH[0], y - 3.6, Y_FBUSH[1], y + 3.6), "bush", 1.0, 0.8)
    f.lego(box(Y_FRONT[0], YB - 3.6, Y_FRONT[1], YB + STUD + 3.6), "beam2", 1.0, 0.8)
    f.lego(box(Y_FRONT[0], YU - 10.4, Y_FRONT[1], YU + 10.4), "gear20", 1.0, 0.8)
    for y, sp in ((YB, B_SP + [("half_bush", B_HB)]), (YU, U_SP)):
        for k, (a, b) in sp:
            f.lego(box(a, y - 3.6, b, y + 3.6), k, 1.0, 0.8)
    # 축 B 기어
    f.lego(box(Z_PA[0], YB - 19, Z_PA[1], YB + 19), "gear36", 1.0, 0.8)
    f.lego(box(Z_GH[0], YB - 7, Z_GH[1], YB + 7), "gear12", 1.0, 0.8)
    # 축 A
    f.lego(box(Z_PA[0], YA - 7, Z_PA[1], YA + 7), "gear12", 1.0, 0.8)
    f.printed(_side_prof(pulley_prof(), Z_L[0], False, YA), 1.0, "hp2")
    f.printed(_side_prof(pulley_prof(), Z_M[0], False, YA), 1.0)
    sp, h = sleeve_prof()
    f.printed(_side_prof(sp, Z_GH[1] - h, True, YA), 1.0, "hp2")
    f.printed(box(Z_GH[0], YA - 19, Z_GH[1], YA + 19), 1.0, "hp2")
    f.lego(box(Z_HB[0], YA - 3.6, Z_HB[1], YA + 3.6), "half_bush", 1.0, 0.8)
    # 드럼
    f.printed(_side_prof(pulley_prof(0, 3), Z_L[0], False, YU), 1.0)
    # 벨트
    zc = {"L": Z_L, "M": Z_M, "R": Z_R}[where]
    zb = (zc[0] + zc[1]) / 2
    f.path(box(zb - 1.4, YA - R_GROOVE - 2 * BAND_R, zb + 1.4, YU + R_GROOVE + 2 * BAND_R), LC.color_of("band_yellow")[0],
           LC.color_of("band_yellow")[1], 1.0)


def _end_scene(f):
    fr, bot, left, right, top = frame(7, 11, XC, 0)
    f.lego(fr, "frame7x11", 0.6)
    bm, bpts = beam(11, XA, 0, 90)
    f.lego(bm, "beam11", 0.9)
    f.pin(XA, 0)
    for c, r, dash in (((XA, YU), R_OUT, None), ((XA, YA), R_OUT, None), ((XA, YA), 19.0, "3 2"), ((XA, YB), 19.0, None), ((XA, YB), 7.0, "3 2")):
        f.path(Point(*c).buffer(r, 72), "none", LC.PRINT_STROKE if r == R_OUT else C["dim"], 0.9, dash=dash)
    rb = R_GROOVE + BAND_R
    for s in (1, -1):
        f.line(XA + s * rb, YU, XA + s * rb, YA, "dim", extra=BAND_CSS)
    f.arc_arrow(XA, YU, rb + 4, 200, 340)
    for y, key in ((YB, "axle12"), (YA, "axle11"), (YU, "axle12")):
        f.axle(XA, y, 0, key=key)
    hole_numbers(f, bot, dy=-6.5)
    for y, s in ((0, "빔 1번(핀)"), (YB, "빔 4번"), (YA, "빔 7번"), (YU, "빔 11번")):
        hole_tag(f, XA, y, s, dx=-26, dy=-1)


def draw():
    out = []
    # ── 부품 그림 ──
    f = Fig(900, 640)
    f.text(20, 32, "059 출력 부품 4개 — 드럼 · 헐거운 풀리 L · 고정 풀리 M · 속 빈 축 풀리 R", "h", "start", px=True)
    # 속 빈 축 풀리 자른 모습
    f.at(230, 330, 4.6)
    sp, h = sleeve_prof()
    sec = unary_union([sp, affinity.scale(sp, -1, 1, origin=(0, 0)), box(-19, 0, 19, W)])
    f.printed(sec.difference(box(-P.PIN_D / 2, -1, P.PIN_D / 2, h + 1)))
    f.text(0, -9, "속 빈 축 풀리를 축으로 자른 모습(뽑는 자세)", "s")
    f.label(-12, W / 2, -22, W / 2 + 6, "36이 기어 Gh", "end")
    f.label(-TUBE_R, W + TUBE_L / 2, -22, W + TUBE_L / 2 + 4, f"속 빈 축(Ø{2 * TUBE_R:.0f})", "end")
    f.label(-R_GROOVE, h - W / 2, -22, h + 2, "풀리 R(홈)", "end")
    f.label(0.0, h - 0.5, -6, h + 9, "둥근 구멍 Ø5.1(축 A 위에서 헐겁게 돎)", "end")
    f.label(TUBE_R + 3.4, W + TUBE_L + 3.4, 15, W + TUBE_L - 4, "45° 받침", "start")
    f.dimension(25, 0, 25, h, f"{h:.1f}", (18, 4))
    # 풀리 L·M
    for k, (kind, nm) in enumerate((("round", "헐거운 풀리 L(둥근 구멍)"), ("cross", "고정 풀리 M(십자 구멍)"))):
        f.at(500 + 150 * k, 170, 4.0)
        f.printed(Point(0, 0).buffer(R_GROOVE, 96).difference(P.round_hole() if kind == "round" else P.cross_hole()))
        f.path(Point(0, 0).buffer(R_OUT, 96), "none", LC.PRINT_STROKE, 0.9, dash="3 2")
        (round_mark if kind == "round" else cross_mark)(f, 0, 0)
        f.text(0, -R_OUT - 6, nm, "s")
    f.at(500, 170, 4.0)
    f.dimension(-R_OUT, R_OUT + 3, R_OUT, R_OUT + 3, f"바깥 Ø{2 * R_OUT:.1f}", (0, -6))
    # 드럼
    f.at(800, 170, 4.0)
    dp = pulley_prof(0, 3)
    dsec = unary_union([dp, affinity.scale(dp, -1, 1, origin=(0, 0))])
    f.printed(dsec.difference(box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, 30)))
    f.text(0, -6, "드럼을 자른 모습(홈 셋)", "s")
    f.dimension(R_OUT + 3, 0, R_OUT + 3, 3 * W + 2 * G, f"{3 * W + 2 * G:.1f}", (18, 4))
    # 빠르기 표
    f.text(470, 400, "벨트 자리마다 빠르기(드럼 = 1, + 는 드럼과 같은 쪽):", "t", "start", px=True)
    f.text(470, 422, "자리 :  축 A  /  속 빈 축  /  출력 축 B", "s", "start", px=True)
    for i, (wh, nm) in enumerate((("L", "왼쪽 L(헛돎)"), ("M", "가운데 M"), ("R", "오른쪽 R"))):
        a, s, b, l = speeds(wh)
        f.text(470, 444 + 20 * i, f"{nm}:  {a:+.2f}  /  {s:+.2f}  /  {b:+.2f}", "s", "start", px=True)
    notes(f, 560, [f"벨트: 홈 바닥 반지름 {R_GROOVE:.0f} 이 드럼과 같아 벨트 비 1, 고무줄 길이 {belt_len(R_GROOVE + BAND_R, R_GROOVE + BAND_R, CC):.0f} mm(노랑 Ø33 을 {belt_len(R_GROOVE + BAND_R, R_GROOVE + BAND_R, CC) / BAND_LOOP:.2f}배로 늘림).",
                   "36이 기어 Gh 는 상자 12이 기어 Pb 와 축 사이 24 mm(3칸)에서 물려요. 이를 피치원에서 0.15 mm 가늘게 했어요.",
                   "풀리 L·M 과 드럼은 눕혀 뽑고, 속 빈 축 풀리는 기어가 바닥에 오게 세워 뽑아요."])
    out.append(f.save("059-parts.svg", "059 두 단 속도 기어 부품 그림"))

    # ── 조립 그림 ──
    f = Fig(900, 900)
    f.text(20, 32, "059 조립 — 왼쪽: 앞 틀 정면(안쪽 세로 11칸 빔), 오른쪽: 옆에서 본 모습(벨트가 가운데 풀리 M)", "h", "start", px=True)
    f.at(230, 420, 3.4)
    _end_scene(f)
    f.text(XC + 24, -16, "앞 틀을 앞에서 본 모습", "s")
    f.at(560, 420, 3.3)
    _side_scene(f, "M")
    f.label((Z_L[0] + Z_L[1]) / 2, YA + R_OUT, 2, 64, "헐거운 L", "end")
    f.label((Z_M[0] + Z_M[1]) / 2, YA - R_OUT, 14, 30, "고정 M", "start")
    f.label((Z_R[0] + Z_R[1]) / 2, YA + R_OUT, 34, 64, "속 빈 축 풀리 R", "start")
    f.label(Z_R[1] + CONE + TUBE_L / 2, YA - TUBE_R, 56, 34, "속 빈 축(축 A 를 감쌈)", "start")
    f.label((Z_GH[0] + Z_GH[1]) / 2, YA + 15, GAP + 14, 70, "Gh(36이, 출력)", "start")
    f.label((Z_GH[0] + Z_GH[1]) / 2, YB - 5, GAP + 14, 10, "Pb(12이)", "start")
    f.label((Z_PA[0] + Z_PA[1]) / 2, YB - 16, -20, -4, "Gb(36이)", "end")
    f.label((Z_PA[0] + Z_PA[1]) / 2, YA - 5, -20, 40, "Pa(12이)", "end")
    f.label(Z_M[1] - 1, YU + 6, 14, 98, "벨트(노랑 고무줄)", "start")
    f.label(Z_L[0] + 3, YU + R_OUT, -6, 98, "드럼(홈 셋)", "end")
    f.text(GAP / 2, -18, "축 B(빔 4번) · 축 A(빔 7번) · 드럼 축 U(빔 11번)", "s")
    y = notes(f, 560, [
        "축 A 차례(앞 부시·앞 빔부터): Pa(12이) → 헐거운 풀리 L → 고정 풀리 M → 속 빈 축 풀리(풀리가 앞, 기어 Gh 가 뒤) → 반 부시 → 뒤 빔.",
        "축 B 차례: Gb(36이, Pa 와 같은 줄) → 부시 넷 → 반 부시 → Pb(12이, Gh 와 같은 줄) → 반 부시. 드럼 축: 부시 → 드럼(홈 셋이 L·M·R 과 같은 줄) → 부시 셋 → 반 부시.",
        "벨트를 M 에 걸면 Pa → Gb 로 느리게(1/3), R 에 걸면 Gh → Pb 로 빠르게(3배) 돌아요. L 에 걸면 L 만 헛돌아요.",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "드럼", "1개", Point(0, 0).buffer(R_OUT, 48)), ("print", "헐거운 풀리 L", "1개", Point(0, 0).buffer(R_OUT, 48).difference(P.round_hole())),
             ("print", "고정 풀리 M", "1개", Point(0, 0).buffer(R_OUT, 48).difference(P.cross_hole())), ("print", "속 빈 축 풀리", "1개", gear_plan(ZL))])
    out.append(f.save("059-assembly.svg", "059 두 단 속도 기어 조립 그림"))
    return out


def check():
    rows = {w: speeds(w) for w in ("L", "M", "R")}
    aM, sM, bM, _ = rows["M"]
    aR, sR, bR, _ = rows["R"]
    L = belt_len(R_GROOVE + BAND_R, R_GROOVE + BAND_R, CC)
    ov, dmin = mesh_sweep(ZL, ZS, GD)
    sp, h = sleeve_prof()
    oh = 45.0   # 받침·홈 벽은 모두 45°(단면 점으로 확인)
    cone_ang = math.degrees(math.atan2(R_OUT - TUBE_R, CONE))
    gb_tip = 19.0
    clear_gb_belt = YA - R_GROOVE - 2 * BAND_R - (YB + gb_tip)
    clear_drum_gh = (YU - R_OUT) - (YA + gb_tip)
    ins_f, ins_b = inserts()
    bad_ov, worst, nov = overlaps()
    margin, com = standing()
    return [
        FR_F.check_row(ins_f, "앞 틀: 앞뒤로 꽂는 핀·축은 앞뒤로 뚫린 구멍에만"),
        FR_B.check_row(ins_b, "뒤 틀: 앞뒤로 꽂는 핀·축은 앞뒤로 뚫린 구멍에만"),
        ("틀·빔·축·부시·기어·풀리끼리 겹치지 않음(축 B·A 는 틀 빈칸을 지남)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만, 상자 기어는 이뿌리 원기둥)"),
        ("서 있음: 무게 중심이 두 틀 아랫변 사이", margin > 5.0, f"무게 중심 (x {com[0]:.1f}, 앞뒤 {com[1]:.1f}) ~ 가장자리 {margin:.1f} mm"),
        ("축 길이: 세 축 모두 앞 빔 ~ 뒤 빔을 지남(11칸 88 · 12칸 96)", min(AX_A[1], AX_B[1], AX_U[1]) >= GAP + FT,
         f"세 축 뒤 끝 y {AX_A[1]:.0f}·{AX_B[1]:.0f}·{AX_U[1]:.0f} ≥ 뒤 빔 뒷면 {GAP + FT:.0f}"),
        ("띄우개: Gb·Pb·드럼이 제 줄에서 안 밀려남(Pb 는 Gh 와 물린 폭 4.5 mm 넘게)",
         B_SP[-1][1][1] <= Z_GH[0] and B_HB[1] <= GAP and W - (Z_GH[0] - B_SP[-1][1][1]) >= 4.5 and U_SP[0][1][1] <= Z_L[0] and U_SP[-1][1][1] <= GAP,
         f"Pb 앞 노는 틈 {Z_GH[0] - B_SP[-1][1][1]:.1f} mm(물린 폭 {W - (Z_GH[0] - B_SP[-1][1][1]):.1f} 이상), 드럼 노는 틈 {Z_L[0] - U_SP[0][1][1] + GAP - U_SP[-1][1][1]:.1f} mm"),
        ("벨트 M(가운데): 출력 축 빠르기 = −12/36", abs(bM + 1 / 3) < 1e-9, f"축 A {aM:+.3f}, 출력 축 B {bM:+.3f}(드럼 1 바퀴에 B {abs(bM):.3f} 바퀴, 거꾸로)"),
        ("벨트 R(오른쪽): 출력 축 빠르기 = −36/12", abs(bR + 3) < 1e-9, f"속 빈 축 {sR:+.3f}, 출력 축 B {bR:+.3f}(드럼 1 바퀴에 B {abs(bR):.0f} 바퀴)"),
        ("빠름 / 느림", abs(bR / bM - 9) < 1e-9, f"{bR / bM:.1f} 배 (책 14:36 이면 6.6 배)"),
        ("벨트 L(헐거운 풀리): 출력 축 멈춤", rows["L"][2] == 0.0, "L 은 둥근 구멍이라 축 A 를 돌리지 않음"),
        ("속 빈 축이 축 A 와 따로 돎(M 일 때)", abs(aM - sM) > 0.5, f"축 A {aM:+.3f}, 속 빈 축 {sM:+.3f} → 서로 {aM - sM:+.3f} 만큼 미끄러져 돎"),
        ("속 빈 축이 축 A 와 따로 돎(R 일 때)", abs(aR - sR) > 0.5, f"속 빈 축 {sR:+.3f}, 축 A {aR:+.3f}(Pa 가 Gb 에 끌려 9배로 돎)"),
        ("기어 축 사이 = (12 + 36)/2", abs(GD - (ZS + ZL) / 2) < 1e-9, f"{GD:.0f} mm = 3칸"),
        ("출력 36이 Gh ↔ 상자 12이 맞물림(이 한 칸 40 자세)", ov < 1e-3 and dmin < 0.6, f"겹친 넓이 최대 {ov:.4f} mm², 가장 가까운 거리 {dmin:.3f} mm"),
        ("고무줄 늘어남(노랑 Ø33, 둘레 104)", 1.15 < L / BAND_LOOP < 1.7, f"벨트 길이 {L:.1f} mm → {L / BAND_LOOP:.2f} 배"),
        ("벨트 ↔ Gb(36이): Gb 는 벨트보다 앞쪽 다른 줄", Z_PA[1] < Z_L[0], f"Gb z {Z_PA[0]:.1f}~{Z_PA[1]:.1f}, 벨트는 z {Z_L[0]:.1f} 뒤쪽에서만"),
        ("드럼 ↔ Gh 줄이 겹치지 않음", Z_R[1] < Z_GH[0], f"드럼 z ~{Z_R[1]:.1f}, Gh z {Z_GH[0]:.1f}~ (높이 차 {clear_drum_gh:.1f} mm)"),
        ("살 두께: 속 빈 축 관(둥근 구멍 둘레)", TUBE_R - P.PIN_D / 2 >= 2.0, f"{TUBE_R - P.PIN_D / 2:.2f} mm"),
        ("살 두께: 풀리 홈 바닥 ~ 구멍", R_GROOVE - P.PIN_D / 2 >= 2.0, f"{R_GROOVE - P.PIN_D / 2:.2f} mm"),
        ("살 두께: Gh 이뿌리 ~ 구멍", 18 - 1.25 - P.PIN_D / 2 >= 2.0, f"{18 - 1.25 - P.PIN_D / 2:.2f} mm"),
        ("지지대 없이 뽑힘: 받침·홈 벽 기울기", cone_ang <= 45.01 and oh <= 45, f"받침 {cone_ang:.1f}°, 홈 벽 45°"),
        ("두 빔 사이에 다 들어감", Z_HB[1] + 0.4 <= GAP, f"마지막 반 부시 {Z_HB[1]:.1f} ≤ {GAP} mm"),
        ("출력 축 Gb 이끝이 책상 위", YB - gb_tip >= -FT / 2 + 2, f"Gb 맨 아래 높이 {YB - gb_tip:.1f}(책상 −4)"),
    ]
