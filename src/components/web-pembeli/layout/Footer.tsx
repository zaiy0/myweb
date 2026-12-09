import Link from "next/link";

export function Footer() {
  return (
    <footer className="kk-footer">
      <p className="kk-copy">
        © {new Date().getFullYear()} Kopi Kami ·{" "}
        <Link href="/pos" style={{ color: "inherit" }}>
          POS Staf
        </Link>{" "}
        ·{" "}
        <Link href="/admin" style={{ color: "inherit" }}>
          Admin
        </Link>
      </p>
    </footer>
  );
}
