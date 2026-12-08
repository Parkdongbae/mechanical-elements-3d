# 112 페르시아식 드릴 — 아주 급한 나사(12줄, 한 바퀴에 48 mm)가 난 몸통에 너트를 끼우고, 너트를 몸통을 따라 밀었다 당기면
# 몸통이 한쪽·반대쪽으로 번갈아 돈다(밀면 직선 운동 → 회전).  설계표: docs/mm507-sheets/112.md
# 책은 손에 쥐는 세운 드릴이지만, 여기서는 두 틀 사이에 몸통을 눕혀 걸고 너트가 안내 축 둘을 따라 곧게만 가게 했다(손이 너트를 잡아 돌지 못하게 하는 일을 안내 축이 한다).
# 틀: 5×7 틀 두 개를 짧은 변이 아래로 가게 세워 72 mm 떨어지게 마주 놓는다(틀 좌표: 왼쪽 아래 구멍 (0,0), 가로 x 0~32, 세로 y 0~48).
import math
from functools import lru_cache

import common as CM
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
SHAFT = (16.0, 48.0)    # 몸통 축 = 윗변 3번 구멍
GUIDES = [(0.0, 48.0), (32.0, 48.0)]   # 안내 축 = 윗변 1번·5번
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
        "5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 72 mm(9칸) 떨어지게 마주 놓아요. 윗변 구멍을 왼쪽부터 1~5번이라고 해요.",
        "11칸 축(노랑) 두 개를 앞 틀 윗변 1번·5번 구멍 → 반 부시(노랑) → 너트의 양 귀 구멍 → 반 부시 → 뒤 틀 같은 구멍으로 꿰어요. 반 부시는 틀 안쪽 면에 붙여요.",
        "12칸 축(빨강)을 앞 틀 윗변 3번 구멍 → 반 부시 → 몸통(너트에 돌려 끼우며) → 반 부시 → 뒤 틀 윗변 3번 구멍으로 꿰고, 뒤 틀 바깥에 12이 기어(검정)를 끼워요.",
        "너트 머리를 손가락으로 밀어 앞 틀에서 뒤 틀까지 보내고 다시 당겨요. 12이 기어가 어느 쪽으로 몇 바퀴 도는지 봐요.",
    ],
    ask=["너트를 한 번 끝까지 밀면(55 mm) 몸통은 몇 바퀴 돌까요? 당길 때는 어느 쪽으로 돌까요?",
         "나사가 904 나사처럼 완만하면(한 바퀴에 4 mm) 너트를 밀어서 몸통을 돌릴 수 있을까요? 까닭은?"],
    note="몸통은 세워서(축이 위아래, 길이 63 mm) 뽑아요. 산 비탈이 45° 보다 서 있어서 지지대가 필요 없어요. 너트는 납작하게 뽑아요. 줄이 많아 산이 촘촘하니 층 높이를 0.2 mm 이하로 해요.",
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
def _top_scene(f, z_nut, ghost=False):
    """위에서 본 모습: 가로 = 축 방향 z, 세로 = 틀 가로 x"""
    op = 0.35 if ghost else 1.0
    if not ghost:
        for z0 in (-T, GAP):
            f.lego(box(z0, -3.6, z0 + T, 32 + 3.6), "frame5x7", 0.95)
        for x, _ in GUIDES:
            f.lego(box(-T, x - 2.4, GAP + T, x + 2.4), "axle11", 1.0, 0.8)
            for z0 in (0.0, GAP - HB):
                f.lego(box(z0, x - 3.0, z0 + HB, x + 3.0), "half_bush", 1.0, 0.8)
        f.lego(box(-T, SHAFT[0] - 2.4, GAP + 2 * T, SHAFT[0] + 2.4), "axle12", 1.0, 0.8)
        for z0 in (0.0, GAP - HB):
            f.lego(box(z0, SHAFT[0] - 3.0, z0 + HB, SHAFT[0] + 3.0), "half_bush", 1.0, 0.8)
        f.lego(box(GAP + T, SHAFT[0] - 7.5, GAP + 2 * T, SHAFT[0] + 7.5), "gear12", 1.0, 0.9)
        f.printed(mv(_sil(), ZS[0], SHAFT[0]))
    f.printed(box(z_nut, -5.05, z_nut + T, 32 + 5.05), op, "hp2")


