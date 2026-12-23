---
type: note
tags:
 - Lean
 - formal verification
 - vector commitments (VCs)
 - Merkle
 - security proofs
title: "Learning Lean by formalizing cryptography, Part 1: Merkle-tree vector commitments"
#date: 2026-12-22 23:35:00
published: false
permalink: lean-merkle
#sidebar:
#    nav: cryptomat
#article_header:
#  type: cover
#  image:
#    src: /pictures/.jpg
---

{: .info}
**tl;dr:** This blog series teaches [Lean 4](/lean) by fully formalizing cryptosystems: both correctness and security, not just half the story.
This first post begins by modeling [vector commitments (VCs)](/vc), instantiating them with [Merkle trees](/merkle), and proving this construction secure.
This pedagogical path has the advantage of needing zero probability theory and zero Mathlib, yet it still introduces a meaningful VC definition in Lean and proves that the Merkle tree construction satisfies it.
All the Lean code is in this [alinush/lean-by-crypto-example](https://github.com/alinush/lean-by-crypto-example) repo.

<!--more-->

<!-- Here you can define LaTeX macros -->
<div style="display: none;">$
\def\ad{\mathsf{authData}}
\def\VC{\mathsf{VC}}
\def\vcCommit{\VC.\mathsf{Commit}}
\def\vcProve{\VC.\mathsf{Prove}}
\def\vcVerify{\VC.\mathsf{Verify}}
\def\bin{\{0,1\}}
$</div> <!-- $ -->

## Preliminaries

We assume familiarity with [inductive types in Lean](/inductive-types), although you don't need Mathlib nor any prior theorem-proving background.
On the crypto side, we assume you've seen [Merkle trees](/merkle) and [collision-resistant hash functions](https://en.wikipedia.org/wiki/Collision_resistance) before, though we'll recap them.

### Notation

 - $\term{[n)} \bydef \\{0, 1, \ldots, n - 1\\}$ denotes the first $n$ natural numbers.
    + (Unlike our [VC post](/vc) which uses 1-based indexing, we use 0-based indexing here so everything lines up cleanly with Lean's `Fin n` type.)
 - $\term{\vect{v}} \bydef [v\_0, v\_1, \ldots, v\_{n-1}]$ denotes a length-$n$ vector, and $\term{\vect{v}[j]} \bydef v\_j$ denotes its $j$th element for $j \in [n)$.
 - $\term{a \concat b}$ denotes the concatenation of $a$ and $b$.
 - $\term{H}$ denotes a hash function mapping some input domain to a digest space.
 - A **collision** for $H$ is a pair of distinct inputs $x \ne y$ such that $H(x) = H(y)$.

### Vector commitments (VCs)

A **static** **[vector commitment (VC)](/vc)** lets a prover commit to a length-$n$ vector $\vect{v}$ with a short **commitment** $c$, and later open any position $j \in [n)$ to $\vect{v}[j]$ using a short **opening proof** $\pi$.
All three algorithms are deterministic:

 - $\term{\vcCommit}(\vect{v}) \rightarrow (c, \ad)$: takes a length-$n$ vector $\vect{v}$ and outputs a commitment $c$ together with **authentication data** $\term{\ad}$, which serves as auxiliary state that helps the prover generate proofs faster[^authdata].
 - $\term{\vcProve}(\ad, j) \rightarrow \pi$: takes $\ad$ and an index $j \in [n)$, and outputs an opening proof $\pi$ for $\vect{v}[j]$.
 - $\term{\vcVerify}(c, j, x, \pi) \rightarrow \bin$: checks whether $\pi$ validly proves that $x$ sits at position $j$ of the vector committed in $c$.

We want five properties from a VC:

1. **Correctness:** for any length-$n$ vector $\vect{v}$ and any position $j \in [n)$, if $(c, \ad) \gets \vcCommit(\vect{v})$ and $\pi \gets \vcProve(\ad, j)$, then $\vcVerify(c, j, \vect{v}[j], \pi) = 1$.

2. **Strong position binding** (a.k.a., [_Merkle proof consistency_](https://decentralizedthoughts.github.io/2020-12-22-what-is-a-merkle-tree/#bonus-a-merkle-tree-is-a-collision-resistant-hash-function)): it should be infeasible to produce _any_ commitment $c$ (not necessarily honestly-generated via $\vcCommit$!), a position $j \in [n)$, two distinct values $x\_1 \ne x\_2$ and two proofs $\pi\_1, \pi\_2$ such that:
   \begin{align}
   \vcVerify(c, j, x\_1, \pi\_1) = 1 \quad \wedge \quad \vcVerify(c, j, x\_2, \pi\_2) = 1
   \end{align}

   {: .note}
   Why "strong"?
   **Weak position binding** only forbids opening an _honestly-generated_ commitment $c$ (from $\vcCommit(\vect{v})$) to some $x \ne \vect{v}[j]$.
   Strong position binding lets the adversary pick _any_ malformed $c$ it likes (and, together with correctness, it immediately implies weak position binding too).

3. **Commitment binding:** it should be infeasible to find two distinct length-$n$ vectors $\vect{v}\_1 \ne \vect{v}\_2$ that commit to the same commitment $c$ (i.e., $(c, \ad\_1) \gets \vcCommit(\vect{v}\_1)$ and $(c, \ad\_2) \gets \vcCommit(\vect{v}\_2)$).

   {: .note}
   In other words, $\vcCommit$ is collision-resistant.
   As we'll prove later in Lean, correctness and strong position binding already imply commitment binding for _any_ VC, so we won't have to prove it separately for Merkle trees!

4. **Commitment succinctness:** the commitment $c$ should be much smaller than $\vect{v}$ (concretely, its size $\sizeof{c}$ should be independent of $n$, e.g., a single hash digest).

5. **Proof succinctness:** an opening proof $\pi$ should also be much smaller than $\vect{v}$ (concretely, its size $\sizeof{\pi}$ should be sublinear in $n$, e.g., $O(\log n)$ hash digests for a Merkle tree or $O(1)$ group elements for a [KZG-based VC](/kzg)).

{: .note}
Our Lean formalization in this post does **not** prove commitment or proof succinctness (only correctness, strong position binding and commitment binding), since formalizing succinctness meaningfully requires concrete bit-lengths and asymptotics.
We'll rely on inspecting the types directly to see that a Merkle commitment is a single digest and a proof is $d = \log\_2 n$ digests.

### Merkle trees as VCs

A **Merkle tree** instantiates a VC for vectors of power-of-two length $n = 2^d$ using a [perfect binary tree](/binary-trees) of depth $d$.
It hashes leaves and internal nodes bottom-up with [domain-separated](/domain-separation) prefixes (`0x00` vs. `0x01`) to produce the root commitment $c$, caches the tree as $\ad$ and opens any leaf with its $d$ sibling digests (see the $d = 2$ example below and our [Merkle tree](/merkle) post for more).

{: .warning title="Caution:"}
We restrict to power-of-two lengths $n = 2^d$ here to keep both the exposition and the Lean formalization simple (every internal subtree splits evenly into two halves and every proof has fixed length $d$).

```mermaid
graph TD
    r["c = H(0x01 || h<sub>0,1</sub> || h<sub>2,3</sub>)"]
    n01["h<sub>0,1</sub> = H(0x01 || h<sub>0</sub> || h<sub>1</sub>)"]
    n23["h<sub>2,3</sub> = H(0x01 || h<sub>2</sub> || h<sub>3</sub>)"]
    l0["h<sub>0</sub> = H(0x00 || v<sub>0</sub>)"]
    l1["h<sub>1</sub> = H(0x00 || v<sub>1</sub>)"]
    l2["h<sub>2</sub> = H(0x00 || v<sub>2</sub>)"]
    l3["h<sub>3</sub> = H(0x00 || v<sub>3</sub>)"]
    r --- n01
    r --- n23
    n01 --- l0
    n01 --- l1
    n23 --- l2
    n23 --- l3
    classDef trusted fill:#dcfce7,stroke:#15803d,stroke-width:1px
    classDef proof fill:#fee2e2,stroke:#dc2626,stroke-width:2px
    classDef leaf fill:#fee2e2,stroke:#dc2626,stroke-width:2px,stroke-dasharray:5 4
    classDef other fill:#f3f4f6,stroke:#6b7280,stroke-width:1px
    class r trusted
    class l0,n23 proof
    class l1 leaf
    class n01,l2,l3 other
```

<div style="text-align: left; font-size: 0.85em; line-height: 1.4;">
Green is the trusted root commitment $c$, dashed red is the untrusted opened leaf ($v_1$ at $j = 1$) and solid red are the two untrusted sibling digests in $\pi = (h_{2,3}, h_0)$.
To verify, recompute $h_1 \gets H(\texttt{0x00} \concat v_1)$, then $h_{0,1} \gets H(\texttt{0x01} \concat h_0 \concat h_1)$, then $c' \gets H(\texttt{0x01} \concat h_{0,1} \concat h_{2,3})$, and check $c' \equals c$.
</div>

{: .smallnote}
Because the tree depth $d$ is fixed and the verifier already knows the index $j \in [2^d)$, the proof $\pi$ only needs to carry the $d$ sibling digests (no left/right direction bits are required: at each level, checking whether $j$ falls in the left or right half of the current subtree tells $\vcVerify$ which side the sibling belongs on).

## Separating spec, construction, proofs and audit

{: .todo}
Explain why we do **not** dump definitions, algorithms and tactics into one giant file, and introduce the 4-file split in `1-merkle-trees/1-merkle-tree`: `Spec.lean` (the VC spec), `Construction.lean` (the Merkle-tree VC implementation), `Proofs.lean` (untrusted tactics checked by Lean) and `Audit.lean` (contract check + `#print axioms` lock).

## Modeling vector commitments in Lean

{: .todo}
Walk through `Spec.lean`: the abstract VC interface `Scheme` (`commit`, `prove`, `verify`), `Collision` and `CorrectAndSecure` (`correctness` and strong `position_binding`).
Explain why our Lean spec differs from the standard probabilistic definition (no PPT adversary $\Adv$ winning with probability $> \negl(\lambda)$): to avoid pulling in probability theory on day one, we formalize strong position binding directly as a **constructive reduction** (a **collision extractor** turning any forgery $(c, j, x\_1, x\_2, \pi\_1, \pi\_2)$ into a concrete collision in `H`).
Call out this deliberate simplification in `Spec.lean` (hardcoding `Collision H` ties the VC spec to hash-based constructions) and justify it for its instructional value in Part 1, noting how an assumption-agnostic VC spec would either parameterize over a `HardProblem` type audited in `Audit.lean` or use game-based advantage bounds (as we will in Stage 3).

## Constructing a Merkle-tree VC

{: .todo}
Walk through `Construction.lean`: domain-separated `HashInput` (`HashInput.leaf` vs. `HashInput.node`; see [domain separation](/domain-separation)), `PerfectTree` as `AuthData` (caching node digests so `prove` runs in $O(d)$ time), `MerkleProof` storing only the $d$ sibling digests, and `merkleVC` inhabiting `Spec.Scheme`.

## Proving correctness

{: .todo}
Walk through the correctness proof in `Proofs.lean`: for any vector `v` of length $2^d$ and any index $j$, `merkleVC.prove` produces a proof accepted by `merkleVC.verify` for `v[j]`.

## Proving strong position binding

{: .todo}
Walk through the constructive collision extractor in `Proofs.lean` proving **strong position binding** (a.k.a., [_Merkle proof consistency_](https://decentralizedthoughts.github.io/2020-12-22-what-is-a-merkle-tree/#bonus-a-merkle-tree-is-a-collision-resistant-hash-function)): for _any_ commitment `c` (not necessarily produced by `commit`), two valid proofs for distinct elements at the same index $j$ constructively output a collision in `H`.
Also show how `openingBinding` (weak binding) and `commitmentBinding` (collision resistance of `commit`) follow generically in a few lines for _any_ correct, strongly position-binding VC.

## Auditing the proof

{: .todo}
Walk through `Audit.lean`: confirming `merkleVCSecure` satisfies `Spec.CorrectAndSecure` for `merkleVC`, locking the allowed axioms via `#guard_msgs` + `#print axioms` (no `sorryAx`, no custom axioms) and running the executable `#guard` collision-extraction check on a toy hash.

## Conclusion

{: .todo}
Summarize what we learned in Part 1.

### Future work

The rough curriculum for this series is below.
The goal is to model each cryptosystem _completely_ (both correctness/completeness and security), introducing one new piece of Lean at a time instead of dragging in probability theory, random oracles and game-hopping on day one:

1. **[Pedersen commitments](/pedersen) and Schnorr ZKPoKs (Stage 2)**
   - Bring in Mathlib for groups (`Group`, `ZMod`) and finite discrete probability (`PMF`, which avoids full measure theory).
   - [Pedersen commitments](/pedersen): correctness, **perfect hiding** (uniform-distribution bijection in `PMF`) and **computational binding** (algebraically extract a discrete log from two distinct openings).
   - **Schnorr ZKPoKs** (interactive [$\Sigma$-protocol](/sigma)): completeness, **2-special soundness** (extract the witness from two accepting transcripts) and **honest-verifier zero-knowledge (HVZK)** (prove the real transcript distribution equals the simulator's in `PMF`).
   - Lean topics: typeclasses, monads[^monad-post] and `do`-notation, `PMF`, bijections (`Equiv`) and basic algebraic tactics.

2. **[ElGamal encryption](/elgamal) (Stage 3: first game-based proof)**
   - Prove correctness and **IND-CPA** security reduced to **Decisional Diffie-Hellman (DDH)** via a concrete black-box reduction on `PMF`.
   - Lean topics: writing security games as `PMF Bool` programs, modeling adversaries as arbitrary Lean functions with concrete advantage bounds and doing simple game hops via monad laws (`bind_assoc`, `bind_comm`).

3. **Hybrid arguments (Stage 4)**
   - Cryptosystem TBD: probably **multi-message [ElGamal](/elgamal) IND-CPA** (reducing $n$-message encryption to single-message IND-CPA / DDH via an $n$-step hybrid, reusing Stage 3 directly), or length-extending a pseudorandom generator (PRG) into a stream cipher.
   - Lean topics: indexed hybrid games, telescoping sums (`Finset.sum_range_sub`) and induction over advantage bounds.

4. **The Random Oracle Model (ROM) via [VCVio](https://github.com/Verified-zkEVM/VCVio) (Stage 5)**
   - Rolling our own lazy-sampled ROM and rewinding from scratch gets ugly fast, so this is where we switch to `VCVio`.
   - Candidate schemes (TBD):
      + **Hashed ElGamal** (KEM / PKE): correctness and IND-CPA in the ROM from the weaker **Computational Diffie-Hellman (CDH)** assumption.
        Nice first ROM proof because it uses lazy sampling and query-list extraction without needing rewinding.
      + **[Schnorr signatures](/schnorr)** ([Fiat-Shamir](/fiat-shamir) on Stage 2's Schnorr ZKPoK): correctness and **EUF-CMA** in the ROM from DLog.
        Harder, since it requires rewinding and the **Forking Lemma**.
   - Lean topics: `VCVio`'s `OracleComp` monad, stateful oracle simulation, bad-event bounds and rewinding.

## Appendix: Generalize to any-size $n$ Merkle trees

{: .todo}
Show how to generalize the Merkle-tree construction and proofs in Lean from power-of-two lengths $n = 2^d$ to arbitrary positive lengths $n \ge 1$ (splitting $n \ge 2$ into $\lfloor n/2 \rfloor$ and $n - \lfloor n/2 \rfloor$, using `Proof := List Digest`, `Option Digest` for `recomputeRoot` and well-founded recursion via `termination_by n`), while keeping `Spec.lean` completely untouched.

## References

For cited works, see below 👇👇

{% include refs.md %}

[^authdata]: For example, in a Merkle-tree VC, $\ad$ is the Merkle tree itself (all cached leaf and internal node digests), so $\vcProve$ can read the sibling hashes along a path directly instead of re-hashing subtrees.
[^monad-post]: TODO: edit and publish the `/monad` blog post (`_posts/2026-09-26-what-the-hell-is-a-monad.md`).
