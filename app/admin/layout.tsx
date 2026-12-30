import ServiceWorkerRegister from './ServiceWorkerRegister'

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ServiceWorkerRegister />
      {children}
    </>
  )
}
