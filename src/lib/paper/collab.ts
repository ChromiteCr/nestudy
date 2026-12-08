import { BASE } from '@/lib/api'

/**
 * 论文协同在前端这一侧的约定。
 *
 * **`TEXT_KEY` 必须和服务端 server/src/paper-doc.ts 一字不差。** 不一致的后果是安静的：
 * 连得上、光标在动，但谁打的字都到不了谁那里，而且没有任何报错。
 */
export const TEXT_KEY = 'content'

/** 与服务端 access.ts 的 docName 同形。服务端会校验形状并查库确认归属 */
export function docName(paperId: string, fileId: string): string {
  return `paper:${paperId}:file:${fileId}`
}

/** 协同的 WebSocket 地址。线上走 Caddy 的 /api/collab；本地开发时 vite 把它代理到 8082 */
export function collabUrl(): string {
  if (/^https?:\/\//.test(BASE)) return `${BASE.replace(/^http/, 'ws')}/collab`
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws'
  return `${scheme}://${location.host}${BASE}/collab`
}
