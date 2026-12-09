# 030 사각 기어 — 같은 「둥근 네모」 기어 2개(곧은 변 4개 + 둥근 모서리 4개)를 48 mm 떨어진 축에 꽂아 맞물린다.
# 설계표: docs/mm507-sheets/030.md 「검증 후 수정(곧은 변)」 — 피치 곡선 = 곧은 변(중심에서 a) + 모서리 곡선 r = C − a/cos ψ,
# α = a/C = 0.4575552 (ψ0 + G(ψ0) = π/4, cos ψ0 = 2α). 어떤 자세에서도 r1 + r2 = C, 같은 호 길이로 구른다.
# 이 수 36: 모서리 끝에 이골, 변 가운데(호 길이 L/8 = 4.5 피치)에 이 → 같은 기어 둘이 그대로 맞물린다.
import math
from functools import lru_cache

import numpy as np

import common as CM
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 30
NAME = "사각 기어"

C_D = 6 * STUD          # 축 사이 48 (15칸 빔 3번·9번 구멍)
N_T = 36                # 이 수(4×홀수라야 같은 기어 둘이 맞물린다)
SHRINK = 0.016          # 이를 피치의 0.016 만큼 가늘게(033 과 같은 값)
MARK_R = 14.0           # 표시 핀 구멍(모서리 쪽)


def _G(psi, al):
    """모서리 끝에서 잰 모서리 곡선의 극각(곧은 변이 맞은편에서 ψ 만큼 갔을 때)"""
    return 2 * al / math.sqrt(1 - al * al) * math.atanh(math.tan(psi / 2) * math.sqrt((1 + al) / (1 - al)))


@lru_cache(None)
def alpha():
    lo, hi = 0.30, 0.49
    for _ in range(80):
        al = (lo + hi) / 2
        p0 = math.acos(2 * al)
        if p0 + _G(p0, al) > math.pi / 4:
            lo = al
        else:
            hi = al
    return (lo + hi) / 2


def consts():
    al = alpha()
    a = al * C_D
    p0 = math.acos(2 * al)
    return al, a, p0, _G(p0, al)


