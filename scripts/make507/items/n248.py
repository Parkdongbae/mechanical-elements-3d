# 248 유니언 이음 — 관 C(공용 904 나사 막대 = 바깥 나사가 난 관 끝, 가운데 십자 구멍이 관 속) 위에 관 A(새로 뽑음: 아래 끝에 작은 테두리(플랜지)가 달린 관)를
# 맞대고, 너트 B(새로 뽑음: 위 끝 안쪽 턱 + 빈 방 + 암나사)를 C 의 나사에 돌려 조이면 너트의 턱이 A 의 플랜지를 C 끝면에 눌러 두 관이 단단히 이어진다.
# 너트를 풀면 A 를 너트와 함께 들어 뗄 수 있고, 플랜지가 너트 암나사 구멍보다 작아 너트를 A 에서 빼낼 수도 있다(설계표 9번의 고친 점).
# 설계표: docs/mm507-sheets/248.md (책: A = 플랜지 달린 관, C = 나사 끝 관, B = 너트. 판화 플랜지가 커서 너트가 못 빠지는 것을 줄여 고침)
# 새로 뽑는 부품: 관 A 1개, 유니언 너트 B 1개. 관 C 의 나사 끝은 공용 904 나사 막대.
# 틀: 5×7 틀을 탁자에 눕힌다(틀 좌표: 왼쪽 아래 구멍 (0,0), 틀 아랫면 z = 0). 관 C 는 아랫변 3번 (16,0) 에 세운 6칸 축에 끼운다.
import math

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 248
NAME = "유니언 이음"

AXIS = (16.0, 0.0)
BUSH, HB = 8.0, 4.0
ROD_Z = (T + BUSH, T + BUSH + CM.SC_LEN)     # 관 C 나사 끝(904 막대) 15.8 ~ 63.8
AXC = (-HB, -HB + 6 * STUD - 0.2)            # 관 C 축(6칸): 틀 아래 반 부시 ~ 막대 속
# 관 A
FL_R, FL_H = 4.9, 3.0                        # 플랜지 반지름·두께
TU_R, TU_BORE, TU_H = 3.5, 1.5, 20.0         # 관 바깥·안 반지름, 관 길이(플랜지 위)
# 유니언 너트 B (너트 좌표: 턱 윗면이 위, 아래 끝 0)
B_OUT = 10.0                                 # 바깥 여섯모의 맞변 반(맞변 20)
LIP_T, LIP_HOLE = 2.5, TU_R + 0.3            # 턱 두께, 턱 구멍 반지름 3.8
CH_R = FL_R + 0.6                            # 빈 방 반지름 5.5
PLAY = 2.0                                   # 풀었을 때 플랜지가 노는 높이(반 바퀴)
CH_H = FL_H + PLAY                           # 빈 방 높이 5
TH_L = T                                     # 암나사 길이 7.8
B_H = TH_L + CH_H + LIP_T                    # 너트 높이 15.3
MU = 0.3


def thread_minor():
    return CM.SC_R - CM.SC_H + CM.SC_CLEAR    # 너트 암나사 산 안쪽 반지름 5.15


def pipe_a_profile():
    return Polygon([(TU_BORE, 0), (FL_R, 0), (FL_R, FL_H), (TU_R, FL_H), (TU_R, FL_H + TU_H), (TU_BORE, FL_H + TU_H)])


def pipe_a():
    return CM.cross_section(pipe_a_profile()).revolve(96)


def hexagon(r_flat):
    R = r_flat / math.cos(math.radians(30))
    return Polygon([(R * math.cos(math.radians(60 * i + 30)), R * math.sin(math.radians(60 * i + 30))) for i in range(6)])


