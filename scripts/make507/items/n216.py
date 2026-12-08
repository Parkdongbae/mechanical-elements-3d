# 216 안팎 결손 기어 — 한 축에 붙은 큰 고리(안쪽 이가 절반쯤)와 작은 바퀴(바깥 이가 나머지 절반쯤)가
# 피니언 하나와 번갈아 맞물린다. 작은 바퀴와 물리면 피니언이 반대쪽으로 느리게(전진), 고리 안쪽 이와 물리면
# 같은 쪽으로 빠르게(후진) 돈다.
# 설계표: docs/mm507-sheets/216.md (링 50·바퀴 18·피니언 16, 끝 이를 빼서 바뀌는 순간 빈 틈). 여기서는 피니언을 상자의
# 12이 기어로 하고, 링 44·바퀴 20(모듈 1, 축 거리 16 = 2칸)으로 맞췄다(링 잇수 = 바퀴 + 2 × 피니언).
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 216
NAME = "안팎 결손 기어"

ZR, ZW, ZP = 44, 20, 12
M = 1.0
D = (ZW + ZP) * M / 2            # 축 거리 16
RPR, RPW, RPP = ZR / 2, ZW / 2, ZP / 2
BL = 0.15                        # 바퀴 이를 피치원에서 이만큼 가늘게
RING_BL = 0.30                   # 링 이 틈(905 와 같음)
R_RING_SMOOTH = D + RPP + M + 0.6    # 링 이 없는 곳 안쪽 반지름(피니언 이끝 23 + 0.6)
R_WHEEL_SMOOTH = D - RPP - M - 0.6   # 바퀴 이 없는 곳 반지름(피니언 이끝 9 − 0.6)
R_OUT = RPR + 1.25 * M + 3.0     # 링 바깥 26.25
GL = T + 1.0                     # 이 층 두께(피니언 7.8 + 앞 틈 1.0)
WEB = 3.0                        # 앞 판(살) 두께
RING_K = (2, 20)                 # 링: 이 사이 k 번(로컬 8.18°·k)부터 k 번까지 → 이 18개(로컬 16°~164°, 양 끝 하나씩 뺌)
WHEEL_J = (11, 19)               # 바퀴: 이 j 번(로컬 18°·j)부터 j 번까지 → 이 9개(로컬 198°~342°)
STEP = 1.0


def _sector(a0, a1, r=60):
    return Polygon([(0, 0)] + [(r * math.cos(math.radians(a)), r * math.sin(math.radians(a))) for a in np.linspace(a0, a1, max(8, int(abs(a1 - a0)))) ])


# ── 고리(안쪽 결손) ─────────────────────────────────────
@lru_cache(None)
def ring_body():
    hole_t = CM.involute_gear(ZR, M, s=math.pi * M / 2 + RING_BL, ra=RPR + 1.25 * M, rf=RPR - 1.2 * M, n_flank=16)
    a0, a1 = RING_K[0] * 360 / ZR, RING_K[1] * 360 / ZR
    band = Point(0, 0).buffer(R_OUT, 360).difference(Point(0, 0).buffer(R_RING_SMOOTH, 360))
    teeth = Point(0, 0).buffer(R_RING_SMOOTH + 0.5, 360).difference(hole_t).intersection(_sector(a0, a1))
    return unary_union([band, teeth]).buffer(0).simplify(0.005)


# ── 작은 바퀴(바깥 결손) ─────────────────────────────────
@lru_cache(None)
def wheel_body():
    full = CM.involute_gear(ZW, M, s=math.pi * M / 2 - BL)
    j0, j1 = WHEEL_J
    a0, a1 = (j0 - 0.5) * 360 / ZW, (j1 + 0.5) * 360 / ZW
    return unary_union([Point(0, 0).buffer(R_WHEEL_SMOOTH, 180), full.intersection(_sector(a0, a1))]).buffer(0)


def gear_layer():
    return unary_union([ring_body(), wheel_body()]).difference(P.cross_hole()).buffer(0).simplify(0.005)


def web_plan():
    hub = Point(0, 0).buffer(RPW + M + 0.3, 120)
    rim = Point(0, 0).buffer(R_OUT, 360).difference(Point(0, 0).buffer(RPR - 1.2 * M - 0.4, 360))
    spokes = [rot(box(0, -2.5, RPR, 2.5), 90 + 120 * k, 0, 0) for k in range(3)]
    return unary_union([hub, rim] + spokes).difference(P.cross_hole())


def pinion_body():
    return CM.pinion(ZP)


PARTS = [dict(file="216-ring-and-wheel.stl", label="안팎 결손 기어(고리 + 바퀴 한 몸)", count=1,
              make=lambda: CM.layers([(web_plan(), 0, WEB), (gear_layer(), WEB, WEB + GL)]), probe=None)]


