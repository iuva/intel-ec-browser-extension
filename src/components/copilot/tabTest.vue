<!-- tabTest.vue -->
<script setup lang="ts">
import { inject, onUnmounted, ref, watch } from 'vue'
import StateCard from './stateCard.vue'
import {
  PANEL_API_KEY,
  PANEL_VISIBILITY_KEY,
  type CopilotAvailableHost,
  type HostStatusStats,
  type PanelApi,
  type PanelVisibilityApi,
} from './context'
import { imgSearchAvatar, imgTcNotDetected, imgTimeout, imgNoMatch } from './images'
import { checkVncInstalled } from '/@/utils/vnc'

/**
 * 「Let's Test」页签（原型 data-tab="available"）状态机：
 * idle 等待选中 TC_ID → selected 加载成功 / loading 加载中 / timeout 加载失败 / no-match 无匹配
 * → tc-not-detected TC_ID 未检测到。
 *
 * 入参：
 * - tcId 当前选中的 TC_ID（由面板外壳在可见时下发）；非空即加载对应 HOST 列表
 *
 * 回调事件：
 * - user-hint 顶栏用户文案联动（idle 态提示，其余态回传 null 还原用户邮箱）
 *
 * 数据来源：getAvailableList（游标分页 + 滚动到底自动加载）。
 */
type TestHostItem = CopilotAvailableHost

const PAGE_SIZE = 50

const props = withDefaults(defineProps<{
  tcId?: string | null
  /** 当前登录用户邮箱（判断 Running HOST 的占用者是否为自己） */
  userEmail?: string
}>(), {
  tcId: null,
  userEmail: '',
})

const emit = defineEmits<{
  (e: 'user-hint', hint: string | null): void
}>()

const panel = inject<PanelApi | null>(PANEL_API_KEY, null)
/** 面板可见性（Main.vue provide）；未提供时静默不生效 */
const panelVisibility = inject<PanelVisibilityApi | null>(PANEL_VISIBILITY_KEY, null)

type TestState = 'idle' | 'selected' | 'loading' | 'timeout' | 'no-match' | 'tc-not-detected'

const state = ref<TestState>('idle')
const selectedTcId = ref<string | null>(null)
const hosts = ref<TestHostItem[]>([])
const total = ref(0)
/** 分页游标：上一页最后一个 host_id；首屏/末页为 null */
const lastId = ref<string | null>(null)
const stats = ref<HostStatusStats>({ Free: 0, Occupied: 0, Running: 0, Offline: 0 })
/** 首屏加载失败的详细原因（含接口与调用入参） */
const loadError = ref('')
const loadingMore = ref(false)
const hasMore = ref(false)

let requestSeq = 0

/** 搜索条件（原型 hostQuery） */
const searchName = ref('')
const searchStatus = ref<'all' | TestHostItem['status']>('all')
/** 已生效的搜索条件：点击 Search / 回车后才提交给接口（输入框修改不影响已加载结果） */
const appliedName = ref('')
const appliedStatus = ref<'all' | TestHostItem['status']>('all')

const STATUS_OPTIONS: Array<{ value: 'all' | TestHostItem['status']; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'Free', label: 'Free' },
  { value: 'Occupied', label: 'Occupied' },
  { value: 'Running', label: 'Running' },
  { value: 'Offline', label: 'Offline' },
]

/** 搜索条件 → 接口入参（hostname 为空、status 为 all 时不传） */
const searchParams = () => ({
  hostname: appliedName.value || undefined,
  status: appliedStatus.value === 'all' ? undefined : appliedStatus.value,
})

const setUserHint = (hint: string | null) => emit('user-hint', hint)

/** 原型 setDemoState：状态切换与顶栏提示（TC_ID 由入参驱动） */
const setState = (next: TestState) => {
  state.value = next
  setUserHint(next === 'idle' ? 'Loading user info …' : null)
}

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e || 'Unknown error'))

