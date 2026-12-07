---
id: math
part: 3
title: 公式：从行内到优化模型
summary: 行内与行间公式、编号引用、多行对齐、矩阵，写出论文里的优化模型和微分方程组
readers: 论文手, 建模手
updatedAt: 2026-12-08
---

建模论文的主体是模型，模型落到纸上就是公式：评价体系里的加权求和，优化模型的目标和约束，描述变化过程的微分方程。公式排得整齐、编号清楚，评委能顺着编号把整个模型读下来。下面每个代码框都能直接改，点「编译」看 PDF，改乱了点「还原」。

## 行内公式和行间公式

LaTeX 里的公式有两种放法。

**行内公式**（inline math）嵌在句子中间，用一对美元符号包起来，比如 `$x_i$`、`$\beta = 0.3$`。提到某个变量、写一个短等式时用它。

**行间公式**（display math）单独占一行并居中，用 `\[` 开头、`\]` 结尾。求和、分式、矩阵这些个子高的式子，还有后文要回头引用的式子，都放到行间。

同一个求和，两种模式排出来不一样：

$$
\textstyle\sum_{j=1}^{n} w_j x_j \qquad \displaystyle\sum_{j=1}^{n} w_j x_j
$$

左边是行内的样子，上下限挤在求和号右侧，免得把这一行的行距撑大；右边是行间的样子，上下限放在正上方和正下方。

```latex
The total score of a site is $S = \sum_{j=1}^{n} w_j x_j$, where $w_j$ is the weight of criterion $j$ and $x_j$ is the normalized score of the site on that criterion.

Written as a display, the same formula becomes
\[
  S = \sum_{j=1}^{n} w_j x_j .
\]
Compare where the limits of $\sum$ go in the two cases.
```

两件小事：

- 正文里出现的每个变量都要放进 `$...$`。直接打出来的 x 是正体，公式里的 $x$ 是斜体，同一个符号会被看成两样东西。
- 教程网页用 `$$...$$` 显示公式，那是给网页渲染器用的。在 .tex 文件里写行间公式请用 `\[...\]` 或下一节的 `equation`。`$$` 是 plain TeX 留下的老写法，前后的垂直间距和 amsmath 的环境不统一，`fleqn` 这类文档类选项对它也不起作用。

## 给公式编号：equation 与 `\eqref`

`equation` 环境就是「行间公式 + 自动编号」。article 文档类从 (1) 开始往下数，编号印在右侧。要在正文里引用，先在环境里放一个 `\label{eq:名字}`，再在正文里写 `\eqref{eq:名字}`，编译后就变成带括号的 (1)。中间插进一个新公式，后面的编号和所有引用会一起更新。手写的「(1)」做不到这一点。

`equation*`（带星号）不编号，效果和 `\[...\]` 相同。它来自 amsmath，练习框的片段前言和平台的 IMMC 预设都已经加载。

```latex
The weighted score of site $i$ is
\begin{equation}
  S_i = \sum_{j=1}^{n} w_j x_{ij},
  \label{eq:score}
\end{equation}
where $w_j$ is the weight of criterion $j$ and $x_{ij}$ is the normalized score of site $i$ on criterion $j$. The weights satisfy
\begin{equation*}
  \sum_{j=1}^{n} w_j = 1 .
\end{equation*}
We rank all candidate sites by Equation~\eqref{eq:score}.
```

几条用法：

- **名字带前缀。** 公式用 `eq:`，图用 `fig:`，表用 `tab:`，后面写意思，比如 `eq:score`、`eq:budget`。别起 `eq1`、`eq2` 这种名字：公式删删改改以后，`eq1` 指的可能已经是第 3 个式子。
- **`\eqref` 和 `\ref`。** `\ref{eq:score}` 只给出数字 1，`\eqref{eq:score}` 给出 (1)。公式编号习惯带括号，所以用 `\eqref`。
- **前面加 `Equation~`。** `~` 是不会断行的空格，保证「Equation」和「(1)」不被拆到两行。句首写 `Equation~\eqref{...}`，句中直接写 `\eqref{...}` 也行。
- **哪些要编号。** 后文会提到的式子、模型的核心式子都编号。只出现一次、后面不再提的推导步骤用 `equation*`。
- **编号带节号。** 想让编号跟着节走，排成 (2.1)、(2.2)，在导言区写 `\numberwithin{equation}{section}`，这是 amsmath 的命令。公式多的论文常这么做，全文统一一种就行。
- **显示成 (??)。** 说明引用没找到对应的 `\label`。平台用 latexmk 编译，会自动多编几遍把引用补上；如果一直是 (??)，检查两边的名字有没有拼错。

片段前言里还加载了 cleveref，`\cref{eq:score}` 会在编号前自动加上类型名。IMMC 预设没有加载它，在论文里用 `\eqref` 最省事。

