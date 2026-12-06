# Antigravity 节日效果（Seasonal Touches）源码备份

- **提取来源**：Google Antigravity `v2.38.0` 渲染进程 `main.js`（偏移约 `9728000`–`9738000`）
- **备份时间**：2026-12-06
- **文件清单**：
  - `antigravity-v2.38.0-holiday-raw.js`：从 `main.js` 完整截取的原始混淆代码（13,953 字节）。
  - `antigravity-v2.38.0-holiday-readable.js`：按语法结构换行后的可读版本。
  - `antigravity-holiday-snow.user.js`：基于官方核心算法改写的**无日期限制通用油猴脚本**（支持任意网页与主流 AI 聊天站点）。

---

## 一、官方过期限制（为何需要备份）

官方源码中的 `JDd` 函数硬编码了生效窗口：

```js
function JDd(a = new Date()) {
  var b = a.getFullYear(), c = a.getMonth();
  a = a.getDate();
  return (b === 2026 && c === 11) || (b === 2027 && c === 0 && a === 1);
}
```

即 **2026 年 12 月 1 日至 2027 年 1 月 1 日**。过了 2027-01-01，或官方在后续版本移除该功能后，界面上的节日效果会自动消失。

---

## 二、包含的两大核心视觉效果

### 1. 卡片边缘冰霜（`holiday-frost-overlay`）
- 在输入框卡片**右上角**（主冰霜）与**左下角**（36% 比例副冰霜）用 Canvas 2D 程序化绘制：
  1. **冷雾径向渐变**（`hazeRgb`）
  2. **1300 颗冰晶微粒**（`specks`，8 级透明度分桶绘制）
  3. **递归分形冰花枝杈**（`WDd`，沿卡片圆角边缘生长）
  4. **圆角高光冰边**（自动读取宿主 `borderTopRightRadius` / `borderBottomLeftRadius`）
- **打字融霜联动**：`grow = 1 - min(1, max(0, textLen) / 24) * 0.94`，输入文字越多冰霜越平滑退去，清空后重新缓慢结晶。
- 支持深色（`NDd`）与浅色（`ODd`）两套配色。

### 2. 顶部飘雪 + 动态积雪堆 + 扬雪粒子（`holiday-snow-overlay`）
- 在输入框上方 `101px` 处挂载宽 `width + 32`、高 `124px` 的 Canvas：
  1. **34 片飘落雪花**：带正弦摆动、下落速度、随机大小和柔和淡入淡出。
  2. **高斯核真实积雪脊（Snow Drift）**：雪花落到输入框顶边时，使用 `0.3 * r * exp(-D^2 / 8)` 累加积雪高度（最高 `5.5px`），两侧按圆角弧度自然下弯收口。
  3. **打字 & 发送扬雪互动（`puff`）**：
     - 持续打字（90ms 节流）：轻微抖落积雪并扬起 5 颗雪粉粒子（`puff(5, 0.74)`）。
     - 发送消息（字数从 `>= 2` 归零）：整条积雪化作 22 颗漫天飞舞的雪粉粒子（`puff(22, 0.04)`），随后新雪继续飘落堆积。
- 自带 `ResizeObserver`、`IntersectionObserver`（视口外暂停）与 `visibilitychange`（切后台暂停）性能优化。

---

## 三、未来官方移除后的恢复方式

如果 Antigravity 未来版本移除了节日效果，有两种恢复方式：
1. **直接将 `antigravity-holiday-snow.user.js` 中的核心渲染引擎移植进 `Antigravity-Hans/resources/src/runtime/engine.js`**，挂载目标固定为 `#antigravity\.agentSidePanelInputBox`，即可在 Antigravity 客户端内永久恢复一模一样的冰霜 + 飘雪 + 积雪效果。
2. 在浏览器端直接安装 `antigravity-holiday-snow.user.js` 到 Tampermonkey / Violentmonkey，即可在任何网页（包括 Antigravity Web、ChatGPT、Claude、Gemini、DeepSeek 等）上永久使用。
