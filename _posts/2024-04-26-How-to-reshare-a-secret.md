---
tags: 
 - secret sharing
title: How to reshare a secret
#date: 2020-11-05 20:45:59
permalink: dkr
redirect_from: /2024/04/26/How-to-reshare-a-secret.html
published: true
sidebar:
    nav: cryptomat
---

{: .info}
**tl;dr:** A $t$-out-of-$n$ sharing of $s$ can be reshared as a $t'$-out-of-$n'$. 
How?
\
\
In the first approach, each _old_ player $t'$-out-of-$n'$ reshares their share with the **new** players. 
Let $H$ denote an agreed-upon set of $\ge t$ _old_ players who (re)shared correctly. 
Then, each **new** player's $t'$-out-of-$n'$ share of $s$ will be the Lagrange interpolation (w.r.t. $H$) across all the shares received from the old players.
\
\
In the second approach, we jointly generate a random mask $r$ shared among _both_ sets of players, have the _old_ players reveal $s + r$ and have each **new** player subtract their share of $r$ to obtain their share of $s$.

<!--more-->

<p hidden>$$
\def\Adv{\mathcal{A}}
\def\Badv{\mathcal{B}}
\def\vect#1{\mathbf{#1}}
$$</p>

## Preliminaries: How to share a secret

This article assumes familiarity with _Shamir secret sharing_[^Sham79], a technique that allows a **dealer** to "split up" a **secret** $s$ amongst $n$ **players** such that any subset of size $\ge t$ can reconstruct $s$ yet no subset of size $<t$ learns _anything_ about the secret.

### Shamir secret sharing
Recall that a secret ${\color{green}s}\in \Zp$ is $t$-out-of-$n$ secret-shared as follows:

 1. The **dealer** encodes $s$ as the 0th coefficient in a random degree-$(t-1)$ polynomial $\color{green}{f(X)}$:
\begin{align}
    f(X) &= s + \sum_{k=1}^{t-1} f_k X^k,\ \text{where each}\ f_k\randget \Zp
\end{align}

 2. The dealer gives each player $i\in [n]$, their **share** $s_i$ of $s$ as:
\begin{align}
\color{green}{s_i} &= f(i)\\\\\
    &= s + \sum_{k=1}^{t-1} f_k \cdot i^k
\end{align}

 3. The shares $[s_1, s_2, \ldots, s_n]$ define the $t$-out-of-$n$ **sharing** of $s$.

### Lagrange polynomials
Recall the definition of a [Lagrange polynomial](/lagrange-interpolation) w.r.t. to a set of evaluation points $T$.
\begin{align}
    \forall i\in[n],
    \color{green}{\lagr_i(X)} &= \prod_{k\in T, k\ne i} \frac{X - k}{i - k}
\end{align}
The relevant properties of $L_i^T(X)$ are that:
\begin{align}
    L_i(i) &= 1,\forall i \in T\\\\\
    L_i(j) &= 0,\forall i, j\in T, i\ne j\\\\\
\end{align}

### Shamir secret reconstruction
    
Any subset $T\subseteq[n]$ of $t$ or more players can reconstruct $s$ by combining their shares as follows:
\begin{align}
    \sum_{i\in T} \lagr_i^T(0) s_i &= \sum_{i\in T}\lagr_i^T(0) f(i) = f(0) = s\\\\\
\end{align}

## Reshare via resharing your shares

Suppose the _old_ players, who have a $t$-out-of-$n$ sharing of $s$, want to **reshare** s with a set of $\color{green}{n'}$ **new** players such that any $\color{green}{t'}$ players can reconstruct $s$.

In other words, they want to $t'$-out-of-$n'$ reshare $s$.

Importantly, they want to do this without leaking $s$ or any info about the current $t$-out-of-$n$ sharing of $s$.
A technique for this, whose origins are (likely?) in the BGW paper[^BGW88], is described by Cachin et al.[^CKLS02] and involves four steps:

