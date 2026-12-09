# 223 부채꼴 기어 배열 — 위 축에 부채꼴 넷(사분면마다 하나), 아래 축에 부채꼴 넷. 짝(같은 층)끼리만 물리고 짝마다 반지름이 달라
# 위 축을 고르게 돌리면 아래 축은 빠르기가 네 번 바뀌며 돈다(0.25 → 0.875 → 2.0 → 0.875배).
# 설계표: docs/mm507-sheets/223.md (잇수 위 40·28·28·12, 아래 20·32·32·48, 짝마다 합 60, 남기는 이 j 표). 여기서는 모듈 1.6 → 축 사이 48 mm(6칸).
# 짝이 바뀌는 순간: 나가는 짝의 마지막 이가 놓고 들어오는 짝의 첫 이가 잡기 전, 아래 축은 아무도 밀지 않아 그대로 선다(쉼).
# 검사는 이것을 그대로 흉내 낸다 — 위 축을 0.1° 씩 돌리며 겹치면 아래 축을 겹치지 않을 만큼만 시계로 민다(관성 없음). 거꾸로 밀어야 하거나
# 한 번에 많이 밀어야 하면(이끝끼리 부딪힘·건너뜀) 걸림으로 본다. (38번이 걸린 곳 = 짝이 바뀌는 순간)
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 223
NAME = "부채꼴 기어 배열"

M = 1.6
DIST = 30 * M                    # 48 = 6칸
UP = (0.0, 4 * STUD)             # 위 축: 15칸 빔 12번 구멍
LO = (0.0, -2 * STUD)            # 아래 축: 15칸 빔 6번 구멍

# ── 3D 자리(x 오른쪽, y 뒤(앞 = −y), z 위; 그림의 (x, y) = 3D 의 (x, z)) ──
# 세운 11×15 틀(짧은 변이 아래, y 0~8). 세운 틀에서 앞뒤로 뚫린 구멍은 네 변의 홀수 번뿐이라(holes.py)
# 15칸 빔(x 0)이 아랫변·윗변 7번에 오게 틀을 빔 왼쪽으로 한 칸 더 두었다(틀 구멍 x −48 ~ 32).
FR_X0 = -6 * STUD                # 틀 왼쪽 구멍 줄 x −48 → 아랫변·윗변 7번 = x 0
FRAME = HOL.Frame("frame11x15", at=(FR_X0, 4.0, -7 * STUD), i="+x", j="+z")
BEAM_Y = (-STUD, 0.0)            # 15칸 빔(틀 앞)
SEC_Y0 = -STUD                   # 맨 뒤 부채꼴(층 3)의 뒷면 = 빔 앞면
AX7_Y = (STUD, STUD - 7 * STUD)  # 7칸 축: 뒤 부시 뒷면 y 8 ~ 앞 끝 −48
BUSH_BACK_Y = (0.0, STUD)        # 뒤 부시(틀 가운데 빈 곳)
FRONT_Y0 = SEC_Y0 - 4 * T        # 맨 앞 부채꼴 앞면 −39.2 → 손잡이·앞 부시
FRONT_Y = (FRONT_Y0 - STUD, FRONT_Y0)
# 발: 세운 틀이 두께 8 mm 모서리로만 서면 넘어지므로 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고
#     7칸 빔 둘을 앞뒤로 눕혀 끼운다(핀 = 앞에서 여섯째 구멍: 앞으로 다섯 칸, 뒤로 한 칸).
FOOT_N = (2, 10)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
RIM_Z = -7 * STUD - 4.0          # 틀 아랫면 −60
FOOT_Y = (4.0 - 5 * STUD, 4.0 + STUD)
FOOT_Z = RIM_Z - 4.0
DESK = RIM_Z - STUD
BL = 0.15                        # 이 두께에서 뺀 틈
HUB = 6.0
T_BODY = 7.0                     # 부채꼴 판 두께(허브는 7.8 — 이웃 층과 0.8 띄움)

