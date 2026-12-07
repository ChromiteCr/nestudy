---
id: floats
part: 4
title: 图、表、算法与代码
summary: 插图与引用、并排子图、三线表、合并单元格、长表、算法伪代码和附录代码的写法
readers: 论文手
updatedAt: 2026-11-17
---

图和表在 LaTeX 里叫浮动体（float）：代码写在哪里，它不一定就出现在哪里，LaTeX 会替它找一个排得下的位置。先接受这一点，后面的很多写法就顺了：用编号引用它，别写「下面这张图」；位置交给 LaTeX，自己只管图注、标签和正文里的解释。

表格和图注里出现的数字都是示意数字。

## figure 环境：插一张图

一张图的标准写法只有六行：

```latex
\section{Results}
Figure~\ref{fig:waiting} shows the average waiting time at each checkpoint.

\begin{figure}[htbp]
  \centering
  \includegraphics[width=0.8\linewidth]{example-image}
  \caption{Average waiting time at each checkpoint (illustrative)}
  \label{fig:waiting}
\end{figure}
```

逐行看：

- `\begin{figure}[htbp]` 和 `\end{figure}` 把图装进一个浮动体。方括号里是位置参数，下一节细讲。
- `\centering` 让图在行内居中，作用到 `\end{figure}` 为止。别用 `center` 环境把图包起来，它会在图的上下多加一段空白。
- `\includegraphics[width=0.8\linewidth]{example-image}` 插入图片。`width=0.8\linewidth` 表示宽度是当前行宽的 0.8 倍，高度按原图比例自动算。相对宽度比写死的 `width=12cm` 好用，页边距一改，图跟着变。只给 `width` 或只给 `height` 其中一个；两个都给，图会被拉变形。
- `\caption{...}` 是图注（caption），LaTeX 自动编号，印出来是「Figure 1: ...」。
- `\label{fig:waiting}` 给这张图起一个内部名字，正文里用 `\ref{fig:waiting}` 取它的编号。

文件扩展名可以省略。在平台上用 IMMC 预设新建论文时，`main.tex` 里已经写好了 `\graphicspath{{figures/}}`，所以把图片上传到 `figures/` 文件夹，插图时直接写文件名：

```text
% 图片文件是 figures/waiting-time.pdf
\includegraphics[width=0.8\linewidth]{waiting-time}
```

文件名只用英文字母、数字和连字符，别带空格和中文。用程序画的折线图、柱状图导出成 PDF，放大也不糊；照片和截图用 PNG 或 JPG。

### \caption 在前，\label 在后

`\label` 记下的是「它前面最近一个被编号的东西」。在 figure 里，编号是 `\caption` 产生的，所以 `\label` 要写在 `\caption` 后面。写反了，`\label` 就拿不到图的编号。片段前言和 IMMC 预设都加载了 caption 宏包，这时正文里的引用会印成 `??`，日志里多一条 `\label without proper reference` 警告；没加载 caption 的文档更隐蔽，`\label` 拿到的是所在小节的编号，正文印出一个错的数字。

下面这个框故意写反了。编出来正文是「As Figure ?? shows」，图注照常印 Figure 1。把 `\label` 和 `\caption` 两行对调，再编译一次，正文就变成 Figure 1。

```latex
\section{Introduction}
Some text.

\section{Results}
As Figure~\ref{fig:wrong} shows, the queue grows in the afternoon.

\begin{figure}[htbp]
  \centering
  \includegraphics[width=0.6\linewidth]{example-image-a}
  \label{fig:wrong}
  \caption{Queue length during the day (illustrative)}
\end{figure}
```

这种错只是警告，编译照样成功，PDF 里留下一个 `??` 或一个错的编号。交稿前要专门翻一遍。

## 位置参数：htbp 与 [H]

`\begin{figure}[htbp]` 方括号里是位置参数（placement specifier），四个字母各管一种位置：

| 字母 | 英文 | 意思 |
|------|------|------|
| `h` | here | 尽量放在代码所在的位置 |
| `t` | top | 放在某一页的顶部 |
| `b` | bottom | 放在某一页的底部 |
| `p` | page | 放在一张只装浮动体的单独页面上 |

写 `[htbp]` 等于告诉 LaTeX：这四种都可以，按这个顺序考虑。给的选择越多，图越不容易被一路推到文末。只写 `[h]` 时，当前位置一旦放不下，LaTeX 会在日志里提示把它改成了 `ht`，图照样会挪走。

