# 394 파슨스의 끝없는 랙 — 긴 고리(스타디움) 꼴 랙의 안쪽 둘레 전체에 이가 나 있고, 고정 축의 피니언이 그 안에서 돈다.
# 랙은 따로 안내가 없다: 피니언 축의 두 플랜지(큰 것은 랙 옆 홈 테의 안쪽 가장자리 = 피치선을, 작은 것은 가운데 섬의 가장자리를 구름)가
# 물림 깊이를 지키고, 랙의 막대(피스톤 막대)는 축(트러니언) 둘레로 기우는 실린더 속을 미끄러진다.
# 랙이 왕복하면(책: 요동 실린더 기관의 피스톤) 피니언은 같은 쪽으로 계속 돈다 — 크랭크 대신.
# 설계표: docs/mm507-sheets/394.md (피니언 12, 끝 반원 24 꼴, 곧은 변 7이, sin α = c_y / D). 여기서는 피니언을 상자 12이 기어(모듈 1)로,
# 끝 반원을 32 꼴(피치 반지름 16)로 크게 해 가운데 섬에 살이 남게 했다. 랙 이는 피니언을 피치선 안쪽으로 굴려 깎은 모양(창성).
#
# 틀 구멍(Studio 부품 자료 39790 으로 확인): 11×15 틀은 네 변 홀수 번만 틀 면에 수직(세운 틀에서는 앞뒤)으로 뚫린 구멍,
# 짝수 번은 옆 구멍(틀 면 안쪽 방향)이다. 그래서 15칸 빔은 세운 틀 짧은 변(왼변·오른변, 아래부터 1~11번)의 7번에 핀으로 단다.
# 빔 줄(z 0)은 그대로 두고 틀을 한 칸(8 mm) 내려 놓은 셈(틀 구멍 z −48 ~ 32). 움직이는 부품 자리는 그대로.
# 세운 틀은 앞(랙 쪽)이 무거워 앞으로 넘어지므로, 아랫변 2번·14번 옆 구멍(위아래로 뚫림)에 핀을 아래로 꽂아
# 7칸 빔 두 개를 앞뒤로 눕혀 발로 단다. 빔은 3칸 핀으로 틀에서 한 칸(8 mm) 띄워 달고, 그 틈에서 20이 기어 손잡이가 돈다
# (전에는 20이 기어가 틀 안쪽 빈 곳에 들어가 있었다 — 5칸 축 길이는 그대로).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as HOL      # H 는 끝 반원 반지름이라 다른 이름으로
import parts as P
from draw import *  # noqa: F401,F403

NO = 394
NAME = "파슨스의 끝없는 랙"

M = 1.0
ZP = 12
RP = ZP * M / 2                 # 6
NS = 7                          # 곧은 변 하나의 이 수
H = 16.0                        # 끝 반원 피치 반지름(이 16개씩)
L = NS * math.pi * M            # 곧은 변 21.99
NR = 2 * NS + 2 * int(H)        # 이 46개
PER = NR * math.pi * M
E = H - RP                      # 피니언 중심 길의 반높이 10
CLR = 0.15
RIM = 3.0
R_OUT = H + 1.25 * M + RIM      # 랙 바깥 20.25
RF_BIG = RP - 0.15              # 큰 플랜지(피치선을 구름)
RF_SMALL = 4.75                 # 작은 플랜지(섬을 구름)
R_ISL = E - RF_SMALL - 0.2      # 섬 반높이 5.05
DTR = 9 * STUD                  # 피니언 축 ~ 트러니언 72
GX = -4 * STUD                  # 피니언 축: 15칸 빔 4번 구멍(x −32)
TX = GX + DTR                   # 트러니언: 15칸 빔 13번 구멍(x 40)
T_TEETH, T_RAIL, T_ISL, T_COV = T, 4.0, 4.0, 2.4
DEPTH = T_TEETH + T_RAIL + T_ISL + T_COV      # 랙 두께 18.2
ROD_H = 3.0                     # 막대 반높이(폭 6)
ROD_X0, ROD_X1 = L / 2 + R_OUT - 1.0, 93.0    # 막대 로컬 x 범위
JAW_U = (-15.0, -2.0)           # 실린더 턱 범위(트러니언에서 축 방향)
JAW_GAP = ROD_H + 0.15
JAW_T = 3.0
TB = 8.4                        # 실린더 뒤판 두께(핀 끝이 들어감)
CORE = LineString([(-L / 2, 0), (L / 2, 0)])

