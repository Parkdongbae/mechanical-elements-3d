# 430 위타식 물레방아 — 출력만으로 만들기(물 대신 둥근 추)
# 홈통 위에 둥근 추(출력한 짧은 원기둥)를 하나 올리면 홈통을 굴러 끝에서 떨어져 바퀴 꼭대기 오른쪽 물통에 담겨요.
# 오른쪽 물통만 무거워져 바퀴가 시계 방향으로 돌고, 물통이 아래로 기울면 추가 저절로 굴러 나와 받이에 떨어져요.
# 손은 바퀴를 돌리지 않아요. 바퀴를 돌리는 것은 추의 무게예요.
# 원본(src/mm507/models/m430.ts, docs/mm507-sheets/430.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 바퀴 각 a(도)는 반시계가 +(도는 쪽은 시계 방향이라 a 가 작아짐).
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, MultiPoint, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import checks_plate as PL  # noqa: E402
import stage as ST  # noqa: E402

NO = 430
NAME = "위타식 물레방아"
MODEL = "m430"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_C = "K8"                                             # 바퀴 축
H_LOW = ["D3", "F3", "P3", "R3"]
H_PEG = [*H_LOW, "C14", "D15", "H14", "O15", "Q14", "R15"]      # 홈통 틀(아래 4, 위 6)
C = K.hole(H_C)                                        # (0, 90)

# 바퀴(축이 원점)
N_B = 8                                                # 물통 수
R_SOLE_I, R_SOLE, R_DISC = 19.6, 22.0, 40.0
R_M, R_L, LIP = 35.0, 44.0, 18.0                       # 칸막이 꺾임, 끝, 끝이 앞으로 젖힌 각
W_S, W_M, W_L = 4.5, 3.0, 2.2                          # 칸막이 반두께(뿌리, 꺾임, 끝)
R_TIP = R_L + W_L                                      # 바퀴에서 가장 먼 곳 46.2
R_HUB = 8.0

# 추
R_W, L_W = 7.5, 22.0

# ═════════════════ 앞뒤 ═════════════════
Z_PL = 2.6                                             # 홈통 틀 바탕 판
Z_PAD = 4.0                                            # 축 둘레 턱
Z_B = 4.2                                              # 바퀴 뒷면
Z_BD = 6.2                                             # 바퀴 뒷판 앞면
Z_T = 20.2                                             # 칸막이 앞면
Z_HUB = 17.0                                           # 굴대 통 앞면
ZR0, ZR1 = Z_HUB + 0.1, Z_HUB + 2.1                    # 축 고리
ZW0, ZW1 = 6.3, 6.3 + L_W                              # 추
Z_BOSS = 9.0                                           # 꼬치 끝을 감싸는 자리
Z_CB = 6.0                                             # 홈통 뒷벽
Z_CH = 31.0                                            # 홈통 바닥·벽 앞 끝
SK_AX, SK_PEG = 25, 15

# ═════════════════ 홈통 ═════════════════
SLOPE = 8.0
TAN = math.tan(SLOPE * DEG)
X_LIP, Y_LIP, T_FL = 12.0, 158.0, 6.0                  # 바닥 끝(윗면), 바닥 두께
X_END, W_STOP = -52.0, 7.0
X_WALL, W_WALL = 30.0, 6.0                             # 떨어지는 추를 세워 주는 벽
Y_TOP = 182.0

# ═════════════════ 받이 ═════════════════
TX0, TX1 = -6.0, 112.0
TF0, TF1, TW = 4.0, 2.0, 3.0                           # 바닥 높이(왼쪽, 오른쪽), 바닥 위 벽
TZ_BACK, TZ_IN, TZ_END = 6.0, 29.0, 31.2

RHO, G9 = 1.24e-3, 9.81e-3
MU_AX = 0.3                                            # 대나무 꼬치와 PLA 마찰


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def mv(g, x, y):
    return affinity.translate(g, x, y)


def rot(g, a, c=(0.0, 0.0)):
    return affinity.rotate(g, a, origin=c)


def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def rot_pt(p, a):
    c, s = math.cos(a * DEG), math.sin(a * DEG)
    return (c * p[0] - s * p[1], s * p[0] + c * p[1])


def yfl(x):
    """홈통 바닥 윗면 높이"""
    return Y_LIP + (X_LIP - x) * TAN


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def teeth():
    """칸막이 8과 바닥 테(축이 원점, 각 0)"""
    out = [circ(R_SOLE, n=128).difference(circ(R_SOLE_I, n=128))]
    for k in range(N_B):
        a = 360.0 / N_B * k
        s, m, l = pol(R_SOLE - 0.5, a), pol(R_M, a), pol(R_L, a + LIP)
        for p, rp, q, rq in ((s, W_S, m, W_M), (m, W_M, l, W_L)):
            t = MultiPoint([*circ(rp, p, 48).exterior.coords, *circ(rq, q, 48).exterior.coords]).convex_hull
            out.append(t.difference(circ(R_SOLE_I, n=128)))
    return unary_union(out)


@lru_cache(None)
def back_disc():
    """뒤 원판. 바닥 테 안쪽은 살 4개만 남기고 비워 가볍게"""
    spokes = unary_union([box(-3.0, -20.0, 3.0, 20.0), box(-20.0, -3.0, 20.0, 3.0)])
    return circ(R_DISC, n=256).difference(circ(17.0).difference(circ(10.0)).difference(spokes))


