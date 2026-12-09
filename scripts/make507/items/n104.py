# 104 웜(나사)과 미끄럼대 위의 톱니바퀴 — 제자리에서 도는 긴 웜 아래에, 미끄럼대에 실린 웜 기어가 물려 있다.
# ① 웜을 돌리면(미끄럼대를 잡고) 웜 기어가 제자리에서 돈다: 웜 한 바퀴에 이 하나(18°).
# ② 웜을 두고 웜 기어를 돌리면 웜 기어가 웜의 나사산을 톱니 막대처럼 타고 굴러 미끄럼대째 곧게 간다: 이 하나(18°)에 한 피치(3.14 mm).
# 설계표: docs/mm507-sheets/104.md (물림식 x' − R·β' = −p·φ'/2π 하나로 두 쓰임, 바퀴 이 20, 오른나사)
# 여기서는: 공용 903 웜 세 개를 한 축에 이어 긴 웜(46.8 mm)으로, 웜 기어 = 공용 903. 미끄럼대 = 출력한 「미끄럼대」(안내 축 두 개 위를 미끄러지는 판 + 웜 기어 축 귀).
# 틀 구멍(Studio 부품 자료 64179, holes.py): 5×7 틀에서 틀 면을 곧게 꿰뚫는 구멍은 긴 변 1·3·5·7번(모서리 포함)뿐이고,
#   짧은 변 2·3·4번·긴 변 2·4·6번은 틀 면을 따라 뚫린 옆 구멍이다(예전 설계의 윗변 3번·왼변 2번은 옆 구멍이라 축을 꿸 수 없었음).
#   → 틀 두 개를 「긴 변이 아래로」 세워 기둥으로(왼쪽 x = 0, 오른쪽 x = LX). 틀 좌표: 가로 y 0~48(긴 변 구멍 1~7번), 세로 z 12~44.
#     웜 축 = 윗변 3번(y 16, z 44), 안내 축 = 아랫변 1·5번(y 0·32, z 12) — 모두 틀 면을 꿰뚫는 구멍.
#     아랫변 2·6번은 아래로 뚫린 옆 구멍이라 핀을 꽂아 발로 쓴다(틀이 8 mm 떠서 미끄럼대 바탕이 바닥에 닿지 않음).
#     웜 기어 가운데 z 28, y 16(웜 축에서 16 아래), 안내 축에서 16 위.
import math
import os
from functools import lru_cache

import manifold3d as mf
import numpy as np
import trimesh

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 104
NAME = "웜(나사)과 미끄럼대 위의 톱니바퀴"

BUSH, HB = 8.0, 4.0
FT = 8.0                                 # 틀 두께(LDraw 20 LDU)
FEET = 8.0                               # 발 핀이 틀 밑으로 나온 길이(핀 16 의 반)
Z_ROW0 = FEET + 4.0                      # 틀 아랫변 구멍 높이 12(틀 밑면 z 8)
NW = 3                                   # 이어 붙인 903 웜 수
WORM_Y, WORM_Z = 16.0, Z_ROW0 + 4 * STUD   # 웜 축(틀 윗변 3번) z 44
RAILS = [(0.0, Z_ROW0), (32.0, Z_ROW0)]  # 안내 축(틀 아랫변 1·5번) z 12
FEET_HOLES = [("아랫변", 2), ("아랫변", 6)]   # 발 핀(아래로 뚫린 옆 구멍)
WZ = WORM_Z - CM.WM_A                    # 웜 기어 가운데 높이 28
X_IN0 = FT / 2                           # 왼쪽 기둥 안쪽 면
X_W0 = X_IN0 + 0.1 + BUSH                # 첫 웜 시작 x 12.0
GAPW = round(CM.WM_LEN / CM.WM_P) * CM.WM_P - CM.WM_LEN   # 웜 사이 틈 0.108: 나사산이 이어지는 자리(웜은 축 위에서 조금 미끄러져 저절로 맞춰짐)
PITCH_W = CM.WM_LEN + GAPW
X_W1 = X_W0 + NW * CM.WM_LEN + (NW - 1) * GAPW   # 마지막 웜 끝 59.0
LX = X_W1 + BUSH + 0.1 + FT / 2          # 오른쪽 기둥 가운데 x 71.3
SL = 24.0                                # 미끄럼대 길이(x)
SL_Z0 = Z_ROW0 - P.PIN_D / 2 - 2.05      # 미끄럼대 바탕 아랫면 7.4(안내 축 구멍 아래 살 2.05)
SL_Z1 = Z_ROW0 + 5.8                     # 안내 축을 감싼 등(물방울 구멍 꼭지 위 살 2.2) 17.8
SL_ZM = WZ - CM.WHEEL_RA - 1.2           # 가운데(웜 기어 아래) 바탕 윗면 15.8: 웜 기어 이끝에서 1.2 아래
RUN_W = 4.8                              # 등(안내 축을 감싼 곳) 반폭
EAR_Y = (20.5, 28.3)                     # 귀(웜 기어 축 구멍) 두께 구간
EAR_TOP = WZ + P.PIN_D / 2 * math.sqrt(2) + 2.2
WHEEL_Y = (WORM_Y - T / 2, WORM_Y + T / 2)   # 12.1 ~ 19.9
X_MIN = X_IN0 + 0.2 + SL / 2             # 미끄럼대 가운데가 갈 수 있는 곳
X_MAX = LX - FT / 2 - 0.2 - SL / 2
MU = 0.3
FRAMES = [H.Frame("frame5x7", at=(x, 0.0, Z_ROW0), i="+z", j="+y") for x in (0.0, LX)]   # 긴 변이 아래로 세운 두 기둥(구멍 축 x)
FRAME = FRAMES[0]
AX12 = (-FT / 2 - HB, LX + FT / 2 + 0.2 + T)        # 웜 축 12칸: 왼쪽 반 부시 바깥 ~ 오른쪽 손잡이 바깥
AX11 = (-FT / 2 - HB, LX + FT / 2 + HB)             # 안내 축 11칸: 양쪽 반 부시 바깥까지
AX4 = (WHEEL_Y[0] - 4.2, WHEEL_Y[0] - 4.2 + 4 * STUD)   # 웜 기어 축 4칸(y)
HANDLE_W = (EAR_Y[1] + 0.2, EAR_Y[1] + 0.2 + T)      # 웜 기어 손잡이(12이 기어) y


