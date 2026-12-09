# 504 퍼거슨의 역설 기어 — 고정된 바퀴 A(20이) 둘레를 팔이 돈다. 팔의 핀 M 에 두꺼운 바퀴 B(20이), 핀 N 에 얇은 바퀴 E(21이)·F(20이)·G(19이)가
# 따로 돌게 끼워져 셋 다 B 와 물린다. 팔을 돌리면 F 는 늘 같은 쪽을 보고, E 는 팔과 같은 쪽으로, G 는 반대쪽으로 아주 천천히 돈다.
# 설계표: docs/mm507-sheets/504.md (모듈 0.026, 축 사이 20 모듈, E 전위 −0.44930, G 전위 +0.54458). 여기서는 모듈 1.6 → 축 사이 32 mm(4칸).
# 이 수가 다른 세 바퀴가 같은 축 거리에서 B 와 물리도록 전위(이를 바깥·안으로 옮겨 깎기)로 맞춘다 — 아래 shift() 의 계산.
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 504
NAME = "퍼거슨의 역설 기어"

M = 1.6
ALPHA = math.radians(20)
AD = 4 * STUD                    # 축 사이 32 = 20 × 1.6
ZA = ZB = ZF = 20
ZE, ZG = 21, 19
BL = 0.12                        # 이 두께에서 뺀 틈(한 바퀴마다)
G_TIP_CUT = 0.25                 # G 이끝을 이만큼 낮춤(이끝이 뾰족해지지 않게)
O = (0.0, 7 * STUD)              # 고정 축: 11×15 틀 윗변 가운데(6번) 구멍 (0, 56)
A_PINS = [(-STUD, 0.0), (STUD, 0.0)]   # A 를 틀에 박는 핀(윗변 5번·7번)


def inv(a):
    return math.tan(a) - a


def shift(z):
    """B(20이, 전위 0)와 축 거리 AD 에서 물리는 z 이 바퀴의 전위 x 와 물림 압력각.
    cos αw = (20 + z)·m·cos 20° / (2·AD),  x = (inv αw − inv 20°)·(20 + z) / (2·tan 20°)"""
    aw = math.acos((ZB + z) * M * math.cos(ALPHA) / (2 * AD))
    x = (inv(aw) - inv(ALPHA)) * (ZB + z) / (2 * math.tan(ALPHA))
    return x, aw


XE, AWE = shift(ZE)
XG, AWG = shift(ZG)
XF, _ = shift(ZF)


def dims(z, x, cut=0.0):
    rp = M * z / 2
    s = M * (math.pi / 2 + 2 * x * math.tan(ALPHA)) - BL
    ra = rp + M * (1 + x) - cut
    rf = rp + M * (x - 1.25)
    return rp, s, ra, rf


SPEC = {"A": (ZA, 0.0, 0.0), "B": (ZB, 0.0, 0.0), "E": (ZE, XE, 0.0), "F": (ZF, XF, 0.0), "G": (ZG, XG, G_TIP_CUT)}


@lru_cache(None)
def gear(name):
    z, x, cut = SPEC[name]
    rp, s, ra, rf = dims(z, x, cut)
    return CM.involute_gear(z, M, s=s, ra=ra, rf=rf, n_flank=16)


def mark(name):
    """바퀴 앞면의 작은 세모 창(이 0 쪽을 가리킴) — 바퀴가 돈 각이 보이게. 이뿌리에서 2.2 mm 안쪽까지"""
    rf = dims(*SPEC[name])[3]
    r1 = rf - 2.2
    r0 = r1 - 4.0
    return Polygon([(r1, 0), (r0, 1.7), (r0, -1.7)])


def plan(name):
    g = gear(name)
    if name == "A":
        return g.difference(unary_union([P.round_hole()] + [P.round_hole(x, y) for x, y in A_PINS]))
    if name == "B":
        return g.difference(P.cross_hole())
    if name == "G":
        return g.difference(P.cross_hole()).difference(mark("G"))
    return g.difference(P.round_hole()).difference(mark(name))


