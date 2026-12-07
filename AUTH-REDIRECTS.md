# Production email redirects

The frontend now always requests `https://hellven73.github.io/pixelid/?callback=1` for confirmation and recovery. The committed Supabase configuration uses the GitHub production site, with no localhost production redirect.

Hosted Supabase Auth configuration is managed separately from repository files. In project `lgnlijjtpwkqoavkddhb`, Authentication → URL Configuration must contain:

- Site URL: `https://hellven73.github.io/pixelid/`
- Redirect URLs: `https://hellven73.github.io/pixelid/` and `https://hellven73.github.io/pixelid/?callback=1`

The connected tools cannot update hosted Auth configuration, and dashboard browser access currently requires sign-in. These hosted settings are not claimed as changed. Request a new confirmation/recovery email after changing them. Links already sent retain their original redirect. Keep PKCE enabled and complete the link in the browser used for signup.
