# 292 스터드(핀 바퀴) 탈진기 — 바퀴 테의 앞면과 뒷면에 핀(스터드)이 반 칸씩 엇갈려 박혀 있고, 닻의 앞 팔레트 B 는
# 앞 핀만, 뒤 팔레트 A 는 뒷 핀만 막는다. 두 팔레트의 잠금면은 닻 축 F 를 중심으로 한 원호라서 핀이 얹혀 있는 동안
# 바퀴는 꼼짝하지 않는다(정지·데드비트). 팔레트 끝 비탈을 핀이 미끄러질 때만 바퀴가 나아가며 진자를 민다.
# 설계표: docs/mm507-sheets/292.md (F 는 맞물림 자리 E 의 핀 길 접선 위, 팔레트는 바퀴 반지름 방향으로 비켜남)
# 출력: 핀 바퀴 반쪽 2개(같은 것 — 한쪽 면에만 핀 12개가 서 있어 지지대 없이 뽑힘. 하나를 뒤집어 겹치면 앞 핀·뒷 핀이 저절로 반 칸 엇갈림),
#       앞 닻(팔레트 B), 뒤 닻(팔레트 A + 핀 길 뒤로 돌아가는 다리, 두 층).
# 받침: 11×15 틀을 세움. 닻 축 F = 틀 윗변 6번, 바퀴 축 = 틀 가운데를 가로지르는 11칸 빔 6번(F 에서 64 mm 아래).
# 계산: 진자 각은 ψ(t) = 7°·sin(πt), 바퀴 각은 매 순간 「닻에 닿을 때까지 시계 방향으로 돈 각」을 다각형 겹침으로 구한다.
import math
from functools import lru_cache

import shapely

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 292
NAME = "스터드(핀 바퀴) 탈진기"

D = 8 * STUD            # F ~ 바퀴 축 W 64
W = (0.0, -D)
FXY = (40.0, 112.0)     # 그림 좌표(틀 왼쪽 아래 구멍이 0,0)에서 F 자리
RP = 40.0               # 핀 원 반지름(바퀴 중심에서)
NPH = 12                # 반쪽 하나의 핀 수 → 같은 면 30°, 앞뒤 사이 15°
STEP = 360.0 / NPH
A0 = 7.5                # 반쪽 로컬의 핀 자리 7.5° + 30°k → 뒤집으면 −7.5° + 30°k (15° 엇갈림)
PIN_R = 2.5             # 출력 핀 반지름(지름 5)
PIN_H = 7.0             # 핀 높이(한 층 7.8 안)
DISC_R = 46.0           # 바퀴 반쪽 원판 반지름
HALF_T = T / 2          # 반쪽 두께 3.9 → 두 장 7.8
WIN = (11.0, 31.0)
RHO = math.sqrt(D * D - RP * RP)     # F ~ E(맞물림 자리) 49.96
RL = RHO + PIN_R        # 잠금면 반지름(F 중심) — 핀 중심이 F 에서 RHO 에 머문다
XL = 1.0                # 풀림 각(진자): B 는 ψ = +1°, A 는 −1° 에서 잠금면 끝을 지남
SPAN = 20.0             # 잠금면 길이(닻 각) — 앞 닻 팔이 진자 −7° 에서도 핀 길 밖에 있게 길게
DU, DCH = 3.0, 1.0      # 비탈: F 반지름 방향 3 mm, 닻 각 1°
TP = 4.5                # 팔레트 두께(F 반지름 방향) — 지나간 핀과 닿지 않게 반 칸(10.5)보다 얇게
AMP = 7.0
ARM_W = 7.0
HUB_R = 7.0
PEND_HOLE = (0.0, -STUD)
GAP = 1.0               # (그림) 층 사이 틈


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(math.radians(deg)), c[1] + r * math.sin(math.radians(deg)))


def _ang(x, y):
    return math.degrees(math.atan2(y, x))


def e_point():
    """맞물림 자리 E: F 에서 그은 선이 핀 원에 접하는 점(오른쪽)"""
    y = (RP * RP - RHO * RHO - D * D) / (2 * D)
    x = math.sqrt(RHO * RHO - y * y)
    return x, y


CHI_E = _ang(*e_point())


# ═════════════ 바퀴 ═════════════
def pins_local(flip=False):
    a0 = -A0 if flip else A0
    return [a0 + STEP * k for k in range(NPH)]


