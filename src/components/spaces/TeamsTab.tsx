import { useEffect, useMemo, useState } from 'react'
import { Crown, LogOut, RefreshCw, UserPlus, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { CloudMark } from '@/components/ui/cloud-mark'
import { ConfirmButton } from '@/components/ui/confirm-button'
import { Mono } from '@/components/ui/mono'
import { TextArea, TextField } from '@/components/ui/text-field'
import type {
  CardContest,
  CardRole,
  TeammateCard,
  TeammateStudent,
  TeammateTeam,
  TeamRequestView,
  TeammatesView as View,
} from '@/lib/api'
import { CARD_CONTEST_LABEL, CARD_ROLE_LABEL, modelingApi } from '@/lib/api/modeling'
import { cn } from '@/lib/utils'
import { useTeammateStore } from '@/stores/teammateStore'

const ROLES = Object.keys(CARD_ROLE_LABEL) as CardRole[]
const CONTESTS = Object.keys(CARD_CONTEST_LABEL) as CardContest[]

/**
 * 组队页签（S17c，从 nes modeling 的「找队友」搬来）：上半是「我的队伍」，下半是名片墙。
 *
 * 入队要两边点头：学生申请由队长同意，队长邀请由本人同意。按钮按身份出现——
 * 没队的学生看到「申请加入」，队长看到「邀请入队」，其余人只能看。
 * 规则都在服务器，这里只决定把哪个按钮摆出来；摆错了服务器也会拒，并把那句话弹出来。
 *
 * 旧站和这里是同一份记录：在哪边组的队，两边都看得到
 */
export function TeamsTab({ onOpenTeacher }: { onOpenTeacher: (() => void) | null }) {
  const view = useTeammateStore((s) => s.view)
  const loading = useTeammateStore((s) => s.loading)
  const load = useTeammateStore((s) => s.load)

  useEffect(() => {
    void load()
  }, [load])

  if (!view) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col items-start gap-2 px-5 py-6 text-sm text-muted-foreground">
        {loading ? (
          <p>正在读取组队信息…</p>
        ) : (
          <>
            <p>没有读到组队信息。</p>
            <Button size="sm" variant="outline" onClick={() => void load()}>
              再试一次
            </Button>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-5 py-6">
      <div className="flex items-center justify-between gap-2">
        <CloudMark>队伍和名片存在服务器上，旧版 modeling 和这里是同一份。</CloudMark>
        <Button size="sm" variant="ghost" className="shrink-0 gap-1.5" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
          刷新
        </Button>
      </div>
      <MySection view={view} onOpenTeacher={onOpenTeacher} />
      <WallSection view={view} />
    </div>
  )
}

// ---- 我的队伍 ----

function MySection({ view, onOpenTeacher }: { view: View; onOpenTeacher: (() => void) | null }) {
  const { me } = view
  if (me.role === 'teacher') {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4 text-sm">
        <p className="min-w-0 flex-1 text-muted-foreground">
          建队、加人、移人、设队长在「老师」页签里。下面的名片墙可以看。
        </p>
        {onOpenTeacher && (
          <Button size="sm" variant="outline" onClick={onOpenTeacher}>
            去老师页签
          </Button>
        )}
      </div>
    )
  }
  return me.team ? <TeamPanel view={view} team={me.team} /> : <TeamlessPanel view={view} />
}

function TeamlessPanel({ view }: { view: View }) {
  const act = useTeammateStore((s) => s.act)
  const [name, setName] = useState('')
  const invites = view.me.incoming
  const applies = view.me.outgoing

  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-semibold">我的队伍</h2>
      <p className="text-sm text-muted-foreground">
        还没有队伍。可以自己发起组队、当队长，也可以在下面的名片墙申请加入正在招人的队伍。每人只能在一支队里。
      </p>

      {invites.length > 0 && (
        <RequestList
          title="收到的邀请"
          items={invites}
          describe={(r) => `「${r.teamName}」邀请你入队`}
          actions={(r) => (
            <>
              <Button size="sm" onClick={() => void act(() => modelingApi.answerTeamRequest(r.id, 'accept'), '已加入队伍')}>
                同意
              </Button>
              <Button size="sm" variant="outline" onClick={() => void act(() => modelingApi.answerTeamRequest(r.id, 'decline'))}>
                拒绝
              </Button>
            </>
          )}
        />
      )}

      {applies.length > 0 && (
        <RequestList
          title="我发出的申请"
          items={applies}
          describe={(r) => `申请加入「${r.teamName}」，等队长处理`}
          actions={(r) => (
            <Button size="sm" variant="outline" onClick={() => void act(() => modelingApi.answerTeamRequest(r.id, 'cancel'), '已撤回')}>
              撤回
            </Button>
          )}
        />
      )}

      <form
        className="flex flex-wrap items-end gap-2 rounded-xl border bg-card p-4"
        onSubmit={(e) => {
          e.preventDefault()
          const trimmed = name.trim()
          if (!trimmed) return
          void act(() => modelingApi.foundTeam(trimmed), '已发起组队，你是队长').then((ok) => ok && setName(''))
        }}
      >
        <TextField label="队名" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} wrapClassName="min-w-48 flex-1" />
        <Button type="submit" disabled={!name.trim()} className="gap-1.5">
          <Users className="size-4" />
          发起组队
        </Button>
      </form>

      <CardEditor card={view.me.card} />
    </section>
  )
}

