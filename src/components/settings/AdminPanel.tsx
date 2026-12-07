import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Mono } from '@/components/ui/mono'
import { TextField } from '@/components/ui/text-field'
import { ConfirmButton } from '@/components/ui/confirm-button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  api,
  ApiError,
  NetworkError,
  type AdminSpace,
  type AdminUser,
  type EmailBlock,
  type NameReview,
  type SchoolCode,
  type SchoolStatus,
  type SpacePolicy,
  type SpaceStatus,
} from '@/lib/api'
import { cn } from '@/lib/utils'
import { toIsoDate } from '@/lib/db/dates'

/**
 * 管理（S17a）。**只有管理员看得见**——服务器只认 `ADMIN_EMAILS`，这里少画一页只是别去撩拨。
 *
 * 这几样权力老师都没有：姓名判定的最终解释权（审核、解除暂停）、学校码、
 * 一次性邮箱名单、给不在校的账号开通免费通道、学习空间的加入方式（S17b）。
 */
export function AdminPanel() {
  return (
    <div className="flex max-w-3xl flex-col gap-10">
      <NameReviews />
      <SchoolCodes />
      <Accounts />
      <Spaces />
      <EmailBlocks />
    </div>
  )
}

function messageOf(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof NetworkError) return '连不上服务器。'
  return fallback
}

function Section({ title, hint, actions, children }: {
  title: string
  hint?: React.ReactNode
  actions?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-medium">{title}</h2>
        {actions}
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {children}
    </section>
  )
}

/** 本地日历日。`toISOString` 是 UTC：北京时间早上八点前建的码会显示成前一天 */
const day = (at: number) => toIsoDate(new Date(at))

// ---- 姓名审核 ----

const VERDICT_LABEL = { reject: '驳回', doubt: '存疑' } as const
const STATUS_LABEL = { pending: '待处理', approved: '已通过', rejected: '已驳回', reset: '已重置' } as const

