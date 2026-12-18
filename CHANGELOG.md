```text
changelog

all notable changes to this project are documented here.

[1.0.0] 2026-12-18
  added
  - FailoverSocket: round robin failover when no data arrives within idleMs
  - separate outage clock with down and recovered events
  - safe socket replacement: old socket retired after the new one exists
  - onOpen hook, injectable socket factory and clock
```
