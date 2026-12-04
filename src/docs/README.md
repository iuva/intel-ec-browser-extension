# src/docs 文档说明

本目录描述 `src/` 的当前实现状态，入口见 [index.md](index.md)。

## 文档列表

| 文档 | 内容 |
|------|------|
| [README.md](README.md) | 本说明 |
| [index.md](index.md) | 文档索引、架构与数据流 |
| [api.md](api.md) | `api/auth.ts`、`api/host.ts` 的接口与类型 |
| [components.md](components.md) | 悬浮按钮、Copilot 面板外壳、三个页签、状态卡、图片入口 |
| [entity.md](entity.md) | 类型定义分布（`entity/` 已移除） |
| [utils.md](utils.md) | http / notification / modal / tc / vnc |
| [pages.md](pages.md) | Main.vue（组合根）与 Popup.vue |
| [important-files.md](important-files.md) | background / content / manifest / popup / 构建配置 |

## 阅读顺序建议

1. 先看 [index.md](index.md) 了解整体架构与调用链；
2. 再看 [pages.md](pages.md) 与 [components.md](components.md) 理解界面与状态；
3. 接口细节查 [api.md](api.md)，通用能力查 [utils.md](utils.md)；
4. 扩展清单、后台与内容脚本查 [important-files.md](important-files.md)。

## 维护规则

- 代码变更时同步更新对应文档；删除文件时同步删除或改写相关章节。
- 后端字段契约以 `src/api/host.ts` 的类型为准。
- `.trae/documents/` 下为历史实施方案记录，仅用于追溯设计过程，不代表当前代码；最新实现以本目录文档与代码为准。
