# 493 루이스(돌 들어 올리는 쐐기) — 돌에 뚫은 곧은 구멍에 가운데 쐐기 핀(아래가 넓음)과 양쪽 채움 조각(위가 두꺼움)을 함께 넣는다.
# 핀을 끌어 올리면 넓은 아래쪽이 올라오며 채움 조각을 벽으로 벌려 꽉 끼우고, 그다음부터는 돌이 함께 올라온다.
# 설계표: docs/mm507-sheets/493.md (빗면 기울기 0.15, 핀이 0.20 올라가면 조각이 0.03 벌어져 벽에 닿음).
# 출력: 돌 덩이(곧은 구멍, 벽에 가로 톱니), 쐐기 핀(위에 축 구멍), 채움 조각 2개(같은 모양, 하나는 뒤집어 씀).
# 좌표(정면 단면): x = 가로(구멍 가운데 0), y = 높이(구멍 바닥 0). 모든 조각은 두께 7.8 판(구멍 폭 8.4 속).
import math
from functools import lru_cache

import common as CM
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403

NO = 493
NAME = "루이스(돌 들어 올리는 쐐기)"

S = 0.15                     # 빗면 기울기(가로/세로) → 8.5°
HW = 12.0                    # 구멍 반폭(벽 톱니 골 바닥)
HD = 32.0                    # 구멍 깊이
FLOOR = 4.0                  # 구멍 밑 바닥 두께
BX = 21.0                    # 돌 바깥 반폭
SLOT = 8.4                   # 구멍 두께(조각 7.8 + 틈 0.6)
BZ = SLOT + 2 * 5.0          # 돌 두께(앞뒤)
PT, DT = 2.0, 1.0            # 톱니 간격·깊이(45° 비탈)
TOOTH_Y = (3.0, 27.0)        # 톱니가 있는 높이(벽·조각 같은 위상)
CL_T = 0.2                   # 톱니끼리 틈(면에 수직)
X_TIP_ENG = HW - CL_T * math.sqrt(2)       # 꽉 낀 자리: 조각 톱니 끝 11.72
X_TIP_LOOSE = HW - DT - 0.3                # 헐거운 자리: 벽 톱니 끝(11)보다 0.3 안쪽
E_GRIP = X_TIP_ENG - X_TIP_LOOSE           # 조각이 벌어지는 거리
HP = 30.0                    # 채움 조각 높이
T0 = 3.2                     # 채움 조각 아래 두께(톱니 끝 ~ 안쪽 면)
CL_P = 0.15                  # 핀 ~ 조각 틈(헐거운 자리, 가로)
U0 = CL_P / S                # 핀이 이만큼 올라가야 조각에 닿음
U_GRIP = U0 + E_GRIP / S     # 조각이 벽에 낄 때까지 핀이 올라가는 거리
B0 = X_TIP_LOOSE - T0 - CL_P               # 핀 아래 끝 반폭
PIN_TAPER = 34.0             # 핀의 빗면 높이
NECK_Y = 40.0
EYE_Y, EYE_R = 46.0, 5.5     # 축 구멍(손잡이 축) 자리
MU = 0.30                    # PLA 끼리 마찰 계수 어림
LIFT = 15.0                  # 꽉 낀 뒤 돌을 들어 올리는 높이(그림)


def _teeth_x(y, x_tip, inward):
    """톱니 선: 톱니 끝 x_tip, 골 바닥은 inward 쪽(+1: 바깥으로 −DT, −1: 안쪽으로)"""
    u = ((y - TOOTH_Y[0]) / PT) % 1.0
    d = abs(u - 0.5) * 2                  # 0(골) ~ 1(끝)
    return x_tip - inward * DT * (1 - d)


def wall_profile_pts():
    """오른쪽 벽 안쪽 선(아래 → 위): 골 바닥 HW, 톱니 끝 HW − DT"""
    pts = [(HW, 0.0), (HW, TOOTH_Y[0])]
    n = int((TOOTH_Y[1] - TOOTH_Y[0]) / PT)
    for k in range(n):
        y0 = TOOTH_Y[0] + k * PT
        pts += [(HW - DT, y0 + PT / 2), (HW, y0 + PT)]
    pts += [(HW, HD)]
    return pts


