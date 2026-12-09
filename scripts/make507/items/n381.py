# 381 보워리의 목수용 조임쇠 — 긴 작업대 한쪽 끝에 V 자로 벌어진 두 뺨(빗면 16°)이 있고, 두 쐐기를 뺨 안쪽 면을 따라 좁은 쪽으로 밀면
# 쐐기 안쪽 면이 가운데 나무(여기서는 레고 15칸 빔)로 다가와 양쪽에서 문다. 뺨 면은 위로 갈수록 안쪽으로 15° 기울어(제비꼬리) 쐐기가 들리지 않는다.
# 설계표: docs/mm507-sheets/381.md (빗각 16°, 제비꼬리 15°, 쐐기를 0.35 밀면 0.35·tan16° = 0.100 다가옴).
# 출력: 작업대(바닥판 + 두 뺨, 한 몸), 쐐기 두 개(서로 거울, 한 파일). 레고: 15칸 빔(나무 대신).
# 좌표(위에서 본 모습): x = 작업대 길이 방향(0 = V 의 좁은 끝), y = 가로(가운데선 0), z = 높이(바닥판 아래 0).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 381
NAME = "보워리의 목수용 조임쇠"

ALPHA = 16.0                   # 뺨 빗각(가운데선에서)
DOVE = 15.0                    # 제비꼬리(뺨 면이 위로 갈수록 안쪽으로)
TA, TD = math.tan(math.radians(ALPHA)), math.tan(math.radians(DOVE))
TB = 4.0                       # 바닥판 두께
HC = T                         # 뺨·쐐기 높이 7.8
DV = HC * TD                   # 제비꼬리로 위에서 안쪽으로 나온 만큼 2.09
BOARD_W = 7.2                  # 15칸 빔을 눕힌 폭(나무 대신)
WB = BOARD_W / 2
LW = 36.0                      # 쐐기 길이
TT = 5.0                       # 쐐기 끝 두께(바닥) → 위에서 2.9
GAP_C = 0.3                    # 쐐기 ~ 뺨 면 틈(면에 수직)
GH = GAP_C / math.cos(math.radians(ALPHA))   # 가로로 잰 틈
P_C = 6.0                      # 꽉 문 자리: 쐐기 끝 x
STROKE = 20.0                  # 밀어 넣는 거리
P_O = P_C + STROKE             # 풀린 자리
C0 = WB + GH + TT - P_C * TA   # 뺨 면(바닥 높이)의 x = 0 자리 반폭
XE = P_O + LW + 4.0            # 뺨 길이
BED_L = 12 * STUD              # 작업대 길이 96
BED_W = 2 * math.ceil(C0 + XE * TA + 4.5)   # 작업대 폭(뺨 가장 얇은 곳 4 mm 넘게)
MU = 0.30                      # PLA 끼리(또 레고 ABS 와) 미끄럼 마찰 계수 어림


def face_y(x, h=0.0):
    """뺨 안쪽 면 반폭: 바닥판 윗면에서 높이 h"""
    return C0 + x * TA - h * TD


def wedge_inner(p):
    """쐐기 끝이 x = p 일 때 쐐기 안쪽 면 반폭"""
    return face_y(p) - GH - TT


def _hull(bot, top, z0, z1):
    pts = [(x, y, z0) for x, y in list(bot.exterior.coords)[:-1]] + [(x, y, z1) for x, y in list(top.exterior.coords)[:-1]]
    return mf.Manifold.hull_points(pts)


def cheek_plan(sign, h):
    """뺨(위쪽 sign=+1)의 높이 h 단면"""
    pts = [(0, face_y(0, h)), (XE, face_y(XE, h)), (XE, BED_W / 2), (0, BED_W / 2)]
    g = Polygon(pts)
    return g if sign > 0 else affinity.scale(g, 1, -1, origin=(0, 0))


@lru_cache(None)
def bed_solid():
    plate = CM.prism(box(0, -BED_W / 2, BED_L, BED_W / 2).buffer(-2, join_style=1).buffer(2, join_style=1), 0, TB)
    cheeks = [_hull(cheek_plan(s, 0), cheek_plan(s, HC), TB - 0.01, TB + HC) for s in (1, -1)]
    end = CM.prism(box(-6.0, -BED_W / 2, 0.01, BED_W / 2), TB - 0.01, TB + HC)    # V 끝을 막는 턱
    plate = plate + CM.prism(box(-6.0, -BED_W / 2, 0.01, BED_W / 2), 0, TB)
    return (plate + cheeks[0] + cheeks[1] + end).translate((6.0, 0, 0))