def union_nut():
    """턱을 바닥에 두고 뽑는 자세(z 0 = 턱 윗면 → 뒤집어 씀): 턱 → 빈 방 → 암나사"""
    out = CM.prism(hexagon(B_OUT), 0, B_H)
    lip_hole = CM.prism(Point(0, 0).buffer(LIP_HOLE, 64), -1, LIP_T + 0.01)
    chamber = CM.prism(Point(0, 0).buffer(CH_R, 64), LIP_T, LIP_T + CH_H)
    void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, TH_L + 2 * CM.SC_P, n_sec=144, per_turn=24).translate((0, 0, LIP_T + CH_H - CM.SC_P))
    return out - lip_hole - chamber - void


def nut_z_tight():
    """조였을 때 너트(쓰는 자세: 암나사가 아래) 아래 끝 z"""
    lip_bottom = ROD_Z[1] + FL_H
    return lip_bottom - CH_H - TH_L


def clamp_numbers(F_hand_r=B_OUT):
    rm = CM.SC_R - CM.SC_H / 2
    lam = math.atan(CM.SC_P / (2 * math.pi * rm))
    phi = math.atan(MU / math.cos(math.radians(45)))
    r_lip = (LIP_HOLE + FL_R) / 2
    torque_per_N = rm * math.tan(lam + phi) + MU * r_lip
    ideal = 2 * math.pi * F_hand_r / CM.SC_P
    real = F_hand_r / torque_per_N
    return dict(ideal=ideal, real=real, lead=math.degrees(lam), phi=math.degrees(phi), self_lock=lam < phi)


PARTS = [dict(file="248-pipe-a.stl", label="관 A(아래 끝 플랜지)", count=1, make=pipe_a, probe=[]),
         dict(file="248-union-nut.stl", label="유니언 너트 B(턱 + 빈 방 + 904 암나사)", count=1, make=union_nut, probe=[])]

GUIDE = dict(
    principle="관 A 의 아래 끝 플랜지를 관 C 끝면에 맞대고, 너트 B 를 C 의 바깥 나사에 돌려 내리면 너트 위쪽 안의 턱이 플랜지를 위에서 눌러요. "
              "그래서 두 관이 꼭 맞붙어 이어져요. 관 A 는 돌리지 않고 너트만 돌려 잇고 풀 수 있어요. 너트를 반 바퀴 풀면 A 가 흔들리고, 다 풀면 A 를 너트째 들어 뗄 수 있어요.",
    lego=[("frame5x7", 1, "바닥에 눕힘"), ("axle6", 1, "관 C 축"), ("half_bush", 1), ("bush", 1)],
    steps=[
        "5×7 틀(검정)을 탁자에 눕히고, 6칸 축(빨강)을 아래에서 아랫변 3번 구멍에 꽂아요(틀 아래 반 부시). 짧은 변 구멍은 왼쪽부터 1~5번이에요.",
        "틀 위로 부시(연회색)를 끼우고, 공용 904 나사 막대(관 C 의 나사 끝)를 축에 끝까지 끼워요. 막대 위쪽 16 mm 는 십자 구멍이 비어 있어요(관 C 의 속).",
        "관 A 를 플랜지가 아래로 오게 들고, 유니언 너트 B 를 턱이 위로 오게 관 위쪽에서 끼워 내려 플랜지에 걸리게 해요.",
        "관 A 의 플랜지를 막대 꼭대기 면에 맞대고, 너트 B 를 아래로 내려 막대의 나사에 돌려 넣어요(위에서 볼 때 시계 방향). 턱이 플랜지를 누를 때까지 조여요.",
        "관 A 를 흔들어 보고, 너트를 반 바퀴 풀어 다시 흔들어 봐요. 너트를 다 풀면 관 A 를 너트째 들어 뗄 수 있어요.",
    ],
    ask=["관 A 를 돌리지 않고도 두 관을 이을 수 있는 까닭은 무엇일까요? 관 C 에 나사를 낸 까닭은요?",
         "너트를 몇 바퀴 돌리면 관 A 가 흔들리기 시작할까요? 플랜지가 너트 암나사 구멍보다 크면 무엇이 곤란할까요?"],
    note="관 A 는 플랜지를 바닥에, 유니언 너트 B 는 턱을 바닥에 두고 세워 뽑아요(암나사는 45° 비탈이라 지지대가 필요 없어요). 공용 904 나사 막대 1개도 세워서 뽑아요.",
    common=["904"],
    simplify=["책의 관 C 는 속이 둥근 관이지만, 여기서는 공용 904 나사 막대가 관 C 의 나사 끝이고 그 십자 구멍이 관 속이에요. 관 C 몸통은 레고 축으로 틀에 세웠어요.",
              "책의 플랜지는 너트 암나사보다 커서 너트를 풀어도 빠지지 않아요(설계표에 적은 문제). 여기서는 플랜지를 암나사 구멍보다 조금 작게(반지름 4.9 < 5.15) 해서 너트를 A 에서 빼낼 수 있어요.",
              "책의 A 는 끝에 꽂이가 있어 C 속으로 들어가지만, 여기서는 너트의 턱과 암나사가 A 를 C 와 같은 줄에 맞춰요. 물을 흘려 보지는 않아요."],
)