大写的 `[H]` 来自 float 宏包（片段前言和 IMMC 预设都已加载），意思是「就放这里，不许动」。它让图变成一块普通内容，紧跟在前一段文字后面。代价是：当前页剩下的地方放不下时，图整块挪到下一页，当前页底部留下一大片空白。

下面这个框里两张图都用了 `[H]`。编译后看第 1 页底部的空白，再把两个 `[H]` 都改成 `[htbp]`，看最后一段文字跑到了哪里。

```latex
\section{Model Overview}
Our model has two parts. Figure~\ref{fig:flow} shows the overall flow.

\begin{figure}[H]
  \centering
  \includegraphics[height=0.42\textheight]{example-image-a}
  \caption{Overall flow of the model}
  \label{fig:flow}
\end{figure}

The second part simulates each checkpoint, as in Figure~\ref{fig:sim}.

\begin{figure}[H]
  \centering
  \includegraphics[height=0.42\textheight]{example-image-b}
  \caption{Simulation of one checkpoint}
  \label{fig:sim}
\end{figure}

This paragraph comes after the second figure in the source code.
```

改成 `[htbp]` 以后，最后一段文字填进了第 1 页的空白，第二张图单独排到第 2 页。正文用编号引用图，读者照样找得到。

建议这样定：正文里的图默认用 `[htbp]`；只有图必须紧挨着某段文字时（比如信里的一张示意图）才用 `[H]`，用完翻一遍 PDF，看有没有大块空白。想让 LaTeX 更愿意把图留在附近，可以写 `[!htbp]`，感叹号会放宽它内部的一些排版限制。

IMMC 预设里的示例图表写的是 `[H]`。换成自己的图表以后，按上面的办法逐张决定留 `[H]` 还是改 `[htbp]`。

## 图要被引用、被解释

一张图放进论文，正文里要有一段话带着读者看它。这段话做三件事：

1. **用编号引出**：写 `Figure~\ref{fig:arrival}`。中间的 `~` 是不断行空格（non-breaking space），防止「Figure」留在行尾、编号掉到下一行。
2. **指出看点**：哪条曲线、哪个区间、和什么相比。
3. **给出结论**：看点说明了什么，接回模型或建议。

图注负责让只看图的人也看得懂：画的是什么、在什么条件下、单位是什么。下面把一句弱的写法和一段好的写法放在一起，数字都是示意数字：

```latex
\section{Sensitivity Analysis}
\textbf{Weak:} The result is shown in the figure below.

\textbf{Better:} Figure~\ref{fig:arrival} plots the average waiting time
against the arrival rate $\lambda$. The curve stays below 5 minutes while
$\lambda < 28$ visitors per minute and then rises sharply. We therefore
recommend opening a fifth checkpoint once the arrival rate reaches 28.

\begin{figure}[htbp]
  \centering
  \includegraphics[width=0.7\linewidth]{example-image}
  \caption{Average waiting time versus arrival rate $\lambda$, with four
  checkpoints open (illustrative)}
  \label{fig:arrival}
\end{figure}
```

标签名按内容起，前面加类型前缀：图用 `fig:`，表用 `tab:`，算法用 `alg:`，代码用 `lst:`。`fig:arrival` 比 `fig:3` 好，图的顺序一调，`fig:3` 就名不副实了。

引用表写 `Table~\ref{tab:...}`，引用算法写 `Algorithm~\ref{alg:...}`。片段前言里加载了 cleveref（增强交叉引用 cross-reference 的宏包），`\Cref{fig:arrival}` 会自动印出「Figure 1」，小写的 `\cref` 印的是缩写「fig. 1」。IMMC 预设没有加载 cleveref，所以论文里写 `Figure~\ref{...}` 最省事。

编译后正文里出现 `??`，说明 `\ref` 没拿到编号：多半是名字拼错了、`\label` 漏写了，或者 `\label` 写在了 `\caption` 前面。

