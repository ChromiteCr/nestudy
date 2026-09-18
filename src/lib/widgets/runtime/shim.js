// 沙箱主线程上唯一允许运行的脚本（CSP 按哈希放行）。模型代码不在这里跑，在它起的 worker 里。
// 这里能导航、能碰 WebRTC，所以从 worker 收到的一切都当不可信输入：
// HTML 按白名单重建成 DOM（从不把字符串交给 innerHTML），其余消息逐字段校验。
;(() => {
  'use strict'
  const PRELUDE = /*@@PRELUDE@@*/ ''

  const MAX_HTML = 200000
  const MAX_NODES = 4000
  const MAX_DEPTH = 48
  const RENDER_GAP = 60
  const STALL_TICKS = 5
  const ACTION_WINDOW = 2000

  const HTML_NS = 'http://www.w3.org/1999/xhtml'
  const SVG_NS = 'http://www.w3.org/2000/svg'
  const MATH_NS = 'http://www.w3.org/1998/Math/MathML'
  const words = (s) => new Set(s.split(/\s+/))

  const TAGS = {
    [HTML_NS]: words(
      'div span p br hr h1 h2 h3 h4 h5 h6 strong b em i u s small sub sup mark code pre blockquote ul ol li dl dt dd ' +
        'table thead tbody tfoot tr th td caption colgroup col section article header footer main aside figure figcaption ' +
        'details summary progress meter button input label select option optgroup textarea img canvas time abbr kbd q cite style',
    ),
    [SVG_NS]: words(
      'svg g path circle ellipse rect line polyline polygon text tspan defs lineargradient radialgradient stop title desc ' +
        'clippath mask pattern marker',
    ),
    [MATH_NS]: words(
      'math mi mn mo ms mtext mspace mrow mfrac msqrt mroot msub msup msubsup munder mover munderover mtable mtr mtd ' +
        'mstyle mpadded mphantom menclose semantics',
    ),
  }
  const ATTRS = {
    [HTML_NS]: words(
      'colspan rowspan scope value min max step low high optimum type checked disabled placeholder readonly maxlength ' +
        'minlength rows cols multiple selected open datetime width height alt src for label span start reversed',
    ),
    [SVG_NS]: words(
      'viewbox preserveaspectratio d cx cy r rx ry x y x1 x2 y1 y2 dx dy width height points fill fill-opacity fill-rule ' +
        'stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset ' +
        'stroke-miterlimit opacity transform text-anchor dominant-baseline alignment-baseline font-size font-family ' +
        'font-weight font-style letter-spacing offset stop-color stop-opacity gradientunits gradienttransform fx fy ' +
        'clip-path clippathunits clip-rule mask maskunits maskcontentunits patternunits patterncontentunits ' +
        'patterntransform markerwidth markerheight refx refy orient markerunits marker-start marker-mid marker-end ' +
        'vector-effect pathlength textlength lengthadjust rotate visibility display paint-order shape-rendering',
    ),
    [MATH_NS]: words(
      'mathvariant displaystyle scriptlevel display fence separator stretchy symmetric largeop movablelimits accent ' +
        'accentunder lspace rspace linethickness notation columnalign rowalign columnspan rowspan depth height width ' +
        'voffset form minsize maxsize',
    ),
  }
  const GLOBAL_ATTRS = words('class style title role lang dir hidden tabindex id')
  // 这些连同内容一起丢；其余不认识的标签只拆掉标签、留下里面的内容
  const DROP = words(
    'script noscript iframe frame frameset object embed applet link meta base template foreignobject use image ' +
      'feimage animate animatemotion animatetransform set annotation annotation-xml xmp plaintext noembed noframes title',
  )
  const INPUT_TYPES = words('text number checkbox radio range date time month week color search email tel url')
  const TEXTUAL = words('text number search email tel url')
  const DATA_IMAGE = /^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=\s]*$/i
  // 反斜杠一律不收：CSS 转义能把 url( 拼得认不出来
  const BAD_VALUE = /\\|javascript:|expression\s*\(|@import|image-set|behavior\s*:|-moz-binding/i

  const root = document.getElementById('root')
  const tt = self.trustedTypes
    ? self.trustedTypes.createPolicy('nestudy-widget', { createHTML: (s) => s, createScriptURL: (s) => s })
    : null
  const transferred = new WeakSet()

  let port = null
  let worker = null
  let workerUrl = ''
  let watchTimer = 0
  let awaitingPong = false
  let misses = 0
  let heardFromWorker = false
  let pendingHtml = null
  let renderTimer = 0
  let lastRender = 0
  let rendered = false
  let annotating = false
  let lastActionAt = 0
  let inputTimer = 0
  const canvasQueue = []

  const toHost = (msg) => {
    if (port) port.postMessage(msg)
  }

  // ---- 握手：只认父页、只认一次 ----

  const onInit = (event) => {
    const m = event.data
    if (port || event.source !== parent || !m || m.type !== 'nestudy-widget-init' || !event.ports[0]) return
    port = event.ports[0]
    removeEventListener('message', onInit)
    port.onmessage = (e) => onHost(e.data)
    toHost({ type: 'ready' })
  }
  addEventListener('message', onInit)

  function onHost(m) {
    if (!m || typeof m !== 'object') return
    if (m.type === 'start') start(m)
    else if (m.type === 'data' && worker) worker.postMessage({ t: 'data', data: m.data })
    else if (m.type === 'theme') {
      applyTheme(m.theme)
      if (worker) worker.postMessage({ t: 'theme', theme: m.theme })
    }
    else if (m.type === 'annotate') setAnnotating(m.on === true)
    else if (m.type === 'stop') stop()
  }

  function start(m) {
    if (worker || typeof m.code !== 'string') return
    applyTheme(m.theme)
    const source = `(${PRELUDE})(function (widget) {'use strict';\n${m.code}\n})`
    try {
      workerUrl = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
      worker = new Worker(tt ? tt.createScriptURL(workerUrl) : workerUrl, { name: 'widget' })
    } catch (error) {
      // 起不来就停在这里，绝不退回主线程执行——那等于把模型代码放回能导航的地方
      toHost({ type: 'error', code: 'unsupported', message: `${(error && error.message) || error}` })
      return
    }
    worker.onmessage = (e) => onWorker(e.data)
    worker.onerror = (e) => {
      e.preventDefault()
      toHost({ type: 'error', message: `${e.message || '代码运行出错'}`.slice(0, 500) })
      // 一句话都没说过就报错，多半是语法错误，worker 已经死了，看门狗不必再等
      if (!heardFromWorker) stop()
    }
    worker.postMessage({ t: 'boot', data: m.data, state: m.state, theme: m.theme })
    watchTimer = setInterval(watch, 1000)
  }

  function stop() {
    if (worker) worker.terminate()
    worker = null
    if (workerUrl) URL.revokeObjectURL(workerUrl)
    workerUrl = ''
    clearInterval(watchTimer)
  }

  // ---- 看门狗：ping 不回就是卡死了。靠消息往返而不是 worker 自己的定时器，后台节流不会误杀 ----

  function watch() {
    if (!worker) return
    if (awaitingPong) {
      misses += 1
      if (misses >= STALL_TICKS) {
        stop()
        toHost({ type: 'stalled' })
      }
      return
    }
    misses = 0
    awaitingPong = true
    worker.postMessage({ t: 'ping' })
  }

  function onWorker(m) {
    heardFromWorker = true
    if (workerUrl) {
      URL.revokeObjectURL(workerUrl)
      workerUrl = ''
    }
    if (!m || typeof m !== 'object') return
    if (m.t === 'pong') awaitingPong = false
    else if (m.t === 'render' && typeof m.html === 'string') scheduleRender(m.html)
    else if (m.t === 'error') toHost({ type: 'error', message: `${m.message}`.slice(0, 500) })
    else if (m.t === 'state') toHost({ type: 'state', state: m.state })
    else if (m.t === 'canvas' && typeof m.name === 'string') {
      // 同一批里先到的 render 还没画出来，画布元素还不存在：排到这次渲染之后
      if (renderTimer) canvasQueue.push(m.name)
      else giveCanvas(m.name)
    }
    else if (m.t === 'propose') forwardProposal(m)
  }

  // 提议只在学生刚操作过这个小组件之后收，而且一次操作只换一次——防止小组件自己刷确认框
  function forwardProposal(m) {
    if (Date.now() - lastActionAt > ACTION_WINDOW) return
    if (m.kind !== 'events' || !Array.isArray(m.events)) return
    lastActionAt = 0
    toHost({ type: 'propose', kind: 'events', events: m.events })
  }

  // ---- 渲染：限频、限量、按白名单重建 ----

  function scheduleRender(html) {
    if (html.length > MAX_HTML) {
      toHost({ type: 'error', message: '这次要画的内容太大，已跳过' })
      return
    }
    pendingHtml = html
    if (renderTimer) return
    renderTimer = setTimeout(flush, Math.max(0, RENDER_GAP - (Date.now() - lastRender)))
  }

  function flush() {
    renderTimer = 0
    const html = pendingHtml
    pendingHtml = null
    if (html === null) return
    lastRender = Date.now()
    const doc = new DOMParser().parseFromString(tt ? tt.createHTML(html) : html, 'text/html')
    const budget = { nodes: MAX_NODES }
    const next = document.createElement('div')
    // DOMParser 会把开头的 <style> 挪进 head，两边都要收
    for (const node of [...doc.head.childNodes, ...doc.body.childNodes]) {
      const clean = rebuild(node, 0, budget)
      if (clean) next.appendChild(clean)
    }
    morph(root, next)
    for (const name of canvasQueue.splice(0)) giveCanvas(name)
    if (!rendered) {
      rendered = true
      toHost({ type: 'rendered' })
    }
  }

  function safeValue(value) {
    if (value.length > 20000 || BAD_VALUE.test(value)) return false
    const urls = /url\s*\(\s*['"]?([^'")]*)/gi
    let m
    while ((m = urls.exec(value))) {
      const target = m[1].trim()
      if (!target.startsWith('#') && !/^data:image\/(png|jpeg|gif|webp);base64,/i.test(target)) return false
    }
    return true
  }

  function rebuild(node, depth, budget) {
    if (--budget.nodes < 0 || depth > MAX_DEPTH) return null
    if (node.nodeType === 3) return document.createTextNode(node.nodeValue)
    if (node.nodeType !== 1) return null

    const ns = node.namespaceURI
    const name = node.localName
    const lower = name.toLowerCase()
    const tags = TAGS[ns]
    if (!tags || !tags.has(lower)) {
      if (!tags || DROP.has(lower)) return null
      const frag = document.createDocumentFragment()
      for (const child of node.childNodes) {
        const clean = rebuild(child, depth + 1, budget)
        if (clean) frag.appendChild(clean)
      }
      return frag
    }

    if (lower === 'style') {
      const css = node.textContent || ''
      if (css.length > 50000 || !safeValue(css)) return null
      const style = document.createElement('style')
      style.textContent = css
      return style
    }

    const el = document.createElementNS(ns, name)
    for (const attr of node.attributes) {
      if (attr.namespaceURI) continue
      const an = attr.name.toLowerCase()
      const allowed = GLOBAL_ATTRS.has(an) || ATTRS[ns].has(an) || an.startsWith('data-') || an.startsWith('aria-')
      if (!allowed || !safeValue(attr.value)) continue
      if (an === 'id' && attr.value === 'root') continue
      if (an === 'src' && !(lower === 'img' && DATA_IMAGE.test(attr.value))) continue
      if (an === 'type' && lower === 'input' && !INPUT_TYPES.has(attr.value.toLowerCase())) continue
      el.setAttribute(attr.name, attr.value)
    }
    if (lower === 'input' && !el.hasAttribute('type')) el.setAttribute('type', 'text')
    if (lower === 'button') el.setAttribute('type', 'button')

    for (const child of node.childNodes) {
      const clean = rebuild(child, depth + 1, budget)
      if (clean) el.appendChild(clean)
    }
    return el
  }

  // 按位置对齐的最小 diff：同类节点就地打补丁，保住输入框焦点与已经交给 worker 的画布
  function morph(from, to) {
    const olds = [...from.childNodes]
    const news = [...to.childNodes]
    news.forEach((next, i) => {
      const old = olds[i]
      if (!old) from.appendChild(next)
      else if (sameKind(old, next)) patch(old, next)
      else from.replaceChild(next, old)
    })
    for (let i = news.length; i < olds.length; i++) olds[i].remove()
  }

  function sameKind(a, b) {
    if (a.nodeType !== b.nodeType) return false
    if (a.nodeType !== 1) return true
    return (
      a.namespaceURI === b.namespaceURI &&
      a.localName === b.localName &&
      a.getAttribute('data-canvas') === b.getAttribute('data-canvas') &&
      a.getAttribute('type') === b.getAttribute('type')
    )
  }

  function patch(a, b) {
    if (a.nodeType !== 1) {
      if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue
      return
    }
    if (a.localName === 'style') {
      if (a.textContent !== b.textContent) a.textContent = b.textContent
      return
    }
    // 交出去的画布改宽高会抛错，内容也归 worker 管
    const frozen = transferred.has(a)
    for (const attr of [...a.attributes]) {
      if (!b.hasAttribute(attr.name) && !(frozen && (attr.name === 'width' || attr.name === 'height'))) {
        a.removeAttribute(attr.name)
      }
    }
    for (const attr of [...b.attributes]) {
      if (frozen && (attr.name === 'width' || attr.name === 'height')) continue
      if (a.getAttribute(attr.name) !== attr.value) a.setAttribute(attr.name, attr.value)
    }
    if (frozen) return
    if (a.localName !== 'textarea') morph(a, b)
    const control = a.localName === 'input' || a.localName === 'textarea' || a.localName === 'select'
    if (control && a !== document.activeElement) {
      a.value = b.value
      if (a.localName === 'input') a.checked = b.checked
    }
  }

  function giveCanvas(name) {
    if (!worker) return
    const el = [...root.querySelectorAll('canvas')].find((c) => c.getAttribute('data-canvas') === name)
    if (!el || transferred.has(el) || !el.transferControlToOffscreen) {
      worker.postMessage({ t: 'canvas', name, error: el ? '这块画布已经交出去了，或浏览器不支持后台绘图' : '找不到这块画布' })
      return
    }
    const width = el.clientWidth
    const height = el.clientHeight
    const canvas = el.transferControlToOffscreen()
    transferred.add(el)
    worker.postMessage({ t: 'canvas', name, canvas, width, height, ratio: devicePixelRatio || 1 }, [canvas])
  }

  // ---- 交互：带 data-action 的元素 ----

  const actionTarget = (event) => {
    if (!event.isTrusted || annotating || !worker) return null
    const el = event.target instanceof Element ? event.target.closest('[data-action]') : null
    return el && root.contains(el) ? el : null
  }

  function emit(el) {
    lastActionAt = Date.now()
    const dataset = {}
    for (const key of Object.keys(el.dataset)) if (key !== 'action') dataset[key] = el.dataset[key]
    worker.postMessage({
      t: 'action',
      action: el.dataset.action,
      value: 'value' in el ? `${el.value}` : undefined,
      checked: 'checked' in el ? el.checked === true : undefined,
      dataset,
    })
  }

  root.addEventListener('click', (event) => {
    const el = actionTarget(event)
    // 表单控件走 change / input，这里只管按钮之类
    if (el && !['input', 'select', 'textarea'].includes(el.localName)) emit(el)
  })
  root.addEventListener('change', (event) => {
    const el = actionTarget(event)
    if (el) emit(el)
  })
  root.addEventListener('input', (event) => {
    const el = actionTarget(event)
    const textual = el && (el.localName === 'textarea' || (el.localName === 'input' && TEXTUAL.has(el.type)))
    if (!textual) return
    clearTimeout(inputTimer)
    inputTimer = setTimeout(() => worker && emit(el), 250)
  })

  // ---- 批注：点哪儿就报哪儿，不触发小组件自己的交互 ----

  let hovered = null
  const clearHover = () => {
    if (hovered) hovered.removeAttribute('data-nsp-hover')
    hovered = null
  }
  function setAnnotating(on) {
    annotating = on
    document.documentElement.toggleAttribute('data-annotating', on)
    clearHover()
  }
  addEventListener(
    'click',
    (event) => {
      if (!annotating || !event.isTrusted) return
      event.preventDefault()
      event.stopPropagation()
      const el = event.target instanceof Element ? event.target : null
      if (!el || !root.contains(el)) return
      toHost({ type: 'picked', target: describe(el), excerpt: (el.textContent || '').trim().slice(0, 80) })
    },
    true,
  )
  addEventListener(
    'mouseover',
    (event) => {
      if (!annotating) return
      clearHover()
      if (event.target instanceof Element && root.contains(event.target) && event.target !== root) {
        hovered = event.target
        hovered.setAttribute('data-nsp-hover', '')
      }
    },
    true,
  )

  function describe(el) {
    const parts = []
    for (let n = el; n && n !== root && parts.length < 6; n = n.parentElement) {
      let part = n.localName
      const classes = (n.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 2)
      if (classes.length) part += `.${classes.join('.')}`
      const siblings = n.parentElement ? [...n.parentElement.children].filter((c) => c.localName === n.localName) : []
      if (siblings.length > 1) part += `:nth-of-type(${siblings.indexOf(n) + 1})`
      parts.unshift(part)
    }
    return parts.join(' > ')
  }

  function applyTheme(theme) {
    if (!theme || typeof theme !== 'object') return
    const style = document.documentElement.style
    for (const key of Object.keys(theme)) {
      const value = theme[key]
      if (/^--[a-z-]+$/.test(key) && typeof value === 'string' && value.length < 120 && safeValue(value)) {
        style.setProperty(key, value)
      }
    }
    if (theme.scheme === 'dark' || theme.scheme === 'light') style.colorScheme = theme.scheme
  }
})()
