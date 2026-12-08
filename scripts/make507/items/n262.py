# 262 편심 원뿔(끝면) — 나사 막대(공용 904) 앞에 중심에서 비켜 붙은 원뿔이 함께 돌며 앞으로 나아간다.
# 원뿔에 얹힌 지레는 한 바퀴에 한 번 오르내리고, 원뿔이 나아가며 닿는 곳이 가늘어져 내려가는 거리가 올라가는 거리보다 길다.
# 설계표: docs/mm507-sheets/262.md (263 은 같은 장치를 옆에서 본 그림 — items/n263.py 가 같은 치수를 쓴다)
import math
from functools import lru_cache

import common as CM
import manifold3d as mf
import parts as P
from draw import *  # noqa: F401,F403

NO = 262
NAME = "편심 원뿔(끝면)"

# ── 치수(mm). 좌표: 앞에서 본 그림 x 오른쪽·y 위, z 는 틀 앞면에서 앞으로 ──
E = 4.0                 # 원뿔 축이 나사 축에서 비킨 거리
RB, RS, L = 22.0, 10.0, 30.0   # 원뿔 큰 끝·작은 끝 반지름, 길이
TAN = (RB - RS) / L     # 0.4 — 한 바퀴(4 mm)에 닿는 곳 반지름이 1.6 mm 바뀜
PITCH = CM.SC_P         # 904 나사 피치 4
TURNS = 5
TRAVEL = PITCH * TURNS  # 20
NUT1_Z = (T, 2 * T)     # 앞 너트(빔 앞), 뒤 너트는 (−T, 0)
C0 = 16.3               # 처음 자리에서 원뿔 작은 끝(= 나사 막대 앞 끝)의 z
LEVER_Z = (32.0, 32.0 + T)     # 지레(11칸 빔) 두께 자리: 부시 4개 앞
ZC = LEVER_Z[1]         # 지레 앞면 — 원뿔이 앞으로 굵어지므로 여기서 닿는다
PIV = (-40.0, 24.0)     # 지레 축: 틀 왼변 8번 구멍
LEVER_LEN = 80.0        # 11칸 빔 1번~11번
FRAME0 = (-40.0, -32.0)  # 11×15 틀 왼쪽 아래 구멍


def cone_plan_big():
    return Point(E, 0).buffer(RB, 180).difference(P.cross_hole())


def _cone_make():
    c = mf.Manifold.cylinder(L, RB, RS, 160).translate((E, 0.0, 0.0))
    return c - CM.prism(P.cross_hole(), -1.0, L + 1.0)


PARTS = [dict(file="262-eccentric-cone.stl", label="편심 원뿔(십자 구멍이 4 mm 비킴)", count=1, make=_cone_make, probe=None)]

