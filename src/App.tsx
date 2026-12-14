import React, { useEffect, useMemo, useState } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { EMBEDDED_MASTER_DATA, LectureRecord } from './data/masterData';
import { BOOTSTRAPPED_ADMIN_EMAIL, auth, googleProvider } from './firebase';
import {
  loadVerifiedReportFromFirestore,
  subscribeToReportUpdates,
  syncOfficialDatasetToFirestore,
  validateAndNormalizeDataset,
} from './services/firestoreReportService';
import {
  AffiliationFilter,
  QuarterFilter,
  aggregateSpeakers,
  computeAffiliationComparison,
  countUniqueProjects,
  fmtNum,
  matchesAffiliationFilter,
} from './utils/reportHelpers';
import { OverviewSection } from './components/OverviewSection';
import { SpeakersSection } from './components/SpeakersSection';
import { SessionsSection } from './components/SessionsSection';
import { SpeakerModal } from './components/SpeakerModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { AllGroupsIcon, CentralIcon, RegionalIcon } from './components/AffiliationBadge';

type TabKey = 'overview' | 'speakers' | 'sessions';

const INITIAL_VERIFIED_DATA: LectureRecord[] = validateAndNormalizeDataset(EMBEDDED_MASTER_DATA);
const QUARTER_CYCLE_ORDER: QuarterFilter[] = ['ALL', 1, 2, 3, 4];

