import type { ProductVisual } from "@/lib/catalogFallback";

export function IconSprite() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <symbol id="cup" viewBox="0 0 64 64">
        <path d="M14 26h32v14a14 14 0 0 1-14 14h-4A14 14 0 0 1 14 40z" fill="currentColor" />
        <path
          d="M46 30h4a6 6 0 0 1 0 12h-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M24 8c-3 4 3 6 0 12M34 8c-3 4 3 6 0 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          opacity=".6"
        />
      </symbol>
      <symbol id="i-all" viewBox="0 0 64 64">
        <g fill="currentColor">
          <rect x="10" y="10" width="19" height="19" rx="5" />
          <rect x="35" y="10" width="19" height="19" rx="5" />
          <rect x="10" y="35" width="19" height="19" rx="5" />
          <rect x="35" y="35" width="19" height="19" rx="5" />
        </g>
      </symbol>
      <symbol id="i-cold" viewBox="0 0 64 64">
        <path d="M16 14h32l-4 40a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4z" fill="currentColor" />
        <path d="M36 4l4 14" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      </symbol>
      <symbol id="i-cake" viewBox="0 0 64 64">
        <path
          d="M6 44q8-26 26-26t26 26q-8-5-13 2-6-9-13-9t-13 9q-5-7-13-2z"
          fill="currentColor"
        />
      </symbol>
      <symbol id="i-bolt" viewBox="0 0 64 64">
        <path d="M36 6L14 36h16l-4 22 24-32H34z" fill="currentColor" />
      </symbol>
      <symbol id="i-set" viewBox="0 0 64 64">
        <path
          d="M10 20h44M10 44h44"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="24" cy="20" r="8" fill="currentColor" />
        <circle cx="42" cy="44" r="8" fill="currentColor" />
      </symbol>
      <symbol id="i-qr" viewBox="0 0 64 64">
        <g fill="currentColor">
          <rect x="8" y="8" width="20" height="20" rx="4" />
          <rect x="36" y="8" width="20" height="20" rx="4" />
          <rect x="8" y="36" width="20" height="20" rx="4" />
          <rect x="38" y="38" width="8" height="8" />
          <rect x="48" y="48" width="8" height="8" />
        </g>
      </symbol>
    </svg>
  );
}

export function HeroArtwork() {
  return (
    <svg viewBox="0 0 400 368" role="img" aria-label="Latte dan croissant di atas piring">
      <path d="M330 40q50-10 60 40-50 10-60-40z" fill="#5f8a6a" />
      <path d="M296 18q40 10 36 52-40-10-36-52z" fill="#7aa384" />
      <circle cx="212" cy="196" r="150" fill="#e6dfd0" />
      <circle cx="212" cy="196" r="126" fill="#f4eee2" />
      <circle cx="170" cy="176" r="78" fill="#fffaf0" />
      <circle cx="170" cy="176" r="64" fill="#8a5330" />
      <circle cx="170" cy="176" r="52" fill="#d9ab7a" />
      <path d="M170 139c-22 14-26 40 0 62 26-22 22-48 0-62z" fill="#fbf0dc" />
      <path d="M170 151v44" stroke="#c28a58" strokeWidth="3" strokeLinecap="round" />
      <rect x="240" y="165" width="36" height="22" rx="11" fill="#fffaf0" />
      <g transform="translate(240 240)">
        <path
          d="M0 44Q10-26 60-30Q110-26 120 44Q104 28 92 42Q80 18 60 40Q40 18 28 42Q16 28 0 44Z"
          fill="#d6924a"
        />
        <path
          d="M38-18l8 46M60-24v50M82-18l-8 46"
          stroke="#a8672a"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
      </g>
    </svg>
  );
}

