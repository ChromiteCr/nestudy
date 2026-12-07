---
id: immc-structure
part: 6
title: IMMC 论文结构与篇幅控制
summary: IMMC 论文的页面顺序、页数上限、各部分写法、超页删减和匿名检查
readers: 论文手
updatedAt: 2026-11-17
---

IMMC 论文最后交的是一个 PDF：第 1 页是摘要，接着是目录、信、正文，参考文献和附录排在后面。顺序和页数都有规定，超了页或者顺序排错，内容再好也要吃亏。平台的 IMMC 预设已经按规定把页面顺序排好了，你要做的是往里填内容，同时把篇幅守在上限以内。

## 页面顺序和页数上限

国际赛规定的顺序是：摘要页（Summary Sheet）→ 目录（Table of Contents）→ 信（Letter）→ 正文 → 参考文献（References）→ 附录（Appendix）→ AI 使用报告（AI Use Report）。中华赛区要求第 1 页必须是摘要，页数的算法也和国际赛不一样。下表按 2026 年两边的提交说明整理，规则每年可能改，以当年通知为准。

| 部分 | 国际赛 | 中华赛区 |
|---|---|---|
| 摘要页 | 第 1 页，占 1 页 | 第 1 页必须是摘要，算进 21 页 |
| 目录 | 1 页，算进 24 页 | 按算进 21 页处理 |
| 信 | 目录之后、正文之前，最多 2 页，算进 24 页 | 按算进 21 页处理 |
| 正文（图表都算） | 最多 20 页 | 和上面几项加起来不超过 21 页 |
| 参考文献 | 不算页数，放在正文之后 | 不算页数 |
| 附录 | 不算页数，放在参考文献之后 | 不算页数 |
| AI 使用报告 | 不算页数，放在最后 | 放在最后，页数怎么算看当年通知 |
| 合计 | 不超过 24 页 | 连摘要在内不超过 21 页 |

中华赛区写明不算页数的是附录和参考文献。目录、信这类页，表里一律按算进 21 页处理：两边上限不同时，拿不准就按更紧的算。

几个容易算错的地方：

- 国际赛的 24 页是分块算的。信只写了 1 页，省下的那 1 页也挪不到正文去，正文上限还是 20 页。
- 图和表都占页数。一张占半页的图，就是半页正文。
- 预设按国际赛的结构排。参加中华赛区时，如果目录 1 页、信 2 页，正文最多只剩 $21 - 1 - 1 - 2 = 17$ 页。正文写在 17 页以内、信守住 2 页，两边的上限都不会超。

国际赛对版面还有几条规定：字号不小于 12pt；A4 纸页边距不小于 1.5cm（Letter 纸不小于 0.6in）；每页顶上写队号（Team Control Number）和页码。预设的 `main.tex` 里已经写好 `\documentclass[12pt]{article}`、`margin=2.5cm`，页眉左边是 `Team \# \TeamNumber`，右边是 `Page \thepage\ of \pageref*{LastPage}`。你只需要在 `main.tex` 的队伍信息里，把 `\newcommand{\TeamNumber}{IMMC27000000}` 第二对花括号里的占位队号换成自己的，字号别往小了改。

语言和文件也有规定（以当年通知为准）。国际赛的论文用英文写。中华赛区中文、英文都可以，进国际评审的队伍要再交一份内容不变的英文版；交的是一个 PDF，不超过 17MB，文件名用队号。图多的论文导出 PDF 后看一眼文件大小，照片和截图先压小再传进 `figures/`。

## 每一部分写什么，写在哪个文件

预设把论文拆成几个文件，`main.tex` 只管导言区和页面顺序。它的主体是这样排的（下面去掉了原有注释，换成了说明；`\input` 读的是别的文件，所以只展示不编译）：

```text
\thispagestyle{empty}              % 第 1 页：摘要页，不带页眉
... 摘要页表头和论文标题 ...
\input{sections/summary}

\newpage
\tableofcontents                   % 第 2 页：目录

\input{sections/letter}            % 信；letter.tex 在注释下面先 \newpage

\newpage
\input{sections/introduction}      % 正文从这里开始
\input{sections/model}
\input{sections/analysis}

\newpage
\phantomsection
\addcontentsline{toc}{section}{References}
\bibliographystyle{unsrt}
\bibliography{references}          % 参考文献，条目写在 references.bib

\input{sections/appendix}          % 附录，最后一节是 AI Use Report
```

