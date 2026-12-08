import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Copy, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CloudMark } from '@/components/ui/cloud-mark'
import { ConfirmButton } from '@/components/ui/confirm-button'
import { Mono } from '@/components/ui/mono'
import { TextField } from '@/components/ui/text-field'
import { ApiError, type PaperCodesView, type PaperCodeView } from '@/lib/api'
import { paperApi } from '@/lib/api/papers'
import { REVIEWABLE_PURPOSES } from '@/lib/paper/access'
import { cn } from '@/lib/utils'
import { useAccountStore } from '@/stores/accountStore'
import { useRouteStore } from '@/stores/routeStore'

/** 老师发的码用途固定是这个（M7c 的 TEACHER_CODE_PURPOSE）：老师能审阅这种用途的论文 */
const TEACHER_PURPOSE = 'AxiomMathModeling'
/** 和服务端一样：字母开头，只用字母、数字、下划线和连字符，最多 40 个字符 */
const PURPOSE = /^[A-Za-z][\w-]{0,39}$/
const MAX_BATCH = 50

/**
 * 兑换码（S17d，接 M7c）。**老师和管理员看得见。**
 *
 * 一码开一篇全权限论文：编译不受免费论文 5 秒的限制，最多 4 人（含主人），主人是兑码的人。
 * - 老师：用途固定 AxiomMathModeling，按北京时间的自然月数配额——1 月、10 月是竞赛季 5 个，其余月份 1 个；
 *   没人兑的码撤掉之后名额退回来，兑了的不退
 * - 管理员：用途随意，一次最多 50 个，不限次数；能看所有人发的码和兑码人的邮箱
 *
 * 码明文列在这里：老师要能回头看自己发过、还没人兑的码，抄给学生
 */
export function CodesPanel() {
  const admin = useAccountStore((s) => s.me?.admin === true)
  const teacher = useAccountStore((s) => s.me?.role === 'teacher')
  const navigate = useRouteStore((s) => s.navigate)
  const [view, setView] = useState<PaperCodesView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  const [busy, setBusy] = useState(false)
  const [purpose, setPurpose] = useState('')
  const [count, setCount] = useState('1')

  const load = useCallback(async () => {
    try {
      setView(await paperApi.paperCodes(admin && all))
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '兑换码读不出来')
    }
  }, [admin, all])

  useEffect(() => {
    void load()
  }, [load])

  const quota = view?.quota ?? null
  const n = Number(count)
  const countOk = Number.isInteger(n) && n >= 1 && n <= (quota ? Math.max(1, quota.left) : MAX_BATCH)
  const purposeOk = !admin || PURPOSE.test(purpose.trim())
  const canIssue = !busy && countOk && purposeOk && (!quota || quota.left > 0)

  const issue = async () => {
    if (!canIssue) return
    setBusy(true)
    try {
      const made = await paperApi.issuePaperCodes(admin ? { purpose: purpose.trim(), count: n } : { count: n })
      toast.success(made.codes.length === 1 ? `发了一个：${made.codes[0]!.code}` : `发了 ${made.codes.length} 个`)
      setCount('1')
      await load()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : '没发出来')
    } finally {
      setBusy(false)
    }
  }

  const revoke = async (code: string) => {
    setBusy(true)
    try {
      await paperApi.revokePaperCode(code)
      toast.success('已作废')
      await load()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : '没撤成')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">兑换码</span>
        <p className="text-sm text-muted-foreground">
          一码开一篇全权限论文：编译不受免费论文 5 秒的限制，最多 4 人一起写（含主人），主人是兑码的学生。码用一次就作废。
          学生在「论文」页选「用兑换码」，输入码就能建。
        </p>
        <CloudMark>码和兑码记录存在服务器上。</CloudMark>
      </div>

      <div className="flex flex-col gap-3 rounded-lg border px-4 py-3 text-sm">
        {admin ? (
          <p className="text-muted-foreground">管理员：用途随意，一次最多 {MAX_BATCH} 个，不限次数。</p>
        ) : quota ? (
          <p>
            这个月（<Mono>{quota.month}</Mono>）能发 {quota.limit} 个，已经发了 {quota.used} 个，
            <span className={cn(quota.left === 0 && 'text-destructive')}>还能发 {quota.left} 个</span>。
            <span className="text-muted-foreground">
              1 月、10 月是竞赛季，每月 5 个；其余月份 1 个。没人兑的码撤掉之后名额退回来。用途固定是 {TEACHER_PURPOSE}，
              兑出来的论文老师都能审阅。
            </span>
          </p>
        ) : null}
        <form
          className="flex flex-wrap items-start gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void issue()
          }}
        >
          {admin && (
            <TextField
              label="用途"
              size="sm"
              wrapClassName="w-52"
              className="font-mono"
              value={purpose}
              maxLength={40}
              hint="字母开头，只用字母、数字、下划线和连字符"
              onChange={(e) => setPurpose(e.target.value)}
            />
          )}
          <TextField
            label="几个"
            size="sm"
            wrapClassName="w-20"
            inputMode="numeric"
            value={count}
            onChange={(e) => setCount(e.target.value.replace(/\D/g, ''))}
          />
          <Button size="sm" className="h-8" disabled={!canIssue}>
            {busy && <LoaderCircle className="size-3.5 animate-spin" />}
            发码
          </Button>
        </form>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium">{admin && all ? '所有人发的码' : '我发的码'}</span>
        <div className="flex items-center gap-2">
          {admin && (
            <Button variant="outline" size="sm" className="h-7" onClick={() => setAll(!all)}>
              {all ? '只看我发的' : '看所有人发的'}
            </Button>
          )}
          <Button variant="outline" size="sm" className="h-7" onClick={() => void load()}>
            刷新
          </Button>
        </div>
      </div>

      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : !view ? (
        <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
      ) : view.codes.length === 0 ? (
        <p className="text-sm text-muted-foreground">还没有发过码。</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {view.codes.map((code) => (
            <CodeRow
              key={code.code}
              code={code}
              showIssuer={admin && all}
              busy={busy}
              onRevoke={() => void revoke(code.code)}
              // 兑出来的论文主人是学生：老师只打得开能审阅的用途，管理员不是成员就打不开，不画这个入口
              onOpenPaper={
                teacher && REVIEWABLE_PURPOSES.has(code.purpose)
                  ? (paperId) => navigate({ view: 'papers', paperId })
                  : null
              }
            />
          ))}
        </ul>
      )}
    </div>
  )
}

