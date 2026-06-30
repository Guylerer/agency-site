'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase-browser'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Zap, Building2, Users, MapPin, ChevronRight, CheckCircle2 } from 'lucide-react'
import { Logo } from '@/components/ui/logo'
import { cn } from '@/lib/utils'

const industries = [
  'Construction & Civil Works',
  'Electrical & Plumbing',
  'Cleaning Services',
  'Security & Safety',
  'Maintenance & Facilities',
  'Logistics & Warehousing',
  'Retail & Hospitality',
  'Healthcare & Clinics',
  'Food & Catering',
  'Agriculture & Field Work',
  'IT & Technical Services',
  'Education & Training',
  'Events & Production',
]

const steps = ['Company', 'Industry', 'Scale']

export default function OnboardingPage() {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // If user already has a company, send them to dashboard
  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) { router.push('/login'); return }
      const { data } = await supabase.from('users').select('company_id').eq('id', user.id).single()
      if (data?.company_id) router.push('/overview')
    })
  }, [router])

  const [companyName, setCompanyName] = useState('')
  const [industry, setIndustry] = useState('')
  const [customIndustry, setCustomIndustry] = useState('')
  const [employeeCount, setEmployeeCount] = useState('')
  const [siteCount, setSiteCount] = useState('')

  const handleNext = () => {
    if (step === 0 && !companyName.trim()) {
      setError('Please enter your company name')
      return
    }
    if (step === 1 && !industry) {
      setError('Please select an industry')
      return
    }
    setError('')
    setStep(step + 1)
  }

  const handleFinish = async () => {
    setLoading(true)
    setError('')

    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }

      const finalIndustry = industry === 'Other' ? customIndustry : industry

      // Check if a company already exists for this owner (from a previous failed attempt)
      const { data: existing } = await supabase
        .from('companies')
        .select('id')
        .eq('owner_id', user.id)
        .maybeSingle()

      let companyId: string

      if (existing?.id) {
        companyId = existing.id
      } else {
        const { data: company, error: companyError } = await supabase
          .from('companies')
          .insert({
            name: companyName.trim(),
            industry: finalIndustry,
            employee_count: parseInt(employeeCount) || 1,
            site_count: parseInt(siteCount) || 1,
            language: 'en',
            owner_id: user.id,
          })
          .select('id')
          .single()

        if (companyError) {
          setError('Company creation failed: ' + companyError.message)
          setLoading(false)
          return
        }

        if (!company?.id) {
          setError('Company was created but ID was not returned. Please try again.')
          setLoading(false)
          return
        }

        companyId = company.id
      }

      // Link user to company + set role to owner
      const { data: updatedRows, error: userError } = await supabase
        .from('users')
        .update({ company_id: companyId, role: 'owner' })
        .eq('id', user.id)
        .select('id, company_id')

      if (userError) {
        setError('Profile update failed: ' + userError.message)
        setLoading(false)
        return
      }

      if (!updatedRows || updatedRows.length === 0) {
        setError('Could not link your account to the company. Please try again or contact support.')
        setLoading(false)
        return
      }

      // Hard reload so server picks up the new company_id from DB
      window.location.href = '/overview'
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-elevated flex flex-col items-center justify-center px-4 py-12">
      {/* Logo */}
      <div className="flex items-center gap-3 mb-10">
        <Logo size={40} />
        <span className="text-xl font-bold text-ink">Checkmark</span>
      </div>

      {/* Card */}
      <div className="w-full max-w-lg bg-surface rounded-3xl shadow-xl ring-1 ring-line-soft overflow-hidden">

        {/* Progress bar */}
        <div className="h-1.5 bg-elevated">
          <div
            className="h-full bg-accent transition-all duration-500"
            style={{ width: `${((step + 1) / steps.length) * 100}%` }}
          />
        </div>

        {/* Step indicators */}
        <div className="flex items-center justify-center gap-2 pt-6 px-6">
          {steps.map((label, i) => (
            <div key={label} className="flex items-center gap-2">
              <div className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-all',
                i < step ? 'bg-emerald-500 text-white' :
                i === step ? 'bg-accent text-white' :
                'bg-elevated text-faint'
              )}>
                {i < step ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
              </div>
              <span className={cn(
                'text-xs font-medium hidden sm:block',
                i === step ? 'text-ink' : 'text-faint'
              )}>{label}</span>
              {i < steps.length - 1 && <div className="w-8 h-px bg-elevated mx-1" />}
            </div>
          ))}
        </div>

        <div className="px-8 py-8">

          {/* STEP 0 — Company name */}
          {step === 0 && (
            <div className="space-y-6">
              <div>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/10 mb-4">
                  <Building2 className="h-6 w-6 text-accent" />
                </div>
                <h2 className="text-xl font-bold text-ink">What's your company name?</h2>
                <p className="text-muted text-sm mt-1">This will appear across your workspace</p>
              </div>
              <Input
                label="Company name"
                placeholder="e.g. Cohen Construction Ltd."
                value={companyName}
                onChange={(e) => { setCompanyName(e.target.value); setError('') }}
                autoFocus
              />
            </div>
          )}

          {/* STEP 1 — Industry */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-ink">What industry are you in?</h2>
                <p className="text-muted text-sm mt-1">We'll load the right checklist templates for you</p>
              </div>
              <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                {industries.map((ind) => (
                  <button
                    key={ind}
                    type="button"
                    onClick={() => { setIndustry(ind); setError('') }}
                    className={cn(
                      'text-left px-3 py-2.5 rounded-xl text-sm font-medium border transition-all',
                      industry === ind
                        ? 'bg-accent text-white border-accent shadow-sm'
                        : 'bg-surface text-ink border-line hover:border-accent/40 hover:bg-accent/10'
                    )}
                  >
                    {ind}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => { setIndustry('Other'); setError('') }}
                  className={cn(
                    'text-left px-3 py-2.5 rounded-xl text-sm font-medium border transition-all col-span-2',
                    industry === 'Other'
                      ? 'bg-accent text-white border-accent'
                      : 'bg-surface text-ink border-line hover:border-accent/40 hover:bg-accent/10'
                  )}
                >
                  + Other (custom)
                </button>
              </div>
              {industry === 'Other' && (
                <Input
                  placeholder="Type your industry..."
                  value={customIndustry}
                  onChange={(e) => setCustomIndustry(e.target.value)}
                  autoFocus
                />
              )}
            </div>
          )}

          {/* STEP 2 — Scale */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/10 mb-4">
                  <Users className="h-6 w-6 text-accent" />
                </div>
                <h2 className="text-xl font-bold text-ink">How big is your team?</h2>
                <p className="text-muted text-sm mt-1">Approximate numbers are fine</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Number of employees"
                  type="number"
                  placeholder="e.g. 25"
                  value={employeeCount}
                  onChange={(e) => setEmployeeCount(e.target.value)}
                  icon={<Users className="h-4 w-4" />}
                  min="1"
                />
                <Input
                  label="Number of sites"
                  type="number"
                  placeholder="e.g. 3"
                  value={siteCount}
                  onChange={(e) => setSiteCount(e.target.value)}
                  icon={<MapPin className="h-4 w-4" />}
                  min="1"
                />
              </div>

              {/* Summary card */}
              <div className="rounded-2xl bg-accent/10 border border-accent/20 p-4 space-y-2">
                <p className="text-xs font-semibold text-accent uppercase tracking-wide">Your workspace</p>
                <div className="space-y-1">
                  <p className="text-sm text-ink"><span className="font-medium">Company:</span> {companyName}</p>
                  <p className="text-sm text-ink"><span className="font-medium">Industry:</span> {industry === 'Other' ? customIndustry : industry}</p>
                  {employeeCount && <p className="text-sm text-ink"><span className="font-medium">Employees:</span> {employeeCount}</p>}
                  {siteCount && <p className="text-sm text-ink"><span className="font-medium">Sites:</span> {siteCount}</p>}
                </div>
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="mt-4 rounded-xl bg-danger/10 border border-danger/25 px-4 py-3">
              <p className="text-sm text-danger">{error}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-between mt-8">
            {step > 0 ? (
              <button
                onClick={() => { setStep(step - 1); setError('') }}
                className="text-sm text-muted hover:text-ink font-medium"
              >
                ← Back
              </button>
            ) : <div />}

            {step < steps.length - 1 ? (
              <Button onClick={handleNext} size="lg">
                Continue <ChevronRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={handleFinish} loading={loading} size="lg">
                Launch workspace <Zap className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>

      <p className="text-xs text-faint mt-6">You can change all of this later in Settings</p>
    </div>
  )
}
