import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { markSettled, markStarting } from '@/lib/widgets/crash-guard'
import { normalizeState, readShimMessage, type HostMessage } from '@/lib/widgets/protocol'
import { widgetShell } from '@/lib/widgets/runtime/shell'
import { observeSources, type WidgetSnapshot } from '@/lib/widgets/sources'
import { useWidgetTheme } from '@/lib/widgets/theme'
import type { WidgetSource } from '@/types'

export type FrameStatus = 'running' | 'error' | 'stalled' | 'navigated' | 'unsupported'

/**
 * 沙箱本来就拿不到这些能力，Permissions Policy 再明确拒一遍。
 * 只列各家都认的，写了不认识的名字浏览器会往控制台刷 Unrecognized feature。
 */
const DENIED_FEATURES = [
  'accelerometer', 'autoplay', 'camera', 'display-capture', 'encrypted-media', 'fullscreen',
  'geolocation', 'gyroscope', 'magnetometer', 'microphone', 'midi', 'payment', 'picture-in-picture',
  'screen-wake-lock', 'usb', 'xr-spatial-tracking',
]
  .map((feature) => `${feature} 'none'`)
  .join('; ')

interface WidgetFrameProps {
  /** 代码版本。变了就整个沙箱重建——同一个 iframe 不会重新握手 */
  version: string
  code: string
  sources: WidgetSource[]
  title: string
  initialState?: unknown
  annotating?: boolean
  /** 给了才做崩溃记账；预览不给 */
  guardId?: string
  onStatus?: (status: FrameStatus, message?: string) => void
  onState?: (state: unknown) => void
  onPropose?: (events: unknown[]) => void
  onPicked?: (pick: { target: string; excerpt: string }) => void
}

export function WidgetFrame(props: WidgetFrameProps) {
  const { version, code, sources, title, annotating = false } = props
  const [shell, setShell] = useState<string | null>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const portRef = useRef<MessagePort | null>(null)
  const theme = useWidgetTheme()
  // 回调与主题走 ref：它们变了不该让沙箱重启
  const latest = useRef({ props, theme })
  latest.current = { props, theme }
  const sourcesKey = sources.join(',')

  useEffect(() => {
    let alive = true
    void widgetShell().then((html) => alive && setShell(html))
    return () => {
      alive = false
    }
  }, [])

  // 用 layout effect：srcdoc 的 load 是之后的一个任务，监听必须在那之前挂上
  useLayoutEffect(() => {
    const frame = frameRef.current
    if (!shell || !frame) return
    const guardId = latest.current.props.guardId
    let loads = 0
    let ready = false
    let started = false
    let snapshot: WidgetSnapshot | null = null
    let port: MessagePort | null = null
    const send = (message: HostMessage) => port?.postMessage(message)
    const settle = () => guardId && markSettled(guardId)

    const maybeStart = () => {
      if (!ready || started || !snapshot) return
      started = true
      if (guardId) markStarting(guardId)
      const { props: p, theme: t } = latest.current
      send({ type: 'start', code, data: snapshot, state: p.initialState, theme: t })
    }

    const stopData = observeSources(sourcesKey ? (sourcesKey.split(',') as WidgetSource[]) : [], (next) => {
      snapshot = next
      if (started) send({ type: 'data', data: next })
      else maybeStart()
    })

    const onMessage = (raw: unknown) => {
      const message = readShimMessage(raw)
      if (!message) return
      const p = latest.current.props
      switch (message.type) {
        case 'ready':
          ready = true
          if (p.annotating) send({ type: 'annotate', on: true })
          maybeStart()
          break
        case 'rendered':
          settle()
          p.onStatus?.('running')
          break
        case 'error':
          settle()
          p.onStatus?.(message.unsupported ? 'unsupported' : 'error', message.message)
          break
        case 'stalled':
          settle()
          p.onStatus?.('stalled')
          break
        case 'state': {
          const state = normalizeState(message.state)
          if (state !== undefined) p.onState?.(state)
          break
        }
        case 'propose':
          p.onPropose?.(message.events)
          break
        case 'picked':
          p.onPicked?.({ target: message.target, excerpt: message.excerpt })
          break
      }
    }

    const onLoad = () => {
      loads += 1
      if (loads > 1) {
        // srcdoc 之后又加载了一次：沙箱页被导航走了。模型代码碰不到主线程，这本不该发生
        port?.close()
        port = null
        portRef.current = null
        settle()
        latest.current.props.onStatus?.('navigated')
        return
      }
      const channel = new MessageChannel()
      port = channel.port1
      portRef.current = port
      port.onmessage = (event) => onMessage(event.data)
      frame.contentWindow?.postMessage({ type: 'nestudy-widget-init' }, '*', [channel.port2])
    }

    frame.addEventListener('load', onLoad)
    return () => {
      frame.removeEventListener('load', onLoad)
      stopData()
      send({ type: 'stop' })
      port?.close()
      portRef.current = null
      settle()
    }
  }, [shell, version, code, sourcesKey])

  useEffect(() => {
    portRef.current?.postMessage({ type: 'annotate', on: annotating } satisfies HostMessage)
  }, [annotating])

  useEffect(() => {
    portRef.current?.postMessage({ type: 'theme', theme } satisfies HostMessage)
  }, [theme])

  if (!shell) return <div className="size-full" />
  return (
    <iframe
      key={version}
      ref={frameRef}
      title={title}
      sandbox="allow-scripts"
      allow={DENIED_FEATURES}
      referrerPolicy="no-referrer"
      srcDoc={shell}
      className="block size-full border-0 bg-transparent"
    />
  )
}
