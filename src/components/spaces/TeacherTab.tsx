import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, Check, Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Markdown } from '@/components/ui/math-markdown'
import { Mono } from '@/components/ui/mono'
import {
  api,
  ApiError,
  MODELING_SPACE,
  NetworkError,
  type BoardUser,
  type MeView,
  type SpacePolicy,
  type SubmissionView,
} from '@/lib/api'
import { modelingApi } from '@/lib/api/modeling'
import { listCourses } from '@/lib/content'
import { submissionColumns, type MatrixColumn } from '@/lib/content/matrix'
import { cn } from '@/lib/utils'
import { serverNow, useScheduleStore } from '@/stores/scheduleStore'
import { SpaceRequests } from './SpaceRequests'
import { SubmissionFiles } from './SubmissionFiles'
import { TeamsPanel } from './TeamsPanel'

/**
 * modeling 空间的「老师」页签（S17c，从 nes modeling 的老师看板搬来作业与队伍那两块；
 * 账号那几列——停用、额度倍数、用量——在 S17a 并进了设置里的「名单」）。
 *
 * **它只显示服务器真的知道的事**：谁交了哪一节。学生的复习进度、自检、对话从来没有上传过，
 * 这里也不会有——编一个看起来像进度的数出来，比空着更坏，因为老师会照着它做判断。
 * 唯一读得到正文的是**学生自己按下提交**的作业，一个人每节课最多一份。
 *
 * 名单、作业、队伍的接口只认老师；报名申请老师和管理员都能批。所以一个不是老师的管理员
 * 在这里只看得到报名申请那一块
 */
export function TeacherTab({ me, policy }: { me: MeView; policy: SpacePolicy | undefined }) {
  const teacher = me.role === 'teacher'
  const [rosterRound, setRosterRound] = useState(0)
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-5 py-6">
      <SpaceRequests spaceId={MODELING_SPACE} policy={policy} onAccepted={() => setRosterRound((n) => n + 1)} />
      {teacher ? (
        <TeacherBoard round={rosterRound} />
      ) : (
        <p className="text-sm text-muted-foreground">作业表和队伍要用老师账号才看得到；管理员能做的是批报名申请（加入方式是「在校申请」时）。</p>
      )}
    </div>
  )
}

/** `round` 一变就重拉名单：上面刚批进来一个人 */
function TeacherBoard({ round }: { round: number }) {
  const [roster, setRoster] = useState<BoardUser[] | null>(null)
  const [day, setDay] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState<{ student: BoardUser; column: MatrixColumn; submission: SubmissionView } | null>(null)
  const [opening, setOpening] = useState<string | null>(null)

  const load = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const data = await api.roster()
      setRoster(data.students)
      setDay(data.day)
    } catch (err) {
      if (err instanceof NetworkError) setError('连不上服务器')
      else if (err instanceof ApiError) setError(err.status === 403 ? '这个账号不是老师，看不了作业表。' : err.message)
      else setError('出错了')
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load, round])

  const openSubmission = async (student: BoardUser, column: MatrixColumn) => {
    const key = `${student.id}\u0000${column.lessonId}`
    setOpening(key)
    try {
      const data = await modelingApi.submissionOf(student.id, column.lessonId)
      setOpen({ student, column, submission: data.submission })
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : '打不开')
    } finally {
      setOpening(null)
    }
  }

  if (open) {
    const { student, column, submission } = open
    return (
      <section className="flex flex-col gap-4">
        <Button size="sm" variant="ghost" className="-ml-2 gap-1.5 self-start" onClick={() => setOpen(null)}>
          <ArrowLeft className="size-3.5" />
          回到作业表
        </Button>
        <header className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">{submission.title}</h2>
          <Mono className="text-muted-foreground">
            {student.name ?? student.email} · {column.label} · 交于 {stamp(submission.submittedAt)}
            {submission.updatedAt !== submission.submittedAt && ` · 最后改于 ${stamp(submission.updatedAt)}`}
          </Mono>
        </header>
        {submission.topicText && (
          <details className="rounded-lg border bg-muted/30 px-3 py-2 text-sm">
            <summary className="cursor-pointer text-muted-foreground">当时布置的题目</summary>
            <p className="mt-2 leading-relaxed whitespace-pre-wrap">{submission.topicText}</p>
          </details>
        )}
        <div className="rounded-xl border bg-card px-4 py-3">
          <Markdown>{submission.body}</Markdown>
        </div>
        <SubmissionFiles files={submission.files} lessonId={submission.lessonId} userId={student.id} />
      </section>
    )
  }

  return (
    <>
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="font-medium">作业</h2>
          {day && <Mono className="text-muted-foreground">今天 {day}</Mono>}
          <div className="flex-1" />
          <Button size="sm" variant="outline" className="gap-1.5" disabled={busy} onClick={() => void load()}>
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
            刷新
          </Button>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {roster === null && !error && <Mono className="text-muted-foreground">正在读取…</Mono>}
        {roster && <SubmissionMatrix roster={roster} opening={opening} onOpen={(s, c) => void openSubmission(s, c)} />}
      </section>

      {roster && <TeamsPanel roster={roster} />}
    </>
  )
}

