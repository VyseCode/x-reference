import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 20, ...props }: P, children: React.ReactNode) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      {children}
    </svg>
  );
}

export const HomeIcon = (p: P) => base(p, <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M9.5 21v-6h5v6" /></>);
export const ExploreIcon = (p: P) => base(p, <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>);
export const BellIcon = (p: P) => base(p, <><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" /><path d="M13.7 20a2 2 0 0 1-3.4 0" /></>);
export const MailIcon = (p: P) => base(p, <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>);
export const BookmarkIcon = (p: P) => base(p, <path d="M6 3h12v18l-6-4.5L6 21z" />);
export const BookmarkFilledIcon = (p: P) => (
  <svg width={p.size ?? 20} height={p.size ?? 20} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}><path d="M6 3h12v18l-6-4.5L6 21z" /></svg>
);
export const ListIcon = (p: P) => base(p, <><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01" /></>);
export const UserIcon = (p: P) => base(p, <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" /></>);
export const SettingsIcon = (p: P) => base(p, <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.51 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.24.6.86 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z" /></>);
export const MoreIcon = (p: P) => base(p, <><circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" /></>);
export const MoreHorizIcon = MoreIcon;
export const HeartIcon = (p: P) => base(p, <path d="M19.5 12.6 12 20l-7.5-7.4A5 5 0 1 1 12 6.2a5 5 0 1 1 7.5 6.4z" />);
export const HeartFilledIcon = (p: P) => (
  <svg width={p.size ?? 20} height={p.size ?? 20} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}><path d="M19.5 12.6 12 20l-7.5-7.4A5 5 0 1 1 12 6.2a5 5 0 1 1 7.5 6.4z" /></svg>
);
export const RepostIcon = (p: P) => base(p, <><path d="m17 2 4 4-4 4" /><path d="M3 11v-1a4 4 0 0 1 4-4h14" /><path d="m7 22-4-4 4-4" /><path d="M21 13v1a4 4 0 0 1-4 4H3" /></>);
export const ReplyIcon = (p: P) => base(p, <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-3-.4-4.2-1.1L3 20l1.1-5.3A8.5 8.5 0 1 1 21 11.5z" />);
export const ViewsIcon = (p: P) => base(p, <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></>);
export const ShareIcon = (p: P) => base(p, <><path d="M12 3v13" /><path d="m7 8 5-5 5 5" /><path d="M5 13v7h14v-7" /></>);
export const QuoteIcon = (p: P) => base(p, <><path d="M10 11H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2" /><path d="M20 11h-4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2" /></>);
export const TrashIcon = (p: P) => base(p, <><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /></>);
export const SearchIcon = ExploreIcon;
export const BackIcon = (p: P) => base(p, <><path d="M19 12H5" /><path d="m11 18-6-6 6-6" /></>);
export const CheckIcon = (p: P) => base(p, <path d="M20 6 9 17l-5-5" />);
export const VerifiedIcon = (p: P) => (
  <svg width={p.size ?? 18} height={p.size ?? 18} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}>
    <path d="M12 1.7 14.5 4l3.2-.5 1 3.1 3 1.2-1.2 3 1.2 3-3 1.2-1 3.1-3.2-.5L12 20l-2.5-2.4-3.2.5-1-3.1-3-1.2 1.2-3L2.3 7.8l3-1.2 1-3.1 3.2.5z" />
    <path d="m9 12.2 2 2 4-4.4" stroke="#000" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const PinIcon = (p: P) => base(p, <><path d="M12 17v5" /><path d="M9 3h6l1 7 3 3H5l3-3z" /></>);
export const CalendarIcon = (p: P) => base(p, <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4M16 3v4M3 10h18" /></>);
export const LinkIcon = (p: P) => base(p, <><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></>);
export const MapPinIcon = (p: P) => base(p, <><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z" /><circle cx="12" cy="10" r="3" /></>);
export const ImageIcon = (p: P) => base(p, <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-4.5-4.5L6 21" /></>);
export const GifIcon = (p: P) => base(p, <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M7 15v-4h3M7 13h2.5M13 15V9M16 15l2-6 2 6M16.8 13h2.4" /></>);
export const PollIcon = (p: P) => base(p, <><path d="M5 20V10M12 20V4M19 20v-7" /></>);
export const SmileIcon = (p: P) => base(p, <><circle cx="12" cy="12" r="9" /><path d="M8.5 14s1.2 2 3.5 2 3.5-2 3.5-2" /><path d="M9 9h.01M15 9h.01" /></>);
export const ScheduleIcon = (p: P) => base(p, <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>);
export const LocationIcon = MapPinIcon;
export const XCloseIcon = (p: P) => base(p, <path d="M18 6 6 18M6 6l12 12" />);
export const ChevronDownIcon = (p: P) => base(p, <path d="m6 9 6 6 6-6" />);
export const LogoutIcon = (p: P) => base(p, <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></>);
export const EditIcon = (p: P) => base(p, <><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z" /></>);
export const FeatherIcon = (p: P) => base(p, <><path d="M20.2 12.2a6 6 0 0 0-8.5-8.5L5 10.4V19h8.6z" /><path d="m16 8L2 22" /><path d="M17.5 15H9" /></>);
export const LogoMark = (p: P) => (
  <svg width={p.size ?? 28} height={p.size ?? 28} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" {...p}>
    <path d="M16 2c1.8 4.6 5.4 7.4 10 8-1.2 4.4-4.4 7.2-8.6 7.8 2.6 1.6 4.2 4.2 4.6 7.4-4.2-.4-7.8-2.6-10-6.2-2.2 3.6-5.8 5.8-10 6.2.4-3.2 2-5.8 4.6-7.4C2.4 17.2-.8 14.4-2 10c4.6-.6 8.2-3.4 10-8z" transform="translate(2 2) scale(0.88)" />
  </svg>
);