def floor_outline():
    return Polygon([(X_END, yfl(X_END)), (X_LIP, Y_LIP), (X_LIP, Y_LIP - T_FL), (X_END, yfl(X_END) - T_FL)])


def stop_outline():
    return box(X_END - W_STOP, yfl(X_END) - T_FL, X_END, yfl(X_END) + 12.0)


def wall_outline():
    return box(X_WALL, Y_LIP - 6.0, X_WALL + W_WALL, Y_TOP)


def chute_outline():
    """앞으로 높이 선 홈통 바닥, 왼쪽 막이, 오른쪽 벽"""
    return unary_union([floor_outline(), stop_outline(), wall_outline()]).buffer(0.02, 4).buffer(-0.02, 4).simplify(0.01)


def chute_back():
    """홈통 뒷벽(낮음): 바닥 위 8 mm 와 떨어지는 길 뒤"""
    up = Polygon([(X_END - W_STOP, yfl(X_END)), (X_LIP, Y_LIP), (X_LIP, Y_LIP + 8), (X_END - W_STOP, yfl(X_END) + 8)])
    return unary_union([chute_outline(), up, box(X_LIP - 2, Y_LIP - 8, X_WALL + W_WALL, Y_TOP)]).buffer(0.05, 4).buffer(-0.02, 4).simplify(0.01)


def bosses():
    """꼬치 구멍 둘레의 두꺼운 귀: 아래 넷(D3, F3, P3, R3), 홈통 왼쪽(C14, D15), 바닥 아래(H14), 오른쪽(O15, Q14, R15)"""
    low = [circ(5.5, K.hole(h)) for h in H_LOW]
    return [*low, box(-86.0, 144.0, X_END - 3.0, 166.0), box(-36.0, 144.0, -24.0, yfl(-30.0) - 2.0), box(34.0, 144.0, 76.0, 168.0)]


@lru_cache(None)
def base_outline():
    """바퀴 뒤에 받치는 원판, 위로 가는 기둥, 아래 가로대"""
    column = box(-12.0, C[1], 24.0, Y_LIP - 3.0)
    low = unary_union([box(-75.5, 34.5, 75.5, 45.5), box(-12.0, 40.0, 12.0, C[1])])
    return unary_union([circ(44.0, C, 256), column, low, *bosses(), chute_back()])


def holes_xy():
    return [K.hole(h) for h in H_PEG]


def all_xy():
    return [C, *holes_xy()]


# ═════════════════ 입체 ═════════════════
def lip_solid():
    """홈통 바닥 앞 끝의 낮은 턱(45도, 추가 앞으로 안 빠지게)"""
    pts = []
    for x in (X_END, X_LIP):
        pts += [(x, yfl(x) - 0.05, Z_CH - 2.0), (x, yfl(x) - 0.05, Z_CH), (x, yfl(x) + 2.0, Z_CH)]
    return mf.Manifold.hull_points(pts)


@lru_cache(None)
def frame_asm():
    """홈통 틀 한 몸(세계 좌표)"""
    # 높이 층마다 윤곽을 합쳐 쌓음(맞닿는 면이 겹쳐 새지 않게)
    b, pad, back, out = unary_union(bosses()), circ(7.0, C), chute_back(), chute_outline()
    steps = [(0.0, Z_PL, base_outline()), (Z_PL, Z_PAD, unary_union([pad, b, back, out])), (Z_PAD, Z_CB, unary_union([b, back, out])),
             (Z_CB, Z_BOSS, unary_union([b, out])), (Z_BOSS, Z_CH, out)]
    m = mf.Manifold()
    for z0, z1, g in steps:
        m += K.prism(g.buffer(0.02, 4).buffer(-0.02, 4).simplify(0.01), z0 - 0.005 if z0 else 0.0, z1)
    m += lip_solid()
    for c in all_xy():
        m -= cyl(K.FIT_D / 2, -1.0, 60.0, c, 64)
    return m


@lru_cache(None)
def wheel_local():
    """물레바퀴(축이 원점)"""
    m = K.prism(back_disc(), Z_B, Z_BD) + K.prism(teeth(), Z_B, Z_T) + cyl(R_HUB, Z_BD - 0.01, Z_HUB)
    return m - cyl(K.TURN_D / 2, 0.0, 60.0)


def weight_local():
    return cyl(R_W, ZW0, ZW1, n=96)


def place_wheel(a):
    return wheel_local().rotate((0, 0, a)).translate((C[0], C[1], 0))


def place_weight(p):
    return weight_local().translate((p[0], p[1], 0))


def tray_floor(x):
    return K.BASE_TOP + TF0 + (TF1 - TF0) * (x - TX0) / (TX1 - TX0)


def tray_side():
    """받이의 옆모습(바닥 + 벽 높이)"""
    return Polygon([(TX0, K.BASE_TOP), (TX1, K.BASE_TOP), (TX1, tray_floor(TX1) + TW), (TX0, tray_floor(TX0) + TW)])


