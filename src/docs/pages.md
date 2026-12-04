# 页面模块

`src/pages/` 包含内容脚本侧的组合根与工具栏弹窗。

## Main.vue

内容脚本挂载的页面级组合根（由 [content.ts](important-files.md) 创建容器后挂载）。

**职责**

1. **用户信息**
   - `userState`：`0` 识别中 / `1` 获取失败 / `2` 成功
   - `loadUserInfo()`：`getUserInfo()` → `userAuth(res.original_user)`，成功写入 `userInfo{full_name,email}` 与顶栏 `user`；失败写入 `userError`（包含失败阶段与错误详情）
   - `userSeq` 保证只接受最后一次请求结果
2. **TC_ID**
   - `watchTCID(onTcIdChange)` 在 `onMounted` 开启、`onUnmounted` 取消
   - `onTcIdChange(id)`：写入 `tcId`；非空时自动打开面板；勾选/切换/取消时立即重置浮钮 tooltip
3. **面板与浮钮**
   - `copilotState = { position, show }`，`FloatButton` 的 click 切换面板、dragEnd 更新停靠侧
   - `v-model:show` 绑定 Copilot
4. **快捷键兜底**
   - `browser.runtime.onMessage` 监听 `toggleCopilot`
   - `bindShortcutFallback()`：向 background 查询 `getToggleShortcut`；若浏览器已注册命令则不挂页面监听，避免同一次按键触发两次；未注册时挂 `keydown`（`Alt/Command + Shift + Z`）

**provide**

- `FLOAT_BUTTON_API_KEY`：转发 `floatButtonRef` 的 `updateTooltip / showTooltip / resetTooltip`
- `PANEL_VISIBILITY_KEY`：只读的面板可见性 `{ visible }`

**生命周期**：卸载时移除消息监听、keydown、resize 相关监听并停止 TC_ID 监听。

## Popup.vue

浏览器工具栏弹窗页面（由 `popup.ts` 挂载到 `body`）。

- 显示版本号：`import.meta.env.VITE_APP_VERSION`（构建时由 `vite.config.ts` 注入为 `V<package.version>`）
- 「测试VNC连接」：
  1. `checkVncInstalled()` 确认本机 RealVNC Viewer 与 native host 可用；未安装时提示「未检测到 RealVNC Viewer…」
  2. `connectVnc({ ip: 'localhost', port: 5900 })` 尝试调起 Viewer
  3. 按成功/失败展示状态文案
- 样式为深色小窗口（宽 200px），包含 `vnc-status` 成功/失败配色。
