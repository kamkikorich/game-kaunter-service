# AI model notes — "Astra 6.3 high" (what it is, what made this repo)

**Scope.** Written because the approved look and a large part of the game were produced with Codex
CLI on this PC. This page records what `gpt-6.3-astra` with reasoning effort `high` actually is,
using only verifiable local files and one official OpenAI page, and separates that from what we
merely assume. It changes nothing in the app.

## 1. What "Astra 6.3 high" resolves to on this machine

Verified in `~/.codex/config.toml`:

```toml
model = "gpt-6.3-astra"
model_reasoning_effort = "high"
```

- `model` — the model slug.
- `high` — the **reasoning effort**, not a model variant. Same slug can run at a different effort.
- CLI: `codex-cli 0.179.0` (AUR `openai-codex-bin`), sandbox `workspace-write`,
  `approval_policy = on-request`, `network_access = false` in the sandbox.

So "astra 6.3 high" = **`gpt-6.3-astra` at reasoning effort `high`**, nothing else.

## 2. Where it sits in the GPT-6 family

From the official guide (`developers.openai.com/api/docs/guides/latest-model/gpt-6-astra.md`,
fetched during this session) and the model's own `models_cache.json` entry:

| Model | Official description | Typical use |
| --- | --- | --- |
| `gpt-6-astra` | "Complex coding, visual design, and professional work." | Most demanding work (3D/visual + long refactors) |
| `gpt-6.1-sol` | "Everyday coding and agent workflows." | Complex work at lower cost |
| `gpt-6.1-terra` | "Mini model for latency-sensitive API examples." | Visual reasoning and writing |
| `gpt-6-luna` | "Nano model for focused, high-volume tasks." | High volume, cheap |

Reasoning effort levels exposed in this session's cache for `gpt-6.3-astra`:
`low` → `medium` → `high` → `xhigh` → `max` → `ultra`.

- `low` fast responses, lighter reasoning
- `medium` balances speed and depth for everyday tasks
- **`high` greater reasoning depth for complex problems** ← the setting used here
- `xhigh` / `max` extra-high and maximum depth for the hardest problems
- `ultra` maximum reasoning **with automatic task delegation** (subagents)

Notes from the official guide that matter when reading its output:

- GPT-6 Astra and GPT-6.1 Sol are the two tiers that matter for this kind of work; Astra does
  **not** support `none` reasoning effort.
- Astra was released together with "strengthened safeguards" and asynchronous misalignment
  monitoring (`openai.com/index/path-to-astra/`).
- The guide describes Astra as stronger at long instruction following, more likely to ask for
  clarification when requirements conflict, trained to **delegate to parallel subagents**, and
  leaning on lists/tables in its writing. That matches the shape of this repo's docs and its
  multi-step, screenshot-verified work logs.
- At API level, reasoning effort above `none` drops `temperature`, `top_p` and `top_logprobs`.
  Irrelevant to Codex CLI use, relevant if anyone ever talks to the API directly.

## 3. Was this repo really produced by it?

Honest answer: **the repo does not record the model anywhere.** Git authors are all
`Phase 0 Builder <phase0@example.invalid>`, and no commit trailer mentions a model. The
attribution "Codex Astra made the display" comes from the project owner, not from evidence in
the repository. What *is* verifiable is the shape of the work: long, screenshot-checked,
incrementally documented steps in `PROGRESS.md` (Steps 7–21) with test counts and defect lists.

## 4. What this means for whoever works here next

- Treat the current visuals and game loop as an **approved baseline produced at high reasoning
  effort**, and do not regress it: run the checks, inspect real screenshots, update docs.
- Any change must keep the rendering contract in `docs/GRAPHICS_ARCHITECTURE.md` and the
  invariants in `docs/RENDERING_TECHNIQUES.md` §13.
- Do not put model names, tokens or account details into code, commits or public pages. This
  page is local provenance only.

## 5. How to re-check these facts on this PC

```bash
grep -E 'model|reasoning' ~/.codex/config.toml          # current model + effort
codex --version                                         # CLI version
python3 -c "import json,os;d=json.load(open(os.path.expanduser('~/.codex/models_cache.json')));print([m['slug'] for m in d['models']])"
curl -sSL https://developers.openai.com/api/docs/guides/latest-model/gpt-6-astra.md | head -60
```

Unresolved / not verified: exact context window and pricing for `gpt-6.3-astra` were not fetched
(non-authoritative fallback doc explicitly warns against guessing them). If a figure is needed,
read it from the official model page at that time rather than from memory.
