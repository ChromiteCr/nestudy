import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Mono } from '@/components/ui/mono'
import { CloudMark } from '@/components/ui/cloud-mark'
import { ConfirmButton } from '@/components/ui/confirm-button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { api, ApiError, NetworkError, QUOTA_RULE, type BoardUser } from '@/lib/api'
import { cn } from '@/lib/utils'
import { toIsoDate } from '@/lib/db/dates'

/**
 * 名单。**老师专用。**
 *
 * S16b 之前这一页叫「看板」，那时候没有别的东西叫看板。现在「看板」是学生自己那块，
 * 两个同名的东西在同一个产品里各指一物，谁都会点错——这一页做的事本来就是名单。
 *
 * S17a 起这是**合并后的名单**：nes modeling 老师看板上账号那几列（停用、额度倍数、用量）并了进来，
 * 再加上 M7 的在校与否、年级、班级、暂停、免费通道开通。作业那几列不在这里，
 * 在 modeling 空间的「老师」页签（S17c）。
 *
 * ## 这里看得到什么、看不到什么
 *
 * 看得到的是**账号**：邮箱、真实姓名、在校与否、年级班级、用了多少额度——学生在设置里看得到同样这几样，
 * 旁边挂着一朵云。看不到的是**个人记录**：事项、反思、画板、档案、对话从来没有上传过，
 * **老师想知道学生在学什么，得去问学生，不能来这里看。**
 *
 * ## 为什么不显示合计
 *
 * 这台 relay 同时服务学栖和 modeling，而 `usage` 表里没有分应用的列。
 * 一个「今天全站共 N 次调用」的大字会被读成学栖的数字，实际是两边之和——
 * 那种数字比不给更糟。逐行的数也有同样的性质，所以表下面写明了它算的是什么。
 */

type Filter = 'all' | 'in_school' | 'out_of_school' | 'unset' | 'modeling' | 'suspended'

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'in_school', label: '在校' },
  { key: 'out_of_school', label: '不在校' },
  { key: 'unset', label: '还没选' },
  // M7a：在不在 modeling 空间里。额度按它分 0.5 / 0.1，老师据此能看出谁的倍数是怎么来的
  { key: 'modeling', label: 'modeling 里' },
  { key: 'suspended', label: '已暂停' },
]

function matches(u: BoardUser, filter: Filter, q: string): boolean {
  if (filter === 'in_school' && u.schoolStatus !== 'in_school') return false
  if (filter === 'out_of_school' && u.schoolStatus !== 'out_of_school') return false
  // 老服务器没有这一列：读成 undefined，不算「还没选」
  if (filter === 'unset' && u.schoolStatus !== null) return false
  if (filter === 'modeling' && u.inModeling !== true) return false
  if (filter === 'suspended' && !u.suspended) return false
  if (!q) return true
  const hay = [u.name, u.email, u.className, u.grade].filter(Boolean).join(' ').toLowerCase()
  return hay.includes(q.toLowerCase())
}

