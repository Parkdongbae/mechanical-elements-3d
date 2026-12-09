# 219 편심 크라운 기어 — 축에서 치우친 크라운(이가 윗면에 선 접시)이 긴 피니언과 물린다.
# 물린 곳이 축에서 멀면 피니언이 빠르고 가까우면 느리다(크라운은 고르게 돌아도).
# 설계표: docs/mm507-sheets/219.md (ρ(θ) = e·cosθ + √(Rc² − e²·sin²θ), 피니언 각 = (N/Np)·(θ − α))
# 책상에 눕혀 위에서 본다. 크라운 이는 둥근 기둥(핀 이) — 치우쳐 돌아 이가 피니언에 비스듬히(최대 24°) 닿아도 걸리지 않게.
#
# 틀 구멍(Studio 부품 자료 39790 으로 확인): 눕힌 11×15 틀은 네 변 홀수 번만 위아래로 뚫린 구멍, 짝수 번은 옆 구멍이다.
# 그래서 15칸 빔은 틀 짧은 변(왼변·오른변, 앞쪽부터 1~11번)의 7번(홀수, 위아래 구멍)에 핀으로 꽂는다.
# 빔 줄(y 0)은 그대로 두고 틀을 앞으로 한 칸(8 mm) 옮겨 놓은 셈(틀 y −48 ~ 32) — 움직이는 부품 자리는 그대로.
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 219
NAME = "편심 크라운 기어"

M = 2.0                 # 모듈
N, NP = 30, 10          # 크라운 이(기둥) 수, 피니언 이 수
RC = N * M / 2          # 크라운 기둥 원 반지름 30
E = 12.0                # 크라운 가운데 C 가 축 S 에서 치우친 거리
RP = NP * M / 2         # 피니언 피치 반지름 10
S_TH = math.pi * M / 2 - 0.8   # 피니언 이 두께(가늘게: 비스듬히 물려도 끼지 않게)
PIN_D, PIN_H = 2.2, 3.3        # 크라운 기둥 지름·높이
ZA = RP + M + 0.8       # 크라운 윗면 ~ 피니언 축 12.8 (피니언 이끝 ↔ 윗면 0.8)
DISC_T = 4.0
R_DISC = RC + PIN_D / 2 + 2.4  # 33.5
BOSS_R, BOSS_H = 6.5, 8.0      # 축 자리(S) 둘레 굵은 기둥
X0, X1 = 14.0, 46.0            # 피니언이 있는 곳(축 S 에서 잰 거리)
# 높이(z, 책상 0): 틀 0~7.8, 빔 7.8~15.6, 부시·반 부시, 크라운 바닥 27.6, 윗면 31.6
Z_DISC = 27.6
Z_FACE = Z_DISC + DISC_T
Z_AX = Z_FACE + ZA             # 피니언 축 높이 44.4
BR_PINS = (48.0, 56.0)         # 받침 핀 구멍 = 15칸 빔 14번·15번 구멍
BR_EARS = ((48.5, 52.5), (56.5, 60.5))
BR_Z0 = 15.6                   # 받침 바닥(빔 윗면)
EAR_W = 6.0

# ── 조립 자리(단계 그림·겹침 검사용): 레고 실제 두께로, 틀 윗면 z 0(밑면 −8 = 책상), 빔 z 0~8 ──
# 위 높이(책상 0, 칸 7.8)는 출력 부품 치수를 정하려고 쓴 것. 빔 윗면 15.6 → 8 이 되게 DZ −7.6 만큼 내려 놓는다.
FRAME = H.Frame("frame11x15", at=(56.0, -48.0, -4.0), i="+y", j="-x")   # 눕힌 11×15 틀, 긴 변이 x, 왼변 7번 = (−56, 0)
FR_T = 8.0
DZ = 8.0 - BR_Z0               # −7.6
BEAM_X = [-56.0 + STUD * k for k in range(15)]   # 15칸 빔 구멍 1~15번 (y 0, z 0~8)
DESK = -FR_T                   # 책상 z −8
AX6 = (0.0, 6 * STUD)          # 6칸 축: 아래 끝 = 빔 밑면(틀 안쪽 빈 곳 위), 위 끝 48 — 12이 기어 위로 8 mm 나옴
Z_BUSH = (8.0, 16.0)
Z_HB = (16.0, 20.0)            # 반 부시, 그 위에 크라운 바닥(Z_DISC + DZ = 20)
Z_G12 = (Z_DISC + DZ + DISC_T + BOSS_H, Z_DISC + DZ + DISC_T + BOSS_H + 8.0)   # 12이 기어 32 ~ 40 (굵은 기둥 위)
ZP = Z_AX + DZ                 # 피니언 축 높이 36.8
AX7 = (X0, X0 + 7 * STUD)      # 7칸 축 x 14 ~ 70
FLAG_X = AX7[1] - 4.0          # 2칸 빔(깃발) 십자 구멍 x 66 (두께 62~70)


