import type { BuildLast, BuildLive, BuildOutcome, BuildView, LatexIssue, PaperFileView } from '../api/types'

/**
 * 编译相关的纯逻辑：状态怎么说、多久拉一次、是不是被中断了、问题对应到哪个文件、快捷键。
 *
 * 不 import 任何带环境的东西（API 客户端读 import.meta.env），这样能在 Node 里直接测。
 */

/** 正在进行的那一次怎么说 */
export function liveLabel(live: BuildLive): string {
  if (live.state === 'running') return live.again ? '编译中，完了再编一次' : '编译中'
  return live.ahead > 0 ? `排队中 · 前面 ${live.ahead} 篇` : '排队中'
}

const OUTCOME_LABEL: Record<BuildOutcome, string> = {
  ok: '已编译',
  error: '有错误',
  timeout: '超时',
  out_of_memory: '内存超限',
  too_large: '论文太大',
  no_main: '找不到主文件',
  unavailable: '编译服务不可用',
  failed: '编译出错',
}

/** 结束了的那一次怎么说。成功带耗时，有错误带个数 */
export function outcomeLabel(last: BuildLast): string {
  if (last.status === 'ok') {
    const ms = last.workerMs ?? last.finishedAt - last.startedAt
    return `已编译 · ${(ms / 1000).toFixed(1)} 秒`
  }
  if (last.status === 'error') {
    const errors = last.issues.filter((issue) => issue.severity === 'error').length
    return errors > 0 ? `${errors} 个错误` : '有错误'
  }
  return OUTCOME_LABEL[last.status]
}

/** 下一次拉编译状态隔多久：有在进行的就 1 秒，没有就 10 秒——队友点了编译，这边也要看得到新 PDF */
export function pollDelay(view: BuildView | null): number {
  return view?.live ? 1000 : 10_000
}

/**
 * 我点了编译（服务端给的请求时刻），现在服务端既没有在进行的任务、最近一次结束的又早于那一刻：
 * 任务丢了，多半是 relay 重启。用服务端的时刻比，不受本机时钟影响
 */
export function wasInterrupted(requestedAt: number | null, view: BuildView | null): boolean {
  if (requestedAt === null || !view || view.live) return false
  return !view.last || view.last.finishedAt < requestedAt
}

/** 问题清单里的路径对到文件树里的哪个文件。只有文本文件能跳；对不上的（宏包内部、已经删掉的）返回 null */
export function fileIdForIssue(issue: LatexIssue, files: Pick<PaperFileView, 'id' | 'path' | 'kind'>[]): string | null {
  if (!issue.file) return null
  const wanted = issue.file.startsWith('./') ? issue.file.slice(2) : issue.file
  const hit = files.find((f) => f.kind === 'text' && (f.path === wanted || f.path === `${wanted}.tex`))
  return hit?.id ?? null
}

/** Ctrl+S / ⌘+S。带 Shift、Alt 的组合不算，输入法正在组字时也不算 */
export function isCompileShortcut(e: {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
  isComposing?: boolean
}): boolean {
  if (e.isComposing || e.shiftKey || e.altKey) return false
  if (!e.ctrlKey && !e.metaKey) return false
  return e.key === 's' || e.key === 'S'
}
