"use client";

import { useEffect, useRef, useState } from "react";

export interface ProfileDropdownStat {
  icon: "shift" | "clock" | "shield" | "store";
  title: string;
  subtitle: string;
  accent?: "brand" | "ok" | "warn";
}

export interface ProfileDropdownProps {
  name: string;
  roleLabel: string;
  email: string;
  location?: string;
  picture?: string;
  stats?: ProfileDropdownStat[];
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  onLogout: () => void;
}

function StatBadgeIcon({ kind }: { kind: ProfileDropdownStat["icon"] }) {
  if (kind === "shift") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path
          d="M4 7h16v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7zm3-3h10l1 3H6l1-3z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === "clock") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <circle
          cx="12"
          cy="12"
          r="9"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M12 7v5l3 2"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === "shield") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path
          d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        d="M3 10l2-6h14l2 6M5 10v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function AvatarImage({
  name,
  picture,
  size,
}: {
  name: string;
  picture?: string;
  size: number;
}) {
  const initial = (name.trim().charAt(0) || "K").toUpperCase();
  if (picture) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={picture}
        alt={name}
        width={size}
        height={size}
        className="kk-pdd-img"
      />
    );
  }
  return <span className="kk-pdd-init">{initial}</span>;
}

export function ProfileDropdown({
  name,
  roleLabel,
  email,
  location = "Kopi Kami · Cabang Utama",
  picture,
  stats = [],
  secondaryActionLabel = "Ganti Tema",
  onSecondaryAction,
  onLogout,
}: ProfileDropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="kk-pdd" ref={rootRef}>
      <button
        type="button"
        className={`kk-pdd-trigger${open ? " open" : ""}`}
        aria-label={`Profil ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <AvatarImage name={name} picture={picture} size={40} />
      </button>

      {open && (
        <div className="kk-pdd-menu" role="menu" aria-label="Menu profil">
          <div className="kk-pdd-head">
            <div className="kk-pdd-avatar-lg">
              <AvatarImage name={name} picture={picture} size={68} />
            </div>
            <div className="kk-pdd-meta">
              <strong className="kk-pdd-name">{name}</strong>
              <span className="kk-pdd-role">{roleLabel}</span>
              <span className="kk-pdd-line">
                <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                  <rect
                    x="3"
                    y="5"
                    width="18"
                    height="14"
                    rx="2"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                  <path
                    d="M3 7l9 6 9-6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                </svg>
                <span>{email}</span>
              </span>
              <span className="kk-pdd-line">
                <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                  <path
                    d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                  <circle cx="12" cy="10" r="2.2" fill="currentColor" />
                </svg>
                <span>{location}</span>
              </span>
            </div>
          </div>

          {stats.length > 0 && (
            <div className="kk-pdd-stats">
              {stats.map((s) => (
                <div key={s.title} className="kk-pdd-stat">
                  <span className={`kk-pdd-stat-ic ${s.accent ?? "brand"}`}>
                    <StatBadgeIcon kind={s.icon} />
                  </span>
                  <div className="kk-pdd-stat-tx">
                    <b>{s.title}</b>
                    <small>{s.subtitle}</small>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="kk-pdd-foot">
            {onSecondaryAction && (
              <button
                type="button"
                role="menuitem"
                className="kk-pdd-act"
                onClick={() => {
                  onSecondaryAction();
                  setOpen(false);
                }}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                  <circle
                    cx="12"
                    cy="12"
                    r="8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                  <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
                </svg>
                <span>{secondaryActionLabel}</span>
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              className="kk-pdd-act danger"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
            >
              <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                <path
                  d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Keluar</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
