import React from 'react';

interface CropsaLogoProps {
  className?: string;
  variant?: 'horizontal' | 'vertical' | 'icon-only';
  theme?: 'dark' | 'light' | 'white';
  showSubtitle?: boolean;
}

export const CropsaLogo: React.FC<CropsaLogoProps> = ({
  className = '',
  variant = 'horizontal',
  theme = 'light',
  showSubtitle = true,
}) => {
  const leafColor = theme === 'white' ? '#FFFFFF' : '#1EB180'; // Cropsa primary emerald green
  const basketColor = theme === 'white' ? '#FFFFFF' : '#046544'; // Cropsa deep forest green

  const logoSvg = (
    <svg
      viewBox="0 0 160 160"
      className="w-10 h-10 select-none drop-shadow-xs flex-shrink-0"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* 3 Leaves */}
      <path
        d="M80 20 C85 45 85 65 80 85 C75 65 75 45 80 20 Z"
        fill={leafColor}
      />
      <path
        d="M80 20 C81 40 81 60 80 80"
        stroke={theme === 'white' ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.6)'}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M80 65 C60 55 50 35 45 50 C45 65 65 75 80 85 Z"
        fill={leafColor}
      />
      <path
        d="M80 65 C100 55 110 35 115 50 C115 65 95 75 80 85 Z"
        fill={leafColor}
      />
      {/* Basket / Container */}
      <path
        d="M40 85 C40 115 60 125 80 125 C100 125 120 115 120 85 C100 90 60 90 40 85 Z"
        fill={basketColor}
      />
      {/* Field Rows */}
      <path
        d="M45 92 Q80 115 115 92"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M52 101 Q80 122 108 101"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M62 110 Q80 126 98 110"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <rect x="63" y="123" width="7" height="9" rx="3.5" fill={basketColor} />
      <rect x="90" y="123" width="7" height="9" rx="3.5" fill={basketColor} />
    </svg>
  );

  if (variant === 'icon-only') {
    return (
      <div className={`inline-flex items-center justify-center p-2 bg-emerald-50 rounded-2xl border border-emerald-100/80 shadow-xs ${className}`}>
        {logoSvg}
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-3 select-none text-right ${className}`} dir="rtl">
      <div className="p-2 bg-emerald-50 rounded-2xl border border-emerald-100/80 shadow-xs flex-shrink-0">
        {logoSvg}
      </div>
      <div className="flex flex-col min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-extrabold text-lg text-slate-900 tracking-tight leading-tight">
            كروبسا
          </span>
          <span className="text-[10px] font-black tracking-wider text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded-md uppercase">
            Data Center
          </span>
        </div>
        {showSubtitle && (
          <span className="text-[10px] font-bold text-slate-400 mt-0.5 tracking-wider uppercase truncate">
            مركز البيانات السحابي
          </span>
        )}
      </div>
    </div>
  );
};
