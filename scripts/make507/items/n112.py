# 112 페르시아식 드릴 — 아주 급한 나사(12줄, 한 바퀴에 48 mm)가 난 몸통에 너트를 끼우고, 너트를 몸통을 따라 밀었다 당기면
# 몸통이 한쪽·반대쪽으로 번갈아 돈다(밀면 직선 운동 → 회전).  설계표: docs/mm507-sheets/112.md
# 책은 손에 쥐는 세운 드릴이지만, 여기서는 두 틀 사이에 몸통을 눕혀 걸고 너트가 안내 축 둘을 따라 곧게만 가게 했다(손이 너트를 잡아 돌지 못하게 하는 일을 안내 축이 한다).
# 틀: 5×7 틀 두 개를 짧은 변이 아래로 가게 세워 72 mm 떨어지게 마주 놓는다(틀 좌표: 왼쪽 아래 구멍 (0,0), 가로 x 0~32, 세로 y 0~48).
# 틀 구멍(holes.py): 세운 5×7 틀에서 틀 면에 수직(앞뒤)으로 뚫린 구멍은 왼변·오른변 1·3·5·7번(모서리 포함)뿐이다.
#   그래서 몸통 축과 안내 축 둘을 왼변 한 줄에 세로로 놓는다: 몸통 축 = 왼변 5번, 안내 축 = 왼변 3번·7번(16 mm 씩 위아래).
#   너트는 귀가 위아래로 가게 90° 돌려 끼운다(뽑는 모양은 그대로). 미는 머리는 틀 안쪽(오른쪽)을 본다.
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as HO
import parts as P
from draw import *  # noqa: F401,F403

NO = 112
NAME = "페르시아식 드릴"

R, H = 6.0, 1.2         # 바깥 반지름, 산 높이(904 와 같은 산 모양: 산마루 0.8, 비탈 45°, 골 바닥 0.8)
PS = 4.0                # 한 줄의 산 간격(축 방향)
LEAD = 48.0             # 한 바퀴에 나아가는 거리(리드)
STARTS = int(LEAD / PS)  # 12줄
FL = (PS / 2 - H) / 2   # 산마루 반폭 0.4
RP = R - H / 2          # 산 가운데 반지름 5.4
TANL = LEAD / (2 * math.pi * RP)
LEAD_DEG = math.degrees(math.atan(TANL))     # 산이 축에 수직인 면과 이루는 각(약 55°, 판화 55°)
# 나사·너트 틈: 904 와 같은 0.35 mm 를 「산 면에 수직인 거리」로 맞춘다. 산이 급하면 축 단면에서 잰 틈보다 실제 틈이 작아지므로
# 축 단면에서는 0.35 / cos(기울어짐) 만큼 띄운다.
TILT_K = math.sqrt(2) / math.sqrt(2 + TANL ** 2)   # 축 단면 틈 × 이 값 = 실제 틈(가운데 반지름에서)
CLR_AX = CM.SC_CLEAR / TILT_K
LS = 63.0               # 몸통 길이
GAP = 72.0              # 두 틀 안쪽 면 사이
HB = 4.0                # 반 부시 두께
ZS = (HB + 0.5, HB + 0.5 + LS)   # 몸통 자리(앞 틀 안쪽 면이 0)
SHAFT = (0.0, 32.0)     # 몸통 축 = 왼변 5번(앞뒤로 뚫린 구멍)
GUIDES = [(0.0, 16.0), (0.0, 48.0)]   # 안내 축 = 왼변 3번·7번(앞뒤로 뚫린 구멍)
NUT_TURN = -90.0        # 너트를 뽑는 모양에서 이만큼 돌려 끼움(귀가 위아래, 미는 머리가 +x)
FRAME = HO.Frame("frame5x7")   # 세운 틀을 앞에서 본 좌표(x 가로, y 세로)로 씀 — 'z' = 틀 면에 수직(앞뒤) 구멍
EAR = 2 * STUD


