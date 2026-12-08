# 201 불규칙 기어와 진동 팔 — 축이 치우친 타원 기어(출력)를 고르게 돌리면, 흔들 팔 끝의 피니언(레고 12이)이 밀려나며
# 팔이 고르지 않게 흔들리고, 피니언은 빨라졌다 느려지며 돈다. 피니언과 한 축의 작은 도르래가 고무줄 벨트로 팔 받침 축의
# 큰 도르래를 돌리고, 팔의 짧은 쪽 끝에 매단 막대 A 가 고르지 않게 오르내린다.
# 설계표: docs/mm507-sheets/201.md 「사용자 지적 수정: 타원 기어」 — 피니언 중심은 팔 받침 Q 둘레 반지름 팔 길이 원과,
# 피치 곡선을 피니언 피치 반지름만큼 바깥으로 민 곡선의 교점(기어 각마다 풀이). 축은 타원 중심에서 긴 축 쪽으로 치우침.
# 기어의 이는 레고 12이 기어가 피치 곡선을 미끄럼 없이 굴러가며 깎은 자리(감싸기).
import math
from functools import lru_cache

import numpy as np

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 201
NAME = "불규칙 기어와 진동 팔"

RP = 6.0                    # 피니언 = 레고 12이
N_G = 28                    # 기어 이 수 → 둘레 28π
EA, EC = 16.0, 8.0          # 타원 긴 반지름, 축 → 타원 중심 치우침
CLEAR, HA = 0.15, 1.0
OO = (0.0, 0.0)             # 기어 축(11×15 틀 왼변 7번 구멍)
QQ = (3 * STUD, 4 * STUD)   # 팔 받침 축(틀 윗변 4번 구멍)
LA = 4 * STUD               # 팔 길이(L 빔 긴 쪽: 모서리 → 5번째 구멍)
LS = 2 * STUD               # 팔 짧은 쪽(모서리 → 3번째 구멍): 막대 A 를 매담
R_SMALL = CM.PUL_R["small"] - CM.PUL_DEPTH    # 도르래 홈 바닥 반지름
R_BIG = CM.PUL_R["big"] - CM.PUL_DEPTH
ROD_N = 3                   # 막대 A = 3칸 빔(노랑) — 더 길면 12이 기어에 닿음


@lru_cache(None)
def eb():
    def per(b):
        t = np.linspace(0, 2 * math.pi, 20001)
        return np.sum(np.hypot(np.diff(EA * np.cos(t)), np.diff(b * np.sin(t))))
    lo, hi = 5.0, EA
    for _ in range(60):
        m = (lo + hi) / 2
        if per(m) < N_G * math.pi:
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
    x, y, ta = pc.at(s)
    return x + RP * math.sin(ta), y - RP * math.cos(ta), s / RP + ta


def place(g, x, y, ang):
    return affinity.translate(affinity.rotate(g, ang, origin=(0, 0), use_radians=True), x, y)


def envelope(pc, step=0.2):
    blank = Polygon(pc.c[:-1]).buffer(HA, 32)
    cut = lego12(CLEAR)
    return blank.difference(unary_union([place(cut, *pin_pose(pc, s)) for s in np.arange(0, pc.L, step)]))


@lru_cache(None)
def pitch():
    t = np.linspace(0, 2 * math.pi, 4000, endpoint=False)
    return Pitch(np.c_[EC + EA * np.cos(t), eb() * np.sin(t)])


@lru_cache(None)
def gear():
    body = max(polys(envelope(pitch())), key=lambda p: p.area)
    holes = unary_union([P.cross_hole(0, 0), P.round_hole(2 * STUD, 0)])
    return body.difference(holes), body