每一部分写什么、去哪个文件改，对照下表：

| 部分 | 写什么 | 预设里的位置 |
|---|---|---|
| Summary Sheet | 问题、方法、关键数字、结论，压在一页 | 表头在 `main.tex`，正文在 `sections/summary.tex` |
| 目录 | 自动生成，保证只占一页 | `main.tex` 里的 `\tableofcontents` |
| Letter | 写给题目指定的读者，讲结论和建议 | `sections/letter.tex` |
| Introduction | Problem Background、Restatement of the Problem、Our Work 三个小节 | `sections/introduction.tex` |
| Assumptions and Justifications | 每条假设紧跟理由，编号 A1、A2 | `sections/introduction.tex` |
| Notations | 符号、含义、单位三列的表 | `sections/introduction.tex` |
| 每问一节的模型 | Model Overview、Model Construction、Solution and Results | `sections/model.tex` |
| Sensitivity Analysis | 改动没把握的参数，看结论变不变 | `sections/analysis.tex` |
| Strengths and Weaknesses | 预设里是 Model Evaluation 下的 Strengths 和 Weaknesses and Further Improvements | `sections/analysis.tex` |
| Conclusion | 逐问回答题目 | `sections/analysis.tex` |
| References | 正文里 `\cite` 过的条目 | `references.bib` |
| Appendix | Source Code、Additional Data | `sections/appendix.tex` |
| AI Use Report | 用过哪些生成式 AI、问了什么、得到什么 | `sections/appendix.tex` 末尾 |

论文页文件栏里的「结构」会列出全文的章节目录，点一下编辑器和 PDF 都跳过去。查每一问的小节齐不齐，用它比翻 PDF 快。

### Introduction：三个小节各管一件事

**Problem Background** 用自己的话交代背景：这个问题为什么重要，现在是什么情况。用到的资料在句尾 `\cite`。半页左右就够，评委读过题目，大段复述背景只是在占页数。

**Restatement of the Problem** 把题目的要求改写成一条条要回答的问题，预设用 `itemize` 列出 Task 1、Task 2、Task 3。改写的价值在于说明你们怎么理解题目。题目说「给出建议」，你写成「在预算 x 以内，确定新增设施的数量和位置」，评委一眼就看出你们把问题落到了哪个能算的量上。整段照抄题目，等于白占地方。

**Our Work** 一段话加一张流程图，说清每一问用什么方法、前一问的结果怎么交给后一问。预设里放了一个占位方框，把画好的流程图传到 `figures/` 再换掉它。

### 假设和符号

预设的假设用 `enumerate` 编号成 **A1.**、**A2.**，每条下面一行 `\textit{Justification:}` 写理由。只写真正影响模型的假设，后文用到哪条就点名（如 by Assumption A2）。凑数的假设，比如「所有数据都准确」，读起来像在填空，删掉还能省地方。

Notations 是一张三线表：符号、含义、单位。只收全文反复出现的符号。只在一个公式里出现一次的，在公式下面当场解释就行。

### 每问一节

题目有几问，`sections/model.tex` 就写几节，标题形如 `Task 1: Name of the Model`。预设的第一节写好了三个小节：Model Overview 用一两段话讲思路、说明为什么选这个方法；Model Construction 写公式，每个符号当场解释；Solution and Results 讲怎么求解，结果用图表说话，再用一两句话解释结果意味着什么。后面几问照这个顺序补齐。每一问都按同一个顺序写，评委读到第三问时已经知道该去哪儿找结果。

### 检验、评价和结论

`sections/analysis.tex` 里有三节。灵敏度分析（Sensitivity Analysis）挑几个把握不大的参数，上下各变动一些（比如 $\pm 10\%$），看结论变不变，结果画成图或列成表。Model Evaluation 下面分 Strengths 和 Weaknesses and Further Improvements：优点写具体，「只用 x 组公开数据就能求解」比「模型简单易懂」有内容；缺点写诚实，并说清能怎么改进。Conclusion 逐问回答题目，数字和摘要页一致，可以写得比摘要完整。

## 正文 20 页怎么分