```exercise
title: 给敏感性分析的图加标签，并在正文里引用它
正文里写的是「The figure below」。给图加上 `\label{fig:sensitivity}`（写在 `\caption` 后面），再把正文改成用 `Figure~\ref{fig:sensitivity}` 引用这张图。
--- starter
\section{Sensitivity Analysis}
We change the arrival rate by $\pm 20\%$ and record the total waiting time.
The figure below shows that the waiting time grows quickly once the arrival
rate exceeds the service capacity.

\begin{figure}[htbp]
  \centering
  \includegraphics[width=0.7\linewidth]{example-image-c}
  \caption{Total waiting time versus arrival rate (illustrative)}
\end{figure}
--- answer
\section{Sensitivity Analysis}
We change the arrival rate by $\pm 20\%$ and record the total waiting time.
Figure~\ref{fig:sensitivity} shows that the waiting time grows quickly once
the arrival rate exceeds the service capacity.

\begin{figure}[htbp]
  \centering
  \includegraphics[width=0.7\linewidth]{example-image-c}
  \caption{Total waiting time versus arrival rate (illustrative)}
  \label{fig:sensitivity}
\end{figure}
--- check
source: \\caption\{[^}]*\}\s*\\label\{fig:sensitivity\} | 在 \caption 后面紧跟一行 \label{fig:sensitivity}，顺序不能反
source: Figure~\\ref\{fig:sensitivity\} | 正文里用 Figure~\ref{fig:sensitivity} 引用这张图，名字要和 \label 里的一字不差
source-not: figure below | 把正文里的「The figure below」换成编号引用
```

## 并排子图：subfigure

两张图要对比着看（改进前和改进后、两种方案、两个城市），就并排放在一个 figure 里，每张小图叫子图（subfigure），各有自己的小图注 (a)、(b)，最下面再写一个总图注。用的是 subcaption 宏包的 `subfigure` 环境，片段前言和 IMMC 预设都已加载。

```latex
\begin{figure}[htbp]
  \centering
  \begin{subfigure}[b]{0.48\linewidth}
    \centering
    \includegraphics[width=\linewidth]{example-image-a}
    \caption{Current layout}
    \label{fig:current}
  \end{subfigure}
  \hfill
  \begin{subfigure}[b]{0.48\linewidth}
    \centering
    \includegraphics[width=\linewidth]{example-image-b}
    \caption{With an extra checkpoint}
    \label{fig:extra}
  \end{subfigure}
  \caption{Queue length under two layouts (illustrative)}
  \label{fig:layouts}
\end{figure}

Figure~\ref{fig:layouts} compares the two layouts. The queue in
Figure~\ref{fig:extra} never reaches the entrance.
```

要点：

- `\begin{subfigure}[b]{0.48\linewidth}`：花括号里是这张子图占的宽度，方括号 `[b]` 让并排的子图按底边对齐，高度不一样时图注也能排在同一条线上。
- 子图里面的 `\linewidth` 指的是子图自己的宽度，所以 `width=\linewidth` 正好填满这 0.48。
- 两个子图之间写 `\hfill`，把剩下的空隙推到中间。**中间不能有空行**：空行在 LaTeX 里表示分段，两张图会变成上下排列。
- 每个子图可以有自己的 `\label`，`\ref{fig:extra}` 印出带字母的子图编号。总图注写在最后一个子图之后、`\end{figure}` 之前。
- 三张并排就把宽度改成 `0.32\linewidth`。排成两行两列时，前两个子图之后写 `\par\medskip` 换行，再写后两个。

子图里的字会跟着图一起缩小。0.48 倍行宽的子图，原图要画得比单张图更「粗」：字更大、线更粗，最后一节会算这笔账。

```exercise
title: 用 subfigure 并排两张图，并写一个总图注
左边的图已经放进了 subfigure。把右边那张图（example-image-b）也放进一个宽 `0.48\linewidth` 的 subfigure，给它写子图注 `After`，然后在第二个 subfigure 结束之后写总图注 `Queue length before and after adding a checkpoint (illustrative)`。
--- starter
\begin{figure}[htbp]
  \centering
  \begin{subfigure}[b]{0.48\linewidth}
    \centering
    \includegraphics[width=\linewidth]{example-image-a}
    \caption{Before}
  \end{subfigure}
  \hfill
  \includegraphics[width=0.48\linewidth]{example-image-b}
\end{figure}
--- answer
\begin{figure}[htbp]
  \centering
  \begin{subfigure}[b]{0.48\linewidth}
    \centering
    \includegraphics[width=\linewidth]{example-image-a}
    \caption{Before}
  \end{subfigure}
  \hfill
  \begin{subfigure}[b]{0.48\linewidth}
    \centering
    \includegraphics[width=\linewidth]{example-image-b}
    \caption{After}
  \end{subfigure}
  \caption{Queue length before and after adding a checkpoint (illustrative)}
\end{figure}
--- check
source: \\begin\{subfigure\}[\s\S]*\\begin\{subfigure\} | 右边那张图也要放进 subfigure 环境
source: \\end\{subfigure\}\s*\\caption\{ | 在第二个 subfigure 结束之后紧接着写总图注 \caption{...}
pdf: (b) After | 右边的子图要有自己的 \caption{After}，编出来才有 (b) After
pdf: Queue length before and after adding a checkpoint | 总图注的文字要和题目里给的一致
```

