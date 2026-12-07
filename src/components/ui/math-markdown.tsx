import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import { cn } from '@/lib/utils'
import './math-markdown.css'

/**
 * 带公式的 Markdown（S17b，从 nes modeling 搬来）：课程、指南、教程里公式无处不在。
 *
 * **只在懒加载块里 import 它**。KaTeX 和它的样式表加起来上百 KB，聊天、看板用不着；
 * 一旦从首屏的哪个文件引到这里，整套就进了主包。聊天气泡仍用不带公式的那套。
 *
 * `$…$` 行内、`$$…$$` 独立成行（remark-math 的默认约定）。渲染失败不抛错：
 * `throwOnError: false` 让写坏的一处公式退化成红色原文，而不是整段白屏。
 */

/**
 * 把独占一行的 `$$…$$` 改写成 remark-math 认的围栏写法（`$$` 换行 正文 换行 `$$`）。
 *
 * remark-math 只有围栏形式才算 display 模式；一行写完的 `$$x$$` 会被当成行内公式，
 * 分式被压成一行。只改整行都是公式的那一行：句子中间的 `$$…$$` 本来就该行内渲染。
 */
function normalizeDisplayMath(text: string): string {
  return text.replace(/^([ \t]*)\$\$[ \t]*(\S.*?)[ \t]*\$\$[ \t]*$/gm, (_, indent: string, body: string) =>
    `${indent}$$\n${body}\n${indent}$$`,
  )
}

/** 单个换行也当换行：Markdown 自己的硬换行写法是行尾两个空格，不必为此多引一个插件 */
function hardBreaks(text: string): string {
  return text.replace(/([^\n])\n(?!\n)/g, '$1  \n')
}

interface MathMarkdownProps {
  children: string
  className?: string
  /** 单换行是否直接换行 */
  breaks?: boolean
  /**
   * 行内模式：容器是 span、段落不另起一行。给课程内容里那些一句话的字段用
   * （大纲条目、常见误解、坑、自检题），不然 `**重点**` 和 `$\ln m$` 会原样露在页面上
   */
  inline?: boolean
  /** 换掉个别元素的渲染（教程给二级标题挂锚点、给代码块加复制按钮） */
  components?: Components
}

export function Markdown({ children, className, breaks, inline, components }: MathMarkdownProps) {
  const Tag = inline ? 'span' : 'div'
  return (
    <Tag
      className={cn(
        'prose prose-sm dark:prose-invert max-w-none',
        inline && 'md-inline',
        'md-body',
        'prose-pre:rounded-md prose-pre:bg-muted prose-pre:text-foreground',
        'prose-code:font-mono prose-code:text-[0.85em]',
        className,
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, errorColor: 'var(--destructive)' }]]}
        components={components}
      >
        {breaks ? hardBreaks(normalizeDisplayMath(children)) : normalizeDisplayMath(children)}
      </ReactMarkdown>
    </Tag>
  )
}
