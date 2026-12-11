import React, { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { LectureRecord } from '../data/masterData';
import {
  AggregatedSpeaker,
  CAT_COLORS,
  CAT_LABELS,
  QuarterFilter,
  aggregateSpeakers,
  fmtHours,
  fmtNum,
  parseCategories,
} from '../utils/reportHelpers';

interface OverviewSectionProps {
  allData: LectureRecord[];
  filteredData: LectureRecord[];
  currentQuarter: QuarterFilter;
  onSelectQuarter: (q: QuarterFilter) => void;
  onOpenSpeaker: (name: string) => void;
  onSelectAgency: (agency: string) => void;
  onSelectCategory: (cat: string) => void;
  onGoToSpeakers: () => void;
  onGoToSessions: () => void;
}

const AnimatedNumber: React.FC<{
  value: number;
  formatter?: (n: number) => string;
  duration?: number;
}> = ({ value, formatter = fmtNum, duration = 620 }) => {
  const [display, setDisplay] = useState<number>(value);
  const prevRef = useRef<number>(value);

  useEffect(() => {
    const startVal = prevRef.current;
    const endVal = value;
    if (startVal === endVal) {
      setDisplay(endVal);
      return;
    }

    let frameId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      // Cubic ease-out for crisp executive deceleration
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startVal + (endVal - startVal) * eased;
      setDisplay(progress < 1 ? current : endVal);
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        prevRef.current = endVal;
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frameId);
      prevRef.current = endVal;
    };
  }, [value, duration]);

  return <>{formatter(Math.round(display * 10) / 10)}</>;
};

