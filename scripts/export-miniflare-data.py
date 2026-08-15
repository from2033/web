#!/usr/bin/env python3
"""Create a consistent, self-contained export of the legacy local D1/R2 data."""

import argparse
import json
import shutil
import sqlite3
from pathlib import Path

TABLES = ("orders", "order_files", "order_feedback", "email_login_requests")


def rows(connection: sqlite3.Connection, table: str):
    connection.row_factory = sqlite3.Row
    return [dict(row) for row in connection.execute(f'SELECT * FROM "{table}" ORDER BY rowid')]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--d1", required=True)
    parser.add_argument("--r2", required=True)
    parser.add_argument("--blobs", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()

    output = Path(args.output)
    objects = output / "objects"
    output.mkdir(parents=True, exist_ok=True)
    objects.mkdir(exist_ok=True)

    source = sqlite3.connect(args.d1)
    snapshot_path = output / "legacy-d1.sqlite"
    snapshot = sqlite3.connect(snapshot_path)
    source.backup(snapshot)
    snapshot.close()
    source.close()

    database = sqlite3.connect(snapshot_path)
    payload = {table: rows(database, table) for table in TABLES}
    database.close()
    (output / "database.json").write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")

    r2 = sqlite3.connect(args.r2)
    r2.row_factory = sqlite3.Row
    manifest = []
    for item in r2.execute("SELECT key,blob_id,size,http_metadata FROM _mf_objects ORDER BY key"):
        blob_id = item["blob_id"]
        source_blob = Path(args.blobs) / blob_id
        if not source_blob.is_file():
            raise FileNotFoundError(f"Missing R2 blob {blob_id}")
        shutil.copy2(source_blob, objects / blob_id)
        manifest.append({
            "key": item["key"],
            "blobId": blob_id,
            "size": item["size"],
            "httpMetadata": item["http_metadata"],
        })
    r2.close()
    (output / "objects.json").write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")

    print(json.dumps({
        "orders": len(payload["orders"]),
        "orderFiles": len(payload["order_files"]),
        "feedback": len(payload["order_feedback"]),
        "objects": len(manifest),
    }))


if __name__ == "__main__":
    main()
