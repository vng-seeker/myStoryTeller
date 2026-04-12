import { type ButtonHTMLAttributes, forwardRef } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

const VARIANTS = {
  primary:
    "bg-primary text-white shadow-md shadow-primary/25 hover:bg-primary-dark active:scale-[0.97]",
  secondary:
    "bg-secondary text-white shadow-md shadow-secondary/25 hover:bg-secondary/90 active:scale-[0.97]",
  ghost:
    "bg-transparent text-primary-dark hover:bg-primary/5 active:scale-[0.97]",
  danger:
    "bg-red-500 text-white shadow-md shadow-red-500/25 hover:bg-red-600 active:scale-[0.97]",
};

const SIZES = {
  sm: "px-3 py-1.5 text-sm rounded-lg",
  md: "px-5 py-2.5 text-sm rounded-xl",
  lg: "px-8 py-3.5 text-base rounded-2xl",
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "md", className = "", children, disabled, ...props }, ref) => (
    <button
      ref={ref}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  ),
);

Button.displayName = "Button";
export default Button;
