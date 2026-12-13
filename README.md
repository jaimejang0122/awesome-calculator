# Awesome Calculator

A JavaScript calculator library and lightweight HTTP service for basic arithmetic.

## Install the npm package

The package is published to GitHub Packages. Authenticate with a GitHub token that
has package read access, then install it:

```bash
npm install @jaimejang0122/awesome-calculator
```

The repository `.npmrc` maps the `@jaimejang0122` scope to GitHub Packages.

## Use the calculator

```js
const Calculator = require('@jaimejang0122/awesome-calculator');

const calculator = new Calculator();
console.log(calculator.add(2, 3)); // 5
console.log(calculator.divide(10, 2)); // 5
```

The calculator supports `add`, `subtract`, `multiply`, and `divide`. Division by
zero throws an error.

## Run the HTTP service

```bash
node server.js
```

The service listens on port 3000 by default. Set `PORT` to use another port.

- `GET /health` returns `{"status":"ok"}`.
- `GET /calc?op=add&a=2&b=3` returns `{"result":5}`. Supported operations are
  `add`, `subtract`, `multiply`, and `divide`.

Run it in Docker:

```bash
docker build -t awesome-calculator .
docker run --rm -p 3000:3000 awesome-calculator
```

The image is published to
`ghcr.io/jaimejang0122/awesome-calculator` on pushes to `main` and version tags.

## Development

```bash
npm ci
npm test
npm run lint
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines and
[docs/dependency-management-report.md](docs/dependency-management-report.md) for
the package, container, Dependabot, and security automation details.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.