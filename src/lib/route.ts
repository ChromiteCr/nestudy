import type { AppView } from '@/types'

/**
 * 地址 ↔ 视图（S17）。
 *
 * S17 之前学栖只有一个地址，看哪一页是组件里的一个 state：刷新回到对话，链接发不出去。
 * 合并 nes modeling 之后要发出去的链接多了——指南、教程、论文的分享链接和加入链接——
 * 它们得有一个永远打得开的落点，所以视图改成由地址推出来。
 *
 * **这一层只做字符串，不碰 location / history**：解析和拼接都要能在 node 里单测。
 * 跟浏览器打交道的那一半在 `stores/routeStore.ts`。
 *
 * 路径一览：
 * - 原有视图：`/`（对话）、`/canvas`、`/board`、`/skills`、`/settings/:section?`、`/plugin/:id`
 * - 学习空间：`/spaces`；modeling 空间 `/modeling`，下挂 `courses/:id`、`lesson/:id`、`guides/:id`、
 *   `tutorials/:series/:part?`、`teams`、`teacher`
 * - 论文：`/papers`、`/papers/:id`
 * - 发出去的链接：`/s/:token`（分享，只读）、`/j/:token`（加入）
 *
 * nes modeling 发出去的旧链接是查询参数（`?guide=…`、`?tutorial=…&part=…`），**任何路径上带着都认**，
 * 落到 modeling 空间里对应的那一页。指南放在 `/modeling/guides/` 底下而不是 `/guides/`：
 * 后者是指南截图的静态目录，路径撞上了 Caddy 会先去找文件。
 */

export const SETTINGS_SECTIONS = ['model', 'profile', 'appearance', 'plugins', 'data', 'roster', 'codes', 'admin'] as const
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]

export type ModelingPage =
  | { kind: 'home' }
  /** 课程总览（S17b）。课的 id 全站唯一（进度表就按它存），所以课的地址不必带课程 */
  | { kind: 'course'; id: string }
  | { kind: 'lesson'; id: string }
  | { kind: 'guide'; id: string }
  | { kind: 'tutorial'; series: string; part: string | null }
  | { kind: 'teams' }
  | { kind: 'teacher' }

export type Route =
  | { view: 'chat' }
  | { view: 'canvas' }
  | { view: 'board' }
  | { view: 'skills' }
  /** `null` = 没指定分类，设置页自己挑默认的那一类 */
  | { view: 'settings'; section: SettingsSection | null }
  | { view: 'plugin'; id: string }
  | { view: 'spaces' }
  | { view: 'modeling'; page: ModelingPage }
  | { view: 'papers'; paperId: string | null }
  | { view: 'share'; token: string }
  | { view: 'join'; token: string }

export const CHAT_ROUTE: Route = { view: 'chat' }

/**
 * 分享和加入链接里的 token：服务器发的是 24 字节的 base64url（32 个字符）。
 * 放宽到 16–64，留出以后换长度的余地；别的样子一律当没有，免得把一段乱码当 token 发去服务器
 */
const TOKEN = /^[A-Za-z0-9_-]{16,64}$/

/** 一段路径里的 id：解码之后非空、不太长。是不是真的存在由各页自己去问 */
function isId(segment: string | undefined): segment is string {
  return segment !== undefined && segment.length > 0 && segment.length <= 200
}

function isSection(value: string): value is SettingsSection {
  return (SETTINGS_SECTIONS as readonly string[]).includes(value)
}