GUIDE = dict(
    principle="원뿔의 십자 구멍이 원뿔 가운데에서 4 mm 비켜 있어서, 돌 때 원뿔 꼭대기가 한 바퀴에 한 번 오르내려요. 그 위에 얹힌 지레도 따라 오르내려요. "
              "원뿔은 나사 막대와 한 축에 있어서 한 바퀴에 4 mm 씩 앞으로 나아가고, 지레가 닿는 곳이 점점 가늘어져요. 그래서 내려가는 거리가 올라가는 거리보다 조금 길어요.",
    lego=[("frame11x15", 1, "세움"), ("beam11", 3, "너트 받침 2, 지레 1"), ("pin", 4), ("pin3", 2, "너트 둘을 꿰어 고정"),
          ("axle12", 1, "나사·원뿔 축"), ("axle8", 1, "지레 축"), ("bush", 5, "지레 띄우개 4, 막이 1"), ("gear12", 1, "손잡이")],
    buy=[("고리 추 50 g", "1개(지레 끝에 걸면 더 잘 눌러요, 없어도 됨)"), ("끈", "15 cm")],
    steps=[
        "11×15 틀(하늘색)을 세워요(짧은 변이 아래). 왼변 구멍을 아래부터 1~15번이라고 해요. 11칸 빔(자홍) 두 개를 틀 앞에 가로로 대고, 1번·11번 구멍을 왼변·오른변 3번과 7번 구멍에 핀(검정)으로 꽂아요.",
        "너트 하나는 두 빔 앞에, 하나는 빔 뒤(틀 안쪽 빈칸)에 같은 쪽이 앞을 보게 대요. 3칸 핀(파랑)으로 앞 너트 귀 → 빔 6번 구멍 → 뒤 너트 귀를 위·아래 두 곳 꿰어요.",
        "12칸 축(빨강)에 나사 막대를 끼우고, 뒤에서 앞으로 두 너트에 돌려 넣어요. 막대 앞 끝이 앞 너트에서 1 mm 쯤 나오면 멈추고, 앞에 원뿔을 작은 끝이 막대에 닿게 끼운 뒤 12이 기어(검정) 손잡이를 끼워요.",
        "8칸 축(검정)을 왼변 8번 구멍에 뒤에서 꽂고, 앞에 부시(연회색) 4개 → 11칸 빔(지레)의 1번 구멍 → 부시 1개를 끼워요. 지레를 원뿔 위에 얹어요(지레 끝에 끈으로 추를 걸어도 돼요).",
        "틀을 한 손으로 잡고 손잡이를 한쪽으로 다섯 바퀴 돌리며 지레 끝을 봐요. 다 되면 거꾸로 다섯 바퀴 돌려 처음 자리로 돌려놓아요.",
    ],
    ask=["한 바퀴 돌릴 때 지레 끝은 몇 번 오르내릴까요? 내려가는 거리와 올라가는 거리는 같을까요?",
         "손잡이를 거꾸로 돌리면 올라가는 거리와 내려가는 거리 가운데 어느 쪽이 길어질까요? 까닭은 무엇일까요?"],
    note="큰 끝면을 프린터 바닥에 대고 세워서 뽑아요. 옆면 기울기가 22° 라 지지대가 필요 없어요. 나사 막대 1개·너트 2개는 공용 부품 904 를 뽑아요.",
    common=["904"],
    simplify=["책의 롤러 C 대신 11칸 빔(지레)의 아랫면이 원뿔에 얹혀 미끄러져요. 롤러가 도는 모습은 보이지 않지만, 오르내리는 거리는 같아요.",
              "책의 세로 밀대와 누름 추 대신, 한쪽 끝을 축에 단 지레가 제 무게(필요하면 50 g 추)로 원뿔을 눌러요.",
              "판화의 큰 비킴 대신 원뿔 큰 끝 반지름의 약 0.2 만큼(4 mm) 비키게 했어요(설계표처럼). 오르내림 차이가 잘 보이게 원뿔을 설계표보다 더 뾰족하게(기울기 0.15 → 0.4) 했어요.",
              "한쪽으로만 계속 돌리면 원뿔이 지레 밖으로 나가므로, 다섯 바퀴 나아갔다 다섯 바퀴 되돌아와요(설계표와 같음). 왼쪽 미끄럼 축받이 대신 너트 두 개로 막대를 단단히 잡아요."],
)


# ── 계산 ─────────────────────────────────────────────
def section(phi_deg, c0):
    """지레 앞면 높이(z = ZC)에서 자른 원뿔 단면 원(나사 축이 원점). phi 0 이면 원뿔 축이 바로 위"""
    u = c0 + L - ZC
    r = RB - TAN * u
    a = math.radians(phi_deg + 90.0)
    return Point(E * math.cos(a), E * math.sin(a)).buffer(r, 128), u, r


def lever_at(phi_deg, c0):
    g, u, r = section(phi_deg, c0)
    return follower_angle(g, PIV[0], PIV[1], length=LEVER_LEN, start=-40, stop=30)