# ── 조립 자리(단계 그림·겹침 검사용, 틀 좌표 mm): x 오른쪽, y 뒤(앞 = −y), z 위. 빔 줄 높이 z 0 ──
# 앞에서 본 그림(위 2D 모양)의 세로 = z. 뒤 → 앞: 틀(y 8~16) → 틈(y 0~8, 20이 기어) → 15칸 빔(y −8~0) → 부시 → 12이 기어·랙 이 층 → …
FRAME = HOL.Frame("frame11x15", at=(-56.0, 12.0, -48.0), i="+z", j="+x")   # 세운 11×15 틀(긴 변이 x, y 8~16), 구멍 축 y, 왼변 7번 = (−56, 12, 0)
BEAM_X = [-56.0 + STUD * k for k in range(15)]   # 15칸 빔 구멍 1~15번 (y −8~0, z 0)
FOOT_X = (-48.0, 48.0)          # 발 핀: 틀 아랫변 2번·14번(위아래로 뚫린 옆 구멍)
RIM_Z = -48.0 - 4.0             # 틀 아랫변 바깥 모서리 z −52
FOOT_Y = (-28.0, 20.0)          # 7칸 빔(발) 끝 구멍 y — 틀 가운데 면(y 12)의 핀이 앞에서 6번째 구멍, 앞으로 5칸
FOOT_Z = RIM_Z - 4.0            # 발 빔 가운데 높이 −56 (책상 −60)
DESK = RIM_Z - 8.0
PH = T                          # 핀 반 길이(실제 핀은 한 칸 두께만큼 들어감)
Y_G20 = (0.0, 8.0)              # 20이 기어(틀과 빔 사이 틈)
Y_BUSH = (-16.0, -8.0)
Y_G12 = (-24.0, -16.0)
Y_FL = -24.2                    # 큰 플랜지 뒷면 = 랙 테 층 뒷면(12이 기어 앞면과 0.2 틈)
AX5_Y = (8.0, -32.0)            # 5칸 축: 20이 기어 뒷면 ~ 작은 플랜지 앞(0.2 나옴)
Y_CYL = -8.0                    # 실린더 뒤판 뒷면(빔 앞면에 닿음)
Y_RACK_BACK = Y_CYL - TB        # 랙 이 층 뒷면 −16.4 (막대가 실린더 뒤판 앞을 지남)
S_SHOW = L + math.pi * H * 0.5  # 그림·검사 자세: 피니언이 오른쪽 끝 반원 가운데(기울기 0)


# ── 피치선(랙 로컬, 반시계) ─────────────────────────────
def path(s):
    s = s % PER
    a = math.pi * H
    if s < L:
        return (-L / 2 + s, -H), (0.0, -1.0), 0.0
    s -= L
    if s < a:
        t = -math.pi / 2 + s / H
        return (L / 2 + H * math.cos(t), H * math.sin(t)), (math.cos(t), math.sin(t)), t + math.pi / 2
    s -= a
    if s < L:
        return (L / 2 - s, H), (0.0, 1.0), math.pi
    s -= L
    t = math.pi / 2 + s / H
    return (-L / 2 + H * math.cos(t), H * math.sin(t)), (math.cos(t), math.sin(t)), t + math.pi / 2


def unwrap_psi(s):
    return path(s)[2] + 2 * math.pi * math.floor(s / PER)


def pose(s):
    """피니언 중심(랙 로컬)과 랙에 대한 피니언 각(도) — 피치선 안쪽을 구름"""
    (px, py), (nx, ny), _ = path(s)
    th = -s / RP + unwrap_psi(s)
    return (px - nx * RP, py - ny * RP), math.degrees(th)


@lru_cache(None)
def _pin_g(buf=0.0):
    g = CM.pinion(ZP)
    return g.buffer(buf, 16) if buf else g


def pinion_local(s, buf=0.0):
    (cx, cy), th = pose(s)
    return mv(rot(_pin_g(buf), th, 0, 0), cx, cy)


@lru_cache(None)
def sweep():
    n = int(PER / 0.2)
    return unary_union([pinion_local(PER * i / n, CLR) for i in range(n)])


@lru_cache(None)
def rod():
    return box(ROD_X0, -ROD_H, ROD_X1, ROD_H)


@lru_cache(None)
def outer():
    return CORE.buffer(R_OUT, 128)


@lru_cache(None)
def teeth_layer():
    ring = outer().difference(CORE.buffer(H - M, 128))
    return ring.difference(sweep()).union(rod()).buffer(0)


@lru_cache(None)
def rail_layer():
    return outer().difference(CORE.buffer(H, 128)).union(rod())


@lru_cache(None)
def island():
    return CORE.buffer(R_ISL, 64)


