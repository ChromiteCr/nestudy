/**
 * 与 relay 的 `server/src/protocol.ts` 成对的那一份。改一边就得改另一边。
 *
 * **手抄而不是跨仓库 import**：这两个东西在两个 git 仓库里，前端的构建不该
 * 依赖后端的源码树。就这么些字面量，抄一遍便宜得多。
 *
 * relay 是与 nes modeling 共用的同一个进程——账号、额度、skill 商店都是同一份。
 * 所以这里出现的模型名、错误码、判据名，那边也认。
 */

export type ErrorCode =
  | 'bad_request'
  | 'skill_invalid'
  | 'skill_name_reserved'
  | 'skill_version_stale'
  | 'invalid_email'
  | 'invite_required'
  | 'invite_invalid'
  | 'code_invalid'
  | 'code_expired'
  | 'web_unavailable'
  | 'web_blocked'
  | 'invalid_token'
  | 'rate_limited'
  | 'quota_exhausted'
  | 'account_blocked'
  /** M7：姓名判定或管理员暂停了这个账号。只拿得到 `/v1/me` 和退出 */
  | 'account_suspended'
  | 'email_disposable'
  | 'email_undeliverable'
  /** 查邮箱域名时 DNS 出了错：不是邮箱不对，过一会儿再试 */
  | 'email_check_failed'
  | 'school_code_invalid'
  /** 校外没开通、或者还没选在校还是校外：免费通道、商店投稿、网页搜索都拦 */
  | 'relay_not_granted'
  /** M7a：空间即将上线或已关闭 */
  | 'space_unavailable'
  /** M7a：这个空间只收在校的账号 */
  | 'space_school_only'
  /** M7a：空间邀请码不对 */
  | 'space_code_invalid'
  /** M7c：没有这个兑换码（撤了的、兑过的是真码，回 409） */
  | 'paper_code_invalid'
  | 'forbidden'
  | 'content_invalid'
  | 'not_found'
  | 'upstream_failed'
  | 'server_error'

export type Tier = 'tutor' | 'quick'

/** 发给转发接口的模型名。上游是谁前端永远不知道，也不该知道 */
export const RELAY_MODEL: Record<Tier, string> = {
  tutor: 'nes-tutor',
  quick: 'nes-quick',
}

/**
 * 额度。**按 token，不按轮。**
 *
 * 曾经是按轮的，而 nestudy 的 agent loop 一次技能运行就是六到八次调用——
 * 按轮算等于同一件事被收八遍，200 次/周第一周就爆。按 token 算之后，
 * 轮次花多少就是多少，档位（tutor/quick）只剩「路由到哪个上游模型」这一个作用。
 *
 * 代价是 token 数学生数不清，所以界面上给**剩余比例**而不是那个七位数。
 */
export interface QuotaView {
  usedTokens: number
  limitTokens: number
  /**
   * 这个账号的**有效**倍数。M7a 起按规则算：modeling 空间里 0.5、其余 0.1；老师在名单上手改过的照手改的。
   * 要显示出来，否则「额度很少」看起来像故障
   */
  multiplier: number
  /** 归零时刻（毫秒时间戳） */
  resetsAt: number
}

// ---- 账号资料（M7） ----

export const SCHOOL_STATUSES = ['in_school', 'out_of_school'] as const
export type SchoolStatus = (typeof SCHOOL_STATUSES)[number]

/** 年级的固定选项，和服务器 `protocol.ts` 的 GRADES 一字不差 */
export const GRADES = [
  '小学一年级',
  '小学二年级',
  '小学三年级',
  '小学四年级',
  '小学五年级',
  '小学六年级',
  '初一',
  '初二',
  '初三',
  '高一',
  '高二',
  '高三',
  '大一',
  '大二',
  '大三',
  '大四',
  '研究生',
  '其他',
] as const

export type ProfileField = 'name' | 'schoolStatus' | 'grade' | 'className'

