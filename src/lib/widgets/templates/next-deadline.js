// 下一个截止：倒数天数 + 一圈随日期收拢的环（三十天为一圈）
const KINDS = ['deadline', 'application', 'exam']
let ring = null
let target = null

function draw() {
  if (!ring || !target) return
  const { ctx, size } = ring
  const theme = widget.theme
  const r = size / 2 - size * 0.08
  const left = Math.max(0, Math.min(30, target.days)) / 30
  ctx.clearRect(0, 0, size, size)
  ctx.lineWidth = size * 0.08
  ctx.lineCap = 'round'
  ctx.strokeStyle = theme['--border'] || '#ddd'
  ctx.beginPath()
  ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = target.days <= 3 ? theme['--danger'] || '#c62828' : theme['--accent'] || '#2f5bd3'
  ctx.beginPath()
  ctx.arc(size / 2, size / 2, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left)
  ctx.stroke()
}

async function ensureRing() {
  if (ring) return
  try {
    const { canvas, width, height, ratio } = await widget.canvas('ring')
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    ring = { ctx: canvas.getContext('2d'), size: Math.min(canvas.width, canvas.height) }
  } catch {
    ring = null
  }
}

widget.onData((data) => {
  const next = (data.events || [])
    .filter((e) => e.kind === 'short' && KINDS.includes(e.category) && widget.daysUntil(e.startDate) >= 0)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0]
  if (!next) {
    target = null
    ring = null
    widget.render('<p class="empty">近期没有截止或考试</p>')
    return
  }
  target = { days: widget.daysUntil(next.startDate) }
  widget.render(
    '<div class="row" style="flex-wrap:nowrap;gap:14px">' +
      '<canvas data-canvas="ring" style="width:84px;height:84px;flex:none"></canvas>' +
      '<div class="stack" style="gap:2px"><span class="mono muted">还有</span>' +
      '<span class="big num">' + (target.days === 0 ? '今天' : target.days + ' 天') + '</span>' +
      '<span>' + widget.escape(next.title) + '</span>' +
      '<span class="num muted">' + next.startDate + '</span></div></div>',
  )
  ensureRing().then(draw)
})
