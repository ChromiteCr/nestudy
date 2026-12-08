/**
 * 在一份会被别人改动的文字里找回「原来那一行」。
 *
 * nes modeling 里这个文件还管论文 AI 插附件；学栖不带论文 AI（S17d），只留下编辑器跳转要用的这一个：
 * 大纲、批注、PDF 反查记下的是「第几行、那一行写的什么」，跳过去之前队友可能已经在前面加减了行
 */

/**
 * 找回要跳到哪一行：行号上还是那一行就用它；挪了（前面有人加减了行）就在附近找一模一样的一行，
 * 离得最近的那个。空行认不出是哪一个，挪了就不认；上下一样近也不认——宁可不跳，不跳错地方
 */
export function findInsertLine(text: string, afterLine: number, lineText: string, radius = 200): number | null {
  const lines = text.split('\n')
  const at = (n: number) => n >= 1 && n <= lines.length && lines[n - 1] === lineText
  if (at(afterLine)) return afterLine
  if (!lineText.trim()) return null
  for (let d = 1; d <= radius; d++) {
    const up = at(afterLine - d)
    const down = at(afterLine + d)
    if (up && down) return null
    if (up) return afterLine - d
    if (down) return afterLine + d
  }
  return null
}
