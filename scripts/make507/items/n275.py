# 275 웜과 랙 — 공용 903 웜이 제자리에서 돌면, 웜 축과 나란히 놓인 랙(새로 뽑음)의 이를 나사산이 밀어 랙이 웜 축을 따라 곧게 간다.
# 웜 한 바퀴에 랙은 나사 한 칸(π = 3.14 mm). 랙은 양 팔이 안내 축(레일) 두 개에 꿰여 돌지 못하고 미끄러지기만 한다.
# 설계표: docs/mm507-sheets/275.md (책: 세로 웜 옆에 세로 랙, 랙 이가 웜 나선 기울기만큼 비스듬, 웜 한 바퀴에 나사 한 칸)
# 상자 톱니 막대(모듈 1)를 먼저 따져 봄: 피치는 π 로 903 웜과 같고, 곧은 이라 웜 나선 기울기(4.76°)만큼 어긋나 이 틈이 0.08 mm 밖에 안 남는다(계산은 check).
#   게다가 톱니 막대의 피치선 높이와 막대를 곧게 안내할 자리를 레고 구멍에 맞출 수 없어, 903 웜에 꼭 맞는 랙을 뽑는다(이 = 웜 나선을 따라 비스듬, 반쯤 너트 같은 모양).
# 새로 뽑는 부품: 랙 1개(양 팔에 안내 구멍). 웜은 공용 903.
# 틀 구멍(Studio 부품 자료 64179, holes.py): 5×7 틀에서 틀 면을 곧게 꿰뚫는 구멍은 긴 변 1·3·5·7번(모서리 포함)뿐이고,
#   짧은 변 2·3·4번은 틀 면을 따라 뚫린 옆 구멍이다. 그래서 짧은 변이 아래로 선 틀의 윗변 3번에는 웜 축을 꿸 수 없다.
#   → 틀 두 개를 「긴 변이 아래로」 세워(103 과 같음), 위쪽 긴 변(윗변) 1·3·5번에 안내 축·웜 축·안내 축을 꿴다.
#   웜과 안내 축 사이(16 mm)는 그대로라 랙 모양은 바뀌지 않고, 웜 축 높이만 48 → 36 으로 내려온다.
# 계산 좌표(면 좌표, mm): 틀을 앞에서 본 가로 x(윗변 1번 = 0), 세로 y(탁자 0), 축 방향 z(앞 틀 안쪽 면 0).
#   웜 축 = 윗변 3번 (16, 36), 안내 축 = 윗변 1·5번 (0, 36)·(32, 36).
# 조립 좌표(단계 그림·구멍·겹침 검사, 103 과 같음): x = 축 방향(= 면 z), y = 앞뒤(= 면 x), z = 위(= 면 y) → world().
# 두 틀은 세 축으로 이어져 56 mm 떨어져 서므로(앞뒤로 넓게 섬) 발이 필요 없다.
import math
from functools import lru_cache

import numpy as np

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 275
NAME = "웜과 랙"

FT = H.THICK                             # 레고 틀 두께 8
WORM = (16.0, 36.0)
GUIDES = [(0.0, 36.0), (32.0, 36.0)]
BUSH, HB = 8.0, 4.0
GAP = CM.SC_LEN + 2 * HB                 # 두 틀 안쪽 면 사이 56
FRAMES = {"앞": H.Frame("frame5x7", at=(-FT / 2, 0.0, 4.0), i="+z", j="+y"),          # 긴 변이 아래로 세움(구멍 축 x)
          "뒤": H.Frame("frame5x7", at=(GAP + FT / 2, 0.0, 4.0), i="+z", j="+y")}
FRAME = FRAMES["앞"]
WZ = (GAP - CM.WM_LEN) / 2               # 웜 앞면 20.2
GEAR_Z = (-FT - 0.2 - T, -FT - 0.2)      # 손잡이 12이 기어(면 z)
AX12 = (GEAR_Z[0], GEAR_Z[0] + 12 * STUD)     # 12칸 축
# 웜 축 위 차례(면 z): (키, z0, z1)
STACK = [("gear12", *GEAR_Z), ("half_bush", 0.0, HB), ("bush", HB, HB + BUSH), ("bush", HB + BUSH, HB + 2 * BUSH),
         ("bush", GAP - HB - 2 * BUSH, GAP - HB - BUSH), ("bush", GAP - HB - BUSH, GAP - HB), ("half_bush", GAP - HB, GAP),
         ("half_bush", GAP + FT, GAP + FT + HB)]
