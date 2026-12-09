# 017 스페인 바턴 (2) — 고정 도르래 A 하나와 움직도르래 M·B 둘, 줄 P·Q 두 개. 이득 5배(곧은 줄일 때).
# 줄 P: 들보 걸이 → M 밑 → A 위 → B 윗 눈. 줄 Q: M 의 눈 → B 위 → 당기는 끝.
# B 는 줄 Q 두 가닥(T + T)에 눌려 줄 P 에는 2T. M 을 드는 힘 = 줄 P 두 가닥(2T + 2T) + 줄 Q(T) = 5T.
# 설계표: docs/mm507-sheets/017.md — 판화는 줄 Q 가 M 가운데 눈에서 B 로 비스듬히 올라가 이득이 위치에 따라 4.25~4.7배.
# 앞에서 한 번 보류된 까닭: 비스듬한 Q 가 M 을 오른쪽, B 를 왼쪽으로 끌어 둘이 닿았다. 줄 P 와 Q 가 엇갈리는 것도 한 면에서는 안 됨.
# 푼 방법: 도르래 셋을 줄 반지름 8.0(바깥 지름 18.4)으로 새로 뽑고, M 걸이를 L 빔 3×5 로 해서 M 오른쪽 16 mm 에 눈을 둔다.
#   걸이 x 24 → M 왼쪽 접선(M x 32 − 8) / M 오른쪽 접선 40 = A 왼쪽 접선(A x 48 − 8) / A 오른쪽 접선 56 = B 가운데(B 눈)
#   M 눈 x 32 + 16 = 48 = B 왼쪽 접선(56 − 8) → 줄 P·Q 가닥 다섯이 모두 레고 구멍 줄 위에 곧게 서고 서로 엇갈리지 않는다.
#   모든 힘이 세로라 M·B 를 옆으로 끄는 힘이 없다(닿는 문제가 없어짐). 대신 이득은 판화(4.25~4.7)보다 큰 5배.
# 받침은 022 처럼 11×15 틀 두 층(윗 들보 232). 한 층(112)으로는 추가 2 mm 밖에 못 오른다.
import math
from functools import lru_cache

import numpy as np

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 17
NAME = "스페인 바턴 (2)"
TALL = True

# ═════════════ 끈·도르래 도구(이 번호 안에서만 씀) ═════════════
ROPE_R = 0.5                                   # 끈 반지름(지름 1 mm)
R_NEW = 8.0                                    # 새 도르래 줄 가운데 반지름
RO = R_NEW + CM.PUL_DEPTH - ROPE_R             # 바깥 반지름 9.2
RS = R_NEW
AX_R = 2.4                                     # 축 반지름 — 줄이 닿으면 안 되는 둥근 자리
GAP = 40.0                                     # 두 틀 안쪽 면 사이
ZR = GAP / 2                                   # 줄과 도르래 가운데 면
TOP = (29 if TALL else 14) * STUD              # 윗 들보 구멍 높이 232
BEAM_X0 = -16.0                                # 윗 들보(15칸 빔) 1번 구멍 x(틀 윗변 1번 = 들보 3번)
WEIGHT_H, WEIGHT_D = 38.0, 20.0                # 50 g 고리 추: 고리 ~ 바닥, 지름(어림)
TABLE = -3.6                                   # 책상(틀 아래 끝)
MASS = dict(beam3=0.7, lbeam=1.5, axle3=0.4, pul=1.6)   # 어림 무게(g)
W_LOAD = 50.0
STACK = [("반 부시", 4.0), ("앞 틀", T), ("부시", 8.0), ("앞 들보", T), ("도르래", T), ("뒤 들보", T), ("부시", 8.0), ("뒤 틀", T), ("반 부시", 4.0)]


def beam_x(i):
    """윗 들보 i 번 구멍 x"""
    return BEAM_X0 + STUD * (i - 1)


def tangent(c1, r1, s1, c2, r2, s2):
    """원 1 → 원 2 로 가는 곧은 가닥(+1 반시계, −1 시계, r=0 은 점). (떠나는 점, 닿는 점)"""
    rho1, rho2 = s1 * r1, s2 * r2
    dx, dy = c2[0] - c1[0], c2[1] - c1[1]
    L = math.hypot(dx, dy)
    th = math.atan2(dy, dx) + math.acos(max(-1.0, min(1.0, (rho2 - rho1) / L)))
    n = (math.cos(th), math.sin(th))
    return (c1[0] - rho1 * n[0], c1[1] - rho1 * n[1]), (c2[0] - rho2 * n[0], c2[1] - rho2 * n[1])


def rope(elems):
    """elems: [(x, y, r, s, 이름)] — 처음·끝은 점(r=0). dict(L, segs=[(p, q, a, b)], arcs, pts)"""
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


def slant(seg):
    p, q = seg[0], seg[1]
    return math.degrees(math.atan2(abs(q[0] - p[0]), abs(q[1] - p[1]) + 1e-12))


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


def hand_y(r, total):
    last = r["segs"][-1]
    used = r["L"] - math.dist(last[0], last[1])
    return last[0][1] - (total - used)


# ═════════════ 새 도르래 ═════════════
def pulley_solid():
    body = CM.cross_section(CM.pulley_profile(RO)).revolve(160)
    return body - CM.prism(P.cross_hole(), -1, T + 1)


def pulley_plan():
    return Point(0, 0).buffer(RO - CM.PUL_DEPTH, 128).difference(P.cross_hole())


PARTS = [dict(file="017-pulley.stl", label="도르래 Ø18.4(줄 지름 16, 십자 구멍)", count=3, make=pulley_solid, probe=None)]


