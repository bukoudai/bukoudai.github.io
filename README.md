# 妖精布口袋的小站

纯静态个人站，首页是奶油纸 + 墨线 + 硬投影的布口袋作品橱窗，三个功能放在二级页面：

全站主导航统一为「首页 / 听歌 / 年度回顾」；两份年度报告在页内用「和 AI 的一年（2026）↔ 2017–2026 听歌 / 游戏 / B站」页签互跳，旧链接 `/sing/`、`/report/`、`/chronicle/` 全部保留。

- 首页：`index.html`（白话定位、素布袋静物点击抽签、20 秒副歌橱窗试听、年报橱窗、年度回顾入口条、随手记、夜猫子夜色皮肤、「在吗」彩蛋；无跑马灯，主色为奶油纸 / 墨线 / 珊瑚红 / 暖黄）
  - 换「随手记」便签文案：直接搜 `index.html` 里的注释 `口袋杂物间：以后想换碎片`，只改三个 `.note-card` 内的文字即可。
  - 换「掏口袋」签文：改 `index.html` 脚本里的 `pool` 数组（`title` / `sub` / `stamp`，带 `url` 的签会显示「看年度数据 / 查看详情」跳转按钮，可带 `#game` / `#video` 锚点）。
  - 夜猫子皮肤：点右上角时钟按钮切换，偏好存 `localStorage`（`bk-home-night`），首页与年度档案页共享。
- `/sing/`：《旗帜上的中国》歌词播放器（双音轨三模式：原唱 / 伴奏 / 清唱、3–9 句可调逐字填色歌词（默认 7 句）、点击跳句、歌词区上下拖动调进度、设置持久化、真实全屏演出模式）
- `/report/`：2026 与 AI 相处的年报（30 秒速览、成绩单、情绪曲线、典型瞬间、年度画像、口头禅、信件与海报；图片外联在 `report/assets/`，海报原图为 `poster-full.jpg` 约 522KB）
- `/chronicle/`：《口袋里的年度档案》2017–2026（**除 AI 年报外五份报告合一**：网易云十年、QQ 音乐 2026、Poweramp 本地曲库、小黑盒游戏年报、B站年度报告；含十年年度歌手切换、熬夜记录、关键词演变、本地曲库、游戏月柱图、B站兴趣六边形与标签榜、六条数据联动；长尾明细用原生 `<details>` 折叠按需展开）。数据与页面分离，改 `chronicle/data.js` 即可更新内容；支持 `?year=2024` 直达年份、`#game` / `#video` / `#links` 直达章节。封面图在 `chronicle/assets/*.webp`。

性能约定：大图一律外联并优先 webp/jpg（海报 2.5MB PNG 已压到 522KB JPG，封面 740KB 已压到 448KB webp）；首页副歌试听使用媒体片段 URI `vocal.m4a#t=64.74,85.39`，浏览器只缓冲副歌区间，不支持片段的浏览器自动回退整段加载；顶栏不使用 `backdrop-filter` 毛玻璃，避免滚动重绘；所有图片按需 `loading="lazy"`。

线上入口：`https://www.bkoudai.com/`（GitHub Pages，`master` 分支根目录）。

## 运行

直接双击 `sing/index.html`（播放器）、`report/index.html`（AI 年报）或 `chronicle/index.html`（年度档案）即可离线使用（Chrome / Edge / Safari 较新版本）。也可以起一个本地静态服务：

```bash
python3 -m http.server 8080
# 打开 http://localhost:8080/
```

- 在线（http/https）时音量、静音、交叉淡化和轻伴奏走 Web Audio 增益，兼容 iOS 上 `audio.volume` 只读的问题。
- `file://` 直接打开时自动回退到 `<audio>.volume`；背景图存 IndexedDB 失败时会提示，仅本次有效。
- 两轨约 50 ms 的实测偏差按产品决定忽略，播放时始终使用同一时间，不做偏移补偿。

## 目录

