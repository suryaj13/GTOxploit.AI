# profile-README banner, same style as the other repos.  python3 bench/banner.py
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
MUT, FG, GR = "#8b949e", "#e6edf3", "#30363d"
fig = plt.figure(figsize=(12.8, 4.0), facecolor="#0d1117")
fig.text(0.05, 0.72, "max-exploit", fontsize=50, fontweight="bold", color=FG)
fig.text(0.05, 0.56, "how you play, and how to beat everyone else", fontsize=21, color=MUT)
fig.text(0.05, 0.40, "Bayesian range reading · leak grading · node-locked CFR", fontsize=13.5, color="#58a6ff", family="DejaVu Sans Mono")
fig.text(0.05, 0.13, "5", fontsize=46, fontweight="bold", color="#7ee2b8")
fig.text(0.10, 0.155, "opponent types, every decision graded vs their exact range", fontsize=15, color=FG)
ax = fig.add_axes([0.70, 0.24, 0.26, 0.56]); ax.set_facecolor("#0d1117")
# exploitation frontier from the Exploit Lab (BTN vs BB SRP river vs Calling Station lock)
risk = [0.02, 0.39, 0.95, 1.55, 2.11, 2.6, 3.05, 3.47, 3.87, 4.32, 5.0]  # from lock.analyze (bench output)
ev = [3.8, 4.03, 4.25, 4.48, 4.7, 4.93, 5.15, 5.38, 5.6, 5.83, 6.05]
ax.plot(risk, ev, color="#7ee2b8", lw=2.4); ax.scatter([0, risk[-1]], [ev[0], ev[-1]], color=["#e6edf3", "#ffd479"], zorder=3, s=40)
ax.text(0.15, ev[0] - 0.05, "GTO", color=FG, fontsize=10, va="top"); ax.text(risk[-1], ev[-1] + 0.12, "max exploit", color="#ffd479", fontsize=10, ha="right")
ax.tick_params(labelsize=9, colors=MUT)
for s in ax.spines.values(): s.set_color(GR)
ax.spines["top"].set_visible(False); ax.spines["right"].set_visible(False)
fig.text(0.70, 0.07, "EV vs a calling station (bb) vs risk", fontsize=11, color=MUT)
fig.text(0.05, 0.03, "github.com/suryaj13/max-exploit", fontsize=11, color=MUT, family="DejaVu Sans Mono")
fig.savefig("assets/banner.png", dpi=100, facecolor="#0d1117")
