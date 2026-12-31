// Lucian UX/UI Prompt #439 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#439
import React from 'react';
import './lucian-439.css';

interface LessonSkeletonCardProps {
  isLoading: boolean;
  tag?: string;
  title?: string;
  meta?: string;
  showReload?: boolean;
  onReload?: () => void;
  onClick?: () => void;
}

export const LessonSkeletonCard: React.FC<LessonSkeletonCardProps> = ({
  isLoading,
  tag = 'Bài học đang tải',
  title = 'Đang chuẩn bị nội dung & sóng âm...',
  meta = 'Sona Studio • Đang tải dữ liệu',
  showReload = false,
  onReload,
  onClick,
}) => {
  return (
    <div className={`ux u439 ${isLoading ? 'is-loading' : ''}`}>
      <article
        className="u439-c"
        aria-busy={isLoading}
        onClick={!isLoading ? onClick : undefined}
        style={!isLoading && onClick ? { cursor: 'pointer' } : undefined}
      >
        <div className="u439-real">
          <div className="u439-im" style={{ '--d': '0s' } as React.CSSProperties}>
            <div className="u439-art" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </div>
          </div>
          <div className="u439-tx" style={{ '--d': '.12s' } as React.CSSProperties}>
            <div className="u439-tg">{tag}</div>
            <div className="u439-tt">{title}</div>
          </div>
          <div className="u439-mt" style={{ '--d': '.22s' } as React.CSSProperties}>
            <span className="u439-av" aria-hidden="true" />
            <span>{meta}</span>
          </div>
        </div>
        <div className="u439-sk" aria-hidden="true">
          <i className="u439-im" style={{ '--d': '0s' } as React.CSSProperties} />
          <div className="u439-tx" style={{ '--d': '.12s' } as React.CSSProperties}>
            <i className="a" />
            <i className="b" />
            <i className="c" />
          </div>
          <div className="u439-mt" style={{ '--d': '.22s' } as React.CSSProperties}>
            <i />
            <i />
          </div>
        </div>
      </article>
      {showReload && onReload && (
        <button type="button" className="u439-rl" aria-label="Tải lại bài học" onClick={onReload}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9" />
            <path d="M19.5 4.5V9H15" />
          </svg>
        </button>
      )}
      <p className="u439-live" role="status">
        {isLoading ? 'Đang tải bài học...' : 'Đã tải xong bài học'}
      </p>
    </div>
  );
};
