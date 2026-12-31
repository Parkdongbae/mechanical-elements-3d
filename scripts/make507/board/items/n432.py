# 432 가슴식 물레방아 — 출력만으로 만들기(물 대신 둥근 추)
# 홈통의 둥근 추(출력한 짧은 원기둥)가 굴대 높이 바로 아래에서 널판 사이 칸으로 들어가요. 바퀴 아래쪽을 바짝 감싼 가슴 벽이
# 추가 밖으로 굴러 나가지 못하게 막아, 추의 무게가 벽이 끝나는 곳까지 바퀴를 시계 방향으로 돌려요. 벽을 빼면 추가 일찍 빠져요.
# 원본(src/mm507/models/m432.ts, docs/mm507-sheets/432.md)과 다르게 한 것은 GUIDE.simplify.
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

NO = 432
NAME = "가슴식 물레방아"
MODEL = "m432"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_C = "I9"                                             # 바퀴 축
H_FR = ["A4", "A8", "A14", "B14", "P14", "R15", "R7", "U8", "Q3", "U1"]   # 홈통 틀
H_PEG = [*H_FR]
C = K.hole(H_C)                                        # (-20, 100)

# 바퀴(축이 원점)
N_B = 10                                               # 널판 수
R_SOLE_I, R_SOLE, R_TIP = 28.0, 32.0, 54.0             # 바닥 테 안, 밖, 널판 끝
W_S, W_L = 4.0, 2.5                                    # 널판 반두께(뿌리, 끝)
R_HUB = 8.0

# 추
R_W, L_W = 7.5, 22.0

# ═════════════════ 앞뒤 ═════════════════
Z_PL = 2.6                                             # 홈통 틀 바탕 판
Z_PAD = 4.0                                            # 축 둘레 턱
Z_B = 4.2                                              # 바퀴 뒷면
Z_BD = 6.2                                             # 바퀴 뒷판 앞면
Z_T = 20.2                                             # 널판 앞면
Z_HUB = 17.0                                           # 굴대 통 앞면
ZR0, ZR1 = Z_HUB + 0.1, Z_HUB + 2.1                    # 축 고리
ZW0, ZW1 = 6.3, 6.3 + L_W                              # 추
Z_BOSS = 9.0                                           # 꼬치 끝을 감싸는 자리
Z_CB = 6.0                                             # 홈통 뒷벽
Z_CH = 31.0                                            # 홈통, 가슴 벽 앞 끝
SK_AX, SK_PEG = 25, 15

# ═════════════════ 홈통(축에서 오른쪽, 조금 아래에서 끝남) ═════════════════
LIP = (C[0] + 58.0, C[1] - 10.0)                       # 홈통 턱 끝(윗면)
STEEP, L_STEEP = 35.0, 12.0                            # 끝의 가파른 토막(추가 널판 끝에 걸치지 않게)
SLOPE, L_FLAT = 8.0, 52.0                              # 추가 기다리는 토막
KNEE = (LIP[0] + L_STEEP, LIP[1] + L_STEEP * math.tan(STEEP * DEG))
FAR = (KNEE[0] + L_FLAT, KNEE[1] + L_FLAT * math.tan(SLOPE * DEG))
T_FL, W_STOP = 8.0, 7.0

# ═════════════════ 가슴 벽 ═════════════════
R_WI, T_W = R_TIP + 2.0, 7.0                           # 안 반지름(널판 끝과 틈 2), 두께
PHI_TOP, PHI_END = -28.0, -65.0                        # 벽 안쪽 호의 위 끝, 아래 끝(축에서 본 각)

# ═════════════════ 받이 ═════════════════
TX0, TX1 = -115.0, 48.0                                # 왼쪽 끝을 바닥판 왼쪽 끝에 맞춤
TW = 2.0
TZ_BACK, TZ_IN, TZ_END = 6.0, 29.0, 33.0              # 앞 벽은 이가 50 뉴턴을 견디게 두껍게
TF_SL = 12.0 / 90.0                                    # 바닥 기울기(오른쪽이 높음)
LEG0, LEG1 = 10.0, 36.0                                # 가슴 벽의 다리(받이 앞뒤 벽 위에 앉음)
TOOTH, H_TOOTH, G_TOOTH = [(12.0, 17.0), (27.0, 32.0)], 1.5, 0.25   # 받이 벽 위의 이(벽이 제자리에 서게), 높이, 홈의 틈

RHO, G9 = 1.24e-3, 9.81e-3
MU_AX = 0.3                                            # 대나무 꼬치, 추와 PLA 의 마찰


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


def tidy(g):
    return g.buffer(0.02, 4).buffer(-0.02, 4).simplify(0.01)


def yfl(x):
    """홈통 바닥 윗면 높이"""
    if x <= KNEE[0]:
        return LIP[1] + (x - LIP[0]) * math.tan(STEEP * DEG)
    return KNEE[1] + (x - KNEE[0]) * math.tan(SLOPE * DEG)


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def teeth():
    """널판 10과 바닥 테(축이 원점, 각 0)"""
    out = [circ(R_SOLE, n=128).difference(circ(R_SOLE_I, n=128))]
    for k in range(N_B):
        a = 360.0 / N_B * k
        t = MultiPoint([*circ(W_S, pol(R_SOLE - 1.0, a), 48).exterior.coords, *circ(W_L, pol(R_TIP - W_L, a), 48).exterior.coords]).convex_hull
        out.append(t.difference(circ(R_SOLE_I, n=128)))
    return unary_union(out)


@lru_cache(None)
def back_disc():
    """뒤 원판. 바닥 테 안쪽은 살 4개만 남기고 비워 가볍게"""
    spokes = unary_union([box(-3.0, -29.0, 3.0, 29.0), box(-29.0, -3.0, 29.0, 3.0)])
    return circ(R_TIP, n=256).difference(circ(R_SOLE_I + 0.5).difference(circ(10.0)).difference(spokes))


def chute_outline():
    """홈통 바닥(가파른 끝 + 완만한 토막)과 오른쪽 막이"""
    floor = Polygon([LIP, KNEE, FAR, (FAR[0], LIP[1] - T_FL + (FAR[1] - KNEE[1])), (KNEE[0], LIP[1] - T_FL + 1.0), (LIP[0] + 2.0, LIP[1] - T_FL), (LIP[0], LIP[1] - 3.0)])
    stop = box(FAR[0], FAR[1] - T_FL - 2.0, FAR[0] + W_STOP, FAR[1] + 12.0)
    return tidy(unary_union([floor, stop]))


