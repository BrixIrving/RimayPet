# Architecture Diagram

RimayPet is a TypeScript modular monolith delivered as a React PWA with managed services. This view describes the active B3 topology and distinguishes the optional Oracle publishing path.

## Application Architecture

<!-- mermaid-checked: no \n, no em-dash/en-dash, no {} in labels, subgraphs are id["label"], arrows are -->|"label"|, all subgraphs closed by end, ids unique -->
```mermaid
flowchart TD
    subgraph ClientLayer["Client"]
        UserNode["Pet owner"]
        BrowserNode["Web browser"]
    end
    subgraph WebLayer["Web delivery"]
        PwaNode["React PWA on Vercel"]
        RewriteNode["Vercel API rewrites"]
    end
    subgraph ApiLayer["Application"]
        ApiNode["Node.js 24 API on Render"]
        WorkerNode["Scheduled worker on GitHub Actions"]
    end
    subgraph DataLayer["Data and media"]
        NeonDb[("Neon PostgreSQL and PostGIS")]
        R2Bucket[("Cloudflare R2")]
    end
    subgraph DeliveryLayer["Build and delivery"]
        CiNode["GitHub Actions CI"]
        GhcrNode["GHCR Arm64 images"]
        OracleNode["Optional Oracle deployment"]
    end

    UserNode -->|"uses"| BrowserNode
    BrowserNode -->|"downloads"| PwaNode
    BrowserNode -->|"calls same origin routes"| RewriteNode
    RewriteNode -->|"HTTPS"| ApiNode
    ApiNode -->|"SQL and outbox events"| NeonDb
    ApiNode -->|"prepares signed URLs"| R2Bucket
    BrowserNode -->|"transfers media with signed URLs"| R2Bucket
    WorkerNode -->|"processes one scheduled pass"| NeonDb
    CiNode -->|"gates commit"| PwaNode
    CiNode -->|"gates commit"| ApiNode
    CiNode -->|"publishes"| GhcrNode
    GhcrNode -.->|"only when enabled"| OracleNode
```

### Technology Stack Summary

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| Web client | React, Vite, TypeScript | React 19.x in manifest; TypeScript 5.x | Installable social PWA |
| API and worker | Node.js, TypeScript, Express | Node.js 24 | REST, WebSocket, domain modules and event dispatch |
| Relational data | PostgreSQL, PostGIS | Effective Neon versions: [COMPLETAR] | Persistence and geospatial queries |
| Media storage | Cloudflare R2, S3-compatible API | Provider-managed | Images and video |
| CI and scheduled work | GitHub Actions | Provider-managed | Build checks and periodic worker execution |
| API hosting | Render | Plan and region: [COMPLETAR] | Docker web service |
| Web hosting | Vercel | Plan and region: [COMPLETAR] | Static PWA and rewrites |
| Container registry | GitHub Container Registry | Provider-managed | Arm64 images for optional Oracle path |

### Data Storage & External Services

The API and scheduled worker use PostgreSQL/PostGIS in Neon. The API prepares signed URLs through the S3-compatible adapter, and the browser transfers media directly to Cloudflare R2. GitHub Actions runs the worker every five minutes and uses simulated push delivery in the demo configuration. Vercel rewrites API and health routes to Render. The effective database, storage, and provider plans must be confirmed in their consoles.

### Key Architectural Decisions

- The application is a modular monolith with Clean Architecture boundaries and a shared PostgreSQL outbox.
- The worker is an ephemeral scheduled job, not a persistent service or real-time delivery guarantee.
- GHCR publication is configured, but Oracle deployment is conditional and is not the active B3 runtime.

## Component Relationships

<!-- mermaid-checked: no \n, no em-dash/en-dash, no {} in labels, subgraphs are id["label"], arrows are -->|"label"|, all subgraphs closed by end, ids unique -->
```mermaid
flowchart LR
    subgraph cPresentation["Presentation"]
        cJwt["JWT middleware"]
        cRate["Rate limit"]
        cRest["REST controllers"]
        cWs["WebSocket controller"]
    end
    subgraph cBusiness["Business modules"]
        cIdentity["Identity"]
        cProfiles["Profiles"]
        cPosts["Posts"]
        cMessages["Messaging"]
        cAlerts["Alerts"]
        cNotifications["Notifications"]
    end
    subgraph cShared["Shared application"]
        cOutbox["Outbox"]
        cUnit["Unit of work"]
    end
    subgraph cInfrastructure["Infrastructure"]
        cRepositories["PostgreSQL repositories"]
        cMedia["R2 media adapter"]
        cScheduledWorker["One-pass worker"]
    end
    cDatabase[("Neon PostgreSQL and PostGIS")]
    cBucket[("Cloudflare R2")]

    cJwt -->|"protects"| cRest
    cRate -->|"limits"| cRest
    cRest -->|"dispatches"| cIdentity
    cRest -->|"dispatches"| cProfiles
    cRest -->|"dispatches"| cPosts
    cRest -->|"dispatches"| cMessages
    cRest -->|"dispatches"| cAlerts
    cWs -->|"delivers messages"| cMessages
    cProfiles -->|"checks identity"| cIdentity
    cPosts -->|"uses profile facade"| cProfiles
    cMessages -->|"uses profile facade"| cProfiles
    cAlerts -->|"uses profile facade"| cProfiles
    cNotifications -->|"resolves recipients"| cProfiles
    cAlerts -->|"uses transaction"| cUnit
    cUnit -->|"writes event"| cOutbox
    cScheduledWorker -->|"dispatches pending events"| cOutbox
    cUnit -->|"uses"| cRepositories
    cOutbox -->|"persists through"| cRepositories
    cRepositories -->|"SQL and notifications"| cDatabase
    cMedia -->|"reads and writes"| cBucket
```

### Component Inventory

| Component | Layer | Type | Responsibility |
|---|---|---|---|
| JWT middleware and rate limit | Presentation | Middleware | Authenticate requests and limit request rates |
| REST controllers | Presentation | Controllers | Adapt HTTP requests to use cases |
| WebSocket controller | Presentation | Gateway | Authenticate and deliver real-time messages |
| Identity | Business | Module | Registration, sessions, tokens, roles and suspension |
| Profiles | Business | Module | Owners, pets and locations |
| Posts | Business | Module | Posts, media, follows and feed |
| Messaging | Business | Module | Conversations and messages |
| Alerts | Business | Module | Lost pet reports, sightings and status |
| Notifications | Business | Module | Consume events and prepare notifications |
| Outbox and unit of work | Shared | Application components | Persist events atomically and coordinate work |
| PostgreSQL repositories | Infrastructure | Adapter | Persist domain data in Neon |
| R2 media adapter | Infrastructure | Adapter | Store and retrieve media |
| Scheduled worker | Infrastructure | Process | Run one event-dispatch pass per Actions execution |
