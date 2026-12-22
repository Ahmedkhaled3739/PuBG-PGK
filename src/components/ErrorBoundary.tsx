import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'حدث خطأ غير متوقع في التطبيق.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="fixed inset-0 flex items-center justify-center bg-[#0d1115] p-6 text-[#f4efe4]"
        >
          <div className="tac-clip max-w-md w-full bg-[#141b22] border border-[#f5a623]/60 p-6 text-center shadow-2xl">
            <h2 className="text-xl font-black text-[#f5a623] mb-2">
              تعذر تشغيل الواجهة
            </h2>
            <p className="text-sm text-[#cbd5e1] mb-5 break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="tac-clip-sm px-6 py-2.5 bg-[#f5a623] text-[#0d1115] font-extrabold text-sm cursor-pointer hover:bg-[#ffd166] transition-colors"
            >
              إعادة تحميل اللعبة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
