/**
 * 文件栏里的数学符号（M6h）：点一下复制它的 LaTeX 代码。
 *
 * 收录标准是**只加载 amsmath、amssymb 就编得过**（两份比赛预设和基础骨架都加载了这两个）。
 * KaTeX 认、LaTeX 不认的一个不收（\R、\degree、\coloneqq、\bm、\oiint……）：按钮上排得出来，
 * 贴进论文却编不过，学生会以为是论文坏了。线上验证把这里的全部代码写进一篇文档，用两个引擎各编一次。
 *
 * 复制的是代码本身，不自动加 $：贴到哪儿（行内、equation、align）由学生定。
 * 结构类复制空壳（\frac{}{}），按钮上用 □ 画出要填的地方。
 *
 * 和聊天输入框的 MATH_GROUPS（src/components/chat/math-input.ts）不是一回事：那边往 Markdown 里插片段、自动补 $。
 */

export interface MathSymbol {
  /** 复制的代码 */
  code: string
  /** 按钮上排的样子；缺省就排 code */
  preview?: string
  /** 悬停提示里的名字 */
  name?: string
  /** 要额外加载的宏包 */
  pkg?: 'amsmath' | 'amssymb'
  /** 占两格：分式、矩阵这类 */
  wide?: boolean
}

export interface SymbolGroup {
  name: string
  items: MathSymbol[]
}

/** 一串只有代码的：用空格隔开 */
const codes = (list: string): MathSymbol[] => list.split(' ').map((code) => ({ code }))

