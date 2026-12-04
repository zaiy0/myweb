import { ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const VARIANT_CLASS: Record<Variant, string> = {
  primary: "bg-coffee-600 text-white hover:bg-coffee-700",
  secondary: "bg-latte text-coffee-900 hover:bg-latte/70",
  ghost: "text-coffee-700 hover:bg-coffee-50",
  danger: "bg-red-100 text-red-800 hover:bg-red-200",
};

interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  fullWidth?: boolean;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  fullWidth = false,
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={`rounded-full px-5 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coffee-600 disabled:cursor-not-allowed disabled:opacity-50 ${
        VARIANT_CLASS[variant]
      } ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
