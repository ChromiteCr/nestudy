---
id: writing
part: 7
title: 假设、模型叙述与英文表达
summary: 假设与理由、符号表、模型叙述与结果的写法，以及学术英语的句型和中式英语避坑
readers: 论文手
updatedAt: 2026-11-17
---

评委读论文时，只能看到你写下来的东西。你们想清楚了、算对了，还要让读者顺着纸面看懂：做了哪些简化，每个符号是什么，参数从哪来，结果说明了什么，哪里靠不住。

平台的 IMMC 预设里，假设和符号写在 `sections/introduction.tex`，模型写在 `sections/model.tex`，灵敏度分析、优缺点和结论写在 `sections/analysis.tex`。下面代码里的小节名都和预设一致，可以直接搬进自己的论文。搬的时候留意两个宏包：表格用到的 `tabularx` 和单位用到的 `siunitx`，预设没有加载，要在 `main.tex` 的导言区补上 `\usepackage{tabularx}` 和 `\usepackage{siunitx}`。例子统一用一个虚构的情境：一座古镇（old town）要决定每天最多放多少游客进来。

## 假设：只写影响模型的，每条带上理由

建模要把现实简化。假设（assumption）就是把你们做了哪些简化公开写出来。评委读假设时在找两样东西：这条简化有没有道理；它偏离现实时，结论还站不站得住。所以每条假设后面都要跟一段理由（justification）。

判断一条假设该不该写，问自己一句：**删掉这一条，模型里有哪个式子或哪个参数要跟着变？** 答不上来，就删。

### 差的写法

```text
A1. The data we collected are accurate.
    Justification: This assumption is reasonable.
A2. No earthquakes, wars or other disasters happen.
    Justification: To simplify the model.
A3. Visitors are rational.
    Justification: Most people are rational.
```

逐条看：

- A1 和模型里任何式子都没关系。数据可不可靠，应该在交代数据来源的地方写清出处和可能的误差。理由只写 reasonable，等于没写。
- A2 删掉以后模型一个字都不用改，属于凑数。题目没提的极端情况，不必一条条排除。
- A3 的 rational 太含糊：理性到什么程度，落在模型哪里？理由「大多数人是理性的」只是把假设换个说法重复一遍。

### 好的写法

好的假设说得具体，具体到能对应一个式子或一个参数。理由有来源：题目给的信息、数据、文献，或者尺度上的估算。如果这条简化丢掉了重要的东西，就直接说出来，并指明后文在哪里检验它。

A3 可以改成「每位游客选预计步行时间最短的路线」，理由写「入口处标出了每条路线的预计步行时间，游客有条件比较」。评委一眼就能看出它对应模型里的路线选择规则。

下面是预设的排法，补了一个引用用的选项：

```latex
\section{Assumptions and Justifications}
\begin{enumerate}[label=\textbf{A\arabic*.}, ref=A\arabic*, leftmargin=*]
  \item\label{as:arrival} Visitors arrive according to a Poisson process whose rate $\lambda_h$ is constant within each opening hour $h$.

  \textit{Justification:} Visitors decide independently when to come. The arrival rate changes over the day, but one hour is short enough to treat it as constant, and the ticket records are given by the hour.

  \item\label{as:route} Each visitor chooses the route with the shortest expected walking time and does not leave the route halfway.

  \textit{Justification:} The entrance displays the expected walking time of each route, so visitors can compare routes before they start. Some visitors may still take detours; we discuss this under Weaknesses.

  \item\label{as:area} Each visitor occupies a fixed area $a$ on the street.

  \textit{Justification:} This turns the area of a street into a capacity measured in visitors. The value of $a$ is uncertain, so we test it in the sensitivity analysis.
\end{enumerate}

By Assumption~\ref{as:arrival}, the number of arrivals in hour $h$ follows a Poisson distribution with mean $\lambda_h$.
```

几个选项的作用：