def chute_back():
    """홈통 뒷벽(낮음): 바닥 위 8 mm 까지"""
    up = Polygon([LIP, KNEE, FAR, (FAR[0] + W_STOP, FAR[1]), (FAR[0] + W_STOP, FAR[1] + 8), (FAR[0], FAR[1] + 8),
                  (KNEE[0], KNEE[1] + 8), (LIP[0], LIP[1] + 8)])
    return tidy(unary_union([chute_outline(), up]))


def wall_arc():
    """가슴 벽: 홈통 턱 밑에서 시작해 바퀴와 같은 가운데의 둥근 면으로 내려감"""
    inner = [pol(R_WI, a, C) for a in np.linspace(PHI_TOP, PHI_END, 40)]
    outer = [pol(R_WI + T_W, a, C) for a in np.linspace(PHI_END, PHI_TOP, 40)]
    g = Polygon([(LIP[0], LIP[1] - 0.3), *inner, *outer, (LIP[0] + 8.0, LIP[1] - 9.0)])
    return tidy(g.difference(chute_outline().buffer(0.4, 8)))


def tooth_shape(x0, x1, up=0.0):
    """받이 벽 위의 이 하나(옆모습)"""
    return Polygon([(x0, tray_floor(x0) + TW - 0.3), (x1, tray_floor(x1) + TW - 0.3), (x1, tray_floor(x1) + TW + H_TOOTH + up), (x0, tray_floor(x0) + TW + H_TOOTH + up)])


def wall_foot():
    """가슴 벽 부품의 옆모습: 둥근 벽 + 받이 위에 앉는 다리(이가 드는 홈)"""
    outer = [pol(R_WI + 3.0, a, C) for a in np.linspace(PHI_END, PHI_TOP, 40)]
    under = Polygon([(x, y) for x, y in outer] + [(LEG1, tray_floor(LEG1) + TW + 0.05), (LEG0, tray_floor(LEG0) + TW + 0.05)]).buffer(0)
    strip = Polygon([(LEG0, 0), (LEG1, 0), (LEG1, 120), (LEG0, 120)])
    leg = under.intersection(strip).difference(circ(R_WI + 1.0, C, 256))
    g = unary_union([wall_arc(), leg])
    for x0, x1 in TOOTH:
        g = g.difference(tooth_shape(x0 - G_TOOTH, x1 + G_TOOTH, G_TOOTH))
    g = tidy(g.difference(chute_outline().buffer(0.4, 8)))
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def bosses():
    """꼬치 구멍 둘레의 두꺼운 귀(홈통 틀)"""
    return [circ(5.5, K.hole(h)) for h in H_FR]


@lru_cache(None)
def base_outline():
    """바퀴 뒤 받침 원판, 홈통 뒷벽, 꼬치까지 뻗은 팔"""
    arm = lambda *p: LineString(p).buffer(6.0, 16)                              # noqa: E731
    parts = [circ(26.0, C, 128), arm(C, (C[0] + 70.0, C[1] + 6.0))]
    for h in H_FR:
        x, y = K.hole(h)
        parts.append(arm(C, (x, y)) if x < C[0] + 40.0 else arm((max(min(x, 100.0), 50.0), 100.0), (x, y)))
    g = unary_union([*parts, *bosses(), chute_back().buffer(0.15, 4)])
    return tidy(g.difference(wall_foot().buffer(0.38, 8)))


def holes_xy():
    return [K.hole(h) for h in H_PEG]


def all_xy():
    return [C, *holes_xy()]


# ═════════════════ 입체 ═════════════════
def lip_solid():
    """홈통 앞 끝의 낮은 턱(45도, 추가 앞으로 안 빠지게)"""
    out = mf.Manifold()
    for a, b in ((LIP[0] + 0.5, KNEE[0]), (KNEE[0], FAR[0] + 0.3)):
        pts = []
        for x in (a, b):
            y = yfl(x)
            pts += [(x, y - 0.3, Z_CH - 2.0), (x, y - 0.3, Z_CH), (x, y + 1.6, Z_CH)]
        out += mf.Manifold.hull_points(pts)
    return out


@lru_cache(None)
def frame_asm():
    """홈통 틀 한 몸(세계 좌표)"""
    b, pad, back, out = unary_union(bosses()), circ(7.0, C), chute_back(), chute_outline()
    steps = [(0.0, Z_PL, base_outline()), (Z_PL, Z_PAD, unary_union([pad, b, back])), (Z_PAD, Z_CB, unary_union([b, back])),
             (Z_CB, Z_BOSS, unary_union([b, out])), (Z_BOSS, Z_CH, out)]
    m = mf.Manifold()
    for z0, z1, g in steps:
        m += K.prism(tidy(g), z0 - 0.005 if z0 else 0.0, z1)
    m += lip_solid()
    for c in all_xy():
        m -= cyl(K.FIT_D / 2, -1.0, 60.0, c, 64)
    return m


@lru_cache(None)
def wall_asm():
    """가슴 벽(세계 좌표): 둥근 벽과 다리를 앞뒤로 곧게 민 한 덩어리"""
    return K.prism(wall_foot(), 0.0, Z_CH)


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
    return 26.5 + (x - C[0]) * TF_SL                       # 바퀴와 벽 윗면 사이가 16 mm 넘게


def tray_side():
    """받이의 옆모습(바닥 + 벽 높이)"""
    h = tray_floor(TX0 + 6.0) + TW                                             # 왼쪽 끝 벽은 윗면을 평평하게
    return Polygon([(TX0, K.BASE_TOP), (TX1, K.BASE_TOP), (TX1, tray_floor(TX1) + TW), (TX0 + 6.0, h), (TX0, h)])


@lru_cache(None)
def tray_asm():
    """받이(세계 좌표): 왼쪽이 낮은 바닥, 둘레 벽. 뒤 벽은 뒤판에 닿음"""
    m = K.prism(tray_side(), 0.0, TZ_END)
    cavity = Polygon([(TX0 + 2.2, tray_floor(TX0 + 2.2)), (TX1 - 2.2, tray_floor(TX1 - 2.2)), (TX1 - 2.2, 90.0), (TX0 + 2.2, 90.0)])
    m -= K.prism(cavity, TZ_BACK, TZ_IN)
    for x0, x1 in TOOTH:
        m += K.prism(tooth_shape(x0, x1), 0.0, TZ_BACK - 0.5) + K.prism(tooth_shape(x0, x1), TZ_IN + 0.2, TZ_END)
    return m


