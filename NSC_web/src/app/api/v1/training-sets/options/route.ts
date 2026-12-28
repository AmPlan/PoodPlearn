import { NextResponse } from "next/server";

import { prisma } from "@/lib/infrastructure/prisma";
import { withAuth } from "@/server/auth";

export const GET = withAuth(["THERAPIST"], async () => {
  try {
    const [categories, difficultyLevels] = await Promise.all([
      prisma.category.findMany({ orderBy: { categoryId: "asc" } }),
      prisma.difficultyLevel.findMany({ orderBy: { difficultyLevel: "asc" } }),
    ]);

    return NextResponse.json({ categories, difficultyLevels });
  } catch (error) {
    console.error("Error fetching training set options:", error);
    return NextResponse.json(
      { error: "Failed to fetch training set options" },
      { status: 500 },
    );
  }
});
