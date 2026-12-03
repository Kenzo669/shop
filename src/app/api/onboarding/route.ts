import { NextResponse } from "next/server";
import { authed } from "@/lib/auth";
import { checkStep, hideOnboarding, onboardingStatus, setStage, type Stage } from "@/lib/onboarding";

export const dynamic = "force-dynamic";

async function GET_handler() {
  return NextResponse.json(onboardingStatus());
}

async function POST_handler(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { stage?: Stage; check?: string; value?: boolean; hidden?: boolean };
  if (b.stage) setStage(b.stage);
  if (b.check) checkStep(b.check, b.value !== false);
  if (typeof b.hidden === "boolean") hideOnboarding(b.hidden);
  return NextResponse.json(onboardingStatus());
}

export const GET = authed("GET", GET_handler);
export const POST = authed("POST", POST_handler);