## 表格的骨架：tabular

表格分两层。里层的 `tabular` 是真正的格子；外层的 `table` 是浮动体，负责图注、标签和位置，和 figure 一样。表的标题习惯写在表的**上方**，图的标题写在图的**下方**，所以 table 里 `\caption` 放在 `tabular` 前面。

`\begin{tabular}{...}` 后面的花括号是列格式（column specification），一个字母一列：

| 写法 | 效果 |
|------|------|
| `l` | 左对齐，文字列常用 |
| `c` | 居中，短的符号、编号常用 |
| `r` | 右对齐，数字列常用，个位对着个位 |
| `p{9cm}` | 固定宽度 9cm，内容超长自动换行，顶端对齐 |
| `m{9cm}` | 和 `p` 一样，内容垂直居中（来自 array 宏包，片段前言和 IMMC 预设都有） |

表格内容里，`&` 分隔各列，`\\` 结束一行。每一行的 `&` 个数等于列数减一；多写一个会报 `Extra alignment tab has been changed to \cr`。百分号、下划线这类特殊字符在表格里同样要转义：`\%`、`\_`、`\&`、`\#`。

IMMC 预设的 Notations 一节已经有一张符号表，列格式是 `clc`。说明写长了，中间那列的 `l` 就该换成 `p{}`：

```latex
\begin{table}[htbp]
  \centering
  \caption{Notations}
  \label{tab:notation}
  \begin{tabular}{c p{9cm} c}
    Symbol & Description & Unit \\
    $\lambda$ & Arrival rate of visitors at the main entrance & person/min \\
    $\mu$ & Service rate of one security checkpoint, measured in the busiest hour of the day & person/min \\
    $c$ & Number of checkpoints that are open & -- \\
    $W$ & Average waiting time of a visitor & min \\
  \end{tabular}
\end{table}
```

第二行的说明超过 9cm，自动折成两行。试着把 `p{9cm}` 改成 `l`，看表格怎样冲出右边距。

## 三线表：booktabs

上面那张表一条线都没有，读起来分不清表头和数据。网上很多模板的做法是加满竖线和 `\hline`，格子密密麻麻。学术论文更常用三线表（three-line table）：顶上一条粗线，表头下一条细线，底部一条粗线，**不画竖线**。

booktabs 宏包提供这三条线：

- `\toprule`：表格顶线
- `\midrule`：表头和数据之间的线
- `\bottomrule`：表格底线

它们和 `\hline` 的区别在于粗细不同，线的上下还留了合适的间距，文字不会贴着线。需要给几列加一条分组线时，用 `\cmidrule`，下一节会用到。

```latex
\begin{table}[htbp]
  \centering
  \caption{Average waiting time under three layouts (illustrative numbers)}
  \label{tab:layouts}
  \begin{tabular}{lrrr}
    \toprule
    Layout & Checkpoints & Waiting time (min) & Queue length \\
    \midrule
    Current         & 4 & 12.5 & 38 \\
    Extra lane      & 5 &  8.1 & 24 \\
    Express channel & 5 &  6.7 & 19 \\
    \bottomrule
  \end{tabular}
\end{table}
```

几条习惯一起记住：

- 单位写在表头的括号里，单元格里只写数字。
- 同一列的数字保留相同位数的小数，右对齐。
- 表头的列名尽量短，长的解释放进表注（后面讲）或正文。
- 不用双线，不给单个格子涂颜色。

