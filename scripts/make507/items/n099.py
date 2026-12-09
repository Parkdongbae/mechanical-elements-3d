# 099 나선 안내 홈(드릴 이송) — 원판 면의 나선 리브 사이 골에 이송 막대의 핀이 들어 있어, 원판이 한 바퀴 돌 때마다 막대가 나선 한 칸만큼 곧게 내려간다.
# 설계표: docs/mm507-sheets/099.md (아르키메데스 나선, 반시계로 따라갈수록 반지름이 줄어듦, 원판을 반시계로 돌리면 종동절이 바깥(아래)으로 이송, 2.25바퀴 돌렸다 되돌림)
# 레고: 나선 한 바퀴에 8 mm(레고 한 칸). 이송 막대는 원판 축 바로 아래 세로선 위에서 고정 핀 2개(부시 달린 3칸 핀)에 끼어 오르내린다.
# 받침(2026-12-10 다시 설계): 전에는 9칸 빔 하나를 세워 들고 있어야 했다(혼자 서지 못함). 이제 7×11 틀을 세로로 세워 뒤판으로 쓰고
#   (발: 아랫변 2번·6번 — 위아래로 뚫린 옆 구멍 — 에 핀을 아래로 꽂아 7칸 빔 둘을 앞뒤로 눕힘), 11칸 빔을 틀 앞에 세로로 댄다.
#   빔 11번(맨 아래) = 틀 아랫변 3번에 핀, 빔 1번(맨 위) = 틀 윗변 3번 — 둘 다 앞뒤로 뚫린 구멍 — 에 원판 축이 함께 지나 빔을 붙든다.
#   손잡이가 틀 뒤로 가서 원판 축을 5칸 축으로 늘렸다.
# 좌표(입체): x 오른쪽, y 뒤(앞 = −y), z 위, 원판 축 = (0, ·, 0). 층(y): 손잡이 [8, 16] → 틀 [0, 8] → 11칸 빔 [−8, 0]
#   → 이송 막대 [−15.8, −8] → 원판 [−26.6, −16](홈이 뒤) / 고정 핀의 부시 [−24, −16]. 틀 밑면 z −84, 책상 z −92.
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403
from shapely import affinity

NO = 99
NAME = "나선 안내 홈(드릴 이송)"

PITCH = 8.0          # 한 바퀴에 반지름이 커지는 거리
R_START = 12.0       # 핀이 갈 수 있는 가장 안쪽(홈 안쪽 끝)
TURNS = 2.25
R_END = R_START + PITCH * TURNS   # 30
DISC_R = 35.5
PIN_R, GW = 2.4, 2.65
FLOOR, DEPTH = 2.0, 8.6
TH = FLOOR + DEPTH
GUIDE_Y = (-6 * STUD, -7 * STUD)  # 고정 핀(빔 7번·8번 구멍) -48, -56
BAR_HW = 4.7         # 이송 막대 반폭
BUSH_R = 3.6


def groove_pt(s):
    """앞에서 본 원판 로컬: 홈 가운데 선. s(도) 0 = 안쪽 끝(아래, −90°), 시계 방향으로 돌며 밖으로"""
    r = R_START + PITCH * s / 360.0
    a = math.radians(-90.0 - s)
    return (r * math.cos(a), r * math.sin(a))


@lru_cache(None)
def groove_front():
    return LineString([groove_pt(s) for s in np.linspace(0, 360 * TURNS, 1621)]).buffer(GW, 32)


def disc_front_groove_layer():
    """앞에서 본 모습(홈이 뒤를 보고 있음)"""
    return Point(0, 0).buffer(DISC_R, 160).difference(groove_front()).difference(P.cross_hole(0, 0))


def _mirror(g):
    return affinity.scale(g, -1, 1, origin=(0, 0))


def disc_print_floor():
    return Point(0, 0).buffer(DISC_R, 160).difference(P.cross_hole(0, 0))


def disc_print_groove():
    """뽑을 때(홈이 위): 앞에서 본 모습의 거울 — 뒤집어 끼우면 앞에서 본 모습이 된다"""
    return _mirror(disc_front_groove_layer())


def bar_slot_range():
    """이송 막대 로컬(핀 = 0)에서 고정 핀이 오가는 범위"""
    ys = [g + r for g in GUIDE_Y for r in (R_START, R_END)]
    return min(ys), max(ys)


