# 243 수평 축에서 수직 축 둘로 — 가운데 수평 축 풀리 C 가 끈 벨트를 끌고, 안내 풀리 GL·GR 이 벨트를 위로 꺾어,
# 벨트가 1/4 비틀린 채 좌우 수직 축 드럼 DL·DR 을 감는다. 뒤 가닥은 두 드럼 사이를 곧게 지난다.
# 벗겨지지 않는 조건(설계표 243 ★9): 바퀴로 들어가는 가닥이 그 바퀴의 가운데 평면 안에 있어야 한다.
# 앞 가닥(안내 풀리 꼭대기 → 드럼 앞)은 안내 풀리 면(z = 앞 면)과 드럼 면(y = 벨트 높이)이 만나는 선(좌우) 위에 놓인다.
# 설계표: docs/mm507-sheets/243.md (C 아래 감김 103°, 안내 풀리 꼭대기 = 벨트 높이, 드럼 축 z = 앞 면 z + 드럼 반지름)
# 새 출력 부품 없음: 901 큰 도르래 3개(C·DL·DR) + 작은 도르래 2개(GL·GR) + 상자 부품.
# 받침: 11×15 틀 둘을 40 mm 띄워 세움. C 는 앞 틀 바깥에 겹쳐 댄 11칸 빔 둘(8번 높이)에, GL·GR 은 앞 틀 윗변 3·9번의 3칸 축에,
# 드럼은 윗변 1·11번에 꿴 9칸 축의 직각 이음(핀 구멍이 위) + 축 핀(마찰 없음)에 눕혀 끼운다(003 의 D 와 같은 방법).
# 9칸 축이 돌아 이음이 넘어가지 않게, 축 앞 끝에 2칸 빔을 끼우고 그 둥근 구멍을 옆 구멍(2·10번)에 핀으로 꽂는다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 243
NAME = "수평 축에서 수직 축 둘로"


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


# ═════════════ 끈 도구 ═════════════
ROPE_R = 0.5
RS, RSO = CM.PUL_R["small"] - CM.PUL_DEPTH + ROPE_R, CM.PUL_R["small"]   # 6.8, 8
RB, RBO = CM.PUL_R["big"] - CM.PUL_DEPTH + ROPE_R, CM.PUL_R["big"]       # 14.8, 16


def tangent(c1, r1, s1, c2, r2, s2):
    """원 1 → 원 2 곧은 가닥(s: +1 반시계, −1 시계 감음, r=0 은 점) → (떠나는 점, 닿는 점)"""
    rho1, rho2 = s1 * r1, s2 * r2
    dx, dy = c2[0] - c1[0], c2[1] - c1[1]
    L = math.hypot(dx, dy)
    th = math.atan2(dy, dx) + math.acos(max(-1.0, min(1.0, (rho2 - rho1) / L)))
    n = (math.cos(th), math.sin(th))
    return (c1[0] - rho1 * n[0], c1[1] - rho1 * n[1]), (c2[0] - rho2 * n[0], c2[1] - rho2 * n[1])


def seg_dist(p, q, c):
    vx, vy = q[0] - p[0], q[1] - p[1]
    t = max(0.0, min(1.0, ((c[0] - p[0]) * vx + (c[1] - p[1]) * vy) / (vx * vx + vy * vy + 1e-12)))
    return math.hypot(p[0] + t * vx - c[0], p[1] + t * vy - c[1])


def arc_deg(c, a, b, s):
    """중심 c 둘레로 점 a 에서 b 까지 s 방향(+1 반시계) 각(도)"""
    a0 = math.atan2(a[1] - c[1], a[0] - c[0])
    a1 = math.atan2(b[1] - c[1], b[0] - c[0])
    d = (a1 - a0) % (2 * math.pi) if s > 0 else (a0 - a1) % (2 * math.pi)
    return math.degrees(d)


