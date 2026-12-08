import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Crown, Loader2, Plus, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConfirmButton } from '@/components/ui/confirm-button'
import { Mono } from '@/components/ui/mono'
import { ApiError, type BoardUser, type TeamView } from '@/lib/api'
import { modelingApi } from '@/lib/api/modeling'
import { useAccountStore } from '@/stores/accountStore'

/**
 * 队伍管理（S17c，从 nes modeling 老师看板搬来）。老师专用，接口只认老师。
 *
 * **队伍是论文权限的源头**：学生只看得到、改得到自己所在队伍的论文。老师默认只读所有队伍的论文，
 * 把自己加进某支队后才能改。把一个人移出队伍，他手里的可写连接最迟 60 秒后被收回。
 *
 * 加队员的候选只列 modeling 空间里、还没有队的学生：合并之后名单上是两个站的全部账号，
 * 把一个只用学栖做计划的人列进来只会让老师选错。真要加别人，照样能手输邮箱
 */
export function TeamsPanel({ roster }: { roster: BoardUser[] }) {
  const me = useAccountStore((s) => s.me)
  const [teams, setTeams] = useState<TeamView[] | null>(null)
  const [newName, setNewName] = useState('')
  const [adding, setAdding] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      setTeams((await modelingApi.teams()).teams)
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : '队伍读不出来')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const run = async (action: () => Promise<unknown>, done?: string) => {
    setBusy(true)
    try {
      await action()
      if (done) toast.success(done)
      await load()
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : '没成功')
    } finally {
      setBusy(false)
    }
  }

  const studentIds = new Set(roster.filter((r) => r.role === 'student').map((r) => r.id))
  // 每位同学只能在一支队（服务器会拒），已经有队的不再列进候选
  const placed = new Set(teams?.flatMap((t) => t.members.map((m) => m.userId)) ?? [])
  // 老服务器不给 inModeling：那时候名单上只有旧站的人，全列
  const candidates = roster.filter((r) => r.role === 'student' && r.inModeling !== false && !placed.has(r.id))

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="font-medium">队伍</h2>
        <Mono className="text-muted-foreground">队员能改本队的论文；老师默认只读，加进队里才能改</Mono>
        {busy && <Loader2 className="size-3.5 animate-spin text-muted-foreground" />}
      </div>

      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const name = newName.trim()
          if (!name) return
          void run(async () => {
            await modelingApi.createTeam(name)
            setNewName('')
          }, '已建队')
        }}
      >
        <input
          value={newName}
          maxLength={40}
          placeholder="新队伍名"
          onChange={(e) => setNewName(e.target.value)}
          className="h-8 w-48 rounded-md border bg-background px-2 text-sm"
        />
        <Button size="sm" variant="outline" className="gap-1.5" disabled={busy || !newName.trim()}>
          <Plus className="size-3.5" />
          建队
        </Button>
      </form>

      {teams === null && <Mono className="text-muted-foreground">正在读取队伍…</Mono>}
      {teams && teams.length === 0 && <Mono className="text-muted-foreground">还没有队伍</Mono>}

      <div className="grid gap-2 md:grid-cols-2">
        {teams?.map((team) => {
          const inTeam = new Set(team.members.map((m) => m.userId))
          const draft = adding[team.id] ?? ''
          const mine = !!me && inTeam.has(me.id)
          return (
            <div key={team.id} className="flex flex-col gap-2 rounded-lg border bg-card p-3">
              <div className="flex items-center gap-2">
                <span className="font-medium">{team.name}</span>
                <Mono className="text-muted-foreground">{team.members.length} 人</Mono>
                <div className="flex-1" />
                {me && (
                  <Button
                    size="sm"
                    variant={mine ? 'ghost' : 'outline'}
                    className="h-7"
                    disabled={busy}
                    onClick={() =>
                      void (mine
                        ? run(() => modelingApi.removeTeamMember(team.id, me.id), '已退出')
                        : run(() => modelingApi.addTeamMember(team.id, me.email), '已加入'))
                    }
                  >
                    {mine ? '我退出' : '我加入'}
                  </Button>
                )}
                <ConfirmButton
                  confirmLabel="确定删队？"
                  disabled={busy}
                  className="h-7 px-2"
                  onConfirm={() => void run(() => modelingApi.deleteTeam(team.id), '已删除')}
                >
                  <Trash2 className="size-3.5" aria-label="删除队伍" />
                </ConfirmButton>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {team.members.map((m) => (
                  <span key={m.userId} className="flex items-center gap-1 rounded border bg-muted/40 px-2 py-0.5 text-xs">
                    {team.captainId === m.userId && <Crown className="size-3 text-amber-600" aria-label="队长" />}
                    {m.name ?? m.email}
                    {m.className && <span className="text-muted-foreground">{m.className}</span>}
                    {/* 队长只能是本队学生 */}
                    {team.captainId !== m.userId && studentIds.has(m.userId) && (
                      <button
                        type="button"
                        title="设为队长"
                        className="press text-muted-foreground hover:text-foreground"
                        disabled={busy}
                        onClick={() => void run(() => modelingApi.setTeamCaptain(team.id, m.userId), '已设为队长')}
                      >
                        <Crown className="size-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      title="移出"
                      className="press text-muted-foreground hover:text-destructive"
                      disabled={busy}
                      onClick={() => void run(() => modelingApi.removeTeamMember(team.id, m.userId), '已移出')}
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
              </div>

              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  const email = draft.trim()
                  if (!email) return
                  void run(async () => {
                    await modelingApi.addTeamMember(team.id, email)
                    setAdding((a) => ({ ...a, [team.id]: '' }))
                  }, '已加进队里')
                }}
              >
                <input
                  list={`team-candidates-${team.id}`}
                  value={draft}
                  placeholder="加队员（邮箱）"
                  onChange={(e) => setAdding((a) => ({ ...a, [team.id]: e.target.value }))}
                  className="h-7 min-w-0 flex-1 rounded-md border bg-background px-2 text-xs"
                />
                <datalist id={`team-candidates-${team.id}`}>
                  {candidates.map((c) => (
                    <option key={c.id} value={c.email}>
                      {[c.name, c.className].filter(Boolean).join(' · ')}
                    </option>
                  ))}
                </datalist>
                <Button size="sm" variant="ghost" disabled={busy || !draft.trim()}>
                  添加
                </Button>
              </form>
            </div>
          )
        })}
      </div>
    </section>
  )
}
