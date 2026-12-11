# Database backup and recovery

The system stores all records in MongoDB (`lost_and_found` by default). This guide covers
taking backups, scheduling them, and restoring after data loss. It applies to a local
MongoDB server and to MongoDB Atlas (use the Atlas connection string wherever a URI is
expected).

## 1. Taking a backup (mongodump)

A logical backup is a directory of BSON files plus index metadata.

```bash
# Back up the whole database to a timestamped folder
mongodump \
  --uri="mongodb://127.0.0.1:27017/lost_and_found" \
  --out="backups/$(date +%Y%m%d-%H%M%S)"
```

For Atlas:

```bash
mongodump --uri="mongodb+srv://<user>:<password>@<cluster>/lost_and_found" --out=backups/atlas-$(date +%Y%m%d)
```

Useful options:

| Option | Purpose |
| --- | --- |
| `--gzip` | Compress each BSON file (`*.bson.gz`) |
| `--db=lost_and_found` | Limit the dump to this database |
| `--collection=items` | Back up a single collection |
| `--archive=backups/lf.gz --gzip` | Write a single archive file instead of a folder |

Uploads are not stored in MongoDB. Back them up together with the database:

```bash
tar -czf "backups/uploads-$(date +%Y%m%d).tar.gz" backend/uploads
```

## 2. Scheduling backups

Linux/macOS cron (daily at 02:00, keep 14 days):

```cron
0 2 * * * mongodump --uri="mongodb://127.0.0.1:27017/lost_and_found" --gzip --archive=/srv/backups/lf-$(date +\%F).gz && find /srv/backups -name 'lf-*.gz' -mtime +14 -delete
0 3 * * * tar -czf /srv/backups/uploads-$(date +\%F).tar.gz /srv/lost-and-found/backend/uploads
```

Windows Task Scheduler: create a daily task running
`"C:\Program Files\MongoDB\Server\7.0\bin\mongodump.exe" --uri="mongodb://127.0.0.1:27017/lost_and_found" --gzip --archive="D:\backups\lf-%DATE%.gz"`
with "Start in" set to a folder the account can write to.

Atlas: enable **Cloud Backup** in the cluster settings, or keep running `mongodump` against
the Atlas URI from a machine that can reach the cluster.

## 3. Restoring a backup (mongorestore)

Restore into the same database name (drops nothing by default — existing documents with the
same `_id` are replaced):

```bash
mongorestore \
  --uri="mongodb://127.0.0.1:27017" \
  --db=lost_and_found \
  --drop \
  "backups/20261209-020000/lost_and_found"
```

Restore from a gzipped archive:

```bash
mongorestore --uri="mongodb://127.0.0.1:27017" --gzip --archive=backups/lf-2026-12-09.gz --nsFrom='lost_and_found.*' --nsTo='lost_and_found_restore.*'
```

Restoring to a scratch database first (`lost_and_found_restore`) lets you verify the dump
before overwriting production. `--drop` deletes collections that exist in the target before
restoring; omit it to merge into existing data.

Restore uploads with `tar -xzf backups/uploads-YYYYMMDD.tar.gz -C /srv/lost-and-found`.

## 4. Verification checklist

1. `mongosh lost_and_found --eval 'db.stats().db'` — database exists.
2. Count core collections against the source:
   `db.users.countDocuments()`, `db.items.countDocuments()`, `db.claims.countDocuments()`,
   `db.returns.countDocuments()`.
3. Sign in with an administrator account and open `/admin/analytics`; totals and charts
   should match the pre-restore state.
4. Open a returned item detail page — the image must load from `uploads/items`.
5. Trigger a read/write (submit a feedback entry) to confirm the restored database is
   writable.

## 5. Recovery scenarios

| Scenario | Action |
| --- | --- |
| A single collection was damaged | `mongorestore --nsInclude='lost_and_found.items' <dump>` |
| Wrong data was written | restore into `lost_and_found_restore`, inspect, then copy documents back with `mongosh` |
| Full database loss | create an empty database, restore the newest dump, extract the matching uploads archive, restart the API |
| Moving to another server | `mongodump` on the old host, copy dump + uploads, `mongorestore` on the new host, update `MONGODB_URI` |

## 6. Things to remember

- Back up **MongoDB data and `backend/uploads` together**; a restored item record without its
  image file shows a broken image.
- `.env` files are not part of the dump. If `JWT_SECRET` changes after a restore, existing
  sessions are invalidated and users must sign in again.
- Encrypt backups at rest and keep them off the application server when possible.
- Test a restore at least once per term on a scratch database; an untested backup is only a
  hope.
