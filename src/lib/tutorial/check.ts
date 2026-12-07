import type { ExerciseCheck, TutorialExercise } from './types'

/**
 * 习题判定（M6l）。纯函数：浏览器、单测、发版前的沙箱核对共用。
 *
 * 判两样东西：读者写的源码（正则），和编出来的 PDF 里印了什么（pdf.js 取出的文字）。
 * PDF 文字比较时去掉所有空白、做 NFKC：pdf.js 取字时空格时有时无，Latin Modern 的 fi、fl 连字会被取成一个字符。
 */

export interface CompiledResult {
  /** 沙箱的结局：ok 才算编过 */
  status: string
  /** 每页取出的文字 */
  pages: string[]
  /** 汉字没排出来之类、PDF 虽然生成了但等于没编对的问题 */
  blocking?: boolean
}

export interface CheckResult {
  check: ExerciseCheck | { kind: 'compiles'; message: string }
  ok: boolean
  message: string
}

export function normalizePdfText(text: string): string {
  return text.normalize('NFKC').replace(/\s+/g, '')
}

export function evaluateExercise(exercise: Pick<TutorialExercise, 'checks'>, source: string, compiled: CompiledResult): CheckResult[] {
  const compiledOk = compiled.status === 'ok' && !compiled.blocking
  const results: CheckResult[] = [
    {
      check: { kind: 'compiles', message: '要能编译通过' },
      ok: compiledOk,
      message: compiledOk ? '编译通过' : '没有编译通过，先看下面的报错',
    },
  ]
  const text = normalizePdfText(compiled.pages.join(''))
  for (const check of exercise.checks) {
    let ok = false
    switch (check.kind) {
      case 'source':
        ok = new RegExp(check.pattern, 'm').test(source)
        break
      case 'source-not':
        ok = !new RegExp(check.pattern, 'm').test(source)
        break
      case 'pdf':
        ok = compiledOk && text.includes(normalizePdfText(check.text))
        break
      case 'min-pages':
        ok = compiledOk && compiled.pages.length >= check.pages
        break
    }
    results.push({ check, ok, message: check.message })
  }
  return results
}

export function allPassed(results: CheckResult[]): boolean {
  return results.every((r) => r.ok)
}