# ── 크라운 ─────────────────────────────────────────────
def crown_disc():
    """크라운 로컬(가운데 C 가 원점, 축 자리 S 는 (−E, 0))"""
    return Point(0, 0).buffer(R_DISC, 180).difference(P.cross_hole(-E, 0)).difference(Point(0, 0).buffer(1.5, 24))


def crown_pins():
    return unary_union([Point(RC * math.cos(2 * math.pi * j / N), RC * math.sin(2 * math.pi * j / N)).buffer(PIN_D / 2, 24)
                        for j in range(N)])


def crown_boss():
    return Point(-E, 0).buffer(BOSS_R, 64).difference(P.cross_hole(-E, 0))


def _crown_make():
    return CM.layers([(crown_disc(), 0, DISC_T)]) + CM.layers([(crown_pins(), DISC_T - 0.01, DISC_T + PIN_H)]) + \
        CM.layers([(crown_boss(), DISC_T - 0.01, DISC_T + BOSS_H)])


def crown_top(theta):
    """위에서 본 크라운(S 가 원점, 크라운이 θ 도 돌았을 때)"""
    g = unary_union([crown_disc(), crown_pins(), crown_boss()])
    return rot(mv(g, E, 0), theta)


# ── 피니언 ─────────────────────────────────────────────
@lru_cache(None)
def pinion_prof():
    return CM.involute_gear(NP, M, s=S_TH)


def _pinion_make():
    return CM.layers([(pinion_prof().difference(P.cross_hole()), 0, X1 - X0)])


# ── 피니언 받침 ─────────────────────────────────────────
def bracket_base():
    return box(43.0, -EAR_W, 61.0, EAR_W).difference(unary_union([P.round_hole(x, 0) for x in BR_PINS]))


def _teardrop(cy, cz, r):
    s = r / math.sqrt(2)
    return unary_union([Point(cy, cz).buffer(r, 48), Polygon([(cy - s, cz + s), (cy, cz + r * math.sqrt(2)), (cy + s, cz + s), (cy, cz)])])


AX_LOCAL = Z_AX - BR_Z0        # 받침 바닥에서 축 구멍까지 28.8
EAR_TOP = AX_LOCAL + P.PIN_D / 2 * math.sqrt(2) + 2.0


def ear_profile():
    """귀 옆모습(가로 y, 세로 z) — 축 구멍은 물방울 꼴(위가 45° 지붕)"""
    return box(-EAR_W, T, EAR_W, EAR_TOP).difference(_teardrop(0, AX_LOCAL, P.PIN_D / 2))


def _bracket_make():
    base = CM.layers([(bracket_base(), 0, T)])
    pr = CM.cross_section(ear_profile())
    Mx = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]
    out = base
    for xa, xb in BR_EARS:
        out = out + pr.extrude(xb - xa).transform(CM.mat(Mx, (xa, 0, 0)))
    return out


PARTS = [
    dict(file="219-crown.stl", label="편심 크라운(기둥 이 30개)", count=1, make=_crown_make, probe=[(-E, 0)]),
    dict(file="219-long-pinion.stl", label="긴 피니언(이 10개, 길이 32)", count=1, make=_pinion_make, probe=None),
    dict(file="219-pinion-stand.stl", label="피니언 받침", count=1, make=_bracket_make, probe=[(48.0, 0), (56.0, 0)]),
]


# ── 조립 자리에 놓은 출력 부품(틀 좌표, 겹침 검사와 단계 그림이 같이 씀) ──
def pinion_phase(theta=0.0):
    """크라운 θ 에서 이 세기로 정한 피니언 각(도)"""
    rho, b = mesh(theta)
    return -math.degrees(b) * N / NP


def crown_at(theta=0.0):
    """크라운: 축 자리 S = 빔 8번 (0, 0), 가운데 C 가 θ 쪽으로 12 mm, 바닥 z 20"""
    return _crown_make().translate((E, 0.0, Z_DISC + DZ)).rotate((0, 0, theta))