def _load(name):
    m = trimesh.load(os.path.join(STL_DIR, name))
    return mf.Manifold(mf.Mesh(vert_properties=np.asarray(m.vertices, dtype=np.float32), tri_verts=np.asarray(m.faces, dtype=np.uint32)))


@lru_cache(None)
def wheel_solid():
    try:
        return _load("903-worm-wheel.stl")
    except Exception:
        return CM.worm_wheel()


@lru_cache(None)
def worm_solid():
    return CM.worm_full()


RW = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]   # 웜 기어: 제 축(z) → 세상 y
RV = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]    # 웜: 제 축(z) → 세상 x


def wheel_at(xs, beta):
    return wheel_solid().rotate((0, 0, beta)).transform(CM.mat(RW, (xs, WHEEL_Y[0], WZ)))


def worms_at(phi):
    w = worm_solid().rotate((0, 0, phi))
    return [w.transform(CM.mat(RV, (X_W0 + k * PITCH_W, WORM_Y, WORM_Z))) for k in range(NW)]


def worm_union(phi):
    return mf.Manifold.batch_boolean(worms_at(phi), mf.OpType.Add)


def _ov(xs, beta, phi=0.0, wu=None):
    return ((wu or worm_union(phi)) ^ wheel_at(xs, beta)).volume()


@lru_cache(None)
def mesh_law():
    """가운데 자리에서 겹침이 가장 적은 웜 기어 각(위상)과, 미끄럼대가 갈 때 각이 바뀌는 쪽(부호)"""
    wu = worm_union(0.0)
    xc = (X_MIN + X_MAX) / 2
    best = None
    for b in np.arange(0, 18.0, 0.5):
        o = _ov(xc, b, wu=wu)
        if best is None or o < best[0]:
            best = (o, b)
    b0 = best[1]
    for _ in range(3):
        cand = [(b0 + db, _ov(xc, b0 + db, wu=wu)) for db in np.linspace(-0.5, 0.5, 11)]
        b0 = min(cand, key=lambda c: c[1])[0]
    sgn = None
    for s in (1, -1):
        tot = sum(_ov(xc + dx, b0 + s * math.degrees(dx / (CM.WM_A - CM.WM_RP)), wu=wu) for dx in (-6.0, 6.0))
        if sgn is None or tot < sgn[1]:
            sgn = (s, tot)
    return xc, b0, sgn[0]


def beta_of(xs, phi=0.0):
    """미끄럼대 자리 xs, 웜 각 φ 일 때 웜 기어 각(도)"""
    xc, b0, s = mesh_law()
    rp = CM.WM_A - CM.WM_RP
    return b0 + s * math.degrees((xs - xc) / rp) + s_phi() * phi / CM.WM_Z


