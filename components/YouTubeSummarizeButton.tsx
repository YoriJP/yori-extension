import { useI18n } from '@/hooks';
import { colors } from '@/lib/design';
import { useState } from 'react';

interface YouTubeSummarizeButtonProps {
  onClick: () => void;
}

const iconUrl = browser.runtime.getURL('/icon/128.png');

export function YouTubeSummarizeButton({ onClick }: YouTubeSummarizeButtonProps) {
  const t = useI18n();
  const [isHovered, setIsHovered] = useState(false);

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        height: '36px',
        padding: '0 8px 0 10px',
        fontSize: '14px',
        fontWeight: 500,
        fontFamily: '"Roboto", "Arial", sans-serif',
        color: colors.accent.foreground,
        backgroundColor: colors.accent.DEFAULT,
        border: 'none',
        borderRadius: '20px',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
        outline: 'none',
        filter: isHovered ? 'brightness(0.9)' : 'none',
        boxShadow: isHovered
          ? `0 4px 12px ${colors.accent.glow}`
          : `0 2px 8px ${colors.accent.glow}`,
      }}
      title={t('summarize.youtubeTitle')}
    >
      <img
        src={iconUrl}
        alt=""
        width="24"
        height="24"
        style={{ marginLeft: '-2px', marginRight: '2px' }}
      />
      <span>{t('common.summarize')}</span>
    </button>
  );
}
