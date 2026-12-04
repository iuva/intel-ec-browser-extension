# 安装器文档索引

## 文档

- [README.md](README.md) - 安装器工程与目录说明
- [main-program.md](main-program.md) - `main.py` / `build.py` / `installer.spec` / `requirements.txt`
- [resources.md](resources.md) - `icon/`、`setp/`、`splash.png`、`output/`
- [installation-guide.md](installation-guide.md) - 安装、使用与卸载说明

## 架构与流程

```
build.py
  ├─ 根目录执行 pnpm run build:chrome（智能构建：便携 Python + 扩展产物 + native-host）
  ├─ 复制 ../dist 到 temp/
  ├─ PyInstaller --onefile --splash --add-data dist/public/setp/splash
  └─ 输出 output/ec-chrome-extension-installer.exe，生成 install.bat

安装器（main.py）
  ├─ 欢迎（固定路径 C:\ec-chrome-extension）
  ├─ 文件安装（复制 dist 内容（含 native-host）、写注册表、处理扩展 ID 配置）
  ├─ 5 步扩展加载引导（更新模式跳过第 3–6 步）
  └─ 刷新扩展完成
```

## 快速开始

```bash
cd installer-python
pip install -r requirements.txt
python build.py
# 以管理员身份运行 output/ec-chrome-extension-installer.exe
```

## 维护约定

- 修改向导步骤时同步更新 `main.py` 的 `self.steps` 与本文档。
- 新增/调整资源时同步更新 `resources.md` 与 `build.py` 的 `--add-data` 参数。
- 文档以当前代码为准；历史方案记录在仓库 `.trae/documents/`，不作为实现依据。
