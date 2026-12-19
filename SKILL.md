---
name: notebooklm-youtube
description: Research any topic by collecting high-performing YouTube videos via the bundled URL extractor, consolidating and supplementing sources in NotebookLM, exporting merged Markdown transcripts and source guides via the bundled NotebookLM RPC extractor, and synthesizing a fact-grounded research_brief.md. Trigger on YouTube research, NotebookLM synthesis, bulk YouTube URL collection, NotebookLM source export, or Korean queries such as 유튜브 자료조사, 노트북LM 분석, 링크일괄복사, 유튜브소스추출.
---

# notebooklm-youtube

Standalone research skill for turning high-signal YouTube videos into a verified `research_brief.md` via NotebookLM. Usable for blogs, newsletters, lectures, docs, or video storyboards.

## Standard Handoff Contract

- **Inputs**: Target `[item]` (topic, keyword, or product) and optional target format/language instructions.
- **Outputs**:
  - `01_sources/<title>_전사_YYYYMMDD.md` — Exported NotebookLM full transcripts + source guides.
  - `02_brief/research_brief.md` — Verified facts, key figures, audience questions, differentiating angles, and recommended narrative mode (`references/research_brief_template.md`).

## Bundled Scripts

- `scripts/youtube_link_extractor.js` — Extracts canonical `https://www.youtube.com/watch?v=<id>` URLs from YouTube Search Results (`/results`), Channel `[동영상]` tabs, or Playlists while excluding Shorts, ads, shelves, and hidden items.
- `scripts/notebooklm_source_extractor.js` — Runs on `notebooklm.google.com/notebook/<uuid>` to fetch all source transcripts (`hizoJc`) and NotebookLM Source Guides (`tr032e`) in parallel, cleans CJK/web/citation noise (`tidy: true`), and downloads `<title>_전사_YYYYMMDD.md`.

> Both scripts run inside the user's own authenticated browser session — no API keys, cookies, or external dependencies required.

## Workflow

### Step 1. Define `[item]` & Search Strategy

1. Propose 1 primary YouTube search keyword and 2-3 expansion keywords (reviews, comparisons, mechanics, trends, or high-retention English explainer channels when applicable).
2. Confirm target format & scope (e.g., 9:16 Viral Short, 9:16 Deep-Dive Short, 16:9 Explainer, Long-form Lecture/Documentary, or written article).

### Step 2. Collect Popular YouTube Video URLs

1. Open YouTube and search `[item]` (or open a target channel's `[동영상]` tab or a playlist).
2. Apply filters on search results:
   - Sort by (`우선 순위`): `[인기도]` (Popularity / View count)
   - Type (`구분`): `[동영상]` (Videos only; exclude Shorts, channels, playlists)
3. Scroll down to load ~15-30 high-signal videos.
4. Run `scripts/youtube_link_extractor.js` in the page context:
   - **Browser Agent / Automated**:
     ```js
     await extractYouTubeLinks({ maxCount: 30, copyToClipboard: false, showAlert: false });
     ```
   - **Manual Chrome DevTools Console**: Paste `scripts/youtube_link_extractor.js` and run:
     ```js
     await extractYouTubeLinks({ maxCount: 30, copyToClipboard: true, showAlert: true });
     ```

### Step 3. Consolidate, Clean, Supplement & Export in NotebookLM

1. Create a new notebook in NotebookLM named after `[item]` and add the collected YouTube URLs as Website (`웹사이트`) sources.
2. **Purge failed imports**: If any sources show red errors (missing captions/private), click `[더보기]` > `[실패한 소스 모두 삭제]`.
3. **Supplement gaps**: In NotebookLM's source discovery/search bar, run:
   - `"같은 주제로 추가된 소스에서 부족한 자료는 보완"`
   - For science/data topics, cross-register three complementary angles: concise visual explanations, first-principles mechanics/physics, and data-driven documentaries.
4. **Export merged Markdown**:
   - On `notebooklm.google.com/notebook/<uuid>`, inject `scripts/notebooklm_source_extractor.js` and run:
     ```js
     await extractNotebookLMSources({ mode: 'both', tidy: true, download: true });
     ```
   - Options:
     - `mode`: `'both'` (transcript + source guide), `'body'` (transcript only), or `'guide'` (source guide only)
     - `tidy`: `true` (cleans CJK spacing, duplicate web links, and bare citation numbers)
     - `workers`: `3` (parallel RPC workers, default `3`)
     - `download`: `true` (triggers browser download of `<title>_전사_YYYYMMDD.md`)
5. Save the exported file to `01_sources/<title>_전사_YYYYMMDD.md`.

### Step 4. Synthesize `02_brief/research_brief.md`

Using both `### 소스 가이드` summaries and `### 본문` transcripts, fill out `02_brief/research_brief.md` following `references/research_brief_template.md`:

1. **Core Verified Facts & Numbers**: Deduplicated claims with exact units, scale analogies, and source attribution (distinguish verified data from speculation; avoid invented percentages).
2. **Top Audience Questions, Opening Hooks & Misconceptions**: Collect opening hook candidates and common mistakes/failure modes grounded strictly in the collected sources.
3. **Plain-Language Analogies & Forward Loops**: Build a 1:1 jargon → everyday analogy map and optional section-to-section bridge questions.
4. **Visual Evidence Plan (Optional)**: Identify 3–5 concrete visual questions viewers care about and map them to public archival stills (with credit strings), diagrams, cutaways, or B-roll ideas.
5. **Visual Composition & Narrative Notes (Optional)**: Note 3–5 structural/pacing observations inspired by strong reference videos (synthesize principles, never copy).
6. **Recommended Narrative Angle & Mode**:
   - **Mode A (Viral / Concise)**: 1 piece = 1 takeaway, 4-6 beats (~45-65s for Shorts).
   - **Mode B (Deep-Dive / Authority)**: Phenomenon → Evidence → Mechanism ("Why?") → Takeaway/Quiz, 7-8 beats (~75-100s for Shorts).
   - **Long-form Chapter Outline**: For 5-15 min videos or long articles, propose 1-2 min chapter segments.

## Gotchas

- **Always purge failed NotebookLM sources** before running supplementation or export.
- **NotebookLM refresh**: If `notebooklm_source_extractor.js` reports missing `WIZ_global_data.SNlM0e`, refresh the tab once and re-run.
- **Wait for completion**: In `both` mode, let `tr032e` source-guide workers finish before saving so summaries and key topics are included.
- **Browser security / cookies**: Never commit downloaded session cookies, personal notebook URLs, or third-party copyrighted transcripts into public repositories.
- **NotebookLM RPC changes**: `scripts/notebooklm_source_extractor.js` uses NotebookLM's web RPC IDs (`rLM1Ne`, `hizoJc`, `tr032e`) inside the authenticated page context. If Google changes those internal endpoints, update the RPC IDs in `scripts/notebooklm_source_extractor.js`.
