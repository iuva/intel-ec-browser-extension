# src 目录说明

本文档说明 `src` 下各目录与文件的职责，与当前代码保持一致。

## 目录结构

```
src/
├── api/                # 接口封装
│   ├── auth.ts         # 用户信息与登录换取
│   └── host.ts         # HOST 列表 / 释放 / 连接 / 统计
├── components/
│   ├── floatButton.vue        # 悬浮圆钮（pointer 拖拽 + 边缘吸附 + tooltip）
│   ├── floatButtonContext.ts  # FloatButton tooltip API 接口与 InjectionKey
│   └── copilot/
│       ├── index.vue     # 面板外壳：头部、页签、确认弹窗、loading/结果浮层、PanelApi
│       ├── context.ts    # PanelApi / PanelVisibilityApi / 共享类型与 InjectionKey
│       ├── tabHost.vue   # My HOST 页签（getRetryList）
│       ├── tabTest.vue   # Let's Test 页签（getAvailableList + stats）
│       ├── tabQuery.vue  # Direct Mode 页签（当前隐藏，保留演示状态机）
│       ├── stateCard.vue # 通用状态卡（空态/失败/无匹配/示例输入）
│       └── images.ts     # 面板图片统一入口
├── img/                # 图片资源（logo、状态插图等）
├── pages/
│   ├── Main.vue        # 内容脚本挂载的组合根
│   └── Popup.vue       # 工具栏弹窗
├── utils/
│   ├── http.ts         # fetch 封装 + proxyFetch（经 background 代理跨域）
│   ├── notification.ts # 全局通知（单例）
│   ├── modal.ts        # 函数式模态框
│   ├── tc.ts           # TC 页面判断 / TC_ID 提取 / TC_ID 监听
│   └── vnc.ts          # RealVNC 检测与调起（background 消息封装）
├── background.ts       # 后台脚本：API 代理、快捷键、VNC native messaging
├── content.ts          # 内容脚本：创建容器并挂载 pages/Main.vue
├── manifest.json       # 扩展清单（含 {{chrome}}/{{firefox}}/{{edge}} 占位符）
├── popup.html          # 弹窗 HTML
├── popup.ts            # 弹窗入口（挂载 Popup.vue）
└── vite-env.d.ts       # Vite 环境类型
```

## 运行链路

1. **内容脚本**：`content.ts` 在 HSDES 页面创建 `#cpu-test-extension-container` 并挂载 [Main.vue](pages/Main.vue)。
2. **组合根**：`Main.vue` 负责用户信息获取、TC_ID 监听（`watchTCID`）、面板显隐与浮钮接线，并把浮钮 tooltip 与面板可见性通过 provide 下发。
3. **面板**：`copilot/index.vue` 通过 `PanelApi` 向页签提供数据与操作能力，页签不直接引用 `api/*`。
4. **请求**：`utils/http.ts` 的 `proxyFetch` → `browser.runtime.sendMessage({type:'apiRequest'})` → `background.ts` 发起 fetch 并回传。
5. **VNC**：页签 → `PanelApi.connectHost` → `api/host.ts` 的 `reportConnect` → `utils/vnc.ts` → background → native host → RealVNC Viewer。

## 约定

- 组件间跨层级能力使用 `provide/inject`，接口与 `InjectionKey` 放在对应 `xxxContext.ts` / `context.ts`。
- 相邻父子组件优先 props/emit；非组件代码显式传参。
- 图片在构建时内联为 data URL（`vite.config.ts` 中 `assetsInlineLimit: 20480`），因此内容脚本可直接引用。
- 组件尺寸以 vh 为主，样式使用 Less + scoped。

## 命令

```bash
pnpm dev:chrome | dev:firefox | dev:edge
pnpm build:dist:chrome | build:dist:firefox | build:dist:edge
pnpm build:chrome | build:firefox | build:edge
pnpm typecheck
pnpm test
```
