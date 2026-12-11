import { useEffect, useRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Brand } from './ui.jsx'

const screens = {
  signIn: ['Sign in', 'Sign in', 'Signing in…'],
  create: ['Create an account', 'Create account', 'Creating account…'],
  forgot: ['Reset password', 'Send reset code', 'Sending…'],
  reset: ['Set a new password', 'Save password', 'Saving…'],
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const codePattern = /^[A-Za-z0-9]{4,12}$/
const offline = 'You are offline. Reconnect and try again.'
const resetNotice = 'If this email has an account, check your inbox or spam for a reset code.'

export function AuthScreen({ title, children }) {
  return (
    <main className="auth-page">
      <section className="panel auth-card" aria-labelledby="auth-title">
        <Brand />
        <h1 id="auth-title">{title}</h1>
        {children}
        <p className="auth-note">Private beta · Ages 18+ · Household use only</p>
      </section>
    </main>
  )
}

function PasswordField({ label, autoComplete, value, onChange, busy, onCapsLock }) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="auth-password">
      <label className="field">
        <span>{label}</span>
        <input type={visible ? 'text' : 'password'} autoComplete={autoComplete}
          required disabled={busy} value={value} onChange={event => onChange(event.target.value)}
          onKeyDown={onCapsLock} onKeyUp={onCapsLock} onBlur={() => onCapsLock(null)} />
      </label>
      <button type="button" className="icon-button" disabled={busy}
        aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
        onClick={() => setVisible(value => !value)}>
        {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
      </button>
    </div>
  )
}

async function authData(request) {
  const result = await request
  if (result?.error) throw result.error
  return result?.data
}

function errorCode(error) {
  return String(error?.error?.code ?? error?.code ?? '').toUpperCase()
}

function errorMessage(error, action) {
  const status = Number(error?.error?.status ?? error?.status ?? error?.statusCode)
  const code = errorCode(error)

  if (navigator.onLine === false) return offline
  if (status === 429 || code === 'TOO_MANY_ATTEMPTS') return 'Too many attempts. Wait a moment and try again.'
  if (code === 'INVALID_EMAIL') return 'Enter a valid email address.'
  if (code === 'INVALID_ORIGIN') return 'Open Service Ping at http://localhost:5173 and try again.'
  if (action === 'signIn' && code === 'EMAIL_NOT_VERIFIED') return 'Verify your email before signing in.'
  if (action === 'signIn' && (status === 401 || code === 'INVALID_EMAIL_OR_PASSWORD')) return 'Check your email and password.'
  if (action === 'session') return 'Your browser could not open the session. Reload and sign in again.'
  if (action === 'create' && code === 'EMAIL_PASSWORD_SIGN_UP_DISABLED') return 'Account creation is closed on this beta.'
  if (action === 'create' && (status === 409 || code.startsWith('USER_ALREADY_EXISTS'))) {
    return 'An account already uses this email. Sign in or reset your password.'
  }
  if (code === 'PASSWORD_TOO_SHORT' || code === 'PASSWORD_TOO_LONG') return 'Use a password with 8–128 characters.'
  if (action === 'reset' && (code === 'INVALID_OTP' || code === 'OTP_EXPIRED')) return 'That code is invalid or expired. Check it or request a new code.'
  if (action === 'create') return 'Could not confirm account creation. Try signing in with these details before creating it again.'
  return 'Could not complete the request. Try again in a moment.'
}

