# Free Model Survey for Dollar Flu

**Date:** 2026-12-21
**Question:** With only FREE-tier models available, which model should do Dollar Flu's design/UI concept work, and which should write prose?
**Method:** The two live catalogs were enumerated first (the workspace provider and FreeLLMAPI), then each shortlisted model was checked against primary sources: official docs, model cards, Hugging Face pages, API pricing pages and vendor posts. Nothing below is inferred from a model name alone; where no public documentation exists it says **undocumented**. No project code was changed; this report is the only file created.

## What "free" means in this setup

- **Workspace (OpenCode managed provider `conn_01M66T49NYCQ5EWR6YPXGXPG6S`):** 147 models are listed, 10 of which end in `-free`: `subq-savant-1.4-free`, `deepseek-v4.1-flash-free`, `mimo-v2.6-flash-free`, `nemotron-3.5-lightning-free`, `nemotron-3.5-super-vl-free`, `hy4-flash-free`, `muse-ember-1.1-free`, `flint-v1.1-free`, `iceman-free`, `jev-1.13-free`. Source: `tools.opencode_console.list_models` for that provider.
- **FreeLLMAPI:** a free aggregator exposing 268 models across 33 platforms, plus an `auto` router with a 104,857-token context. Source: `tools.freellmapi.list_models` and `provider_list`. The catalog carries no price field; these are the models the free service offers.
- **Observed limit:** free access is quota-limited. During this survey `llm()` calls to `deepseek-v4.1-flash-free`, `mimo-v2.6-flash-free` and `hy4-flash-free` all returned `Free usage limit reached. Connect a provider or subscribe to OpenCode Go...`. So the real constraint is not only "which model is free" but "which free model is worth spending the shared quota on". No behavioural tests could be run for that reason.

## Summary table - workspace free-tier models