export function RosterPanel() {
  const [state, setState] = useState<
    { kind: 'loading' } | { kind: 'ready'; day: string; users: BoardUser[] } | { kind: 'error'; message: string }
  >({ kind: 'loading' })
  /** 现在有效的学校码。取不到（老服务器、网断）就不显示那一栏，名单照常 */
  const [codes, setCodes] = useState<{ code: string; label: string | null }[] | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')

  const load = async () => {
    setState((s) => (s.kind === 'ready' ? s : { kind: 'loading' }))
    void api
      .currentSchoolCodes()
      .then((r) => setCodes(r.codes))
      .catch(() => setCodes(null))
    try {
      const data = await api.roster()
      // 按邮箱排，**不按今日用量排**。按用量降序就是一张排行榜，
      // 而名单是名单；老师要找某个人时，稳定的字母序比「谁今天用得多」好使
      const users = [...data.students].sort((a, b) => a.email.localeCompare(b.email))
      setState({ kind: 'ready', day: data.day, users })
    } catch (error) {
      // 连不上和被拒绝是两件事，一个该重试一个不该——照 api 客户端那对异常分开说
      if (error instanceof ApiError) {
        setState({ kind: 'error', message: error.status === 403 ? '这个账号不是老师，看不了名单。' : error.message })
      } else if (error instanceof NetworkError) {
        setState({ kind: 'error', message: '连不上服务器。' })
      } else {
        setState({ kind: 'error', message: '没能取到名单。' })
      }
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const rows = useMemo(
    () => (state.kind === 'ready' ? state.users.filter((u) => matches(u, filter, q.trim())) : []),
    [state, filter, q],
  )

  const setBlocked = async (u: BoardUser, blocked: boolean) => {
    try {
      await api.setBlocked(u.email, blocked)
      toast.success(blocked ? '已停用' : '已启用')
      void load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '没改成')
    }
  }

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      {codes && <SchoolCodeBanner codes={codes} />}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium">名单与今日用量</span>
          {state.kind === 'ready' && <Mono className="text-muted-foreground">今天 {state.day}</Mono>}
        </div>
        <Button variant="outline" size="sm" className="h-7" onClick={() => void load()}>
          刷新
        </Button>
      </div>

      {state.kind === 'ready' && state.users.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.filter((f) => f.key !== 'modeling' || state.users.some((u) => u.inModeling !== undefined)).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={cn(
                'rounded-full border px-2.5 py-0.5 text-xs transition-colors',
                filter === f.key ? 'border-foreground/60 bg-accent' : 'text-muted-foreground hover:bg-accent/50',
              )}
            >
              {f.label}
            </button>
          ))}
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="按姓名、邮箱、班级找"
            className="ml-auto h-7 w-48 rounded-md border bg-background px-2 text-xs"
          />
        </div>
      )}

      {state.kind === 'loading' && <p className="text-sm text-muted-foreground">正在取名单…</p>}
      {state.kind === 'error' && <p className="text-sm text-destructive">{state.message}</p>}

      {state.kind === 'ready' && state.users.length === 0 && (
        <p className="text-sm text-muted-foreground">名单上还没有人。</p>
      )}
      {state.kind === 'ready' && state.users.length > 0 && rows.length === 0 && (
        <p className="text-sm text-muted-foreground">没有对得上的人。</p>
      )}

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[46rem] text-sm">
            <thead>
              <tr className="border-b bg-muted/40">
                <Th>账号</Th>
                <Th>在校</Th>
                <Th className="text-right">今日调用</Th>
                <Th className="text-right">今日 token</Th>
                <Th className="text-right">本周 token</Th>
                <Th className="text-right">最后活跃</Th>
                <Th className="w-0" />
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id} className="border-b last:border-b-0">
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      {/* 名字是学生自己填的，没填就只显示邮箱——不从邮箱前缀猜一个出来 */}
                      {u.name && (
                        <span className={cn('font-medium', u.blocked && 'line-through opacity-60')}>{u.name}</span>
                      )}
                      <Mono className="text-muted-foreground">{u.email}</Mono>
                      {u.role === 'teacher' && <Mono className="text-muted-foreground">老师</Mono>}
                      {u.blocked && <Mono className="text-destructive">已停用</Mono>}
                      {/* 暂停老师解不开，但得看得见：不然他会以为是这个学生自己不来了 */}
                      {u.suspended && <Mono className="text-destructive">已暂停</Mono>}
                    </div>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <SchoolCell user={u} />
                  </td>
                  {/*
                    今天没动静的显示成**灰色的 0，不是空白**：空白会被读成
                    「没这个数」，而 0 是一个确凿的结论——他今天一次也没问过。
                  */}
                  <td className="px-3 py-2 text-right">
                    <Mono className={cn(u.callsToday === 0 && 'text-muted-foreground')}>{u.callsToday}</Mono>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Mono className={cn(u.tokensToday === 0 && 'text-muted-foreground')}>
                      {compact(u.tokensToday)}
                    </Mono>
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    <Mono className={cn(!u.tokensThisWeek && 'text-muted-foreground')}>
                      {compact(u.tokensThisWeek ?? 0)}
                    </Mono>
                    <MultiplierCell user={u} onChanged={() => void load()} />
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    <Mono className={cn(u.lastSeenAt ? 'text-muted-foreground' : 'text-destructive')}>
                      {u.lastSeenAt ? day(u.lastSeenAt) : '没登录过'}
                    </Mono>
                  </td>
                  <td className="px-2 py-1 text-right">
                    {u.blocked ? (
                      <Button size="sm" variant="ghost" onClick={() => void setBlocked(u, false)}>
                        启用
                      </Button>
                    ) : (
                      <ConfirmButton confirmLabel="停用后登录不了" onConfirm={() => void setBlocked(u, true)}>
                        停用
                      </ConfirmButton>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/*
        这不是免责声明，是这张表的读法。缺了它，两个 0 会被读成「这人今天没学习」，
        而他可能整天都在自己写东西、一次也没问过 AI；
        更要紧的是这台服务器同时服务两个站，数字是合在一起的。
      */}
      <div className="space-y-1.5 border-t pt-4 text-sm text-muted-foreground">
        <p>
          <strong className="font-medium text-foreground">这几列数的是「问过 AI 多少」，不是「学了多少」。</strong>
          一整天自己写、一次没问，这里就是 0。
        </p>
        <p>
          这台服务器同时服务学栖和 nes modeling，用量表里不分站，
          <strong className="font-medium text-foreground">所以上面的数是两边合在一起的</strong>。
          日界按服务器的 UTC+8 算，和额度归零同一个口径。
        </p>
        <p>
          「停用」是你管的：停用了就登录不了。「暂停」是姓名检查或管理员定的，这里解不开，去找管理员。
        </p>
        <CloudMark>
          名单上只有账号：邮箱、姓名、在校与否、年级班级、用量。事项、反思、画板、档案、对话从来没有上传过，这里也看不到。
        </CloudMark>
      </div>
    </div>
  )
}

