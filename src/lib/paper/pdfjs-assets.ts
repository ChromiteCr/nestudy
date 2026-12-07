/**
 * pdf.js 画中文要的两样资源（M6k2）。**站里每一处 getDocument 都要带上它**。
 *
 * XeLaTeX（xdvipdfmx）嵌中文字体时用的是 Adobe-GB1 字符集：pdf.js 要先取到 `Adobe-GB1-UCS2.bcmap`
 * 这张对照表才装得上字体，取不到就整个字体装载失败——不报错，汉字直接不画，连文本层都没有。
 * 2026-10-28 学生的论文就是这样：PDF 本身是好的（ctexart、Fandol 字体都嵌进去了），站里的预览一片空白。
 *
 * 标准字体是同一类问题的另一半：PDF 引用了没嵌进去的 Times、Helvetica 时，pdf.js 要从这里取字形。
 *
 * 两个目录不进仓库：开发时 vite.config.ts 的插件从 node_modules/pdfjs-dist 直接给，
 * 构建时原样拷进 dist/pdfjs/，跟着 pdfjs-dist 的版本走。
 */
// 跟着 Vite 的 base 走；测试在 node 里跑，没有 import.meta.env，就按根路径
const base = `${(import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/'}pdfjs/`

export const PDFJS_DOCUMENT_OPTIONS = {
  cMapUrl: `${base}cmaps/`,
  cMapPacked: true,
  standardFontDataUrl: `${base}standard_fonts/`,
} as const
