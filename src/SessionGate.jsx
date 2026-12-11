import { useEffect, useMemo, useRef, useState } from 'react'
import App from './App.jsx'
import { AuthPage, AuthScreen } from './AuthPage.jsx'
import { authClient } from './neon-auth.js'
import { createHomeStorage } from './neon-storage.js'

function SignedInHome({ user, client, explicitSignOut }) {
  const storage = useMemo(() => createHomeStorage(user.id), [user.id])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function signOut() {
    if (explicitSignOut.current) return
    explicitSignOut.current = true
    setBusy(true)
    setError('')
    try {
      const result = await client.signOut()
      if (result.error) throw result.error
      storage.clearDrafts()
    } catch {
      explicitSignOut.current = false
      setError('Could not sign out. Try again.')
      setBusy(false)
    }
  }

  return <App storage={storage} account={{ id: user.id, email: user.email, signOut, busy, error }} />
}

function PrivateApp({ client }) {
  const { data, error, isPending, refetch } = client.useSession()
  const recentUser = useRef(null)
  const explicitSignOut = useRef(false)
  const [expired, setExpired] = useState(false)
  const [checkedSession, setCheckedSession] = useState(false)
  const user = data?.session && data?.user?.id ? data.user : null

  useEffect(() => {
    if (!isPending && !error) setCheckedSession(true)
    if (user) {
      recentUser.current = user.id
      setExpired(false)
    } else if (!isPending && !error && recentUser.current) {
      recentUser.current = null
      setExpired(!explicitSignOut.current)
      explicitSignOut.current = false
    }
  }, [user, isPending, error])

  if (isPending && !data && !checkedSession) {
    return <AuthScreen title="Opening Service Ping"><p role="status">Checking your session…</p></AuthScreen>
  }
  if (error && !user && !checkedSession) {
    return (
      <AuthScreen title="Could not check your session">
        <p role="alert">Check your connection and try again.</p>
        <button className="button button-primary" type="button" onClick={() => void refetch()}>Try again</button>
      </AuthScreen>
    )
  }
  if (user) return <SignedInHome key={user.id} user={user} client={client} explicitSignOut={explicitSignOut} />
  return <AuthPage client={client} expired={expired} />
}

export function SessionGate() {
  if (authClient) return <PrivateApp client={authClient} />
  if (import.meta.env.MODE === 'beta') {
    return <AuthScreen title="Sign-in setup required"><p role="alert">The beta build needs its Neon Auth URL.</p></AuthScreen>
  }
  return <App />
}
