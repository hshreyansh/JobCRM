const fs = require('fs');
const path = require('path');
const { cleanCandidatesCsv, parseNoticePeriod, normalizeStage } = require('../src/services/csvCleaner');

describe('csvCleaner', () => {
  test('normalizes varied notice periods into days', () => {
    expect(parseNoticePeriod('immediate').days).toBe(0);
    expect(parseNoticePeriod('2 weeks').days).toBe(14);
    expect(parseNoticePeriod('1 month').days).toBe(30);
    expect(parseNoticePeriod('45 days').days).toBe(45);
    expect(parseNoticePeriod('not specified').days).toBe(30);
  });

  test('normalizes inconsistent stage names', () => {
    expect(normalizeStage('interviewing').stage).toBe('Interview');
    expect(normalizeStage('INTERVIEW').stage).toBe('Interview');
    expect(normalizeStage('screen').stage).toBe('Screening');
    expect(normalizeStage('unknown_stage').stage).toBe('Applied');
  });

  test('cleans messy_candidates.csv: drops missing email, deduplicates, and reports changes', () => {
    const csvPath = path.resolve(__dirname, '../../data/messy_candidates.csv');
    const csvText = fs.readFileSync(csvPath, 'utf-8');
    const { candidates, report, summary } = cleanCandidatesCsv(csvText);

    expect(summary.totalRows).toBe(9);
    expect(summary.validCount).toBe(7);
    expect(summary.droppedCount).toBe(2);

    // Missing email row (Kabir Das) was dropped
    expect(report.some((r) => r.action === 'dropped' && r.issues[0].includes('email'))).toBe(true);

    // Duplicate email (vikram.rao@example.com) kept the more complete row
    const vikram = candidates.find((c) => c.email === 'vikram.rao@example.com');
    expect(vikram).toBeDefined();
    expect(vikram.phone).toBe('+91-9988776655');
    expect(vikram.noticePeriodDays).toBe(14);
    expect(report.some((r) => r.action === 'deduplicated' && r.email === 'vikram.rao@example.com')).toBe(true);
  });
});