- `label=\textbf{A\arabic*.}`：编号印成加粗的 A1. A2. A3.。
- `ref=A\arabic*`：预设里没有这一项，建议加上。不写的话，`\ref` 会沿用 label 的样子，句子中间冒出一个加粗、带句点的「A1.」。
- `leftmargin=*`：左边距按最宽的编号自动算，编号贴左，正文对齐。
- `\label{as:arrival}` 紧跟在 `\item` 后面。后文写 `Assumption~\ref{as:arrival}`，PDF 上印出 Assumption A1。以后调整假设顺序，所有引用自动跟着改，不用手动找「A2」改成「A3」。

英文上的习惯：

- 每条一句话，一般现在时，主语具体（Visitors、Each street segment、The arrival rate），别用 It is assumed that 这种没有主语的句子开头。
- 列表标题已经叫 Assumptions，每条不必再以 We assume that 开头。要写就每条都写，全文统一。
- 理由写完整的句子。To simplify the model 这种半截短语，评委读完还是不知道为什么可以这样简化。
- 理由里可以承认代价，例如上面 A2 说了「有些游客还是会绕路，在缺点部分讨论」。这比假装没有问题更让人信服。
- 只有某一问用得上的假设，可以写在那一问的 Model Construction 里，用一句 In addition to Assumptions A1 to A3, we assume that ... 接上。

条数跟着模型走。模型简单，三四条也够；条数多，读者反而找不到关键的那几条。

```exercise
title: 把两条假设排成 A1 加 Justification 的格式
下面两条假设把理由塞在 because 后面，编号也是普通的 1. 2.。请改成 IMMC 预设的格式：

1. 给 `enumerate` 加上选项 `[label=\textbf{A\arabic*.}, leftmargin=*]`，让编号印成 A1. A2.；
2. 每条把 because 后面的理由拆出来，另起一段，用 `\textit{Justification:}` 开头，写成完整的句子。

想让 `\ref` 引用时印出干净的 A1，可以顺手加上 `ref=A\arabic*`（不判定）。
--- starter
\section{Assumptions and Justifications}
\begin{enumerate}
  \item Visitors arrive according to a Poisson process with a constant rate in each hour, because visitors decide independently when to come.
  \item Each visitor stays in the old town for at most one day, because there are no hotels inside the old town.
\end{enumerate}
--- answer
\section{Assumptions and Justifications}
\begin{enumerate}[label=\textbf{A\arabic*.}, ref=A\arabic*, leftmargin=*]
  \item Visitors arrive according to a Poisson process with a constant rate in each hour.

  \textit{Justification:} Visitors decide independently when to come, and one hour is short enough to treat the rate as constant.
  \item Each visitor stays in the old town for at most one day.

  \textit{Justification:} There are no hotels inside the old town, so visitors who stay overnight leave the area we model.
\end{enumerate}
--- check
source: label\s*=\s*\{?\\textbf\{A\\arabic\*\.\} | 给 enumerate 加上选项 label=\textbf{A\arabic*.}，让编号带上字母 A
source: \\textit\{Justification:\}[\s\S]*\\textit\{Justification:\} | 两条假设后面都要另起一段，用 \textit{Justification:} 引出理由
pdf: A1. | PDF 里的编号还没有变成 A1.
```

## 符号表与 where 从句

### 符号表（Notations）

预设里 Notations 紧跟在假设后面。表格三列就够：符号（Symbol）、含义（Description）、单位（Unit）。

- 收全文反复出现的主要符号。只在一处用一次的临时符号，在 where 从句里解释就行。
- 一个符号只代表一样东西，一样东西只用一个符号。前面用 $N$ 表示每日上限，后面就别再冒出 $L$ 表示同一个量。
- 单位那一列别空着，无量纲的量写 `--` 或 dimensionless。
- 下标是英文单词缩写时用正体：`T_{\mathrm{peak}}`。写成 `T_{peak}`，会被排成 p、e、a、k 四个斜体字母，看起来像四个变量相乘。
- 按出现的先后排列，读者顺着读下来容易对照。

### where 从句

公式是句子的一部分。前面的文字把它引出来，公式末尾带逗号，下一行用小写的 where 接着解释新出现的符号，最后以句号结束。读起来是一整句话。