def chute_spots():
    out = []
    for i in range(3):
        x = KNEE[0] + 8.0 + 15.1 * i
        out.append((x, yfl(x) + R_W / math.cos(SLOPE * DEG) + 0.05))
    return out


def tray_spots(n=4):
    out, s = [], math.atan(TF_SL)
    for i in range(n):
        x = TX0 + 2.2 + R_W + 0.15 + 15.15 * math.cos(s) * i
        out.append((x, tray_floor(x) + R_W / math.cos(s) + 0.05))
    return out


# ═════════════════ 추의 운동(무게만으로) ═════════════════
CLR = R_W + 0.1


def _prep(g):
    g = g.buffer(CLR, 32)
    g = max(getattr(g, "geoms", [g]), key=lambda q: q.area)
    g = Polygon(g.exterior)
    shapely.prepare(g)
    return g


@lru_cache(None)
def _space(kind):
    """추의 가운데가 들 수 없는 곳: 바퀴(바퀴 좌표), 홈통, 가슴 벽"""
    if kind == "wheel":
        return _prep(unary_union([teeth(), circ(R_SOLE, n=128)]))
    return _prep(chute_outline() if kind == "chute" else wall_arc())


def _out(G, q):
    ex = G.exterior
    x = ex.interpolate(ex.project(Point(q)))
    d = max(math.dist(q, (x.x, x.y)), 1e-9)
    return (x.x + (x.x - q[0]) / d * 0.005, x.y + (x.y - q[1]) / d * 0.005)


def _fix(q, a, wall):
    """자리 q 를 바퀴(각 a), 홈통, 벽 밖으로 밀어냄: (자리, 빠져나왔나)"""
    W = _space("wheel")
    F = [_space("chute"), _space("wall")] if wall else [_space("chute")]
    co, si = math.cos(a * DEG), math.sin(a * DEG)
    for _ in range(6):
        moved = False
        d = (q[0] - C[0], q[1] - C[1])
        lq = (co * d[0] + si * d[1], co * d[1] - si * d[0])
        if shapely.contains_xy(W, *lq):
            lq = _out(W, lq)
            q, moved = (C[0] + co * lq[0] - si * lq[1], C[1] + si * lq[0] + co * lq[1]), True
        for G in F:
            if shapely.contains_xy(G, *q):
                q, moved = _out(G, q), True
        if not moved:
            return q, True
    return q, False


def settle(p, a, wall=True, h=0.25, trace=None):
    """바퀴 각 a 에서 추가 무게로 미끄러져 멈추는 자리(구르는 관성은 안 셈)"""
    q, _ = _fix(p, a, wall)
    for _ in range(1500):
        n, ok = _fix((q[0], q[1] - h), a, wall)
        if not ok or q[1] - n[1] < 0.002:
            if h > 0.04:
                h /= 2
                continue
            break
        q = n
        if trace is not None:
            trace.append(q)
        if q[1] < 20.0:
            break
    return q


X_IN = KNEE[0] + 8.0
Y_GONE = C[1] - R_TIP - 2.0                            # 이보다 아래면 바퀴에서 빠져나감


@lru_cache(None)
def wheel_mass():
    return float(wheel_local().volume()) * RHO                                  # 속이 찬 것으로(무거운 쪽)


def need_drop():
    """바퀴 1도에 추가 이만큼 내려가야 축 마찰을 이김 mm"""
    mr = float(weight_local().volume()) * RHO
    fr = MU_AX * (mr + wheel_mass()) * G9 * K.SKEWER_D / 2
    return fr / (mr * G9) * DEG


@lru_cache(None)
def free(ph, wall=True, step=2.0):
    """바퀴를 ph 에 세워 두고 추를 굴려 넣은 뒤, 바퀴가 추가 내려가는 쪽으로만 스스로 돎: (빠져나갔나, 처음에 뒤로 돈 각, 끝 각, 빠질 때 각 목록)"""
    a, p = float(ph), settle((X_IN, C[1] + 30.0), float(ph), wall)
    lim, back, fwd = need_drop() * step, 0.0, 0.0
    way = [(a, p)]
    for _ in range(150):
        c = [(a + d, settle(p, a + d, wall)) for d in (-step, step)]
        dr = [p[1] - q[1] for _, q in c]
        i = int(np.argmax(dr))
        if dr[i] < lim:
            break
        if i == 1:
            back += step
        else:
            fwd += step
        a, p = c[i]
        way.append((a, p))
        if p[1] < Y_GONE:
            break
    return (p[1] < Y_GONE, back, a, fwd, way)


def phases_job(i, of, wall=True):
    """처음 각 36가지(널판 한 칸을 1도씩) 가운데 i 몫"""
    out = []
    for ph in range(i, 36, of):
        gone, back, a, fwd, way = free(ph, wall, 2.0)
        q = way[-1][1]
        # 마지막으로 칸에 실려 있던 자리(축에서 본 각)
        inside = [math.degrees(math.atan2(p[1] - C[1], p[0] - C[0])) for _, p in way if math.dist(p, C) < R_TIP - 2.0]
        out.append((ph, gone, back, fwd, min(inside) if inside else 0.0, q, LIP[1] + R_W - way[0][1][1]))
    return out


@lru_cache(None)
def ride():
    """좋은 처음 각(27도)에서 들어간 추의 길 [(바퀴 각, 자리)] — 그림과 겹침 검사용"""
    return free(27, True, 3.0)[4]


def held(a):
    w = ride()
    a = a % -360.0
    if a < w[-1][0]:
        return None
    k = min(range(len(w)), key=lambda i: abs(w[i][0] - a))
    return w[k][1] if w[k][1][1] > C[1] - R_WI else None


def movers(a, weight=True):
    out = {"바퀴": place_wheel(a)}
    p = held(a) if weight else None
    if p:
        out["실린 추"] = place_weight(p)
    return out


def walled(a=True):
    return {**statics()} if a else {k: v for k, v in statics().items() if k != "가슴 벽"}


