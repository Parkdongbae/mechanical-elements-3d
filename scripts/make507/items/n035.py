# 035 슬롯 막대 달린 타원 기어 — 한가운데에 축이 있는 타원 기어(출력)와 레고 12이 기어(피니언)가 맞물린다.
# 피니언 축은 홈 막대(출력)의 긴 홈을 따라 미끄러지고, 고무줄이 피니언을 타원 쪽으로 당겨 늘 맞물리게 한다.
# 설계표: docs/mm507-sheets/035.md 「검증 수정(Fable)」 — 막대 축 = 타원 한가운데, 막대 각은 고정, 피니언은 홈 위에서 반지름만 바뀜,
# 당기는 스프링(여기서는 상자 고무줄). 타원 이는 레고 12이 기어가 피치 곡선을 미끄럼 없이 굴러가며 깎은 자리(감싸기)로 만든다.
import math
from functools import lru_cache

import numpy as np

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 35
NAME = "슬롯 막대 달린 타원 기어"

RP = 6.0            # 레고 12이 기어 피치 반지름(모듈 1)
N_E = 40            # 타원 이 수 → 둘레 40π
EA = 24.0           # 타원 피치 긴 반지름(짧은 반지름은 둘레가 40π 가 되게 푼다)
CLEAR = 0.15        # 깎을 때 피니언을 키운 만큼(틈)
HA = 1.0            # 타원 이끝(피치 바깥 1.0 = 모듈 1)
MARK = (12.0, 0.0)  # 표시 핀 구멍
HOOK = (-STUD, 2 * STUD)   # 고무줄 거는 핀 구멍(막대)
BAR_W = 5.5         # 막대 반폭


@lru_cache(None)
def eb():
    def per(b):
        t = np.linspace(0, 2 * math.pi, 20001)
        return np.sum(np.hypot(np.diff(EA * np.cos(t)), np.diff(b * np.sin(t))))
    lo, hi = 10.0, EA
    for _ in range(60):
        m = (lo + hi) / 2
        if per(m) < N_E * math.pi:
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


# ── 비원형 기어 도구 ──
class Pitch:
    """닫힌 피치 곡선(반시계 점). at(s) → (x, y, 접선각)"""
    def __init__(self, xy):
        xy = np.asarray(xy, float)
        c = np.vstack([xy, xy[:1]])
        seg = np.hypot(*np.diff(c, axis=0).T)
        self.s = np.concatenate([[0], np.cumsum(seg)])
        self.L = self.s[-1]
        self.c = c
        t = np.roll(xy, -1, 0) - np.roll(xy, 1, 0)
        ang = np.unwrap(np.arctan2(t[:, 1], t[:, 0]))
        self.tau = np.concatenate([ang, [ang[0] + 2 * math.pi]])

    def at(self, s):
        k, s0 = divmod(s, self.L)
        x = np.interp(s0, self.s, self.c[:, 0])
        y = np.interp(s0, self.s, self.c[:, 1])
        ta = np.interp(s0, self.s, self.tau) + 2 * math.pi * k
        return x, y, ta


def lego12(clear=0.0):
    g = CM.involute_gear(12, 1.0)
    return g.buffer(clear, 16) if clear else g


def pin_pose(pc, s):
    """접점이 호 길이 s 일 때 피니언 중심(기어 좌표)과 피니언 각(미끄럼 없이 바깥을 구름)"""
    x, y, ta = pc.at(s)
    return x + RP * math.sin(ta), y - RP * math.cos(ta), s / RP + ta


def place(g, x, y, ang):
    return affinity.translate(affinity.rotate(g, ang, origin=(0, 0), use_radians=True), x, y)


def envelope(pc, step=0.25):
    """피치 곡선 + 이끝 판에서, 굴러가는 레고 12이 기어(틈만큼 키움)가 지나간 자리를 깎아 낸다"""
    blank = Polygon(pc.c[:-1]).buffer(HA, 32)
    cut = lego12(CLEAR)
    ss = np.arange(0, pc.L, step)
    return blank.difference(unary_union([place(cut, *pin_pose(pc, s)) for s in ss]))


@lru_cache(None)
def pitch():
    t = np.linspace(0, 2 * math.pi, 4000, endpoint=False)
    return Pitch(np.c_[EA * np.cos(t), eb() * np.sin(t)])


@lru_cache(None)
def gear():
    pc = pitch()
    body = envelope(pc)
    body = max(polys(body), key=lambda p: p.area)
    holes = unary_union([P.cross_hole(0, 0), P.round_hole(*MARK)])
    return body.difference(holes), body