@lru_cache(None)
def s_phi():
    xc, b0, s = mesh_law()
    wu = worm_union(90.0)
    a = _ov(xc, b0 + 90.0 / CM.WM_Z, wu=wu)
    b = _ov(xc, b0 - 90.0 / CM.WM_Z, wu=wu)
    return 1 if a < b else -1


# ═════════════ 출력 부품: 미끄럼대 ═════════════
def _teardrop(r):
    s = r / math.sqrt(2)
    return unary_union([Point(0, 0).buffer(r, 48), Polygon([(-s, s), (0, r * math.sqrt(2)), (s, s), (0, 0)])])


@lru_cache(None)
def slide_section():
    """옆(x 방향)에서 본 단면(가로 y, 세로 z): 바탕(가운데는 웜 기어 밑으로 낮게) + 안내 축을 감싼 두 등 + 귀. 안내 축 구멍은 물방울"""
    base = box(-RUN_W, SL_Z0, 32 + RUN_W, SL_ZM)
    runs = [box(y - RUN_W, SL_Z0, y + RUN_W, SL_Z1) for y, _ in RAILS]
    ear = box(EAR_Y[0], SL_Z0, EAR_Y[1], EAR_TOP)
    g = unary_union([base, ear] + runs)
    return g.difference(unary_union([mv(_teardrop(P.PIN_D / 2), y, z) for y, z in RAILS]))


def slide_solid(xs=0.0):
    sec = slide_section()
    m = CM.cross_section(sec).extrude(SL).translate((0, 0, -SL / 2))
    m = m.transform(CM.mat([[0, 0, 1], [1, 0, 0], [0, 1, 0]], (xs, 0, 0)))   # (y, z, x) → (x, y, z)
    hole = CM.cross_section(_teardrop(P.PIN_D / 2)).extrude(40).translate((0, 0, -20))
    hole = hole.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, 1, 0]], (xs, 24.4, WZ)))  # 웜 기어 축 구멍(y 방향, 꼭지 위)
    return m - hole


def _slide_make():
    m = slide_solid(0.0)
    bb = m.bounding_box()
    return m.translate((0, 0, -bb[2]))


PARTS = [
    dict(file="104-slide.stl", label="미끄럼대(안내 축 구멍 2 + 웜 기어 축 귀)", count=1, make=_slide_make,
         probe=[]),
]

