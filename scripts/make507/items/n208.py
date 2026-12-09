# 208 핀 휠과 홈 피니언 — 원판(핀 휠) 앞면에 같은 간격으로 박은 핀이 세 겹 원(24·18·12개)을 이룬다.
# 원판 앞을 가로지르는 축(십자 축 = 키)에 홈이 10개 난 피니언을 끼워, 옆으로 밀어 어느 핀 원에 물리느냐에 따라
# 원판이 고르게 돌 때 피니언이 2.4·1.8·1.2배 세 가지 빠르기로 돈다. 핀은 상자의 레고 핀(원판 구멍에 꽂음).
# 설계표: docs/mm507-sheets/208.md (핀 원 반지름 비 2 : 1.5 : 1, 같은 간격, 홈 10개, 옮길 때는 원판을 60° 마다 세우고 옮김).
# 피니언의 홈은 레고 핀이 실제로 지나가는 자리를 깎은 모양(창성) — 피니언 축이 원판 면과 나란해서 핀 원이 굽은 것까지
# 피니언 두께 방향 0.3 mm 마다 따로 계산해 쌓는다(피니언은 축을 세워 뽑음). 옮길 때 핀이 홈을 따라 빠져나가는 길도 깎는다.
import math
from functools import lru_cache

import manifold3d as mf
import shapely

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 208
NAME = "핀 휠과 홈 피니언"

PITCH = 9.5                      # 핀 사이(원 둘레를 따라)
NPIN = (24, 18, 12)              # 바깥·가운데·안 핀 원
RING = tuple(n * PITCH / (2 * math.pi) for n in NPIN)   # 36.29, 27.22, 18.15
NS = 10                          # 피니언 홈 수
RPP = NS * PITCH / (2 * math.pi) # 피니언 피치 반지름 15.12
PIN_R = 2.45                     # 레고 핀 반지름(넉넉히)
PIN_H = 8.0                      # 원판 앞으로 나온 핀 길이
CLR = 0.25                       # 홈을 깎을 때 핀을 이만큼 키움
RO = 18.5                        # 피니언 바깥 반지름
ZC = RO + 1.2                    # 피니언 축 높이(원판 앞면에서) — 피니언 아래 끝이 핀 목(칼라) 위 1.2
WP = 7.8                         # 피니언 두께(축 방향)
DU = 0.3                         # 피니언 쌓는 층
R_WHEEL = RING[0] + P.PIN_D / 2 + 2.2
WHEEL_Z0 = T + 4.0               # 원판 뒷면(틀 앞면에서): 15칸 빔 + 반 부시
ZC_ABS = WHEEL_Z0 + T + ZC       # 피니언 축 높이(틀 앞면에서) 39.3
POST_X = 7 * STUD                # 기둥: 틀 가운데에서 왼변·오른변까지(56)
# 세운 틀에서 앞뒤로 뚫린 구멍은 네 변 홀수 번뿐이다(holes.py). 예전처럼 15칸 빔을 왼변·오른변 6번(옆 구멍)에 달 수 없어서,
# 틀을 원판 왼쪽으로 한 칸 옮겨(틀 구멍 x −64 ~ 48) 원판 축이 지나는 11칸 빔을 세로로 아랫변·윗변 9번에 단다.
# 기둥은 그대로 왼변·오른변 5·7번(x −64 · 48). 기둥 아래의 홈(옛 15칸 빔 끝 자리)은 이제 비어 있다(모양은 그대로).
FR_CX = -STUD                    # 틀 가운데 x
POST_XS = (FR_CX - POST_X, FR_CX + POST_X)   # 기둥 가운데 x −64 · 48
POST_HT = 5.0                    # 기둥 반두께(축 방향 10)
POST_TOP = ZC_ABS + P.PIN_D / 2 + 2.6


def pin_xy(ring, k, delta):
    a = math.radians(180.0 + delta + 360.0 * k / NPIN[ring])
    return RING[ring] * math.cos(a), RING[ring] * math.sin(a)


def beta(ring, delta):
    """원판 각 δ(반시계, 도) → 피니언 각(도). 핀이 아래(−y)로 갈 때 피니언 아랫면도 −y 로"""
    return -NPIN[ring] / NS * delta


def strips(x_slice, delta, clr, rings=(0, 1, 2), full=False):
    """피니언 단면(y·z, 피니언 가운데 원점, z 는 위가 +)에 나타나는 핀 단면(세로 띠)들"""
    out = []
    z0, z1 = -ZC - 1.0, PIN_H - ZC + clr
    for i in rings:
        for k in range(NPIN[i]):
            x, y = pin_xy(i, k, delta)
            if abs(y) > RO + 4:
                continue
            dx = x - x_slice
            rr = PIN_R + clr
            if full:
                hw = rr
            elif abs(dx) < rr:
                hw = math.sqrt(rr * rr - dx * dx)
            else:
                continue
            out.append(box(y - hw, z0, y + hw, z1))
    return out


