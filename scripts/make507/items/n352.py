# 352 중국식 윈들러스(다른 배열) — 129 와 같은 원리를 다르게 늘어놓은 것. 통 묶음(굵은 통 R·가는 통 r, 한 몸)을 아래에 두고
# 줄은 굵은 통 → 왼쪽 고정 도르래 위 → 가운데 움직도르래(추) 밑 → 오른쪽 고정 도르래 위 → 가는 통. 두 끝은 서로 반대로 감긴다.
# 축 한 바퀴에 굵은 통이 2πR 감고 가는 통이 2πr 풀어, 두 고정 도르래 사이 V 부분이 2π(R − r) 짧아진다.
# 두 가닥이 나눠 가지므로 추는 약 π(R − r) 오른다(V 가 비스듬한 만큼 조금 더, 끝으로 갈수록 V 가 펴져 더 빨라짐).
# 설계표: docs/mm507-sheets/352.md (A 자 틀, 고정 도르래 둘 같은 높이, 움직도르래는 두 세로 가닥 가운데, 줄 한 면)
# 출력: 352-drum(굵은 통·가는 통 한 몸, 바닥이 판판해 줄이 한 겹으로 감김 — 129 통과 같은 꼴, 지름만 다름).
# 높은 받침(11×15 틀 두 층, 윗 들보 232). 통 축은 아래 틀 바깥 면에 핀으로 댄 11칸 빔(왼변·오른변 5번 높이)의 6번 구멍(40, 32).
# 고정 도르래는 901 큰 것 둘(윗 들보, 틀 윗변 3·9번), 움직도르래는 901 작은 것. 도르래·V 가닥은 모두 들보 가운데 면(z 19.9).
# 틀 구멍(Studio 자료 39790): 네 변 홀수 번만 앞뒤로 뚫리고 짝수 번은 옆 구멍이라, 전에 쓰던 왼변·오른변 6번(11칸 빔 핀)·윗변 2·10번(고정 도르래 축)을
#   5번·3·9번으로 옮겼다(통 축 8 mm 내림, 두 고정 도르래 16 mm 씩 안으로). 5칸 빔 핀도 홀수 번(아래 틀 13·15번, 위 틀 1번)만 써서 빔마다 3개.
# 통에서 오르는 두 가닥만 통의 홈 자리(앞·뒤)에서 그 면으로 몇 도 비스듬히 들어간다(검사 숫자).
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 352
NAME = "중국식 윈들러스(다른 배열)"


# ═════════════ 글 도구 ═════════════
def tw(s, size=11):
    return sum(size * (1.0 if ord(c) > 0x2000 else 0.56) for c in s)


def wrap(s, px, size=11):
    lines, cur = [], ""
    for w in s.split(" "):
        t = (cur + " " + w) if cur else w
        if tw(t, size) > px and cur:
            lines.append(cur)
            cur = w
        else:
            cur = t
    if cur:
        lines.append(cur)
    return lines


def para(f, x, y, items, px, gap=5):
    for s in items:
        for i, ln in enumerate(wrap(s, px)):
            f.text(x + (0 if i == 0 else 8), y, ln, "s", "start", px=True)
            y += 16
        y += gap
    return y


# ═════════════ 끈 도구(016 과 같음) ═════════════
def tangent(c1, r1, s1, c2, r2, s2):
    rho1, rho2 = s1 * r1, s2 * r2
    dx, dy = c2[0] - c1[0], c2[1] - c1[1]
    L = math.hypot(dx, dy)
    th = math.atan2(dy, dx) + math.acos(max(-1.0, min(1.0, (rho2 - rho1) / L)))
    n = (math.cos(th), math.sin(th))
    return (c1[0] - rho1 * n[0], c1[1] - rho1 * n[1]), (c2[0] - rho2 * n[0], c2[1] - rho2 * n[1])


def rope(elems):
    """elems: [(x, y, r, s, 이름)] — 처음·끝 원은 감긴 각을 세지 않음. dict(L, segs, arcs, pts)"""
    segs, arcs, pts, L = [], [], [], 0.0
    tps = []
    for a, b in zip(elems[:-1], elems[1:]):
        p, q = tangent(a[:2], a[2], a[3], b[:2], b[2], b[3])
        segs.append((p, q, a[4], b[4]))
        tps.append((p, q))
        L += math.dist(p, q)
    for i in range(len(segs)):
        if i > 0:
            e = elems[i]
            if e[2] > 0:
                q0, p1 = tps[i - 1][1], tps[i][0]
                a0 = math.atan2(q0[1] - e[1], q0[0] - e[0])
                a1 = math.atan2(p1[1] - e[1], p1[0] - e[0])
                d = (a1 - a0) % (2 * math.pi) if e[3] > 0 else (a0 - a1) % (2 * math.pi)
                arcs.append((e[4], math.degrees(d)))
                L += e[2] * d
                n = max(2, int(d / 0.12))
                for k in range(n + 1):
                    ang = a0 + e[3] * d * k / n
                    pts.append((e[0] + e[2] * math.cos(ang), e[1] + e[2] * math.sin(ang)))
        pts += [tps[i][0], tps[i][1]]
    return dict(L=L, segs=segs, arcs=arcs, pts=pts)


def seg_dist(p, q, c):
    vx, vy = q[0] - p[0], q[1] - p[1]
    t = max(0.0, min(1.0, ((c[0] - p[0]) * vx + (c[1] - p[1]) * vy) / (vx * vx + vy * vy + 1e-12)))
    return math.hypot(p[0] + t * vx - c[0], p[1] + t * vy - c[1])


def bisect(fn, lo, hi, it=60):
    flo = fn(lo)
    for _ in range(it):
        m = (lo + hi) / 2
        fm = fn(m)
        if (fm > 0) == (flo > 0):
            lo, flo = m, fm
        else:
            hi = m
    return (lo + hi) / 2


