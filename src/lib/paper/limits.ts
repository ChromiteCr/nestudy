import type { PaperFileView, PaperLimits } from '../api/types'

/**
 * 论文容量的算术：用了多少、这一批上传放不放得下。
 *
 * 服务端对每个文件都会再拦一次。这里先在本机按同样的规则筛一遍，是为了别让人把一个 20MB 的文件传完了
 * 才被告知放不下；一次选了十个文件的人，也能一眼看到是哪几个、为什么进不去。
 */

/**
 * 免费论文的容量（S17d）：总共 500KB，单个文件也不超过它；文件个数同全权限。和服务端 paper-rules.ts 的 FREE_TOTAL_BYTES 一致。
 *
 * 打开着的论文用服务端按档位发下来的上限，不用这个。只有还没有这篇论文的时候要它：导入 Overleaf 项目是先在本机挑文件、
 * 再建论文、再一个个传，挑的时候就该按免费档筛，不然传到一半才一个个被拒。真正的闸在服务端
 */
export const FREE_TOTAL_BYTES = 500 * 1024

export function freeTierLimits<T extends Pick<PaperLimits, 'bytesPerPaper' | 'bytesPerFile'>>(full: T): T {
  return {
    ...full,
    bytesPerPaper: Math.min(full.bytesPerPaper, FREE_TOTAL_BYTES),
    bytesPerFile: Math.min(full.bytesPerFile, FREE_TOTAL_BYTES),
  }
}

export function paperUsage(files: Pick<PaperFileView, 'bytes'>[]): { count: number; bytes: number } {
  return { count: files.length, bytes: files.reduce((sum, f) => sum + f.bytes, 0) }
}

/**
 * 大小的写法。1MB 起按 MB，整数不带小数，和「20MB」「200MB」这种上限的说法对得上；
 * 不到 1MB 按 KB：免费论文的上限是 500KB（S17d），写成 0.5MB 就和说好的数对不上了。
 * 不到 1KB 不写成 0，免得读成空的
 */
export function formatSize(bytes: number): string {
  const mb = bytes / 1024 / 1024
  if (mb >= 1) return `${Number.isInteger(mb) ? mb : mb.toFixed(1)}MB`
  const kb = bytes / 1024
  if (kb > 0 && kb < 1) return '<1KB'
  return `${Math.round(kb)}KB`
}

/**
 * 按顺序筛：前面收下的文件占掉的名额和空间，后面的要算进去；被拒的那个不占。
 * 规则和服务端一致——单个大小、同名、个数、总量。
 */
export function planUpload<T extends { path: string; size: number }>(
  files: Pick<PaperFileView, 'path' | 'bytes'>[],
  picked: T[],
  limits: Pick<PaperLimits, 'filesPerPaper' | 'bytesPerPaper' | 'bytesPerFile'>,
): { accepted: T[]; rejected: { item: T; reason: string }[] } {
  const taken = new Set(files.map((f) => f.path))
  let { count, bytes } = paperUsage(files)
  const accepted: T[] = []
  const rejected: { item: T; reason: string }[] = []

  const reasonFor = (item: T): string | null => {
    if (item.size > limits.bytesPerFile) return `超过单个文件 ${formatSize(limits.bytesPerFile)} 的上限`
    if (taken.has(item.path)) return '已经有同名文件'
    if (count + 1 > limits.filesPerPaper) return `这篇论文最多 ${limits.filesPerPaper} 个文件`
    if (bytes + item.size > limits.bytesPerPaper) return `放不下：这篇论文总共最多 ${formatSize(limits.bytesPerPaper)}`
    return null
  }

  for (const item of picked) {
    const reason = reasonFor(item)
    if (reason) {
      rejected.push({ item, reason })
      continue
    }
    accepted.push(item)
    taken.add(item.path)
    count += 1
    bytes += item.size
  }
  return { accepted, rejected }
}
