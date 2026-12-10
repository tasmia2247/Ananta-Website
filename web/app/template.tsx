// Re-mounts on every navigation: a steel curtain lifts and the page fades in.
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="curtain" aria-hidden="true"><i /><i /><i /><i /><i /></div>
      <main id="main" className="page-in">{children}</main>
    </>
  );
}
