import { useEffect, useMemo, useState, type FormEvent } from 'react';
import App from './App';
import { LogoMark } from './brand';
import { ApiError, getToken, login, me, register, setToken } from './data/api';
import { store } from './data/store';
import { makeT } from './i18n';

type Phase = 'loading' | 'out' | 'in';

/** Sign-in and registration for citizens. Once signed in, the citizen app runs against the API. */
export default function Gate() {
  const [phase, setPhase] = useState<Phase>(getToken() ? 'loading' : 'out');
  const [ur, setUr] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ name: '', email: '', username: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const t = useMemo(() => makeT(ur), [ur]);

  useEffect(() => {
    if (!getToken()) return;
    let live = true;
    me()
      .then(async (u) => {
        await store.startSession(u);
        if (live) setPhase('in');
      })
      .catch((e: unknown) => {
        const expired = e instanceof ApiError && e.status === 401;
        if (expired) setToken('');
        if (live) {
          setPhase('out');
          if (!expired) setErr(makeT(false)('serverDown'));
        }
      });
    return () => {
      live = false;
    };
  }, []);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const r = mode === 'login' ? await login(form.username.trim(), form.password) : await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      if (r.user.role !== 'client') {
        setErr(t('staffAccount'));
        return;
      }
      setToken(r.token);
      await store.startSession(r.user);
      setPhase('in');
    } catch (e2: unknown) {
      setErr(e2 instanceof ApiError && e2.status ? e2.message : t('serverDown'));
    } finally {
      setBusy(false);
    }
  };

  const signOut = () => {
    setToken('');
    store.endSession();
    setForm({ name: '', email: '', username: '', password: '' });
    setMode('login');
    setPhase('out');
  };

  if (phase === 'in') return <App store={store} onSignOut={signOut} />;

  return (
    <div className="stage">
      <div className="device">
        <div className="app auth-app" dir={ur ? 'rtl' : 'ltr'} lang={ur ? 'ur' : 'en'} data-ur={ur || undefined}>
          <div className="auth-hero">
            <div className="between">
              <LogoMark size={40} />
              <button className="lang" onClick={() => setUr(!ur)}>
                {ur ? 'English' : 'اردو'}
              </button>
            </div>
            <b>
              Shehri <span className="brand-accent">Awaz</span>
            </b>
            <p>{phase === 'loading' ? t('working') : t('authSub')}</p>
          </div>
          {phase === 'out' && (
            <form className="auth-card" onSubmit={submit}>
              <b className="big">{mode === 'login' ? t('signIn') : t('createAccount')}</b>
              {err && (
                <div className="auth-err" role="alert">
                  {err}
                </div>
              )}
              {mode === 'register' && (
                <label>
                  {t('fullName')}
                  <input value={form.name} onChange={set('name')} autoComplete="name" required minLength={2} />
                </label>
              )}
              {mode === 'register' ? (
                <label>
                  {t('emailField')}
                  <input type="email" value={form.email} onChange={set('email')} autoComplete="email" required />
                </label>
              ) : (
                <label>
                  {t('emailOrUser')}
                  <input value={form.username} onChange={set('username')} autoComplete="username" autoCapitalize="none" required />
                </label>
              )}
              <label>
                {t('password')}
                <input type="password" value={form.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 8 : 1} placeholder={mode === 'register' ? t('passwordHint') : ''} />
              </label>
              <button className="btn-dark full" type="submit" disabled={busy}>
                {busy ? t('working') : mode === 'login' ? t('signIn') : t('createAccount')}
              </button>
              <div className="auth-links">
                <button type="button" className="link" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErr(''); }}>
                  {mode === 'login' ? t('noAccount') : t('haveAccount')}
                </button>
                {mode === 'login' && (
                  <button type="button" className="link" onClick={() => { setForm((f) => ({ ...f, username: 'client', password: 'Client@123' })); setErr(''); }}>
                    {t('demoAccount')}
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