function TeamPanel({ view, team }: { view: View; team: TeammateTeam }) {
  const act = useTeammateStore((s) => s.act)
  const { isCaptain, incoming, outgoing } = view.me
  const [note, setNote] = useState(team.recruitNote ?? '')
  useEffect(() => setNote(team.recruitNote ?? ''), [team.recruitNote])

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">我的队伍：{team.name}</h2>
        <Mono className="text-muted-foreground">
          {team.studentCount} / {view.limits.maxStudents} 名同学
        </Mono>
      </div>

      <ul className="flex flex-col divide-y rounded-xl border bg-card">
        {team.members.map((m) => (
          <li key={m.userId} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
            <span className="font-medium">{m.name ?? '没填姓名'}</span>
            {m.className && <Mono className="text-muted-foreground">{m.className}</Mono>}
            {m.isCaptain && (
              <Badge variant="outline" className="gap-1">
                <Crown className="size-3" />
                队长
              </Badge>
            )}
            {m.role === 'teacher' && <Badge variant="outline">老师</Badge>}
            <div className="flex-1" />
            {m.roles.map((r) => (
              <Badge key={r} variant="secondary">
                {CARD_ROLE_LABEL[r]}
              </Badge>
            ))}
          </li>
        ))}
      </ul>

      {isCaptain && (
        <div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={team.recruiting}
              onCheckedChange={(on) => void act(() => modelingApi.updateRecruiting({ recruiting: on === true }))}
            />
            正在招人（勾上之后本队出现在名片墙上）
          </label>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              void act(() => modelingApi.updateRecruiting({ note: note.trim() || null }), '已保存')
            }}
          >
            <TextField
              label="还需要什么样的队友"
              value={note}
              maxLength={80}
              onChange={(e) => setNote(e.target.value)}
              wrapClassName="min-w-48 flex-1"
            />
            <Button type="submit" variant="outline">
              保存
            </Button>
          </form>
        </div>
      )}

      {isCaptain && incoming.length > 0 && (
        <RequestList
          title="收到的申请"
          items={incoming}
          describe={(r) => `${r.name ?? '一位同学'}${r.className ? `（${r.className}）` : ''}申请加入`}
          actions={(r) => (
            <>
              <Button size="sm" onClick={() => void act(() => modelingApi.answerTeamRequest(r.id, 'accept'), '已同意入队')}>
                同意
              </Button>
              <Button size="sm" variant="outline" onClick={() => void act(() => modelingApi.answerTeamRequest(r.id, 'decline'))}>
                拒绝
              </Button>
            </>
          )}
        />
      )}

      {isCaptain && outgoing.length > 0 && (
        <RequestList
          title="已发出的邀请"
          items={outgoing}
          describe={(r) => `已邀请 ${r.name ?? '一位同学'}，等对方回复`}
          actions={(r) => (
            <Button size="sm" variant="outline" onClick={() => void act(() => modelingApi.answerTeamRequest(r.id, 'cancel'), '已撤回')}>
              撤回
            </Button>
          )}
        />
      )}

      <div className="flex flex-wrap items-center gap-2">
        <ConfirmButton
          className="gap-1.5 text-destructive hover:text-destructive"
          confirmLabel={`确定退出「${team.name}」？`}
          onConfirm={() => void act(() => modelingApi.leaveTeam(), '已退出队伍')}
        >
          <LogOut className="size-4" />
          退出队伍
        </ConfirmButton>
        <span className="text-xs text-muted-foreground">
          {isCaptain && '退出后队长交给最早入队的同学。'}退出后就改不了本队的论文了。
        </span>
      </div>
    </section>
  )
}