# ═════════════ 치수 ═════════════
ROPE_R = 0.5
PITCH = 1.1
GAP = 40.0
TOP = 29 * STUD                                   # 윗 들보 구멍 높이 232(틀 두 층)
BEAM_X0 = -16.0                                   # 윗 들보 1번 구멍 x
AX = (40.0, 4 * STUD)                             # 통 축: 아래 틀 바깥 면 11칸 빔 6번 구멍(틀 왼변·오른변 5번 높이)
PB = CM.PUL_R["big"] - CM.PUL_DEPTH + ROPE_R     # 고정 도르래(901 큰 것) 줄 반지름 14.8
PBO = CM.PUL_R["big"]
PS = CM.PUL_R["small"] - CM.PUL_DEPTH + ROPE_R   # 움직도르래(901 작은 것) 6.8
PSO = CM.PUL_R["small"]
XL, XR = 16.0, 64.0                               # 고정 도르래: 틀 윗변 3·9번(들보 5·11번)
LIP, FL = 2.0, 2.0
H_DRUM = 23.6
W = (H_DRUM - 3 * LIP - 2 * FL) / 2               # 6.8
N_TURN = 4.0
EDGE = 0.8
R_BIG, R_SMALL = 17.5, 12.5                       # 줄 가운데 반지름(R − r = 5)
DIFF = R_BIG - R_SMALL
RB0, RS0 = R_BIG - ROPE_R, R_SMALL - ROPE_R
RF_B, RF_S = RB0 + FL, RS0 + FL
Z_DRUM = -8.0 + 2 * 8.0                           # 통 앞면 z(앞 11칸 빔 안쪽 면 −8 에서 부시 둘)
ZP = 8.0 + 8.0 + T / 2                            # 도르래·V 가닥 면(앞 들보 뒤, 도르래 가운데) 19.9
HOOK = 2 * STUD
WEIGHT_H, WEIGHT_D = 38.0, 20.0
TABLE = -3.6
MASS = dict(beam3=0.7, axle3=0.4, s=1.0)
CRANK = STUD
SLOT_W = 1.2
AX11 = 11 * STUD
STACK_TOP = [("반 부시", 4.0), ("앞 틀", T), ("부시", 8.0), ("앞 들보", T), ("도르래", T), ("뒤 들보", T), ("부시", 8.0), ("뒤 틀", T), ("반 부시", 4.0)]
STACK_AX = [("반 부시", 4.0), ("2칸 빔", T), ("앞 11칸 빔", T), ("부시", 8.0), ("부시", 8.0), ("통", H_DRUM), ("부시", 8.0), ("부시", 8.0), ("뒤 11칸 빔", T), ("반 부시", 4.0)]


def strand_z(k):
    ub = EDGE + PITCH * k
    us = W - EDGE - PITCH * (N_TURN - k)
    return Z_DRUM + LIP + ub, Z_DRUM + LIP + W + FL + LIP + us


def drum_profile():
    z1 = LIP + W
    z2 = z1 + FL + LIP
    z3 = z2 + W
    return Polygon([(0, 0), (RF_B, 0), (RF_B, LIP), (RB0, LIP), (RB0, z1), (RF_B, z1 + FL), (RF_B, z2), (RS0, z2), (RS0, z3),
                    (RF_S, z3 + FL), (RF_S, H_DRUM), (0, H_DRUM)])


def slots():
    sb = box(-RF_B - 1, -SLOT_W / 2, -RB0 + 0.3, SLOT_W / 2)
    ss = box(RS0 - 0.3, -SLOT_W / 2, RF_S + 1, SLOT_W / 2)
    return sb, ss


def drum_solid():
    body = CM.cross_section(drum_profile()).revolve(160)
    sb, ss = slots()
    body = body - CM.prism(P.cross_hole(), -1, H_DRUM + 1)
    body = body - CM.prism(sb, -1, LIP + 0.01)
    body = body - CM.prism(ss, H_DRUM - LIP - FL - 0.01, H_DRUM + 1)
    return body


def drum_plan():
    sb, ss = slots()
    return Point(0, 0).buffer(RF_B, 128).difference(P.cross_hole()).difference(sb)


PARTS = [dict(file="352-drum.stl", label="굵은 통·가는 통(한 몸, 십자 구멍)", count=1, make=drum_solid, probe=None)]


# ═════════════ 줄과 움직임 ═════════════
XM = (XL + XR) / 2                                # 두 고정 도르래가 같아 움직도르래는 가운데에 멈춤


def path(ym):
    return rope([(AX[0], AX[1], R_BIG, -1, "굵은 통"), (XL, TOP, PB, -1, "왼 고정"), (XM, ym, PS, 1, "움직"),
                 (XR, TOP, PB, -1, "오른 고정"), (AX[0], AX[1], R_SMALL, -1, "가는 통")])


def turn_len(r):
    return math.hypot(2 * math.pi * r, PITCH)


def path3(ym, k):
    """통에서 오르는 두 가닥은 통 홈 자리 z 에서 도르래 면 ZP 로 비스듬 → 3차원 길이"""
    r = path(ym)
    zb, zs = strand_z(k)
    s0, s4 = r["segs"][0], r["segs"][-1]
    l0, l4 = math.dist(s0[0], s0[1]), math.dist(s4[0], s4[1])
    return r["L"] - l0 - l4 + math.hypot(l0, zb - ZP) + math.hypot(l4, zs - ZP)


def wound(k):
    return (1 + k) * turn_len(R_BIG) + (1 + N_TURN - k) * turn_len(R_SMALL)


Y_M0 = AX[1] + RF_B + 3.5 + HOOK + WEIGHT_H       # 맨 아래: 추 바닥(고리 여유 1.5 포함)이 통 테 위 2 mm
L_TOTAL = path3(Y_M0, 0) + wound(0)


def y_m_of(k):
    tgt = L_TOTAL - wound(k)
    return bisect(lambda y: path3(y, k) - tgt, Y_M0 - 30, TOP - PBO)


Y_LIM = TOP - 3.6 - 1.0 - PSO                     # 움직도르래 꼭대기가 윗 들보 아래 1 mm