@lru_cache(None)
def tray_asm():
    """받이(세계 좌표): 오른쪽이 살짝 낮은 바닥, 둘레 벽. 뒤 벽은 뒤판에 닿음"""
    m = K.prism(tray_side(), 0.0, TZ_END)
    cavity = Polygon([(TX0 + 2.2, tray_floor(TX0 + 2.2)), (TX1 - 2.2, tray_floor(TX1 - 2.2)), (TX1 - 2.2, 60.0), (TX0 + 2.2, 60.0)])
    m -= K.prism(cavity, TZ_BACK, TZ_IN)
    return m


# 홈통에서 기다리는 추 4개, 받이에 모인 추
def chute_spots():
    out = []
    for i in range(4):
        x = X_END + R_W + 0.3 + 15.1 * i
        out.append((x + R_W * math.sin(SLOPE * DEG), yfl(x) + R_W * math.cos(SLOPE * DEG) + 0.05))
    return out


def tray_spots(n=6):
    out = []
    for i in range(n):
        x = TX1 - 2 - R_W - 0.2 - 15.2 * i
        out.append((x, tray_floor(x - R_W) + R_W + 0.05))
    return out


# ═════════════════ 추의 운동(무게만으로) ═════════════════
@lru_cache(None)
def _space():
    """바퀴 좌표에서 추의 가운데가 들 수 없는 곳"""
    g = unary_union([teeth(), circ(R_SOLE, n=128)]).buffer(R_W + 0.1, 32)
    shapely.prepare(g)
    return g


def settle(p, a, it=2000, h=0.25, trace=None):
    """바퀴 각 a 에서 추(가운데 p, 축이 원점인 세계 자리)가 무게로 미끄러져 멈추는 자리: (자리, 바퀴 밖으로 떨어졌나)"""
    B = _space()
    ex = B.exterior
    q, g = rot_pt(p, -a), rot_pt((0.0, -1.0), -a)
    for _ in range(it):
        n = (q[0] + g[0] * h, q[1] + g[1] * h)
        if shapely.contains_xy(B, *n):
            x = ex.interpolate(ex.project(Point(n)))
            d = max(math.dist(n, (x.x, x.y)), 1e-9)
            n = (x.x + (x.x - n[0]) / d * 0.01, x.y + (x.y - n[1]) / d * 0.01)
        if (n[0] - q[0]) * g[0] + (n[1] - q[1]) * g[1] < 0.002:
            break
        q = n
        if trace is not None:
            trace.append(rot_pt(q, a))
        if rot_pt(q, a)[1] < -50.0:
            return rot_pt(q, a), True
    return rot_pt(q, a), False


X_DROP = (X_LIP + R_W + 0.1, 21.0, X_WALL - R_W - 0.1)    # 턱 끝을 천천히 넘은 추부터 벽에 부딪힌 추까지
X_MID = 21.0


@lru_cache(None)
def ride(phase, x0, step=3.0):
    """바퀴가 phase 일 때 x0 에서 떨어진 추를, 바퀴를 시계로 돌리며 따라감: [(바퀴 각, 축이 원점인 자리)], 마지막은 빠져나가기 직전"""
    q, out = settle((x0, 62.0), phase)
    if out:
        return []
    a, way = phase, [(phase, q)]
    while a > phase - 220.0:
        a -= step
        q, out = settle(rot_pt(q, -step), a)
        if out:
            break
        way.append((a, q))
    return way


@lru_cache(None)
def drive():
    """여러 처음 각에서 잡힘, 실어 나른 각, 팔 길이, 무게와 마찰"""
    got, miss, total = [], 0, 0
    for ph in range(0, 45, 5):
        for x0 in X_DROP:
            total += 1
            w = ride(float(ph), x0)
            if len(w) < 2 or w[-1][0] <= ph - 219.0:
                miss += 1
                continue
            got.append(w)
    arm0 = min(w[0][1][0] for w in got)
    span = [w[0][0] - w[-1][0] for w in got]
    mean = float(np.mean([np.mean([q[0] for _, q in w]) for w in got]))
    hold = min(min(q[0] for _, q in w[3:]) for w in got)
    rel = [w[-1][1] for w in got]
    mr = float(weight_local().volume()) * RHO
    mw = float(wheel_local().volume()) * RHO                    # 속이 찬 것으로(무거운 쪽)
    r = K.SKEWER_D / 2
    fr = MU_AX * (mw + mr) * G9 * r
    return dict(total=total, miss=miss, arm0=arm0, hold=hold, mean=mean, smin=min(span), smax=max(span), mr=mr, mw=mw, fr=fr,
                t0=mr * G9 * arm0, tm=mr * G9 * mean, th=mr * G9 * hold,
                mu=mr * G9 * arm0 / ((mw + mr) * G9 * r), rel=(float(np.mean([p[0] for p in rel])), float(np.mean([p[1] for p in rel]))))


def held(a):
    """바퀴 각 a 의 실려 가는 추(각 0 에서 X_MID 로 떨어진 것). 없으면 None"""
    w = ride(0.0, X_MID)
    a = a % -360.0
    if a < w[-1][0]:
        return None
    k = min(range(len(w)), key=lambda i: abs(w[i][0] - a))
    q = rot_pt(w[k][1], a - w[k][0])
    return (C[0] + q[0], C[1] + q[1])