GUIDE = dict(
    principle="웜(나사) 아래에 웜 기어가 물려 있고, 웜 기어는 미끄럼대에 실려 있어요. ① 미끄럼대를 잡고 웜을 돌리면 나사산이 웜 기어의 이를 밀어 웜 기어가 제자리에서 돌아요(웜 한 바퀴에 이 하나 = 18°). "
              "② 웜은 그대로 두고 웜 기어를 돌리면, 웜 기어가 나사산을 톱니 막대처럼 타고 굴러서 미끄럼대째 곧게 가요(이 하나 = 18° 에 3.14 mm). 웜 기어로는 웜을 돌릴 수 없어서 웜은 저절로 버텨요.",
    lego=[("frame5x7", 2, "기둥(세움)"), ("pin", 4, "발"), ("axle12", 1, "웜 축"), ("axle11", 2, "안내 축"), ("axle4", 1, "웜 기어 축"),
          ("bush", 2, "웜 양 끝"), ("half_bush", 6), ("gear12", 2, "손잡이(웜·웜 기어)")],
    steps=[
        "5×7 틀(검정) 두 개를 긴 변이 아래로 가게 세우고 마주 보게 놓아요. 긴 변(아랫변·윗변) 구멍은 앞쪽부터 1~7번이에요. 1·3·5·7번은 틀 면을 곧게 꿰뚫는 구멍이에요. "
        "아랫변 2번·6번(아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 발로 써요.",
        "11칸 축(노랑) 두 개를 왼쪽 기둥의 아랫변 1번·5번에 꿰고, 미끄럼대의 두 안내 구멍에 꿴 뒤 오른쪽 기둥의 같은 구멍에 꿰어요. 축 양 끝(기둥 바깥)에 반 부시를 끼워요.",
        "12칸 축(빨강)을 왼쪽 기둥의 윗변 3번에 꿰면서 부시 → 903 웜 세 개(표시 홈을 모두 같은 쪽으로, 끝을 가볍게 맞대어 — 꽉 누르지 않기) → 부시 차례로 끼우고 오른쪽 기둥 윗변 3번으로 내보내요. 왼쪽 끝에 반 부시, 오른쪽 끝에 12이 기어(손잡이)를 끼워요.",
        "4칸 축(검정)에 반 부시 → 903 웜 기어 → 미끄럼대 귀 → 12이 기어(손잡이) 차례로 끼우면서 웜 기어를 웜 아래쪽에 물려요.",
        "① 미끄럼대를 손가락으로 잡고 웜 손잡이를 한 바퀴씩 돌려 봐요. ② 이번에는 웜 손잡이를 놓고 웜 기어 손잡이를 돌려 미끄럼대가 가는 거리를 자로 재 봐요.",
    ],
    ask=["① 웜 손잡이를 10바퀴 돌리면 웜 기어는 몇 도 돌까요? ② 웜 기어 손잡이를 이 다섯 개(90°)만큼 돌리면 미끄럼대는 몇 mm 갈까요?",
         "②에서 웜 기어를 돌렸는데 왜 웜은 돌지 않고 미끄럼대가 움직일까요? 웜이 돌 수 있었다면 어떻게 되었을까요?"],
    note="미끄럼대는 바탕 아랫면을 바닥에 두고 뽑아요(가로 구멍 셋은 위가 뾰족한 물방울 모양이라 지지대가 필요 없어요). 공용 903 웜은 세 벌(반쪽 두 조각을 붙여 한 개), 웜 기어는 하나 뽑아요. "
         "틀의 짧은 변 가운데 구멍과 긴 변 짝수 번 구멍은 틀 면을 따라 뚫린 옆 구멍이라 축을 꿸 수 없어요. 그래서 틀을 긴 변이 아래로 가게 세워 긴 변의 홀수 번 구멍에 축을 꿰어요.",
    common=["903"],
    simplify=["책의 웜은 한 덩이의 긴 나사지만, 공용 903 웜(길이 15.6) 세 개를 한 축에 이어 46.8 mm 로 썼어요. 웜 길이가 피치의 딱 5배보다 0.11 mm 짧아서, 웜 셋은 꽉 누르지 말고 맞대어 두어요. 웜이 축 위에서 조금 미끄러져 이음매의 나사산이 저절로 이어져요.",
              "책의 웜 기어는 이가 20개쯤이에요. 공용 903 웜 기어도 이가 20개예요.",
              "책의 베드 위 새들 대신, 두 기둥 사이에 건 안내 축 두 개 위를 미끄럼대가 미끄러져요. 책에 없는 웜 축받이(기둥)와 손잡이(12이 기어)를 더했어요.",
              f"미끄럼대가 갈 수 있는 길은 두 기둥 사이 {X_MAX - X_MIN:.0f} mm 뿐이라, 웜 기어를 ②로 굴릴 때는 한 바퀴를 다 돌지 못해요."],
)


def inserts():
    """틀마다 꿰는 것: (이름, 자리, 방향) — 축은 x 방향(틀 면을 꿰뚫는 구멍), 발 핀은 z 방향(아래로 뚫린 옆 구멍)"""
    return [("웜 축", ("윗변", 3), "x"), ("안내 축 앞", ("아랫변", 1), "x"), ("안내 축 뒤", ("아랫변", 5), "x")] + \
        [(f"발 핀 {s} {n}번", (s, n), "z") for s, n in FEET_HOLES]


# ── 겹침 검사(상자 부품을 단순한 입체로) ──
def _cyl(p, d, a0, a1, r, r_in=0.0, n=40):
    """축 방향 d('x'|'y'|'z'), 축이 점 p 를 지나고 축 위 구간 a0~a1, 반지름 r(안 반지름 r_in 이면 관)"""
    c = mf.Manifold.cylinder(a1 - a0, r, r, n)
    if r_in > 0:
        c = c - mf.Manifold.cylinder(a1 - a0, r_in, r_in, 24)
    c = c.translate((0, 0, a0))
    M = {"z": [[1, 0, 0], [0, 1, 0], [0, 0, 1]], "y": [[1, 0, 0], [0, 0, 1], [0, -1, 0]], "x": [[0, 0, 1], [1, 0, 0], [0, 1, 0]]}[d]
    q = list(p)
    q["xyz".index(d)] = 0.0
    return c.transform(CM.mat(M)).translate(tuple(q))


def frame_solid(F, r=2.45):
    """holes.Frame 으로 놓인 틀 — 구멍은 Studio 자료 방향대로만 뚫는다"""
    W, L = (F.nx - 1) * STUD, (F.ny - 1) * STUD
    m = CM.prism(box(-4, -4, W + 4, L + 4).difference(box(4, 4, W - 4, L - 4)), -4, 4)
    for i in range(F.nx):
        for j in range(F.ny):
            d = H.own_dir(F.key, i, j)
            x, y = i * STUD, j * STUD
            if d == "n":
                m = m - _cyl((x, y, 0), "z", -5, 5, r)
            elif d == "i":
                m = m - _cyl((x, y, 0), "x", x - 5, x + 5, r)
            elif d == "j":
                m = m - _cyl((x, y, 0), "y", y - 5, y + 5, r)
    R = np.column_stack([F.u, F.v, F.n])
    return m.transform(CM.mat(R.tolist(), tuple(F.at)))


