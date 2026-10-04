import { fakeBrowser } from '@webext-core/fake-browser';

// Extension code reads the `browser` global (a WXT auto-import) and @wxt-dev/storage binds it at import time.
const globals = globalThis as Record<string, unknown>;
globals.browser = fakeBrowser;
globals.chrome = fakeBrowser;