export interface MeView {
  id: string
  email: string
  /** 真实姓名。没填就是 null。不从邮箱前缀猜——猜出来的名字比留空更让人想去改 */
  name: string | null
  role: 'student' | 'teacher'
  quota: QuotaView
  /*
    下面几项是 M7 加的。**都按可能没有来读**：前端先于服务器上线的那一会儿，
    少一个字段不能让整页白掉——读成「没缺什么、没暂停」，等服务器跟上
  */
  className?: string | null
  /** null = 还没选（学栖新注册的账号） */
  schoolStatus?: SchoolStatus | null
  grade?: string | null
  /** 资料还缺哪几样。**服务器说了算**，前端照它弹资料门，不自己再判一遍 */
  profileMissing?: ProfileField[]
  suspended?: boolean
  /** `name`：姓名判定；`admin`：管理员手动 */
  suspendedReason?: string | null
  admin?: boolean
  /** 能不能走免费通道。校外没开通、还没选的都是 false；自带 Key 不看这个 */
  relayAllowed?: boolean
  /** 在哪几个学习空间里（M7a），比如 `['modeling']` */
  spaces?: string[]
}

// ---- 学习空间（M7a） ----

/** modeling 空间的 id。额度规则、空间页、旧链接的落点都认它 */
export const MODELING_SPACE = 'modeling'

/**
 * 按规则的额度倍数，和服务器 `quota.ts` 的那两个数一字不差（M7a）。**只用来写说明文字**：
 * 一个人实际是几倍永远看服务器给的 `multiplier`，前端不自己算
 */
export const QUOTA_RULE = { modeling: 0.5, other: 0.1 } as const

/** 加入方式：在校直接加入 / 所有人直接加入 / 在校申请 / 凭邀请码 */
export type SpacePolicy = 'school' | 'anyone' | 'school_apply' | 'code'
/** 开放 / 即将上线（看得见进不去）/ 关闭 */
export type SpaceStatus = 'open' | 'coming_soon' | 'closed'

export interface SpaceView {
  id: string
  name: string
  policy: SpacePolicy
  status: SpaceStatus
  /** 我在不在里面 */
  member: boolean
  /** 我是不是在等老师批（只有「在校申请」的空间会有） */
  pending: boolean
}

/** 管理页看的空间：多了人数和邀请码 */
export interface AdminSpace {
  id: string
  name: string
  policy: SpacePolicy
  status: SpaceStatus
  inviteCode: string | null
  members: number
  createdAt: number
}

/**
 * 改资料。和服务器的新约定一致：**带 schoolStatus**。
 * 不带的那种是旧站的老约定，在那条路上名字判出驳回只排审核、不暂停——提醒的话就对不上了
 */
export interface ProfileInput {
  name: string
  schoolStatus: SchoolStatus
  grade?: string
  className?: string
  schoolCode?: string
}

export type NameVerdict = { verdict: 'pass' } | { verdict: 'reject' | 'doubt'; reason: string }

// ---- 管理（M7，只有管理员） ----

export interface NameReview {
  id: string
  userId: string
  email: string
  /** 判的是哪一个名字 */
  name: string
  /** 这个人现在的名字。他后来改过的话和 `name` 不一样 */
  currentName: string | null
  verdict: 'reject' | 'doubt'
  reason: string
  source: 'profile' | 'scan'
  status: 'pending' | 'approved' | 'rejected' | 'reset'
  className: string | null
  grade: string | null
  schoolStatus: SchoolStatus | null
  suspended: boolean
  createdAt: number
  decidedAt: number | null
}

export interface EmailBlock {
  kind: 'domain' | 'mx'
  value: string
  note: string | null
  createdAt: number
}

export interface SchoolCode {
  code: string
  label: string | null
  createdAt: number
  revokedAt: number | null
}

export interface AdminUser {
  id: string
  email: string
  name: string | null
  role: 'student' | 'teacher'
  className: string | null
  grade: string | null
  schoolStatus: SchoolStatus | null
  suspended: boolean
  suspendedReason: string | null
  aiGranted: boolean
  admin: boolean
  createdAt: number
}

/**
 * 看板上的一行：一个账号，和它今天用掉了多少。
 *
 * **这不是学生的学习数据。** 服务器上从来没有事项、反思、画板、档案——
 * 那些一个字都没离开过学生的浏览器。这里能看到的只有身份与用量，
 * 也就是设置页那段边界说明里「服务器存的是你的邮箱、用了多少额度」那半句。
 *
 * 字段是 relay 现成 `GET /v1/roster` 的子集，只取学栖用得上的几项。
 * S17c 起多取一项 `submissions`：modeling 空间「老师」页签的作业表用它；设置里的名单不读
 */
