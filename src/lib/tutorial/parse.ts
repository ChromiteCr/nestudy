import type { ContentIssue, ParseResult } from '@/lib/content/types'
import type { ExerciseCheck, TutorialBlock, TutorialExercise, TutorialPart } from './types'

/**
 * 教程一部分（一个 .md 文件）的解析器（M6l）。浏览器和 content:check 共用，报错说人话。
 *
 * 文件 = frontmatter（`键: 值` 单行）+ Markdown 正文。正文按两种围栏块切开：
 * ```latex 是练习框，```exercise 是习题；别的围栏块（```text、```bibtex）留在 Markdown 里原样渲染。
 * 只认顶格的围栏：缩进在列表里的代码块不当练习框。
 */

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const FENCE_OPEN = /^(`{3,})\s*([A-Za-z-]*)\s*$/

function issue(source: string, message: string): ContentIssue {
  return { source, message }
}

function parseFrontmatter(raw: string): { fields: Record<string, string>; body: string } | null {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(raw)
  if (!m) return null
  const fields: Record<string, string> = {}
  for (const line of m[1]!.split(/\r?\n/)) {
    const kv = /^([A-Za-z]+):\s*(.*)$/.exec(line.trim())
    if (kv) fields[kv[1]!] = kv[2]!.trim()
  }
  return { fields, body: raw.slice(m[0].length) }
}

const CHECK_LINE = /^(source-not|source|pdf|min-pages):\s*(.+)$/

function parseCheck(line: string, where: string, errors: ContentIssue[], source: string): ExerciseCheck | null {
  const m = CHECK_LINE.exec(line.trim())
  if (!m) {
    errors.push(issue(source, `${where}：判定「${line.trim()}」看不懂，要写成 source: / source-not: / pdf: / min-pages: 开头`))
    return null
  }
  const kind = m[1] as ExerciseCheck['kind']
  // 提示和条件之间用最后一个「 | 」分开：正则里自己可能也有 |
  const rest = m[2]!
  const bar = rest.lastIndexOf(' | ')
  if (bar < 0) {
    errors.push(issue(source, `${where}：判定「${line.trim()}」缺少「 | 提示」`))
    return null
  }
  const body = rest.slice(0, bar).trim()
  const message = rest.slice(bar + 3).trim()
  if (!body || !message) {
    errors.push(issue(source, `${where}：判定「${line.trim()}」的条件或提示是空的`))
    return null
  }
  if (kind === 'source' || kind === 'source-not') {
    try {
      new RegExp(body, 'm')
    } catch (error) {
      errors.push(issue(source, `${where}：正则「${body}」写错了（${(error as Error).message}）`))
      return null
    }
    return { kind, pattern: body, message }
  }
  if (kind === 'pdf') return { kind, text: body, message }
  const pages = Number(body)
  if (!Number.isInteger(pages) || pages < 1) {
    errors.push(issue(source, `${where}：min-pages 要写正整数`))
    return null
  }
  return { kind: 'min-pages', pages, message }
}

function parseExercise(text: string, where: string, errors: ContentIssue[], source: string): TutorialExercise | null {
  const sections: Record<string, string[]> = { head: [] }
  let current = 'head'
  for (const line of text.split('\n')) {
    const marker = /^---\s*(starter|answer|check|hint)\s*$/.exec(line)
    if (marker) {
      current = marker[1]!
      sections[current] = []
      continue
    }
    sections[current]!.push(line)
  }
  const head = sections.head!
  const titleLine = head.findIndex((l) => l.trim())
  const title = titleLine >= 0 ? /^title:\s*(.+)$/.exec(head[titleLine]!.trim())?.[1]?.trim() : undefined
  if (!title) {
    errors.push(issue(source, `${where}：第一行要是「title: 习题标题」`))
    return null
  }
  const prompt = head.slice(titleLine + 1).join('\n').trim()
  const starter = (sections.starter ?? []).join('\n').trim()
  const answer = (sections.answer ?? []).join('\n').trim()
  const checkLines = (sections.check ?? []).map((l) => l.trim()).filter(Boolean)
  if (!prompt) errors.push(issue(source, `${where}：题干是空的`))
  if (!starter) errors.push(issue(source, `${where}：缺少 --- starter（起始代码）`))
  if (!answer) errors.push(issue(source, `${where}：缺少 --- answer（参考答案）`))
  if (checkLines.length === 0) errors.push(issue(source, `${where}：缺少 --- check（至少一条判定）`))
  const checks = checkLines.map((l) => parseCheck(l, where, errors, source)).filter((c): c is ExerciseCheck => !!c)
  if (!prompt || !starter || !answer || checks.length === 0) return null
  return { title, prompt, starter, answer, checks }
}

/** 二级标题的锚点：渲染时按出现顺序挂 id，页内小目录点了滚过去 */
export function headingAnchor(index: number): string {
  return `sec-${index + 1}`
}

export function parseTutorialPart(raw: string, source: string): ParseResult<TutorialPart> {
  const errors: ContentIssue[] = []
  const warnings: ContentIssue[] = []
  const fm = parseFrontmatter(raw)
  if (!fm) {
    errors.push(issue(source, '开头要有 --- 包起来的 frontmatter'))
    return { value: null, errors, warnings }
  }
  const f = fm.fields
  const id = f.id ?? ''
  if (!KEBAB.test(id)) errors.push(issue(source, `id「${id}」要用小写字母、数字和短横线`))
  const part = Number(f.part)
  if (!Number.isInteger(part) || part < 0) errors.push(issue(source, 'part 要写从 0 开始的整数'))
  for (const key of ['title', 'summary', 'readers', 'updatedAt'] as const) {
    if (!f[key]) errors.push(issue(source, `缺少 ${key}`))
  }
  if (f.updatedAt && !ISO_DATE.test(f.updatedAt)) errors.push(issue(source, `updatedAt「${f.updatedAt}」要写成 2026-11-17 这样`))

  const blocks: TutorialBlock[] = []
  const headings: TutorialPart['headings'] = []
  const lines = fm.body.split(/\r?\n/)
  let md: string[] = []
  let latexIndex = 0
  let exerciseIndex = 0
  const flush = () => {
    const text = md.join('\n').trim()
    if (text) blocks.push({ kind: 'markdown', text })
    md = []
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    const open = FENCE_OPEN.exec(line)
    if (!open) {
      if (/^## /.test(line)) headings.push({ anchor: headingAnchor(headings.length), title: line.slice(3).trim() })
      md.push(line)
      continue
    }
    // 找配对的收尾：反引号不少于开头的那一行
    const ticks = open[1]!.length
    let end = i + 1
    while (end < lines.length && !new RegExp(`^\`{${ticks},}\\s*$`).test(lines[end]!)) end++
    if (end >= lines.length) {
      errors.push(issue(source, `第 ${i + 1} 行的代码块没有收尾的 \`\`\``))
      md.push(...lines.slice(i))
      break
    }
    const lang = open[2]!.toLowerCase()
    const inner = lines.slice(i + 1, end).join('\n')
    if (lang === 'latex') {
      flush()
      if (!inner.trim()) errors.push(issue(source, `第 ${i + 1} 行的练习框是空的`))
      blocks.push({ kind: 'latex', code: inner.replace(/\s+$/, ''), index: latexIndex++ })
    } else if (lang === 'exercise') {
      flush()
      const exercise = parseExercise(inner, `第 ${i + 1} 行的习题`, errors, source)
      if (exercise) blocks.push({ kind: 'exercise', exercise, index: exerciseIndex++ })
    } else {
      md.push(...lines.slice(i, end + 1))
    }
    i = end
  }
  flush()

  if (errors.length > 0) return { value: null, errors, warnings }
  return {
    value: {
      id,
      part,
      title: f.title!,
      summary: f.summary!,
      readers: f.readers!.split(/[,，、]/).map((r) => r.trim()).filter(Boolean),
      updatedAt: f.updatedAt!,
      blocks,
      headings,
      body: fm.body.trim(),
    },
    errors,
    warnings,
  }
}

/** 一套教程的几部分凑在一起之后的检查：id 不重、part 从 0 连续 */
export function checkSeries(seriesId: string, parts: TutorialPart[]): ContentIssue[] {
  const errors: ContentIssue[] = []
  const ids = new Set<string>()
  for (const p of parts) {
    if (ids.has(p.id)) errors.push(issue(`tutorials/${seriesId}`, `部分 id「${p.id}」重复了`))
    ids.add(p.id)
  }
  const numbers = parts.map((p) => p.part).sort((a, b) => a - b)
  numbers.forEach((n, i) => {
    if (n !== i) errors.push(issue(`tutorials/${seriesId}`, `part 要从 0 开始连续编号，第 ${i + 1} 个是 ${n}`))
  })
  return [...new Set(errors.map((e) => e.message))].map((message) => ({ source: `tutorials/${seriesId}`, message }))
}