@lru_cache(None)
def simulate(step=3.0):
    """[(φ, 원뿔 작은 끝 z, 지레 각, 지레 끝 높이)] — 나아가는 다섯 바퀴"""
    out = []
    n = int(360 * TURNS / step)
    for i in range(n + 1):
        phi = i * step
        c0 = C0 + PITCH * phi / 360.0
        g = lever_at(phi, c0)
        out.append((phi, c0, g, PIV[1] + LEVER_LEN * math.sin(math.radians(g))))
    return out


def swings(rows):
    """지레 끝 높이의 꼭대기·바닥을 차례로 찾아 (오른 거리들, 내린 거리들)"""
    ys = [r[3] for r in rows]
    ext = [0]
    for i in range(1, len(ys) - 1):
        if (ys[i] - ys[i - 1]) * (ys[i + 1] - ys[i]) < 0:
            ext.append(i)
    ext.append(len(ys) - 1)
    ups, downs = [], []
    for a, b in zip(ext, ext[1:]):
        d = ys[b] - ys[a]
        if a != 0 and b != len(ys) - 1:
            (ups if d > 0 else downs).append(abs(d))
    return ups, downs


def check():
    rows = simulate()
    ups, downs = swings(rows)
    us = [section(r[0], r[1])[1] for r in rows]
    strip = LineString([(0, 0), (LEVER_LEN, 0)]).buffer(3.6, 32)
    rod_gap = min(mv(rot(strip, r[2]), *PIV).distance(Point(0, 0).buffer(CM.SC_R, 64)) for r in rows[::5])
    s_start, s_end = C0 - CM.SC_LEN, C0 + TRAVEL - CM.SC_LEN
    nut_ok = s_end <= -T and C0 >= NUT1_Z[1]
    nut_len = min(-T - s_start, -T - s_end), min(C0 - NUT1_Z[1], C0 + TRAVEL - NUT1_Z[1])
    wall = RS - E - P.AX_LEN / 2
    over = math.degrees(math.atan(TAN))
    table = FRAME0[1] - 3.6
    piv_gap = abs(PIV[0]) - (E + RB) - 3.6
    ang = [r[2] for r in rows]
    return [
        ("한 바퀴에 한 번 오르내림(다섯 바퀴)", len(ups) >= 4 and len(downs) >= 4, f"오름 {len(ups)}번, 내림 {len(downs)}번(처음·끝 반쪽 빼고)"),
        ("내려가는 거리가 올라가는 거리보다 김(나아갈 때)", min(downs) > max(ups),
         f"지레 끝 내림 {min(downs):.1f}~{max(downs):.1f} mm, 오름 {min(ups):.1f}~{max(ups):.1f} mm"),
        ("바퀴마다 닿는 곳 반지름이 줄어드는 양 = 피치 × 기울기", abs(PITCH * TAN - 1.6) < 1e-9, f"{PITCH:.0f} × {TAN:.2f} = {PITCH * TAN:.1f} mm"),
        ("지레가 늘 원뿔 위에 닿음(닿는 곳이 원뿔 안)", 0 < min(us) and max(us) < L, f"큰 끝에서 {min(us):.1f}~{max(us):.1f} mm (원뿔 길이 {L:.0f})"),
        ("지레 ↔ 나사 막대 틈", rod_gap >= 1.0, f"가장 가까울 때 {rod_gap:.1f} mm"),
        ("나사 막대가 두 너트에 늘 물림(다섯 바퀴 내내)", nut_ok, f"뒤 너트 뒤로 {nut_len[0]:.1f} mm, 앞 너트 앞으로 {nut_len[1]:.1f} mm 이상 나옴"),
        ("원뿔 작은 끝 ↔ 앞 너트 틈(처음 자리)", C0 - NUT1_Z[1] >= 0.5, f"{C0 - NUT1_Z[1]:.1f} mm"),
        ("살 두께: 작은 끝에서 십자 구멍 둘레", wall >= 2.0, f"{wall:.2f} mm"),
        ("세워 뽑을 때 옆면 기울기(45° 이내)", over <= 45, f"{over:.1f}°"),
        ("원뿔 ↔ 책상(틀 아래)", -(E + RB) - table >= 3.0, f"{-(E + RB) - table:.1f} mm"),
        ("원뿔 ↔ 지레 축 부시", piv_gap >= 2.0, f"{piv_gap:.1f} mm"),
        ("지레 각 범위", max(ang) - min(ang) > 5, f"{min(ang):.1f}° ~ {max(ang):.1f}°"),
    ]