HB_GUIDE = [(-FT - HB, -FT), (GAP + FT, GAP + FT + HB)]      # 안내 축마다 반 부시 둘(틀 바깥)
AX11 = (-FT - HB - 4.0, -FT - HB - 4.0 + 11 * STUD)          # 11칸 축 −16 ~ 72


def world(p):
    """면 좌표 (x 가로, y 위, z 축 방향) → 조립 좌표 (x 축 방향, y 앞뒤, z 위)"""
    return (p[2], p[0], p[1])


RW = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]   # 같은 바꿈의 돌림 행렬(거울 아님)
RL = 32.0                                # 랙 길이
TRAVEL = GAP - RL                        # 랙이 갈 수 있는 길 24
TOP = WORM[1] - (CM.WM_RP - CM.WM_M)     # 랙 이끝 평면(웜 축에서 5 mm 아래) y 31
BAR_BOT = TOP - 5.0                      # 랙 바닥 y 26
ARM = P.PIN_D / 2 + 2.0                  # 팔 반폭(안내 구멍 둘레 살 2) 4.55
ARM_TOP = WORM[1] + P.PIN_D / 2 * math.sqrt(2) + 2.0
MU = 0.3


def _teardrop(cx, cy, r):
    s = r / math.sqrt(2)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - s, cy + s), (cx, cy + r * math.sqrt(2)), (cx + s, cy + s), (cx, cy)])])


def rack_section():
    """랙 단면(틀 좌표 x, y): 바닥 막대 + 양 팔(안내 구멍)"""
    bar = box(GUIDES[0][0] - ARM, BAR_BOT, GUIDES[1][0] + ARM, TOP)
    arms = [box(gx - ARM, BAR_BOT, gx + ARM, ARM_TOP) for gx, _ in GUIDES]
    holes = [_teardrop(gx, gy, P.PIN_D / 2) for gx, gy in GUIDES]
    return unary_union([bar] + arms).difference(unary_union(holes))


def rack_frame():
    """틀 좌표의 랙(z 0~RL, 랙 처음 자리): 막대 − 웜 칼(이를 조금 크게 한 903 웜, 길게)"""
    body = CM.prism(rack_section(), 0, RL)                    # (x, y) 평면 → z 로 늘림
    hob = CM.worm_full(RL + 16, hob=True, with_hole=False).translate((WORM[0], WORM[1], -8.0))
    return body - hob


# 뽑는 자세: (x, y, z) → (x, −z + RL, y − BAR_BOT). 돌림(행렬식 +1)이라 거울 꼴이 되지 않는다.
#   (예전 (x, y, z) → (x, z, y) 는 행렬식 −1 인 거울이라, 뽑은 랙의 비스듬한 이가 반대로 기울어 웜과 물리지 않았다.)
#   높이 Z = 틀 y 그대로라 랙 바닥(넓은 면)이 판에 닿고, 물방울 구멍 꼭대기도 위(+Z)를 향해 받침이 필요 없다.
PRINT_R = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]
PRINT_T = (0.0, RL, -BAR_BOT)
UNPRINT_R = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]   # PRINT_R 의 거꿀(전치) — 이것도 돌림
UNPRINT_T = (0.0, BAR_BOT, RL)


def rack_print():
    """뽑는 자세: 바닥(y BAR_BOT)을 판에, 길이 방향을 Y 로(돌림만)"""
    return rack_frame().transform(CM.mat(PRINT_R, PRINT_T))


def from_print(m):
    """뽑는 자세의 입체 → 틀 좌표 랙 처음 자리(돌림 + 옮김만)"""
    return m.transform(CM.mat(UNPRINT_R, UNPRINT_T))