def movers(a, weight=True):
    out = {"바퀴": place_wheel(a)}
    p = held(a) if weight else None
    if p:
        out["실린 추"] = place_weight(p)
    return out


@lru_cache(None)
def statics():
    holes = unary_union([K.fit_hole(*c) for c in all_xy()])
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "홈통 틀": frame_asm(), "받이": tray_asm(),
         "축 꼬치": sk(C, -K.BOARD_T, -K.BOARD_T + SK_AX),
         "축 고리": ST.ring(ZR1 - ZR0).translate((C[0], C[1], ZR0))}
    for h in H_PEG:
        d[f"틀 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


POSES = [float(v) for v in np.linspace(0.0, -357.0, 120)]
ASM = -30.0                                            # 조립 그림의 자세(추 하나가 실린 모습)


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="430-frame.stl", label="홈통 틀(홈통, 바퀴 뒤 받침, 다리가 한 몸)", count=1, make=lambda: flat_make(frame_asm()),
         pose="뒷면을 바닥에 놓고 홈통이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 짙은 색"),
    dict(file="430-wheel.stl", label="물레바퀴(물통 8칸)", count=1, make=lambda: flat_make(wheel_local()),
         pose="뒤 원판을 바닥에 놓고 칸막이가 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 15퍼센트, 밝은 색"),
    dict(file="430-tray.stl", label="아랫물길 받이", count=1, make=lambda: flat_make(tray_asm().rotate((90, 0, 0))),
         pose="밑면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="430-weight.stl", label="물 추(짧은 원기둥)", count=6, make=lambda: flat_make(weight_local()),
         pose="둥근 면을 바닥에 놓고 세워 뽑아요. 채움 100퍼센트, 파란색"),
]
SKEWERS = [
    dict(len=SK_AX, count=1, use="물레바퀴의 축", at=[H_C]),
    dict(len=SK_PEG, count=len(H_PEG), use="홈통 틀을 뒤판에", at=list(H_PEG)),
]
RINGS = {2: 1}
BUY = []

CUT_TXT = f"{SK_AX} mm 1개, {SK_PEG} mm {len(H_PEG)}개"

GUIDE = dict(
    principle="물레바퀴 꼭대기의 조금 오른쪽에 물을 부으면 오른쪽 물통에만 물이 담겨요. 그래서 바퀴의 오른쪽이 왼쪽보다 무거워져 시계 방향으로 돌아요. "
              "물통이 아래로 내려가 기울면 물이 쏟아지고, 빈 물통이 왼쪽으로 올라가요. 여기서는 물 대신 둥근 추를 써요. 추가 물통에 담겨 있는 동안만 바퀴가 돌아요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"홈통 틀을 뒤판에 대고 {SK_PEG} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요.",
        f"{SK_AX} mm 꼬치 1개를 {H_C} 구멍에 끝까지 꽂아요. 이것이 바퀴의 축이에요. 꼬치에 비누나 양초를 살짝 문지르면 바퀴가 더 잘 돌아요.",
        "물레바퀴를 축에 끼워요. 칸막이 끝이 시계 반대 방향으로 젖혀진 쪽이 앞이에요. 그다음 멈춤 고리 2 mm 1개를 끼우되 바퀴에 닿지 않게 아주 조금 띄워요.",
        "받이를 바퀴 아래 바닥판에 놓고 뒤판 쪽으로 밀어 붙여요. 낮은 바닥이 오른쪽이에요.",
        "추 1개를 홈통 왼쪽 위에 올려놓고 손을 떼요. 추가 굴러가 물통에 담기면 바퀴가 어느 쪽으로 도는지, 추가 어디에서 빠지는지 봐요. 손으로 바퀴를 돌리지 않아요.",
        "추를 하나씩 이어서 올려 보고, 받이에 모인 추를 다시 홈통으로 옮겨요.",
    ],
    ask=["추를 올리기 전에는 바퀴가 왜 가만히 있을까요?",
         "추를 왼쪽 물통에 손으로 넣으면 바퀴는 어느 쪽으로 돌까요?",
         "추가 바퀴 꼭대기에 가까울 때와 오른쪽 옆에 있을 때 중 언제 바퀴를 더 세게 돌릴까요?"],
    simplify=[
        "원래 기계는 물의 무게로 돌지만 여기서는 물 대신 둥근 추를 써요. 추는 한 번에 한 덩어리로 담겨서, 물처럼 조금씩 차고 조금씩 쏟아지지는 않아요.",
        "물통은 12칸 대신 8칸이에요. 추가 들어갈 만큼 크게 했어요.",
        "바퀴 뒤쪽은 막힌 원판이고, 앞 테는 없어서 추가 그대로 보여요.",
        "돌 벽과 흐르는 물은 만들지 않았고, 아랫물길은 추가 모이는 받이로 바꿨어요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 홈통 틀과 물레바퀴는 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트, "
         "추는 무거워야 하니 채움 100퍼센트로 뽑아요. 바퀴 구멍의 거스러미를 다듬어, 손가락으로 툭 쳤을 때 몇 바퀴 헛도는지 먼저 확인해요. "
         "작은 추는 어린 동생이 입에 넣지 않게 해요.",
)