def stone_plan():
    """정면 단면(돌 덩이)"""
    right = wall_profile_pts()
    left = [(-x, y) for x, y in right[::-1]]
    outer = [(BX, -FLOOR), (BX, HD)] + right[::-1] + left[::-1] + [(-BX, HD), (-BX, -FLOOR)]
    return Polygon(outer).buffer(0)


@lru_cache(None)
def stone_solid():
    """뽑는 자세: 구멍이 위(톱니 아랫면 45°). 정면 단면 x-y 를 세우고 두께 방향 z"""
    body = CM.prism(box(-BX, -FLOOR, BX, HD), 0, BZ)
    hole = CM.prism(Polygon(wall_profile_pts()[::-1] + [(-x, y) for x, y in wall_profile_pts()]).buffer(0)
                    .union(box(-HW + 0.5, 0, HW - 0.5, HD + 1)), (BZ - SLOT) / 2, (BZ + SLOT) / 2)
    hole = hole + CM.prism(box(-HW + 0.5, HD - 0.01, HW - 0.5, HD + 5), (BZ - SLOT) / 2, (BZ + SLOT) / 2)
    m = body - hole
    # x-y 단면을 세운다: (x, y, z) → (x, z, y) 로 돌려 높이(y)가 위로
    m = m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0, BZ, FLOOR)))
    return m


def packing_plan(e=0.0, lift=0.0):
    """오른쪽 채움 조각 정면 모양: 바깥 톱니 끝 x = X_TIP_LOOSE + e, 바닥 y = lift"""
    xt = X_TIP_LOOSE + e
    pts = [(xt - T0, 0.0)]
    pts += [(xt, 0.0), (xt, TOOTH_Y[0])]
    n = int((TOOTH_Y[1] - TOOTH_Y[0]) / PT)
    for k in range(n):
        y0 = TOOTH_Y[0] + k * PT
        pts += [(xt, y0), (xt - DT, y0 + PT / 2), (xt, y0 + PT)]     # 벽 톱니의 골에 끝이 마주 오게
    pts += [(xt, HP), (xt - T0 - S * HP, HP)]
    g = Polygon(pts).buffer(0)
    return affinity.translate(g, 0, lift)


def pin_plan(u=0.0):
    """쐐기 핀 정면 모양(아래 끝이 y = u)"""
    bt = B0 - S * PIN_TAPER
    pts = [(-B0, 0), (B0, 0), (bt, PIN_TAPER), (bt, NECK_Y), (-bt, NECK_Y), (-bt, PIN_TAPER)]
    body = unary_union([Polygon(pts), box(-bt, PIN_TAPER - 0.01, bt, EYE_Y), Point(0, EYE_Y).buffer(EYE_R, 64)])
    return affinity.translate(body.difference(P.round_hole(0, EYE_Y)), 0, u)


@lru_cache(None)
def pin_solid():
    return CM.prism(pin_plan(), 0, T)


@lru_cache(None)
def packing_solid():
    g = packing_plan()
    return CM.prism(affinity.translate(g, -g.bounds[0], 0), 0, T)


PARTS = [
    dict(file="493-stone.stl", label="돌 덩이(곧은 구멍, 벽에 톱니)", count=1, make=stone_solid, probe=[]),
    dict(file="493-taper-pin.stl", label="쐐기 핀(아래가 넓음, 위에 축 구멍)", count=1, make=pin_solid, probe=[(0, EYE_Y)]),
    dict(file="493-packing.stl", label="채움 조각(2개 — 하나는 뒤집어 왼쪽에)", count=2, make=packing_solid, probe=[]),
]