```latex
\section{Notations}
\begin{table}[H]
  \centering
  \caption{Notations}
  \label{tab:notation}
  \begin{tabularx}{\textwidth}{@{}lXl@{}}
    \toprule
    Symbol & Description & Unit \\
    \midrule
    $\lambda_h$ & Arrival rate of visitors in hour $h$ & visitors/h \\
    $A_j$ & Walkable area of street segment $j$ & m$^2$ \\
    $a$ & Area occupied by one visitor & m$^2$ \\
    $c_j$ & Capacity of street segment $j$ & visitors \\
    $x_j(t)$ & Number of visitors on segment $j$ at time $t$ & visitors \\
    $\rho_j(t)$ & Crowding level of segment $j$ at time $t$ & -- \\
    $\theta$ & Congestion threshold for $\rho_j(t)$ & -- \\
    $N$ & Daily visitor limit & visitors \\
    \bottomrule
  \end{tabularx}
\end{table}

\section{Model I: Daily Visitor Limit}
\subsection{Model Construction}
The capacity of a street segment is
\begin{equation}
  c_j = \frac{A_j}{a},
  \label{eq:capacity}
\end{equation}
where $A_j$ is the walkable area of segment $j$ and $a$ is the area occupied by one visitor (Assumption A3).
We measure how crowded a segment is by its crowding level
\begin{equation}
  \rho_j(t) = \frac{x_j(t)}{c_j},
  \label{eq:rho}
\end{equation}
where $x_j(t)$ is the number of visitors on segment $j$ at time $t$. A segment is congested when $\rho_j(t) > \theta$.
```

写 where 从句时注意：

- `\end{equation}` 和 `where` 之间**不能有空行**。空行在 LaTeX 里表示新段落，where 会缩进，读起来像另起了一段。编译一次之后，在第一个 `\end{equation}` 和 where 之间加一个空行再编译，对比 where 那一行的位置。
- where 后面不加冒号，也不大写。
- 几个符号连着解释：$x$ is ..., $y$ is ..., and $z$ is ...。两个符号可以写 $x$ and $y$ are ...。
- 符号表里有的符号，第一次出现在公式里时仍然可以在 where 里简短交代一句，省得读者往回翻。

```exercise
title: 把公式和后面的 where 连成一句话
下面这段把解释符号的话写成了新的一段：公式末尾没有标点，`\end{equation}` 后面空了一行，Where 还大写了。改成一整句话：

1. 公式末尾加逗号；
2. 删掉 `\end{equation}` 和 where 之间的空行；
3. Where 改成小写。
--- starter
The capacity of a street segment is
\begin{equation}
  c_j = \frac{A_j}{a}
  \label{eq:cap}
\end{equation}

Where $A_j$ is the walkable area of segment $j$ and $a$ is the area occupied by one visitor.
--- answer
The capacity of a street segment is
\begin{equation}
  c_j = \frac{A_j}{a},
  \label{eq:cap}
\end{equation}
where $A_j$ is the walkable area of segment $j$ and $a$ is the area occupied by one visitor.
--- check
source: ,\s*(\\label\{[^}]*\}\s*)?\\end\{equation\} | 公式末尾加逗号，句子在这里还没结束
source: \\end\{equation\}[ \t]*\n[ \t]*where\b | \end{equation} 的下一行直接接小写的 where，中间不留空行
source-not: ^\s*Where\b | where 接在公式后面，用小写
```

## 模型这一节按什么顺序写

预设的 `sections/model.tex` 每一问一节，下面固定三个小节：Model Overview、Model Construction、Solution and Results。顺序就是「思路、建模、求解、结果」。

### Model Overview：先给一张地图

两三句话说清：这一问要回答什么，用什么方法，分几步做。评委读完这一段，就知道后面每个式子在整个流程里的位置。有流程图的话放在这里最合适。

### Model Construction：从假设推到式子

每引入一个式子，按「一句话说它表达什么，给出式子，用 where 解释符号」的顺序写。用到某条假设就点名：By Assumption A1, ...。读者能看到每一步凭的是什么。除了第一个，这一部分的练习框都只截了论文的一段，没有假设列表可以引用，所以直接写了 A1、A2、A3 这样的编号；在完整论文里写 `Assumption~\ref{as:arrival}`。