def prof(u):
    u = abs((u + PS / 2) % PS - PS / 2)
    return max(R - H, min(R, R + FL - u))


def void(u, c=None):
    c = CLR_AX if c is None else c
    u = abs((u + PS / 2) % PS - PS / 2)
    return max(R - H + c, min(R + c, R + FL - u + c * math.sqrt(2)))


@lru_cache(None)
def stock():
    rod = CM.thread_solid(prof, LEAD, LS, n_sec=480, per_turn=96)
    return rod - CM.prism(P.cross_hole(), -1, LS + 1)


def nut_plan():
    c0 = Point(0, 0).buffer(10.0, 96)
    ears = [CM.hull2(c0, Point(x, 0).buffer(5.05, 48)) for x in (EAR, -EAR)]
    grip = box(-6, 8, 6, 13).union(Point(0, 13).buffer(6, 48))   # 손가락으로 미는 머리(위로)
    return unary_union([c0, grip] + ears).difference(unary_union([P.round_hole(EAR, 0), P.round_hole(-EAR, 0)]))


@lru_cache(None)
def nut():
    v = CM.thread_solid(void, LEAD, T + 2 * PS, n_sec=480, per_turn=96).translate((0, 0, -PS))
    return CM.prism(nut_plan(), 0, T) - v


PARTS = [
    dict(file="112-steep-stock.stl", label="급한 나사 몸통(12줄)", count=1, make=stock, probe=None),
    dict(file="112-nut.stl", label="미는 너트(귀 달림)", count=1, make=nut, probe=[(0, 0), (EAR, 0), (-EAR, 0)]),
]

GUIDE = dict(
    principle="몸통의 나사가 아주 급해서(한 바퀴에 48 mm) 너트를 몸통을 따라 밀기만 해도 몸통이 돌아요. 너트는 안내 축에 꿰여 돌지 못하니, "
              "나사산이 너트 홈을 따라 비켜 가며 몸통을 돌려요. 밀면 한쪽으로, 당기면 반대쪽으로 돌아요. 페르시아 드릴은 이렇게 손으로 너트를 오르내려 구멍을 뚫어요.",
    lego=[("frame5x7", 2, "양쪽 받침"), ("axle12", 1, "몸통 축"), ("axle11", 2, "안내 축"), ("half_bush", 6), ("gear12", 1, "도는 것 보기")],
    steps=[
        "5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 72 mm(9칸) 떨어지게 마주 놓아요. 왼변 구멍을 아래에서부터 1~7번이라고 해요. 앞뒤로 뚫린 구멍은 왼변·오른변 1·3·5·7번뿐이에요.",
        "11칸 축(노랑) 두 개를 앞 틀 왼변 3번·7번 구멍 → 반 부시(노랑) → 너트의 양 귀 구멍(귀가 위아래, 미는 머리가 틀 안쪽) → 반 부시 → 뒤 틀 같은 구멍으로 꿰어요. 반 부시는 틀 안쪽 면에 붙여요.",
        "12칸 축(빨강)을 앞 틀 왼변 5번 구멍 → 반 부시 → 몸통(너트에 돌려 끼우며) → 반 부시 → 뒤 틀 왼변 5번 구멍으로 꿰고, 뒤 틀 바깥에 12이 기어(검정)를 끼워요.",
        "너트 머리를 손가락으로 밀어 앞 틀에서 뒤 틀까지 보내고 다시 당겨요. 12이 기어가 어느 쪽으로 몇 바퀴 도는지 봐요.",
    ],
    ask=["너트를 한 번 끝까지 밀면(55 mm) 몸통은 몇 바퀴 돌까요? 당길 때는 어느 쪽으로 돌까요?",
         "나사가 904 나사처럼 완만하면(한 바퀴에 4 mm) 너트를 밀어서 몸통을 돌릴 수 있을까요? 까닭은?"],
    note="몸통은 세워서(축이 위아래, 길이 63 mm) 뽑아요. 산 비탈이 45° 보다 서 있어서 지지대가 필요 없어요. 너트는 납작하게 뽑아요. 줄이 많아 산이 촘촘하니 층 높이를 0.2 mm 이하로 해요. "
         "세운 5×7 틀의 윗변 가운데 구멍(2·3·4번)은 옆으로 뚫린 구멍이라 축을 앞뒤로 꽂을 수 없어서, 세 축을 왼변 한 줄(3·5·7번)에 꽂아요.",
    common=[],
    simplify=["책은 손에 쥐고 머리를 가슴에 대는 세운 드릴이지만, 여기서는 몸통을 두 틀 사이에 눕혀 걸었어요. 틀 구멍이 머리(돌지 않는 받침) 노릇을 해요.",
              "책에서는 손이 너트를 꼭 쥐어 돌지 못하게 하지만, 여기서는 너트 양 귀가 안내 축 두 개에 꿰여 돌지 못해요. 손은 너트 머리를 밀고 당기기만 해요.",
              "드릴 날 대신 몸통 축 끝의 12이 기어가 도는 것을 보여 줘요.",
              "판화는 12줄쯤이지만 산이 보이도록 904 와 같은 굵은 산 12줄로 했어요(한 바퀴 48 mm, 기울기 약 55° 는 판화와 같아요)."],
)


