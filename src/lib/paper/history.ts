import type { PaperStateView, SnapshotFileView, SnapshotView } from '../api/types'

/**
 * 历史版本的纯逻辑：时间怎么说、版本树怎么排、两个时刻之间哪些文件变了、恢复会动哪些文件。
 *
 * 不 import 任何带环境的东西（API 客户端读 import.meta.env），这样能在 Node 里直接测。
 */

const HOUR = 3_600_000
const DAY = 24 * HOUR

/**
 * 北京时间的哪一天。**不跟浏览器时区走**：老师在外地开会时看到的分组，要和学生看到的一样，
 * 也要和服务端「每天留一个自动保存」的那个「天」一样
 */
export function beijingDay(t: number): number {
  return Math.floor((t + 8 * HOUR) / DAY)
}

const beijing = (t: number) => new Date(t + 8 * HOUR)
const pad = (n: number) => String(n).padStart(2, '0')

export function clockLabel(t: number): string {
  const d = beijing(t)
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
}

export function dayLabel(t: number, now: number): string {
  const diff = beijingDay(now) - beijingDay(t)
  if (diff === 0) return '今天'
  if (diff === 1) return '昨天'
  const d = beijing(t)
  const year = beijing(now).getUTCFullYear() === d.getUTCFullYear() ? '' : `${d.getUTCFullYear()}年`
  return `${year}${d.getUTCMonth() + 1}月${d.getUTCDate()}日`
}

/** 版本在树上叫什么。命名的、「恢复到」「恢复前」都有服务端写好的名字 */
export function versionTitle(v: Pick<SnapshotView, 'kind' | 'name'>): string {
  if (v.name) return v.name
  if (v.kind === 'auto') return '自动保存'
  if (v.kind === 'before_restore') return '恢复前'
  if (v.kind === 'restore') return '恢复'
  return '未命名版本'
}

/** 这一版是谁改的。人多了只列三个，版本树的一行放不下 */
export function whoLabel(v: Pick<SnapshotView, 'authors' | 'createdBy'>): string {
  const people = v.authors.length > 0 ? v.authors : v.createdBy ? [v.createdBy] : []
  if (people.length <= 3) return people.join('、')
  return `${people.slice(0, 3).join('、')} 等 ${people.length} 人`
}

export type TreeRow =
  | { type: 'day'; key: string; label: string }
  | { type: 'version'; key: string; version: SnapshotView }

/** 「恢复到 X」的支线：从第 from 行连到 X 所在的第 to 行；X 已经被清掉（或被筛掉）时 to 为 null */
export interface TreeLink {
  from: number
  to: number | null
  lane: number
}

export interface TreeLayout {
  rows: TreeRow[]
  links: TreeLink[]
  /** 支线一共占几条道。画的时候主线在最左，支线往右排 */
  lanes: number
}

/**
 * 版本树：从新到旧，每换一个北京时间的日子插一个日期行；「恢复到 X」从旁边一条支线连回 X。
 * 支线互相交叠时分到不同的道：一条道上的上一段结束之后，下一段才能接着用
 */
export function layoutTree(versions: SnapshotView[], now: number): TreeLayout {
  const rows: TreeRow[] = []
  const rowOf = new Map<string, number>()
  let lastDay: number | null = null
  for (const version of versions) {
    const day = beijingDay(version.createdAt)
    if (day !== lastDay) {
      rows.push({ type: 'day', key: `day-${day}`, label: dayLabel(version.createdAt, now) })
      lastDay = day
    }
    rowOf.set(version.id, rows.length)
    rows.push({ type: 'version', key: version.id, version })
  }

  const spans = versions
    .filter((v) => v.restoredFrom)
    .map((v) => ({ from: rowOf.get(v.id)!, to: rowOf.get(v.restoredFrom!) ?? null }))
    .sort((a, b) => a.from - b.from)
  const laneEnds: number[] = []
  const links = spans.map((span): TreeLink => {
    const start = Math.min(span.from, span.to ?? span.from)
    const end = Math.max(span.from, span.to ?? span.from)
    let lane = laneEnds.findIndex((last) => last < start)
    if (lane === -1) {
      lane = laneEnds.length
      laneEnds.push(end)
    } else {
      laneEnds[lane] = end
    }
    return { ...span, lane }
  })
  return { rows, links, lanes: laneEnds.length }
}

