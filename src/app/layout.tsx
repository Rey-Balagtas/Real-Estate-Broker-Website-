import type { Metadata } from "next"
import localFont from "next/font/local"
import "./globals.css"
import "./calendar.css"
const inter = localFont({
  src: "./fonts/inter.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
})
const playfair = localFont({
  src: "./fonts/playfair-display.woff2",
  variable: "--font-playfair",
  weight: "400 900",
  display: "swap",
})
export const metadata: Metadata = {
  title: "Philippine Real Estate",
  description: "Find a home in the Philippines.",
}
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-PH" className={inter.variable + " " + playfair.variable}>
      <body>{children}</body>
    </html>
  )
}
