---
'@gost-kit/common': minor
---

Add optional operation `auth` metadata and an `onApiFailure` callback to API and
application effectors. The callback can return a typed action that the effector
dispatches before delivering the original operation error. Keep authentication
policy in the consuming feature and preserve client failure observers.
