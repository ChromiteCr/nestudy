/**
 * 练习框里的代码怎么变成一份能编的文档（M6l）。
 *
 * 没写 \documentclass 的是片段：套上下面这份前言再编，教程里讲公式、表格时不必每次重复一遍导言区。
 * 前言照 IMMC 预设用到的宏包来，外加 ctex（片段的讲解是中文）和 pagestyle{empty}（小片段不印页码）。
 * 写了 \documentclass 的是完整文档，原样编：讲页眉页脚、页边距、字体时必须让读者看到导言区。
 *
 * 浏览器、content:check、发版前的沙箱核对脚本共用这一份，三处套出来的文档一字不差。
 */

export const FRAGMENT_PREAMBLE = String.raw`\documentclass[12pt]{article}
\usepackage[a4paper,margin=2cm]{geometry}
\usepackage[scheme=plain]{ctex}
\usepackage{amsmath,amssymb,bm,mathtools}
\usepackage{graphicx}
\usepackage{booktabs,array,multirow,tabularx}
\usepackage{float}
\usepackage[font=small,labelfont=bf]{caption}
\usepackage{subcaption}
\usepackage{enumitem}
\usepackage{xcolor}
\usepackage{listings}
\lstset{basicstyle=\ttfamily\small,breaklines=true,frame=single,columns=fullflexible}
\usepackage{siunitx}
\usepackage{algorithm,algpseudocode}
\usepackage{xurl}
\usepackage[hidelinks]{hyperref}
\usepackage{cleveref}
\pagestyle{empty}
\begin{document}
`

export const FRAGMENT_END = '\n\\end{document}\n'

/** 片段前面套了几行：报错的行号减去它才是框里的行号 */
export const FRAGMENT_LINE_OFFSET = FRAGMENT_PREAMBLE.split('\n').length - 1

/** 这一行以下是 refs.bib：练习框里讲引用时，正文和文献写在同一个框里 */
const BIB_MARKER = /^%%%[ \t]*refs\.bib[ \t]*$/m

/** 有没被注释掉的 \documentclass 就算完整文档 */
const DOCUMENTCLASS = /^[^%\n]*\\documentclass/m

export function splitBib(code: string): { main: string; bib: string | null } {
  const m = BIB_MARKER.exec(code)
  if (!m) return { main: code, bib: null }
  return { main: code.slice(0, m.index).replace(/\s+$/, '\n'), bib: code.slice(m.index + m[0].length).replace(/^\s*\n/, '') }
}

export function isFullDocument(main: string): boolean {
  return DOCUMENTCLASS.test(main)
}

/** 练习框里的代码 → 送去编译的 main.tex（和可能有的 refs.bib） */
export function buildSource(code: string): { main: string; bib: string | null } {
  const { main, bib } = splitBib(code)
  const tex = isFullDocument(main) ? main : `${FRAGMENT_PREAMBLE}${main.replace(/\s+$/, '')}${FRAGMENT_END}`
  return { main: tex, bib }
}