PARTS = [
    dict(file="504-gear-A20-fixed.stl", label="A 20이(고정, 핀 구멍 둘)", count=1, make=lambda: CM.layers([(plan("A"), 0, T)]), probe=[(0, 0), (STUD, 0), (-STUD, 0)]),
    dict(file="504-gear-B20-thick.stl", label="B 20이(세 층 두께)", count=1, make=lambda: CM.layers([(plan("B"), 0, 3 * T)]), probe=None),
    dict(file="504-gear-E21.stl", label="E 21이(전위 −0.45)", count=1, make=lambda: CM.layers([(plan("E"), 0, T)]), probe=[(0, 0)]),
    dict(file="504-gear-F20.stl", label="F 20이", count=1, make=lambda: CM.layers([(plan("F"), 0, T)]), probe=[(0, 0)]),
    dict(file="504-gear-G19.stl", label="G 19이(전위 +0.54)", count=1, make=lambda: CM.layers([(plan("G"), 0, T)]), probe=None),
]


# ── 조립 자리(3D, 단계 그림·겹침 검사): x 오른쪽, y 뒤(앞 = −y), z 위. 앞에서 본 그림의 (x, y) = 3D 의 (x, z) ──
# 세운 11×15 틀: 짧은 변(11구멍)이 가로, y 0~8. 윗변 홀수 번(5·7)은 앞뒤로 뚫린 구멍, 짝수 번(6)은 위아래로 뚫린 옆 구멍이라
# 가운데 축은 틀에 꽂지 않는다: 틀 앞에 3칸 빔(노랑, 받침)을 대고 A 를 3칸 핀 둘로 윗변 5·7번에 박는다(틀 8 + 빔 8 + A 8 = 24).
# 가운데 축(6칸)은 받침 빔 가운데 구멍 → A → 부시 2 → 팔 → 부시. 뒤 끝은 틀 앞면(6번 옆 구멍 자리의 막힌 면)에 닿아 멈춘다.
FRAME = H.Frame("frame11x15", at=(-40.0, 4.0, O[1] - 14 * STUD), i="+x", j="+z")   # 윗변 6번 = (0, 4, 56)
FR_Y = (0.0, 8.0)                # 틀 앞면 y 0
SP_Y = (-STUD, 0.0)              # 받침 3칸 빔(윗변 5·6·7번 앞)
LAY = {"A": -STUD, "G": -STUD, "B": -STUD, "F": -STUD - T, "E": -STUD - 2 * T}   # 바퀴 뒷면 y (앞으로 두께만큼)
THK = {"A": T, "B": 3 * T, "E": T, "F": T, "G": T}
ARM_Y = (-5 * STUD, -4 * STUD)   # 9칸 빔 팔 −40 ~ −32
AX6 = (-6 * STUD, 0.0)           # 가운데 6칸 축 −48 ~ 0
BUSHES = [(-3 * STUD, -2 * STUD), (-4 * STUD, -3 * STUD), (-6 * STUD, -5 * STUD)]   # 가운데 축의 부시 셋(A 앞 둘, 팔 앞 하나)
AX4 = (-5 * STUD, -STUD)         # M·N 4칸 축 −40 ~ −8
APIN = (-2 * STUD, STUD)         # A 고정 3칸 핀 y −16 ~ 8
HANDLE = (-7 * STUD, -4 * STUD)  # 손잡이 3칸 핀(팔 8번, 앞으로 두 칸)
FOOT_N = (2, 10)                 # 발 핀: 아랫변 2·10번(위아래로 뚫린 옆 구멍)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FRAME_BOT = O[1] - 14 * STUD - STUD / 2      # 틀 아랫면 z −60
FOOT_TOP = FRAME_BOT
FOOT_PIN = (FOOT_TOP - STUD, FRAME_BOT + STUD)
FOOT_YC = 4.0
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)   # 7칸 빔: 앞에서 여섯째 구멍이 틀 아래(앞으로 5칸)
FOOT_Z = FOOT_TOP - STUD / 2