规则限的是正文的总页数。下面是一个建议分法，动笔前按它给每节定个页数，写的过程中哪一节超了，一眼就能看出来。

| 部分 | 建议页数（国际赛，20 页） | 建议页数（中华赛区，按 17 页） |
|---|---|---|
| Introduction | 1.5 | 1.5 |
| Assumptions and Justifications | 1 | 1 |
| Notations | 0.5 | 0.5 |
| 各问的模型（合计） | 12 | 10 |
| Sensitivity Analysis | 2 | 1 |
| Strengths and Weaknesses | 1 | 1 |
| Conclusion | 1 | 1 |
| 余量 | 1 | 1 |
| 合计 | 20 | 17 |

几点说明：

- 模型那一大块按各问的分量分。三问的题，核心那一问拿 5 页，另外两问各 3 到 4 页，比平均分更合理。
- 余量那 1 页先别动。最后两天要加图、改结果，篇幅只会往上涨。
- 引言和假设最容易写长。超过建议页数一半以上时，先回头删这两节，模型和结果的篇幅更值钱。

## 摘要页

摘要页是第 1 页，评委最先读到它。它要写给「没读过这道题的人」看：读完这一页，就该知道问题是什么、你们怎么做的、结论是什么。官方没规定摘要页的表头，预设顶上那一块（比赛名、Summary Sheet、队号、题目名）是模板自己排的，可以改。

正文按这个结构写：

1. 背景一两句，点明这篇论文回答什么问题。
2. 每一问一段，写三样东西：用了什么方法、关键的假设或数据、带数字的结果。
3. 最后一段写怎么检验的（灵敏度、误差、和实际数据对比），以及最主要的结论或建议。
4. 末尾一行关键词。

评委要看到方法加结果。「We built a model for Task 1.」这种句子等于没写；换成「For Task 1, we build a [method] model and find that [quantity] is x.」，一句话里就有了方法和数字。

下面是能直接改的骨架。方括号里换成你们的内容，x 换成真实结果：

```latex
\begin{center}
  {\large\bfseries International Mathematical Modeling Challenge 2027\par}
  \vspace{0.3em}
  {\large Summary Sheet\par}
  \vspace{0.5em}
  \begin{tabular}{rl}
    \textbf{Team Control Number:} & IMMC27000000 \\
    \textbf{Problem:} & Name of the Problem \\
  \end{tabular}
\end{center}
\noindent\rule{\textwidth}{0.8pt}

\begin{center}
  {\Large\bfseries Title of Our Solution\par}
\end{center}

[One or two sentences of background.] This paper answers [the main
question in one sentence].

\textbf{For Task 1}, we build a [method] model of [what it describes].
Using [data source], we estimate that [key quantity] is x [unit].

\textbf{For Task 2}, we extend the model by [what is added]. The results
show that [option A] beats [option B] by x\% in [measure].

\textbf{For Task 3}, we set up an optimization model that [objective]
subject to [constraints]. The best plan is to [action], which [effect,
with a number].

To test our models, we change [parameter] by $\pm 10\%$; [key result]
changes by less than x\%, so our conclusions are stable. We recommend
that [the main recommendation].

\vspace{1em}
\noindent\textbf{Keywords:} keyword one; keyword two; keyword three
```

写摘要页的几条习惯：

- **最后写。** 正文的结果定了，摘要里的数字才定得下来。
- **只能一页。** 超了就删句子，别缩字号。编译后看目录里 Letter 的页码，是 3 就说明摘要和目录各占一页。
- **数字三处一致。** 摘要、Conclusion、信里出现的同一个结果，数字要一模一样。改了正文的结果，三处一起改。
- **每段开头点明是哪一问。** 预设用 `\textbf{For Task 1}`，评委扫一眼就能对上号。

## 信

信放在目录之后、正文之前，最多 2 页。写给谁、写什么，每年的题目会写明。动笔前先想清楚这个读者是谁：他没读过你们的模型，也不打算读，他要的是能拿去用的结论。

写法：

- 第一句交代写信的目的，最好直接给出最主要的建议。
- 用一两段话说你们做了什么、发现了什么。用读者听得懂的话，少公式，多结论。
- 建议逐条列，每条带一个具体数字或做法，读者能照着执行。「在 x 个路口增设信号灯」比「优化交通布局」有用得多。
- 最后一两句交代主要局限：哪些情况变了，这些建议需要重新算。
- 落款只写队号，不写姓名、学校。

