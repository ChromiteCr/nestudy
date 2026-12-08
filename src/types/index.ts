// ---- 界面 ----

/**
 * 主界面视图。
 *
 * S7 收敛为三项（聊天 / 画板 / 设置）；S10c 加回 skills 一项——
 * **这是对极简导航的一次有代价的让步**：自建 skill 之后，"我有哪些技能、
 * 这个能碰什么数据、导出给别人"需要一块常驻表面，塞进设置子页会让
 * 一个日常动作藏进配置里。
 * - chat：唯一的操作入口（含主动提醒与 skill 会话）
 * - canvas：唯一的数据视图（事项是节点，反思是边）
 * - board：看板（S16b）。画板看已经发生的，看板看正在发生与将要发生的
 * - skills：技能库（内置 + 自建，含导入导出与授权范围）
 * - spaces：学习空间（S17b）。合并进来的 modeling 课程、指南、教程住在这里
 * - papers：论文工作台（S17d）。从 modeling 里移出来、所有人都能用的 LaTeX 论文
 * - settings：配置
 *
 * spaces、papers 是 S17 合并时加的两项核心，**不做成插件**：插件能被关掉、插件视图不收参数，
 * 而发出去的指南、教程链接，论文的分享和加入链接，都需要一个永远打得开的落点。
 *
 * ## S16a 推翻了这里原来那句「四项是上限，不该再加第五项」
 *
 * 那句话防的是**导轨长度失控**：一条 56px 的图标轨，项数一多就既认不出也点不准，
 * 而每加一项都在替所有人多付一份认知成本。这个担心没有过时。
 *
 * 变的是**谁在加**。原来每一项都是核心功能，加不加是产品决定，四项确实该到顶；
 * 插件不一样，它是**用户自己开的**——他开了时间规划，那一格对他就是有用的，
 * 对没开的人则根本不存在。VSCode 的活动栏正是这么撑住几十个扩展的。
 *
 * 代价是那句话预言的事现在得**真的做掉**：溢出（装不下就进 `⋯` 菜单）、
 * 排序、以及能把某个插件从栏上摘掉但不禁用它。三件都在 `Sidebar.tsx` 与
 * 插件管理页里。**不做溢出就等于没推翻这条约束，只是把它忘了。**
 *
 * 编码沿用本仓库既有的 `CapabilityOwner = 'core' | \`plugin:${string}\`` 那套写法
 * （`lib/capabilities/types.ts:19`）：同一个「核心 vs 插件」的区分，
 * 用两种不同的类型形状表达只会让人多记一样东西。
 */
export type CoreView = 'chat' | 'canvas' | 'board' | 'skills' | 'spaces' | 'papers' | 'settings'
export type AppView = CoreView | `plugin:${string}`

// ---- modeling 空间的课程进度（S17b，从 nes modeling 搬来） ----

export type LessonState = 'untouched' | 'learning' | 'reviewed'

/**
 * 某一节课的学习进度。课程内容在 `src/content/modeling` 的 JSON 里，这里只记学生这一侧的痕迹，
 * 和事项、反思一样只存在这台设备上
 */
export interface LessonProgress {
  /** 与 content 里的 lesson id 同值 */
  lessonId: string
  courseId: string
  state: LessonState
  lastReviewedAt?: number
  /** 自检题的结果：checkpoint id → 对 / 错 */
  checkpoints?: Record<string, boolean>
}

// ---- 学生档案 ----

export type Curriculum = 'IB' | 'AP' | 'ALevel' | 'Other'

export interface Course {
  id: string
  name: string
  /** HL/SL(IB)、AP、Standard */
  level: string
  currentGrade: string
  targetGrade: string
}

export interface TargetSchool {
  id: string
  name: string
  major: string
  round: 'ED' | 'EA' | 'RD' | 'Other'
  /** ISO 日期字符串，可为空 */
  deadline: string | null
}

/**
 * 主线可勾的类别。
 *
 * **刻意排除 `'other'`**：那是模型没给或给错 category 时的静默兜底值
 * （`proposals.ts` 的 `parseEventsArgs`），是「没分出类」的堆放处，
 * 不是一个他能认领的方向。
 *
 * 也刻意排除全部短期类别（任务／截止／考试／申请）：比照只看长期事项，
 * 勾了永远不生效，而学生会以为自己把口径框宽了。**类型层挡死，比注释可靠。**
 */
export type MainlineCategory = Exclude<ActivityCategory, 'other'>

export const MAINLINE_CATEGORIES: MainlineCategory[] = [
  'academic',
  'research',
  'leadership',
  'service',
  'athletics',
  'arts',
  'work',
]

