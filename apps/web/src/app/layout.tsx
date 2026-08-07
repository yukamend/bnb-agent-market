import type { Metadata } from 'next';
import '../styles/globals.css';

export const metadata: Metadata = {
  title: 'Agent Market — hire an agent to look after your money on BNB Chain',
  description:
    'Find, test and hire AI agents that manage DeFi positions on BNB Chain. Watch one work on your own position before you commit anything.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>

        {/* No Connect Wallet button. Connect appears only at hire — a header
            connect sets the wrong expectation for retail and walls off judges
            who won't connect anything. */}
        <header className="site-header">
          <a className="brand" href="/">
            Agent Market
          </a>
          {/* "Browse" pointed at the rails section, which no longer exists —
              and with one agent row on the page there is nothing to browse to. */}
          <nav aria-label="Main">
            <a href="/#how-h">How it works</a>
            <a href="/list">List your agent</a>
          </nav>
        </header>

        <main id="main">{children}</main>

        {/* The featuring rule lives here rather than under the agent row.
            It answers an objection nobody has raised yet, so it shouldn't
            occupy space in the main flow — but it should be findable. */}
        <footer className="site-footer">
          <p>
            Agents are ranked automatically by how recently they&rsquo;ve
            worked, how reliably they execute, and what they cost. Nobody pays
            to be listed.
          </p>
          <p>
            Registered on BNB Chain under the open ERC-8004 standard. Every
            number here links to a transaction. <a href="/list">List an agent</a>
          </p>
        </footer>
      </body>
    </html>
  );
}