def pinion_at(theta=0.0):
    """긴 피니언: 축이 x 방향(높이 36.8), x 14 ~ 46. 단면 (y, z) 에서 이 세기 각만큼 돌림"""
    m = _pinion_make().rotate((0, 0, pinion_phase(theta)))
    return m.transform(CM.mat([[0, 0, 1], [1, 0, 0], [0, 1, 0]], (X0, 0.0, ZP)))


def bracket_at():
    """피니언 받침: 바닥판이 빔 윗면(z 8), 구멍이 빔 14·15번"""
    return _bracket_make().translate((0.0, 0.0, BR_Z0 + DZ))


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("15칸 빔 1번 핀", (BEAM_X[0], 0.0), "z"), ("15칸 빔 15번 3칸 핀", (BEAM_X[14], 0.0), "z")]


# ── 상자 부품을 단순한 입체로(겹침 검사용) ──
def _cyl(p, d, a, b, r, r_in=0.0):
    """축 방향 d('x'|'y'|'z'), 축이 점 p 를 지나고 축 위 구간 a~b, 반지름 r(r_in 이면 관)"""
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
    """눕힌 11×15 틀(z −8 ~ 0) — 구멍은 Studio 자료 방향대로만 뚫는다"""
    a, b = FRAME.xyz(0, 0), FRAME.xyz(FRAME.nx - 1, FRAME.ny - 1)
    x0, x1 = sorted((a[0], b[0]))
    y0, y1 = sorted((a[1], b[1]))
    m = _box(x0 - 4, y0 - 4, -FR_T, x1 + 4, y1 + 4, 0.0) - _box(x0 + 4, y0 + 4, -FR_T - 1, x1 - 4, y1 - 4, 1.0)
    for i in range(FRAME.nx):
        for j in range(FRAME.ny):
            d = FRAME.dir(i, j)
            if d:
                c = FRAME.xyz(i, j)
                k = "xyz".index(d)
                m = m - _cyl(c, d, c[k] - 5, c[k] + 5, 2.45)
    return m


def beam_solid():
    m = _box(-59.6, -3.6, 0.0, 59.6, 3.6, 8.0)
    for x in BEAM_X:
        m = m - _cyl((x, 0, 0), "z", -1, 9, 2.45)
    return m


def flag_solid():
    """2칸 빔 깃발: 십자 구멍이 7칸 축 끝, 둥근 구멍이 위(8 mm), 두께 x 62 ~ 70"""
    m = _box(FLAG_X - 4, -3.6, ZP - 3.6, FLAG_X + 4, 3.6, ZP + 8 + 3.6)
    return m - _cyl((0, 0, ZP + 8), "x", FLAG_X - 5, FLAG_X + 5, 2.45)


@lru_cache(None)
def solids():
    out = [("틀", frame_solid()), ("15칸 빔", beam_solid()),
           ("빔 1번 핀", _cyl((BEAM_X[0], 0, 0), "z", -PH, PH, 2.4)),
           ("빔 15번 3칸 핀", _cyl((BEAM_X[14], 0, 0), "z", 4.0 - PH - 4.0, 4.0 + PH + 4.0, 2.4)),
           ("빔 14번 핀", _cyl((BEAM_X[13], 0, 0), "z", 8.0 - PH, 8.0 + PH, 2.4)),
           ("6칸 축", _cyl((0, 0, 0), "z", *AX6, 2.4)),
           ("부시", _cyl((0, 0, 0), "z", *Z_BUSH, 3.6, 2.45)), ("반 부시", _cyl((0, 0, 0), "z", *Z_HB, 3.6, 2.45)),
           ("12이 기어", _cyl((0, 0, 0), "z", *Z_G12, 6.8, 2.45)),
           ("7칸 축", _cyl((0, 0, ZP), "x", *AX7, 2.4)), ("2칸 빔", flag_solid()),
           ("크라운", crown_at(0.0)), ("긴 피니언", pinion_at(0.0)), ("피니언 받침", bracket_at())]
    return out


PH = T     # 핀 반 길이: 실제 핀은 한 칸 두께(7.8)만큼 들어감(그림 자료는 8) — 받침 바닥판(7.8) 위 귀 밑면에 닿지 않음
ALLOWED = {("6칸 축", "크라운"), ("7칸 축", "긴 피니언"), ("7칸 축", "2칸 빔")}   # 축이 제 십자 구멍에 들어간 것


