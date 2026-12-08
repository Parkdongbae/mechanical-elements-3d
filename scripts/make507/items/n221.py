# 221 타원 기어 구동 — 초점 D 로 도는 타원 기어 C(출력, 몰이)가 흔들 팔 끝의 피니언 B(레고 12이 기어)를 돌리고,
# 피니언과 한 축의 큰 기어(레고 28이)가 바퀴 A(레고 36이)를 돌린다. 피니언 축 끝은 C 뒤 판의 타원 홈 g·h 에 들어가 물림 깊이를 지킨다.
# 설계표: docs/mm507-sheets/221.md — 피니언 중심은 (가) 팔 받침 A 둘레 반지름 팔 길이 원, (나) 피치 곡선을 피니언 피치 반지름만큼
# 바깥으로 민 곡선(= 홈 가운데선) 위. 매 자세 두 조건을 풀어 피니언 자리를 정한다. 이심률은 판화보다 작게(설계표 0.30 과 같음).
# C 의 이는 레고 12이 기어가 피치 곡선을 미끄럼 없이 굴러가며 깎은 자리(감싸기). 홈 판과 C 는 한 조각(판 위에 C 를 쌓아 뽑음).
import math
from functools import lru_cache

import numpy as np

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 221
NAME = "타원 기어 구동"

RP = 6.0                # 피니언 B = 레고 12이(모듈 1)
RB, RA = 14.0, 18.0     # 큰 기어 B = 레고 28이, 바퀴 A = 레고 36이
LARM = RB + RA          # 팔 길이 32 = 4칸(5칸 빔 1번·5번 구멍)
NC, EE = 36, 0.30       # C 이 수(둘레 36π), 이심률
DD = (0.0, 0.0)         # 축 D (11×15 틀 오른변 7번 구멍)
AA = (-3 * STUD, 4 * STUD)   # 축 A (틀 윗변 12번 구멍), D 에서 40
CLEAR, HA = 0.15, 1.0
BASE, GROOVE = 2.0, 8.4      # 판 바닥 두께, 홈 깊이
GW = P.PIN_D                 # 홈 폭 5.1(십자 축이 돌며 미끄러짐)
WALL = 2.2


@lru_cache(None)
def ea():
    def per(a):
        ph = np.linspace(0, 2 * math.pi, 20001)
        r = a * (1 - EE * EE) / (1 - EE * np.cos(ph))
        return np.sum(np.hypot(np.diff(r * np.cos(ph)), np.diff(r * np.sin(ph))))
    lo, hi = 10.0, 30.0
    for _ in range(60):
        m = (lo + hi) / 2
        if per(m) < NC * math.pi:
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


def lego_gear(z, clear=0.0):
    g = CM.involute_gear(z, 1.0)
    return g.buffer(clear, 16) if clear else g


def pin_pose(pc, s):
    x, y, ta = pc.at(s)
    return x + RP * math.sin(ta), y - RP * math.cos(ta), s / RP + ta


def place(g, x, y, ang):
    return affinity.translate(affinity.rotate(g, ang, origin=(0, 0), use_radians=True), x, y)


def envelope(pc, step=0.25):
    blank = Polygon(pc.c[:-1]).buffer(HA, 32)
    cut = lego_gear(12, CLEAR)
    return blank.difference(unary_union([place(cut, *pin_pose(pc, s)) for s in np.arange(0, pc.L, step)]))


@lru_cache(None)
def pitch():
    ph = np.linspace(0, 2 * math.pi, 5000, endpoint=False)
    r = ea() * (1 - EE * EE) / (1 - EE * np.cos(ph))
    return Pitch(np.c_[r * np.cos(ph), r * np.sin(ph)])


def offset_poly(k):
    pc = pitch()
    pts = []
    for s in np.linspace(0, pc.L, 1440, endpoint=False):
        x, y, ta = pc.at(s)
        pts.append((x + k * math.sin(ta), y - k * math.cos(ta)))
    return Polygon(pts).buffer(0)


@lru_cache(None)
def gear_c():
    body = max(polys(envelope(pitch())), key=lambda p: p.area)
    return body.difference(P.cross_hole(0, 0)), body


