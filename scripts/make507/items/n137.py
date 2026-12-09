# 137 팽창 편심(프랑스식) — 크랭크 축에 박힌 편심 원판이 돌면, 갈라진 팔 끝의 두 롤러(축 위·아래)가 편심 테를 위아래에서 물고
# 있어 팔이 오른쪽 돌쩌귀를 중심으로 흔들리고, 팔 아래 끝에 매단 밸브 막대가 오르내린다.
# 설계표: docs/mm507-sheets/137.md (물결 윤곽은 손그림의 편심 원판으로 읽음, 위 롤러는 맞닿고 아래 롤러는 작은 틈으로 미끄러짐)
# 받침(2026-12-10 다시 설계): 전에는 11칸 빔 하나뿐이라 혼자 서지 못했다. 이제 7×11 틀을 세로로 세워 뒤판으로 쓰고(발: 아랫변 2번·6번 —
#   위아래로 뚫린 옆 구멍 — 에 핀을 아래로 꽂아 7칸 빔 둘을 앞뒤로 눕힘), 11칸 빔을 틀 윗변 위에 겹쳐 빔 3번·9번 = 윗변 1번·7번
#   (앞뒤로 뚫린 구멍)에 핀으로 단다. 크랭크 축(빔 1번)·돌쩌귀(빔 11번)는 틀 밖 양옆이라 빔 뒤가 비어 있다.
# 좌표(입체): x 오른쪽, y 뒤(앞 = −y), z 위, 크랭크 축 = (0, ·, 0). 층(y): 틀 [0, 8] → 11칸 빔 [−8, 0] → 편심 원판·롤러 [−15.8, −8]
#   → 갈라진 팔·부시 [−23.6, −15.8] → 12이 기어 손잡이·밸브 막대 [−31.8, −23.8]. 틀 밑면 z −84, 책상 z −92.
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403

NO = 137
NAME = "팽창 편심(프랑스식)"

R = 20.0                  # 편심 원판 반지름
E = 4.0                   # 편심(원판 중심 ~ 축)
RR = 6.0                  # 롤러 반지름
CLR = 0.2                 # 두 롤러 사이를 원판 지름 + 롤러보다 넓힌 틈
S = 2 * (R + RR) + CLR    # 두 롤러 중심 사이 52.2
PX = 10 * STUD            # 돌쩌귀 x = 80 (11칸 빔 1번 ↔ 11번)
BAND_W = 4.0              # C 띠 반폭
ARM_W = 5.0               # 곧은 팔 반폭
BOSS_R = 4.6              # 롤러 핀 둘레
EYE_R = 6.0               # 돌쩌귀 눈 반지름
BUSH_R = 3.75


def ecc_plan():
    return Point(E, 0).buffer(R, 180).difference(P.cross_hole()).difference(P.round_hole(E + 10.0, 0, 3.0))


@lru_cache(None)
def arm_body():
    rb = S / 2
    band = Point(0, 0).buffer(rb + BAND_W, 180).difference(Point(0, 0).buffer(rb - BAND_W, 180)).intersection(box(0, -rb - 10, rb + 10, rb + 10))
    arm = box(rb, -ARM_W, PX, ARM_W)
    bosses = [Point(0, rb).buffer(BOSS_R, 48), Point(0, -rb).buffer(BOSS_R, 48), Point(PX, 0).buffer(EYE_R, 48)]
    return unary_union([band, arm] + bosses)


def arm_plan():
    rb = S / 2
    return arm_body().difference(unary_union([P.round_hole(0, rb), P.round_hole(0, -rb), P.round_hole(PX, 0)]))


def roller_plan():
    return Point(0, 0).buffer(RR, 96).difference(P.round_hole())


PARTS = [
    dict(file="137-eccentric.stl", label="편심 원판", count=1, make=lambda: CM.layers([(ecc_plan(), 0, T)]), probe=None),
    dict(file="137-fork-arm.stl", label="갈라진 팔", count=1, make=lambda: CM.layers([(arm_plan(), 0, T)]), probe=[(0, S / 2), (0, -S / 2), (PX, 0)]),
    dict(file="137-roller.stl", label="롤러(지름 12)", count=2, make=lambda: CM.layers([(roller_plan(), 0, T)]), probe=[(0, 0)]),
]

