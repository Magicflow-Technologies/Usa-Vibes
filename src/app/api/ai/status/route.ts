import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    hasGroq: Boolean(process.env.GROQ_API_KEY),
    hasGemini: Boolean(process.env.GEMINI_API_KEY),
    hasPhotoroom: Boolean(process.env.PHOTOROOM_API_KEY),
  });
}
