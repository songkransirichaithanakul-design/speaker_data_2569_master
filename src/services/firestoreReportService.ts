import {
  Unsubscribe,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { EMBEDDED_MASTER_DATA, LectureRecord, SpeakerMeta } from '../data/masterData';
import { OperationType, auth, db, handleFirestoreError } from '../firebase';

const REPORT_ID = 'fy2569';
const FISCAL_YEAR = 2569;
const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const REPORT_TITLE =
  'รายงานการจัดส่งบุคลากรไปเป็นวิทยากรให้หน่วยงานภายนอก (ส่วนกลางและส่วนภูมิภาค) ประจำปีงบประมาณ พ.ศ. 2569';

export interface ReportMetaDoc {
  fiscalYear: number;
  title: string;
  expectedCount: number;
  expectedAttendees: number;
  expectedHours: number;
  version: number;
  published: boolean;
}

export interface VerifiedReportResult {
  source: 'firebase' | 'verified-local';
  records: LectureRecord[];
  version: number;
}

function clampString(val: unknown, maxLen: number): string {
  const s = typeof val === 'string' ? val.trim() : '';
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function toSafeInt(val: unknown, min: number, max: number): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function toSafeNumber(val: unknown, min: number, max: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  const rounded = Math.round(n * 100) / 100;
  return Math.max(min, Math.min(max, rounded));
}

function normalizeSpeakerMeta(rawMeta: unknown, speakers: string[]): SpeakerMeta[] {
  const metaList: SpeakerMeta[] = [];
  if (Array.isArray(rawMeta)) {
    for (const item of rawMeta.slice(0, 25)) {
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        const n = clampString(rec.n, 150);
        if (n) {
          metaList.push({
            n,
            p: clampString(rec.p, 120),
            u: clampString(rec.u, 150),
          });
        }
      }
    }
  }
  if (metaList.length > 0) return metaList;
  return speakers.map((n) => ({ n, p: '', u: '' }));
}

export function validateAndNormalizeRecord(raw: unknown): LectureRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;

  const id = clampString(d.id, 32);
  if (!id || !ID_PATTERN.test(id)) return null;

  const q = toSafeInt(d.q, 0, 5);
  if (q < 1 || q > 4) return null;

  const seq = toSafeInt(d.seq, 0, 1000);
  if (seq < 1) return null;

  const agency = clampString(d.agency, 300);
  if (!agency) return null;

  const cat = clampString(d.cat, 40) || 'N/A';

  const speakers = Array.isArray(d.speakers)
    ? d.speakers
        .slice(0, 25)
        .map((s) => clampString(s, 150))
        .filter(Boolean)
    : [];

  const speakerMeta = normalizeSpeakerMeta(d.speakerMeta, speakers);

  return {
    id,
    q,
    seq,
    date: clampString(d.date, 120),
    agency,
    project: clampString(d.project, 500),
    topic: clampString(d.topic, 1000),
    cat,
    speakers,
    speakerMeta,
    hours: toSafeNumber(d.hours, 0, 1000),
    exec: toSafeInt(d.exec, 0, 100000),
    staff: toSafeInt(d.staff, 0, 100000),
    other: toSafeInt(d.other, 0, 100000),
    attendees: toSafeInt(d.attendees, 0, 100000),
    note: clampString(d.note, 300),
  };
}

export function validateAndNormalizeDataset(rawList: unknown[]): LectureRecord[] {
  const byId = new Map<string, LectureRecord>();
  for (const item of rawList) {
    const normalized = validateAndNormalizeRecord(item);
    if (normalized) {
      byId.set(normalized.id, normalized);
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => a.q - b.q || a.seq - b.seq || a.id.localeCompare(b.id)
  );
}

function isPermissionDeniedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('Missing or insufficient permissions') || msg.includes('permission-denied');
}

function parseReportMeta(rawMeta: Record<string, unknown>): ReportMetaDoc {
  return {
    fiscalYear: toSafeInt(rawMeta.fiscalYear, 2560, 2650),
    title: clampString(rawMeta.title, 300),
    expectedCount: toSafeInt(rawMeta.expectedCount, 0, 10000),
    expectedAttendees: toSafeInt(rawMeta.expectedAttendees, 0, 10000000),
    expectedHours: toSafeNumber(rawMeta.expectedHours, 0, 1000000),
    version: toSafeInt(rawMeta.version, 1, 1000000),
    published: rawMeta.published === true,
  };
}

