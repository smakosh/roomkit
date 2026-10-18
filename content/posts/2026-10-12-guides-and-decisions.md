---
title: "Buying guides, decision models and a benchmark"
date: 2026-10-12
kind: changelog
summary: "The LLM engine reads a markdown buying guide per category; a new Decisions engine answers yes/no questions in one call."
---

- 43 category guides (`/guides`) describe when a piece belongs, how to choose it and where it goes. The LLM engine fetches the guide for each category it considers.
- **Decisions engine.** Guides are turned into predicate and choice questions answered with probabilities in a single `/v1/decisions` call.
- A benchmark compares engines on 24 briefs with an LLM judge; results live in `bench/report.html`.
- Sofas now face the TV.