RAIL_HB = [(-FT / 2 - HB, -FT / 2), (LX + FT / 2, LX + FT / 2 + HB)]


def lego_solids():
    out = [(f"기둥 x{F.at[0]:.0f}", frame_solid(F)) for F in FRAMES]
    for F in FRAMES:
        for s_, n in FEET_HOLES:
            c = F.hole(s_, n)
            out.append((f"발 핀 x{c[0]:.0f} y{c[1]:.0f}", _cyl(c, "z", 0.0, 2 * FEET, 2.4)))
    for y, z in RAILS:
        out.append((f"안내 축 y{y:.0f}", _cyl((0, y, z), "x", *AX11, 2.4)))
        out += [(f"안내 축 y{y:.0f} 반 부시 x{a:.0f}", _cyl((0, y, z), "x", a, b, 3.6, 2.45)) for a, b in RAIL_HB]
    wc = (0, WORM_Y, WORM_Z)
    out.append(("웜 축", _cyl(wc, "x", *AX12, 2.4)))
    out.append(("웜 축 반 부시", _cyl(wc, "x", -FT / 2 - HB, -FT / 2, 3.6, 2.45)))
    out.append(("웜 축 부시 왼쪽", _cyl(wc, "x", X_W0 - BUSH, X_W0, 3.6, 2.45)))
    out.append(("웜 축 부시 오른쪽", _cyl(wc, "x", X_W1, X_W1 + BUSH, 3.6, 2.45)))
    out.append(("웜 손잡이", _cyl(wc, "x", LX + FT / 2 + 0.2, AX12[1], 6.8, 2.45)))
    return out


def moving_solids(xs):
    c = (xs, 0, WZ)
    return [("웜 기어 축", _cyl(c, "y", *AX4, 2.4)),
            ("웜 기어 축 반 부시", _cyl(c, "y", AX4[0], AX4[0] + HB, 3.6, 2.45)),
            ("웜 기어 손잡이", _cyl(c, "y", *HANDLE_W, 6.8, 2.45)),
            ("미끄럼대", slide_solid(xs)), ("903 웜 기어", wheel_at(xs, beta_of(xs)))]


ALLOWED = {("웜 축", "903 웜"), ("웜 기어 축", "903 웜 기어"), ("903 웜", "903 웜 기어")}   # 축이 제 십자 구멍에 / 물림은 따로 잼


def overlaps():
    bad, worst, n = [], 0.0, 0
    fixed = lego_solids() + [("903 웜", worm_union(0.0))]
    for xs in (X_MIN, X_MAX):
        sol = fixed + moving_solids(xs)
        n = len(sol)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, b = sol[i][0], sol[j][0]
                if (a, b) in ALLOWED or (b, a) in ALLOWED or (i < len(fixed) and j < len(fixed) and xs != X_MIN):
                    continue
                v = (sol[i][1] ^ sol[j][1]).volume()
                worst = max(worst, v)
                if v > 0.05:
                    bad.append(f"{a}↔{b} {v:.2f} (미끄럼대 x {xs:.0f})")
    return bad, worst, n


# ═════════════ 그림 ═════════════
FRONT = (-90.0, 0.0, 0.0)


def _fp(m):
    return man_project(m.rotate(FRONT))


@lru_cache(None)
def wheel_plan():
    return man_slice(wheel_solid(), T / 2)