/** Running 且占用者是自己时才展示 Remote（occupier 为占用者邮箱） */
const canRemote = (host: TestHostItem): boolean => {
  const self = props.userEmail.trim().toLowerCase()
  return host.status === 'Running' && !!self && host.occupier?.trim().toLowerCase() === self
}

/**
 * 拉起 RealVNC 前先经 native host 确认本机已安装 Viewer；
 * 未安装/本地组件不可用时直接提示，避免先占用 HOST 再失败。
 */
const ensureVncInstalled = async (): Promise<boolean> => {
  const availability = await checkVncInstalled()
  if (availability.available) return true
  const viewerMissing = availability.reason === 'viewer-not-found'
  panel?.showResult({
    success: false,
    title: viewerMissing ? 'RealVNC Viewer not installed' : 'RealVNC native host unavailable',
    message: viewerMissing
      ? 'VNC Viewer was not found on this machine. Install RealVNC Viewer, then retry.'
      : 'The RealVNC native host is not available. Run the extension installer / native host setup, then retry.',
    actions: [{ text: 'Close', action: 'close', style: 'cancel' }],
  })
  return false
}

/** 按 TC_ID 加载 HOST 列表：首屏重置并并行拉取独立 stats 接口 */
const loadHostList = async (tcId: string) => {
  const seq = ++requestSeq
  selectedTcId.value = tcId
  hosts.value = []
  total.value = 0
  lastId.value = null
  hasMore.value = false
  loadError.value = ''
  setState('loading')
  // 重置统计，等 stats 接口返回后再填充
  stats.value = { Free: 0, Occupied: 0, Running: 0, Offline: 0 }
  try {
    // 列表 + 统计并行请求（统计接口独立于分页）
    const [page, statsRaw] = await Promise.all([
      panel?.fetchAvailableHosts({ tcId, pageSize: PAGE_SIZE, ...searchParams() }),
      panel?.fetchHostStats({ tcId }),
    ])
    if (!page) throw new Error('Panel API unavailable')
    if (seq !== requestSeq) return
    hosts.value = page.data.hosts
    total.value = page.data.total
    lastId.value = page.data.last_id ?? null
    hasMore.value = page.data.has_next
    // 独立 stats 接口返回（snake_case），映射到 PascalCase
    if (statsRaw) {
      stats.value = {
        Free: statsRaw.free,
        Occupied: statsRaw.occupied,
        Running: statsRaw.running,
        Offline: statsRaw.offline,
      }
    }
    setState(page.data.hosts.length > 0 ? 'selected' : 'no-match')
  } catch (e) {
    if (seq !== requestSeq) return
    lastId.value = null
    hasMore.value = false
    loadError.value = errorMessage(e)
    setState('timeout')
  }
}

/** 追加下一页；失败保留游标，下次滚动自动重试 */
const loadMore = async () => {
  if (state.value !== 'selected' || !hasMore.value || loadingMore.value || !selectedTcId.value) return
  const seq = requestSeq
  loadingMore.value = true
  try {
    const page = await panel?.fetchAvailableHosts({
      tcId: selectedTcId.value,
      lastId: lastId.value ?? undefined,
      pageSize: PAGE_SIZE,
      ...searchParams(),
    })
    if (!page) throw new Error('Panel API unavailable')
    if (seq !== requestSeq) return
    hosts.value.push(...page.data.hosts)
    total.value = page.data.total
    lastId.value = page.data.last_id ?? null
    hasMore.value = page.data.has_next
  } catch {
    // 保留游标，等待下次滚动重试
  } finally {
    if (seq === requestSeq) loadingMore.value = false
  }
}

const onScroll = (e: Event) => {
  const el = e.target as HTMLElement
  if (el.scrollHeight - el.scrollTop - el.clientHeight <= 24) loadMore()
}

/** 入参 TC_ID 驱动：非空加载列表，为空进入「TC not detected」 */
watch(() => props.tcId, (tcId) => {
  if (tcId) {
    void loadHostList(tcId)
    return
  }
  resetForReopen()
  selectedTcId.value = null
  setState('tc-not-detected')
}, { immediate: true })

