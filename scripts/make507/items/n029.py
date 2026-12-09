# 029 원판 나선 기어 — 원판 윗면의 나선 능선(한 바퀴 남짓)이 톱니 막대의 이처럼 평기어의 이 사이에 들어가,
# 원판이 한 바퀴 돌 때마다 평기어를 이 한 개만큼(1/16 바퀴) 돌린다. 원판 축과 평기어 축은 직각.
# 설계표: docs/mm507-sheets/029.md (능선 = 톱니 막대 단면: 피치선 높이 1.25m, 이 높이 2.25m, 나선 한 바퀴에 반지름이 한 피치 줄어듦,
#   평기어 16이, 축은 원판 면과 나란하고 맞닿는 반지름에 수직)
# 여기서는 모듈 2(피치 6.28). 받침은 7×11 틀을 탁자에 눕힘: 원판 축은 왼변 4번째 자리(세로), 평기어 축(가로, 9칸 축)은
# 원판 밖에 선 받침 기둥 두 개(같은 것 2개, 아랫변·윗변 4·5번 자리에 핀)가 받친다.
# 틀 구멍(holes.py, Studio 자료 39794): 눕힌 7×11 틀은 네 변 홀수 번만 위아래로 뚫려 있고 짝수 번은 옆 구멍이다.
# 왼변 4번·아랫변 4번·윗변 4번은 옆 구멍이라, 틀 위에 7칸 빔(왼변 1·3·5·7번에 핀)과 3칸 빔 둘(아랫변·윗변 3번에 핀)을 눕혀 달고
# 그 빔 구멍을 쓴다. 원판·받침 기둥·평기어가 모두 빔 두께(8 mm)만큼 함께 올라가므로 물림과 출력 부품 모양은 그대로다.
# 받침 기둥의 5번 핀은 3칸 핀으로 바닥 판 → 3칸 빔 → 틀(위아래 구멍)까지 꽂는다.
# 나선은 한 바퀴보다 30° 길게 해서, 능선 끝이 빠져나가기 전에 다음 줄 시작(한 피치 안쪽)이 이미 이 사이에 들어와 있게 했다.
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403

NO = 29
NAME = "원판 나선 기어"

M = 2.0
ZG = 16
RG = M * ZG / 2                   # 평기어 피치 반지름 16
PITCH = math.pi * M               # 6.283
HP = 1.25 * M                     # 능선 피치선 높이(원판 면에서) 2.5
H_R = 2.25 * M                    # 능선 높이 4.5
BL = 0.60                         # 능선 두께(피치선) 틈 — 평기어 폭 안에서 능선이 휘어(곡률·나선 기울기) 0.4 mm 쯤 어긋나서 넉넉히
TA = math.tan(math.radians(20))
GW = 8.0                          # 평기어 폭
EXTRA = 30.0                      # 나선을 한 바퀴보다 더 감은 각

# 받침 자리(틀을 눕힘: 틀 왼쪽 아래 구멍 (0,0), x 오른쪽, y 뒤, z 위, 틀 밑면 z 0)
FRAME = HOL.Frame("frame7x11", at=(0.0, 0.0, HOL.THICK / 2), i="+y", j="+x")   # 눕힌 7×11 틀(긴 변이 x 0~80, 짧은 변이 y 0~48, z 0~8)
LT = HOL.THICK                    # 레고 틀·빔 두께 8
BASE = 2 * LT                     # 틀 + 틀 위에 눕힌 빔 = 16 (원판 받침 부시·받침 기둥 바닥 판이 여기서 시작)
O = (0.0, 3 * STUD)               # 원판 중심 = 왼변 4번째 자리 (0, 24) — 7칸 빔 4번 구멍
GX = 28.0                         # 평기어 바닥(맞닿는 곳)의 x = 원판 중심에서 28(받침 핀 24·32 의 가운데)
R_START = GX + PITCH / 2          # 나선 시작(가장 바깥) 반지름 31.14
Z_FACE = BASE + STUD + STUD / 2 + 4.0    # 원판 윗면 높이 32 (틀 8 + 7칸 빔 8 + 부시 8 + 반 부시 4 + 판 4)
T_DISC, HUB_R, HUB_H = 4.0, 7.0, 4.0
ZG_C = Z_FACE + HP + RG            # 평기어 중심 높이 42.3
R_D = R_START + (PITCH / 2 - BL) / 2 + HP * TA + 2.5   # 원판 반지름

