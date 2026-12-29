---
type: note
tags:
 - Lean
 - formal verification
 - vector commitments (VCs)
 - Merkle
 - security proofs
title: "Lea(r)ning through cryptography, Part 1: Merkle trees"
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

{: .info title="tl;dr:"}
Part 1 of learning [Lean 4](/formal-verification-in-lean) by formalizing cryptosystems: modeling [vector commitments (VCs)](/vc) and proving [Merkle trees](/merkle) correct and binding (under a simplified spec).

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

This is the first post in a series that aims to teach [Lean 4](/formal-verification-in-lean) by formalizing cryptosystems completely: both correctness and security.

In this first post, we model [vector commitments (VCs)](/vc), instantiate them with [Merkle trees](/merkle) and prove our construction satisfies the spec.
Merkle trees let us do this with no probability theory and no [Mathlib](https://mathlib.org/), and all the Lean code lives in [alinush/leaning-through-crypto](https://github.com/alinush/leaning-through-crypto).

One important caveat up front: our Lean VC spec in this post is **for teaching purposes only** and has [severe limitations](#big-limitation).
In particular, it omits succinctness, algorithm efficiency and runtime bounds on the security reduction (so without inspecting the construction and proofs, even a completely broken VC could satisfy the spec).
Our goal here is simply to walk through a complete end-to-end Lean 4 formalization before introducing probability theory and game-based security in later posts.

## Preliminaries

We assume familiarity with [Learning to Lean](/lean) (`inductive`, `structure`, `def` and `theorem`), although you don't need Mathlib nor any prior theorem-proving background.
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

5. **Opening succinctness:** a VC opening $\pi$ should also be much smaller than $\vect{v}$ (concretely, its size $\sizeof{\pi}$ should be sublinear in $n$, e.g., $O(\log\_2 n)$ hash digests for a Merkle tree or $O(1)$ group elements for a [KZG-based VC](/kzg)).

6. **Computational efficiency:** $\vcCommit$ should run in polynomial time in $n$ (e.g., $O(n)$ hashes for a Merkle tree), while $\vcVerify$ (and ideally $\vcProve$ given $\ad$) should run in sublinear time in $n$ (e.g., $O(\log\_2 n)$ hashes for a Merkle tree or $O(1)$ operations for a KZG-based VC).

{: .note title="Limitations of our spec:"}
Our instructional Lean spec does **not** cover properties 4, 5 and 6 (nor runtime bounds on the security reduction; see [below](#small-limitations)), since formalizing those meaningfully requires concrete bit-lengths, a cost model and asymptotics.
Instead, we'll inspect the types and algorithms directly to see that a Merkle commitment is a single digest, a VC opening is $d = \log\_2 n$ digests and both proving and verification take $O(\log\_2 n)$ steps.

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

So we split our [Merkle VC example](https://github.com/alinush/leaning-through-crypto/tree/main/1-merkle-trees/1-merkle-tree) into four files:

1. [`Spec.lean`][Spec.lean]: defines a VC and what it means for _any_ hash-based VC to be correct and binding (no Merkle tree details, no Lean proofs).
2. [`Construction.lean`][Construction.lean]: implements the Merkle tree VC algorithms (`commit`, `prove`, `verify`) as executable Lean code (no Lean proofs).
3. [`Proofs.lean`][Proofs.lean]: proves that our Merkle construction from [`Construction.lean`][Construction.lean] satisfies [`Spec.lean`][Spec.lean], along with commitment binding as a generic corollary.
4. [`Audit.lean`][Audit.lean]: pins the exact theorem statement (including the supported vector lengths $n$ and concrete commitment/opening types), checks via `#print axioms` that no `sorry` or custom axioms were used and runs a sanity check on a toy hash.

Ideally, in a properly-formalized code base, reading [`Spec.lean`][Spec.lean] and [`Audit.lean`][Audit.lean] suffices to trust _what_ was proved and under which axioms, while reading [`Construction.lean`][Construction.lean] and [`Proofs.lean`][Proofs.lean] would be optional.

{: .warning title="Caveat:"}
In this simplified pedagogical example, however, an auditor would still need to inspect [`Construction.lean`][Construction.lean] and [`Proofs.lean`][Proofs.lean] to check the properties our [instructional spec](#small-limitations) omits.

## Spec: modeling vector commitments

[`Spec.lean`][Spec.lean] defines four Lean structures.
First, the Lean formalization of the three VC algorithms from [before](#vector-commitments-vcs).
{: #scheme-structure}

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
 - `Fin n` is a natural number strictly less than $n$ (i.e., an index $j \in [n)$; see [Learning to Lean](/lean#fin)), ruling out out-of-bounds indices at compile time.

</details>

Our `Scheme` spec is generic over any vector element type `α` and any `Commitment`, `AuthData` and `Opening` types, leaving each VC construction free to plug in its own concrete representations.

Notice that `Scheme` is for a **single fixed** vector length `n : Nat`.
Namely, [`Spec.lean`][Spec.lean] does **not** quantify _"for all vector sizes $n$"_: it only defines what it means for _one_ length-$n$ scheme `S` to be correct and secure.
Instead, [`Audit.lean`][Audit.lean] quantifies over _which_ sizes $n$ a construction actually supports: e.g., our Lean proof for Merkle trees covers every depth $d \in \N$ (so $n = 2^d$, saying nothing about $n = 3$ or $n = 5$), while the [appendix](#appendix-generalize-to-any-size-n-merkle-trees) will cover every $n \ge 1$ against this same [`Spec.lean`][Spec.lean].

Next, we define what a collision for a hash function `H : HashInput → Digest` is:
{: #collision-structure}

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
Putting `Collision H` in `Type` forces our security reduction to **constructively output** the colliding pair `(x, y)` (which we'll actually execute on a toy hash in [`Audit.lean`][Audit.lean]).

Next, we define `CorrectAndSecure`, which specifies both correctness and strong position binding:
{: #correct-and-secure}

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
To avoid pulling in probability theory and runtime models on day one, we formalize the **constructive reduction** directly: `position_binding` is a **collision extractor** taking _any_ commitment `c` (not necessarily from `S.commit`), position `j`, distinct values `x₁ ≠ x₂` and two accepting VC openings `π₁, π₂`, and returning a [`Collision H`](#collision-structure).
In other words, any strong position binding forgery directly gives a hash collision, with no probability needed.

We omit **commitment binding** from `CorrectAndSecure`, since it follows generically from `correctness` and `position_binding` for _any_ VC `S` (we'll prove this in [`Proofs.lean`][Proofs.lean]).
Still, we define it as a separate structure in [`Spec.lean`][Spec.lean] so its formal definition lives in the trusted spec:
{: #commitment-binding}

```lean
structure CommitmentBinding {α : Type} {n : Nat}
    {Commitment AuthData Opening HashInput Digest : Type}
    (H : HashInput → Digest)
    (S : Scheme α n Commitment AuthData Opening) where
  commitment_binding :
    ∀ (v₁ v₂ : Vector α n),
      v₁ ≠ v₂ →
      let (c₁, _) := S.commit v₁
      let (c₂, _) := S.commit v₂
      c₁ = c₂ →
      Collision H
```

<details class="violet" markdown="1">
<summary>Lean syntax details (click to expand 👇)</summary>

In `let (c₁, _) := S.commit v₁`, the underscore `_` discards the unused `AuthData` component of the returned pair.

</details>

### Small limitations

There are three small, deliberate limitations in [`Spec.lean`][Spec.lean]:
 - **Hash-specific binding ([`Collision H`](#collision-structure)):** Hardcoding `Collision H` ties [`Spec.lean`][Spec.lean] to hash-based VCs (so you couldn't plug in a [KZG-based VC](/kzg) whose binding reduces to a pairing assumption).
   We keep it hardcoded here for its instructional value, since it keeps Part 1 simple and concrete.
   An assumption-agnostic VC spec would either parameterize [`CorrectAndSecure`](#correct-and-secure) over an abstract `HardProblem : Type` (which [`Audit.lean`][Audit.lean] would then have to check so nobody cheats with `HardProblem := Unit`) or use game-based advantage bounds (hopefully, we'll blog on this later).
 - **No succinctness:** Because `Commitment` and `Opening` are opaque `Type`'s with no bit-lengths or asymptotics, a trivial non-succinct "VC" that sets `c := v` would still satisfy [`CorrectAndSecure`](#correct-and-secure).
   Instead, we inspect the concrete types in [`Audit.lean`][Audit.lean] and [`Construction.lean`][Construction.lean] to see that commitments are a single `Digest` and Merkle paths are $d = \log\_2 n$ digests.
 - **No algorithm efficiency bounds:** Lean functions have no built-in runtime cost model, so [`Spec.lean`][Spec.lean] does not enforce $O(n)$ commitment time or $O(\log\_2 n)$ proving/verification time in [`Construction.lean`][Construction.lean].
   Instead, we inspect [`Construction.lean`][Construction.lean] to verify those directly.

### Big limitation

There is also one **big** limitation in [`Spec.lean`][Spec.lean]: **Lean does not require our security reduction to be efficient, or even computable**.

In cryptography, a security reduction (here, `position_binding`, which turns a VC opening forgery into a hash collision) is only meaningful if it is an **efficient** (polynomial-time) **algorithm**.
Lean's type system checks neither: it only checks that `position_binding` returns a `Collision H`, regardless of how long it takes or whether it can even be executed.

This opens two loopholes that let completely broken VCs pass `CorrectAndSecure`:

1. **Exponential-time "reductions" (no runtime bound):**
   Nothing in [`Spec.lean`][Spec.lean] prevents someone from proving `CorrectAndSecure` only for $H$ fixed to a single compressing hash like SHA2-256.
   For that fixed $H$, consider the completely broken VC where `verify` always returns `true` (so any commitment opens to anything).
   By the pigeonhole principle, SHA2-256 is guaranteed to have a collision, so a cheating [`Proofs.lean`][Proofs.lean] can ignore the VC opening forgery completely and implement `position_binding` as an exponential-time brute-force loop searching for a SHA2-256 collision.
   Even when a theorem is proved generically for _all_ hash functions $H$ (which rules out `verify := true`, since injective $H$'s have no collisions), Lean still cannot stop a reduction from taking exponential time (e.g., $O(2^d)$ steps on a depth-$d$ tree instead of $O(d)$).

2. **Non-computable "reductions" via the Axiom of Choice (`Classical.choice`):**
   Even worse, a Lean function returning `Collision H` does not have to be an executable algorithm at all!
   Using Lean's Axiom of Choice (`Classical.choice`), merely proving that a collision _exists_ is enough to pull out a `Collision H` non-constructively, with zero computation.
   For a fixed compressing hash like SHA2-256, a few-line pigeonhole proof lets `verify := true` pass `CorrectAndSecure` without even writing a brute-force loop.
   And this loophole survives **even in our actual setting**, where [`Audit.lean`][Audit.lean] proves `CorrectAndSecure` generically for _all_ hash functions $H$ (including injective ones): take a normal Merkle tree VC, except add a backdoor to $\vcVerify$ that accepts any VC opening carrying a mathematical proof that $H$ is _not_ injective (no collision required!).
   For SHA2-256, proving "$H$ is not injective" is a trivial pigeonhole argument (zero hash calls!), so an adversary can forge openings in $O(1)$ time; yet for injective $H$ the backdoor is unreachable, and whenever the backdoor is triggered, classical logic ("not injective" $\Rightarrow$ "a collision exists") plus `Classical.choice` produces a `Collision H` non-constructively.

So what protects our Merkle tree Lean proof from these two loopholes?
 - [`Audit.lean`][Audit.lean] proves security generically for _all_ types and hash functions $H$, blocking fixed-hash brute-force cheats (`verify := true`).
 - [`Audit.lean`][Audit.lean] pins the concrete `Opening` type to our Merkle path type (pure sibling digests, no proof-carrying backdoors) and executes our collision extractor on a toy hash, blocking non-computable `Classical.choice` reductions.
 - What [`Audit.lean`][Audit.lean] **cannot** check mechanically is runtime: to be sure our collision extractor actually runs in polynomial time (in the forged Merkle path size) rather than exponential time, an auditor still has to inspect it in [`Proofs.lean`][Proofs.lean] by eye.

## Construction: Merkle tree VC

[`Construction.lean`][Construction.lean] implements our perfect-binary-tree Merkle VC in two parts:

1. The [`MerkleHashInput`](#data-type-merklehashinput), [`PerfectMerkleTree`](#data-type-perfectmerkletree) and [`MerklePath`](#data-type-merklepath) data types.
2. The [`commit`](#algorithm-commit), [`prove`](#algorithm-prove) and [`verify`](#algorithm-verify) algorithms that instantiate [the `Scheme` structure](#scheme-structure) from [`Spec.lean`][Spec.lean].

### Data type: `MerkleHashInput`

We define the domain-separated input type for our hash function:

```lean
inductive MerkleHashInput (α Digest : Type) where
  | leaf (value : α)
  | node (left right : Digest)
deriving DecidableEq, Repr
```

<details class="violet" markdown="1">
<summary>Lean syntax details (click to expand 👇)</summary>

Recall that `(α Digest : Type)` declares generic type parameters: here `α` is the leaf element type and `Digest` is the hash output type (so our Merkle tree works for any digest type, e.g., 32-byte arrays, field elements or `Nat`).

`deriving DecidableEq, Repr` asks Lean to auto-generate a computable equality test (`DecidableEq`) and a printable debug representation (`Repr`), much like `#[derive(PartialEq, Debug)]` in Rust.

</details>

Here `MerkleHashInput α Digest` instantiates [`Spec.lean`][Spec.lean]'s abstract `HashInput` type, so our hash function has signature:

```lean
H : MerkleHashInput α Digest → Digest
```

`MerkleHashInput`'s two constructors model our `0x00`/`0x01` [domain separation](/domain-separation) at the **type level**: because distinct constructors of an `inductive` type can never be equal, `MerkleHashInput.leaf x ≠ MerkleHashInput.node l r` holds automatically.

Note that this abstracts away byte serialization: to instantiate `H` with a byte-oriented hash like SHA2-256, you still need an injective encoding from `MerkleHashInput` to bytes (e.g., `0x00`/`0x01` prefixes and fixed-size digests) so collisions in `H` actually correspond to SHA2-256 collisions.

### Data type: `PerfectMerkleTree`

Our `AuthData` type is `PerfectMerkleTree`: a perfect binary tree of depth `d` where **every** node caches its own `digest : Digest`.

A **leaf** (depth `0`) stores a vector element `value : α` and its cached `digest`, while an **internal node** (depth `d + 1`) stores its cached `digest` together with its `left` and `right` subtrees (both of depth `d`).

```lean
inductive PerfectMerkleTree (α Digest : Type) : Nat → Type where
  | leaf (value : α) (digest : Digest)
      : PerfectMerkleTree α Digest 0
  | node {d : Nat} (digest : Digest) (left right : PerfectMerkleTree α Digest d)
      : PerfectMerkleTree α Digest (d + 1)
deriving Repr
```

<details class="violet" markdown="1">
<summary>Lean syntax details (click to expand 👇)</summary>

`: Nat → Type` (not `: Nat`, which would mean a number) makes `PerfectMerkleTree` an **indexed inductive type**: given a depth `d : Nat`, `PerfectMerkleTree α Digest d` is a `Type`.
Putting `Nat` _after_ `:` (an **index**) rather than _before_ `:` (a **parameter**, like `α` and `Digest`) lets `leaf` fix the depth to `0` and `node` bump `d` to `d + 1`.

In `node`, `{d : Nat}` binds `d` implicitly: Lean infers `d` from `left` and `right` (so callers don't have to pass `d` explicitly, and Lean rejects mismatched depths).

</details>

We also define a helper `PerfectMerkleTree.digest` that takes a `PerfectMerkleTree α Digest d` (of any depth `d`) and returns its cached root `Digest`:
{: #perfectmerkletree-digest}

```lean
def PerfectMerkleTree.digest {α Digest : Type} {d : Nat} (t : PerfectMerkleTree α Digest d) : Digest :=
  match t with
  | .leaf _ dig => dig
  | .node dig _ _ => dig
```

<details class="violet" markdown="1">
<summary>Lean syntax details (click to expand 👇)</summary>

In the header, everything before `:` is an input (`{α Digest : Type} {d : Nat}` are implicit, `(t : PerfectMerkleTree α Digest d)` is explicit), `:` introduces the return type (`Digest`) and `:=` starts the body.

`match t with` inspects which constructor built `t`: in each `| pattern => output` arm, `=>` separates the pattern from the returned value, `_` ignores unused fields and `.leaf`/`.node` omit the `PerfectMerkleTree.` prefix by type inference.

Naming the function `PerfectMerkleTree.digest` enables dot notation: for `t : PerfectMerkleTree α Digest d`, you can write `t.digest` instead of `PerfectMerkleTree.digest t`.

</details>

Indexing `PerfectMerkleTree` by depth `d` makes unbalanced trees unrepresentable: every `PerfectMerkleTree α Digest d` has exactly $2^d$ leaves.
And because every node caches its `digest`, `prove` will be able to walk down the tree and read sibling digests directly without re-hashing subtrees.

### Data type: `MerklePath`

We define `MerklePath` (our `Opening` type) as a depth-indexed list of sibling digests:

```lean
inductive MerklePath (Digest : Type) : Nat → Type where
  | nil : MerklePath Digest 0
  | cons {d : Nat} (sibling : Digest) (rest : MerklePath Digest d) : MerklePath Digest (d + 1)
deriving DecidableEq, Repr
```

A `MerklePath Digest d` stores **exactly** $d$ sibling digests listed top-down from root to leaf, with no left/right direction bits (matching our [Merkle path format](#merkle-trees-as-vcs)).

This is identical to [`List Digest`](/lean#list) from [Learning to Lean](/lean#inductive-types), except indexed by its length `d : Nat`, which makes wrong-length Merkle paths a compile-time type error.


### Algorithm: `commit`

First, we need some helper functions:
{: #vector-helpers}
 - `leftHalf` and `rightHalf`, to split a length-$2^{d+1}$ vector into its two length-$2^d$ halves.
 - `rightSubIndex`, to shift a right-half index $j \in [2^d, 2^{d+1})$ down to $j - 2^d \in [2^d)$.

<details class="violet" markdown="1">
<summary>Vector-splitting helpers (click to expand 👇)</summary>

```lean
def leftHalf {α : Type} {d : Nat} (v : Vector α (2 ^ (d + 1))) : Vector α (2 ^ d) :=
  Vector.ofFn fun i : Fin (2 ^ d) => v[i.val]'(by have := Nat.pow_succ 2 d; omega)

def rightHalf {α : Type} {d : Nat} (v : Vector α (2 ^ (d + 1))) : Vector α (2 ^ d) :=
  Vector.ofFn fun i : Fin (2 ^ d) => v[2 ^ d + i.val]'(by have := Nat.pow_succ 2 d; omega)

def rightSubIndex {d : Nat} (j : Fin (2 ^ (d + 1))) (h : ¬ j.val < 2 ^ d) : Fin (2 ^ d) :=
  ⟨j.val - 2 ^ d, by have := Nat.pow_succ 2 d; omega⟩
```

Given a function `f : Fin m → α`, `Vector.ofFn f` builds the length-$m$ vector $[f(0), f(1), \ldots, f(m - 1)]$.
Here we pass `f` inline as an anonymous function (lambda) `fun i : Fin (2 ^ d) => ...`: in `leftHalf` it maps $i \mapsto v[i]$, and in `rightHalf` it maps $i \mapsto v[2^d + i]$.

Why do these need proofs instead of just writing `v[2 ^ d + i.val]`?
In Lean, `v[idx]` is typed to require a compile-time proof that `idx` is in bounds (rather than panicking at runtime or returning `Option α`): when indexing by a matching `Fin n` (like `v[j]` in [`Spec.lean`][Spec.lean]), Lean finds that proof automatically from `j.isLt`, whereas here we pass it explicitly after `'` as `v[idx]'proof` because Lean does not unfold `2 ^ (d + 1)` on its own.
Meanwhile, `rightSubIndex` needs a proof because its `Fin (2 ^ d)` return type pairs `j.val - 2 ^ d` with a `< 2 ^ d` proof by definition, written `⟨j.val - 2 ^ d, proof⟩`.

In each bounds proof, `by` enters **tactic mode** (chaining tactics on one line with `;`), and `have := e` adds the fact proved by `e` as an anonymous local hypothesis so later tactics can use it.
Here `have := Nat.pow_succ 2 d` puts the identity $2^{d+1} = 2^d \cdot 2$ into context, and `omega` (Lean's linear-arithmetic solver) closes the inequality automatically.

</details>

Next, we open a `section Algorithms` block with shared parameters and implement `buildTree` and `commit`:
{: #buildtree-commit}

```lean
section Algorithms

-- Prepends implicit `{α Digest : Type}` to every def in this section that uses them
variable {α Digest : Type}
-- Prepends explicit `(H : ...)` to every def in this section that uses `H`
variable (H : MerkleHashInput α Digest → Digest)

-- Input (section): hash function H (MerkleHashInput α Digest → Digest)
-- Input: tree depth d (Nat)
-- Input: vector v of 2^d leaves (Vector α (2 ^ d))
--
-- Output: depth-d Merkle tree (PerfectMerkleTree α Digest d)
def buildTree (d : Nat) (v : Vector α (2 ^ d)) : PerfectMerkleTree α Digest d :=
  match d, v with
  | 0, v =>
      let x := v[0]'(by decide)
      .leaf x (H (.leaf x))
  | d + 1, v => -- new d declaration that shadows the previous one: new d + 1 = old d
      let l := buildTree d (leftHalf v)
      let r := buildTree d (rightHalf v)
      .node (H (.node l.digest r.digest)) l r

-- Input (section): hash function H (MerkleHashInput α Digest → Digest)
-- Input: tree depth d (Nat)
-- Input: vector v of 2^d leaves (Vector α (2 ^ d))
--
-- Output: root commitment and Merkle tree (Digest × PerfectMerkleTree α Digest d)
def commit (d : Nat) (v : Vector α (2 ^ d)) : Digest × PerfectMerkleTree α Digest d :=
  let t := buildTree H d v -- buildTree expects H first (prepended by variable)
  (t.digest, t)
```

<details class="violet" markdown="1">
<summary>Lean syntax details (click to expand 👇)</summary>

`section Algorithms` (closed later by `end Algorithms` after `merkleVC`) and `variable` factor out shared parameters across multiple definitions: Lean automatically adds `H` as an explicit first argument to every function in the section that mentions `H` (like `buildTree` and `commit`), and omits `H` from functions that don't (like `prove` below).
Recursive self-calls inside `buildTree` omit `H` (`buildTree d ...`), while external callers like `commit` must pass `H` explicitly (`buildTree H d v`).

In the `0` arm, `v` has type `Vector α (2 ^ 0)` (length `1`), and `v[0]'(by decide)` supplies the compile-time proof that `0 < 2 ^ 0`.

Watch out for the `| d + 1, v =>` arm: we are **not** checking whether `d == d + 1`!
In `match d, v with`, the pattern `d + 1` declares a **new** local variable `d` (shadowing the outer parameter `d`) such that `new d + 1 = old d`: e.g., when called with depth `3`, it matches `3` as `2 + 1` and binds `d := 2` inside the arm (so `buildTree d ...` recurses on depth `2`).
Reusing the name `d` like this is a common Lean idiom.

</details>

`buildTree` splits `v` recursively into its left and right halves of length $2^d$, builds both subtrees and hashes their cached root digests with `.node`.
`commit` builds `t` and returns `(t.digest, t)`: the root digest as the commitment and the full Merkle tree as `AuthData`.

{: .warning title="Not the most efficient."}
For $n = 2^d$ leaves, `buildTree` makes $n$ leaf hashes and $n - 1$ internal node hashes, so `commit` uses $2n - 1 = O(n)$ hash calls, which is optimal.
But copying slices via `leftHalf`/`rightHalf` incurs $T(n) = 2T(n/2) + O(n) = O(n \log\_2 n)$ non-hash work, which we accept here to keep the recursive implementation clean and avoid extra Lean plumbing for a beginner.

### Algorithm: `prove`

The `prove` algorithm walks down the [`PerfectMerkleTree`](#data-type-perfectmerkletree) to index `j`:

```lean
-- Input (implicit): tree depth {d : Nat}
-- Input: Merkle tree t (PerfectMerkleTree α Digest d)
-- Input: leaf index j (Fin (2 ^ d))
--
-- Output: d sibling digests (MerklePath Digest d)
def prove {d : Nat} (t : PerfectMerkleTree α Digest d) (j : Fin (2 ^ d)) : MerklePath Digest d :=
  match d, t, j with
  | 0, .leaf _ _, _ => .nil
  | d + 1, .node _ l r, j =>
      if h : j.val < 2 ^ d then
        -- j is in the left half: record right digest and recurse left at j
        .cons r.digest (prove l ⟨j.val, h⟩)
      else
        -- j is in the right half: record left digest and recurse right at j - 2^d
        .cons l.digest (prove r (rightSubIndex j h))
```

<details class="violet" markdown="1">
<summary>Lean syntax details (click to expand 👇)</summary>

`if h : j.val < 2 ^ d then ... else ...` is a **dependent `if`**: adding `h :` binds a proof `h : j.val < 2 ^ d` in the `then` branch and `h : ¬ j.val < 2 ^ d` in the `else` branch.
That proof lets us construct the left sub-index `⟨j.val, h⟩ : Fin (2 ^ d)` directly and pass `h` to [`rightSubIndex j h`](#vector-helpers) on the right.

Also, because `prove`'s body never uses `H`, Lean does **not** add `H` as a parameter even though `variable (H ...)` is in scope (which is why our `-- Input` comments above omit `H`, and why callers don't pass `H` to `prove`).

</details>

At depth `d + 1`, `prove` checks whether `j` lies in the left half ($j < 2^d$) or the right half ($j \ge 2^d$), records the _opposite_ child's cached root digest as the sibling and recurses down the chosen subtree.
Because every digest is already cached in `PerfectMerkleTree`, `prove` makes **zero** hash calls and takes $O(d) = O(\log\_2 n)$ steps, emitting siblings top-down (e.g., $(h\_{2,3}, h\_0)$ for $j = 1$ in our [$d = 2$ example](#merkle-trees-as-vcs)).

### Algorithm: `verify`

We implement `verify` via a helper `recomputeRoot` that recomputes the candidate root digest:
{: #recomputeroot-verify}

```lean
-- Input (section): hash function H (MerkleHashInput α Digest → Digest)
-- Input (implicit): tree depth {d : Nat}
-- Input: leaf index j (Fin (2 ^ d))
-- Input: leaf value x (α)
-- Input: sibling digests π (MerklePath Digest d)
--
-- Output: recomputed root digest (Digest)
def recomputeRoot {d : Nat} (j : Fin (2 ^ d)) (x : α) (π : MerklePath Digest d) : Digest :=
  match d, j, π with
  | 0, _, .nil => H (.leaf x)
  | d + 1, j, .cons sib rest =>
      if h : j.val < 2 ^ d then
        -- j is in the left half: recompute left child at j, pair with right sibling sib
        H (.node (recomputeRoot ⟨j.val, h⟩ x rest) sib)
      else
        -- j is in the right half: pair left sibling sib with recomputed right child at j - 2^d
        H (.node sib (recomputeRoot (rightSubIndex j h) x rest))

-- Input (section): hash function H (MerkleHashInput α Digest → Digest)
-- Input (typeclass): decidable equality on digests [DecidableEq Digest]
-- Input (implicit): tree depth {d : Nat}
-- Input: root commitment c (Digest)
-- Input: leaf index j (Fin (2 ^ d))
-- Input: leaf value x (α)
-- Input: Merkle path π (MerklePath Digest d)
--
-- Output: true iff recomputed root equals c (Bool)
def verify [DecidableEq Digest] {d : Nat} (c : Digest) (j : Fin (2 ^ d)) (x : α) (π : MerklePath Digest d) : Bool :=
  decide (recomputeRoot H j x π = c)
```

<details class="violet" markdown="1">
<summary>Lean syntax details (click to expand 👇)</summary>

Recall that `Digest` is a generic type parameter (from `variable {α Digest : Type}`), and arbitrary Lean types don't necessarily have computable equality.
Square brackets `[DecidableEq Digest]` declare a **typeclass constraint** (like a `Digest: Eq` trait bound in Rust) asking Lean to supply a computable equality test for `Digest`.

`decide (recomputeRoot H j x π = c)` uses that `DecidableEq Digest` instance to evaluate the `Prop` equality `=` into a `Bool` (`true` or `false`), matching `Scheme.verify`.

</details>

Like [`prove`](#algorithm-prove), `recomputeRoot` recurses on `d` and branches on `j.val < 2 ^ d`: at `d = 0` it hashes the leaf `H (.leaf x)`, and at `d + 1` it recursively recomputes the child digest (left if $j < 2^d$, right if $j \ge 2^d$) and hashes it with the sibling `sib`.
By inspection, `verify` performs $d + 1 = O(\log\_2 n)$ hash calls (one leaf hash plus $d$ internal node hashes).

Why split `verify` into `recomputeRoot` plus `decide (... = c)` instead of returning `Bool` directly inside the recursion?
Keeping `recomputeRoot` as a `Digest`-valued function makes [`Proofs.lean`][Proofs.lean] much cleaner [later on](#proofs-correctness-and-strong-binding): both correctness (`recomputeRoot ... = t.digest`) and collision extraction operate directly on digest equalities rather than unpacking `Bool` everywhere.

### Instantiating `Scheme`

Finally, `merkleVC` instantiates [the `Scheme` structure](#scheme-structure) from [`Spec.lean`][Spec.lean] with our three algorithms:

```lean
-- Input (section): hash function H (MerkleHashInput α Digest → Digest)
-- Input: tree depth d (Nat)
-- Input (typeclass): decidable equality on digests [DecidableEq Digest]
--
-- Output: VC scheme for 2^d leaves (Scheme α (2 ^ d) ...)
def merkleVC (d : Nat) [DecidableEq Digest] :
    Scheme α (2 ^ d) Digest (PerfectMerkleTree α Digest d) (MerklePath Digest d) where
  commit := commit H d
  prove := prove
  verify := verify H

end Algorithms
```

<details class="violet" markdown="1">
<summary>Lean syntax details (click to expand 👇)</summary>

`def ... : Scheme ... where` constructs a `structure` value by filling in each field by name.
Here [`commit H d`](#buildtree-commit) and [`verify H`](#recomputeroot-verify) use **partial application** (currying again!): fixing `H` (and `d` for `commit`) leaves functions whose types match [`Scheme`](#scheme-structure)'s fields.

</details>

Here `merkleVC` sets `n := 2 ^ d`, `Commitment := Digest`, `AuthData` to [`PerfectMerkleTree α Digest d`](#data-type-perfectmerkletree) and `Opening` to [`MerklePath Digest d`](#data-type-merklepath).
Every function signature matches [`Scheme`](#scheme-structure) at compile time, and an auditor inspecting this file can check the succinct types and $O(\log\_2 n)$ proving/verification time that [`Spec.lean`][Spec.lean] omits.

## Proofs: correctness and strong binding

{: .todo}
Walk through [`Proofs.lean`][Proofs.lean]: correctness (for any length-$2^d$ vector `v` and index `j`, `merkleVC.prove` produces a Merkle path accepted by `merkleVC.verify` for `v[j]`), strong position binding (the constructive collision extractor `extractCollision` turning any two valid Merkle paths for distinct values at the same index `j` into a concrete `Collision H`, noting that fixed depth $d$ only ever emits leaf-leaf or node-node collisions) and the generic corollaries (`openingBinding` for weak position binding and `commitmentBinding` for collision resistance of `commit`, following in a few lines for _any_ `CorrectAndSecure` VC).

## Audit: locking the theorem and axioms

{: .todo}
Walk through [`Audit.lean`][Audit.lean]: explicitly pinning `scheme : Scheme α (2 ^ d) Digest (PerfectMerkleTree α Digest d) (MerklePath Digest d)` so the $n = 2^d$ restriction and concrete types are immediately visible without opening [`Construction.lean`][Construction.lean], confirming `verified : CorrectAndSecure H (scheme d H)`, locking the allowed axioms via `#guard_msgs` + `#print axioms` (no `sorryAx`, no custom axioms) and running the executable `#guard` collision-extraction check on a toy hash.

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
Show how to generalize the Merkle tree construction and proofs in Lean from power-of-two lengths $n = 2^d$ to arbitrary positive lengths $n \ge 1$ (splitting $n \ge 2$ into $\lfloor n/2 \rfloor$ and $n - \lfloor n/2 \rfloor$, using `Opening := List Digest`, `Option Digest` for `recomputeRoot` and well-founded recursion via `termination_by n`), while keeping [`Spec.lean`][Spec.lean] completely untouched.

## References

For cited works, see below 👇👇

{% include refs.md %}

[^authdata]: For example, in a Merkle tree VC, $\ad$ is the Merkle tree itself (all cached leaf and internal node digests), so $\vcProve$ can read the sibling hashes along a path directly instead of re-hashing subtrees.
[^currying]: If `AuthData → Fin n → Opening` looks strange compared to `(AuthData × Fin n) → Opening`, that's **[currying](https://lean-lang.org/functional_programming_in_lean/Getting-to-Know-Lean/Functions-and-Definitions/#defining-functions)**: in Lean, `→` associates to the right, so multi-argument functions take their arguments one at a time (`S.prove ad j` instead of `S.prove (ad, j)`). Idiomatic Lean prefers curried functions over tuple inputs because they work cleanly with dependent types, partial application and pattern matching.
[^monad-post]: TODO: edit and publish the `/monad` blog post (`_posts/2026-09-26-what-the-hell-is-a-monad.md`).

[Spec.lean]: https://github.com/alinush/lean-by-crypto-example/blob/main/1-merkle-trees/1-merkle-tree/Spec.lean
[Construction.lean]: https://github.com/alinush/lean-by-crypto-example/blob/main/1-merkle-trees/1-merkle-tree/Construction.lean
[Proofs.lean]: https://github.com/alinush/lean-by-crypto-example/blob/main/1-merkle-trees/1-merkle-tree/Proofs.lean
[Audit.lean]: https://github.com/alinush/lean-by-crypto-example/blob/main/1-merkle-trees/1-merkle-tree/Audit.lean