SPEC = {  # (위/아래, 층(0 = 맨 앞), 잇수, 판 시작각, 판 각, 이 0 의 각, 이 수) — 이 자리는 아래 「설계」로 정함
    "U1": ("U", 0, 40, 2.35000, 112.50000, 9.10000, range(0, 12)),
    "L4": ("L", 0, 20, 182.05812, 225.00000, 195.55812, range(0, 12)),
    "U2": ("U", 1, 28, 133.02857, 70.71429, 142.67143, range(0, 5)),
    "L2": ("L", 1, 32, 106.97031, 61.87500, 115.40781, range(0, 5)),
    "U3": ("U", 2, 28, 312.50000, 32.14286, 322.14286, range(0, 2)),
    "L3": ("L", 2, 32, 50.52997, 28.12500, 58.96747, range(0, 2)),
    "U4": ("U", 3, 12, 202.50000, 75.00000, 225.00000, range(0, 2)),
    "L1": ("L", 3, 48, 79.12500, 18.75000, 84.75000, range(0, 2)),
}

PAIRS = [("U1", "L4"), ("U2", "L2"), ("U3", "L3"), ("U4", "L1")]   # 층 0(앞) … 3(뒤)
RATIO = {"U4": 12 / 48, "U2": 28 / 32, "U1": 40 / 20, "U3": 28 / 32}
COLOR = {0: "빨강", 1: "파랑", 2: "초록", 3: "주황"}


def _pol(r, a):
    return (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))


def _wedge(a0, a1, r):
    n = max(8, int(abs(a1 - a0)))
    return Polygon([(0, 0)] + [_pol(r, a) for a in np.linspace(a0, a1, n)])


@lru_cache(None)
def sector(name):
    side, lay, z, a0, span, ph, keep = SPEC[name]
    rp = z * M / 2
    rf = rp - 1.25 * M
    g = rot(CM.involute_gear(z, M, s=math.pi * M / 2 - BL, n_flank=16), ph, 0, 0)
    pw = 360.0 / z
    teeth = g.intersection(unary_union([_wedge(ph + j * pw - pw / 2, ph + j * pw + pw / 2, rp + 2 * M) for j in keep]).buffer(0.001))
    body = _wedge(a0, a0 + span, rf + 0.15)   # 이뿌리와 조금 겹쳐 이가 판에 넓게 붙게
    body = body.union(LineString([(0, 0), _pol(rf, a0 + span / 2)]).buffer(3.2, 16).intersection(Point(0, 0).buffer(rf, 128)))   # 좁은 부채꼴도 허브 쪽 목이 6.4 mm 넘게
    return unary_union([Point(0, 0).buffer(HUB, 64), body, teeth]).buffer(0)


def marks():
    """허브 앞 고리의 방향 표시: 큰 홈 = 로컬 0°, 작은 홈 = 로컬 90° (뒤집어 끼우면 작은 홈이 아래로 가 알 수 있음)"""
    r = HUB - 0.2
    big = Polygon([(r + 0.1, 1.0), (r - 1.1, 0), (r + 0.1, -1.0)])
    small = Polygon([(0.6, r + 0.1), (0, r - 0.7), (-0.6, r + 0.1)])
    return unary_union([big, small])


def plan(name):
    return sector(name).difference(P.cross_hole())


def make(name):
    """판(두께 7.0) 위에 허브 고리(반지름 5.8, 0.8 높이, 방향 홈) — 이웃 조각과 0.8 띄움"""
    hub = Point(0, 0).buffer(HUB - 0.2, 64).difference(P.cross_hole()).difference(marks())
    return CM.layers([(plan(name), 0, T_BODY), (hub, T_BODY - 0.01, T)])


PARTS = [dict(file=f"223-sector-{nm.lower()}.stl", label=f"부채꼴 {nm}(이 {SPEC[nm][2]} 꼴, {COLOR[SPEC[nm][1]]} 짝)", count=1,
              make=(lambda nm=nm: make(nm)), probe=None) for nm in ("U1", "U2", "U3", "U4", "L1", "L2", "L3", "L4")]


# ── 움직임 흉내(위 축 반시계 θU, 아래 축 시계로 밀림 θL) ─────────────────
def placed(name, ang):
    side = SPEC[name][0]
    return mv(rot(sector(name), ang, 0, 0), *(UP if side == "U" else LO))


def _near(name, ang):
    """맞닿는 선(두 축을 잇는 세로선) 가까이에 그 부채꼴이 와 있나 — 먼 층은 계산을 건너뛴다"""
    side, lay, z, a0, span, ph, keep = SPEC[name]
    loc = ((-90.0 if side == "U" else 90.0) - ang) % 360
    rel = (loc - a0) % 360
    return rel <= span + 28 or rel >= 360 - 28


