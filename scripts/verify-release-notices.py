"""Collect notice provenance for pinned releases; never execute their code.

Run from the repository root. Network collection is developer-only, not part of
the application build. Registry provenance is inspected, not signature-verified.
"""

import base64
from datetime import datetime, timezone
import hashlib
import io
import json
from pathlib import Path
import re
import sys
import tarfile
from urllib.parse import quote
from urllib.request import Request, urlopen


CASES = [
    ("@next/env", "16.4.3", "vercel/next.js", "29bbeab09981148ade186e8599ecdede15abc281",
     "packages/next-env/package.json", ["license.md"], "next-16.4.3-MIT.txt"),
    ("@next/swc-win32-x64-msvc", "16.4.3", "vercel/next.js", "29bbeab09981148ade186e8599ecdede15abc281",
     "packages/next/package.json", ["license.md"], "next-16.4.3-MIT.txt"),
    ("@napi-rs/canvas-win32-x64-msvc", "1.1.0", "Brooooooklyn/canvas", "5246bbf5573fdf53b5672a4d096d4d8fa660a406",
     "npm/win32-x64-msvc/package.json", ["LICENSE"], "napi-rs-canvas-1.1.0-LICENSE.txt"),
    ("@rolldown/binding-win32-x64-msvc", "1.2.16", "rolldown/rolldown", "de6facf2228279718e042b801dd6b60dd6503918",
     "packages/rolldown/package.json", ["LICENSE", "THIRD-PARTY-LICENSE"], "rolldown-1.2.16-LICENSES.txt"),
    ("miniflare", "5.20261023.3-beta", "cloudflare/workers-sdk", "b1ced56e11378efe3742c6eb51f96e70d572f0a4",
     "packages/miniflare/package.json", ["LICENSE-MIT"], "workers-sdk-b1ced56-MIT.txt"),
    ("wrangler", "4.156.0", "cloudflare/workers-sdk", "b1ced56e11378efe3742c6eb51f96e70d572f0a4",
     "packages/wrangler/package.json", ["LICENSE-MIT"], "workers-sdk-b1ced56-MIT.txt"),
    ("@cloudflare/kv-asset-handler", "0.5.0", "cloudflare/workers-sdk", "47cf644ab0e22ee2e429f19dd7ca4e84955be59b",
     "packages/kv-asset-handler/package.json", ["LICENSE-MIT"], "workers-sdk-47cf644-MIT.txt"),
    ("@cloudflare/unenv-preset", "2.16.2", "cloudflare/workers-sdk", "6e7712725698df46db9ec25ac738dd155ff8d39e",
     "packages/unenv-preset/package.json", ["LICENSE-MIT"], "workers-sdk-6e77127-MIT.txt"),
    ("@cloudflare/workerd-windows-64", "1.20261023.1", "cloudflare/workerd", "7caf6dee5bfe9af1b7710ddf66222900007af080",
     "npm/workerd-windows-64/package.json", ["LICENSE"], "workerd-1.20261023.1-Apache-2.0.txt"),
    ("workerd", "1.20261023.1", "cloudflare/workerd", "7caf6dee5bfe9af1b7710ddf66222900007af080",
     "npm/workerd/package.json", ["LICENSE"], "workerd-1.20261023.1-Apache-2.0.txt"),
]
OUTPUT = Path(sys.argv[1] if len(sys.argv) > 1 else
              "benchmarks/results/" + datetime.now(timezone.utc).strftime("%Y-%m-%dT%H-%M-%S-%fZ") + "/notice-provenance")
LOCK = Path("pnpm-lock.yaml").read_text(encoding="utf-8")


def fetch(url, limit=8 * 1024 * 1024):
    assert url.startswith(("https://registry.npmjs.org/", "https://api.github.com/", "https://raw.githubusercontent.com/"))
    with urlopen(Request(url, headers={"User-Agent": "Kitolune-notice-verifier"}), timeout=60) as response:
        data = response.read(limit + 1)
    assert len(data) <= limit, "Public source exceeded the collection bound."
    return data


