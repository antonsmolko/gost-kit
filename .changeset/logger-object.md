---
'@gost-kit/common': minor
---

Replace the logger factory with a shared logger object and remove custom style configuration. Use `logger.info(...)` and `logger.error(...)` instead of `logger().info(...)` and `logger().error(...)`. Styles are internal to each method; Error objects and optional context retain their existing behavior.