# ── 그림 ─────────────────────────────────────────────
def front_scene(f, phi, c0, title, ghost=None):
    """앞(원뿔 큰 끝 쪽)에서 본 조립"""
    fr, bot, left, right, top = frame(11, 15, *FRAME0)
    f.lego(fr, "frame11x15", 0.9)
    for y in (-16, 16):
        g, pts = beam(11, -40, y)
        f.lego(g, "beam11", 0.95)
        for x in (-40, 40):
            f.pin(x, y)
    nut_g = rot(CM.nut_plan_outer(), 90).difference(Point(0, 0).buffer(CM.SC_R + CM.SC_CLEAR, 64))
    f.printed(nut_g, 0.5, "hp2", dash="3 2")
    for y in (-16, 16):
        f.lego(Point(0, y).buffer(2.4, 24), "pin3", 1.0, 0.9)
    a = math.radians(phi + 90)
    cx, cy = E * math.cos(a), E * math.sin(a)
    f.printed(Point(cx, cy).buffer(RB, 180).difference(rot(P.cross_hole(), phi)), 0.9)
    sec, u, r = section(phi, c0)
    f.path(sec, "none", C["red"], 1.0, dash="4 3")
    f.lego(Point(0, 0).buffer(7.0, 32), "gear12", 0.85, 0.8)
    f.axle(0, 0, phi, key="axle12")
    f.path(Point(cx, cy).buffer(1.0, 16), C["red"], C["red"], 0.5)
    if ghost is not None:
        bm, _ = beam(11)
        f.path(mv(rot(bm, ghost, 0, 0), *PIV), "none", C["lego_s"], 1.0, dash="4 3")
    g = lever_at(phi, c0)
    bm, _ = beam(11)
    f.lego(Point(*PIV).buffer(3.6, 32), "bush", 1.0, 0.8)
    f.lego(mv(rot(bm, g, 0, 0), *PIV), "beam11", 0.92, 1.2)
    f.axle(*PIV, key="axle8")
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 44, title, "t", px=True)
    return g


def parts_fig(no):
    """원뿔 부품 그림(262·263 같은 그림)"""
    f = Fig(800, 470)
    f.text(20, 32, f"{no} 편심 원뿔 — 1개 뽑기(나사 막대 1개·너트 2개는 공용 904)", "h", "start", px=True)
    # 옆모습(축을 지나 자른 모습)
    f.at(90, 215, 4.6)
    sec = Polygon([(0, -RB + E), (0, RB + E), (L, RS + E), (L, -RS + E)])
    sec = sec.difference(box(-1, -P.AX_LEN / 2, L + 1, P.AX_LEN / 2))
    f.printed(sec)
    f.line(-4, E, L + 6, E, "dim", extra=' stroke-dasharray="6 3"')
    f.line(-4, 0, L + 6, 0, "dim")
    f.text(L + 7, E + 1.0, "원뿔 축", "s", "start")
    f.text(L + 7, -3.0, "나사 축(십자 구멍)", "s", "start")
    f.dimension(-3, 0, -3, E, "", (0, 0))
    f.text(-4, E / 2 - 0.8, f"비킴 {E:.0f}", "s", "end")
    f.dimension(0, -RB + E - 4, L, -RB + E - 4, f"길이 {L:.0f}", (0, 15))
    f.label(0, RB + E - 2, 8, RB + E + 6, f"큰 끝 지름 {2 * RB:.0f}(프린터 바닥)", "start")
    f.label(L, RS + E - 1, L + 4, RS + E + 9, f"작은 끝 지름 {2 * RS:.0f}", "start")
    f.text(L / 2, -RB + E - 14, "축을 지나 자른 모습", "t")
    # 큰 끝면
    f.at(590, 230, 4.2)
    f.printed(cone_plan_big())
    f.path(Point(E, 0).buffer(RS, 96), "none", C["part_s"], 0.8, dash="3 2")
    cross_mark(f, 0, 0)
    f.path(Point(E, 0).buffer(0.9, 16), C["red"], C["red"], 0.5)
    f.label(E, 0.9, 12, 26, "원뿔 가운데", "start")
    f.label(-1.5, -1.5, -14, -28, "십자 구멍(4 mm 비킴)", "end")
    f.text(E, -RB - 7, "큰 끝면(점선: 작은 끝)", "t")
    notes(f, 405, [f"옆면 기울기: 반지름이 1 mm 갈 때 {TAN} mm 줄어든다(세워 뽑을 때 22°, 지지대 필요 없음).",
                   "나사 피치 4 mm 라서 한 바퀴에 원뿔이 4 mm 나아가고, 지레가 닿는 곳 반지름은 4 × 0.4 = 1.6 mm 바뀐다.",
                   "뽑기: 큰 끝면을 프린터 바닥에 대고 세운다. 십자 구멍은 위아래로 곧게 뚫린다."], x=20)
    return f.save(f"{no}-parts.svg", f"{no} 편심 원뿔 부품 그림")


