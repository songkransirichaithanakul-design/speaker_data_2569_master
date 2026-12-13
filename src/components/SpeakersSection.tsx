import React, { useMemo, useState } from 'react';
import { LectureRecord } from '../data/masterData';
import {
  AffiliationFilter,
  aggregateSpeakers,
  fmtHours,
  fmtNum,
  getCatBadgeClass,
} from '../utils/reportHelpers';
import { CentralIcon, RegionalIcon, SpeakerGroupBadge } from './AffiliationBadge';

interface SpeakersSectionProps {
  filteredData: LectureRecord[];
  affiliationFilter: AffiliationFilter;
  onOpenSpeaker: (name: string) => void;
}

type SpeakerSort = 'sessions' | 'attendees' | 'hours' | 'name';

export const SpeakersSection: React.FC<SpeakersSectionProps> = ({
  filteredData,
  affiliationFilter,
  onOpenSpeaker,
}) => {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SpeakerSort>('sessions');

  const list = useMemo(() => {
    let items = aggregateSpeakers(filteredData, affiliationFilter);
    const q = search.trim().toLowerCase();
    if (q) {
      items = items.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          (s.pos || '').toLowerCase().includes(q) ||
          (s.unit || '').toLowerCase().includes(q) ||
          (s.group === 'REGIONAL' ? 'ส่วนภูมิภาค' : 'ส่วนกลาง').includes(q)
      );
    }

    if (sortBy === 'sessions') {
      items.sort((a, b) => b.sessions - a.sessions || b.attendees - a.attendees);
    } else if (sortBy === 'attendees') {
      items.sort((a, b) => b.attendees - a.attendees || b.sessions - a.sessions);
    } else if (sortBy === 'hours') {
      items.sort((a, b) => b.hours - a.hours || b.sessions - a.sessions);
    } else if (sortBy === 'name') {
      items.sort((a, b) => a.name.localeCompare(b.name, 'th'));
    }
    return items;
  }, [filteredData, affiliationFilter, search, sortBy]);

  const centralCount = useMemo(
    () => list.filter((s) => s.group === 'CENTRAL').length,
    [list]
  );
  const regionalCount = useMemo(
    () => list.filter((s) => s.group === 'REGIONAL').length,
    [list]
  );

  return (
    <section className="space-y-5">
      <div className="card p-4 sm:p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-display font-bold text-slate-900">
              ทำเนียบและสถิติวิทยากรรายบุคคล
            </h2>
            <p className="text-xs text-slate-500">
              แสดงจำนวนครั้ง หน่วยงานที่ไปบรรยาย ชั่วโมงบรรยาย กลุ่มสังกัดส่วนกลาง/ส่วนภูมิภาค และยอดผู้รับฟังสะสมของแต่ละบุคคล
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 no-print">
            <div className="relative">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อ, ตำแหน่ง, สังกัด..."
                className="pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-60"
              />
              <svg
                className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
                />
              </svg>
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SpeakerSort)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="sessions">เรียงตามจำนวนครั้งมากสุด</option>
              <option value="attendees">เรียงตามจำนวนผู้ฟังมากสุด</option>
              <option value="hours">เรียงตามชั่วโมงบรรยายมากสุด</option>
              <option value="name">เรียงตามชื่อ (ก-ฮ)</option>
            </select>
          </div>
        </div>

        {/* Summary strip showing Central vs Regional lecturer counts */}
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-display text-slate-600">
          <span>
            รวม <strong className="text-slate-900 tabular-nums">{fmtNum(list.length)}</strong> ท่าน
          </span>
          <span className="inline-flex items-center gap-1 text-blue-800 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-md tabular-nums">
            <CentralIcon className="w-3.5 h-3.5" />
            ส่วนกลาง {fmtNum(centralCount)} ท่าน
          </span>
          <span className="inline-flex items-center gap-1 text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-md tabular-nums">
            <RegionalIcon className="w-3.5 h-3.5" />
            ส่วนภูมิภาค {fmtNum(regionalCount)} ท่าน
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-slate-600 font-display text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left w-12">#</th>
                <th className="px-4 py-3 text-left">ชื่อ-สกุล วิทยากร</th>
                <th className="px-4 py-3 text-left">กลุ่มสังกัด</th>
                <th className="px-4 py-3 text-left">ตำแหน่ง / สังกัด</th>
                <th className="px-4 py-3 text-center">จำนวนครั้ง</th>
                <th className="px-4 py-3 text-center">หน่วยงาน</th>
                <th className="px-4 py-3 text-right">ชั่วโมงรวม</th>
                <th className="px-4 py-3 text-right">ผู้รับฟังรวม (คน)</th>
                <th className="px-4 py-3 text-left">ประเภทวิชา</th>
                <th className="px-4 py-3 text-center no-print">รายละเอียด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {list.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-400">
                    ไม่พบข้อมูลวิทยากรที่ตรงกับเงื่อนไข
                  </td>
                </tr>
              ) : (
                list.map((s, idx) => (
                  <tr
                    key={s.name}
                    onClick={() => onOpenSpeaker(s.name)}
                    className="hover:bg-blue-50/40 transition cursor-pointer"
                  >
                    <td className="px-4 py-3 text-slate-400 font-display text-xs tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <div>{s.name}</div>
                      {s.coLecturedCount > 0 && (
                        <div className="text-[11px] font-normal text-slate-400">
                          บรรยายร่วมคณะ {s.coLecturedCount} จาก {s.sessions} ครั้ง
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <SpeakerGroupBadge group={s.group} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {[s.pos, s.unit].filter(Boolean).join(' / ') || '-'}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-xs font-display font-bold tabular-nums ${
                          s.group === 'REGIONAL'
                            ? 'bg-teal-100 text-teal-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {s.sessions}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-slate-700 tabular-nums">
                      {s.agencies.size}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700 tabular-nums">
                      {fmtHours(s.hours)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-700 tabular-nums">
                      {fmtNum(s.attendees)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {Array.from(s.cats).map((c) => (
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
                    <td className="px-4 py-3 text-center no-print">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenSpeaker(s.name);
                        }}
                        className="px-3 py-1 rounded-lg text-xs font-display font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition cursor-pointer whitespace-nowrap"
                      >
                        ดูประวัติ
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-3 text-xs text-slate-500 flex justify-between items-center">
          <span>
            แสดงทั้งหมด <strong className="tabular-nums">{fmtNum(list.length)}</strong> ท่าน
          </span>
        </div>
      </div>
    </section>
  );
};
