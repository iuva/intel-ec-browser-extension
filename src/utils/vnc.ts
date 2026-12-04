// VNC 连接工具
// 封装 hostInfo 组装、background 消息发送与结果判定，调用方只关心成功/失败

import browser from 'webextension-polyfill'

/** background 消息类型：调起 RealVNC */
export const VNC_CONNECT = 'vncConnect' as const

/** background 消息类型：经 native host 检测本机 RealVNC Viewer 是否已安装 */
export const VNC_CHECK = 'vncCheck' as const

/** reportConnect 返回的连接信息（ip 缺失视为无效连接信息） */
export interface VncConnectionData {
  ip?: string
  port?: number | string
  username?: string
  password?: string
  plaintext_password?: string
}

/** RealVNC 不可用原因：本机未装 Viewer / native host 未注册或不可用 */
export type VncUnavailableReason = 'viewer-not-found' | 'native-host-unavailable'

export interface VncAvailability {
  available: boolean
  vncPath?: string
  reason?: VncUnavailableReason
}

/** background vncCheck 的响应 */
interface VncCheckResponse {
  success?: boolean
  installed?: boolean
  vncPath?: string
  error?: string
}

/**
 * 经 background → native host（check_vnc）检测本机 RealVNC Viewer 是否已安装
 * 不抛异常：调用方根据 available / reason 决定提示文案
 */
export const checkVncInstalled = async (): Promise<VncAvailability> => {
  try {
    const res = await browser.runtime.sendMessage({ type: VNC_CHECK }) as VncCheckResponse | undefined
    if (res?.success && res.installed) {
      return { available: true, vncPath: res.vncPath }
    }
    // native host 正常响应但未找到 vncviewer（带 error 说明是 host 自身异常，如版本过旧）
    if (res?.success) {
      return res.error
        ? { available: false, reason: 'native-host-unavailable' }
        : { available: false, reason: 'viewer-not-found' }
    }
    return { available: false, reason: 'native-host-unavailable' }
  } catch {
    // connectNative 失败（native host 未注册 / 权限不允许）
    return { available: false, reason: 'native-host-unavailable' }
  }
}

/** background vncConnect 的响应 */
interface VncConnectResponse {
  success?: boolean
  error?: string
}

/**
 * 组装 hostInfo 并通知 background 调起 RealVNC
 * 连接信息无效或调起失败时抛出 Error，由调用方统一走失败分支
 */
export const connectVnc = async (data: VncConnectionData | null | undefined): Promise<void> => {
  if (!data?.ip) {
    throw new Error('No VNC connection info returned')
  }
  const res = await browser.runtime.sendMessage({
    type: VNC_CONNECT,
    hostInfo: {
      host: data.ip,
      port: data.port,
      password: data.password,
      username: data.username,
    },
  }) as VncConnectResponse | undefined
  if (!res?.success) {
    throw new Error(res?.error || 'Failed to launch RealVNC')
  }
}
