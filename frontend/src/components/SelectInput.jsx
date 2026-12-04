import { forwardRef, useId } from 'react';

const SelectInput = forwardRef(function SelectInput({ label, error, options = [], placeholder = 'Select...', className = '', required, ...props }, ref) {
  const id = useId();
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="label">{label}{required && <span className="text-red-500"> *</span>}</label>}
      <select id={id} ref={ref} className={`input ${error ? 'input-error' : ''}`} aria-invalid={Boolean(error)} {...props}>
        {placeholder !== null && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
});

export default SelectInput;
