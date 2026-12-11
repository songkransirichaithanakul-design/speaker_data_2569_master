import { LectureRecord } from '../data/masterData';

export type QuarterFilter = 'ALL' | 1 | 2 | 3 | 4;

export interface AggregatedSpeaker {
  name: string;
  pos: string;
  unit: string;
  sessions: number;
  attendees: number;
  hours: number;
  agencies: Set<string>;
  cats: Set<string>;
  items: LectureRecord[];
  coLecturedCount: number;
}

export const CAT_LABELS: Record<string, string> = {
  CA: 'พัสดุ / จัดซื้อจัดจ้าง (CA)',
  FA: 'การเงินและบัญชี (FA)',
  FC: 'วินัยการเงินการคลังฯ (FC)',
  PA: 'ตรวจสอบการดำเนินงาน (PA)',
  Other: 'อื่นๆ / กฎหมาย / ธรรมาภิบาล',
  'N/A': 'ไม่ระบุ (N/A)',
};

export const CAT_COLORS: Record<string, string> = {
  CA: '#2563eb',
  FA: '#10b981',
  FC: '#f59e0b',
  PA: '#8b5cf6',
  Other: '#64748b',
  'N/A': '#ef4444',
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
  if (['CA', 'FA', 'FC', 'PA', 'Other'].includes(cat)) return `badge-${cat}`;
  return 'badge-Other';
}

export function parseCategories(catStr: string | undefined): string[] {
  return String(catStr || 'N/A')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function aggregateSpeakers(dataset: LectureRecord[]): AggregatedSpeaker[] {
  const map = new Map<string, AggregatedSpeaker>();
  dataset.forEach((item) => {
    const metaMap: Record<string, { n: string; p: string; u: string }> = {};
    (item.speakerMeta || []).forEach((m) => {
      metaMap[m.n] = m;
    });
    (item.speakers || []).forEach((name) => {
      if (!map.has(name)) {
        map.set(name, {
          name,
          pos: '',
          unit: '',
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
      const m = metaMap[name];
      if (m) {
        if (!rec.pos && m.p) rec.pos = m.p;
        if (!rec.unit && m.u) rec.unit = m.u;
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
