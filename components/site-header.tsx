"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  HammerIcon,
  HouseIcon,
  KeyRoundIcon,
  LogOutIcon,
  MoonIcon,
  SunIcon,
  UserIcon,
} from "lucide-react"

import { GitHubMark, Wordmark } from "@/components/brand"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { authClient } from "@/lib/auth-client"
import { SOURCE } from "@/lib/source"
import { cn } from "@/lib/utils"

export interface HeaderUser {
  name: string
  email: string
}

export const useViewer = (): HeaderUser | null =>
  authClient.useSession().data?.user ?? null

const LINKS = [
  ["/explore", "Shared homes"],
  ["/changelog", "What's new"],
  ["/blog", "Journal"],
] as const

export function ThemeButton() {
  const { resolvedTheme, setTheme } = useTheme()
  const dark = resolvedTheme === "dark"
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={dark ? "Switch to paper" : "Switch to blueprint"}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      {dark ? <SunIcon /> : <MoonIcon />}
    </Button>
  )
}

export function AccountMenu({ user }: { user: HeaderUser | null }) {
  const router = useRouter()
  if (!user)
    return (
      <>
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="hidden sm:inline-flex"
        >
          <Link href="/login">Sign in</Link>
        </Button>
        <Button asChild size="sm">
          <Link href="/signup">Start building</Link>
        </Button>
      </>
    )
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" size="icon-sm" aria-label="Account">
          <UserIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="flex flex-col px-2.5">
          <span className="text-sm font-bold text-foreground">{user.name}</span>
          <span className="truncate text-xs font-normal text-muted-foreground">
            {user.email}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/homes">
            <HouseIcon />
            My homes
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/studio">
            <HammerIcon />
            Studio
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/key">
            <KeyRoundIcon />
            LLM Gateway key
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={async () => {
            await authClient.signOut()
            router.push("/")
            router.refresh()
          }}
        >
          <LogOutIcon />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function SiteHeader({
  user,
  className,
}: {
  user: HeaderUser | null
  className?: string
}) {
  const path = usePathname()
  return (
    <header
      className={cn(
        "sticky top-0 z-30 border-b-[1.5px] border-foreground bg-background",
        className
      )}
    >
      <div className="shell flex h-16 items-center gap-2">
        <Link href="/" aria-label="Roomkit home" className="mr-3 rounded-lg">
          <Wordmark />
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {LINKS.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={path.startsWith(href) ? "page" : undefined}
              className="rounded-full px-3.5 py-2 text-sm font-bold transition-colors hover:bg-foreground/8 aria-[current=page]:bg-sun aria-[current=page]:text-[#111]"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <Button asChild variant="ghost" size="icon-sm">
            <a
              href={SOURCE}
              target="_blank"
              rel="noreferrer"
              aria-label="Source on GitHub"
            >
              <GitHubMark className="size-5" />
            </a>
          </Button>
          <ThemeButton />
          {user && (
            <Button asChild size="sm" className="hidden sm:inline-flex">
              <Link href="/studio">Open studio</Link>
            </Button>
          )}
          <AccountMenu user={user} />
        </div>
      </div>
      <nav className="no-bar flex gap-1 overflow-x-auto border-t border-border px-3 py-1.5 md:hidden">
        {LINKS.map(([href, label]) => (
          <Link
            key={href}
            href={href}
            aria-current={path.startsWith(href) ? "page" : undefined}
            className="shrink-0 rounded-full px-3 py-1.5 text-sm font-bold aria-[current=page]:bg-sun aria-[current=page]:text-[#111]"
          >
            {label}
          </Link>
        ))}
      </nav>
    </header>
  )
}

function LiveHeader() {
  return <SiteHeader user={useViewer()} />
}

export function SiteFooter() {
  return (
    <footer className="border-t-[1.5px] border-foreground bg-background">
      <div className="shell flex flex-col gap-8 py-12 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-4">
          <Wordmark />
          <p className="max-w-md text-sm text-muted-foreground">
            A fan project, not affiliated with or endorsed by Inter IKEA Systems
            B.V. Prices, sizes and manuals come from ikea.com. Check the product
            page before you buy.
          </p>
          <p className="text-sm text-muted-foreground">
            Open source under the{" "}
            <a
              href={`${SOURCE}/blob/main/LICENSE`}
              target="_blank"
              rel="noreferrer"
              className="font-bold text-foreground underline underline-offset-4"
            >
              MIT license
            </a>
            .
          </p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-bold">
          <Link href="/studio" className="hover:underline">
            Studio
          </Link>
          <a
            href={SOURCE}
            target="_blank"
            rel="noreferrer"
            className="hover:underline"
          >
            GitHub
          </a>
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} className="hover:underline">
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  )
}

export function Page({
  user,
  children,
  className,
}: {
  user?: HeaderUser | null
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className="flex min-h-svh flex-col">
      {user === undefined ? <LiveHeader /> : <SiteHeader user={user} />}
      <main className={cn("flex-1", className)}>{children}</main>
      <SiteFooter />
    </div>
  )
}
