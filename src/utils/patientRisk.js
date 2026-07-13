const calculateRiskScore = (patient) => {
  const riskReasons = [];
  let score = 0;

  if (patient.missedDoses >= 3) {
    score += 40;
    riskReasons.push('Missed 3 or more doses');
  } else if (patient.missedDoses === 2) {
    score += 20;
    riskReasons.push('Missed 2 doses');
  } else if (patient.missedDoses === 1) {
    score += 10;
    riskReasons.push('Missed 1 dose');
  }

  if (patient.sideEffects && patient.sideEffects.length > 0) {
    score += 20;
    riskReasons.push('Side effects reported');
  }

  if (patient.lastFollowUpDaysAgo > 7) {
    score += 15;
    riskReasons.push('Follow-up overdue');
  }

  if (patient.distanceFromPHC > 10) {
    score += 10;
    riskReasons.push('Long distance to PHC');
  }

  if (patient.comorbidities?.includes('Diabetes')) {
    score += 15;
    riskReasons.push('Diabetes comorbidity');
  }

  if (patient.comorbidities?.includes('COPD')) {
    score += 15;
    riskReasons.push('COPD comorbidity');
  }

  if (patient.comorbidities?.includes('HIV')) {
    score += 20;
    riskReasons.push('HIV comorbidity');
  }

  const cappedScore = Math.min(score, 100);
  const riskLevel = cappedScore >= 80 ? 'HIGH' : cappedScore >= 60 ? 'MEDIUM' : 'LOW';

  return {
    score: cappedScore,
    riskLevel,
    riskReasons,
  };
};

const getRiskLevel = (score) => {
  if (score >= 80) return 'HIGH';
  if (score >= 60) return 'MEDIUM';
  return 'LOW';
};

export { calculateRiskScore, getRiskLevel };