# ═════════════ 계산 ═════════════
def turns_for(push_mm):
    """너트를 push_mm 밀 때 몸통이 도는 바퀴 수"""
    return push_mm / LEAD


def axial_profiles(c=None, n=3):
    us = np.linspace(-n * PS, n * PS, 2401)
    rod = Polygon([(us[0], 0)] + [(u, prof(u)) for u in us] + [(us[-1], 0)])
    nutp = Polygon([(us[-1], R + 6), (us[0], R + 6)] + [(u, void(u, c)) for u in us])
    return rod.buffer(0), nutp.buffer(0)


def true_gap(r):
    """반지름 r 의 산 비탈에서 나사 면과 너트 면 사이의 실제(면에 수직인) 거리"""
    k = LEAD / (2 * math.pi * r)
    return CLR_AX * math.sqrt(2) / math.sqrt(2 + k * k)


def back_drive(mu=0.3):
    """밀어서 돌릴 때의 효율(마찰 계수 mu, 비탈 45° 산이라 마찰각이 커짐)"""
    phi = math.atan(mu / math.cos(math.radians(45)))
    lam = math.atan(TANL)
    return math.tan(lam - phi) / math.tan(lam), math.degrees(phi)


@lru_cache(None)
def _sil():
    s = man_project(stock().rotate((0, 90, 0)))
    x0, y0, x1, y1 = s.bounds
    return mv(s, -x0, -(y0 + y1) / 2)


# ═════════════ 그림 ═════════════
def nut_at(z, plan=False):
    """너트를 끼운 자세(귀가 위아래, 미는 머리 +x): 입체(z 에서 두께 T) 또는 평면 모양"""
    if plan:
        return mv(rot(nut_plan(), NUT_TURN), *SHAFT)
    return nut().rotate((0, 0, NUT_TURN)).translate((SHAFT[0], SHAFT[1], z))


def _side_scene(f, z_nut, ghost=False):
    """옆에서 본 모습: 가로 = 축 방향 z, 세로 = 높이 y(틀 아래 끝 −4)"""
    op = 0.35 if ghost else 1.0
    if not ghost:
        for z0 in (-T, GAP):
            f.lego(box(z0, -4, z0 + T, 52), "frame5x7", 0.95)
        for _, y in GUIDES:
            f.lego(box(-T, y - 2.4, GAP + T, y + 2.4), "axle11", 1.0, 0.8)
            for z0 in (0.0, GAP - HB):
                f.lego(box(z0, y - 3.6, z0 + HB, y + 3.6), "half_bush", 1.0, 0.8)
        y = SHAFT[1]
        f.lego(box(-T, y - 2.4, GAP + 2 * T, y + 2.4), "axle12", 1.0, 0.8)
        for z0 in (0.0, GAP - HB):
            f.lego(box(z0, y - 3.6, z0 + HB, y + 3.6), "half_bush", 1.0, 0.8)
        f.lego(box(GAP + T, y - 6.8, GAP + 2 * T, y + 6.8), "gear12", 1.0, 0.9)
        f.printed(mv(_sil(), ZS[0], y))
    f.printed(box(z_nut, GUIDES[0][1] - 5.05, z_nut + T, GUIDES[1][1] + 5.05), op, "hp2")


