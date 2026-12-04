# 安装器源码目录说明

`installer-python/` 是扩展的 Windows 安装器工程（Python + Tkinter，PyInstaller 打包）。

## 目录结构

```
installer-python/
├── main.py              # 安装器主程序：GUI 向导、文件复制、注册表、扩展 ID 替换
├── build.py             # 打包入口：构建扩展 → PyInstaller → 生成 install.bat → 清理
├── installer.spec       # 备用 PyInstaller spec（依赖 icon.ico、../public，未作为主入口）
├── install.bat          # 管理员权限检查并启动同目录 exe（由 build.py 生成）
├── requirements.txt     # Python 依赖
├── splash.png           # 启动画面
├── icon/
│   └── multi_size.ico   # 安装器图标
├── setp/
│   └── 1.png ~ 5.png    # 引导截图（1–3 通用，4 更新刷新，5 全新完成）
├── output/              # 打包输出目录
├── docs/                # 本目录文档
├── temp/、build/        # 打包临时目录（结束自动清理）
└── README.md            # 工程说明
```

## 核心能力

- **权限**：`is_admin()` 使用 `IsUserAnAdmin`，非 Windows 直接放行。
- **模式识别**：`check_update()` 检测 `native-host/com.realvnc.vncviewer.json` 是否存在。
- **文件安装**：`extract_files()` 将打包内 `dist` 的内容复制到 `C:\ec-chrome-extension`（`manifest.json` 等直接位于根目录，`native-host/` 随之带入）；全新安装会先清空目标目录。
- **注册表**：`setup_registry()` 写入 `HKLM\SOFTWARE\Google\Chrome\NativeMessagingHosts\com.realvnc.vncviewer` 与 `HKLM\SOFTWARE\ECChromeExtension`。
- **向导**：7 个步骤（见 `main.py` 的 `self.steps`），更新模式跳过第 3–6 步，从文件安装直接跳到刷新扩展。
- **扩展 ID**：`replace_extension_id_in_config()` 将 `${EXTENSION_ID}` 替换为用户输入值。

## 构建与验证

```bash
cd installer-python
pip install -r requirements.txt
python build.py
```

- 产物：`output/ec-chrome-extension-installer.exe`
- 安装器会先触发根目录 `pnpm run build:chrome`，因此请确保 Node/pnpm 可用。

## 相关文档

- [main-program.md](main-program.md)：`main.py` / `build.py` 功能细节
- [resources.md](resources.md)：图标、步骤图、启动画面与输出目录
- [installation-guide.md](installation-guide.md)：安装与使用指南
- [index.md](index.md)：文档索引
- 仓库根 [操作手册.md](../../操作手册.md)：完整构建与安装流程