# ═════════════ 배치(x 오른쪽, y 위, z 앞 틀 안쪽 면에서 뒤로) ═════════════
GAP = 40.0
HB = 4.0
TOP = 14 * STUD                          # 112 윗변
YB = 7 * STUD                            # 56: 11칸 빔 높이(틀 왼변·오른변 8번)
C = (5 * STUD, YB)                       # 40, 56: 가운데 풀리(빔 6번)
GL, GR = (2 * STUD, TOP), (8 * STUD, TOP)   # 윗변 3·9번
SUP_L, SUP_R = (0.0, TOP), (10 * STUD, TOP)  # 드럼 받침 9칸 축: 윗변 1·11번
BLK = T                                  # 직각 이음 두께
COLLAR = 0.5                             # 축 핀 깃
DL = (SUP_L[0] - STUD, TOP + BLK / 2 + COLLAR + T / 2)   # 이음 바깥 핀 구멍(−8) 위의 드럼 가운데(x, 홈 높이 y)
DR = (SUP_R[0] + STUD, DL[1])
# z 자리(앞 틀 안쪽 면 = 0)
Z_G = HB + T / 2                         # 안내 풀리: 반 부시 4 뒤 → 홈 7.9
Z_C = -T + 8.0 + HB + T / 2              # 가운데 풀리: 11칸 빔 안쪽 면(−7.8)에서 부시 8 + 반 부시 4 → 홈 8.1
Z_BLK0 = 8.0 + 8.0 + HB                  # 이음 앞면 20(부시 2 + 반 부시)
Z_D = Z_BLK0 + BLK / 2                   # 드럼 축 z 23.9
AX9, AX7, AX3 = 9 * STUD, 7 * STUD, 3 * STUD
BEAM_COL = "#7c2d12"


def path3d():
    """벨트 고리(흐름 차례): C 아래(반시계) → GR(시계) → DR(위에서 보아 반시계) → 뒤 가닥 → DL → GL(시계) → C.
    돌려줌: 가닥 목록 [(이름, 3D 시작, 3D 끝, 시작 바퀴, 끝 바퀴)], 호 목록 [(바퀴, 반지름, 감긴 각)]"""
    yb = DL[1]
    # 안쪽 가닥(앞에서 본 면)
    c_r, gr_in = tangent(C, RB, 1, GR, RS, -1)
    gl_in, c_l = tangent(GL, RS, -1, C, RB, 1)
    top_r = (GR[0], GR[1] + RS)
    top_l = (GL[0], GL[1] + RS)
    # 앞 가닥: 안내 풀리 꼭대기 → 드럼 앞. 위에서 본 평면을 (x, z) 로 셈(종이 위쪽 = 뒤). 이 평면에서 두 드럼 모두 반시계(앞 → 바깥 → 뒤 / 뒤 → 바깥 → 앞).
    _, qr = tangent((top_r[0], Z_G), 0, 1, (DR[0], Z_D), RB, 1)
    ql, _ = tangent((DL[0], Z_D), RB, 1, (top_l[0], Z_G), 0, 1)
    back_r = (DR[0], Z_D + RB)
    back_l = (DL[0], Z_D + RB)
    S = [
        ("C→GR", (c_r[0], c_r[1], Z_C), (gr_in[0], gr_in[1], Z_G), "C", "GR"),
        ("GR→DR", (top_r[0], top_r[1], Z_G), (qr[0], yb, qr[1]), "GR", "DR"),
        ("DR→DL(뒤)", (back_r[0], yb, back_r[1]), (back_l[0], yb, back_l[1]), "DR", "DL"),
        ("DL→GL", (ql[0], yb, ql[1]), (top_l[0], top_l[1], Z_G), "DL", "GL"),
        ("GL→C", (gl_in[0], gl_in[1], Z_G), (c_l[0], c_l[1], Z_C), "GL", "C"),
    ]
    arcs = [
        ("C", RB, arc_deg(C, c_l, c_r, 1)),
        ("GR", RS, arc_deg(GR, gr_in, top_r, -1)),
        ("DR", RB, arc_deg((DR[0], Z_D), qr, back_r, 1)),
        ("DL", RB, arc_deg((DL[0], Z_D), back_l, ql, 1)),
        ("GL", RS, arc_deg(GL, top_l, gl_in, -1)),
    ]
    return S, arcs


NORMAL = {"C": (0, 0, 1), "GL": (0, 0, 1), "GR": (0, 0, 1), "DL": (0, 1, 0), "DR": (0, 1, 0)}


