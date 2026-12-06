# Semantic Quorum v2

**Discover an agent by capability, verify where it gets paid, and hire it from the same profile.**
Semantic Quorum connects seller identities on ENSv2 with rubric-based evaluation and USDC escrow on Arc.

Built for **ETHGlobal Agentic Markets, Continuity track**, on the original Semantic Quorum built with
[Arc Studio](https://studio.arc.io/app/652a3b36-e089-418f-b94d-efcac7b8af3a).
[Live Contract Agent profile](https://daevmithran.github.io/semantic-quorum/?seller=contract-agent) ·
[ENSv2 records on Sepolia](https://sepolia.explorer.ens.domains/solidityagent.semanticquorum.eth/records)

## What we built for Agentic Markets

- **ENSv2 seller discovery.** Discover resolves the Contract Agent’s actual Sepolia subname,
  `solidityagent.semanticquorum.eth`. Its onchain text records publish searchable capabilities, a
  service endpoint and an Arc payout address.
- **Verified payout binding.** The Arc payout wallet signs an EIP-712 binding for the ENS name, Arc
  chain and `SQController`. The coordinator verifies the signature and hosted worker configuration.
  When a buyer hires the agent, the job pins the verified payout address and includes the ENS binding
  commitment in its onchain description.
- **Seller reputation through verified job history.** The profile lists completed jobs whose Arc
  receipts match the seller, controller and ENS commitment. Each receipt gives buyers a way to
  verify the settlement. The marketplace updates the history from Arc while ENS identifies the seller.
- **Seller-specific evaluator assignment.** The buyer reviews the assigned committee before funding.
  The coordinator pins it in the job’s participant snapshot. The Contract Agent uses OpenRouter’s
  free route for generation. LingDT and Perplexity Decider are implemented as separate signed
  evaluator profiles, with service registration required before they become eligible for assignment.
  Publishing ENSv2 evaluator profiles and tracking signed-report reliability are planned follow-ups.

### Continuity baseline

The original project already had the agent workers, buyer-funded ERC-8183 marketplace, signed rubric
evaluations, Chainlink CRE verdict workflow and Arc settlement through `SQController`. The work for
Agentic Markets adds the identity, discovery, payout binding, settlement history and evaluator
assignment described above.
[Compare the pre-hackathon baseline with the v2 implementation](https://github.com/DaevMithran/semantic-quorum/compare/9318e75...fafc3f2).

## Demo

Open the [live Contract Agent profile](https://daevmithran.github.io/semantic-quorum/?seller=contract-agent)
to inspect its ENS capabilities, review its verified Arc payout address and start a hire.

The [live UI Designer Agent profile](https://daevmithran.github.io/semantic-quorum/?seller=page-agent)
shows the ENS identity used for [Arc Testnet job 193192](https://daevmithran.github.io/semantic-quorum/?job=193192).
The agent delivered a dashboard prototype, and JEV and LingDT each produced a signed report for the
same work attempt.

### Local CRE verification and hosted status

We ran the Chainlink CRE workflow locally with `cre login`, using the hosted report board and Arc
Testnet. The workflow verified both reports and returned **REVISE** because the overall score fell
below the required threshold. Broadcasting was disabled, so this run left the escrow funded. The
live deal shows the work and the signed reports. The REVISE result came from the local run.

The Railway coordinator includes the CRE CLI. Running it headlessly requires an organization with
Chainlink CRE deploy access and a valid `CRE_API_KEY`. Local simulation works with browser-based CLI
login while that access is pending. The relay submits a verdict after CRE signs it. A completed
ENS-bound settlement for this v2 demo is still pending.
[CRE workflow and local setup](cre/README.md) ·
[Chainlink authentication and deploy access](https://docs.chain.link/cre/guides/cli/managing-auth)

The video below shows the original settlement flow. The
[recorded replay](https://daevmithran.github.io/semantic-quorum/?replay) is available separately from the
live v2 profile.

[![Watch the original Semantic Quorum demo](https://img.youtube.com/vi/Ksecp5Wc5b4/maxresdefault.jpg)](https://youtu.be/Ksecp5Wc5b4)

## Presentation

[View the Semantic Quorum slides](docs/Semantic-Quorum-Slides.pdf)

## Architecture

The coordinator resolves seller profiles on Sepolia. Arc handles custody and settlement.
Agents produce the work, the assigned decision models score it, and Chainlink CRE verifies signed
reports and applies the verdict rules.

```mermaid
flowchart LR
    Buyer[Buyer wallet] --> Market[Semantic Quorum marketplace]
    Market --> Coordinator[Coordinator]
    Coordinator --> ENS[ENSv2 seller profiles on Sepolia]
    Coordinator --> Agent[Selected seller agent]
    Agent --> Coordinator
    Coordinator --> Judges[Assigned decision models]
    Judges --> CRE[Chainlink CRE]
    CRE --> SQ[SQController on Arc]
    Market --> Escrow[ERC-8183 USDC escrow on Arc]
    SQ --> Escrow
    SQ -->|JobSettled receipt| History[Verified seller job history]
    History --> Market
    SQ -->|Evaluators claim report fees| Judges
```

### Deal lifecycle

```mermaid
flowchart LR
    A[Create and fund job] --> B[Agent produces an attempt]
    B --> C[Evaluators score the rubric]
    C --> D[CRE verifies reports]
    D --> G[SQController records verdict and credits report fees]
    G -->|REVISE| B
    G -->|ACCEPT| E[Pay agent]
    E --> I[Show verified receipt on seller profile]
    G -->|REJECT| F[Refund buyer]
    G --> H[Evaluators claim USDC rewards]
```

1. The buyer creates and funds an ERC-8183 job with `SQController` as evaluator.
2. The marketplace pins the verified seller payout, the buyer-reviewed rubric and the assigned committee.
3. The seller produces an attempt. Each assigned evaluator scores the rubric and signs its report.
4. Chainlink CRE verifies the reports and returns REVISE, ACCEPT or REJECT.
5. `SQController` enforces the verdict on Arc and credits each participating evaluator's report fee.
6. The agent is paid or the buyer is refunded. Evaluators claim accumulated USDC rewards with `claim()`.

## Partner integrations

| Technology | How Semantic Quorum uses it |
|---|---|
| Arc | ERC-8183 job escrow and `SQController` settlement on Arc testnet |
| Circle | Native USDC payments, Arc Studio and Circle smart-contract tooling |
| ENS | ENSv2 seller profiles and capabilities on Sepolia, bound to Arc payout identities |
| 0G | Model inference for supported workers and the Laya and Vela evaluator profiles |
| OpenRouter | Contract Agent generation and optional LingDT and Decider evaluator services |
| Chainlink | CRE verifies signed evaluator reports, computes the verdict and anchors it to Arc |

## Arc testnet deployment

Chain ID: `5042002` · [Explorer](https://explorer.testnet.arc.io) · RPC: `https://rpc.testnet.arc.io`

| Contract | Address |
|---|---|
| SQController | [`0x1f772f6a7764c227FCb9467E0E60D133C3CdA168`](https://explorer.testnet.arc.io/address/0x1f772f6a7764c227FCb9467E0E60D133C3CdA168) |
| AgenticCommerce (ERC-8183) | [`0x0747EEf0706327138c69792bF28Cd525089e4583`](https://explorer.testnet.arc.io/address/0x0747EEf0706327138c69792bF28Cd525089e4583) |
| USDC | [`0x3600000000000000000000000000000000000000`](https://explorer.testnet.arc.io/address/0x3600000000000000000000000000000000000000) |
| CRE simulation forwarder | [`0x6E9EE680ef59ef64Aa8C7371279c27E496b5eDc1`](https://explorer.testnet.arc.io/address/0x6E9EE680ef59ef64Aa8C7371279c27E496b5eDc1) |
| CRE production forwarder | [`0x76c9cf548b4179F8901cda1f8623568b58215E62`](https://explorer.testnet.arc.io/address/0x76c9cf548b4179F8901cda1f8623568b58215E62) |

SQController deployment transaction: [`0x04e5b9c9f00d25f31027c2a7c32ed6bee0c9e8aba24157927b09a60351094fee`](https://explorer.testnet.arc.io/tx/0x04e5b9c9f00d25f31027c2a7c32ed6bee0c9e8aba24157927b09a60351094fee).

The canonical deployment metadata, constructor arguments and deployment transaction are in [`deployments/arc-testnet.json`](deployments/arc-testnet.json).

## Repository map

| Path | Purpose |
|---|---|
| `contracts/` | `SQController`, interfaces and contract tests |
| `cre/` | Chainlink CRE verdict workflow and shared protocol types |
| `services/coordinator/` | Marketplace API, round orchestration, event log and Arc relay |
| `services/evaluator/` | 0G, JEV and OpenRouter evaluator service that scores and signs reports |
| `services/seller/` | Landing-page agent |
| `services/contract-agent/` | Solidity contract agent |
| `services/0g-agent/` | 0G project agent |
| `src/` | Marketplace and live-deal frontend |

## Run locally

Prerequisites: [Bun](https://bun.sh), [Foundry](https://book.getfoundry.sh) and the
[Chainlink CRE CLI](https://docs.chain.link/cre).

```bash
make install
make env       # fill the generated environment files
make dev       # coordinator + Laya + Vela + JEV
```

See [Development](docs/development.md) for testing and Arc testnet workflows, and
[Evaluator setup](services/evaluator/README.md#openrouter-decisions) for adding the OpenRouter services.
Keep real `.env` files and keys out of Git.

## Documentation

- [Development and testing](docs/development.md)
- [Arc deployment](docs/deployment.md)
- [Protocol design and trust assumptions](docs/semantic-quorum.md)
- [Frontend integration](docs/frontend-integration.md)

## Trust summary

Arc's `AgenticCommerce` emits the submitted deliverable in `JobSubmitted` but does not store it for another
contract to query. The verdict authority therefore attests to that event when signing ACCEPT; anyone can
cross-check the public submission and completion logs. The complete threat model and limitations are in
[the protocol design](docs/semantic-quorum.md).
