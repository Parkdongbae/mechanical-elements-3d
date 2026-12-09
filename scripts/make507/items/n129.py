# 129 중국식 윈들러스 — 한 축에 굵은 통(줄 반지름 R)과 가는 통(r). 줄 하나의 한 끝은 굵은 통에, 다른 끝은 가는 통에 서로 반대로 감고,
# 그 사이에 움직도르래(추)를 매단다. 축을 한 바퀴 돌리면 굵은 통이 2πR 감고 가는 통이 2πr 풀어 줄이 2π(R − r) 짧아지고,
# 두 가닥이 나눠 가지므로 도르래는 π(R − r) = (큰 둘레 − 작은 둘레) ÷ 2 오른다(원문 그대로).
# 설계표: docs/mm507-sheets/129.md (작은 통 = 큰 통 0.5, 두 가닥이 통의 앞·뒤에서 내려와 도르래가 위에서 보아 약 31° 비스듬)
# 출력: 129-drum(굵은 통·가는 통이 한 몸, 십자 구멍). 901 은 홈 바닥이 0.4 mm 라 줄이 두 바퀴째부터 겹쳐 쌓여 반지름이 바뀐다
# (1 mm 줄이면 한 겹에 약 0.8 mm → R − r = 8 이 ±10 % 흔들림). 그래서 바닥이 판판한 넓은 통(폭 6.8 mm, 줄 6 바퀴가 한 겹으로)을 새로 뽑는다.
# 움직도르래는 공용 901 큰 것(줄 지름 29.6). 두 가닥 사이의 앞뒤 거리 dz 와 좌우 거리 R + r 로 만든 3차원 거리가 29.6 이 되게 R·r 를 골랐다
# → 가닥이 곧게 서고 도르래가 위에서 보아 비스듬히(약 28°) 저절로 선다.
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
import solids as SOL
from draw import *  # noqa: F401,F403

NO = 129
NAME = "중국식 윈들러스"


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


# ═════════════ 치수 ═════════════
ROPE_R = 0.5                       # 끈 반지름(지름 1 mm)
PITCH = 1.1                        # 한 겹으로 나란히 감길 때 바퀴 사이
GAP = 40.0                         # 두 틀 안쪽 면 사이
AX = (6 * STUD, 14 * STUD)         # 통 축: 틀 윗변 7번 (48, 112) — 앞뒤로 뚫린 홀수 번 구멍(6번은 위아래로 뚫린 옆 구멍)
RM = CM.PUL_R["big"] - CM.PUL_DEPTH + ROPE_R     # 움직도르래(901 큰 것) 줄 반지름 14.8
RMO = CM.PUL_R["big"]
LIP, FL = 2.0, 2.0                 # 통 테 두께, 테가 통 바닥보다 높은 만큼
H_DRUM = 23.6                      # 통 높이(두 틀 사이 40 = 부시 8 + 23.6 + 부시 8 + 틈 0.4)
W = (H_DRUM - 3 * LIP - 2 * FL) / 2              # 통 바닥 폭 6.8(줄 6 바퀴)
N_TURN = 2.0                       # 가는 통에 처음 감아 두는 바퀴(= 올릴 수 있는 바퀴), 묶는 바퀴 1 은 따로
EDGE = 0.8                         # 줄 가운데 ~ 테 안쪽 면
DIFF = 5.0                         # R − r
Z_DRUM = 8.0                       # 앞 틀 안쪽 면 ~ 통 아랫면(부시 8)


def strand_z(k):
    """크랭크를 k 바퀴 돌렸을 때 두 가닥의 앞뒤 자리 z(앞 틀 안쪽 면 = 0). 둘 다 바퀴마다 뒤로 PITCH 씩 옮겨 가 사이가 그대로"""
    ub = EDGE + PITCH * k                                   # 굵은 통: 앞 테 쪽에서부터 감겨 감
    us = W - EDGE - PITCH * (N_TURN - k)                    # 가는 통: 뒤 테 쪽 묶은 곳으로 풀려 감
    zb = Z_DRUM + LIP + ub
    zs = Z_DRUM + LIP + W + FL + LIP + us
    return zb, zs