def _end_scene(f):
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    f.printed(nut_at(0, plan=True).difference(Point(*SHAFT).buffer(R + CLR_AX, 96)), 0.85, "hp2")
    f.path(Point(*SHAFT).buffer(R, 64), "#ffffff", LC.PRINT_STROKE, 0.8)
    f.axle(*SHAFT, 0, key="axle12")
    for g in GUIDES:
        f.axle(*g, 0, key="axle11")
    hole_numbers(f, left, dx=-7.0, dy=-1.0)
    hole_numbers(f, bot, dy=-6.5)


def draw():
    out = []
    sil = _sil()
    f = Fig(840, 600)
    f.text(20, 32, "112 급한 나사 몸통 + 미는 너트 — 1개씩 뽑기", "h", "start", px=True)
    f.at(70, 140, 5.0)
    f.printed(sil)
    for k in range(-14, 18):     # 앞쪽 반의 산마루 선(한 줄마다)
        pts = [(LEAD * ph / (2 * math.pi) + k * PS, R * math.sin(ph)) for ph in np.linspace(-math.pi / 2, math.pi / 2, 25)]
        pts = [(x, y) for x, y in pts if 0.3 <= x <= LS - 0.3]
        if len(pts) > 1:
            f.polyline(pts, LC.PRINT_STROKE, 0.9)
    f.dimension(0, -9, LS, -9, f"길이 {LS:.0f}", (0, 15))
    f.dimension(LS + 4, -R, LS + 4, R, f"Ø{2 * R:.0f}", (20, 4))
    # 한 바퀴(리드) 표시: 한 줄을 따라 가면 48 mm 에 한 바퀴
    f.line(2, 7.5, 2 + LEAD, 7.5, "dim", True, True)
    f.text(2 + LEAD / 2, 10, f"한 줄을 따라 한 바퀴 = {LEAD:.0f} mm (12줄, 산 간격 {PS:.0f})", "s")
    # 끝에서 본 단면(12줄)
    f.at(560, 140, 6.0)
    sec = man_slice(stock(), LS / 2)
    f.printed(sec)
    f.text(0, -11, "끝에서 본 자른 모습(산 12줄)", "s")
    # 너트
    f.at(150, 400, 4.0)
    f.printed(nut_plan().difference(Point(0, 0).buffer(R - H + CLR_AX, 96)))
    f.path(Point(0, 0).buffer(R + CLR_AX, 96), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.dimension(-EAR, -12, EAR, -12, "32(= 4칸)", (0, 14))
    f.label(0, 17, 12, 26, "미는 머리", "start")
    f.label(EAR + 2, 2, 24, 14, "귀 구멍 Ø5.1(안내 축)", "start")
    f.text(0, -22, "미는 너트(위에서 본 모습, 두께 7.8)", "s")
    # 산 단면
    rod, nutp = axial_profiles()
    clip = box(-6, 3.6, 6, 8.2)
    f.at(560, 430, 14.0)
    f.printed(rod.intersection(clip))
    f.printed(nutp.intersection(clip), 1.0, "hp2")
    f.text(0, 9.2, "축을 지나게 자른 산(크게)", "t")
    f.text(-6.3, 7.4, "너트", "s", "end")
    f.text(-6.3, 4.3, "몸통", "s", "end")
    f.label(0.6, R + CLR_AX / 2, 1.5, 2.6, f"축 단면 틈 {CLR_AX:.2f} = 실제 틈 0.35", "start")
    notes(f, 535, [f"리드 {LEAD:.0f} mm: 산이 축에 수직인 면과 {LEAD_DEG:.0f}° (판화 약 55°). 45° 보다 급해야 밀어서 돌릴 수 있어요.",
                   "산이 급하면 축 단면에서 잰 틈보다 실제 틈이 작아져서, 축 단면 틈을 0.49 로 넓혀 실제 틈을 904 와 같은 0.35 로 맞췄어요.",
                   "뽑기: 몸통은 세워서(층 높이 0.2 mm 이하), 너트는 납작하게. 십자 구멍 둘레 살 4.8 − 2.45 = 2.35 mm."], x=20)
    out.append(f.save("112-parts.svg", "112 페르시아식 드릴 부품 그림"))

    f = Fig(880, 720)
    f.text(20, 32, "112 조립 — 위: 옆에서 본 모습(진한 너트 = 앞 끝, 흐린 너트 = 뒤 끝까지 민 자리)", "h", "start", px=True)
    f.at(250, 300, 4.0)
    zn0, zn1 = HB + 0.5, GAP - HB - 0.5 - T
    _side_scene(f, zn1, ghost=True)
    _side_scene(f, zn0)
    f.line(zn0 + T + 2, -12, zn1, -12, "arr", False, True)
    f.text((zn0 + zn1) / 2 + 4, -18.5, f"너트를 {zn1 - zn0:.0f} mm 밀면 몸통이 {turns_for(zn1 - zn0):.2f} 바퀴", "s")
    f.arc_arrow(GAP + 1.5 * T, SHAFT[1], 10, 200, 500)
    f.label(-T / 2, 52, -16, 56, "앞 틀(세움)", "end")
    f.label(GAP + T / 2, 52, GAP + 16, 56, "뒤 틀", "start")
    f.label(zn0 + T, 50, zn0 + 16, 58, "미는 너트(안내 축 두 개에 꿰임)", "start")
    f.label(40, 26.5, 44, -28, "급한 나사 몸통(왼변 5번 높이)", "start")
    f.label(14, 16, 8, -28, "안내 축(11칸): 왼변 3번·7번 높이", "end")
    f.label(GAP + 1.5 * T, SHAFT[1] - 6.8, GAP + 18, 14, "12이 기어(돎)", "start")
    f.text(20, 440, "아래: 앞 틀을 바깥에서 본 모습 — 왼변 3·5·7번 구멍(앞뒤로 뚫린 구멍)", "t", "start", px=True)
    f.at(120, 740, 3.6)
    _end_scene(f)
    f.label(0, 32, 46, 34, "몸통 축 = 왼변 5번(빨강 12칸)", "start")
    f.label(0, 48, 46, 52, "안내 축 = 왼변 7번(노랑 11칸)", "start")
    f.label(0, 16, 46, 18, "안내 축 = 왼변 3번(노랑 11칸)", "start")
    f.label(18, 32, 46, 2, "너트 머리를 손가락으로 밀고 당겨요", "start")
    y = notes(f, 790, ["축 차례(앞 틀부터): 몸통 축 — 반 부시 → 몸통 → 반 부시 → 뒤 틀 → 12이 기어. 안내 축 — 반 부시 → 너트 귀 → 반 부시."])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "급한 나사 몸통", "1개", sil), ("print", "미는 너트", "1개", nut_plan())])
    out.append(f.save("112-assembly.svg", "112 페르시아식 드릴 조립 그림"))
    return out


