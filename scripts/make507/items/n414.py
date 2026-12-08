# 414 소용돌이 기어와 미끄럼 피니언 — 판 A 의 앞면에 나선(소용돌이) 홈이 1¼ 바퀴 감겨 있고 홈 바닥에 지름 방향 이(랙 이)가 줄지어 있다.
# 세로 축(판 앞을 지나는 십자 축)에 끼운 피니언 B(상자 12이 기어)가 판 맨 아래에서 홈의 이를 문다. 축을 고르게 돌리면 피니언이 홈을 따라
# 축 위를 미끄러지며(십자 축 = 키) 판 가운데에서 멀어지거나 가까워진다. 맞물린 곳의 반지름이 바뀌어 판의 빠르기가 점점 줄거나(바깥으로) 는다(안으로).
# 설계표: docs/mm507-sheets/414.md (r(α) = a + b·α, 1¼ 바퀴, r_B·β = K(α) − K(α0), K = a·α + b·α²/2). 여기서는 a 12, 한 바퀴에 11.4 mm 넓어짐.
# 판의 이는 피니언(12이)을 이 법칙대로 굴리며 지나간 자리를 0.2 mm 높이마다 깎아 쌓은 모양(창성) — 프린터도 같은 층으로 쌓는다.
import math
from functools import lru_cache

import shapely

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 414
NAME = "소용돌이 기어와 미끄럼 피니언"

ZP, RB = 12, 6.0                 # 피니언 = 상자 12이 기어(피치 반지름 6)
WP = T                           # 피니언 두께(넉넉히 7.8)
A0 = 12.0                        # 나선 시작 반지름
SPAN = 11.4                      # 한 바퀴에 넓어지는 폭
BS = SPAN / (2 * math.pi)        # b
ALEN = 2.5 * math.pi             # 1¼ 바퀴
TROUGH = WP / 2 + 0.3            # 홈 반폭 4.2
WALL = SPAN - 2 * TROUGH         # 벽 두께 2.4(이웃 바퀴와 함께 씀)
BASE = 3.0                       # 판 바닥 두께
ZPITCH = BASE + 1.25             # 판 이의 피치 높이
ZTIP = BASE + 2.25               # 판 이끝
ZC = ZPITCH + RB                 # 피니언 축 높이(판 뒷면에서) 10.25
WALL_TOP = 6.6
HUB_R, HUB_TOP = 6.0, 7.0
R_PLATE = 33.5
CLR = 0.15
DZ = 0.2                         # 쌓는 층 높이
PLATE_Z0 = T                     # 판 뒷면 = 7칸 빔 앞면(틀 앞면에서 7.8)
ZC_ABS = PLATE_Z0 + ZC           # 피니언 축 높이(틀 앞면에서) 18.05
POST_Y = 5 * STUD                # 받침 기둥: 7×11 틀 윗변·아랫변(y ±40)
POST_T = 4.0                     # 기둥 축 쪽 반두께(축 방향 8)
FOOT_T = 5.0                     # 발 반두께(10, 핀 구멍 둘레 살 2.45)
FOOT_H = 8.2
POST_TOP = ZC_ABS + P.PIN_D / 2 * math.sqrt(2) + 2.2


def r_of(a):
    return A0 + BS * a


def K(a):
    return A0 * a + BS * a * a / 2


def a_of_K(k):
    return (-A0 + math.sqrt(A0 * A0 + 2 * BS * k)) / BS


A_LO = (6.0 + 1.5) / A0          # 피니언이 홈 끝(막힌 곳)에 닿기 전까지
A_HI = ALEN - (6.0 + 1.5) / r_of(ALEN)


def beta_of(a):
    """판 각 α(맞물림 자리) → 피니언 각(도). 판이 시계로 돌면(α 늘어남) 피니언 아랫면이 왼쪽(−x)으로"""
    return -math.degrees((K(a) - K(A_LO)) / RB)


def pol(r, deg):
    return (r * math.cos(math.radians(deg)), r * math.sin(math.radians(deg)))


