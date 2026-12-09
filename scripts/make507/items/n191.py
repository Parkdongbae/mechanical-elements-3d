# 191 소용돌이 기어 — 같은 나선 기어 2개. 둘레가 한 바퀴 돌며 점점 커지다가 계단 벽에서 뚝 끊긴다.
# 설계표: docs/mm507-sheets/191.md — 피치 곡선 대수 나선 r = rmin·e^(φ/k), rmax/rmin = 1.5, 축 사이 C = rmin + rmax.
# r1 + r2 = C 가 늘 성립하고 호 길이가 r 에 비례해 s1 + s2 = S. 이 가운데를 s = i·p (p = S/35.5) 에 두면 같은 두 기어가 맞물린다.
# 벽 쪽 반 개 이(i = 0)는 뺀다. 한 바퀴를 가고 오는 왕복(끝에서 두 계단 벽이 맞닿아 멈춤).
import math
from functools import lru_cache

import numpy as np

import common as CM
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 191
NAME = "소용돌이 기어"

C_D = 6 * STUD                # 축 사이 48 (15칸 빔 3번·9번 구멍)
RMIN = C_D / 2.5              # 19.2
RMAX = 1.5 * RMIN             # 28.8
KK = 2 * math.pi / math.log(1.5)
SQ = math.sqrt(KK * KK + 1)
S_ALL = SQ * (RMAX - RMIN)    # 나선 한 바퀴 호 길이
PITCH = S_ALL / 35.5
MOD = PITCH / math.pi
SHRINK = 0.016
MARK_R = 12.0


def r_at(phi):
    return RMIN * math.exp(phi / KK)


def phi_of_s(s):
    return KK * math.log((RMIN + s / SQ) / RMIN)


def tooth_h(s):
    """이 가운데 s = i·p (i = 1..35) 에서 사다리꼴 이, 그 밖은 이뿌리"""
    ha, hd = 0.85 * MOD, 1.05 * MOD
    top, bot = 0.13 - SHRINK, 0.36 - SHRINK
    i = round(s / PITCH)
    if i < 1 or i > 35:
        return -hd
    u = abs(s / PITCH - i)
    if u <= top:
        return ha
    if u >= bot:
        return -hd
    return ha - (ha + hd) * (u - top) / (bot - top)


def spiral_pt(s, h=0.0):
    f = phi_of_s(s)
    r = RMIN + s / SQ
    # 대수 나선의 접선: 반지름 방향과 늘 같은 각(atan k)
    ta = f + math.pi / 2 - math.atan(1 / KK)
    x, y = r * math.cos(f), r * math.sin(f)
    return x + math.sin(ta) * h, y - math.cos(ta) * h


@lru_cache(None)
def gear():
    n = 36 * 48
    pts = [spiral_pt(S_ALL * i / n, tooth_h(S_ALL * i / n)) for i in range(n + 1)]
    body = Polygon(pts).buffer(0)
    holes = unary_union([P.cross_hole(0, 0), P.round_hole(MARK_R, 0)])
    return body.difference(holes), body


def pitch_line():
    return [spiral_pt(S_ALL * i / 600) for i in range(601)]


def pose(t):
    """위 기어(왼쪽)를 시계로 t 만큼 돌렸을 때 (θ1, θ2, r1). t = 0: 접점이 위 기어 rmin 끝, 2π: rmax 끝"""
    r1 = r_at(t)
    phi2 = KK * math.log((C_D - r1) / RMIN)
    return -t, math.pi - phi2, r1


def placed(t):
    g = gear()[0]
    th1, th2, _ = pose(t)
    return (affinity.rotate(g, th1, origin=(0, 0), use_radians=True),
            affinity.translate(affinity.rotate(g, th2, origin=(0, 0), use_radians=True), C_D, 0))


# ── 조립 자리(단계 그림·겹침 검사용, mm): x 오른쪽(빔 길이), y 뒤, z 위. 빔을 책상에 눕힘(밑면 z 0, 윗면 z 8) ──
# 빔 구멍은 모두 빔 면에 수직(위아래)이라 틀 구멍 방향 검사는 필요 없다. 3칸 축은 아래 끝이 빔 밑면과 맞고,
# 빔(8) + 기어(7.8) + 부시(8) = 23.8 이 축 24 안에 든다. 표시 핀은 기어 위로 나오게(아래로 나오면 빔에 걸림).
# 기어는 뽑은 자세 그대로(뽑을 때 윗면이 위) 빔 위에 얹으므로 위에서 본 평면 그림(placed)과 같고 거울 꼴이 아니다.
BEAM_T = 8.0
BEAM_X = [-2 * STUD + STUD * k for k in range(15)]   # 15칸 빔 구멍 1~15번 (3번 = x 0, 9번 = x 48)
AX_X = (0.0, C_D)
Z_GEAR = (BEAM_T, BEAM_T + T)                        # 기어 z 8 ~ 15.8
Z_BUSH = (BEAM_T + T, BEAM_T + T + 8.0)              # 부시 z 15.8 ~ 23.8
Z_AXLE = (0.0, 3 * STUD)                             # 3칸 축 z 0 ~ 24
Z_PIN = BEAM_T + STUD                                # 표시 핀 가운데 z 16(아래 끝 = 기어 밑면)
T_SHOW = 0.23                                        # 그림 자세(처음: 계단 벽이 맞닿기 직전)