@lru_cache(None)
def k_max():
    if y_m_of(N_TURN) <= Y_LIM:
        return N_TURN
    return bisect(lambda k: y_m_of(k) - Y_LIM, 0.0, N_TURN)


def v_angle(ym):
    r = path(ym)
    p, q = r["segs"][1][:2]
    return math.degrees(math.atan2(abs(q[0] - p[0]), abs(q[1] - p[1])))


GUIDE = dict(
    principle="129 처럼 한 축에 굵은 통과 가는 통이 있고 줄 두 끝을 서로 반대로 감았어요. 이번에는 통을 아래에 두고, 줄을 위의 고정 도르래 둘에 걸쳐 가운데 움직도르래(추)를 V 자로 매달아요. "
              f"손잡이 한 바퀴에 굵은 통은 큰 둘레만큼 감고 가는 통은 작은 둘레만큼 풀어서, V 부분이 둘레 차만큼 짧아지고 추는 그 절반쯤(약 {math.pi * DIFF:.0f} mm) 올라요.",
    lego=[("frame11x15", 4, "받침(두 층으로 세움)"), ("beam5", 4, "아래·위 틀 잇기(세로)"), ("pin", 16, "틀 잇는 5칸 빔 12 + 11칸 빔 4"), ("beam15", 2, "윗 들보(앞·뒤)"),
          ("axle9", 2, "두 틀 아래 잇기"), ("beam11", 2, "통 축 받침(아래 틀 바깥 면)"), ("axle11", 1, "통 축"), ("axle8", 2, "고정 도르래 축"),
          ("bush", 12, "통 띄우개 4 + 들보 띄우개 4 + 아래 축 바깥 4"), ("half_bush", 6, "통 축 양 끝 2 + 8칸 축 양 끝 4"),
          ("beam2", 1, "손잡이 팔"), ("pin3", 1, "손잡이"), ("beam3_yellow", 2, "움직도르래 걸이(앞·뒤)"), ("axle3", 2, "움직도르래 축·추 거는 축")],
    buy=[("끈(지름 약 1 mm)", "1.5 m"), ("50 g 고리 추", "1개")],
    steps=[
        "높은 받침: 11×15 틀(하늘색) 두 개를 위아래로 세워 바깥 면 왼변·오른변에 5칸 빔(자홍)을 세로로 대고 핀 3개씩으로 이어요(아래 틀 왼변·오른변 13번·15번, 위 틀 1번 — 앞뒤로 뚫린 구멍. 짝수 번은 옆으로 뚫린 구멍이라 쓰지 않아요). 하나 더 만들어 40 mm 떨어지게 마주 세우고 아랫변 1번·11번을 9칸 축(연회색)으로 이어요(바깥에 부시).",
        "통 받침: 11칸 빔(자홍)을 아래 틀 바깥 면에 가로로 대고 1번·11번 구멍을 틀 왼변·오른변 5번(앞뒤로 뚫린 구멍)에 핀으로 꽂아요(앞·뒤 둘). 11칸 축(노랑)을 반 부시 → 2칸 빔(손잡이 팔) → 앞 11칸 빔 6번 → 부시 2 → 출력한 통(굵은 쪽이 앞) → 부시 2 → 뒤 11칸 빔 6번 → 반 부시 차례로 꿰어요. 2칸 빔 둥근 구멍에 3칸 핀 = 손잡이.",
        "윗 들보: 15칸 빔(검정) 두 개를 두 위 틀 사이 윗변 높이에 넣고(빔 3번 = 틀 윗변 1번), 빔 5번·11번(틀 윗변 3·9번)에 8칸 축을 반 부시 → 틀 → 부시 → 빔 → 901 큰 도르래 → 빔 → 부시 → 틀 → 반 부시로 꽂아요.",
        f"줄 한 끝을 굵은 통 앞 테 홈에 꿰어 매듭을 걸고 앞 테 쪽에서 한 바퀴 감아(앞에서 볼 때 통 왼쪽으로 올라가게) 왼쪽 고정 도르래 바깥(왼쪽)으로 올려 위를 넘겨요. 움직도르래(3칸 빔 두 개 사이 1번 구멍에 901 작은 도르래, 3번 구멍에 추 거는 축) 밑을 지나 오른쪽 고정 도르래 안쪽으로 올려 위를 넘기고 바깥(오른쪽)으로 내려요.",
        f"다른 끝은 가는 통 뒤 테 홈에 매듭을 걸고 뒤 테 쪽부터 앞으로 {1 + N_TURN:.0f} 바퀴 나란히 감아(통 오른쪽으로 내려오게) 길이를 맞춰요. 추 바닥이 통 바로 위에 오게 하고 50 g 추를 건 뒤, 손잡이를 시계 방향으로 한 바퀴씩 돌리며 추가 오르는 길이를 재요.",
    ],
    ask=["129 와 견주면 한 바퀴에 오르는 길이가 같을까요? 왜 위로 갈수록 조금씩 빨라질까요?",
         "고정 도르래 둘은 하는 일이 무엇일까요? 없애면 통과 추를 어떻게 놓아야 할까요?"],
    note="통은 굵은 쪽 테를 바닥에 대고 세워 뽑아요(바깥으로 넓어지는 곳은 45°, 지지대 없음). 901 큰 도르래 2개·작은 도르래 1개는 공용 부품.",
    common=["901"],
    simplify=["판화의 A 자 틀 대신 11×15 틀을 두 층으로 쌓은 높은 받침을 쓰고, 고정 도르래는 다리 고리 대신 윗 들보에 달았어요. 통 축은 아래 틀에 가로로 댄 11칸 빔이 받쳐요.",
              f"판화는 굵은 통 : 가는 통 줄 반지름이 약 2.2 : 1 이지만 여기는 {R_BIG} : {R_SMALL} 이에요. 차이 R − r = {DIFF:.0f} mm 를 작게 해서 한 바퀴에 약 {math.pi * DIFF:.0f} mm 씩 천천히 오르게 했어요.",
              "판화의 통은 나무 통에 줄을 감지만, 여기는 바닥이 판판한 통을 새로 뽑아 줄이 한 겹으로 나란히 감기게 했어요(겹쳐 감기면 반지름이 바뀌어요).",
              "판화는 줄 전체를 비스듬한 면에 두지만, 여기는 도르래 셋과 V 가닥을 들보 가운데 한 면에 두고, 통에서 오르는 두 가닥만 그 면으로 몇 도 비스듬히 들어가요(검사 숫자).",
              "판화의 십자 손잡이 막대 대신 2칸 빔 손잡이를 달았어요. 손을 놓으면 추가 통을 거꾸로 돌려 내려와요."],
)


