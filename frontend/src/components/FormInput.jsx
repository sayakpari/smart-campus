import { forwardRef, useId } from 'react';

/** Text-like input that works with react-hook-form's register(). */
const FormInput = forwardRef(function FormInput({ label, error, hint, className = '', required, as = 'input', ...props }, ref) {
  const id = useId();
  const Tag = as;
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="label">{label}{required && <span className="text-red-500"> *</span>}</label>}
      <Tag
        id={id}
        ref={ref}
        className={`input ${error ? 'input-error' : ''} ${as === 'textarea' ? 'min-h-[6rem]' : ''}`}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-err` : undefined}
        {...props}
      />
      {error ? <p id={`${id}-err`} className="mt-1 text-xs text-red-600">{error}</p> : hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
});

export default FormInput;
