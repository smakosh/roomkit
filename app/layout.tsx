import type { Metadata, Viewport } from "next"
import { cookies } from "next/headers"
import { Noto_Sans } from "next/font/google"

import "./globals.css"
import { THEME_COOKIE, ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { metadataBase } from "@/lib/site"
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

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const stored = (await cookies()).get(THEME_COOKIE)?.value
  const theme = stored === "dark" ? "dark" : "light"
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={cn(
        "font-sans antialiased",
        theme === "dark" && "dark",
        noto.variable
      )}
    >
      <body>
        <ThemeProvider
          defaultTheme="light"
          enableSystem={false}
          initialTheme={theme}
        >
          <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
          <Toaster position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  )
}
