export const metadata = {
  title: "Calcutta EV Calculator — March Madness",
  description: "Expected value calculator for March Madness Calcutta pools with verified historical data",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0 }}>{children}</body>
    </html>
  );
}
