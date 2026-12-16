import { ENGINE_VERSION } from '@brass-clone/engine';

export function App() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-950 text-stone-100">
      <div className="rounded-xl border border-stone-800 bg-stone-900 px-8 py-6 text-center shadow-lg">
        <h1 className="text-2xl font-bold tracking-tight text-amber-400">
          Brass Clone
        </h1>
        <p className="mt-2 text-sm text-stone-400">
          Engine v{ENGINE_VERSION}
        </p>
      </div>
    </main>
  );
}

export default App;