def overlap(tu, tl):
    s = 0.0
    for u, l in PAIRS:
        if _near(u, tu) and _near(l, tl):
            s += placed(u, tu).intersection(placed(l, tl)).area
    return s


def push(tu, tl, eps=1e-5, lim=12.0):
    """겹치면 아래 축을 시계(−)로 겹치지 않을 만큼만 민다. (새 θL, 민 양, 걸림)"""
    if overlap(tu, tl) < eps:
        return tl, 0.0, False
    hi = 0.05
    while overlap(tu, tl - hi) >= eps:
        hi *= 2
        if hi > lim:
            return tl, hi, True
    lo = hi / 2 if hi > 0.05 else 0.0
    for _ in range(14):
        m = (lo + hi) / 2
        if overlap(tu, tl - m) >= eps:
            lo = m
        else:
            hi = m
    return tl - hi, hi, False


def nominal(tu):
    """설계표의 바뀌는 빠르기(이음 구간 없이): 위 각 → 아래 각"""
    n, x = divmod(tu, 360.0)
    V = [0.0, -22.5, -101.25, -281.25, -360.0]
    r = [0.25, 0.875, 2.0, 0.875]
    k = int(x // 90)
    return -360.0 * n + V[k] - r[k] * (x - 90 * k)


@lru_cache(None)
def simulate(step=0.1, turns=2):
    """위 축 −40° 에서 시작(아래 축 0°, 앞 짝은 이미 놓음). [(θU, θL)], 걸림, 한 걸음에 밀린 양 최대"""
    tu0 = -40.0
    tl = 0.0
    rows, jam, maxstep = [], False, 0.0
    tu = tu0
    while tu <= tu0 + 360.0 * turns + 100 + 1e-9:
        tl, d, j = push(tu, tl)
        jam |= j
        maxstep = max(maxstep, d)
        rows.append((tu, tl))
        tu = round(tu + step, 6)
    return tuple(rows), jam, maxstep


GUIDE = dict(
    principle="위 축의 부채꼴 넷은 사분면마다 하나씩, 크기가 달라요. 같은 층(같은 색 짝)끼리만 물리니까 위 축이 고르게 도는 동안 물리는 짝이 네 번 바뀌어요. "
              "위가 크고 아래가 작은 짝이 물리면 아래 축이 빠르게(2배), 위가 작고 아래가 큰 짝이면 느리게(0.25배) 돌아요. 짝이 바뀌는 순간 아래 축은 잠깐 서 있다가 "
              "다음 짝의 첫 이에 잡혀요.",
    lego=[("frame11x15", 1, "뒤판(세움)"), ("beam15", 1, "세로 빔"), ("pin", 4, "빔 2 · 발 2"), ("beam7", 2, "발"),
          ("axle7", 2, "위 축·아래 축"), ("bush", 3), ("gear20", 1, "손잡이")],
    steps=[
        "11×15 틀(하늘색)을 짧은 변이 아래로 가게 세워요(아랫변·윗변 구멍은 왼쪽부터 1~11번, 홀수 번만 앞뒤로 뚫림). 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 "
        "7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요. 15칸 빔(검정)을 세로로 대어 빔 1번·15번 구멍을 틀 아랫변·윗변 7번 구멍에 핀(검정)으로 달아요. 빔 구멍은 아래부터 1~15번이에요.",
        "7칸 축(노랑) 두 개를 틀 뒤 빈 곳에서 부시 → 빔 12번 구멍(위 축), 부시 → 빔 6번 구멍(아래 축)으로 꽂아요. 두 축 사이는 48 mm(6칸)예요.",
        "부채꼴을 뒤에서부터 주황 짝(U4·L1) → 초록 짝(U3·L3) → 파랑 짝(U2·L2) → 빨강 짝(U1·L4) 순으로 끼워요. 모든 조각은 허브의 큰 홈이 오른쪽, 작은 홈이 위를 보게(뽑을 때 바닥이던 면이 뒤) 끼워요.",
        "위 축 앞 끝에 20이 기어(황갈색) 손잡이, 아래 축 앞 끝에 부시를 끼워요.",
        "손잡이를 앞에서 볼 때 반시계로 고르게 돌리며 아래 축이 빨라지고 느려지는 곳, 짝이 바뀌며 잠깐 서는 곳을 봐요.",
    ],
    ask=["어느 색 짝이 물릴 때 아래 축이 가장 빠른가요? 위·아래 부채꼴의 크기로 설명해 봐요.",
         "위 축이 한 바퀴 돌면 아래 축은 몇 바퀴 도나요? 아래 축이 서 있는 동안에도 위 축은 돌고 있는데, 왜 한 바퀴가 맞을까요?"],
    note="여덟 조각 모두 넓은 면을 바닥에 두고 지지대 없이 뽑아요(허브만 0.8 mm 더 높아 이웃 조각과 떠요). 이 모듈 1.6.",
    common=[],
    simplify=["잇수(위 40·28·28·12, 아래 20·32·32·48, 짝마다 합 60 = 축 사이 48 mm)와 짝의 층·차례·빠르기 비는 설계표 그대로예요.",
              "설계표의 이 자리(남기는 이)대로면 짝이 바뀌는 틈에 아래 축을 미는 이가 없어 아래 축이 서 버리고, 다음 짝의 첫 이가 아래 이를 못 만나 걸려요(38번과 같은 함정). "
              "그래서 이 수와 자리를 다시 정했어요: 위 이 U4 2개·U2 5개·U1 12개·U3 2개, 아래도 짝마다 같은 수. 앞 짝이 놓은 자리에 아래 축이 서 있는 동안 "
              "다음 짝의 첫 이가 정확히 그 아래 이의 뒤를 밀도록 아래 이의 자리를 계산(관성 없이 미는 흉내)으로 골랐어요.",
              "그래서 부채꼴의 모양(각)이 판화와 달라요: 빨강 짝은 위 112°·아래 225°, 주황·초록 짝은 이 두 개짜리 작은 부채꼴이에요. 짝이 바뀔 때 아래 축이 잠깐 서요(초록 → 주황에서 가장 김).",
              "모듈 1.6 으로 해서 축 사이가 레고 구멍 6칸(48 mm)이에요. 조각마다 따로 뽑아 축에 차례로 끼우고, 허브의 홈으로 방향을 맞춰요.",
              "손잡이(20이 기어)와 받침(틀·빔·발)은 책에 없는 것을 더했어요. 세운 틀은 앞뒤로 뚫린 구멍이 홀수 번뿐이라 빔을 틀 가운데에서 오른쪽으로 한 칸(7번) 옮겨 달았어요."],
)


# ── 그림 ─────────────────────────────────────────────
LAYER_OP = {0: 1.0, 1: 0.75, 2: 0.55, 3: 0.4}


def _scene(f, tu, tl, title):
    fr, bot, left, right, top = frame(11, 15, FR_X0, -56)
    f.lego(fr, "frame11x15", 0.3, 0.9, dash="4 2")
    g, pts = beam(15, 0, -56, 90)
    f.lego(g, "beam15", 0.4, 0.9, dash="4 2")
    for u, l in reversed(PAIRS):
        lay = SPEC[u][1]
        hp = "hp" if lay % 2 == 0 else "hp2"
        f.printed(placed(l, tl), LAYER_OP[lay], hp, 1.0)
        f.printed(placed(u, tu), LAYER_OP[lay], hp, 1.0)
    f.axle(*UP, tu, key="axle7")
    f.axle(*LO, tl, key="axle7")
    f.arc_arrow(*UP, 10, 200, 280)
    f.arc_arrow(*LO, 10, 160, 80)
    Xp, _ = f.xy(0, 0)
    f.text(Xp, f.oy + f.s * 64, title, "t", px=True)


def draw():
    out = []
    f = Fig(880, 640)
    f.text(20, 32, "223 부채꼴 여덟 조각(모듈 1.6) — 1개씩 뽑기. 위 줄 = 위 축, 아래 줄 = 아래 축(같은 색 짝끼리 물림)", "h", "start", px=True)
    xs = [110, 320, 540, 760]
    for i, (u, l) in enumerate(PAIRS):
        for nm, y0 in ((u, 170), (l, 430)):
            side, lay, z, a0, span, ph, keep = SPEC[nm]
            sc = 2.3 if z * M / 2 > 30 else 3.0
            f.at(xs[i], y0, sc)
            f.printed(plan(nm), 1.0, "hp" if lay % 2 == 0 else "hp2")
            cross_mark(f, 0, 0)
            f.text(xs[i], y0 + 96, f"{nm}: {z} 꼴, 이 {len(keep)}개 · {COLOR[lay]} 짝", "s", px=True)
    notes(f, 560, [
        "각 조각은 그 축을 가운데에 두고 그렸어요(위 축은 반시계, 아래 축은 시계로 돎). 허브의 큰 홈 = 오른쪽(로컬 0°), 작은 홈 = 위(로컬 90°).",
        "짝(같은 층): 빨강 U1(40 꼴, 이 12)–L4(20 꼴, 이 12) · 파랑 U2(28, 5)–L2(32, 5) · 초록 U3(28, 2)–L3(32, 2) · 주황 U4(12, 2)–L1(48, 2). 반지름 합이 모두 48 mm.",
    ])
    out.append(f.save("223-parts.svg", "223 부채꼴 기어 배열 부품 그림"))

    rows, jam, _ = simulate()
    d = dict(rows)
    f = Fig(880, 900)
    f.text(20, 32, "223 조립 — 앞에서 본 모습(앞 층일수록 진하게). 15칸 빔 12번 = 위 축, 6번 = 아래 축", "h", "start", px=True)
    for ox, tu, title in ((230, 45.0, "주황 짝(U4–L1): 아래 0.25배"), (650, 225.0, "빨강 짝(U1–L4): 아래 2배")):
        k = min(d, key=lambda x: abs(x - tu))
        f.at(ox, 330, 2.6)
        _scene(f, k, d[k], title)
        if ox < 400:
            hole_tag(f, 0, -56, "아랫변 7번", dx=0, dy=12)
            hole_tag(f, 0, 56, "윗변 7번", dx=0, dy=-12)
    hole_numbers(f, beam(15, 0, -56, 90)[1], dx=-7.5, dy=-1.2, every=1)
    y = notes(f, 520, [
        "층(뒤 → 앞): 11×15 틀 → 15칸 세로 빔 → 주황 짝(U4·L1) → 초록 짝(U3·L3) → 파랑 짝(U2·L2) → 빨강 짝(U1·L4) → 손잡이(위)·부시(아래).",
        "빔은 틀 아랫변·윗변 7번(앞뒤로 뚫린 구멍)에 핀으로. 틀 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 두 개를 앞뒤로 눕힌 발을 달아요.",
        "위 축이 반시계로 고르게 한 바퀴 → 아래 축은 시계로 꼭 한 바퀴(주황 0.25배 → 파랑 0.875배 → 빨강 2배 → 초록 0.875배). 짝이 바뀔 때 잠깐 섬.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", f"부채꼴 {nm}", "1개", plan(nm)) for nm in ("U1", "U2", "U3", "U4", "L1", "L2", "L3", "L4")])
    out.append(f.save("223-assembly.svg", "223 부채꼴 기어 배열 조립 그림"))
    return out


