# 安装和使用指南

## 系统要求

| 项目 | 要求 |
|------|------|
| 操作系统 | Windows 7/8/10/11 |
| 权限 | 安装与注册表写入需要管理员权限 |
| 浏览器 | Chrome 80+（Edge/Firefox 需另行注册 native host，见 `native-host/README.md`） |
| 其他 | 本机安装 RealVNC Viewer |

## 安装

### 方式一：预编译安装器

1. 获取 `installer-python/output/ec-chrome-extension-installer.exe`；
2. 右键 → **以管理员身份运行**；
3. 按向导操作：
   - **Welcome**：确认安装路径 `C:\ec-chrome-extension`（已存在时会被清理）；
   - **File Installation**：自动复制文件、写注册表；检测到已安装时进入更新模式；
   - **开启开发者模式**：按图示在 `chrome://extensions` 打开开发者模式；
   - **加载扩展**：选择 `C:\ec-chrome-extension`（`manifest.json` 位于该目录根下）；
   - **复制扩展 ID**：从扩展卡片复制 ID；
   - **输入扩展 ID**：安装器把 `${EXTENSION_ID}` 替换为真实 ID；
   - **完成**：更新模式为“Refresh Extension”（`setp/4.png`）；全新安装为“Apply Extension”（`setp/5.png`），重启浏览器后生效。
4. 若为更新安装：第 2 步后跳过第 3–6 步，直接进入“刷新扩展”，不会覆盖已有扩展 ID。

### 方式二：源码构建（开发者）

```bash
# 项目根目录
pnpm install
pnpm build:chrome

# 安装器
cd installer-python
pip install -r requirements.txt
python build.py
```

也可不打包，直接加载 `dist/` 到浏览器扩展页进行调试（需要开发者模式）。

## 使用

### 工具栏弹窗

- 点击浏览器工具栏的扩展图标，显示当前版本号；
- 点击「测试VNC连接」：先检测 RealVNC Viewer 与 native host，再尝试调起 `localhost:5900`。

### 页面内功能（HSDES PHOENIX）

1. 打开 PHOENIX 执行页（`/appstore/phoenix/execution`）；
2. 选中 TC_ID 后，悬浮按钮旁提示识别结果，面板自动打开到 Let's Test；
3. Let's Test：查看该 TC_ID 的 HOST 列表与状态统计，支持名称/状态搜索；
   - Free/Offline：`Start Test`（Offline 禁用）
   - Running 且占用者是自己：`Remote`
4. My HOST：查看已占用 HOST，可 `Cancel Test`（释放）或 `Remote`；
5. 连接前会检查本机 RealVNC Viewer，连接成功会调起 Viewer。
6. 快捷键 `Alt+Shift+Z`（macOS `Command+Shift+Z`）切换面板。

## 验证安装

1. `chrome://extensions` 中扩展已加载且 ID 与输入一致；
2. 注册表存在：
   - `HKLM\SOFTWARE\Google\Chrome\NativeMessagingHosts\com.realvnc.vncviewer`
   - `HKLM\SOFTWARE\ECChromeExtension`
3. 弹窗「测试VNC连接」成功；
4. HSDES 页面出现悬浮按钮，选中 TC_ID 后能加载 HOST 列表。

## 故障排除

### 安装失败 / 注册表写入失败

- 确认以管理员权限运行；
- 临时关闭杀毒软件后重试；
- 检查磁盘空间。

### 扩展未显示或加载失败

- 确认 `C:\ec-chrome-extension\manifest.json` 与 `native-host/` 存在且完整；
- 重新开启开发者模式并加载；
- 重新执行 `pnpm build:chrome` 后覆盖安装。

### VNC 连接失败

- 确认扩展 ID 已写入 `native-host\com.realvnc.vncviewer.json` 的 `allowed_origins`；
- 确认 RealVNC Viewer 已安装（默认路径：`C:\Program Files\RealVNC\VNC Viewer\vncviewer.exe` 等）；
- 检查 native host 日志 `~/realvnc_launcher.log`；
- 重启浏览器。

### 用户信息获取失败

- 面板会显示失败阶段（HSDES User API / Auth API）与错误详情；
- 确认已登录 HSDES、网络可访问 `hsdes.intel.com`；
- 点击 Retry 重试。

## 卸载

安装器未提供卸载入口，手动清理：

1. 在 `chrome://extensions` 移除扩展；
2. 删除目录 `C:\ec-chrome-extension`；
3. 删除注册表项：
   - `HKLM\SOFTWARE\Google\Chrome\NativeMessagingHosts\com.realvnc.vncviewer`
   - `HKLM\SOFTWARE\ECChromeExtension`
4. （可选）删除 native host 日志 `~/realvnc_launcher.log`。

## 更新

1. 重新构建扩展与安装器；
2. 以管理员权限运行新安装器（检测到已安装会走更新模式）；
3. 在浏览器扩展页刷新扩展。
