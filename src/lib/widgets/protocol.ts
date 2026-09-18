import type { WidgetSnapshot } from './sources'

export interface WidgetTheme {
  [cssVar: `--${string}`]: string
  scheme?: 'light' | 'dark'
}

export type HostMessage =
  | { type: 'start'; code: string; data: WidgetSnapshot; state: unknown; theme: WidgetTheme }
  | { type: 'data'; data: WidgetSnapshot }
  | { type: 'theme'; theme: WidgetTheme }
  | { type: 'annotate'; on: boolean }
  | { type: 'stop' }

export type ShimMessage =
  | { type: 'ready' }
  | { type: 'rendered' }
  | { type: 'error'; message: string; unsupported: boolean }
  | { type: 'stalled' }
  | { type: 'state'; state: unknown }
  | { type: 'propose'; events: unknown[] }
  | { type: 'picked'; target: string; excerpt: string }

/** 小组件草稿状态的上限（序列化后） */
export const MAX_STATE_CHARS = 64_000

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : '')

/**
 * 沙箱外壳是自己写的，但它的消息同样逐字段校验再用：外壳的输入来自模型代码，
 * 真出了漏洞，宿主这一层还能兜住形状。
 */
export function readShimMessage(raw: unknown): ShimMessage | null {
  if (!raw || typeof raw !== 'object') return null
  const m = raw as Record<string, unknown>
  switch (m.type) {
    case 'ready':
    case 'rendered':
    case 'stalled':
      return { type: m.type }
    case 'error':
      return { type: 'error', message: text(m.message, 500) || '出错了', unsupported: m.code === 'unsupported' }
    case 'state':
      return { type: 'state', state: m.state }
    case 'propose':
      return Array.isArray(m.events) && m.events.length <= 20 ? { type: 'propose', events: m.events } : null
    case 'picked':
      return { type: 'picked', target: text(m.target, 300), excerpt: text(m.excerpt, 80) }
    default:
      return null
  }
}

/** 草稿状态转成可以落库的纯 JSON；超限或转不了就返回 undefined，不存 */
export function normalizeState(state: unknown): unknown {
  try {
    const json = JSON.stringify(state)
    if (json === undefined || json.length > MAX_STATE_CHARS) return undefined
    return JSON.parse(json)
  } catch {
    return undefined
  }
}