def rack_stl_frame():
    """디스크의 275-rack.stl 을 읽어 돌림만으로 틀 좌표 랙 처음 자리에 놓은 것(그림 = 실물)"""
    import os
    import manifold3d as mf
    import trimesh
    from draw import STL_DIR
    t = trimesh.load(os.path.join(STL_DIR, "275-rack.stl"))
    m = mf.Manifold(mf.Mesh(vert_properties=np.asarray(t.vertices, dtype=np.float32),
                            tri_verts=np.asarray(t.faces, dtype=np.uint32)))
    return from_print(m)


def det3(r):
    return float(np.linalg.det(np.asarray(r, float)))


def worm_at(alpha, s=0.0):
    """랙을 s 만큼 뒤(+z)로 밀었을 때 웜(돌림각 alpha)을 랙 좌표에서: 웜을 −s 만큼 옮긴 것과 같다"""
    w = CM.worm_full(CM.WM_LEN).rotate((0, 0, alpha))
    return w.translate((WORM[0], WORM[1], WZ - s))


@lru_cache(None)
def alpha0():
    """랙 처음 자리에서 웜이 맞물리는 돌림각: 겹침이 없는 각의 범위를 찾아 그 가운데(양쪽 이 틈이 같게)"""
    r = rack_frame()
    ov = lambda a: (r ^ worm_at(a)).volume()
    best = min((ov(360.0 * k / 72), 360.0 * k / 72) for k in range(72))[1]

    def edge(lo_ok, hi_bad):
        for _ in range(14):
            mid = (lo_ok + hi_bad) / 2
            if ov(mid) < 1e-4:
                lo_ok = mid
            else:
                hi_bad = mid
        return lo_ok
    return (edge(best, best + 30.0) + edge(best, best - 30.0)) / 2


def lock_numbers():
    lead = math.radians(CM.WM_LEAD_DEG)
    phi = math.atan(MU / math.cos(math.radians(20)))
    return math.degrees(lead), math.degrees(phi)


def box_rack_play(width=7.6, bl=0.1):
    """상자 톱니 막대(곧은 이, 모듈 1, 압력각 20°, 이 두께 틈 bl)를 피치선 6 에 대었을 때 겹침 없이 움직일 수 있는 틈(mm)"""
    from shapely.geometry import Polygon as Pg
    w = CM.worm_full(CM.WM_LEN)
    p = CM.WM_P
    a = math.tan(math.radians(20))

    def straight(s):
        pts = []
        for k in range(-12, 12):
            c, th = k * p + s, p / 2 - bl
            pts += [(c - th / 2 - 1.25 * a, 7.25), (c - th / 2 + a, 5.0), (c + th / 2 - a, 5.0), (c + th / 2 + 1.25 * a, 7.25)]
        m = CM.cross_section(Pg([(pts[0][0], 10)] + pts + [(pts[-1][0], 10)])).extrude(width).translate((0, 0, -width / 2))
        # x↔z 바꿈은 행렬식 −1(거울)이지만, 이 곧은 이 막대는 폭 방향(z = ±width/2)으로 앞뒤 대칭이라
        # 거울 꼴 = 돌린 꼴(z → −z 를 한 번 더 한 것)이다. 따져 보기용 막대라 STL 로 뽑지도 않는다.
        return m.transform(CM.mat([[0, 0, 1], [0, 1, 0], [1, 0, 0]]))
    n = 120
    free = sum((w ^ straight(p * i / n)).volume() < 1e-3 for i in range(n))
    return free / n * p


PARTS = [dict(file="275-rack.stl", label="랙(903 웜에 맞춘 비스듬한 이, 양 팔 안내 구멍)", count=1, make=rack_print, probe=[])]


# ═════════════ 조립 자리(조립 좌표) — 단계 그림·겹침 검사 ═════════════
def rack_world(s=0.0):
    """랙을 s 만큼 뒤(+z 면)로 민 자리"""
    return rack_frame().translate((0, 0, s)).transform(CM.mat(RW))


def rack_stl_world(s=0.0):
    """디스크의 STL 랙을 돌림만으로 조립 자리에 놓은 것(단계 그림용)"""
    return rack_stl_frame().translate((0, 0, s)).transform(CM.mat(RW))


def worm_world(alpha, worm=None):
    w = (worm if worm is not None else CM.worm_full(CM.WM_LEN)).rotate((0, 0, alpha))
    return w.translate((WORM[0], WORM[1], WZ)).transform(CM.mat(RW))


