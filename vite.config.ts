import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * pdf.js 画中文要的 cMap 和标准字体（S17b，随教程练习框从 nes modeling 搬来，见 src/lib/paper/pdfjs-assets.ts）。
 * 没有它们，XeLaTeX 编出来的 PDF 在站里预览时汉字整个不画。
 *
 * 开发时把 /pdfjs/<目录>/<文件> 映射到 node_modules/pdfjs-dist 里；构建时原样拷进 dist/pdfjs/。
 * 不往仓库里放一份：这两个目录要和 pdfjs-dist 的版本对得上，升级 pdf.js 时自然跟着换。
 */
function pdfjsAssets(): Plugin {
  const root = path.resolve(__dirname, 'node_modules/pdfjs-dist')
  const dirs = ['cmaps', 'standard_fonts']
  return {
    name: 'pdfjs-assets',
    configureServer(server) {
      server.middlewares.use('/pdfjs', (req, res, next) => {
        const parts = decodeURIComponent((req.url ?? '').split('?')[0]!).split('/').filter(Boolean)
        const [dir, name, ...extra] = parts
        if (!dir || !name || extra.length > 0 || !dirs.includes(dir) || name.includes('..')) return next()
        const file = path.join(root, dir, name)
        if (!existsSync(file) || !statSync(file).isFile()) return next()
        res.setHeader('Content-Type', 'application/octet-stream')
        createReadStream(file).pipe(res)
      })
    },
    generateBundle() {
      for (const dir of dirs) {
        for (const name of readdirSync(path.join(root, dir))) {
          this.emitFile({ type: 'asset', fileName: `pdfjs/${dir}/${name}`, source: readFileSync(path.join(root, dir, name)) })
        }
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // 由服务器发（Caddy → /var/www/nestudy），根路径部署。
  // GitHub Pages 那条路已经退掉：前端和 relay 必须同源，否则要给一套刻意保持
  // 同源的后端开第一个 CORS 口子。发版方式见 deploy/setup.md。
  base: '/',
  server: {
    /**
     * 开发时把 `/api` 转到本机跑的 relay，**让线上和开发走同一条代码路径**——
     * 客户端里只有 `/api` 这一种写法，不做「开发写全地址、线上写相对路径」的分叉，
     * 分叉的那一版永远只在一边被测过。
     *
     * relay 是与 nes modeling 共用的那一个进程（账号、额度、skill 商店同一份）。
     * 想连线上的那台就 `RELAY_ORIGIN=https://nestudy.cn npm run dev`。
     */
    proxy: {
      // 论文协同走 WebSocket，在另一个进程（modeling-collab，8082；S17d 起学栖也用）。**必须排在 /api 前面**：
      // vite 按声明顺序匹配，排在后面的话协同请求会被 /api 那条吃掉、送到 relay，
      // 而 relay 不认 WebSocket 升级，编辑器看到的是「一直在重连」
      '/api/collab': {
        target: process.env.COLLAB_ORIGIN || 'http://127.0.0.1:8082',
        ws: true,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/collab/, ''),
      },
      '/api': {
        target: process.env.RELAY_ORIGIN || 'http://127.0.0.1:8081',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  plugins: [react(), tailwindcss(), pdfjsAssets()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
