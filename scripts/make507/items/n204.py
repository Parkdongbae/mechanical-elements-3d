# 204 비스듬한 축의 구름 접촉 — 가운데가 잘록한 장구 모양 롤러(쌍곡면) 두 개가 엇갈린 두 축(위에서 보아 30°) 위에서
# 곧은 선 하나를 따라 맞닿아 구르며 돌림을 전한다.  설계표: docs/mm507-sheets/204.md
# 롤러 반지름 r(u) = √(A² + u²·tan²α): 곧은 선(모선)을 축 둘레로 돌린 곡면. 두 롤러가 같은 모선을 함께 가지면 그 선 전체에서 닿는다.
# 레고: 7×11 틀을 짧은 변이 아래로 세움(왼쪽 아래 구멍 (0,0), 윗변 y = 80). 아래 롤러 축 = 윗변 5번 (32, 80), 곧게 앞으로.
# 틀 구멍(holes.py, Studio 자료 39794): 7×11 틀은 네 변 홀수 번만 틀 면에 수직(앞뒤)으로 뚫려 있고 짝수 번은 옆 구멍이다.
# 전에는 아래 롤러 축을 윗변 6번, 받침 핀을 윗변 3·4번에 꽂았다(6·4번은 옆 구멍). 그래서 축은 윗변 5번으로 한 칸 옮기고,
# 받침 핀은 윗변 1·3번(두 핀 사이 2칸 — 받침 모양이 조금 바뀜). 아래 롤러 앞에 반 부시를 하나 더 끼워 롤러가 뒤로 밀리지 않게 했다.
# 세운 틀이 8 mm 모서리로만 서면 넘어지므로 아랫변 2·6번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 9칸 빔 둘을 앞뒤로 눕혀 발로 단다.
# 위 롤러 축은 아래 축보다 2A = 14 위에서, 위에서 보아 30° 돌아 있다(공통 수직선이 세로). 출력한 「엇갈린 받침」의 기운 구멍이
# 위아래로 1 mm 씩 긴 홈이라, 위 롤러는 제 무게로 아래 롤러에 얹혀 선으로 닿는다.
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403

NO = 204
NAME = "비스듬한 축의 구름 접촉"

A = 7.0                       # 목(가장 잘록한 곳) 반지름 = 두 축 사이 거리의 절반
AL = 15.0                     # 두 축이 공통 수직선 둘레로 이루는 각의 절반(축 사이 30°)
UE = 22.0                     # 목에서 끝까지(축 방향)
TA = math.tan(math.radians(AL))
RE = math.sqrt(A * A + UE * UE * TA * TA)   # 끝 반지름
CH = 0.6                      # 끝 모따기
NPROF = 60
P1 = (4 * STUD, 10 * STUD)    # 아래 롤러 축(윗변 5번)
ZC = 50.0                     # 두 롤러 목의 깊이(틀 뒷면 z = 0)
P2 = (P1[0], P1[1] + 2 * A)   # 위 롤러 목 자리(x, y)
BETA = 2 * AL                 # 위 축이 y 둘레로 기운 각
D2 = (math.sin(math.radians(BETA)), 0.0, math.cos(math.radians(BETA)))
Z0, H_BLOCK = T, 12.0
ZF = Z0 + H_BLOCK
PLAY = 1.0                    # 기운 홈의 위아래 여유(한쪽)
PINS = [(0.0, 10 * STUD), (2 * STUD, 10 * STUD)]   # 받침 핀(윗변 1·3번)
# 세운 7×11 틀(짧은 변이 아래, 구멍 축 z). 이 파일은 틀 뒷면 z 0, 앞면 T(7.8) — 레고 틀 8 mm 는 −0.2 ~ 7.8 로 본다.
FRAME = HOL.Frame("frame7x11", at=(0.0, 0.0, T - HOL.THICK / 2), i="+x", j="+y")
LT = HOL.THICK
FOOT_X = (STUD, 5 * STUD)                    # 발 핀: 아랫변 2·6번(위아래로 뚫린 옆 구멍)
RIM_Y = -STUD / 2                            # 틀 아랫면 −4
FOOT_Y = RIM_Y - LT / 2                      # 발 빔 가운데 −8
DESK = RIM_Y - LT                            # 책상 −12
ZM = T - LT / 2                              # 틀 두께 가운데 z 3.8
FOOT_Z = (ZM - STUD, ZM + 7 * STUD)          # 9칸 빔(발) 끝 구멍 z: 틀 가운데 면의 핀이 뒤에서 둘째 구멍
GROOVE_R = 0.6                # 모선 표시 홈


