import React, { useMemo } from 'react';
import { LectureRecord } from '../data/masterData';
import {
  AffiliationFilter,
  aggregateSpeakers,
  countUniqueProjects,
  fmtHours,
  fmtNum,
  getCatBadgeClass,
  getSessionAffiliation,
  getSpeakerGroupInRecord,
  parseCategories,
} from '../utils/reportHelpers';
import { CentralIcon, RegionalIcon, SessionAffiliationBadge } from './AffiliationBadge';

interface SessionsSectionProps {
  filteredData: LectureRecord[];
  affiliationFilter: AffiliationFilter;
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
  affiliationFilter,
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
      aggregateSpeakers(filteredData, affiliationFilter).sort(
        (a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name, 'th')
      ),
    [filteredData, affiliationFilter]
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
          (d.speakerMeta || []).some((m) => (m.u || '').toLowerCase().includes(q)) ||
          (d.id || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [filteredData, search, catFilter, agencyFilter, speakerFilter]);

  const uniqueProjects = useMemo(
    () => countUniqueProjects(displayedList),
    [displayedList]
  );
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
            ตรวจสอบรายละเอียดโครงการ หัวข้อวิชา หน่วยงาน วิทยากร (แยกสังกัดส่วนกลางและส่วนภูมิภาคชัดเจน) และจำนวนผู้รับฟังครบทุกรายการ
          </p>
        </div>

        {/* Filters */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 no-print">
          <div className="relative sm:col-span-2">
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="ค้นหาชื่อวิทยากร, สังกัด (สตภ./สตจ.), หน่วยงาน, หัวข้อ..."
              className="pl-9 pr-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500 w-full"
            />
            <svg
              className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5 pointer-events-none"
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
            className="px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
          >
            <option value="ALL">วิทยากรทั้งหมด ({speakersOptions.length} ท่าน)</option>
            {speakersOptions.map((sp) => (
              <option key={sp.name} value={sp.name}>
                {sp.group === 'REGIONAL' ? '[ภูมิภาค] ' : '[กลาง] '}
                {sp.name} ({sp.sessions} ครั้ง)
              </option>
            ))}
          </select>

          <select
            value={catFilter}
            onChange={(e) => onCatFilterChange(e.target.value)}
            className="px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
          >
            <option value="ALL">ทุกประเภทวิชา</option>
            <option value="CA">CA — พัสดุ / จัดซื้อจัดจ้าง</option>
            <option value="FA">FA — การเงินและการบัญชี</option>
            <option value="FC">FC — วินัยการเงินการคลังภาครัฐ</option>
            <option value="PA">PA — การตรวจสอบการดำเนินงาน</option>
            <option value="IC">IC — การควบคุมภายใน</option>
            <option value="Other">Other — อื่นๆ</option>
            <option value="N/A">N/A — ไม่ระบุ</option>
          </select>

          <div className="flex gap-2">
            <select
              value={agencyFilter}
              onChange={(e) => onAgencyFilterChange(e.target.value)}
              className="px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-rose-500 w-full cursor-pointer min-w-0"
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
              className="px-3 py-2 text-xs font-display text-zinc-700 bg-zinc-100 hover:bg-rose-50 hover:text-rose-700 rounded-lg shrink-0 cursor-pointer whitespace-nowrap transition"
            >
              ล้าง
            </button>
          </div>
        </div>

        <div className="mt-3 text-xs text-slate-500 font-display tabular-nums">
          พบข้อมูล <strong>{fmtNum(displayedList.length)}</strong> ครั้ง/รุ่น (
          <strong>{fmtNum(uniqueProjects)}</strong> โครงการ/หลักสูตร) | ผู้รับฟังรวม{' '}
          <strong>{fmtNum(sumAtt)}</strong> คน | ชั่วโมงบรรยายรวม{' '}
          <strong>{fmtHours(sumHrs)}</strong> ชม.
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-slate-600 font-display text-xs uppercase">
              <tr>
                <th className="px-3 py-3 text-left w-20">รหัส</th>
                <th className="px-3 py-3 text-left w-28">วันที่บรรยาย</th>
                <th className="px-3 py-3 text-left w-36">กลุ่มสังกัด</th>
                <th className="px-3 py-3 text-left min-w-[190px]">หน่วยงานที่ขอสนับสนุน</th>
                <th className="px-3 py-3 text-left min-w-[260px]">โครงการ / หัวข้อเรื่อง</th>
                <th className="px-3 py-3 text-center w-24">ประเภท</th>
                <th className="px-3 py-3 text-left min-w-[200px]">วิทยากร</th>
                <th className="px-3 py-3 text-right w-16">ชม.</th>
                <th className="px-3 py-3 text-right w-28">ผู้เข้าฟัง (คน)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {displayedList.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                    ไม่พบรายการที่ตรงกับเงื่อนไข
                  </td>
                </tr>
              ) : (
                displayedList.map((d) => {
                  const cats = parseCategories(d.cat);
                  const sessionAff = getSessionAffiliation(d);
                  const unitBySpeaker = new Map(
                    (d.speakerMeta || []).map((m) => [m.n, m.u] as const)
                  );
                  return (
                    <tr key={d.id} className="hover:bg-rose-50/25 align-top transition">
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 font-display text-xs font-semibold">
                          {d.id}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs text-zinc-600 whitespace-nowrap">
                        {d.date || '-'}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <SessionAffiliationBadge affiliation={sessionAff} />
                      </td>
                      <td className="px-3 py-3 text-xs font-medium text-zinc-800">
                        {d.agency || '-'}
                      </td>
                      <td className="px-3 py-3">
                        <div className="text-xs font-semibold text-zinc-900">
                          {d.topic || '-'}
                        </div>
                        {d.project && (
                          <div className="text-[11px] text-zinc-500 mt-0.5">{d.project}</div>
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
                          <div className="space-y-0.5">
                            {d.speakers.map((name) => {
                              const grp = getSpeakerGroupInRecord(d, name);
                              const unit = unitBySpeaker.get(name);
                              const isReg = grp === 'REGIONAL';
                              return (
                                <button
                                  key={`${d.id}-${name}`}
                                  type="button"
                                  onClick={() => onOpenSpeaker(name)}
                                  className={`flex items-center gap-1 text-left hover:underline text-xs leading-5 cursor-pointer ${
                                    isReg
                                      ? 'text-blue-700 hover:text-blue-900 font-medium'
                                      : 'text-rose-700 hover:text-rose-900'
                                  }`}
                                >
                                  {isReg ? (
                                    <RegionalIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                  ) : (
                                    <CentralIcon className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                  )}
                                  <span>
                                    {name}
                                    {isReg && unit ? (
                                      <span className="text-[10px] text-blue-600 ml-1">({unit})</span>
                                    ) : null}
                                  </span>
                                </button>
                              );
                            })}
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
