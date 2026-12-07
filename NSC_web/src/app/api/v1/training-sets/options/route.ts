import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, verifySession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const session = verifySession(cookieStore.get(AUTH_COOKIE_NAME)?.value);

    if (!session) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    if (session.role !== "THERAPIST") {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const [categories, difficultyLevels] = await Promise.all([
      prisma.category.findMany({
        orderBy: { categoryId: "asc" },
        select: { categoryId: true, categoryName: true },
      }),
      prisma.difficultyLevel.findMany({
        orderBy: { difficultyLevel: "asc" },
        select: { difficultyId: true, difficultyLevel: true, difficultyName: true },
      }),
    ]);

    return NextResponse.json({ categories, difficultyLevels });
  } catch (error) {
    console.error("Failed to load training set options:", error);
    return NextResponse.json(
      { error: "Unable to load training set options." },
      { status: 500 },
    );
  }
}