function NameReviews() {
  const [decided, setDecided] = useState(false)
  const [reviews, setReviews] = useState<NameReview[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = async (showDecided = decided) => {
    try {
      setReviews((await api.nameReviews(showDecided)).reviews)
      setError(null)
    } catch (e) {
      setError(messageOf(e, '没能取到审核队列。'))
    }
  }

  useEffect(() => {
    void load(decided)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 只在切换「待处理 / 已处理」时重取
  }, [decided])

  const decide = async (review: NameReview, action: 'approve' | 'reject' | 'reset') => {
    setBusy(review.id)
    try {
      await api.decideNameReview(review.id, action)
      toast.success(action === 'approve' ? '已通过' : action === 'reject' ? '已驳回，账号暂停' : '已重置，下次登录时重填姓名')
      await load()
    } catch (e) {
      toast.error(messageOf(e, '没处理成'))
    } finally {
      setBusy(null)
    }
  }

  const scan = async () => {
    setBusy('scan')
    try {
      const { queued } = await api.scanNames()
      toast.success(queued ? `排进了 ${queued} 条，没有暂停任何人` : '没有新的可疑名字')
      if (!decided) await load()
    } catch (e) {
      toast.error(messageOf(e, '扫描没成'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Section
      title="姓名审核"
      hint={
        <>
          判出「驳回」的当场暂停，「存疑」的照常用、只排在这里。
          <strong className="font-medium text-foreground">通过</strong>：名字照留，因名字被暂停的解除；
          <strong className="font-medium text-foreground">驳回</strong>：暂停；
          <strong className="font-medium text-foreground">重置</strong>：清掉名字、解除暂停，下次登录时重填——给打错字的真学生用。
        </>
      }
      actions={
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" className="h-7" onClick={() => setDecided((d) => !d)}>
            {decided ? '看待处理的' : '看已处理的'}
          </Button>
          <Button size="sm" variant="outline" className="h-7" disabled={busy === 'scan'} onClick={() => void scan()}>
            扫描已有账号
          </Button>
        </div>
      }
    >
      {error && <p className="text-sm text-destructive">{error}</p>}
      {reviews && reviews.length === 0 && (
        <p className="text-sm text-muted-foreground">{decided ? '还没有处理过的。' : '队列是空的。'}</p>
      )}
      {reviews && reviews.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {reviews.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-medium">{r.name}</span>
                  <Mono className={r.verdict === 'reject' ? 'text-destructive' : 'text-amber-600'}>
                    {VERDICT_LABEL[r.verdict]}
                  </Mono>
                  <span className="text-xs text-muted-foreground">{r.reason}</span>
                  {r.suspended && <Mono className="text-destructive">已暂停</Mono>}
                </div>
                <div className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
                  <Mono>{r.email}</Mono>
                  {[r.grade, r.className].filter(Boolean).join(' · ')}
                  {/* 判过之后他又改了名：那条说的仍是当时那个名字 */}
                  {r.currentName !== r.name && <span>现在叫「{r.currentName ?? '（已清空）'}」</span>}
                  <span>{r.source === 'scan' ? '扫描' : '自己填的'} · {day(r.createdAt)}</span>
                </div>
              </div>
              {r.status === 'pending' ? (
                <div className="flex gap-1">
                  <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => void decide(r, 'approve')}>
                    通过
                  </Button>
                  <ConfirmButton
                    confirmLabel="确定暂停这个账号"
                    disabled={busy === r.id}
                    onConfirm={() => void decide(r, 'reject')}
                  >
                    驳回
                  </ConfirmButton>
                  <Button size="sm" variant="ghost" disabled={busy === r.id} onClick={() => void decide(r, 'reset')}>
                    重置
                  </Button>
                </div>
              ) : (
                <Mono className="text-muted-foreground">
                  {STATUS_LABEL[r.status]}
                  {r.decidedAt && ` · ${day(r.decidedAt)}`}
                </Mono>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

// ---- 学校码 ----

function SchoolCodes() {
  const [codes, setCodes] = useState<SchoolCode[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [label, setLabel] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    try {
      setCodes((await api.schoolCodes()).codes)
      setError(null)
    } catch (e) {
      setError(messageOf(e, '没能取到学校码。'))
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const create = async () => {
    setBusy(true)
    try {
      const made = await api.createSchoolCode({
        ...(code.trim() ? { code: code.trim() } : {}),
        ...(label.trim() ? { label: label.trim() } : {}),
      })
      toast.success(`新学校码 ${made.code}`)
      setCode('')
      setLabel('')
      await load()
    } catch (e) {
      toast.error(messageOf(e, '没建成'))
    } finally {
      setBusy(false)
    }
  }

  const revoke = async (target: string) => {
    try {
      await api.revokeSchoolCode(target)
      toast.success('已作废')
      await load()
    } catch (e) {
      toast.error(messageOf(e, '没作废成'))
    }
  }

  return (
    <Section
      title="学校码"
      hint="学生选「在校」时要输。换码 = 建一个新的、再作废旧的；作废的码不复用，已经在校的人不用重输。老师在名单页顶上看得到有效的码。"
    >
      <div className="flex flex-wrap items-start gap-2">
        <TextField
          label="码（留空自动生成）"
          size="sm"
          wrapClassName="w-48"
          className="font-mono uppercase"
          value={code}
          maxLength={32}
          onChange={(e) => setCode(e.target.value)}
        />
        <TextField
          label="备注（比如哪一届）"
          size="sm"
          wrapClassName="w-48"
          value={label}
          maxLength={40}
          onChange={(e) => setLabel(e.target.value)}
        />
        <Button size="sm" className="h-9" disabled={busy} onClick={() => void create()}>
          新建
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {codes && codes.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {codes.map((c) => (
            <li key={c.code} className="flex items-center gap-3 px-3 py-2 text-sm">
              <Mono className={cn('font-medium tracking-wider', c.revokedAt && 'line-through opacity-50')}>
                {c.code}
              </Mono>
              <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                {c.label}
                {c.label && ' · '}
                {day(c.createdAt)} 建
                {c.revokedAt && ` · ${day(c.revokedAt)} 作废`}
              </span>
              {!c.revokedAt && (
                <ConfirmButton confirmLabel="作废后新人输不了" onConfirm={() => void revoke(c.code)}>
                  作废
                </ConfirmButton>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

// ---- 学习空间（S17b） ----

const POLICY_LABEL: Record<SpacePolicy, string> = {
  school: '在校直接加入',
  anyone: '所有人直接加入',
  school_apply: '在校申请加入',
  code: '凭邀请码加入',
}

const SPACE_STATUS_LABEL: Record<SpaceStatus, string> = {
  open: '开放',
  coming_soon: '即将上线',
  closed: '关闭',
}

function Spaces() {
  const [spaces, setSpaces] = useState<AdminSpace[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    try {
      setSpaces((await api.adminSpaces()).spaces)
      setError(null)
    } catch (e) {
      setError(messageOf(e, '没能取到空间。'))
    }
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <Section
      title="学习空间"
      hint="加入方式管学生；老师和管理员不受限。邀请码只在「凭邀请码」时有效，换成别的方式就清掉，以后切回来要重新设。人数里含老师。"
    >
      {error && <p className="text-sm text-destructive">{error}</p>}
      {spaces && (
        <ul className="divide-y rounded-lg border">
          {spaces.map((space) => (
            <SpaceRow
              key={`${space.id}:${space.policy}:${space.status}:${space.inviteCode ?? ''}`}
              space={space}
              onSaved={(next) => setSpaces((list) => list?.map((s) => (s.id === next.id ? next : s)) ?? null)}
            />
          ))}
        </ul>
      )}
    </Section>
  )
}

/** 一行一个空间。改完点「保存」才生效：加入方式和邀请码常常一起改，一项一存会在中间留下一个半截的状态 */
function SpaceRow({ space, onSaved }: { space: AdminSpace; onSaved: (next: AdminSpace) => void }) {
  const [policy, setPolicy] = useState(space.policy)
  const [status, setStatus] = useState(space.status)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const dirty = policy !== space.policy || status !== space.status || (policy === 'code' && code.trim() !== '')
  // 切到「凭邀请码」又没有现成的码：服务器会拒，这里先不让点
  const missingCode = policy === 'code' && !code.trim() && !(space.policy === 'code' && space.inviteCode)

  const save = async () => {
    setBusy(true)
    try {
      const next = await api.updateSpace(space.id, {
        policy,
        status,
        ...(policy === 'code' && code.trim() ? { inviteCode: code.trim() } : {}),
      })
      toast.success(`${space.name} 已更新`)
      onSaved(next)
    } catch (e) {
      toast.error(messageOf(e, '没改成'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 text-sm">
      <div className="min-w-0 flex-1">
        <span className="font-medium">{space.name}</span>
        <span className="ml-2 text-xs text-muted-foreground">
          {space.members} 人
          {space.policy === 'code' && space.inviteCode && (
            <>
              {' · 邀请码 '}
              <Mono className="tracking-wider">{space.inviteCode}</Mono>
            </>
          )}
        </span>
      </div>
      <Select value={policy} disabled={busy} onValueChange={(v) => setPolicy(v as SpacePolicy)}>
        <SelectTrigger size="sm" className="w-36 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(POLICY_LABEL) as SpacePolicy[]).map((p) => (
            <SelectItem key={p} value={p}>
              {POLICY_LABEL[p]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={status} disabled={busy} onValueChange={(v) => setStatus(v as SpaceStatus)}>
        <SelectTrigger size="sm" className="w-28 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(SPACE_STATUS_LABEL) as SpaceStatus[]).map((st) => (
            <SelectItem key={st} value={st}>
              {SPACE_STATUS_LABEL[st]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {policy === 'code' && (
        <TextField
          label={space.policy === 'code' && space.inviteCode ? '换一个码（可不填）' : '邀请码'}
          size="sm"
          wrapClassName="w-44"
          className="font-mono uppercase"
          value={code}
          maxLength={32}
          onChange={(e) => setCode(e.target.value)}
        />
      )}
      <Button size="sm" className="h-8" disabled={busy || !dirty || missingCode} onClick={() => void save()}>
        保存
      </Button>
    </li>
  )
}

// ---- 账号 ----

const SCHOOL_LABEL: Record<SchoolStatus, string> = { in_school: '在校', out_of_school: '不在校' }

function Accounts() {
  const [q, setQ] = useState('')
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const search = async () => {
    try {
      setUsers((await api.searchUsers(q.trim())).users)
    } catch (e) {
      toast.error(messageOf(e, '没搜成'))
    }
  }

  /** 改完用服务器回的那一行换掉旧的，不整页重搜 */
  const apply = async (id: string, run: () => Promise<AdminUser>, done: string) => {
    setBusy(id)
    try {
      const next = await run()
      setUsers((list) => list?.map((u) => (u.id === id ? next : u)) ?? null)
      toast.success(done)
    } catch (e) {
      toast.error(messageOf(e, '没改成'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Section
      title="账号"
      hint="给不在校的账号开通免费通道、改在校状态、手动暂停。改在校状态不要学校码；改成不在校会清掉年级和班级。"
    >
      <div className="flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void search()
          }}
          placeholder="邮箱或姓名，留空列出最新的 50 个"
          className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2 text-sm"
        />
        <Button size="sm" variant="outline" onClick={() => void search()}>
          搜
        </Button>
      </div>
      {users && users.length === 0 && <p className="text-sm text-muted-foreground">没有对得上的账号。</p>}
      {users && users.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {users.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-medium">{u.name ?? <span className="text-muted-foreground">没填名字</span>}</span>
                  {u.role === 'teacher' && <Mono className="text-muted-foreground">老师</Mono>}
                  {u.admin && <Mono className="text-muted-foreground">管理员</Mono>}
                  {u.suspended && (
                    <Mono className="text-destructive">已暂停{u.suspendedReason === 'name' ? '（姓名）' : ''}</Mono>
                  )}
                </div>
                <div className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
                  <Mono>{u.email}</Mono>
                  {[u.grade, u.className].filter(Boolean).join(' · ')}
                </div>
              </div>
              {u.role === 'student' && (
                <Select
                  value={u.schoolStatus ?? 'unset'}
                  disabled={busy === u.id}
                  onValueChange={(v) =>
                    void apply(u.id, () => api.setSchoolStatus(u.id, v as SchoolStatus), `改成${SCHOOL_LABEL[v as SchoolStatus]}`)
                  }
                >
                  <SelectTrigger className="h-8 w-24 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {u.schoolStatus === null && (
                      <SelectItem value="unset" disabled>
                        还没选
                      </SelectItem>
                    )}
                    <SelectItem value="in_school">在校</SelectItem>
                    <SelectItem value="out_of_school">不在校</SelectItem>
                  </SelectContent>
                </Select>
              )}
              {/* 开通只对不在校的有意义：在校的本来就能用，老师和管理员不受限 */}
              {u.role === 'student' && u.schoolStatus !== 'in_school' && (
                <Button
                  size="sm"
                  variant={u.aiGranted ? 'ghost' : 'outline'}
                  disabled={busy === u.id}
                  onClick={() =>
                    void apply(
                      u.id,
                      () => api.setAiGrant(u.id, !u.aiGranted),
                      u.aiGranted ? '收回了免费通道' : '开通了免费通道',
                    )
                  }
                >
                  {u.aiGranted ? '收回免费通道' : '开通免费通道'}
                </Button>
              )}
              {!u.admin &&
                (u.suspended ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy === u.id}
                    onClick={() => void apply(u.id, () => api.setSuspended(u.id, false), '已解除暂停')}
                  >
                    解除暂停
                  </Button>
                ) : (
                  <ConfirmButton
                    confirmLabel="确定暂停"
                    disabled={busy === u.id}
                    onConfirm={() => void apply(u.id, () => api.setSuspended(u.id, true), '已暂停')}
                  >
                    暂停
                  </ConfirmButton>
                ))}
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

// ---- 一次性邮箱 ----

function EmailBlocks() {
  const [blocks, setBlocks] = useState<EmailBlock[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [kind, setKind] = useState<EmailBlock['kind']>('domain')
  const [value, setValue] = useState('')
  const [note, setNote] = useState('')

  const load = async () => {
    try {
      setBlocks((await api.emailBlocks()).blocks)
      setError(null)
    } catch (e) {
      setError(messageOf(e, '没能取到名单。'))
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const add = async () => {
    try {
      await api.addEmailBlock(kind, value.trim(), note.trim() || undefined)
      setValue('')
      setNote('')
      await load()
    } catch (e) {
      toast.error(messageOf(e, '没加上'))
    }
  }

  const drop = async (block: EmailBlock) => {
    try {
      await api.dropEmailBlock(block.kind, block.value)
      await load()
    } catch (e) {
      toast.error(messageOf(e, '没删掉'))
    }
  }

  return (
    <Section
      title="一次性邮箱"
      hint="内置名单之外再补的。「域名」连它的子域一起拦；「收信服务器」拦的是 MX 主机名，很多一次性邮箱换的只是域名，收信的还是同一台机器。只拦新注册，已有账号不受影响。"
    >
      <div className="flex flex-wrap items-start gap-2">
        <Select value={kind} onValueChange={(v) => setKind(v as EmailBlock['kind'])}>
          <SelectTrigger className="h-9 w-28 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="domain">域名</SelectItem>
            <SelectItem value="mx">收信服务器</SelectItem>
          </SelectContent>
        </Select>
        <TextField
          label={kind === 'domain' ? '比如 tempmail.example' : '比如 mx.tempmail.example'}
          size="sm"
          wrapClassName="w-56"
          className="font-mono"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <TextField
          label="备注"
          size="sm"
          wrapClassName="w-40"
          value={note}
          maxLength={200}
          onChange={(e) => setNote(e.target.value)}
        />
        <Button size="sm" className="h-9" disabled={!value.trim()} onClick={() => void add()}>
          加上
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {blocks && blocks.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {blocks.map((b) => (
            <li key={`${b.kind}:${b.value}`} className="flex items-center gap-3 px-3 py-2 text-sm">
              <Mono className="w-20 shrink-0 text-muted-foreground">{b.kind === 'domain' ? '域名' : '收信服务器'}</Mono>
              <Mono className="min-w-0 flex-1 truncate">{b.value}</Mono>
              {b.note && <span className="truncate text-xs text-muted-foreground">{b.note}</span>}
              <Button size="sm" variant="ghost" onClick={() => void drop(b)}>
                删
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