def gear_at(name, phi=0.0):
    """바퀴를 조립 자리에(팔 각 φ). 앞에서 본 평면 (u, v) → (x, z), 두께는 뒷면에서 앞(−y)으로"""
    wa = world_angles(phi)
    c, s = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    cen = {"A": O, "B": (O[0] + AD * c, O[1] + AD * s)}
    cen.update({k: (O[0] + 2 * AD * c, O[1] + 2 * AD * s) for k in "EFG"})
    ang = 0.0 if name == "A" else wa[name]
    m = CM.layers([(rot(plan(name), ang, 0, 0), 0, THK[name])])
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (cen[name][0], LAY[name], cen[name][1])))


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("A 고정 3칸 핀", ("윗변", 5), "y"), ("A 고정 3칸 핀", ("윗변", 7), "y")] + \
        [(f"발 핀 아랫변 {n}번", ("아랫변", n), "z") for n in FOOT_N]


def solids3d():
    import solids as SD
    ox, oz = O
    Mx, Nx = ox + AD, ox + 2 * AD

    def beam_y(n, x0, z, y0, y1):
        m = SD.box((x0 - 3.6, y0, z - 3.6), (x0 + (n - 1) * STUD + 3.6, y1, z + 3.6))
        for k in range(n):
            m = m - SD.cylinder((x0 + k * STUD, y0 - 1, z), (x0 + k * STUD, y1 + 1, z), 2.45)
        return m

    out = [("틀", SD.frame(FRAME)), ("받침 3칸 빔", beam_y(3, ox - STUD, oz, *SP_Y)),
           ("가운데 6칸 축", SD.axle((ox, AX6[0], oz), (ox, AX6[1], oz))),
           ("팔 9칸 빔", beam_y(9, ox, oz, *ARM_Y)),
           ("M 4칸 축", SD.axle((Mx, AX4[0], oz), (Mx, AX4[1], oz))), ("N 4칸 축", SD.axle((Nx, AX4[0], oz), (Nx, AX4[1], oz))),
           ("손잡이 3칸 핀", SD.cylinder((ox + 7 * STUD, HANDLE[0], oz), (ox + 7 * STUD, HANDLE[1], oz), 2.4))]
    out += [(f"A 고정 3칸 핀 x{dx:+.0f}", SD.cylinder((ox + dx, APIN[0], oz), (ox + dx, APIN[1], oz), 2.4)) for dx, _ in A_PINS]
    out += [(f"부시 {k + 1}", SD.tube((ox, a, oz), (ox, b, oz), 3.6)) for k, (a, b) in enumerate(BUSHES)]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0]), (x, FOOT_YC, FOOT_PIN[1]), 2.4)))
        bm = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FOOT_TOP - STUD), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        for k in range(7):
            y = FOOT_Y[0] + STUD * k
            bm = bm - SD.cylinder((x, y, FOOT_TOP - STUD - 1), (x, y, FOOT_TOP + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", bm))
    out += [(f"바퀴 {k}", gear_at(k)) for k in "ABEFG"]
    return out


GEARS = {f"바퀴 {k}" for k in "ABEFG"}
ALLOWED3D = {("M 4칸 축", "바퀴 B"), ("N 4칸 축", "바퀴 G")}   # 축이 제 십자 구멍에 들어간 것


def overlaps3d():
    import solids as SD
    sol = solids3d()
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a in GEARS and b in GEARS) or (a, b) in ALLOWED3D or (b, a) in ALLOWED3D:
                continue        # 바퀴끼리 물림은 아래 평면 검사(팔 한 바퀴)로 본다
            v, hit = SD.overlap(ma, mb)
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, len(sol)


# ── 움직임(팔 좌표: 팔이 +x, A 가운데 원점, M = (32, 0), N = (64, 0)) ─────────────
B0 = 180.0 / ZB                  # B 처음 각: 골이 A 쪽(180°)을 봄
X0 = {z: 180.0 % (360.0 / z) for z in (ZE, ZF, ZG)}   # E·F·G 처음 각: 이가 B 쪽(180°)을 봄


def arm_angles(phi):
    """팔 각 φ(도, 반시계) → 팔 안에서의 각: A, B, E, F, G"""
    return dict(A=-phi, B=B0 + phi, E=X0[ZE] - ZB / ZE * phi, F=X0[ZF] - ZB / ZF * phi, G=X0[ZG] - ZB / ZG * phi)


def world_angles(phi):
    a = arm_angles(phi)
    return {k: v + phi for k, v in a.items()}


def contact_ratio(z1, x1, z2, x2, aw):
    r1, _, ra1, _ = dims(z1, x1)
    r2, _, ra2, _ = dims(z2, x2, G_TIP_CUT if z2 == ZG else 0.0)
    rb1, rb2 = r1 * math.cos(ALPHA), r2 * math.cos(ALPHA)
    return (math.sqrt(ra1 ** 2 - rb1 ** 2) + math.sqrt(ra2 ** 2 - rb2 ** 2) - AD * math.sin(aw)) / (math.pi * M * math.cos(ALPHA))


GUIDE = dict(
    principle="A 는 틀에 박혀 돌지 않아요. 팔을 돌리면 B 가 A 둘레를 굴러 돌고, B 에 물린 E·F·G 도 돌아요. 팔과 함께 돌면서 보면 A 가 거꾸로 도는 보통 기어열이라, "
              "이 수가 A 와 같은 F(20이)는 A 의 움직임을 그대로 지워 늘 같은 쪽을 봐요. 이가 하나 많은 E(21이)는 팔과 같은 쪽으로, 하나 적은 G(19이)는 반대쪽으로 "
              "팔 한 바퀴에 겨우 1/21·1/19 바퀴만 돌아요.",
    lego=[("frame11x15", 1, "뒤판(세움)"), ("pin", 2, "발"), ("beam7", 2, "발"), ("beam3_yellow", 1, "A 받침"), ("pin3", 3, "A 고정 2 · 팔 손잡이 1"),
          ("beam9", 1, "팔"), ("axle6", 1, "가운데 축"), ("axle4", 2, "M·N 축"), ("bush", 3)],
    steps=[
        "11×15 틀(하늘색)을 짧은 변이 가로가 되게 세워요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요. "
        "윗변·아랫변 구멍은 왼쪽부터 1~11번이고, 홀수 번만 앞뒤로 뚫려 있어요.",
        "틀 윗변 5번·7번 구멍(앞뒤로 뚫린 구멍)에 3칸 핀(파랑)을 뒤에서 꽂아 두 칸이 앞으로 나오게 하고, 3칸 빔(노랑, 받침)의 1번·3번 구멍을 끼워요. "
        "고정 바퀴 A 의 핀 구멍 둘을 두 핀 끝에 눌러 끼워요(A 가운데 = 받침 빔 가운데 구멍). 윗변 6번은 옆 구멍이라 축을 꽂지 않아요.",
        "6칸 축(빨강)을 앞에서 A 가운데 구멍 → 받침 빔 가운데 구멍으로 끝이 틀 앞면에 닿을 때까지 꽂고, A 앞에 부시(연회색) 2개를 끼워요.",
        "4칸 축(검정)에 B(두꺼운 바퀴)를 끼우고, 다른 4칸 축에 G(19이, 십자 구멍) → F(20이) → E(21이) 순으로 끼워요. 9칸 빔(검정, 팔)의 5번 구멍에 B 축을, 9번 구멍에 E·F·G 축을 앞에서 꽂아요.",
        "팔 1번 구멍을 가운데 축에 끼우며 B 를 A 에, E·F·G 를 B 에 물리고, 축 앞 끝에 부시를 끼워요. 세 바퀴의 세모 창이 모두 같은 쪽을 보게 맞추고 E·F·G 의 이 끝 옆면에 펜으로 한 줄을 그어요. "
        "팔 8번 구멍에 3칸 핀(파랑)을 꽂아 손잡이로 삼고 팔을 몇 바퀴 돌려 세 바퀴의 창과 펜 줄을 봐요.",
    ],
    ask=["팔을 한 바퀴 돌릴 때 F 의 세모 창은 어디를 보나요? E 와 G 의 창은 몇 도쯤, 어느 쪽으로 움직였나요?",
         "세 바퀴가 같은 B 에 물려 있는데 왜 서로 다르게 움직일까요? 팔과 함께 돌면서 보면 A 는 어떻게 보일까요?"],
    note="다섯 바퀴 모두 눕혀 지지대 없이 뽑아요(B 는 세 층 두께 23.4 mm 를 한 번에). 이는 모듈 1.6 이라 0.2 mm 층이면 충분해요.",
    common=[],
    simplify=["책은 바퀴 축이 모두 세로(받침이 바닥)예요. 여기서는 틀을 세워 축이 앞을 보게 했어요(판화의 위 = 앞).",
              f"모듈을 1.6 으로 해서 축 사이가 레고 구멍 4칸(32 mm)이에요. E 는 전위 {XE:.3f}, G 는 전위 {XG:.3f} 로 깎아 세 바퀴가 같은 축 거리에서 B 와 물려요(설계표 값과 같음). G 는 이끝이 뾰족해지지 않게 이끝을 {G_TIP_CUT} mm 낮췄어요.",
              "책의 E·F·G 는 핀 N 에 헐겁게 끼워 따로 돌아요. 여기서는 맨 뒤 G 를 십자 구멍으로 축에 끼우고 축이 팔의 둥근 구멍에서 G 와 함께 돌아요. E·F 는 둥근 구멍이라 축 위에서 따로 돌아요(움직임은 같음).",
              "세 바퀴가 겹쳐 앞에서는 E 만 보여요. 그래서 바퀴마다 세모 창을 뚫고, 이 끝 옆면에 펜으로 줄을 그어 돈 각을 비교해요(책에는 없음).",
              "팔 손잡이(3칸 핀)는 책에 없는 것을 더했어요."],
)


# ── 그림 ─────────────────────────────────────────────
def _scene(f, phi, title, lab=False):
    wa = world_angles(phi)
    fr, bot, left, right, top = frame(11, 15, -40, O[1] - 14 * STUD)
    f.lego(fr, "frame11x15", 0.3, 0.9, dash="4 2")
    for i in range(1, 11, 2):     # 윗변 짝수 번 = 위아래로 뚫린 옆 구멍(앞에서는 막혀 보임)
        x, y = top[i]
        f.lego(Point(x, y).buffer(2.45, 24), "frame11x15", 0.9, 0.6)
        f.line(x, y - 3.4, x, y + 3.4, "dim")
    for x in FOOT_X:             # 발 7칸 빔(앞에서 보면 끝만)
        f.lego(box(x - 3.6, bot[0][1] - 4 - STUD, x + 3.6, bot[0][1] - 4), "beam7", 0.8)
    if lab:
        hole_numbers(f, top, dy=6.2)
    bm3, _ = beam(3, O[0] - STUD, O[1])
    f.lego(bm3, "beam3_yellow", 0.6, 0.8)
    c, s = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    Mw = (O[0] + AD * c, O[1] + AD * s)
    Nw = (O[0] + 2 * AD * c, O[1] + 2 * AD * s)
    f.printed(mv(plan("A"), *O), 0.8, "hp2")
    for x, y in A_PINS:
        f.pin(O[0] + x, O[1] + y)
    f.printed(mv(rot(plan("B"), wa["B"], 0, 0), *Mw), 0.9)
    f.printed(mv(rot(plan("G"), wa["G"], 0, 0), *Nw), 0.5, "hp2")
    f.printed(mv(rot(plan("E"), wa["E"], 0, 0), *Nw), 0.95)
    bm, pts = beam(9, *O, phi)
    f.lego(bm, "beam9", 0.75)
    f.pin(*pts[7], "pin3")
    f.axle(*O, 0, key="axle6")
    f.axle(*Mw, wa["B"], key="axle4")
    f.axle(*Nw, wa["G"], key="axle4")
    f.arc_arrow(*O, 2 * AD + 22, phi + 8, phi - 22)
    Xp, _ = f.xy(O[0], O[1])
    f.text(Xp, f.oy - f.s * (O[1] + 30), title, "t", px=True)


def draw():
    out = []
    f = Fig(880, 600)
    f.text(20, 32, "504 바퀴 다섯 — A·B·E·F·G 1개씩 뽑기(모듈 1.6, B 는 세 층 두께)", "h", "start", px=True)
    xs = [110, 270, 430, 590, 750]
    for x0, name in zip(xs, "ABEFG"):
        z, x, cut = SPEC[name]
        rp, s, ra, rf = dims(z, x, cut)
        f.at(x0, 190, 3.6)
        f.printed(plan(name), 1.0, "hp2" if name == "B" else "hp")
        f.path(Point(0, 0).buffer(rp, 96), "none", C["red"], 0.7, dash="3 3")
        f.text(0, ra + 4, f"{name} {z}이", "t")
        f.text(0, -ra - 6, f"전위 {x:+.3f}", "s")
        f.text(0, -ra - 10.5, f"이끝 지름 {2 * ra:.2f}", "s")
    rows = [
        f"세 바퀴 E·F·G 가 같은 B 와 같은 축 거리 {AD:.0f} mm 에서 물리려면: cos αw = (20 + z)·m·cos 20° / (2 × {AD:.0f}),  x = (inv αw − inv 20°)·(20 + z) / (2·tan 20°).",
        f"E(21이): 이 수의 합 41 → αw = {math.degrees(AWE):.3f}°, 전위 x = {XE:.5f}(안으로 깎음).   G(19이): 합 39 → αw = {math.degrees(AWG):.3f}°, x = {XG:.5f}(바깥으로).   F(20이): x = 0.",
        f"이끝 지름 = 피치 지름 + 2·m·(1 + x): E {2 * dims(ZE, XE)[2]:.2f}, F {2 * dims(ZF, 0)[2]:.2f}, G {2 * dims(ZG, XG)[2]:.2f}(이끝 {G_TIP_CUT} 낮추기 전) — 전위로 바깥 지름이 거의 같아져요.",
        f"맞물림 길이(물림률): A–B {contact_ratio(ZB, 0, ZA, 0, ALPHA):.2f}, B–E {contact_ratio(ZB, 0, ZE, XE, AWE):.2f}, B–F {contact_ratio(ZB, 0, ZF, 0, ALPHA):.2f}, B–G {contact_ratio(ZB, 0, ZG, XG, AWG):.2f} (1 보다 커야 끊김 없이 물림).",
        "A: 가운데 둥근 구멍(축이 헛돎) + 핀 구멍 둘(틀에 박음). B·G: 십자 구멍. E·F: 둥근 구멍(따로 돎). E·F·G 의 세모 창 = 처음에 같은 쪽을 보게 맞춤. 뽑기: 눕혀서, 지지대 없음.",
    ]
    notes(f, 330, rows)
    out.append(f.save("504-parts.svg", "504 퍼거슨의 역설 기어 부품 그림"))

    f = Fig(880, 780)
    f.text(20, 32, "504 조립 — 앞에서 본 모습(틀은 흐리게, 뒤의 G 는 옅게). 팔 = 9칸 빔 1번(가운데)·5번(B)·9번(E·F·G)", "h", "start", px=True)
    f.at(225, 300, 2.3)
    _scene(f, 0.0, "처음: 세 창이 모두 오른쪽을 봄", lab=True)
    f.label(O[0] - STUD, O[1], -6, O[1] - 26, "A(고정): 윗변 5·7번에 3칸 핀(뒤에 3칸 빔 받침)", "end")
    f.at(660, 300, 2.3)
    _scene(f, -90.0, f"팔을 시계로 90°: 앞의 E 창은 {90 / ZE:.1f}°만 돎")
    y = notes(f, 480, [
        "층(뒤 → 앞): 11×15 틀 → 3칸 빔 받침 → A·G·B(뒤 층) → F·B(가운데 층) → E·B(앞 층) → 9칸 빔 팔 → 부시. 가운데 6칸 축은 틀 앞면에서 시작(윗변 6번은 옆 구멍), A 앞에 부시 2개.",
        "틀 윗변·아랫변은 홀수 번만 앞뒤로 뚫림(짝수 번은 위아래로 뚫린 옆 구멍). 발: 아랫변 2·10번 옆 구멍에 핀을 아래로, 7칸 빔 둘을 앞뒤로 눕힘.",
        f"팔 한 바퀴: F 0°(늘 그대로), E 팔과 같은 쪽으로 {360 / ZE:.3f}°, G 반대쪽으로 {360 / ZG:.3f}°, B 는 팔의 두 배. E 는 팔 21바퀴, G 는 19바퀴에 한 바퀴.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", f"{k}", "1개", plan(k)) for k in "ABEFG"])
    out.append(f.save("504-assembly.svg", "504 퍼거슨의 역설 기어 조립 그림"))
    return out


