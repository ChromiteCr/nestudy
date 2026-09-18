// 小组件后台线程的开场白，先于模型代码执行。整份文件是一个表达式，求值结果是 register(main)。
//
// CSP 已经封掉网络与 eval，这里是第二道：哪怕某个浏览器没把 CSP 继承给 blob worker，
// 模型代码也拿不到联网接口，也没有把字符串变成代码的路。
// 全局对象取脚本顶层的 this、内建函数取自字面量——模型代码里被提升的 function 声明
// 能覆盖同名全局，但碰不到这两样。封锁失败一律抛出，让整个 worker 起不来。
(() => {
  'use strict'
  const G = this
  const O = {}.constructor
  const define = O.defineProperty
  const getProto = O.getPrototypeOf
  const ownKey = O.prototype.hasOwnProperty
  const hasOwn = (o, k) => ownKey.call(o, k)
  const PromiseCtor = (async () => {})().constructor

  // 同名属性取原型链最深处那个：模型的提升声明只能盖住全局对象自身上的
  const deepest = (key) => {
    let value
    for (let o = G; o; o = getProto(o)) if (hasOwn(o, key)) value = o[key]
    return value
  }
  const lock = (o, key, value) => define(o, key, { value, writable: false, configurable: false, enumerable: false })
  const lockAll = (key, value) => {
    for (let o = getProto(G); o; o = getProto(o)) if (hasOwn(o, key)) lock(o, key, undefined)
    lock(G, key, value)
  }

  const nativePost = deepest('postMessage')
  const listen = deepest('addEventListener')
  const nativeTimeout = deepest('setTimeout')
  const nativeInterval = deepest('setInterval')
  const nativeClear = deepest('clearTimeout')
  const send = (msg) => nativePost.call(G, msg)
  const later = (fn, ms) => nativeTimeout.call(G, fn, ms)

  const SEALED = [
    'fetch', 'XMLHttpRequest', 'WebSocket', 'WebSocketStream', 'EventSource', 'WebTransport',
    'importScripts', 'Worker', 'SharedWorker', 'BroadcastChannel', 'indexedDB', 'caches',
    'cookieStore', 'Notification', 'postMessage', 'eval', 'Function',
  ]
  for (const key of SEALED) lockAll(key, undefined)
  for (const fn of [function () {}, async function () {}, function* () {}, async function* () {}]) {
    lock(getProto(fn), 'constructor', undefined)
  }
  // 字符串形式的定时器等于 eval
  const fnOnly = (native) =>
    function (handler, ...rest) {
      if (typeof handler !== 'function') throw new TypeError('定时器只接受函数，不接受代码字符串')
      return native.call(G, handler, ...rest)
    }
  lockAll('setTimeout', fnOnly(nativeTimeout))
  lockAll('setInterval', fnOnly(nativeInterval))
  for (const key of SEALED) if (G[key] !== undefined) throw new Error(`封锁失败：${key}`)
  if ((function () {}).constructor !== undefined) throw new Error('封锁失败：Function')

  // ---- 给模型用的 widget 对象 ----

  let data = null
  let state
  let theme = {}
  let main = null
  let booted = false
  let pendingHtml = null
  let stateTimer = 0
  const dataFns = []
  const actionFns = []
  const canvasWaits = O.create(null)

  const report = (error) => send({ t: 'error', message: `${(error && error.message) || error}`.slice(0, 500) })
  const run = (fn, arg) => {
    try {
      fn(arg)
    } catch (error) {
      report(error)
    }
  }
  const flushRender = () => {
    const html = pendingHtml
    pendingHtml = null
    if (html !== null) send({ t: 'render', html })
  }

  const pad = (n) => `${n}`.padStart(2, '0')
  const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  const today = () => isoOf(new Date())
  const daysUntil = (iso) => {
    const [y, m, d] = `${iso}`.split('-').map(Number)
    if (!y || !m || !d) return NaN
    const now = new Date()
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    return Math.round((new Date(y, m - 1, d).getTime() - start.getTime()) / 86400000)
  }
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
  const escape = (text) => `${text ?? ''}`.replace(/[&<>"']/g, (c) => ESC[c])

  // 函数图：返回一段 SVG 字符串，直接拼进 render 的 HTML 里
  const plot = (fn, opts = {}) => {
    const { xmin = -10, xmax = 10, width = 320, height = 200, samples = 240, stroke = 'var(--accent)' } = opts
    const xs = []
    const ys = []
    for (let i = 0; i <= samples; i++) {
      const x = xmin + ((xmax - xmin) * i) / samples
      const y = Number(fn(x))
      xs.push(x)
      ys.push(Number.isFinite(y) ? y : NaN)
    }
    const finite = ys.filter(Number.isFinite)
    const ymin = opts.ymin ?? (finite.length ? Math.min(...finite) : -1)
    const ymax = opts.ymax ?? (finite.length ? Math.max(...finite) : 1)
    const span = ymax - ymin || 1
    const px = (x) => ((x - xmin) / (xmax - xmin)) * width
    const py = (y) => height - ((y - ymin) / span) * height
    let d = ''
    let pen = false
    ys.forEach((y, i) => {
      if (!Number.isFinite(y)) {
        pen = false
        return
      }
      d += `${pen ? 'L' : 'M'}${px(xs[i]).toFixed(1)} ${py(y).toFixed(1)} `
      pen = true
    })
    const axisX = ymin <= 0 && ymax >= 0 ? `<line x1="0" x2="${width}" y1="${py(0)}" y2="${py(0)}" stroke="var(--border)"/>` : ''
    const axisY = xmin <= 0 && xmax >= 0 ? `<line y1="0" y2="${height}" x1="${px(0)}" x2="${px(0)}" stroke="var(--border)"/>` : ''
    return `<svg viewBox="0 0 ${width} ${height}" width="100%" preserveAspectRatio="none">${axisX}${axisY}<path d="${d}" fill="none" stroke="${stroke}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`
  }

  const widget = O.freeze({
    /** 用这段 HTML 换掉整块界面。白名单以外的标签和属性在渲染时丢掉 */
    render(html) {
      const first = pendingHtml === null
      pendingHtml = `${html}`
      if (first) later(flushRender, 16)
    },
    /** 数据一变就回调。启动之后注册的会立刻先回调一次 */
    onData(fn) {
      if (typeof fn !== 'function') return
      dataFns.push(fn)
      if (booted) run(fn, data)
    },
    get data() {
      return data
    },
    /** 带 data-action 的元素被点击或改动 */
    onAction(fn) {
      if (typeof fn === 'function') actionFns.push(fn)
    },
    /** 小组件自己的草稿状态（打卡、勾选），存本机，不经确认卡 */
    get state() {
      return state
    },
    /** 学栖当前的配色（CSS 颜色字符串），画布里要用；换深浅色时 onData 会再调一次 */
    get theme() {
      return theme
    },
    setState(next) {
      state = next
      nativeClear.call(G, stateTimer)
      stateTimer = later(() => {
        try {
          send({ t: 'state', state })
        } catch (error) {
          report(error)
        }
      }, 300)
    },
    /** 取 <canvas data-canvas="name"> 的绘图权，拿到的是 OffscreenCanvas */
    canvas(name) {
      // 先把还没发出去的 render 发掉，画布元素得先存在，外壳才找得到它
      flushRender()
      return new PromiseCtor((resolve, reject) => {
        canvasWaits[`${name}`] = { resolve, reject }
        send({ t: 'canvas', name: `${name}` })
      })
    },
    /** 提议新增事项。只在学生刚点过这个小组件时有效，而且要他在确认框里再点一次 */
    proposeEvents(events) {
      send({ t: 'propose', kind: 'events', events })
    },
    today,
    daysUntil,
    escape,
    plot,
  })
  lock(G, 'widget', widget)

  listen.call(G, 'message', (event) => {
    const m = event.data
    if (!m || typeof m !== 'object') return
    if (m.t === 'ping') {
      send({ t: 'pong' })
      return
    }
    if (m.t === 'boot' && !booted) {
      data = m.data
      state = m.state
      theme = m.theme || {}
      if (main) run(main, widget)
      booted = true
      for (const fn of dataFns) run(fn, data)
      return
    }
    if (m.t === 'data' && booted) {
      data = m.data
      for (const fn of dataFns) run(fn, data)
      return
    }
    if (m.t === 'theme' && booted) {
      theme = m.theme || {}
      for (const fn of dataFns) run(fn, data)
      return
    }
    if (m.t === 'action' && booted) {
      const payload = O.freeze({ action: m.action, value: m.value, checked: m.checked, data: m.dataset })
      for (const fn of actionFns) run(fn, payload)
      return
    }
    if (m.t === 'canvas') {
      const waiting = canvasWaits[m.name]
      if (!waiting) return
      delete canvasWaits[m.name]
      if (m.canvas) waiting.resolve({ canvas: m.canvas, width: m.width, height: m.height, ratio: m.ratio })
      else waiting.reject(new Error(m.error || '拿不到画布'))
    }
  })
  listen.call(G, 'error', (event) => report(event.error || event.message))
  listen.call(G, 'unhandledrejection', (event) => report(event.reason))

  return (fn) => {
    main = fn
  }
})()