| Model                       | Context                             | Size / params                                 | Stated strengths                                                                                                       | Tier                                                   | Source                                                                                                                                                        |
| --------------------------- | ----------------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SubQ Savant 1.4 Free        | 4M tokens (4,194,304)               | Undisclosed                                   | Reasoning before answering, agentic coding, long-horizon tasks, reasoning over hundreds of documents, image input      | Free variant in workspace; paid API                    | [docs.subq.ai](https://docs.subq.ai/markdown/using-the-api/generate-text.md), [subq.ai](https://subq.ai/subq-savant)                                          |
| DeepSeek V4.1 Flash Free    | 1M; max output 384K                 | 552B MoE; 8B active input / 16B active output | Multimodal, high throughput, benchmarks ahead of flagship incl. V4-Pro (vendor), KV-cache compression                  | Free variant; paid API                                 | [DeepSeek release notes](https://api-docs.deepseek.com/news/news260910), [pricing](https://api-docs.deepseek.com/quick_start/pricing)                         |
| MiMo V2.6 Flash Free        | 1M; max output 128K                 | Undocumented                                  | Full-modality (omni) understanding, deep thinking, tool call, web search, structured output; 100 RPM / 10M TPM         | Limited-time free trial                                | [mimo.mi.com](https://mimo.mi.com/models/en-US/mimo-v2.6-flash)                                                                                               |
| Nemotron 3.5 Lightning Free | 1M (NGC); 262K claimed by llm-stats | 30B-A3B                                       | Efficient MoE, agentic/tool use                                                                                        | Free variant                                           | [NGC](https://catalog.ngc.nvidia.com/orgs/nim/nvidia/models/nemotron-3.5-lightning), [llm-stats](https://llm-stats.com/models/nemotron-3.5-lightning-30b-a3b) |
| Nemotron 3.5 Super VL Free  | 800K (FreeLLMAPI catalog)           | 124B                                          | Image-text-to-text (vision), tool calling                                                                              | Free variant                                           | [Hugging Face](https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Super-VL-120B-A12B-BF16)                                                                     |
| Hy4 Flash Free              | 1M                                  | 224B total (incl. 64B Engram), 12B active     | Multimodal, 150+ tok/s, office workflows (slides, documents, spreadsheets), work-oriented                              | Free variant; free on WorkBuddy until Nov 30 + 50% off | [Tencent](https://www.tencent.com/tencent-launches-hy4-flash-to-power-high-speed-cost-efficient-ai-deployment-for-everyday-workflows/)                        |
| Muse Ember 1.1 Free         | 1M                                  | Undocumented ("smallest multimodal")          | High-volume agentic workflows, coding subtasks, tool calls, document summarization/extraction, low latency, multimodal | Free variant; paid API ($0.07 in / $0.35 out per Mtok) | [dev.meta.ai](https://dev.meta.ai/models/muse-ember)                                                                                                          |
| Flint v1.1 Free             | 32,768                              | 40B (39.8B safetensors), Apache-2.0           | Text generation only documented                                                                                        | Free variant                                           | [Hugging Face](https://huggingface.co/RecursiveSI/flint-v1.1)                                                                                                 |
| Iceman Free                 | 256K; max output 128K               | Undisclosed stealth model                     | Reasoning, native tool calling                                                                                         | Free with OpenCode Go, limited time                    | [freeaiapi.org](https://freeaiapi.org/models/iceman)                                                                                                          |
| Jev 1.13 Free               | Undocumented                        | Undocumented                                  | Structured extraction/classification over enumerated options; **not trained to generate text**                         | Free variant                                           | [docs.typesafe.ai](https://docs.typesafe.ai/model-jaggedness/jev-1.13)                                                                                        |

## Summary table - selected FreeLLMAPI models

Context values below are from the FreeLLMAPI catalog itself (`tools.freellmapi.list_models`); strengths are only filled where a public source was checked.

| Model                 | Context                           | Size / params            | Stated strengths                                      | Tier                | Source                                                                                             |
| --------------------- | --------------------------------- | ------------------------ | ----------------------------------------------------- | ------------------- | -------------------------------------------------------------------------------------------------- |
| Gemini 3.8 Flash      | 838,860                           | Undocumented             | Multimodal Gemini family (card exists)                | Free via FreeLLMAPI | catalog; [model card](https://deepmind.google/models/model-cards/gemini-3-8-flash/)                |
| GPT-6 Luna            | 840,000                           | Undocumented             | Undocumented                                          | Free via FreeLLMAPI | catalog; [OpenAI docs](https://developers.openai.com/api/docs/models/gpt-6-luna)                   |
| GLM-5.3               | 800,000                           | 744B-A40B base           | 1M context, 128K output, agentic/coding post-training | Free via FreeLLMAPI | [StableLearn](https://stable-learn.com/en/glm-5-3-release-post-training-agent-benchmarks), catalog |
| Qwen3.8 Flash         | 800,000                           | Undocumented             | Vision/video template, tool calling                   | Free via FreeLLMAPI | [HF card](https://huggingface.co/Qwen/Qwen3.8-Flash-Next), catalog                                 |
| DeepSeek V4 Flash     | 800,000                           | Undocumented (V4 family) | Predecessor of V4.1 Flash                             | Free via FreeLLMAPI | catalog; [DeepSeek V4.1 notes](https://api-docs.deepseek.com/news/news260910)                      |
| Mistral Large 4       | 838,860                           | Undocumented             | Mistral flagship (public preview)                     | Free via FreeLLMAPI | [Mistral docs](https://docs.mistral.ai/models), catalog                                            |
| Nemotron 3 Ultra 550B | 800,000                           | 550B (A55B name)         | Undocumented                                          | Free via FreeLLMAPI | catalog                                                                                            |
| Gemma 4 31B           | 6,553 (catalog value, suspicious) | 31B                      | Image-text-to-text, Apache-2.0                        | Free via FreeLLMAPI | [Hugging Face](https://huggingface.co/google/gemma-4-31B), catalog                                 |
| Qwen3.8 27B           | 209,600                           | 27B                      | Open-weight, tool calling                             | Free via FreeLLMAPI | catalog                                                                                            |
| MiniMax M3.1 Flash    | 6,553 (catalog value, suspicious) | Undocumented             | Undocumented                                          | Free via FreeLLMAPI | catalog                                                                                            |

## Per-model notes

### SubQ Savant 1.4 (free)

- **Context / output:** reads up to 4M tokens in one request; the same window is shared across input and output. Reasoning cannot be turned off; reasoning effort is `low`, `high` (default) or `max`, and reasoning tokens are billed as output. ([docs.subq.ai](https://docs.subq.ai/markdown/using-the-api/generate-text.md), [Vercel changelog](https://vercel.com/changelog/subq-savant-1-4-now-available-on-ai-gateway), [defapi](https://defapi.org/blog/subq-savant-1-4-4m-context-ssa-guide))
- **Inputs:** text and image input (`image_url` / file parts) on both Chat Completions and Responses APIs. ([docs.subq.ai](https://docs.subq.ai/markdown/using-the-api/generate-text.md))
- **Strengths:** "Built for agentic coding, long-horizon tasks and reasoning across hundreds of documents, at 20x lower cost than Sonnet" (vendor claim); the page reports an AA Coding Agent Index of 51, citing Artificial Analysis. ([subq.ai](https://subq.ai/subq-savant))
- **Size:** undisclosed.
- **Privacy:** not verified in this survey; check Subquadratic's terms before sending sensitive material.

### DeepSeek V4.1 Flash (free)

- **Context / output:** 1M context, maximum output 384K. ([DeepSeek pricing](https://api-docs.deepseek.com/quick_start/pricing))
- **Size:** 552B-parameter MoE with a causal encoder-decoder design: 8B active parameters for input, 16B for output. ([DeepSeek release notes](https://api-docs.deepseek.com/news/news260910))
- **Strengths:** native multimodal support, faster inference and higher throughput, "benchmark results ahead of flagship models, including DeepSeek-V4-Pro" (vendor claim), lower API prices. A companion paper is titled _DeepSeek-V4.1-Flash: Pushing the Limits of KV Cache Compression_ ([arXiv 2609.19969](https://arxiv.org/abs/2609.19969)).
- **Privacy:** not verified in this survey.

### MiMo V2.6 Flash (free)

- **Context / output:** 1M-token context, 128K max output, 100 RPM, 10M TPM. ([mimo.mi.com](https://mimo.mi.com/models/en-US/mimo-v2.6-flash))
- **Strengths:** full-modality (omni-modal) understanding, deep thinking, tool call, streaming, web search, structured output, context caching; positioned as the balance point for high-frequency calls. ([mimo.mi.com](https://mimo.mi.com/models/en-US/mimo-v2.6-flash))
- **Cost:** priced in CNY on the open platform; the page says it is "currently available for a limited-time free trial" across TokenPlan tiers.
- **Size:** undocumented.
- **Privacy:** the page links Xiaomi's Privacy Policy and Terms of Service; no training statement was verified.

### Nemotron 3.5 Lightning (free)

- **Context:** the NGC model page says the snippets serve the model's full 1M-token context by default; [llm-stats](https://llm-stats.com/models/nemotron-3.5-lightning-30b-a3b) lists 262K. The two disagree; treat 1M as the vendor figure and 262K as a conservative deployment figure.
- **Size:** 30B total, 3B active (30B-A3B). ([NGC](https://catalog.ngc.nvidia.com/orgs/nim/nvidia/models/nemotron-3.5-lightning))
- **Strengths:** efficient sparse MoE; NVIDIA publishes an evaluation card (τ³-bench Banking and others) at [build.nvidia.com](https://build.nvidia.com/nvidia/nemotron-3.5-lightning-30b-a3b/modelcard).
- **Privacy:** not verified.

### Nemotron 3.5 Super VL (free)

- **Size / modality:** 124B parameters, image-text-to-text. ([Hugging Face](https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Super-VL-120B-A12B-BF16))
- **Context:** 800K in the FreeLLMAPI catalog.
- **Strengths:** vision-language understanding, tool calling.
- **Privacy:** not verified.

### Hy4 Flash (free)

- **Context:** up to 1M tokens. ([Tencent](https://www.tencent.com/tencent-launches-hy4-flash-to-power-high-speed-cost-efficient-ai-deployment-for-everyday-workflows/))
- **Size:** 224B total parameters including 64B Engram parameters, 12B active.
- **Strengths:** multimodal input; 150+ tokens/s decoding; the vendor's WorkIndex covers slide creation/editing, Markdown human-AI co-writing, document editing, spreadsheet repair, audio/video processing and visual understanding; the vendor says it slightly outperforms the larger Hy4 Preview (770B/49B active) on overall effectiveness. ([Tencent](https://www.tencent.com/tencent-launches-hy4-flash-to-power-high-speed-cost-efficient-ai-deployment-for-everyday-workflows/))
- **Cost:** "most cost-effective Hy model", roughly US$0.0x; free on WorkBuddy until Nov 30 and 50% off via Tencent Cloud TokenHub. The workspace `-free` variant is free.
- **Privacy:** not verified.

### Muse Ember 1.1 (free)

- **Context / output:** 1M context. Pricing: $0.002/Mtok cached input, $0.07/Mtok input, $0.35/Mtok output. ([dev.meta.ai](https://dev.meta.ai/models/muse-ember))
- **Size:** undocumented; described as Meta's "smallest and most cost-efficient multimodal model".
- **Strengths:** high-volume agentic execution, coding subtasks, tool calls, document summarization and extraction, multimodal input; a Cloudflare quote on the page praises its latency. ([dev.meta.ai](https://dev.meta.ai/models/muse-ember))
- **Tier:** the workspace `-free` variant is free; a [9to5mac report](https://9to5mac.com/2026/12/08/muse-ember-1-1-improves-coding-and-ai-agents-free-through-december-15/) says it was free through December 15.
- **Privacy:** not verified.

### Flint v1.1 (free)

- **Context / size:** 32,768-token context; 40B parameters (39,785,287,456 safetensors), Apache-2.0. ([Hugging Face](https://huggingface.co/RecursiveSI/flint-v1.1))
- **Strengths:** documented only as text generation. Community posts describe it as a 40B-A25B MoE ([r/LocalLLaMA](https://www.reddit.com/r/LocalLLaMA/comments/1yb4rik/recursivesiflintv11_moe_40ba25b/)) - secondary, unconfirmed.
- **Privacy:** open weights (Apache-2.0); if self-hosted, inputs stay local.

### Iceman (free)

- **Context / output:** 256K context, up to 128K output; native tool calling plus reasoning. ([freeaiapi.org](https://freeaiapi.org/models/iceman))
- **Size / developer:** undisclosed. It is a "stealth model" and no lab has claimed it ([artificialwatch](https://artificialwatch.com/wire/iceman-opencode-stealth-model-3-trillion-tokens-unclaimed)).
- **Tier:** free with an OpenCode Go subscription as "Iceman Contributor" (calls do not consume the monthly quota), limited-time; freeaiapi also lists it as no-purchase-required through one provider.
- **Privacy:** the developer is not public. Treat inputs as not confidential.

### Jev 1.13 (free)

- **Strengths / limits:** TypeSafe's documentation says "Jev is not trained to generate text" and describes extraction as a Choice over enumerated options; it also documents a context length limit and multi-hop reasoning as an accuracy cost. ([docs.typesafe.ai](https://docs.typesafe.ai/model-jaggedness/jev-1.13))
- **Context / size:** undocumented in the pages checked.
- **Use:** structured extraction and classification, not prose.

### FreeLLMAPI aggregation notes

- The catalog is large and shallow: 268 models, many with only `id`, `name`, `context_window`, `platforms`, `supports_tools` and `supported_parameters`. Several entries have obviously placeholder context values (e.g. MiniMax M3.1 Flash at 6,553), so catalog numbers should be treated as routing hints, not specs.
- Notable long-context text models and their catalog context: Gemini 3.8 Flash 838,860; GPT-6 Luna 840,000; Mistral Large 4 838,860; GLM-5.3 800,000; Qwen3.8 Flash 800,000; DeepSeek V4 Flash 800,000; Nemotron 3 Ultra 550B 800,000; Gemma 4 31B 209,715; Qwen3.8 27B 209,600.
- The `auto` router exposes 104,857 tokens and "picks the best available model".
- Cost: FreeLLMAPI is a free service; no per-model price is exposed in the catalog.

## Recommendation

### Best free model for design/UI concept work: **SubQ Savant 1.4 Free**

Why: it is the only free model that combines a 4M-token window, image input, explicit reasoning and agentic-coding positioning ([docs.subq.ai](https://docs.subq.ai/markdown/using-the-api/generate-text.md), [subq.ai](https://subq.ai/subq-savant)). Design/UI concept work needs exactly that mix: hold the whole design system and related source files, look at screenshots, reason about layout and states, then emit markup. Runner-ups: **MiMo V2.6 Flash Free** for omni-modal understanding with 1M context ([mimo.mi.com](https://mimo.mi.com/models/en-US/mimo-v2.6-flash)); **Nemotron 3.5 Super VL Free** when a screenshot must be read by a vision model; **Hy4 Flash Free** for slide or document deliverables ([Tencent](https://www.tencent.com/tencent-launches-hy4-flash-to-power-high-speed-cost-efficient-ai-deployment-for-everyday-workflows/)).

### Best free model for prose: **SubQ Savant 1.4 Free** for long-form, **Hy4 Flash Free** for drafting

Why: Savant's 4M context lets it hold the voice bible, continuity notes and prior chapters at once, and its reasoning pass is useful for structure and continuity checks. Hy4 Flash is the only free model whose vendor explicitly documents Markdown human-AI co-writing and document editing as target tasks. Avoid **Jev 1.13 Free** for prose - its own docs say it is not trained to generate text. Flint v1.1 is capped at 32K and has no documented writing strengths.

### Best free model for long-context work: **SubQ Savant 1.4 Free**

4M tokens beats every other free option by roughly 4-5x (next largest: DeepSeek V4.1 Flash and MiMo V2.6 Flash at 1M).

### What evidence would change these picks

- **Quota/rate-limit data:** free access is shared and was already exhausted during this survey. If Savant's free quota is much smaller than the others, a 1M-context model with more calls may be the better daily driver.
- **Blind quality evals:** no prose or UI-quality benchmark was run (usage limit). A side-by-side on Dollar Flu's own voice and UI tasks would outweigh vendor claims.
- **Privacy terms:** for Iceman (undisclosed developer) and any provider that trains on inputs, a documented no-training policy would change what can be sent.
- **Vision gaps:** if Savant's image handling proves weak in practice, Nemotron Super VL or MiMo V2.6 Flash would take over design/UI work.
- **New free models:** the catalog changes often; re-check `-free` IDs and FreeLLMAPI's newer entries before committing.

## What stayed unverifiable

- Parameter counts for SubQ Savant 1.4, MiMo V2.6 Flash, Muse Ember 1.1, Iceman and Jev 1.13: no public figures.
- Prose/design quality for nearly every model: no public benchmark isolates those skills, and the free quota was exhausted before any test could run.
- Privacy and training-on-inputs policies: not checked per provider in this pass.
- Exact pricing of the free variants: the workspace exposes them as `-free` IDs; the underlying paid prices are listed where documented above.
- Nemotron 3.5 Lightning's context: vendor and third-party sources disagree (1M vs 262K).
