import { NextResponse, type NextRequest } from "next/server";
import { createMiddlewareClient } from "@/lib/supabase/proxy";
import { supabaseServer } from "@/lib/supabase/server";

// Returns null when the caller is a signed-in admin, otherwise an error response.
// Keeps the shared demo account (a regular user) from changing or deleting users.
export async function requireAdmin(req: NextRequest) {
  const { supabase } = createMiddlewareClient(req);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabaseServer
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    return NextResponse.json(
      { error: "Only admins can manage users." },
      { status: 403 }
    );
  }

  return null;
}