function RequestList({
  title,
  items,
  describe,
  actions,
}: {
  title: string
  items: TeamRequestView[]
  describe: (r: TeamRequestView) => string
  actions: (r: TeamRequestView) => React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">{title}</h3>
      <ul className="flex flex-col divide-y rounded-xl border bg-card">
        {items.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
            <span className="min-w-0 flex-1">{describe(r)}</span>
            {actions(r)}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** 我的名片。只在还没有队伍时编辑：进了队，名片就从墙上撤下，擅长的角色仍显示在队员列表里 */
function CardEditor({ card }: { card: TeammateCard | null }) {
  const act = useTeammateStore((s) => s.act)
  const [roles, setRoles] = useState<CardRole[]>(card?.roles ?? [])
  const [contests, setContests] = useState<CardContest[]>(card?.contests ?? [])
  const [pitch, setPitch] = useState(card?.pitch ?? '')
  const [contact, setContact] = useState(card?.contact ?? '')
  const [looking, setLooking] = useState(card?.looking ?? true)

  const toggleRole = (r: CardRole) =>
    setRoles((cur) => (cur.includes(r) ? cur.filter((x) => x !== r) : cur.length >= 2 ? cur : [...cur, r]))
  const toggleContest = (c: CardContest) =>
    setContests((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]))

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border bg-card p-4"
      onSubmit={(e) => {
        e.preventDefault()
        void act(
          () => modelingApi.saveTeammateCard({ roles, contests, pitch: pitch.trim(), contact: contact.trim() || null, looking }),
          card ? '名片已更新' : '名片已发布',
        )
      }}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-medium">我的名片</h3>
        <Mono className="text-muted-foreground">{card ? (card.looking ? '在墙上' : '没挂出去') : '还没发布'}</Mono>
      </div>
      {/* 照实说谁看得到：接口只认登录，不认是不是训练营的人（用户 2026-12-08 定，改入口时再收紧） */}
      <p className="text-sm text-muted-foreground">名片会和你的姓名、班级一起挂在名片墙上，登录了的人都看得到。</p>

      <ChipGroup
        label="擅长（最多两项）"
        options={ROLES.map((r) => ({ key: r, label: CARD_ROLE_LABEL[r] }))}
        selected={roles}
        onToggle={(k) => toggleRole(k as CardRole)}
      />
      <ChipGroup
        label="想参加的比赛"
        options={CONTESTS.map((c) => ({ key: c, label: CARD_CONTEST_LABEL[c] }))}
        selected={contests}
        onToggle={(k) => toggleContest(k as CardContest)}
      />
      <TextArea label="自我介绍" value={pitch} maxLength={120} rows={2} onChange={(e) => setPitch(e.target.value)} />
      <TextField
        label="联系方式（选填）"
        value={contact}
        maxLength={60}
        onChange={(e) => setContact(e.target.value)}
        hint="例如微信号，登录了的人都看得到。不填也行，同学可以凭姓名和班级找到你。"
      />
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={looking} onCheckedChange={(on) => setLooking(on === true)} />
        挂在名片墙上
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={roles.length === 0}>
          {card ? '保存名片' : '发布名片'}
        </Button>
        {card && (
          <Button type="button" variant="ghost" onClick={() => void act(() => modelingApi.dropTeammateCard(), '名片已删除')}>
            删除名片
          </Button>
        )}
      </div>
    </form>
  )
}

function ChipGroup({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string
  options: { key: string; label: string }[]
  selected: string[]
  onToggle: (key: string) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = selected.includes(o.key)
          return (
            <button
              key={o.key}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(o.key)}
              className={cn(
                'press rounded-full border px-3 py-1 text-sm',
                on ? 'border-primary bg-primary text-primary-foreground' : 'bg-background hover:bg-accent/50',
              )}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ---- 名片墙 ----

function WallSection({ view }: { view: View }) {
  const [role, setRole] = useState<CardRole | null>(null)
  const [contest, setContest] = useState<CardContest | null>(null)

  const students = useMemo(
    () => view.students.filter((s) => (!role || s.roles.includes(role)) && (!contest || s.contests.includes(contest))),
    [view.students, role, contest],
  )
  const teams = view.teams

  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-semibold">名片墙</h2>
      <div className="flex flex-wrap items-center gap-1.5">
        <FilterChip on={!role} onClick={() => setRole(null)}>
          全部角色
        </FilterChip>
        {ROLES.map((r) => (
          <FilterChip key={r} on={role === r} onClick={() => setRole(role === r ? null : r)}>
            {CARD_ROLE_LABEL[r]}
          </FilterChip>
        ))}
        <span className="mx-1 h-4 w-px bg-border" />
        <FilterChip on={!contest} onClick={() => setContest(null)}>
          全部比赛
        </FilterChip>
        {CONTESTS.map((c) => (
          <FilterChip key={c} on={contest === c} onClick={() => setContest(contest === c ? null : c)}>
            {CARD_CONTEST_LABEL[c]}
          </FilterChip>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">在找队伍的同学（{students.length}）</h3>
          {students.length === 0 ? (
            <Empty>没有对得上的同学。</Empty>
          ) : (
            students.map((s) => <StudentCard key={s.userId} student={s} view={view} />)
          )}
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">在招人的队伍（{teams.length}）</h3>
          {teams.length === 0 ? <Empty>还没有在招人的队伍。</Empty> : teams.map((t) => <TeamCard key={t.id} team={t} view={view} />)}
        </div>
      </div>
    </section>
  )
}

function StudentCard({ student, view }: { student: TeammateStudent; view: View }) {
  const act = useTeammateStore((s) => s.act)
  const { me } = view
  const canInvite = me.isCaptain && !!me.team && me.team.studentCount < view.limits.maxStudents
  const invited = me.outgoing.some((r) => r.kind === 'invite' && r.userId === student.userId)
  const applied = me.incoming.some((r) => r.kind === 'apply' && r.userId === student.userId)

  return (
    <article className="flex flex-col gap-2 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-medium">{student.name ?? '没填姓名'}</span>
        {student.className && <Mono className="text-muted-foreground">{student.className}</Mono>}
      </div>
      <Tags roles={student.roles} contests={student.contests} />
      {student.pitch && <p className="text-sm">{student.pitch}</p>}
      {student.contact && <p className="text-sm text-muted-foreground">联系方式：{student.contact}</p>}
      {canInvite && (
        <div>
          {applied ? (
            <Mono className="text-muted-foreground">已申请加入你的队伍，在上面处理</Mono>
          ) : (
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              disabled={invited}
              onClick={() => void act(() => modelingApi.sendTeamRequest({ userId: student.userId }), '邀请已发出')}
            >
              <UserPlus className="size-4" />
              {invited ? '已邀请' : '邀请入队'}
            </Button>
          )}
        </div>
      )}
    </article>
  )
}

function TeamCard({ team, view }: { team: TeammateTeam; view: View }) {
  const act = useTeammateStore((s) => s.act)
  const { me } = view
  const canApply = me.role === 'student' && !me.team
  const applied = me.outgoing.some((r) => r.kind === 'apply' && r.teamId === team.id)
  const invited = me.incoming.some((r) => r.kind === 'invite' && r.teamId === team.id)
  const captain = team.members.find((m) => m.isCaptain)

  return (
    <article className="flex flex-col gap-2 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium">{team.name}</span>
        <Mono className="text-muted-foreground">
          {team.studentCount} / {view.limits.maxStudents} 名同学
        </Mono>
      </div>
      <p className="text-sm text-muted-foreground">
        {captain ? `队长：${captain.name ?? '没填姓名'}` : '还没有队长'}
        {' · '}
        队员：{team.members.map((m) => m.name ?? '没填姓名').join('、')}
      </p>
      {team.recruitNote && <p className="text-sm">需要：{team.recruitNote}</p>}
      {canApply && (
        <div>
          {invited ? (
            <Mono className="text-muted-foreground">这支队邀请了你，在上面同意</Mono>
          ) : (
            <Button
              size="sm"
              variant="outline"
              disabled={applied}
              onClick={() => void act(() => modelingApi.sendTeamRequest({ teamId: team.id }), '申请已发出')}
            >
              {applied ? '已申请' : '申请加入'}
            </Button>
          )}
        </div>
      )}
    </article>
  )
}

function Tags({ roles, contests }: { roles: CardRole[]; contests: CardContest[] }) {
  if (roles.length === 0 && contests.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {roles.map((r) => (
        <Badge key={r} variant="secondary">
          {CARD_ROLE_LABEL[r]}
        </Badge>
      ))}
      {contests.map((c) => (
        <Badge key={c} variant="outline">
          {CARD_CONTEST_LABEL[c]}
        </Badge>
      ))}
    </div>
  )
}

function FilterChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'press rounded-full border px-2.5 py-0.5 text-xs',
        on ? 'border-primary bg-primary text-primary-foreground' : 'bg-background hover:bg-accent/50',
      )}
    >
      {children}
    </button>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">{children}</p>
}
