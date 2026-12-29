export async function authenticate(input: { email: string; password: string; name?: string }) {
  const res = await fetch('/api/account', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!res.ok) throw Error('Account service unavailable')
  return res.json()
}
