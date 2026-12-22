import type { ReactNode } from 'react';
import { ControlTooltip } from './ControlTooltip.tsx';
import { Button } from './Button.tsx';

interface FailureNoticeProps {
  readonly title: string;
  /** What a reload does about this failure, which is not the same for every cause. */
  readonly reloadGuidance: string;
  /** Any other way back, after the reload every failure offers. */
  readonly otherAction?: ReactNode;
  /** What happened, and what the reader can do about it. */
  readonly children: ReactNode;
}

/**
 * The panel `ErrorBoundary` shows in place of a part of the app that failed.
 *
 * An alert, because it replaces what the reader was waiting for: without the role a screen reader
 * hears the press and then nothing.
 */
export function FailureNotice({ title, reloadGuidance, otherAction, children }: FailureNoticeProps) {
  return (
    <div role="alert" className="glass-panel animate-fade-in rounded-2xl border border-rose/40 p-6">
      <h2 className="text-base font-bold text-rose">{title}</h2>
      <div className="mt-2 space-y-2 text-xs leading-relaxed text-ink-muted">{children}</div>
      <div className="mt-4 flex flex-wrap gap-3">
        <ControlTooltip hint="Reload the app" text={reloadGuidance}>
          <Button
            variant="primary"
            size="lg"
            onClick={() => {
              window.location.reload();
            }}
          >
            Reload the app
          </Button>
        </ControlTooltip>
        {otherAction}
      </div>
    </div>
  );
}
