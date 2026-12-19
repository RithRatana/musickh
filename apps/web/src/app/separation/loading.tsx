export default function SeparationLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl animate-pulse space-y-5 p-6">
      <div className="h-8 w-56 rounded-lg bg-white/[0.06]" />
      <div className="h-44 w-full rounded-2xl border border-white/[0.06] bg-white/[0.03]" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="h-24 rounded-xl bg-white/[0.03]" />
        <div className="h-24 rounded-xl bg-white/[0.03]" />
      </div>
    </div>
  );
}