```exercise
title: 把带竖线的表格改成三线表
这张表用了竖线和 `\hline`。去掉列格式里的竖线，把三处 `\hline` 换成 booktabs 的 `\toprule`、`\midrule`、`\bottomrule`。
--- starter
\begin{table}[htbp]
  \centering
  \caption{Evacuation time of three exit plans (illustrative numbers)}
  \label{tab:exits}
  \begin{tabular}{|l|c|r|}
    \hline
    Plan & Open exits & Evacuation time (s) \\
    \hline
    A & 2 & 412 \\
    B & 3 & 305 \\
    C & 4 & 268 \\
    \hline
  \end{tabular}
\end{table}
--- answer
\begin{table}[htbp]
  \centering
  \caption{Evacuation time of three exit plans (illustrative numbers)}
  \label{tab:exits}
  \begin{tabular}{lcr}
    \toprule
    Plan & Open exits & Evacuation time (s) \\
    \midrule
    A & 2 & 412 \\
    B & 3 & 305 \\
    C & 4 & 268 \\
    \bottomrule
  \end{tabular}
\end{table}
--- check
source: \\toprule | 表格顶上用 \toprule
source: \\midrule | 表头下面用 \midrule
source: \\bottomrule | 表格底部用 \bottomrule
source-not: \\begin\{tabular\}\{[^}]*\x7C | 三线表不画竖线，把列格式里的竖线删掉
source-not: \\hline | 把 \hline 全部换成 booktabs 的三条线
```

## 合并单元格与自动列宽

### \multicolumn 与 \multirow

敏感性分析的结果常常要分组：表头的一格横跨两列，左边的一格纵跨几行。

- `\multicolumn{2}{c}{Waiting time (min)}`：三个参数依次是跨几列、合并后怎么对齐、内容。
- `\multirow{2}{*}{Current}`：依次是跨几行、宽度（`*` 表示按内容自动定宽）、内容。被跨过的下一行，那一格留空，`&` 照写。multirow 宏包片段前言和 IMMC 预设都已加载。
- `\cmidrule(lr){3-4}`：只在第 3 到第 4 列下面画一条细线。`(lr)` 让线的左右两端各缩进一点，两条相邻的 cmidrule 不会连在一起。

```latex
\begin{table}[htbp]
  \centering
  \caption{Sensitivity of waiting time to the arrival rate (illustrative numbers)}
  \label{tab:sensitivity}
  \begin{tabular}{llrr}
    \toprule
    & & \multicolumn{2}{c}{Waiting time (min)} \\
    \cmidrule(lr){3-4}
    Layout & Arrival rate & Mean & Max \\
    \midrule
    \multirow{2}{*}{Current}    & $-10\%$ &  9.8 & 21 \\
                                & $+10\%$ & 15.6 & 34 \\
    \midrule
    \multirow{2}{*}{Extra lane} & $-10\%$ &  6.4 & 14 \\
                                & $+10\%$ &  9.9 & 22 \\
    \bottomrule
  \end{tabular}
\end{table}
```

`\multicolumn{1}{c}{...}` 也常用：只跨一列，作用是单独改一格的对齐方式，比如让右对齐数字列的表头居中。

### tabularx：让文字列自动分宽度

用 `p{}` 时，每列宽度要自己猜，几列加起来还要刚好等于行宽。tabularx 宏包把这件事交给 LaTeX：先定整张表的总宽度，再用 `X` 标出哪些列可以伸缩，这些列平分剩下的宽度，内容自动换行。

```latex
\begin{table}[htbp]
  \centering
  \caption{Strengths and weaknesses of the candidate models}
  \label{tab:models}
  \begin{tabularx}{\linewidth}{l >{\raggedright\arraybackslash}X >{\raggedright\arraybackslash}X}
    \toprule
    Model & Strengths & Weaknesses \\
    \midrule
    Queueing model & Closed-form results that are easy to explain to the event organizer & Assumes that visitors arrive independently of each other \\
    Agent-based simulation & Captures crowding and route choice inside the venue & Needs many runs, and results vary from run to run \\
    \bottomrule
  \end{tabularx}
\end{table}
```

- `\begin{tabularx}{\linewidth}{...}`：比 tabular 多一个参数，就是总宽度，通常写 `\linewidth`。
- `>{\raggedright\arraybackslash}X`：在 X 列前面加上左对齐。窄列里如果两端对齐，单词之间会被撑出很大的空隙，左对齐读起来更顺。只写 `X` 也能编译。
- 结尾是 `\end{tabularx}`，别写成 `\end{tabular}`。

IMMC 预设没有加载 tabularx。要用的话，在 `main.tex` 导言区加一行 `\usepackage{tabularx}`。

## 表格太宽、要加注、要跨页

### 太宽：先改内容，再改格式

表格冲出右边距，按这个顺序处理：

1. **改内容**。表头缩短，长名词换成符号并在表注里解释，单位统一写进表头。
2. **让文字列换行**。把长文字列改成 `p{}` 或 tabularx 的 `X`。
3. **收窄列间距**。在 table 环境里写 `\setlength{\tabcolsep}{4pt}`（默认是 6pt），只影响这一张表。
4. **转置**。列多行少的表把行和列对调，常常就放下了。
5. **拆分**。一张表拆成两张，或者把完整数据挪进附录，正文只留关键的几行。

