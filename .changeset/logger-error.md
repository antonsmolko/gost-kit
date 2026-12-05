---
'@gost-kit/common': patch
---

Implement logger.error through console.error. Preserve Error objects and optional context, and support styled string messages without interpreting their placeholders.