@lru_cache(None)
def motion(n=2000):
    """접점 s 마다: 피니언 중심 반지름 ρ, 타원 각 θe(막대가 +x 에 고정), 피니언 세계 각 ψ"""
    pc = pitch()
    ss = np.linspace(0, pc.L, n + 1)
    rows = []
    for s in ss:
        cx, cy, pr = pin_pose(pc, s)
        A = math.atan2(cy, cx)
        rows.append((s, math.hypot(cx, cy), A, pr))
    a = np.array(rows)
    A = np.unwrap(a[:, 2])
    the = -A
    psi = a[:, 3] + the
    return ss, a[:, 1], the, psi


def bar():
    x1 = EA + RP + 1.0 + 2.55 + 3.0
    g = unary_union([LineString([(-2 * STUD, 0), (x1, 0)]).buffer(BAR_W, 32),
                     LineString([(-STUD, 0), HOOK]).buffer(BAR_W, 32)])
    ss, rho, _, _ = motion()
    slot = LineString([(rho.min() - 1.0, 0), (rho.max() + 1.0, 0)]).buffer(P.PIN_D / 2, 32)
    holes = unary_union([P.round_hole(0, 0), P.round_hole(-STUD, 0), P.round_hole(-2 * STUD, 0), P.round_hole(*HOOK), slot])
    return g.difference(holes)


PARTS = [
    dict(file="035-ellipse-gear.stl", label="타원 기어(가운데 축)", count=1,
         make=lambda: CM.layers([(gear()[0], 0, T)]), probe=None),
    dict(file="035-slot-bar.stl", label="홈 막대", count=1,
         make=lambda: CM.layers([(bar(), 0, T)]), probe=None),
]

GUIDE = dict(
    principle="12이 기어(피니언)를 고르게 돌리면 타원 기어는 반대로 돌면서 한 바퀴에 두 번 빨라졌다 느려져요. 맞물린 곳의 반지름이 바뀌어서 피니언이 홈을 따라 들어갔다 나왔다 하고, 고무줄이 피니언을 늘 타원 쪽으로 당겨 줘요.",
    lego=[("gear12", 1, "피니언"), ("axle3", 1, "타원 축"), ("axle4", 1, "피니언 축"), ("bush", 4),
          ("beam2", 1, "손잡이 팔"), ("pin", 1, "손잡이"), ("pin_free", 2, "고무줄 걸이·표시"), ("band_red", 1, "당기는 고무줄"),
          ("beam7", 1, "손잡이 대")],
    steps=[
        "홈 막대의 둥근 구멍을 왼쪽부터 1·2·3번이라고 해요(3번이 타원 축 자리). 1번·2번 구멍에 핀으로 7칸 빔(하늘색)을 붙여 손잡이 대로 써요. 위로 튀어나온 구멍이 고무줄 걸이예요.",
        "3칸 축(노랑)을 홈 막대 3번 구멍에 뒤에서 꽂고 뒤쪽에 부시를 끼워요. 앞에 타원 기어를 가운데 십자 구멍으로 끼우고 부시로 막아요.",
        "4칸 축(검정)을 긴 홈에 꽂아요. 뒤쪽에 부시, 앞쪽에 12이 기어(검정)를 끼워 타원 기어와 맞물리게 하고, 맨 앞에 2칸 빔(십자 구멍 쪽)을 끼운 뒤 둥근 구멍에 핀을 꽂아 손잡이로 써요.",
        "고무줄 걸이 구멍에 마찰 없는 핀(연회색)을 뒤에서 꽂아요(앞으로 튀어나오면 타원 기어에 닿아요). 빨강 고무줄을 이 핀과 피니언 축 뒤쪽(부시와 막대 사이)에 걸어요.",
        "손잡이로 피니언을 고르게 돌려요. 타원 기어가 빨라졌다 느려지고, 피니언 축이 홈을 따라 오가요. 타원 기어 표시 구멍에 핀을 꽂아 두면 잘 보여요.",
    ],
    ask=["피니언 축이 홈의 가장 바깥에 있을 때와 가장 안쪽에 있을 때, 타원 기어는 언제 더 빨리 돌까요?",
         "고무줄을 빼면 어떤 일이 생길까요? 피니언을 어느 쪽으로 돌릴 때 더 잘 빠질까요?"],
    note="두 부품 모두 바닥에 눕혀 지지대 없이 뽑아요.",
    simplify=["책 그림의 막대 스프링은 상자의 빨강 고무줄로 바꿨어요. 하는 일(피니언을 타원 쪽으로 당김)은 같아요.",
              "레고 빔에는 긴 홈이 없어서 홈 막대는 뽑아요(분류표는 빔으로 된다고 했지만, 피니언 축이 미끄러질 홈이 필요해요).",
              "피니언은 레고 12이 기어를 쓰고, 타원 기어의 이는 그 12이 기어가 굴러가며 깎은 모양으로 만들었어요."],
)


