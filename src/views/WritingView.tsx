import React, { useState, useEffect, useMemo } from 'react';
import {
  PenLine,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Volume2,
  Eye,
  Save,
  Check,
  Trash2,
} from 'lucide-react';
import { IconVerified } from '../components/icons/SonaIcons';
import { cn } from '../lib/utils';
import { A1_READ_WRITE } from '../data/readWrite';
import { BASIC_LESSONS, INTERMEDIATE_LESSONS } from '../data/lessons';
import { analyzeWriting } from '../lib/writingAnalyzer';
import { speakText } from '../lib/ttsEngine';
import { useLearningStore } from '../store/useLearningStore';
import { useToast } from '../components/lucian/LucianToastProvider';
import { Pagination } from '../components/Pagination';

type WritingTab = 'guided' | 'journal';
const PROMPTS_PER_PAGE = 12;
const JOURNAL_PER_PAGE = 12;

interface GuidedPromptItem {
  id: string;
  source: 'a1' | 'topic';
  title: string;
  subtitle: string;
  modelParagraph?: string;
  sentenceFrames: string[];
  targetPhrases: string[];
  checklist: string[];
  minWords: number;
  lessonId?: string;
}

interface WritingViewProps {
  initialPromptId?: string | null;
}

export const WritingView: React.FC<WritingViewProps> = ({ initialPromptId }) => {
  const { state, saveWritingEntry, deleteWritingEntry } = useLearningStore();
  const { showToast } = useToast();
  const [tab, setTab] = useState<WritingTab>('guided');

  // Build full guided prompt catalog (12 A1 + 48 Basic/Intermediate topic prompts)
  const allPrompts = useMemo<GuidedPromptItem[]>(() => {
    const a1: GuidedPromptItem[] = A1_READ_WRITE.map((u) => ({
      id: u.writingPrompt.id,
      source: 'a1',
      title: `Unit ${u.unit}: ${u.writingPrompt.title}`,
      subtitle: u.grammarSummary.title,
      modelParagraph: u.writingPrompt.modelParagraph,
      sentenceFrames: u.writingPrompt.sentenceFrames,
      targetPhrases: [],
      checklist: u.writingPrompt.checklist,
      minWords: u.writingPrompt.minWords,
      lessonId: u.lessonId,
    }));

    const topics: GuidedPromptItem[] = [...BASIC_LESSONS, ...INTERMEDIATE_LESSONS].map((l) => ({
      id: `write-topic-${l.id}`,
      source: 'topic',
      title: l.title,
      subtitle: `Viết đoạn ngắn dùng từ vựng bài ${l.track === 'basic' ? 'Nghe Cơ bản' : 'Hội thoại Trung cấp'} #${l.order}`,
      sentenceFrames: [
        'In my opinion, ...',
        'For example, ...',
        'I think that ... because ...',
      ],
      targetPhrases: l.keyPhrases.slice(0, 6).map((k) => k.phrase),
      checklist: [
        'Sử dụng ít nhất 3 cụm từ gợi ý của bài học',
        'Viết ít nhất 40 từ (3–5 câu)',
        'Kiểm tra viết hoa đầu câu và dấu chấm cuối câu',
      ],
      minWords: 40,
      lessonId: l.id,
    }));

    return [...a1, ...topics];
  }, []);

  const [promptSourceFilter, setPromptSourceFilter] = useState<'a1' | 'topic'>('a1');
  const [promptPage, setPromptPage] = useState(1);
  const [journalPage, setJournalPage] = useState(1);
  const [selectedPromptId, setSelectedPromptId] = useState<string>(initialPromptId || allPrompts[0].id);
  const [draft, setDraft] = useState('');
  const [writeErr, setWriteErr] = useState<string | null>(null);
  const [showModel, setShowModel] = useState(false);
  const [checkedRubric, setCheckedRubric] = useState<Record<number, boolean>>({});
  const [savedToast, setSavedToast] = useState<string | null>(null);

  useEffect(() => {
    if (initialPromptId) {
      const nextSource = initialPromptId.startsWith('write-topic-') ? 'topic' : 'a1';
      setSelectedPromptId(initialPromptId);
      setTab('guided');
      setPromptSourceFilter(nextSource);
      const list = allPrompts.filter((p) => p.source === nextSource);
      const idx = list.findIndex((p) => p.id === initialPromptId);
      if (idx >= 0) {
        setPromptPage(Math.floor(idx / PROMPTS_PER_PAGE) + 1);
      }
    }
  }, [initialPromptId, allPrompts]);

  const activePrompt = allPrompts.find((p) => p.id === selectedPromptId) || allPrompts[0];

  useEffect(() => {
    const existing = state.writingEntries[activePrompt.id];
    setDraft(existing?.content || '');
    setShowModel(false);
    setCheckedRubric({});
    setSavedToast(null);
  }, [activePrompt.id, state.writingEntries]);

  const analysis = useMemo(
    () => analyzeWriting(draft, activePrompt.targetPhrases, activePrompt.minWords),
    [draft, activePrompt]
  );

  const handleSaveDraft = () => {
    const trimmed = draft.trim();
    if (analysis.wordCount < 5) {
      setWriteErr('Hãy viết ít nhất 5 từ trước khi lưu vào Nhật ký nhé!');
      return;
    }
    if (trimmed.length > 3000) {
      setWriteErr('Bài viết tối đa 3.000 ký tự.');
      return;
    }
    setWriteErr(null);
    saveWritingEntry({
      id: activePrompt.id,
      promptId: activePrompt.id,
      title: activePrompt.title,
      content: trimmed,
      wordCount: analysis.wordCount,
      usedPhrases: analysis.usedPhrases,
      updatedAt: Date.now(),
      lessonId: activePrompt.lessonId,
    });
    setSavedToast('Đã lưu bài viết vào Nhật ký!');
    showToast('Đã lưu bài viết vào Nhật ký!');
    setTimeout(() => setSavedToast(null), 3000);
  };

  const filteredPrompts = allPrompts.filter((p) => p.source === promptSourceFilter);
  const promptTotalPages = Math.max(1, Math.ceil(filteredPrompts.length / PROMPTS_PER_PAGE));
  const safePromptPage = Math.min(promptPage, promptTotalPages);
  const paginatedPrompts = filteredPrompts.slice(
    (safePromptPage - 1) * PROMPTS_PER_PAGE,
    safePromptPage * PROMPTS_PER_PAGE
  );

  const savedEntries = Object.values(state.writingEntries).sort((a, b) => b.updatedAt - a.updatedAt);
  const journalTotalPages = Math.max(1, Math.ceil(savedEntries.length / JOURNAL_PER_PAGE));
  const safeJournalPage = Math.min(journalPage, journalTotalPages);
  const paginatedEntries = savedEntries.slice(
    (safeJournalPage - 1) * JOURNAL_PER_PAGE,
    safeJournalPage * JOURNAL_PER_PAGE
  );

  return (
    <div className="space-y-5" data-testid="writing-view">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#171B1E] dark:text-[#F1EFEA] tracking-tight">
            Luyện viết &amp; Nhật ký (Writing)
          </h1>
          <p className="text-sm text-[#6B7178] dark:text-slate-400 mt-1">
            Viết đoạn văn theo khung mẫu có chấm tự động và lưu trữ lại trong Nhật ký cá nhân.
          </p>
        </div>
        <span className="px-3.5 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-xs font-bold text-indigo-700 dark:text-indigo-300 self-start whitespace-nowrap">
          Đã lưu {savedEntries.length} bài viết
        </span>
      </div>

      {/* Strictly 2 Tabs */}
      <div className="sona-surface flex flex-wrap gap-1.5 p-1.5 rounded-2xl border border-[#E4E0D8] dark:border-[#232836]">
        {(
          [
            ['guided', '1. Viết đoạn văn khung mẫu (60 đề)', PenLine],
            ['journal', `2. Nhật ký bài viết (${savedEntries.length})`, BookOpen],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            data-testid={`writing-tab-${id}`}
            className={cn(
              'flex-1 min-w-[180px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer',
              tab === id
                ? 'bg-[#0F4C45] text-white shadow-xs'
                : 'text-[#4C5258] dark:text-slate-400 hover:bg-[#F0EDE6] dark:hover:bg-[#1C212C]'
            )}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {label}
          </button>
        ))}
      </div>

      {/* ================== TAB 1: GUIDED WRITING ================== */}
      {tab === 'guided' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <aside className="sona-surface rounded-2xl border border-[#E4E0D8] dark:border-[#232836] p-3 space-y-3 max-h-[680px] flex flex-col">
            <div className="flex gap-1 bg-[#F0EDE6] dark:bg-[#1C212C] p-1 rounded-xl">
              <button
                onClick={() => {
                  setPromptSourceFilter('a1');
                  setPromptPage(1);
                }}
                className={cn(
                  'flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer',
                  promptSourceFilter === 'a1'
                    ? 'bg-white dark:bg-[#101319] text-[#0F4C45] dark:text-teal-300 shadow-xs'
                    : 'text-slate-500'
                )}
              >
                A1 Khung mẫu (12)
              </button>
              <button
                onClick={() => {
                  setPromptSourceFilter('topic');
                  setPromptPage(1);
                }}
                className={cn(
                  'flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer',
                  promptSourceFilter === 'topic'
                    ? 'bg-white dark:bg-[#101319] text-[#0F4C45] dark:text-teal-300 shadow-xs'
                    : 'text-slate-500'
                )}
              >
                Theo bài nghe (48)
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {paginatedPrompts.map((p) => {
                const active = p.id === activePrompt.id;
                const saved = Boolean(state.writingEntries[p.id]);
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelectedPromptId(p.id)}
                    className={cn(
                      'w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2',
                      active
                        ? 'bg-[#E9F2F0] dark:bg-teal-950/50 border-[#0F766E] text-[#0F4C45] dark:text-teal-200'
                        : 'border-transparent hover:bg-[#F6F4EF] dark:hover:bg-[#191E28]'
                    )}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{p.title}</div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">{p.subtitle}</div>
                    </div>
                    {saved && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <Pagination
              compact
              scrollToTop={false}
              currentPage={safePromptPage}
              totalItems={filteredPrompts.length}
              pageSize={PROMPTS_PER_PAGE}
              itemLabel="đề viết"
              onPageChange={setPromptPage}
            />
          </aside>

          <div className="lg:col-span-2 sona-surface rounded-2xl border border-[#E4E0D8] dark:border-[#232836] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#EAE6DE] dark:border-[#232836]">
              <div>
                <h2 className="font-display font-extrabold text-xl text-[#171B1E] dark:text-[#F1EFEA]">
                  {activePrompt.title}
                </h2>
                <p className="text-xs text-[#6B7178] mt-0.5">{activePrompt.subtitle}</p>
              </div>
              {activePrompt.modelParagraph && (
                <button
                  onClick={() => setShowModel((v) => !v)}
                  className="px-3 py-1.5 rounded-xl bg-[#FDF3E7] dark:bg-amber-950/50 text-[#9A5B13] dark:text-amber-300 border border-[#F2D5AF] dark:border-amber-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" /> {showModel ? 'Ẩn bài mẫu' : 'Xem bài mẫu'}
                </button>
              )}
            </div>

            {showModel && activePrompt.modelParagraph && (
              <div className="rounded-xl bg-[#FDF3E7]/70 dark:bg-amber-950/30 border border-[#F2D5AF] dark:border-amber-800/50 p-4 text-sm text-[#3B2A14] dark:text-slate-200 italic leading-relaxed">
                <div className="text-[11px] font-bold not-italic text-[#9A5B13] dark:text-amber-300 uppercase mb-1">
                  Bài mẫu tham khảo
                </div>
                "{activePrompt.modelParagraph}"
              </div>
            )}

            {activePrompt.sentenceFrames.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                  Khung câu gợi ý (bấm để chèn vào bài viết)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activePrompt.sentenceFrames.map((fr, i) => (
                    <button
                      key={i}
                      onClick={() => setDraft((prev) => (prev ? `${prev} ${fr}` : fr))}
                      className="px-2.5 py-1 rounded-lg bg-[#F0EDE6] dark:bg-[#1C212C] hover:bg-[#E9F2F0] dark:hover:bg-teal-950/60 text-xs font-medium text-[#374151] dark:text-slate-200 cursor-pointer transition-colors"
                    >
                      + {fr}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activePrompt.targetPhrases.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                  Cụm từ mục tiêu ({analysis.usedPhrases.length}/{activePrompt.targetPhrases.length} đã dùng)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activePrompt.targetPhrases.map((tp) => {
                    const used = analysis.usedPhrases.includes(tp);
                    return (
                      <span
                        key={tp}
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-xs font-bold border flex items-center gap-1 transition-all',
                          used
                            ? 'bg-emerald-100 dark:bg-emerald-900/60 border-emerald-400 text-emerald-800 dark:text-emerald-200'
                            : 'bg-[#FAF9F6] dark:bg-[#191E28] border-[#E4E0D8] dark:border-[#262D3B] text-[#4C5258] dark:text-slate-300'
                        )}
                      >
                        {used && <Check className="w-3 h-3" />}
                        {tp}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <textarea
              rows={7}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              data-testid="writing-editor"
              placeholder="Bắt đầu viết đoạn văn tiếng Anh của bạn tại đây..."
              className="w-full rounded-2xl border-2 border-[#E4E0D8] dark:border-[#262D3B] focus:border-[#0F766E] bg-[#FAF9F6] dark:bg-[#0B0D11] p-4 text-[15px] leading-relaxed outline-none transition-all resize-y"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs font-bold">
                <span className={cn(analysis.wordCount >= activePrompt.minWords ? 'text-emerald-600' : 'text-slate-500')}>
                  {analysis.wordCount} / {activePrompt.minWords} từ
                </span>
                <span className="text-slate-400">{analysis.sentenceCount} câu</span>
                <span className="px-2 py-0.5 rounded-full bg-[#E9F2F0] dark:bg-teal-950/60 text-[#0F4C45] dark:text-teal-300">
                  Điểm tự động: {analysis.score}%
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => draft.trim() && speakText(draft, { rate: 0.9 })}
                  disabled={!draft.trim()}
                  className="px-3.5 py-2 rounded-xl bg-[#F0EDE6] dark:bg-[#1C212C] hover:bg-[#E4E0D8] dark:hover:bg-[#262D3B] disabled:opacity-40 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Nghe lại bài viết
                </button>
                <button
                  onClick={handleSaveDraft}
                  disabled={!draft.trim()}
                  data-testid="writing-save-btn"
                  className="px-4 py-2 rounded-xl bg-[#0F4C45] hover:bg-[#0D403A] disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> Lưu bài viết
                </button>
              </div>
            </div>

            {writeErr && (
              <div className="text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" /> {writeErr}
              </div>
            )}
            {savedToast && (
              <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> {savedToast}
              </div>
            )}

            {draft.trim().length > 0 && (
              <div className="rounded-xl bg-[#FAF9F6] dark:bg-[#191E28] border border-[#EAE6DE] dark:border-[#262D3B] p-4 space-y-2">
                <div className="text-xs font-bold text-[#4C5258] dark:text-slate-300 flex items-center gap-1.5">
                  <IconVerified size={15} className="text-[#0F766E] dark:text-teal-400" />
                  Gợi ý kiểm tra nhanh (Ngữ pháp &amp; Chính tả cơ bản)
                </div>
                {analysis.issues.length === 0 ? (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                    Không phát hiện lỗi viết hoa, dấu câu hay ngữ pháp cơ bản nào.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-amber-800 dark:text-amber-300">
                    {analysis.issues.map((iss, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-500" />
                        <span>
                          {iss.message}
                          {iss.snippet && (
                            <code className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/50 font-mono text-[11px]">
                              {iss.snippet}
                            </code>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="pt-2 border-t border-[#EAE6DE] dark:border-[#232836] space-y-2">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                Checklist tự kiểm tra
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {activePrompt.checklist.map((item, idx) => (
                  <label key={idx} className="flex items-center gap-2 text-xs text-[#4C5258] dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(checkedRubric[idx])}
                      onChange={(e) => setCheckedRubric((p) => ({ ...p, [idx]: e.target.checked }))}
                      className="rounded accent-[#0F766E]"
                    />
                    {item}
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================== TAB 2: SAVED JOURNAL ================== */}
      {tab === 'journal' && (
        <div className="space-y-3">
          {savedEntries.length === 0 ? (
            <div className="sona-surface rounded-3xl border border-dashed border-[#D6D1C7] dark:border-[#2A3140] p-12 text-center space-y-2">
              <PenLine className="w-10 h-10 text-slate-300 mx-auto" />
              <div className="font-display font-bold text-[#4C5258] dark:text-slate-300">
                Bạn chưa lưu bài viết nào
              </div>
              <p className="text-xs text-[#6B7178]">
                Chuyển sang tab "Viết đoạn văn khung mẫu" để viết và lưu bài đầu tiên!
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {paginatedEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="sona-surface rounded-2xl border border-[#E4E0D8] dark:border-[#232836] p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-display font-bold text-base text-[#171B1E] dark:text-[#F1EFEA]">
                        {entry.title}
                      </h4>
                      <div className="text-[11px] text-slate-400">
                        {new Date(entry.updatedAt).toLocaleDateString('vi-VN')} • {entry.wordCount} từ
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => speakText(entry.content, { rate: 0.9 })}
                        className="p-2 rounded-lg bg-[#E9F2F0] dark:bg-teal-950/60 text-[#0F766E] dark:text-teal-400 cursor-pointer"
                        title="Nghe lại bài viết"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          setSelectedPromptId(entry.promptId);
                          setPromptSourceFilter(entry.promptId.startsWith('write-topic-') ? 'topic' : 'a1');
                          setTab('guided');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#F0EDE6] dark:bg-[#1C212C] text-xs font-bold cursor-pointer"
                      >
                        Sửa lại
                      </button>
                      <button
                        onClick={() => deleteWritingEntry(entry.promptId)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                        title="Xóa"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-[#374151] dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {entry.content}
                  </p>
                </div>
              ))}
              <Pagination
                currentPage={safeJournalPage}
                totalItems={savedEntries.length}
                pageSize={JOURNAL_PER_PAGE}
                itemLabel="bài viết"
                onPageChange={setJournalPage}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