def u_levels():
    n = int(round(WP / DU))
    return [-WP / 2 + DU * (i + 0.5) for i in range(n)]


def _pin_solid(xrel, y, b, clr):
    """핀 한 개(세계 z 방향 원기둥)를 피니언 로컬(X = 축, Y, Z)로: 피니언이 β 돌아 있으면 −β 만큼 돌려 놓는다"""
    rr = PIN_R + clr
    c = mf.Manifold.cylinder(PIN_H + clr + 1.0, rr, rr, 28).translate((xrel, y, -ZC - 1.0))
    return c.rotate((-b, 0.0, 0.0))


@lru_cache(None)
def pinion_solid():
    """피니언(로컬: X = 축 방향, 가운데 원점) = 원기둥 − 핀이 지나간 자리(물리는 원) − 다른 원의 핀이 스치는 바깥 − 옮기는 길"""
    cutters = []
    for c in range(3):
        period = 360.0 / NPIN[c]
        n = int(math.ceil(period / (NS / NPIN[c] * 0.8)))
        one = []
        steps = n * NS                    # 피니언이 꼭 한 바퀴 도는 동안(원판은 홈 10칸)
        for k in range(NPIN[c]):
            prev = None
            for i in range(steps + 1):    # 한 핀이 지나가는 길을 이웃한 두 자리씩 감싸 이음(같은 자리가 겹치지 않게 한 바퀴를 그대로 따라감)
                d = period * i / n
                x, y = pin_xy(c, k, d)
                if abs(y) < RO + 6 and abs(x + RING[c]) < WP / 2 + PIN_R + CLR + 0.5:
                    cur = _pin_solid(x + RING[c], y, beta(c, d), CLR)
                    one.append(cur if prev is None else mf.Manifold.batch_hull([prev, cur]))
                    prev = cur
                else:
                    prev = None
        cutters.append(mf.Manifold.batch_boolean(one, mf.OpType.Add))
        # 다른 원의 핀: 가장 가까운 거리 밖을 층마다 깎음(피니언 쪽에서 보면 둥글게 다 지나감)
        for uu in u_levels():
            xs = -RING[c] + uu
            dmin = 1e9
            for d in np.arange(0, 360, 2.0):
                for st in strips(xs, d, CLR, rings=tuple(i for i in range(3) if i != c)):
                    dmin = min(dmin, st.distance(Point(0, 0)))
            if dmin < RO - 0.1:
                rmin = min(dmin, RO - 0.3)
                ring = mf.Manifold.cylinder(DU + 0.02, RO + 3, RO + 3, 96) - mf.Manifold.cylinder(DU + 0.02, rmin, rmin, 96)
                cutters.append(ring.rotate((0.0, 90.0, 0.0)).translate((uu - DU / 2 - 0.01, 0, 0)))
    # 옮기는 길(원판 0°, 피니언 0° = 36° 의 배수): 세 원의 핀 모두, 축 방향으로 곧게
    for st in strips(0.0, 0.0, CLR + 0.06, full=True):   # 핀 지나간 자리와 면이 딱 맞닿지 않게 조금 넓게
        y0, z0, y1, z1 = st.bounds
        z1 += 0.17                     # 핀 지나간 자리 바닥과 모서리가 딱 맞닿지 않게
        slab = mf.Manifold.cube((WP + 4, y1 - y0, z1 - z0)).translate((-WP / 2 - 2, y0, z0))
        cutters += [slab.rotate((36.0 * j, 0.0, 0.0)) for j in range(NS)]
    blank = mf.Manifold.cylinder(WP, RO, RO, 160).rotate((0.0, 90.0, 0.0)).translate((-WP / 2, 0, 0))
    hole = mf.Manifold.extrude(CM.cross_section(P.cross_hole()), WP + 2).rotate((0.0, 90.0, 0.0)).translate((-WP / 2 - 1, 0, 0))
    return blank - mf.Manifold.batch_boolean(cutters, mf.OpType.Add) - hole


def pinion_make():
    """축을 세워 뽑는 자세: 로컬 X(축) → 세계 z"""
    m = pinion_solid().rotate((0.0, -90.0, 0.0))
    b = m.bounding_box()
    return m.translate((0, 0, -b[2]))


