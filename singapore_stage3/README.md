# 新加坡 Stage 3 · NAVI 晋级后的预测

12 月 1 日，NAVI 在 Stage 2 末场以 **2–1** 击败 The MongolZ，以 **3–2** 晋级，成为 Stage 3 第 16 号种子。Stage 2 两份封存预测各命中 **6/10**。分组正式预测与热门换位对照在实际阵容下的十格如下。[官方赛果快照](../forecast_archive/prospective/results/pgl-stage2-2026-12-01.json) · [Stage 2 逐格成绩](../dist/forecasts/singapore-stage2-scores-2026-12-01.json)

| 填法 | 3–0 | 3–1 或 3–2 | 0–3 | 三组模拟平均过关率 |
| --- | --- | --- | --- | ---: |
| 分组 · 正式封存 | Aurora、FUT | MOUZ、Vitality、FURIA、Spirit、BB TEAM、Falcons | NiP、Astralis | 13.38% |
| 热门换位 | MOUZ、Vitality | FURIA、Aurora、Spirit、BB TEAM、Falcons、FUT | NiP、Astralis | 15.19% |

**预测时间与计分。** 北京时间 12 月 1 日 21:52，PGL 已确认 Stage 2 的前 32 场。NAVI 对 The MongolZ 的比赛仍在进行，两种胜负下的分组预测于 21:55:59 一起封存，每份仅假定对应队伍赢下末场。系列赛结束后采用 NAVI 分支，赛后据此计分。蒙古队晋级的假设保存在原文件中，供复现实验。[32 场输入](results-input.json) · [两种情景的封存原件](scenarios.json) · [换位计算](sweep-slots.json)

## 如何用前两阶段的比赛

