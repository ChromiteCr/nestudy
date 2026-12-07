import { COURSE_ACCENTS, defaultAccent, LESSON_KIND_MINUTES, MODELING_STAGES, type ModelingStage } from './types'
import type {
  Assignment,
  Checkpoint,
  ContentIssue,
  Course,
  CourseAccent,
  KeyIdea,
  Lesson,
  LessonKind,
  LessonOverview,
  LessonStatus,
  ParseResult,
  Resource,
  Topic,
  TopicDifficulty,
  Guide,
  GuideAudience,
  GuideFact,
  GuideFaq,
  GuideStep,} from './types'

/**
 * 课程与课题 JSON 的校验器。
 *
 * 手写而不引校验库：形状是我们自己定的，规则也就十几条，一个依赖换不来什么。
 * 更重要的是**报错要说人话**——写内容的是老师，不是写代码的人，
 * 「lessons[2].overview.objectives: Expected array, received string」这种话没有意义，
 * 得说「第 3 节 objectives 要写成列表（用 [ ] 包起来）」。
 *
 * 浏览器与 `npm run content:check` 共用这一份：两边校验必须同一套规则，
 * 否则会出现「CI 过了、页面上崩了」。所以这个文件不许碰任何 Vite / DOM API。
 */

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const SEMVER = /^\d+\.\d+\.\d+$/
const DIFFICULTIES: TopicDifficulty[] = ['intro', 'standard', 'challenge']
const STATUSES: LessonStatus[] = ['draft', 'ready']
const KINDS: LessonKind[] = ['main', 'mini']
const AUDIENCES: GuideAudience[] = ['advisor', 'student', 'both']

class Ctx {
  errors: ContentIssue[] = []
  warnings: ContentIssue[] = []
  source: string

  constructor(source: string) {
    this.source = source
  }

  err(where: string, message: string) {
    this.errors.push({ source: this.source, message: `${where}：${message}` })
  }
  warn(where: string, message: string) {
    this.warnings.push({ source: this.source, message: `${where}：${message}` })
  }
}

/**
 * 这一串是不是真的对应一天。`new Date('2026-02-31')` 不会抛，它会滚到 3 月 3 日，
 * 所以只能拿回来比一遍。
 */
function isRealDate(iso: string): boolean {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  const at = new Date(Date.UTC(y, m - 1, d))
  return at.getUTCFullYear() === y && at.getUTCMonth() === m - 1 && at.getUTCDate() === d
}