@lru_cache(None)
def half_disc_plan():
    g = Point(0, 0).buffer(DISC_R, 180)
    wins = []
    for j in range(4):
        a0 = 90 * j + 16
        ring = [pol(WIN[1], a0 + 58 * i / 16) for i in range(17)] + [pol(WIN[0], a0 + 58 - 58 * i / 16) for i in range(17)]
        wins.append(Polygon(ring).buffer(-1.5, 16).buffer(1.5, 16))
    return g.difference(unary_union(wins)).difference(P.cross_hole())


def pin_disks(flip=False):
    return unary_union([Point(*pol(RP, a)).buffer(PIN_R, 48) for a in pins_local(flip)])


def _half_make():
    return CM.layers([(half_disc_plan(), 0, HALF_T), (pin_disks(), HALF_T, HALF_T + PIN_H)])


def front_pins_world(phi):
    """앞 반쪽(뒤집지 않음)의 핀 — 앞에서 볼 때 각 7.5° + 30°k + φ"""
    return [pol(RP, a + phi, W) for a in pins_local(False)]


def back_pins_world(phi):
    return [pol(RP, a + phi, W) for a in pins_local(True)]


# ═════════════ 닻 ═════════════
def _arc(r, a0, a1, n=24):
    return [pol(r, a0 + (a1 - a0) * i / n) for i in range(n + 1)]


def _mirror_chi(pt):
    """F 를 지나 E 를 향한 선에 대해 거울(χ → 2χ_E − χ)"""
    r = math.hypot(*pt)
    return pol(r, 2 * CHI_E - _ang(*pt))


@lru_cache(None)
def pallet_geom():
    """(B, A, B 잠금면, A 잠금면, B 비탈, A 비탈) — 닻 좌표(F 원점), ψ = 0"""
    cl = CHI_E - XL
    L = pol(RL, cl)
    S = pol(RL + DU, cl - DCH)
    Eb = pol(RL + TP, cl - DCH)
    lock = _arc(RL, cl + SPAN, cl)
    back = _arc(RL + TP, cl - DCH, cl + SPAN)
    b_poly = lock + [S, Eb] + back[1:-1]
    a_poly = [_mirror_chi(p) for p in b_poly][::-1]
    B = Polygon(b_poly).buffer(0)
    A = Polygon(a_poly).buffer(0)
    lb = LineString(lock)
    la = LineString([_mirror_chi(p) for p in lock])
    sb = LineString([L, S])
    sa = LineString([_mirror_chi(L), _mirror_chi(S)])
    return B, A, lb, la, sb, sa


def _arm_to(p_end, w=ARM_W):
    return LineString([(0, 0), p_end]).buffer(w / 2, 16)


BAL_L = 30.0            # 무게 맞춤 혹: 닻 축 왼쪽 30 mm
LOBE_R = {}


def balance_lobe(base, extra_sx=0.0):
    """닻이 축의 오른쪽으로만 뻗어 있으면 진자가 기울어 쉬어 박자가 어긋난다. 축 왼쪽에 둥근 혹(+ 이음 팔)을 달아
    넓이 × 가로 자리의 합(무게 중심의 가로 자리)이 0 이 되게 한다(출력 밀도가 고르면 밀도와 상관없음)"""
    def lobe(r):
        return unary_union([LineString([(0, 0), (-BAL_L, 0)]).buffer(3.0, 16), Point(-BAL_L, 0).buffer(r, 64)])

    def sx(r):
        g = unary_union([base, lobe(r)])
        return g.area * g.centroid.x + extra_sx
    lo, hi = 3.0, 20.0
    for _ in range(40):
        mid = (lo + hi) / 2
        if sx(mid) > 0:
            lo = mid
        else:
            hi = mid
    return lobe(hi), hi


@lru_cache(None)
def front_anchor_body():
    """앞 닻: 허브 + 진자 거는 구멍 자리 + 팔 + 팔레트 B (모두 앞 핀 층)"""
    B, *_ = pallet_geom()
    hub = unary_union([Point(0, 0).buffer(HUB_R, 64), Point(*PEND_HOLE).buffer(5.2, 48)]).convex_hull
    end = pol(RL + TP / 2, CHI_E - XL + SPAN - 2.5)
    body = unary_union([hub, _arm_to(end), B])
    body = body.buffer(1.0, 16).buffer(-1.0, 16).union(B)
    lobe, r = balance_lobe(body.difference(P.cross_hole()).difference(P.round_hole(*PEND_HOLE)))
    LOBE_R["front"] = r
    return unary_union([body, lobe])