def scene(f, s, label=True):
    """접점 s 자세: 막대(뒤), 타원 기어, 피니언, 고무줄"""
    pc = pitch()
    g, _ = gear()
    ss, rho, the, psi = motion()
    th = float(np.interp(s, ss, the))
    ps = float(np.interp(s, ss, psi))
    r = float(np.interp(s, ss, rho))
    f.printed(bar(), 0.55, "hp2", 0.9)
    f.lego(LineString([HOOK, (r, 0)]).buffer(0.8), "band_red", 1.0, 0.5)
    f.pin(*HOOK, key="pin_free")
    f.printed(place(g, 0, 0, th), 0.95)
    f.axle(0, 0, math.degrees(th), key="axle3")
    mk = place(Point(*MARK), 0, 0, th)
    f.pin(mk.x, mk.y, "pin_free")
    f.lego(place(lego12().difference(P.cross_hole(0, 0, 4.8, 1.8)), r, 0, ps), "gear12", 1.0, 0.9)
    f.axle(r, 0, math.degrees(ps), key="axle4")
    return th, ps, r


def draw():
    out = []
    g, body = gear()
    pc = pitch()
    b = eb()
    f = Fig(820, 560)
    f.text(20, 32, "035 타원 기어(가운데 축)와 홈 막대 — 하나씩 뽑기", "h", "start", px=True)
    f.at(215, 230, 5.2)
    f.printed(g)
    f.polyline([tuple(q) for q in pc.c], C["part_s"], 0.8, dash="4 3")
    cross_mark(f, 0, 0)
    f.label(-1.5, 2.0, -8, 22, "십자 구멍(타원 한가운데)", "end")
    f.label(MARK[0] + 2.6, 0.5, 14, 22, "표시 구멍 Ø5.1", "start")
    f.line(-EA, -1, -EA, -30, "lead")
    f.line(EA, -1, EA, -30, "lead")
    f.dimension(-EA, -28, EA, -28, f"피치 긴 지름 {2 * EA:.0f}", (0, -6))
    f.line(-1, b, -33, b, "lead")
    f.line(-1, -b, -33, -b, "lead")
    f.dimension(-31, -b, -31, b, f"{2 * b:.1f}", (-18, 4))
    f.at(560, 230, 4.2)
    bb = bar()
    f.printed(bb)
    ss, rho, _, _ = motion()
    for i, (x, y) in enumerate([(-2 * STUD, 0), (-STUD, 0), (0, 0)]):
        round_mark(f, x, y)
        hole_tag(f, x, y, f"{i + 1}번", dy=-10)
    round_mark(f, *HOOK)
    f.label(HOOK[0] + 2.6, HOOK[1] + 1, 10, 24, "고무줄 걸이 구멍", "start")
    f.label((rho.min() + rho.max()) / 2, -2.6, 38, -24, f"긴 홈(폭 5.1, 축이 {rho.min():.1f}~{rho.max():.1f} 를 오감)", "end")
    f.text(0, -16, "3번 = 타원 축(둥근 구멍, 축이 돎)", "s")
    notes(f, 460, [
        f"타원 기어: 이 {N_E}개(모듈 1, 레고 12이 기어와 맞물림), 피치 곡선(점선) 긴 반지름 {EA:.0f} · 짧은 반지름 {b:.2f}, 축은 타원 한가운데, 두께 7.8 mm",
        "타원의 이는 레고 12이 기어가 피치 곡선 바깥을 미끄럼 없이 굴러가며 지나간 자리를 깎아 만들었다(틈 0.15).",
        f"홈 막대: 둥근 구멍 8 mm 간격, 홈 가운데선이 타원 축에서 {rho.min() - 1:.1f}~{rho.max() + 1:.1f}. 출력 부품은 주황 빗금으로 그린다.",
    ])
    out.append(f.save("035-parts.svg", "035 슬롯 막대 달린 타원 기어 부품 그림"))

    f = Fig(840, 640)
    f.text(20, 32, "035 조립 — 앞에서 본 모습(홈 막대는 뒤, 고무줄은 막대 뒤쪽)", "h", "start", px=True)
    i_lo, i_hi = int(np.argmin(rho)), int(np.argmax(rho))
    for (ox, idx, title) in ((200, i_lo, "피니언이 가장 안쪽(짧은 반지름과 맞물림)"),
                             (610, i_hi, "피니언이 가장 바깥(긴 반지름과 맞물림)")):
        f.at(ox, 250, 3.6)
        th, ps, r = scene(f, ss[idx])
        f.arc_arrow(r, 0, 12, 100, 200)
        f.arc_arrow(0, 0, 30, 160, 110)
        X, _ = f.xy(0, 0)
        f.text(X, f.oy + 3.6 * 40, title, "t", px=True)
        f.text(r, -16, f"축 위치 {r:.1f}", "s")
        f.path(LineString([HOOK, (r, 0)]).buffer(0.8), "none", "#c91a09", 1.0, dash="3 2")
    f.at(200, 250, 3.6)
    f.label(HOOK[0], HOOK[1] + 2, -30, 36, "고무줄 걸이 핀(뒤에서 꽂음)", "start")
    f.label(-2 * STUD, -3, -40, -24, "홈 막대 1번 구멍", "start")
    f.at(610, 250, 3.6)
    f.label(28, 7, 30, 36, "12이 기어 + 손잡이", "start")
    y = notes(f, 418, [
        "층(뒤 → 앞): 고무줄·부시 → 홈 막대 → 타원 기어·12이 기어(같은 높이) → 부시·손잡이(2칸 빔 + 핀).",
        "피니언을 반시계로 고르게 돌리면 타원 기어는 시계로 돈다. 짧은 반지름과 맞물릴 때 빨리, 긴 반지름과 맞물릴 때 느리게 돈다.",
        "고무줄은 피니언 축 뒤쪽과 걸이 핀을 잇는다. 타원 축 뒤 부시에서 9 mm 넘게 떨어져 지나가 닿지 않는다.",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "타원 기어", "1개", g), ("print", "홈 막대", "1개", bb)])
    out.append(f.save("035-assembly.svg", "035 슬롯 막대 달린 타원 기어 조립 그림"))
    return out


