---
tags:
 - Aptos
 - distributed key generation (DKG)
 - BLS
 - ECDSA
 - Aptos Keyless
 - post-quantum
 - Schnorr
title: How to easily make Aptos post-quantum secure
#date: 2020-11-05 20:45:59
#published: false
permalink: post-quantum-aptos
#sidebar:
#    nav: cryptomat
#article_header:
#  type: cover
#  image:
#    src: /pictures/.jpg
---

{: .info}
**tl;dr:** _"All is well. All is well."_ -- Ranchoddas Shamaldas Chanchad

<!--more-->

<!-- Here you can define LaTeX macros -->
<div style="display: none;">$
\def\hkdf{\mathsf{HKDF\text{-}SHA512}}
\def\edsk{\vec{k}}
$</div> <!-- $ -->

I tend to get the _"Is Aptos post-quantum (PQ) secure?"_ or _"Can Aptos be made PQ-secure?"_ questions very often.

This post should serve as a good, initial answer. (I will evolve it in time.)

# Post-quantum (PQ) Aptos

Like all other blockchains that I know of, Aptos is currently **not** PQ-secure: it simply does not make sense to pay the cost of doing PQ crypto given what we know about scalable quantum computing. 

{: .note}
The quantum threat is evolving though. I am tracking that evolution separately[^quantum].

Nonetheless, upgradeable chains like Aptos can be easily made _almost-fully_ PQ-secure.

How? In a few phases:
1. Patch consensus to be PQ secure and give users the option to rotate their accounts to be PQ safe.
2. Add mandatory PQ fallbacks to all Aptos account types (to the extent possible).
3. Quantum-proof Aptos's differentiating features 

## Phase 1: Consensus and account signatures

The goal here is to patch only the **core** blockchain functionality so that users, should they be proactive, can remain safe against quantum attacks.

### Hash functions

{: .success}
**Difficulty:** Zero.

Assuming the BHT attack on hash functions does not actually scale in practice[^Bern09], hash function length can be kept the same.

### PQ consensus

{: .warning}
**Difficulty:** Medium-high.

Consensus BLS[^bls] multi-signatures can be changed to a PQ variant via a simple protocol upgrade. The Ethereum Foundation has done a lot of great work on this lately[^DKKW25e].

Another path is to simply swap consensus signatures with 128-bit MACs: with 250 validators, a validator's message will now be "signed" by MAC'ing it for all 250 validators: 250 $\times$ 16 bytes $=$ 4,000 bytes per "signature."

