import React, { useMemo } from 'react';
import { LectureRecord } from '../data/masterData';
import {
  aggregateSpeakers,
  fmtHours,
  fmtNum,
  getCatBadgeClass,
  parseCategories,
} from '../utils/reportHelpers';

interface SessionsSectionProps {
  filteredData: LectureRecord[];
  search: string;
  catFilter: string;
  agencyFilter: string;
  speakerFilter: string;
  onSearchChange: (val: string) => void;
  onCatFilterChange: (val: string) => void;
  onAgencyFilterChange: (val: string) => void;
  onSpeakerFilterChange: (val: string) => void;
  onResetFilters: () => void;
  onOpenSpeaker: (name: string) => void;
}

export const SessionsSection: React.FC<SessionsSectionProps> = ({
  filteredData,
  search,
  catFilter,
  agencyFilter,
  speakerFilter,
  onSearchChange,
  onCatFilterChange,
  onAgencyFilterChange,
  onSpeakerFilterChange,
  onResetFilters,
  onOpenSpeaker,
}) => {
  const agencies = useMemo(
    () =>
      Array.from(new Set(filteredData.map((d) => d.agency).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'th')
      ),
    [filteredData]
  );

  const speakersOptions = useMemo(
    () =>
      aggregateSpeakers(filteredData).sort(
        (a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name, 'th')
      ),
    [filteredData]
  );

  const displayedList = useMemo(() => {
    let list = filteredData;
    const q = search.trim().toLowerCase();

    if (catFilter !== 'ALL') {
      list = list.filter((d) => parseCategories(d.cat).includes(catFilter));
    }
    if (agencyFilter !== 'ALL') {
      list = list.filter((d) => d.agency === agencyFilter);
    }
    if (speakerFilter !== 'ALL') {
      list = list.filter((d) => (d.speakers || []).includes(speakerFilter));
    }
    if (q) {
      list = list.filter(
        (d) =>
          (d.agency || '').toLowerCase().includes(q) ||
          (d.project || '').toLowerCase().includes(q) ||
          (d.topic || '').toLowerCase().includes(q) ||
          (d.speakers || []).some((s) => s.toLowerCase().includes(q)) ||
          (d.id || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [filteredData, search, catFilter, agencyFilter, speakerFilter]);

  const sumAtt = useMemo(
    () => displayedList.reduce((s, d) => s + Number(d.attendees || 0), 0),
    [displayedList]
  );
  const sumHrs = useMemo(
    () => displayedList.reduce((s, d) => s + Number(d.hours || 0), 0),
    [displayedList]
  );

  return (
    <section className="space-y-5">
      <div className="card p-4 sm:p-5">
        <div>
          <h2 className="text-lg font-display font-bold text-slate-900">
            ฐานข้อมูลการบรรยายทั้งหมด
          </h2>
          <p className="text-xs text-slate-500">
            ตรวจสอบรายละเอียดโครงการ หัวข้อวิชา หน่วยงาน วิทยากร และจำนวนผู้รับฟังครบทุกรายการ
          </p>
        </div>

        {/* Filters */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 no-print">
          <div className="relative sm:col-span-2">
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="ค้นหาชื่อวิทยากร, หน่วยงาน, โครงการ, หัวข้อวิชา..."
              className="pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 w-full"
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
            value={speakerFilter}
            onChange={(e) => onSpeakerFilterChange(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="ALL">วิทยากรทั้งหมด ({speakersOptions.length} ท่าน)</option>
            {speakersOptions.map((sp) => (
              <option key={sp.name} value={sp.name}>
                {sp.name} ({sp.sessions} ครั้ง)
              </option>
            ))}
          </select>

          <select
            value={catFilter}
            onChange={(e) => onCatFilterChange(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="ALL">ทุกประเภทวิชา</option>
            <option value="CA">CA — พัสดุ / จัดซื้อจัดจ้าง</option>
            <option value="FA">FA — การเงินและการบัญชี</option>
            <option value="FC">FC — วินัยการเงินการคลังภาครัฐ</option>
            <option value="PA">PA — การตรวจสอบการดำเนินงาน</option>
            <option value="Other">Other — อื่นๆ</option>
            <option value="N/A">N/A — ไม่ระบุ</option>
          </select>

          <div className="flex gap-2">
            <select
              value={agencyFilter}
              onChange={(e) => onAgencyFilterChange(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 w-full cursor-pointer min-w-0"
            >
              <option value="ALL">ทุกหน่วยงาน ({agencies.length})</option>
              {agencies.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onResetFilters}
              title="ล้างตัวกรอง"
              className="px-3 py-2 text-xs font-display text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg shrink-0 cursor-pointer whitespace-nowrap"
            >
              ล้าง
            </button>
          </div>
        </div>

        <div className="mt-3 text-xs text-slate-500 font-display tabular-nums">
          พบข้อมูล <strong>{fmtNum(displayedList.length)}</strong> รายการ | ผู้รับฟังรวม{' '}
          <strong>{fmtNum(sumAtt)}</strong> คน | ชั่วโมงบรรยายรวม{' '}
          <strong>{fmtHours(sumHrs)}</strong> ชม.
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-slate-600 font-display text-xs uppercase">
              <tr>
                <th className="px-3 py-3 text-left w-20">รหัส</th>
                <th className="px-3 py-3 text-left w-28">วันที่บรรยาย</th>
                <th className="px-3 py-3 text-left min-w-[200px]">หน่วยงานที่ขอสนับสนุน</th>
                <th className="px-3 py-3 text-left min-w-[280px]">โครงการ / หัวข้อเรื่อง</th>
                <th className="px-3 py-3 text-center w-24">ประเภท</th>
                <th className="px-3 py-3 text-left min-w-[190px]">วิทยากร</th>
                <th className="px-3 py-3 text-right w-20">ชม.</th>
                <th className="px-3 py-3 text-right w-28">ผู้เข้าฟัง (คน)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {displayedList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    ไม่พบรายการที่ตรงกับเงื่อนไข
                  </td>
                </tr>
              ) : (
                displayedList.map((d) => {
                  const cats = parseCategories(d.cat);
                  return (
                    <tr key={d.id} className="hover:bg-slate-50 align-top">
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-display text-xs font-semibold">
                          {d.id}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {d.date || '-'}
                      </td>
                      <td className="px-3 py-3 text-xs font-medium text-slate-800">
                        {d.agency || '-'}
                      </td>
                      <td className="px-3 py-3">
                        <div className="text-xs font-semibold text-slate-900">
                          {d.topic || '-'}
                        </div>
                        {d.project && (
                          <div className="text-[11px] text-slate-500 mt-0.5">{d.project}</div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <div className="flex flex-wrap justify-center gap-1">
                          {cats.map((c) => (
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
                      <td className="px-3 py-3">
                        {(d.speakers || []).length > 0 ? (
                          <div>
                            {d.speakers.map((name) => (
                              <button
                                key={`${d.id}-${name}`}
                                type="button"
                                onClick={() => onOpenSpeaker(name)}
                                className="block text-left text-blue-700 hover:text-blue-900 hover:underline text-xs leading-5 cursor-pointer"
                              >
                                {name}
                              </button>
                            ))}
                            {d.speakers.length > 1 && (
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                วิทยากรร่วม {d.speakers.length} ท่าน (ผู้ฟังชุดเดียวกัน)
                              </div>
                            )}
                          </div>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="px-3 py-3 text-right text-xs text-slate-700 whitespace-nowrap tabular-nums">
                        {d.hours > 0 ? fmtHours(d.hours) : '-'}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                        <div className="font-semibold text-slate-900">
                          {d.attendees > 0 ? fmtNum(d.attendees) : '-'}
                        </div>
                        {(d.exec > 0 || d.staff > 0) && (
                          <div className="text-[11px] text-slate-400">
                            ผบห. {fmtNum(d.exec)} / ปฏิบัติ {fmtNum(d.staff)}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
