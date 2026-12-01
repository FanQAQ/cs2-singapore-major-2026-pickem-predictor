# 新加坡 Stage 3 · 两种末场结果下的预测

12 月 1 日北京时间 21:52，PGL 已确认 Stage 2 的前 32 场。此时 Nemiga 和 100 Thieves 已晋级，NAVI 对 The MongolZ 的系列赛仍在进行。以下两份条件预测于北京时间 21:55:59 一起封存。每份只假定指定队赢下这场 BO3，未使用局中比分、地图分差或任何 Stage 3 结果。[32 场输入](results-input.json) · [PGL 赛果](https://news.pglesports.com/api/groupStageEndpoint?stage=2) · [完整预测与两套胜率矩阵](scenarios.json)

| 末场晋级队 | 3–0 | 3–1 或 3–2 | 0–3 | 主种子独立模拟过关率 |
| --- | --- | --- | --- | ---: |
| NAVI | Aurora、FUT | MOUZ、Vitality、FURIA、Spirit、BB TEAM、Falcons | NiP、Astralis | 13.44% |
| The MongolZ | Aurora、FUT | MOUZ、Vitality、FURIA、Spirit、BB TEAM、Falcons | NiP、The MongolZ | 15.41% |

## 如何用前两阶段的比赛

赛前基础取自 11 月 2 日 Valve 全球积分、赛区实力、PGL 报名首发和原模型的 948 场训练样本。近 90 天的同核心战绩、对手强弱和净胜回合均沿用原模型的特征处理。Vitality 启用 apEX、Legacy 启用 ksloks，两队与积分名单各重合四名选手，另六支直邀队均为五人全同。[八队的积分、首发及特征](direct.json) · [PGL 报名名单](https://news.pglesports.com/news/1794219566606-pgl-major-singapore-2026-team-rosters) · [Valve 固定版本](../singapore_stage2/valve-snapshot.md)

先比较 Stage 1 实际系列赛胜场与赛前胜率计算的预期胜场，复原 Stage 2 已封存矩阵。Stage 2 各场再与这套已包含 Stage 1 经验的赛前矩阵比较。每队第二步对数胜算的增量为第二阶段的加权胜场残差，除以 5 加上两个阶段累计概率方差。两队交手时，对数胜算加上各自增量之差。每场只计一次，至少三名首发相同才继承该场，权重为相同首发人数除以五。模型以赛会名单识别本届核心。候选晋级队另核对了 Stage 2 实打记分板。[Stage 1 封存胜率](../forecast_archive/singapore-stage1-region-vrs-2026-11-21.json) · [Stage 2 封存胜率](../forecast_archive/singapore-stage2-2026-11-27.json) · [实打阵容抽核](lineup-check.json)

FUT 三战全胜，这三个对手在 Stage 2 开赛前合计只对应 1.87 个预期胜场。FUT 的 Stage 3 首轮对 MOUZ 从 40.9% 升至 45.7%。NiP 在两个阶段分别打出 3–0、3–1。在 NAVI 晋级的情景，NiP 对 FURIA 的胜率从 39.9% 升至 47.7%；蒙古晋级时，因难度分变化，NiP 与 The One 对调第 11、12 号种子，NiP 对 Aurora 的胜率从 38.5% 升至 46.2%。每个情景内，加不加前两阶段表现最终选出的分组十格相同。

## 为什么 NiP 仍被选进 0–3

Stage 3 全部打 BO3，首轮按种子上下半区相配，后续按该届瑞士轮重排。沿用此前确定的分组填法，将 16 队按直邀和上一阶段晋级分为两组；在各组内按 Valve 积分排名，结合往届同组相近名次的成绩与本届模拟次数，为 2＋6＋2 个位置统一选队。训练资料来自本届之前已完赛的八个 Major 阶段，较早结束的本届比赛只用来修正单场胜率及确定种子。[填卡代码](../final_card/rules.js) · [历史适用条件](../final_card/README.md)

分组先验让 NiP 在两种情景都被填入全败位，实际模拟全败概率只有 12.5%／13.0%。以 NAVI 晋级为例，Legacy、100 Thieves 的全败概率分别为 21.1%、19.9%。同一胜率下，项目原有的普通填法模拟过关约 18.0%／19.1%，比两份正式分组预测高；旧届真实成绩与这次模拟倾向不同。原文件的 `card` 是正式分组预测，`baseCard` 在相同种子下移除本届胜负修正，`standardCard` 在相同更新胜率下改用原填法。每种情景以三组种子复核，每种子 12,000 条选卡路径、另 12,000 条独立验证路径，基线与更新版配对使用相同随机数。

## 三届正式 Stage 3 回放

用前两阶段表现修正胜率前后，三组种子的逐届结果均为奥斯汀 5 格、布达佩斯 3 格、科隆 5 格，合计 **2/3 届过关、13/30 格**。59 场 BO3 的 Brier 误差从 0.2397 降到 0.2355，40 场 BO1 从 0.2185 升到 0.2195。奥斯汀与布达佩斯按当届真实混合赛制回放，科隆为全 BO3。这三届此前均用于开发填卡方法。跨阶段修正的历史核验在本次条件预测封存之后完成。[逐届、逐种子统计](historical.json)

在仓库根目录运行以下命令可复核输入与预测。封存件使用独占写入；`--check` 从头重算并比较全部字段。

```sh
python singapore_stage3/prepare.py --check
node singapore_stage3/forecast.cjs --check
node singapore_stage3/check-history.cjs --check
```
