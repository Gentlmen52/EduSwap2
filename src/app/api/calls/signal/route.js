import { NextResponse } from "next/server";
import { addSignal, listSignals } from "@/lib/callStore";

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
  const signals = listSignals({
    roomId: searchParams.get("roomId") || "",
    to: searchParams.get("to") || "",
    since: searchParams.get("since") || 0,
  });
  return json({ signals });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const signal = addSignal(body);
    return json({ signal }, { status: 201 });
  } catch (error) {
    return json({ error: error?.message || "Signal yuborilmadi" }, { status: 400 });
  }
}