@lru_cache(None)
def back_anchor_layers():
    """뒤 닻: (다리 층 — 허브 + 팔 + 팔레트 받침, 팔레트 층 — 팔레트 A 만). 다리 층은 뒷 핀보다 뒤에 있어 핀 길을 가로질러도 닿지 않는다"""
    _, A, *_ = pallet_geom()
    hub = Point(0, 0).buffer(HUB_R, 64)
    end = _mirror_chi(pol(RL + TP / 2, CHI_E - XL + SPAN - 2.5))
    legs = unary_union([hub, _arm_to(end), A]).buffer(1.0, 16).buffer(-1.0, 16).union(A)
    lobe, r = balance_lobe(legs.difference(P.cross_hole()), extra_sx=A.area * A.centroid.x)
    LOBE_R["back"] = r
    return unary_union([legs, lobe]), A


def front_anchor_plan():
    return front_anchor_body().difference(P.cross_hole()).difference(P.round_hole(*PEND_HOLE))


def back_legs_plan():
    return back_anchor_layers()[0].difference(P.cross_hole())


def _front_make():
    return CM.layers([(front_anchor_plan(), 0, T)])


def _back_make():
    legs, A = back_anchor_layers()
    return CM.layers([(back_legs_plan(), 0, T), (A, T, 2 * T)])


def psi_of(t):
    return AMP * math.sin(math.pi * t)


# ═════════════ 움직임 계산 ═════════════
def to_wheel(g, psi, phi):
    c, s = math.cos(math.radians(psi - phi)), math.sin(math.radians(psi - phi))
    cp, sp = math.cos(math.radians(-phi)), math.sin(math.radians(-phi))
    xo, yo = -(cp * W[0] - sp * W[1]), -(sp * W[0] + cp * W[1])
    return affinity.affine_transform(g, [c, -s, s, c, xo, yo])


def _overlap_fn():
    fp = MultiPolygon(list(polys(pin_disks(False))))
    bp = MultiPolygon(list(polys(pin_disks(True))))
    shapely.prepare(fp)
    shapely.prepare(bp)
    fcore = front_anchor_body().difference(Point(0, 0).buffer(D - RP - PIN_R - 1.0, 64))
    _, A = back_anchor_layers()

    def ov(phi, psi):
        return shapely.intersects(fp, to_wheel(fcore, psi, phi)) or shapely.intersects(bp, to_wheel(A, psi, phi))
    return ov


def run_escapement(overlap, sgn, phi0, t1, dt, max_adv, back_max=12.0, scan=0.25):
    """진자 각 ψ(t) 를 시간표로 주고, 바퀴는 늘 sgn 쪽으로 돌려 한다고 보고 매 순간
    겹치면(닻이 핀을 밀면) 뒤로 물러나고, 아니면 닻에 닿을 때까지 앞으로 돈다. [(t, ψ, φ)], 걸림, 헛돎"""
    phi, t, log, jam, run = phi0, 0.0, [], False, False
    while t <= t1 + 1e-9:
        psi = psi_of(t)
        if overlap(phi, psi):
            lo, hi, b = 0.0, None, 0.0
            while b < back_max:
                b += 0.05
                if not overlap(phi - sgn * b, psi):
                    hi = b
                    break
                lo = b
            if hi is None:
                jam, hi = True, 0.0
            else:
                for _ in range(12):
                    m = (lo + hi) / 2
                    if overlap(phi - sgn * m, psi):
                        lo = m
                    else:
                        hi = m
            phi -= sgn * hi
        else:
            lo, hi, d = 0.0, None, 0.0
            while d < max_adv:
                d = min(d + scan, max_adv)
                if overlap(phi + sgn * d, psi):
                    hi = d
                    break
                lo = d
            if hi is None:
                run, adv = True, max_adv
            else:
                for _ in range(12):
                    m = (lo + hi) / 2
                    if overlap(phi + sgn * m, psi):
                        hi = m
                    else:
                        lo = m
                adv = lo
            phi += sgn * adv
        log.append((round(t, 6), psi, phi))
        t += dt
    return log, jam, run


@lru_cache(None)
def simulate():
    """두 번 오가는 동안(t 0~4). [(t, ψ, φ, 닿은 팔레트, 닿은 면, 닿은 점)], 걸림, 헛돎. φ 는 시계 방향이 −"""
    ov = _overlap_fn()
    phi0 = 0.0
    while ov(phi0, psi_of(0.0)):
        phi0 += 0.5
    log, jam, run = run_escapement(ov, -1, phi0, 4.6, 0.004, STEP)
    B, A, lb, la, sb, sa = pallet_geom()
    from shapely.ops import nearest_points
    rows = []
    for t, psi, phi in log:
        who, face, cp = "", "", None
        for nm, pal, lock, slope, pins in (("B", B, lb, sb, front_pins_world(phi)), ("A", A, la, sa, back_pins_world(phi))):
            pw = rot(pal, psi)
            pg = unary_union([Point(*q).buffer(PIN_R, 48) for q in pins if math.dist(q, (0, 0)) < 80])
            if pw.distance(pg) < 0.02:
                who = nm
                cp = nearest_points(pw, pg)[0]
                face = "lock" if rot(lock, psi).distance(cp) <= rot(slope, psi).distance(cp) + 1e-6 else "impulse"
                break
        rows.append((t, psi, phi, who, face, cp))
    return tuple(rows), jam, run