@lru_cache(None)
def motion(n=3000):
    """접점 s 마다: 피니언 중심 P, 기어 각 φ, 피니언 각 ψ, 팔 각 α(긴 쪽 방향), 큰 도르래 각, 막대 A 매단 점"""
    pc = pitch()
    qx, qy = QQ
    dq = math.hypot(qx, qy)
    ux, uy = qx / dq, qy / dq
    rows = []
    for s in np.linspace(0, pc.L, n + 1):
        cx, cy, pr = pin_pose(pc, s)
        d = math.hypot(cx, cy)
        a = (d * d - LA * LA + dq * dq) / (2 * dq)
        h2 = d * d - a * a
        h = math.sqrt(max(h2, 0.0))
        c1 = (a * ux + h * uy, a * uy - h * ux)
        c2 = (a * ux - h * uy, a * uy + h * ux)
        px, py = max(c1, c2, key=lambda q: q[0])     # 오른쪽 가지(팔이 받침 아래로 늘어진 쪽)
        ph = math.atan2(py, px) - math.atan2(cy, cx)
        al = math.atan2(py - qy, px - qx)
        rows.append((s, px, py, ph, pr, al, d, h2))
    m = np.array(rows)
    ph = np.unwrap(m[:, 3])
    al = np.unwrap(m[:, 5])
    psi = m[:, 4] + ph
    big = al + (R_SMALL / R_BIG) * (psi - al)
    sx = qx + LS * np.cos(al + math.pi / 2)
    sy = qy + LS * np.sin(al + math.pi / 2)
    return dict(s=m[:, 0], px=m[:, 1], py=m[:, 2], ph=ph, psi=psi, al=al, big=big, d=m[:, 6], disc=m[:, 7], hx=sx, hy=sy)


def belt_path(px, py, n=60):
    """작은 도르래(P)와 큰 도르래(Q)를 감는 열린 벨트 가운데선(점 목록)"""
    qx, qy = QQ
    dx, dy = px - qx, py - qy
    D = math.hypot(dx, dy)
    base = math.atan2(dy, dx)
    be = math.asin((R_BIG - R_SMALL) / D)
    out = []
    nn = math.pi / 2 - be           # 곧은 가닥의 법선 각(밑선에서)
    for t in np.linspace(base + nn, base + 2 * math.pi - nn, n):     # 큰 도르래: 먼 쪽(반 바퀴보다 조금 더)
        out.append((qx + R_BIG * math.cos(t), qy + R_BIG * math.sin(t)))
    for t in np.linspace(base - nn, base + nn, n):                    # 작은 도르래: 먼 쪽
        out.append((px + R_SMALL * math.cos(t), py + R_SMALL * math.sin(t)))
    return out


PARTS = [
    dict(file="201-irregular-gear.stl", label="불규칙(타원) 기어", count=1,
         make=lambda: CM.layers([(gear()[0], 0, T)]), probe=None),
]

GUIDE = dict(
    principle="축이 한쪽으로 치우친 타원 기어를 고르게 돌리면, 축에서 맞물린 곳까지 거리가 바뀌어 흔들 팔 끝의 작은 기어가 밀려났다 돌아오며 팔이 고르지 않게 흔들려요. 작은 기어도 빨라졌다 느려지며 돌고, 팔에 매단 막대 A 는 고르지 않게 오르내려요.",
    lego=[("frame11x15", 1, "세움"), ("beam7", 2, "다리"), ("beam3_yellow", 1, "막대 A"), ("pin", 4, "다리"), ("lbeam_white", 1, "흔들 팔"),
          ("gear12", 1, "피니언"), ("axle3", 2, "팔 받침 축·피니언 축"), ("axle5", 1, "기어 축"), ("bush", 4),
          ("pin_free", 1, "막대 A 매달기"), ("band_yellow", 1, "벨트"), ("beam2", 1, "손잡이 팔"), ("pin3", 1, "손잡이")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 아래로 가게 세우고 아랫변에 7칸 빔 두 개를 핀으로 붙여 다리로 써요. 왼변 구멍은 아래부터 1~11번, 윗변은 왼쪽부터 1~15번이에요.",
        "3칸 축(노랑)을 윗변 4번 구멍(팔 받침 Q)에 뒤에서 꽂고, 앞에 큰 도르래(공용 901) → L 빔(하양 3×5)의 모서리 구멍을 끼워요. L 빔의 긴 쪽은 아래로, 짧은 쪽은 오른쪽을 보게 해요. 도르래는 축과 함께, L 빔은 축에서 자유롭게 돌아요.",
        "3칸 축을 L 빔 긴 쪽 끝 구멍에 꽂아 뒤에 작은 도르래(공용 901), 앞에 12이 기어(검정)를 끼워요. 노랑 고무줄을 두 도르래 홈에 걸어 벨트로 써요.",
        "5칸 축(연회색)을 왼변 7번 구멍(기어 축 O)에 뒤에서 꽂고 부시 2개로 띄운 뒤 타원 기어를 끼워 12이 기어와 맞물려요. 앞에 2칸 빔(십자 구멍 쪽)과 3칸 핀(파랑)으로 손잡이를 달아요.",
        "L 빔 짧은 쪽 끝 구멍에 마찰 없는 핀(연회색)으로 3칸 빔(노랑, 막대 A)의 1번 구멍을 매달아요. 막대 무게가 팔을 기어 쪽으로 당겨 맞물림을 지켜요. 손잡이를 시계 방향으로 고르게 돌려요.",
    ],
    ask=["타원 기어의 어느 부분(축에 가까운 쪽, 먼 쪽)과 맞물릴 때 12이 기어가 가장 빨리 도나요?",
         "막대 A 는 오를 때와 내려올 때 빠르기가 같나요? 왜 그럴까요?"],
    note="바닥에 눕혀 지지대 없이 뽑아요. 도르래 2개는 공용 부품 901(작은 것·큰 것)을 뽑아 써요.",
    common=["901"],
    simplify=["판화의 평벨트는 상자의 노랑 고무줄로, 작은 풀리·큰 바퀴는 공용 도르래(901 작은 것·큰 것)로 바꿨어요.",
              "판화의 막대 A 는 팔 끝 긴 홈 속 핀에 걸려 안내 둘을 따라 곧게 오르내려요. 여기서는 팔 끝에 핀으로 매달아 무게로 늘어지게 했어요(오르내림은 같고, 아주 조금 옆으로 흔들려요).",
              "피니언을 기어 쪽으로 누르는 힘은 막대 A 의 무게로 얻어요(판화에는 그리지 않음). 판화와 달리 팔이 받침 아래로 늘어져 있어요."],
)


