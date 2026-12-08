/**
 * 每个人的颜色：光标、在线名单、逐行作者用的是同一个（M6f 起）。返回十六进制：y-codemirror.next 画选区背景时会在颜色后面拼透明度。
 *
 * M6f 按 user id 的哈希取色相，两三个人的队里常常撞成两个相近的紫色，逐行作者上分不清谁是谁（M6g 改它的起因之一）。
 * 现在队员按 id 排好序，依次取一组彼此分得开的颜色：同一支队 8 人以内不会重色；各个浏览器算出来也一样——
 * 名单是服务端发的同一份，排序只看 id，谁改了名字颜色不变。不在名单里的人（老师、已经离队的）仍按哈希取色。
 *
 * 纯函数，不 import API 客户端：Node 里的测试要用
 */

const PALETTE = ['#2563eb', '#dc2626', '#059669', '#d97706', '#7c3aed', '#0891b2', '#db2777', '#65a30d'] as const

export function userColor(userId: string, team: readonly string[] = []): { color: string; colorLight: string } {
  const index = [...team].sort().indexOf(userId)
  const color = index >= 0 ? PALETTE[index % PALETTE.length]! : hashColor(userId)
  return { color, colorLight: `${color}33` }
}

function hashColor(userId: string): string {
  let hash = 0
  for (const ch of userId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return hslToHex(hash % 360, 65, 45)
}

function hslToHex(h: number, s: number, l: number): string {
  const sat = s / 100
  const light = l / 100
  const a = sat * Math.min(light, 1 - light)
  const channel = (n: number) => {
    const k = (n + h / 30) % 12
    const v = light - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)))
    return Math.round(v * 255).toString(16).padStart(2, '0')
  }
  return `#${channel(0)}${channel(8)}${channel(4)}`
}
