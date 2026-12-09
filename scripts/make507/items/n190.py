# 190 나사 클램프 — 손잡이(20이 기어)로 세운 나사(공용 904 나사 막대 + 레고 축)를 돌리면, 기둥에 고정한 너트(공용 904) 속에서 나사가 올라가
# 끝의 부시가 지레(5칸 빔) 꼬리를 밀어 올린다. 지레는 받침점(T 빔 두 개가 받친 가로 축) 둘레로 돌아, 반대쪽 끝이 작업대 위 나무 조각(5칸 빔)을 눌러 잡는다.
# 설계표: docs/mm507-sheets/190.md (책: 나사가 지레 꼬리의 구멍을 지나 끝이 모루를 눌러 꼬리를 밀어 올림 — 여기서는 너트가 고정, 나사가 올라가 꼬리를 민다. 상대 운동은 같다)
# 새로 뽑는 부품 없음: 나사 막대·너트 = 공용 904. 받침점은 상자 속 T 빔(검정) 두 개가 받친다(031 과 같은 방법).
# 틀 구멍(Studio 부품 자료 64179, holes.py): 눕힌 5×7 틀에서 위아래로 뚫린 구멍은 긴 변 1·3·5·7번뿐이고, 짧은 변 2·3·4번은 옆 구멍이다.
#   그래서 두 틀을 긴 변이 왼쪽·오른쪽으로 가게(가로로 길게) 눕혀, 앞쪽 긴 변(아랫변) 1·3·5번 = 기둥·나사 축·기둥에 쓴다(모두 위아래 구멍).
#   받침점 T 빔은 작업대 왼변·오른변(짧은 변) 2·4번 옆 구멍(x 방향)에 핀으로 단다 → T 빔 기둥 맨 위 구멍이 작업대 윗면 12 mm 위.
# 틀 좌표(mm): 왼쪽 앞 구멍 (0,0), x 0~48(아랫변 1~7번), y 0~32(왼변 1~5번), 탁자 z = 0. 아래 틀 B z 0~8, 작업대 W z 72~80.
import math

import manifold3d as mf
import numpy as np

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 190
NAME = "나사 클램프"

FT = 8.0                               # 틀 두께(LDraw 20 LDU)
BUSH, HB = 8.0, 4.0
COLS = [(0.0, 0.0), (32.0, 0.0)]       # 기둥 = 아랫변 1·5번(두 틀 모두 위아래 구멍)
SCREW = (16.0, 0.0)                    # 나사 축 = 아랫변 3번(두 틀 모두 위아래 구멍)
AXLE_LEN = 11 * STUD                   # 나사 축 = 11칸 축 88
W_TOP = AXLE_LEN - BUSH                # 작업대 윗면 80: 가장 내렸을 때 끝 부시(축 꼭대기)가 작업대에 얹힘
W_Z = (W_TOP - FT, W_TOP)              # 작업대 72 ~ 80


def _frame(z_mid):
    """긴 변이 x 로 가게 눕힌 5×7 틀: 아랫변(앞, y 0) 1~7번 = x 0~48, 왼변(x 0) 1~5번 = y 0~32"""
    return H.Frame("frame5x7", at=(48.0, 0.0, z_mid), i="+y", j="-x")