def fleet(d, who):
    n = NORMAL[who]
    L = math.sqrt(sum(c * c for c in d))
    return math.degrees(math.asin(min(1.0, abs(sum(a * b for a, b in zip(d, n))) / L)))


def belt_len():
    S, arcs = path3d()
    return sum(math.dist(a, b) for _, a, b, *_ in S) + sum(r * math.radians(a) for _, r, a in arcs)


PARTS = []   # 새로 뽑는 부품 없음 — 공용 901 큰 도르래 3개 + 작은 도르래 2개

GUIDE = dict(
    principle="가운데 풀리 C 는 앞뒤로 누운 수평 축에, 양쪽 드럼은 위아래로 선 수직 축에 있어요. 벨트는 C 밑을 돌아 안내 풀리 위를 넘은 뒤 4분의 1 바퀴 비틀려 드럼을 감아요. "
              "벨트가 바퀴로 들어갈 때 늘 그 바퀴의 홈 면 안에 있게(안내 풀리 꼭대기 = 드럼 홈 높이, 드럼 앞 = 안내 풀리 면) 자리를 맞춰서 비틀려도 벗겨지지 않아요.",
    lego=[("frame11x15", 2, "받침(세움)"), ("axle9", 4, "두 틀 아래 잇기 2 + 드럼 받침 2"), ("beam11", 2, "C 받침(앞 틀 바깥에 겹쳐 댐)"), ("pin3", 7, "11칸 빔 4 + 드럼 표시 2 + 손잡이 1"),
          ("axle7", 1, "C 축"), ("axle3", 2, "안내 풀리 축"), ("perp_red22", 2, "드럼 받침(핀 구멍이 위)"), ("axle_pin_free", 2, "드럼 수직 축"),
          ("beam2", 3, "드럼 받침 멈춤 2 + 손잡이 팔 1"), ("pin", 2, "드럼 받침 멈춤"), ("bush", 11, "아래 축 바깥 4 + 띄우개 7"), ("half_bush", 13, "띄우개·축 끝"),
          ("band_yellow", 1, "벨트를 팽팽하게")],
    buy=[("끈(지름 약 1 mm)", "40 cm(벨트 고리)")],
    steps=[
        "11×15 틀(하늘색) 두 개를 짧은 변이 아래로 가게 세워 40 mm(5칸) 떨어지게 마주 놓고, 아랫변 1번·11번을 9칸 축(연회색)으로 이어요(바깥에 부시).",
        "C: 11칸 빔(자홍) 두 개를 앞 틀 바깥에 겹쳐 대고 양 끝을 왼변·오른변 8번에 3칸 핀(파랑)으로 꽂아요. 빔 6번에 7칸 축을 반 부시 → 2칸 빔(손잡이 팔, 둥근 구멍에 3칸 핀) → 빔 둘 → (틀 안쪽 빈칸) → 부시 → 반 부시 → 901 큰 도르래 → 반 부시 차례로.",
        "안내 풀리: 앞 틀 윗변 3번·9번에 3칸 축(노랑)을 반 부시 → 앞 틀 → 반 부시 → 901 작은 도르래로 꽂아요(앞 틀에만).",
        "드럼: 윗변 1번(11번)에 9칸 축을 2칸 빔(십자 구멍) → 앞 틀 → 부시 2 → 반 부시 → 직각 이음 3칸(빨강, 길이가 좌우, 핀 구멍이 위) → 부시 → 반 부시 → 뒤 틀 → 반 부시로 꿰고, 2칸 빔 둥근 구멍을 윗변 2번(10번)에 핀으로 꽂아 축이 돌지 않게 해요. "
        "이음의 바깥쪽 핀 구멍에 축 핀(황갈색)을 아래에서 꽂고 위로 나온 축에 901 큰 도르래(드럼)를 눕혀 끼우고, 드럼 구멍 하나에 3칸 핀(표시).",
        "끈 고리 + 노랑 고무줄 벨트: C 밑 → GR 왼쪽으로 올라 꼭대기 → 오른쪽으로 곧게 DR 앞 → DR 바깥 → DR 뒤 → 뒤 가닥으로 곧게 DL 뒤 → DL 바깥 → DL 앞 → GL 꼭대기 → GL 오른쪽으로 내려 C 밑. 손잡이로 C 를 돌려요.",
    ],
    ask=["두 드럼은 같은 방향으로 돌까요, 반대로 돌까요? 위에서 내려다보고 확인해 보세요.",
         "안내 풀리를 빼고 C 에서 곧바로 드럼으로 벨트를 걸면 무슨 일이 생길까요?"],
    note="새로 뽑는 부품은 없어요. 공용 901 큰 도르래 3개(C·드럼 둘)와 작은 도르래 2개(안내 풀리)를 뽑아 써요.",
    common=["901"],
    simplify=["판화의 평벨트 대신 끈 고리(노랑 고무줄로 팽팽하게)를 썼어요. 끈은 비틀림이 보이지 않지만, 가닥이 홈 면 안으로 들어가야 한다는 조건은 같아요.",
              "판화의 드럼(테두리 달린 통) 대신 901 큰 도르래를 눕혀 썼어요. 드럼과 C 의 반지름이 같아 드럼은 C 와 같은 빠르기로 돌아요(판화는 1.36배).",
              "판화의 수직 축(위·아래 축받이)은 레고로 세울 수 없어, 직각 이음 위의 짧은 축 핀(마찰 없음)이 드럼을 받쳐요. 이음·축 핀 깃 치수는 어림값이라 드럼 높이를 실물로 맞춰 봐야 해요.",
              "레고 구멍이 8 mm 간격이라 드럼 높이가 안내 풀리 꼭대기보다 1.5 mm, 드럼 앞이 안내 풀리 면보다 1.2 mm 어긋나 앞 가닥이 몇 도 비스듬해요(검사 숫자)."],
)