# ═════════════ 배치 ═════════════
A_X = beam_x(9)                  # 48 = 틀 윗변 7번
HOOK_X = beam_x(6)               # 24 = 들보 6번(줄 P 를 매는 3칸 핀 — 두 들보에만 꽂음. 틀 윗변 4번은 옆으로 뚫린 구멍이라 축을 못 꿴다)
TIE_X = beam_x(3)                # 0 = 들보 3번 = 위 틀 윗변 1번(들보를 붙잡는 8칸 축, 도르래 없음)
M_X = A_X - 2 * RS               # 32: 걸이와 A 왼쪽 접선 사이 가운데(두 가닥 곧게)
B_X = A_X + RS                   # 56: A 오른쪽 접선 아래
ARM = 2 * STUD                   # M 가운데 ~ 줄 Q 눈(L 빔 짧은 팔 3번 구멍) 16
HOOK_D = 4 * STUD                # M 가운데 ~ 추 거는 축(L 빔 긴 팔 5번 구멍) 32
EYE_B = 2 * STUD                 # B 가운데 ~ 윗 눈(3칸 빔 1번) 16


def l_shape():
    """L 빔 3×5 를 M 걸이로: 모서리(도르래 축)에서 짧은 팔(구멍 3)은 오른쪽, 긴 팔(구멍 5)은 아래"""
    return rot(lego_shape("lbeam_white")[0], -90, 0, 0)


def _l_com():
    g = l_shape()
    c = g.centroid
    return c.x, c.y


L_COM = _l_com()


def m_masses():
    m_body = 2 * MASS["lbeam"] + 3 * MASS["axle3"]
    m_m = m_body + MASS["pul"]
    m_b = 2 * MASS["beam3"] + 2 * MASS["axle3"] + MASS["pul"]
    return m_body, m_m, m_b


def hand_force():
    _, m_m, m_b = m_masses()
    return (W_LOAD + m_m - 2 * m_b) / 5


@lru_cache(None)
def tilt():
    """M 걸이가 기우는 각(반시계 +, 도). 줄 Q(T)가 오른쪽 16 mm 를 들고, 추가 32 mm 아래에 매달려 돌림 힘이 맞는 곳.
    줄 P 는 도르래를 감아 돌림 힘이 없다(도르래가 축에서 자유로이 돎)"""
    m_body = 2 * MASS["lbeam"] + 3 * MASS["axle3"]
    t = hand_force()
    # 축 무게 자리: 도르래 축(0,0), 눈(16,0), 추 축(0,-32) → 몸 무게 가운데
    cx = (2 * MASS["lbeam"] * L_COM[0] + MASS["axle3"] * (0 + ARM + 0)) / m_body
    cy = (2 * MASS["lbeam"] * L_COM[1] + MASS["axle3"] * (0 + 0 - HOOK_D)) / m_body

    def torque(ph):
        c, s = math.cos(ph), math.sin(ph)
        return t * ARM * c - W_LOAD * (HOOK_D * s) - m_body * (cx * c - cy * s)
    return math.degrees(bisect(torque, 0.0, 0.6))


def rotp(p, deg):
    a = math.radians(deg)
    return (p[0] * math.cos(a) - p[1] * math.sin(a), p[0] * math.sin(a) + p[1] * math.cos(a))


def eye_q(ym):
    dx, dy = rotp((ARM, 0.0), tilt())
    return (M_X + dx, ym + dy)


def hook_pt(ym):
    dx, dy = rotp((0.0, -HOOK_D), tilt())
    return (M_X + dx, ym + dy)


def y_m_min():
    """추 바닥이 책상 위 2 mm"""
    return TABLE + 2.0 + WEIGHT_H - (hook_pt(0.0)[1])


def y_b_max():
    cheek = TOP - 3.6 - 1.0 - (EYE_B + 3.6)                                  # B 빔 위 끝이 윗 들보 아래 1 mm
    under_a = TOP - math.sqrt((RO + AX_R + 1.0) ** 2 - (B_X - A_X) ** 2) - EYE_B     # B 윗 눈 축이 A 테에서 1 mm
    return min(cheek, under_a)


Y_M0 = math.ceil(y_m_min() * 2) / 2
Y_B0 = math.floor(y_b_max() * 2) / 2


def rope_p(ym, yb):
    return rope([(HOOK_X, TOP, 0, 1, "걸이"), (M_X, ym, RS, 1, "M"), (A_X, TOP, RS, -1, "A"), (B_X, yb + EYE_B, 0, 1, "B 눈")])


def rope_q(ym, yb):
    e = eye_q(ym)
    return rope([(e[0], e[1], 0, 1, "M 눈"), (B_X, yb, RS, -1, "B"), (B_X + RS, -500.0, 0, 1, "끝")])


LP0 = rope_p(Y_M0, Y_B0)["L"]
LQ0 = rope_q(Y_M0, Y_B0)
HAND0 = Y_B0 - 20.0
Q_TOTAL = LQ0["L"] - math.dist(*LQ0["segs"][-1][:2]) + (LQ0["segs"][-1][0][1] - HAND0)


@lru_cache(None)
def state(ym):
    """M 높이 → (B 높이, 줄 P, 줄 Q, 끝 높이). 줄 P 길이가 그대로이게 B 를 푼다"""
    yb = bisect(lambda y: rope_p(ym, y)["L"] - LP0, Y_M0, TOP)
    rq = rope_q(ym, yb)
    return yb, rope_p(ym, yb), rq, hand_y(rq, Q_TOTAL)


def m_beam_geom(ym):
    return mv(rot(l_shape(), tilt(), 0, 0), M_X, ym)


def b_beam_geom(yb):
    return beam(3, B_X, yb + EYE_B, -90)[0]


def _limits(ym):
    """처음 자세에서 ym 까지 가도 되는가: (눈 축 ~ B 테, M 걸이 빔 ~ B 걸이 빔(같은 층), 끝 높이)"""
    yb, rp, rq, hy = state(ym)
    e = eye_q(ym)
    d_eye = math.dist(e, (B_X, yb)) - RO - AX_R
    d_beam = m_beam_geom(ym).distance(b_beam_geom(yb))
    return d_eye, d_beam, hy


@lru_cache(None)
def y_m_max():
    def ok(ym):
        d_eye, d_beam, hy = _limits(ym)
        return d_eye >= 1.0 and d_beam >= 1.0 and hy >= TABLE + 6.0
    lo, hi = Y_M0, Y_M0 + 80
    for _ in range(50):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if ok(m) else (lo, m)
    return lo


def samples(n=24):
    y1 = y_m_max()
    return [Y_M0 + (y1 - Y_M0) * i / n for i in range(n + 1)]


