# RealVNC Native Messaging Host

本目录提供浏览器扩展与 RealVNC Viewer 之间的 native messaging host。扩展通过 `browser.runtime.connectNative('com.realvnc.vncviewer')` 发送消息，host 负责写入 `.svn` 连接文件并启动 RealVNC Viewer。

## 文件说明

| 文件 | 说明 |
|------|------|
| `com.realvnc.vncviewer.json` | Native messaging 配置：`path` 为 `realvnc_launcher.bat`，`allowed_origins` 含 `chrome-extension://${EXTENSION_ID}/` |
| `realvnc_launcher.bat` | Windows 启动器：优先使用 `../python-portable/python.exe`，其次 `C:\Python39/38/37`，最后回退 PATH 中的 `python` / `python3`，执行 `realvnc_launcher.py` |
| `realvnc_launcher.py` | Host 主程序：native messaging 协议、动作分发、日志 |
| `realvnc_launcher.sh` | Linux/macOS 启动脚本 |
| `register_native_host.bat` | 一键注册到 Chrome / Chromium / Edge（检测到 Mozilla 时也注册 Firefox），需管理员权限 |
| `unregister_native_host.bat` | 清理各浏览器注册项 |

## 支持的动作

| action | 入参 | 返回 |
|--------|------|------|
| `launch` | `connectionFile`、`svnContent`、可选 `vncPath` | 写入 `.svn`（相对路径按脚本目录解析）并启动 RealVNC；成功 `{ success: true, message }` |
| `ping` | 无 | `{ success: true, message: 'pong', version: '1.0.0', platform }` |
| `check_vnc` | 无 | `{ success: bool, vnc_path, platform }`（检查默认安装路径） |

- 日志文件：`~/realvnc_launcher.log`
- 默认 VNC 路径：
  - Windows：`C:\Program Files\RealVNC\VNC Viewer\vncviewer.exe`、`C:\Program Files (x86)\...`、`%LOCALAPPDATA%\RealVNC\VNC Viewer\vncviewer.exe`
  - macOS：`/Applications/VNC Viewer.app/Contents/MacOS/vncviewer`
  - Linux：`/usr/bin/vncviewer`、`/usr/local/bin/vncviewer`、`/opt/VNC/bin/vncviewer`

## 注册

### 推荐：安装器自动注册

运行 `installer-python/output/ec-chrome-extension-installer.exe`（管理员），安装器会：

- 复制本目录到 `C:\ec-chrome-extension\native-host`
- 将 `com.realvnc.vncviewer.json` 中的 `${EXTENSION_ID}` 替换为真实扩展 ID
- 写入 `HKLM\SOFTWARE\Google\Chrome\NativeMessagingHosts\com.realvnc.vncviewer`

### 一键注册脚本

1. 右键 `register_native_host.bat` → 以管理员身份运行；
2. 脚本检查 `com.realvnc.vncviewer.json` 与 `realvnc_launcher.bat` 是否存在，并注册：
   - `HKLM\SOFTWARE\Google\Chrome\NativeMessagingHosts\com.realvnc.vncviewer`
   - `HKLM\SOFTWARE\Chromium\NativeMessagingHosts\com.realvnc.vncviewer`
   - `HKLM\SOFTWARE\Microsoft\Edge\NativeMessagingHosts\com.realvnc.vncviewer`
   - `HKLM\SOFTWARE\Mozilla\NativeMessagingHosts\com.realvnc.vncviewer`（检测到 Firefox 时）

> 注意：脚本不会自动替换 `${EXTENSION_ID}`。手动注册前请先编辑 `com.realvnc.vncviewer.json` 填入真实扩展 ID，或使用安装器流程。

### 手动注册

将以下注册表默认值设为配置文件的完整路径：

```
HKEY_LOCAL_MACHINE\SOFTWARE\Google\Chrome\NativeMessagingHosts\com.realvnc.vncviewer
HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Edge\NativeMessagingHosts\com.realvnc.vncviewer
HKEY_LOCAL_MACHINE\SOFTWARE\Mozilla\NativeMessagingHosts\com.realvnc.vncviewer
```

## 环境要求

- Windows（bat 启动器）/ macOS / Linux（sh 启动器）
- Python 3.7+（或随扩展提供的 `python-portable`）
- RealVNC Viewer

## 验证

```powershell
reg query "HKLM\SOFTWARE\Google\Chrome\NativeMessagingHosts\com.realvnc.vncviewer"
```

然后在扩展弹窗点击「测试VNC连接」，或在 HSDES 页面执行 Remote / Start Test。

## 故障排除

- **host 未启动**：确认 Python 可用（`realvnc_launcher.bat` 的查找顺序），或 `../python-portable/python.exe` 存在。
- **扩展无权限**：确认 `allowed_origins` 中的扩展 ID 与实际加载的 ID 一致。
- **无法启动 Viewer**：检查 RealVNC 安装路径；可在消息中传入 `vncPath` 覆盖默认路径。
- **查看日志**：`~/realvnc_launcher.log`。