/** nes modeling 的旧链接。指南优先：两个参数同时出现时，那条链接本来就是先认指南的 */
function legacyLink(search: string): Route | null {
  if (!search) return null
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`)
  const guide = params.get('guide')?.trim()
  if (guide) return { view: 'modeling', page: { kind: 'guide', id: guide } }
  const series = params.get('tutorial')?.trim()
  if (series) {
    const part = params.get('part')?.trim()
    return { view: 'modeling', page: { kind: 'tutorial', series, part: part || null } }
  }
  return null
}

function modelingPage(rest: string[]): ModelingPage | null {
  const [kind, a, b, ...extra] = rest
  if (extra.length > 0) return null
  if (kind === undefined) return { kind: 'home' }
  if (kind === 'teams' && a === undefined) return { kind: 'teams' }
  if (kind === 'teacher' && a === undefined) return { kind: 'teacher' }
  if (kind === 'courses' && isId(a) && b === undefined) return { kind: 'course', id: a }
  if (kind === 'lesson' && isId(a) && b === undefined) return { kind: 'lesson', id: a }
  if (kind === 'guides' && isId(a) && b === undefined) return { kind: 'guide', id: a }
  if (kind === 'tutorials' && isId(a)) {
    if (b === undefined) return { kind: 'tutorial', series: a, part: null }
    if (isId(b)) return { kind: 'tutorial', series: a, part: b }
  }
  return null
}

function fromSegments(segments: string[]): Route | null {
  const [head, ...rest] = segments
  if (head === undefined) return CHAT_ROUTE
  switch (head) {
    case 'canvas':
    case 'board':
    case 'skills':
    case 'spaces':
      return rest.length === 0 ? { view: head } : null
    case 'settings': {
      if (rest.length === 0) return { view: 'settings', section: null }
      if (rest.length > 1) return null
      // 不认识的分类还是落在设置页，只是不指定分类：多半是以后改了名的旧链接
      return { view: 'settings', section: isSection(rest[0]) ? rest[0] : null }
    }
    case 'plugin':
      return rest.length === 1 && isId(rest[0]) ? { view: 'plugin', id: rest[0] } : null
    case 'modeling': {
      const page = modelingPage(rest)
      return page ? { view: 'modeling', page } : null
    }
    case 'papers':
      if (rest.length === 0) return { view: 'papers', paperId: null }
      return rest.length === 1 && isId(rest[0]) ? { view: 'papers', paperId: rest[0] } : null
    case 's':
    case 'j':
      if (rest.length !== 1 || !TOKEN.test(rest[0])) return null
      return head === 's' ? { view: 'share', token: rest[0] } : { view: 'join', token: rest[0] }
    default:
      return null
  }
}

/** 地址 → 视图。认不出来的一律回对话：一个打错的地址不该是一片空白 */
export function parseRoute(pathname: string, search = ''): Route {
  const legacy = legacyLink(search)
  if (legacy) return legacy

  let segments: string[]
  try {
    segments = pathname
      .split('/')
      .filter(Boolean)
      .map((s) => decodeURIComponent(s))
  } catch {
    // `%E4%` 这种断了半截的编码：decodeURIComponent 会抛，不能让它把整页带崩
    return CHAT_ROUTE
  }
  return fromSegments(segments) ?? CHAT_ROUTE
}

const path = (...segments: string[]) => `/${segments.map(encodeURIComponent).join('/')}`

/** 视图 → 地址。和 `parseRoute` 互逆：同一页只有一种写法，地址栏才能拿来比较「是不是同一页」 */
export function formatRoute(route: Route): string {
  switch (route.view) {
    case 'chat':
      return '/'
    case 'canvas':
    case 'board':
    case 'skills':
    case 'spaces':
      return path(route.view)
    case 'settings':
      return route.section ? path('settings', route.section) : path('settings')
    case 'plugin':
      return path('plugin', route.id)
    case 'modeling': {
      const page = route.page
      switch (page.kind) {
        case 'home':
          return path('modeling')
        case 'teams':
        case 'teacher':
          return path('modeling', page.kind)
        case 'course':
          return path('modeling', 'courses', page.id)
        case 'lesson':
          return path('modeling', 'lesson', page.id)
        case 'guide':
          return path('modeling', 'guides', page.id)
        case 'tutorial':
          return page.part
            ? path('modeling', 'tutorials', page.series, page.part)
            : path('modeling', 'tutorials', page.series)
      }
      break
    }
    case 'papers':
      return route.paperId ? path('papers', route.paperId) : path('papers')
    case 'share':
      return path('s', route.token)
    case 'join':
      return path('j', route.token)
  }
  return '/'
}

/**
 * 侧边栏用的那一格。modeling 空间的各页亮「空间」那一格：它是空间之一，不另占一格。
 * 打开的一篇论文、分享和加入链接的落点都亮「论文」（S17d）：落点马上就换成那篇论文的地址
 */
export function viewOf(route: Route): AppView | null {
  switch (route.view) {
    case 'chat':
    case 'canvas':
    case 'board':
    case 'skills':
    case 'spaces':
    case 'papers':
    case 'settings':
      return route.view
    case 'modeling':
      return 'spaces'
    case 'share':
    case 'join':
      return 'papers'
    case 'plugin':
      return `plugin:${route.id}`
  }
}

/** 侧边栏点了某一格要去哪 */
export function routeOf(view: AppView): Route {
  if (view.startsWith('plugin:')) return { view: 'plugin', id: view.slice('plugin:'.length) }
  if (view === 'settings') return { view: 'settings', section: null }
  if (view === 'papers') return { view: 'papers', paperId: null }
  return { view: view as 'chat' | 'canvas' | 'board' | 'skills' | 'spaces' }
}
