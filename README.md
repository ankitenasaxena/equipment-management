# Sentinel Equipment Management System

An Express REST API and browser-based explorer for fictional Army, Navy and Air Force equipment. This local demo has no authentication. Use fictional data only.

## Run

Install Node.js 24 or later with npm. In this folder run

```sh
npm ci
npm start
```

Open the [API explorer](http://127.0.0.1:3001/). Choose a request, edit any input and select **Run request**. Changes persist. The **Add equipment** example creates an Army vehicle. **Update equipment** then uses its returned ID and sets its status to **In maintenance**. The companion dashboard reflects these changes when you return to its tab or refresh it.

See the [API reference](API.md) for sample JSON, curl commands and validation rules.

## Storage

Node's built-in `node:sqlite` driver initializes SQLite 3 automatically. Some Node versions print an experimental warning. The default database is `data/equipment.sqlite`. A new file gets 24 fictional items distributed evenly across three services and 48 maintenance records. Restarting the application keeps subsequent edits. Deleting equipment removes its service history.

The earlier demo schema upgrades at startup. An untouched sample set receives the three-service examples. Customized rows retain their data and receive editable branch assignments based on names and locations.

For an isolated session on macOS or Linux, run `DB_PATH=:memory: npm start`. The database lasts until the process exits. You can also set `DB_PATH` to a new file, `HOST` and `PORT` to change the default listener at `127.0.0.1:3001`, or `DASHBOARD_URL` to change the explorer's dashboard link from `http://localhost:3000`.

Run `npm test` for isolated API, validation, database and service history tests.
