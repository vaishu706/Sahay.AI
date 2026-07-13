import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateRiskScore } from './patientRisk.js';

test('calculateRiskScore returns a capped high-risk score with reasons', () => {
  const patient = {
    missedDoses: 3,
    sideEffects: ['nausea'],
    lastFollowUpDaysAgo: 9,
    distanceFromPHC: 11,
    comorbidities: ['Diabetes'],
  };

  const result = calculateRiskScore(patient);

  assert.equal(result.score, 100);
  assert.equal(result.riskLevel, 'HIGH');
  assert.ok(result.riskReasons.some((reason) => reason.includes('Missed 3 or more doses')));
  assert.ok(result.riskReasons.some((reason) => reason.includes('Side effects')));
});

test('calculateRiskScore returns a low-risk score for stable patients', () => {
  const patient = {
    missedDoses: 0,
    sideEffects: [],
    lastFollowUpDaysAgo: 2,
    distanceFromPHC: 3,
    comorbidities: [],
  };

  const result = calculateRiskScore(patient);

  assert.equal(result.score, 0);
  assert.equal(result.riskLevel, 'LOW');
  assert.deepEqual(result.riskReasons, []);
});
