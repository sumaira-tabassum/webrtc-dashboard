import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

// Signs visitors in with the shared demo account ("Try demo" on the login page).
// The demo password stays on the server: set DEMO_EMAIL and DEMO_PASSWORD in the env.
export async function POST() {
  const email = process.env.DEMO_EMAIL;
  const password = process.env.DEMO_PASSWORD;

  if (!email || !password) {
    return NextResponse.json(
      { error: "Demo mode is not available right now." },
      { status: 503 }
    );
  }

  // Put the demo password back first, so a visitor who changed it can't lock
  // everyone else out of the demo.
  const { data: demoProfile } = await supabaseServer
    .from("profiles")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  if (demoProfile?.id) {
    await supabaseServer.auth.admin.updateUserById(demoProfile.id, { password });
  }

  const cookieStore = await cookies();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        },
      },
    }
  );

  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return NextResponse.json(
      { error: "Could not start the demo. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
