export const MAX_CODE_CHARS = 60_000

export interface LintResult {
  /** 有这些就不能存 */
  errors: string[]
  /** 能存，但多半跑不起来或不是作者本意 */
  warnings: string[]
}

/**
 * 生成侧检查。**安全边界不在这里**，在沙箱：这里只把模型常犯的错提前说清楚，
 * 唯一的例外是 `import`——动态 import 是语法，运行时封不住，只能靠 CSP 和这一条。
 */
export function lintWidgetCode(code: string): LintResult {
  const errors: string[] = []
  const warnings: string[] = []

  if (!code.trim()) errors.push('代码是空的')
  if (code.length > MAX_CODE_CHARS) errors.push(`代码超过 ${MAX_CODE_CHARS} 字符`)
  // 关键字里不能用转义，所以按词匹配就覆盖了所有写法
  if (/\bimport\b/.test(code)) errors.push('不能出现 import：小组件拿不到任何外部代码，连这个词也别用')

  if (/\b(document|window|localStorage|sessionStorage)\s*[.[]/.test(code)) {
    warnings.push('代码跑在后台线程，没有 document / window / localStorage：界面用 widget.render，存东西用 widget.setState')
  }
  if (/\b(fetch|XMLHttpRequest|WebSocket|EventSource)\b/.test(code)) {
    warnings.push('小组件里没有网络，这几行会直接报错')
  }
  if (/while\s*\(\s*(true|1)\s*\)|for\s*\(\s*;\s*;\s*\)/.test(code)) {
    warnings.push('有无终止的循环：卡住超过 5 秒会被停掉')
  }
  if (!/widget\.render\s*\(/.test(code)) warnings.push('没有调用 widget.render，界面会一直是空的')
  return { errors, warnings }
}
