import React, { useState } from 'react';
import { AsnEmployee } from '../types/sipena';
import { getDisplayPhotoUrl } from '../utils/scoring';

interface AsnPhotoProps {
  employee: AsnEmployee;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  aspect?: '4x6' | '3x4' | 'square';
  className?: string;
}

export const AsnPhoto: React.FC<AsnPhotoProps> = ({
  employee,
  size = 'md',
  aspect = '4x6',
  className = '',
}) => {
  const [hasError, setHasError] = useState(false);
  const src = getDisplayPhotoUrl(employee);

  const initials = employee.nama
    .split(' ')
    .filter((p) => p.length > 0 && !p.includes('.'))
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const sizeClass =
    size === 'xs'
      ? 'w-8'
      : size === 'sm'
        ? 'w-11'
        : size === 'lg'
          ? 'w-24'
          : 'w-14';

  const aspectClass =
    aspect === '4x6'
      ? 'aspect-[2/3]'
      : aspect === '3x4'
        ? 'aspect-[3/4]'
        : 'aspect-square';

  if (!src || hasError) {
    return (
      <div
        className={`${sizeClass} ${aspectClass} rounded-lg bg-gradient-to-br from-[#0F294A] to-[#1D4E89] text-white flex flex-col items-center justify-center shrink-0 select-none border border-slate-200 overflow-hidden ${className}`}
        title={employee.nama}
      >
        <span className={size === 'xs' ? 'text-[10px] font-bold' : size === 'lg' ? 'text-xl font-bold' : 'text-xs font-bold'}>
          {initials || 'ASN'}
        </span>
        {size === 'lg' && (
          <span className="text-[10px] text-blue-200 mt-1">Foto 4x6</span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} ${aspectClass} rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0 ${className}`}
    >
      <img
        src={src}
        alt={`Pas Foto ${employee.nama}`}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className="w-full h-full object-cover object-top"
      />
    </div>
  );
};
