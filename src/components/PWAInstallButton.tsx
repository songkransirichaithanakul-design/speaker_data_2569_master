import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { fmtNum } from '../utils/reportHelpers';

export interface FirebaseAdminSyncProps {
  user: User | null;
  isAdmin: boolean;
  dataSource: 'firebase' | 'verified-local';
  dataVersion: number;
  recordCount: number;
  syncing: boolean;
  syncMessage: string | null;
  syncError: string | null;
  onAdminSignIn: () => Promise<void>;
  onAdminSignOut: () => Promise<void>;
  onSyncToFirebase: () => Promise<void>;
}

export const PWAInstallButton: React.FC<FirebaseAdminSyncProps> = ({
  user,
  isAdmin,
  dataSource,
  dataVersion,
  recordCount,
  syncing,
  syncMessage,
  syncError,
  onAdminSignIn,
  onAdminSignOut,
  onSyncToFirebase,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showModal, setShowModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setShareUrl(window.location.origin + window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (!showModal) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowModal(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showModal]);

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleInstallClick = async () => {
    const ok = await install();
    if (ok) {
      setShowModal(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {!isInstalled && isInstallable && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-display font-medium bg-amber-500 hover:bg-amber-400 text-navy-900 shadow transition cursor-pointer whitespace-nowrap"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
              />
            </svg>
            ติดตั้งใช้ออฟไลน์
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-display font-medium bg-white/10 hover:bg-white/20 text-white border border-white/15 transition cursor-pointer whitespace-nowrap"
        >
          <svg className="w-4 h-4 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z"
            />
          </svg>
          ลิงก์นำเสนอ / ออฟไลน์
        </button>
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModal(false);
          }}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto border border-slate-200 text-slate-800">
            {/* Header */}
            <div className="bg-gradient-to-r from-navy-900 via-navy-800 to-navy-700 text-white px-6 py-4 flex items-center justify-between border-b-2 border-amber-500 sticky top-0 z-10">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/aistudio/logoSAO-TH-02_edc626df.png"
                  alt="ตราสัญลักษณ์ สตง."
                  draggable={false}
                  className="w-10 h-10 object-contain shrink-0"
                />
                <div>
                  <h3 className="font-display font-bold text-base">
                    เผยแพร่และนำเสนอรายงาน (Online / Offline)
                  </h3>
                  <p className="text-xs text-amber-300">
                    พร้อมใช้งานแบบดูอย่างเดียว — ปิดการส่งออกข้อมูลทุกกรณี
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="ปิดหน้าต่าง"
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4">
              {/* Online Section */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display font-semibold text-sm text-navy-900 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                    การนำเสนอแบบออนไลน์ (Online Link)
                  </h4>
                  <span className="text-[11px] font-display text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                    {isOnline ? 'เชื่อมต่อออนไลน์' : 'โหมดออฟไลน์'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  แชร์ลิงก์หน้าแดชบอร์ดนี้ให้ผู้บริหารเปิดดูได้ทันทีโดยไม่ต้องเข้าสู่ระบบ ผ่านคอมพิวเตอร์ แท็บเล็ต หรือมือถือ
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="px-3.5 py-2 rounded-lg text-xs font-display font-medium bg-navy-800 hover:bg-navy-700 text-white transition cursor-pointer whitespace-nowrap"
                  >
                    {copied ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกลิงก์'}
                  </button>
                </div>
              </div>

              {/* Offline Section */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display font-semibold text-sm text-navy-900 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                    การนำเสนอแบบออฟไลน์ (Offline Mode / PWA)
                  </h4>
                  {isInstalled && (
                    <span className="text-[11px] font-display text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
                      ติดตั้งบนเครื่องแล้ว
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">
                  ข้อมูลรายงานทั้ง 4 ไตรมาส กราฟ และตราสัญลักษณ์ถูกจัดเก็บไว้ในเครื่องอัตโนมัติ (Service Worker + Firestore Offline Cache) สามารถเปิดนำเสนอในห้องประชุมได้แม้ไม่มีอินเทอร์เน็ต
                </p>

                {!isInstalled && isInstallable ? (
                  <button
                    type="button"
                    onClick={handleInstallClick}
                    className="w-full py-2.5 px-4 rounded-lg text-sm font-display font-semibold bg-amber-500 hover:bg-amber-400 text-navy-900 shadow-sm transition cursor-pointer flex items-center justify-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
                      />
                    </svg>
                    ติดตั้งแอปลงเครื่องเพื่อใช้งานออฟไลน์ทันที
                  </button>
                ) : !isInstalled && isIOS ? (
                  <div className="bg-white rounded-lg border border-amber-200 p-3 text-xs text-slate-700 space-y-1">
                    <div className="font-display font-semibold text-navy-900">
                      วิธีติดตั้งบน iPhone / iPad (Safari):
                    </div>
                    <div>1. แตะปุ่ม <strong>แชร์ (Share)</strong> ที่แถบเครื่องมือ Safari</div>
                    <div>2. เลื่อนลงแล้วเลือก <strong>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</strong></div>
                    <div>3. แตะ <strong>เพิ่ม</strong> เพื่อเปิดนำเสนอแบบออฟไลน์ได้ทุกเมื่อ</div>
                  </div>
                ) : !isInstalled ? (
                  <div className="bg-white rounded-lg border border-amber-200 p-3 text-xs text-slate-700 space-y-1">
                    <div className="font-display font-semibold text-navy-900">
                      วิธีติดตั้งบนคอมพิวเตอร์ / แท็บเล็ต (Chrome / Edge):
                    </div>
                    <div>1. เปิดลิงก์เผยแพร่ในแท็บใหม่ของเบราว์เซอร์ Chrome หรือ Edge</div>
                    <div>2. คลิกไอคอน <strong>ติดตั้งแอป (Install)</strong> ที่มุมขวาของแถบที่อยู่ด้านบน</div>
                    <div>3. เปิดแอปจากหน้าจอเดสก์ท็อปเพื่อนำเสนอแบบออฟไลน์ได้ทันที</div>
                  </div>
                ) : null}
              </div>

              {/* Firebase Cloud Database Sync Section (For Admin Management) */}
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display font-semibold text-sm text-navy-900 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
                    ฐานข้อมูลกลาง Firebase Firestore
                  </h4>
                  <span className="text-[11px] font-display text-blue-800 bg-white border border-blue-200 px-2 py-0.5 rounded-md">
                    {dataSource === 'firebase'
                      ? `Firebase Cloud (v${dataVersion})`
                      : 'ชุดข้อมูลหลักยืนยันความถูกต้องแล้ว'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  ระบบตรวจสอบความถูกต้องของจำนวนรายการ ผู้รับฟัง และชั่วโมงบรรยายก่อนแสดงผลทุกครั้ง ผู้บริหารเปิดดูได้ทันทีโดยไม่ต้องล็อกอิน ส่วนผู้ดูแลระบบสามารถลงชื่อเข้าใช้ Google เพื่ออัปเดตฐานข้อมูลกลางบน Firebase ได้
                </p>

                {!user ? (
                  <button
                    type="button"
                    onClick={onAdminSignIn}
                    className="w-full py-2 px-3.5 rounded-lg text-xs font-display font-medium bg-white hover:bg-slate-50 text-navy-900 border border-slate-300 shadow-xs transition cursor-pointer"
                  >
                    เข้าสู่ระบบผู้ดูแลด้วย Google เพื่อซิงค์ฐานข้อมูลกลาง
                  </button>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs bg-white rounded-lg border border-blue-100 px-3 py-2">
                      <span className="truncate text-slate-700 font-medium">
                        {user.email || 'ผู้ดูแลระบบ'}
                      </span>
                      <button
                        type="button"
                        onClick={onAdminSignOut}
                        className="text-slate-500 hover:text-slate-800 font-display underline shrink-0 cursor-pointer"
                      >
                        ออกจากระบบ
                      </button>
                    </div>

                    {isAdmin ? (
                      <button
                        type="button"
                        disabled={syncing}
                        onClick={onSyncToFirebase}
                        className="w-full py-2.5 px-4 rounded-lg text-xs font-display font-semibold bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white shadow-sm transition cursor-pointer"
                      >
                        {syncing
                          ? `กำลังซิงค์ข้อมูล ${fmtNum(recordCount)} รายการขึ้น Firebase...`
                          : `ซิงค์ฐานข้อมูลหลัก (${fmtNum(recordCount)} รายการ) ขึ้น Firebase Firestore`}
                      </button>
                    ) : (
                      <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                        บัญชีนี้มีสิทธิ์เข้าดูรายงานเท่านั้น (เฉพาะผู้ดูแลที่ได้รับอนุญาตจึงสามารถซิงค์ฐานข้อมูลกลางได้)
                      </p>
                    )}
                  </div>
                )}

                {syncMessage && (
                  <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                    {syncMessage}
                  </div>
                )}
                {syncError && (
                  <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                    {syncError}
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg text-sm font-display font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                >
                  ปิดหน้าต่าง
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-display font-medium text-white shadow-lg border border-amber-400">
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      โหมดออฟไลน์ — กำลังแสดงข้อมูลจากหน่วยความจำภายในเครื่อง
    </div>
  );
};