export const OverviewSection: React.FC<OverviewSectionProps> = ({
  allData,
  filteredData,
  currentQuarter,
  onSelectQuarter,
  onOpenSpeaker,
  onSelectAgency,
  onSelectCategory,
  onGoToSpeakers,
  onGoToSessions,
}) => {
  const quarterlyRef = useRef<HTMLCanvasElement | null>(null);
  const categoryRef = useRef<HTMLCanvasElement | null>(null);
  const topSpeakersRef = useRef<HTMLCanvasElement | null>(null);
  const topAgenciesRef = useRef<HTMLCanvasElement | null>(null);

  // Persistent Chart.js instances so updates morph smoothly in real time without flicker
  const quarterlyChartRef = useRef<Chart | null>(null);
  const categoryChartRef = useRef<Chart | null>(null);
  const topSpeakersChartRef = useRef<Chart | null>(null);
  const topAgenciesChartRef = useRef<Chart | null>(null);

  // Latest callbacks & lookup refs for persistent Chart.js click handlers
  const callbacksRef = useRef({
    currentQuarter,
    onSelectQuarter,
    onOpenSpeaker,
    onSelectAgency,
    onSelectCategory,
  });
  callbacksRef.current = {
    currentQuarter,
    onSelectQuarter,
    onOpenSpeaker,
    onSelectAgency,
    onSelectCategory,
  };

  const categoryEntriesRef = useRef<{ entries: [string, number][]; totalTags: number }>({
    entries: [],
    totalTags: 0,
  });
  const topSpeakersDataRef = useRef<AggregatedSpeaker[]>([]);
  const topAgenciesDataRef = useRef<{ name: string; sessions: number; attendees: number }[]>([]);

  const speakersList = useMemo(() => aggregateSpeakers(filteredData), [filteredData]);

  const stats = useMemo(() => {
    const totalSessions = filteredData.length;
    const totalAttendees = filteredData.reduce((s, d) => s + Number(d.attendees || 0), 0);
    const totalExec = filteredData.reduce((s, d) => s + Number(d.exec || 0), 0);
    const totalStaff = filteredData.reduce((s, d) => s + Number(d.staff || 0), 0);
    const totalHours = filteredData.reduce((s, d) => s + Number(d.hours || 0), 0);
    const uniqueAgencies = new Set(filteredData.map((d) => d.agency).filter(Boolean)).size;
    return {
      totalSessions,
      totalAttendees,
      totalExec,
      totalStaff,
      totalHours,
      uniqueSpeakers: speakersList.length,
      uniqueAgencies,
    };
  }, [filteredData, speakersList]);

  const categoryEntries = useMemo(() => {
    const counts: Record<string, number> = { CA: 0, FA: 0, FC: 0, PA: 0, Other: 0, 'N/A': 0 };
    filteredData.forEach((d) => {
      parseCategories(d.cat).forEach((p) => {
        if (counts[p] !== undefined) counts[p] += 1;
        else counts.Other += 1;
      });
    });
    const entries = Object.entries(counts)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1]);
    const totalTags = entries.reduce((s, [, v]) => s + v, 0);
    return { entries, totalTags };
  }, [filteredData]);
  categoryEntriesRef.current = categoryEntries;

  // Cleanup all 4 persistent charts only on unmount
  useEffect(() => {
    return () => {
      quarterlyChartRef.current?.destroy();
      quarterlyChartRef.current = null;
      categoryChartRef.current?.destroy();
      categoryChartRef.current = null;
      topSpeakersChartRef.current?.destroy();
      topSpeakersChartRef.current = null;
      topAgenciesChartRef.current?.destroy();
      topAgenciesChartRef.current = null;
    };
  }, []);

  // Chart 1: Quarterly Trend (Mixed Bar + Line) — Smooth real-time morphing
  useEffect(() => {
    const canvas = quarterlyRef.current;
    if (!canvas) return;
    const quarters: (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];
    const qSessions = quarters.map((q) => allData.filter((d) => Number(d.q) === q).length);
    const qAttendees = quarters.map((q) =>
      allData
        .filter((d) => Number(d.q) === q)
        .reduce((s, d) => s + Number(d.attendees || 0), 0)
    );
    const barColors = quarters.map((q) =>
      currentQuarter === 'ALL' || Number(currentQuarter) === q
        ? 'rgba(37, 99, 235, 0.88)'
        : 'rgba(148, 163, 184, 0.3)'
    );
    const pointRadii = quarters.map((q) =>
      currentQuarter !== 'ALL' && Number(currentQuarter) === q ? 8 : 5
    );

    if (quarterlyChartRef.current) {
      const chart = quarterlyChartRef.current;
      chart.data.datasets[0].data = qSessions;
      chart.data.datasets[0].backgroundColor = barColors;
      chart.data.datasets[1].data = qAttendees;
      (chart.data.datasets[1] as unknown as { pointRadius: number[] }).pointRadius = pointRadii;
      chart.update();
      return;
    }

    quarterlyChartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: [
          'ไตรมาสที่ 1 (ต.ค.-ธ.ค.)',
          'ไตรมาสที่ 2 (ม.ค.-มี.ค.)',
          'ไตรมาสที่ 3 (เม.ย.-มิ.ย.)',
          'ไตรมาสที่ 4 (ก.ค.-ก.ย.)',
        ],
        datasets: [
          {
            label: 'จำนวนครั้งที่ส่งวิทยากร',
            data: qSessions,
            backgroundColor: barColors,
            borderRadius: 8,
            maxBarThickness: 56,
            yAxisID: 'y',
            order: 2,
          },
          {
            label: 'จำนวนผู้รับฟัง (คน)',
            data: qAttendees,
            type: 'line',
            borderColor: '#d97706',
            backgroundColor: '#f59e0b',
            borderWidth: 3,
            pointRadius: pointRadii,
            pointHoverRadius: 8,
            tension: 0.32,
            yAxisID: 'y1',
            order: 1,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 750,
          easing: 'easeOutQuart',
        },
        onHover: (evt, elems) => {
          const target = evt.native?.target as HTMLElement | null;
          if (target) target.style.cursor = elems.length ? 'pointer' : 'default';
        },
        onClick: (_evt, elems) => {
          if (elems.length > 0) {
            const clickedQ = (elems[0].index + 1) as 1 | 2 | 3 | 4;
            const { currentQuarter: cq, onSelectQuarter: selectQ } = callbacksRef.current;
            selectQ(Number(cq) === clickedQ ? 'ALL' : clickedQ);
          }
        },
        plugins: {
          legend: { position: 'top', labels: { font: { family: 'Prompt', size: 12 } } },
          tooltip: {
            titleFont: { family: 'Prompt' },
            bodyFont: { family: 'Sarabun' },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            title: { display: true, text: 'จำนวนครั้ง', font: { family: 'Prompt', size: 11 } },
            grid: { color: '#f1f5f9' },
          },
          y1: {
            beginAtZero: true,
            position: 'right',
            title: {
              display: true,
              text: 'จำนวนผู้รับฟัง (คน)',
              font: { family: 'Prompt', size: 11 },
            },
            grid: { drawOnChartArea: false },
          },
          x: {
            ticks: { font: { family: 'Prompt', size: 11 } },
            grid: { display: false },
          },
        },
      },
    });
  }, [allData, currentQuarter]);

  // Chart 2: Category Doughnut — Smooth real-time arc morphing
  useEffect(() => {
    const canvas = categoryRef.current;
    if (!canvas) return;
    const { entries } = categoryEntries;

    const labels = entries.map(([k]) => CAT_LABELS[k] || k);
    const data = entries.map(([, v]) => v);
    const bgColors = entries.map(([k]) => CAT_COLORS[k] || '#94a3b8');

    if (categoryChartRef.current) {
      const chart = categoryChartRef.current;
      chart.data.labels = labels;
      chart.data.datasets[0].data = data;
      chart.data.datasets[0].backgroundColor = bgColors;
      chart.update();
      return;
    }

    categoryChartRef.current = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor: bgColors,
            borderWidth: 2,
            borderColor: '#ffffff',
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        animation: {
          duration: 750,
          easing: 'easeOutQuart',
          animateRotate: true,
          animateScale: true,
        },
        onHover: (evt, elems) => {
          const target = evt.native?.target as HTMLElement | null;
          if (target) target.style.cursor = elems.length ? 'pointer' : 'default';
        },
        onClick: (_evt, elems) => {
          if (elems.length > 0) {
            const clicked = categoryEntriesRef.current.entries[elems[0].index];
            if (clicked) callbacksRef.current.onSelectCategory(clicked[0]);
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const raw = Number(ctx.raw || 0);
                const total = categoryEntriesRef.current.totalTags;
                const pct = total ? ((raw / total) * 100).toFixed(1) : '0';
                return ` ${ctx.label}: ${raw} ครั้ง (${pct}%)`;
              },
            },
          },
        },
      },
    });
  }, [categoryEntries]);

  // Chart 3: Top 10 Speakers Horizontal Bar — Smooth real-time morphing
  useEffect(() => {
    const canvas = topSpeakersRef.current;
    if (!canvas) return;
    const top: AggregatedSpeaker[] = [...speakersList]
      .sort((a, b) => b.sessions - a.sessions || b.attendees - a.attendees)
      .slice(0, 10);
    topSpeakersDataRef.current = top;

    const labels = top.map((s) => s.name);
    const data = top.map((s) => s.sessions);

    if (topSpeakersChartRef.current) {
      const chart = topSpeakersChartRef.current;
      chart.data.labels = labels;
      chart.data.datasets[0].data = data;
      chart.update();
      return;
    }

    topSpeakersChartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'จำนวนครั้ง',
            data,
            backgroundColor: '#1d4ed8',
            hoverBackgroundColor: '#1e40af',
            borderRadius: 6,
            barThickness: 18,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 700,
          easing: 'easeOutQuart',
        },
        onHover: (evt, elems) => {
          const target = evt.native?.target as HTMLElement | null;
          if (target) target.style.cursor = elems.length ? 'pointer' : 'default';
        },
        onClick: (_evt, elems) => {
          if (elems.length > 0) {
            const sp = topSpeakersDataRef.current[elems[0].index];
            if (sp) callbacksRef.current.onOpenSpeaker(sp.name);
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              afterLabel: (ctx) => {
                const s = topSpeakersDataRef.current[ctx.dataIndex];
                if (!s) return '';
                return `ผู้รับฟังรวม: ${fmtNum(s.attendees)} คน | ${fmtHours(s.hours)} ชม.`;
              },
            },
          },
        },
        scales: {
          x: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#f1f5f9' } },
          y: { ticks: { font: { family: 'Sarabun', size: 12 } }, grid: { display: false } },
        },
      },
    });
  }, [speakersList]);

  // Chart 4: Top 10 Agencies Horizontal Bar — Smooth real-time morphing
  useEffect(() => {
    const canvas = topAgenciesRef.current;
    if (!canvas) return;
    const agMap = new Map<string, { name: string; sessions: number; attendees: number }>();
    filteredData.forEach((d) => {
      if (!d.agency) return;
      if (!agMap.has(d.agency)) agMap.set(d.agency, { name: d.agency, sessions: 0, attendees: 0 });
      const r = agMap.get(d.agency)!;
      r.sessions += 1;
      r.attendees += Number(d.attendees || 0);
    });
    const top = Array.from(agMap.values())
      .sort((a, b) => b.sessions - a.sessions || b.attendees - a.attendees)
      .slice(0, 10);
    topAgenciesDataRef.current = top;

    const labels = top.map((a) => (a.name.length > 36 ? a.name.slice(0, 35) + '…' : a.name));
    const data = top.map((a) => a.sessions);

    if (topAgenciesChartRef.current) {
      const chart = topAgenciesChartRef.current;
      chart.data.labels = labels;
      chart.data.datasets[0].data = data;
      chart.update();
      return;
    }

    topAgenciesChartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'จำนวนครั้ง',
            data,
            backgroundColor: '#059669',
            hoverBackgroundColor: '#047857',
            borderRadius: 6,
            barThickness: 18,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 700,
          easing: 'easeOutQuart',
        },
        onHover: (evt, elems) => {
          const target = evt.native?.target as HTMLElement | null;
          if (target) target.style.cursor = elems.length ? 'pointer' : 'default';
        },
        onClick: (_evt, elems) => {
          if (elems.length > 0) {
            const ag = topAgenciesDataRef.current[elems[0].index];
            if (ag) callbacksRef.current.onSelectAgency(ag.name);
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: (items) =>
                items[0] ? topAgenciesDataRef.current[items[0].dataIndex]?.name || '' : '',
              afterLabel: (ctx) =>
                `ผู้รับฟังรวม: ${fmtNum(topAgenciesDataRef.current[ctx.dataIndex]?.attendees)} คน`,
            },
          },
        },
        scales: {
          x: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#f1f5f9' } },
          y: { ticks: { font: { family: 'Sarabun', size: 12 } }, grid: { display: false } },
        },
      },
    });
  }, [filteredData]);

  return (
    <section className="space-y-6">
      {/* 4 ANIMATED KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1 */}
        <div className="card card-hover p-5 relative overflow-hidden animate-card-rise">
          <div className="flex items-center justify-between">
            <p className="text-sm font-display font-medium text-slate-500">จำนวนครั้งที่ส่งวิทยากร</p>
            <span className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
                />
              </svg>
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <h2 className="text-3xl font-display font-bold text-slate-900 tabular-nums">
              <AnimatedNumber value={stats.totalSessions} formatter={(n) => fmtNum(Math.round(n))} />
            </h2>
            <span className="text-sm text-slate-500 font-display">ครั้ง</span>
          </div>
          <p className="text-xs text-slate-500 mt-2">
            {currentQuarter === 'ALL'
              ? `เฉลี่ย ${(stats.totalSessions / 4).toFixed(1)} ครั้ง / ไตรมาส`
              : `คิดเป็น ${
                  allData.length ? ((stats.totalSessions / allData.length) * 100).toFixed(1) : '0'
                }% ของทั้งปีงบประมาณ`}
          </p>
        </div>

        {/* KPI 2 */}
        <div className="card card-hover p-5 relative overflow-hidden animate-card-rise animate-delay-1">
          <div className="flex items-center justify-between">
            <p className="text-sm font-display font-medium text-slate-500">ผู้รับฟังการบรรยายรวม</p>
            <span className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z"
                />
              </svg>
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <h2 className="text-3xl font-display font-bold text-slate-900 tabular-nums">
              <AnimatedNumber value={stats.totalAttendees} formatter={(n) => fmtNum(Math.round(n))} />
            </h2>
            <span className="text-sm text-slate-500 font-display">คน</span>
          </div>
          <p className="text-xs text-slate-500 mt-2 tabular-nums">
            ผู้บริหาร <AnimatedNumber value={stats.totalExec} formatter={(n) => fmtNum(Math.round(n))} /> คน | ผู้ปฏิบัติงาน{' '}
            <AnimatedNumber value={stats.totalStaff} formatter={(n) => fmtNum(Math.round(n))} /> คน
          </p>
        </div>

        {/* KPI 3 */}
        <div className="card card-hover p-5 relative overflow-hidden animate-card-rise animate-delay-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-display font-medium text-slate-500">บุคลากรที่ปฏิบัติหน้าที่วิทยากร</p>
            <span className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z"
                />
              </svg>
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <h2 className="text-3xl font-display font-bold text-slate-900 tabular-nums">
              <AnimatedNumber value={stats.uniqueSpeakers} formatter={(n) => fmtNum(Math.round(n))} />
            </h2>
            <span className="text-sm text-slate-500 font-display">ท่าน</span>
          </div>
          <p className="text-xs text-slate-500 mt-2 tabular-nums">
            ชั่วโมงบรรยายรวม <AnimatedNumber value={stats.totalHours} formatter={fmtHours} /> ชั่วโมง
          </p>
        </div>

        {/* KPI 4 */}
        <div className="card card-hover p-5 relative overflow-hidden animate-card-rise animate-delay-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-display font-medium text-slate-500">หน่วยงานภายนอกที่รับบริการ</p>
            <span className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.36 48.36 0 0012 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75z"
                />
              </svg>
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <h2 className="text-3xl font-display font-bold text-slate-900 tabular-nums">
              <AnimatedNumber value={stats.uniqueAgencies} formatter={(n) => fmtNum(Math.round(n))} />
            </h2>
            <span className="text-sm text-slate-500 font-display">หน่วยงาน</span>
          </div>
          <p className="text-xs text-slate-500 mt-2 tabular-nums">
            {stats.totalSessions > 0
              ? `เฉลี่ย ${fmtNum(Math.round(stats.totalAttendees / stats.totalSessions))} คน / ครั้ง`
              : 'ไม่มีข้อมูล'}
          </p>
        </div>
      </div>

      {/* CHARTS ROW 1: QUARTERLY TREND + CATEGORY BREAKDOWN */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-5 lg:col-span-2 animate-card-rise animate-delay-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-display font-semibold text-slate-900">
                แนวโน้มการจัดส่งวิทยากรและผู้รับฟังรายไตรมาส (ปีงบประมาณ 2569)
              </h3>
              <p className="text-xs text-slate-500">
                เปรียบเทียบจำนวนครั้ง (แท่ง) และจำนวนผู้รับฟังการบรรยาย (เส้น) — คลิกแท่งกราฟเพื่อกรองไตรมาส
              </p>
            </div>
          </div>
          <div className="h-72 relative">
            <canvas ref={quarterlyRef} />
          </div>
        </div>

        <div className="card p-5 animate-card-rise animate-delay-3">
          <div className="mb-4">
            <h3 className="text-base font-display font-semibold text-slate-900">
              สัดส่วนประเภทวิชาที่บรรยาย
            </h3>
            <p className="text-xs text-slate-500">
              จำแนกตามกลุ่มเนื้อหา (บางรายการครอบคลุมมากกว่า 1 ประเภท)
            </p>
          </div>
          <div className="h-56 relative flex items-center justify-center">
            <canvas ref={categoryRef} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-1.5 text-xs">
            {categoryEntries.entries.map(([k, v]) => {
              const pct = categoryEntries.totalTags
                ? ((v / categoryEntries.totalTags) * 100).toFixed(1)
                : '0';
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => onSelectCategory(k)}
                  className="flex items-center justify-between bg-slate-50 hover:bg-blue-50/70 px-2.5 py-1.5 rounded-lg border border-slate-100 transition cursor-pointer text-left"
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: CAT_COLORS[k] || '#94a3b8' }}
                    />
                    <span className="font-display font-medium text-slate-700">{k}</span>
                  </span>
                  <span className="text-slate-600 font-semibold tabular-nums">
                    {v} <span className="text-slate-400 font-normal">({pct}%)</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* CHARTS ROW 2: TOP 10 SPEAKERS + TOP 10 AGENCIES */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5 animate-card-rise animate-delay-3">
          <div className="flex items-center justify-between mb-4 gap-2">
            <div>
              <h3 className="text-base font-display font-semibold text-slate-900">
                10 อันดับวิทยากรที่ปฏิบัติหน้าที่มากที่สุด
              </h3>
              <p className="text-xs text-slate-500">
                คลิกที่แท่งกราฟเพื่อดูประวัติการบรรยายและรายชื่อหน่วยงานทั้งหมด
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToSpeakers}
              className="text-xs font-display font-medium text-blue-600 hover:text-blue-800 no-print cursor-pointer whitespace-nowrap shrink-0"
            >
              ดูทั้งหมด &rarr;
            </button>
          </div>
          <div className="h-80 relative">
            <canvas ref={topSpeakersRef} />
          </div>
        </div>

        <div className="card p-5 animate-card-rise animate-delay-4">
          <div className="flex items-center justify-between mb-4 gap-2">
            <div>
              <h3 className="text-base font-display font-semibold text-slate-900">
                10 อันดับหน่วยงานภายนอกที่ขอสนับสนุนมากที่สุด
              </h3>
              <p className="text-xs text-slate-500">
                คลิกที่แท่งกราฟเพื่อดูรายการโครงการและหัวข้อของหน่วยงานนั้น
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToSessions}
              className="text-xs font-display font-medium text-blue-600 hover:text-blue-800 no-print cursor-pointer whitespace-nowrap shrink-0"
            >
              ดูทั้งหมด &rarr;
            </button>
          </div>
          <div className="h-80 relative">
            <canvas ref={topAgenciesRef} />
          </div>
        </div>
      </div>
    </section>
  );
};