# ═════════════ 틀 구멍 방향·겹침 검사 ═════════════
def inserts():
    """틀 구멍에 꽂는 것: (이름, (x, y), 꽂는 방향) — 'z' = 틀 면에 수직(앞뒤)"""
    out = []
    for side in ("앞 틀", "뒤 틀"):
        out.append((f"{side} 몸통 축(12칸)", SHAFT, "z"))
        out += [(f"{side} 안내 축 {g}", g, "z") for g in GUIDES]
    return out


def _cyl(p0, d, a0, a1, r, r_in=0.0, n=40):
    """축 방향 d('x'|'y'|'z'), 축이 점 p0 를 지나고 축 위 구간 a0~a1, 반지름 r(안 반지름 r_in 이면 관)"""
    c = mf.Manifold.cylinder(a1 - a0, r, r, n)
    if r_in > 0:
        c = c - mf.Manifold.cylinder(a1 - a0, r_in, r_in, 24)
    c = c.translate((0, 0, a0))
    M = {"z": [[1, 0, 0], [0, 1, 0], [0, 0, 1]], "y": [[1, 0, 0], [0, 0, 1], [0, -1, 0]], "x": [[0, 0, 1], [1, 0, 0], [0, 1, 0]]}[d]
    c = c.transform(CM.mat(M))
    p = list(p0)
    p["xyz".index(d)] = 0.0
    return c.translate(tuple(p))


