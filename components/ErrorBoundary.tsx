import { useI18n } from '@/hooks';
import { AlertTriangle } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './ui/Button';

interface Props {
  children: ReactNode;
  /** Render nothing on error, for small page-embedded controls where a panel would be intrusive. */
  silent?: boolean;
  onClose?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      if (this.props.silent) return null;

      return (
        <ErrorPanel
          onRetry={() => this.setState({ hasError: false, error: null })}
          onClose={this.props.onClose}
        />
      );
    }

    return this.props.children;
  }
}

function ErrorPanel({ onRetry, onClose }: { onRetry: () => void; onClose?: () => void }) {
  const t = useI18n();

  return (
    <div className="fixed top-4 right-4 z-2147483647 p-4 w-80 bg-background text-foreground border border-border rounded-lg shadow-lg">
      <div className="flex flex-col items-center text-center space-y-4">
        <div className="p-3 bg-destructive/10 rounded-full">
          <AlertTriangle className="w-6 h-6 text-destructive" />
        </div>
        <div>
          <h3 className="font-medium text-foreground">{t('errorBoundary.title')}</h3>
          <p className="text-sm text-muted-foreground mt-1">{t('errorBoundary.description')}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onRetry}>
            {t('errorBoundary.tryAgain')}
          </Button>
          {onClose && (
            <Button variant="ghost" onClick={onClose}>
              {t('common.close')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
