# Field Collection

Mobile-first screens for renewal visits: the field team records payments, promises, locked doors and device pickups with photos, and the back office checks them.

This repository holds only the static front end, served by GitHub Pages. Data comes from a separate Google Apps Script web app after sign-in.

To connect it, set `API_URL` in `config.js` to the web app URL ending in `/exec`.

Phones keep a copy of these files. After any change, raise `VERSION` in `sw.js` so they fetch the new ones.