def r_of(u):
    return math.sqrt(A * A + u * u * TA * TA)


def _x2_at(z):
    """위 축이 깊이 z 를 지나는 x"""
    return P2[0] + (z - ZC) * D2[0] / D2[2]


@lru_cache(None)
def roller_local():
    """축 = z, 목이 z = 0. 겉에 곧은 홈(모선) 두 줄"""
    us = np.linspace(-UE, UE, NPROF + 1)
    pts = [(0.0, -UE), (r_of(-UE) - CH, -UE)] + [(r_of(u), u) for u in us[1:-1]] + [(r_of(UE) - CH, UE), (0.0, UE)]
    body = CM.cross_section(Polygon(pts)).revolve(144)
    body = body - CM.prism(P.cross_hole(), -UE - 1, UE + 1)
    for phi in (0.0, 180.0):
        s = (UE + 2) / math.cos(math.radians(AL))
        L = 2 * s
        g = CM.cross_section(Point(0, 0).buffer(GROOVE_R, 16)).extrude(L).translate((0, 0, -s))
        g = g.rotate((-AL, 0, 0)).translate((A, 0, 0)).rotate((0, 0, phi))   # (A,0,0) 를 지나고 방향 (0, sin α, cos α)
        body = body - g
    return body


def roller1_world(th=0.0):
    return roller_local().rotate((0, 0, th)).translate((P1[0], P1[1], ZC))


def roller2_world(th=0.0):
    return roller_local().rotate((0, 0, th)).rotate((0, BETA, 0)).translate((P2[0], P2[1], ZC))


def _slot_plan():
    return unary_union([Point(0, y).buffer(P.PIN_D / 2, 48) for y in np.linspace(-PLAY, PLAY, 9)]).convex_hull


@lru_cache(None)
def block_plan():
    xb, xf = _x2_at(Z0), _x2_at(ZF)
    g = unary_union([Point(x, y).buffer(5.2, 48) for x, y in PINS] +
                    [Point(x, P2[1]).buffer(5.6 + PLAY, 48) for x in (xb, xf)]).convex_hull
    return g.difference(unary_union([P.round_hole(x, y) for x, y in PINS]))


@lru_cache(None)
def block_world():
    m = CM.prism(block_plan(), Z0, ZF)
    L = 160.0          # 홈을 깎는 막대 길이 — 목(z 50)에서 받침(z 8~20)까지 축을 따라 49 mm 넘게 닿아야 함(전에는 60 이라 홈이 안 뚫렸음)
    slot = CM.cross_section(_slot_plan()).extrude(L).translate((0, 0, -L / 2)).rotate((0, BETA, 0)).translate((P2[0], P2[1], ZC))
    return m - slot


def axle_world(p, d, t0, t1, r=2.4):
    m = CM.cross_section(Point(0, 0).buffer(r, 32)).extrude(t1 - t0).translate((0, 0, t0))
    ang = math.degrees(math.atan2(d[0], d[2]))
    return m.rotate((0, ang, 0)).translate(p)


PARTS = [
    dict(file="204-roller.stl", label="장구 모양 롤러(쌍곡면) — 2개 뽑기", count=2,
         make=lambda: roller_local().translate((0, 0, UE)), probe=None),
    dict(file="204-skew-block.stl", label="엇갈린 받침(30° 기운 긴 홈)", count=1,
         make=lambda: block_world().translate((-PINS[0][0], -PINS[0][1], -Z0)), probe=[(0, 0), (PINS[1][0] - PINS[0][0], 0)]),
]

