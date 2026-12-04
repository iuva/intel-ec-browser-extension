# 主程序文件说明

## main.py

### 类 `InstallerApp`

| 成员 | 作用 |
|------|------|
| `__init__` | 创建 Tk 窗口（800×600，不可缩放）、图标、进度条、状态栏；`install_path = C:\ec-chrome-extension`；`is_update = check_update()`；初始化 7 个步骤 |
| `steps` | `step_welcome → step_install_files → step_guide_developer_mode → step_guide_load_extension → step_guide_copy_id → step_guide_enter_id → step_guide_refresh`（最后一步按模式渲染：更新模式为 Refresh，全新安装为 Apply） |
| `check_update()` | 目标目录存在 `native-host/com.realvnc.vncviewer.json` 时视为更新安装 |
| `animate_progress_to()` | 进度条按 1% 步进刷新 |
| `set_window_icon()` | 打包环境优先从 `_MEIPASS/icon/multi_size.ico` 加载图标，开发环境回退本地路径 |
| `extract_files()` | 全新安装先清空目标目录，再将打包内 `dist` 的内容复制到安装目录（`manifest.json` 位于根目录）；返回是否成功 |
| `setup_registry()` | 写入 Chrome native messaging 主机配置与 `HKLM\SOFTWARE\ECChromeExtension`（`InstallPath`、`Version`） |
| `step_welcome()` | 显示安装路径提示，按钮文案 “Start Installation” |
| `step_install_files()` | 显示安装模式；更新模式先读取现有 JSON，安装完成后回写；全新安装保存 JSON 原文供后续替换扩展 ID |
| `create_guide_step()` | 通用引导步骤：标题 + 可滚动说明 + `setp/<n>.png` 配图 |
| `step_guide_*()` | 引导步骤：开发者模式（1.png）、加载扩展（2.png）、复制 ID（3.png）、输入 ID（无图）；最后一步按模式渲染——更新模式 Refresh（4.png，含 Reinstall），全新安装 Apply（5.png，重启浏览器） |
| `replace_extension_id_in_config()` | 将配置中的 `${EXTENSION_ID}` 替换为用户输入值并写回 |
| `next_step()` | 第 6 步（输入 ID）先执行替换；更新模式下从文件安装直接跳到刷新步骤 |
| `prev_step()` | 返回上一步 |
| `run()` | 渲染当前步骤并进入主循环 |

### 入口与其他函数

- `is_admin()`：Windows 用 `shell32.IsUserAnAdmin` 判断。
- `show_admin_warning()`：非管理员时弹出警告窗。
- `main()`：若存在 `pyi_splash`（PyInstaller 启动画面），在主窗口初始化后关闭。

## build.py

| 函数 | 作用 |
|------|------|
| `check_pyinstaller()` / `install_pyinstaller()` | 检查并尝试安装 PyInstaller |
| `build_chrome_extension()` | 在项目根目录执行 `pnpm run build:chrome`（回退 npm） |
| `prepare_resources()` | 确保 `dist` 存在并复制到 `temp/dist` |
| `build_installer()` | 组装 PyInstaller 命令并执行，见下 |
| `create_install_script()` | 生成 `install.bat`（管理员检查 + 启动同目录 exe） |
| `cleanup()` | 删除 `temp/`、`build/` |
| `main()` | 校验 Python 版本/PyInstaller → 准备资源 → 打包 → 生成 bat → 清理 |

PyInstaller 参数要点：

```
--onefile --windowed
--name ec-chrome-extension-installer
--add-data <../dist>:dist
--add-data <../public>:public
--add-data <setp>:setp
--add-data <splash.png>:.
--splash <splash.png>
--icon icon/multi_size.ico
--distpath output --workpath build --specpath build --clean
main.py
```

## installer.spec

备用的 PyInstaller 配置：以 `Analysis(['main.py'])` 打包，数据包含 `../dist`、`../public`、`icon.ico`，输出 `ec-chrome-extension-installer`。当前仓库未提供 `installer-python/icon.ico` 与 `../public`，因此以 `build.py` 为实际构建入口。

## requirements.txt

- `pyinstaller>=5.0`：打包工具
- `pillow>=8.0`：图标/图片处理
- `tkinter`：Python 标准库（通常随 Python 安装）
- `pathlib2; python_version < "3.4"`：旧版本兼容（当前不使用）

## 文件依赖关系

```
build.py
  ├─ 项目根 package.json（pnpm run build:chrome）
  ├─ ../dist（扩展产物）
  ├─ setp/、splash.png、icon/multi_size.ico
  └─ main.py
        ├─ winreg（注册表）
        ├─ shutil / pathlib（文件复制）
        ├─ PIL（步骤图/图标）
        └─ pyi_splash（启动画面）
```