def events():
    """두 번째 주기(t 2~4)의 드롭과, 드롭 뒤 잠김(바퀴가 멈춰 있는 동안)·풀림(다시 움직이기 시작하는 진자 각)"""
    rows, _, _ = simulate()
    sec = [r for r in rows if r[0] >= 2.0 - 1e-9]
    drops = []
    for i in range(1, len(sec)):
        if sec[i][0] > 4.0 + 1e-9:
            break
        d = sec[i - 1][2] - sec[i][2]
        if d > 1.5:
            drops.append(dict(t=sec[i][0], psi=sec[i][1], drop=d, phi=sec[i][2], who=sec[i][3]))
    locks = []
    for dr in drops:
        seg = [r for r in sec if r[0] >= dr["t"]]
        p0 = seg[0][2]
        unlock, back_in = None, None
        for r in seg[1:]:
            if abs(r[2] - p0) > 0.01:
                unlock = r
                break
        # 진자가 끝까지 갔다가 잠긴 각으로 돌아올 때까지 바퀴가 움직인 폭
        s_ = [seg[0]]
        for r in seg[1:]:
            s_.append(r)
            if (r[1] - dr["psi"]) * (seg[1][1] - dr["psi"]) < 0:
                break
        spread = max(r[2] for r in s_) - min(r[2] for r in s_)
        if unlock is None:
            continue
        locks.append(dict(who=dr["who"], psi_land=dr["psi"], psi_unlock=unlock[1], spread=spread, phi_lock=p0))
    return drops, locks


# ═════════════ 레고·조립 ═════════════
PARTS = [
    dict(file=f"{NO}-pin-wheel-half.stl", label="핀 바퀴 반쪽(핀 12개)", count=2, make=_half_make, probe=None),
    dict(file=f"{NO}-front-anchor.stl", label="앞 닻(팔레트 B)", count=1, make=_front_make,
         probe=[(0, 0), (1.8, 0), (0, 1.8), (-1.8, 0), PEND_HOLE]),
    dict(file=f"{NO}-back-anchor.stl", label="뒤 닻(팔레트 A, 두 층)", count=1, make=_back_make, probe=None),
]

