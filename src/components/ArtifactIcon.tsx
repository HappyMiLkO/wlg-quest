import type { ZoneId } from '../game/types';

interface ArtifactIconProps {
  zone: ZoneId;
  size?: number | string;
  className?: string;
}

/** Векторные «артефакты» шести локаций — одинаково выглядят на любой платформе. */
export function ArtifactIcon({ zone, size = '1em', className }: ArtifactIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {zone === 'aqua' && (
        <>
          <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.18" />
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 3v4.8M12 16.2V21M3 12h4.8M16.2 12H21M5.6 5.6L9 9M15 15l3.4 3.4M18.4 5.6L15 9M9 15l-3.4 3.4" />
        </>
      )}
      {zone === 'awards' && (
        <>
          <path d="M7 4h10v4.6a5 5 0 0 1-10 0V4z" fill="currentColor" fillOpacity="0.2" />
          <path d="M7 5H4.5v1.4A3.5 3.5 0 0 0 8 9.9M17 5h2.5v1.4a3.5 3.5 0 0 1-3.5 3.5M12 13.6V18M8.5 20.6h7M10 18h4l.8 2.6h-5.6L10 18z" />
          <path
            d="M12 6.3l.7 1.4 1.5.2-1.1 1.1.3 1.5-1.4-.7-1.4.7.3-1.5-1.1-1.1 1.5-.2L12 6.3z"
            fill="currentColor"
            stroke="none"
          />
        </>
      )}
      {zone === 'meetup' && (
        <>
          <g fill="currentColor" fillOpacity="0.22">
            <ellipse cx="12" cy="5.8" rx="2.5" ry="3.2" />
            <ellipse cx="12" cy="5.8" rx="2.5" ry="3.2" transform="rotate(72 12 12)" />
            <ellipse cx="12" cy="5.8" rx="2.5" ry="3.2" transform="rotate(144 12 12)" />
            <ellipse cx="12" cy="5.8" rx="2.5" ry="3.2" transform="rotate(216 12 12)" />
            <ellipse cx="12" cy="5.8" rx="2.5" ry="3.2" transform="rotate(288 12 12)" />
          </g>
          <circle cx="12" cy="12" r="2.3" fill="currentColor" stroke="none" />
        </>
      )}
      {zone === 'birthday' && (
        <>
          <path d="M5 21h14M5.6 21v-6c0-1 .8-1.9 1.9-1.9h9c1 0 1.9.8 1.9 1.9v6" />
          <path d="M5.6 17.2c1.6 0 1.6-1.2 3.2-1.2s1.6 1.2 3.2 1.2 1.6-1.2 3.2-1.2 1.6 1.2 3.2 1.2" />
          <path d="M12 13.1V9.6" />
          <path d="M12 6.2c1 .9 1 2.2 0 3.1-.9-.9-.9-2.2 0-3.1z" fill="currentColor" />
        </>
      )}
      {zone === 'stream' && (
        <>
          <path
            d="M12 2.8l3.9 4.9h-2L16.8 13H7.2l2.9-5.3h-2L12 2.8z"
            fill="currentColor"
            fillOpacity="0.2"
          />
          <path d="M12 2.8l3.9 4.9h-2L16.8 13H7.2l2.9-5.3h-2L12 2.8zM12 13v5.6M9.3 20h5.4" />
          <circle cx="12" cy="10" r=".9" fill="currentColor" stroke="none" />
        </>
      )}
      {zone === 'retro' && (
        <>
          <rect x="3" y="5.8" width="18" height="12.4" rx="2.2" fill="currentColor" fillOpacity="0.18" />
          <rect x="3" y="5.8" width="18" height="12.4" rx="2.2" />
          <circle cx="8.4" cy="11.6" r="1.9" />
          <circle cx="15.6" cy="11.6" r="1.9" />
          <path d="M7.2 18.2l1.1-3.1h7.4l1.1 3.1" />
        </>
      )}
    </svg>
  );
}