# ── 움직임(밀리는 대로) ─────────────────────────────────
@lru_cache(None)
def _driven():
    return unary_union([ring_body(), wheel_body()])


def _ov(phi, psi):
    g = rot(_driven(), phi, 0, 0)
    p = mv(rot(pinion_body(), psi, 0, 0), D, 0)
    return g.intersection(p).area


def _push(phi, psi, lim=8.0):
    if _ov(phi, psi) <= 1e-6:
        return psi, 0
    best = None
    for sgn in (-1.0, 1.0):
        m = 0.0
        while m < lim:
            m += 0.25
            if _ov(phi, psi + sgn * m) <= 1e-6:
                lo, hi = m - 0.25, m
                for _ in range(10):
                    mm = (lo + hi) / 2
                    if _ov(phi, psi + sgn * mm) > 1e-6:
                        lo = mm
                    else:
                        hi = mm
                if best is None or hi < best[0]:
                    best = (hi, sgn)
                break
    if best is None:
        return None, 0
    return psi + best[1] * best[0], int(best[1])


PHI0 = -90.0    # 고리 이 구간 한가운데(로컬 90° 가 물림 자리)
PSI_START = ZR / ZP * PHI0   # 안쪽 물림 위상 ψ = 44/12·φ (바깥 물림은 ψ = 15 − 20/12·φ)


@lru_cache(None)
def simulate(turns=2.0, step=STEP):
    """주축을 반시계로 돌리며 피니언을 밀리는 대로. [(φ, ψ, 민 쪽)], 걸림 목록"""
    phi, psi = PHI0, PSI_START
    log, jams = [], []
    while phi <= PHI0 + 360 * turns + 1e-9:
        npsi, side = _push(phi, psi)
        if npsi is None:
            jams.append(phi)
            side = 0
        else:
            psi = npsi
        log.append((phi, psi, side))
        phi += step
    return tuple(log), tuple(jams)


GUIDE = dict(
    principle="주축에 큰 고리와 작은 바퀴가 한 몸으로 붙어 있어요. 고리는 안쪽에 이가 절반쯤, 바퀴는 바깥에 이가 나머지 절반쯤만 있어요. "
              "주축을 같은 쪽으로 고르게 돌리면, 피니언이 바퀴와 물릴 때는 반대쪽으로 천천히(1.7배), 고리 안쪽 이와 물릴 때는 같은 쪽으로 빨리(3.7배) 돌아요. "
              "느린 전진과 빠른 후진이 번갈아 나와요.",
    lego=[("frame7x11", 1, "뒤판(가로로 세움)"), ("axle5", 1, "주축"), ("axle3", 1, "피니언 축"), ("bush", 2), ("gear12", 2, "피니언 1 · 손잡이 1")],
    steps=[
        "7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 윗변 구멍을 왼쪽부터 1~11번이라고 해요. 4번 구멍이 주축, 6번 구멍이 피니언 축이에요(2칸 = 16 mm).",
        "3칸 축(노랑)을 뒤에서 부시 → 윗변 6번 → 12이 기어(피니언) 순으로 꽂아요. 축 끝이 피니언 앞으로 나오지 않게 해요.",
        "5칸 축(연회색)을 뒤에서 부시 → 윗변 4번 구멍에 꽂아요.",
        "안팎 결손 기어를 앞판(살)이 앞으로 오게 주축에 끼워요. 피니언이 고리와 바퀴 사이 틈에 들어가요. 앞에 12이 기어 손잡이를 끼워요.",
        "손잡이를 반시계로 고르게 돌리며, 앞판 창으로 피니언이 어느 쪽으로 얼마나 빨리 도는지 봐요(피니언에 펜으로 표시하면 잘 보여요).",
    ],
    ask=["피니언이 바퀴와 물릴 때와 고리와 물릴 때, 도는 방향은 왜 반대일까요?",
         "두 이 구간 사이에 이가 없는 틈이 있어요. 이 틈이 없으면 어떤 일이 생길까요?"],
    note="앞판(살)을 바닥에 두고 고리·바퀴 이가 위로 오게 뽑아요. 고리와 바퀴 이는 모두 앞판 위에 얹혀서 지지대가 필요 없어요.",
    common=[],
    simplify=["책은 고리 이 50·바퀴 18·피니언 16(빠르기 1.1배 : 3.1배)이에요. 상자의 12이 기어를 피니언으로 쓰려고 고리 44·바퀴 20 으로 바꿔서 빠르기가 1.7배 : 3.7배예요. 느린 전진·빠른 후진은 같아요.",
              "설계표처럼 두 이 구간 끝의 이를 빼서, 방향이 바뀌는 순간 피니언이 양쪽 이에 함께 걸리지 않게 했어요.",
              "책에는 고리와 바퀴를 잇는 판이 안 그려져 있어요. 앞판(살 3개)으로 이었고, 창으로 피니언이 보여요. 피니언 축은 뒤판에서 받쳐요(앞판이 앞에 있어서).",
              "책에는 손잡이가 없어요. 주축 앞에 12이 기어를 손잡이로 달았어요."],
)