DZ = strand_z(0)[1] - strand_z(0)[0]
SUM = math.sqrt((2 * RM) ** 2 - DZ ** 2)          # R + r (가닥 두 개의 3차원 거리 = 도르래 줄 지름)
R_BIG = (SUM + DIFF) / 2
R_SMALL = (SUM - DIFF) / 2
RB0, RS0 = R_BIG - ROPE_R, R_SMALL - ROPE_R       # 통 바닥 반지름
RF_B, RF_S = RB0 + FL, RS0 + FL                   # 테 반지름
YAW = math.degrees(math.atan2(DZ, SUM))           # 도르래가 위에서 보아 비스듬한 각
XB, XS = AX[0] - R_BIG, AX[0] + R_SMALL           # 두 가닥 x
XM = (XB + XS) / 2                                # 도르래 가운데 x
HOOK = 3 * STUD                                   # 도르래 가운데 ~ 추 거는 축(5칸 빔 2·5번). 16 이면 축이 도르래 테(반지름 16)를 뚫음
HOOK_TOP = STUD                                   # 걸이 빔 맨 위 구멍 ~ 도르래 가운데
WEIGHT_H, WEIGHT_D = 38.0, 20.0
TABLE = -3.6
MASS = dict(beam5=1.1, axle3=0.4, b=3.5)
CRANK = STUD                                      # 손잡이 팔(2칸 빔) 길이
SLOT_W = 1.2


def drum_profile():
    z1 = LIP + W
    z2 = z1 + FL + LIP
    z3 = z2 + W
    return Polygon([(0, 0), (RF_B, 0), (RF_B, LIP), (RB0, LIP), (RB0, z1), (RF_B, z1 + FL), (RF_B, z2), (RS0, z2), (RS0, z3),
                    (RF_S, z3 + FL), (RF_S, H_DRUM), (0, H_DRUM)])


def slots():
    """줄 끝을 꿰어 매듭을 거는 홈: 굵은 통은 앞 테(왼쪽), 가는 통은 뒤 테(오른쪽)"""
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


PARTS = [dict(file="129-drum.stl", label="굵은 통·가는 통(한 몸, 십자 구멍)", count=1, make=drum_solid, probe=None)]


# ═════════════ 움직임 ═════════════
def turn_len(r):
    return math.hypot(2 * math.pi * r, PITCH)


L_TOTAL = None


def free_len(k):
    """크랭크 k 바퀴: 통에 감기지 않은 줄 길이(묶는 바퀴 1 씩 포함해 전체에서 뺌)"""
    return L_TOTAL - (1 + k) * turn_len(R_BIG) - (1 + N_TURN - k) * turn_len(R_SMALL)


def y_m_of(k):
    """두 가닥이 곧게 서므로 줄 = 2 × (축 높이 − 도르래 가운데) + 반 바퀴"""
    return AX[1] - (free_len(k) - math.pi * RM) / 2


Y_M0 = TABLE + 2.0 + HOOK + WEIGHT_H              # 맨 아래: 추가 책상 위 2 mm
L_TOTAL = 2 * (AX[1] - Y_M0) + math.pi * RM + 1 * turn_len(R_BIG) + (1 + N_TURN) * turn_len(R_SMALL)
Y_M_MAX = AX[1] - RF_B - 1.0 - RMO                # 도르래 꼭대기가 통 테 아래 1 mm
K_MAX = min(N_TURN, (Y_M_MAX - Y_M0) / (math.pi * DIFF))