def bar_plan():
    y0, y1 = bar_slot_range()
    bot = y0 - GW - 2.5
    body = LineString([(0, 0), (0, bot + BAR_HW)]).buffer(BAR_HW, 32)
    slot = LineString([(0, y0), (0, y1)]).buffer(GW, 32)
    return body.difference(slot).difference(P.round_hole(0, 0))


PARTS = [
    dict(file="099-spiral-guide-disc.stl", label="나선 안내 원판", count=1,
         make=lambda: CM.layers([(disc_print_floor(), 0, FLOOR), (disc_print_groove(), FLOOR, TH)]), probe=None),
    dict(file="099-feed-bar.stl", label="이송 막대(핀 구멍 + 긴 구멍)", count=1,
         make=lambda: CM.layers([(bar_plan(), 0, T)]), probe=[(0, 0)]),
]


def follower_r(psi):
    """원판을 psi(도, 반시계 +) 돌렸을 때 핀이 축에서 떨어진 거리(핀은 축 바로 아래)"""
    return R_START + PITCH * psi / 360.0


GUIDE = dict(
    principle="원판 뒷면에 나선 홈(홈 사이 벽이 나선 리브)이 있고, 이송 막대의 핀이 그 홈에 들어 있어요. 원판을 돌리면 핀 자리의 홈이 조금씩 바깥으로 옮겨 가서, "
              "막대가 한 바퀴에 나선 한 칸(8 mm)씩 곧게 내려가요. 드릴을 천천히 밀어 넣는 이송 장치예요. 거꾸로 돌리면 막대가 올라와요.",
    lego=[("frame7x11", 1, "뒤판(세움)"), ("beam11", 1, "세로 받침"), ("beam7", 2, "발"), ("axle5", 1, "원판 축"), ("pin", 4, "막대의 핀 1, 빔 1, 발 2"),
          ("pin3_bush", 2, "고정 핀(막대 안내)"), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 세로로 세우고, 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂아 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 발로 써요. "
        "11칸 빔(자홍)을 틀 앞에 세로로 대고 맨 아래 11번 구멍을 틀 아랫변 3번 구멍(앞뒤로 뚫린 구멍)에 핀(검정)으로 이어요. 빔 맨 위 1번 구멍(틀 윗변 3번과 겹침)이 원판 축 자리, 7번·8번 구멍이 막대를 안내하는 고정 핀 자리예요.",
        "이송 막대의 둥근 구멍(위 끝)에 핀(검정)을 앞으로 나오게 꽂아요.",
        "막대를 빔 앞에 세로로 대고, 긴 구멍 너머로 부시 달린 3칸 핀(연회색) 두 개를 앞에서 빔 7번·8번 구멍에 꽂아요. 막대가 위아래로만 미끄러지는지 봐요.",
        "5칸 축(연회색)을 뒤에서 12이 기어(손잡이) → 틀 윗변 3번 → 빔 1번 구멍으로 꽂고, 원판을 홈이 뒤(막대 쪽)를 보게 끼우면서 막대의 핀을 나선 홈 안쪽 끝에 넣어요.",
        "손잡이를 앞에서 볼 때 반시계로 돌리면 막대가 내려가요. 한 바퀴에 얼마나 내려가는지 재 보고, 거꾸로도 돌려 봐요.",
    ],
    ask=["원판을 한 바퀴 돌리면 막대는 얼마나 내려갈까요? 나선 홈 사이 간격과 견주어 봐요.",
         "막대를 손으로 밀어서 원판을 돌릴 수 있을까요? 왜 그럴까요?"],
    note="원판은 바닥판이 프린터 바닥에 오고 홈이 위로 열리게 눕혀 뽑아요(끼울 때 뒤집으면 앞에서 본 그림과 같은 방향이 돼요). 이송 막대도 눕혀 뽑아요. 지지대가 필요 없어요.",
    simplify=["책은 원판 앞면에 붙인 나선 턱(리브) 사이로 핀이 지나요. 여기서는 두꺼운 원판에 나선 홈을 파서, 홈 사이에 남은 벽(두께 2.7)이 리브 구실을 해요. 핀 자리는 같아요.",
              f"책은 4.5바퀴 나선이에요. 레고 핀이 굵어서 나선 한 칸을 8 mm 로 하고, 핀이 쓰는 {TURNS}바퀴(반지름 {R_START:.0f} → {R_END:.0f})만 팠어요(책의 전시도 2.25바퀴만 써요).",
              "책의 고리 머리·네모 토막·널링 칼라는 줄이고, 막대 하나에 핀을 꽂았어요. 막대 양옆 안내 기둥 대신 고정 핀 두 개가 막대의 긴 구멍에 끼어 곧게 안내해요.",
              "원판은 홈이 뒤(막대 쪽)를 보게 끼워요. 그래서 원판 축을 뒤 받침(세운 틀과 세로 빔)에서 받치고 손잡이를 틀 뒤에 달았어요."],
)


