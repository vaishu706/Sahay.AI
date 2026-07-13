const DashboardHeader = () => {
  const today = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  return (
    <header className="rounded-[28px] border border-slate-200 bg-white/90 px-5 py-5 shadow-soft backdrop-blur sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Good Morning 👋</p>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900 sm:text-3xl">ASHA Worker</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-600">
            {today}
          </div>
          <div className="rounded-full border border-primary/20 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary">
            Demo Mode • Synthetic Patient Data
          </div>
        </div>
      </div>
    </header>
  );
};

export default DashboardHeader;