/**
 * 主线——**学生自己写下的那句话**。
 *
 * 它不是从记录里归纳出来的结论，也不从 `targetSchools[].major` 派生：
 * 「AI 宣布你的主线是 X」正好是这个功能要防的那件事，而那也是这一整个阶段的由来
 * （老师的原话：AI 替学生把碎片写成活动，「相当于中间跳过了一些步骤」）。
 * 所以它**没有 AI 写入口**——`propose_profile_update` 的 schema 里没有它，
 * `get_profile` 只把它读出去。
 *
 * 两个字段是两件事，不能混：
 *
 * - `text` 是他的原话。不分词、不抽关键词、不做任何解析，存进来什么样摆出去什么样
 * - `categories` 是他自己勾的**比照口径**，是唯一能做确定性判断的东西
 *
 * `categories` **允许为空，空着是合法状态不是错误**：意思是「我不想用类别框这条线」，
 * 那就只存一句话、一个字都不比照。保存时**绝不能因为没勾类别就把这条主线丢掉**——
 * 他的原话连被保存的资格都要拿一次自我归类去换，那和「以原话为准」正面冲突。
 *
 * 为什么 `text` 一个字都不参与计算：字面重合度区分不了语义，
 * `capabilities/research/dedupe.ts` 的注释里已经用实测表证过
 * （「本周复盘」与「上周复盘」重合 21%，却是两周不同的事）。
 * 那边猜错只是多合并两条搜索结果，**这边猜错是替他给自己的经历下结论**。
 *
 * 不进 Dexie 索引，加这个字段不需要迁移。
 */
export interface MainLine {
  id: string
  text: string
  categories: MainlineCategory[]
  createdAt: number
}

export interface StudentProfile {
  /** 固定为 'app'，profile 表只有这一行 */
  id: string
  name: string
  grade: number | null
  curriculum: Curriculum | null
  courses: Course[]
  targetSchools: TargetSchool[]
  /** 见 MainLine。**只由设置页的表单写入，AI 只读** */
  mainlines?: MainLine[]
}

export function isProfileEmpty(p: StudentProfile): boolean {
  return (
    !p.name &&
    p.grade === null &&
    p.curriculum === null &&
    p.courses.length === 0 &&
    p.targetSchools.length === 0
  )
}

// ---- 日程与任务（S6 前的分表模型；现为 GrowthEvent 的兼容投影，S7 删除） ----

export type EventType = 'exam' | 'deadline' | 'activity'
export type DataSource = 'manual' | 'import' | 'ai'

/** @deprecated S6 起由 GrowthEvent 投影而来，仅供旧视图使用 */
export interface EventItem {
  id: string
  title: string
  type: EventType
  /** ISO 日期字符串（yyyy-mm-dd） */
  date: string
  source: DataSource
  createdAt: number
}

// ---- 活动（背景/成长档案；成果网络图的主节点） ----

export type ActivityCategory =
  | 'academic'
  | 'leadership'
  | 'service'
  | 'athletics'
  | 'arts'
  | 'work'
  | 'research'
  | 'other'

export type ActivityLevel = 'school' | 'regional' | 'national' | 'international'

export const ACTIVITY_CATEGORY_LABEL: Record<ActivityCategory, string> = {
  academic: '学术',
  leadership: '领导力',
  service: '志愿服务',
  athletics: '体育',
  arts: '艺术',
  work: '实习/工作',
  research: '科研',
  other: '其他',
}

export const ACTIVITY_LEVEL_LABEL: Record<ActivityLevel, string> = {
  school: '校级',
  regional: '地区级',
  national: '国家级',
  international: '国际级',
}

/** @deprecated S6 起由 GrowthEvent(kind='long') 投影而来，仅供旧视图使用 */
export interface Activity {
  id: string
  title: string
  category: ActivityCategory
  role: string
  organization: string
  /** ISO 日期字符串（yyyy-mm-dd） */
  startDate: string
  /** null = 进行中 */
  endDate: string | null
  description: string
  achievements: string[]
  level: ActivityLevel
  source: DataSource
  createdAt: number
}

// ---- 统一事项 GrowthEvent（S6：任务 / DDL / 考试 / 活动合并为一张表） ----

/** 短期 = 一个时间点上的事（任务、DDL、考试）；长期 = 一段跨度（活动、项目） */
export type EventKind = 'short' | 'long'

/** 短期事项的类别 */
export type ShortEventCategory = 'task' | 'deadline' | 'exam' | 'application' | 'other'

/** 长期事项复用活动类别，两者合并为事项类别全集 */
export type EventCategory = ShortEventCategory | ActivityCategory

export type EventStatus = 'pending' | 'done' | 'ongoing' | 'archived'

export const EVENT_CATEGORY_LABEL: Record<EventCategory, string> = {
  ...ACTIVITY_CATEGORY_LABEL,
  task: '任务',
  deadline: '截止',
  exam: '考试',
  application: '申请',
}

/**
 * 统一事项。短期与长期共用一张表，用 kind 区分：
 * - 短期：startDate 即截止/发生日，endDate 恒为 null
 * - 长期：startDate 为开始日，endDate 为 null 表示进行中
 */