GUIDE = dict(
    principle="편심 원판은 가운데가 아닌 곳에 축 구멍이 있어서, 돌면 원판이 위아래·좌우로 흔들려요. 갈라진 팔 끝의 두 롤러가 원판을 위아래에서 물고 있어서, 팔이 오른쪽 돌쩌귀를 중심으로 흔들리고 팔 아래 끝에 매단 밸브 막대가 오르내려요.",
    lego=[("frame7x11", 1, "뒤판(세움)"), ("beam11", 1, "받침"), ("beam7", 3, "밸브 막대 1, 발 2"), ("pin", 4, "빔 2, 발 2"), ("pin_free", 1), ("pin3_free", 2),
          ("axle4", 1), ("bush", 1), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 세로로 세우고, 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂아 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 발로 써요. "
        "11칸 빔(자홍)을 틀 윗변 앞에 가로로 겹쳐 대고, 빔 3번·9번 구멍과 윗변 1번·7번 구멍(앞뒤로 뚫린 구멍)을 핀(검정)으로 이어요. 빔 1번 구멍이 크랭크 축, 11번 구멍이 팔의 돌쩌귀 자리예요(10칸 = 80 mm).",
        "4칸 축(검정)을 1번 구멍에 뒤에서 꽂고 편심 원판을 끼워요. 3칸 마찰 없는 핀(황갈색)을 11번 구멍에 뒤에서 꽂아 앞으로 두 칸 나오게 해요.",
        "롤러 두 개를 갈라진 팔의 위·아래 끝 구멍 뒤에 대고, 위 롤러는 마찰 없는 핀(연회색)으로, 아래 롤러는 3칸 마찰 없는 핀으로 팔과 함께 꿰어요(아래 핀은 팔 앞으로 한 칸 나와요).",
        "팔의 오른쪽 눈 구멍을 11번 구멍의 핀에 끼우면서, 두 롤러가 편심 원판을 위·아래에서 물게 해요. 크랭크 축에 부시와 12이 기어(검정) 손잡이를 끼워요.",
        "7칸 빔(하늘색)의 1번 구멍을 아래 롤러 핀의 앞 끝에 끼워 밸브 막대로 매달아요. 손잡이를 돌리며 팔이 흔들리고 밸브 막대가 오르내리는 것을 봐요.",
    ],
    ask=["손잡이를 한 바퀴 돌리는 동안 밸브 막대는 몇 번 오르내리나요? 오르내리는 폭은 편심(4 mm)과 어떤 관계일까요?",
         "위 롤러는 원판에 늘 닿아 있는데, 아래 롤러는 가끔 조금 떨어져요. 왜 두 롤러가 동시에 꼭 닿을 수 없을까요?"],
    note="편심 원판·갈라진 팔·롤러 2개 모두 넓은 면을 바닥에 눕혀 지지대 없이 뽑아요. 편심 원판의 작은 구멍은 도는 것을 보기 위한 표시예요.",
    common=[],
    simplify=["책의 기관 몸체 대신 세운 7×11 틀(발 둘)과 그 윗변에 단 11칸 빔이 크랭크 축과 돌쩌귀를 받쳐요.",
              "증기 기관은 없고 움직임만 보여요. 「팽창」은 증기를 일찍 끊어 팽창시키는 밸브 쓰임을 말하는데, 이 모형은 편심이 팔을 흔들어 밸브 막대를 움직이는 부분만 만들었어요.",
              "판화의 물결진 테는 손으로 그린 편심 원판으로 읽었어요(설계표와 같음). 두 롤러가 동시에 꼭 닿을 수는 없어서, 위 롤러가 닿고 아래 롤러는 0.2~0.8 mm 틈으로 따라가요.",
              "행정이 잘 보이게 편심을 판화보다 조금 크게(4 mm, 밸브 막대 8 mm 오르내림) 했어요. 밸브 막대는 아래 끝을 잡지 않고 매달기만 했어요."],
)


def _rotp(p, a):
    a = math.radians(a)
    x, y = p[0] - PX, p[1]
    return (PX + x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a))