export function ProductArtwork({
  visual,
  fit = "meet",
}: {
  visual: ProductVisual;
  fit?: "meet" | "slice";
}) {
  const { kind, colorA, colorB, hasLemon } = visual;
  return (
    <svg
      viewBox="0 0 200 250"
      preserveAspectRatio={`xMidYMid ${fit}`}
      aria-hidden="true"
    >
      {kind === "hot" && (
        <>
          <circle cx="100" cy="125" r="78" fill="#efe6d8" />
          <circle cx="100" cy="125" r="56" fill="#fffaf0" />
          <circle cx="100" cy="125" r="46" fill={colorA} />
          <circle cx="100" cy="125" r="33" fill={colorB} />
          <path d="M100 103c-14 9-17 27 0 43 17-16 14-34 0-43z" fill="#fff6e6" />
          <rect x="152" y="117" width="26" height="16" rx="8" fill="#fffaf0" />
        </>
      )}
      {kind === "iced" && (
        <>
          <ellipse cx="100" cy="208" rx="64" ry="9" fill="rgba(0,0,0,.35)" />
          <path
            d="M62 62h76l-8 128a8 8 0 0 1-8 8H78a8 8 0 0 1-8-8z"
            fill="rgba(255,255,255,.16)"
            stroke="rgba(255,255,255,.55)"
            strokeWidth="2"
          />
          <path d="M66 100h68l-6 90a6 6 0 0 1-6 6H78a6 6 0 0 1-6-6z" fill={colorA} />
          <path d="M66 100h68l-2 32H68z" fill={colorB} />
          <rect
            x="78"
            y="74"
            width="22"
            height="22"
            rx="5"
            fill="rgba(255,255,255,.55)"
            transform="rotate(-12 89 85)"
          />
          <rect
            x="104"
            y="84"
            width="20"
            height="20"
            rx="5"
            fill="rgba(255,255,255,.45)"
            transform="rotate(10 114 94)"
          />
          <rect
            x="112"
            y="34"
            width="7"
            height="112"
            rx="3"
            fill="#fff"
            transform="rotate(8 115 90)"
          />
          {hasLemon && (
            <>
              <circle cx="140" cy="64" r="15" fill="#f4d03f" stroke="#e0b82a" strokeWidth="3" />
              <path d="M140 49v30M125 64h30" stroke="#fff2a8" strokeWidth="2" />
            </>
          )}
        </>
      )}
      {kind === "frap" && (
        <>
          <ellipse cx="100" cy="208" rx="64" ry="9" fill="rgba(0,0,0,.35)" />
          <path
            d="M56 96h88l-8 94a8 8 0 0 1-8 8H72a8 8 0 0 1-8-8z"
            fill="rgba(255,255,255,.16)"
            stroke="rgba(255,255,255,.55)"
            strokeWidth="2"
          />
          <path d="M60 112h80l-5 78a6 6 0 0 1-6 6H71a6 6 0 0 1-6-6z" fill={colorA} />
          <path d="M60 112h80l-1 20H61z" fill={colorB} />
          <path d="M54 96c0-36 24-46 46-46s46 10 46 46z" fill="#fff8ec" />
          <path
            d="M66 86q16-12 34-4t34-2"
            fill="none"
            stroke={colorA}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <rect
            x="112"
            y="34"
            width="7"
            height="112"
            rx="3"
            fill="#fff"
            transform="rotate(8 115 90)"
          />
        </>
      )}
      {kind === "cro" && (
        <>
          <ellipse cx="100" cy="198" rx="78" ry="12" fill="rgba(0,0,0,.35)" />
          <path
            d="M24 160Q30 84 100 82Q170 84 176 160Q152 140 136 158Q120 126 100 156Q80 126 64 158Q48 140 24 160Z"
            fill="#d9954a"
          />
          <path
            d="M62 98l10 52M100 88v62M138 98l-10 52"
            stroke="#a8672a"
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}
      {kind === "toast" && (
        <>
          <ellipse cx="100" cy="200" rx="70" ry="10" fill="rgba(0,0,0,.35)" />
          <g transform="rotate(-6 100 150)">
            <rect x="44" y="104" width="112" height="90" rx="22" fill="#d9a35f" />
            <rect x="56" y="116" width="88" height="66" rx="14" fill="#4a2a1a" />
            <path
              d="M70 140q20-10 40 0t30-6"
              stroke="#8a5233"
              strokeWidth="4"
              fill="none"
              strokeLinecap="round"
            />
          </g>
        </>
      )}
    </svg>
  );
}
