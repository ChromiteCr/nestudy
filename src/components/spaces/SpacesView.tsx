import { useEffect } from 'react'
import { ChevronRight, Shapes } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SignInForm } from '@/components/settings/AccountPanel'
import type { SpaceView } from '@/lib/api'
import type { Route } from '@/lib/route'
import { cn } from '@/lib/utils'
import { useAccountStore } from '@/stores/accountStore'
import { useSpaceStore } from '@/stores/spaceStore'

type Navigate = (route: Route, options?: { replace?: boolean }) => void

/**
 * 学习空间（S17b）：一个空间是一块学习内容加上一群人。现在有 modeling（数学建模训练营）和
 * incubator（即将上线，内容另起一个子任务来做，这里只有壳）。
 *
 * 列表从服务器来：加入方式、开没开放都是管理员在管理页里改的，这里只照着画。
 * 介绍只给 modeling 写了一句：incubator 的内容还没定，不替它编一句
 */

const BLURB: Record<string, string> = {
  modeling: '数学建模训练营的课程、指南和教程。',
}

/** 这一版画得出页面的空间。别的空间开放了也先只列着 */
const HAS_PAGE = new Set(['modeling'])

const POLICY_LABEL: Record<SpaceView['policy'], string> = {
  school: '在校报名',
  anyone: '谁都能加入',
  school_apply: '在校申请',
  code: '凭邀请码',
}

/** 进得去的排前面：服务器按 id 排，「即将上线」的 incubator 会压在 modeling 上面 */
const STATUS_RANK: Record<SpaceView['status'], number> = { open: 0, coming_soon: 1, closed: 2 }

function statusOf(space: SpaceView): string {
  if (space.status === 'coming_soon') return '即将上线'
  if (space.status === 'closed') return '已关闭'
  if (space.member) return '已加入'
  if (space.pending) return '等老师批'
  return POLICY_LABEL[space.policy]
}

export function SpacesView({ navigate }: { navigate: Navigate }) {
  const me = useAccountStore((s) => s.me)
  const loading = useAccountStore((s) => s.loading)
  const offline = useAccountStore((s) => s.offline)
  const spaces = useSpaceStore((s) => s.spaces)
  const error = useSpaceStore((s) => s.error)
  const load = useSpaceStore((s) => s.load)
  const meId = me?.id ?? null

  useEffect(() => {
    if (meId) void load()
  }, [meId, load])

  const toModeling = () => navigate({ view: 'modeling', page: { kind: 'home' } })

  return (
    <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-2xl flex-col gap-4 px-5 py-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">学习空间</h1>
          <p className="text-muted-foreground">一个空间是一块学习内容加上一起学的一群人。</p>
        </header>

        {loading ? (
          <p className="text-sm text-muted-foreground">正在确认登录状态…</p>
        ) : !me ? (
          <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 text-sm">
            <p>
              {offline ? '连不上服务器，空间列表要联网才看得到。' : '登录之后能看到有哪些空间、报名加入。'}
              modeling 的指南和教程不用登录也能看。
            </p>
            <Button size="sm" variant="outline" className="gap-1.5 self-start" onClick={toModeling}>
              看 modeling 的指南和教程
              <ChevronRight className="size-3.5" />
            </Button>
            {!offline && <SignInForm />}
          </div>
        ) : error && !spaces ? (
          <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 text-sm">
            <p className="text-muted-foreground">读不到空间列表：{error}</p>
            <Button size="sm" variant="outline" className="self-start" onClick={() => void load()}>
              再试一次
            </Button>
          </div>
        ) : !spaces ? (
          <p className="text-sm text-muted-foreground">正在读取空间…</p>
        ) : (
          [...spaces].sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status]).map((space) => {
            const open = HAS_PAGE.has(space.id) && space.status !== 'coming_soon'
            const content = (
              <>
                <Shapes className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold">{space.name}</h2>
                    <Badge variant="outline" className={cn(!open && 'text-muted-foreground')}>
                      {statusOf(space)}
                    </Badge>
                  </div>
                  {BLURB[space.id] && <p className="mt-1 text-sm text-muted-foreground">{BLURB[space.id]}</p>}
                </div>
                {open && <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
              </>
            )
            return open ? (
              <button
                key={space.id}
                type="button"
                onClick={() => navigate({ view: 'modeling', page: { kind: 'home' } })}
                className="press flex items-start gap-3 rounded-xl border bg-card p-4 text-left hover:bg-accent/40"
              >
                {content}
              </button>
            ) : (
              <div key={space.id} className="flex items-start gap-3 rounded-xl border border-dashed p-4 opacity-70">
                {content}
              </div>
            )
          })
        )}
      </div>
    </main>
  )
}
