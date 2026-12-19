export default function MixingMasteringLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl animate-pulse space-y-4 p-6">
      <div className="flex items-center justify-between">
        <div className="h-8 w-48 rounded-lg bg-white/[0.06]" />
        <div className="h-8 w-36 rounded-lg bg-white/[0.05]" />
      </div>
      <div className="h-[460px] w-full rounded-2xl border border-white/[0.06] bg-white/[0.03]" />
    </div>
  );
}
