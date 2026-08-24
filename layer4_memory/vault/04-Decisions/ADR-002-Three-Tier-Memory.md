---
title: ADR-002: Three-Tier Persistent Memory System
status: ACCEPTED
date: 2026-08-24
tags:
  - adr
  - memory
  - context-retention
---

# ADR-002: Three-Tier Persistent Memory System

## Context
AI agents in standalone workflows suffer from catastrophic amnesia across sessions. Developers and users must repeatedly restate instructions, architectural decisions, and competitor insights.

## Decision
We implemented a **Three-Tier Persistent Memory Hierarchy**:
1. **Tier 1 (Rules & Directives - AGENTS.md)**: Top-level workspace instructions, role constraints, and operating guardrails loaded into system context.
2. **Tier 2 (Knowledge Base - Obsidian Vault)**: Markdown documents structured with YAML frontmatter and `[[WikiLinks]]`. Stores competitor research dossiers, lead records, and strategic matrices in human-readable and git-trackable format.
3. **Tier 3 (Semantic Search - Vector Store)**: High-dimensional vector index (Pinecone Starter + Local Cosine store) for dynamic semantic similarity retrieval.

## Consequences
- Zero context loss across agent restarts.
- Full human auditability and editability via standard Obsidian desktop app.
- Low-latency sub-millisecond retrieval for Hermes agent decision cycles.