# ── 입체 자리(단계 그림·겹침 검사용) ──
FRAME = HOL.Frame("frame7x11", at=(-2 * STUD, 4.0, -10 * STUD), i="+x", j="+z")   # 세운 7×11 틀(y 0~8), 윗변 3번 = 원판 축 (0, 4, 0)
FR_BOT = -10 * STUD - 4.0           # 틀 밑면 z −84
FOOT_N = (2, 6)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)   # x −8, 24
FOOT_YC = 4.0
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)
FOOT_Z = FR_BOT - 4.0
DESK = FR_BOT - STUD                # z −92
Y_KNOB = (8.0, 16.0)
Y_BEAM = (-STUD, 0.0)               # 11칸 빔(세로) 구멍 1~11 = z 0 ~ −80
Y_BAR = (-STUD - T, -STUD)          # 이송 막대 [−15.8, −8]
Y_DISC = (-2 * STUD - TH, -2 * STUD)   # 원판 [−26.6, −16]: 홈이 뒤
AX5_Y = (16.0, -3 * STUD)           # 5칸 축: 손잡이 뒷면 ~ 원판 속(앞면에서 2.6 안)
PIN_Y = (-STUD, -3 * STUD)          # 막대의 핀(2칸): 막대 + 홈 속(홈 바닥 −24.6)
GPIN_C = -3 * STUD / 2              # 고정 핀(부시 달린 3칸 핀) 가운데 y −12: 부시 칸 [−24, −16] 이 앞, 핀 칸이 막대 긴 구멍 + 빔
BEAM_PIN_Z = -10 * STUD             # 빔 11번 ↔ 틀 아랫변 3번