## 多行公式：align、aligned、gather 和 cases

一个式子一行写不下，或者几个式子要排在一起，就用多行环境。它们都来自 amsmath。

### align：& 定对齐点，`\\` 换行

在每一行里放一个 `&`，所有行的 `&` 会排成一条竖线。最常见的放法是放在等号前面，写成 `&=`，这样各行的等号上下对齐。行尾写 `\\` 换到下一行。

`align` 给每一行都编号。某一行不想要编号，就在这一行的 `\\` 前面写 `\nonumber`（`\notag` 也行）。整组都不要编号，用 `align*`。

下面是成本和收入的两行推导（数字是示意）。第一行是一般形式，不需要编号；第二行代入数字后编号：

```latex
The cost and revenue of producing $q$ units are
\begin{align}
  C(q) &= F + c\,q \nonumber \\
       &= 2000 + 15q, \label{eq:cost} \\
  R(q) &= p\,q = 40q, \label{eq:revenue}
\end{align}
so the profit $\pi(q) = R(q) - C(q)$ follows from \eqref{eq:cost} and \eqref{eq:revenue}.
```

第二行开头没有 `C(q)`，直接从 `&=` 写起，等号照样和上一行对齐。连等推导都这么写。一个式子太长要断开时也类似：在加号或减号前换行，下一行以 `&\quad` 开头再接 `+ c\,q` 这样的剩余部分，续行会比上一行等号右边的内容再缩进一点。

### aligned：一组式子共用一个编号

有时几行式子是一个整体，比如一个方程组，只想给它一个编号。做法是在 `equation` 里套一个 `aligned`：对齐规则和 `align` 一样，编号只有一个，印在整组的垂直中间。

### gather：只居中，不对齐

几行式子之间没有对应关系，各自居中就好，用 `gather`（不编号用 `gather*`）。它不需要 `&`。

```latex
The system has one number as a whole:
\begin{equation}
  \begin{aligned}
    x + y  &= 10, \\
    2x - y &= 2.
  \end{aligned}
  \label{eq:system}
\end{equation}
Unrelated lines can simply be centred:
\begin{gather}
  N = S + I + R, \\
  R_0 = \beta / \gamma .
\end{gather}
```

### cases：分段函数

分段函数（piecewise function）用 `cases`。它写在等号右边，自动加上左侧的大括号。每一行用 `&` 分成两半：左边是取值，右边是条件。条件可以写成 `\text{if } t < t_0`，也可以只写 `t < t_0`，全文统一一种就好。

$$
w(t) =
\begin{cases}
  0, & t < t_0, \\
  \dfrac{t - t_0}{t_1 - t_0}, & t_0 \le t \le t_1, \\
  1, & t > t_1.
\end{cases}
$$

```latex
The penalty weight grows linearly between $t_0$ and $t_1$:
\begin{equation}
  w(t) =
  \begin{cases}
    0,                          & t < t_0, \\
    \dfrac{t - t_0}{t_1 - t_0}, & t_0 \le t \le t_1, \\
    1,                          & t > t_1.
  \end{cases}
  \label{eq:weight}
\end{equation}
```

`cases` 里的分式默认会被压小，上面用 `\dfrac` 把它撑回正常大小。片段前言里有 mathtools，它的 `dcases` 环境会让每一行都按行间公式的大小排；IMMC 预设里没有 mathtools，要用得先在导言区加载。

### 三个常见的坑

- **环境里有空行。** 公式环境里不能出现空行，会直接报错。想让代码看着松一点，就在空出来的那一行写一个 `%`。
- **最后一行也写了 `\\`。** 会多出一个空行，`align` 里还会多出一个空编号。最后一行行尾什么都不写。
- **`&` 写错地方。** `&` 只在 `align`、`aligned`、`cases`、矩阵这类环境里有意义。写进 `equation` 或 `\[...\]`，会报 `Misplaced alignment tab character &`。

## 常用写法速查

建模论文里最常出现的写法：

