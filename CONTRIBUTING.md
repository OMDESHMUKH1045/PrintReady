# Contributing

Bug reports, fixes and documentation improvements are welcome. Please open an issue before starting a new feature, because the scope is deliberately small during the hackathon.

## Make a change

1. Fork the repository and create a branch.
2. Follow [Setup](docs/setup.md) and read [Development](docs/development.md).
3. Add a test for changed behaviour. Tests must not call paid APIs.
4. Run `npm run format`, `npm run check` and `npm run test:e2e`.
5. Update the documentation and [changelog](CHANGELOG.md) if users will notice the change.
6. Open a pull request that explains the problem and the fix.

Use short, descriptive commits such as `fix: reject empty page ranges`.

## Keep private things private

Never commit API keys, `.env` files, customer documents, or private Sarvam model IDs, voice IDs or documentation links. Use made-up values in tests.

By contributing, you agree that your work is released under the [MIT License](LICENSE) and that you will follow the [Code of Conduct](CODE_OF_CONDUCT.md).
