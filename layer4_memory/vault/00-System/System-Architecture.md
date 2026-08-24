---
title: System Architecture & Data Flow
type: architecture-spec
tags:
  - architecture
  - 6-layers
  - system-design
last_updated: 2026-08-24
---

# The Signal Engine — 6-Layer Architecture

The Signal Engine is designed as a **closed-loop continuous pipeline** that turns market intelligence into revenue assets, captures and qualifies leads, maintains 3-tier memory, and drives action via an always-on Hermes agent.

## System Topology
- **Layer 1 (Intelligence)**: Scrapes competitor shifts via Firecrawl & Apify. Feeds [[03-Strategy/Positioning-Matrix|Strategy]].
- **Layer 2 (Build)**: Transforms intelligence into dynamic landing page assets and ROI calculators.
- **Layer 3 (Capture)**: Validates incoming leads with Hunter.io / syntax checks, scores intent (0-100), and syncs to Supabase.
- **Layer 4 (Memory)**: 
  - Tier 1: [[AGENTS.md]] (Operational directives)
  - Tier 2: Obsidian Vault (Institutional knowledge)
  - Tier 3: Vector Index (Semantic search)
- **Layer 5 (Agent)**: Always-on Hermes assistant connected to Telegram bot for briefings & hot lead approvals.
- **Layer 6 (Governance)**: Row-Level Security, spend caps, GitLeaks audits, and prompt injection sanitization.

## Related Architectural Decisions
- [[04-Decisions/ADR-001-Free-Tier-Architecture|ADR-001: Free Tier & Zero Cost Strategy]]
- [[04-Decisions/ADR-002-Three-Tier-Memory|ADR-002: Three Tier Memory Architecture]]