export interface GrowthEvent {
  id: string
  kind: EventKind
  title: string
  category: EventCategory
  /** ISO 日期字符串（yyyy-mm-dd） */
  startDate: string
  endDate: string | null
  status: EventStatus
  /** 短期专属 */
  priority?: TaskPriority
  /** 短期事项挂靠的长期事项 id */
  parentId?: string
  /** 以下为长期专属 */
  role?: string
  organization?: string
  description?: string
  achievements?: string[]
  level?: ActivityLevel
  /**
   * 他自己按过的那个按钮：这件事在不在他那条线上。
   *
   * **这是比照链路里唯一 100% 属于学生的判据**，永远压过我们对 `category` 的读法——
   * category 是模型填的，还带静默兜底。
   *
   * `undefined` 不是「不在」，是「他还没说」：未标的事项只在类别口径被锚定时才参与计数。
   */
  mainlineMark?: 'on' | 'off'
  source: DataSource
  createdAt: number
}

// ---- 学习资产 Artifact（S6：skill 产物的统一落点，接管原 reflections） ----

export type ArtifactKind = 'reflection' | 'document' | 'cheatsheet' | 'plan' | 'review' | 'essay' | 'code'

export type ArtifactFormat = 'markdown' | 'latex' | 'json' | 'text'

/** 一次追加。见 `Artifact.revisions` */
export interface ArtifactRevision {
  at: number
  /** 这次新增了几组原话（`qa`）。0 表示这次只补了整理稿或「下次会怎么做」 */
  addedQa: number
}

export interface Artifact {
  id: string
  kind: ArtifactKind
  title: string
  format: ArtifactFormat
  content: string
  /** 反思保留结构化问答，不压成纯文本 */
  qa?: ReflectionQA[]
  /**
   * 「下次会怎么做」——**用学生自己的话**。
   *
   * 单独立一个字段而不是埋在 `content` 里，有两个理由：
   *
   * 1. **它是唯一能被将来用上的那一层。** 一段经历记下「发生过什么」「我做了什么」
   *    之后，真正让人长进的是这一句；而要在他下一次做同类的事时把它推回给他
   *    （见规划第 18 项），就必须能精确取到它，不能靠正则从散文里猜
   * 2. **空着是有信息的。** 空着说明这件事还没被消化——那不是缺陷，
   *    有些活动做完就是做完了。所以**宁可空着也不要替他编一个**，
   *    一句编出来的「我学会了团队协作」比空着有害得多
   *
   * 不进 Dexie 索引，所以加这个字段不需要迁移（`artifacts: 'id, kind, createdAt'`）。
   */
  takeaway?: string
  /**
   * 最后一次**追加**的时间。没追加过就是 undefined——
   * 「一次写成」和「补过三回」是两种不同的记录，这个字段的缺席本身有信息。
   */
  updatedAt?: number
  /**
   * 每追加一次留一条。
   *
   * 存的不是内容快照，是**这份记录长出来的过程**：什么时候回来补的、那次多说了几组话。
   * 一段经历本来就不是一次讲完的——今天讲清楚了做什么，下周才想起当时为什么卡住。
   * 把这个过程摆在明面上，学生看到的就不是一份静态档案，而是一件还在长的东西。
   *
   * 不存快照有两个理由：正文快照会让记录体积随追加次数线性膨胀；
   * 而**真正不能丢的是原话，`qa` 只增不改已经保证了这一点**，
   * 正文是整理稿，它的历史版本没有对照价值。
   */
  revisions?: ArtifactRevision[]
  /** 产出它的 skill 名（S8 起写入） */
  skillName?: string
  runId?: string
  /** 关联的画板节点 id */
  linkedNodeIds: string[]
  attachments: ReflectionAttachment[]
  /** 为文书素材检索预留 */
  tags: string[]
  createdAt: number
}

// ---- 申请（S9：国际申请能力层） ----

export type ApplicationTrack = 'ED' | 'ED2' | 'EA' | 'REA' | 'RD' | 'UCAS' | 'Rolling' | 'Other'

export const APPLICATION_TRACK_LABEL: Record<ApplicationTrack, string> = {
  ED: 'ED 早决',
  ED2: 'ED2 早决二轮',
  EA: 'EA 早申',
  REA: 'REA 限制性早申',
  RD: 'RD 常规',
  UCAS: 'UCAS',
  Rolling: '滚动录取',
  Other: '其他',
}

export type MaterialKind =
  | 'essay'
  | 'supplement'
  | 'recommendation'
  | 'transcript'
  | 'test-score'
  | 'portfolio'
  | 'interview'
  | 'financial'

export const MATERIAL_KIND_LABEL: Record<MaterialKind, string> = {
  essay: '主文书',
  supplement: '补充文书',
  recommendation: '推荐信',
  transcript: '成绩单',
  'test-score': '标化送分',
  portfolio: '作品集',
  interview: '面试',
  financial: '财力/资助',
}

export type MaterialStatus = 'todo' | 'draft' | 'done'

