/**
 * The one action.
 *
 * No blank intent box: a bare text field asks the user to already know the
 * vocabulary of a domain they came here because they don't understand. This
 * asks for an address, which is a thing they have.
 *
 * The demo wallet is the highest-value element on the page for judging — it
 * delivers the whole scan → try → hire narrative to someone who will never
 * connect a wallet.
 */

export function ActionRow() {
  return (
    <section className="actions" aria-labelledby="actions-h">
      <h2 id="actions-h" className="section-h">
        Which of these do you need?
      </h2>
      <p className="lede">
        Paste your address and we&rsquo;ll tell you what&rsquo;s at risk.
        Read-only — nothing to sign.
      </p>

      <form className="scan-form" action="/api/scan" method="post">
        <label htmlFor="addr" className="sr-only">
          Your BNB Chain wallet address
        </label>
        <input
          id="addr"
          name="address"
          type="text"
          autoComplete="off"
          spellCheck={false}
          placeholder="0x…"
        />
        <button className="btn btn-primary" type="submit">
          Check my wallet
        </button>
      </form>

      <p className="actions-alt">
        <a href="/api/scan?demo=1">Or try a demo wallet</a>
      </p>
    </section>
  );
}
