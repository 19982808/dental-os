import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'DentalOS - Clinic Management System',
  description: 'AI-powered dental clinic management system',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