export interface ApplicationMaterial {
  kind: MaterialKind
  label: string
  status: MaterialStatus
  /** 关联到已存的学习资产（文书草稿等） */
  artifactId?: string
}

export interface Application {
  id: string
  schoolName: string
  track: ApplicationTrack
  /** ISO 日期（当地日历日） */
  deadline: string
  /**
   * 当地时刻 HH:mm。申请截止几乎都写 11:59pm，而**没有时刻就没法换算时区**——
   * 「11 月 1 日截止」在北京时间可能是 1 日也可能是 2 日，差的正是这一项。
   */
  deadlineTime: string
  /** IANA 时区名，如 America/New_York */
  deadlineTimeZone: string
  materials: ApplicationMaterial[]
  notes: string
  /** 同步生成的 category:'application' 短期事项——申请的画板落点 */
  eventId?: string
  createdAt: number
}

// ---- 画板（S6：替代 3D 星图的 graphNodeMeta / narrativeEdges） ----

export interface CanvasNode {
  /** 与 GraphNodeId 同一命名空间：event:<id> / course:<id> / school:<id> / reflection:<id> */
  id: GraphNodeId
  x: number
  y: number
  w?: number
  h?: number
  color?: string
  /** 节点卡片上的一句话注解 */
  blurb?: string
}

export interface CanvasEdge {
  id: string
  sourceNodeId: GraphNodeId
  targetNodeId: GraphNodeId
  /** 为什么连（叙事说明） */
  label: string
  /** 连接强度 1-5，决定线的粗细；缺省按 3 */
  strength?: number
  /** 绑定的反思/文档 artifact；绑定关系可后补、可解绑 */
  artifactId?: string
  source: 'ai' | 'manual'
  createdAt: number
}

// ---- 叙事线（成果网络图的边；跨实体稳定引用节点） ----

/** 节点 id 带类型前缀：event:<id> / course:<id> / school:<id> / reflection:<id>（S6 前活动节点为 activity:<id>） */
export type GraphNodeId = string

/** @deprecated S6 起由 CanvasEdge 投影而来，仅供旧视图使用 */
export interface NarrativeEdge {
  id: string
  sourceNodeId: GraphNodeId
  targetNodeId: GraphNodeId
  /** 为什么连（叙事说明） */
  label: string
  /** 连接强度 1-5，决定星图中线的粗细；缺省按 3 */
  strength?: number
  source: 'ai' | 'manual'
  createdAt: number
}

/**
 * 星图节点的叠加元数据。
 * @deprecated S6 起 blurb 落在 CanvasNode 上，shell/pinned 随 3D 星图一起在 S7 移除
 */
export interface GraphNodeMeta {
  nodeId: GraphNodeId
  /** 手动/AI 分层覆盖默认层 */
  shell?: number
  /** 手动固定层，AI 整理时不改动 */
  pinned?: boolean
  /** 星图卡片上展示的一句话注解（手动编辑 / AI 生成） */
  blurb?: string
}

// ---- 反思（S4：AI 采访式反思 + 星图卫星节点） ----

export type ReflectionTrigger = 'activity' | 'freeform' | 'agent'
export type ReflectionAttachmentKind = 'image'

export interface ReflectionQA {
  question: string
  answer: string
}

export interface ReflectionAttachment {
  id: string
  kind: ReflectionAttachmentKind
  /** OPFS 文件引用 */
  ref: string
}

/** @deprecated S6 起由 Artifact(kind='reflection') 投影而来，仅供旧视图使用 */
export interface Reflection {
  id: string
  title: string
  trigger: ReflectionTrigger
  /** freeform/agent 触发时可为空 */
  activityId?: string
  qa: ReflectionQA[]
  summary: string
  /** S4 UI 限 1 张图片；结构不限，S5 放开 */
  attachments: ReflectionAttachment[]
  source: DataSource
  createdAt: number
}

// ---- 任务 ----

export type TaskPriority = 'high' | 'medium' | 'low'
export type TaskStatus = 'pending' | 'completed'

/** @deprecated S6 起由 GrowthEvent(kind='short', category='task') 投影而来，仅供旧视图使用 */
export interface Task {
  id: string
  title: string
  /** ISO 日期字符串（yyyy-mm-dd） */
  dueDate: string
  priority: TaskPriority
  status: TaskStatus
  parentEventId?: string
  source: DataSource
  createdAt: number
}

// ---- 聊天 ----

/** 消息角色。`tool` 为 S5 skill 系统的 function-calling 预留 */
export type MessageRole = 'user' | 'assistant' | 'system' | 'tool'

/**
 * 持久化的工具调用。形状与 `lib/ai/provider` 的 ToolCallRequest 一致，
 * 单独定义是为了让 types 保持叶子模块（不反向依赖 lib）。
 */
export interface MessageToolCall {
  id: string
  name: string
  /** 原始 JSON 字符串参数 */
  arguments: string
}

