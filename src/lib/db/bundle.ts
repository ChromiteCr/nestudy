import type { LessonProgress, LessonState } from '@/types'

/**
 * 认一份备份是谁导出的（S17）。纯函数，不碰数据库：要能在 node 里单测。
 *
 * 合并之后同一个人手里会有两种备份：学栖的 `nestudy-backup-*.json` 和 nes modeling 的
 * `nes-modeling-backup-*.json`。后者的版本号是 1，也带 conversations 和 messages，
 * **只查版本号和这两个数组的话它能通过学栖的导入检查**——而学栖的导入是覆盖式的，
 * 导进来会把这台设备上学栖的数据整个换掉，换成一堆学栖读不懂的行。
 *
 * 认法：nes modeling 从第一版起每份备份都带 `assignments`（作业），学栖从来没有这个字段。
 * 不看文件名：文件名谁都能改。
 */
export type BundleKind = 'nestudy' | 'modeling' | 'unknown'

export function bundleKind(raw: unknown): BundleKind {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return 'unknown'
  const bundle = raw as Record<string, unknown>
  if (Array.isArray(bundle.assignments)) return 'modeling'
  if (typeof bundle.version === 'number' && Array.isArray(bundle.conversations) && Array.isArray(bundle.messages)) {
    return 'nestudy'
  }
  return 'unknown'
}

// ---- 从旧版带进度（S17b） ----

const STATE_ORDER: Record<LessonState, number> = { untouched: 0, learning: 1, reviewed: 2 }

/** 一行旧站进度，字段对不上的整行不要：宁可少带一节，也不往库里写一行读不懂的 */
function cleanProgress(raw: unknown): LessonProgress | null {
  if (typeof raw !== 'object' || raw === null) return null
  const row = raw as Record<string, unknown>
  if (typeof row.lessonId !== 'string' || !row.lessonId) return null
  if (typeof row.courseId !== 'string') return null
  if (typeof row.state !== 'string' || !(row.state in STATE_ORDER)) return null
  const out: LessonProgress = { lessonId: row.lessonId, courseId: row.courseId, state: row.state as LessonState }
  if (typeof row.lastReviewedAt === 'number' && Number.isFinite(row.lastReviewedAt)) out.lastReviewedAt = row.lastReviewedAt
  if (typeof row.checkpoints === 'object' && row.checkpoints !== null && !Array.isArray(row.checkpoints)) {
    const checkpoints: Record<string, boolean> = {}
    for (const [id, passed] of Object.entries(row.checkpoints)) {
      if (typeof passed === 'boolean') checkpoints[id] = passed
    }
    if (Object.keys(checkpoints).length > 0) out.checkpoints = checkpoints
  }
  return out
}

/**
 * 从 nes modeling 的备份里取出课程进度（S17b）。**只认它的备份、只读 `lessonProgress`**：
 * 对话、作业草稿、附件一概不碰——那些在旧站上用的是另一套 AI，带过来也接不上。
 *
 * 不是 nes modeling 的备份回 null（界面据此说「这不是旧版的备份」）；是，但没有进度，回空数组
 */
export function modelingProgressOf(raw: unknown): LessonProgress[] | null {
  if (bundleKind(raw) !== 'modeling') return null
  const rows = (raw as Record<string, unknown>).lessonProgress
  if (!Array.isArray(rows)) return []
  return rows.flatMap((row) => {
    const clean = cleanProgress(row)
    return clean ? [clean] : []
  })
}

/**
 * 两份进度合成一份。每节课：状态取更靠后的；自检题取并集，同一题做对过就算对过；复习时间取最晚的。
 * 只在一边有的课原样留下。
 *
 * **不是覆盖**：这台设备上已经学到哪里，不该因为导了一份旧备份就倒回去
 */
export function mergeProgress(local: LessonProgress[], incoming: LessonProgress[]): LessonProgress[] {
  const byId = new Map(local.map((p) => [p.lessonId, p]))
  for (const next of incoming) {
    const prev = byId.get(next.lessonId)
    byId.set(next.lessonId, prev ? mergeOne(prev, next) : next)
  }
  return [...byId.values()]
}

function mergeOne(mine: LessonProgress, theirs: LessonProgress): LessonProgress {
  const state = STATE_ORDER[theirs.state] > STATE_ORDER[mine.state] ? theirs.state : mine.state
  const checkpoints: Record<string, boolean> = { ...mine.checkpoints }
  for (const [id, passed] of Object.entries(theirs.checkpoints ?? {})) checkpoints[id] = checkpoints[id] === true || passed
  const times = [mine.lastReviewedAt, theirs.lastReviewedAt].filter((t): t is number => t !== undefined)
  return {
    lessonId: mine.lessonId,
    // 课挪过课程的话以这台设备上的为准：它对应的是现在的内容
    courseId: mine.courseId || theirs.courseId,
    state,
    ...(times.length > 0 ? { lastReviewedAt: Math.max(...times) } : {}),
    ...(Object.keys(checkpoints).length > 0 ? { checkpoints } : {}),
  }
}
