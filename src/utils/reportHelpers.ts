import { LectureRecord, SpeakerMeta } from '../data/masterData';

export type QuarterFilter = 'ALL' | 1 | 2 | 3 | 4;
export type AffiliationFilter = 'ALL' | 'CENTRAL' | 'REGIONAL';
export type SpeakerGroup = 'CENTRAL' | 'REGIONAL';
export type SessionAffiliation = 'CENTRAL' | 'REGIONAL' | 'MIXED';

export interface AggregatedSpeaker {
  name: string;
  pos: string;
  unit: string;
  group: SpeakerGroup;
  sessions: number;
  attendees: number;
  hours: number;
  agencies: Set<string>;
  cats: Set<string>;
  items: LectureRecord[];
  coLecturedCount: number;
}

export interface AffiliationGroupStats {
  sessions: number;
  projects: number;
  exclusiveSessions: number;
  jointSessions: number;
  speakers: number;
  attendees: number;
  hours: number;
  agencies: number;
}

export interface AffiliationComparison {
  totalSessions: number;
  totalProjects: number;
  jointSessions: number;
  central: AffiliationGroupStats;
  regional: AffiliationGroupStats;
}

export const CAT_LABELS: Record<string, string> = {
  CA: 'พัสดุ / จัดซื้อจัดจ้าง (CA)',
  FA: 'การเงินและบัญชี (FA)',
  FC: 'วินัยการเงินการคลังฯ (FC)',
  PA: 'ตรวจสอบการดำเนินงาน (PA)',
  IC: 'การควบคุมภายใน (IC)',
  Other: 'อื่นๆ / กฎหมาย / ธรรมาภิบาล',
  'N/A': 'ไม่ระบุ (N/A)',
};

export const CAT_COLORS: Record<string, string> = {
  CA: '#e11d48',
  FA: '#2563eb',
  FC: '#f59e0b',
  PA: '#7c3aed',
  IC: '#10b981',
  Other: '#52525b',
  'N/A': '#94a3b8',
};

export function fmtNum(n: number | undefined | null): string {
  return Number(n || 0).toLocaleString('th-TH');
}