def pose(phi):
    """편심 각 φ(도, 반시계) → (팔 각 ψ, 위 롤러 중심, 아래 롤러 중심, 편심 중심). 팔은 제 무게로 내려와 위 롤러가 원판에 얹힌다"""
    ec = (E * math.cos(math.radians(phi)), E * math.sin(math.radians(phi)))
    t0, b0 = (0.0, S / 2), (0.0, -S / 2)
    lo, hi = -15.0, 15.0
    for _ in range(60):
        m = (lo + hi) / 2
        if math.dist(_rotp(t0, m), ec) - (R + RR) > 0:
            lo = m
        else:
            hi = m
    return lo, _rotp(t0, lo), _rotp(b0, lo), ec


# ── 입체 자리(단계 그림·겹침 검사용) ──
FRAME = HOL.Frame("frame7x11", at=(2 * STUD, 4.0, -10 * STUD), i="+x", j="+z")   # 세운 7×11 틀(y 0~8), 윗변 1번 = (16, 4, 0)
BEAM_PINS = (3, 9)                  # 11칸 빔 3번·9번 = 윗변 1번·7번
FR_BOT = -10 * STUD - 4.0           # 틀 밑면 z −84
FOOT_N = (2, 6)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)   # x 24, 56
FOOT_YC = 4.0
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)
FOOT_Z = FR_BOT - 4.0
DESK = FR_BOT - STUD                # z −92
Y_BEAM = (-STUD, 0.0)
Y_DISC = (-STUD - T, -STUD)         # 편심 원판·롤러 [−15.8, −8]
Y_ARM = (Y_DISC[0] - T, Y_DISC[0])  # 갈라진 팔 [−23.6, −15.8]
Y_BUSH = (Y_DISC[0] - STUD, Y_DISC[0])   # 부시 [−23.8, −15.8]
Y_FRONT = (Y_BUSH[0] - STUD, Y_BUSH[0])  # 12이 기어·밸브 막대 [−31.8, −23.8]
AX4_Y = (0.0, -4 * STUD)            # 4칸 축: 빔 뒷면 ~ 기어 앞(0.2 나옴)
PIV_Y = (0.0, -3 * STUD)            # 돌쩌귀 3칸 핀: 빔 뒷면 ~ 팔 앞(0.4 나옴)
TOP_PIN_Y = (-STUD, -3 * STUD)      # 위 롤러 핀(2칸): 롤러 + 팔
BOT_PIN_Y = (-STUD, -4 * STUD)      # 아래 롤러 핀(3칸): 롤러 + 팔 + 밸브 막대
ROD_Y = sum(Y_FRONT) / 2