参数从哪来，必须交代。评委看到一个数字，第一个问题就是「这个数是哪来的」。常见的来源有这几类，写法各不相同：

| 来源 | 论文里怎么交代 |
| --- | --- |
| 题目给的数据 | 写明来自题目的哪份数据，必要时说明怎么处理过 |
| 公开数据库 | 写出数据库名称，如 World Bank Open Data、国家统计局数据库，列进参考文献 |
| 文献里的数值 | 写出数值并用 `\cite` 标出处 |
| 用数据拟合出来的 | 写清拟合方法和拟合效果，原始数据可以放附录 |
| 你们自己设定的 | 写理由，并在灵敏度分析里检验它 |

参数多的时候列一张参数表，最后一列写来源：

```latex
\section{Model I: Daily Visitor Limit}
\subsection{Model Overview}
To find the largest daily limit that keeps every street uncongested, we proceed in three steps. First, we estimate the hourly arrival rates from ticket records. Second, we simulate how visitors spread over the street network during a day. Third, we search for the largest limit $N$ under which no segment exceeds the threshold $\theta$.

\subsection{Model Construction}
By Assumption A1, arrivals in hour $h$ follow a Poisson distribution with mean $\lambda_h$. Table~\ref{tab:param} lists the parameters and where each value comes from.

\begin{table}[H]
  \centering
  \caption{Model parameters (values are placeholders)}
  \label{tab:param}
  \begin{tabularx}{\textwidth}{@{}lllX@{}}
    \toprule
    Parameter & Value & Unit & Source \\
    \midrule
    $\lambda_h$ & 0.00 & visitors/h & Estimated from the hourly ticket records in the problem data \\
    $A_j$ & 0.00 & m$^2$ & Measured on the town map provided in the problem \\
    $a$ & 0.00 & m$^2$ & Assumed (A3); tested in the sensitivity analysis \\
    $\theta$ & 0.00 & -- & Assumed; tested in the sensitivity analysis \\
    \bottomrule
  \end{tabularx}
\end{table}

\subsection{Solution and Results}
We simulate each candidate limit $N$ for one full day and record the largest crowding level $\max_{j,t} \rho_j(t)$. The code is given in the appendix.
```

### Solution and Results：怎么算的，算出了什么

求解方法用一两句话说清：解析解还是数值解，模拟跑了几次，用的什么软件。代码放进附录的 Source Code，正文只说思路。然后给结果，最后用一句话直接回答这一问。

## 结果：数字加含义

下面两句是常见的写法，读者看完什么都没得到：

```text
The optimal daily limit is 12000.
Our model works well and the results are reasonable.
```

一个孤零零的数字说明不了什么。一句完整的结果包含四样东西：

1. **数字带单位**：写 12,000 visitors，别只写 12000。
2. **和什么比**：和现状比，和另一种方案比，或者和题目给的标准比。
3. **对题目里的人意味着什么**：要做什么决定，改变多少。
4. **在哪能看到**：As shown in Figure 2 / Table 3。

下面的数字都是示意数字，图是占位图：

```latex
\section{Model I: Daily Visitor Limit}
\subsection{Solution and Results}
Figure~\ref{fig:limit} shows how the largest crowding level changes with the daily limit $N$.

\begin{figure}[H]
  \centering
  \includegraphics[width=0.55\textwidth]{example-image}
  \caption{Largest crowding level over one day, $\max_{j,t}\rho_j(t)$, for different daily limits $N$. The dashed line marks the threshold $\theta$.}
  \label{fig:limit}
\end{figure}

As shown in Figure~\ref{fig:limit}, the largest crowding level stays below $\theta = 0.8$ as long as $N$ does not exceed 12,000 visitors. With the current average of 15,000 visitors per day, the busiest segment reaches $\rho = 1.05$ in the peak hour, which means it holds 5\% more people than its capacity. We therefore recommend a daily limit of 12,000 visitors, 20\% below the current level.
```

另外三个细节：

