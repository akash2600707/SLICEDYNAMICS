require('http')
  .createServer(async (req, res) => {
    let raw = ''
    for await (const chunk of req) raw += chunk
    const token = req.url.includes('/token')
    const name = token ? JSON.parse(raw).email.split('@')[0] : req.headers.authorization?.split(' ')[1]
    const user = {
      id: 'testuser-' + name,
      aud: 'authenticated',
      email: name + '@example.test',
      user_metadata: { role: 'ADMIN' },
      app_metadata: name === 'staff' ? { role: 'ADMIN' } : {},
    }
    res.setHeader('Content-Type', 'application/json')
    res.end(
      JSON.stringify(
        token
          ? { access_token: name, refresh_token: name, expires_in: 3600, token_type: 'bearer', user }
          : user,
      ),
    )
  })
  .listen(3394, '127.0.0.1')