FRAME_B = _frame(FT / 2)               # 아래 틀(z 0~8)
FRAME_W = _frame(W_TOP - FT / 2)       # 작업대(z 72~80)
FRAME = FRAME_B
TB_PINS = [("왼변", 2), ("왼변", 4), ("오른변", 2), ("오른변", 4)]   # T 빔 핀 = 작업대 짧은 변 옆 구멍(x 방향)
TB_X = {"왼쪽": -STUD, "오른쪽": 48.0 + STUD}                        # T 빔 두께 가운데 x(틀 바깥에 붙음)
PIVOT = (16.0, W_Z[0] + FT / 2 + 2 * STUD)   # 받침점(y, z) = T 빔 맨 위 구멍 (16, 92)
LEVER_BOT = PIVOT[1] - 3.6             # 지레 아랫면 88.4
LEVER_Y = (SCREW[1], SCREW[1] + 4 * STUD)   # 지레 5칸 빔 1번 ~ 5번 구멍 y 0 ~ 32
LEVER_X = (SCREW[0] - T / 2, SCREW[0] + T / 2)   # 지레 두께(x) 12.1 ~ 19.9
TIP_TOP0 = AXLE_LEN                    # 가장 내렸을 때 끝 부시 윗면 = 축 꼭대기 88
WOOD_Y = LEVER_Y[1]                    # 나무 조각(5칸 빔) = 작업대 윗변(y 32) 위
WOOD_TOP = W_TOP + T                   # 87.8
GEAR_Z0 = (FT + 0.2, FT + 0.2 + T)                       # 손잡이(20이 기어) 8.2 ~ 16.0: 아래 틀 바로 위(나사 축이 아랫변 3번 구멍에 있어 틀 띠 위)
ROD_Z0 = (GEAR_Z0[1], GEAR_Z0[1] + CM.SC_LEN)             # 가장 내렸을 때 막대 16 ~ 64(손잡이 위에 얹힘)
CAP_Z0 = (ROD_Z0[1], ROD_Z0[1] + HB)                      # 막대 위 반 부시 64 ~ 68(막대가 축을 따라 올라가지 않게)
TRAVEL = W_Z[0] - CAP_Z0[1]                               # 나사를 올릴 수 있는 높이 4(1바퀴): 반 부시가 작업대 밑에 닿을 때까지
NUT_Z = (40.0, 40.0 + T)
COL_BUSH = [(NUT_Z[0] - BUSH, NUT_Z[0]), (NUT_Z[1], NUT_Z[1] + BUSH), (W_Z[0] - BUSH, W_Z[0]), (W_TOP, W_TOP + BUSH)]
GEAR_R = 10.5
PIV_AX = (TB_X["왼쪽"] - STUD / 2, TB_X["왼쪽"] - STUD / 2 + 9 * STUD)   # 받침점 9칸 축 −12 ~ 60(두 T 빔 바깥 면까지)
PIV_BUSH = [(-4.0 + BUSH * k, -4.0 + BUSH * (k + 1)) for k in range(2)] +            [(LEVER_X[1] + 0.1 + BUSH * k, LEVER_X[1] + 0.1 + BUSH * (k + 1)) for k in range(4)]   # 지레 왼쪽 부시 2, 오른쪽 4
MU = 0.3


def clamp_numbers():
    rm = CM.SC_R - CM.SC_H / 2
    lam = math.atan(CM.SC_P / (2 * math.pi * rm))
    phi = math.atan(MU / math.cos(math.radians(45)))
    r_collar = (2.4 + 3.6) / 2                 # 끝 부시가 지레 아랫면에 비비는 가운데 반지름
    k = rm * math.tan(lam + phi) + MU * r_collar
    tail, jaw = PIVOT[0] - SCREW[1], WOOD_Y - PIVOT[0]
    ideal = 2 * math.pi * GEAR_R / CM.SC_P * tail / jaw
    real = GEAR_R / k * tail / jaw
    return dict(ideal=ideal, real=real, lead=math.degrees(lam), phi=math.degrees(phi), tail=tail, jaw=jaw)


def lever_side(tilt=0.0):
    """옆에서 본 지레(5칸 빔, 가로 = y, 세로 = z): 받침점(3번 구멍) 둘레로 tilt(°, 반시계 = 꼬리가 올라감) 돌린 것"""
    g, _ = beam(5, -2 * STUD, 0)
    return mv(rot(g, -tilt, 0, 0), *PIVOT)


def tbeam_side():
    """옆(x 방향)에서 본 T 빔(가로 = y, 세로 = z): 가로대 y 8~24(작업대 두께 가운데), 기둥 y 16 이 받침점까지"""
    zb = W_Z[0] + FT / 2
    g = unary_union([LineString([(8, zb), (24, zb)]).buffer(3.6, 32), LineString([(16, zb), (16, PIVOT[1])]).buffer(3.6, 32)])
    return g.difference(unary_union([Point(y, z).buffer(2.45, 32) for y, z in ((8, zb), (16, zb), (24, zb), (16, zb + 8), (16, PIVOT[1]))]))


