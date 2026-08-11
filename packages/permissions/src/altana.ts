/**
 * The session signer — grant, revoke, execute, against Altana on BNB Chain.
 *
 * This is the boundary where a sentence becomes chain state. Everything above
 * it is pure and tested; everything below it spends gas and creates something
 * a user has to be able to undo. So three rules hold here:
 *
 * 1. Decimals are READ from the token, never passed in and never assumed. The
 *    Altana docs call out the same stablecoin being 6 decimals on Ethereum and
 *    18 on BNB Chain; getting it wrong by a factor of 10^12 in the permissive
 *    direction is the worst bug this codebase could ship.
 *
 * 2. The granted permissions object is returned verbatim and must be stored
 *    that way. Sessions are byte-exact on execute — rebuilding them later fails
 *    for reasons that look nothing like the cause.
 *
 * 3. Nothing here sends a transaction without an explicit call. `prepare()`
 *    exists so a caller can inspect and price a grant before committing to it.
 */

import { BNB, BNB_TESTNET, createClient, signerFromPrivateKey } from '@altananetwork/sdk';
import { createPublicClient, http, erc20Abi, type Address as ViemAddress } from 'viem';

import { resolveCalls } from './capabilities';
import { expiryFor, toCallPermissions, toSpendPermissions } from './session';
import type { PermissionRequest } from './types';

export type Net = 'bnb' | 'bnb-testnet';

const NETWORKS = { bnb: BNB, 'bnb-testnet': BNB_TESTNET } as const;

export function client(net: Net = 'bnb') {
  return createClient({ chains: [NETWORKS[net]] });
}

/**
 * Read a token's decimals from the chain.
 *
 * Deliberately not cached across processes and never defaulted: a wrong
 * default here silently changes what a spend cap means. If the read fails we
 * throw rather than guess.
 */
export async function tokenDecimals(
  token: ViemAddress,
  net: Net = 'bnb',
  rpcUrl?: string,
): Promise<number> {
  const cfg = NETWORKS[net];
  const pub = createPublicClient({
    chain: cfg.chain,
    transport: http(rpcUrl ?? cfg.publicRpcUrl),
  });
  const decimals = await pub.readContract({
    address: token,
    abi: erc20Abi,
    functionName: 'decimals',
  });
  if (typeof decimals !== 'number' || decimals < 0 || decimals > 36) {
    throw new Error(`implausible decimals (${decimals}) for ${token}`);
  }
  return decimals;
}

export interface PreparedGrant {
  permissions: {
    calls: Array<{ to: ViemAddress; signature: string }>;
    spend: Array<{ limit: bigint; period: string; token?: ViemAddress }>;
  };
  expiry: number;
  decimals: number;
  /** Human summary of exactly what would be granted, for a last look. */
  summary: string[];
}

/**
 * Build the grant WITHOUT sending it.
 *
 * Separating prepare from grant means a caller — or a test — can see the exact
 * permissions, spend limit in raw units and expiry before any gas is spent.
 */
export async function prepareGrant(
  request: PermissionRequest,
  net: Net = 'bnb',
  rpcUrl?: string,
): Promise<PreparedGrant> {
  const decimals = await tokenDecimals(request.capToken as ViemAddress, net, rpcUrl);
  const calls = toCallPermissions(resolveCalls(request.capabilities));
  const spend = toSpendPermissions(request, decimals);
  const expiry = expiryFor(request.durationDays);

  return {
    permissions: { calls, spend } as PreparedGrant['permissions'],
    expiry,
    decimals,
    summary: [
      ...calls.map((c) => `may call ${c.signature} on ${c.to}`),
      ...spend.map(
        (s) =>
          `may spend up to ${s.limit} base units (${request.capUsd} ${request.capTokenSymbol}, ${decimals} decimals) per ${s.period}`,
      ),
      `expires ${new Date(expiry * 1000).toISOString()}`,
    ],
  };
}

export interface GrantResult {
  publicKey: `0x${string}`;
  walletAddress: ViemAddress;
  expiry: number;
  /** Store verbatim. Sessions are byte-exact on execute. */
  session: unknown;
}

/**
 * Grant a session. SENDS A TRANSACTION.
 *
 * `adminPrivateKey` is the wallet whose funds the session will be able to
 * spend — in the marketplace that is the user's wallet, reached through a
 * connected signer rather than a raw key. The key form exists so this can be
 * exercised end to end from a script before wallet connect is built.
 */
export async function grant(
  request: PermissionRequest,
  adminPrivateKey: `0x${string}`,
  net: Net = 'bnb',
): Promise<GrantResult> {
  const c = client(net);
  const signer = signerFromPrivateKey(adminPrivateKey);
  const { address } = await c.createWallet({ signer });
  const prepared = await prepareGrant(request, net);

  const session = await c.grantSession({
    wallet: { address, signer } as never,
    signer,
    permissions: prepared.permissions as never,
    expiry: prepared.expiry,
  });

  return {
    publicKey: (session as { publicKey: `0x${string}` }).publicKey,
    walletAddress: address as ViemAddress,
    expiry: prepared.expiry,
    session,
  };
}

/**
 * Revoke a session. SENDS A TRANSACTION.
 *
 * This is the Stop button. It must never silently no-op — the caller surfaces
 * failure rather than showing a stopped state that isn't true.
 */
export async function revoke(
  adminPrivateKey: `0x${string}`,
  sessionOrPublicKey: unknown,
  net: Net = 'bnb',
) {
  const c = client(net);
  const signer = signerFromPrivateKey(adminPrivateKey);
  const { address } = await c.createWallet({ signer });
  return c.revokeSession({
    wallet: { address, signer } as never,
    signer,
    session: sessionOrPublicKey as never,
  });
}

/**
 * Execute within a session. The AGENT calls this, never the admin.
 *
 * A revert here is not necessarily a bug — a call outside the granted scope is
 * supposed to fail at the validator. That rejection is the leash working, and
 * the marketplace surfaces it verbatim.
 */
export async function execute(
  session: unknown,
  calls: Array<{ to: ViemAddress; data: `0x${string}`; value?: bigint }>,
  net: Net = 'bnb',
) {
  return client(net).execute({ session: session as never, calls });
}
