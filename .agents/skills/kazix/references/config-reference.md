# `kazix.pkl` configuration reference

Kazix evaluates `kazix.pkl` natively in pure Rust and WebAssembly with no external `pkl` binary. Network and environment reads are disabled during evaluation; repo-relative `.pkl` imports are supported.

## Header

Amend the canonical schema package (or `"kazix:/Kazix.pkl"` for bundled resolution):

```pkl
amends "package://pkg.pkl-lang.org/github.com/Hebilicious/kazix/kazix@0.2.0#/Kazix.pkl"
```

## Package presets

Package matching runs in declaration order, so place narrower or `tooling` packages before a catch-all `**` package.

| Preset | Signature | Defaults |
| --- | --- | --- |
| `module.npmPackage` | `(dir: String)` | `<dir>/**`, `package.json` (`release` bump), `CHANGELOG.md` |
| `module.jsrPackage` | `(dir: String)` | `<dir>/**`, `jsr.json` (`release` bump), `CHANGELOG.md` |
| `module.cargoPackage` | `(dir: String, crateName: String)` | `src/**` + `Cargo.toml`, `Cargo.toml` (`release` bump), `CHANGELOG.md` |
| `module.cargoWorkspacePackage` | `(dir: String, crateName: String, lockfile: String)` | `src/**` + `Cargo.toml`, updates `Cargo.toml` and `Cargo.lock`, `CHANGELOG.md` |
| `module.webApp` | `(dir: String)` | `<dir>/**`, `package.json` (`release` bump), no `CHANGELOG.md` |
| `module.toolingPackage` | `(globs: Listing<String>)` | Unversioned package; notes fold into `### Internal` on the next release |

### Extending a preset

- **Dependencies:** Add `dependsOn { "core" }` to cascade `patch` bumps when `"core"` releases.
- **Branch-time bumps:** Override `version { bump = "branch" }` when a package's version must rise on the feature branch itself.
- **Extra version files:** Add extra targets via `version { extraFiles { ... } }` so the preset's default manifest is not duplicated. To replace the default list completely, assign `version { files = new { ... } }`.
- **Per-package overrides:** Set `changelog = null`, `tag = "{package}@{version}"`, or `releaseMode = "authored" | "deterministic"`.

### Version file types

| Class | Required fields | Example target |
| --- | --- | --- |
| `JsonVersionFile` | `path`, `key` (dotted path) | `package.json`, `jsr.json` |
| `TomlVersionFile` | `path`, `table`, `key` | `Cargo.toml` (`table = "package"`) |
| `CargoLockVersionFile` | `path`, `` `package` `` | `Cargo.lock` |
| `PatternVersionFile` | `path`, `pattern` (must contain `(?<version>...)`) | Version constants in source files |

## Top-level blocks

```pkl
base = "origin/main"
notes = ".kazix/notes"
releases = ".kazix/releases"

derived {
  "generated/**"
}

release {
  `package` = "app"           // single-release mode (omit for multi-package)
  mode = "deterministic"      // "authored" | "deterministic"
  tag = "v{version}"          // or "{package}@{version}"
  modules = "src/releases"    // optional TS release module output directory
  areas { "CLI"; "API" }      // optional required bold prefixes in authored lists
  languages {
    new ReleaseLanguage { tag = "fr"; since = "0.2.0" }
  }
  postVersionCommand = "cargo fmt --all"
}

branchCheck {
  enabled = true
  skipUnversionedOnly = true
  skipBranches { "renovate/**"; "dependabot/**" }
  skipAuthors { "dependabot[bot]" }
  prComment = false
}

app {
  enabled = true
  webhookReleasePr = true
  oidcToken = true
  allowedRefs { "refs/heads/main" }
  allowedWorkflows { ".github/workflows/kazix-release.yml" }
}
```

Note: `package` is a Pkl keyword and must be backticked as `` `package` `` in `release` and `CargoLockVersionFile`.
