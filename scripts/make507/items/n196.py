# 196 흔들리는 팔의 기어 — 고정 축의 피니언 B(레고 12이 기어)가 돌면, 팔 끝에서 자유롭게 도는 땅콩꼴 바퀴 A(출력)가
# B 위를 구르며 한 바퀴 돌고, 팔은 고르지 않게 들렸다 내려앉는다.
# 설계표: docs/mm507-sheets/196.md 「판화 맞춤 수정」 — A = 두 덩이(축 덩이 + 오른쪽 위 덩이)가 위·아래 오목 원호로 이어진 땅콩꼴,
# 축 덩이가 A 축 중심 원이라 그 구간에서는 팔이 수평에 머물고, 긴 덩이가 B 에 닿을 때 들린다.
# A 의 이는 레고 12이 기어가 피치 곡선을 미끄럼 없이 굴러가며 깎은 자리(감싸기)로 만든다. 팔 무게가 A 를 B 에 눌러 맞물림을 지킨다.
import math
from functools import lru_cache

import numpy as np
from shapely.geometry import LinearRing

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 196
NAME = "흔들리는 팔의 기어"

RP = 6.0                    # 레고 12이 피치 반지름
N_A = 30                    # A 이 수 → 둘레 30π
R1, R2 = 10.0, 8.75         # 축 덩이·둘째 덩이 반지름
RT, RB = 10.0, 17.0         # 위·아래 허리 오목 원호 반지름
ANG = math.radians(15)      # 둘째 덩이 방향
CLEAR, HA = 0.15, 1.0
LP = 10 * STUD              # 팔 길이(11칸 빔 1번 → 11번 구멍)
BC = (0.0, 0.0)             # 피니언 B 축(11×15 틀 아랫변 5번 구멍)
PV = (LP, R1 + RP)          # 팔 받침점(틀 오른변 3번 구멍) — A 가 축 덩이로 B 에 얹히면 팔이 수평


def _shape(d, res=512):
    O2 = (d * math.cos(ANG), d * math.sin(ANG))
    h = unary_union([Point(0, 0).buffer(R1, res), Point(*O2).buffer(R2, res)]).convex_hull

    def X(Rc, up):
        a, b = R1 + Rc, R2 + Rc
        x = (a * a - b * b + d * d) / (2 * d)
        y = math.sqrt(a * a - x * x) * (1 if up else -1)
        return Point(x * math.cos(ANG) - y * math.sin(ANG), x * math.sin(ANG) + y * math.cos(ANG))
    return h.difference(X(RT, True).buffer(RT, res)).difference(X(RB, False).buffer(RB, res)), O2


@lru_cache(None)
def lobe_d():
    lo, hi = 12.0, 22.0
    for _ in range(50):
        m = (lo + hi) / 2
        if _shape(m, 128)[0].exterior.length < N_A * math.pi:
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
    g, _ = _shape(lobe_d())
    ring = g.exterior
    if not ring.is_ccw:
        ring = LinearRing(list(ring.coords)[::-1])
    xy = np.array(ring.coords)[:-1]
    # 점 간격 고르게(0.05 mm)
    c = np.vstack([xy, xy[:1]])
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(c, axis=0).T))])
    u = np.linspace(0, s[-1], int(s[-1] / 0.05), endpoint=False)
    # 가장 왼쪽 점(축 덩이 왼쪽 끝)부터 시작
    pc0 = np.c_[np.interp(u, s, c[:, 0]), np.interp(u, s, c[:, 1])]
    i0 = int(np.argmin(pc0[:, 0]))
    return Pitch(np.roll(pc0, -i0, 0))


@lru_cache(None)
def gear():
    pc = pitch()
    body = max(polys(envelope(pc)), key=lambda p: p.area)
    _, O2 = _shape(lobe_d(), 64)
    holes = unary_union([P.cross_hole(0, 0), P.round_hole(*O2)])
    return body.difference(holes), body