题目要的是备忘录（memo）或报告时，把标题、称呼和落款换成对应的格式。下面的骨架照预设 `letter.tex` 的结构写：

```latex
\section*{Letter}

\noindent Dear [the reader named in the problem],

\noindent We are writing to recommend [the main recommendation in one
sentence].

\noindent We compared x options using [data] and found that [finding,
with a number]. [One more sentence on what this means for the reader.]

\noindent We recommend that you:
\begin{enumerate}[leftmargin=*]
  \item Start with [action 1], because [reason, with a number].
  \item Then [action 2], because [reason].
\end{enumerate}

\noindent Our plan assumes [the key assumption]. If [condition] changes,
the numbers above should be updated.

\vspace{1em}
\noindent Sincerely,\\
Team \# IMMC27000000
```

预设的 `letter.tex` 开头是一段 `%` 注释，注释下面第一行是 `\newpage`，接着是 `\section*{Letter}` 和 `\addcontentsline{toc}{section}{Letter}`。`\newpage` 保证信从新的一页开始；`\section*` 不编号，信在目录里就不会占掉「1」这个号，Introduction 仍然是第 1 节。改文件时把这个 `\newpage` 误删了，信就会挤在目录那一页的下半截。

题目没要求写信：在 `main.tex` 里删掉 `\input{sections/letter}` 那一行，再删掉 `sections/letter.tex`。

```exercise
title: 让信从新的一页开始
下面的代码里，信紧跟在目录后面，和目录挤在同一页。在 `\section*{Letter}` 前面加一行，让信从新的一页开始，整份文档变成 4 页：摘要、目录、信、正文各占一页。
--- starter
\begin{center}
  {\Large\bfseries Title of Our Solution\par}
\end{center}
Summary text goes here.

\newpage
\tableofcontents

\section*{Letter}
\addcontentsline{toc}{section}{Letter}
\noindent Dear ...,

\noindent Our recommendations are ... .

\noindent Sincerely,\\
Team \# IMMC27000000

\newpage
\section{Introduction}
Text of the introduction.
--- answer
\begin{center}
  {\Large\bfseries Title of Our Solution\par}
\end{center}
Summary text goes here.

\newpage
\tableofcontents

\newpage
\section*{Letter}
\addcontentsline{toc}{section}{Letter}
\noindent Dear ...,

\noindent Our recommendations are ... .

\noindent Sincerely,\\
Team \# IMMC27000000

\newpage
\section{Introduction}
Text of the introduction.
--- check
source: \\\w*page\s*\\section\*\{Letter\} | 在 \section*{Letter} 紧挨着的上一行加 \newpage
min-pages: 4 | 编出来应该有 4 页：摘要、目录、信、正文各一页
```

## AI 使用报告

IMMC 允许谨慎使用生成式 AI（generative AI），用了就必须在文末附 AI Use Report，它不算页数。不附这份报告，就等于声明全程没用过生成式 AI。完全没用过，就把预设里这一整节删掉。

预设在 `sections/appendix.tex` 末尾给的写法：

- **对话式的工具**：每用一次写一条，写工具名和版本（哪一天的版本）、你输入的原话（Query）、它输出的全文（Output）。
- **翻译工具、写代码时的自动补全**：各写一行，说明用在了哪儿。
- **正文里用了 AI 给的内容**：在正文那里注明，并在参考文献里引用。`references.bib` 里有一条 AI 工具的引用样例，key 是 `example-ai`。

```latex
\section*{AI Use Report}

\begin{enumerate}[leftmargin=*]
  \item \textbf{[Tool name]} ([date] version)\\
        \textbf{Query:} [the exact words you typed]\\
        \textbf{Output:} [the complete output of the tool]
  \item \textbf{[Translation tool]} ([date] version): used to translate
        [which part] from Chinese to English.
  \item \textbf{[Code assistant]} ([date] version): auto-completions for
        the code in Appendix A.
\end{enumerate}
```

实际做的时候：

