import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Dashboard ErrorBoundary caught error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 max-w-md w-full p-6 text-center space-y-4">
            <img
              src="/assets/aistudio/logoSAO-TH-02_edc626df.png"
              alt="ตราสัญลักษณ์สำนักงานการตรวจเงินแผ่นดิน"
              className="w-16 h-16 mx-auto object-contain"
            />
            <h2 className="text-lg font-display font-bold text-navy-900">
              เกิดข้อขัดข้องในการแสดงผลชั่วคราว
            </h2>
            <p className="text-sm text-slate-600">
              กรุณารีโหลดหน้าเว็บเพื่อดึงข้อมูลรายงานที่ถูกต้องจากระบบอีกครั้ง
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg text-sm font-display font-medium bg-navy-800 hover:bg-navy-700 text-white transition cursor-pointer"
            >
              โหลดหน้าใหม่อีกครั้ง
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
