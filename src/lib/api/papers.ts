import type { PaperPreset } from '@/lib/paper/presets'
import { request } from './index'
import type {
  BuildTrigger,
  BuildView,
  CommentListView,
  CommentReplyView,
  CommentView,
  ContactView,
  PaperCodesView,
  PaperCodeView,
  PaperDetail,
  PaperFileView,
  PaperLimits,
  PaperMembersView,
  PaperStateView,
  PaperView,
  RestoreSummary,
  SnapshotDetailView,
  SnapshotListView,
  SnapshotView,
} from './types'

/**
 * 论文工作台的接口（S17d）。编辑、编译、批注、历史和 nes modeling 是同一套，两个站读写的是同一篇论文；
 * 成员、分享链接、加入链接（M7b）和兑换码（M7c）只有这边有界面。
 *
 * **单独一个文件**，只被懒加载的论文块引用，理由同 modeling.ts。上传和下载另在 files.ts：那几条不能走 `request()`
 */

const paperPath = (paperId: string) => `/v1/papers/${encodeURIComponent(paperId)}`

const post = (body?: unknown): RequestInit => ({
  method: 'POST',
  body: body === undefined ? undefined : JSON.stringify(body),
})

/** 建论文时从哪个预设建：不给是基础骨架；false 是一个文件都没有的空论文，导入 Overleaf 项目时用 */
export interface CreateOptions {
  template?: false | PaperPreset
}