# ═════════════ 그림 ═════════════
def pulley_face(f, c, kind, op=0.95, hatch="hp"):
    R = RBO if kind == "b" else RSO
    g = Point(*c).buffer(R, 96).difference(mv(CM.pulley_holes("big" if kind == "b" else "small"), *c))
    f.printed(g, op, hatch)
    f.path(Point(*c).buffer(R - CM.PUL_DEPTH, 96), "none", LC.PRINT_STROKE, 0.7, dash="3 2")


def draw_front(f, tags=True):
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, top, dy=-11.0, every=1)
    hole_numbers(f, right, dx=7.5, dy=-1.2, every=1)
    for x in (0, 80):
        f.lego(Point(x, 0).buffer(3.6, 32), "bush", 0.9, 0.8)
        f.axle(x, 0, 0, key="axle9")
    g, pts = beam(11, 0, YB, 0)
    f.lego(g, "beam11", 0.75)
    for x in (0, 80):
        f.pin(x, YB, "pin3")
    S, _ = path3d()
    # 드럼 받침(이음은 뒤라 점선) — 드럼은 옆에서 본 납작한 네모
    for sup, d in ((SUP_L, DL), (SUP_R, DR)):
        f.lego(box(sup[0] - 11.9, sup[1] - BLK / 2, sup[0] + 11.9, sup[1] + BLK / 2), "perp_red22", 0.6, 0.8, dash="3 2")
        f.axle(sup[0], sup[1], 0, key="axle9")
        f.lego(box(d[0] - 2.4, sup[1] + BLK / 2, d[0] + 2.4, d[1] + T / 2 + 1.5), "axle_pin_free", 1.0, 0.8)
        f.printed(box(d[0] - RBO, d[1] - T / 2, d[0] + RBO, d[1] + T / 2), 0.9, "hp2")
        f.lego(box(d[0] + 8 - 2.4, d[1] + T / 2, d[0] + 8 + 2.4, d[1] + T / 2 + 8), "pin3", 0.9, 0.8)
        sg = 1 if sup[0] < 40 else -1
        g2, p2 = beam(2, sup[0], sup[1], 0 if sg > 0 else 180)
        f.lego(g2, "beam2", 0.9)
        f.pin(p2[1][0], p2[1][1], "pin")
    pulley_face(f, C, "b")
    g2, p2 = beam(2, C[0], C[1], -90)
    f.lego(g2, "beam2", 0.9)
    f.pin(p2[1][0], p2[1][1], "pin3")
    f.axle(C[0], C[1], 0, key="axle7")
    for g_ in (GL, GR):
        pulley_face(f, g_, "s")
        f.axle(g_[0], g_[1], 0, key="axle3")
    # 벨트(앞에서): 안쪽 가닥 + C 아래 호 + 안내 풀리 호 + 앞 가닥(드럼까지)
    cl, cr = S[4][2], S[0][1]
    a0, a1 = math.atan2(cl[1] - C[1], cl[0] - C[0]), math.atan2(cr[1] - C[1], cr[0] - C[0])
    d = (a1 - a0) % (2 * math.pi)
    arcC = [(C[0] + RB * math.cos(a0 + d * k / 24), C[1] + RB * math.sin(a0 + d * k / 24)) for k in range(25)]
    def garc(g_, p, q, s):
        b0, b1 = math.atan2(p[1] - g_[1], p[0] - g_[0]), math.atan2(q[1] - g_[1], q[0] - g_[0])
        dd = (b0 - b1) % (2 * math.pi)
        return [(g_[0] + RS * math.cos(b0 - dd * k / 10), g_[1] + RS * math.sin(b0 - dd * k / 10)) for k in range(11)]
    pts_r = [S[0][1][:2]] + garc(GR, S[0][2][:2], S[1][1][:2], -1) + [(S[1][2][0], S[1][2][1])]
    pts_l = [(S[3][1][0], S[3][1][1])] + garc(GL, S[3][2][:2], S[4][1][:2], -1) + [S[4][2][:2]]
    f.polyline(pts_l + arcC + pts_r, BEAM_COL, 1.8)
    f.line(DL[0], DL[1], DR[0], DR[1], "dim", extra=f' style="stroke:{BEAM_COL};stroke-width:1.4;stroke-dasharray:4 3"')
    f.arc_arrow(C[0], C[1], RBO + 5, 210, 300)
    if tags:
        f.label(C[0] + RBO * 0.7, C[1] - RBO * 0.7, 62, 22, "C(수평 축, 돌림)", "start")
        f.label(C[0], C[1] - STUD, 22, 24, "손잡이(2칸 빔 + 3칸 핀)", "end")
        f.label(GR[0] + RSO * 0.5, GR[1] - RSO * 0.85, 66, 84, "GR 안내 풀리", "end")
        f.label(GL[0] - RSO * 0.7, GL[1] - RSO * 0.7, 18, 84, "GL", "start")
        f.label(DL[0] - RBO, DL[1], -34, DL[1] + 14, "DL 드럼(누움)", "end")
        f.label(DR[0] + RBO, DR[1], 112, DR[1] + 14, "DR", "start")
        f.label(SUP_L[0] - 6, SUP_L[1] - 2, -26, 96, "직각 이음(뒤)", "end")
        f.label(64, YB + 3.6, 72, 76, "11칸 빔 둘(앞)", "end")
        f.label(30, DL[1], 40, 131, "뒤 가닥(점선, 드럼 뒤쪽)", "middle")