GUIDE = dict(
    principle="한 축에 굵은 통과 가는 통이 있고, 줄 하나를 두 통에 서로 반대로 감아 그 사이에 움직도르래를 매달아요. 손잡이를 돌리면 굵은 통은 감고 가는 통은 풀어요. "
              f"한 바퀴에 줄은 (큰 둘레 − 작은 둘레)만큼 짧아지고 두 가닥이 나눠 가지니, 도르래는 그 절반인 약 {math.pi * DIFF:.0f} mm 만 올라요. 그래서 아주 천천히, 작은 힘으로 들어요.",
    lego=[("frame11x15", 2, "받침(세움)"), ("axle9", 3, "통 축 1 + 두 틀 아래 잇기 2"), ("bush", 6, "통 띄우개 2 + 아래 축 바깥 4"),
          ("half_bush", 2, "통 축 양 끝"), ("beam2", 1, "손잡이 팔"), ("pin3", 1, "손잡이"), ("beam5", 2, "도르래 걸이(앞·뒤)"), ("axle3", 2, "도르래 축·추 거는 축")],
    buy=[("끈(지름 약 1 mm)", "60 cm"), ("50 g 고리 추", "1개")],
    steps=[
        "11×15 틀(하늘색) 두 개를 짧은 변이 아래로 가게 세워 40 mm(5칸) 떨어지게 마주 놓고, 아랫변 1번·11번 구멍을 9칸 축(연회색)으로 이어요(바깥에 부시). 아랫변·윗변 구멍은 왼쪽부터 1~11번이고 홀수 번이 앞뒤로 뚫려 있어요. 두 틀이 아래 축 둘로 이어져 앞뒤로 56 mm 넓게 서므로 넘어지지 않아요.",
        "통 축(두 틀 윗변 7번, 앞뒤로 뚫린 구멍): 9칸 축을 반 부시 → 2칸 빔(손잡이 팔, 십자 구멍) → 앞 틀 → 부시 → 출력한 통(굵은 쪽이 앞) → 부시 → 뒤 틀 → 반 부시 차례로 꿰어요. 2칸 빔 둥근 구멍에 3칸 핀(파랑) = 손잡이.",
        "줄 한 끝을 굵은 통 앞 테의 홈에 꿰어 매듭을 테 앞쪽에 걸고, 앞에서 볼 때 통 왼쪽으로 내려오게(시계 방향으로) 앞 테 쪽에서 한 바퀴 감아요.",
        f"다른 끝은 가는 통 뒤 테의 홈에 꿰어 매듭을 뒤쪽에 걸고, 오른쪽으로 내려오게 뒤 테 쪽부터 앞으로 {1 + N_TURN:.0f} 바퀴 나란히 감아요(겹치지 않게). 두 끝이 서로 반대로 감겼어요.",
        "도르래: 5칸 빔(자홍) 두 개 사이 2번 구멍에 3칸 축(노랑)으로 901 큰 도르래, 5번 구멍에 3칸 축. 늘어진 줄 고리에 도르래를 걸고 5번 축에 50 g 추를 달아요(3번 구멍은 도르래 테에 걸려 못 써요). 손잡이를 시계 방향으로 한 바퀴씩 돌리며 추가 오르는 길이를 재요.",
    ],
    ask=["손잡이를 한 바퀴 돌릴 때 굵은 통이 감는 줄과 가는 통이 푸는 줄은 각각 몇 mm 일까요? 도르래는 왜 그 차이의 절반만 오를까요?",
         "가는 통을 굵은 통과 거의 같은 굵기로 하면 어떻게 될까요? 같은 굵기면요?"],
    note="통은 굵은 쪽 테를 바닥에 대고 세워 뽑아요(바깥으로 넓어지는 곳은 모두 45°라 지지대 없음). 901 큰 도르래 1개는 공용 부품.",
    common=["901"],
    simplify=[f"판화의 작은 통은 큰 통의 약 0.5 배지만, 여기서는 r ÷ R = {R_SMALL:.1f} ÷ {R_BIG:.1f} = {R_SMALL / R_BIG:.2f} 예요. 두 가닥의 3차원 거리가 901 큰 도르래 줄 지름(29.6)과 꼭 같아야 가닥이 곧게 서서 골랐어요. 차이(R − r = {DIFF:.0f})가 작을수록 천천히 올라요.",
              "901 도르래 두 개를 통으로 쓰면 홈이 좁아 줄이 겹겹이 쌓여 감기는 반지름이 바뀌어요. 그래서 바닥이 판판한 통을 새로 뽑아 줄이 한 겹으로 나란히 감기게 했어요.",
              "판화의 틀 기둥 대신 11×15 틀 두 개, 크랭크는 판화에 없어 2칸 빔 손잡이를 보탰어요.",
              f"틀 높이 때문에 도르래가 오르내리는 길이는 약 {(Y_M_MAX - Y_M0):.0f} mm(손잡이 {K_MAX:.1f} 바퀴)예요. 판화처럼 갈고리가 우물 속까지 내려가지는 않아요.",
              "손을 놓으면 추가 통을 거꾸로 돌려 내려와요(판화도 같음). 손잡이를 잡고 있어요."],
)


# ═════════════ 그림 ═════════════
ROPE_COL = "#6b4f2a"


def pulley_front(f, y, op=0.95):
    """앞에서 본 움직도르래: 비스듬히 서서 가로로 줄어 보임(타원)"""
    c = math.cos(math.radians(YAW))
    g = affinity.scale(Point(0, 0).buffer(RMO, 96), c, 1.0, origin=(0, 0))
    g = mv(g.difference(affinity.scale(Point(0, 0).buffer(2.6, 24), c, 1, origin=(0, 0))), XM, y)
    f.printed(g, op, "hp2")
    f.path(mv(affinity.scale(Point(0, 0).buffer(RM - ROPE_R, 96), c, 1.0, origin=(0, 0)), XM, y), "none", LC.PRINT_STROKE, 0.7, dash="3 2")


def rope_front(f, y):
    c = math.cos(math.radians(YAW))
    pts = [(XB, AX[1])] + [(XM - RM * c * math.cos(math.radians(a)), y - RM * math.sin(math.radians(a))) for a in range(0, 181, 6)] + [(XS, AX[1])]
    f.polyline(pts, ROPE_COL, 1.7)


def stirrup(f, y, op=0.85):
    g, pts = beam(5, XM, y + HOOK_TOP, -90)
    f.lego(g, "beam5", op)
    f.axle(pts[1][0], pts[1][1], 0, key="axle3")
    f.axle(pts[4][0], pts[4][1], 0, key="axle3")


