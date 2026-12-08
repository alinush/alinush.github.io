---
type: post
tags: Bitcoin
title: "BIP-32: everything you wanted to know, but were afraid to ask"
#date: 2020-11-05 20:45:59
#published: false
permalink: bip-32
#sidebar:
#    nav: cryptomat
#article_header:
#  type: cover
#  image:
#    src: /pictures/.jpg
---

{% capture nonhard %}<span style="color:#cb4b16">non-hardened</span>{% endcapture %}

{: .info}
**tl;dr:** BIP-32[^bip-32] proposes a mechanism to derive a tree of key pairs from a secret seed.
Key pairs are derived deterministically from their parent in the tree.
Every key pair is identified by its unique **(derivation) path** in the tree.
\
\
The nicest feature: a so-called **"extended" public key** at any node in this tree can be given to a semi-trusted party, who cannot spend any funds, but can use it to derive the public keys of its (so-called {{nonhard}}) children.
This is very useful for deriving "pay me" addresses without the need to manage a private key.
\
\
Unfortunately, whenever I read BIP-32, I want to put a bullet through my head.
I am writing this post so I never have to.

<!--more-->

<!-- Here you can define LaTeX macros -->
<div style="display: none;">$
\def\hmac{\mathsf{HMAC\text{-}SHA512}}
\def\k{\myyellow{k}}
\def\K{\myblue{K}}
\def\ckdPrivNonHard{\myyellow{\mathsf{ckdPriv}}_\mathsf{bip\text{-}32}^{\myorange{\mathsf{nonHard}}}}
\def\ckdPubNonHard{\myblue{\mathsf{ckdPub}}_\mathsf{bip\text{-}32}^{\myorange{\mathsf{nonHard}}}}
\def\ckdPrivHard{\myyellow{\mathsf{ckdPriv}}_\mathsf{bip\text{-}32}^{\mygreen{\mathsf{hard}}}}
\def\ckdPrivHardSlip{\myyellow{\mathsf{ckdPriv}}_\mathsf{slip\text{-}10}^{\mygreen{\mathsf{hard}}}}
$</div> <!-- $ -->
{% capture hard %}<span style="color:#15803d; font-weight:700">hardened</span>{% endcapture %}
{% capture Hard %}<span style="color:#15803d; font-weight:700">Hardened</span>{% endcapture %}
{% capture Nonhard %}<span style="color:#cb4b16">Non-hardened</span>{% endcapture %}

## Introduction

BIP-32 allows users to derive many[^like-a-lot] secp256k1 key pairs from their secret **seed**, typically obtained from a BIP-39[^bip-39] **mnemonic**[^what-is-a-mnemonic] and an optional **passphrase**[^why-a-passphrase].
Crucially, key pairs are organized in a **key tree**, and BIP-32 lets users indicate _which_ key pair in this tree they want to derive via a short **derivation path**[^originates-in-bip-83-and-earlier], such as $m/0/1/7$.

Simply put, BIP-32 specifies a deterministic function from a _seed_ and a _derivation path_ to a key pair.

The **root node** stores a key pair derived from the _seed_, while every other node stores a key pair derived from its parent node.
A derivation path is the route from the root to a node: it lists which child to take at each step.

<span id="subtrees"></span>The tree structure lets users group their keys into **subtrees**: e.g., one subtree per account and, within each account, one subtree for receiving addresses and another one for change addresses.
This is nice because subtrees can be **isolated** or **delegated**:

 - <span id="delegation-example"></span>*Delegation:* if you run an online store, you can give your web server the _extended public key_ of your "receiving addresses" node, which lets it derive the public keys in that subtree, so it can show each customer a fresh payment address.
   Yet, a hacker who breaks into the server cannot spend any of your funds.
 - <span id="isolation-example"></span>*Isolation:* if the laptop holding your business account's keys (at $m/0$) gets hacked, your personal account (at $m/1$), which lives in a sibling subtree, stays safe, and so does your _seed_.

The tree has very large arity: each node has $2^{32}$ children[^some-invalid], indexed from $0$ to $2^{32}-1$.

The first $2^{31}$ children are {{nonhard}}, while the last $2^{31}$ are {{hard}}.
(The *Isolation* and *Delegation* goals below explain what this means.)

The tree's **depth** is artificially capped[^artificially] at 255[^depth-1].
Nonetheless, this allows for an astronomical number of keys to be derived[^like-a-lot].

