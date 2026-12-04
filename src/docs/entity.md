# 类型定义说明

> 原 `src/entity/main.ts` 已随旧版 `components/main.vue` 一起删除。当前类型定义分散在业务模块中，按“谁使用谁定义/导出”的原则组织。

## 类型分布

| 文件 | 主要类型 | 用途 |
|------|----------|------|
| `src/api/host.ts` | `AvailableHostVO`、`OccupiedHostVO`、`HostListPage<T>`、`AvailableHostPage`、`HostStatsQuery`、`HostStatsRaw`、`HostStatsPage`、`HostStatusStats`、`AvailableHostQuery`、`RetryHostQuery` | HOST 接口请求/响应契约（后端字段以 snake_case 为主） |
| `src/components/copilot/context.ts` | `CopilotUserInfo`、`CopilotHostRef`、`CopilotAvailableHost`、`CopilotOccupiedHost`、`CopilotTab`、`PanelApi`、`PanelConfirmOptions`、`PanelResultOptions`、`PanelResultAction` | 面板与页签之间的能力接口与 UI 类型 |
| `src/components/floatButtonContext.ts` | `FloatButtonApi` | 悬浮按钮 tooltip 能力接口 |
| `src/utils/vnc.ts` | `VncConnectionData`、`VncAvailability`、`VncUnavailableReason` | VNC 连接信息与可用性判断 |
| `src/utils/http.ts` | `RequestConfig`、`HttpResponse<T>`、`HttpError` | HTTP 封装类型 |
| `src/utils/notification.ts` | `NotificationType`、`NotificationConfig` | 通知配置 |
| `src/utils/tc.ts` | 无导出接口（`TcUtils` 类内部实现） | TC_ID 监听 |
| `src/pages/Popup.vue`、`tabQuery.vue` | 局部接口（如 `QueryHostItem`） | 仅组件内使用 |

## 使用约定

- 接口响应类型以 `src/api/host.ts` 为唯一来源，页签通过 `PanelApi` 获取数据，不重复定义后端结构。
- 面板内部 UI 类型放 `copilot/context.ts`，通过类型别名复用后端 VO（如 `CopilotAvailableHost = AvailableHostVO`）。
- 跨层级能力统一用 `InjectionKey` + 接口描述（`PanelApi`、`FloatButtonApi`），调用方只依赖接口。
- 请求/响应字段命名保持后端原始风格（snake_case）；仅在 UI 统计展示处做一次映射（`HostStatsRaw` → `HostStatusStats`）。