/**
 * Loads the official FY 2569 report from Firebase Firestore with strict integrity verification.
 * Falls back cleanly to the verified embedded master dataset whenever Firestore has not been
 * seeded yet, is offline without cache, or fails checksum verification — guaranteeing zero distortion.
 */
export async function loadVerifiedReportFromFirestore(
  prefetchedMeta?: ReportMetaDoc | null
): Promise<VerifiedReportResult> {
  const metaPath = `report_meta/${REPORT_ID}`;
  let metaData: ReportMetaDoc | null = prefetchedMeta ?? null;

  if (!metaData) {
    try {
      const metaSnap = await getDoc(doc(db, 'report_meta', REPORT_ID));
      if (!metaSnap.exists()) {
        return {
          source: 'verified-local',
          records: EMBEDDED_MASTER_DATA,
          version: 1,
        };
      }
      metaData = parseReportMeta(metaSnap.data() as Record<string, unknown>);
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        handleFirestoreError(error, OperationType.GET, metaPath);
      }
      return {
        source: 'verified-local',
        records: EMBEDDED_MASTER_DATA,
        version: 1,
      };
    }
  }

  if (
    !metaData ||
    !metaData.published ||
    metaData.expectedCount <= 0 ||
    metaData.expectedCount < EMBEDDED_MASTER_DATA.length
  ) {
    return {
      source: 'verified-local',
      records: EMBEDDED_MASTER_DATA,
      version: 1,
    };
  }

  const recordsPath = 'lecture_records';
  try {
    const q = query(
      collection(db, recordsPath),
      where('published', '==', true),
      limit(1000)
    );
    const snap = await getDocs(q);
    const normalized = validateAndNormalizeDataset(snap.docs.map((d) => d.data()));

    const actualAttendees = normalized.reduce((s, r) => s + r.attendees, 0);
    const actualHours = Math.round(normalized.reduce((s, r) => s + r.hours, 0) * 10) / 10;
    const expectedHoursRounded = Math.round(metaData.expectedHours * 10) / 10;
    const allSpeakerMetaValid = normalized.every(
      (r) => r.speakers.length === 0 || r.speakerMeta.length > 0
    );

    // Strict Integrity Guard: only use cloud records if count, attendees, hours, and speaker metadata match checksums
    const isIntegrityValid =
      normalized.length === metaData.expectedCount &&
      actualAttendees === metaData.expectedAttendees &&
      Math.abs(actualHours - expectedHoursRounded) < 0.2 &&
      allSpeakerMetaValid;

    if (!isIntegrityValid) {
      return {
        source: 'verified-local',
        records: EMBEDDED_MASTER_DATA,
        version: 1,
      };
    }

    return {
      source: 'firebase',
      records: normalized,
      version: metaData.version,
    };
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.LIST, recordsPath);
    }
    return {
      source: 'verified-local',
      records: EMBEDDED_MASTER_DATA,
      version: 1,
    };
  }
}

/**
 * Publishes all validated report records (either official embedded dataset or verified Excel import)
 * and integrity metadata into Firestore, removing stale IDs so checksums always match cleanly.
 * Requires verified admin sign-in.
 */
