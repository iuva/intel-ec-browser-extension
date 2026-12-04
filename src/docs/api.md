# API 接口模块

`src/api/` 封装与后端/HSDES 的交互。所有请求都经 `utils/http.ts` 的 `proxyFetch` 发往 background，再由 background 执行实际 `fetch`（`credentials`、`headers`、`body` 原样透传），因此内容脚本中无需处理 CORS。

相对路径会与 `VITE_BASE_URL`（如 `http://shfivbob_pc:8000/api/v1`）拼接；绝对 `http(s)://` 地址不拼接。

## auth.ts

| 方法 | 请求 | 说明 |
|------|------|------|
| `getUserInfo()` | `GET https://hsdes.intel.com/rest/user?expand=personal` | 携带 cookie，获取 HSDES 用户信息；组合根取 `original_user` 传给 `userAuth` |
| `userAuth(userId: string)` | `POST https://plan.xcopilot.intel.com/api/v1/auth/login`，body `{ idsid: userId }` | 换取业务用户信息，返回 `user.full_name` / `user.email` |

## host.ts

```ts
const urls = {
  available: '/host/hosts/available',   // 可用 HOST 列表（Let's Test）
  retry:     '/host/hosts/retry-vnc',   // 待恢复 HOST 列表（My HOST）
  release:   '/host/hosts/release',     // 释放 HOST
  connect:   '/host/hosts/vnc/connect', // 连接信息（hostInfo / reportConnect 均指向此地址）
  report:    '/host/hosts/vnc/report',  // 已声明，当前代码未使用
  stats:     '/host/hosts/stats',       // HOST 状态统计
}
```

### 方法

| 方法 | 路径 | 入参 | 返回 |
|------|------|------|------|
| `getAvailableList(data)` | `POST /host/hosts/available` | `AvailableHostQuery`（`page_size` 默认 50） | `AvailableHostPage` |
| `getRetryList(data)` | `POST /host/hosts/retry-vnc` | `RetryHostQuery`（`page_size` 默认 50，`cursor` 默认 `null`） | `HostListPage<OccupiedHostVO>` |
| `releaseHost(data)` | `POST /host/hosts/release` | `{ user_id, host_list: [host_id] }` | 原样响应 |
| `hostInfo(data)` | `POST /host/hosts/vnc/connect` | 连接参数 | 原样响应 |
| `reportConnect(data)` | `POST /host/hosts/vnc/connect` | `tcId` 存在时 `{ id, user_id, tc_id, cycle_name, user_name }`，否则 `{ id }` | 原样响应（`data.{ip,port,password,username}`） |
| `fetchHostStats(data)` | `POST /host/hosts/stats` | `{ tc_id, cycle_name, user_name }` | `HostStatsPage` |

### 数据类型

```ts
interface HostListPage<T> {
  code: number
  data: {
    hosts: T[]
    total: number
    has_next: boolean
    /** 上一页最后一个 host_id；首屏/末页为 null */
    last_id?: string | null
  }
}

interface AvailableHostVO {
  host_id: string
  host_rec_id?: string
  user_name: string
  host_name: string
  status: 'Free' | 'Occupied' | 'Running' | 'Offline'
  occupier?: string      // Used By
  occupy_time?: string   // Used Time
  occupy_duration?: string // Occupy Dur
}

interface OccupiedHostVO {
  host_id: string
  host_rec_id?: string
  tc_id: string
  host_name: string
  user_name: string
  status: 'Occupied' | 'Running'
  last_time?: string
  occupy_time?: string
  occupier?: string      // Occupy Dur（字段名沿用接口原始定义）
}

interface AvailableHostPage extends HostListPage<AvailableHostVO> {
  stats: HostStatusStats
}

interface HostStatsPage {
  code: number
  data: { total: number; free: number; occupied: number; running: number; offline: number }
}
```

- 列表分页使用 `last_id`（请求时为上一页最后一个 `host_id`），响应 `has_next` 表示是否还有下一页。
- 状态统计接口返回 snake_case（`free/occupied/running/offline`），页签内映射为 `HostStatusStats`（`Free/Occupied/Running/Offline`）。
- 错误提示中出现的 `/api/v1/...` 是 `VITE_BASE_URL` 已包含的前缀，便于定位实际请求地址。

## 相关代码

- 请求封装：[utils/http.ts](utils.md)
- 页签调用入口：[components.md](components.md)（`PanelApi`）