/** 上下文压缩记录：把一段历史换成一段摘要，回放时用摘要顶替被压掉的部分 */
export interface CompactionRecord {
  /** 从这条消息开始保留原文；它之前的都被摘要顶替 */
  firstKeptMessageId: string
  /** 被压缩掉的消息条数，展示用 */
  droppedCount: number
  /** 压缩前的估算 token 数，展示用 */
  beforeTokens: number
}

export interface Message {
  id: string
  conversationId: string
  role: MessageRole
  content: string
  createdAt: number
  /** AI 提案（导入/档案更新），渲染为确认卡；随消息持久化 */
  proposal?: Proposal
  /**
   * assistant 本轮发起的工具调用。S8a 起工具轮次**落库**——
   * 以前只存 user/assistant 文本，工具结果是回合内的临时上下文，
   * 于是模型看不到上一轮读到过什么，刷新之后更是全丢。
   */
  toolCalls?: MessageToolCall[]
  /** role==='tool'：这条结果对应哪次调用 */
  toolCallId?: string
  /** role==='tool'：哪个能力产出的，展示与回放都要用 */
  toolName?: string
  /** ask_user 提出的选择题，渲染为问题卡；随消息持久化 */
  ask?: AskRequest
  /** role==='system' 且是压缩记录时存在 */
  compaction?: CompactionRecord
}

// ---- 提问卡（S10d：ask_user） ----

export interface AskOption {
  label: string
  /** 选这个意味着什么，卡片上小字展示；可省 */
  description?: string
}

export interface AskQuestion {
  /** 极短标签（≤6 字），卡片上当小标题，也用来回读答案 */
  header: string
  question: string
  multiSelect: boolean
  options: AskOption[]
}

/**
 * 一次提问。
 *
 * 与 Proposal 刻意分开：提案是"AI 想写库、等你确认"，提问是"AI 缺一个前提、等你选"。
 * 两者的确认动作看起来像，含义完全不同——混成一种类型，日后想给提案加"批量确认"
 * 之类的东西就会误伤提问。
 */
export interface AskRequest {
  questions: AskQuestion[]
  status: 'pending' | 'answered' | 'skipped'
  /** answered 之后回填，卡片转为只读回执 */
  answers?: AskAnswer[]
}

export interface AskAnswer {
  header: string
  question: string
  /** 选中的选项文字；「其他」由用户手写，也落在这里 */
  selected: string[]
}

// ---- Skill 运行记录（S8：替代 settings.usedSkillIds） ----

export type SkillRunStatus = 'done' | 'aborted' | 'error'

/**
 * 一次 skill 会话的运行记录。
 * 既是"用过什么"的判据（规则引擎 R6、S12 商店），也是 artifact 的出处溯源。
 */
export interface SkillRun {
  id: string
  skillName: string
  conversationId: string
  startedAt: number
  finishedAt: number
  /** 实际跑了几轮模型调用 */
  rounds: number
  /** 本次运行产出的提案数（确认与否不计） */
  proposals: number
  status: SkillRunStatus
}

// ---- 自建 skill（S10b：学生自己写的 / 导入的 SKILL.md） ----

export type UserSkillOrigin = 'created' | 'imported' | 'installed'

/**
 * 学生自己拥有的 skill。
 *
 * 存的是**完整的 SKILL.md 原文**，不是解析后的结构——因为这份文本本身就是产物：
 * 导出去能直接放进 Skills 仓库、也能被 Claude Code 加载。存结构化字段再回填成
 * markdown，等于把一份可移植的文件降级成本应用的私有格式。
 */
/**
 * 从商店装来的那份是谁发的。
 *
 * 商店里条目的身份是 `(作者, 名字)`，而**本地的 name 是唯一的**——
 * 于是「我装的是谁那一份」在本地无从判断，除非记下来。不记的话，
 * 商店列表里两个同名不同作者的条目会一起显示「已安装」，而其中一个你根本没装。
 */
export interface UserSkillSource {
  authorId: string
  /** 发布时的署名，只为显示。作者改了名字也不回填——它记的是当时那一刻 */
  author: string
  version: string
}

export interface UserSkill {
  id: string
  /** kebab-case，与 SKILL.md 里的 name 一致；全局唯一（含内置） */
  name: string
  text: string
  origin: UserSkillOrigin
  /** 只有 origin==='installed' 才有 */
  source?: UserSkillSource
  createdAt: number
  updatedAt: number
}

// ---- AI 提案（「AI 提案 → 卡片确认 → 入库」模式，AI 不直接写库） ----

export interface ProposedEvent {
  include: boolean
  title: string
  type: EventType
  date: string
}

export interface ProposedTask {
  include: boolean
  title: string
  dueDate: string
  priority: TaskPriority
  /** 按标题关联到（本次提案或已有的）事件 */
  eventTitle?: string
}

export type ProposalStatus = 'pending' | 'confirmed' | 'dismissed'

// ---- S8 提案（统一到 events / canvas / artifact / profile 四种） ----

