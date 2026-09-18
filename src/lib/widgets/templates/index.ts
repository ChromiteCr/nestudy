import type { WidgetSource } from '@/types'
import week from './week.js?raw'
import nextDeadline from './next-deadline.js?raw'
import scratch from './scratch.js?raw'
import applications from './applications.js?raw'
import ongoing from './ongoing.js?raw'
import takeaways from './takeaways.js?raw'
import mainline from './mainline.js?raw'
import recentLong from './recent-long.js?raw'

export interface TemplateWidget {
  title: string
  sources: WidgetSource[]
  code: string
  w: number
  h: number
}

export interface WidgetTemplate {
  id: string
  name: string
  summary: string
  widgets: TemplateWidget[]
}

/**
 * 空看板上给的起点。**只在学生点了之后才放上去**——
 * 看板上该摆什么是他的事，模板只是省掉第一次对话。
 * 模板代码与模型写的走同一个沙箱，没有特权。
 */
export const TEMPLATES: WidgetTemplate[] = [
  {
    id: 'week',
    name: '本周',
    summary: '接下来七天的事、最近一个截止、随手记',
    widgets: [
      { title: '接下来七天', sources: ['events'], code: week, w: 5, h: 8 },
      { title: '下一个截止', sources: ['events'], code: nextDeadline, w: 4, h: 3 },
      { title: '随手记', sources: [], code: scratch, w: 4, h: 5 },
    ],
  },
  {
    id: 'applications',
    name: '申请季',
    summary: '各校截止按北京时间排开，材料进度一行看完',
    widgets: [
      { title: '申请清单', sources: ['applications'], code: applications, w: 8, h: 7 },
      { title: '下一个截止', sources: ['events'], code: nextDeadline, w: 4, h: 3 },
    ],
  },
  {
    id: 'looking-back',
    name: '经历回看',
    summary: '正在进行的经历，和你写下的「下次会怎么做」',
    widgets: [
      { title: '正在进行', sources: ['events'], code: ongoing, w: 6, h: 6 },
      { title: '我写下的原话', sources: ['artifacts'], code: takeaways, w: 6, h: 6 },
    ],
  },
  {
    id: 'mainline',
    name: '主线',
    summary: '你自己写的主线，和最近记下的长期经历',
    widgets: [
      { title: '我的主线', sources: ['profile'], code: mainline, w: 6, h: 4 },
      { title: '最近记下的长期经历', sources: ['events'], code: recentLong, w: 6, h: 5 },
    ],
  },
]