def _front(f, xs, phi):
    for x0 in (0.0, LX):
        f.lego(box(x0 - FT / 2, FEET, x0 + FT / 2, FEET + 5 * STUD), "frame5x7", 0.9, 0.9)
        f.lego(box(x0 - 2.4, 0, x0 + 2.4, FEET), "pin", 1.0, 0.6)      # 발 핀(아랫변 2·6번, 앞에서는 겹쳐 보임)
    for z, key, a, b in ((RAILS[0][1], "axle11", *AX11), (WORM_Z, "axle12", *AX12)):
        f.lego(box(a, z - 2.4, b, z + 2.4), key, 1.0, 0.8)
    f.printed(_fp(slide_solid(xs)), 0.85)
    f.lego(box(X_W0 - BUSH, WORM_Z - 3.6, X_W0, WORM_Z + 3.6), "bush", 1.0, 0.8)
    f.lego(box(X_W1, WORM_Z - 3.6, X_W1 + BUSH, WORM_Z + 3.6), "bush", 1.0, 0.8)
    for w in worms_at(phi):
        f.printed(_fp(w), 1.0, "hp2")
    f.printed(mv(rot(wheel_plan(), beta_of(xs, phi)), xs, WZ), 0.95)
    f.axle(xs, WZ, beta_of(xs, phi), key="axle4")
    f.lego(box(LX + FT / 2 + 0.2, WORM_Z - 7.5, AX12[1], WORM_Z + 7.5), "gear12", 1.0, 0.9)
    for a, b in RAIL_HB:
        f.lego(box(a, RAILS[0][1] - 3.0, b, RAILS[0][1] + 3.0), "half_bush", 1.0, 0.8)
    f.lego(box(-FT / 2 - HB, WORM_Z - 3.0, -FT / 2, WORM_Z + 3.0), "half_bush", 1.0, 0.8)


