import { create } from 'zustand'
import { CHAT_ROUTE, formatRoute, parseRoute, type Route } from '@/lib/route'

/**
 * 地址栏那一半（S17）：读地址、写地址、跟上浏览器的前进后退。规则在 `lib/route.ts`。
 *
 * **地址栏不该和画出来的东西对不上。** 旧格式的链接、多余的斜杠、不认识的路径，
 * 一律当场换成规范的写法（replace，不新增历史记录）。
 */

/**
 * 这一版画得出来的视图。论文、分享与加入链接在 S17d 接上，之前一律回对话——
 * 不然地址栏写着论文、页面却是对话。空间与 modeling 在 S17b 接上
 */
const BUILT: ReadonlySet<Route['view']> = new Set([
  'chat',
  'canvas',
  'board',
  'skills',
  'settings',
  'plugin',
  'spaces',
  'modeling',
])

function fromLocation(): Route {
  const route = parseRoute(window.location.pathname, window.location.search)
  return BUILT.has(route.view) ? route : CHAT_ROUTE
}

/** 地址栏换成这一页的规范写法 */
function settle(route: Route) {
  const href = formatRoute(route)
  if (href !== window.location.pathname + window.location.search) {
    window.history.replaceState(window.history.state, '', href + window.location.hash)
  }
}

interface RouteState {
  route: Route
  /**
   * 去另一页。`replace`：换掉当前这条历史记录而不是新加一条——
   * 设置里切分类、插件被关掉之后退回对话，都不该让「后退」再走回去
   */
  navigate: (route: Route, options?: { replace?: boolean }) => void
}

export const useRouteStore = create<RouteState>((set, get) => ({
  route: fromLocation(),
  navigate: (route, { replace = false } = {}) => {
    const href = formatRoute(route)
    // 点的就是当前这一页：不叠一条一模一样的历史记录
    if (href === formatRoute(get().route)) return
    if (replace) window.history.replaceState(null, '', href)
    else window.history.pushState(null, '', href)
    set({ route })
  },
}))

/** 开屏调一次：理顺地址栏，跟上前进后退。返回取消监听的函数，给 effect 的清理用 */
export function startRouter(): () => void {
  settle(useRouteStore.getState().route)
  const onPopState = () => {
    const route = fromLocation()
    settle(route)
    useRouteStore.setState({ route })
  }
  window.addEventListener('popstate', onPopState)
  return () => window.removeEventListener('popstate', onPopState)
}
