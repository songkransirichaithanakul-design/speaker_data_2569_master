import React, { useEffect } from 'react';
import {
  AggregatedSpeaker,
  fmtHours,
  fmtNum,
  getCatBadgeClass,
  parseCategories,
} from '../utils/reportHelpers';
import { SpeakerGroupBadge } from './AffiliationBadge';

interface SpeakerModalProps {
  speaker: AggregatedSpeaker | null;
  onClose: () => void;
}

export const SpeakerModal: React.FC<SpeakerModalProps> = ({ speaker, onClose }) => {
  useEffect(() => {
    if (!speaker) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [speaker, onClose]);

  if (!speaker) return null;

  const metaLine =
    [
      speaker.pos ? `ตำแหน่ง: ${speaker.pos}` : '',
      speaker.unit ? `สังกัด: ${speaker.unit}` : '',
    ]
      .filter(Boolean)
      .join(' | ') ||
    (speaker.group === 'REGIONAL'
      ? 'วิทยากรสำนักงานการตรวจเงินแผ่นดิน (ส่วนภูมิภาค)'
      : 'วิทยากรสำนักงานการตรวจเงินแผ่นดิน (ส่วนกลาง)');

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`ประวัติวิทยากร ${speaker.name}`}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-navy-900 to-navy-700 text-white px-6 py-4 flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-display text-amber-300 uppercase tracking-wider">
                ประวัติการปฏิบัติหน้าที่วิทยากรรายบุคคล
              </span>
              <SpeakerGroupBadge group={speaker.group} dark />
            </div>
            <h3 className="text-xl font-display font-bold mt-1">{speaker.name}</h3>
            <p className="text-xs text-slate-300 mt-0.5">{metaLine}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="text-slate-300 hover:text-white p-1 rounded-lg hover:bg-white/10 cursor-pointer shrink-0"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 text-center">
              <p className="text-xs text-blue-700 font-display">จำนวนครั้ง</p>
              <p className="text-2xl font-display font-bold text-blue-900 mt-0.5 tabular-nums">
                {fmtNum(speaker.sessions)}
              </p>
            </div>
            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3 text-center">
              <p className="text-xs text-emerald-700 font-display">ผู้รับฟังสะสม (คน)</p>
              <p className="text-2xl font-display font-bold text-emerald-900 mt-0.5 tabular-nums">
                {fmtNum(speaker.attendees)}
              </p>
            </div>
            <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 text-center">
              <p className="text-xs text-amber-700 font-display">ชั่วโมงบรรยายรวม</p>
              <p className="text-2xl font-display font-bold text-amber-900 mt-0.5 tabular-nums">
                {fmtHours(speaker.hours)}
              </p>
            </div>
            <div className="bg-violet-50 border border-violet-100 rounded-xl p-3 text-center">
              <p className="text-xs text-violet-700 font-display">จำนวนหน่วยงาน</p>
              <p className="text-2xl font-display font-bold text-violet-900 mt-0.5 tabular-nums">
                {fmtNum(speaker.agencies.size)}
              </p>
            </div>
          </div>

          {speaker.coLecturedCount > 0 && (
            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
              หมายเหตุ: มีการบรรยายร่วมกับคณะวิทยากรจำนวน{' '}
              <strong className="font-semibold text-slate-900">{speaker.coLecturedCount}</strong> จาก{' '}
              <strong className="font-semibold text-slate-900">{speaker.sessions}</strong> ครั้ง
              (จำนวนผู้ฟังในรอบบรรยายร่วมจะนับแสดงเหมือนกันในวิทยากรทุกท่านของรอบนั้น แต่ไม่นับซ้ำในยอดรวมขององค์กร)
            </div>
          )}

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-slate-600 font-display text-xs">
                <tr>
                  <th className="px-3 py-2.5 text-left">ไตรมาส / วันที่</th>
                  <th className="px-3 py-2.5 text-left">หน่วยงาน</th>
                  <th className="px-3 py-2.5 text-left">หัวข้อเรื่อง / โครงการ</th>
                  <th className="px-3 py-2.5 text-center">ประเภท</th>
                  <th className="px-3 py-2.5 text-right">ชม.</th>
                  <th className="px-3 py-2.5 text-right">ผู้เข้าฟัง</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {speaker.items.map((item) => {
                  const peers = (item.speakers || []).filter((n) => n !== speaker.name);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50 align-top">
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-display text-[11px] font-semibold">
                          Q{item.q}
                        </span>
                        <div className="text-xs text-slate-600 mt-0.5">{item.date || '-'}</div>
                      </td>
                      <td className="px-3 py-2.5 text-xs font-medium text-slate-800">
                        {item.agency}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="text-xs font-semibold text-slate-900">{item.topic}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{item.project}</div>
                        {peers.length > 0 && (
                          <div className="text-[11px] text-blue-700 mt-1">
                            ร่วมบรรยายกับ: {peers.join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <div className="flex flex-wrap justify-center gap-1">
                          {parseCategories(item.cat).map((c) => (
                            <span
                              key={c}
                              className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-display font-medium ${getCatBadgeClass(
                                c
                              )}`}
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs text-slate-700 whitespace-nowrap tabular-nums">
                        {item.hours > 0 ? fmtHours(item.hours) : '-'}
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs font-semibold text-emerald-700 whitespace-nowrap tabular-nums">
                        {item.attendees > 0 ? fmtNum(item.attendees) : '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