GUIDE = dict(
    principle=("바퀴 앞면과 뒷면에 핀이 반 칸씩 엇갈려 서 있어요. 진자와 함께 흔들리는 닻의 앞 팔레트 B 는 앞 핀만, 뒤 팔레트 A 는 뒷 핀만 막아요. "
               "진자가 한 번 흔들릴 때마다 한쪽 팔레트가 비켜나 핀을 놓고, 바퀴가 반 칸(15°) 돌아 다음 핀이 다른 팔레트에 얹혀요. "
               "잠금면이 닻 축을 중심으로 한 원호라서 핀이 얹혀 있는 동안 진자가 더 가도 바퀴는 꼼짝하지 않아요(정지 탈진기)."),
    lego=[("frame11x15", 1, "세운 받침"), ("beam11", 1, "바퀴 축 가로 빔"), ("axle8", 1, "닻 축"), ("axle5", 1, "바퀴 축"),
          ("bush", 5), ("pin", 3, "가로 빔 2·고무줄 걸이 1"), ("pin3", 1, "진자 고정"), ("beam3_yellow", 1, "진자 띄우개"),
          ("beam7", 1, "진자"), ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 윗변·아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요. 11칸 빔(자홍)을 틀 앞에 가로로 대고 1번·11번 구멍을 왼변·오른변 7번 구멍에 핀(검정)으로 꽂아요(빔 6번이 바퀴 축 자리).",
        "핀 바퀴 반쪽 두 장을 핀이 바깥(앞·뒤)을 보게 등을 맞대어 겹쳐요. 한 장을 뒤집어 겹치는 것이라 앞 핀과 뒷 핀이 저절로 반 칸(15°) 엇갈려요. 5칸 축(연회색)을 뒤에서 부시(연회색) → 901 큰 도르래(틀 안 빈칸) → 가로 빔 6번 → 부시 → 핀 바퀴 차례로 꽂아요.",
        "8칸 축(검정)을 뒤에서 틀 윗변 6번 → 뒤 닻(다리 층이 뒤, 팔레트 A 가 앞을 보게) → 부시 2개 → 앞 닻(팔레트 B) 차례로 꽂아요. 팔레트 A 는 바퀴 뒷면 핀 사이로, 팔레트 B 는 앞면 핀 사이로 들어가요(두 닻의 팔레트가 오른쪽 아래를 보게).",
        "3칸 빔(노랑)과 7칸 빔(하늘색)을 1번 구멍이 닻 축에 오게 겹쳐 끼우고, 2번 구멍끼리를 3칸 핀(파랑)으로 앞 닻의 둥근 구멍까지 꿰어요. 앞에 부시를 끼우고, 7칸 빔 7번 구멍에 50 g 추를 걸어요.",
        "끈을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로 나가게), 끝을 노랑 고무줄에 묶어 틀 윗변 2번 구멍에 뒤로 꽂은 핀에 걸어요. 진자를 흔들어 앞 핀·뒷 핀이 번갈아 팔레트에 얹히는 것을 봐요.",
    ],
    ask=["진자가 한 번 오갈 때 바퀴는 몇 도 도나요? 같은 면의 핀 간격(30°)과 견줘 봐요.",
         "핀이 팔레트 위에 얹혀 있을 때 진자를 손으로 더 밀어 보세요. 바퀴가 움직이나요? 왜 그럴까요?"],
    note="핀 바퀴 반쪽은 원판을 바닥에 두고 핀이 위로 서게 뽑아요(같은 파일 2개). 뒤 닻은 다리 층을 바닥에 두면 팔레트 A 가 다리 위에 그대로 얹혀 지지대가 필요 없어요. 앞 닻은 그대로 눕혀요.",
    common=["901"],
    simplify=["판화의 스터드는 아주 촘촘하지만, 팔레트 두께가 핀 사이에 들어가게 앞 12개 + 뒤 12개(앞뒤 사이 15°)로 줄였어요.",
              "책의 바퀴는 한 장에 핀이 박혀 있어요. 여기서는 핀이 서 있는 반쪽 두 장을 등을 맞대어 겹쳤어요(뒤집으면 저절로 반 칸 엇갈림). 하는 일은 같아요.",
              "뒤 팔레트 A 는 바퀴 테 안쪽에서 핀 길을 막아요. 다리가 핀 길을 가로질러야 해서 다리를 핀보다 한 층 뒤에 두었어요(뒤 닻이 두 층).",
              "두 닻은 축 오른쪽으로만 뻗어 있어서, 그대로면 진자가 기울어 쉬어 박자가 어긋나요. 축 왼쪽에 둥근 혹을 달아 무게 중심을 축 바로 아래로 맞췄어요(책에 없음).",
              "판화는 바퀴의 1/4 만 그렸어요. 바퀴 전체를 만들고, 책에 없는 진자·고무줄 힘(태엽통 대신)을 더했어요."],
)


# ═════════════ 그림 ═════════════
def _scene(f, psi, phi, title):
    fx, fy = FXY
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, top, dy=6.2)
    hole_numbers(f, right, dx=7.0, dy=-1.2, every=2)
    g, _ = beam(11, 0, 48)
    f.lego(g, "beam11", 0.45, 0.8)
    f.path(Point(fx, fy - D).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.polyline([(fx - 14.3, fy - D), (fx - 14.3, 84), (8, 112)], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(fx - 14.3, 86), (8, 110)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(8, 112)
    legs, A = back_anchor_layers()
    f.printed(mv(rot(back_legs_plan(), psi), fx, fy), 0.35, sw=0.8, dash="3 2")
    f.printed(mv(rot(A, psi), fx, fy), 0.55, sw=0.9, dash="3 2")
    f.printed(mv(rot(half_disc_plan(), phi), fx, fy - D), 0.8)
    for q in back_pins_world(phi):
        f.path(Point(q[0] + fx, q[1] + fy).buffer(PIN_R, 32), "#ffffff", LC.PRINT_STROKE, 0.9, dash="2 1.5")
    for q in front_pins_world(phi):
        f.printed(Point(q[0] + fx, q[1] + fy).buffer(PIN_R, 32), 1.0, "hp2")
    f.printed(mv(rot(front_anchor_plan(), psi), fx, fy), 1.0, "hp2")
    g, _ = beam(7, 0, 0, -90)
    f.lego(mv(rot(g, psi), fx, fy), "beam7", 0.8, 0.9)
    bob = pol(48.0, -90 + psi, (fx, fy))
    f.line(bob[0], bob[1], bob[0], bob[1] - 10, "dim")
    f.path(box(bob[0] - 9, bob[1] - 42, bob[0] + 9, bob[1] - 10).buffer(2), "#9ca3af", "#374151", 1.0, op=0.75)
    f.text(bob[0], bob[1] - 28, "50 g", "n")
    f.axle(fx, fy, psi, key="axle8")
    f.axle(fx, fy - D, phi, key="axle5")
    f.pin(*pol(8.0, -90 + psi, (fx, fy)), "pin3")
    X, _ = f.xy(fx, 0)
    f.text(X, f.oy + f.s * 14, title, "t", px=True)


def _chart(f, x0, y0, w, h):
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    ph0 = sec[0][2]
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    mid = y0 + h * 0.5
    sx = w / 2.0
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{mid - r[1] / AMP * h * 0.42:.1f}" for r in sec[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#64748b" stroke-width="1.4"/>')
    sy = (h - 16) / (2 * STEP / 2 + 2)
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + h - 8 - (ph0 - r[2] + 1) * sy:.1f}" for r in sec[::2])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    f.text(x0, y0 - 8, f"회색: 진자 각(±{AMP:.0f}°)  주황: 바퀴가 시계 방향으로 나아간 각(한 번 오갈 때 {STEP:.0f}°) — 평평한 곳 = 핀이 잠금면에 얹혀 멈춤", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안)", "s", px=True)