# ═════════════════ 힘 ═════════════════
def tooth_rows():
    """칸막이: 끝을 둘레 쪽으로 밀 때(뽑는 판과 나란한 굽힘)"""
    out = []
    l = pol(R_L, LIP)
    for nm, p, w in (("꺾임", pol(R_M, 0.0), 2 * W_M), ("뿌리", pol(R_SOLE, 0.0), 2 * W_S - 0.2)):
        h = Z_T - Z_BD
        Z = X.zmod_axis(X.shell(box(0, 0, h, w)) if w > 2 * X.WALL else box(0, 0, h, w))
        out.append((f"칸막이 {nm}(끝을 둘레 쪽으로 50 뉴턴)", X.HOLD * math.dist(l, p) / Z, X.LIM_P))
    return out


def tooth_side():
    """칸막이를 옆에서 손가락(지름 10)으로 누를 때: 뒤 원판과 바닥 테에 붙은 낮은 벽으로 봄(길이 25, 높이 14, 두께는 뿌리에서 끝으로 9, 6, 4.4)"""
    H = Z_T - Z_BD
    t = [2 * W_S, 2 * W_M, 2 * W_L]
    thick = [(None, t[0]), (box(6, -1, 13, H + 1), (t[0] + t[1]) / 2), (box(13, -1, 19, H + 1), t[1]), (box(19, -1, 27, H + 1), (t[1] + t[2]) / 2)]
    return PL.plate_fe(box(0, 0, 25, H), [], thick, [("고정", box(0, 0, 21.0, 0.8)), ("고정", box(0, 0, 0.8, H))],
                       [((20.0, H - 5.0), X.HOLD, 10.0)], lim=X.LIM_X, ban=[box(19.5, -1, 27, 2.5), box(-1, -1, 2, 2)])


def stress_rows():
    H, d = X.HOLD, K.SKEWER_D
    arm = (Z_B + Z_HUB) / 2 - Z_PAD
    # 바퀴 테를 뒤로 밀 때: 구멍 놀음으로 기운 다음, 원판에 닿기까지 더 휘는 만큼의 꼬치 늘어남(대나무 굳기 10000)
    play = (K.TURN_D - K.SKEWER_D) / (Z_HUB - Z_B)
    touch = (Z_B - Z_PL) / 43.0
    bend = max(touch - play, 0.0) / (Z_HUB - Z_B) * d / 2 * 10000.0
    floor_arm = Z_CH - Z_CB
    wall_len = Y_TOP - (Y_LIP - 6.0)
    stop_len = yfl(X_END) + 12.0 - (yfl(X_END) - T_FL)
    return [*tooth_rows(),
            ("칸막이 옆 누름(손가락 지름 10, 50 뉴턴, 층 사이. 받친 자리 모서리 두 곳은 안 봄)", tooth_side()),
            ("축 꼬치(바퀴 테를 잡고 50 뉴턴으로 밀 때)", X.skewer(H, arm, d, "외팔"), X.LIM_SK),
            ("축 꼬치(바퀴 테를 뒤로 눌러 뒤 원판에 닿을 때까지)", bend, X.LIM_SK),
            ("홈통 바닥 앞 끝(50 뉴턴, 층 사이, 퍼지는 길이 25 만)", H * floor_arm / (25.0 * T_FL ** 2 / 6), X.LIM_X),
            ("홈통 오른쪽 벽 앞 끝(50 뉴턴, 층 사이)", H * floor_arm / (wall_len * W_WALL ** 2 / 6), X.LIM_X),
            ("홈통 왼쪽 막이 앞 끝(50 뉴턴, 층 사이)", H * floor_arm / (stop_len * W_STOP ** 2 / 6), X.LIM_X)]