- **边做边记。** 比赛那几天问过的东西，拖到最后一晚再翻聊天记录凑，很容易漏。平台的论文支持多人同时编辑，谁用了一次，就直接在 `appendix.tex` 里加一条。
- **Output 贴全文。** 回答很长也照贴，这份报告不算页数。
- **Query 是原话照抄，交之前读一遍。** 原话里可能带着「我们是 xx 中学的学生」这样的自我介绍。这份报告也是论文的一部分，匿名规定一样适用。

报告的标题用 `\section*`，不编号，所以不会跟在 Source Code、Additional Data 后面被编成附录「C」。代价是它默认不进目录，要在后面跟一行 `\addcontentsline{toc}{section}{AI Use Report}` 手动加进去。预设的 `appendix.tex` 里这一行已经写好，从别的模板搬代码过来时最容易漏。这一行要写在 `\newpage` 和 `\section*` 之后，目录里记下的页码才是标题所在的那一页。

```exercise
title: 把 AI Use Report 加进目录
下面的 AI Use Report 用 `\section*` 排了标题，编出来在目录里找不到它。在标题下面加一行，让目录里出现不编号的「AI Use Report」一项，页码是它所在的那一页。
--- starter
\tableofcontents

\section{Introduction}
Text of the introduction.

\section{Conclusion}
Text of the conclusion.

\newpage
\appendix
\section{Source Code}
Code goes here.

\newpage
\section*{AI Use Report}
List every use of generative AI here.
--- answer
\tableofcontents

\section{Introduction}
Text of the introduction.

\section{Conclusion}
Text of the conclusion.

\newpage
\appendix
\section{Source Code}
Code goes here.

\newpage
\section*{AI Use Report}
\addcontentsline{toc}{section}{AI Use Report}
List every use of generative AI here.
--- check
source: \\section\*\{AI Use Report\}\s*\\addcontentsline\s*\{toc\}\s*\{section\}\s*\{AI Use Report\} | 紧挨着 \section*{AI Use Report} 的下一行加 \addcontentsline{toc}{section}{AI Use Report}
source-not: \\section\{AI Use Report\} | 标题保持 \section* 不编号，用 \addcontentsline 把它加进目录
pdf: AI Use Report 3 | 目录里应该有「AI Use Report」这一项，页码是它所在的第 3 页
```

## 超页了怎么删

写完第一稿超页很常见。删的顺序很要紧：先删内容，再压图表，然后把推导和代码挪进附录，版面参数放到最后。

### 先删内容，字号和页边距最后动

最先删的是这几类：

- 重复的话。同一个意思在引言、模型和结论里各说一遍，留一处。
- 后文没用到的假设和符号。
- 教科书式的方法介绍，比如「线性回归是一种……」。评委知道这些方法，你只需要写你们怎么用它。
- 和结论无关的中间结果。调参时跑过的十组数据，正文留最能说明问题的那一组。

别用 `\small`、`\footnotesize` 缩正文或表格来省页，字号规定是不小于 12pt。页边距可以动：预设是 2.5cm，国际赛 A4 的下限是 1.5cm，收到 2cm 左右能多出一些空间。它放在最后一步，前面几步做完通常就够了。

### 图：并排放，或者合成一张

两张有关联的图上下摆，要占大半页。用 `subfigure` 并排，高度差不多省一半：

```latex
\begin{figure}[H]
  \centering
  \begin{subfigure}{0.48\linewidth}
    \centering
    \includegraphics[width=\linewidth]{example-image-a}
    \caption{Baseline scenario}
    \label{fig:base}
  \end{subfigure}
  \hfill
  \begin{subfigure}{0.48\linewidth}
    \centering
    \includegraphics[width=\linewidth]{example-image-b}
    \caption{After the policy change}
    \label{fig:policy}
  \end{subfigure}
  \caption{Results of Task 1 under two scenarios}
  \label{fig:task1}
\end{figure}

Figure~\ref{fig:task1} compares the two scenarios. The gap in
Figure~\ref{fig:policy} comes from ... .
```

并排之后每张图只有原来一半宽，坐标轴标签和图例的字要在作图时调大，不然缩下来看不清。横轴相同的两条曲线，更省地方的做法是在作图软件里画进同一张图，用颜色和图例区分。

### 表：几张小表并成一张