@lru_cache(None)
def pitch_pts(n_quarter=720):
    """피치 곡선 점(반시계, φ=0 이 모서리 끝)"""
    al, a, p0, G0 = consts()
    eighth = []
    for t in np.linspace(0, p0, n_quarter // 2, endpoint=False):      # 모서리 곡선
        eighth.append((_G(t, al), C_D - a / math.cos(t)))
    for t in np.linspace(p0, 0, n_quarter // 2, endpoint=False):      # 곧은 변(변 가운데 쪽으로)
        eighth.append((math.pi / 4 - t, a / math.cos(t)))
    quarter = eighth + [(math.pi / 2 - f, r) for f, r in reversed(eighth)][:-1] + [(math.pi / 4, a)]
    quarter = sorted(set((round(f, 12), r) for f, r in quarter))
    quarter = [q for q in quarter if q[0] < math.pi / 2 - 1e-12]
    pts = []
    for k in range(4):
        for f, r in quarter:
            ang = f + k * math.pi / 2
            pts.append((r * math.cos(ang), r * math.sin(ang)))
    return np.array(pts)


def r_of(phi):
    """극각 → 피치 반지름(닫힌 식)"""
    al, a, p0, G0 = consts()
    f = phi % (math.pi / 2)
    if f > math.pi / 4:
        f = math.pi / 2 - f
    if f <= G0:     # 모서리 곡선: G(ψ) = f 를 푼다
        lo, hi = 0.0, p0
        for _ in range(60):
            m = (lo + hi) / 2
            if _G(m, al) < f:
                lo = m
            else:
                hi = m
        return C_D - a / math.cos((lo + hi) / 2)
    return a / math.cos(math.pi / 4 - f)


# ── 비원형 기어 도구(033 의 이 모양: 피치 곡선 법선 방향으로 사다리꼴 이) ──
class Pitch:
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


def tooth_outline(pc, n, m, shrink, phase=0.0, per=48):
    """이 가운데가 호 길이 (i + phase)·p 에 오는 사다리꼴 이(이끝 0.85m, 이뿌리 1.05m)"""
    p = pc.L / n
    ha, hd = 0.85 * m, 1.05 * m
    top, bot = 0.13 - shrink, 0.36 - shrink
    pts = []
    for i in range(n * per):
        s = pc.L * i / (n * per)
        x, y, ta = pc.at(s)
        u = (s / p - phase) % 1.0
        u = min(u, 1 - u)
        if u <= top:
            h = ha
        elif u >= bot:
            h = -hd
        else:
            h = ha - (ha + hd) * (u - top) / (bot - top)
        pts.append((x + math.sin(ta) * h, y - math.cos(ta) * h))
    return Polygon(pts)


@lru_cache(None)
def gear():
    pc = Pitch(pitch_pts())
    m = pc.L / N_T / math.pi
    body = tooth_outline(pc, N_T, m, SHRINK, phase=0.5)   # 모서리 끝(s=0)에 이골
    holes = unary_union([P.cross_hole(0, 0), P.round_hole(MARK_R, 0)])
    return body.difference(holes), body, pc, m


@lru_cache(None)
def angle_table(n=40000):
    """기어 1 이 θ 돌 때 기어 2 의 접촉점이 변 가운데에서 더 간 각 F(θ): dF/dθ = r1/(C − r1) 를 적분"""
    th = np.linspace(0, math.pi / 2, n + 1)
    r1 = np.array([r_of(-t) for t in th])
    w = r1 / (C_D - r1)
    F = np.concatenate([[0], np.cumsum((w[1:] + w[:-1]) / 2 * np.diff(th))])
    return th, F, w


def F_of(theta):
    th, F, _ = angle_table()
    k, t0 = divmod(theta, math.pi / 2)
    return np.interp(t0, th, F) + k * math.pi / 2


def pose(theta):
    """기어 1 각 θ(반시계, 원점) → 기어 2 각(시계로 돎, 중심 (C,0))"""
    return 3 * math.pi / 4 - F_of(theta)


PARTS = [
    dict(file="030-square-gear.stl", label="사각 기어", count=2,
         make=lambda: CM.layers([(gear()[0], 0, T)]), probe=None),
]

GUIDE = dict(
    principle="네모난 기어 두 개가 맞물려 돌아요. 한쪽을 고르게 돌려도, 다른 쪽은 모서리가 맞닿을 때 빨라지고 변이 맞닿을 때 느려져서 한 바퀴에 네 번 빨라졌다 느려져요.",
    lego=[("beam15", 1), ("axle3", 2), ("bush", 2), ("pin_free", 2, "표시")],
    steps=[
        "15칸 빔(검정)을 바닥에 눕혀요. 빔 구멍은 왼쪽부터 1~15번이에요. 3번 구멍과 9번 구멍에 3칸 축(노랑)을 위에서 하나씩 꽂아 아래 끝이 빔 밑면과 맞게 해요. 두 축 사이가 48 mm(6칸)가 돼요.",
        "사각 기어 두 개를 십자 구멍에 끼워요. 둥근 구멍(표시 구멍)은 모서리 쪽에 있어요. 표시 구멍에 마찰 없는 핀(연회색)을 위로 반 나오게 꽂아 두면 도는 빠르기가 잘 보여요(아래로 나오면 빔에 걸려요).",
        "왼쪽 기어는 모서리가 오른쪽을 보게(마름모), 오른쪽 기어는 변 가운데가 왼쪽을 보게(네모) 맞대서, 왼쪽 모서리가 오른쪽 변 가운데에 맞물리게 해요.",
        "축 끝에 부시(연회색)를 끼워 기어가 빠지지 않게 해요.",
        "왼쪽 축을 고르게 돌리면서 오른쪽 기어의 핀을 봐요. 한 바퀴에 네 번 빨라졌다 느려져요.",
    ],
    ask=["왼쪽 기어의 모서리가 맞닿을 때와 변이 맞닿을 때, 오른쪽 기어는 언제 더 빨리 돌까요? 왜 그럴까요?",
         "왼쪽 기어를 한 바퀴 돌리면 오른쪽 기어는 몇 바퀴 돌까요? 두 기어의 이 수를 세어 봐요."],
    note="같은 파일을 두 번 뽑아요. 바닥에 눕혀 지지대 없이 뽑아요.",
    simplify=["책 그림처럼 모서리를 뾰족하게 할 수는 없어요. 같은 기어 둘이 미끄러지지 않고 구르려면 모서리가 맞은편의 곧은 변과 짝이 되어야 해서, 모서리를 둥글게(둥근 네모) 만들었어요(설계표와 같음).",
              "곧은 변 기어라 빠르기 변화는 0.84 ~ 1.19 배로 크지 않아요. 표시 핀을 보면 알 수 있어요.",
              "판화의 안쪽 둥근 네모 테두리 선은 그리지 않았어요."],
)


def placed(theta):
    g = gear()[0]
    g1 = affinity.rotate(g, theta, origin=(0, 0), use_radians=True)
    g2 = affinity.translate(affinity.rotate(g, pose(theta), origin=(0, 0), use_radians=True), C_D, 0)
    return g1, g2


# ── 조립 자리(단계 그림·겹침 검사용, mm): x 오른쪽(빔 길이), y 뒤, z 위. 빔을 책상에 눕힘(밑면 z 0, 윗면 z 8) ──
# 빔 구멍은 모두 빔 면에 수직(위아래)이라 틀 구멍 방향 검사는 필요 없다. 3칸 축은 아래 끝이 빔 밑면과 맞고,
# 빔(8) + 기어(7.8) + 부시(8) = 23.8 이 축 24 안에 든다. 표시 핀은 기어 위로 나오게(아래로 나오면 빔에 걸림).
BEAM_T = 8.0
BEAM_X = [-2 * STUD + STUD * k for k in range(15)]   # 15칸 빔 구멍 1~15번 (3번 = x 0, 9번 = x 48)
AX_X = (0.0, C_D)
Z_GEAR = (BEAM_T, BEAM_T + T)                        # 기어 z 8 ~ 15.8
Z_BUSH = (BEAM_T + T, BEAM_T + T + 8.0)              # 부시 z 15.8 ~ 23.8
Z_AXLE = (0.0, 3 * STUD)                             # 3칸 축 z 0 ~ 24
Z_PIN = BEAM_T + STUD                                # 표시 핀 가운데 z 16(아래 끝 = 기어 밑면)


def gear_at(k, theta=0.0):
    """k 0 = 왼쪽(3번 축, 각 θ), 1 = 오른쪽(9번 축, 각 pose(θ)) — 뽑은 자세 그대로(밑면 아래) 빔 위에 올림"""
    m = CM.layers([(gear()[0], 0, T)])
    ang = theta if k == 0 else pose(theta)
    return m.rotate([0, 0, math.degrees(ang)]).translate([AX_X[k], 0, BEAM_T])


def mark_xy(k, theta=0.0):
    ang = theta if k == 0 else pose(theta)
    return AX_X[k] + MARK_R * math.cos(ang), MARK_R * math.sin(ang)


def beam_solid():
    m = S.box((BEAM_X[0] - 3.6, -3.6, 0), (BEAM_X[-1] + 3.6, 3.6, BEAM_T))
    for x in BEAM_X:
        m = m - S.cylinder((x, 0, -1), (x, 0, BEAM_T + 1), 2.45)
    return m


def solids3d(theta=0.0):
    out = [("15칸 빔", beam_solid())]
    for k in (0, 1):
        x = AX_X[k]
        out += [(f"축{k}", S.axle((x, 0, Z_AXLE[0]), (x, 0, Z_AXLE[1]))),
                (f"부시{k}", S.tube((x, 0, Z_BUSH[0]), (x, 0, Z_BUSH[1]), 3.6)),
                (f"기어{k}", gear_at(k, theta))]
        mx, my = mark_xy(k, theta)
        out += [(f"표시 핀{k}", S.cylinder((mx, my, Z_PIN - STUD), (mx, my, Z_PIN + STUD), 2.4))]
    return out


ALLOWED = {("축0", "기어0"), ("축1", "기어1")}     # 십자 구멍(축을 원기둥으로 어림해 구멍 모서리에 걸림)


def overlaps(thetas=(0.0, 0.4, 1.1)):
    bad, worst, n = [], 0.0, 0
    for th in thetas:
        sol = solids3d(th)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, ma = sol[i]
                b, mb = sol[j]
                if (a, b) in ALLOWED or (b, a) in ALLOWED:
                    continue
                v, hit = S.overlap(ma, mb)
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b}(θ {th:.1f}) {v:.2f} mm³")
    return bad, worst, n


def draw():
    out = []
    g, body, pc, m = gear()
    al, a, p0, G0 = consts()
    f = Fig(760, 560)
    f.at(330, 255, 6.2)
    f.text(20, 32, "030 사각 기어 — 같은 것 2개 뽑기", "h", "start", px=True)
    f.printed(g)
    f.polyline([tuple(q) for q in pc.c], C["part_s"], 0.8, dash="4 3")
    cross_mark(f, 0, 0)
    f.label(0, -2.6, 14, -10, "십자 구멍(축)", "start")
    f.label(MARK_R + 2.6, 0.5, 34, 6, "표시 구멍 Ø5.1(핀)", "start")
    rmax = C_D - a
    f.label(rmax + 1.0, 0, 34, -6, "모서리", "start")
    sx = a * math.cos(math.pi / 4)
    f.label(sx + 0.8, sx + 0.8, 20, 30, "곧은 변", "start")
    f.line(0, 0, -rmax, 0, "dim", False, True)
    f.text(-rmax / 2, 1.3, f"모서리까지 {rmax:.1f}", "s")
    f.line(0, 0, -sx, -sx, "dim", False, True)
    f.text(-sx / 2 - 2, -sx / 2 + 1.0, f"변까지 {a:.1f}", "s", "end")
    notes(f, 470, [
        f"이 {N_T}개, 모듈 약 {m:.2f} · 피치 곡선(점선) = 곧은 변 4개(가운데에서 {a:.1f}) + 둥근 모서리 4개(끝이 {rmax:.1f}) · 두께 7.8 mm",
        f"곧은 변의 길이와 모서리 곡선의 길이가 같다(각 {2 * a * math.tan(p0):.1f}). 모서리 + 변 = {rmax:.1f} + {a:.1f} = 48 = 축 사이.",
        "모서리 끝에는 이골, 변 가운데에는 이가 와서 같은 기어 둘이 그대로 맞물린다. 출력 부품은 주황 빗금으로 그린다.",
    ])
    out.append(f.save("030-parts.svg", "030 사각 기어 부품 그림"))

    f = Fig(800, 560)
    f.at(200, 240, 3.9)
    f.text(20, 32, "030 사각 기어 조립 — 15칸 빔 3번·9번 구멍", "h", "start", px=True)
    bm, pts = beam(15, -2 * STUD, 0)
    f.lego(bm, "beam15")
    g1, g2 = placed(0.0)
    f.printed(g1, 0.85)
    f.printed(g2, 0.85, "hp2")
    for (x, y), th in (((0, 0), 0.0), ((C_D, 0), pose(0.0))):
        f.axle(x, y, math.degrees(th), key="axle3")
    f.pin(MARK_R, 0, "pin_free")
    f.pin(C_D + MARK_R * math.cos(pose(0.0)), MARK_R * math.sin(pose(0.0)), "pin_free")
    hole_numbers(f, pts, dy=-6.0)
    hole_tag(f, 0, 0, "3번", dx=0, dy=-12)
    hole_tag(f, C_D, 0, "9번", dx=0, dy=-12)
    f.dimension(0, 34, C_D, 34, "축 사이 48 mm = 6칸", (0, -6))
    f.label(-12, 12, -44, 42, "왼쪽: 마름모(모서리가 오른쪽)", "start")
    f.label(C_D + 14, 14, C_D + 30, 42, "오른쪽: 네모(변이 왼쪽)", "start")
    f.arc_arrow(0, 0, 31, 200, 250)
    f.text(-31, -27, "고르게 돌림", "s", "end")
    f.arc_arrow(C_D, 0, 31, -20, -70)
    f.text(C_D + 31, -27, "빨라졌다 느려졌다(한 바퀴 4번)", "s", "start")
    y = notes(f, 400, [
        "1) 15칸 빔(검정) 3번·9번 구멍에 3칸 축(노랑)을 꽂는다.  2) 두 기어를 끼워 왼쪽 모서리를 오른쪽 변 가운데에 맞대고 부시(연회색)로 막는다.",
        "3) 표시 구멍에 마찰 없는 핀(연회색)을 꽂고, 왼쪽 축을 고르게 돌리며 오른쪽 핀이 도는 빠르기를 본다.",
    ])
    f.table(20, y + 14, [("lego", "beam15", "1개"), ("lego", "axle3", "2개"), ("lego", "bush", "2개"), ("lego", "pin_free", "2개"),
                         ("print", "사각 기어", "2개", g)])
    out.append(f.save("030-assembly.svg", "030 사각 기어 조립 그림"))
    return out


def check(steps=720):
    g, body, pc, m = gear()
    al, a, p0, G0 = consts()
    # 구름 조건: r1 + r2 = C (기어 2 의 접촉점 극각 = π/4 + F)
    roll = max(abs(r_of(-t) + r_of(math.pi / 4 + F_of(t)) - C_D) for t in np.linspace(0, 2 * math.pi, 1000))
    _, _, w = angle_table()
    ov, dmin, dmax, pen = 0.0, 9e9, 0.0, 9e9
    pitch = Polygon(pc.c)
    for i in range(steps):
        th = 2 * math.pi * i / steps
        g1, g2 = placed(th)
        ov = max(ov, g1.intersection(g2).area)
        d = g1.distance(g2)
        dmin, dmax = min(dmin, d), max(dmax, d)
        p1 = affinity.rotate(pitch, th, origin=(0, 0), use_radians=True)
        p2 = affinity.translate(affinity.rotate(pitch, pose(th), origin=(0, 0), use_radians=True), C_D, 0)
        pen = min(pen, max(g2.intersection(p1.buffer(-0.8)).area, g1.intersection(p2.buffer(-0.8)).area))
    turn = F_of(2 * math.pi) / (2 * math.pi)
    tip = body.exterior.distance(Point(0, 0))
    bad, worst, nov = overlaps()
    stack = BEAM_T + T + 8.0
    return [
        ("레고·출력 부품끼리 겹치지 않음(세 자세)", not bad, "; ".join(bad[:6]) if bad else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³"),
        ("3칸 축: 빔 + 기어 + 부시가 축 안에, 아래 끝 = 빔 밑면(책상)", stack <= Z_AXLE[1] - Z_AXLE[0] + 1e-9 and Z_AXLE[0] == 0.0,
         f"빔 8 + 기어 {T} + 부시 8 = {stack:.1f} ≤ 축 24"),
        ("눕힌 빔 위에서 섬(무게 중심이 축 = 빔 위)", abs(AX_X[1] - BEAM_X[8]) < 1e-9 and abs(AX_X[0] - BEAM_X[2]) < 1e-9,
         "두 기어 가운데가 빔 3번·9번 구멍 위, 빔 바닥 넓이 안"),
        ("구름 조건 r1 + r2 = 48", roll < 0.01, f"가장 큰 어긋남 {roll:.4f} mm"),
        ("한 바퀴 겹침 넓이", ov < 1e-4, f"{ov:.5f} mm²"),
        ("가장 가까운 거리(0.05~0.6)", 0.05 <= dmin and dmax <= 0.6, f"{dmin:.3f}~{dmax:.3f} mm"),
        ("이가 상대 골 안에 들어감", pen > 0, f"0.8mm 안쪽 넓이 최소 {pen:.3f} mm²"),
        ("속도비 범위(곧은 변 0.84~1.19)", abs(w.min() - al / (1 - al)) < 0.01 and abs(w.max() - (1 - al) / al) < 0.01,
         f"{w.min():.3f} ~ {w.max():.3f} 배"),
        ("한 바퀴 돌리면 맞은편도 한 바퀴", abs(turn - 1) < 1e-3, f"{turn:.4f} 바퀴"),
        ("이 수 4×홀수(같은 기어 둘이 맞물림)", N_T % 4 == 0 and (N_T // 4) % 2 == 1, f"{N_T}개, 변 가운데까지 {N_T / 8} 피치"),
        ("살 두께(모든 구멍)", min_wall(g) >= 2.0, f"{min_wall(g):.2f} mm (가장 안쪽 이뿌리 {tip:.1f})"),
        ("모듈(이 크기) 1.2 이상", m >= 1.2, f"{m:.2f}"),
    ]
