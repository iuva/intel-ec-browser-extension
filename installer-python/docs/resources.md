# 资源文件说明

## icon/

- `multi_size.ico`：安装器多尺寸图标（16/32/48/96/128），由 `build.py` 通过 `--icon` 传给 PyInstaller，同时用于窗口图标。

## setp/

安装向导的引导截图，对应 `main.py` 的 `step_guide_*`：

| 文件 | 步骤 |
|------|------|
| `1.png` | 开启开发者模式 |
| `2.png` | 加载扩展（选择 `C:\ec-chrome-extension`） |
| `3.png` | 复制扩展 ID |
| `4.png` | 刷新扩展（仅更新模式的最后一步） |
| `5.png` | Apply Extension（全新安装的最后一步，重启浏览器生效） |

> 输入扩展 ID 步骤（`step_guide_enter_id`）没有配图。

打包时通过 `--add-data <setp>:setp` 打入 exe，运行时从 `sys._MEIPASS/setp/` 读取。

## splash.png

PyInstaller 启动画面，`build.py` 通过 `--splash` 与 `--add-data` 使用；`main.py` 在主窗口初始化后调用 `pyi_splash.close()` 关闭。

## output/

打包输出目录：

- `ec-chrome-extension-installer.exe`：单文件安装器（包含 `dist` 扩展产物、`setp` 图片、splash 等）
- `install.bat` 由 `build.py` 生成在 `installer-python/` 根目录；使用时需与 exe 同目录（复制到 `output/`）

## temp/ 与 build/

`build.py` 的临时目录：

- `temp/dist`：打包前复制的扩展产物
- `build/`：PyInstaller 工作目录与 spec 缓存

打包完成后自动清理。

## 资源维护

- 更新步骤图时保持编号含义不变：1–3 为通用引导，4 仅更新模式刷新步骤使用，5 仅全新安装完成步骤使用。
- 替换图标后确认 `icon/multi_size.ico` 包含所需尺寸。
- 修改资源路径时同步 `build.py` 的 `--add-data` 参数与本文档。
