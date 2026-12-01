import type { Metadata, Viewport } from 'next'
import { SignUpForm } from '@/components/AuthForms'
import { AuthShell } from '@/components/AuthShell'

export const metadata: Metadata = { title: 'Create an account' }
export const viewport: Viewport = { themeColor: '#0e2138' }

export default function Page() {
  return (
    <AuthShell title="Create your account" lead="Under a minute. Then send your first pass.">
      <SignUpForm />
    </AuthShell>
  )
}
