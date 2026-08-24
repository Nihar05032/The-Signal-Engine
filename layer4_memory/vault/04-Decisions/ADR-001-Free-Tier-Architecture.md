---
title: ADR-001: Free Tier & Zero Cost Strategy
status: ACCEPTED
date: 2026-08-24
tags:
  - adr
  - architecture
  - cost-optimization
---

# ADR-001: Free-Tier Tool Swaps & Zero Cost Strategy

## Context
Deploying an enterprise-grade market intelligence and client acquisition pipeline often incurs steep software subscription costs ($1,000–$5,000/mo) across scraping, databases, vector stores, and agent platforms.

## Decision
We architected The Signal Engine with a **Dual-Mode Free-Tier First** design:
1. **Primary Tool Swaps**:
   - Claude Code / Agentic IDE -> Google Anti-Gravity (Gemini-powered free tier) + VS Code / Ollama.
   - Firecrawl Paid -> Firecrawl Free Tier (~500 credits) with intelligent local fallback fixtures.
   - Apify Paid -> Apify Free Plan ($5 monthly credit).
   - Anymail Finder -> Hunter.io Free Tier (25 verifications/mo) + algorithmic syntax/disposable verification.
   - Supabase -> Supabase Free Plan (PostgreSQL + RLS + Auth).
   - Resend -> Resend Free Plan (3,000 emails/mo).
   - Pinecone -> Pinecone Starter Tier / Local Cosine Embedding Store (0 dependencies).
   - Stripe -> Stripe Sandbox Test Mode ($0).
2. **Spend Cap Safeguards**: All external requests are gated by the Layer 6 Spend Watchdog so that metered credits never accidentally incur charges.

## Consequences
- The system runs out of the box with zero financial barrier.
- Seamless upgrade to paid tiers by simply adding production keys to `.env`.