@lru_cache(None)
def motion(n=3000):
    """접점 호 길이 σ 마다: A 중심, A 각 β, 피니언 세계 각 ψ, 팔 각"""
    pc = pitch()
    rows = []
    for sg in np.linspace(0, pc.L, n + 1):
        bx, by, pr = pin_pose(pc, sg)
        D = math.hypot(bx, by)
        # A 중심: 받침점 둘레 반지름 LP 원과 B 둘레 반지름 D 원의 교점 중 위쪽
        dx, dy = PV[0] - BC[0], PV[1] - BC[1]
        dd = math.hypot(dx, dy)
        a = (D * D - LP * LP + dd * dd) / (2 * dd)
        h = math.sqrt(max(D * D - a * a, 0.0))
        mx, my = BC[0] + a * dx / dd, BC[1] + a * dy / dd
        cands = [(mx - h * dy / dd, my + h * dx / dd), (mx + h * dy / dd, my - h * dx / dd)]
        ax, ay = max(cands, key=lambda q: q[1])
        beta = math.atan2(BC[1] - ay, BC[0] - ax) - math.atan2(by, bx)
        arm = math.atan2(ay - PV[1], ax - PV[0])
        rows.append((sg, ax, ay, beta, pr, arm, D))
    a = np.array(rows)
    a[:, 3] = np.unwrap(a[:, 3])
    a[:, 5] = np.unwrap(a[:, 5])
    psi = a[:, 4] + a[:, 3]
    return dict(s=a[:, 0], ax=a[:, 1], ay=a[:, 2], beta=a[:, 3], psi=psi, arm=a[:, 5], D=a[:, 6])


PARTS = [
    dict(file="196-peanut-gear.stl", label="땅콩꼴 바퀴 A", count=1,
         make=lambda: CM.layers([(gear()[0], 0, T)]), probe=None),
]

GUIDE = dict(
    principle="고정된 축의 작은 기어 B 를 고르게 돌리면, 팔 끝에 달린 땅콩꼴 바퀴 A 가 B 위를 구르며 돌아요. A 의 둥근 덩이가 닿는 동안 팔은 가만히 있고, 길쭉한 덩이가 닿으면 팔이 들렸다 내려앉아서 고르지 않게 흔들려요.",
    lego=[("frame11x15", 1, "세움"), ("beam7", 2, "다리"), ("pin", 4, "다리"), ("beam11", 1, "흔들 팔"),
          ("gear12", 1, "피니언 B"), ("axle3", 1, "A 축"), ("axle4", 1, "B 축"), ("bush", 4), ("pin_free", 2, "팔 받침·표시"),
          ("beam2", 1, "손잡이 팔"), ("pin3", 1, "손잡이")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 아래로 가게 세우고, 아랫변 양 끝 근처에 7칸 빔(하늘색) 두 개를 핀으로 붙여 다리로 써요. 아랫변 구멍은 왼쪽부터 1~15번, 오른변 구멍은 아래부터 1~11번이에요.",
        "4칸 축(검정)을 아랫변 5번 구멍에 뒤에서 꽂아요. 앞쪽에 부시 → 12이 기어(검정, 피니언 B) → 부시 → 2칸 빔(십자 구멍 쪽, 손잡이 팔)을 끼우고, 2칸 빔 둥근 구멍에 3칸 핀(파랑)을 꽂아 손잡이로 써요.",
        "11칸 빔(자홍)의 11번 구멍을 틀 오른변 3번 구멍에 마찰 없는 핀(연회색)으로 붙여요. 팔이 받침점에서 자유롭게 흔들려요.",
        "3칸 축(노랑)을 팔의 1번 구멍에 뒤에서 꽂고, 앞에 땅콩꼴 바퀴 A 를 십자 구멍(둥근 덩이 쪽)으로 끼운 뒤 부시로 막아요. 둥근 덩이가 B 위에 얹히게 내려놓으면 팔이 수평이 돼요.",
        "손잡이로 B 를 고르게 돌려요. A 가 B 위를 구르며 돌고, 길쭉한 덩이가 B 에 닿을 때 팔이 들렸다 내려와요.",
    ],
    ask=["B 를 몇 바퀴 돌려야 A 가 한 바퀴 돌까요? A 와 B 의 이 수로 생각해 봐요.",
         "팔이 가장 높이 들릴 때 A 의 어느 부분이 B 에 닿아 있나요? 팔이 가만히 있는 동안은 어떤가요?"],
    note="바닥에 눕혀 지지대 없이 뽑아요. 팔 무게로 A 가 B 를 눌러 맞물리니, 너무 빨리 돌리지 말아요(들리면 천천히).",
    simplify=["피니언 B 는 레고 12이 기어를 쓰고, A 의 이는 그 12이 기어가 굴러가며 깎은 모양으로 만들었어요.",
              "판화의 고정 받침(바닥 블록)은 세운 11×15 틀로, 팔은 11칸 빔으로 바꿨어요. 판화의 안쪽 물결 홈선은 뺐어요(설계표와 같음)."],
)


def _frame_origin():
    return (-4 * STUD, 0.0)