GUIDE = dict(
    principle="두 롤러는 곧은 막대(모선)를 비스듬히 돌려 만든 장구 모양이에요. 그래서 겉면에 곧은 선이 숨어 있어요. "
              "두 축을 위에서 보아 30° 엇갈리게 놓으면 두 롤러가 같은 곧은 선을 함께 가져서, 점이 아니라 선 하나를 따라 맞닿아요. "
              "아래 롤러를 돌리면 맞닿은 선에서 미는 힘으로 위 롤러가 반대 방향으로 같은 빠르기로 돌아요. 선을 따라서는 조금 미끄러져요.",
    lego=[("frame7x11", 1, "짧은 변을 아래로 세움"), ("pin", 4, "엇갈린 받침 2 · 발 2"), ("beam9", 2, "발"), ("axle11", 2, "두 롤러 축"),
          ("bush", 4), ("half_bush", 3), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 아랫변·윗변 구멍을 왼쪽부터 1~7번이라고 해요(홀수 번만 앞뒤로 뚫림). 아랫변 2·6번(위아래로 뚫린 옆 구멍)에 검정 핀을 아래로 꽂고 9칸 빔(검정) 두 개를 앞뒤로 눕혀 발로 끼워요.",
        "엇갈린 받침을 넓은 면이 틀 앞면에 닿게 대고 검정 핀 2개로 윗변 1·3번에 붙여요. 받침의 긴 홈이 윗변보다 14 mm 위에 와요.",
        "11칸 축(노랑) 하나를 뒤에서 12이 기어(손잡이) → 윗변 5번 → 부시 → 부시 → 반 부시 → 롤러 → 반 부시 순으로 꿰어요(아래 롤러).",
        "다른 11칸 축을 뒤에서 부시 → 받침의 기운 홈 → 부시 → 롤러 → 반 부시 순으로 꿰어요. 위 롤러가 제 무게로 아래 롤러 위에 얹혀요.",
        "손잡이를 돌리며 두 롤러의 곧은 홈이 맞닿은 선에서 겹쳐 지나가는지, 위에서 내려다보아 두 축이 몇 도 엇갈렸는지 봐요.",
    ],
    ask=["두 롤러가 같은 크기일 때 아래 롤러를 한 바퀴 돌리면 위 롤러는 몇 바퀴, 어느 방향으로 돌까요?",
         "롤러를 가운데가 잘록하지 않은 원기둥으로 바꾸면, 엇갈린 두 축에서 몇 군데가 닿을까요?"],
    note="롤러는 축이 위아래가 되게 세워서 뽑아요(겉면 기울기 10° 안쪽이라 지지대가 필요 없어요). 받침은 틀에 닿는 넓은 면을 바닥에 두고 뽑아요(긴 홈은 세운 면에서 30°).",
    common=[],
    simplify=["책에는 받침이 없지만, 레고로는 30° 엇갈린 축을 꽂을 수 없어서 기운 홈이 있는 받침 하나를 뽑아 틀에 붙였어요.",
              "책은 두 축을 같은 힘으로 붙잡지만, 여기서는 위 축 구멍을 위아래로 1 mm 긴 홈으로 만들어 위 롤러의 무게로 두 롤러를 붙였어요.",
              "롤러 겉면의 곧은 홈 두 줄(책의 모선 줄무늬)과 손잡이(12이 기어)는 보기 쉽게 더한 것이에요."],
)


# ═════════════ 축 위 차례 · 겹침 검사 ═════════════
BUSH_R = 3.6
G12_Z = (-STUD - 0.2, -0.2)                         # 아래 축: 틀 뒤 12이 기어(손잡이)
LOW_STACK = [("bush", T, T + STUD), ("bush", T + STUD, T + 2 * STUD), ("half_bush", T + 2 * STUD, T + 2 * STUD + 4.0),
             ("half_bush", ZC + UE, ZC + UE + 4.0)]  # 아래 축: 부시 → 부시 → 반 부시 → (롤러) → 반 부시
