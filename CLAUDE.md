# Smart-glasses

Own software for the owner's Nilox NXSGGLASSESAI glasses. Long-term goal: own firmware on the glasses. Glasses Link is
the testing tool for now. The chips are not confirmed (see
`docs/findings.md`), and other HeyCyan models' details may not apply.

- `app/glasses-link.html`: the whole page. Edit this for nearly everything. It must stay one self-contained file.
  - Raise `<meta name="version">` with every change. Running apps only take a higher number.
  - Put changes in the `app` script, `<main>` or styles: they go live without disconnecting the glasses. Avoid
    editing the `core` script, because that forces a reload.
  - The owner wants changes pushed to the working branch so their open app picks them up. Do not send them files.
- `desktop/`: the Windows shell. Changes here need a new installer, so avoid them unless necessary.
- `logs/glasses-link.log`: written by the app when it uses this folder as its test folder. Read it to see what the
  glasses sent. The app reloads by itself when the page is saved.
- Tests: `node test/glasses-link.test.js`, and `npm test` in `desktop/`.

Rules: use British English. Send only read requests unless the owner agrees to more (agreed so far: taking a
photo when they press the button). Never send firmware update,
reset or authorisation commands. Do not copy code from OpenGlasses or HeyCyan.