def _front(m, y0):
    """평면(xy)·두께(z 0~)로 만든 입체 → 앞에서 본 자리(제 y → z, 두께가 앞 −y 로), 뒷면 y0"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, y0, 0.0)))


def disc_at(psi):
    """원판: 뽑은 모양(홈 = 앞에서 본 모양의 거울)을 뒤집어 홈이 뒤를 보게. 제 (u, v, w) → (−u, w − 26.6, v) 는 돌림이고
    앞에서 보면 거울이 한 번 더 되어 앞에서 본 모양이 된다. 앞에서 볼 때 반시계 psi → 뽑은 모양으로는 −psi"""
    m = CM.layers([(disc_print_floor(), 0, FLOOR), (disc_print_groove(), FLOOR, TH)]).rotate((0, 0, -psi))
    return m.transform(CM.mat([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], (0.0, Y_DISC[0], 0.0)))


def bar_at(psi):
    return _front(CM.layers([(bar_plan(), 0, T)]).translate((0, -follower_r(psi), 0)), Y_BAR[1])


def inserts():
    return [("원판 축(5칸 축)", ("윗변", 3), "y"), ("빔 11번 핀", ("아랫변", 3), "y"),
            ("발 핀 왼쪽", ("아랫변", FOOT_N[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_N[1]), "z")]


def _ycyl(x, z, y0, y1, r, r_in=0.0):
    return SO.tube((x, y0, z), (x, y1, z), r, r_in) if r_in else SO.cylinder((x, y0, z), (x, y1, z), r)


@lru_cache(None)
def static_solids():
    bm = SO.box((-3.6, Y_BEAM[0], BEAM_PIN_Z - 3.6), (3.6, Y_BEAM[1], 3.6))
    for k in range(11):
        bm = bm - _ycyl(0, -STUD * k, Y_BEAM[0] - 1, Y_BEAM[1] + 1, 2.45)
    out = [("틀", SO.frame(FRAME)), ("11칸 빔", bm), ("빔 11번 핀", _ycyl(0, BEAM_PIN_Z, STUD, -STUD, 2.4))]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SO.cylinder((x, FOOT_YC, FR_BOT - STUD), (x, FOOT_YC, FR_BOT + STUD), 2.4)))
        fb = SO.box((x - 3.6, FOOT_Y[0] - 3.6, DESK), (x + 3.6, FOOT_Y[1] + 3.6, FR_BOT))
        for k in range(7):
            fb = fb - SO.cylinder((x, FOOT_Y[0] + STUD * k, DESK - 1), (x, FOOT_Y[0] + STUD * k, FR_BOT + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", fb))
    out += [("5칸 축", _ycyl(0, 0, *AX5_Y, 2.4)), ("손잡이 12이 기어", _ycyl(0, 0, *Y_KNOB, 6.8, 2.45))]
    for gy in GUIDE_Y:
        out.append((f"고정 핀 z{gy:.0f}", _ycyl(0, gy, GPIN_C - 12, GPIN_C - 4, 3.6) + _ycyl(0, gy, GPIN_C - 4, GPIN_C + 12, 2.4)))
    return out


ALLOWED = {("5칸 축", "원판")}


def overlaps(psis=(0.0, 200.0, 405.0, 810.0)):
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
    for psi in psis:
        r = follower_r(psi)
        mv_ = [("원판", disc_at(psi)), ("이송 막대", bar_at(psi)), ("막대의 핀", _ycyl(0, -r, *PIN_Y, 2.4))]
        for i in range(len(mv_)):
            for j in range(i + 1, len(mv_)):
                if {mv_[i][0], mv_[j][0]} != {"이송 막대", "막대의 핀"}:   # 핀은 막대 둥근 구멍에 꽂힘
                    one(*mv_[i], *mv_[j], f"({psi:.0f}°)")
            for q in st:
                one(*mv_[i], *q, f"({psi:.0f}°)")
    return bad, worst, n


def check():
    gf = groove_front()
    out_max, gap_lo = 0.0, 9e9
    for psi in np.linspace(0, 360 * TURNS, 271):
        r = follower_r(psi)
        q = Point(0, -r)
        g = rot(gf, psi, 0, 0)
        out_max = max(out_max, q.buffer(PIN_R, 32).difference(g).area)
        gap_lo = min(gap_lo, g.boundary.distance(q) - PIN_R)
    # 같은 원판 각마다 같은 이송(30° 마다)
    feeds = [follower_r(p + 30) - follower_r(p) for p in range(0, int(360 * TURNS) - 30, 30)]
    lead_min = math.degrees(math.atan2(PITCH / (2 * math.pi), R_END))
    lead_max = math.degrees(math.atan2(PITCH / (2 * math.pi), R_START))
    # 막대 안내: 고정 핀이 늘 긴 구멍 안
    bp = bar_plan()
    y0, y1 = bar_slot_range()
    slot = LineString([(0, y0), (0, y1)]).buffer(GW, 32)
    gout = 0.0
    for r in np.linspace(R_START, R_END, 37):
        for gy in GUIDE_Y:
            gout = max(gout, Point(0, gy + r).buffer(2.4, 32).difference(slot).area)
    top_clear = R_START - BAR_HW - 2.56
    bush_clear = -GUIDE_Y[0] - BUSH_R - DISC_R
    turn_wall = PITCH - 2 * GW
    rim = DISC_R - R_END - GW
    hub = R_START - GW - P.AX_LEN / 2
    gd = disc_print_groove()
    bad_ov, worst_ov, nov = overlaps()
    bar_low = -follower_r(360 * TURNS) + bar_slot_range()[0] - GW - 2.5
    return [
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음(원판 네 자세)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("혼자 섬: 발 7칸 빔 둘이 틀 앞뒤로 받침 / 막대 아래 끝 ~ 책상", FOOT_Y[0] - 3.6 < Y_DISC[0] - 5 and bar_low - DESK >= 5,
         f"발 앞끝 y {FOOT_Y[0] - 3.6:.1f}(맨 앞 부품 {Y_DISC[0]:.1f}), 막대 아래 끝 z {bar_low:.1f} / 책상 {DESK:.0f}"),
        ("5칸 축: 손잡이 + 틀 + 빔 + 막대 층 + 원판 속", abs(AX5_Y[0] - AX5_Y[1] - 40) < 1e-9 and Y_DISC[0] < AX5_Y[1] < Y_DISC[1] - 4,
         f"축 y {AX5_Y[0]:.0f} ~ {AX5_Y[1]:.0f}, 원판 y {Y_DISC[0]:.1f} ~ {Y_DISC[1]:.0f}"),
        ("핀이 늘 홈 안(원판 2.25바퀴) / 틈", out_max < 1e-4 and gap_lo >= 0.2, f"홈 밖 넓이 {out_max:.5f} mm², 틈 최소 {gap_lo:.3f} mm"),
        ("원판 한 바퀴에 막대가 내려가는 거리", abs(follower_r(360) - follower_r(0) - PITCH) < 1e-9, f"{PITCH:.1f} mm(= 홈 사이 간격)"),
        ("같은 원판 각마다 같은 이송(30° 마다)", max(feeds) - min(feeds) < 1e-9, f"{feeds[0]:.3f} mm"),
        ("전체 이송", True, f"{R_END - R_START:.0f} mm (원판 {TURNS}바퀴, 핀 반지름 {R_START:.0f} → {R_END:.0f})"),
        ("밀리는 각(나선 벽 법선 ↔ 막대가 가는 방향)", lead_max < 10, f"{lead_min:.1f}° ~ {lead_max:.1f}°(거의 곧장 밂, 끼지 않음)"),
        ("거꾸로 밀어도 원판이 안 돎(나선 기울기 < 마찰각 약 17°)", lead_max < 17, f"나선 기울기 최대 {lead_max:.1f}°"),
        ("고정 핀이 늘 막대 긴 구멍 안", gout < 1e-4, f"밖 넓이 {gout:.5f} mm²"),
        ("막대 위 끝 ~ 원판 축(가장 가까울 때)", top_clear >= 1.0, f"{top_clear:.2f} mm"),
        ("고정 핀의 부시 ~ 원판 가장자리", bush_clear >= 0.5, f"{bush_clear:.2f} mm"),
        ("살 두께: 홈 사이 벽(리브) / 바깥 테 / 가운데", turn_wall >= 2.0 and rim >= 2.0 and hub >= 2.0,
         f"{turn_wall:.2f} / {rim:.2f} / {hub:.2f} mm"),
        ("살 두께: 이송 막대(핀 구멍 둘레·긴 구멍 양옆)", min_wall(bp) >= 2.0 and BAR_HW - GW >= 2.0, f"{min_wall(bp):.2f} / {BAR_HW - GW:.2f} mm"),
        ("뽑는 판 = 앞에서 본 판의 거울(뒤집어 끼움)", abs(gd.area - disc_front_groove_layer().area) < 1e-6, "넓이 같음, 나선 방향만 반대"),
        ("홈 바닥 두께 / 핀 끝~홈 바닥", FLOOR >= 2.0 and DEPTH - 8.0 >= 0.4, f"{FLOOR} / {DEPTH - 8.0:.1f} mm"),
    ]


def _scene(f, psi, title):
    r = follower_r(psi)
    fr, *_ = frame(7, 11, -2 * STUD, -10 * STUD)
    f.lego(fr, "frame7x11", 0.3, 0.9, dash="4 2")
    g, pts = beam(11, 0, 0, -90)
    f.lego(g, "beam11", 0.6, 0.9)
    hole_numbers(f, pts, dx=-6.5, dy=-1.0)
    f.printed(mv(bar_plan(), 0, -r), 0.95, "hp2")
    for gy in GUIDE_Y:
        f.lego(Point(0, gy).buffer(BUSH_R, 32), "pin3_bush", 1.0, 0.9)
    f.pin(0, -r)
    f.path(rot(Point(0, 0).buffer(DISC_R, 160), psi, 0, 0), LC.PRINT_FILL, LC.PRINT_STROKE, 1.0, 0.25)
    f.path(rot(groove_front(), psi, 0, 0), "#ffffff", LC.PRINT_STROKE, 0.8, 0.55)
    f.axle(0, 0, psi, key="axle5")
    X, _ = f.xy(0, 0)
    f.text(X, f.oy - f.s * (DISC_R + 6), title, "t", px=True)


def draw():
    out = []
    f = Fig(800, 480)
    f.text(20, 32, "099 나선 안내 원판 1개 + 이송 막대 1개 뽑기", "h", "start", px=True)
    f.at(210, 225, 3.6)
    f.printed(disc_print_floor(), 0.3)
    f.printed(disc_print_groove())
    cross_mark(f, 0, 0)
    f.label(*_mirror(Point(*groove_pt(0))).coords[0], -16, 40, f"홈 안쪽 끝(반지름 {R_START:.0f})", "end")
    f.label(*_mirror(Point(*groove_pt(360 * TURNS))).coords[0], 26, 40, f"바깥 끝(반지름 {R_END:.0f})", "start")
    f.text(0, -DISC_R - 6, "뽑는 모습(홈이 위). 끼울 때 뒤집어 홈이 막대 쪽을 본다", "s")
    f.at(660, 200, 3.6)
    f.printed(bar_plan())
    round_mark(f, 0, 0)
    f.label(0, 0, -10, 8, "핀 구멍(위 끝)", "end")
    y0, y1 = bar_slot_range()
    f.label(0, (y0 + y1) / 2, -10, (y0 + y1) / 2, f"긴 구멍: 고정 핀 2개", "end")
    notes(f, 410, [f"원판: 지름 {2 * DISC_R:.0f}, 두께 {TH}(바닥 {FLOOR} + 홈 깊이 {DEPTH}). 홈 폭 {2 * GW:.1f}, 나선 한 칸 {PITCH:.0f} mm, 홈 사이 벽(리브) {PITCH - 2 * GW:.1f}.",
                   f"이송 막대: 폭 {2 * BAR_HW:.1f}, 두께 {T}. 위 끝 핀 구멍에 핀을 꽂아 원판의 홈에 넣는다.",
                   "뽑기: 둘 다 눕혀서. 원판은 바닥판이 아래, 홈이 위."], x=20)
    out.append(f.save("099-parts.svg", "099 나선 안내 원판과 이송 막대 부품 그림"))

    f = Fig(860, 730)
    f.text(20, 32, "099 조립 — 앞에서 본 모습(원판은 비쳐 보이게: 하얀 띠 = 뒷면의 나선 홈)", "h", "start", px=True)
    f.at(230, 120 + 3.0 * DISC_R, 3.0)
    _scene(f, 0, "처음: 핀이 홈 안쪽 끝")
    f.label(0, -follower_r(0), -16, -12, "막대의 핀(검정)", "end")
    f.label(0, GUIDE_Y[0], -16, -50, "부시 달린 3칸 핀(7·8번)", "end")
    f.label(0, 0, 36, 30, "1번 구멍: 원판 축", "start")
    f.arc_arrow(0, 0, DISC_R + 3, 200, 250)
    f.at(630, 120 + 3.0 * DISC_R, 3.0)
    _scene(f, 360 * TURNS, f"반시계 {TURNS}바퀴 뒤: {R_END - R_START:.0f} mm 내려감")
    f.line(14, -follower_r(0), 14, -follower_r(360 * TURNS), "arr", True, True)
    f.text(16, -(R_START + R_END) / 2, f"{R_END - R_START:.0f} mm", "s", "start")
    y = notes(f, 520, [
        "층(뒤 → 앞): 12이 기어 손잡이 → 세운 7×11 틀 → 11칸 빔(세로, 11번 = 아랫변 3번에 핀) → 이송 막대(긴 구멍에 고정 핀 2개) → 원판(홈이 뒤) / 고정 핀의 부시.",
        "1번 구멍: 5칸 축(손잡이·틀 윗변 3번·빔·빈칸·원판). 7번·8번 구멍: 부시 달린 3칸 핀이 막대 긴 구멍을 지나 빔에 꽂힌다.",
        f"원판을 반시계로 한 바퀴 돌릴 때마다 막대가 {PITCH:.0f} mm 씩 같은 빠르기로 내려간다(시계로 돌리면 올라온다).",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "나선 안내 원판", "1개", disc_print_groove()), ("print", "이송 막대", "1개", bar_plan())])
    out.append(f.save("099-assembly.svg", "099 나선 안내 홈 조립 그림"))
    return out