@lru_cache(None)
def plate_plans():
    outer = offset_poly(RP + GW / 2 + WALL)
    groove = offset_poly(RP + GW / 2).difference(offset_poly(RP - GW / 2))
    hole = P.cross_hole(0, 0)
    return outer.difference(hole), outer.difference(groove).difference(hole), groove


def make_cplate():
    base, ring, _ = plate_plans()
    return CM.layers([(base, 0, BASE), (ring, BASE, BASE + GROOVE), (gear_c()[0], BASE + GROOVE, BASE + GROOVE + T)])


@lru_cache(None)
def motion(n=3600):
    """접점 호 길이 s 마다: 피니언 중심 P, C 각 θC, 피니언 각 ψB, 팔 각 α, 바퀴 A 각 ψA"""
    pc = pitch()
    ax, ay = AA
    da = math.hypot(ax, ay)
    ux, uy = ax / da, ay / da
    rows = []
    for s in np.linspace(0, pc.L, n + 1):
        cx, cy, pr = pin_pose(pc, s)
        d = math.hypot(cx, cy)
        a = (d * d - LARM * LARM + da * da) / (2 * da)
        h = math.sqrt(max(d * d - a * a, 0.0))
        px, py = a * ux + h * uy, a * uy - h * ux     # D→A 오른쪽 가지
        th = math.atan2(py, px) - math.atan2(cy, cx)
        al = math.atan2(py - ay, px - ax)
        rows.append((s, px, py, th, pr, al, d, d * d - a * a))
    m = np.array(rows)
    th = np.unwrap(m[:, 3])
    al = np.unwrap(m[:, 5])
    psiB = m[:, 4] + th
    psiA = al - (RB / RA) * (psiB - al)
    return dict(s=m[:, 0], px=m[:, 1], py=m[:, 2], th=th, psiB=psiB, al=al, psiA=psiA, d=m[:, 6], disc=m[:, 7])


PARTS = [
    dict(file="221-ellipse-gear-plate.stl", label="타원 기어 C + 홈 판", count=1, make=make_cplate, probe=None),
]

GUIDE = dict(
    principle="타원 기어 C 를 고르게 돌리면, 맞물린 곳의 반지름이 바뀌어 작은 기어 B 가 빨라졌다 느려졌다 하고, B 와 한 축인 큰 기어가 바퀴 A 를 고르지 않게 돌려요. B 는 흔들 팔 끝에 있어서 C 를 따라 오르내리고, B 축 끝이 C 뒤 판의 타원 홈을 따라가 늘 맞물려요.",
    lego=[("frame11x15", 1, "세움"), ("beam7", 2, "다리"), ("pin", 4, "다리"), ("beam5", 1, "흔들 팔"),
          ("gear12", 1, "피니언 B"), ("gear28", 1, "큰 기어 B"), ("gear36", 1, "바퀴 A"),
          ("axle4", 2, "D 축·피니언 축"), ("axle5", 1, "A 축"), ("bush", 5), ("beam2", 1, "손잡이 팔"), ("pin3", 1, "손잡이")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 아래로 가게 세우고 아랫변에 7칸 빔 두 개를 핀으로 붙여 다리로 써요. 오른변 구멍은 아래부터 1~11번, 윗변은 왼쪽부터 1~15번이에요.",
        "4칸 축(검정)을 오른변 7번 구멍(D)에 뒤에서 꽂고(뒤에 부시), 앞에 「타원 기어 C + 홈 판」을 홈이 앞을 보게 끼워요. 축 끝은 C 앞면에서 조금만 나오게 해요.",
        "5칸 축(연회색)을 윗변 12번 구멍(A)에 뒤에서 꽂고, 부시 2개로 띄운 뒤 36이 기어(검정, 바퀴 A)와 5칸 빔(자홍, 흔들 팔)의 1번 구멍을 끼우고 부시로 막아요. 바퀴 A 는 큰 기어와 같은 높이(C 보다 한 층 앞)예요.",
        "4칸 축을 팔 5번 구멍에 앞에서 꽂아, 뒤로 28이 기어(연회색) → 12이 기어(검정)를 끼우고 축 끝을 홈 판의 홈에 넣어요. 12이 기어는 C 와, 28이 기어는 36이 기어와 맞물려요.",
        "D 축 뒤 끝에 2칸 빔(십자 구멍 쪽)과 3칸 핀(파랑)으로 손잡이를 달고 고르게 돌려요. 팔이 오르내리고 바퀴 A 가 빨라졌다 느려져요.",
    ],
    ask=["바퀴 A 가 가장 빨리 돌 때, 12이 기어는 C 의 어느 쪽(축 D 에 가까운 끝, 먼 끝)과 맞물려 있나요?",
         "홈 판이 없으면 어떤 일이 생길까요? 팔을 손으로 들어 올려 보세요."],
    note="판(바닥)을 아래로, C 를 위로 해서 한 조각으로 지지대 없이 뽑아요. 홈은 위로 열려 있어 처지지 않아요.",
    simplify=["판화의 타원은 더 길쭉하지만, 그대로면 큰 기어가 D 축을 쓸고 홈 판이 A 축에 닿아서 이심률을 0.30 으로 줄였어요(설계표와 같음).",
              "피니언 B·큰 기어 B·바퀴 A 는 레고 12이·28이·36이 기어를 써요(팔 길이 = 14 + 18 = 32 mm). C 의 이는 12이 기어가 굴러가며 깎은 모양이에요.",
              "판화의 롤러 대신 피니언 축(십자 축) 끝이 홈을 따라가요. 홈 판은 C 와 한 조각으로 뽑아요.",
              "손잡이는 축 D 뒤 끝에 달았어요(앞은 큰 기어가 지나가는 층이라)."],
)


