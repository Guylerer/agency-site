'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createClient } from '@/lib/supabase-browser'
import { Mail, Lock, ArrowRight, CheckCircle2 } from 'lucide-react'
import { Logo } from '@/components/ui/logo'

type Mode = 'login' | 'signup'

export default function LoginPage() {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess('')

    const supabase = createClient()

    if (mode === 'login') {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (authError) {
        setError(authError.message)
        setLoading(false)
        return
      }
      router.push('/overview')
      router.refresh()

    } else {
      // Sign up
      if (!fullName.trim()) {
        setError('Please enter your full name')
        setLoading(false)
        return
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters')
        setLoading(false)
        return
      }

      const { data, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role: 'owner',
          },
          emailRedirectTo: `${window.location.origin}/overview`,
        },
      })

      if (authError) {
        setError(authError.message)
        setLoading(false)
        return
      }

      // If email confirmation is disabled in Supabase, user is logged in immediately
      if (data.session) {
        router.push('/onboarding')
        router.refresh()
        return
      }

      // If email confirmation is required
      setSuccess('Account created! Check your email and click the confirmation link, then sign in.')
      setMode('login')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Left panel — branding */}
      <div
        className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 relative overflow-hidden"
        style={{ backgroundColor: '#1E1B4B' }}
      >
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-40 -right-40 h-80 w-80 rounded-full bg-accent/20 blur-3xl" />
          <div className="absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-purple-500/20 blur-3xl" />
        </div>

        <div className="relative flex items-center gap-3">
          <Logo size={40} />
          <span className="text-xl font-bold text-white tracking-tight">Checkmark</span>
        </div>

        <div className="relative space-y-6">
          <h2 className="text-4xl font-bold text-white leading-tight">
            Every task.<br />
            Every approval.<br />
            <span className="text-accent/70">Fully tracked.</span>
          </h2>
          <p className="text-accent/70 text-lg leading-relaxed max-w-sm">
            Hierarchical task management built for field teams, managers, and executives — all in one place.
          </p>
          <div className="flex gap-8 pt-4">
            {[
              { value: '13', label: 'Industries' },
              { value: '4', label: 'Role levels' },
              { value: '100%', label: 'Visibility' },
            ].map(({ value, label }) => (
              <div key={label}>
                <p className="text-2xl font-bold text-white">{value}</p>
                <p className="text-sm text-accent/70">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-accent/70 text-sm italic">
          "From the field to the boardroom — nothing slips through."
        </p>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 bg-elevated">
        {/* Mobile logo */}
        <div className="lg:hidden flex items-center gap-3 mb-10">
          <Logo size={40} />
          <span className="text-xl font-bold text-ink tracking-tight">Checkmark</span>
        </div>

        <div className="w-full max-w-sm">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-ink">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h1>
            <p className="text-muted mt-1">
              {mode === 'login' ? 'Sign in to your workspace' : 'Set up your Checkmark workspace'}
            </p>
          </div>

          {/* Mode toggle */}
          <div className="flex rounded-xl bg-elevated p-1 mb-6">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); setSuccess('') }}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                mode === 'login' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => { setMode('signup'); setError(''); setSuccess('') }}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                mode === 'signup' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              Create account
            </button>
          </div>

          {/* Success message */}
          {success && (
            <div className="mb-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 flex gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-emerald-300">{success}</p>
            </div>
          )}

          {/* Error message */}
          {error && (
            <div className="mb-4 rounded-xl bg-danger/10 border border-danger/25 px-4 py-3">
              <p className="text-sm text-danger">{error}</p>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <Input
                label="Full name"
                type="text"
                placeholder="David Cohen"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            )}

            <Input
              label="Email address"
              type="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              icon={<Mail className="h-4 w-4" />}
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              icon={<Lock className="h-4 w-4" />}
              required
            />

            {mode === 'login' && (
              <div className="flex items-center justify-end">
                <a href="#" className="text-sm text-accent font-medium hover:text-accent">
                  Forgot password?
                </a>
              </div>
            )}

            <Button type="submit" size="lg" loading={loading} className="w-full">
              {mode === 'login' ? 'Sign in' : 'Create account'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <p className="text-center text-xs text-faint mt-8">
            By signing in, you agree to our{' '}
            <a href="#" className="underline hover:text-muted">Terms</a> and{' '}
            <a href="#" className="underline hover:text-muted">Privacy Policy</a>
          </p>
        </div>
      </div>
    </div>
  )
}