def gear_at(k, t=T_SHOW):
    """k 0 = 왼쪽(3번 축), 1 = 오른쪽(9번 축) — 뽑은 자세 그대로(밑면 아래) 빔 위에 올림"""
    m = CM.layers([(gear()[0], 0, T)])
    ang = pose(t)[k]
    return m.rotate([0, 0, math.degrees(ang)]).translate([AX_X[k], 0, BEAM_T])


def mark_xy(k, t=T_SHOW):
    ang = pose(t)[k]
    return AX_X[k] + MARK_R * math.cos(ang), MARK_R * math.sin(ang)


def beam_solid():
    m = S.box((BEAM_X[0] - 3.6, -3.6, 0), (BEAM_X[-1] + 3.6, 3.6, BEAM_T))
    for x in BEAM_X:
        m = m - S.cylinder((x, 0, -1), (x, 0, BEAM_T + 1), 2.45)
    return m


def solids3d(t=T_SHOW):
    out = [("15칸 빔", beam_solid())]
    for k in (0, 1):
        x = AX_X[k]
        out += [(f"축{k}", S.axle((x, 0, Z_AXLE[0]), (x, 0, Z_AXLE[1]))),
                (f"부시{k}", S.tube((x, 0, Z_BUSH[0]), (x, 0, Z_BUSH[1]), 3.6)),
                (f"기어{k}", gear_at(k, t))]
        mx, my = mark_xy(k, t)
        out += [(f"표시 핀{k}", S.cylinder((mx, my, Z_PIN - STUD), (mx, my, Z_PIN + STUD), 2.4))]
    return out


ALLOWED = {("축0", "기어0"), ("축1", "기어1")}     # 십자 구멍(축을 원기둥으로 어림해 구멍 모서리에 걸림)


def overlaps(ts=(T_SHOW, math.pi, 2 * math.pi - 0.3)):
    bad, worst, n = [], 0.0, 0
    for t in ts:
        sol = solids3d(t)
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
                    bad.append(f"{a}↔{b}(t {t:.2f}) {v:.2f} mm³")
    return bad, worst, n


PARTS = [
    dict(file="191-scroll-gear.stl", label="소용돌이 기어", count=2,
         make=lambda: CM.layers([(gear()[0], 0, T)]), probe=None),
]

GUIDE = dict(
    principle="소용돌이(나선) 모양 기어 두 개가 맞물려요. 한쪽을 고르게 돌리면 맞닿는 곳의 반지름이 조금씩 바뀌어서, 다른 쪽이 점점 빨라져요. 계단 벽끼리 맞닿으면 멈추고, 거꾸로 돌리면 점점 느려지며 돌아와요.",
    lego=[("beam15", 1), ("axle3", 2), ("bush", 2), ("pin_free", 2, "표시")],
    steps=[
        "15칸 빔(검정)을 바닥에 눕혀요. 3번 구멍과 9번 구멍에 3칸 축(노랑)을 위에서 꽂아 아래 끝이 빔 밑면과 맞게 해요. 두 축 사이가 48 mm(6칸)가 돼요.",
        "소용돌이 기어 두 개를 뽑을 때의 윗면이 위를 보게 십자 구멍에 끼워 빔 위에 얹어요. 표시 구멍에 마찰 없는 핀(연회색)을 위로 반 나오게 꽂아요.",
        "왼쪽 기어는 가장 작은 쪽(계단 벽 바로 뒤)이, 오른쪽 기어는 가장 큰 쪽(계단 벽 바로 앞)이 가운데에서 맞물리게 맞대요. 두 계단 벽이 가운데에서 거의 맞닿은 자세예요.",
        "축 끝에 부시(연회색)를 끼워요.",
        "위에서 볼 때 왼쪽 기어를 시계 방향으로 고르게 한 바퀴 가까이 돌려요. 오른쪽 기어가 처음엔 느리다가 점점 빨라져요. 반대쪽 끝에서 계단 벽이 다시 맞닿으면 멈춰요.",
    ],
    ask=["오른쪽 기어가 가장 빨리 돌 때, 왼쪽 기어는 어느 부분(작은 쪽, 큰 쪽)이 맞닿아 있나요?",
         "이 기어는 왜 한 바퀴를 넘게 돌 수 없을까요? 계속 돌게 하려면 어떻게 해야 할까요?"],
    note="같은 파일을 두 번 뽑아요. 바닥에 눕혀 지지대 없이 뽑아요. 두 기어 모두 뽑을 때의 윗면이 위를 보게 끼워요.",
    simplify=["판화는 둥근 기어에 가깝게 그렸지만, 같은 기어 둘이 늘 맞물리도록 피치 곡선을 대수 나선(가장 큰 반지름이 가장 작은 것의 1.5배)으로 만들었어요(설계표와 같음).",
              "계단 벽에 잘리는 반 개짜리 이는 뺐어요. 판화의 허브 흰 고리·축 머리는 부시로 대신해요."],
)