export const SYMBOL_GROUPS: SymbolGroup[] = [
  {
    name: '希腊字母',
    items: [
      ...codes(
        '\\alpha \\beta \\gamma \\delta \\epsilon \\varepsilon \\zeta \\eta \\theta \\vartheta \\iota \\kappa \\lambda \\mu \\nu \\xi \\pi \\rho \\sigma \\tau \\upsilon \\phi \\varphi \\chi \\psi \\omega',
      ),
      ...codes('\\Gamma \\Delta \\Theta \\Lambda \\Xi \\Pi \\Sigma \\Upsilon \\Phi \\Psi \\Omega'),
    ],
  },
  {
    name: '运算',
    items: [
      { code: '\\pm', name: '正负' },
      { code: '\\mp', name: '负正' },
      { code: '\\times', name: '乘' },
      { code: '\\div', name: '除' },
      { code: '\\cdot', name: '点乘' },
      { code: '\\circ', name: '复合' },
      { code: '\\ast' },
      { code: '\\star' },
      { code: '\\bullet' },
      { code: '\\oplus' },
      { code: '\\otimes' },
    ],
  },
  {
    name: '关系',
    items: [
      { code: '\\neq', name: '不等于' },
      { code: '\\approx', name: '约等于' },
      { code: '\\equiv', name: '恒等于' },
      { code: '\\sim', name: '服从、同阶' },
      { code: '\\simeq' },
      { code: '\\cong', name: '全等' },
      { code: '\\propto', name: '正比于' },
      { code: '\\leq', name: '小于等于' },
      { code: '\\geq', name: '大于等于' },
      { code: '\\leqslant', name: '小于等于（国标写法）', pkg: 'amssymb' },
      { code: '\\geqslant', name: '大于等于（国标写法）', pkg: 'amssymb' },
      { code: '\\ll', name: '远小于' },
      { code: '\\gg', name: '远大于' },
      { code: '\\prec' },
      { code: '\\succ' },
      { code: '\\perp', name: '垂直' },
      { code: '\\parallel', name: '平行' },
      { code: '\\mid', name: '整除、条件' },
    ],
  },
  {
    name: '箭头',
    items: [
      { code: '\\to', name: '趋于' },
      { code: '\\gets' },
      { code: '\\leftrightarrow' },
      { code: '\\Rightarrow', name: '推出' },
      { code: '\\Leftarrow' },
      { code: '\\Leftrightarrow', name: '等价' },
      { code: '\\implies', name: '推出（长箭头）', pkg: 'amsmath', wide: true },
      { code: '\\iff', name: '当且仅当', wide: true },
      { code: '\\mapsto', name: '映射到' },
      { code: '\\longrightarrow' },
      { code: '\\uparrow' },
      { code: '\\downarrow' },
      { code: '\\nearrow' },
      { code: '\\searrow' },
      { code: '\\rightleftharpoons', name: '可逆' },
    ],
  },
  {
    name: '集合与逻辑',
    items: [
      { code: '\\in', name: '属于' },
      { code: '\\notin', name: '不属于' },
      { code: '\\ni' },
      { code: '\\subset', name: '真子集' },
      { code: '\\subseteq', name: '子集' },
      { code: '\\supset' },
      { code: '\\supseteq' },
      { code: '\\cup', name: '并' },
      { code: '\\cap', name: '交' },
      { code: '\\setminus', name: '差' },
      { code: '\\emptyset', name: '空集' },
      { code: '\\varnothing', name: '空集', pkg: 'amssymb' },
      { code: '\\forall', name: '任意' },
      { code: '\\exists', name: '存在' },
      { code: '\\nexists', name: '不存在', pkg: 'amssymb' },
      { code: '\\neg', name: '非' },
      { code: '\\land', name: '且' },
      { code: '\\lor', name: '或' },
      { code: '\\therefore', name: '所以', pkg: 'amssymb' },
      { code: '\\because', name: '因为', pkg: 'amssymb' },
      { code: '\\mathbb{R}', name: '实数集', pkg: 'amssymb' },
      { code: '\\mathbb{N}', name: '自然数集', pkg: 'amssymb' },
      { code: '\\mathbb{Z}', name: '整数集', pkg: 'amssymb' },
      { code: '\\mathbb{Q}', name: '有理数集', pkg: 'amssymb' },
      { code: '\\mathbb{C}', name: '复数集', pkg: 'amssymb' },
    ],
  },
  {
    name: '求和与积分',
    items: [
      { code: '\\sum', preview: '\\displaystyle\\sum', name: '求和' },
      { code: '\\prod', preview: '\\displaystyle\\prod', name: '连乘' },
      { code: '\\int', preview: '\\displaystyle\\int', name: '积分' },
      { code: '\\iint', preview: '\\displaystyle\\iint', name: '二重积分', pkg: 'amsmath' },
      { code: '\\iiint', preview: '\\displaystyle\\iiint', name: '三重积分', pkg: 'amsmath' },
      { code: '\\oint', preview: '\\displaystyle\\oint', name: '环路积分' },
      { code: '\\bigcup', preview: '\\displaystyle\\bigcup', name: '并（大）' },
      { code: '\\bigcap', preview: '\\displaystyle\\bigcap', name: '交（大）' },
      { code: '\\sum_{}^{}', preview: '\\displaystyle\\sum_{i=1}^{n}', name: '带上下限的求和', wide: true },
      { code: '\\int_{}^{}', preview: '\\displaystyle\\int_{a}^{b}', name: '定积分', wide: true },
      { code: '\\lim_{}', preview: '\\displaystyle\\lim_{x \\to 0}', name: '极限', wide: true },
      { code: '\\max', name: '最大值', wide: true },
      { code: '\\min', name: '最小值', wide: true },
      { code: '\\sup', name: '上确界', wide: true },
      { code: '\\inf', name: '下确界', wide: true },
      { code: '\\arg\\max', name: '取到最大值的自变量', wide: true },
      { code: '\\arg\\min', name: '取到最小值的自变量', wide: true },
    ],
  },
  {
    name: '函数',
    items: [
      ...codes('\\sin \\cos \\tan \\ln \\log \\exp').map((item) => ({ ...item, wide: true })),
      ...codes('\\arcsin \\arccos \\arctan').map((item) => ({ ...item, wide: true })),
      { code: '\\det', name: '行列式', wide: true },
    ],
  },
  {
    name: '结构',
    items: [
      // 分式一类用 \displaystyle 排：行内的分式在按钮里小得看不清
      { code: '\\frac{}{}', preview: '\\displaystyle\\frac{\\square}{\\square}', name: '分式', wide: true },
      { code: '\\sqrt{}', preview: '\\sqrt{\\square}', name: '根号', wide: true },
      { code: '\\sqrt[]{}', preview: '\\sqrt[\\square]{\\square}', name: 'n 次根号', wide: true },
      { code: '^{}', preview: '\\square^{\\square}', name: '上标' },
      { code: '_{}', preview: '\\square_{\\square}', name: '下标' },
      { code: '_{}^{}', preview: '\\square_{\\square}^{\\square}', name: '上下标', wide: true },
      {
        code: '\\frac{\\mathrm{d}}{\\mathrm{d}t}',
        preview: '\\displaystyle\\frac{\\mathrm{d}}{\\mathrm{d}t}',
        name: '导数',
        wide: true,
      },
      {
        code: '\\frac{\\partial}{\\partial x}',
        preview: '\\displaystyle\\frac{\\partial}{\\partial x}',
        name: '偏导数',
        wide: true,
      },
      { code: '\\hat{}', preview: '\\hat{x}', name: '估计值' },
      { code: '\\bar{}', preview: '\\bar{x}', name: '均值' },
      { code: '\\tilde{}', preview: '\\tilde{x}' },
      { code: '\\vec{}', preview: '\\vec{v}', name: '向量' },
      { code: '\\dot{}', preview: '\\dot{x}', name: '对时间求导' },
      { code: '\\ddot{}', preview: '\\ddot{x}', name: '二阶导' },
      { code: '\\overline{}', preview: '\\overline{AB}', name: '上划线', wide: true },
      { code: '\\mathbf{}', preview: '\\mathbf{x}', name: '粗体（向量、矩阵）' },
      { code: '\\boldsymbol{}', preview: '\\boldsymbol{\\alpha}', name: '粗体希腊字母', pkg: 'amsmath' },
      { code: '\\mathrm{}', preview: '\\mathrm{d}', name: '正体' },
      { code: '\\mathcal{}', preview: '\\mathcal{L}', name: '花体' },
      { code: '\\text{}', preview: '\\text{abc}', name: '公式里写文字', pkg: 'amsmath', wide: true },
      { code: '\\binom{}{}', preview: '\\displaystyle\\binom{n}{k}', name: '组合数', pkg: 'amsmath', wide: true },
      {
        code: '\\begin{pmatrix}  &  \\\\  &  \\end{pmatrix}',
        preview: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}',
        name: '矩阵',
        pkg: 'amsmath',
        wide: true,
      },
      {
        code: '\\begin{vmatrix}  &  \\\\  &  \\end{vmatrix}',
        preview: '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}',
        name: '行列式',
        pkg: 'amsmath',
        wide: true,
      },
      {
        code: '\\begin{cases}  \\\\  \\end{cases}',
        preview: '\\begin{cases} x=1 \\\\ y=2 \\end{cases}',
        name: '方程组、分段函数',
        pkg: 'amsmath',
        wide: true,
      },
    ],
  },
  {
    name: '括号',
    items: [
      { code: '\\left(  \\right)', preview: '\\left( \\square \\right)', name: '跟着内容变高的圆括号', wide: true },
      { code: '\\left[  \\right]', preview: '\\left[ \\square \\right]', name: '跟着内容变高的方括号', wide: true },
      { code: '\\left\\{  \\right\\}', preview: '\\left\\{ \\square \\right\\}', name: '跟着内容变高的花括号', wide: true },
      { code: '\\left|  \\right|', preview: '\\left| x \\right|', name: '绝对值', wide: true },
      { code: '\\left\\|  \\right\\|', preview: '\\left\\| x \\right\\|', name: '范数', wide: true },
      { code: '\\langle  \\rangle', preview: '\\langle x \\rangle', name: '内积、均值', wide: true },
      { code: '\\lfloor  \\rfloor', preview: '\\lfloor x \\rfloor', name: '向下取整', wide: true },
      { code: '\\lceil  \\rceil', preview: '\\lceil x \\rceil', name: '向上取整', wide: true },
    ],
  },
  {
    name: '其他',
    items: [
      { code: '\\infty', name: '无穷' },
      { code: '\\partial', name: '偏导' },
      { code: '\\nabla', name: '梯度' },
      { code: '\\ldots', name: '省略号' },
      { code: '\\cdots', name: '居中的省略号' },
      { code: '\\vdots' },
      { code: '\\ddots' },
      { code: '^{\\circ}', preview: '90^{\\circ}', name: '度', wide: true },
      { code: '\\angle', name: '角' },
      { code: '\\triangle', name: '三角形' },
      { code: '\\square', pkg: 'amssymb' },
      { code: '\\ell' },
      { code: '\\hbar' },
      { code: '\\%', name: '百分号' },
      { code: '\\quad', preview: 'a \\quad b', name: '空一段', wide: true },
    ],
  },
]

/** 悬停提示：名字、代码、要加载的宏包 */
export function symbolHint(item: MathSymbol): string {
  const name = item.name ? `${item.name}　` : ''
  const pkg = item.pkg ? `（要 \\usepackage{${item.pkg}}）` : ''
  return `${name}${item.code}${pkg}`
}

/**
 * 线上验证用：把全部代码写进一篇只加载 amsmath、amssymb 的文档，一个符号一行。
 * 编不过的时候，日志里的行号对得上是哪一个
 */
export function symbolsDocument(): string {
  const lines = ['\\documentclass{article}', '\\usepackage{amsmath,amssymb}', '\\begin{document}']
  for (const group of SYMBOL_GROUPS) {
    lines.push(`% ${group.name}`)
    for (const item of group.items) lines.push(`$${item.code}$\\par`)
  }
  lines.push('\\end{document}', '')
  return lines.join('\n')
}