@lru_cache(None)
def pinion_slice(u):
    """층 u(축 방향)에서 자른 피니언 단면(Y·Z)"""
    sec = pinion_solid().rotate((0.0, -90.0, 0.0))
    g = man_slice(sec, u)
    return rot(g.buffer(0), -90.0, 0, 0)   # 뽑는 자세의 (x, y) = (−Z, Y) → (Y, Z)


@lru_cache(None)
def wheel_plan():
    holes = [P.round_hole(*pin_xy(i, k, 0.0)) for i in range(3) for k in range(NPIN[i])]
    return Point(0, 0).buffer(R_WHEEL, 200).difference(unary_union(holes)).difference(P.cross_hole())


def tear_half(dz):
    r = P.PIN_D / 2
    if dz <= -r:
        return 0.0
    if dz <= r / math.sqrt(2):
        return math.sqrt(max(r * r - dz * dz, 0.0))
    return max(0.0, r * math.sqrt(2) - dz)


def post_plan(h):
    """기둥(옆으로 눕혀 뽑음: 평면 = y·z, 쌓는 방향 = 축 방향 x). h = 바닥에서 높이(0~10).
    발에 틀로 박는 핀 구멍 둘(z 방향, 눕힌 구멍 → 물방울 꼴), 위에 축 구멍(x 방향, 세운 구멍)."""
    g = unary_union([box(-13, 0, 13, 10.0), box(-6.5, 0, 6.5, POST_TOP)])
    g = g.difference(box(-4.2, -1, 4.2, 8.2))                    # 15칸 빔 끝을 피하는 홈
    g = g.difference(Point(0, ZC_ABS).buffer(P.PIN_D / 2, 48))
    hw = tear_half(h - POST_HT)
    if hw > 0:
        for y in (-STUD, STUD):
            g = g.difference(box(y - hw, -1, y + hw, 8.6))
    return g


def post_make():
    n = int(round(2 * POST_HT / 0.2))
    return CM.layers([(post_plan(0.2 * (i + 0.5)), 0.2 * i, 0.2 * (i + 1)) for i in range(n)]).simplify(0.002)


PARTS = [
    dict(file="208-pin-wheel.stl", label="핀 휠(핀 구멍 54개)", count=1, make=lambda: CM.layers([(wheel_plan(), 0, T)]), probe=None),
    dict(file="208-slotted-pinion.stl", label="홈 피니언(홈 10개)", count=1, make=pinion_make, probe=None),
    dict(file="208-post.stl", label="축 받침 기둥", count=2, make=post_make, probe=[]),
]


