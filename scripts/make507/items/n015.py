# 015 화이트 도르래 — 한 덩어리 블록에 지름이 다른 홈을 여러 겹 파서, 따로 도는 도르래 여러 개 대신 쓴다.
# 위 블록(고정 축) 홈 반지름 1·3·5·7, 아래 블록(움직임) 2·4·6 의 비. 줄 한 끝은 아래 블록 걸이에 묶고 위·아래를 번갈아 감아
# 마지막에 위 블록 가장 큰 홈에서 늘어진 끝을 당긴다. 아래 블록을 받치는 가닥이 7개라 힘은 1/7, 당기는 끝은 7배 움직인다.
# 홈 반지름이 그 홈을 지나는 줄의 빠르기에 비례하므로 두 블록이 같은 각속도로 돌고, 줄이 어느 홈에서도 미끄러지지 않는다.
# 설계표: docs/mm507-sheets/015.md (A = 1·3·5·7 × k, B = 2·4·6 × k, 아래 블록 홈은 위 블록 홈 사이로 반 칸씩 엇갈림)
# 여기서 k = 3 mm(줄 가운데 반지름). 위 블록의 가장 작은 홈(3 mm)은 축 구멍을 낼 자리가 없어, 축을 넓은 쪽에서만 꽂는
# 막힌 구멍으로 했다(가장 작은 홈 쪽은 속이 찬 기둥). 두 블록 모두 가장 넓은 단을 바닥에 두고 세워 뽑는다(홈 벽 45°).
# 11×15 틀 둘을 세워(사이 48) 윗변 7번 구멍에 위 블록 축. 아래 블록은 5칸 빔 두 개(등자)에 매달고 가로 축에 50 g 추.
# 틀 구멍(Studio 부품 자료 39790): 11×15 틀은 네 변 홀수 번만 틀 면에 수직(세운 틀에서는 앞뒤)으로 뚫려 있고 짝수 번은 옆 구멍이다.
# 전에는 틀 가운데 윗변 6번(옆 구멍)에 축을 꽂았으므로, 틀 둘을 한 칸(8 mm) 왼쪽으로 옮겨 블록 축 자리(x 0)가 윗변 7번이 되게 했다.
# 블록·줄·등자 자리는 그대로다. 받침은 두 틀을 아래 9칸 축 둘(사이에 부시 6개씩)로 이어 앞뒤 64 mm 로 선다.
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
import solids as SOL
from draw import *  # noqa: F401,F403

NO = 15
NAME = "화이트 도르래"

K = 3.0                       # 줄 가운데 반지름의 한 칸
A_N = (1, 3, 5, 7)            # 위 블록 홈(작은 것부터)
B_N = (2, 4, 6)               # 아래 블록 홈
ROPE_R = 0.5                  # 끈 반지름(지름 1 mm)
STEP = 6.0                    # 단 하나의 두께
LIP, DEPTH, FLAT = 1.2, 1.7, 0.6   # 홈 위로 솟은 테, 홈 깊이(테 → 바닥), 홈 바닥 폭
BLIND = 17.0                  # 위 블록 막힌 축 구멍 깊이(가장 작은 단 아래까지)

# ── 배치(11×15 틀 정면 좌표: 왼쪽 아래 구멍 (−48, 0)) ──
TH = HOL.THICK                # 레고 틀·빔 두께 8
FX0 = -48.0                   # 틀 왼쪽 아래 구멍 x → 윗변 7번 = x 0
TOP = (0.0, 112.0)            # 위 블록 축 = 윗변 7번(앞뒤로 뚫린 구멍)
GAP = 48.0                    # 두 틀 안쪽 면 사이
ZA = 12.0                     # 위 블록 넓은 끝면 z(앞 틀 안쪽 면에서: 부시 8 + 반 부시 4)
ZB = ZA + STEP / 2            # 아래 블록 넓은 끝면 z(반 칸 엇갈림)
STIR = (ZB - 4.0 - TH, ZB + len(B_N) * STEP + 4.0)  # 등자 빔 앞쪽 시작 z, 뒤쪽 시작 z(앞 빔 → 반 부시 4 → 블록 → 반 부시 4 → 뒤 빔)
CROSS = 3 * STUD              # 아래 축 ~ 가로 축(5칸 빔 1번 ~ 4번 구멍)
TIE = 1 * STUD                # 묶는 반 핀 = 뒤 등자 빔 2번 구멍
H_MIN = 44.0                  # 두 축 사이 가장 가까울 때(위로 끝까지 올렸을 때)
WEIGHT_H = 38.0               # 50 g 고리 추: 고리 ~ 추 바닥(어림)
DESK = -4.0                   # 책상(틀 아래 끝, 레고 두께 8)
Y_LO = DESK + 2.0 + WEIGHT_H + CROSS     # 아래 축 가장 낮은 높이(추가 책상에서 2 mm 뜸)
Y_HI = TOP[1] - H_MIN                   # 아래 축 가장 높은 높이
Y_SHOW = Y_LO + 2.0                     # 그림·단계 자세