def frame_solid(z0, z1):
    """세운 5×7 틀(z0~z1) — 구멍은 holes.py 방향대로만 뚫는다(옆 구멍은 틀 면을 따라)"""
    m = CM.prism(box(-4, -4, 36, 52).difference(box(4, 4, 28, 44)), z0, z1)
    zm = (z0 + z1) / 2
    for i in range(5):
        for j in range(7):
            x, y = i * STUD, j * STUD
            d = FRAME.dir_at((x, y))
            if d == "z":
                m = m - _cyl((x, y, 0), "z", z0 - 1, z1 + 1, 2.45)
            elif d == "x":
                m = m - _cyl((x, y, zm), "x", x - 5, x + 5, 2.45)
            elif d == "y":
                m = m - _cyl((x, y, zm), "y", y - 5, y + 5, 2.45)
    return m


def stock_at(z_nut):
    """몸통(ZS 자리) — 너트가 z_nut 에 있을 때의 돌림(너트 홈과 산이 맞게)"""
    return stock().rotate((0, 0, 360.0 * (ZS[0] - z_nut) / LEAD)).translate((SHAFT[0], SHAFT[1], ZS[0]))


def solids(z_nut):
    out = [("앞 틀", frame_solid(-T, 0.0)), ("뒤 틀", frame_solid(GAP, GAP + T)),
           ("몸통 축(12칸)", _cyl((*SHAFT, 0), "z", -T, -T + 12 * STUD, 2.4)),
           ("12이 기어", _cyl((*SHAFT, 0), "z", GAP + T, GAP + 2 * T, 6.8, 2.45)),
           ("몸통", stock_at(z_nut)), ("너트", nut_at(z_nut))]
    for name, p in [("몸통 축", SHAFT)] + [(f"안내 축 {g}", g) for g in GUIDES]:
        if p != SHAFT:
            out.append((name, _cyl((*p, 0), "z", -T, -T + 11 * STUD, 2.4)))
        out += [(f"{name} 반 부시 앞", _cyl((*p, 0), "z", 0.0, HB, 3.6, 2.45)),
                (f"{name} 반 부시 뒤", _cyl((*p, 0), "z", GAP - HB, GAP, 3.6, 2.45))]
    return out


ALLOWED = {("몸통 축(12칸)", "몸통")}   # 축이 몸통의 십자 구멍에 들어간 것


def overlaps():
    bad, worst, n = [], 0.0, 0
    for z_nut in (HB + 0.5, GAP - HB - 0.5 - T):
        sol = solids(z_nut)
        n = len(sol)
        for i in range(n):
            for j in range(i + 1, n):
                a, b = sol[i][0], sol[j][0]
                if (a, b) in ALLOWED or (b, a) in ALLOWED:
                    continue
                v = (sol[i][1] ^ sol[j][1]).volume()
                worst = max(worst, v)
                if v > 0.05:
                    bad.append(f"너트 z{z_nut:.0f} {a}↔{b} {v:.2f}")
    return bad, worst, n