def draw():
    out = [parts_fig(NO)]
    rows = simulate()
    ups, downs = swings(rows)
    hi = max(rows[:121], key=lambda r: r[3])
    lo = min(rows[:121], key=lambda r: r[3])
    f = Fig(860, 640)
    f.text(20, 32, "262 조립 — 앞(원뿔 큰 끝면 쪽)에서 본 모습. 앞 너트는 원뿔 뒤라 점선", "h", "start", px=True)
    f.at(200, 300, 2.7)
    front_scene(f, hi[0], hi[1], "원뿔 축이 위: 지레가 가장 높음", ghost=lo[2])
    fr, bot, left, right, top = frame(11, 15, *FRAME0)
    hole_numbers(f, left, dx=-6.5, dy=-1.2)
    f.label(-14, -16, -34, 56, "11칸 빔(너트 받침): 1번 → 왼변 3번·7번", "start")
    f.label(0, 16, -34, 42, "3칸 핀: 앞 너트 → 빔 6번 → 뒤 너트", "start")
    f.at(620, 300, 2.7)
    front_scene(f, lo[0], lo[1], "반 바퀴 뒤: 지레가 가장 낮음", ghost=hi[2])
    f.label(-20, 25, -34, 62, "11칸 빔(지레): 1번 구멍이 8칸 축에", "start")
    f.label(E * math.cos(math.radians(lo[0] + 90)), E * math.sin(math.radians(lo[0] + 90)), -34, 48, "원뿔 가운데(빨간 점)", "start")
    f.label(-1, -1, -34, 36, "12칸 축 + 12이 기어 손잡이", "start")
    y = notes(f, 445, [
        "층(뒤 → 앞): 뒤 너트(틀 안 빈칸) → 11칸 빔 둘(틀 앞) → 앞 너트 → 원뿔(작은 끝이 나사 막대 앞 끝에 닿음) → 12이 기어 손잡이.",
        "지레 축: 8칸 축을 왼변 8번 구멍에 꽂고 부시 4개(32 mm) 앞에 지레를 단다. 빨간 점선 = 지레가 닿는 높이의 원뿔 단면.",
        f"계산(나아가는 다섯 바퀴): 지레 끝이 내려가는 거리 {min(downs):.1f}~{max(downs):.1f} mm, 올라가는 거리 {min(ups):.1f}~{max(ups):.1f} mm — 내려가는 쪽이 길다.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "편심 원뿔", "1개", cone_plan_big()), ("print", "나사 막대(904)", "1개", box(0, -6, 48, 6)),
             ("print", "너트(904)", "2개", CM.nut_plan_outer()), ("buy", "고리 추 50 g", "")])
    out.append(f.save("262-assembly.svg", "262 편심 원뿔 조립 그림(끝면)"))
    return out
