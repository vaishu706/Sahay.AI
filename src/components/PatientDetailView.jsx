import { useEffect, useMemo, useState } from 'react';

const symptomOptions = ['Fever', 'Cough', 'Weight Loss', 'Nausea', 'Vomiting', 'Fatigue', 'Shortness of Breath'];

const createDefaultVisitForm = (patient) => ({
  visitDate: new Date().toISOString().slice(0, 10),
  medicineTaken: 'Yes',
  missedDose: patient?.missedDoses ?? 0,
  symptoms: [],
  sideEffects: patient?.sideEffectsDescription ?? '',
  patientAvailable: 'Yes',
  referralRequired: 'No',
  additionalNotes: patient?.notes ?? patient?.additionalNotes ?? '',
});

const PatientDetailView = ({ patient, selectedUpdate, onSelectUpdate, onSave, onBack }) => {
  const [showSavedMessage, setShowSavedMessage] = useState(false);
  const [animatedScore, setAnimatedScore] = useState(patient.riskScore ?? 0);
  const [visitForm, setVisitForm] = useState(() => createDefaultVisitForm(patient));

  useEffect(() => {
    if (!showSavedMessage) return undefined;

    const timer = window.setTimeout(() => setShowSavedMessage(false), 2200);
    return () => window.clearTimeout(timer);
  }, [showSavedMessage]);

  useEffect(() => {
    setVisitForm(createDefaultVisitForm(patient));
  }, [patient.id]);

  useEffect(() => {
    let frameId;
    const startScore = animatedScore;
    const endScore = patient.riskScore ?? 0;
    const duration = 260;
    const startTime = performance.now();

    const step = (now) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startScore + (endScore - startScore) * eased);
      setAnimatedScore(current);

      if (progress < 1) {
        frameId = window.requestAnimationFrame(step);
      }
    };

    frameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frameId);
  }, [patient.riskScore]);

  const explanationItems = (patient.riskReasons?.length ? patient.riskReasons : ['No active risk factors']).map((reason) => ({
    title: reason,
    impact: reason.includes('Missed') ? 'High Impact' : reason.includes('Side') ? 'High Impact' : reason.includes('Follow-up') ? 'Medium Impact' : 'Medium Impact',
    points: reason.includes('Missed') ? '+40 points' : reason.includes('Side') ? '+20 points' : reason.includes('Follow-up') ? '+15 points' : reason.includes('Distance') ? '+10 points' : '+15 points',
  }));

  const infoItems = [
    ['Name', patient.name],
    ['Age', patient.age],
    ['Gender', patient.gender],
    ['Village', patient.village],
    ['Treatment Progress', `Day ${patient.currentTreatmentDay} of 180`],
    ['Distance to Health Centre', `${patient.distanceFromPHC} km`],
    ['Last Follow-up Visit', `${patient.lastFollowUpDaysAgo} days ago`],
    ['Comorbidities', patient.comorbidities.length > 0 ? patient.comorbidities.join(', ') : 'None'],
  ];

  const visitHistory = useMemo(() => {
    return [...(patient.visitHistory ?? [])].sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [patient.visitHistory]);

  const handleSave = () => {
    setShowSavedMessage(true);
    onSave(visitForm);
  };

  const updateField = (field, value) => {
    setVisitForm((current) => ({ ...current, [field]: value }));
  };

  const toggleSymptom = (symptom) => {
    setVisitForm((current) => {
      const nextSymptoms = current.symptoms.includes(symptom)
        ? current.symptoms.filter((item) => item !== symptom)
        : [...current.symptoms, symptom];
      return { ...current, symptoms: nextSymptoms };
    });
  };

  const badgeClasses = patient.riskLevel === 'HIGH'
    ? 'bg-red-50 text-red-600 border-red-200'
    : patient.riskLevel === 'MEDIUM'
      ? 'bg-amber-50 text-amber-600 border-amber-200'
      : 'bg-medical/10 text-medical border-medical/30';

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(37,99,235,0.12),_transparent_32%),linear-gradient(135deg,_#f8fafc_0%,_#eef5ff_100%)] px-4 py-6 text-slate-800 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <header className="rounded-[28px] border border-slate-200 bg-white/90 px-4 py-4 shadow-soft backdrop-blur sm:px-6">
          <div className="flex items-center justify-between">
            <button
              onClick={onBack}
              className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-primary hover:text-primary"
            >
              ← Back
            </button>
            <div className="text-right">
              <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Patient Details</p>
              <p className="mt-1 text-sm text-slate-600">Digital follow-up form</p>
            </div>
          </div>
        </header>

        <div className="grid gap-6 xl:grid-cols-[1fr_1.05fr]">
          <div className="space-y-6">
            <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">AI Assessment</p>
                  <h1 className="mt-3 text-3xl font-semibold text-slate-900">{patient.name}</h1>
                  <p className="mt-3 text-base leading-7 text-slate-600">Immediate Follow-up Required</p>
                  <p className="mt-2 text-sm leading-7 text-slate-500">Patient has multiple adherence and clinical risk factors requiring urgent intervention.</p>
                </div>
                <div className={`rounded-[24px] border px-4 py-4 text-center ${badgeClasses}`}>
                  <p className="text-xs font-semibold uppercase tracking-[0.25em]">{patient.riskLevel} RISK</p>
                  <p className="mt-2 text-4xl font-semibold transition-all duration-300">{animatedScore}%</p>
                </div>
              </div>
            </section>

            <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
              <h2 className="text-xl font-semibold text-slate-900">Why is this patient high risk?</h2>
              <div className="mt-5 grid gap-3">
                {explanationItems.map((item) => (
                  <div key={item.title} className="flex flex-col gap-3 rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-medical/10 text-sm font-semibold text-medical">✓</div>
                      <div>
                        <p className="font-semibold text-slate-800">{item.title}</p>
                        <p className="text-sm text-slate-500">{item.impact}</p>
                      </div>
                    </div>
                    <div className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-primary">{item.points}</div>
                  </div>
                ))}
              </div>
              <p className="mt-5 text-sm leading-7 text-slate-500">This AI prioritization is generated using a transparent rule-based scoring model for demonstration purposes. In production, the model would be calibrated using validated clinical data.</p>
            </section>

            <section className="rounded-[32px] border border-slate-200 bg-gradient-to-br from-primary to-sky-500 p-6 text-white shadow-soft sm:p-8">
              <p className="text-sm font-semibold uppercase tracking-[0.3em] text-blue-100">🧠 AI Recommendation</p>
              <h3 className="mt-3 text-2xl font-semibold">Immediate Action Required</h3>
              <ul className="mt-4 space-y-3 text-sm leading-7 text-blue-50">
                <li>✓ Visit patient within 24 hours</li>
                <li>✓ Review medication adherence</li>
                <li>✓ Assess current symptoms</li>
                <li>✓ Counsel patient and family</li>
                <li>✓ Refer to Medical Officer if symptoms worsen</li>
              </ul>
            </section>
          </div>

          <div className="space-y-6">
            <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
              <h2 className="text-xl font-semibold text-slate-900">Patient Information</h2>
              <div className="mt-5 grid gap-3">
                {infoItems.map(([label, value]) => (
                  <div key={label} className="rounded-[18px] border border-slate-200 bg-slate-50 px-4 py-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">{label}</p>
                    <p className="mt-1 text-sm font-semibold text-slate-800">{value}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-slate-900">Digital Follow-up Form</h2>
                <div className="rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-600">Today</div>
              </div>

              <div className="mt-6 grid gap-4">
                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  Visit Date
                  <input type="date" value={visitForm.visitDate} onChange={(event) => updateField('visitDate', event.target.value)} className="rounded-[16px] border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800" />
                </label>

                <div className="grid gap-2 text-sm font-semibold text-slate-700">
                  <p>Medicine Taken</p>
                  <div className="flex gap-2">
                    {['Yes', 'No'].map((option) => (
                      <button key={option} type="button" onClick={() => updateField('medicineTaken', option)} className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${visitForm.medicineTaken === option ? 'border-medical bg-medical/10 text-medical' : 'border-slate-200 bg-white text-slate-700'}`}>
                        {option}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  Missed Dose
                  <input type="number" min="0" value={visitForm.missedDose} onChange={(event) => updateField('missedDose', Number(event.target.value))} className="rounded-[16px] border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800" />
                </label>

                <div className="grid gap-2 text-sm font-semibold text-slate-700">
                  <p>Symptoms</p>
                  <div className="flex flex-wrap gap-2">
                    {symptomOptions.map((option) => (
                      <button key={option} type="button" onClick={() => toggleSymptom(option)} className={`rounded-full border px-3 py-2 text-sm font-semibold transition ${visitForm.symptoms.includes(option) ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200 bg-white text-slate-700'}`}>
                        {option}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  Side Effects
                  <textarea value={visitForm.sideEffects} onChange={(event) => updateField('sideEffects', event.target.value)} rows="3" className="rounded-[16px] border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800" placeholder="Describe any side effects reported during the visit." />
                </label>

                <div className="grid gap-2 text-sm font-semibold text-slate-700">
                  <p>Patient Available</p>
                  <div className="flex gap-2">
                    {['Yes', 'No'].map((option) => (
                      <button key={option} type="button" onClick={() => updateField('patientAvailable', option)} className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${visitForm.patientAvailable === option ? 'border-medical bg-medical/10 text-medical' : 'border-slate-200 bg-white text-slate-700'}`}>
                        {option}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-2 text-sm font-semibold text-slate-700">
                  <p>Referral Required</p>
                  <div className="flex gap-2">
                    {['Yes', 'No'].map((option) => (
                      <button key={option} type="button" onClick={() => updateField('referralRequired', option)} className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${visitForm.referralRequired === option ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200 bg-white text-slate-700'}`}>
                        {option}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="grid gap-2 text-sm font-semibold text-slate-700">
                  Additional Notes
                  <textarea value={visitForm.additionalNotes} onChange={(event) => updateField('additionalNotes', event.target.value)} rows="4" className="rounded-[16px] border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800" placeholder="Capture counseling notes, household concerns, or follow-up plans." />
                </label>
              </div>

              <div className="mt-6 space-y-3">
                <button onClick={handleSave} className="w-full rounded-[22px] bg-primary px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-700">
                  Save Visit
                </button>
                {showSavedMessage ? (
                  <div className="rounded-[20px] border border-medical/20 bg-medical/10 px-4 py-3 text-sm font-medium text-medical">
                    ✓ Visit saved. Patient record, risk score, and dashboard were refreshed.
                  </div>
                ) : null}
              </div>
            </section>

            <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
              <h2 className="text-xl font-semibold text-slate-900">Previous Visits</h2>
              <div className="mt-5 space-y-3">
                {visitHistory.length > 0 ? visitHistory.map((visit, index) => (
                  <div key={`${visit.date}-${index}`} className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-800">{visit.date}</p>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-600">{visit.outcome}</span>
                    </div>
                    <div className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
                      <p><span className="font-semibold text-slate-700">Medicine Taken:</span> {visit.medicineTaken ? 'Yes' : 'No'}</p>
                      <p><span className="font-semibold text-slate-700">Symptoms:</span> {visit.symptoms?.join(', ') || 'None recorded'}</p>
                      <p className="sm:col-span-2"><span className="font-semibold text-slate-700">Notes:</span> {visit.notes || 'No notes recorded'}</p>
                    </div>
                  </div>
                )) : (
                  <div className="rounded-[20px] border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm text-slate-600">No previous visits recorded yet.</div>
                )}
              </div>
            </section>

            <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
              <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">About this AI Decision</p>
              <h3 className="mt-2 text-xl font-semibold text-slate-900">Trust & Transparency</h3>
              <div className="mt-4 space-y-3 text-sm leading-7 text-slate-600">
                <div className="rounded-[18px] border border-slate-200 bg-slate-50 px-4 py-3">• Explainable AI</div>
                <div className="rounded-[18px] border border-slate-200 bg-slate-50 px-4 py-3">• Rule-based scoring</div>
                <div className="rounded-[18px] border border-slate-200 bg-slate-50 px-4 py-3">• Human decision support</div>
                <div className="rounded-[18px] border border-slate-200 bg-slate-50 px-4 py-3">• Final clinical decision always belongs to healthcare professionals</div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PatientDetailView;