def check():
    gs = {k: gear(k) for k in "ABEFG"}
    Mp, Np = (AD, 0.0), (2 * AD, 0.0)
    ov = {k: 0.0 for k in ("AB", "BE", "BF", "BG")}
    gap = {k: [9e9, 0.0] for k in ov}
    for phi in np.arange(0, 360, 0.6):
        a = arm_angles(phi)
        Ag = rot(gs["A"], a["A"], 0, 0)
        Bg = mv(rot(gs["B"], a["B"], 0, 0), *Mp)
        for k, other in (("AB", Ag), ("BE", mv(rot(gs["E"], a["E"], 0, 0), *Np)), ("BF", mv(rot(gs["F"], a["F"], 0, 0), *Np)),
                         ("BG", mv(rot(gs["G"], a["G"], 0, 0), *Np))):
            ov[k] = max(ov[k], Bg.intersection(other).area)
            d = Bg.distance(other)
            gap[k][0], gap[k][1] = min(gap[k][0], d), max(gap[k][1], d)
    w0, w1 = world_angles(0.0), world_angles(360.0)
    turnE, turnF, turnG = w1["E"] - w0["E"], w1["F"] - w0["F"], w1["G"] - w0["G"]
    turnB = w1["B"] - w0["B"]
    # 이끝 두께, 이끝 ~ 상대 이뿌리 틈
    tips = {k: CM.tip_thickness(SPEC[k][0], M, s=dims(*SPEC[k])[1], ra=dims(*SPEC[k])[2]) for k in "ABEFG"}
    clr = []
    for k in "AEFG":
        clr.append(AD - dims(*SPEC["B"])[2] - dims(*SPEC[k])[3])
        clr.append(AD - dims(*SPEC[k])[2] - dims(*SPEC["B"])[3])
    crs = [contact_ratio(ZB, 0, ZA, 0, ALPHA), contact_ratio(ZB, 0, ZE, XE, AWE), contact_ratio(ZB, 0, ZF, 0, ALPHA), contact_ratio(ZB, 0, ZG, XG, AWG)]
    # 팔이 도는 동안 바퀴가 틀 아랫변(바닥)에 닿지 않음: N 바퀴 아래 끝
    low = O[1] - 2 * AD - max(dims(*SPEC[k])[2] for k in "EFG")
    w_a = min_wall(plan("A"))
    w_e = min_wall(plan("E"))
    bad3, worst3, n3 = overlaps3d()
    ax6 = SP_Y[1] - SP_Y[0] + T + 2 * STUD + (ARM_Y[1] - ARM_Y[0]) + STUD      # 받침 빔 + A + 부시 2 + 팔 + 부시
    stack = LAY["E"] - THK["E"] - ARM_Y[1]                                      # E 앞면 ~ 팔 뒷면 틈
    front = min(HANDLE[0], AX6[0])
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    return [
        FRAME.check_row(inserts()),      # 앞뒤로 꽂는 핀은 앞뒤로 뚫린 구멍(홀수 번)에만, 발 핀은 위아래로 뚫린 옆 구멍에(holes.py)
        ("가운데 축은 틀에 꽂지 않음(윗변 6번 = 위아래로 뚫린 옆 구멍)", FRAME.hole_dir("윗변", 6) == "z" and AX6[1] <= FR_Y[0] + 1e-9,
         f"6칸 축 y {AX6[0]:.0f} ~ {AX6[1]:.0f}: 뒤 끝이 틀 앞면(y {FR_Y[0]:.0f})에 닿아 멈춤, 앞 끝은 부시"),
        ("레고·바퀴끼리 겹치지 않음(입체, 팔 0° 자세)", not bad3,
         "; ".join(bad3[:6]) if bad3 else f"입체 {n3}개 짝마다 겹친 부피 최대 {worst3:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("축·핀 길이: 가운데 6칸 / M·N 4칸 / A 고정 3칸 핀", 0 <= (AX6[1] - AX6[0]) - ax6 <= 0.5 and 0 <= (AX4[1] - AX4[0]) - (3 * T + STUD) <= 0.8
         and APIN[1] - APIN[0] == 3 * STUD,
         f"6칸 {AX6[1] - AX6[0]:.0f}(받침 8 + A 7.8 + 부시 16 + 팔 8 + 부시 8), 4칸 {AX4[1] - AX4[0]:.0f}(B 23.4 + 팔 8), 3칸 핀 24(틀 8 + 받침 8 + A 8)"),
        ("E·F·G 겹쳐 쌓기 / E 앞면 ~ 팔", -1e-9 <= stack <= 1.0, f"G·F·E 7.8 씩 뒤에서 쌓음, E 앞면 ~ 팔 뒷면 틈 {stack:.1f} mm"),
        ("세운 틀이 서 있음: 7칸 빔 발 둘이 앞뒤로 받침", f0 <= -30 and f1 >= FR_Y[1] + 4 and FOOT_X[1] - FOOT_X[0] >= 6 * STUD
         and FOOT_PIN[1] - FOOT_PIN[0] == 2 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(틀 y 0~8, 바퀴 묶음 y −8 ~ −32, 가장 앞 손잡이 {front:.0f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm, 발 핀 2칸"),
        ("전위 계산(축 거리 32 에서 B 와 물림)", abs(XE + 0.44930) < 2e-4 and abs(XG - 0.54458) < 2e-4,
         f"E x = {XE:.5f}(αw {math.degrees(AWE):.3f}°), G x = {XG:.5f}(αw {math.degrees(AWG):.3f}°) — 설계표 −0.44930 / +0.54458"),
        ("바깥 지름이 거의 같아짐(E·F·G)", max(dims(*SPEC[k][:2])[2] for k in "EF") - min(dims(*SPEC[k][:2])[2] for k in "EF") < 0.15,
         f"이끝 반지름 E {dims(ZE, XE)[2]:.3f}, F {dims(ZF, 0)[2]:.3f}, G {dims(ZG, XG)[2]:.3f}(→ 낮춤 {dims(ZG, XG, G_TIP_CUT)[2]:.3f})"),
        ("팔 한 바퀴(600 자세) 겹침 없음: A–B / B–E / B–F / B–G", max(ov.values()) < 1e-4, " / ".join(f"{ov[k]:.5f}" for k in ov) + " mm²"),
        ("물림 틈(가장 가까운 거리)", all(0.03 <= gap[k][0] and gap[k][1] < 0.6 for k in gap), " / ".join(f"{k} {gap[k][0]:.2f}~{gap[k][1]:.2f}" for k in gap) + " mm"),
        ("팔 한 바퀴에 돈 각: E 앞으로·F 제자리·G 뒤로", abs(turnE - 360 / 21) < 1e-6 and abs(turnF) < 1e-6 and abs(turnG + 360 / 19) < 1e-6,
         f"E {turnE:+.3f}° (= 360/21), F {turnF:+.3f}°, G {turnG:+.3f}° (= −360/19), B {turnB:+.0f}°"),
        ("E 는 팔 21바퀴, G 는 19바퀴에 한 바퀴", abs(21 * turnE - 360) < 1e-6 and abs(19 * turnG + 360) < 1e-6, f"21 × {turnE:.4f} = {21 * turnE:.2f}°, 19 × {turnG:.4f} = {19 * turnG:.2f}°"),
        ("물림률 1 넘음(A–B / B–E / B–F / B–G)", min(crs) > 1.1, " / ".join(f"{c:.2f}" for c in crs)),
        ("이끝 두께(뾰족하지 않음)", min(tips.values()) >= 0.5, " / ".join(f"{k} {tips[k]:.2f}" for k in "ABEFG") + " mm"),
        ("이끝 ~ 상대 이뿌리 틈", min(clr) >= 0.15, f"가장 작은 틈 {min(clr):.2f} mm"),
        ("팔이 아래로 와도 바퀴가 틀 아래 끝 위", low > O[1] - 14 * STUD - 3.6 + 1, f"바퀴 아래 끝 y {low:.1f} (틀 아랫변 {O[1] - 14 * STUD - 3.6:.1f})"),
        ("살 두께: A 구멍 사이 / E 구멍·창 둘레", w_a >= 2.0 and w_e >= 2.0, f"{w_a:.2f} / {w_e:.2f} mm"),
    ]
