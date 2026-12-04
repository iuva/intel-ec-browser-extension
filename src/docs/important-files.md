# 根级重要文件

## background.ts

扩展后台脚本（Chrome/Edge 为 service worker，Firefox 为 background scripts）。

### 消息处理（`browser.runtime.onMessage`）

| 消息类型 | 行为 |
|----------|------|
| `getToggleShortcut` | 返回 `browser.commands.getAll()` 中 `toggle-copilot` 的 `shortcut`（空字符串表示未注册） |
| `apiRequest` | 按 `{ url, method, headers, credentials, body }` 发起 fetch；`POST/PUT/PATCH` 才附带 body；响应 JSON 中 `code` 非 200 或 HTTP 非 2xx 时返回 `{ success: false, error }`，成功返回 `{ success: true, data }` |
| `vncConnect` | 生成 `.svn` 内容并通过 native host 的 `launch` 动作调起 RealVNC |
| `vncCheck` | 通过 native host 的 `check_vnc` 检测本机 RealVNC Viewer，返回 `{ success, installed, vncPath }` |

### 快捷键

- `browser.commands.onCommand` 监听 `toggle-copilot`，向当前标签页 `frameId: 0` 发送 `{ type: 'toggleCopilot' }`；页面未注入内容脚本时忽略异常。

### VNC

- `NATIVE_HOST_NAME = 'com.realvnc.vncviewer'`，通过 `browser.runtime.connectNative` 通信。
- `generateSVNFile(hostInfo)`：生成 `[connection] / [options] / [security]` 段（host、port、username、password、encryption=TLS、quality=High、scaling=Auto 等）。
- `generateTempSVNFilePath()`：`temp\vnc_connection_<timestamp>_<random>.svn`，由 native host 按脚本目录解析相对路径。
- `launchRealVNC` 发送 `{ action: 'launch', connectionFile, svnContent }`。

## content.ts

内容脚本入口：

1. 创建 `#cpu-test-extension-container`（`position: fixed; top/left: 0; z-index: 999999; 0x0`）并挂到 `document.body`；
2. `createApp(Main).mount(appContainer)` 挂载 [pages/Main.vue](pages.md)；
3. 末尾保留一段对旧版 `registerCallback` 的兼容判断。当前 `Main.vue` 未暴露该方法，因此该分支不会执行，仅有 click 日志逻辑。

## manifest.json

通过 Vite 插件按目标浏览器替换 `{{chrome}} / {{firefox}} / {{edge}}` 占位符：

- **Manifest 版本**：Chrome/Edge V3，Firefox V2
- **图标**：16/32/48/96/128
- **入口**：
  - Chrome/Edge `action.default_popup`、Firefox `browser_action.default_popup` → `src/popup.html`
  - background：Chrome/Edge `service_worker`，Firefox `scripts`
- **commands**：`toggle-copilot`，默认 `Alt+Shift+Z`，macOS `Command+Shift+Z`
- **content_scripts**：匹配 `*://hsdes.intel.com/*`、`*://hsdes-pre.intel.com/*`，`js: src/content.ts`，`all_frames: true`
- **permissions**：`activeTab`、`storage`、`nativeMessaging`
- **host_permissions**：两个 HSDES 域名 + `http://shfivbob_pc:8000/*`

> 清单中的 `name / description / version` 来自 `package.json`；当前 `package.json` 未提供 `description` 字段。

## popup.html / popup.ts

- `popup.html`：最小 HTML 结构，`<script type="module" src="./popup.ts">`。
- `popup.ts`：`createApp(Popup).mount('body')`。

## vite-env.d.ts

声明 `ImportMetaEnv`（如 `VITE_BASE_URL`）与静态资源模块类型，供 TypeScript 识别 Vite 注入的环境变量与图片导入。

## 构建相关（仓库根）

- `vite.config.ts`：别名 `/@/` → `/src/`；`VITE_APP_VERSION` 注入；`assetsInlineLimit: 20480`（内容脚本可用的 data URL 内联阈值）；`vite-plugin-web-extension` 生成 manifest 并指定目标浏览器。
- `scripts/build-with-python.cjs`：智能构建，附带 `python-3.11.7-portable` 并复制 `native-host/` 到 `dist/`。
- `.env` / `.env.chrome` / `.env.edge` / `.env.firefox`：`TARGET` 与 `VITE_BASE_URL`。