def scene(f, i, frame_on=True):
    mo = motion()
    g, _ = gear()
    px, py, ph, ps, al, big = (mo[k][i] for k in ("px", "py", "ph", "psi", "al", "big"))
    hx, hy = mo["hx"][i], mo["hy"][i]
    if frame_on:
        fr, bot, left, right, top = frame(15, 11, 0, -6 * STUD)
        f.lego(fr, "frame11x15", 0.45)
    f.printed(place(CM.pulley_plan("big"), *QQ, big), 0.6, "hp2", 0.8)
    f.printed(place(CM.pulley_plan("small"), px, py, ps), 0.6, "hp2", 0.8)
    f.polyline(belt_path(px, py), "#b08900", 2.2, close=True)
    lb = unary_union([LineString([(0, 0), (LA, 0)]).buffer(3.6, 24), LineString([(0, 0), (0, LS)]).buffer(3.6, 24)])
    lb = lb.difference(unary_union([Point(k * STUD, 0).buffer(2.4) for k in range(5)] + [Point(0, k * STUD).buffer(2.4) for k in range(1, 3)]))
    f.lego(place(lb, *QQ, al), "lbeam_white", 0.9)
    f.printed(place(g, 0, 0, ph), 0.95)
    f.axle(0, 0, math.degrees(ph), key="axle5")
    f.lego(place(lego12().difference(P.cross_hole(0, 0, 4.8, 1.8)), px, py, ps), "gear12", 1.0, 0.9)
    f.axle(px, py, math.degrees(ps), key="axle3")
    f.axle(*QQ, math.degrees(big), key="axle3")
    rod, _ = beam(ROD_N, hx, hy, -90)
    f.lego(rod, "beam3_yellow", 0.95)
    f.pin(hx, hy, "pin_free")
    return px, py


