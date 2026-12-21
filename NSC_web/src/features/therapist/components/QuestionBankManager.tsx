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
  difficultyId: number | null;
  namingQuestions?: Record<string, unknown>[];
  comprehensionImageQuestions?: Record<string, unknown>[];
  ComprehensionQuestion?: Record<string, unknown>[];
  repetitionQuestions?: Record<string, unknown>[];
  spontaneousQuestions?: Record<string, unknown>[];
};

type FormField = {
  name: string;
  label: string;
  required?: boolean;
  boolean?: boolean;
};

const questionTypes: { value: QuestionType; label: string }[] = [
  { value: "NAMING", label: "เรียกชื่อภาพ" },
  { value: "COMPREHENSION_IMAGE", label: "เข้าใจจากภาพ" },
  { value: "COMPREHENSION", label: "เข้าใจคำถาม" },
  { value: "REPETITION", label: "พูดตาม" },
  { value: "SPONTANEOUS", label: "พูดตอบ" },
];

const fieldsByType: Record<QuestionType, FormField[]> = {
  NAMING: [
    { name: "correctAnswer", label: "คำตอบ", required: true },
    { name: "correctAnswerVoiceUrl", label: "URL เสียงคำตอบ", required: true },
    { name: "imageUrl", label: "URL รูปภาพ", required: true },
    { name: "hint1Text", label: "คำใบ้ที่ 1", required: true },
    { name: "hint1VoiceUrl", label: "URL เสียงคำใบ้ที่ 1", required: true },
    { name: "hint2Text", label: "คำใบ้ที่ 2", required: true },
    { name: "hint2VoiceUrl", label: "URL เสียงคำใบ้ที่ 2", required: true },
  ],
  COMPREHENSION_IMAGE: [
    { name: "questionText", label: "ข้อความโจทย์", required: true },
    { name: "questionVoiceUrl", label: "URL เสียงโจทย์", required: true },
    { name: "correctImageUrl", label: "URL ภาพคำตอบที่ถูก", required: true },
    { name: "wrongImageUrl1", label: "URL ภาพตัวเลือกผิด 1", required: true },
    { name: "wrongImageUrl2", label: "URL ภาพตัวเลือกผิด 2", required: true },
  ],
  COMPREHENSION: [
    { name: "questionText", label: "ข้อความโจทย์", required: true },
    { name: "questionVoiceUrl", label: "URL เสียงโจทย์", required: true },
    { name: "correctAnswer", label: "คำตอบที่ถูก", required: true, boolean: true },
    { name: "customCondition", label: "เงื่อนไขการตรวจคำตอบ" },
  ],
  REPETITION: [
    { name: "text", label: "ข้อความให้พูดตาม", required: true },
    { name: "textVoiceUrl", label: "URL เสียงโจทย์", required: true },
  ],
  SPONTANEOUS: [
    { name: "questionText", label: "ข้อความโจทย์", required: true },
    { name: "questionVoiceUrl", label: "URL เสียงโจทย์", required: true },
    { name: "correctAnswer", label: "คำตอบอ้างอิง" },
    { name: "correctAnswerVoiceUrl", label: "URL เสียงคำตอบ" },
    { name: "customCondition", label: "เงื่อนไขการตรวจคำตอบ" },
  ],
};

const detailProperty: Record<
  QuestionType,
  keyof Pick<
    QuestionRecord,
    | "namingQuestions"
    | "comprehensionImageQuestions"
    | "ComprehensionQuestion"
    | "repetitionQuestions"
    | "spontaneousQuestions"
  >
> = {
  NAMING: "namingQuestions",
  COMPREHENSION_IMAGE: "comprehensionImageQuestions",
  COMPREHENSION: "ComprehensionQuestion",
  REPETITION: "repetitionQuestions",
  SPONTANEOUS: "spontaneousQuestions",
};

const inputClass =
  "w-full rounded-xl border border-[#D7EFF0] bg-white px-4 py-3 text-[#123232] outline-none focus:border-[#1FA89C] focus:ring-4 focus:ring-[#1FA89C]/15";

async function getErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: string; details?: string[] };
    return body.details?.join(" ") || body.error || "ดำเนินการไม่สำเร็จ";
  } catch {
    return "ดำเนินการไม่สำเร็จ";
  }
}

function getDetail(record: QuestionRecord): Record<string, unknown> {
  return record[detailProperty[record.questionType]]?.[0] ?? {};
}

function questionLabel(record: QuestionRecord): string {
  const detail = getDetail(record);
  const label = [
    detail.correctAnswer,
    detail.questionText,
    detail.text,
  ].find((value) => typeof value === "string" && value.trim());
  return typeof label === "string" ? label : "ไม่มีข้อความโจทย์";
}

