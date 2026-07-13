import { useState } from 'react';
import { read, utils } from 'xlsx';

const expectedColumns = [
  'Patient ID',
  'Name',
  'Age',
  'Gender',
  'Village',
  'Treatment Day',
  'Missed Doses',
  'Last Follow-up Days',
  'Side Effects',
  'Comorbidities',
  'Distance from PHC',
];

const normalizeHeader = (value) => String(value ?? '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

const parseListValue = (value) => {
  if (Array.isArray(value)) {
    return value.filter(Boolean).map((item) => String(item).trim()).filter(Boolean);
  }

  if (typeof value === 'string') {
    return value
      .split(/[;,]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
};

const buildPatientFromRow = (row, index) => {
  const patientId = row['Patient ID'] ?? row.patientId ?? row.id ?? index + 1;
  const name = row.Name ?? row.name ?? `Patient ${index + 1}`;
  const age = Number(row.Age ?? row.age ?? 0);
  const gender = row.Gender ?? row.gender ?? 'Unknown';
  const village = row.Village ?? row.village ?? 'Unknown';
  const currentTreatmentDay = Number(row['Treatment Day'] ?? row.treatmentDay ?? row.treatment ?? 0);
  const missedDoses = Number(row['Missed Doses'] ?? row.missedDoses ?? 0);
  const lastFollowUpDaysAgo = Number(row['Last Follow-up Days'] ?? row.lastFollowUpDays ?? row.lastFollowUpDaysAgo ?? 0);
  const sideEffects = parseListValue(row['Side Effects'] ?? row.sideEffects ?? []);
  const comorbidities = parseListValue(row.Comorbidities ?? row.comorbidities ?? []);
  const distanceFromPHC = Number(row['Distance from PHC'] ?? row.distanceFromPHC ?? row.distance ?? 0);

  return {
    id: Number(patientId) || index + 1,
    name: String(name),
    age: Number.isFinite(age) ? age : 0,
    gender: String(gender),
    village: String(village),
    currentTreatmentDay: Number.isFinite(currentTreatmentDay) ? currentTreatmentDay : 0,
    missedDoses: Number.isFinite(missedDoses) ? missedDoses : 0,
    lastFollowUpDaysAgo: Number.isFinite(lastFollowUpDaysAgo) ? lastFollowUpDaysAgo : 0,
    sideEffects,
    sideEffectsDescription: sideEffects.length > 0 ? `Reported: ${sideEffects.join(', ')}` : 'No significant side effects reported.',
    comorbidities,
    distanceFromPHC: Number.isFinite(distanceFromPHC) ? distanceFromPHC : 0,
    lastVisitDate: new Date().toISOString().slice(0, 10),
  };
};

const ImportPatientRecordsPage = ({ onImport, onBack, onProceedToDashboard }) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [fileName, setFileName] = useState('');

  const handleUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setErrorMessage('');
    setResult(null);
    setFileName(file.name);

    try {
      const workbook = read(await file.arrayBuffer(), { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rows = utils.sheet_to_json(sheet, { defval: '' });

      if (!rows.length) {
        throw new Error('The uploaded file is empty.');
      }

      const availableHeaders = Object.keys(rows[0]).map(normalizeHeader);
      const missingColumns = expectedColumns.filter((column) => !availableHeaders.includes(normalizeHeader(column)));

      if (missingColumns.length > 0) {
        setResult({
          validationStatus: 'Needs attention',
          validationMessage: `Missing required columns: ${missingColumns.join(', ')}`,
          patientCount: 0,
          fileName: file.name,
          uploadedAt: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
        });
        setIsProcessing(false);
        return;
      }

      const patientRecords = rows.map(buildPatientFromRow);
      const summary = {
        fileName: file.name,
        patientCount: patientRecords.length,
        uploadedAt: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
        validationStatus: 'Valid',
        validationMessage: 'All required columns found. Ready for AI analysis.',
        records: patientRecords,
      };

      setResult(summary);
      onImport(summary);
    } catch (error) {
      setErrorMessage(error.message || 'Unable to read the selected file.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(37,99,235,0.12),_transparent_32%),linear-gradient(135deg,_#f8fafc_0%,_#eef5ff_100%)] px-4 py-6 text-slate-800 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-5xl flex-col gap-6">
        <header className="rounded-[28px] border border-slate-200 bg-white/90 px-4 py-4 shadow-soft backdrop-blur sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Import Patient Records</p>
              <h1 className="mt-2 text-2xl font-semibold text-slate-900">Prototype using Excel import with future Nikshay integration.</h1>
            </div>
            <button
              onClick={onBack}
              className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-primary hover:text-primary"
            >
              ← Back to Dashboard
            </button>
          </div>
        </header>

        <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.3em] text-primary">Excel Upload</p>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">Upload a spreadsheet to begin AI prioritization</h2>
              <p className="mt-3 text-sm leading-7 text-slate-600">This prototype simulates how Primary Health Centres can import TB patient records from Excel files before running AI triage.</p>
            </div>
            <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
              Supported: .xlsx .xls .csv
            </div>
          </div>

          <label className="mt-6 flex cursor-pointer flex-col items-center justify-center rounded-[24px] border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center transition hover:border-primary hover:bg-blue-50/40">
            <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleUpload} />
            <div className="text-3xl">📥</div>
            <p className="mt-3 text-lg font-semibold text-slate-900">Choose a patient spreadsheet</p>
            <p className="mt-2 text-sm text-slate-600">Upload a file containing TB patient records exported from Excel or maintained locally.</p>
          </label>

          {isProcessing ? (
            <div className="mt-5 rounded-[20px] border border-primary/20 bg-primary/10 px-4 py-3 text-sm font-medium text-primary">
              Processing spreadsheet and validating patient columns...
            </div>
          ) : null}

          {errorMessage ? (
            <div className="mt-5 rounded-[20px] border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {errorMessage}
            </div>
          ) : null}

          {result ? (
            <div className="mt-6 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-5">
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">Import Summary</p>
                <h3 className="mt-2 text-2xl font-semibold text-slate-900">{result.patientCount} Patients Imported</h3>
                <p className="mt-3 text-sm leading-7 text-slate-600">Ready for AI Analysis</p>
                <button
                  onClick={onProceedToDashboard}
                  className="mt-5 rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
                >
                  Proceed to Dashboard
                </button>
              </div>
              <div className="rounded-[24px] border border-slate-200 bg-white p-5">
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">Upload Details</p>
                <div className="mt-4 space-y-3 text-sm text-slate-600">
                  <div className="rounded-[18px] border border-slate-200 bg-slate-50 px-4 py-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">File Name</p>
                    <p className="mt-1 font-semibold text-slate-800">{result.fileName || fileName}</p>
                  </div>
                  <div className="rounded-[18px] border border-slate-200 bg-slate-50 px-4 py-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Number of Patients</p>
                    <p className="mt-1 font-semibold text-slate-800">{result.patientCount}</p>
                  </div>
                  <div className="rounded-[18px] border border-slate-200 bg-slate-50 px-4 py-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Upload Time</p>
                    <p className="mt-1 font-semibold text-slate-800">{result.uploadedAt}</p>
                  </div>
                  <div className="rounded-[18px] border border-slate-200 bg-slate-50 px-4 py-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Validation Status</p>
                    <p className="mt-1 font-semibold text-slate-800">{result.validationStatus}</p>
                    <p className="mt-2 text-sm text-slate-600">{result.validationMessage}</p>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
};

export default ImportPatientRecordsPage;