| 要写的 | 代码 | 效果 |
|---|---|---|
| 上标、下标 | `x_i^2`、`x_{ij}`、`e^{-\lambda t}` | $x_i^2$、$x_{ij}$、$e^{-\lambda t}$ |
| 分式 | `\frac{a}{b}`、`\dfrac{a}{b}` | $\frac{a}{b}$、$\dfrac{a}{b}$ |
| 根号 | `\sqrt{x}`、`\sqrt[3]{V}` | $\sqrt{x}$、$\sqrt[3]{V}$ |
| 求和、连乘 | `\sum_{i=1}^{n} x_i`、`\prod_{i=1}^{n} x_i` | $\sum_{i=1}^{n} x_i$、$\prod_{i=1}^{n} x_i$ |
| 积分 | `\int_{0}^{T} f(t)\,\mathrm{d}t` | $\int_{0}^{T} f(t)\,\mathrm{d}t$ |
| 极限 | `\lim_{n \to \infty} a_n` | $\lim_{n \to \infty} a_n$ |
| 导数 | `\frac{\mathrm{d}y}{\mathrm{d}t}`、`\dot{x}`、`y'` | $\frac{\mathrm{d}y}{\mathrm{d}t}$、$\dot{x}$、$y'$ |
| 偏导 | `\frac{\partial f}{\partial x}` | $\frac{\partial f}{\partial x}$ |
| 乘号 | `2 \cdot 3`、`3 \times 3` | $2 \cdot 3$、$3 \times 3$ |
| 希腊字母 | `\alpha`、`\beta`、`\lambda`、`\Delta` | $\alpha$、$\beta$、$\lambda$、$\Delta$ |
| 数集 | `\mathbb{R}^n`、`\mathbb{N}` | $\mathbb{R}^n$、$\mathbb{N}$ |
| 粗体向量 | `\bm{x}`、`\bm{\beta}` | $\bm{x}$、$\bm{\beta}$ |
| 估计值、均值 | `\hat{y}`、`\bar{x}`、`\tilde{p}` | $\hat{y}$、$\bar{x}$、$\tilde{p}$ |
| 取最大值的自变量 | `\operatorname*{arg\,max}_{x} f(x)` | $\operatorname*{arg\,max}_{x} f(x)$ |
| 公式里的文字 | `v_{\text{max}}`、`t_{\text{wait}}` | $v_{\text{max}}$、$t_{\text{wait}}$ |
| 自动变大的括号 | `\left( \frac{a}{b} \right)` | $\left( \frac{a}{b} \right)$ |

### 上下标和分式

上下标只管紧跟着的**一个**字符。`x^10` 会排成 $x^1 0$ 的样子，要写 `x^{10}`。下标里有两个字母时，`x_{ij}` 和 `x_{i,j}` 都常见；下标里出现 `j+1` 这种式子时加逗号更清楚，写成 `x_{i,j+1}`。

`\frac` 在行内会自动缩小，在行间是正常大小。`\dfrac` 强制按行间大小排，适合放在 `cases` 这类会把分式压小的地方。放在行内会把行距撑开，所以行内的简单分数写成 `$a/b$` 更好看。

### 求和、积分和极限

`\sum`、`\int`、`\lim` 的上下限都用 `_` 和 `^` 写。积分号后面的 `\,` 是一个小空格，把被积函数和 $\mathrm{d}t$ 隔开。微分里的 d 用 `\mathrm{d}` 排成正体是很常见的写法，斜体的 $dt$ 也有人用，全文统一即可。导数照同样的规则写：`\frac{\mathrm{d}S}{\mathrm{d}t}`。偏导用 `\partial`。

### 乘号

字母相乘直接并排写：`2\pi r`、`\beta S I`。需要显式乘号时，数和数相乘用 `\cdot`（$2 \cdot 3$），矩阵的阶数和向量叉乘用 `\times`（$3 \times 3$）。公式里别用 `*`，它在 LaTeX 里印出来就是一个星号。

### 希腊字母

小写是反斜杠加英文名：`\alpha`、`\beta`、`\lambda`。大写把首字母大写：`\Gamma`、`\Delta`、`\Sigma`、`\Omega`。和拉丁字母长得一样的大写希腊字母没有命令，`\Alpha` 会报错，直接写 `A`。有两组变体：`\epsilon` 和 `\varepsilon`，`\phi` 和 `\varphi`。挑一种，全文用同一种。

### 粗体向量、修饰符号和 argmax

向量和矩阵常用粗体：`\bm{x}`、`\bm{A}`。`\bm` 来自 bm 宏包，保持斜体，对希腊字母也有效（`\bm{\beta}`）。`\mathbf{x}` 印出来是正体，对小写希腊字母不起作用。

`\hat{y}` 常表示估计值或预测值，`\bar{x}` 表示平均值，`\tilde{p}` 表示修正后的量。要罩住几个字母时用宽版本：`\widehat{ABC}`、`\widetilde{xy}`。

$\arg\max$ 指「让函数取到最大值的那个自变量」，用 `\operatorname*{arg\,max}` 写。`\,` 在 arg 和 max 之间留一个小空格，星号让下标在行间公式里放到正下方。论文里多次用到的话，在导言区写一行 `\DeclareMathOperator*{\argmax}{arg\,max}`，之后直接写 `\argmax`。

### 公式里的文字和括号

公式里敲的空格会被忽略，字母一律排成斜体。要写英文单词，用 `\text{...}` 包起来：`v_{\text{max}}` 里的 max 是正体；`v_{max}` 会被读成 m、a、x 三个变量相乘。

