export function TacticalLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex flex-col items-start select-none" dir="ltr">
      <div className="flex items-center gap-3">
        <svg
          width={compact ? 38 : 54}
          height={compact ? 38 : 54}
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <polygon
            points="32,3 59,18 59,46 32,61 5,46 5,18"
            fill="#11171e"
            stroke="#f5a623"
            strokeWidth="3.5"
          />
          <circle cx="32" cy="32" r="14" stroke="#f5a623" strokeWidth="2.5" />
          <line x1="32" y1="11" x2="32" y2="23" stroke="#f5a623" strokeWidth="3" />
          <line x1="32" y1="41" x2="32" y2="53" stroke="#f5a623" strokeWidth="3" />
          <line x1="11" y1="32" x2="23" y2="32" stroke="#f5a623" strokeWidth="3" />
          <line x1="41" y1="32" x2="53" y2="32" stroke="#f5a623" strokeWidth="3" />
          <circle cx="32" cy="32" r="3.5" fill="#ffd166" />
        </svg>
        <div className="leading-none">
          <div
            className={`font-tactical font-bold tracking-[0.14em] text-[#f5efe4] ${
              compact ? 'text-xl' : 'text-4xl sm:text-5xl'
            }`}
            style={{ textShadow: '0 4px 18px rgba(0,0,0,0.72)' }}
          >
            STORM <span className="text-[#f5a623]">DROP</span>
          </div>
          {!compact && (
            <div className="flex items-center gap-2 mt-1">
              <span className="h-[2px] w-7 bg-[#f5a623]" />
              <span
                className="text-sm sm:text-base font-extrabold text-[#ffd166] tracking-wide"
                dir="rtl"
              >
                ساحة البقاء
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