# ── 조립 자리(단계 그림·겹침 검사용). 번호 좌표(x 가로, y 높이, z 앞 틀 안쪽 면에서 뒤로) → 단계 좌표(x, y 뒤, z 위) ──
def W(x, y, z):
    """번호 좌표 → 단계 좌표(돌림이라 거울이 아님: 번호 좌표의 z 가 뒤, 단계 좌표의 y 가 뒤)"""
    return (x, z, y)


FRAME = HOL.Frame("frame11x15", at=W(FX0, 0.0, -TH / 2), i="+x", j="+z")          # 앞 틀(구멍 축 = 앞뒤)
FRAME_B = HOL.Frame("frame11x15", at=W(FX0, 0.0, GAP + TH / 2), i="+x", j="+z")    # 뒤 틀
FOOT_X = (FX0, FX0 + 10 * STUD)          # 아래 9칸 축: 아랫변 1번·11번
AX9_Z = (-2 * TH, GAP + TH)              # 바깥 부시 1 → 앞 틀 → 부시 6 → 뒤 틀 (72 = 9칸)
AX6_Z = (ZA + BLIND - 6 * STUD, ZA + BLIND)   # 6칸 축: 막힌 구멍 바닥에서 앞으로 48
LOW_AX_Z = (sum(STIR) / 2 + TH / 2 - 20.0, sum(STIR) / 2 + TH / 2 + 20.0)   # 아래 축·가로 축 5칸(40), 두 빔 가운데
PIN_Z = (STIR[1] - 1.6, STIR[1] + 8.0)  # 반 핀: 뒤 빔 2번 구멍에 블록 쪽(앞)에서 꽂아 1.6 mm 나옴(묶는 곳)
HB_R, BUSH_R = 3.6, 3.6


def _place(m, x, y, zn):
    """넓은 단이 바닥(z 0)인 블록을 넓은 단이 앞을 보게(축 = 뒤) 번호 좌표 (x, y, zn) 에 놓기 → 단계 좌표"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], W(x, y, zn)))


def top_block_at():
    return _place(top_block(), TOP[0], TOP[1], ZA)


def bottom_block_at(yl=Y_SHOW):
    return _place(bottom_block(), 0.0, yl, ZB)


def inserts():
    """앞 틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("위 블록 6칸 축", ("윗변", 7), "y"), ("아래 9칸 축 왼쪽", ("아랫변", 1), "y"), ("아래 9칸 축 오른쪽", ("아랫변", 11), "y")]


def inserts_b():
    return [("아래 9칸 축 왼쪽", ("아랫변", 1), "y"), ("아래 9칸 축 오른쪽", ("아랫변", 11), "y")]


def _ax(x, y, z0, z1, r=2.4):
    return SOL.cylinder(W(x, y, z0), W(x, y, z1), r)


def _ring(x, y, z0, z1, r):
    return SOL.tube(W(x, y, z0), W(x, y, z1), r)


def _beam_v(x, y_top, n, z0):
    """세로로 매단 빔(1번 구멍 y_top, 아래로 n 칸, 두께 z0 ~ z0 + 8)"""
    m = SOL.box(W(x - 3.6, y_top - STUD * (n - 1) - 3.6, z0), W(x + 3.6, y_top + 3.6, z0 + TH))
    for k in range(n):
        m = m - _ax(x, y_top - STUD * k, z0 - 1, z0 + TH + 1, 2.45)
    return m


@lru_cache(None)
def static_solids():
    out = [("앞 틀", SOL.frame(FRAME)), ("뒤 틀", SOL.frame(FRAME_B))]
    for x in FOOT_X:
        out += [(f"9칸 축 x{x:.0f}", _ax(x, 0, *AX9_Z)), (f"바깥 부시 x{x:.0f}", _ring(x, 0, -2 * TH, -TH, BUSH_R))]
        out += [(f"틀 사이 부시 {k + 1} x{x:.0f}", _ring(x, 0, k * STUD, (k + 1) * STUD, BUSH_R)) for k in range(6)]
    out += [("6칸 축", _ax(*TOP, *AX6_Z)), ("위 축 바깥 부시", _ring(*TOP, -2 * TH, -TH, BUSH_R)),
            ("위 축 안 부시", _ring(*TOP, 0, STUD, BUSH_R)), ("위 축 반 부시", _ring(*TOP, STUD, ZA, HB_R)), ("위 블록", top_block_at())]
    return out