```
index.html              首页（作品入口）
sing/index.html         歌词播放器二级页（从原根目录迁移，资源路径改为 ../assets/...）
report/index.html       2026 年度个人报告二级页（样式与脚本内联，图片外联在 report/assets/）
chronicle/index.html    年度档案二级页（2017–2026，五份报告合一，与 data.js 分离）
chronicle/data.js       年度档案数据（十年听歌、游戏、B站、跨报告联动）
chronicle/assets/       年度报告封面图（6 张 webp）
assets/css/app.css      主题令牌、布局、歌词、控件、抽屉与响应式
assets/js/timeline.js   歌词与逐字时间（由 tools/build_timeline.py 生成）
assets/js/store.js      偏好与背景图存储
assets/js/engine.js     双轨播放、时钟、三模式、增益、循环、四拍提示
assets/js/lyrics.js     多行歌词、逐字填色、平滑换句、点击/拖动识别
assets/js/settings.js   设置抽屉表单
assets/js/app.js        页面整合、进度条、快捷键、全屏演出模式
assets/audio/           vocal.m4a（原唱 AAC192）、accompaniment.m4a（伴奏）
tools/lyrics.lrc         LRC 源文件（51 句行级时间戳，来自《旗帜上的中国 - 青士.lrc》）
tools/rhythm.json         按简谱转写的 51 句逐字拍数（四分音符 = 1）
tools/from_lrc.py        LRC + rhythm.json → score.json
tools/build_timeline.py  score.json → assets/js/timeline.js
tools/score.json         LRC 展开后的歌词、句边界与逐字权重
tools/calibrate.html     本地时间轴听校页
```

## 逐字时间轴：来源与听校

当前 `assets/js/timeline.js` 的**句起点直接来自 `tools/lyrics.lrc`**，共 51 句（LRC 把原型中的“十八洞村的梯田 / 抗洪的堤坝”等三组短句各并成了一行，结尾也按 LRC 修正为“你永远在我们前行的路上”）。LRC 只有行级时间戳，所以：

- 每句起点使用 LRC 原始时间，不做偏移；
- 每句结束时间取“字数估算”和“简谱拍数 × 0.5s（♩=120）”的较大值，并以下一句起点前 0.2s 封顶，避免跨小节长音被提前截断；最后一句结束在 251.0s（此时音频进入纯器乐尾声）；
- 句内每个字的时长按 `tools/rhythm.json` 的简谱拍数分配：四分音符 = 1 拍、八分 = 0.5、十六分 = 0.25，附点、延音线和跨小节连音已合并到对应字；休止符不占字的时间；
- 副歌重复段共用同一套节奏（9–12、13–16、17–20 分别复用到后续副歌），第 48 句“你永远在我们前行的路上”和尾声单独转写；
- 因此句边界与 LRC 对齐、句内节奏与简谱对齐；绝对时间仍受每句总时长归一化和录音实际速度变化影响，不保证误差 ≤ 0.1s。

听校流程：

1. 启动本地服务：`python3 -m http.server 8080`。
2. 打开 `http://localhost:8080/tools/calibrate.html`，逐句试听。可拖动波形上的黄色句起点标记，或选中某句后“取当前时间为起点/终点”；“拍点吸附”会按 0.5 s 拍格取点。
3. 句内个别字明显不准时，调整该句的“逐字权重”（逗号分隔，长音调大）。
4. 点“导出校准 JSON”，保存为 `calibrated-timeline.json`。
5. 合并并校验：

```bash
python3 tools/build_timeline.py calibrated-timeline.json
```

脚本会检查句不重叠、字时间单调；单个字时长超出 0.15–3.0s 只打印提示（简谱里的长音会超过 3s、十六分音符会短于 0.15s）。结构校验全部通过后才重写 `assets/js/timeline.js`，然后把更新后的 `timeline.js` 提交。

如果换用新的 LRC，先重建种子再校验：

```bash
python3 tools/from_lrc.py       # 读取 tools/lyrics.lrc 与 tools/rhythm.json，重写 tools/score.json
python3 tools/build_timeline.py # 校验并重写 assets/js/timeline.js
```

> 后续若拿到正式打点数据，只需按同样结构替换 `assets/js/timeline.js`，播放器代码不用改。数据字段遵循 PRD §8.1：`title / duration / offsetVocalMs / lines[].{id,text,start,end,chars[]}`，标点不进入 `chars`。

## 偏好与隐私

- 模式、清唱子模式、循环、音量、背景、歌词颜色、字体字号、展示句数存 `localStorage`（键 `bk-flag-player-prefs-v1`）。
- 背景图片压缩到长边 ≤ 2560 px、JPEG 0.85 后存 IndexedDB（库 `bk-flag-player`）；不上传。
- 清除浏览器数据会回到默认设置，不影响使用。

## 历史与部署

- 旧个人站代码已删除，但历史保留在 git 中，标签 `archive/old-site-20261217` 指向替换前提交；需要时可用 `git checkout archive/old-site-20261217 -- <路径>` 取回。
- `CNAME` 与 `WW_verify_mpa72FIr1NqLus5g.txt` 保留，用于自定义域名和校验。
- 推送到 GitHub 的 `master` 分支后由 Pages 发布；不要在本地用 `--force` 覆盖历史。
