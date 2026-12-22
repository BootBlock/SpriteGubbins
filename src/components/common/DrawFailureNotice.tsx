import { ISSUES_URL } from '../../constants/about.ts';
import { CHROME_TOOLTIPS } from '../../constants/tooltips/index.ts';
import { ExternalLink } from './ExternalLink.tsx';
import { FailureNotice } from './FailureNotice.tsx';
import { StudioResetButton } from './StudioResetButton.tsx';

interface DrawFailureNoticeProps {
  readonly what: string;
  /** What was thrown, which in JavaScript need not be an `Error`. */
  readonly error: unknown;
  /** Whether this part draws from the studio's settings, and so whether resetting them can help. */
  readonly readsStudio: boolean;
  /** Draw the part again, once something it draws from has changed. */
  readonly onRetry: () => void;
}

/**
 * What a reader is told when a part of the app loaded and then threw while drawing.
 *
 * A reload alone is no way back here. The app restores the studio as it was left, so a setting that
 * stopped the view stops it again, and every control that could change that setting is inside the view.
 * A part that reads the studio therefore offers a reset, which the reader has to press and which Undo
 * takes back. A part that does not read it says nothing of one, because it would clear work for nothing.
 *
 * The message is shown because the fault is the app's: the reader cannot act on it, and a report
 * without it cannot be acted on either.
 */
export function DrawFailureNotice({ what, error, readsStudio, onRetry }: DrawFailureNoticeProps) {
  return (
    <FailureNotice
      title={`Could not draw ${what}`}
      reloadGuidance={CHROME_TOOLTIPS.reloadAfterDrawFailure}
      otherAction={readsStudio ? <StudioResetButton onReset={onRetry} /> : undefined}
    >
      <p>
        The code for this part of the app loaded, but an error stopped it from drawing. Nothing you have saved
        is affected.
      </p>
      {readsStudio && (
        <p>
          This part draws from your studio settings, and a reload restores the same settings. If this notice
          comes back after a reload, reset the studio. A reset changes the category, the subject answers, the
          icon set and the output configuration, and nothing else.
        </p>
      )}
      <p>
        This is a fault in the app. If it continues, <ExternalLink href={ISSUES_URL}>report it</ExternalLink>{' '}
        with this message:
      </p>
      <p className="rounded-lg bg-foundry-950 p-3 font-mono break-words">{String(error)}</p>
    </FailureNotice>
  );
}