onUnmounted(() => {
  requestSeq++
})

const retryLoad = () => {
  if (props.tcId) {
    void loadHostList(props.tcId)
    return
  }
  setState('tc-not-detected')
}

const retrySearchTc = () => {
  if (props.tcId) {
    void loadHostList(props.tcId)
    return
  }
  setState('idle')
}

/** 搜索：提交当前条件（hostname + status），按 TC_ID 重新拉取第一页 */
const applyQuery = () => {
  if (!props.tcId) return
  appliedName.value = searchName.value.trim()
  appliedStatus.value = searchStatus.value
  void loadHostList(props.tcId)
}

/** 重新打开面板或取消 TC_ID 时恢复原始列表：清空搜索条件、分页、列表与统计 */
function resetForReopen() {
  requestSeq++
  searchName.value = ''
  searchStatus.value = 'all'
  appliedName.value = ''
  appliedStatus.value = 'all'
  hosts.value = []
  total.value = 0
  lastId.value = null
  hasMore.value = false
  loadError.value = ''
  loadingMore.value = false
  stats.value = { Free: 0, Occupied: 0, Running: 0, Offline: 0 }
}

/**
 * 面板可见性（Main.vue 下发）：
 * 隐藏时只失效在途请求（保留画面直到关闭动画结束）；显示时重置为全新列表并重新拉第一页。
 */
watch(
  () => panelVisibility?.visible.value,
  (visible) => {
    if (visible === undefined) return
    if (!visible) {
      requestSeq++
      return
    }
    resetForReopen()
    if (props.tcId) {
      void loadHostList(props.tcId)
    } else {
      setState('tc-not-detected')
    }
  },
)

/** Start Test：确认后建立连接并拉起 RealVNC，成功后刷新列表 */
const onStartTest = async (host: TestHostItem) => {
  if (!(await ensureVncInstalled())) return

  const ok = await panel?.confirm({
    title: 'Start Test',
    message: `Start test on "${host.user_name}"? It will be occupied for the current test task.`,
    confirmText: 'Start',
    type: 'info',
  })
  if (!ok) return

  panel?.showLoading(`Starting test on "${host.user_name}"…`)
  try {
    await panel?.connectHost({
      hostId: host.host_id,
      hostRecId: host.host_rec_id,
      host: host.user_name,
      tcId: selectedTcId.value,
    })
    panel?.showResult({
      success: true,
      title: 'Test started',
      message: `RealVNC is connecting to "${host.user_name}".`,
      autoClose: 4000,
    })
    if (selectedTcId.value) await loadHostList(selectedTcId.value)
  } catch (e) {
    panel?.showResult({
      success: false,
      title: 'Start test failed',
      message: errorMessage(e),
      actions: [{ text: 'Close', action: 'close', style: 'cancel' }],
      // 点击 Close 关闭失败浮层后刷新列表
      onAction() {
        if (selectedTcId.value) void loadHostList(selectedTcId.value)
      },
    })
  }
}

/** Remote：确认后建立连接并拉起 RealVNC */
const onRemote = async (host: TestHostItem) => {
  if (!(await ensureVncInstalled())) return

  const ok = await panel?.confirm({
    title: 'Connect',
    message: `Connect to "${host.user_name}" via RealVNC?`,
    confirmText: 'Connect',
    type: 'info',
  })
  if (!ok) return

  panel?.showLoading(`Connecting to "${host.user_name}"…`)
  try {
    await panel?.connectHost({
      hostId: host.host_id,
      hostRecId: host.host_rec_id,
      host: host.user_name,
      tcId: selectedTcId.value,
    })
    panel?.showResult({
      success: true,
      title: 'VNC connected',
      message: `RealVNC is connecting to "${host.user_name}".`,
      autoClose: 4000,
    })
    if (selectedTcId.value) await loadHostList(selectedTcId.value)
  } catch (e) {
    panel?.showResult({
      success: false,
      title: 'Connect failed',
      message: errorMessage(e),
      actions: [{ text: 'Close', action: 'close', style: 'cancel' }],
    })
  }
}