缩小字号（`\small`、`\footnotesize`）和 `\resizebox` 都会让表里的字变小。IMMC 国际赛要求字号不小于 12pt（以当年通知为准），表格里的字最好也按这条算，拿不准就别让字变小。

`\resizebox{\linewidth}{!}{...}` 把整张表按比例缩放到正好一个行宽，字号和线的粗细一起变。几张表的缩放比例各不相同，全文表格的字就大小不一；表本来比行宽窄，它还会把表放大。只在超出一点点、其他办法都试过时用。

```latex
\begin{table}[htbp]
  \centering
  \caption{Visitors arriving at each gate per hour (illustrative numbers)}
  \label{tab:hourly}
  \resizebox{\linewidth}{!}{%
  \begin{tabular}{l*{12}{r}}
    \toprule
    Gate & 08:00 & 09:00 & 10:00 & 11:00 & 12:00 & 13:00 & 14:00 & 15:00 & 16:00 & 17:00 & 18:00 & 19:00 \\
    \midrule
    North & 120 & 340 & 410 & 380 & 260 & 300 & 390 & 420 & 350 & 280 & 190 & 90 \\
    South &  80 & 210 & 290 & 310 & 220 & 240 & 300 & 330 & 270 & 200 & 140 & 60 \\
    \bottomrule
  \end{tabular}%
  }
\end{table}
```

`l*{12}{r}` 是「一个 l 列加 12 个 r 列」的简写。把 `\resizebox` 那一行和倒数第二行的 `}` 删掉，看原表超出页面多少；再想想把它转置成 13 行 3 列会不会更好。

### 表注：threeparttable

表里某个数需要说明来源或口径时，在数字右上角标一个小字母，说明写在表的正下方，这叫表注（table notes）。threeparttable 宏包让表注和表格一样宽、紧贴在表下面。它不在片段前言里，所以下面是一份完整文档：

```latex
\documentclass[12pt]{article}
\usepackage[a4paper,margin=2.5cm]{geometry}
\usepackage{booktabs}
\usepackage[font=small,labelfont=bf]{caption}
\usepackage{threeparttable}
\pagestyle{empty}
\begin{document}
\begin{table}[htbp]
  \centering
  \begin{threeparttable}
    \caption{Parameters of the queueing model (illustrative numbers)}
    \label{tab:params}
    \begin{tabular}{lrl}
      \toprule
      Parameter & Value & Source \\
      \midrule
      Arrival rate $\lambda$ & 30 & Estimated\tnote{a} \\
      Service rate $\mu$     &  8 & Assumed\tnote{b} \\
      Checkpoints $c$        &  4 & Given in the problem \\
      \bottomrule
    \end{tabular}
    \begin{tablenotes}
      \item[a] Visitors per minute in the busiest hour.
      \item[b] Visitors per minute for one checkpoint; see Assumption A3.
    \end{tablenotes}
  \end{threeparttable}
\end{table}
\end{document}
```

结构是 table 套 threeparttable，里面依次放 `\caption`、`tabular`、`tablenotes`。表里用 `\tnote{a}` 打标记，表注里用 `\item[a]` 对应。用 IMMC 预设时，在 `main.tex` 导言区加 `\usepackage{threeparttable}`。

### 跨页长表：longtable

附录里的数据表经常一页放不下。普通的 tabular 不会分页，longtable 宏包的 `longtable` 环境会自动跨页，并且在每一页重复表头。用法要点：

- longtable 自己就是一个可以分页的表，**不要套在 table 环境里**。`\caption` 写在 longtable 内部第一行，后面跟 `\\`。
- `\endfirsthead` 之前是第一页的表头，`\endhead` 之前是后面每一页的表头，`\endfoot` 之前是除最后一页外每页的表尾，`\endlastfoot` 之前是最后一页的表尾。这四段都写在数据行前面。
- longtable 要编译几遍才能把各页的列宽对齐，平台的编译会自动跑够次数。

下面这份完整文档用 `\vspace` 占掉大半页，模拟前面已经有很多内容，表格从页面下部开始，自然跨到第 2 页：

