"use client";

import { useEffect, useState, type FormEvent } from "react";

type QuestionType =
  | "NAMING"
  | "COMPREHENSION_IMAGE"
  | "COMPREHENSION"
  | "REPETITION"
  | "SPONTANEOUS";

type QuestionRecord = {
  questionId: number;
  questionType: QuestionType;
  namingQuestions?: Record<string, unknown>[];
  comprehensionImageQuestions?: Record<string, unknown>[];
  ComprehensionQuestion?: Record<string, unknown>[];
  repetitionQuestions?: Record<string, unknown>[];
  spontaneousQuestions?: Record<string, unknown>[];
};
type DetailProperty =
  | "namingQuestions"
  | "comprehensionImageQuestions"
  | "ComprehensionQuestion"
  | "repetitionQuestions"
  | "spontaneousQuestions";

type CategoryOption = { categoryId: number; categoryName: string };
type DifficultyOption = {
  difficultyId: number;
  difficultyLevel: number;
  difficultyName: string;
};
type TrainingSet = {
  setId: number;
  title: string;
  categoryId: number;
  difficultyId: number;
  category?: CategoryOption;
  difficultyLevel?: DifficultyOption;
  setQuestions?: { questionId: number; orderIndex: number }[];
};

const typeNames: Record<QuestionType, string> = {
  NAMING: "เรียกชื่อภาพ",
  COMPREHENSION_IMAGE: "เข้าใจจากภาพ",
  COMPREHENSION: "เข้าใจคำถาม",
  REPETITION: "พูดตาม",
  SPONTANEOUS: "พูดตอบ",
};

const detailProperty: Record<QuestionType, DetailProperty> = {
  NAMING: "namingQuestions",
  COMPREHENSION_IMAGE: "comprehensionImageQuestions",
  COMPREHENSION: "ComprehensionQuestion",
  REPETITION: "repetitionQuestions",
  SPONTANEOUS: "spontaneousQuestions",
};

const inputClass =
  "w-full rounded-xl border border-[#D7EFF0] bg-white px-4 py-3 text-[#123232] outline-none focus:border-[#1FA89C] focus:ring-4 focus:ring-[#1FA89C]/15";

async function responseError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: string; details?: string[] };
    return body.details?.join(" ") || body.error || "ดำเนินการไม่สำเร็จ";
  } catch {
    return "ดำเนินการไม่สำเร็จ";
  }
}

function questionLabel(record: QuestionRecord): string {
  const detail = record[detailProperty[record.questionType]]?.[0] ?? {};
  const label = [detail.correctAnswer, detail.questionText, detail.text].find(
    (value) => typeof value === "string" && value.trim(),
  );
  return typeof label === "string"
    ? `${typeNames[record.questionType]} · ${label}`
    : `${typeNames[record.questionType]} · ข้อ ${record.questionId}`;
}