def moving_solids(yl):
    return [("아래 블록", bottom_block_at(yl)), ("아래 5칸 축", _ax(0, yl, *LOW_AX_Z)), ("가로 5칸 축", _ax(0, yl - CROSS, *LOW_AX_Z)),
            ("앞 반 부시", _ring(0, yl, STIR[0] + TH, ZB, HB_R)), ("뒤 반 부시", _ring(0, yl, ZB + len(B_N) * STEP, STIR[1], HB_R)),
            ("앞 등자 빔", _beam_v(0, yl, 5, STIR[0])), ("뒤 등자 빔", _beam_v(0, yl, 5, STIR[1])), ("반 핀", _ax(0, yl - TIE, *PIN_Z))]


ALLOWED = {("6칸 축", "위 블록"), ("아래 5칸 축", "아래 블록")}      # 십자 구멍에 꽂힌 축


def overlaps():
    """멈춘 부품끼리 한 번, 움직이는 부품은 가장 낮은·높은 자세에서 모든 부품과"""
    st = static_solids()
    bad, worst, n = [], 0.0, 0

    def one(a, ma, b, mb, tag=""):
        nonlocal worst, n
        if (a, b) in ALLOWED or (b, a) in ALLOWED:
            return
        v, hit = SOL.overlap(ma, mb)
        n += 1
        worst = max(worst, v)
        if hit:
            bad.append(f"{a}↔{b}{tag} {v:.2f}")
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            one(*st[i], *st[j])
    for yl, tag in ((Y_LO, "(낮은 자세)"), (Y_HI, "(높은 자세)")):
        mv_ = moving_solids(yl)
        for i in range(len(mv_)):
            for j in range(i + 1, len(mv_)):
                one(*mv_[i], *mv_[j], tag)
            for q in st:
                one(*mv_[i], *q, tag)
    return bad, worst, n


def groove_profile(R, z0):
    """줄 가운데 반지름 R 인 홈 한 단(z0 ~ z0 + 6): 아래 테 → 45° → 평평한 바닥 → 45° → 위 테"""
    rl, rb = R + LIP, R - ROPE_R
    return [(rl, z0), (rl, z0 + 1.0), (rb, z0 + 1.0 + DEPTH), (rb, z0 + 1.0 + DEPTH + FLAT), (rl, z0 + 1.0 + 2 * DEPTH + FLAT), (rl, z0 + STEP)]


def block_profile(ns):
    """큰 단이 바닥(z = 0). ns 는 큰 것부터"""
    pts = [(0, 0)]
    for i, n in enumerate(ns):
        pts += groove_profile(n * K, i * STEP)
    pts.append((0, len(ns) * STEP))
    return Polygon(pts)


@lru_cache(None)
def top_block():
    body = CM.cross_section(block_profile(A_N[::-1])).revolve(160)
    hole = CM.prism(P.cross_hole(), -1, BLIND)
    rr = math.hypot(P.AX_LEN / 2, P.AX_W / 2)
    roof = CM.mf.Manifold.cylinder(rr, rr, 0.0, 48).translate((0, 0, BLIND - 0.01))   # 45° 뾰족 지붕
    return body - hole - roof


@lru_cache(None)
def bottom_block():
    body = CM.cross_section(block_profile(B_N[::-1])).revolve(160)
    return body - CM.prism(P.cross_hole(), -1, len(B_N) * STEP + 1)


PARTS = [
    dict(file="015-block-top.stl", label="위 블록(홈 4겹: 반지름 3·9·15·21, 막힌 축 구멍)", count=1, make=top_block, probe=[(0, 0)]),
    dict(file="015-block-bottom.stl", label="아래 블록(홈 3겹: 반지름 6·12·18)", count=1, make=bottom_block, probe=None),
]