```latex
\documentclass[12pt]{article}
\usepackage[a4paper,margin=2.5cm]{geometry}
\usepackage{booktabs}
\usepackage{longtable}
\pagestyle{empty}
\begin{document}
\section*{Additional Data}
\vspace{0.6\textheight}% stands in for earlier content
\begin{longtable}{crr}
  \caption{Simulated waiting time of each run (illustrative numbers)}
  \label{tab:runs} \\
  \toprule
  Run & Waiting time (min) & Longest queue \\
  \midrule
  \endfirsthead
  \multicolumn{3}{l}{Table \thetable\ (continued)} \\
  \toprule
  Run & Waiting time (min) & Longest queue \\
  \midrule
  \endhead
  \midrule
  \multicolumn{3}{r}{Continued on next page} \\
  \endfoot
  \bottomrule
  \endlastfoot
  1 & 11.8 & 35 \\
  2 & 12.6 & 39 \\
  3 & 10.9 & 31 \\
  4 & 13.4 & 42 \\
  5 & 12.1 & 36 \\
  6 & 11.5 & 34 \\
  7 & 12.9 & 40 \\
  8 & 13.8 & 44 \\
  9 & 11.2 & 33 \\
  10 & 12.4 & 37 \\
  11 & 12.0 & 36 \\
  12 & 13.1 & 41 \\
  13 & 11.7 & 35 \\
  14 & 12.8 & 38 \\
  15 & 12.2 & 37 \\
  16 & 11.4 & 33 \\
  17 & 13.6 & 43 \\
  18 & 12.3 & 36 \\
\end{longtable}
\end{document}
```

用 IMMC 预设时，在 `main.tex` 导言区加 `\usepackage{longtable}`，长表写进 `sections/appendix.tex` 的 Additional Data 一节。

### 从 Excel 生成：Tables Generator