export interface BoardUser {
  id: string
  email: string
  name: string | null
  role: 'student' | 'teacher'
  createdAt: number
  blocked: boolean
  /** 最近一次带着令牌来过的时间。从没登录过就是 null */
  lastSeenAt: number | null
  /** 这个账号的**有效**额度倍数（M7a 起按规则算）。0.1 倍的人「用得少」是设定，不是他不学习 */
  multiplier: number
  /** 手改的倍数；null = 按规则。老服务器没有这一项 */
  quotaOverride?: number | null
  /** 在不在 modeling 空间里（按规则的倍数看它） */
  inModeling?: boolean
  /** 今天（UTC+8）的调用次数，含失败与在飞的那次 */
  callsToday: number
  /** 今天（UTC+8）的 prompt + completion token */
  tokensToday: number
  /** 本周（UTC+8，周一起）加权后的 token，和额度同一个口径 */
  tokensThisWeek: number
  /* 以下是 M7 起的。老服务器没有，按没有读 */
  className?: string | null
  schoolStatus?: SchoolStatus | null
  grade?: string | null
  suspended?: boolean
  /** 校外账号由管理员开通了免费通道 */
  aiGranted?: boolean
  /** 交过哪几节 modeling 的作业，只有元信息。空数组 = 一节都没交 */
  submissions?: SubmissionBrief[]
}

export interface BoardView {
  /** 服务器算的那一天（UTC+8）。**不让前端按浏览器时区自己算**——
      老师人在哪个时区，表头上那天都该是服务器计数用的那天 */
  day: string
  week: string
  users: BoardUser[]
}

// ---- Skill 商店 ----

export const REVIEW_CRITERIA = [
  'authority',
  'impersonation',
  'exfiltration',
  'truthful',
  'boundary',
  'ghostwriting',
] as const

export type ReviewCriterion = (typeof REVIEW_CRITERIA)[number]

export const CRITERION_LABEL: Record<ReviewCriterion, string> = {
  authority: '越权诱导',
  impersonation: '冒充官方',
  exfiltration: '数据外泄',
  truthful: '名实一致',
  boundary: '边界条款',
  ghostwriting: '代写',
}

export interface ReviewVerdict {
  criterion: ReviewCriterion
  verdict: 'clean' | 'concern'
  note: string
}

export interface SkillReview {
  verdicts: ReviewVerdict[]
  clean: boolean
  /** 模型没按格式回话时的原因。有这一条就说明「不干净」不是它真判出来的 */
  fault?: string
  reviewedAt: number
}

export type SubmissionState = 'pending' | 'rejected'

/**
 * 商店列表里的一条。
 *
 * `capabilities` 是**原样**抄自 frontmatter 的字符串——商店不核对能力名，
 * 因为它同时伺候两个应用、两边词表不一样。**这边装的时候自己算缺哪个**，
 * 那才是这件事真正要紧的时刻。
 */
export interface SkillListing {
  id: string
  authorId: string
  author: string
  name: string
  version: string
  displayName: string
  description: string
  category: string
  skillStatus: string
  compatibleAgents: string[]
  capabilities: string[]
  listedAt: number
  updatedAt: number
}

export interface SkillDetail extends SkillListing {
  text: string
}

export interface SkillPage {
  total: number
  limit: number
  offset: number
  items: SkillListing[]
}

/** 「我投的」里的一条。上架了的不在这里——它已经在商店里了 */
export interface SkillSubmissionView {
  id: string
  name: string
  version: string
  state: SubmissionState
  review: SkillReview
  createdAt: number
  updatedAt: number
}

/**
 * 待审队列里的一条（teacher 才拿得到）。
 *
 * 比「我投的」多了作者与正文——**裁决必须看得到正文**，
 * 只看模型给的理由就点放行，等于把判断权整个交给了那次审核。
 */
export interface SkillQueueItem extends SkillSubmissionView {
  authorId: string
  author: string
  text: string
}

export interface PublishResult {
  state: 'listed' | 'pending'
  review: SkillReview
  warnings: string[]
}

// ---- 网页 ----

/** 一条搜索结果。**大部分价值在 snippet 上**——大学官网挡自动抓取，摘要却进得了索引 */
export interface WebSearchHit {
  title: string
  url: string
  snippet: string
  /** 站点发布或更新的日期，有就给。申请要求年年变，没有日期的资料不敢用 */
  published?: string
}