def overlaps():
    sol = solids()
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v = (ma ^ mb).volume()
            worst = max(worst, v)
            if v > 0.05:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, len(sol)

GUIDE = dict(
    principle="크라운의 십자 구멍(축 자리)이 크라운 가운데에서 12 mm 치우쳐 있어요. 크라운을 고르게 돌리면, 긴 피니언과 물리는 곳이 축에서 멀어졌다 가까워졌다 해요. "
              "멀 때는 피니언이 빨리, 가까울 때는 느리게 돌아요(빠르기가 약 2.3 배 달라져요).",
    lego=[("frame11x15", 1, "바닥"), ("beam15", 1, "가로 받침"), ("pin", 2), ("pin3", 1), ("axle6", 1, "크라운 축"), ("axle7", 1, "피니언 축"),
          ("bush", 1), ("half_bush", 1), ("gear12", 1, "손잡이"), ("beam2", 1, "피니언 깃발")],
    steps=[
        "11×15 틀(하늘색)을 책상에 눕혀요(긴 변이 가로). 짧은 변(왼변·오른변) 구멍은 앞쪽부터 1~11번이고, 홀수 번만 위아래로 뚫려 있어요. "
        "15칸 빔(검정)을 틀 위에 가로로 얹어, 1번 구멍은 틀 왼변 7번 구멍에 핀(검정)으로, 15번 구멍은 오른변 7번 구멍에 3칸 핀(파랑)으로 꽂아요(3칸 핀은 위로 8 mm 남겨요).",
        "빔 14번 구멍에 핀(검정)을 꽂아 위로 반 나오게 하고, 피니언 받침의 구멍 두 개를 14번 핀과 15번의 3칸 핀에 눌러 끼워요. 받침의 귀 두 개가 오른쪽에 서요.",
        "6칸 축(빨강)을 빔 8번 구멍에 꽂아 아래 끝을 빔 밑면에 맞추고, 부시(연회색) → 반 부시(노랑) → 크라운(기둥 이가 위, 굵은 기둥이 축 자리) → 12이 기어(검정) 손잡이 차례로 끼워요.",
        "7칸 축(노랑)을 받침 귀 두 구멍에 오른쪽에서 꿰고, 왼쪽 끝에 긴 피니언을 끼워 크라운 기둥 이 위에 얹어요. 오른쪽 끝에는 2칸 빔(하늘색)의 십자 구멍을 끼워 깃발로 써요.",
        "손잡이를 고르게 돌리며 깃발을 봐요. 물린 곳(피니언 아래)이 오른쪽 끝으로 갈 때 깃발이 빨라지고, 왼쪽(축 가까이)으로 올 때 느려져요.",
    ],
    ask=["크라운이 한 바퀴 돌 때 피니언은 몇 바퀴 돌까요? 빠르기가 고르지 않아도 바퀴 수는 늘 같을까요?",
         "크라운의 십자 구멍이 가운데에 있으면 피니언의 빠르기는 어떻게 될까요?"],
    note="크라운은 기둥 이가 위로 오게 바닥에 눕혀, 긴 피니언은 세워서(축이 위아래), 받침은 바닥판이 아래·귀가 위로 오게 뽑아요. 모두 지지대가 필요 없어요. 크라운의 기둥 이는 지름 2.2 mm 로 가늘어서, 채움을 100% 로 하면 튼튼해요. "
         "11×15 틀은 네 변 홀수 번 구멍만 위아래로 뚫려 있고 짝수 번은 옆으로 뚫린 구멍이라, 빔은 왼변·오른변 7번에 꽂아요(틀이 빔보다 앞쪽으로 조금 더 나와요).",
    common=[],
    simplify=["책의 네모 이 대신 둥근 기둥 이를 세웠어요. 크라운이 치우쳐 돌아서 이가 피니언에 최대 24° 비스듬히 닿는데, 둥근 기둥은 어느 쪽으로 닿아도 모양이 같아 걸리지 않아요.",
              "같은 까닭으로 피니언 이를 조금 가늘게 해서 물림에 헐거움(0.3~1.7 mm)이 있어요. 손으로 돌릴 때 피니언이 잠깐씩 덜컥할 수 있어요.",
              "판화의 T 자 살 대신 넓은 원판을 썼고, 크라운 가운데에 작은 구멍을 내어 가운데가 축 둘레를 도는 것을 보이게 했어요.",
              "책은 크라운 이 40개·피니언 10개지만 출력하기 좋은 크기로 30개·10개로 했어요. 치우침 비율(가운데~축 / 이 원 반지름 = 0.4)은 설계표와 같아요."],
)