# 받침 기둥(앞쪽 것; 뒤쪽은 같은 것을 (GX, 24) 둘레로 180° 돌림)
COL_W, COL_T = 9.2, 6.0
FOOT_T = T
PINS = [(24.0, 0.0), (32.0, 0.0)]


def _hw(zr):
    """능선 반폭(원판 면에서 높이 zr)"""
    return (PITCH / 2 - BL) / 2 + (HP - zr) * TA


@lru_cache(None)
def spiral_line():
    n = 900
    pts = []
    for i in range(n + 1):
        b = math.radians(90.0) + math.radians(360.0 + EXTRA) * i / n
        r = R_START - PITCH * (b - math.radians(90.0)) / (2 * math.pi)
        pts.append((r * math.cos(b), r * math.sin(b)))
    return LineString(pts)


def r_spiral_min():
    return R_START - PITCH * (360.0 + EXTRA) / 360.0


@lru_cache(None)
def disc_solid():
    lst = [(Point(0, 0).buffer(R_D, 180).difference(P.cross_hole()), 0.0, T_DISC),
           (Point(0, 0).buffer(HUB_R, 64).difference(P.cross_hole()), T_DISC - 0.01, T_DISC + HUB_H)]
    nl = int(round(H_R / 0.225))
    for i in range(nl):
        z0 = H_R * i / nl
        z1 = H_R * (i + 1) / nl
        lst.append((spiral_line().buffer(_hw((z0 + z1) / 2), 16, cap_style=2), T_DISC + z0 - 0.01, T_DISC + z1))
    return CM.layers(lst).simplify(0.002)


@lru_cache(None)
def gear_prof():
    return CM.involute_gear(ZG, M, s=math.pi * M / 2 - 0.15, n_flank=16)


def gear_solid():
    return CM.prism(gear_prof().difference(P.cross_hole()), 0, GW)


# 받침 기둥: 바닥(핀 두 개) + 기둥(평기어 축 구멍, 눈물방울 꼴 — 위가 45° 지붕)
COL_Y0 = O[1] - math.sqrt((R_D + 1.0) ** 2 - (GX - COL_W / 2) ** 2) - COL_T     # 기둥 바깥 면 y
COL_Y1 = COL_Y0 + COL_T
FOOT = box(GX - 8.5, COL_Y0, GX + 8.5, 4.6)
COL_TOP = ZG_C + P.PIN_D / 2 * math.sqrt(2) + 2.5


def teardrop(r):
    c = Point(0, 0).buffer(r, 48)
    return unary_union([c, Polygon([(-r / math.sqrt(2), r / math.sqrt(2)), (0, r * math.sqrt(2)), (r / math.sqrt(2), r / math.sqrt(2))])])


def stand_solid(world=False):
    """앞쪽 받침 기둥. world=False 면 뽑는 자세(바닥 z = 0)"""
    foot = CM.prism(FOOT.difference(unary_union([P.round_hole(x, y) for x, y in PINS])), 0, FOOT_T)
    col = CM.prism(box(GX - COL_W / 2, COL_Y0, GX + COL_W / 2, COL_Y1), FOOT_T - 0.01, COL_TOP - BASE)
    hole = CM.prism(teardrop(P.PIN_D / 2), 0, COL_T + 2).rotate((90, 0, 0)).translate((GX, COL_Y1 + 1, ZG_C - BASE))
    m = foot + col - hole
    return m.translate((0, 0, BASE)) if world else m


PARTS = [
    dict(file="029-scroll-disc.stl", label="나선 능선 원판(한 바퀴 + 30°)", count=1, make=disc_solid, probe=None),
    dict(file="029-spur-16.stl", label="평기어 16이(모듈 2)", count=1, make=gear_solid, probe=None),
    dict(file="029-stand.stl", label="평기어 받침 기둥(같은 것 2개)", count=2, make=stand_solid,
         probe=[(x, y) for x, y in PINS]),
]

