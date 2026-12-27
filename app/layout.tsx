import type { Metadata, Viewport } from "next"
import { Noto_Sans } from "next/font/google"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { metadataBase } from "@/lib/site"
import { PAINT_THEME } from "@/lib/theme"
import { cn } from "@/lib/utils"

const noto = Noto_Sans({
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
  variable: "--font-noto",
})

export const metadata: Metadata = {
  metadataBase,
  title: "Roomkit: your home, flat-packed",
  description:
    "Answer five questions and get a room of real IKEA furniture, placed to the centimetre. Walk through it in 3D, then build every piece step by step.",
  icons: { icon: "/favicon.ico" },
  openGraph: { images: ["/landing/preview.jpg"] },
  twitter: { card: "summary_large_image" },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1b30" },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={cn("font-sans antialiased", noto.variable)}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PAINT_THEME }} />
      </head>
      <body>
        <ThemeProvider defaultTheme="light" enableSystem={false}>
          <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
          <Toaster position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  )
}