LEGO_STAND = [("frame11x15", 4, "받침(두 층으로 세움)"), ("beam7", 4, "아래·위 틀 잇기(세로)"), ("pin", 16, "틀 잇는 7칸 빔"), ("beam15", 2, "윗 들보(앞·뒤)"),
              ("axle9", 2, "두 틀 아래 잇기")]
GUIDE = dict(
    principle="추를 단 M 은 줄 P 두 가닥과 줄 Q 한 가닥, 모두 세 가닥에 매달려요. 줄 Q 는 B 를 넘어 손으로 오고, B 는 줄 Q 두 가닥에 눌리니 B 를 매단 줄 P 에는 손 힘의 2배가 걸려요. "
              "그래서 M 을 드는 힘은 2 + 2 + 1 = 5배, 손 힘은 추의 5분의 1이에요. 016(4배)과 달리 줄 Q 가 M 에 바로 매여 한 가닥이 더 들어요. M 이 올라가면 B 는 2배로 내려와요.",
    lego=LEGO_STAND + [("axle8", 2, "A 축·들보 붙잡는 축"), ("pin3", 1, "줄 P 걸이(들보 6번)"), ("bush", 8, "들보 띄우개 4 + 아래 축 바깥 4"), ("half_bush", 4, "8칸 축 양 끝"),
                       ("lbeam_white", 2, "M 걸이(앞·뒤)"), ("beam3_yellow", 2, "B 걸이(앞·뒤)"), ("axle3", 5, "M 3개·B 2개")],
    buy=[("끈(지름 약 1 mm)", "90 cm(줄 P 50 + 줄 Q 40)"), ("50 g 고리 추", "1개")],
    steps=[
        "높은 받침은 022 와 같아요: 11×15 틀(하늘색)을 두 층으로 세워 바깥 면 왼변·오른변에 7칸 빔(하늘색)과 핀(검정, 아래 틀 13·15번·위 틀 1·3번 — 앞뒤로 뚫린 홀수 번 구멍)으로 잇고, 두 벌을 40 mm 떨어지게 마주 세워 아랫변 1번·11번을 9칸 축(연회색)으로 이어요(바깥에 부시).",
        "윗 들보: 15칸 빔(검정) 두 개를 위 틀 사이 윗변 높이에 넣고(빔 3번 = 틀 윗변 1번), 8칸 축(검정)을 반 부시 → 앞 틀 → 부시 → 앞 빔 → (도르래) → 뒤 빔 → 부시 → 뒤 틀 → 반 부시 차례로 꽂아요. "
        "빔 9번(틀 7번)에는 가운데에 새로 뽑은 도르래를 끼워 A, 빔 3번(틀 1번)은 도르래 없이 들보를 붙잡는 축이에요. 빔 6번에는 3칸 핀(파랑)을 두 빔에만 꽂아 줄 P 를 매는 걸이로 써요(틀 윗변 4번은 옆으로 뚫린 구멍이라 축을 꿰지 않아요).",
        "M: L 빔 3×5(하양) 두 개를 짧은 팔이 오른쪽, 긴 팔이 아래로 가게 마주 대요. 모서리 구멍에 3칸 축(노랑)으로 도르래, 짧은 팔 3번 구멍(오른쪽 끝)에 줄 Q 눈 축, 긴 팔 5번 구멍(아래 끝)에 추 거는 축. "
        "짧은 팔 2번 구멍은 비워 둬요(줄 P 가 지나가요). B: 3칸 빔(노랑) 두 개 사이 3번 구멍에 도르래, 1번 구멍(윗 눈)에 3칸 축.",
        "줄 P(50 cm): 걸이 핀(두 빔 사이)에 묶고 M 왼쪽으로 내려 밑을 돌아 오른쪽으로 올라가(L 빔 짧은 팔 2번 빈 구멍 자리, 두 빔 사이) A 를 왼쪽에서 넘겨 B 윗 눈에 묶어요. B 가 A 바로 아래, M 은 추가 책상에 닿기 직전이 되게 길이를 맞춰요.",
        "줄 Q(40 cm): M 오른쪽 눈 축에 묶고 곧게 올려 B 를 왼쪽에서 넘겨 오른쪽으로 내려요. M 긴 팔 끝 축에 50 g 추를 걸고, 늘어진 끝을 천천히 당겨요.",
    ],
    ask=["추가 1 cm 오를 때 B 는 몇 cm 내려오고, 당기는 끝은 몇 cm 내려올까요? 016 과 견줘 보세요.",
         "줄 Q 를 M 오른쪽 눈 대신 M 가운데 위에 매면(판화처럼 비스듬히) 줄이 어디에 닿을까요? 손 힘은 늘까요, 줄까요?"],
    note="도르래 3개(바깥 지름 18.4, 홈 벽 45°)를 눕혀 지지대 없이 뽑아요. 공용 901 작은 것(16)은 줄 자리가 레고 구멍에 안 맞아 쓰지 않아요.",
    common=[],
    simplify=["판화는 줄 Q 가 M 가운데 눈에서 B 로 비스듬히 올라가 이득이 위치에 따라 4.25~4.7배예요. 여기서는 M 걸이를 L 빔으로 해서 M 오른쪽 16 mm 에 눈을 두고 줄 Q 를 곧게 세웠어요. "
              "그래서 이득은 곧은 줄의 값 5배예요(비스듬한 Q 는 M·B 를 옆으로 끌어 둘이 닿고, 줄 P 와 엇갈려 한 면에 둘 수 없었어요).",
              "줄 가닥 다섯(걸이·M 오른쪽·A 오른쪽·줄 Q·끝)이 모두 레고 구멍 줄(8 mm 간격)에 곧게 서도록 도르래 셋의 줄 지름을 16 mm 로 골라 새로 뽑았어요(901 작은 것은 13.6 mm).",
              "판화의 천장 들보와 갈고리 대신 두 층 받침 위의 「윗 들보」(15칸 빔 두 개)에 A 를 끼우고, 줄 P 는 들보 6번의 걸이 핀에 묶어요.",
              "줄 Q 가 M 오른쪽을 들고 추는 M 아래에 매달려서, M 걸이가 약 5° 기울어 멈춰요(돌림 힘이 맞는 자리). 줄은 그대로 곧아요."],
)


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
# 틀 좌표 mm: x 오른쪽(그림의 x), y 뒤(앞 틀 4~12, 뒤 틀 52~60, 줄·도르래 가운데 면 32), z 위(그림의 y, 아래 틀 아랫변 구멍 0).
# 세운 11×15 틀은 홀수 번 구멍만 앞뒤로(틀 면에 수직) 뚫려 있고 짝수 번은 옆 구멍이다(holes.py).
import holes as H
import solids as S