def inserts():
    """틀 구멍에 꿰는 것: 틀마다 (이름, 자리, 꿰는 방향)"""
    return [("웜 축", ("윗변", 3), "x"), ("안내 축 1번", ("윗변", 1), "x"), ("안내 축 5번", ("윗변", 5), "x")]


def solids(s=0.0):
    """[(이름, 입체)] 조립 좌표. 축 반지름 2.4, 부시 3.6, 반 부시 3.6, 12이 기어 6.8(이끝 어림), 웜은 이뿌리 원기둥(웜 ↔ 랙은 메시로 따로 잼)"""
    out = [(f"{k} 틀", S.frame(F)) for k, F in FRAMES.items()]

    def on(xy, a, b, r, r_in=2.45):
        p0, p1 = world((*xy, a)), world((*xy, b))
        return S.tube(p0, p1, r, r_in) if r_in else S.cylinder(p0, p1, r)
    out.append(("12칸 축", on(WORM, *AX12, 2.4, 0)))
    for k, a, b in STACK:
        out.append((f"웜 축 {k} z{a:.0f}", on(WORM, a, b, 6.8 if k == "gear12" else 3.6)))
    out.append(("903 웜", on(WORM, WZ, WZ + CM.WM_LEN, CM.WM_RP - 1.25 * CM.WM_M)))
    for g in GUIDES:
        out.append((f"11칸 축 x{g[0]:.0f}", on(g, *AX11, 2.4, 0)))
        out += [(f"안내 축 x{g[0]:.0f} 반 부시 z{a:.0f}", on(g, a, b, 3.6)) for a, b in HB_GUIDE]
    out.append(("랙", rack_world(s)))
    return out


ALLOWED = {("903 웜", "랙")}     # 이 물림 — 실제 웜 메시로 따로 잼(check 의 「903 웜 ↔ 랙 겹침 0」)


def overlaps():
    bad, worst = [], 0.0
    for s in (0.0, TRAVEL):
        sol = solids(s)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                if (sol[i][0], sol[j][0]) in ALLOWED or (sol[j][0], sol[i][0]) in ALLOWED:
                    continue
                v, hit = S.overlap(sol[i][1], sol[j][1])
                worst = max(worst, v)
                if hit:
                    bad.append(f"{sol[i][0]}↔{sol[j][0]} {v:.2f}")
    return bad, worst, len(sol)

GUIDE = dict(
    principle="웜은 두 틀 사이에서 제자리로 돌기만 해요. 웜 아래의 랙은 웜 축과 나란히 놓였고, 양 팔이 안내 축에 꿰여 돌지 못해요. "
              "웜이 한 바퀴 돌면 나사산이 랙의 이를 한 칸(3.14 mm) 밀어, 랙이 웜 축을 따라 곧게 가요. 랙과 피니언과 달리 웜 축과 랙이 나란해요.",
    lego=[("frame5x7", 2, "앞·뒤 틀(긴 변이 아래로 세움)"), ("axle12", 1, "웜 축"), ("axle11", 2, "안내 축(레일)"), ("half_bush", 7), ("bush", 4), ("gear12", 1, "손잡이")],
    steps=[
        "5×7 틀(검정) 두 개를 긴 변이 아래로 가게 세워 56 mm(7칸) 떨어지게 마주 놓아요. 위쪽 긴 변(윗변) 구멍은 앞쪽부터 1~7번이고, 1·3·5·7번이 틀 면을 곧게 꿰뚫는 구멍이에요.",
        "11칸 축(노랑) 두 개를 앞 틀 윗변 1번·5번 → 랙의 두 팔 구멍 → 뒤 틀 윗변 1번·5번으로 꿰고, 축 끝마다 틀 바깥에 반 부시(노랑)를 끼워요. 랙은 이가 위로 와요.",
        "12칸 축(빨강)에 12이 기어(검정) 손잡이를 끼우고, 앞 틀 윗변 3번 → 반 부시 → 부시 → 부시 → 903 웜 → 부시 → 부시 → 반 부시 → 뒤 틀 윗변 3번 → 반 부시 순으로 꿰어요. 웜이 랙의 이에 내려앉게 랙을 조금 밀어 맞춰요.",
        "손잡이를 앞에서 볼 때 시계로 돌리면 랙이 한쪽으로, 반시계로 돌리면 반대쪽으로 가요. 한 바퀴에 3.14 mm 예요.",
    ],
    ask=["손잡이를 10바퀴 돌리면 랙은 몇 mm 갈까요? 웜이 두 줄 나사라면 어떻게 될까요?",
         "랙을 손으로 밀어 웜을 돌릴 수 있나요? 왜 그럴까요?"],
    note="랙은 바닥을 판에 대고 뽑아요(이가 위, 팔의 안내 구멍은 물방울 모양이라 지지대가 필요 없어요). 웜은 공용 903 한 벌(반쪽 두 조각을 붙임)이에요.",
    common=["903"],
    simplify=["책은 웜과 랙이 세로로 서 있지만, 여기서는 두 틀 사이에 눕혀 웜이 랙 위에 놓였어요. 틀의 짧은 변 가운데 구멍은 옆 구멍이라 틀을 긴 변이 아래로 가게 세웠어요.",
              "책의 랙 안내 고리 둘과 웜 받침 둘 대신, 랙의 두 팔이 안내 축 두 개에 꿰이고 두 틀이 웜 축을 받쳐요.",
              "상자의 톱니 막대(모듈 1)는 피치가 같지만 이가 곧아서 웜 나선 기울기만큼 빡빡하고, 피치선 높이·안내 자리를 레고 구멍에 맞출 수 없어 903 웜에 맞춘 랙을 새로 뽑았어요."],
)