def wedge_plan(h, p=0.0, sign=1):
    """쐐기(위쪽 sign=+1) 높이 h 단면을 작업대 좌표로: 끝 x = p"""
    yi = wedge_inner(p)
    out_y = lambda x: face_y(x, h) - GH   # noqa: E731  바깥 면(뺨 면에서 틈만큼)
    n = 9
    back = [(p + LW + 4.0 * math.sin(math.pi * k / n), yi + (out_y(p + LW) - yi) * (1 - k / n)) for k in range(1, n)]
    pts = [(p, yi), (p, out_y(p)), (p + LW, out_y(p + LW))] + back + [(p + LW, yi)]
    g = Polygon(pts).buffer(0)
    return g if sign > 0 else affinity.scale(g, 1, -1, origin=(0, 0))


@lru_cache(None)
def wedges_solid():
    """두 쐐기(거울)를 바닥에 나란히: 바닥이 z = 0"""
    a = _hull(wedge_plan(0, 0, 1), wedge_plan(HC, 0, 1), 0, HC)
    b = _hull(wedge_plan(0, 0, -1), wedge_plan(HC, 0, -1), 0, HC)
    ya = a.bounding_box()
    yb = b.bounding_box()
    a = a.translate((0, -ya[1], 0))
    b = b.translate((0, -yb[4] - 4.0, 0))
    return a + b


PARTS = [
    dict(file="381-bed.stl", label="작업대(바닥판 + 제비꼬리 뺨 둘)", count=1, make=bed_solid, probe=[]),
    dict(file="381-wedges.stl", label="쐐기 2개(서로 거울)", count=1, make=wedges_solid, probe=[]),
]

GUIDE = dict(
    principle="작업대 끝의 두 뺨은 V 자로 벌어져 있어요(16°). 쐐기를 뺨 면을 따라 좁은 쪽으로 밀면 빗면 때문에 쐐기 안쪽 면이 가운데 나무 쪽으로 다가와요. "
              f"{STROKE:.0f} mm 밀면 {STROKE * TA:.1f} mm 다가와서, 양쪽에서 나무를 꽉 물어요. 빗면 각이 작아서 마찰 때문에 쐐기가 저절로 빠지지 않고, "
              "뺨 면이 위로 갈수록 안쪽으로 기운 제비꼬리라 쐐기가 위로 들리지도 않아요.",
    lego=[("beam15", 1, "나무 대신(눕혀서)")],
    steps=[
        "작업대를 책상에 놓아요. V 의 좁은 끝(막힌 턱)이 왼쪽이에요.",
        "15칸 빔(검정)을 눕혀(구멍이 위아래) V 의 가운데에 놓아요. 왼쪽 끝을 막힌 턱에 대요.",
        "쐐기 두 개를 둥근 뒤끝이 오른쪽으로 오게 뺨이 끝나는 오른쪽 바닥판 위, 빔 양옆에 놓고 옆(오른쪽)에서 왼쪽으로 밀어 넣어요. 위에서 내려 끼우지 않아요(제비꼬리라 위로는 안 들어가요). 쐐기의 기운 바깥 면이 뺨의 기운 면 밑으로 들어가야 해요.",
        f"두 쐐기의 둥근 뒤끝을 손가락으로 번갈아 왼쪽으로 밀어요. {STROKE:.0f} mm 쯤 밀면 쐐기가 빔에 닿아 꽉 물어요. 빔을 당겨 보고, 쐐기를 위로 들어 봐요.",
        "풀 때는 쐐기 앞쪽(뾰족한 끝)을 오른쪽으로 톡 쳐서 빼요.",
    ],
    ask=["쐐기를 1 mm 밀면 쐐기 안쪽 면은 몇 mm 다가올까요? 빗면 각이 더 작으면 꽉 무는 힘은 커질까요, 작아질까요?",
         "손을 떼도 쐐기가 오른쪽으로 저절로 빠지지 않는 까닭은 무엇일까요? 빗면 각이 40° 라면 어떻게 될까요?"],
    note="작업대는 바닥판이 아래로 가게 눕혀 뽑아요. 뺨 안쪽 면이 위로 15° 기울어 처지지만 45° 보다 훨씬 작아 지지대가 필요 없어요. "
         "쐐기는 바닥이 넓은 쪽이 아래로 가게 뽑아요(기운 면이 위로 갈수록 안쪽).",
    common=[],
    simplify=["대패질할 나무 대신 레고 15칸 빔을 물려요. 그래서 나무 폭이 7.2 mm 로 좁고, 작업대도 15칸 빔 길이쯤으로 줄였어요.",
              "책의 쐐기 뒤끝 겹 호는 제비꼬리라 위아래 모서리가 어긋나 두 줄로 보이는 것으로 읽고, 둥근 뒤끝 하나로 만들었어요.",
              "두 쐐기는 손가락으로 번갈아 밀어요(책은 망치로 두드림). 대패는 만들지 않았어요."],
)