@lru_cache(None)
def cover_layer():
    """앞 덮개: 섬 + 테 + 이음 다리 둘(양 끝 가운데 선 위). 나머지는 비워 물림이 보이게"""
    bridges = [box(L / 2 + R_ISL - 1, -2.5, L / 2 + H + 1, 2.5), box(-L / 2 - H - 1, -2.5, -L / 2 - R_ISL + 1, 2.5)]
    return unary_union([rail_layer(), island()] + bridges)


def rack_make():
    """덮개를 바닥에 두고 → 섬 층 → 테 층 → 이 층을 쌓는다(앞이 바닥)"""
    z1 = T_COV
    z2 = z1 + T_ISL
    z3 = z2 + T_RAIL
    return CM.layers([(cover_layer(), 0, z1), (rail_layer().union(island()), z1 - 0.01, z2),
                      (rail_layer(), z2 - 0.01, z3), (teeth_layer(), z3 - 0.01, z3 + T_TEETH)])


def flange_make():
    """큰 플랜지(이 층 바로 앞) 위에 작은 플랜지, 십자 구멍"""
    big = Point(0, 0).buffer(RF_BIG, 96).difference(P.cross_hole())
    small = Point(0, 0).buffer(RF_SMALL, 96).difference(P.cross_hole())
    return CM.layers([(big, 0, 3.6), (small, 3.6 - 0.01, 7.6)])


@lru_cache(None)
def cyl_jaws():
    """실린더(로컬: 트러니언 원점, +x = 축 방향): 막대를 위아래에서 잡는 턱 둘"""
    a, b = JAW_U
    return unary_union([box(a, JAW_GAP, b, JAW_GAP + JAW_T), box(a, -JAW_GAP - JAW_T, b, -JAW_GAP)])


@lru_cache(None)
def cyl_back():
    a, _ = JAW_U
    g = unary_union([box(a, -JAW_GAP - JAW_T, 0, JAW_GAP + JAW_T), Point(0, 0).buffer(JAW_GAP + JAW_T, 64)])
    return g.difference(P.round_hole())


def cyl_make():
    return CM.layers([(cyl_back(), 0, TB), (cyl_jaws(), TB - 0.01, TB + DEPTH)])


PARTS = [
    dict(file="394-endless-rack.stl", label="끝없는 랙(안쪽 이·옆 홈 테·섬·막대)", count=1, make=rack_make, probe=[]),
    dict(file="394-flanges.stl", label="두 플랜지(피니언 축에)", count=1, make=flange_make, probe=None),
    dict(file="394-cylinder.stl", label="요동 실린더(턱 둘 + 트러니언 구멍)", count=1, make=cyl_make, probe=[(0, 0)]),
]


# ── 움직임: 피니언 축 G 고정, 랙 막대 축선이 늘 트러니언 T 를 지남 → sin α = c_y / D ──
def state(s):
    (cx, cy), th = pose(s)
    al = math.asin(cy / DTR)
    return cx, cy, al, th + math.degrees(al)


def rack_world(g, s):
    """랙 로컬 모양 → 세계(피니언 축 G 가 원점이 아니라 (GX, 0))"""
    cx, cy, al, _ = state(s)
    return mv(rot(mv(g, -cx, -cy), math.degrees(al), 0, 0), GX, 0)


def cyl_world(g, s):
    _, _, al, _ = state(s)
    return mv(rot(g, math.degrees(al), 0, 0), TX, 0)



# ── 조립 자리에 놓은 출력 부품(틀 좌표) ──
# 랙은 덮개(앞)를 바닥에 두고 뽑은 것을 이 층이 뒤로 가게 놓으므로, 앞에서 보면 위 2D 모양의 위아래가 뒤집혀 보인다
# (랙·실린더·플랜지 모두 위아래 대칭이라 움직임은 같다). 그래서 기울기도 −α 로 놓는다.
@lru_cache(None)
def _rack_m():
    return rack_make()


def rack_at(s=S_SHOW):
    cx, cy, al, _ = state(s)
    m = _rack_m().translate((-cx, -cy, 0)).rotate((0, 0, math.degrees(al))).translate((GX, 0, 0))
    return m.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], (0.0, Y_RACK_BACK - DEPTH, 0.0)))


def cylinder_at(s=S_SHOW):
    _, _, al, _ = state(s)
    m = cyl_make().rotate((0, 0, -math.degrees(al))).translate((TX, 0, 0))
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, Y_CYL, 0.0)))


def flanges_at():
    return flange_make().transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (GX, Y_FL, 0.0)))


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("15칸 빔 1번 3칸 핀", (BEAM_X[0], 4.0, 0.0), "y"), ("15칸 빔 15번 3칸 핀", (BEAM_X[14], 4.0, 0.0), "y"),
            ("발 핀 왼쪽", ("아랫변", 2), "z"), ("발 핀 오른쪽", ("아랫변", 14), "z")]