export default function App() {
  const [allData, setAllData] = useState<LectureRecord[]>(INITIAL_VERIFIED_DATA);
  const [dataSource, setDataSource] = useState<'firebase' | 'verified-local'>('verified-local');
  const [dataVersion, setDataVersion] = useState<number>(1);
  const [currentTab, setCurrentTab] = useState<TabKey>('overview');
  const [currentQuarter, setCurrentQuarter] = useState<QuarterFilter>('ALL');
  const [affiliationFilter, setAffiliationFilter] = useState<AffiliationFilter>('ALL');
  const [autoPlay, setAutoPlay] = useState(false);

  // Firebase Auth & Admin Sync state
  const [user, setUser] = useState<User | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Sessions tab filter state (lifted so Overview chart clicks can navigate & pre-filter seamlessly)
  const [sessionSearch, setSessionSearch] = useState('');
  const [sessionCatFilter, setSessionCatFilter] = useState('ALL');
  const [sessionAgencyFilter, setSessionAgencyFilter] = useState('ALL');
  const [sessionSpeakerFilter, setSessionSpeakerFilter] = useState('ALL');

  // Modal
  const [selectedSpeakerName, setSelectedSpeakerName] = useState<string | null>(null);

  const isAdmin = Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return unsubscribe;
  }, []);

  // Real-time live Firebase Firestore subscription (updates automatically when cloud report changes)
  useEffect(() => {
    const unsubscribe = subscribeToReportUpdates((res) => {
      setAllData(res.records);
      setDataSource(res.source);
      setDataVersion(res.version);
    });
    return unsubscribe;
  }, []);

  // Executive Auto-Presentation Mode: smoothly cycles quarters in real time on Overview
  useEffect(() => {
    if (!autoPlay) return;
    if (selectedSpeakerName) return;
    const timer = window.setInterval(() => {
      setCurrentQuarter((prev) => {
        const idx = QUARTER_CYCLE_ORDER.indexOf(prev);
        return QUARTER_CYCLE_ORDER[(idx + 1) % QUARTER_CYCLE_ORDER.length];
      });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [autoPlay, selectedSpeakerName]);

  const quarterScopedData = useMemo(() => {
    if (currentQuarter === 'ALL') return allData;
    return allData.filter((d) => Number(d.q) === Number(currentQuarter));
  }, [allData, currentQuarter]);

  const affiliationScopedData = useMemo(() => {
    if (affiliationFilter === 'ALL') return allData;
    return allData.filter((d) => matchesAffiliationFilter(d, affiliationFilter));
  }, [allData, affiliationFilter]);

  const filteredData = useMemo(() => {
    if (affiliationFilter === 'ALL') return quarterScopedData;
    return quarterScopedData.filter((d) => matchesAffiliationFilter(d, affiliationFilter));
  }, [quarterScopedData, affiliationFilter]);

  const affiliationStats = useMemo(
    () => computeAffiliationComparison(quarterScopedData),
    [quarterScopedData]
  );

  const activeModalSpeaker = useMemo(() => {
    if (!selectedSpeakerName) return null;
    const scopedList = aggregateSpeakers(filteredData, affiliationFilter);
    const direct = scopedList.find((s) => s.name === selectedSpeakerName);
    if (direct) return direct;
    // Fallback for co-lecturers clicked inside a joint Central+Regional session
    const quarterList = aggregateSpeakers(quarterScopedData, 'ALL');
    return quarterList.find((s) => s.name === selectedSpeakerName) || null;
  }, [selectedSpeakerName, filteredData, affiliationFilter, quarterScopedData]);

  const totalSessionsAll = allData.length;
  const totalProjectsAll = useMemo(() => countUniqueProjects(allData), [allData]);
  const totalAttendeesAll = useMemo(
    () => allData.reduce((s, d) => s + Number(d.attendees || 0), 0),
    [allData]
  );

  // Enforce strict no-export protection (block print, save, copy, cut, right-click, drag)
  useEffect(() => {
    const isEditable = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const preventEvent = (e: Event) => {
      e.preventDefault();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && (key === 'p' || key === 's' || key === 'u')) {
        e.preventDefault();
        return;
      }
      if (mod && (key === 'c' || key === 'x' || key === 'a') && !isEditable(e.target)) {
        e.preventDefault();
      }
    };

    const handleCopyOrCut = (e: ClipboardEvent) => {
      e.preventDefault();
    };

    document.addEventListener('contextmenu', preventEvent);
    document.addEventListener('copy', handleCopyOrCut);
    document.addEventListener('cut', handleCopyOrCut);
    document.addEventListener('dragstart', preventEvent);
    window.addEventListener('keydown', handleKeyDown, { capture: true });

    return () => {
      document.removeEventListener('contextmenu', preventEvent);
      document.removeEventListener('copy', handleCopyOrCut);
      document.removeEventListener('cut', handleCopyOrCut);
      document.removeEventListener('dragstart', preventEvent);
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, []);

  const handleAdminSignIn = async () => {
    setSyncError(null);
    setSyncMessage(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setSyncError('ไม่สามารถเข้าสู่ระบบ Google ได้ กรุณาอนุญาตหน้าต่างป๊อปอัปแล้วลองอีกครั้ง');
    }
  };

  const handleAdminSignOut = async () => {
    setSyncError(null);
    setSyncMessage(null);
    await signOut(auth);
  };

  const handleSyncToFirebase = async () => {
    setSyncing(true);
    setSyncError(null);
    setSyncMessage(null);
    try {
      const summary = await syncOfficialDatasetToFirestore();
      const verified = await loadVerifiedReportFromFirestore();
      setAllData(verified.records);
      setDataSource(verified.source);
      setDataVersion(verified.version);
      setSyncMessage(
        `ซิงค์ฐานข้อมูลขึ้น Firebase สำเร็จ (${fmtNum(summary.count)} รายการ | ${fmtNum(
          summary.attendees
        )} คน | v${summary.version}) และตรวจสอบความถูกต้องครบถ้วนแล้ว`
      );
    } catch {
      setSyncError('ไม่สามารถซิงค์ข้อมูลขึ้น Firebase ได้ กรุณาตรวจสอบสิทธิ์บัญชีผู้ดูแลหรือการเชื่อมต่ออินเทอร์เน็ต');
    } finally {
      setSyncing(false);
    }
  };

  const handleSelectAgencyFromChart = (agency: string) => {
    setSessionAgencyFilter(agency);
    setSessionCatFilter('ALL');
    setSessionSpeakerFilter('ALL');
    setSessionSearch('');
    setCurrentTab('sessions');
  };

  const handleSelectCategoryFromChart = (cat: string) => {
    setSessionCatFilter(cat);
    setSessionAgencyFilter('ALL');
    setSessionSpeakerFilter('ALL');
    setSessionSearch('');
    setCurrentTab('sessions');
  };

  const handleResetSessionFilters = () => {
    setSessionSearch('');
    setSessionCatFilter('ALL');
    setSessionAgencyFilter('ALL');
    setSessionSpeakerFilter('ALL');
  };

  const reconcileSessionFilters = (nextData: LectureRecord[]) => {
    if (sessionAgencyFilter !== 'ALL' && !nextData.some((d) => d.agency === sessionAgencyFilter)) {
      setSessionAgencyFilter('ALL');
    }
    if (
      sessionSpeakerFilter !== 'ALL' &&
      !nextData.some((d) => (d.speakers || []).includes(sessionSpeakerFilter))
    ) {
      setSessionSpeakerFilter('ALL');
    }
  };

  const handleQuarterChange = (q: QuarterFilter) => {
    setAutoPlay(false);
    setCurrentQuarter(q);
    const qData = q === 'ALL' ? allData : allData.filter((d) => Number(d.q) === Number(q));
    const nextData =
      affiliationFilter === 'ALL'
        ? qData
        : qData.filter((d) => matchesAffiliationFilter(d, affiliationFilter));
    reconcileSessionFilters(nextData);
  };

  const handleAffiliationChange = (aff: AffiliationFilter) => {
    setAutoPlay(false);
    setAffiliationFilter(aff);
    const nextData =
      aff === 'ALL'
        ? quarterScopedData
        : quarterScopedData.filter((d) => matchesAffiliationFilter(d, aff));
    reconcileSessionFilters(nextData);
  };

  const handleToggleAutoPlay = () => {
    setAutoPlay((prev) => {
      const next = !prev;
      if (next) {
        setCurrentTab('overview');
      }
      return next;
    });
  };

  const quarters: { value: QuarterFilter; label: string }[] = [
    { value: 'ALL', label: 'ทั้งปี 2569' },
    { value: 1, label: 'ไตรมาส 1' },
    { value: 2, label: 'ไตรมาส 2' },
    { value: 3, label: 'ไตรมาส 3' },
    { value: 4, label: 'ไตรมาส 4' },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* TOP EXECUTIVE HEADER */}
      <header className="bg-gradient-to-r from-navy-900 via-navy-800 to-navy-700 text-white shadow-lg border-b-4 border-amber-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-4">
              <img
                src="/assets/aistudio/logoSAO-TH-02_edc626df.png"
                alt="ตราสัญลักษณ์สำนักงานการตรวจเงินแผ่นดิน"
                draggable={false}
                className="w-14 h-14 sm:w-16 sm:h-16 object-contain shrink-0 drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)] select-none"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-display text-amber-300">
                  <span className="font-semibold tracking-wide">EXECUTIVE DASHBOARD</span>
                  <span aria-hidden="true" className="text-slate-400">
                    ·
                  </span>
                  <span className="text-emerald-300">ข้อมูลจริงครบ 4 ไตรมาส (FY 2569)</span>
                  <span aria-hidden="true" className="text-slate-400">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-sky-200">
                    <CentralIcon className="w-3.5 h-3.5 text-sky-300" />
                    ส่วนกลาง
                    <span className="text-slate-400">/</span>
                    <RegionalIcon className="w-3.5 h-3.5 text-teal-300" />
                    ส่วนภูมิภาค
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-display font-bold tracking-tight mt-1">
                  รายงานการจัดส่งบุคลากรไปเป็นวิทยากรให้หน่วยงานภายนอก
                </h1>
                <p className="text-slate-300 text-sm mt-0.5">
                  ประจำปีงบประมาณ พ.ศ. 2569 (ไตรมาสที่ 1 – 4) จำแนกวิทยากรสังกัดส่วนกลางและส่วนภูมิภาค | สำนักงานการตรวจเงินแผ่นดิน
                </p>
              </div>
            </div>

            <PWAInstallButton
              user={user}
              isAdmin={isAdmin}
              dataSource={dataSource}
              dataVersion={dataVersion}
              recordCount={EMBEDDED_MASTER_DATA.length}
              syncing={syncing}
              syncMessage={syncMessage}
              syncError={syncError}
              onAdminSignIn={handleAdminSignIn}
              onAdminSignOut={handleAdminSignOut}
              onSyncToFirebase={handleSyncToFirebase}
            />
          </div>
        </div>
      </header>

      {/* STICKY NAVIGATION & QUARTER FILTER BAR */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 py-2.5">
            {/* Main View Tabs */}
            <nav className="flex items-center gap-1 overflow-x-auto" aria-label="Tabs">
              <button
                type="button"
                onClick={() => setCurrentTab('overview')}
                className={`tab-btn px-4 py-2 rounded-lg text-sm font-display whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                  currentTab === 'overview'
                    ? 'active'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z"
                  />
                </svg>
                ภาพรวมผู้บริหาร
              </button>

              <button
                type="button"
                onClick={() => {
                  setAutoPlay(false);
                  setCurrentTab('speakers');
                }}
                className={`tab-btn px-4 py-2 rounded-lg text-sm font-display whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                  currentTab === 'speakers'
                    ? 'active'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"
                  />
                </svg>
                ทำเนียบวิทยากรรายบุคคล
              </button>

              <button
                type="button"
                onClick={() => {
                  setAutoPlay(false);
                  setCurrentTab('sessions');
                }}
                className={`tab-btn px-4 py-2 rounded-lg text-sm font-display whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                  currentTab === 'sessions'
                    ? 'active'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3.375 19.5h17.25m-17.25 0a1.125 1.125 0 01-1.125-1.125M3.375 19.5h7.5c.621 0 1.125-.504 1.125-1.125m-9.75 0V5.625m0 12.75v-1.5c0-.621.504-1.125 1.125-1.125m18.375 2.625V5.625m0 12.75c0 .621-.504 1.125-1.125 1.125m1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125m0 3.75h-7.5A1.125 1.125 0 0112 18.375m9.75-12.75c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125m19.5 0v1.5c0 .621-.504 1.125-1.125 1.125M2.25 5.625v1.5c0 .621.504 1.125 1.125 1.125m0 0h17.25m-17.25 0h7.5c.621 0 1.125.504 1.125 1.125M3.375 8.25c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125m17.25-3.75h-7.5c-.621 0-1.125.504-1.125 1.125m8.625-1.125c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125"
                  />
                </svg>
                ฐานข้อมูลการบรรยายทั้งหมด
              </button>
            </nav>

            {/* Quarter Selector + Live Auto-Presentation Toggle */}
            <div className="flex items-center gap-2 overflow-x-auto">
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                {quarters.map((q) => {
                  const active = String(currentQuarter) === String(q.value);
                  return (
                    <button
                      key={String(q.value)}
                      type="button"
                      onClick={() => handleQuarterChange(q.value)}
                      className={`q-pill relative overflow-hidden px-3 py-1.5 rounded-lg text-xs font-display font-medium whitespace-nowrap cursor-pointer ${
                        active ? 'active' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {q.label}
                      {active && autoPlay && !selectedSpeakerName && (
                        <span
                          key={`progress-${String(q.value)}`}
                          className="animate-quarter-progress absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleToggleAutoPlay}
                title="สลับการนำเสนอรายไตรมาสแบบเคลื่อนไหวอัตโนมัติ"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-display font-medium whitespace-nowrap transition cursor-pointer border ${
                  autoPlay
                    ? 'bg-amber-500 text-navy-900 border-amber-500 shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {autoPlay ? (
                  <>
                    <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M6 5h4v14H6V5zm8 0h4v14h-4V5z" />
                    </svg>
                    หยุดเล่น
                  </>
                ) : (
                  <>
                    <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                    เล่นอัตโนมัติ
                  </>
                )}
              </button>
            </div>
          </div>
          {/* AFFILIATION GROUP FILTER BAR (CENTRAL VS REGIONAL) */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-2 border-t border-slate-100">
            <div className="flex items-center gap-2 overflow-x-auto">
              <span className="text-[11px] font-display font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap shrink-0">
                กลุ่มสังกัดวิทยากร:
              </span>
              <div className="inline-flex items-center gap-1.5 bg-slate-100/90 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => handleAffiliationChange('ALL')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-display font-semibold whitespace-nowrap transition cursor-pointer ${
                    affiliationFilter === 'ALL'
                      ? 'bg-navy-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  <AllGroupsIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>ทั้งหมด</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      affiliationFilter === 'ALL'
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {fmtNum(affiliationStats.totalSessions)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleAffiliationChange('CENTRAL')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-display font-semibold whitespace-nowrap transition cursor-pointer ${
                    affiliationFilter === 'CENTRAL'
                      ? 'bg-blue-700 text-white shadow-sm'
                      : 'text-blue-800 hover:bg-blue-50'
                  }`}
                >
                  <CentralIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>ส่วนกลาง</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      affiliationFilter === 'CENTRAL'
                        ? 'bg-white/20 text-white'
                        : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {fmtNum(affiliationStats.central.sessions)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleAffiliationChange('REGIONAL')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-display font-semibold whitespace-nowrap transition cursor-pointer ${
                    affiliationFilter === 'REGIONAL'
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'text-teal-800 hover:bg-teal-50'
                  }`}
                >
                  <RegionalIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>ส่วนภูมิภาค</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      affiliationFilter === 'REGIONAL'
                        ? 'bg-white/20 text-white'
                        : 'bg-teal-100 text-teal-800'
                    }`}
                  >
                    {fmtNum(affiliationStats.regional.sessions)}
                  </span>
                </button>
              </div>
            </div>

            <div className="hidden lg:flex items-center gap-3 text-[11px] text-slate-500 whitespace-nowrap">
              <span className="inline-flex items-center gap-1 text-blue-700 font-medium">
                <CentralIcon className="w-3.5 h-3.5" />
                ส่วนกลาง ({fmtNum(affiliationStats.central.speakers)} ท่าน)
              </span>
              <span aria-hidden="true" className="text-slate-300">
                |
              </span>
              <span className="inline-flex items-center gap-1 text-teal-700 font-medium">
                <RegionalIcon className="w-3.5 h-3.5" />
                ส่วนภูมิภาค ({fmtNum(affiliationStats.regional.speakers)} ท่าน)
              </span>
              {affiliationStats.jointSessions > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    |
                  </span>
                  <span className="text-amber-700 font-medium">
                    บรรยายร่วม {fmtNum(affiliationStats.jointSessions)} ครั้ง
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* MAIN CONTENT */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 space-y-6">
        {currentTab === 'overview' && (
          <div key="tab-overview" className="animate-tab-in">
            <OverviewSection
              allData={affiliationScopedData}
              quarterScopedData={quarterScopedData}
              filteredData={filteredData}
              currentQuarter={currentQuarter}
              affiliationFilter={affiliationFilter}
              onSelectQuarter={handleQuarterChange}
              onSelectAffiliation={handleAffiliationChange}
              onOpenSpeaker={(name) => setSelectedSpeakerName(name)}
              onSelectAgency={(agency) => {
                setAutoPlay(false);
                handleSelectAgencyFromChart(agency);
              }}
              onSelectCategory={(cat) => {
                setAutoPlay(false);
                handleSelectCategoryFromChart(cat);
              }}
              onGoToSpeakers={() => {
                setAutoPlay(false);
                setCurrentTab('speakers');
              }}
              onGoToSessions={() => {
                setAutoPlay(false);
                setCurrentTab('sessions');
              }}
            />
          </div>
        )}

        {currentTab === 'speakers' && (
          <div key="tab-speakers" className="animate-tab-in">
            <SpeakersSection
              filteredData={filteredData}
              affiliationFilter={affiliationFilter}
              onOpenSpeaker={(name) => setSelectedSpeakerName(name)}
            />
          </div>
        )}

        {currentTab === 'sessions' && (
          <div key="tab-sessions" className="animate-tab-in">
            <SessionsSection
              filteredData={filteredData}
              affiliationFilter={affiliationFilter}
              search={sessionSearch}
              catFilter={sessionCatFilter}
              agencyFilter={sessionAgencyFilter}
              speakerFilter={sessionSpeakerFilter}
              onSearchChange={setSessionSearch}
              onCatFilterChange={setSessionCatFilter}
              onAgencyFilterChange={setSessionAgencyFilter}
              onSpeakerFilterChange={setSessionSpeakerFilter}
              onResetFilters={handleResetSessionFilters}
              onOpenSpeaker={(name) => setSelectedSpeakerName(name)}
            />
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>
            ระบบรายงานการจัดส่งวิทยากรภายนอก (จำแนกส่วนกลางและส่วนภูมิภาค) ประจำปีงบประมาณ พ.ศ. 2569 — ข้อมูลครบ 4 ไตรมาส (
            {fmtNum(totalProjectsAll)} โครงการ/หลักสูตร | {fmtNum(totalSessionsAll)} ครั้ง/รุ่น | {fmtNum(totalAttendeesAll)} คน)
          </span>
          <span>
            หมายเหตุรหัสวิชา: CA=พัสดุ | FA=การเงินและบัญชี | FC=วินัยการเงินการคลังฯ | PA=ดำเนินงาน | IC=ควบคุมภายใน | Other=อื่นๆ | N/A=ไม่มีข้อมูล
          </span>
        </div>
      </footer>

      {/* MODAL */}
      <SpeakerModal
        speaker={activeModalSpeaker}
        onClose={() => setSelectedSpeakerName(null)}
      />

      <OfflineIndicator />
    </div>
  );
}