export async function syncOfficialDatasetToFirestore(
  recordsToSync: LectureRecord[] = EMBEDDED_MASTER_DATA
): Promise<{
  count: number;
  attendees: number;
  hours: number;
  version: number;
}> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.uid || !currentUser.emailVerified) {
    throw new Error('กรุณาเข้าสู่ระบบด้วยบัญชีผู้ดูแลที่ยืนยันตัวตนแล้วก่อนซิงค์ข้อมูล');
  }

  const sanitized = validateAndNormalizeDataset(recordsToSync);
  if (sanitized.length === 0) {
    throw new Error('ไม่พบข้อมูลที่ถูกต้องสำหรับซิงค์ขึ้น Firebase');
  }

  const totalAttendees = sanitized.reduce((s, r) => s + r.attendees, 0);
  const totalHours = Math.round(sanitized.reduce((s, r) => s + r.hours, 0) * 100) / 100;

  let nextVersion = 1;
  try {
    const existingMeta = await getDoc(doc(db, 'report_meta', REPORT_ID));
    if (existingMeta.exists()) {
      const prevVer = Number(existingMeta.data().version || 0);
      nextVersion = Number.isFinite(prevVer) && prevVer >= 1 ? prevVer + 1 : 1;
    }
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.GET, `report_meta/${REPORT_ID}`);
    }
  }

  // Identify stale records in Firestore that are absent from the new dataset
  const newIdSet = new Set(sanitized.map((r) => r.id));
  const staleIds: string[] = [];
  try {
    const existingSnap = await getDocs(query(collection(db, 'lecture_records'), limit(1000)));
    for (const d of existingSnap.docs) {
      if (!newIdSet.has(d.id)) {
        staleIds.push(d.id);
      }
    }
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.LIST, 'lecture_records');
    }
  }

  const ts = serverTimestamp();
  const MAX_OPS_PER_BATCH = 450;

  // Build ordered list of write/delete operations; commit metadata doc in the final batch
  type BatchOp =
    | { kind: 'setRecord'; rec: LectureRecord }
    | { kind: 'deleteStale'; id: string }
    | { kind: 'setMeta' };

  const ops: BatchOp[] = [
    ...sanitized.map((rec): BatchOp => ({ kind: 'setRecord', rec })),
    ...staleIds.map((id): BatchOp => ({ kind: 'deleteStale', id })),
    { kind: 'setMeta' },
  ];

  try {
    for (let i = 0; i < ops.length; i += MAX_OPS_PER_BATCH) {
      const chunk = ops.slice(i, i + MAX_OPS_PER_BATCH);
      const batch = writeBatch(db);
      for (const op of chunk) {
        if (op.kind === 'setRecord') {
          const rec = op.rec;
          batch.set(doc(db, 'lecture_records', rec.id), {
            id: rec.id,
            fiscalYear: FISCAL_YEAR,
            q: rec.q,
            seq: rec.seq,
            date: rec.date,
            agency: rec.agency,
            project: rec.project,
            topic: rec.topic,
            cat: rec.cat,
            speakers: rec.speakers,
            speakerMeta: rec.speakerMeta,
            hours: rec.hours,
            exec: rec.exec,
            staff: rec.staff,
            other: rec.other,
            attendees: rec.attendees,
            note: rec.note,
            published: true,
            updatedByUid: currentUser.uid,
            updatedAt: ts,
          });
        } else if (op.kind === 'deleteStale') {
          batch.delete(doc(db, 'lecture_records', op.id));
        } else {
          batch.set(doc(db, 'report_meta', REPORT_ID), {
            fiscalYear: FISCAL_YEAR,
            title: REPORT_TITLE,
            expectedCount: sanitized.length,
            expectedAttendees: totalAttendees,
            expectedHours: totalHours,
            version: nextVersion,
            published: true,
            updatedByUid: currentUser.uid,
            updatedAt: ts,
          });
        }
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'lecture_records+report_meta');
  }

  return {
    count: sanitized.length,
    attendees: totalAttendees,
    hours: totalHours,
    version: nextVersion,
  };
}

/**
 * Real-time subscription on the single metadata document (`report_meta/fy2569`).
 * Costs only 1 read per cloud update; whenever a new published version arrives in Firestore,
 * automatically fetches and verifies the full lecture dataset in real time.
 */
export function subscribeToReportUpdates(
  onUpdate: (result: VerifiedReportResult) => void
): Unsubscribe {
  const metaPath = `report_meta/${REPORT_ID}`;
  let lastLoadedVersion: number | null = null;
  let cancelled = false;

  const unsubscribe = onSnapshot(
    doc(db, 'report_meta', REPORT_ID),
    (metaSnap) => {
      if (cancelled) return;
      if (!metaSnap.exists()) {
        if (lastLoadedVersion !== 0) {
          lastLoadedVersion = 0;
          onUpdate({
            source: 'verified-local',
            records: EMBEDDED_MASTER_DATA,
            version: 1,
          });
        }
        return;
      }

      const parsedMeta = parseReportMeta(metaSnap.data() as Record<string, unknown>);

      if (!parsedMeta.published) {
        if (lastLoadedVersion !== 0) {
          lastLoadedVersion = 0;
          onUpdate({
            source: 'verified-local',
            records: EMBEDDED_MASTER_DATA,
            version: 1,
          });
        }
        return;
      }

      if (lastLoadedVersion === parsedMeta.version) {
        return;
      }
      lastLoadedVersion = parsedMeta.version;

      void loadVerifiedReportFromFirestore(parsedMeta)
        .then((res) => {
          if (!cancelled) {
            onUpdate(res);
          }
        })
        .catch(() => {
          // Preserve verified state on transient network drop
        });
    },
    (error) => {
      if (isPermissionDeniedError(error)) {
        handleFirestoreError(error, OperationType.GET, metaPath);
      }
    }
  );

  return () => {
    cancelled = true;
    unsubscribe();
  };
}

