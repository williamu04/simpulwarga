import React, { useEffect, useState } from "react";
import { BookOpen, CheckSquare, Square, Award, ShieldCheck } from "lucide-react";
import { apiFetch } from "../api";

const QUIZ_QUESTIONS = [
  {
    q: "Sumber informasi status gunung api yang resmi di Indonesia adalah?",
    opts: [
      "Media sosial anonim",
      "MAGMA Indonesia, PVMBG (Badan Geologi)",
      "Ramalan cuaca non-resmi",
    ],
    ans: 1,
  },
  {
    q: "Saat status naik ke Level III (Siaga), ke mana warga harus menuju?",
    opts: [
      "Menuju puncak untuk melihat kawah",
      "Titik Kumpul Aman di luar zona KRB aktif",
      "Bertahan di lembah sungai berhulu puncak",
    ],
    ans: 1,
  },
  {
    q: "Perlengkapan utama untuk melindungi pernapasan saat hujan abu vulkanik adalah?",
    opts: [
      "Masker N95 / masker medis & kacamata pelindung",
      "Payung kertas biasa",
      "Tidak perlu pelindung apa pun",
    ],
    ans: 0,
  },
];

export default function EducationView() {
  const [modules, setModules] = useState([]);
  const [checkedItems, setCheckedItems] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("simpulwarga_tas_siaga") || "{}");
    } catch {
      return {};
    }
  });
  const [answers, setAnswers] = useState({});
  const [submittedQuiz, setSubmittedQuiz] = useState(false);

  useEffect(() => {
    apiFetch("/api/education")
      .then((res) => setModules(res.modules || []))
      .catch(() => {});
  }, []);

  const toggleItem = (id) => {
    const next = { ...checkedItems, [id]: !checkedItems[id] };
    setCheckedItems(next);
    localStorage.setItem("simpulwarga_tas_siaga", JSON.stringify(next));
  };

  const tasModule = modules.find((m) => m.category === "TAS_SIAGA");
  const checklist = tasModule?.checklist_json || [];
  const checkedCount = checklist.filter((c) => checkedItems[c.id]).length;
  const pct = checklist.length ? Math.round((checkedCount / checklist.length) * 100) : 0;

  const score = QUIZ_QUESTIONS.reduce((acc, item, idx) => acc + (answers[idx] === item.ans ? 1 : 0), 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Guides */}
      <div className="lg:col-span-7 space-y-4 min-w-0">
        <div className="civic-card p-4 sm:p-5 space-y-4">
          <div className="border-b border-[#E2DDD3] pb-3">
            <h2 className="font-heading text-base font-bold text-[#1B4332] flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-[#D95D39] shrink-0" />
              Panduan Literasi Kebencanaan Lawu
            </h2>
          </div>

          {modules
            .filter((m) => m.category !== "TAS_SIAGA")
            .map((m) => (
              <article key={m.id} className="rounded-[12px] border border-[#E2DDD3] bg-[#F7F5F0]/70 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-heading text-sm font-bold text-[#1E242B]">{m.title}</h3>
                  <span className="rounded-full bg-[#1B4332] px-2.5 py-0.5 font-mono text-[10px] font-bold text-white whitespace-nowrap shrink-0">
                    {m.category}
                  </span>
                </div>
                <div className="text-xs text-[#1E242B] whitespace-pre-line leading-relaxed max-w-prose">
                  {m.content_md}
                </div>
              </article>
            ))}
        </div>
      </div>

      {/* Checklist & Quiz */}
      <div className="lg:col-span-5 space-y-4 min-w-0">
        {/* Interactive Tas Siaga Bencana */}
        <div className="civic-card p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading text-sm font-bold text-[#1B4332] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#2D6A4F] shrink-0" />
              Tas Siaga Bencana
            </h3>
            <span className="font-mono text-xs font-bold text-[#2D6A4F] whitespace-nowrap shrink-0">
              {checkedCount}/{checklist.length} ({pct}%)
            </span>
          </div>

          <div className="h-2.5 rounded-full bg-[#F7F5F0] border border-[#E2DDD3] overflow-hidden">
            <div
              className="h-full bg-[#2D6A4F] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="space-y-2 pt-1">
            {checklist.map((item) => {
              const checked = Boolean(checkedItems[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  className={`w-full min-h-[44px] flex items-center justify-between gap-2.5 rounded-[12px] border px-3.5 py-2.5 text-left text-xs transition ${
                    checked
                      ? "border-[#2D6A4F] bg-[#ECFDF5] text-[#1B4332] font-medium"
                      : "border-[#E2DDD3] bg-white text-[#1E242B] hover:bg-[#F7F5F0]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {checked ? (
                      <CheckSquare className="h-5 w-5 text-[#2D6A4F] shrink-0" />
                    ) : (
                      <Square className="h-5 w-5 text-[#525B65] shrink-0" />
                    )}
                    <span className="leading-snug">{item.label}</span>
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold whitespace-nowrap shrink-0 ${
                      item.priority === "WAJIB"
                        ? "bg-[#D95D39]/15 text-[#D95D39]"
                        : "bg-[#E2DDD3]/70 text-[#525B65]"
                    }`}
                  >
                    {item.priority}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quiz */}
        <div className="civic-card p-4 sm:p-5 space-y-3.5">
          <h3 className="font-heading text-sm font-bold text-[#1B4332] flex items-center gap-2">
            <Award className="h-4 w-4 text-[#E9A825] shrink-0" />
            Kuis Kesiapsiagaan
          </h3>
          <div className="space-y-3 text-xs">
            {QUIZ_QUESTIONS.map((item, idx) => (
              <div key={idx} className="rounded-xl bg-[#F7F5F0] border border-[#E2DDD3] p-3 space-y-1.5">
                <div className="font-heading font-semibold text-[#1E242B]">
                  {idx + 1}. {item.q}
                </div>
                {item.opts.map((opt, optIdx) => (
                  <label
                    key={optIdx}
                    className="min-h-[44px] flex items-center gap-2.5 cursor-pointer text-[#1E242B] py-1"
                  >
                    <input
                      type="radio"
                      name={`q-${idx}`}
                      checked={answers[idx] === optIdx}
                      onChange={() => setAnswers({ ...answers, [idx]: optIdx })}
                      className="h-4 w-4 accent-[#1B4332] shrink-0"
                    />
                    <span className="leading-snug">{opt}</span>
                  </label>
                ))}
              </div>
            ))}
          </div>
          <button
            onClick={() => setSubmittedQuiz(true)}
            className="w-full min-h-[44px] rounded-[12px] bg-[#1B4332] py-2.5 font-heading text-xs font-bold text-white hover:bg-[#143326] transition"
          >
            Periksa Skor
          </button>
          {submittedQuiz && (
            <div className="rounded-xl bg-[#ECFDF5] border border-[#2D6A4F]/40 p-3 text-xs text-[#1B4332]">
              Skor Anda:{" "}
              <strong className="font-mono">
                {score} / {QUIZ_QUESTIONS.length}
              </strong>{" "}
              {score === QUIZ_QUESTIONS.length
                ? "— Siaga & Tangguh Bencana!"
                : "— Pelajari kembali panduan di samping."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