/**
 * 状态机控制（预留业务接入）：
 * - setState(next) 直接切换状态
 * - loadHostList(tcId) 以指定 TC_ID 进入「加载中 → 列表」流程
 */
defineExpose({
  setState,
  loadHostList,
})
</script>

<template>
  <div class="cpu-copilot-test-layout">
    <div class="test-content">
      <!-- 状态1：等待识别用户信息与 TC_ID -->
      <StateCard
        v-if="state === 'idle'"
        :img="imgSearchAvatar"
        title="Loading user info & TC_ID"
        reason="Select a TC_ID in PHOENIX to load its HOST list"
        scan
      />

      <!-- 状态6：TC_ID 未检测到 -->
      <StateCard
        v-else-if="state === 'tc-not-detected'"
        :img="imgTcNotDetected"
        title="TC not detected"
        reason="No checked TC_ID found. Refresh to re-check, or switch to [Query] to find HOSTs"
      />

      <!-- 已选中 TC_ID：banner + 搜索区 + 列表（状态2/3/4/5 共用布局） -->
      <template v-else>
        <div class="test-tcid-banner">
          <div class="test-tcid-text">
            Selected TC_ID: <span class="tcid-highlight">{{ selectedTcId }}</span>
          </div>
          <div v-if="state === 'selected' || state === 'no-match'" class="test-tcid-stats">
            <div class="test-tcid-stat-item">
              <span class="test-tcid-stat-dot is-free"></span>
              <span class="test-tcid-stat-label">FREE</span>
              <span class="test-tcid-stat-count">{{ stats.Free }}</span>
            </div>
            <div class="test-tcid-stat-item">
              <span class="test-tcid-stat-dot is-occupied"></span>
              <span class="test-tcid-stat-label">OCC</span>
              <span class="test-tcid-stat-count">{{ stats.Occupied }}</span>
            </div>
            <div class="test-tcid-stat-item">
              <span class="test-tcid-stat-dot is-running"></span>
              <span class="test-tcid-stat-label">RUN</span>
              <span class="test-tcid-stat-count">{{ stats.Running }}</span>
            </div>
            <div class="test-tcid-stat-item">
              <span class="test-tcid-stat-dot is-offline"></span>
              <span class="test-tcid-stat-label">OFF</span>
              <span class="test-tcid-stat-count">{{ stats.Offline }}</span>
            </div>
          </div>
        </div>

        <div class="test-search-area">
          <input
            v-model="searchName"
            class="test-search-input"
            type="text"
            placeholder="Enter HOST name"
            @keydown.enter="applyQuery"
          />
          <select v-model="searchStatus" class="test-search-select">
            <option
              v-for="opt in STATUS_OPTIONS"
              :key="opt.value"
              :value="opt.value"
            >{{ opt.label }}</option>
          </select>
          <button type="button" class="test-search-btn" @click="applyQuery">Search</button>
        </div>

        <div class="test-host-list" @scroll.passive="onScroll">
          <!-- 状态4：加载失败 -->
          <StateCard
            v-if="state === 'timeout'"
            :img="imgTimeout"
            title="Load failed"
            :reason="loadError || 'HOST list API (POST /api/v1/host/hosts/available) failed. Check network & retry'"
            btn-text="Retry"
            @action="retryLoad"
          />

          <!-- 状态5：无匹配 -->
          <StateCard
            v-else-if="state === 'no-match'"
            :img="imgNoMatch"
            title="No matching HOST"
            reason="No available HOST under this TC_ID matches"
          />

          <!-- 列表 loading（首屏 / 搜索重新加载） -->
          <div v-else-if="state === 'loading'" class="test-loading-spinner">
            <div class="spinner-ring"></div>
            <div class="test-loading-text">Loading HOST list…</div>
          </div>

          <!-- 状态3：HOST 列表 -->
          <template v-else>
            <StateCard
              v-if="hosts.length === 0"
              :img="imgNoMatch"
              title="No matching HOST"
              reason="No available HOST under this TC_ID matches"
            />
            <div
              v-for="host in hosts"
              :key="host.host_rec_id"
              class="test-host-card"
            >
              <div class="test-host-card-header">
                <span class="test-host-name">{{ host.user_name }}</span>
                <span class="test-host-status" :class="`is-${host.status.toLowerCase()}`">{{ host.status }}</span>
              </div>
              <div class="test-host-fields">
                <div class="test-host-field">
                  <span class="test-host-field-label">Used By </span>
                  <span class="test-host-field-value">{{ host.status === 'Offline' ? '--' : (host.occupier || 'You can use this HOST') }}</span>
                </div>
                <div class="test-host-field">
                  <span class="test-host-field-label">Used Time</span>
                  <span class="test-host-field-value">{{ host.occupy_time || '--' }}</span>
                </div>
                <div class="test-host-field">
                  <span class="test-host-field-label">Occupy Dur</span>
                  <span class="test-host-field-value">{{ host.occupy_duration || '--' }}</span>
                </div>
              </div>
              <!-- Running 且占用者是自己：Remote 按钮 -->
              <div v-if="canRemote(host)" class="test-host-footer">
                <button type="button" class="btn-remote" @click="onRemote(host)">Remote</button>
              </div>
              <!-- Free/Offline：Start Test 按钮（Offline 禁用） -->
              <div
                v-else-if="host.status === 'Free' || host.status === 'Offline'"
                class="test-host-footer"
              >
                <button
                  type="button"
                  class="btn-occupy"
                  :disabled="host.status === 'Offline'"
                  :title="host.status === 'Offline' ? 'HOST offline — cannot start' : undefined"
                  @click="onStartTest(host)"
                >Start Test</button>
              </div>
            </div>
            <div v-if="hosts.length > 0 && (loadingMore || !hasMore)" class="list-footer">
              <template v-if="loadingMore">
                <span class="footer-spinner"></span>
                <span>Loading more…</span>
              </template>
              <template v-else>All HOSTs loaded</template>
            </div>
          </template>
        </div>
      </template>
    </div>
  </div>
