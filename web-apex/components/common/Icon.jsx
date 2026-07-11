// web-apex/components/common/Icon.jsx
// 100% inline SVG icons — no external dependency.

function StrokeIcon({
  size = 20,
  color = "currentColor",
  strokeWidth = 2,
  children,
  className,
  ...rest
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

function FillIcon({
  size = 20,
  color = "currentColor",
  children,
  className,
  ...rest
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={color}
      className={className}
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

// -------- Navigation / arrows --------
const ChevronDown = (p) => (
  <StrokeIcon {...p}>
    <polyline points="6 9 12 15 18 9" />
  </StrokeIcon>
);
const ChevronRight = (p) => (
  <StrokeIcon {...p}>
    <polyline points="9 18 15 12 9 6" />
  </StrokeIcon>
);
const ChevronLeft = (p) => (
  <StrokeIcon {...p}>
    <polyline points="15 18 9 12 15 6" />
  </StrokeIcon>
);
const ArrowRight = (p) => (
  <StrokeIcon {...p}>
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="12 5 19 12 12 19" />
  </StrokeIcon>
);
const ArrowUpRight = (p) => (
  <StrokeIcon {...p}>
    <line x1="7" y1="17" x2="17" y2="7" />
    <polyline points="7 7 17 7 17 17" />
  </StrokeIcon>
);
const ExternalLink = (p) => (
  <StrokeIcon {...p}>
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    <polyline points="15 3 21 3 21 9" />
    <line x1="10" y1="14" x2="21" y2="3" />
  </StrokeIcon>
);
const Menu = (p) => (
  <StrokeIcon {...p}>
    <line x1="3" y1="6" x2="21" y2="6" />
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </StrokeIcon>
);
const XClose = (p) => (
  <StrokeIcon {...p}>
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </StrokeIcon>
);
const Search = (p) => (
  <StrokeIcon {...p}>
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </StrokeIcon>
);
const Globe = (p) => (
  <StrokeIcon {...p}>
    <circle cx="12" cy="12" r="10" />
    <line x1="2" y1="12" x2="22" y2="12" />
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
  </StrokeIcon>
);

// -------- Cluster pictograms --------
const Sprout = (p) => (
  <StrokeIcon {...p}>
    <path d="M7 20h10" />
    <path d="M10 20c5.5-2.5.8-6.4 3-10" />
    <path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z" />
    <path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z" />
  </StrokeIcon>
);
const Factory = (p) => (
  <StrokeIcon {...p}>
    <path d="M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
    <path d="M17 18h1" />
    <path d="M12 18h1" />
    <path d="M7 18h1" />
  </StrokeIcon>
);
const Briefcase = (p) => (
  <StrokeIcon {...p}>
    <rect x="2" y="7" width="20" height="14" rx="2" />
    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
  </StrokeIcon>
);
const Store = (p) => (
  <StrokeIcon {...p}>
    <path d="m2 7 4-5h12l4 5" />
    <path d="M4 7v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7" />
    <path d="M2 7h20" />
    <path d="M9 22V12h6v10" />
  </StrokeIcon>
);
const Sparkles = (p) => (
  <StrokeIcon {...p}>
    <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3z" />
  </StrokeIcon>
);

// -------- Contact / UI --------
const Mail = (p) => (
  <StrokeIcon {...p}>
    <rect x="2" y="4" width="20" height="16" rx="2" />
    <path d="m22 7-10 6L2 7" />
  </StrokeIcon>
);
const Phone = (p) => (
  <StrokeIcon {...p}>
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
  </StrokeIcon>
);
const MapPin = (p) => (
  <StrokeIcon {...p}>
    <path d="M20 10c0 7-8 12-8 12s-8-5-8-12a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10" r="3" />
  </StrokeIcon>
);
const Calendar = (p) => (
  <StrokeIcon {...p}>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </StrokeIcon>
);
const Clock = (p) => (
  <StrokeIcon {...p}>
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </StrokeIcon>
);
const User = (p) => (
  <StrokeIcon {...p}>
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </StrokeIcon>
);
const Users = (p) => (
  <StrokeIcon {...p}>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </StrokeIcon>
);

// -------- Feedback / AI / send --------
const MessageSquare = (p) => (
  <StrokeIcon {...p}>
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </StrokeIcon>
);
const MessageCircle = (p) => (
  <StrokeIcon {...p}>
    <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
  </StrokeIcon>
);
const Bot = (p) => (
  <StrokeIcon {...p}>
    <path d="M12 8V4H8" />
    <rect x="4" y="8" width="16" height="12" rx="2" />
    <path d="M2 14h2" />
    <path d="M20 14h2" />
    <path d="M15 13v2" />
    <path d="M9 13v2" />
  </StrokeIcon>
);
const Send = (p) => (
  <StrokeIcon {...p}>
    <path d="m22 2-7 20-4-9-9-4Z" />
    <path d="M22 2 11 13" />
  </StrokeIcon>
);
const Sparkle = (p) => (
  <StrokeIcon {...p}>
    <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3z" />
  </StrokeIcon>
);

// -------- Files / docs / status --------
const FileText = (p) => (
  <StrokeIcon {...p}>
    <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="16" y1="13" x2="8" y2="13" />
    <line x1="16" y1="17" x2="8" y2="17" />
  </StrokeIcon>
);
const BookOpen = (p) => (
  <StrokeIcon {...p}>
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
  </StrokeIcon>
);
const Award = (p) => (
  <StrokeIcon {...p}>
    <circle cx="12" cy="8" r="6" />
    <path d="m9 13-1 9 4-3 4 3-1-9" />
  </StrokeIcon>
);
const Download = (p) => (
  <StrokeIcon {...p}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </StrokeIcon>
);
const Upload = (p) => (
  <StrokeIcon {...p}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </StrokeIcon>
);
const AlertCircle = (p) => (
  <StrokeIcon {...p}>
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </StrokeIcon>
);
const CheckCircle2 = (p) => (
  <StrokeIcon {...p}>
    <path d="M21.8 10A10 10 0 1 1 17 3.3" />
    <polyline points="9 11 12 14 22 4" />
  </StrokeIcon>
);
const Info = (p) => (
  <StrokeIcon {...p}>
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="16" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12.01" y2="8" />
  </StrokeIcon>
);
const Check = (p) => (
  <StrokeIcon {...p}>
    <polyline points="20 6 9 17 4 12" />
  </StrokeIcon>
);
const QrCode = (p) => (
  <StrokeIcon {...p}>
    <rect x="3" y="3" width="5" height="5" rx="1" />
    <rect x="16" y="3" width="5" height="5" rx="1" />
    <rect x="3" y="16" width="5" height="5" rx="1" />
    <path d="M21 16h-3a2 2 0 0 0-2 2v3" />
    <path d="M21 21v.01" />
    <path d="M12 7v3a2 2 0 0 1-2 2H7" />
    <path d="M3 12h.01" />
    <path d="M12 3h.01" />
    <path d="M12 16v.01" />
    <path d="M16 12h1" />
    <path d="M21 12v.01" />
    <path d="M12 21v-1" />
  </StrokeIcon>
);

// -------- Social (brand-color paths, filled) --------
const Twitter = (p) => (
  <FillIcon {...p}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </FillIcon>
);
const Facebook = (p) => (
  <FillIcon {...p}>
    <path d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z" />
  </FillIcon>
);
const Linkedin = (p) => (
  <FillIcon {...p}>
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.063 2.063 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0z" />
  </FillIcon>
);
const Youtube = (p) => (
  <FillIcon {...p}>
    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
  </FillIcon>
);
const Instagram = (p) => (
  <StrokeIcon {...p}>
    <rect x="2" y="2" width="20" height="20" rx="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </StrokeIcon>
);

const Star = (p) => (
  <FillIcon {...p}>
    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
  </FillIcon>
);
const Quote = (p) => (
  <FillIcon {...p}>
    <path d="M7.5 8C5.6 8 4 9.6 4 11.5S5.6 15 7.5 15c.3 0 .5 0 .8-.1-.4 1.3-1.5 2.4-2.8 2.9l.8 1.7c2.6-1 4.4-3.5 4.4-6.4V11.5C10.7 9.6 9.1 8 7.5 8zm9 0C14.6 8 13 9.6 13 11.5S14.6 15 16.5 15c.3 0 .5 0 .8-.1-.4 1.3-1.5 2.4-2.8 2.9l.8 1.7c2.6-1 4.4-3.5 4.4-6.4V11.5C19.7 9.6 18.1 8 16.5 8z" />
  </FillIcon>
);

const ICONS = {
  chevronDown: ChevronDown,
  chevronRight: ChevronRight,
  chevronLeft: ChevronLeft,
  arrowRight: ArrowRight,
  arrowUpRight: ArrowUpRight,
  external: ExternalLink,
  menu: Menu,
  close: XClose,
  search: Search,
  globe: Globe,
  "cluster-agri": Sprout,
  "cluster-industry": Factory,
  "cluster-service": Briefcase,
  "cluster-trade": Store,
  "cluster-specialized": Sparkles,
  twitter: Twitter,
  facebook: Facebook,
  linkedin: Linkedin,
  youtube: Youtube,
  instagram: Instagram,
  mail: Mail,
  phone: Phone,
  mapPin: MapPin,
  calendar: Calendar,
  clock: Clock,
  user: User,
  users: Users,
  feedback: MessageSquare,
  chat: MessageCircle,
  ai: Bot,
  sparkle: Sparkle,
  send: Send,
  file: FileText,
  book: BookOpen,
  award: Award,
  download: Download,
  upload: Upload,
  alert: AlertCircle,
  check: Check,
  info: Info,
  qr: QrCode,
  star: Star,
  quote: Quote,
};

export default function Icon({
  name,
  size = 20,
  color = "currentColor",
  strokeWidth = 2,
  className,
  ...rest
}) {
  const Cmp = ICONS[name];
  if (typeof Cmp !== "function") return null;
  return (
    <Cmp
      size={size}
      color={color}
      strokeWidth={strokeWidth}
      className={className}
      {...rest}
    />
  );
}