@lru_cache(None)
def statics():
    holes = unary_union([K.fit_hole(*c) for c in all_xy()])
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "홈통 틀": frame_asm(), "가슴 벽": wall_asm(), "받이": tray_asm(),
         "축 꼬치": sk(C, -K.BOARD_T, -K.BOARD_T + SK_AX),
         "축 고리": ST.ring(ZR1 - ZR0).translate((C[0], C[1], ZR0))}
    for h in H_PEG:
        d[f"틀 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


POSES = [float(v) for v in np.linspace(0.0, -357.0, 120)]


@lru_cache(None)
def asm_pose():
    """조립 그림의 자세: 추가 벽을 따라 내려가는 중"""
    w = ride()
    for a, p in w:
        if math.degrees(math.atan2(p[1] - C[1], p[0] - C[0])) < -38.0:
            return a
    return w[len(w) // 2][0]


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="432-frame.stl", label="홈통 틀(홈통과 바퀴 뒤 받침이 한 몸)", count=1, make=lambda: flat_make(frame_asm()),
         pose="뒷면을 바닥에 놓고 홈통이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 짙은 색"),
    dict(file="432-wheel.stl", label="물레바퀴(널판 10장)", count=1, make=lambda: flat_make(wheel_local()),
         pose="뒤 원판을 바닥에 놓고 널판이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 15퍼센트, 밝은 색"),
    dict(file="432-wall.stl", label="가슴 벽(바퀴 아래를 감싸는 둥근 벽, 다리가 한 몸)", count=1, make=lambda: flat_make(wall_asm()),
         pose="뒷면을 바닥에 놓고 벽이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 바퀴와 다른 색"),
    dict(file="432-tray.stl", label="아랫물길 받이", count=1, make=lambda: flat_make(tray_asm().rotate((90, 0, 0))),
         pose="밑면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="432-weight.stl", label="물 추(짧은 원기둥)", count=4, make=lambda: flat_make(weight_local()),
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
    principle="가슴식 물레방아는 물이 바퀴의 가슴 높이, 곧 굴대 높이쯤에서 들어와요. 바퀴 아래쪽을 바짝 감싼 둥근 가슴 벽이 물이 밖으로 쏟아지지 못하게 널판 사이 칸에 가둬요. "
              "그래서 물의 무게가 벽이 끝나는 곳까지 널판을 눌러 바퀴를 돌려요. 여기서는 물 대신 둥근 추를 써요. 벽을 빼면 추가 바로 빠져서 바퀴가 조금밖에 안 돌아요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"홈통 틀을 뒤판에 대고 {SK_PEG} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요.",
        f"{SK_AX} mm 꼬치 1개를 {H_C} 구멍에 끝까지 꽂아요. 이것이 바퀴의 축이에요. 꼬치에 비누나 양초를 살짝 문지르면 바퀴가 더 잘 돌아요.",
        "물레바퀴를 축에 끼워요. 그다음 멈춤 고리 2 mm 1개를 끼우되 바퀴에 닿지 않게 아주 조금 띄워요.",
        "가슴 벽을 받이의 튀어나온 이에 맞춰 얹어요. 둘을 함께 바퀴 아래에 밀어 넣어 뒤판에 붙여요. 받이 왼쪽 끝은 바닥판 왼쪽 끝에 맞춰요.",
        "추 1개를 홈통 오른쪽에 올려놓고 손을 떼요. 추가 굴러가 널판에 얹히면 바퀴가 어느 쪽으로 도는지, 추가 어디까지 실려 가는지 봐요. 추가 널판 끝에 걸쳐 멈추면 바퀴를 살짝 밀어 줘요.",
        "추를 하나씩 이어서 올려 보고, 받이에 모인 추를 다시 홈통으로 옮겨요.",
        "견주어 보기: 받이는 그대로 두고 가슴 벽만 앞으로 빼낸 다음 다시 추를 올려요. 추가 어디에서 빠지고 바퀴가 얼마나 도는지 견주어 봐요. 다 보면 벽을 도로 끼워요.",
    ],
    ask=["가슴 벽이 있을 때와 없을 때 추는 저마다 어디에서 바퀴를 빠져나갈까요?",
         "추가 오래 실려 갈수록 바퀴는 왜 더 많이 돌까요?",
         "추를 꼭대기에서 넣는 위타식과 견주면 가슴식은 추가 내려가는 높이가 얼마나 다를까요?"],
    simplify=[
        "원래 기계는 흐르는 물로 돌지만 여기서는 물 대신 둥근 추를 써요. 추는 한 덩어리씩 들어가서, 물처럼 칸을 이어서 채우지는 않아요.",
        "널판은 16장 대신 10장이에요. 추가 들어갈 만큼 칸을 크게 했어요.",
        "바퀴 뒤쪽은 막힌 원판이고 앞 테는 없어서 추가 그대로 보여요.",
        "가슴 벽은 바퀴 맨 아래까지 가지 않고 그보다 조금 앞에서 끝나요. 맨 아래에서는 추의 무게가 바퀴를 거의 못 돌려서, 추가 칸에 남아 바퀴가 멈출 수 있기 때문이에요.",
        "수문과 흐르는 물은 만들지 않았고, 아랫물길은 추가 모이는 받이로 바꿨어요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 홈통 틀, 물레바퀴, 가슴 벽은 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트, "
         "추는 무거워야 하니 채움 100퍼센트로 뽑아요. 바퀴 구멍의 거스러미를 다듬어, 손가락으로 툭 쳤을 때 몇 바퀴 헛도는지 먼저 확인해요. "
         "작은 추는 어린 동생이 입에 넣지 않게 해요.",
)


# ═════════════════ 힘 ═════════════════
def tooth_rows():
    """널판: 끝을 둘레 쪽으로 밀 때(뽑는 판과 나란한 굽힘)"""
    h, w = Z_T - Z_BD, 2 * W_S
    Z = X.zmod_axis(X.shell(box(0, 0, h, w)))
    return [("널판 뿌리(끝을 둘레 쪽으로 50 뉴턴)", X.HOLD * (R_TIP - R_SOLE) / Z, X.LIM_P)]


def tooth_side():
    """널판을 옆에서 손가락(지름 10)으로 누를 때: 뒤 원판과 바닥 테에 붙은 낮은 벽(길이 22, 높이 14, 두께는 뿌리 8, 끝 5)"""
    H, L = Z_T - Z_BD, R_TIP - R_SOLE
    thick = [(None, 8.0), (box(6, -1, 12, H + 1), 7.0), (box(12, -1, 17, H + 1), 6.0), (box(17, -1, L + 1, H + 1), 5.0)]
    return PL.plate_fe(box(0, 0, L, H), [], thick, [("고정", box(0, 0, L - 4.0, 0.8)), ("고정", box(0, 0, 0.8, H))],
                       [((L - 5.0, H - 5.0), X.HOLD, 10.0)], lim=X.LIM_X, ban=[box(L - 5.5, -1, L + 1, 2.5), box(-1, -1, 2, 2)])


def stress_rows():
    H, d = X.HOLD, K.SKEWER_D
    arm = (Z_B + Z_HUB) / 2 - Z_PAD
    play = (K.TURN_D - K.SKEWER_D) / (Z_HUB - Z_B)
    touch = (Z_B - Z_PL) / R_TIP
    bend = max(touch - play, 0.0) / (Z_HUB - Z_B) * d / 2 * 10000.0
    wall_len = (R_WI + T_W / 2) * (PHI_TOP - PHI_END) * DEG
    stop_len = FAR[1] + 12.0 - (FAR[1] - T_FL - 2.0)
    return [*tooth_rows(),
            ("널판 옆 누름(손가락 지름 10, 50 뉴턴, 층 사이. 받친 자리 모서리 두 곳은 안 봄)", tooth_side()),
            ("축 꼬치(바퀴 테를 잡고 50 뉴턴으로 밀 때)", X.skewer(H, arm, d, "외팔"), X.LIM_SK),
            ("축 꼬치(바퀴 테를 뒤로 눌러 뒤 원판에 닿을 때까지)", bend, X.LIM_SK),
            ("홈통 바닥 앞 끝(50 뉴턴, 층 사이, 퍼지는 길이 25 만)", H * (Z_CH - Z_CB) / (25.0 * (T_FL - 1.0) ** 2 / 6), X.LIM_X),
            ("홈통 막이 앞 끝(50 뉴턴, 층 사이)", H * (Z_CH - Z_CB) / (stop_len * W_STOP ** 2 / 6), X.LIM_X),
            ("가슴 벽 앞 끝(50 뉴턴, 층 사이, 벽 길이의 절반만)", H * (Z_CH - Z_CB) / (wall_len / 2 * T_W ** 2 / 6), X.LIM_X),
            ("받이의 이(벽을 뺐을 때 옆이나 앞뒤로 50 뉴턴, 층 사이)", H * (H_TOOTH + 0.3) / min((TOOTH[0][1] - TOOTH[0][0]) * (TZ_END - TZ_IN - 0.2) ** 2 / 6,
                                                                              (TZ_END - TZ_IN - 0.2) * (TOOTH[0][1] - TOOTH[0][0]) ** 2 / 6), X.LIM_X)]


def pull():
    rim = [(*pol(R_TIP, a, C), Z_T) for a in range(0, 360, 15)]
    chute = [(x, y, Z_CH) for x, y in (LIP, KNEE, (FAR[0], FAR[1] + 12), (FAR[0] + W_STOP, FAR[1] + 12), (FAR[0], FAR[1] - T_FL))]
    out = X.anchor_pull(base_outline(), [C, *(K.hole(h) for h in H_FR)], {"바퀴 테": rim, "홈통": chute})
    return out


# ═════════════════ 끼임 ═════════════════
def cell_spots(a0=0.0):
    return [pol(R_WI - R_W - 0.6, a0 + 360.0 / N_B * (k + 0.5)) for k in range(N_B)]


def pinch_bodies(e):
    """손가락이 만나는 것 모두. 실린 추는 칸 10곳에 다 든 것으로, 홈통의 추 3개와 받이의 추 4개도 함께 넣음"""
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    bore = circ(K.TURN_D / 2)
    out = {"바퀴 뒤 원판": ("W", fat(back_disc().difference(bore)), Z_BD),
           "널판과 바닥 테": ("W", fat(teeth()), Z_T),
           "굴대 통": ("W", fat(circ(R_HUB).difference(bore)), Z_HUB),
           "실린 추": ("W", fat(unary_union([circ(R_W, p, 48) for p in cell_spots()])), ZW1),
           "틀 바탕": ("fix", fat(base_outline()), Z_PL),
           "축 둘레 턱": ("fix", fat(circ(7.0, C)), Z_PAD),
           "틀 귀": ("fix", fat(unary_union(bosses())), Z_BOSS),
           "홈통 뒷벽": ("fix", fat(chute_back()), Z_CB),
           "홈통": ("fix", fat(chute_outline()), Z_CH),
           "가슴 벽": ("T", fat(wall_foot()), Z_CH),
           "축 고리": ("fix", fat(circ(K.RING_OD / 2, C)), ZR1),
           "축 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, C)), -K.BOARD_T + SK_AX),
           "홈통의 추": ("fix", fat(unary_union([circ(R_W, p, 48) for p in chute_spots()])), ZW1),
           "받이": ("T", fat(unary_union([tray_side(), *(tooth_shape(*t) for t in TOOTH)])), TZ_END),
           "받이의 추": ("T", fat(unary_union([circ(R_W, p, 48) for p in tray_spots()])), ZW1),
           "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
           "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}
    return out


def turn_path():
    def fn(t, e):
        return {"W": (-t, C), "T": (0.0, (0.0, 0.0))}
    return X.Path("추 무게나 손으로 바퀴를 한 바퀴", fn, 0.0, 360.0, "loop", same="축 둘레로 도는 것뿐이라 윤곽 오차와 무관")


SL0, SL1 = -1.9, 0.3                                    # 받이(가슴 벽, 추)를 손으로 좌우로 밀 수 있는 거리: 왼쪽은 벽이 널판에 닿기 직전, 오른쪽은 벽이 홈통 밑에 닿기까지


def slide_path():
    def fn(t, e, s):
        return {"W": (-s, C), "T": (0.0, (t, 0.0))}
    return X.Path("받이와 가슴 벽을 손으로 잡고 좌우로 밀기", fn, SL0, SL1, "swing", hand=[("T", (30.0, 30.0))], same="곧게 미는 것뿐이라 윤곽 오차와 무관", hold=(0.0, 36.0, 4, "바퀴 각"))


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
    for p in cell_spots():
        w += place_weight(p)
    return w


def finger_solids(path, t, e):
    if "좌우" in path:                                       # 받이, 벽, 받이의 추를 t 만큼 옮기고 바퀴는 세운 각에
        turn = float(re.findall(r"바퀴 각 ([0-9.]+)", path)[0])
        S = statics()
        fixed = [m for k, m in S.items() if k not in ("받이", "가슴 벽")] + [place_weight(p) for p in chute_spots()]
        moved = [S["받이"], S["가슴 벽"], *(place_weight(p) for p in tray_spots())]
        return [*fixed, *(m.translate((t, 0.0, 0.0)) for m in moved), _finger_wheel().rotate((0, 0, -turn)).translate((C[0], C[1], 0))]
    return [*_finger_fixed(), _finger_wheel().rotate((0, 0, -t)).translate((C[0], C[1], 0))]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [turn_path(), slide_path()], plays=plays(), no_play={"T": "받침에 얹은 부품이라 미는 길 자체가 노는 만큼"}, rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def seen():
    def wheel(a):
        return [np.array([*pol(r, a + 36 * k, C), Z_T + 0.05]) for k in range(N_B) for r in (38.0, 46.0)]

    def weight(a):
        p = held(a)
        if not p:
            return []
        return [np.array([p[0] + r * math.cos(t * DEG), p[1] + r * math.sin(t * DEG), ZW1 + 0.05]) for r in (2.0, 5.0) for t in range(0, 360, 45)]

    def wall(a):
        return [np.array([*pol(R_WI + T_W / 2, t, C), Z_CH + 0.05]) for t in np.linspace(PHI_TOP, PHI_END + 2, 12)]

    def solids(a):
        return [m for k, m in {**statics(), **movers(a)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.0, 1.75, 7.0), (-0.45, 1.68, 0.2), (C[0], C[1], 15.0), 50.0)
    return X.seen({"널판": wheel, "실린 추": weight, "가슴 벽": wall}, solids, [-10.0, -30.0, -50.0, -70.0], eye)


def wall_com():
    g = wall_foot()
    return float(g.centroid.x)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S = statics()
    jobs = [f"phases_job({i}, 4)" for i in range(4)] + [f"phases_job({i}, 36, False)" for i in (0, 9, 18, 27)]
    J, cpu1 = X.run_jobs(__file__, jobs + X.pinch_jobs("nip()", 4))
    got = sorted((r for i in range(4) for r in J[f"phases_job({i}, 4)"]), key=lambda r: r[0])
    bare = [r for i in (0, 9, 18, 27) for r in J[f"phases_job({i}, 36, False)"]]
    low = Point(C).distance(Polygon([(TX0, K.BASE_TOP), *((x, tray_floor(x) + TW) for x in np.linspace(C[0] - 60, TX1, 60)), (TX1, K.BASE_TOP)])) - R_TIP
    ymin = min(m.bounding_box()[1] for k, m in S.items() if k not in ("뒤판", "바닥판"))
    rows.add("자리: 꼬치가 뒤판 구멍에, 구멍 둘레 살 2 mm 이상, 바퀴와 받이 벽 윗면 사이 16 mm 이상, 바닥판 윗면 아래로 내려가는 부품 없음",
             all(K.name_of(*K.hole(h)) == h for h in (H_C, *H_PEG)) and low >= 16.0 and ymin >= K.BASE_TOP - 0.01
             and all(base_outline().contains(circ(K.FIT_D / 2 + K.MIN_WALL, K.hole(h))) for h in [H_C, *H_FR]),
             f"축 {H_C}, 틀 꼬치 {', '.join(H_FR)}. 바퀴 지름 {2 * R_TIP:.0f}, 받이 벽 윗면까지 {low:.1f} mm, 가장 낮은 부품 높이 {ymin:.1f}(바닥판 윗면 {K.BASE_TOP:g})")
    stuck = [r[0] for r in got if not r[1]]
    ang = [r[4] for r in got if r[1]]
    rows.add("요점 1: 굴대 높이 바로 아래에서 들어간 추가 칸에 실려 가슴 벽 끝 가까이까지 바퀴를 돌리고 빠짐(처음 각 36가지, 무게로만, 구르는 관성은 안 셈)",
             len(stuck) <= 4 and max(ang) <= -55.0,
             f"36가지 가운데 {36 - len(stuck)}가지가 빠져나감, 널판 끝에 걸쳐 멈추는 처음 각 {len(stuck)}가지({', '.join(map(str, stuck)) or '없음'}도, 살짝 밀면 됨). 실려 가는 마지막 자리는 축 아래 {-max(ang):.0f}에서 {-min(ang):.0f}도(가장 아래가 90도)")
    d0 = [r[3] - r[2] for r in got if r[1]]
    d1 = [r[3] - r[2] for r in bare]
    a1 = [r[4] for r in bare]
    rows.add("요점 2: 가슴 벽을 빼면 추가 일찍 빠지고 바퀴가 훨씬 덜 돎",
             float(np.mean(d1)) <= 0.55 * float(np.mean(d0)) and min(a1) > max(ang) + 20.0,
             f"추 하나로 바퀴가 도는 각: 벽이 있으면 {min(d0):.0f}에서 {max(d0):.0f}(평균 {np.mean(d0):.0f})도, 벽이 없으면 {min(d1):.0f}에서 {max(d1):.0f}(평균 {np.mean(d1):.0f})도. 벽이 없을 때 칸에 남는 마지막 자리는 축 아래 {-min(a1):.0f}도까지")
    mr = float(weight_local().volume()) * RHO
    mw = wheel_mass()
    fr = MU_AX * (mr + mw) * G9 * K.SKEWER_D / 2
    rw = R_WI - R_W
    tq = [mr * G9 * rw * (math.cos(f * DEG) - MU_AX * min(math.sin(f * DEG), math.cos(f * DEG) / (1 + MU_AX))) for f in np.arange(10.0, -PHI_END + 0.1, 1.0)]
    rows.add("요점 3: 벽에 기대어 실려 가는 동안 추의 힘이 축 마찰보다 큼(벽과 널판에 비비는 마찰 0.3 까지 셈)", min(tq) >= 1.3 * fr,
             f"추 {mr:.1f} 그램, 바퀴 {mw:.0f} 그램. 도는 것을 막는 축 마찰 {fr:.2f} 뉴턴밀리미터(뉴턴 곱 mm), 추가 돌리는 힘은 {min(tq):.2f}에서 {max(tq):.2f}(가장 작은 곳이 벽 아래 끝)")
    enter = max(r[6] for r in got)
    exit_y = rw * math.sin(-PHI_END * DEG)
    xe = C[0] + rw * math.cos(PHI_END * DEG)
    drop = C[1] - exit_y - (tray_floor(xe) + R_W / math.cos(math.atan(TF_SL)))
    rows.add("추가 떨어지는 높이가 낮음(튀는 것은 셈하지 않음)", drop <= 20.0 and yfl(KNEE[0]) - LIP[1] <= 10.0,
             f"홈통 턱에서 칸에 처음 앉는 자리까지 가장 클 때 {max(enter, 0.0):.1f} mm(처음 각 36가지), 홈통 끝의 가파른 토막 높이 {KNEE[1] - LIP[1]:.1f} mm, 벽 아래 끝에서 받이 바닥까지 {drop:.1f} mm, 홈통 턱은 굴대보다 {C[1] - LIP[1]:.0f} mm 아래")
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임(바퀴를 돌리는 길과 받이, 가슴 벽을 좌우로 미는 길): 바퀴(뒤 원판, 널판, 굴대 통, 실린 추 10), 홈통 틀, 가슴 벽, 추(홈통 3, 받이 4), 받이, 축 고리, 축 꼬치, 뒤판, 바닥판")
    rows.stress(stress_rows(), note="잡고 누르거나 미는 힘은 모두 50 뉴턴")
    rows.pegs(pull(), len(all_xy()))
    way = []
    settle((X_IN, C[1] + 30.0), 0.0, trace=way)
    fall = way[::8] + way[-1:] + [p for _, p in ride()]
    v, who, n = X.overlap(S, movers, POSES)
    v2 = 0.0
    for a, p in [(0.0, q) for q in way[::8] + way[-1:]] + ride():
        if p[1] > C[1] - R_WI:
            v2 = max(v2, max(X.hit(place_weight(p), o) for o in [*S.values(), place_wheel(a)]))
    v3 = max(X.hit(place_weight(p), o) for p in [*chute_spots(), *tray_spots()] for o in S.values())
    rows.add("실제 입체끼리 겹침 0(실린 추, 굴러 들어가는 추, 기다리는 추 포함)", max(v, v2, v3) <= X.TOL_V,
             f"{n}자세, 겹침 최대 {v:.4f}{('(' + who + ')') if v > 1e-6 else ''}, 추가 가는 길 {len(fall)}자리 {v2:.4f}, 홈통과 받이의 추 {v3:.4f} 세제곱 mm")
    com = wall_com()
    rows.add("가슴 벽이 받이 위에 혼자 서 있음: 무게 가운데가 다리 폭 안, 받이 기울기에서 안 미끄러짐(마찰 0.3)", LEG0 + 3.0 <= com <= LEG1 - 3.0 and TF_SL < MU_AX,
             f"무게 가운데 가로 {com:.1f}(다리 {LEG0:g}에서 {LEG1:g}), 받이 기울기 {TF_SL:.2f}. 꼬치 없이 받이의 이 2쌍(틈 {G_TOOTH:g} mm)이 좌우를 잡고, 앞뒤는 뒤판에 닿음")
    m = movers(asm_pose())
    f_, b_ = (0, 0, 1), (0, 0, -1)
    stop = {"바퀴 앞": X.first_stop(m["바퀴"], [S["축 고리"]], f_), "바퀴 뒤": X.first_stop(m["바퀴"], [S["홈통 틀"]], b_)}
    rows.add("안 빠짐: 고리가 바퀴의 앞을, 틀의 턱이 뒤를 막음", all(w > 0.02 and t < 1.6 for t, w in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()) + ". 고리와 꼬치는 마찰로 버팀")
    z = (0, 0, 1)
    cur = [S["뒤판"], S["바닥판"]]
    order = [("홈통 틀", S["홈통 틀"], z, 40), *((f"틀 꼬치 {h}", S[f"틀 꼬치 {h}"], z, 20) for h in H_FR),
             ("축 꼬치", S["축 꼬치"], z, 30), ("바퀴", m["바퀴"], z, 30), ("축 고리", S["축 고리"], z, 15), ("받이", S["받이"], z, 40), ("가슴 벽", S["가슴 벽"], z, 40)]
    od = X.assembly(cur, order)
    out_w = X.slide_in(S["가슴 벽"], [S["뒤판"], S["홈통 틀"], S["받이"], m["바퀴"], S["축 고리"]], z, 40)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때, 그리고 다 만든 뒤 가슴 벽만 앞으로 뺄 때 걸리는 데 없음", max(bad_[1], out_w) <= X.TOL_V,
             f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f}({bad_[0]}), 벽 빼기 {out_w:.4f} 세제곱 mm")
    slid = max(X.hit(S[k].translate((float(t), 0, 0)), o) for t in (SL0, SL1) for k in ("받이", "가슴 벽") for n_, o in S.items() if n_ not in ("받이", "가슴 벽", "바닥판"))
    rows.add("받이와 가슴 벽을 좌우 끝까지 밀어도 틀, 꼬치, 뒤판과 안 겹침(끼임 셈의 미는 거리)", slid <= X.TOL_V, f"왼쪽 {-SL0:g}, 오른쪽 {SL1:g} mm: 겹침 {slid:.4f} 세제곱 mm")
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
    rows.build(cpu1)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#64748b", "#334155"), "홈통": ("#a16207", "#713f12"), "벽": ("#a8a29e", "#57534e"), "바퀴": ("#fbbf24", "#92400e"),
       "뒤": ("#fde68a", "#92400e"), "추": ("#3b82f6", "#1e3a8a"), "받이": ("#94a3b8", "#334155")}