</template>

<style lang="less" scoped>
/* ===== 我要去测试 Tab 布局（原型 .test-layout / .test-content） ===== */
.cpu-copilot-test-layout {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.test-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-width: 0;
}

/* 区域1：TC_ID banner */
.test-tcid-banner {
  padding: 1.244vh 1.778vh;
  background: linear-gradient(135deg, #eff5fb 0%, #f7fafd 100%);
  border-bottom: 0.107vh solid #d6e8f5;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.test-tcid-text {
  font-size: 1.298vh;
  font-weight: 600;
  color: #447dbc;
  line-height: 1.4;
}

.tcid-highlight {
  display: inline-block;
  background: #447dbc;
  color: #fff;
  padding: 0.178vh 0.889vh;
  border-radius: 0.444vh;
  font-variant-numeric: tabular-nums;
  margin-left: 0.533vh;
}

.test-tcid-stats {
  display: flex;
  gap: 1.067vh;
  font-size: 1.12vh;
  font-weight: 500;
}

.test-tcid-stat-item {
  display: flex;
  align-items: center;
  gap: 0.356vh;
}

.test-tcid-stat-dot {
  width: 0.711vh;
  height: 0.711vh;
  border-radius: 50%;

  &.is-free {
    background: #10b981;
  }
  &.is-occupied {
    background: #f59e0b;
  }
  &.is-running {
    background: #3b82f6;
  }
  &.is-offline {
    background: #9ca3af;
  }
}

.test-tcid-stat-label {
  color: #6b7280;
}

.test-tcid-stat-count {
  color: #1f2937;
  font-weight: 600;
}

/* 区域2：搜索区 */
.test-search-area {
  padding: 1.422vh 1.778vh;
  display: flex;
  align-items: center;
  gap: 1.067vh;
  border-bottom: 0.107vh solid #e5e7eb;
  background: #ffffff;
  flex-shrink: 0;
}

.test-search-input {
  flex: 1;
  min-width: 0;
  height: 3.556vh;
  padding: 0 1.244vh;
  font-family: inherit;
  font-size: 1.298vh;
  font-weight: 400;
  color: #1f2937;
  border: 0.178vh solid #d1d5db;
  border-radius: 0.711vh;
  outline: none;
  transition: border-color 0.2s;
  background: #fafbfc;

  &::placeholder {
    color: #b0b4ba;
  }

  &:focus {
    border-color: #83c1e8;
    background: #ffffff;
  }
}

.test-search-select {
  height: 3.556vh;
  padding: 0 3.2vh 0 1.244vh;
  font-family: inherit;
  font-size: 1.298vh;
  font-weight: 500;
  color: #1f2937;
  border: 0.178vh solid #d1d5db;
  border-radius: 0.711vh;
  background: #fafbfc url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' fill='none'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%239CA3AF' stroke-width='1.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat right 0.889vh center;
  -webkit-appearance: none;
  appearance: none;
  cursor: pointer;
  outline: none;
  transition: border-color 0.2s;

  &:focus {
    border-color: #83c1e8;
  }
}

.test-search-btn {
  height: 3.556vh;
  padding: 0 1.778vh;
  font-family: inherit;
  font-size: 1.298vh;
  font-weight: 600;
  color: #ffffff;
  background: #447dbc;
  border: none;
  border-radius: 0.711vh;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.2s, box-shadow 0.2s;
  flex-shrink: 0;

  &:hover {
    background: #3a6aa5;
    box-shadow: 0 0.356vh 1.067vh rgba(68, 125, 188, 0.25);
  }

  &:active {
    background: #2f5a8f;
  }
}

/* 区域3：HOST 列表 */
.test-host-list {
  flex: 1;
  overflow-y: auto;
  scrollbar-gutter: stable;
  padding: 1.067vh 2.133vh;
  display: flex;
  flex-direction: column;
  gap: 1.067vh;
  background: #fafbfc;

  &::-webkit-scrollbar {
    width: 0.711vh;
  }
  &::-webkit-scrollbar-track {
    background: transparent;
  }
  &::-webkit-scrollbar-thumb {
    background: #d1d5db;
    border-radius: 0.356vh;
  }
  &::-webkit-scrollbar-thumb:hover {
    background: #9ca3af;
  }
}

/* 无限滚动底部状态（Loading more… / All HOSTs loaded） */
.list-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.711vh;
  padding: 1.067vh 0 0.356vh;
  color: #9ca3af;
  font-size: 1.12vh;
}