- **精度和数据相称**。程序输出 17.3846 min，原始数据只精确到分钟，就写 17 min。小数点后一长串数字，只会让人怀疑你们没想过精度。
- **先提到，再出图**。正文里先写 As shown in Figure 1，图紧跟在后面。从头到尾没被正文提到的图，容易让人觉得是在凑页数。
- **图注能单独读懂**。写清横轴、纵轴、每条线是什么。不少读者会先扫一遍图，再读正文。

预设 `analysis.tex` 最后有一节 Conclusion。在那里把每一问的答案各用一两句话再说一遍，带上关键数字，不放新内容。只读结论的人也该知道你们的答案。

## 灵敏度分析与优缺点

### Sensitivity Analysis

灵敏度分析回答的是：你们设定或估算的那些参数如果取错了，结论会不会变。

- **挑哪些参数**：你们自己设定的、估算出来的、不太确定的。题目给定的常数不用测。
- **怎么动**：一次只动一个，其他保持不变，按 ±10%、±20% 或数据里的合理范围变化。
- **报告什么**：关键输出变了多少；更要紧的是，**建议变没变**。
- **结论怎么写**：稳的就说稳；敏感的直接说敏感，并告诉使用者该先把哪个参数测准。

表里同样是示意数字：

```latex
\section{Sensitivity Analysis}
The area per visitor $a$ and the threshold $\theta$ are assumed values. We vary each of them by $\pm 10\%$, keep the other parameters fixed, and recompute the recommended limit $N^{*}$.

\begin{table}[H]
  \centering
  \caption{Relative change in $N^{*}$ when one parameter varies}
  \label{tab:sens}
  \begin{tabular}{@{}lcc@{}}
    \toprule
    Parameter & $-10\%$ & $+10\%$ \\
    \midrule
    $a$ & $+11.1\%$ & $-9.1\%$ \\
    $\theta$ & $-9.6\%$ & $+9.8\%$ \\
    \bottomrule
  \end{tabular}
\end{table}

Table~\ref{tab:sens} shows that a 10\% change in either parameter changes $N^{*}$ by about 10\%: $N^{*}$ falls as $a$ grows and rises with $\theta$. The threshold $\theta$ is a policy choice that the town sets itself, while $a$ has to be measured. We therefore recommend that the town measure the actual area per visitor on busy days before adopting the limit.

\section{Model Evaluation}
\subsection{Strengths}
\begin{itemize}
  \item \textbf{Hourly arrival pattern.} The arrival rates come from hourly ticket records, so the model captures the morning peak instead of using a daily average.
  \item \textbf{Easy to update.} When the town measures $a$ or changes the routes, the limit can be recomputed with the same code.
\end{itemize}

\subsection{Weaknesses and Further Improvements}
\begin{itemize}
  \item \textbf{Fixed route choice.} Under Assumption A2, visitors never change routes when a street is crowded. In reality some visitors take detours, so the model may overestimate congestion on the main streets and give a limit that is too strict. An agent-based simulation in which visitors react to crowding could remove this limitation.
  \item \textbf{One typical day.} We simulate a single day with typical arrival rates. Holidays may follow a different pattern; running the model with holiday ticket records would show whether a separate holiday limit is needed.
\end{itemize}
```

### Strengths 与 Weaknesses

预设里 Model Evaluation 分 Strengths 和 Weaknesses and Further Improvements 两小节。

优点要具体、有依据。「到小时的到达规律来自真实票务数据」是优点；「Our model is accurate and can be applied to any situation」只是口号，评委不会买账。每条用粗体短语开头，后面一两句说清为什么。

缺点要诚实。回到假设去找：哪一条简化最强，现实偏离它时结论往哪边偏、偏多少。上面 Fixed route choice 那条就是这样写的：点名 A2，说明后果是「上限定得太紧」，再给出改进方向。Further Improvements 就是给每个缺点配一条改法。

两种缺点别写。一种是假缺点，比如「我们的模型考虑得太全面」。另一种是和模型无关的，比如「时间不够」「数据不够多」又不说缺了什么数据会怎样。

## 学术英语的语气与时态

