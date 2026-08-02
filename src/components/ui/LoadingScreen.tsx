export function LoadingScreen() {
  return (
    <div className="fixed inset-0 bg-background flex flex-col items-center justify-center z-50">
      <div className="flex flex-col items-center gap-8">
        {/* Airport icon / logo */}
        <div className="relative">
          <div className="w-20 h-20 rounded-full border-2 border-blue-500/30 flex items-center justify-center animate-pulse-slow">
            <div className="w-14 h-14 rounded-full border-2 border-blue-500/60 flex items-center justify-center">
              <div className="w-8 h-8 rounded-full bg-blue-500/20 border border-blue-400 flex items-center justify-center">
                <span className="text-blue-400 text-sm font-bold">✈</span>
              </div>
            </div>
          </div>
          {/* Rotating ring */}
          <div className="absolute inset-0 rounded-full border-t-2 border-blue-400 animate-spin" style={{ animationDuration: '1.5s' }} />
        </div>

        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-100 tracking-wider uppercase">
            Airport Operations
          </h1>
          <p className="text-sm text-slate-500 mt-1 tracking-widest uppercase">
            Control Center
          </p>
        </div>

        {/* Loading bar */}
        <div className="w-64 h-1 bg-surface-3 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-500 rounded-full animate-pulse"
            style={{
              background: 'linear-gradient(90deg, #0ea5e9, #22d3ee, #0ea5e9)',
              backgroundSize: '200% 100%',
              animation: 'shimmer 1.5s infinite',
            }}
          />
        </div>

        <p className="text-xs text-slate-600 uppercase tracking-widest">
          Loading operational data...
        </p>
      </div>

      <style>{`
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>
    </div>
  );
}
