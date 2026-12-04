# CPU Test Browser Extension（xCopilot）

面向 Intel HSDES（PHOENIX）页面的浏览器扩展：自动识别选中的 TC_ID，展示对应 HOST 列表，并一键通过 RealVNC 建立远程连接。支持 Chrome / Edge / Firefox。

## 核心功能

### TC_ID 自动识别
- 内容脚本注入 `*://hsdes.intel.com/*` 与 `*://hsdes-pre.intel.com/*`，仅在 PHOENIX 执行页（`/appstore/phoenix/execution`）解析 TC_ID。
- 通过 [tc.ts](src/utils/tc.ts) 的 `MutationObserver` 监听选中态与 `record-hierarchy-container` 文本，TC_ID 变化（含取消选中）时回调。
- TC_ID 非空时自动打开面板并切到 Let's Test，按 TC_ID 拉取 HOST 列表。

### 悬浮按钮与面板
- 悬浮圆钮（[floatButton.vue](src/components/floatButton.vue)）：指针事件拖拽、左右边缘吸附、hover 放大、tooltip 内聚在组件内部。
- xCopilot 面板（[copilot/index.vue](src/components/copilot/index.vue)）：
  - **My HOST**：待恢复 HOST 列表，支持 Cancel Test（释放）与 Remote（连接）。
  - **Let's Test**：按 TC_ID 展示可用 HOST、状态统计（Free/Occupied/Running/Offline）、名称/状态搜索、游标分页 + 滚动加载。
  - **Direct Mode**：页签已隐藏（`index.vue` 中注释），`tabQuery.vue` 保留演示状态机。
  - 统一用户状态门控（识别中 / 获取失败 / 就绪）、确认弹窗、loading / 结果浮层、面板内方向键滚动。

### VNC 连接
- 登录流程：`getUserInfo`（HSDES 用户）→ `userAuth`（换取 `full_name / email`）。
- 连接：`reportConnect` 获取连接信息 → background → native host（`com.realvnc.vncviewer`）拉起 RealVNC Viewer。
- 连接前经 native host 的 `check_vnc` 动作确认本机已安装 RealVNC Viewer。

### 其他
- 快捷键 `Alt+Shift+Z`（macOS `Command+Shift+Z`）切换面板：优先走 `commands`，未注册时在页面内用 keydown 兜底。
- 工具栏弹窗（[Popup.vue](src/pages/Popup.vue)）：显示版本号、测试 VNC 连接。
- 背景页代理跨域 API 请求，避免内容脚本的 CORS 限制。

## 技术栈

- Vue 3（Composition API）+ TypeScript
- Vite + `vite-plugin-web-extension`（按 `{{chrome}} / {{firefox}} / {{edge}}` 占位符生成对应 manifest）
- Less（组件样式，尺寸以 vh 为主）
- `webextension-polyfill`（跨浏览器 API）
- pnpm

## 项目结构

```
cpu-test-browser-extension/
├── src/
│   ├── api/                 # auth.ts（登录）、host.ts（HOST 列表/释放/连接/统计）
│   ├── components/
│   │   ├── floatButton.vue        # 悬浮按钮（拖拽/吸附/tooltip）
│   │   ├── floatButtonContext.ts  # FloatButton tooltip API 与 InjectionKey
│   │   └── copilot/               # 面板外壳、页签、状态卡、图片入口、PanelApi
│   ├── img/                 # 图片资源（构建时经 assetsInlineLimit 内联为 data URL）
│   ├── pages/
│   │   ├── Main.vue         # 内容脚本挂载的组合根（浮钮 + 面板 + TC_ID 监听）
│   │   └── Popup.vue        # 工具栏弹窗
│   ├── utils/               # http / notification / modal / tc / vnc
│   ├── background.ts        # 后台脚本：API 代理、快捷键、VNC native messaging
│   ├── content.ts           # 内容脚本：挂载 pages/Main.vue
│   ├── manifest.json        # 扩展清单（含浏览器占位符）
│   ├── popup.html / popup.ts
│   └── vite-env.d.ts
├── native-host/             # RealVNC native messaging host（Python + bat/sh）
├── installer-python/        # Windows 图形安装器（Tkinter + PyInstaller）
├── public/                  # 静态资源（icon/16~128.png 扩展图标等）
├── scripts/                 # build-with-python.cjs、download_python.ps1
├── prototype/               # UI 原型（HTML + 设计图）
├── dist/                    # 构建产物
├── vite.config.ts
└── package.json
```

