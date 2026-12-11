import { useRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Brand } from './ui.jsx'

export function AuthScreen({ title, children }) {
  return (
    <main className="auth-page">
      <section className="panel auth-card" aria-labelledby="auth-title">
        <Brand />
        <h1 id="auth-title">{title}</h1>
        {children}
        <p className="auth-note">Private beta · Ages 18+ · Household use only. Avoid uploading government IDs, bank cards, or medical records.</p>
      </section>
    </main>
  )
}

const copy = {
  signIn: ['Sign in', 'Keep warranties, bills, and service dates together.', 'Sign in', 'Signing in…'],
  create: ['Create account', 'Enter the email address approved for the private beta.', 'Send code', 'Sending code…'],
  forgot: ['Reset password', 'Enter the email address you use for Service Ping.', 'Send code', 'Sending code…'],
  createCode: ['Set your password', 'If your email is approved, check your inbox for a code.', 'Activate account', 'Activating…'],
  resetCode: ['Enter your code', 'If your email is registered, check your inbox for a code.', 'Save password', 'Saving password…'],
}
const signInError = 'Could not sign in. Check your approved email and password.'

export function AuthPage({ client, expired }) {
  const [view, setView] = useState('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const locked = useRef(false)
  const [title, description, button, working] = copy[view]
  const requestingCode = view === 'create' || view === 'forgot'
  const settingPassword = view === 'createCode' || view === 'resetCode'

  function changeView(next) {
    setView(next)
    setPassword('')
    setCode('')
    setVisible(false)
    setFeedback(null)
  }

  async function submit(event) {
    event.preventDefault()
    if (locked.current) return
    locked.current = true
    setBusy(true)
    setFeedback(null)
    const address = email.trim()
    try {
      if (view === 'signIn') {
        const result = await client.signIn.email({ email: address, password })
        if (result.error) {
          setFeedback({ error: true, text: signInError })
          return
        }
        const session = await client.getSession()
        if (!session.data?.session || !session.data?.user?.id) {
          setFeedback({ error: true, text: 'Could not open a session. Check if Chrome allows cookies for this site, then try again.' })
        }
      } else if (requestingCode) {
        const result = await client.emailOtp.requestPasswordReset({ email: address })
        if (result.error && result.error.code !== 'USER_NOT_FOUND') throw result.error
        changeView(view === 'create' ? 'createCode' : 'resetCode')
      } else {
        const result = await client.emailOtp.resetPassword({ email: address, otp: code, password })
        if (result.error) {
          setFeedback({ error: true, text: 'Could not save the password. Check the code, or request a new one.' })
          return
        }
        changeView('signIn')
        setFeedback({ text: view === 'createCode' ? 'Account activated. You can now sign in.' : 'Password saved. Sign in with your new password.' })
      }
    } catch (error) {
      const invalidCredentials = view === 'signIn' && (error?.status === 401 || error?.statusCode === 401
        || error?.code === 'INVALID_EMAIL_OR_PASSWORD')
      setFeedback({ error: true, text: invalidCredentials
        ? signInError : 'Could not complete the request. Check your connection and try again.' })
    } finally {
      locked.current = false
      setBusy(false)
    }
  }

  return (
    <AuthScreen title={title}>
      <p>{description}</p>
      {expired && view === 'signIn' && !feedback && (
        <p className="auth-feedback" role="status">Your session ended. Sign in again to continue your draft.</p>
      )}
      <form className="auth-form" onSubmit={submit}>
        <label className="field">
          <span>Email address</span>
          <input type="email" autoComplete="username" maxLength={254} required
            readOnly={settingPassword} value={email} onChange={event => setEmail(event.target.value)} />
        </label>
        {settingPassword && (
          <label className="field">
            <span>Reset code</span>
            <input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]+" required
              value={code} onChange={event => setCode(event.target.value)} />
          </label>
        )}
        {!requestingCode && (
          <div className="auth-password">
            <label className="field">
              <span>{view === 'signIn' ? 'Password' : 'New password'}</span>
              <input type={visible ? 'text' : 'password'} autoComplete={view === 'signIn' ? 'current-password' : 'new-password'}
                minLength={settingPassword ? 8 : undefined} maxLength={128} required
                value={password} onChange={event => setPassword(event.target.value)} />
            </label>
            <button type="button" className="icon-button" aria-label={visible ? 'Hide password' : 'Show password'}
              aria-pressed={visible} onClick={() => setVisible(current => !current)}>
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        )}
        {view === 'signIn' && (
          <button className="text-button auth-forgot" type="button" disabled={busy}
            onClick={() => changeView('forgot')}>Forgot password?</button>
        )}
        {feedback && <p className={feedback.error ? 'auth-feedback error-message' : 'auth-feedback'}
          role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
        <button className="button button-primary" type="submit" disabled={busy}>{busy ? working : button}</button>
      </form>
      <div className="auth-switch">
        {view === 'signIn' && <span>New to Service Ping?</span>}
        <button className="text-button" type="button" disabled={busy}
          onClick={() => changeView(view === 'signIn' || view === 'createCode' ? 'create' : view === 'resetCode' ? 'forgot' : 'signIn')}>
          {view === 'signIn' ? 'Create account' : settingPassword ? 'Request a new code' : 'Back to sign in'}
        </button>
      </div>
    </AuthScreen>
  )
}