/** 统一事项提案：短期与长期共用一张卡，用 kind 区分 */
export interface ProposedGrowthEvent {
  include: boolean
  kind: EventKind
  title: string
  category: EventCategory
  startDate: string
  endDate: string | null
  priority?: TaskPriority
  /** 挂靠到已存在的长期事项（来自 get_events 的稳定 id） */
  parentId?: string
  /** 挂靠到本次提案里新建的长期事项；parentId 优先 */
  parentTitle?: string
  role?: string
  organization?: string
  description?: string
  achievements?: string[]
  level?: ActivityLevel
}

/**
 * 画板边提案。S8 起模型必须给稳定 node id（来自 get_events / get_profile），
 * 不再按标题字符串匹配——旧版 propose_narrative 的标题匹配一失败就静默丢边，
 * 而且同名事项会连错。label 只用于卡片展示。
 */
export interface ProposedCanvasEdge {
  include: boolean
  sourceNodeId: GraphNodeId
  targetNodeId: GraphNodeId
  sourceLabel: string
  targetLabel: string
  reason: string
  /** 连接强度 1-5 */
  strength: number
  /** 两端 id 都在当前画板上；false 则不可入库 */
  resolved: boolean
}

/** 画板节点注解提案（节点本身由事项/课程/目标校派生，AI 只提案它的一句话注解） */
export interface ProposedNodeNote {
  include: boolean
  nodeId: GraphNodeId
  label: string
  blurb: string
  resolved: boolean
}

/**
 * 学习资产提案：skill 的文档类产出（含反思）落库前的确认形态。
 *
 * 带 `artifactId` 表示**在原有记录上追加**，不带表示新建——照
 * `ProposedApplication.id` 那条先例。一段经历不是一次讲完的：
 * 下周想起更多细节，该回到原来那份记录上补，而不是另写一份互不相干的反思。
 */
export interface ProposedArtifact {
  include: boolean
  /**
   * 来自 `get_artifacts` / `search_artifacts` 的 id。有则追加。
   *
   * 追加时 `kind` 与 `title` **一律沿用原记录**，模型给了也不采纳：
   * 追加是往上加东西，不是改这份记录是什么。
   */
  artifactId?: string
  kind: ArtifactKind
  title: string
  format: ArtifactFormat
  content: string
  tags: string[]
  linkedNodeIds: GraphNodeId[]
  qa?: ReflectionQA[]
  /** 「下次会怎么做」，学生自己的话；他没说就留空，不要代拟 */
  takeaway?: string
}

/**
 * 申请提案。带 id 表示更新已有申请，不带表示新建——
 * 学生一所学校会反复补材料状态，每次都新建一条就成了重复清单。
 */
export interface ProposedApplication {
  include: boolean
  /** 来自 get_applications 的 id；有则更新，无则新建 */
  id?: string
  schoolName: string
  track: ApplicationTrack
  deadline: string
  deadlineTime: string
  deadlineTimeZone: string
  materials: ApplicationMaterial[]
  notes: string
}

/**
 * skill 提案。模型给的是**完整 SKILL.md 原文**，由运行时用真解析器验一遍：
 * 解析不过就摊开错误且不可确认——跟画板里连不上的边、写坏时区的申请同一处理。
 */
export interface ProposedSkill {
  include: boolean
  /** 完整 SKILL.md 原文 */
  text: string
  /** 解析成功时的摘要，卡片展示用 */
  manifest: {
    name: string
    displayName: string
    description: string
    category: string
    capabilities: string[]
    outputs: string[]
    maxRounds: number
    readOnly: boolean
  } | null
  /** 解析错误；非空即不可入库 */
  errors: string[]
  /** 命中已有的自建 skill 时为它的 id，确认后覆盖而不是新建 */
  replacesId?: string
}

/** 档案补丁提案（S1d：Onboarding 用） */
export interface ProfilePatchProposal {
  name?: string
  grade?: number
  curriculum?: Curriculum
  courses?: Omit<Course, 'id'>[]
  targetSchools?: (Omit<TargetSchool, 'id' | 'deadline'> & { deadline?: string | null })[]
}

export interface ProposedActivity {
  include: boolean
  title: string
  category: ActivityCategory
  role: string
  organization: string
  startDate: string
  endDate: string | null
  description: string
  achievements: string[]
  level: ActivityLevel
}

/** 叙事线提案：AI 按节点标题给出连接（含"为什么连"） */
export interface ProposedEdge {
  include: boolean
  sourceLabel: string
  targetLabel: string
  reason: string
  /** 连接强度 1-5 */
  strength: number
  /** 解析节点 id 后填入；解析失败为 null（不可入库） */
  sourceNodeId: string | null
  targetNodeId: string | null
}

/**
 * 提案。前四种是 S8 的现行形态；后三种是 S7 及以前的旧提案，**只保留渲染**——
 * 用户历史会话里躺着已确认的卡片，把类型删掉等于让那段历史渲染崩溃。
 * 旧提案不再产生，也不再可确认（详见 ProposalCard 的 LegacyProposalCard）。
 */