def check():
    pc = pitch()
    g, body = gear()
    pin = lego12()
    ss, rho, the, psi = motion()
    ov, dmin, dmax, pen = 0.0, 9e9, 0.0, 9e9
    inner = Polygon(pc.c[:-1]).buffer(-0.6)
    for s in np.arange(0.11, pc.L, 0.37):       # 깎은 자리 사이 자세까지
        q = place(pin, *pin_pose(pc, s))
        ov = max(ov, q.intersection(g).area)
        pen = min(pen, q.intersection(inner).area)
        d = q.distance(g)
        dmin, dmax = min(dmin, d), max(dmax, d)
    teeth = len(polys(body.difference(Polygon(pc.c[:-1]).buffer(0.3))))
    ratio = np.diff(the) / np.diff(psi)
    mono = bool(np.all(np.diff(psi) > 0) and np.all(np.diff(the) < 0))
    turn_p = (psi[-1] - psi[0]) / (2 * math.pi)
    # 고무줄: 고리 길이 ≈ 2d + π(핀 4.8 + 축 4.8)/2·2, 빨강 고무줄 둘레 75
    d = np.hypot(rho - HOOK[0], HOOK[1])
    loop = 2 * d + math.pi * 4.8
    stretch = loop / (24 * math.pi)
    linegap = np.abs(rho * HOOK[1]) / d
    bb = bar()
    return [
        ("한 바퀴 겹침 넓이(피니언~타원)", ov < 1e-4, f"{ov:.5f} mm²"),
        ("가장 가까운 거리(0.05~0.4)", 0.05 <= dmin and dmax <= 0.4, f"{dmin:.3f}~{dmax:.3f} mm"),
        ("피니언 이가 타원 골 안에 들어감", pen > 0, f"피치선 0.6mm 안쪽 넓이 최소 {pen:.2f} mm²"),
        ("이 수가 그대로 남음", teeth == N_E, f"{teeth}개"),
        ("피니언 한 방향, 타원 반대 방향으로 끊김 없이", mono, "예" if mono else "아니오"),
        ("타원 한 바퀴에 피니언 40/12 바퀴", abs(turn_p - N_E / 12) < 0.01, f"{turn_p:.3f} 바퀴"),
        ("타원 빠르기 / 피니언 빠르기", ratio.min() < 0 and abs(ratio).max() / abs(ratio).min() > 1.5,
         f"{abs(ratio).min():.3f} ~ {abs(ratio).max():.3f} (한 바퀴에 두 번 오르내림)"),
        ("피니언 축이 홈을 오가는 폭", 6.0 <= rho.max() - rho.min() <= 10.0, f"{rho.min():.2f} ~ {rho.max():.2f} mm"),
        ("고무줄이 늘 당김(빨강 Ø24 둘레 75)", stretch.min() > 1.05 and stretch.max() < 1.8, f"늘어난 비 {stretch.min():.2f} ~ {stretch.max():.2f}"),
        ("고무줄 ~ 타원 축 뒤 부시(반지름 3.75)", linegap.min() - 3.75 >= 3.0, f"{linegap.min():.1f} mm 떨어져 지나감"),
        ("살 두께(타원 기어)", min_wall(g) >= 2.0, f"{min_wall(g):.2f} mm"),
        ("살 두께(홈 막대)", min_wall(bb) >= 2.0, f"{min_wall(bb):.2f} mm"),
    ]