/** 名单顶上那一条：老师要念给学生的学校码。选「在校」的时候要输 */
function SchoolCodeBanner({ codes }: { codes: { code: string; label: string | null }[] }) {
  return (
    <div className="rounded-lg border px-4 py-3 text-sm">
      {codes.length === 0 ? (
        <p className="text-muted-foreground">还没有有效的学校码。学生选「在校」时要输它，找管理员建一个。</p>
      ) : (
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-muted-foreground">学校码</span>
          {codes.map((c) => (
            <span key={c.code} className="flex items-baseline gap-1.5">
              <Mono className="text-base font-medium tracking-wider">{c.code}</Mono>
              {c.label && <span className="text-xs text-muted-foreground">{c.label}</span>}
            </span>
          ))}
          <span className="basis-full text-xs text-muted-foreground">
            念给学生：选「在校」时输这个码，不分大小写。码换了，已经在校的人不用重输。
          </span>
        </div>
      )}
    </div>
  )
}

function SchoolCell({ user: u }: { user: BoardUser }) {
  if (u.role === 'teacher') return <Mono className="text-muted-foreground">—</Mono>
  if (u.schoolStatus === 'in_school') {
    const detail = [u.grade, u.className].filter(Boolean).join(' · ')
    return (
      <span>
        {detail || <Mono className="text-muted-foreground">在校 · 年级没填</Mono>}
      </span>
    )
  }
  if (u.schoolStatus === 'out_of_school') {
    return (
      <span className="flex items-baseline gap-1.5">
        不在校
        {/* 开没开免费通道要写出来：不然他「用得少」会被读成不来学 */}
        <Mono className="text-muted-foreground">{u.aiGranted ? '已开通' : '没开通'}</Mono>
      </span>
    )
  }
  if (u.schoolStatus === null) return <Mono className="text-muted-foreground">还没选</Mono>
  // 老服务器没有这一列：只有班级
  return u.className ? <span>{u.className}</span> : <Mono className="text-muted-foreground">—</Mono>
}

/** 预设只给到 10：真要开到 100 的是调试模型，一年一次，不值得在每天看的界面上留一键放大一百倍的入口 */
const PRESETS = [0, 0.1, 0.5, 1, 2, 5, 10]