PARTS = []   # 새로 뽑는 부품 없음(공용 904)

GUIDE = dict(
    principle="손잡이로 나사를 돌리면 고정된 너트 속에서 나사가 한 바퀴에 4 mm 올라가요. 나사 끝 부시가 지레의 꼬리를 밀어 올리면, "
              "지레는 받침점 둘레로 돌아 반대쪽 끝이 나무 조각을 꽉 눌러요. 손을 놓아도 나사가 거꾸로 돌지 않아 꽉 잡은 채로 있어요.",
    lego=[("frame5x7", 2, "아래 틀·작업대"), ("axle12", 2, "기둥"), ("axle11", 1, "나사 축"), ("axle9", 1, "받침점 축"),
          ("bush", 15, "기둥 8, 나사 끝 1, 받침점 축 6"), ("half_bush", 1, "막대 위"), ("gear20", 1, "손잡이"), ("beam5", 2, "지레·나무 조각"),
          ("tbeam_dark", 2, "받침점"), ("pin", 4, "T 빔")],
    steps=[
        "5×7 틀(검정) 하나를 긴 변이 앞뒤에 오게(가로로 길게) 탁자에 눕혀요(아래 틀). 앞쪽 긴 변(아랫변) 구멍은 왼쪽부터 1~7번이고, 1·3·5·7번이 위아래로 뚫린 구멍이에요. "
        "12칸 축(빨강) 두 개를 아랫변 1번·5번에 끝까지 꽂아 세워요(기둥).",
        "두 기둥에 부시(연회색)를 하나씩 끼워 높이 32~40 mm 에 두고, 공용 904 너트의 두 귀를 기둥에 꿰어 얹은 뒤 부시를 하나씩 더 끼워 너트를 고정해요.",
        "904 나사 막대를 너트에 위에서 돌려 넣고, 11칸 축(노랑)을 막대에 위에서 꿰면서 막대 아래로 나온 축에 20이 기어(손잡이)를 끼워요. 축 끝을 아래 틀 아랫변 3번 구멍에 꽂고, 막대 위에 반 부시(노랑)를 끼워 막아요.",
        "두 기둥에 부시를 하나씩 더 끼워 높이 64~72 mm 에 두고, 다른 5×7 틀(작업대)의 아랫변 1·3·5번 구멍을 두 기둥과 나사 축에 꿰어 얹어요. 작업대 위 기둥과 나사 축 꼭대기에 부시를 끼워요.",
        "작업대 왼변·오른변(짧은 변) 2번·4번 옆 구멍에 핀(검정)을 바깥에서 꽂고 T 빔(검정) 두 개를 끼워 기둥이 위로 서게 해요. 9칸 축(연회색)을 왼쪽 T 빔 맨 위 구멍에 꽂고 "
        "부시 2개 → 5칸 빔(지레)의 3번 구멍 → 부시 4개 차례로 꿰어 오른쪽 T 빔까지 밀어요. 지레 1번 쪽 끝이 나사 끝 부시 위에 오고, 5번 쪽 끝 아래 작업대 윗변 위에 나무 조각(다른 5칸 빔)을 놓아요. "
        "손잡이를 위에서 볼 때 반시계로 돌려 조여요.",
    ],
    ask=["손잡이를 반 바퀴 돌리면 나사 끝은 몇 mm 올라가고, 나무 조각을 누르는 지레 끝은 몇 mm 내려갈까요?",
         "받침점을 나무 조각 쪽으로 더 옮기면 누르는 힘은 어떻게 될까요? 지레 끝이 움직이는 거리는요?"],
    note="새로 뽑을 것은 없어요. 공용 904 나사 막대·너트를 세워서 뽑아 써요. 기둥의 부시는 마찰로만 잡혀 있으니 너무 세게 조이지 말아요. "
         "풀 때는 지레의 나무 쪽 끝을 손으로 들어 올려요. 틀의 짧은 변 가운데 구멍은 옆으로 뚫린 구멍이라, 기둥·나사 축은 긴 변의 1·3·5번 구멍에 세워요.",
    common=["904"],
    simplify=["책은 나사가 지레 꼬리의 구멍을 지나 끝이 모루를 누르고, 그 힘으로 꼬리가 올라가요. 여기서는 너트를 기둥에 고정하고 나사가 올라가 끝의 부시로 꼬리를 밀어요. 나사와 지레가 서로 움직이는 모습은 같아요.",
              "책의 굽은 주철 지레와 삼각 눌림쇠 대신 곧은 5칸 빔을 써요. 받침점이 가운데라 나사 쪽 팔과 누르는 쪽 팔의 길이가 16 mm 로 같아요(책은 거의 같음).",
              "책의 받침점 뺨 대신 T 빔 두 개의 기둥 맨 위 구멍이 받침점 축을 받쳐요. 지레는 축 위의 부시들 사이에 끼여 제자리에 있어요.",
              "책의 손잡이 막대 대신 20이 기어를 손잡이로 돌려요. 기둥 사이라 큰 손잡이를 달 수 없어서 힘이 커지는 배수가 책보다 작아요."],
)