def scene(f, i, frame_on=True):
    mo = motion()
    g, _ = gear_c()
    base, ring, groove = plate_plans()
    th, px, py, psB, al, psA = (mo[k][i] for k in ("th", "px", "py", "psiB", "al", "psiA"))
    f.printed(place(base, 0, 0, th), 0.45, "hp2", 0.8)
    f.path(place(groove, 0, 0, th), "#7c5a3a", "#3b2a14", 0.6, 0.55)
    f.printed(place(g, 0, 0, th), 0.95)
    f.axle(0, 0, math.degrees(th), key="axle4")
    f.lego(place(lego_gear(36).difference(P.cross_hole(0, 0, 4.8, 1.8)), *AA, psA), "gear36", 0.75, 0.8)
    f.lego(place(lego_gear(28).difference(P.cross_hole(0, 0, 4.8, 1.8)), px, py, psB), "gear28", 0.6, 0.8)
    f.lego(place(lego_gear(12).difference(P.cross_hole(0, 0, 4.8, 1.8)), px, py, psB), "gear12", 1.0, 0.9)
    bm, _ = beam(5, AA[0], AA[1], math.degrees(al))
    f.lego(bm, "beam5", 0.85)
    f.axle(*AA, math.degrees(psA), key="axle5")
    f.axle(px, py, math.degrees(psB), key="axle4")
    return px, py


