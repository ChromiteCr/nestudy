// 申请清单：按截止日排，截止时刻换算成北京时间
const STATUS = { todo: '未开始', draft: '草稿', done: '完成' }

function offsetMinutes(instant, zone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(instant))
  const get = (type) => Number(parts.find((p) => p.type === type).value)
  return (Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second')) - instant) / 60000
}

function beijing(a) {
  try {
    const [y, m, d] = a.deadline.split('-').map(Number)
    const [hh, mm] = (a.deadlineTime || '23:59').split(':').map(Number)
    const wall = Date.UTC(y, m - 1, d, hh, mm)
    let instant = wall - offsetMinutes(wall, a.deadlineTimeZone) * 60000
    instant = wall - offsetMinutes(instant, a.deadlineTimeZone) * 60000
    return new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).format(new Date(instant))
  } catch {
    return a.deadline
  }
}

widget.onData((data) => {
  const apps = (data.applications || []).slice().sort((x, y) => x.deadline.localeCompare(y.deadline))
  if (!apps.length) {
    widget.render('<p class="empty">还没有申请记录</p>')
    return
  }
  const rows = apps.map((a) => {
    const days = widget.daysUntil(a.deadline)
    const materials = a.materials
      .map((m) => '<span class="tag"' + (m.status === 'done' ? ' style="opacity:.55"' : '') + '>' + widget.escape(m.label) + ' · ' + (STATUS[m.status] || m.status) + '</span>')
      .join(' ')
    return (
      '<tr><td><strong>' + widget.escape(a.schoolName) + '</strong> <span class="tag">' + widget.escape(a.track) + '</span>' +
      (materials ? '<div class="row" style="margin-top:4px;gap:4px">' + materials + '</div>' : '') + '</td>' +
      '<td class="num' + (days >= 0 && days <= 7 ? ' danger' : ' muted') + '" style="white-space:nowrap">北京 ' + beijing(a) +
      '<div>' + (days < 0 ? '已截止' : days === 0 ? '今天' : '还有 ' + days + ' 天') + '</div></td></tr>'
    )
  })
  widget.render('<table><tbody>' + rows.join('') + '</tbody></table>')
})