1. Each _old_ player $i$ first _"shares their share"_ with the **new** $n'$ players: i.e., randomly sample a degree-$(t'-1)$ polynomial $\color{green}{r_i(X)}$ that shares their $s_i$:
\begin{align}
\color{green}{r_i(X)} &= s_i +  \sum_{k=1}^{t'-1} {\color{green}r_{i,k}} X^k,\ \text{where each}\ r_{i,k}\randget \Zp\\
\end{align}

2. Let ${\color{green}z_{i,j}}$ denote the share of $s_i$ for player $j\in[n']$.
\begin{align}
{\color{green}z_{i,j}} = r_i(j)
\end{align}
Then, each _old_ player $i$ will send $z_{i,j}$ to each **new** player $j\in [n']$.

3. The **new** players agree[^consensus] on a set $\color{green}{H}$ of _old_ players who correctly-shared their share $s_i$ with all $n'$ **new** players. 
 - This is certainly sufficient and easily achievable via PVSS[^consensus], but may not be necessary.

4. Each **new** player $j\in [n']$ interpolates their share $\color{green}{z_j}$ of $s$ as:
\begin{align}
    \label{eq:newshare}
    {\color{green}z_j} 
        &= \sum_{i\in H} \lagr_i^H(0) z_{i,j}\\\\\
        &= \sum_{i\in H} \lagr_i^H(0) r_i(j)
\end{align}

And voilà: **SUCH A BEAUTIFUL, SIMPLE PROTOCOL** for secret **re**sharing.

### Why does this work?

It's easy to see why if we reason about the underlying polynomial defined by the **new** players' shares $z_j$.
Specifically, the degree-$(t'-1)$ polynomial $r(X)$ where $r(0) = s$:
\begin{align}
r(x) &= \sum_{i\in H} \lagr_i^H(0) r_i(X)\\\\\
     &= \sum_{i\in H} \lagr_i^H(0) \left(s_i + \sum_{k=1}^{t'-1} r_{i,k} \cdot X^k\right)\\\\\
     &= \left(\sum_{i\in H} \lagr_i^H(0) f(i)\right) + \left(\sum_{i\in H}\lagr_i^H(0) \left(\sum_{k=1}^{t'-1} r_{i,k} \cdot X^k\right)\right)\\\\\
     &= s + \sum_{i\in H}\lagr_i^H(0) \left(\sum_{k=1}^{t'-1} r_{i,k} \cdot X^k\right)\\\\\
    &\stackrel{\mathsf{def}}{=} s + \sum_{k=1}^{t'-1} {\color{green}r_k} X^k
\end{align}

In other words, $[s, r_1, r_2,\ldots,r_{t'-1}]$ are the coefficients of the polynomial obtained from the linear combination of the $r_i(X)$'s by the Lagrange coefficients $\lagr_i^H(0)$.

In more detail:
\begin{align}
r(x) &= s + \left(\begin{matrix}
         &\lagr_{i_1}^H(0) \left(\sum_{k=1}^{t'-1} r_{i_1,k} \cdot X^k\right) + {}\\\\\
         &\lagr_{i_2}^H(0) \left(\sum_{k=1}^{t'-1} r_{i_2,k} \cdot X^k\right) + {}\\\\\
         &\ldots\\\\\
         &\lagr_{i_{|H|}}^H(0) \left(\sum_{k=1}^{t'-1} r_{i_{|H|},k} \cdot X^k\right)\\\\\
     \end{matrix}\right)
\end{align}

Let ${\color{green}c_{i_j, k}} \stackrel{\mathsf{def}}{=} \lagr_{i_j}^H(0) \cdot r_{i_j, k}$.
Then, we can rewrite the above as:
\begin{align}
r(x) &= s + \left(\begin{matrix}
         &\sum_{k=1}^{t'-1} c_{i_1,k} \cdot X^k + {}\\\\\
         &\sum_{k=1}^{t'-1} c_{i_2,k} \cdot X^k + {}\\\\\
         &\ldots\\\\\
         &\sum_{k=1}^{t'-1} c_{i_{|H|},k} \cdot X^k\\\\\
     \end{matrix}\right)
\end{align}
Let ${\color{green}r_k}\stackrel{\mathsf{def}}{=} \sum_{i_j \in H} c_{i_j, k}$.
Then, we can rewrite the above as:
\begin{align}
r(x) &\stackrel{\mathsf{def}}{=} s + \sum_{k=1}^{t'-1} r_k X^k
\end{align}

And, as we saw in Equation \ref{eq:newshare} above, any **new** player $j\in[n']$ can get their share of $r(X)$ via:
\begin{align}
z_j
    &= \sum_{i\in H} \lagr_i^H(0) r_i(j)\\\\\
    &= r(j)
\end{align}

## Reshare by revealing masked shared secret

Alternatively, there is a _"double-sharing"_ (or _"double-randomness"_) approach[^DN07]$^,$[^GKMplus20e]$^,$[^recmo-tweet] that avoids having each _old_ player reshare their own share $s\_i$.
Instead, we mask $s$ with a fresh random secret $r$ shared among **both** the $n$ _old_ and $n'$ **new** players, reveal $s + r$ and let the **new** players locally unmask it.

It involves four steps:

1. Run a **correlated DKG** with the $n$ _old_ players acting as **dealers** using a PVSS[^dealers]:
   - Each _old_ player $d \in [n]$ samples a single random secret ${\color{green}r\_d} \randget \Zp$ and deals it _twice_:
     + a $t$-out-of-$n$ sharing ${\color{green}a\_d(X)}$ (degree $t - 1$, with $a\_d(0) = r\_d$) to the $n$ _old_ players
     + a $t'$-out-of-$n'$ sharing ${\color{green}b\_d(X)}$ (degree $t' - 1$, with $b\_d(0) = r\_d$) to the $n'$ **new** players
     + Everyone publicly verifies both PVSS transcripts and checks that they share the _same_ $r\_d$ (e.g., both PVSS transcripts commit to the same $r\_d$ at $0$).
   - The _old_ players agree on a single qualifying set ${\color{green}Q} \subseteq [n]$ of valid dealers with $\sizeof{Q} \ge t$ (guaranteeing $\ge 1$ honest dealer).
     + This is easy to do since the $n+n'$ PVSS transcripts are public (e.g., via a bulletin board) and the set $Q$ is uniquely determined from their publicly-verifiable validity.
   - Define the aggregated mask polynomials ${\color{green}a(X)}$ and ${\color{green}b(X)}$:
\begin{align}
{\color{green}a(X)} &\bydef \sum_{d \in Q} a_d(X)\\\\\
{\color{green}b(X)} &\bydef \sum_{d \in Q} b_d(X)
\end{align}
     so each _old_ player $i \in [n]$ gets ${\color{green}a\_i}$ and each **new** player $j \in [n']$ gets ${\color{green}b\_j}$:
\begin{align}
{\color{green}a_i} &= a(i) = \sum_{d \in Q} a_d(i)\\\\\
{\color{green}b_j} &= b(j) = \sum_{d \in Q} b_d(j)
\end{align}
     + Note that an aggregatable PVSS[^GJMplus21e]$^,$[^DPTX24e] (even partially, like [Chunky](/chunky)) makes this very easy and elegant 
   - Crucially, $a(X)$ and $b(X)$ now secret-share the **same** random mask ${\color{green}r} \in \Zp$:
\begin{align}
{\color{green}r} &\bydef \sum_{d \in Q} r_d\\\\\
                 &= \sum_{d \in Q} a_d(0) = a(0)\\\\\
                 &= \sum_{d \in Q} b_d(0) = b(0)
\end{align}

2. Each _old_ player $i \in [n]$ publishes their **masked share** ${\color{green}m\_i}$ (verifiable against the public share commitments of $f$ and $a$):
\begin{align}
{\color{green}m_i} &= s_i + a_i = f(i) + a(i)
\end{align}

3. Once any subset $T \subseteq [n]$ of $\ge t$ _old_ players publish valid masked shares, anyone interpolates and publishes the **masked secret** ${\color{green}m} = s + r$:
\begin{align}
{\color{green}m}
    &= \sum_{i \in T} \lagr_i^T(0) m_i\\\\\
    &= \sum_{i \in T} \lagr_i^T(0) (f(i) + a(i))\\\\\
    &= \sum_{i \in T} \lagr_i^T(0) f(i) + \sum_{i \in T} \lagr_i^T(0) a(i)\\\\\
    &= f(0) + a(0)\\\\\
    &= s + r
\end{align}
(No consensus is needed on $T$: any $t$ valid $m\_i$'s reconstruct the exact same $m$, which is also directly verifiable against public commitments to $s$ and $r$.)

4. Each **new** player $j \in [n']$ locally computes their share ${\color{green}z\_j}$ of $s$ by subtracting their share of $r$:
\begin{align}
    \label{eq:newshare-masked}
    {\color{green}z_j} &= m - b_j = (s + r) - b(j)
\end{align}

### Why does this work?

Think of the constant polynomial ${\color{green}h(X)} \equiv m = s + r$ as a trivial (degree-$0$, hence degree-$\le t' - 1$) $t'$-out-of-$n'$ sharing of $s + r$, where every **new** player $j \in [n']$ holds the share $h(j) = m$.
Because Shamir secret sharing is additively homomorphic, subtracting the **new** players' $t'$-out-of-$n'$ sharing $b(X)$ of $r$ removes $r$ and yields a fresh $t'$-out-of-$n'$ sharing ${\color{green}z(X)} \bydef h(X) - b(X)$ of $(s + r) - r = s$:
\begin{align}
z(X) &= h(X) - b(X)\\\\\
     &= (s + r) - \left(r + \sum_{k=1}^{t'-1} b_k X^k\right)\\\\\
     &= s + \sum_{k=1}^{t'-1} (-b_k) X^k
\end{align}
Each **new** player $j \in [n']$ obtains $z\_j = h(j) - b(j) = m - b\_j = z(j)$, and the coefficients $-b\_1, \ldots, -b\_{t'-1}$ stay uniformly random and independent of $f(X)$.

{: .info title="Does sharing the mask twice leak it?"}
1. **Why holding $t - 1$ shares of $a(X)$ and $t' - 1$ shares of $b(X)$ simultaneously doesn't leak $r$:** even though that is $t + t' - 2$ shares of $r$ across the two polynomials, $a(X)$ and $b(X)$ are otherwise **independent** random polynomials (only sharing their 0th coefficient $r$), so shares from one cannot be combined with shares from the other to interpolate $r$.
2. **Why $a(X)$ and $b(X)$ actually _are_ independent in the correlated DKG:** nothing in Step 1 stops a corrupt dealer $d$ from setting $a\_d(X) = b\_d(X)$, so independence comes from $Q$ containing at least one honest dealer $d^\*$ who samples $a\_{d^\*}(X)$ and $b\_{d^\*}(X)$ independently (making the sums $a(X)$ and $b(X)$ independent and keeping $r$ hidden).

A few worthwhile notes:

- **Erasure for proactive security:** Once resharing completes, honest _old_ players must erase $s\_i$, $a\_i$ and their dealer secrets ($r\_d$, $a\_d(X)$ and $b\_d(X)$) so a mobile adversary cannot later corrupt the _old_ players to recover $s$.
- **New players can stay offline:** With PVSS and the _old_ players dealing[^dealers], only $\ge t$ _old_ players need to be online during resharing; **new** players only need registered public encryption keys beforehand and can decrypt $b\_j$ and unmask whenever they come online.
- **Any player overlap is allowed:** The $n$ _old_ and $n'$ **new** players can overlap arbitrarily, from $0\%$ (completely disjoint sets) to $100\%$ (the same players refreshing shares or changing weights/threshold).
  Security holds as long as $< t$ _old_ players and $< t'$ **new** players are corrupted (even if the same corrupted players are in both sets).

## Acknowledgements

Big thanks to [Benny Pinkas](https://twitter.com/bennypinkas) for pointing me to the BGW paper[^BGW88] and for pointing out subtleties in what it means for an old player to correctly share their share.
Thanks to [Remco Bloemen](https://x.com/recmo) for suggesting the masked-secret double-sharing approach[^recmo-tweet].

The ["Reshare by revealing masked shared secret"](#reshare-by-revealing-masked-shared-secret) section was written up quickly using Gemini Neon, whose sloppy writing was revised significantly.

[^consensus]: This step is non-trivial and is where most protocols work hard to achieve efficiency. For example, see [^CKLS02]. Publicly-verifiable secret sharing (PVSS) on a public bulletin board such as a blockchain is a simple (albeit naive) way of achieving this: there will be $n$ PVSS transcripts, one for each-reshared $s_i$, and everyone can agree on the set $H$ of valid transcripts.
[^dealers]: Why pick the _old_ players as dealers and use a PVSS? Because the _old_ players are already online, $< t$ of them are assumed corrupt and PVSS lets them encrypt shares to the **new** players' registered public keys without requiring the **new** players to be online at all during resharing. Other choices work too: any dealer set with a known corruption bound (such as the **new** players or both sets combined) works since dealers don't need any share of $s$, and an interactive VSS/AVSS can replace PVSS if the **new** players are online to verify shares and send complaints or acknowledgements.
[^recmo-tweet]: Suggested by [Remco Bloemen](https://x.com/recmo) in [this thread](https://x.com/alinush/status/1785541811844297114).

{% include refs.md %}