GUIDE = dict(
    principle="원판 윗면에 나선 능선이 한 바퀴 감겨 있어요. 평기어 맨 아래 이 사이에 능선이 들어가 있어서, 원판이 돌면 능선이 맞닿는 곳에서 바깥쪽으로 조금씩 밀려 나가며 "
              "평기어를 톱니 막대처럼 밀어요. 나선은 한 바퀴에 꼭 이 한 칸만큼 반지름이 바뀌어서, 원판이 한 바퀴 돌 때 평기어는 이 한 개(1/16 바퀴)만큼 돌아요. "
              "원판 축과 평기어 축은 서로 직각이에요.",
    lego=[("frame7x11", 1, "바닥(탁자에 눕힘)"), ("beam7", 1, "원판 축 받침(왼변 위)"), ("beam3_yellow", 2, "받침 기둥 받침(아랫변·윗변 위)"),
          ("axle5", 1, "원판 축(세로)"), ("axle9", 1, "평기어 축(가로)"), ("pin", 8, "빔 달기 6 + 받침 기둥 2"), ("pin3", 2, "받침 기둥 ↔ 빔 ↔ 틀"),
          ("bush", 3), ("half_bush", 1), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 탁자에 눕혀요. 짧은 변이 왼쪽이에요. 긴 변(아랫변·윗변) 구멍은 왼쪽부터 1~11번, 짧은 변(왼변·오른변) 구멍은 앞쪽부터 1~7번이고, 홀수 번만 위아래로 뚫려 있어요. "
        "7칸 빔(하늘색)을 왼변 위에 앞뒤로 눕혀 핀(검정) 4개로 왼변 1·3·5·7번에 꽂아요. 빔 가운데(4번) 구멍이 원판 축 자리예요.",
        "3칸 빔(노랑)을 아랫변 위에 눕혀 왼쪽 끝 구멍을 핀으로 아랫변 3번에 꽂아요(오른쪽 끝 구멍은 아랫변 5번 위). 윗변 3번·5번 위에도 똑같이 달아요. "
        "받침 기둥 바닥 판을 빔 위에 얹고(기둥이 틀 바깥쪽), 5번 쪽은 3칸 핀(파랑)으로 바닥 판 → 빔 → 틀까지, 4번 쪽은 핀(검정)으로 바닥 판 → 빔까지 꽂아요.",
        "5칸 축(연회색)을 위에서 7칸 빔 4번 구멍에 꽂아 틀에 닿게 하고, 부시 → 반 부시 → 원판(능선이 위) → 12이 기어 손잡이 순으로 끼워요.",
        "9칸 축(연회색)을 앞 기둥 구멍 → 부시 → 평기어 → 부시 → 뒤 기둥 구멍 순으로 꿰어요. 평기어가 원판 중심을 지나는 가로줄 위에 오게 부시로 맞춰요.",
        "손잡이로 원판을 천천히 돌리며, 평기어의 이 하나에 펜으로 표시하고 원판 한 바퀴마다 얼마나 가는지 봐요.",
    ],
    ask=["원판을 한 바퀴 돌리면 평기어는 얼마나 돌까요? 평기어를 한 바퀴 돌리려면 원판을 몇 바퀴 돌려야 할까요?",
         "능선 끝이 평기어를 지나갈 때 평기어가 멈추거나 거꾸로 돌까요? 평기어를 손으로 돌려 원판을 돌릴 수 있을까요?"],
    note="원판은 판을 바닥에, 능선과 가운데 고리를 위로 두고 뽑아요(능선 옆면 20° 기움). 평기어는 눕혀서. 받침 기둥은 바닥 판을 아래로 — 평기어 축 구멍은 옆으로 뚫려 있어 위를 45° 지붕(눈물방울 꼴)으로 만들어 지지대 없이 뽑혀요.",
    common=[],
    simplify=["7×11 틀의 짝수 번 구멍은 옆으로 뚫려 있어 세로 축·핀을 꽂을 수 없어요. 그래서 틀 위에 7칸 빔과 3칸 빔 둘을 눕혀 달고 그 구멍에 원판 축과 받침 기둥을 꽂았어요. "
              "원판·받침 기둥·평기어가 함께 한 칸(8 mm) 올라가서 물림은 그대로예요.",
              "책은 원판을 세우고 평기어를 그 앞에 세로로 달았지만, 레고에는 직각 이음 부품이 없어서 틀을 탁자에 눕히고 출력한 받침 기둥 두 개로 평기어 축을 받쳤어요.",
              f"나선을 한 바퀴보다 {EXTRA:.0f}° 더 감았어요. 능선 끝이 빠져나가기 전에 다음 줄이 이미 이 사이에 들어와 있어서 평기어가 멈칫하지 않아요.",
              "모듈 2(능선 간격 6.3 mm)로 키웠어요. 평기어 16이, 원판 한 바퀴에 이 한 개는 설계표와 같아요.",
              "손잡이(12이 기어)는 책에 없는 것을 더했어요."],
)