Below is a bird's-eye view of the key tree, following one path from the root down to a leaf at depth 255:
{: #tree-overview}

```mermaid
%%{init: {"themeVariables": {"fontSize": "16px"}, "themeCSS": "marker path { fill: context-stroke !important; stroke: context-stroke !important }"}}%%
graph TD
    r["&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"]
    r -->|"0"| a0["&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"]
    r ~~~ ad0["⋯"]
    r -->|"2<sup>31</sup> - 1"| a1["&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"]
    r -->|"2<sup>31</sup>"| a2["&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"]
    r ~~~ ad2["⋯"]
    r -->|"2<sup>32</sup> - 1"| a3["&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"]
    a2 -->|"0"| b0["&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"]
    a2 ~~~ bd0["⋯"]
    a2 -->|"2<sup>31</sup> - 1"| b1["&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"]
    a2 -->|"2<sup>31</sup>"| b2["&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"]
    a2 ~~~ bd2["⋯"]
    a2 -->|"2<sup>32</sup> - 1"| b3["&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"]
    b1 -.- v["⋮"]
    v -.- w["&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"]
    w -->|"0"| c0["&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"]
    w ~~~ cd0["⋯"]
    w -->|"2<sup>31</sup> - 1"| c1["&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"]
    w -->|"2<sup>31</sup>"| c2["&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"]
    w ~~~ cd2["⋯"]
    w -->|"2<sup>32</sup> - 1"| c3["&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"]
    classDef pnh fill:#fbe3d6,stroke:#cb4b16,stroke-width:2px
    classDef ph fill:#dcfce7,stroke:#15803d,stroke-width:2px
    classDef nh fill:none,stroke:#cb4b16,stroke-dasharray:4 3
    classDef h fill:none,stroke:#15803d,stroke-dasharray:4 3
    classDef any fill:#f3f4f6,stroke:#6b7280,stroke-width:2px
    classDef dots fill:none,stroke:none
    classDef root fill:#f3f4f6,stroke:#6b7280,stroke-width:2px
    class r root
    class a2 ph
    class b1,c0 pnh
    class a3,b2,b3,c2,c3 h
    class a0,a1,b0,c1 nh
    class ad0,ad2,bd0,bd2,v,cd0,cd2 dots
    class w any
    linkStyle 8,14 stroke:#cb4b16,stroke-width:2px
    linkStyle 3 stroke:#15803d,stroke-width:2px
    linkStyle 0,2,6,16 stroke:#cb4b16,stroke-dasharray:3 3
    linkStyle 5,9,11,17,19 stroke:#15803d,stroke-dasharray:3 3
    linkStyle 12,13 stroke:#6b7280
```

<div style="text-align: left; font-size: 0.85em; line-height: 1.4;">
Each edge is labeled with the child's index; orange denotes {{nonhard}} children and green denotes {{hard}} ones.
The solid boxes are the nodes on the path, while the dashed boxes are some of their siblings.
</div>

BIP-32 has several **goals** in mind:

1. **Single backup:** All key pairs can be recovered from just the _seed_, so a single backup of it suffices.
1. **Hierarchy:** Each key pair is identified by its derivation path, so keys can be organized hierarchically (e.g., by account), and any wallet that knows a key's path can re-derive it from the _seed_.
1. *Isolation:* A compromised {{hard}} child private key reveals nothing about its parent's or its siblings' private keys (as in the laptop [example above](#isolation-example)).
1. *Delegation:* You can give someone the extended public key of a node, which reveals none of your private keys, yet lets them derive the public keys of that node's {{nonhard}} descendants (as in the online store [example above](#delegation-example)).
1. _(There may be more that I am missing.)_

The *Isolation* and *Delegation* goals pull in opposite directions.
This is exactly why BIP-32 has two kinds of children:
 - {{Hard}} children give you isolation, but nobody can derive their public keys without their parent's private key.
 - {{Nonhard}} children allow delegation, but give up isolation: <u>a leaked {{nonhard}} child private key, together with its parent's extended public key, reveals the parent's private key</u>. (We explain why [later](#hardened-vs-non-hardened).)

## Notation

 - $\term{a \concat b}$ denotes the concatenation of $a$ and $b$.
 - $\term{G}$ denotes the generator of the secp256k1 elliptic curve; $\term{n}$ denotes its order.
    + BIP-32[^bip-32] is limited to deriving ECDSA key pairs over this curve. SLIP-0010[^slip-0010] generalizes it to other curves (see [below](#slip-0010-key-tree)).
 - $\term{\Gr}$ denotes the group of secp256k1 points, whose identity element is the **point at infinity** $\term{\mathcal{O}}$.
 - $\term{\Z_n}\bydef \\{0,1,2,\ldots,n-1\\}$ denotes the integers modulo $n$, and $\term{\Z_n^\*} \bydef \Z_n \setminus \\{0\\}$ denotes the non-zero ones.
 - $\term{L} \concat \term{R} \gets \term{\hmac(k,m)}$ returns a 64-byte MAC over an arbitrary-length message $m$ under an arbitrary-length key $k$, typically 32 bytes, except when used at the [root of the key tree](#root-node).
    + We split the MAC output into two halves $L$ and $R$, where $\sizeof{L}=\sizeof{R}=32$ bytes.
        * When deriving children, we treat $L$ as a 256-bit big-endian integer called a **tweak**. It could be $\ge n$.
        * We treat $R$ as a 256-bit **[chain code](#what-is-a-chain-code)**.
        * We denote the set of all chain codes by $\term{\mathcal{C}} \bydef \\{0,1\\}^{256}$.
    + When deriving the [$i$th child](#child-nodes) in the BIP-32 key tree, we will denote them by $\term{L_i}$ and $\term{R_i}$. (This will make sense later.)

## BIP-32 key tree

Each **node** of the key tree stores a **private key** $\k \in \Z\_n^\*$, from which its **public key** $\K = \k G$ follows, as well as a _[chain code](#what-is-a-chain-code)_ $c \in \mathcal{C}$, which is used to derive the node's children.
We denote a node by the pair:

$$(\k, c)$$

This pair is also called the node's **extended private key**, while the pair $(\K, c)$ is called the node's **extended public key**.
As explained [later](#ckd-pub-non-hard), the extended public key lets anyone derive the public keys of the node's {{nonhard}} descendants, without revealing any private keys.

The **root node**, denoted by $\term{m}$, stores a pair $(\k_0, c_0)$ derived directly from the _seed_ (see [below](#root-node)).

<span id="child-indices"></span>Every node $(\k, c)$ has $2^{32}$ children, indexed by $\term{i} \in [0, 2^{32})$: 
 - the children at indices $[0, 2^{31})$ are {{nonhard}}:
    + Their public key can be derived from their parent's extended public key.
    + If their private key leaks, together with the parent's extended public key, then their parent's private key leaks.
 - the children at indices $[2^{31}, 2^{32})$ are {{hard}}:
    + Their public key **cannot** be derived from their parent's extended public key.
    + Their private key leaking leaks nothing about their parent's private key nor their siblings', even if the parent's extended public key is leaked.

We denote the child at index $i$ by $(\k_i, c_i)$.

To derive a child, BIP-32 MACs the parent's public key $\K$ (for {{nonhard}} children) or private key $\k$ (for {{hard}} children), together with the child's index $i$, using the parent's chain code $c$ as the MAC key.
(See $\ckdPrivNonHard$ [below](#ckd-priv-non-hard) and $\ckdPrivHard$ [below](#ckd-priv-hard).)

Recall from the introduction that, given the secret _seed_ and a **derivation path**, BIP-32 defines how to derive the key pair of the node that the path identifies.

A derivation path is of the form:

$$\text{path} = m / i_1^{[\prime]} / \cdots / i_d^{[\prime]},\ \text{where}\ i_j \in [0,2^{31}),\forall j$$

Here, $i_j^\prime$ means the child of $i_{j-1}^{[\prime]}$ at index $i_j + 2^{31}$ is {{hard}}.
(The ${} + 2^{31}$ is just an easy way to partition the {{nonhard}} from the {{hard}} children, as depicted in the [first tree picture](#tree-overview).)

For example, $m/5$ is the root's {{nonhard}} child at index $5$, while $m/5'$ is its {{hard}} child at index $2^{31} + 5$, and $m/5'/3$ is the {{nonhard}} child at index $3$ of $m/5'$.

To make the [first picture](#tree-overview) more concrete, the path $m/i_1'/i_2/i_3'/i_4/i_5'$ looks as follows, where $(\k_j, c_j)$ denotes the node at depth $j$ along the path:

```mermaid
%%{init: {"themeVariables": {"fontSize": "16px"}, "themeCSS": "marker path { fill: context-stroke !important; stroke: context-stroke !important }"}}%%
graph TD
    r["<b>m</b><br/><i style='font-family:serif; font-size:1.3em'>(k<sub>0</sub>, c<sub>0</sub>)</i>"]
    r -.- a1["0 … 2<sup>31</sup> - 1"]
    r -.- b1["2<sup>31</sup> … 2<sup>31</sup> + i<sub>1</sub> - 1"]
    r -->|"2<sup>31</sup> + i<sub>1</sub>"| n1["<b>m</b> / <b>i<sub>1</sub>'</b><br/><i style='font-family:serif; font-size:1.3em'>(k<sub>1</sub>, c<sub>1</sub>)</i>"]
    r -.- c1["2<sup>31</sup> + i<sub>1</sub> + 1 … 2<sup>32</sup> - 1"]
    n1 -.- a2["0 … i<sub>2</sub> - 1"]
    n1 -->|"i<sub>2</sub>"| n2["<b>m</b> / <b>i<sub>1</sub>'</b> / <b>i<sub>2</sub></b><br/><i style='font-family:serif; font-size:1.3em'>(k<sub>2</sub>, c<sub>2</sub>)</i>"]
    n1 -.- b2["i<sub>2</sub> + 1 … 2<sup>31</sup> - 1"]
    n1 -.- c2["2<sup>31</sup> … 2<sup>32</sup> - 1"]
    n2 -.- a3["0 … 2<sup>31</sup> - 1"]
    n2 -.- b3["2<sup>31</sup> … 2<sup>31</sup> + i<sub>3</sub> - 1"]
    n2 -->|"2<sup>31</sup> + i<sub>3</sub>"| n3["<b>m</b> / <b>i<sub>1</sub>'</b> / <b>i<sub>2</sub></b> / <b>i<sub>3</sub>'</b><br/><i style='font-family:serif; font-size:1.3em'>(k<sub>3</sub>, c<sub>3</sub>)</i>"]
    n2 -.- c3["2<sup>31</sup> + i<sub>3</sub> + 1 … 2<sup>32</sup> - 1"]
    n3 -.- a4["0 … i<sub>4</sub> - 1"]
    n3 -->|"i<sub>4</sub>"| n4["<b>m</b> / <b>i<sub>1</sub>'</b> / <b>i<sub>2</sub></b> / <b>i<sub>3</sub>'</b> / <b>i<sub>4</sub></b><br/><i style='font-family:serif; font-size:1.3em'>(k<sub>4</sub>, c<sub>4</sub>)</i>"]
    n3 -.- b4["i<sub>4</sub> + 1 … 2<sup>31</sup> - 1"]
    n3 -.- c4["2<sup>31</sup> … 2<sup>32</sup> - 1"]
    n4 -.- a5["0 … 2<sup>31</sup> - 1"]
    n4 -.- b5["2<sup>31</sup> … 2<sup>31</sup> + i<sub>5</sub> - 1"]
    n4 -->|"2<sup>31</sup> + i<sub>5</sub>"| n5["<b>m</b> / <b>i<sub>1</sub>'</b> / <b>i<sub>2</sub></b> / <b>i<sub>3</sub>'</b> / <b>i<sub>4</sub></b> / <b>i<sub>5</sub>'</b><br/><i style='font-family:serif; font-size:1.3em'>(k<sub>5</sub>, c<sub>5</sub>)</i>"]
    n4 -.- c5["2<sup>31</sup> + i<sub>5</sub> + 1 … 2<sup>32</sup> - 1"]
    classDef nh fill:none,stroke:#cb4b16,color:#cb4b16,stroke-dasharray:4 3
    classDef h fill:none,stroke:#15803d,color:#15803d,stroke-dasharray:4 3
    classDef pnh fill:#fbe3d6,stroke:#cb4b16,stroke-width:2px
    classDef ph fill:#dcfce7,stroke:#15803d,stroke-width:2px
    classDef root fill:#f3f4f6,stroke:#6b7280,stroke-width:2px
    class a1,a2,b2,a3,a4,b4,a5 nh
    class b1,c1,c2,b3,c3,c4,b5,c5 h
    class n2,n4 pnh
    class n1,n3,n5 ph
    class r root
    linkStyle 2,10,18 stroke:#15803d,stroke-width:2px
    linkStyle 5,13 stroke:#cb4b16,stroke-width:2px
    linkStyle 0,4,6,8,12,14,16 stroke:#cb4b16
    linkStyle 1,3,7,9,11,15,17,19 stroke:#15803d
```

<div style="text-align: left; font-size: 0.85em; line-height: 1.4;">
Green edges and boxes denote {{hard}} derivation, while orange ones denote {{nonhard}} derivation.
At each level, the solid box is the chosen child, showing its path in bold and its $(\k, c)$ pair in italics, while the label on the edge into it is its index.
Each dashed box stands for a whole <b>range</b> of its siblings (not just one node!).
For example, the dashed box "0 … i<sub>2</sub> - 1" stands for the $i_2$ {{nonhard}} siblings at indices $0, 1, \ldots, i_2 - 1$ (which is an empty range when $i_2 = 0$).
</div>

### Root node

Although BIP-32[^bip-32] calls it the **master node** (which is why derivation paths start with $m$), we refer to it as the _root node_.
It stores $(\k_0, c_0)$ computed as follows:

$$(\k_0, c_0) \leftarrow \hmac(\texttt{"Bitcoin seed"}, \mathsf{seed})$$

Here, $\mathsf{seed}$ is the user's secret of 16 to 64 bytes (BIP-32[^bip-32] recommends 32).
In practice, wallets typically derive a 64-byte $\mathsf{seed}$ from a BIP-39[^bip-39] **mnemonic**[^what-is-a-mnemonic] and an optional **passphrase**[^why-a-passphrase]:

$$
\begin{array}{l}
\mathsf{seed} \leftarrow \mathsf{PBKDF2}(\\
\quad \mathsf{password} = \mathsf{mnemonic},\\
\quad \mathsf{salt} = \texttt{"mnemonic"} \concat \mathsf{passphrase},\\
\quad \mathsf{PRF} = \hmac,\\
\quad \mathsf{iterations} = 2048,\\
\quad \mathsf{length} = 64\ \text{bytes}\\
)
\end{array}
$$

<!-- Both the $\mathsf{password}$ and the $\mathsf{salt}$ arguments are UTF8-encoded in Unicode NFKD normal form before hashing. -->

Lastly, if $\k_0 = 0$ (which happens with probability $2^{-256}$) or $\k_0 \ge n$ (which happens with probability less than $2^{-127}$), BIP-32[^bip-32] deems the root invalid, so the wallet must discard the _seed_ and generate a new one (e.g., from a new mnemonic).

### Child nodes

[Recall that](#child-indices) a child node is either {{nonhard}} (at an index in $[0, 2^{31})$) or {{hard}} (at an index in $[2^{31}, 2^{32})$).
Below, we give algorithms that derive each kind of child from its parent node.
This is the **core** of BIP-32.

In all three algorithms, if an $\term{\textbf{assert}}$ fails, child $i$ is invalid: the algorithm returns "invalid" to the caller, who can then proceed to derive the key for a different index, say, the next one, $i+1$.
This happens with probability less than $2^{-127}$.
{: #invalid-children}

### $\ckdPrivNonHard(\k\_\mathsf{parent} \in \Z\_n^\*,\ c\_\mathsf{parent} \in \mathcal{C},\ i \in [0, 2^{31})) \rightarrow (\k\_i \in \Z\_n^\*,\ c\_i \in \mathcal{C})$
{: #ckd-priv-non-hard}

Derives the $i$th {{nonhard}} child node $$(\k_i, c_i)$$ of the parent node $$(\k_\mathsf{parent}, c_\mathsf{parent})$$ as follows:

 1. $\K_\mathsf{parent} \leftarrow \k_\mathsf{parent} G$
 1. $L_i \concat R_i \leftarrow \hmac(c_\mathsf{parent}, \K_\mathsf{parent} \concat i)$
 1. $\textbf{assert}\ L_i < n$[^confusion-1]
 1. $$\k_i \leftarrow (\k_\mathsf{parent} + L_i) \bmod n$$[^why-add-to-k-parent]
 1. $\textbf{assert}\ \k_i \ne 0$[^confusion-2]
 1. $c_i \leftarrow R_i$

<!--{: .info}
**Encoding convention:**
Before hashing, integers $i < 2^{32}$ are encoded as 4 big-endian (BE) bytes, private keys $\k \in \Z\_n^\*$ as 32 BE bytes, and public keys $\K \bydef \k G$ as their 33-byte compressed point.-->

{: .smallnote}
The message passed to $\hmac$ is always 37 bytes: 33 bytes for $\K_\mathsf{parent}$ (or for $\texttt{0x00} \concat \k_\mathsf{parent}$ in {{hard}} derivation) plus 4 big-endian bytes for $i$.

### $\ckdPubNonHard(\K\_\mathsf{parent} \in \Gr,\ c\_\mathsf{parent} \in \mathcal{C},\ i \in [0, 2^{31})) \rightarrow (\K\_i \in \Gr,\ c\_i \in \mathcal{C})$
{: #ckd-pub-non-hard}

Derives the public key $$\K_i$$ and chain code $c_i$ of the $i$th {{nonhard}} child from the parent's extended public key $$(\K_\mathsf{parent}, c_\mathsf{parent})$$, without knowing $$\k_\mathsf{parent}$$, as follows:

 1. $L_i \concat R_i \leftarrow \hmac(c_\mathsf{parent}, \K_\mathsf{parent} \concat i)$[^chain-code-unlinkable]
 1. $\textbf{assert}\ L_i < n$[^confusion-1]
 1. $\K_i \leftarrow \K_\mathsf{parent} + L_i G$
 1. $\textbf{assert}\ \K_i \ne \mathcal{O}$[^clarify-1]
 1. $c_i \leftarrow R_i$

Its output always matches the private derivation: if $$(\k_i, c_i) = \ckdPrivNonHard(\k_\mathsf{parent}, c_\mathsf{parent}, i)$$, then $$\ckdPubNonHard(\k_\mathsf{parent} G, c_\mathsf{parent}, i) = (\k_i G, c_i)$$, since $$\K_\mathsf{parent} + L_i G = (\k_\mathsf{parent} + L_i) G$$.

There is no {{hard}} counterpart: a {{hard}} child's tweak $L_i$ depends on $$\k_\mathsf{parent}$$, so it cannot be computed from the extended public key.

### $\ckdPrivHard(\k\_\mathsf{parent} \in \Z\_n^\*,\ c\_\mathsf{parent} \in \mathcal{C},\ i \in [2^{31}, 2^{32})) \rightarrow (\k\_i \in \Z\_n^\*,\ c\_i \in \mathcal{C})$
{: #ckd-priv-hard}

Derives the $i$th {{hard}} child node $$(\k_i, c_i)$$ of the parent node $$(\k_\mathsf{parent}, c_\mathsf{parent})$$ as follows:

 1. $L_i \concat R_i \leftarrow \hmac(c_\mathsf{parent}, \texttt{0x00} \concat \k_\mathsf{parent} \concat i)$[^chain-code-when-hardened]
 1. $\textbf{assert}\ L_i < n$[^confusion-1]
 1. $\k_i \leftarrow (\k_\mathsf{parent} + L_i) \bmod n$
 1. $\textbf{assert}\ \k_i \ne 0$[^confusion-2]
 1. $c_i \leftarrow R_i$

{: .smallnote}
The $\texttt{0x00}$ byte pads the 32-byte $\k_\mathsf{parent}$ to the same 33-byte length as a compressed $\K_\mathsf{parent}$.
(Since compressed points always start with $\texttt{0x02}$ or $\texttt{0x03}$, the two kinds of inputs can also never be confused.)

### SLH-DSA observation

Suppose we were only interested in a "hardened derivation only" variant of BIP-32, because our signature scheme of interest does not offer a key homomorphism (e.g., see Ed25519 [below](#why-only-hardened)).
Then, note that the chain code's only purpose is to protect the node's descendants, in case the node's private key leaks but its chain code does not.
So the chain code could even be partly revealed, as long as enough of it stays secret.

We actually leverage this observation to implement SLH-DSA[^slh-dsa] [HD wallets in Aptos](https://github.com/aptos-foundation/AIPs/blob/main/aips/aip-137-post-quantum-aptos-accounts-via-slh-dsa-sha2-128s.md#support-for-bip-32-hd-wallets) in a SLIP-0010[^slip-0010] (quasi-)compliant manner, where the so-called "PK seed" in SLH-DSA is set to the first 16 bytes of the chain code, which thus becomes (partly) public, since the PK seed is part of the SLH-DSA public key.

<!--

Initially I wrote:

 > Another way to look at this is that we expand the first part ($L$) of the HMAC output to 48 (not 32) bytes and shorten the second part ($R$), which is the chain code, to 16 bytes.

But this isn't exactly right because:

 > This would only describe it correctly if the children are derived from the shortened 16-byte chain code. In the actual construction (and in our TS SDK PR's code), the children are derived from the full 32-byte $R$, including the 16 bytes that were moved into the key.
 >
 > So at a leaf, this viewpoint is fine: the 48-byte key is $L$ plus 16 bytes of $R$. But as a view of the whole tree, "shorten $R$ to 16 bytes" suggests the chain code passed down is only the other 16 bytes. A reader who implemented it from that view would derive different keys.

-->

### Hardened vs. non-hardened derivation
{: #hardened-vs-non-hardened}

The two private derivation functions, $\ckdPrivNonHard$ and $\ckdPrivHard$, differ **only** in what is passed to $\hmac$ before $i$: {{nonhard}} uses the parent **public** key $\K_\mathsf{parent}$, while {{hard}} uses the parent **private** key $\k_\mathsf{parent}$.
This small difference is what creates the trade-off between the *Isolation* and *Delegation* goals from the introduction.

{{Nonhard}} derivation enables delegation: since the tweak $L_i$ is computable from $(\K_\mathsf{parent}, c_\mathsf{parent}, i)$ alone, so is the child's public key $\K_i = \K_\mathsf{parent} + L_i G$ (see $\ckdPubNonHard$).
So the parent's extended public key $(\K_\mathsf{parent}, c_\mathsf{parent})$ lets anyone (e.g., a watch-only wallet) derive the public keys of all of the parent's {{nonhard}} descendants, without knowing $\k_\mathsf{parent}$.
But it gives up isolation: anyone who knows $(\K_\mathsf{parent}, c_\mathsf{parent})$ and a leaked child private key $\k_i$ can compute the tweak $L_i$ and thus $\k_\mathsf{parent} = (\k_i - L_i) \bmod n$, which reveals the private keys of the parent's entire subtree.

{{Hard}} derivation provides isolation: since the tweak $L_i$ now depends on the secret $\k_\mathsf{parent}$, a leaked $\k_i$ reveals nothing about $\k_\mathsf{parent}$ or about $\k_i$'s siblings.
But it gives up delegation: without $\k_\mathsf{parent}$, nobody can derive a {{hard}} child's public key.

### $$\mathsf{bip32derive}(\mathsf{seed}, \text{path}) \rightarrow (\k_d, c_d)$$

Below is the full BIP-32 algorithm, which, given the _seed_ and a derivation path, returns the private key and chain code of the node that the path identifies.

{: .smallnote}
Recall that $\text{path} = m / i_1^{[\prime]} / \cdots / i_d^{[\prime]}$, where $i_j^\prime$ means "{{hard}} at index $i_j + 2^{31}$."

1. $(\k_0, c_0) \leftarrow \hmac(\texttt{"Bitcoin seed"}, \mathsf{seed})$
2. For $j = 1, \ldots, d$:
$$(\k_j, c_j) \leftarrow \begin{cases} \ckdPrivHard(\k_{j-1}, c_{j-1}, i_j + 2^{31}) & \text{if the } j\text{th component is } i_j' \text{ (i.e., hardened)} \\ \ckdPrivNonHard(\k_{j-1}, c_{j-1}, i_j) & \text{if the } j\text{th component is } i_j \text{ (i.e., non-hardened)} \end{cases}$$
3. Return $(\k_d, c_d)$.

## SLIP-0010 key tree

SLIP-0010[^slip-0010] generalizes BIP-32 to other curves, including **Ed25519**, for which it only supports {{hard}} derivation.

### Why only hardened derivation?
{: #why-only-hardened}

{{Nonhard}} derivation relies on the fact that adding $L_i$ to the parent's private key adds $L_i G$ to its public key: $\K_i = \K_\mathsf{parent} + L_i G$.
This fails for Ed25519, because an Ed25519 private key $\k$ is not the scalar that multiplies $G$.
Instead, the public key is $\K = \mathcal{H}(\k) \cdot G$, where $\mathcal{H}(\cdot)$ denotes applying SHA-512 and "clamping" the result.
Since hashing destroys the additive structure, nobody (not even the private key holder) can derive a child's public key from its parent's public key.
So SLIP-0010 does not support {{nonhard}} derivation for Ed25519.

### Root node for Ed25519

The root node is derived as in BIP-32, but with a different HMAC key:

$$(\k_0, c_0) \leftarrow \hmac(\texttt{"ed25519 seed"}, \mathsf{seed})$$

Unlike in BIP-32, no validity check is needed, since any 32-byte string is a valid Ed25519 private key.
This different HMAC key also ensures that the same _seed_ yields unrelated key trees for different curves.

### $\ckdPrivHardSlip(\k\_\mathsf{parent} \in \\{0,1\\}^{256},\ c\_\mathsf{parent} \in \mathcal{C},\ i \in [2^{31}, 2^{32})) \rightarrow (\k\_i \in \\{0,1\\}^{256},\ c\_i \in \mathcal{C})$
{: #ckd-priv-hard-slip}

Derives the $i$th {{hard}} child node $(\k_i, c_i)$ of the parent node $(\k_\mathsf{parent}, c_\mathsf{parent})$ as follows:

 1. $L_i \concat R_i \leftarrow \hmac(c_\mathsf{parent}, \texttt{0x00} \concat \k_\mathsf{parent} \concat i)$
 1. $\k_i \leftarrow L_i$
 1. $c_i \leftarrow R_i$

Compared to BIP-32's [$\ckdPrivHard$](#ckd-priv-hard), the HMAC call is the same, but the child's private key is $L_i$ itself, rather than $(\k_\mathsf{parent} + L_i) \bmod n$.
Adding $\k_\mathsf{parent}$ is unnecessary here, since $L_i$ already depends on the secret $\k_\mathsf{parent}$.
There are also no $\textbf{assert}$s, since every $L_i$ is a valid Ed25519 private key.

{: .note}
Ed25519's group does have an order (a prime $\ell \approx 2^{252}$), but $\ckdPrivHardSlip$ neither uses nor needs it.
Since Ed25519 private keys are just 32-byte strings, there is nothing to reduce modulo the order, and no key can be invalid.

{: .note}
SLIP-0010 handles **Curve25519** the same way, with HMAC key $\texttt{"curve25519 seed"}$ at the root.
Ed25519 and Curve25519 are essentially the same curve, but Ed25519 is used for signatures, while Curve25519 (i.e., X25519) is used for Diffie-Hellman key exchange, and the two use different key formats.
Their different HMAC keys ensure that the signing keys and the key-exchange keys derived from the same _seed_ are unrelated.

### Other changes

Besides Ed25519 and Curve25519, SLIP-0010[^slip-0010] supports secp256k1 and **NIST P-256** (a.k.a. secp256r1), and makes a few other changes.

**Different root keys per curve.**
For all four curves, the root is derived as $\hmac(\mathsf{curve}, \mathsf{seed})$, where the HMAC key $\mathsf{curve}$ depends on the curve (and is backwards-compatible with BIP-32 for secp256k1):

| Curve | HMAC key at the root |
|---|---|
| secp256k1 | $\texttt{"Bitcoin seed"}$ (as in BIP-32) |
| NIST P-256 | $\texttt{"Nist256p1 seed"}$ |
| Ed25519 | $\texttt{"ed25519 seed"}$ |
| Curve25519 | $\texttt{"curve25519 seed"}$ |

For Ed25519 and Curve25519, child derivation is {{hard}}-only and works as described [above](#ckd-priv-hard-slip).
For secp256k1 and P-256, child derivation (both {{hard}} and {{nonhard}}) works exactly as in BIP-32, with each curve's own generator $G$ and order $n$, except for the following change.

**For secp256k1 and P-256, invalid keys are retried rather than skipped.**

_Invalid children._
Recall that, when a child is invalid (i.e., $L_i \ge n$ or $\k_i = 0$), BIP-32's[^bip-32] derivation functions return "invalid" to the caller, who can then proceed to derive the key for a different index, say, the next one, $i+1$ (see [above](#invalid-children)).
Instead, SLIP-0010 recomputes $L_i \concat R_i \leftarrow \hmac(c_\mathsf{parent}, \texttt{0x01} \concat R_i \concat i)$ and tries again, until the child is valid.
So, in SLIP-0010, every index has a well-defined child.

_Invalid root._
Similarly, when the root is invalid (i.e., its HMAC output $L \concat R$ has $L = 0$ or $L \ge n$), BIP-32[^bip-32] leaves the root (and thus the whole key tree) undefined.
Instead, SLIP-0010 recomputes $L \concat R \leftarrow \hmac(\mathsf{curve}, L \concat R)$, under the same HMAC key $\mathsf{curve}$ as before (e.g., $\texttt{"Bitcoin seed"}$ for secp256k1), and tries again, until the root is valid.

_Why it matters._
For secp256k1, invalid keys occur with probability less than $2^{-127}$, so SLIP-0010 and BIP-32[^bip-32] agree with overwhelming probability.
But for P-256, whose order $n$ is further below $2^{256}$, invalid keys occur with probability around $2^{-32}$: unlikely, but possible[^p256-prob].

For Ed25519 and Curve25519, none of this applies: every 32-byte string is a valid private key, so neither the root nor any child can be invalid.

## FAQ

### What the !@#$ is a chain code?
{: #what-is-a-chain-code}

The "chain code" terminology is especially unfortunate.
It carries no meaning or cryptographic intuition, and overloads well-defined terms like "chain" and "code."
It's really just a PRF key used to derive each child's **tweak** $L_i$ and chain code $R_i$ from either $\k_\mathsf{parent}$ or $\K_\mathsf{parent}$.
This tweak is then added to the parent's private key to obtain the child's private key $\k_i = (\k_\mathsf{parent} + L_i) \bmod n$.
One advantage of keying the PRF with a separate chain code, rather than with the private key itself, is that a leaked $\k_\mathsf{parent}$ does not, on its own, leak any of its children's keys: deriving them also requires $c_\mathsf{parent}$.

### Why must $L_i < n$?

Recall that both private derivation functions abort when $L_i \ge n$ (see [here](#invalid-children)).
Why not simply reduce $L_i$ modulo $n$ instead?
Because that would **bias** the tweak.
$L_i$ is a uniformly random 256-bit integer, but $n < 2^{256}$, so reducing it modulo $n$ would map two values to every tweak in $[0, 2^{256} - n)$, but only one value to every other tweak.
As a result, the tweaks in $[0, 2^{256} - n)$ would be twice as likely as the others, and so the child private keys $\k_i = (\k_\mathsf{parent} + L_i) \bmod n$ would no longer be uniformly distributed.
In contrast, rejecting $L_i \ge n$ keeps the tweak, and thus the child's private key, uniformly distributed in $\Z_n$.
For secp256k1, the bias would be negligible, since only a $\approx 2^{-127.7}$ fraction of the 256-bit integers are $\ge n$, but for P-256 this fraction is $\approx 2^{-32}$ (see [here](#slip-0010-key-tree)).
(This is also why SLIP-0010[^slip-0010] keeps the rejection, but retries instead of aborting.)

### What do the numbers in a path like $m/44'/0'/0'/0/0$ mean?

BIP-32[^bip-32] itself only knows numeric indices: each path component is a 32-bit unsigned integer.
What's slightly confusing is that even though each node has $2^{32}$ children, the numbers in the path are only in $[0,2^{31})$, not $[0, 2^{32})$.
Instead, the apostrophe, e.g., $i_j'$ instead of $i_j$, is used to indicate that this is the $i_j$th {{hard}} child and the algorithms should add a $2^{31}$ offset to $i_j$ to obtain the child's actual index w.r.t. the parent.

There is no such thing as a string-labeled path in standard BIP-32[^bip-32].
For some reason, the existing online documents always confuse me on this point.

Higher-level standards attach meaning to specific numbers but do **not** change the wire format:

- **BIP-43**[^bip-43] reserves the first {{hard}} component as a "purpose" tag.
- **BIP-44**[^bip-44] uses purpose $44'$ and fixes the path shape
  \begin{align}
  m \,/\, \text{purpose}' \,/\, \text{coin_type}' \,/\, \text{account}' \,/\, \text{change} \,/\, \text{address_index}
  \end{align}
  e.g., $m / 44' / 0' / 0' / 0 / 0$ for the first Bitcoin receiving address. The names (`purpose`, `coin_type`, ...) are documentation; on the wire each is just a number.
- **SLIP-44**[^slip-44] enumerates the `coin_type` numbers (e.g., Bitcoin = $0$, Ethereum = $60$, Aptos = $637$).

### Which nodes hold funds?

Every node in the tree is a valid key pair.
Nothing stops you from using an internal node's key directly.
By convention, though, funds only live at the leaves of the tree.

Internal nodes serve to group related keys into subtrees, as discussed [before](#subtrees).
For example, an account node $m/a$ might have two children $m/a/0$ and $m/a/1$:

 - $m/a/0$'s children are the account's **receiving addresses**, which you give out to others so they can pay you
 - $m/a/1$'s children are the account's **change addresses**, which the wallet uses only to send leftover funds back to itself

Internal nodes are also used for **delegation**: you hand out a node's extended private key $(\k, c)$ or its extended public key $(\K, c)$, so that someone else can derive the whole subtree below it.
BIP-32[^bip-32] discusses many such use cases:

 - give the root's extended private key to a second system, so that both can spend from the same wallet
 - give each office its account node's extended private key, while headquarters keeps the root and can thus see (and spend from) all accounts
 - give a web shop the extended public key of an account's "receiving addresses" node, so it can generate fresh receiving addresses but cannot spend
 - give an auditor the extended public keys of all account nodes, so it sees every transaction but no private key

### What if the attacker knows...

The chain code $c$ of a node $(\k,c)$ is a bit weird: it is **not** public; it is confidential, yet it is shareable.
You are only supposed to give it, as part of the node's _extended public key_ $(\K, c)$, to parties you trust to derive (and thus watch) your public keys, much like a viewing key in Zcash or Monero.

What an attacker can do depends on what additional knowledge it has:

| An attacker who knows... | ...can |
|---|---|
| only $c$ | do essentially nothing, since it also needs $\K$ (and the public keys of internal nodes typically never appear on-chain) |
| $(\K, c)$ | compute the public keys of all of the node's {{nonhard}} descendants, and thus link all of those addresses to one another (a privacy loss, but no funds can be stolen) |
| $(\K, c)$ and any {{nonhard}} child's private key $\k_i$ | compute $\k = (\k_i - L_i) \bmod n$, and thus the private keys of all of the node's descendants (full theft) |
| only $\k$ | spend from the node's own key pair, but not derive its children's keys, which requires $c$ |
| the root's $(\k_0, c_0)$ | derive every key pair in the tree, but still not recover the _seed_: since $(\k_0, c_0) = \hmac(\texttt{"Bitcoin seed"}, \mathsf{seed})$, that would require inverting HMAC-SHA512 |

## Acknowledgements

Thank you to my friend Claude, from our (fre?)enemies at Anthropic, for helping me edit this post, although I wonder whether any time was saved in the process.

[^bip-32]: **BIP-32: Hierarchical Deterministic Wallets**, by Pieter Wuille, 2012, [[URL]](https://github.com/bitcoin/bips/blob/master/bip-0032.mediawiki)
[^slip-0010]: **SLIP-0010: Universal private key derivation from master private key**, by Jochen Hoenicke and Pavol Rusnak, 2016, [[URL]](https://github.com/satoshilabs/slips/blob/master/slip-0010.md)
[^bip-43]: **BIP-43: Purpose Field for Deterministic Wallets**, by Marek Palatinus and Pavol Rusnak, 2014, [[URL]](https://github.com/bitcoin/bips/blob/master/bip-0043.mediawiki)
[^bip-44]: **BIP-44: Multi-Account Hierarchy for Deterministic Wallets**, by Marek Palatinus and Pavol Rusnak, 2014, [[URL]](https://github.com/bitcoin/bips/blob/master/bip-0044.mediawiki)
[^slip-44]: **SLIP-0044: Registered coin types for BIP-0044**, by Pavol Rusnak and Marek Palatinus, 2014, [[URL]](https://github.com/satoshilabs/slips/blob/master/slip-0044.md)
[^bip-49]: **BIP-49: Derivation scheme for P2WPKH-nested-in-P2SH based accounts**, by Daniel Weigl, 2016, [[URL]](https://github.com/bitcoin/bips/blob/master/bip-0049.mediawiki)
[^bip-39]: **BIP-39: Mnemonic code for generating deterministic keys**, by Marek Palatinus and Pavol Rusnak and Aaron Voisine and Sean Bowe, 2013, [[URL]](https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki)
[^depth-1]: A depth 0 tree has just the root. A depth 1 tree has the root and its $2^{32}$ children.
[^what-is-a-mnemonic]: Here, $\mathsf{mnemonic}$ denotes your secret 12 (or 24) words joined into a single sentence (space-separated, in English). 
[^why-a-passphrase]: Why a passphrase, if there is already a mnemonic? One reason is **decoy wallets**: different passphrases yield different $\mathsf{seed}$'s given the same $\mathsf{mnemonic}$, and thus a completely different key tree. So you can keep a small amount of funds under the empty passphrase and your real funds under a secret one. If someone coerces you into unlocking your wallet, you open the decoy, and nothing can prove that another wallet does or doesn't exist.
[^confusion-1]: I think the intended BIP-32 behavior here is to abort, leaving it to the wallet to skip to the next index $i+1$. This is what the reference implementation does: Bitcoin Core's `CKey::Derive` [returns `false`](https://github.com/bitcoin/bitcoin/blob/52562c9546dc3196bf2d7dda67fd40723d70bed5/src/key.cpp#L308-L310). So does btcd, whose `Derive` [returns `ErrInvalidChild`](https://github.com/btcsuite/btcd/blob/2c467023f0cbbc3fee0df6ad1898d957783c6d9f/btcutil/hdkeychain/extendedkey.go#L304) and documents that the caller should skip to the next index. In contrast, bitcoinjs's `bip32` [returns child $i+1$ instead](https://github.com/bitcoinjs/bip32/blob/c8042b82bf85fd4b67e840fb16475dfad2c30edc/ts-src/bip32.ts#L316), and so does `@scure/bip32` ([here](https://github.com/paulmillr/scure-bip32/blob/2.4.0/index.ts#L301)), recursing again if child $i+1$ is also invalid. So, with these libraries, deriving a path that ends in $i$ may silently return child $i+1$. Lastly, rust-bitcoin simply [panics](https://github.com/rust-bitcoin/rust-bitcoin/blob/0a55e31778ad8f9022953e033fa97b52f3afdfe7/key_expression/src/bip32.rs#L994) with "statistically impossible to hit". The Aptos TS SDK [derives secp256k1 keys](https://github.com/aptos-labs/aptos-ts-sdk/blob/6b11be6781d5cc31d80cb24eeff5fa04626e0870/packages/ts-sdk/src/core/crypto/secp256k1.ts#L330) via `@scure/bip32` (v2.4.0), so it inherits the return-child-$i+1$ behavior. Fortunately, all of them agree except with probability less than $2^{-127}$ per derivation step. 
[^confusion-2]: BIP-32 only rejects $\k_i = 0$, not $L_i = 0$: when $L_i = 0$, the child key is just $\k_\mathsf{parent}$, which is perfectly valid. Bitcoin Core (via libsecp256k1's [private key tweaking](https://github.com/bitcoin-core/secp256k1/blob/e3e7d5c6ea5ebaacf430e0cdd6cbb0a593a77875/src/eckey_impl.h#L18-L21)), btcd ([here](https://github.com/btcsuite/btcd/blob/2c467023f0cbbc3fee0df6ad1898d957783c6d9f/btcutil/hdkeychain/extendedkey.go#L330)) and `@scure/bip32` ([here](https://github.com/paulmillr/scure-bip32/blob/2.4.0/index.ts#L305-L309), whose comment says "I_L = 0 is valid unless it produces an invalid child") implement this correctly. However, bitcoinjs's `bip32` checks $L_i$ via [`isPrivate`](https://github.com/bitcoinjs/bip32/blob/c8042b82bf85fd4b67e840fb16475dfad2c30edc/ts-src/bip32.ts#L316), which requires $0 < L_i < n$, so it also rejects $L_i = 0$ and returns child $i+1$ instead. Similarly, rust-bitcoin converts $L_i$ into a `SecretKey`, which must be non-zero, so it [panics](https://github.com/rust-bitcoin/rust-bitcoin/blob/0a55e31778ad8f9022953e033fa97b52f3afdfe7/key_expression/src/bip32.rs#L989-L992) on $L_i = 0$. Fortunately, $L_i = 0$ and $\k_i = 0$ each happen with probability around $2^{-256}$.
[^clarify-1]: Since $\K_i = \K_\mathsf{parent} + L_i G = (\k_\mathsf{parent} + L_i) G$, we have $\K_i = \mathcal{O}$ exactly when $\k_i = 0$. So this check is the public counterpart of the $\k_i \ne 0$ check in $\ckdPrivNonHard$: it ensures that a watch-only wallet, which only has $(\K_\mathsf{parent}, c_\mathsf{parent})$, and the private-key holder agree on which children are invalid. Bitcoin Core (via libsecp256k1's [public key tweaking](https://github.com/bitcoin-core/secp256k1/blob/e3e7d5c6ea5ebaacf430e0cdd6cbb0a593a77875/src/eckey_impl.h#L23-L33)), `@scure/bip32` ([here](https://github.com/paulmillr/scure-bip32/blob/2.4.0/index.ts#L315)) and bitcoinjs's `bip32` ([here](https://github.com/bitcoinjs/bip32/blob/c8042b82bf85fd4b67e840fb16475dfad2c30edc/ts-src/bip32.ts#L343)) do this check consistently with their private derivation (although bitcoinjs rejects $L_i = 0$ on both sides, as explained in the footnote on the $\k_i \ne 0$ check), while rust-bitcoin [panics](https://github.com/rust-bitcoin/rust-bitcoin/blob/0a55e31778ad8f9022953e033fa97b52f3afdfe7/key_expression/src/bip32.rs#L1185) on both sides. However, btcd's public derivation [also rejects](https://github.com/btcsuite/btcd/blob/2c467023f0cbbc3fee0df6ad1898d957783c6d9f/btcutil/hdkeychain/extendedkey.go#L356) $L_i G = \mathcal{O}$ (i.e., $L_i = 0$), which its private derivation [accepts](https://github.com/btcsuite/btcd/blob/2c467023f0cbbc3fee0df6ad1898d957783c6d9f/btcutil/hdkeychain/extendedkey.go#L330). So, when $L_i = 0$, btcd's private derivation returns the child key $\k_\mathsf{parent}$, while its public derivation returns `ErrInvalidChild`, and a btcd watch-only wallet would skip a child that the private-key holder uses. Fortunately, this happens with probability around $2^{-256}$.
[^like-a-lot]: Depth $d$ has $2^{32d}$ nodes, so a tree of depth 255 has about $2^{32 \cdot 255} = 2^{8160}$ nodes (and, without the 1-byte depth limit, infinitely many). But there are only about $2^{256}$ distinct secp256k1 keys, so many nodes must share the same key. Still, actually finding two such nodes is infeasible: it takes about $2^{128}$ work.
[^originates-in-bip-83-and-earlier]: BIP-32 never says "path": it calls the tree a **key tree** and writes $m/3_H/2/5$ as mere shorthand. "Path" and the apostrophe notation come from [BIP-43](https://github.com/bitcoin/bips/blob/master/bip-0043.mediawiki) and [BIP-44](https://github.com/bitcoin/bips/blob/master/bip-0044.mediawiki) (2014), while "derivation path" first appears in [BIP-83](https://github.com/bitcoin/bips/blob/master/bip-0083.mediawiki) (2015) and became standard via [BIP-174](https://github.com/bitcoin/bips/blob/master/bip-0174.mediawiki) (2017).
[^artificially]: Because BIP-32's[^bip-32] file format stores the depth in a single byte. 
[^some-invalid]: As explained [later](#invalid-children), with negligible probability (less than $2^{-127}$), a child can be **invalid**: its slot in the tree exists, but it is empty and does not store a key pair.
[^why-add-to-k-parent]: Why not just set $\k_i$ equal to $L_i$ instead of $\k_\mathsf{parent} + L_i$? Recall that one of the goals is to allow folks to derive only the public key $\K_i\bydef \k_i G$ (via [$\ckdPubNonHard$](#ckd-pub-non-hard)). This is done by giving them $c_\mathsf{parent}$ and $\K_\mathsf{parent}$. Computing $\k_i$ as $\k_\mathsf{parent} + L_i$ ensures $\k_i$ remains secret even to these folks who know $c_\mathsf{parent}$ and $\K_\mathsf{parent}$, while allowing them to derive only the public key $\K_i$.
[^chain-code-unlinkable]: The chain code is what makes the {{nonhard}} children of $\K_\mathsf{parent}$ unlinkable to it. Without it (e.g., if $L_i \concat R_i$ were just a hash of $\K_\mathsf{parent} \concat i$), anyone who sees $\K_\mathsf{parent}$, which may become public (e.g., if it is ever used on-chain), could compute all of its {{nonhard}} children's public keys $\K_i$ and link them to one another and to $\K_\mathsf{parent}$. Worse, a single leaked child private key $\k_i$ would then reveal $\k_\mathsf{parent} = (\k_i - L_i) \bmod n$ to anyone. With the chain code, both attacks additionally require $c_\mathsf{parent}$, which you only share with whomever you want to be able to derive your public keys.
[^chain-code-when-hardened]: Here, the chain code is not needed to protect the parent or the siblings: since the HMAC input already contains the secret $\k_\mathsf{parent}$, nobody can compute this child's tweak without it. In fact, the [root node](#root-node) is derived similarly: by HMAC'ing the secret _seed_ under a public key, the string $\texttt{"Bitcoin seed"}$. However, the chain code does protect the descendants: if $\k_\mathsf{parent}$ leaks but $c_\mathsf{parent}$ does not, an attacker still cannot derive any of the parent's children (see the [SLH-DSA observation](#slh-dsa-observation) below).
[^slh-dsa]: **FIPS 205: Stateless Hash-Based Digital Signature Standard**, by NIST, 2024, [[URL]](https://csrc.nist.gov/pubs/fips/205/final)
[^p256-prob]: Since $L$ is a uniformly random 256-bit integer, $\Pr[L \ge n] = (2^{256} - n) / 2^{256}$. For P-256, $n \approx 2^{256} - 2^{224}$, so this is $\approx 2^{224} / 2^{256} = 2^{-32}$. (For secp256k1, $n \approx 2^{256} - 2^{128.3}$, which gives $\approx 2^{-127.7}$.)
