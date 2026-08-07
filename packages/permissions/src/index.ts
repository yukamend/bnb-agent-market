// Owns the translation in BOTH directions and must never let them drift:
//   plain sentence  <->  session key (allowlist + cap + expiry)
// Wraps Altana session keys + Keystore registration + revoke.
export {};
