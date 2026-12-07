import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from 'react'
import { Loader2, RotateCcw, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * 每一页外面的一层（S17，取自 nes modeling 的 M6d1）：那一页的代码没下载下来、或者页面自己出了错，
 * 只在这一页里说清楚，侧边栏和别的页照常能用。
 *
 * 没有这一层的时候，任何一页抛错，React 会把整棵树卸掉：整个网站白屏、一个字都没有。
 * 合并之后 modeling 空间、论文这几页要单独下载一块代码（懒加载），网慢或者刚发过版时下载会失败，
 * 这一层就更不能少。
 *
 * 用的时候给它一个随页面变的 `key`：换一页就是一层新的，前一页的错不会跟着带过去。
 */
interface Props {
  /** 这一页叫什么，拼进提示里：「看板」「论文页」 */
  what: string
  children: ReactNode
}

interface State {
  failed: boolean
  error: unknown
}

export class LazyBoundary extends Component<Props, State> {
  state: State = { failed: false, error: null }

  static getDerivedStateFromError(error: unknown): State {
    return { failed: true, error }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    // 控制台留一份：截图发过来时，打开控制台就能看出是哪一种
    console.error(`[${this.props.what}]`, error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return <LoadFailed what={this.props.what} error={this.state.error} />
  }
}

/**
 * 「那一块代码没下载下来」。两种情形，都不是代码写错了：网慢到下载中途断掉；
 * 网站刚发过版，发版前就开着的页面去要旧文件名，旧文件已经删了。各浏览器的原话不一样，只能按原话认
 */
const CHUNK_LOAD_FAILED = [
  /Failed to fetch dynamically imported module/i, // Chrome、Edge
  /Importing a module script failed/i, // Safari
  /error loading dynamically imported module/i, // Firefox
  /Unable to preload CSS/i, // Vite 预载样式失败
]

function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
  return CHUNK_LOAD_FAILED.some((pattern) => pattern.test(message))
}

function LoadFailed({ what, error }: { what: string; error: unknown }) {
  const chunk = isChunkLoadError(error)
  return (
    <main className="flex min-w-0 flex-1 items-center justify-center p-6">
      <div className="flex max-w-sm flex-col items-center gap-3 text-center text-sm">
        <TriangleAlert className="size-5 text-amber-600" />
        <p className="font-medium">{what}没载入成功</p>
        <p className="text-muted-foreground">
          {chunk
            ? '网太慢、下载到一半断了，或者网站刚更新过。重新加载一次就好，网慢的时候要多等一会儿。'
            : '页面出了错。重新加载试试；还是这样，把下面这行字截图反馈给我们。'}
        </p>
        {!chunk && (
          <p className="max-w-full font-mono text-xs break-all text-muted-foreground">{messageOf(error)}</p>
        )}
        {/* 重新加载，不是重新挂载：浏览器会记住下载失败的那一块，同一个页面里再要一次还是失败 */}
        <Button size="sm" className="gap-1.5" onClick={() => window.location.reload()}>
          <RotateCcw className="size-3.5" />
          重新加载
        </Button>
      </div>
    </main>
  )
}

function messageOf(error: unknown): string {
  return (error instanceof Error ? `${error.name}: ${error.message}` : String(error)).slice(0, 300)
}

/** 懒加载时的等待：先只转圈，过几秒还没好就说一句为什么慢，免得人以为卡死了、一遍遍刷新 */
export function PageLoading({ what }: { what: string }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 5000)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <main className="flex min-w-0 flex-1 flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" />
      {slow && <p className="max-w-xs text-center">{what}第一次打开要先下载，网络慢的时候要多等一会儿。</p>}
    </main>
  )
}
