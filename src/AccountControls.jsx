export function AccountControls({ account }) {
  if (!account) return null
  return (
    <div className="account-details">
      <p>{account.email}</p>
      <button type="button" className="button button-secondary button-small" disabled={account.busy}
        onClick={() => void account.signOut()}>{account.busy ? 'Signing out…' : 'Sign out'}</button>
      {account.error && <p className="error-message" role="alert">{account.error}</p>}
    </div>
  )
}
