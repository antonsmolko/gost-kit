---
'@gost-kit/common': minor
---

Add formatLog to build log messages from module, optional stage and message independently of log level or output. Export its FormatLogParams contract.

Use the formatter for navigation failure messages and the functional-core example's store error logger, including module and stage context.

Add throwError to throw a formatted Error with optional original cause.