### Add a PQ digital signature scheme
{: #pq-signatures }

{: .success}
**Difficulty:** Low; already-implemented and deployed on `mainnet` in AIP-137[^aip-137]. Not enabled yet.

We already added support for users to proactively migrate their funds to a PQ account, based on their own assessment of the quantum threat.

We chose the recently NIST-standardized **SLH-DSA-SHA2-128s** as the PQ signature scheme.
See AIP-137[^aip-137] for why, as well as some of my preliminary research into the PQ signature landscape[^pq-sigs].

### Account key rotation

{: .success}
**Difficulty:** Easy: just remove support for non-private-entry key rotation functions.

Some (but not all) key rotation functionality in Aptos requires a ZKPoK of the new secret key being rotated to. This can also be done using a post-quantum zkSNARK.

I would more simply preclude the problem by removing this functionality and only keeping the [entry-function-based key rotation](https://github.com/aptos-labs/aptos-core/blob/acb6c891cd42a63b3af96561a1aca164b800c7ee/aptos-move/framework/aptos-framework/sources/account.move#L294).

## Phase 2: Graceful fallbacks for account signatures

The goal here is to patch **all** Aptos user account types to be post-quantum safe, **without requiring** users to be proactive.

This will be needed if the quantum threat materializes before all users have had a chance to proactively migrate.
At that point, classic schemes must be disabled, or else their accounts would be instantly drained by the quantum adversary.
Then, the PQ fallback mechanism would be enabled, restoring user access while preventing quantum adversaries from stealing.

### Ed25519 Aptos accounts can fall back to post-quantum security
{: #pq-fallback }

{: .error}
**Difficulty:** High. Requires a custom PQ zkSNARK solution.

Chaum et al.[^CLYC21e] showed how some classical signature schemes can be made PQ-ready with a small change.
Specifically, they change ECDSA's key generation, obtaining a new ECDSA scheme that admits a post-quantum secure fallback mechanism via Winternitz one-time signatures (W-OTS+)[^Hlsi17e].
Specifically, once a quantum adversary reveals the ECDSA SK, the fallback mechanism treats this as a new public key, whose corresponding SK is a W-OTS+ one, which the quantum adversary cannot get.

Their techniques could be applied to the Ed25519[^ed25519] $\sk$, which is derived from some secret bits $b$ via a hash function as $\sk = H(b)$. 
Crucially, this is conceptually simpler than Chaum et al.'s approach: Ed25519's key generation need not be changed.
Instead, one can use a PQ zkSNARK to bootstrap a PQ signature scheme that proves knowledge of the secret bits $b$ under the new fallback PK $H(b)$ and, in the process, signs a message.

{: .smallnote}
This idea was sketched by Vitalik Buterin[^vitalik-stark], additionally discussing how to hard-fork to undo any missed quantum thefts.

### ECDSA signatures: the bane of my existence

{: .error}
**Difficulty:** High. Requires not only carefully-crafted zkSNARK, but also potentially proving in ZK the PBKDF2 derivation from BIP-39.

ECDSA signatures[^ecdsa] are more challenging, since their secret keys are not (necessarily) derived in an Ed25519-like manner. 
As a result, the full secret key would be known to a quantum adversary, unlike in Ed25519.

Nonetheless, [as explained above](#pq-fallback), ECDSA accounts can be manually rotated to a PQ-secure account by their owners, once it is well-known that a quantum computer exists.

Unfortunately, not everyone will be aware of the quantum threat.
As a result, some inactive users will likely have their accounts stolen.

Luckily, as hinted before, there is **light at the end of the tunnel**[^vitalik-stark]$^,$[^project-eleven-eddsa]:

The BIP-39[^bip-39] and BIP-32[^bip-32] key derivation mechanism (from a 12-word or 24-word mnemonic down to an ECDSA secret key) can be leveraged to provide fallback PQ security for ECDSA accounts as well, in a similar manner to Ed25519.
This assumes that most ECDSA SKs are derived using a mnemonic or are derived using BIP-32.
One difficulty will be the large # of PB-KDF2 iterations in BIP-39.

{: .todo}
Perhaps we can avoid it by "stopping earlier" and using the BIP-32 child keys as the PQ SK?

### Hardware wallet-protected accounts

{: .error}
**Difficulty:** High.

In theory, all of the mechanisms discussed above for Ed25519 and ECDSA would work in a hardware wallet setting too.

In practice, there are many difficulties:

 1. Hardware wallets have slow compute and low memory; computing a zkSNARK proof in most of them will be virtually impossible
 2. Even if we could compute a zkSNARK proof there, convincing popular hardware wallets to adopt and implement our zkSNARK-based PQ signature scheme(s) will be an uphill battle.

I think therein may lie a great business opportunity: **build post-quantum hardware wallets**!

### Keyless accounts

{: .error}
**Difficulty:** High, for two reasons. First, needs OIDC providers like Google and Apple to transition from RSA-2048 to a PQ secure signature scheme. Second, needs PQ zkSNARK with fast verification that can efficiently wrap these new OIDC PQ signatures.

Once OIDC providers adopt PQ signatures, Keyless ZKPs[^keyless] can be transitioned to a PQ-secure zkSNARK (lattices, [code-based](/ecc), [sumcheck](/sumcheck), etc.)

For example, the [Spartan framework](/spartan) instantiated with a PQ MLE PCS would yield such a PQ secure zkSNARK.

The difficulty will be in reducing the **verifier time** (priority #1) and the **proof size** (priority #2).

## Phase 3: Privacy features and more

The goal here is to quantum-proof Aptos's differentiating features: randomness, encrypted pending TXNs and confidential assets.

### Aptos randomness

{: .error}
**Difficulty:** High, because 1-round, threshold VRFs that are post-quantum secure are not here yet, AFAIK.

One way to get Aptos randomness[^aptos-randomness] is via:
 1. Post-quantum DKGs, which are an emerging area of research[^CLLplus24e]$^,$[^DDLplus24e]$^,$[^SS23e]. 
 2. Post-quantum VRFs
     + Some previous work by Esgin et al.[^ESLR22e]
     + Some work has already been broken[^MZCN25]
     + There are lattice-based key-homomorphic PRFs[^BLMR15e] that could be very useful for obtaining a PQ-VRF[^MK22e]

Another way would be via post-quantum [SMURFs](/smurf), but those would imply efficient $n$-party non-interactive key exchange, so they are extremely unlikely without strong assumptions like multilinear maps or indistinguishability-obfuscation (iO).


### Encrypted pending transactions

{: .error}
**Difficulty:** High. Relies on batch threshold encryption.

**Batch threshold encryption**[^FPTX25e] is a new cryptographic primitive that Aptos is about to deploy to temporarily encrypt TXNs before they are executed, so as to mitigate maximal extractable value (MEV) attacks.

Unfortunately, a quantum adversary can break the threshold PK that changes and is published on chain every 2 hours.
We'd either have to assume slow quantum adversaries, or patch the feature.

Like Aptos randomness, this feature also requires a post-quantum DKG.

But, unlike Aptos randomness, this feature is more exotic: it relies on a newer primitive for which we have barely begun exploring lattice-based (plausibily PQ) instantiations[^BLT25e].

### Confidential transfers

{: .error}
**Difficulty:** High.

Confidential assets (CFAs)[^cfas] is a new feature on Aptos that lets users maintain secret balances and transfer secret amounts.
(However, it does not maintain secrecy of the sender's address, nor of the recipient's.)

CFAs need two kinds of protections:
1. **Post-quantum soundness:** This ensures that a quantum adversary cannot inflate the CFA supply and thus cannot steal the underlying Aptos fungible assets deposited in the confidential pool.
2. **Post-quantum privacy:** This ensures that a quantum adversary cannot decrypt the CFA balances nor the transferred amounts.

For _post-quantum soundness_, the migration away from our quantum-vulnerable Bulletproof ZK range proof is already in the works[^tweet-fs] and may make it to mainnet before the feature is enabled.

For _post-quantum privacy_, there are two routes
1. A PQ-secure additively-homomorphic encryption scheme that is efficient and ZK-friendly. Some are in the works, but not performant enough[^WESY26e].
1. Avoid the need for a (more?) expensive PQ-secure additively-homomorphic scheme by building a UTXO-like confidential asset feature inside our Aptos Move framework
    + It would seem that most post-quantum PKEs that we'd use are LWE-based and admit some form of homomorphism. So it's not clear that non-homomorphic schemes would be that much cheaper.

## Conclusion

_"Keep calm and deploy cutting-edge cryptography."_

Of course, this post does not address many fascinating questions: 

1. How hard are some of these research problems?
    + PQ zkSNARKs with sufficiently-fast verifier and small-enough proofs for on-chain verification
        * e.g., TXN signatures if based on such SNARKs need to kept as part of the TXN history
    + PQ 1-round threshold VRFs?
    + PQ batch threshold encryption?
    + SNARK-friendly PQ PKEs (for confidential assets) 
1. _How efficient would a post-quantum Aptos be?_ 
    + Let's see; this is a growing area of research!
    + Encouraging that some PQ crypto can actually be faster, in some cases.
        + WHIR[^ACFY24e]
        + Merkle-hashing with the Ajtai hash function[^ajtai-merkle]
        + ML-DSA signature verification times[^ml-dsa-bench]
1. _How much time it would take to make these changes?_ 
    + Perhaps this is not as interesting to discuss: it really depends on engineering resources allocated. 
    + ~~Plus, my sense is that there would be more than enough time:~~
        + ~~We'd see how fast quantum computers improve,~~
        + ~~We'd predict the date by which we'd need to be ready,~~
        + ~~We'd allocate all resources to ensure we are ready.~~

{: .note}
Not even a year passed and it's so clear how naive my thinking there was...
Turns out, nobody agrees on how fast quantum computers are improving.
Some folks think it's ridiculous to even talk about PQ safety so early. 
All in all, it's a madhouse out there and there's a real risk that, due to how hard it is to judge progress in the quantum field, blockchains will be caught by surprise.

## Acknowledgements

Thanks to [Dan Boneh](https://crypto.stanford.edu/~dabo/) for encouraging me to write this.

Your thoughts or comments are welcome on this thread[^discussion-thread].

## Appendix: Cryptographic surface area

### By feature

 - <span style="color:#859900; font-weight:700">Accounts</span>
    + **Account addresses:**
        + SHA3-256, for authentication keys, object and resource addresses, and derivable abstracted account addresses
        + Poseidon-BN254, for keyless accounts
    + **Transaction signing messages and hashes:**
        + SHA3-256, for domain-separated hashing of BCS-encoded structs
    + **Ed25519 accounts** (single-key, multi-key and Ledger-protected)**:**
        + Ed25519 signatures (with SHA2-512 hashing)
    + **secp256k1 accounts:**
        + ECDSA-over-secp256k1 signatures (with SHA3-256 hashing)
    + **WebAuthn Passkey accounts:**
        + ECDSA-over-secp256r1 signatures (with SHA2-256 hashing)
        + SHA3-256, for the challenge
    + **Keyless accounts:**
        + Groth16-over-BN254 ZKPs
        + Poseidon-BN254, for address derivation, the nonce and public inputs hashing
        + Ed25519 signatures, for the ephemeral keys and the training wheels
        + RSA2048 PKCS#1 v1.5 signatures (with SHA2-256 hashing), for verifying JWTs
        + BLS-over-BLS12-381 multisignatures, for JWK consensus
        + TLS (via OpenSSL), for fetching JWKs from OIDC providers during JWK consensus
    + **Keyless pepper service:**
        + BLS-over-BLS12-381 VUF (with SHA2-256 hashing to the curve)
        + SHA3-512, for deriving the VUF secret key
        + SHA3-256, for deriving the master pepper
        + HMAC-SHA2-512, for deriving peppers
        + RSA2048 PKCS#1 v1.5 signatures (with SHA2-256 hashing), for verifying JWTs
        + Groth16-over-BN254 ZKPs and Ed25519 signatures, for verifying keyless signatures
        + TLS (via OpenSSL), for fetching JWKs from OIDC providers
    + **Derivable account abstraction:**
        + SHA3-256, for deriving account addresses
        + Ethereum accounts: ECDSA-over-secp256k1 public key recovery (with Keccak-256 hashing, also used for deriving the Ethereum address)
        + Solana accounts: Ed25519 signatures
        + Sui accounts: Ed25519 signatures (with BLAKE2b-256 hashing, also used for deriving the Sui address)
    + **PQ accounts:**
        + **Plausibly PQ:** SLH-DSA-SHA2-128s signatures (with SHA2-256 hashing)
        + **Plausibly PQ:** ML-DSA-44 signatures (with SHAKE128 and SHAKE256 hashing)
 - <span style="color:#859900; font-weight:700">Wallet</span>
    + **Key derivation:**
        + SHA2-256, for the BIP-39 checksum
        + PBKDF2-HMAC-SHA2-512, for BIP-39 mnemonic-to-seed
        + HMAC-SHA2-512, for SLIP-0010 derivation of Ed25519 and SLH-DSA keys (and for BIP-32 derivation of secp256k1 keys in the TS SDK)
    + **Vault:**
        + PBKDF2-HMAC-SHA2-256, for hashing the browser extension's password
        + Argon2i (with BLAKE2b-512 and BLAKE2b-256 hashing), for memory-hard hashing of the mobile wallet's password
        + XSalsa20 + Poly1305, for encryption (both browser extension and mobile)
    + **Deep-link channel with dapps (mobile):**
        + X25519
        + XSalsa20 + Poly1305
    + **MultiKey accounts (Aptos Connect):**
        + Backup keys: a 1-out-of-2 MultiKey of a keyless account and an Ed25519 key (derived from a BIP-39 mnemonic via SLIP-0010)
        + Send-to-email escrows: a 1-out-of-2 MultiKey of the sender's key and a keyless account with a random pepper
 - <span style="color:#859900; font-weight:700">Consensus / validators</span>
    + **Consensus:**
        + BLS-over-BLS12-381 multisignatures (with SHA2-256 hashing to the curve)
        + SHA3-256, for block, batch and transaction IDs, vote and QC digests, and leader election
    + **On-chain randomness:**
        + BLS12-381, for the DAS weighted PVSS and the Pinkas weighted VUF
        + BLS-over-BLS12-381 multisignatures, for signing DKG transcripts and augmented data
        + STROBE-128/1600, for Fiat-Shamir in our PVSS and ZK range proof implementations
        + SHA3-256, for deriving the per-block seed and per-transaction randomness
        + Blake3 (unkeyed hash mode, 256-bit output), for fingerprinting the DKG public parameters file (for monitoring only)
    + **Encrypted TXNs:**
        + BLS12-381, for batch threshold encryption and the "chunky" DKG (chunked ElGamal, KZG commitments and DeKART range proofs)
        + BLS-over-BLS12-381 multisignatures, for signing DKG transcripts
        + STROBE-128/1600, for Fiat-Shamir in the DKG
        + SHA2-256, for hashing to the field and to the curve
        + HMAC-SHA2-256, for deriving the one-time pad
        + AES-128-GCM, for encrypting the payload
        + Ed25519 signatures, for signing each ciphertext
        + Blake3 (unkeyed hash mode, 256-bit output), for fingerprinting the digest key file (for monitoring only)
 - <span style="color:#859900; font-weight:700">Data structures</span>
    + **State storage and state sync:**
        + SHA3-256, for the state Merkle tree and transaction accumulator
        + BLS-over-BLS12-381 multisignatures, for verifying ledger info signatures
 - <span style="color:#859900; font-weight:700">Smart contracts</span>
    + **Precompiles:**
        + BN254 arithmetic
        + BLS12-381 arithmetic (with SHA2-256 hashing to the curve)
        + Ristretto255 arithmetic
        + Ed25519 and MultiEd25519 signature verification
        + ECDSA-over-secp256k1 public key recovery
        + BLS-over-BLS12-381 multisignature verification, aggregation and proof-of-possession verification
        + Bulletproofs-over-Ristretto255 (with STROBE-128/1600 for Fiat-Shamir)
        + RIPEMD-160, SHA2-256, SHA2-512, SHA3-256, SHA3-512, BLAKE2b-256 and Keccak-256
    + **Governance:**
        + SHA3-512, for hashing the gas schedule
    + **Confidential assets:**
        + Ristretto255, for Twisted ElGamal encryption and Bulletproofs
        + SHA2-512, for Fiat-Shamir in the $\Sigma$-protocols
        + Bulletproofs, for range proofs
            + STROBE-128/1600, for Fiat-Shamir
            + SHA3-512, for the Pedersen generator $H$
        + Decryption key derivation:
            + Ed25519 signatures over a SHA3-256 hash
            + SHA2-512, for keyless accounts
        + On-chain decryption key backups, for keyless accounts with an Ed25519 backup key:
            + HKDF-SHA2-512, for deriving the encryption key from the Ed25519 backup key
            + XChaCha20 + Poly1305
 - <span style="color:#859900; font-weight:700">Infrastructure / communication</span>
    + **P2P networking (Noise protocol):**
        + X25519
        + AES-256-GCM
        + SHA2-256 (with HKDF-SHA2-256)
    + **Node telemetry:**
        + Noise protocol (X25519, AES-256-GCM and SHA2-256), for authenticating nodes to the telemetry service
        + HMAC-SHA2-512, for the telemetry service's JWTs (HS512)

### By primitive

 - **SHA3-256**
    + Account address derivation: authentication keys, object and resource addresses, derivable abstracted account addresses
    + Domain-separated hashing of BCS-encoded structs: transaction signing messages and transaction hashes
    + ECDSA-over-secp256k1 signatures, for hashing the message
    + WebAuthn Passkey signatures, for computing the challenge from the signing message
    + Consensus: block, batch and transaction IDs, vote and QC digests, leader election seeds
    + State Merkle tree and transaction accumulator
    + On-chain randomness: deriving the per-block seed from the weighted VUF output, and deriving per-transaction randomness in the Move API
    + Keyless pepper service, for deriving the master pepper from the VUF output
    + Confidential assets, for the message signed to derive the decryption key
    + Smart contract precompile
 - **SHA3-512**
    + Keyless pepper service, for deriving the VUF secret key from its seed
    + Confidential assets / Bulletproofs, for deriving the Pedersen generator $H$
    + Governance, for hashing the gas schedule
    + Smart contract precompile
 - **SHA2-256**
    + BLS-over-BLS12-381 signatures, for hashing to the curve (consensus, DKG, pepper service VUF)
    + Encrypted TXNs: hashing to the field (IDs) and to the curve, and HMAC-SHA2-256 for deriving the one-time pad
    + Noise protocol: the handshake hash and HKDF-SHA2-256 (P2P networking and node telemetry)
    + RSA2048 PKCS#1 v1.5 signatures, for keyless accounts and the pepper service
    + WebAuthn Passkey signatures, for hashing the client data and the signed message
    + SLH-DSA-SHA2-128s signatures (internally)
    + Wallet: the BIP-39 mnemonic checksum, and PBKDF2-HMAC-SHA2-256 for the browser extension's password
    + Smart contract precompiles: SHA2-256, and hashing to BLS12-381
 - **SHA2-512**
    + Ed25519 signatures (internally)
    + Wallet: PBKDF2-HMAC-SHA2-512 for BIP-39 mnemonic-to-seed, and HMAC-SHA2-512 for SLIP-0010 derivation of Ed25519 and SLH-DSA keys
    + TS SDK: HMAC-SHA2-512, for BIP-32 derivation of secp256k1 keys
    + Keyless pepper service, for SLIP-0010-style derivation of peppers from the master pepper
    + Confidential assets: Fiat-Shamir in the $\Sigma$-protocols, deriving keyless decryption keys, and HKDF-SHA2-512 for backing up the decryption keys of keyless accounts (under their Ed25519 backup key)
    + Node telemetry: HMAC-SHA2-512, for the telemetry service's JWTs (HS512)
    + Smart contract precompiles: SHA2-512, and hashing to Ristretto255 points and scalars
 - **SHAKE128 and SHAKE256**
    + ML-DSA-44 signatures (internally)
 - **STROBE-128/1600**
    + Fiat-Shamir in Bulletproofs (confidential assets and the precompile)
    + Fiat-Shamir in our PVSS and ZK range proof implementations (DKG for randomness and encrypted TXNs)
 - **Keccak-256**
    + Derivable account abstraction, for Ethereum accounts: hashing the signed message and deriving the Ethereum address
    + Smart contract precompile
 - **BLAKE2b-512 and BLAKE2b-256**
    + Wallet: Argon2i memory-hard hashing of the mobile wallet's password
    + Derivable account abstraction, for Sui accounts: deriving the Sui address and hashing the signed message (BLAKE2b-256 only)
    + Smart contract precompile (BLAKE2b-256 only)
 - **Blake3** (unkeyed hash mode, 256-bit output)
    + Fingerprinting the DKG public parameters and the encrypted TXN digest key files loaded at startup, so operators can check every validator loaded the same files (for monitoring only)
 - **RIPEMD-160**
    + Smart contract precompile
 - **Poseidon-BN254**
    + Keyless accounts: address derivation (the identity commitment), the OIDC nonce, and hashing the public inputs (including the JWK)
 - **Ed25519**
    + Account signatures: single-key, multi-key and Ledger-protected accounts
    + Keyless accounts: ephemeral key signatures and the training wheels signature (also verified by the pepper service)
    + Derivable account abstraction, for Solana and Sui accounts
    + Wallet: the Ed25519 half of Aptos Connect's keyless + Ed25519 MultiKey backup accounts
    + Encrypted TXNs, for signing each ciphertext
    + Confidential assets, for deriving the decryption key from a signature
    + Smart contract precompiles: Ed25519 and MultiEd25519 signature verification
 - **X25519**
    + Noise protocol, for key exchange between validators and full nodes, and for authenticating nodes to the telemetry service
    + Wallet: NaCl box encryption of the mobile wallet's deep-link channel with dapps
 - **Ristretto255**
    + Confidential assets: Twisted ElGamal encryption, $\Sigma$-protocols and Bulletproofs
    + Smart contract precompile
 - **secp256k1**
    + ECDSA account signatures
    + Derivable account abstraction, for Ethereum accounts (public key recovery)
    + Smart contract precompile, for public key recovery
 - **secp256r1 (NIST P-256)**
    + ECDSA signatures, for WebAuthn Passkey accounts
 - **BLS12-381**
    + BLS multisignatures: consensus votes, QCs, batch and commit signatures, JWK consensus, DKG transcripts, randomness augmented data
    + Keyless pepper service, for the BLS-based VUF
    + On-chain randomness: the DAS weighted PVSS and the Pinkas weighted VUF
    + Encrypted TXNs: batch threshold encryption and its "chunky" DKG (chunked ElGamal, KZG commitments, DeKART range proofs)
    + Smart contract precompiles: arithmetic, and BLS multisignature verification, aggregation and proof-of-possession verification
 - **BN254**
    + Groth16 ZKPs, for keyless accounts (also verified by the pepper service)
    + Smart contract precompile
 - **RSA2048 PKCS#1 v1.5**
    + Keyless accounts, for verifying the OIDC provider's JWT signature
    + Keyless pepper service, for verifying the JWT before computing a pepper
 - **SLH-DSA-SHA2-128s** (**plausibly PQ**)
    + Account signatures (the mobile wallet can create these accounts)
 - **ML-DSA-44** (**plausibly PQ**)
    + Account signatures
 - **AES-256-GCM**
    + Noise protocol, for encrypting P2P traffic and node telemetry authentication
 - **AES-128-GCM**
    + Encrypted TXNs, for encrypting the payload
 - **XSalsa20 + Poly1305**
    + Wallet: vault encryption, the browser extension's confidential asset key vault, and the mobile wallet's deep-link channel
 - **XChaCha20 + Poly1305**
    + Confidential assets, for backing up the decryption keys of keyless accounts that have an Ed25519 backup key
 - **TLS (via OpenSSL)**
    + Fetching OIDC providers' JWKs: validators (for JWK consensus) and the pepper service

### SDK support

These are the features from [above](#by-feature) whose cryptography the [TypeScript SDK](https://github.com/aptos-labs/aptos-ts-sdk) implements:

 - <span style="color:#859900; font-weight:700">Accounts</span>
    + **Account addresses:** SHA3-256 and, for keyless accounts, Poseidon-BN254
    + **Transaction signing messages and hashes:** SHA3-256
    + **Ed25519 accounts:** Ed25519, including MultiEd25519 accounts
    + **secp256k1 accounts:** ECDSA-over-secp256k1
    + **MultiKey accounts:** any combination of the supported keys (e.g., keyless and Ed25519)
    + **Keyless accounts:** Poseidon-BN254, Ed25519 ephemeral signatures and Groth16-over-BN254 proof verification
        + Not implemented: verifying the JWT's RSA signature (the SDK only hashes the JWK into the public inputs)
    + **Derivable account abstraction:** only the generic parts, i.e., SHA3-256 for deriving addresses and signing digests
        + Not implemented: the Ethereum, Solana and Sui signature verification, which happens on chain
    + **PQ accounts:** SLH-DSA-SHA2-128s only
        + Not implemented: ML-DSA-44
 - <span style="color:#859900; font-weight:700">Wallet</span>
    + **Key derivation:** BIP-39, SLIP-0010 (Ed25519 and SLH-DSA keys) and BIP-32 (secp256k1 keys)
 - <span style="color:#859900; font-weight:700">Consensus / validators</span>
    + **Encrypted TXNs:** client-side encryption only (BLS12-381, HKDF-SHA2-256, AES-128-GCM and Ed25519)
 - <span style="color:#859900; font-weight:700">Smart contracts</span>
    + **Confidential assets:** all of it, in the separate `@aptos-labs/confidential-asset` package (Bulletproofs are implemented in WASM)

Not supported:
 - **WebAuthn Passkey accounts:** the SDK only serializes WebAuthn signatures; it does not implement the challenge computation or the ECDSA-over-secp256r1 verification.
 - **Keyless pepper service:** the SDK fetches peppers but does not verify the VUF output.
 - Everything that only validators, full nodes or the wallet do: the wallet's vault and deep-link channel, consensus, on-chain randomness, state storage, precompiles, governance, P2P networking and node telemetry.

### Wallet support

These are the features from [above](#by-feature) that [Petra](https://petra.app) supports, mostly by calling into the TypeScript SDK:

 - <span style="color:#859900; font-weight:700">Accounts</span>
    + **Account addresses** and **transaction signing messages and hashes**
    + **Ed25519 accounts:** including Ledger-protected accounts and Keystone (air-gapped) accounts
    + **secp256k1 accounts:** imported private keys only (the wallet never derives secp256k1 keys from a mnemonic)
    + **Keyless accounts**
    + **PQ accounts:** SLH-DSA-SHA2-128s only, created by the mobile wallet (behind a feature flag)
        + Not implemented: ML-DSA-44
 - <span style="color:#859900; font-weight:700">Wallet</span>
    + **Key derivation:** BIP-39 and SLIP-0010
    + **Vault:** PBKDF2-HMAC-SHA2-256 (browser extension) or Argon2i (mobile), and XSalsa20 + Poly1305
    + **Deep-link channel with dapps:** mobile only
    + **MultiKey accounts:** Aptos Connect backup keys and send-to-email escrows
 - <span style="color:#859900; font-weight:700">Consensus / validators</span>
    + **Encrypted TXNs:** client-side encryption, via the SDK
 - <span style="color:#859900; font-weight:700">Smart contracts</span>
    + **Confidential assets:** via the SDK's confidential asset package, including on-chain decryption key backups (mobile) and a locally-encrypted decryption key vault (browser extension)

Not supported:
 - **WebAuthn Passkey accounts**
 - **Derivable account abstraction**
 - **Keyless pepper service:** the wallet fetches peppers but does not verify the VUF output.
 - Everything that only validators and full nodes do: consensus, on-chain randomness, state storage, precompiles, governance, P2P networking and node telemetry.

## Appendix: Rotating Petra accounts to 2-out-of-2 PQ accounts

We want to let [Petra](https://petra.app) users rotate an existing Ed25519 account to a **2-out-of-2 hybrid account**: a MultiKey account whose transactions need both an Ed25519 signature and an SLH-DSA-SHA2-128s signature[^aip-137].
Such an account stays secure as long as **either** scheme is unbroken.

**Our goal:** the user must _always_ be able to recover the rotated account, including its confidential asset decryption key (DK)[^cfas], from whatever they backed up: either their mnemonic or just their Ed25519 private key.

This appendix focuses on Ed25519 accounts whose private key Petra holds.
Other account types could be supported as follows:
 - **Plan for ECDSA-over-secp256k1 accounts:** Their private keys are **not** post-quantum-safe (a quantum adversary can recover them from the public key), so we cannot derive the SLH-DSA key from them.
   Instead, Petra would:
    1. Make it clear to the user that they must write down a **new** mnemonic, and that their old ECDSA private key will become useless.
    2. Derive an Ed25519 private key from this new mnemonic and rotate the account to a 2-out-of-2 Ed25519 and SLH-DSA account, as described below.
 - **Plan for Ed25519 hardware wallet accounts (Ledger, Keystone):** The Ed25519 private key never leaves the device, so the device itself must derive the SLH-DSA key and produce SLH-DSA signatures.
   So, we would upgrade the Aptos app on the hardware wallet (e.g., Ledger's) to do what this appendix describes.
 - **Plan for keyless accounts:** see [the next appendix](#appendix-keyless).

### Petra account types

Reading Petra's source code, these are the kinds of accounts it supports today:
 - **Ed25519, legacy encoding** (`local`): stores the 32-byte private key and, if it was created from or imported via a mnemonic, the mnemonic.
 - **Ed25519, `SingleKey` encoding** (`singlekey`): same secrets, but a different authentication key[^singlekey-auth-key] (and therefore a different address) for the same private key.
 - **secp256k1** (`secp256k1` or `singlekey`): only imported from AIP-80 private keys; never derived from a mnemonic.
 - **Keyless** (`keyless`), and keyless with an Ed25519 backup key, which is a 1-out-of-2 MultiKey (`multikey`).
 - **Hardware wallets**: Ledger (`ledger`) and Keystone (`keystone`, browser extension only).
 - **Watch-only** (`watch`): just an address, no secrets.

Both Ed25519 encodings are backed by the same 32-byte private key, so everything below applies to both.

A few other facts about Petra matter for recovery:
 1. Petra derives at most one Ed25519 account per mnemonic, at the SLIP-0010[^slip-0010] path `m/44'/637'/0'/0'/0'`.
 2. An old Petra storage migration **deleted** the mnemonic from every Ed25519 account, so some users have only their private key.
    This was deliberate: a mnemonic should live in the user's head (or on paper), not on disk, where it can leak.
 3. Users can export their Ed25519 private key, so even users who were created from a mnemonic may have backed up only the private key.
    **This (together with fact 2) is the key reason why we [derive the SLH-DSA private key from the Ed25519 private key](#derive-slh-dsa-from-ed25519), rather than from the mnemonic:** for many users, the Ed25519 private key is the only secret they still have.

### Derive the SLH-DSA key from the Ed25519 private key
{: #derive-slh-dsa-from-ed25519}

Let $\edsk \in \\{0,1\\}^{256}$ denote the 32-byte Ed25519 private key.
Recall that Ed25519 never uses $\edsk$ directly: it hashes it and derives the secret scalar $a$ from the hash[^ed25519].
A quantum adversary can recover $a$ from the public key $g^a$, but it **cannot** recover $\edsk$, since that would mean inverting SHA2-512.
In other words, $\edsk$ is a **post-quantum-safe secret**, even though Ed25519 itself is not PQ-secure.

Therefore, we can safely derive the account's SLH-DSA private key from $\edsk$, with proper domain separation, using HKDF-SHA512[^hkdf]:
 1. $\mathsf{salt} \gets$ `"aptos-slh-dsa-sha2-128s-v1"`
 1. $\mathsf{info} \gets$ `"SLH-DSA-SHA2-128s private key from Ed25519 private key"`
 1. $h \gets \hkdf(\edsk, \mathsf{salt}, \mathsf{info}, 48)$ (i.e., ask for exactly 48 bytes of output)
 1. $\mathsf{SK.seed} \gets h[0..16)$ (i.e., bytes $0, 1, \ldots, 15$ of $h$)
 1. $\mathsf{SK.prf} \gets h[16..32)$
 1. $\mathsf{PK.seed} \gets h[32..48)$
 1. Return the 48-byte SLH-DSA private key $(\mathsf{SK.seed}, \mathsf{SK.prf}, \mathsf{PK.seed})$.

Why HKDF-SHA512?
 1. It outputs exactly the 48 bytes we need, so nothing is discarded.
 1. Petra already derives another key from $\edsk$ via HKDF-SHA512: the symmetric key used to [encrypt the confidential asset DK](/confidential-assets#ind-cca-symmetric-encryption-scheme) of keyless accounts with an Ed25519 backup key.
    That derivation uses $\mathsf{salt} =$ `"aptos-ca-aead-v1"` and $\mathsf{info} =$ `"confidential assets DK encryption under Ed25519"`.
    Using HKDF here too, with a different $\mathsf{salt}$ and $\mathsf{info}$, keeps the two derived keys clearly independent.
 1. It is a standardized KDF with separate $\mathsf{salt}$ and $\mathsf{info}$ inputs, which makes it easier to specify and review.
 1. It is already available to Petra via the `@noble/hashes` dependency of the Aptos TypeScript SDK.

Why this, rather than deriving the SLH-DSA key from the mnemonic, as AIP-137 does[^aip-137]?
Because Petra stores $\edsk$ for every Ed25519 account, but not every such account still has a mnemonic in Petra ([see above](#petra-account-types)).
Worse, the user may have lost (or never had) the mnemonic too: they may have backed up only $\edsk$.
Deriving from $\edsk$ gives a single recovery path that always works: **mnemonic $\Rightarrow \edsk \Rightarrow$ SLH-DSA key**.
In contrast, deriving from the mnemonic when we have it and from $\edsk$ otherwise would force a recovering wallet to try several derivations to figure out which one the account used.

This does not weaken the hybrid account:
 - A quantum adversary breaking Ed25519 learns $a$, but not $\edsk$, and so learns nothing about the SLH-DSA key.
 - An adversary breaking SLH-DSA learns the SLH-DSA key, but, since $\hkdf$ is one-way, learns nothing about $\edsk$ and thus nothing about $a$.
 - An adversary who steals $\edsk$ gets both keys, but the same is true of a mnemonic from which both keys are derived.

Newly-created 2-out-of-2 accounts (i.e., not rotated ones) should also derive their SLH-DSA key from $\edsk$, rather than from the mnemonic via AIP-137.
This makes every 2-out-of-2 account recoverable from just its Ed25519 private key, regardless of how it was created.

Importantly, the 2-out-of-2 account should reuse the account's **existing** Ed25519 key, rather than a fresh one.
{: #keep-ed25519-keep-dk}

This matters for confidential assets: Petra derives an Ed25519 account's DK by deterministically signing a fixed, network-specific message with $\edsk$ (see [how Ed25519 accounts derive their DK](/confidential-assets#ed25519-dk-derivation)).
Since $\edsk$ remains in use after the rotation, the user can always re-derive the **same** DK.
No DK rotation, no on-chain DK backup and no re-encryption of the confidential balance are needed.

{: .note}
The DK is **not** post-quantum-secure, regardless of how it is derived: a quantum adversary can recover it directly from the account's public encryption key.
This is fine: confidential assets are not post-quantum-private anyway and will eventually be replaced by a post-quantum design (see [above](#confidential-transfers)).
The only goal here is that rotating to a 2-out-of-2 account does not lock users out of their confidential balances.

{: .warning}
Petra does not expose key rotation today.
However, its browser extension still contains an older rotation flow, unreachable from its UI, which rotates to a **fresh** Ed25519 key derived from a new mnemonic.
Reviving that flow as is would lose the DK of accounts with confidential assets enabled.

### The Ed25519 state machine
{: #ed25519-state-machine}

Every state below is **recoverable from $\edsk$**, and thus also from the mnemonic, if the user has one (via SLIP-0010).
Once confidential assets are enabled, the DK is recoverable too, by signing the DK derivation message with $\edsk$.
States and transitions that Petra already implements are drawn with solid lines; the ones it does not yet implement are drawn with **dashed** lines.

```mermaid
graph TB;
    classDef noConf fill:#d4edda,stroke:#28a745;
    classDef withConf fill:#e6ccb3,stroke:#8b4513;
    classDef notImpl stroke-dasharray:6 4;

    A["<u>1-out-of-1</u>: Ed25519<br/>(_no_ confidentiality)"]:::noConf
    B["<u>1-out-of-1</u>: Ed25519<br/>(confidential **with** DK from Ed25519 signature)"]:::withConf
    C["<u>2-out-of-2</u>: Ed25519 **and** SLH-DSA derived from Ed25519 SK<br/>(_no_ confidentiality)"]:::noConf
    D["<u>2-out-of-2</u>: Ed25519 **and** SLH-DSA derived from Ed25519 SK<br/>(confidential **with** DK from Ed25519 signature)"]:::withConf

    A-- enable confidentiality (<code>register_ek</code>) -->B
    A-- rotate to 2-out-of-2 -->C
    B-- rotate to 2-out-of-2<br/>(DK unchanged) -->D
    C-- enable confidentiality<br/>(sign with Ed25519 half) -->D
    class C,D notImpl
    linkStyle 0 stroke:#FF9800,stroke-width:2px
    linkStyle 3 stroke:#FF9800,stroke-width:2px,stroke-dasharray:6 4
    linkStyle 1,2 stroke:#9C27B0,stroke-width:2px,stroke-dasharray:6 4
```

To recover any of the states above, given $\edsk$ (or a mnemonic, from which Petra derives $\edsk$):
 1. Derive the Ed25519 key pair and, [as above](#derive-slh-dsa-from-ed25519), the SLH-DSA key pair.
 2. Find the account's address: look up accounts whose key is either the Ed25519 public key on its own (1-out-of-1 states) or the 2-out-of-2 MultiKey of both public keys (2-out-of-2 states).
 3. If the account has confidential assets enabled, re-derive the DK by signing the [DK derivation message](/confidential-assets#ed25519-dk-derivation) with $\edsk$.

### What Petra's current code must change

 1. **Account discovery must accept 2-out-of-2 accounts.** Step 2 of the recovery procedure above must find the account from its 2-out-of-2 MultiKey.
    Petra's import code already looks up accounts by public key, but it currently errors out on any MultiKey account that requires more than one signature.
 1. **The rotation can be done via `rotate_authentication_key_from_public_key`.** Petra can rotate the account to its 2-out-of-2 MultiKey by calling the [`0x1::account::rotate_authentication_key_from_public_key`](https://github.com/aptos-labs/aptos-core/blob/5c5e032488924df64e441612df7560dad77b129f/aptos-move/framework/aptos-framework/sources/account/account.move#L483-L511) entry function with the MultiKey scheme (`rotateAuthKeyUnverified` in the TypeScript SDK).
    This specific call is necessary because it emits a [`KeyRotationToPublicKey`](https://github.com/aptos-labs/aptos-core/blob/5c5e032488924df64e441612df7560dad77b129f/aptos-move/framework/aptos-framework/sources/account/account.move#L502-L510) event with the new MultiKey public key, which the indexer picks up and which Petra relies on to discover the account from its public keys during recovery.
 1. **DK derivation must sign with the Ed25519 key directly.** The DK is derived from an Ed25519 signature under $\edsk$, but Petra obtains that signature by asking the account's signer to sign the DK derivation message, and then parses the result as an Ed25519 signature.
    For a 2-out-of-2 account, the account's signer returns a MultiKey signature instead, which the TypeScript SDK refuses to parse as a (64-byte) Ed25519 signature, so DK derivation would throw.
    Petra must instead sign the DK derivation message with the account's Ed25519 key directly.



## Appendix: Making Petra keyless accounts PQ
{: #appendix-keyless}

A keyless account in Petra may have two factors: its keyless factor and, optionally, an Ed25519 backup key.
Both must become PQ-secure.

### Post-quantum keyless factor
{: #keyless-keyless-factor}

First, wait for OIDC providers to adopt PQ signatures for their JWTs.
Then, either:
 1. **Remove the keyless ZKP**, posting the JWT on chain instead.
    This makes keyless PQ-secure without any rotation, but sacrifices privacy: anyone could link an account to its OIDC identity (except for providers like Apple, whose JWTs only contain a **pairwise pseudonymous identifier (PPID)** that differs across apps).
 2. **Switch to a PQ zkSNARK and a PQ pepper service.**
    This preserves privacy, but a PQ pepper service would compute new peppers, and thus new keyless public keys (and new pepper-derived DKs).
    So, accounts would have to rotate to their new keyless public key (or, for 1-out-of-2 keyless accounts with a backup key, replace both factors, as explained [next](#keyless-backup-factor)).

### Post-quantum backup factor
{: #keyless-backup-factor}

A 1-out-of-2 keyless account with an Ed25519 backup key is only PQ-secure if **both** of its factors are: a quantum adversary who breaks either factor can sign on its own.
So, there is no point in replacing only one of the two factors:
 - Replacing the Ed25519 backup key with an SLH-DSA one, while the keyless factor is still PQ-vulnerable, leaves the account PQ-vulnerable.
 - Similarly, rotating to a PQ keyless public key, while keeping the Ed25519 backup key, leaves the account PQ-vulnerable.

Instead, both factors should be replaced in **a single rotation**, once PQ keyless is available: from a 1-out-of-2 account with today's keyless public key and an Ed25519 backup key, to a 1-out-of-2 account with the new PQ keyless public key and an SLH-DSA backup key.
The SLH-DSA backup key is derived from the Ed25519 backup key, [as described in the previous appendix](#derive-slh-dsa-from-ed25519), so the user keeps the same backup mnemonic.

### The keyless state machine
{: #keyless-state-machine}

The diagram below extends the [keyless state machine for confidential assets](/confidential-assets#supporting-keyless-confidential-accounts) with the rotation to PQ keyless.
The top half depicts today's keyless accounts and the bottom half depicts PQ keyless accounts.
(For readability, we omit the rotations of the backup key from one key to another of the same kind.)

```mermaid
graph TB;
    classDef noConf fill:#d4edda,stroke:#28a745;
    classDef withConfNoDK fill:#fff3cd,stroke:#ffc107;
    classDef withConfDK fill:#e6ccb3,stroke:#8b4513;

    subgraph old["Today's keyless (PQ-vulnerable)"]
        A["<u>1-factor</u>: OIDC<br/>(_no_ confidentiality)"]:::noConf
        B["<u>2-factor</u>: OIDC or Ed25519<br/>(_no_ confidentiality)"]:::noConf
        C["<u>1-factor</u>: OIDC<br/>(confidential **with** _pepper_ DK)"]:::withConfNoDK
        D["<u>2-factor</u>: OIDC or Ed25519<br/>(confidential **with** _pepper_ DK encrypted on-chain)"]:::withConfDK
    end
    subgraph pq["PQ keyless"]
        A2["<u>1-factor</u>: PQ OIDC<br/>(_no_ confidentiality)"]:::noConf
        B2["<u>2-factor</u>: PQ OIDC or SLH-DSA<br/>(_no_ confidentiality)"]:::noConf
        C2["<u>1-factor</u>: PQ OIDC<br/>(confidential **with** _new pepper_ DK)"]:::withConfNoDK
        D2["<u>2-factor</u>: PQ OIDC or SLH-DSA<br/>(confidential **with** _new pepper_ DK encrypted on-chain)"]:::withConfDK
    end
    A-- install Ed25519 backup key -->B
    A-- enable confidentiality -->C
    B-- enable confidentiality<br/>(via OIDC factor **and** Ed25519 SK) -->D
    B-- enable confidentiality<br/>(via Ed25519 factor) is **forbidden** -->B
    C-- install Ed25519 backup key and encrypt DK -->D
    A2-- install SLH-DSA backup key -->B2
    A2-- enable confidentiality -->C2
    B2-- enable confidentiality<br/>(via PQ OIDC factor **and** backup's Ed25519 SK) -->D2
    B2-- enable confidentiality<br/>(via SLH-DSA factor) is **forbidden** -->B2
    C2-- install SLH-DSA backup key and encrypt DK -->D2
    A-- rotate to PQ keyless PK -->A2
    B-- rotate to PQ keyless PK **and** SLH-DSA backup key -->B2
    C-- rotate to PQ keyless PK **and** rotate DK -->C2
    D-- rotate to PQ keyless PK **and** SLH-DSA backup key, **and** rotate DK -->D2
    linkStyle 0,4,5,9 stroke:#2196F3,stroke-width:2px
    linkStyle 1,2,3,6,7,8 stroke:#FF9800,stroke-width:2px
    linkStyle 10,11,12,13 stroke:#009688,stroke-width:2px
```

A few observations:
 1. **The rotation changes the DK.** The PQ pepper service computes a new pepper and thus a new pepper-derived DK, so confidential balances must be rotated to the new DK.
    For 2-factor accounts, the new DK must also be encrypted on-chain, just like the old one.
    Note that, although SLH-DSA keys cannot encrypt, this was never needed: the DK is encrypted with a symmetric key derived via HKDF from the backup's Ed25519 private key $\edsk$ (see [here](/confidential-assets#ind-cca-symmetric-encryption-scheme)), which the user still derives from their backup mnemonic.
 1. **The old DK must not be lost**, or the account's old confidential transaction history becomes unreadable.
    For 2-factor accounts, the old DK can be decrypted from its on-chain encryption under the backup key, so storing the new DK must not overwrite the old one.
    Fortunately, the account's `EncryptedDK` resource, which holds this encryption, is a versioned enum, so a new variant could store the encryptions of both the old and the new DK.
    For 1-factor accounts, the old DK can only be re-derived from the old pepper, so the old pepper service must remain available (or the old DK must be backed up elsewhere).
 1. **Enabling confidentiality via the backup factor alone remains forbidden**, since the DK is still derived from the pepper.
 1. **New framework entry functions are needed.** `upsert_ed25519_backup_key_on_keyless_account`, `upsert_ed25519_backup_key_and_encrypt_dk` and `register_ek_and_encrypt_dk` only work with Ed25519 backup keys, so SLH-DSA counterparts must be added.

[^quantum]: [Quantum computing](/quantum), Alin Tomescu, April 3rd, 2026
[^cfas]: [Confidential assets on Aptos](/confidential-assets), Alin Tomescu, August 8th, 2025
[^ml-dsa-bench]: [ML-DSA signature verification benchmarks](https://github.com/conor-deegan/benching-pq?tab=readme-ov-file#ml-dsa-variants), Conor Deegan, 2025
[^bls]: [Scalable BLS Threshold Signatures](/threshold-bls#preliminaries), Alin Tomescu, March 12th, 2020
[^ed25519]: [Schnorr Signatures: EdDSA and Ed25519](/schnorr#eddsa-and-ed25519-formulation), Alin Tomescu, May 31st, 2024
[^keyless]: [Keyless Blockchain Accounts on Aptos](/keyless), Alin Tomescu, June 13th, 2024
[^ecdsa]: [ECDSA Signatures](/ecdsa), Alin Tomescu, June 1st, 2024
[^pq-zksnark-owf]: [Post-quantum zkSNARK + OWF signature idea](https://x.com/alinush/status/1921915943795503301), Alin Tomescu, May 12th, 2025
[^aptos-randomness]: [Roll with Move: Instant Randomness on Aptos](https://aptoslabs.medium.com/roll-with-move-secure-instant-randomness-on-aptos-c0e219df3fb1), Aptos Labs, June 26th, 2024
[^bip-39]: [BIP-39: Mnemonic code for generating deterministic keys](https://en.bitcoin.it/wiki/BIP_0039), Marek Palatinus, Pavol Rusnak, Aaron Voisine, and Sean Bowe, 2013
[^bip-32]: [BIP-32: Hierarchical Deterministic Wallets](https://en.bitcoin.it/wiki/BIP_0032), Pieter Wuille, February 11th, 2012
[^hkdf]: [RFC 5869: HMAC-based Extract-and-Expand Key Derivation Function (HKDF)](https://www.rfc-editor.org/rfc/rfc5869), Hugo Krawczyk and Pasi Eronen, May 2010
[^slip-0010]: [SLIP-0010: Universal private key derivation from master private key](https://github.com/satoshilabs/slips/blob/master/slip-0010.md), Jochen Hoenicke and Pavol Rusnak, 2016
[^ajtai-merkle]: [Merkle-hashing with the Ajtai hash function](https://x.com/0xAlbertG/status/1924750783033053623), 0xAlbertG, May 20th, 2025
[^discussion-thread]: [Discussion thread for this post](https://x.com/alinush/status/1927441785204146622), Alin Tomescu, May 28th, 2025
[^pq-sigs]: [Post-quantum signature schemes](/post-quantum-signatures), Alin Tomescu, December 8th, 2025
[^singlekey-auth-key]: An account's authentication key is $\mathsf{SHA3\text{-}256}(\mathsf{pkBytes} \concat \mathsf{scheme})$ (see [`fromSchemeAndBytes`](https://github.com/aptos-labs/aptos-ts-sdk/blob/bf7f84de8a9cb5869b732f1529386f29f035f239/packages/ts-sdk/src/core/authenticationKey.ts#L120-L128)), and a new account's address is its initial authentication key.
    For legacy Ed25519 accounts, $\mathsf{scheme} = \texttt{0x00}$ and $\mathsf{pkBytes}$ is the raw 32-byte public key.
    AIP-55 ([generalized authenticators](https://github.com/aptos-foundation/AIPs/pull/263)) later introduced the `SingleKey` scheme, $\mathsf{scheme} = \texttt{0x02}$, so that one account format could support many signature schemes (e.g., secp256k1, keyless).
    Here, $\mathsf{pkBytes}$ is the BCS serialization of an `AnyPublicKey` enum, which prefixes the public key with its variant tag (`0x00` for Ed25519) and its length (`0x20`).
    So, the same Ed25519 public key hashes differently under the two schemes, yielding two different authentication keys.

[^aip-137]: [AIP-137: Post-quantum Aptos accounts via SLH-DSA-SHA2-128s signatures](https://github.com/aptos-foundation/AIPs/blob/main/aips/aip-137-post-quantum-aptos-accounts-via-slh-dsa-sha2-128s.md), Alin Tomescu, December 9th, 2025
[^tweet-fs]: [Fiat, Shamir and Shor walk into a bar... 🍺](https://x.com/alinush/status/2037324705850372511), Alin Tomescu, March 26th, 2026
[^vitalik-stark]: [How to hard-fork to save most users’ funds in a quantum emergency](https://ethresear.ch/t/how-to-hard-fork-to-save-most-users-funds-in-a-quantum-emergency/18901), Vitalik Buterin, March 9th, 2024
[^project-eleven-eddsa]: [Post-Quantum Readiness for EdDSA Chains and a Possible Solution for Some ECDSA Wallets: Part 1](https://blog.projecteleven.com/posts/post-quantum-readiness-for-eddsa-chains-and-a-possible-solution-for-some-ecdsa-wallets---part-1), Conor Deegan, August 12th, 2025

## References

For cited works, see below 👇👇

{% include refs.md %}