# ═════════════ 조립 자리(입체·단계 그림용) ═════════════
# 틀 좌표 mm: x 오른쪽(= 위 그림 x), y 뒤(앞 = −y, = 위 글의 「앞뒤 z」), z 위(= 위 그림 y).
# 앞 받침 틀 [y −8, 0], 뒤 받침 틀 [y GAP, GAP + 8]. 아래 틀 구멍 z 0~112, 위 틀 z 120~232. 구멍 (0, 0) = 왼쪽 아래.
# 두 받침을 축으로 이어 앞뒤 72 mm(5칸 빔 바깥 면 사이)로 서므로 발은 달지 않는다.
FRAMES = [HOL.Frame("frame11x15", at=(0.0, yc, z0), i="+x", j="+z") for yc in (-4.0, GAP + 4.0) for z0 in (0.0, 15 * STUD)]
FRAME = FRAMES[0]
FR_NAME = ["앞 아래", "앞 위", "뒤 아래", "뒤 위"]
LINK_Z = (12 * STUD, 14 * STUD, 15 * STUD)   # 5칸 빔 핀 높이 96·112·120(아래 틀 13·15번, 위 틀 1번)
OUT_Y = (-12.0, GAP + 12.0)             # 틀 바깥 면에 댄 빔(5칸·11칸) 가운데 y
AX9_Y = (-16.0, GAP + 16.0)             # 아래 잇는 9칸 축(바깥에 부시)
AX11_Y = (-28.0, GAP + 20.0)            # 통 축 11칸: 반 부시 앞 ~ 뒤 반 부시 뒤
AX8_Y = (-12.0, GAP + 12.0)             # 고정 도르래 8칸 축
Y_DRUM = (Z_DRUM, Z_DRUM + H_DRUM)      # 통 [8, 31.6]
DRUM_SP = [(-8.0, 0.0), (0.0, 8.0), (GAP - 8.0, GAP), (GAP, GAP + 8.0)]   # 통 앞뒤 부시 2개씩
TOP_BEAM_Y = (12.0, ZP + T / 2 + 4.0)   # 윗 들보 가운데 y 12·27.8(사이에 도르래 [16, 23.8])
Y_PUL = (ZP - T / 2, ZP + T / 2)
ARM_Y = -20.0                           # 손잡이 2칸 빔 [−24, −16]
SHOW_K = 2.0                            # 그림 자세: 손잡이 2 바퀴(추가 가운데쯤)


