# Changelog

All notable changes to this project are documented in this file.

## [1.0.0] - 2026-12-18

### Added
- `FailoverSocket`: round robin failover across endpoints when no data arrives within `idleMs`.
- Separate outage clock with `down` and `recovered` events.
- Safe socket replacement: the old socket is retired after the new one exists and its late events are ignored.
- `onOpen` hook for subscriptions, injectable socket factory and clock.