def _cyl(p, d, a, b, r, r_in=0.0):
    """축 방향 d('x'|'y'|'z'), 축이 점 p 를 지나고 축 위 구간 a~b, 반지름 r(r_in 이면 관)"""
    a, b = min(a, b), max(a, b)
    c = mf.Manifold.cylinder(b - a, r, r, 48).translate((0, 0, a))
    if r_in > 0:
        c = c - mf.Manifold.cylinder(b - a + 2, r_in, r_in, 32).translate((0, 0, a - 1))
    M = {"z": [[1, 0, 0], [0, 1, 0], [0, 0, 1]], "x": [[0, 0, 1], [1, 0, 0], [0, 1, 0]], "y": [[0, 1, 0], [0, 0, 1], [1, 0, 0]]}[d]
    q = list(p)
    q["xyz".index(d)] = 0.0
    return c.transform(CM.mat(M, q))


def _box(x0, y0, z0, x1, y1, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def frame_solid():
    """세운 11×15 틀(y 8~16) — 구멍은 Studio 자료 방향대로만 뚫는다"""
    m = _box(-60, 8, -52, 60, 16, 36) - _box(-52, 7, -44, 52, 17, 28)
    for i in range(FRAME.nx):
        for j in range(FRAME.ny):
            d = FRAME.dir(i, j)
            if d:
                c = FRAME.xyz(i, j)
                k = "xyz".index(d)
                m = m - _cyl(c, d, c[k] - 5, c[k] + 5, 2.45)
    return m


def beam_solid():
    m = _box(-59.6, -8, -3.6, 59.6, 0, 3.6)
    for x in BEAM_X:
        m = m - _cyl((x, 0, 0), "y", -9, 1, 2.45)
    return m


def foot_solid(x):
    m = _box(x - 3.6, FOOT_Y[0] - 3.6, DESK, x + 3.6, FOOT_Y[1] + 3.6, RIM_Z)
    for k in range(7):
        m = m - _cyl((x, FOOT_Y[0] + STUD * k, 0), "z", DESK - 1, RIM_Z + 1, 2.45)
    return m


@lru_cache(None)
def static_solids():
    out = [("틀", frame_solid()), ("15칸 빔", beam_solid())]
    out += [(f"빔 {n}번 3칸 핀", _cyl((BEAM_X[n - 1], 0, 0), "y", 4.0 - PH - 4.0, 4.0 + PH + 4.0, 2.4)) for n in (1, 15)]
    out += [(f"발 핀 x{x:.0f}", _cyl((x, 12.0, 0), "z", RIM_Z - PH, RIM_Z + PH, 2.4)) for x in FOOT_X]
    out += [(f"발 7칸 빔 x{x:.0f}", foot_solid(x)) for x in FOOT_X]
    out += [("트러니언 핀", _cyl((TX, 0, 0), "y", Y_CYL - PH, Y_CYL + PH, 2.4)),
            ("5칸 축", _cyl((GX, 0, 0), "y", *AX5_Y, 2.4)),
            ("20이 기어", _cyl((GX, 0, 0), "y", *Y_G20, 10.8, 2.45)), ("부시", _cyl((GX, 0, 0), "y", *Y_BUSH, 3.6, 2.45)),
            ("12이 기어", _cyl((GX, 0, 0), "y", *Y_G12, 6.8, 2.45)), ("두 플랜지", flanges_at())]
    return out


ALLOWED = {("5칸 축", "두 플랜지"), ("12이 기어", "끝없는 랙")}   # 십자 구멍 / 이 물림(2D 검사로 따로 봄)


def overlaps(poses=(S_SHOW, L / 2, L + math.pi * H + L / 2)):
    """멈춘 부품끼리 한 번, 랙·실린더는 세 자세(오른쪽 끝 반원 가운데, 아래 변 가운데, 위 변 가운데)마다 모든 부품과"""
    st = static_solids()
    bad, worst, n = [], 0.0, 0

    def one(a, ma, b, mb, tag=""):
        nonlocal worst, n
        if (a, b) in ALLOWED or (b, a) in ALLOWED:
            return
        v = (ma ^ mb).volume()
        n += 1
        worst = max(worst, v)
        if v > 0.05:
            bad.append(f"{a}↔{b}{tag} {v:.2f}")
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            one(*st[i], *st[j])
    for k, s in enumerate(poses):
        mv_ = [("끝없는 랙", rack_at(s)), ("요동 실린더", cylinder_at(s))]
        one(*mv_[0], *mv_[1], f"(자세 {k + 1})")
        for m_ in mv_:
            for q in st:
                one(*m_, *q, f"(자세 {k + 1})")
    return bad, worst, n


GUIDE = dict(
    principle="랙의 안쪽 둘레 전체에 이가 있어서, 피니언이 아래 변을 물 때와 위 변을 물 때 랙이 서로 반대로 움직여요. 그래서 랙(피스톤)이 왔다 갔다 하면 "
              "피니언은 한쪽으로만 계속 돌아요(크랭크 대신). 끝 반원을 지날 때 랙이 조금 오르내리는데, 막대가 끼인 실린더가 축(트러니언) 둘레로 기울어 따라가요. "
              "피니언 축의 큰 플랜지와 작은 플랜지가 랙의 테와 섬을 굴러 물림 깊이를 지켜요.",
    lego=[("frame11x15", 1, "뒤판(눕혀 세움)"), ("beam15", 1, "가로 빔"), ("pin", 3, "트러니언·발 2개"), ("pin3", 2, "빔 ↔ 틀(한 칸 띄움)"), ("beam7", 2, "발(틀 밑에 앞뒤로)"), ("axle5", 1, "피니언 축"),
          ("bush", 1), ("gear12", 1, "피니언"), ("gear20", 1, "손잡이")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 아래로 가게 세워요. 아랫변(왼쪽부터 1~15번) 2번·14번은 위아래로 뚫린 옆 구멍이에요. 여기에 핀(검정)을 아래에서 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 핀에 끼워 발로 써요(앞쪽으로 더 길게). "
        "틀 왼변·오른변 7번 구멍(아래부터 센 번호, 앞뒤로 뚫린 구멍)에 3칸 핀(파랑)을 꽂아 두 칸이 앞으로 나오게 하고, 15칸 빔(검정)의 1번·15번 구멍을 그 끝에 끼워 틀 앞에 한 칸 띄워 달아요. 빔 구멍은 왼쪽부터 1~15번이에요.",
        "핀(검정)을 빔 13번 구멍에 뒤에서 꽂아 앞으로 나오게 하고, 실린더 뒤판의 둥근 구멍을 끼워요(턱이 앞, 왼쪽을 봄). 실린더는 이 핀 둘레로 기울 수 있어요.",
        "5칸 축(연회색)을 뒤에서 20이 기어(손잡이, 틀과 빔 사이 틈) → 빔 4번 구멍 → 부시 → 12이 기어(검정, 피니언) → 두 플랜지(큰 쪽이 기어 쪽)로 꽂아요. 축 앞 끝이 작은 플랜지 앞면과 맞게 해요.",
        "랙을 이 층이 뒤(빔 쪽)를 보게 들고, 피니언·플랜지가 랙 안에 들어가게 씌우면서 막대를 실린더의 두 턱 사이에 끼워요. 큰 플랜지는 테 안쪽 가장자리, 작은 플랜지는 섬 가장자리에 닿아요.",
        "뒤의 손잡이를 고르게 돌려 랙이 왕복하고 실린더가 기우는 것을 봐요. 막대를 손으로 밀고 당겨도 피니언이 한쪽으로 도는지 봐요(끝에서는 손잡이로 넘겨 줘요).",
    ],
    ask=["피니언이 아래 변을 물 때와 위 변을 물 때 랙은 각각 어느 쪽으로 가나요? 피니언은 어느 쪽으로 도나요?",
         "막대를 밀고 당겨서 돌릴 때, 랙이 끝까지 가면 왜 손잡이로 넘겨 줘야 할까요? 책의 기관에서는 무엇이 넘겨 줄까요?"],
    note="랙은 덮개(앞면)를 바닥에 두고 → 섬 층 → 테 층 → 이 층 차례로 뽑아요(이끝이 1 mm 쯤 처져 나오는 곳이 있어 0.2 mm 층이 좋아요). "
         "플랜지는 큰 쪽을 바닥에, 실린더는 뒤판을 바닥에 두고 턱이 위로 서게 뽑아요. 지지대는 필요 없어요.",
    common=[],
    simplify=["피니언은 상자의 12이 기어예요. 끝 반원을 32 꼴(피치 반지름 16)로 책 설계(24 꼴)보다 크게 해 작은 플랜지가 구르는 가운데 섬에 살이 남게 했어요.",
              "책의 요동 실린더는 증기로 피스톤을 밀어요. 여기서는 실린더 대신 막대를 위아래에서 잡는 턱 둘을 트러니언 핀 둘레로 기울게 했어요(증기·피스톤 없음).",
              "책의 옆 홈은 그림으로 모양이 정해지지 않아요. 여기서는 큰 플랜지가 구르는 테(안쪽 가장자리 = 피치선)와 작은 플랜지가 구르는 섬을 랙 앞쪽 두 층에 두었어요. "
              "앞 덮개는 섬을 붙들 다리 둘만 남기고 비워 물림이 보이게 했어요.",
              "책에서는 플라이휠이 랙 끝에서 피니언을 넘겨 줘요. 여기서는 피니언 축 뒤의 20이 기어 손잡이로 돌려요."],
)


# ── 그림 ─────────────────────────────────────────────
def _scene(f, s, title):
    cx, cy, al, thw = state(s)
    fr, bot, left, right, top = frame(15, 11, -56, -48)
    f.lego(fr, "frame11x15", 0.3, 0.9, dash="4 2")
    g, pts = beam(15, -56, 0)
    f.lego(g, "beam15", 0.4, 0.9, dash="4 2")
    for x in FOOT_X:
        f.lego(box(x - 3.6, DESK, x + 3.6, RIM_Z), "beam7", 0.4, 0.9, dash="4 2")
    f.printed(cyl_world(cyl_back(), s), 0.5, "hp2")
    f.pin(TX, 0)
    f.printed(rack_world(teeth_layer(), s), 0.95)
    f.lego(mv(rot(CM.pinion(ZP).difference(P.cross_hole(0, 0, 4.8, 1.8)), thw, 0, 0), GX, 0), "gear12", 1.0, 0.8)
    f.printed(rack_world(island(), s), 0.7, "hp2")
    f.printed(mv(Point(0, 0).buffer(RF_SMALL, 64), GX, 0), 0.9, "hp2")
    f.printed(cyl_world(cyl_jaws(), s), 0.9)
    f.axle(GX, 0, thw, key="axle5")
    f.arc_arrow(GX, 0, 9, 120, 40)
    Xp, _ = f.xy(0, 0)
    f.text(Xp, f.oy + f.s * 67, title, "t", px=True)     # 틀 아랫변(−51.6)·발 밑에


def draw():
    out = []
    f = Fig(880, 600)
    f.text(20, 32, "394 끝없는 랙(한 조각) + 두 플랜지 + 요동 실린더 — 1개씩 뽑기", "h", "start", px=True)
    f.at(250, 210, 3.4)
    f.printed(rail_layer(), 0.45, "hp2")
    f.printed(teeth_layer(), 0.95)
    f.printed(island(), 0.6, "hp2")
    f.polyline([path(PER * i / 400)[0] for i in range(400)], C["red"], 0.8, dash="3 3", close=True)
    f.label(-L / 2 - H * 0.7, H * 0.7, -30, 30, "안쪽 이(46개, 모듈 1)", "start")
    f.label(5, 0, 30, -14, f"가운데 섬(반높이 {R_ISL:.2f})", "start")
    f.label(60, ROD_H, 60, 16, f"막대(피스톤 막대) 폭 {2 * ROD_H:.0f}", "middle")
    f.text(10, -R_OUT - 12, "뒤에서 본 이 층(진하게) · 테 층(옅게) · 섬. 빨간 점선 = 피치선", "s")
    f.at(250, 410, 3.4)
    f.printed(cover_layer(), 0.9)
    f.text(0, -R_OUT - 7, f"앞 덮개(바닥에 두고 뽑음): 섬·테를 잇는 다리 둘. 랙 두께 {DEPTH:.1f} = {T_TEETH} + {T_RAIL} + {T_ISL} + {T_COV}", "s")
    f.at(720, 160, 5.0)
    f.printed(Point(0, 0).buffer(RF_BIG, 64).difference(P.cross_hole()), 0.6, "hp2")
    f.printed(Point(0, 0).buffer(RF_SMALL, 64).difference(P.cross_hole()))
    f.text(0, -RF_BIG - 5, f"플랜지 큰 {RF_BIG:.2f} / 작은 {RF_SMALL}", "s")
    f.at(720, 330, 3.0)
    f.printed(cyl_back(), 0.5, "hp2")
    f.printed(cyl_jaws())
    round_mark(f, 0, 0)
    f.text(-6, -16, "실린더: 뒤판 + 턱 둘", "s")
    f.label(0, 0, 8, 16, "트러니언 구멍", "start")
    notes(f, 520, [
        "피니언 중심은 랙에 대해 피치선 안쪽 6 mm 길(반높이 10)을 돌아요. 큰 플랜지는 테 안쪽(피치선)에, 작은 플랜지는 섬 가장자리에 닿아 물림 깊이를 지켜요.",
        "실린더 턱은 랙 두께(18.2)만큼 높아 막대 전체를 잡아요. 막대는 트러니언 위를 지나가요(트러니언 핀은 뒤판에만 들어감).",
    ])
    out.append(f.save("394-parts.svg", "394 파슨스의 끝없는 랙 부품 그림"))

    f = Fig(880, 860)
    f.text(20, 32, "394 조립 — 앞에서 본 모습(덮개·테 층은 그리지 않음, 섬은 옅게)", "h", "start", px=True)
    f.at(330, 190, 2.6)
    _scene(f, L / 2, "피니언(시계)이 아래 변을 묾: 랙이 왼쪽으로")
    f.label(GX, 0, GX - 26, -34, "피니언 축: 빔 4번", "end")
    f.label(TX, 0, TX + 26, -34, "트러니언: 빔 13번", "start")
    f.at(330, 475, 2.6)
    _scene(f, L + math.pi * H * 0.5, "끝 반원을 지남: 랙이 기울며 되돌아옴")
    y = notes(f, 670, [
        "층(뒤 → 앞): 11×15 틀(발: 7칸 빔 둘) → 틈(20이 기어 손잡이) → 15칸 빔(틀 왼변·오른변 7번에 3칸 핀, 한 칸 띄움) → 부시·실린더 뒤판",
        "  → 랙 이 층·12이 기어·실린더 턱 → 테 층·큰 플랜지 → 섬 층·작은 플랜지 → 덮개.",
        f"피니언이 랙을 한 바퀴 돌 때(피니언 {(NR - ZP) / ZP:.2f}바퀴) 랙이 한 번 왕복하고 실린더가 ±{math.degrees(math.asin(E / DTR)):.1f}° 기울어요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "끝없는 랙", "1개", teeth_layer()), ("print", "두 플랜지", "1개", Point(0, 0).buffer(RF_BIG)), ("print", "요동 실린더", "1개", cyl_back())])
    out.append(f.save("394-assembly.svg", "394 파슨스의 끝없는 랙 조립 그림"))
    return out


def check():
    tl = teeth_layer()
    n = 1200
    ov, gmin = 0.0, 9e9
    for i in range(n):
        s = PER * (i + 0.37) / n
        pg = pinion_local(s)
        ov = max(ov, pg.intersection(tl).area)
        gmin = min(gmin, pg.distance(tl))
    def looseness(s):
        (cx, cy), th = pose(s)
        free = [d for d in np.arange(-8, 8.01, 0.25) if mv(rot(_pin_g(), th + d, 0, 0), cx, cy).intersection(tl).area <= 1e-6]
        return max(free) - min(free) if free else -1
    loose = [looseness(PER * (i + 0.5) / 60) for i in range(60)]
    joints = [looseness(sj + ds) for sj in (L, L + math.pi * H, 2 * L + math.pi * H, PER) for ds in (-1.5, -0.5, 0.5, 1.5)]
    teeth = len(polys(tl.intersection(CORE.buffer(H - 0.2, 128))))
    # 플랜지 틈: 랙 로컬에서 피니언 중심 길 → 테 안쪽 / 섬 가장자리
    cen = [pose(PER * i / 300)[0] for i in range(300)]
    edge_r = CORE.buffer(H, 128).exterior
    big_gap = [edge_r.distance(Point(c)) - RF_BIG for c in cen]
    small_gap = [island().exterior.distance(Point(c)) - RF_SMALL for c in cen]
    # 기울기, 랙 왕복(막대 축 방향 자리), 피니언 바퀴 수
    sts = [state(PER * i / 720) for i in range(721)]
    als = [math.degrees(a) for _, _, a, _ in sts]
    us = [ROD_X1 - cx - DTR * math.cos(a) for cx, _, a, _ in sts]
    turns = (state(0)[3] - state(PER - 1e-9)[3]) / 360
    # 랙 몸통·막대 ↔ 실린더 턱(같은 층), 막대가 늘 턱 사이에
    ovj, rod_in = 0.0, True
    body = outer().union(rod())
    for i in range(0, 720, 6):
        s = PER * i / 720
        R = rack_world(outer(), s)
        J = cyl_world(cyl_jaws(), s)
        ovj = max(ovj, R.intersection(J).area)
        cx, cy, a, _ = sts[i]
        u0 = ROD_X0 - cx - DTR * math.cos(a)
        u1 = ROD_X1 - cx - DTR * math.cos(a)
        rod_in &= u0 < JAW_U[0] - 1 and u1 > JAW_U[1] + 0.5
    rod_ov = max(rack_world(rod(), PER * i / 720).intersection(cyl_world(cyl_jaws(), PER * i / 720)).area for i in range(0, 720, 24))
    thin_t = thin_area(tl.difference(CORE.buffer(H + 1.25 * M + 0.3, 128)))
    bad_ov, worst_ov, nov = overlaps()
    return [
        FRAME.check_row(inserts()),     # 틀 면에 수직으로 꽂는 핀은 그 방향 구멍에만(holes.py)
        ("레고·출력 부품끼리 겹치지 않음(랙 세 자세)", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("5칸 축: 20이 기어 + 빔 + 부시 + 12이 기어 + 두 플랜지", abs(AX5_Y[0] - AX5_Y[1]) <= 5 * STUD and AX5_Y[1] <= Y_FL - 7.6,
         f"축 y {AX5_Y[0]:.0f} ~ {AX5_Y[1]:.0f}, 작은 플랜지 앞면 {Y_FL - 7.6:.1f} (축이 {Y_FL - 7.6 - AX5_Y[1]:.1f} mm 나옴)"),
        ("20이 기어: 틀과 빔 사이 틈에서 돌고 3칸 핀·틀 테에 안 닿음", (GX - 10.8) - (BEAM_X[0] + 2.4) >= 2 and 10.8 < 44 - 2 and Y_G20 == (0.0, 8.0),
         f"기어 x {GX - 10.8:.1f}~{GX + 10.8:.1f}, z ±10.8 / 3칸 핀 x {BEAM_X[0] + 2.4:.1f}까지, 틀 테 안쪽 z −44·28"),
        ("랙 이 층 뒷면 = 실린더 뒤판 앞면(막대가 뒤판 앞을 지남)", abs(Y_RACK_BACK - (Y_CYL - TB)) < 1e-9 and Y_RACK_BACK - T_TEETH < Y_G12[0] + 0.5,
         f"랙 이 층 y {Y_RACK_BACK - T_TEETH:.1f} ~ {Y_RACK_BACK:.1f}, 12이 기어 y {Y_G12[0]:.0f} ~ {Y_G12[1]:.0f} (겹친 두께 {min(Y_RACK_BACK, Y_G12[1]) - max(Y_RACK_BACK - T_TEETH, Y_G12[0]):.1f})"),
        ("발: 7칸 빔 둘이 틀 앞뒤로 받침, 맨 아래 부품 ~ 책상", FOOT_Y[0] - 3.6 <= -30 and E + R_OUT < -DESK - 20,
         f"발 y {FOOT_Y[0] - 3.6:.1f} ~ {FOOT_Y[1] + 3.6:.1f}(랙 앞면 {Y_RACK_BACK - DEPTH:.1f}), 랙 아래 끝 z {-(E + R_OUT):.1f} / 책상 {DESK:.0f}"),
        ("한 바퀴(1200 자세) 피니언 ↔ 랙 겹침 없음", ov < 1e-4, f"겹친 넓이 최대 {ov:.5f} mm², 가장 가까운 거리 {gmin:.2f} mm"),
        ("늘 물려 있음(헐거움)", min(loose) >= 0 and max(loose) < 8, f"피니언 헐거움 {min(loose):.1f}~{max(loose):.1f}°"),
        ("랙 끝(곧은 변 ↔ 반원)을 넘어갈 때 걸림 없음", min(joints) >= 0 and max(joints) < 8, f"이음 네 곳 ±1.5 mm 에서 헐거움 {min(joints):.1f}~{max(joints):.1f}°"),
        ("랙 이 수", teeth == NR, f"{teeth}개 (둘레 {PER:.1f} = {NR} × π)"),
        ("큰 플랜지 ↔ 테 / 작은 플랜지 ↔ 섬 틈(늘 같음)", 0.05 < min(big_gap) and max(big_gap) < 0.3 and 0.05 < min(small_gap) and max(small_gap) < 0.3,
         f"{min(big_gap):.2f}~{max(big_gap):.2f} / {min(small_gap):.2f}~{max(small_gap):.2f} mm"),
        ("실린더 기울기(sin α = c_y / D)", abs(max(als) - math.degrees(math.asin(E / DTR))) < 0.05, f"{min(als):.2f}° ~ {max(als):.2f}°"),
        ("막대 왕복(실린더 축 방향)", 40 < max(us) - min(us) < 46, f"{max(us) - min(us):.2f} mm"),
        ("랙 한 바퀴에 피니언 바퀴 수", abs(turns - (NR - ZP) / ZP) < 0.01, f"{turns:.3f} 바퀴 = ({NR} − {ZP}) / {ZP}"),
        ("랙 몸통 ↔ 실린더 턱 / 막대 ↔ 턱 겹침 없음, 막대는 늘 턱 사이", ovj < 1e-6 and rod_ov < 1e-6 and rod_in, f"{ovj:.5f} / {rod_ov:.5f} mm², 늘 사이: {rod_in}"),
        ("살 두께: 섬 폭 / 랙 테(이 빼고)", 2 * R_ISL >= 4 and thin_t < 0.5, f"섬 {2 * R_ISL:.1f} mm, 테 얇은 곳 {thin_t:.2f} mm²"),
    ]