export const paperApi = {
  // ---- 论文 ----

  /**
   * 自己能打开的全部论文（M7b 的 `?all=1`）：我的、成员的、分享给我的、老师能审的，每篇带上我的身份。
   * 不带参数的那份只有挂队伍的论文，是给旧站的
   */
  papers: () => request<{ papers: PaperView[]; limits: PaperLimits }>('/v1/papers?all=1'),

  /** 免费论文：每人同时一篇，已经有了回 409 */
  createFreePaper: (title: string, options: CreateOptions = {}) =>
    request<{ id: string }>('/v1/papers', post({ free: true, title, ...options })),

  /** 用兑换码开一篇全权限论文。同一个人点两下，第二下回第一下建的那篇（200） */
  redeemCode: (code: string, title: string, options: CreateOptions = {}) =>
    request<{ id: string }>('/v1/paper-codes/redeem', post({ code, title, ...options })),

  paper: (paperId: string) => request<PaperDetail>(paperPath(paperId)),

  updatePaper: (paperId: string, patch: { title?: string; engine?: PaperView['engine']; mainPath?: string }) =>
    request<void>(paperPath(paperId), { method: 'PATCH', body: JSON.stringify(patch) }),

  /** 要把标题原样再打一遍：删掉就没有了。只有主人能删 */
  deletePaper: (paperId: string, confirm: string) =>
    request<void>(paperPath(paperId), { method: 'DELETE', body: JSON.stringify({ confirm }) }),

  createPaperFile: (paperId: string, path: string) =>
    request<{ file: PaperFileView }>(`${paperPath(paperId)}/files`, post({ path })),

  renamePaperFile: (paperId: string, fileId: string, path: string) =>
    request<void>(`${paperPath(paperId)}/files/${encodeURIComponent(fileId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ path }),
    }),

  deletePaperFile: (paperId: string, fileId: string) =>
    request<void>(`${paperPath(paperId)}/files/${encodeURIComponent(fileId)}`, { method: 'DELETE' }),

  // ---- 编译 ----

  /** 编译状态：正在排队或正在编的那次，加上最近一次结束了的那次 */
  build: (paperId: string) => request<{ build: BuildView }>(`${paperPath(paperId)}/build`),

  /** 请求编译。同一篇已经有在等的，服务端会并进去：多点几次也只多编一次 */
  compile: (paperId: string, trigger: BuildTrigger = 'manual') =>
    request<{ build: BuildView }>(`${paperPath(paperId)}/build`, post({ trigger })),

  // ---- 批注 ----

  /** 整篇论文的批注，一次取齐 */
  comments: (paperId: string) => request<CommentListView>(`${paperPath(paperId)}/comments`),

  /** 写一条批注：成员和审阅的老师都能写，凭分享链接看的人不能 */
  addComment: (
    paperId: string,
    body: { fileId: string; anchorFrom: string; anchorTo: string; quote: string; body: string },
  ) => request<{ comment: CommentView }>(`${paperPath(paperId)}/comments`, post(body)),

  replyToComment: (paperId: string, commentId: string, body: string) =>
    request<{ reply: CommentReplyView }>(
      `${paperPath(paperId)}/comments/${encodeURIComponent(commentId)}/replies`,
      post({ body }),
    ),

  resolveComment: (paperId: string, commentId: string, resolved: boolean) =>
    request<void>(`${paperPath(paperId)}/comments/${encodeURIComponent(commentId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ resolved }),
    }),

  /** gone 是「批的那一段被删光了」：服务端核不了这句话，只认能改这篇论文的人报上来的 */
  deleteComment: (paperId: string, commentId: string, gone = false) =>
    request<void>(`${paperPath(paperId)}/comments/${encodeURIComponent(commentId)}`, {
      method: 'DELETE',
      body: JSON.stringify({ gone }),
    }),

  // ---- 历史 ----

  snapshots: (paperId: string) => request<SnapshotListView>(`${paperPath(paperId)}/snapshots`),

  snapshot: (paperId: string, snapshotId: string) =>
    request<SnapshotDetailView>(`${paperPath(paperId)}/snapshots/${encodeURIComponent(snapshotId)}`),

  /** 现在的论文：文件清单和内容哈希。服务端先让协同把挂起的编辑存进库 */
  paperState: (paperId: string) => request<PaperStateView>(`${paperPath(paperId)}/current`),

  /** 存一个命名版本。和最新的命名版本一模一样时回 409 */
  saveVersion: (paperId: string, name: string) =>
    request<{ snapshot: SnapshotView }>(`${paperPath(paperId)}/snapshots`, post({ name })),

  /** 改名；给自动保存起名字，它就变成命名版本、一直留着 */
  renameVersion: (paperId: string, snapshotId: string, name: string) =>
    request<{ snapshot: SnapshotView }>(`${paperPath(paperId)}/snapshots/${encodeURIComponent(snapshotId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    }),

  deleteVersion: (paperId: string, snapshotId: string) =>
    request<void>(`${paperPath(paperId)}/snapshots/${encodeURIComponent(snapshotId)}`, { method: 'DELETE' }),

  /** 不给 path 是整篇恢复，给了是只恢复这一个文件 */
  restoreVersion: (paperId: string, snapshotId: string, path: string | null = null) =>
    request<{ restored: RestoreSummary }>(
      `${paperPath(paperId)}/snapshots/${encodeURIComponent(snapshotId)}/restore`,
      post(path ? { path } : {}),
    ),

  // ---- 成员与链接（M7b，只管不挂队伍的论文）----

  /** 能挑来当成员的人：一起写过论文、在过同一支队的人 */
  contacts: () => request<{ contacts: ContactView[] }>('/v1/contacts'),

  /** 这篇论文有谁；链接只给主人。凭分享链接看的人取不到（403） */
  members: (paperId: string) => request<PaperMembersView>(`${paperPath(paperId)}/members`),

  addMember: (paperId: string, userId: string, role: 'editor' | 'viewer') =>
    request<{ userId: string; role: 'editor' | 'viewer' }>(`${paperPath(paperId)}/members`, post({ userId, role })),

  setMemberRole: (paperId: string, userId: string, role: 'editor' | 'viewer') =>
    request<void>(`${paperPath(paperId)}/members/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),

  /** 主人移出别人；传自己的 id 是退出 */
  removeMember: (paperId: string, userId: string) =>
    request<void>(`${paperPath(paperId)}/members/${encodeURIComponent(userId)}`, { method: 'DELETE' }),

  /** 打开或重置分享链接（只读）。重置之后凭旧链接打开过的人当场就看不了了 */
  openShareLink: (paperId: string) => request<{ token: string }>(`${paperPath(paperId)}/share`, post()),

  closeShareLink: (paperId: string) => request<void>(`${paperPath(paperId)}/share`, { method: 'DELETE' }),

  /** 凭分享链接打开：服务端记下「这个人凭这一条看过」，回论文 id */
  resolveShare: (token: string) => request<{ paperId: string }>(`/v1/shares/${encodeURIComponent(token)}`),

  openJoinLink: (paperId: string, role: 'editor' | 'viewer') =>
    request<{ token: string; role: 'editor' | 'viewer' }>(`${paperPath(paperId)}/join`, post({ role })),

  closeJoinLink: (paperId: string) => request<void>(`${paperPath(paperId)}/join`, { method: 'DELETE' }),

  /** 点开即加入。已经在里面的人原样放行；人满了 409 */
  join: (token: string) => request<{ paperId: string }>(`/v1/joins/${encodeURIComponent(token)}`, post()),

  // ---- 兑换码（M7c，老师和管理员）----

  /** 我发过的码；老师另给本月配额。管理员带 all 看所有人发的 */
  paperCodes: (all = false) => request<PaperCodesView>(`/v1/paper-codes${all ? '?all=1' : ''}`),

  /** 老师不给 purpose（固定 AxiomMathModeling）；管理员要给，一次最多 50 个 */
  issuePaperCodes: (body: { purpose?: string; count?: number }) =>
    request<{ codes: PaperCodeView[]; quota: PaperCodesView['quota'] }>('/v1/paper-codes', post(body)),

  /** 只撤没人兑的；撤过的再撤一次不报错 */
  revokePaperCode: (code: string) => request<void>(`/v1/paper-codes/${encodeURIComponent(code)}/revoke`, post()),
}
