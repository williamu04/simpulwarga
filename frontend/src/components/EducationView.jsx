import React, { useEffect, useState } from "react";
import { BookOpen, CheckSquare, Square, Award, ShieldCheck } from "lucide-react";
import { apiFetch } from "../api";

const QUIZ_QUESTIONS = [
  {
    q: "Sumber informasi status gunung api yang resmi di Indonesia adalah?",
    opts: ["Media sosial anonim", "MAGMA Indonesia, PVMBG (Badan Geologi)", "Ramalan cuaca non-resmi"],
    ans: 1,
  },
  {
    q: "Saat status naik ke Level III (Siaga), ke mana warga harus menuju?",
    opts: ["Menuju puncak untuk melihat kawah", "Titik Kumpul Aman di luar zona KRB aktif", "Bertahan di lembah sungai berhulu puncak"],
    ans: 1,
  },
  {
    q: "Perlengkapan utama untuk melindungi pernapasan saat hujan abu vulkanik adalah?",
    opts: ["Masker N95 / masker medis & kacamata pelindung", "Payung kertas biasa", "Tidak perlu pelindung apa pun"],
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

  const score = QUIZ_QUESTIONS.reduce((acc, item, idx) => acc + (answers[idx] === item.ans ? 1 : 0), 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Guides */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-sky-400" />
            Modul Edukasi Kebencanaan Lereng Gunung Lawu
          </h2>
          {modules
            .filter((m) => m.category !== "TAS_SIAGA")
            .map((m) => (
              <div key={m.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">{m.title}</h3>
                  <span className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                    {m.category}
                  </span>
                </div>
                <div className="text-xs text-slate-300 whitespace-pre-line leading-relaxed">{m.content_md}</div>
              </div>
            ))}
        </div>
      </div>

      {/* Checklist & Quiz */}
      <div className="lg:col-span-5 space-y-4">
        {/* Interactive Tas Siaga Bencana */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Checklist Tas Siaga Bencana
            </h3>
            <span className="text-xs font-bold text-emerald-300">
              {checkedCount}/{checklist.length} Siap
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{ width: `${checklist.length ? (checkedCount / checklist.length) * 100 : 0}%` }}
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
                  className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                    checked
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-100"
                      : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {checked ? <CheckSquare className="h-4 w-4 text-emerald-400 shrink-0" /> : <Square className="h-4 w-4 text-slate-500 shrink-0" />}
                    <span>{item.label}</span>
                  </span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">{item.priority}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quiz */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-400" />
            Kuis Kesiapsiagaan Warga & Sekolah
          </h3>
          <div className="space-y-3 text-xs">
            {QUIZ_QUESTIONS.map((item, idx) => (
              <div key={idx} className="space-y-1.5">
                <div className="font-semibold text-slate-200">{idx + 1}. {item.q}</div>
                {item.opts.map((opt, optIdx) => (
                  <label key={optIdx} className="flex items-center gap-2 cursor-pointer text-slate-300">
                    <input
                      type="radio"
                      name={`q-${idx}`}
                      checked={answers[idx] === optIdx}
                      onChange={() => setAnswers({ ...answers, [idx]: optIdx })}
                      className="accent-amber-400"
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            ))}
          </div>
          <button
            onClick={() => setSubmittedQuiz(true)}
            className="w-full rounded-xl bg-amber-400 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
          >
            Periksa Skor Kesiapsiagaan
          </button>
          {submittedQuiz && (
            <div className="rounded-xl bg-sky-500/15 border border-sky-500/40 p-3 text-xs text-sky-200">
              Skor Anda: <strong>{score} / {QUIZ_QUESTIONS.length}</strong>{" "}
              {score === QUIZ_QUESTIONS.length ? "— Siaga & Tangguh Bencana!" : "— Pelajari kembali panduan di samping."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
