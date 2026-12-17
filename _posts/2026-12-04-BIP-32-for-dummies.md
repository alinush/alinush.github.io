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
\def\ckdPrivNonHardSlip{\myyellow{\mathsf{ckdPriv}}_\mathsf{slip\text{-}10}^{\myorange{\mathsf{nonHard}}}}
\def\ckdPubNonHardSlip{\myblue{\mathsf{ckdPub}}_\mathsf{slip\text{-}10}^{\myorange{\mathsf{nonHard}}}}
\def\ckdPrivHardSlip{\myyellow{\mathsf{ckdPriv}}_\mathsf{slip\text{-}10}^{\mygreen{\mathsf{hard}}}}
\def\ckdPrivHardEd{\myyellow{\mathsf{ckdPriv}}_\mathsf{ed25519}^{\mygreen{\mathsf{hard}}}}
$</div> <!-- $ -->
{% capture hard %}<span style="color:#15803d; font-weight:700">hardened</span>{% endcapture %}
{% capture Hard %}<span style="color:#15803d; font-weight:700">Hardened</span>{% endcapture %}
{% capture Nonhard %}<span style="color:#cb4b16">Non-hardened</span>{% endcapture %}

## Notation

 - $\term{a \concat b}$ denotes the concatenation of $a$ and $b$.
 - $\term{G}$ denotes the generator of the secp256k1 elliptic curve, $\term{n}$ its order, and $\term{\Gr}$ its group of points, whose identity is the **point at infinity** $\term{\mathcal{O}}$.
    + BIP-32[^bip-32] is limited to ECDSA key pairs over this curve; SLIP-0010[^slip-0010] generalizes it to other curves (see [below](#slip-0010-key-tree)).
 - $\term{\Z_n}$ denotes the integers modulo $n$, and $\term{\Z_n^\*} \bydef \Z_n \setminus \\{0\\}$ the non-zero ones.
 - $\term{L} \concat \term{R} \gets \term{\hmac(k,m)}$ denotes a 64-byte MAC over $m$ under key $k$, split into 32-byte halves:
    + $L$ is parsed as a big-endian integer called a **tweak**, which could be $\ge n$.
    + $R$ is called a **[chain code](#what-is-a-chain-code)**, and $\term{\mathcal{C}} \bydef \\{0,1\\}^{256}$ denotes the set of all chain codes.
    + When deriving the $i$th child, we denote them by $\term{L_i}$ and $\term{R_i}$.

## BIP-32 key tree

BIP-32[^bip-32] derives many[^like-a-lot] key pairs from a secret **seed**, organized in a **key tree**.
Each **node** of the tree stores a **private key** $\k \in \Z\_n^\*$, with **public key** $\K = \k G$, and a _chain code_ $c \in \mathcal{C}$.
We call $(\k, c)$ the node's **extended private key**, and $(\K, c)$ its **extended public key**.
The **root node**, denoted by $\term{m}$, stores $(\k_0, c_0)$, derived from the _seed_ (see [below](#root-node)).

<span id="child-indices"></span>Each node has $2^{32}$ children[^some-invalid], indexed by $\term{i} \in [0, 2^{32})$, where the $i$th child $(\k_i, c_i)$ is derived from its parent (see [below](#child-nodes)):
 - Children at $i < 2^{31}$ are {{nonhard}}: their public keys can be derived from their parent's _extended public key_, which enables **delegation** (see use cases [here](#which-nodes-hold-funds)).
   But, if a {{nonhard}} child's private key leaks along with its parent's _extended public key_, then so does the parent's private (!!) key.
 - Children at $i \ge 2^{31}$ are {{hard}}: their public keys **cannot** be derived without their parent's private key, but they provide **isolation**: a leaked {{hard}} child private key reveals nothing about its parent's or siblings' private keys, even along with the parent's _extended public key_.

(We delve into {{hard}} vs. {{nonhard}} derivation [later](#hardened-vs-non-hardened).)

A node is identified by its **derivation path**[^originates-in-bip-83-and-earlier] from the root:

$$\text{path} = m / i_1^{[\prime]} / \cdots / i_d^{[\prime]},\ \text{where}\ i_j \in [0,2^{31}),\forall j$$
{: #derivation-path}

Each component picks a child of the node identified by the path so far: $i_j$ picks the {{nonhard}} child at index $i_j$, while $i_j'$ picks the {{hard}} child at index $i_j + 2^{31}$.

e.g., $m/5'/3$ is the {{nonhard}} child at index $3$ of the root's {{hard}} child at index $2^{31} + 5$.
{: style="text-align: center;"}

The tree's **depth** (i.e., the maximum $d$) is artificially capped[^artificially] at 255[^depth-1].
Since every key pair is a deterministic function of the _seed_ and its _derivation path_, a **single backup** of the _seed_ suffices to recover all of them.
Keys can also be organized into **subtrees** (e.g., one per account, as in the [FAQ](#which-nodes-hold-funds)), which can be _isolated_ from one another: e.g., if the laptop holding your business account's keys (at $m/0'$) gets hacked, your personal account (at $m/1'$) and your _seed_ stay safe.

The figure below depicts the path $m/i_1'/i_2/i_3'/i_4/i_5'$, where $(\k_j, c_j)$ denotes the node at depth $j$ along the path:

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
Green denotes {{hard}} and orange denotes {{nonhard}}.
At each level, the solid box is the chosen child, and the edge into it is labeled with its index.
Each dashed box stands for a whole <b>range</b> of siblings: e.g., "0 … i<sub>2</sub> - 1" stands for the $i_2$ {{nonhard}} siblings at indices $0, \ldots, i_2 - 1$ (an empty range when $i_2 = 0$).
</div>

### Root node

To compute the _root node_, which BIP-32[^bip-32] calls the **master node**[^master-node-m], the wallet first derives a 16- to 64-byte _seed_ (32 bytes recommended) from a BIP-39[^bip-39] **mnemonic**[^what-is-a-mnemonic] and an optional **passphrase**[^why-a-passphrase]:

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

Then, the root node is computed as:

$$(\k_0, c_0) \leftarrow \hmac(\texttt{"Bitcoin seed"}, \mathsf{seed})$$

<!-- Both the $\mathsf{password}$ and the $\mathsf{salt}$ arguments are UTF8-encoded in Unicode NFKD normal form before hashing. -->

If $\k_0 = 0$ (probability $2^{-256}$) or $\k_0 \ge n$ (probability less than $2^{-127}$), BIP-32[^bip-32] deems the root invalid, so the wallet must generate a new _seed_ (e.g., from a new mnemonic).

### Child nodes

The core of BIP-32[^bip-32] are the three algorithms below for deriving a {{hard}} or {{nonhard}} child from its parent.

{: .smallnote}
If an $\term{\textbf{assert}}$ fails (probability less than $2^{-127}$), child $i$ is **invalid**: the algorithm returns "invalid" and the caller may derive a different index instead, say, $i+1$.
{: #invalid-children}

### $\ckdPrivNonHard(\k\_\mathsf{parent} \in \Z\_n^\*,\ c\_\mathsf{parent} \in \mathcal{C},\ i \in [0, 2^{31})) \rightarrow (\k\_i \in \Z\_n^\*,\ c\_i \in \mathcal{C})$
{: #ckd-priv-non-hard}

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

Derives a {{nonhard}} child's public key and chain code from its parent's _extended public key_:

 1. $L_i \concat R_i \leftarrow \hmac(c_\mathsf{parent}, \K_\mathsf{parent} \concat i)$[^chain-code-unlinkable]
 1. $\textbf{assert}\ L_i < n$[^confusion-1]
 1. $\K_i \leftarrow \K_\mathsf{parent} + L_i G$
 1. $\textbf{assert}\ \K_i \ne \mathcal{O}$[^clarify-1]
 1. $c_i \leftarrow R_i$

Since $$\K_\mathsf{parent} + L_i G = (\k_\mathsf{parent} + L_i) G$$, this always matches the private derivation: $$\ckdPubNonHard(\k_\mathsf{parent} G, c_\mathsf{parent}, i) = (\k_i G, c_i)$$.

### $\ckdPrivHard(\k\_\mathsf{parent} \in \Z\_n^\*,\ c\_\mathsf{parent} \in \mathcal{C},\ i \in [2^{31}, 2^{32})) \rightarrow (\k\_i \in \Z\_n^\*,\ c\_i \in \mathcal{C})$
{: #ckd-priv-hard}

 1. $L_i \concat R_i \leftarrow \hmac(c_\mathsf{parent}, \texttt{0x00} \concat \k_\mathsf{parent} \concat i)$[^chain-code-when-hardened]
 1. $\textbf{assert}\ L_i < n$[^confusion-1]
 1. $\k_i \leftarrow (\k_\mathsf{parent} + L_i) \bmod n$
 1. $\textbf{assert}\ \k_i \ne 0$[^confusion-2]
 1. $c_i \leftarrow R_i$

{: .smallnote}
The $\texttt{0x00}$ byte pads the 32-byte $\k_\mathsf{parent}$ to the same 33-byte length as a compressed $\K_\mathsf{parent}$.
(Since compressed points always start with $\texttt{0x02}$ or $\texttt{0x03}$, the two kinds of inputs can also never be confused.)

### Hardened vs. non-hardened derivation
{: #hardened-vs-non-hardened}

The two private derivations differ **only** in whether the parent's public key $\K_\mathsf{parent}$ or private key $\k_\mathsf{parent}$ is MAC'd before $i$.

In {{nonhard}} derivation, the _tweak_ $L_i$, and thus the child's public key $\K_i = \K_\mathsf{parent} + L_i G$, can be computed from the parent's _extended public key_ $(\K_\mathsf{parent}, c_\mathsf{parent})$ alone: this enables _delegation_, but anyone who also learns $\k_i$ can compute $\k_\mathsf{parent} = (\k_i - L_i) \bmod n$, and thus the parent's entire subtree.

In {{hard}} derivation, $L_i$ depends on the secret $\k_\mathsf{parent}$: this provides _isolation_, but nobody can derive the child's public key without $\k_\mathsf{parent}$, which is why $\ckdPubNonHard$ has no {{hard}} counterpart.

### $$\mathsf{bip32derive}(\mathsf{seed}, \text{path}) \rightarrow (\k_d, c_d)$$
{: #bip32derive}

1. Parse $\text{path}$ as $m / i_1^{[\prime]} / \cdots / i_d^{[\prime]}$, where $i_j \in [0,2^{31})$ (see [above](#derivation-path))
2. $(\k_0, c_0) \leftarrow \hmac(\texttt{"Bitcoin seed"}, \mathsf{seed})$
3. For $j = 1, \ldots, d$:
$$(\k_j, c_j) \leftarrow \begin{cases} \ckdPrivHard(\k_{j-1}, c_{j-1}, i_j + 2^{31}) & \text{if the } j\text{th component is } i_j' \text{ (i.e., hardened)} \\ \ckdPrivNonHard(\k_{j-1}, c_{j-1}, i_j) & \text{if the } j\text{th component is } i_j \text{ (i.e., non-hardened)} \end{cases}$$
4. Return $(\k_d, c_d)$.

## SLIP-0010 key tree

SLIP-0010[^slip-0010] generalizes BIP-32[^bip-32] from secp256k1 to **NIST P-256** (a.k.a. secp256r1), **Ed25519** and **Curve25519**.

The root node is still computed as $\hmac(\mathsf{curve}, \mathsf{seed})$, but the HMAC key $\mathsf{curve}$ now depends on the curve, so the same _seed_ yields unrelated key trees for different curves:

| Curve | HMAC key at the root |
|---|---|
| secp256k1 | $\texttt{"Bitcoin seed"}$ (as in BIP-32) |
| NIST P-256 | $\texttt{"Nist256p1 seed"}$ |
| Ed25519 | $\texttt{"ed25519 seed"}$ |
| Curve25519 | $\texttt{"curve25519 seed"}$ |

For secp256k1 and P-256, derivation works as in BIP-32[^bip-32], with each curve's own $G$ and $n$, except that _invalid_ keys are retried rather than skipped, as explained next.
For Ed25519 and Curve25519, only {{hard}} derivation is supported, and it works [differently](#why-only-hardened).

### Retrying invalid keys (secp256k1 and P-256)
{: #slip-0010-retries}

Whenever BIP-32[^bip-32] would deem a key _invalid_, SLIP-0010[^slip-0010] instead re-derives it by HMAC'ing the failed HMAC output, until the key is valid.
So every index has a well-defined child, and SLIP-0010[^slip-0010] diverges from BIP-32[^bip-32] with probability less than $2^{-127}$ for secp256k1, but around $2^{-32}$ for P-256, whose order $n$ is further below $2^{256}$[^p256-prob].
Below are the full algorithms, with the changes from BIP-32[^bip-32] in boxes.

For the root node, SLIP-0010[^slip-0010] re-HMACs the entire failed output $L \concat R$, under the same HMAC key $\mathsf{curve}$:

 1. $L \concat R \leftarrow \hmac(\mathsf{curve}, \mathsf{seed})$
 1. $\magentabox{\begin{array}{l}\textbf{while}\ L = 0\ \textbf{or}\ L \ge n:\\\\ \quad L \concat R \leftarrow \hmac(\mathsf{curve}, L \concat R)\end{array}}$
 1. $(\k_0, c_0) \leftarrow (L, R)$

For a child, SLIP-0010[^slip-0010] re-HMACs only the right half $R_i$ of the failed output, prefixed by $\texttt{0x01}$, under the same chain code $c_\mathsf{parent}$ and with the same index $i$.

### $\ckdPrivNonHardSlip(\k\_\mathsf{parent} \in \Z\_n^\*,\ c\_\mathsf{parent} \in \mathcal{C},\ i \in [0, 2^{31})) \rightarrow (\k\_i \in \Z\_n^\*,\ c\_i \in \mathcal{C})$
{: #ckd-priv-non-hard-slip}

 1. $\K_\mathsf{parent} \leftarrow \k_\mathsf{parent} G$
 1. $L_i \concat R_i \leftarrow \hmac(c_\mathsf{parent}, \K_\mathsf{parent} \concat i)$
 1. $\magentabox{\begin{array}{l}\textbf{while}\ L_i \ge n\ \textbf{or}\ (\k_\mathsf{parent} + L_i) \bmod n = 0:\\\\ \quad L_i \concat R_i \leftarrow \hmac(c_\mathsf{parent}, \texttt{0x01} \concat R_i \concat i)\end{array}}$
 1. $\k_i \leftarrow (\k_\mathsf{parent} + L_i) \bmod n$
 1. $c_i \leftarrow R_i$

{: .smallnote}
The $\texttt{0x01}$ prefix distinguishes the retries' HMAC messages from the first attempt's, which start with $\texttt{0x00}$ ({{hard}}) or with $\texttt{0x02}$ or $\texttt{0x03}$ ({{nonhard}}).

### $\ckdPubNonHardSlip(\K\_\mathsf{parent} \in \Gr,\ c\_\mathsf{parent} \in \mathcal{C},\ i \in [0, 2^{31})) \rightarrow (\K\_i \in \Gr,\ c\_i \in \mathcal{C})$
{: #ckd-pub-non-hard-slip}

 1. $L_i \concat R_i \leftarrow \hmac(c_\mathsf{parent}, \K_\mathsf{parent} \concat i)$
 1. $\magentabox{\begin{array}{l}\textbf{while}\ L_i \ge n\ \textbf{or}\ \K_\mathsf{parent} + L_i G = \mathcal{O}:\\\\ \quad L_i \concat R_i \leftarrow \hmac(c_\mathsf{parent}, \texttt{0x01} \concat R_i \concat i)\end{array}}$
 1. $\K_i \leftarrow \K_\mathsf{parent} + L_i G$
 1. $c_i \leftarrow R_i$

This still matches the private derivation, since the retries only need $R_i$, and since $\K_\mathsf{parent} + L_i G = \mathcal{O}$ exactly when $(\k_\mathsf{parent} + L_i) \bmod n = 0$.

### $\ckdPrivHardSlip(\k\_\mathsf{parent} \in \Z\_n^\*,\ c\_\mathsf{parent} \in \mathcal{C},\ i \in [2^{31}, 2^{32})) \rightarrow (\k\_i \in \Z\_n^\*,\ c\_i \in \mathcal{C})$
{: #ckd-priv-hard-slip}

 1. $L_i \concat R_i \leftarrow \hmac(c_\mathsf{parent}, \texttt{0x00} \concat \k_\mathsf{parent} \concat i)$
 1. $\magentabox{\begin{array}{l}\textbf{while}\ L_i \ge n\ \textbf{or}\ (\k_\mathsf{parent} + L_i) \bmod n = 0:\\\\ \quad L_i \concat R_i \leftarrow \hmac(c_\mathsf{parent}, \texttt{0x01} \concat R_i \concat i)\end{array}}$
 1. $\k_i \leftarrow (\k_\mathsf{parent} + L_i) \bmod n$
 1. $c_i \leftarrow R_i$

### Why only hardened derivation for Ed25519?
{: #why-only-hardened}

{{Nonhard}} derivation relies on adding $L_i$ to the parent's private key adding $L_i G$ to its public key.
This fails for Ed25519, whose public key is $\K = \mathcal{H}(\k) \cdot G$, where $\mathcal{H}(\cdot)$ applies SHA-512 and "clamps" the result: hashing destroys the additive structure, so nobody (not even the private key holder) can derive a child's public key from its parent's public key.

### $\ckdPrivHardEd(\k\_\mathsf{parent} \in \\{0,1\\}^{256},\ c\_\mathsf{parent} \in \mathcal{C},\ i \in [2^{31}, 2^{32})) \rightarrow (\k\_i \in \\{0,1\\}^{256},\ c\_i \in \mathcal{C})$
{: #ckd-priv-hard-ed}

 1. $L_i \concat R_i \leftarrow \hmac(c_\mathsf{parent}, \texttt{0x00} \concat \k_\mathsf{parent} \concat i)$
 1. $\k_i \leftarrow L_i$
 1. $c_i \leftarrow R_i$

Unlike in [$\ckdPrivHard$](#ckd-priv-hard), $\k_i$ is $L_i$ itself, since $L_i$ already depends on the secret $\k_\mathsf{parent}$.
There are no $\textbf{assert}$s (nor a root check), since every 32-byte string is a valid private key: nothing is reduced modulo the group order (a prime $\ell \approx 2^{252}$ for Ed25519).

{: .smallnote}
Ed25519 (for signatures) and Curve25519 (i.e., X25519, for Diffie-Hellman key exchange) are essentially the same curve, with different key formats.
Their different HMAC keys ensure that the signing keys and the key-exchange keys derived from the same _seed_ are unrelated.

### SLH-DSA observation

On Aptos[^aptos], we want to support SLH-DSA[^slh-dsa] signatures, which also lack a key homomorphism.
Thus, we only need {{hard}} derivation.
Our approach is to extend SLIP-0010 in a (quasi-)compliant manner, where the so-called "PK seed" in SLH-DSA is set to the first 16 bytes of the chain code, which thus becomes (partly) public, since the PK seed is part of the SLH-DSA public key.
This is safe since the chain code's only purpose in BIP-32 is to protect the node's descendants, in case the node's private key leaks but its chain code does not.
So the chain code can be partly revealed, as long as enough of it stays secret.

Specifically, AIP-137[^aip-137-key-derivation] derives the SLH-DSA private key at a path $m / i_1' / \cdots / i_d'$ as follows, where the changes from SLIP-0010's Ed25519 derivation are in boxes:

 1. $(\k_0, c_0) \leftarrow \hmac(\magentabox{\texttt{"SLH-DSA-SHA2-128s seed"}}, \mathsf{seed})$
 1. For $j = 1, \ldots, d$: $(\k_j, c_j) \leftarrow \ckdPrivHardEd(\k_{j-1}, c_{j-1}, i_j + 2^{31})$ (see [here](#ckd-priv-hard-ed))
 1. $\magentabox{\mathsf{SK.seed} \concat \mathsf{SK.prf} \leftarrow \k_d}$
 1. $\magentabox{\mathsf{PK.seed} \leftarrow \text{the first 16 bytes of}\ c_d}$
 1. Return the 48-byte SLH-DSA private key $(\mathsf{SK.seed}, \mathsf{SK.prf}, \mathsf{PK.seed})$.

{: .smallnote}
Each of the three seeds is 16 bytes.
From them, SLH-DSA's key generation computes a 16-byte $\mathsf{PK.root}$, and the 32-byte public key is $(\mathsf{PK.seed}, \mathsf{PK.root})$[^slh-dsa].
Note that the full 32-byte chain codes are still used for derivation: e.g., the children of the node at $m / i_1' / \cdots / i_d'$ are derived from all of $c_d$.

<!--

Initially I wrote:

 > Another way to look at this is that we expand the first part ($L$) of the HMAC output to 48 (not 32) bytes and shorten the second part ($R$), which is the chain code, to 16 bytes.

But this isn't exactly right because:

 > This would only describe it correctly if the children are derived from the shortened 16-byte chain code. In the actual construction (and in our TS SDK PR's code), the children are derived from the full 32-byte $R$, including the 16 bytes that were moved into the key.
 >
 > So at a leaf, this viewpoint is fine: the 48-byte key is $L$ plus 16 bytes of $R$. But as a view of the whole tree, "shorten $R$ to 16 bytes" suggests the chain code passed down is only the other 16 bytes. A reader who implemented it from that view would derive different keys.

-->

### ML-DSA observation
{: #ml-dsa-observation}

ML-DSA[^ml-dsa] signatures also lack a key homomorphism, so (again) we only need {{hard}} derivation.
But, unlike for SLH-DSA above, nothing needs to change: SLIP-0010's Ed25519 derivation can be reused as is, with only a new HMAC key at the root.
This is because an ML-DSA private key can be stored as a single 32-byte **seed** $\xi$, which ML-DSA's key generation deterministically "expands" into the full key pair[^ml-dsa].
So, just like an Ed25519 private key, every 32-byte ML-DSA private key can be set to $L_i$ directly.
In particular, no part of the chain code is revealed: all public parts of the key pair are derived from $\xi$ itself.

Specifically, the ML-DSA private key at a path $m / i_1' / \cdots / i_d'$ is derived as follows, where the changes from SLIP-0010's Ed25519 derivation are in boxes:

 1. $(\k_0, c_0) \leftarrow \hmac(\magentabox{\texttt{"ML-DSA-44 seed"}}, \mathsf{seed})$
 1. For $j = 1, \ldots, d$: $(\k_j, c_j) \leftarrow \ckdPrivHardEd(\k_{j-1}, c_{j-1}, i_j + 2^{31})$ (see [here](#ckd-priv-hard-ed))
 1. $\magentabox{\xi \leftarrow \k_d}$
 1. Return the 32-byte ML-DSA private key seed $\xi$.

## FAQ

### What the !@#$ is a chain code?
{: #what-is-a-chain-code}

The "chain code" terminology is especially unfortunate: it carries no cryptographic intuition, and overloads well-defined terms like "chain" and "code."
It's really just a PRF key, used to derive each child's _tweak_ $L_i$ and chain code $R_i$ from either $\k_\mathsf{parent}$ or $\K_\mathsf{parent}$.
One advantage of keying the PRF with a separate chain code, rather than with the private key itself, is that a leaked $\k_\mathsf{parent}$ does not, on its own, leak any of its children's keys: deriving them also requires $c_\mathsf{parent}$.

### Why must $L_i < n$?

Reducing $L_i$ modulo $n$ instead would **bias** the _tweak_: since $n < 2^{256}$, every tweak in $[0, 2^{256} - n)$ would have two preimages, and thus be twice as likely as the others, so child private keys would no longer be uniformly distributed in $\Z_n$.
For secp256k1, the bias would be negligible, since only a $\approx 2^{-127.7}$ fraction of 256-bit integers are $\ge n$, but for P-256 this fraction is $\approx 2^{-32}$[^p256-prob].
(This is also why SLIP-0010[^slip-0010] keeps the rejection, but [retries](#slip-0010-retries) instead of aborting.)

### What do the numbers in a path like $m/44'/0'/0'/0/0$ mean?

BIP-32[^bip-32] only knows numeric indices: there is no such thing as a string-labeled path (for some reason, online documents always confuse me on this point).
Higher-level standards attach meaning to specific numbers, but do **not** change the wire format:

- **BIP-43**[^bip-43] reserves the first {{hard}} component as a "purpose" tag.
- **BIP-44**[^bip-44] uses purpose $44'$ and fixes the path shape
  \begin{align}
  m \,/\, \text{purpose}' \,/\, \text{coin_type}' \,/\, \text{account}' \,/\, \text{change} \,/\, \text{address_index}
  \end{align}
  e.g., $m / 44' / 0' / 0' / 0 / 0$ for the first Bitcoin receiving address. The names are documentation; on the wire, each is just a number.
- **SLIP-44**[^slip-44] enumerates the `coin_type` numbers (e.g., Bitcoin = $0$, Ethereum = $60$, Aptos = $637$).

### Which nodes hold funds?
{: #which-nodes-hold-funds}

Every node is a valid key pair, and nothing stops you from using an internal node's key directly, but, by convention, funds only live at the leaves.
Internal nodes group related keys into _subtrees_: e.g., an account node $m/a$ may have a child $m/a/0$, whose children are the account's **receiving addresses** (which you give out to get paid), and a child $m/a/1$, whose children are its **change addresses** (to which the wallet sends leftover funds).
Internal nodes are also used for _delegation_, by handing out their _extended private key_ or _extended public key_.
BIP-32[^bip-32] discusses many such use cases:

 - give the root's _extended private key_ to a second system, so that both can spend from the same wallet
 - give each office its account node's _extended private key_, while headquarters keeps the root and can thus see (and spend from) all accounts
 - give a web shop the _extended public key_ of an account's "receiving addresses" node, so it can generate fresh receiving addresses but cannot spend
 - give an auditor the _extended public keys_ of all account nodes, so it sees every transaction but no private key

### What if the attacker knows...

A node's chain code $c$ is a bit weird: it is not public, yet it is shareable, as part of the node's _extended public key_ $(\K, c)$, with parties you trust to derive (and thus watch) your public keys, much like a viewing key in Zcash or Monero.
What an attacker can do depends on what it knows:

| An attacker who knows... | ...can |
|---|---|
| only $c$ | do essentially nothing, since it also needs $\K$ (and the public keys of internal nodes typically never appear on-chain) |
| $(\K, c)$ | compute the public keys of all of the node's {{nonhard}} descendants, and thus link all of those addresses to one another (a privacy loss, but no funds can be stolen) |
| $(\K, c)$ and any {{nonhard}} child's private key $\k_i$ | compute $\k = (\k_i - L_i) \bmod n$, and thus the private keys of all of the node's descendants (full theft) |
| only $\k$ | spend from the node's own key pair, but not derive its children's keys, which requires $c$ |
| the root's $(\k_0, c_0)$ | derive every key pair in the tree, but still not recover the _seed_: since $(\k_0, c_0) = \hmac(\texttt{"Bitcoin seed"}, \mathsf{seed})$, that would require inverting HMAC-SHA512 |

<!--

## What other blockchains propose for hash-based HD wallets (research notes, December 2026)

Everything below is a draft, except AIP-137, which is Accepted.
All proposals agree that hash-based keys get no non-hardened (xpub-style) derivation.
They follow three approaches:

 1. A hardened-only SLIP-0010 tree with a custom root string: Aptos's AIP-137 and Ethereum's ERC-8517 (validator keys).
 2. No tree at all: each key is one HKDF call from the BIP-39 seed, labelled by account and key type: Ethereum's ERC-8499 (account keys).
 3. Bitcoin has no hash-based HD standard yet.
    One draft adds SLH-DSA seeds alongside the secp256k1 key in a hybrid extended key.
    The newest upgrade design keeps P-521 specifically so that xpubs keep working.

### The proposals

 - **Aptos AIP-137** (accounts; Accepted).
   SLIP-0010 hardened tree with root HMAC-SHA512("SLH-DSA-SHA2-128s seed", seed).
   SK.seed and SK.prf are the two halves of the final key k_d.
   PK.seed is the first 16 bytes of the final chain code c_d.
 - **Ethereum ERC-8517** (validators, leanXMSS; Draft, created 2026-11-24, by Manu Nalepa).
   SLIP-0010 hardened tree with root HMAC-SHA512("Ethereum PQ seed", seed); the spec explicitly calls it "the hardened derivation of SLIP-0010".
   Path: m/5326'/3600'/chain_id'/role'/account'.
   xmss_seed = HKDF-Expand-SHA256(account_seed, "leanXMSS key", 32), where account_seed is the account node's 32-byte key; vrf_seed is derived the same way with "VRF key".
   So, unlike AIP-137, the final chain code is discarded and everything is expanded from the key.
   The separate chain_id and role levels exist because stateful leanXMSS leaves must never be reused.
   Replaces ERC-2333/2334 for PQ secrets (dropping their Lamport step).
   Related: EIP-8310 (keystore for stateful XMSS keys) and ERC-8519 (keystore for account seeds).
 - **Ethereum ERC-8499** (accounts, all 12 SLH-DSA parameter sets; Draft, created 2026-11-13, by Johann Barbie).
   Flat: no tree, no chain codes.
   R = HKDF-Extract(salt = "HBKD/v1", IKM = BIP-39 seed), with SHA-512.
   For a stateless key: seed = HKDF-Expand(R, 0x01 | be32(account) | be16(L) | len8(t) | t, L), where t is a type string like "SLH-DSA-SHA2-128s" and L = 3n.
   Then SK.seed = seed[0:n], SK.prf = seed[n:2n] and PK.seed = seed[2n:3n].
   Purpose byte 0x02 is for stateful keys (with a context and a random instance) and 0x03 is for application secrets.
   It forbids BIP-32: "A wallet MUST NOT derive any value of this ERC through BIP-32 or any other step that involves elliptic-curve arithmetic."
   Rationale: "hash-based keys should not depend on any value that such a key can reveal" and "hardened derivation protects against classical leaks, not quantum ones."
 - **Bitcoin, conduition's PQ HD wallet draft** (pre-BIP, March 2026; builds on BIP-360's P2MR, with SchnorrSpend(P) and SlhDsaSpend(S, K) leaves).
   Hybrid extended key: depth, fingerprint, index, a 16-byte chain code, a secp256k1 key ec_sk, and SLH-DSA-SHA2-128s seeds slh_sk_seed and slh_pk_seed (16 bytes each), plus an optional slh_pk_root.
   Root: h1 = HMAC-SHA512(master_seed, 0x01) and h2 = HMAC-SHA512(master_seed, 0x02); ec_sk = h1[:32] mod n, chain code = h1[32:48], slh_sk_seed = h2[:16], slh_pk_seed = h2[16:32].
   Hardened child: prk = HMAC(parent chain code, 0x00 | ec_sk | slh_sk_seed | slh_pk_seed); h1 = HMAC(prk, be(i) | 0x01); h2 = HMAC(prk, be(i) | 0x02).
   The child's ec_sk is the parent's plus h1[:32] mod n, its chain code is the parent's XOR h1[32:48], and its SLH-DSA seeds are the parent's XORed with h2.
   Non-hardened child: prk = HMAC(parent chain code, ec_pk | slh_pk_seed | slh_pk_root); the child inherits the parent's SLH-DSA key unchanged, and a per-address nonce K = HMAC(chain code, P | S)[:16] keeps addresses unlinkable.
   SK.prf is optional, set to TaggedHash("SLH-DSA/sk_prf", sk_seed | pk_seed)[:16].
 - **Bitcoin SHRINCS draft BIP** (by conduition, Ethan Heilman, Mikhail Kudinov, Oleksandr Kurbatov, Jonas Nick and remix7531).
   Does not specify HD derivation.
   Key generation starts from "a 48-byte random seed", split into sk_seed, sk_prf and pk_seed, the same layout as SLH-DSA.
 - **Bitcoin, "Design for a Bitcoin cryptography upgrade"** (Delving Bitcoin, 2026-12-07; posted by AntoineP on behalf of Andrew, Cory, Greg, Jonas, Matt, Michael, Murch, Pieter and Tim).
   P2MR with a mandatory SHRINCS spending path, plus P-521 leaves; secp256k1 is excluded.
   P-521 is kept specifically so that BIP-32 xpubs keep working; how SHRINCS keys are derived in an HD wallet is not specified.
   In the replies, roasbeef notes that porting BIP-32 to P-521 needs more output than HMAC-SHA512's 32-byte halves, and warns about bias.
 - **Kudinov and Nick, "Hash-based Signature Schemes for Bitcoin"** (ePrint 2025/2203): per their mailing-list post, "The public child key derivation does not seem to be efficiently achievable. The hardened derivation is naturally possible for hash-based schemes."

### What matters for AIP-137

 - ERC-8517 is nearly the same tree as AIP-137, but it discards the final chain code rather than publishing half of it as PK.seed.
   As far as I found, AIP-137 is the only proposal that partly reveals a chain code.
 - ERC-8499's objection is to deriving post-quantum keys from nodes of an existing elliptic-curve tree.
   AIP-137 does not do that: its tree has its own root string and does no curve arithmetic, so breaking the curve keys derived from the same seed reveals nothing about it.
   Its only partial reveal is PK.seed, which the SLH-DSA observation section argues is safe.
 - The mnemonic bounds the quantum security of every proposal here, including AIP-137.
   ERC-8517 points out that each published signature lets an attacker check a guessed mnemonic.
   Under Grover's algorithm, a 12-word mnemonic (128 bits) gives only about 64 bits of quantum security, and 24 words give about 128 bits; ERC-8517 recommends 24 words.

### Not verified

 - The Kudinov and Nick PDF returned 403, so the quote above is from their mailing-list post, not the paper.
 - The Lattice HD Wallets paper (ePrint 2026/380) claims ML-DSA hardened-only derivation plus full BIP-32-style public derivation via Raccoon-G; I did not check this.
   (ML-DSA is lattice-based, not hash-based, but it is the main proposed route to getting xpubs back.)
 - Chains other than Bitcoin and Ethereum were not surveyed.

### Sources

 - AIP-137: https://github.com/aptos-foundation/AIPs/blob/main/aips/aip-137-post-quantum-aptos-accounts-via-slh-dsa-sha2-128s.md
 - ERC-8499, Hash-Based Key Derivation from BIP-39: https://eips.ethereum.org/EIPS/eip-8499
 - ERC-8517, Post-Quantum Validator Seed Derivation: https://eips.ethereum.org/EIPS/eip-8517
 - EIP-8310, Post-Quantum Keystore for Stateful Keys: https://eips.ethereum.org/EIPS/eip-8310
 - conduition's draft BIP: https://hackmd.io/@conduition/HkyM7uJtZg
 - bitcoindev, "Post Quantum HD Wallets with fallback SPHINCS keys": https://groups.google.com/g/bitcoindev/c/5tLKm8RsrZ0
 - SHRINCS draft BIP: https://github.com/SHRINCS/shrincs-bip/blob/f6ec72bce4835a4b881a759c464c34c1aeb6d7a8/SHRINCS.md
 - Delving Bitcoin, "Design for a Bitcoin cryptography upgrade": https://delvingbitcoin.org/t/design-for-a-bitcoin-cryptography-upgrade/3338
 - bitcoindev, "Hash-Based Signatures for Bitcoin's Post-Quantum Future": https://groups.google.com/g/bitcoindev/c/gOfL5ag_bDU
 - Kudinov and Nick, ePrint 2025/2203: https://eprint.iacr.org/2025/2203
 - Lattice HD Wallets, ePrint 2026/380: https://eprint.iacr.org/2026/380
 - Roasbeef's Bitcoin post-quantum work tracker: https://gist.github.com/Roasbeef/563f173fe44e2005e003a082716e586f

-->

## Acknowledgements

Thank you to my friend Claude, from our (fre?)enemies at Anthropic, for helping me edit this post, although I wonder whether any time was saved in the process.

[^bip-32]: **BIP-32: Hierarchical Deterministic Wallets**, by Pieter Wuille, 2012, [[URL]](https://github.com/bitcoin/bips/blob/master/bip-0032.mediawiki)
[^slip-0010]: **SLIP-0010: Universal private key derivation from master private key**, by Jochen Hoenicke and Pavol Rusnak, 2016, [[URL]](https://github.com/satoshilabs/slips/blob/master/slip-0010.md)
[^bip-43]: **BIP-43: Purpose Field for Deterministic Wallets**, by Marek Palatinus and Pavol Rusnak, 2014, [[URL]](https://github.com/bitcoin/bips/blob/master/bip-0043.mediawiki)
[^bip-44]: **BIP-44: Multi-Account Hierarchy for Deterministic Wallets**, by Marek Palatinus and Pavol Rusnak, 2014, [[URL]](https://github.com/bitcoin/bips/blob/master/bip-0044.mediawiki)
[^slip-44]: **SLIP-0044: Registered coin types for BIP-0044**, by Pavol Rusnak and Marek Palatinus, 2014, [[URL]](https://github.com/satoshilabs/slips/blob/master/slip-0044.md)
[^bip-39]: **BIP-39: Mnemonic code for generating deterministic keys**, by Marek Palatinus and Pavol Rusnak and Aaron Voisine and Sean Bowe, 2013, [[URL]](https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki)
[^depth-1]: A depth 0 tree has just the root. A depth 1 tree has the root and its $2^{32}$ children.
[^what-is-a-mnemonic]: Here, $\mathsf{mnemonic}$ denotes your secret 12 (or 24) words joined into a single sentence (space-separated, in English).
[^why-a-passphrase]: Why a passphrase, if there is already a mnemonic? One reason is **decoy wallets**: different passphrases yield different $\mathsf{seed}$'s, and thus completely different key trees, from the same $\mathsf{mnemonic}$. So you can keep a small amount of funds under the empty passphrase and your real funds under a secret one. If someone coerces you into unlocking your wallet, you open the decoy, and nothing can prove that another wallet does or doesn't exist.
[^confusion-1]: Implementations disagree on what happens next. Bitcoin Core [aborts](https://github.com/bitcoin/bitcoin/blob/52562c9546dc3196bf2d7dda67fd40723d70bed5/src/key.cpp#L308-L310) and so does btcd ([here](https://github.com/btcsuite/btcd/blob/2c467023f0cbbc3fee0df6ad1898d957783c6d9f/btcutil/hdkeychain/extendedkey.go#L304)), leaving it to the caller to skip to index $i+1$. In contrast, bitcoinjs's `bip32` ([here](https://github.com/bitcoinjs/bip32/blob/c8042b82bf85fd4b67e840fb16475dfad2c30edc/ts-src/bip32.ts#L316)) and `@scure/bip32` ([here](https://github.com/paulmillr/scure-bip32/blob/2.4.0/index.ts#L301)), and thus the Aptos TS SDK ([here](https://github.com/aptos-labs/aptos-ts-sdk/blob/6b11be6781d5cc31d80cb24eeff5fa04626e0870/packages/ts-sdk/src/core/crypto/secp256k1.ts#L330)), silently return child $i+1$ instead, while rust-bitcoin [panics](https://github.com/rust-bitcoin/rust-bitcoin/blob/0a55e31778ad8f9022953e033fa97b52f3afdfe7/key_expression/src/bip32.rs#L994). They all agree, except with probability less than $2^{-127}$ per derivation step.
[^confusion-2]: BIP-32 rejects $\k_i = 0$, but not $L_i = 0$, which just yields $\k_i = \k_\mathsf{parent}$. Bitcoin Core ([here](https://github.com/bitcoin-core/secp256k1/blob/e3e7d5c6ea5ebaacf430e0cdd6cbb0a593a77875/src/eckey_impl.h#L18-L21)), btcd ([here](https://github.com/btcsuite/btcd/blob/2c467023f0cbbc3fee0df6ad1898d957783c6d9f/btcutil/hdkeychain/extendedkey.go#L330)) and `@scure/bip32` ([here](https://github.com/paulmillr/scure-bip32/blob/2.4.0/index.ts#L305-L309)) get this right, but bitcoinjs's `bip32` ([here](https://github.com/bitcoinjs/bip32/blob/c8042b82bf85fd4b67e840fb16475dfad2c30edc/ts-src/bip32.ts#L316)) also rejects $L_i = 0$ (returning child $i+1$), while rust-bitcoin [panics](https://github.com/rust-bitcoin/rust-bitcoin/blob/0a55e31778ad8f9022953e033fa97b52f3afdfe7/key_expression/src/bip32.rs#L989-L992). Either way, this happens with probability around $2^{-256}$.
[^clarify-1]: Since $\K_i = \k_i G$, this is the public counterpart of the $\k_i \ne 0$ check, so that a watch-only wallet, which only has the parent's _extended public key_, agrees with the private-key holder on which children are invalid. Bitcoin Core ([here](https://github.com/bitcoin-core/secp256k1/blob/e3e7d5c6ea5ebaacf430e0cdd6cbb0a593a77875/src/eckey_impl.h#L23-L33)), `@scure/bip32` ([here](https://github.com/paulmillr/scure-bip32/blob/2.4.0/index.ts#L315)), bitcoinjs's `bip32` ([here](https://github.com/bitcoinjs/bip32/blob/c8042b82bf85fd4b67e840fb16475dfad2c30edc/ts-src/bip32.ts#L343)) and rust-bitcoin ([here](https://github.com/rust-bitcoin/rust-bitcoin/blob/0a55e31778ad8f9022953e033fa97b52f3afdfe7/key_expression/src/bip32.rs#L1185)) are consistent across both sides. But btcd's public derivation [also rejects](https://github.com/btcsuite/btcd/blob/2c467023f0cbbc3fee0df6ad1898d957783c6d9f/btcutil/hdkeychain/extendedkey.go#L356) $L_i = 0$, which its private derivation [accepts](https://github.com/btcsuite/btcd/blob/2c467023f0cbbc3fee0df6ad1898d957783c6d9f/btcutil/hdkeychain/extendedkey.go#L330), so a btcd watch-only wallet would skip a child that the private-key holder uses (with probability around $2^{-256}$).
[^like-a-lot]: Depth $d$ has $2^{32d}$ nodes, so a tree of depth 255 has about $2^{32 \cdot 255} = 2^{8160}$ nodes (and, without the 1-byte depth limit, infinitely many). But there are only about $2^{256}$ distinct secp256k1 keys, so many nodes must share the same key. Still, actually finding two such nodes is infeasible: it takes about $2^{128}$ work.
[^originates-in-bip-83-and-earlier]: BIP-32 never says "path": it calls the tree a **key tree** and writes $m/3_H/2/5$ as mere shorthand. "Path" and the apostrophe notation come from [BIP-43](https://github.com/bitcoin/bips/blob/master/bip-0043.mediawiki) and [BIP-44](https://github.com/bitcoin/bips/blob/master/bip-0044.mediawiki) (2014), while "derivation path" first appears in [BIP-83](https://github.com/bitcoin/bips/blob/master/bip-0083.mediawiki) (2015) and became standard via [BIP-174](https://github.com/bitcoin/bips/blob/master/bip-0174.mediawiki) (2017).
[^artificially]: Because BIP-32's[^bip-32] file format stores the depth in a single byte.
[^master-node-m]: Hence the leading $m$ in every derivation path.
[^some-invalid]: With negligible probability (less than $2^{-127}$), a child is [invalid](#invalid-children): its slot in the tree exists, but it is empty and does not store a key pair.
[^why-add-to-k-parent]: Why not just set $\k_i = L_i$? Because anyone who knows the parent's _extended public key_ $(\K_\mathsf{parent}, c_\mathsf{parent})$ can compute $L_i$ (this is how [$\ckdPubNonHard$](#ckd-pub-non-hard) works), so they would learn $\k_i$. Adding the secret $\k_\mathsf{parent}$ keeps $\k_i$ secret from them, while still letting them derive the public key $\K_i = \K_\mathsf{parent} + L_i G$.
[^chain-code-unlinkable]: The chain code is what makes the {{nonhard}} children of $\K_\mathsf{parent}$ unlinkable to it. Without it (e.g., if $L_i \concat R_i$ were just a hash of $\K_\mathsf{parent} \concat i$), anyone who sees $\K_\mathsf{parent}$, which may become public (e.g., if it is ever used on-chain), could compute all of its {{nonhard}} children's public keys $\K_i$ and link them to one another and to $\K_\mathsf{parent}$. Worse, a single leaked child private key $\k_i$ would then reveal $\k_\mathsf{parent} = (\k_i - L_i) \bmod n$ to anyone. With the chain code, both attacks additionally require $c_\mathsf{parent}$, which you only share with whomever you want to be able to derive your public keys.
[^chain-code-when-hardened]: Here, the chain code is not needed to protect the parent or the siblings: since the HMAC input already contains the secret $\k_\mathsf{parent}$, nobody can compute this child's tweak without it. (The [root node](#root-node) is derived similarly: by HMAC'ing the secret _seed_ under a public key, the string $\texttt{"Bitcoin seed"}$.) However, the chain code does protect the descendants: if $\k_\mathsf{parent}$ leaks but $c_\mathsf{parent}$ does not, an attacker still cannot derive any of the parent's children (see the [SLH-DSA observation](#slh-dsa-observation) below).
[^slh-dsa]: **FIPS 205: Stateless Hash-Based Digital Signature Standard**, by NIST, 2024, [[URL]](https://csrc.nist.gov/pubs/fips/205/final)
[^ml-dsa]: **FIPS 204: Module-Lattice-Based Digital Signature Standard**, by NIST, 2024, [[URL]](https://csrc.nist.gov/pubs/fips/204/final)
[^aptos]: **The Aptos Blockchain: Safe, Scalable, and Upgradeable Web3 Infrastructure**, by The Aptos Team, 2022, [[URL]](https://aptosfoundation.org/whitepaper/aptos-whitepaper_en.pdf)
[^aip-137-key-derivation]: **AIP-137: Post-quantum Aptos accounts via SLH-DSA-SHA2-128s signatures**, _"Support for SLIP-0010 HD wallets"_, by Alin Tomescu, 2025, [[URL]](https://github.com/aptos-foundation/AIPs/blob/main/aips/aip-137-post-quantum-aptos-accounts-via-slh-dsa-sha2-128s.md#support-for-slip-0010-hd-wallets)
[^p256-prob]: Since $L$ is a uniformly random 256-bit integer, $\Pr[L \ge n] = (2^{256} - n) / 2^{256}$. For P-256, $n \approx 2^{256} - 2^{224}$, so this is $\approx 2^{224} / 2^{256} = 2^{-32}$. (For secp256k1, $n \approx 2^{256} - 2^{128.3}$, which gives $\approx 2^{-127.7}$.)