def strip(r0, r1, a0, a1, n=None):
    """나선 띠: 각 α 에서 반지름 r(α)+r0 ~ r(α)+r1 (판 로컬 각 = −90° + α)"""
    n = n or max(16, int((a1 - a0) / 0.02))
    al = np.linspace(a0, a1, n)
    out = [pol(r_of(a) + r1, -90 + math.degrees(a)) for a in al]
    inn = [pol(max(0.5, r_of(a) + r0), -90 + math.degrees(a)) for a in al[::-1]]
    return Polygon(out + inn).buffer(0)


@lru_cache(None)
def trough():
    return strip(-TROUGH, TROUGH, 0.0, ALEN)


@lru_cache(None)
def walls():
    w = [strip(-TROUGH - WALL, -TROUGH, 0.0, ALEN), strip(TROUGH, TROUGH + WALL, 0.0, ALEN)]
    for a in (0.0, ALEN):           # 홈 양 끝 막음
        c = -90 + math.degrees(a)
        w.append(LineString([pol(r_of(a) - TROUGH - 0.1, c), pol(r_of(a) + TROUGH + 0.1, c)]).buffer(1.2, 8))
    return unary_union(w)


@lru_cache(None)
def gear_uv(clr=0.0):
    g = CM.pinion(ZP)
    return g.buffer(clr, 16) if clr else g


def foot(zs, a, clr=0.0, ext=0.0):
    """높이 zs(판 뒷면에서)에서 피니언이 차지하는 자리(세계 x·y): 피니언 단면(x·z)을 그 높이로 자른 구간 × 피니언 두께(y)"""
    g = rot(gear_uv(clr), beta_of(a), 0, 0)
    v = zs - ZC
    seg = g.intersection(LineString([(-12, v), (12, v)]))
    if seg.is_empty:
        return Polygon()
    yb = -r_of(a)
    segs = list(seg.geoms) if hasattr(seg, "geoms") else [seg]
    rects = []
    for s in segs:
        xs = [p[0] for p in s.coords]
        if max(xs) - min(xs) > 1e-6:
            rects.append(box(min(xs), yb - WP / 2 - ext, max(xs), yb + WP / 2 + ext))
    return unary_union(rects) if rects else Polygon()


def to_plate(g, a):
    """세계 → 판 로컬(판은 Ψ = −α 만큼 돌아 있음)"""
    return rot(g, math.degrees(a), 0, 0)


def gen_alphas():
    out, a = [], A_LO - 0.05
    while a <= A_HI + 0.05:
        out.append(a)
        a += math.radians(1.2) * RB / r_of(a)
    return out


@lru_cache(None)
def sweep(zs):
    return unary_union([to_plate(foot(zs, a, CLR, 0.05), a) for a in gen_alphas()])


def zlevels():
    return [round(BASE + DZ * (i + 0.5), 4) for i in range(int(round((WALL_TOP - BASE) / DZ)))]


@lru_cache(None)
def plate_slice(zs):
    """한 층: 벽 + (이끝 아래면) 홈 바닥의 이 − 피니언이 지나간 자리. 아래층 안에 들도록 자르고 아주 작은 조각은 버린다(떠 있는 조각 없음)"""
    hub = Point(0, 0).buffer(HUB_R, 64)
    g = walls()
    if zs <= ZTIP:
        g = g.union(trough())
    g = g.difference(sweep(zs)).union(hub).intersection(Point(0, 0).buffer(R_PLATE, 160))
    g = g.buffer(-0.03, 8).buffer(0.03, 8).simplify(0.01).difference(P.cross_hole())
    zl = zlevels()
    i = zl.index(zs)
    if i > 0:
        g = shapely.intersection(shapely.make_valid(g), plate_slice(zl[i - 1]).buffer(-0.012, 4), grid_size=0.005)   # 아래층보다 아주 조금 안쪽(맞닿는 면이 겹치지 않게)
    g = unary_union([q for q in polys(g.buffer(0)) if q.area > 0.25])
    return shapely.make_valid(shapely.set_precision(g, 0.005))   # 아주 가까운 점을 없앰(STL 의 float32 로 바꿔도 물 샐 틈 없게)


@lru_cache(None)
def base_plan():
    return Point(0, 0).buffer(R_PLATE, 160).difference(P.cross_hole())


