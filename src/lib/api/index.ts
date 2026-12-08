import type {
  AdminSpace,
  AdminUser,
  BoardUser,
  EmailBlock,
  ErrorCode,
  MeView,
  NameReview,
  NameVerdict,
  ProfileInput,
  PublishResult,
  QuotaView,
  SchoolCode,
  SchoolStatus,
  SkillDetail,
  SkillPage,
  SkillQueueItem,
  SkillSubmissionView,
  SpacePolicy,
  SpaceStatus,
  SpaceView,
  WebFetchResponse,
  WebSearchResponse,
} from './types'

export * from './types'

/**
 * relay 的客户端。**这是 nestudy 里唯一会和服务器说话的地方。**
 *
 * 基址默认 `/api`：线上前端和 relay 同源（Caddy 把 `/api/*` 转给本机那个进程），
 * 开发时由 vite 的 proxy 转到同一个地方。**两边走同一条代码路径**——
 * 不做「开发写全地址、线上写相对路径」那种分叉，分叉的那一版永远只在一边被测过。
 *
 * 经过这里的分两类（S17a 起）：
 * - **账号**：邮箱、真实姓名、在校与否、年级班级、用量、发布到商店的 skill
 * - **合作要用的**（S17b 起陆续接上）：modeling 空间的作业提交、组队、论文。这些调用在
 *   `./modeling.ts` 和 `./files.ts`，只被懒加载的 modeling 空间引用，不进首屏的包
 *
 * 个人记录——档案、事项、反思、画板、资产、对话——一律不经过这里，
 * 它们从来没有离开过这台浏览器。
 */
export const BASE = import.meta.env.VITE_API_BASE ?? '/api'

/**
 * 会话令牌放 localStorage 而不是 IndexedDB：开屏那一刻要**同步**读到它，
 * 才能决定这一屏显示什么，而 IndexedDB 是异步的——为读一个几十字节的字符串
 * 加一段 loading 不值得。
 */
const TOKEN_KEY = 'nestudy-token'

/**
 * 告诉服务器「要码的是哪个站」。
 *
 * relay 是和 nes modeling 共用的一个进程，而**注册政策逐站分开**：两个站各有各的
 * 邀请码，甚至可以各有各的模式。服务器不看 `Origin`——那个头可能缺、也可以伪造，
 * 而它决定的是一道注册闸——所以由客户端显式说自己是谁，而客户端当然知道。
 */
const APP_ID = 'nestudy'

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    // 隐私模式下 localStorage 可能直接抛。抛了就是没登录，不是崩
    return null
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* 存不下就存不下，这一次会话仍然能用完 */
  }
}

/**
 * relay 的绝对地址。
 *
 * OpenAI SDK 内部要 `new URL(path, baseURL)`，而 `new URL()` 吃不下 `/api` 这种
 * 相对路径——所以给它的必须是绝对的。同源部署时这就是当前站点加 `/api`，
 * 不引入第二个来源。
 */
export function relayOrigin(): string {
  return new URL(BASE, window.location.origin).toString().replace(/\/+$/, '')
}

/** 服务器拒绝了。`message` 是写给人看的，直接显示 */
export class ApiError extends Error {
  status: number
  code: ErrorCode | string
  detail?: unknown

  constructor(status: number, code: ErrorCode | string, message: string, detail?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.detail = detail
  }
}

/**
 * 任何一个请求回了 `account_suspended` 时叫一声（M7）。
 *
 * 账号可能在用着的时候被暂停（管理员在队列里驳回了他的名字）。这时哪个请求先撞上都一样，
 * 都该让界面换成暂停页——由 accountStore 登记，重新问一次 `/v1/me`。
 * 用登记而不是 import：这个文件被 store import，反过来 import 会绕成一个圈
 */
let onSuspended: (() => void) | null = null

export function setSuspendedListener(listener: (() => void) | null) {
  onSuspended = listener
}

/** 不走 `request()` 的请求——免费通道的流式对话走的是 OpenAI SDK——撞上暂停时从这里叫同一声 */
export function reportSuspended() {
  onSuspended?.()
}

/** 连不上和被拒绝是两件事，要让调用方分得开：一个该重试，一个不该 */
export class NetworkError extends Error {
  constructor(cause: unknown) {
    super('连不上服务器')
    this.name = 'NetworkError'
    this.cause = cause
  }
}

/**
 * 把一个失败的响应变成 `ApiError`。`request()` 和上传下载（`./files.ts`）共用这一段：
 * 同一个后端错误在两条路上必须说成同一句话。
 *
 * **响应不一定是 JSON**：请求体超过 Caddy 的上限时回的是它自己的 413 页面，relay 没起来时是 502，
 * 那时候没有我们的错误信封。原来这里直接 `JSON.parse`，抛出来的是一个 SyntaxError，界面上只剩「出错了」
 */
