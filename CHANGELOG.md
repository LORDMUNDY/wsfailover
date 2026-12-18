```text
changelog

all notable changes to this project are documented here.

[1.1.0] 2026-12-18
  added
  - typescript types: src/index.d.ts, checked in ci with tsc
  - offline and live examples: npm run example, npm run live
  - coverage gate in ci: 95% of lines (currently 100%)
  - codeql analysis and dependabot
  - security policy, contributing guide, issue templates
  changed
  - failover reason shows milliseconds for silences under 10s

[1.0.0] 2026-12-18
  added
  - FailoverSocket: round robin failover when no data arrives within idleMs
  - separate outage clock with down and recovered events
  - safe socket replacement: old socket retired after the new one exists
  - onOpen hook, injectable socket factory and clock
```
