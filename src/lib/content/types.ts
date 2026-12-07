/**
 * 五阶段建模的阶段名（从 nes modeling 的 `@/types` 挪来，S17b）。工作台没有并进学栖，
 * 但课程内容里「这一节练哪几个阶段」还按它写，标签照旧
 */
export type ModelingStage = 'problem' | 'factors' | 'assumptions' | 'model' | 'report'

export const MODELING_STAGES: ModelingStage[] = ['problem', 'factors', 'assumptions', 'model', 'report']

export const STAGE_LABEL: Record<ModelingStage, string> = {
  problem: '问题分析',
  factors: '因素分析',
  assumptions: '基本假设',
  model: '模型成立',
  report: '报告生成',
}

/**
 * 学习内容的形状。
 *
 * 这一层是**给老师留的位置**：课程与课题都是纯 JSON，放在 `src/content/modeling/` 下，
 * 加一节课就是往 `courses/` 里多写一个文件，不改一行代码。
 *
 * 在 nes modeling 里同一份 JSON 服务两个消费者：界面逐字段渲染；agent 用 `read_lesson` 读进上下文，
 * 据此出复习题、判断学生卡在哪。**S17b 并进学栖时只带了界面那一侧**（modeling 的 AI 不并进来），
 * 下面各字段注释里说的 agent 指的是那一侧；以后学栖的 AI 要读课程，照旧从这份形状读。
 *
 * 所以字段是按「这一条能让谁做出什么判断」定的，不是按排版好看定的。
 * 尤其是 `misconception` 与 `pitfalls`：它们是复习时最该攻的地方，学生自己对照也最有用。
 */

/**
 * 大课 40 分钟讲一整块内容；小课 10 分钟，通常是易错点、下一次课的准备、作业怎么交。
 *
 * 分成两类而不是只用时长区分：**该写多少内容是按类别定的**。
 * 逼一节「模拟赛须知」也写出核心概念和自检题，只会得到一节填出来的课。
 */
export type LessonKind = 'main' | 'mini'

export const LESSON_KIND_LABEL: Record<LessonKind, string> = {
  main: '大课',
  mini: '小课',
}

/** 不写 durationMinutes 时按类别取的默认值 */
export const LESSON_KIND_MINUTES: Record<LessonKind, number> = {
  main: 40,
  mini: 10,
}

/** 核心概念。misconception 是这条最值钱的部分——它决定复习时往哪里下手 */
export interface KeyIdea {
  name: string
  /** 一句话说清它是什么 */
  oneLine: string
  /** 可选：这个概念的代表式子（LaTeX，界面用 KaTeX 渲染） */
  latex?: string
  /** 学生在这里最常见的误解。写得越具体越有用 */
  misconception?: string
}

/** 自检题。只给问题与提示，**不给答案**——答案由学生说出来，agent 判 */
export interface Checkpoint {
  id: string
  question: string
  /** 卡住时的提示，仍然不是答案 */
  hint?: string
}

export interface Resource {
  label: string
  url: string
}

/**
 * 这节课布置的作业。没布置就不写这一项。
 *
 * `deliverables` 单列一栏是有意的：只说「回去练一练」，学生知道要做，
 * 不知道做完什么算做完。交付物写出来，作业才有边界。
 */
/**
 * 这次作业怎么交。
 *
 * - `workbench`（默认）：在工作台里按五步法做完，交的是那份渲染出来的报告。
 * - `files`：直接传文件上来，五步法不适用。
 *
 * 分开是必要的：**不是每次作业都是一次完整的建模**。第 1 周让学生看一眼赛题、
 * 写下自己的想法，逼他先跟 AI 走一遍五阶段等于把这件事变成另一件事——
 * 那一周要收的恰恰是他**还没被引导过**的原始判断。
 */
export type AssignmentSubmit = 'workbench' | 'files'

export interface Assignment {
  /** 布置了什么。原样保留老师的话 */
  text: string
  /** 怎么交。不写就是 workbench */
  submit?: AssignmentSubmit
  /** 交什么。一条一件，学生照着勾 */
  deliverables?: string[]
  /** 什么时候交。写「下次课前」这种人话，不强求日期格式 */
  due?: string
  /** 这次作业就是某道课题时指过去：工作台里直接打开，不用重新贴题面 */
  topicIds?: string[]
}

/**
 * 课的详情。
 *
 * `outline` 是唯一必填的一项，对应老师课表里「内容」那一列——一节课先要说清
 * 讲了什么，其余各项是把它讲透用的，可以后补。
 */
export interface LessonOverview {
  /** 这节课讲了什么，逐条 */
  outline: string[]
  /** 一句话：这节课解决学生的什么真实困惑。不是「本节介绍……」那种目录口吻 */
  hook?: string
  /** 学完能做什么。动词开头、可检验（「能把一段口述拆成 5 个以上因素并排序」） */
  objectives: string[]
  keyIdeas: KeyIdea[]
  /** 这节课落在五阶段的哪几步。小课常常一步都不落，那就留空 */
  stages: ModelingStage[]
  /** 前置课的 lesson id */
  prerequisites: string[]
  checkpoints: Checkpoint[]
  /** 学生最常栽的地方，复习时优先攻这里 */
  pitfalls: string[]
  resources?: Resource[]
}

/** ready=内容齐备；draft=框架在、正文待补，界面上明确标注，不装作完整 */
export type LessonStatus = 'draft' | 'ready'

