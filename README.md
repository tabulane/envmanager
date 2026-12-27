# EnvManager — .env Editor, Validator & Exporter for VS Code

Validate, mask and export `.env` files locally in VS Code. Values are never sent anywhere.

## Features

- **Show Masked Values** — preview a copy of your file with every secret hidden as `••••••••`
- **Validate .env File** — duplicates and malformed lines reported in the Problems panel
- Understands quotes, escapes, `export` prefixes and inline comments
- **Export (Pro)** — JSON, YAML, or a ready-to-commit `.env.example` (keys only, empty values)

## Free vs Pro

| Feature | Free | Pro |
|---|:---:|:---:|
| Masked preview | ✓ | ✓ |
| Validation with diagnostics | ✓ | ✓ |
| Export JSON / YAML / .env.example | — | ✓ |

Pro is a one-time purchase licence sold through Gumroad:
<https://tabulane.gumroad.com/l/envmanager-pro>. Buy the licence there,
then run **EnvManager: Activate License Key** and paste the key from your receipt.
The Marketplace listing itself never asks for your legal name or address.

## Commands

- `EnvManager: Show Masked Values`
- `EnvManager: Validate .env File`
- `EnvManager: Export (Pro)`
- `EnvManager: Activate License Key`
- `EnvManager: Show License Status`

## Privacy

- Everything runs on your machine. Your `.env` values are never uploaded.
- The only network request is license verification against Gumroad.
- The license key is stored in VS Code **SecretStorage**.
- Gumroad is the merchant of record; buyers see only the store/profile name
  and a support email.

## License & Terms

The source code in this repository is MIT licensed (see `LICENSE`).

Pro features are commercial software licensed to the purchaser through Gumroad:
one license key per purchaser (or per seat, where seat purchase is enabled),
for use on your own machines. Redistributing the packaged extension (.vsix),
sharing or reselling license keys, and removing copyright notices are not
permitted. Gumroad can revoke keys for purchases that are refunded or charged back.