GUIDE = dict(
    principle="쐐기 핀은 아래가 넓고, 양쪽 채움 조각은 위가 두꺼워요. 셋을 함께 돌 구멍에 넣고 핀을 끌어 올리면, 넓은 아래쪽이 올라오면서 채움 조각을 벽 쪽으로 밀어 벌려요. "
              f"핀이 {U_GRIP:.1f} mm 쯤 올라가면 조각이 벽에 꽉 끼고, 그다음부터는 핀을 당기는 힘이 조각과 벽 사이 마찰로 돌에 전해져 돌이 함께 올라와요. "
              "당길수록 더 세게 벌어지므로 무거운 돌일수록 더 꽉 물어요.",
    lego=[("axle4", 1, "손잡이(핀 위 구멍)"), ("half_bush", 2, "손잡이 축 끝")],
    steps=[
        "돌 덩이를 구멍이 위로 오게 책상에 놓아요.",
        "쐐기 핀을 넓은 쪽이 아래로 가게 구멍 한가운데 바닥까지 넣어요.",
        "채움 조각 둘을 두꺼운 쪽이 위로, 톱니가 벽 쪽으로 오게 핀 양옆에 넣어요(하나는 뒤집어서). 세 조각이 모두 바닥에 닿아요.",
        "4칸 축(검정)을 핀 위 구멍에 꿰고 양 끝에 반 부시를 끼워 손잡이를 만들어요.",
        f"손잡이를 천천히 위로 당겨요. 처음 {U_GRIP:.0f} mm 쯤은 핀만 올라오며 조각이 벌어지고, 그다음에는 돌이 함께 들려요. 내려놓고 핀을 아래로 톡 눌러 풀어요.",
    ],
    ask=["핀을 1 mm 올리면 채움 조각은 몇 mm 벌어질까요? 빗면이 더 가파르면(기울기가 크면) 무엇이 좋아지고 무엇이 나빠질까요?",
         "벽과 조각 바깥 면이 아주 매끄럽다면 돌이 들릴까요? 돌이 무거울수록 더 꽉 무는 까닭은 무엇일까요?"],
    note="돌 덩이는 구멍이 위로 오게 세워 뽑아요(벽 톱니 아랫면이 45°). 쐐기 핀과 채움 조각은 눕혀서(넓은 면이 바닥) 뽑아요. 채움 조각은 2개 뽑아 하나를 뒤집어 써요.",
    common=[],
    simplify=["돌 대신 출력한 돌 덩이를 써요(가볍기 때문에 손으로 잡고 당기는 힘을 느끼기 좋아요). 구멍과 루이스는 판화보다 크게 했어요.",
              f"판화의 빗면(기울기 0.057)을 {S} 로 키워 벌어짐이 잘 보이게 했어요.",
              "출력한 면은 매끄러워 마찰이 작아서, 돌 구멍 벽과 조각 바깥 면에 작은 가로 톱니(거친 면)를 냈어요. 실제 돌 구멍의 거친 벽과 같은 몫이에요.",
              "판화의 고리 쇠와 줄 대신 핀 위 구멍에 4칸 축을 꿰어 손잡이로 당겨요."],
)


# ═════════════ 계산 ═════════════
def pose(L):
    """당긴 길이 L → (핀 올라감 u, 조각 벌어짐 e, 돌 올라감 v)"""
    u = min(L, U_GRIP)
    return u, S * max(0.0, u - U0), max(0.0, L - U_GRIP)


def need_mu_wall(s=S, mu1=MU):
    """핀이 조각 위를 미끄러지며 조일 때, 조각이 벽에서 미끄러지지 않으려면 벽 마찰 계수가 이만큼 넘어야 한다"""
    return (s + mu1) / (1 - mu1 * s)


def mu_teeth(mu=MU, flank=45.0):
    """45° 톱니가 맞물리면 위로 미끄러지려면 톱니 비탈을 타고 넘어야 해서, 마찰 계수가 이만큼 큰 것과 같다"""
    t = math.tan(math.radians(flank))
    return (t + mu) / (1 - mu * t)


def _scene_shapes(L):
    u, e, v = pose(L)
    st = mv(stone_plan(), 0, v)
    pr = packing_plan(e, v)
    pl = affinity.scale(pr, -1, 1, origin=(0, 0))
    pin = pin_plan(u + v)
    return st, pr, pl, pin