### 客观、简洁、不用口语

论文是给陌生人看的正式文本。口语词、缩写、夸张的形容词都要换掉：

| 别这样写 | 论文里写 | 说明 |
| --- | --- | --- |
| don't, can't, it's | do not, cannot, it is | 正式写作不用缩写 |
| a lot of, lots of | many, much, a large number of | 口语 |
| huge, super, really big | large, substantial，或直接给数字 | 夸张又模糊 |
| get the result | obtain the result | get 太随意 |
| I think the model is good. | The model reduces peak crowding by 20%. | 不写感受，写证据 |
| Obviously, ... | 删掉 | 读者不觉得显然时会反感 |
| in order to | to | 啰嗦 |
| due to the fact that | because | 啰嗦 |
| It is worth noting that ... | 删掉，直接说那件事 | 空话 |

句末不用感叹号，不用反问句。「What will happen if the town does nothing?」改成陈述句：We first examine what happens if the town takes no action.

### 用 we

团队论文用 we 和 our。主动句比被动句短，也说清了是谁做的决定：We assume、We estimate、We recommend。被动语态在动作者不重要时可以用，例如 The ticket data were provided with the problem。全篇都写被动，读起来又长又绕。

不用 I。正文也不对读者说 you。信是例外：信写给具体的人，用 you 很自然。

### 留余地，也别过了头

两个方向的毛病都常见。

一是说得太满。模拟和估算没法「证明」什么，prove、always、perfectly、definitely 要慎用。把 The results prove that the limit is optimal 改成 The results suggest that the limit is close to optimal under our assumptions。

二是处处含糊。The model may possibly perhaps suggest ... 叠了三层，读者不知道你们到底怎么看。你们自己算出来的数字直接陈述：The model predicts a peak crowding level of 1.05。推广、解释、外推到题目没给的情况时，再用 may、might、suggest、indicate、likely 留余地。

### 时态

| 写什么 | 时态 | 例句 |
| --- | --- | --- |
| 模型、假设、公式，图表里有什么 | 一般现在时 | We assume that ... / Figure 2 shows ... |
| 你们已经做完的具体操作 | 一般过去时 | We collected the hourly ticket data and ran the simulation for each candidate limit. |
| 别人已有的研究 | 现在完成时或一般现在时 | Previous studies have modeled ... |
| 改进方向 | could、would | The model could be extended to ... |
| 信里的建议 | 一般现在时，recommend that 加动词原形 | We recommend that the town limit daily visitors to ... |

全文以一般现在时为主。同一段里别在现在时和过去时之间来回跳。

## 常见中式英语

中式英语（Chinglish）多半来自逐字翻译中文。下面这些很常见：

| 中式写法 | 问题 | 改法 |
| --- | --- | --- |
| more and more visitors | 口语，没有信息量 | a growing number of visitors；更好的是给数字：rose from x to y |
| With the development of tourism, ... | 万能开头，什么都没说 | 删掉，直接写具体的原因或数据 |
| In a word, ... | 口语，像中学作文 | 换成 Therefore 或 In summary，或者直接删 |
| very important | 空泛，没说重要在哪 | 写出后果：determines whether the main street is congested |
| play an important role in | 同上 | 写出具体作用：reduces the waiting time by ... |
| Nowadays, ... | 范围太大 | 删掉，或写具体的时间范围 |
| According to the data, we can see that ... | 啰嗦 | The data show that ... |
| There are many visitors come to ... | 一句两个谓语 | Many visitors come to ... |
| make a research on | research 不可数，也不跟 make | study, investigate |
| can not | 拼写 | cannot |
| So, ... | 句首用 So 太口语 | Therefore, / Thus, |

还有两个句子层面的习惯。

**逗号连句（comma splice）**。中文可以用逗号把几个分句一路连下去，英文不行。The model is simple, it can be solved quickly. 是病句。改成两句，或者加连词：The model is simple, so it can be solved quickly.

**先结论，后背景**。中文习惯先铺垫再说重点。英文论文的段落，第一句就该说这段的结论，后面再给依据。读者扫读时，往往先看每段第一句。

