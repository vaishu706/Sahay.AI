import { useEffect, useMemo, useRef, useState } from 'react';
import { utils, writeFile } from 'xlsx';
import DashboardHeader from './components/DashboardHeader';
import PatientDetailView from './components/PatientDetailView';
import PriorityPatientCard from './components/PriorityPatientCard';
import StatCard from './components/StatCard';
import patients from './data/patients';
import ImportPatientRecordsPage from './pages/ImportPatientRecordsPage';
import { calculateRiskScore } from './utils/patientRisk';

const initialMetrics = {
  totalPatients: patients.length,
  highRisk: patients.filter((patient) => calculateRiskScore(patient).riskLevel === 'HIGH').length,
  mediumRisk: patients.filter((patient) => calculateRiskScore(patient).riskLevel === 'MEDIUM').length,
  lowRisk: patients.filter((patient) => calculateRiskScore(patient).riskLevel === 'LOW').length,
};

const baselineRiskSnapshot = patients.map((patient) => {
  const riskProfile = calculateRiskScore(patient);
  return {
    id: patient.id,
    riskScore: riskProfile.score,
    riskLevel: riskProfile.riskLevel,
    riskReasons: riskProfile.riskReasons,
  };
});

const dashboardSummary = {
  greeting: 'Good Morning 👋',
  role: 'ASHA Worker',
  title: '🧠 AI Daily Briefing',
  description: 'You have 40 TB patients assigned today.',
  urgentCount: '8 patients require immediate follow-up.',
  highestPriorityPatient: 'Ravi Kumar',
  reasons: [
    'Missed 3 doses',
    'Last follow-up 9 days ago',
    'Reported nausea',
  ],
  recommendation: 'Visit within 24 hours.',
};