def draw():
    out = []
    drops, locks = events()
    B, A, lb, la, sb, sa = pallet_geom()
    f = Fig(880, 700)
    f.text(20, 32, f"{NO} 핀 바퀴 반쪽 2장(같은 것) + 앞 닻 + 뒤 닻(두 층)", "h", "start", px=True)
    f.at(170, 235, 2.3)
    f.printed(half_disc_plan())
    for a in pins_local():
        f.printed(Point(*pol(RP, a)).buffer(PIN_R, 32), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.dimension(-DISC_R, -DISC_R - 6, DISC_R, -DISC_R - 6, f"지름 {2 * DISC_R:.0f}, 두께 {HALF_T:.1f}", (0, 15))
    f.label(*pol(RP, A0), 36, DISC_R + 10, f"핀 12개(지름 {2 * PIN_R:.0f}, 높이 {PIN_H:.0f}), 핀 원 반지름 {RP:.0f}", "start")
    f.text(0, DISC_R + 22, "한 장을 뒤집어 겹치면 앞뒤 핀이 15° 엇갈림", "s")
    for nm, ox, plan, pal, lock, slope, cap in (("앞 닻", 440, front_anchor_plan(), B, lb, sb, "팔레트 B(앞 핀만 막음)"),
                                                 ("뒤 닻", 680, back_legs_plan(), A, la, sa, "팔레트 A(뒷 핀만 막음)")):
        f.at(ox, 170, 2.8)
        f.printed(rot(plan, -CHI_E - 90 + 90), 1.0 if nm == "앞 닻" else 0.6, "hp2")
        if nm == "뒤 닻":
            f.printed(rot(pal, -CHI_E), 1.0, "hp")
        f.polyline([p for p in rot(lock, -CHI_E).coords], C["red"], 2.0)
        f.polyline([p for p in rot(slope, -CHI_E).coords], C["blue"], 2.0)
        cross_mark(f, 0, 0)
        f.text(26, -66, nm + ": " + cap, "s")
    f.at(440, 170, 2.8)
    round_mark(f, *rot(Point(*PEND_HOLE), -CHI_E).coords[0])
    notes(f, 410, [
        f"잠금면(빨강)은 닻 축 F 중심 반지름 {RL:.1f} 원호: 핀 중심이 F 에서 {RHO:.1f} 에 머물러 바퀴가 멈춰요(정지).",
        f"비탈(파랑): 닻이 비켜날 때 핀이 미끄러져 바퀴가 나아가며 진자를 밀어요. 팔레트 두께 {TP:.1f} + 핀 지름이 반 칸 {2 * math.pi * RP / (2 * NPH):.1f} 보다 작아요.",
        "뒤 닻은 다리 층(아래, 흐림) 위에 팔레트 A(진함)가 얹힌 두 층. 다리는 뒷 핀보다 뒤라 핀 길을 가로질러도 닿지 않아요.",
        "(닻 두 개는 팔레트가 오른쪽을 보게 돌려 그렸어요.)",
    ], x=20)
    _chart(f, 20, 520, 840, 110)
    f.h = 670
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    rows, _, _ = simulate()
    lockrow = min((r for r in rows if r[0] >= 2.0 and r[3] == "A" and r[4] == "lock"), key=lambda r: abs(r[1] - AMP))
    improw = min((r for r in rows if r[0] >= 2.0 and r[3] == "B" and r[4] == "impulse"), key=lambda r: abs(r[1] - 2.5))
    f = Fig(880, 760)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(뒤 닻·뒷 핀은 점선, 도르래는 가로 빔 뒤)", "h", "start", px=True)
    f.at(50, 430, 2.4)
    _scene(f, lockrow[1], lockrow[2], f"진자 끝(+{AMP:.0f}°): 뒷 핀이 A 에 얹혀 멈춤")
    hole_tag(f, 40, 112, "윗변 6번", dx=17, dy=9)
    hole_tag(f, 40, 48, "6번", dx=-9, dy=-7)
    f.at(480, 430, 2.4)
    _scene(f, improw[1], improw[2], "앞 핀이 B 비탈을 미끄러짐(바퀴가 나아감)")
    f.label(8, 112, 20, 132, "핀에 고무줄", "start")
    f.label(80, 48, 100, 40, "11칸 빔(왼변·오른변 7번)", "start")
    f.label(*pol(RL + 2, CHI_E - 5, FXY), 100, 96, "앞 닻 팔레트 B", "start")
    y = notes(f, 500, [
        "층(뒤 → 앞): 틀(도르래는 틀 안) → 가로 빔·뒤 닻 다리 → 뒤 팔레트 A·뒷 핀 → 바퀴 두 장 → 앞 핀·앞 닻 → 3칸 빔 → 7칸 빔(진자).",
        f"닻 축 8칸 축 = 틀 윗변 6번, 바퀴 축 5칸 축 = 가로 빔 6번. 두 축 사이 {D:.0f} mm, 맞물림 자리는 바퀴 오른쪽 위 {90 - math.degrees(math.acos(RP / D)):.0f}°.",
        "진자가 한 번 흔들릴 때 바퀴가 반 칸(15°)씩: 드롭 " + ", ".join(f"{d['who']} 에 {d['drop']:.1f}°" for d in drops) + ".",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "핀 바퀴 반쪽", "2개", half_disc_plan()), ("print", "앞 닻", "1개", front_anchor_plan()),
             ("print", "뒤 닻", "1개", back_legs_plan()), ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")),
             ("buy", "50 g 고리 추", "1개"), ("buy", "끈", "30 cm")])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    rows, jam, run = simulate()
    drops, locks = events()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    per = sec[0][2] - sec[-1][2]
    lands = [l["phi_lock"] for l in locks]
    halves = [lands[i] - lands[i + 1] for i in range(len(lands) - 1)]
    B, A, *_ = pallet_geom()
    fb = front_anchor_body()
    arm = fb.difference(B.buffer(0.5)).difference(Point(0, 0).buffer(D - RP - PIN_R - 1.0, 64))
    ovmax, free, armd = 0.0, 9e9, 9e9
    tdrops = [d["t"] for d in drops]
    for r in sec[::3]:
        fpins = unary_union([Point(*q).buffer(PIN_R, 32) for q in front_pins_world(r[2])])
        bpins = unary_union([Point(*q).buffer(PIN_R, 32) for q in back_pins_world(r[2])])
        bw, aw = rot(B, r[1]), rot(A, r[1])
        ovmax = max(ovmax, bw.intersection(fpins).area, aw.intersection(bpins).area)
        armd = min(armd, rot(arm, r[1]).distance(fpins))
        if r[3] and not any(0 <= r[0] - td < 0.03 for td in tdrops):
            free = min(free, aw.distance(bpins) if r[3] == "B" else bw.distance(fpins))
    half_step = 2 * math.pi * RP / (2 * NPH)
    hp = half_disc_plan()
    fa, (legs, _) = front_anchor_plan(), back_anchor_layers()
    out = [
        ("한 번 오갈 때 바퀴가 같은 면 핀 한 칸", abs(per - STEP) < 0.05, f"{per:.3f}° (같은 면 핀 간격 {STEP:.0f}°)"),
        ("한 번 흔들 때마다 반 칸(잠긴 자리 사이)", len(halves) >= 1 and all(abs(h - STEP / 2) < 0.1 for h in halves), " · ".join(f"{h:.2f}°" for h in halves) + f" (반 칸 {STEP / 2:.0f}°)"),
        ("걸림·헛돎 없음", not jam and not run, "없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}"),
        ("앞 핀은 B 에, 뒷 핀은 A 에 번갈아 얹힘", len(locks) >= 2 and locks[0]["who"] != locks[1]["who"], " → ".join(l["who"] for l in locks)),
        ("드롭(툭 떨어지는 각)", all(1.0 < d["drop"] < 10.0 for d in drops), " · ".join(f"{d['who']} 에 {d['drop']:.2f}°(ψ {d['psi']:+.2f}°)" for d in drops)),
        ("잠김·풀림 각(진자)", len(locks) >= 2, " · ".join(f"{l['who']} 잠김 ψ {l['psi_land']:+.2f}° → 풀림 ψ {l['psi_unlock']:+.2f}°" for l in locks)),
        ("잠김 깊이(닻 각 → 팔레트 자리 mm)", all(abs(l["psi_land"] - l["psi_unlock"]) * math.pi / 180 * RHO >= 2.0 for l in locks),
         " · ".join(f"{l['who']} {abs(l['psi_land'] - l['psi_unlock']):.2f}° = {abs(l['psi_land'] - l['psi_unlock']) * math.pi / 180 * RHO:.2f} mm" for l in locks)),
        ("진자가 놓는 각을 넘음(여유)", all(AMP - abs(d["psi"]) >= 1.5 for d in drops), f"흔들림 ±{AMP:.0f}°, 놓는 ψ " + " · ".join(f"{d['psi']:+.2f}°" for d in drops)),
        ("정지: 얹혀 있는 동안 바퀴가 꼼짝 않음", all(l["spread"] < 0.02 for l in locks), " · ".join(f"{l['who']} 움직임 {l['spread']:.4f}°" for l in locks)),
        ("팔레트 × 핀 겹침", ovmax < 1e-3, f"최대 {ovmax:.5f} mm²"),
        ("놓인 팔레트 ~ 핀(닿지 않음)", free >= 0.3, f"{free:.2f} mm"),
        ("앞 닻 팔 ~ 앞 핀", armd >= 1.0, f"{armd:.2f} mm"),
        ("팔레트 두께 + 핀 지름 < 반 칸", TP + 2 * PIN_R + 0.8 <= half_step, f"{TP:.1f} + {2 * PIN_R:.0f} + 0.8 ≤ {half_step:.2f} mm"),
        ("뒤 닻 다리 층 ~ 뒷 핀 끝(층 사이)", T - PIN_H >= 0.5, f"{T - PIN_H:.1f} mm"),
        ("핀 굵기·높이(출력)", 2 * PIN_R >= 4.5 and PIN_H <= 2 * PIN_R * 1.6, f"지름 {2 * PIN_R:.0f}, 높이 {PIN_H:.0f} mm"),
        ("살 두께: 바퀴 반쪽(창·구멍)", min_wall(hp) >= 2.0, f"{min_wall(hp):.2f} mm"),
        ("살 두께: 핀 구멍 없음, 핀 ~ 원판 끝", DISC_R - RP - PIN_R >= 2.0, f"{DISC_R - RP - PIN_R:.1f} mm"),
        ("살 두께: 앞 닻·뒤 닻(2 mm 보다 얇은 곳)", thin_area(fa) < 1.0 and thin_area(legs) < 1.0 and thin_area(A) < 0.5, f"{thin_area(fa):.2f} / {thin_area(legs):.2f} / {thin_area(A):.2f} mm²"),
        ("살 두께: 앞 닻 구멍 둘레", min_wall(fa) >= 2.0, f"{min_wall(fa):.2f} mm"),
        ("무게 맞춤: 닻 두 개의 무게 중심이 축 바로 아래(가로 어긋남)", abs((fa.area * fa.centroid.x + back_legs_plan().area * back_legs_plan().centroid.x + A.area * A.centroid.x) / (fa.area + back_legs_plan().area + A.area)) < 0.2,
         f"{(fa.area * fa.centroid.x + back_legs_plan().area * back_legs_plan().centroid.x + A.area * A.centroid.x) / (fa.area + back_legs_plan().area + A.area):+.2f} mm (왼쪽 혹 반지름 앞 {LOBE_R['front']:.1f}·뒤 {LOBE_R['back']:.1f})"),
        ("바퀴 아래 ~ 책상(틀 아래 끝)", FXY[1] - D - DISC_R + 3.6 >= 3.0, f"{FXY[1] - D - DISC_R + 3.6:.1f} mm"),
        ("뒤 닻 다리 ~ 가로 빔(y 48)", min(y for _, y in mv(back_legs_plan(), *FXY).exterior.coords) - (48 + 3.6) >= 2.0,
         f"{min(y for _, y in mv(back_legs_plan(), *FXY).exterior.coords) - 51.6:.1f} mm"),
    ]
    return out