def front(a):
    """앞에서 본 모양(세계 좌표)"""
    holes = unary_union([K.fit_hole(*c) for c in all_xy()])
    p = held(a)
    return {"틀": base_outline().difference(holes), "홈통": chute_outline(), "벽": wall_foot().difference(holes),
            "뒤": mv(back_disc().difference(circ(K.TURN_D / 2)), *C),
            "바퀴": mv(rot(unary_union([teeth(), circ(R_HUB).difference(circ(K.TURN_D / 2))]), a), *C),
            "추": unary_union([circ(R_W, q) for q in ([p] if p else [])]),
            "홈통추": circ(R_W, chute_spots()[1]),
            "받이추": unary_union([circ(R_W, q) for q in tray_spots(3)]),
            "받이": unary_union([tray_side(), *(tooth_shape(*t) for t in TOOTH)]), "고리": circ(K.RING_OD / 2, C).difference(circ(K.RING_D / 2, C))}


def draw_assembly():
    f = K.Fig(1900, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "추가 굴대 높이 바로 아래에서 칸에 들어가고, 가슴 벽에 갇힌 채 내려가며 바퀴를 시계 방향으로 돌려요", "s", "start", px=True)
    s = 4.2
    f.at(690, 880, s)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.path(box(-115, 0, 115, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g = front(asm_pose())
    f.path(g["틀"], *COL["틀"], 1.0, 0.9)
    f.path(g["홈통"], *COL["홈통"], 1.0, 1.0)
    f.path(g["뒤"], *COL["뒤"], 1.0, 1.0)
    f.path(g["바퀴"], *COL["바퀴"], 1.0, 1.0)
    f.path(g["벽"], *COL["벽"], 1.0, 1.0)
    f.path(g["추"], *COL["추"], 1.2, 1.0)
    f.path(g["홈통추"], *COL["추"], 1.0, 1.0)
    f.path(g["받이"], *COL["받이"], 1.0, 1.0)
    f.path(g["고리"], "#dbe3ec", "#475569", 1.0)
    f.path(circ(K.SKEWER_D / 2, C), "#c8a165", "#6b4f2a", 1.0)
    f.arc_arrow(C[0], C[1], R_TIP + 6, 75, 20)
    f.line(chute_spots()[1][0] - 2, chute_spots()[1][1] + 12, LIP[0] + 8, LIP[1] + 24, "arr", False, True)
    for h in H_PEG:
        f.path(circ(K.SKEWER_D / 2, K.hole(h)), "#c8a165", "#6b4f2a", 1.0)
        f.text(K.hole(h)[0], K.hole(h)[1] + 5, h, "hn", "middle")
    f.label(*chute_spots()[1], 126, 142, "물 추", "start")
    f.label(FAR[0] - 10, yfl(FAR[0] - 10) - 3, 126, 100, "홈통", "start")
    f.label(*pol(R_WI + T_W / 2, -48, C), 126, 62, "가슴 벽", "start")
    f.label(30, tray_floor(30) - 4, 126, 28, "아랫물길 받이", "start")
    f.label(*pol(44.0, asm_pose() + 144, C), -124, 148, "널판 10장", "end")
    f.label(*C, -124, 112, f"축과 고리({H_C})", "end")
    f.text(1490, 90, "옆에서 본 가운데(왼쪽이 뒤판)", "t", "start", px=True)
    k, x0, yy = 7.0, 1520, 220
    fx = lambda z: x0 + (z + 6) * k                                              # noqa: E731
    for i, (a, b, lab, hh) in enumerate(((-6, 0, "뒤판", 90), (0, Z_PL, "틀", 90), (Z_B, Z_BD, "뒤 원판", 84), (Z_BD, Z_T, "널판", 84), (ZW0, ZW1, "추", 14))):
        f.raw(f'<rect x="{fx(a):.1f}" y="{yy - hh}" width="{(b - a) * k:.1f}" height="{2 * hh}" fill="#e2e8f0" fill-opacity="0.6" stroke="#475569"/>')
        f.raw(f'<text x="{fx((a + b) / 2):.1f}" y="{yy + 112 + 16 * (i % 3)}" text-anchor="middle" font-size="12" fill="#334155">{lab}</text>')
    mr = float(weight_local().volume()) * RHO
    for i, t_ in enumerate((f"추 하나 {mr:.0f} 그램, 지름 {2 * R_W:g}, 길이 {L_W:g}", f"바퀴 지름 {2 * R_TIP:.0f}, 널판 10장", f"가슴 벽과 널판 끝 틈 {R_WI - R_TIP:g}", f"꼬치: {CUT_TXT}, 고리 1개")):
        f.text(1490, 420 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1500, 940)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (320, 320, 2.5), "wheel": (900, 320, 3.6), "wall": (1310, 320, 4.0), "tray": (520, 750, 3.6), "weight": (1150, 750, 6.0)}
    more = {"frame": [f"바탕 {Z_PL:g}, 홈통 앞 끝 {Z_CH:g}, 홈통 끝 기울기 {STEEP:g}도, 뒤 {SLOPE:g}도"],
            "wheel": [f"구멍 {K.TURN_D:g}, 널판 높이 {Z_T - Z_BD:g}"],
            "wall": [f"안 반지름 {R_WI:g}, 두께 {T_W:g}"],
            "tray": [f"바닥이 왼쪽으로 {(TX1 - TX0) * TF_SL:.0f} 낮아짐"],
            "weight": [f"지름 {2 * R_W:g}, 4개"]}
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
    K.notes(g, 890, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리 2 mm 1개(공용).", "다섯 가지를 뽑아요(추는 4개). 더 살 것은 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(asm_pose())
    frame = [q["틀"], q["홈통"]]
    wheel = [q["뒤"].difference(q["바퀴"]), q["바퀴"]]
    one = [circ(R_W, chute_spots()[1])]
    wall = [q["벽"]]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=frame, sk=H_PEG),
        dict(cap=T[2], old=frame, sk=[H_C], sk_old=H_PEG),
        dict(cap=T[3], old=frame, new=[*wheel, q["고리"]], sk_old=H_PEG),
        dict(cap=T[4], old=frame + wheel, new=[q["받이"], *wall], sk_old=H_PEG),
        dict(cap=T[5], old=frame + wheel + wall + [q["받이"]], new=one, sk_old=H_PEG, arrows=[(62, 122, 44, 112)],
             spin=[(C[0], C[1], R_TIP + 4, 75, 20)]),
        dict(cap=T[6], old=frame + wheel + wall + [q["받이"]] + one, new=[q["받이추"]], sk_old=H_PEG),
        dict(cap=T[7], old=frame + wheel + [q["받이"]], new=one, sk_old=H_PEG, spin=[(C[0], C[1], R_TIP + 4, 75, 45)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=4, pw=360,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(asm_pose())
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    spots = chute_spots()
    return dict(turn=0, view=dict(az=24, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", S["홈통 틀"]), *(sk_(SK_PEG, h, S[f"틀 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[2], add=[sk_(SK_AX, H_C, S["축 꼬치"])]),
        dict(text=T[3], add=[pr("wheel", m["바퀴"]), dict(kind="ring", t=2, solid=S["축 고리"])]),
        dict(text=T[4], add=[pr("tray", S["받이"]), pr("wall", S["가슴 벽"])]),
        dict(text=T[5], add=[pr("weight", place_weight(spots[1]))]),
        dict(text=T[6], add=[pr("weight", place_weight(p)) for p in tray_spots(3)]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