export function fmtHours(h: number | undefined | null): string {
  const val = Number(h || 0);
  return Number.isInteger(val)
    ? val.toLocaleString('th-TH')
    : val.toLocaleString('th-TH', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function getCatBadgeClass(cat: string): string {
  if (cat === 'N/A') return 'badge-NA';
  if (['CA', 'FA', 'FC', 'PA', 'IC', 'Other'].includes(cat)) return `badge-${cat}`;
  return 'badge-Other';
}

export function parseCategories(catStr: string | undefined): string[] {
  const raw = String(catStr || 'N/A').trim();
  if (!raw || raw.toUpperCase() === 'N/A') return ['N/A'];

  const parsed = raw
    .split(',')
    .flatMap((part) => {
      const trimmed = part.trim();
      if (!trimmed) return [];
      if (trimmed.toUpperCase() === 'N/A') return ['N/A'];
      return trimmed.split('/');
    })
    .map((s) => {
      const trimmed = s.trim();
      if (!trimmed) return '';
      const upper = trimmed.toUpperCase();
      if (upper === 'OTHER' || trimmed === 'อื่นๆ') return 'Other';
      if (upper === 'N/A') return 'N/A';
      if (['CA', 'FA', 'FC', 'PA', 'IC'].includes(upper)) return upper;
      return trimmed;
    })
    .filter(Boolean);
  return parsed.length > 0 ? Array.from(new Set(parsed)) : ['N/A'];
}

const THAI_DIGITS = '๐๑๒๓๔๕๖๗๘๙';

function toArabicDigits(input: string): string {
  return input.replace(/[๐-๙]/g, (d) => String(THAI_DIGITS.indexOf(d)));
}

/**
 * Normalizes a project/course name together with its requesting agency so that
 * multiple batches/rounds (รุ่นที่ 1, รุ่นที่ 2, ครั้งที่ 1, กิจกรรมที่ 1) or
 * multi-topic/multi-speaker sessions under the same course count as 1 unique project.
 */
export function getNormalizedProjectKey(record: LectureRecord): string {
  const normAgency = toArabicDigits(String(record.agency || ''))
    .toLowerCase()
    .replace(/["'“”‘’]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const rawTitle = String(record.project || record.topic || '');
  const normTitle = toArabicDigits(rawTitle)
    .toLowerCase()
    .replace(/["'“”‘’]/g, '')
    .replace(/\(\s*(รุ่นที่|ครั้งที่|กลุ่มที่|กลุ่มเป้าหมายที่|กิจกรรมที่)[^)]*\)/g, ' ')
    .replace(/(รุ่นที่|ครั้งที่|กลุ่มที่|กลุ่มเป้าหมายที่|กิจกรรมที่)\s*\d+(\s*[-–/]\s*\d+)?/g, ' ')
    .replace(/ประจำปี(งบประมาณ)?(\s*พ\.ศ\.)?\s*\d{2,4}/g, ' ')
    .replace(/ปี(งบประมาณ)?(\s*พ\.ศ\.)?\s*\d{2,4}/g, ' ')
    .replace(/[()[\].,;:\-–—/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return `${normAgency}::${normTitle || record.id}`;
}

export function countUniqueProjects(dataset: LectureRecord[]): number {
  const keys = new Set<string>();
  for (const record of dataset) {
    keys.add(getNormalizedProjectKey(record));
  }
  return keys.size;
}

/**
 * Classifies whether a unit string belongs to a Regional Office (สตภ.* / สตจ.*).
 */
export function isRegionalUnit(unit: string | undefined | null): boolean {
  const u = String(unit || '').trim();
  return /(สตภ|สตจ)/.test(u);
}

export function getSpeakerGroupFromUnit(unit: string | undefined | null): SpeakerGroup {
  return isRegionalUnit(unit) ? 'REGIONAL' : 'CENTRAL';
}

export function getSpeakerGroupInRecord(record: LectureRecord, speakerName: string): SpeakerGroup {
  const meta = (record.speakerMeta || []).find((m) => m.n === speakerName);
  if (meta && meta.u) {
    return getSpeakerGroupFromUnit(meta.u);
  }
  if ((record.speakers || []).length === 1 && /ภูมิภาค/.test(record.note || '')) {
    return 'REGIONAL';
  }
  return 'CENTRAL';
}

export function getSessionAffiliation(record: LectureRecord): SessionAffiliation {
  const metas: SpeakerMeta[] = record.speakerMeta || [];
  if (metas.length === 0) {
    return /ภูมิภาค/.test(record.note || '') ? 'REGIONAL' : 'CENTRAL';
  }
  let hasRegional = false;
  let hasCentral = false;
  for (const m of metas) {
    if (isRegionalUnit(m.u)) {
      hasRegional = true;
    } else {
      hasCentral = true;
    }
  }
  if (hasRegional && hasCentral) return 'MIXED';
  if (hasRegional) return 'REGIONAL';
  return 'CENTRAL';
}

export function matchesAffiliationFilter(
  record: LectureRecord,
  filter: AffiliationFilter
): boolean {
  if (filter === 'ALL') return true;
  const aff = getSessionAffiliation(record);
  if (filter === 'CENTRAL') return aff === 'CENTRAL' || aff === 'MIXED';
  return aff === 'REGIONAL' || aff === 'MIXED';
}

export function aggregateSpeakers(
  dataset: LectureRecord[],
  affiliationFilter: AffiliationFilter = 'ALL'
): AggregatedSpeaker[] {
  const map = new Map<string, AggregatedSpeaker>();
  dataset.forEach((item) => {
    const metaMap: Record<string, { n: string; p: string; u: string }> = {};
    (item.speakerMeta || []).forEach((m) => {
      metaMap[m.n] = m;
    });
    (item.speakers || []).forEach((name) => {
      const m = metaMap[name];
      const speakerGroup = getSpeakerGroupInRecord(item, name);

      if (affiliationFilter !== 'ALL' && speakerGroup !== affiliationFilter) {
        return;
      }

      if (!map.has(name)) {
        map.set(name, {
          name,
          pos: '',
          unit: '',
          group: speakerGroup,
          sessions: 0,
          attendees: 0,
          hours: 0,
          agencies: new Set(),
          cats: new Set(),
          items: [],
          coLecturedCount: 0,
        });
      }
      const rec = map.get(name)!;
      if (m) {
        if (!rec.pos && m.p) rec.pos = m.p;
        if (!rec.unit && m.u) rec.unit = m.u;
        if (isRegionalUnit(m.u)) rec.group = 'REGIONAL';
      }
      rec.sessions += 1;
      if ((item.speakers || []).length > 1) {
        rec.coLecturedCount += 1;
      }
      rec.attendees += Number(item.attendees || 0);
      rec.hours = Math.round((rec.hours + Number(item.hours || 0)) * 100) / 100;
      if (item.agency) rec.agencies.add(item.agency);
      parseCategories(item.cat).forEach((c) => rec.cats.add(c));
      rec.items.push(item);
    });
  });
  return Array.from(map.values());
}

export function computeAffiliationComparison(dataset: LectureRecord[]): AffiliationComparison {
  const centralSessions = dataset.filter((d) => matchesAffiliationFilter(d, 'CENTRAL'));
  const regionalSessions = dataset.filter((d) => matchesAffiliationFilter(d, 'REGIONAL'));
  const jointSessions = dataset.filter((d) => getSessionAffiliation(d) === 'MIXED');

  const centralSpeakers = aggregateSpeakers(centralSessions, 'CENTRAL');
  const regionalSpeakers = aggregateSpeakers(regionalSessions, 'REGIONAL');

  return {
    totalSessions: dataset.length,
    totalProjects: countUniqueProjects(dataset),
    jointSessions: jointSessions.length,
    central: {
      sessions: centralSessions.length,
      projects: countUniqueProjects(centralSessions),
      exclusiveSessions: centralSessions.length - jointSessions.length,
      jointSessions: jointSessions.length,
      speakers: centralSpeakers.length,
      attendees: centralSessions.reduce((s, d) => s + Number(d.attendees || 0), 0),
      hours: Math.round(centralSessions.reduce((s, d) => s + Number(d.hours || 0), 0) * 100) / 100,
      agencies: new Set(centralSessions.map((d) => d.agency).filter(Boolean)).size,
    },
    regional: {
      sessions: regionalSessions.length,
      projects: countUniqueProjects(regionalSessions),
      exclusiveSessions: regionalSessions.length - jointSessions.length,
      jointSessions: jointSessions.length,
      speakers: regionalSpeakers.length,
      attendees: regionalSessions.reduce((s, d) => s + Number(d.attendees || 0), 0),
      hours:
        Math.round(regionalSessions.reduce((s, d) => s + Number(d.hours || 0), 0) * 100) / 100,
      agencies: new Set(regionalSessions.map((d) => d.agency).filter(Boolean)).size,
    },
  };
}