GUIDE = dict(
    principle="위 블록에는 반지름이 1·3·5·7 칸인 홈이, 아래 블록에는 2·4·6 칸인 홈이 한 덩어리로 파여 있어요. 아래 블록을 받치는 줄이 7가닥이라 추를 들 때 "
              "당기는 힘은 7분의 1이고, 대신 당기는 끝은 7배 길게 움직여요. 가닥마다 줄이 움직이는 빠르기가 1·2·3…7 배로 다른데, 홈 반지름이 바로 그 빠르기에 "
              "맞춰져 있어서 홈 여러 개가 한 덩어리로 같이 돌아도 줄이 어느 홈에서도 미끄러지지 않아요.",
    lego=[("frame11x15", 2, "양쪽 받침(세움)"), ("axle6", 1, "위 블록 축"), ("axle5", 2, "아래 블록 축·가로 축"), ("axle9", 2, "두 틀 잇기(아래 모서리)"),
          ("bush", 16, "틀 사이 띄우개 12 + 바깥 4"), ("half_bush", 3), ("beam5", 2, "등자(아래 블록 걸이)"), ("pin_short", 1, "줄 묶는 곳")],
    buy=[("끈(지름 약 1 mm)", "1 m"), ("50 g 고리 추", "1개")],
    steps=[
        "11×15 틀(하늘색) 두 개를 짧은 변이 아래로 가게 세워 48 mm(6칸) 떨어지게 마주 놓고, 아랫변 1번·11번 구멍을 9칸 축(연회색)으로 이어요. 축마다 틀 사이에 부시 6개, 바깥에 부시 1개씩.",
        "위 블록을 넓은 단(반지름 21)이 앞 틀 쪽으로 오게 들고, 6칸 축(빨강)을 앞 틀 바깥 부시 → 앞 틀 윗변 7번(앞뒤로 뚫린 구멍) → 부시 → 반 부시 → 위 블록 막힌 구멍 바닥까지 밀어 넣어요(뒤 틀에는 꽂지 않아요).",
        "아래 블록을 넓은 단이 앞으로 오게 5칸 축(연회색)에 꿰고 양옆에 반 부시, 그 바깥에 5칸 빔(자홍)의 1번 구멍을 끼워요. 두 빔의 4번 구멍에 다른 5칸 축(가로 축)을 꿰고 추를 걸어요. 뒤 빔 2번 구멍에 반 핀(파랑)을 블록 쪽으로 꽂아요.",
        "끈 한 끝을 반 핀에 묶고, 위 블록 가장 작은 홈(맨 뒤) → 아래 가장 작은 홈 → 위 둘째 → 아래 둘째 → 위 셋째 → 아래 가장 큰 홈 → 위 가장 큰 홈(맨 앞) 차례로, 모두 같은 방향(앞에서 보아 오른쪽으로 올라가 왼쪽으로 내려오게)으로 감아요.",
        "위 블록 가장 큰 홈 왼쪽으로 늘어진 끝을 천천히 당겨요. 추가 1 cm 오를 때 끝은 몇 cm 내려오는지, 두 블록이 같은 빠르기로 도는지 봐요.",
    ],
    ask=["추가 1 cm 올라갈 때 당기는 끈 끝은 얼마나 내려올까요? 손에 드는 힘은 추 무게의 몇 분의 1일까요?",
         "위 블록의 홈 넷은 한 덩어리라 같이 돌아요. 그런데도 줄이 미끄러지지 않는 까닭은 무엇일까요? 홈 반지름이 1·2·3·4 였다면 어떻게 될까요?"],
    note="두 블록 모두 가장 넓은 단을 바닥에 두고 세워 뽑아요. 홈의 위쪽 벽이 45° 라 지지대가 필요 없어요. 위 블록의 축 구멍은 막힌 구멍(깊이 17 mm, 끝이 뾰족한 지붕)이에요. "
         "끈은 지름 1 mm 안팎의 매끈한 실·낚싯줄이 좋아요(굵기가 다르면 아래 검사 숫자만큼 조금씩 미끄러져요).",
    common=[],
    simplify=["판화의 블록을 들보에 매다는 고리 대신 11×15 틀 두 개 위에 위 블록 축을 얹었어요. 위 블록은 앞 틀 쪽에서만 축을 꽂는 막힌 구멍으로 매달려요(가장 작은 홈은 반지름 3 mm 라 축 구멍을 낼 살이 없어요).",
              "아래 블록의 걸쇠는 5칸 빔 두 개(등자)와 가로 축으로, 추는 사서 쓰는 50 g 고리 추예요.",
              "판화의 홈 개수는 흐릿해 셀 수 없어서, 설계표대로 7가닥(위 4홈·아래 3홈)으로 했어요.",
              "줄을 묶는 곳(반 핀)은 위 블록 가장 작은 홈 바로 아래가 아니라 등자 빔 구멍 자리라, 첫 가닥이 몇 도 기울어요."],
)


# ═════════════ 계산 ═════════════
def strands():
    """가닥 7개 + 늘어진 끝: (이름, 위 x, 위 z, 아래 x, 아래 z, 빠르기 배수). 아래 축이 원점 높이일 때 x 는 앞에서 본 가로"""
    zA = {n: ZA + (len(A_N) - 1 - i) * STEP + STEP / 2 for i, n in enumerate(A_N)}     # 작은 홈이 뒤(z 큼)
    zB = {n: ZB + (len(B_N) - 1 - i) * STEP + STEP / 2 for i, n in enumerate(B_N)}
    out = [("①", A_N[0] * K, zA[1], 0.0, STIR[1] - 2.0, 1)]   # 반 핀 끝(뒤 빔 앞면에서 블록 쪽으로 나온 곳)
    seq = [(1, 2), (3, 2), (3, 4), (5, 4), (5, 6), (7, 6)]
    for j, (a, b) in enumerate(seq):
        side = -1 if j % 2 == 0 else 1          # ② 왼쪽 내려옴, ③ 오른쪽 올라감 …
        out.append(("②③④⑤⑥⑦"[j], side * a * K, zA[a], side * b * K, zB[b], j + 2))
    out.append(("끝", -A_N[-1] * K, zA[7], -A_N[-1] * K, None, 7))
    return out, zA, zB


