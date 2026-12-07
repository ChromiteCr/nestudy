/**
 * 教程（M6l）：分部分、能在线编译的长文。和指南（guides）分开：指南是照着点的几步操作，
 * 教程是要边读边动手的课文，正文是 Markdown，里面嵌练习框和习题。
 */

export interface TutorialSeries {
  id: string
  title: string
  summary: string
  parts: TutorialPart[]
}

export interface TutorialPart {
  /** 这一部分在链接里的名字，如 math */
  id: string
  /** 第几部分，从 0 开始，连续 */
  part: number
  title: string
  summary: string
  /** 主要读者，如 论文手、文献、全员 */
  readers: string[]
  updatedAt: string
  /** 正文按代码块切开：Markdown 段、练习框、习题交替出现 */
  blocks: TutorialBlock[]
  /** 二级标题，页内小目录用；anchor 是 blocks 里 Markdown 段落渲染时挂的 id */
  headings: { anchor: string; title: string }[]
  /** 去掉 frontmatter 的原文：答疑时整段给模型 */
  body: string
}

export type TutorialBlock =
  | { kind: 'markdown'; text: string }
  | { kind: 'latex'; code: string; index: number }
  | { kind: 'exercise'; exercise: TutorialExercise; index: number }

export interface TutorialExercise {
  title: string
  prompt: string
  starter: string
  answer: string
  checks: ExerciseCheck[]
}

export type ExerciseCheck =
  | { kind: 'source' | 'source-not'; pattern: string; message: string }
  | { kind: 'pdf'; text: string; message: string }
  | { kind: 'min-pages'; pages: number; message: string }