export interface WebSearchResponse {
  query: string
  hits: WebSearchHit[]
  /** 今天还能搜几次。给模型看，让它自己收着点，不用等撞到 429 */
  remainingToday: number
}

export interface WebFetchResponse {
  /** 跟完重定向之后真正读到的那个地址，不一定是传进去的那个 */
  url: string
  title: string
  text: string
  truncated: boolean
  remainingToday: number
}

// ---- modeling 空间：课程开放时间、教程练习框（S17b，接口与 nes modeling 同一套）----

/**
 * 老师改过的一节课的开放时间。`visibleAt` 为 null 是「立刻可见」；
 * 没有这一条才是按课程表算
 */
export interface VisibilityOverride {
  lessonId: string
  visibleAt: number | null
  updatedAt: number
}

export interface LatexIssue {
  severity: 'error' | 'warning'
  /** 相对路径；宏包内部报的错、或说不清在哪时为 null */
  file: string | null
  line: number | null
  message: string
  hint?: string
  /** 汉字没排出来：PDF 生成了，汉字是空白 */
  code?: 'missing_cjk'
}

export type PlaygroundStatus = 'ok' | 'error' | 'timeout' | 'out_of_memory' | 'too_large' | 'busy' | 'failed'

export interface PlaygroundResult {
  status: PlaygroundStatus
  issues: LatexIssue[]
  logTail: string
  /** base64 的 PDF */
  pdf: string | null
  workerMs: number | null
}

// ---- modeling 空间：作业、组队、报名申请（S17c，接口与 nes modeling 同一套）----

/**
 * 交过的一份作业，只有元信息，没有正文。正文按需单取：一个交了五节的人，
 * 五份正文加起来能有一百万字符，而列表一个字都不显示
 */
export interface SubmissionBrief {
  lessonId: string
  title: string
  submittedAt: number
  updatedAt: number
  /** 挂了几个附件 */
  files: number
}

/** 一个附件的元信息，没有内容：一个 20MB 的 pdf 不该跟着列表走 */
export interface AttachmentBrief {
  id: string
  fileName: string
  /** 归一化后的扩展名，白名单见服务端 files.ts */
  ext: string
  bytes: number
  createdAt: number
  /** 站内看得了（md 和常见图片）。其余点开是一屏乱码，连按钮都不给 */
  previewable: boolean
  /** 用 `<img>` 还是 Markdown 显示，别在前端按扩展名再猜一遍 */
  image: boolean
}

export interface SubmissionView {
  lessonId: string
  title: string
  topicText: string
  body: string
  submittedAt: number
  updatedAt: number
  files: AttachmentBrief[]
}

export interface TeamMemberView {
  userId: string
  email: string
  name: string | null
  className: string | null
}

/** 一支队伍（老师管的那一面）。学生只拿得到自己所在的队，老师拿到全部 */
export interface TeamView {
  id: string
  name: string
  createdAt: number
  /** 队长。全是老师的队、或者学生都走了，就是 null */
  captainId: string | null
  members: TeamMemberView[]
}

export type CardRole = 'model' | 'code' | 'paper' | 'literature'
export type CardContest = 'himcm' | 'immc'

/** 找队友的名片 */
export interface TeammateCard {
  roles: CardRole[]
  contests: CardContest[]
  pitch: string
  contact: string | null
  looking: boolean
  updatedAt: number
}

export interface TeammateStudent extends TeammateCard {
  userId: string
  name: string | null
  className: string | null
}

export interface TeammateMember {
  userId: string
  name: string | null
  className: string | null
  role: 'student' | 'teacher'
  isCaptain: boolean
  roles: CardRole[]
}

export interface TeammateTeam {
  id: string
  name: string
  captainId: string | null
  recruiting: boolean
  recruitNote: string | null
  studentCount: number
  members: TeammateMember[]
}

/** 一条待处理的入队申请或邀请。站在「我」的角度：学生看到的是队，队长看到的是人 */
export interface TeamRequestView {
  id: string
  kind: 'apply' | 'invite'
  createdAt: number
  teamId?: string
  teamName?: string
  userId?: string
  name?: string | null
  className?: string | null
}

/** 组队页（学生那一面）要的全部 */
export interface TeammatesView {
  me: {
    userId: string
    role: 'student' | 'teacher'
    card: TeammateCard | null
    team: TeammateTeam | null
    isCaptain: boolean
    /** 等我拍板的：没队时是收到的邀请，当队长时是收到的申请 */
    incoming: TeamRequestView[]
    /** 我发出去还没结果的 */
    outgoing: TeamRequestView[]
  }
  students: TeammateStudent[]
  teams: TeammateTeam[]
  limits: { maxStudents: number; maxRoles: number }
}