```exercise
title: 改掉一段 Introduction 里的中式英语
下面这段话里有五处问题：With the development of 开头、more and more、don't 这样的缩写、In a word、very important。把这段改写成正式的学术英语，意思不变，段落里仍要讲到 visitors。
--- starter
\section{Introduction}
With the development of tourism, more and more visitors come to the old town every year. Crowds on the narrow streets don't only make the trip less pleasant but also slow down emergency services. In a word, crowd control is very important for the town.
--- answer
\section{Introduction}
The number of visitors to the old town has risen steadily over the past few years. Crowds on the narrow streets make the trip less pleasant and slow down emergency services. Crowd control therefore determines whether emergency vehicles can reach every street in time.
--- check
source-not: [Ww]ith the development of | 删掉 With the development of，直接写变化本身
source-not: [Mm]ore and more | more and more 换成 a growing number of，或者改写成 The number of visitors has increased
source-not: n['’]t\b | 缩写要写全，比如 don't 写成 do not，或者换个说法
source-not: [Ii]n a word | In a word 太口语，换成 Therefore 或直接删掉
source-not: [Vv]ery important | very important 太空泛，直接写出后果，比如它决定了什么
pdf: visitors | 改写后的段落里仍要讲到 visitors
```

## 常用句型

下面这些句型在建模论文里反复出现，记熟了能省很多时间：

| 用途 | 句型 | 例句 |
| --- | --- | --- |
| 提出假设 | We assume that ... | We assume that each visitor stays for at most one day. |
| 定义符号 | Let $x$ denote ... | Let $N$ denote the daily visitor limit. |
| 定义概念 | We define ... as ... | We define the crowding level as the ratio of visitors to capacity. |
| 引用假设 | By Assumption A1, ... | Under Assumption A2, visitors never change routes. |
| 代入推导 | Substituting ... into ... yields ... | Substituting (1) into (2) yields $N \le C T_{\mathrm{peak}} / p$. |
| 推出结论 | It follows that ... | It follows from (3) that the gate limits the daily capacity. |
| 引用图表 | As shown in Figure ..., ... | As shown in Figure 2, the waiting time drops after 14:00. |
| 列出内容 | Table ... lists ... | Table 3 lists the parameters and their sources. |
| 总结结果 | The results indicate that ... | The results indicate that the limit is sensitive to $a$. |
| 比较 | Compared with ..., ... | Compared with the current policy, the new limit lowers the peak crowding level. |
| 承认局限 | Our model does not account for ... | Our model does not account for visitors who change routes. |
| 给建议 | We recommend that ... | We recommend that the town open a second gate. |

把几个句型串起来，就是一段完整的推导。编译一次之后，在第一个公式前面再插一个 `equation` 环境，看后面的公式编号和 `\eqref` 引用怎么自动跟着变：

```latex
Let $N$ denote the daily visitor limit, and let $T_{\mathrm{peak}}$ denote the length of the morning peak in hours. We assume that a fraction $p$ of all visitors enter the town during the peak, so the peak arrival rate is
\begin{equation}
  \lambda_{\mathrm{peak}} = \frac{pN}{T_{\mathrm{peak}}}.
  \label{eq:peak}
\end{equation}
Since the main gate admits at most $C$ visitors per hour, we require
\begin{equation}
  \lambda_{\mathrm{peak}} \le C.
  \label{eq:gate}
\end{equation}
Substituting \eqref{eq:peak} into \eqref{eq:gate} yields
\begin{equation}
  N \le \frac{C\,T_{\mathrm{peak}}}{p}.
  \label{eq:bound}
\end{equation}
As shown in Figure~\ref{fig:gate}, the bound in \eqref{eq:bound} is lower than the limit set by street congestion. The results indicate that the gate, rather than the streets, determines the daily capacity.

\begin{figure}[H]
  \centering
  \includegraphics[width=0.5\textwidth]{example-image-a}
  \caption{Daily limits given by the gate and by street congestion}
  \label{fig:gate}
\end{figure}
```