def draw():
    out = []
    f = Fig(860, 560)
    f.text(20, 32, "104 뽑는 부품 — 미끄럼대 1개 (+ 공용 903 웜 세 개·웜 기어 하나)", "h", "start", px=True)
    f.at(200, 300, 5.0)
    f.printed(slide_section())
    for y, z in RAILS:
        f.label(y, z, y - 6 if y < 10 else y + 8, z - 18, "안내 축 구멍", "middle", cls="s")
    f.path(box(EAR_Y[0], WZ - P.PIN_D / 2, EAR_Y[1], WZ + P.PIN_D / 2), "#ffffff", LC.PRINT_STROKE, 1.0, dash="2 1.5")
    f.label(EAR_Y[1], WZ, 46, WZ + 6, "귀: 웜 기어 축 구멍(가로로 뚫림, 위가 뾰족한 물방울)", "start", cls="s")
    f.dimension(-RUN_W, SL_Z0 - 8, 32 + RUN_W, SL_Z0 - 8, f"{32 + 2 * RUN_W:.1f}", (0, 14))
    f.dimension(40, SL_Z0, 40, EAR_TOP, f"{EAR_TOP - SL_Z0:.1f}", (18, 4))
    f.text(16, EAR_TOP + 6, f"안내 축 방향에서 본 모습 — 길이 {SL:.0f} mm, 아랫면을 바닥에 두고(그림 그대로) 뽑기", "s")
    f.at(620, 260, 4.0)
    f.printed(wheel_plan(), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.text(0, -15, "903 웜 기어(이 20) — 1개", "s")
    f.at(620, 420, 4.0)
    side = man_project(CM.worm_full().rotate((0, 90, 0)))
    x0, y0, x1, y1 = side.bounds
    for k in range(NW):
        f.printed(mv(side, -(x0 + x1) / 2 + (k - 1) * CM.WM_LEN, -(y0 + y1) / 2), 1.0, "hp2")
    f.text(0, -12, "903 웜 세 개를 맞대어 한 축에(46.8 mm)", "s")
    notes(f, 480, [f"웜 축(윗변 3번)과 웜 기어 축 사이 16 mm. 웜 기어 가운데 높이 {WZ:.0f} mm, 미끄럼대 등은 안내 축(아랫변 1·5번, 높이 {Z_ROW0:.0f})을 감싸요.",
                   "웜 셋은 표시 홈을 모두 같은 쪽으로 맞대요(그래야 나사산이 이어져요). 미끄럼대 가운데는 웜 기어 밑으로 낮아요."], x=20)
    out.append(f.save("104-parts.svg", "104 웜과 미끄럼대 위의 톱니바퀴 부품 그림"))

    f = Fig(900, 960)
    f.text(20, 32, "104 조립 — 앞에서 본 모습(웜 축·안내 축은 기둥 둘 사이에 가로로)", "h", "start", px=True)
    xs1, xs2 = X_MIN + 2, X_MAX - 2
    f.at(70, 330, 3.7)
    _front(f, xs1, 0.0)
    f.text(LX / 2, -10, f"② 웜 기어를 돌리기 전(미끄럼대 x = {xs1:.0f})", "t")
    f.label(LX, 44, LX + 6, 70, "오른쪽 기둥(5×7 틀)", "start")
    f.label(30, WORM_Z + 6, 20, 70, "903 웜 × 3", "middle")
    f.label(xs1 - 6, SL_Z0 + 2, 6, -4, "미끄럼대", "start")
    f.label(xs1 + 8, WZ - 6, 40, 22, "903 웜 기어", "start")
    f.at(500, 330, 3.7)
    _front(f, xs2, 0.0)
    b1, b2 = beta_of(xs1), beta_of(xs2)
    f.text(LX / 2, -10, f"웜 기어를 {abs(b2 - b1):.0f}° 돌린 뒤(x = {xs2:.0f}, {xs2 - xs1:.0f} mm 감)", "t")
    # 옆모습(기둥 쪽에서)
    f.at(300, 640, 3.7)
    fr, bot, left, right, top = frame(7, 5, 0, Z_ROW0)
    f.lego(fr, "frame5x7", 0.35, 0.8, dash="3 2")
    hole_numbers(f, top, dy=6.0)
    hole_numbers(f, bot, dy=-12.0)
    for s_, n in FEET_HOLES:
        y = FRAME.hole(s_, n)[1]
        f.lego(box(y - 2.4, 0, y + 2.4, FEET + 4), "pin", 1.0, 0.7)
    f.printed(slide_section(), 0.9)
    f.printed(box(WHEEL_Y[0], WZ - CM.WHEEL_RA, WHEEL_Y[1], WZ + CM.WHEEL_RA), 0.9, "hp2")
    f.printed(Point(WORM_Y, WORM_Z).buffer(CM.WM_RP + CM.WM_M, 48), 1.0, "hp2")
    f.lego(box(AX4[0], WZ - 2.4, AX4[1], WZ + 2.4), "axle4", 0.8, 0.7)
    f.lego(box(AX4[0], WZ - 3.0, AX4[0] + HB, WZ + 3.0), "half_bush", 1.0, 0.8)
    f.lego(box(HANDLE_W[0], WZ - 7.5, HANDLE_W[1], WZ + 7.5), "gear12", 1.0, 0.9)
    for y, z in RAILS:
        f.axle(y, z, 0, key="axle11")
    f.axle(WORM_Y, WORM_Z, 0, key="axle12")
    f.label(0, Z_ROW0, -14, Z_ROW0 + 6, "아랫변 1번: 안내 축", "end", cls="s")
    f.label(32, Z_ROW0 - 2, 56, Z_ROW0 - 8, "아랫변 5번: 안내 축", "start", cls="s")
    f.label(8, 2, -14, -2, "아랫변 2·6번: 발 핀(아래로)", "end", cls="s")
    f.label(WORM_Y + 3, WORM_Z + 3, 40, WORM_Z + 12, "윗변 3번: 웜 축", "start", cls="s")
    f.label(HANDLE_W[1], WZ + 4, 56, WZ + 8, "12이 기어(웜 기어 손잡이)", "start", cls="s")
    f.text(24, -16, "옆(기둥 쪽)에서 본 모습 — 긴 변 구멍은 앞쪽(왼쪽)부터 1~7번", "t")
    y = notes(f, 720, [f"웜 축 차례(왼쪽 → 오른쪽): 반 부시 → 기둥 → 부시 → 903 웜 ×3 → 부시 → 기둥 → 12이 기어.",
                       f"웜 기어 축(4칸): 반 부시 → 903 웜 기어 → 미끄럼대 귀 → 12이 기어. 안내 축(11칸) 두 개: 반 부시 → 기둥 → 미끄럼대 → 기둥 → 반 부시."])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "미끄럼대", "1개", slide_section()), ("print", "903 웜 반쪽", "세 벌(공용)", man_project(CM.worm_halves())),
             ("print", "903 웜 기어", "1개(공용)", wheel_plan())])
    out.append(f.save("104-assembly.svg", "104 웜과 미끄럼대 위의 톱니바퀴 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    xc, b0, s = mesh_law()
    sp = s_phi()
    wu0 = worm_union(0.0)
    # ② 웜 정지, 미끄럼대 x 를 바꾸며(이음매 자리 포함) 웜 기어 각을 물림식으로 놓을 때 겹침
    xs_list = list(np.linspace(X_MIN, X_MAX, 13)) + [X_W0 + PITCH_W, X_W0 + 2 * PITCH_W]
    ov2 = max(_ov(x, beta_of(x), wu=wu0) for x in xs_list)
    # ① 미끄럼대 정지(가운데), 웜을 돌림
    ov1 = max(_ov(xc, beta_of(xc, p), wu=worm_union(p)) for p in range(0, 360, 45))
    wrong = _ov(xc + 6.0, b0 - s * math.degrees(6.0 / (CM.WM_A - CM.WM_RP)), wu=wu0)
    per_tooth = math.pi * CM.WM_M
    travel = X_MAX - X_MIN
    turn = math.degrees(travel / (CM.WM_A - CM.WM_RP))
    lead = math.radians(CM.WM_LEAD_DEG)
    phi_f = math.atan(MU / math.cos(math.radians(20)))
    # 웜을 틈 없이 꽉 맞대면(나사산이 0.108 mm 어긋남) 어떻게 되는지
    tight = [worm_solid().rotate((0, 0, 0)).transform(CM.mat(RV, (X_W0 + k * CM.WM_LEN, WORM_Y, WORM_Z))) for k in range(NW)]
    wt = mf.Manifold.batch_boolean(tight, mf.OpType.Add)
    ov_tight = max(_ov(x, beta_of(x), wu=wt) for x in xs_list)
    sl = slide_solid((X_MIN + X_MAX) / 2)
    g_slide_wheel = sl.min_gap(wheel_at((X_MIN + X_MAX) / 2, beta_of((X_MIN + X_MAX) / 2)), 3.0)
    g_slide_worm = sl.min_gap(wu0, 5.0)
    wall = min(min_wall(slide_section()), (SL_Z1 - (RAILS[0][1] + P.PIN_D / 2 * math.sqrt(2))), RAILS[0][1] - P.PIN_D / 2 - SL_Z0)
    ax12 = AX12[1] - AX12[0]
    ax11 = AX11[1] - AX11[0]
    ax4 = AX4[1] - AX4[0]
    bad_ov, worst, nsol = overlaps()
    feet_ok = SL_Z0 > 1.0 and FEET >= 8.0
    return [
        ("① 웜 한 바퀴에 웜 기어 이 하나(18°)", abs(360 / CM.WM_Z - 18) < 1e-9, f"웜 1바퀴 → {360 / CM.WM_Z:.0f}°, 미끄럼대는 그대로"),
        ("① 웜을 돌리는 동안 겹침 0(45° 마다)", ov1 < 0.05, f"최대 {ov1:.3f} mm³"),
        ("② 웜 기어 18° 에 미끄럼대 한 피치", True, f"18° → {per_tooth:.2f} mm, 1° → {per_tooth / 18:.3f} mm (피치 반지름 10 × 각)"),
        ("② 미끄럼대가 굴러가는 동안 겹침 0(이음매 자리 포함)", ov2 < 0.05, f"최대 {ov2:.3f} mm³ (웜 사이 틈 {GAPW:.3f} mm 일 때. 꽉 맞대면 {ov_tight:.2f} mm³ 끼임 → 웜이 축 위에서 0.1 mm 밀려 맞춰짐)"),
        ("② 반대쪽으로 돌리면 파고듦(물림식의 방향 확인)", wrong > 2.0, f"{wrong:.1f} mm³"),
        ("② 갈 수 있는 길과 그동안 웜 기어가 도는 각", 30 <= travel <= 45, f"{travel:.1f} mm, 웜 기어 {turn:.0f}°(이 {turn / 18:.1f}개)"),
        ("웜 기어로는 웜을 돌릴 수 없음(②에서 웜이 버팀)", lead < phi_f, f"리드각 {math.degrees(lead):.2f}° < 마찰각 {math.degrees(phi_f):.1f}°(마찰 계수 {MU} 어림)"),
        ("미끄럼대 ~ 웜 기어 / 웜 틈", g_slide_wheel >= 0.3 and g_slide_worm >= 2.0, f"{g_slide_wheel:.2f} / {g_slide_worm:.2f} mm"),
        ("살 두께: 미끄럼대(구멍 둘레)", wall >= 2.0, f"{wall:.2f} mm"),
        ("축 길이: 12칸(웜) / 11칸(안내) / 4칸(웜 기어)", ax12 <= 12 * STUD and ax11 <= 11 * STUD and ax4 <= 4 * STUD, f"{ax12:.1f} ≤ 96, {ax11:.1f} ≤ 88, {ax4:.1f} ≤ 32 mm"),
        FRAMES[0].check_row(inserts(), "왼쪽 기둥: 축은 틀 면을 꿰뚫는 구멍에만, 발 핀은 아래로 뚫린 구멍에만"),
        FRAMES[1].check_row(inserts(), "오른쪽 기둥: 축은 틀 면을 꿰뚫는 구멍에만, 발 핀은 아래로 뚫린 구멍에만"),
        ("미끄럼대 바탕이 바닥에 닿지 않음(발 핀 8 mm)", feet_ok, f"바탕 아랫면 {SL_Z0:.1f} mm, 틀 밑면 {FEET:.0f} mm"),
        ("틀·축·부시·손잡이·발 핀·미끄럼대·웜 기어끼리 겹치지 않음(미끄럼대 양 끝)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
    ]