括号里有分式或求和时，普通括号显得太矮。`\left(` 和 `\right)` 会按里面内容的高度自动放大，方括号和花括号同理：`\left[ ... \right]`、`\left\{ ... \right\}`。两点要注意：`\left` 和 `\right` 必须成对出现，只要一边时用 `\left.` 或 `\right.` 占位；它们不能被 `&` 或 `\\` 隔开，所以 `align` 里跨行的括号要改用手动定大小的 `\Bigl(` 和 `\Bigr)`。

```latex
Subscripts and superscripts: $x_i^2$, $x_{ij}$, $x_{i,j+1}$, $e^{-\lambda t}$.

Fractions: $\frac{a}{b}$ inline, $\dfrac{a}{b}$ forced large, or simply $a/b$.

Roots: $\sqrt{2}$ and $\sqrt[3]{V}$.

Sums, integrals and limits:
\[
  \sum_{i=1}^{n} x_i, \qquad
  \int_{0}^{T} f(t)\,\mathrm{d}t, \qquad
  \lim_{n \to \infty} \left( 1 + \frac{1}{n} \right)^{n} = e .
\]
Derivatives:
\[
  \frac{\mathrm{d}y}{\mathrm{d}t}, \qquad
  \frac{\mathrm{d}^2 y}{\mathrm{d}t^2}, \qquad
  \frac{\partial f}{\partial x}, \qquad
  \dot{x}, \qquad y' .
\]
```

```latex
Vectors and sets: $\bm{x} \in \mathbb{R}^n$, $\bm{\beta}$, and the upright $\mathbf{x}$.

Estimates and means: $\hat{y}_i$, $\bar{x}$, $\tilde{p}$, $\widehat{ABC}$.

Products: $2 \cdot 3 = 6$, a $3 \times 3$ matrix.

Words inside math: $v_{\text{max}}$ versus $v_{max}$.

\[
  \hat{\bm{\theta}} = \operatorname*{arg\,max}_{\bm{\theta} \in \Theta}
  \sum_{i=1}^{n} \ln f(x_i \mid \bm{\theta})
\]
\[
  T = \max \left\{ \frac{L}{v_{\text{walk}}},\ t_{\text{min}} \right\}
\]
```

## 矩阵：pmatrix、bmatrix 与判断矩阵

矩阵写在数学环境里。amsmath 提供几种外框：

| 环境 | 外框 | 常见用途 |
|---|---|---|
| `pmatrix` | 圆括号 | 一般矩阵、向量 |
| `bmatrix` | 方括号 | 一般矩阵 |
| `vmatrix` | 竖线 | 行列式 |
| `matrix` | 无 | 只排成方阵 |

写法和 `align` 类似：同一行的元素用 `&` 隔开，行尾 `\\` 换行。

层次分析法（Analytic Hierarchy Process, AHP）的判断矩阵（pairwise comparison matrix）是建模论文里最常见的矩阵。$a_{ij}$ 表示准则 $i$ 相对准则 $j$ 的重要程度，对角线全是 1，关于对角线对称的两个位置互为倒数。下面的数字是示意：

$$
A =
\begin{pmatrix}
  1 & 2 & 7 \\
  1/2 & 1 & 4 \\
  1/7 & 1/4 & 1
\end{pmatrix}
$$

```latex
Pairwise comparison matrix of three criteria (illustrative values):
\[
  A =
  \begin{pmatrix}
    1   & 2   & 7 \\
    1/2 & 1   & 4 \\
    1/7 & 1/4 & 1
  \end{pmatrix}.
\]
In general, $a_{ii} = 1$ and $a_{ji} = 1/a_{ij}$:
\[
  A = (a_{ij})_{n \times n} =
  \begin{bmatrix}
    1        & a_{12}   & \cdots & a_{1n} \\
    1/a_{12} & 1        & \cdots & a_{2n} \\
    \vdots   & \vdots   & \ddots & \vdots \\
    1/a_{1n} & 1/a_{2n} & \cdots & 1
  \end{bmatrix}.
\]
```

几个细节：

- **倒数写成 `1/2`。** 矩阵里的 `\frac{1}{2}` 会被排成小号字；换成 `\dfrac` 又会把行距撑得很开。判断矩阵里写 `1/2` 最清楚。
- **省略号。** 横向 `\cdots`，竖向 `\vdots`，斜向 `\ddots`。写 $n$ 阶矩阵的一般形式时三种都会用到。
- **代码按列对齐。** 用空格把 `&` 排成一列，编译结果不变，漏写的元素一眼就能看出来。
- **超过 10 列。** amsmath 的矩阵默认最多 10 列，多了会报 `Extra alignment tab has been changed to \cr`。在导言区写 `\setcounter{MaxMatrixCols}{20}` 可以放宽。

