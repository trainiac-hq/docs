<p align="center">
  <img src=".github/banner.png" alt="Trainiac: docs for the Trainiac API and MCP server" width="100%">
</p>

Live train data, free, as typed JSON. Ask for a station's departures, plan
a journey, find where a train is right now, or see today's delays and
cancellations. It answers for every train in Great Britain, from Network
Rail's open feeds and National Rail's Darwin forecasts, and for Caltrain and
BART in the San Francisco Bay Area, if you
[add `network=bay_area`](#the-san-francisco-bay-area). The
[MCP server](#use-it-from-an-ai-mcp) can tell you about the London Underground
too. [Where it answers for](#where-it-answers-for) has the whole list.

No sign-up, no API keys. Everything is a `GET`, and it works straight from a
browser (CORS is open).

**For personal, non-commercial projects only.** Hobby apps, home dashboards,
learning and research are all welcome; anything commercial isn't. See the
[terms of use](#terms-of-use).

```sh
curl 'https://api.traini.ac/v1/departures/PAD?limit=5'   # next trains from Paddington
curl 'https://api.traini.ac/v1/journey/PAD/RDG'          # Paddington to Reading
curl 'https://api.traini.ac/v1/train?headcode=1A23'      # where is 1A23?
```

**Writing TypeScript?** Every answer has a published type. Copy
[`v1.d.ts`](v1.d.ts), or generate your own from
[`openapi.v1.json`](openapi.v1.json) (OpenAPI 3.1).

**Using it with an AI?** The same data is an [MCP server](#use-it-from-an-ai-mcp).
In Claude Code it's one line:
`claude mcp add --transport http trainiac https://api.traini.ac/mcp`

**Coming from `/api`?** It's [legacy](#legacy-api) and will go away.
[MIGRATING.md](MIGRATING.md) maps every field to its `/v1` home.

## What you can ask

Base URL: `https://api.traini.ac`. `GET /v1` lists everything as JSON.

| Ask for | Endpoint |
| --- | --- |
| The departure board at a station | [`/v1/departures/{station}`](#departures) |
| Trains from A to B, with changes | [`/v1/journey/{from}/{to}`](#journey) |
| Where one train is right now, or whether it's cancelled | [`/v1/train?headcode=…`](#train) |
| A station's code from its name | [`/v1/stations?q=…`](#station-search) |
| What actually ran at a station in the last 3 hours | [`/v1/stations/{station}/activity`](#station-activity) |
| The worst delays right now | [`/v1/delays`](#delays) |
| Today's cancellations, with reasons | [`/v1/cancellations`](#cancellations) |
| Today's headline numbers | [`/v1/summary`](#summary) |
| Whether the data is fresh right now | [`/v1/status`](#status) |
| Every train of a network, kept up to date on a page | [`/v1/stream`](#stream) |

### Where it answers for

| Place | How to ask | What's there |
| --- | --- | --- |
| Great Britain | `network=gb`, or leave it out | Every National Rail train, and freight and empty trains too |
| San Francisco Bay Area | `network=bay_area` | Caltrain and BART. [How it's different](#the-san-francisco-bay-area) |
| London Underground | The MCP server's `tube_` tools | The Tube's live trains, how each line is running, and ways between its stations. There's nothing for it under `/v1` |

The [map at traini.ac](https://traini.ac) and the Trainiac app cover more
places than the API does. They also have New York, Boston, Denmark, Finland
and Amtrak, and Muni, VTA, SMART and the Capitol Corridor in the Bay Area.
The API and the MCP server don't answer for any of those yet, so asking for
one of them is a `400`.

### Four things worth knowing

1. **Switch on `type`.** Every answer, and every value that can be one of
   several things, says which it is in a `type` field. TypeScript narrows
   on it.
2. **Every key is always there.** `null` means the thing doesn't exist (a
   train that hasn't been given an id yet), never "we don't know": not
   knowing is its own `type`, like `{"type": "no_information"}`.
3. **Stations can be written however you like:** a code (`PAD`), a name
   (`London Paddington`, percent-encoded in a path) or a group (`London`).
   Answers always use proper names: London Paddington, not PADDINGTON LONDON.
4. **Times are UK time, with the offset**, like `2026-10-05T14:26:00+01:00`
   (Bay Area time when you ask about the Bay Area). When you send a time,
   use `HH:MM`. Dates are `YYYY-MM-DD`. Delays are in minutes, and negative
   means early.

## Every answer looks the same

```ts
type Answer<Request, Data> =
  | { type: "ok"; request: Request; data: Data; generated_at: string; live_data: LiveData } // HTTP 200
  | { type: "error"; error: ApiError };                                                      // HTTP 4xx/5xx
```

`request` is what we took your arguments to mean, with defaults filled in.
Check it: a name becomes one specific station (or a group), and this is
where you see which.

```json
"request": {
  "station": { "query": "London", "resolution": { "type": "group", "name": "London Terminals",
    "stations": [ { "crs": "PAD", "name": "London Paddington" }, { "crs": "KGX", "name": "London Kings Cross" }, … ] } },
  "calling_at": null, "from_time": null, "to_time": null, "limit": 15, "network": "gb"
}
```

`data` can be an empty list. Empty means "no trains". A station we couldn't
work out is an error, never an empty list.

`live_data` says whether the feeds behind the answer are arriving. When some
aren't, it says which, and what that costs you in a sentence you can show.

```ts
type LiveData =
  | { type: "arriving" }                         // all of them are
  | { type: "impaired"; feeds: LiveDataFeed[] }  // these can't be relied on
  | { type: "unknown" };                         // nobody could check

type LiveDataFeed = {
  id: string;                 // "darwin", "trust", "td", "vstp", "511:CT"
  name: string;               // "National Rail forecasts"
  condition: "stopped" | "frozen" | "unmatched" | "behind" | "recovering" | "unknown";
  last_heard: string | null;  // UTC. null when nobody knows
  affects: string;            // "Expected times, platforms and delay reasons may be missing or out of date."
};
```

## The building blocks

These appear all over. The full set, with every endpoint's request and
data, is [`v1.d.ts`](v1.d.ts).

```ts
type Station = { crs: string; name: string };

/** Somewhere a train is or calls. Junctions and sidings have no code. */
type Place =
  | { type: "station"; crs: string; name: string }
  | { type: "location"; name: string };

type Operator = { code: string; name: string | null }; // { "code": "GW", "name": "Great Western Railway" }

type ServiceClass = "passenger" | "bus" | "freight" | "ship" | "trip" | "empty_stock" | "unknown";

/** A timetabled time and what is known about it. */
type Time = {
  scheduled: string;
  estimate: Estimate;
  delay_minutes: number | null; // when the estimate has a time; negative is early
};

type Estimate =
  | { type: "actual"; at: string }                                      // it has happened
  | { type: "forecast"; at: string;                                     // expected then
      source: "darwin" | "live_report" | "trip_update" }                // trip_update: the Bay Area's
  | { type: "delayed_no_estimate" }                                     // late, nobody can say how late
  | { type: "no_information" }                                          // nothing live yet: not "on time"
  | { type: "cancelled" };                                              // won't happen

type Platform =
  | { type: "known"; number: string; source: "actual" | "forecast" | "timetable" } // "4A" is a platform
  | { type: "withheld" }                                                           // not to be shown yet
  | { type: "unknown" };

type Train = {
  id: string | null;      // TRUST id, e.g. 671L50MK02. null until the train is activated
  uid: string | null;     // timetable uid, e.g. GW001
  headcode: string;       // e.g. 1L50. These repeat across the country
  operator: Operator | null;
};
```

A `forecast` from `darwin` is National Rail's prediction, the best there is
before a train leaves. One from `live_report` is how late the train was when
it was last reported, carried forward. A `timetable` platform is planned
only, and often wrong at big stations.

`cancelled` is about that one time. A train can run and leave out some of
its stops, so read the `estimate` of each stop you show. To ask about the
whole train, use [Train](#train).

## Stations

Anywhere you give a station (in a path, or as `calling_at` or `via`) you can use:

- a **code**: `PAD`, `KGX`, `HDM`
- a **name**, in any word order: `London Paddington`, `paddington`,
  `Haddenham & Thame Parkway` (in a path: `Haddenham%20%26%20Thame%20Parkway`)
- a **town**, which means all of its stations: `London`, `Cardiff`, `Liverpool`

Exact codes win, then exact names, then the busiest match, so `Paddington`
means the main station rather than the Elizabeth line platforms. If a name
really is ambiguous (`ashford`), you get a `station_ambiguous` error with
candidates instead of a guess.

```ts
type StationArgument = { query: string; resolution: Resolution };
type Resolution =
  | { type: "station"; crs: string; name: string }
  | { type: "group"; name: string; stations: Station[] };
```

## The San Francisco Bay Area

Every endpoint but [Status](#status) also answers for Caltrain and BART. Add
`network=bay_area` to the query:

```sh
curl 'https://api.traini.ac/v1/departures/Millbrae?network=bay_area'
curl 'https://api.traini.ac/v1/journey/Palo%20Alto/Powell%20Street?network=bay_area'
curl 'https://api.traini.ac/v1/train?headcode=101&network=bay_area'
curl 'https://api.traini.ac/v1/stations?q=mission&network=bay_area'
```

Leave it out, or send `network=gb`, for Great Britain. The answers have the
same shapes, with a few differences:

- **Stations** have codes like `CT:PLACE_MLBR` (Millbrae) or `BA:901509`
  (16th Street / Mission). Send a name or a code; `/v1/stations?q=` finds
  codes. Where Caltrain and BART share a station, it's one station.
- **Trains** are found by Caltrain's train number (`headcode=101`) or by
  their `train_id`, like `CT:101`. BART's trains have no number, so their
  `headcode` is empty: use the `train_id` an answer gives you.
- **Times** are Bay Area time, like `2026-03-02T08:21:00-08:00`. Live times
  come from the railways' GTFS Realtime trip updates, so a forecast's
  `source` is `trip_update`. A time that had already passed when the train
  was last heard of is `actual`.
- **Platforms** are the timetable's.
- **What the Bay Area's feeds don't say is empty:** there's no coach count
  or formation, and a cancellation's `reason` is `null`. A cancelled train's
  `since` is when the railway last said so.
- **A train's `origin` and `destination`** are the timetable's, even when it
  won't call there today.
- **Journeys** can change between Caltrain and BART (at Millbrae) and
  between BART lines, up to `max_changes`.

If the Bay Area's feeds are down, you get a `503` with
`{"type": "network_unavailable"}`. Any `network` but `gb` and `bay_area` is a
`400` `invalid_parameter`. Muni, VTA, SMART and the Capitol Corridor are on
the map at traini.ac, but the API doesn't have them.

Bay Area data is provided by [511.org](https://511.org/open-data).

## Endpoints

### Departures

`GET /v1/departures/{station}`. The live departure board. 3 units.

| Parameter | Default | Meaning |
| --- | --- | --- |
| `limit` | 15 | 1–100 |
| `from_time` | now | Only trains leaving at or after this time |
| `to_time` | — | Only trains leaving at or before this time |
| `calling_at` | — | Only trains that set down here later on |
| `network` | `gb` | `gb`, or `bay_area` for [the Bay Area](#the-san-francisco-bay-area) |

Late trains stay on the board until their *expected* time passes. A train that
only sets down here isn't on it, and neither is one that only the timetable has
cancelled. A train's calling points are the later stops where it sets down.

`departs` is `cancelled` when the train won't leave this station, and a
calling point is `cancelled` when the train won't stop there. Each says so
for itself. A train that leaves here can still miss its last few stops, and
its `destination` is then where it now ends. A train that's cancelled here
can start further along, so it may still make its later stops. Its `origin`
and `destination` are the timetable's.

```ts
type Departure = {
  train: Train;
  service_class: ServiceClass;
  origin: Place;                         // where it starts today
  destination: Place;                    // where it ends today
  via: Place[];                          // which way round it goes, when it starts and ends here
  station: Place;                        // where it leaves from: a town has several
  departs: Time;                         // from there
  platform: Platform;
  calling_points: { station: Place; time: Time; platform: Platform }[]; // later stops, cancelled ones too
  destination_arrival: string | null;    // booked arrival at its destination
  coaches: number | null;                // from Darwin, when it says
  formation_changes: ({ type: "divides"; at: Place } | { type: "joins"; at: Place })[];
  formed_from: { headcode: string; origin: Place; expected_arrival: string | null } | null;
  delay_reason: string | null;
  advertised: boolean;                   // false: Darwin asks for this stop to be kept off boards
};
```

<details>
<summary><b>Example</b></summary>

<br>

```sh
curl 'https://api.traini.ac/v1/departures/Crewe?calling_at=MAN&limit=1'
```

```json
{
  "type": "ok",
  "request": {
    "station": { "query": "Crewe", "resolution": { "type": "station", "crs": "CRE", "name": "Crewe" } },
    "calling_at": { "query": "MAN", "resolution": { "type": "station", "crs": "MAN", "name": "Manchester Piccadilly" } },
    "from_time": null, "to_time": null, "limit": 1, "network": "gb"
  },
  "data": [
    {
      "train": { "id": "791W60MP29", "uid": "G38988", "headcode": "1W60",
                 "operator": { "code": "AW", "name": "Transport for Wales" } },
      "service_class": "passenger",
      "origin": { "type": "station", "crs": "SWA", "name": "Swansea" },
      "destination": { "type": "station", "crs": "MAN", "name": "Manchester Piccadilly" },
      "via": [],
      "station": { "type": "station", "crs": "CRE", "name": "Crewe" },
      "departs": {
        "scheduled": "2026-11-29T18:30:00+00:00",
        "estimate": { "type": "forecast", "at": "2026-11-29T18:44:00+00:00", "source": "darwin" },
        "delay_minutes": 14
      },
      "platform": { "type": "known", "number": "6", "source": "forecast" },
      "calling_points": [
        { "station": { "type": "station", "crs": "WML", "name": "Wilmslow" },
          "time": { "scheduled": "2026-11-29T18:48:00+00:00",
                    "estimate": { "type": "forecast", "at": "2026-11-29T19:01:00+00:00", "source": "darwin" },
                    "delay_minutes": 13 },
          "platform": { "type": "known", "number": "3", "source": "forecast" } },
        …
      ],
      "destination_arrival": "2026-11-29T19:14:00+00:00",
      "coaches": 5,
      "formation_changes": [],
      "formed_from": null,
      "delay_reason": "This train has been delayed by train crew being delayed",
      "advertised": true
    }
  ],
  "generated_at": "2026-11-29T18:32:32+00:00",
  "live_data": { "type": "arriving" }
}
```

</details>

### Journey

`GET /v1/journey/{from}/{to}`. Trains between two stations over the next 24
hours, including ones with changes, in departure order. Connections are checked
against live running. 5 units, or 2 with `max_changes=0`.

Trains that only set down at `from`, or only pick up at `to`, aren't listed. A
direct train that won't leave `from`, or won't get to `to`, stays in the list
with both its times `cancelled`, unless only the timetable has cancelled it. A
journey with changes is left out when any of its trains won't make the stops it
needs.

Some changes are on foot, such as King's Cross to St Pancras. The next leg's
`from` is then another station than the last leg's `to`, and there's time to walk
between them. Where no train goes all the way from `from` to `to`, a journey can
start or end at the station next door if that's much better, so show each leg's
own stations.

| Parameter | Default | Meaning |
| --- | --- | --- |
| `via` | — | Only journeys by way of this station, whether you change there or stay on the train |
| `limit` | 10 | 1–100 options |
| `max_changes` | 8 | 0–8. `0` means direct trains only |
| `min_interchange_min` | 5 | 1–60. The least time to allow for a change |
| `from_time` / `to_time` | now / — | When to leave, UK time |
| `network` | `gb` | `gb`, or `bay_area` for [the Bay Area](#the-san-francisco-bay-area) |

```ts
type Journey =
  | { type: "direct"; departs: Time; arrives: Time; duration_minutes: number; leg: Leg }
  | { type: "with_changes"; departs: Time; arrives: Time; duration_minutes: number;
      legs: Leg[]; connections: Connection[] }; // connections[i] joins legs[i] to legs[i + 1]

type Leg = {
  train: Train;
  service_class: ServiceClass;
  from: Place;
  departs: Time;
  departure_platform: Platform;
  to: Place;
  arrives: Time;
  arrival_platform: Platform;
  coaches: number | null;
};

type Connection = {
  at: Place;
  minutes: number;                          // timetabled time to change
  outlook: "safe" | "at_risk" | "unknown";  // at_risk: live running eats into the change
};
```

<details>
<summary><b>Example</b></summary>

<br>

```json
{
  "type": "direct",
  "departs": { "scheduled": "2026-11-29T18:30:00+00:00",
               "estimate": { "type": "forecast", "at": "2026-11-29T18:44:00+00:00", "source": "darwin" },
               "delay_minutes": 14 },
  "arrives": { "scheduled": "2026-11-29T19:14:00+00:00",
               "estimate": { "type": "forecast", "at": "2026-11-29T19:19:00+00:00", "source": "darwin" },
               "delay_minutes": 5 },
  "duration_minutes": 44,
  "leg": {
    "train": { "id": "791W60MP29", "uid": "G38988", "headcode": "1W60",
               "operator": { "code": "AW", "name": "Transport for Wales" } },
    "service_class": "passenger",
    "from": { "type": "station", "crs": "CRE", "name": "Crewe" },
    "departs": { … },
    "departure_platform": { "type": "known", "number": "6", "source": "forecast" },
    "to": { "type": "station", "crs": "MAN", "name": "Manchester Piccadilly" },
    "arrives": { … },
    "arrival_platform": { "type": "known", "number": "8", "source": "forecast" },
    "coaches": 5
  }
}
```

A journey with changes has `legs` and `connections` instead of `leg`:

```json
"connections": [ { "at": { "type": "station", "crs": "SWI", "name": "Swindon" }, "minutes": 5, "outlook": "at_risk" } ]
```

</details>

### Train

`GET /v1/train?headcode=1A23` or `GET /v1/train?train_id=171A23MN16`.
Where one train is right now, or when and why it was cancelled. 1 unit.

| Parameter | Meaning |
| --- | --- |
| `headcode` | The four-character train number, e.g. `1A23` |
| `train_id` | The exact id from a departure, journey or cancellation. Never ambiguous |
| `operator`, `origin`, `destination` | Narrow a headcode down |
| `date` | The day it runs, `YYYY-MM-DD`. Defaults to the last 12 hours and the next 12 |
| `network` | `gb` (the default), or `bay_area` for [the Bay Area](#the-san-francisco-bay-area) |

You need `headcode` or `train_id`. Headcodes repeat, so a headcode alone
can return up to ten trains, most recently seen first. A train that hasn't
been seen yet, like most cancelled ones, only comes back when no other with
its headcode has been. To be sure of it, ask for its `train_id`. If it hasn't
one yet, narrow the headcode down.

```ts
type TrainRun = {
  train: Train;
  run_date: string;
  origin: Place | null;        // where it starts and ends today
  destination: Place | null;   // null when no timetable matched (some freight)
  progress:
    | { type: "not_started"; activated: boolean; departs: string; arrives: string | null }
    | { type: "running"; last_report: Report }
    | { type: "finished"; last_report: Report }
    | { type: "unknown"; last_report: Report } // it should have been reported again, and hasn't been
    | { type: "cancelled";             // it won't make any of the stops it had left
        since: string | null;          // when the railway said so. null when only the timetable has
        reason: string | null;         // in plain English. null when the railway hasn't said why
        planned: boolean;              // the timetable cancelled it beforehand
        departs: string | null;        // its booked times. null when no timetable matched
        arrives: string | null;
        last_report: Report | null };  // null when it was never seen
};

type Report = {                     // TRUST's or Darwin's, whichever is later
  location: Place | null;
  at: string;
  event: "arrival" | "departure";   // a train passing through is reported as a departure
  delay_minutes: number | null;     // null off its route, where nobody says how late it is
  off_route: boolean;               // it was seen somewhere its timetable doesn't go
  platform: Platform;
};
```

A train that's cut short (`part_way` in [Cancellations](#cancellations))
isn't `cancelled`. It's `running`, then `finished`, and its `destination` is
where it now ends. One that will start further along is `not_started`, and
its `origin` and `departs` are from there.

<details>
<summary><b>Example</b></summary>

<br>

```json
{
  "train": { "id": "791W60MP29", "uid": "G38988", "headcode": "1W60",
             "operator": { "code": "AW", "name": "Transport for Wales" } },
  "run_date": "2026-11-29",
  "origin": { "type": "station", "crs": "SWA", "name": "Swansea" },
  "destination": { "type": "station", "crs": "MAN", "name": "Manchester Piccadilly" },
  "progress": {
    "type": "running",
    "last_report": {
      "location": { "type": "station", "crs": "WRE", "name": "Wrenbury" },
      "at": "2026-11-29T18:31:00+00:00", "event": "departure", "delay_minutes": 18,
      "off_route": false, "platform": { "type": "unknown" }
    }
  }
}
```

A train that's cancelled:

```json
{
  "train": { "id": "541S14MJ27", "uid": "G80226", "headcode": "1S14",
             "operator": { "code": "GR", "name": "LNER" } },
  "run_date": "2026-11-27",
  "origin": { "type": "station", "crs": "KGX", "name": "London Kings Cross" },
  "destination": { "type": "station", "crs": "EDB", "name": "Edinburgh Waverley" },
  "progress": {
    "type": "cancelled",
    "since": "2026-11-27T11:05:42+00:00", "reason": "Animals on the railway", "planned": false,
    "departs": "2026-11-27T11:30:00+00:00", "arrives": "2026-11-27T15:35:00+00:00",
    "last_report": null
  }
}
```

A train that was cut short at Eastleigh. It was booked to go on to
Winchester:

```json
{
  "train": { "id": "862B36MG27", "uid": "L80510", "headcode": "2B36",
             "operator": { "code": "SW", "name": "South Western Railway" } },
  "run_date": "2026-11-27",
  "origin": { "type": "station", "crs": "BMH", "name": "Bournemouth" },
  "destination": { "type": "station", "crs": "ESL", "name": "Eastleigh" },
  "progress": {
    "type": "finished",
    "last_report": {
      "location": { "type": "station", "crs": "ESL", "name": "Eastleigh" },
      "at": "2026-11-27T11:39:00+00:00", "event": "arrival", "delay_minutes": 33,
      "off_route": false, "platform": { "type": "known", "number": "1", "source": "forecast" }
    }
  }
}
```

Nothing at all (not seen in the last 12 hours, and not in the timetable for
those or the next 12) is a `train_not_found` error.

</details>

### Station search

`GET /v1/stations?q=paddington`. Find a station's code. Words match in any
order, best match first. 1 unit.

Add `network=bay_area` for [the Bay Area](#the-san-francisco-bay-area).

```ts
type StationSearch = {
  resolves_to: Resolution | null;   // the group, alias or landmark your words name, if any
  matches: StationMatch[];
  near_misses: boolean;             // true: nothing matched as written; these are the closest
};
type StationMatch =
  | { type: "station"; crs: string; name: string; tiploc: string; stanox: string | null; calls_today: number }
  | { type: "location"; kind: "depot" | "infrastructure" | "other"; name: string; crs: string | null;
      tiploc: string; stanox: string | null; calls_today: number };
```

<details>
<summary><b>Example</b></summary>

<br>

```json
{
  "resolves_to": { "type": "station", "crs": "PAD", "name": "London Paddington" },
  "matches": [
    { "type": "station", "crs": "PAD", "name": "London Paddington", "tiploc": "PADTON", "stanox": "73000", "calls_today": 1804 },
    { "type": "location", "kind": "depot", "name": "Paddington New Yard", "crs": null, "tiploc": "PADTNNY", "stanox": "73104", "calls_today": 0 }
  ],
  "near_misses": false
}
```

`stanox` and `tiploc` are Network Rail's location codes, for joining with
other open data.

</details>

### Station activity

`GET /v1/stations/{station}/activity?limit=15`. What actually happened at a
station in the last three hours, newest first. 1 unit.

Add `network=bay_area` for [the Bay Area](#the-san-francisco-bay-area).

```ts
type Movement = {
  train: { id: string; headcode: string };
  location: Place;
  event: "arrival" | "departure";
  time: MovementTime;
  platform: Platform;
  off_route: boolean;             // it was seen somewhere its timetable doesn't go
};

type MovementTime = {
  scheduled: string | null;       // null for a train off its route: it wasn't due here
  estimate: { type: "actual"; at: string };
  delay_minutes: number | null;   // null then too. Negative is early
};
```

<details>
<summary><b>Example</b></summary>

<br>

```sh
curl 'https://api.traini.ac/v1/stations/KGX/activity'
```

```json
"data": [
  …
  {
    "train": { "id": "541D81MI27", "headcode": "1D81" },
    "location": { "type": "station", "crs": "KGX", "name": "London Kings Cross" },
    "event": "departure",
    "time": {
      "scheduled": "2026-11-27T11:17:00+00:00",
      "estimate": { "type": "actual", "at": "2026-11-27T11:28:00+00:00" },
      "delay_minutes": 11
    },
    "platform": { "type": "known", "number": "5", "source": "actual" },
    "off_route": false
  },
  {
    "train": { "id": "532F23MG27", "headcode": "2F23" },
    "location": { "type": "station", "crs": "KGX", "name": "London Kings Cross" },
    "event": "arrival",
    "time": {
      "scheduled": null,
      "estimate": { "type": "actual", "at": "2026-11-27T11:25:00+00:00" },
      "delay_minutes": null
    },
    "platform": { "type": "unknown" },
    "off_route": true
  },
  …
]
```

2F23 was off its route: its timetable doesn't go to King's Cross.

</details>

### Delays

`GET /v1/delays?min_minutes=10&limit=15&passenger_only=true`. The most
delayed trains running right now, worst first. 1 unit. A train that was last
seen off its route isn't listed, because nobody says how late it is.

Add `network=bay_area` for [the Bay Area](#the-san-francisco-bay-area).

```ts
type DelayedTrain = {
  train: Train;
  service_class: ServiceClass;
  origin: Place | null;
  destination: Place | null;
  delay_minutes: number;
  off_route: boolean;
  last_seen: { location: Place | null; at: string };
};
```

### Cancellations

`GET /v1/cancellations?limit=15&passenger_only=false`. Today's trains that are
cancelled, in full or part way, and yesterday's that were cancelled since
midnight. The newest cancellation is first, and the reason is in plain
English. 1 unit.

There's one row for each train that won't get to its destination, whether it's
Network Rail (TRUST or VSTP) or National Rail (Darwin) that has cancelled it,
until it's reinstated. A train that only the timetable has cancelled isn't
listed, but [Train](#train) knows of it.

Add `network=bay_area` for [the Bay Area](#the-san-francisco-bay-area).

```ts
type Cancellation = {
  train: Train;                  // its id is null until it's activated
  service_class: ServiceClass;
  origin: Place | null;          // as booked. null when we have no name for the place
  destination: Place | null;
  cancelled:
    | { type: "before_departure"; at: Place }   // makes none of its stops. It was to start here
    | { type: "part_way"; at: Place }           // ends here, short of its destination
    | { type: "not_needed"; at: Place }         // an "on call" train that wasn't called on
    | { type: "off_booked_path"; at: Place };   // cancelled while off its booked route
  reason: { code: string; description: string; category: string; planned: boolean } | null;
  reported_at: string;   // when the railway said so
  keyed_at: string;      // when it went into TRUST: hours earlier for a planned one
};
```

`reason` and `keyed_at` are TRUST's. For a train that TRUST hasn't cancelled,
`code` is Darwin's number, `category` is `Unknown` and `keyed_at` is
`reported_at`. `reason` is `null` when nobody says why.

`reason.planned` is true for planned reductions (engineering work and the
like), which you may want to leave out of a "what went wrong today" view.

<details>
<summary><b>Example</b></summary>

<br>

```json
{
  "train": { "id": "741M42MH29", "uid": "G00867", "headcode": "1M42",
             "operator": { "code": "XC", "name": "CrossCountry" } },
  "service_class": "passenger",
  "origin": { "type": "station", "crs": "RDG", "name": "Reading" },
  "destination": { "type": "station", "crs": "MAN", "name": "Manchester Piccadilly" },
  "cancelled": { "type": "part_way", "at": { "type": "station", "crs": "MAC", "name": "Macclesfield" } },
  "reason": { "code": "M7", "description": "Door and Door system faults", "category": "Fleet or mechanical", "planned": false },
  "reported_at": "2026-11-29T15:23:58+00:00",
  "keyed_at": "2026-11-29T15:49:00+00:00"
}
```

A train that only Darwin has cancelled, before it was activated:

```json
{
  "train": { "id": null, "uid": "L79799", "headcode": "1P70",
             "operator": { "code": "SW", "name": "South Western Railway" } },
  "service_class": "passenger",
  "origin": { "type": "station", "crs": "PMH", "name": "Portsmouth Harbour" },
  "destination": { "type": "station", "crs": "WAT", "name": "London Waterloo" },
  "cancelled": { "type": "before_departure", "at": { "type": "station", "crs": "PMH", "name": "Portsmouth Harbour" } },
  "reason": { "code": "574", "description": "A fault on this train", "category": "Unknown", "planned": false },
  "reported_at": "2026-11-29T17:58:47+00:00",
  "keyed_at": "2026-11-29T17:58:47+00:00"
}
```

</details>

### Summary

`GET /v1/summary`. Today's headline numbers, as one object. 1 unit.

Add `network=bay_area` for [the Bay Area](#the-san-francisco-bay-area).

```json
{
  "service_date": "2026-11-29",
  "scheduled": 22095,
  "started": 12580,
  "running_now": { "count": 983, "window_minutes": 30 },
  "cancelled": { "total": 453, "planned": 37 },
  "punctuality": {
    "on_time_percent": 53.0,
    "definition": "share of public calls today whose actual was at or before the timetabled time, so to the minute, not the PPM 5/10 threshold",
    "average_lateness_minutes": 4.58
  },
  "movement_reports_today": 265488
}
```

`running_now` counts trains that were reported in the last `window_minutes`, at
a stop or passing somewhere, and haven't got to their last stop.
`cancelled.total` counts trains that won't run at all, so not those cut short.
`cancelled.planned` is how many of them the timetable has cancelled too. A
train that only the timetable has cancelled isn't counted anywhere.

`on_time_percent` counts to the minute, so it looks much worse than the
official figures, which allow 5 or 10 minutes.

### Status

`GET /v1/status`. Whether the API is answering, whether each of Great
Britain's feeds is arriving, and how many trains are running there. Every
other answer has its own [`live_data`](#every-answer-looks-the-same), which
covers the Bay Area too. It's answered from a snapshot at most 15 seconds
old, so it costs 1 unit and never waits for the database.

```ts
type Status = {
  health: "ok" | "degraded";   // ok only when every feed is arriving or quiet
  feeds: { trust: Feed; td: Feed; darwin: Feed; vstp: Feed };
  trains_running: { type: "counted"; count: number } | { type: "unknown" };
  measured_at: string;
};
type Feed = {
  stale_after_seconds: number;
  condition:                 // whether it can be relied on
    | "arriving"
    | "quiet"                // silent because no trains are due
    | "behind"               // what arrives was sent a while ago
    | "recovering"           // it has only just come back
    | "stopped"
    | "unknown";             // nobody can tell
  freshness:                 // how old its newest data is
    | { type: "fresh"; last_stored_seconds_ago: number }
    | { type: "stale"; last_stored_seconds_ago: number }
    | { type: "silent" }     // nothing for hours
    | { type: "unknown" };   // we couldn't check
};
```

### Stream

`GET /v1/stream?network=bay_area`. Every train of a network with its times
at each stop, as [server-sent events](https://developer.mozilla.org/docs/Web/API/EventSource):
everything first, then only what changes.

**Use this for a page that shows a departure board and stays open.** Open
one stream and keep it. Don't ask [Departures](#departures) every minute
from each reader's browser: a few thousand readers doing that is more
than the [limits](#fair-use) allow between everyone, and their requests
get refused. A stream costs 1 unit to open and nothing after.

Only `network=bay_area` (Caltrain and BART) has a stream so far. Asking for
Great Britain, or naming no network, is a **503** `network_unavailable`.

```js
const stream = new EventSource("https://api.traini.ac/v1/stream?network=bay_area");
const trains = new Map();

stream.addEventListener("snapshot", (e) => {
  trains.clear();
  for (const train of JSON.parse(e.data).trains) trains.set(train.id, train);
});
stream.addEventListener("update", (e) => {
  for (const train of JSON.parse(e.data).trains) trains.set(train.id, train);
});
stream.addEventListener("remove", (e) => {
  for (const id of JSON.parse(e.data).ids) trains.delete(id);
});
```

| Event | Data | When |
| --- | --- | --- |
| `snapshot` | `{ at, trains }` | First, and again whenever the stream reconnects. |
| `update` | `{ at, trains }` | A train changed or is new. Each comes whole: put it in place of the one with its `id`. |
| `remove` | `{ at, ids }` | These trains have finished. |
| `ping` | `{}` | Every 15 seconds. |
| `error` | `{ error, message }` | The stream was refused, and ends. |

```ts
type StreamedTrain = {
  id: string;                 // "CT:665:2026-11-23": the train on its day
  uid: string;                // "CT:665"
  date: string;               // its service day
  headcode: string;           // Caltrain's train number; "" for BART
  operator: { code: string; name: string };
  line: string;               // "Local", "Express", "Yellow line"
  origin: Station | null;
  destination: Station | null;
  cancelled: boolean;
  source: "realtime" | "timetable";  // realtime once the railway has said anything of it
  calls: {
    station: Station;
    arrives: { scheduled: string; expected: string };
    departs: { scheduled: string; expected: string };
    calls: boolean;           // false: the railway says it will run through
  }[];
};
type Station = { type: "station"; crs: string; name: string | null };
```

A train is sent from three hours before it leaves its first stop until two
minutes after it is expected at its last. Times are ISO 8601 on the Bay
Area's clock. Until the railway says anything of a train, `expected` is the
planned time.

To draw a station's board: take the trains with a call at that station
whose `departs.expected` is still to come, and sort by it. "Calling at"
another station is a later call with that `crs`. Find a station's `crs`
with [Station search](#station-search).

Up to 6 streams an address. The browser's `EventSource` reconnects by
itself, and a new `snapshot` follows.

## When something goes wrong

Errors are `{"type": "error", "error": {…}}`, and the HTTP status tells you
whose problem it is. Switch on `error.type`; `message` is for logs.

```ts
type ApiError = { message: string } & (
  | { type: "station_not_found"; parameter: string; query: string; did_you_mean: Station[] } // 404
  | { type: "station_ambiguous"; parameter: string; query: string; candidates: Station[] }  // 400
  | { type: "same_station" }                                                                // 400
  | { type: "parameter_out_of_range"; parameter: string; value: number; min: number; max: number } // 400
  | { type: "invalid_parameter"; parameter: string; value: string;
      expected: "integer" | "boolean" | "time" | "date" | "headcode" | "network" }          // 400
  | { type: "missing_parameter"; parameters: string[] }  // 400: give at least one of these
  | { type: "train_not_found" }                          // 404
  | { type: "not_found" }                                // 404: no such endpoint
  | { type: "method_not_allowed" }                       // 405
  | { type: "rate_limited"; retry_after_seconds: number } // 429
  | { type: "database_busy"; retry_after_seconds: number } // 503
  | { type: "database_unavailable" }                     // 503
  | { type: "query_failed" }                             // 503
  | { type: "status_unavailable"; retry_after_seconds: number } // 503
  | { type: "network_unavailable"; network: string }    // 503: that railway's feeds are down
  | { type: "internal_error" }                           // 500: our bug
);
```

`parameter` is the name you used: `station`, `from`, `to`, `via` or `calling_at`
for stations.

```
GET /v1/departures/bradford                  → 400
{"type":"error","error":{"type":"station_ambiguous","parameter":"station","query":"bradford",
 "candidates":[{"crs":"BDI","name":"Bradford Interchange"},{"crs":"BDQ","name":"Bradford Forster Square"}, …],
 "message":"'bradford' (station) matches more than one station. Ask again with one of the candidates' CRS codes."}}

GET /v1/departures/PAD?from_time=25:99       → 400
{"type":"error","error":{"type":"invalid_parameter","parameter":"from_time","value":"25:99","expected":"time",
 "message":"from_time must be a time, HH:MM or HHMM; got '25:99'."}}
```

## Use it from code

```ts
import type { Answer, Estimate } from "./v1"; // v1.d.ts from this repo

const station = "PAD";
const res = await fetch(`https://api.traini.ac/v1/departures/${station}?limit=10`);
const body = (await res.json()) as Answer<"/v1/departures/{station}">;

if (body.type === "error") {
  throw new Error(body.error.message);
}

for (const departure of body.data) {
  const time = clock(departure.departs.scheduled);
  const status = describe(departure.departs.estimate);
  console.log(`${time}  ${departure.destination.name}  ${status}`);
}

/** "2026-10-05T14:05:00+01:00" → "14:05" */
function clock(iso: string): string {
  return iso.slice(11, 16);
}

/** Every kind of estimate, so TypeScript tells you if a new one appears. */
function describe(estimate: Estimate): string {
  switch (estimate.type) {
    case "actual":
      return `left ${clock(estimate.at)}`;
    case "forecast":
      return `expected ${clock(estimate.at)}`;
    case "delayed_no_estimate":
      return "delayed";
    case "cancelled":
      return "cancelled";
    case "no_information":
      return "";
  }
}
```

Percent-encode station names in paths (`encodeURIComponent`,
`urllib.parse.quote`). Three small examples you can run are in
[`examples/`](examples/):

- [`next-train.sh`](examples/next-train.sh): curl and jq, the next train from A to B
- [`departures.ts`](examples/departures.ts): a departure board in your terminal (Bun), typed with `v1.d.ts`
- [`journey.py`](examples/journey.py): plan a journey and warn about tight changes (Python, no dependencies)

## Use it from an AI (MCP)

The same data is a [Model Context Protocol](https://modelcontextprotocol.io)
server at `https://api.traini.ac/mcp`, so assistants like Claude can answer
"when's the next train to Reading?" with live data.

- **Claude** (web, desktop and mobile): Settings → Connectors → Add custom
  connector, and paste `https://api.traini.ac/mcp`.
- **Claude Code**:

  ```sh
  claude mcp add --transport http trainiac https://api.traini.ac/mcp
  ```

- **Any other MCP client**: add a remote server over Streamable HTTP at the
  same URL. There's no key, and only the tools for
  [your own trips](https://traini.ac/connected-apps) need you to sign in.

Then ask it things like:

- "When's the next train from Paddington to Reading?"
- "Is 1A23 running late?"
- "What's been cancelled today, and why?"
- "When's the next Caltrain from Palo Alto to San Francisco?"
- "How's the Victoria line?"

Each tool answers with JSON, as text. [Fair use](#fair-use) says what each
one costs.

### Train tools

These answer the same questions as `/v1`. Each takes `network`: `gb`, the
default, or `bay_area` for Caltrain and BART.

| Tool | Arguments | What it answers | `/v1` twin |
| --- | --- | --- | --- |
| `departures` | `station`, `limit`, `from_time`, `to_time`, `calling_at` | A station's departure board | [Departures](#departures) |
| `journey` | `from`, `to`, `via`, `limit`, `max_changes`, `min_interchange_min`, `from_time`, `to_time` | Trains from A to B, direct and with changes | [Journey](#journey) |
| `train` | `headcode`, `train_id`, `operator`, `origin`, `destination`, `date` | Where one train is, or why it's cancelled | [Train](#train) |
| `find_station` | `query` | Stations whose names or codes match | [Station search](#station-search) |
| `station_activity` | `station`, `limit` | What actually ran at a station in the last 3 hours | [Station activity](#station-activity) |
| `delays` | `min_minutes`, `limit`, `passenger_only` | The worst delays right now | [Delays](#delays) |
| `cancellations` | `limit`, `passenger_only` | Today's cancellations, with reasons | [Cancellations](#cancellations) |
| `live_summary` | none | Today's headline numbers | [Summary](#summary) |

Their answers are the older JSON of [`/api`](#legacy-api), which is written
for a model to read rather than for code.

### Tube tools

The London Underground has three tools of its own. They're made of TfL's
live predictions, which only go 30 minutes ahead, so there's no timetable
behind them: no first or last trains, and nothing for another day.

| Tool | Arguments | What it answers |
| --- | --- | --- |
| `tube_departures` | `station`, `line` | The next trains from a Tube station, by line and platform, with where each is going and in how many minutes |
| `tube_status` | none | How each line is running now, in TfL's words. It has the Elizabeth line, the Overground, the DLR and the trams too |
| `tube_journey` | `from`, `to`, `from_time` | The quickest way between two Tube stations, and one with fewer changes if there is one, with the next trains you'd catch |

A station is a Tube station's name, like `Oxford Circus`, or a London
terminal, like `PAD`. `tube_departures` and `tube_journey` only know the
Underground, not the Elizabeth line, the Overground, the DLR or buses. For a
trip that takes a National Rail train too, ask `journey` for the train to or
from a London terminal, and `tube_journey` for the rest.

### Your own trips

If you sign in, the MCP server can also read and change your Trainiac trips:
`whoami`, `list_trips`, `search_trips`, `get_trip`, `trip_stats`,
`trips_without_trains`, `list_changes`, `find_trains`, `add_trip`,
`add_tickets`, `propose_corrections`, `apply_corrections`,
`edit_trip`, `delete_trip` and `undo_change`. `add_trip` adds a train that
`find_trains` found, or one you type in by hand from anywhere in the world, as
the app does. `propose_corrections` finds the train each ticket was for, and
puts right a train of one trip when you say what's true of it, even on a trip
you're on now or moved to other trains in the app. You allow it in the Trainiac app
on your phone, and [traini.ac/connected-apps](https://traini.ac/connected-apps)
says how. `/v1` takes no sign-in and knows nothing of anyone's trips.

## Terms of use

The Trainiac API (everything under `api.traini.ac`, including the MCP
server) is free for **personal, non-commercial projects**: things you build
for yourself and your friends, hobby apps you don't charge for, home
dashboards, learning, research and open-source tinkering.

It is **not** for commercial use. Please don't:

- use it in a product or service that is sold, subscribed to, or carries
  ads, or in a business's own tools;
- resell, redistribute or mirror its answers, or build a public copy of
  Trainiac (or a bulk dataset) from them;
- try to get around the limits, for example by spreading requests across
  many addresses.

We can change the API, rate-limit or block any client, or withdraw access
at any time, and it comes with no guarantee of being right, complete or up.
Don't rely on it for anything safety-critical.

**Building something commercial?** The data underneath comes from Network
Rail ([datafeeds.networkrail.co.uk](https://datafeeds.networkrail.co.uk))
and National Rail ([opendata.nationalrail.co.uk](https://opendata.nationalrail.co.uk)),
whose own licences cover commercial use: go to them directly. The Bay
Area's data comes from [511.org](https://511.org/open-data) and the
Underground's from [TfL](https://tfl.gov.uk/info-for/open-data-users/), and
each has its own terms. Not sure
whether your project counts? Ask on [Discord](https://traini.ac/discord).

## Fair use

It's free, and the limits are the same for everyone. They count **units of
work**, not requests, across `/v1`, `/api` and `/mcp` together:

| Request | Units |
| --- | --- |
| [Journey](#journey), and the `journey` tool | 5 |
| [Journey](#journey) with `max_changes=0` (direct trains only) | 2 |
| [Departures](#departures), and the `departures` tool | 3 |
| The trip tools `find_trains`, `add_tickets` and `propose_corrections` | 5 |
| The trip tools `list_trips`, `get_trip` and `apply_corrections` | 2 |
| Everything else, the Tube tools included | 1 |

- **120 units a minute per address** (about 40 departure boards). Go over
  and you get a **429** `rate_limited` with `Retry-After`.
- **30 units running at once across everyone, and 20 on any one endpoint.**
  These are shared by every caller, not counted per address. If they are
  taken, a request waits up to two seconds, then gets a **503**
  `database_busy` with `Retry-After: 1`. A page with many readers, each
  asking from their own browser, will meet this limit long before the one
  above: use the [stream](#stream), which doesn't count against it.

Every answer tells you where you stand, in headers a browser can read too:
`X-Request-Units` (what this cost), `RateLimit-Limit`, `RateLimit-Remaining`,
`RateLimit-Reset` and `RateLimit-Policy` (`120;w=60`).

Please honour `Retry-After`, cache what you can (a departure board doesn't
change faster than every 30 seconds or so), and send a `User-Agent` that
says who you are.

We log each request's time, method, route, path, query, IP address, user agent,
status and duration. An MCP request has no route, path or query: we log its
method, its tool, the client's name and version, and the session, and never the
tool's arguments. We use the logs to keep the API working and stop abuse, and
count them to see how much it's used. We keep them with no time limit. The
[privacy policy](https://traini.ac/privacy) says the rest.

## Legacy: `/api`

The same endpoints were first served under `/api`, in the MCP tools' own
JSON (`{generated_at, resolved, results, result_count}`). That is legacy:
it still works, but it will be removed once its last users have moved to
`/v1`. Don't build anything new on it. [MIGRATING.md](MIGRATING.md) maps
every old field to its `/v1` home.

Its trains, like the MCP tools', say whether they're `cancelled`, with
`cancelled_at`, `cancel_reason` and `cancel_planned`. For a train off its
route, `planned` and `lateness_minutes` are `null`. `is_terminated` is `null`
when nobody can say whether a train has finished.

## Where the data comes from

Network Rail's open data feeds (TRUST movements, TD berth steps, VSTP,
TSR, the CIF timetable and CORPUS location names) and National Rail's
Darwin Push Port; station names from
[uk-railway-stations](https://github.com/davwheat/uk-railway-stations).
Times are what those feeds said: nothing is smoothed or made up. Data ©
Network Rail Infrastructure Limited and Rail Delivery Group, used under
their open data licences.

The Bay Area's timetables and trip updates come from
[511.org](https://511.org/open-data)'s GTFS and GTFS Realtime feeds for
Caltrain and BART. Data provided by 511.org, under the
[511 Open Data Agreement](https://511.org/sites/default/files/pdfs/511_Data_Agreement_Final.pdf).

The Tube tools are made of TfL's live predictions and line statuses.
Powered by TfL Open Data. Contains OS data © Crown copyright and database
rights 2016 and Geomni UK Map data © and database rights 2019.