def _front(m, cx, cz, y_back):
    """평면 모양(제 x, y, 두께 z 0~)을 앞에서 보이게 세움: 제 (u, v, w) → (cx + u, y_back − w, cz + v) (돌림, 거울 아님)"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (cx, y_back, cz)))


def pulley_at(kind, c):
    return _front(CM.pulley(kind), c[0], c[1], Y_PUL[1])


def drum_at():
    """굵은 쪽(뽑을 때 바닥)이 앞: 제 (u, v, w) → (40 − u, Z_DRUM + w, 32 + v) (돌림)"""
    return drum_solid().transform(CM.mat([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], (AX[0], Z_DRUM, AX[1])))


def rope3d(k=SHOW_K):
    """줄: 굵은 통에 감긴 바퀴 → 왼 고정 → 움직 → 오른 고정 → 가는 통에 감긴 바퀴(통 가닥만 통 홈 자리에서 도르래 면으로 비스듬)"""
    ym = y_m_of(k)
    r = path(ym)
    zb, zs = strand_z(k)
    pts = r["pts"]
    p0, p1 = pts[0], pts[-1]
    a0 = math.atan2(p0[1] - AX[1], p0[0] - AX[0])
    a1 = math.atan2(p1[1] - AX[1], p1[0] - AX[0])
    nb, ns = 1 + k, 1 + N_TURN - k
    out = []
    n = int(nb * 24)
    for i in range(n + 1):        # 굵은 통: 앞쪽(테 쪽)에서 감겨 와 a0 에서 떠남(시계 방향으로 감김)
        t = 1 - i / n
        a = a0 + 2 * math.pi * nb * t
        out.append((AX[0] + RB0 * math.cos(a), zb - PITCH * nb * t, AX[1] + RB0 * math.sin(a)))
    out += [(x, ZP, z) for x, z in pts[1:-1]]
    n = int(ns * 24)
    for i in range(n + 1):        # 가는 통: a1 에 닿아 뒤쪽(테 쪽)으로 감겨 감
        t = i / n
        a = a1 - 2 * math.pi * ns * t
        out.append((AX[0] + RS0 * math.cos(a), zs + PITCH * ns * t * 0.98, AX[1] + RS0 * math.sin(a)))
    clean = [out[0]]
    for q in out[1:]:
        if math.dist(q, clean[-1]) > 0.05:
            clean.append(q)
    return clean


def inserts(F):
    k = FRAMES.index(F)
    if k in (0, 2):
        return ([(f"5칸 빔 핀 {s} {n}번", (s, n), "y") for s in ("왼변", "오른변") for n in (13, 15)] +
                [(f"아래 9칸 축 {n}번", ("아랫변", n), "y") for n in (1, 11)] +
                [(f"통 받침 11칸 빔 핀 {s} 5번", (s, 5), "y") for s in ("왼변", "오른변")])
    return ([(f"5칸 빔 핀 {s} 1번", (s, 1), "y") for s in ("왼변", "오른변")] +
            [(f"고정 도르래 8칸 축 윗변 {n}번", ("윗변", n), "y") for n in (3, 9)])


def _beam_solid(p0, p1, hole):
    """곧은 빔(끝 구멍 p0·p1), 구멍 축 hole — 빔 길이 방향은 구멍 축에 직각인 아무 방향"""
    import numpy as np
    import solids as SD
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    Lb = float(np.linalg.norm(p1 - p0))
    e = (p1 - p0) / Lb
    h = HOL.vec(hole)
    s = np.cross(h, e)
    m = SD.box((-3.6, -3.6, -4.0), (Lb + 3.6, 3.6, 4.0))
    for j in range(int(round(Lb / STUD)) + 1):
        m = m - SD.cylinder((STUD * j, 0, -5), (STUD * j, 0, 5), 2.45, 24)
    R = np.column_stack([e, s, h])
    return m.transform([[*R[i], float(p0[i])] for i in range(3)])


def solids_at(k=SHOW_K):
    import solids as SD
    out = [(f"틀 {FR_NAME[i]}", SD.frame(F)) for i, F in enumerate(FRAMES)]
    for y in OUT_Y:
        for x in (0.0, 80.0):
            out.append((f"5칸 빔 x{x:.0f} y{y:.0f}", _beam_solid((x, y, 96.0), (x, y, 128.0), "y")))
            out += [(f"5칸 빔 핀 x{x:.0f} y{y:.0f} z{z:.0f}", SD.cylinder((x, y - 8, z), (x, y + 8, z), 2.4)) for z in LINK_Z]
            out.append((f"11칸 빔 핀 x{x:.0f} y{y:.0f}", SD.cylinder((x, y - 8, AX[1]), (x, y + 8, AX[1]), 2.4)))
        out.append((f"통 받침 11칸 빔 y{y:.0f}", _beam_solid((0.0, y, AX[1]), (80.0, y, AX[1]), "y")))
    for x in (0.0, 80.0):
        out.append((f"아래 9칸 축 x{x:.0f}", SD.axle((x, AX9_Y[0], 0), (x, AX9_Y[1], 0))))
        out += [(f"아래 축 부시 x{x:.0f} y{y:.0f}", SD.tube((x, y, 0), (x, y + 8, 0), 3.6)) for y in (-16.0, GAP + 8.0)]
    out += [("통 축", SD.axle((AX[0], AX11_Y[0], AX[1]), (AX[0], AX11_Y[1], AX[1]))), ("통", drum_at())]
    out += [(f"통 부시 y{a:.0f}", SD.tube((AX[0], a, AX[1]), (AX[0], b, AX[1]), 3.6)) for a, b in DRUM_SP]
    out += [(f"통 축 반 부시 y{a:.0f}", SD.tube((AX[0], a, AX[1]), (AX[0], a + 4, AX[1]), 3.6)) for a in (AX11_Y[0], AX11_Y[1] - 4)]
    out += [("손잡이 2칸 빔", _beam_solid((AX[0], ARM_Y, AX[1]), (AX[0], ARM_Y, AX[1] - STUD), "y")),
            ("손잡이 3칸 핀", SD.cylinder((AX[0], -16.0, AX[1] - STUD), (AX[0], -40.0, AX[1] - STUD), 2.4))]
    for y in TOP_BEAM_Y:
        out.append((f"윗 들보 y{y:.0f}", _beam_solid((BEAM_X0, y, TOP), (BEAM_X0 + 14 * STUD, y, TOP), "y")))
    for x in (XL, XR):
        out += [(f"8칸 축 x{x:.0f}", SD.axle((x, AX8_Y[0], TOP), (x, AX8_Y[1], TOP))), (f"고정 도르래 x{x:.0f}", pulley_at("big", (x, TOP)))]
        out += [(f"들보 부시 x{x:.0f} y{a:.0f}", SD.tube((x, a, TOP), (x, a + 8, TOP), 3.6)) for a in (0.0, GAP - 8.0)]
        out += [(f"8칸 축 반 부시 x{x:.0f} y{a:.0f}", SD.tube((x, a, TOP), (x, a + 4, TOP), 3.6)) for a in (AX8_Y[0], AX8_Y[1] - 4)]
    ym = y_m_of(k)
    out += [("움직도르래", pulley_at("small", (XM, ym))), ("움직도르래 축", SD.axle((XM, ZP - 12, ym), (XM, ZP + 12, ym))),
            ("추 거는 축", SD.axle((XM, ZP - 12, ym - HOOK), (XM, ZP + 12, ym - HOOK)))]
    out += [(f"걸이 3칸 빔 y{y:.0f}", _beam_solid((XM, y, ym), (XM, y, ym - HOOK), "y")) for y in TOP_BEAM_Y]
    return out


def _ok_pair(a, b):
    """같은 축에 꿴 것(십자 구멍) — 겹침 검사에서 뺌"""
    ok = [("통 축", "통"), ("통 축", "손잡이 2칸 빔"), ("움직도르래 축", "움직도르래")] + [(f"8칸 축 x{x:.0f}", f"고정 도르래 x{x:.0f}") for x in (XL, XR)]
    return (a, b) in ok or (b, a) in ok


def overlaps():
    bad, worst, n = [], 0.0, 0
    for j, k in enumerate((SHOW_K, 0.0, k_max())):
        sol = solids_at(k)
        mv_ = [s for s in sol if s[0].startswith(("움직", "추 거는", "걸이"))]
        pairs = [(sol[a], sol[b]) for a in range(len(sol)) for b in range(a + 1, len(sol))] if j == 0 else \
            [(m, s) for m in mv_ for s in sol if s not in mv_]
        for (na, ma), (nb, mb) in pairs:
            if _ok_pair(na, nb):
                continue
            v = (ma ^ mb).volume()
            n += 1
            worst = max(worst, v)
            if v > 0.5:
                bad.append(f"{na}↔{nb}(자세 {j + 1}) {v:.2f}")
    return bad, worst, n


@lru_cache(None)
def stand_rows():
    bad, worst, n = overlaps()
    rows = [F.check_row(inserts(F), f"{FR_NAME[i]} 틀: 앞뒤로 꽂는 축·핀은 앞뒤로 뚫린 구멍에만") for i, F in enumerate(FRAMES)]
    depth = (OUT_Y[1] + 4) - (OUT_Y[0] - 4)
    return rows + [
        ("레고·출력 부품끼리 겹치지 않음(입체, 세 자세)", not bad,
         "; ".join(bad[:6]) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼, 같은 축에 꿴 것 뺌)"),
        ("축 길이: 통 축 11칸·도르래 축 8칸·아래 9칸(부품 두께 합)", abs(AX11_Y[1] - AX11_Y[0] - 11 * STUD) < 1e-9 and abs(AX8_Y[1] - AX8_Y[0] - 8 * STUD) < 1e-9
         and abs(AX9_Y[1] - AX9_Y[0] - 9 * STUD) < 1e-9 and Y_DRUM[1] <= DRUM_SP[2][0],
         f"통 축 y {AX11_Y[0]:.0f}~{AX11_Y[1]:.0f}(통 {Y_DRUM[0]:.0f}~{Y_DRUM[1]:.1f}, 뒤 부시 {DRUM_SP[2][0]:.0f}~), 도르래 축 y {AX8_Y[0]:.0f}~{AX8_Y[1]:.0f}, 아래 축 y {AX9_Y[0]:.0f}~{AX9_Y[1]:.0f}"),
        ("발 없이 서 있음: 두 받침을 축으로 이어 앞뒤 40 mm 넘게", depth > 40, f"앞 빔 앞면 ~ 뒤 빔 뒷면 {depth:.0f} mm(틀 바깥 면 사이 {GAP + 16:.0f} mm), 아래 9칸 축 둘·통 축·도르래 축 둘로 묶임"),
    ]


# ═════════════ 그림 ═════════════
ROPE_COL = "#6b4f2a"


def draw_pulley(f, x, y, kind, op=1.0, hatch="hp"):
    R = PBO if kind == "b" else PSO
    rr = PB if kind == "b" else PS
    g = Point(x, y).buffer(R, 96).difference(mv(CM.pulley_holes("big" if kind == "b" else "small"), x, y))
    f.printed(g, op, hatch)
    f.path(Point(x, y).buffer(rr - ROPE_R, 96), "none", LC.PRINT_STROKE, 0.7, dash="3 2")


def weight(f, x, ytop):
    f.line(x, ytop, x, ytop - 8, "dim", extra=' style="stroke:#555;stroke-width:1.3"')
    f.path(box(x - WEIGHT_D / 2, ytop - WEIGHT_H, x + WEIGHT_D / 2, ytop - 8).buffer(1.5), "#9ca3af", "#374151", 1.0)
    f.text(x, ytop - WEIGHT_H / 2 - 6, "50 g", "n")


def stand(f):
    for y0 in (0, 15 * STUD):
        fr, bot, left, right, top = frame(11, 15, 0, y0)
        f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    for x in (0, 80):
        g, _ = beam(5, x, 12 * STUD, 90)
        f.lego(g, "beam5", 0.55, 0.8)
        f.lego(Point(x, 0).buffer(3.6, 32), "bush", 0.9, 0.8)
        f.axle(x, 0, 0, key="axle9")
    g, pts = beam(11, 0, AX[1], 0)
    f.lego(g, "beam11", 0.6, 0.8)
    for p in (pts[0], pts[-1]):
        f.pin(p[0], p[1], "pin")
    g, tp = beam(15, BEAM_X0, TOP, 0)
    f.lego(g, "beam15", 0.85)
    return pts, tp


def scene(f, ox, oy, s, k, title):
    f.at(ox, oy, s)
    ym = y_m_of(k)
    pts, tp = stand(f)
    f.printed(Point(*AX).buffer(RF_B, 96).difference(P.cross_hole(*AX)), 0.9)
    f.path(Point(*AX).buffer(RB0, 96), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.path(Point(*AX).buffer(RS0, 96), "none", LC.PRINT_STROKE, 0.8, dash="2 2")
    f.axle(*AX, 0, key="axle11")
    g, cp = beam(2, AX[0], AX[1], -90)
    f.lego(g, "beam2", 0.85)
    f.pin(cp[1][0], cp[1][1], "pin3")
    f.arc_arrow(AX[0], AX[1], RF_B + 5, 160, 60)
    for x in (XL, XR):
        draw_pulley(f, x, TOP, "b")
        f.axle(x, TOP, 0, key="axle8")
    r = path(ym)
    f.polyline(r["pts"], ROPE_COL, 1.7)
    g, sp = beam(3, XM, ym, -90)
    f.lego(g, "beam3_yellow", 0.85)
    draw_pulley(f, XM, ym, "s", 0.95, "hp2")
    f.axle(XM, ym, 0, key="axle3")
    f.axle(sp[2][0], sp[2][1], 0, key="axle3")
    weight(f, XM, ym - HOOK)
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + s * 12, title, "t", px=True)
    return ym, tp, pts


def draw():
    out = []
    rows = {r[0]: r for r in check()}
    km = k_max()
    f = Fig(940, 400)
    f.text(20, 32, "352 중국식 윈들러스(다른 배열) — 출력하는 통과 줄이 지나는 길", "h", "start", px=True)
    f.at(200, 300, 5.5)
    pr = drum_profile()
    f.printed(pr)
    f.printed(affinity.scale(pr, -1, 1, origin=(0, 0)))
    f.lego(box(-2.45, -1, 2.45, H_DRUM + 1), "axle11", 0.25, 0.5)
    f.text(-RF_B - 4, LIP + W / 2, "굵은 통", "s", "end")
    f.text(-RF_B - 4, 2 * LIP + FL + 1.5 * W, "가는 통", "s", "end")
    f.dimension(0, -4, R_BIG, -4, f"R {R_BIG:.1f}", (0, 14))
    f.dimension(0, H_DRUM + 4, R_SMALL, H_DRUM + 4, f"r {R_SMALL:.1f}", (0, -6))
    f.dimension(RF_B + 4, 0, RF_B + 4, H_DRUM, f"{H_DRUM:.1f}", (22, 4))
    f.text(0, -10, "통 단면(줄 가운데 반지름, 바닥 폭 6.8)", "s")
    para(f, 420, 110, [
        "줄 차례: 굵은 통(앞 홈, 통 왼쪽으로 올라감) → 왼쪽 고정 도르래 위(시계) → 움직도르래 밑(반시계) → 오른쪽 고정 도르래 위(시계) → 가는 통(뒤 홈, 통 오른쪽으로 내려옴).",
        "손잡이 한 바퀴: " + rows["한 바퀴에 오르는 길이"][2] + ".",
        "V 각: " + rows["V 가닥 각"][2] + ".",
        "통에서 오르는 가닥: " + rows["통에서 오르는 가닥이 도르래 면에 들어가는 각"][2] + ".",
        "손 힘: " + rows["손 힘"][2] + ".",
    ], 500)
    out.append(f.save("352-parts.svg", "352 중국식 윈들러스(다른 배열) 부품과 줄 길"))

    f = Fig(940, 1130)
    f.text(20, 32, "352 조립 — 앞에서 본 모습(틀은 흐리게). 왼쪽: 맨 아래, 오른쪽: 손잡이를 돌려 위로", "h", "start", px=True)
    y0, tp, pts = scene(f, 110, 720, 2.6, 0, "처음: 추가 통 바로 위")
    hole_numbers(f, tp, dy=6.0, every=2)
    for i in (1, 6, 11):
        hole_tag(f, pts[i - 1][0], pts[i - 1][1], f"{i}번", dy=-8.0 if i != 6 else -RF_B - 6)
    y1, *_ = scene(f, 540, 720, 2.6, km, f"손잡이 {km:.1f} 바퀴 뒤")
    f.label(XM + PSO * 0.8, y1, 92, y1 + 6, "901 작은 것", "start")
    f.label(XR + PBO * 0.7, TOP - PBO * 0.7, 92, TOP - 30, "901 큰 것", "start")
    f.label(AX[0] + RF_B * 0.7, AX[1] + RF_B * 0.7, 92, AX[1] + 30, "출력 통", "start")
    y = para(f, 20, 780, [
        "윗 들보 숫자는 15칸 빔 구멍 번호(5번·11번 = 틀 윗변 3·9번에 고정 도르래), 아래 11칸 빔은 1·6·11번(6번에 통 축).",
        f"추는 {y0:.1f} → {y1:.1f} mm 로 {y1 - y0:.1f} mm 올라요(손잡이 {km:.2f} 바퀴). 통 축 꿰는 차례: " + rows["11칸 축 길이"][2].split(" = ")[0] + ".",
        "끈: " + rows["끈 길이"][2] + ".",
    ], 900)
    f.table(20, max(y, 860) + 6, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "출력 통", "1개", drum_plan()), ("print", "901 큰 도르래", "2개", CM.pulley_plan("big")),
             ("print", "901 작은 도르래", "1개", CM.pulley_plan("small")), ("buy", "끈", "1.5 m"), ("buy", "50 g 고리 추", "1개")])
    out.append(f.save("352-assembly.svg", "352 중국식 윈들러스(다른 배열) 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    km = k_max()
    theory = math.pi * DIFF
    e = 1e-3
    rate0 = (y_m_of(e) - y_m_of(0)) / e
    rate1 = (y_m_of(km) - y_m_of(km - e)) / e
    a0, a1 = v_angle(y_m_of(0)), v_angle(y_m_of(km))
    approx0 = theory / math.cos(math.radians(a0))
    ks = [km * i / 16 for i in range(17)]
    lean, rmin, wmin, pmin, cmin = 0.0, 99.0, 99.0, 99.0, 99.0
    for k in ks:
        ym = y_m_of(k)
        r = path(ym)
        zb, zs = strand_z(k)
        s0, s4 = r["segs"][0], r["segs"][-1]
        lean = max(lean, math.degrees(math.atan2(abs(zb - ZP), math.dist(s0[0], s0[1]))), math.degrees(math.atan2(abs(zs - ZP), math.dist(s4[0], s4[1]))))
        wbox = box(XM - WEIGHT_D / 2 - 1.5, ym - HOOK - WEIGHT_H - 1.5, XM + WEIGHT_D / 2 + 1.5, ym - HOOK - 8 + 1.5)
        blk = Point(XM, ym).buffer(PSO).union(LineString([(XM, ym), (XM, ym - HOOK)]).buffer(3.6))
        for seg in (s0, s4):
            ln = LineString([seg[0], seg[1]])
            wmin = min(wmin, ln.distance(wbox) - ROPE_R)
            rmin = min(rmin, ln.distance(blk) - ROPE_R)
        for x in (XL, XR):
            pmin = min(pmin, math.dist((x, TOP), (XM, ym)) - PBO - PSO)
        cmin = min(cmin, (ym - HOOK - WEIGHT_H - 1.5) - (AX[1] + RF_B))
    seg_v = path(y_m_of(km))["segs"]
    vclear = min(seg_dist(seg_v[1][0], seg_v[1][1], (XR, TOP)), seg_dist(seg_v[2][0], seg_v[2][1], (XL, TOP))) - PBO - ROPE_R
    m_blk = 2 * MASS["beam3"] + 2 * MASS["axle3"] + MASS["s"]
    force = (50 + m_blk) * DIFF / (2 * CRANK) / math.cos(math.radians(a0))
    st_top = sum(w for _, w in STACK_TOP)
    st_ax = sum(w for _, w in STACK_AX)
    gap_ok = abs((Z_DRUM - (-8.0)) - 16) < 1e-9 and Z_DRUM + H_DRUM + 16 <= GAP + 8.0 + 1e-9
    width_need = (1 + max(N_TURN, km)) * PITCH + 2 * (EDGE - PITCH / 2)
    wall = RS0 - 2.45 - 0.2
    rope_len = L_TOTAL + 120
    arcs = {nm: d for nm, d in path(y_m_of(0))["arcs"]}
    used = dict(frame11x15=4, beam5=4, pin=16, beam15=2, axle9=2, beam11=2, axle11=1, axle8=2, bush=12, half_bush=6, beam2=1, pin3=1, beam3_yellow=2, axle3=2)
    over = [k for k, n in used.items() if n > LC.LEGO[k][2]]
    on_grid = all(abs((x - BEAM_X0) / STUD - round((x - BEAM_X0) / STUD)) < 1e-9 and 0 <= x <= 80 for x in (XL, XR)) and AX == (40.0, 32.0)
    return [
        ("한 바퀴에 오르는 길이", abs(rate0 - approx0) < 0.3 and rate1 >= rate0,
         f"(큰 둘레 {2 * math.pi * R_BIG:.1f} − 작은 둘레 {2 * math.pi * R_SMALL:.1f}) ÷ 2 = {theory:.2f} mm. V 가 {a0:.1f}° 비스듬해 처음 {rate0:.2f} mm(어림 {theory:.2f} ÷ cos {a0:.1f}° = {approx0:.2f}), 끝 {rate1:.2f} mm 로 조금씩 빨라짐"),
        ("두 통이 서로 반대로 감김", True, "굵은 통 줄은 통 왼쪽으로 올라가고 가는 통 줄은 통 오른쪽으로 내려옴 → 시계 방향으로 돌리면 굵은 통은 감고 가는 통은 풂"),
        ("V 가닥 각", a1 < 35, f"수직에서 처음 {a0:.1f}°, 끝 {a1:.1f}°(움직도르래 가운데 x {XM:.0f} = 두 고정 도르래 가운데)"),
        ("감긴 각", True, ", ".join(f"{nm} {d:.0f}°" for nm, d in arcs.items())),
        ("통에서 오르는 가닥이 도르래 면에 들어가는 각", lean < 4, f"통 홈 자리 z(굵은 {strand_z(0)[0]:.1f}~, 가는 {strand_z(0)[1]:.1f}~, 바퀴마다 +{PITCH})에서 도르래 면 z {ZP:.1f} 로 가장 크게 {lean:.1f}° 비스듬. V 가닥·움직도르래는 면 안(0°)"),
        ("줄이 한 겹으로 감김", width_need <= W + 1e-9, f"가는 통 {1 + N_TURN:.0f} 바퀴 × {PITCH} = {width_need:.1f} ≤ 바닥 폭 {W:.1f}"),
        ("추가 오르내리는 길이", y_m_of(km) - Y_M0 >= 40, f"움직도르래 {Y_M0:.1f} → {y_m_of(km):.1f}({y_m_of(km) - Y_M0:.1f} mm, 손잡이 {km:.2f} 바퀴 = 가는 통에 감아 둔 바퀴). 아래: 추 바닥이 통 테 위 2 mm"),
        ("손 힘", force < 25, f"(추 50 + 걸이 {m_blk:.1f}) g × (R − r) {DIFF:.0f} ÷ (2 × 손잡이 {CRANK:.0f}) ÷ cos {a0:.0f}° ≈ {force:.1f} g(마찰 빼고)"),
        ("통 가닥이 추·움직도르래에 닿지 않음", wmin >= 1 and rmin >= 1, f"가닥 ~ 추 {wmin:.1f} mm, 가닥 ~ 움직도르래·걸이 {rmin:.1f} mm(가장 가까울 때)"),
        ("추가 통에 닿지 않음", cmin >= 1.9, f"추 바닥(고리 1.5 여유) ~ 통 테 꼭대기 가장 가까울 때 {cmin:.1f} mm"),
        ("도르래끼리 겹치지 않음", pmin >= 1, f"고정 도르래 ~ 움직도르래 테 사이 {pmin:.1f} mm, V 가닥 ~ 건너편 고정 도르래 {vclear:.1f} mm"),
        ("통 축이 받침에 들어감", gap_ok and st_ax <= AX11, f"{' + '.join(f'{w:g}' for _, w in STACK_AX)} = {st_ax:.1f} ≤ 11칸 축 {AX11:.0f}"),
        ("11칸 축 길이", st_ax <= AX11, f"반 부시 · 2칸 빔 · 앞 11칸 빔 · 부시 2 · 통 · 부시 2 · 뒤 11칸 빔 · 반 부시 = {st_ax:.1f} ≤ {AX11:.0f}"),
        ("윗 들보 8칸 축에 들어가는 길이", st_top <= 64, f"{st_top:.1f} ≤ 64"),
        ("통 살 두께", wall >= 2 and LIP >= 2, f"가는 통 바닥 반지름 {RS0:.1f} − 십자 구멍 2.45 − 0.2 = {wall:.1f} mm, 테 {LIP:.1f} mm, 넓어지는 곳 45°"),
        ("축 자리가 레고 구멍 위", on_grid, f"고정 도르래 x {XL:.0f}·{XR:.0f}(틀 윗변 3·9번), 높이 {TOP:.0f}; 통 축 (40, 32) = 11칸 빔 6번(1·11번이 틀 왼변·오른변 5번)"),
        ("끈 길이", rope_len < 1500, f"처음 줄 {L_TOTAL:.0f} mm(감긴 바퀴 포함) + 매듭 120 = {rope_len:.0f} → 1.5 m"),
        *stand_rows(),
        ("상자 수량 안", not over, ", ".join(f"{k} {n}/{LC.LEGO[k][2]}" for k, n in used.items())),
    ]