注意每个公式末尾的标点：句子在公式处结束就用句号，后面接 where 就用逗号。公式编号一律用 `\label` 加 `\eqref` 引用，别手写「(1)」；上面句型表里的 (1)(2)(3)，在论文里都由 `\eqref` 生成。

## 数字、单位与拼写检查

### 数字

- **句首不用阿拉伯数字**。12 street segments are included. 改成 Twelve street segments are included.，或者调整语序：The model includes 12 street segments.
- 正文里零到九的整数常拼成单词（three routes），带单位的量一律用数字（3 km）。选定一种习惯，全文统一。
- 四位以上的数可以用逗号分组：15,000。
- 小数位数在同一张表、同一组对比里保持一致。

### 单位

- **数字和单位之间空一格**：5 km、30 min、1.2 m/s。LaTeX 里写 `5~km`，波浪号是不换行的空格，数字和单位不会被拆到两行。
- 百分号前面一般不空格，LaTeX 里写 `35\%`。直接写 `%` 会把后面整行当成注释吃掉。
- 用 `siunitx` 宏包的 `\qty` 和 `\num`，空格、上标、分组都自动处理。旧的写法 `\SI` 也能用。

下面的数字是示意数字：

```latex
\sisetup{group-separator={,}, group-minimum-digits=4, per-mode=symbol}
Twelve street segments are included in the model.
The main street is \qty{350}{\metre} long and \qty{6}{\metre} wide, so its walkable area is about \qty{2100}{\metre\squared}.
Visitors walk at about \qty{1.2}{\metre\per\second}.
About 35\% of visitors arrive between 10:00 and 12:00.
On the busiest day, \num{15000} visitors entered the town.

Without siunitx, write 350~m, 1.2~m/s and 2,100~m$^2$.
```

`group-separator={,}` 让大数用逗号分组，`group-minimum-digits=4` 让四位数也分组，`per-mode=symbol` 把 m/s 印成斜线形式。练习框里写在正文开头也能用；在自己的论文里，先在导言区加 `\usepackage{siunitx}`（IMMC 预设没有加载它），再把这行 `\sisetup` 放在它后面，对全文生效。

### 统一拼写

美式和英式拼写都可以，全文只用一种。常见的成对拼写：

| 美式 | 英式 |
| --- | --- |
| modeling | modelling |
| behavior | behaviour |
| analyze | analyse |
| optimize | optimise |
| center | centre |
| color | colour |

`siunitx` 的单位命令用的是 `\metre`，印出来的是符号 m，和拼写无关。正文里如果要拼出单位名，美式写 meter，英式写 metre。

### 交稿前怎么查

1. **按清单搜索**。在编辑器里用 Ctrl+F 逐个搜：`n't`、`more and more`、`very`、`In a word`、`Nowadays`，以及另一种拼写的词（比如定了美式，就搜 `modelling`、`behaviour`、`analyse`）。
2. **搜全角标点**。中文输入法打出的 `，` `。` `（` `）` `：` 很容易混进英文。IMMC 预设不加载中文宏包，这些字符编译时会被丢掉，平台还会在 PDF 上方提示「加上中文支持」。英文论文看到这条提示，先别点，多半是混进了全角标点，找出来换成英文标点。
3. **引号和撇号用英文键盘打**。左引号写两个反引号 ` `` `，右引号写两个单引号 `''`，撇号用 `'`。从中文输入法打出的弯引号，在加载了 `ctex` 的文档里会按中文标点排，显得特别宽。
4. **看 PDF，别只看源码**。引用失效印成的 `??`、多出来的空格、被 `%` 吃掉的半句话，只有在 PDF 上才看得出来。
5. **出声读一遍，再换人读**。漏掉的冠词和单复数错误，读出声更容易发现。写论文的人读自己的文字容易自动脑补，交给队友读更可靠。
6. **用 AI 查，照实记录**。在论文页选中一段，点「改写」，逐句对照它改了哪里，只收语法和用词上的修改，数字和结论保持你们自己的。IMMC 允许谨慎使用生成式 AI，用了就必须在文末附 AI Use Report（以当年通知为准），把哪些段落请 AI 检查过照实写进去。