详细文档见 [src/docs/README.md](src/docs/README.md) 与 [installer-python/docs/README.md](installer-python/docs/README.md)。

## 快速开始

### 环境要求

- Node.js 16+
- pnpm 7+
- Python 3.6+（仅安装器打包需要）

### 安装依赖

```bash
pnpm install
```

### 开发

```bash
pnpm dev:chrome     # vite --mode chrome
pnpm dev:firefox
pnpm dev:edge
```

### 构建

```bash
# 仅构建扩展产物
pnpm build:dist:chrome
pnpm build:dist:firefox
pnpm build:dist:edge

# 智能构建：附带便携版 Python 并复制 native-host 到 dist
pnpm build:chrome
pnpm build:firefox
pnpm build:edge
```

`build:*:chrome|firefox|edge` 由 [build-with-python.cjs](scripts/build-with-python.cjs) 执行：

1. 检查项目根目录的 `python-3.11.7-portable.zip`，不存在则调用 `scripts/download_python.ps1` 下载；
2. 解压到 `dist/python-portable`；
3. 执行 `npm run build:dist:<browser>`；
4. 将 `native-host/` 复制到 `dist/native-host/`（跳过 `temp`）。

### 检查

```bash
pnpm typecheck     # vue-tsc --noEmit
pnpm test          # vitest run（配置为 src/**/*.spec.ts，当前仓库暂无测试文件）
```

## 环境配置

- `.env`：默认 `TARGET="chrome"` 与 `VITE_BASE_URL`
- `.env.chrome` / `.env.edge` / `.env.firefox`：按构建/开发模式加载，`TARGET` 决定生成的 manifest 变体
- `VITE_BASE_URL` 供 `utils/http.ts` 拼接相对接口路径（同时支持 `BASE_URL` 回退）
- Vite 别名：`/@/` → `/src/`

## 扩展清单要点（[manifest.json](src/manifest.json)）

- Manifest V2（Firefox）/ V3（Chrome、Edge），图标 16/32/48/96/128
- 权限：`activeTab`、`storage`、`nativeMessaging`
- Host 权限：`hsdes.intel.com`、`hsdes-pre.intel.com`、`http://shfivbob_pc:8000/*`
- 内容脚本：匹配 HSDES 域名，`all_frames: true`
- 快捷键命令：`toggle-copilot`

## 安装器（installer-python）

Windows 图形安装器（Python + Tkinter，PyInstaller 打包为单文件 exe）：

```bash
cd installer-python
pip install -r requirements.txt
python build.py          # 输出 output/ec-chrome-extension-installer.exe
```

- 固定安装路径：`C:\ec-chrome-extension`（`dist` 内容直接铺到该目录，`manifest.json` 位于根目录）
- 需要管理员权限；检测到 `native-host\com.realvnc.vncviewer.json` 时进入更新模式，跳过第 3–6 步，直接到刷新扩展
- 全新安装 5 步图文引导：开启开发者模式 → 加载扩展 → 复制扩展 ID → 输入扩展 ID → 完成并重启浏览器
- 更新模式最后一步为刷新扩展（图片 `setp/4.png`）；全新安装最后一步为 Apply Extension（`setp/5.png`）
- 注册表：`HKLM\SOFTWARE\Google\Chrome\NativeMessagingHosts\com.realvnc.vncviewer` 与 `HKLM\SOFTWARE\ECChromeExtension`

## Native Host（native-host）

- `com.realvnc.vncviewer.json`：native messaging 配置，`path` 为 `realvnc_launcher.bat`，`allowed_origins` 中 `${EXTENSION_ID}` 由安装器替换
- `realvnc_launcher.py`：支持 `launch`（写入 .svn 并启动 RealVNC）、`ping`、`check_vnc`（检查默认安装路径）
- `register_native_host.bat`：一键注册到 Chrome / Chromium / Edge / Firefox（需管理员权限）

## 使用场景

1. 在 HSDES PHOENIX 执行页选中 TC_ID → 扩展自动打开面板并加载对应 HOST。
2. 在 Let's Test 中启动测试或连接自己占用的 Running HOST。
3. 在 My HOST 中恢复/释放已占用的 HOST。
4. 通过 RealVNC Viewer 直接进入 HOST 桌面。

> 本项目仅面向 Intel HSDES 环境，其他站点下内容脚本不会注入，功能不可用。