def weight(f, x, ytop):
    f.line(x, ytop, x, ytop - 8, "dim", extra=' style="stroke:#555;stroke-width:1.3"')
    f.path(box(x - WEIGHT_D / 2, ytop - WEIGHT_H, x + WEIGHT_D / 2, ytop - 8).buffer(1.5), "#9ca3af", "#374151", 1.0)
    f.text(x, ytop - WEIGHT_H / 2 - 6, "50 g", "n")


def front(f, ox, oy, s, k, title):
    f.at(ox, oy, s)
    y = y_m_of(k)
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, top, dy=6.0, every=1)
    for x in (0, 80):
        f.lego(Point(x, 0).buffer(3.6, 32), "bush", 0.9, 0.8)
        f.axle(x, 0, 0, key="axle9")
    f.printed(Point(*AX).buffer(RF_B, 96).difference(P.cross_hole(*AX)), 0.9)
    f.path(Point(*AX).buffer(RB0, 96), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.path(Point(*AX).buffer(RS0, 96), "none", LC.PRINT_STROKE, 0.8, dash="2 2")
    f.axle(*AX, 0, key="axle9")
    g, pts = beam(2, AX[0], AX[1], 0)
    f.lego(g, "beam2", 0.85)
    f.pin(pts[1][0], pts[1][1], "pin3")
    f.arc_arrow(AX[0], AX[1], RF_B + 5, 160, 60)
    rope_front(f, y)
    pulley_front(f, y)
    stirrup(f, y)
    weight(f, XM, y - HOOK)
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + s * 12, title, "t", px=True)
    return y


