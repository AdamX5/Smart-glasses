# Smart-glasses

Own software for the owner's Nilox NXSGGLASSESAI glasses. Long-term goal: own firmware on the glasses. Glasses Link is
the testing tool for now. The chips are unknown, and other HeyCyan models' details may not apply.

- `app/glasses-link.html`: the whole page. Edit this for nearly everything. It must stay one self-contained file.
- `desktop/`: the Windows shell. Changes here need a new installer, so avoid them unless necessary.
- `logs/glasses-link.log`: written by the app when it uses this folder as its test folder. Read it to see what the
  glasses sent. The app reloads by itself when the page is saved.
- Tests: `node test/glasses-link.test.js`, and `npm test` in `desktop/`.

Rules: use British English. Send only read requests unless the owner agrees to more. Never send firmware update,
reset or authorisation commands. Do not copy code from OpenGlasses or HeyCyan.