赛前基础取自 11 月 2 日 Valve 全球积分、赛区实力、PGL 报名首发和原模型的 948 场训练样本。近 90 天的同核心战绩、对手强弱和净胜回合均沿用原模型的特征处理。Vitality 启用 apEX、Legacy 启用 ksloks，两队与积分名单各重合四名选手，另六支直邀队均为五人全同。[八队的积分、首发及特征](direct.json) · [PGL 报名名单](https://news.pglesports.com/news/1794219566606-pgl-major-singapore-2026-team-rosters) · [Valve 固定版本](../singapore_stage2/valve-snapshot.md)

先比较 Stage 1 实际系列赛胜场与赛前胜率计算的预期胜场，复原 Stage 2 已封存矩阵。Stage 2 各场再与这套已包含 Stage 1 经验的赛前矩阵比较。每队第二步对数胜算的增量为第二阶段的加权胜场残差，除以 5 加上两个阶段累计概率方差。两队交手时，对数胜算加上各自增量之差。每场只计一次，至少三名首发相同才继承该场，权重为相同首发人数除以五。模型以赛会名单识别本届核心。候选晋级队另核对了 Stage 2 实打记分板。[Stage 1 封存胜率](../forecast_archive/singapore-stage1-region-vrs-2026-11-21.json) · [Stage 2 封存胜率](../forecast_archive/singapore-stage2-2026-11-27.json) · [实打阵容抽核](lineup-check.json)

FUT 三战全胜，这三个对手在 Stage 2 开赛前合计只对应 1.87 个预期胜场。FUT 的 Stage 3 首轮对 MOUZ 从 40.9% 升至 45.7%。NiP 在两个阶段分别打出 3–0、3–1。在 NAVI 晋级的情景，NiP 对 FURIA 的胜率从 39.9% 升至 47.7%；蒙古晋级时，因难度分变化，NiP 与 The One 对调第 11、12 号种子，NiP 对 Aurora 的胜率从 38.5% 升至 46.2%。每个情景内，加不加前两阶段表现最终选出的分组十格相同。

## 为什么 NiP 仍被选进 0–3

Stage 3 全部打 BO3，首轮按种子上下半区相配，后续按该届瑞士轮重排。沿用此前确定的分组填法，将 16 队按直邀和上一阶段晋级分为两组；在各组内按 Valve 积分排名，结合往届同组相近名次的成绩与本届模拟次数，为 2＋6＋2 个位置统一选队。训练资料来自本届之前已完赛的八个 Major 阶段，较早结束的本届比赛只用来修正单场胜率及确定种子。[填卡代码](../final_card/rules.js) · [历史适用条件](../final_card/README.md)

分组先验让 NiP 在两种情景都被填入全败位，实际模拟全败概率只有 12.5%／13.0%。以 NAVI 晋级为例，Legacy、100 Thieves 的全败概率分别为 21.1%、19.9%。同一胜率下，项目原有的普通填法模拟过关约 18.0%／19.1%，比两份正式分组预测高；旧届真实成绩与这次模拟倾向不同。原文件的 `card` 是正式分组预测，`baseCard` 在相同种子下移除本届胜负修正，`standardCard` 在相同更新胜率下改用原填法。每种情景以三组种子复核，每种子 12,000 条选卡路径、另 12,000 条独立验证路径，基线与更新版配对使用相同随机数。

## 为什么换成 Vitality 和 MOUZ 填 3–0？

在 NAVI 晋级的分支，原始模拟给 Vitality、MOUZ、FUT、Aurora 的 3–0 概率分别为 22.5%、21.7%、15.3%、15.1%。封存的分组算法对同一组相邻实力名次的往届赛果赋权，再按十格预期命中数分配位置。这四队的分组估计里，往届加权记录占约 84%–89%。其中只有科隆第三阶段是与本届相同的全 BO3。历史上强队也常以 3–1、3–2 晋级，比如前三届第三阶段中，按 Valve 积分排在前二的直邀队，六个队次里五次普通晋级、一次全胜。

本次只把原来八个晋级选择中 3–0 概率最高的两队放入全胜位，其余六支填普通晋级，两支全败队沿用原预测。两个分支都选出 MOUZ 和 Vitality，Aurora 和 FUT 随之移入普通晋级。每个分支用三组独立随机种子、每组 12,000 条共同路径比较：

| Stage 2 末场晋级队 | 原分组 ≥5/10 | 热门换位 ≥5/10 | 差值 |
| --- | ---: | ---: | ---: |
| NAVI（实际晋级） | 13.38% | 15.19% | +1.82 个百分点 |
| The MongolZ（赛前假设） | 14.88% | 16.33% | +1.45 个百分点 |

三组种子中两个分支的过关率都向上。按同一换位规则重放旧赛事，奥斯汀、布达佩斯、科隆分别从 5、3、5 格变为 5、3、4 格。网页提供这套换位方案供提交前比较，赛后正式成绩沿用最初的封存。每格的实际贡献取决于其他九格是否已经命中四格，所以单队全胜概率的排序也不能保证整张预测最优。[逐种子、逐届分数与固定八队的 28 种分配实验](sweep-slots.json)

## 三届正式 Stage 3 回放

用前两阶段表现修正胜率前后，三组种子的逐届结果均为奥斯汀 5 格、布达佩斯 3 格、科隆 5 格，合计 **2/3 届过关、13/30 格**。59 场 BO3 的 Brier 误差从 0.2397 降到 0.2355，40 场 BO1 从 0.2185 升到 0.2195。奥斯汀与布达佩斯按当届真实混合赛制回放，科隆为全 BO3。这三届此前均用于开发填卡方法。跨阶段修正的历史核验在本次条件预测封存之后完成。[逐届、逐种子统计](historical.json)

在仓库根目录运行以下命令可复核输入与预测。封存件使用独占写入；`--check` 从头重算并比较全部字段。

```sh
python singapore_stage3/prepare.py --check
node singapore_stage3/forecast.cjs --check
node singapore_stage3/check-history.cjs --check
node singapore_stage3/sweep-slots.cjs --check
```