export default function TrainingSetManager() {
  const [sets, setSets] = useState<TrainingSet[]>([]);
  const [questions, setQuestions] = useState<QuestionRecord[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [difficulties, setDifficulties] = useState<DifficultyOption[]>([]);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [difficultyId, setDifficultyId] = useState("");
  const [selectedQuestions, setSelectedQuestions] = useState<number[]>([]);
  const [editingId, setEditingId] = useState<number>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadData() {
    setLoading(true);
    setLoadError("");
    try {
      const [setsResponse, questionsResponse, optionsResponse] =
        await Promise.all([
          fetch("/api/v1/training-sets"),
          fetch("/api/v1/questions"),
          fetch("/api/v1/training-sets/options"),
        ]);
      for (const response of [setsResponse, questionsResponse, optionsResponse]) {
        if (!response.ok) throw new Error(await responseError(response));
      }
      const [setData, questionData, optionData] = await Promise.all([
        setsResponse.json() as Promise<TrainingSet[]>,
        questionsResponse.json() as Promise<{ data: QuestionRecord[] }>,
        optionsResponse.json() as Promise<{
          categories: CategoryOption[];
          difficultyLevels: DifficultyOption[];
        }>,
      ]);
      setSets(setData);
      setQuestions(questionData.data);
      setCategories(optionData.categories);
      setDifficulties(optionData.difficultyLevels);
    } catch (caught) {
      setSets([]);
      setQuestions([]);
      setCategories([]);
      setDifficulties([]);
      setLoadError(caught instanceof Error ? caught.message : "โหลดข้อมูลชุดฝึกไม่ได้");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void loadData(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  function resetForm() {
    setTitle("");
    setCategoryId("");
    setDifficultyId("");
    setSelectedQuestions([]);
    setEditingId(undefined);
    setNotice("");
    setError("");
  }

  function editSet(trainingSet: TrainingSet) {
    setEditingId(trainingSet.setId);
    setTitle(trainingSet.title);
    setCategoryId(String(trainingSet.categoryId));
    setDifficultyId(String(trainingSet.difficultyId));
    setSelectedQuestions(
      [...(trainingSet.setQuestions ?? [])]
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .map((item) => item.questionId),
    );
    setNotice("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toggleQuestion(questionId: number) {
    setSelectedQuestions((current) =>
      current.includes(questionId)
        ? current.filter((value) => value !== questionId)
        : [...current, questionId],
    );
  }

  async function saveSet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedQuestions.length) {
      setError("เลือกคำถามอย่างน้อย 1 ข้อ");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    const body = {
      title: title.trim(),
      categoryId: Number(categoryId),
      difficultyId: Number(difficultyId),
      isStandardAssessment: false,
      questions: selectedQuestions.map((questionId, index) => ({
        questionId,
        orderIndex: index + 1,
      })),
    };
    try {
      const response = await fetch(
        editingId ? `/api/v1/training-sets/${editingId}` : "/api/v1/training-sets",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!response.ok) throw new Error(await responseError(response));
      resetForm();
      setNotice(editingId ? "บันทึกการแก้ไขชุดแบบฝึกแล้ว" : "สร้างชุดแบบฝึกแล้ว");
      await loadData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "บันทึกชุดแบบฝึกไม่ได้");
    } finally {
      setSaving(false);
    }
  }

  async function deleteSet(trainingSet: TrainingSet) {
    if (!window.confirm(`ยืนยันนำชุด “${trainingSet.title}” ออกจากรายการ?`)) return;
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/v1/training-sets/${trainingSet.setId}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error(await responseError(response));
      setNotice("นำชุดแบบฝึกออกแล้ว");
      await loadData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "ลบชุดแบบฝึกไม่ได้");
    }
  }

  return (
    <main className="min-h-dvh bg-[#F6FEFF] px-5 py-7 text-[#123232] sm:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-6">
          <h1 className="text-3xl font-bold sm:text-4xl">จัดการชุดแบบฝึก</h1>
          <p className="mt-2 text-[#557276]">จัดชุดคำถามตามหมวดและระดับความยาก</p>
          {loadError && (
            <p role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-red-800">
              โหลดข้อมูลชุดแบบฝึกไม่ได้: {loadError}
            </p>
          )}
        </header>

        <form
          onSubmit={saveSet}
          className="mb-8 grid gap-5 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#D7EFF0] sm:p-7"
        >
          <h2 className="text-2xl font-bold">
            {editingId ? `แก้ไขชุดแบบฝึก ${editingId}` : "สร้างชุดแบบฝึก"}
          </h2>
          <label className="grid gap-2 font-semibold">
            ชื่อชุดแบบฝึก
            <input
              className={inputClass}
              required
              maxLength={255}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2 font-semibold">
              หมวดแบบฝึก
              <select
                className={inputClass}
                required
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
              >
                <option value="">เลือกหมวด</option>
                {categories.map((category) => (
                  <option key={category.categoryId} value={category.categoryId}>
                    {category.categoryName}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-2 font-semibold">
              ระดับความยาก
              <select
                className={inputClass}
                required
                value={difficultyId}
                onChange={(event) => setDifficultyId(event.target.value)}
              >
                <option value="">เลือกระดับ</option>
                {difficulties.map((difficulty) => (
                  <option key={difficulty.difficultyId} value={difficulty.difficultyId}>
                    {difficulty.difficultyName}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <fieldset className="grid gap-3">
            <legend className="font-semibold">
              เลือกคำถาม ({selectedQuestions.length} ข้อ)
            </legend>
            {loading ? (
              <p role="status" className="rounded-xl bg-[#F6FEFF] p-4 text-[#557276]">
                กำลังโหลดคำถาม…
              </p>
            ) : loadError ? (
              <p className="rounded-xl bg-[#F6FEFF] p-4 text-[#557276]">
                ไม่สามารถแสดงรายการคำถามได้
              </p>
            ) : questions.length === 0 ? (
              <p className="rounded-xl bg-[#F6FEFF] p-4 text-[#557276]">
                ยังไม่มีคำถาม กรุณาเพิ่มคำถามในคลังก่อน
              </p>
            ) : (
              <div className="max-h-80 overflow-y-auto rounded-xl border border-[#D7EFF0]">
                {questions.map((question) => (
                  <label
                    key={question.questionId}
                    className="flex items-start gap-3 border-b border-[#E5F0EB] p-3 last:border-0"
                  >
                    <input
                      type="checkbox"
                      checked={selectedQuestions.includes(question.questionId)}
                      onChange={() => toggleQuestion(question.questionId)}
                      className="mt-1 h-5 w-5 accent-[#1FA89C]"
                    />
                    <span>
                      <span className="font-semibold">ข้อ {question.questionId}</span>
                      <span className="ml-2 text-sm text-[#557276]">
                        {questionLabel(question)}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{error}</p>}
          {notice && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-emerald-800">{notice}</p>}
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving || loading || Boolean(loadError)}
              className="min-h-12 rounded-full bg-[#1FA89C] px-6 font-bold text-white disabled:opacity-60"
            >
              {saving ? "กำลังบันทึก…" : editingId ? "บันทึกชุดแบบฝึก" : "สร้างชุดแบบฝึก"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="min-h-12 rounded-full border border-[#CDEEEF] px-6 font-semibold"
              >
                ยกเลิกการแก้ไข
              </button>
            )}
          </div>
        </form>

        <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#D7EFF0] sm:p-7">
          <h2 className="text-2xl font-bold">ชุดแบบฝึกทั้งหมด</h2>
          {loading ? (
            <p role="status" className="mt-5">กำลังโหลด…</p>
          ) : loadError ? (
            <p className="mt-5 text-[#557276]">รายการชุดแบบฝึกไม่พร้อมใช้งาน</p>
          ) : sets.length === 0 ? (
            <p className="mt-5 text-[#557276]">ยังไม่มีชุดแบบฝึก</p>
          ) : (
            <ul className="mt-5 divide-y divide-[#E5F0EB]">
              {sets.map((trainingSet) => (
                <li key={trainingSet.setId} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div>
                    <p className="font-bold">{trainingSet.title}</p>
                    <p className="mt-1 text-sm text-[#557276]">
                      {trainingSet.category?.categoryName ?? "ไม่ระบุหมวด"} ·{" "}
                      {trainingSet.difficultyLevel?.difficultyName ?? "ไม่ระบุระดับ"} ·{" "}
                      {trainingSet.setQuestions?.length ?? 0} ข้อ
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => editSet(trainingSet)}
                      className="min-h-10 rounded-full border border-[#CDEEEF] px-4 font-semibold"
                    >
                      แก้ไข
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteSet(trainingSet)}
                      className="min-h-10 rounded-full bg-[#FFF1F3] px-4 font-semibold text-[#B42318]"
                    >
                      ลบ
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