# ── 계산 ─────────────────────────────────────────────
def mesh(theta_deg):
    """크라운 θ 일 때 물린 곳 반지름 ρ 와 그 점의 크라운 로컬 각 β(라디안)"""
    th = math.radians(theta_deg)
    cx, cy = E * math.cos(th), E * math.sin(th)
    rho = cx + math.sqrt(RC ** 2 - cy ** 2)
    return rho, math.atan2(-cy, rho - cx) - th


def pinion_nominal(step=2.0):
    """[(θ, ρ, 피니언 각(도))] — 이 세기: 피니언 각 = −(N/Np)·β"""
    out, prev = [], None
    for td in np.arange(0, 360 + 1e-9, step):
        rho, b = mesh(td)
        if prev is not None:
            while b - prev > math.pi:
                b -= 2 * math.pi
            while b - prev < -math.pi:
                b += 2 * math.pi
        prev = b
        out.append((td, rho, -math.degrees(b) * N / NP))
    return out


def pin_rects(theta_deg):
    """피니언을 축 방향(+x)으로 본 단면에서 크라운 기둥들(폭 = 지름, 크라운 윗면이 z 0)"""
    th = math.radians(theta_deg)
    cx, cy = E * math.cos(th), E * math.sin(th)
    out = []
    for j in range(N):
        a = th + 2 * math.pi * j / N
        x, y = cx + RC * math.cos(a), cy + RC * math.sin(a)
        if x + PIN_D / 2 >= X0 and x - PIN_D / 2 <= X1 and abs(y) < 25 and x > 0:
            out.append(box(y - PIN_D / 2, -1, y + PIN_D / 2, PIN_H))
    return unary_union(out) if out else Polygon()


def pinion_sec(ph):
    return mv(rot(pinion_prof(), ph), 0, ZA)


def free_window(theta_deg, ph_nom, step=0.25):
    pins = pin_rects(theta_deg)
    free = [k for k in range(-72, 73) if pinion_sec(ph_nom + k * step).intersection(pins).area < 1e-6]
    if not free:
        return None
    k0 = min(free, key=abs)
    lo = hi = k0
    while lo - 1 in free:
        lo -= 1
    while hi + 1 in free:
        hi += 1
    return lo * step, hi * step


