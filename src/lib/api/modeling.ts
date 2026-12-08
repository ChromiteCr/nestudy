import { request } from './index'
import type {
  CardContest,
  CardRole,
  PlaygroundResult,
  SpaceRequestView,
  SubmissionView,
  TeamView,
  TeammateCard,
  TeammatesView,
  VisibilityOverride,
} from './types'

/**
 * modeling 空间的接口（S17b、S17c）：课程开放时间、教程练习框、交作业、组队、报名申请。
 * 接口和 nes modeling 是同一套，两个站读写的是同一份记录。
 *
 * **单独一个文件**，只被懒加载的 modeling 空间引用：放进 `api` 的话，
 * 不进 modeling 的人也要在首屏为这几十个调用下载代码
 */
export const modelingApi = {
  // ---- 课程开放时间 ----

  /**
   * 老师改过的那些开放时间，加服务器的当前时刻。开放时间靠本机时钟判的话，
   * 系统时间设错的人会看到下一周的内容；前端拿 `now` 算一个偏移量，之后一律用「本机时间 + 偏移」
   */
  lessonVisibility: () => request<{ now: number; overrides: VisibilityOverride[] }>('/v1/lessons/visibility'),

  /** 老师用。`visibleAt` 为 null 是「立刻开放」 */
  setLessonVisibility: (lessonId: string, visibleAt: number | null) =>
    request<void>(`/v1/lessons/visibility/${encodeURIComponent(lessonId)}`, {
      method: 'PUT',
      body: JSON.stringify({ visibleAt }),
    }),

  /** 回到按课程表算。和设成 null 不同：那是「现在就放」，这是「别管了」 */
  clearLessonVisibility: (lessonId: string) =>
    request<void>(`/v1/lessons/visibility/${encodeURIComponent(lessonId)}`, { method: 'DELETE' }),

  // ---- 教程练习框：编一小段 LaTeX，要登录 ----

  compilePlayground: (job: { main: string; bib: string | null; engine?: 'xelatex' | 'pdflatex' }) =>
    request<PlaygroundResult>('/v1/playground/compile', {
      method: 'POST',
      body: JSON.stringify({ engine: job.engine ?? 'xelatex', main: job.main, bib: job.bib }),
    }),

  // ---- 交作业 ----

  /**
   * 交一节课的作业。**一个人每节课最多一份**，再交是覆盖——旧站工作台那条路写的也是这个键
   */
  submitLesson: (lessonId: string, input: { title: string; topicText: string; body: string }) =>
    request<{ submittedAt: number; updatedAt: number; replaced: boolean }>(
      `/v1/submission/${encodeURIComponent(lessonId)}`,
      { method: 'PUT', body: JSON.stringify(input) },
    ),

  /** 我这一节交了什么。没交过时是 null，不是报错 */
  myLessonSubmission: (lessonId: string) =>
    request<{ submission: SubmissionView | null }>(`/v1/submission/${encodeURIComponent(lessonId)}`),

  /** 老师读某个人某一节的正文 */
  submissionOf: (userId: string, lessonId: string) =>
    request<{ email: string; name: string | null; submission: SubmissionView }>(
      `/v1/submissions/${encodeURIComponent(userId)}/${encodeURIComponent(lessonId)}`,
    ),

  // ---- 队伍（老师管）----

  teams: () => request<{ teams: TeamView[] }>('/v1/teams'),

  createTeam: (name: string) =>
    request<{ id: string }>('/v1/teams', { method: 'POST', body: JSON.stringify({ name }) }),

  /** 队里还有论文时服务器会拒（M7b 起删队不再连带删论文）：要队长先删掉论文 */
  deleteTeam: (teamId: string) => request<void>(`/v1/teams/${encodeURIComponent(teamId)}`, { method: 'DELETE' }),

  addTeamMember: (teamId: string, email: string) =>
    request<void>(`/v1/teams/${encodeURIComponent(teamId)}/members`, {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  removeTeamMember: (teamId: string, userId: string) =>
    request<void>(`/v1/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    }),

  /** 必须是这支队的学生队员 */
  setTeamCaptain: (teamId: string, userId: string) =>
    request<void>(`/v1/teams/${encodeURIComponent(teamId)}/captain`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),

  // ---- 找队友（学生）----

  teammates: () => request<TeammatesView>('/v1/teammates'),

  saveTeammateCard: (card: Pick<TeammateCard, 'roles' | 'contests' | 'pitch' | 'contact' | 'looking'>) =>
    request<void>('/v1/teammates/card', { method: 'PUT', body: JSON.stringify(card) }),

  dropTeammateCard: () => request<void>('/v1/teammates/card', { method: 'DELETE' }),

  foundTeam: (name: string) =>
    request<{ id: string }>('/v1/teammates/teams', { method: 'POST', body: JSON.stringify({ name }) }),

  updateRecruiting: (patch: { recruiting?: boolean; note?: string | null }) =>
    request<void>('/v1/teammates/team', { method: 'PATCH', body: JSON.stringify(patch) }),

  /** 给 teamId 是申请入队，给 userId 是队长邀请 */
  sendTeamRequest: (target: { teamId: string } | { userId: string }) =>
    request<{ id: string }>('/v1/teammates/requests', { method: 'POST', body: JSON.stringify(target) }),

  answerTeamRequest: (id: string, action: 'accept' | 'decline' | 'cancel') =>
    request<void>(`/v1/teammates/requests/${encodeURIComponent(id)}/${action}`, { method: 'POST' }),

  leaveTeam: () => request<void>('/v1/teammates/leave', { method: 'POST' }),

  // ---- 报名申请（老师、管理员）----

  /** 「在校申请加入」的空间里，还没批的那些 */
  spaceRequests: (spaceId: string) =>
    request<{ requests: SpaceRequestView[] }>(`/v1/spaces/${encodeURIComponent(spaceId)}/requests`),

  decideSpaceRequest: (spaceId: string, requestId: string, action: 'accept' | 'decline') =>
    request<void>(`/v1/spaces/${encodeURIComponent(spaceId)}/requests/${encodeURIComponent(requestId)}`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
}

export const CARD_ROLE_LABEL: Record<CardRole, string> = {
  model: '模型',
  code: '代码',
  paper: '论文',
  literature: '文献',
}

export const CARD_CONTEST_LABEL: Record<CardContest, string> = { himcm: 'HiMCM', immc: 'IMMC' }