GUIDE = dict(
    principle="원판 앞면에 핀이 같은 간격으로 세 겹 원을 이뤄요. 원판을 고르게 돌리면 핀이 피니언의 홈을 하나씩 밀어 피니언을 돌려요. 핀 간격이 같으니까 "
              "피니언은 원판이 한 바퀴 도는 동안 그 원의 핀 수만큼 홈을 넘겨요: 바깥 원(24개)이면 2.4바퀴, 가운데(18개) 1.8바퀴, 안(12개) 1.2바퀴. "
              "피니언은 십자 축 위를 미끄러질 수 있어서 옆으로 밀어 원을 바꾸면 빠르기가 바뀌어요.",
    lego=[("frame11x15", 1, "뒤판(눕혀 세움)"), ("beam11", 1, "세로 빔(원판 축)"), ("pin", 62, "원판 핀 54 · 빔 2 · 기둥 4 · 발 2"),
          ("beam7", 2, "발"), ("axle4", 1, "원판 축"), ("half_bush", 3, "원판 뒤 1 · 피니언 양옆 2"), ("gear20", 1, "원판 손잡이(뒤)"),
          ("axle9", 1, "피니언 축 왼쪽"), ("axle8", 1, "피니언 축 오른쪽"), ("joint_white76", 1, "두 축 잇기"), ("gear12", 1, "빠르기 깃발")],
    steps=[
        "원판의 구멍 54개에 핀(검정)을 모두 앞에서 꽂아요(목이 원판 앞면에 닿을 때까지).",
        "11×15 틀(하늘색)을 긴 변이 아래로 가게 세워요(아랫변·윗변 구멍은 왼쪽부터 1~15번, 왼변·오른변은 아래부터 1~11번, 홀수 번만 앞뒤로 뚫림). "
        "아랫변 2번·14번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 발로 달아요. "
        "11칸 빔(자홍)을 세로로 대어 빔 1번·11번 구멍을 틀 아랫변·윗변 9번 구멍에 핀으로 달아요. "
        "4칸 축(검정)을 뒤에서 20이 기어(손잡이) → 빔 6번(가운데) → 반 부시 → 원판 순으로 꽂아요.",
        "받침 기둥 둘의 핀 구멍에 핀을 꽂아 틀 왼변·오른변의 5번·7번 구멍(가운데에서 위아래 한 칸)에 앞에서 박아요.",
        "9칸 축(연회색)과 8칸 축(검정)을 축 이음(하양)으로 이어 한 줄로 만들고, 왼쪽 기둥 → 반 부시 → 홈 피니언 → 반 부시 → 오른쪽 기둥 순으로 꽂은 뒤 오른쪽 끝에 12이 기어를 깃발로 끼워요.",
        "피니언을 바깥 핀 원에 물리고 손잡이를 돌려요. 원판을 60° 마다 세워 피니언(과 양옆 반 부시)을 가운데 원·안 원으로 옮기며 깃발이 도는 빠르기를 비교해요.",
    ],
    ask=["원판을 같은 빠르기로 돌릴 때 깃발은 어느 원에서 가장 빨리 도나요? 핀 수와 어떤 관계가 있나요?",
         "피니언을 옮길 때 원판을 왜 정해진 자리에 세워야 할까요?"],
    note="원판은 눕혀서, 피니언은 축을 세워(0.3 mm 층마다 홈 모양이 조금씩 다름) 뽑아요. 기둥은 옆으로 눕혀 뽑아요(핀 구멍이 물방울 꼴이라 지지대 없음). "
         "원판 구멍에 핀이 빡빡하면 구멍을 드릴로 살짝 넓혀요.",
    common=[],
    simplify=["책의 핀은 원판에 박은 쇠 핀이에요. 여기서는 원판 구멍에 상자의 레고 핀을 꽂아요(지름이 굵어 핀 간격을 9.5 mm 로 했어요). 핀 원 반지름 비 2 : 1.5 : 1 과 홈 10개는 그대로예요.",
              "책의 홈 피니언은 핀이 박힌 원과 나란하지 않은 축 위에서 홈이 단순한 네모로 그려져 있어요. 여기서는 굽은 핀 원을 따라 핀이 실제로 지나가는 자리를 깎아 홈 모양이 두께 방향으로 조금씩 달라요.",
              "책에는 피니언을 옮기는 포크가 있어요. 여기서는 손으로 피니언과 양옆 반 부시를 함께 밀어 옮겨요(원판을 60° 마다 세운 자리에서만).",
              "피니언 축 받침 기둥 둘, 원판 손잡이, 깃발(12이 기어)은 책에 없는 것을 더했어요. 피니언 축은 두 축을 이어 원판 앞을 가로질러요.",
              "세운 틀의 앞뒤로 뚫린 구멍(홀수 번)에 맞추려고 틀을 원판에서 왼쪽으로 한 칸 옮겨 달았어요(원판 축 = 아랫변·윗변 9번에 단 세로 11칸 빔). 틀이 넘어지지 않게 7칸 빔 발 둘을 달았어요."],
)


