/** Reset the page address between browser component tests, per design/TECHNICAL.md section 6. */
import { beforeEach } from 'vitest';

beforeEach(() => {
  if (typeof window !== 'undefined') window.history.replaceState(null, '', '/');
});
