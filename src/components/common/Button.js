import Link from "next/link";

const VARIANT_CLASSES = {
  primary:
    "bg-[#16834A] text-white hover:bg-[#116638] focus-visible:ring-[#16834A] shadow-sm",
  secondary:
    "bg-[#E7F5EC] text-[#116638] hover:bg-[#d5edde] focus-visible:ring-[#16834A]",
  outline:
    "border border-[#E5ECE7] bg-white text-[#1C2922] hover:bg-[#F7FAF8] hover:border-[#cfdcd4] focus-visible:ring-[#16834A]",
  ghost:
    "bg-transparent text-[#1C2922] hover:bg-[#E7F5EC]/60 focus-visible:ring-[#16834A]",
};

const SIZE_CLASSES = {
  sm: "px-3 py-1.5 text-xs rounded-lg gap-1.5",
  md: "px-4 py-2.5 text-sm rounded-xl gap-2",
  lg: "px-6 py-3 text-base rounded-xl gap-2.5",
};

/**
 * Reusable button component supporting links and native buttons.
 */
export default function Button({
  children,
  variant = "primary",
  size = "md",
  href,
  className = "",
  type = "button",
  ...props
}) {
  const baseClasses =
    "inline-flex items-center justify-center font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer";

  const combined = `${baseClasses} ${VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary} ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`;

  if (href) {
    return (
      <Link href={href} className={combined} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={combined} {...props}>
      {children}
    </button>
  );
}