Y_MID = 32.0
Y_FR = {"앞": 8.0, "뒤": 56.0}                                  # 앞·뒤 틀 두께 가운데
FRAMES3 = {(s, lv): H.Frame("frame11x15", at=(0.0, y, 120.0 * lv), i="+x", j="+z") for s, y in Y_FR.items() for lv in (0, 1)}
JOIN_X = (0.0, 80.0)                                            # 7칸 빔을 대는 왼변·오른변
JOIN_Z = (96.0, 112.0, 120.0, 136.0)                            # 핀: 아래 틀 13·15번, 위 틀 1·3번(모두 앞뒤로 뚫린 구멍)
JOIN_Y = {"앞": 0.0, "뒤": 64.0}                                 # 틀 바깥 면에 댄 7칸 빔 두께 가운데
PIN_Y = {"앞": 4.0, "뒤": 60.0}                                  # 2칸 핀 가운데(반은 빔, 반은 틀)
BEAM_Y = (24.0, 40.0)                                           # 윗 들보·걸이 빔 두 장(앞·뒤) 두께 가운데
TOP_AXLES = [(A_X, "A"), (TIE_X, "붙잡는 축")]                   # 위 틀 윗변을 지나는 8칸 축(7번·1번)


def top_no(x):
    """윗변 구멍 번호(x 0 = 1번)"""
    return int(round(x / STUD)) + 1


def inserts3():
    """틀마다 꽂는 것: {(앞/뒤, 층): [(이름, 자리, 방향)]}"""
    out = {}
    for s in Y_FR:
        out[(s, 0)] = [(f"{s} 아래 9칸 축 {n}번", ("아랫변", n), "y") for n in (1, 11)] + \
            [(f"{s} 틀 잇는 핀 x{x:.0f} z{z:.0f}", (x, PIN_Y[s], z), "y") for x in JOIN_X for z in JOIN_Z if z < 116]
        out[(s, 1)] = [(f"{s} 틀 잇는 핀 x{x:.0f} z{z:.0f}", (x, PIN_Y[s], z), "y") for x in JOIN_X for z in JOIN_Z if z > 116] + \
            [(f"{s} 윗변 {top_no(x)}번 8칸 축({nm})", ("윗변", top_no(x)), "y") for x, nm in TOP_AXLES]
    return out


def holes_row():
    bad, n = [], 0
    for k, lst in inserts3().items():
        bad += FRAMES3[k].check(lst)
        n += len(lst)
    return ("세운 틀 앞뒤로 꽂는 축·핀은 앞뒤로 뚫린 구멍에만(holes.py)", not bad, "; ".join(bad) if bad else f"틀 넷에 {n}곳 모두 앞뒤로 뚫린 구멍")


def beam3d(p0, p1, axis="y"):
    """곧은 빔 입체(구멍 축 axis, 끝 구멍 p0·p1, 축과 나란한 자세만)"""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    a = H.vec(axis)
    u = (p1 - p0) / max(np.linalg.norm(p1 - p0), 1e-9)
    w = np.abs(np.cross(u, a))
    ext = np.abs(a) * H.THICK / 2 + w * 3.6
    m = S.box(np.minimum(p0, p1) - ext, np.maximum(p0, p1) + ext) + \
        S.cylinder(p0 - a * 4, p0 + a * 4, 3.6) + S.cylinder(p1 - a * 4, p1 + a * 4, 3.6)
    n = int(round(np.linalg.norm(p1 - p0) / STUD)) + 1
    for k in range(n):
        c = p0 + u * STUD * k
        m = m - S.cylinder(c - a * 5, c + a * 5, 2.45, 24)
    return m


def yspan(x, z, y0, y1):
    return (x, y0, z), (x, y1, z)


def pulley3d(x, z):
    """017 새 도르래(축 y, 두께 가운데 y 32)"""
    return pulley_solid().transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], (x, Y_MID - T / 2, z)))


def arm3d(pts, axis="y"):
    """구멍 줄이 곧은 빔 팔(기울어도 됨): 구멍마다 둥근 살을 감싼 껍질 − 구멍"""
    a = H.vec(axis)
    body = S.mf.Manifold.batch_hull([S.cylinder(np.asarray(p) - a * 4, np.asarray(p) + a * 4, 3.6) for p in pts])
    for p in pts:
        body = body - S.cylinder(np.asarray(p) - a * 5, np.asarray(p) + a * 5, 2.45, 24)
    return body


def stand_solids():
    out = [(f"{s} {'위' if lv else '아래'} 틀", S.frame(F)) for (s, lv), F in FRAMES3.items()]
    for s in Y_FR:
        for x in JOIN_X:
            out.append((f"{s} 7칸 빔 x{x:.0f}", beam3d((x, JOIN_Y[s], 96.0), (x, JOIN_Y[s], 144.0))))
            out += [(f"{s} 핀 x{x:.0f} z{z:.0f}", S.cylinder((x, PIN_Y[s] - 7.8, z), (x, PIN_Y[s] + 7.8, z), 2.4)) for z in JOIN_Z]
    for x in (0.0, 80.0):
        out.append((f"아래 9칸 축 x{x:.0f}", S.axle(*yspan(x, 0.0, -4.0, 68.0))))
        out += [(f"아래 부시 x{x:.0f} y{y:.0f}", S.tube(*yspan(x, 0.0, y - 3.9, y + 3.9), 3.6)) for y in (0.0, 64.0)]
    for y in BEAM_Y:
        out.append((f"윗 들보 y{y:.0f}", beam3d((BEAM_X0, y, TOP), (BEAM_X0 + 14 * STUD, y, TOP))))
    for x, nm in TOP_AXLES:
        out.append((f"8칸 축({nm})", S.axle(*yspan(x, TOP, 0.0, 64.0))))
        out += [(f"반 부시({nm}) y{y:.0f}", S.tube(*yspan(x, TOP, y - 1.9, y + 1.9), 3.6)) for y in (2.0, 62.0)]
        out += [(f"부시({nm}) y{y:.0f}", S.tube(*yspan(x, TOP, y - 3.9, y + 3.9), 3.6)) for y in (16.0, 48.0)]
    return out


