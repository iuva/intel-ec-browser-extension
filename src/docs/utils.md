# 工具函数模块

`src/utils/` 提供请求、通知、模态框、TC_ID 监听与 VNC 调用能力。

## http.ts

基于 Fetch 的封装 + 跨域代理。

### proxyFetch（业务实际使用）

```ts
proxyFetch<T>(url, options): Promise<T>
```

- 用 `buildURL(url, defaultConfig.baseURL, options.params)` 拼接地址：相对路径会加上 `VITE_BASE_URL`（回退 `BASE_URL`）；绝对地址原样使用。
- 通过 `browser.runtime.sendMessage({ type: 'apiRequest', url, method, headers, credentials, body })` 交给 background 执行 `fetch`。
- `credentials` 默认 `'omit'`；成功返回 background 回传的 `res.data`，失败 reject `res.error`。
- `api/auth.ts`、`api/host.ts` 均基于此方法，因此接口类型可直接由泛型指定。

### 其他导出

- `get / post / put / patch / del`：标准 fetch 封装（含 30s 默认超时、拦截器），当前业务代码未使用。
- `addRequestInterceptor / addResponseInterceptor / addResponseErrorInterceptor`、`setDefaults`。
- `HttpResponse<T>`、`HttpError`、`RequestConfig` 类型。

## notification.ts

全局通知单例（顶部居中、vh 尺寸、默认 3000ms 自动关闭）。

```ts
import { notify, info, success, warning, error, clearAll } from '/@/utils/notification'

success('VNC connection successful')
error('VNC connection failed', { duration: 5000 })
```

- `NotificationType`：`INFO / SUCCESS / WARNING / ERROR`
- `NotificationConfig`：`type`、`duration`（`0` 表示不自动关闭）、`showClose`、`onClick`
- 容器 `z-index: 9999`，单例在首次使用时初始化 DOM。

## modal.ts

函数式模态框，直接操作 DOM，不依赖组件挂载。

- `showModal(options): Promise<boolean>`：`title`、`msg`、`showConfirm`、`confirmText`、`onConfirm`、`showCancel`、`cancelText`、`onCancel`、`maskClosable`
- `confirm(msg, title?)`：确认框，返回 `Promise<boolean>`
- `alert(msg, title?)`：提示框，返回 `Promise<void>`
- 遮挡层 `z-index: 1000000`，动画与按钮样式内联注入。

## tc.ts

TC（Test Case）页面工具，逻辑来源于旧版 `components/main.vue`。

- `isTC()`：`location.pathname === '/appstore/phoenix/execution'`
- `getTCID()`：仅在存在 `button.selected-check` 时解析；遍历 `.record-hierarchy-container`，用 `/[TC ID\s*([^\]]*)/` 提取第一个非空 ID；无选中或解析不到返回 `null`
- `getCycle()`：读取 URL 的 `cycle` 参数
- `watchTCID(callback, immediate = true)`：
  - 首次（`immediate`）立即回调一次当前结果（含 `null`）
  - 在 `document` 上观察 `childList + subtree + attributes`（`attributeOldValue`，过滤 `class / data-route / href`）
  - 仅当变化涉及 record 容器或选中态（含取消选中）时，100ms 去抖后重新解析
  - 非 TC 页面统一回调 `null`；返回取消监听函数（断开 observer、清理定时器）

## vnc.ts

RealVNC 调用的消息封装。

- 常量：`VNC_CONNECT = 'vncConnect'`、`VNC_CHECK = 'vncCheck'`
- `checkVncInstalled(): Promise<VncAvailability>`
  - 调用 background → native host `check_vnc`
  - 返回 `{ available: true, vncPath }`，或 `{ available: false, reason: 'viewer-not-found' | 'native-host-unavailable' }`；不抛异常
- `connectVnc(data): Promise<void>`
  - `data.ip` 缺失时抛出 `No VNC connection info returned`
  - 发送 `{ type: 'vncConnect', hostInfo: { host: ip, port, password, username } }`
  - background 返回 `success !== true` 时抛出 `error` 文案

## 依赖关系

- `http.ts` 依赖 background 的消息处理；`vnc.ts` 依赖 native host。
- `notification.ts`、`modal.ts` 为独立 DOM 工具，可在任意上下文调用。
- `tc.ts` 仅依赖浏览器 DOM 与 `location`。
