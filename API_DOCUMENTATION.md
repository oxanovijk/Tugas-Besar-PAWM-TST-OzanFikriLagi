# JejakNusantara API Documentation

**Version:** `0.1.0`  
**Service:** JejakNusantara Core Service (Destination Catalog, Cultural Heritage Stories, Authentication & Favorites)  
**OpenAPI Specification:** `GET /api/openapi.json` (local alias `/openapi.json`)  
**Interactive Docs (Swagger UI):** `GET /api/docs` (local alias `/docs`)

---

## Table of Contents

1. [Overview & Architecture](#1-overview--architecture)
2. [Base URLs & Conventions](#2-base-urls--conventions)
3. [Authentication & Security](#3-authentication--security)
4. [Rate Limiting & Timeouts](#4-rate-limiting--timeouts)
5. [Data Models (Schemas)](#5-data-models-schemas)
6. [Endpoints Reference](#6-endpoints-reference)
   - [Health](#health)
     - [`GET /api/health`](#get-apihealth)
   - [Destinations & Cultural Stories (Public Catalog)](#destinations--cultural-stories-public-catalog)
     - [`GET /api/destinations`](#get-apidestinations)
     - [`GET /api/destinations/{destination_id}`](#get-apidestinationsdestination_id)
     - [`GET /api/cultural-stories/{story_id}`](#get-apicultural-storiesstory_id)
   - [Authentication (`Akun`)](#authentication-akun)
     - [`POST /api/auth/register`](#post-apiauthregister)
     - [`POST /api/auth/login`](#post-apiauthlogin)
     - [`GET /api/auth/me`](#get-apiauthme)
     - [`POST /api/auth/logout`](#post-apiauthlogout)
   - [Favorites (`Favorit`)](#favorites-favorit)
     - [`GET /api/me/favorites`](#get-apimefavorites)
     - [`PUT /api/me/favorites/{destination_id}`](#put-apimefavoritesdestination_id)
     - [`DELETE /api/me/favorites/{destination_id}`](#delete-apimefavoritesdestination_id)
7. [HTTP Status Codes & Error Handling](#7-http-status-codes--error-handling)
8. [Published Catalog](#8-published-catalog)
9. [Account Provisioning & Local Setup](#9-account-provisioning--local-setup)

---

## 1. Overview & Architecture

JejakNusantara is a RESTful microservice built with **FastAPI** and **SQLite**, fronted by an **Nginx** API gateway and exposed externally over **Cloudflare Tunnel**.

```mermaid
flowchart LR
    Client["Client (Mobile / Web / cURL)"] -->|HTTPS| CF["Cloudflare Tunnel"]
    CF -->|HTTP :80| GW["Nginx Gateway (Rate Limit: 10r/s, burst 20)"]
    GW -->|HTTP| Core["FastAPI core-service"]
    Core --> DB[("SQLite (jejaknusantara.sqlite3)")]
```

### Core Capabilities
- **Public Catalog:** Browse, search, and filter published tourism destinations and navigate many-to-many links to cultural heritage stories without authentication.
- **Session Authentication:** Email/password login backed by Argon2id password hashing and revocable JWT Bearer sessions.
- **Partner Access:** One revocable service credential per partner group for the partner catalog endpoint.
- **Personal Favorites:** Authenticated users can list, add, and remove published destinations in their personal favorites list.

---

## 2. Base URLs & Conventions

| Environment | Base URL | Notes |
| --- | --- | --- |
| **Local (Docker Compose Gateway)** | `http://127.0.0.1:8080` | Port controlled by `JEJAK_GATEWAY_PORT` (default `8080`) |
| **Local (Direct Uvicorn)** | `http://127.0.0.1:8000` | When running FastAPI directly without Nginx |
| **Production (Cloudflare Tunnel)** | `https://ozanfikrilagi.stei.fun` | HTTPS required for mobile client authentication |

### API Conventions
- **Media Type:** All request and response bodies use `application/json` (UTF-8), except `204 No Content` responses which have an empty body.
- **No Trailing Slash Redirects:** `redirect_slashes` is disabled (`False`). Calling `/api/destinations/` instead of `/api/destinations` returns `404 Not Found` rather than `307 Temporary Redirect`.
- **Published-Only Visibility:** Destinations and cultural stories have a `status` of either `'published'` or `'draft'`. All API endpoints exclusively expose `'published'` records. Requesting a `'draft'` record returns `404 Not Found`, identical to a nonexistent ID.
- **Deterministic Sorting:** Lists of destinations and favorites are ordered alphabetically (case-insensitive via `fold_text`) by `name`, then `id`. Related story lists are ordered by `title`, then `id`.

---

## 3. Authentication & Security

### Bearer Token Authentication
User endpoints require an `Authorization` header with the JWT Bearer token issued at registration or login.

```http
Authorization: Bearer <access_token>
```

| Property | Specification |
| --- | --- |
| **Token Format** | Compact JWT signed with HS256. Previously issued opaque sessions remain valid until revoked or expired. |
| **Token Storage** | Only the **SHA-256 hex digest** is persisted in `auth_sessions`; raw tokens are never stored server-side |
| **Session Lifetime** | `3600` seconds (1 hour) |
| **Multi-Session Support** | Multiple active sessions per account are allowed; `POST /api/auth/logout` revokes only the caller's token |
| **Password Hashing** | Argon2id (`memory_cost = 19 MiB`, `time_cost = 2`, `parallelism = 1`) |

### Partner API Key

`GET /api/partners/destinations` accepts the same `q`, `region`, and `category` filters and returns the same published destination summary list as the public catalog endpoint. Call it from your service with the `X-API-Key` header. Request the group's credential via the API Registry contact. An absent, invalid, or revoked key returns `401`. The operator can create and revoke one active key per group using `python -m jejaknusantara.partner_keys create <group>` and `python -m jejaknusantara.partner_keys revoke <group>`.

```bash
curl -fsS 'https://ozanfikrilagi.stei.fun/api/partners/destinations?q=lentera' \
  -H "X-API-Key: $JEJAK_PARTNER_API_KEY"
```

### Security Headers & Protections
- **`Cache-Control: no-store`:** Returned on every response (success and error) from `/api/auth/*` and `/api/me/favorites*` endpoints to prevent caching of sensitive data.
- **`WWW-Authenticate: Bearer`:** Included on all `401 Unauthorized` responses for session-protected endpoints.
- **Anti-Enumeration:** Login always performs an Argon2id verification (using a dummy hash if the email does not exist) and returns the same `401` message for both unknown emails and wrong passwords.
- Authentication validation errors return a generic `422` body. Submitted credentials are never echoed back.
- Registration issues a session for the new account. The CLI command `python -m jejaknusantara.create_user` remains available for provisioning demo accounts.

---

## 4. Rate Limiting & Timeouts

### Gateway Rate Limit (Nginx)
- **Limit:** `10 requests/second` globally across the gateway (`zone=jejak_api:1m`).
- **Burst:** Up to `20` queued/burst requests (`nodelay`).
- **Exceeded Response:** `429 Too Many Requests`.
- **Upstream Timeouts:** Connect timeout `3s`, read timeout `10s`.

### Authentication Attempt and Concurrency Limits
- Login and registration each allow **5 attempts** per normalized email within **5 minutes**.
  - Exceeding the limit returns `429 Too Many Requests` with a `Retry-After: <seconds>` header.
  - A successful login resets the attempt counter for that email.
- At most **2** password hashes or verifications run simultaneously across login and registration. Additional requests receive `429 Too Many Requests` with `Retry-After: 1`.

---

## 5. Data Models (Schemas)

### `HealthStatus`
| Field | Type | Constraints | Description |
| --- | --- | --- | --- |
| `status` | `string` | Literal `"ok"` | Service & database health indicator |

### `DestinationSummary`
| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Unique slug identifier (e.g., `"gedung-merdeka"`) |
| `name` | `string` | Display name of the destination |
| `region` | `string` | Region / locality name |
| `category` | `string` | Destination category (e.g., `"Alam"`, `"Budaya"`) |
| `description` | `string` | Short description of the destination |

### `StorySummary`
| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Unique slug identifier (e.g., `"langkah-bersejarah"`) |
| `title` | `string` | Title of the cultural story |
| `category` | `string` | Story category (e.g., `"Tradisi"`) |

### `DestinationDetail`
Extends `DestinationSummary` with:

| Field | Type | Constraints | Description |
| --- | --- | --- | --- |
| `latitude` | `number (float)` | `-90` to `90` | Geographic latitude |
| `longitude` | `number (float)` | `-180` to `180` | Geographic longitude |
| `visit_information` | `string` | — | Practical visitor information |
| `stories` | `StorySummary[]` | Published only | Related cultural stories, sorted by `title`, `id` |

### `StoryDetail`
Extends `StorySummary` with:

| Field | Type | Description |
| --- | --- | --- |
| `narrative` | `string` | Full text of the cultural story |
| `source` | `string` | Attribution or reference source |
| `destinations` | `DestinationSummary[]` | Related published destinations, sorted by `name`, `id` |

### `LoginRequest`
*Strict schema (`extra = "forbid"` — unexpected fields are rejected with `422`).*

| Field | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| `email` | `string` | Yes | Length `1..254` | Account email (trimmed & case-folded server-side) |
| `password` | `string` | Yes | Length `1..128` | Account password (never echoed in errors) |

### `Account`
| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | 32-character hexadecimal UUIDv4 |
| `email` | `string` | Normalized lowercase email address |
| `username` | `string` | Username chosen during registration. Omitted for accounts provisioned without one |

### `LoginResult`
| Field | Type | Description |
| --- | --- | --- |
| `access_token` | `string` | Signed JWT Bearer token |
| `token_type` | `string` | Always `"bearer"` |
| `expires_in` | `integer` | Token lifetime in seconds (`3600`) |
| `user` | `Account` | Authenticated user's profile |

---

## 6. Endpoints Reference

### Quick Reference Table

| Method | Endpoint | Auth | Tag | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/api/health` | Public | — | Health check & database connectivity probe |
| `GET` | `/api/destinations` | Public | — | List/search published destinations |
| `GET` | `/api/partners/destinations` | `X-API-Key` | `Mitra` | List/search published destinations for an authorized group |
| `GET` | `/api/destinations/{destination_id}` | Public | — | Get destination detail & related stories |
| `GET` | `/api/cultural-stories/{story_id}` | Public | — | Get cultural story detail & related destinations |
| `POST` | `/api/auth/register` | Public | `Akun` | Create an account and issue a Bearer session token |
| `POST` | `/api/auth/login` | Public | `Akun` | Authenticate and issue Bearer session token |
| `GET` | `/api/auth/me` | Bearer | `Akun` | Get authenticated user's profile |
| `POST` | `/api/auth/logout` | Bearer | `Akun` | Revoke current session token |
| `GET` | `/api/me/favorites` | Bearer | `Favorit` | List authenticated user's favorite destinations |
| `PUT` | `/api/me/favorites/{destination_id}` | Bearer | `Favorit` | Add a published destination to favorites |
| `DELETE` | `/api/me/favorites/{destination_id}` | Bearer | `Favorit` | Remove a destination from favorites |

---

### Health

#### `GET /api/health`
Verifies that the service is running and can read from the SQLite `destinations` table.

- **Authentication:** None

**Responses:**
- **`200 OK`**
  ```json
  {
    "status": "ok"
  }
  ```
- **`503 Service Unavailable`** — Database is unreachable or unreadable.
  ```json
  {
    "detail": "Database tidak tersedia"
  }
  ```

**Example:**
```bash
curl -fsS http://127.0.0.1:8080/api/health
```

---

### Destinations & Cultural Stories (Public Catalog)

#### `GET /api/destinations`
Returns all published destinations, optionally filtered by search keyword, region, and/or category.

- **Authentication:** None

**Query Parameters:**

| Parameter | Type | Required | Max Length | Matching Behavior |
| --- | --- | --- | --- | --- |
| `q` | `string` | No | `100` | Case-insensitive literal substring match against destination `name`, destination `description`, or any linked **published** story `title`. SQL wildcards (`%`, `_`) are treated as literal characters. Does not match across separate fields. |
| `region` | `string` | No | `100` | Case-insensitive exact match (after trimming whitespace) against `region`. |
| `category` | `string` | No | `100` | Case-insensitive exact match (after trimming whitespace) against `category`. |

All provided filters are combined with logical `AND`. Results are sorted by `name` (case-insensitive), then `id`.

**Responses:**
- **`200 OK`** — `DestinationSummary[]` (returns `[]` if no destinations match).
  ```json
  [
    {
      "id": "gedung-merdeka",
      "name": "Gedung Merdeka",
      "region": "Jawa Barat",
      "category": "Budaya",
      "description": "Tempat pembukaan Konferensi Asia Afrika 1955. Museum Konperensi Asia Afrika di gedung ini menyimpan dokumentasi konferensi dan diorama pembukaannya."
    }
  ]
  ```
- **`422 Unprocessable Entity`** — Any query parameter exceeds `100` characters.

**Examples:**
```bash
# List all published destinations
curl -fsS http://127.0.0.1:8080/api/destinations

# Search by related story title
curl -fsS 'http://127.0.0.1:8080/api/destinations?q=langkah%20bersejarah'

# Combine filters
curl -fsS 'http://127.0.0.1:8080/api/destinations?q=langkah%20bersejarah&region=Jawa%20Barat&category=Budaya'
```

---

#### `GET /api/destinations/{destination_id}`
Returns full details of a single published destination, including coordinates, visitor information, and summaries of linked published cultural stories.

- **Authentication:** None

**Path Parameters:**
| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `destination_id` | `string` | Yes | Destination slug ID (e.g., `gedung-merdeka`) |

**Responses:**
- **`200 OK`** — `DestinationDetail`
  ```json
  {
    "id": "gedung-merdeka",
    "name": "Gedung Merdeka",
    "region": "Jawa Barat",
    "category": "Budaya",
    "description": "Tempat pembukaan Konferensi Asia Afrika 1955. Museum Konperensi Asia Afrika di gedung ini menyimpan dokumentasi konferensi dan diorama pembukaannya.",
    "latitude": -6.921217,
    "longitude": 107.609178,
    "visit_information": "Jalan Asia Afrika No. 65, Braga, Kecamatan Sumur Bandung, Kota Bandung. Lihat jadwal dan reservasi melalui Museum Konperensi Asia Afrika.",
    "stories": [
      {
        "id": "langkah-bersejarah",
        "title": "Langkah Bersejarah di Jalan Asia Afrika",
        "category": "Sejarah"
      }
    ]
  }
  ```
- **`404 Not Found`** — Destination does not exist or has status `'draft'`.
  ```json
  {
    "detail": "Destinasi tidak ditemukan"
  }
  ```

**Example:**
```bash
curl -fsS http://127.0.0.1:8080/api/destinations/gedung-merdeka
```

---

#### `GET /api/cultural-stories/{story_id}`
Returns full details of a single published cultural story, including its narrative, source attribution, and linked published destinations.

- **Authentication:** None

**Path Parameters:**
| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `story_id` | `string` | Yes | Cultural story slug ID (e.g., `langkah-bersejarah`) |

**Responses:**
- **`200 OK`** — `StoryDetail`
  ```json
  {
    "id": "langkah-bersejarah",
    "title": "Langkah Bersejarah di Jalan Asia Afrika",
    "category": "Sejarah",
    "narrative": "Pada pagi 18 April 1955, delegasi berjalan dari Hotel Homann dan Hotel Preanger menuju Gedung Merdeka untuk menghadiri pembukaan Konferensi Asia Afrika. Warga Bandung menyambut mereka di sepanjang Jalan Asia Afrika. Perjalanan itu kemudian dikenal sebagai Langkah Bersejarah. Pada 24 April 2015, peringatan 60 tahun konferensi membuka rangkaian acara di Bandung dengan napak tilas dari Savoy Homann ke Gedung Merdeka.",
    "source": "Museum Konperensi Asia Afrika, Kementerian Luar Negeri — KAA 1955 dan peringatan 2015\nhttps://mkaa.kemlu.go.id/halaman/KAA-1955\nhttps://mkaa.kemlu.go.id/halaman/KTT-AA-2015",
    "destinations": [
      {
        "id": "gedung-merdeka",
        "name": "Gedung Merdeka",
        "region": "Jawa Barat",
        "category": "Budaya",
        "description": "Tempat pembukaan Konferensi Asia Afrika 1955. Museum Konperensi Asia Afrika di gedung ini menyimpan dokumentasi konferensi dan diorama pembukaannya."
      },
      {
        "id": "hotel-savoy-homann",
        "name": "Hotel Savoy Homann",
        "region": "Jawa Barat",
        "category": "Budaya",
        "description": "Hotel bersejarah yang menampung peserta Konferensi Asia Afrika 1955. Sebagian delegasi berjalan dari sini menuju Gedung Merdeka untuk menghadiri pembukaan."
      }
    ]
  }
  ```
- **`404 Not Found`** — Story does not exist or has status `'draft'`.
  ```json
  {
    "detail": "Cerita budaya tidak ditemukan"
  }
  ```

**Example:**
```bash
curl -fsS http://127.0.0.1:8080/api/cultural-stories/langkah-bersejarah
```

---

### Authentication (`Akun`)

#### `POST /api/auth/register`

Accepts a JSON body with `username`, `email`, and `password`. Usernames contain 3–32 ASCII letters, digits, dots, underscores, or hyphens. Username uniqueness is case-insensitive. The email must be valid and at most 254 characters. The password must contain 15–128 characters.

| Status | Response |
| --- | --- |
| `201 Created` | `LoginResult` with the new account, including its username |
| `409 Conflict` | An email or username already exists |
| `422 Unprocessable Entity` | Invalid registration data |
| `429 Too Many Requests` | Attempt or concurrency limit reached |

#### `POST /api/auth/login`
Authenticates a user with email and password and creates a new 1-hour Bearer session.

- **Authentication:** None
- **Response Headers (all outcomes):** `Cache-Control: no-store`

**Request Body (`LoginRequest`):**
```json
{
  "email": "demo@example.test",
  "password": "your-15-to-128-char-password"
}
```

**Responses:**
- **`200 OK`** — `LoginResult`
  ```json
  {
    "access_token": "<signed-jwt>",
    "token_type": "bearer",
    "expires_in": 3600,
    "user": {
      "id": "8f14e45fceea167a5a36dedd4bea2543",
      "email": "demo@example.test"
    }
  }
  ```
- **`401 Unauthorized`** — Incorrect password or unknown email.
  ```json
  {
    "detail": "Email atau kata sandi salah."
  }
  ```
- **`422 Unprocessable Entity`** — Malformed JSON, missing/extra fields, or invalid field lengths. Input values are redacted.
  ```json
  {
    "detail": "Data login tidak valid."
  }
  ```
- **`429 Too Many Requests`** — Exceeded 5 attempts in 5 minutes for this email, or server Argon2 concurrency limit (2) reached. Includes `Retry-After: <seconds>` header.
  ```json
  {
    "detail": "Terlalu banyak percobaan. Coba lagi nanti."
  }
  ```

**Example:**
```bash
curl -fsS -X POST http://127.0.0.1:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@example.test","password":"your-secure-passphrase"}'
```

---

#### `GET /api/auth/me`
Returns the profile of the currently authenticated account.

- **Authentication:** Bearer Token required
- **Response Headers:** `Cache-Control: no-store`

**Responses:**
- **`200 OK`** — `Account`
  ```json
  {
    "id": "8f14e45fceea167a5a36dedd4bea2543",
    "email": "demo@example.test"
  }
  ```
- **`401 Unauthorized`** — Missing, malformed, revoked, or expired token. Includes `WWW-Authenticate: Bearer`.
  ```json
  {
    "detail": "Sesi tidak valid atau sudah berakhir."
  }
  ```

**Example:**
```bash
curl -fsS http://127.0.0.1:8080/api/auth/me \
  -H "Authorization: Bearer <access_token>"
```

---

#### `POST /api/auth/logout`
Revokes the active session associated with the provided Bearer token. Other active sessions belonging to the same user remain valid.

- **Authentication:** Bearer Token required
- **Response Headers:** `Cache-Control: no-store`

**Responses:**
- **`204 No Content`** — Session successfully revoked. Empty body.
- **`401 Unauthorized`** — Missing, malformed, already-revoked, or expired token. Includes `WWW-Authenticate: Bearer`.
  ```json
  {
    "detail": "Sesi tidak valid atau sudah berakhir."
  }
  ```

**Example:**
```bash
curl -i -X POST http://127.0.0.1:8080/api/auth/logout \
  -H "Authorization: Bearer <access_token>"
```

---

### Favorites (`Favorit`)

#### `GET /api/me/favorites`
Returns the authenticated user's saved **published** destinations, ordered by `name` (case-insensitive), then `id`. If a previously favorited destination is later changed to `'draft'`, it is automatically omitted from this list.

- **Authentication:** Bearer Token required
- **Response Headers:** `Cache-Control: no-store`

**Responses:**
- **`200 OK`** — `DestinationSummary[]`
  ```json
  [
    {
      "id": "gedung-merdeka",
      "name": "Gedung Merdeka",
      "region": "Jawa Barat",
      "category": "Budaya",
      "description": "Tempat pembukaan Konferensi Asia Afrika 1955. Museum Konperensi Asia Afrika di gedung ini menyimpan dokumentasi konferensi dan diorama pembukaannya."
    }
  ]
  ```
- **`401 Unauthorized`** — Missing or invalid session token. Includes `WWW-Authenticate: Bearer`.
  ```json
  {
    "detail": "Sesi tidak valid atau sudah berakhir."
  }
  ```

**Example:**
```bash
curl -fsS http://127.0.0.1:8080/api/me/favorites \
  -H "Authorization: Bearer <access_token>"
```

---

#### `PUT /api/me/favorites/{destination_id}`
Adds a published destination to the authenticated user's favorites. This operation is **idempotent** — calling it multiple times for an already-favorited published destination still returns `204 No Content` without creating duplicates.

- **Authentication:** Bearer Token required
- **Response Headers:** `Cache-Control: no-store`

**Path Parameters:**
| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `destination_id` | `string` | Yes | Published destination slug ID |

**Responses:**
- **`204 No Content`** — Destination saved to favorites (or already present). Empty body.
- **`401 Unauthorized`** — Missing or invalid session token. Includes `WWW-Authenticate: Bearer`.
  ```json
  {
    "detail": "Sesi tidak valid atau sudah berakhir."
  }
  ```
- **`404 Not Found`** — Destination does not exist or has status `'draft'`.
  ```json
  {
    "detail": "Destinasi tidak ditemukan"
  }
  ```

**Example:**
```bash
curl -i -X PUT http://127.0.0.1:8080/api/me/favorites/gedung-merdeka \
  -H "Authorization: Bearer <access_token>"
```

---

#### `DELETE /api/me/favorites/{destination_id}`
Removes a destination from the authenticated user's favorites. This operation is **idempotent** — it returns `204 No Content` even if the destination was not in the user's favorites, does not exist, or has been unpublished (`'draft'`).

- **Authentication:** Bearer Token required
- **Response Headers:** `Cache-Control: no-store`

**Path Parameters:**
| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `destination_id` | `string` | Yes | Destination slug ID to remove |

**Responses:**
- **`204 No Content`** — Destination removed from favorites (or was not present). Empty body.
- **`401 Unauthorized`** — Missing or invalid session token. Includes `WWW-Authenticate: Bearer`.
  ```json
  {
    "detail": "Sesi tidak valid atau sudah berakhir."
  }
  ```

**Example:**
```bash
curl -i -X DELETE http://127.0.0.1:8080/api/me/favorites/gedung-merdeka \
  -H "Authorization: Bearer <access_token>"
```

---

## 7. HTTP Status Codes & Error Handling

| Status Code | Meaning | When It Occurs |
| --- | --- | --- |
| `200 OK` | Success | Successful `GET` requests and `POST /api/auth/login` |
| `201 Created` | Account created | Successful `POST /api/auth/register` |
| `204 No Content` | Success (no body) | Successful `POST /api/auth/logout`, `PUT /api/me/favorites/{id}`, `DELETE /api/me/favorites/{id}` |
| `401 Unauthorized` | Authentication failed | Invalid login credentials, or missing/malformed/expired/revoked Bearer token |
| `404 Not Found` | Resource not found | Nonexistent or `'draft'` destination/story, or trailing-slash route mismatch |
| `409 Conflict` | Account identifier is in use | Duplicate email or username on registration |
| `422 Unprocessable Entity` | Validation error | Invalid query parameters or invalid authentication payload |
| `429 Too Many Requests` | Rate limited | Nginx gateway limit (`10r/s`, burst `20`), login attempt limit (`5 / 5 min`), or Argon2 concurrency cap (`2`) |
| `503 Service Unavailable` | Service unhealthy | SQLite database cannot be read on `GET /api/health` |

### Standard Error Format
Most errors return a JSON object with a `detail` string:
```json
{
  "detail": "Destinasi tidak ditemukan"
}
```
Catalog validation errors return FastAPI's standard validation array. The following example shows an overlong search query.
```json
{
  "detail": [
    {
      "type": "string_too_long",
      "loc": ["query", "q"],
      "msg": "String should have at most 100 characters",
      "input": "...",
      "ctx": { "max_length": 100 }
    }
  ]
}
```

---

## 8. Published Catalog

The publication commands load ten nature destinations and eight cultural destinations. Destinations and stories with status `draft` are omitted from lists and return `404` on their detail endpoints.

---

## 9. Account Provisioning & Local Setup

### Publish the Catalog (Docker Compose)
```bash
docker compose up -d --build --wait
docker compose exec -T core-service python -m jejaknusantara.publish_cultural_catalog
docker compose exec -T core-service python -m jejaknusantara.publish_nature_catalog
```

### Create a Test User Account (Interactive Terminal Required)
```bash
docker compose exec core-service python -m jejaknusantara.create_user
```
**Account Validation Rules:**
- **Email:** Valid format (`[^\s@]+@[^\s@]+\.[^\s@]+`), max `254` characters, unique (case-insensitive).
- **Password:** Between `15` and `128` characters.

### Database Schema Overview
```mermaid
erDiagram
    destinations ||--o{ destination_stories : "linked to"
    cultural_stories ||--o{ destination_stories : "linked to"
    auth_users ||--o{ auth_sessions : "has"
    auth_users ||--o{ user_favorites : "saves"
    destinations ||--o{ user_favorites : "favorited by"

    destinations {
        TEXT id PK
        TEXT name
        TEXT region
        TEXT category
        TEXT description
        REAL latitude
        REAL longitude
        TEXT visit_information
        TEXT status
    }
    cultural_stories {
        TEXT id PK
        TEXT title
        TEXT category
        TEXT narrative
        TEXT source
        TEXT status
    }
    destination_stories {
        TEXT destination_id PK,FK
        TEXT story_id PK,FK
    }
    auth_users {
        TEXT id PK
        TEXT email UK
        TEXT password_hash
        TEXT username UK
    }
    auth_sessions {
        TEXT token_hash PK
        TEXT user_id FK
        INTEGER expires_at
    }
    auth_attempts {
        TEXT email_key PK
        INTEGER attempts
        INTEGER reset_at
    }
    user_favorites {
        TEXT user_id PK,FK
        TEXT destination_id PK,FK
    }
```
