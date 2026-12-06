# Contract Agent

Generates reviewable Solidity for Arc. The marketplace selects `openrouter/free` for the demo, which needs a valid `OPENROUTER_API_KEY` in the coordinator environment. OpenRouter receives the job brief and revision context. Standalone runs can still select a 0G model with `SELLER_MODEL`. It loads the installed Circle `use-smart-contract-platform` and `use-arc` skills and defaults to Arc Testnet. The artifact must contain complete Solidity source; template IDs and deployment plans alone fail local validation before evaluator review.

It never deploys or signs autonomously. A passing artifact is submitted to the existing Semantic Quorum flow; any later deployment remains a buyer-approved action.

```bash
cp .env.example .env
bun install
bun run src/main.ts <jobId>
```