def plate_make():
    lst = [(base_plan(), 0, BASE)]
    for zs in zlevels():   # 0.2 mm 층을 빈틈없이 맞대어 쌓는다(웜 기어 905 와 같은 방법)
        lst.append((plate_slice(zs), zs - DZ / 2 - 0.02, zs + DZ / 2))
    hub = Point(0, 0).buffer(HUB_R, 64).difference(P.cross_hole())
    lst.append((hub.intersection(plate_slice(zlevels()[-1])), WALL_TOP - 0.02, HUB_TOP))
    return CM.layers(lst).simplify(0.002)


# ── 받침 기둥(틀 앞면이 바닥, z 위로 쌓음): 발에 핀 구멍 둘(세로), 위에 축 구멍(눕힌 구멍 = 물방울 꼴로 지붕 45°) ──
def tear_half(dz):
    """눕힌 구멍(지름 5.1)을 높이 dz(구멍 가운데에서)로 자른 반폭: 아래는 원, 위는 45° 지붕"""
    r = P.PIN_D / 2
    if dz <= -r:
        return 0.0
    if dz <= r / math.sqrt(2):
        return math.sqrt(max(r * r - dz * dz, 0.0))
    return max(0.0, r * math.sqrt(2) - dz)


def post_make(sign=1):
    yc = 0.0
    foot_g = box(-13, yc - FOOT_T, 13, yc + FOOT_T).difference(unary_union([P.round_hole(x, yc) for x in (-STUD, STUD)]))
    lst = [(foot_g, 0, FOOT_H)]
    z = FOOT_H
    col = box(-7, yc - POST_T, 7, yc + POST_T)
    while z < POST_TOP - 1e-6:
        z1 = min(POST_TOP, z + DZ)
        hw = tear_half((z + z1) / 2 - ZC_ABS)
        g = col if hw <= 0 else col.difference(box(-hw, yc - 10, hw, yc + 10))
        lst.append((g, z, z1))
        z = z1
    return CM.layers(lst).simplify(0.002)


PARTS = [
    dict(file="414-scroll-plate.stl", label="소용돌이 판 A(나선 홈 + 이)", count=1, make=plate_make, probe=None),
    dict(file="414-post.stl", label="축 받침 기둥", count=2, make=lambda: post_make(1), probe=[]),
]


GUIDE = dict(
    principle="판 앞면의 나선 홈 바닥에 이가 줄지어 있어요. 피니언은 판 맨 아래에서 그 이를 물고, 세로 축을 돌리면 판을 돌려요. 판이 돌면 맞물린 곳의 홈이 "
              "판 가운데에서 멀어지거나 가까워지므로 피니언은 홈 벽에 밀려 십자 축 위를 미끄러져요. 피니언이 바깥에 있으면 판을 천천히, 안쪽에 있으면 빨리 돌려요. "
              "그래서 한쪽으로 돌리면 판이 점점 느려지고, 반대로 돌리면 점점 빨라져요.",
    lego=[("frame7x11", 1, "뒤판(세움)"), ("beam7", 1, "가로 빔(판 축)"), ("pin", 6, "빔 2개·기둥 4개"), ("axle3", 1, "판 축"), ("bush", 1),
          ("axle12", 1, "피니언 축(세로)"), ("half_bush", 1), ("gear12", 2, "피니언 B · 손잡이")],
    steps=[
        "7×11 틀(자홍)을 세로로 세우고, 7칸 빔(하늘색)을 가로로 대어 빔 1번·7번 구멍을 틀 왼변·오른변 가운데(6번) 구멍에 핀(검정)으로 달아요.",
        "3칸 축(노랑)을 뒤에서 부시 → 빔 4번(가운데) 구멍 → 소용돌이 판의 십자 구멍으로 꽂아요(홈이 앞을 봄). 축 끝이 판 허브 앞면을 넘지 않게 해요.",
        "받침 기둥 둘을 발의 핀 구멍에 핀(검정)을 꽂아 틀 윗변·아랫변의 3번·5번 구멍(가운데에서 한 칸씩 옆)에 앞에서 박아요. 축 구멍이 판 앞을 지나는 세로선 위에 와요.",
        "12칸 축(빨강)을 아래 기둥 구멍 → 반 부시(노랑) → 12이 기어(검정, 피니언 B) → 위 기둥 구멍 순으로 꽂고, 위 끝에 12이 기어 손잡이를 끼워요. 피니언을 판 맨 아래 홈에 넣어 이를 물려요.",
        "손잡이를 돌려 피니언이 홈을 따라 바깥으로 가며 판이 느려지는 것, 반대로 돌려 안으로 오며 빨라지는 것을 봐요. 홈 끝에 닿으면 반대로 돌려요.",
    ],
    ask=["손잡이를 같은 빠르기로 돌릴 때, 피니언이 판 가운데에서 멀수록 판은 왜 느리게 돌까요?",
         "피니언이 미끄러지게 하는 것은 무엇인가요? 십자 축이 둥근 축이라면 어떻게 될까요?"],
    note=f"판은 바닥판을 아래로 두고 뽑아요(홈의 이와 벽은 그 위에 {DZ} mm 층으로 쌓여 지지대가 필요 없음). 기둥은 발을 아래로, 축 구멍은 물방울 꼴(지붕 45°)이라 지지대 없이 뽑혀요.",
    common=[],
    simplify=["피니언 B 는 상자의 12이 기어예요(판의 이도 모듈 1). 책의 띠는 1¼ 바퀴, 여기서는 시작 반지름 12 mm, 한 바퀴에 11.4 mm 씩 넓어져요.",
              "책에는 피니언을 띠를 따라 데려가는 것이 그려져 있지 않아요. 여기서는 홈의 양 벽이 피니언의 옆면을 밀어 피니언이 축(키) 위를 미끄러지게 했어요. 홈의 양 끝은 막혀 있어 거기서 멈춰요.",
              "판 이는 곧은 지름 방향 등성이가 아니라, 피니언이 실제로 지나가는 자리를 깎은 모양이에요(피니언 폭이 넓어 곧은 등성이면 안쪽에서 걸려요).",
              "판 축 받침(빔)·세로 축 받침 기둥·손잡이는 책에 없는 것을 더했어요."],
)