def draw():
    out = []
    f = Fig(900, 600)
    f.text(20, 32, "493 출력 부품 — 돌 덩이 1 · 쐐기 핀 1 · 채움 조각 2(같은 모양)", "h", "start", px=True)
    f.at(150, 330, 5.0)
    f.printed(stone_plan())
    f.text(0, -10, "돌 덩이 정면(구멍 두께 8.4)", "s")
    f.dimension(-HW, HD + 3, HW, HD + 3, f"구멍 폭 {2 * HW:.0f}", (0, -6))
    f.dimension(BX + 3, 0, BX + 3, HD, f"깊이 {HD:.0f}", (22, 4))
    f.label(HW - 0.5, 15, 0, 22, f"벽 톱니 {PT:.0f} mm 간격", "middle")
    f.at(480, 380, 5.0)
    f.printed(pin_plan(), 1.0, "hp2")
    round_mark(f, 0, EYE_Y)
    f.text(0, -8, "쐐기 핀", "s")
    f.dimension(-B0, -3, B0, -3, f"아래 폭 {2 * B0:.1f}", (0, 14))
    f.label(B0 - S * 20, 20, 14, 26, f"빗면 기울기 {S}", "start")
    f.label(2.6, EYE_Y, 10, EYE_Y + 4, "축 구멍 Ø5.1", "start")
    f.at(720, 380, 5.0)
    pg = packing_plan()
    f.printed(mv(pg, -pg.bounds[0], 0))
    f.text(5, -8, "채움 조각(오른쪽 것)", "s")
    f.label(1.0, HP - 1, -6, HP + 6, f"위 두께 {T0 + S * HP:.1f}", "end")
    f.label(S * HP + 0.6, 1, -6, -4, f"아래 두께 {T0:.1f}", "end")
    notes(f, 470, [f"핀이 1 mm 오르면 조각은 {S} mm 벌어져요. 조각이 벽 톱니에 맞물리려면 {E_GRIP:.2f} mm 벌어져야 하므로 핀이 {U_GRIP:.1f} mm 올라가요(처음 틈 {U0:.0f} mm 포함).",
                   f"매끄러운 벽이면 벽 마찰 계수가 {need_mu_wall():.2f} 넘어야 돌이 들려요(PLA 끼리는 {MU} 쯤 → 미끄러짐).",
                   f"45° 톱니가 맞물리면 마찰 계수가 {mu_teeth():.2f} 인 것과 같아 넉넉히 들려요.",
                   "돌 덩이는 구멍이 위로, 핀·조각은 눕혀서 뽑아요."])
    out.append(f.save("493-parts.svg", "493 루이스 부품 그림"))

    f = Fig(900, 620)
    f.text(20, 32, "493 조립과 움직임 — 정면에서 자른 모습(왼쪽부터: 넣은 자리 → 핀을 올려 낌 → 돌이 들림)", "h", "start", px=True)
    for k, (L, title) in enumerate(((0.0, "① 셋을 넣은 자리(헐거움)"), (U_GRIP, f"② 핀을 {U_GRIP:.1f} 올림 → 꽉 낌"), (U_GRIP + LIFT, f"③ 더 당기면 돌이 {LIFT:.0f} 들림"))):
        f.at(150 + 290 * k, 400, 3.6)
        f.path(box(-30, -FLOOR - 0.3, 30, -FLOOR), "#cbd5e1", "#475569", 0.8)
        st, pr, pl, pin = _scene_shapes(L)
        f.printed(st)
        f.printed(pr, 1.0, "hp2")
        f.printed(pl, 1.0, "hp2")
        f.printed(pin)
        u, e, v = pose(L)
        f.lego(box(-16, EYE_Y + u + v - 2.4, 16, EYE_Y + u + v + 2.4), "axle4", 1.0, 0.8)
        f.text(0, -FLOOR - 9, title, "s")
        if k >= 1:
            f.line(0, EYE_Y + u + v + 8, 0, EYE_Y + u + v + 20, "arr", False, True)
        if k == 1:
            for sx in (1, -1):
                f.line(sx * 6, 12, sx * 11, 12, "arr", False, True)
    f.at(150, 400, 3.6)
    f.label(-BX + 3, 20, -BX - 6, 46, "돌 덩이", "end")
    f.label(X_TIP_LOOSE - 2, 20, BX + 6, 52, "채움 조각", "start")
    f.label(2, 10, BX + 6, 44, "쐐기 핀", "start")
    f.label(14, EYE_Y, BX + 6, 60, "4칸 축 손잡이", "start")
    y = notes(f, 480, [f"① 핀이 바닥에 있으면 조각과 벽 사이가 떠 있어요. ② 핀이 {U_GRIP:.1f} mm 오르면 조각이 {E_GRIP:.2f} mm 벌어져 벽 톱니에 맞물려요.",
                       "③ 그다음 당기는 힘은 조각과 벽 사이로 돌에 전해져 돌이 함께 올라와요. 내려놓고 핀을 아래로 누르면 풀려요."])
    f.table(20, y + 10, [("lego", "axle4", "1개"), ("lego", "half_bush", "2개"), ("print", "돌 덩이", "1개", stone_plan()),
                         ("print", "쐐기 핀", "1개", pin_plan()), ("print", "채움 조각", "2개", packing_plan())])
    out.append(f.save("493-assembly.svg", "493 루이스 조립 그림"))
    return out


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
# 조립 좌표: x = 가로(구멍 가운데 0), y = 앞뒤(돌 앞면 0 → 뒷면 BZ), z = 높이(돌 밑면 0). stone_solid() 와 같은 돌림.
PLACE = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]     # 정면 단면 (x, 높이, 두께) → 조립 (x, BZ − 두께, 높이 + FLOOR)


