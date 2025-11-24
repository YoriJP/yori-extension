import { InlineSettings } from '@/components/InlineSettings';

export function Options() {
  return (
    <div className="font-sans min-h-screen bg-gradient-to-br from-zinc-50 via-zinc-100 to-zinc-200 dark:from-zinc-950 dark:via-zinc-900 dark:to-zinc-800 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <InlineSettings showBackButton={false} />
      </div>
    </div>
  );
}