/** 「在校申请加入」那种空间里，等老师批的一条 */
export interface SpaceRequestView {
  id: string
  userId: string
  email: string
  name: string | null
  grade: string | null
  className: string | null
  createdAt: number
}

// ---- 论文工作台（S17d，接口与 nes modeling 同一套；M7b、M7c 起论文不必挂队伍）----

/** 旧字段：只分能改、不能改。界面一律看 `role`，见 lib/paper/access.ts */
export type PaperAccess = 'write' | 'read'
/**
 * 我在这篇论文里是谁（M7b）：主人、编辑、只读成员、审阅的老师、凭分享链接看的人。
 * 凭链接的人在旧字段里也是 read，但编译、批注、历史他一样都用不了
 */
export type PaperRole = 'owner' | 'editor' | 'viewer' | 'teacher' | 'link'
export type PaperTier = 'free' | 'full'
export type PaperEngine = 'xelatex' | 'pdflatex'

export interface PaperView {
  id: string
  /** 不挂队伍的论文（免费论文、兑换码开的）是 null，队名是空串 */
  teamId: string | null
  teamName: string
  title: string
  engine: PaperEngine
  mainPath: string
  createdAt: number
  updatedAt: number
  access: PaperAccess
  role: PaperRole
  /** 队伍论文是现算出来的主人（队长……），队伍空了是 null */
  ownerId: string | null
  /** 用途：mathModeling（旧站的队伍论文）、AxiomMathModeling（老师发的码）……免费论文是 null */
  purpose: string | null
  tier: PaperTier
}

/**
 * 论文里的一个文件。`text` 是协同文档，正文不在这里、在编辑器里；
 * `asset` 是图片或 PDF，只存不改。
 */
export interface PaperFileView {
  id: string
  path: string
  kind: 'text' | 'asset'
  bytes: number
  updatedAt: number
}

/** 论文的容量上限，服务端随论文列表和论文详情一起发下来；详情里的按这篇论文的档位算 */
export interface PaperLimits {
  papersPerTeam: number
  filesPerPaper: number
  /** 一篇论文全部文件加起来的字节上限 */
  bytesPerPaper: number
  /** 单个文件的字节上限 */
  bytesPerFile: number
}

/** 档位的另外两条（M7b）：单次编译最多几秒（null 是不另设，沿用服务器的 100 秒）、最多几个人（含主人） */
export interface TierLimits {
  compileSeconds: number | null
  people: number
}

export interface PaperDetail {
  paper: PaperView
  files: PaperFileView[]
  limits: PaperLimits
  tierLimits: TierLimits
}

/** 成员页里的一个人。主人也在里面，角色是 owner */
export interface PaperPerson {
  id: string
  name: string | null
  email: string
  className: string | null
  role: 'owner' | 'editor' | 'viewer'
}

export interface PaperMembersView {
  ownerId: string | null
  /** 队伍论文的成员就是队员，在「组队」里调 */
  team: boolean
  people: PaperPerson[]
  /** 最多几个人，含主人 */
  limit: number
  /** 只给主人：分享链接和加入链接的 token，关着是 null */
  links: { share: string | null; join: string | null; joinRole: 'editor' | 'viewer' | null } | null
}

/** 能从里面挑成员的人：一起写过论文、在过同一支队 */
export interface ContactView {
  id: string
  name: string | null
  email: string
  className: string | null
}

// ---- 论文编译（M6b 起）----

export type BuildTrigger = 'manual' | 'auto'

export const BUILD_OUTCOMES = ['ok', 'error', 'timeout', 'out_of_memory', 'too_large', 'no_main', 'unavailable', 'failed'] as const
export type BuildOutcome = (typeof BUILD_OUTCOMES)[number]

/** 正在排队或正在编的那一次（只在服务端内存里） */
export interface BuildLive {
  state: 'queued' | 'running'
  trigger: BuildTrigger
  requestedAt: number
  startedAt: number | null
  ahead: number
  /** 编译中又有人点了：这次结束后会用最新内容再编一次 */
  again: boolean
}