def l_holes(ym):
    """M 걸이 L 빔 3×5 구멍 자리(그림 좌표 (x, 높이)): 모서리 = 도르래 축, 짧은 팔 오른쪽 8·16, 긴 팔 아래 8~32, 기울기 tilt()"""
    sh = [rotp((STUD * k, 0.0), tilt()) for k in range(3)]
    lo = [rotp((0.0, -STUD * k), tilt()) for k in range(5)]
    return [(M_X + x, ym + y) for x, y in sh], [(M_X + x, ym + y) for x, y in lo]


def moving_solids(ym):
    """A 도르래·걸이 핀과 M(L 빔 둘)·B(3칸 빔 둘) — M 높이 ym 자세"""
    yb = state(ym)[0]
    out = [("A 도르래", pulley3d(A_X, TOP)), ("걸이 3칸 핀", S.cylinder((HOOK_X, 20.0, TOP), (HOOK_X, 44.0, TOP), 2.4))]
    sh, lo = l_holes(ym)
    for b in BEAM_Y:
        out += [(f"M L 빔 짧은 팔 y{b:.0f}", arm3d([(x, b, z) for x, z in sh])), (f"M L 빔 긴 팔 y{b:.0f}", arm3d([(x, b, z) for x, z in lo[1:]]))]
        out.append((f"B 3칸 빔 y{b:.0f}", beam3d((B_X, b, yb + EYE_B), (B_X, b, yb))))
    out += [("M 도르래", pulley3d(M_X, ym)), ("B 도르래", pulley3d(B_X, yb))]
    for nm, (x, z) in (("M 축", (M_X, ym)), ("M 눈 축", sh[2]), ("M 추 축", lo[4]), ("B 축", (B_X, yb)), ("B 눈 축", (B_X, yb + EYE_B))):
        out.append((nm, S.axle(*yspan(x, z, 20.0, 44.0))))
    return out


ALLOWED = {("8칸 축(A)", "A 도르래"), ("M 축", "M 도르래"), ("B 축", "B 도르래"),
           ("M L 빔 짧은 팔 y24", "M L 빔 긴 팔 y24"), ("M L 빔 짧은 팔 y40", "M L 빔 긴 팔 y40")}   # 한 부품의 두 팔(모서리에서 이어짐)


def overlap_row():
    """처음·끝 자세에서 모든 부품 짝의 겹친 부피(테두리 상자가 닿는 짝만 잼)"""
    bad, worst, n = [], 0.0, 0
    for tag, ym in (("처음", Y_M0), ("끝", y_m_max())):
        ps = stand_solids() + moving_solids(ym)
        bb = [(nm, m, m.bounding_box()) for nm, m in ps]
        for i in range(len(bb)):
            for j in range(i + 1, len(bb)):
                a, b = bb[i], bb[j]
                if (a[0], b[0]) in ALLOWED or (b[0], a[0]) in ALLOWED:
                    continue
                if any(a[2][k] >= b[2][k + 3] - 0.05 or b[2][k] >= a[2][k + 3] - 0.05 for k in range(3)):
                    continue
                v, hit = S.overlap(a[1], b[1])
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a[0]}↔{b[0]}({tag}) {v:.1f}")
    return ("레고·도르래끼리 겹치지 않음(처음·끝 자세, 틀은 실제 방향 구멍만)", not bad,
            "; ".join(bad[:6]) if bad else f"닿을 수 있는 짝 {n}번 재어 겹친 부피 최대 {worst:.2f} mm³")


# ═════════════ 그림 ═════════════
ROPE_COL = "#6b4f2a"


def draw_pulley(f, x, y, op=1.0, hatch="hp"):
    g = Point(x, y).buffer(RO, 96).difference(mv(P.cross_hole(), x, y))
    f.printed(g, op, hatch)
    f.path(Point(x, y).buffer(RO - CM.PUL_DEPTH, 96), "none", LC.PRINT_STROKE, 0.7, dash="3 2")


def draw_rope(f, r, sw=1.7, end_y=None):
    pts = list(r["pts"])
    if end_y is not None:
        pts[-1] = (pts[-1][0], end_y)
    f.polyline(pts, ROPE_COL, sw)


def draw_weight(f, x, ytop, label="50 g"):
    f.line(x, ytop, x, ytop - 8, "dim", extra=' style="stroke:#555;stroke-width:1.3"')
    f.path(box(x - WEIGHT_D / 2, ytop - WEIGHT_H, x + WEIGHT_D / 2, ytop - 8).buffer(1.5), "#9ca3af", "#374151", 1.0)
    f.text(x, ytop - WEIGHT_H / 2 - 6, label, "n")


def draw_stand(f):
    for y0 in (0, 15 * STUD):
        fr, *_ = frame(11, 15, 0, y0)
        f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    for x in (0, 80):
        g, _ = beam(7, x, 12 * STUD, 90)
        f.lego(g, "beam7", 0.55, 0.8)
    g, pts = beam(15, BEAM_X0, TOP, 0)
    f.lego(g, "beam15", 0.85)
    for x in (0, 80):
        f.lego(Point(x, 0).buffer(3.6, 32), "bush", 0.9, 0.8)
        f.axle(x, 0, 0, key="axle9")
    return pts


def draw_m(f, ym, op=0.75, axles=True):
    f.lego(m_beam_geom(ym), "lbeam_white", op)
    if axles:
        e, h = eye_q(ym), hook_pt(ym)
        f.axle(e[0], e[1], tilt(), key="axle3")
        f.axle(h[0], h[1], tilt(), key="axle3")