.footer-spinner {
  width: 1.6vh;
  height: 1.6vh;
  border: 0.178vh solid #e5e9ef;
  border-top-color: #447dbc;
  border-radius: 50%;
  animation: cpu-spinner-rotate 0.8s linear infinite;
}

/* HOST 卡片（原型 .test-host-card） */
.test-host-card {
  background: #ffffff;
  border: 0.178vh solid #e8ecf1;
  border-radius: 1.244vh;
  padding: 1.6vh 1.778vh;
  box-shadow: 0 0.178vh 0.711vh rgba(0, 0, 0, 0.03), 0 0.533vh 1.778vh rgba(131, 193, 232, 0.06);
  display: flex;
  flex-direction: column;
  gap: 0;
  transition: box-shadow 0.2s, border-color 0.2s;

  &:hover {
    box-shadow: 0 0.356vh 1.422vh rgba(0, 0, 0, 0.05), 0 1.067vh 2.844vh rgba(131, 193, 232, 0.1);
    border-color: #c0daeb;
  }
}

.test-host-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 1.067vh;
  margin-bottom: 1.067vh;
  border-bottom: 0.107vh solid #f0f2f5;
}

.test-host-name {
  font-size: 1.476vh;
  font-weight: 700;
  color: #1a1d21;
}

