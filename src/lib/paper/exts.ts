/**
 * 论文里收哪些文件、路径和主文件名的规则。
 *
 * 和服务端一模一样（exts.test.ts 读服务端文件核对）：server/src/papers.ts 的 TEXT_EXTS、ASSET_EXTS，
 * server/src/access.ts 的 validPaperPath，server/src/latex-sandbox.ts 的主文件规则。
 * 前端用它们决定文件选择器收什么、导入 Overleaf 项目时哪些要跳过、哪些要改名；服务端对每个文件还会再拦一次。
 */

export const TEXT_EXTS = ['tex', 'bib', 'cls', 'sty', 'bst', 'bbx', 'cbx', 'lbx', 'cfg', 'def', 'clo', 'ist', 'bbl', 'txt', 'csv', 'tsv', 'dat', 'md', 'py', 'm', 'r', 'jl', 'c', 'cpp', 'h', 'java', 'js', 'json', 'yaml', 'yml', 'sql'] as const

export const ASSET_EXTS = ['png', 'jpg', 'jpeg', 'pdf'] as const

/**
 * LaTeX 自己的文件：文稿、文献库、样式、模板。不当附件插；M6h3 起论文 AI 能改、能新建的就是这些。
 * 其余文本文件（代码、数据、笔记）对 AI 只读：改代码是建模，改数据是编结果
 */
export const LATEX_EXTS = ['tex', 'bib', 'cls', 'sty', 'bst', 'bbx', 'cbx', 'lbx', 'cfg', 'def', 'clo', 'ist', 'bbl'] as const

/** 文件选择器的 accept */
export const UPLOAD_ACCEPT = [...TEXT_EXTS, ...ASSET_EXTS].map((ext) => `.${ext}`).join(',')

/** 扩展名，小写。只看最后一段文件名：目录名里的点不算 */
export function extOf(path: string): string {
  const base = path.slice(path.lastIndexOf('/') + 1)
  const dot = base.lastIndexOf('.')
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : ''
}

export function isLatexFile(path: string): boolean {
  return (LATEX_EXTS as readonly string[]).includes(extOf(path))
}

export function kindOf(path: string): 'text' | 'asset' | null {
  const ext = extOf(path)
  if ((TEXT_EXTS as readonly string[]).includes(ext)) return 'text'
  if ((ASSET_EXTS as readonly string[]).includes(ext)) return 'asset'
  return null
}

/** 每一段以字母、数字或下划线开头，只用 ASCII，总长不超过 120 */
const SEGMENT = /^[A-Za-z0-9_][A-Za-z0-9._-]*$/

export function validPaperPath(path: string): boolean {
  if (!path || path.length > 120) return false
  return path.split('/').every((segment) => SEGMENT.test(segment))
}

/** 编译沙箱只收这样的主文件名：`_main.tex`、`a..b.tex` 存得进论文，却编译不了 */
export const WORKER_MAIN = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,119}\.tex$/

export function validMainPath(path: string): boolean {
  return WORKER_MAIN.test(path) && !path.includes('..')
}