export type Proposal =
  | { kind: 'events'; events: ProposedGrowthEvent[]; status: ProposalStatus; resultNote?: string }
  | { kind: 'profile'; patch: ProfilePatchProposal; status: ProposalStatus; resultNote?: string }
  | {
      kind: 'canvas'
      edges: ProposedCanvasEdge[]
      notes: ProposedNodeNote[]
      status: ProposalStatus
      resultNote?: string
    }
  | { kind: 'artifact'; artifacts: ProposedArtifact[]; status: ProposalStatus; resultNote?: string }
  | { kind: 'application'; applications: ProposedApplication[]; status: ProposalStatus; resultNote?: string }
  | { kind: 'skill'; skills: ProposedSkill[]; status: ProposalStatus; resultNote?: string }
  | { kind: 'widget'; widgets: ProposedWidget[]; status: ProposalStatus; resultNote?: string }
  /** @deprecated S7 及以前 */
  | { kind: 'import'; events: ProposedEvent[]; tasks: ProposedTask[]; status: ProposalStatus; resultNote?: string }
  /** @deprecated S7 及以前 */
  | { kind: 'activities'; activities: ProposedActivity[]; status: ProposalStatus; resultNote?: string }
  /** @deprecated S7 及以前 */
  | { kind: 'narrative'; edges: ProposedEdge[]; status: ProposalStatus; resultNote?: string }

export type LegacyProposalKind = 'import' | 'activities' | 'narrative'

export function isLegacyProposal(p: Proposal): p is Extract<Proposal, { kind: LegacyProposalKind }> {
  return p.kind === 'import' || p.kind === 'activities' || p.kind === 'narrative'
}

export interface Conversation {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  /** 该会话激活的 skill 名。S8 起 skill 激活态随会话持久化，刷新不再丢 */
  skillName?: string
  /**
   * 用户手动退出的 skill。
   *
   * 需要单独记一笔是因为激活态是从**历史**里还原的（read_skill 的工具结果还在那儿），
   * 光清 skillName 下一轮就又被认出来了。而重写历史是更坏的选择——
   * 那等于篡改已经发生过的事。
   */
  exitedSkills?: string[]
}

// ---- 模型配置 ----

/**
 * 模型通道：
 * - custom：自带 Key，浏览器直连 OpenAI 兼容 API。Key 与对话都不经过我们
 * - free：经共用 relay 转发，上游那把 key 在服务器上，浏览器里没有
 *
 * **两条都要先登录**（邮箱验证码换会话令牌）。免费那条是技术上必须——
 * relay 认的就是这个令牌；自带 Key 那条是产品上的决定，见 `resolveProvider`。
 */
export type ModelTier = 'custom' | 'free'

export interface ModelConfig {
  tier: ModelTier
  baseURL: string
  apiKey: string
  model: string
  /**
   * 模型上下文窗口（token）。用来决定何时压缩历史——不同模型差一个数量级，
   * 写死一个值就会要么早早开始压、要么压之前先撞上 400。
   */
  contextWindow: number
}

/**
 * 自带 Key 的默认值。
 *
 * **这只是一组预填，不是「只支持这一家」**：通道走的是 OpenAI 协议，
 * 任何认这套协议的服务商（官方、国内各家、自建的 vLLM / Ollama）
 * 换掉这三格就能用。填 DeepSeek 是因为总得填一个，而它注册最省事。
 *
 * 换服务商时上下文窗口要跟着改：不同模型差一个数量级，
 * 写死一个值的结果是要么早早开始压缩、要么压之前先撞上 400。
 */
export const DEFAULT_MODEL_CONFIG: ModelConfig = {
  tier: 'custom',
  baseURL: 'https://api.deepseek.com',
  apiKey: '',
  model: 'deepseek-chat',
  contextWindow: 64000,
}

// ---- 设置（settings 表单例） ----

export interface Settings {
  /** 固定为 'app'，settings 表只有这一行 */
  id: string
  modelConfig: ModelConfig
  /** 上次活跃时间戳（主动提醒的回归规则用） */
  lastActiveAt?: number
  /** 已关闭的提醒：ruleKey → 关闭当天(yyyy-mm-dd)，当天内不再显示 */
  dismissedReminders?: Record<string, string>
  /**
   * 上次把「主线 vs 记录」并排摆出来的时间。
   *
   * 一个字段兼两职：既是冷却，也是**下次比照的窗口起点**——
   * 没有它，他关掉之后第二天再记一条，`dismissedReminders` 按天过期，
   * 同一份名单会原样再来一次。
   */
  mainlineShownAt?: number
  /** @deprecated S8 起改由 skillRuns 表承载；v7 迁移后不再写入，仅供旧备份导入读取 */
  usedSkillIds?: string[]
  /** 用户自定义界面主色；null/缺省 = 主题默认 */
  themeColor?: { r: number; g: number; b: number } | null
  /**
   * 插件的启停、栏上顺序与隐藏。缺省 = 全部启用、全部上栏、按注册表顺序。
   *
   * 不进索引，所以**不需要 Dexie 迁移**（同 S15a 的 `Artifact.takeaway`、
   * S15b 的 `GrowthEvent.mainlineMark`）。
   */
  pluginPrefs?: PluginPrefs
}