def _front(m, y0):
    """평면(xy)·두께(z 0~)로 만든 입체 → 앞에서 본 자리(제 y → z, 두께가 앞 −y 로), 뒷면 y0"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, y0, 0.0)))


def ecc_at(phi):
    return _front(CM.layers([(ecc_plan(), 0, T)]).rotate((0, 0, phi)), Y_DISC[1])


def roller_at(c):
    return _front(CM.layers([(roller_plan(), 0, T)]).translate((c[0], c[1], 0)), Y_DISC[1])


def arm3d_at(psi):
    return _front(CM.layers([(arm_plan(), 0, T)]).translate((-PX, 0, 0)).rotate((0, 0, psi)).translate((PX, 0, 0)), Y_ARM[1])


def inserts():
    return [(f"11칸 빔 {n}번 핀", (STUD * (n - 1), 4.0, 0.0), "y") for n in BEAM_PINS] + \
           [("발 핀 왼쪽", ("아랫변", FOOT_N[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_N[1]), "z")]


def _ycyl(x, z, y0, y1, r, r_in=0.0):
    return SO.tube((x, y0, z), (x, y1, z), r, r_in) if r_in else SO.cylinder((x, y0, z), (x, y1, z), r)


@lru_cache(None)
def static_solids():
    bm = SO.box((-3.6, Y_BEAM[0], -3.6), (PX + 3.6, Y_BEAM[1], 3.6))
    for k in range(11):
        bm = bm - _ycyl(STUD * k, 0, Y_BEAM[0] - 1, Y_BEAM[1] + 1, 2.45)
    out = [("틀", SO.frame(FRAME)), ("11칸 빔", bm)]
    out += [(f"빔 {n}번 핀", _ycyl(STUD * (n - 1), 0, STUD, -STUD, 2.4)) for n in BEAM_PINS]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SO.cylinder((x, FOOT_YC, FR_BOT - STUD), (x, FOOT_YC, FR_BOT + STUD), 2.4)))
        fb = SO.box((x - 3.6, FOOT_Y[0] - 3.6, DESK), (x + 3.6, FOOT_Y[1] + 3.6, FR_BOT))
        for k in range(7):
            fb = fb - SO.cylinder((x, FOOT_Y[0] + STUD * k, DESK - 1), (x, FOOT_Y[0] + STUD * k, FR_BOT + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", fb))
    out += [("4칸 축", _ycyl(0, 0, *AX4_Y, 2.4)), ("부시", _ycyl(0, 0, *Y_BUSH, 3.6, 2.45)),
            ("12이 기어", _ycyl(0, 0, *Y_FRONT, 6.8, 2.45)), ("돌쩌귀 3칸 핀", _ycyl(PX, 0, *PIV_Y, 2.4))]
    return out


ALLOWED = {("4칸 축", "편심 원판")}


def overlaps(phis=(0, 90, 180, 270)):
    st = static_solids()
    bad, worst, n = [], 0.0, 0

    def one(a, ma, b, mb, tag=""):
        nonlocal worst, n
        if (a, b) in ALLOWED or (b, a) in ALLOWED:
            return
        v, hit = SO.overlap(ma, mb)
        n += 1
        worst = max(worst, v)
        if hit:
            bad.append(f"{a}↔{b}{tag} {v:.2f}")
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            one(*st[i], *st[j])
    for phi in phis:
        psi, tc, bc, ec = pose(phi)
        rod = SO.box((bc[0] - 3.6, Y_FRONT[0], bc[1] - 6 * STUD - 3.6), (bc[0] + 3.6, Y_FRONT[1], bc[1] + 3.6))
        for k in range(7):
            rod = rod - _ycyl(bc[0], bc[1] - STUD * k, Y_FRONT[0] - 1, Y_FRONT[1] + 1, 2.45)
        mv_ = [("편심 원판", ecc_at(phi)), ("위 롤러", roller_at(tc)), ("아래 롤러", roller_at(bc)), ("갈라진 팔", arm3d_at(psi)),
               ("위 롤러 핀", _ycyl(tc[0], tc[1], *TOP_PIN_Y, 2.4)), ("아래 롤러 핀", _ycyl(bc[0], bc[1], *BOT_PIN_Y, 2.4)), ("밸브 막대", rod)]
        for i in range(len(mv_)):
            for j in range(i + 1, len(mv_)):
                one(*mv_[i], *mv_[j], f"({phi}°)")
            for q in st:
                one(*mv_[i], *q, f"({phi}°)")
    return bad, worst, n


def _scene(f, phi, title):
    psi, tc, bc, ec = pose(phi)
    fr, _, _, _, _ = frame(7, 11, 2 * STUD, -10 * STUD)
    f.lego(fr, "frame7x11", 0.3, 0.9, dash="4 2")
    g, pts = beam(11, 0, 0)
    f.lego(g, "beam11", 0.45, 0.9, dash="4 2")
    hole_numbers(f, pts, dy=-6.5, every=5)
    f.printed(rot(ecc_plan(), phi), 0.95)
    for c in (tc, bc):
        f.printed(mv(roller_plan(), *c), 1.0, "hp2")
    f.printed(rot(arm_plan(), psi, PX, 0), 0.75)
    f.pin(tc[0], tc[1], "pin_free")
    f.pin(PX, 0, "pin3_free")
    gr, _ = beam(7, bc[0], bc[1], -90)
    f.lego(gr, "beam7", 0.95)
    f.pin(bc[0], bc[1], "pin3_free")
    f.lego(Point(0, 0).buffer(BUSH_R, 32), "bush", 1.0, 0.8)
    f.axle(0, 0, phi, key="axle4")
    f.arc_arrow(0, 0, 11, 200, 280)
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 93, title, "t", px=True)
    return psi, bc


def draw():
    out = []
    f = Fig(820, 470)
    f.text(20, 32, "137 편심 원판 · 갈라진 팔 · 롤러 2개(두께 모두 7.8)", "h", "start", px=True)
    f.at(110, 210, 3.6)
    f.printed(ecc_plan())
    cross_mark(f, 0, 0)
    f.path(Point(E, 0).buffer(0.8, 16), C["dim"], C["dim"], 0.5)
    f.dimension(0, -R - 3, E, -R - 3, f"편심 {E:.0f}", (0, 16))
    f.label(E + R, 0, 30, 30, f"원판 반지름 {R:.0f}", "start")
    f.label(E + 10, 1.5, 22, 18, "표시 구멍", "start")
    f.at(330, 220, 2.9)
    f.printed(arm_plan())
    for c in ((0, S / 2), (0, -S / 2), (PX, 0)):
        round_mark(f, *c)
    f.dimension(-8, -S / 2, -8, S / 2, f"{S:.1f}", (-22, 4))
    f.dimension(0, -S / 2 - 10, PX, -S / 2 - 10, f"돌쩌귀까지 {PX:.0f}", (0, 16))
    f.label(PX, -EYE_R, PX, -24, "돌쩌귀 눈", "middle")
    f.label(S / 2 + BAND_W, 8, 52, 30, "C 띠(축을 비켜 감)", "start")
    f.at(740, 200, 4.0)
    f.printed(roller_plan())
    round_mark(f, 0, 0)
    f.text(0, -RR - 4, "롤러 지름 12", "s")
    f.text(0, -RR - 7.5, "같은 것 2개", "s")
    notes(f, 380, [f"두 롤러 중심 사이 {S:.1f} = 원판 지름 {2 * R:.0f} + 롤러 지름 {2 * RR:.0f} + 틈 {CLR}. 위 롤러가 원판에 얹히고(팔의 무게), 아래 롤러는 작은 틈으로 따라간다.",
                   "C 띠는 크랭크 축을 비켜 오른쪽으로 돌아가므로, 축 앞에 부시와 손잡이를 달 수 있다.",
                   "뽑기: 세 가지 모두 그대로 눕혀서. 지지대 없음."], x=20)
    out.append(f.save("137-parts.svg", "137 팽창 편심 부품 그림"))

    f = Fig(840, 720)
    f.text(20, 32, "137 조립 — 앞에서 본 모습(받침 빔·세운 7×11 틀은 뒤에 있어 흐리게)", "h", "start", px=True)
    f.at(100, 200, 3.0)
    psi1, b1 = _scene(f, 90.0, "원판이 위로: 밸브 막대가 가장 높음")
    f.label(0, S / 2 + RR, -20, S / 2 + 18, "위 롤러(맞닿음)", "start")
    f.label(30, 4, 40, 34, "갈라진 팔", "start")
    f.label(PX, -3.6, PX + 2, -46, "11칸 빔 11번(돌쩌귀)", "middle")
    f.label(0, -3.6, 26, -30, "11칸 빔 1번(크랭크 축)", "start")
    f.at(510, 200, 3.0)
    psi2, b2 = _scene(f, 270.0, "원판이 아래로: 가장 낮음")
    f.label(b2[0] + 3.6, b2[1] - 30, 20, -60, "7칸 빔(밸브 막대)", "start")
    f.line(-14, b1[1] - 48, -14, b2[1] - 48, "arr", True, True)
    f.text(-17, b2[1] - 44, f"{b1[1] - b2[1]:.0f} mm", "s", "end")
    y = notes(f, 500, [
        "층(뒤 → 앞): 세운 7×11 틀(발: 7칸 빔 둘) → 11칸 빔(3번·9번 = 윗변 1번·7번에 핀) → 편심 원판·롤러 2개 → 갈라진 팔·부시 → 12이 기어 손잡이·7칸 빔(밸브 막대).",
        "크랭크 축: 4칸 축이 11칸 빔 1번 구멍. 돌쩌귀: 3칸 마찰 없는 핀이 11번 구멍 → 팔 눈.",
        "위 롤러: 마찰 없는 핀(롤러 + 팔). 아래 롤러: 3칸 마찰 없는 핀(롤러 + 팔 + 7칸 빔 1번 구멍).",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "편심 원판", "1개", ecc_plan()), ("print", "갈라진 팔", "1개", arm_plan()), ("print", "롤러", "2개", roller_plan())])
    out.append(f.save("137-assembly.svg", "137 팽창 편심 조립 그림"))
    return out


def check():
    gaps_t, gaps_b, ys, psis = [], [], [], []
    for d in range(0, 360, 2):
        psi, tc, bc, ec = pose(d)
        ecc = mv(rot(Point(E, 0).buffer(R, 180), d), 0, 0)
        gaps_t.append(Point(*tc).buffer(RR, 96).distance(ecc))
        gaps_b.append(Point(*bc).buffer(RR, 96).distance(ecc))
        ys.append(bc[1])
        psis.append(psi)
    stroke = max(ys) - min(ys)
    # 팔(같은 층이 아님)과 손잡이 쪽 부시·기어: C 띠 안쪽 ~ 축
    band_in = S / 2 - BAND_W
    ap = arm_plan()
    w_arm = min_wall(ap)
    w_ecc = min_wall(ecc_plan())
    rod_gear = (S / 2 - 3.6) - 6.5 - 1.0   # 밸브 막대 윗끝 ~ 12이 기어(같은 층)
    tilt = max(abs(p) for p in psis)
    bad_ov, worst_ov, nov = overlaps()
    rod_low = min(ys) - 6 * STUD - 3.6
    return [
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음(편심 네 자세)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("혼자 섬: 발 7칸 빔 둘이 틀 앞뒤로 받침, 밸브 막대 아래 끝 ~ 책상", FOOT_Y[0] - 3.6 < Y_FRONT[0] - 5 and rod_low - DESK >= 5,
         f"발 앞끝 y {FOOT_Y[0] - 3.6:.1f}(맨 앞 부품 {Y_FRONT[0]:.1f}), 밸브 막대 아래 끝 z {rod_low:.1f} / 책상 {DESK:.0f}"),
        ("축·핀 길이: 4칸 축(빔+원판+부시+기어) / 돌쩌귀 3칸 핀(빔+틈+팔) / 아래 롤러 3칸 핀(롤러+팔+막대)",
         AX4_Y[1] <= Y_FRONT[0] and PIV_Y[1] <= Y_ARM[0] and BOT_PIN_Y[1] <= Y_FRONT[0] + 0.25 and TOP_PIN_Y[1] <= Y_ARM[0],
         f"축 앞끝 y {AX4_Y[1]:.0f} / 기어 앞면 {Y_FRONT[0]:.1f}, 돌쩌귀 핀 {PIV_Y[1]:.0f} / 팔 앞면 {Y_ARM[0]:.1f}"),
        ("위 롤러가 늘 원판에 닿음", max(gaps_t) < 0.05, f"틈 최대 {max(gaps_t):.3f} mm"),
        ("아래 롤러는 겹치지 않고 작은 틈(0.1~1.0)", min(gaps_b) >= 0.1 and max(gaps_b) <= 1.0, f"{min(gaps_b):.2f}~{max(gaps_b):.2f} mm"),
        ("밸브 막대 오르내림 = 편심 × 2", abs(stroke - 2 * E) < 0.2, f"{stroke:.2f} mm"),
        ("팔 흔들림 각", tilt < 5, f"±{tilt:.2f}°"),
        ("C 띠 안쪽 ~ 축 부시(손잡이 쪽)", band_in - BUSH_R >= 5, f"{band_in - BUSH_R:.1f} mm"),
        ("밸브 막대 윗끝 ~ 손잡이 기어", rod_gear >= 1.0, f"{rod_gear:.1f} mm"),
        ("살 두께: 갈라진 팔 구멍 둘레", w_arm >= 2.0, f"{w_arm:.2f} mm"),
        ("살 두께: 편심 원판(축 구멍 ~ 테, 표시 구멍)", w_ecc >= 2.0, f"{w_ecc:.2f} mm"),
        ("살 두께: 롤러", RR - P.PIN_D / 2 >= 2.0, f"{RR - P.PIN_D / 2:.2f} mm"),
        ("살 두께: C 띠", 2 * BAND_W >= 2.0 and thin_area(ap) < 0.5, f"띠 폭 {2 * BAND_W:.0f} mm, 얇은 곳 {thin_area(ap):.2f} mm²"),
    ]
