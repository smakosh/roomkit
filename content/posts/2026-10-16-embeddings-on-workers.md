---
title: "Embeddings engine runs on Cloudflare Workers"
date: 2026-10-16
kind: changelog
summary: "The embeddings engine now works in production and with Gemini Embedding 2."
---

- Product vectors are computed on demand and cached, so the embeddings engine works on Cloudflare Workers where there is no local file cache.
- Added Gemini Embedding 2 next to OpenAI 3 Small, 3 Large and Qwen3 Embedding 8B.
- A 30-second IKEA-style ad and a demo video were added to the docs.
