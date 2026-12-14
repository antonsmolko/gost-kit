---
'@gost-kit/common': minor
---

Show both the operation and its original diagnostic stack when every cause
comes from the same copy of throwError. External and mixed chains still use
categories by default. Review existing throwError messages and stacks before
upgrading. Set preserveCause to false to retain category-only behavior.
Navigation errors now omit rejected URLs and unknown target values.