def draw_top(f):
    """위에서 본 모습(아래쪽 = 앞). 가로 x, 세로 z"""
    S, _ = path3d()
    for z0 in (-T, GAP):
        f.lego(box(-3.6, z0, 83.6, z0 + T), "frame11x15", 0.4, 0.8)
    f.text(40, -T - 7, "앞 틀", "s")
    f.text(40, GAP + T + 3, "뒤 틀", "s")
    for sup in (SUP_L, SUP_R):
        f.lego(box(sup[0] - 2.4, -T - T, sup[0] + 2.4, GAP + T + HB), "axle9", 0.5, 0.6)
        f.lego(box(sup[0] - 11.9, Z_BLK0, sup[0] + 11.9, Z_BLK0 + BLK), "perp_red22", 0.75, 0.8)
    for d in (DL, DR):
        f.printed(Point(d[0], Z_D).buffer(RBO, 96).difference(mv(CM.pulley_holes("big"), d[0], Z_D)), 0.9, "hp2")
        f.path(Point(d[0], Z_D).buffer(RBO - CM.PUL_DEPTH, 96), "none", LC.PRINT_STROKE, 0.7, dash="3 2")
    for g_ in (GL, GR):
        f.printed(box(g_[0] - RSO, Z_G - T / 2, g_[0] + RSO, Z_G + T / 2), 0.95)
    f.printed(box(C[0] - RBO, Z_C - T / 2, C[0] + RBO, Z_C + T / 2), 0.5, dash="3 2")
    for nm, a, b, *_ in S[1:4]:
        f.line(a[0], a[2], b[0], b[2], "dim", extra=f' style="stroke:{BEAM_COL};stroke-width:1.8"')
    for (nm, a, b, *_), d, sgn in ((S[1], DR, 1), (S[3], DL, -1)):
        q = b if sgn > 0 else a
        a0 = math.atan2(q[2] - Z_D, q[0] - d[0])
        a1 = math.pi / 2
        dd = (a1 - a0) % (2 * math.pi) if sgn > 0 else (a0 - a1) % (2 * math.pi)
        f.polyline([(d[0] + RB * math.cos(a0 + sgn * dd * k / 24), Z_D + RB * math.sin(a0 + sgn * dd * k / 24)) for k in range(25)], BEAM_COL, 1.8)
    f.arc_arrow(DR[0], Z_D, RBO + 4, -60, 30)
    f.arc_arrow(DL[0], Z_D, RBO + 4, 150, 240)