def inserts_b():
    return [(f"기둥 x{x:.0f}", (x, y), "z") for x, y in COLS] + [("나사 축", SCREW, "z")]


def inserts_w():
    out = inserts_b()
    for side, n in TB_PINS:
        p = FRAME_W.hole(side, n)
        out.append((f"T 빔 핀 {side} {n}번", (p[0] + (-4 if p[0] < 24 else 4), p[1], p[2]), "x"))   # 반쯤 나온 핀 가운데
    return out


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


RX = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]   # 옆모습(가로 y, 세로 z)을 x 로 밀어낸 입체: (y, z, x) → (x, y, z)


def _side_solid(g, x0, x1):
    return CM.cross_section(g).extrude(x1 - x0).transform(CM.mat(RX, (x0, 0, 0)))


def lever_solid():
    """지레(5칸 빔, 누운 자세): 구멍 축 x, 구멍 y 0·8·16·24·32, 높이 z = 받침점"""
    g = LineString([(LEVER_Y[0], PIVOT[1]), (LEVER_Y[1], PIVOT[1])]).buffer(3.6, 32).difference(
        unary_union([Point(y, PIVOT[1]).buffer(2.45, 32) for y in np.arange(LEVER_Y[0], LEVER_Y[1] + 1, STUD)]))
    return _side_solid(g, *LEVER_X)


def solids(lift=0.0):
    sx, sy = SCREW
    out = [("아래 틀", frame_solid(FRAME_B)), ("작업대", frame_solid(FRAME_W))]
    for x, y in COLS:
        out.append((f"기둥 x{x:.0f}", _cyl((x, y, 0), "z", 0.0, 12 * STUD, 2.4)))
        out += [(f"기둥 x{x:.0f} 부시 z{a:.0f}", _cyl((x, y, 0), "z", a, b, 3.6, 2.45)) for a, b in COL_BUSH]
    nut = CM.prism(CM.nut_plan_outer(), *NUT_Z) - _cyl((0, 0, 0), "z", NUT_Z[0] - 1, NUT_Z[1] + 1, CM.SC_R + CM.SC_CLEAR)
    out.append(("904 너트", nut.translate((sx, sy, 0))))
    out.append(("11칸 축", _cyl((sx, sy, 0), "z", lift, AXLE_LEN + lift, 2.4)))
    out.append(("904 나사 막대", _cyl((sx, sy, 0), "z", ROD_Z0[0] + lift, ROD_Z0[1] + lift, CM.SC_R - CM.SC_H, 2.45)))
    out.append(("20이 기어", _cyl((sx, sy, 0), "z", GEAR_Z0[0] + lift, GEAR_Z0[1] + lift, GEAR_R, 2.45)))
    out.append(("막대 위 반 부시", _cyl((sx, sy, 0), "z", CAP_Z0[0] + lift, CAP_Z0[1] + lift, 3.6, 2.45)))
    out.append(("끝 부시", _cyl((sx, sy, 0), "z", TIP_TOP0 - BUSH + lift, TIP_TOP0 + lift, 3.6, 2.45)))
    for k, xc in TB_X.items():
        out.append((f"{k} T 빔", _side_solid(tbeam_side(), xc - 3.9, xc + 3.9)))
    for side, n in TB_PINS:
        p = FRAME_W.hole(side, n)
        x0 = p[0] - 12 if p[0] < 24 else p[0] - 4
        out.append((f"T 빔 핀 {side} {n}번", _cyl(p, "x", x0, x0 + 16, 2.4)))
    if lift == 0.0:          # 지레·나무 조각은 조이기 전 자세에서만 잼(조이면 일부러 닿음)
        out.append(("지레", lever_solid()))
        wood = LineString([(0, WOOD_Y), (32, WOOD_Y)]).buffer(3.6, 32).difference(
            unary_union([Point(x, WOOD_Y).buffer(2.45, 32) for x in range(0, 33, 8)]))
        out.append(("나무 조각", CM.prism(wood, W_TOP, WOOD_TOP)))
    out.append(("받침점 9칸 축", _cyl((0, *PIVOT), "x", *PIV_AX, 2.4)))
    out += [(f"받침점 부시 x{a:.0f}", _cyl((0, *PIVOT), "x", a, b, 3.6, 2.45)) for a, b in PIV_BUSH]
    return out


