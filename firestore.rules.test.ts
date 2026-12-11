/**
 * Security Rule Specification Matrix for SAO FY 2569 Executive Dashboard.
 * Verifies the 12 "Dirty Dozen" adversarial payloads against firestore.rules invariants.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcingGate: string;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated write to lecture_records',
    path: '/lecture_records/Q1-01',
    operation: 'create',
    auth: null,
    payload: { id: 'Q1-01', fiscalYear: 2569, published: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'isVerifiedAdmin() requires request.auth != null',
  },
  {
    id: 2,
    name: 'Non-admin authenticated user write',
    path: '/lecture_records/Q1-01',
    operation: 'update',
    auth: { uid: 'user_999', email: 'intruder@example.com', email_verified: true },
    payload: { attendees: 999999 },
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'isVerifiedAdmin() rejects non-admin accounts',
  },
  {
    id: 3,
    name: 'Unverified email spoofing admin',
    path: '/report_meta/fy2569',
    operation: 'create',
    auth: { uid: 'spoof_1', email: 'songkran.sirichaithanakul@gmail.com', email_verified: false },
    payload: { fiscalYear: 2569, published: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'isVerifiedUser() mandates request.auth.token.email_verified == true',
  },
  {
    id: 4,
    name: 'Self-assigned admin escalation',
    path: '/admins/user_999',
    operation: 'create',
    auth: { uid: 'user_999', email: 'regular@example.com', email_verified: true },
    payload: { uid: 'user_999', role: 'admin' },
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: '/admins create requires existing isBootstrappedAdmin()',
  },
  {
    id: 5,
    name: 'Shadow ghost field injection',
    path: '/lecture_records/Q1-01',
    operation: 'create',
    auth: { uid: 'admin_1', email: 'songkran.sirichaithanakul@gmail.com', email_verified: true },
    payload: { id: 'Q1-01', ghostField: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'isValidLectureRecord() enforces keys().hasOnly([...])',
  },
  {
    id: 6,
    name: 'Document ID poisoning',
    path: '/lecture_records/invalid$id!with*bad#chars',
    operation: 'create',
    auth: { uid: 'admin_1', email: 'songkran.sirichaithanakul@gmail.com', email_verified: true },
    payload: { id: 'invalid$id!with*bad#chars' },
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'isValidId(recordId) rejects non-[a-zA-Z0-9_-] IDs',
  },
  {
    id: 7,
    name: 'Oversized string resource exhaustion',
    path: '/lecture_records/Q1-01',
    operation: 'create',
    auth: { uid: 'admin_1', email: 'songkran.sirichaithanakul@gmail.com', email_verified: true },
    payload: { topic: 'A'.repeat(2000) },
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'isValidLectureRecord() enforces data.topic.size() <= 1000',
  },
  {
    id: 8,
    name: 'Array flooding on speakers',
    path: '/lecture_records/Q1-01',
    operation: 'create',
    auth: { uid: 'admin_1', email: 'songkran.sirichaithanakul@gmail.com', email_verified: true },
    payload: { speakers: Array.from({ length: 30 }, (_, i) => `Speaker ${i}`) },
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'isValidLectureRecord() enforces data.speakers.size() <= 25',
  },
  {
    id: 9,
    name: 'Value poisoning negative attendees',
    path: '/lecture_records/Q1-01',
    operation: 'update',
    auth: { uid: 'admin_1', email: 'songkran.sirichaithanakul@gmail.com', email_verified: true },
    payload: { attendees: -50 },
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'isValidLectureRecord() enforces data.attendees >= 0 && <= 100000',
  },
  {
    id: 10,
    name: 'Forged client timestamp',
    path: '/report_meta/fy2569',
    operation: 'update',
    auth: { uid: 'admin_1', email: 'songkran.sirichaithanakul@gmail.com', email_verified: true },
    payload: { updatedAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'isValidReportMeta() mandates data.updatedAt == request.time',
  },
  {
    id: 11,
    name: 'Identity spoofing on updatedByUid',
    path: '/lecture_records/Q1-01',
    operation: 'create',
    auth: { uid: 'admin_1', email: 'songkran.sirichaithanakul@gmail.com', email_verified: true },
    payload: { updatedByUid: 'other_uid' },
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: 'isValidLectureRecord() enforces data.updatedByUid == request.auth.uid',
  },
  {
    id: 12,
    name: 'Unauthorized read of admins registry',
    path: '/admins/admin_1',
    operation: 'get',
    auth: { uid: 'user_999', email: 'regular@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcingGate: '/admins get restricted to self or isBootstrappedAdmin()',
  },
];
