// ============================================================================
// 1. TYPES & INTERFACES (ส่วนกำหนดประเภทตัวแปร)
// ============================================================================

export type AssessmentCategoryKey = 'NAMING' | 'COMPREHENSION' | 'REPETITION' | 'SPONTANEOUS';

interface LevelThresholds {
    easy: number;   // highest score ratio that is still "easy"
    medium: number; // highest score ratio that is still "medium"
}

type AssessmentCategoryConfig = {
    key: AssessmentCategoryKey;
    categoryName: string;
    aliases: string[];
};

export type AssessmentCategoryRecord = AssessmentCategoryConfig & {
    categoryId: number;
};

const CATEGORY_THRESHOLDS: Record<AssessmentCategoryKey, LevelThresholds> = {
    NAMING: { easy: 2 / 6, medium: 4 / 6 },
    COMPREHENSION: { easy: 2 / 6, medium: 4 / 6 },
    REPETITION: { easy: 2 / 6, medium: 4 / 6 },
    SPONTANEOUS: { easy: 2 / 6, medium: 4 / 6 }
};

// ============================================================================
// 2. CONSTANTS & CONFIGURATIONS (ส่วนตั้งค่าคงที่)
// ============================================================================

const ASSESSMENT_CATEGORY_CONFIGS: AssessmentCategoryConfig[] = [
    { key: 'NAMING', categoryName: 'Naming', aliases: ['Naming']},
    { key: 'COMPREHENSION', categoryName: 'Comprehension', aliases: ['Comprehension', 'ImageComprehension', 'COMPREHENSION', 'COMPREHENSION_IMAGE']},
    { key: 'REPETITION', categoryName: 'Repetition', aliases: ['Repetition']},
    { key: 'SPONTANEOUS', categoryName: 'Spontaneous', aliases: ['Spontaneous']},
];


// ตัวช่วยจับคู่ประเภทคำถาม ให้โค้ดสั้นและอ่านง่ายกว่า Switch-Case
const QUESTION_TYPE_MAP: Record<string, AssessmentCategoryKey> = {
    'NAMING': 'NAMING',
    'COMPREHENSION': 'COMPREHENSION',
    'COMPREHENSION_IMAGE': 'COMPREHENSION',
    'REPETITION': 'REPETITION',
    'SPONTANEOUS': 'SPONTANEOUS',
};

// ============================================================================
// 3. UTILITY FUNCTIONS (ฟังก์ชันช่วยเหลือ)
// ============================================================================

function normalizeLabel(value: string): string {
    return value.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

export function getAssessmentCategoryKey(questionType: string): AssessmentCategoryKey | null {
    return QUESTION_TYPE_MAP[questionType] || null;
}

// ============================================================================
// 4. CORE LOGIC (ฟังก์ชันคำนวณและประมวลผลหลัก)
// ============================================================================

export function calculateAssessmentItemScore(input: {
    difficultyLevel: number;
    isCorrect: boolean;
}): { totalScore: number; maxScore: number } {
    if (!Number.isInteger(input.difficultyLevel) || input.difficultyLevel < 1 || input.difficultyLevel > 3) {
        throw new RangeError('Assessment question difficulty must be 1, 2, or 3.');
    }

    return {
        totalScore: input.isCorrect ? input.difficultyLevel : 0,
        maxScore: input.difficultyLevel,
    };
}

export function calculateAssessmentCategoryScore(
    items: Array<{ difficultyLevel: number; isCorrect: boolean }>
): { totalScore: number; maxScore: number } {
    return items.reduce(
        (categoryScore, item) => {
            const score = calculateAssessmentItemScore(item);
            return {
                totalScore: categoryScore.totalScore + score.totalScore,
                maxScore: categoryScore.maxScore + score.maxScore,
            };
        },
        { totalScore: 0, maxScore: 0 }
    );
}

export function getRecommendedAssessmentExercise(
    categoryKey: AssessmentCategoryKey,
    totalScore: number,
): number {
    //TODO คะแนนไม่ตรงตาม Flows
    // กำหนดระดับความยากตามคะแนน
    /*
        1 = Easy
        2 = Medium
        3 = Hard
    */
    if (!Number.isFinite(totalScore)) {
        throw new RangeError('Assessment total and maximum scores must be valid.');
    }

    const scoreThresholds = CATEGORY_THRESHOLDS[categoryKey];

    if (totalScore <= scoreThresholds.easy)  return 1;
    if (totalScore <= scoreThresholds.medium)  return 2;
    return 3;

}

export async function resolveAssessmentCategories(db: {
    category: { findMany: () => Promise<{ categoryId: number; categoryName: string }[]> };
}): Promise<AssessmentCategoryRecord[]> {
    const dbCategories = await db.category.findMany();
    
    // สร้าง Map เพื่อค้นหา ID ได้เร็วขึ้น (O(1))
    const categoryMap = new Map(
        dbCategories.map((cat) => [normalizeLabel(cat.categoryName), cat])
    );

    return ASSESSMENT_CATEGORY_CONFIGS.map((config) => {
        // หา category จาก aliases ที่กำหนดไว้
        const matchedCategory = config.aliases
            .map((alias) => categoryMap.get(normalizeLabel(alias)))
            .find(Boolean); // ย่อจาก .find((value) => Boolean(value))

        if (!matchedCategory) {
            throw new Error(`Missing assessment category in database: ${config.categoryName}`);
        }

        return {
            ...config,
            categoryId: matchedCategory.categoryId,
        };
    });
}