def draw():
    out = []
    g, body = gear()
    pc = pitch()
    b = eb()
    f = Fig(760, 520)
    f.at(330, 235, 6.5)
    f.text(20, 32, "201 불규칙(타원) 기어 — 1개 뽑기", "h", "start", px=True)
    f.printed(g)
    f.polyline([tuple(q) for q in pc.c], C["part_s"], 0.8, dash="4 3")
    cross_mark(f, 0, 0)
    round_mark(f, 2 * STUD, 0)
    f.label(0, 2.6, -48, 22, "십자 구멍 = 기어 축(타원 중심에서 8 치우침)", "start")
    f.label(2 * STUD + 2.6, 0.5, 30, 20, "표시 구멍 Ø5.1(핀)", "start")
    f.line(0, -3, 0, -24, "lead")
    f.line(EC, -b - 1, EC, -24, "lead")
    f.dimension(0, -22, EC, -22, "8", (0, 14))
    f.line(-(EA - EC), -1, -(EA - EC), -27, "lead")
    f.line(EA + EC, -1, EA + EC, -27, "lead")
    f.dimension(-(EA - EC), -26, EA + EC, -26, f"축에서 {EA - EC:.0f} ~ {EA + EC:.0f}(피치 곡선)", (0, 15))
    notes(f, 440, [
        f"이 {N_G}개(모듈 1, 레고 12이 기어와 맞물림) · 피치 곡선(점선) = 타원(긴 반지름 {EA:.0f}, 짧은 반지름 {b:.2f}), 축은 긴 축 위로 중심에서 {EC:.0f} · 두께 7.8 mm",
        "이는 레고 12이 기어가 피치 곡선 바깥을 미끄럼 없이 굴러가며 지나간 자리를 깎아 만들었다(틈 0.15).",
        "축에서 맞물린 곳까지 거리가 8 ~ 24 로 3배 바뀐다. 출력 부품은 주황 빗금으로 그린다(도르래는 공용 901).",
    ])
    out.append(f.save("201-parts.svg", "201 불규칙 기어와 진동 팔 부품 그림"))

    mo = motion()
    f = Fig(880, 720)
    f.text(20, 32, "201 조립 — 앞에서 본 모습(틀 → 도르래·벨트 → L 빔 → 기어·12이·막대 A 차례로 앞)", "h", "start", px=True)
    i0, i1 = int(np.argmin(mo["al"])), int(np.argmax(mo["al"]))
    for ox, i, title in ((150, i1, "팔이 왼쪽 끝(막대 A 가장 낮음)"), (580, i0, "팔이 오른쪽 끝(막대 A 가장 높음)")):
        f.at(ox, 300, 2.6)
        scene(f, i, frame_on=(ox < 400))
        if ox < 400:
            fr, bot, left, right, top = frame(15, 11, 0, -6 * STUD)
            hole_numbers(f, left, dx=-6.5, dy=-1.2)
            hole_numbers(f, top, dy=6.2)
            hole_tag(f, 0, 0, "7번", dx=-14, dy=4)
            hole_tag(f, *QQ, "4번", dx=0, dy=13)
        f.arc_arrow(0, 0, 32, 120, 70)
        X, _ = f.xy(QQ[0], 0)
        f.text(X, f.oy + 2.6 * 72, title, "t", px=True)
    f.at(150, 300, 2.6)
    f.label(-8, -6, -40, -60, "불규칙(타원) 기어 + 손잡이", "start")
    f.label(mo["hx"][i1] + 3.6, mo["hy"][i1] - 10, 70, -60, "막대 A(3칸 빔, 매달림)", "start")
    f.label(QQ[0] + 10, QQ[1] + 10, 60, 62, "큰 도르래(901)·노랑 고무줄 벨트", "start")
    rod = mo["hy"].max() - mo["hy"].min()
    y = notes(f, 520, [
        "층(뒤 → 앞): 11×15 틀 → 큰·작은 도르래와 고무줄 → L 빔(흔들 팔) → 타원 기어·12이 기어·막대 A → 손잡이.",
        f"기어를 고르게 돌리면 12이 기어가 밀려나 팔이 {math.degrees(mo['al'].max() - mo['al'].min()):.0f}° 흔들리고, 막대 A 는 {rod:.1f} mm 오르내린다.",
        "12이 기어의 회전은 고무줄 벨트로 팔 받침 축의 큰 도르래에 전해진다(두 축 사이는 늘 32 mm 라 벨트가 늘 팽팽).",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "불규칙 기어", "1개", g), ("print", "작은 도르래(901)", "1개", CM.pulley_plan("small")),
             ("print", "큰 도르래(901)", "1개", CM.pulley_plan("big"))])
    out.append(f.save("201-assembly.svg", "201 불규칙 기어와 진동 팔 조립 그림"))
    return out