def plate_at(plan):
    """두께 7.8 판(정면 모양 plan)을 돌 구멍 두께 가운데에 세워 조립 자리로"""
    z0 = (BZ - T) / 2
    return CM.prism(plan, z0, z0 + T).transform(CM.mat(PLACE, (0, BZ, FLOOR)))


def handle_parts(L=0.0):
    """손잡이 4칸 축·반 부시 둘의 자리: (이름, 가운데, 길이) — 축 방향 y(두께 방향), 핀 위 구멍 가운데를 지남"""
    u, e, v = pose(L)
    zc = EYE_Y + u + v + FLOOR
    yc = BZ / 2
    return [("4칸 축", (0.0, yc, zc), 4 * STUD), ("반 부시 앞", (0.0, yc - T / 2 - 2.0, zc), 4.0),
            ("반 부시 뒤", (0.0, yc + T / 2 + 2.0, zc), 4.0)]


def overlaps_3d(L=0.0):
    """손잡이 축·반 부시 ↔ 돌·핀·조각 겹친 부피(solids.py). 축은 핀 구멍 속이므로 축 ↔ 핀은 빼고, 반 부시는 핀 옆면에 닿기만"""
    u, e, v = pose(L)
    st = stone_solid().translate((0, 0, v))
    pr, pl, pin = (plate_at(g) for g in (packing_plan(e, v), affinity.scale(packing_plan(e, v), -1, 1, origin=(0, 0)), pin_plan(u + v)))
    out = {}
    for name, c, ln in handle_parts(L):
        a, b = (c[0], c[1] - ln / 2, c[2]), (c[0], c[1] + ln / 2, c[2])
        sol = SO.axle(a, b) if name == "4칸 축" else SO.tube(a, b, 3.6, 2.45)
        for nm, m in (("돌", st), ("조각 오른", pr), ("조각 왼", pl)) + ((("핀", pin),) if name != "4칸 축" else ()):
            out[f"{name}↔{nm}"] = SO.overlap(sol, m)[0]
    out["핀↔돌"] = SO.overlap(pin, st)[0]
    out["조각↔돌"] = max(SO.overlap(pr, st)[0], SO.overlap(pl, st)[0])
    return out