# ═════════════ 그림 ═════════════
def _rod_side():
    sil = man_project(CM.screw_rod().rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    return mv(sil, -x0, -(y0 + y1) / 2)


def _sym(g):
    return unary_union([g, affinity.scale(g, -1, 1, origin=(0, 0))])


def nut_section():
    """너트 가운데 단면(쓰는 자세: 아래 = 암나사, 위 = 턱). 가로 = 반지름, 세로 = z"""
    us = [i * 0.05 for i in range(int(TH_L / 0.05) + 1)]
    th = Polygon([(B_OUT, 0)] + [(B_OUT, TH_L)] + [(CM.nut_void_prof(u), TH_L - u) for u in us])
    ch = box(CH_R, TH_L, B_OUT, TH_L + CH_H)
    lip = box(LIP_HOLE, TH_L + CH_H, B_OUT, B_H)
    return _sym(unary_union([th.buffer(0), ch, lip]))


def _front(f, loose=0.0):
    """앞에서 본 단면(가로 x, 세로 z). loose = 너트를 푼 높이"""
    cx = AXIS[0]
    f.lego(box(-3.6, 0, 35.6, T), "frame5x7", 0.95)
    f.lego(box(cx - 3.0, -HB, cx + 3.0, 0), "half_bush", 1.0, 0.8)
    f.lego(box(cx - 3.6, T, cx + 3.6, T + BUSH), "bush", 1.0, 0.8)
    f.printed(mv(rot(_rod_side(), 90, 0, 0), cx, ROD_Z[0]), 1.0, "hp2")
    f.lego(box(cx - 2.4, AXC[0], cx + 2.4, AXC[1]), "axle6", 1.0, 0.8)
    f.path(box(cx - 2.45, AXC[1], cx + 2.45, ROD_Z[1]), "#ffffff", "#94a3b8", 0.6)
    lift = max(0.0, loose - PLAY)
    f.printed(mv(_sym(pipe_a_profile()), cx, ROD_Z[1] + lift))
    f.printed(mv(nut_section(), cx, nut_z_tight() + loose), 0.9, "hp2")


def draw():
    out = []
    cn = clamp_numbers()
    f = Fig(860, 560)
    f.text(20, 32, "248 뽑을 부품 — 관 A 1개, 유니언 너트 B 1개 (공용 904 나사 막대 1개와 함께)", "h", "start", px=True)
    f.at(130, 330, 5.0)
    f.printed(_sym(pipe_a_profile()))
    f.dimension(-FL_R, -4, FL_R, -4, f"플랜지 Ø{2 * FL_R:.1f}", (0, 15))
    f.dimension(TU_R + 3, FL_H, TU_R + 3, FL_H + TU_H, f"{TU_H:.0f}", (16, 4))
    f.text(0, FL_H + TU_H + 5, f"관 A 단면 — 바깥 Ø{2 * TU_R:.0f}, 속 Ø{2 * TU_BORE:.0f}", "s")
    f.at(420, 300, 6.0)
    f.printed(nut_section())
    f.dimension(-thread_minor(), -3, thread_minor(), -3, f"암나사 안쪽 Ø{2 * thread_minor():.1f}", (0, 15))
    f.dimension(-LIP_HOLE, B_H + 3, LIP_HOLE, B_H + 3, f"턱 구멍 Ø{2 * LIP_HOLE:.1f}", (0, -8))
    f.text(B_OUT + 2, TH_L / 2, "904 암나사", "n", "start")
    f.text(B_OUT + 2, TH_L + CH_H / 2, f"빈 방 Ø{2 * CH_R:.0f}", "n", "start")
    f.text(B_OUT + 2, TH_L + CH_H + LIP_T / 2, "턱", "n", "start")
    f.text(0, -12, "유니언 너트 B 단면(쓰는 자세)", "s")
    f.at(700, 260, 5.0)
    f.printed(hexagon(B_OUT).difference(Point(0, 0).buffer(LIP_HOLE, 64)))
    f.text(0, -14, f"위에서(맞변 {2 * B_OUT:.0f} 여섯모)", "s")
    notes(f, 430, [f"플랜지 반지름 {FL_R} 가 턱 구멍 {LIP_HOLE:.1f} 보다 {FL_R - LIP_HOLE:.1f} mm 커서 턱이 플랜지를 눌러요.",
                   f"플랜지는 암나사 안쪽 {thread_minor():.2f} 보다 작아 너트를 관 A 에서 빼낼 수 있어요(뽑을 때 너트는 턱을 바닥에).",
                   f"빈 방 높이 {CH_H:.0f} = 플랜지 {FL_H:.0f} + 노는 틈 {PLAY:.0f} → 너트 반 바퀴로 꽉 ↔ 헐렁.",
                   f"너트 바깥(반지름 {B_OUT:.0f})을 미는 힘 1 에 누르는 힘: 마찰 없으면 {cn['ideal']:.0f}, 마찰 넣은 어림 약 {cn['real']:.0f}."], x=20)
    out.append(f.save("248-parts.svg", "248 유니언 이음 부품 그림"))

    f = Fig(900, 820)
    f.text(20, 32, "248 조립 — 앞에서 본 가운데 단면. 왼쪽: 조인 모습, 오른쪽: 너트를 다 풀어 관 A 를 너트째 든 모습", "h", "start", px=True)
    f.at(130, 560, 4.4)
    _front(f, 0.0)
    f.label(16 + TU_R, 80, 46, 96, "관 A(플랜지 달린 관)", "start")
    f.label(16 + B_OUT, nut_z_tight() + B_H - 1, 46, 76, "유니언 너트 B — 턱이 플랜지를 누름", "start")
    f.label(16 + 6, 45, 46, 52, "관 C 나사 끝(904 나사 막대)", "start")
    f.label(16 + 2.4, 30, 46, 30, "관 C 축(6칸)", "start")
    f.label(16 + 2.4, 55, 46, 64, "관 C 속(빈 십자 구멍)", "start")
    f.at(580, 560, 4.4)
    _front(f, ROD_Z[1] - nut_z_tight() + 2)
    f.text(16, 106, "너트를 풀면 플랜지가 너트 빈 방에 걸려 함께 들려요", "s")
    y = notes(f, 610, ["관 C 축(6칸) 차례(아래 → 위): 반 부시 → 틀 아랫변 3번 → 부시 → 904 나사 막대(위쪽 16 mm 는 비움).",
                       "관 A → 유니언 너트 B 를 관 위쪽에서 끼워 내림 → 플랜지를 막대 꼭대기에 맞댐 → 너트를 막대 나사에 조임.",
                       f"조였을 때 암나사가 막대에 {TH_L:.1f} mm 물려요. 반 바퀴({PLAY:.0f} mm) 풀면 헐렁, {(TH_L + PLAY) / CM.SC_P:.1f}바퀴 풀면 떨어져요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "관 A", "1개(새로 뽑음)", Point(0, 0).buffer(FL_R, 32).difference(Point(0, 0).buffer(TU_BORE, 16))),
             ("print", "유니언 너트 B", "1개(새로 뽑음)", hexagon(B_OUT).difference(Point(0, 0).buffer(LIP_HOLE, 32))),
             ("print", "904 나사 막대", "1개(공용)", _rod_side())])
    out.append(f.save("248-assembly.svg", "248 유니언 이음 조립 그림"))
    return out


def check():
    cn = clamp_numbers()
    rod, nutp = CM.screw_axial_profiles()
    gap = rod.distance(nutp)
    nut = union_nut()
    pa = pipe_a()
    z0 = nut_z_tight()
    engage = min(ROD_Z[1], z0 + TH_L) - max(ROD_Z[0], z0)
    walls = dict(관=TU_R - TU_BORE, 너트_암나사=B_OUT - CM.SC_R - CM.SC_CLEAR,
               너트_빈방=B_OUT - CH_R, 턱=LIP_T)
    axc_in_rod = AXC[1] - ROD_Z[0]
    bore_left = ROD_Z[1] - AXC[1]
    return [
        ("턱이 플랜지를 누름(턱 구멍 < 플랜지)", FL_R - LIP_HOLE >= 1.0, f"겹침 {FL_R - LIP_HOLE:.1f} mm"),
        ("관 A 가 턱 구멍을 지남", LIP_HOLE - TU_R >= 0.25, f"틈 {LIP_HOLE - TU_R:.2f} mm"),
        ("너트를 A 에서 빼낼 수 있음(플랜지 < 암나사 안쪽)", thread_minor() - FL_R >= 0.1, f"{FL_R} < {thread_minor():.2f} (틈 {thread_minor() - FL_R:.2f} mm)"),
        ("플랜지가 빈 방에 들어감", CH_R - FL_R >= 0.5, f"틈 {CH_R - FL_R:.1f} mm"),
        ("조였을 때 암나사가 막대에 다 물림", engage >= TH_L - 1e-6, f"{engage:.1f} mm"),
        ("반 바퀴 풀면 헐렁(노는 틈)", abs(PLAY - CM.SC_P / 2) < 1e-9, f"{PLAY:.0f} mm = {PLAY / CM.SC_P:.1f}바퀴"),
        ("나사산 틈(904 막대 ↔ 너트 B 암나사)", 0.3 < gap < 0.5, f"{gap:.3f} mm"),
        ("누르는 힘 배수(마찰 없을 때 / 마찰 넣은 어림)", 2 <= cn["real"] <= cn["ideal"], f"{cn['ideal']:.0f} / 약 {cn['real']:.1f}"),
        ("조인 뒤 저절로 풀리지 않음", cn["self_lock"], f"리드각 {cn['lead']:.1f}° < 마찰각 {cn['phi']:.1f}°"),
        ("살 두께 2 mm 이상", min(walls.values()) >= 2, ", ".join(f"{k} {v:.1f}" for k, v in walls.items()) + " mm"),
        ("뽑을 것 두 개 한 덩어리·물 샐 틈 없음", len(nut.decompose()) == 1 and len(pa.decompose()) == 1, f"너트 {nut.volume():.0f} mm³, 관 A {pa.volume():.0f} mm³"),
        ("관 C 축이 막대 속에 들어감 / 위쪽 속은 비어 있음", axc_in_rod >= 24 and bore_left >= 12, f"축 {axc_in_rod:.1f} mm 들어감, 빈 속 {bore_left:.1f} mm"),
        ("6칸 축 자리 = 틀 구멍", AXIS == (16.0, 0.0), "아랫변 3번"),
    ]