def scene(f, i, show_frame=True):
    mo = motion()
    g, _ = gear()
    ax, ay, beta, psi, arm = mo["ax"][i], mo["ay"][i], mo["beta"][i], mo["psi"][i], mo["arm"][i]
    if show_frame:
        fx, fy = _frame_origin()
        fr, bot, left, right, top = frame(15, 11, fx, fy)
        f.lego(fr, "frame11x15", 0.5)
    bm, _ = beam(11, PV[0], PV[1], math.degrees(arm))
    f.lego(bm, "beam11", 0.75)
    f.printed(place(g, ax, ay, beta), 0.95)
    f.axle(ax, ay, math.degrees(beta), key="axle3")
    f.lego(place(lego12().difference(P.cross_hole(0, 0, 4.8, 1.8)), BC[0], BC[1], psi), "gear12", 1.0, 0.9)
    f.axle(*BC, math.degrees(psi), key="axle4")
    f.pin(*PV, key="pin_free")
    return ax, ay, arm


def draw():
    out = []
    g, body = gear()
    pc = pitch()
    _, O2 = _shape(lobe_d(), 64)
    f = Fig(760, 520)
    f.at(300, 240, 7.0)
    f.text(20, 32, "196 땅콩꼴 바퀴 A — 1개 뽑기", "h", "start", px=True)
    f.printed(g)
    f.polyline([tuple(q) for q in pc.c], C["part_s"], 0.8, dash="4 3")
    cross_mark(f, 0, 0)
    round_mark(f, *O2)
    f.label(-1.0, -2.6, -14, -18, "십자 구멍 = A 축(둥근 덩이 가운데)", "end")
    f.label(O2[0] + 2.6, O2[1] + 0.8, 34, 20, "표시 구멍 Ø5.1(둘째 덩이 가운데)", "start")
    f.label(-R1 - 1.0, 4, -26, 14, f"둥근 덩이(반지름 {R1:.0f})", "end")
    f.label(O2[0] + R2 * 0.7, O2[1] - R2 * 0.75, 34, -16, f"길쭉한 덩이(반지름 {R2})", "start")
    f.label(8, 9.5, 14, 22, "오목한 허리", "start")
    notes(f, 440, [
        f"이 {N_A}개(모듈 1, 레고 12이 기어와 맞물림) · 피치 곡선(점선) = 두 덩이(반지름 {R1:.0f}·{R2}, 가운데 사이 {lobe_d():.1f}) + 오목 원호(반지름 {RT:.0f}·{RB:.0f}) · 두께 7.8",
        "이는 레고 12이 기어가 피치 곡선 바깥을 미끄럼 없이 굴러가며 지나간 자리를 깎아 만들었다(틈 0.15). 오목한 허리에도 12이 기어가 들어간다.",
        "둥근 덩이가 B 에 닿는 동안은 A 축과 B 축 사이가 16 mm 로 같아 팔이 움직이지 않는다. 출력 부품은 주황 빗금으로 그린다.",
    ])
    out.append(f.save("196-parts.svg", "196 흔들리는 팔의 기어 부품 그림"))

    mo = motion()
    f = Fig(860, 700)
    f.text(20, 32, "196 조립 — 앞에서 본 모습(틀은 뒤, 팔은 가운데 층, A·B 는 앞 층)", "h", "start", px=True)
    lift = np.abs(mo["arm"] - mo["arm"][int(np.argmin(mo["D"]))])
    i_lo = int(np.argmin(mo["D"]))      # 팔 수평(둥근 덩이가 B 에 얹힘)
    i_hi = int(np.argmax(lift))         # 팔이 가장 들림
    f.at(190, 365, 3.2)
    fx, fy = _frame_origin()
    fr, bot, left, right, top = frame(15, 11, fx, fy)
    scene(f, i_lo)
    hole_numbers(f, bot, dy=-6.2)
    hole_numbers(f, right, dx=6.5, dy=-1.2)
    # 가장 들린 팔은 점선으로
    bm, _ = beam(11, PV[0], PV[1], math.degrees(mo["arm"][i_hi]))
    f.path(bm, "none", "#7a1a5a", 1.0, dash="4 3")
    f.path(place(g, mo["ax"][i_hi], mo["ay"][i_hi], mo["beta"][i_hi]), "none", C["part_s"], 0.9, dash="4 3")
    hole_tag(f, 0, 0, "5번", dx=0, dy=-14)
    hole_tag(f, *PV, "3번", dx=10, dy=0)
    f.label(BC[0] + 4, BC[1] - 5, 30, -24, "피니언 B(12이 기어, 고정 축)", "start")
    f.label(mo["ax"][i_lo] - 8, mo["ay"][i_lo] + 9, -26, 88, "땅콩꼴 바퀴 A(팔 끝에서 자유롭게 돎)", "start")
    f.label(55, mo["ay"][i_lo] + 1, 62, 88, "11칸 빔 = 흔들 팔(점선: 가장 들렸을 때)", "start")
    f.label(PV[0], PV[1] - 2.4, 100, -24, "받침점(마찰 없는 핀)", "start")
    f.arc_arrow(0, 0, 11, 300, 200)
    rise = math.degrees(mo["arm"].max() - mo["arm"].min())
    y = notes(f, 545, [
        "층(뒤 → 앞): 11×15 틀 → 부시(B 축)·11칸 빔(팔) → 피니언 B·바퀴 A(같은 높이) → 부시·손잡이.",
        f"B 를 고르게 돌리면 A 는 B 2.5 바퀴에 한 바퀴 돈다. 둥근 덩이가 닿는 동안 팔은 수평, 길쭉한 덩이가 닿으면 팔이 {rise:.0f}° 들린다.",
        "A 축은 팔 1번 구멍(둥근 구멍)에서 돌고, 팔 무게가 A 를 B 에 눌러 맞물림을 지킨다.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "땅콩꼴 바퀴 A", "1개", g)])
    out.append(f.save("196-assembly.svg", "196 흔들리는 팔의 기어 조립 그림"))
    return out


def check():
    pc = pitch()
    g, body = gear()
    mo = motion()
    pin = lego12()
    ov, dmin, dmax, pen = 0.0, 9e9, 0.0, 9e9
    inner = Polygon(pc.c[:-1]).buffer(-0.6)
    for s in np.arange(0.07, pc.L, 0.31):
        q = place(pin, *pin_pose(pc, s))
        ov = max(ov, q.intersection(g).area)
        d = q.distance(g)
        dmin, dmax = min(dmin, d), max(dmax, d)
        pen = min(pen, q.intersection(inner).area)
    teeth = len(polys(body.difference(Polygon(pc.c[:-1]).buffer(0.3))))
    mono = bool(np.all(np.diff(mo["psi"]) > 0) and np.all(np.diff(mo["beta"]) < 0))
    turns = (mo["psi"][-1] - mo["psi"][0]) / (mo["beta"][0] - mo["beta"][-1])
    arm = np.degrees(mo["arm"])
    arm = np.abs(arm - arm[int(np.argmin(mo["D"]))])
    flat = np.mean(np.abs(mo["D"] - (R1 + RP)) < 1e-3)
    # 팔이 피니언 B 의 앞뒤 부시(반지름 3.75)에 닿지 않는가: 팔 빔(반폭 3.6)과 B 축 사이
    gap = min(LineString([(mo["ax"][i], mo["ay"][i]), PV]).distance(Point(BC)) for i in range(0, len(mo["s"]), 10)) - 3.6 - 3.75
    # 피니언 몸·축이 A 의 축(3칸 축)에 닿지 않는가: A 축 ~ B 중심 최소 거리
    dAB = mo["D"].min()
    # 오목 허리의 곡률 반지름이 12이 기어 이끝 반지름(7)보다 큰가
    return [
        ("한 바퀴 겹침 넓이(B~A)", ov < 1e-4, f"{ov:.5f} mm²"),
        ("가장 가까운 거리(0.05~0.4)", 0.05 <= dmin and dmax <= 0.4, f"{dmin:.3f}~{dmax:.3f} mm"),
        ("B 이가 A 골 안에 들어감", pen > 0, f"피치선 0.6mm 안쪽 넓이 최소 {pen:.2f} mm²"),
        ("A 이 수가 그대로 남음", teeth == N_A, f"{teeth}개"),
        ("B 한 방향에 A 도 한 방향(끊김 없음)", mono, "예" if mono else "아니오"),
        ("A 한 바퀴에 B 30/12 = 2.5 바퀴", abs(turns - N_A / 12) < 0.01, f"{turns:.3f} 바퀴"),
        ("팔이 흔들리는 폭(수평에서 들림)", 8 <= arm.max() - arm.min() <= 40, f"수평(0°)에서 {arm.max():.1f}° 까지 들림"),
        ("둥근 덩이 구간 팔이 머무는 몫", 0.3 <= flat <= 0.7, f"한 바퀴의 {flat * 100:.0f}%"),
        ("팔 ~ B 축 부시 틈", gap >= 0.5, f"{gap:.1f} mm"),
        ("A 오목 허리 반지름 > 12이 이끝 반지름 7", min(RT, RB) > 7.0, f"{min(RT, RB):.0f} mm"),
        ("살 두께(모든 구멍)", min_wall(g) >= 2.0, f"{min_wall(g):.2f} mm"),
        ("A 축 ~ B 중심 최소 거리", dAB >= R1 + RP - 1e-3, f"{dAB:.2f} mm"),
    ]