判断矩阵算出的权重向量和一致性检验结果，用表格列出更好读。

## 优化模型的标准写法

优化模型（optimization model）由三样东西组成：**决策变量**（decision variables），也就是你要定下来的量；**目标函数**（objective function），要最大化或最小化的量；**约束**（constraints），决策必须满足的条件。论文里的标准排法是：第一行写 max 或 min，下标写决策变量，后面跟目标函数；从第二行起是约束，第一条约束前面写 s.t.（subject to，意思是「满足」）。

拿一个选址问题举例：在 $n$ 个候选地点里选一些建服务站，地点 $i$ 能服务 $p_i$ 人，建站成本 $c_i$，总预算 $B$，$m$ 个区域每个至少要有一个站。$x_i = 1$ 表示在地点 $i$ 建站，$x_i = 0$ 表示不建。

$$
\begin{aligned}
\max_{\bm{x}} \quad & Z = \sum_{i=1}^{n} p_i x_i \\
\text{s.t.} \quad & \sum_{i=1}^{n} c_i x_i \le B, \\
& \sum_{i \in S_k} x_i \ge 1, \quad k = 1, \dots, m, \\
& x_i \in \{0, 1\}, \quad i = 1, \dots, n.
\end{aligned}
$$

排版的关键在 `&` 的位置：`\max_{\bm{x}} \quad &` 和 `\text{s.t.} \quad &`。`align` 的第一列右对齐、第二列左对齐，所以 max 和 s.t. 靠右贴齐，目标函数和所有约束从同一条竖线开始左对齐。没有 s.t. 的约束行直接以 `&` 开头。

```latex
\begin{align}
  \max_{\bm{x}} \quad & Z = \sum_{i=1}^{n} p_i x_i \label{eq:obj} \\
  \text{s.t.} \quad
    & \sum_{i=1}^{n} c_i x_i \le B, \label{eq:budget} \\
    & \sum_{i \in S_k} x_i \ge 1, \quad k = 1, \dots, m, \label{eq:cover} \\
    & x_i \in \{0, 1\}, \quad i = 1, \dots, n, \label{eq:binary}
\end{align}
where $S_k$ is the set of candidate sites in region $k$.
Objective~\eqref{eq:obj} maximizes the number of people served.
Constraint~\eqref{eq:budget} keeps the total cost within the budget $B$,
\eqref{eq:cover} requires at least one station in every region,
and \eqref{eq:binary} makes each $x_i$ a yes-or-no decision.
```

每行一个编号，正文就能逐条点名约束。下面几个习惯会让模型更好读：

- **下标写决策变量。** `\max_{\bm{x}}` 告诉读者在对谁优化。决策变量有好几组时写 `\max_{x_i,\, y_j}`。
- **每条约束都说明含义。** 模型后面用一两句话把每条约束翻译成大白话，像上面那样按编号逐条说。
- **不等号用 `\le`、`\ge`。** 别写 `<=`。「对所有 $i$」写成 `\quad i = 1, \dots, n` 或 `\forall i`。
- **集合的花括号要转义。** 写 `\{0, 1\}`。不加反斜杠的话，花括号会被当成分组符号，印不出来。

整个模型只想要一个编号时，换成 `equation` 套 `aligned`，`&` 的放法和上面完全一样，只是不能再单独引用某一条约束。约束少、正文不逐条讨论时用这种。

## 微分方程组：以 SIR 模型为例

描述「随时间变化」的模型常写成微分方程组（system of differential equations）。传染病的 SIR 模型把人群分成三类：易感者 $S$（susceptible）、感染者 $I$（infected）、康复者 $R$（recovered），三个方程描述三类人数怎么变：

$$
\begin{aligned}
\frac{\mathrm{d}S}{\mathrm{d}t} &= -\beta \frac{SI}{N}, \\
\frac{\mathrm{d}I}{\mathrm{d}t} &= \beta \frac{SI}{N} - \gamma I, \\
\frac{\mathrm{d}R}{\mathrm{d}t} &= \gamma I.
\end{aligned}
$$

常见的排法有两种。第一种用 `align`，每个方程一个编号，方便正文分别引用。第二种用 `\left\{` 加 `aligned` 再加 `\right.`，左边一个大括号把三个方程框成一组，整体只有一个编号。`\right.` 是一个看不见的右括号，专门用来和 `\left\{` 配对。