export interface Lesson {
  id: string
  order: number
  /** 第几次课。同一次的大课与小课写同一个数，界面上归到一组 */
  session?: number
  /**
   * 这次课占的那一周，写成 `8/31—9/6` 这种人能直接读的形式。
   *
   * 存在的理由只有一个：agent 要能按今天是几号定位到「本周是哪一次课」。
   * 没有这一条，它只能问学生「你们上到第几周了」——而那正是它该自己知道的事。
   * 同一次课的大课与小课写同一个值。
   */
  dateRange?: string
  kind: LessonKind
  title: string
  status: LessonStatus
  /** 分钟。不写就按 kind 取 40 / 10 */
  durationMinutes: number
  overview: LessonOverview
  assignment?: Assignment
  /** 只给模型看、不渲染的教学材料（讲法、例子、判卷口径） */
  teachingNotes?: string
  /** 关联的课题 id（在 topics.json 里） */
  topicIds: string[]
}

/**
 * 课程色：卡片最上方那一条。
 *
 * 从固定几个里挑，不让填十六进制——课程色要在明暗两套主题下都站得住，
 * 一个手写的色值多半只在写它的那套主题里好看。真正的颜色在 index.css 里，
 * 按明暗各定义一次。
 */
export type CourseAccent = 'navy' | 'teal' | 'amber' | 'plum'

export const COURSE_ACCENTS: CourseAccent[] = ['navy', 'teal', 'amber', 'plum']

export function courseAccentVar(accent: CourseAccent): string {
  return `var(--course-${accent})`
}

/** 没写 accent 时按课程顺序发一个，保证两门课不会撞色 */
export function defaultAccent(order: number): CourseAccent {
  const n = COURSE_ACCENTS.length
  const index = Number.isFinite(order) ? Math.abs(Math.trunc(order) - 1) % n : 0
  return COURSE_ACCENTS[index] ?? 'navy'
}

export interface Course {
  id: string
  title: string
  subtitle?: string
  description: string
  version: string
  /** YYYY-MM-DD，界面上标「内容截至」 */
  updatedAt: string
  /**
   * 开营日，YYYY-MM-DD。**第 N 次课在 startsOn 之后第 (N-1) 周的那一天 00:00（UTC+8）
   * 对学生可见**，老师可以逐节覆盖。
   *
   * 不填就是整门课立刻全开——一门随时可以自学的课不该被排程挡住。
   */
  startsOn?: string
  order: number
  accent: CourseAccent
  lessons: Lesson[]
}

/** 一次课：一节大课 + 通常一节小课。由 lesson.session 归组，不在 JSON 里另开一层 */
export interface CourseSession {
  session: number
  lessons: Lesson[]
}

export type TopicDifficulty = 'intro' | 'standard' | 'challenge'

export const TOPIC_DIFFICULTY_LABEL: Record<TopicDifficulty, string> = {
  intro: '入门',
  standard: '常规',
  challenge: '挑战',
}

/**
 * 课题：老师出的题。
 *
 * **与课程内容分开存**（`topics.json`）：出题和讲课是两件事、两个节奏，
 * 老师改一道题不该去动课程文件。后端的老师端上线后替换的也正是这一个文件的来源。
 */
export interface Topic {
  id: string
  title: string
  /** 出处：哪位老师、哪次作业、哪个竞赛 */
  source: string
  /** 题目原文，原样保留（学生看到的应当与老师发的一致） */
  text: string
  difficulty: TopicDifficulty
  courseId?: string
  lessonId?: string
  updatedAt: string
}

export interface ContentIssue {
  source: string
  message: string
}

export interface ParseResult<T> {
  value: T | null
  errors: ContentIssue[]
  warnings: ContentIssue[]
}

/**
 * 把一门课按「第几次课」归组。没写 session 的各自成一组，排在写了的后面。
 *
 * 放在 types 这一层而不是 index：`check-content` 脚本也要用它印统计，
 * 而 index 里有 `import.meta.glob`，Node 跑不起来。
 */
export function groupSessions(lessons: Lesson[]): CourseSession[] {
  const groups = new Map<number, Lesson[]>()
  let fallback = Math.max(0, ...lessons.map((l) => l.session ?? 0)) + 1
  for (const lesson of [...lessons].sort((a, b) => a.order - b.order)) {
    const key = lesson.session ?? fallback++
    const bucket = groups.get(key)
    if (bucket) bucket.push(lesson)
    else groups.set(key, [lesson])
  }
  return [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([session, items]) => ({ session, lessons: items }))
}

// ---- 指南（M6i）----

/**
 * 指南：操作性的「怎么做」，不是课。
 *
 * 报名、提交、申报这类事，学生和讲师要的是照着点一遍就能办完，
 * 不需要目标、概念、自检题那一套。所以它和 Lesson 分开，字段也更少。
 * 同一份 JSON 既渲染成协助页，也从 read_guide 进 agent 的上下文——和课程一样，两边不许各有一份。
 */
export type GuideAudience = 'advisor' | 'student' | 'both'

/** 一条「摆在最前面的事实」：费用、人数上限、截止这类一句话能说清、最常被问的 */
export interface GuideFact {
  label: string
  value: string
}

export interface GuideStep {
  title: string
  body: string
  /** 这一步要特别当心的事（界面上会标出来） */
  note?: string
  /** 站内图片路径，只收 /guides/ 下的；外链不收 */
  image?: string
  /** 图上是什么。agent 读不到图，只能读这句，所以配了图就必须写 */
  imageAlt?: string
}

export interface GuideFaq {
  q: string
  a: string
}

export interface Guide {
  id: string
  title: string
  summary: string
  audience: GuideAudience
  updatedAt: string
  order: number
  /** 出处：官方文件叫什么、在哪。页面顶部显示，提醒以当年官方文件为准 */
  source: Resource
  facts: GuideFact[]
  steps: GuideStep[]
  faq: GuideFaq[]
}

export const GUIDE_AUDIENCE_LABEL: Record<GuideAudience, string> = {
  advisor: '指导老师操作',
  student: '学生操作',
  both: '师生通用',
}
