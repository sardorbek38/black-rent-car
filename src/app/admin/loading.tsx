// Sahifa serverdan kelguncha darhol ko'rinadigan "skelet": tugma bosilganda kutib qolmaysiz
export default function AdminLoading() {
  return (
    <div className="min-h-dvh">
      <div className="glass sticky top-0 z-30 h-16 border-b border-line" />
      <main className="container-x py-8" aria-busy>
        <div className="h-8 w-48 animate-pulse rounded-lg bg-raised" />
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="card h-24 animate-pulse bg-raised/40" />)}
        </div>
      </main>
    </div>
  );
}
