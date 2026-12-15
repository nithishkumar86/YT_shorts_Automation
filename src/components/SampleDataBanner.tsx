/** Development only: shown when Supabase is not configured. */
export function SampleDataBanner() {
  return (
    <p
      role="status"
      className="mb-6 rounded-xl border border-tag-blue/30 bg-tag-blue/10 px-4 py-3 text-sm text-ink"
    >
      <strong>Sample data.</strong> Supabase is not configured, so this preview shows made-up Shorts. Add{" "}
      <code className="font-mono text-[13px]">SUPABASE_URL</code> and{" "}
      <code className="font-mono text-[13px]">SUPABASE_PUBLISHABLE_KEY</code> to{" "}
      <code className="font-mono text-[13px]">.env.local</code> to load the real ones.
    </p>
  );
}
