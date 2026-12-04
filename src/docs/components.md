# 组件模块

`src/components/` 包含悬浮按钮与 xCopilot 面板两组组件。

## floatButton.vue

悬浮圆钮，固定定位在页面右侧中部，支持拖拽与左右边缘吸附。

- **拖拽实现**：pointer events + `setPointerCapture`，逐帧 `requestAnimationFrame` 写入 `translate3d`，松手后用 CSS 贝塞尔曲线完成吸附（`SNAP_DURATION = 360ms`，容差 `6px`）。
- **Props**：
  - `icon?: string`：按钮图标，默认 `src/img/logo.png`
  - `onClick?: (event: MouseEvent) => void`
  - `onDrag?: (position: { x, y, side }) => void`
  - `onDragEnd?: (position: { x, y, side }) => void`
- **tooltip**：文案、展示时机、计时与中断规则全部内聚在组件内部，默认 `Open panel`；拖拽中隐藏。
- **defineExpose（`FloatButtonApi`）**：
  - `updateTooltip(text?)`：更新文案，空内容回落默认文案
  - `showTooltip(duration, text?, clearAfter?)`：临时展示，重复调用重置计时
  - `resetTooltip(waitForEnd?, interrupt?)`：清空自定义文案；`interrupt` 可立即中断展示
- 卸载时清理 resize、rAF、吸附与 tooltip 定时器。

### floatButtonContext.ts

- `DEFAULT_FLOAT_BUTTON_TOOLTIP = 'Open panel'`
- `FloatButtonApi`：上述三个方法的接口定义
- `FLOAT_BUTTON_API_KEY`：`InjectionKey<FloatButtonApi>`，由 `pages/Main.vue` provide 给子树

## copilot/index.vue（面板外壳）

承载面板容器、头部、页签切换、确认弹窗与 loading/结果浮层。

**Props**

| Prop | 说明 |
|------|------|
| `position?: 'left' \| 'right'` | 面板停靠侧，默认 `right` |
| `user?: string` | 头部用户文案（邮箱） |
| `onShow? / onClose?` | 显示/关闭回调 |
| `state?: string` | 预留 |
| `userState?: 0 \| 1 \| 2` | 0 识别中 / 1 获取失败 / 2 成功（默认 2）；非 2 时三页签统一显示状态卡 |
| `tcId?: string \| null` | 当前选中 TC_ID（面板可见时才同步） |
| `userInfo?: CopilotUserInfo \| null` | 登录用户信息，供接口调用 |
| `userError?: string` | 用户信息失败详情 |

**v-model / 事件**

- `v-model:show`（`defineModel`）控制显隐
- `search` / `host-open` / `retry-user-info` 向上转发

**defineExpose**：`open()`、`close()`、`setTab(tab)`、`confirm(opts)`、`showLoading(text)`、`showResult(opts)`、`hideIndicator()`

**行为**

- 面板显示时 `watch([show, tcId])`：TC_ID 非空自动切到 Let's Test；隐藏期间忽略 TC_ID 变化。
- 面板显示时监听 `ArrowUp/ArrowDown`，滚动 `.panel-body` 内第一个可滚动元素（输入框内不拦截）。
- 页签仅在 `userState === 2` 时挂载，切换页签会重建组件。

### context.ts

- `CopilotTab = 'occupied' | 'available' | 'query'`
- `CopilotUserInfo`、`CopilotHostRef`、`CopilotAvailableHost`（=`AvailableHostVO`）、`CopilotOccupiedHost`（=`OccupiedHostVO`）
- `PanelConfirmOptions`、`PanelResultOptions`、`PanelResultAction`
- `PanelApi`：
  - `confirm(options)` / `showLoading(text?)` / `showResult(options)` / `hideIndicator()`
  - `fetchAvailableHosts({ tcId, lastId?, pageSize, hostname?, status? })`
  - `fetchHostStats({ tcId })`
  - `fetchOccupiedHosts({ cursor, pageSize })`
  - `releaseHost(item)`
  - `connectHost(item)`
- `PANEL_API_KEY`、`PANEL_VISIBILITY_KEY`（面板可见性，`{ visible: Readonly<Ref<boolean>> }`）

## tabHost.vue（My HOST）

- 数据：`PanelApi.fetchOccupiedHosts`（`getRetryList`），`PAGE_SIZE = 50`，游标来自 `data.last_id`，`has_next` 控制是否继续。
- 状态：`loading` / `list` / `error`；滚动距底 ≤24px 自动加载下一页，失败保留游标待下次滚动重试。
- 卡片：TC_ID、状态、Host Name、Used Time、Last Time、Occupy Dur。
- 操作：
  - `Cancel Test`：确认 → `showLoading` → `releaseHost` → 成功提示（4s）并刷新第一页
  - `Remote`：确认 → `connectHost`（不传 `tcId`） → 成功提示（4s）
- 事件：`count-change`（列表 `total`，用于页签徽标）

## tabTest.vue（Let's Test）

- 状态机：`idle` → `selected` / `loading` / `timeout` / `no-match` / `tc-not-detected`
- 数据：
  - `fetchAvailableHosts`（`getAvailableList`，分页 `last_id` + `has_next`，`PAGE_SIZE = 50`）
  - `fetchHostStats`（独立统计接口，首屏与列表并行请求，展示 Free/Occupied/Running/Offline）
- 搜索：HOST 名称输入 + 状态下拉（All/Free/Occupied/Running/Offline），点击 Search 或回车后生效。
- 列表：滚动加载；Running 且占用者是当前用户时显示 `Remote`；Free/Offline 显示 `Start Test`（Offline 禁用）。
- 连接：
  - `Start Test`：确认 → `connectHost({ hostId, hostRecId, host, tcId })` → 成功刷新列表；失败浮层关闭后刷新
  - `Remote`：确认 → 同样 `connectHost`
  - 两者都会先调 `checkVncInstalled()`，未安装/本地组件不可用时直接提示
- 面板可见性：隐藏时仅使在途请求失效；重新显示时清空搜索、分页、列表并重新拉第一页。
- 事件：`user-hint`（顶栏联动文案）
- defineExpose：`setState(next)`、`loadHostList(tcId)`

## tabQuery.vue（Direct Mode）

页签在 `index.vue` 中已隐藏。组件保留完整演示状态机：`input → loading → host-list / no-match / timeout`，使用本地 `demoHosts` 数据，点击 Search 后 1.5s 展示结果。事件：`search`、`host-open`。

## stateCard.vue

通用状态卡，DOM 顺序 `title → reason → media → btn`。

- Props：`img?`、`title?`、`reason?`（`\n` 换行）、`btnText?`、`scan?`（扫描动画）
- 事件：`action`（点击按钮）

## images.ts

面板图片统一入口，全部从 `src/img/` 导入（构建时内联为 data URL）：`imgLogo`、`imgCancelTest`、`imgRemoteConnect`、`imgSuccess`、`imgFail`、`imgNoHost`、`imgSearchAvatar`、`imgTcNotDetected`、`imgNoUser`、`imgTimeout`、`imgNoMatch`。
