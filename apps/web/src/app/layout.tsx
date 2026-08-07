// Root layout. Header carries NO Connect Wallet button — connect appears
// only at hire. A header connect sets the wrong expectation for retail and
// walls off judges.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body>{children}</body></html>);
}