/**
 * 插件的三项偏好。**定义放在这里而不是 `src/plugins/types.ts`**：
 * 它是落库的数据，和 `Settings` 同层；那边的 `PluginManifest` 要 React 与 lucide 的类型，
 * 放进来会把界面依赖拖进数据层，反过来放那边又会让 `@/types` 反向 import 插件层成环。
 */
export interface PluginPrefs {
  /**
   * 明确被关掉的。**记「关掉的」而不是「开着的」**：内置插件的默认状态是开，
   * 记开着的那份名单会让将来新增的插件对老用户默认是关的——
   * 而他从没表示过不要它。
   */
  disabled?: string[]
  /** 开着、能力也在，但不占插件栏那一格。给「我用得着它的工具但不需要那个视图」留的 */
  offBar?: string[]
  /** 插件栏顺序。不在这里的按注册表顺序排在后面 */
  order?: string[]
}

// ---- 看板（S16b） ----

/** 小组件能读的本地数据。**没有 settings**：API Key 与登录令牌不进看板 */
export type WidgetSource =
  | 'profile'
  | 'events'
  | 'artifacts'
  | 'applications'
  | 'canvas'
  | 'conversations'
  | 'skillRuns'

export interface Board {
  id: string
  name: string
  order: number
  createdAt: number
}

/** 网格坐标：12 列，行高固定 */
export interface WidgetLayout {
  x: number
  y: number
  w: number
  h: number
}

/** 批注：学生点中小组件里的某处，写下想怎么改 */
export interface WidgetNote {
  id: string
  /** 被点中元素的位置描述，给模型定位用 */
  target: string
  /** 被点中元素里的文字摘录 */
  excerpt: string
  text: string
  createdAt: number
}

/**
 * 暂停原因。imported：从备份导入的代码没经过这台机器上的确认卡；
 * crashed：上次运行没走到画出第一屏；stalled：看门狗停掉的；navigated：沙箱页被导航走（不该发生）
 */
export type WidgetPauseReason = 'user' | 'imported' | 'crashed' | 'stalled' | 'navigated'

export interface BoardWidget {
  id: string
  boardId: string
  title: string
  /** 模型写的代码，跑在沙箱里的后台线程。存源码不存拼好的页面，沙箱外壳运行时现拼 */
  code: string
  sources: WidgetSource[]
  layout: WidgetLayout
  /** 代码版本，只在代码变了时 +1；沙箱按它重建，存草稿状态不会让小组件重启 */
  rev: number
  /** 小组件自己的草稿状态（打卡、勾选）。不是正式记录，不走确认卡 */
  state?: unknown
  paused?: WidgetPauseReason
  notes?: WidgetNote[]
  revisions?: { at: number; summary: string }[]
  createdAt: number
  updatedAt: number
}

export interface ProposedWidget {
  include: boolean
  /** 有值就是改这个已有的小组件 */
  widgetId?: string
  boardId?: string
  title: string
  sources: WidgetSource[]
  code: string
  /** 这个小组件做什么，或这次改了什么 */
  summary: string
  errors: string[]
  warnings: string[]
}

// ---- 数据导出 ----

export interface ExportBundle {
  version: number
  exportedAt: number
  conversations: Conversation[]
  messages: Message[]
  /** v2 起包含；旧备份导入时按空处理 */
  profile?: StudentProfile
  /** v2–v5 的分表字段。v6 起不再导出，但导入时仍需读取并迁移 */
  events?: EventItem[]
  tasks?: Task[]
  /** v3 起包含 */
  activities?: Activity[]
  narrativeEdges?: NarrativeEdge[]
  /** v4 起包含 */
  graphNodeMeta?: GraphNodeMeta[]
  /** v5 起包含 */
  reflections?: Reflection[]
  /** v6 起包含：统一后的事项 / 资产 / 画板 */
  growthEvents?: GrowthEvent[]
  artifacts?: Artifact[]
  canvasNodes?: CanvasNode[]
  canvasEdges?: CanvasEdge[]
  /** v7 起包含：skill 运行记录 */
  skillRuns?: SkillRun[]
  /** v8 起包含：申请清单 */
  applications?: Application[]
  /** v9 起包含：自建 / 导入的 skill */
  userSkills?: UserSkill[]
  /** v10 起包含：看板与小组件 */
  boards?: Board[]
  widgets?: BoardWidget[]
  /** v11 起包含：modeling 空间的课程进度 */
  lessonProgress?: LessonProgress[]
  settings: Omit<Settings, 'modelConfig'> & {
    /** 导出时剥离 apiKey，避免备份文件泄露密钥 */
    modelConfig: Omit<ModelConfig, 'apiKey'>
  }
}
