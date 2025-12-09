import { useState } from 'react';
import { colors } from '@/lib/design';

interface YouTubeSummarizeButtonProps {
  onClick: () => void;
}

export function YouTubeSummarizeButton({ onClick }: YouTubeSummarizeButtonProps) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        padding: '8px 16px',
        fontSize: '14px',
        fontWeight: 500,
        fontFamily: '"Roboto", "Arial", sans-serif',
        color: colors.accent.foreground,
        backgroundColor: isHovered ? colors.accent.hover : colors.accent.DEFAULT,
        border: 'none',
        borderRadius: '20px',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
        outline: 'none',
        boxShadow: isHovered 
          ? '0 4px 12px rgba(59, 130, 246, 0.4)' 
          : '0 2px 8px rgba(96, 165, 250, 0.3)',
      }}
      title="Summarize video transcript with Yori"
    >
      {/* Sparkles icon for AI summarization */}
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
        <path d="M20 3v4" />
        <path d="M22 5h-4" />
        <path d="M4 17v2" />
        <path d="M5 18H3" />
      </svg>
      <span>Summarize</span>
    </button>
  );
}