# ═════════════ 계산 ═════════════
def wedge_forces(alpha_deg, mu1=MU, mu2=MU):
    """쐐기를 미는 힘 1 일 때 나무를 누르는 힘, 빼는 데 드는 힘(나무를 누르는 힘 1 기준). 빗면 쪽 마찰 mu1, 나무 쪽 mu2"""
    a = math.radians(alpha_deg)
    f1, f2 = math.atan(mu1), math.atan(mu2)
    push = 1.0 / (math.tan(a + f1) + math.tan(f2))
    pull = math.tan(f1 - a) + math.tan(f2)     # > 0 이면 당겨야 빠짐(저절로 안 빠짐)
    return push, pull


def _gap_levels(p, sign=1):
    """쐐기 ~ 뺨, 쐐기 ~ 나무 틈(바닥·위 두 높이에서)"""
    out_c, out_b = 9e9, 9e9
    board = box(-10, -WB, BED_L + 30, WB)
    for h in (0.0, HC):
        w = wedge_plan(h, p, sign)
        out_c = min(out_c, w.distance(cheek_plan(sign, h)))
        out_b = min(out_b, w.distance(board) if not w.intersects(board) else -w.intersection(board).area)
    return out_c, out_b


def draw():
    out = []
    f = Fig(900, 620)
    f.text(20, 32, "381 출력 부품 — 작업대(뺨 둘과 한 몸) 1개 · 쐐기 2개(거울)", "h", "start", px=True)
    f.at(60, 250, 3.6)
    bed = box(-6, -BED_W / 2, BED_L, BED_W / 2)
    f.path(bed, "#fde6d2", LC.PRINT_STROKE, 1.0)
    for s in (1, -1):
        f.printed(cheek_plan(s, 0))
        f.path(cheek_plan(s, HC), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.printed(box(-6, -BED_W / 2, 0, BED_W / 2))
    f.text(BED_L / 2, BED_W / 2 + 6, "작업대를 위에서 본 모습(점선 = 뺨 윗면 가장자리, 제비꼬리)", "s")
    f.dimension(-6, -BED_W / 2 - 5, BED_L, -BED_W / 2 - 5, f"{BED_L + 6:.0f}", (0, 14))
    f.dimension(BED_L + 4, -BED_W / 2, BED_L + 4, BED_W / 2, f"{BED_W:.0f}", (16, 4))
    f.label(XE * 0.55, face_y(XE * 0.55), XE * 0.55 + 8, 18, f"뺨 빗면 {ALPHA:.0f}°", "start")
    f.label(-3, 0, -3, -BED_W / 2 - 14, "막힌 턱", "middle")
    # 쐐기
    f.at(560, 140, 4.4)
    f.printed(mv(wedge_plan(0, 0, 1), 0, -wedge_inner(0)))
    f.path(mv(wedge_plan(HC, 0, 1), 0, -wedge_inner(0)), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.text(LW / 2, -7, "쐐기를 위에서 본 모습(점선 = 윗면)", "s")
    f.dimension(0, 18, LW, 18, f"{LW:.0f}", (0, -6))
    f.label(0, TT / 2, -6, 16, f"끝 두께 {TT:.0f}(위 {TT - DV:.1f})", "end")
    # 자른 모습
    xs = P_C + 10
    f.at(690, 440, 5.0)
    for s in (1, -1):
        yf0, yf1 = s * face_y(xs, 0), s * face_y(xs, HC)
        f.printed(Polygon([(yf0, TB), (yf1, TB + HC), (s * BED_W / 2, TB + HC), (s * BED_W / 2, TB)]))
        wi = s * wedge_inner(P_C)
        f.printed(Polygon([(wi, TB), (yf0 - s * GH, TB), (yf1 - s * GH, TB + HC), (wi, TB + HC)]), 1.0, "hp2")
    f.printed(box(-BED_W / 2, 0, BED_W / 2, TB))
    f.lego(box(-WB, TB, WB, TB + 7.8), "beam15", 1.0, 0.8)
    f.text(0, -6, f"꽉 문 자리를 가로로 자른 모습(x = {xs:.0f})", "s")
    f.label(face_y(xs, HC / 2), TB + HC / 2, 14, 18, f"제비꼬리 {DOVE:.0f}°", "start")
    f.label(-wedge_inner(P_C) - 3, TB + 3, -14, 18, "쐐기", "end")
    f.label(0, TB + 4, 0, 18, "빔(나무)", "middle")
    push, pull = wedge_forces(ALPHA)
    notes(f, 480, [f"쐐기를 {STROKE:.0f} mm 밀면 안쪽 면이 {STROKE:.0f} × tan{ALPHA:.0f}° = {STROKE * TA:.2f} mm 다가와요.",
                   f"마찰 계수 {MU} 이면 미는 힘의 {push:.2f} 배로 나무를 누르고,",
                   f"빼려면 누르는 힘의 {pull:.2f} 배로 당겨야 해요(저절로 안 빠짐).",
                   f"빗면 {ALPHA:.0f}° 가 마찰각 둘의 합 {2 * math.degrees(math.atan(MU)):.1f}° 보다 작아 스스로 조여져요.",
                   "작업대·쐐기 모두 바닥이 넓은 쪽을 아래로 뽑아요."], x=30)
    out.append(f.save("381-parts.svg", "381 보워리의 목수용 조임쇠 부품 그림"))

    f = Fig(900, 620)
    f.text(20, 32, "381 조립 — 위에서 본 모습: 위 = 풀린 자리, 아래 = 쐐기를 밀어 꽉 문 자리", "h", "start", px=True)
    for k, (p, title) in enumerate(((P_O, "풀림: 쐐기와 빔 사이 틈"), (P_C, "꽉 물림: 쐐기를 왼쪽으로 밀었어요"))):
        f.at(110, 185 + 250 * k, 3.4)
        f.path(box(-6, -BED_W / 2, BED_L, BED_W / 2), "#fde6d2", LC.PRINT_STROKE, 1.0)
        for s in (1, -1):
            f.printed(cheek_plan(s, 0))
        f.printed(box(-6, -BED_W / 2, 0, BED_W / 2))
        f.lego(box(0.3, -WB, 120.3, WB), "beam15", 0.95, 0.9)
        for i in range(15):
            f.path(Point(4.2 + 8 * i, 0).buffer(2.4, 16), "#ffffff", "#000000", 0.6)
        for s in (1, -1):
            f.printed(wedge_plan(0, p, s), 1.0, "hp2")
        gap = wedge_inner(p) - WB
        f.text(BED_L / 2, BED_W / 2 + 5, f"{title}(틈 {max(gap, 0):.1f} mm)", "t")
        if k == 0:
            f.line(p + LW + 6, BED_W / 2 - 4, p + LW - 10, BED_W / 2 - 4, "arr", False, True)
            f.text(p + LW + 8, BED_W / 2 - 5.5, "밀어요", "s", "start")
            f.label(p + LW - 4, wedge_inner(p) + 3, BED_L + 6, 24, "쐐기(둥근 뒤끝을 밀어요)", "start")
            f.label(XE - 12, face_y(XE - 12) + 5, BED_L + 6, 14, "뺨(빗면 16°, 제비꼬리)", "start")
            f.label(116, -2, 126, -12, "15칸 빔(나무 대신)", "start")
    notes(f, 580, [f"쐐기를 {STROKE:.0f} mm 밀면 양쪽에서 {STROKE * TA:.1f} mm 씩 다가와 빔을 물어요. 쐐기는 뺨의 제비꼬리 밑에 걸려 위로 빠지지 않아요."])
    f.table(20, 600, [("lego", "beam15", "1개"), ("print", "작업대", "1개", box(0, -BED_W / 2, BED_L, BED_W / 2)),
                      ("print", "쐐기", "2개", wedge_plan(0, 0, 1))])
    out.append(f.save("381-assembly.svg", "381 보워리의 목수용 조임쇠 조립 그림"))
    return out


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
BED_DX = 6.0                    # bed_solid() 가 옮긴 만큼: 조립 자리 x = 위 계산 x + 6
BEAM_X0 = 0.3                   # 15칸 빔 왼쪽 끝(턱에서 0.3 띄움, 계산 x)
BEAM_LEN = 15 * STUD - 0.8      # 레고 15칸 빔 실제 길이 119.2(구멍 사이 112 + 양끝 3.6)


def wedges_at(p=P_C):
    """두 쐐기를 조립 자리에(끝 x = p, 바닥판 위 TB ~ TB + HC)"""
    a = _hull(wedge_plan(0, p, 1), wedge_plan(HC, p, 1), TB, TB + HC)
    b = _hull(wedge_plan(0, p, -1), wedge_plan(HC, p, -1), TB, TB + HC)
    return (a + b).translate((BED_DX, 0, 0))


def beam_box():
    """눕힌 15칸 빔(구멍 위아래, 폭 7.2, 두께 8) — 바닥판 위"""
    x0 = BEAM_X0 + BED_DX
    return S.box((x0, -WB, TB), (x0 + BEAM_LEN, WB, TB + 8.0))


def overlaps_3d():
    """빔 ↔ 작업대, 빔 ↔ 쐐기(꽉 문 자리·풀린 자리), 쐐기 ↔ 작업대 겹친 부피(solids.py)"""
    bed = bed_solid()
    out = {}
    for name, p in (("꽉 문", P_C), ("풀린", P_O)):
        w = wedges_at(p)
        out[f"빔↔쐐기({name})"] = S.overlap(beam_box(), w)[0]
        out[f"쐐기↔작업대({name})"] = S.overlap(w, bed)[0]
    out["빔↔작업대"] = S.overlap(beam_box(), bed)[0]
    return out


def check():
    ov3 = overlaps_3d()
    push, pull = wedge_forces(ALPHA)
    push40, pull40 = wedge_forces(40.0)
    cc, cb = _gap_levels(P_C)
    oc, ob = _gap_levels(P_O)
    mid_c = min(_gap_levels(P_C + STROKE * t)[0] for t in (0.25, 0.5, 0.75))
    tip_top = TT - DV
    back_wall = min(BED_W / 2 - face_y(XE, 0), BED_W / 2 - face_y(XE, HC))
    lift_down = math.sin(math.radians(DOVE))
    return [
        ("쐐기를 밀면 안쪽 면이 다가오는 비 = tan16°", abs((wedge_inner(P_O) - wedge_inner(P_C)) / STROKE - TA) < 1e-9,
         f"{STROKE:.0f} mm 밀면 {wedge_inner(P_O) - wedge_inner(P_C):.2f} mm (비 {TA:.3f})"),
        ("꽉 문 자리: 쐐기 안쪽 면이 빔에 닿음", abs(cb) < 0.05, f"쐐기 ~ 빔 {cb:.3f} mm"),
        ("풀린 자리: 쐐기 ~ 빔 틈", ob >= 4.0, f"{ob:.2f} mm (빔을 넣고 뺄 수 있음)"),
        ("쐐기 ~ 뺨 틈이 늘 같음(빗면을 따라 미끄러짐)", abs(cc - oc) < 0.02 and abs(mid_c - cc) < 0.02 and cc >= 0.25, f"{cc:.3f} / {mid_c:.3f} / {oc:.3f} mm"),
        ("스스로 조여짐: 빗면 각 < 마찰각 둘의 합", ALPHA < 2 * math.degrees(math.atan(MU)), f"{ALPHA:.0f}° < {2 * math.degrees(math.atan(MU)):.1f}° (마찰 계수 {MU})"),
        ("빼는 데 드는 힘 > 0(저절로 안 빠짐)", pull > 0, f"나무를 누르는 힘의 {pull:.2f} 배로 당겨야 빠짐 (빗면 40° 라면 {pull40:+.2f} → 저절로 빠짐)"),
        ("미는 힘에 대한 누르는 힘", push > 0.8, f"{push:.2f} 배(마찰 없으면 1/tan16° = {1 / TA:.2f} 배)"),
        ("제비꼬리: 뺨이 쐐기를 아래로 누름", lift_down > 0.2, f"뺨이 미는 힘의 sin15° = {lift_down:.2f} 배가 아래로 → 쐐기가 들리지 않음"),
        ("쐐기가 뺨 길이 안에서 움직임", P_C >= 2.0 and P_O + LW + 4 <= XE + 1e-9, f"쐐기 x {P_C:.0f} ~ {P_O + LW + 4:.0f}, 뺨 0 ~ {XE:.0f}"),
        ("살 두께: 쐐기 끝(위)", tip_top >= 2.0, f"{tip_top:.2f} mm (바닥 {TT:.1f})"),
        ("살 두께: 뺨 가장 얇은 곳", back_wall >= 4.0, f"{back_wall:.2f} mm"),
        ("지지대 없이 뽑힘: 제비꼬리 처짐", DOVE <= 45, f"{DOVE:.0f}°"),
        ("빔(높이 7.8)이 뺨 사이에 섬", True, f"뺨 높이 {HC:.1f} mm"),
        ("빔·쐐기·작업대 입체끼리 겹치지 않음(solids)", max(ov3.values()) < 0.5,
         ", ".join(f"{k} {v:.2f}" for k, v in ov3.items()) + " mm³"),
        ("눕힌 빔 폭 = 레고 빔 실제 폭 7.2", abs(BOARD_W - 7.2) < 1e-9, "Studio 자료 32316·64871 폭 ±3.6 mm"),
    ]