# ═════════════ 그림 ═════════════
@lru_cache(None)
def rack_side():
    """옆에서 본 단면(가로 = z, 세로 = y): 랙 가운데(x 16) 를 자른 모습"""
    m = rack_frame().transform(CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], (0, 0, WORM[0])))   # x → -z 자리: x=16 면이 z=0
    return man_slice(m, 0.0)


def worm_side(alpha):
    return man_project(worm_at(alpha).transform(CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], (0, 0, 0))))


def _side(f, s, ghost=False):
    """옆에서 본 모습(가로 = 축 방향 z, 세로 = y)"""
    op = 0.35 if ghost else 1.0
    if not ghost:
        for z0 in (-FT, GAP):
            f.lego(box(z0, 0, z0 + FT, 40), "frame5x7", 0.95)
        f.lego(box(AX12[0], WORM[1] - 2.4, AX12[1], WORM[1] + 2.4), "axle12", 1.0, 0.8)
        for k, z0, z1 in STACK:
            r = 7.5 if k == "gear12" else 3.6
            f.lego(box(z0, WORM[1] - r, z1, WORM[1] + r), k, 1.0, 0.9 if k == "gear12" else 0.8)
        side = man_project(CM.worm_full().rotate((0, 90, 0)))
        x0, y0, x1, y1 = side.bounds
        f.printed(mv(side, WZ - x0, WORM[1] - (y0 + y1) / 2), 1.0, "hp2")
    f.printed(mv(rack_side(), s, 0), op)