def check():
    ov3 = max(max(overlaps_3d(Lp).values()) for Lp in (0.0, U_GRIP + LIFT))
    walls = lambda st, v: st.intersection(box(-BX - 1, v + 0.05, BX + 1, HD + v + 1))   # noqa: E731  바닥을 뺀 벽
    st0, pr0, pl0, pin0 = _scene_shapes(0.0)
    ov0 = max(pin0.intersection(pr0).area, pin0.intersection(pl0).area, st0.intersection(pr0).area, st0.intersection(pl0).area, pin0.intersection(st0).area)
    gap_wall0 = walls(st0, 0).distance(pr0)
    gap_pin0 = pin0.distance(pr0)
    st1, pr1, pl1, pin1 = _scene_shapes(U_GRIP)
    ov1 = max(pin1.intersection(pr1).area, st1.intersection(pr1).area, pin1.intersection(st1).area)
    gap_wall1 = walls(st1, 0).distance(pr1)
    gap_pin1 = pin1.distance(pr1)
    # 핀을 조금 더 올리면 조각을 더 밀어야 함(겹침이 생김) → 더 못 올라가고 돌이 함께 올라옴
    pin_more = pin_plan(U_GRIP + 0.5)
    more_ov = pin_more.intersection(pr1).area
    st2, pr2, pl2, pin2 = _scene_shapes(U_GRIP + LIFT)
    nm = need_mu_wall()
    mt = mu_teeth()
    neck = 2 * (B0 - S * PIN_TAPER)
    eye_wall = EYE_R - P.PIN_D / 2
    return [
        ("빗면: 핀이 1 mm 오르면 조각이 0.15 mm 벌어짐", abs(pose(U0 + 1.0)[1] - S) < 1e-12, f"기울기 {S}(빗면 각 {math.degrees(math.atan(S)):.1f}°)"),
        ("넣은 자리: 겹침 0, 조각 ~ 벽(톱니) 틈", ov0 < 1e-6 and gap_wall0 >= 0.25, f"겹침 {ov0:.4f} mm², 벽 틈 {gap_wall0:.2f} mm, 핀 틈 {gap_pin0:.2f} mm"),
        ("꽉 낀 자리까지 핀이 올라가는 거리", 4.0 <= U_GRIP <= 12.0, f"{U_GRIP:.1f} mm(조각 벌어짐 {E_GRIP:.2f} mm)"),
        ("꽉 낀 자리: 조각이 벽 톱니에 맞물림(틈 0.2), 핀에 닿음", ov1 < 1e-6 and gap_wall1 <= 0.25 and gap_pin1 <= 0.01,
         f"벽 틈 {gap_wall1:.2f} mm, 핀 틈 {gap_pin1:.2f} mm"),
        ("더 당기면 핀이 조각을 더 밀 수 없어 돌이 함께 올라옴", more_ov > 0, f"핀만 0.5 mm 더 오르면 겹침 {more_ov:.2f} mm² → 돌이 따라 올라옴"),
        ("매끄러운 벽이면 미끄러짐(톱니를 단 까닭)", nm > MU, f"필요한 벽 마찰 계수 {nm:.2f} > PLA 끼리 {MU}"),
        ("45° 톱니면 넉넉히 들림", mt > nm, f"톱니로 본 마찰 계수 {mt:.2f} > 필요한 {nm:.2f}"),
        ("핀이 스스로 끼어 있음(내려놓아도 안 빠짐): 기울기 < 마찰 계수", S < MU, f"{S} < {MU} → 핀을 눌러야 풀림"),
        ("돌이 들려도 조각·핀이 그대로 낌", st2.intersection(pr2).area < 1e-6 and pin2.intersection(pr2).area < 1e-6, f"돌 {LIFT:.0f} mm 들린 자세에서 겹침 0"),
        ("살 두께: 조각 아래(톱니 골 ~ 안쪽 면)", T0 - DT >= 2.0, f"{T0 - DT:.1f} mm"),
        ("살 두께: 핀 목 / 축 구멍 둘레", neck >= 2.0 and eye_wall >= 2.0, f"목 폭 {neck:.1f} mm / 구멍 둘레 {eye_wall:.2f} mm"),
        ("살 두께: 돌 벽(톱니 골 ~ 바깥)", BX - HW >= 2.0 and (BZ - SLOT) / 2 >= 2.0, f"옆 {BX - HW:.1f} mm, 앞뒤 {(BZ - SLOT) / 2:.1f} mm"),
        ("지지대 없이 뽑힘: 벽 톱니 아랫면", math.degrees(math.atan(PT / 2 / DT)) <= 45.01, f"{math.degrees(math.atan(PT / 2 / DT)):.0f}°"),
        ("조각·핀 두께가 구멍 두께 안", SLOT - T >= 0.4, f"구멍 {SLOT} − 조각 {T} = {SLOT - T:.1f} mm"),
        ("손잡이 축·반 부시·핀·조각·돌 입체끼리 겹치지 않음(solids, 넣은 자리·들린 자리)", ov3 < 0.5, f"가장 많이 겹친 부피 {ov3:.2f} mm³"),
        ("손잡이 축(4칸)이 핀 + 반 부시 둘보다 길어 손으로 잡힘", 4 * STUD - (T + 2 * 4.0) >= 12, f"양쪽으로 {(4 * STUD - T - 8) / 2:.1f} mm 씩 나옴"),
    ]
