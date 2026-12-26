import "server-only"

import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto"
import { and, eq } from "drizzle-orm"

import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { account } from "@/lib/db/schema"

const PROVIDER = "llmgateway"

const mine = (userId: string) =>
  and(eq(account.userId, userId), eq(account.providerId, PROVIDER))

const lock = async (userId: string) =>
  `${(await auth.$context).secret}|${PROVIDER}|${userId}`

export async function hasKey(userId: string) {
  const [row] = await db
    .select({ id: account.id })
    .from(account)
    .where(mine(userId))
  return Boolean(row)
}

export async function readKey(userId: string) {
  const [row] = await db
    .select({ sealed: account.accessToken })
    .from(account)
    .where(mine(userId))
  if (!row?.sealed) return null
  return symmetricDecrypt({
    key: await lock(userId),
    data: row.sealed,
  }).catch(() => null)
}

export async function storeKey(userId: string, apiKey: string) {
  const sealed = {
    accountId: apiKey.slice(-4),
    accessToken: await symmetricEncrypt({
      key: await lock(userId),
      data: apiKey,
    }),
    updatedAt: new Date(),
  }
  await db
    .insert(account)
    .values({
      id: `${PROVIDER}-${userId}`,
      userId,
      providerId: PROVIDER,
      ...sealed,
    })
    .onConflictDoUpdate({ target: account.id, set: sealed })
}

export async function dropKey(userId: string) {
  await db.delete(account).where(mine(userId))
}