def draw():
    out = []
    play = box_rack_play()
    f = Fig(860, 560)
    f.text(20, 32, "275 뽑을 부품 — 랙 1개 (공용 903 웜 한 벌과 함께)", "h", "start", px=True)
    f.at(90, 250, 6.0)
    f.printed(mv(rack_section(), 0, -BAR_BOT))
    f.dimension(GUIDES[0][0], ARM_TOP - BAR_BOT + 3, GUIDES[1][0], ARM_TOP - BAR_BOT + 3, "안내 구멍 사이 32 = 4칸", (0, -8))
    f.text(16, -4, "끝에서 본 모습(가운데 위에 웜 자리)", "s")
    f.path(Point(WORM[0], WORM[1] - BAR_BOT).buffer(CM.WM_RP + CM.WM_M, 48), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.at(380, 260, 5.0)
    f.printed(mv(rack_side(), 0, -BAR_BOT))
    f.dimension(0, -3, RL, -3, f"길이 {RL:.0f}", (0, 15))
    f.text(RL / 2, 9, "가운데를 자른 옆모습: 웜 나사산이 들어갈 홈", "s")
    notes(f, 380, [f"이 간격 = 웜 피치 π = {CM.WM_P:.2f} mm, 이는 웜 나선 기울기 {CM.WM_LEAD_DEG:.2f}° 만큼 비스듬해요(웜 모양 칼로 깎음, 이 두께 틈 0.1).",
                   f"상자 톱니 막대(곧은 이)를 쓰면 이 틈이 {play:.2f} mm 만 남아 빡빡하고, 피치선 높이를 구멍에 맞출 수 없어 새로 뽑았어요.",
                   "뽑는 자세: 바닥을 판에, 이를 위로(안내 구멍은 물방울 모양).",
                   f"랙 길이 {RL:.0f} mm, 두 틀 사이 {GAP:.0f} mm → 랙이 갈 수 있는 길 {TRAVEL:.0f} mm = 웜 {TRAVEL / CM.WM_P:.1f}바퀴."], x=20)
    out.append(f.save("275-parts.svg", "275 웜과 랙 부품 그림"))

    f = Fig(900, 820)
    f.text(20, 32, "275 조립 — 위: 옆에서 본 모습(진한 랙 = 처음, 흐린 것 = 웜 7바퀴 뒤), 아래: 앞 틀을 손잡이 쪽에서 본 모습", "h", "start", px=True)
    f.at(260, 400, 4.6)
    _side(f, 7 * CM.WM_P, ghost=True)
    _side(f, 0)
    f.line(RL / 2, BAR_BOT - 6, RL / 2 + 7 * CM.WM_P, BAR_BOT - 6, "arr", False, True)
    f.text(RL / 2 + 3.5 * CM.WM_P, BAR_BOT - 11, f"7바퀴에 {7 * CM.WM_P:.0f} mm", "s")
    f.label(GEAR_Z[0] + T / 2, WORM[1] + 7.5, -30, 50, "12이 기어 손잡이", "end")
    f.label(WZ + 8, WORM[1] + 7, 28, 50, "903 웜(제자리에서 돎)", "start")
    f.label(4, BAR_BOT + 1, -12, 14, "랙(웜 축과 나란히 미끄러짐)", "end")
    f.label(GAP + FT / 2, 10, GAP + 20, 6, "뒤 틀(긴 변이 아래로 세움)", "start")
    f.text(20, 470, "아래: 앞 틀을 바깥(손잡이 쪽)에서 본 모습 — 윗변 구멍은 왼쪽부터 1~7번, 흰 구멍 = 틀 면을 곧게 꿰뚫는 구멍", "t", "start", px=True)
    f.at(130, 720, 3.6)
    fr, bot, left, right, top = frame(7, 5, 0, 4)
    f.lego(fr, "frame5x7", 0.95)
    for i in range(7):
        if i % 2:     # 틀 면을 곧게 꿰뚫지 않는 옆 구멍(짝수 번): 틀 색으로 막아 그림
            for yy in (4.0, 36.0):
                f.lego(Point(i * STUD, yy).buffer(2.45, 24), "frame5x7", 1.0, 0.6)
    for yy in (12.0, 20.0, 28.0):
        for xx in (0.0, 48.0):
            f.lego(Point(xx, yy).buffer(2.45, 24), "frame5x7", 1.0, 0.6)
    f.printed(rack_section(), 0.6)
    f.lego(Point(*WORM).buffer(7.5, 32), "gear12", 0.9)
    for gx, gy in GUIDES:
        f.axle(gx, gy, 0, key="axle11")
    f.axle(*WORM, 0, key="axle12")
    hole_numbers(f, top, dy=7.0)
    f.label(16, WORM[1] + 7.5, 60, 52, "웜 축 = 윗변 3번(12칸 축)", "start")
    f.label(32, WORM[1], 60, 40, "안내 축 = 윗변 1·5번(11칸 축)", "start")
    f.label(26, 28, 60, 24, "랙(뒤쪽, 팔이 안내 축에 꿰임)", "start")
    y = notes(f, 760, ["웜 축 차례(손잡이부터): 12이 기어 → 앞 틀 → 반 부시 → 부시 → 부시 → 903 웜 → 부시 → 부시 → 반 부시 → 뒤 틀 → 반 부시.",
                       "안내 축 두 개: 반 부시 → 앞 틀 → 랙 팔 → 뒤 틀 → 반 부시."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "903 웜 반쪽", "한 벌(공용)", man_project(CM.worm_halves())), ("print", "랙", "1개(새로 뽑음)", rack_section())])
    out.append(f.save("275-assembly.svg", "275 웜과 랙 조립 그림"))
    return out


