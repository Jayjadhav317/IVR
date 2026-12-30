function icon(children) {
  return function Icon({ size = 20 }) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {children}
      </svg>
    );
  };
}

const handset =
  'M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z';

export const DashboardIcon = icon(
  <>
    <rect x="3" y="3" width="7" height="8" rx="1" />
    <rect x="14" y="3" width="7" height="5" rx="1" />
    <rect x="14" y="12" width="7" height="9" rx="1" />
    <rect x="3" y="15" width="7" height="6" rx="1" />
  </>,
);
export const PhoneIcon = icon(<path d={handset} />);
export const PhoneAnsweredIcon = icon(
  <>
    <path d={handset} />
    <path d="m15 5 2.5 2.5L22 3" />
  </>,
);
export const PhoneMissedIcon = icon(
  <>
    <path d={handset} />
    <path d="m16 2 6 6M22 2l-6 6" />
  </>,
);
export const MicIcon = icon(
  <>
    <rect x="9" y="2" width="6" height="12" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v4" />
  </>,
);
export const SettingsIcon = icon(
  <>
    <path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h8M18 18h2" />
    <circle cx="15" cy="6" r="2.5" />
    <circle cx="9" cy="12" r="2.5" />
    <circle cx="15" cy="18" r="2.5" />
  </>,
);
export const SearchIcon = icon(
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="m21 21-4.3-4.3" />
  </>,
);
export const DownloadIcon = icon(<path d="M12 3v12m-5-5 5 5 5-5M4 21h16" />);
export const MenuIcon = icon(<path d="M4 6h16M4 12h16M4 18h16" />);
export const CloseIcon = icon(<path d="M6 6l12 12M18 6 6 18" />);
export const PlayIcon = icon(<path d="M7 4v16l13-8z" fill="currentColor" />);
export const PauseIcon = icon(<path d="M8 5v14M16 5v14" strokeWidth="4" />);