/** 0 = 周日，1 = 周一。按 UTC 判，跟 schedule.ts 的算法同一个基准 */
function weekdayOf(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getUTCDay()
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function reqStr(ctx: Ctx, obj: Record<string, unknown>, key: string, where: string): string {
  const value = obj[key]
  if (typeof value !== 'string' || !value.trim()) {
    ctx.err(where, `缺少 ${key}（要写成一段非空文字）`)
    return ''
  }
  return value.trim()
}

function optStr(obj: Record<string, unknown>, key: string): string | undefined {
  const value = obj[key]
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function reqStrList(ctx: Ctx, obj: Record<string, unknown>, key: string, where: string): string[] {
  const value = obj[key]
  if (!Array.isArray(value)) {
    ctx.err(where, `${key} 要写成列表（用 [ ] 包起来），哪怕只有一条`)
    return []
  }
  return value.filter((v): v is string => typeof v === 'string' && v.trim() !== '').map((v) => v.trim())
}

function reqId(ctx: Ctx, obj: Record<string, unknown>, where: string): string {
  const id = reqStr(ctx, obj, 'id', where)
  if (id && !KEBAB.test(id)) ctx.err(where, `id「${id}」要用小写字母、数字和短横线（如 evaluation-models）`)
  return id
}

function parseKeyIdea(ctx: Ctx, raw: unknown, where: string): KeyIdea | null {
  if (!isRecord(raw)) {
    ctx.err(where, '每个 keyIdeas 条目要是一个对象')
    return null
  }
  const name = reqStr(ctx, raw, 'name', where)
  const oneLine = reqStr(ctx, raw, 'oneLine', where)
  if (!name || !oneLine) return null
  const idea: KeyIdea = { name, oneLine }
  const latex = optStr(raw, 'latex')
  if (latex) idea.latex = latex
  const misconception = optStr(raw, 'misconception')
  if (misconception) idea.misconception = misconception
  // 不是错误但要提醒：没有误解这一条，复习时只能泛泛地问「哪里不懂」
  else ctx.warn(where, `概念「${name}」没写 misconception（学生在这里最常见的误解），复习时会少一个下手处`)
  return idea
}

function parseCheckpoint(ctx: Ctx, raw: unknown, where: string): Checkpoint | null {
  if (!isRecord(raw)) {
    ctx.err(where, '每个 checkpoints 条目要是一个对象')
    return null
  }
  const id = reqId(ctx, raw, where)
  const question = reqStr(ctx, raw, 'question', where)
  if (!id || !question) return null
  const hint = optStr(raw, 'hint')
  return hint ? { id, question, hint } : { id, question }
}

function parseResource(ctx: Ctx, raw: unknown, where: string): Resource | null {
  if (!isRecord(raw)) {
    ctx.err(where, '每个 resources 条目要是一个对象')
    return null
  }
  const label = reqStr(ctx, raw, 'label', where)
  const url = reqStr(ctx, raw, 'url', where)
  if (!label || !url) return null
  if (!/^https?:\/\//.test(url)) ctx.err(where, `资源链接「${url}」要以 http:// 或 https:// 开头`)
  return { label, url }
}

function parseAssignment(ctx: Ctx, raw: unknown, where: string): Assignment | null {
  if (raw === undefined || raw === null) return null
  if (!isRecord(raw)) {
    ctx.err(where, 'assignment 要是一个对象；这节课没布置作业就整项不写')
    return null
  }
  const text = reqStr(ctx, raw, 'text', `${where} assignment`)
  if (!text) return null

  const assignment: Assignment = { text }

  const submit = optStr(raw, 'submit')
  if (submit) {
    if (submit === 'files' || submit === 'workbench') assignment.submit = submit
    // 写错了要报错而不是默默回退：默默回退的后果是一次「直接传文件」的作业
    // 悄悄变回五步法，而那一周要收的东西完全不同
    else ctx.err(`${where} assignment`, `submit「${submit}」只能是 workbench 或 files`)
  }

  const deliverables = Array.isArray(raw.deliverables) ? reqStrList(ctx, raw, 'deliverables', `${where} assignment`) : []
  if (deliverables.length) assignment.deliverables = deliverables
  // 不阻断，但要提醒：只说「回去练一练」，学生知道要做，不知道做完什么算做完
  else ctx.warn(`${where} assignment`, '没写 deliverables（交什么），学生不知道做到哪算做完')
  const due = optStr(raw, 'due')
  if (due) assignment.due = due
  const topicIds = Array.isArray(raw.topicIds) ? reqStrList(ctx, raw, 'topicIds', `${where} assignment`) : []
  if (topicIds.length) assignment.topicIds = topicIds
  return assignment
}

function parseOverview(ctx: Ctx, raw: unknown, where: string): LessonOverview | null {
  if (!isRecord(raw)) {
    ctx.err(where, '缺少 overview（课的详情），它是课程页与复习都要用的那一块')
    return null
  }

  const outline = reqStrList(ctx, raw, 'outline', where)
  if (outline.length === 0) ctx.err(where, 'outline 至少写一条：这节课讲了什么')

  const objectives = Array.isArray(raw.objectives) ? reqStrList(ctx, raw, 'objectives', where) : []
  const keyIdeas = Array.isArray(raw.keyIdeas)
    ? raw.keyIdeas.map((item, i) => parseKeyIdea(ctx, item, `${where} keyIdeas[${i}]`)).filter((v): v is KeyIdea => !!v)
    : []

  const stages: ModelingStage[] = []
  if (Array.isArray(raw.stages)) {
    for (const value of reqStrList(ctx, raw, 'stages', where)) {
      if ((MODELING_STAGES as string[]).includes(value)) stages.push(value as ModelingStage)
      else ctx.err(where, `stages 里的「${value}」不是五阶段之一（${MODELING_STAGES.join(' / ')}）`)
    }
  }

  const prerequisites = Array.isArray(raw.prerequisites) ? reqStrList(ctx, raw, 'prerequisites', where) : []
  const pitfalls = Array.isArray(raw.pitfalls) ? reqStrList(ctx, raw, 'pitfalls', where) : []

  const checkpoints = Array.isArray(raw.checkpoints)
    ? raw.checkpoints
        .map((item, i) => parseCheckpoint(ctx, item, `${where} checkpoints[${i}]`))
        .filter((v): v is Checkpoint => !!v)
    : []
  const seen = new Set<string>()
  for (const cp of checkpoints) {
    if (seen.has(cp.id)) ctx.err(where, `自检题 id「${cp.id}」重复了`)
    seen.add(cp.id)
  }

  const resources = Array.isArray(raw.resources)
    ? raw.resources.map((item, i) => parseResource(ctx, item, `${where} resources[${i}]`)).filter((v): v is Resource => !!v)
    : undefined

  const overview: LessonOverview = {
    outline,
    objectives,
    keyIdeas,
    stages,
    prerequisites,
    checkpoints,
    pitfalls,
  }
  const hook = optStr(raw, 'hook')
  if (hook) overview.hook = hook
  if (resources?.length) overview.resources = resources
  return overview
}

function parseLesson(ctx: Ctx, raw: unknown, where: string): Lesson | null {
  if (!isRecord(raw)) {
    ctx.err(where, '每一节课要是一个对象')
    return null
  }
  const id = reqId(ctx, raw, where)
  const title = reqStr(ctx, raw, 'title', where)
  const order = typeof raw.order === 'number' ? raw.order : NaN
  if (!Number.isFinite(order)) ctx.err(where, 'order 要写一个数字（决定课的先后）')

  const rawKind = optStr(raw, 'kind') ?? ''
  if (!KINDS.includes(rawKind as LessonKind)) {
    ctx.err(where, `kind 要写 main（大课 ${LESSON_KIND_MINUTES.main} 分钟）或 mini（小课 ${LESSON_KIND_MINUTES.mini} 分钟）`)
  }
  const kind = (KINDS.includes(rawKind as LessonKind) ? rawKind : 'main') as LessonKind

  const rawStatus = optStr(raw, 'status') ?? 'draft'
  if (!STATUSES.includes(rawStatus as LessonStatus)) {
    ctx.err(where, `status「${rawStatus}」只能是 draft 或 ready`)
  }

  // 时长不写就按类别取。老师排课表时写的是「大课／小课」，不是分钟数，
  // 逼他每节都填一个 40 只会填错
  let durationMinutes = LESSON_KIND_MINUTES[kind]
  if (raw.durationMinutes !== undefined) {
    if (typeof raw.durationMinutes === 'number' && Number.isFinite(raw.durationMinutes) && raw.durationMinutes > 0) {
      durationMinutes = raw.durationMinutes
    } else {
      ctx.err(where, 'durationMinutes 要写一个大于 0 的数字（分钟），或者整项不写、按大课/小课取默认值')
    }
  }

  let session: number | undefined
  if (raw.session !== undefined) {
    if (typeof raw.session === 'number' && Number.isInteger(raw.session) && raw.session > 0) session = raw.session
    else ctx.err(where, 'session 要写一个正整数（第几次课）；同一次课的大课与小课写同一个数')
  }

  const overview = parseOverview(ctx, raw.overview, `${where} overview`)
  const topicIds = Array.isArray(raw.topicIds) ? reqStrList(ctx, raw, 'topicIds', where) : []
  const assignment = parseAssignment(ctx, raw.assignment, where)

  if (!id || !title || !overview || !Number.isFinite(order)) return null

  const status = rawStatus as LessonStatus
  // 标了 ready 就该经得起复习。缺 objectives / keyIdeas 不阻断，但要说出来——
  // 把没写完的标成 ready，学生会拿到一节看起来完整、其实是模型现编的课
  if (status === 'ready' && kind === 'main') {
    if (overview.objectives.length === 0) ctx.warn(where, '标了 ready 的大课没写 objectives（学完能做什么）')
    if (overview.keyIdeas.length === 0) ctx.warn(where, '标了 ready 的大课没写 keyIdeas，复习时没有概念可对照')
  }

  const lesson: Lesson = {
    id,
    order,
    kind,
    title,
    status,
    durationMinutes,
    overview,
    topicIds,
  }
  if (session !== undefined) lesson.session = session
  const dateRange = optStr(raw, 'dateRange')
  if (dateRange) lesson.dateRange = dateRange
  if (assignment) lesson.assignment = assignment
  const teachingNotes = optStr(raw, 'teachingNotes')
  if (teachingNotes) lesson.teachingNotes = teachingNotes
  return lesson
}

export function parseCourse(raw: unknown, source: string): ParseResult<Course> {
  const ctx = new Ctx(source)
  if (!isRecord(raw)) {
    ctx.err('文件', '内容要是一个 JSON 对象')
    return { value: null, errors: ctx.errors, warnings: ctx.warnings }
  }

  const id = reqId(ctx, raw, '课程')
  const title = reqStr(ctx, raw, 'title', '课程')
  const description = reqStr(ctx, raw, 'description', '课程')
  const version = reqStr(ctx, raw, 'version', '课程')
  if (version && !SEMVER.test(version)) ctx.err('课程', `version「${version}」要写成 1.0.0 这样的三段式`)
  const updatedAt = reqStr(ctx, raw, 'updatedAt', '课程')
  if (updatedAt && !ISO_DATE.test(updatedAt)) ctx.err('课程', `updatedAt「${updatedAt}」要写成 YYYY-MM-DD`)
  const order = typeof raw.order === 'number' ? raw.order : 0

  const rawAccent = optStr(raw, 'accent')
  if (rawAccent && !COURSE_ACCENTS.includes(rawAccent as CourseAccent)) {
    ctx.err('课程', `accent「${rawAccent}」只能是 ${COURSE_ACCENTS.join(' / ')}`)
  }
  const accent = COURSE_ACCENTS.includes(rawAccent as CourseAccent)
    ? (rawAccent as CourseAccent)
    : defaultAccent(order)

  if (!Array.isArray(raw.lessons)) {
    ctx.err('课程', 'lessons 要写成列表')
    return { value: null, errors: ctx.errors, warnings: ctx.warnings }
  }

  const lessons = raw.lessons
    .map((item, i) => parseLesson(ctx, item, `第 ${i + 1} 节`))
    .filter((v): v is Lesson => !!v)
    .sort((a, b) => a.order - b.order)

  const ids = new Set<string>()
  for (const lesson of lessons) {
    if (ids.has(lesson.id)) ctx.err('课程', `课 id「${lesson.id}」重复了`)
    ids.add(lesson.id)
  }
  // 前置课必须指向本课程里真实存在的一节，否则学习页会画出一条断掉的依赖
  for (const lesson of lessons) {
    for (const pre of lesson.overview.prerequisites) {
      if (!ids.has(pre)) ctx.err(`课「${lesson.title}」`, `前置课「${pre}」在本课程里不存在`)
    }
  }

  if (!id || !title || !description || !version || !updatedAt) {
    return { value: null, errors: ctx.errors, warnings: ctx.warnings }
  }

  const course: Course = { id, title, description, version, updatedAt, order, accent, lessons }
  const subtitle = optStr(raw, 'subtitle')
  if (subtitle) course.subtitle = subtitle

  const startsOn = optStr(raw, 'startsOn')
  if (startsOn) {
    if (!ISO_DATE.test(startsOn)) {
      ctx.err('课程', `startsOn「${startsOn}」要写成 YYYY-MM-DD`)
    } else if (!isRealDate(startsOn)) {
      // 2026-02-31 过得了正则。它不是一个日期，而这个字段会把每一节课的开放时刻
      // 整体挪走——错在这里，症状会出现在二十三节课上
      ctx.err('课程', `startsOn「${startsOn}」不是一个真实存在的日期`)
    } else {
      course.startsOn = startsOn
      // 每周一次课，所以开营日通常是周一。周二开课是合法的，只是值得问一句
      if (weekdayOf(startsOn) !== 1) {
        ctx.warn('课程', `startsOn「${startsOn}」不是周一，后面每一次课的开放日都会跟着偏`)
      }
    }
  }

  return { value: course, errors: ctx.errors, warnings: ctx.warnings }
}

function parseTopic(ctx: Ctx, raw: unknown, where: string): Topic | null {
  if (!isRecord(raw)) {
    ctx.err(where, '每个课题要是一个对象')
    return null
  }
  const id = reqId(ctx, raw, where)
  const title = reqStr(ctx, raw, 'title', where)
  const text = reqStr(ctx, raw, 'text', where)
  const source = reqStr(ctx, raw, 'source', where)
  const updatedAt = reqStr(ctx, raw, 'updatedAt', where)
  if (updatedAt && !ISO_DATE.test(updatedAt)) ctx.err(where, `updatedAt「${updatedAt}」要写成 YYYY-MM-DD`)

  const rawDifficulty = optStr(raw, 'difficulty') ?? 'standard'
  if (!DIFFICULTIES.includes(rawDifficulty as TopicDifficulty)) {
    ctx.err(where, `difficulty「${rawDifficulty}」只能是 intro / standard / challenge`)
  }

  if (!id || !title || !text || !source || !updatedAt) return null

  const topic: Topic = {
    id,
    title,
    source,
    text,
    difficulty: rawDifficulty as TopicDifficulty,
    updatedAt,
  }
  const courseId = optStr(raw, 'courseId')
  if (courseId) topic.courseId = courseId
  const lessonId = optStr(raw, 'lessonId')
  if (lessonId) topic.lessonId = lessonId
  return topic
}

export function parseTopics(raw: unknown, source: string): ParseResult<Topic[]> {
  const ctx = new Ctx(source)
  if (!isRecord(raw) || !Array.isArray(raw.topics)) {
    ctx.err('文件', '要是 { "topics": [ … ] } 这样的对象')
    return { value: null, errors: ctx.errors, warnings: ctx.warnings }
  }

  const topics = raw.topics
    .map((item, i) => parseTopic(ctx, item, `课题 ${i + 1}`))
    .filter((v): v is Topic => !!v)

  const ids = new Set<string>()
  for (const topic of topics) {
    if (ids.has(topic.id)) ctx.err('课题库', `课题 id「${topic.id}」重复了`)
    ids.add(topic.id)
  }

  return { value: topics, errors: ctx.errors, warnings: ctx.warnings }
}

/** 跨文件的一致性：课题指向的课、课引用的课题，两边都得对得上 */
/** 指南里的一步（M6i） */
function parseGuideStep(ctx: Ctx, raw: unknown, where: string): GuideStep | null {
  if (!isRecord(raw)) {
    ctx.err(where, '每个 steps 条目要是一个对象')
    return null
  }
  const title = reqStr(ctx, raw, 'title', where)
  const body = reqStr(ctx, raw, 'body', where)
  if (!title || !body) return null
  const step: GuideStep = { title, body }
  const note = optStr(raw, 'note')
  if (note) step.note = note
  const image = optStr(raw, 'image')
  if (image) {
    // 只收站内图：外链会挂、会被墙，也追不到是谁的
    if (!image.startsWith('/guides/')) ctx.err(where, `图片「${image}」要放在 public/guides/ 下，并以 /guides/ 开头`)
    const alt = optStr(raw, 'imageAlt')
    // agent 读不到图，只读得到这句话。缺了它，问到这一步时 agent 只能说「看图」
    if (!alt) ctx.err(where, '配了图就要写 imageAlt（图上是什么、要点在哪）')
    step.image = image
    if (alt) step.imageAlt = alt
  }
  return step
}

function parseGuideFact(ctx: Ctx, raw: unknown, where: string): GuideFact | null {
  if (!isRecord(raw)) {
    ctx.err(where, '每个 facts 条目要是一个对象')
    return null
  }
  const label = reqStr(ctx, raw, 'label', where)
  const value = reqStr(ctx, raw, 'value', where)
  return label && value ? { label, value } : null
}

function parseGuideFaq(ctx: Ctx, raw: unknown, where: string): GuideFaq | null {
  if (!isRecord(raw)) {
    ctx.err(where, '每个 faq 条目要是一个对象')
    return null
  }
  const q = reqStr(ctx, raw, 'q', where)
  const a = reqStr(ctx, raw, 'a', where)
  return q && a ? { q, a } : null
}

/**
 * 一篇指南（M6i）。
 *
 * 比课程松得多：没有进度、没有闸门、没有作业。但有两条是硬的——
 * **出处**必须写（流程每年会变，页面要指得出官方在哪），**配了图就必须写图注**（agent 只读得到图注）。
 */
export function parseGuide(raw: unknown, source: string): ParseResult<Guide> {
  const ctx = new Ctx(source)
  if (!isRecord(raw)) {
    ctx.err('文件', '要是一个 JSON 对象')
    return { value: null, errors: ctx.errors, warnings: ctx.warnings }
  }

  const id = reqId(ctx, raw, '指南')
  const title = reqStr(ctx, raw, 'title', '指南')
  const summary = reqStr(ctx, raw, 'summary', '指南')
  const updatedAt = reqStr(ctx, raw, 'updatedAt', '指南')
  if (updatedAt && (!ISO_DATE.test(updatedAt) || !isRealDate(updatedAt))) {
    ctx.err('指南', `updatedAt「${updatedAt}」要写成真实存在的日期，形如 2026-10-26`)
  }

  const audienceRaw = optStr(raw, 'audience') ?? 'both'
  if (!AUDIENCES.includes(audienceRaw as GuideAudience)) {
    ctx.err('指南', `audience 要写 advisor（指导老师做）、student（学生做）或 both，不是「${audienceRaw}」`)
  }
  const audience = (AUDIENCES.includes(audienceRaw as GuideAudience) ? audienceRaw : 'both') as GuideAudience

  const sourceRef = parseResource(ctx, raw.source, '指南的 source')

  const steps = Array.isArray(raw.steps)
    ? raw.steps.map((item, i) => parseGuideStep(ctx, item, `第 ${i + 1} 步`)).filter((v): v is GuideStep => !!v)
    : []
  if (steps.length === 0) ctx.err('指南', 'steps 至少写一步：指南的全部意义就是这几步')

  const facts = Array.isArray(raw.facts)
    ? raw.facts.map((item, i) => parseGuideFact(ctx, item, `facts 第 ${i + 1} 条`)).filter((v): v is GuideFact => !!v)
    : []
  const faq = Array.isArray(raw.faq)
    ? raw.faq.map((item, i) => parseGuideFaq(ctx, item, `faq 第 ${i + 1} 条`)).filter((v): v is GuideFaq => !!v)
    : []

  const orderRaw = raw.order
  const order = typeof orderRaw === 'number' && Number.isInteger(orderRaw) && orderRaw > 0 ? orderRaw : 1

  if (ctx.errors.length > 0 || !id || !title || !summary || !sourceRef) {
    return { value: null, errors: ctx.errors, warnings: ctx.warnings }
  }
  return {
    value: { id, title, summary, audience, updatedAt, order, source: sourceRef, facts, steps, faq },
    errors: ctx.errors,
    warnings: ctx.warnings,
  }
}

export function crossCheck(courses: Course[], topics: Topic[]): ContentIssue[] {
  const issues: ContentIssue[] = []
  const lessonIds = new Set(courses.flatMap((c) => c.lessons.map((l) => l.id)))
  const courseIds = new Set(courses.map((c) => c.id))
  const topicIds = new Set(topics.map((t) => t.id))

  for (const topic of topics) {
    if (topic.courseId && !courseIds.has(topic.courseId)) {
      issues.push({ source: 'topics.json', message: `课题「${topic.title}」指向的课程「${topic.courseId}」不存在` })
    }
    if (topic.lessonId && !lessonIds.has(topic.lessonId)) {
      issues.push({ source: 'topics.json', message: `课题「${topic.title}」指向的课「${topic.lessonId}」不存在` })
    }
  }
  for (const course of courses) {
    for (const lesson of course.lessons) {
      for (const id of lesson.topicIds) {
        if (!topicIds.has(id)) {
          issues.push({ source: `${course.id}.json`, message: `课「${lesson.title}」引用的课题「${id}」不存在` })
        }
      }
    }
  }
  return issues
}