/**
 * 额度倍数（取自 nes modeling 的老师看板）。倍数一定要写出来：
 * 一个 0.1 倍的账号「用得少」是设定，不写出来，那一行的数就会被读成「这人没在学」。
 *
 * M7a 起倍数按规则算（modeling 空间里 0.5、其余 0.1）：按规则的淡着显示，满屏都是它；
 * 手改过的标「手改」，菜单里多一项「恢复按规则」。老服务器不给 `quotaOverride`，照旧以 1 为默认
 */
function MultiplierCell({ user, onChanged }: { user: BoardUser; onChanged: () => void }) {
  const [custom, setCustom] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // 老服务器没有这一项：那时候还没有「规则」，倍数默认 1
  const knowsRule = user.quotaOverride !== undefined
  const handSet = knowsRule ? user.quotaOverride !== null : user.multiplier !== 1

  /** null = 恢复按规则 */
  const save = async (value: number | null) => {
    if (value !== null && (!Number.isFinite(value) || value < 0 || value > 100)) {
      toast.error('倍数要在 0 到 100 之间')
      return
    }
    setBusy(true)
    try {
      await api.setMultiplier(user.email, value)
      setCustom(null)
      toast.success(value === null ? '已恢复按规则' : `倍数手改为 ×${value}`)
      onChanged()
    } catch (error) {
      // 服务端那句话比「改失败」有用得多：它会说清是超了 100 还是名单里没这个人
      toast.error(error instanceof ApiError ? error.message : '改失败')
    } finally {
      setBusy(false)
    }
  }

  if (custom !== null) {
    return (
      <input
        ref={inputRef}
        autoFocus
        type="number"
        min={0}
        max={100}
        step="0.1"
        disabled={busy}
        value={custom}
        onChange={(e) => setCustom(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void save(Number(custom))
          // Esc 撤销而不是保存：手滑敲错了要有一条退路
          if (e.key === 'Escape') setCustom(null)
        }}
        onBlur={() => setCustom(null)}
        className="ml-1 w-16 rounded border bg-background px-1 py-0.5 text-right font-mono text-xs"
      />
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={busy}>
        <button
          type="button"
          title={handSet ? '手改过的额度倍数，点击修改' : '按规则的额度倍数，点击手改'}
          className={cn(
            'ml-1 rounded px-1 font-mono text-xs whitespace-nowrap',
            handSet ? 'text-muted-foreground' : 'text-muted-foreground/40 hover:text-muted-foreground',
          )}
        >
          {busy ? '…' : `×${user.multiplier}`}
          {!busy && knowsRule && handSet && <span className="ml-1 font-sans">手改</span>}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-28">
        {PRESETS.map((value) => (
          <DropdownMenuItem
            key={value}
            className={cn('font-mono', value === user.multiplier && 'bg-accent')}
            onSelect={() => void save(value)}
          >
            ×{value}
            {value === 0 && <span className="ml-2 font-sans whitespace-nowrap text-muted-foreground">停用额度</span>}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        {knowsRule && handSet && (
          <DropdownMenuItem onSelect={() => void save(null)}>
            恢复按规则
            <span className="ml-2 font-mono whitespace-nowrap text-muted-foreground">
              ×{user.inModeling ? QUOTA_RULE.modeling : QUOTA_RULE.other}
            </span>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={(e) => {
            // 不让菜单的关闭动画抢走焦点，否则 autoFocus 落不进输入框
            e.preventDefault()
            setCustom(String(user.multiplier))
            setTimeout(() => inputRef.current?.select(), 0)
          }}
        >
          自定义…
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Th({ children, className }: { children?: React.ReactNode; className?: string }) {
  return (
    <th className={cn('px-3 py-2 text-left font-medium whitespace-nowrap text-muted-foreground', className)}>
      <Mono>{children}</Mono>
    </th>
  )
}

/** 大数收成 12.3k / 1.2M，表格里对齐好读；小于 1000 原样给 */
function compact(n: number): string {
  if (n < 1000) return String(n)
  if (n < 1_000_000) return `${(n / 1000).toFixed(1)}k`
  return `${(n / 1_000_000).toFixed(1)}M`
}

/** 本地日历日。原来用 `toISOString`（UTC），北京时间早上八点前活跃的人会被记成前一天 */
function day(at: number): string {
  return toIsoDate(new Date(at))
}
