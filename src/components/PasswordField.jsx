import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export function PasswordField({
  id,
  value,
  onChange,
  required = true,
  minLength,
  placeholder,
  autoComplete,
  className = 'w-full h-10 pl-3 pr-10 text-sm text-[#111C18] border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]',
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        required={required}
        minLength={minLength}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={className}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 px-3 flex items-center text-[#55635D] hover:text-[#111C18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5A46] rounded-r-md cursor-pointer"
      >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}