export function toApiError(status: number, text: string): ApiError {
  let payload: unknown = null
  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    /* 不是我们的服务回的 */
  }
  const envelope = (payload as { error?: { code?: string; message?: string; detail?: unknown } } | null)?.error
  const fallback =
    status === 413
      ? '太大了，服务器没收。'
      : status === 502 || status === 503 || status === 504
        ? '服务器没响应，等一会儿再试。'
        : '出了点问题。'
  const error = new ApiError(status, envelope?.code ?? 'server_error', envelope?.message ?? fallback, envelope?.detail)
  // `/v1/me` 对暂停的账号回 200，所以重新问它不会又撞回这里，不会绕圈
  if (error.code === 'account_suspended') onSuspended?.()
  return error
}

/** 只给 `lib/api` 里的兄弟模块用（`./modeling.ts`）。别处一律走 `api` */
export async function request<T>(path: string, init: RequestInit & { auth?: boolean } = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json')
  if (init.auth !== false) {
    const token = getToken()
    if (token) headers.set('authorization', `Bearer ${token}`)
  }

  let response: Response
  try {
    response = await fetch(`${BASE}${path}`, { ...init, headers })
  } catch (error) {
    throw new NetworkError(error)
  }

  if (response.status === 204) return undefined as T

  const text = await response.text()
  if (!response.ok) throw toApiError(response.status, text)
  try {
    return (text ? JSON.parse(text) : null) as T
  } catch {
    throw new ApiError(response.status, 'server_error', '服务器回了一份读不懂的东西。')
  }
}

function query(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') continue
    search.set(key, String(value))
  }
  const s = search.toString()
  return s ? `?${s}` : ''
}

