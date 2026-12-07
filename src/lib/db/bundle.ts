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