def draw_b(f, yb, op=0.75, axles=True):
    g, pts = beam(3, B_X, yb + EYE_B, -90)
    f.lego(g, "beam3_yellow", op)
    if axles:
        f.axle(pts[0][0], pts[0][1], 0, key="axle3")


def draw_side(f, ox, oy, s, title):
    f.at(ox, oy, s)
    z = 0.0
    cols = {"반 부시": "half_bush", "앞 틀": "frame11x15", "뒤 틀": "frame11x15", "부시": "bush", "앞 들보": "beam15", "뒤 들보": "beam15"}
    for nm, w in STACK:
        h = 7.2 if "틀" in nm or "들보" in nm else 6.4
        if nm == "도르래":
            f.printed(box(z, -RO, z + w, RO))
        else:
            f.lego(box(z, -h / 2, z + w, h / 2), cols[nm], 0.9, 0.8)
        z += w
    f.lego(box(-0.5, -1.2, 64 - 0.5, 1.2), "axle8", 0.5, 0.6, dash="3 2")
    f.text(32, 14, title, "s")
    f.text(0, -16, "앞", "s")
    f.text(z, -16, "뒤", "s")
    f.dimension(0, -20, 64, -20, "8칸 축 64 mm", (0, 14))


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


def _scene(f, ym, title, tags=True):
    yb, rp, rq, hy = state(ym)
    draw_stand(f)
    g, pts = beam(15, BEAM_X0, TOP, 0)
    hole_numbers(f, pts, dy=-7.5, every=2)
    draw_pulley(f, A_X, TOP)
    f.axle(A_X, TOP, 0, key="axle8")
    f.lego(Point(TIE_X, TOP).buffer(3.0, 32), "axle8", 1.0, 0.8)
    f.lego(Point(HOOK_X, TOP).buffer(2.6, 32), "pin3", 1.0, 0.8)
    draw_m(f, ym)
    draw_b(f, yb)
    draw_pulley(f, M_X, ym, 0.95, "hp2")
    draw_pulley(f, B_X, yb, 0.95, "hp2")
    f.axle(M_X, ym, 0, key="axle3")
    f.axle(B_X, yb, 0, key="axle3")
    draw_rope(f, rp)
    draw_rope(f, rq, end_y=hy)
    h = hook_pt(ym)
    draw_weight(f, h[0], h[1])
    f.line(B_X + RS + 5, hy + 16, B_X + RS + 5, hy + 3, "arr", False, True)
    if tags:
        f.label(A_X + 6, TOP + 6, A_X + 24, TOP + 9, "A", "start")
        f.label(M_X - RO, ym, M_X - 26, ym + 6, "M", "end")
        f.label(B_X + RO, yb, B_X + 22, yb + 6, "B", "start")
        f.label(B_X + RS, hy, B_X + 22, hy + 22 if hy < 100 else hy - 16, "끝", "start")
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 13, title, "t", px=True)
    return yb, hy