export type ChangeStatus = 'added' | 'deleted' | 'modified' | 'renamed' | 'unchanged'

export interface FileChange {
  /** 在「后」那一刻的路径；删掉的文件是它原来的路径 */
  path: string
  /** 改名前的路径 */
  oldPath: string | null
  kind: 'text' | 'asset'
  status: ChangeStatus
  before: SnapshotFileView | null
  after: SnapshotFileView | null
}

const sameContent = (a: SnapshotFileView, b: SnapshotFileView) =>
  a.kind === b.kind && (a.kind === 'text' ? a.hash === b.hash : a.fileId === b.fileId)

/**
 * 从 base 到 target，每个文件怎么变的。base 为 null 表示这是第一个版本，全部算新加。
 *
 * 先按 file_id 认同一个文件（改名不换 id），再按路径，最后还没配上的文本内容一模一样也算改名（恢复时重建的文件是新 id）。
 * 先认 id，是为了互换名字：draft.tex 改名成 draft_old.tex、final.tex 又改名成 draft.tex，按路径配就成了拿两个不相干的文件比。
 *
 * 结果里一个路径只出现一次（文件树、选中文件都按路径）：没配上、要算删掉的旧文件，它的路径被改名改过来的文件占了，
 * 就不认那次改名，按路径配成「改了」；被拆开的那个旧文件再回头检查，直到没有冲突
 */
export function compareFiles(base: SnapshotFileView[] | null, target: SnapshotFileView[]): FileChange[] {
  const before = base ?? []
  const pairOf = new Map<SnapshotFileView, SnapshotFileView>()
  const taken = new Set<SnapshotFileView>()
  const pair = (after: SnapshotFileView, prior: SnapshotFileView) => {
    pairOf.set(after, prior)
    taken.add(prior)
  }

  const beforeById = new Map(before.filter((f) => f.fileId !== null).map((f) => [f.fileId!, f]))
  for (const after of target) {
    const prior = after.fileId !== null ? beforeById.get(after.fileId) : undefined
    if (prior && prior.kind === after.kind) pair(after, prior)
  }
  const beforeByPath = new Map(before.map((f) => [f.path, f]))
  for (const after of target) {
    const prior = beforeByPath.get(after.path)
    if (!pairOf.has(after) && prior && !taken.has(prior)) pair(after, prior)
  }
  for (const after of target) {
    if (pairOf.has(after) || after.kind !== 'text' || after.hash === null) continue
    const prior = before.find((f) => !taken.has(f) && f.kind === 'text' && f.hash === after.hash)
    if (prior) pair(after, prior)
  }

  // 每拆一次，就少一对改名、多一对同路径的，同路径的不会再被拆：一定会停
  const afterByPath = new Map(target.map((f) => [f.path, f]))
  let conflict = true
  while (conflict) {
    conflict = false
    for (const prior of before) {
      const occupant = afterByPath.get(prior.path)
      if (taken.has(prior) || !occupant) continue
      const displaced = pairOf.get(occupant)
      if (displaced) taken.delete(displaced)
      pair(occupant, prior)
      conflict = true
    }
  }

  const changes = target.map((after): FileChange => {
    const prior = pairOf.get(after)
    if (!prior) return { path: after.path, oldPath: null, kind: after.kind, status: 'added', before: null, after }
    if (prior.path !== after.path) {
      return { path: after.path, oldPath: prior.path, kind: after.kind, status: 'renamed', before: prior, after }
    }
    const status = sameContent(prior, after) ? 'unchanged' : 'modified'
    return { path: after.path, oldPath: null, kind: after.kind, status, before: prior, after }
  })
  for (const prior of before) {
    if (!taken.has(prior)) {
      changes.push({ path: prior.path, oldPath: null, kind: prior.kind, status: 'deleted', before: prior, after: null })
    }
  }
  return changes.sort((a, b) => a.path.localeCompare(b.path))
}