# ── 그림 ─────────────────────────────────────────────
def _scene(f, phi, psi, title, side):
    fr, bot, left, right, top = frame(11, 7, -24, -48)
    f.lego(fr, "frame7x11", 0.45, 0.9, dash="4 2")
    f.printed(rot(gear_layer(), phi, 0, 0), 0.95)
    f.lego(mv(rot(CM.pinion(ZP).difference(P.cross_hole(0, 0, 4.8, 1.8)), psi, 0, 0), D, 0), "gear12", 1.0, 0.8)
    f.axle(D, 0, psi, key="axle3")
    f.printed(rot(web_plan(), phi, 0, 0), 0.25, "hp2", dash="4 3")
    f.lego(Point(0, 0).buffer(6.4, 32), "gear12", 0.7, 0.8)
    f.axle(0, 0, phi, key="axle5")
    f.arc_arrow(0, 0, 30, 200, 260)
    if side:
        a0, a1 = (100, 30) if side < 0 else (30, 100)
        f.arc_arrow(D, 0, 9.5, a0, a1)
    X, _ = f.xy(0, 0)
    hole_numbers(f, top, dy=-6.5)
    f.text(X, f.oy + f.s * 57, title, "t", px=True)


def draw():
    out = []
    f = Fig(860, 470)
    f.text(20, 32, f"216 안팎 결손 기어 — 1개 뽑기(앞판 {WEB:.0f} + 이 층 {GL:.1f} = 두께 {WEB + GL:.1f})", "h", "start", px=True)
    f.at(220, 215, 5.0)
    f.printed(gear_layer())
    cross_mark(f, 0, 0)
    f.text(-12, R_OUT + 5, "이 층(뒤, 틀 쪽)", "t")
    f.label(RPR * math.cos(math.radians(55)), RPR * math.sin(math.radians(55)), 27, 31, f"안쪽 이 {RING_K[1] - RING_K[0]}개(고리 44개 자리)", "start", cls="s")
    f.label(RPW * math.cos(math.radians(270)), -RPW - 0.5, 14, -29, f"바깥 이 {WHEEL_J[1] - WHEEL_J[0] + 1}개(바퀴 20개 자리)", "start")
    f.at(620, 215, 5.0)
    f.printed(web_plan())
    cross_mark(f, 0, 0)
    f.text(0, R_OUT + 5, "앞판(앞, 바닥에 두고 뽑음)", "t")
    f.label(D, 0, 8, -31, "창: 피니언이 보여요", "middle")
    notes(f, 395, [f"모듈 1. 고리 피치 반지름 {RPR:.0f}, 바퀴 {RPW:.0f}, 피니언(상자 12이 기어) {RPP:.0f} → 축 거리 {D:.0f} = 2칸(바퀴 + 피니언 = 고리 − 피니언).",
                   f"이 없는 곳: 고리 안쪽 반지름 {R_RING_SMOOTH:.1f}(피니언 이끝 {D + RPP + M:.0f} 과 틈 0.6), 바퀴 반지름 {R_WHEEL_SMOOTH:.1f}(피니언 이끝 {D - RPP - M:.0f} 과 틈 0.6).",
                   "고리 이 틈 0.3, 바퀴 이 틈 0.15(피치원 위 이 두께에서 뺌)."], x=20)
    out.append(f.save("216-parts.svg", "216 안팎 결손 기어 부품 그림"))

    log, _ = simulate(1.0)
    ext = min(log, key=lambda r: abs(r[0] - 0))
    intr = min(log, key=lambda r: abs(r[0] - 180))
    f = Fig(860, 720)
    f.text(20, 32, "216 조립 — 앞에서 본 모습(앞판은 점선, 뒤판은 흐리게)", "h", "start", px=True)
    f.at(190, 190, 3.0)
    _scene(f, ext[0], ext[1], "바퀴와 물림: 피니언 시계로 천천히(1.7배)", -1)
    f.label(0, 0, -34, 36, "주축: 윗변 4번", "middle")
    f.label(D, 0, 30, 36, "피니언 축: 윗변 6번", "middle")
    f.at(600, 190, 3.0)
    _scene(f, intr[0], intr[1], "고리와 물림: 피니언 반시계로 빨리(3.7배)", 1)
    y = notes(f, 390, [
        "층(뒤 → 앞): 7×11 틀 → 피니언(12이 기어) · 고리와 바퀴의 이 층 → 앞판(살 3개, 창) → 12이 기어 손잡이.",
        "주축: 5칸 축, 윗변 4번(뒤에 부시). 피니언 축: 3칸 축, 윗변 6번(뒤에 부시). 두 축 모두 틀 구멍에서 헛돌아요.",
        "주축은 반시계로 고르게. 피니언은 반 바퀴마다 방향이 바뀌어요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "안팎 결손 기어", "1개", gear_layer())])
    out.append(f.save("216-assembly.svg", "216 안팎 결손 기어 조립 그림"))
    return out


def check():
    log, jams = simulate()
    # 구간별 빠르기(ψ 변화 / φ 변화): 둘째 바퀴만
    sec = [r for r in log if r[0] >= PHI0 + 360]
    rates = []
    for i in range(1, len(sec)):
        rates.append((sec[i][1] - sec[i - 1][1]) / STEP)
    fwd = [x for x in rates if x < -0.5]
    rev = [x for x in rates if x > 0.5]
    zero = [x for x in rates if abs(x) <= 0.5]
    mfwd = sorted(fwd)[len(fwd) // 2] if fwd else 0     # 가운데 값(이가 들어오고 나가는 끝은 빼고 보려고)
    mrev = sorted(rev)[len(rev) // 2] if rev else 0
    one = log[0][1], min(log, key=lambda r: abs(r[0] - (PHI0 + 360)))[1], log[-1][1]
    per = (one[1] - one[0]) - (one[2] - one[1])
    # 두 이 구간에 한꺼번에 닿는 자세가 없는지
    both = 0
    for phi, psi, _ in log[::4]:
        p = mv(rot(pinion_body(), psi, 0, 0), D, 0)
        if p.distance(rot(ring_body(), phi, 0, 0)) < 0.05 and p.distance(rot(wheel_body(), phi, 0, 0)) < 0.05:
            both += 1
    gl = gear_layer()
    w_hub = Point(0, 0).buffer(R_WHEEL_SMOOTH, 180).exterior.distance(P.cross_hole())
    thin_web = thin_area(web_plan())
    rim = R_OUT - (RPR + 1.25 * M)
    gap_ring = R_RING_SMOOTH - (D + RPP + M)
    gap_wheel = (D - RPP - M) - R_WHEEL_SMOOTH
    return [
        ("두 바퀴 내내 걸림 없음", not jams, f"걸린 자세 {len(jams)}곳" if jams else "걸림 없음"),
        ("바퀴와 물릴 때: 피니언 반대쪽으로 20/12 = 1.67배(느린 전진, 가운데 값)", abs(mfwd + ZW / ZP) < 0.2, f"{mfwd:.2f}배, 주축 각 {len(fwd) * STEP:.0f}° 동안"),
        ("고리와 물릴 때: 피니언 같은 쪽으로 44/12 = 3.67배(빠른 후진, 가운데 값)", abs(mrev - ZR / ZP) < 0.3, f"{mrev:.2f}배, 주축 각 {len(rev) * STEP:.0f}° 동안"),
        ("방향이 바뀌는 틈(피니언 멈춤)", len(zero) * STEP < 60, f"주축 각 {len(zero) * STEP:.0f}° 동안(한 바퀴에 두 번)"),
        ("바퀴마다 같은 움직임(주기)", abs(per) < 1.5, f"한 바퀴 피니언 {one[1] - one[0]:.1f}° / 다음 바퀴 {one[2] - one[1]:.1f}°"),
        ("고리·바퀴에 한꺼번에 닿는(0.05 mm 안) 자세는 바뀌는 순간뿐", both <= 10, f"{both}곳 / {len(log[::4])} 자세(걸림은 없음)"),
        ("이 없는 곳 ↔ 피니언 이끝(고리 / 바퀴)", gap_ring >= 0.5 and gap_wheel >= 0.5, f"{gap_ring:.1f} / {gap_wheel:.1f} mm"),
        ("살 두께: 고리 바깥 테 / 바퀴 십자 구멍 둘레", rim >= 2.0 and w_hub >= 2.0, f"{rim:.2f} / {w_hub:.2f} mm"),
        ("살 두께: 앞판(2 mm 보다 얇은 곳)", thin_web < 0.5, f"{thin_web:.2f} mm²"),
        ("이끝 두께(바퀴)", CM.tip_thickness(ZW, M, s=math.pi * M / 2 - BL) >= 0.5, f"{CM.tip_thickness(ZW, M, s=math.pi * M / 2 - BL):.2f} mm"),
        ("피니언 축 끝 ↔ 앞판", (T + GL) - 2 * STUD >= 0.3, f"{(T + GL) - 2 * STUD:.1f} mm (3칸 축: 뒤 부시 8 + 틀 7.8, 틀 앞으로 {2 * STUD - T:.1f} mm)"),
    ]
