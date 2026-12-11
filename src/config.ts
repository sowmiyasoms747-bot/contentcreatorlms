/**
 * Demo configuration. Open product decisions live here so they can be changed
 * without touching screens. Real enforcement of every rule is a backend task.
 */
export const demoConfig = {
  /** Storage quota shown in the Media Library (set by Super Admin in production). */
  storageQuotaMb: 10 * 1024,
  /**
   * Show the dev-only "Simulate review decision" control on Reviews.
   * On in `npm run dev`; in a built preview add ?dev=1 to the URL once (remembered for the tab).
   */
  showDevTools(): boolean {
    if (import.meta.env.DEV) return true;
    if (typeof window === 'undefined') return false;
    if (new URLSearchParams(window.location.search).get('dev') === '1') sessionStorage.setItem('als-cc-dev', '1');
    return sessionStorage.getItem('als-cc-dev') === '1';
  },
  /** Seconds a new submission stays "Submitted" before the simulated reviewer picks it up. */
  autoPickupSeconds: 2.5,
  /** Open decision: "Content Creator" vs "Course Creator". Shown in the sidebar. */
  roleLabel: 'Content Creator',
  /** Open decision: upload size limit in MB (file types live in utils/files.ts EXT_TO_TYPE). */
  maxUploadMb: 200,
  /**
   * Open decision: direct publish vs mandatory approval. Per account, via the
   * `publishDirectly` permission Super Admin grants (see mocks/seed.ts). All seeded accounts: off.
   */
};
