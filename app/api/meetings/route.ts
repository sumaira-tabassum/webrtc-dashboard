import { NextResponse, type NextRequest } from "next/server";
import { createMiddlewareClient } from "@/lib/supabase/proxy";
import { supabaseServer } from "@/lib/supabase/server";

const TOKEN_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
const MAX_TOKEN_ATTEMPTS = 10;

function randomTokenPart(length: number) {
  return Array.from({ length }, () => {
    const index = Math.floor(Math.random() * TOKEN_ALPHABET.length);
    return TOKEN_ALPHABET[index];
  }).join("");
}

function generateGuestToken() {
  return `${randomTokenPart(3)}-${randomTokenPart(3)}`;
}

export async function GET(req: NextRequest) {
  const { supabase } = createMiddlewareClient(req);

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabaseServer
    .from("meetings")
    .select(
      "id, room_id, title, host_name, status, guest_access_enabled, created_at, expires_at"
    )
    // .eq("host_user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const { supabase } = createMiddlewareClient(req);

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();

  const { data: profile } = await supabaseServer
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();

for (let attempt = 0; attempt < MAX_TOKEN_ATTEMPTS; attempt++) {
  const guestToken = generateGuestToken();

  const { data, error } = await supabaseServer
    .from("meetings")
    .insert({
      room_id: body.room_id,
      guest_token: guestToken,
      title: body.title || "Meeting",
      host_user_id: user.id,
      host_name: profile?.full_name ?? user.email ?? "Host",
      status: "active",
      guest_access_enabled: false,
      expires_at: null,
    })
    .select(
      "id, room_id, title, host_name, status, guest_access_enabled, created_at, expires_at"
    )
    .single();

  if (!error && data) {
    return NextResponse.json(data);
  }

  if (error?.code !== "23505") {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

return NextResponse.json(
  { error: "Could not generate a unique meeting token. Please try again." },
  { status: 500 }
);
}