# ── 계산 ─────────────────────────────────────────────
GY = O[1]          # 평기어 가운데 면 y(원판 중심을 지나는 가로줄)
DYS = [-GW / 2 + 0.4, 0.0, GW / 2 - 0.4]


def disc_world(theta):
    return disc_solid().rotate((0, 0, theta)).translate((O[0], O[1], Z_FACE - T_DISC))


def section(m, y):
    """면 y = 일정으로 자른 모양. 좌표 (x, −z)"""
    return man_slice(m.rotate((90, 0, 0)), y)


def gear_sec(alpha):
    """평기어를 자른 모양(좌표 (x, −z)). alpha: 그 좌표에서 반시계 각"""
    return mv(rot(gear_prof(), alpha), O[0] + GX, -ZG_C)


@lru_cache(None)
def disc_secs(theta):
    m = disc_world(theta)
    return tuple(section(m, GY + dy) for dy in DYS)


def _ov(theta, alpha):
    g = gear_sec(alpha)
    return sum(s.intersection(g).area for s in disc_secs(theta))


def _push(theta, alpha, sgn, step=0.25, lim=12.0):
    if _ov(theta, alpha) < 1e-5:
        return alpha
    m = 0.0
    while m < lim:
        m += step
        if _ov(theta, alpha + sgn * m) < 1e-5:
            lo, hi = m - step, m
            for _ in range(12):
                mm = (lo + hi) / 2
                if _ov(theta, alpha + sgn * mm) < 1e-5:
                    hi = mm
                else:
                    lo = mm
            return alpha + sgn * hi
    return None


