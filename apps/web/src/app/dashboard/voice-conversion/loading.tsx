export default function SongCoverLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl animate-pulse space-y-5 p-6">
      <div className="h-8 w-60 rounded-lg bg-white/[0.06]" />
      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="h-96 rounded-2xl border border-white/[0.06] bg-white/[0.03]" />
        <div className="h-96 rounded-2xl border border-white/[0.06] bg-white/[0.03]" />
      </div>
    </div>
  );
}
