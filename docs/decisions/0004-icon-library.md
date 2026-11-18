# 0004 — Icon library: react-icons

**Date:** 18 Nov 2026 · **Status:** Accepted

## Decision

`react-icons` is the only icon library. `lucide-react` is removed from the dependencies.

## Why

`react-icons` is already imported in 144 files. `lucide-react` was installed but imported in none. `react-icons` also includes the Lucide icon set (`react-icons/lu`) if that style is wanted.

## What this means

- Import icons only from `react-icons/*`.
- Within one screen, use icons from one set, so stroke weight and style match.