/** 改名之后内容也改了没有 */
export function contentChanged(change: FileChange): boolean {
  if (!change.before || !change.after) return true
  return !sameContent(change.before, change.after)
}

export interface RestorePreview {
  /** 文字会被改回去的 */
  changed: string[]
  created: string[]
  deleted: string[]
  renamed: { from: string; to: string }[]
  /** 恢复不了的：历史空间满了没留住的图 */
  skipped: string[]
  /** 引擎、主文件的变化，已经写成给人看的话 */
  settings: string[]
}

/**
 * 恢复之前给人看：会动哪些文件。**照着服务端的恢复计划算**（server/src/snapshots.ts 的 planRestore），预览说的才是真会做的：
 * 路径上有同一种文件就留着它、把内容改回去；路径上没有、同一个文件（file_id）后来改了名的，整篇恢复把名字改回去——
 * 但它现在的名字恢复后还要用时不改，重建一个；都不是就重建。
 * only 为某个路径时是单文件恢复：只看版本里这一个文件，改过名的就恢复到它现在的名字上
 */
export function previewRestore(current: PaperStateView, target: PaperStateView, only: string | null): RestorePreview {
  const preview: RestorePreview = { changed: [], created: [], deleted: [], renamed: [], skipped: [], settings: [] }
  const byPath = new Map(current.files.map((f) => [f.path, f]))
  const byId = new Map(current.files.filter((f) => f.fileId !== null).map((f) => [f.fileId!, f]))
  const targetPaths = new Set(target.files.map((f) => f.path))
  const kept = new Set<string>()
  // 同一个路径上换过的图是删了再建：原来那个不能再拿去改名
  const replaced = new Set<string>()
  const wanted = only === null ? target.files : target.files.filter((f) => f.path === only)

  for (const want of wanted) {
    const cur = byPath.get(want.path)
    if (want.kind === 'asset' && want.released) {
      preview.skipped.push(want.path)
      // 恢复不了，现在同名的那个也不删
      if (cur) kept.add(cur.path)
      continue
    }
    if (cur && cur.kind === want.kind) {
      kept.add(cur.path)
      if (!sameContent(cur, want)) {
        preview.changed.push(want.path)
        if (want.kind === 'asset') replaced.add(cur.path)
      }
      continue
    }
    const moved = want.fileId !== null ? byId.get(want.fileId) : undefined
    if (moved && moved.kind === want.kind && !replaced.has(moved.path) && (only !== null || !targetPaths.has(moved.path))) {
      kept.add(moved.path)
      const textChanged = want.kind === 'text' && moved.hash !== want.hash
      if (only === null) {
        preview.renamed.push({ from: moved.path, to: want.path })
        if (textChanged) preview.changed.push(want.path)
      } else if (textChanged) {
        preview.changed.push(moved.path)
      }
      continue
    }
    preview.created.push(want.path)
  }

  if (only === null) {
    for (const f of current.files) if (!kept.has(f.path)) preview.deleted.push(f.path)
    if (current.engine !== target.engine) preview.settings.push(`引擎改回 ${target.engine === 'xelatex' ? 'XeLaTeX' : 'pdfLaTeX'}`)
    // 版本里的主文件已经不在这个版本里了，服务端不动主文件：预览也不说
    const mainExists = target.files.some((f) => f.path === target.mainPath && f.kind === 'text')
    if (mainExists && current.mainPath !== target.mainPath) preview.settings.push(`主文件改回 ${target.mainPath}`)
  }
  return preview
}

export function previewIsEmpty(preview: RestorePreview): boolean {
  return (
    preview.changed.length + preview.created.length + preview.deleted.length + preview.renamed.length + preview.settings.length === 0
  )
}
