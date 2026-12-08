import { diffArrays, diffLines } from 'diff'

/**
 * 一个文件两个时刻之间的改动，算成「标在正文里」要的样子：新文本里哪些字是新加的，删掉的字插回哪个位置。
 *
 * 先按行比，再只对改动的那几段按词比。整篇按词比，几十万字的论文点一下要算很久；只按行比，
 * LaTeX 一段话往往是很长的一行，改一个字整段都标成改了。中文没有空格，按词切要靠 Intl.Segmenter。
 * 算不动（改动太多、超时）就退一步：词级算不动的那一段整段标出；行级也算不动，整篇标成改过，界面上说清楚。
 */

export interface InlineChanges {
  /** 新文本里新加的区间 [from, to)，下标是 UTF-16 码元，和 CodeMirror 一致 */
  inserted: { from: number; to: number }[]
  /** 删掉的文字，插回新文本的 at 位置 */
  deleted: { at: number; text: string }[]
  /** 新文本里有改动的行，从 1 开始 */
  lines: number[]
  /** 改动太多、没细到字：整篇标成了改过 */
  coarse: boolean
}

export interface DiffLimits {
  /** 按行比最多容许多少处编辑 */
  lineEdits: number
  /** 一段里按词比最多容许多少处编辑 */
  wordEdits: number
  timeoutMs: number
  /** 超过这么长的改动段不再按词比 */
  maxBlockChars: number
}

export const DIFF_LIMITS: DiffLimits = { lineEdits: 20_000, wordEdits: 4_000, timeoutMs: 800, maxBlockChars: 20_000 }

const segmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('zh', { granularity: 'word' }) : null

/** 切成词。空白和标点也各是一段，拼回去就是原文：删掉的字插回去的位置才算得准 */
export function tokenize(text: string): string[] {
  if (segmenter) return Array.from(segmenter.segment(text), (s) => s.segment)
  return text.match(/\s+|[A-Za-z0-9_]+|[\s\S]/gu) ?? []
}

export function inlineChanges(before: string, after: string, limits: DiffLimits = DIFF_LIMITS): InlineChanges {
  const result: InlineChanges = { inserted: [], deleted: [], lines: [], coarse: false }
  if (before === after) return result
  const parts = diffLines(before, after, { maxEditLength: limits.lineEdits, timeout: limits.timeoutMs })
  if (!parts) {
    result.coarse = true
    if (after) result.inserted.push({ from: 0, to: after.length })
    result.lines = Array.from({ length: countLines(after) }, (_, i) => i + 1)
    return result
  }

  let pos = 0
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!
    if (!part.added && !part.removed) {
      pos += part.value.length
      continue
    }
    const next = parts[i + 1]
    // 一段删、紧跟一段加（或者反过来）是「改了」：再按词细比
    if (next && ((part.removed && next.added) || (part.added && next.removed))) {
      const removed = part.removed ? part.value : next.value
      const added = part.added ? part.value : next.value
      words(removed, added, pos, limits, result)
      pos += added.length
      i++
      continue
    }
    if (part.removed) {
      result.deleted.push({ at: pos, text: part.value })
    } else {
      result.inserted.push({ from: pos, to: pos + part.value.length })
      pos += part.value.length
    }
  }
  result.lines = changedLines(after, result)
  return result
}

function words(removed: string, added: string, base: number, limits: DiffLimits, out: InlineChanges): void {
  const parts =
    removed.length + added.length > limits.maxBlockChars
      ? undefined
      : diffArrays(tokenize(removed), tokenize(added), { maxEditLength: limits.wordEdits, timeout: limits.timeoutMs })
  if (!parts) {
    out.deleted.push({ at: base, text: removed })
    if (added) out.inserted.push({ from: base, to: base + added.length })
    return
  }
  let pos = base
  for (const part of parts) {
    const text = part.value.join('')
    if (part.added) {
      out.inserted.push({ from: pos, to: pos + text.length })
      pos += text.length
    } else if (part.removed) {
      out.deleted.push({ at: pos, text })
    } else {
      pos += text.length
    }
  }
}

function countLines(text: string): number {
  let lines = 1
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) lines++
  return lines
}

export function lineStarts(text: string): number[] {
  const starts = [0]
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1)
  return starts
}

function lineAt(starts: number[], offset: number): number {
  let low = 0
  let high = starts.length - 1
  while (low < high) {
    const mid = (low + high + 1) >> 1
    if (starts[mid]! <= offset) low = mid
    else high = mid - 1
  }
  return low + 1
}

function changedLines(after: string, changes: InlineChanges): number[] {
  const starts = lineStarts(after)
  const lines = new Set<number>()
  for (const range of changes.inserted) {
    const first = lineAt(starts, range.from)
    const last = lineAt(starts, Math.max(range.from, range.to - 1))
    for (let line = first; line <= last; line++) lines.add(line)
  }
  for (const gone of changes.deleted) lines.add(lineAt(starts, gone.at))
  return [...lines].sort((a, b) => a - b)
}

/** 每一处改动的位置，从前往后。「上一处 / 下一处」按它跳 */
export function changePositions(changes: InlineChanges): number[] {
  const positions = new Set<number>([...changes.inserted.map((r) => r.from), ...changes.deleted.map((d) => d.at)])
  return [...positions].sort((a, b) => a - b)
}

export interface ChangePiece {
  kind: 'same' | 'added' | 'removed'
  text: string
}

/**
 * 把改动切成一段一段，按在新文本里的位置排好：没变的、新加的，删掉的插回原来的位置。
 * AI 润色卡直接把改动标在正文里（M6d）。没变的拼上新加的就是新文本，没变的拼上删掉的就是旧文本
 */
export function changePieces(before: string, after: string, limits: DiffLimits = DIFF_LIMITS): ChangePiece[] {
  const changes = inlineChanges(before, after, limits)
  const pieces: ChangePiece[] = []
  const push = (kind: ChangePiece['kind'], text: string) => {
    if (!text) return
    const last = pieces[pieces.length - 1]
    if (last && last.kind === kind) last.text += text
    else pieces.push({ kind, text })
  }
  const deleted = [...changes.deleted].sort((a, b) => a.at - b.at)
  let next = 0
  let pos = 0
  /** 从 pos 写到 to：这一截是 kind，落在其中（含 to）的删除插在各自的位置上 */
  const emit = (to: number, kind: 'same' | 'added') => {
    while (next < deleted.length && deleted[next]!.at <= to) {
      const gone = deleted[next++]!
      const at = Math.max(gone.at, pos)
      push(kind, after.slice(pos, at))
      pos = at
      push('removed', gone.text)
    }
    push(kind, after.slice(pos, to))
    pos = Math.max(pos, to)
  }
  for (const range of [...changes.inserted].sort((a, b) => a.from - b.from)) {
    emit(range.from, 'same')
    emit(range.to, 'added')
  }
  emit(after.length, 'same')
  return pieces
}