function CodeRow({
  code,
  showIssuer,
  busy,
  onRevoke,
  onOpenPaper,
}: {
  code: PaperCodeView
  showIssuer: boolean
  busy: boolean
  onRevoke: () => void
  onOpenPaper: ((paperId: string) => void) | null
}) {
  const person = (p: PaperCodeView['redeemedBy']) => (p ? (p.name ?? p.email ?? '没填名字的人') : '已删除的账号')
  const live = code.redeemedAt === null && code.revokedAt === null
  const copy = () =>
    navigator.clipboard
      .writeText(code.code)
      .then(() => toast.success('已复制'))
      .catch(() => toast.error('没复制成'))
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 text-sm">
      <button
        type="button"
        title="复制"
        onClick={copy}
        className={cn('flex items-center gap-1.5', !live && 'text-muted-foreground line-through decoration-1')}
      >
        <Mono className="text-base font-medium tracking-wider">{code.code}</Mono>
        {live && <Copy className="size-3.5 text-muted-foreground" />}
      </button>
      <Mono className="text-xs text-muted-foreground">{code.purpose}</Mono>
      <span className="min-w-0 flex-1 text-xs text-muted-foreground">
        {code.redeemedAt !== null ? (
          <>
            {person(code.redeemedBy)} {day(code.redeemedAt)} 兑了
            {code.redeemedBy?.email && code.redeemedBy.name ? ` · ${code.redeemedBy.email}` : ''}
            {code.paperId && onOpenPaper && (
              <button
                type="button"
                className="ml-1.5 underline underline-offset-2 hover:text-foreground"
                onClick={() => onOpenPaper(code.paperId!)}
              >
                看论文
              </button>
            )}
          </>
        ) : code.revokedAt !== null ? (
          `${day(code.revokedAt)} 作废了`
        ) : (
          `${day(code.createdAt)} 发的，还没人兑`
        )}
        {showIssuer && ` · ${code.issuedAs === 'admin' ? '管理员' : '老师'} ${person(code.issuedBy)} 发的`}
      </span>
      {live && (
        <ConfirmButton confirmLabel="作废后学生兑不了" disabled={busy} onConfirm={onRevoke}>
          作废
        </ConfirmButton>
      )}
    </li>
  )
}

function day(at: number): string {
  const d = new Date(at)
  return `${d.getMonth() + 1}/${d.getDate()}`
}