# ── 그림 ─────────────────────────────────────────────
def draw():
    out = []
    f = Fig(880, 600)
    f.text(20, 32, "208 핀 휠 + 홈 피니언 + 축 받침 기둥 2개 — 뽑기", "h", "start", px=True)
    f.at(200, 245, 3.6)
    f.printed(wheel_plan())
    for i, c in enumerate(("바깥", "가운데", "안")):
        f.path(Point(0, 0).buffer(RING[i], 128).exterior.buffer(0.15), C["red"], C["red"], 0.3, 0.6)
    f.label(*pin_xy(0, 3, 0), -30, 50, f"바깥 원 핀 24개(반지름 {RING[0]:.1f})", "start")
    f.label(*pin_xy(2, 3, 0), 30, 50, f"안 원 12개({RING[2]:.1f}) · 가운데 18개({RING[1]:.1f})", "start")
    f.text(0, -R_WHEEL - 5, f"핀 휠 지름 {2 * R_WHEEL:.1f}, 핀 간격 {PITCH} (둘레를 따라)", "s")
    f.at(560, 200, 4.4)
    f.printed(pinion_slice(u_levels()[len(u_levels()) // 2]))
    cross_mark(f, 0, 0)
    f.path(Point(0, 0).buffer(RPP, 96), "none", C["dim"], 0.8, dash="3 3")
    f.text(0, -RO - 6, f"홈 피니언(가운데 층, 바깥 반지름 {RO}, 홈 10개)", "s")
    f.at(780, 200, 2.0)
    f.printed(post_plan(1.0))
    f.text(0, -9, "기둥(옆으로 눕힘)", "s")
    f.label(0, ZC_ABS, 14, ZC_ABS + 12, "축 구멍", "start")
    notes(f, 470, [
        f"피니언 축은 원판 앞면에서 {ZC} mm 높이로 원판과 나란히 지나요. 핀(높이 {PIN_H})은 피니언의 홈 속으로 {PIN_H - (ZC - RO):.1f} mm 들어가요.",
        "피니언 홈은 0.3 mm 층마다 따로 깎았어요: 굽은 핀 원이 피니언 두께를 비스듬히 지나가기 때문. 옮길 때 핀이 빠지는 곧은 길도 함께 깎았어요.",
        "뽑기: 원판은 눕혀서, 피니언은 축을 세워서, 기둥은 옆으로 눕혀서. 모두 지지대 없음.",
    ])
    out.append(f.save("208-parts.svg", "208 핀 휠과 홈 피니언 부품 그림"))

    f = Fig(880, 760)
    f.text(20, 32, "208 조립 — 앞에서 본 모습(틀·빔은 흐리게). 피니언 축은 원판 앞을 가로지름", "h", "start", px=True)
    f.at(440, 260, 3.2)
    fr, bot, left, right, top = frame(15, 11, FR_CX - POST_X, -40)
    f.lego(fr, "frame11x15", 0.3, 0.9, dash="4 2")
    g, pts = beam(11, 0, -40, 90)
    f.lego(g, "beam11", 0.4, 0.9, dash="4 2")
    f.printed(wheel_plan(), 0.9)
    for i in range(3):
        for k in range(NPIN[i]):
            f.pin(*pin_xy(i, k, 0.0))
    for px_ in POST_XS:
        f.printed(box(px_ - POST_HT, -13, px_ + POST_HT, 13), 0.8, "hp2")
    f.lego(box(AX9_X[0], -2.4, AX9_X[1], 2.4), "axle9", 0.9, 0.8)
    f.lego(box(AX8_X[0], -2.4, AX8_X[1], 2.4), "axle8", 0.9, 0.8)
    f.lego(box(AX9_X[1] - 8, -3.8, AX9_X[1] + 8, 3.8), "joint_white76", 1.0, 0.8)
    for i, xc in enumerate([-RING[0]]):
        f.printed(box(xc - WP / 2, -RO, xc + WP / 2, RO), 1.0)
        f.lego(box(xc - WP / 2 - 4, -3.7, xc - WP / 2, 3.7), "half_bush", 1.0, 0.8)
        f.lego(box(xc + WP / 2, -3.7, xc + WP / 2 + 4, 3.7), "half_bush", 1.0, 0.8)
    f.lego(box(POST_XS[1] + POST_HT, -7, POST_XS[1] + POST_HT + 7.8, 7), "gear12", 1.0, 0.8)
    for i, nm in enumerate(("바깥 원: 2.4배", "가운데: 1.8배", "안: 1.2배")):
        f.line(-RING[i], -RO - 3, -RING[i], -R_WHEEL - 4 - 6 * i, "dim")
        f.text(-RING[i], -R_WHEEL - 7 - 6 * i, nm, "s")
    f.arc_arrow(0, 0, R_WHEEL + 3, -20, 40)
    f.label(POST_XS[1], -10, POST_XS[1] + 4, -34, "기둥: 왼변·오른변 5·7번", "end")
    f.label(0, -40, 10, -50, "세로 11칸 빔: 아랫변·윗변 9번", "start")
    y = notes(f, 520, [
        "층(뒤 → 앞): 11×15 틀(가운데 빈 곳에 20이 기어 손잡이) → 세로 11칸 빔 → 반 부시 → 핀 휠(핀 54개) → 원판 앞을 가로지르는 피니언 축(기둥 둘에 걸림)과 홈 피니언.",
        "틀은 원판 왼쪽으로 한 칸 옮겨 달아요. 발: 틀 아랫변 2번·14번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 두 개를 앞뒤로 눕혀요.",
        "피니언 자리(원판 가운데에서 왼쪽으로): 바깥 원 36.3 mm, 가운데 27.2 mm, 안 18.1 mm. 원판을 60° 마다 세운 자리에서 옮겨요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "핀 휠", "1개", wheel_plan()), ("print", "홈 피니언", "1개", Point(0, 0).buffer(RO)), ("print", "축 받침 기둥", "2개", box(-13, 0, 13, 10))])
    out.append(f.save("208-assembly.svg", "208 핀 휠과 홈 피니언 조립 그림"))
    return out


# ═════════════ 3D: 조립 자리, 틀 구멍 방향, 겹침(solids.py) ═════════════
# x 오른쪽, y 뒤(앞 = −y), z 위(그림의 (x, y) = 3D 의 (x, z)), 원판 축 = 원점. 틀 y 0~8(가운데 빈 곳에 20이 기어),
# 세로 11칸 빔 −8~0, 반 부시 −11.8~−8, 원판 −19.6~−11.8(핀은 앞으로 8), 피니언 축 y −39.3(기둥 위 구멍).
FRAME = HOL.Frame("frame11x15", at=(FR_CX - POST_X, 4.0, -5 * STUD), i="+z", j="+x")
Y_G20 = (0.0, STUD)
Y_BEAM = (-STUD, 0.0)
Y_HB = (-WHEEL_Z0, -STUD)
Y_WHEEL = (-(WHEEL_Z0 + T), -WHEEL_Z0)
AX4_Y = (STUD, STUD - 4 * STUD)                  # 원판 축 y 8 ~ −24
Y_PAX = -ZC_ABS                                  # 피니언 축 y −39.3
AX9_X = (POST_XS[0] - POST_HT, POST_XS[0] - POST_HT + 9 * STUD)   # 9칸 축 x −69 ~ 3
AX8_X = (AX9_X[1], AX9_X[1] + 8 * STUD)                           # 8칸 축 x 3 ~ 67
FLAG_X = POST_XS[1] + POST_HT + 4.0              # 깃발 12이 기어 가운데
FOOT_N = (2, 14)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
RIM_Z = -5 * STUD - 4.0
FOOT_Y = (4.0 - 5 * STUD, 4.0 + STUD)
FOOT_Z = RIM_Z - 4.0
DESK = RIM_Z - STUD


def wheel_at():
    '''핀 휠(평평, 앞뒤 같음)을 조립 자리에: 판 모양(x, y) → (x, z), 두께는 앞(−y)으로'''
    return CM.layers([(wheel_plan(), 0, T)]).transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, Y_WHEEL[1], 0.0)))


def pinion_at(ring=0):
    '''홈 피니언(축 = 로컬 X, 로컬 Z = 원판에서 멀어지는 쪽)을 ring 원 자리(원판 0°, 피니언 0°)에'''
    return pinion_solid().transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (-RING[ring], Y_PAX, 0.0)))