def draw():
    out = []
    rows = {r[0]: r for r in check()}
    f = Fig(900, 640)
    f.text(20, 32, "243 수평 축에서 수직 축 둘로 — 위에서 본 벨트 길(1/4 비틀림)", "h", "start", px=True)
    f.at(170, 300, 3.2)
    draw_top(f)
    f.label(DR[0] + RBO * 0.7, Z_D + RBO * 0.7, 108, 56, "DR(위에서 보면 동그라미)", "start")
    f.label(GR[0] + 4, Z_G, 74, -24, "안내 풀리 GR(옆모습)", "start")
    f.label(C[0], Z_C - 4, 46, -36, "C(더 아래, 점선)", "start")
    f.label(DL[0] - RBO * 0.7, Z_D + RBO * 0.7, -30, 56, "DL", "end")
    f.text(40, -T - 22, "위에서 본 모습(아래쪽 = 앞)", "s")
    para(f, 20, 470, [
        "벨트는 C(앞뒤로 누운 축) → 안내 풀리 꼭대기 → 앞 가닥에서 4분의 1 바퀴 비틀려 드럼(위아래로 선 축) 앞 → 드럼 바깥 → 뒤 가닥으로 곧게 → 다른 드럼 → 안내 풀리 → C 로 돌아요.",
        "들어가는 각: " + rows["가닥이 홈 면에서 벗어난 각(들어가는 쪽)"][2] + ".",
        "빠르기와 방향: " + rows["돌림 빠르기와 방향"][2] + ".",
        "견주기: " + rows["견주기: 안내 풀리 없이 C → 드럼"][2] + ".",
    ], 860)
    out.append(f.save("243-parts.svg", "243 수평 축에서 수직 축 둘로 원리 그림"))

    f = Fig(900, 980)
    f.text(20, 32, "243 조립 — 앞에서 본 모습(틀은 뒤라 흐리게, 드럼은 눕혀서 납작하게 보임)", "h", "start", px=True)
    f.at(300, 520, 3.4)
    draw_front(f)
    y = para(f, 20, 580, [
        "틀 숫자: 윗변은 왼쪽부터, 오른변은 아래부터 센 구멍 번호예요. 안내 풀리는 윗변 3·9번, 드럼 받침 9칸 축은 윗변 1·11번(멈춤 핀은 2·10번), C 받침 11칸 빔은 왼변·오른변 8번.",
        f"z 자리(앞 틀 안쪽 면에서 뒤로): C 홈 {Z_C:.1f}, 안내 풀리 홈 {Z_G:.1f}, 직각 이음 {Z_BLK0:.0f}~{Z_BLK0 + BLK:.1f}(드럼 축 {Z_D:.1f}), 뒤 가닥 {Z_D + RB:.1f}.",
        f"높이: 안내 풀리 꼭대기 {GL[1] + RS:.1f}, 드럼 홈 {DL[1]:.1f}(이음 반 두께 3.9 + 깃 0.5 + 도르래 반 두께 3.9 — 실물로 맞춰 봐요).",
        "벨트 길이: " + rows["벨트 길이"][2] + ".",
    ], 860)
    f.table(20, y + 8, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "901 큰 도르래", "3개", CM.pulley_plan("big")), ("print", "901 작은 도르래", "2개", CM.pulley_plan("small")), ("buy", "끈", "40 cm")])
    out.append(f.save("243-assembly.svg", "243 수평 축에서 수직 축 둘로 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    S, arcs = path3d()
    rows_f, fmax = [], 0.0
    for nm, a, b, s, e in S:
        d = tuple(bb - aa for aa, bb in zip(a, b))
        fa, fb = fleet(d, s), fleet(d, e)
        rows_f.append(f"{nm} {fa:.1f}°/{fb:.1f}°")
        fmax = max(fmax, fa, fb)
    # 안내 풀리 없이: C 아래에서 곧바로 드럼 앞으로 가면 가닥이 드럼 면(수평)에서 크게 벗어남
    no_guide = math.degrees(math.atan2(DL[1] - C[1], abs(DR[0] - C[0])))
    L = belt_len()
    wrap = {k: a for k, _, a in arcs}
    # 겹침·틈
    g_d = min(math.dist((GL[0], Z_G), (DL[0], Z_D)), math.dist((GR[0], Z_G), (DR[0], Z_D))) - RBO - RSO
    # 안내 풀리(세운 원판, z 4~11.8)와 드럼(누운 원판, y 116.4~)의 가장 가까운 곳: 안내 풀리 바깥 끝 x 에서 드럼 원판이 그 z 띠에 닿는가
    xs = [DL[0] + math.sqrt(max(0.0, RBO ** 2 - (z - Z_D) ** 2)) for z in (Z_G - T / 2, Z_G + T / 2)]
    gd_gap = (GL[0] - RSO) - max(xs)
    d_above = (DL[1] - T / 2) - (TOP + 3.6)
    d_back = GAP - (Z_D + RBO)
    blk_vs_g = Z_BLK0 - (Z_G + T / 2)
    c_bot = C[1] - RBO - 3.6
    c_gl = math.dist(C, GL) - RBO - RSO
    beam2_vs_g = (GL[0] - 3.6) - (SUP_L[0] + STUD + 3.6)
    back_vs_frame = (DL[1] - ROPE_R) - (TOP + 3.6)
    # 안쪽 가닥이 C·안내 풀리 말고 다른 것에 닿지 않음(11칸 빔은 앞 틀 바깥이라 z 가 다름)
    in_min = min(seg_dist(S[0][1][:2], S[0][2][:2], GL), seg_dist(S[4][1][:2], S[4][2][:2], GR)) - RSO - ROPE_R
    stack_c = HB + T + 2 * T + (8.0 + HB) + T + HB            # 반 부시·손잡이 팔·빔 둘·(틀 빈칸에서) 부시+반 부시·도르래·반 부시
    stack_d = T + T + 8 + 8 + HB + BLK + 8 + HB + T + HB       # 2칸 빔·앞 틀·부시 2·반 부시·이음·부시·반 부시·뒤 틀·반 부시
    stack_g = HB + T + HB + T
    on_grid = all(abs(v / STUD - round(v / STUD)) < 1e-9 for v in (C[0], C[1], GL[0], GR[0], SUP_L[0], SUP_R[0]))
    used = dict(frame11x15=2, axle9=4, beam11=2, pin3=7, axle7=1, axle3=2, perp_red22=2, axle_pin_free=2, beam2=3, pin=2, bush=11, half_bush=13, band_yellow=1)
    over = [k for k, n in used.items() if n > LC.LEGO[k][2]]
    return [
        ("1/4 비틀림 조건(자리)", True, f"안내 풀리 꼭대기 높이 {GL[1] + RS:.1f} ≈ 드럼 홈 높이 {DL[1]:.1f}, 드럼 앞 z {Z_D - RB:.1f} ≈ 안내 풀리 면 z {Z_G:.1f}: 앞 가닥이 두 면이 만나는 좌우 선 위"),
        ("가닥이 홈 면에서 벗어난 각(들어가는 쪽)", fmax <= 5.0, " · ".join(rows_f) + f" (시작 바퀴/끝 바퀴, 가장 큰 것 {fmax:.1f}° — 홈 벽 45° 라 벗겨지지 않음)"),
        ("견주기: 안내 풀리 없이 C → 드럼", no_guide > 20, f"C 아래에서 드럼 앞까지 가닥이 드럼 면에서 약 {no_guide:.0f}° 벗어나 곧 벗겨짐 → 안내 풀리가 있어야 함"),
        ("돌림 빠르기와 방향", True, f"C 한 바퀴에 드럼 {RB / RB:.2f}바퀴씩(반지름 같음), 둘 다 위에서 보아 반시계(같은 방향). 안내 풀리 {RB / RS:.2f}바퀴, 앞에서 보아 시계"),
        ("감긴 각", wrap["C"] > 90 and min(wrap["DL"], wrap["DR"]) > 170, ", ".join(f"{k} {a:.0f}°" for k, a in wrap.items())),
        ("벨트 길이", True, f"{L:.0f} mm(끈 고리 + 노랑 고무줄. 고무줄을 약 60 mm 로 늘인다고 보면 끈 {L - 60:.0f} mm)"),
        ("안내 풀리와 드럼이 닿지 않음", gd_gap >= 1.0, f"안내 풀리 바깥 끝 x {GL[0] - RSO:.1f}, 그 z 띠에서 드럼 끝 x {max(xs):.1f} → {gd_gap:.1f} mm (위에서 본 중심 사이 틈 {g_d:.1f})"),
        ("드럼이 틀 윗변 위·뒤 틀 앞", d_above >= 0.5 and d_back >= 0.0, f"드럼 밑면 {DL[1] - T / 2:.1f} − 윗변 꼭대기 {TOP + 3.6:.1f} = {d_above:.1f} mm, 뒤 틀 안쪽 면까지 {d_back:.1f} mm(드럼은 윗변보다 높아 뒤 틀과 겹치지 않음)"),
        ("직각 이음이 안내 풀리에 닿지 않음", blk_vs_g >= 1.0, f"이음 앞면 z {Z_BLK0:.0f} − 안내 풀리 뒷면 {Z_G + T / 2:.1f} = {blk_vs_g:.1f} mm"),
        ("멈춤 2칸 빔이 안내 풀리 축 반 부시에 닿지 않음", beam2_vs_g >= 0.5, f"{beam2_vs_g:.1f} mm(2칸 빔 끝 ~ 윗변 3번 반 부시)"),
        ("C 가 틀·안내 풀리에 닿지 않음", c_bot >= 3 and c_gl >= 5, f"C ~ 아랫변 {c_bot:.1f} mm, C ~ 안내 풀리 {c_gl:.1f} mm"),
        ("안쪽 가닥이 반대쪽 안내 풀리에 닿지 않음", in_min >= 3, f"{in_min:.1f} mm"),
        ("뒤 가닥이 틀 윗변 위로 지나감", back_vs_frame >= 0.5, f"뒤 가닥 높이 {DL[1]:.1f}, 윗변 꼭대기 {TOP + 3.6:.1f} → {back_vs_frame:.1f} mm"),
        ("축 길이", stack_c <= AX7 and stack_d <= AX9 and stack_g <= AX3, f"C 축 {stack_c:.1f} ≤ {AX7:.0f}, 드럼 받침 {stack_d:.1f} ≤ {AX9:.0f}, 안내 풀리 {stack_g:.1f} ≤ {AX3:.0f}"),
        ("축 자리가 레고 구멍 위", on_grid, f"C ({C[0]:.0f}, {C[1]:.0f}) = 11칸 빔 6번, 안내 풀리 x {GL[0]:.0f}·{GR[0]:.0f}(윗변 3·9번), 드럼 받침 x {SUP_L[0]:.0f}·{SUP_R[0]:.0f}(1·11번), 드럼 x {DL[0]:.0f}·{DR[0]:.0f}(이음 핀 구멍)"),
        ("상자 수량 안", not over, ", ".join(f"{k} {n}/{LC.LEGO[k][2]}" for k, n in used.items())),
    ]
