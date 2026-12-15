import { NextResponse } from "next/server";
import { createCall, listCalls, updateCall } from "@/lib/callStore";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function json(data, init = {}) {
  return NextResponse.json(data, {
    ...init,
    headers: { "Cache-Control": "no-store", ...(init.headers || {}) },
  });
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const calls = listCalls({
    userId: searchParams.get("userId") || undefined,
    roomId: searchParams.get("roomId") || undefined,
    callId: searchParams.get("callId") || undefined,
    status: searchParams.get("status") || undefined,
  });
  return json({ calls });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const call = createCall(body);
    return json({ call }, { status: 201 });
  } catch (error) {
    return json({ error: error?.message || "Qo'ng'iroq yaratilmadi" }, { status: 400 });
  }
}

export async function PATCH(request) {
  try {
    const body = await request.json();
    const call = updateCall(body);
    return json({ call });
  } catch (error) {
    return json({ error: error?.message || "Qo'ng'iroq yangilanmadi" }, { status: 400 });
  }
}
