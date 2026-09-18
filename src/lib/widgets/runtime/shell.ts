import preludeSource from './prelude.js?raw'
import shimSource from './shim.js?raw'
import baseCss from './base.css?raw'

const PRELUDE_SLOT = "/*@@PRELUDE@@*/ ''"

/**
 * 沙箱文档的 CSP。脚本按哈希放行，于是主线程上只可能跑外壳自己那段；
 * blob worker 会继承这份策略，所以模型代码同样没有网络、没有 eval。
 * `webrtc` 在不认识它的浏览器里会被忽略——模型代码本来也碰不到主线程。
 */
function policy(hash: string): string {
  return [
    "default-src 'none'",
    `script-src 'sha256-${hash}'`,
    'worker-src blob:',
    'child-src blob:',
    "frame-src 'none'",
    "style-src 'unsafe-inline'",
    'img-src data: blob:',
    'font-src data:',
    "connect-src 'none'",
    "media-src 'none'",
    "object-src 'none'",
    "manifest-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "require-trusted-types-for 'script'",
    'trusted-types nestudy-widget',
    "webrtc 'block'",
  ].join('; ')
}

/** 小组件只存自己的代码，外壳每次现拼——修外壳的 bug，存量小组件一起修好 */
let shell: Promise<string> | null = null

export function widgetShell(): Promise<string> {
  shell ??= build()
  return shell
}

async function build(): Promise<string> {
  if (!shimSource.includes(PRELUDE_SLOT)) throw new Error('沙箱外壳缺少 PRELUDE 插槽')
  const prelude = preludeSource.trim().replace(/;+$/, '')
  // `<` 转义掉，prelude 里就不可能凑出 </script>；换行统一成 \n，否则浏览器算出的哈希对不上
  const inlined = JSON.stringify(prelude).replace(/</g, '\\u003c')
  const script = shimSource.replace(PRELUDE_SLOT, () => inlined).replace(/\r\n?/g, '\n')
  if (/<\/script/i.test(script) || /<\/style/i.test(baseCss)) throw new Error('沙箱外壳里出现了结束标签')

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(script))
  const hash = btoa(String.fromCharCode(...new Uint8Array(digest)))
  return (
    '<!doctype html><html><head>' +
    `<meta http-equiv="Content-Security-Policy" content="${policy(hash)}">` +
    '<meta http-equiv="x-dns-prefetch-control" content="off">' +
    '<meta name="referrer" content="no-referrer">' +
    `<style>${baseCss}</style>` +
    `</head><body><div id="root"></div><script>${script}</script></body></html>`
  )
}
