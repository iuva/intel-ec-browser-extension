# 源代码文档索引

## 文档目录

- [README.md](README.md) - `src` 目录结构与运行链路
- [api.md](api.md) - 接口封装（auth / host）
- [components.md](components.md) - 组件（悬浮按钮 / Copilot 面板 / 页签）
- [entity.md](entity.md) - 类型定义分布（`entity/` 目录已移除）
- [utils.md](utils.md) - 工具函数（http / notification / modal / tc / vnc）
- [pages.md](pages.md) - 页面组件（Main / Popup）
- [important-files.md](important-files.md) - 根级文件（background / content / manifest / popup）

## 架构概览

```
┌──────────────────────────── 内容脚本（HSDES 页面） ────────────────────────────┐
│ content.ts                                                                     │
│   └─ pages/Main.vue（组合根）                                                   │
│        ├─ utils/tc.ts  watchTCID ──► tcId                                      │
│        ├─ components/floatButton.vue（拖拽 / 吸附 / tooltip）                    │
│        └─ components/copilot/index.vue                                         │
│             ├─ tabHost.vue    ── PanelApi.fetchOccupiedHosts / releaseHost     │
│             ├─ tabTest.vue    ── PanelApi.fetchAvailableHosts / fetchHostStats │
│             ├─ tabQuery.vue   （页签隐藏，演示状态机）                            │
│             └─ context.ts     ── PanelApi / PanelVisibilityApi                 │
└───────────────────────────────┬───────────────────────────────────────────────┘
                                │ browser.runtime.sendMessage
                                ▼
┌──────────────────────────── 后台 background.ts ────────────────────────────────┐
│ apiRequest（跨域 fetch 代理） │ getToggleShortcut │ vncConnect │ vncCheck       │
└───────────────────────────────┬───────────────────────────────────────────────┘
                                │ connectNative('com.realvnc.vncviewer')
                                ▼
                    native-host（realvnc_launcher.py → RealVNC Viewer）
```

## 数据流

1. 用户操作 → 页签组件 → `PanelApi` → `api/host.ts` → `proxyFetch` → background → 后端。
2. 后端响应 → background → `proxyFetch` → 页签状态更新。
3. 连接 HOST：`reportConnect` 取连接信息 → `utils/vnc.ts` → background → native host → RealVNC Viewer。
4. TC_ID 变化：`utils/tc.ts` 的 MutationObserver → `Main.vue` → Copilot props → Let's Test 重新加载。

## 维护约定

- 文档与代码同步更新；接口字段以 `src/api/host.ts` 类型为准。
- 组件能力通过 `InjectionKey` 暴露，见 [components.md](components.md)。
- 历史实施方案记录位于仓库 `.trae/documents/`，属于过程文档，不代表当前代码状态；以本目录文档与代码为准。
