import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
  compact?: boolean;
  scrollToTop?: boolean;
  className?: string;
}

function buildPageList(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalItems,
  pageSize = 12,
  itemLabel = 'bài học',
  onPageChange,
  compact = false,
  scrollToTop = true,
  className,
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalPages <= 1) return null;

  const safePage = Math.max(1, Math.min(currentPage, totalPages));
  const startIdx = (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);
  const pageItems = buildPageList(safePage, totalPages);

  const go = (next: number) => {
    const clamped = Math.max(1, Math.min(totalPages, next));
    if (clamped === safePage) return;
    onPageChange(clamped);
    if (scrollToTop && !compact) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div
      data-testid="pagination-bar"
      className={cn(
        compact
          ? 'flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EAE6DE] dark:border-[#232836]'
          : 'sona-surface rounded-2xl border border-[#E4E0D8] dark:border-[#232836] px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3',
        className
      )}
    >
      <div
        data-testid="pagination-summary"
        className={cn(
          'font-medium text-[#6B7178] dark:text-slate-400',
          compact ? 'text-[11px]' : 'text-xs'
        )}
      >
        Hiển thị{' '}
        <strong className="text-[#171B1E] dark:text-[#F1EFEA] font-mono">
          {startIdx}–{endIdx}
        </strong>{' '}
        / <strong className="text-[#171B1E] dark:text-[#F1EFEA] font-mono">{totalItems}</strong>{' '}
        {itemLabel}
      </div>

      <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-center gap-1">
        <button
          type="button"
          onClick={() => go(safePage - 1)}
          disabled={safePage <= 1}
          data-testid="pagination-prev"
          aria-label="Trang trước"
          className={cn(
            'inline-flex items-center justify-center gap-1 rounded-xl border border-[#E4E0D8] dark:border-[#262D3B] bg-[#FAF9F6] dark:bg-[#191E28] text-[#4C5258] dark:text-slate-300 font-bold transition-all cursor-pointer hover:border-[#0F766E] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-[#E4E0D8]',
            compact ? 'h-7 px-2 text-[11px]' : 'h-8.5 px-2.5 text-xs'
          )}
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          {!compact && <span className="hidden xs:inline sm:inline">Trước</span>}
        </button>

        {pageItems.map((item, idx) =>
          item === 'ellipsis' ? (
            <span
              key={`el-${idx}`}
              className={cn(
                'inline-flex items-center justify-center text-[#8E8A82] font-bold select-none',
                compact ? 'w-6 h-7 text-[11px]' : 'w-7 h-8.5 text-xs'
              )}
            >
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => go(item)}
              data-testid={`pagination-page-${item}`}
              aria-current={item === safePage ? 'page' : undefined}
              className={cn(
                'inline-flex items-center justify-center rounded-xl font-bold font-mono transition-all cursor-pointer',
                compact ? 'min-w-7 h-7 px-1.5 text-[11px]' : 'min-w-8.5 h-8.5 px-2 text-xs',
                item === safePage
                  ? 'sona-accent-bg shadow-xs'
                  : 'border border-transparent hover:bg-[#F0EDE6] dark:hover:bg-[#1E2430] text-[#4C5258] dark:text-slate-300'
              )}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => go(safePage + 1)}
          disabled={safePage >= totalPages}
          data-testid="pagination-next"
          aria-label="Trang sau"
          className={cn(
            'inline-flex items-center justify-center gap-1 rounded-xl border border-[#E4E0D8] dark:border-[#262D3B] bg-[#FAF9F6] dark:bg-[#191E28] text-[#4C5258] dark:text-slate-300 font-bold transition-all cursor-pointer hover:border-[#0F766E] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-[#E4E0D8]',
            compact ? 'h-7 px-2 text-[11px]' : 'h-8.5 px-2.5 text-xs'
          )}
        >
          {!compact && <span className="hidden xs:inline sm:inline">Sau</span>}
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </nav>
    </div>
  );
};
