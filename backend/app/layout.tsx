export const metadata = {
  title: 'SwasthyaSaathi AI — Secure HTTPS API Gateway',
  description: 'Server-side API gateway for Sarvam AI, Gemini, and OpenRouter.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem', color: '#111827' }}>
        {children}
      </body>
    </html>
  );
}