def draw():
    out = []
    yb0, rp0, rq0, hy0 = state(Y_M0)
    y1 = y_m_max()
    yb1, _, _, hy1 = state(y1)
    rows = {r[0]: r for r in check()}
    # ── 원리 그림(가닥과 힘): 윗부분만 크게 ──
    f = Fig(900, 660)
    f.text(20, 32, "017 스페인 바턴 (2) — 줄 두 개(P·Q), 새로 뽑는 도르래 셋(줄 지름 16)", "h", "start", px=True)
    ym, yb = Y_M0 + 84.0, Y_B0           # 원리 그림은 M 을 B 가까이 올려 크게 보인다(실제 자세와 같은 꼴)
    rp = rope_p(ym, yb)
    rq = rope_q(ym, yb)
    s = 3.2
    f.at(150 - s * 8, 80 + s * (TOP + 14), s)
    draw_pulley(f, A_X, TOP)
    f.line(HOOK_X - 10, TOP + 11, A_X + 16, TOP + 11, "dim")
    f.text(HOOK_X - 10, TOP + 13, "윗 들보", "s", "start")
    f.lego(Point(HOOK_X, TOP).buffer(2.6, 32), "pin3", 1.0, 0.8)
    draw_m(f, ym, 0.3, False)
    draw_b(f, yb, 0.3, False)
    draw_pulley(f, M_X, ym, 1, "hp2")
    draw_pulley(f, B_X, yb, 1, "hp2")
    draw_rope(f, rp, 2.2)
    draw_rope(f, rq, 2.2, end_y=ym - 30)
    h = hook_pt(ym)
    draw_weight(f, h[0], h[1], "추 W")
    e = eye_q(ym)
    f.lego(Point(*e).buffer(2.6, 24), "axle3", 1.0, 0.8)
    mid = (ym + yb) / 2
    f.text(HOOK_X - 2, mid + 8, "P: 2T", "s", "end")
    f.text(M_X + RS - 1, mid - 14, "P: 2T", "s", "end")
    f.text(e[0] + 1.5, (e[1] + yb) / 2 - 4, "Q: T", "s", "start")
    f.text(B_X + RS + 1.5, yb - 20, "T(손)", "s", "start")
    f.label(B_X + 0.6, (yb + EYE_B + AX_R + TOP - RO) / 2, B_X + 16, TOP - 4, "P: 2T", "start", "s")
    f.label(A_X + 6, TOP + 6, A_X + 20, TOP + 16, "A 고정", "start")
    f.label(M_X - RO, ym, M_X - 22, ym + 8, "M", "end")
    f.label(B_X + RO, yb, B_X + 22, yb + 8, "B", "start")
    f.label(e[0] + 2, e[1] - 2, e[0] + 18, e[1] - 12, "M 눈(L 빔 끝)", "start")
    para(f, 470, 80, [
        "M(추)을 위로 당기는 힘 = 줄 P 두 가닥 2T + 2T + 줄 Q 한 가닥 T = 5T. 그래서 손 힘 T 는 추 무게의 5분의 1이에요.",
        "B 는 줄 P(2T)에 들리고 줄 Q 두 가닥(T + T)에 눌려 균형을 이뤄요. 그래서 줄 P 에는 손 힘의 2배가 걸려요.",
        "M 이 1 mm 오르면 줄 P 두 가닥이 1 mm 씩 남아 B 는 2 mm 내려오고, M 눈과 B 사이가 3 mm 줄어 당기는 끝은 2 + 3 = 5 mm 내려와요.",
        "016 은 줄 끝을 M 위 눈에 매어 줄 X 두 가닥과 줄 Y 로 4배, 017 은 줄 Q 가 M 을 바로 들어 한 가닥이 더해진 5배예요.",
        "판화는 줄 Q 가 비스듬해 4.25~4.7배인데, 여기서는 줄 다섯 가닥이 모두 곧게 서도록 도르래 줄 지름을 16 mm 로 골라 곧은 줄의 5배가 돼요.",
        "계산: " + rows["실제 자리로 잰 이동 비(끝 ÷ 추)"][2] + ".",
        "손 힘: " + rows["손 힘(50 g 추)"][2] + ".",
    ], 410)
    out.append(f.save("017-parts.svg", "017 스페인 바턴 (2) 원리 그림"))

    # ── 조립 그림 ──
    f = Fig(900, 1120)
    f.text(20, 32, "017 조립 — 앞에서 본 모습(틀은 뒤라 흐리게). 왼쪽: 처음, 오른쪽: 끝까지 당겼을 때", "h", "start", px=True)
    f.at(130, 590, 2.2)
    _scene(f, Y_M0, "처음: 추가 책상 바로 위")
    for x, s_ in ((A_X, "9번"), (HOOK_X, "6번"), (TIE_X, "3번")):
        hole_tag(f, x, TOP, s_, dy=7.5)
    f.at(560, 590, 2.2)
    _scene(f, y1, "끝: 당기는 끝이 책상 가까이")
    for x, s_ in ((A_X, "9번"), (HOOK_X, "6번"), (TIE_X, "3번")):
        hole_tag(f, x, TOP, s_, dy=7.5)
    y = para(f, 20, 640, [
        "윗 들보 숫자는 15칸 빔 구멍 번호(들보 3번 = 위 틀 윗변 1번)예요. 9번(틀 7번) A, 3번(틀 1번) 붙잡는 축, 6번 걸이 핀(두 빔에만).",
        f"M 은 {Y_M0:.1f} → {y1:.1f} mm 로 {y1 - Y_M0:.1f} mm 오르고 B 는 {yb0 - yb1:.1f} mm 내려와요. 당기는 끝은 {hy0 - hy1:.1f} mm(= {(hy0 - hy1) / (y1 - Y_M0):.2f}배).",
        f"M: L 빔 3×5 두 개 — 모서리 도르래, 짧은 팔 3번 줄 Q 눈, 긴 팔 5번 추. 짧은 팔 2번은 비워 줄 P 가 두 빔 사이로 지나가요. M 걸이는 약 {tilt():.0f}° 기울어 멈춰요.",
        "B: 3칸 빔 두 개 — 1번 윗 눈(줄 P), 3번 도르래. 줄은 눈 축 가운데(두 빔 사이)에 묶어요.",
    ], 520)
    draw_side(f, 610, 690, 2.6, "윗 들보 축(옆에서, 왼쪽이 앞)")
    f.table(20, max(y, 760) + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "도르래 Ø18.4", "3개", pulley_plan()), ("buy", "끈", "90 cm"), ("buy", "50 g 고리 추", "1개")])
    out.append(f.save("017-assembly.svg", "017 스페인 바턴 (2) 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    ys = samples()
    y1 = y_m_max()
    yb0, rp0, rq0, hy0 = state(Y_M0)
    yb1, rp1, rq1, hy1 = state(y1)
    du = y1 - Y_M0
    ma = (hy0 - hy1) / du
    e = 0.05
    ma0 = (state(Y_M0)[3] - state(Y_M0 + e)[3]) / e
    rb = (yb0 - yb1) / du
    pmin, rmin, amin, bmin, wmin = 99.0, 99.0, 99.0, 99.0, 99.0
    sl = 0.0
    for ym in ys:
        yb, rp, rq, hy = state(ym)
        cs = {"A": (A_X, TOP), "M": (M_X, ym), "B": (B_X, yb)}
        nm = list(cs)
        for i in range(3):
            for j in range(i + 1, 3):
                pmin = min(pmin, math.dist(cs[nm[i]], cs[nm[j]]) - 2 * RO)
        axles = {"걸이": (HOOK_X, TOP), "M 눈": eye_q(ym), "M 추": hook_pt(ym), "B 눈": (B_X, yb + EYE_B)}
        for r in (rp, rq):
            for p, q, a, b in r["segs"]:
                qq = (q[0], max(q[1], hy)) if b == "끝" else q
                for n_, c in cs.items():
                    if n_ not in (a, b):
                        rmin = min(rmin, seg_dist(p, qq, c) - RO - ROPE_R)
                for n_, c in axles.items():
                    if n_ not in (a, b):
                        amin = min(amin, seg_dist(p, qq, c) - AX_R - ROPE_R)
                if b != "끝":
                    sl = max(sl, slant((p, q)))
        bmin = min(bmin, m_beam_geom(ym).distance(b_beam_geom(yb)))
        own = {"걸이": "", "M 눈": "M", "M 추": "M", "B 눈": "B"}
        for n_, c in axles.items():
            for k, w in cs.items():
                if own[n_] != k:
                    wmin = min(wmin, math.dist(c, w) - RO - AX_R)
    d_eye_end = _limits(y1)[0]
    m_body, m_m, m_b = m_masses()
    force = hand_force()
    lq = rq0["L"] - math.dist(*rq0["segs"][-1][:2]) + (rq0["segs"][-1][0][1] - hy0)
    stack = sum(w for _, w in STACK)
    on_grid = all(abs((x - BEAM_X0) / STUD - round((x - BEAM_X0) / STUD)) < 1e-9 for x in (A_X, HOOK_X, TIE_X)) and all(0 <= x <= 80 and int(round(x / STUD)) % 2 == 0 for x in (A_X, TIE_X))
    strands = {"걸이 가닥": HOOK_X, "M 오른쪽 = A 왼쪽": M_X + RS, "A 오른쪽 = B 눈": A_X + RS, "줄 Q(M 눈 = B 왼쪽)": M_X + ARM, "끝": B_X + RS}
    grid_ok = abs((M_X - RS) - HOOK_X) < 1e-9 and abs((M_X + RS) - (A_X - RS)) < 1e-9 and abs(M_X + ARM - (B_X - RS)) < 1e-9
    wall = (RO - CM.PUL_DEPTH) - P.AX_LEN / 2
    # 판화(비스듬한 Q) 값과 견줌
    book = (4.25, 4.70)
    return [
        holes_row(),
        overlap_row(),
        ("가닥 수와 힘 비(이상)", True, "M 을 받치는 힘 = 줄 P 2T + 2T + 줄 Q T = 5T → 손 힘 = 추 ÷ 5, 끝은 5배 움직임"),
        ("실제 자리로 잰 이동 비(끝 ÷ 추)", abs(ma - 5) < 0.05 and abs(ma0 - 5) < 0.05, f"처음 근처 {ma0:.3f}, 전체 {ma:.3f}"),
        ("판화의 이득과 견줌", ma > book[1], f"판화(줄 Q 비스듬) {book[0]}~{book[1]}배 ↔ 여기 {ma:.2f}배(곧은 줄의 값 5). 판화보다 {ma / book[1] * 100 - 100:.0f}~{ma / book[0] * 100 - 100:.0f}% 큼"),
        ("B 는 M 의 2배로 반대 방향", abs(rb - 2) < 0.03, f"M 이 {du:.1f} mm 오를 때 B 는 {yb0 - yb1:.1f} mm 내려옴(= {rb:.3f}배)"),
        ("손 힘(50 g 추)", 9 <= force <= 12, f"(추 50 + M {m_m:.1f} − 2 × B {m_b:.1f}) ÷ 5 ≈ {force:.1f} g(무게는 어림, 마찰 빼고)"),
        ("추가 오르내리는 길이", du >= 20, f"M {Y_M0:.1f} → {y1:.1f} mm({du:.1f} mm), 끝 {hy0 - hy1:.0f} mm. 아래는 추가 책상 위 2 mm, 위는 끝이 책상 위 6 mm(그때 M 눈 축 ~ B 테 {d_eye_end:.1f} mm)"),
        ("B 가 처음에 윗 들보·A 와 닿지 않음", Y_B0 <= y_b_max(), f"B 높이 {Y_B0:.1f} ≤ {y_b_max():.1f}(빔 위 끝이 들보 아래 1 mm, 윗 눈 축이 A 테에서 1 mm)"),
        ("줄 가닥이 모두 레고 구멍 줄에 곧게", grid_ok and sl < 0.5, "가닥 x: " + ", ".join(f"{k} {v:.0f}" for k, v in strands.items()) + f" — 가장 기운 가닥 {sl:.2f}°(M 걸이가 기울어 눈이 0.1 mm 안쪽으로)"),
        ("M·B 를 옆으로 끄는 힘", sl < 0.5, f"가닥이 모두 세로라 옆 힘 ≈ 손 힘 × sin {sl:.2f}° = {force * math.sin(math.radians(sl)):.2f} g — 앞에서 보류된 「M·B 가 끌려가 닿음」이 없어짐"),
        ("M 걸이가 기우는 각", 0 < tilt() < 10, f"줄 Q(T)가 16 mm 오른쪽을 들고 추(50 g)가 32 mm 아래에 매달려 {tilt():.1f}° 에서 돌림 힘이 맞음"),
        ("끈 길이", True, f"줄 P {LP0:.0f} mm + 매듭, 줄 Q {lq:.0f} mm + 매듭(손잡이 끝 20 mm 포함)"),
        ("모든 줄·도르래가 한 면(홈에 곧게 들어감)", True, f"A·M·B 홈 가운데와 걸이·눈 축의 묶는 자리가 모두 z {ZR:.0f}, 줄 P 와 Q 가 엇갈리지 않음"),
        ("도르래끼리 겹치지 않음", pmin >= 0.99, f"가장 가까운 테 사이 {pmin:.2f} mm"),
        ("M 걸이 빔과 B 걸이 빔(같은 층)이 닿지 않음", bmin >= 0.99, f"가장 가까운 거리 {bmin:.2f} mm"),
        ("축(걸이·눈·추)이 남의 도르래에 닿지 않음", wmin >= 1.0, f"가장 가까운 거리 {wmin:.2f} mm(처음 자세의 B 윗 눈 축 ~ A 테)"),
        ("줄이 다른 도르래에 닿지 않음", rmin >= 1.0, f"가장 가까운 거리 {rmin:.2f} mm"),
        ("줄이 다른 축(걸이·눈·추 축)에 닿지 않음", amin >= 1.0, f"가장 가까운 거리 {amin:.2f} mm"),
        ("축 자리가 레고 구멍 위", on_grid, f"A x {A_X:.0f}(틀 윗변 7번 = 들보 9번), 붙잡는 축 x {TIE_X:.0f}(틀 1번 = 들보 3번) — 둘 다 앞뒤로 뚫린 홀수 번; 걸이 핀 x {HOOK_X:.0f}(들보 6번, 틀에는 안 꽂음), 높이 {TOP:.0f}; M 눈·추 축은 L 빔 구멍"),
        ("윗 들보 8칸 축에 들어가는 길이", stack <= 64.0, f"{' + '.join(f'{w:g}' for _, w in STACK)} = {stack:.1f} ≤ 64"),
        ("움직도르래 걸이가 두 틀 사이에 들어감", (GAP - 3 * T) / 2 >= 5, f"걸이 두께 {3 * T:.1f}(빔+도르래+빔), 두 틀 사이 {GAP:.0f} → 양쪽 {(GAP - 3 * T) / 2:.1f} mm 틈"),
        ("새 도르래 살 두께", wall >= 2.0, f"홈 바닥 반지름 {RO - CM.PUL_DEPTH:.1f} − 십자 구멍 반 {P.AX_LEN / 2:.2f} = {wall:.2f} mm, 테 두께 {CM.PUL_LIP:.1f} mm"),
    ]
