/**
 * Test run service.
 *
 * Warm fork pool + evm_snapshot/evm_revert between runs. A cold
 * `anvil --fork-url` per request is seconds of lazy state fetch and reads as
 * broken. Budget: first feedback <2s (streamed narration), complete <10s.
 */
export {};