def check():
    pc = pitch()
    g, body = gear()
    mo = motion()
    pin = lego12()
    ov, dmin, dmax, pen = 0.0, 9e9, 0.0, 9e9
    inner = Polygon(pc.c[:-1]).buffer(-0.6)
    for s in np.arange(0.07, pc.L, 0.29):
        q = place(pin, *pin_pose(pc, s))
        ov = max(ov, q.intersection(g).area)
        d = q.distance(g)
        dmin, dmax = min(dmin, d), max(dmax, d)
        pen = min(pen, q.intersection(inner).area)
    teeth = len(polys(body.difference(Polygon(pc.c[:-1]).buffer(0.3))))
    exist = mo["disc"].min() > 0
    mono = bool(np.all(np.diff(mo["ph"]) < 0))
    ratio = np.diff(mo["psi"]) / np.diff(mo["ph"])
    arm = np.degrees(mo["al"])
    rod = mo["hy"].max() - mo["hy"].min()
    # 틈: 작은 도르래·O 축 부시, 벨트 ~ O 부시, L 빔 ~ O 부시, 막대 A ~ 기어·12이
    gap_pul, gap_belt, gap_arm, gap_rod = 9e9, 9e9, 9e9, 9e9
    O = Point(0, 0)
    for i in range(0, len(mo["s"]), 15):
        px, py = mo["px"][i], mo["py"][i]
        gap_pul = min(gap_pul, math.hypot(px, py) - CM.PUL_R["small"] - 3.75)
        gap_belt = min(gap_belt, LineString(belt_path(px, py) + [belt_path(px, py)[0]]).distance(O) - 1.0 - 3.75)
        gap_arm = min(gap_arm, LineString([QQ, (px, py)]).distance(O) - 3.6 - 3.75)
        rodg = LineString([(mo["hx"][i], mo["hy"][i]), (mo["hx"][i], mo["hy"][i] - (ROD_N - 1) * STUD)]).buffer(3.6)
        gp = place(g, 0, 0, mo["ph"][i])
        gap_rod = min(gap_rod, rodg.distance(gp), rodg.distance(place(pin, px, py, 0).buffer(0)))
    D = LA
    beltlen = 2 * math.sqrt(D * D - (R_BIG - R_SMALL) ** 2) + math.pi * (R_BIG + R_SMALL) + 2 * (R_BIG - R_SMALL) * math.asin((R_BIG - R_SMALL) / D)
    stretch = beltlen / (33 * math.pi)
    # 막대 무게가 팔을 기어 쪽으로: 매단 점이 받침점 오른쪽이고 피니언이 받침 아래(시계로 돌면 피니언이 기어 쪽)
    press = bool(np.all(mo["hx"] > QQ[0] + 5) and np.all(mo["py"] < QQ[1]))
    return [
        ("한 바퀴 겹침 넓이(12이~기어)", ov < 1e-4, f"{ov:.5f} mm²"),
        ("가장 가까운 거리(0.05~0.4)", 0.05 <= dmin and dmax <= 0.4, f"{dmin:.3f}~{dmax:.3f} mm"),
        ("12이 이가 기어 골 안에 들어감", pen > 0, f"피치선 0.6mm 안쪽 넓이 최소 {pen:.2f} mm²"),
        ("기어 이 수가 그대로 남음", teeth == N_G, f"{teeth}개"),
        ("팔 원과 피니언 길이 늘 만남", exist, "예" if exist else "아니오"),
        ("기어 한 방향으로 끊김 없이 돎", mono and abs(mo["ph"][-1] - mo["ph"][0] + 2 * math.pi) < 1e-6, f"{math.degrees(mo['ph'][-1] - mo['ph'][0]):.1f}°"),
        ("피니언 빠르기 / 기어 빠르기", abs(ratio).max() / abs(ratio).min() > 2.0, f"{abs(ratio).min():.2f} ~ {abs(ratio).max():.2f} 배"),
        ("팔이 흔들리는 폭", 10 <= arm.max() - arm.min() <= 60, f"{arm.min() + 90:.1f}° ~ {arm.max() + 90:.1f}° (아래로 곧게 = 0°)"),
        ("막대 A 오르내림 폭", rod >= 3.0, f"{rod:.1f} mm"),
        ("막대 무게가 팔을 기어 쪽으로 당김", press, "예" if press else "아니오"),
        ("고무줄 벨트가 늘 당김(노랑 Ø33)", 1.05 < stretch < 1.8, f"늘어난 비 {stretch:.2f}(두 축 사이 늘 32)"),
        ("작은 도르래 ~ 기어 축 부시 틈", gap_pul >= 0.5, f"{gap_pul:.1f} mm"),
        ("벨트 ~ 기어 축 부시 틈", gap_belt >= 0.5, f"{gap_belt:.1f} mm"),
        ("L 빔 ~ 기어 축 부시 틈", gap_arm >= 0.5, f"{gap_arm:.1f} mm"),
        ("막대 A ~ 기어·12이 틈", gap_rod >= 0.5, f"{gap_rod:.1f} mm"),
        ("살 두께(모든 구멍)", min_wall(g) >= 2.0, f"{min_wall(g):.2f} mm"),
    ]
