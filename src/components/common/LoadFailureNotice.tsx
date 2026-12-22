import { CHROME_TOOLTIPS } from '../../constants/tooltips/index.ts';
import { FailureNotice } from './FailureNotice.tsx';

/**
 * What a reader is told when a part of the app did not load.
 *
 * It says *did not load* rather than that a fetch failed, because an `import()` also rejects when the
 * file arrives and cannot be run. A reload is the way back from either: `React.lazy` and the browser
 * both remember the rejection for as long as the page is open.
 */
export function LoadFailureNotice({ what }: { readonly what: string }) {
  return (
    <FailureNotice title={`Could not load ${what}`} reloadGuidance={CHROME_TOOLTIPS.reloadAfterLoadFailure}>
      <p>
        The code for this part of the app loads separately from the rest, and it did not load. The app
        remembers that failure until you reload it. If this device is offline, connect it before you reload.
      </p>
      <p>Nothing you have saved is affected.</p>
    </FailureNotice>
  );
}