def check():
    rows = pinion_nominal(3.0)
    wins = [(r, free_window(r[0], r[2])) for r in rows[:-1]]
    jam = [r[0] for r, w in wins if w is None]
    ok_w = [w for r, w in wins if w is not None]
    width = [w[1] - w[0] for w in ok_w]
    cen = [abs((w[0] + w[1]) / 2) for w in ok_w]
    bl_mm = [math.radians(x) * RP for x in width]
    rhos = [r[1] for r in rows]
    turns = (rows[-1][2] - rows[0][2]) / 360.0
    ratio = [(rows[i + 1][2] - rows[i][2]) / (rows[i + 1][0] - rows[i][0]) for i in range(len(rows) - 1)]
    alpha = math.degrees(math.asin(E / RC))
    sweep = E + R_DISC
    tip_gap = ZA - (RP + M)
    root = ZA - (RP - 1.25 * M) - PIN_H
    bad_ov, worst, nsol = overlaps()
    return [
        FRAME.check_row(inserts()),     # 세로로 꽂는 핀은 위아래 구멍에만(holes.py)
        ("레고·출력 부품끼리 겹치지 않음(크라운 0° 자세, 피니언은 이 세기 각)", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("6칸 축: 빔 밑면 ~ 12이 기어 위", AX6[1] >= Z_G12[1] and AX6[0] >= 0.0,
         f"축 z {AX6[0]:.0f} ~ {AX6[1]:.0f}, 부시 {Z_BUSH[0]:.0f}~{Z_BUSH[1]:.0f} → 반 부시 → 크라운 {Z_DISC + DZ:.0f} → 12이 기어 {Z_G12[0]:.0f}~{Z_G12[1]:.0f}"),
        ("7칸 축: 피니언 왼끝 ~ 깃발 바깥면", abs(AX7[1] - (FLAG_X + 4)) < 1e-9 and BR_EARS[1][1] < FLAG_X - 4 - 1.0,
         f"x {AX7[0]:.0f} ~ {AX7[1]:.0f}, 귀 바깥 {BR_EARS[1][1]} ↔ 깃발 {FLAG_X - 4:.0f} 틈 {FLAG_X - 4 - BR_EARS[1][1]:.1f} mm"),
        ("3칸 핀: 틀 8 + 빔 8 + 받침 바닥판", abs(24.0 - (FR_T + 8 + 8)) < 1e-9 and T >= 7.5, f"받침 바닥판 {T} mm 에 8 mm 들어감"),
        ("깃발이 책상·크라운에 안 닿음", ZP - 3.6 - DESK > 30 and FLAG_X - 4 > E + R_DISC,
         f"깃발 아래 끝 ~ 책상 {ZP - 3.6 - DESK:.1f} mm, 크라운 끝 {E + R_DISC:.1f} < 깃발 {FLAG_X - 4:.0f}"),
        ("한 바퀴 내내 피니언이 끼지 않음(3° 마다 돌 수 있는 틈이 있음)", not jam, f"끼는 자세 {len(jam)}곳"),
        ("피니언이 늘 기둥 이에 물려 끌려감(헐거움 10° 미만)", max(width) < 10.0, f"헐거움 {min(width):.2f}~{max(width):.2f}° = {min(bl_mm):.2f}~{max(bl_mm):.2f} mm(피치 원)"),
        ("이 세기로 정한 피니언 각이 헐거움 가운데쯤", max(cen) < 3.5, f"가운데에서 벗어남 최대 {max(cen):.2f}°"),
        ("물린 곳 반지름 범위", abs(min(rhos) - (RC - E)) < 0.01 and abs(max(rhos) - (RC + E)) < 0.01, f"{min(rhos):.1f} ~ {max(rhos):.1f} mm (축 S 에서)"),
        ("피니언 빠르기 / 크라운 빠르기", max(ratio) / min(ratio) > 2.0, f"{min(ratio):.2f} ~ {max(ratio):.2f} 배({max(ratio) / min(ratio):.2f} 배 차)"),
        ("크라운 한 바퀴에 피니언 바퀴 수", abs(turns - N / NP) < 1e-6, f"{turns:.3f} 바퀴(= {N}/{NP})"),
        ("피니언이 물린 곳을 늘 덮음", X0 < RC - E - PIN_D / 2 - 1 and X1 > RC + E + PIN_D / 2 + 1,
         f"피니언 {X0:.0f}~{X1:.0f}, 기둥이 지나는 곳 {RC - E - PIN_D / 2:.1f}~{RC + E + PIN_D / 2:.1f} mm"),
        ("이가 피니언에 비스듬히 닿는 각(최대)", alpha < 30, f"{alpha:.1f}°(둥근 기둥이라 걸리지 않음)"),
        ("피니언 이끝 ↔ 크라운 윗면 / 기둥 끝 ↔ 피니언 이뿌리", tip_gap >= 0.5 and root >= 0.4, f"{tip_gap:.1f} / {root:.1f} mm"),
        ("크라운이 쓸고 가는 원 ↔ 받침 귀", BR_EARS[0][0] - sweep >= 2.0, f"{BR_EARS[0][0] - sweep:.1f} mm (크라운 끝 {sweep:.1f})"),
        ("피니언 끝 ↔ 받침 귀 / 굵은 기둥 ↔ 피니언", BR_EARS[0][0] - X1 >= 1.5 and X0 - BOSS_R >= 3.0, f"{BR_EARS[0][0] - X1:.1f} / {X0 - BOSS_R:.1f} mm"),
        ("크라운 바닥 ↔ 받침 바닥판 윗면", Z_DISC - (BR_Z0 + T) >= 2.0, f"{Z_DISC - (BR_Z0 + T):.1f} mm"),
        ("살 두께: 굵은 기둥 / 피니언 이뿌리~십자 구멍 / 받침 구멍 둘레", BOSS_R - P.AX_LEN / 2 >= 2.0 and RP - 1.25 * M - P.AX_LEN / 2 >= 2.0
         and min_wall(bracket_base()) >= 2.0 and EAR_W - P.PIN_D / 2 >= 2.0,
         f"{BOSS_R - P.AX_LEN / 2:.2f} / {RP - 1.25 * M - P.AX_LEN / 2:.2f} / {min_wall(bracket_base()):.2f} mm"),
        ("받침 축 구멍 위 살(물방울 꼭대기~귀 윗면)", EAR_TOP - (AX_LOCAL + P.PIN_D / 2 * math.sqrt(2)) >= 2.0 - 1e-9,
         f"{EAR_TOP - (AX_LOCAL + P.PIN_D / 2 * math.sqrt(2)):.1f} mm"),
    ]


# ── 그림 ─────────────────────────────────────────────
def _side_hole_marks(f):
    """옆 구멍(위아래로 안 뚫림)은 틀 색으로 막고 뚫린 방향으로 짧은 선"""
    for i in range(FRAME.nx):
        for j in range(FRAME.ny):
            d = FRAME.dir(i, j)
            if d in ("x", "y"):
                x, y, _ = FRAME.xyz(i, j)
                f.lego(Point(x, y).buffer(2.45, 24), "frame11x15", 1.0, 0.6)
                if d == "x":
                    f.line(x - 3.4, y, x + 3.4, y, "dim")
                else:
                    f.line(x, y - 3.4, x, y + 3.4, "dim")


def _scene(f, theta, title):
    fr, bot, left, right, top = frame(15, 11, -56, -48)
    f.lego(fr, "frame11x15", 0.9)
    _side_hole_marks(f)
    g, pts = beam(15, -56, 0)
    f.lego(g, "beam15", 0.95)
    f.pin(-56, 0)
    f.lego(Point(56, 0).buffer(2.4, 24), "pin3", 1.0, 0.9)
    f.pin(48, 0)
    f.printed(bracket_base(), 0.9, "hp2")
    for xa, xb in BR_EARS:
        f.printed(box(xa, -EAR_W, xb, EAR_W), 1.0)
    cr = crown_top(theta)
    f.printed(rot(mv(Point(0, 0).buffer(R_DISC, 180).difference(Point(0, 0).buffer(1.5, 24)), E, 0), theta), 0.85)
    f.printed(rot(mv(crown_pins(), E, 0), theta), 1.0, "hp2")
    f.printed(rot(mv(crown_boss(), E, 0), theta), 1.0)
    c = (E * math.cos(math.radians(theta)), E * math.sin(math.radians(theta)))
    f.path(Point(*c).buffer(1.5, 16), C["red"], C["red"], 0.5)
    f.lego(Point(0, 0).buffer(7.0, 32), "gear12", 0.85, 0.8)
    f.axle(0, 0, theta, key="axle6")
    # 피니언(위에서 보면 띠) + 축 + 깃발
    f.lego(box(X0, -2.4, 70, 2.4), "axle7", 1.0, 0.8)
    f.printed(box(X0, -(RP + M), X1, RP + M), 0.75)
    rho, b = mesh(theta)
    f.path(Point(rho, 0).buffer(1.6, 16), "#facc15", "#854d0e", 0.8)
    f.lego(box(62, -3.6, 70, 3.6).union(Point(70, 0).buffer(3.6, 24)), "beam2", 1.0, 0.9)
    f.arc_arrow(0, 0, 11, 200, 290)
    X, _ = f.xy(0, 0)
    f.text(X + f.s * 8, f.oy + f.s * 58, title, "t", px=True)     # 틀 아랫변(−51.6) 밑에
    return rho


def draw():
    out = []
    f = Fig(820, 560)
    f.text(20, 32, "219 편심 크라운 기어 — 크라운 1개, 긴 피니언 1개, 피니언 받침 1개 뽑기", "h", "start", px=True)
    f.at(200, 240, 4.2)
    f.printed(crown_disc(), 0.9)
    f.printed(crown_pins(), 1.0, "hp2")
    f.printed(crown_boss(), 1.0)
    cross_mark(f, -E, 0)
    f.path(Point(0, 0).buffer(RC, 180), "none", C["red"], 0.8, dash="3 3")
    f.label(0, 0, 14, 44, "가운데 C(작은 구멍)", "start")
    f.label(-E, BOSS_R, -30, 44, "축 자리 S(굵은 기둥, 높이 8)", "start")
    f.label(RC * math.cos(math.radians(-36)), RC * math.sin(math.radians(-36)), 18, -44, f"기둥 이 {N}개(지름 {PIN_D}, 높이 {PIN_H})", "start")
    f.line(-E, -R_DISC - 3, 0, -R_DISC - 3, "dim", True, True)
    f.line(-E, -2, -E, -R_DISC - 5, "lead")
    f.line(0, -2, 0, -R_DISC - 5, "lead")
    f.text(-E / 2, -R_DISC - 7.5, f"치우침 {E:.0f}", "s")
    f.text(-40, -48, f"크라운(위에서): 원판 지름 {2 * R_DISC:.0f}, 두께 {DISC_T:.0f}. 빨간 점선 = 기둥 원(반지름 {RC:.0f})", "s", "start")
    f.at(560, 140, 4.2)
    f.printed(pinion_prof().difference(P.cross_hole()))
    cross_mark(f, 0, 0)
    f.text(0, -RP - 7, f"긴 피니언 끝모습: 이 {NP}개, 모듈 {M:.0f}, 바깥 지름 {2 * (RP + M):.0f}", "s")
    f.at(500, 285, 3.2)
    f.printed(box(0, -(RP + M), X1 - X0, RP + M))
    for k in range(9):
        f.line(k * 4, -(RP + M), k * 4, RP + M, "lead")
    f.dimension(0, RP + M + 3, X1 - X0, RP + M + 3, f"길이 {X1 - X0:.0f}(세워 뽑기)", (0, -8))
    f.at(510, 470, 2.4)
    prof = ear_profile().union(box(-EAR_W, 0, EAR_W, T))
    f.printed(prof)
    f.text(0, -6, "피니언 받침 옆모습(축 구멍은 물방울 꼴)", "s")
    f.at(650, 470, 2.4)
    side = box(43 - 52, 0, 61 - 52, T)
    for xa, xb in BR_EARS:
        side = side.union(box(xa - 52, T, xb - 52, EAR_TOP))
    f.printed(side)
    f.text(0, -6, "앞모습(귀 두 장)", "s")
    notes(f, 505, ["물리는 곳: 크라운 기둥 원(반지름 30)이 피니언 아래 선과 만나는 곳. 축 S 에서 18~42 mm 사이를 오간다.",
                   "피니언 이는 보통보다 0.8 mm 가늘게 했다(비스듬히 물려도 끼지 않게, 계산 확인)."], x=20)
    out.append(f.save("219-parts.svg", "219 편심 크라운 기어 부품 그림"))

    f = Fig(860, 660)
    f.text(20, 32, "219 조립 — 위에서 본 모습(책상에 눕힘). 노란 점 = 물린 곳, 빨간 점 = 크라운 가운데", "h", "start", px=True)
    f.at(210, 250, 2.6)
    _scene(f, 180.0, "물린 곳이 축 가까이(18 mm): 피니언 느림")
    fr, bot, left, right, top = frame(15, 11, -56, -48)
    hole_numbers(f, left, dx=-6.5, dy=-1.2)
    f.label(-56, 1.5, -60, 66, "15칸 빔 1번 → 틀 왼변 7번(핀)", "start")
    f.label(30, 10, 10, 54, "긴 피니언(크라운 위)", "start")
    f.at(620, 250, 2.6)
    _scene(f, 0.0, "물린 곳이 바깥(42 mm): 피니언 빠름")
    g, pts = beam(15, -56, 0)
    for i in (0, 7, 13, 14):
        X, Y = f.xy(pts[i][0], pts[i][1] - 9.5)
        f.text(X, Y + 2, str(i + 1), "hn", px=True)
    f.label(50.5, EAR_W, 20, 58, "피니언 받침(빔 14번·15번)", "start")
    f.label(68, 3.6, 78, 70, "2칸 빔 깃발", "end")
    f.label(1, 1, -60, 58, "6칸 축 + 12이 기어(빔 8번)", "start")
    y = notes(f, 450, [
        "층(아래 → 위): 11×15 틀(왼변·오른변 7번 = 위아래 구멍, 짝수 번은 옆 구멍) → 15칸 빔 → [축 쪽] 부시·반 부시 → 크라운 → 12이 기어",
        "  /  [오른쪽] 피니언 받침 → 7칸 축·긴 피니언·깃발.",
        f"피니언 축 높이 = 크라운 윗면 위 {ZA} mm(받침이 정함). 피니언은 크라운 기둥 이 위에 얹혀 아래쪽 이로 물린다.",
        "크라운 한 바퀴에 피니언 3 바퀴. 계산: 빠르기는 크라운의 1.8~4.2 배 사이를 오르내린다.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "편심 크라운", "1개", unary_union([crown_disc(), crown_pins()])), ("print", "긴 피니언", "1개", box(0, -12, 32, 12)),
             ("print", "피니언 받침", "1개", bracket_base())])
    out.append(f.save("219-assembly.svg", "219 편심 크라운 기어 조립 그림"))
    return out