export function AuthPage({ client, expired }) {
  const [screen, setScreen] = useState('signIn')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [clock, setClock] = useState(Date.now)
  const requestLock = useRef(false)
  const resetDeadlines = useRef(new Map())

  const address = email.trim().toLowerCase()
  const isCreate = screen === 'create'
  const isReset = screen === 'reset'
  const isSignIn = screen === 'signIn'
  const settingPassword = isCreate || isReset
  const seconds = Math.max(0, Math.ceil(((resetDeadlines.current.get(address) ?? 0) - clock) / 1000))
  const [title, button, pending] = screens[screen]

  useEffect(() => {
    if (!seconds || !isReset) return
    const timer = setTimeout(() => setClock(Date.now()), 1000)
    return () => clearTimeout(timer)
  }, [clock, isReset, seconds])

  function changeScreen(next, message) {
    setScreen(next)
    setName('')
    setPassword('')
    setConfirmation('')
    setCode('')
    setCapsLock(false)
    setFeedback(message ? { text: message } : null)
  }

  function showError(text) {
    setFeedback({ text, isError: true })
  }

  function updateCapsLock(event) {
    setCapsLock(Boolean(event?.getModifierState?.('CapsLock')))
  }

  async function requestResetCode() {
    if ((resetDeadlines.current.get(address) ?? 0) > Date.now()) {
      setClock(Date.now())
      setScreen('reset')
      setFeedback({ text: 'Use the reset code you already requested.' })
      return
    }
    try {
      await authData(client.emailOtp.requestPasswordReset({ email: address }))
    } catch (error) {
      if (errorCode(error) !== 'USER_NOT_FOUND') throw error
    }
    const now = Date.now()
    resetDeadlines.current.set(address, now + 45000)
    setClock(now)
    setCode('')
    setScreen('reset')
    setFeedback({ text: resetNotice })
  }

  async function submit(event, resend = false) {
    event.preventDefault()
    if (requestLock.current) return
    if (!emailPattern.test(address) || address.length > 254) return showError('Enter a valid email address.')
    if (navigator.onLine === false) return showError(offline)

    const fullName = name.trim()
    if (isCreate && (!fullName || fullName.length > 80)) return showError('Enter your name in 80 characters or fewer.')
    if (!resend && (isSignIn || settingPassword) && !password.trim()) return showError('Enter your password.')
    if (!resend && settingPassword && (password.length < 8 || password.length > 128)) {
      return showError('Use a password with 8–128 characters.')
    }
    if (!resend && settingPassword && password !== confirmation) return showError('Passwords do not match.')
    if (isReset && !resend && !codePattern.test(code)) return showError('Enter the reset code from your email.')

    requestLock.current = true
    setBusy(true)
    setEmail(address)
    setFeedback(null)
    let action = resend ? 'forgot' : screen

    try {
      if (isCreate) {
        // Create the account without accepting the automatic session cookie.
        const signup = await authData(client.signUp.email(
          { name: fullName, email: address, password },
          { credentials: 'omit', disableSignal: true },
        ))
        if (!signup?.user?.id) throw new Error('Signup response did not include a user')
        const message = signup.token === null
          ? 'Continue to sign in. If you get a verification email, follow its instructions first.'
          : 'Account created. Sign in with your email and password.'
        changeScreen('signIn', message)
      } else if (isSignIn) {
        const signedIn = await authData(client.signIn.email({ email: address, password }))
        action = 'session'
        const session = await authData(client.getSession())
        if (!session?.session || !session.user?.id || (signedIn?.user?.id && session.user.id !== signedIn.user.id)) {
          throw new Error('Sign-in session unavailable')
        }
      } else if (isReset && !resend) {
        await authData(client.emailOtp.resetPassword({ email: address, otp: code, password }))
        changeScreen('signIn', 'Password updated. Sign in with your new password.')
      } else {
        await requestResetCode()
      }
    } catch (error) {
      showError(errorMessage(error, action))
    } finally {
      requestLock.current = false
      setBusy(false)
    }
  }

  return (
    <AuthScreen title={title}>
      {screen === 'forgot' && <p>Enter the email you use for Service Ping.</p>}
      {isReset && <p>Enter the code from your email.</p>}
      <form className="auth-form" onSubmit={submit} noValidate>
        {isCreate && (
          <label className="field">
            <span>Full name</span>
            <input autoComplete="name" required disabled={busy} value={name}
              onChange={event => setName(event.target.value)} />
          </label>
        )}
        <label className="field">
          <span>Email address</span>
          <input type="email" autoComplete="username" required readOnly={isReset || busy}
            value={email} onChange={event => setEmail(event.target.value)} />
        </label>
        {isReset && (
          <label className="field">
            <span>Reset code</span>
            <input autoComplete="one-time-code" required disabled={busy} value={code}
              onChange={event => setCode(event.target.value.replace(/[\s-]/g, ''))} />
          </label>
        )}
        {(isSignIn || settingPassword) && (
          <PasswordField key={screen} label={isReset ? 'New password' : 'Password'}
            autoComplete={isSignIn ? 'current-password' : 'new-password'}
            value={password} onChange={setPassword} busy={busy} onCapsLock={updateCapsLock} />
        )}
        {settingPassword && (
          <PasswordField key={screen + '-confirm'} label="Confirm password" autoComplete="new-password"
            value={confirmation} onChange={setConfirmation} busy={busy} onCapsLock={updateCapsLock} />
        )}
        {capsLock && <p className="auth-hint" role="status">Caps Lock is on.</p>}
        {isSignIn && (
          <button type="button" className="text-button auth-forgot" disabled={busy}
            onClick={() => changeScreen('forgot')}>Forgot password?</button>
        )}
        {isReset && (
          <div className="auth-actions-row">
            <button type="button" className="text-button" disabled={busy}
              onClick={() => changeScreen('forgot')}>Change email</button>
            <button type="button" className="text-button" disabled={busy || seconds > 0}
              onClick={event => void submit(event, true)}>
              {seconds ? `Resend code (${seconds}s)` : 'Resend code'}
            </button>
          </div>
        )}
        {feedback && (
          <p className={feedback.isError ? 'auth-feedback error-message' : 'auth-feedback'}
            role={feedback.isError ? 'alert' : 'status'}>{feedback.text}</p>
        )}
        {!feedback && expired && isSignIn && (
          <p className="auth-feedback" role="status">Your session ended. Sign in to continue.</p>
        )}
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? pending : button}
        </button>
      </form>
      <div className="auth-switch">
        {isSignIn ? <span>New to Service Ping?</span> : isCreate ? <span>Already have an account?</span> : null}
        <button type="button" className="text-button" disabled={busy}
          onClick={() => changeScreen(isSignIn ? 'create' : 'signIn')}>
          {isSignIn ? 'Create account' : isCreate ? 'Sign in' : 'Back to sign in'}
        </button>
      </div>
    </AuthScreen>
  )
}
