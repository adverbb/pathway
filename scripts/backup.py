"""Create a consistent SQLite backup. Keep backup files outside static hosting and Git."""
import argparse, sqlite3
from pathlib import Path
from contextlib import closing
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("source",type=Path);parser.add_argument("destination",type=Path)
args=parser.parse_args()
if not args.source.is_file():parser.error("Source database does not exist.")
if args.destination.exists():parser.error("Destination already exists. Choose a new filename.")
if args.source.resolve()==args.destination.resolve():parser.error("Source and destination must differ.")
args.destination.parent.mkdir(parents=True,exist_ok=True)
with closing(sqlite3.connect(args.source.resolve().as_uri()+"?mode=ro",uri=True)) as source,closing(sqlite3.connect(args.destination)) as target:
    source.backup(target)
    if target.execute("PRAGMA integrity_check").fetchone()[0]!="ok":raise SystemExit("Backup integrity check failed.")
print("Backup created and integrity checked.")
