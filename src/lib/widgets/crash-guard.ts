/**
 * 防连环崩溃：小组件启动前记一笔，画出第一屏（或明确报错 / 被停掉）就划掉。
 * 下次打开还留着这笔，说明上次那一下把标签页带崩了——那就先别自动跑它。
 * 记在 localStorage 而不是 IndexedDB：崩溃前来不及等异步写完。
 */
const KEY = 'nestudy-widgets-starting'

function read(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, number>
  } catch {
    return {}
  }
}

function write(value: Record<string, number>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    // 隐私模式下写不进去就算了，只是少一道保护
  }
}

export function markStarting(id: string): void {
  write({ ...read(), [id]: Date.now() })
}

export function markSettled(id: string): void {
  const value = read()
  if (!(id in value)) return
  delete value[id]
  write(value)
}

export function crashedLastTime(id: string): boolean {
  return id in read()
}

// 正常关页、刷新不算崩
addEventListener('pagehide', () => write({}))
