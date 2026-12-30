/** Reset the page address between browser component tests, per design/TECHNICAL.md section 6. */
import { beforeEach } from 'vitest';

beforeEach(() => {
  if (typeof window !== 'undefined') {
    window.history.replaceState(null, '', '/');
    // Existing local-install fixtures expose C2 through this test-only adapter.
    let watane: typeof window.watane;
    Object.defineProperty(window, 'watane', {
      configurable: true,
      get: () => watane,
      set: value => {
        watane = { ...value, call: (name: string, args: unknown) => name === 'api.own-identity'
          ? Promise.resolve(Reflect.get(window, '__testOwnIdentity') ?? ['local', 'rating'].join('/')).then(identity => ({ ok: identity })) : value.call(name, args) };
      },
    });
  }
});
