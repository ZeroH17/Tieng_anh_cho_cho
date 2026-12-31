import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  GitMerge,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { cn } from '../lib/utils';
import { useLearningStore } from '../store/useLearningStore';
import { useToast } from '../components/lucian/LucianToastProvider';
import { IconBackup } from '../components/icons/SonaIcons';
import type { ImportMode } from '../types/learning';

const MAX_BACKUP_BYTES = 10 * 1024 * 1024; // 10 MB

export const BackupView: React.FC = () => {
  const { state, exportStateJson, importStateJson } = useLearningStore();
  const { showToast } = useToast();

  const [includeMedia, setIncludeMedia] = useState(true);
  const [importMode, setImportMode] = useState<ImportMode>('merge');
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const backupFileRef = useRef<HTMLInputElement>(null);

  const lessonsTouched = Object.keys(state.lessonProgress).length;
  const writingsCount = Object.keys(state.writingEntries).length;

  const handleExportJson = () => {
    const json = exportStateJson({ includeMedia });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sona-account-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMsg({
      ok: true,
      text: `Đã xuất file sao lưu JSON (${includeMedia ? 'gồm ảnh tùy chỉnh' : 'chỉ dữ liệu học tập'})! Hãy giữ file này để chuyển sang tài khoản sau này.`,
    });
    showToast('Đã xuất file sao lưu JSON!');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBackupMsg(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.json')) {
      setBackupMsg({ ok: false, text: 'Chỉ chấp nhận file sao lưu định dạng .json.' });
      return;
    }
    if (file.size > MAX_BACKUP_BYTES) {
      setBackupMsg({ ok: false, text: 'File sao lưu quá lớn (tối đa 10 MB).' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const res = importStateJson(String(reader.result || ''), importMode);
      if (res.ok && res.summary) {
        const modeLabel = res.summary.mode === 'merge' ? 'Gộp dữ liệu' : 'Ghi đè toàn bộ';
        const text = `${modeLabel} thành công! Hiện có ${res.summary.xp} XP • ${res.summary.srsCardsCount} thẻ SRS • ${res.summary.lessonsTouched} bài đã học • ${res.summary.writingsCount} bài viết.`;
        setBackupMsg({ ok: true, text });
        showToast(`${modeLabel} thành công!`);
      } else {
        setBackupMsg({ ok: false, text: res.error || 'File sao lưu không hợp lệ.' });
      }
    };
    reader.onerror = () => {
      setBackupMsg({ ok: false, text: 'Không thể đọc file vừa chọn.' });
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto" data-testid="backup-view">
      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#171B1E] dark:text-[#F1EFEA] tracking-tight flex items-center gap-2.5">
          <IconBackup size={27} className="text-[#0F766E] dark:text-teal-400 shrink-0" />
          Sao lưu &amp; Dữ liệu JSON
        </h1>
        <p className="text-sm text-[#6B7178] dark:text-slate-400 mt-1">
          Lưu trữ và khôi phục toàn bộ tiến độ học tập để không bao giờ mất dữ liệu trước khi có đăng nhập tài khoản.
        </p>
      </div>

      {/* Explanation Card */}
      <div className="sona-surface rounded-3xl border border-[#E4E0D8] dark:border-[#232836] p-5 sm:p-6 flex items-start gap-3.5">
        <div className="w-10 h-10 rounded-2xl bg-[#E9F2F0] dark:bg-teal-950/60 text-[#0F766E] dark:text-teal-300 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h2 className="font-display font-bold text-base text-[#171B1E] dark:text-[#F1EFEA]">
            Chuẩn sao lưu sona-account-backup-v1
          </h2>
          <p className="text-xs text-[#6B7178] dark:text-slate-400 leading-relaxed">
            Toàn bộ XP, chuỗi ngày học, bài nghe/đọc/viết, thẻ SRS và danh sách từ yếu đều được đóng gói trong một file{' '}
            <code className="px-1.5 py-0.5 rounded bg-[#F0EDE6] dark:bg-[#1C212C] font-mono text-[11px]">.json</code>.
            Khi chuyển thiết bị hoặc khi ứng dụng bổ sung đăng nhập tài khoản sau này, bạn chỉ cần nhập lại file này là khôi phục đầy đủ.
          </p>
        </div>
      </div>

      {/* Live Snapshot Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {[
          { label: 'Kinh nghiệm', val: `${state.xp} XP` },
          { label: 'Chuỗi học', val: `${state.streakDays} ngày` },
          { label: 'Bài đã mở', val: `${lessonsTouched}` },
          { label: 'Thẻ SRS', val: `${state.srsCards.length}` },
          { label: 'Đọc hiểu', val: `${state.completedReadingIds.length}/24` },
          { label: 'Bài viết', val: `${writingsCount}` },
        ].map((item) => (
          <div
            key={item.label}
            className="sona-surface rounded-2xl border border-[#E4E0D8] dark:border-[#232836] p-3.5 text-center"
          >
            <div className="text-[11px] font-semibold text-[#6B7178] dark:text-slate-400">
              {item.label}
            </div>
            <div className="font-display font-extrabold text-lg text-[#171B1E] dark:text-[#F1EFEA] mt-0.5 font-mono">
              {item.val}
            </div>
          </div>
        ))}
      </div>

      {/* Export / Import Side-by-Side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="sona-surface rounded-3xl border border-[#E4E0D8] dark:border-[#232836] p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 font-display font-bold text-base text-[#171B1E] dark:text-[#F1EFEA]">
              <Download className="w-5 h-5 text-[#0F766E] dark:text-teal-400" />
              Xuất file JSON
            </div>
            <p className="text-xs text-[#6B7178] dark:text-slate-400 leading-relaxed">
              Tải xuống bản sao lưu mới nhất của bạn. Bạn có thể tắt mục kèm ảnh để file nhẹ hơn nếu chỉ muốn giữ tiến độ học.
            </p>
            <label className="flex items-center gap-2.5 text-xs text-[#4C5258] dark:text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={includeMedia}
                onChange={(e) => setIncludeMedia(e.target.checked)}
                className="accent-[#0F766E] w-4 h-4 rounded cursor-pointer"
              />
              <span>Bao gồm ảnh đại diện &amp; ảnh nền tùy chỉnh</span>
            </label>
          </div>

          <button
            type="button"
            onClick={handleExportJson}
            data-testid="backup-export-btn"
            className="w-full py-2.5 rounded-xl bg-[#0F4C45] hover:bg-[#0D403A] text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            <Download className="w-4 h-4" /> Xuất file sao lưu (.json)
          </button>
        </div>

        <div className="sona-surface rounded-3xl border border-[#E4E0D8] dark:border-[#232836] p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 font-display font-bold text-base text-[#171B1E] dark:text-[#F1EFEA]">
              <Upload className="w-5 h-5 text-[#D94E2A]" />
              Nhập file JSON
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setImportMode('merge')}
                data-testid="backup-mode-merge"
                className={cn(
                  'w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5',
                  importMode === 'merge'
                    ? 'bg-[#E9F2F0] dark:bg-teal-950/50 border-[#0F766E] text-[#0F4C45] dark:text-teal-200'
                    : 'bg-[#FAF9F6] dark:bg-[#191E28] border-[#E4E0D8] dark:border-[#262D3B] text-[#4C5258] dark:text-slate-300'
                )}
              >
                <GitMerge className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold">Gộp dữ liệu thông minh (Khuyên dùng)</div>
                  <div className="text-[11px] opacity-80 mt-0.5">
                    Giữ XP/streak cao nhất, gộp bài học, bài viết và thẻ SRS không trùng lặp.
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setImportMode('replace')}
                data-testid="backup-mode-replace"
                className={cn(
                  'w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5',
                  importMode === 'replace'
                    ? 'bg-[#FBECE8] dark:bg-orange-950/40 border-[#D94E2A] text-[#8C3723] dark:text-orange-200'
                    : 'bg-[#FAF9F6] dark:bg-[#191E28] border-[#E4E0D8] dark:border-[#262D3B] text-[#4C5258] dark:text-slate-300'
                )}
              >
                <RefreshCw className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold">Ghi đè toàn bộ</div>
                  <div className="text-[11px] opacity-80 mt-0.5">
                    Khôi phục chính xác trạng thái như trong file sao lưu.
                  </div>
                </div>
              </button>
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={() => backupFileRef.current?.click()}
              data-testid="backup-import-btn"
              className="w-full py-2.5 rounded-xl bg-[#171B1E] dark:bg-[#F1EFEA] text-white dark:text-[#171B1E] hover:opacity-90 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              <Upload className="w-4 h-4" /> Chọn file .json để nhập
            </button>
            <input
              ref={backupFileRef}
              type="file"
              accept="application/json,.json"
              data-testid="backup-import-input"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>
        </div>
      </div>

      {backupMsg && (
        <div
          data-testid="backup-status-msg"
          className={cn(
            'flex items-start gap-2.5 px-4 py-3 rounded-2xl border text-xs font-semibold',
            backupMsg.ok
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
          )}
        >
          {backupMsg.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{backupMsg.text}</span>
        </div>
      )}
    </div>
  );
};
