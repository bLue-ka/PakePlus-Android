# 练一个 · 个人训练本

一个离线可用的健身 App，纯前端、零依赖、数据只存在浏览器本地。

- 动作库自选：90 个常见动作（徒手 / 哑铃 / 弹力带 / 单杠双杠 / 史密斯机 / 绳索龙门架），带肌群、难度、器材、做法提示
- 训练计划自己排：选动作、定组数次数休息、排序、新建/删除训练日，也能一键生成模板再改
- 每日饮食记录：36 种常见食物库 + 自定义食物，按份量算热量与蛋白/碳水/脂肪
- 热量目标自己定：自动按增肌/减脂/维持算，也可以指定缺口/盈余（如每天 −300、+200）或直接写每日热量，蛋白碳水脂肪跟着重新分配
- 训练打卡：逐组记重量次数，自动休息计时，平板支撑等支持计时
- 数据统计：8 周容量、12 周热力图、体重曲线、7 天摄入与蛋白达标天数
- 浅色/深色自动适配，支持导出/导入备份；可装到手机主屏，断网也能用

## 打开方式

- 电脑/手机浏览器直接打开 `index.html`（本地文件即可，不需要服务器）。
- 手机上装到主屏：见下方「放到手机主屏」。

## 放到手机主屏

已经做了 PWA（manifest + 离线缓存 + 图标），只要用 **https 网址** 打开一次，就能装到主屏、断网也能开。

**最省事：Netlify Drop（免费，约 5 分钟）**

1. 电脑打开 <https://app.netlify.com/drop>；
2. 把整个 `app` 文件夹（含 `icons/`）拖进去，等它给出一个 `https://xxxx.netlify.app` 网址；
3. 手机浏览器打开这个网址：
   - iPhone（Safari）：底部「分享」→「添加到主屏幕」；
   - Android（Chrome）：右上角 ⋮ →「安装应用」或「添加到主屏幕」；
4. 之后从主屏图标打开，就是全屏、无地址栏的独立 App，断网也能用。

**GitHub Pages**：新建仓库 → 上传这几个文件 → Settings → Pages → 选 main 分支部署 → 用给出的 `https://用户名.github.io/仓库名/` 打开，再按上面第 3 步加到主屏。

**局域网临时用**：电脑装 Node 后在本文件夹执行 `npx serve .`（或 `python -m http.server 8123`），手机连同一个 Wi-Fi，访问 `http://电脑IP:8123`。这种 http 地址能加主屏，但没有离线缓存（浏览器只在 https/localhost 下启用 Service Worker），适合临时试。

> 数据存在「这个网址」对应的浏览器里：换域名、换浏览器、清缓存都会丢，**先「我的 → 导出备份」**。部署方式不变，数据就一直在。更新代码后重新上传即可；要强制手机刷新缓存，把 `sw.js` 里 `CACHE = 'fitpilot-v1'` 的版本号改一下。

## 文件结构

| 文件 | 说明 |
| --- | --- |
| `index.html` | 页面骨架：顶栏、容器、底部 5 个 tab、两张浮层 |
| `styles.css` | 全部样式与主题变量（浅色/深色两套） |
| `engine.js` | 动作库、食物库、训练方案、时长估算、计划生成、营养目标 |
| `app.js` | 界面渲染、路由、表单、打卡、饮食、统计、导入导出 |
| `manifest.webmanifest` / `sw.js` | 装到主屏用：应用名称图标、离线缓存 |
| `icons/` | 主屏与浏览器图标（192/512/maskable/apple-touch） |
| `tests/engine.test.cjs` | 计划生成 / 营养目标的回归检查 |

## 数据

- 存在 `localStorage`：`fitpilot.v2`（正式数据）、`fitpilot.v1`（旧版迁移用）、`fitpilot.draft.v2`（训练草稿）。
- 换浏览器、换设备、清缓存都会丢，**建议偶尔在「我的 → 导出备份」存一份 JSON**；导入会覆盖当前数据。

数据结构大致是：

```js
profile: { goal, level, equip: [], limits: [], sex, age, height, weight, calorie?: { mode: 'auto'|'delta'|'target', delta, target } }
plan:    { days: [{ id, name, focus, items: [{ exId, sets, low, high, seconds, rest }] }] }
logs:    [{ id, date, dayIndex, name, focus, minutes, sets, items: [...] }]
weights: [{ d: 'YYYY-MM-DD', kg: 72 }]
meals:   { 'YYYY-MM-DD': [{ id, slot, foodId, name, grams, kcal, p, c, f }] }
foods:   [ 自定义食物，每 100g 的 kcal/p/c/f ]
```

## 自定义

- **加动作**：`engine.js` 的 `EXERCISES`，字段 `id/name/group/equip/level/mode/avoid/cue`，`mode: 'time'` 表示计时类动作。加完自动出现在选择器里。
- **加食物**：`engine.js` 的 `FOODS`（每 100g），或在 App 里「我的 → 我的食物 → 添加」。
- **改模板/组次**：`engine.js` 的 `TEMPLATES`（2/3/4/5 天分化）与 `prescription()`（目标 × 水平决定组数次数休息）。
- **改颜色**：`styles.css` 顶部 `:root` 变量与 `prefers-color-scheme: dark` 段。

## 自检

装 Node 的话，可以跑一下引擎回归检查：

```bash
node tests/engine.test.cjs
```

最后一行打印 `FAILS 0` 就说明通过。

## 注意

计划和热量都是按常见经验做的估算（Mifflin-St Jeor 基础代谢 × 活动系数），不构成医疗建议；有伤或基础病请先咨询医生或康复师。