# ── 그림 ─────────────────────────────────────────────
def draw():
    out = []
    f = Fig(880, 580)
    f.text(20, 32, "414 소용돌이 판 A + 축 받침 기둥 2개 — 뽑기", "h", "start", px=True)
    f.at(230, 250, 4.6)
    f.printed(base_plan(), 0.35, "hp2")
    f.printed(plate_slice(zlevels()[3]), 1.0)
    f.printed(walls().difference(sweep(zlevels()[-1])), 0.9, "hp2")
    f.polyline([pol(r_of(a), -90 + math.degrees(a)) for a in np.linspace(0, ALEN, 300)], C["red"], 0.8, dash="3 3")
    f.label(*pol(r_of(0.3), -90 + math.degrees(0.3)), 34, -44, "홈 시작(반지름 12) — 판이 가장 빠름", "start")
    f.label(*pol(r_of(ALEN - 0.4), -90 + math.degrees(ALEN - 0.4)), 36, 40, "홈 끝(반지름 26.3) — 가장 느림", "start")
    f.text(0, -R_PLATE - 5, f"판 지름 {2 * R_PLATE:.0f}. 빨간 점선 = 홈 가운데 r = 12 + 1.81·α", "s")
    f.at(660, 230, 4.0)
    side = box(-13, 0, 13, FOOT_H).union(box(-7, FOOT_H, 7, POST_TOP))
    f.printed(side.difference(Point(0, ZC_ABS).buffer(P.PIN_D / 2, 32)).difference(
        Polygon([(-P.PIN_D / 2 / math.sqrt(2), ZC_ABS + P.PIN_D / 2 / math.sqrt(2)), (0, ZC_ABS + P.PIN_D / 2 * math.sqrt(2)),
                 (P.PIN_D / 2 / math.sqrt(2), ZC_ABS + P.PIN_D / 2 / math.sqrt(2)), (0, ZC_ABS)])))
    f.text(0, -6, "기둥 옆모습(바닥 = 틀 앞면)", "s")
    f.label(0, ZC_ABS, 14, ZC_ABS + 8, "축 구멍(물방울 꼴)", "start")
    f.label(STUD, 3, 18, -6, "핀 구멍 둘(아래)", "start")
    notes(f, 500, [
        f"판: 바닥판 {BASE} mm 위에 홈 벽(높이 {WALL_TOP - BASE:.1f})과 홈 바닥의 이(이끝 {ZTIP - BASE:.2f})를 {DZ} mm 층마다 깎아 쌓았어요. 홈 폭 {2 * TROUGH:.1f}, 벽 {WALL:.1f}.",
        f"피니언 축은 판 뒷면에서 {ZC} mm(틀 앞면에서 {ZC_ABS:.2f} mm) 높이를 지나요. 기둥의 축 구멍이 그 높이예요.",
        "기둥: 발(두께 10) 아래로 핀 두 개를 박고, 위쪽(두께 8)에 눕힌 축 구멍. 뽑기: 발을 바닥에, 지지대 없음.",
    ])
    out.append(f.save("414-parts.svg", "414 소용돌이 기어와 미끄럼 피니언 부품 그림"))

    f = Fig(880, 860)
    f.text(20, 32, "414 조립 — 앞에서 본 모습(틀·빔은 흐리게). 세로 축 = 판 앞을 지나는 12칸 축", "h", "start", px=True)
    zl = zlevels()[3]
    for ox, a, title in ((230, A_LO + 0.3, "피니언이 안쪽: 판 빠름"), (650, A_HI - 0.3, "피니언이 바깥: 판 느림")):
        f.at(ox, 300, 3.6)
        fr, bot, left, right, top = frame(7, 11, -24, -40)
        f.lego(fr, "frame7x11", 0.3, 0.9, dash="4 2")
        g, pts = beam(7, -24, 0)
        f.lego(g, "beam7", 0.4, 0.9, dash="4 2")
        f.printed(rot(base_plan(), -math.degrees(a), 0, 0), 0.4, "hp2")
        f.printed(rot(plate_slice(zl), -math.degrees(a), 0, 0), 0.95)
        for sgn in (1, -1):
            f.printed(box(-13, sgn * POST_Y - FOOT_T, 13, sgn * POST_Y + FOOT_T), 0.8, "hp2")
            f.pin(-STUD, sgn * POST_Y)
            f.pin(STUD, sgn * POST_Y)
        f.lego(box(-2.4, -44, 2.4, 52), "axle12", 0.9, 0.8)
        f.lego(box(-7, -r_of(a) - WP / 2, 7, -r_of(a) + WP / 2), "gear12", 1.0, 0.9)
        f.lego(box(-7, 44, 7, 51.8), "gear12", 1.0, 0.9)
        f.arc_arrow(0, 0, 12, -40, -120)
        Xp, _ = f.xy(0, 0)
        f.text(Xp, f.oy + f.s * 60, title, "t", px=True)
        f.text(Xp, f.oy + f.s * 60 + 18, f"판 빠르기 = 축의 {RB / r_of(a):.3f}배 (맞물림 반지름 {r_of(a):.1f})", "s", px=True)
    y = notes(f, 560, [
        "층(뒤 → 앞): 7×11 틀 → 7칸 빔(판 축) → 소용돌이 판 → 세로 12칸 축과 피니언(판 맨 아래 홈 속). 기둥은 틀 윗변·아랫변 3번·5번 구멍에 핀으로.",
        "피니언(12이 기어)은 위아래로는 홈 벽에, 돌기는 십자 축에 잡혀 있어요. 반 부시는 아래 기둥 바로 위(피니언이 내려올 수 있는 끝).",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "소용돌이 판 A", "1개", base_plan()), ("print", "축 받침 기둥", "2개", box(-13, -5, 13, 5))])
    out.append(f.save("414-assembly.svg", "414 소용돌이 기어와 미끄럼 피니언 조립 그림"))
    return out


