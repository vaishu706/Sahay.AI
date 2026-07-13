const PriorityPatientCard = ({ patient, riskScore, riskLevel, reason, onViewDetails }) => {
  return (
    <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">{patient.name}</h3>
          <p className="mt-1 text-sm text-slate-600">{patient.village}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700">{riskScore}%</span>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] ${riskLevel === 'HIGH' ? 'bg-red-50 text-red-600' : riskLevel === 'MEDIUM' ? 'bg-amber-50 text-amber-600' : 'bg-medical/10 text-medical'}`}>
            {riskLevel}
          </span>
        </div>
      </div>

      <div className="mt-4 rounded-[18px] border border-slate-200 bg-slate-50 px-3 py-3">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Current Risk Factors</p>
        <p className="mt-2 text-sm font-semibold text-slate-700">{reason}</p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">Follow-up due</span>
        <span className="rounded-full bg-medical/10 px-3 py-1 text-xs font-semibold text-medical">Needs review</span>
      </div>

      <button
        onClick={onViewDetails}
        className="mt-5 rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-primary hover:text-primary"
      >
        View Details
      </button>
    </div>
  );
};

export default PriorityPatientCard;