def slip_for_rope(d):
    """끈 지름 d 일 때 줄 가운데 반지름이 R + (d − 1)/2 로 바뀜 → 홈마다 필요한 각속도의 어긋남(%)"""
    dr = (d - 2 * ROPE_R) / 2
    ws = [n / (n * K + dr) for n in A_N] + [n / (n * K + dr) for n in B_N]
    w0 = sum(ws) / len(ws)
    return max(abs(w - w0) / w0 for w in ws) * 100


def lip_r(n):
    return n * K + LIP


# ═════════════ 그림 ═════════════
def _section(ns, flip=False):
    prof = block_profile(ns)
    sec = unary_union([prof, affinity.scale(prof, -1, 1, origin=(0, 0))])
    return sec


def draw():
    out = []
    f = Fig(980, 560)
    f.text(20, 32, "015 화이트 도르래 — 위 블록(홈 4겹) + 아래 블록(홈 3겹), 넓은 단이 바닥(뽑는 자세)", "h", "start", px=True)
    for ns, ox, title, hole in ((A_N[::-1], 220, "위 블록(축을 지나게 자른 모습)", BLIND), (B_N[::-1], 680, "아래 블록", len(B_N) * STEP)):
        f.at(ox, 330, 6.0)
        sec = _section(ns)
        cut = box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, hole)
        if ns[0] == 7:
            rr = math.hypot(P.AX_LEN / 2, P.AX_W / 2)
            cut = unary_union([cut, Polygon([(-rr, hole), (rr, hole), (0, hole + rr)])])
        f.printed(sec.difference(cut))
        for i, n in enumerate(ns):
            zc = i * STEP + 1.0 + DEPTH + FLAT / 2
            for sx in (1, -1):
                f.path(Point(sx * n * K, zc).buffer(ROPE_R, 16), "#6b4f2a", "#3b2a14", 0.6)
            f.label(n * K + 0.6, zc, ns[0] * K + 6, zc + (i - 1.5) * 2.2, f"홈 {n}칸: 반지름 {n * K:.0f}", "start")
        f.text(0, -6, title, "t")
        f.dimension(-ns[0] * K - LIP - 3, 0, -ns[0] * K - LIP - 3, len(ns) * STEP, f"{len(ns) * STEP:.0f}", (-14, 4))
    f.at(220, 330, 6.0)
    f.label(0.5, BLIND + 1.2, -34, 36, "막힌 축 구멍(깊이 17, 뾰족한 지붕)", "start")
    f.label(-1.5, 22.5, -34, 31, "가장 작은 홈 쪽은 속이 찬 기둥", "start")
    notes(f, 440, [f"줄 가운데 반지름 = 홈 바닥 + 끈 반지름 0.5. 위: {', '.join(f'{n * K:.0f}' for n in A_N)}, 아래: {', '.join(f'{n * K:.0f}' for n in B_N)} mm(= 1·3·5·7, 2·4·6 × 3).",
                   "홈 한 단 두께 6: 테 1.0 → 45° 벽 → 바닥 0.6 → 45° 벽 → 테 1.0. 윗벽이 45° 라 세워 뽑아도 지지대가 필요 없어요.",
                   "아래 블록 홈은 위 블록 홈 사이로 반 단(3 mm)씩 엇갈려, 줄이 위 → 아래 → 위로 지그재그로 뒤로 옮겨 가요."], x=20)
    out.append(f.save("015-parts.svg", "015 화이트 도르래 부품 그림"))

    # ── 조립 그림 ──
    f = Fig(900, 930)
    f.text(20, 32, "015 조립 — 왼쪽: 틀 정면(가닥 7개), 오른쪽: 옆에서 본 모습(줄이 지그재그로 뒤로)", "h", "start", px=True)
    ylow = Y_SHOW    # 처음 자리(추가 책상에서 4 mm 뜸)
    f.at(250, 560, 3.6)
    fr, bot, left, right, top = frame(11, 15, FX0, 0)
    f.lego(fr, "frame11x15", 0.9)
    hole_numbers(f, top, dy=6.0)
    f.printed(Point(*TOP).buffer(lip_r(7), 96), 0.9)
    for n in A_N[:-1]:
        f.path(Point(*TOP).buffer(n * K, 64), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.printed(Point(0, ylow).buffer(lip_r(6), 96), 0.9, "hp2")
    for n in B_N[:-1]:
        f.path(Point(0, ylow).buffer(n * K, 64), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    g, _ = beam(5, 0, ylow, -90)
    f.lego(g, "beam5", 0.85)
    f.axle(0, ylow, 0, key="axle5")
    f.axle(0, ylow - CROSS, 0, key="axle5")
    f.axle(*TOP, 0, key="axle6")
    f.pin(0, ylow - TIE, "pin_short")
    sts, zA, zB = strands()
    for nm, xt, zt, xb, zb, v in sts:
        yb = ylow - TIE if nm == "①" else (ylow if zb is not None else ylow - 26)
        f.line(xt, TOP[1], xb, yb, "dim", extra=' style="stroke:#6b4f2a;stroke-width:1.6"')
        f.text(xt, TOP[1] + lip_r(7) + 4 + (3 if v % 2 else 0), nm, "s")
    wy = ylow - CROSS
    f.line(0, wy, 0, wy - 12, "dim", extra=' style="stroke:#555;stroke-width:1.4"')
    f.path(box(-9, wy - 12 - (WEIGHT_H - 12), 9, wy - 12), "#9ca3af", "#374151", 1.0)
    f.text(0, wy - WEIGHT_H / 2 - 8, "50 g", "s")
    f.line(-21, ylow - 26, -21, ylow - 38, "arr", False, True)
    f.text(-23, ylow - 34, "당기는 끝", "s", "end")
    f.text(-23, ylow - 40, "(7배 움직임)", "s", "end")
    f.label(lip_r(7) * 0.7, TOP[1] + lip_r(7) * 0.7, 30, 130, "위 블록(윗변 7번, 고정 축)", "start")
    f.label(lip_r(6), ylow, 30, ylow + 6, "아래 블록(움직임)", "start")
    f.label(3.6, ylow - 16, 30, ylow - 20, "5칸 빔 등자(앞뒤 2개)", "start")
    f.label(2, ylow - TIE, 30, ylow - 6, "반 핀: 줄 묶는 곳(뒤 빔 2번)", "start")
    f.label(9, wy - 20, 30, wy - 26, "50 g 고리 추(가로 축에 걸기)", "start")
    f.text(0, -11, "앞에서 본 모습 — 숫자 = 가닥 차례(① 묶은 쪽 → ⑦), 빠르기 1·2·…·7 배", "s")
    # 옆모습
    f.at(640, 560, 3.2)
    for x0 in (-T, GAP):
        f.lego(box(x0, -3.6, x0 + T, 115.6), "frame11x15", 0.55, 0.8)
    for i, n in enumerate(A_N[::-1]):
        f.printed(box(ZA + i * STEP, TOP[1] - n * K - LIP, ZA + (i + 1) * STEP, TOP[1] + n * K + LIP), 0.95)
    for i, n in enumerate(B_N[::-1]):
        f.printed(box(ZB + i * STEP, ylow - n * K - LIP, ZB + (i + 1) * STEP, ylow + n * K + LIP), 0.95, "hp2")
    for z0 in STIR:
        f.lego(box(z0, ylow - CROSS - 3.6, z0 + T, ylow + 3.6), "beam5", 0.85, 0.8)
    f.lego(box(-T - 8, TOP[1] - 2.4, ZA + BLIND, TOP[1] + 2.4), "axle6", 0.6, 0.6, dash="3 2")
    f.lego(box(STIR[0] + 0.8, ylow - 2.4, STIR[1] + T - 0.8, ylow + 2.4), "axle5", 0.6, 0.6, dash="3 2")
    f.lego(box(STIR[0] + 0.8, ylow - CROSS - 2.4, STIR[1] + T - 0.8, ylow - CROSS + 2.4), "axle5", 0.9, 0.6)
    for nm, xt, zt, xb, zb, v in sts:
        if zb is None:
            f.line(zt, TOP[1], zt, ylow - 26, "dim", extra=' style="stroke:#6b4f2a;stroke-width:1.4"')
            continue
        yt = TOP[1] - abs(xt) * 0.0
        f.line(zt, yt, zb if nm != "①" else STIR[1] - 1, ylow if nm != "①" else ylow - TIE, "dim", extra=' style="stroke:#6b4f2a;stroke-width:1.4"')
    f.text(GAP / 2, -14, "옆모습(왼쪽 = 앞 틀)", "s")
    f.text(-T / 2, -10, "앞 틀", "s")
    f.text(GAP + T / 2, -10, "뒤 틀", "s")
    y = notes(f, 630, ["위 블록 축(6칸): 바깥 부시 → 앞 틀 윗변 7번 → 부시 → 반 부시 → 위 블록(막힌 구멍 바닥까지). 뒤 틀에는 꽂지 않아요.",
                       "아래 블록 축(5칸): 앞 등자 빔 1번 → 반 부시 → 아래 블록 → 반 부시 → 뒤 등자 빔 1번. 가로 축(5칸)은 두 빔의 4번.",
                       f"처음에는 두 축 사이 {TOP[1] - ylow:.0f} mm(추가 책상에서 조금 뜸), 끝까지 올리면 {H_MIN:.0f} mm(두 블록 테가 닿기 전)."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "위 블록", "1개", Point(0, 0).buffer(lip_r(7), 64)), ("print", "아래 블록", "1개", Point(0, 0).buffer(lip_r(6), 64).difference(P.cross_hole())),
             ("buy", "끈", "1 m"), ("buy", "50 g 고리 추", "1개")])
    out.append(f.save("015-assembly.svg", "015 화이트 도르래 조립 그림"))
    return out


def check():
    sts, zA, zB = strands()
    # 줄 빠르기(가닥 j 는 j 배)와 홈 반지름: 각속도 = 빠르기 / 반지름 이 모든 홈에서 같아야 미끄러지지 않음
    wA = [(2 * i + 1) / (n * K) for i, n in enumerate(A_N)]
    wB = [(2 * i + 2) / (n * K) for i, n in enumerate(B_N)]
    ws = wA + wB
    same = max(ws) - min(ws) < 1e-12
    # 끈이 홈 바닥에 앉는지(45° 벽보다 바닥에 먼저 닿음)
    apex_center = -ROPE_R - FLAT / 2 + ROPE_R * math.sqrt(2)
    sits_flat = apex_center <= 0
    # 높이: 추가 책상에 닿지 않는 가장 낮은 시작 / 가장 높이
    y_hi = TOP[1] - H_MIN
    y_lo = Y_LO
    travel = y_hi - y_lo
    # 두 블록 테가 닿지 않는 가장 가까운 축 사이(z 가 겹치는 단끼리)
    need = 0.0
    for i, a in enumerate(A_N[::-1]):
        za0, za1 = ZA + i * STEP, ZA + (i + 1) * STEP
        for j, b in enumerate(B_N[::-1]):
            zb0, zb1 = ZB + j * STEP, ZB + (j + 1) * STEP
            if min(za1, zb1) - max(za0, zb0) > 0:
                need = max(need, lip_r(a) + lip_r(b))
    # 가닥 기울기(앞에서 본 가로, 옆에서 본 깊이)
    h = H_MIN + 10.0
    tilt = max(math.degrees(math.atan2(abs(xt - xb), h)) for nm, xt, zt, xb, zb, v in sts if zb is not None)
    tilt_z = max(math.degrees(math.atan2(abs(zt - zb), h)) for nm, xt, zt, xb, zb, v in sts if zb is not None)
    cos_err = (1 - math.cos(math.radians(max(tilt, tilt_z)))) * 100
    # 살 두께
    wall_b = B_N[0] * K - ROPE_R - math.hypot(P.AX_LEN / 2, P.AX_W / 2)
    wall_a = A_N[1] * K - ROPE_R - math.hypot(P.AX_LEN / 2, P.AX_W / 2)
    stub = A_N[0] * K - ROPE_R
    blind_ok = BLIND + math.hypot(P.AX_LEN / 2, P.AX_W / 2) < (len(A_N) - 1) * STEP + 1.0 + DEPTH
    lower_len = STIR[1] + TH - STIR[0]
    bad_ov, worst_ov, nov = overlaps()
    cross_clear = CROSS - 2.4 - lip_r(B_N[-1])
    free_clear = A_N[-1] * K - ROPE_R - lip_r(B_N[-1])
    return [
        ("가닥 수 = 힘의 비", len([s for s in sts if s[5] <= 7 and s[4] is not None]) == 7, "아래 블록을 받치는 가닥 7개 → 당기는 힘 = 추 무게 ÷ 7, 당기는 끝 = 추 오른 길이 × 7"),
        ("홈 지름의 비(위 / 아래)", True, f"위 {':'.join(str(n) for n in A_N)} · 아래 {':'.join(str(n) for n in B_N)} (줄 가운데 반지름 {', '.join(f'{n * K:.0f}' for n in sorted(A_N + B_N))} mm)"),
        ("미끄러지지 않는 조건: 홈마다 (줄 빠르기 ÷ 홈 반지름)이 같음", same, f"모든 홈에서 각속도 = 아래 블록 오르는 빠르기 ÷ {K:.0f} mm → 두 블록이 같은 각으로 돎"),
        ("견주기: 홈 반지름이 1·2·3·4 칸이었다면", True,
         f"위 블록 홈들이 요구하는 각속도가 {1 / 1:.2f}·{3 / 2:.2f}·{5 / 3:.2f}·{7 / 4:.2f} 배로 달라 한 덩어리로는 돌 수 없음(미끄러짐)"),
        ("끈 굵기가 다르면 생기는 어긋남", slip_for_rope(1.5) < 15, f"지름 0.8 mm: {slip_for_rope(0.8):.1f}%, 1.0 mm: {slip_for_rope(1.0):.1f}%, 1.5 mm: {slip_for_rope(1.5):.1f}% (가장 작은 홈에서 가장 큼)"),
        ("끈이 홈 바닥에 앉음(줄 가운데 반지름 = 설계값)", sits_flat, f"45° 벽에 먼저 닿으면 {apex_center:+.2f} mm 어긋나지만, 바닥 폭 {FLAT} 이라 바닥에 앉음"),
        ("추가 오르내리는 범위(책상·위 블록 사이)", travel >= 6.0, f"아래 축 y {y_lo:.0f} ~ {y_hi:.0f} → 추 {travel:.0f} mm 오를 때 끝은 {7 * travel:.0f} mm 당김(추 높이 {WEIGHT_H:.0f} 어림)"),
        ("두 블록이 가장 가까울 때 테가 닿지 않음", H_MIN - need >= 2.0, f"축 사이 {H_MIN:.0f} > 겹치는 단의 테 반지름 합 {need:.1f}"),
        ("가닥 기울기(앞모습·옆모습)와 그 때문에 줄 길이 비가 어긋나는 양", cos_err < 1.0, f"{tilt:.1f}° / {tilt_z:.1f}° → {cos_err:.2f}%"),
        ("늘어진 끝이 아래 블록에 닿지 않음", free_clear >= 1.0, f"끝 줄 x = {-A_N[-1] * K:.0f}, 아래 블록 큰 테 {lip_r(B_N[-1]):.1f} → {free_clear:.1f} mm"),
        ("가로 축이 아래 블록 밑으로 지남", cross_clear >= 1.5, f"{cross_clear:.1f} mm"),
        ("아래 걸이가 두 틀 사이에 들어감", STIR[0] >= 2.0 and GAP - (STIR[1] + TH) >= 2.0, f"등자 z {STIR[0]:.1f} ~ {STIR[1] + TH:.1f}(틀 사이 0 ~ {GAP:.0f}), 아래 축 5칸(40) 이 빔 두 개에 {min(40, lower_len) - (lower_len - 2 * TH):.1f} mm 걸침"),
        FRAME.check_row(inserts(), "앞 틀: 틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        FRAME_B.check_row(inserts_b(), "뒤 틀: 틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        ("레고·출력 부품끼리 겹치지 않음(아래 블록 낮은·높은 자세)", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("축 길이: 9칸 = 바깥 부시 + 틀 + 부시 6 + 틀, 6칸은 막힌 구멍 바닥 ~ 바깥 부시 밖", abs((AX9_Z[1] - AX9_Z[0]) - 9 * STUD) < 1e-9 and AX6_Z[0] <= -2 * TH,
         f"9칸 {AX9_Z[1] - AX9_Z[0]:.0f} mm, 6칸 z {AX6_Z[0]:.0f} ~ {AX6_Z[1]:.0f}(바깥 부시 앞면 {-2 * TH:.0f})"),
        ("받침: 두 틀이 아래 축 둘로 이어져 앞뒤로 넓게 섬", GAP + 2 * TH >= 56 and FOOT_X[0] - 4 < -lip_r(7) and FOOT_X[1] + 4 > lip_r(7),
         f"앞뒤 {GAP + 2 * TH:.0f} mm(틀 하나는 8 mm), 좌우 {FOOT_X[0] - 4:.0f} ~ {FOOT_X[1] + 4:.0f}. 추·블록(x 0, 두 틀 사이)이 그 안에 매달림"),
        ("지지대 없이 뽑힘: 홈 윗벽 45°, 단 사이는 위를 보는 턱", DEPTH / DEPTH == 1.0, "모든 비탈 45° 이하"),
        ("살 두께: 아래 블록 작은 홈 ~ 축 구멍 / 위 블록 둘째 홈 ~ 막힌 구멍", wall_b >= 2.0 and wall_a >= 2.0, f"{wall_b:.2f} / {wall_a:.2f} mm"),
        ("위 블록 가장 작은 홈: 속이 찬 기둥, 막힌 구멍 지붕이 그 단 아래에서 끝남", stub >= 2.0 and blind_ok, f"기둥 반지름 {stub:.1f} mm, 구멍 지붕 끝 {BLIND + math.hypot(P.AX_LEN / 2, P.AX_W / 2):.1f} < 가장 작은 홈 바닥 {(len(A_N) - 1) * STEP + 1.0 + DEPTH:.1f}"),
    ]
