import { useRef } from 'react';
import { CHROME_TOOLTIPS } from '../../constants/tooltips/index.ts';
import { keepFocusThrough } from '../../hooks/keepFocusThrough.ts';
import { useShowToast } from '../../hooks/useShowToast.ts';
import { resetStudio } from '../../stores/resetStudio.ts';
import { Button } from './Button.tsx';
import { ControlTooltip } from './ControlTooltip.tsx';

/**
 * Resets the studio, then has the part that failed drawn again.
 *
 * No confirmation, as the studio's own Reset has none: the studio it replaces is one Undo away. The
 * press takes the whole notice off the page, so the keyboard is handed on through `keepFocusThrough`.
 */
export function StudioResetButton({ onReset }: { readonly onReset: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  const showToast = useShowToast();

  return (
    <ControlTooltip hint="Reset the studio" text={CHROME_TOOLTIPS.resetStudio}>
      <Button
        ref={button}
        variant="secondary"
        size="lg"
        onClick={() => {
          void keepFocusThrough({
            anchor: button.current,
            act: resetStudio,
            settle: () => {
              onReset();
              showToast('Reset the studio to its opening settings');
            },
            home: () => null,
          });
        }}
      >
        Reset the studio
      </Button>
    </ControlTooltip>
  );
}