function App() {
  const [metrics, setMetrics] = useState(initialMetrics);
  const [view, setView] = useState('welcome');
  const [selectedPatientId, setSelectedPatientId] = useState(1);
  const [selectedUpdate, setSelectedUpdate] = useState('visited');
  const [patientState, setPatientState] = useState(() => patients.map((patient) => ({ ...patient })));
  const [searchTerm, setSearchTerm] = useState('');
  const [riskFilter, setRiskFilter] = useState('All');
  const [villageFilter, setVillageFilter] = useState('All Villages');
  const [visitStatusFilter, setVisitStatusFilter] = useState('All Status');
  const [sortOption, setSortOption] = useState('Highest Risk');
  const [showSuccessNotice, setShowSuccessNotice] = useState(false);
  const [aiInsight, setAiInsight] = useState(null);
  const [priorityChange, setPriorityChange] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [importedPatients, setImportedPatients] = useState([]);
  const [importSummary, setImportSummary] = useState(null);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [exportMessage, setExportMessage] = useState('');

  const priorityPatients = useMemo(() => {
    return patientState
      .map((patient) => {
        const riskProfile = calculateRiskScore(patient);
        const riskScore = riskProfile.score;
        return {
          ...patient,
          riskScore,
          riskLevel: riskProfile.riskLevel,
          reasons: riskProfile.riskReasons.slice(0, 2),
        };
      })
      .sort((a, b) => b.riskScore - a.riskScore)
      .slice(0, 5);
  }, [patientState]);

  const highestPriorityPatient = priorityPatients[0];

  const patientTableRef = useRef(null);

  const villageOptions = useMemo(() => {
    const villages = Array.from(new Set(patientState.map((patient) => patient.village ?? '').filter(Boolean)));
    return ['All Villages', ...villages.sort()];
  }, [patientState]);

  const taskItems = useMemo(() => {
    return [
      `Visit ${priorityPatients[0]?.name ?? 'highest priority patient'}`,
      `Deliver medicine to ${priorityPatients[1]?.name ?? 'next patient'}`,
      `Follow-up ${priorityPatients[2]?.name ?? 'a patient'}`,
      `Refer ${priorityPatients[3]?.name ?? 'a patient'}`,
      `Update records for ${priorityPatients[4]?.name ?? 'a patient'}`,
    ];
  }, [priorityPatients]);

  const remainingVisits = Math.max(metrics.totalPatients - visitMetrics.visitsCompletedToday, 0);
  const progressPercent = metrics.totalPatients ? Math.round((visitMetrics.visitsCompletedToday / metrics.totalPatients) * 100) : 0;

  const viewAllPatients = () => patientTableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const startNewVisit = () => openPatient(highestPriorityPatient?.id ?? selectedPatientId);
  const openSettings = () => window.alert('Settings are not yet available in this prototype.');

  const assignedPatients = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();
    const prepared = patientState.map((patient) => {
      const riskProfile = calculateRiskScore(patient);
      const riskScore = riskProfile.score;
      const riskLevel = riskProfile.riskLevel;
      const latestVisit = [...(patient.visitHistory ?? [])].sort((a, b) => new Date(b.date) - new Date(a.date))[0];
      const visitCompleted = patient.visitStatus === 'Completed' || patient.visitStatus === 'Referred' || (patient.visitHistory ?? []).some((visit) => visit.outcome === 'Completed' || visit.outcome === 'Referral required');
      const status = patient.visitStatus || (visitCompleted ? 'Completed' : 'Pending');

      return {
        ...patient,
        riskScore,
        riskLevel,
        latestVisit,
        visitCompleted,
        status,
      };
    });

    return prepared
      .filter((patient) => {
        if (!normalizedSearch) return true;
        const name = String(patient.name ?? '').toLowerCase();
        const village = String(patient.village ?? '').toLowerCase();
        const idString = String(patient.id ?? '').toLowerCase();
        return name.includes(normalizedSearch) || village.includes(normalizedSearch) || idString.includes(normalizedSearch);
      })
      .filter((patient) => {
        if (riskFilter === 'All') return true;
        if (riskFilter === 'High Risk') return patient.riskLevel === 'HIGH';
        if (riskFilter === 'Medium Risk') return patient.riskLevel === 'MEDIUM';
        if (riskFilter === 'Low Risk') return patient.riskLevel === 'LOW';
        return true;
      })
      .filter((patient) => {
        if (villageFilter === 'All Villages') return true;
        return patient.village === villageFilter;
      })
      .filter((patient) => {
        if (visitStatusFilter === 'All Status') return true;
        return patient.status === visitStatusFilter;
      })
      .sort((a, b) => {
        if (sortOption === 'Highest Risk') return b.riskScore - a.riskScore;
        if (sortOption === 'Lowest Risk') return a.riskScore - b.riskScore;
        if (sortOption === 'Last Follow-up') return b.lastFollowUpDaysAgo - a.lastFollowUpDaysAgo;
        if (sortOption === 'Treatment Day') return a.currentTreatmentDay - b.currentTreatmentDay;
        if (sortOption === 'Alphabetical') return String(a.name).localeCompare(String(b.name));
        return 0;
      });
  }, [patientState, searchTerm, riskFilter, villageFilter, visitStatusFilter, sortOption]);

  const selectedPatient = useMemo(() => {
    const patient = patientState.find((item) => item.id === selectedPatientId) ?? patientState[0];
    if (!patient) return null;

    const riskProfile = calculateRiskScore(patient);
    return {
      ...patient,
      riskScore: riskProfile.score,
      riskLevel: riskProfile.riskLevel,
      riskReasons: riskProfile.riskReasons,
    };
  }, [patientState, selectedPatientId]);

  const riskSummary = useMemo(() => {
    const highRisk = patientState.filter((patient) => {
      const riskProfile = calculateRiskScore(patient);
      return riskProfile.riskLevel === 'HIGH';
    }).length;
    const mediumRisk = patientState.filter((patient) => {
      const riskProfile = calculateRiskScore(patient);
      return riskProfile.riskLevel === 'MEDIUM';
    }).length;
    const lowRisk = patientState.filter((patient) => {
      const riskProfile = calculateRiskScore(patient);
      return riskProfile.riskLevel === 'LOW';
    }).length;

    return { highRisk, mediumRisk, lowRisk };
  }, [patientState]);

  const aiSummary = useMemo(() => {
    const improvedToday = patientState.filter((patient) => {
      const baseline = baselineRiskSnapshot.find((item) => item.id === patient.id);
      if (!baseline) return false;
      return calculateRiskScore(patient).score < baseline.riskScore;
    }).length;

    const urgentFollowUp = patientState.filter((patient) => calculateRiskScore(patient).score >= 80).length;
    const referredToMO = patientState.filter((patient) => patient.comorbidities.includes('Referred to MO')).length;

    return {
      monitored: metrics.totalPatients,
      highRisk: riskSummary.highRisk,
      improvedToday,
      urgentFollowUp,
      referredToMO,
    };
  }, [metrics.totalPatients, patientState, riskSummary.highRisk]);

  const visitMetrics = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const visitsCompletedToday = patientState.filter((patient) => (patient.visitHistory ?? []).some((visit) => visit.date === today)).length;
    const patientsReferred = patientState.filter((patient) => patient.referralRequired || patient.referralStatus === 'Required').length;
    const patientsPending = Math.max(patientState.length - visitsCompletedToday, 0);

    return {
      visitsCompletedToday,
      patientsReferred,
      patientsPending,
    };
  }, [patientState]);

  useEffect(() => {
    if (!showSuccessNotice) return undefined;

    const timer = window.setTimeout(() => setShowSuccessNotice(false), 2400);
    return () => window.clearTimeout(timer);
  }, [showSuccessNotice]);

  useEffect(() => {
    if (!showExportDialog) return undefined;

    const timer = window.setTimeout(() => setShowExportDialog(false), 3200);
    return () => window.clearTimeout(timer);
  }, [showExportDialog]);

  const resetDashboard = () => {
    setMetrics(initialMetrics);
    setShowSuccessNotice(false);
    setAiInsight(null);
    setPriorityChange(null);
    setIsAnalyzing(false);
    setImportedPatients([]);
    setImportSummary(null);
    setShowExportDialog(false);
    setExportMessage('');
    setSelectedUpdate('visited');
    setPatientState(patients.map((patient) => ({ ...patient })));
  };

  const startDemo = () => {
    setView('dashboard');
  };

  const openImportPage = () => {
    setView('import');
  };

  const handleImport = (summary) => {
    const records = summary.records ?? [];
    setImportSummary(summary);
    setImportedPatients(records);
    setPatientState(records);
    setSelectedPatientId(records[0]?.id ?? 1);
    setMetrics({
      totalPatients: records.length,
      highRisk: records.filter((patient) => calculateRiskScore(patient).riskLevel === 'HIGH').length,
      mediumRisk: records.filter((patient) => calculateRiskScore(patient).riskLevel === 'MEDIUM').length,
      lowRisk: records.filter((patient) => calculateRiskScore(patient).riskLevel === 'LOW').length,
    });
  };

  const showQueue = () => {
    setView('queue');
  };

  const openPatient = (patientId) => {
    setSelectedPatientId(patientId);
    setView('details');
  };

  const savePatientUpdate = (formData = {}) => {
    const previousPatient = patientState.find((patient) => patient.id === selectedPatientId);
    const previousHighPriorityPatient = priorityPatients[0];
    setIsAnalyzing(true);

    window.setTimeout(() => {
      setPatientState((current) => {
        const nextState = current.map((patient) => {
          if (patient.id === selectedPatientId) {
            const updatedPatient = { ...patient };
            const visitDate = formData.visitDate || new Date().toISOString().slice(0, 10);
            const medicineTaken = formData.medicineTaken === 'Yes';
            const missedDose = Number(formData.missedDose ?? patient.missedDoses ?? 0);
            const symptoms = Array.isArray(formData.symptoms) ? formData.symptoms : [];
            const sideEffectsText = String(formData.sideEffects ?? '').trim();
            const patientAvailable = formData.patientAvailable === 'Yes';
            const referralRequired = formData.referralRequired === 'Yes';
            const notes = String(formData.additionalNotes ?? '').trim();
            const visitOutcome = referralRequired ? 'Referral required' : medicineTaken ? (missedDose > 0 ? 'Medication adherence concern' : 'Completed') : 'Patient unavailable';

            updatedPatient.lastFollowUpDaysAgo = patientAvailable ? 0 : Math.max(updatedPatient.lastFollowUpDaysAgo + 1, 1);
            updatedPatient.missedDoses = missedDose;
            updatedPatient.medicineTaken = medicineTaken;
            updatedPatient.symptoms = symptoms;
            updatedPatient.patientAvailable = patientAvailable;
            updatedPatient.referralRequired = referralRequired;
            updatedPatient.referralStatus = referralRequired ? 'Required' : 'Not Required';
            updatedPatient.visitStatus = referralRequired ? 'Referred' : medicineTaken ? 'Completed' : 'Pending';
            updatedPatient.lastVisitDate = visitDate;
            updatedPatient.visitDate = visitDate;
            updatedPatient.notes = notes || updatedPatient.notes;
            updatedPatient.additionalNotes = notes || updatedPatient.additionalNotes;
            updatedPatient.sideEffects = sideEffectsText
              ? [...new Set([...updatedPatient.sideEffects, ...sideEffectsText.split(/[\n,;]+/).map((entry) => entry.trim()).filter(Boolean)])]
              : updatedPatient.sideEffects;
            updatedPatient.sideEffectsDescription = sideEffectsText || updatedPatient.sideEffectsDescription;
            updatedPatient.visitHistory = [
              ...(updatedPatient.visitHistory ?? []),
              {
                date: visitDate,
                outcome: visitOutcome,
                medicineTaken,
                symptoms,
                notes,
                referralRequired,
              },
            ];

            const riskProfile = calculateRiskScore(updatedPatient);
            updatedPatient.riskScore = riskProfile.score;
            updatedPatient.riskLevel = riskProfile.riskLevel;
            updatedPatient.riskReasons = riskProfile.riskReasons;
            return updatedPatient;
          }
          return patient;
        });

        const updatedPatient = nextState.find((patient) => patient.id === selectedPatientId);
        const previousRiskScore = previousPatient?.riskScore ?? calculateRiskScore(previousPatient).score;
        const nextRiskScore = updatedPatient?.riskScore ?? 0;
        const riskDelta = nextRiskScore - previousRiskScore;

        setAiInsight(
          riskDelta <= 0
            ? {
                type: 'insight',
                title: '🧠 AI Insight',
                scoreChange: `${previousRiskScore}% → ${nextRiskScore}%`,
                reason: [
                  'Follow-up completed today',
                  'Medicine adherence confirmed',
                  'Recent follow-up gap removed',
                ],
                recommendation: 'Continue routine monitoring.',
              }
            : {
                type: 'alert',
                title: '⚠ AI Alert',
                scoreChange: `${previousRiskScore}% → ${nextRiskScore}%`,
                reason: [
                  'Missed another dose',
                  'Follow-up delayed',
                  'Intervention needed urgently',
                ],
                recommendation: 'Visit within 24 hours.',
              },
        );

        const nextHighestPatient = nextState
          .map((patient) => {
            const riskProfile = calculateRiskScore(patient);
            return {
              ...patient,
              riskScore: riskProfile.score,
              riskLevel: riskProfile.riskLevel,
            };
          })
          .sort((a, b) => b.riskScore - a.riskScore)[0];

        setPriorityChange(
          previousHighPriorityPatient && nextHighestPatient && previousHighPriorityPatient.id !== nextHighestPatient.id
            ? {
                name: nextHighestPatient.name,
                reason: 'Highest predicted treatment interruption risk.',
              }
            : null,
        );

        const updatedMetrics = {
          totalPatients: nextState.length,
          highRisk: nextState.filter((patient) => calculateRiskScore(patient).riskLevel === 'HIGH').length,
          mediumRisk: nextState.filter((patient) => calculateRiskScore(patient).riskLevel === 'MEDIUM').length,
          lowRisk: nextState.filter((patient) => calculateRiskScore(patient).riskLevel === 'LOW').length,
        };
        setMetrics(updatedMetrics);
        setShowSuccessNotice(true);
        setIsAnalyzing(false);
        return nextState;
      });
      setView('dashboard');
    }, 1000);
  };

  const exportUpdatedRecords = () => {
    const rows = patientState.map((patient) => {
      const riskProfile = calculateRiskScore(patient);
      const latestVisit = [...(patient.visitHistory ?? [])].sort((a, b) => new Date(b.date) - new Date(a.date))[0];

      return {
        'Patient ID': patient.id,
        Name: patient.name,
        Age: patient.age,
        Gender: patient.gender,
        Village: patient.village,
        'Treatment Day': patient.currentTreatmentDay,
        'Missed Doses': patient.missedDoses,
        'Last Follow-up Days': patient.lastFollowUpDaysAgo,
        'Side Effects': (patient.sideEffects ?? []).join(', '),
        Comorbidities: (patient.comorbidities ?? []).join(', '),
        'Distance from PHC': patient.distanceFromPHC,
        'Risk Score': riskProfile.score,
        'Risk Level': riskProfile.riskLevel,
        'Updated Visit Status': patient.visitStatus ?? (latestVisit ? 'Completed' : 'Pending'),
        'Visit Date': latestVisit?.date ?? patient.lastVisitDate ?? '',
        'Referral Status': patient.referralRequired ? 'Yes' : 'No',
        'Medicine Taken': patient.medicineTaken ? 'Yes' : 'No',
        Symptoms: (patient.symptoms ?? []).join(', '),
        Notes: patient.notes ?? patient.additionalNotes ?? '',
      };
    });

    const workbook = utils.book_new();
    const worksheet = utils.json_to_sheet(rows);
    utils.book_append_sheet(workbook, worksheet, 'Updated Records');

    const fileName = `sahay-ai-updated-records-${new Date().toISOString().slice(0, 10)}.xlsx`;
    writeFile(workbook, fileName);

    setExportMessage('Export Complete');
    setShowExportDialog(true);
  };

  if (view === 'import') {
    return (
      <ImportPatientRecordsPage
        onImport={handleImport}
        onBack={() => setView('dashboard')}
        onProceedToDashboard={() => setView('dashboard')}
      />
    );
  }

  if (view === 'queue') {
    return (
      <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(37,99,235,0.12),_transparent_32%),linear-gradient(135deg,_#f8fafc_0%,_#eef5ff_100%)] px-4 py-8 text-slate-800">
        <div className="mx-auto flex max-w-5xl flex-col gap-6 rounded-[32px] border border-slate-200 bg-white p-8 shadow-soft">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Priority Queue</p>
              <h1 className="mt-2 text-3xl font-semibold">Live follow-up prioritization</h1>
            </div>
            <button
              onClick={() => setView('dashboard')}
              className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:border-primary hover:text-primary"
            >
              Back to Dashboard
            </button>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {priorityPatients.map((patient) => (
              <PriorityPatientCard
                key={patient.id}
                patient={patient}
                riskScore={patient.riskScore}
                riskLevel={patient.riskLevel}
                reason={patient.reason}
                onViewDetails={() => openPatient(patient.id)}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (view === 'details' && selectedPatient) {
    return (
      <PatientDetailView
        patient={selectedPatient}
        selectedUpdate={selectedUpdate}
        onSelectUpdate={setSelectedUpdate}
        onSave={savePatientUpdate}
        onBack={() => setView('dashboard')}
      />
    );
  }

  if (view === 'dashboard') {
    return (
      <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(37,99,235,0.12),_transparent_32%),linear-gradient(135deg,_#f8fafc_0%,_#eef5ff_100%)] px-4 py-6 text-slate-800 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
          <DashboardHeader />

          <div className="fade-in-card rounded-[32px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Quick Actions</p>
                <h2 className="mt-2 text-2xl font-semibold text-slate-900">Workflow shortcuts</h2>
              </div>
              <div className="flex flex-wrap gap-3">
                <button onClick={openImportPage} className="rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700">
                  Import Patient Records
                </button>
                <button onClick={() => setView('queue')} className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:border-primary hover:text-primary">
                  View Priority Queue
                </button>
                <button onClick={exportUpdatedRecords} className="rounded-2xl border border-primary/20 bg-primary/10 px-5 py-3 text-sm font-semibold text-primary transition hover:bg-primary/20">
                  Download Updated Excel
                </button>
                <button onClick={resetDashboard} className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:border-primary hover:text-primary">
                  Reset Demo
                </button>
              </div>
            </div>
          </div>

          {importSummary ? (
            <div className="fade-in-card rounded-[24px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 shadow-sm">
              Imported {importSummary.patientCount} patients from {importSummary.fileName}. The dashboard is now using the uploaded records.
            </div>
          ) : null}

          {isAnalyzing ? (
            <div className="fade-in-card rounded-[24px] border border-primary/20 bg-primary/10 px-4 py-3 text-sm font-medium text-primary shadow-sm">
              Analyzing Patient Risk...
            </div>
          ) : null}

          {showSuccessNotice ? (
            <div className="fade-in-card rounded-[24px] border border-medical/20 bg-medical/10 px-4 py-3 text-sm font-medium text-medical shadow-sm">
              ✓ Follow-up successfully recorded. AI risk score updated. Priority queue refreshed.
            </div>
          ) : null}

          {priorityChange ? (
            <div className="fade-in-card rounded-[24px] border border-primary/20 bg-primary/10 px-4 py-3 text-sm font-medium text-primary shadow-sm">
              Priority Queue Updated • {priorityChange.name} is now Patient #1. Reason: {priorityChange.reason}
            </div>
          ) : null}

          {aiInsight ? (
            <section className="fade-in-card rounded-[32px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">{aiInsight.title}</p>
                  <h3 className="mt-2 text-xl font-semibold text-slate-900">Risk changed from {aiInsight.scoreChange}</h3>
                  <div className="mt-4 space-y-2 text-sm leading-7 text-slate-600">
                    <p className="font-semibold text-slate-700">Reason:</p>
                    <ul className="space-y-1">
                      {aiInsight.reason.map((item) => (
                        <li key={item} className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-primary" />{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Current Recommendation</p>
                  <p className="mt-2 text-sm text-slate-700">{aiInsight.recommendation}</p>
                </div>
              </div>
            </section>
          ) : null}

          <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
            <section className="fade-in-card rounded-[32px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
              <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Today's AI Summary</p>
              <h3 className="mt-2 text-2xl font-semibold text-slate-900">{aiSummary.monitored} patients monitored</h3>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">High Risk</p>
                  <p className="mt-2 text-xl font-semibold text-slate-900">{aiSummary.highRisk}</p>
                </div>
                <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Improved Today</p>
                  <p className="mt-2 text-xl font-semibold text-slate-900">{aiSummary.improvedToday}</p>
                </div>
                <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Urgent Follow-up</p>
                  <p className="mt-2 text-xl font-semibold text-slate-900">{aiSummary.urgentFollowUp}</p>
                </div>
                <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Referred to MO</p>
                  <p className="mt-2 text-xl font-semibold text-slate-900">{aiSummary.referredToMO}</p>
                </div>
              </div>
            </section>

            <section className="fade-in-card rounded-[32px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">Patient Record Source</p>
              <h3 className="mt-2 text-2xl font-semibold text-slate-900">Excel Import Prototype</h3>
              <p className="mt-3 text-sm font-semibold text-slate-700">Future Integration • Nikshay</p>
              <p className="mt-2 text-sm text-slate-600">Prototype using Excel import with future Nikshay integration.</p>
              <div className="mt-5 grid gap-3 text-sm text-slate-600">
                <div className="rounded-[18px] border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Records Synced</p>
                  <p className="mt-2 text-lg font-semibold text-slate-900">{metrics.totalPatients}</p>
                </div>
                <div className="rounded-[18px] border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Last Sync</p>
                  <p className="mt-2 text-lg font-semibold text-slate-900">{importSummary?.uploadedAt ?? 'Today • 08:30 AM'}</p>
                </div>
                <div className="rounded-[18px] border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Status</p>
                  <p className="mt-2 text-lg font-semibold text-slate-900">{importSummary?.validationStatus ?? 'Ready to import'}</p>
                </div>
              </div>
            </section>
          </div>

          <section className="fade-in-card rounded-[32px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Assigned TB Patients</p>
                <h3 className="mt-2 text-2xl font-semibold text-slate-900">All assigned patients</h3>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
                <label className="flex w-full items-center gap-3 rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 sm:w-auto">
                  <span className="text-slate-500">Search</span>
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Name, Village, or ID"
                    className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
                  />
                </label>
                <label className="flex items-center gap-3 rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                  <span className="text-slate-500">Sort</span>
                  <select
                    value={sortOption}
                    onChange={(event) => setSortOption(event.target.value)}
                    className="bg-transparent text-sm text-slate-900 outline-none"
                  >
                    <option>Highest Risk</option>
                    <option>Lowest Risk</option>
                    <option>Last Follow-up</option>
                    <option>Treatment Day</option>
                    <option>Alphabetical</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {['All', 'High Risk', 'Medium Risk', 'Low Risk', 'Completed Visits', 'Pending Visits'].map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setSelectedFilter(filter)}
                  className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${selectedFilter === filter ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200 bg-white text-slate-600 hover:border-primary hover:text-primary'}`}
                >
                  {filter}
                </button>
              ))}
            </div>

            <div className="mt-6 overflow-hidden rounded-[20px] border border-slate-200 bg-slate-50">
              <div className="sticky top-0 z-10 grid grid-cols-[1.8fr_1fr_1fr_1fr_1fr_0.7fr] gap-3 border-b border-slate-200 bg-slate-100 px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                <span>Name</span>
                <span>Village</span>
                <span>Treatment Day</span>
                <span>Risk</span>
                <span>Last Follow-up</span>
                <span className="text-right">Action</span>
              </div>
              <div className="max-h-[520px] overflow-y-auto">
                {assignedPatients.map((patient) => {
                  const badgeClass = patient.riskLevel === 'HIGH'
                    ? 'bg-red-50 text-red-600 border-red-200'
                    : patient.riskLevel === 'MEDIUM'
                      ? 'bg-amber-50 text-amber-600 border-amber-200'
                      : 'bg-medical/10 text-medical border-medical/30';

                  return (
                    <div key={patient.id} className="grid grid-cols-[1.8fr_1fr_1fr_1fr_1fr_0.7fr] items-center gap-3 border-b border-slate-200 bg-white px-4 py-4 text-sm text-slate-700 last:border-b-0">
                      <div>
                        <p className="font-semibold text-slate-900">{patient.name}</p>
                        <p className="text-xs text-slate-500">ID: {patient.id}</p>
                      </div>
                      <div>{patient.village}</div>
                      <div>Day {patient.currentTreatmentDay}</div>
                      <div>
                        <p className="font-semibold text-slate-900">{patient.riskScore}%</p>
                        <span className={`inline-flex rounded-full border px-2 py-1 text-[11px] font-semibold ${badgeClass}`}>{patient.riskLevel}</span>
                      </div>
                      <div>{patient.lastFollowUpDaysAgo} days ago</div>
                      <div className="flex justify-end">
                        <button
                          onClick={() => openPatient(patient.id)}
                          className="rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-primary hover:text-primary"
                        >
                          View Details
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="fade-in-card rounded-[32px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Today's Expected Impact</p>
            <h3 className="mt-2 text-2xl font-semibold text-slate-900">If today's recommendations are completed</h3>
            <div className="mt-5 grid gap-3 md:grid-cols-3">
              <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-4">
                <p className="text-sm font-semibold text-slate-800">Estimated</p>
                <p className="mt-2 text-xl font-semibold text-slate-900">{aiSummary.highRisk} high-risk patients contacted</p>
              </div>
              <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-4">
                <p className="text-sm font-semibold text-slate-800">Expected Outcome</p>
                <p className="mt-2 text-xl font-semibold text-slate-900">Reduced probability of treatment interruption</p>
              </div>
              <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-4">
                <p className="text-sm font-semibold text-slate-800">Workflow Benefit</p>
                <p className="mt-2 text-xl font-semibold text-slate-900">Improved follow-up efficiency</p>
              </div>
            </div>
          </section>

          <section className="grid gap-4 md:grid-cols-3">
            <div className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-soft">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Today's Visits Completed</p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">{visitMetrics.visitsCompletedToday}</p>
            </div>
            <div className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-soft">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Patients Referred</p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">{visitMetrics.patientsReferred}</p>
            </div>
            <div className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-soft">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Patients Pending</p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">{visitMetrics.patientsPending}</p>
            </div>
          </section>

          <section className="rounded-[32px] border border-slate-200 bg-gradient-to-br from-primary to-sky-500 p-6 text-white shadow-soft sm:p-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-sm font-semibold uppercase tracking-[0.3em] text-blue-100">🧠 AI Daily Briefing</p>
                <h2 className="mt-3 text-2xl font-semibold sm:text-3xl">You have {metrics.totalPatients} TB patients assigned today.</h2>
                <p className="mt-3 text-base leading-7 text-blue-50">{riskSummary.highRisk} patients require immediate follow-up.</p>
              </div>
              <div className="rounded-[24px] border border-white/20 bg-white/10 px-4 py-3 text-sm text-blue-50 backdrop-blur">
                <p className="font-semibold text-white">Highest Priority Patient</p>
                <p className="mt-1 text-2xl font-semibold text-white">{highestPriorityPatient?.name ?? 'Ravi Kumar'}</p>
                <p className="mt-2 text-sm text-blue-50">{highestPriorityPatient?.reason ?? 'Missed 3 doses • Follow-up overdue'}</p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="rounded-[24px] border border-white/20 bg-white/10 p-5 backdrop-blur">
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-100">Reason</p>
                <ul className="mt-3 space-y-2 text-sm text-blue-50">
                  <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-white" />{highestPriorityPatient?.reason ?? 'Missed 3 doses • Follow-up overdue'}</li>
                  <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-white" />Current risk score: {highestPriorityPatient?.riskScore ?? 0}%</li>
                  <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-white" />{highestPriorityPatient?.riskLevel ?? 'HIGH'} priority based on latest updates</li>
                </ul>
              </div>
              <div className="rounded-[24px] border border-white/20 bg-white/10 p-5 backdrop-blur">
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-100">AI Recommendation</p>
                <p className="mt-3 text-xl font-semibold text-white">Visit within 24 hours.</p>
                <p className="mt-3 text-sm leading-7 text-blue-50">The current prioritization model highlights urgent follow-up needs based on adherence risk, symptoms, and recent outreach gaps.</p>
              </div>
            </div>
          </section>

          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <StatCard icon="👥" value={metrics.totalPatients} label="Total Patients" tone="bg-primary/10 text-primary" />
            <StatCard icon="🚨" value={riskSummary.highRisk} label="High Risk" tone="bg-red-50 text-red-600" />
            <StatCard icon="⚠️" value={riskSummary.mediumRisk} label="Medium Risk" tone="bg-amber-50 text-amber-600" />
            <StatCard icon="✅" value={riskSummary.lowRisk} label="Low Risk" tone="bg-medical/10 text-medical" />
          </section>

          <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Today's Priority Queue</p>
                <h3 className="mt-2 text-2xl font-semibold text-slate-900">Patients who need attention first today</h3>
                <p className="mt-2 text-sm leading-7 text-slate-500">A transparent view of the highest-risk patients based on missed doses, follow-up gaps, and symptoms.</p>
              </div>
              <div className="rounded-full bg-slate-50 px-4 py-2 text-sm font-medium text-slate-600">Top 3 based on urgency</div>
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-3">
              {priorityPatients.map((patient) => (
                <PriorityPatientCard
                  key={patient.id}
                  patient={patient}
                  riskScore={patient.riskScore}
                  riskLevel={patient.riskLevel}
                  reason={patient.reason}
                  onViewDetails={() => openPatient(patient.id)}
                />
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-3 rounded-[32px] border border-slate-200 bg-white p-6 shadow-soft sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Next Step</p>
              <h3 className="mt-2 text-xl font-semibold text-slate-900">Advance the queue in Sprint 2</h3>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <button onClick={openImportPage} className="rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700">
                Import Patient Records
              </button>
              <button onClick={exportUpdatedRecords} className="rounded-2xl border border-primary/20 bg-primary/10 px-5 py-3 text-sm font-semibold text-primary transition hover:bg-primary/20">
                Download Updated Excel
              </button>
              <button onClick={() => setView('queue')} className="rounded-2xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:border-primary hover:text-primary">
                View Priority Queue
              </button>
              <button onClick={resetDashboard} className="rounded-2xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:border-primary hover:text-primary">
                Reset Demo
              </button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(37,99,235,0.12),_transparent_35%),linear-gradient(135deg,_#f8fafc_0%,_#eef5ff_100%)] px-4 py-8 text-slate-800 sm:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl items-center justify-center">
        <div className="w-full rounded-[36px] border border-slate-200 bg-white/90 p-6 shadow-soft backdrop-blur sm:p-8 lg:p-12">
          <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
            <div className="relative flex h-24 w-24 items-center justify-center rounded-[30px] bg-gradient-to-br from-primary to-sky-500 shadow-lg shadow-blue-500/20">
              <div className="absolute inset-2 rounded-[24px] border border-white/30" />
              <div className="relative text-4xl">🧠</div>
            </div>

            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-600">
              <span className="h-2.5 w-2.5 rounded-full bg-medical" />
              Trusted by community health teams
            </div>

            <h1 className="mt-6 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">Sahay AI</h1>
            <p className="mt-4 max-w-2xl text-xl font-medium leading-8 text-slate-700 sm:text-2xl">
              AI-Powered Decision Support for ASHA Workers
            </p>
            <p className="mt-4 max-w-2xl text-base leading-8 text-slate-600 sm:text-lg">
              Helping Community Health Workers identify high-risk TB patients faster using explainable AI.
            </p>

            <button
              onClick={startDemo}
              className="mt-8 inline-flex items-center justify-center rounded-2xl bg-primary px-7 py-3.5 text-base font-semibold text-white shadow-lg shadow-blue-600/20 transition duration-200 hover:-translate-y-0.5 hover:bg-blue-700"
            >
              Start Demo
            </button>

            <div className="mt-8 flex flex-col flex-wrap items-center justify-center gap-3 sm:flex-row">
              <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm">
                <span className="text-base">🧭</span>
                AI Risk Prioritization
              </div>
              <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm">
                <span className="text-base">🔍</span>
                Explainable Decisions
              </div>
              <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm">
                <span className="text-base">⚡</span>
                Faster Follow-up
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
