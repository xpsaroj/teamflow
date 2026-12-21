# Upload storage

SeaweedFS stores profile pictures and task attachments as private S3 objects. The API continues to authorize and serve uploads through the existing routes. PostgreSQL keeps filenames, sizes, project relationships, profile state and object keys. The `storage-data` volume contains the actual files and SeaweedFS metadata.

## Configure SeaweedFS

The bundled Docker service listens only on the internal `uploads` network. Set a separate bucket and credentials for each application environment. For production, use a random secret of at least 32 characters. The bundled service accepts letters, digits, underscores and hyphens in credentials, and grants read, write and list access to the configured bucket. Keep the storage service and its management ports private.

For a shared S3 service, give each application its own bucket and credentials. Set `OBJECT_STORAGE_ENDPOINT`, `OBJECT_STORAGE_BUCKET`, `OBJECT_STORAGE_REGION`, `OBJECT_STORAGE_ACCESS_KEY` and `OBJECT_STORAGE_SECRET_KEY` for an existing private bucket with read, write, list and delete permissions. The client uses path-style requests. Choose a bucket name with 3–63 lowercase letters, digits or internal hyphens. Use a Compose override for that deployment to remove the bundled service and its dependency from the API. Start PostgreSQL alone before migrating and make sure the API and worker can reach the endpoint. Changing these settings after the first upload requires moving all existing objects with their original keys.

## Upgrade an existing installation

Migration `0011_remove_legacy_uploads` removes the PostgreSQL file copies automatically. Allow time for a read of every object. The migration holds write locks on the upload tables during verification.

1. Build the new images, stop the API and worker, and take a coordinated backup of PostgreSQL and the bucket as described below. Keep writers stopped until the migration finishes.
2. Start PostgreSQL and storage. Run `make migrate` in development or `prod run --rm --no-deps server node dist/database/migrate.js` using the production function in the README.
3. The migration uploads files that lack object keys, reads every referenced object, checks attachment sizes, and compares any remaining PostgreSQL copies byte for byte. A missing object, unreadable file or mismatch stops verification and rolls back the database changes to the uploads. Restore the affected data from a trusted backup and rerun the command.
4. After verification, the migration clears the duplicate bytes, drops `user_avatars.image`, `task_attachment_contents` and `task_attachments.storage_key`, and requires both tables to have an `object_key`. Later runs skip the file scan.
5. Restart the application using the new images. Check known avatars and attachments and test a new upload and download before reopening traffic.

To roll back to an earlier schema, restore matching versions of the database, bucket and application together. PostgreSQL may reuse space internally before returning it to the host.

## Backups and recovery

For the bundled service, pause the API and workers, dump PostgreSQL and stop storage before taking a snapshot of the entire `storage-data` volume. Include both the filer metadata and volume files. Keep the bucket name and access configuration with the deployment secrets. Restart storage and wait for health checks before resuming writes. For a shared service, back up TeamFlow's bucket through the provider's snapshot or object-copy tools.

Restore into an isolated stack first. Restore PostgreSQL and the corresponding storage snapshot, run migrations, then download a known attachment and avatar through their authorized accounts. Compare the bytes before opening traffic. If the storage service is unavailable, file operations return HTTP 503.

## Object cleanup

New uploads have a committed database reservation before any object is written. Metadata points to the object only after its upload succeeds. Workers clean up unreferenced objects, including replacements, failed writes and records removed by cascade deletes. Cleanup starts after the reservation is at least an hour old and retries on storage errors. Keep the database and storage backups coordinated so a restore does not reintroduce references to objects that have since been collected.