AX1_Z = (ZC + UE + 4.0 - 11 * STUD, ZC + UE + 4.0)   # 아래 11칸 축 z −12 ~ 76
T_F = (ZF - ZC) / D2[2]                             # 위 축(30° 기움)을 따라 잰 자리(목 = 0): 받침 앞면
T_B = (Z0 - ZC) / D2[2]                             # 받침 뒷면
OFF = (BUSH_R + 0.4) * math.tan(math.radians(BETA))  # 기운 축의 부시가 받침 면에 박히지 않게 띄우는 거리
UP_STACK = [("bush", T_B - OFF - STUD, T_B - OFF), ("bush", T_F + OFF, T_F + OFF + STUD), ("half_bush", UE, UE + 4.0)]
AX2_T = (T_B - OFF - STUD, T_B - OFF - STUD + 11 * STUD)


def up_at(t):
    """위 축 위, 목에서 t 만큼 간 점(틀 좌표)"""
    return (P2[0] + t * D2[0], P2[1], ZC + t * D2[2])


def _slot_open():
    b = block_world()
    for z in (Z0 + 0.2, ZF - 0.2):
        g = CM._evenodd(b.slice(z).to_polygons())
        if not any(Polygon(i).contains(Point(_x2_at(z), P2[1])) for i in getattr(g, 'interiors', [])):
            return False
    return True


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향) — 세운 틀이라 앞뒤 = z, 아랫변 옆 구멍(위아래) = y"""
    return ([("아래 롤러 축(11칸)", ("윗변", 5), "z")] + [(f"받침 핀 윗변 {n}번", ("윗변", n), "z") for n in (1, 3)]
            + [(f"발 핀 아랫변 {n}번", ("아랫변", n), "y") for n in (2, 6)])


def _tb(p0, p1, r, r_in=0.0):
    return SO.tube(p0, p1, r, r_in) if r_in else SO.cylinder(p0, p1, r)


def foot_solid(x):
    z0, z1 = FOOT_Z
    m = SO.box((x - 4, DESK, z0 - 4), (x + 4, RIM_Y, z1 + 4))
    for k in range(9):
        m = m - SO.cylinder((x, DESK - 1, z0 + STUD * k), (x, RIM_Y + 1, z0 + STUD * k), 2.45)
    return m


@lru_cache(None)
def solids():
    x1, y1 = P1
    out = [("틀", SO.frame(FRAME)), ("엇갈린 받침", block_world())]
    out += [(f"받침 핀 x{x:.0f}", _tb((x, y, T - STUD), (x, y, T + STUD), 2.4)) for x, y in PINS]
    out += [("아래 축", _tb((x1, y1, AX1_Z[0]), (x1, y1, AX1_Z[1]), 2.4)), ("12이 기어", _tb((x1, y1, G12_Z[0]), (x1, y1, G12_Z[1]), 6.5, 2.45))]
    out += [(f"아래 축 {k} z{z0:.0f}", _tb((x1, y1, z0), (x1, y1, z1), BUSH_R if k == "bush" else 3.0, 2.45)) for k, z0, z1 in LOW_STACK]
    out += [("아래 롤러", roller1_world()), ("위 롤러", roller2_world()), ("위 축", _tb(up_at(AX2_T[0]), up_at(AX2_T[1]), 2.4))]
    out += [(f"위 축 {k} t{t0:.0f}", _tb(up_at(t0), up_at(t1), BUSH_R if k == "bush" else 3.0, 2.45)) for k, t0, t1 in UP_STACK]
    out += [(f"발 핀 x{x:.0f}", _tb((x, RIM_Y + STUD, ZM), (x, RIM_Y - STUD, ZM), 2.4)) for x in FOOT_X]
    out += [(f"발 9칸 빔 x{x:.0f}", foot_solid(x)) for x in FOOT_X]
    return out


ALLOWED = {("아래 축", "아래 롤러"), ("위 축", "위 롤러"), ("아래 롤러", "위 롤러")}   # 축이 제 십자 구멍에, 두 롤러는 선으로 닿음(따로 잼)


def overlaps():
    sol = solids()
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            (a, ma), (b, mb) = sol[i], sol[j]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v, hit = SO.overlap(ma, mb)
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, n


# ═════════════ 계산 ═════════════
def _gap_to(axis_p, axis_d, q):
    """점 q 에서 롤러(축 axis_p, 방향 axis_d) 겉면까지의 거리(겉면 밖이 +, 반지름 방향)"""
    rel = np.asarray(q) - np.asarray(axis_p)
    u = float(rel @ np.asarray(axis_d))
    perp = math.sqrt(max(float(rel @ rel) - u * u, 0.0))
    return perp - r_of(u), u


def contact_line():
    """맞닿는 선: (x0, y0 + A, ZC) 를 지나고 방향 = 두 축의 이등분선"""
    e = (math.sin(math.radians(AL)), 0.0, math.cos(math.radians(AL)))
    q0 = (P1[0], P1[1] + A, ZC)
    return q0, e


def line_numbers():
    q0, e = contact_line()
    a1, d1 = (P1[0], P1[1], ZC), (0.0, 0.0, 1.0)
    a2 = (P2[0], P2[1], ZC)
    smax = UE / math.cos(math.radians(AL)) * 0.98
    err, nang = 0.0, 0.0
    for s in np.linspace(-smax, smax, 81):
        q = np.asarray(q0) + s * np.asarray(e)
        g1, u1 = _gap_to(a1, d1, q)
        g2, u2 = _gap_to(a2, D2, q)
        err = max(err, abs(g1), abs(g2))
        # 두 곡면의 법선(겉면 식 |수직 거리|² − r(u)² 의 기울기)이 서로 반대 방향인지
        n1 = q - (np.asarray(a1) + u1 * np.asarray(d1)) - u1 * TA * TA * np.asarray(d1)
        n2 = q - (np.asarray(a2) + u2 * np.asarray(D2)) - u2 * TA * TA * np.asarray(D2)
        c = float(n1 @ n2) / (np.linalg.norm(n1) * np.linalg.norm(n2))
        nang = max(nang, math.degrees(math.acos(max(-1.0, min(1.0, -c)))))
    # 선에서 옆으로 1 mm 비킨 자리의 틈(아래 롤러 겉면 위 점 → 위 롤러 겉면까지)
    side = []
    for s in (-15.0, 0.0, 15.0):
        q = np.asarray(q0) + s * np.asarray(e)
        u1 = q[2] - ZC
        r1 = r_of(u1)
        ang0 = math.atan2(q[1] - P1[1], q[0] - P1[0])
        for da in (1.0 / r1, -1.0 / r1):
            p = np.array([P1[0] + r1 * math.cos(ang0 + da), P1[1] + r1 * math.sin(ang0 + da), q[2]])
            side.append(_gap_to(a2, D2, p)[0])
    # 빠르기: 선 위 점에서 선에 수직(접평면 안) 성분이 같아지는 ω2, 선 방향 미끄럼
    q = np.asarray(q0)
    v1 = np.cross(np.asarray(d1), q - np.asarray(a1))         # ω1 = 1
    w2 = np.cross(np.asarray(D2), q - np.asarray(a2))
    m = np.cross(np.asarray(e), np.array([0.0, 1.0, 0.0]))     # 접평면은 수평, 선에 수직인 방향
    k = float(v1 @ m) / float(w2 @ m)
    slide = float((v1 - k * w2) @ np.asarray(e))
    return err, nang, min(side), k, slide


def check():
    err, nang, side, k, slide = line_numbers()
    ang = math.degrees(math.acos(D2[2]))
    r1, r2 = roller1_world(), roller2_world()
    ov = (r1 ^ r2).volume()
    g12 = r1.min_gap(r2, 2.0)
    blk = block_world()
    gb2, gb1 = blk.min_gap(r2, 5.0), blk.min_gap(r1, 5.0)
    ax1 = axle_world((P1[0], P1[1], 0.0), (0, 0, 1), *AX1_Z)
    ax2 = axle_world((P2[0], P2[1], ZC), D2, *AX2_T)
    bad_ov, worst_ov, nov = overlaps()
    roll_play = (ZC - UE) - LOW_STACK[2][2], (-UE) - UP_STACK[1][2]
    ga1, ga2 = ax1.min_gap(r2, 5.0), ax2.min_gap(r1, 5.0)
    slope = math.degrees(math.atan(UE * TA * TA / RE))
    wall_r = A - 2.75
    wall_b = min_wall(block_plan())
    # 위 축 홈: 받침 앞·뒤 면에서 홈이 받침 가장자리까지 남긴 살
    edge = min(block_plan().exterior.distance(Point(_x2_at(z), P2[1])) for z in (Z0, ZF)) - P.PIN_D / 2 - PLAY
    fr = frame(7, 11)[0]
    fr_gap = min(fr.distance(Point(_x2_at(z), P2[1]).buffer(STUD / 2 * 0.9)) for z in (-T, 0.0, Z0))
    gs = lambda g: "5 이상" if g >= 4.99 else f"{g:.2f}"   # noqa: E731
    return [
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³(틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("축 차례: 두 롤러가 앞뒤로 밀리는 틈(아래 / 위), 축 끝이 반 부시 앞까지", max(roll_play) <= 3.0 and AX1_Z[1] >= LOW_STACK[-1][2] and AX2_T[1] >= UP_STACK[-1][2],
         f"{roll_play[0]:.1f} / {roll_play[1]:.1f} mm, 위 축 끝 {AX2_T[1]:.1f} ≥ {UP_STACK[-1][2]:.1f}"),
        ("발: 9칸 빔 둘이 앞뒤로 받침(맞닿는 선보다 10 mm 넘게 앞까지, 손잡이 뒤까지)", FOOT_Z[1] + 4 >= ZC + 10 and FOOT_Z[0] - 4 <= G12_Z[0] + 0.1,
         f"발 z {FOOT_Z[0] - 4:.1f} ~ {FOOT_Z[1] + 4:.1f}, 두 롤러 목 z {ZC:.0f}, 손잡이 뒤 {G12_Z[0]:.1f}"),
        ("받침의 기운 홈이 실제로 뚫림(앞면·뒷면 구멍 수)", _slot_open(), "받침 앞면·뒷면 단면에 홈 구멍이 있음" if _slot_open() else "홈이 안 뚫림"),
        ("두 축 사이 각(위에서 보아) / 공통 수직선 길이", abs(ang - BETA) < 1e-9, f"{ang:.1f}° / {2 * A:.1f} mm(= 목 반지름의 두 배)"),
        ("곧은 선 위 모든 점이 두 롤러 겉면 위(선으로 닿음)", err < 1e-9, f"선을 따라 81점, 겉면에서 벗어남 최대 {err:.1e} mm, 길이 {2 * UE / math.cos(math.radians(AL)):.1f} mm"),
        ("그 선에서 두 겉면이 서로 접함(법선이 마주 봄)", nang < 1e-4, f"법선 어긋남 최대 {nang:.1e}°"),
        ("선에서 옆으로 1 mm 비키면 떨어짐(점·면이 아니라 선)", side > 0.005, f"틈 {side:.3f} mm 이상"),
        ("빠르기 비(같은 롤러): 반대 방향 1 : 1", abs(abs(k) - 1.0) < 1e-9, f"ω2/ω1 = {k:+.4f}"),
        ("선 방향 미끄럼(엇갈린 축 구름의 성질) = 2A·ω·sin α", abs(abs(slide) - 2 * A * math.sin(math.radians(AL))) < 1e-9,
         f"한 바퀴에 {abs(slide) * 2 * math.pi:.1f} mm 미끄러짐(구르는 길 {2 * math.pi * A:.1f} mm 의 {abs(slide) / A * 100:.0f}%)"),
        ("출력한 두 롤러: 겹침 부피 / 가장 가까운 거리(곡면을 다각형으로 나눈 오차)", ov < 0.5 and g12 < 0.3, f"{ov:.3f} mm³ / {g12:.3f} mm"),
        ("받침 ~ 위 롤러 / 아래 롤러", gb2 >= 0.8 and gb1 >= 0.8, f"{gs(gb2)} / {gs(gb1)} mm"),
        ("아래 축 ~ 위 롤러 / 위 축 ~ 아래 롤러", ga1 >= 0.8 and ga2 >= 0.8, f"{gs(ga1)} / {gs(ga2)} mm"),
        ("위 축 뒤쪽(부시 자리)이 틀 윗변 위로 지나감", fr_gap >= 0.3, f"{fr_gap:.1f} mm"),
        ("지지대 없이 뽑힘: 롤러 겉면(세운 자세) / 받침 홈", slope < 45 and BETA < 45, f"{slope:.1f}° / {BETA:.0f}°"),
        ("살 두께: 롤러 목(십자 구멍 둘레) / 받침 핀 구멍 / 홈 둘레", min(wall_r, wall_b, edge) >= 2.0, f"{wall_r:.2f} / {wall_b:.2f} / {edge:.2f} mm"),
        ("위 롤러가 내려앉을 여유(홈 위아래)", PLAY >= 0.8, f"±{PLAY} mm"),
    ]


# ═════════════ 그림 ═════════════
def proj_top(m):
    return man_project(m.rotate((-90, 0, 0)))


def _axle_top(f, p0, d, t0, n, key):
    x0, z0 = p0[0] + d[0] * t0, p0[2] + d[2] * t0
    x1, z1 = p0[0] + d[0] * (t0 + n * STUD), p0[2] + d[2] * (t0 + n * STUD)
    fill, stroke, _ = LC.color_of(key)
    f.path(LineString([(x0, z0), (x1, z1)]).buffer(2.4, cap_style=2), fill, stroke, 0.8)


import lego_colors as LC  # noqa: E402


def draw():
    out = []
    f = Fig(880, 560)
    f.text(20, 32, "204 비스듬한 축의 구름 접촉 — 장구 모양 롤러 2개, 엇갈린 받침 1개", "h", "start", px=True)
    # 롤러 옆모습
    f.at(210, 250, 6.5)
    us = np.linspace(-UE, UE, 61)
    sil = Polygon([(u, r_of(u)) for u in us] + [(u, -r_of(u)) for u in us[::-1]])
    f.printed(sil)
    f.path(box(-UE - 1, -2.4, UE + 1, 2.4), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.line(-UE, UE * TA, UE, -UE * TA, "lead")   # 곧은 홈(모선)이 옆에서 보이는 모습
    f.dimension(-UE, -RE - 4, UE, -RE - 4, f"길이 {2 * UE:.0f}", (0, 16))
    f.dimension(-UE * 0.62, -A, -UE * 0.62, A, f"목 지름 {2 * A:.0f}", (-52, 4))
    f.dimension(UE + 3, -RE, UE + 3, RE, f"끝 지름 {2 * RE:.1f}", (40, 4))
    f.label(UE * 0.45, -UE * 0.45 * TA, 8, RE + 6, "곧은 홈(모선) — 곧은 선이 겉면에 꼭 붙어요", "middle", cls="s")
    f.text(0, RE + 14, "롤러(옆모습) — 2개, 축이 위아래가 되게 세워 뽑기", "t")
    # 받침
    f.at(690, 300, 5.0)
    f.printed(mv(block_plan(), -P1[0], -P1[1]))
    for x, y in PINS:
        round_mark(f, x - P1[0], y - P1[1])
    for z, dash in ((Z0, "3 2"), (ZF, None)):
        f.path(mv(_slot_plan(), _x2_at(z) - P1[0], P2[1] - P1[1]), "#ffffff", C["red"], 1.2, dash=dash)
    f.label(PINS[0][0] - P1[0], -2.5, -22, -14, "핀 구멍(윗변 1·3번)", "middle", cls="s")
    f.label(_x2_at(ZF) - P1[0] + 2.5, P2[1] - P1[1] + 2, -16, 28, "30° 기운 긴 홈(위아래 1 mm 여유)", "middle", cls="s")
    f.text(-16, -24, f"엇갈린 받침(앞에서) — 두께 {H_BLOCK:.0f}", "t")
    notes(f, 470, [
        f"롤러 반지름 r = √(A² + u²·tan²α), A = {A:.0f}(목 반지름), α = {AL:.0f}°. 곧은 선을 축에서 A 떨어진 자리에 α 만큼 기울여 돌린 곡면이라 곧은 홈이 겉면에 꼭 붙어요.",
        "받침의 홈은 앞으로 갈수록 오른쪽으로 30° 기울어요(점선 = 뒷면, 빨간 실선 = 앞면 자리). 위아래로 1 mm 씩 길어 위 롤러가 아래 롤러에 얹혀요.",
    ])
    out.append(f.save("204-parts.svg", "204 비스듬한 축의 구름 접촉 부품 그림"))

    f = Fig(900, 800)
    f.text(20, 32, "204 조립 — 7×11 틀(짧은 변을 아래로) 윗변 5번 = 아래 롤러, 받침은 윗변 1·3번에 핀", "h", "start", px=True)
    f.at(70, 620, 5.0)
    fr, bot, left, right, top = frame(7, 11, 0, 0)
    f.lego(box(-3.6, 54, 51.6, 83.6).intersection(fr), "frame7x11", 0.45, 0.9, dash="4 2")
    f.printed(block_plan(), 0.6, "hp2")
    f.printed(man_project(roller2_world()), 0.9, "hp2")
    f.printed(man_project(roller1_world()), 0.95)
    f.axle(*P1, 0, key="axle11")
    for x, y in PINS:
        f.pin(x, y)
    for i in (0, 2, 4):
        hole_tag(f, top[i][0], top[i][1], f"{i + 1}번", dy=-9.5)
    f.label(P1[0] + 9, P1[1] - 5, 56, 62, "아래 롤러: 윗변 5번 축", "start", cls="s")
    f.label(P1[0] + 12, P2[1] + 6, 40, 112, "위 롤러: 받침의 기운 홈", "middle", cls="s")
    f.label(PINS[0][0] - 2, PINS[0][1] + 12, 4, 112, "엇갈린 받침", "middle", cls="s")
    f.text(24, 49, "앞에서 본 모습(틀 위쪽만)", "t")
    # 위에서 본 모습
    f.at(520, 500, 4.0)
    f.lego(box(-3.6, 0, 51.6, T), "frame7x11", 0.6, 0.9)
    t_back = (Z0 - ZC) / D2[2]
    _axle_top(f, (P1[0], 0, ZC), (0, 0, 1), (-T - ZC), 11, "axle11")
    _axle_top(f, (P2[0], 0, ZC), D2, t_back - STUD, 11, "axle11")
    f.printed(proj_top(block_world()), 0.55, "hp2")
    f.printed(proj_top(roller2_world()), 0.8, "hp2")
    f.printed(proj_top(roller1_world()), 0.65)
    q0, e = contact_line()
    s = UE / math.cos(math.radians(AL))
    f.polyline([(q0[0] - s * e[0], ZC - s * e[2]), (q0[0] + s * e[0], ZC + s * e[2])], C["red"], 2.4)
    f.label(q0[0] + 14 * e[0], ZC + 14 * e[2], 66, 92, "맞닿는 곧은 선(빨강)", "start", cls="s")
    f.text(P1[0] + 5, ZC + 42, "30°", "t", "start")
    f.text(24, -14, "위에서 본 모습(아래가 틀, 위가 앞)", "t")
    y = notes(f, 600, [
        "1) 틀을 짧은 변이 아래로 세우고 아랫변 2·6번에 핀으로 9칸 빔 발 둘.  2) 받침을 틀 앞에 대고 검정 핀 2개로 윗변 1·3번에.",
        "3) 아래 롤러 축(11칸): 뒤 12이 기어 손잡이 → 윗변 5번 → 부시 → 부시 → 반 부시 → 롤러 → 반 부시.",
        "4) 위 롤러 축(11칸): 뒤 부시 → 받침의 기운 홈 → 부시 → 롤러 → 반 부시. 위 롤러가 내려앉아 아래 롤러에 선으로 닿아요.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "장구 모양 롤러", "2개", sil), ("print", "엇갈린 받침", "1개", block_plan())])
    out.append(f.save("204-assembly.svg", "204 비스듬한 축의 구름 접촉 조립 그림"))
    return out
