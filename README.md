# From clock arithmetic to post-quantum

[Test Live](https://linuts.github.io/Learn-Encryption/)
An interactive, visual tour of cryptography for people who learn by watching. It starts with clock (modular) arithmetic, walks through Diffie–Hellman, RSA and elliptic curves, then lattices, hash-based signatures and code-based encryption. The numbers are tiny on purpose: this is an educational toy, not real encryption.

## Run it locally

The page is plain HTML, CSS and native ES modules, with no build step. Browsers block modules on `file://`, so serve the repository root over HTTP and open the site from there:

```bash
python3 -m http.server 8765
```

Then visit [http://127.0.0.1:8765/](http://127.0.0.1:8765/). The same files are what GitHub Pages publishes.
