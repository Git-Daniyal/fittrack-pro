import React, { useState } from 'react';
import { Eye, EyeOff, Loader2, ShieldCheck, KeyRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../../components/ui/Modal';
import { useAuth } from '../../stores/AuthContext';
import { useToast } from '../../components/ui/Toast';

interface AuthModalsProps {
  mode: 'login' | 'register' | null;
  onClose: () => void;
  onSwitchMode: (next: 'login' | 'register') => void;
}

export const AuthModals: React.FC<AuthModalsProps> = ({ mode, onClose, onSwitchMode }) => {
  const { login, register } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDemos, setShowDemos] = useState(true);

  const resetAndClose = () => {
    setError(null);
    onClose();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim() || !password) {
      setError('Please enter your username/email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const loggedIn = await login(identifier.trim(), password);
      pushToast(`Welcome back, ${loggedIn.name}!`);
      resetAndClose();
      navigate(loggedIn.role === 'admin' ? '/admin' : '/app');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !username.trim() || !email.trim() || !password) {
      setError('Please complete all required fields.');
      return;
    }
    if (!consent) {
      setError('Please accept the privacy notice and fitness estimate disclaimer.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await register({
        name: name.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        password,
        consentAccepted: true,
      });
      pushToast(`Account created! Welcome to FitTrack Pro, ${created.name}.`);
      resetAndClose();
      navigate('/app');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (id: string, pass: string) => {
    setIdentifier(id);
    setPassword(pass);
    setError(null);
  };

  return (
    <>
      <Modal
        open={mode === 'login'}
        onClose={resetAndClose}
        title="Sign in to FitTrack Pro"
        subtitle="Access your offline-capable dashboard or Admin console"
      >
        <form onSubmit={handleLogin} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-xs text-red-200">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="login-id" className="block text-xs font-medium text-[#9BB3A4] mb-1.5">
              Username or Email
            </label>
            <input
              id="login-id"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g. admin or ali@fittrack.pro"
              className="ft-input"
              required
            />
          </div>

          <div>
            <label htmlFor="login-pw" className="block text-xs font-medium text-[#9BB3A4] mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id="login-pw"
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="ft-input pr-12"
                required
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-[#9BB3A4] hover:text-white"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={submitting} className="ft-btn-primary w-full">
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Sign In
          </button>

          {/* Demo Accounts Quick-Fill */}
          <div className="rounded-xl bg-[#0D1712] border border-[#233B2E] p-3">
            <button
              type="button"
              onClick={() => setShowDemos((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-semibold text-[#34D399]"
            >
              <span className="flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" /> Seeded Demo Accounts (Tap to Fill)
              </span>
              <span>{showDemos ? 'Hide' : 'Show'}</span>
            </button>
            {showDemos && (
              <div className="mt-2.5 grid grid-cols-1 min-[380px]:grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => fillDemo('admin', 'admin123')}
                  className="text-left p-2 rounded-lg bg-[#1A2C22] hover:bg-[#233B2E] border border-[#2E9D63]/40 transition"
                >
                  <div className="font-bold text-[#34D399]">Admin</div>
                  <div className="text-[11px] text-[#9BB3A4]">admin / admin123</div>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('ali', 'user123')}
                  className="text-left p-2 rounded-lg bg-[#14231B] hover:bg-[#1A2C22] border border-[#233B2E] transition"
                >
                  <div className="font-semibold text-[#F4F7F5]">Ali (User 1)</div>
                  <div className="text-[11px] text-[#9BB3A4]">ali / user123</div>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('sara', 'user123')}
                  className="text-left p-2 rounded-lg bg-[#14231B] hover:bg-[#1A2C22] border border-[#233B2E] transition"
                >
                  <div className="font-semibold text-[#F4F7F5]">Sara (User 2)</div>
                  <div className="text-[11px] text-[#9BB3A4]">sara / user123</div>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('hamza', 'user123')}
                  className="text-left p-2 rounded-lg bg-[#14231B] hover:bg-[#1A2C22] border border-[#233B2E] transition"
                >
                  <div className="font-semibold text-[#F4F7F5]">Hamza (User 3)</div>
                  <div className="text-[11px] text-[#9BB3A4]">hamza / user123</div>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('ayesha', 'user123')}
                  className="text-left p-2 rounded-lg bg-[#14231B] hover:bg-[#1A2C22] border border-[#233B2E] transition"
                >
                  <div className="font-semibold text-[#F4F7F5]">Ayesha (User 4)</div>
                  <div className="text-[11px] text-[#9BB3A4]">ayesha / user123</div>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('usman', 'user123')}
                  className="text-left p-2 rounded-lg bg-[#14231B] hover:bg-[#1A2C22] border border-[#233B2E] transition"
                >
                  <div className="font-semibold text-[#F4F7F5]">Usman (User 5)</div>
                  <div className="text-[11px] text-[#9BB3A4]">usman / user123</div>
                </button>
              </div>
            )}
          </div>

          <p className="text-center text-xs text-[#9BB3A4]">
            New to FitTrack Pro?{' '}
            <button
              type="button"
              onClick={() => {
                setError(null);
                onSwitchMode('register');
              }}
              className="text-[#34D399] font-semibold hover:underline"
            >
              Create free account
            </button>
          </p>
        </form>
      </Modal>

      <Modal
        open={mode === 'register'}
        onClose={resetAndClose}
        title="Create Your FitTrack Pro Account"
        subtitle="Personal fitness, nutrition & offline sync workspace"
      >
        <form onSubmit={handleRegister} className="space-y-3.5">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-xs text-red-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="reg-name" className="block text-xs font-medium text-[#9BB3A4] mb-1">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Daniyal Ahmed"
                className="ft-input"
                required
              />
            </div>
            <div>
              <label htmlFor="reg-user" className="block text-xs font-medium text-[#9BB3A4] mb-1">
                Username
              </label>
              <input
                id="reg-user"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="lowercase_only"
                className="ft-input"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-medium text-[#9BB3A4] mb-1">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="ft-input"
              required
            />
          </div>

          <div>
            <label htmlFor="reg-pw" className="block text-xs font-medium text-[#9BB3A4] mb-1">
              Password (8+ chars with letters & numbers)
            </label>
            <div className="relative">
              <input
                id="reg-pw"
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create strong password"
                className="ft-input pr-12"
                required
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-[#9BB3A4] hover:text-white"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#0D1712] border border-[#233B2E] cursor-pointer text-xs text-[#9BB3A4]">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#2E9D63]"
            />
            <span>
              I agree to the Privacy Notice and understand that BMI, body-fat, and calorie burn are
              fitness estimates—not medical diagnoses.
            </span>
          </label>

          <button type="submit" disabled={submitting} className="ft-btn-primary w-full">
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <ShieldCheck className="w-4 h-4" />
            Create Account
          </button>

          <p className="text-center text-xs text-[#9BB3A4]">
            Already registered?{' '}
            <button
              type="button"
              onClick={() => {
                setError(null);
                onSwitchMode('login');
              }}
              className="text-[#34D399] font-semibold hover:underline"
            >
              Sign in here
            </button>
          </p>
        </form>
      </Modal>
    </>
  );
};
