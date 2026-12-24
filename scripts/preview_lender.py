'''Rebuild a private offline lender preview from the original XML and local JS tools.'''
from pathlib import Path
import argparse
import os
import subprocess
import webbrowser

from import_tally import ROOT, SOURCE, generate


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=SOURCE)
    parser.add_argument("--open", action="store_true", help="Open the regenerated preview in your browser")
    args = parser.parse_args()
    env = os.environ.copy()
    tools = ROOT / "data/generated/tools/node_modules"
    if tools.is_dir():
        env["NODE_PATH"] = str(tools)
    subprocess.run(["node", "-e", "for(const p of ['esbuild','react','react-dom/client'])require.resolve(p)"],
                   cwd=ROOT, env=env, check=True)
    generate(args.source)
    subprocess.run(["node", "tests/finance/preview.cjs"], cwd=ROOT, env=env, check=True)
    url = (ROOT / "data/generated/review-full.html").as_uri()
    print("Private fictional data. Local drafts only.")
    print(url)
    if args.open:
        webbrowser.open(url)


if __name__ == "__main__":
    main()
