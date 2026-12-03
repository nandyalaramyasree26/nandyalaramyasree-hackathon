import { useEffect, useState, type FormEvent } from 'react';
import { X, ShieldCheck, Sprout, ShoppingBag } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api';
import type { User } from '../types';

interface AuthModalProps {
  open: boolean;
  initialRole?: 'farmer' | 'buyer' | 'admin';
  onClose: () => void;
  onSuccess: (user: User) => void;
}

export function AuthModal({ open, initialRole = 'buyer', onClose, onSuccess }: AuthModalProps) {
  const [roleTab, setRoleTab] = useState<'buyer' | 'farmer' | 'admin'>(initialRole);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [adminStatus, setAdminStatus] = useState<{ configuredViaEnv: boolean; claimed: boolean } | null>(null);
  const [adminPasscode, setAdminPasscode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [location, setLocation] = useState('Hyderabad, Telangana');
  const [farmName, setFarmName] = useState('');
  const [farmSize, setFarmSize] = useState('');
  const [farmBio, setFarmBio] = useState('');

  useEffect(() => {
    setRoleTab(initialRole);
  }, [initialRole]);

  useEffect(() => {
    if (open && roleTab === 'admin') {
      apiFetch<{ configuredViaEnv: boolean; claimed: boolean }>('/api/auth/admin-status')
        .then(setAdminStatus)
        .catch(() => setAdminStatus(null));
    }
  }, [open, roleTab]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (roleTab === 'admin') {
        const needsClaim = adminStatus && !adminStatus.configuredViaEnv && !adminStatus.claimed;
        const endpoint = needsClaim ? '/api/auth/admin-claim' : '/api/auth/admin-login';
        const res = await apiFetch<{ token: string; user: User }>(endpoint, {
          method: 'POST',
          body: JSON.stringify({ passcode: adminPasscode }),
        });
        setAuthToken(res.token);
        onSuccess(res.user);
        onClose();
        return;
      }

      if (mode === 'login') {
        const res = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password, role: roleTab }),
        });
        setAuthToken(res.token);
        onSuccess(res.user);
        onClose();
      } else {
        const res = await apiFetch<{ token: string; user: User }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            role: roleTab,
            name,
            email,
            phone,
            password,
            location,
            farm_name: farmName,
            farm_size: farmSize,
            farm_bio: farmBio,
          }),
        });
        setAuthToken(res.token);
        onSuccess(res.user);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demoRole: 'farmer' | 'buyer') => {
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/demo', {
        method: 'POST',
        body: JSON.stringify({ role: demoRole }),
      });
      setAuthToken(res.token);
      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open sample account.');
    } finally {
      setLoading(false);
    }
  };

  const needsAdminClaim = adminStatus && !adminStatus.configuredViaEnv && !adminStatus.claimed;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-xl border border-[#253D30] bg-[#111E17] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#253D30] pb-4">
          <h2 className="font-display text-lg font-semibold text-[#E8F3EC]">
            {roleTab === 'admin' ? 'Admin Console Access' : mode === 'login' ? 'Sign In to KisanDirect' : 'Create Account'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#9BB5A5] hover:bg-[#17281F]"
            aria-label="Close sign in"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-1 rounded-lg bg-[#17281F] p-1">
          <button
            type="button"
            onClick={() => {
              setRoleTab('buyer');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition-colors ${
              roleTab === 'buyer' ? 'bg-[#237853] text-white shadow-xs' : 'text-[#9BB5A5] hover:text-[#E8F3EC]'
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Buyer</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRoleTab('farmer');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition-colors ${
              roleTab === 'farmer' ? 'bg-[#237853] text-white shadow-xs' : 'text-[#9BB5A5] hover:text-[#E8F3EC]'
            }`}
          >
            <Sprout className="h-3.5 w-3.5" />
            <span>Farmer</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRoleTab('admin');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition-colors ${
              roleTab === 'admin' ? 'bg-[#237853] text-white shadow-xs' : 'text-[#9BB5A5] hover:text-[#E8F3EC]'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Admin</span>
          </button>
        </div>

        {roleTab !== 'admin' && (
          <div className="mt-4 flex items-center justify-between border-b border-[#253D30] pb-3 text-xs">
            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`pb-1 font-medium ${mode === 'login' ? 'border-b-2 border-[#52C78E] text-[#52C78E]' : 'text-[#9BB5A5]'}`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`pb-1 font-medium ${mode === 'register' ? 'border-b-2 border-[#52C78E] text-[#52C78E]' : 'text-[#9BB5A5]'}`}
              >
                Register New {roleTab === 'farmer' ? 'Farmer' : 'Buyer'}
              </button>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleDemoLogin(roleTab)}
              className="font-medium text-[#52C78E] underline-offset-2 hover:underline"
            >
              Try Sample {roleTab === 'farmer' ? 'Farmer' : 'Buyer'}
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {roleTab === 'admin' ? (
            <div className="space-y-3">
              <p className="rounded-lg border border-[#253D30] bg-[#17281F] p-3 text-xs leading-relaxed text-[#9BB5A5]">
                {needsAdminClaim
                  ? 'First-run admin setup: choose a passcode (min 6 characters) to lock and claim the Marketplace Admin Console.'
                  : 'Enter your server-configured Admin Passcode to manage verifications, market prices, and platform orders.'}
              </p>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">
                  {needsAdminClaim ? 'Create Admin Passcode' : 'Admin Passcode'}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={adminPasscode}
                  onChange={(e) => setAdminPasscode(e.target.value)}
                  placeholder="Enter at least 6 characters"
                  className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <>
              {mode === 'register' && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Full Name</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={roleTab === 'farmer' ? 'e.g. Venkat Rao' : 'e.g. Priya Reddy'}
                      className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Phone</label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98480 00000"
                        className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Village / City</label>
                      <input
                        type="text"
                        required
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] focus:border-[#52C78E] focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
                />
              </div>

              {mode === 'register' && roleTab === 'farmer' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Farm Name</label>
                      <input
                        type="text"
                        value={farmName}
                        onChange={(e) => setFarmName(e.target.value)}
                        placeholder="e.g. Green Valley Farm"
                        className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Farm Area</label>
                      <input
                        type="text"
                        value={farmSize}
                        onChange={(e) => setFarmSize(e.target.value)}
                        placeholder="e.g. 3.5 Acres"
                        className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#9BB5A5]">Cultivation Notes</label>
                    <input
                      type="text"
                      value={farmBio}
                      onChange={(e) => setFarmBio(e.target.value)}
                      placeholder="Natural compost, seasonal crops..."
                      className="w-full rounded-lg border border-[#253D30] bg-[#17281F] px-3 py-2 text-sm text-[#E8F3EC] placeholder:text-[#6E8B7A] focus:border-[#52C78E] focus:outline-none"
                    />
                  </div>
                </>
              )}
            </>
          )}

          {error && (
            <p className="rounded-lg border border-red-800/60 bg-red-950/60 px-3 py-2 text-xs text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#237853] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1C6143] disabled:opacity-50"
          >
            {loading
              ? 'Please wait...'
              : roleTab === 'admin'
              ? needsAdminClaim
                ? 'Claim & Enter Admin Console'
                : 'Sign In to Admin'
              : mode === 'login'
              ? `Sign In as ${roleTab === 'farmer' ? 'Farmer' : 'Buyer'}`
              : `Create ${roleTab === 'farmer' ? 'Farmer' : 'Buyer'} Account`}
          </button>
        </form>
      </div>
    </div>
  );
}