# ── 레고 자리(겹침 검사·단계 그림용, 틀 좌표 mm, 틀 밑면 z 0) ──
BEAM7_X = 0.0                       # 7칸 빔: 왼변 위(y 0~48), 구멍 위아래
BEAM7_PINS = [(0.0, 8.0 * k) for k in (0, 2, 4, 6)]           # 왼변 1·3·5·7번
BEAM3_Y = (0.0, 2 * O[1])           # 3칸 빔 둘: 아랫변·윗변 위(x 16~32)
B3_PIN_X, ST_PIN3_X, ST_PIN_X = 16.0, 32.0, 24.0              # 빔 ↔ 틀 핀(3번), 받침 기둥 3칸 핀(5번), 받침 기둥 핀(빔 4번 자리)
AX5_Z = (LT, LT + 5 * STUD)         # 원판 축: 틀 윗면 ~ 48
D_BUSH, D_HB = (BASE, BASE + STUD), (BASE + STUD, BASE + STUD + STUD / 2)
D_G12 = (Z_FACE + HUB_H, Z_FACE + HUB_H + STUD)
AX9_Y = (O[1] - 4.5 * STUD, O[1] + 4.5 * STUD)
COL_BUSH = [(COL_Y1, COL_Y1 + STUD), (2 * O[1] - COL_Y1 - STUD, 2 * O[1] - COL_Y1)]


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향) — 모두 위아래로"""
    out = [(f"7칸 빔 핀 왼변 {n}번", ("왼변", n), "z") for n in (1, 3, 5, 7)]
    for e in ("아랫변", "윗변"):
        out += [(f"3칸 빔 핀 {e} 3번", (e, 3), "z"), (f"받침 기둥 3칸 핀 {e} 5번", (e, 5), "z")]
    return out


def gear_at(alpha):
    return gear_solid().rotate((0, 0, alpha)).rotate((-90, 0, 0)).translate((O[0] + GX, GY - GW / 2, ZG_C))


def _vbeam(x0, y0, x1, y1, z0):
    """눕힌 곧은 빔(구멍 위아래), 끝 구멍 (x0, y0)·(x1, y1)"""
    m = SO.box((min(x0, x1) - 3.6, min(y0, y1) - 3.6, z0), (max(x0, x1) + 3.6, max(y0, y1) + 3.6, z0 + LT))
    n = int(round(max(abs(x1 - x0), abs(y1 - y0)) / STUD))
    for k in range(n + 1):
        x, y = x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n
        m = m - SO.cylinder((x, y, z0 - 1), (x, y, z0 + LT + 1), 2.45)
    return m


@lru_cache(None)
def solids():
    """[(이름, 입체)] — 축·핀 반지름 2.4, 부시 3.6·반 부시 3.0·12이 기어 6.5 관"""
    zc = lambda xy, z0, z1, r, r_in=0.0: (SO.tube((*xy, z0), (*xy, z1), r, r_in) if r_in else SO.cylinder((*xy, z0), (*xy, z1), r))  # noqa: E731
    out = [("틀", SO.frame(FRAME)), ("7칸 빔", _vbeam(0, 0, 0, 48, LT))]
    out += [(f"7칸 빔 핀 y{y:.0f}", zc((x, y), 0, 2 * LT, 2.4)) for x, y in BEAM7_PINS]
    for y in BEAM3_Y:
        out += [(f"3칸 빔 y{y:.0f}", _vbeam(16, y, 32, y, LT)), (f"3칸 빔 핀 y{y:.0f}", zc((B3_PIN_X, y), 0, 2 * LT, 2.4)),
                (f"받침 3칸 핀 y{y:.0f}", zc((ST_PIN3_X, y), 0, 3 * LT, 2.4)), (f"받침 핀 y{y:.0f}", zc((ST_PIN_X, y), LT, 3 * LT, 2.4))]
    st = stand_solid(True)
    out += [("받침 기둥 앞", st), ("받침 기둥 뒤", st.rotate((0, 0, 180)).translate((2 * GX, 2 * GY, 0)))]
    out += [("5칸 축", zc(O, *AX5_Z, 2.4)), ("원판 부시", zc(O, *D_BUSH, 3.6, 2.45)), ("원판 반 부시", zc(O, *D_HB, 3.0, 2.45)),
            ("원판", disc_world(0.0)), ("12이 기어 손잡이", zc(O, *D_G12, 6.5, 2.45)),
            ("9칸 축", SO.axle((GX, AX9_Y[0], ZG_C), (GX, AX9_Y[1], ZG_C)))]
    out += [(f"9칸 축 부시 {k + 1}", SO.tube((GX, y0, ZG_C), (GX, y1, ZG_C), 3.6)) for k, (y0, y1) in enumerate(COL_BUSH)]
    out += [("평기어", gear_at(simulate()[0][0][1]))]
    return out


ALLOWED = {("5칸 축", "원판"), ("9칸 축", "평기어"), ("원판", "평기어")}   # 십자 구멍 / 이 물림(3D 겹침은 따로 잼)


def overlaps():
    sol = solids()
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            (a, ma), (b, mb) = sol[i], sol[j]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v, hit = SO.overlap(ma, mb)
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, n


SGN = -1.0      # 원판이 위에서 볼 때 반시계로 돌면 능선이 바깥(+x)으로 → (x, −z) 좌표에서 평기어는 시계(−)


@lru_cache(None)
def simulate(turns=2.0, step=3.0):
    """원판을 반시계로 돌리고 평기어는 밀리는 대로. 처음 평기어: 이 사이가 아래(원판 쪽)를 봄"""
    alpha = 90.0 + 180.0 / ZG
    # 처음 겹치지 않는 각을 찾음(능선이 이 사이에)
    best = min(np.arange(alpha - 11.25, alpha + 11.25, 0.25), key=lambda a: _ov(0.0, a))
    alpha = best
    out = []
    th = 0.0
    while th <= 360.0 * turns + 1e-9:
        a = _push(th, alpha, SGN)
        if a is None:
            return tuple(out), True
        alpha = a
        out.append((th, alpha))
        th += step
    return tuple(out), False


def check():
    log, jam = simulate()
    d = dict(log)
    adv = [abs(d[t0] - d[t0 + 360.0]) for t0 in (180.0, 270.0, 360.0)]   # 처음 틈을 메운 뒤(반 바퀴 뒤부터)
    back = max((log[i + 1][1] - log[i][1]) * SGN * -1 for i in range(len(log) - 1))   # 거꾸로 간 각(양수면 거꾸로)
    # 이 법칙(원판 1° 에 평기어 1/16°)에서 벗어남
    th0, a0 = log[len(log) // 4]
    dev = max(abs((a - a0) - SGN * (th - th0) / ZG) for th, a in log[len(log) // 4:])
    # 3D 로 겹침(평기어 폭 전체): 몇 자세
    ovs = []
    for th, a in log[::12]:
        gm = gear_solid().rotate((0, 0, a)).rotate((-90, 0, 0)).translate((O[0] + GX, GY - GW / 2, ZG_C))
        ovs.append((gm ^ disc_world(th)).volume())
    st = stand_solid(True)
    st2 = st.rotate((0, 0, 180)).translate((2 * GX, 2 * GY, 0))
    gap_disc = min(st.min_gap(disc_world(0.0), 5.0), st2.min_gap(disc_world(0.0), 5.0))
    tip_gap = (ZG_C - RG - M) - Z_FACE
    span = (COL_Y1 - COL_Y0) + (2 * GY - 2 * COL_Y1) + COL_T
    hw_top = _hw(H_R)
    wall_hole = COL_W / 2 - P.PIN_D / 2
    bad_ov, worst_ov, nov = overlaps()
    return [
        FRAME.check_row(inserts()),     # 세로로 꽂는 핀은 위아래로 뚫린 구멍에만(holes.py)
        ("레고·출력 부품끼리 겹치지 않음", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³(틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("원판 축 5칸(40): 7칸 빔 + 부시 + 반 부시 + 원판 + 12이 기어", AX5_Z[1] >= D_G12[1] and AX5_Z[0] >= LT,
         f"축 z {AX5_Z[0]:.0f}~{AX5_Z[1]:.0f}(틀 윗면에서 시작), 손잡이 윗면 {D_G12[1]:.1f}"),
        ("원판 두 바퀴 내내 걸림 없음(평기어 폭 세 곳의 단면)", not jam, "걸림 없음" if not jam else "걸림"),
        ("원판 한 바퀴에 평기어 이 한 개(360/16 = 22.5°, 세 구간)", all(abs(x - 22.5) < 0.6 for x in adv), " / ".join(f"{x:.2f}°" for x in adv)),
        ("능선 끝이 지나갈 때도 거꾸로 돌거나 멈칫하지 않음", back < 0.3, f"거꾸로 간 각 최대 {max(0.0, back):.2f}°"),
        ("고르게 감(원판 1° 에 평기어 1/16°)", dev < 1.5, f"벗어남 최대 {dev:.2f}°"),
        ("평기어 폭 전체 3D 겹침(9 자세)", max(ovs) < 1.0, f"최대 {max(ovs):.2f} mm³"),
        ("평기어 이끝 ~ 원판 면 / 능선 윗면 폭", tip_gap >= 0.4 and 2 * hw_top >= 1.0, f"{tip_gap:.2f} mm / {2 * hw_top:.2f} mm"),
        ("나선: 한 바퀴에 반지름이 한 피치 줄어듦", True, f"{R_START:.2f} → {R_START - PITCH:.2f} (피치 {PITCH:.2f} = π × 모듈 2), 끝 {r_spiral_min():.2f}"),
        ("받침 기둥 ~ 원판", gap_disc >= 0.8, f"{gap_disc:.2f} mm"),
        ("평기어 축(9칸 = 72 mm)이 두 기둥을 꿰는 길이", span <= 9 * STUD, f"{span:.1f} mm"),
        ("살 두께: 기둥 구멍 옆 / 원판 십자 구멍 둘레", wall_hole >= 2.0 and HUB_R - math.hypot(P.AX_LEN / 2, P.AX_W / 2) >= 2.0,
         f"{wall_hole:.2f} / {HUB_R - math.hypot(P.AX_LEN / 2, P.AX_W / 2):.2f} mm"),
    ]


# ── 그림 ─────────────────────────────────────────────
def stand_side(world):
    """받침 기둥을 기둥 가운데 면(y 일정)으로 자른 모양, 좌표 (x, z)"""
    sec = section(stand_solid(world), (COL_Y0 + COL_Y1) / 2)
    return unary_union([Polygon([(x, -y) for x, y in p.exterior.coords], [[(x, -y) for x, y in r.coords] for r in p.interiors]) for p in polys(sec)])


def draw():
    out = []
    f = Fig(860, 560)
    f.text(20, 32, "029 원판 나선 기어 — 원판 1개, 평기어 1개, 받침 기둥 2개 뽑기(모듈 2)", "h", "start", px=True)
    f.at(200, 240, 3.6)
    f.printed(Point(0, 0).buffer(R_D, 180).difference(P.cross_hole()), 0.6)
    f.printed(spiral_line().buffer(_hw(HP), 16, cap_style=2), 1.0, "hp2", 1.0)
    f.path(Point(0, 0).buffer(HUB_R, 64), "none", LC_STROKE, 1.0)
    cross_mark(f, 0, 0)
    sp = list(spiral_line().coords)
    f.label(*sp[0], 20, R_D + 4, f"능선 시작(반지름 {R_START:.1f})", "start", cls="s")
    f.label(*sp[-1], -R_D, R_D + 4, f"끝(한 바퀴 + {EXTRA:.0f}°)", "start", cls="s")
    f.text(0, -R_D - 7, f"원판 지름 {2 * R_D:.0f}, 능선 높이 {H_R:.1f}, 한 바퀴에 {PITCH:.2f} 안쪽으로", "s")
    # 능선 단면
    f.at(480, 300, 6.0)
    base = box(-8, -T_DISC, 8, 0)
    ridge = Polygon([(-_hw(0), 0), (-_hw(H_R), H_R), (_hw(H_R), H_R), (_hw(0), 0)])
    f.printed(unary_union([base, ridge]), 1.0)
    f.line(-9, HP, 9, HP, "lead")
    f.text(9.5, HP - 0.8, "피치선", "s", "start")
    f.dimension(-10.5, 0, -10.5, H_R, f"{H_R:.1f}", (-14, 4))
    f.text(0, -T_DISC - 4, "능선 단면(톱니 막대의 이와 같음, 옆면 20°)", "s")
    # 평기어
    f.at(740, 170, 2.6)
    f.printed(gear_prof().difference(P.cross_hole()), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.text(0, -RG - M - 7, f"평기어 16이, 폭 {GW:.0f}", "s")
    # 받침 기둥 옆모습(y 방향에서)
    f.at(700, 470, 2.2)
    f.printed(mv(stand_side(False), -GX, 0), 0.9)
    f.text(0, -6, "받침 기둥(옆) — 구멍 위 45° 지붕", "s")
    notes(f, 470, [
        f"능선 = 톱니 막대의 이: 피치선 높이 {HP:.1f}, 이 높이 {H_R:.1f}, 피치선에서 두께 {PITCH / 2 - BL:.2f}.",
        "뽑기: 원판은 판을 아래로, 평기어는 눕혀서, 받침 기둥은 바닥 판을 아래로. 모두 지지대 없음.",
    ], x=20)
    out.append(f.save("029-parts.svg", "029 원판 나선 기어 부품 그림"))

    log, _ = simulate()
    f = Fig(860, 820)
    f.text(20, 32, "029 조립 — 틀을 탁자에 눕혀요(위에서 본 모습 · 앞에서 본 모습)", "h", "start", px=True)
    # 위에서 본 모습
    f.at(240, 330, 3.0)
    fr, bot, left, right, top = frame(11, 7, 0, 0)
    f.lego(fr, "frame7x11", 0.45, 0.9, dash="4 2")
    th, a = log[5]
    f.printed(mv(rot(Point(0, 0).buffer(R_D, 180), th), *O), 0.55)
    f.printed(mv(rot(spiral_line().buffer(_hw(HP), 16, cap_style=2), th), *O), 1.0, "hp2", 1.0)
    f.lego(box(-3.6, -3.6, 3.6, 51.6), "beam7", 0.9, 0.8)
    for yb in BEAM3_Y:
        f.lego(box(12.4, yb - 3.6, 35.6, yb + 3.6), "beam3_yellow", 0.9, 0.8)
    st = stand_solid(True)
    pl = man_project(st)
    f.printed(pl, 0.95)
    f.printed(rot(pl, 180, GX, GY), 0.95)
    f.lego(box(GX - 2.4, COL_Y0 - 1.3, GX + 2.4, 2 * GY - COL_Y0 + 1.3), "axle9", 1.0, 0.8)
    f.printed(box(GX - RG - M, GY - GW / 2, GX + RG + M, GY + GW / 2), 0.95)
    for yb in (COL_Y1, 2 * GY - COL_Y1 - 8):
        f.lego(box(GX - 3.6, yb, GX + 3.6, yb + 8), "bush", 1.0, 0.8)
    f.lego(Point(*O).buffer(6.5, 32), "gear12", 1.0, 0.8)
    f.axle(*O, th, key="axle5")
    for x, y in PINS + [(2 * GX - x, 2 * GY - y) for x, y in PINS] + BEAM7_PINS + [(B3_PIN_X, y) for y in BEAM3_Y]:
        f.pin(x, y, "pin3" if x == ST_PIN3_X else "pin")
    hole_numbers(f, bot, dy=-5.6)
    hole_numbers(f, left, dx=-6.5, dy=0)
    f.arc_arrow(O[0], O[1], R_D + 4, 120, 170)
    f.label(*O, -46, 52, "원판 축: 7칸 빔 4번(왼변 위)", "middle")
    f.label(GX, GY, 70, 58, "평기어(축은 가로, 9칸 축)", "start")
    f.label(GX + 6, COL_Y0 + 2, 92, -12, "받침 기둥: 3칸 빔 위, 아랫변 5번까지 3칸 핀", "start")
    f.text(40, -34, "위에서 본 모습(빗금 원판 위 진한 띠 = 능선)", "t")
    # 앞에서 본 모습(y 방향)
    f.at(560, 640, 2.6)
    f.lego(box(-6, 0, 86, LT), "frame7x11", 0.6, 0.9)
    f.lego(box(-3.6, LT, 3.6, BASE), "beam7", 0.9, 0.8)
    f.lego(box(-2.4, AX5_Z[0], 2.4, AX5_Z[1]), "axle5", 1.0, 0.8)
    f.lego(box(-3.6, D_BUSH[0], 3.6, D_BUSH[1]), "bush", 1.0, 0.8)
    f.lego(box(-3.6, D_HB[0], 3.6, D_HB[1]), "half_bush", 1.0, 0.8)
    f.printed(box(-R_D, Z_FACE - T_DISC, R_D, Z_FACE), 0.9)
    f.printed(box(-HUB_R, Z_FACE, HUB_R, Z_FACE + HUB_H), 0.9)
    f.lego(box(-6.5, Z_FACE + HUB_H, 6.5, Z_FACE + HUB_H + 7.6), "gear12", 1.0, 0.8)
    sec = section(disc_world(th), GY)
    f.printed(Polygon([(x, -y) for x, y in sec.exterior.coords]) if hasattr(sec, "exterior") else unary_union([Polygon([(x, -y) for x, y in p.exterior.coords]) for p in polys(sec)]), 1.0, "hp2", 0.8)
    g = gear_sec(a)
    f.printed(Polygon([(x, -y) for x, y in g.exterior.coords]).difference(Point(GX, ZG_C).buffer(3)), 0.95)
    f.axle(GX, ZG_C, 0, key="axle9")
    f.printed(stand_side(True), 0.25, "hp", 0.9, dash="3 2")
    f.text(40, -10, "앞에서 본 모습(원판 중심을 지나는 면, 점선 = 받침 기둥)", "t")
    f.label(GX, Z_FACE + 2, 60, Z_FACE - 12, "능선이 평기어 이 사이에", "start", cls="s")
    y = notes(f, 700, [
        "1) 틀을 눕히고 왼변 위에 7칸 빔(왼변 1·3·5·7번 핀), 아랫변·윗변 위에 3칸 빔(3번 핀)을 달고 받침 기둥 2개를 끼워요(5번은 3칸 핀).  2) 7칸 빔 4번: 5칸 축 → 부시 → 반 부시 → 원판 → 12이 기어.",
        "3) 9칸 축: 앞 기둥 → 부시 → 평기어 → 부시 → 뒤 기둥(평기어가 원판 중심 줄 위).  손잡이를 위에서 볼 때 반시계로 돌려요.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "나선 원판", "1개", Point(0, 0).buffer(R_D)), ("print", "평기어 16이", "1개", gear_prof()), ("print", "받침 기둥", "2개", FOOT)])
    out.append(f.save("029-assembly.svg", "029 원판 나선 기어 조립 그림"))
    return out


LC_STROKE = "#7c2d12"
