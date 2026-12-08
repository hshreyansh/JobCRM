const { STAGES } = require('../config/constants');

const STAGE_MAP = {
  applied: 'Applied',
  apply: 'Applied',
  new: 'Applied',
  screening: 'Screening',
  screen: 'Screening',
  phone_screen: 'Screening',
  interview: 'Interview',
  interviewing: 'Interview',
  technical: 'Interview',
  offer: 'Offer',
  offered: 'Offer',
  hired: 'Hired',
  accepted: 'Hired',
  rejected: 'Rejected',
  reject: 'Rejected',
  declined: 'Rejected',
};

/**
 * Parse a single CSV line handling double-quoted fields.
 */
function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

/**
 * Parse CSV text into an array of raw row objects keyed by lowercased header.
 */
function parseCsv(csvText) {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((line) => line.trim().length > 0);

  if (lines.length < 2) {
    return [];
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const rows = [];

  for (let i = 1; i < lines.length; i += 1) {
    const values = parseCsvLine(lines[i]);
    const row = {};
    headers.forEach((header, idx) => {
      row[header] = values[idx] !== undefined ? values[idx] : '';
    });
    rows.push({ rowNumber: i + 1, data: row });
  }

  return rows;
}

function normalizeWhitespace(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function toTitleCase(value) {
  return normalizeWhitespace(value)
    .toLowerCase()
    .split(' ')
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Convert varied notice period strings ("immediate", "2 weeks", "1 month", "30 days")
 * into an integer number of days.
 */
function parseNoticePeriod(raw) {
  const cleaned = normalizeWhitespace(raw).toLowerCase();
  if (!cleaned) {
    return { days: 30, changed: true, reason: 'Missing notice period defaulted to 30 days' };
  }
  if (/^(immediate|immediately|0\s*days?|asap|now)$/.test(cleaned)) {
    return { days: 0, changed: cleaned !== '0', reason: `Normalized "${raw.trim()}" to 0 days` };
  }

  const weekMatch = cleaned.match(/^(\d+)\s*(week|weeks|wk|wks)$/);
  if (weekMatch) {
    const days = Number(weekMatch[1]) * 7;
    return { days, changed: true, reason: `Converted "${raw.trim()}" to ${days} days` };
  }

  const monthMatch = cleaned.match(/^(\d+)\s*(month|months|mo|mos)$/);
  if (monthMatch) {
    const days = Number(monthMatch[1]) * 30;
    return { days, changed: true, reason: `Converted "${raw.trim()}" to ${days} days` };
  }

  const dayMatch = cleaned.match(/^(\d+)\s*(day|days|d)?$/);
  if (dayMatch) {
    const days = Number(dayMatch[1]);
    return { days, changed: !/^\d+$/.test(cleaned), reason: `Parsed "${raw.trim()}" as ${days} days` };
  }

  return { days: 30, changed: true, reason: `Unrecognized notice period "${raw.trim()}" defaulted to 30 days` };
}

function normalizeStage(raw) {
  const cleaned = normalizeWhitespace(raw);
  if (!cleaned) {
    return { stage: 'Applied', changed: true, reason: 'Missing stage defaulted to Applied' };
  }
  if (STAGES.includes(cleaned)) {
    return { stage: cleaned, changed: false, reason: null };
  }
  const mapped = STAGE_MAP[cleaned.toLowerCase()];
  if (mapped) {
    return { stage: mapped, changed: true, reason: `Normalized stage "${cleaned}" to "${mapped}"` };
  }
  return { stage: 'Applied', changed: true, reason: `Unknown stage "${cleaned}" defaulted to Applied` };
}

function normalizeDateString(raw) {
  const cleaned = normalizeWhitespace(raw);
  if (!cleaned) return { value: '', changed: false };
  const parsed = new Date(cleaned);
  if (!Number.isNaN(parsed.getTime())) {
    const iso = parsed.toISOString().slice(0, 10);
    return { value: iso, changed: iso !== cleaned };
  }
  return { value: cleaned, changed: false };
}

function countFilledFields(candidate) {
  let count = 0;
  if (candidate.name) count += 1;
  if (candidate.email) count += 1;
  if (candidate.phone) count += 1;
  if (candidate.skills.length > 0) count += 1;
  if (candidate.source) count += 1;
  if (candidate.notes) count += 1;
  return count;
}

/**
 * Clean raw CSV text into normalized candidate objects and a detailed cleaning report.
 */
function cleanCandidatesCsv(csvText) {
  const rawRows = parseCsv(csvText);
  const byEmail = new Map();
  const report = [];
  let droppedCount = 0;

  for (const { rowNumber, data } of rawRows) {
    const issues = [];
    const email = normalizeWhitespace(data.email).toLowerCase();

    if (!email || !email.includes('@')) {
      droppedCount += 1;
      report.push({
        row: rowNumber,
        email: email || '(empty)',
        action: 'dropped',
        issues: ['Missing or invalid email'],
        resolution: 'Row dropped because email is required',
      });
      continue;
    }

    if (data.email.trim() !== email) {
      issues.push(`Lowercased/trimmed email "${data.email.trim()}"`);
    }

    const rawName = data.name || '';
    const name = toTitleCase(rawName);
    if (!name) {
      droppedCount += 1;
      report.push({
        row: rowNumber,
        email,
        action: 'dropped',
        issues: ['Missing candidate name'],
        resolution: 'Row dropped because name is required',
      });
      continue;
    }
    if (rawName !== name) {
      issues.push(`Normalized name casing/whitespace from "${rawName.trim()}" to "${name}"`);
    }

    const phone = normalizeWhitespace(data.phone);
    if ((data.phone || '') !== phone) {
      issues.push('Trimmed whitespace from phone');
    }

    const stageResult = normalizeStage(data.stage);
    if (stageResult.changed) {
      issues.push(stageResult.reason);
    }

    const noticeResult = parseNoticePeriod(data.notice_period ?? data.noticeperioddays);
    if (noticeResult.changed) {
      issues.push(noticeResult.reason);
    }

    const skills = (data.skills || '')
      .split(/[,;|]/)
      .map((s) => normalizeWhitespace(s))
      .filter(Boolean);

    const dateResult = normalizeDateString(data.applied_date);
    let notes = normalizeWhitespace(data.notes);
    if (dateResult.value) {
      notes = notes ? `${notes} (Applied: ${dateResult.value})` : `Applied: ${dateResult.value}`;
      if (dateResult.changed) {
        issues.push(`Normalized mixed date "${data.applied_date.trim()}" to ${dateResult.value}`);
      }
    }

    const cleanedCandidate = {
      name,
      email,
      phone,
      role: normalizeWhitespace(data.role),
      stage: stageResult.stage,
      noticePeriodDays: noticeResult.days,
      skills: [...new Set(skills)],
      source: normalizeWhitespace(data.source) || 'csv_import',
      notes,
    };

    if (byEmail.has(email)) {
      const existing = byEmail.get(email);
      const existingScore = countFilledFields(existing.candidate);
      const newScore = countFilledFields(cleanedCandidate);

      if (newScore > existingScore) {
        report.push({
          row: existing.rowNumber,
          email,
          action: 'deduplicated',
          issues: ['Duplicate email found'],
          resolution: `Dropped row ${existing.rowNumber} in favor of more complete row ${rowNumber}`,
        });
        byEmail.set(email, { rowNumber, candidate: cleanedCandidate, issues });
      } else {
        report.push({
          row: rowNumber,
          email,
          action: 'deduplicated',
          issues: ['Duplicate email found'],
          resolution: `Dropped row ${rowNumber}; kept row ${existing.rowNumber} (equal or more complete)`,
        });
      }
      droppedCount += 1;
      continue;
    }

    byEmail.set(email, { rowNumber, candidate: cleanedCandidate, issues });
  }

  const candidates = [];
  for (const entry of byEmail.values()) {
    candidates.push(entry.candidate);
    if (entry.issues.length > 0) {
      report.push({
        row: entry.rowNumber,
        email: entry.candidate.email,
        action: 'cleaned',
        issues: entry.issues,
        resolution: 'Normalized and ready to import',
      });
    }
  }

  report.sort((a, b) => a.row - b.row);

  return {
    candidates,
    report,
    summary: {
      totalRows: rawRows.length,
      validCount: candidates.length,
      droppedCount,
      changesCount: report.length,
    },
  };
}

module.exports = {
  cleanCandidatesCsv,
  parseNoticePeriod,
  normalizeStage,
};
