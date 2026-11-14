import type { Metadata } from "next"
import { cookies } from "next/headers"
import {
  Hanken_Grotesk,
  Instrument_Serif,
  JetBrains_Mono,
} from "next/font/google"

import "./globals.css"
import { THEME_COOKIE, ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { metadataBase } from "@/lib/site"
import { cn } from "@/lib/utils"

const sans = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-sans" })
const display = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-display",
})
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" })

export const metadata: Metadata = {
  metadataBase,
  title: "Roomkit — compose a room from a 3D sprite",
  description:
    "Answer five questions and get furniture picks composed into an isometric room, plus an AI photo render.",
  icons: { icon: "/favicon.ico" },
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const stored = (await cookies()).get(THEME_COOKIE)?.value
  const theme = stored === "dark" ? "dark" : "light"
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "font-sans antialiased",
        theme === "dark" && "dark",
        sans.variable,
        display.variable,
        mono.variable
      )}
    >
      <body>
        <ThemeProvider
          defaultTheme="light"
          enableSystem={false}
          initialTheme={theme}
        >
          {children}
          <Toaster position="bottom-center" />
        </ThemeProvider>
      </body>
    </html>
  )
}
