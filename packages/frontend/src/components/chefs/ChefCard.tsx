import { useState } from 'react';
import type { ChefPublic } from '../../types';

interface Props {
  chef: ChefPublic;
  selected?: boolean;
  selectable?: boolean;
  onClick?: () => void;
}

const initials = (name: string) =>
  name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

const AVATAR_COLORS = [
  'bg-purple-500', 'bg-blue-500', 'bg-green-500', 'bg-yellow-500',
  'bg-pink-500', 'bg-indigo-500', 'bg-red-500', 'bg-teal-500',
];

const avatarColor = (chefId: string): string => {
  const idx = chefId.charCodeAt(0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx];
};

export const ChefCard: React.FC<Props> = ({ chef, selected, selectable, onClick }) => {
  const [imgError, setImgError] = useState(false);

  return (
    <button
      onClick={onClick}
      disabled={!selectable && !selected}
      className={[
        'relative flex flex-col items-center p-3 rounded-xl border-2 transition-all',
        selected
          ? 'border-brand-500 bg-brand-50 shadow-md scale-105'
          : selectable
          ? 'border-gray-200 bg-white hover:border-brand-300 hover:shadow-sm cursor-pointer'
          : 'border-gray-100 bg-gray-50 cursor-default',
        chef.eliminated ? 'opacity-50' : '',
      ].join(' ')}
    >
      {/* Selection indicator */}
      {selected && (
        <div className="absolute top-1.5 right-1.5 w-5 h-5 bg-brand-500 rounded-full flex items-center justify-center">
          <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
              clipRule="evenodd"
            />
          </svg>
        </div>
      )}

      {/* Photo or initials avatar */}
      <div className="w-20 h-20 rounded-full overflow-hidden mb-2 ring-2 ring-offset-1 ring-gray-100">
        {!imgError && chef.photoUrl ? (
          <img
            src={chef.photoUrl}
            alt={chef.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <div
            className={`w-full h-full ${avatarColor(chef.chefId)} flex items-center justify-center text-white font-bold text-xl`}
          >
            {initials(chef.name)}
          </div>
        )}
      </div>

      <p className="text-sm font-semibold text-gray-800 text-center leading-tight">{chef.name}</p>
      <p className="text-xs text-gray-500 text-center mt-0.5">{chef.hometown}</p>

      {chef.eliminated && (
        <span className="mt-1.5 text-xs font-medium text-red-500">Eliminated</span>
      )}
    </button>
  );
};