def pull():
    rim = [(*pol(R_TIP, a, C), Z_T) for a in range(0, 360, 15)]
    chute = [(x, y, Z_CH) for x, y in ((X_END - W_STOP, yfl(X_END) + 12), (X_LIP, Y_LIP), (X_WALL, Y_TOP), (X_WALL + W_WALL, Y_LIP - 6))]
    return X.anchor_pull(base_outline(), all_xy(), {"바퀴 테": rim, "홈통": chute})


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """손가락이 만나는 것 모두. 실린 추는 물통 8칸에 다 든 것으로, 홈통의 추 4개와 받이의 추 6개도 함께 넣음"""
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    bore = circ(K.TURN_D / 2)
    inside = unary_union([circ(R_W, pol(30.0, 360.0 / N_B * k + 13.0), 48) for k in range(N_B)])
    out = {"바퀴 뒤 원판": ("W", fat(back_disc().difference(bore)), Z_BD),
           "칸막이와 바닥 테": ("W", fat(teeth()), Z_T),
           "굴대 통": ("W", fat(circ(R_HUB).difference(bore)), Z_HUB),
           "실린 추": ("W", fat(inside), ZW1),
           "틀 바탕": ("fix", fat(base_outline()), Z_PL),
           "축 둘레 턱": ("fix", fat(circ(7.0, C)), Z_PAD),
           "틀 귀": ("fix", fat(unary_union(bosses())), Z_BOSS),
           "홈통 뒷벽": ("fix", fat(chute_back()), Z_CB),
           "홈통": ("fix", fat(chute_outline()), Z_CH),
           "축 고리": ("fix", fat(circ(K.RING_OD / 2, C)), ZR1),
           "축 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, C)), -K.BOARD_T + SK_AX),
           "홈통의 추": ("fix", fat(unary_union([circ(R_W, p, 48) for p in chute_spots()])), ZW1),
           "받이": ("fix", fat(tray_side()), TZ_END),
           "받이의 추": ("fix", fat(unary_union([circ(R_W, p, 48) for p in tray_spots()])), ZW1),
           "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
           "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}
    return out


def turn_path():
    def fn(t, e):
        return {"W": (-t, C)}
    return X.Path("추 무게나 손으로 바퀴를 한 바퀴", fn, 0.0, 360.0, "loop", same="축 둘레로 도는 것뿐이라 윤곽 오차와 무관")


def plays():
    g = (K.TURN_D - K.SKEWER_D) / 2
    return {"W": [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]}


@lru_cache(None)
def _finger_fixed():
    extra = [place_weight(p) for p in [*chute_spots(), *tray_spots()]]
    return [*statics().values(), *extra]


@lru_cache(None)
def _finger_wheel():
    w = wheel_local()
    for k in range(N_B):
        w += place_weight(pol(30.0, 360.0 / N_B * k + 13.0))
    return w


def finger_solids(path, t, e):
    return [*_finger_fixed(), _finger_wheel().rotate((0, 0, -t)).translate((C[0], C[1], 0))]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [turn_path()], plays=plays(), rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def seen():
    def wheel(a):
        return [np.array([*pol(R_M, a + 45 * k + d, C), Z_T + 0.05]) for k in range(N_B) for d in (-2.0, 0.0, 2.0)]

    def weight(a):
        p = held(a)
        if not p:
            return []
        return [np.array([p[0] + r * math.cos(t * DEG), p[1] + r * math.sin(t * DEG), ZW1 + 0.05]) for r in (2.0, 5.0) for t in range(0, 360, 45)]

    def chute(a):
        return [np.array([x, yfl(x) - 3.0, Z_CH + 0.05]) for x in np.linspace(X_END + 3, X_LIP - 3, 12)]

    def solids(a):
        return [m for k, m in {**statics(), **movers(a)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.0, 1.6, 5.4), (0.0, 1.6, 0.0), (0.0, 105.0, 15.0), 50.0)
    return X.seen({"물통 바퀴": wheel, "실린 추": weight, "홈통": chute}, solids, [-10.0, -35.0, -60.0, -85.0], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S, d = statics(), drive()
    gap_chute = min(math.dist(C, p) for p in ((X_LIP, Y_LIP - T_FL), (X_WALL, Y_LIP - 6.0))) - R_TIP
    gap_chute = min(gap_chute, chute_outline().distance(Point(C)) - R_TIP)
    gap_tray = C[1] - R_TIP - (tray_floor(TX0) + TW)
    rows.add("자리: 꼬치가 뒤판 구멍에, 구멍 둘레 살 2 mm 이상, 홈통과 받이가 바퀴에서 16 mm 넘게",
             all(K.name_of(*K.hole(h)) == h for h in (H_C, *H_PEG)) and gap_chute > 16.0 and gap_tray > 16.0
             and all(base_outline().contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in all_xy()),
             f"축 {H_C}, 틀 꼬치 {', '.join(H_PEG)}. 바퀴 지름 {2 * R_TIP:.1f}, 홈통까지 {gap_chute:.1f} mm, 받이까지 {gap_tray:.1f} mm")
    rows.add("요점 1: 홈통 끝에서 떨어진 추가 바퀴의 어느 각에서나 오른쪽 물통에 담겨, 아래로 내려가 저절로 빠짐(무게로만 미끄러지는 셈)",
             d["miss"] == 0 and d["smin"] >= 60.0 and d["smax"] <= 150.0 and d["rel"][1] < -10.0 and d["rel"][0] > 0.0,
             f"처음 각 9가지, 떨어지는 자리 3가지(가운데에서 오른쪽 {X_DROP[0]:g}에서 {X_DROP[-1]:g} mm) {d['total']}번 가운데 놓친 것 {d['miss']}번. 담긴 채 도는 각 {d['smin']:.0f}에서 {d['smax']:.0f}도, "
             f"빠지는 자리는 축에서 오른쪽 {d['rel'][0]:.0f}, 아래 {-d['rel'][1]:.0f} mm. 튀는 것은 셈하지 않음")
    rows.add("요점 2: 추 하나의 무게가 축 마찰보다 큼(마찰 계수 0.3, 바퀴는 속이 찬 무게로 넉넉히)",
             d["t0"] >= 1.15 * d["fr"] and d["tm"] >= 2.0 * d["fr"],
             f"추 {d['mr']:.1f} 그램, 바퀴 {d['mw']:.0f} 그램. 도는 것을 막는 마찰 {d['fr']:.2f} 뉴턴밀리미터(뉴턴 곱 mm). 추가 돌리는 힘: 담기는 순간 가장 작을 때 {d['t0']:.2f}(팔 {d['arm0']:.0f} mm), "
             f"조금 돈 뒤 가장 작을 때 {d['th']:.2f}, 평균 {d['tm']:.2f}. 마찰 계수가 {d['mu']:.2f} 를 넘으면 담기는 순간에 안 돌 수 있음")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 바퀴(뒤 원판, 칸막이, 굴대 통, 실린 추 8), 홈통 틀(바탕, 턱, 귀, 벽), 추(홈통 4, 받이 6), 받이, 축 고리, 축 꼬치, 뒤판, 바닥판")
    rows.stress(stress_rows(), note="잡고 누르거나 미는 힘은 모두 50 뉴턴")
    rows.pegs(pull(), len(all_xy()))
    way = []
    settle((X_MID, 62.0), 0.0, trace=way)
    top = yfl(X_LIP) + R_W + 0.5
    drop = [(C[0] + X_MID, float(y)) for y in np.linspace(top, C[1] + 62.0, 6)] + [(C[0] + q[0], C[1] + q[1]) for q in way[::8] + way[-1:]]
    v, who, n = X.overlap(statics(), movers, POSES)
    v2 = max(max(X.hit(place_weight(p), o) for o in [*S.values(), place_wheel(0.0)]) for p in drop)
    v3 = max(X.hit(place_weight(p), o) for p in [*chute_spots(), *tray_spots()] for o in S.values())
    rows.add("실제 입체끼리 겹침 0(실린 추, 떨어지는 추, 기다리는 추 포함)", max(v, v2, v3) <= X.TOL_V,
             f"{n}자세, 겹침 최대 {v:.4f}{('(' + who + ')') if v > 1e-6 else ''}, 떨어지는 길 {v2:.4f}, 홈통과 받이의 추 {v3:.4f} 세제곱 mm")
    m = movers(ASM)
    f_, b_ = (0, 0, 1), (0, 0, -1)
    stop = {"바퀴 앞": X.first_stop(m["바퀴"], [S["축 고리"]], f_), "바퀴 뒤": X.first_stop(m["바퀴"], [S["홈통 틀"]], b_)}
    rows.add("안 빠짐: 고리가 바퀴의 앞을, 틀의 턱이 뒤를 막음", all(w > 0.02 and t < 1.6 for t, w in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()) + ". 고리와 꼬치는 마찰로 버팀")
    z = (0, 0, 1)
    cur = [S["뒤판"], S["바닥판"]]
    order = [("홈통 틀", S["홈통 틀"], z, 40), *((f"틀 꼬치 {h}", S[f"틀 꼬치 {h}"], z, 20) for h in H_PEG),
             ("축 꼬치", S["축 꼬치"], z, 30), ("바퀴", m["바퀴"], z, 30), ("축 고리", S["축 고리"], z, 15), ("받이", S["받이"], (0, 0, 1), 40)]
    od = X.assembly(cur, order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and -K.BOARD_T + SK_PEG >= Z_BOSS - 0.01 and -K.BOARD_T + SK_AX >= ZR1 - 0.5)
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 뒤판 앞으로 나온 꼬치 40 mm 이내", ok_len, f"{CUT_TXT}. 축 앞 끝 {-K.BOARD_T + SK_AX:g}")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used_by = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used_by[int(x_)] = used_by.get(int(x_), 0) + int(y_)
    used_ = sorted(used_by.items())
    by = sorted((s_["len"], s_["count"]) for s_ in SKEWERS)
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h_ for t_ in T for h_ in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == used_ == by and 5 <= len(T) <= 9 and named == {H_C, *H_PEG}
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {bad} {cut} {used_} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#64748b", "#334155"), "홈통": ("#a16207", "#713f12"), "바퀴": ("#fbbf24", "#92400e"), "뒤": ("#fde68a", "#92400e"),
       "추": ("#3b82f6", "#1e3a8a"), "받이": ("#94a3b8", "#334155")}


def front(a):
    """앞에서 본 모양(세계 좌표)"""
    holes = unary_union([K.fit_hole(*c) for c in all_xy()])
    p = held(a)
    return {"틀": base_outline().difference(holes), "홈통": chute_outline(),
            "뒤": mv(back_disc().difference(circ(K.TURN_D / 2)), *C),
            "바퀴": mv(rot(unary_union([teeth(), circ(R_HUB).difference(circ(K.TURN_D / 2))]), a), *C),
            "추": unary_union([circ(R_W, q) for q in ([p] if p else [])]),
            "홈통추": circ(R_W, chute_spots()[0]),
            "받이추": unary_union([circ(R_W, q) for q in tray_spots(5)]),
            "받이": tray_side(), "고리": circ(K.RING_OD / 2, C).difference(circ(K.RING_D / 2, C))}


def draw_front(f, g):
    f.path(g["홈통"], *COL["홈통"], 1.0, 1.0)
    f.path(g["홈통추"], *COL["추"], 1.0, 1.0)
    f.path(g["뒤"], *COL["뒤"], 1.0, 1.0)
    f.path(g["바퀴"], *COL["바퀴"], 1.0, 1.0)
    if not g["추"].is_empty:
        f.path(g["추"], *COL["추"], 1.2, 1.0)
    f.path(g["받이"], *COL["받이"], 1.0, 1.0)


def draw_assembly():
    f = K.Fig(1900, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "추가 오른쪽 물통에 담기면 오른쪽만 무거워져 바퀴가 시계 방향으로 돌고, 아래에서 추가 빠져요", "s", "start", px=True)
    s = 4.2
    f.at(680, 900, s)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.path(box(-112, 0, 120, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g = front(ASM)
    f.path(g["틀"], *COL["틀"], 1.0, 0.9)
    draw_front(f, g)
    f.path(g["고리"], "#dbe3ec", "#475569", 1.0)
    f.path(circ(K.SKEWER_D / 2, C), "#c8a165", "#6b4f2a", 1.0)
    for x in (X_MID,):
        f.line(x, yfl(x) + 2, x, C[1] + 42, "arr", False, True)
    f.arc_arrow(C[0], C[1], R_TIP + 6, 35, -25)
    for h in H_PEG:
        f.path(circ(K.SKEWER_D / 2, K.hole(h)), "#c8a165", "#6b4f2a", 1.0)
        f.text(K.hole(h)[0], K.hole(h)[1] + 5, h, "hn", "middle")
    p = held(ASM)
    f.label(-20, yfl(-20) - 3, -122, 176, "홈통", "end")
    f.label(*chute_spots()[0], -122, 190, "물 추", "end")
    f.label(*pol(R_M, ASM + 180, C), -122, 100, "물통 8칸", "end")
    f.label(0, C[1], -122, 76, f"축과 고리({H_C})", "end")
    f.label(TX0 + 20, tray_floor(TX0 + 20), -122, 18, "아랫물길 받이", "end")
    f.label(X_WALL + 2, Y_TOP - 8, 122, 180, "추를 세워 주는 벽", "start")
    if p:
        f.label(p[0], p[1], 122, 112, "실린 추", "start")
    f.text(1500, 90, "옆에서 본 가운데(왼쪽이 뒤판)", "t", "start", px=True)
    k, x0, yy = 7.0, 1520, 220
    fx = lambda z: x0 + (z + 6) * k                                              # noqa: E731
    for i, (a, b, lab, hh) in enumerate(((-6, 0, "뒤판", 90), (0, Z_PL, "틀", 90), (Z_B, Z_BD, "뒤 원판", 84), (Z_BD, Z_T, "칸막이", 84), (ZW0, ZW1, "추", 14))):
        f.raw(f'<rect x="{fx(a):.1f}" y="{yy - hh}" width="{(b - a) * k:.1f}" height="{2 * hh}" fill="#e2e8f0" fill-opacity="0.6" stroke="#475569"/>')
        f.raw(f'<text x="{fx((a + b) / 2):.1f}" y="{yy + 112 + 16 * (i % 3)}" text-anchor="middle" font-size="12" fill="#334155">{lab}</text>')
    d = drive()
    for i, t_ in enumerate((f"추 하나 {d['mr']:.0f} 그램, 지름 {2 * R_W:g}, 길이 {L_W:g}", f"바퀴 지름 {2 * R_TIP:.0f}, 물통 8칸", f"꼬치: {CUT_TXT}, 고리 1개")):
        f.text(1500, 420 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 920)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (260, 430, 2.9), "wheel": (700, 340, 4.0), "tray": (750, 700, 4.0), "weight": (1180, 380, 6.0)}
    more = {"frame": [f"바탕 {Z_PL:g}, 홈통 앞 끝 {Z_CH:g}, 홈통 기울기 {SLOPE:g}도"],
            "wheel": [f"구멍 {K.TURN_D:g}, 칸막이 높이 {Z_T - Z_BD:g}"],
            "tray": [f"바닥이 오른쪽으로 {TF0 - TF1:g} 낮아짐"],
            "weight": [f"지름 {2 * R_W:g}, 6개"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 30, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 46 + 16 * i, tx, "s", "middle", px=True)
    K.notes(g, 870, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리 2 mm 1개(공용).", "네 가지를 뽑아요(추는 6개). 더 살 것은 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    frame = [q["틀"], q["홈통"]]
    wheel = [q["뒤"].difference(q["바퀴"]), q["바퀴"]]
    one = [circ(R_W, chute_spots()[0])]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=frame, sk=H_PEG),
        dict(cap=T[2], old=frame, sk=[H_C], sk_old=H_PEG),
        dict(cap=T[3], old=frame, new=[*wheel, q["고리"]], sk_old=H_PEG),
        dict(cap=T[4], old=frame + wheel, new=[q["받이"]], sk_old=H_PEG),
        dict(cap=T[5], old=frame + wheel + [q["받이"]], new=one, sk_old=H_PEG, arrows=[(-38, 178, -6, 173), (21, 160, 21, 134)],
             spin=[(C[0], C[1], R_TIP + 4, 35, -25)]),
        dict(cap=T[6], old=frame + wheel + [q["받이"]] + one, new=[q["받이추"]], sk_old=H_PEG),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=4, pw=360,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    spots = chute_spots()
    return dict(turn=0, view=dict(az=24, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", S["홈통 틀"]), *(sk_(SK_PEG, h, S[f"틀 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[2], add=[sk_(SK_AX, H_C, S["축 꼬치"])]),
        dict(text=T[3], add=[pr("wheel", m["바퀴"]), dict(kind="ring", t=2, solid=S["축 고리"])]),
        dict(text=T[4], add=[pr("tray", S["받이"])]),
        dict(text=T[5], add=[pr("weight", place_weight(spots[0]))]),
        dict(text=T[6], add=[pr("weight", place_weight(p)) for p in tray_spots(5)]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