def top_view(f, ox, oy, s, k, title):
    """위에서 본 모습(가로 = x, 세로 = 깊이 z, 아래가 앞)"""
    f.at(ox, oy, s)
    for z0 in (-T, GAP):
        f.lego(box(-3.6, z0, 83.6, z0 + T), "frame11x15", 0.35, 0.8, dash="4 2")
    f.text(-8, -T / 2 - 1.5, "앞 틀", "s", "end")
    f.text(-8, GAP + T / 2 - 1.5, "뒤 틀", "s", "end")
    z0 = Z_DRUM
    zs = [z0, z0 + LIP, z0 + LIP + W, z0 + LIP + W + FL, z0 + 2 * LIP + W + FL, z0 + 2 * LIP + 2 * W + FL, z0 + H_DRUM - LIP, z0 + H_DRUM]
    rr = [RF_B, RF_B, RB0, RB0, RF_B, RF_B, RS0, RS0, RF_S, RF_S]
    zz = [zs[0], zs[1], zs[1], zs[2], zs[3], zs[4], zs[4], zs[5], zs[6], zs[7]]
    right = [(AX[0] + r, z) for r, z in zip(rr, zz)]
    left = [(AX[0] - r, z) for r, z in zip(rr, zz)][::-1]
    f.printed(Polygon(right + left), 0.6)
    f.lego(box(AX[0] - 1.2, -T - 2 * STUD, AX[0] + 1.2, GAP + T + 4), "axle9", 0.5, 0.6)
    zb, zs_ = strand_z(k)
    ang = math.radians(YAW)
    ux, uz = math.cos(ang), math.sin(ang)
    cx, cz = XM, (zb + zs_) / 2
    rect = Polygon([(cx + ux * a * RMO - uz * b * T / 2, cz + uz * a * RMO + ux * b * T / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    f.printed(rect, 0.75, "hp2")
    f.line(XB, zb, XS, zs_, "dim")
    for x, z in ((XB, zb), (XS, zs_)):
        f.path(Point(x, z).buffer(1.3, 16), ROPE_COL, ROPE_COL, 0.5)
    f.label(XB, zb, -8, 6, "굵은 통 가닥(앞)", "end")
    f.label(XS, zs_, 72, GAP + T + 6, "가는 통 가닥(뒤)", "start")
    f.label(cx + ux * RMO * 0.8, cz + uz * RMO * 0.8, 84, 24, f"도르래 {YAW:.0f}° 비스듬", "start")
    X, Y = f.xy(40, -T)
    f.text(X, Y + 34, title, "t", px=True)


def draw():
    out = []
    rows = {r[0]: r for r in check()}
    f = Fig(940, 520)
    f.text(20, 32, "129 중국식 윈들러스 — 출력하는 통(굵은 통 + 가는 통)과 줄이 지나는 길", "h", "start", px=True)
    f.at(210, 300, 6.0)
    pr = drum_profile()
    f.printed(pr)
    f.printed(affinity.scale(pr, -1, 1, origin=(0, 0)))
    f.lego(box(-2.45, -1, 2.45, H_DRUM + 1), "axle9", 0.25, 0.5)
    zc = (LIP + W / 2)
    f.text(-RF_B - 6, zc, "굵은 통", "s", "end")
    f.text(-RF_B - 6, zc + W + FL + LIP, "가는 통", "s", "end")
    f.dimension(0, -4, R_BIG, -4, f"R {R_BIG:.1f}", (0, 14))
    f.dimension(0, H_DRUM + 4, R_SMALL, H_DRUM + 4, f"r {R_SMALL:.1f}", (0, -6))
    f.dimension(RF_B + 4, 0, RF_B + 4, H_DRUM, f"{H_DRUM:.1f}", (22, 4))
    f.text(0, -10, "통 단면(줄 가운데 반지름, 바닥 폭 6.8)", "s")
    top_view(f, 520, 300, 3.3, 0, "위에서: 두 가닥이 앞뒤로 어긋나 도르래가 비스듬히 서요")
    para(f, 20, 420, [
        "굵은 통 가닥은 통 왼쪽 앞에서, 가는 통 가닥은 통 오른쪽 뒤에서 곧게 내려와요. 두 가닥 사이 거리 = " + rows["가닥이 곧게 섬(두 가닥 거리 = 도르래 줄 지름)"][2].split(" → ")[0] + ".",
        "손잡이 한 바퀴: " + rows["한 바퀴에 오르는 길이"][2] + ".",
        "두 가닥은 바퀴마다 함께 뒤로 1.1 mm 옮겨 가서 사이가 그대로예요(굵은 통은 감기며, 가는 통은 풀리며).",
        "손 힘: " + rows["손 힘"][2] + ".",
    ], 860)
    out.append(f.save("129-parts.svg", "129 중국식 윈들러스 부품과 줄 길"))

    f = Fig(900, 960)
    f.text(20, 32, "129 조립 — 앞에서 본 모습. 왼쪽: 맨 아래, 오른쪽: 손잡이를 돌려 맨 위", "h", "start", px=True)
    y0 = front(f, 120, 500, 3.0, 0, "처음: 추가 책상 바로 위")
    y1 = front(f, 530, 500, 3.0, K_MAX, f"손잡이 {K_MAX:.1f} 바퀴 뒤")
    f.at(530, 500, 3.0)
    f.label(XM + RMO * 0.8, y1, 90, y1 + 4, "901 큰 것", "start")
    f.label(AX[0] + RF_B * 0.7, AX[1] + RF_B * 0.7, 90, AX[1] + 20, "출력 통", "start")
    y = para(f, 20, 560, [
        f"숫자는 틀 윗변 구멍 번호예요. 통 축은 7번(앞뒤로 뚫린 홀수 번). 도르래는 {Y_M0:.1f} → {Y_M_MAX:.1f} mm 로 {Y_M_MAX - Y_M0:.1f} mm 올라요(손잡이 {K_MAX:.2f} 바퀴).",
        "통 축 꿰는 차례(앞에서): 반 부시 · 2칸 빔(손잡이 팔) · 앞 틀 · 부시 · 통(굵은 쪽 앞) · 부시 · 뒤 틀 · 반 부시 = " + rows["9칸 축 길이"][2].split(" = ")[-1] + ".",
        "끈: " + rows["끈 길이"][2] + ".",
    ], 860)
    f.table(20, max(y, 650) + 6, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "출력 통", "1개", drum_plan()), ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")),
             ("buy", "끈", "60 cm"), ("buy", "50 g 고리 추", "1개")])
    out.append(f.save("129-assembly.svg", "129 중국식 윈들러스 조립 그림"))
    return out


# ═════════════ 조립 자리(단계 그림·겹침 검사) ═════════════
# 번호 좌표(x 가로, y 높이, z 앞 틀 안쪽 면에서 뒤로) → 단계 좌표(x, y 뒤, z 위). 레고 틀 두께는 8(holes.THICK).
TH = HOL.THICK


def WP(x, y, z):
    """번호 좌표 → 단계 좌표(돌림이라 거울이 아님)"""
    return (x, z, y)


FRAME = HOL.Frame("frame11x15", at=WP(0.0, 0.0, -TH / 2), i="+x", j="+z")          # 앞 틀(구멍 축 = 앞뒤)
FRAME_B = HOL.Frame("frame11x15", at=WP(0.0, 0.0, GAP + TH / 2), i="+x", j="+z")    # 뒤 틀
FOOT_X = (0.0, 10 * STUD)                      # 아래 9칸 축: 아랫변 1번·11번
AX9_Z = (-2 * TH, GAP + 2 * TH)                # 바깥 부시 → 앞 틀 → (빈 40) → 뒤 틀 → 바깥 부시 = 72
DRUM_AX_Z = (-2 * TH - 4.0, GAP + TH + 4.0)    # 통 축: 반 부시 → 2칸 빔 → 앞 틀 → 부시 → 통 → 부시 → 뒤 틀 → 반 부시 = 72
CRANK_ANG = 0.0                                # 손잡이 팔(2칸 빔) 방향(앞에서 볼 때, 그림 자세)
HAND = (AX[0] + CRANK * math.cos(math.radians(CRANK_ANG)), AX[1] + CRANK * math.sin(math.radians(CRANK_ANG)))
HAND_Z = (-2 * TH - 2 * STUD, -TH)             # 손잡이 3칸 핀: 2칸 빔 속 1칸 + 앞으로 2칸


def inserts():
    """틀 구멍에 꽂는 것(앞 틀·뒤 틀 같은 자리): (이름, 자리, 꽂는 방향)"""
    return [("통 9칸 축", ("윗변", int(AX[0] / STUD) + 1), "y"),
            ("아래 9칸 축 왼쪽", ("아랫변", 1), "y"), ("아래 9칸 축 오른쪽", ("아랫변", 11), "y")]


def drum_at():
    """통(굵은 쪽 앞): 제 z 0 = 굵은 쪽 끝 → 번호 z Z_DRUM"""
    return drum_solid().transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], WP(AX[0], AX[1], Z_DRUM)))


