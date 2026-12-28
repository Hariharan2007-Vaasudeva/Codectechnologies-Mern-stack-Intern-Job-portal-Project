import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { apiRequest, setAuthToken } from '../lib/api.js';
import { BrandMark } from './BrandLogo.jsx';
import { PasswordField } from './PasswordField.jsx';
import { LOCATION_GROUPS } from '../lib/locations.js';

const EMPTY_LOGIN = { email: '', password: '' };
const EMPTY_CANDIDATE = { name: '', location: '', email: '', password: '' };
const EMPTY_EMPLOYER = { name: '', companyName: '', location: '', email: '', password: '' };
const FIELD_CLASS =
  'w-full h-10 px-3 text-sm text-[#111C18] border border-[#DCE1DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0E5A46]';

function LocationSelect({ id, name, value, onChange }) {
  return (
    <select
      id={id}
      name={name}
      required
      value={value}
      onChange={onChange}
      className={`${FIELD_CLASS} bg-white`}
    >
      <option value="">Select your location</option>
      {LOCATION_GROUPS.map((group) => (
        <optgroup key={group.label} label={group.label}>
          {group.options.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

export function AuthModal({ open, onClose, onAuthenticated, defaultRole = 'candidate' }) {
  const [mode, setMode] = useState('login');
  const [role, setRole] = useState(defaultRole);
  const [loginForm, setLoginForm] = useState(EMPTY_LOGIN);
  const [candidateForm, setCandidateForm] = useState(EMPTY_CANDIDATE);
  const [employerForm, setEmployerForm] = useState(EMPTY_EMPLOYER);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (open) {
      setRole(defaultRole);
      setError(null);
    } else {
      setLoginForm(EMPTY_LOGIN);
      setCandidateForm(EMPTY_CANDIDATE);
      setEmployerForm(EMPTY_EMPLOYER);
      setError(null);
    }
  }, [open, defaultRole]);

  if (!open) return null;

  const activeRegisterForm = role === 'employer' ? employerForm : candidateForm;
  const updateRegisterField = (field, value) => {
    if (role === 'employer') {
      setEmployerForm((prev) => ({ ...prev, [field]: value }));
    } else {
      setCandidateForm((prev) => ({ ...prev, [field]: value }));
    }
  };

  const formKey = mode === 'login' ? 'login' : `register-${role}`;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? {
              email: loginForm.email,
              password: loginForm.password,
            }
          : {
              name: activeRegisterForm.name,
              email: activeRegisterForm.email,
              password: activeRegisterForm.password,
              role,
              companyName: role === 'employer' ? employerForm.companyName : undefined,
              location: activeRegisterForm.location,
            };

      const res = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(res.token);
      setLoginForm(EMPTY_LOGIN);
      setCandidateForm(EMPTY_CANDIDATE);
      setEmployerForm(EMPTY_EMPLOYER);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111C18]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        className={`bg-white border border-[#DCE1DB] rounded-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl transition-[max-width] ${
          mode === 'register' ? 'max-w-lg' : 'max-w-md'
        }`}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#DCE1DB]">
          <div className="flex items-center gap-3">
            <BrandMark size={32} variant="dark" className="shrink-0" />
            <div>
              <h2 id="auth-modal-title" className="font-display text-lg font-bold text-[#111C18] leading-tight">
                {mode === 'login' ? 'Sign in to SGH Tech' : 'Create your account'}
              </h2>
              <p className="text-xs text-[#55635D] mt-0.5">
                Access candidate applications, resume matching, or employer posting tools.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-1 text-[#72817A] hover:text-[#111C18] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-1 p-1 bg-[#E7ECE7] rounded-lg">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-white text-[#111C18] shadow-sm' : 'text-[#55635D] hover:text-[#111C18]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-white text-[#111C18] shadow-sm' : 'text-[#55635D] hover:text-[#111C18]'
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div role="alert" className="mt-4 px-3 py-2.5 text-xs bg-red-50 border border-red-200 text-red-800 rounded-md">
            {error}
          </div>
        )}

        <form key={formKey} onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'login' ? (
            <>
              <div>
                <label htmlFor="auth-login-email" className="block text-xs font-semibold text-[#111C18] mb-1.5">
                  Email Address
                </label>
                <input
                  id="auth-login-email"
                  name="login-email"
                  required
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={loginForm.email}
                  onChange={(e) => setLoginForm((prev) => ({ ...prev, email: e.target.value }))}
                  className={FIELD_CLASS}
                />
              </div>

              <div>
                <label htmlFor="auth-login-password" className="block text-xs font-semibold text-[#111C18] mb-1.5">
                  Password
                </label>
                <PasswordField
                  id="auth-login-password"
                  required
                  value={loginForm.password}
                  onChange={(e) => setLoginForm((prev) => ({ ...prev, password: e.target.value }))}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <span className="block text-xs font-semibold text-[#111C18] mb-1.5">Account Type</span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRole('candidate');
                      setError(null);
                    }}
                    className={`h-10 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                      role === 'candidate'
                        ? 'border-[#0E5A46] bg-emerald-50 text-[#0E5A46]'
                        : 'border-[#DCE1DB] text-[#55635D] hover:bg-[#F4F5F2]'
                    }`}
                  >
                    Candidate
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRole('employer');
                      setError(null);
                    }}
                    className={`h-10 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                      role === 'employer'
                        ? 'border-[#0E5A46] bg-emerald-50 text-[#0E5A46]'
                        : 'border-[#DCE1DB] text-[#55635D] hover:bg-[#F4F5F2]'
                    }`}
                  >
                    Employer
                  </button>
                </div>
              </div>

              {role === 'candidate' ? (
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="auth-candidate-name" className="block text-xs font-semibold text-[#111C18] mb-1.5">
                      Full Name
                    </label>
                    <input
                      id="auth-candidate-name"
                      name="candidate-name"
                      required
                      type="text"
                      placeholder="Alex Patel"
                      value={candidateForm.name}
                      onChange={(e) => updateRegisterField('name', e.target.value)}
                      className={FIELD_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-candidate-location" className="block text-xs font-semibold text-[#111C18] mb-1.5">
                      Location
                    </label>
                    <LocationSelect
                      id="auth-candidate-location"
                      name="candidate-location"
                      value={candidateForm.location}
                      onChange={(e) => updateRegisterField('location', e.target.value)}
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="auth-employer-name" className="block text-xs font-semibold text-[#111C18] mb-1.5">
                        Full Name
                      </label>
                      <input
                        id="auth-employer-name"
                        name="employer-name"
                        required
                        type="text"
                        placeholder="Jordan Rao"
                        value={employerForm.name}
                        onChange={(e) => updateRegisterField('name', e.target.value)}
                        className={FIELD_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="auth-employer-company" className="block text-xs font-semibold text-[#111C18] mb-1.5">
                        Company Name
                      </label>
                      <input
                        id="auth-employer-company"
                        name="employer-company"
                        required
                        type="text"
                        placeholder="SGH Tech Labs"
                        value={employerForm.companyName}
                        onChange={(e) => updateRegisterField('companyName', e.target.value)}
                        className={FIELD_CLASS}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="auth-employer-location" className="block text-xs font-semibold text-[#111C18] mb-1.5">
                      Location
                    </label>
                    <LocationSelect
                      id="auth-employer-location"
                      name="employer-location"
                      value={employerForm.location}
                      onChange={(e) => updateRegisterField('location', e.target.value)}
                    />
                  </div>
                </>
              )}

              <div>
                <label htmlFor={`auth-${role}-email`} className="block text-xs font-semibold text-[#111C18] mb-1.5">
                  Email Address
                </label>
                <input
                  id={`auth-${role}-email`}
                  name={`${role}-email`}
                  required
                  type="email"
                  autoComplete="off"
                  placeholder={role === 'employer' ? 'hiring@company.com' : 'you@example.com'}
                  value={activeRegisterForm.email}
                  onChange={(e) => updateRegisterField('email', e.target.value)}
                  className={FIELD_CLASS}
                />
              </div>

              <div>
                <label htmlFor={`auth-${role}-password`} className="block text-xs font-semibold text-[#111C18] mb-1.5">
                  Password
                </label>
                <PasswordField
                  id={`auth-${role}-password`}
                  required
                  minLength={8}
                  placeholder="Create a strong password"
                  value={activeRegisterForm.password}
                  onChange={(e) => updateRegisterField('password', e.target.value)}
                  autoComplete="new-password"
                />
                <p className="text-[11px] text-[#55635D] mt-1">Minimum 8 characters.</p>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-10 text-sm font-semibold text-[#F4F5F2] bg-[#111C18] rounded-md hover:bg-[#0E5A46] disabled:opacity-60 transition-colors cursor-pointer mt-1"
          >
            {submitting
              ? 'Please wait…'
              : mode === 'login'
              ? 'Sign In'
              : role === 'employer'
              ? 'Create Employer Account'
              : 'Create Candidate Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