def draw():
    out = []
    g, body = gear()
    f = Fig(760, 560)
    f.at(320, 250, 5.8)
    f.text(20, 32, "191 소용돌이 기어 — 같은 것 2개 뽑기", "h", "start", px=True)
    f.printed(g)
    f.polyline(pitch_line(), C["part_s"], 0.8, dash="4 3")
    cross_mark(f, 0, 0)
    f.label(0, -2.6, 10, -14, "십자 구멍(축)", "start")
    f.label(MARK_R + 2.6, 0.4, 22, 8, "표시 구멍 Ø5.1", "start")
    f.label(RMAX + 0.5, -0.8, 36, -10, "계단 벽", "start")
    f.label(r_at(math.pi) * -1 - 0.5, 0.0, -36, 31, "중간(반지름 23.5)", "start")
    f.line(0, 0, RMIN * math.cos(0.35), RMIN * math.sin(0.35), "dim", False, True)
    f.text(10, 6.5, f"가장 작은 {RMIN:.1f}", "s", "start")
    f.line(0, 0, RMAX * math.cos(-0.35), RMAX * math.sin(-0.35), "dim", False, True)
    f.text(12, -9.5, f"가장 큰 {RMAX:.1f}", "s", "start")
    notes(f, 470, [
        f"피치 곡선(점선): 대수 나선, 반지름 {RMIN:.1f} → {RMAX:.1f}(한 바퀴에 1.5배) · 이 35개(모듈 약 {MOD:.2f}) · 두께 7.8 mm",
        f"가장 작은 반지름 + 가장 큰 반지름 = {RMIN:.1f} + {RMAX:.1f} = 48 = 축 사이. 어느 자세에서도 맞닿는 두 반지름의 합이 48 이다.",
        "계단 벽 쪽 반 개짜리 이는 뺐다. 출력 부품은 주황 빗금으로 그린다.",
    ])
    out.append(f.save("191-parts.svg", "191 소용돌이 기어 부품 그림"))

    f = Fig(840, 600)
    f.text(20, 32, "191 조립 — 15칸 빔 3번·9번 구멍(왼쪽 기어를 시계로 돌림)", "h", "start", px=True)
    for ox, t, title in ((195, 0.23, "처음: 계단 벽이 맞닿기 직전(오른쪽이 느림)"), (590, 2 * math.pi - 0.17, "끝: 반대쪽 벽이 맞닿기 직전(오른쪽이 빠름)")):
        f.at(ox, 230, 2.8)
        if ox < 400:
            bm, pts = beam(15, -2 * STUD, 0)
            f.lego(bm, "beam15", 0.6)
        else:
            bm, pts = beam(9, -2 * STUD, 0)
            f.lego(bm.intersection(box(-30, -9, 62, 9)), "beam15", 0.6)
        g1, g2 = placed(t)
        th1, th2, r1 = pose(t)
        f.printed(g1, 0.9)
        f.printed(g2, 0.9, "hp2")
        f.axle(0, 0, math.degrees(th1), key="axle3")
        f.axle(C_D, 0, math.degrees(th2), key="axle3")
        f.pin(MARK_R * math.cos(th1), MARK_R * math.sin(th1), "pin_free")
        f.pin(C_D + MARK_R * math.cos(th2), MARK_R * math.sin(th2), "pin_free")
        hole_tag(f, 0, 0, "3번", dy=-40)
        hole_tag(f, C_D, 0, "9번", dy=-40)
        f.arc_arrow(0, 0, 36, 120, 70)
        f.arc_arrow(C_D, 0, 36, 60, 110)
        X, _ = f.xy(C_D / 2, 0)
        f.text(X, f.oy + 2.8 * 50, title, "t", px=True)
        f.text(X, f.oy + 2.8 * 50 + 18, f"속도비(오른쪽/왼쪽) {r1 / (C_D - r1):.2f}", "s", px=True)
    y = notes(f, 420, [
        "1) 15칸 빔(검정) 3번·9번 구멍에 3칸 축(노랑).  2) 두 기어를 뽑을 때의 윗면이 위를 보게 끼우고, 왼쪽은 작은 쪽, 오른쪽은 큰 쪽을 가운데에서 맞물린다.",
        "3) 부시(연회색)로 막는다.  4) 왼쪽을 시계로 고르게 돌리면 오른쪽은 반시계로, 0.67 배에서 1.5 배까지 점점 빨라진다.",
        "한 바퀴 가까이 돌면 계단 벽끼리 맞닿아 멈춘다. 거꾸로 돌리면 점점 느려지며 처음 자리로 돌아온다.",
    ])
    f.table(20, y + 12, [("lego", "beam15", "1개"), ("lego", "axle3", "2개"), ("lego", "bush", "2개"), ("lego", "pin_free", "2개"),
                         ("print", "소용돌이 기어", "2개", g)])
    out.append(f.save("191-assembly.svg", "191 소용돌이 기어 조립 그림"))
    return out