def save_json(path, data):
    path.write_bytes((json.dumps(data, indent=2, ensure_ascii=True) + "\n").encode())


def verify_integrity(data, integrity):
    assert integrity.startswith("sha512-")
    expected = base64.b64decode(integrity[7:], validate=True)
    assert len(expected) == 64 and hashlib.sha512(data).digest() == expected, "Archive integrity mismatch."


def relative_package_path(name):
    assert name.startswith("package/")
    relative = name.removeprefix("package/")
    assert relative and not relative.startswith("/") and ":" not in relative and "\\" not in relative
    assert ".." not in Path(relative).parts
    return relative


sample = "sha512-" + base64.b64encode(hashlib.sha512(b"original").digest()).decode()
verify_integrity(b"original", sample)
try:
    verify_integrity(b"modified", sample)
except AssertionError:
    pass
else:
    raise AssertionError("Changed archive negative control was accepted.")
assert relative_package_path("package/src/index.js") == "src/index.js"
for unsafe in ["../private", "package/../private", "package/C:/private", "package//private", "package/..\\private"]:
    try:
        relative_package_path(unsafe)
    except AssertionError:
        continue
    raise AssertionError("Unsafe archive path negative control was accepted.")


OUTPUT.mkdir(parents=True, exist_ok=True)
(OUTPUT / "notices").mkdir(exist_ok=True)
for name, version, repository, commit, source_package, license_paths, filename in CASES:
    identifier = f"{name}@{version}"
    stem = identifier.replace("@", "").replace("/", "-")
    metadata_url = f"https://registry.npmjs.org/{quote(name, safe='@')}/{version}"
    metadata = json.loads(fetch(metadata_url))
    assert metadata["name"] == name and metadata["version"] == version
    declared = ("Apache-2.0" if repository == "cloudflare/workerd" else
                "MIT OR Apache-2.0" if name in ["wrangler", "@cloudflare/kv-asset-handler", "@cloudflare/unenv-preset"] else "MIT")
    selected = "Apache-2.0" if declared == "Apache-2.0" else "MIT"
    assert metadata["license"] == declared
    assert repository.lower() in metadata["repository"]["url"].lower()
    dist = metadata["dist"]
    lock_match = re.search(r"^  '?" + re.escape(identifier) + r"'?:\n    resolution: \{integrity: ([^}]+)\}", LOCK, re.M)
    assert lock_match and lock_match[1] == dist["integrity"], "Registry and lockfile disagree."
    archive = fetch(dist["tarball"], 128 * 1024 * 1024)
    verify_integrity(archive, dist["integrity"])
    candidates = [p / "node_modules" / name for p in Path("node_modules/.pnpm").iterdir() if p.name.startswith(name.replace("/", "+") + "@")]
    installed = [p for p in candidates if (p / "package.json").is_file() and json.loads((p / "package.json").read_bytes())["version"] == version]
    assert len(installed) == 1, "Installed package location is ambiguous."
    files, published_paths = [], set()
    with tarfile.open(fileobj=io.BytesIO(archive), mode="r:gz") as package:
        for member in package.getmembers():
            if member.isdir():
                continue
            assert member.isfile(), "Only regular archive files are compared; nothing is extracted."
            assert member.size <= 512 * 1024 * 1024, "Expanded archive member exceeds the collection bound."
            relative = relative_package_path(member.name)
            assert relative not in published_paths, "Duplicate archive path."
            published_paths.add(relative)
            installed_file = installed[0] / relative
            assert installed_file.resolve().is_relative_to(installed[0].resolve()), "Installed file escapes package directory."
            data = package.extractfile(member).read()
            if relative == "package.json":
                published = json.loads(data)
                assert published["name"] == name and published["version"] == version and published["license"] == declared
            assert installed_file.read_bytes() == data, f"Installed file differs: {relative}"
            files.append({"path": relative, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()})
    installed_paths = {p.relative_to(installed[0]).as_posix() for p in installed[0].rglob("*") if p.is_file()}
    manager_files = installed_paths - published_paths
    assert all(p.startswith("node_modules/.bin/") for p in manager_files), "Unexplained installed package files."
    assert published_paths == installed_paths - manager_files
    attestation_url = dist["attestations"]["url"]
    attestation = json.loads(fetch(attestation_url))
    statements = [json.loads(base64.b64decode(a["bundle"]["dsseEnvelope"]["payload"], validate=True)) for a in attestation["attestations"]]
    statement = next(s for s in statements if s["predicateType"] == "https://slsa.dev/provenance/v1")
    assert len(statement["subject"]) == 1
    assert statement["subject"][0]["name"] == "pkg:npm/" + quote(name, safe="/") + "@" + version
    assert statement["subject"][0]["digest"]["sha512"] == hashlib.sha512(archive).hexdigest()
    definition = statement["predicate"]["buildDefinition"]
    assert definition["externalParameters"]["workflow"]["repository"] == "https://github.com/" + repository
    assert any(d["digest"].get("gitCommit") == commit and d["uri"].startswith("git+https://github.com/" + repository + "@") for d in definition["resolvedDependencies"])
    package_url = f"https://raw.githubusercontent.com/{repository}/{commit}/{source_package}"
    source_metadata = json.loads(fetch(package_url))
    assert source_metadata["license"] == declared
    generated_version = repository == "cloudflare/workerd"
    if generated_version:
        assert source_metadata["version"] == "1.20220926.0" and metadata["gitHead"] == commit
        workflow_url = f"https://raw.githubusercontent.com/{repository}/{commit}/.github/workflows/release.yml"
        workflow = fetch(workflow_url)
        assert b"node npm/scripts/bump-version.mjs npm/workerd/package.json" in workflow
        (OUTPUT / "workerd-release.yml").write_bytes(workflow)
    else:
        assert source_metadata["version"] == version
    licenses, texts = [], []
    for license_path in license_paths:
        url = f"https://raw.githubusercontent.com/{repository}/{commit}/{license_path}"
        text = fetch(url)
        blob = json.loads(fetch(f"https://api.github.com/repos/{repository}/contents/{license_path}?ref={commit}"))
        blob_hash = hashlib.sha1(b"blob " + str(len(text)).encode() + b"\0" + text).hexdigest()
        assert blob["sha"] == blob_hash and base64.b64decode(blob["content"]) == text
        if selected == "Apache-2.0":
            assert b"Version 2.0, January 2004" in text and b"END OF TERMS AND CONDITIONS" in text
        else:
            assert b"Permission is hereby granted" in text and b"SOFTWARE IS PROVIDED" in text
        texts.append(text)
        licenses.append({"source": url, "gitBlob": blob_hash, "sha256": hashlib.sha256(text).hexdigest(), "bytes": len(text)})
    retained = b"\n\n----------------\n\n".join(texts)
    (OUTPUT / "notices" / filename).write_bytes(retained)
    save_json(OUTPUT / f"{stem}-attestation.json", attestation)
    save_json(OUTPUT / f"{stem}.json", {
        "package": identifier, "metadataUrl": metadata_url, "declaredLicense": declared, "selectedLicense": selected,
        "repository": repository, "sourceCommit": commit, "sourcePackageUrl": package_url,
        "sourcePackageName": source_metadata["name"], "sourcePackageVersion": source_metadata["version"],
        "generatedPublishedVersion": generated_version, "publishedGitHead": metadata.get("gitHead"),
        "tarball": dist["tarball"], "tarballIntegrity": dist["integrity"],
        "tarballSha256": hashlib.sha256(archive).hexdigest(), "lockIntegrityMatched": True,
        "installedFilesMatched": files, "excludedPackageManagerFiles": sorted(manager_files), "attestationUrl": attestation_url,
        "attestationSourceAndSubjectMatched": True, "attestationSignatureVerification": "not performed",
        "licenses": licenses, "retainedFile": filename, "retainedSha256": hashlib.sha256(retained).hexdigest(),
        "limitations": "Notice provenance only; no independent Sigstore verification, native rebuild or full binary/transitive license clearance."
    })
    print(identifier, len(files), "installed files matched; notice SHA256", hashlib.sha256(retained).hexdigest(), flush=True)