/* 状态胶囊（原型 .test-host-status） */
.test-host-status {
  display: inline-flex;
  align-items: center;
  gap: 0.533vh;
  font-size: 1.12vh;
  font-weight: 500;
  padding: 0.356vh 1.067vh;
  border-radius: 3.556vh;
  line-height: 1;

  &::before {
    content: '';
    width: 0.622vh;
    height: 0.622vh;
    border-radius: 50%;
  }

  &.is-free {
    color: #16a34a;
    background: #f0fdf4;

    &::before {
      background: #16a34a;
    }
  }

  &.is-occupied {
    color: #d97706;
    background: #fffbeb;

    &::before {
      background: #d97706;
      animation: cpu-status-pulse 2s ease-in-out infinite;
    }
  }

  &.is-running {
    color: #447dbc;
    background: #eff5fb;

    &::before {
      background: #447dbc;
      animation: cpu-status-pulse 2s ease-in-out infinite;
    }
  }

  &.is-offline {
    color: #9ca3af;
    background: #f3f4f6;

    &::before {
      background: #d1d5db;
    }
  }
}

.test-host-fields {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.test-host-field {
  display: flex;
  align-items: center;
  min-height: 2.311vh;
  padding: 0.178vh 0;
}

.test-host-field-label {
  font-size: 1.298vh;
  font-weight: 500;
  color: #9ca3af;
  flex-shrink: 0;
  width: 8.889vh;

  &::after {
    content: '：';
  }
}

.test-host-field-value {
  font-size: 1.476vh;
  font-weight: 600;
  color: #1a1d21;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.test-host-footer {
  display: flex;
  justify-content: flex-end;
  padding-top: 1.067vh;
  margin-top: 1.067vh;
  border-top: 0.107vh solid #f0f2f5;
}

/* 按钮（原型 .btn-occupy / .btn-remote） */
.btn-occupy {
  padding: 0.711vh 1.6vh;
  font-family: inherit;
  font-size: 1.298vh;
  font-weight: 600;
  color: #ffffff;
  background: #447dbc;
  border: none;
  border-radius: 0.711vh;
  cursor: pointer;
  transition: background 0.2s, box-shadow 0.2s;

  &:hover {
    background: #3a6aa5;
    box-shadow: 0 0.356vh 1.067vh rgba(68, 125, 188, 0.25);
  }

  &:active {
    background: #2f5a8f;
  }

  &:disabled {
    opacity: 1;
    background: #9ca3af;
    color: #ffffff;
    cursor: not-allowed;
    box-shadow: none;
  }
}

.btn-remote {
  padding: 0.711vh 1.6vh;
  font-family: inherit;
  font-size: 1.298vh;
  font-weight: 600;
  color: #447dbc;
  background: #ffffff;
  border: 0.178vh solid #447dbc;
  border-radius: 0.711vh;
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s, color 0.2s;

  &:hover {
    background: #f0f7fd;
  }

  &:active {
    background: #dcebf8;
  }
}

/* 列表 loading（原型 .test-loading-spinner / .spinner-ring） */
.test-loading-spinner {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.6vh;
}

.spinner-ring {
  width: 5.333vh;
  height: 5.333vh;
  border: 0.498vh solid #e3eaf1;
  border-top-color: #83c1e8;
  border-radius: 50%;
  animation: cpu-spinner-rotate 0.8s linear infinite;
}

.test-loading-text {
  font-size: 1.476vh;
  font-weight: 500;
  color: #6b7280;
}

@keyframes cpu-spinner-rotate {
  to {
    transform: rotate(360deg);
  }
}

@keyframes cpu-status-pulse {
  0%,
  100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.4;
    transform: scale(0.85);
  }
}
</style>