export default function QuestionBankManager() {
  const [questions, setQuestions] = useState<QuestionRecord[]>([]);
  const [type, setType] = useState<QuestionType>("NAMING");
  const [values, setValues] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<number>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadQuestions() {
    setLoading(true);
    setLoadError("");
    try {
      const response = await fetch("/api/v1/questions");
      if (!response.ok) throw new Error(await getErrorMessage(response));
      const body = (await response.json()) as { data: QuestionRecord[] };
      setQuestions(body.data);
    } catch (caught) {
      setQuestions([]);
      setLoadError(caught instanceof Error ? caught.message : "โหลดคลังคำถามไม่ได้");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void loadQuestions(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  function resetForm(nextType: QuestionType = "NAMING") {
    setType(nextType);
    setValues({});
    setEditingId(undefined);
    setError("");
    setNotice("");
  }

  function editQuestion(record: QuestionRecord) {
    const detail = getDetail(record);
    setType(record.questionType);
    setEditingId(record.questionId);
    setValues(
      Object.fromEntries(
        fieldsByType[record.questionType].map(({ name }) => [
          name,
          detail[name] === undefined || detail[name] === null
            ? ""
            : String(detail[name]),
        ]),
      ),
    );
    setNotice("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      type === "SPONTANEOUS" &&
      !values.correctAnswer?.trim() &&
      !values.customCondition?.trim()
    ) {
      setError("ระบุคำตอบอ้างอิงหรือเงื่อนไขการตรวจคำตอบอย่างน้อยหนึ่งอย่าง");
      return;
    }
    if (
      type === "SPONTANEOUS" &&
      values.correctAnswer?.trim() &&
      !values.correctAnswerVoiceUrl?.trim()
    ) {
      setError("กรุณาระบุ URL เสียงคำตอบ เมื่อกำหนดคำตอบอ้างอิง");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");

    const body: Record<string, string | number | boolean | null> = {
      questionType: type,
      ...Object.fromEntries(
        Object.entries(values).filter(([, value]) => value.trim() !== ""),
      ),
    };
    if (type === "COMPREHENSION") {
      body.correctAnswer = values.correctAnswer === "true";
    }
    try {
      const response = await fetch(
        editingId
          ? `/api/v1/questions?questionId=${editingId}`
          : "/api/v1/questions",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!response.ok) throw new Error(await getErrorMessage(response));
      resetForm(type);
      setNotice(editingId ? "บันทึกการแก้ไขแล้ว" : "เพิ่มคำถามแล้ว");
      await loadQuestions();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "บันทึกคำถามไม่ได้");
    } finally {
      setSaving(false);
    }
  }

  async function deleteQuestion(questionId: number) {
    if (!window.confirm(`ยืนยันลบคำถามข้อ ${questionId}?`)) return;
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/v1/questions?questionId=${questionId}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error(await getErrorMessage(response));
      setNotice("ลบคำถามแล้ว");
      await loadQuestions();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "ลบคำถามไม่ได้");
    }
  }

  return (
    <main className="min-h-dvh bg-[#F6FEFF] px-5 py-7 text-[#123232] sm:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-6">
          <h1 className="text-3xl font-bold sm:text-4xl">จัดการคลังคำถาม</h1>
          <p className="mt-2 text-[#557276]">เพิ่ม แก้ไข หรือนำคำถามออกจากคลัง</p>
        </header>

        <form
          onSubmit={saveQuestion}
          className="mb-8 grid gap-5 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#D7EFF0] sm:p-7"
        >
          <h2 className="text-2xl font-bold">
            {editingId ? `แก้ไขคำถามข้อ ${editingId}` : "เพิ่มคำถาม"}
          </h2>
          <label className="grid gap-2 font-semibold">
            ประเภทคำถาม
            <select
              className={inputClass}
              value={type}
              disabled={Boolean(editingId)}
              onChange={(event) => {
                setType(event.target.value as QuestionType);
                setValues({});
              }}
            >
              {questionTypes.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            {fieldsByType[type].map((field) => (
              <label key={field.name} className="grid gap-2 font-semibold">
                {field.label}
                {field.boolean ? (
                  <select
                    className={inputClass}
                    required={field.required}
                    value={values[field.name] ?? ""}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        [field.name]: event.target.value,
                      }))
                    }
                  >
                    <option value="">เลือกคำตอบ</option>
                    <option value="true">ใช่</option>
                    <option value="false">ไม่ใช่</option>
                  </select>
                ) : (
                  <input
                    className={inputClass}
                    required={
                      field.required &&
                      !(type === "SPONTANEOUS" && field.name === "correctAnswer")
                    }
                    type="text"
                    value={values[field.name] ?? ""}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        [field.name]: event.target.value,
                      }))
                    }
                  />
                )}
              </label>
            ))}
          </div>
          {type === "SPONTANEOUS" && (
            <p className="text-sm text-[#557276]">
              ต้องระบุคำตอบอ้างอิง หรือเงื่อนไขการตรวจคำตอบอย่างน้อยหนึ่งอย่าง
            </p>
          )}
          {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{error}</p>}
          {notice && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-emerald-800">{notice}</p>}
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="min-h-12 rounded-full bg-[#1FA89C] px-6 font-bold text-white disabled:opacity-60"
            >
              {saving ? "กำลังบันทึก…" : editingId ? "บันทึกการแก้ไข" : "เพิ่มคำถาม"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => resetForm(type)}
                className="min-h-12 rounded-full border border-[#CDEEEF] px-6 font-semibold"
              >
                ยกเลิกการแก้ไข
              </button>
            )}
          </div>
        </form>

        <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#D7EFF0] sm:p-7">
          <h2 className="text-2xl font-bold">คำถามในคลัง</h2>
          {loading ? (
            <p role="status" className="mt-5">กำลังโหลด…</p>
          ) : loadError ? (
            <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-red-800">
              โหลดคลังคำถามไม่ได้: {loadError}
            </p>
          ) : questions.length === 0 ? (
            <p className="mt-5 text-[#557276]">ยังไม่มีคำถามในคลัง</p>
          ) : (
            <ul className="mt-5 divide-y divide-[#E5F0EB]">
              {questions.map((record) => (
                <li key={record.questionId} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <p className="font-bold">
                      ข้อ {record.questionId} · {questionTypes.find((item) => item.value === record.questionType)?.label}
                    </p>
                    <p className="mt-1 break-words text-sm text-[#557276]">
                      {questionLabel(record)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => editQuestion(record)}
                      className="min-h-10 rounded-full border border-[#CDEEEF] px-4 font-semibold"
                    >
                      แก้ไข
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteQuestion(record.questionId)}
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