/**
 * 学生 × 课次。一格是一份作业：交了是一个勾，点开读正文；没交是一个点；还没开放的空着。
 * 正文不跟着表走：一个交了五节的人，五份正文加起来能有一百万字符
 */
function SubmissionMatrix({
  roster,
  opening,
  onOpen,
}: {
  roster: BoardUser[]
  opening: string | null
  onOpen: (student: BoardUser, column: MatrixColumn) => void
}) {
  const overrides = useScheduleStore((s) => s.overrides)
  const [q, setQ] = useState('')

  // 名单上是两个站的全部账号：只列 modeling 里的学生，和不在里面却交过作业的（比如退出了空间的）
  const students = useMemo(
    () =>
      roster
        .filter((u) => u.role === 'student' && (u.inModeling !== false || (u.submissions?.length ?? 0) > 0))
        .sort(
          (a, b) =>
            (a.className ?? '￿').localeCompare(b.className ?? '￿', 'zh') ||
            (a.name ?? a.email).localeCompare(b.name ?? b.email, 'zh'),
        ),
    [roster],
  )

  const columns = useMemo(
    () =>
      submissionColumns(
        listCourses(),
        overrides,
        serverNow(),
        students.flatMap((s) => (s.submissions ?? []).map((sub) => sub.lessonId)),
      ),
    [overrides, students],
  )
  const dueCount = columns.filter((c) => c.due).length

  const needle = q.trim().toLowerCase()
  const shown = needle
    ? students.filter((s) => [s.name, s.email, s.className].filter(Boolean).join(' ').toLowerCase().includes(needle))
    : students

  if (students.length === 0) {
    return <p className="text-sm text-muted-foreground">modeling 空间里还没有学生。</p>
  }

  return (
    <div className="flex flex-col gap-3">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="按姓名、邮箱、班级找"
        className="h-7 w-56 rounded-md border bg-background px-2 text-xs"
      />
      {columns.length === 0 ? (
        <p className="text-sm text-muted-foreground">还没有对学生开放、布置了作业的课，也还没有人交过。</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="border-collapse text-sm">
            <thead>
              <tr className="border-b bg-muted/40">
                <th className="sticky left-0 z-10 bg-muted px-3 py-2 text-left font-medium whitespace-nowrap text-muted-foreground">
                  <Mono>学生</Mono>
                </th>
                {/* 交了几节放在名字旁边：窄屏上课次那几列要横着滚，这个数不能跟着滚出去 */}
                <th className="px-2 py-2 text-right font-medium whitespace-nowrap text-muted-foreground">
                  <Mono>交了 / 应交</Mono>
                </th>
                {columns.map((c) => (
                  <th
                    key={c.lessonId}
                    title={c.due ? c.label : `${c.label}${c.known ? '（还没对学生开放）' : ''}`}
                    className={cn('min-w-9 px-1 py-2 text-center font-normal', c.due ? 'text-foreground' : 'text-muted-foreground/60')}
                  >
                    <Mono>{c.short}</Mono>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => {
                const subs = new Map((s.submissions ?? []).map((sub) => [sub.lessonId, sub]))
                const done = columns.filter((c) => c.due && subs.has(c.lessonId)).length
                return (
                  <tr key={s.id} className="border-b last:border-b-0">
                    <td className="sticky left-0 z-10 bg-background px-3 py-1.5 whitespace-nowrap">
                      <span className={cn('font-medium', s.blocked && 'line-through opacity-60')}>{s.name ?? s.email}</span>
                      {s.className && <Mono className="ml-2 text-muted-foreground">{s.className}</Mono>}
                    </td>
                    <td className="px-2 py-1.5 text-right whitespace-nowrap">
                      <Mono className={cn(done < dueCount ? 'text-foreground' : 'text-muted-foreground')}>
                        {done} / {dueCount}
                      </Mono>
                    </td>
                    {columns.map((c) => {
                      const sub = subs.get(c.lessonId)
                      const key = `${s.id}\u0000${c.lessonId}`
                      return (
                        <td key={c.lessonId} className="px-1 py-1 text-center">
                          {sub ? (
                            <button
                              type="button"
                              title={`${c.label}\n交于 ${stamp(sub.submittedAt)}${sub.updatedAt !== sub.submittedAt ? `，改于 ${stamp(sub.updatedAt)}` : ''}${sub.files > 0 ? `，${sub.files} 个附件` : ''}`}
                              disabled={opening !== null}
                              onClick={() => onOpen(s, c)}
                              className="press inline-flex size-7 items-center justify-center rounded-md hover:bg-accent"
                            >
                              {opening === key ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                              )}
                            </button>
                          ) : c.due ? (
                            <span className="text-muted-foreground/50" title={`${c.label}：没交`}>
                              ·
                            </span>
                          ) : null}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {/* 这一段是这张表的读法，不是免责声明 */}
      <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
        表头是课次，鼠标停上去看课名；灰色的列还没对学生开放，或者已经不在课程里了。「应交」只数已经开放、布置了作业的课。
        只有学生按下提交的作业会到这里，旧站工作台里交的也在；复习进度和自检都在学生自己的浏览器里，这里看不到。
      </p>
    </div>
  )
}

function stamp(at: number): string {
  const d = new Date(at)
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
