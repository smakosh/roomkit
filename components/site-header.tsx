"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { BoxesIcon, HouseIcon, LogOutIcon, UserIcon } from "lucide-react"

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
import { cn } from "@/lib/utils"

export interface HeaderUser {
  name: string
  email: string
}

export function SiteHeader({
  user,
  children,
  className,
}: {
  user: HeaderUser | null
  children?: React.ReactNode
  className?: string
}) {
  const router = useRouter()
  return (
    <header
      className={cn(
        "z-20 border-b border-border/60 bg-background/95 backdrop-blur sm:sticky sm:top-0",
        className
      )}
    >
      <div className="mx-auto flex max-w-[92rem] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-8">
        <Link href="/" className="flex items-center gap-2">
          <BoxesIcon className="size-5" />
          <span className="font-heading text-2xl leading-none">Roomkit</span>
          <span className="hidden font-mono text-[10px] tracking-wider text-muted-foreground uppercase md:inline">
            whole-home sprite interiors
          </span>
        </Link>
        <nav className="hidden items-center gap-1 text-sm md:flex">
          <Button asChild variant="ghost" size="sm">
            <Link href="/explore">Explore</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/changelog">Changelog</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/blog">Blog</Link>
          </Button>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {children}
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" aria-label="Account">
                  <UserIcon data-icon="inline-start" />
                  <span className="hidden max-w-28 truncate sm:inline">
                    {user.name}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="flex flex-col">
                  <span>{user.name}</span>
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
                    <BoxesIcon />
                    Studio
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
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/signup">Get started</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