def check():
    r = rack_frame()
    a0 = alpha0()
    ov = 0.0
    for k in range(8):
        s = k * TRAVEL / 7
        a = a0 - 360.0 * s / CM.WM_P          # 랙이 s 만큼 가려면 웜이 s/p 바퀴(오른나사)
        if WZ - s + CM.WM_LEN < 0.5 or WZ - s > RL - 0.5:
            continue
        ov = max(ov, (r ^ worm_at(a, s)).volume())
    wrong = (r ^ worm_at(a0 + 360.0 * 1.0 / CM.WM_P, 1.0)).volume()
    gap_min = min(r.min_gap(worm_at(a0 - 360.0 * s / CM.WM_P, s), 1.0) for s in (0.0, 5.0, 12.0))
    lead, phi = lock_numbers()
    play = box_rack_play()
    bush_clear = (WORM[1] - 3.6) - TOP
    arm_worm = (WORM[0] - (CM.WM_RP + CM.WM_M)) - (GUIDES[0][0] + ARM)
    rp = rack_print()
    pieces = len(rp.decompose())
    tooth_wall = TOP - (WORM[1] - (CM.WM_RP + 1.25 * CM.WM_M)) - 0      # 홈 바닥까지(바닥에서) 살
    groove_floor = (WORM[1] - CM.WM_RP - 1.25 * CM.WM_M - 0.1) - BAR_BOT
    axle12 = STACK[-1][2] - AX12[0]
    axle11 = HB_GUIDE[-1][1] - HB_GUIDE[0][0]
    holes_ok = all(tuple(F.hole(*w)[1:]) == p for F in FRAMES.values()
                   for w, p in ((("윗변", 3), WORM), (("윗변", 1), GUIDES[0]), (("윗변", 5), GUIDES[1])))
    bad_ov, worst, nsol = overlaps()
    # 뽑은 STL(디스크)을 돌림만으로 조립 자리에 놓아 설계 랙과 견줌, 그 랙으로 웜 물림도 다시 잼
    dets = (det3(PRINT_R), det3(UNPRINT_R), det3(RW))
    rs = rack_stl_frame()
    diff = (rs - r).volume() + (r - rs).volume()
    ov_stl = 0.0
    for k in range(8):
        s = k * TRAVEL / 7
        if WZ - s + CM.WM_LEN < 0.5 or WZ - s > RL - 0.5:
            continue
        ov_stl = max(ov_stl, (rs ^ worm_at(a0 - 360.0 * s / CM.WM_P, s)).volume())
    pb = rp.bounding_box()
    foot = sum(abs(Polygon(c).area) * (1 if Polygon(c).exterior.is_ccw else -1)
               for c in rp.slice(0.2).to_polygons() if len(c) >= 3)
    return [
        ("뽑는 자세·되돌림·조립 바꿈이 모두 돌림(거울 아님)", all(abs(d - 1) < 1e-9 for d in dets),
         "행렬식 " + " / ".join(f"{d:+.0f}" for d in dets)),
        ("뽑은 STL 을 돌림만으로 조립 자리에 놓으면 설계 랙과 같음", diff < 0.5 * 1e-3 * r.volume() + 1.0,
         f"부피 차 {diff:.3f} mm³ (랙 {r.volume():.0f} mm³)"),
        ("뽑은 STL 랙 ↔ 903 웜 겹침 0(랙 처음 ~ 끝)", ov_stl < 0.05, f"최대 {ov_stl:.3f} mm³"),
        ("뽑는 자세: 넓은 바닥면이 판(z 0)에, 받침 없이", abs(pb[2]) < 1e-6 and foot > 0.8 * (pb[3] - pb[0]) * (pb[4] - pb[1]) * 0.5,
         f"바닥 닿는 넓이 {foot:.0f} mm² (테두리 {pb[3] - pb[0]:.1f} × {pb[4] - pb[1]:.1f} mm), 높이 {pb[5] - pb[2]:.1f} mm, 물방울 구멍 꼭대기가 위"),
        FRAMES["앞"].check_row(inserts(), "앞 틀: 축은 틀 면을 꿰뚫는 구멍에만"),
        FRAMES["뒤"].check_row(inserts(), "뒤 틀: 축은 틀 면을 꿰뚫는 구멍에만"),
        ("웜 축·안내 축 = 두 틀 윗변 3번·1번·5번 구멍 자리", holes_ok, f"웜 축 높이 {WORM[1]:.0f} mm, 안내 축 ±16"),
        ("틀·축·부시·반 부시·기어·웜·랙끼리 겹치지 않음(랙 처음·끝)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼, 웜 ↔ 랙은 아래 메시 검사)"),
        ("서 있기: 두 틀을 세 축이 이어 앞뒤로 넓게 섬(발 필요 없음)", GAP + 2 * FT > 40 and (FRAME.ny - 1) * STUD + 8 > 40,
         f"바닥 자국 {GAP + 2 * FT:.0f} × {(FRAME.ny - 1) * STUD + 8:.0f} mm"),
        ("랙·손잡이가 탁자에 닿지 않음", BAR_BOT > 3 and WORM[1] - 7.5 > 3, f"랙 밑 {BAR_BOT:.0f} mm, 손잡이 밑 {WORM[1] - 7.5:.1f} mm"),
        ("웜 한 바퀴에 랙이 가는 거리 = 웜 피치", True, f"π × 모듈 1 = {CM.WM_P:.3f} mm"),
        ("상자 톱니 막대(곧은 이) 따져 보기", play < 0.2, f"피치 같음(π), 곧은 이라 남는 틈 {play:.3f} mm → 빡빡하고 피치선·안내 자리를 구멍에 못 맞춤 → 랙을 뽑음"),
        ("903 웜 ↔ 랙 겹침 0(랙 처음 ~ 끝, 웜이 맞게 돌 때)", ov < 0.05, f"최대 {ov:.3f} mm³ (웜 처음 각 {a0:.0f}°)"),
        ("맞물려 있음(가장 가까운 거리)", gap_min < 0.4, f"{gap_min:.3f} mm"),
        ("웜을 반대로 돌리며 밀면 파고듦(나사산이 랙을 미는 것이 맞음)", wrong > 1, f"{wrong:.1f} mm³"),
        ("랙을 밀어 웜을 돌릴 수 없음", lead < phi, f"리드각 {lead:.2f}° < 마찰각 {phi:.1f}°"),
        ("랙이 갈 수 있는 길", TRAVEL >= 20, f"{TRAVEL:.0f} mm = 웜 {TRAVEL / CM.WM_P:.1f}바퀴"),
        ("랙이 웜 축 부시 밑을 지남", bush_clear >= 1.0, f"{bush_clear:.1f} mm"),
        ("랙 팔 ↔ 웜 틈", arm_worm >= 3, f"{arm_worm:.1f} mm"),
        ("홈 바닥 아래 살 두께", groove_floor >= 2, f"{groove_floor:.1f} mm"),
        ("안내 구멍 둘레 살", ARM - P.PIN_D / 2 >= 2 - 1e-9 and ARM_TOP - WORM[1] - P.PIN_D / 2 * math.sqrt(2) >= 2 - 1e-9,
         f"옆 {ARM - P.PIN_D / 2:.2f} / 위(물방울 꼭대기) {ARM_TOP - WORM[1] - P.PIN_D / 2 * math.sqrt(2):.2f} mm"),
        ("랙 한 덩어리·물 샐 틈 없음", pieces == 1, f"부피 {rp.volume():.0f} mm³"),
        ("안내 구멍 = 윗변 1·5번(웜 축에서 ±16)", all(abs(abs(gx - WORM[0]) - 16) < 1e-9 for gx, _ in GUIDES), "32 mm = 4칸"),
        ("12칸·11칸 축 길이", axle12 <= 12 * STUD and axle11 <= 11 * STUD and AX11[0] <= HB_GUIDE[0][0] and AX11[1] >= HB_GUIDE[-1][1],
         f"{axle12:.1f} ≤ 96, {axle11:.1f} ≤ 88 mm"),
    ]