```latex
\begin{align}
  \frac{\mathrm{d}S}{\mathrm{d}t} &= -\beta \frac{SI}{N}, \label{eq:sir-s} \\
  \frac{\mathrm{d}I}{\mathrm{d}t} &= \beta \frac{SI}{N} - \gamma I, \label{eq:sir-i} \\
  \frac{\mathrm{d}R}{\mathrm{d}t} &= \gamma I, \label{eq:sir-r}
\end{align}
with $S(0) = S_0$, $I(0) = I_0$ and $R(0) = 0$.
Equation~\eqref{eq:sir-i} shows that the number of infected people grows while $\beta S / N > \gamma$.

The same system written with a left brace:
\begin{equation}
  \left\{
  \begin{aligned}
    \frac{\mathrm{d}S}{\mathrm{d}t} &= -\beta \frac{SI}{N}, \\
    \frac{\mathrm{d}I}{\mathrm{d}t} &= \beta \frac{SI}{N} - \gamma I, \\
    \frac{\mathrm{d}R}{\mathrm{d}t} &= \gamma I.
  \end{aligned}
  \right.
  \label{eq:sir}
\end{equation}
```

写微分方程时还要交代清楚这几件事：

- **初始条件。** 跟在方程后面写，可以接在正文里（如上），也可以作为方程组的最后一行。
- **自变量。** $S$、$I$、$R$ 都是时间的函数。第一次出现时写成 $S(t)$，后面为了简洁写 $S$，在符号说明里交代一句。
- **怎么解出来的。** 方程用数值方法求解时，在 Solution and Results 里写清用的方法和时间步长。公式部分只放模型本身。

## 公式之后：where、标点和单位

### 用 where 解释符号

公式里每个第一次出现的符号，都要在附近说明含义。英文论文的惯例是公式后紧跟一个小写的 where，接着往下解释。

这里有个排版细节。公式在句子中间，where 是同一个句子的后半句，不该首行缩进。LaTeX 里空一行表示开始新段落，新段落会缩进。所以 `\end{equation}` 和 `where` 之间**不要空行**。下面的框里两种都有，编译后对比 where 的位置：

```latex
In an M/M/1 queue, the expected waiting time in the queue is
\begin{equation}
  W_q = \frac{\lambda}{\mu(\mu - \lambda)},
  \label{eq:wait}
\end{equation}
where $\lambda$ is the arrival rate and $\mu$ is the service rate.

Now the same formula followed by a blank line:
\begin{equation}
  W_q = \frac{\lambda}{\mu(\mu - \lambda)},
\end{equation}

where this line starts a new paragraph and is indented by mistake.
```

符号多的模型，在 `sections/introduction.tex` 的 Notations 一节用表格集中列出，公式后的 where 只解释新出现的、或者最关键的几个。两处要一致：Notations 里写了 $\beta$ 是传染率，正文就别在别处拿 $\beta$ 表示别的东西。

### 公式里的标点

行间公式是句子的一部分，该有的标点要写进公式里：

- 公式后面接 where 或 and，公式末尾写逗号。
- 公式是句子的结尾，末尾写句号。
- `align` 多行时，每行末尾写逗号，最后一行写句号；后面还要接 where 的话，最后一行也写逗号。
- 行内公式的标点放在 `$` 外面：`$x = 1$.`，句号属于句子。

前面每个练习框都是这样加标点的，可以回头对照着看。有人习惯在句号前加 `\,` 留一点空隙，加不加都行。

### 单位：siunitx

数值带单位时，别直接写 `$3.5 m/s$`。数学模式里的 m 和 s 会排成斜体，读者会以为是质量 $m$ 和变量 $s$，数和单位之间也没有空隙。siunitx 宏包专门处理这件事：单位排成正体，数和单位之间自动留出合适的间距。

| 命令 | 用途 | 例子 |
|---|---|---|
| `\qty{数}{单位}` | 带单位的量 | `\qty{3.5}{\meter\per\second}` |
| `\SI{数}{单位}` | 同上，旧写法 | `\SI{3.5}{\meter\per\second}` |
| `\unit{单位}` | 只写单位 | `\unit{\kilo\meter\per\hour}` |
| `\num{数}` | 只写数，处理科学计数法和数位分组 | `\num{3.2e-4}` |
| `\qtyrange{数}{数}{单位}` | 一个范围 | `\qtyrange{10}{15}{\minute}` |

`\qty` 和 `\unit` 是 siunitx 第 3 版的命令，`\SI` 和 `\si` 是旧版命令，现在仍然保留，两种在平台上都能编译。单位用 `\meter`、`\second`、`\kilo\gram` 这类命令拼出来，`\per` 表示「每」。默认排成 $\mathrm{m\,s^{-1}}$ 这种负指数形式；想要斜线形式 m/s，写 `\sisetup{per-mode=symbol}`。

```latex
Walking speed: \SI{1.2}{\meter\per\second}, or with the newer command \qty{1.2}{\meter\per\second}.

A unit on its own: \unit{\kilo\meter\per\hour}. Plain numbers: \num{1234567} and \num{3.2e-4}.

Inside math: $v_{\text{walk}} = \qty{1.2}{\meter\per\second}$.

A range: \qtyrange{10}{15}{\minute}.

\sisetup{per-mode=symbol}
After switching the per-mode: \qty{1.2}{\meter\per\second} and \qty{60}{\kilo\meter\per\hour}.
```

