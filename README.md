# 山谷靶场

**[直接进入靶场](https://xdioez.github.io/pubg-range-lab/)**

[![山谷靶场 · 浏览器实测](preview.png)](https://xdioez.github.io/pubg-range-lab/)

独立中文网页，所有计算、设置与训练记录都在浏览器本地完成。场景与模型为原创，无需游戏客户端。推荐桌面版 Chrome 或 Edge，浏览器需启用 WebGL 2。

## 使用

- 左键射击，右键切换开镜，V 或开镜时滚轮切镜，数字 1 到 7 换枪。
- R 换弹，B 切换单发与连发，C 蹲起，A 和 D 横移。
- 减号和等号调整距离，Home 回中，T 重置当轮，Tab 换配件，Esc 暂停。
- 暂停后点左上统计栏复盘，右上距离按钮调整护甲、移速和归零。更换训练配置会开启新一轮。
- 浏览器若不支持原始输入，鼠标可能受系统加速影响。可在设置里按游戏实测行程校准。

## 本地开发

需要 Node.js 22。执行 `npm install`、`npm run build`、`npm test`，然后在项目根目录运行 `python -m http.server 8080 --bind 127.0.0.1 --directory dist`。执行 `node tools/standalone.mjs` 可在上级目录生成独立 HTML。

## 数据与边界

- [PUBG Planet](https://pubgplanet.com/wiki/weapons/m416) 社区快照 Build 27400265，2026-12-21。各枪来源见网页「数据来源」。
- [PUBG Almanac](https://pubg.innerpulse.net/weapons/m416/) 给出射击间隔、换弹、衰减、姿态和配件参数。[官方 41.1](https://www.pubg.com/en/news/9926) 用于核对握把。
- [pubg.gs](https://pubg.gs/weapons/m416/) 提供飞行时间。Beryl 和 Kar98k 的分段表与标称初速有差别，首段由标称初速过渡至 50 米平均速度。其余按区间插值。
- 纸靶六区映射、散布、上跳和回正为模拟。横向、垂直回坐速度字段影响响应时间，不等于每发角度。没有引入瞄准自动化或游戏进程交互。
- 参考 [Swaggy-nick](https://github.com/Swaggy-nick/pubg-aim-trainer/blob/main/pc.html) 的切镜交互、[whj1677](https://github.com/whj1677/pubg-sensitivity-lab) 的跟踪计时、[Lokx-x](https://github.com/Lokx-x/pubg-sensitivity-calculator) 的灵敏度校准思路，以及 [okanon](https://github.com/okanon/pubg-damage-calculator) 的分区计算。代码独立编写。
- 使用 Three.js（MIT）及 Poly Haven（CC0）的 [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy)、[Concrete](https://polyhaven.com/a/concrete)、[Rock Ground 02](https://polyhaven.com/a/rock_ground_02)。