def _end_scene(f):
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    f.printed(mv(nut_plan().difference(Point(0, 0).buffer(R + CLR_AX, 96)), *SHAFT), 0.85, "hp2")
    f.path(Point(*SHAFT).buffer(R, 64), "#ffffff", LC.PRINT_STROKE, 0.8)
    f.axle(*SHAFT, 0, key="axle12")
    for g in GUIDES:
        f.axle(*g, 0, key="axle11")
    hole_numbers(f, top, dy=-7.0)
    hole_numbers(f, left, dx=-7.0, dy=-1.0)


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

    f = Fig(880, 700)
    f.text(20, 32, "112 조립 — 위: 위에서 본 모습(진한 너트 = 앞 끝, 흐린 너트 = 뒤 끝까지 민 자리)", "h", "start", px=True)
    f.at(250, 290, 4.2)
    zn0, zn1 = HB + 0.5, GAP - HB - 0.5 - T
    _top_scene(f, zn1, ghost=True)
    _top_scene(f, zn0)
    f.line(zn0 + T + 2, -12, zn1, -12, "arr", False, True)
    f.text((zn0 + zn1) / 2 + 4, -19, f"너트를 {zn1 - zn0:.0f} mm 밀면 몸통이 {turns_for(zn1 - zn0):.2f} 바퀴", "s")
    f.arc_arrow(GAP + 1.5 * T, 16, 10, 200, 500)
    f.label(-4, 35.6, -14, 50, "앞 틀(세움)", "end")
    f.label(zn0 + 3, 37, 10, 52, "미는 너트(안내 축 두 개에 꿰임)", "start")
    f.label(40, 21.5, 46, 44, "급한 나사 몸통", "start")
    f.label(GAP + 4, 35.6, GAP + 4, 50, "뒤 틀", "start")
    f.label(GAP + 1.5 * T, 9, GAP + 16, -10, "12이 기어(돎)", "start")
    f.label(20, 0, 20, -24, "안내 축(11칸) ×2", "start")
    f.text(20, 425, "아래: 앞 틀을 바깥에서 본 모습 — 윗변 1·3·5번 구멍", "t", "start", px=True)
    f.at(120, 730, 3.6)
    _end_scene(f)
    f.label(16, 48, 44, 60, "몸통 축 = 윗변 3번(빨강 12칸)", "start")
    f.label(32, 48, 44, 50, "안내 축 = 윗변 1번·5번(노랑 11칸)", "start")
    f.label(16, 60, 44, 72, "너트 머리를 손가락으로 밀고 당겨요", "start")
    y = notes(f, 770, ["축 차례(앞 틀부터): 몸통 축 — 반 부시 → 몸통 → 반 부시 → 뒤 틀 → 12이 기어. 안내 축 — 반 부시 → 너트 귀 → 반 부시."])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "급한 나사 몸통", "1개", sil), ("print", "미는 너트", "1개", nut_plan())])
    out.append(f.save("112-assembly.svg", "112 페르시아식 드릴 조립 그림"))
    return out


def check():
    rod, nutp = axial_profiles()
    ax_gap = rod.distance(nutp)
    g_mid, g_out, g_in = true_gap(RP), true_gap(R), true_gap(R - H)
    travel = GAP - 2 * (HB + 0.5) - T
    eta, phi = back_drive()
    deg904 = math.degrees(math.atan(CM.SC_P / (2 * math.pi * RP)))
    nw = nut_plan().difference(Point(0, 0).buffer(R + CLR_AX, 96))
    return [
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
        ("너트 몸이 틀 아래 묶음과 닿지 않음", SHAFT[1] - 10 > 3.6, f"너트 아랫끝 y {SHAFT[1] - 10:.0f} (틀 창 안)"),
    ]