export const api = {
  // ---- 账号 ----

  requestCode: (email: string, inviteCode?: string) =>
    request<void>('/v1/auth/request-code', {
      method: 'POST',
      body: JSON.stringify({ email, app: APP_ID, ...(inviteCode ? { inviteCode } : {}) }),
      auth: false,
    }),

  verify: (email: string, code: string) =>
    request<{ token: string; expiresAt: number; user: MeView }>('/v1/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
      auth: false,
    }),

  me: () => request<MeView>('/v1/me'),

  /**
   * 改资料（M7 的新约定，**一定带 schoolStatus**）。
   * 只交 `{ name }` 服务器回 400；只交姓名加班级是旧站的约定，那条路上名字可疑只排审核、不暂停，
   * 和这边交之前给的提醒对不上
   */
  saveProfile: (input: ProfileInput) =>
    request<MeView>('/v1/me', { method: 'PATCH', body: JSON.stringify(input) }),

  /** 试判名字，不保存。提交前用：命中驳回就先提醒一句「提交后账号会被暂停」 */
  checkName: (name: string) =>
    request<NameVerdict>('/v1/me', { method: 'PATCH', body: JSON.stringify({ name, dryRun: true }) }),

  signOut: () => request<void>('/v1/auth/sign-out', { method: 'POST' }),

  quota: () => request<QuotaView>('/v1/quota'),

  // ---- Skill 商店 ----

  listSkills: (params: { q?: string; category?: string; agent?: string; limit?: number; offset?: number } = {}) =>
    request<SkillPage>(`/v1/skills${query(params)}`),

  getSkill: (authorId: string, name: string) =>
    request<SkillDetail>(`/v1/skills/${encodeURIComponent(authorId)}/${encodeURIComponent(name)}`),

  /** 投稿。201=直接上架，202=落到待审——两者都是成功，靠 `state` 分 */
  publishSkill: (text: string) =>
    request<PublishResult>('/v1/skills', { method: 'POST', body: JSON.stringify({ text }) }),

  mySubmissions: () => request<{ items: SkillSubmissionView[] }>('/v1/skills/mine'),

  withdrawSkill: (name: string) =>
    request<void>(`/v1/skills/${encodeURIComponent(name)}`, { method: 'DELETE' }),

  // ---- 网页 ----
  //
  // 为什么经服务器：搜索 API 要 key，而**放进前端的 key 就是公开的 key**；
  // 取页则根本过不了跨域。代价是服务器替学生上网，所以那边有每日次数闸
  // 和一整套只准打公网的守卫。

  /** 检索词是 agent 自己造的，**档案原文没有任何路径流到这里** */
  webSearch: (query: string, count?: number) =>
    request<WebSearchResponse>('/v1/web/search', {
      method: 'POST',
      body: JSON.stringify(count ? { query, count } : { query }),
    }),

  webFetch: (url: string) =>
    request<WebFetchResponse>('/v1/web/fetch', { method: 'POST', body: JSON.stringify({ url }) }),

  // ---- 看板（teacher）----

  /**
   * 名单与今日用量。**服务器端 `requireTeacher`，学生拿到的是 403。**
   *
   * 复用 relay 已有的 `/v1/roster`，不新开接口：那个查询算的
   * `calls_today` / `tokens_today` 用的是服务器的 UTC+8 日界，
   * 和额度计数同一个口径——另写一个只会得到第二个「今天」。
   * 返回体里 modeling 的 `submission` 字段这边不取。
   */
  roster: () => request<{ day: string; week: string; students: BoardUser[] }>('/v1/roster'),

  /**
   * 手改额度倍数；null = 恢复按规则（M7a）。服务端封顶 100，这里不预先拦——让服务端说不，
   * 前端再抄一份上限，两边就会各自漂
   */
  setMultiplier: (email: string, multiplier: number | null) =>
    request<void>('/v1/roster/multiplier', { method: 'POST', body: JSON.stringify({ email, multiplier }) }),

  /** 停用 / 启用。只动「停用」那一列：姓名判定的暂停老师解不开，那是管理员的事 */
  setBlocked: (email: string, blocked: boolean) =>
    request<void>('/v1/roster/block', { method: 'POST', body: JSON.stringify({ email, blocked }) }),

  /** 现在有效的学校码。老师念给学生：选「在校」时要输 */
  currentSchoolCodes: () => request<{ codes: { code: string; label: string | null }[] }>('/v1/school-codes/current'),

  // ---- 管理（只有管理员，服务器认 ADMIN_EMAILS）----

  nameReviews: (decided = false) =>
    request<{ reviews: NameReview[] }>(`/v1/admin/name-reviews${decided ? '?status=decided' : ''}`),

  /** 通过：名字照留，因为名字被暂停的解除。驳回：暂停。重置：清掉名字、解除暂停，让他重填 */
  decideNameReview: (id: string, action: 'approve' | 'reject' | 'reset') =>
    request<void>(`/v1/admin/name-reviews/${encodeURIComponent(id)}`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),

  /** 拿同一套规则把已有的名字过一遍，可疑的排进队列。只排队，不暂停 */
  scanNames: () => request<{ queued: number }>('/v1/admin/name-reviews/scan', { method: 'POST' }),

  emailBlocks: () => request<{ blocks: EmailBlock[] }>('/v1/admin/email-blocks'),

  addEmailBlock: (kind: EmailBlock['kind'], value: string, note?: string) =>
    request<void>('/v1/admin/email-blocks', {
      method: 'POST',
      body: JSON.stringify(note ? { kind, value, note } : { kind, value }),
    }),

  dropEmailBlock: (kind: EmailBlock['kind'], value: string) =>
    request<void>(`/v1/admin/email-blocks/${kind}/${encodeURIComponent(value)}`, { method: 'DELETE' }),

  schoolCodes: () => request<{ codes: SchoolCode[] }>('/v1/admin/school-codes'),

  /** 不给码就由服务器生成一个 8 位的 */
  createSchoolCode: (input: { code?: string; label?: string }) =>
    request<SchoolCode>('/v1/admin/school-codes', { method: 'POST', body: JSON.stringify(input) }),

  revokeSchoolCode: (code: string) =>
    request<void>(`/v1/admin/school-codes/${encodeURIComponent(code)}/revoke`, { method: 'POST' }),

  searchUsers: (q: string) => request<{ users: AdminUser[] }>(`/v1/admin/users${query({ q })}`),

  setAiGrant: (id: string, granted: boolean) =>
    request<AdminUser>(`/v1/admin/users/${encodeURIComponent(id)}/ai-grant`, {
      method: 'POST',
      body: JSON.stringify({ granted }),
    }),

  setSchoolStatus: (id: string, status: SchoolStatus) =>
    request<AdminUser>(`/v1/admin/users/${encodeURIComponent(id)}/school-status`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }),

  setSuspended: (id: string, suspended: boolean) =>
    request<AdminUser>(`/v1/admin/users/${encodeURIComponent(id)}/suspend`, {
      method: 'POST',
      body: JSON.stringify({ suspended }),
    }),

  adminSpaces: () => request<{ spaces: AdminSpace[] }>('/v1/admin/spaces'),

  /** 改加入方式和状态。切到「凭邀请码」没给码就沿用原来的；切走就清掉 */
  updateSpace: (id: string, input: { policy: SpacePolicy; status: SpaceStatus; inviteCode?: string | null }) =>
    request<AdminSpace>(`/v1/admin/spaces/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) }),

  // ---- 学习空间（M7a）----

  spaces: () => request<{ spaces: SpaceView[] }>('/v1/spaces'),

  /** 报名。回来的 `member` 为真就是进去了，`pending` 为真是在等老师批 */
  joinSpace: (id: string, code?: string) =>
    request<{ space: SpaceView }>(`/v1/spaces/${encodeURIComponent(id)}/join`, {
      method: 'POST',
      body: JSON.stringify(code ? { code } : {}),
    }),

  /** 退出，或者撤回还没批的申请 */
  leaveSpace: (id: string) =>
    request<{ space: SpaceView }>(`/v1/spaces/${encodeURIComponent(id)}/leave`, { method: 'POST' }),

  // ---- 审核队列（teacher）----

  reviewQueue: () => request<{ items: SkillQueueItem[] }>('/v1/skills/queue'),

  /** 裁决一条。驳回时 `note` 会写进 review.fault，作者在「我投的」里看得到 */
  decideSubmission: (id: string, approve: boolean, note?: string) =>
    request<{ state: 'listed' | 'rejected' }>(`/v1/skills/queue/${encodeURIComponent(id)}`, {
      method: 'POST',
      body: JSON.stringify(note ? { approve, note } : { approve }),
    }),
}
