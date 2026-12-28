import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Lock, QrCode, ShieldCheck, UserRound, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { Button, Input } from '../../components/ui';
import Logo, { APP_NAME } from '../../components/Logo';

export default function StaffLogin() {
  const { isAuthenticated, ready, login, hasAdminAccess } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  if (ready && isAuthenticated) {
    return <Navigate to={hasAdminAccess ? location.state?.from || '/admin' : '/scanner'} replace />;
  }

  const submit = async (event) => {
    event.preventDefault();
    const found = {};
    if (!username.trim()) found.username = 'Please enter your username.';
    if (!password) found.password = 'Please enter your password.';
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);

    try {
      const user = await login(username.trim().toLowerCase(), password);
      toast.success(`Welcome back${user?.name ? `, ${user.name.split(' ')[0]}` : ''}!`);

      const roles = user?.roleNames || [];
      const permissions = user?.permissionNames || [];
      const adminAccess =
        roles.includes('super_admin') ||
        roles.includes('admin') ||
        permissions.some((permission) => permission !== 'scan' && permission !== 'whatsapp.send');

      navigate(adminAccess ? location.state?.from || '/admin' : '/scanner', { replace: true });
    } catch (error) {
      setErrors(error.fieldErrors || {});
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="pastel-hero relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between lg:p-14">
        <Logo className="relative" size="lg" />

        <div className="relative max-w-lg">
          <p className="eyebrow mb-4">Event control room</p>
          <h1 className="font-display text-5xl font-semibold leading-tight text-ink-900">
            Every guest, every checkpoint,{' '}
            <span className="bg-gradient-to-r from-brand-500 via-pink-400 to-sky-400 bg-clip-text text-transparent">one place.</span>
          </h1>
          <div className="mt-10 space-y-4">
            {[
              { icon: Users, text: 'Live registrations, city-wise insights and payments', tone: 'bg-brand-100 text-brand-600' },
              { icon: QrCode, text: 'Lightning fast QR scanning at every checkpoint', tone: 'bg-sky2-100 text-sky2-500' },
              { icon: ShieldCheck, text: 'Role based access for admins and staff', tone: 'bg-mint-100 text-mint-500' },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-4 font-medium text-ink-600">
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.tone}`}>
                  <item.icon className="h-5 w-5" />
                </span>
                {item.text}
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-sm text-ink-400">
          © {new Date().getFullYear()} {APP_NAME}
        </p>
      </div>

      <div className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md animate-slide-up">
          <div className="mb-10 lg:hidden">
            <Logo size="lg" />
          </div>

          <p className="eyebrow mb-3">Staff and admin</p>
          <h2 className="heading-display text-4xl">Sign in</h2>
          <p className="mt-2 text-ink-400">Use the account given to you by the event admin.</p>

          <form onSubmit={submit} noValidate className="mt-10 space-y-5">
            <Input
              label="Username"
              icon={UserRound}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              value={username}
              onChange={(event) => {
                setUsername(event.target.value.replace(/\s/g, ''));
                setErrors((current) => ({ ...current, username: undefined }));
              }}
              error={errors.username}
            />

            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                icon={Lock}
                autoComplete="current-password"
                inputClassName="pr-12"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setErrors((current) => ({ ...current, password: undefined }));
                }}
                error={errors.password}
              />
              <button
                type="button"
                onClick={() => setShowPassword((shown) => !shown)}
                className="absolute right-3 top-[38px] rounded-lg p-1.5 text-ink-300 hover:text-ink-700"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>

            <Button type="submit" size="lg" variant="accent" className="w-full" loading={busy}>
              Sign in
            </Button>
          </form>

          <Link to="/" className="mt-10 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-400 hover:text-ink-900">
            <ArrowLeft className="h-4 w-4" /> Back to public site
          </Link>
        </div>
      </div>
    </div>
  );
}
