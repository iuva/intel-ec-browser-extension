# Chrome 浏览器扩展安装程序

基于 Python + Tkinter 的图形化安装向导，使用 PyInstaller 打包为单文件 exe。

## 功能

- 管理员权限校验（`ctypes.windll.shell32.IsUserAnAdmin`，非 Windows 平台默认放行）
- 全新安装 / 更新安装自动识别（`C:\ec-chrome-extension\native-host\com.realvnc.vncviewer.json` 存在即视为更新）
- 将 `../dist` 的内容（含 `native-host/`）复制到 `C:\ec-chrome-extension`，并写入注册表
- 7 步向导：欢迎 → 文件安装 → 开启开发者模式 → 加载扩展 → 复制扩展 ID → 输入扩展 ID → 刷新/完成（更新模式为 Refresh，全新安装为 Apply 并重启浏览器）
- 更新模式下跳过第 3–6 步，第 2 步后直接进入刷新扩展
- PyInstaller splash 启动画面，主窗口就绪后关闭

## 目录结构

```
installer-python/
├── main.py              # 安装器主程序（Tkinter GUI + 安装逻辑）
├── build.py             # 打包脚本（调用 pnpm/npm 构建扩展 + PyInstaller）
├── installer.spec       # 备用 PyInstaller 配置（依赖 icon.ico、../public，当前未使用）
├── install.bat          # 管理员权限检查后启动同目录 exe（由 build.py 生成）
├── requirements.txt     # Python 依赖（pyinstaller>=5.0、pillow>=8.0）
├── splash.png           # 启动画面
├── icon/
│   └── multi_size.ico   # 程序图标（16/32/48/96/128）
├── setp/
│   ├── 1.png ~ 5.png    # 安装引导步骤截图
├── docs/                # 文档
├── output/              # 打包输出：ec-chrome-extension-installer.exe
└── temp/、build/        # 打包过程中的临时目录（build.py 结束会清理）
```

## 构建

### 环境要求

- Windows（注册表操作依赖 `winreg`）
- Python 3.6+（建议 3.9+）
- PyInstaller 5.0+、Pillow 8.0+
- Node.js + pnpm（或 npm），用于先构建扩展

### 步骤

```bash
cd installer-python
pip install -r requirements.txt
python build.py
```

`build.py` 会：

1. 校验 Python 版本与 PyInstaller（缺失时尝试 `pip install pyinstaller`）；
2. 在项目根目录执行 `pnpm run build:chrome`（无 pnpm 时回退 `npm run build:chrome`）；
3. 复制 `../dist` 到 `temp/`，准备 `setp/`、`splash.png` 资源；
4. 执行 PyInstaller：`--onefile --windowed --splash`，`--add-data` 包含 `dist`、`../public`、`setp`、`splash.png`，图标为 `icon/multi_size.ico`，输出到 `output/`；
5. 生成 `install.bat`，清理 `temp/` 与 `build/`。

> `pip install -r requirements.txt` 中的 `tkinter` 行是标准库备注，可忽略安装提示；`pathlib2` 仅用于 Python < 3.4。

## 运行

- 推荐：右键 `output/ec-chrome-extension-installer.exe` → 以管理员身份运行。
- `install.bat` 会在当前目录查找 `ec-chrome-extension-installer.exe`；如需使用，请复制到 `output/` 与 exe 同目录。

## 安装行为

- 固定安装路径：`C:\ec-chrome-extension`（全新安装前会清空该目录；`dist` 内容直接铺在根目录，`manifest.json` 位于根下）
- 注册表：
  - `HKLM\SOFTWARE\Google\Chrome\NativeMessagingHosts\com.realvnc.vncviewer` → 配置文件绝对路径
  - `HKLM\SOFTWARE\ECChromeExtension` → `InstallPath`、`Version`
- 扩展 ID：第 6 步将用户输入的 ID 替换配置文件中的 `${EXTENSION_ID}`；更新模式保留原文件内容并回写

## 注意事项

1. 必须以管理员权限运行，否则注册表写入失败。
2. 安装器当前仅注册 Chrome 的 native messaging 主机；Edge/Firefox 可用 `native-host/register_native_host.bat` 单独注册。
3. 本机需安装 RealVNC Viewer，native host 才能成功调起。
4. `installer.spec` 不是主构建入口，若使用需先提供 `icon.ico` 与 `../public`。

## 故障排除

- **构建失败**：确认项目根目录 `dist` 存在、pnpm/npm 可用、PyInstaller 已安装。
- **启动慢**：单文件 exe 首次启动需解压，属正常现象。
- **扩展未加载**：检查 `chrome://extensions` 开发者模式与 `C:\ec-chrome-extension\manifest.json`、`native-host/` 完整性。
- **VNC 无法调起**：检查扩展 ID 是否正确写入 native host 配置，以及 RealVNC Viewer 安装路径。
