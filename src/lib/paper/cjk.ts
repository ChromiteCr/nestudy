/**
 * 中文支持的一键修复（M6k1）。
 *
 * 文档有汉字却没加载中文宏包时，XeLaTeX 把汉字落进 Latin Modern（没有汉字字形），
 * 只在日志里记一句 Missing character，PDF 照样生成、汉字全白。服务端认出这件事
 * （latex-log.ts 的 missing_cjk），前端在 PDF 上方给一个按钮，往导言区加下面这一行。
 *
 * 用 `scheme=plain`：只管中文的字体、标点和断行，不改章节标题、日期这些的样式——
 * 不加的话 ctex 会把 \section 改成「一、」之类，学生会以为排版被改坏了。
 * 这一行和服务端提示里写的必须一字不差（cjk.test.ts 会读服务端源文件核对）。
 */
export const CTEX_LINE = '\\usepackage[scheme=plain]{ctex}'

/** 已经在管中文的写法：ctex 系列文档类、ctex / xeCJK / CJK 宏包 */
const ALREADY = /^[^%\n]*\\(?:documentclass\s*(?:\[[^\]]*\])?\s*\{\s*ctex(?:art|rep|book|beamer)\s*\}|(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\b(?:ctex|xeCJK|CJK|CJKutf8)\b[^}]*\})/m

/** 第一个没被注释掉的 \documentclass，连同它的选项和类名；选项可以跨行 */
const DOCUMENTCLASS = /^[^%\n]*?\\documentclass\s*(?:\[[^\]]*\])?\s*\{[^}]*\}/m

export type CjkInsertion =
  | { kind: 'insert'; at: number; text: string }
  | { kind: 'already'; found: string }
  | { kind: 'no-documentclass' }

/**
 * 这一行该插在哪：\documentclass 那一行的行尾之后。已经加载过中文宏包就不插（缺字另有原因）；
 * 找不到 \documentclass（主文件只是 \input 别处）也不插，交给学生自己放。
 */
export function cjkInsertion(text: string): CjkInsertion {
  const already = ALREADY.exec(text)
  if (already) return { kind: 'already', found: already[0].trim() }
  const cls = DOCUMENTCLASS.exec(text)
  if (!cls) return { kind: 'no-documentclass' }
  const end = text.indexOf('\n', cls.index + cls[0].length)
  const at = end === -1 ? text.length : end
  return { kind: 'insert', at, text: `\n${CTEX_LINE}` }
}