第一问的结果一张表，灵敏度分析又一张表，行一样、只是条件不同，就可以合并。下面这张表把基准结果和需求 $\pm 10\%$ 的结果放在一起，灵敏度分析那一节直接引用它：

```latex
\begin{table}[H]
  \centering
  \caption{Total cost of each plan under three demand levels
           (illustrative numbers)}
  \label{tab:task1}
  \begin{tabular}{lccc}
    \toprule
         & \multicolumn{3}{c}{Total cost (thousand dollars)} \\
    \cmidrule(lr){2-4}
    Plan & Demand $-10\%$ & Baseline & Demand $+10\%$ \\
    \midrule
    Plan A & 0.00 & 0.00 & 0.00 \\
    Plan B & 0.00 & 0.00 & 0.00 \\
    Plan C & 0.00 & 0.00 & 0.00 \\
    \bottomrule
  \end{tabular}
\end{table}
```

压表还有两个办法：能由别的列算出来的列删掉，正文里说一句就行；小数统一保留两到三位有效数字，列宽自然就窄了。

### 推导和代码挪进附录

附录不算页数。正文保留结果公式和它的含义，推导过程放进附录，用 `\label` 和 `\ref` 连起来：

```latex
\section{Task 1: Pricing Model}
Maximizing the profit gives the optimal price
\begin{equation}
  p^{*} = \frac{a + bc}{2b},
  \label{eq:pstar}
\end{equation}
where $a$ and $b$ describe the demand and $c$ is the unit cost.
A rise in cost raises the price by only half of that rise.
The full derivation is in Appendix~\ref{app:derivation}.

\newpage
\appendix
\section{Derivation of the Optimal Price}
\label{app:derivation}
With demand $q = a - bp$, the profit is $\pi(p) = (p - c)(a - bp)$.
Setting $\pi'(p) = a - 2bp + bc = 0$ gives Equation~\eqref{eq:pstar}.
```

注意正文里那句「A rise in cost raises the price by only half of that rise」：推导挪走了，公式的含义要留在正文。正文要做到不看附录也读得通，附录是给愿意核对的人准备的。代码同理，正文写「implemented in Python (Appendix A)」，代码全文放进预设的 Source Code 一节。

### 摘要、结论、信各说各的

三处讲的是同一组结果，读者和侧重点各不相同：

| | 读者 | 侧重 | 篇幅 |
|---|---|---|---|
| 摘要页 | 没读过题的评委 | 方法加关键数字 | 1 页 |
| Conclusion | 读完正文的评委 | 逐问回答，可以引用节号和图表 | 半页到 1 页 |
| 信 | 题目指定的读者 | 能照做的建议，方法几乎不提 | 最多 2 页 |

数字三处一致，句子各写各的。整段复制粘贴，评委会连读三遍同样的话，Conclusion 和信也白白多占了页数。

## 编译后数页数

数页数靠目录里的页码就够了。下面是一份缩小版的预设，页面顺序、页眉和预设一样，每块只留一两行字。编译后看第 2 页的目录：

```latex
\documentclass[12pt]{article}
\usepackage[a4paper, margin=2.5cm, headheight=15pt]{geometry}
\usepackage{fancyhdr}
\usepackage{lastpage}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{Team \# IMMC27000000}
\fancyhead[R]{Page \thepage\ of \pageref*{LastPage}}
\usepackage[hidelinks]{hyperref}

\begin{document}
\thispagestyle{empty}
\begin{center}
  {\Large\bfseries Title of Our Solution\par}
\end{center}
Summary text goes here.

\newpage
\tableofcontents

\newpage
\section*{Letter}
\addcontentsline{toc}{section}{Letter}
Dear ..., we recommend that ... .

\newpage
\section{Introduction}
Background of the problem \cite{example-article}.
\section{Task 1: Name of the Model}
Model text.
\newpage
\section{Conclusion}
Answer each task in turn.

\newpage
\phantomsection
\addcontentsline{toc}{section}{References}
\bibliographystyle{unsrt}
\bibliography{refs}

\newpage
\appendix
\section{Source Code}
Code goes here.

\newpage
\section*{AI Use Report}
\addcontentsline{toc}{section}{AI Use Report}
List every use of generative AI here.
\end{document}
%%% refs.bib
@article{example-article,
  author  = {Last, First and Other, Second},
  title   = {Title of the Journal Article},
  journal = {Name of the Journal},
  year    = {2024},
  volume  = {10},
  pages   = {100--120}
}
```

