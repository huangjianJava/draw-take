---
name: announce-skill-before-step
description: "Announce current skill before each step, or show \"无\" if no skill applies"
metadata:
  type: feedback
---

**约束规则：** 每一步开始前必须 announce 当前使用的 skill。如果没有适用的 skill，则显示 "**Skill:** 无"

**Why:** 用户希望在每个操作步骤开始时明确知道当前使用的 skill，保持透明和一致性。

**How to apply:**
- 在每个回复/步骤开头，格式：`**Skill:** [skill-name]` 或 `**Skill:** 无`
- 即使是简单任务，也要遵循这个规则
- 如果不确定是否有 skill 适用，先检查 skill 列表，再决定