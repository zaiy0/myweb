import { STORE_INFO } from "@/lib/constants";

export function Footer() {
  return (
    <footer className="mx-auto max-w-5xl px-4 pb-24 pt-6 text-center text-sm text-coffee-700 sm:pb-8">
      © {new Date().getFullYear()} {STORE_INFO.name}
    </footer>
  );
}
