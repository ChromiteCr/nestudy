import { lazy, Suspense, useEffect } from 'react'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Sidebar } from '@/components/layout/Sidebar'
import { ChatView } from '@/components/chat/ChatView'
import { CanvasView } from '@/components/canvas/CanvasView'
import { SettingsView } from '@/components/settings/SettingsView'
import { useChatStore } from '@/stores/chatStore'
import { usePlanningStore } from '@/stores/planningStore'
import { useReminderStore } from '@/stores/reminderStore'
import { gateOf, useAccountStore } from '@/stores/accountStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { useSkillStore } from '@/stores/skillStore'
import { usePluginStore } from '@/stores/pluginStore'
import { useBoardStore } from '@/stores/boardStore'
import { SkillsView } from '@/components/skills/SkillsView'
import { PluginView } from '@/components/plugins/PluginView'
import { BoardView } from '@/components/board/BoardView'
import { LazyBoundary, PageLoading } from '@/components/layout/LazyBoundary'
import { AccountGate } from '@/components/account/AccountGate'
import { startRouter, useRouteStore } from '@/stores/routeStore'
import { CHAT_ROUTE, routeOf, viewOf, type Route, type SettingsSection } from '@/lib/route'
import { getPlugin } from '@/plugins/registry'
import type { AppView } from '@/types'

/**
 * 学习空间与 modeling 空间是懒加载的（S17b）：课程内容的 JSON、KaTeX、教程练习框都在这两块里，
 * 不进 modeling 的人不下载。主包有 1.5 MB 的上限，这几样放进去就超了
 */
const SpacesView = lazy(() => import('@/components/spaces/SpacesView').then((m) => ({ default: m.SpacesView })))
const ModelingView = lazy(() => import('@/components/spaces/ModelingView').then((m) => ({ default: m.ModelingView })))
/** 论文工作台同样懒加载（S17d）：首页一块，编辑器（CodeMirror、Yjs、pdf.js）在里面再拆一块 */
const PapersView = lazy(() => import('@/components/paper/PapersView').then((m) => ({ default: m.PapersView })))

/** 出错时提示里说的是哪一页 */
function pageName(route: Route): string {
  switch (route.view) {
    case 'chat':
      return '聊天'
    case 'canvas':
      return '画板'
    case 'board':
      return '看板'
    case 'skills':
      return '技能'
    case 'settings':
      return '设置'
    case 'plugin':
      return getPlugin(route.id)?.name ?? '插件'
    case 'spaces':
      return '学习空间'
    case 'modeling':
      return 'modeling 空间'
    case 'papers':
    case 'share':
    case 'join':
      return '论文'
    default:
      return '这一页'
  }
}

export default function App() {
  // 看哪一页由地址推出来（S17）：刷新停在原地，链接发得出去。规则在 lib/route.ts
  const route = useRouteStore((s) => s.route)
  const navigate = useRouteStore((s) => s.navigate)
  const settingsLoaded = useSettingsStore((s) => s.loaded)
  // 暂停了、或者资料没填全：先挡一道，出口只有退出登录（S17a）
  const gate = useAccountStore((s) => gateOf(s.me))

  useEffect(() => startRouter(), [])

  useEffect(() => {
    // 申请持久化存储资格，降低浏览器在磁盘紧张时自动清除 IndexedDB/OPFS 的风险
    void navigator.storage?.persist?.()
    void useSettingsStore.getState().load()
    // 账号在开屏就问一次，不等设置页挂载。**否则一个已经登录的人打开商店会被告知去登录**——
    // 本地有令牌但没人拿它换过身份，界面只能当作没登录
    void useAccountStore.getState().load()
    // 自建 skill 要在会话开始前灌进 lib/skills 的缓存，否则第一轮的
    // system prompt 里没有它们，agent 就"看不见"用户自己写的技能
    void useSkillStore.getState().load()
    // 插件偏好要在第一轮 system prompt 之前对齐能力面，理由同上面那条 skill：
    // 晚一步的话，开屏第一句话里 agent 看不见已启用插件注册的工具
    void usePluginStore.getState().load()
    // 看板要在第一轮对话之前读进来：propose_widget 得拿它校验「要改的是哪个小组件」
    void useBoardStore.getState().load()
    void useChatStore.getState().init()
    // 规则引擎依赖档案/事项，等 planning 加载完再算提醒
    void usePlanningStore
      .getState()
      .load()
      .then(() => useReminderStore.getState().init())
  }, [])

  if (!settingsLoaded) return null

  if (gate) {
    // 地址不动：填完资料还回到他本来要去的那一页（比如别人发来的链接）
    return (
      <TooltipProvider delayDuration={200}>
        <div className="flex h-dvh bg-background text-foreground">
          <AccountGate kind={gate} />
        </div>
        <Toaster position="top-center" />
      </TooltipProvider>
    )
  }

  const view = viewOf(route)
  // 点的就是现在这一格就不动：设置页停在哪个分类，再点一下「设置」还在那个分类
  const go = (next: AppView) => {
    if (next !== view) navigate(routeOf(next))
  }
  const toChat = () => navigate(CHAT_ROUTE)
  const openSettings = (section: SettingsSection) => navigate({ view: 'settings', section })

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex h-dvh bg-background text-foreground">
        <Sidebar view={view} onViewChange={go} />
        {/* key 跟着页面走、不跟着设置的分类走：换一页就是新的一层，前一页的错不带过去 */}
        <LazyBoundary key={view ?? route.view} what={pageName(route)}>
          {route.view === 'chat' && <ChatView onOpenSettings={openSettings} />}
          {route.view === 'canvas' && <CanvasView />}
          {route.view === 'board' && <BoardView onOpenChat={toChat} />}
          {route.view === 'skills' && <SkillsView onOpenChat={toChat} />}
          {route.view === 'settings' && (
            <SettingsView
              section={route.section}
              onSectionChange={(section) => navigate({ view: 'settings', section }, { replace: true })}
            />
          )}
          {/* 插件被关掉了就退回对话，用 replace：「后退」不该再走回一个已经没有的插件 */}
          {route.view === 'plugin' && (
            <PluginView id={route.id} onLeave={() => navigate(CHAT_ROUTE, { replace: true })} />
          )}
          {(route.view === 'spaces' || route.view === 'modeling') && (
            <Suspense fallback={<PageLoading what={pageName(route)} />}>
              {route.view === 'spaces' ? (
                <SpacesView navigate={navigate} />
              ) : (
                <ModelingView page={route.page} navigate={navigate} />
              )}
            </Suspense>
          )}
          {(route.view === 'papers' || route.view === 'share' || route.view === 'join') && (
            <Suspense fallback={<PageLoading what="论文" />}>
              <PapersView route={route} navigate={navigate} />
            </Suspense>
          )}
        </LazyBoundary>
      </div>
      <Toaster position="top-center" />
    </TooltipProvider>
  )
}
