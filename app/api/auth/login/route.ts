import { createHash, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createSessionCookie } from "@/lib/auth/session";

/** Hash-then-compare so both timing AND the length mismatch that plain timingSafeEqual would throw on are avoided. */
function safeComparePasswords(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a).digest();
  const hashB = createHash("sha256").update(b).digest();
  return timingSafeEqual(hashA, hashB);
}
export async function POST(request: NextRequest) {
  // .trim() guards against the most common source of "incorrect password"
  // reports here: a trailing newline/space picked up when copying the value
  // out of .env.local, or a CRLF line ending in the file itself.
  const teamPassword = process.env.TEAM_PASSWORD?.trim();
  if (!teamPassword) {
    return NextResponse.json({ error: "TEAM_PASSWORD no está configurado en el servidor." }, { status: 500 });
  }

  let password: unknown;
  try {
    const body = await request.json();
    password = body.password;
  } catch {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }

  if (typeof password !== "string" || !safeComparePasswords(password.trim(), teamPassword)) {
    return NextResponse.json({ error: "Contraseña incorrecta." }, { status: 401 });
  }

  await createSessionCookie();
  return NextResponse.json({ ok: true });
}