框里的速度都是示意数字。

## 放进 IMMC 论文

### 公式写在哪

平台的 IMMC 预设里，模型写在 `sections/model.tex`，每一问一节，下面分 Model Overview、Model Construction、Solution and Results。公式集中在 Model Construction：先用一两句话说这一步要做什么，再给公式，紧跟 where 解释符号。全文的符号表放在 `sections/introduction.tex` 的 Notations。

`sections/letter.tex` 里的信写给题目指定的读者，他们多半不读公式。信里尽量不放公式，把公式算出来的结论翻成一句话，再给出可以照做的建议。

### 导言区要补的宏包

练习框的片段前言什么都带了。IMMC 预设的 `main.tex` 导言区有 amsmath 和 amssymb，**没有** bm 和 siunitx。在论文里直接用 `\bm` 或 `\qty`，编译会报 `Undefined control sequence`。在 `main.tex` 的导言区补上下面框里注释下方的四行。这个框是一份完整文档，用来演示导言区：

```latex
\documentclass[12pt]{article}
\usepackage[a4paper, margin=2.5cm]{geometry}
\usepackage{amsmath,amssymb}
% Not in the IMMC preset: add the four lines below to main.tex
\usepackage{bm}
\usepackage{siunitx}
\sisetup{per-mode=symbol}
\DeclareMathOperator*{\argmax}{arg\,max}

\begin{document}
\section{Model Construction}
The planner chooses the allocation
\begin{equation}
  \bm{x}^{\ast} = \argmax_{\bm{x} \in \mathcal{X}} \; U(\bm{x}),
  \label{eq:best}
\end{equation}
where $\mathcal{X}$ is the set of feasible allocations and $U$ is the utility function.
Pedestrians walk at \qty{1.2}{\meter\per\second} (an illustrative value).
\end{document}
```

`\sisetup` 那一行可选，看你们想要哪种单位样式。`\DeclareMathOperator*` 那一行只在论文里用到 argmax 时才需要。

### 查符号：「符号」面板