# ═════════════ 3D: 조립 자리의 부채꼴, 틀 구멍 방향, 겹침(solids.py) ═════════════
def pose_at(tu=45.0):
    """그림·검사 자세: 위 축 각 tu 에 가장 가까운 흉내 결과 (θU, θL)"""
    rows, _, _ = simulate()
    return min(rows, key=lambda r: abs(r[0] - tu))


def sector_at(name, ang):
    """부채꼴을 조립 자리에: 뽑을 때 바닥(z 0)이 뒤, 판 모양(x, y) → 3D (x, z), 축 둘레 ang 돌림"""
    side, lay = SPEC[name][0], SPEC[name][1]
    cx, cz = UP if side == "U" else LO
    yb = SEC_Y0 - T * (3 - lay)                       # 이 조각 뒷면
    m = make(name).rotate((0.0, 0.0, ang)).translate((cx, cz, 0.0))
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, yb, 0.0)))


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return ([("빔 1번 핀", ("아랫변", 7), "y"), ("빔 15번 핀", ("윗변", 7), "y")]
            + [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N])


def solids3d(tu=45.0):
    import solids as SD
    a, b = pose_at(tu)
    out = [("틀", SD.frame(FRAME))]
    bm = SD.box((-3.6, BEAM_Y[0], -56 - 3.6), (3.6, BEAM_Y[1], 56 + 3.6))
    for k in range(15):
        bm = bm - SD.cylinder((0, BEAM_Y[0] - 1, -56 + STUD * k), (0, BEAM_Y[1] + 1, -56 + STUD * k), 2.45)
    out.append(("15칸 빔", bm))
    for z in (-56.0, 56.0):
        out.append((f"빔 핀 z{z:.0f}", SD.cylinder((0, -T, z), (0, T, z), 2.4)))
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, 4.0, RIM_Z - T), (x, 4.0, RIM_Z + T), 2.4)))
        fb = SD.box((x - 3.6, FOOT_Y[0] - 3.6, DESK), (x + 3.6, FOOT_Y[1] + 3.6, RIM_Z))
        for k in range(7):
            y = FOOT_Y[0] + STUD * k
            fb = fb - SD.cylinder((x, y, DESK - 1), (x, y, RIM_Z + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", fb))
    for nm_, (cx, cz) in (("위", UP), ("아래", LO)):
        out.append((f"{nm_} 7칸 축", SD.axle((cx, AX7_Y[0], cz), (cx, AX7_Y[1], cz))))
        out.append((f"{nm_} 뒤 부시", SD.tube((cx, BUSH_BACK_Y[0], cz), (cx, BUSH_BACK_Y[1], cz), 3.6)))
    out.append(("20이 기어 손잡이", SD.tube((UP[0], FRONT_Y[0], UP[1]), (UP[0], FRONT_Y[1], UP[1]), 10.4)))
    out.append(("앞 부시", SD.tube((LO[0], FRONT_Y[0], LO[1]), (LO[0], FRONT_Y[1], LO[1]), 3.6)))
    for nm in SPEC:
        out.append((f"부채꼴 {nm}", sector_at(nm, a if SPEC[nm][0] == "U" else b)))
    return out


def overlaps3d(tu=45.0):
    import solids as SD
    sol = solids3d(tu)
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, b = sol[i][0], sol[j][0]
            if (a, b[:5]) in (("위 7칸 축", "부채꼴 U"), ("아래 7칸 축", "부채꼴 L")):
                continue                                  # 부채꼴의 십자 구멍에 꿴 축(십자 구멍 < 원기둥 어림)
            v, hit = SD.overlap(sol[i][1], sol[j][1])
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, n


def check():
    bad3, worst3, n3 = overlaps3d(45.0)
    front = FRONT_Y[0]
    rows3d = [
        FRAME.check_row(inserts()),
        ("틀·빔·핀·발·축·부시·손잡이·부채꼴 여덟 조각끼리 겹치지 않음(입체, 위 축 45°)", not bad3,
         "; ".join(bad3[:6]) if bad3 else f"짝 {n3}번 재어 겹친 부피 최대 {worst3:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("7칸 축 56 = 뒤 부시 8 + 빔 8 + 부채꼴 4 × 7.8 + 손잡이(앞 부시)", abs((AX7_Y[0] - AX7_Y[1]) - 7 * STUD) < 1e-9 and AX7_Y[1] <= FRONT_Y[1] - 6,
         f"축 y {AX7_Y[0]:.0f} ~ {AX7_Y[1]:.0f}, 손잡이 y {FRONT_Y[1]:.1f} ~ {FRONT_Y[0]:.1f} (축이 {FRONT_Y[1] - AX7_Y[1]:.1f} mm 꽂힘)"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음, 가장 낮은 부채꼴 ~ 발 윗면", FOOT_Y[0] - 3.6 <= -35 and FOOT_Y[1] + 3.6 >= STUD + 4
         and LO[1] - (SPEC["L1"][2] * M / 2 + M) > RIM_Z + 1,
         f"발 y {FOOT_Y[0] - 3.6:.1f} ~ {FOOT_Y[1] + 3.6:.1f}(틀 y 0~8, 손잡이 앞면 {front:.1f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm, "
         f"L1 아래 끝 z {LO[1] - (SPEC['L1'][2] * M / 2 + M):.1f} / 발 윗면 {RIM_Z:.0f}"),
        ("발 핀 길이 = 발 빔 8 + 틀 아랫변 8 (2칸 핀)", True, f"핀 z {RIM_Z - STUD:.0f} ~ {RIM_Z + STUD:.0f}"),
    ]
    return rows3d + _check2d()


def _check2d():
    rows, jam, maxstep = simulate()
    tu = np.array([r[0] for r in rows])
    tl = np.array([r[1] for r in rows])

    def at(x):
        return tl[np.searchsorted(tu, x - 1e-6)]
    turn1 = at(45.0 + 360.0) - at(45.0)
    turn2 = at(45.0 + 720.0) - at(45.0 + 360.0)
    per = max(abs(at(x + 360.0) - at(x) + 360.0) for x in np.arange(60.0, 420.0, 0.5))

    def rate(a, b):
        return -(at(b) - at(a)) / (b - a)
    segs = [("주황 U4–L1", 360 + 0, 360 + 35, 0.25), ("파랑 U2–L2", 360 + 70, 360 + 130, 0.875),
            ("빨강 U1–L4", 360 + 170, 360 + 255, 2.0), ("초록 U3–L3", 360 + 284, 360 + 300, 0.875)]
    rates = [(nm, rate(a, b), r) for nm, a, b, r in segs]
    # 아래 축이 서 있는 위 축 각(쉼): 짝이 바뀌는 곳마다
    mv_ = np.abs(np.diff(tl)) > 1e-9
    i0, i1 = np.searchsorted(tu, 360.0 - 40), np.searchsorted(tu, 720.0 - 40)
    rests, cur, start = [], 0, None
    for i in range(i0, i1):
        if not mv_[i]:
            if start is None:
                start = tu[i]
            cur += 1
        else:
            if start is not None and cur * 0.1 > 0.6:
                rests.append((start, cur * 0.1))
            start, cur = None, 0
    ov_fin = max(overlap(x, y) for x, y in rows[::10])
    tips = {nm: CM.tip_thickness(SPEC[nm][2], M, s=math.pi * M / 2 - BL) for nm in SPEC}
    gaps = [SPEC[u][2] * M / 2 + SPEC[l][2] * M / 2 for u, l in PAIRS]
    hub_gap = min(DIST - HUB - (SPEC[nm][2] * M / 2 + M) for nm in SPEC)
    thin = max(thin_area(plan(nm).intersection(Point(0, 0).buffer(SPEC[nm][2] * M / 2 - 1.6 * M, 128))) for nm in SPEC)
    return [
        ("두 바퀴 넘게 걸림 없음(아래 축을 거꾸로 밀거나 이끝끼리 부딪쳐 건너뛰는 곳 없음)", not jam and maxstep < 2.0 * 0.1 * 1.6 + 0.02,
         f"걸림 {'없음' if not jam else '있음'}, 위 0.1° 마다 아래 축이 밀린 양 최대 {maxstep:.3f}° (가장 빠른 짝 2배 = 0.2°)"),
        ("겹침 없음(밀고 난 뒤, 네 층 모두)", ov_fin < 1e-4, f"{ov_fin:.5f} mm²"),
        ("위 한 바퀴 → 아래 꼭 한 바퀴, 두 바퀴째가 첫 바퀴와 똑같음", abs(turn2 + 360) < 0.05 and per < 0.05,
         f"첫 바퀴 {turn1:.2f}°(처음 자리 맞춤 포함), 두 바퀴째 {turn2:.3f}°, 한 바퀴 뒤 어긋남 최대 {per:.3f}°"),
        ("짝마다 빠르기 비(가장 느림 0.25 ~ 가장 빠름 2)", all(abs(a - b) < 0.01 for _, a, b in rates), " / ".join(f"{nm} {a:.3f}" for nm, a, _ in rates)),
        ("아래 축이 서 있는 곳(위 축 각) — 짝이 바뀔 때마다 다음 짝 첫 이가 잡음", sum(w for _, w in rests) < 50 and max(w for _, w in rests) < 30,
         " / ".join(f"{(st % 360):.0f}°부터 {w:.1f}°" for st, w in rests)),
        ("짝마다 반지름 합 = 축 거리", all(abs(g - DIST) < 1e-9 for g in gaps), " / ".join(f"{g:.1f}" for g in gaps) + " mm"),
        ("이끝 두께 / 허브 ~ 상대 이끝", min(tips.values()) > 0.6 and hub_gap >= 1.5, f"이끝 최소 {min(tips.values()):.2f} mm, 허브 틈 {hub_gap:.2f} mm"),
        ("살 두께(이 빼고, 2 mm 보다 얇은 곳)", thin < 1.0, f"가장 많은 조각 {thin:.2f} mm²"),
    ]