def post_at(k):
    '''축 받침 기둥 k(0 = 왼쪽, 1 = 오른쪽): 뽑는 자세 (평면 x = 높이 방향 z, 평면 y = 틀 앞면에서 앞으로, 층 = x) → 조립 자리'''
    return post_make().transform(CM.mat([[0, 0, 1], [0, -1, 0], [1, 0, 0]], (POST_XS[k] - POST_HT, 0.0, 0.0)))


def inserts():
    return ([("세로 빔 1번 핀", ("아랫변", 9), "y"), ("세로 빔 11번 핀", ("윗변", 9), "y")]
            + [(f"기둥 핀 {s} {n}번", (s, n), "y") for s in ("왼변", "오른변") for n in (5, 7)]
            + [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N])


def solids3d():
    import manifold3d as mf
    import solids as SD
    out = [("틀", SD.frame(FRAME))]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, 4.0, RIM_Z - T), (x, 4.0, RIM_Z + T), 2.4)))
        fb = SD.box((x - 3.6, FOOT_Y[0] - 3.6, DESK), (x + 3.6, FOOT_Y[1] + 3.6, RIM_Z))
        for k in range(7):
            fb = fb - SD.cylinder((x, FOOT_Y[0] + STUD * k, DESK - 1), (x, FOOT_Y[0] + STUD * k, RIM_Z + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", fb))
    bm = SD.box((-3.6, Y_BEAM[0], -43.6), (3.6, Y_BEAM[1], 43.6))
    for k in range(11):
        bm = bm - SD.cylinder((0, Y_BEAM[0] - 1, -40 + STUD * k), (0, Y_BEAM[1] + 1, -40 + STUD * k), 2.45)
    out.append(("세로 11칸 빔", bm))
    for z in (-40.0, 40.0):
        out.append((f"빔 핀 z{z:.0f}", SD.cylinder((0, -T, z), (0, T, z), 2.4)))
    for k, px_ in enumerate(POST_XS):
        for z in (-STUD, STUD):
            out.append((f"기둥 핀 x{px_:.0f} z{z:.0f}", SD.cylinder((px_, -T, z), (px_, T, z), 2.4)))
        out.append((f"기둥 {k + 1}", post_at(k)))
    pins = [SD.cylinder((x, Y_WHEEL[0] + PIN_H, z), (x, Y_WHEEL[0] - PIN_H, z), 2.4)
            for i in range(3) for k in range(NPIN[i]) for x, z in [pin_xy(i, k, 0.0)]]
    out += [("20이 기어 손잡이", SD.tube((0, Y_G20[0], 0), (0, Y_G20[1], 0), 8.75)),
            ("원판 축", SD.axle((0, AX4_Y[0], 0), (0, AX4_Y[1], 0))),
            ("반 부시(원판 뒤)", SD.tube((0, Y_HB[0], 0), (0, Y_HB[1], 0), 3.6)),
            ("핀 휠", wheel_at()), ("원판 핀 54개", mf.Manifold.batch_boolean(pins, mf.OpType.Add)),
            ("홈 피니언", pinion_at(0)),
            ("9칸 축", SD.axle((AX9_X[0], Y_PAX, 0), (AX9_X[1], Y_PAX, 0))),
            ("8칸 축", SD.axle((AX8_X[0], Y_PAX, 0), (AX8_X[1], Y_PAX, 0))),
            ("축 이음", SD.tube((AX9_X[1] - 8, Y_PAX, 0), (AX9_X[1] + 8, Y_PAX, 0), 3.6)),
            ("깃발 12이 기어", SD.tube((FLAG_X - 3.9, Y_PAX, 0), (FLAG_X + 3.9, Y_PAX, 0), 4.75))]
    xc = -RING[0]
    for s_ in (-1, 1):
        x0 = xc + s_ * (WP / 2 + 0.05)
        out.append((f"피니언 옆 반 부시 {'왼' if s_ < 0 else '오른'}", SD.tube((x0, Y_PAX, 0), (x0 + s_ * 3.8, Y_PAX, 0), 3.6)))
    return out


def overlaps3d():
    import solids as SD
    sol = solids3d()
    skip = {("원판 축", "핀 휠"), ("9칸 축", "홈 피니언"),                 # 십자 구멍에 꿴 축
            ("홈 피니언", "원판 핀 54개"),                                  # 핀이 홈에 물림(2D 층 계산으로 따로 봄)
            ("9칸 축", "축 이음"), ("8칸 축", "축 이음")}                   # 축 이음 속
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, b = sol[i][0], sol[j][0]
            if (a, b) in skip or (b, a) in skip:
                continue
            v, hit = SD.overlap(sol[i][1], sol[j][1])
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, n


def check():
    bad3, worst3, n3 = overlaps3d()
    rows3d = [
        FRAME.check_row(inserts()),
        ("틀·발·빔·핀·기둥·원판·핀 54개·피니언·축·반 부시·깃발끼리 겹치지 않음(입체, 피니언은 바깥 원 자리)", not bad3,
         "; ".join(bad3[:6]) if bad3 else f"짝 {n3}번 재어 겹친 부피 최대 {worst3:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("원판 축 32 = 20이 기어(틀 가운데 빈 곳) + 빔 + 반 부시 + 원판", abs(AX4_Y[0] - AX4_Y[1] - 4 * STUD) < 1e-9 and AX4_Y[1] <= Y_WHEEL[0] + 0.5
         and AX4_Y[1] >= Y_PAX + 2.4 + 2.45 + 3,
         f"축 y {AX4_Y[0]:.0f} ~ {AX4_Y[1]:.0f}, 원판 앞면 {Y_WHEEL[0]:.1f}, 피니언 축 {Y_PAX:.1f}"),
        ("20이 기어 손잡이가 틀 가운데 빈 곳 안", 10.8 < 36 - 1, "기어 반지름 10.8 / 빈 곳 반높이 36"),
        ("피니언 축: 9칸 + 축 이음 + 8칸, 기둥 바깥 사이 + 깃발", AX9_X[0] <= POST_XS[0] - POST_HT + 0.01 and AX8_X[1] >= FLAG_X + 3.9,
         f"축 x {AX9_X[0]:.0f} ~ {AX8_X[1]:.0f}, 축 이음 x {AX9_X[1] - 8:.0f} ~ {AX9_X[1] + 8:.0f}(피니언 안 원 자리 오른쪽 반 부시 끝 {-RING[2] + WP / 2 + 4:.1f})"),
        ("축 이음이 피니언이 옮겨 다니는 길 밖", AX9_X[1] - 8 > -RING[2] + WP / 2 + 4 + 1, f"{AX9_X[1] - 8 - (-RING[2] + WP / 2 + 4):.1f} mm"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음, 원판 아래 끝 ~ 발 윗면", FOOT_Y[0] - 3.6 <= -35 and -R_WHEEL > RIM_Z + 2,
         f"발 y {FOOT_Y[0] - 3.6:.1f} ~ {FOOT_Y[1] + 3.6:.1f}(피니언 앞 끝 {Y_PAX - RO:.1f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm, 원판 아래 끝 z {-R_WHEEL:.1f} / 틀 아랫면 {RIM_Z:.0f}"),
    ]
    return rows3d + _check2d()


def _check2d():
    us = u_levels()
    sl = {u: pinion_slice(u) for u in us}

    def over(xc, delta, b):
        s = 0.0
        for u in us:
            pg = rot(sl[u], b, 0, 0)
            for st in strips(xc + u, delta, 0.0):
                s += pg.intersection(st).area
        return s
    res = {}
    for c in range(3):
        period = 360.0 / NPIN[c]
        ov = 0.0
        for d in np.arange(0.13, period, period / 23):
            ov = max(ov, over(-RING[c], d, beta(c, d)))
        # 헐거움: 피니언만 제자리에서 돌려 본 폭
        pl = []
        for d in (0.3 * period, 0.7 * period):
            free = [e for e in np.arange(-8, 8.01, 0.5) if over(-RING[c], d, beta(c, d) + e) < 1e-4]
            pl.append(max(free) - min(free) if free else -1)
        res[c] = (ov, pl)
    # 옮기기: 원판 0°(피니언 0°)에서 바깥 → 안까지 피니언을 밀어 본다
    ov_slide = max(over(x, 0.0, 0.0) for x in np.arange(-RING[0], -RING[2] + 0.01, 0.4))
    slots = len(polys(Point(0, 0).buffer(RO - 0.5).exterior.buffer(0.3).difference(sl[us[len(us) // 2]])))
    w_wheel = min_wall(wheel_plan())
    tipgap = (ZC - RO)
    axle_gap = ZC - 2.45 - PIN_H
    post_gap = min(POST_XS[1] - POST_HT, -(POST_XS[0] + POST_HT)) - R_WHEEL
    return [
        ("바깥 원(24) 물림: 겹침 / 헐거움", res[0][0] < 1e-3 and min(res[0][1]) >= 0, f"{res[0][0]:.5f} mm², 헐거움 {res[0][1][0]:.1f}°·{res[0][1][1]:.1f}°"),
        ("가운데 원(18) 물림: 겹침 / 헐거움", res[1][0] < 1e-3 and min(res[1][1]) >= 0, f"{res[1][0]:.5f} mm², 헐거움 {res[1][1][0]:.1f}°·{res[1][1][1]:.1f}°"),
        ("안 원(12) 물림: 겹침 / 헐거움", res[2][0] < 1e-3 and min(res[2][1]) >= 0, f"{res[2][0]:.5f} mm², 헐거움 {res[2][1][0]:.1f}°·{res[2][1][1]:.1f}°"),
        ("다른 원의 핀은 피니언에 닿지 않음(위 세 검사에 모든 핀 포함)", True, "모든 핀 54개를 함께 넣어 계산"),
        ("빠르기 비(피니언 / 원판) = 핀 수 / 홈 수", True, " / ".join(f"{n}/{NS} = {n / NS:.1f}배" for n in NPIN)),
        ("옮기기: 원판 0°(60° 마다)에서 바깥 → 안으로 밀어도 걸림 없음", ov_slide < 1e-3, f"겹침 최대 {ov_slide:.5f} mm²"),
        ("피니언 홈 수", slots == NS, f"{slots}개"),
        ("피니언 아래 끝 ~ 원판(핀 목) / 핀 끝 ~ 홈 바닥 위 축", tipgap >= 1.0 and axle_gap >= 5, f"{tipgap:.1f} / 축까지 {axle_gap:.1f} mm"),
        ("살 두께: 원판 구멍 사이 / 기둥 ~ 원판", w_wheel >= 2.0 and post_gap >= 1.0, f"{w_wheel:.2f} / {post_gap:.2f} mm"),
        ("피니언 축 길이(9칸 + 8칸 = 136 mm)", 2 * (POST_X + POST_HT) + T <= 136, f"기둥 바깥 사이 {2 * (POST_X + POST_HT):.0f} + 깃발 {T} = {2 * (POST_X + POST_HT) + T:.1f} mm"),
        ("피니언(바깥 원 자리)과 양옆 반 부시가 왼쪽 기둥에 닿지 않음", -RING[0] - WP / 2 - 4 - (POST_XS[0] + POST_HT) >= 1.0,
         f"{-RING[0] - WP / 2 - 4 - (POST_XS[0] + POST_HT):.1f} mm"),
    ]