数据已经在 Excel 里时，手敲 `&` 又慢又容易错。[Tables Generator](https://www.tablesgenerator.com/) 网站可以把 Excel 里复制的单元格粘贴进去，生成 LaTeX 表格代码。生成的代码拿回来再收拾一遍：

- 有竖线和 `\hline` 的，改成三线表；
- 检查 `%`、`_`、`&` 这类字符有没有转义；
- 统一小数位数，把单位挪进表头；
- 外面套上 table 环境，补 `\caption` 和 `\label`。

## 算法伪代码与源代码

### algorithm + algpseudocode

模型里有一套按步骤执行的流程（贪心分配、迭代求解、模拟循环），正文里用伪代码（pseudocode）写清楚，比贴源代码好读得多。`algorithm` 宏包提供浮动体外壳，负责「Algorithm 1」编号和标题；`algpseudocode` 宏包提供里面的 `algorithmic` 环境和各条命令。

```latex
\begin{algorithm}[htbp]
  \caption{Greedy assignment of volunteers to checkpoints}
  \label{alg:greedy}
  \begin{algorithmic}[1]
    \Require expected queue $q_j$ at checkpoints $j = 1, \dots, m$; $n$ volunteers
    \Ensure number of volunteers $v_j$ at each checkpoint
    \State $v_j \gets 0$ for all $j$
    \For{$k = 1$ \textbf{to} $n$}
      \State $j^\ast \gets \arg\max_j \, q_j / (v_j + 1)$ \Comment{busiest checkpoint per volunteer}
      \State $v_{j^\ast} \gets v_{j^\ast} + 1$
    \EndFor
    \If{$v_j = 0$ for some $j$}
      \State \Return infeasible
    \EndIf
    \State \Return $(v_1, \dots, v_m)$
  \end{algorithmic}
\end{algorithm}

Algorithm~\ref{alg:greedy} assigns one volunteer at a time.
```

`\begin{algorithmic}[1]` 里的 `[1]` 表示每 1 行标一个行号。常用命令：

| 命令 | 作用 |
|------|------|
| `\Require`、`\Ensure` | 输入、输出 |
| `\State` | 一步普通操作 |
| `\If{...}`、`\ElsIf{...}`、`\Else`、`\EndIf` | 条件判断 |
| `\For{...}`、`\EndFor` | 循环 |
| `\While{...}`、`\EndWhile` | 当型循环 |
| `\Return` | 返回结果 |
| `\Comment{...}` | 行尾注释 |
| `\gets` | 赋值箭头 ← |

命令首字母大写。每个 `\For` 都要有对应的 `\EndFor`，`\If` 对应 `\EndIf`，少一个就会编译报错。伪代码里的符号要和 Notations 表一致，写到模型的步骤这一层就够，别逐行翻译 Python。

IMMC 预设没有加载这两个宏包，用之前在 `main.tex` 导言区加：

```text
\usepackage{algorithm}
\usepackage{algpseudocode}
```

### listings：把源代码放进附录

IMMC 的参考文献、附录不算页数，完整源代码放在附录。IMMC 预设的 `sections/appendix.tex` 里已经有 Source Code 一节，`main.tex` 里也用 `\lstset` 设好了 listings 的样式（等宽字体、边框、自动折行、行号、关键字着色）。正文里只写一句「The full code is in Appendix A」，别把代码贴进正文占页数。

代码写在 `lstlisting` 环境里，原样排版，不用转义任何字符：

```latex
\appendix
\section{Source Code}
\begin{lstlisting}[language=Python, caption={Simulation of one checkpoint queue}, label={lst:queue}]
import random

def simulate(arrival_rate, service_rate, servers, minutes=600, seed=1):
    """Return the average waiting time (min) at one checkpoint."""
    random.seed(seed)
    t, free_at, waits = 0.0, [0.0] * servers, []
    while t < minutes:
        t += random.expovariate(arrival_rate)
        k = min(range(servers), key=lambda i: free_at[i])
        start = max(t, free_at[k])
        waits.append(start - t)
        free_at[k] = start + random.expovariate(service_rate)
    return sum(waits) / len(waits)

print(simulate(arrival_rate=30, service_rate=8, servers=4))
\end{lstlisting}
```

- `language=Python` 打开 Python 的关键字高亮，也可以写 `Matlab`、`R`、`C++` 等。
- `caption={...}` 和 `label={...}` 给代码加标题和标签，印出来是「Listing 1」。
- 代码里的注释用英文，和论文语言一致。

代码文件很长时，可以把 `.py` 文件传到论文项目里（比如 `code/simulate.py`），用 `\lstinputlisting` 直接读进来，改了代码不用再复制一遍：

```text
\lstinputlisting[language=Python, caption={Simulation of one checkpoint queue}]{code/simulate.py}
```

教程的练习框读不到外部文件，这一行只在你自己的论文项目里用。平台的编译不开 shell-escape，minted 宏包用不了，代码一律用 listings。

## IMMC 里的图表：算页数，字要看得清

### 图表算页数

IMMC 国际赛的正文最多 20 页，图表算在里面；参考文献、附录、AI 使用报告不算页数。中华赛区连摘要页在内不超过 21 页，附录和参考文献不算。两边上限不同，拿不准就按更紧的算，具体以当年通知为准。

这意味着正文里的每张图表都要挣到自己的位置：

- 正文里没有一段话在解释它的图，删掉或挪进附录。
- 几十行的数据表放附录的 Additional Data，正文只留支撑结论的那几行，再写一句「see Appendix B」。
- 两张相关的小图用 subfigure 并排，只占半页。
- 一张图只说一件事。四条曲线挤在一起说不清时，拆成两张子图。

### 图里的字要能看清

评委读的是缩放后的图。用 Python 画图时，按图在论文里的实际尺寸来定画布大小，字号就不会失控。IMMC 预设的页边距是 2.5cm，A4 纸宽 21cm，行宽是 16cm；`width=0.8\linewidth` 的图实际宽约 12.8cm，也就是 5 英寸左右。

```text
import matplotlib.pyplot as plt

plt.rcParams["font.size"] = 11
fig, ax = plt.subplots(figsize=(5, 3.5))   # inches, close to the size in the paper
ax.plot(rates, waits, marker="o")          # rates, waits: your own data
ax.set_xlabel("Arrival rate (visitors per minute)")
ax.set_ylabel("Average waiting time (min)")
fig.savefig("figures/waiting-time.pdf", bbox_inches="tight")
```

反过来算一笔账：画布设成 12 英寸宽（约 30.5cm），插进论文时缩到 12.8cm，缩放比例约 0.42，图里 10pt 的坐标轴标签印出来只有 4pt 左右，打印出来基本看不清。子图更要注意，0.48 倍行宽的子图，画布宽 3 英寸上下比较合适。

几条一起检查：

- 坐标轴有名称和单位，图例不挡住数据。
- 多条曲线除了颜色，再用不同的线型或标记区分，黑白打印也分得开。
- 截图、Excel 图表的标题、水印、窗口里的文件路径，都不能出现学生、指导老师和学校的名字；中华赛区连队伍名称也不能出现。
- 编译后从头翻一遍 PDF：每张图表都有编号，正文里都引用过，没有 `??`。