def check():
    zl = zlevels()
    # 1) 겹침: 만든 자세 사이 자세에서 피니언(틈 없이) ↔ 판 층별
    test = []
    a = A_LO + 0.013
    while a <= A_HI:
        test.append(a)
        a += 0.083
    ov, gmin = 0.0, 9e9
    for a in test:
        for zs in zl:
            fp = to_plate(foot(zs, a), a)
            if fp.is_empty:
                continue
            sl = plate_slice(zs)
            ov = max(ov, fp.intersection(sl).area)
    # 2) 헐거움: 몇 자리에서 피니언만 제자리에서 돌려 본 폭
    def play(a):
        free = []
        for d in np.arange(-6, 6.01, 0.5):
            hit = 0.0
            for zs in zl[:12]:
                g = rot(gear_uv(), beta_of(a) + d, 0, 0)
                seg = g.intersection(LineString([(-12, zs - ZC), (12, zs - ZC)]))
                if seg.is_empty:
                    continue
                segs = list(seg.geoms) if hasattr(seg, "geoms") else [seg]
                yb = -r_of(a)
                fp = unary_union([box(min(p[0] for p in s.coords), yb - WP / 2, max(p[0] for p in s.coords) + 1e-6, yb + WP / 2) for s in segs])
                hit += to_plate(fp, a).intersection(plate_slice(zs)).area
            if hit < 1e-5:
                free.append(d)
        return (max(free) - min(free)) if free else -1
    plays = [play(a) for a in np.linspace(A_LO + 0.2, A_HI - 0.2, 5)]
    # 3) 빠르기 비
    w = [RB / r_of(a) for a in np.linspace(A_LO, A_HI, 200)]
    turns_pin = (K(A_HI) - K(A_LO)) / RB / (2 * math.pi)
    turns_plate = (A_HI - A_LO) / (2 * math.pi)
    # 4) 피니언 옆면 ~ 홈 벽(맞물림 자리, 지름 방향), 축 ~ 벽·허브, 판 ~ 기둥·반 부시
    side_gap = TROUGH - WP / 2
    axle_gap = (ZC - 2.45) - max(WALL_TOP, HUB_TOP)
    post_gap = POST_Y - FOOT_T - R_PLATE
    hb_gap = (POST_Y - POST_T - 4.0) - (r_of(A_HI) + WP / 2)
    tip_gap = (ZC - (RB + 1)) - BASE
    thin_w = thin_area(plate_slice(zl[-1]).difference(Point(0, 0).buffer(HUB_R + 0.5)), 1.6)
    return [
        ("피니언 ↔ 판(이·벽) 겹침 없음(층별, 만든 자세 사이 자세들)", ov < 1e-3, f"겹친 넓이 최대 {ov:.5f} mm² ({len(test)} 자세 × {len(zl)} 층)"),
        ("늘 물려 있음(피니언 헐거움, 다섯 자리)", min(plays) >= 0 and max(plays) < 10, " / ".join(f"{p:.1f}°" for p in plays)),
        ("미끄러지며 바뀌는 빠르기 비(판 / 축)", abs(min(w) - RB / r_of(A_HI)) < 1e-9 and max(w) / min(w) > 1.6,
         f"{min(w):.3f}(바깥, 반지름 {r_of(A_HI):.1f}) ~ {max(w):.3f}(안, 반지름 {r_of(A_LO):.1f}) — {max(w) / min(w):.2f}배 차"),
        ("홈 끝에서 끝까지: 축 바퀴 수 / 판 바퀴 수", True, f"축 {turns_pin:.2f}바퀴에 판 {turns_plate:.2f}바퀴, 피니언이 축 위로 {r_of(A_HI) - r_of(A_LO):.1f} mm 미끄러짐"),
        ("피니언 옆면 ~ 홈 벽 틈 / 피니언 이끝 ~ 홈 바닥", 0.2 <= side_gap <= 0.5 and tip_gap >= 0.2, f"{side_gap:.2f} / {tip_gap:.2f} mm"),
        ("세로 축 ~ 벽·허브 / 판 ~ 기둥 / 피니언 ~ 반 부시", axle_gap >= 0.5 and post_gap >= 1.0 and hb_gap >= 0.5, f"{axle_gap:.2f} / {post_gap:.2f} / {hb_gap:.2f} mm"),
        ("홈 벽 살(1.6 mm 보다 얇은 곳, 피니언이 스친 자리 포함)", thin_w < 8.0, f"{thin_w:.2f} mm²"),
        ("12칸 축 길이(아래 기둥 바깥 ~ 손잡이)", 2 * (POST_Y + POST_T) + T <= 12 * STUD + 0.01, f"{2 * (POST_Y + POST_T) + T:.1f} ≤ 96 mm"),
    ]
