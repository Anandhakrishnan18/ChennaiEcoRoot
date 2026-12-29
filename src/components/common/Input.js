import { useId } from "react";

/**
 * Accessible form input component with optional leading icon and helper text.
 */
export default function Input({
  label,
  id,
  icon: Icon,
  helperText,
  className = "",
  inputClassName = "",
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-sm font-medium text-[#1C2922]"
        >
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#718078]"
          />
        )}
        <input
          id={inputId}
          className={`w-full rounded-xl border border-[#E5ECE7] bg-white py-2.5 pr-4 text-sm text-[#1C2922] placeholder:text-[#718078] transition-colors focus:border-[#16834A] focus:outline-none focus:ring-2 focus:ring-[#16834A]/20 ${
            Icon ? "pl-10" : "pl-4"
          } ${inputClassName}`}
          {...props}
        />
      </div>
      {helperText && (
        <p className="mt-1.5 text-xs text-[#718078]">{helperText}</p>
      )}
    </div>
  );
}
