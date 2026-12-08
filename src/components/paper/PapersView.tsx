import { lazy, Suspense, useEffect, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LazyBoundary, PageLoading } from '@/components/layout/LazyBoundary'
import { SignInForm } from '@/components/settings/AccountPanel'
import { ApiError } from '@/lib/api'
import { paperApi } from '@/lib/api/papers'
import type { Route } from '@/lib/route'
import { useAccountStore } from '@/stores/accountStore'
import { usePaperStore } from '@/stores/paperStore'
import { PaperHome } from './PaperHome'

type Navigate = (route: Route, options?: { replace?: boolean }) => void
export type PaperRoute = Extract<Route, { view: 'papers' | 'share' | 'join' }>

/**
 * 论文工作台（S17d）：论文首页、打开的一篇、别人发来的链接落点。整块懒加载，不进首屏的包。
 *
 * 编辑器那一大块（CodeMirror、Yjs、协同、PDF 阅读器、历史）再单独拆出来，打开一篇论文时才要：
 * 首页先出来，编辑器在后台接着下（见 PaperHome）。
 *
 * 打开哪一篇由地址决定（/papers/:id）：刷新停在原地、链接发得出去。store 跟着地址走，不反过来
 */
const PaperWorkspace = lazy(() => import('./PaperWorkspace').then((m) => ({ default: m.PaperWorkspace })))

export function PapersView({ route, navigate }: { route: PaperRoute; navigate: Navigate }) {
  const me = useAccountStore((s) => s.me)
  const loading = useAccountStore((s) => s.loading)
  const offline = useAccountStore((s) => s.offline)
  const home = () => navigate({ view: 'papers', paperId: null })

  if (loading) return <Centered>正在确认登录状态…</Centered>
  if (!me) {
    return (
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-2xl flex-col gap-4 px-5 py-6">
          <h1 className="text-2xl font-semibold">论文</h1>
          <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 text-sm">
            <p>
              {offline
                ? '连不上服务器。论文存在服务器上，要联网才打得开。'
                : route.view === 'papers'
                  ? '论文存在服务器上，登录之后才能写、才能看别人分享的。'
                  : '登录之后就能打开别人发来的这个链接。'}
            </p>
            {!offline && <SignInForm />}
          </div>
        </div>
      </main>
    )
  }

  if (route.view === 'share' || route.view === 'join') {
    return <LinkLanding key={`${route.view}:${route.token}`} route={route} navigate={navigate} />
  }
  if (route.paperId) return <OpenPaper key={route.paperId} paperId={route.paperId} onLeave={home} />
  return <PaperHome navigate={navigate} />
}

/** 打开地址里的那一篇。换了一篇就是一个新的组件（外面按 id 给 key），上一篇的状态不带过来 */
function OpenPaper({ paperId, onLeave }: { paperId: string; onLeave: () => void }) {
  const open = usePaperStore((s) => s.open)
  const close = usePaperStore((s) => s.close)
  const opened = usePaperStore((s) => s.detail?.paper.id === paperId)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setError(null)
    open(paperId).catch((err: unknown) => {
      if (cancelled) return
      setError(
        err instanceof ApiError && err.status === 404
          ? '这篇论文打不开：可能已经删了，或者你没有权限（被移出了、分享链接被关掉了）。'
          : err instanceof ApiError
            ? err.message
            : '连不上服务器，等一会儿再试。',
      )
    })
    return () => {
      cancelled = true
      close()
    }
  }, [paperId, open, close])

  if (error) {
    return (
      <Centered>
        <p>{error}</p>
        <Button size="sm" variant="outline" onClick={onLeave}>
          回论文首页
        </Button>
      </Centered>
    )
  }
  if (!opened) return <Centered spinner>正在打开论文…</Centered>
  return (
    <LazyBoundary what="编辑器">
      <Suspense fallback={<PageLoading what="编辑器" />}>
        <PaperWorkspace onLeave={onLeave} />
      </Suspense>
    </LazyBoundary>
  )
}

/**
 * 别人发来的链接：/s/:token 只读查看、/j/:token 加入。登录之后才走到这里（外面先挡了登录和资料门）。
 * 问到论文 id 就换成那篇论文的地址，用 replace：「后退」不该再走回一个落点、再加入一次
 */
function LinkLanding({ route, navigate }: { route: Extract<Route, { view: 'share' | 'join' }>; navigate: Navigate }) {
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const resolve = route.view === 'share' ? paperApi.resolveShare(route.token) : paperApi.join(route.token)
    resolve
      .then(({ paperId }) => {
        if (!cancelled) navigate({ view: 'papers', paperId }, { replace: true })
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : '连不上服务器，等一会儿再试。')
      })
    return () => {
      cancelled = true
    }
  }, [route, navigate])

  if (error) {
    return (
      <Centered>
        <p>{error}</p>
        <Button size="sm" variant="outline" onClick={() => navigate({ view: 'papers', paperId: null }, { replace: true })}>
          回论文首页
        </Button>
      </Centered>
    )
  }
  return <Centered spinner>{route.view === 'share' ? '正在打开分享的论文…' : '正在加入论文…'}</Centered>
}

function Centered({ children, spinner = false }: { children: React.ReactNode; spinner?: boolean }) {
  return (
    <main className="flex min-w-0 flex-1 flex-col items-center justify-center gap-3 px-6 text-center text-sm text-muted-foreground">
      {spinner && <LoaderCircle className="size-4 animate-spin" />}
      {children}
    </main>
  )
}
