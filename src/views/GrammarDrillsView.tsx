import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, Puzzle, RotateCcw, ListChecks } from 'lucide-react';
import { cn } from '../lib/utils';
import { A1_READ_WRITE } from '../data/readWrite';
import { checkClozeAnswer } from '../lib/textDiff';
import { speakText } from '../lib/ttsEngine';
import { useLearningStore } from '../store/useLearningStore';
import { IconGrammar } from '../components/icons/SonaIcons';

type GrammarSubTab = 'grammar' | 'sentence';

export const GrammarDrillsView: React.FC = () => {
  const { state, savePracticeResult } = useLearningStore();
  const [tab, setTab] = useState<GrammarSubTab>('grammar');
  const [selectedUnitNum, setSelectedUnitNum] = useState(1);

  const unitData = A1_READ_WRITE.find((u) => u.unit === selectedUnitNum) || A1_READ_WRITE[0];

  // Fill grammar state
  const [grammarPicked, setGrammarPicked] = useState<Record<string, string>>({});
  const [grammarChecked, setGrammarChecked] = useState(false);

  // Word order state
  const [orderPlaced, setOrderPlaced] = useState<Record<string, number[]>>({});
  const [orderChecked, setOrderChecked] = useState<Record<string, boolean>>({});

  // Error correction state
  const [fixInputs, setFixInputs] = useState<Record<string, string>>({});
  const [fixErrs, setFixErrs] = useState<Record<string, string>>({});
  const [fixChecked, setFixChecked] = useState<Record<string, 'correct' | 'close' | 'wrong'>>({});
  const [fixRevealed, setFixRevealed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setGrammarPicked({});
    setGrammarChecked(false);
    setOrderPlaced({});
    setOrderChecked({});
    setFixInputs({});
    setFixErrs({});
    setFixChecked({});
    setFixRevealed({});
  }, [selectedUnitNum]);

  const handleCheckGrammar = () => {
    setGrammarChecked(true);
    const items = unitData.practice.fillGrammar;
    const correct = items.filter(
      (g) => (grammarPicked[g.id] || '').toLowerCase() === g.answer.toLowerCase()
    ).length;
    savePracticeResult(
      unitData.unit,
      'grammar',
      Math.round((correct / Math.max(1, items.length)) * 100)
    );
  };

  const handleCheckWordOrder = (id: string, tokens: string[], answer: string) => {
    const idxs = orderPlaced[id] || [];
    const built = idxs.map((i) => tokens[i]).join(' ');
    const st = checkClozeAnswer(built, answer);
    const ok = st === 'correct' || st === 'close';
    setOrderChecked((prev) => ({ ...prev, [id]: ok }));
    if (ok) {
      speakText(answer, { rate: 0.9 });
      savePracticeResult(unitData.unit, 'wordOrder', 100);
    }
  };

  const handleCheckFix = (id: string, answer: string) => {
    const val = (fixInputs[id] || '').trim();
    if (!val) {
      setFixErrs((prev) => ({ ...prev, [id]: 'Hãy gõ câu đã sửa trước khi kiểm tra!' }));
      return;
    }
    setFixErrs((prev) => {
      const cp = { ...prev };
      delete cp[id];
      return cp;
    });
    const st = checkClozeAnswer(val, answer);
    setFixChecked((prev) => ({ ...prev, [id]: st }));
    if (st === 'correct' || st === 'close') {
      savePracticeResult(unitData.unit, 'errorFix', 100);
    }
  };

  const doneGrammarUnits = Object.values(state.completedPracticeUnits).filter(
    (u) => u.grammar !== undefined
  ).length;

  return (
    <div className="space-y-5 max-w-5xl mx-auto" data-testid="grammar-view">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#171B1E] dark:text-[#F1EFEA] tracking-tight flex items-center gap-2.5">
            <IconGrammar size={27} className="text-[#0F766E] dark:text-teal-400 shrink-0" />
            Ngữ pháp &amp; Xây câu (12 Unit A1)
          </h1>
          <p className="text-sm text-[#6B7178] dark:text-slate-400 mt-1">
            Luyện phản xạ ngữ pháp theo từng Unit với 2 bài tập chính: điền từ và xếp câu / sửa lỗi.
          </p>
        </div>
        <span className="px-3.5 py-1.5 rounded-full bg-[#E9F2F0] dark:bg-teal-950/60 border border-[#0F766E]/30 text-xs font-bold text-[#0F4C45] dark:text-teal-300 self-start whitespace-nowrap">
          Đã làm: {doneGrammarUnits}/12 Unit
        </span>
      </div>

      {/* Unit Selector Strip */}
      <div className="sona-surface flex flex-wrap gap-1.5 p-2.5 rounded-2xl border border-[#E4E0D8] dark:border-[#232836]">
        {A1_READ_WRITE.map((u) => {
          const done = Boolean(state.completedPracticeUnits[u.unit]?.grammar);
          return (
            <button
              key={u.unit}
              type="button"
              onClick={() => setSelectedUnitNum(u.unit)}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center gap-1',
                selectedUnitNum === u.unit
                  ? 'bg-[#0F4C45] text-white shadow-xs'
                  : done
                    ? 'bg-[#E9F2F0] dark:bg-teal-950/50 text-[#0F4C45] dark:text-teal-300 border border-[#0F766E]/30'
                    : 'bg-[#F6F4EF] dark:bg-[#191E28] text-[#4C5258] dark:text-slate-300 hover:bg-[#EAE6DE] dark:hover:bg-[#232938]'
              )}
            >
              Unit {u.unit}
              {done && selectedUnitNum !== u.unit && <Check className="w-3 h-3" />}
            </button>
          );
        })}
      </div>

      {/* Grammar Cheat Sheet */}
      <div className="sona-surface rounded-2xl border border-[#0F766E]/25 bg-[#E9F2F0]/60 dark:bg-teal-950/30 p-4">
        <div className="font-display font-bold text-sm text-[#0F4C45] dark:text-teal-200">
          Unit {unitData.unit}: {unitData.title} — {unitData.grammarSummary.title}
        </div>
        {unitData.grammarSummary.points.length > 0 && (
          <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-1.5 text-xs text-[#31413F] dark:text-slate-300">
            {unitData.grammarSummary.points.slice(0, 4).map((pt, i) => (
              <div key={i} className="truncate">• {pt}</div>
            ))}
          </div>
        )}
      </div>

      {/* Strictly 2 Sub-tabs */}
      <div className="sona-surface flex flex-wrap gap-1.5 p-1.5 rounded-2xl border border-[#E4E0D8] dark:border-[#232836]">
        <button
          type="button"
          data-testid="grammar-tab-fill"
          onClick={() => setTab('grammar')}
          className={cn(
            'flex-1 min-w-[180px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer',
            tab === 'grammar'
              ? 'bg-[#0F4C45] text-white shadow-xs'
              : 'text-[#4C5258] dark:text-slate-400 hover:bg-[#F0EDE6] dark:hover:bg-[#1C212C]'
          )}
        >
          <ListChecks className="w-4 h-4 shrink-0" />
          1. Điền ngữ pháp ({unitData.practice.fillGrammar.length} câu)
        </button>
        <button
          type="button"
          data-testid="grammar-tab-sentence"
          onClick={() => setTab('sentence')}
          className={cn(
            'flex-1 min-w-[180px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer',
            tab === 'sentence'
              ? 'bg-[#0F4C45] text-white shadow-xs'
              : 'text-[#4C5258] dark:text-slate-400 hover:bg-[#F0EDE6] dark:hover:bg-[#1C212C]'
          )}
        >
          <Puzzle className="w-4 h-4 shrink-0" />
          2. Xếp câu &amp; Sửa lỗi ({unitData.practice.wordOrder.length + unitData.practice.errorCorrection.length} câu)
        </button>
      </div>

      {/* TAB 1: Fill-in-the-blank Grammar */}
      {tab === 'grammar' && (
        <section className="sona-surface rounded-2xl border border-[#E4E0D8] dark:border-[#232836] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-bold text-base text-[#171B1E] dark:text-[#F1EFEA]">
              Chọn đáp án ngữ pháp đúng
            </h3>
            <button
              onClick={handleCheckGrammar}
              className="px-4 py-1.5 rounded-xl bg-[#0F4C45] hover:bg-[#0D403A] text-white text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap"
            >
              Kiểm tra
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {unitData.practice.fillGrammar.map((g, idx) => {
              const picked = grammarPicked[g.id];
              const isOk = picked && picked.toLowerCase() === g.answer.toLowerCase();
              return (
                <div
                  key={g.id}
                  className="p-3.5 rounded-xl bg-[#FAF9F6] dark:bg-[#191E28] border border-[#EAE6DE] dark:border-[#262D3B] space-y-2"
                >
                  <div className="text-sm font-medium text-[#171B1E] dark:text-slate-100">
                    <span className="text-xs font-bold text-slate-400 mr-1.5">{idx + 1}.</span>
                    {g.sentence.replace('___', picked ? `[ ${picked} ]` : '_____')}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {g.options.map((opt) => {
                      const sel = picked === opt;
                      const isAns = opt.toLowerCase() === g.answer.toLowerCase();
                      return (
                        <button
                          key={opt}
                          onClick={() => {
                            setGrammarPicked((p) => ({ ...p, [g.id]: opt }));
                            setGrammarChecked(false);
                          }}
                          className={cn(
                            'px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer transition-all',
                            grammarChecked
                              ? isAns
                                ? 'bg-emerald-100 dark:bg-emerald-900/60 border-emerald-500 text-emerald-800 dark:text-emerald-200'
                                : sel
                                  ? 'bg-rose-100 border-rose-500 text-rose-700'
                                  : 'opacity-50 border-slate-200 dark:border-slate-700'
                              : sel
                                ? 'bg-[#0F4C45] text-white border-[#0F4C45]'
                                : 'bg-white dark:bg-[#101319] border-[#E4E0D8] dark:border-[#2A3140] hover:border-[#0F766E]'
                          )}
                        >
                          {opt}
                        </button>
                      );
                    })}
                    {grammarChecked && !isOk && (
                      <span className="text-[11px] font-bold text-emerald-600 self-center ml-1">
                        Đáp án: {g.answer}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 2: Word Order + Error Correction */}
      {tab === 'sentence' && (
        <div className="space-y-5">
          {/* Word Order */}
          <section className="sona-surface rounded-2xl border border-[#E4E0D8] dark:border-[#232836] p-5 space-y-4">
            <h3 className="font-display font-bold text-base text-[#171B1E] dark:text-[#F1EFEA]">
              A. Sắp xếp từ thành câu hoàn chỉnh ({unitData.practice.wordOrder.length} câu)
            </h3>
            <div className="space-y-3">
              {unitData.practice.wordOrder.map((wo, idx) => {
                const placed = orderPlaced[wo.id] || [];
                const status = orderChecked[wo.id];
                return (
                  <div
                    key={wo.id}
                    className="p-4 rounded-xl bg-[#FAF9F6] dark:bg-[#191E28] border border-[#EAE6DE] dark:border-[#262D3B] space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                      <span>Câu {idx + 1}</span>
                      {status !== undefined && (
                        <span className={status ? 'text-emerald-600' : 'text-rose-500'}>
                          {status ? '✓ Chính xác!' : `Chưa đúng — Gợi ý: ${wo.answer}`}
                        </span>
                      )}
                    </div>

                    <div className="min-h-11 px-3 py-2 rounded-xl bg-white dark:bg-[#101319] border-2 border-dashed border-[#D6D1C7] dark:border-[#2A3140] flex flex-wrap gap-1.5 items-center">
                      {placed.length === 0 ? (
                        <span className="text-xs text-slate-400 italic">Bấm các từ bên dưới theo đúng thứ tự...</span>
                      ) : (
                        placed.map((ti, pos) => (
                          <button
                            key={pos}
                            onClick={() => {
                              setOrderPlaced((p) => ({
                                ...p,
                                [wo.id]: placed.filter((_, k) => k !== pos),
                              }));
                              setOrderChecked((p) => {
                                const cp = { ...p };
                                delete cp[wo.id];
                                return cp;
                              });
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#0F4C45] text-white text-xs font-bold cursor-pointer hover:bg-[#0D403A]"
                          >
                            {wo.tokens[ti]}
                          </button>
                        ))
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {wo.tokens.map((tok, ti) => {
                          const used = placed.includes(ti);
                          return (
                            <button
                              key={ti}
                              disabled={used}
                              onClick={() =>
                                setOrderPlaced((p) => ({ ...p, [wo.id]: [...placed, ti] }))
                              }
                              className={cn(
                                'px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer',
                                used
                                  ? 'opacity-30 bg-slate-200 dark:bg-slate-700 border-transparent cursor-default'
                                  : 'bg-white dark:bg-[#101319] border-[#D6D1C7] dark:border-[#343C4D] hover:border-[#0F766E]'
                              )}
                            >
                              {tok}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setOrderPlaced((p) => ({ ...p, [wo.id]: [] }));
                            setOrderChecked((p) => {
                              const cp = { ...p };
                              delete cp[wo.id];
                              return cp;
                            });
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                          title="Xếp lại"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleCheckWordOrder(wo.id, wo.tokens, wo.answer)}
                          className="px-3 py-1.5 rounded-lg bg-[#0F4C45] hover:bg-[#0D403A] text-white text-xs font-bold cursor-pointer"
                        >
                          Kiểm tra
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Error Correction */}
          <section className="sona-surface rounded-2xl border border-[#E4E0D8] dark:border-[#232836] p-5 space-y-4">
            <h3 className="font-display font-bold text-base text-[#171B1E] dark:text-[#F1EFEA]">
              B. Tìm &amp; Sửa lỗi sai ({unitData.practice.errorCorrection.length} câu)
            </h3>
            <div className="space-y-3">
              {unitData.practice.errorCorrection.map((ef, idx) => {
                const st = fixChecked[ef.id];
                const rev = fixRevealed[ef.id];
                return (
                  <div
                    key={ef.id}
                    className="p-4 rounded-xl bg-[#FAF9F6] dark:bg-[#191E28] border border-[#EAE6DE] dark:border-[#262D3B] space-y-2"
                  >
                    <div className="text-sm font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>
                        {idx + 1}. {ef.wrongSentence}
                      </span>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={rev ? ef.answer : fixInputs[ef.id] || ''}
                        onChange={(e) => {
                          setFixRevealed((p) => ({ ...p, [ef.id]: false }));
                          setFixInputs((p) => ({ ...p, [ef.id]: e.target.value }));
                          if (fixErrs[ef.id]) {
                            setFixErrs((p) => {
                              const cp = { ...p };
                              delete cp[ef.id];
                              return cp;
                            });
                          }
                        }}
                        onKeyDown={(e) => e.key === 'Enter' && handleCheckFix(ef.id, ef.answer)}
                        placeholder="Gõ lại câu đúng..."
                        className={cn(
                          'flex-1 px-3 py-2 rounded-xl border-2 text-sm font-medium outline-none bg-white dark:bg-[#101319]',
                          st === 'correct'
                            ? 'border-emerald-500 text-emerald-700 dark:text-emerald-300'
                            : st === 'close'
                              ? 'border-amber-400'
                              : st === 'wrong'
                                ? 'border-rose-500'
                                : 'border-[#E4E0D8] dark:border-[#2A3140] focus:border-[#0F766E]'
                        )}
                      />
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          onClick={() => handleCheckFix(ef.id, ef.answer)}
                          className="px-3.5 py-2 rounded-xl bg-[#0F4C45] hover:bg-[#0D403A] text-white text-xs font-bold cursor-pointer"
                        >
                          Kiểm tra
                        </button>
                        <button
                          onClick={() => setFixRevealed((p) => ({ ...p, [ef.id]: true }))}
                          className="px-3 py-2 rounded-xl bg-[#F0EDE6] dark:bg-[#232938] text-xs font-bold cursor-pointer"
                        >
                          Đáp án
                        </button>
                      </div>
                    </div>
                    {fixErrs[ef.id] && (
                      <p className="text-xs font-semibold text-rose-500">{fixErrs[ef.id]}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
