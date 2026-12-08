import type * as Y from 'yjs'

/**
 * 逐行作者（M6f）：这一段字是谁写的。
 *
 * 作者是 Yjs 自己记着的——每一段字都带着「哪个客户端的第几号」，`Y.PermanentUserData` 把客户端号对到人
 * （对照表也存在同一份协同文档里，所以队友之间自然是一致的）。这里只做三件事：把整份文档按作者切成一段一段，
 * 按下标查是谁，按字数定一行算谁的（M6g）。画成竖条、名字和图例在 components/paper/blame-gutter.ts。
 *
 * 两条限制不是没做到，是这套办法本身如此：
 * - **只认这一版之后写的字。** 之前的论文里没有这份对照表，那些字查不到人。
 * - **只有现在这份文档。** 历史版本存的是正文，不是 Yjs 状态（见 server/src/snapshots.ts），
 *   翻到旧版本没有逐行作者；版本上「这一版谁改的」是另一套，那个一直都有。
 */

/** Yjs 内部：一份文档就是一段字接一段字。类型定义里没导出这几样，按用到的字段声明 */
interface YItem {
  id: { client: number }
  length: number
  countable: boolean
  deleted: boolean
  right: YItem | null
}

export interface BlameRun {
  /** 这一段到哪个下标为止（不含） */
  to: number
  /** 写它的人；对照表里查不到就是 null */
  user: string | null
}

/** 把整份文档按作者切成一段一段。相邻两段同一个人就并起来：一屏的行数远少于段数 */
export function blameRuns(ytext: Y.Text, users: Y.PermanentUserData): BlameRun[] {
  const runs: BlameRun[] = []
  let pos = 0
  let item = (ytext as unknown as { _start: YItem | null })._start
  while (item) {
    // 删掉的段还在链上，但不占下标；不可数的（格式标记之类）也不占
    if (item.countable && !item.deleted) {
      pos += item.length
      const user = (users.getUserByClientId(item.id.client) as string | undefined) ?? null
      const last = runs[runs.length - 1]
      if (last && last.user === user) last.to = pos
      else runs.push({ to: pos, user })
    }
    item = item.right
  }
  return runs
}

/** 第一个结束在 index 之后的段；都结束在它之前（或者正好在它）就是 runs.length。二分：每一行都从头找的话，一屏要走几十遍整份文档 */
function firstRunAfter(runs: BlameRun[], index: number): number {
  let low = 0
  let high = runs.length
  while (low < high) {
    const mid = (low + high) >> 1
    if (runs[mid]!.to > index) high = mid
    else low = mid + 1
  }
  return low
}

/** 这个下标上的字是谁写的 */
export function userAt(runs: BlameRun[], index: number): string | null {
  return runs[firstRunAfter(runs, index)]?.user ?? null
}

/**
 * 一行算谁的（M6g）。
 *
 * M6f 按行首那个字认人，队友在别人写的一行开头改一个词，整行就换了颜色，看上去像是他写的。
 * 现在按字数：谁的字最多算谁的，其余改过这一行的人记在 others 里（悬停时说「某某也改过」）。
 * 一样多时先出现的算。空行没有字，看行尾那个换行符是谁打的
 */
export interface LineAuthor {
  /** 这一行字最多的那个人；字最多的是查不到人的老字时为 null */
  user: string | null
  /** 这一行里还有谁的字（不含 user、不含查不到人的），按字数从多到少 */
  others: string[]
}

export function lineAuthor(runs: BlameRun[], from: number, to: number): LineAuthor {
  if (to <= from) return { user: userAt(runs, from), others: [] }
  const counts = new Map<string | null, number>()
  let i = firstRunAfter(runs, from)
  let start = i > 0 ? runs[i - 1]!.to : 0
  while (i < runs.length && start < to) {
    const run = runs[i]!
    const overlap = Math.min(run.to, to) - Math.max(start, from)
    if (overlap > 0) counts.set(run.user, (counts.get(run.user) ?? 0) + overlap)
    start = run.to
    i++
  }
  // sort 是稳定的：字数一样时保持在这一行里出现的先后
  const ranked = [...counts].sort((a, b) => b[1] - a[1])
  const user = ranked[0]?.[0] ?? null
  const others = ranked.slice(1).flatMap(([id]) => (id === null ? [] : [id]))
  return { user, others }
}

/** 整份文档里各人算了几行（图例用）。null 那一项是查不到人的行 */
export function lineCounts(runs: BlameRun[], lines: Iterable<{ from: number; to: number }>): Map<string | null, number> {
  const counts = new Map<string | null, number>()
  for (const line of lines) {
    const { user } = lineAuthor(runs, line.from, line.to)
    counts.set(user, (counts.get(user) ?? 0) + 1)
  }
  return counts
}
