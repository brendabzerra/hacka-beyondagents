"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function clearSessionCookies() {
  const jar = await cookies();
  jar.delete("absens_keep_signed_in");
  jar.delete("absens_login_at");
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  await clearSessionCookies();
  redirect("/login");
}

export async function signOutWithReason(reason: "idle" | "expired") {
  const supabase = await createClient();
  await supabase.auth.signOut();
  await clearSessionCookies();
  redirect(`/login?notice=${reason}`);
}