def check():
    g, body = gear()
    roll = max(abs(r_at(t) + r_at(math.pi - pose(t)[1]) - C_D) for t in np.linspace(0, 2 * math.pi, 400))
    ts = np.linspace(0, 2 * math.pi, 721)
    free = []
    dmin, dmax, ovmax_in = 9e9, 0.0, 0.0
    for t in ts:
        g1, g2 = placed(t)
        ov = g1.intersection(g2).area
        free.append(ov < 1e-4)
    # 겹침 없이 갈 수 있는 가장 긴 구간
    best, cur, start, bs = 0, 0, 0, (0, 0)
    for i, ok in enumerate(free):
        if ok:
            if cur == 0:
                start = i
            cur += 1
            if cur > best:
                best, bs = cur, (start, i)
        else:
            cur = 0
    t0, t1 = ts[bs[0]], ts[bs[1]]
    pen = 9e9
    pc = Polygon(pitch_line()).buffer(0)
    for t in np.linspace(t0 + 0.2, t1 - 0.2, 300):
        g1, g2 = placed(t)
        ovmax_in = max(ovmax_in, g1.intersection(g2).area)
        d = g1.distance(g2)
        dmin, dmax = min(dmin, d), max(dmax, d)
    ratio = [r_at(t) / (C_D - r_at(t)) for t in (t0, t1)]
    bad, worst, nov = overlaps()
    stack = BEAM_T + T + 8.0
    return [
        ("레고·출력 부품끼리 겹치지 않음(세 자세, 입체)", not bad, "; ".join(bad[:6]) if bad else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³"),
        ("3칸 축: 빔 + 기어 + 부시가 축 안에, 아래 끝 = 빔 밑면(책상)", stack <= Z_AXLE[1] - Z_AXLE[0] + 1e-9 and Z_AXLE[0] == 0.0,
         f"빔 8 + 기어 {T} + 부시 8 = {stack:.1f} ≤ 축 24"),
        ("눕힌 빔 위에서 섬(두 축 = 빔 3번·9번 구멍)", abs(AX_X[1] - BEAM_X[8]) < 1e-9 and abs(AX_X[0] - BEAM_X[2]) < 1e-9,
         "두 기어 가운데가 빔 위, 빔 바닥 넓이 안"),
        ("구름 조건 r1 + r2 = 48", roll < 1e-6, f"가장 큰 어긋남 {roll:.2e} mm"),
        ("겹침 없이 도는 폭(한 바퀴 가까이)", t1 - t0 > 2 * math.pi - 0.5, f"{math.degrees(t0):.1f}° ~ {math.degrees(t1):.1f}° ({math.degrees(t1 - t0):.0f}°)"),
        ("양 끝에서 계단 벽이 멈춰 세움", (not free[0]) and (not free[-1]), "0°·360° 에서 벽끼리 닿음"),
        ("도는 동안 가장 가까운 거리(0.05~0.6)", dmin >= 0.05 and dmax <= 0.6, f"{dmin:.3f}~{dmax:.3f} mm"),
        ("속도비가 점점 커짐(0.67 → 1.5)", ratio[0] < 0.7 and ratio[1] > 1.45, f"{ratio[0]:.2f} → {ratio[1]:.2f}"),
        ("살 두께(모든 구멍)", min_wall(g) >= 2.0, f"{min_wall(g):.2f} mm"),
        ("모듈(이 크기) 1.2 이상", MOD >= 1.2, f"{MOD:.2f}"),
    ]