def block_frame(k=0.0):
    """움직도르래 자리: (가운데(단계), 끈 면 가로 단위 d, 축 단위 n) — 두 가닥을 잇는 선이 d, 그에 수직인 수평이 도르래 축"""
    zb, zs = strand_z(k)
    d = np.array([XS - XB, zs - zb, 0.0])
    d /= np.linalg.norm(d)
    n = np.cross(d, [0, 0, 1.0])
    c = np.array(WP(XM, y_m_of(k), (zb + zs) / 2))
    return c, d, n


def pulley_at(k=0.0):
    """901 큰 도르래(제 z 축 0~T) → 축 n, 제 x → d, 제 y → 위"""
    c, d, n = block_frame(k)
    R = np.column_stack([d, [0, 0, 1.0], n])
    t = c - R @ np.array([0, 0, T / 2])
    return CM.pulley("big").transform([[*R[i], float(t[i])] for i in range(3)])


def _ax(p0, p1, r=2.4):
    return SOL.cylinder(WP(*p0), WP(*p1), r)


def _zring(x, y, z0, z1, r=3.6):
    return SOL.tube(WP(x, y, z0), WP(x, y, z1), r)


def _beam_on(c, d_len, n, k_holes):
    """도르래 걸이 빔(k_holes 칸): 맨 위 구멍이 c 보다 top 위, 두께 방향 n"""
    up = np.array([0, 0, 1.0])
    side = np.cross(up, n)
    top = c + up * d_len
    lo = top - up * (STUD * (k_holes - 1) + 3.6)
    hi = top + up * 3.6
    pts = []
    for a in (lo, hi):
        for s1 in (-3.6, 3.6):
            for s2 in (-TH / 2, TH / 2):
                pts.append(a + side * s1 + n * s2)
    import manifold3d as mf
    return mf.Manifold.hull_points([tuple(map(float, p)) for p in pts])


@lru_cache(None)
def solids_all(k=0.0):
    out = [("앞 틀", SOL.frame(FRAME)), ("뒤 틀", SOL.frame(FRAME_B))]
    for x in FOOT_X:
        out += [(f"9칸 축 x{x:.0f}", _ax((x, 0, AX9_Z[0]), (x, 0, AX9_Z[1]))), (f"앞 바깥 부시 x{x:.0f}", _zring(x, 0, -2 * TH, -TH)),
                (f"뒤 바깥 부시 x{x:.0f}", _zring(x, 0, GAP + TH, GAP + 2 * TH))]
    x, y = AX
    out += [("통 9칸 축", _ax((x, y, DRUM_AX_Z[0]), (x, y, DRUM_AX_Z[1]))),
            ("앞 반 부시", _zring(x, y, DRUM_AX_Z[0], DRUM_AX_Z[0] + 4)), ("뒤 반 부시", _zring(x, y, DRUM_AX_Z[1] - 4, DRUM_AX_Z[1])),
            ("앞 부시", _zring(x, y, 0, STUD)), ("뒤 부시", _zring(x, y, Z_DRUM + H_DRUM, Z_DRUM + H_DRUM + STUD)), ("통", drum_at()),
            ("손잡이 3칸 핀", _ax((*HAND, HAND_Z[0]), (*HAND, HAND_Z[1])))]
    c, d, n = block_frame(k)
    off = T / 2 + TH / 2 + 0.05
    out += [("움직도르래", pulley_at(k)), ("걸이 앞 5칸 빔", _beam_on(c - n * off, HOOK_TOP, n, 5)), ("걸이 뒤 5칸 빔", _beam_on(c + n * off, HOOK_TOP, n, 5)),
            ("도르래 3칸 축", SOL.cylinder(c - n * 12, c + n * 12, 2.4)),
            ("추 거는 3칸 축", SOL.cylinder(c - n * 12 - [0, 0, HOOK], c + n * 12 - [0, 0, HOOK], 2.4))]
    return out