从目录里读三个页码：Letter 的页码记作 $L$，Introduction 的页码记作 $I$，References 的页码记作 $R$。上面这份编出来是 $L = 3$、$I = 4$、$R = 6$，正文占第 4、5 两页。然后对照这张表：

| 检查什么 | 国际赛 | 中华赛区 |
|---|---|---|
| 摘要和目录各 1 页 | $L = 3$ | $L = 3$ |
| 信不超过 2 页 | $I - L \le 2$ | $I - L \le 2$ |
| 正文不超过 20 页 | $R - I \le 20$ | 只看下一行的合计 |
| 计页数的部分合计 | $R - 1 \le 24$ | $R - 1 \le 21$ |

这套算法能成立，是因为预设在正文开头和 References 前面各有一个 `\newpage`：正文占第 $I$ 页到第 $R - 1$ 页，一共 $R - I$ 页。最后一页只写了两行，也算一整页。题目不要信、删掉了 `letter.tex` 时，目录里没有 Letter 这一项，第一行检查换成 $I = 3$。

试着把 Conclusion 前面那个 `\newpage` 删掉再编译：Conclusion 挤进第 4 页，$R$ 变成 5，正文少了一页。真实论文里也一样，节与节之间别随手加 `\newpage`，每加一个都可能多出半页空白。

两个容易看错的地方：

- **页眉里的「of」后面那个数。** `\pageref*{LastPage}` 是整个 PDF 的最后一页，包括参考文献、附录和 AI Use Report。上面这份的页眉写着「of 8」，计页数的部分其实只有 5 页。判断超没超页，看目录，别看页眉。
- **目录本身撑到两页。** 每一问三个小节、再加上分析几节，小节一多，目录就可能一页排不下，这时 $L$ 会变成 4。在 `main.tex` 的导言区加一行，让目录只列到 section 一级：

```text
% main.tex 导言区，\begin{document} 之前
\setcounter{tocdepth}{1}   % 目录只列 section；写 2 会把 subsection 也列进去
```

## 交卷前的匿名检查

规则是：任何一页都不能出现学生、指导老师、学校的名字；中华赛区还加上队伍的名称（队号可以写，队名不行）。「任何一页」包括附录、代码、图片里的字和 AI Use Report。交之前对照这张清单过一遍：

| 查哪儿 | 容易漏的东西 | 怎么查 |
|---|---|---|
| 正文 | 致谢（Acknowledgments）里感谢老师和学校；数据来源写成「我们学校的问卷」 | 在 PDF 里 Ctrl+F 搜每个队员和老师的姓名拼音、学校的中英文名和缩写；数据来源改写成 a local high school 这类说法 |
| 页眉页脚 | 改模板时加进去的队名、校名 | 随便翻一页，页眉只应该有队号和页码 |
| 作者信息 | 从别的模板复制来的 `\author{...}` 和 `\maketitle`；`\hypersetup` 里的 `pdfauthor` | 在源码里搜 `\author` 和 `pdfauthor`；用 PDF 阅读器的「文档属性」看一眼作者栏 |
| 文件名 | 用队员名字给 PDF 命名 | 中华赛区的文件名用队号；国际赛按当年提交说明 |
| 图里的字和水印 | 作图软件的水印、截图里的电脑用户名和文件路径、图标题里的人名 | 截图、PNG 这类位图里的字 Ctrl+F 搜不到，只能逐张用眼睛看 |
| 代码注释 | `# Author: ...`，`C:/Users/<名字>/Desktop/data.csv` 这类路径 | 附录里的代码逐行扫一遍注释和路径 |
| 信的落款 | 写了名字或学校 | 落款只留 `Team \# 队号` |
| AI Use Report | Query 原话里的自我介绍 | 逐条读一遍 Query |

源码里 `%` 开头的注释不会印进 PDF，预设里大段的中文说明都在注释里，可以放心留着。`lstlisting` 里的代码注释会原样印出来，这一点和 `%` 注释正好相反。中华赛区签过字的控制表单独上传，别把它扫描进论文里。