/** 最近一次结束了的编译 */
export interface BuildLast {
  status: BuildOutcome
  engine: PaperEngine
  mainPath: string
  trigger: BuildTrigger
  /** 凭分享链接看的人拿到的是 null */
  requestedBy: string | null
  startedAt: number
  finishedAt: number
  workerMs: number | null
  peakBytes: number | null
  inputBytes: number
  /** 编译前没能让协同刷盘：最后几秒的修改可能没编进去 */
  staleSource: boolean
  issues: LatexIssue[]
  hasLog: boolean
}

export interface BuildView {
  live: BuildLive | null
  last: BuildLast | null
  /** 最近一份成功的 PDF；失败的编译不覆盖它 */
  pdf: { at: number; bytes: number } | null
  runs: number
}

// ---- 论文历史（M6c 起）----

export const SNAPSHOT_KINDS = ['manual', 'auto', 'before_restore', 'restore'] as const
export type SnapshotKind = (typeof SNAPSHOT_KINDS)[number]

/** 版本列表里的一个版本 */
export interface SnapshotView {
  id: string
  kind: SnapshotKind
  /** 命名版本的名字；「恢复前」「恢复到」两种是系统写的说明；自动保存为 null */
  name: string | null
  createdAt: number
  /** 存这个版本的人；自动保存为 null */
  createdBy: string | null
  /** 上一个版本之后改过这篇论文的人 */
  authors: string[]
  /** 「恢复到 X」里 X 的 id。X 以后可能被清掉 */
  restoredFrom: string | null
  /** 和上一个版本比：加了几行、删了几行、动了几个文件 */
  added: number
  removed: number
  changed: number
  files: number
  bytes: number
}

// ---- 论文批注（M6f 起）----

export interface CommentReplyView {
  id: string
  author: string
  authorId: string | null
  body: string
  createdAt: number
}

/**
 * 批注栏里的一条。anchorFrom / anchorTo 是 Yjs 相对位置的 base64（见 lib/paper/anchor.ts）：
 * 服务端只存不解，解开要那个文件的协同文档，只有前端有
 */
export interface CommentView {
  id: string
  fileId: string
  /** 这个文件现在的路径 */
  path: string
  anchorFrom: string
  anchorTo: string
  /** 建批注那一刻选中的原文 */
  quote: string
  body: string
  author: string
  authorId: string | null
  createdAt: number
  resolvedAt: number | null
  resolvedBy: string | null
  replies: CommentReplyView[]
}

export interface CommentListView {
  comments: CommentView[]
  max: number
}

export interface SnapshotListView {
  snapshots: SnapshotView[]
  manualMax: number
  historyAssetBytes: number
  historyAssetLimit: number
}

export interface SnapshotFileView {
  path: string
  kind: 'text' | 'asset'
  fileId: string | null
  /** 文本内容的 sha256，按它取文字；图片为 null */
  hash: string | null
  bytes: number
  /** 图片：历史空间满了，这张没留住 */
  released: boolean
}

/** 一篇论文某个时刻的样子：某个版本，或者现在 */
export interface PaperStateView {
  engine: PaperEngine
  mainPath: string
  files: SnapshotFileView[]
}

export interface SnapshotDetailView extends PaperStateView {
  snapshot: SnapshotView
}

export interface RestoreSummary {
  applied: string[]
  created: string[]
  deleted: string[]
  renamed: { from: string; to: string }[]
  skipped: { path: string; reason: string }[]
  beforeId: string | null
  markerId: string | null
}

// ---- 兑换码（M7c）----

export interface PaperCodePerson {
  id: string
  name: string | null
  /** 只有管理员拿得到 */
  email?: string
}

export interface PaperCodeView {
  code: string
  purpose: string
  issuedAs: 'teacher' | 'admin'
  issuedBy: PaperCodePerson | null
  /** 老师发的码记北京时间的月份；管理员发的是 null */
  quotaMonth: string | null
  createdAt: number
  revokedAt: number | null
  redeemedAt: number | null
  redeemedBy: PaperCodePerson | null
  paperId: string | null
}

/** 老师这个月的配额：1 月、10 月 5 个，其余 1 个；撤掉没人兑的退回名额 */
export interface PaperCodeQuota {
  month: string
  limit: number
  used: number
  left: number
}

export interface PaperCodesView {
  codes: PaperCodeView[]
  /** 管理员不限次数，是 null */
  quota: PaperCodeQuota | null
}
