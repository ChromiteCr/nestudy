import type { ContentIssue } from '@/lib/content/types'
import type { TutorialPart } from './types'

/**
 * 教程正文的写作规则检查（M6l）。只查讲解的文字，代码块和行内代码不查（LaTeX 的 -- 和 --- 是写法，不是破折号）。
 *
 * 几条硬规矩是给这套教程定的文风：不用破折号、不用「不是 A，是 B」、句首不堆连接词、
 * 不出现谈论写作要求本身的话。转折词只数不拦：多了出一条提醒。
 */

const RULES: { pattern: RegExp; message: string }[] = [
  { pattern: /[—―]/, message: '用了破折号，改成逗号、句号、冒号或括号' },
  { pattern: /不是[^。！？\n]{0,30}[，,]\s*(?:而)?是/, message: '用了「不是 A，是 B」句式，直接说是什么' },
  { pattern: /(?:^|[。！？\n]\s*)(?:此外|值得注意的是|与此同时|不仅如此|综上所述)/, message: '句首用了冗余连接词，删掉' },
  { pattern: /根据(?:你的)?要求|按(?:照)?你的要求|本教程专为|这一部分将|本节将|下面我们来/, message: '出现了谈论写作要求或预告式的话，开门见山写内容' },
]

const TURNS = /但是|然而|不过|却/g
const MAX_TURNS = 8

/** 讲解文字：去掉围栏代码块和行内代码 */
export function proseOf(text: string): string {
  return text.replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1\s*$/gm, '').replace(/`[^`\n]*`/g, '')
}

export function lintTutorialPart(part: TutorialPart, source: string): { errors: ContentIssue[]; warnings: ContentIssue[] } {
  const errors: ContentIssue[] = []
  const warnings: ContentIssue[] = []
  const texts: string[] = [part.title, part.summary]
  for (const block of part.blocks) {
    if (block.kind === 'markdown') texts.push(block.text)
    if (block.kind === 'exercise') texts.push(block.exercise.title, block.exercise.prompt, ...block.exercise.checks.map((c) => c.message))
  }
  const prose = proseOf(texts.join('\n'))
  for (const rule of RULES) {
    const m = rule.pattern.exec(prose)
    if (m) {
      const at = Math.max(0, m.index - 12)
      errors.push({ source, message: `${rule.message}：「…${prose.slice(at, m.index + m[0].length + 12).replace(/\n/g, ' ')}…」` })
    }
  }
  const turns = prose.match(TURNS)?.length ?? 0
  if (turns > MAX_TURNS) warnings.push({ source, message: `转折词用了 ${turns} 次，少用一些` })
  return { errors, warnings }
}
