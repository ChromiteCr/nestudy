import type { PaperRole, PaperView } from '../api/types'

/**
 * 我在一篇论文里能做什么，和协同连接被收回之后怎么说给人听。
 *
 * 单独一个文件、只 import 类型：这样能在 Node 里直接测，不必把读 import.meta.env 的 API 客户端一起拉进来。
 */

// ---- 能做什么（S17d）----

/**
 * 界面上一切「这个按钮给不给」都从这里取，不在组件里各自判断 role。
 *
 * 规则和服务端 server/src/access.ts 的四档一一对应（看 < 审 < 改 < 管）：
 *
 * | 身份 | 看 | 审：编译、批注、历史、导出、日志、反查 | 改：打字、文件、设置、存版本、恢复、自动编译 | 管：删论文 |
 * |---|---|---|---|---|
 * | owner 主人 | ✓ | ✓ | ✓ | ✓ |
 * | editor 编辑 | ✓ | ✓ | ✓ | |
 * | viewer 只读成员、teacher 审阅的老师 | ✓ | ✓ | | |
 * | link 凭分享链接看的人 | ✓ | | | |
 *
 * 成员和链接另有两条：只管不挂队伍的论文（挂队伍的，成员就是队员，在「组队」里调）；
 * 免费论文只有主人一个人写，不能加人、不能发加入链接，但能发只读的分享链接。
 *
 * 服务端照样逐条把关，这里只决定「给不给按钮」：按钮给错了，最坏是点了被拒
 */
export interface PaperCapabilities {
  /** 打字、建删改名文件、上传、改标题引擎主文件 */
  edit: boolean
  /** 点「编译」、看编译日志、代码和 PDF 之间跳转 */
  compile: boolean
  /** 停手自动编译：服务端对 auto 另卡「能改」，只读的人自动编译只会被拒 */
  autoCompile: boolean
  /** 看批注、写批注、回复、标已解决 */
  comment: boolean
  /** 看历史和版本、比较、导出 zip */
  history: boolean
  /** 存命名版本、改名、删版本、恢复 */
  saveVersions: boolean
  /** 看成员名单 */
  seeMembers: boolean
  /** 加人、移出、改权限、加入链接 */
  manageMembers: boolean
  /** 开、关、重置只读的分享链接 */
  share: boolean
  /** 自己退出：不挂队伍的论文的编辑和只读成员 */
  leave: boolean
  /** 删整篇论文 */
  deletePaper: boolean
}

const RANK: Record<PaperRole, number> = { link: 1, viewer: 2, teacher: 2, editor: 3, owner: 4 }
const REVIEW = 2
const WRITE = 3
const MANAGE = 4

export function capabilitiesOf(paper: Pick<PaperView, 'role' | 'teamId' | 'tier'>): PaperCapabilities {
  const rank = RANK[paper.role] ?? 0
  const review = rank >= REVIEW
  const write = rank >= WRITE
  const owner = rank >= MANAGE
  const standalone = paper.teamId === null
  return {
    edit: write,
    compile: review,
    autoCompile: write,
    comment: review,
    history: review,
    saveVersions: write,
    seeMembers: review,
    manageMembers: owner && standalone && paper.tier !== 'free',
    share: owner && standalone,
    leave: standalone && (paper.role === 'editor' || paper.role === 'viewer'),
    deletePaper: owner,
  }
}

/** 界面上怎么称呼这个身份 */
/**
 * 老师能审阅的用途（和服务端 access.ts 的 REVIEWABLE_PURPOSES 一致）：旧队伍的论文、老师发的码兑出来的。
 * 界面只拿它决定「看论文」这种入口画不画，**能不能打开由服务器判**
 */
export const REVIEWABLE_PURPOSES: ReadonlySet<string> = new Set(['mathModeling', 'AxiomMathModeling'])

export const ROLE_LABEL: Record<PaperRole, string> = {
  owner: '主人',
  editor: '可编辑',
  viewer: '只读',
  teacher: '老师审阅',
  link: '凭链接查看',
}

// ---- 协同连接被收回 ----

/**
 * 服务端每 60 秒复查一次在线连接，发现某人已经没权限（被移出、链接被关掉或重置、账号停用、登录过期、论文或文件被删），
 * 或者权限从可写降成了只读，就用这个理由在协议里关掉那一个文档。**必须和 nes modeling 的
 * server/src/collab-server.ts 里的 REVOKED_REASON 一字不差**（那边的 access.test.ts 核对）。
 *
 * 这种关闭不断开 WebSocket，provider 也不重连：状态一直是「已连接」，之后打的字却一个也同步不出去，
 * 没有任何报错。编辑器只能靠这个理由认出它。服务端重启前也会先发一条协议内关闭，理由是
 * "Reset Connection"，那一种紧接着会断线重连，不能当成没权限。
 */
export const REVOKED_REASON = 'access revoked'

/** 编辑器被收回之后，重新拉一次论文详情的结果 */
export type AccessCheck =
  | { ok: true; fileExists: boolean; writable: boolean }
  | { ok: false; status: number | null }

/**
 * 协同那一侧只知道「被关了」，不知道为什么；论文详情接口知道。按它的结果决定提示什么、要不要关掉工作区。
 * 只有确实打不开了才关：文件被删、网络抖动都不该把人从整篇论文里踢出去。
 */
export function accessLossNotice(check: AccessCheck): { close: boolean; message: string } {
  if (!check.ok) {
    if (check.status === 404) return { close: true, message: '论文已被删除，或者你已经打不开它了' }
    if (check.status === 403) return { close: true, message: '账号已停用' }
    if (check.status === 401) return { close: false, message: '登录已过期，请刷新页面重新登录' }
    return { close: false, message: '连接已断开，请稍后刷新页面' }
  }
  if (!check.fileExists) return { close: false, message: '文件已被删除' }
  // 被降成只读（或者老师退出了队伍）：还能看，只是不能改了。工作区会按只读重新打开编辑器，不用关
  if (!check.writable) return { close: false, message: '你在这篇论文里改成了只读' }
  return { close: false, message: '连接已断开，请重新打开这个文件' }
}
