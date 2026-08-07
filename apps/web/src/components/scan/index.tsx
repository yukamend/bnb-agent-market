/**
 * Block D — the action row.
 *
 * Three affordances in descending commitment. No blank intent box anywhere:
 * a blank field asks the user to already know the vocabulary of the domain they
 * came here because they don't understand.
 *
 * The demo wallet is the highest-value item on this page for judging — it
 * delivers the full scan -> try -> hire narrative to someone who will never
 * connect anything.
 */

export function ActionRow() {
  return (
    <section className="actions" aria-labelledby="actions-h">
      <h2 id="actions-h">Not sure what you need?</h2>
      <p className="lede">
        We'll read your positions and tell you what's at risk. Read-only — we
        never ask you to sign anything to check.
      </p>

      <form className="scan-form" action="/api/scan" method="post">
        <label htmlFor="addr" className="sr-only">
          Your BNB Chain wallet address
        </label>
        <input
          id="addr"
          name="address"
          type="text"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          placeholder="Paste a wallet address (0x…)"
        />
        <button className="btn btn-primary" type="submit">
          Check my wallet
        </button>
      </form>

      <p className="actions-alt">
        <a href="/api/scan?demo=1">Or try it with a demo wallet</a> — no wallet
        needed.
      </p>
    </section>
  );
}