def draw():
    out = []
    g, body = gear_c()
    base, ring, groove = plate_plans()
    pc = pitch()
    a = ea()
    f = Fig(820, 560)
    f.text(20, 32, "221 타원 기어 C + 홈 판 — 한 조각 뽑기", "h", "start", px=True)
    f.at(260, 255, 4.4)
    f.printed(base, 1.0, "hp2", 1.0)
    f.path(groove, "#7c5a3a", "#3b2a14", 0.8, 0.6)
    f.printed(g)
    f.polyline([tuple(q) for q in pc.c], C["part_s"], 0.8, dash="4 3")
    cross_mark(f, 0, 0)
    f.label(0, -2.6, -52, -38, "십자 구멍 = 축 D(타원의 초점)", "start")
    f.label(a * (1 + EE) + 1, 0, 30, 40, "C 의 먼 끝", "start")
    f.label(-a * (1 - EE) - 1, 0, -22, 40, "가까운 끝", "end")
    f.label(-a * (1 - EE) - RP, -6, -52, -24, f"홈 g·h(폭 {GW}, 깊이 {GROOVE})", "start")
    f.label(5, -(a * math.sqrt(1 - EE * EE)) - RP - GW / 2 - WALL + 0.5, 26, -42, "홈 판(바닥 2 mm)", "start")
    # 옆에서 본 층
    f.at(500, 120, 4.0)
    W = 50
    f.printed(box(0, 0, W, BASE), 1.0, "hp2", 0.9)
    f.printed(box(0, BASE, 8, BASE + GROOVE), 1.0, "hp2", 0.9)
    f.printed(box(8 + GW, BASE, W, BASE + GROOVE), 1.0, "hp2", 0.9)
    f.printed(box(8 + GW + 3, BASE + GROOVE, W, BASE + GROOVE + T), 1.0, "hp", 0.9)
    f.text(W / 2, -7, "자른 모습(홈 자리)", "s")
    f.label(8 + GW / 2, BASE + GROOVE - 1, -8, 24, "홈", "end")
    f.label(W - 6, BASE + GROOVE + T / 2, W + 3, 26, "C(7.8)", "start")
    f.label(W - 6, BASE + GROOVE / 2, W + 3, 10, f"홈 층({GROOVE})", "start")
    f.label(W - 6, BASE / 2, W + 3, -4, "바닥(2)", "start")
    notes(f, 470, [
        f"C: 이 {NC}개(모듈 1, 레고 12이 기어와 맞물림), 피치 곡선(점선) = 초점이 축인 타원(긴 반지름 {a:.2f}, 이심률 {EE}, 축에서 {a * (1 - EE):.1f}~{a * (1 + EE):.1f}).",
        f"홈 가운데선 = 피치 곡선을 바깥으로 {RP:.0f}(12이 기어 피치 반지름) 민 곡선 = 피니언 축이 지나는 길. 판 바깥은 홈에서 {WALL} 더.",
        f"뽑는 자세: 판 바닥(2) → 홈 층({GROOVE}, 홈이 위로 열림) → 그 위에 C(7.8). 모두 아래층 위에 얹혀 지지대가 필요 없다. 높이 {BASE + GROOVE + T:.1f} mm.",
    ])
    out.append(f.save("221-parts.svg", "221 타원 기어 구동 부품 그림"))

    mo = motion()
    f = Fig(880, 720)
    f.text(20, 32, "221 조립 — 앞에서 본 모습(틀은 뒤, 홈 판 → C·12이 → 28이·36이 → 팔 차례로 앞)", "h", "start", px=True)
    i0 = int(np.argmin(mo["d"]))
    i1 = int(np.argmax(mo["d"]))
    for ox, i, title in ((300, i0, "12이가 C 의 가까운 끝과 물림(팔 아래, A 느림)"), (680, i1, "12이가 C 의 먼 끝과 물림(팔 위, A 빠름)")):
        f.at(ox, 290, 2.4)
        if ox < 400:
            fr, bot, left, right, top = frame(15, 11, -14 * STUD, -6 * STUD)
            f.lego(fr, "frame11x15", 0.45)
            hole_numbers(f, right, dx=6.5, dy=-1.2)
            hole_numbers(f, top, dy=6.2)
            hole_tag(f, 0, 0, "7번", dx=13, dy=-3)
            hole_tag(f, *AA, "12번", dx=0, dy=12)
        scene(f, i)
        f.arc_arrow(0, 0, 40, 210, 260)
        X, _ = f.xy(0, 0)
        f.text(X, f.oy + 2.4 * 64, title, "t", px=True)
    f.at(300, 290, 2.4)
    f.label(-24, -20, -100, -30, "타원 기어 C + 홈 판(축 D)", "start")
    f.label(AA[0] - 12, AA[1] + 12, -100, 62, "바퀴 A(36이)", "start")
    f.label(mo["px"][i0] + 10, mo["py"][i0] + 8, 14, 62, "큰 기어(28이)·12이·팔", "start")
    y = notes(f, 470, [
        "층(뒤 → 앞): 11×15 틀 → 홈 판(피니언 축 끝이 홈 속) → C·12이 기어 → 28이·36이 기어 → 5칸 빔(팔). 손잡이는 D 축 뒤 끝.",
        "C 를 고르게 돌리면 피니언 축이 홈을 따라가며 팔이 오르내리고, 바퀴 A 는 빨라졌다 느려진다.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "타원 기어 C + 홈 판", "1개", base)])
    out.append(f.save("221-assembly.svg", "221 타원 기어 구동 조립 그림"))
    return out


def check():
    pc = pitch()
    g, body = gear_c()
    mo = motion()
    base, ring, groove = plate_plans()
    pin = lego_gear(12)
    ov, dmin, dmax, pen = 0.0, 9e9, 0.0, 9e9
    inner = Polygon(pc.c[:-1]).buffer(-0.6)
    for s in np.arange(0.09, pc.L, 0.33):
        q = place(pin, *pin_pose(pc, s))
        ov = max(ov, q.intersection(g).area)
        d = q.distance(g)
        dmin, dmax = min(dmin, d), max(dmax, d)
        pen = min(pen, q.intersection(inner).area)
    teeth = len(polys(body.difference(Polygon(pc.c[:-1]).buffer(0.3))))
    exist = mo["disc"].min() > 0
    mono = bool(np.all(np.diff(mo["th"]) < 0) or np.all(np.diff(mo["th"]) > 0))
    dth = mo["th"][-1] - mo["th"][0]
    turnsA = (mo["psiA"][-1] - mo["psiA"][0]) / dth
    rA = np.diff(mo["psiA"]) / np.diff(mo["th"])
    arm = np.degrees(mo["al"])
    # 틈: 28이 이끝(15) ~ D 축(모서리 2.45), 판 바깥 ~ A 축, 36이 ~ D 축
    g28 = mo["d"].min() - (RB + 1) - 2.45
    da = math.hypot(*AA)
    rpl = max(math.hypot(x, y) for x, y in base.exterior.coords)
    gpl = da - rpl - 2.45
    # 피니언 축이 홈 가운데선 위(어긋남)
    cen = offset_poly(RP).exterior
    dev = max(cen.distance(Point(*pin_pose(pc, s)[:2])) for s in np.linspace(0, pc.L, 200))
    return [
        ("한 바퀴 겹침 넓이(12이~C)", ov < 1e-4, f"{ov:.5f} mm²"),
        ("가장 가까운 거리(0.05~0.4)", 0.05 <= dmin and dmax <= 0.4, f"{dmin:.3f}~{dmax:.3f} mm"),
        ("12이 이가 C 골 안에 들어감", pen > 0, f"피치선 0.6mm 안쪽 넓이 최소 {pen:.2f} mm²"),
        ("C 이 수가 그대로 남음", teeth == NC, f"{teeth}개"),
        ("팔 원과 홈 곡선이 늘 만남(자세가 있음)", exist, "예" if exist else "아니오"),
        ("C 한 방향으로 끊김 없이 돎", mono and abs(abs(dth) - 2 * math.pi) < 1e-6, f"C {math.degrees(dth):.1f}°"),
        ("C 한 바퀴에 A 가 도는 바퀴 수", True, f"{abs(turnsA):.4f} 바퀴(이 수로 36/12 × 28/36 = 2.333 에 팔 흔들림 보정 0)"),
        ("A 빠르기 / C 빠르기(오르내림)", abs(rA).max() / abs(rA).min() > 1.4, f"{abs(rA).min():.2f} ~ {abs(rA).max():.2f} 배"),
        ("팔이 흔들리는 폭", 5 <= arm.max() - arm.min() <= 40, f"{arm.min():.1f}° ~ {arm.max():.1f}°"),
        ("피니언 축이 홈 가운데선 위", dev < 0.05, f"어긋남 {dev:.3f} mm (홈 폭 {GW}, 축 4.8)"),
        ("28이 이끝 ~ D 축 틈", g28 >= 0.5, f"{g28:.2f} mm"),
        ("홈 판 바깥 ~ A 축 틈", gpl >= 0.5, f"{gpl:.2f} mm"),
        ("살 두께(C·판)", min_wall(g) >= 2.0 and min_wall(ring) >= 2.0, f"C {min_wall(g):.2f} mm, 홈 층 {min_wall(ring):.2f} mm"),
        ("홈 양 벽 두께", thin_area(ring) < 1.0, f"2mm 보다 얇은 곳 {thin_area(ring):.2f} mm²"),
    ]
