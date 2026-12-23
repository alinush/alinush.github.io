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
#published: false
permalink: lean-merkle
#sidebar:
#    nav: cryptomat
#article_header:
#  type: cover
#  image:
#    src: /pictures/.jpg
---

{: .info title="tl;dr:"}
Part 1 of learning [Lean 4](/lean) by formalizing cryptosystems: modeling [vector commitments (VCs)](/vc) and proving [Merkle trees](/merkle) correct and binding (under a simplified spec).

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

This is the first post in a series that aims to teach [Lean 4](/lean) by fully formalizing cryptosystems: both correctness and security, not just half the story.

In this first post, we model [vector commitments (VCs)](/vc), instantiate them with [Merkle trees](/merkle) and prove our construction satisfies the spec.
This pedagogical route needs no probability theory and no [Mathlib](https://mathlib.org/), and all the Lean code lives in [alinush/lean-by-crypto-example](https://github.com/alinush/lean-by-crypto-example).

One important caveat up front: our Lean VC spec in this post is **for teaching purposes only** and has [severe limitations](#big-limitation).
In particular, it omits succinctness, algorithm efficiency and runtime bounds on the security reduction (so without inspecting the construction and proofs, even a completely broken VC could satisfy the spec).
Our goal here is simply to walk through a complete end-to-end Lean 4 formalization before introducing probability theory and game-based security in later posts.

## Preliminaries

We assume familiarity with [types in Lean](/lean-types) (`inductive` and `structure` types), although you don't need Mathlib nor any prior theorem-proving background.
On the crypto side, we assume you've seen [Merkle trees](/merkle) and [collision-resistant hash functions](https://en.wikipedia.org/wiki/Collision_resistance) before, though we'll recap them.

### Notation

 - $\term{[n)} \bydef \\{0, 1, \ldots, n - 1\\}$ denotes the first $n$ natural numbers.
    + (Unlike our [VC post](/vc) which uses 1-based indexing, we use 0-based indexing here so everything lines up cleanly with Lean's `Fin n` type.)
 - $\term{\vect{v}} \bydef [v\_0, v\_1, \ldots, v\_{n-1}]$ denotes a length-$n$ vector, and $\term{\vect{v}[j]} \bydef v\_j$ denotes its $j$th element for $j \in [n)$.
 - $\term{a \concat b}$ denotes the concatenation of $a$ and $b$.
 - $\term{H}$ denotes a hash function mapping some input domain to a digest space.
 - A **collision** for $H$ is a pair of distinct inputs $x \ne y$ such that $H(x) = H(y)$.

### Vector commitments (VCs)

A **static** **[vector commitment (VC)](/vc)** lets a prover commit to a length-$n$ vector $\vect{v}$ with a short **commitment** $c$, and later open any position $j \in [n)$ to $\vect{v}[j]$ using a short **VC opening** $\pi$.
All three algorithms are deterministic:

 - $\term{\vcCommit}(\vect{v}) \rightarrow (c, \ad)$: takes a length-$n$ vector $\vect{v}$ and outputs a commitment $c$ together with **authentication data** $\term{\ad}$, which serves as auxiliary state that helps the prover generate openings faster[^authdata].
 - $\term{\vcProve}(\ad, j) \rightarrow \pi$: takes $\ad$ and an index $j \in [n)$, and outputs a VC opening $\pi$ for $\vect{v}[j]$.
 - $\term{\vcVerify}(c, j, x, \pi) \rightarrow \bin$: checks whether $\pi$ validly proves that $x$ sits at position $j$ of the vector committed in $c$.

We want six properties from a VC:

1. **Correctness:** for any length-$n$ vector $\vect{v}$ and any position $j \in [n)$, if $(c, \ad) \gets \vcCommit(\vect{v})$ and $\pi \gets \vcProve(\ad, j)$, then $\vcVerify(c, j, \vect{v}[j], \pi) = 1$.

2. **Strong position binding** (a.k.a., [_Merkle proof consistency_](https://decentralizedthoughts.github.io/2020-12-22-what-is-a-merkle-tree/#bonus-a-merkle-tree-is-a-collision-resistant-hash-function)): it should be infeasible to produce _any_ commitment $c$ (not necessarily honestly-generated via $\vcCommit$!), a position $j \in [n)$, two distinct values $x\_1 \ne x\_2$ and two openings $\pi\_1, \pi\_2$ such that:
   \begin{align}
   \vcVerify(c, j, x\_1, \pi\_1) = 1 \quad \wedge \quad \vcVerify(c, j, x\_2, \pi\_2) = 1
   \end{align}

   {: .note title='Why "strong"?'}
   **Weak position binding** only forbids opening an _honestly-generated_ commitment $c$ (from $\vcCommit(\vect{v})$) to some $x \ne \vect{v}[j]$.
   Strong position binding lets the adversary pick _any_ malformed $c$ it likes (and, together with correctness, it immediately implies weak position binding too).

3. **Commitment binding:** it should be infeasible to find two distinct length-$n$ vectors $\vect{v}\_1 \ne \vect{v}\_2$ that commit to the same commitment $c$ (i.e., $(c, \ad\_1) \gets \vcCommit(\vect{v}\_1)$ and $(c, \ad\_2) \gets \vcCommit(\vect{v}\_2)$).

   {: .note title="Collision-resistance is implied."}
   As we'll prove later in Lean, correctness and strong position binding already imply commitment binding for _any_ VC, so we won't have to prove it separately for Merkle trees!

4. **Commitment succinctness:** the commitment $c$ should be much smaller than $\vect{v}$ (concretely, its size $\sizeof{c}$ should be sublinear in $n$, e.g., a single $O(1)$-sized hash digest).

5. **Opening succinctness:** a VC opening $\pi$ should also be much smaller than $\vect{v}$ (concretely, its size $\sizeof{\pi}$ should be sublinear in $n$, e.g., $O(\log n)$ hash digests for a Merkle tree or $O(1)$ group elements for a [KZG-based VC](/kzg)).

6. **Computational efficiency:** $\vcCommit$ should run in polynomial time in $n$ (e.g., $O(n)$ hashes for a Merkle tree), while $\vcVerify$ (and ideally $\vcProve$ given $\ad$) should run in sublinear time in $n$ (e.g., $O(\log n)$ hashes for a Merkle tree or $O(1)$ operations for a KZG-based VC).

{: .note title="Limitations of our spec:"}
Our instructional Lean spec does **not** cover properties 4, 5 and 6 (nor runtime bounds on the security reduction; see [below](#small-limitations)), since formalizing those meaningfully requires concrete bit-lengths, a cost model and asymptotics.
Instead, we'll inspect the types and algorithms directly to see that a Merkle commitment is a single digest, a VC opening is $d = \log\_2 n$ digests and both proving and verification take $O(\log n)$ steps.

### Merkle trees as VCs

A **Merkle tree** instantiates a VC for vectors of power-of-two length $n = 2^d$ using a [perfect binary tree](/binary-trees) of depth $d$.
It hashes leaves and internal nodes bottom-up with [domain-separated](/domain-separation) prefixes (`0x00` vs. `0x01`) to produce the root commitment $c$, caches the tree as $\ad$ and opens any leaf with a **Merkle path** of its $d$ sibling digests (see the $d = 2$ example below and our [Merkle tree](/merkle) post for more).

{: .warning title="Restriction to perfect binary trees."}
Our restricted $n = 2^d$ lengths keep both the exposition and the Lean formalization simple.
Generalizing to arbitrary $n$ is left as an exercise (see the [appendix](#appendix-generalize-to-any-size-n-merkle-trees)).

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

{: .note title="Merkle path format:"}
Because the tree depth $d$ is fixed and the verifier already knows the index $j \in [2^d)$, the Merkle path $\pi$ only needs to carry the $d$ sibling digests.
No left/right direction bits are required: they are implicit in $j$'s binary expansion.

## Lean code organization

One thing I dislike about Lean codebases is they tend to not cleanly separate specs, implementations and proofs into separate files.
When everything is mashed together, a reader has to skim through hundreds of lines of Lean to figure out _what_ was actually proved.

In many cases, you **do not** want to read the proofs nor the implementation to trust that said implementation meets a spec: e.g., you want to audit the spec of a key-value store and walk away easily rest-assured that the RocksDB implementation meets that spec.

What you _do_ often want to audit is the **specification** (e.g., did we write down the right security definition, with no sneaky assumptions or typos?) and the **audit file** (e.g., did we actually prove our construction satisfies that spec for the right parameters and under only standard axioms?).

So we split our [Merkle VC example](https://github.com/alinush/lean-by-crypto-example/tree/main/1-merkle-trees/1-merkle-tree) into four files:

1. [`Spec.lean`](https://github.com/alinush/lean-by-crypto-example/blob/main/1-merkle-trees/1-merkle-tree/Spec.lean): defines a VC and what it means for _any_ hash-based VC to be correct and strongly position-binding (no Merkle-tree details, no Lean proofs).
2. [`Construction.lean`](https://github.com/alinush/lean-by-crypto-example/blob/main/1-merkle-trees/1-merkle-tree/Construction.lean): implements the Merkle-tree VC algorithms (`commit`, `prove`, `verify`) as executable Lean code (no Lean proofs).
3. [`Proofs.lean`](https://github.com/alinush/lean-by-crypto-example/blob/main/1-merkle-trees/1-merkle-tree/Proofs.lean): proves that our Merkle construction from `Construction.lean` satisfies `Spec.lean`, along with weak position binding and commitment binding as generic corollaries.
4. [`Audit.lean`](https://github.com/alinush/lean-by-crypto-example/blob/main/1-merkle-trees/1-merkle-tree/Audit.lean): pins the exact theorem statement (including the supported vector lengths $n$ and concrete commitment/opening types), checks via `#print axioms` that no `sorry` or custom axioms were used and runs a sanity check on a toy hash.

Ideally, in a properly-formalized code base, reading `Spec.lean` and `Audit.lean` suffices to trust _what_ was proved and under which axioms, while reading `Construction.lean` and `Proofs.lean` would be optional.

{: .warning title="Caveat:"}
In this simplified pedagogical example, however, an auditor would still need to inspect `Construction.lean` and `Proofs.lean` to check the properties our [instructional spec](#small-limitations) omits.

## Spec: modeling vector commitments

[`Spec.lean`](https://github.com/alinush/lean-by-crypto-example/blob/main/1-merkle-trees/1-merkle-tree/Spec.lean) defines three Lean structures.
First, the Lean formalization of the three VC algorithms from [before](#vector-commitments-vcs).

```lean
structure Scheme (α : Type) (n : Nat) (Commitment AuthData Opening : Type) where
  commit : Vector α n → Commitment × AuthData
  prove  : AuthData → Fin n → Opening
  verify : Commitment → Fin n → α → Opening → Bool
```

<details class="violet" markdown="1">
<summary>Lean syntax details (click to expand 👇)</summary>

In the `structure` header, `(x : T)` declares a parameter `x` of type `T`, and `(A B C : T)` is shorthand for grouping several parameters of the same type.
So `α`, `Commitment`, `AuthData` and `Opening` are type parameters (each has type `Type`), while `n : Nat` is a _value_ parameter fixing the vector length.

In each field, the `→` arrows separate the function's arguments from one another and from its return type.
The return type is the rightmost type: e.g., `Commitment × AuthData`, `Opening` or `Bool`[^currying].

Two built-in Lean types also show up (note that Lean applies type arguments with spaces, e.g., `Vector α n` instead of `Vector<α, n>`):
 - `Vector α n` is a length-$n$ vector of elements of type `α` (the length $n$ is part of the type).
 - `Fin n` is a natural number strictly less than $n$ (i.e., an index $j \in [n)$; see [types in Lean](/lean-types#structure-types)), ruling out out-of-bounds indices at compile time.

</details>

Our `Scheme` spec is generic over any vector element type `α` and any `Commitment`, `AuthData` and `Opening` types, leaving each VC construction free to plug in its own concrete representations.

Notice that `Scheme` is for a **single fixed** vector length `n : Nat`.
Namely, `Spec.lean` does **not** quantify _"for all vector sizes $n$"_: it only defines what it means for _one_ length-$n$ scheme `S` to be correct and secure.
Instead, `Audit.lean` quantifies over _which_ sizes $n$ a construction actually supports: e.g., our Lean proof for Merkle trees covers every depth $d \in \N$ (so $n = 2^d$, saying nothing about $n = 3$ or $n = 5$), while the [appendix](#appendix-generalize-to-any-size-n-merkle-trees) will cover every $n \ge 1$ against this same `Spec.lean`.

Next, we define what a collision for a hash function `H : HashInput → Digest` is:

```lean
structure Collision {HashInput Digest : Type} (H : HashInput → Digest) where
  x : HashInput
  y : HashInput
  neq : x ≠ y
  eq_hash : H x = H y
```

<details class="violet" markdown="1">
<summary>Lean syntax details (click to expand 👇)</summary>

Curly braces `{HashInput Digest : Type}` mark **implicit arguments** that Lean infers automatically from the type of `H` (so callers write `Collision H` instead of `Collision HashInput Digest H`).

</details>

Why define `Collision` as a `structure` (in `Type`) instead of an existential `∃ x y, x ≠ y ∧ H x = H y` (in `Prop`)?
In Lean, `Prop` proofs are computationally erased, whereas a `Type` holds real data you can compute and inspect.
Putting `Collision H` in `Type` forces our security reduction to **constructively output** the colliding pair `(x, y)` (which we'll actually execute on a toy hash in `Audit.lean`).

Finally, we bundle correctness and strong position binding into `CorrectAndSecure`:

```lean
structure CorrectAndSecure {α : Type} {n : Nat}
    {Commitment AuthData Opening HashInput Digest : Type}
    (H : HashInput → Digest)
    (S : Scheme α n Commitment AuthData Opening) where
  correctness :
    ∀ (v : Vector α n) (j : Fin n),
      let (c, ad) := S.commit v
      S.verify c j v[j] (S.prove ad j) = true

  position_binding :
    ∀ (c : Commitment) (j : Fin n) (x₁ x₂ : α) (π₁ π₂ : Opening),
      x₁ ≠ x₂ →
      S.verify c j x₁ π₁ = true →
      S.verify c j x₂ π₂ = true →
      Collision H
```

<details class="violet" markdown="1">
<summary>Lean syntax details (click to expand 👇)</summary>

In `correctness`, `let (c, ad) := S.commit v` destructures the returned `Commitment × AuthData` pair, and `v[j]` indexes element `j` of `v` (guaranteed in-bounds because `j : Fin n`).

In `position_binding`, chaining hypotheses with `→` (`A → B → C → D`) acts like a logical AND (`(A ∧ B ∧ C) → D`).
This is currying again: `A → (B → (C → D))` is logically equivalent to `(A ∧ B ∧ C) → D`, and lets Lean proofs take the three hypotheses as separate arguments instead of unpacking a conjunction.

</details>

The `correctness` field matches our definition [above](#vector-commitments-vcs): commit to any `v : Vector α n`, prove any `j : Fin n` and check `S.verify` accepts `v[j]`.

The `position_binding` field departs from the textbook probabilistic definition.
Normally, strong position binding says no polynomial-time adversary $\Adv$ outputs a valid forgery $(c, j, x\_1, x\_2, \pi\_1, \pi\_2)$ except with negligible probability $\negl(\lambda)$ in the security parameter $\lambda$.
To avoid pulling in probability theory and runtime models on day one, we formalize the **constructive reduction** directly: `position_binding` is a **collision extractor** taking _any_ commitment `c` (not necessarily from `S.commit`), position `j`, distinct values `x₁ ≠ x₂` and two accepting VC openings `π₁, π₂`, and returning a `Collision H`.
In other words, breaking strong position binding directly hands us a hash collision, with no probability needed.

We omit **commitment binding** (and weak position binding) from `CorrectAndSecure`, since both follow generically from `correctness` and `position_binding` for _any_ VC `S` (we'll prove this in `Proofs.lean`).

### Small limitations

There are three small, deliberate limitations in `Spec.lean`:
 - **Hash-specific binding (`Collision H`):** Hardcoding `Collision H` ties `Spec.lean` to hash-based VCs (so you couldn't plug in a [KZG-based VC](/kzg) whose binding reduces to a pairing assumption).
   We keep it hardcoded here for its instructional value, since it keeps Part 1 simple and concrete.
   An assumption-agnostic VC spec would either parameterize `CorrectAndSecure` over an abstract `HardProblem : Type` (which `Audit.lean` would then have to check so nobody cheats with `HardProblem := Unit`) or use game-based advantage bounds (hopefully, we'll blog on this later).
 - **No succinctness:** Because `Commitment` and `Opening` are opaque `Type`'s with no bit-lengths or asymptotics, a trivial non-succinct "VC" that sets `c := v` would still satisfy `CorrectAndSecure`.
   Instead, we inspect the concrete types in `Audit.lean` and `Construction.lean` to see that commitments are a single `Digest` and Merkle paths are $d = \log\_2 n$ digests.
 - **No algorithm efficiency bounds:** Lean functions have no built-in runtime cost model, so `Spec.lean` does not enforce $O(n)$ commitment time or $O(\log n)$ proving/verification time in `Construction.lean`.
   Instead, we inspect `Construction.lean` to verify those directly.

### Big limitation

There is also one **big** limitation in `Spec.lean`, which gets at the meaningfulness of our security reduction itself: **no reduction efficiency bounds**.
Just as Lean does not bound how fast `commit`, `prove` or `verify` run, it also does not bound the runtime (or even computability!) of the `position_binding` collision extractor in `Proofs.lean`.

Why is that dangerous?
Because without runtime bounds, you can literally prove a **completely broken VC** satisfies `CorrectAndSecure`:

1. **Suppose we only proved `CorrectAndSecure` for $H$ fixed to a single compressing hash (e.g., SHA2-256):**
   Nothing in `Spec.lean` forbids instantiating `CorrectAndSecure` for one concrete $H$.
   Consider the totally broken VC where `verify` always returns `true` (so any commitment opens to anything).
   Under our not so meaningful definition, this could be proven secure as follows.
   By the pigeonhole principle, every compressing hash $H$ is guaranteed to have a collision.
   Thus, a cheating `Proofs.lean` can ignore the VC opening forgery altogether and implement `position_binding` as an exponential-time brute-force loop searching for a collision in $H$ (or pull one out non-constructively using Lean's Axiom of Choice, `Classical.choice`).

2. **Even in our actual setting, where `Audit.lean` proves `CorrectAndSecure` generically for _all_ hash functions $H$, including injective ones with no collisions:**
   Take a normal Merkle-tree VC, except add a backdoor to $\vcVerify$: besides accepting a valid Merkle path, $\vcVerify$ also accepts any VC opening that simply carries a mathematical proof that $H$ is _not_ injective (no collision required!).
   For any real-world compressing hash like SHA2-256, proving "$H$ is not injective" is a trivial few-line pigeonhole argument (zero hash calls, no collision found!), so an adversary can forge a VC opening for any commitment to any value in $O(1)$ time.
   Yet this broken VC still satisfies `CorrectAndSecure` for _every_ $H$: when $H$ is injective, no proof of non-injectivity exists, so the backdoor is unreachable; when $H$ is _not_ injective and the backdoor is triggered, classical logic ("not injective" $\Rightarrow$ "a collision exists") together with Lean's Axiom of Choice (`Classical.choice`) lets `position_binding` pull out a `Collision H` non-constructively!

What saves our Merkle-tree Lean proof from both traps?
First, `Audit.lean` proves security generically for _all_ types and hash functions $H$ (blocking #1).
Second, `Audit.lean` pins the concrete `Opening` type to our Merkle-path type (which holds only sibling digests, no `Prop` backdoors) and runs an executable check on our collision extractor (blocking non-computable `Classical.choice` backdoors like #2).
Still, to be certain our collision extractor actually runs in $O(d) = O(\log n)$ time (and not exponential time), an auditor has to inspect it in `Proofs.lean` directly.

## Construction: Merkle-tree VC

{: .todo}
Walk through `Construction.lean`: domain-separated `MerkleHashInput` (`MerkleHashInput.leaf` vs. `MerkleHashInput.node`, noting how it models `0x00`/`0x01` [domain separation](/domain-separation) at the type level while abstracting away byte serialization), `PerfectTree` as `AuthData` (caching node digests so `prove` runs in $O(d)$ time), `MerklePath` storing only the $d$ sibling digests of a Merkle path and `merkleVC` inhabiting `Spec.Scheme`.

## Proofs: correctness and strong binding

{: .todo}
Walk through `Proofs.lean`: correctness (for any length-$2^d$ vector `v` and index `j`, `merkleVC.prove` produces a Merkle path accepted by `merkleVC.verify` for `v[j]`), strong position binding (the constructive collision extractor `extractCollision` turning any two valid Merkle paths for distinct values at the same index `j` into a concrete `Collision H`, noting that fixed depth $d$ only ever emits leaf-leaf or node-node collisions) and the generic corollaries (`openingBinding` for weak position binding and `commitmentBinding` for collision resistance of `commit`, following in a few lines for _any_ `CorrectAndSecure` VC).

## Audit: locking the theorem and axioms

{: .todo}
Walk through `Audit.lean`: explicitly pinning `scheme : Scheme α (2 ^ d) Digest (PerfectTree α Digest d) (MerklePath Digest d)` so the $n = 2^d$ restriction and concrete types are immediately visible without opening `Construction.lean`, confirming `verified : CorrectAndSecure H (scheme d H)`, locking the allowed axioms via `#guard_msgs` + `#print axioms` (no `sorryAx`, no custom axioms) and running the executable `#guard` collision-extraction check on a toy hash.

## Conclusion

{: .todo}
Summarize what we learned in Part 1.

### Exercises

{: .todo}
Do we have any?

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
Show how to generalize the Merkle-tree construction and proofs in Lean from power-of-two lengths $n = 2^d$ to arbitrary positive lengths $n \ge 1$ (splitting $n \ge 2$ into $\lfloor n/2 \rfloor$ and $n - \lfloor n/2 \rfloor$, using `Opening := List Digest`, `Option Digest` for `recomputeRoot` and well-founded recursion via `termination_by n`), while keeping `Spec.lean` completely untouched.

## References

For cited works, see below 👇👇

{% include refs.md %}

[^authdata]: For example, in a Merkle-tree VC, $\ad$ is the Merkle tree itself (all cached leaf and internal node digests), so $\vcProve$ can read the sibling hashes along a path directly instead of re-hashing subtrees.
[^currying]: If `AuthData → Fin n → Opening` looks strange compared to `(AuthData × Fin n) → Opening`, that's **[currying](https://lean-lang.org/functional_programming_in_lean/Getting-to-Know-Lean/Functions-and-Definitions/#defining-functions)**: in Lean, `→` associates to the right, so multi-argument functions take their arguments one at a time (`S.prove ad j` instead of `S.prove (ad, j)`). Idiomatic Lean prefers curried functions over tuple inputs because they work cleanly with dependent types, partial application and pattern matching.
[^monad-post]: TODO: edit and publish the `/monad` blog post (`_posts/2026-09-26-what-the-hell-is-a-monad.md`).
