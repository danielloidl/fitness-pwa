/** Ladeindikator für lazy geladene Seiten: dezenter Spinner, erscheint nach 150 ms (kein Flackern bei schnellem Laden). */
export function RouteFallback() {
  return (
    <div role="status" aria-label="Lädt …" className="flex min-h-[50dvh] items-center justify-center">
      <div className="animate-fade-in [animation-delay:150ms]">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-label-3 border-t-accent" />
      </div>
    </div>
  )
}
