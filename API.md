# Equipment management REST API

Application 2 serves JSON under `http://127.0.0.1:3001/api`. You can also send requests from the [browser-based API explorer](http://127.0.0.1:3001/). Both interfaces use the same SQLite database.

Run the examples in order in a POSIX shell. Start with a fresh demo database or replace equipment ID `25` and maintenance ID `49` with the IDs returned by your POST requests. Use a different asset tag if `EQ-2001` already exists. The final two examples remove the demo records you created.

```sh
API=http://127.0.0.1:3001/api
```

## Request rules

- Use positive integer IDs. Send a JSON object with `Content-Type: application/json` for POST and PATCH. The body limit is 16 KB.
- POST requires the fields below unless marked optional. PATCH accepts one or more editable fields and preserves omitted values. Unknown or read-only fields produce a validation error.
- Use exact capitalization for branch, category, status and type. Enter calendar dates as `YYYY-MM-DD` without a time or time zone.

| Equipment field | Accepted values |
| --- | --- |
| `assetTag` | Unique, 1–30 ASCII letters, digits, hyphens or underscores. Start with a letter or digit. Tags are stored in uppercase. |
| `name`, `location` | Each must contain 1–100 characters after trimming. |
| `branch` | `Army`, `Navy`, `Air Force` |
| `category` | `Vehicles`, `Vessels`, `Aircraft`, `Communications`, `Power`, `Optics`, `Medical`, `Support` |
| `status` | `Available`, `In maintenance`, `Out of service` |
| `nextServiceDate` | Optional date. Defaults to `null`. Send `null` to clear the schedule. |

| Maintenance field | Accepted values |
| --- | --- |
| `equipmentId` | Numeric ID of an existing item. Required on creation and immutable afterward. |
| `serviceDate` | Date of completed work, no later than today on the server's local calendar. |
| `type` | `Inspection`, `Preventive`, `Repair` |
| `notes` | 1–500 characters after trimming. |

The server assigns each record an `id`. Maintenance responses include the current `equipmentName` and `assetTag`. Equipment responses include `lastServiceDate`, the latest date in the item's maintenance history or `null` if there is no history. Logging, editing or deleting work leaves `status` and `nextServiceDate` unchanged. Update those separately with an equipment PATCH.

## Equipment

### POST /api/equipment

```sh
curl -sS -X POST "$API/equipment" -H 'Content-Type: application/json' \
  -d '{"assetTag":"EQ-2001","name":"Comet Utility Vehicle","branch":"Army","category":"Vehicles","status":"Available","location":"Depot Beta"}'
```

`201 Created` with `Location: /api/equipment/25`

```json
{
  "id": 25, "assetTag": "EQ-2001", "name": "Comet Utility Vehicle",
  "branch": "Army", "category": "Vehicles", "status": "Available", "location": "Depot Beta",
  "nextServiceDate": null, "lastServiceDate": null
}
```

### GET /api/equipment

```sh
curl -sS "$API/equipment"
```

`200 OK` returns all items by descending ID. This excerpt shows the first item.

```json
[
  {
    "id": 25, "assetTag": "EQ-2001", "name": "Comet Utility Vehicle",
    "branch": "Army", "category": "Vehicles", "status": "Available", "location": "Depot Beta",
    "nextServiceDate": null, "lastServiceDate": null
  }
]
```

### PATCH /api/equipment/:id

```sh
curl -sS -X PATCH "$API/equipment/25" -H 'Content-Type: application/json' \
  -d '{"status":"In maintenance","nextServiceDate":"2027-03-15"}'
```

`200 OK`

```json
{
  "id": 25, "assetTag": "EQ-2001", "name": "Comet Utility Vehicle",
  "branch": "Army", "category": "Vehicles", "status": "In maintenance", "location": "Depot Beta",
  "nextServiceDate": "2027-03-15", "lastServiceDate": null
}
```

### GET /api/equipment/:id

```sh
curl -sS "$API/equipment/25"
```

`200 OK`

```json
{
  "id": 25, "assetTag": "EQ-2001", "name": "Comet Utility Vehicle",
  "branch": "Army", "category": "Vehicles", "status": "In maintenance", "location": "Depot Beta",
  "nextServiceDate": "2027-03-15", "lastServiceDate": null
}
```

## Maintenance

### POST /api/maintenance

```sh
curl -sS -X POST "$API/maintenance" -H 'Content-Type: application/json' \
  -d '{"equipmentId":25,"serviceDate":"2025-12-15","type":"Inspection","notes":"Checked exterior lights."}'
```

`201 Created`

```json
{
  "id": 49, "equipmentId": 25, "serviceDate": "2025-12-15",
  "type": "Inspection", "notes": "Checked exterior lights.",
  "equipmentName": "Comet Utility Vehicle", "assetTag": "EQ-2001"
}
```

Repeat `GET /api/equipment/25` to see `"lastServiceDate": "2025-12-15"`.

### GET /api/maintenance

Omit `equipmentId` for all records. The most recent service dates appear first, with higher record IDs first for ties. A filter with no matches returns `[]`.

```sh
curl -sS "$API/maintenance"
curl -sS "$API/maintenance?equipmentId=25"
```

`200 OK` for the filtered request

```json
[
  {
    "id": 49, "equipmentId": 25, "serviceDate": "2025-12-15",
    "type": "Inspection", "notes": "Checked exterior lights.",
    "equipmentName": "Comet Utility Vehicle", "assetTag": "EQ-2001"
  }
]
```

### PATCH /api/maintenance/:id

Use the maintenance record's ID in the path. You can edit `notes`, `type` and `serviceDate`.

```sh
curl -sS -X PATCH "$API/maintenance/49" -H 'Content-Type: application/json' \
  -d '{"notes":"Checked exterior lights and mirrors."}'
```

`200 OK`

```json
{
  "id": 49, "equipmentId": 25, "serviceDate": "2025-12-15",
  "type": "Inspection", "notes": "Checked exterior lights and mirrors.",
  "equipmentName": "Comet Utility Vehicle", "assetTag": "EQ-2001"
}
```

## Remove the example records

### DELETE /api/maintenance/:id

```sh
curl -i -X DELETE "$API/maintenance/49"
```

`204 No Content` has an empty body. The equipment remains in inventory. Removing its only maintenance record resets `lastServiceDate` to `null`.

### DELETE /api/equipment/:id

Deleting equipment permanently removes **all its maintenance records**.

```sh
curl -i -X DELETE "$API/equipment/25"
```

`204 No Content` has an empty body.

## Errors

Errors use one JSON field. For example, requesting the deleted item returns `404 Not Found`.

```sh
curl -i "$API/equipment/25"
```

```json
{"error":"Equipment not found."}
```

| HTTP status | Cause |
| --- | --- |
| 400 | Malformed JSON, invalid ID or invalid fields |
| 404 | Missing equipment, maintenance record or route |
| 409 | Asset tag already in use, regardless of case |
| 413 | Request body exceeds 16 KB |
| 415 | Missing or unsupported content type or encoding |
| 500 | Unexpected server error |
