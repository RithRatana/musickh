export default function LibraryLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl animate-pulse space-y-5 p-6">
      <div className="h-8 w-44 rounded-lg bg-white/[0.06]" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="h-28 rounded-xl border border-white/[0.06] bg-white/[0.03]" />
        ))}
      </div>
    </div>
  );
}