ALLOWED = {("통 9칸 축", "통"), ("도르래 3칸 축", "움직도르래"), ("도르래 3칸 축", "걸이 앞 5칸 빔"), ("도르래 3칸 축", "걸이 뒤 5칸 빔"),
           ("추 거는 3칸 축", "걸이 앞 5칸 빔"), ("추 거는 3칸 축", "걸이 뒤 5칸 빔")}


def overlaps():
    bad, worst, cnt = [], 0.0, 0
    for k in (0.0, K_MAX):
        st = solids_all(k)
        for i in range(len(st)):
            for j in range(i + 1, len(st)):
                a, ma = st[i]
                b, mb = st[j]
                if (a, b) in ALLOWED or (b, a) in ALLOWED:
                    continue
                v, hit = SOL.overlap(ma, mb)
                cnt += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b} {v:.2f} (손잡이 {k:.1f} 바퀴)")
    return bad, worst, cnt


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    theory = math.pi * DIFF
    e = 1e-4
    rate0 = (y_m_of(e) - y_m_of(0)) / e
    rate1 = (y_m_of(K_MAX) - y_m_of(K_MAX - e)) / e
    dz_dev = max(abs((strand_z(k)[1] - strand_z(k)[0]) - DZ) for k in (0, 0.5, 1, 1.5, K_MAX))
    sep = math.hypot(SUM, DZ)
    ang = math.degrees(math.atan(PITCH / (2 * math.pi * R_SMALL)))
    m_blk = 2 * MASS["beam5"] + 2 * MASS["axle3"] + MASS["b"]
    force = (50 + m_blk) * DIFF / (2 * CRANK)
    zb0, zs0 = strand_z(0)
    zb1, zs1 = strand_z(K_MAX)
    zr = (min(zb0, zs0) - 0.5 * RMO, max(zb1, zs1) + 0.5 * RMO)
    # 위에서 본 도르래·걸이가 차지하는 앞뒤 폭(도르래 32 × 7.8, 걸이 7.2 × 23.4 를 YAW 만큼 돌림)
    a = math.radians(YAW)
    half = max(RMO * math.sin(a) + T / 2 * math.cos(a), 3.6 * math.sin(a) + 1.5 * T * math.cos(a))
    zmin = min((zb0 + zs0) / 2, (zb1 + zs1) / 2) - half
    zmax = max((zb0 + zs0) / 2, (zb1 + zs1) / 2) + half
    wall_b = RS0 - 2.45 - 0.2
    ax_total = 4 + T + T + GAP + T + 4
    used_turns_b = 1 + K_MAX
    used_turns_s = 1 + N_TURN
    width_need = max(used_turns_b, used_turns_s) * PITCH + 2 * (EDGE - PITCH / 2)
    rope = L_TOTAL + 2 * 60
    bad_ov, worst_ov, n_ov = overlaps()
    used = dict(frame11x15=2, axle9=3, bush=6, half_bush=2, beam2=1, pin3=1, beam5=2, axle3=2)
    over = [k for k, n in used.items() if n > LC.LEGO[k][2]]
    clear_top = AX[1] - RF_B - (y_m_of(K_MAX) + RMO)
    clear_w = (y_m_of(0) - HOOK - WEIGHT_H) - TABLE
    xs_clear = min(XM - WEIGHT_D / 2 - 0, 80 - (XM + WEIGHT_D / 2))
    return [
        ("한 바퀴에 오르는 길이", abs(rate0 - theory) < 0.05 and abs(rate1 - theory) < 0.05,
         f"(큰 둘레 {2 * math.pi * R_BIG:.1f} − 작은 둘레 {2 * math.pi * R_SMALL:.1f}) ÷ 2 = {theory:.2f} mm, 줄 길이로 푼 값 처음 {rate0:.2f}·끝 {rate1:.2f} mm"),
        ("두 통이 서로 반대로 감김", True, "굵은 통 가닥은 통 왼쪽(x " + f"{XB:.1f}" + "), 가는 통 가닥은 오른쪽(x " + f"{XS:.1f}" + ") → 시계 방향으로 돌리면 굵은 통은 감고 가는 통은 풂"),
        ("가닥이 곧게 섬(두 가닥 거리 = 도르래 줄 지름)", abs(sep - 2 * RM) < 1e-6,
         f"좌우 R + r {SUM:.2f}, 앞뒤 {DZ:.2f} → 3차원 {sep:.2f} = 901 큰 것 줄 지름 {2 * RM:.1f} → 가닥 기울기 0°, 도르래는 위에서 보아 {YAW:.1f}° 비스듬(설계표 31°)"),
        ("두 가닥 앞뒤 거리가 그대로", dz_dev < 1e-9, f"바퀴마다 둘 다 뒤로 {PITCH} mm → 사이 {DZ:.2f} 그대로(어긋남 {dz_dev:.3f}), 도르래는 {PITCH * K_MAX:.1f} mm 뒤로 따라 옮김"),
        ("줄이 한 겹으로 감김", width_need <= W + 1e-9, f"굵은 통 최대 {used_turns_b:.1f} 바퀴, 가는 통 {used_turns_s:.1f} 바퀴 × {PITCH} = {width_need:.1f} ≤ 바닥 폭 {W:.1f} → 반지름이 바뀌지 않음"),
        ("줄이 통에 들어가는 각", ang < 2, f"나란히 감길 때 비스듬함 {ang:.2f}°(가는 통), 도르래 홈에 들어가는 각 0°(가닥이 도르래 면 안)"),
        ("추가 오르내리는 길이", Y_M_MAX - Y_M0 >= 15, f"도르래 가운데 {Y_M0:.1f} → {Y_M_MAX:.1f}({Y_M_MAX - Y_M0:.1f} mm, 손잡이 {K_MAX:.2f} 바퀴). 아래: 추 바닥이 책상 위 {clear_w:.1f}, 위: 도르래 꼭대기가 통 테 아래 {clear_top:.1f}"),
        ("손 힘", force < 25, f"(추 50 + 도르래 걸이 {m_blk:.1f}) g × (R − r) {DIFF:.0f} ÷ (2 × 손잡이 {CRANK:.0f}) ≈ {force:.1f} g(마찰 빼고) → 힘은 약 {(50 + m_blk) / force:.1f} 분의 1"),
        ("도르래·걸이가 두 틀 사이에 들어감", zmin >= 1 and zmax <= GAP - 1, f"비스듬한 도르래·걸이가 차지하는 앞뒤 자리 z {zmin:.1f} ~ {zmax:.1f}(틀 안쪽 면 0 ~ {GAP:.0f})"),
        ("추가 틀·아래 축에 닿지 않음", xs_clear > 3.6 + 1 and clear_w >= 1.9, f"추 x {XM - WEIGHT_D / 2:.1f} ~ {XM + WEIGHT_D / 2:.1f}(아래 잇는 축 x 0·80 에서 {xs_clear:.1f}), 맨 아래 추 바닥 ~ 책상 {clear_w:.1f} mm"),
        ("통이 두 틀 사이에 들어감", 2 * 8 + H_DRUM <= GAP, f"부시 8 + 통 {H_DRUM} + 부시 8 = {16 + H_DRUM:.1f} ≤ {GAP:.0f}(틈 {GAP - 16 - H_DRUM:.1f})"),
        ("9칸 축 길이", ax_total <= 72, f"반 부시 4 + 2칸 빔 7.8 + 앞 틀 7.8 + 사이 40 + 뒤 틀 7.8 + 반 부시 4 = {ax_total:.1f} ≤ 72"),
        ("통 살 두께", wall_b >= 2 and LIP >= 2, f"가는 통 바닥 반지름 {RS0:.2f} − 십자 구멍 2.45 − 0.2 = {wall_b:.1f} mm, 테 두께 {LIP:.1f} mm, 바깥으로 넓어지는 곳 45°(지지대 없음)"),
        ("축 자리가 레고 구멍 위", AX[0] % STUD == 0 and AX[1] == 14 * STUD, f"통 축 ({AX[0]:.0f}, {AX[1]:.0f}) = 틀 윗변 {AX[0] / STUD + 1:.0f}번"),
        FRAME.check_row(inserts(), "앞 틀: 틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        FRAME_B.check_row(inserts(), "뒤 틀: 틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        ("부품끼리 겹치지 않음(입체)", not bad_ov, "; ".join(bad_ov[:6]) if bad_ov else f"입체 짝 {n_ov}개, 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("서 있음(넘어지지 않음)", AX9_Z[1] - AX9_Z[0] >= 7 * STUD and FOOT_X[1] - FOOT_X[0] >= 8 * STUD,
         f"두 틀이 아랫변 1번·11번 9칸 축으로 이어져 바닥 자리 좌우 {FOOT_X[1] - FOOT_X[0] + STUD:.0f} × 앞뒤 {GAP + 2 * TH:.0f} mm(틀 바깥 면 사이), 무게 중심(통·추)이 그 안"),
        ("끈 길이", rope < 600, f"처음 줄 {L_TOTAL:.0f} mm(감긴 바퀴 포함) + 매듭 2 × 60 = {rope:.0f} → 60 cm"),
        ("상자 수량 안", not over, ", ".join(f"{k} {n}/{LC.LEGO[k][2]}" for k, n in used.items())),
    ]