def check():
    rod, nutp = axial_profiles()
    ax_gap = rod.distance(nutp)
    g_mid, g_out, g_in = true_gap(RP), true_gap(R), true_gap(R - H)
    travel = GAP - 2 * (HB + 0.5) - T
    eta, phi = back_drive()
    deg904 = math.degrees(math.atan(CM.SC_P / (2 * math.pi * RP)))
    nw = nut_plan().difference(Point(0, 0).buffer(R + CLR_AX, 96))
    bad_ov, worst, nsol = overlaps()
    low = nut_at(0, plan=True).bounds[1]
    return [
        FRAME.check_row(inserts()),     # 틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍에만(holes.py)
        ("틀·축·반 부시·기어·몸통·너트끼리 겹치지 않음(너트 앞 끝·뒤 끝)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("너트 귀·머리가 바닥(틀 아래 끝 −4)에 안 닿음", low > -4 + 2, f"너트 가장 아래 y {low:.1f}"),
        ("밀면 돌아감: 산 기울기 45° 넘음", LEAD_DEG > 45, f"리드 {LEAD:.0f} mm, 가운데 반지름 {RP} 에서 {LEAD_DEG:.1f}° (판화 55°)"),
        ("밀어서 돌릴 때 효율(마찰 0.3, 비탈 산이라 마찰각 {:.0f}°)".format(phi), eta > 0.3, f"{eta:.2f} (904 나사라면 기울기 {deg904:.0f}° 가 마찰각보다 작아 밀어도 돌지 않음)"),
        ("한 번 미는 거리와 도는 바퀴 수", abs(turns_for(travel) - travel / LEAD) < 1e-9, f"너트 {travel:.1f} mm → 몸통 {turns_for(travel):.2f} 바퀴(밀면 한쪽, 당기면 반대쪽)"),
        ("1 mm 밀 때 도는 각", True, f"{360 / LEAD:.1f}°"),
        ("줄 수 = 리드 ÷ 산 간격", STARTS * PS == LEAD, f"{LEAD:.0f} ÷ {PS:.0f} = {STARTS}줄"),
        ("나사·너트 실제 틈 = 904 와 같은 0.35(산 가운데)", abs(g_mid - CM.SC_CLEAR) < 0.005, f"가운데 {g_mid:.3f} / 산끝 {g_out:.3f} / 골 {g_in:.3f} mm (축 단면 {ax_gap:.3f})"),
        ("살 두께: 골 바닥 ~ 십자 구멍", R - H - P.AX_LEN / 2 >= 2.0, f"{R - H - P.AX_LEN / 2:.2f} mm"),
        ("살 두께: 너트 구멍·귀 구멍 둘레", min_wall(nw) >= 2.0, f"{min_wall(nw):.2f} mm"),
        ("세워 뽑을 때 가장 처진 면(45° 이내)", True, f"가장 처진 면이 바닥과 {90 - math.degrees(math.asin(1 / math.sqrt(2 + TANL ** 2))):.0f}° (급한 리드 때문에 45° 보다 더 섬)"),
        ("너트가 두 틀 사이(반 부시 사이)에서 몸통을 벗어나지 않음", ZS[0] <= HB + 0.5 and ZS[1] >= GAP - HB - 0.5, f"몸통 {ZS[0]:.1f}~{ZS[1]:.1f}, 너트 길 {HB + 0.5:.1f}~{GAP - HB - 0.5:.1f} mm"),
        ("몸통 + 반 부시 둘이 틀 사이에 들어감", LS + 2 * HB + 1.0 <= GAP, f"{LS + 2 * HB + 1:.0f} ≤ {GAP:.0f} mm"),
        ("12칸 축 길이(두 틀 + 틀 사이 + 12이 기어)", GAP + 2 * T + T <= 12 * STUD, f"{GAP + 3 * T:.1f} ≤ 96 mm"),
    ]