def overlaps():
    bad, worst = [], 0.0
    for lift in (0.0, TRAVEL):
        sol = solids(lift)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                v = (sol[i][1] ^ sol[j][1]).volume()
                worst = max(worst, v)
                if v > 0.05:
                    bad.append(f"{sol[i][0]}↔{sol[j][0]} {v:.2f}" + (" (나사 올림)" if lift else ""))
    return bad, worst, len(sol)


# ═════════════ 그림 ═════════════
def _rod_side():
    sil = man_project(CM.screw_rod().rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    return mv(sil, -x0, -(y0 + y1) / 2)


def _side(f, lift=0.0, tilt=0.0):
    """오른쪽 옆에서 본 모습: 가로 = y(앞이 왼쪽), 세로 = 높이 z. 오른쪽 T 빔이 가장 가까움"""
    sy = SCREW[1]
    f.lego(box(-4, 0, 36, FT), "frame5x7", 0.95)
    f.lego(box(-4, W_Z[0], 36, W_Z[1]), "frame5x7", 0.95)
    f.lego(box(sy - 2.4, 0, sy + 2.4, 12 * STUD), "axle12", 0.6, 0.8)
    for z0, z1 in COL_BUSH:
        f.lego(box(sy - 3.6, z0, sy + 3.6, z1), "bush", 0.7, 0.8)
    f.printed(box(sy - 10, NUT_Z[0], sy + 10, NUT_Z[1]))
    f.lego(box(sy - 2.4, lift, sy + 2.4, AXLE_LEN + lift), "axle11", 1.0, 0.8)
    f.lego(box(sy - GEAR_R, GEAR_Z0[0] + lift, sy + GEAR_R, GEAR_Z0[1] + lift), "gear20", 1.0, 0.9)
    f.printed(mv(rot(_rod_side(), 90, 0, 0), sy, ROD_Z0[0] + lift), 1.0, "hp2")
    f.lego(box(sy - 3.6, CAP_Z0[0] + lift, sy + 3.6, CAP_Z0[1] + lift), "half_bush", 1.0, 0.8)
    f.lego(box(sy - 3.6, TIP_TOP0 - BUSH + lift, sy + 3.6, TIP_TOP0 + lift), "bush", 1.0, 0.8)
    f.lego(box(WOOD_Y - 3.6, W_TOP, WOOD_Y + 3.6, WOOD_TOP), "beam5", 0.95)
    f.lego(lever_side(tilt), "beam5", 0.95, 1.1)
    f.lego(tbeam_side(), "tbeam_dark", 0.55, 0.9)
    f.axle(*PIVOT, 45, key="axle9")


def draw():
    out = []
    cn = clamp_numbers()
    f = Fig(820, 500)
    f.text(20, 32, "190 쓰는 출력 부품 — 새로 뽑을 것 없음 (공용 904 나사 막대·너트)", "h", "start", px=True)
    f.at(70, 150, 5.0)
    f.printed(_rod_side())
    f.dimension(0, -8.5, CM.SC_LEN, -8.5, f"길이 {CM.SC_LEN:.0f}", (0, 15))
    f.text(CM.SC_LEN / 2, 10, "공용 904 나사 막대 — 1개 (피치 4)", "s")
    f.at(470, 150, 3.6)
    f.printed(CM.nut_plan_outer().difference(Point(0, 0).buffer(CM.SC_R - CM.SC_H + CM.SC_CLEAR, 96)))
    f.text(0, 14, "공용 904 너트 — 1개(기둥에 고정)", "s")
    f.at(700, 190, 3.0)
    f.lego(mv(tbeam_side(), -16, -PIVOT[1] + 10), "tbeam_dark", 1.0)
    f.text(0, -16, "T 빔(검정) 두 개 = 받침점", "s")
    f.text(0, -21, "맨 위 구멍에 9칸 축", "s")
    notes(f, 300, [f"손잡이 한 바퀴: 나사 끝 {CM.SC_P:.0f} mm ↑ → 지레가 받침점 둘레로 돌아 반대쪽 끝 {CM.SC_P * cn['jaw'] / cn['tail']:.0f} mm ↓ (두 팔 {cn['tail']:.0f} : {cn['jaw']:.0f}).",
                   f"마찰이 없다면 누르는 힘 = 손잡이(20이 기어 둘레) 힘 × {cn['ideal']:.0f}. 나사산·부시 마찰(계수 {MU} 어림)을 넣으면 약 {cn['real']:.1f}배.",
                   f"나사 리드각 {cn['lead']:.1f}°가 마찰각 {cn['phi']:.0f}°보다 작아서 손을 놓아도 풀리지 않아요.",
                   "새로 뽑을 것은 없어요."], x=20)
    out.append(f.save("190-parts.svg", "190 나사 클램프 부품 그림"))

    f = Fig(900, 820)
    f.text(20, 32, "190 조립 — 왼쪽: 오른쪽 옆에서 본 모습(조인 자세, 앞이 왼쪽), 오른쪽: 작업대(위 틀)를 위에서 본 모습", "h", "start", px=True)
    lift = (LEVER_BOT - TIP_TOP0) + (LEVER_BOT - WOOD_TOP)
    tilt = math.degrees(math.atan((LEVER_BOT - WOOD_TOP) / cn["jaw"]))
    f.at(250, 580, 4.0)
    _side(f, lift, tilt)
    f.label(LEVER_Y[0] - 3.6, PIVOT[1] - 2, -24, 108, "지레(5칸 빔)", "end")
    f.label(PIVOT[0], PIVOT[1], 30, 114, "받침점 = T 빔 맨 위 구멍 + 9칸 축", "start")
    f.label(WOOD_Y + 3.6, W_TOP + 4, 48, 96, "나무 조각(5칸 빔)", "start")
    f.label(36, W_Z[0] + 4, 48, 76, "작업대(위 틀)", "start")
    f.label(SCREW[1] - 3.6, TIP_TOP0 - 4 + lift, -24, 92, "나사 끝 부시", "end")
    f.label(SCREW[1] + 10, (NUT_Z[0] + NUT_Z[1]) / 2, 48, 46, "904 너트(기둥에 부시로 고정)", "start")
    f.label(SCREW[1] + 3, 30, 48, 28, "904 나사 막대(11칸 축)", "start")
    f.label(SCREW[1] + GEAR_R, 12, 48, 10, "20이 기어 손잡이", "start")
    f.label(36, 4, 48, -4, "아래 틀", "start")
    f.label(SCREW[1] - 3.6, 60, -24, 60, "기둥(12칸 축)", "end")
    f.at(660, 400, 3.4)
    fr, bot, left, right, top = frame(7, 5, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    for xc in TB_X.values():
        f.lego(box(xc - 3.9, 4.4, xc + 3.9, 27.6), "tbeam_dark", 0.9)
    f.lego(box(PIV_AX[0], PIVOT[0] - 2.4, PIV_AX[1], PIVOT[0] + 2.4), "axle9", 0.9, 0.8)
    for a, b in PIV_BUSH:
        f.lego(box(a, PIVOT[0] - 3.6, b, PIVOT[0] + 3.6), "bush", 0.9, 0.8)
    f.lego(box(-3.6, WOOD_Y - 3.6, 35.6, WOOD_Y + 3.6), "beam5", 0.5)
    f.lego(box(LEVER_X[0], LEVER_Y[0] - 3.6, LEVER_X[1], LEVER_Y[1] + 3.6), "beam5", 0.9)
    for x, y in COLS:
        f.axle(x, y, 0, key="axle12")
    f.axle(*SCREW, 0, key="axle11")
    hole_numbers(f, bot, dy=-7.5)
    f.text(24, -15, "작업대(위 틀) 위에서 본 모습 — 아랫변 1·3·5번 = 기둥·나사·기둥", "s")
    f.text(24, -20, "T 빔 = 왼변·오른변 2·4번 옆 구멍에 핀", "s")
    y = notes(f, 660, [f"조이기: 손잡이를 위에서 볼 때 반시계로 1/4 바퀴쯤 돌리면 나사 끝이 꼬리에 닿고(틈 {LEVER_BOT - TIP_TOP0:.1f} mm), 지레 끝이 나무 조각에 닿아요(틈 {LEVER_BOT - WOOD_TOP:.1f} mm).",
                       f"누르는 힘: 손잡이 둘레 힘의 약 {cn['real']:.1f}배(마찰 없으면 {cn['ideal']:.0f}배). 손을 놓아도 나사는 거꾸로 돌지 않아요.",
                       "기둥(12칸 축) 차례(아래 → 위): 아래 틀 → 부시 → 너트 귀 → 부시 → 부시 → 작업대 → 부시.",
                       "받침점 축(9칸) 차례(왼쪽 → 오른쪽): 왼쪽 T 빔 → 부시 2 → 지레 3번 구멍 → 부시 4 → 오른쪽 T 빔."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "904 나사 막대", "1개(공용)", _rod_side()), ("print", "904 너트", "1개(공용)", CM.nut_plan_outer())])
    out.append(f.save("190-assembly.svg", "190 나사 클램프 조립 그림"))
    return out


def check():
    cn = clamp_numbers()
    rod, nutp = CM.screw_axial_profiles()
    gap = rod.distance(nutp)
    to_clamp = (LEVER_BOT - TIP_TOP0) + (LEVER_BOT - WOOD_TOP) * cn["tail"] / cn["jaw"]
    gear_col = CM.NUT_EAR - GEAR_R - 2.4
    rod_in_nut = ROD_Z0[0] + TRAVEL <= NUT_Z[0] and ROD_Z0[1] >= NUT_Z[1]
    tb_hole = W_Z[0] + FT / 2 + 2 * STUD
    stack = PIV_BUSH[1][1] <= LEVER_X[0] and PIV_BUSH[2][0] >= LEVER_X[1] and abs(PIV_BUSH[0][0] - (TB_X["왼쪽"] + 4)) < 1e-9 \
        and abs(PIV_BUSH[-1][1] - (TB_X["오른쪽"] - 4)) < 0.15
    bad_ov, worst, nsol = overlaps()
    return [
        ("손잡이 한 바퀴에 나사 끝이 올라가는 거리 = 피치", True, f"{CM.SC_P:.0f} mm → 지레 끝 {CM.SC_P * cn['jaw'] / cn['tail']:.0f} mm 내려감(팔 {cn['tail']:.0f} : {cn['jaw']:.0f})"),
        ("누르는 힘의 배수(마찰 없을 때)", True, f"2π × {GEAR_R} ÷ {CM.SC_P:.0f} × ({cn['tail']:.0f}/{cn['jaw']:.0f}) = {cn['ideal']:.1f}배"),
        ("누르는 힘의 배수(마찰 넣은 어림)", 1.5 <= cn["real"] <= 8, f"약 {cn['real']:.1f}배(나사산 마찰 + 끝 부시가 지레에 비비는 마찰, 계수 {MU})"),
        ("손을 놓아도 풀리지 않음", cn["lead"] < cn["phi"], f"리드각 {cn['lead']:.1f}° < 마찰각 {cn['phi']:.1f}°"),
        ("조이기 전 틈(끝 부시 ↔ 꼬리, 지레 끝 ↔ 나무)", 0 < LEVER_BOT - TIP_TOP0 < 1 and 0 < LEVER_BOT - WOOD_TOP < 1.5,
         f"{LEVER_BOT - TIP_TOP0:.1f} mm, {LEVER_BOT - WOOD_TOP:.1f} mm → 나사 {to_clamp:.1f} mm(약 {to_clamp / CM.SC_P:.2f}바퀴) 올리면 닿음"),
        ("나사를 올릴 수 있는 높이 안에서 조임", to_clamp < TRAVEL, f"{to_clamp:.1f} < {TRAVEL:.0f} mm(1바퀴 안)"),
        ("막대가 늘 너트를 지남", rod_in_nut, f"막대 {ROD_Z0[0]:.0f}~{ROD_Z0[1]:.0f}(+{TRAVEL:.0f}), 너트 {NUT_Z[0]:.0f}~{NUT_Z[1]:.1f} mm"),
        ("막대 위 반 부시가 작업대에 닿기 전에 조임", CAP_Z0[1] + TRAVEL <= W_Z[0] + 1e-9 and to_clamp < TRAVEL, f"반 부시 윗면 {CAP_Z0[1]:.0f} + 올림 {TRAVEL:.0f} ≤ 작업대 아랫면 {W_Z[0]:.0f} mm"),
        ("나사산 틈(904 막대 ↔ 너트)", 0.3 < gap < 0.5, f"{gap:.3f} mm"),
        ("너트 귀 = 기둥(아랫변 1·5번, 나사에서 ±16)", all(abs(abs(x - SCREW[0]) - CM.NUT_EAR) < 1e-9 and y == SCREW[1] for x, y in COLS), "귀 사이 32 mm"),
        FRAME_B.check_row(inserts_b(), "아래 틀: 세운 축은 위아래 구멍에만"),
        FRAME_W.check_row(inserts_w(), "작업대: 세운 축은 위아래 구멍에만, T 빔 핀은 x 방향 옆 구멍에만"),
        ("T 빔 맨 위 구멍 높이 = 받침점", abs(tb_hole - PIVOT[1]) < 1e-9, f"옆 구멍 z {W_Z[0] + FT / 2:.0f} + 두 칸 16 = {tb_hole:.0f}"),
        ("받침점 축 위 차례(T 빔 → 부시 2 → 지레 → 부시 4 → T 빔)", stack, f"부시 {PIV_BUSH[0][0]:.0f}~{PIV_BUSH[1][1]:.0f}, 지레 {LEVER_X[0]:.1f}~{LEVER_X[1]:.1f}, 부시 {PIV_BUSH[2][0]:.0f}~{PIV_BUSH[-1][1]:.0f}"),
        ("틀·기둥·부시·너트·막대·기어·T 빔·지레끼리 겹치지 않음(가장 내림·2바퀴 올림)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("손잡이(20이 기어) ↔ 기둥 / 아래 틀", gear_col >= 1.0 and GEAR_Z0[0] - FT >= 0.1, f"{gear_col:.1f} mm / {GEAR_Z0[0] - FT:.1f} mm (기둥 부시는 손잡이보다 위: {COL_BUSH[0][0]:.0f} > {GEAR_Z0[1] + TRAVEL:.0f} mm)"),
        ("11칸 축 길이(가장 내리면 축 끝이 아래 틀 구멍 바닥)", abs(AXLE_LEN - TIP_TOP0) < 1e-9, f"{AXLE_LEN:.1f} mm, 아래 0 ~ 위 {TIP_TOP0:.1f}"),
        ("12칸 축(기둥) 길이", COL_BUSH[-1][1] <= 12 * STUD, f"작업대 위 부시 윗면 {COL_BUSH[-1][1]:.1f} ≤ 96 mm"),
        ("9칸 축(받침점) 길이 = 두 T 빔 바깥 면 사이", abs((PIV_AX[1] - PIV_AX[0]) - (TB_X['오른쪽'] - TB_X['왼쪽'] + STUD)) < 1e-9, f"{PIV_AX[0]:.0f} ~ {PIV_AX[1]:.0f} mm"),
    ]
