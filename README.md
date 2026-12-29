# 山谷靶场

**[直接进入靶场](https://xdioez.github.io/pubg-range-lab/)**

[![山谷靶场 · 浏览器实测](preview.png)](https://xdioez.github.io/pubg-range-lab/)

独立中文网页，所有计算、设置与训练记录都在浏览器本地完成。场景与模型为原创，无需游戏客户端。推荐桌面版 Chrome 或 Edge，浏览器需启用 WebGL 2。

## 开始训练

- **听声辨位**。戴好立体声耳机，从八个方向选择脚步或枪声。每轮 10 题，显示方向误差和反应时间。空格重听，回车下一题。声音由浏览器合成。
- **移动靶**。单击轨迹名称设置匀速折返、急停变向或短距摆身。可调速度，自由练习或限时 30、60 秒。跟枪覆盖率是准星停在靶面的时长占比，命中则取子弹到达时的靶位。保持靶距、速度、轨迹、时长、护甲和归零条件相同，可对比连续两轮限时成绩。
- **实战训练**。两波共 5 名红队训练员，在 10 至 50 米间选择射道。橙色提示代表对方即将开火。用 C 蹲在掩体后或 A / D 横移。可见范围和实际枪线分别计算，掩体可从两个方向挡住射击。对手动作、血量和伤害是本靶场的练习规则。
- **枪械与配装**。点击左下角或按 Tab 选择武器。按各枪能安装的部件组合预设，可保存 3 套，按 Shift + 1 / 2 / 3 调取。数字 1 至 7 切换最初七把枪。换枪或改装后开始新一轮。
- **复盘**。Esc 暂停，点击左上统计栏查看弹着图。有效样本满 8 发后，按跟枪横偏或一组连射前后半段的弹着差给出提示。12 厘米是练习提示阈值。墙面阻挡和超射程的弹着排除在这些判断之外。

| 操作 | 键位 |
|---|---|
| 射击、切换开镜 | 左键、右键 |
| 第一与第三人称、左肩与右肩 | F、Q / E |
| 切镜、换弹、切换射击模式 | V 或开镜滚轮、R、B |
| 蹲起、横移 | C、A / D |
| 调整距离、回中、重新开始 | 减号与等号、Home、T |
| 打开配装、暂停 | Tab、Esc |

## 枪库与校准

本版采用端游大逃杀常规枪械口径。13 把突击步枪、9 把冲锋枪、8 把射手步枪、6 把狙击步枪、4 把轻机枪、5 把霰弹枪和 8 把手枪，共 53 把。另有 UZI Pro 变体、两把弩和 3 把练习道具枪，合计 59 个可选条目。M79、信号枪和电击枪只在纸靶场模拟道具效果。未纳入特殊活动变体、迫击炮和铁拳火箭筒。同类武器共用部分几何外观。

- 50 把武器可查到横向后坐曲线，用于控制相对变化。其余按速度等字段估算。未获得完整的官方逐发角度表。选枪后打开「校准后坐力」，按实测分别调首发上跳、连续上跳和水平偏移，设置逐枪保存在本机。
- 设置里可以按常规视角转一圈的实际鼠标行程校准。浏览器原始输入、分辨率和系统加速可能影响手感。
- [MG3](https://pubg.com/zh-cn/news/4744) 高速档采用发布时的 990 发/分，常速档按[社区记录](https://pubg.gs/weapons/mg3/)取 700。[DBS](https://pubg.com/zh-cn/news/7810) 在每两发后加入 0.45 秒泵动。弩按[官方 44.2](https://pubg.com/zh-cn/news/11419) 更新。霰弹单次计命中，伤害按各颗弹丸累计。

## 本地开发

需要 Node.js 22。执行 `npm install`、`npm run build`、`npm test`，然后在项目根目录运行 `python -m http.server 8080 --bind 127.0.0.1 --directory dist`。执行 `node tools/standalone.mjs` 可在上级目录生成独立 HTML。

## 数据与边界

- 最初七把枪的基础数据采用 [PUBG Planet](https://pubgplanet.com/wiki/weapons/m416) 社区快照 Build 27400265，2026-12-21。各枪来源见网页「数据来源」。
- [PUBG Almanac](https://pubg.innerpulse.net/weapons/m416/) 给出射击间隔、换弹、衰减、姿态和配件参数。[官方 41.1](https://www.pubg.com/en/news/9926) 用于核对握把。
- [pubg.gs](https://pubg.gs/weapons/m416/) 提供飞行时间。Beryl 和 Kar98k 的分段表与标称初速有差别，首段由标称初速过渡至 50 米平均速度。其余按区间插值。
- 纸靶六区映射、散布、上跳和回正为模拟。横向、垂直后坐速度字段影响响应时间，不等于每发角度。没有引入瞄准自动化或游戏进程交互。
- 参考 [Swaggy-nick](https://github.com/Swaggy-nick/pubg-aim-trainer/blob/main/pc.html) 的切镜交互、[whj1677](https://github.com/whj1677/pubg-sensitivity-lab) 的跟踪计时、[Lokx-x](https://github.com/Lokx-x/pubg-sensitivity-calculator) 的灵敏度校准思路，以及 [okanon](https://github.com/okanon/pubg-damage-calculator) 的分区计算。代码独立编写。
- 使用 Three.js（MIT）及 Poly Haven（CC0）的 [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy)、[Concrete](https://polyhaven.com/a/concrete)、[Rock Ground 02](https://polyhaven.com/a/rock_ground_02)。
