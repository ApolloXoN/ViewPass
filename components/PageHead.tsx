import type { ReactNode } from 'react'

// The dark band that opens every agent page. It carries on from the top bar,
// so the page title and its key facts read as one header.
export function PageHead({ children }: { children: ReactNode }) {
  return <div className="night -mt-px pt-3 pb-6">{children}</div>
}