忘了某个符号的命令，论文页的文件栏里有「符号」面板：收了 180 个常用数学符号，点一下就复制它的 LaTeX 代码，粘进编辑器即可。面板里找不到的，到 [Detexify](https://detexify.kirelabs.org/classify.html) 用鼠标画出符号的样子，它会列出可能的命令。

### 公式常见报错

编译报错从「问题」标签的第一条看起，后面的报错多半是它的连锁反应。和公式有关的报错大多是下面几种：

| 报错 | 常见原因 |
|---|---|
| `Missing $ inserted.` | 在正文里用了 `_`、`^`、`\alpha` 这类只能在公式里用的东西；或者 `equation` 里有空行 |
| `Misplaced alignment tab character &.` | 在 `equation` 或 `\[...\]` 里写了 `&`；或者正文里的 & 没写成 `\&` |
| `Extra alignment tab has been changed to \cr.` | 一行里的 `&` 太多：`cases` 每行只能有一个，矩阵默认最多 10 列 |
| `Undefined control sequence.` | 命令拼错；或者用了没加载的宏包里的命令，比如在 IMMC 预设里直接写 `\bm` |
| `Missing \right. inserted.` | `\left(` 没有配对的 `\right)`，或者两者被 `&`、`\\` 隔开了 |

## 习题

四道题，每道改几行就能完成。

```exercise
title: 给公式编号，并在正文里引用它
起始代码里的公式用的是 `equation*`，正文里还手写了一个「(1)」。改成自动编号、自动引用的写法：

1. 把 `equation*` 改成 `equation`（`\begin` 和 `\end` 两处都要改）。
2. 在公式里加上 `\label{eq:score}`。
3. 把正文里手写的 `(1)` 换成 `\eqref{eq:score}`。
--- starter
The weighted score of site $i$ is
\begin{equation*}
  S_i = \sum_{j=1}^{n} w_j x_{ij},
\end{equation*}
where $w_j$ is the weight of criterion $j$ and $x_{ij}$ is the normalized score of site $i$ on criterion $j$.
Substituting the weights into (1) gives the final ranking.
--- answer
The weighted score of site $i$ is
\begin{equation}
  S_i = \sum_{j=1}^{n} w_j x_{ij},
  \label{eq:score}
\end{equation}
where $w_j$ is the weight of criterion $j$ and $x_{ij}$ is the normalized score of site $i$ on criterion $j$.
Substituting the weights into \eqref{eq:score} gives the final ranking.
--- check
source: \\begin\{equation\} | 把 equation* 改成 equation，公式才会有编号
source: \\label\{eq:score\} | 在公式里加上 \label{eq:score}
source: \\eqref\{eq:score\} | 正文里用 \eqref{eq:score} 引用这个公式
source-not: into \(1\) | 删掉手写的 (1)，编号交给 \eqref 生成
pdf: into(1)gives | 引用没有显示成 (1)：检查 \label 和 \eqref 里的名字是否一致
```

```exercise
title: 用 align 对齐目标函数和约束
起始代码用 `gather*` 排了一个选址模型，三行各自居中，目标函数和约束对不齐。改成 `align*`：在前两行的 `\quad` 后面各加一个 `&`，在第三行开头加一个 `&`，让目标函数和两条约束从同一条竖线开始。
--- starter
The station-location model is
\begin{gather*}
  \max_{\bm{x}} \quad Z = \sum_{i=1}^{n} p_i x_i \\
  \text{s.t.} \quad \sum_{i=1}^{n} c_i x_i \le B, \\
  x_i \in \{0, 1\}, \quad i = 1, \dots, n.
\end{gather*}
--- answer
The station-location model is
\begin{align*}
  \max_{\bm{x}} \quad & Z = \sum_{i=1}^{n} p_i x_i \\
  \text{s.t.} \quad & \sum_{i=1}^{n} c_i x_i \le B, \\
  & x_i \in \{0, 1\}, \quad i = 1, \dots, n.
\end{align*}
--- check
source: \\begin\{align\*?\} | 用 align* 环境（要编号就用 align）
source-not: \\begin\{gather | 把 gather* 换成 align*
source: \\text\{s\.t\.\}[^&\n]*& | s.t. 这一行也要有 &，放在 \quad 后面
source: \\max[^&\n]*& | 目标函数这一行也要有 &，放在 \quad 后面
source: ^\s*&\s*x_i | 第三行开头加 &，让 x_i 和上面两行从同一条竖线开始
```

```exercise
title: 用 cases 写分段函数
等待时间 $t$（分钟）越长，乘客满意度 $s(t)$ 越低（数字是示意）。起始代码把三段拆成了三个 `s(t) = ...`。把它改写成一个分段函数：只写一次 `s(t) =`，后面接 `cases` 环境，每行用 `&` 把取值和条件隔开。
--- starter
Passenger satisfaction drops as the waiting time $t$ (in minutes) grows:
\begin{gather*}
  s(t) = 1, \quad t \le 5, \\
  s(t) = 1 - 0.1(t - 5), \quad 5 < t \le 15, \\
  s(t) = 0, \quad t > 15.
\end{gather*}
--- answer
Passenger satisfaction drops as the waiting time $t$ (in minutes) grows:
\begin{equation}
  s(t) =
  \begin{cases}
    1,              & t \le 5, \\
    1 - 0.1(t - 5), & 5 < t \le 15, \\
    0,              & t > 15.
  \end{cases}
\end{equation}
--- check
source: \\begin\{cases\} | 用 cases 环境把三段放进一个大括号
source: s\(t\)\s*=\s*\\begin\{cases\} | 只写一次 s(t) =，后面直接接 \begin{cases}
source: \\begin\{cases\}[^&]*&[^&]*&[^&]*& | 三行都要用 & 把取值和条件隔开
source-not: s\(t\)\s*=[\s\S]*s\(t\)\s*= | s(t) = 只写一次，三段都放进同一个 cases
```

```exercise
title: 写一个 3 阶判断矩阵
三个准则两两比较的结果如下（示意数字）：$C_1$ 比 $C_2$ 重要，标度 3；$C_1$ 比 $C_3$ 重要，标度 5；$C_2$ 比 $C_3$ 重要，标度 2。起始代码只写了 $C_1$ 和 $C_2$ 的 2 阶矩阵。把它扩成 3 阶：补上第三列和第三行，对角线是 1，对称位置互为倒数。倒数沿用起始代码里 `1/3` 这种写法。
--- starter
Pairwise comparison of the criteria $C_1$, $C_2$ and $C_3$:
\[
  A =
  \begin{pmatrix}
    1   & 3 \\
    1/3 & 1
  \end{pmatrix}
\]
--- answer
Pairwise comparison of the criteria $C_1$, $C_2$ and $C_3$:
\[
  A =
  \begin{pmatrix}
    1   & 3   & 5 \\
    1/3 & 1   & 2 \\
    1/5 & 1/2 & 1
  \end{pmatrix}
\]
--- check
source: \\begin\{[pb]matrix\} | 用 pmatrix 或 bmatrix 写矩阵
source: 1\s*&\s*3\s*&\s*5 | 第一行应为 1、3、5
source: 1\/3\s*&\s*1\s*&\s*2 | 第二行应为 1/3、1、2
source: 1\/5\s*&\s*1\/2\s*&\s*1 | 第三行应为 1/5、1/2、1
```
